import type { LangCode } from '../../i18n/catalog'
import { SUPPORTED_LOCALES } from '../../i18n/catalog'
import { shortNovelTranslatorV1 } from '../../i18n/short-novel'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import type { OutlineNode, Work } from '../types'
import type { ShortNovelManuscriptSnapshotV1 } from './service'

/** Only an untouched bootstrap node is an owned default. Edited nodes and
 * frozen releases remain author content, including titles matching a default. */
export function shortNovelDefaultTitleV1(locale: LangCode, work: Pick<Work, 'createdAt'>, node: OutlineNode, ordinal: number, hasContent: boolean): string {
  if (hasContent || node.summary.trim() || node.createdAt !== work.createdAt || node.updatedAt !== node.createdAt) return node.title
  if (node.type !== 'chapter' && node.type !== 'volume') return node.title
  const key = node.type === 'chapter' ? 'service_createSkeletonIfMissing_54de93' : 'service_createSkeletonIfMissing_06fb8a'
  const params = node.type === 'chapter' ? { p0: String(ordinal) } : undefined
  if (!SUPPORTED_LOCALES.some(code => shortNovelTranslatorV1(code)(key, params) === node.title)) return node.title
  return shortNovelTranslatorV1(locale)(key, params)
}
export function shortNovelChapterTitleV1(locale: LangCode, snapshot: ShortNovelManuscriptSnapshotV1, order: number): string {
  const chapter = snapshot.chapters[order]
  const node = walkOutlineChaptersInCanonicalOrder(snapshot.outlineNodes).chapters[order]?.outlineNode
  return node && chapter ? shortNovelDefaultTitleV1(locale, snapshot.work, node, order + 1, chapter.wordCount > 0 || Boolean(chapter.summary.trim())) : chapter?.title ?? ''
}

/** Initial, unsaved form defaults only. Callers stop projecting after the first
 * author edit or a persisted-draft restore; no database record is changed. */
export function shortNovelInitialDraftTextV1(locale: LangCode, stage: string, text: string, snapshot: ShortNovelManuscriptSnapshotV1 | null, owned: boolean): string {
  if (!owned || !snapshot) return text
  try {
    const value: unknown = JSON.parse(text)
    if (stage === 'brief' && value && typeof value === 'object' && !Array.isArray(value)) {
      return JSON.stringify({ ...value, audience: shortNovelTranslatorV1(locale)('defaultAudience') }, null, 2)
    }
    if (stage === 'plan' && Array.isArray(value)) return JSON.stringify(value.map((card: Record<string, unknown>, index) => {
      const source = snapshot.chapters[index]
      return source && card.title === source.title ? { ...card, title: shortNovelChapterTitleV1(locale, snapshot, index) } : card
    }), null, 2)
  } catch { /* An authored/invalid draft is returned unchanged for format recovery. */ }
  return text
}
