import { normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { buildBestChapterByOutlineMap } from '../chapters/selectors'
import {
  readOwnedRows,
  resolveReadScopeLike,
  type WorkspaceScopeLike,
} from '../workspace/scope'
import type { Chapter, OutlineNode } from '../types'
import type { WorkspaceScope } from '../types/world-ownership'
import type { LangCode } from '../../i18n/catalog'
import { outlineRulesGenerationTranslator } from '../../i18n/outline-rules-generation-source'

export type CharacterRevisionChangeType =
  | 'add-character'
  | 'revise-arc'
  | 'revise-ending'
  | 'remove-or-demote'

export type CharacterRevisionStrategy = 'light' | 'balanced' | 'deep'
export type CharacterRevisionSeverity = 'low' | 'medium' | 'high' | 'critical'

export interface CharacterRevisionScopeInput {
  changeType: CharacterRevisionChangeType
  characterId: number | null
  characterName: string
  changeDescription: string
  protectedThroughOrdinal: number
  transitionChapterCount: number
  strategy: CharacterRevisionStrategy
  anchorNodeIds: number[]
  extraRequirements: string
}

export interface CharacterRevisionChapterSnapshot {
  outlineNodeId: number
  chapterId: number | null
  ordinal: number
  title: string
  summary: string
  volumeTitle: string
  worldGroupId: number | null
  written: boolean
  wordCount: number
  outlineUpdatedAt: number
}

export interface CharacterRevisionSnapshot {
  projectId: number
  workspaceScope?: WorkspaceScope
  chapters: CharacterRevisionChapterSnapshot[]
  lastWrittenOrdinal: number
  lastWrittenChapterId: number | null
  writtenChapterCount: number
  plannedChapterCount: number
  hasChapterMemory: boolean
  anomalies: string[]
}

export interface CharacterRevisionAffectedChapter {
  ordinal: number
  title: string
  severity: CharacterRevisionSeverity
  reason: string
  evidenceQuotes: string[]
  recommendation: 'protect' | 'manual-review' | 'optional-draft'
}

export interface CharacterRevisionFactBoundary {
  statement: string
  sourceChapterOrdinal: number | null
  evidenceQuote: string
}

export interface CharacterRevisionConflict {
  severity: CharacterRevisionSeverity
  source: string
  title: string
  reason: string
  evidenceQuote: string
}

export interface CharacterRevisionForeshadowSuggestion {
  chapterOrdinal: number
  title: string
  suggestion: string
  writtenRegion: boolean
}

export interface CharacterRevisionPatch {
  outlineNodeId: number
  ordinal: number
  title: string
  currentTitle: string
  currentSummary: string
  proposedTitle: string
  proposedSummary: string
  reason: string
  anchorProtected: boolean
}

export interface CharacterRevisionOption {
  id: string
  intensity: CharacterRevisionStrategy
  label: string
  summary: string
  risks: string[]
  patches: CharacterRevisionPatch[]
}

export interface CharacterRevisionPlan {
  changeSummary: string
  scopeSummary: string
  affectedWrittenChapters: CharacterRevisionAffectedChapter[]
  immutableFacts: CharacterRevisionFactBoundary[]
  conflicts: CharacterRevisionConflict[]
  foreshadowSuggestions: CharacterRevisionForeshadowSuggestion[]
  mainPlotSuggestion: string
  options: CharacterRevisionOption[]
  warnings: string[]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === 'object'
    ? value as Record<string, unknown>
    : null
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function finiteInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null
}

function severity(value: unknown): CharacterRevisionSeverity {
  return ['low', 'medium', 'high', 'critical'].includes(String(value))
    ? value as CharacterRevisionSeverity
    : 'medium'
}

function strategy(value: unknown, index: number): CharacterRevisionStrategy {
  if (value === 'light' || value === 'balanced' || value === 'deep') return value
  return (['light', 'balanced', 'deep'] as const)[Math.min(index, 2)]
}

const defaultVolumeTitlesV1 = new WeakSet<CharacterRevisionChapterSnapshot>()

function findVolumeTitle(node: OutlineNode, nodesById: Map<number, OutlineNode>, onDefault?: () => void): string {
  let current: OutlineNode | undefined = node
  const visited = new Set<number>()
  while (current) {
    if (current.type === 'volume') return current.title
    if (current.parentId == null || visited.has(current.parentId)) break
    visited.add(current.parentId)
    current = nodesById.get(current.parentId)
  }
  onDefault?.()
  return '未分卷'
}

export async function buildCharacterRevisionSnapshot(scopeInput: WorkspaceScopeLike): Promise<CharacterRevisionSnapshot> {
  const scope = await resolveReadScopeLike(scopeInput)
  const projectId = typeof scopeInput === 'number' ? scopeInput : scopeInput.projectId
  const [outlineNodes, chapters] = await Promise.all([
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ])
  const walk = walkOutlineChaptersInCanonicalOrder(outlineNodes)
  const bestChapterByOutline = buildBestChapterByOutlineMap(chapters)
  const snapshots = walk.chapters.map(item => {
    const chapter = bestChapterByOutline.get(item.outlineNode.id!)
    const body = normalizeChapterText(chapter?.content || '')
    let defaultVolume = false
    const snapshot: CharacterRevisionChapterSnapshot = {
      outlineNodeId: item.outlineNode.id!,
      chapterId: chapter?.id ?? null,
      ordinal: item.ordinal,
      title: item.outlineNode.title,
      summary: item.outlineNode.summary,
      volumeTitle: findVolumeTitle(item.outlineNode, walk.nodeById, () => { defaultVolume = true }),
      worldGroupId: item.worldGroupId,
      written: body.length > 0,
      wordCount: Math.max(chapter?.wordCount ?? 0, body.length),
      outlineUpdatedAt: item.outlineNode.updatedAt,
    }
    // Presentation provenance stays outside serialized snapshots and their
    // recovery hashes. An authored volume named like the fallback stays raw.
    if (defaultVolume) defaultVolumeTitlesV1.add(snapshot)
    return snapshot
  })
  const written = snapshots.filter(chapter => chapter.written)
  const lastWritten = written.reduce<CharacterRevisionChapterSnapshot | null>(
    (latest, chapter) => !latest || chapter.ordinal > latest.ordinal ? chapter : latest,
    null,
  )
  const chaptersById = new Map(chapters.filter(chapter => chapter.id != null).map(chapter => [chapter.id!, chapter]))
  return {
    projectId,
    workspaceScope: scope,
    chapters: snapshots,
    lastWrittenOrdinal: lastWritten?.ordinal ?? 0,
    lastWrittenChapterId: lastWritten?.chapterId ?? null,
    writtenChapterCount: written.length,
    plannedChapterCount: snapshots.length,
    hasChapterMemory: written.some(item => {
      const chapter = item.chapterId == null ? null : chaptersById.get(item.chapterId)
      return !!(chapter?.summary?.trim() || chapter?.continuityHandoff)
    }),
    anomalies: walk.anomalies.map(item => item.detail),
  }
}

export function effectiveProtectedThrough(
  snapshot: CharacterRevisionSnapshot,
  requested: number,
): number {
  return Math.max(
    snapshot.lastWrittenOrdinal,
    Math.min(snapshot.plannedChapterCount, Math.max(0, Math.floor(requested))),
  )
}

export function formatCharacterRevisionScope(
  snapshot: CharacterRevisionSnapshot,
  input: CharacterRevisionScopeInput,
  locale: LangCode = 'zh-CN',
): string {
  const t = outlineRulesGenerationTranslator(locale)
  const protectedThrough = effectiveProtectedThrough(snapshot, input.protectedThroughOrdinal)
  const transitionEnd = Math.min(
    snapshot.plannedChapterCount,
    protectedThrough + Math.max(0, Math.floor(input.transitionChapterCount)),
  )
  const anchors = new Set(input.anchorNodeIds)
  const lines = [
    t('scopeHeader'),
    t('scopeChangeType', { value: input.changeType }),
    t('scopeCharacter', { value: input.characterName || t('unspecified') }),
    t('scopeDescription', { value: input.changeDescription.trim() }),
    t('scopeStrategy', { value: input.strategy }),
    t('scopeProtected', { end: String(protectedThrough || 0) }),
    t('scopeTransition', { start: String(protectedThrough + 1), end: String(transitionEnd) }),
    t('scopeFuture', { start: String(transitionEnd + 1), end: String(snapshot.plannedChapterCount) }),
    t('scopeProgress', { written: String(snapshot.writtenChapterCount), planned: String(snapshot.plannedChapterCount) }),
    t('scopeMemory', { value: t(snapshot.hasChapterMemory ? 'memoryPresent' : 'memoryMissing') }),
  ]
  if (input.extraRequirements.trim()) lines.push(t('scopeExtra', { value: input.extraRequirements.trim() }))
  lines.push(t('scopeNodes'))
  for (const chapter of snapshot.chapters) {
    const region = chapter.ordinal <= protectedThrough
      ? t('regionProtected')
      : chapter.ordinal <= transitionEnd ? t('regionTransition') : t('regionFuture')
    const flags = [
      region,
      t(chapter.written ? 'flagWritten' : 'flagUnwritten'),
      anchors.has(chapter.outlineNodeId) ? t('flagAnchor') : '',
    ].filter(Boolean).join(t('flagSeparator'))
    lines.push(
      t('scopeChapter', { ordinal: String(chapter.ordinal), id: String(chapter.outlineNodeId),
        volume: locale !== 'zh-CN' && defaultVolumeTitlesV1.has(chapter) ? t('notInVolume') : chapter.volumeTitle, title: chapter.title, flags,
        summary: chapter.summary ? t('scopeSummary', { value: chapter.summary }) : '' }),
    )
  }
  if (snapshot.anomalies.length) {
    lines.push(t('scopeAnomalies', { value: snapshot.anomalies.join(t('listSeparator')) }))
  }
  return lines.join('\n')
}

function parseAffected(value: unknown): CharacterRevisionAffectedChapter[] {
  return array(value).flatMap(item => {
    const row = asRecord(item)
    const ordinal = finiteInteger(row?.ordinal)
    if (!row || ordinal == null || ordinal < 1) return []
    return [{
      ordinal,
      title: text(row.title) || `第${ordinal}章`,
      severity: severity(row.severity),
      reason: text(row.reason),
      evidenceQuotes: array(row.evidenceQuotes).map(text).filter(Boolean),
      recommendation: row.recommendation === 'protect'
        || row.recommendation === 'optional-draft'
        ? row.recommendation
        : 'manual-review',
    }]
  })
}

function parseFacts(value: unknown): CharacterRevisionFactBoundary[] {
  return array(value).flatMap(item => {
    const row = asRecord(item)
    if (!row || !text(row.statement)) return []
    const ordinal = finiteInteger(row.sourceChapterOrdinal)
    return [{
      statement: text(row.statement),
      sourceChapterOrdinal: ordinal != null && ordinal > 0 ? ordinal : null,
      evidenceQuote: text(row.evidenceQuote),
    }]
  })
}

function parseConflicts(value: unknown): CharacterRevisionConflict[] {
  return array(value).flatMap(item => {
    const row = asRecord(item)
    if (!row || !text(row.reason)) return []
    return [{
      severity: severity(row.severity),
      source: text(row.source) || '未标注来源',
      title: text(row.title) || '未命名冲突',
      reason: text(row.reason),
      evidenceQuote: text(row.evidenceQuote),
    }]
  })
}

function parseForeshadows(value: unknown, protectedThrough: number): CharacterRevisionForeshadowSuggestion[] {
  return array(value).flatMap(item => {
    const row = asRecord(item)
    const ordinal = finiteInteger(row?.chapterOrdinal)
    if (!row || ordinal == null || ordinal < 1 || !text(row.suggestion)) return []
    return [{
      chapterOrdinal: ordinal,
      title: text(row.title) || `第${ordinal}章`,
      suggestion: text(row.suggestion),
      writtenRegion: ordinal <= protectedThrough,
    }]
  })
}

function parsePatches(
  value: unknown,
  snapshot: CharacterRevisionSnapshot,
  protectedThrough: number,
  anchorIds: Set<number>,
  warnings: string[],
): CharacterRevisionPatch[] {
  const chaptersByNode = new Map(snapshot.chapters.map(chapter => [chapter.outlineNodeId, chapter]))
  const seen = new Set<number>()
  return array(value).flatMap(item => {
    const row = asRecord(item)
    const nodeId = finiteInteger(row?.outlineNodeId)
    const chapter = nodeId == null ? null : chaptersByNode.get(nodeId)
    if (!row || nodeId == null || !chapter) {
      warnings.push(`已拒绝未知大纲节点 patch：${nodeId ?? '?'}`)
      return []
    }
    if (seen.has(nodeId)) {
      warnings.push(`已拒绝重复大纲节点 patch：#${nodeId}`)
      return []
    }
    if (chapter.written || chapter.ordinal <= protectedThrough) {
      warnings.push(`已拒绝第 ${chapter.ordinal} 章 patch：属于已写保护区`)
      return []
    }
    const proposedTitle = text(row.proposedTitle) || chapter.title
    const proposedSummary = text(row.proposedSummary) || chapter.summary
    const anchorProtected = anchorIds.has(nodeId)
    if (anchorProtected && proposedTitle !== chapter.title) {
      warnings.push(`已拒绝锚点「${chapter.title}」改名：锚点标题必须保留`)
      return []
    }
    if (proposedTitle === chapter.title && proposedSummary === chapter.summary) return []
    seen.add(nodeId)
    return [{
      outlineNodeId: nodeId,
      ordinal: chapter.ordinal,
      title: chapter.title,
      currentTitle: chapter.title,
      currentSummary: chapter.summary,
      proposedTitle,
      proposedSummary,
      reason: text(row.reason),
      anchorProtected,
    }]
  })
}

/**
 * 把 AI JSON 收紧为可预览计划。未知 ID、已写章、保护区与锚点改名在解析边界直接拒绝，
 * 但会保留 warning 告诉作者发生了什么。
 */
export function parseCharacterRevisionOutput(
  raw: string,
  snapshot: CharacterRevisionSnapshot,
  input: CharacterRevisionScopeInput,
): CharacterRevisionPlan | null {
  const match = raw.match(/```(?:json)?\s*\n?([\s\S]*?)```/)
  const source = match?.[1]?.trim() || raw.trim()
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    return null
  }
  const root = asRecord(parsed)
  if (!root) return null
  const protectedThrough = effectiveProtectedThrough(snapshot, input.protectedThroughOrdinal)
  const anchorIds = new Set(input.anchorNodeIds)
  const warnings = array(root.warnings).map(text).filter(Boolean)
  const options = array(root.options).flatMap((item, index) => {
    const row = asRecord(item)
    if (!row) return []
    const intensity = strategy(row.intensity, index)
    return [{
      id: text(row.id) || intensity,
      intensity,
      label: text(row.label) || ({ light: '轻量融入', balanced: '中度改线', deep: '深度重构' }[intensity]),
      summary: text(row.summary),
      risks: array(row.risks).map(text).filter(Boolean),
      patches: parsePatches(row.patches, snapshot, protectedThrough, anchorIds, warnings),
    }]
  }).slice(0, 3)
  if (options.length < 3) warnings.push(`AI 只返回 ${options.length} 档方案；应返回轻量、中度、深度三档`)
  if (!snapshot.hasChapterMemory) {
    warnings.push('缺少可用章节记忆：本次只能做大纲级重规划，正文影响结论需人工复核')
  }
  return {
    changeSummary: text(root.changeSummary),
    scopeSummary: text(root.scopeSummary),
    affectedWrittenChapters: parseAffected(root.affectedWrittenChapters),
    immutableFacts: parseFacts(root.immutableFacts),
    conflicts: parseConflicts(root.conflicts),
    foreshadowSuggestions: parseForeshadows(root.foreshadowSuggestions, protectedThrough),
    mainPlotSuggestion: text(root.mainPlotSuggestion),
    options,
    warnings: [...new Set(warnings)],
  }
}
