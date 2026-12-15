import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
/**
 * NS-4 · AI 事实抽取适配器（章节正文 → TemporalFact 候选）。
 *
 * 不变量（设计权威 §14.2 / §22.8 NS-4）：
 * - 谓词必须映射到 FACT_PREDICATE_REGISTRY 的 key/alias，未登记谓词【丢弃】（不入权威账本）；
 * - subject/value 必须非空；引文 quote 必须【逐字】来自待审正文，否则丢弃（杜绝幻觉证据）；
 * - 产出一律 status:'candidate'（Evidence Observation），由作者确认后才升 confirmed（Canon）；
 * - factKind 以谓词注册表为准（event 只增不改）；不在此处做主体 FK 解析（留给 adopt 写回按 name 匹配）。
 */
import type { LangCode } from '../../../i18n/catalog'
import { getLang } from '../../../i18n'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { factPredicateLabel } from '../../../i18n/fact-predicate-copy'
import type { ChatMessage } from '../../types'
import type { TemporalFact } from '../../types/temporal-fact'
import {
  normalizeFactPredicate,
  normalizeFactValue,
  FACT_PREDICATE_REGISTRY,
} from '../../registry/fact-predicate-registry'

export interface ExtractedFactCandidate {
  subjectName: string
  predicate: string           // 已归一到受控 key
  factKind: TemporalFact['factKind']
  value: string
  /** 客体（关系/持有类谓词）名称，需在 adopt 时解析 FK */
  objectName?: string
  /** 逐字回查正文通过的证据引文 */
  sourceQuote: string
}

export function buildFactExtractPrompt(args: {
  chapterTitle: string
  chapterContent: string
  /** 注入受控谓词清单，引导模型只产已登记谓词 */
}, locale: LangCode = getLang()): ChatMessage[] {
  const copy = getProjectCopy(locale)
  const predicateList = FACT_PREDICATE_REGISTRY
    .map(p => `${p.key}(${factPredicateLabel(p.key, locale)}${p.enums?.length ? copy.text('/source_8b64684fc65557032e0e9671', { p0: p.enums.join('|') }) : ''})`)
    .join(', ')
  return [
    {
      role: 'system',
      content: copy.text('/source_ef71254966c82852d72734f7', { p0: predicateList }),
    },
    {
      role: 'user',
      content: copy.text('/source_d2971bfa7a14bbb48c4fdd48', { p0: args.chapterTitle, p1: args.chapterContent }),
    },
  ]
}

export function parseFactExtractResult(args: {
  raw: string
  chapterContent: string
}): ExtractedFactCandidate[] {
  const start = args.raw.indexOf('{')
  const end = args.raw.lastIndexOf('}')
  if (start < 0 || end <= start) return []
  let parsed: { facts?: unknown }
  try {
    parsed = JSON.parse(args.raw.slice(start, end + 1)) as { facts?: unknown }
  } catch {
    return []
  }
  if (!Array.isArray(parsed.facts)) return []

  return parsed.facts.flatMap((raw): ExtractedFactCandidate[] => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
    const item = raw as Record<string, unknown>
    const subjectName = String(item.subject ?? '').trim()
    const quote = String(item.quote ?? '').trim()
    // 谓词必须过受控注册表，未登记直接丢（不入权威账本）
    const spec = normalizeFactPredicate(String(item.predicate ?? ''))
    const value = spec ? normalizeFactValue(spec, item.value) : null
    if (!spec || !subjectName || !value) return []
    // 引文必须逐字回查正文，否则丢（杜绝幻觉证据）
    if (!quote || !args.chapterContent.includes(quote)) return []
    const objectName = String(item.object ?? '').trim() || undefined
    return [{
      subjectName,
      predicate: spec.key,            // 归一后的规范 key
      factKind: spec.factKind,        // 以注册表为准
      value,
      objectName,
      sourceQuote: quote,
    }]
  })
}

/**
 * Parse the editable, current-schema fact candidate emitted by the generation
 * node. This is intentionally separate from the provider wire parser above:
 * provider JSON uses `subject`/`quote`, while persisted candidate JSON has one
 * canonical shape (`subjectName`/`sourceQuote`) and never accepts aliases.
 */
export function parseCanonicalFactCandidateDraftV1(args: {
  raw: string
  chapterContent: string
}): ExtractedFactCandidate[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(args.raw)
  } catch {
    throw new SfProjectCopyError("/source_2ba0cda86ddd8e6e0d986210", '事实候选必须是合法 JSON。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_a52e858ae70bcd43d27b9885", '事实候选根必须是对象。')
  }
  const root = parsed as Record<string, unknown>
  if (Object.keys(root).length !== 1 || !Array.isArray(root.facts)) {
    throw new SfProjectCopyError("/source_2391673b06b9af01d6ef6ded", '事实候选只能包含 facts 数组。')
  }
  return root.facts.map((raw, index): ExtractedFactCandidate => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_5a83b453d6de6ad6e49cd5d0", `事实候选 facts[${sfErrorP04}] 必须是对象。`, {p0: sfErrorP04}))(`${(index)}`)
    }
    const item = raw as Record<string, unknown>
    const allowed = new Set(['subjectName', 'predicate', 'factKind', 'value', 'objectName', 'sourceQuote'])
    const unknown = Object.keys(item).filter(key => !allowed.has(key))
    if (unknown.length) throw ((sfErrorP03, sfErrorP1) => new SfProjectCopyError("/source_558a8ed3711a4fefdbe1dd3f", `事实候选 facts[${sfErrorP03}] 含非当前字段：${sfErrorP1}。`, {p0: sfErrorP03, p1: sfErrorP1}))(`${(index)}`, `${(unknown.join('、'))}`)

    const subjectName = typeof item.subjectName === 'string' ? item.subjectName.trim() : ''
    const predicate = typeof item.predicate === 'string' ? item.predicate.trim() : ''
    const sourceQuote = typeof item.sourceQuote === 'string' ? item.sourceQuote.trim() : ''
    const spec = FACT_PREDICATE_REGISTRY.find(entry => entry.key === predicate)
    const value = spec ? normalizeFactValue(spec, item.value) : null
    if (!spec || !subjectName || !value || item.factKind !== spec.factKind) {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_c66066e594b85d1d225c7774", `事实候选 facts[${sfErrorP02}] 的主体、谓词、类型或值无效。`, {p0: sfErrorP02}))(`${(index)}`)
    }
    if (!sourceQuote || !args.chapterContent.includes(sourceQuote)) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_09e299d9407c08fb593f825d", `事实候选 facts[${sfErrorP0}] 的逐字证据不在当前正文中。`, {p0: sfErrorP0}))(`${(index)}`)
    }
    const objectName = typeof item.objectName === 'string' && item.objectName.trim()
      ? item.objectName.trim()
      : undefined
    return {
      subjectName,
      predicate: spec.key,
      factKind: spec.factKind,
      value,
      objectName,
      sourceQuote,
    }
  })
}
