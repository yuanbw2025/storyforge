import { formatProjectCopyText, ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import {canonicalProductProductionJsonV2, hashProductProductionValueV2} from '../product-production/hash'
import type {FrozenInteractionRuntimeV2} from '../types'
import type {ChatVisualIntentV2} from './visual-intent'

/** Content -> presentation handoff. Only player-visible, confirmed content
 * crosses this boundary. Private goals and possible future events never do. */
export interface ChatVisualContextV1 {
  schema: 'storyforge.chat-visual-context'; version: 1
  worldReleaseHash: string
  style: string
  characters: Array<{characterKey: string; participantKey: string; name: string; preference: string}>
  scene: {sceneKey: string; location: string; timeLabel: string; preference: string}
  facts: Array<{key: string; text: string}>
}
export interface ChatVisualDesignV1 {
  schema: 'storyforge.chat-visual-design'; version: 1
  contextHash: string
  style: string
  characters: Array<{characterKey: string; participantKey: string; name: string; appearance: string; costume: string; evidenceKeys: string[]}>
  scene: {sceneKey: string; location: string; timeLabel: string; depiction: string; evidenceKeys: string[]}
  runtime: {enabled: boolean; maximumImages: number}
}
export interface ChatVisualDesignDraftV1 {
  style: string
  characters: Array<{characterKey: string; appearance: string; costume: string; evidenceKeys: string[]}>
  scene: {depiction: string; evidenceKeys: string[]}
}
export function chatDesignedCharacterConstraintsV1(locale?: LangCode) {
  return [formatProjectCopyText(locale, '/source_d92477513b8c28168e02bdf0', '单人完整衣着，中性站姿，不持道具，不加文字；独立人物图片卡片，简洁自然背景，无需透明或品红底')]
}
export const CHAT_DESIGNED_CHARACTER_CONSTRAINTS_V1 = chatDesignedCharacterConstraintsV1()
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_423949cc40ad9a4123541d49", `[chat-visual-design] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function exact(value: unknown, keys: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join(',') !== keys.split(',').sort().join(',')) fail(new SfProjectCopyText("/source_24ea0412c25b12e299db7a36",'设计字段无效'))
  return value as Record<string, unknown>
}
function text(value: unknown, max = 4000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(new SfProjectCopyText("/source_0a710abab4be72273f657f17",'设计文本为空或过长'))
  return value
}
function evidence(value: unknown, keys?: Set<string>): string[] {
  if (!Array.isArray(value) || value.length > 100 || value.some(key => typeof key !== 'string' || (keys && !keys.has(key))) || new Set(value).size !== value.length) fail(new SfProjectCopyText("/source_b841345fe6a5ad976acbd4c0",'设计引用了未交付的资料'))
  return value as string[]
}
export function createChatVisualContextV1(content: Pick<FrozenInteractionRuntimeV2, 'chatNarrative' | 'chatSource'> & {
  profiles: Array<{characterKey: string; participantKey: string; name: string}>
}, intent: ChatVisualIntentV2): ChatVisualContextV1 {
  const initial = content.chatNarrative?.initialSituation
  if (!initial || !content.chatSource) fail(new SfProjectCopyText("/source_8baad4160e19c9c15c5a580d",'缺少已确认世界、角色和选定情境'))
  if (intent.characters.some(item => !content.profiles.some(profile => profile.characterKey === item.characterKey))) fail(new SfProjectCopyText("/source_4dcdd35e5c96be964d995a0c",'外观补充对应的角色已变化'))
  return {
    schema: 'storyforge.chat-visual-context', version: 1, worldReleaseHash: content.chatSource.worldReleaseHash,
    style: intent.style,
    characters: content.profiles.map(profile => ({characterKey: profile.characterKey, participantKey: profile.participantKey,
      name: profile.name, preference: intent.characters.find(item => item.characterKey === profile.characterKey)?.description ?? ''})),
    scene: {sceneKey: initial.sceneKey, location: initial.location, timeLabel: initial.timeLabel, preference: intent.openingBackground},
    facts: [...initial.facts.filter(fact => fact.audienceKeys.includes('player')).map(fact => ({key: fact.factKey, text: fact.text})),
      ...content.chatSource.knowledge.filter(item => item.audienceKeys.includes('player')).map(item => ({key: `source.${item.key}`, text: item.content}))],
  }
}
export function createDesignedChatVisualRequirementsV1(design: ChatVisualDesignV1, context: ChatVisualContextV1, openingBeatKey: string, locale?: LangCode) {
  parseChatVisualDesignV1(design)
  const base = {sceneTag: design.scene.sceneKey, beatKey: openingBeatKey, palette: ['#112233', '#445566', '#ddeeff'] as [string, string, string]}
  const facts = (keys: string[]) => keys.map(key => context.facts.find(fact => fact.key === key)?.text ?? fail(new SfProjectCopyText("/source_600843dea4942729f971d99a",'图片设计依据缺失'))).join('\n')
  const style = formatProjectCopyText(locale, '/source_cd0665a59ff88f1f7ac8c099', `统一画风：${design.style}`, { p0: design.style })
  const note = (value: string) => {
    const message = formatProjectCopyText(locale, '/source_038f55b75481463f12d9a2d0', `作者补充：${value}`, { p0: value })
    // A space before an empty final parameter would change the request at validation.
    return value === '' ? message.trimEnd() : message
  }
  const visual = design.characters.map((character, index) => {
    const support = facts(character.evidenceKeys)
    return { ...base,
      artifactKey: `media.visual.${String(index + 1).padStart(3, '0')}`, mediaKind: 'character-pose' as 'character-pose' | 'background',
      prompt: [
        style,
        formatProjectCopyText(locale, '/source_0087ba6be4500b8e97e2622d', `人物：${character.name}`, { p0: character.name }),
        formatProjectCopyText(locale, '/source_f6ef69654c4ee2cce8bec712', `稳定外貌：${character.appearance}`, { p0: character.appearance }),
        formatProjectCopyText(locale, '/source_59a4948a1fac8a1295941f8b', `服装：${character.costume}`, { p0: character.costume }),
        formatProjectCopyText(locale, '/source_072303dbdba0b3fa991a3c72', `已确认依据（保持明确外貌、时代和职业；不演出事件）：${support}`, { p0: support }),
        note(context.characters.find(item => item.characterKey === character.characterKey)?.preference ?? ''),
      ].join('\n'),
      altText: formatProjectCopyText(locale, '/source_dcaef8a7612f1ad869bb14bb', `${character.name}的角色立绘`, { p0: character.name }),
      width: 768, height: 1024, characterAnchorRefs: [character.characterKey], hardConstraints: chatDesignedCharacterConstraintsV1(locale),
    }
  })
  const surroundings = facts(design.scene.evidenceKeys)
  visual.push({...base, artifactKey: `media.visual.${String(visual.length + 1).padStart(3, '0')}`, mediaKind: 'background',
    prompt: [
      style,
      formatProjectCopyText(locale, '/source_7fb9287587f10552f4a31680', `准确地点：${design.scene.location}`, { p0: design.scene.location }),
      formatProjectCopyText(locale, '/source_14f8b4fbeef7556514d839c1', `准确时间：${design.scene.timeLabel}`, { p0: design.scene.timeLabel }),
      design.scene.depiction,
      formatProjectCopyText(locale, '/source_d0492390566bf5d0b02ffda6', '只画环境，不画人物；保持当前天气、时间与时代，不预演未来事件'),
      formatProjectCopyText(locale, '/source_7dd7692b4509bd893f41f0ab', `已确认环境依据：${surroundings}`, { p0: surroundings }),
      note(context.scene.preference),
    ].join('\n'),
    altText: `${design.scene.location} · ${design.scene.timeLabel}`, width: 1536, height: 1024, characterAnchorRefs: [],
    hardConstraints: [],
  })
  return {schema: 'storyforge.product-media-requirements-artifact' as const, version: 2 as const, visual, audio: []}
}
export async function compileChatVisualDesignV1(value: unknown, context: ChatVisualContextV1, runtimeImages: boolean): Promise<ChatVisualDesignV1> {
  const row = exact(value, 'style,characters,scene'), keys = new Set(context.facts.map(fact => fact.key))
  if (!Array.isArray(row.characters) || row.characters.length !== context.characters.length) fail(new SfProjectCopyText("/source_3794b1c661396439c1dc6a88",'须覆盖已确认的每位角色'))
  const characters = row.characters.map(value => {
    const item = exact(value, 'characterKey,appearance,costume,evidenceKeys')
    const subject = context.characters.find(character => character.characterKey === item.characterKey)
    if (!subject) fail(new SfProjectCopyText("/source_1e0add4c5e167c4b9ecdd902",'不得新增或更换角色身份'))
    return {characterKey: subject.characterKey, participantKey: subject.participantKey, name: subject.name,
      appearance: text(item.appearance), costume: text(item.costume), evidenceKeys: evidence(item.evidenceKeys, keys)}
  })
  if (new Set(characters.map(character => character.characterKey)).size !== characters.length) fail(new SfProjectCopyText("/source_152b55a3d1a82c60b4df7851",'角色设计重复'))
  const scene = exact(row.scene, 'depiction,evidenceKeys')
  return {schema: 'storyforge.chat-visual-design', version: 1, contextHash: await hashProductProductionValueV2(context),
    style: text(row.style, 2000), characters,
    scene: {sceneKey: context.scene.sceneKey, location: context.scene.location, timeLabel: context.scene.timeLabel,
      depiction: text(scene.depiction), evidenceKeys: evidence(scene.evidenceKeys, keys)},
    runtime: {enabled: runtimeImages, maximumImages: 60}}
}
export function parseChatVisualDesignV1(value: unknown): ChatVisualDesignV1 {
  const row = exact(value, 'schema,version,contextHash,style,characters,scene,runtime')
  if (row.schema !== 'storyforge.chat-visual-design' || row.version !== 1 || typeof row.contextHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.contextHash)) fail(new SfProjectCopyText("/source_33a492b99605f070c4c84b5e",'设计版本或来源无效'))
  text(row.style, 2000)
  if (!Array.isArray(row.characters) || !row.characters.length || row.characters.length > 8) fail(new SfProjectCopyText("/source_6ac74507bd7a94834472ef3c",'设计角色数量无效'))
  for (const value of row.characters) {
    const item = exact(value, 'characterKey,participantKey,name,appearance,costume,evidenceKeys')
    for (const key of ['characterKey', 'participantKey', 'name', 'appearance', 'costume']) text(item[key])
    evidence(item.evidenceKeys)
  }
  if (new Set(row.characters.map(item => item.characterKey)).size !== row.characters.length || new Set(row.characters.map(item => item.participantKey)).size !== row.characters.length) fail(new SfProjectCopyText("/source_ca5911b0382d73820e6ec523",'设计角色重复'))
  const scene = exact(row.scene, 'sceneKey,location,timeLabel,depiction,evidenceKeys')
  for (const key of ['sceneKey', 'location', 'depiction']) text(scene[key])
  if (typeof scene.timeLabel !== 'string') fail(new SfProjectCopyText("/source_8d752bfa73868d0d3d4c5200",'场景时间无效'))
  evidence(scene.evidenceKeys)
  const runtime = exact(row.runtime, 'enabled,maximumImages')
  if (typeof runtime.enabled !== 'boolean' || runtime.maximumImages !== 60) fail(new SfProjectCopyText("/source_12d1b11032e13df91a56dcef",'运行图片额度无效'))
  return structuredClone(value) as ChatVisualDesignV1
}
export async function assertChatVisualDesignContextV1(design: ChatVisualDesignV1, context: ChatVisualContextV1, runtimeImages: boolean) {
  const expected = await compileChatVisualDesignV1({style: design.style,
    characters: design.characters.map(({characterKey, appearance, costume, evidenceKeys}) => ({characterKey, appearance, costume, evidenceKeys})),
    scene: {depiction: design.scene.depiction, evidenceKeys: design.scene.evidenceKeys}}, context, runtimeImages)
  if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(design)) fail(new SfProjectCopyText("/source_e478d97b746b2eb02f15530a",'设计与当前内容、人物或运行权限不一致'))
}
export function chatVisualDesignPromptV1(locale: LangCode = 'zh-CN'): string {
  return productProductionText(locale, 'chatOpeningInstruction12')
}
export const CHAT_VISUAL_DESIGN_PROMPT_V1 = chatVisualDesignPromptV1()
