import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { readInstanceAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { getAgentSkillV1 } from '../agent/skill-registry'
import {
  adoptInteractionRuntimeCandidateV1, cancelInteractionRuntimeRunV1, generateInteractionRuntimeCandidateV1,
  readInteractionRuntimeCandidateV1, resumeChatMemoryReviewV1, type InteractionMemoryCandidateV1, type InteractionRuntimeGenerationInputV1,
} from '../character-interaction/harness'
import { chatMemoryPlayerViewV1 } from '../character-interaction/memory-management'
import { CHAT_MEMORY_REVIEW_SKILL, CHAT_MEMORY_REVIEW_STEP } from '../character-interaction/memory-review-contract'
import { interactionMessageVisibleTo } from '../character-interaction/message-visibility'
import { readChatRuntimeStateAtSequenceV1 } from '../character-interaction/runtime-replay'
import { db } from '../db/schema'
import type { InteractionRuntimeMemory, ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameChatSave, checkMcpChatSaveHead, readChat, type ChatPlayerReview } from './chat-player'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_chat_player_memory_generate']
type Revision = McpToolArguments['storyforge_chat_player_memory_review_resume']
type Candidate = McpToolArguments['storyforge_chat_player_memory_candidate_read']
type Native = Awaited<ReturnType<typeof readChat>>
const curator = 'character.interaction-memory-curator'
const curatorCategory = `runtime.${curator}`
const reviewerCategory = `runtime.${CHAT_MEMORY_REVIEW_SKILL}`
const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function bindsMemorySkill(contract: AgentRunSnapshotV1['contract']) {
  return contract.executionBindings?.some(binding => binding.skillId === curator) &&
    contract.executionBindings.some(binding => binding.stepId === CHAT_MEMORY_REVIEW_STEP && binding.skillId === CHAT_MEMORY_REVIEW_SKILL)
}

async function readRun(owner: Owner, sessionId: number, runId: number) {
  const native = await readChat(owner, sessionId)
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId !== sessionId || snapshot.contract.scope.runtime?.productRuntimeSessionId !== sessionId ||
    !bindsMemorySkill(snapshot.contract)) throw mcpUnavailable()
  return { native, snapshot }
}

async function readCandidate(owner: Owner, sessionId: number, runId: number) {
  const { snapshot, candidate } = await readInteractionRuntimeCandidateV1(owner.scope, runId)
  if (candidate.kind !== 'memory-curator-candidate' || candidate.productRuntimeSessionId !== sessionId) throw mcpUnavailable()
  return { snapshot, candidate }
}

function reviewProgress(snapshot: AgentRunSnapshotV1) {
  if (snapshot.events.some(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === CHAT_MEMORY_REVIEW_STEP &&
    event.payload.artifactKind === 'raw-response')) return 'retained'
  return snapshot.events.some(event => event.type === 'model.requested' && event.payload.stepId === CHAT_MEMORY_REVIEW_STEP) ? 'unknown' : 'not_sent'
}

function displayDraft(native: Native, candidate: InteractionMemoryCandidateV1) {
  if (!candidate.contentReview) return undefined
  const draft: InteractionRuntimeMemory = { memoryId: candidate.memoryId, participantKey: candidate.participantKey, kind: candidate.memoryKind,
    content: candidate.content, sourceEventSequences: candidate.sourceEventSequences, evidenceExcerpt: candidate.evidenceExcerpt,
    importance: candidate.importance, contentReview: candidate.contentReview, status: 'proposed', proposalSequence: candidate.baseSequence + 1,
    decisionSequence: null, supersededByMemoryId: null }
  const visible = chatMemoryPlayerViewV1(native.interaction, draft)
  return visible?.reviewed && visible.content !== null ? visible : undefined
}

async function readNativeProposal(owner: Owner, candidate: InteractionMemoryCandidateV1, sequence?: number) {
  if (!candidate.commandId) return undefined
  const sessionId = candidate.productRuntimeSessionId
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, candidate.commandId]).first()
  if (!event || event.type !== 'interaction.memory.proposed' || event.projectId !== owner.scope.projectId ||
    sequence !== undefined && event.sequence !== sequence) return undefined
  const { interaction } = await readChatRuntimeStateAtSequenceV1(sessionId, event.sequence)
  const row = interaction?.memories.find(memory => memory.memoryId === candidate.memoryId && memory.proposalSequence === event.sequence && memory.status === 'proposed')
  const view = row && interaction && chatMemoryPlayerViewV1(interaction, row)
  return view?.reviewed && view.content === candidate.content && view.participantKey === candidate.participantKey ? { event, view } : undefined
}

export async function getMcpChatMemoryRun(owner: Owner, sessionId: number, runId: number): Promise<McpResult> {
  const { native, snapshot } = await readRun(owner, sessionId, runId)
  const { state: status, lastSequence, terminalReceiptHash } = snapshot.projection
  const summary = { sessionId, runId, status, lastSequence }
  if (status === 'failed' || status === 'cancelled') return { state: status, result: summary }
  const saved = await readCandidate(owner, sessionId, runId).catch(() => undefined)
  if (!saved || saved.snapshot.projection.lastSequence !== lastSequence) return { state: 'needs_verification', result: summary }
  const { candidate } = saved
  if (status === 'completed') {
    const adopted = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
    const accepted = snapshot.events.find(event => event.type === 'verification.accepted')
    const original = adopted?.type === 'runtime.candidate.adopted' && adopted.payload.candidateHash === candidate.candidateHash &&
      adopted.payload.commandIds.length === 1 && adopted.payload.commandIds[0] === candidate.commandId
      ? await readNativeProposal(owner, candidate, adopted.payload.resultingSequence) : undefined
    if (!original || !terminalReceiptHash || accepted?.type !== 'verification.accepted' || accepted.payload.receiptHash !== terminalReceiptHash) {
      return { state: 'needs_verification', result: summary }
    }
    return { state: 'committed', result: { ...summary, memoryId: candidate.memoryId, eventSequence: original.event.sequence,
      memoryStatus: 'proposed', receiptHash: terminalReceiptHash } }
  }
  if (!candidate.contentReview) return { state: 'needs_verification', result: { ...summary, pendingReview: reviewProgress(snapshot) } }
  const isCurrent = candidate.baseSequence === native.view.baseSequence && candidate.stateHash === native.view.baseStateHash
  const original = isCurrent ? undefined : await readNativeProposal(owner, candidate, native.view.baseSequence)
  const visible = isCurrent ? displayDraft(native, candidate) : original?.view
  if (!visible) return { state: 'needs_verification', result: summary }
  return { state: 'candidate_ready', result: { ...summary, candidateHash: candidate.candidateHash, participantKey: candidate.participantKey,
    memoryId: candidate.memoryId, proposalSaved: !!original } }
}

async function checkMemoryGeneration(owner: Owner, input: Generate) {
  const native = await checkMcpChatSaveHead(owner, input)
  const { view, interaction } = native
  const participant = view.participants.find(item => item.key === input.participantKey)
  if (view.status !== 'active' || !participant || !interaction.activeScene) throw mcpUnavailable()
  const shared = interaction.messages.some(message => message.supersededBySequence == null &&
    interactionMessageVisibleTo(message, interaction.playerKey) && interactionMessageVisibleTo(message, participant.key))
  if (!shared) throw conflict(new ProjectCopyText('/source_466f7679aa272f4e2099f21a', 'This role has no shared original message available for a memory proposal.'))
  const runs = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).toArray()
  if (runs.some(row => {
    const contract = JSON.parse(row.contractJson) as AgentRunSnapshotV1['contract']
    return contract.scope.runtime?.baseSequence === input.baseSequence && bindsMemorySkill(contract)
  })) throw conflict(new ProjectCopyText('/source_0b26c656ebb2fb1fb7515889', 'This save head already has an original memory run. Check its state before requesting another call.'))
  return { native, participant }
}

export function captureMcpChatMemoryReviewer(owner: Owner) {
  return captureMcpModel(reviewerCategory, owner.scope.projectId)
}

export async function prepareMcpChatMemoryGeneration(owner: Owner, input: Generate) {
  const { native, participant } = await checkMemoryGeneration(owner, input)
  const [model, reviewer] = await Promise.all([captureMcpModel(curatorCategory, owner.scope.projectId), captureMcpChatMemoryReviewer(owner)])
  const { view } = native
  const review: ChatPlayerReview = { action: 'memory-generate', scene: view.scene?.title, baseSequence: view.baseSequence,
    audience: [participant.name], maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(curator).maxOutputTokens),
    narrativeReviewer: { model: reviewer.model, provider: reviewer.provider, destination: reviewer.destination,
      maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(CHAT_MEMORY_REVIEW_SKILL).maxOutputTokens) } }
  return { view, review, model, reviewer }
}

function assertMemoryDispatch(auth: McpAuthorization, models: ReadonlyArray<McpCapturedModel | undefined>, sessionId: number, getRunId: () => number | undefined):
  NonNullable<InteractionRuntimeGenerationInputV1['assertModelDispatchAuthority']> {
  return async (actual, category) => {
    await assertMcpActualModel(models, actual, category)
    const owner = await readAuthorizedWorkspace(auth), id = getRunId()
    if (id === undefined) throw mcpUnavailable()
    const { snapshot, native } = await readRun(owner, sessionId, id)
    const boundary = snapshot.contract.scope.runtime!
    if (snapshot.projection.state !== 'running' || native.view.baseSequence !== boundary.baseSequence || native.view.baseStateHash !== boundary.stateHash) {
      throw conflict(new ProjectCopyText('/source_0c9709a53a1d1870bfed4cb4', 'The original memory run or chat save head changed.'))
    }
  }
}

export async function generateMcpChatMemory(owner: Owner, auth: McpAuthorization, input: Generate,
  model: McpCapturedModel | undefined, reviewer: McpCapturedModel | undefined, bind: (id: number) => Promise<void>) {
  const { native, participant } = await checkMemoryGeneration(owner, input)
  const models = [model, reviewer]
  const aiConfig = await readMcpConfirmedModelConfig(models, new ProjectCopyText('/source_9e9380b1eb22839ae25d961a', 'Configure the memory draft and review connections in StoryForge.'))
  await assertWorkspaceCommitAuthority(auth)
  let runId: number | undefined
  const generated = await generateInteractionRuntimeCandidateV1({ scope: owner.scope, productRuntimeSessionId: input.sessionId,
    participantKey: participant.key, skillId: curator, aiConfig, signal: auth.signal,
    objective: getProjectCopy().text('/source_49950ed1e883da49effa4d8c', { p0: native.interaction.activeScene!.sceneId }),
    expectedSaveHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    onRunCreated: async id => { await bind(id); runId = id },
    assertModelDispatchAuthority: assertMemoryDispatch(auth, models, input.sessionId, () => runId),
  })
  return getMcpChatMemoryRun(await readAuthorizedWorkspace(auth), input.sessionId, generated.snapshot.run.id)
}

export async function prepareMcpChatMemoryCandidate(owner: Owner, input: Candidate, record = false) {
  const { native } = await readRun(owner, input.sessionId, input.runId)
  const { snapshot, candidate } = await readCandidate(owner, input.sessionId, input.runId)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || candidate.candidateHash !== input.candidateHash ||
    !['running', 'verifying'].includes(snapshot.projection.state)) throw conflict(new ProjectCopyText('/source_e3e09783a54af6768c758fb8', 'Read the current revision of the original memory proposal.'))
  const isCurrent = candidate.baseSequence === native.view.baseSequence && candidate.stateHash === native.view.baseStateHash
  const proposal = isCurrent ? undefined : await readNativeProposal(owner, candidate, native.view.baseSequence)
  const projection = isCurrent ? displayDraft(native, candidate) : proposal?.view
  if (!projection) throw mcpUnavailable()
  const review: ChatPlayerReview = { action: record ? 'memory-candidate-record' : 'memory-candidate-read', baseSequence: native.view.baseSequence,
    scene: native.view.scene?.title, memoryRunId: input.runId, record: { kind: 'memory', identity: projection.memoryId, label: projection.kind,
      participant: projection.participantName, text: projection.content, evidence: projection.excerpt, sources: projection.sources } }
  return { native, review, candidate, projection }
}

export async function recordMcpChatMemoryCandidate(owner: Owner, auth: McpAuthorization, input: Candidate) {
  const { native, candidate } = await prepareMcpChatMemoryCandidate(owner, input, true)
  await assertWorkspaceCommitAuthority(auth)
  const committed = await adoptInteractionRuntimeCandidateV1({ scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    assertMemoryCommitAuthority: async (session: ProductRuntimeSession) => {
      await assertWorkspaceCommitAuthority(auth)
      assertSameChatSave(session, native.session)
    } })
  const { event } = committed
  if (event?.type !== 'interaction.memory.proposed' || event.commandId !== candidate.commandId) throw new ProjectCopyError('/source_c2c619029c8a04d684c1c1fd', 'The original memory proposal could not be verified.')
  const result = await getMcpChatMemoryRun(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
  if (result.state !== 'committed') throw new ProjectCopyError('/source_80de63053aa2a41ae6f5eb0f', 'The original memory proposal receipt could not be verified.')
  return result
}

export async function prepareMcpChatMemoryReviewResume(owner: Owner, input: Revision) {
  const { native } = await readRun(owner, input.sessionId, input.runId)
  const { snapshot, candidate } = await readCandidate(owner, input.sessionId, input.runId)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || snapshot.projection.state !== 'running' || candidate.contentReview ||
    candidate.baseSequence !== native.view.baseSequence || candidate.stateHash !== native.view.baseStateHash) {
    throw conflict(new ProjectCopyText('/source_70bd421f24823aab9cbca33d', 'There is no pending memory review at this save and run revision.'))
  }
  const progress = reviewProgress(snapshot)
  if (progress === 'unknown') throw conflict(new ProjectCopyText('/source_a1230a4e29095c6d8cc2a18b', 'The outcome of the original memory review is unknown. It will not be sent again.'))
  const view = native.view
  const review: ChatPlayerReview = { action: 'memory-resume-review', scene: view.scene?.title, baseSequence: view.baseSequence, memoryRunId: input.runId,
    ...(progress === 'not_sent' && { maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(CHAT_MEMORY_REVIEW_SKILL).maxOutputTokens) }) }
  return { view, review, dispatch: progress === 'not_sent' }
}

export async function resumeMcpChatMemoryReview(owner: Owner, auth: McpAuthorization, input: Revision, model?: McpCapturedModel) {
  const { dispatch } = await prepareMcpChatMemoryReviewResume(owner, input)
  const aiConfig = dispatch ? await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_672784bf67109e973423efa8', 'Configure the original memory review connection in StoryForge.')) : undefined
  await assertWorkspaceCommitAuthority(auth)
  await resumeChatMemoryReviewV1({ scope: owner.scope, aiConfig, signal: auth.signal, runId: input.runId,
    assertModelDispatchAuthority: assertMemoryDispatch(auth, [model], input.sessionId, () => input.runId) })
  return getMcpChatMemoryRun(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
}

export async function prepareMcpChatMemoryRunCancel(owner: Owner, input: Revision) {
  const { native: { view, session }, snapshot } = await readRun(owner, input.sessionId, input.runId)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || !['running', 'paused'].includes(snapshot.projection.state) ||
    snapshot.events.some(event => event.type === 'runtime.candidate.adopted')) throw conflict(new ProjectCopyText('/source_dca388bf3fb16d82d846e8d1', 'The memory run cannot be ended at this revision.'))
  const commandId = `harness:${input.runId}:memory-curator-candidate`
  if (await db.productRuntimeEvents.where('[sessionId+commandId]').equals([input.sessionId, commandId]).first()) {
    throw conflict(new ProjectCopyText('/source_2a79ac0cc0a9111276c83516', 'The original native memory proposal is already recorded.'))
  }
  const review: ChatPlayerReview = { action: 'memory-run-cancel', scene: view.scene?.title, baseSequence: view.baseSequence, memoryRunId: input.runId }
  return { view, review, session }
}

export async function cancelMcpChatMemoryRun(owner: Owner, auth: McpAuthorization, input: Revision) {
  const { session } = await prepareMcpChatMemoryRunCancel(owner, input)
  await cancelInteractionRuntimeRunV1({ scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    reason: 'player-cancelled-memory-run', assertCommitAuthority: async transaction => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      const current = await transaction!.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name).get(input.sessionId)
      if (!current) throw mcpUnavailable()
      assertSameChatSave(current, session)
      if (current.runtimeHeadSequence !== session.runtimeHeadSequence || current.runtimeHeadStateHash !== session.runtimeHeadStateHash) {
        throw conflict(new ProjectCopyText('/source_c70cdd3c3708d34957a90b3f', 'The chat save changed while cancelling this memory run.'))
      }
    } })
  return getMcpChatMemoryRun(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
}
