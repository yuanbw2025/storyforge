import { parseGeographyLocationsV1 } from '../authoring/geography-tree'
import type { CodexEntry, Geography, ImportantLocation, WorkspaceScope } from '../types'
import { readOwnedRows } from '../workspace/scope'

export async function readPlaceLinksV1(scope: WorkspaceScope, worldGroupId: number | null) {
  const [places, geographies, entries] = await Promise.all([
    readOwnedRows<ImportantLocation>(scope, 'importantLocations', { owner: 'world' }),
    readOwnedRows<Geography>(scope, 'geographies', { owner: 'world' }),
    readOwnedRows<CodexEntry>(scope, 'codexEntries', { owner: 'world' }),
  ])
  const placesById = new Map(places.map(place => [place.id, place]))
  const countsByName = new Map<string, number>()
  for (const place of places) countsByName.set(place.name, (countsByName.get(place.name) ?? 0) + 1)
  const linkedEntries = entries.filter(entry => entry.id != null && entry.importantLocationId != null && (entry.worldGroupId ?? null) === worldGroupId)
    .map(entry => ({ entryId: entry.id!, entryName: entry.name, locationId: entry.importantLocationId!,
      locationName: placesById.get(entry.importantLocationId!)?.name ?? null }))
  const treeNodes = geographies.filter(row => (row.worldGroupId ?? null) === worldGroupId).flatMap(row => {
    const nodes = parseGeographyLocationsV1(row.locations || '[]')
    const nodesById = new Map(nodes.map(node => [node.id, node]))
    return nodes.map(node => ({ geographyId: row.id ?? null, nodeId: node.id, nodeName: node.name, parentId: node.parentId ?? null,
      parentName: node.parentId ? nodesById.get(node.parentId)?.name ?? null : null, sameNameLocationCount: countsByName.get(node.name) ?? 0 }))
  })
  return { linkedEntries, treeNodes }
}
