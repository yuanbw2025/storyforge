import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { readInstanceAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { readChatActionTerminalReceiptV1 } from '../character-interaction/action-terminal-receipt'
import {
  adoptInteractionRuntimeCandidateV1, cancelInteractionRuntimeRunV1, readInteractionRuntimeCandidateV1,
  resumeChatNarrativeReviewV1, type InteractionRuntimeGenerationInputV1,
} from '../character-interaction/harness'
import { listChatContextInspectionsV1, readChatContextInspectionV1 } from '../character-interaction/context-inspector'
import { readChatRunProgressV1 } from '../character-interaction/run-progress'
import { readChatNarrativeOptionsPreviewV1 } from '../character-interaction/narrative-options-preview'
import {
  advanceChatNarrativeTurnV1, prepareChatNarrativeTurnResumeV1, prepareChatNarrativeTurnV1, resumeChatNarrativeTurnV1,
} from '../character-interaction/narrative-turn'
import { CHAT_ACTION_REVIEW_STEP_V1 } from '../character-interaction/situation-harness'
import { db } from '../db/schema'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameChatSave, checkMcpChatSaveHead, readMcpChatPlayer, type ChatPlayerReview } from './chat-player'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Compare = McpToolArguments['storyforge_chat_player_narrative_compare']
type ReadOptions = McpToolArguments['storyforge_chat_player_narrative_read']
type Select = McpToolArguments['storyforge_chat_player_narrative_select']
type RunRevision = McpToolArguments['storyforge_chat_player_narrative_resume_review']
type Model = McpCapturedModel
type BindRun = (runId: number) => Promise<void>
const optionsSkill = 'character.chat-narrative-options'
const reviewerSkill = 'character.chat-narrative-options-review'
const optionsCategory = `runtime.${optionsSkill}`
const reviewCategory = `runtime.${reviewerSkill}`
const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

export function reviewProgress(snapshot: AgentRunSnapshotV1) {
  if (snapshot.events.some(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === CHAT_ACTION_REVIEW_STEP_V1 && event.payload.artifactKind === 'raw-response')) return 'retained'
  if (snapshot.events.some(event => event.type === 'model.requested' && event.payload.stepId === CHAT_ACTION_REVIEW_STEP_V1)) return 'unknown'
  return 'not_sent'
}

function selectionEvent(snapshot: AgentRunSnapshotV1) {
  return snapshot.events.find(event => event.type === 'confirmation.recorded' && event.payload.decision === 'adopt')
}

export async function getMcpChatProgress(owner: Owner, { sessionId, runId }: McpToolArguments['storyforge_chat_player_run_progress']) {
  await readMcpChatPlayer(owner, sessionId)
  const progress = await readChatRunProgressV1(owner.scope, sessionId, runId).catch(() => { throw mcpUnavailable() })
  return { sessionId, runId, ...progress }
}

export async function listMcpChatContexts(owner: Owner, { sessionId, offset = 0 }: McpToolArguments['storyforge_chat_player_narrative_context_list']) {
  if (!(await readMcpChatPlayer(owner, sessionId)).narrative) throw mcpUnavailable()
  const rows = await listChatContextInspectionsV1(owner.scope, sessionId)
  const entries = rows.slice(offset, offset + 30)
  return { sessionId, entries, total: rows.length, nextOffset: offset + entries.length < rows.length ? offset + entries.length : null }
}

export async function readMcpChatContext(owner: Owner, { sessionId, runId }: McpToolArguments['storyforge_chat_player_narrative_context_read'],
  signal: AbortSignal) {
  const view = await readMcpChatPlayer(owner, sessionId)
  if (!view.narrative) throw mcpUnavailable()
  const projection = await readChatContextInspectionV1(owner.scope, sessionId, runId).catch(() => { throw mcpUnavailable() })
  if (!projection.available) throw new McpActionError('not_available', projection.reason)
  if (projection.runId !== runId || projection.sourceReleaseHash !== view.runtimeSourceHash) throw mcpUnavailable()
  const preview = JSON.stringify(projection)
  const blob = new Blob([preview], { type: 'application/json' })
  const hash = await hashMcpFile(blob, signal)
  const review: ChatPlayerReview = { action: 'narrative-context', baseSequence: projection.baseSequence, narrativeActor: projection.actorName,
    narrativeRunId: runId, context: { hash, inputTokens: projection.inputTokens, preview } }
  return { title: view.title, blob, review, hash }
}

async function readRun(owner: Owner, sessionId: number, runId: number) {
  const view = await readMcpChatPlayer(owner, sessionId)
  if (!view.narrative) throw mcpUnavailable()
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId !== sessionId || snapshot.contract.scope.runtime?.productRuntimeSessionId !== sessionId ||
    !snapshot.contract.executionBindings?.some(binding => binding.skillId === optionsSkill)) throw mcpUnavailable()
  return { view, snapshot }
}

async function readOptions(owner: Owner, sessionId: number, runId: number) {
  const saved = await readInteractionRuntimeCandidateV1(owner.scope, runId)
  if (saved.candidate.kind !== 'chat-narrative-options-candidate' || saved.candidate.productRuntimeSessionId !== sessionId) throw mcpUnavailable()
  return { ...saved, candidate: saved.candidate }
}

export async function getMcpChatNarrative(owner: Owner, sessionId: number, runId: number): Promise<McpResult> {
  const { snapshot } = await readRun(owner, sessionId, runId)
  const { state: status, lastSequence, terminalReceiptHash } = snapshot.projection
  const summary = { sessionId, runId, status, lastSequence }
  if (status === 'completed') {
    await readChatActionTerminalReceiptV1(owner.scope, snapshot)
    const adoption = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
    const selection = selectionEvent(snapshot)
    const accepted = snapshot.events.find(event => event.type === 'verification.accepted')
    if (!terminalReceiptHash || accepted?.type !== 'verification.accepted' || accepted.payload.receiptHash !== terminalReceiptHash ||
      adoption?.type !== 'runtime.candidate.adopted' || adoption.payload.commandIds.length !== 1 || selection?.type !== 'confirmation.recorded' ||
      adoption.payload.candidateHash !== selection.payload.candidateHash) {
      return { state: 'needs_verification', result: summary }
    }
    const command = adoption.payload.commandIds[0]
    const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, command]).first()
    if (event?.type !== 'interaction.narrative.action-reviewed.committed' || event.projectId !== owner.scope.projectId ||
      event.sequence !== adoption.payload.resultingSequence || !command.endsWith(':' + selection.payload.reviewItemId)) {
      return { state: 'needs_verification', result: summary }
    }
    return { state: 'committed', result: { ...summary, optionKey: selection.payload.reviewItemId,
      eventSequence: adoption.payload.resultingSequence, receiptHash: terminalReceiptHash } }
  }
  if (status === 'cancelled' || status === 'failed') return { state: status, result: summary }
  const saved = await readOptions(owner, sessionId, runId).catch(() => undefined)
  if (!saved || saved.snapshot.projection.lastSequence !== lastSequence) return { state: 'needs_verification', result: summary }
  if (!saved.candidate.review) return { state: 'needs_verification', result: { ...summary,
    triggerSequence: saved.candidate.triggerSequence, pendingReview: reviewProgress(saved.snapshot) } }
  const projection = await readChatNarrativeOptionsPreviewV1(owner.scope, sessionId, runId)
  if (projection.unavailableReason) return { state: 'needs_verification', result: summary }
  return { state: 'candidate_ready', result: { ...summary, candidateHash: saved.candidate.candidateHash,
    triggerSequence: saved.candidate.triggerSequence, selectedOptionKey: projection.selectedOptionKey,
    optionKeys: projection.options.map(option => option.key) } }
}

function compareSelection(owner: Owner, input: Compare) {
  return { scope: owner.scope, sessionId: input.sessionId, expectedSequence: input.baseSequence,
    participantKey: input.participantKey, actionLimit: 1 }
}

async function reviewCompare(owner: Owner, input: Compare) {
  const { view, session, messages } = await checkMcpChatSaveHead(owner, input)
  if (!view.narrative || view.status !== 'active') throw mcpUnavailable()
  const participant = view.participants.find(item => item.key === input.participantKey)
  if (!participant) throw mcpUnavailable()
  const selected = compareSelection(owner, input), source = input.source
  try {
    if (source.kind === 'resume') {
      if (input.audienceKeys !== undefined) throw conflict(new ProjectCopyText('/source_f1fcbe9f619b17f496566b70', 'The original turn keeps its existing conversation audience.'))
      const { actor, trigger } = await prepareChatNarrativeTurnResumeV1({ ...selected,
        candidateOnly: { stateHash: input.baseStateHash, triggerSequence: source.triggerSequence } })
      if (actor !== input.participantKey) throw conflict(new ProjectCopyText('/source_8fba674c2fcf1ce61c761e18', 'The original turn is scheduled for another participant.'))
      return { view, session, review: { action: 'narrative-compare', scene: view.scene?.title, baseSequence: view.baseSequence,
        narrativeSource: source.kind, narrativeActor: participant.name, audience: view.participants
          .filter(item => trigger.direction?.audienceParticipantKeys?.includes(item.key) ?? true).map(item => item.name) } satisfies ChatPlayerReview }
    }
    const replyToSequence = source.kind === 'player-response' ? source.replyToSequence : undefined
    const message = replyToSequence === undefined ? undefined : messages.find(item => item.role === 'player' && item.eventSequence === replyToSequence)
    if (source.kind === 'player-response' && !message) throw mcpUnavailable()
    const plan = await prepareChatNarrativeTurnV1({ ...selected, kind: source.kind, replyToSequence,
      audienceKeys: input.audienceKeys, candidateOnly: { stateHash: input.baseStateHash } })
    if (!plan) throw conflict(new ProjectCopyText('/source_aacd82b8028b51038b1c3990', 'The saved player action has already received its narrative turn.'))
    return { view, session, review: { action: 'narrative-compare', scene: view.scene?.title, baseSequence: view.baseSequence,
      narrativeSource: source.kind, narrativeActor: participant.name, text: message?.text, audience: view.participants
        .filter(item => plan.requestedDirection?.audienceParticipantKeys?.includes(item.key) ?? true).map(item => item.name) } satisfies ChatPlayerReview }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw conflict(error instanceof Error ? error.message : new ProjectCopyText('/source_934461e287d94da6bac9e40e', 'The narrative turn has changed.'))
  }
}

export async function prepareMcpChatNarrativeCompare(owner: Owner, input: Compare) {
  const { view, review } = await reviewCompare(owner, input)
  const [model, reviewer] = await Promise.all([captureMcpModel(optionsCategory, owner.scope.projectId), captureMcpChatNarrativeReviewer(owner)])
  return { view, model, reviewer, review: { ...review,
    maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(optionsSkill).maxOutputTokens),
    narrativeReviewer: { model: reviewer.model, provider: reviewer.provider, destination: reviewer.destination,
      maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(reviewerSkill).maxOutputTokens) } } }
}

export function captureMcpChatNarrativeReviewer(owner: Owner) {
  return captureMcpModel(reviewCategory, owner.scope.projectId)
}

export function assertSaveAuthority(auth: McpAuthorization, approved: ProductRuntimeSession) {
  return async (current: ProductRuntimeSession) => {
    await assertWorkspaceCommitAuthority(auth)
    assertSameChatSave(current, approved)
  }
}

type DispatchAuthority = NonNullable<InteractionRuntimeGenerationInputV1['assertModelDispatchAuthority']>

export function assertDispatchAuthority(auth: McpAuthorization, models: Array<Model | undefined>, sessionId: number, readRunId: () => number | undefined, verifyRun = readRun): DispatchAuthority {
  return async (actual, category) => {
    await assertMcpActualModel(models, actual, category)
    const owner = await readAuthorizedWorkspace(auth)
    const runId = readRunId()
    if (runId === undefined) throw mcpUnavailable()
    const { snapshot } = await verifyRun(owner, sessionId, runId)
    if (snapshot.projection.state !== 'running') throw conflict(new ProjectCopyText('/source_4cb30658be05cb7229ed118d', 'The narrative run is no longer active.'))
    const head = snapshot.contract.scope.runtime!
    await checkMcpChatSaveHead(owner, { sessionId, baseSequence: head.baseSequence, baseStateHash: head.stateHash })
  }
}

export async function generateMcpChatNarrativeCompare(owner: Owner, auth: McpAuthorization, input: Compare, operationId: string,
  model: Model | undefined, reviewer: Model | undefined, bind: BindRun): Promise<McpResult> {
  const { session } = await reviewCompare(owner, input)
  const models = [model, reviewer]
  const aiConfig = await readMcpConfirmedModelConfig(models, new ProjectCopyText('/source_ba78aa09a2a0176d32b732c5', 'Configure the narrative model connection in StoryForge.'))
  let runId: number | undefined
  const selection = { ...compareSelection(owner, input), aiConfig, signal: auth.signal,
    onRunCreated: async (id: number) => { await bind(id); runId = id } }
  const candidateOnly = { stateHash: input.baseStateHash, assertModelDispatchAuthority: assertDispatchAuthority(auth, models, input.sessionId, () => runId) }
  await assertWorkspaceCommitAuthority(auth)
  if (input.source.kind === 'resume') {
    await resumeChatNarrativeTurnV1({ ...selection, candidateOnly: { ...candidateOnly, triggerSequence: input.source.triggerSequence } })
  } else {
    await advanceChatNarrativeTurnV1({ ...selection, kind: input.source.kind,
      replyToSequence: input.source.kind === 'player-response' ? input.source.replyToSequence : undefined, audienceKeys: input.audienceKeys,
      candidateOnly: { ...candidateOnly, commandId: operationId, assertCommitAuthority: assertSaveAuthority(auth, session) } })
  }
  if (runId === undefined) throw conflict(new ProjectCopyText('/source_b6dcefd87de3924170756ce8', 'The saved narrative turn changed before a comparison run could start.'))
  return getMcpChatNarrative(await readAuthorizedWorkspace(auth), input.sessionId, runId)
}

export async function recoverMcpChatNarrativeTrigger(owner: Owner, sessionId: number, operationId: string) {
  const view = await readMcpChatPlayer(owner, sessionId)
  if (!view.narrative) throw mcpUnavailable()
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (event?.projectId === owner.scope.projectId && event.type === 'interaction.narrative.trigger.requested') {
    return { sessionId, triggerSequence: event.sequence, currentTrigger: view.narrative.trigger }
  }
}

export async function readMcpChatNarrativeOptions(owner: Owner, input: ReadOptions | Select) {
  const { sessionId, runId, expectedLastSequence, candidateHash } = input
  const { view } = await readRun(owner, sessionId, runId)
  const { snapshot, candidate } = await readOptions(owner, sessionId, runId)
  if (!candidate.review || snapshot.projection.lastSequence !== expectedLastSequence || candidate.candidateHash !== candidateHash) {
    throw conflict(new ProjectCopyText('/source_ae06779dbc7c794bad96c8d1', 'Read the current native comparison revision.'))
  }
  const projection = await readChatNarrativeOptionsPreviewV1(owner.scope, sessionId, runId)
  if ((await readRun(owner, sessionId, runId)).snapshot.projection.lastSequence !== expectedLastSequence) throw conflict(new ProjectCopyText('/source_7eecb6807df5674c0f5c6da7', 'The comparison changed during review.'))
  if (projection.unavailableReason || !projection.options.length) throw conflict(new ProjectCopyText('/source_fe45a99401a357f26fc95ebf', 'The original comparison is not available in the current player view.'))
  const optionKey = 'optionKey' in input ? input.optionKey : undefined
  if (optionKey && projection.selectedOptionKey && optionKey !== projection.selectedOptionKey) throw conflict(new ProjectCopyText('/source_f89a11b8695a10cba78ca7d3', 'The player has already chosen a different option.'))
  const narrativeOptions = optionKey === undefined ? projection.options : projection.options.filter(option => option.key === optionKey)
  if (!narrativeOptions.length) throw mcpUnavailable()
  const review: ChatPlayerReview = { action: optionKey === undefined ? 'narrative-read' : 'narrative-select',
    scene: view.scene?.title, baseSequence: candidate.baseSequence, narrativeRunId: runId, narrativeOptions,
    narrativeActor: view.participants.find(item => item.key === candidate.participantKey)?.name }
  return { view, review, candidate, projection }
}

export async function chooseMcpChatNarrativeOption(owner: Owner, auth: McpAuthorization, input: Select) {
  const { candidate, view } = await readMcpChatNarrativeOptions(owner, input)
  const { session } = await checkMcpChatSaveHead(owner, { sessionId: input.sessionId, baseSequence: view.baseSequence, baseStateHash: view.baseStateHash })
  await assertWorkspaceCommitAuthority(auth)
  const committed = await adoptInteractionRuntimeCandidateV1({ scope: owner.scope, runId: input.runId,
    optionKey: input.optionKey, expectedLastSequence: input.expectedLastSequence, assertOptionCommitAuthority: assertSaveAuthority(auth, session) })
  if (committed.event?.type !== 'interaction.narrative.action-reviewed.committed' ||
    committed.event.commandId !== `${candidate.commandId}:${input.optionKey}`) throw new ProjectCopyError('/source_99e0d9d49eb58309c9324ac6', 'The original narrative action could not be verified.')
  const result = await getMcpChatNarrative(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
  if (result.state !== 'committed') throw new ProjectCopyError('/source_f62d86a6f22a7525f58c37a6', 'The native narrative action receipt could not be verified.')
  return result
}

export async function prepareMcpChatNarrativeResume(owner: Owner, input: RunRevision) {
  const { view } = await readRun(owner, input.sessionId, input.runId)
  const { snapshot, candidate } = await readOptions(owner, input.sessionId, input.runId)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || snapshot.projection.state !== 'running' || candidate.review) {
    throw conflict(new ProjectCopyText('/source_9829105ad03dff723b53c729', 'There is no pending comparison review at this run revision.'))
  }
  await checkMcpChatSaveHead(owner, { sessionId: input.sessionId, baseSequence: candidate.baseSequence, baseStateHash: candidate.stateHash })
  const progress = reviewProgress(snapshot)
  if (progress === 'unknown') throw conflict(new ProjectCopyText('/source_ccecdb2b88fc9e3482740b22', 'The original narrative review result is unknown. It will not be sent again.'))
  const review: ChatPlayerReview = { action: 'narrative-resume-review', scene: view.scene?.title, baseSequence: view.baseSequence,
    narrativeRunId: input.runId, ...(progress === 'not_sent' && { maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(reviewerSkill).maxOutputTokens) }) }
  return { view, review, dispatch: progress === 'not_sent' }
}

export async function resumeMcpChatNarrativeReview(owner: Owner, auth: McpAuthorization, input: RunRevision, model: Model | undefined) {
  const { dispatch } = await prepareMcpChatNarrativeResume(owner, input)
  const aiConfig = dispatch ? await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_04d42e5b86dcc6230ed579cf', 'Configure the narrative review model connection in StoryForge.')) : undefined
  await assertWorkspaceCommitAuthority(auth)
  await resumeChatNarrativeReviewV1({ scope: owner.scope, aiConfig, signal: auth.signal, runId: input.runId,
    assertModelDispatchAuthority: assertDispatchAuthority(auth, [model], input.sessionId, () => input.runId) })
  return getMcpChatNarrative(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
}

export async function prepareMcpChatNarrativeCancel(owner: Owner, input: RunRevision) {
  const { view, snapshot } = await readRun(owner, input.sessionId, input.runId)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || selectionEvent(snapshot) ||
    ['completed', 'cancelled', 'failed'].includes(snapshot.projection.state)) throw conflict(new ProjectCopyText('/source_6a6338569f36ab2e21b9390e', 'The comparison cannot be cancelled at this run revision.'))
  const review: ChatPlayerReview = { action: 'narrative-cancel', scene: view.scene?.title, baseSequence: view.baseSequence, narrativeRunId: input.runId }
  return { view, review }
}

export async function cancelMcpChatNarrative(owner: Owner, auth: McpAuthorization, input: RunRevision) {
  await prepareMcpChatNarrativeCancel(owner, input)
  await cancelInteractionRuntimeRunV1({ scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    reason: 'player-cancelled-comparison', assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) })
  return getMcpChatNarrative(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
}
