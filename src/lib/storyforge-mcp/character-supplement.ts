import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { characterSupplementCandidateMatchesBusinessStateV1, parseCharacterSupplementCandidateDraftV1, parseCharacterSupplementTaskInputV1,
  readCharacterSupplementTargetV1, serializeCharacterSupplementCandidateV1, type CharacterSupplementCopilotSnapshotV1 } from '../agent/character-supplement-copilot'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1, type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { CHARACTER_DIMENSIONS, filledDimensions } from '../character/character-dimensions'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertCharacterOwner, type CharacterReview } from './characters'
import { hasMcpMasterAuthorDecision, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource, startMcpPinnedMasterAuthoringRun } from './master-authoring'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'

const skillId = 'character.supplement' as const
export const characterSupplementModelCategory = 'agent.character.supplement'
type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_character_supplement_source']
type Start = McpToolArguments['storyforge_character_supplement_start']
type Read = McpToolArguments['storyforge_character_supplement_read']
type Change = McpToolArguments['storyforge_character_supplement_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_09ce0211913c13f6fdb67c36', 'The original character source or candidate changed.'))

async function sourceFor(owner: Owner, input: Source) {
  assertCharacterOwner(owner)
  const source = await readMcpMasterAuthoringSource(owner, skillId, input.worldGroupId)
  if (source.requiresGroup) return { source, expectedRevision: null }
  const worldGroupId = source.group?.id ?? null
  const character = await readCharacterSupplementTargetV1(owner.scope, worldGroupId, input.characterId).catch(() => { throw mcpUnavailable() })
  return { source, character, worldGroupId, expectedRevision: hash({ workspace: source.sourceHash, character }) }
}

export async function describeMcpCharacterSupplementSource(owner: Owner, input: Source) {
  const { source, character, expectedRevision } = await sourceFor(owner, input)
  const alreadyFilled = new Set(character ? filledDimensions(character) : [])
  return { groups: source.groups, group: source.group, requiresGroup: source.requiresGroup, pendingRunId: source.pendingRunId,
    pendingOtherCandidate: source.pendingOtherCandidate, expectedRevision, character: character && { characterId: character.id, name: character.name, roleWeight: character.roleWeight },
    dimensions: CHARACTER_DIMENSIONS.map(({ key, label, group }) => ({ key, label, group, filled: alreadyFilled.has(key) })) }
}

export async function previewMcpCharacterSupplementStart(owner: Owner, input: Start) {
  const { source, character, worldGroupId, expectedRevision } = await sourceFor(owner, input)
  if (!character || expectedRevision !== input.expectedRevision || source.pendingRunId || source.pendingOtherCandidate) throw changed()
  let request
  try { request = parseCharacterSupplementTaskInputV1({ characterId: input.characterId, dimensions: input.dimensions, useEvidence: input.useEvidence }) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_fb792c2efaed728f9d7205df', 'Choose registered character dimensions.')) }
  const instruction = input.authorInstruction || getProjectCopy().text('/source_fcce7d525108c2cec6d9f842', { p0: character.name })
  const review: CharacterReview = { label: character.name, before: Object.fromEntries(request.dimensions.map(key => [key, character[key] ?? ''])),
    after: { selectedDimensions: request.dimensions, useEvidence: request.useEvidence, authorInstruction: instruction } }
  return { worldGroupId: worldGroupId ?? null, request, instruction, review }
}

export async function readMcpCharacterSupplementRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertCharacterOwner(owner)
  const run = await readMcpMasterAuthoringRun(owner, skillId, runId, expectedLastSequence)
  const request = run.task.characterSupplementRequest
  if (!request) throw mcpUnavailable()
  return { ...run, request, summary: { ...run.summary, target: request, worldGroupId: run.snapshot.run.worldGroupId ?? null } }
}

export async function recoverMcpCharacterSupplementStart(owner: Owner, runId: number) {
  const run = await readMcpCharacterSupplementRun(owner, runId)
  if (run.candidate && run.step.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  if (run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  return { state: 'needs_verification' as const, result: run.summary }
}

export async function startMcpCharacterSupplement(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { worldGroupId, request, instruction } = await previewMcpCharacterSupplementStart(owner, input)
  const { runId } = await startMcpPinnedMasterAuthoringRun({ owner, worldGroupId, instruction, signal: auth.signal, onRunPrepared,
    pinnedTask: { id: `character-supplement-${request.characterId}`, agentId: 'character', skillId, instruction, characterSupplementRequest: request },
    async assertMayDispatch() {
      if ((await previewMcpCharacterSupplementStart(await readAuthorizedWorkspace(auth), input)).worldGroupId !== worldGroupId) throw changed()
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    } })
  return recoverMcpCharacterSupplementStart(owner, runId)
}

export async function readMcpCharacterSupplementAttachment(owner: Owner, input: Read) {
  const run = await readMcpCharacterSupplementRun(owner, input.runId, input.expectedLastSequence)
  const { part, runId } = input
  const response = part.kind === 'response' ? run.responses.find(item => item.responseHash === part.responseHash) : undefined
  const candidate = part.kind === 'candidate' && run.summary.candidateHash === part.candidateHash ? run.candidate : undefined
  const content = response?.raw ?? candidate?.draft
  if (content === undefined) throw mcpUnavailable()
  const review: CharacterReview = { label: candidate?.payload.label ?? `#${runId}`, originalText: content }
  return { content, review, type: response ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-character-supplement-${part.kind}-${runId}.${response ? 'txt' : 'json'}` }
}

export async function previewMcpCharacterSupplementDecision(owner: Owner, input: Change) {
  const run = await readMcpCharacterSupplementRun(owner, input.runId, input.expectedLastSequence)
  const { candidate, request } = run, { change } = input
  if (!candidate || candidate.event.id == null || run.summary.candidateHash !== input.candidateHash
    || run.step.status !== 'awaiting_confirmation' && !(change.kind === 'reject' && run.step.status === 'stale')) throw changed()
  let draft: string | undefined
  let proposed: object | undefined
  if (change.kind === 'revise') {
    try {
      const parsed = parseCharacterSupplementCandidateDraftV1(change.draft, request)
      draft = serializeCharacterSupplementCandidateV1(parsed, request)
      if (draft === candidate.draft) throw new ProjectCopyError('/source_576e92bb0df227fb12a695e1', 'The revised field values match the current candidate.')
      proposed = parsed.patch
    } catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_b151bc6410afa7588993e1e8', 'Review the selected fields.')) }
  }
  if (change.kind === 'adopt') {
    proposed = parseCharacterSupplementCandidateDraftV1(candidate.draft, request).patch
  }
  const review: CharacterReview = { label: candidate.payload.label, originalText: candidate.draft, after: { decision: change.kind, fields: proposed } }
  return { run, candidate, candidateEventId: candidate.event.id, draft, review }
}

export async function recoverMcpCharacterSupplementDecision(owner: Owner, runId: number, operationId: string) {
  const saved = await readMcpSnapshotAuthorProof(owner, operationId)
  const revision = saved?.receipt.characterSupplementCandidateRevision
  if (saved && revision?.runId === runId) return { state: 'committed' as const, result: { ...revision, snapshotId: saved.snapshotId } }
  const run = await readMcpCharacterSupplementRun(owner, runId)
  const conversationId = run.snapshot.run.conversationId
  if (!run.candidate || conversationId == null || !await hasMcpMasterAuthorDecision(owner, { runId, conversationId,
    candidateEventId: run.candidate.event.id, operationId })) return undefined
  if (run.summary.confirmation === 'reject' || run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  const { candidate } = run
  if (!run.summary.adoptionHash || run.step.status !== 'succeeded' || !await characterSupplementCandidateMatchesBusinessStateV1({ scope: owner.scope,
    snapshot: candidate.payload.baseSnapshot as CharacterSupplementCopilotSnapshotV1, draft: candidate.draft })) return undefined
  const savedCharacter = await readCharacterSupplementTargetV1(owner.scope, run.summary.worldGroupId, run.request.characterId)
  return { state: 'committed' as const, result: { ...run.summary, characterId: savedCharacter.id, savedDimensions: run.request.dimensions, expectedRevision: hash(savedCharacter) } }
}

export async function decideMcpCharacterSupplement(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const before = await previewMcpCharacterSupplementDecision(owner, input)
  const { scope } = owner
  const worldGroupId = before.run.summary.worldGroupId
  return withSavedMasterCopilotV1(scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpCharacterSupplementDecision(await readAuthorizedWorkspace(auth), input)
    const { candidateEventId } = current
    assertDraftSaved(current.run.snapshot.run.conversationId!, candidateEventId)
    const external: MasterAgentCandidateAuthorityV1 = {
      candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence, operationFingerprint: hash({ operationId }),
      async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
      },
    }
    const ref = { scope, worldGroupId, runId: input.runId, candidateEventId, external }
    if (input.change.kind === 'revise') {
      if (!current.draft) throw changed()
      const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_dc7769299f13d7cee1c37208'), 'manual', owner.project.workspaceUid,
        { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
      await updateAgentEventCandidate(candidateEventId, scope.projectId, current.draft, scope, {
        revisionProof: { expectedLastSequence: input.expectedLastSequence, expectedCandidateHash: input.candidateHash, assertCommitAuthority: external.assertCommitAuthority,
          recordRevision: (candidateHash, transaction) => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
            operationId, changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
            characterSupplementCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
          }, transaction) },
      })
    } else if (input.change.kind === 'adopt') await commitMasterAgentCandidateAdoptionV1(ref)
    else await rejectMasterAgentCandidateV1(ref)
    const result = await recoverMcpCharacterSupplementDecision(owner, input.runId, operationId)
    if (!result) throw new ProjectCopyError('/source_f9cb1879c7f54392a7456e9d', '无法核对角色补全的原生决定。')
    return result
  })
}
