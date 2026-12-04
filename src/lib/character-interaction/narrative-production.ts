import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import {chatOpeningAgencyCreationRuleV2} from './opening-agency'
import { canonicalStringify } from '../agent/run/hash'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import type { ChatAuthoringSettingsV3 } from './authoring-contract'
import { parseChatAuthoringSettings } from './authoring-contract'
import { parseFrozenChatNarrativeV1 } from './narrative-contract'
import { parseFrozenChatSourceV1 } from './runtime'
import {createChatPersonaV1} from './persona-source'
import type { ChatSituationV1, FrozenChatNarrativeV1 } from '../types/chat-narrative'
import type { FrozenChatSourceProjectionV1 } from '../types/character-interaction'
import type { ProductRuntimePackageV1 } from '../types'

export interface ChatNarrativeProductionSourceV1 {
  schema: 'storyforge.chat-narrative-production-source'
  version: 1
  settings: ChatAuthoringSettingsV3
  source: FrozenChatSourceProjectionV1
  participants: Array<{participantKey: string; characterKey: string; name: string; voiceRules: string}>
}

export interface ChatSituationOptionV1 {
  optionKey: string
  title: string
  pitch: string
  /** The seed and author-confirmed provenance are added only at the selection boundary. */
  situation: Omit<ChatSituationV1, 'seed'>
}
export interface ChatSituationCandidatesV1 {
  schema: 'storyforge.chat-situation-candidates'
  version: 1
  options: ChatSituationOptionV1[]
}
export interface ChatSituationSelectionV1 {
  schema: 'storyforge.chat-situation-selection'
  version: 1
  candidatesHash: string
  sourceHash: string
  selectedOptionKey: string
  authorCommandId: string
}

function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_9d93e2c43bec52fcb6141240", `[chat-production] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function record(value: unknown, fields: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join(',') !== fields.split(',').sort().join(',')) fail(new SfProjectCopyText("/source_734ec74a9d74a250716d6b0e",'情境生产字段无效'))
  return value as Record<string, unknown>
}
function text(value: unknown, max: number): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(new SfProjectCopyText("/source_4048283781133345bb157871",'情境生产文本无效'))
}
function key(value: unknown): asserts value is string {
  text(value, 160)
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(value)) fail(new SfProjectCopyText("/source_07ba46d9324aca713eeb355b",'情境候选标识无效'))
}

export function validateChatNarrativeProductionSourceV1(value: ChatNarrativeProductionSourceV1): void {
  record(value, 'schema,version,settings,source,participants')
  if (value.schema !== 'storyforge.chat-narrative-production-source' || value.version !== 1) fail(new SfProjectCopyText("/source_f9682000c4a545aa3fca9027",'情境来源类型无效'))
  const settings = parseChatAuthoringSettings(value.settings)
  if (settings.version !== 3 || !settings.sourceReview || !settings.playerRole.trim() || !settings.openingSituation.trim()) fail(new SfProjectCopyText("/source_32c82757a75852178f93a1af",'情境制作需要已确认资料、玩家虚构背景和开场种子'))
  if (settings.privateCharacters !== undefined) fail(new SfProjectCopyText("/source_9087a7de8133c613cefb9dc0",'情境模型不能读取未分类的体验新角色原文'))
  if (settings.visuals !== undefined) fail(new SfProjectCopyText("/source_780bd3843ebaa1cffe5f96c1",'画面草稿不能进入情境模型或成为故事事实'))
  if (settings.experienceInfo !== undefined) fail(new SfProjectCopyText("/source_c24190c42f5dc40f90b78cd5",'作品署名与使用说明不能进入情境模型或成为故事事实'))
  if (settings.sourceReview.projectionHash !== value.source.projectionHash) fail(new SfProjectCopyText("/source_fb0c6295e5a7e28b74446c1f",'情境来源确认已过期'))
  if (!Array.isArray(value.participants) || !value.participants.length || value.participants.length > 8 || settings.mode === 'single' && value.participants.length !== 1) fail(new SfProjectCopyText("/source_0811d0a5d9cc23c1181b2de9",'情境参与角色与模式不符'))
  const resourceKeys = value.participants.map(p => p.characterKey)
  if (new Set(resourceKeys).size !== resourceKeys.length
    || canonicalStringify([...resourceKeys].sort()) !== canonicalStringify([...settings.characters.map(c => c.sourceKey), ...(value.source.privateCharacterSources ?? []).map(c => c.resourceKey)].sort())) fail(new SfProjectCopyText("/source_ef248c6eb3570db3b12731c9",'情境参与者与作者选择不符'))
  const participantKeys = value.participants.map(p => p.participantKey)
  if (participantKeys.includes('player') || new Set(participantKeys).size !== participantKeys.length) fail(new SfProjectCopyText("/source_739d5e1f50eb1d0576571c60",'情境角色身份重复'))
  for (const p of value.participants) {record(p, 'participantKey,characterKey,name,voiceRules'); key(p.participantKey); text(p.name, 240); text(p.voiceRules, 8000)}
  parseFrozenChatSourceV1(value.source, participantKeys, resourceKeys)
  createChatPersonaV1(settings, value.source)
}

function frozen(option: ChatSituationOptionV1, input: ChatNarrativeProductionSourceV1): FrozenChatNarrativeV1 {
  return {
    schema: 'storyforge.chat-narrative-content', version: 1, worldReleaseHash: input.source.worldReleaseHash,
    persona: createChatPersonaV1(input.settings, input.source),
    permissions: structuredClone(input.settings.narrative.permissions),
    initialSituation: {...structuredClone(option.situation), seed: {text: input.settings.openingSituation, origin: 'author-confirmed', sourceEventSequence: 0, sourceThreadKey: null}},
  }
}

/** Validates model drafts against the exact reviewed source, not an author-workspace summary. */
export function parseChatSituationCandidatesV1(value: unknown, input: ChatNarrativeProductionSourceV1): ChatSituationCandidatesV1 {
  validateChatNarrativeProductionSourceV1(input)
  const row = record(value, 'schema,version,options')
  if (row.schema !== 'storyforge.chat-situation-candidates' || row.version !== 1) fail(new SfProjectCopyText("/source_60a0359811f0b296b2f3ce73",'情境候选版本无效'))
  if (!Array.isArray(row.options) || row.options.length !== input.settings.narrative.openingCount) fail(new SfProjectCopyText("/source_b19ab300687e8605a3cb7d39",'情境候选数量与作者设置不符'))
  validateOptions(row.options, input)
  return structuredClone(value) as ChatSituationCandidatesV1
}

/** Repair planning only: every retained option must be valid before requesting
 * missing options. Formal adoption still requires the complete candidate set. */
export function validateChatSituationOptionSubsetV1(options: unknown[], input: ChatNarrativeProductionSourceV1): void {
  validateChatNarrativeProductionSourceV1(input)
  if (!Array.isArray(options) || options.length < 1 || options.length > input.settings.narrative.openingCount) fail(new SfProjectCopyText("/source_c2820d442f6948a39110eeb4",'待修复情境数量无效'))
  validateOptions(options, input)
}

function validateOptions(options: unknown[], input: ChatNarrativeProductionSourceV1): void {
  const seen = new Set<string>(), bodies = new Set<string>()
  for (const raw of options) {
    const item = record(raw, 'optionKey,title,pitch,situation')
    key(item.optionKey); text(item.title, 1000); text(item.pitch, 2000)
    if (seen.has(item.optionKey)) fail(new SfProjectCopyText("/source_a802ee3e41bc70d1630d5536",'情境候选身份重复'))
    seen.add(item.optionKey)
    const situation = record(item.situation, 'situationKey,sceneKey,title,location,timeLabel,facts,goals,beliefs,threads,possibilities')
    const setup = input.settings.narrative
    if (setup.location && situation.location !== setup.location || setup.timeLabel && situation.timeLabel !== setup.timeLabel) fail(new SfProjectCopyText("/source_45eee77d19251f49bc1865fd",'情境候选改写了指定时间或地点'))
    const content = frozen(raw as ChatSituationOptionV1, input)
    parseFrozenChatNarrativeV1(content, {source: input.source, participantKeys: input.participants.map(p => p.participantKey),
      characterKeys: input.participants.map(p => p.characterKey), sceneKeys: [content.initialSituation.sceneKey]})
    if (input.participants.some(p => !content.initialSituation.goals.some(g => g.actorKey === p.participantKey))) fail(new SfProjectCopyText("/source_213760021b808a9971f811b7",'每位参与角色都需要自身目标'))
    if (setup.permissions.mode === 'story' && !content.initialSituation.threads.length) fail(new SfProjectCopyText("/source_32cb07a6800a42bb229066d2",'剧情模式需要可以推进或收束的未完成事项'))
    const body = canonicalStringify({...situation, situationKey: '', sceneKey: '', title: ''})
    if (bodies.has(body)) fail(new SfProjectCopyText("/source_6d3f25526cb686bf06a317ed",'不同开场不能只替换标题和标识'))
    bodies.add(body)
  }
}

export async function selectChatNarrativeCandidateV1(input: {
  candidates: unknown; source: ChatNarrativeProductionSourceV1; selection: ChatSituationSelectionV1
}): Promise<FrozenChatNarrativeV1> {
  const candidates = parseChatSituationCandidatesV1(input.candidates, input.source)
  const row = record(input.selection, 'schema,version,candidatesHash,sourceHash,selectedOptionKey,authorCommandId')
  if (row.schema !== 'storyforge.chat-situation-selection' || row.version !== 1) fail(new SfProjectCopyText("/source_70fe149e513ead13d6fef849",'情境选择版本无效'))
  key(row.selectedOptionKey); text(row.authorCommandId, 200)
  if (row.candidatesHash !== await hashProductProductionValueV2(candidates) || row.sourceHash !== await hashProductProductionValueV2(input.source)) fail(new SfProjectCopyText("/source_25bcc3a0129f5a2477eb528f",'作者选择的情境或来源已变化，需要重新确认'))
  const selected = candidates.options.find(option => option.optionKey === row.selectedOptionKey)
  if (!selected) fail(new SfProjectCopyText("/source_bfa7d8afa0c704f372764e3a",'作者选定的情境不存在'))
  return frozen(selected, input.source)
}

/** Public package navigation only. Hidden setup and future possibilities stay
 * in the interaction module and never become authored future dialogue. */
export function chatNarrativeShellV1(content: FrozenChatNarrativeV1): ProductRuntimePackageV1['narrative'] & {
  schema: 'storyforge.product-narrative-artifact'; version: 1
} {
  const situation = content.initialSituation
  const text = [situation.location, situation.timeLabel].filter(Boolean).join(' · ')
  return {
    schema: 'storyforge.product-narrative-artifact', version: 1,
    moduleKind: 'main', moduleTitle: situation.title, entryNodeKey: situation.sceneKey,
    nodes: [{key: situation.sceneKey, kind: 'entry', title: situation.title, summary: text,
      conditionJson: '{}', effectsJson: '[]', successorKeys: []}],
    beats: [{beatKey: 'chat.setting', nodeKey: situation.sceneKey, kind: 'narration', speakerKey: null, text, order: 0}],
    choices: [],
  }
}

export function isChatNarrativeShellV1(narrative: ProductRuntimePackageV1['narrative'], content: FrozenChatNarrativeV1): boolean {
  const {schema: _schema, version: _version, ...expected} = chatNarrativeShellV1(content)
  return canonicalProductProductionJsonV2(narrative) === canonicalProductProductionJsonV2(expected)
}

export function chatSituationProductionPromptV1(atomicSources = false, groundedAgency = false, locale: LangCode = 'zh-CN'): string {
  return (groundedAgency ? chatOpeningAgencyCreationRuleV2(locale) + '\n' : '') + (atomicSources ? productProductionText(locale, 'chatOpeningInstruction0') : '') + productProductionText(locale, 'chatOpeningInstruction1')
}
