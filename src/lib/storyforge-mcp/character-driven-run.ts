import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import {
  assertCharacterDrivenCandidateSourceV1, characterDrivenCandidateMatchesPlanV1, parseCharacterDrivenCandidateDraftV1,
  validateCharacterDrivenDraftV1, type CharacterDrivenCopilotSnapshotV1,
} from '../agent/character-driven-copilot'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { assertMasterCreativeArtifactAdoptableV1 } from '../agent/orchestrator'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1, type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { workPath } from '../home/catalog'
import { parseCharacterDrivenPlanArcs } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpCharacterDrivenOwner, readMcpCharacterDrivenPlan, type McpCharacterDrivenReview } from './character-driven'
import { hasMcpMasterAuthorDecision, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource, startMcpPinnedMasterAuthoringRun } from './master-authoring'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'

const skillId = 'outline.character-driven' as const
export const characterDrivenModelCategory = AGENT_ROLE_CATEGORIES.outline + '.character-driven'
type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_character_driven_run_source']
type Start = McpToolArguments['storyforge_work_character_driven_run_start']
type Read = McpToolArguments['storyforge_work_character_driven_run_read']
type Change = McpToolArguments['storyforge_work_character_driven_run_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_eaaf5ad494e22a3923c80ad3', 'The saved character-driven source or the native candidate revision changed.'))

async function readSource(owner: Owner, input: Source) {
  assertMcpCharacterDrivenOwner(owner)
  const { planId, worldGroupId } = input
  const [source, plan] = await Promise.all([readMcpMasterAuthoringSource(owner, skillId, worldGroupId), readMcpCharacterDrivenPlan(owner, planId)])
  const arcs = parseCharacterDrivenPlanArcs(plan.arcs)
  return { source, plan, arcs, ready: arcs.length > 0 && arcs.every(arc => arc.initialState.trim() && arc.targetState.trim()), expectedRevision: hash(plan) }
}

export async function describeMcpCharacterDrivenSource(owner: Owner, input: Source) {
  const { source, plan, ready, expectedRevision } = await readSource(owner, input)
  return { ...source, planId: plan.id, title: plan.name, ready, expectedRevision }
}

export async function previewMcpCharacterDrivenStart(owner: Owner, input: Start) {
  const { source, plan, arcs, ready, expectedRevision } = await readSource(owner, input)
  if (source.requiresGroup || !ready) throw new McpActionError('invalid_input', new ProjectCopyText('/source_868de1e7bc72ff7a6edfe7dc', 'Select a World group when required and complete each saved character arc.'))
  if (source.sourceHash !== input.sourceHash || expectedRevision !== input.expectedRevision || source.pendingRunId || source.pendingOtherCandidate) throw changed()
  const review: McpCharacterDrivenReview = { action: 'generate', title: plan.name,
    before: { worldGroup: source.group?.name, arcs, userHint: plan.userHint }, proposedText: input.authorInstruction }
  return { worldGroupId: source.group?.id ?? null, review }
}

export async function getMcpCharacterDrivenRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpCharacterDrivenOwner(owner)
  const run = await readMcpMasterAuthoringRun(owner, skillId, runId, expectedLastSequence)
  const planId = run.task.characterDrivenPlanId
  if (planId == null || run.candidate && run.candidate.payload.characterDrivenPlanId !== planId) throw mcpUnavailable()
  return { ...run, summary: { ...run.summary, planId } }
}

export async function startMcpCharacterDrivenRun(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { worldGroupId } = await previewMcpCharacterDrivenStart(owner, input)
  const instruction = input.authorInstruction
  const { runId } = await startMcpPinnedMasterAuthoringRun({ owner, worldGroupId, instruction, signal: auth.signal, onRunPrepared,
    pinnedTask: { agentId: 'outline', skillId, instruction, characterDrivenPlanId: input.planId },
    async assertMayDispatch() {
      const current = await readAuthorizedWorkspace(auth)
      if ((await previewMcpCharacterDrivenStart(current, input)).worldGroupId !== worldGroupId) throw changed()
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    } })
  return recoverMcpCharacterDrivenStart(owner, runId)
}

export async function recoverMcpCharacterDrivenStart(owner: Owner, runId: number) {
  const run = await getMcpCharacterDrivenRun(owner, runId)
  if (run.candidate && run.step.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  if (run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  return { state: 'needs_verification' as const, result: run.summary }
}

export async function readMcpCharacterDrivenRunAttachment(owner: Owner, input: Read) {
  const run = await getMcpCharacterDrivenRun(owner, input.runId, input.expectedLastSequence)
  const { part } = input
  if (part.kind === 'response') {
    const response = run.responses.find(row => row.responseHash === part.responseHash)
    if (!response) throw mcpUnavailable()
    const review: McpCharacterDrivenReview = { action: 'response-read', title: `#${input.runId}`, originalText: response.raw }
    return { review, content: response.raw, type: 'text/plain;charset=utf-8', filename: `storyforge-character-plan-response-${input.runId}.txt` }
  }
  if (!run.candidate || run.summary.candidateHash !== part.candidateHash) throw changed()
  const review: McpCharacterDrivenReview = { action: 'candidate-read', title: run.candidate.payload.label, originalText: run.candidate.draft }
  return { review, content: run.candidate.draft, type: 'application/json', filename: `storyforge-character-plan-candidate-${input.runId}.json` }
}

export async function previewMcpCharacterDrivenDecision(owner: Owner, input: Change) {
  const run = await getMcpCharacterDrivenRun(owner, input.runId, input.expectedLastSequence)
  const { change } = input
  const candidate = run.candidate
  if (!candidate || candidate.event.id == null || run.summary.candidateHash !== input.candidateHash
    || run.step.status !== 'awaiting_confirmation' && !(change.kind === 'reject' && run.step.status === 'stale')) throw changed()
  const base = candidate.payload.baseSnapshot as CharacterDrivenCopilotSnapshotV1
  if (change.kind !== 'reject') {
    await assertCharacterDrivenCandidateSourceV1(owner.scope, base).catch(() => { throw changed() })
    if (change.kind === 'adopt') assertMasterCreativeArtifactAdoptableV1(candidate.payload)
    try {
      if (change.kind === 'revise' && candidate.draft === change.draft) throw new ProjectCopyError('/source_eebaa994544c1a230addaa96', 'The revised candidate matches the original.')
      validateCharacterDrivenDraftV1(change.kind === 'revise' ? change.draft : candidate.draft, base)
    } catch (error) {
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_422b92ef8aaad3df6130fccb', 'Review the original candidate draft.'))
    }
  }
  const review: McpCharacterDrivenReview = { action: `${change.kind}-candidate`, title: candidate.payload.label,
    originalText: candidate.draft, proposedText: change.kind === 'revise' ? change.draft : undefined }
  return { ...run, review, candidate, candidateEventId: candidate.event.id, base }
}

export async function recoverMcpCharacterDrivenDecision(owner: Owner, runId: number, operationId: string) {
  const revision = await readMcpSnapshotAuthorProof(owner, operationId)
  if (revision?.receipt.characterDrivenCandidateRevision?.runId === runId) {
    return { state: 'committed' as const, result: { ...revision.receipt.characterDrivenCandidateRevision, snapshotId: revision.snapshotId } }
  }
  const run = await getMcpCharacterDrivenRun(owner, runId)
  if (!run.candidate || run.snapshot.run.conversationId == null) return undefined
  const confirmed = await hasMcpMasterAuthorDecision(owner, { runId, conversationId: run.snapshot.run.conversationId,
    candidateEventId: run.candidate.event.id, operationId })
  if (!confirmed) return undefined
  if (run.summary.confirmation === 'reject' || run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  if (!run.summary.adoptionHash || run.step.status !== 'succeeded') return undefined
  const plan = await readMcpCharacterDrivenPlan(owner, run.summary.planId).catch(() => undefined)
  if (!plan || !characterDrivenCandidateMatchesPlanV1(parseCharacterDrivenCandidateDraftV1(run.candidate.draft), plan)) return undefined
  return { state: 'committed' as const, result: { ...run.summary, expectedRevision: hash(plan), path: workPath(owner, 'character-driven-plot') } }
}

export async function decideMcpCharacterDrivenRun(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const before = await previewMcpCharacterDrivenDecision(owner, input)
  const worldGroupId = before.snapshot.run.worldGroupId ?? null
  const { scope } = owner
  return withSavedMasterCopilotV1(scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpCharacterDrivenDecision(await readAuthorizedWorkspace(auth), input)
    const { candidateEventId } = current
    assertDraftSaved(current.snapshot.run.conversationId!, candidateEventId)
    const external: MasterAgentCandidateAuthorityV1 = {
      candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence, operationFingerprint: hash({ operationId }),
      async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
      },
      ...(input.change.kind === 'adopt' && { assertReviewedAdoption: () => assertCharacterDrivenCandidateSourceV1(scope, current.base).catch(() => { throw changed() }) }),
    }
    const ref = { scope, worldGroupId, runId: input.runId, candidateEventId, external }
    if (input.change.kind === 'revise') {
      const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_b137316a4808418521a51461'), 'manual', owner.project.workspaceUid,
        { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
      await updateAgentEventCandidate(candidateEventId, scope.projectId, input.change.draft, scope, {
        revisionProof: { expectedLastSequence: input.expectedLastSequence, expectedCandidateHash: input.candidateHash,
          assertCommitAuthority: external.assertCommitAuthority,
          recordRevision: (candidateHash, transaction) => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
            operationId, changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
            characterDrivenCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
          }, transaction) },
      })
    } else if (input.change.kind === 'adopt') await commitMasterAgentCandidateAdoptionV1(ref)
    else await rejectMasterAgentCandidateV1(ref)
    const proof = await recoverMcpCharacterDrivenDecision(owner, input.runId, operationId)
    if (!proof) throw new ProjectCopyError('/source_a01bad9d5d7bab2720bad3cc', '无法核对角色驱动候选的原生决定。')
    return proof
  })
}
