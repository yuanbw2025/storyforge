import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { normalizeChapterText, CHAPTER_TEXT_NORMALIZATION_VERSION } from '../ai/chapter-memory/text-normalization'
import type { Chapter, OutlineNode } from '../types'
import type { NarrativeSummaryNode } from '../types/narrative-summary'

export function capSummaryText(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length <= max ? clean : `${clean.slice(0, max)}…`
}
export function rollupSummaryLines(lines: string[], max = 1200): string {
  const out: string[] = []; let used = 0
  for (const line of lines) {
    const clean = line.trim()
    if (!clean) continue
    if (used + clean.length > max) { const left = Math.max(0, max-used); if (left > 20) out.push(`${clean.slice(0, left)}…`); break }
    out.push(clean); used += clean.length
  }
  return out.join('\n')
}
export interface SummaryRowPresentationV1 {
  title: string
  fallbackChapterId?: string
  kind: 'original' | 'excerpt' | 'opaque-original'
  summary: string
  outline: string
  excerpt: string
}
/** The caller has already verified node/source freshness. Only an exact match
 * to the registered deterministic fallback is reconstructed. Other cache text
 * remains original; no scanning or replacing inside authored summary text. */
export function captureSummaryRowV1(node: NarrativeSummaryNode, chapter: Chapter, outline: OutlineNode | null): SummaryRowPresentationV1 {
  const verified = Boolean(chapter.summary?.trim() && chapter.summarySourceTextHash === node.sourceHash && chapter.summaryTextNormalizationVersion === CHAPTER_TEXT_NORMALIZATION_VERSION)
  const excerpt = capSummaryText(normalizeChapterText(chapter.content || '')), plan = outline?.summary?.trim() || ''
  const body = translateRegisteredContextSource('summaryBodyExcerpt', { text: excerpt }), fallback = plan ? translateRegisteredContextSource('summaryWithOutline', { outline: plan, excerpt: body }) : body
  const kind = verified && node.summary === chapter.summary!.trim() ? 'original' : !verified && node.generatedBy === 'system-rollup' && node.summary === fallback ? 'excerpt' : 'opaque-original'
  const id = String(chapter.id)
  return { title: node.title, fallbackChapterId: !outline?.title && !chapter.title && node.title === translateRegisteredContextSource('narrativeChapterId', { id }) ? id : undefined, kind, summary: node.summary, outline: plan, excerpt }
}
export function formatSummaryRowV1(row: SummaryRowPresentationV1, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  const excerpt = t('summaryBodyExcerpt', { text: row.excerpt })
  const summary = row.kind === 'excerpt' ? row.outline ? t('summaryWithOutline', { outline: row.outline, excerpt }) : excerpt : row.kind === 'opaque-original' ? t('summaryOriginalDerived', { summary: row.summary }) : row.summary
  return t('summaryRow', { title: row.fallbackChapterId ? t('narrativeChapterId', { id: row.fallbackChapterId }) : row.title, summary })
}
export interface NarrativeSummaryPresentationV1 {
  prior: SummaryRowPresentationV1[]
  volumeTitle?: string
  volume: SummaryRowPresentationV1[]
  recent: SummaryRowPresentationV1[]
}
export function formatNarrativeSummaryContextV1(p: NarrativeSummaryPresentationV1, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  const lines = [t('summaryHeading')]
  if (p.prior.length) lines.push(`${t('summaryBookHeading')}\n${rollupSummaryLines(p.prior.map(row => formatSummaryRowV1(row, t)), 1800)}`)
  if (p.volumeTitle !== undefined && p.volume.length) lines.push(`${t('summaryVolumeHeading', { title: p.volumeTitle })}\n${rollupSummaryLines(p.volume.map(row => formatSummaryRowV1(row, t)), 1200)}`)
  if (p.recent.length) lines.push(t('summaryRecentHeading'), ...p.recent.map(row => formatSummaryRowV1(row, t)))
  return lines.length > 1 ? lines.join('\n') : ''
}
