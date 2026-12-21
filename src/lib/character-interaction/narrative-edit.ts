import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {assertInstanceBinding} from '../product/runtime-instances'
import type {AIConfig, WorkspaceScope} from '../types'
import {adoptInteractionRuntimeCandidateV1, generateInteractionRuntimeCandidateV1, type InteractionRuntimeGenerationInputV1} from './harness'
import {readPendingChatNarrativeRunsV1} from './narrative-turn'
import {branchProductRuntimeSession, commitInteractionPlayerMessage, readProductRuntimeState, readProductRuntimeStateVersion, updateChatMessageEditDraft} from './runtime-api'

export interface ChatMessageEditPlanV1 {
  mode?: 'continue'
  sessionId: number
  sourceSessionId: number
  sourceSequence: number
  messageId: string
  role: 'player' | 'character'
  actorKey: string
  text: string
  removedMessageCount: number
  baseSequence: number
  stateHash: string
}

/** Resolve inherited negative sequence numbers through the actual branch
 * ancestry. A deleted ancestor cannot be replaced with an invented past. */
export async function readChatMessageEditPlanV1(scope: WorkspaceScope, sessionId: number, messageId: string): Promise<ChatMessageEditPlanV1> {
  let owner = await assertInstanceBinding(sessionId, scope)
  const initialOwner = owner, version = await readProductRuntimeStateVersion(sessionId)
  const current = (await readProductRuntimeState(sessionId)).interaction
  if (owner.kind !== 'character-interaction' || !current?.chatNarrative) throw new SfProjectCopyError("/source_eb5ec0a6d59567397487155a", '历史改写需要主动叙事角色聊天存档。')
  const target = current.messages.find(m => m.messageId === messageId && m.supersededBySequence == null && (m.role === 'player' || m.audienceKeys == null || m.audienceKeys.includes(current.playerKey)))
  if (!target || !['player', 'character'].includes(target.role)) throw new SfProjectCopyError("/source_d2fefe342c9e965ab28433ab", '要改写的可见消息不存在。')
  let sequence = target.eventSequence
  const visited = new Set<number>()
  while (sequence < 0) {
    if (owner.parentSessionId == null || owner.parentThroughSequence == null || visited.has(owner.id!)) throw new SfProjectCopyError("/source_5da2293ba97fbc4d7637bcb8", '原始时间线已删除或来源不完整，无法重建这条历史消息之前的局面。')
    visited.add(owner.id!)
    sequence += owner.parentThroughSequence + 1
    owner = await assertInstanceBinding(owner.parentSessionId, scope)
    if (owner.kind !== 'character-interaction' || owner.runtimeSourceHash !== initialOwner.runtimeSourceHash) throw new SfProjectCopyError("/source_4a5ad264127988b0714f48ea", '历史消息的冻结版本不一致。')
  }
  const atSource = (await readProductRuntimeState(owner.id!, sequence)).interaction
  const source = atSource?.messages.find(m => m.messageId === messageId && m.eventSequence === sequence)
  if (sequence <= 0 || !source || source.text !== target.text || source.role !== target.role || source.speakerKey !== target.speakerKey) throw new SfProjectCopyError("/source_ffcf4ecdda2368c9a323a97d", '历史消息与原始事件不一致。')
  return {sessionId, sourceSessionId: owner.id!, sourceSequence: sequence, messageId, role: target.role as 'player' | 'character', actorKey: target.speakerKey,
    text: target.text, removedMessageCount: current.messages.filter(m => m.supersededBySequence == null && m.eventSequence >= target.eventSequence && (m.role === 'player' || m.audienceKeys == null || m.audienceKeys.includes(current.playerKey))).length,
    baseSequence: version.sequence, stateHash: version.stateHash}
}

/** Current-reply continuation is an explicit historical branch, never a
 * silent append of already-applied consequences in the original session. */
export async function readChatMessageContinuationPlanV1(scope: WorkspaceScope, sessionId: number, messageId: string): Promise<ChatMessageEditPlanV1> {
  const plan = await readChatMessageEditPlanV1(scope, sessionId, messageId)
  if (plan.role !== 'character' || plan.removedMessageCount !== 1) throw new SfProjectCopyError("/source_38535a73fe060bad451c1555", '只能续写当前最后一条角色回复；更早消息请使用历史改写分支。')
  const state = (await readProductRuntimeState(sessionId)).interaction!
  if (plan.text.length >= state.chatNarrative!.permissions.maxActionCharacters) throw new SfProjectCopyError("/source_b02ecb9cb1ab60fd3342bcef", '这条回复已达到作品长度上限，请推进下一次角色行动。')
  return {...plan, mode: 'continue'}
}

export async function forkChatMessageEditV1(input: {scope: WorkspaceScope; plan: ChatMessageEditPlanV1; text: string; title?: string},
  authority?: {seed: string; assertMayCommit: NonNullable<Parameters<typeof branchProductRuntimeSession>[1]>}) {
  const current = await (input.plan.mode === 'continue' ? readChatMessageContinuationPlanV1 : readChatMessageEditPlanV1)(input.scope, input.plan.sessionId, input.plan.messageId)
  if (current.mode === 'continue' && input.text !== current.text) throw new SfProjectCopyError("/source_e0b6575ff37c899fb1748c51", '续写必须保留完整原文，不能改写续写起点。')
  if (current.baseSequence !== input.plan.baseSequence || current.stateHash !== input.plan.stateHash
    || current.sourceSessionId !== input.plan.sourceSessionId || current.sourceSequence !== input.plan.sourceSequence) throw new SfProjectCopyError("/source_0a46373ed0cad78ada3c2cce", '当前时间线已变化，请重新查看改写影响。')
  return branchProductRuntimeSession({seed: authority?.seed, parentSessionId: current.sourceSessionId, throughSequence: current.sourceSequence - 1,
    title: input.title?.trim() || (current.mode === 'continue' ? getProjectCopy().text('/source_8450cf8a812ccfbeb49b283c') : getProjectCopy().text('/source_8f784775aa1e5f8a844e29bc')), intent: {kind: 'character-chat-message-edit', ...(current.mode ? {mode: current.mode} : {}), sourceMessageId: current.messageId, text: input.text}}, authority?.assertMayCommit)
}

/** Every retry is a fresh, explicit edit request. Unfinished/unknown runs must
 * first be recovered or cancelled through the existing visible recovery path. */
export async function applyChatMessageEditV1(input: {scope: WorkspaceScope; sessionId: number; expectedSequence: number; text: string; aiConfig?: AIConfig; signal?: AbortSignal; onRunCreated?: InteractionRuntimeGenerationInputV1['onRunCreated']},
  approval?: {
    stateHash: string
    commandId: string
    assertMayCommit: NonNullable<Parameters<typeof updateChatMessageEditDraft>[1]>
    assertModelDispatchAuthority?: InteractionRuntimeGenerationInputV1['assertModelDispatchAuthority']
  }) {
  const instructionLocale = getLang()
  const copy = getProjectCopy(instructionLocale)
  await assertInstanceBinding(input.sessionId, input.scope)
  const version = await readProductRuntimeStateVersion(input.sessionId), state = (await readProductRuntimeState(input.sessionId)).interaction
  const draft = state?.chatNarrative?.pendingEdit
  if (!draft || version.sequence !== input.expectedSequence || (approval && approval.stateHash !== version.stateHash)) throw new SfProjectCopyError("/source_45029a1575551f65c4a55672", '待处理改写已变化，请刷新。')
  if (input.signal?.aborted) throw new SfProjectCopyError("/source_2e600fe76bbc59bf57c1e362", '改写已取消。')
  if ((await readPendingChatNarrativeRunsV1(input.scope, input.sessionId, state!)).length) throw new SfProjectCopyError("/source_a39fa2789ce87e3be04fe8da", '请先恢复或取消尚未结束的改写运行。')
  if (draft.role === 'character' && (!input.aiConfig || state!.remainingDirectorBudget < 2 || (approval && !approval.assertModelDispatchAuthority))) throw new SfProjectCopyError("/source_53267b5e9970fea73c4e6759", '角色改写需要模型配置及两次调用预算，以重新核对表达和后果。')
  const saved = await updateChatMessageEditDraft({sessionId: input.sessionId, commandId: approval ? 'edit:' + approval.commandId : `chat.edit:${crypto.randomUUID()}`, baseSequence: version.sequence, baseStateHash: version.stateHash, text: input.text}, approval?.assertMayCommit)
  if (input.signal?.aborted) return
  if (draft.role === 'player') {
    const fresh = await readProductRuntimeStateVersion(input.sessionId)
    if (fresh.sequence !== saved.sequence) throw new SfProjectCopyError("/source_d42119700c86b14e013292dd", '保存改写期间局面已变化，请重新查看草稿。')
    return commitInteractionPlayerMessage({sessionId: input.sessionId, commandId: approval?.commandId ?? `chat.edit.player:${saved.sequence}`, baseSequence: fresh.sequence, baseStateHash: fresh.stateHash,
      messageId: approval ? 'mcp:' + approval.commandId : `message:edit:${crypto.randomUUID()}`, text: input.text, audienceKeys: draft.audienceKeys}, approval?.assertMayCommit)
  }
  const fresh = approval && await readProductRuntimeStateVersion(input.sessionId)
  if (fresh && fresh.sequence !== saved.sequence) throw new SfProjectCopyError('/source_f42bd12ac03e4f84b0c7ace5', '改写草稿已变化，请重新确认。')
  const candidate = await generateInteractionRuntimeCandidateV1({instructionLocale, scope: input.scope, productRuntimeSessionId: input.sessionId, participantKey: draft.actorKey,
    narrativeEditSequence: saved.sequence,
    ...(fresh && {expectedSaveHead: {sequence: fresh.sequence, stateHash: fresh.stateHash}, assertModelDispatchAuthority: approval?.assertModelDispatchAuthority}),
    skillId: 'character.chat-narrative-action', narrativeTriggerSequence: state!.chatNarrative!.triggers.slice(-1)[0]!.requestedSequence,
    objective: draft.mode === 'continue' ? copy.text('/source_f838a70010520109e61c3e6d') : copy.text('/source_db1d95106905aefc97311094'),
    aiConfig: input.aiConfig, signal: input.signal, onRunCreated: input.onRunCreated})
  if (!approval && !input.signal?.aborted) await adoptInteractionRuntimeCandidateV1({scope: input.scope, runId: candidate.snapshot.run.id})
}
