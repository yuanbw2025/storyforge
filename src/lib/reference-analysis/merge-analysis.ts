import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { referenceDimensionLabel } from '../../i18n/reference-dimensions'
/**
 * Phase 28.1 — 分析结果去重、合并与结构化
 *
 * - 维度合并：每个维度聚合所有 chunk 的分析，按 chunk 顺序排列并保留每条来源证据
 * - 角色合并：由 AI 完成（见 reference-derived-durable / parseCharacterMergeOutput）。
 *   原 Phase 28.1 用正则从分析文本抠人名 + 句子切分，准确率低、同一角色会重复，
 *   现按"文本提取一律用 AI 不用正则"原则改为 AI 聚合。
 */

import type { ReferenceChunkAnalysis, AnalysisDimension } from '../types/reference'
import { ANALYSIS_DIMENSIONS, DIMENSION_LABELS } from '../types/reference'

/** AI 聚合后的角色卡（去重合并好的，同一人的不同称呼/不同块归为一个） */
export interface AIMergedCharacter {
  name: string
  role?: string       // 主角 / 反派 / 配角 等（AI 判断）
  summary: string     // 一句话定位
  analysis: string    // 合并后的人物塑造手法分析
}

/** 单条合并后的分析条目 */
export interface MergedAnalysisItem {
  /** 分析文本 */
  text: string
  /** 来源 chunk 标注（如"块 1 · 第 1-3 章"） */
  sourceLabel: string
  /** chunk 序号 */
  chunkIndex: number
}

/** 某个维度的合并结果 */
export interface MergedDimension {
  dimension: AnalysisDimension
  label: string
  items: MergedAnalysisItem[]
  /** 该维度的精炼摘要（可选，28.3 AI 总结后填入） */
  summary?: string
}

/** 角色合并卡片 */
export interface MergedCharacterCard {
  /** 角色名 */
  name: string
  /** 所有出处的合并分析 */
  analyses: MergedAnalysisItem[]
}

/** 全书合并结果 */
export interface MergedAnalysisResult {
  /** 按维度合并的分析 */
  dimensions: MergedDimension[]
  /** 角色合并卡片（从 characterCraft 中提取） */
  characters: MergedCharacterCard[]
  /** 总块数 */
  totalChunks: number
}

/**
 * 核心：合并分析结果
 */
export function mergeAnalysisResults(
  chunks: ReferenceChunkAnalysis[],
  isHistorical: boolean,
  locale?: LangCode,
): MergedAnalysisResult {
  const sorted = [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex)
  const totalChunks = sorted.length

  // 根据是否历史资料过滤维度
  const histDims = new Set<AnalysisDimension>([
    'historicalContext', 'socialInstitutions', 'dailyLife', 'materialCulture', 'languageCustoms',
  ])
  const visibleDimensions = ANALYSIS_DIMENSIONS.filter(dim => {
    if (isHistorical) return true // 历史资料展示所有维度
    return !histDims.has(dim) // 普通小说不展示历史维度
  })

  const dimensions: MergedDimension[] = []

  for (const dim of visibleDimensions) {
    const items: MergedAnalysisItem[] = []

    for (const chunk of sorted) {
      const raw = chunk[dim]
      if (!raw || typeof raw !== 'string') continue
      const text = raw.trim()
      if (!text || text === '本块未涉及') continue

      // Repeated observations at different source locations remain evidence;
      // a common opening must not hide a later qualification or counterexample.
      items.push({
        text,
        sourceLabel: chunk.label
          ? ((p0, p1) => formatProjectCopyText(locale, '/source_17658487a8048e9e22c0b94d', `块 ${p0} · ${p1}`, { p0, p1 }))(`${(chunk.chunkIndex + 1)}`, `${(chunk.label)}`)
          : ((p0) => formatProjectCopyText(locale, '/source_6fb0b768c3ca4e8e8b63ccc4', `块 ${p0}`, { p0 }))(`${(chunk.chunkIndex + 1)}`),
        chunkIndex: chunk.chunkIndex,
      })
    }

    dimensions.push({
      dimension: dim,
      label: locale ? referenceDimensionLabel(locale, dim) : DIMENSION_LABELS[dim],
      items,
    })
  }

  // 角色合并由 AI 完成（见 reference-derived-durable / parseCharacterMergeOutput），
  // 此处不再用正则从分析文本抠人名。characters 留空，由组件触发 AI 聚合后从
  // reference.mergedCharacters 读取展示。
  const characters: MergedCharacterCard[] = []

  return { dimensions, characters, totalChunks }
}

/** 收集所有分块的 characterCraft（人物塑造）分析文本，供 AI 角色聚合使用 */
export function collectCharacterCraftTexts(chunks: ReferenceChunkAnalysis[]): string[] {
  return [...chunks]
    .sort((a, b) => a.chunkIndex - b.chunkIndex)
    .map(c => {
      const text = c.characterCraft
      if (!text || typeof text !== 'string' || text.trim() === '' || text.trim() === '本块未涉及') return ''
      const label = c.label ? `块 ${c.chunkIndex + 1} · ${c.label}` : `块 ${c.chunkIndex + 1}`
      return `【${label}】\n${text.trim()}`
    })
    .filter(Boolean)
}

/** 解析 AI 角色聚合输出为 AIMergedCharacter[] */
export function parseCharacterMergeOutput(raw: string): AIMergedCharacter[] {
  let jsonText = raw.trim()
  // 去除可能的 markdown 围栏
  const fenceMatch = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fenceMatch) jsonText = fenceMatch[1].trim()
  // 截取首个 { 到末个 }
  const start = jsonText.indexOf('{')
  const end = jsonText.lastIndexOf('}')
  if (start >= 0 && end > start) jsonText = jsonText.slice(start, end + 1)

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    return []
  }

  const arr = (parsed as { characters?: unknown })?.characters
  if (!Array.isArray(arr)) return []

  const result: AIMergedCharacter[] = []
  const seen = new Set<string>()
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const name = typeof obj.name === 'string' ? obj.name.trim() : ''
    if (!name) continue
    // 归一化去重（防止 AI 偶发重复）
    const key = name.replace(/[\s·・\-—_]+/g, '')
    if (seen.has(key)) continue
    seen.add(key)
    result.push({
      name,
      role: typeof obj.role === 'string' ? obj.role.trim() : undefined,
      summary: typeof obj.summary === 'string' ? obj.summary.trim() : '',
      analysis: typeof obj.analysis === 'string' ? obj.analysis.trim() : '',
    })
  }
  return result
}
