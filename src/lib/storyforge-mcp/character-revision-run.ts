import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import {
  assertCharacterRevisionCandidateSourceV1, captureCharacterRevisionSourceV1, characterRevisionCandidateMatchesBusinessStateV1,
  decideCharacterRevisionCandidateV1, parseCharacterRevisionCandidateDraftV1, parseCharacterRevisionTaskInputV1,
  serializeCharacterRevisionCandidateV1, type CharacterRevisionCopilotSnapshotV1,
} from '../agent/character-revision-copilot'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1, type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { db } from '../db/schema'
import { buildCharacterRevisionSnapshot, formatCharacterRevisionPlanClipboardV1 } from '../story-planning/character-revision'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpCharacterDrivenOwner, readMcpCharacterDrivenPlan, type McpCharacterDrivenReview } from './character-driven'
import { hasMcpMasterAuthorDecision, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource, startMcpPinnedMasterAuthoringRun } from './master-authoring'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'

const skillId = 'outline.character-revision' as const
export const characterRevisionModelCategory = AGENT_ROLE_CATEGORIES.outline + '.character-revision'
type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_character_revision_source']
type Start = McpToolArguments['storyforge_work_character_revision_start']
type Read = McpToolArguments['storyforge_work_character_revision_read']
type Copy = McpToolArguments['storyforge_work_character_revision_plan_copy']
type Change = McpToolArguments['storyforge_work_character_revision_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_5b04f7aabbb58c96e5fe55a5', 'The original character-revision sources, candidate or outline changed.'))
const invalid = (error: unknown) => new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_0c6b268d83474226db66ed2f', 'Check the native character-revision selection.'))

async function sourceFor(owner: Owner, input: Source) {
  assertMcpCharacterDrivenOwner(owner)
  const [context, revision, plan] = await Promise.all([readMcpMasterAuthoringSource(owner, skillId, input.worldGroupId),
    buildCharacterRevisionSnapshot(owner.scope), input.planId == null ? null : readMcpCharacterDrivenPlan(owner, input.planId)])
  return { context, revision, plan, expectedRevision: context.sourceHash == null ? null : hash({ source: context.sourceHash, revision, plan }) }
}

export async function describeMcpCharacterRevisionSource(owner: Owner, input: Source) {
  const { context, revision, plan, expectedRevision } = await sourceFor(owner, input)
  return { groups: context.groups, group: context.group, requiresGroup: context.requiresGroup, pendingRunId: context.pendingRunId,
    pendingOtherCandidate: context.pendingOtherCandidate, expectedRevision, plan: plan && { planId: plan.id, name: plan.name },
    lastWrittenOrdinal: revision.lastWrittenOrdinal, plannedChapterCount: revision.plannedChapterCount,
    availableFutureNodes: revision.chapters.filter(row => !row.written && row.ordinal > revision.lastWrittenOrdinal).slice(0, 100)
      .map(({ outlineNodeId, chapterId, ordinal, title, volumeTitle, worldGroupId }) => ({ outlineNodeId, chapterId, ordinal, title, volumeTitle, worldGroupId })) }
}

export async function previewMcpCharacterRevisionStart(owner: Owner, input: Start) {
  const { context, plan, expectedRevision } = await sourceFor(owner, input)
  if (context.requiresGroup) throw invalid(new ProjectCopyError('/source_e08f06180ea0ad6a51967b63', 'Select the World group for this native analysis.'))
  if (expectedRevision !== input.expectedRevision || context.pendingRunId || context.pendingOtherCandidate) throw changed()
  const { characterId } = input.request
  if (characterId != null && !await assertRecordInScope(owner.scope, 'characters', await db.characters.get(characterId), { owner: 'world' })) throw mcpUnavailable()
  const original = parseCharacterRevisionTaskInputV1({ ...input.request, planId: plan?.id ?? null, characterName: '' })
  const snapshot = await captureCharacterRevisionSourceV1(owner.scope, original).catch(error => { throw invalid(error) })
  if (!snapshot.revision.chapters.some(chapter => !chapter.written && chapter.ordinal > snapshot.request.protectedThroughOrdinal)) {
    throw invalid(new ProjectCopyError('/source_95136e923f8de58f1b267b10', 'The selected protection boundary leaves no unwritten chapters to revise.'))
  }
  const review: McpCharacterDrivenReview = { action: 'analyze-revision', title: snapshot.request.characterName || plan?.name,
    before: { worldGroup: context.group?.name, plan: plan?.name, lastWrittenOrdinal: snapshot.revision.lastWrittenOrdinal }, after: snapshot.request }
  return { snapshot, review, worldGroupId: context.group?.id ?? null }
}

export async function getMcpCharacterRevisionRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpCharacterDrivenOwner(owner)
  const run = await readMcpMasterAuthoringRun(owner, skillId, runId, expectedLastSequence)
  const source = run.task.characterRevisionRequest
  if (!source) throw mcpUnavailable()
  return { ...run, summary: { ...run.summary, planId: source.planId, characterId: source.characterId, protectedThroughOrdinal: source.protectedThroughOrdinal } }
}

export async function recoverMcpCharacterRevisionStart(owner: Owner, runId: number) {
  const run = await getMcpCharacterRevisionRun(owner, runId)
  if (run.candidate && run.step.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  if (run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  return { state: 'needs_verification' as const, result: run.summary }
}

export async function startMcpCharacterRevision(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { snapshot, worldGroupId } = await previewMcpCharacterRevisionStart(owner, input)
  const instruction = getProjectCopy().text('/source_56b13a889e603e63f35870e7')
  const { runId } = await startMcpPinnedMasterAuthoringRun({ owner, worldGroupId, instruction, signal: auth.signal, onRunPrepared,
    pinnedTask: { agentId: 'outline', skillId, instruction, characterRevisionRequest: snapshot.request },
    async assertMayDispatch() {
      const current = await previewMcpCharacterRevisionStart(await readAuthorizedWorkspace(auth), input)
      if (current.snapshot.serialized !== snapshot.serialized || current.worldGroupId !== worldGroupId) throw changed()
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    } })
  return recoverMcpCharacterRevisionStart(owner, runId)
}

export async function readMcpCharacterRevisionAttachment(owner: Owner, input: Read) {
  const run = await getMcpCharacterRevisionRun(owner, input.runId, input.expectedLastSequence)
  const { part } = input
  const response = part.kind === 'response' ? run.responses.find(row => row.responseHash === part.responseHash) : undefined
  const candidate = part.kind === 'candidate' && run.summary.candidateHash === part.candidateHash ? run.candidate : undefined
  const content = response?.raw ?? candidate?.draft
  if (content === undefined) throw changed()
  const review: McpCharacterDrivenReview = { action: 'read-revision', title: candidate?.payload.label ?? `#${input.runId}`, originalText: content }
  return { review, content, type: response ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-character-revision-${part.kind}-${input.runId}.${response ? 'txt' : 'json'}` }
}

export async function prepareMcpCharacterRevisionPlanCopy(owner: Owner, input: Copy) {
  const { candidate, step, summary } = await getMcpCharacterRevisionRun(owner, input.runId, input.expectedLastSequence)
  if (!candidate || step.status !== 'awaiting_confirmation' || summary.candidateHash !== input.candidateHash) throw changed()
  const base = candidate.payload.baseSnapshot as CharacterRevisionCopilotSnapshotV1
  const { plan } = parseCharacterRevisionCandidateDraftV1(candidate.draft, base)
  const text = formatCharacterRevisionPlanClipboardV1(plan)
  const review: McpCharacterDrivenReview = { action: 'copy-revision', title: candidate.payload.label, originalText: text }
  return { review, file: new Blob([text], { type: 'text/plain' }),
    source: { runId: input.runId, lastSequence: summary.lastSequence, candidateHash: input.candidateHash } }
}

export async function previewMcpCharacterRevisionDecision(owner: Owner, input: Change) {
  const run = await getMcpCharacterRevisionRun(owner, input.runId, input.expectedLastSequence)
  const { candidate } = run, { decision } = input
  if (!candidate || candidate.event.id == null || run.summary.candidateHash !== input.candidateHash
    || run.step.status !== 'awaiting_confirmation' && !(decision.kind === 'reject' && run.step.status === 'stale')) throw changed()
  const base = candidate.payload.baseSnapshot as CharacterRevisionCopilotSnapshotV1
  const candidateEventId = candidate.event.id
  const worldGroupId = run.snapshot.run.worldGroupId ?? null
  const review: McpCharacterDrivenReview = { action: 'reject-revision', title: candidate.payload.label }
  if (decision.kind === 'reject') return { run, base, candidateEventId, worldGroupId, review }
  await assertCharacterRevisionCandidateSourceV1(owner.scope, worldGroupId, base).catch(() => { throw changed() })
  const original = parseCharacterRevisionCandidateDraftV1(candidate.draft, base)
  const decided = (() => {
    try {
      if (new Set(decision.outlineNodeIds).size !== decision.outlineNodeIds.length) throw new ProjectCopyError('/source_dd9b3d68ce669cd2301610e4', 'Choose distinct original patches.')
      return decideCharacterRevisionCandidateV1(original, decision.optionId, decision.outlineNodeIds)
    } catch (error) { throw invalid(error) }
  })()
  const chosen = decided.plan.options.find(option => option.id === decision.optionId)!
  const selected = new Set(decision.outlineNodeIds)
  const patches = chosen.patches.filter(patch => selected.has(patch.outlineNodeId))
  review.action = 'apply-revision'
  review.after = { option: chosen.label, protectedThroughOrdinal: base.request.protectedThroughOrdinal, patches }
  return { run, base, candidateEventId, worldGroupId, review, draft: serializeCharacterRevisionCandidateV1(decided) }
}

export async function recoverMcpCharacterRevisionDecision(owner: Owner, runId: number, operationId: string) {
  const run = await getMcpCharacterRevisionRun(owner, runId)
  if (!run.candidate || run.snapshot.run.conversationId == null) return undefined
  const candidate = run.candidate
  const saved = await readMcpSnapshotAuthorProof(owner, operationId)
  const selection = saved?.receipt.characterRevisionSelection
  const confirmed = await hasMcpMasterAuthorDecision(owner, { runId, conversationId: run.snapshot.run.conversationId,
    candidateEventId: candidate.event.id, operationId })
  if (!confirmed) return selection?.runId === runId && selection.candidateHash === run.summary.candidateHash
    ? { state: 'needs_verification' as const, result: { ...run.summary, outlineNodeIds: selection.outlineNodeIds } }
    : undefined
  if (run.summary.confirmation === 'reject' || run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  if (!saved || !selection || selection.runId !== runId || selection.candidateHash !== run.summary.candidateHash || !run.summary.adoptionHash
    || !await characterRevisionCandidateMatchesBusinessStateV1({ scope: owner.scope, snapshot: candidate.payload.baseSnapshot as CharacterRevisionCopilotSnapshotV1, draft: candidate.draft })) return undefined
  return { state: 'committed' as const, result: { ...run.summary, outlineNodeIds: selection.outlineNodeIds, snapshotId: saved.snapshotId } }
}

export async function decideMcpCharacterRevision(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const initial = await previewMcpCharacterRevisionDecision(owner, input)
  const { scope } = owner
  return withSavedMasterCopilotV1(scope, initial.worldGroupId, async assertDraftSaved => {
    const current = await previewMcpCharacterRevisionDecision(await readAuthorizedWorkspace(auth), input)
    const { base, candidateEventId, worldGroupId } = current
    assertDraftSaved(current.run.snapshot.run.conversationId!, candidateEventId)
    const ref = { scope, worldGroupId, runId: input.runId, candidateEventId }
    const assertCommitAuthority = async (transaction: Transaction) => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
    }
    const external: MasterAgentCandidateAuthorityV1 = { candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
      operationFingerprint: hash({ operationId }), assertCommitAuthority }
    const { decision } = input
    if (decision.kind === 'reject') await rejectMasterAgentCandidateV1({ ...ref, external })
    else {
      if (!current.draft) throw changed()
      const draft = current.draft
      const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_2d3e322456dde18583693c6e'), 'manual', owner.project.workspaceUid,
        { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
      const recordSelection = (candidateHash: string, transaction: Transaction) => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: decision.outlineNodeIds.length, changeCount: decision.outlineNodeIds.length, postStateHash: candidateHash,
        characterRevisionSelection: { runId: input.runId, candidateHash, outlineNodeIds: decision.outlineNodeIds },
      }, transaction)
      const mustSaveSelection = current.run.candidate?.draft !== draft
      if (mustSaveSelection) {
        await updateAgentEventCandidate(candidateEventId, scope.projectId, draft, scope, {
          revisionProof: { expectedLastSequence: input.expectedLastSequence, expectedCandidateHash: input.candidateHash,
            assertCommitAuthority, recordRevision: recordSelection },
        })
      }
      await assertCharacterRevisionCandidateSourceV1(scope, worldGroupId, base).catch(() => { throw changed() })
      const snapshot = await readAgentRunV1(scope, input.runId)
      const candidateHash = snapshot.projection.steps['master:' + current.run.task.id]?.candidateHash
      const proof = mustSaveSelection ? await readMcpSnapshotAuthorProof(owner, operationId) : undefined
      const selectedHash = mustSaveSelection ? proof?.receipt.characterRevisionSelection?.candidateHash : input.candidateHash
      if (!candidateHash || candidateHash !== selectedHash) throw changed()
      await commitMasterAgentCandidateAdoptionV1({ ...ref, external: { ...external, candidateHash, expectedLastSequence: snapshot.projection.lastSequence,
        ...(!mustSaveSelection && { assertReviewedAdoption: transaction => recordSelection(candidateHash, transaction) }) } })
    }
    const proof = await recoverMcpCharacterRevisionDecision(owner, input.runId, operationId)
    if (!proof) throw new ProjectCopyError('/source_c455011c89ea19497f1d5e83', '无法核对角色变更章纲的原生决定。')
    return proof
  })
}
