import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { adoptInteractionRuntimeCandidateV1, cancelInteractionRuntimeRunV1, generateInteractionRuntimeCandidateV1, readInteractionRuntimeCandidateV1 } from '../character-interaction/harness'
import { readResumableInteractionRunsV1 } from '../character-interaction/runtime-run-recovery'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { checkMcpChatSaveHead, readMcpChatPlayer, type ChatPlayerReview } from './chat-player'
import { assertMcpModelUnchanged, captureMcpModel, hashMcpModelConfig } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_chat_player_reply_generate']
type ReplyRead = McpToolArguments['storyforge_chat_player_reply_read']
type ReplyDecision = McpToolArguments['storyforge_chat_player_reply_decide']
const skillId = 'character.interaction-reply' as const
export const CHAT_REPLY_MODEL_CATEGORY = 'runtime.' + skillId
const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

export async function previewMcpChatReply(owner: Owner, input: Generate, authorizingRunId?: number) {
  const { view, interaction } = await checkMcpChatSaveHead(owner, input)
  const scene = interaction.activeScene
  if (interaction.chatNarrative) throw conflict(new ProjectCopyText('/source_ec4e1bb326ec108484af4f72', 'Use the original narrative action in this StoryForge chat session.'))
  if (scene?.status !== 'active' || view.status !== 'active' || interaction.remainingDirectorBudget < 1) {
    throw conflict(new ProjectCopyText('/source_da759d966385b7fac85369ad', 'This chat scene has no available character reply budget.'))
  }
  const participant = view.participants.find(item => item.key === input.participantKey)
  const playerMessage = interaction.messages.find(item => item.eventSequence === input.replyToSequence &&
    item.role === 'player' && item.supersededBySequence == null && (item.audienceKeys == null || item.audienceKeys.includes(input.participantKey)))
  if (!participant || !playerMessage || playerMessage.eventSequence <= scene.startedAtSequence) throw mcpUnavailable()
  if (interaction.messages.some(item => item.role === 'character' && item.speakerKey === participant.key &&
    item.replyToSequence === input.replyToSequence && item.supersededBySequence == null)) {
    throw conflict(new ProjectCopyText('/source_86728bf6608b830e47dd0afe', 'This character already has a native reply for the selected message.'))
  }
  for (const row of await readResumableInteractionRunsV1(owner.scope, input.sessionId)) {
    if (row.id === authorizingRunId) continue
    const contract = JSON.parse(row.contractJson)
    if (contract.scope?.runtime?.baseSequence === input.baseSequence &&
      contract.executionBindings?.some((binding: { skillId: string }) => binding.skillId === skillId)) {
      throw conflict(new ProjectCopyText('/source_4be505b967150a14427b389a', 'Resolve the existing reply run at this save head before sending another model request.'))
    }
  }
  return { view, participant, playerMessage, maxOutputTokens: requireFixedBudgetValueV1(getAgentSkillV1(skillId).maxOutputTokens) }
}

export async function readMcpChatReplyRun(owner: Owner, sessionId: number, runId: number) {
  await readMcpChatPlayer(owner, sessionId)
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId !== sessionId ||
    !snapshot.contract.executionBindings?.some(binding => binding.skillId === skillId)) throw mcpUnavailable()
  return snapshot
}

export async function getMcpChatReply(owner: Owner, sessionId: number, runId: number): Promise<McpResult> {
  const snapshot = await readMcpChatReplyRun(owner, sessionId, runId)
  const projected = snapshot.projection.state
  const summary = { sessionId, runId, status: projected, lastSequence: snapshot.projection.lastSequence }
  const retained = snapshot.events.some(event => event.type === 'candidate.persisted')
    ? await readInteractionRuntimeCandidateV1(owner.scope, runId).catch(() => undefined) : undefined
  if (projected === 'cancelled' || projected === 'failed') return { state: projected, result: summary }
  if (projected === 'completed') {
    const adoption = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
    return { state: 'committed', result: { ...summary, receiptHash: snapshot.projection.terminalReceiptHash,
      eventSequence: adoption?.type === 'runtime.candidate.adopted' ? adoption.payload.resultingSequence : null } }
  }
  if (retained?.candidate.kind !== 'character-reply-candidate') return { state: 'needs_verification', result: summary }
  const { candidate } = retained
  const { interaction } = await checkMcpChatSaveHead(owner, { sessionId, baseSequence: candidate.baseSequence, baseStateHash: candidate.stateHash })
    .catch(() => ({ interaction: undefined }))
  const playerVisible = Boolean(interaction && (candidate.audienceKeys == null || candidate.audienceKeys.includes(interaction.playerKey)))
  return { state: 'candidate_ready', result: { ...summary, candidateHash: candidate.candidateHash, playerVisible } }
}

export async function readMcpChatReplyCandidate(owner: Owner, input: ReplyRead | ReplyDecision) {
  const { sessionId, runId, expectedLastSequence, candidateHash } = input
  const snapshot = await readMcpChatReplyRun(owner, sessionId, runId)
  if (snapshot.projection.state !== 'running' || snapshot.projection.lastSequence !== expectedLastSequence) {
    throw conflict(new ProjectCopyText('/source_301ab58f0787097135de3234', 'Read the current native character reply candidate revision.'))
  }
  const saved = await readInteractionRuntimeCandidateV1(owner.scope, runId)
  const candidate = saved.candidate
  if (candidate.kind !== 'character-reply-candidate' || candidate.productRuntimeSessionId !== sessionId ||
    candidate.candidateHash !== candidateHash || saved.snapshot.projection.lastSequence !== expectedLastSequence) {
    throw conflict(new ProjectCopyText('/source_1b0a85ca7e3735f3bfa94970', 'The native character reply candidate changed.'))
  }
  const { view, interaction, session } = await checkMcpChatSaveHead(owner, { sessionId, baseSequence: candidate.baseSequence, baseStateHash: candidate.stateHash })
  if (candidate.audienceKeys != null && !candidate.audienceKeys.includes(interaction.playerKey)) throw mcpUnavailable()
  const review: ChatPlayerReview = { action: 'review-reply', scene: view.scene?.title, baseSequence: view.baseSequence,
    text: candidate.text, audience: [interaction.profiles.find(item => item.participantKey === candidate.participantKey)?.name ?? candidate.participantKey],
    decision: 'decision' in input ? input.decision : undefined }
  return { view, session, candidate, review }
}

export async function applyMcpChatReplyDecision(owner: Owner, auth: McpAuthorization, input: ReplyDecision, bind: (runId: number) => Promise<void>) {
  const { session: approved, candidate } = await readMcpChatReplyCandidate(owner, input)
  await assertWorkspaceCommitAuthority(auth)
  await bind(input.runId)
  if (input.decision === 'discard') {
    await assertWorkspaceCommitAuthority(auth)
    await cancelInteractionRuntimeRunV1({ scope: owner.scope, runId: input.runId, reason: 'author-discarded-reply' })
  } else {
    const committed = await adoptInteractionRuntimeCandidateV1({ scope: owner.scope, runId: input.runId,
      assertReplyCommitAuthority: async current => {
        await assertWorkspaceCommitAuthority(auth)
        if (current.id !== approved.id || current.projectId !== approved.projectId || current.worldId !== approved.worldId ||
          current.workId !== approved.workId || current.kind !== approved.kind || current.runtimeSourceHash !== approved.runtimeSourceHash) {
          throw mcpUnavailable()
        }
      },
    })
    if (committed.event?.type !== 'interaction.character.reply.committed' ||
      committed.event.commandId !== candidate.commandId) throw new ProjectCopyError('/source_85fa6aaaf27c1782064e0e1b', 'The original character reply event could not be verified.')
  }
  const result = await getMcpChatReply(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
  if (result.state !== (input.decision === 'adopt' ? 'committed' : 'cancelled')) throw new ProjectCopyError('/source_c0d9e08309c10b0bf52a60dd', 'The native character reply decision could not be verified.')
  return result
}

export async function generateMcpChatReply(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  const projectId = owner.scope.projectId
  const selection = await previewMcpChatReply(owner, input)
  await assertMcpModelUnchanged(model)
  const aiConfig = useAIConfigStore.getState().config
  const resolved = resolveRequestConfig(aiConfig, { category: CHAT_REPLY_MODEL_CATEGORY, projectId }).config
  if (!isAIConfigReady(resolved)) throw conflict(new ProjectCopyText('/source_79e9743e68386246c7b89e0b', 'Configure the character reply model connection in StoryForge.'))
  let nativeRunId: number | undefined
  const generated = await generateInteractionRuntimeCandidateV1({
    scope: owner.scope, productRuntimeSessionId: input.sessionId, participantKey: selection.participant.key,
    skillId, replyToSequence: selection.playerMessage.eventSequence, replyBudgetCost: 1,
    objective: getProjectCopy().text('/source_a85b72c4cb064ba79975f7e7', { p0: input.replyToSequence }),
    expectedSaveHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    aiConfig: resolved, signal: auth.signal, onRunCreated: async runId => {
      await onRun(runId)
      nativeRunId = runId
    },
    assertModelDispatchAuthority: async actual => {
      await assertMcpModelUnchanged(model)
      if (model?.hash !== await hashMcpModelConfig(actual)) throw conflict(new ProjectCopyText('/source_608c788823b362c260e6dc15', 'The actual character reply model connection changed.'))
      await previewMcpChatReply(await readAuthorizedWorkspace(auth), input, nativeRunId)
    },
  })
  return getMcpChatReply(await readAuthorizedWorkspace(auth), input.sessionId, generated.snapshot.run.id)
}
