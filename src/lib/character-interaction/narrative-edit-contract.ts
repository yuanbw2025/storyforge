import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {CharacterInteractionRuntimeState, ProductRuntimeState} from '../types'
import type {ChatMessageEditBranchIntentV1, ChatMessageEditDraftV1} from '../types/chat-narrative'

function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_1f90ab2aba66a130528c3543", `[chat-edit] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}

export function validateChatMessageEditDraftV1(value: unknown, state: {playerKey: string; profiles: Array<{participantKey: string}>}, _maxCharacters: number): asserts value is ChatMessageEditDraftV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== ('sourceOption' in value ? 'actorKey,audienceKeys,mode,requestedSequence,role,sourceMessageId,sourceOption,text' : 'mode' in value ? 'actorKey,audienceKeys,mode,requestedSequence,role,sourceMessageId,text' : 'actorKey,audienceKeys,requestedSequence,role,sourceMessageId,text')) fail(new SfProjectCopyText("/source_628b5113f2560b2fc4f07cbf",'改写草稿字段无效'))
  const draft = value as ChatMessageEditDraftV1
  if ('mode' in draft && (!['continue', 'option'].includes(draft.mode!) || draft.role !== 'character')) fail(new SfProjectCopyText("/source_70f3cda44c993b0c26232c62",'保留来源的改写必须是角色回复'))
  if (draft.mode === 'continue' && typeof draft.text !== 'string') fail(new SfProjectCopyText("/source_425ae7442217501b42baa12c",'续写必须保留角色原文'))
  if (draft.mode === 'option' ? !draft.sourceOption || Object.keys(draft.sourceOption).sort().join(',') !== 'candidateHash,optionKey'
    || !/^[a-f0-9]{64}$/.test(draft.sourceOption.candidateHash) || !['option-1', 'option-2'].includes(draft.sourceOption.optionKey) : 'sourceOption' in draft) fail(new SfProjectCopyText("/source_cb15018ed0084c64072952ae",'历史候选改选缺少合法来源'))
  if (!['player', 'character'].includes(draft.role) || typeof draft.sourceMessageId !== 'string' || !draft.sourceMessageId.trim() || draft.sourceMessageId.length > 200
    || !Number.isSafeInteger(draft.requestedSequence)) fail(new SfProjectCopyText("/source_8620c00b7749710c38129ade",'改写草稿来源无效'))
  if (draft.role === 'player' ? draft.actorKey !== state.playerKey : !state.profiles.some(p => p.participantKey === draft.actorKey)) fail(new SfProjectCopyText("/source_296ee6d59b36f92946ddefb1",'改写角色不属于当前会话'))
  if (draft.audienceKeys !== null && (!Array.isArray(draft.audienceKeys) || new Set(draft.audienceKeys).size !== draft.audienceKeys.length || draft.audienceKeys.some(k => k !== state.playerKey && !state.profiles.some(p => p.participantKey === k)))) fail(new SfProjectCopyText("/source_5c75ae8dc8451cca3daa01d9",'改写听众不属于当前会话'))
  if (typeof draft.text !== 'string' || !draft.text.trim() || draft.text !== draft.text.trim()) fail(new SfProjectCopyText("/source_27387213c8c2a4b632b73a77",'改写内容为空或格式无效'))
}

/** Runs before any child is written: the durable branch starts before the real
 * source message and carries the new text as a draft, never as a past event. */
export function prepareChatMessageEditBranchV1(before: ProductRuntimeState, after: ProductRuntimeState, intent: ChatMessageEditBranchIntentV1): void {
  if (Object.keys(intent).sort().join(',') !== ('mode' in intent ? 'kind,mode,sourceMessageId,text' : 'kind,sourceMessageId,text') || intent.kind !== 'character-chat-message-edit') fail(new SfProjectCopyText("/source_7df2b2e3de71a6d4fce9caf1",'改写分支请求无效'))
  const state = before.interaction, story = state?.chatNarrative
  if (!state?.activeScene || !story || !after.interaction?.chatNarrative) fail(new SfProjectCopyText("/source_26f2dd78b1f630f5782f937f",'改写需要主动叙事场景'))
  const source = after.interaction.messages.find(m => m.messageId === intent.sourceMessageId && m.eventSequence === before.lastSequence + 1 && m.supersededBySequence == null)
  if (!source || source.role !== 'player' && source.role !== 'character' || source.role !== 'player' && source.audienceKeys != null && !source.audienceKeys.includes(state.playerKey)
    || state.messages.some(m => m.messageId === source.messageId)) fail(new SfProjectCopyText("/source_91587cc9220779e0ae17c7e1",'改写点不是紧随分支边界的可见消息'))
  if (source.role === 'character' && (story.triggers.slice(-1)[0]?.status !== 'ready' || !state.activeScene.activeParticipantKeys.includes(source.speakerKey))) fail(new SfProjectCopyText("/source_e870f997b16a3e85ef6c8786",'角色改写缺少原行动前的合法触发'))
  if ('mode' in intent && (intent.mode !== 'continue' || source.role !== 'character' || intent.text !== source.text)) fail(new SfProjectCopyText("/source_b30697c98795cf9abc925f35",'续写必须从所选角色的完整原文开始'))
  const draft: ChatMessageEditDraftV1 = {...(intent.mode ? {mode: intent.mode} : {}), audienceKeys: source.audienceKeys == null ? null : [...source.audienceKeys], sourceMessageId: source.messageId, role: source.role, actorKey: source.speakerKey, text: intent.text.trim(), requestedSequence: 0}
  validateChatMessageEditDraftV1(draft, state, story.permissions.maxActionCharacters)
  story.pendingEdit = draft
}

export function updateChatMessageEditDraftV1(stateValue: CharacterInteractionRuntimeState, input: {sequence: number; text: unknown; cancel?: boolean}): CharacterInteractionRuntimeState {
  const state = structuredClone(stateValue), story = state.chatNarrative
  if (!state.activeScene || !story?.pendingEdit) fail(new SfProjectCopyText("/source_250f67f8b5e4001644aa1153",'当前没有待处理改写'))
  if (input.cancel) delete story.pendingEdit
  else {
    if (story.pendingEdit.mode === 'continue' && input.text !== story.pendingEdit.text) fail(new SfProjectCopyText("/source_0a6c283b292375a2fef5d646",'续写起点不能改写；如需修改原文，请使用历史改写'))
    if (story.pendingEdit.mode === 'option' && input.text !== story.pendingEdit.text) fail(new SfProjectCopyText("/source_cdef65fb0f1e4c0553e90bb3",'所选历史候选不能改写；如需另改文字，请使用历史改写'))
    const draft = {...story.pendingEdit, text: input.text, requestedSequence: input.sequence}
    validateChatMessageEditDraftV1(draft, state, story.permissions.maxActionCharacters)
    story.pendingEdit = draft
  }
  story.revision++; story.lastEventSequence = input.sequence
  return state
}
