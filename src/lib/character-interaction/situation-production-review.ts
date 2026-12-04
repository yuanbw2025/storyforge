import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import {CHAT_OPENING_AGENCY_GATE_V2, chatOpeningAgencyReviewRuleV2, parseChatOpeningAgencyV2, type ChatOpeningAgencyV2} from './opening-agency'
import {CHAT_OPENING_DEVELOPMENT_GATE_V3, parseChatOpeningDevelopmentV3, type ChatOpeningDevelopmentV3} from './opening-development'
import {hashProductProductionValueV2} from '../product-production/hash'
import {parseChatSituationCandidatesV1, type ChatNarrativeProductionSourceV1, type ChatSituationCandidatesV1} from './narrative-production'

export const CHAT_OPENING_REVIEW_KEY = 'quality.chat-openings'
export const CHAT_OPENING_CHECKS = ['seed-purpose', 'role-motivation', 'viable-agency', 'open-development', 'knowledge-and-player-boundaries'] as const
export const CHAT_OPENING_CHECK_LABELS: Record<typeof CHAT_OPENING_CHECKS[number], string> = {
  'seed-purpose': '保留最初想做的事', 'role-motivation': '符合人物动机', 'viable-agency': '角色有办法行动',
  'open-development': '可以改变走向与收束', 'knowledge-and-player-boundaries': '知情与玩家选择边界',
}
interface Evidence {target: 'source' | 'option'; pointer: string; quote: string}
export interface ChatOpeningReviewDraftV1 {
  options: Array<{optionKey: string; agency?: ChatOpeningAgencyV2 | null; development?: ChatOpeningDevelopmentV3 | null; checks: Array<{check: typeof CHAT_OPENING_CHECKS[number]; passed: boolean; reason: string; evidence: Evidence[]}>}>
}
export interface ChatOpeningReviewV1 extends ChatOpeningReviewDraftV1 {
  schema: 'storyforge.chat-opening-review'; version: 1 | 2 | 3; sourceHash: string; candidatesHash: string
}
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_06dd3135f16b7ff006f40086", `[chat-opening-review] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
function record(value: unknown, fields: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).sort().join(',') !== fields.split(',').sort().join(',')) fail(new SfProjectCopyText("/source_2b4bace636f5f094b1c6835d",'审查字段不完整或存在额外字段'))
  return value as Record<string, unknown>
}
function text(value: unknown, max: number): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) fail(new SfProjectCopyText("/source_fbcd46ed8ee8681293d6287f",'审查文字无效或过长'))
}
function quoted(root: unknown, pointer: string): string {
  if (!pointer.startsWith('/') || /~(?![01])/u.test(pointer) || pointer.split('/').length > 20) fail(new SfProjectCopyText("/source_9336a6a2916ee7522db39c4e",'引用路径无效'))
  let value = root
  for (const token of pointer.slice(1).split('/')) {
    const key = token.replace(/~1/g, '/').replace(/~0/g, '~')
    if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, key)) fail(new SfProjectCopyText("/source_c9255d14ae2666857a5a1cda",'引用路径不属于本次来源或候选'))
    value = (value as Record<string, unknown>)[key]
  }
  if (typeof value !== 'string') fail(new SfProjectCopyText("/source_58007c3de875ad52b03c56c8",'引用必须定位到原文文字'))
  return value
}
export function minimumChatOpeningReviewVersionV1(gates: readonly string[]): 1 | 2 | 3 {
  return gates.includes(CHAT_OPENING_DEVELOPMENT_GATE_V3) ? 3 : gates.includes(CHAT_OPENING_AGENCY_GATE_V2) ? 2 : 1
}
export function parseChatOpeningReviewDraftV1(value: unknown, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1, version: 1 | 2 | 3 = 1): ChatOpeningReviewDraftV1 {
  parseChatSituationCandidatesV1(candidates, source)
  const body = record(value, 'options')
  if (!Array.isArray(body.options) || body.options.length !== candidates.options.length) fail(new SfProjectCopyText("/source_7dab300f2035ba88a41ec4dd",'审查必须覆盖每个开场'))
  const seen = new Set<string>()
  for (const raw of body.options) {
    const item = record(raw, version === 3 ? 'optionKey,checks,agency,development' : version === 2 ? 'optionKey,checks,agency' : 'optionKey,checks'), option = candidates.options.find(o => o.optionKey === item.optionKey)
    if (!option || seen.has(option.optionKey)) fail(new SfProjectCopyText("/source_896b2a68c7a7b0f9bfe83aa1",'开场审查身份缺失或重复'))
    seen.add(option.optionKey)
    if (!Array.isArray(item.checks) || item.checks.length !== CHAT_OPENING_CHECKS.length) fail(new SfProjectCopyText("/source_6fd3c4043aa8f43898f102a8",'开场审查维度不完整'))
    const checks = new Set<string>()
    for (const rawCheck of item.checks) {
      const check = record(rawCheck, 'check,passed,reason,evidence')
      if (!CHAT_OPENING_CHECKS.includes(check.check as typeof CHAT_OPENING_CHECKS[number]) || checks.has(String(check.check)) || typeof check.passed !== 'boolean') fail(new SfProjectCopyText("/source_fb38ece6bcc41655829db46f",'审查维度或结论无效'))
      checks.add(String(check.check)); text(check.reason, 1000)
      if (!Array.isArray(check.evidence) || !check.evidence.length || check.evidence.length > 4) fail(new SfProjectCopyText("/source_ba8a84924910d1df5b4fd87f",'每项审查需要一至四段原文依据'))
      for (const rawEvidence of check.evidence) {
        const evidence = record(rawEvidence, 'target,pointer,quote')
        if (evidence.target !== 'source' && evidence.target !== 'option') fail(new SfProjectCopyText("/source_637efcf333afcadd054fd5ad",'引用目标无效'))
        text(evidence.pointer, 300); text(evidence.quote, 800)
        if (!quoted(evidence.target === 'source' ? source : option, evidence.pointer).includes(evidence.quote)) fail(new SfProjectCopyText("/source_68bb15864a3a2ba83290ed7b",'审查引用不是对应原文的连续摘录'))
      }
    }
    if (version >= 2) {
      const viable = (item.checks as ChatOpeningReviewDraftV1['options'][number]['checks']).find(c => c.check === 'viable-agency')!
      if (item.agency == null) {if (item.agency !== null || viable.passed) fail(new SfProjectCopyText("/source_362ffeed96e798a3f2b1984a",'通过行动能力审查必须有可核验的机会'))}
      else {
        const agency = parseChatOpeningAgencyV2(item.agency, option)
        const pointers = [`/situation/possibilities/${agency.possibilityIndex}/text`, ...agency.basisFactKeys.map(key => `/situation/facts/${option.situation.facts.findIndex(f => f.factKey === key)}/text`)]
        if (pointers.some(pointer => !viable.evidence.some(e => e.target === 'option' && e.pointer === pointer))) fail(new SfProjectCopyText("/source_86324e7a375aacdba7961547",'行动机会缺少对应方向或事实的原文引用'))
      }
    }
    if (version === 3) {
      const developmentCheck = (item.checks as ChatOpeningReviewDraftV1['options'][number]['checks']).find(c => c.check === 'open-development')!
      if (item.development === null) {if (developmentCheck.passed) fail(new SfProjectCopyText("/source_88ac4b65c7e896b8ae3df3e2",'通过发展审查必须有可核验的背景依据'))}
      else {
        if (!item.agency) fail(new SfProjectCopyText("/source_721b25bcd487b95d1df2c24f",'发展依据缺少该角色的首个行动机会'))
        const development = parseChatOpeningDevelopmentV3(item.development, option, item.agency as ChatOpeningAgencyV2)
        const pointers = [`/situation/possibilities/${development.possibilityIndex}/text`, ...development.basisFactKeys.map(key => `/situation/facts/${option.situation.facts.findIndex(f => f.factKey === key)}/text`)]
        if (pointers.some(pointer => !developmentCheck.evidence.some(e => e.target === 'option' && e.pointer === pointer))) fail(new SfProjectCopyText("/source_db0201f9793f13a35fb03c50",'发展依据缺少对应方向或事实的原文引用'))
      }
    }
  }
  return structuredClone(value) as ChatOpeningReviewDraftV1
}
export async function createChatOpeningReviewV1(value: unknown, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1, version: 1 | 2 | 3 = 1): Promise<ChatOpeningReviewV1> {
  const draft = parseChatOpeningReviewDraftV1(value, source, candidates, version)
  return {schema: 'storyforge.chat-opening-review', version, sourceHash: await hashProductProductionValueV2(source),
    candidatesHash: await hashProductProductionValueV2(candidates), ...draft}
}
export function readChatOpeningReviewV1(value: unknown, input: {source: ChatNarrativeProductionSourceV1; candidates: ChatSituationCandidatesV1; sourceHash: string; candidatesHash: string}): ChatOpeningReviewV1 {
  const row = record(value, 'schema,version,sourceHash,candidatesHash,options')
  if (row.schema !== 'storyforge.chat-opening-review' || (row.version !== 1 && row.version !== 2 && row.version !== 3) || row.sourceHash !== input.sourceHash || row.candidatesHash !== input.candidatesHash) fail(new SfProjectCopyText("/source_f7ff2fd106ac3cfe44949bfe",'开场审查不属于当前来源和候选版本'))
  parseChatOpeningReviewDraftV1({options: row.options}, input.source, input.candidates, row.version as 1 | 2 | 3)
  return structuredClone(value) as ChatOpeningReviewV1
}
export async function assertChatOpeningReviewedV1(value: unknown, source: ChatNarrativeProductionSourceV1, candidates: ChatSituationCandidatesV1, selectedOptionKey: string, minimumVersion: 1 | 2 | 3 = 1) {
  const report = readChatOpeningReviewV1(value, {source, candidates, sourceHash: await hashProductProductionValueV2(source), candidatesHash: await hashProductProductionValueV2(candidates)})
  if (report.version < minimumVersion) fail(new SfProjectCopyText("/source_2328fc9258d16c974a63f909",'当前制作需要带行动机会与对应背景依据的新审查；旧报告保持原样，不能升级为新证据'))
  const selected = report.options.find(o => o.optionKey === selectedOptionKey)
  if (!selected || selected.checks.some(c => !c.passed)) fail(new SfProjectCopyText("/source_d935008acf5634b5f743e861",'选定开场尚有未通过的叙事审查，请调整设定后重新制作或选择其他开场'))
  return report
}
export function chatOpeningReviewPromptV1(version: 1 | 2 = 1, locale: LangCode = 'zh-CN'): string {
  const legacy = productProductionText(locale, 'chatOpeningInstruction2')
  return version === 1 ? legacy : chatOpeningAgencyReviewRuleV2(locale) + '\n' + legacy.replace(productProductionText(locale, 'chatOpeningInstruction3'), productProductionText(locale, 'chatOpeningInstruction4')).replace(productProductionText(locale, 'chatOpeningInstruction5'), productProductionText(locale, 'chatOpeningInstruction6'))
}
