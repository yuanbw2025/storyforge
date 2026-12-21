import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, isMasterAgentCandidateBusinessStateMatchingV1, rejectMasterAgentCandidateV1,
  type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { parseStorylineProgressCandidateDraftV1, readStorylineProgressTargetV1, type StorylineProgressCopilotSnapshotV1 } from '../agent/storyline-progress-copilot'
import { db } from '../db/schema'
import { validateCanonicalStorylineCandidateV1 } from '../storyline/storyline-progress'
import { parseStages } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterReviewTarget } from './chapter-review-target'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import type { CharacterReview } from './characters'
import { hasMcpMasterAuthorDecision, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource, startMcpPinnedMasterAuthoringRun } from './master-authoring'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

const skillId = 'outline.storyline-progress' as const
export const storylineProgressModelCategory = 'agent.outline.storyline-progress'
type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_storyline_progress_source']
type Start = McpToolArguments['storyforge_work_storyline_progress_start']
type Read = McpToolArguments['storyforge_work_storyline_progress_read']
type Change = McpToolArguments['storyforge_work_storyline_progress_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_cef01307a5de14037329e9c6', 'The saved chapter, native storyline source, or candidate changed.'))

export type McpStorylineProgressRevision = {
  change: 'revise-storyline-mapping'
  runId: number
  previousCandidateHash: string
  candidateHash: string
}

export async function describeMcpStorylineProgressSource(owner: Owner, input: Source) {
  const { chapter, worldGroupId } = await readMcpChapterReviewTarget(owner, input.chapterId)
  if (worldGroupId !== null && input.worldGroupId !== undefined && input.worldGroupId !== worldGroupId) throw mcpUnavailable()
  const { groups, group, requiresGroup, sourceHash, pendingRunId, pendingOtherCandidate } =
    await readMcpMasterAuthoringSource(owner, skillId, worldGroupId ?? input.worldGroupId)
  const source = { chapterId: input.chapterId, chapterTitle: chapter.title, groups, worldGroupId: group?.id ?? null,
    requiresGroup, pendingRunId, pendingOtherCandidate: !!pendingOtherCandidate }
  if (requiresGroup) return { ...source, expectedRevision: null, arcs: [] }
  try {
    const { snapshot } = await readStorylineProgressTargetV1(owner.scope.projectId, input.chapterId, owner.scope)
    return { ...source, expectedRevision: hash({ sourceHash, mapping: snapshot.serialized }),
      arcs: snapshot.arcs.map(({ id, name, stages }) => ({ arcId: id, name,
        stages: parseStages(stages).map(({ id, title }) => ({ stageId: id, title })) })) }
  } catch (error) {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_7c203b83109e0e59c43916c7', 'Use a saved chapter and registered story arcs.'))
  }
}

export async function previewMcpStorylineProgressStart(owner: Owner, input: Start) {
  const source = await describeMcpStorylineProgressSource(owner, input)
  if (source.requiresGroup || source.expectedRevision !== input.expectedRevision || source.pendingRunId || source.pendingOtherCandidate) throw changed()
  const review: CharacterReview = { label: source.chapterTitle, before: { chapterId: source.chapterId, worldGroupId: source.worldGroupId },
    after: { target: getProjectCopy().text('/source_c02370c8153d812566f467e7') } }
  return { ...source, review }
}

export async function readMcpStorylineProgressRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const run = await readMcpMasterAuthoringRun(owner, skillId, runId, expectedLastSequence)
  const chapterId = run.task.storylineProgressChapterId
  if (chapterId == null) throw mcpUnavailable()
  return { ...run, chapterId, summary: { ...run.summary, chapterId, worldGroupId: run.snapshot.run.worldGroupId ?? null } }
}

export async function recoverMcpStorylineProgressStart(owner: Owner, runId: number) {
  const run = await readMcpStorylineProgressRun(owner, runId)
  const state = run.candidate && run.step.status === 'awaiting_confirmation' ? 'candidate_ready'
    : run.summary.runState === 'cancelled' ? 'cancelled' : 'needs_verification'
  return { state, result: run.summary } as const
}

export async function startMcpStorylineProgress(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { worldGroupId, chapterId, chapterTitle } = await previewMcpStorylineProgressStart(owner, input)
  const { runId } = await startMcpPinnedMasterAuthoringRun({
    owner, worldGroupId, signal: auth.signal, onRunPrepared,
    instruction: getProjectCopy().text('/source_3125f37ec0858b528c479810', { p0: chapterTitle }),
    pinnedTask: { id: `storyline-progress-${chapterId}`, agentId: 'outline', skillId,
      instruction: getProjectCopy().text('/source_4de887da795151251cc40878', { p0: chapterId, p1: chapterTitle }), storylineProgressChapterId: chapterId },
    async assertMayDispatch() {
      if ((await previewMcpStorylineProgressStart(await readAuthorizedWorkspace(auth), input)).worldGroupId !== worldGroupId) throw changed()
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    },
  })
  return recoverMcpStorylineProgressStart(owner, runId)
}

export async function readMcpStorylineProgressAttachment(owner: Owner, { runId, expectedLastSequence, part }: Read) {
  const run = await readMcpStorylineProgressRun(owner, runId, expectedLastSequence)
  const content = part.kind === 'response' ? run.responses.find(reply => reply.responseHash === part.responseHash)?.raw
    : run.summary.candidateHash === part.candidateHash ? run.candidate?.draft : undefined
  if (content === undefined) throw mcpUnavailable()
  const review: CharacterReview = { label: run.candidate?.payload.label ?? `#${runId}`, originalText: content }
  const response = part.kind === 'response'
  return { content, review, type: response ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-storyline-${part.kind}-${runId}.${response ? 'txt' : 'json'}` }
}

export async function previewMcpStorylineProgressDecision(owner: Owner, input: Change) {
  const run = await readMcpStorylineProgressRun(owner, input.runId, input.expectedLastSequence)
  const { candidate } = run, { change } = input
  const candidateEventId = candidate?.event.id, conversationId = run.snapshot.run.conversationId
  if (!candidate || candidateEventId == null || conversationId == null || run.summary.candidateHash !== input.candidateHash
    || run.step.status !== 'awaiting_confirmation' && !(change.kind === 'reject' && run.step.status === 'stale')) throw changed()
  const review: CharacterReview = { label: candidate.payload.label, originalText: candidate.draft, after: { decision: change.kind } }
  if (change.kind !== 'reject') {
    const draft = change.kind === 'revise' ? change.draft : candidate.draft
    if (change.kind === 'revise' && draft === candidate.draft) throw new McpActionError('invalid_input', new ProjectCopyText('/source_c2b47af4b20021fa964dcae2', 'The revised draft matches the current candidate.'))
    const { worldGroupId } = await readMcpChapterReviewTarget(owner, run.chapterId)
    const { snapshot, chapterContent } = await readStorylineProgressTargetV1(owner.scope.projectId, run.chapterId, owner.scope)
    if ((worldGroupId !== null && worldGroupId !== run.summary.worldGroupId)
      || snapshot.serialized !== (candidate.payload.baseSnapshot as StorylineProgressCopilotSnapshotV1)?.serialized) throw changed()
    try {
      const parsed = validateCanonicalStorylineCandidateV1({ candidate: parseStorylineProgressCandidateDraftV1(draft), chapterContent, arcs: snapshot.arcs })
      if (parsed.progress.length + parsed.crossings.length + parsed.newArcs.length === 0) throw new ProjectCopyError('/source_28d653b0675821afe5d3921f', '候选中没有可采纳的故事线映射。')
      review.after = { ...review.after, ...(change.kind === 'revise' && { draft }) }
    } catch (error) {
      const validationError = error instanceof Error ? error.message : getProjectCopy().text('/source_40e666667624df5ee14dc9a7')
      if (change.kind === 'adopt') throw new McpActionError('invalid_input', validationError)
      review.after = { ...review.after, draft, validationError }
    }
  }
  return { run, candidateEventId, conversationId, review }
}

export async function recoverMcpStorylineProgressDecision(owner: Owner, auth: McpAuthorization, runId: number, operationId: string) {
  const revision = await recoverMcpWorkEdit(auth, operationId)
  if (revision?.change === 'revise-storyline-mapping' && revision.runId === runId) {
    return { state: 'committed' as const, result: revision }
  }
  const run = await readMcpStorylineProgressRun(owner, runId)
  const { candidate } = run, conversationId = run.snapshot.run.conversationId
  const candidateEventId = candidate?.event.id
  if (!candidate || candidateEventId == null || conversationId == null
    || !await hasMcpMasterAuthorDecision(owner, { runId, conversationId, candidateEventId, operationId })) return
  if (run.summary.confirmation === 'reject' || run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  if (run.step.status === 'succeeded' && run.summary.adoptionHash
    && await isMasterAgentCandidateBusinessStateMatchingV1({ scope: owner.scope, runId, candidateEventId }, candidate)) {
    return { state: 'committed' as const, result: run.summary }
  }
}

export async function decideMcpStorylineProgress(owner: Owner, auth: McpAuthorization, input: Change, operation: { id: string; expiresAt: number }) {
  const { summary } = await readMcpStorylineProgressRun(owner, input.runId, input.expectedLastSequence)
  return withSavedMasterCopilotV1(owner.scope, summary.worldGroupId, assertDraftSaved => applyMcpWorkEditWithReceipt(
    () => recoverMcpStorylineProgressDecision(owner, auth, input.runId, operation.id),
    async () => {
      const { candidateEventId, conversationId } = await previewMcpStorylineProgressDecision(await readAuthorizedWorkspace(auth), input)
      assertDraftSaved(conversationId, candidateEventId)
      const external: MasterAgentCandidateAuthorityV1 = { candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
        operationFingerprint: hash({ operationId: operation.id }), async assertCommitAuthority(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
        } }
      const ref = { scope: owner.scope, worldGroupId: summary.worldGroupId, runId: input.runId, candidateEventId, external }
      if (input.change.kind === 'revise') {
        await updateAgentEventCandidate(candidateEventId, owner.scope.projectId, input.change.draft, owner.scope, {
          revisionProof: { expectedLastSequence: input.expectedLastSequence, expectedCandidateHash: input.candidateHash,
            tables: [db.workNoteOperationReceipts], assertCommitAuthority: external.assertCommitAuthority,
            recordRevision: (candidateHash, transaction) => recordMcpWorkEdit(auth, transaction, operation,
              { change: 'revise-storyline-mapping', runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash }),
          },
        })
      } else if (input.change.kind === 'adopt') await commitMasterAgentCandidateAdoptionV1(ref)
      else await rejectMasterAgentCandidateV1(ref)
    },
  ))
}
