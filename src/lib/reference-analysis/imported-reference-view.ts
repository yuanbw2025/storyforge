import type { ImportedReferenceData } from '../types/reference'

export const IMPORTED_REFERENCE_SECTIONS_V1 = ['worldview', 'characters', 'outline'] as const
export type ImportedReferenceSectionV1 = typeof IMPORTED_REFERENCE_SECTIONS_V1[number]

const CHARACTER_DETAILS = [
  ['appearance', '外貌'], ['personality', '性格'], ['background', '背景'], ['motivation', '动机'],
  ['abilities', '能力'], ['relationships', '关系'], ['arc', '弧光'],
] as const

type DetailField = typeof CHARACTER_DETAILS[number][0]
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

function referenceOutlineNode(row: Record<string, unknown>): ImportedReferenceOutlineNodeV1 {
  return { title: String(row.title || '未命名'), summary: row.summary ? String(row.summary) : '',
    children: referenceRows(row.children).map(referenceOutlineNode) }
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
  sections: readonly ImportedReferenceSectionV1[] = IMPORTED_REFERENCE_SECTIONS_V1): Partial<ImportedReferenceViewV1> {
  const view: Partial<ImportedReferenceViewV1> = {}
  if (sections.includes('worldview')) view.worldview = referenceWorldviewEntries(data)
  if (sections.includes('characters')) {
    view.characters = referenceRows(data?.characters).map(row => ({
      name: String(row.name || '未命名'), role: String(row.role || ''),
      shortDescription: row.shortDescription ? String(row.shortDescription) : '',
      details: CHARACTER_DETAILS.flatMap(([field, label]) => {
        const value = row[field] ? String(row[field]) : ''
        return value.trim() ? [{ field, label, value }] : []
      }),
    }))
  }
  if (sections.includes('outline')) view.outline = referenceRows(data?.outline).map(referenceOutlineNode)
  return view
}
