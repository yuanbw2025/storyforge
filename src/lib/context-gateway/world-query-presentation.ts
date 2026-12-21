import type { LangCode } from '../../i18n/catalog'
import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { WorldQueryItemV1 } from '../types/world-query'

type QueryLabel = string | ProjectCopyFragment
type Title = Pick<WorldQueryItemV1, 'title'>

// Only authorized search hits and their directory descriptors have a view.
// Nothing here is serialized, included in a search, or added to a grant.
// Never retain the full text behind a clipped metadata summary.
const views = new WeakMap<Title, { title: QueryLabel; summary: QueryLabel }>()

export function rememberWorldQueryPresentationV1(item: WorldQueryItemV1, title: QueryLabel, summary: QueryLabel): void {
  if (String(title) !== item.title) return
  views.set(item, { title, summary: String(summary) === item.summary ? summary : item.summary })
}

export function copyWorldQueryPresentationV1(item: WorldQueryItemV1, metadata: Title): void {
  const view = views.get(item)
  if (view && metadata.title === item.title) views.set(metadata, { title: view.title, summary: '' })
}

export function worldQueryTitleV1(item: Title, locale: LangCode): string {
  const title = views.get(item)?.title
  return title && typeof title !== 'string' && String(title) === item.title ? title.formatNative(locale) : item.title
}

export function worldQuerySummaryV1(item: WorldQueryItemV1, locale: LangCode): string {
  const summary = views.get(item)?.summary
  return summary && typeof summary !== 'string' && String(summary) === item.summary
    ? [...summary.formatNative(locale)].slice(0, 400).join('') : item.summary
}
