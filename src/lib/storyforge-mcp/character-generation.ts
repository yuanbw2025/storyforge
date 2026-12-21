import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { usePromptStore } from '../../stores/prompt'
import { buildCharacterGenerationRequestV1, parseCharacterCandidateDraft, readCharacterRosterSnapshot, type CharacterRosterSnapshot } from '../agent/character-copilot'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { freezePromptExecutionOptionsV1, type PromptExecutionRequestV1 } from '../agent/prompt-execution'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1, type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { CHARACTER_DIMENSIONS } from '../character/character-dimensions'
import { workPath } from '../home/catalog'
import type { Character } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertCharacterOwner, type CharacterReview } from './characters'
import { hasMcpMasterAuthorDecision, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource, startMcpPinnedMasterAuthoringRun } from './master-authoring'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'

const skillId = 'character.create' as const
const promptModule = 'character.generate' as const
export const characterGenerationModelCategory = AGENT_ROLE_CATEGORIES.character
type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_character_generation_start']
type Read = McpToolArguments['storyforge_character_generation_read']
type Change = McpToolArguments['storyforge_character_generation_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_e1710fd5c332851dc9b30a55', 'The saved character roster, Prompt or native candidate changed.'))
const invalid = (error: unknown) => new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_b3ab1872c14f560edc9dcfbc', 'Review the native character input.'))
const normalized = (name: string) => name.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')

async function sourceFor(owner: Owner, worldGroupId?: number, override?: Start['prompt']) {
  assertCharacterOwner(owner)
  const context = await readMcpMasterAuthoringSource(owner, skillId, worldGroupId)
  const selectedGroup = context.group?.id ?? null
  if (context.requiresGroup) return { context, expectedRevision: null }
  if (!usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const request: PromptExecutionRequestV1 = { version: 1, moduleKey: promptModule, ...override }
  const [all, frozen] = await Promise.all([readOwnedRows<Character>(owner.scope, 'characters', { owner: 'world' }),
    freezePromptExecutionOptionsV1({ request, template: usePromptStore.getState().getActive(promptModule) }).catch(error => { throw invalid(error) })])
  const characters = all.filter(row => row.isCrossWorld || (row.homeWorldGroupId ?? null) === selectedGroup)
  const expectedRevision = hash({ source: context.sourceHash, characters, templateHash: frozen.templateHash })
  const prompt = { id: frozen.template.id, name: frozen.template.name, revision: frozen.templateHash, parameters: frozen.template.parameters ?? [] }
  return { context, expectedRevision, characters, prompt, selectedGroup,
    promptExecution: { ...request, selection: { template: frozen.template, templateHash: frozen.templateHash } } }
}

export async function describeMcpCharacterGeneration(owner: Owner, worldGroupId?: number) {
  const { context, expectedRevision, characters, prompt } = await sourceFor(owner, worldGroupId)
  return { groups: context.groups, group: context.group, requiresGroup: context.requiresGroup, pendingRunId: context.pendingRunId,
    pendingOtherCandidate: context.pendingOtherCandidate, expectedRevision, characterCount: characters?.length ?? null, prompt,
    dimensions: CHARACTER_DIMENSIONS.map(({ key, label, group }) => ({ key, label, group })) }
}

export async function previewMcpCharacterGeneration(owner: Owner, input: Start) {
  const { context, expectedRevision, characters, prompt, selectedGroup, promptExecution } = await sourceFor(owner, input.worldGroupId, input.prompt)
  if (!characters || !promptExecution || expectedRevision !== input.expectedRevision || context.pendingRunId || context.pendingOtherCandidate) throw changed()
  const dimensions = new Set(input.dimensions ?? CHARACTER_DIMENSIONS.map(dimension => dimension.key))
  if (input.dimensions && dimensions.size !== input.dimensions.length) throw invalid(new ProjectCopyError('/source_cb1210b19501a6fd3ef8d66c', 'Choose each original character dimension only once.'))
  const instruction = buildCharacterGenerationRequestV1({ characters, dimensions, hint: input.authorInstruction })
  const review: CharacterReview = { label: context.group?.name ?? owner.work.title,
    before: { characterCount: characters.length, prompt: prompt?.name, promptRevision: prompt?.revision },
    after: { dimensions: [...dimensions], authorInstruction: input.authorInstruction, promptOverrides: input.prompt } }
  return { review, instruction, promptExecution, worldGroupId: selectedGroup ?? null }
}

export async function readMcpCharacterGenerationRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertCharacterOwner(owner)
  const run = await readMcpMasterAuthoringRun(owner, skillId, runId, expectedLastSequence)
  return { ...run, summary: { ...run.summary, worldGroupId: run.snapshot.run.worldGroupId ?? null,
    promptRevision: run.task.promptExecution?.templateHash ?? null } }
}

export async function recoverMcpCharacterGenerationStart(owner: Owner, runId: number) {
  const run = await readMcpCharacterGenerationRun(owner, runId)
  if (run.candidate && run.step.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  if (run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  return { state: 'needs_verification' as const, result: run.summary }
}

export async function startMcpCharacterGeneration(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { worldGroupId, instruction, promptExecution } = await previewMcpCharacterGeneration(owner, input)
  const { runId } = await startMcpPinnedMasterAuthoringRun({ owner, worldGroupId, instruction, signal: auth.signal, onRunPrepared,
    pinnedTask: { agentId: 'character', skillId, instruction, promptExecution },
    async assertMayDispatch() {
      if ((await previewMcpCharacterGeneration(await readAuthorizedWorkspace(auth), input)).worldGroupId !== worldGroupId) throw changed()
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    } })
  return recoverMcpCharacterGenerationStart(owner, runId)
}

export async function readMcpCharacterGenerationAttachment(owner: Owner, input: Read) {
  const run = await readMcpCharacterGenerationRun(owner, input.runId, input.expectedLastSequence)
  const { part, runId } = input
  const response = part.kind === 'response' ? run.responses.find(item => item.responseHash === part.responseHash) : undefined
  const candidate = part.kind === 'candidate' && run.summary.candidateHash === part.candidateHash ? run.candidate : undefined
  const content = response?.raw ?? candidate?.draft
  if (content === undefined) throw mcpUnavailable()
  const review: CharacterReview = { label: candidate?.payload.label ?? `#${runId}`, originalText: content }
  return { review, content, type: response ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-new-character-${part.kind}-${runId}.${response ? 'txt' : 'json'}` }
}

export async function previewMcpCharacterGenerationDecision(owner: Owner, input: Change) {
  const run = await readMcpCharacterGenerationRun(owner, input.runId, input.expectedLastSequence)
  const { candidate } = run, { change } = input
  if (!candidate || candidate.event.id == null || run.summary.candidateHash !== input.candidateHash
    || run.step.status !== 'awaiting_confirmation' && !(change.kind === 'reject' && run.step.status === 'stale')) throw changed()
  const original = parseCharacterCandidateDraft(candidate.draft)
  let draft: string | undefined
  let proposed
  if (change.kind !== 'reject') {
    const roster = await readCharacterRosterSnapshot(owner.scope.projectId, run.summary.worldGroupId, owner.scope)
    if ((candidate.payload.baseSnapshot as CharacterRosterSnapshot).serialized !== roster.serialized) throw changed()
    try {
      proposed = change.kind === 'revise' ? parseCharacterCandidateDraft(change.draft) : original
      if (roster.visibleNames.includes(normalized(proposed.name))) throw new ProjectCopyError('/source_3863a1efddb08001866bb7e3', 'This World already has a visible character with that name.')
      if (change.kind === 'revise') {
        draft = JSON.stringify(proposed, null, 2)
        if (draft === candidate.draft) throw new ProjectCopyError('/source_f8b167146bec4d1f0a51077f', 'The author revision matches the current candidate.')
      }
    } catch (error) { throw invalid(error) }
  }
  const review: CharacterReview = { label: original.name, originalText: candidate.draft, after: { decision: change.kind, character: proposed } }
  return { run, candidateEventId: candidate.event.id, draft, review }
}

export async function recoverMcpCharacterGenerationDecision(owner: Owner, runId: number, operationId: string) {
  const saved = await readMcpSnapshotAuthorProof(owner, operationId)
  const revision = saved?.receipt.characterGenerationCandidateRevision
  if (saved && revision?.runId === runId) return { state: 'committed' as const, result: { ...revision, snapshotId: saved.snapshotId } }
  const run = await readMcpCharacterGenerationRun(owner, runId)
  const { candidate } = run
  const conversationId = run.snapshot.run.conversationId
  if (!candidate || conversationId == null || !await hasMcpMasterAuthorDecision(owner, { runId, conversationId,
    candidateEventId: candidate.event.id, operationId })) return undefined
  if (run.summary.confirmation === 'reject' || run.summary.runState === 'cancelled') return { state: 'cancelled' as const, result: run.summary }
  if (!run.summary.adoptionHash || run.step.status !== 'succeeded') return undefined
  const approved = parseCharacterCandidateDraft(candidate.draft)
  const previous = JSON.parse((candidate.payload.baseSnapshot as CharacterRosterSnapshot).serialized) as { id: number | null }[]
  const beforeIds = new Set(previous.map(row => row.id))
  const rows = await readOwnedRows<Character>(owner.scope, 'characters', { owner: 'world' })
  const matches = rows.filter(row => row.id != null && !beforeIds.has(row.id) && (row.homeWorldGroupId ?? null) === run.summary.worldGroupId
    && !row.isCrossWorld && Object.entries(approved).every(([field, value]) => (Reflect.get(row, field) ?? '') === value))
  if (matches.length !== 1) return undefined
  const [actual] = matches
  return { state: 'committed' as const, result: { ...run.summary, characterId: actual.id, name: actual.name, expectedRevision: hash(actual), path: workPath(owner, 'characters') } }
}

export async function decideMcpCharacterGeneration(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const before = await previewMcpCharacterGenerationDecision(owner, input)
  const { scope } = owner
  const worldGroupId = before.run.summary.worldGroupId
  return withSavedMasterCopilotV1(scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpCharacterGenerationDecision(await readAuthorizedWorkspace(auth), input)
    const { candidateEventId } = current
    assertDraftSaved(current.run.snapshot.run.conversationId!, candidateEventId)
    const external: MasterAgentCandidateAuthorityV1 = { candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
      operationFingerprint: hash({ operationId }), async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
      } }
    const ref = { scope, worldGroupId, runId: input.runId, candidateEventId, external }
    if (input.change.kind === 'revise') {
      if (!current.draft) throw changed()
      const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_53410d56e1081e7af4b1b4e6'), 'manual', owner.project.workspaceUid,
        { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
      await updateAgentEventCandidate(candidateEventId, scope.projectId, current.draft, scope, {
        revisionProof: { expectedLastSequence: input.expectedLastSequence, expectedCandidateHash: input.candidateHash, assertCommitAuthority: external.assertCommitAuthority,
          recordRevision: (candidateHash, transaction) => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
            operationId, changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
            characterGenerationCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
          }, transaction) },
      })
    } else if (input.change.kind === 'adopt') await commitMasterAgentCandidateAdoptionV1(ref)
    else await rejectMasterAgentCandidateV1(ref)
    const result = await recoverMcpCharacterGenerationDecision(owner, input.runId, operationId)
    if (!result) throw new ProjectCopyError('/source_4da7774a1ccc32638c22ba14', '无法核对新角色的原生决定。')
    return result
  })
}
