import { DETAILED_SCENE_TASK_LABEL_KEYS, translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { DETAILED_SCENE_TASK_FIELDS, type DetailedOutline, type DetailedScene } from '../types/detailed-outline'
import type { OutlineNode } from '../types/outline'
import type { ChapterContinuityHandoff, ChapterPlanReconciliation } from '../types'
import { formatHandoff } from '../ai/chapter-memory/handoff-format'

const ANALYSIS_TYPE_KEYS = {
  volume: 'analysisVolumeType', arc: 'analysisArcType', storyBlock: 'analysisBlockType', chapter: 'analysisChapterType',
} as const

export function formatOutlineAnalysisContext(nodes: Pick<OutlineNode, 'type' | 'title' | 'summary'>[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return nodes.map(node => t('analysisOutlineRow', {
    type: ANALYSIS_TYPE_KEYS[node.type] ? t(ANALYSIS_TYPE_KEYS[node.type]) : node.type,
    title: node.title, summary: node.summary ? t('analysisSummarySuffix', { text: node.summary }) : '',
  })).join('\n')
}

export function formatWrittenAnalysisExcerpt(title: string, text: string, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return `${t('analysisExcerptHeading', { title })}\n${text}`
}

/** Already selected by the original reader. This DTO grants no freshness or
 * author-adoption authority to the original stored reconciliation. */
export interface WrittenProgressPresentationV1 {
  ordinal: string
  title: string
  count: string
  memorySummary?: string
  originalOutline?: string
  handoff?: ChapterContinuityHandoff
  reconciliation?: ChapterPlanReconciliation
  excerpt?: string
}

export function formatWrittenProgressEntry(p: WrittenProgressPresentationV1, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  const lines = [t('progressChapter', { ordinal: p.ordinal, title: p.title, count: p.count })]
  if (p.memorySummary) lines.push(t('progressSummary', { text: p.memorySummary }))
  else if (p.originalOutline) lines.push(t('progressOutline', { text: p.originalOutline }))
  if (p.handoff) {
    const handoffLines = formatHandoff(p.handoff, t).slice(0, 8)
    if (handoffLines.length) lines.push(t('progressHandoff', { text: handoffLines.join(t('continuityListSeparator')) }))
  }
  const reconciliation = p.reconciliation
  if (reconciliation?.confirmedActualProgress?.trim()) lines.push(t('progressConfirmed', { text: reconciliation.confirmedActualProgress.trim() }))
  else if (reconciliation) {
    const deltas = [
      ...reconciliation.deviations.map(item => t('progressDeviation', { text: item.text })),
      ...reconciliation.newConstraints.map(item => t('progressConstraint', { text: item.text })),
      ...reconciliation.nextChapterImpacts.map(item => t('progressNextImpact', { text: item.text })),
    ].slice(0, 6)
    if (deltas.length) lines.push(t('progressReconciliation', { text: deltas.join(t('continuityListSeparator')) }))
  }
  if (p.excerpt) lines.push(t('progressExcerpt', { text: p.excerpt }))
  return `- ${lines.join('\n  ')}`
}

export function formatWrittenProgressContext(title: string, lines: string[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return [t('progressHeading', { title }), t('progressBoundary'), ...lines].join('\n')
}

export function formatChapterOutlineContext(node: Pick<OutlineNode, 'title' | 'summary'>, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return `${t('chapterOutlineHeading')}\n${node.title}${node.summary ? `\n${node.summary}` : ''}`
}

export function formatAdjacentOutlineContext(previous: Pick<OutlineNode, 'title' | 'summary'> | undefined, next: Pick<OutlineNode, 'title' | 'summary'> | undefined, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!previous && !next) return ''
  return [t('adjacentOutlineHeading'),
    previous ? t('adjacentPrevious', { title: previous.title, summary: previous.summary || t('outlineSummaryMissing') }) : '',
    next ? t('adjacentNext', { title: next.title, summary: next.summary || t('outlineSummaryMissing') }) : '',
  ].filter(Boolean).join('\n')
}

export function formatVolumeOutlinesContext(volumes: readonly Pick<OutlineNode, 'title' | 'summary'>[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!volumes.length) return ''
  return [t('volumeOutlineHeading'), ...volumes.map((volume, index) => t('volumeOutlineRow', {
    index: String(index + 1), title: volume.title, summary: volume.summary || t('volumeOutlineMissing'),
  }))].join('\n')
}

/** Receives already normalized scenes; field selection/order and original data
 * remain identical to the registered reader. No parsing or writes occur here. */
export function formatDetailedOutlineContext(detail: DetailedOutline, scenes: readonly DetailedScene[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!scenes.length) return ''
  const parts = [t('detailHeading')]
  if (detail.openingHook) parts.push(t('detailOpening', { text: detail.openingHook }))
  scenes.forEach((scene, index) => {
    const bits = [scene.summary, scene.conflict ? t('detailConflict', { text: scene.conflict }) : '', scene.location ? t('detailLocation', { text: scene.location }) : ''].filter(Boolean).join(' / ')
    parts.push(t('detailSceneRow', { index: String(index + 1), title: scene.title || '', text: bits }))
    for (const { key, label } of DETAILED_SCENE_TASK_FIELDS) {
      const text = scene[key], labelKey = DETAILED_SCENE_TASK_LABEL_KEYS[key]
      if (typeof text === 'string' && text.trim()) parts.push(t('detailTaskRow', { label: labelKey ? t(labelKey) : label, text }))
    }
    if (typeof scene.notes === 'string' && scene.notes.trim()) parts.push(t('detailAuthorNotes', { text: scene.notes }))
  })
  if (detail.prohibitions?.length) parts.push(t('detailProhibitions', { text: detail.prohibitions.join(t('continuityListSeparator')) }))
  if (detail.endingCliffhanger) parts.push(t('detailEnding', { text: detail.endingCliffhanger }))
  return parts.join('\n')
}
