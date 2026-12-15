import type { LangCode } from '../../../i18n/catalog'
import { projectCopyTranslator } from '../../../i18n/project-copy'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { ChatMessage } from '../../types'
import type { MapGenConfig, SpatialEntityKind } from '../engine/types'
import { parseAtlasReference, type AtlasKind } from './geometry'

/** In this experimental view the model proposes spatial composition. Coordinates
 * remain inferred, including when a feature's name occurs in the source. */
export function atlasDraftPrompt(source: string, target: string, locale: LangCode = 'zh-CN'): ChatMessage[] {
  const copy = projectCopyTranslator(locale)
  return [
    {
      role: 'system',
      content: copy.text('/source_1a89090c64396610f98f5f72'),
    },
    {
      role: 'user',
      content: copy.text('/source_af604695af7351cc53aaa368', { p0: target, p1: source })
        + copy.text('/source_11eb56a7dbb495241499751d', { p0: JSON.stringify(target) }),
    },
  ]
}
const semanticKind: Partial<Record<AtlasKind, SpatialEntityKind>> = {
  land: 'region',
  realm: 'region',
  water: 'region',
  sea: 'region',
  region: 'region',
  city: 'settlement',
  fortress: 'fortress',
  ridge: 'mountain',
  river: 'river',
  wall: 'landmark',
  landmark: 'landmark',
  rift: 'landmark',
}
export function parseAtlasDraft(raw: string, source: string, options: { existingNamesOnly?: boolean } = {}): MapGenConfig {
  const doc = JSON.parse(raw)
  if (
    !doc ||
    Object.keys(doc).sort().join(',') !== 'features,mapName' ||
    typeof doc.mapName !== 'string' ||
    doc.mapName.length > 120 ||
    !Array.isArray(doc.features) ||
    doc.features.length > 300
  )
    throw new SfProjectCopyError("/source_cb69d632a08daedf5723684c", '地图草图只接受名称和至多 300 个地理要素。')
  const features = doc.features.map((row: unknown) => {
    if (
      !Array.isArray(row) ||
      row.length !== 4 ||
      typeof row[3] !== 'string' ||
      row[3].length > 4000
    )
      throw new SfProjectCopyError("/source_51fdf65c4a266f601416dbf8", '地图草图中的地理要素格式无效。')
    const points = row[3]
      .trim()
      .split(/\s+/)
      .map((p: string) => {
        if (!/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(p)) throw new SfProjectCopyError("/source_55262b52ab751fca22f0b7ef", '地图坐标必须为 x,y。')
        return p.split(',').map(Number)
      })
    return { kind: row[0], name: row[1], rank: row[2], points }
  })
  const validated = parseAtlasReference({ version: 1, width: 1200, height: 700, features })
  const admittedFeatures = options.existingNamesOnly ? validated.features.flatMap(feature => {
    if (!feature.name || source.includes(feature.name)) return [feature]
    if (feature.kind === 'city' || feature.kind === 'fortress') return []
    if (feature.kind === 'ridge' || feature.kind === 'river') return [{ ...feature, name: '' }]
    return [feature]
  }) : validated.features
  const atlasDraft = parseAtlasReference({
    version: 1,
    width: 1200,
    height: 700,
    features: admittedFeatures,
  })
  const entities = new Map<string, SpatialEntityKind>()
  for (const f of atlasDraft.features) {
    const kind = semanticKind[f.kind]
    if (kind && f.name) entities.set(f.name, kind)
  }
  const names = (kind: AtlasKind) => [
    ...new Set(
      atlasDraft.features
        .filter((f) => f.kind === kind)
        .map((f) => f.name)
        .filter(Boolean),
    ),
  ]
  return {
    mapName: doc.mapName,
    seed: 'atlas-' + doc.mapName,
    width: 1200,
    height: 700,
    atlasDraft,
    burgNames: [...names('city'), ...names('fortress')],
    riverNames: names('river'),
    spatialEntities: Array.from(entities, ([name, kind]) => ({
      name,
      kind,
      source: source.includes(name) && name.length > 1 ? 'explicit' : 'inferred',
      ...(source.includes(name) && name.length > 1 ? { evidenceQuote: name } : {}),
    })),
    spatialRelations: [],
  }
}
