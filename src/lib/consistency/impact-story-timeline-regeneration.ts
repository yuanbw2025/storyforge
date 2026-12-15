import { getLang, type LangCode } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ChatMessage } from '../types'
import { impactPlanReason, type ImpactRemediationItemV1 } from './impact-remediation-plan'

export const IMPACT_STORY_TIMELINE_REGENERATION_PROMPT_VERSION_V1 = 'impact-story-timeline-regeneration-v1' as const

export interface ImpactStoryTimelineTargetV1 {
  id: number
  title: string
  storyTime: string
  importance: number
  description: string
  chapterId: number
  chapterTitle: string
  order: number
}

export interface ImpactStoryTimelineRegenerationResultV1 {
  storyTime: string
  importance: number
  description: string
  reason: string
  evidenceRefs: string[]
}

function exactKeys(row: Record<string, unknown>, keys: readonly string[]): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw new SfProjectCopyError("/source_f2aea1900c25f10ff375ab7a", '影响年表重建结果含有协议外字段。')
  }
}

function text(value: unknown, label: string, maxLength: number, required = false): string {
  if (typeof value !== 'string') throw ((sfErrorP02) => new SfProjectCopyError("/source_eeea5c80b07f030a5611df91", `影响年表重建结果缺少 ${sfErrorP02}。`, {p0: sfErrorP02}))(`${(label)}`)
  const normalized = value.trim()
  if ((required && !normalized) || normalized.length > maxLength) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_cac70b35682accbd3e36cdfc", `影响年表重建结果的 ${sfErrorP0} 为空或超过长度上限。`, {p0: sfErrorP0}))(`${(label)}`)
  }
  return normalized
}

export function parseImpactStoryTimelineRegenerationResultStrictV1(
  raw: string,
  allowedEvidenceRefs: readonly string[],
): ImpactStoryTimelineRegenerationResultV1 {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.trim())
  } catch {
    throw new SfProjectCopyError("/source_ec6aa839902ecfaea1527f7f", '影响年表重建必须返回单个严格 JSON 对象。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_61f02b4399a3ea686e970a48", '影响年表重建结果不是 JSON 对象。')
  }
  const row = parsed as Record<string, unknown>
  exactKeys(row, ['storyTime', 'importance', 'description', 'reason', 'evidenceRefs'])
  if (!Number.isInteger(row.importance) || (row.importance as number) < 1 || (row.importance as number) > 3) {
    throw new SfProjectCopyError("/source_197baf15b1dda7574c1578c5", '影响年表重建 importance 必须是 1～3 的整数。')
  }
  if (!Array.isArray(row.evidenceRefs) || row.evidenceRefs.length < 1 || row.evidenceRefs.length > 4) {
    throw new SfProjectCopyError("/source_16147705ee3fb207aeb559eb", '影响年表重建必须引用 1～4 个登记 Context 分段。')
  }
  const allowed = new Set(allowedEvidenceRefs)
  const evidenceRefs = row.evidenceRefs.map(value => text(value, 'evidenceRefs', 120, true))
  if (new Set(evidenceRefs).size !== evidenceRefs.length || evidenceRefs.some(ref => !allowed.has(ref))) {
    throw new SfProjectCopyError("/source_61d329a93f708a06d06ad0cb", '影响年表重建引用了未进入模型的 Context 分段或重复证据。')
  }
  return {
    storyTime: text(row.storyTime, 'storyTime', 300),
    importance: row.importance as number,
    description: text(row.description, 'description', 4_000),
    reason: text(row.reason, 'reason', 1_200, true),
    evidenceRefs,
  }
}

export function readImpactStoryTimelineRegenerationPromptTemplateV1(locale: LangCode = getLang()) {
  const copy = getProjectCopy(locale)
  return {
    version: IMPACT_STORY_TIMELINE_REGENERATION_PROMPT_VERSION_V1,
    system: [
      copy.text('/source_eb7203d46ec57432ad40a07e'),
      copy.text('/source_c9097abf41f204e102fb6cf7'),
      copy.text('/source_e490033cf29fe37a408fc176'),
      copy.text('/source_d0684280c406ae41d61611fd'),
    ].join('\n'),
    outputProtocol: [
      copy.text('/source_7625cdc855e341b78292ff03'),
      copy.text('/source_765739d3a3d95574cf4d2911'),
      copy.text('/source_58919d66c5fa8b4b0bd79db7'),
    ].join('\n'),
  }
}

export function readImpactStoryTimelineRegenerationPromptTemplateSnapshotV1(
  template = readImpactStoryTimelineRegenerationPromptTemplateV1(),
) {
  return {
    version: template.version,
    system: template.system,
    outputProtocol: template.outputProtocol,
  }
}

export function buildImpactStoryTimelineRegenerationMessagesV1(input: {
  locale?: LangCode
  registeredContext: string
  item: ImpactRemediationItemV1
  target: ImpactStoryTimelineTargetV1
  allowedEvidenceRefs: readonly string[]
  template?: ReturnType<typeof readImpactStoryTimelineRegenerationPromptTemplateV1>
}): ChatMessage[] {
  const locale = input.locale ?? getLang()
  const copy = getProjectCopy(locale)
  const template = input.template ?? readImpactStoryTimelineRegenerationPromptTemplateV1(locale)
  return [
    { role: 'system', content: template.system },
    {
      role: 'user',
      content: [
        copy.text('/source_c7828bcd798777f974e61d53'),
        copy.text('/source_d7b46170ad1ddd5cbdaca577', { p0: input.item.id }),
        copy.text('/source_cf038607bc91b546cae73197', { p0: input.target.id, p1: input.target.title }),
        copy.text('/source_9eb9835359241d94700d6e31', { p0: input.target.chapterId, p1: input.target.chapterTitle }),
        copy.text('/source_e7d5b3d50aa92cdc662e9e9b', { p0: input.target.order }),
        copy.text('/source_1820baf738085e5fe675f663', { p0: JSON.stringify({
          storyTime: input.target.storyTime,
          importance: input.target.importance,
          description: input.target.description,
        }) }),
        copy.text('/source_d700b7532de78d5ab83ee8f3', { p0: impactPlanReason(input.item, locale) }),
        copy.text('/source_54888a6e8b5fc98130133dc1', { p0: input.item.dependencyNodeIds.join(locale === 'zh-CN' ? '、' : ', ') || copy.text('/source_030b6e817d46a1f57ec1c1aa') }),
        '',
        copy.text('/source_0725f151bfcc6bd8c0145747'),
        input.allowedEvidenceRefs.join('\n'),
        '',
        copy.text('/source_bfe4f662a59e4ac1af51503c'),
        input.registeredContext,
        '',
        copy.text('/source_4addecd9e8b4d61711d5d1e2'),
        template.outputProtocol,
      ].join('\n'),
    },
  ]
}
