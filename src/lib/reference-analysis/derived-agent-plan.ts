import { getLang, type LangCode } from '../../i18n'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { referenceSelectionContextV1, referenceCompressionInstruction, type ReferenceRequestSelectionV1 } from './adaptive-requests'
import type { ChatMessage } from '../types'
import type {
  ReferenceDerivedBaselineV1,
  ReferenceDerivedModeV1,
} from './derived-agent-baseline'

export interface ReferenceDerivedPromptTemplateV1 {
  version: 'reference-derived-v1'
  mode: ReferenceDerivedModeV1
  system: string
  task: string
  outputContract: string
}

export type ReferenceDerivedResultV1 =
  | { mode: 'summary'; value: Record<string, string>; resultJson: string }
  | {
      mode: 'characters'
      value: Array<{ name: string; role: string; summary: string; analysis: string }>
      resultJson: string
    }

export const REFERENCE_CROSS_RANGE_TASK_V1 = '形成比输入更紧凑的跨范围综合：连接前后身份、时序因果、别称和跨章线索，保留反证、竞争解释、未确定身份及适用条件。合并重复论述，不能因压缩省掉独立角色或改变立场。原分批分析另行完整保留，当前不要重抄。没有证据的关系标明未确定，不编造原文引句。二手分析中的首次、尚未、并非等限定词要保持原有逻辑，不能反向改写为额外知情途径或已完成状态。将解释与材料明示区分，不补设人物动机或关系目标。'

function crossRangeTask(locale: LangCode): string {
  return locale === 'zh-CN' ? REFERENCE_CROSS_RANGE_TASK_V1 : readPreparedProjectCopy(locale).text('/source_7fa3ab4bc02d7cc6b0221f9d')
}

export function readReferenceDerivedPromptTemplateV1(
  mode: ReferenceDerivedModeV1,
  locale: LangCode = getLang(),
): ReferenceDerivedPromptTemplateV1 {
  const copy = readPreparedProjectCopy(locale)
  const summary = mode === 'summary'
  return Object.freeze({
    version: 'reference-derived-v1',
    mode,
    system: summary ? copy.text('/source_34840a58cbf09b0308b37e91') : copy.text('/source_69ea1715d2cc352e05e3da8b'),
    task: summary ? copy.text('/source_7e9a84518876c8e0c0a3459d') : copy.text('/source_cb1857eba35580d923b31eb4'),
    outputContract: summary ? copy.text('/source_2050b798bb7a47d5d2d713b3') : copy.text('/source_3f28863de42312e6c7d22710'),
  })
}

export function readReferenceDerivedPromptTemplateSnapshotV1(
  mode: ReferenceDerivedModeV1,
  prepared?: ReferenceDerivedPromptTemplateV1,
  locale: LangCode = getLang(),
) {
  const template = prepared ?? readReferenceDerivedPromptTemplateV1(mode, locale)
  return {
    version: template.version,
    mode,
    system: template.system,
    task: template.task,
    outputContract: template.outputContract,
    adaptivePolicy: { version: 'reference-service-capacity-v1', crossRangeTask: crossRangeTask(locale),
      compressionInstruction: referenceCompressionInstruction(locale) },
  }
}

export function buildReferenceDerivedMessagesV1(input: {
  locale?: LangCode
  mode: ReferenceDerivedModeV1
  registeredContext: string
  summaryKeys?: readonly string[]
  template?: ReferenceDerivedPromptTemplateV1
}): ChatMessage[] {
  const locale = input.locale ?? getLang()
  const copy = readPreparedProjectCopy(locale)
  const template = input.template ?? readReferenceDerivedPromptTemplateV1(input.mode, locale)
  if (template.mode !== input.mode) throw new SfProjectCopyError("/source_3ade8a5eb65c4f97da688848", '参考派生 Agent Prompt 模式不匹配。')
  return [
    { role: 'system', content: copy.text('/source_14e6668c9db3561feeb7253b', { p0: template.system, p1: template.outputContract }) },
    {
      role: 'user',
      content: [
        input.registeredContext,
        '',
        copy.text('/source_4e9c1ea6d81faa4dbe8f910c'),
        template.task,
        ...(input.mode === 'summary' && input.summaryKeys ? [copy.text('/source_4670d9c94acb8f9413400c10', { p0: JSON.stringify(input.summaryKeys) })] : []),
        '',
        copy.text('/source_1a67f6d4a7f2a26b66d40de6'),
      ].join('\n'),
    },
  ]
}

function exactKeys(row: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(row)
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw ((sfErrorP05) => new SfProjectCopyError("/source_61649310da05691abd366e69", `${sfErrorP05}键名或顺序不符合严格协议。`, {p0: sfErrorP05}))(sfCopyParameter(label))
  }
}

function parsePureObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}') || trimmed.includes('```')) {
    throw new SfProjectCopyError("/source_66208d767d5247ec7ae12b80", '参考派生 Agent 只接受纯 JSON 对象。')
  }
  let parsed: unknown
  try { parsed = JSON.parse(trimmed) } catch { throw new SfProjectCopyError("/source_dd86a81bbf445b803aeb7bbd", '参考派生 Agent JSON 无法解析。') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_55c47ea7a65d144706b327ed", '参考派生 Agent 根输出必须是对象。')
  }
  return parsed as Record<string, unknown>
}

function cleanText(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string') throw ((sfErrorP04) => new SfProjectCopyError("/source_06d2f8388941240cf465fde9", `${sfErrorP04}必须是字符串。`, {p0: sfErrorP04}))(sfCopyParameter(label))
  const text = value.trim()
  if (!text) throw ((sfErrorP03) => new SfProjectCopyError("/source_6ae97cc7b60a4624bea4042a", `${sfErrorP03}为空。`, {p0: sfErrorP03}))(sfCopyParameter(label))
  return text
}

export function parseReferenceDerivedResultStrictV1(
  mode: ReferenceDerivedModeV1,
  raw: string,
  baseline: ReferenceDerivedBaselineV1,
): ReferenceDerivedResultV1 {
  if (baseline.mode !== mode || baseline.input.kind !== mode) {
    throw new SfProjectCopyError("/source_6b585a56966f257df50d7d58", '参考派生 Agent 输出与冻结基线模式不匹配。')
  }
  const root = parsePureObject(raw)
  if (mode === 'summary' && baseline.input.kind === 'summary') {
    const keys = baseline.input.dimensions.map(dimension => dimension.dimension)
    exactKeys(root, keys, new SfProjectCopyText("/source_951cbf5f8fecb1f6fc78f4d6",'参考总结'))
    const value: Record<string, string> = {}
    for (const key of keys) value[key] = cleanText(root[key], ((sfDetailP0)=>new SfProjectCopyText("/source_259c4bc209b4eb02ebbeae06",`参考总结.${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(key)))
    return { mode, value, resultJson: JSON.stringify(value) }
  }
  if (mode === 'characters' && baseline.input.kind === 'characters') {
    exactKeys(root, ['characters'], new SfProjectCopyText("/source_7801fe35a6f06dda800d9b4f",'参考角色聚合'))
    if (!Array.isArray(root.characters)) {
      throw new SfProjectCopyError("/source_15ea10173176bc4b3425bef8", '参考角色聚合必须返回角色卡数组；没有可确认人物时返回空数组，不编造角色。')
    }
    const seen = new Set<string>()
    const value = root.characters.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_69247e13472881d78209c63a", `参考角色聚合第 ${sfErrorP02} 项不是对象。`, {p0: sfErrorP02}))(`${(index + 1)}`)
      }
      const row = item as Record<string, unknown>
      exactKeys(row, ['name', 'role', 'summary', 'analysis'], ((sfDetailP02)=>new SfProjectCopyText("/source_25f5589fe5489beb5f458ae0",`参考角色聚合第 ${sfDetailP02} 项`,{p0:sfDetailP02}))(sfCopyParameter(index + 1)))
      const name = cleanText(row.name, ((sfDetailP03)=>new SfProjectCopyText("/source_809b48e444fccb892e9aebe9",`角色 ${sfDetailP03}.name`,{p0:sfDetailP03}))(sfCopyParameter(index + 1)))
      const dedupKey = name.replace(/[\s·・\-—_]+/g, '').toLocaleLowerCase()
      if (seen.has(dedupKey)) throw ((sfErrorP0) => new SfProjectCopyError("/source_428927fac4ece99dc7ef6fa4", `参考角色聚合包含重复角色“${sfErrorP0}”。`, {p0: sfErrorP0}))(`${(name)}`)
      seen.add(dedupKey)
      return {
        name,
        role: cleanText(row.role, ((sfDetailP04)=>new SfProjectCopyText("/source_047e9d3dcbf3dd0e89cdaa8c",`角色 ${sfDetailP04}.role`,{p0:sfDetailP04}))(sfCopyParameter(index + 1))),
        summary: cleanText(row.summary, ((sfDetailP05)=>new SfProjectCopyText("/source_e5ab2887a26668ad434618c1",`角色 ${sfDetailP05}.summary`,{p0:sfDetailP05}))(sfCopyParameter(index + 1))),
        analysis: cleanText(row.analysis, ((sfDetailP06)=>new SfProjectCopyText("/source_97a8fde995e9136844477d06",`角色 ${sfDetailP06}.analysis`,{p0:sfDetailP06}))(sfCopyParameter(index + 1))),
      }
    })
    return { mode, value, resultJson: JSON.stringify(value) }
  }
  throw new SfProjectCopyError("/source_99e2045c5218d530efe5c953", '参考派生 Agent 模式不受支持。')
}

/** One built-in cross-range prompt used by production, previews and capacity evaluations. */
export function buildReferenceCrossRangeMessagesV1(selection: ReferenceRequestSelectionV1, keys: readonly string[], locale: LangCode = getLang()): ChatMessage[] {
  const copy = readPreparedProjectCopy(locale)
  return buildReferenceDerivedMessagesV1({ mode: 'summary', summaryKeys: keys, locale,
    registeredContext: copy.text('/source_7624a3c82334c39b0337ac01', { p0: referenceSelectionContextV1(selection, locale), p1: keys.join(locale === 'zh-CN' ? '、' : ', ') }),
    template: { ...readReferenceDerivedPromptTemplateV1('summary', locale), task: crossRangeTask(locale) },
  })
}
