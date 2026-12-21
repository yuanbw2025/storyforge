import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import type { Location } from '../types'
import { nanoid } from '../utils/id'

type LocationFields = Pick<Location, 'name' | 'type' | 'description' | 'significance'>

export function parseGeographyLocationsV1(raw: string): Location[] {
  let rows: unknown
  try { rows = JSON.parse(raw) } catch { throw new SfProjectCopyError('/source_3a70770932af4dc834af6762', '地点原文格式异常，输入已保留。') }
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object' || typeof row.id !== 'string' || typeof row.name !== 'string')
    || new Set(rows.map(row => row.id)).size !== rows.length) throw new SfProjectCopyError('/source_1f0dfd8e09ef890a3b6d256c', '地点记录格式异常，输入已保留。')
  return rows
}

export function createGeographyLocationDraftV1(locations: ReadonlyArray<Location>, fields: Partial<LocationFields> = {}, parentId: string | null = null): Location {
  return { id: nanoid(), name: getProjectCopy().text('/source_89fa1a396d5bf0b997c13371'), type: 'other', description: '', significance: '', ...fields, parentId, order: locations.length }
}

export function geographySubtreeIdsV1(locations: ReadonlyArray<Location>, id: string): ReadonlySet<string> {
  const byParent = new Map<string, string[]>()
  for (const { id, parentId } of locations) {
    if (parentId == null) continue
    const siblings = byParent.get(parentId) ?? []
    siblings.push(id)
    byParent.set(parentId, siblings)
  }
  const visited = new Set<string>()
  const remaining = [id]
  for (const item of remaining) {
    if (visited.has(item)) continue
    visited.add(item)
    for (const child of byParent.get(item) ?? []) remaining.push(child)
  }
  return visited
}

export function updateGeographyLocationV1(locations: ReadonlyArray<Location>, id: string, changes: Partial<LocationFields & Pick<Location, 'parentId'>>): Location[] {
  if (changes.parentId != null && (!locations.some(location => location.id === changes.parentId)
    || geographySubtreeIdsV1(locations, id).has(changes.parentId))) throw new SfProjectCopyError('/source_f133e4833de148ec07246f0c', '上级地点需要位于当前地点的子树之外。')
  return locations.map(location => location.id === id ? { ...location, ...changes } : location)
}

export function removeLocationSubtree(locations: ReadonlyArray<Location>, id: string): Location[] {
  const ids = geographySubtreeIdsV1(locations, id)
  return locations.filter(location => !ids.has(location.id))
}
