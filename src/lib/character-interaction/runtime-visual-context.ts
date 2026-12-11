import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, ProjectCopyFragment, captureProjectCopyParameter as sfCopyParameter } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { getLang } from '../../i18n'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import {db} from '../db/schema'
import type {CharacterInteractionRuntimeState, WorkspaceScope} from '../types'
import {assertInstanceBinding} from '../product/runtime-instances'
import {readProductRuntimeState, readProductRuntimeStateVersion} from '../product/runtime-api'
import {verifyProductRuntimeSessionSourceV1} from '../product-production/preview-source'
import {hashCanonicalValue} from '../agent/run/hash'
import {interactionVisibilityView} from './runtime'
import {parseChatVisualDesignV1, type ChatVisualDesignV1} from './visual-design'

export interface ChatRuntimeVisualRequestV1 {
  key: string
  kind: 'background' | 'character-expression' | 'cg'
  frameKey: string
  participantKey: string | null
  sourceSequence: number
  prompt: string
  alt: string
}
export interface ChatRuntimeVisualContextV1 {
  schema: 'storyforge.chat-runtime-visual-context'; version: 1
  releaseHash: string; stateHash: string; sequence: number
  frameKey: string; maximumImages: number; requests: ChatRuntimeVisualRequestV1[]
}

/** Presentation is downstream of committed facts. A line of dialogue can
 * inform expression, but its claims never become an illustrated event. */
export async function planChatRuntimeVisualsV1(design: ChatVisualDesignV1, state: CharacterInteractionRuntimeState, locale: LangCode = getLang()) {
  parseChatVisualDesignV1(design)
  const view = interactionVisibilityView(state, 'player'), scene = view.activeScene, story = view.chatNarrative
  if (!scene || scene.status !== 'active' || !story || !design.runtime.enabled) return {frameKey: '', requests: []}
  await prepareProjectCopyLocale(locale)
  // A reviewed situation can settle the result of an actor's observation or
  // introduce the current scene. Heard claims and uncommitted plans are excluded.
  const observedFacts = new Map(state.chatNarrative?.factEvidence?.records.filter(record => record.kind === 'observation'
    && (record.source === 'action' || record.source === 'situation')).map(record => [record.factKey, record]) ?? [])
  const sceneChanges = story.facts.filter(fact => fact.sourceEventSequence >= scene.startedAtSequence && observedFacts.has(fact.factKey))
  const frameKey = await hashCanonicalValue({sceneKey: scene.sceneKey, location: scene.location, timeLabel: scene.timeLabel, situationKey: story.situationKey,
    confirmedChanges: sceneChanges.map(fact => ({key: fact.factKey, text: fact.text}))})
  const requests: ChatRuntimeVisualRequestV1[] = []
  const add = async (request: Omit<ChatRuntimeVisualRequestV1, 'key' | 'prompt' | 'alt'> & {prompt: string | ProjectCopyFragment; alt: string | ProjectCopyFragment}) => {
    // Existing event identities retain their original bytes. Only the new
    // provider/display projection reads the selected language.
    const original = {...request, prompt: `${request.prompt}`, alt: `${request.alt}`}
    const key = await hashCanonicalValue(request.kind === 'background' ? {kind: request.kind, frameKey} : original)
    requests.push({...original, key,
      prompt: request.prompt instanceof ProjectCopyFragment ? request.prompt.formatNative(locale) : request.prompt,
      alt: request.alt instanceof ProjectCopyFragment ? request.alt.formatNative(locale) : request.alt})
  }
  const samePlace = scene.sceneKey === design.scene.sceneKey && scene.location === design.scene.location
  const references = story.facts.filter(fact => fact.origin === 'reviewed-world' || samePlace && fact.sourceEventSequence === 0)
  const environment = ((sfP0, sfP1, sfP2, sfP3, sfP4, sfP5) => new SfProjectCopyText("/source_006f5aa73ce1510e546eddc6", `地点：${sfP0}\n时间：${sfP1}\n画风：${sfP2}\n${sfP3}\n已确认的初始背景资料（新状态以本次事实为准）：${sfP4}\n当前场景中已提交的可见观察（按发生顺序，较新状态优先）：${sfP5}`, {p0: sfP0, p1: sfP1, p2: sfP2, p3: sfP3, p4: sfP4, p5: sfP5}))(sfCopyParameter(scene.location), sfCopyParameter(scene.timeLabel), sfCopyParameter(design.style), sfCopyParameter(samePlace ? ((sfP0) => new SfProjectCopyText("/source_d96c5af46fa263e938d8c723", `同一地点的布局与视觉锚点（天气与时间以当前事实为准）：${sfP0}`, {p0: sfP0}))(sfCopyParameter(design.scene.depiction)) : ''), sfCopyParameter(references.map(fact => fact.text).join('\n')), sfCopyParameter(sceneChanges.map(fact => fact.text).join('\n')))
  if (!samePlace || scene.timeLabel !== design.scene.timeLabel || sceneChanges.length) {
    await add({kind: 'background', frameKey, participantKey: null, sourceSequence: state.chatNarrative!.lastEventSequence,
      prompt: ((sfP0) => new SfProjectCopyText("/source_8f639df2a7c51467dc878b6f", `${sfP0}\n只表现当前环境、天气、光线与物件；不画人物、不加文字，不预演未来。`, {p0: sfP0}))(sfCopyParameter(environment)),
      alt: `${scene.location} · ${scene.timeLabel}`})
  }
  const message = view.messages.filter(message => message.role === 'character' && message.eventSequence >= scene.startedAtSequence
    && scene.activeParticipantKeys.includes(message.speakerKey)).slice(-1)[0]
  const character = message && design.characters.find(character => character.participantKey === message.speakerKey)
  if (message && character) {
    await add({kind: 'character-expression', frameKey, participantKey: character.participantKey, sourceSequence: message.eventSequence,
      prompt: ((sfP0, sfP1, sfP2, sfP3, sfP4) => new SfProjectCopyText("/source_cacfe3e9bf40a2a6b43e7641", `这是单人表情立绘，不是剧情插图。正面中性站姿，只调整面部表情，双手自然空置。\n画风：${sfP0}\n同一人物：${sfP1}\n外貌锚点：${sfP2}\n服装锚点：${sfP3}\n情绪参考（含对白与旁白，仅取情绪，不绘制其中动作、物件或场所）：${sfP4}\n最终画面只保留同一人物的完整衣着立绘。不重演上述剧情，不增加道具、场景或其他人物，不改发色和服装。独立人物图片卡片，背景简洁自然，保留完整构图；无需透明背景、品红底、棋盘格或舞台抠图。`, {p0: sfP0, p1: sfP1, p2: sfP2, p3: sfP3, p4: sfP4}))(sfCopyParameter(design.style), sfCopyParameter(character.name), sfCopyParameter(character.appearance), sfCopyParameter(character.costume), sfCopyParameter(JSON.stringify(message.text))),
      alt: ((sfP0) => new SfProjectCopyText("/source_818c9836cebe3dba97076631", `${sfP0} · 当前表情`, {p0: sfP0}))(sfCopyParameter(character.name))})
  }
  const evidence = observedFacts
  const observations = story.facts.filter(fact => (fact.origin === 'runtime-consequence' || fact.origin === 'runtime-situation')
    && fact.sourceEventSequence >= scene.startedAtSequence && evidence.has(fact.factKey))
  // Branch restoration rebases committed ancestor events to zero/negative
  // sequences; those observations still describe the branch's current scene.
  const latest = observations.length ? Math.max(...observations.map(fact => fact.sourceEventSequence)) : null
  const current = observations.filter(fact => fact.sourceEventSequence === latest)
  if (latest !== null && current.length) {
    const actors = new Set(current.map(fact => evidence.get(fact.factKey)!.actorKey))
    const cast = design.characters.filter(character => actors.has(character.participantKey))
    await add({kind: 'cg', frameKey, participantKey: null, sourceSequence: latest,
      prompt: ((sfP0, sfP1, sfP2) => new SfProjectCopyText("/source_ea978fcedb5fb7dcf8d9ce81", `${sfP0}\n已确认的角色造型：${sfP1}\n只描绘本次已审查并提交的可见结果：${sfP2}\n不扩写后果、不替玩家安排动作、不添加秘密或未来事件、不加文字。`, {p0: sfP0, p1: sfP1, p2: sfP2}))(sfCopyParameter(environment), sfCopyParameter(cast.map(character => `${character.name}：${character.appearance}；${character.costume}`).join('\n')), sfCopyParameter(current.map(fact => fact.text).join('\n'))),
      alt: ((sfP0) => new SfProjectCopyText("/source_e67fe6d59f33090c5da1ceb3", `剧情画面：${sfP0}`, {p0: sfP0}))(sfCopyParameter(current.map(fact => fact.text).join('；')))})
  }
  return {frameKey, requests}
}

/** Registered source, scoped to this save and its exact frozen release. */
export async function readChatRuntimeVisualContextV1(scope: WorkspaceScope, sessionId: number, locale: LangCode = getLang()): Promise<ChatRuntimeVisualContextV1> {
  const session = await assertInstanceBinding(sessionId, scope)
  if (session.kind !== 'character-interaction' || session.status !== 'active') throw new SfProjectCopyError("/source_be02bad3fb7a8cbd0120348a", '只有当前活动聊天存档可以更新画面')
  const frozen = await verifyProductRuntimeSessionSourceV1({scope, session})
  const design = frozen.runtimePackage.interaction?.chatVisualDesign
  if (!design?.runtime.enabled) throw new SfProjectCopyError("/source_c1e7d21c24ba6795a232c482", '此聊天版本没有启用随剧情配图')
  const version = await readProductRuntimeStateVersion(sessionId), state = await readProductRuntimeState(sessionId)
  if (!state.interaction || state.interaction.chatNarrative?.pendingEdit || state.interaction.chatNarrative?.pendingSituation) throw new SfProjectCopyError("/source_dc336dd656ca680c2b56f814", '请先完成当前情境或历史修改')
  const frame = await planChatRuntimeVisualsV1(design, state.interaction, locale)
  const current = await db.productRuntimeSessions.get(sessionId), after = await readProductRuntimeStateVersion(sessionId)
  if (!current || current.status !== 'active' || current.runtimeSourceHash !== frozen.runtimeSourceHash || after.stateHash !== version.stateHash) throw new SfProjectCopyError("/source_6f8b698fe5b8fca3aa0226ca", '聊天情境已变化，本次未发起图片请求')
  return {schema: 'storyforge.chat-runtime-visual-context', version: 1, releaseHash: frozen.runtimeSourceHash,
    stateHash: version.stateHash, sequence: version.sequence, ...frame, maximumImages: design.runtime.maximumImages}
}
