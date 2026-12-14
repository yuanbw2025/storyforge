import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText, ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { characterInteractionText } from '../../i18n/character-interaction'
import {canonicalProductProductionJsonV2} from '../product-production/hash'
import type {FrozenInteractionRuntimeV2, ProductProductionMediaProfileV1} from '../types'
import type {ChatAuthoringSettings} from './authoring-contract'

/** Author-written picture descriptions. These are presentation inputs, not
 * character knowledge, world facts or permission to generate/publish media. */
export interface ChatVisualIntentV1 {
  version: 1
  characters: Array<{characterKey: string; description: string}>
  openingBackground: string
}
/** New productions derive their art from confirmed content. V1 remains exact
 * for historical plans; switching modes creates a new authorized Brief. */
export interface ChatVisualIntentV2 extends Omit<ChatVisualIntentV1, 'version'> {
  version: 2
  style: string
  runtimeImages: boolean
}
export type ChatVisualIntent = ChatVisualIntentV1 | ChatVisualIntentV2
export function createDefaultChatVisualIntentV2(locale: LangCode): ChatVisualIntentV2 {
  return { version: 2, characters: [], openingBackground: '',
    style: characterInteractionText(locale, 'chatPage113'), runtimeImages: true }
}
export const DEFAULT_CHAT_VISUAL_INTENT_V2 = createDefaultChatVisualIntentV2('zh-CN')

function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_74ec1a2fbca12e59c6e63120", `[chat-visual-intent] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function exact(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join(',') !== [...keys].sort().join(',')) fail(new SfProjectCopyText("/source_9bb0a5a918079fd01cfc683e",'画面描述字段无效'))
  return value as Record<string, unknown>
}
export function parseChatVisualIntentV1(value: unknown): ChatVisualIntent {
  if (value && typeof value === 'object' && 'version' in value && value.version === 2) {
    const row = exact(value, ['version', 'characters', 'openingBackground', 'style', 'runtimeImages'])
    if (typeof row.style !== 'string' || !row.style.trim() || typeof row.runtimeImages !== 'boolean') fail(new SfProjectCopyText("/source_05ef904d7cb021e508dd3a61",'画风或随剧情配图设置无效'))
    const base = parseChatVisualIntentV1({version: 1, characters: row.characters, openingBackground: row.openingBackground})
    return {...base, version: 2, style: row.style, runtimeImages: row.runtimeImages}
  }
  const row = exact(value, ['version', 'characters', 'openingBackground'])
  if (row.version !== 1 || !Array.isArray(row.characters) || row.characters.length > 8
    || typeof row.openingBackground !== 'string') fail(new SfProjectCopyText("/source_c78cf813c222d1dc0278326b",'画面描述版本或数量无效'))
  const characters = row.characters.map(value => {
    const item = exact(value, ['characterKey', 'description'])
    if (typeof item.characterKey !== 'string' || !item.characterKey.trim() || item.characterKey !== item.characterKey.trim()
    || item.characterKey.length > 500 || typeof item.description !== 'string' || !item.description.trim()) fail(new SfProjectCopyText("/source_7cb31c3e92560b1eb06fd81b",'人物画面描述无效'))
    return {characterKey: item.characterKey, description: item.description}
  })
  if (new Set(characters.map(item => item.characterKey)).size !== characters.length) fail(new SfProjectCopyText("/source_2762484a3b9504eb97b7af6a",'人物画面描述重复'))
  return {version: 1, characters, openingBackground: row.openingBackground}
}

/** Validate against the selected opening only. Never infer visuals from
 * private profiles, beliefs, goals, unselected openings or future events. */
export function compileChatVisualIntentV1(value: unknown, content: FrozenInteractionRuntimeV2) {
  const intent = parseChatVisualIntentV1(value)
  const initial = content.chatNarrative?.initialSituation
  if (!initial || !content.sceneTemplates.some(scene => scene.sceneKey === initial.sceneKey && scene.location === initial.location)) fail(new SfProjectCopyText("/source_941b1f3cb0acaa5eb0d4a563",'画面需要作者已选定的初始情境'))
  const characters = intent.characters.map(item => {
    const matches = content.profiles.filter(profile => profile.characterKey === item.characterKey)
    if (matches.length !== 1) fail(new SfProjectCopyText("/source_d71686ac294acc0e47a56a33",'画面人物不属于当前聊天，请重新选择或移除旧描述'))
    return {characterKey: item.characterKey, participantKey: matches[0].participantKey, description: item.description}
  })
  // Array order is the author's order; stable IDs, not names, bind pictures.
  return {
    characters,
    openingBackground: intent.openingBackground.trim() ? {
      sceneKey: initial.sceneKey, location: initial.location, description: intent.openingBackground,
    } : null,
  }
}

/** Deterministic input to the existing media transport. The provider sees
 * only descriptions explicitly written for pictures and technical rules. */
export function createChatVisualRequirementsV1(value: unknown, content: FrozenInteractionRuntimeV2, openingBeatKey: string, locale?: LangCode) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(openingBeatKey)) fail(new SfProjectCopyText("/source_2e9c65c5cd71d8bfae5deb3e",'画面缺少选定开场的导航标识'))
  compileChatVisualIntentV1(value, content)
  const intent = parseChatVisualIntentV1(value)
  if (intent.version !== 1) fail(new SfProjectCopyText("/source_21eea045cae315a5265498fa",'世界情境配图必须先完成角色与场景设计'))
  return visualRequirementsForScene(intent, content.chatNarrative!.initialSituation.sceneKey, openingBeatKey, locale)
}

function visualRequirementsForScene(intent: ChatVisualIntentV1, sceneKey: string, openingBeatKey: string, locale?: LangCode) {
  const visual: Array<{
    artifactKey: string; mediaKind: 'character-pose' | 'background'; sceneTag: string; beatKey: string
    prompt: string; altText: string; width: number; height: number; palette: [string, string, string]
    characterAnchorRefs: string[]; hardConstraints: string[]
  }> = intent.characters.map((character, index) => ({
    artifactKey: `media.visual.${String(index + 1).padStart(3, '0')}`, mediaKind: 'character-pose',
    sceneTag: sceneKey, beatKey: openingBeatKey,
    prompt: character.description, altText: formatProjectCopyText(locale, '/source_c42532c1cd05580ced81de61', '作者指定外观的角色立绘'), width: 768, height: 1024,
    palette: ['#112233', '#445566', '#ddeeff'], characterAnchorRefs: [character.characterKey],
    hardConstraints: chatPublicVisualConstraintsV1(locale),
  }))
  if (intent.openingBackground.trim()) visual.push({
    artifactKey: `media.visual.${String(visual.length + 1).padStart(3, '0')}`, mediaKind: 'background',
    sceneTag: sceneKey, beatKey: openingBeatKey,
    prompt: intent.openingBackground, altText: formatProjectCopyText(locale, '/source_55dc1ee020d5611d625efa83', '作者指定的开场背景'), width: 1536, height: 1024,
    palette: ['#112233', '#445566', '#ddeeff'], characterAnchorRefs: [], hardConstraints: [],
  })
  return {schema: 'storyforge.product-media-requirements-artifact' as const, version: 2 as const, visual, audio: []}
}

export function chatPublicVisualConstraintsV1(locale?: LangCode) {
  return [
    formatProjectCopyText(locale, '/source_5579fcae5b20c0f70e0e333f', '只按作者明确填写的公开外观绘制，不添加人物经历、秘密或剧情事件'),
    formatProjectCopyText(locale, '/source_894d1d532c1e98762abf0f27', '单人立绘，完整保留人物头部与轮廓，不添加文字、边框或背景'),
  ].sort()
}
export const CHAT_PUBLIC_VISUAL_CONSTRAINTS_V1 = chatPublicVisualConstraintsV1()

/** Only an explicit illustrated Brief enables production. A saved picture
 * draft alone does not authorize calls or turn historical text plans on. */
export function chatVisualMediaProfileV1(settings: ChatAuthoringSettings | undefined, visualLevel: ProductProductionMediaProfileV1['visualLevel']) {
  if (visualLevel === 'none') return {imageCount: 0, requiredMediaKinds: [] as ProductProductionMediaProfileV1['requiredMediaKinds']}
  if (visualLevel !== 'key-scenes' || settings?.version !== 3 || !settings.visuals) fail(new SfProjectCopyText("/source_f68bed524489cfe54666e929",'图片制作需要主动叙事方案和明确的公开画面描述'))
  const intent = parseChatVisualIntentV1(settings.visuals)
  const selected = new Set([...settings.characters.map(character => character.sourceKey), ...(settings.privateCharacters ?? []).map(character => character.characterKey)])
  if (intent.characters.some(character => !selected.has(character.characterKey))) fail(new SfProjectCopyText("/source_10557c8e63ac2c9745675901",'画面人物不属于当前选择，请重新选择或移除旧描述'))
  if (intent.version === 2) {
    if (!selected.size) fail(new SfProjectCopyText("/source_3695fbd1224ee7c5c78848a5",'请先确认参与角色'))
    return {imageCount: selected.size + 1, requiredMediaKinds: ['character-pose', 'background'] as ProductProductionMediaProfileV1['requiredMediaKinds']}
  }
  const requiredMediaKinds: ProductProductionMediaProfileV1['requiredMediaKinds'] = []
  if (intent.characters.length) requiredMediaKinds.push('character-pose')
  if (intent.openingBackground.trim()) requiredMediaKinds.push('background')
  const imageCount = intent.characters.length + Number(!!intent.openingBackground.trim())
  if (!imageCount) fail(new SfProjectCopyText("/source_a18774f31b997eb9c8af33c2",'请先填写至少一项公开画面描述'))
  return {imageCount, requiredMediaKinds}
}

/** Recheck the exact public payload immediately before the media transport.
 * Scene/beat IDs are subsequently checked against the selected opening. */
export function assertChatVisualRequirementsV1(value: unknown, intent: ChatVisualIntent, locale?: LangCode) {
  if (intent.version === 2) return // Exact design/source validation is performed by the V2 build tasks.
  const row = value as {visual?: Array<{sceneTag?: unknown; beatKey?: unknown}>}
  const first = row?.visual?.[0]
  if (typeof first?.sceneTag !== 'string' || typeof first.beatKey !== 'string') fail(new SfProjectCopyText("/source_36f0b2b3096471676df7eb84",'图片需求缺少开场标识'))
  const expected = visualRequirementsForScene(intent, first.sceneTag, first.beatKey, locale)
  if (canonicalProductProductionJsonV2(value) !== canonicalProductProductionJsonV2(expected)) fail(new SfProjectCopyText("/source_4c1f0a3dbfdc40deb491af6c",'图片请求与作者公开画面描述不一致'))
}
