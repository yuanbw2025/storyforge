import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { recordAiTownConversationV1 } from '../ai-town/runtime-commands'
import { resolveAiTownConversationTargetV1 } from '../ai-town/runtime-view'
import { adoptInteractionRuntimeCandidateV1, cancelInteractionRuntimeRunV1, generateInteractionRuntimeCandidateV1,
  readInteractionRuntimeCandidateV1 } from '../character-interaction/harness'
import { projectChatPlayerMessages } from '../character-interaction/player-messages'
import { commitInteractionPlayerMessage } from '../character-interaction/runtime-commands'
import { readResumableInteractionRunsV1 } from '../character-interaction/runtime-run-recovery'
import { db } from '../db/schema'
import { parseEventPayload } from '../product/runtime-core'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertSameTownSave, checkMcpTownHead, readTown, type TownPlayerConsent } from './town-player'

const SKILL = 'character.ai-town-reply' as const
export const TOWN_REPLY_MODEL_CATEGORY = `runtime.${SKILL}`

type Owner = WorkspaceOwnershipResolution
type Send = McpToolArguments['storyforge_town_player_send']
type Integrate = McpToolArguments['storyforge_town_player_conversation_integrate']
type Generate = McpToolArguments['storyforge_town_player_reply_generate']
type Read = McpToolArguments['storyforge_town_player_reply_read']
type Decide = McpToolArguments['storyforge_town_player_reply_decide']
type End = McpToolArguments['storyforge_town_player_reply_end']
type Native = Awaited<ReturnType<typeof readTown>>

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8ce8b6b0d72e06f7e9f888d1', 'The nearby resident, conversation, or native AI town reply changed. Read its current state.'))

function consent(native: Native, action: string, extra?: Partial<TownPlayerConsent>): TownPlayerConsent {
  const { title, day, slot, baseSequence } = native.summary
  return { title, day, slot, baseSequence, action, ...extra }
}

function townParticipant(native: Native, residentKey: string) {
  const { town, interaction, summary } = native
  const target = resolveAiTownConversationTargetV1(town, interaction, residentKey)
  if (!target || summary.status !== 'active' || interaction.activeScene?.status !== 'active') throw mcpUnavailable()
  return target
}

function verifiedPlayerMessage(native: Native, participantKey: string, sequence: number) {
  const message = native.interaction.messages.find(item => item.eventSequence === sequence && item.role === 'player' && item.supersededBySequence == null &&
    item.audienceKeys?.length === 1 && item.audienceKeys[0] === participantKey)
  if (!message || message.eventSequence <= (native.interaction.activeScene?.startedAtSequence ?? Number.MAX_SAFE_INTEGER)) throw mcpUnavailable()
  return message
}

export async function previewMcpTownSend(owner: Owner, input: Send) {
  const native = await checkMcpTownHead(owner, input)
  const { definition, participant } = townParticipant(native, input.residentKey)
  const scene = native.interaction.activeScene!
  if (scene.playerTurns >= scene.maxTurns) throw changed()
  return { native, participant, review: consent(native, 'send', { target: definition.name, note: input.text }) }
}

export async function recoverMcpTownSend(owner: Owner, sessionId: number, operationId: string) {
  const native = await readTown(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.type !== 'interaction.player.message.committed' || event.projectId !== owner.scope.projectId) return undefined
  const message = projectChatPlayerMessages(native.interaction).find(item => item.role === 'player' && item.eventSequence === event.sequence &&
    item.messageId === 'mcp-town:' + operationId)
  if (!message) return undefined
  return { sessionId, eventSequence: event.sequence, message, baseSequence: native.summary.baseSequence, baseStateHash: native.summary.baseStateHash }
}

export async function sendMcpTownMessage(owner: Owner, auth: McpAuthorization, input: Send, operationId: string) {
  const { native, participant } = await previewMcpTownSend(owner, input)
  await commitInteractionPlayerMessage({ sessionId: input.sessionId, commandId: operationId, baseSequence: input.baseSequence, baseStateHash: input.baseStateHash,
    messageId: 'mcp-town:' + operationId, text: input.text, audienceKeys: [participant.participantKey] }, async current => {
    assertSameTownSave(current, native.session)
    await assertWorkspaceCommitAuthority(auth)
  })
  const result = await recoverMcpTownSend(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.message.text !== input.text || result.message.audienceKeys?.join() !== participant.participantKey) throw new ProjectCopyError('/source_f9db14ba226c488733f757a9', 'The original AI town player message could not be verified.')
  return result
}

export async function previewMcpTownIntegrate(owner: Owner, input: Integrate) {
  const native = await checkMcpTownHead(owner, input)
  const { definition, participant } = townParticipant(native, input.residentKey)
  const message = verifiedPlayerMessage(native, participant.participantKey, input.messageSequence)
  const reply = projectChatPlayerMessages(native.interaction).find(item => item.eventSequence === input.replySequence &&
    item.role === 'character' && item.replyToSequence === input.messageSequence && item.speakerKey === participant.participantKey)
  if (input.replySequence != null && !reply) throw mcpUnavailable()
  const events = await db.productRuntimeEvents.where('sessionId').equals(input.sessionId).toArray()
  if (events.some(event => {
    if (event.type !== 'town.conversation.integrated') return false
    const payload = parseEventPayload(event)
    return payload.residentKey === input.residentKey && Array.isArray(payload.sourceSequences) && payload.sourceSequences[0] === input.messageSequence
  })) throw changed()
  return { native, participant, sourceSequences: reply ? [message.eventSequence, reply.eventSequence] : [message.eventSequence],
    review: consent(native, 'integrate', { target: definition.name, note: [message.text, reply?.text].filter(Boolean).join('\n') }) }
}

export async function recoverMcpTownIntegration(owner: Owner, sessionId: number, operationId: string) {
  const native = await readTown(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.type !== 'town.conversation.integrated' || event.projectId !== owner.scope.projectId) return undefined
  const payload = parseEventPayload(event)
  const memory = native.town.memories.find(row => row.memoryKey === payload.memoryKey && row.visibility === 'shared')
  if (!memory && typeof payload.summary !== 'string') return undefined
  return { sessionId, eventSequence: event.sequence, residentKey: payload.residentKey, memoryKey: payload.memoryKey,
    sourceSequences: payload.sourceSequences, summary: memory?.summary ?? payload.summary }
}

export async function integrateMcpTownMessage(owner: Owner, auth: McpAuthorization, input: Integrate, operationId: string) {
  const { native, participant, sourceSequences } = await previewMcpTownIntegrate(owner, input)
  const event = await recordAiTownConversationV1({ sessionId: input.sessionId, commandId: operationId, baseSequence: input.baseSequence,
    baseStateHash: input.baseStateHash, residentKey: input.residentKey, participantKey: participant.participantKey, sourceSequences }, async (current, transaction) => {
    assertSameTownSave(current, native.session)
    await assertWorkspaceCommitAuthority(auth, transaction)
  })
  const result = await recoverMcpTownIntegration(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.eventSequence !== event.sequence) throw new ProjectCopyError('/source_261f6d845ac95211aa0d7310', 'The native AI town conversation record could not be verified.')
  return result
}

export async function previewMcpTownReply(owner: Owner, input: Generate, selfRunId?: number) {
  const native = await checkMcpTownHead(owner, input)
  const { definition, participant } = townParticipant(native, input.residentKey)
  const message = verifiedPlayerMessage(native, participant.participantKey, input.messageSequence)
  if (native.interaction.remainingDirectorBudget < 1 || native.interaction.messages.some(item => item.role === 'character' &&
    item.speakerKey === participant.participantKey && item.replyToSequence === message.eventSequence && item.supersededBySequence == null)) throw changed()
  const pending = await readResumableInteractionRunsV1(owner.scope, input.sessionId)
  if (pending.some(row => row.id !== selfRunId && row.contractJson.includes(SKILL))) throw changed()
  const aiConfig = resolveRequestConfig(useAIConfigStore.getState().config, { category: TOWN_REPLY_MODEL_CATEGORY, projectId: owner.scope.projectId }).config
  if (!isAIConfigReady(aiConfig)) throw new McpActionError('conflict', new ProjectCopyText('/source_9fbc4fa63ddd270a578a73dc', 'Set a usable AI town resident reply connection in StoryForge.'))
  const review = consent(native, 'reply-generate', { target: definition.name, note: message.text,
    detail: `${requireFixedBudgetValueV1(getAgentSkillV1(SKILL).maxOutputTokens)} tokens` })
  return { native, review, participant, message, aiConfig }
}

async function replyRun(owner: Owner, sessionId: number, runId: number) {
  const native = await readTown(owner, sessionId)
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId !== sessionId || !snapshot.contract.executionBindings?.some(binding => binding.skillId === SKILL)) throw mcpUnavailable()
  return { native, snapshot }
}

export async function getMcpTownReply(owner: Owner, sessionId: number, runId: number) {
  const { native, snapshot } = await replyRun(owner, sessionId, runId)
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const summary = { sessionId, runId, runState: state, lastSequence }
  if (state === 'completed' && terminalReceiptHash) {
    const adoption = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
    if (adoption) return { state: 'committed' as const, result: { ...summary, receiptHash: terminalReceiptHash,
      replySequence: adoption.payload.resultingSequence } }
  }
  if (state === 'cancelled') return { state: 'cancelled' as const, result: summary }
  if (state === 'failed') return { state: 'failed' as const, result: summary }
  const retained = snapshot.events.some(event => event.type === 'candidate.persisted')
    ? await readInteractionRuntimeCandidateV1(owner.scope, runId).catch(() => undefined) : undefined
  const candidate = retained?.candidate
  if (candidate?.kind === 'character-reply-candidate' && state === 'running') {
    const visible = candidate.audienceKeys == null || candidate.audienceKeys.includes(native.interaction.playerKey)
    const current = candidate.baseSequence === native.summary.baseSequence && candidate.stateHash === native.summary.baseStateHash
    return { state: 'candidate_ready' as const, result: { ...summary, candidateHash: candidate.candidateHash, playerVisible: visible, current } }
  }
  return { state: 'needs_verification' as const, result: summary }
}

export async function generateMcpTownReply(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  const { participant, message, aiConfig } = await previewMcpTownReply(owner, input)
  await assertMcpModelUnchanged(model)
  let ownRunId: number | undefined
  const generated = await generateInteractionRuntimeCandidateV1({ scope: owner.scope, productRuntimeSessionId: input.sessionId,
    participantKey: participant.participantKey, skillId: SKILL, replyToSequence: message.eventSequence, replyBudgetCost: 1, aiConfig,
    objective: getProjectCopy().text('/source_40891827c1b872fdf0a7d2cf', { p0: message.eventSequence }),
    expectedSaveHead: { sequence: input.baseSequence, stateHash: input.baseStateHash }, signal: auth.signal,
    onRunCreated: async runId => { ownRunId = runId; await onRun(runId) }, assertModelDispatchAuthority: async actual => {
      await assertMcpModelUnchanged(model)
      if (model?.hash !== await hashMcpModelConfig(actual)) throw changed()
      await previewMcpTownReply(await readAuthorizedWorkspace(auth), input, ownRunId)
    },
  })
  return getMcpTownReply(await readAuthorizedWorkspace(auth), input.sessionId, generated.snapshot.run.id)
}

export async function readMcpTownReplyCandidate(owner: Owner, input: Read | Decide) {
  const { native, snapshot } = await replyRun(owner, input.sessionId, input.runId)
  if (snapshot.projection.state !== 'running' || snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  const stored = await readInteractionRuntimeCandidateV1(owner.scope, input.runId)
  const { candidate } = stored
  if (candidate.kind !== 'character-reply-candidate' || candidate.productRuntimeSessionId !== input.sessionId ||
    candidate.candidateHash !== input.candidateHash || stored.snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  if (candidate.audienceKeys != null && !candidate.audienceKeys.includes(native.interaction.playerKey)) throw mcpUnavailable()
  const resident = native.town.content.residents.find(row => native.interaction.profiles.some(profile =>
    profile.participantKey === candidate.participantKey && profile.characterKey === row.sourceCharacterResourceKey))
  if (!resident) throw mcpUnavailable()
  if ('decision' in input && input.decision === 'adopt') {
    townParticipant(native, resident.residentKey)
    if (candidate.baseSequence !== native.summary.baseSequence || candidate.stateHash !== native.summary.baseStateHash) throw changed()
  }
  const artifact = { runId: input.runId, candidateHash: candidate.candidateHash, messageSequence: candidate.replyToSequence,
    residentKey: resident.residentKey, text: candidate.text, audience: candidate.audienceKeys }
  const review = consent(native, 'reply-candidate', { target: resident.name, note: candidate.text,
    detail: 'decision' in input ? input.decision : undefined })
  return { native, candidate, artifact, review }
}

export async function decideMcpTownReply(owner: Owner, auth: McpAuthorization, input: Decide) {
  const { native, candidate } = await readMcpTownReplyCandidate(owner, input)
  if (input.decision === 'discard') {
    await cancelInteractionRuntimeRunV1({ scope: owner.scope, runId: input.runId, reason: 'author-discarded-town-reply',
      expectedLastSequence: input.expectedLastSequence, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  } else {
    const adopted = await adoptInteractionRuntimeCandidateV1({ scope: owner.scope, runId: input.runId, assertReplyCommitAuthority: async current => {
      assertSameTownSave(current, native.session)
      await assertWorkspaceCommitAuthority(auth)
    } })
    if (adopted.event?.type !== 'interaction.character.reply.committed' || adopted.event.commandId !== candidate.commandId) {
      throw new ProjectCopyError('/source_1b254d1a029dfe18bcc132a9', 'The exact native AI town reply could not be verified.')
    }
  }
  const result = await getMcpTownReply(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
  if (result.state !== (input.decision === 'adopt' ? 'committed' : 'cancelled')) throw changed()
  return result
}

export async function previewMcpTownReplyEnd(owner: Owner, input: End) {
  const { native, snapshot } = await replyRun(owner, input.sessionId, input.runId)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || !['running', 'paused', 'awaiting_confirmation'].includes(snapshot.projection.state) ||
    snapshot.events.some(event => event.type === 'runtime.candidate.adopted')) throw changed()
  return consent(native, 'reply-end')
}

export async function endMcpTownReply(owner: Owner, auth: McpAuthorization, input: End) {
  await previewMcpTownReplyEnd(owner, input)
  await cancelInteractionRuntimeRunV1({ scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    reason: 'author-ended-unresolved-town-reply', assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const result = await getMcpTownReply(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
  if (result.state !== 'cancelled') throw changed()
  return result
}
