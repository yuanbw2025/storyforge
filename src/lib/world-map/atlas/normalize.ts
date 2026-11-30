import { atlasRegionLabelPoint } from './inspect'
import { ATLAS_PLACE_FEATURE_KIND, type AtlasQuality, type AtlasSourcePlan } from './source-plan'
import type { Point } from './geometry'

/** Preserve proposed shapes while resolving the model's point/area vocabulary
 * against its quoted semantic plan. No arbitrary coordinate repair or clipping. */
export function normalizeAtlasRows(rows: unknown[], plan: AtlasSourcePlan, plane: string) {
  const changes: AtlasQuality['changes'] = []
  const features = rows.flatMap(row => {
    if (!Array.isArray(row) || row.length !== 4 || typeof row[3] !== 'string') return [row]
    const [rawKind, name, suppliedRank, coordinates] = row
    const words = coordinates.trim().split(/\s+/)
    if (!words.every(p => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(p))) return [row]
    const points = words.map(p => p.split(',').map(Number) as Point)
    const canonical = plan.aliases.find(a => a.alias === name)?.canonical ?? name
    const place = plan.places.find(p => p.plane === plane && p.name === canonical)
    const expected = place && ATLAS_PLACE_FEATURE_KIND[place.kind]
    const record = (action: string) => changes.push({ plane, name: String(name), action, quote: place?.quote ?? '' })
    const rank = Number.isInteger(suppliedRank) && suppliedRank > 2 ? 2 : suppliedRank
    if (rank !== suppliedRank) record('将额外的文字优先级归入次要标注；地名和几何不变')
    let kind = rawKind
    const vocabulary: Record<string, string> = { continent: 'land', island: 'land', country: 'region', mountain: 'ridge', forest: 'wood', lake: 'water' }
    if (vocabulary[rawKind]) {
      kind = vocabulary[rawKind]; record('规范地理要素的几何类型名称，保留原坐标')
    }
    if (kind === 'land' && points.length === 1 && place?.kind === 'island') {
      record('岛屿只提供了标注点，交由岛面细化器补齐推测轮廓')
      return [['region', name, rank, coordinates]]
    }
    if (kind === 'land' && points.length === 1 && expected && ['city','fortress','landmark','region','sea'].includes(expected)) {
      record('依据地点类型恢复点状标注，不把单个坐标当作陆地轮廓')
      return [[expected, name, rank, coordinates]]
    }
    if (kind === 'sea' && points.length >= 3) {
      record('从海域文字范围计算内部标注锚点；不把海域标注范围当作湖泊挖空陆地')
      return [['sea', name, rank, atlasRegionLabelPoint(points).join(',')]]
    }
    if (['city','fortress','landmark'].includes(kind) && points.length >= 3) {
      if (expected === 'land' || expected === 'region') {
        record('依据地点类型保留范围面，避免把国家或岛屿当作城池')
        return [[expected, name, rank, coordinates]]
      }
      const center = atlasRegionLabelPoint(points)
      record('保留地点范围，并为点状符号计算内部锚点')
      return [['region', name, rank, coordinates], [expected ?? kind, name, rank, center.join(',')]]
    }
    if (points.length === 2 && (kind === 'realm' || kind === 'region' && ['country','region'].includes(place?.kind ?? ''))) {
      const [[x, y], [u, v]] = points
      if (x !== u && y !== v) {
        record('将空间或标注范围的对角点展开，保留原范围')
        return [[kind, name, rank, `${x},${y} ${u},${y} ${u},${v} ${x},${v}`]]
      }
    }
    return [[kind, name, rank, coordinates]]
  })
  return { features, changes }
}
