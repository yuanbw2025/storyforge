import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { adoptImpactPatchCandidateV1, createImpactPatchCandidateV1, IMPACT_PATCH_STEP_ID_V1, readImpactPatchCandidateRunV1,
  readLatestImpactPatchCandidateV1, rejectImpactPatchCandidateV1 } from '../agent/run/impact-patch-durable'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterImpact } from './chapter-impact'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_work_impact_patch_target']
type Create = McpToolArguments['storyforge_work_impact_patch_create']
type Reference = McpToolArguments['storyforge_work_impact_patch_candidate_read']
type Decision = McpToolArguments['storyforge_work_impact_patch_decide']
type Status = McpToolArguments['storyforge_work_impact_patch_status']
export type ImpactPatchConsent = { title: string; target: string; action: 'create' | 'read' | 'adopt' | 'reject';
  before?: string; summary: string; reason: string }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8d72cd7092a0ae61b1d1470a', 'The downstream repair target, source or native candidate changed. Read the current revision.'))

export async function readMcpImpactPatchTarget(owner: Owner, args: Target) {
  const source = await readMcpChapterImpact(owner, args.chapterId)
  const chapter = await chapterFor(owner, args.chapterId)
  if (chapter.outlineNodeId === args.targetOutlineNodeId || !source.graph.nodes.some(node => node.kind === 'outline' && node.recordId === args.targetOutlineNodeId))
    throw mcpUnavailable()
  const target = await db.outlineNodes.get(args.targetOutlineNodeId)
  if (!target || !await assertRecordInScope(owner.scope, 'outlineNodes', target, { owner: 'work' })) throw mcpUnavailable()
  const targetPreStateHash = await hashCanonicalValue(target)
  const expectedRevision = await hashCanonicalValue({ scope: owner.scope, group: source.summary.worldGroupId, graph: source.graph.graphHash, targetPreStateHash })
  return { source, target, targetPreStateHash, summary: { chapterId: args.chapterId, title: source.summary.title,
    targetOutlineNodeId: args.targetOutlineNodeId, targetTitle: target.title, expectedRevision, path: source.summary.path } }
}

export async function previewMcpImpactPatchCreate(owner: Owner, args: Create) {
  const current = await readMcpImpactPatchTarget(owner, args)
  if (current.summary.expectedRevision !== args.expectedRevision || current.target.summary === args.summary) throw changed()
  const review: ImpactPatchConsent = { title: current.summary.title, target: current.target.title, before: current.target.summary,
    action: 'create', summary: args.summary, reason: args.reason }
  return { ...current, review }
}

export async function getMcpImpactPatch(owner: Owner, args: Status) {
  const { title } = await chapterFor(owner, args.chapterId)
  let runId = args.runId
  if (runId === undefined) runId = (await readLatestImpactPatchCandidateV1({ scope: owner.scope, sourceChapterId: args.chapterId }))?.durable.runId
  if (runId === undefined) return { summary: { chapterId: args.chapterId, title, runId: null, runState: 'empty' } }
  const native = await readImpactPatchCandidateRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (!native || native.candidate.sourceChapterId !== args.chapterId) throw mcpUnavailable()
  const { candidate, snapshot, step } = native
  const target = await db.outlineNodes.get(candidate.proposal.recordId)
  const scopedTarget = target && await assertRecordInScope(owner.scope, 'outlineNodes', target, { owner: 'work' }) ? target : undefined
  const adoptionHash = await hashCanonicalValue({ candidateHash: candidate.durable.candidateHash,
    adoption: { id: candidate.proposal.recordId, fields: ['summary', 'updatedAt'] } })
  const receiptHash = snapshot.projection.state === 'completed' && step.confirmation === 'adopt' && snapshot.events.some(event =>
    event.type === 'adoption.committed' && event.payload.stepId === IMPACT_PATCH_STEP_ID_V1 && event.payload.adoptionHash === adoptionHash)
    ? snapshot.projection.terminalReceiptHash ?? null : null
  return { ...native, target: scopedTarget, summary: { chapterId: args.chapterId, title, runId, targetOutlineNodeId: candidate.proposal.recordId,
    runState: snapshot.projection.state, candidateHash: candidate.durable.candidateHash, confirmation: step.confirmation ?? null,
    candidateReady: step.status === 'awaiting_confirmation', receiptHash,
    currentTargetMatches: Boolean(scopedTarget && scopedTarget.summary === candidate.proposal.fields.summary) } }
}

export async function previewMcpImpactPatch(owner: Owner, args: Reference, action: 'read' | Decision['decision']) {
  const current = await getMcpImpactPatch(owner, args)
  if (!('candidate' in current) || current.candidate.durable.candidateHash !== args.candidateHash) throw changed()
  if (action !== 'read' && !current.summary.candidateReady) throw changed()
  if (action === 'adopt') {
    const source = await readMcpImpactPatchTarget(owner, { chapterId: args.chapterId, targetOutlineNodeId: current.candidate.proposal.recordId })
    if (source.source.graph.graphHash !== current.candidate.sourceGraphHash || source.targetPreStateHash !== current.candidate.targetPreStateHash) throw changed()
  }
  const review: ImpactPatchConsent = { title: current.summary.title, target: current.target?.title ?? `#${current.candidate.proposal.recordId}`,
    before: current.target?.summary, action, summary: current.candidate.proposal.fields.summary, reason: current.candidate.proposal.reason }
  return { ...current, review }
}

export async function createMcpImpactPatch(owner: Owner, auth: McpAuthorization, args: Create, onRunPrepared: (runId: number) => Promise<void>) {
  const current = await previewMcpImpactPatchCreate(owner, args)
  const result = await createImpactPatchCandidateV1({ scope: owner.scope, sourceChapterId: args.chapterId, worldGroupId: current.source.summary.worldGroupId,
    proposal: { target: 'outlineNodes', recordId: args.targetOutlineNodeId, fields: { summary: args.summary }, reason: args.reason,
      evidenceRefs: [`chapter:${args.chapterId}`, `graph:${current.source.graph.graphHash}`] }, authority: {
      onRunPrepared,
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
      assertCurrent: async ({ graphHash, targetPreStateHash }) => {
        const actual = await previewMcpImpactPatchCreate(await readAuthorizedWorkspace(auth), args)
        if (actual.source.graph.graphHash !== graphHash || actual.targetPreStateHash !== targetPreStateHash) throw changed()
      },
    } })
  return (await getMcpImpactPatch(await readAuthorizedWorkspace(auth), { chapterId: args.chapterId, runId: result.snapshot.run.id })).summary
}

export async function decideMcpImpactPatch(owner: Owner, auth: McpAuthorization, args: Decision) {
  const { candidate } = await previewMcpImpactPatch(owner, args, args.decision)
  const input = { scope: owner.scope, candidate, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  if (args.decision === 'adopt') await adoptImpactPatchCandidateV1(input)
  else await rejectImpactPatchCandidateV1(input)
  return recoverMcpImpactPatch(await readAuthorizedWorkspace(auth), args, args.decision)
}

export async function recoverMcpImpactPatch(owner: Owner, args: Required<Status> & { candidateHash?: string }, intended?: Decision['decision']) {
  const { summary } = await getMcpImpactPatch(owner, args)
  if (args.candidateHash !== undefined && summary.candidateHash !== args.candidateHash) throw changed()
  if (intended === 'adopt' && summary.receiptHash) return { state: 'committed' as const, result: summary }
  if (intended === 'reject' && summary.confirmation === 'reject') return { state: 'completed' as const, result: summary }
  if (!intended && summary.candidateReady) return { state: 'candidate_ready' as const, result: summary }
  return { state: 'needs_verification' as const, result: summary }
}
