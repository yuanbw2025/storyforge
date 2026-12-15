import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import type { ImportedReferenceData } from '../types/reference'

export const IMPORTED_REFERENCE_SECTIONS_V1 = ['worldview', 'characters', 'outline'] as const
export type ImportedReferenceSectionV1 = typeof IMPORTED_REFERENCE_SECTIONS_V1[number]

function characterDetails(locale?: LangCode) {
  return [
    ['appearance', formatProjectCopyText(locale, '/source_b5dc5087577b341126c8c9c8', '外貌')],
    ['personality', formatProjectCopyText(locale, '/source_60aa84bb4ccb405283e099ce', '性格')],
    ['background', formatProjectCopyText(locale, '/source_86e680b4050db8a4c104b5cd', '背景')],
    ['motivation', formatProjectCopyText(locale, '/source_72cc836becb7f86d33f99f7d', '动机')],
    ['abilities', formatProjectCopyText(locale, '/source_e17b900728b82b05f55d3b41', '能力')],
    ['relationships', formatProjectCopyText(locale, '/source_e29c6b2a2801e659afab62a6', '关系')],
    ['arc', formatProjectCopyText(locale, '/source_dfb26d8e6a117528c2207411', '弧光')],
  ] as const
}

type DetailField = ReturnType<typeof characterDetails>[number][0]
interface ImportedReferenceCharacter {
  name: string
  role: string
  shortDescription: string
  details: { field: DetailField; label: string; value: string }[]
}

export interface ImportedReferenceOutlineNodeV1 {
  title: string
  summary: string
  children: ImportedReferenceOutlineNodeV1[]
}

export interface ImportedReferenceViewV1 {
  worldview: [string, string][]
  characters: ImportedReferenceCharacter[]
  outline: ImportedReferenceOutlineNodeV1[]
}

function referenceRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter(row => row !== null && typeof row === 'object' && !Array.isArray(row))
    : []
}

function referenceOutlineNode(row: Record<string, unknown>, untitled: string): ImportedReferenceOutlineNodeV1 {
  return { title: String(row.title || untitled), summary: row.summary ? String(row.summary) : '',
    children: referenceRows(row.children).map(child => referenceOutlineNode(child, untitled)) }
}

function referenceWorldviewEntries(data: ImportedReferenceData | undefined): [string, string][] {
  const entries = Object.entries(data?.worldview ?? {})
  if (data?.geography?.overview) entries.push(['geographyOverview', data.geography.overview])
  if (data?.history?.overview) entries.push(['historyOverview', data.history.overview])
  return entries.filter(([, value]) => typeof value === 'string' && value.trim())
}

export function listImportedReferenceSectionsV1(data: ImportedReferenceData | undefined): ImportedReferenceSectionV1[] {
  const sections: ImportedReferenceSectionV1[] = []
  if (referenceWorldviewEntries(data).length) sections.push('worldview')
  if (referenceRows(data?.characters).length) sections.push('characters')
  if (referenceRows(data?.outline).length) sections.push('outline')
  return sections
}

export function projectImportedReferenceV1(data: ImportedReferenceData | undefined,
  sections: readonly ImportedReferenceSectionV1[] = IMPORTED_REFERENCE_SECTIONS_V1, locale?: LangCode): Partial<ImportedReferenceViewV1> {
  const untitled = formatProjectCopyText(locale, '/source_86bd1698c33380e330e27064', '未命名')
  const view: Partial<ImportedReferenceViewV1> = {}
  if (sections.includes('worldview')) view.worldview = referenceWorldviewEntries(data)
  if (sections.includes('characters')) {
    const details = characterDetails(locale)
    view.characters = referenceRows(data?.characters).map(row => ({
      name: String(row.name || untitled), role: String(row.role || ''),
      shortDescription: row.shortDescription ? String(row.shortDescription) : '',
      details: details.flatMap(([field, label]) => {
        const value = row[field] ? String(row[field]) : ''
        return value.trim() ? [{ field, label, value }] : []
      }),
    }))
  }
  if (sections.includes('outline')) view.outline = referenceRows(data?.outline).map(child => referenceOutlineNode(child, untitled))
  return view
}
