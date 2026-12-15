import { getLang, type LangCode } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ChatMessage } from '../types'
import { impactPlanReason, type ImpactRemediationItemV1 } from './impact-remediation-plan'

export const IMPACT_OUTLINE_REGENERATION_PROMPT_VERSION_V1 = 'impact-outline-regeneration-v1' as const

export interface ImpactOutlineRegenerationResultV1 {
  summary: string
  reason: string
  evidenceRefs: string[]
}

function exactKeys(row: Record<string, unknown>, keys: readonly string[]): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw new SfProjectCopyError("/source_822bd275ec95244627cbcbb3", '影响章纲重建结果含有协议外字段。')
  }
}

function normalizeText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string') throw ((sfErrorP02) => new SfProjectCopyError("/source_cbaaab406849350ada632409", `影响章纲重建结果缺少 ${sfErrorP02}。`, {p0: sfErrorP02}))(`${(label)}`)
  const normalized = value.trim()
  if (!normalized || normalized.length > maxLength) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_709afc5082be7c6ede61a79f", `影响章纲重建结果的 ${sfErrorP0} 为空或超过长度上限。`, {p0: sfErrorP0}))(`${(label)}`)
  }
  return normalized
}

export function parseImpactOutlineRegenerationResultStrictV1(
  raw: string,
  allowedEvidenceRefs: readonly string[],
): ImpactOutlineRegenerationResultV1 {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.trim())
  } catch {
    throw new SfProjectCopyError("/source_312a524b2bfcb64c685b6650", '影响章纲重建必须返回单个严格 JSON 对象。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_12b7dce2f097e1b4deff0afe", '影响章纲重建结果不是 JSON 对象。')
  }
  const row = parsed as Record<string, unknown>
  exactKeys(row, ['summary', 'reason', 'evidenceRefs'])
  if (!Array.isArray(row.evidenceRefs) || row.evidenceRefs.length < 1 || row.evidenceRefs.length > 8) {
    throw new SfProjectCopyError("/source_979733bd51d1ce1e31ecb45a", '影响章纲重建必须引用 1～8 个登记 Context 分段。')
  }
  const allowed = new Set(allowedEvidenceRefs)
  const evidenceRefs = row.evidenceRefs.map(value => normalizeText(value, 'evidenceRefs', 120))
  if (new Set(evidenceRefs).size !== evidenceRefs.length || evidenceRefs.some(ref => !allowed.has(ref))) {
    throw new SfProjectCopyError("/source_ea57722b29b3e211d5d28cd0", '影响章纲重建引用了未进入模型的 Context 分段或重复证据。')
  }
  return {
    summary: normalizeText(row.summary, 'summary', 4_000),
    reason: normalizeText(row.reason, 'reason', 1_200),
    evidenceRefs,
  }
}

export function readImpactOutlineRegenerationPromptTemplateV1(locale: LangCode = getLang()) {
  const copy = getProjectCopy(locale)
  return {
    version: IMPACT_OUTLINE_REGENERATION_PROMPT_VERSION_V1,
    system: [
      copy.text('/source_0f994e81155c411931121199'),
      copy.text('/source_015589ea63a90826295e648a'),
      copy.text('/source_47cb0abc0f03af20ca8abdc5'),
    ].join('\n'),
    outputProtocol: [
      copy.text('/source_85e1946e2923bde38abafaf0'),
      copy.text('/source_26b66660f0d810a7e00dcf2b'),
      copy.text('/source_a797eb40b6e16c2376692424'),
    ].join('\n'),
  }
}

export function readImpactOutlineRegenerationPromptTemplateSnapshotV1(
  template = readImpactOutlineRegenerationPromptTemplateV1(),
) {
  return {
    version: template.version,
    system: template.system,
    outputProtocol: template.outputProtocol,
  }
}

export function buildImpactOutlineRegenerationMessagesV1(input: {
  locale?: LangCode
  registeredContext: string
  item: ImpactRemediationItemV1
  targetTitle: string
  allowedEvidenceRefs: readonly string[]
  template?: ReturnType<typeof readImpactOutlineRegenerationPromptTemplateV1>
}): ChatMessage[] {
  const locale = input.locale ?? getLang()
  const copy = getProjectCopy(locale)
  const template = input.template ?? readImpactOutlineRegenerationPromptTemplateV1(locale)
  return [
    { role: 'system', content: template.system },
    {
      role: 'user',
      content: [
        copy.text('/source_c7828bcd798777f974e61d53'),
        copy.text('/source_d7b46170ad1ddd5cbdaca577', { p0: input.item.id }),
        copy.text('/source_cf5fe3de88e2818aa16e9796', { p0: input.item.recordId ?? 'unknown', p1: input.targetTitle }),
        copy.text('/source_d700b7532de78d5ab83ee8f3', { p0: impactPlanReason(input.item, locale) }),
        copy.text('/source_54888a6e8b5fc98130133dc1', { p0: input.item.dependencyNodeIds.join(locale === 'zh-CN' ? '、' : ', ') || copy.text('/source_030b6e817d46a1f57ec1c1aa') }),
        '',
        copy.text('/source_0725f151bfcc6bd8c0145747'),
        input.allowedEvidenceRefs.join('\n'),
        '',
        copy.text('/source_bfe4f662a59e4ac1af51503c'),
        input.registeredContext,
        '',
        copy.text('/source_68637dfc2fd9aa85d576ae90'),
        template.outputProtocol,
      ].join('\n'),
    },
  ]
}
