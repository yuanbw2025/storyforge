import type { LangCode } from '../../i18n/catalog'
import type { OutlineNode, Work } from '../types'
import type { ShortNovelManuscriptSnapshotV1 } from './service'

/** Compatibility for existing readers: creation initializes defaults once;
 * saved outline titles remain original content in every display language. */
export function shortNovelDefaultTitleV1(_locale: LangCode, _work: Pick<Work, 'createdAt'>, node: OutlineNode, _ordinal: number, _hasContent: boolean): string {
  return node.title
}
export function shortNovelChapterTitleV1(_locale: LangCode, snapshot: ShortNovelManuscriptSnapshotV1, order: number): string {
  return snapshot.chapters[order]?.title ?? ''
}
