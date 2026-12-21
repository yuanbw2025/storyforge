import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import {
  beginImpactManualCorrectionV1, completeImpactManualCorrectionV1, IMPACT_MANUAL_CORRECTION_STEP_ID_V1,
  ImpactManualCorrectionConflictError, readImpactManualCorrectionEvidenceV1, readImpactManualCorrectionRunV1, readImpactManualCorrectionTargetV1,
} from '../agent/run/impact-manual-correction-durable'
import { executeImpactPostCorrectionReplanV1, readCurrentImpactPostCorrectionReplanV1, readSavedImpactPostCorrectionReplanV1 } from '../agent/run/impact-post-correction-replan-durable'
import { validateCurrentImpactHandoffV2 } from '../agent/run/impact-handoff-durable'
import { hashCanonicalValue } from '../agent/run/hash'
import { buildImpactHandoffUrlV2, buildImpactHandoffV2, type ImpactHandoffModuleV2 } from '../consistency/impact-handoff'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterImpact } from './chapter-impact'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_impact_handoff_source']
type Start = McpToolArguments['storyforge_work_impact_handoff_start']
type Status = McpToolArguments['storyforge_work_impact_handoff_status']
type Complete = McpToolArguments['storyforge_work_impact_handoff_complete']
type PlanRead = McpToolArguments['storyforge_work_impact_handoff_plan_read']
export type ImpactHandoffConsent = {
  title: string; module: ImpactHandoffModuleV2; table: string; recordId: number; revision: string; phase: 'start' | 'complete' | 'disclose'
  record?: Record<string, unknown>
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_2f56364c3da8f26f3b8f7c10', 'The native impact handoff, saved target, or correction approval changed. Read its current revision.'))

function nativeError(error: unknown): never {
  if (error instanceof ImpactManualCorrectionConflictError) throw changed()
  throw error
}

export async function getMcpImpactHandoffSource(owner: Owner, input: Source) {
  const [current, chapter] = await Promise.all([readMcpChapterImpact(owner, input.chapterId), chapterFor(owner, input.chapterId)])
  const review = current.reviews.find(entry => entry.runId === input.reviewRunId && entry.output.decision === 'needs-manual-action')
  if (!review) throw mcpUnavailable()
  const handoff = buildImpactHandoffV2({ plan: current.plan, itemId: review.output.itemId, decision: 'needs-manual-action',
    reviewRunId: review.runId, reviewReceiptHash: review.receiptHash, sourceOutlineNodeId: chapter.outlineNodeId })
  const native = await validateCurrentImpactHandoffV2({ scope: owner.scope, handoff })
  if (!native) throw changed()
  const { hash: targetHash, record } = await readImpactManualCorrectionTargetV1({ scope: owner.scope, target: native.target })
  const expectedRevision = await hashCanonicalValue({ handoff, target: native.target, targetHash })
  const consent: ImpactHandoffConsent = { title: current.summary.title, module: handoff.targetModule,
    table: native.target.table, recordId: native.target.recordId, revision: targetHash, phase: 'start', record }
  return { handoff, consent, summary: { ...native.target, targetHash, expectedRevision, chapterId: input.chapterId,
    reviewRunId: review.runId, planHash: native.plan.planHash, itemId: handoff.itemId, module: handoff.targetModule } }
}

export async function previewMcpImpactHandoffStart(owner: Owner, input: Start) {
  const source = await getMcpImpactHandoffSource(owner, input)
  if (source.summary.expectedRevision !== input.expectedRevision) throw changed()
  return source
}

export async function getMcpImpactHandoffStatus(owner: Owner, input: Status) {
  const chapter = await chapterFor(owner, input.chapterId)
  const native = await readImpactManualCorrectionRunV1({ scope: owner.scope, ...input }).catch(() => { throw mcpUnavailable() })
  const { snapshot, baseline, targetHash } = native
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const terminalHash = snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]?.outputHash
  const fresh = state === 'completed' && Boolean(terminalReceiptHash && terminalHash === targetHash)
  const replan = fresh ? await readCurrentImpactPostCorrectionReplanV1({ scope: owner.scope, chapterId: input.chapterId,
    correctionRunId: input.runId, markHistoricalStale: false }) : null
  const canComplete = fresh || ['paused', 'recovering', 'running', 'verifying'].includes(state) && targetHash !== baseline.targetPreStateHash &&
    (baseline.completionPostStateHash == null || targetHash === baseline.completionPostStateHash)
  const summary = { ...baseline.target, runId: input.runId, chapterId: input.chapterId, lastSequence, state, canComplete,
    targetHash, originalTargetHash: baseline.targetPreStateHash, module: baseline.handoff.targetModule,
    correctionReceiptHash: fresh ? terminalReceiptHash : null, reviewRunId: baseline.handoff.reviewRunId,
    planHash: baseline.plan.planHash, path: buildImpactHandoffUrlV2(owner.scope.projectId, baseline.handoff),
    replan: replan ? { runId: replan.snapshot.run.id, outputHash: replan.output.outputHash, receiptHash: replan.receiptHash,
      planHash: replan.output.plan.planHash, resolved: replan.output.resolvedItemIds.length,
      remaining: replan.output.remainingItemIds.length, added: replan.output.newItemIds.length } : null }
  return { ...native, summary, replan, title: chapter.title }
}

export async function startMcpImpactHandoff(owner: Owner, auth: McpAuthorization, input: Start, onRunPrepared: (runId: number) => Promise<void>) {
  const { handoff, summary } = await previewMcpImpactHandoffStart(owner, input)
  const state = await beginImpactManualCorrectionV1({ scope: owner.scope, handoff, onRunPrepared,
    authority: { expectedTargetHash: summary.targetHash, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) } }).catch(nativeError)
  return recoverMcpImpactHandoff(await readAuthorizedWorkspace(auth), input.chapterId, state.snapshot.run.id, 'start', summary.targetHash)
}

export async function previewMcpImpactHandoffComplete(owner: Owner, input: Complete) {
  const current = await getMcpImpactHandoffStatus(owner, input)
  if (!current.summary.canComplete || current.summary.targetHash !== input.expectedTargetHash ||
    current.summary.lastSequence !== input.expectedLastSequence) throw changed()
  const consent: ImpactHandoffConsent = { title: current.title, module: current.summary.module,
    table: current.summary.table, recordId: current.summary.recordId, revision: current.summary.targetHash, phase: 'complete', record: current.record }
  return { ...current, consent }
}

export async function completeMcpImpactHandoff(owner: Owner, auth: McpAuthorization, input: Complete) {
  const { baseline } = await previewMcpImpactHandoffComplete(owner, input)
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const result = await completeImpactManualCorrectionV1({ scope: owner.scope, handoff: baseline.handoff,
    authority: { expectedTargetHash: input.expectedTargetHash, expectedLastSequence: input.expectedLastSequence, assertCommitAuthority } }).catch(nativeError)
  if (result.snapshot.run.id !== input.runId || result.targetPostStateHash !== input.expectedTargetHash) throw changed()
  await executeImpactPostCorrectionReplanV1({ scope: owner.scope, handoff: baseline.handoff, assertCommitAuthority })
  return recoverMcpImpactHandoff(await readAuthorizedWorkspace(auth), input.chapterId, input.runId, 'complete', input.expectedTargetHash)
}

export async function recoverMcpImpactHandoff(owner: Owner, chapterId: number, runId: number, action: 'start' | 'complete', targetHash: string) {
  const current = await getMcpImpactHandoffStatus(owner, { chapterId, runId }).catch(() => undefined)
  const summary = current?.summary
  if (action === 'start' && summary?.originalTargetHash === targetHash && ['paused', 'recovering', 'running', 'verifying', 'completed'].includes(summary.state)) {
    return { state: 'completed' as const, result: summary }
  }
  if (action === 'complete' && summary?.targetHash === targetHash && summary.correctionReceiptHash && summary.replan) {
    return { state: 'committed' as const, result: summary }
  }
  if (action === 'complete') {
    const saved = await readImpactManualCorrectionEvidenceV1({ scope: owner.scope, runId, chapterId }).catch(() => undefined)
    const savedTarget = saved?.baseline.completionPostStateHash ?? saved?.snapshot.projection.steps[IMPACT_MANUAL_CORRECTION_STEP_ID_V1]?.outputHash
    if (saved?.originalReceiptHash && savedTarget === targetHash) {
      const replan = await readSavedImpactPostCorrectionReplanV1({ scope: owner.scope, chapterId, correctionRunId: runId,
        correctionReceiptHash: saved.originalReceiptHash, targetHash })
      if (replan) return { state: 'committed' as const, result: { runId, chapterId, current: false, targetHash,
        correctionReceiptHash: saved.originalReceiptHash, replan: { runId: replan.snapshot.run.id, receiptHash: replan.receiptHash,
          outputHash: replan.output.outputHash, planHash: replan.output.plan.planHash } } }
    }
  }
  return { state: 'needs_verification' as const, result: summary ?? { runId, chapterId } }
}

export async function readMcpImpactHandoffPlan(owner: Owner, input: PlanRead) {
  const { title, summary, replan } = await getMcpImpactHandoffStatus(owner, input)
  if (!replan || replan.output.outputHash !== input.outputHash) throw changed()
  const consent: ImpactHandoffConsent = { title, module: summary.module, table: summary.table,
    recordId: summary.recordId, revision: input.outputHash, phase: 'disclose' }
  return { summary, output: replan.output, consent }
}
