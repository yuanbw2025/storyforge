import type { MapGenConfig } from '../engine/types'
import { parseAtlasReference, type AtlasGeometry } from './geometry'

export interface AtlasPlane {
  name: string
  geometry: AtlasGeometry
  reference?: AtlasGeometry
}
export interface AtlasScene {
  version: 1
  primaryPlane: string
  planes: AtlasPlane[]
}

/** One map owner, one visible geographic space. No panel packing or reprojection. */
export function parseAtlasScene(input: unknown): AtlasScene {
  const doc = input as AtlasScene
  if (!doc || doc.version !== 1 || typeof doc.primaryPlane !== 'string'
    || !Array.isArray(doc.planes) || !doc.planes.length || doc.planes.length > 16) {
    throw Error('世界地图的位面图层无效。')
  }
  const names = new Set<string>()
  let count = 0
  const planes = doc.planes.map(plane => {
    if (!plane || typeof plane.name !== 'string' || !plane.name.trim() || plane.name.length > 120 || names.has(plane.name)) {
      throw Error('世界地图的位面名称缺失或重复。')
    }
    names.add(plane.name)
    const geometry = parseAtlasReference(plane.geometry)
    if (geometry.features.filter(f => f.kind === 'realm').length > 1) {
      throw Error('一个位面图层只能展示一张连续地图，不能拼接多个位面分格。')
    }
    count += geometry.features.length
    const reference = plane.reference ? parseAtlasReference(plane.reference) : undefined
    if (reference) count += reference.features.length
    if (count > 3000) throw Error('世界地图的图层要素超出预算。')
    return { name: plane.name, geometry, ...(reference ? { reference } : {}) }
  })
  if (!names.has(doc.primaryPlane)) throw Error('世界地图缺少指定的主位面。')
  return { version: 1, primaryPlane: doc.primaryPlane, planes }
}

export function atlasPlaneOwnerKey(ownerKey: string | undefined, planeName?: string): string | undefined {
  return ownerKey && planeName ? ownerKey + ':plane:' + encodeURIComponent(planeName) : ownerKey
}

/** Author reference import targets the selected plane, never all other planes. */
export function withAtlasReference(config: MapGenConfig, reference: AtlasGeometry, planeName?: string): MapGenConfig {
  const validated = parseAtlasReference(reference)
  if (!config.atlasScene) {
    if (planeName) throw Error('当前地图没有可写入的位面图层。')
    return { ...config, atlasReference: validated }
  }
  const scene = parseAtlasScene(config.atlasScene)
  if (!planeName || !scene.planes.some(p => p.name === planeName)) throw Error('参考布局所属位面已变化。')
  return { ...config, atlasScene: parseAtlasScene({ ...scene,
    planes: scene.planes.map(p => p.name === planeName ? { ...p, reference: validated } : p),
  }) }
}
