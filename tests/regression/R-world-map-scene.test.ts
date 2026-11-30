import { describe, expect, it } from 'vitest'
import { parseAtlasDraft } from '../../src/lib/world-map/atlas/draft'
import { atlasPlaneOwnerKey, parseAtlasScene, withAtlasReference } from '../../src/lib/world-map/atlas/scene'
import { inspectCityPlacement } from '../../src/lib/world-map/atlas/inspect'

const source = '红尘天有如意城，清虚天有碧落赋。天壑月圆通行。'
const proposal = () => ({ mapName: '九天', primaryPlane: '红尘天', planes: [
  { name: '红尘天', features: [
    ['realm', '红尘天', 0, '0,0 1200,0 1200,700 0,700'],
    ['city', '如意城', 0, '200,100'],
    ['rift', '天壑', 0, '565,20 565,320'],
    ['passage', '月圆通行', 1, '490,150 650,150'],
  ] },
  { name: '清虚天', features: [
    ['realm', '清虚天', 0, '0,0 1200,0 1200,700 0,700'],
    ['landmark', '碧落赋', 0, '800,100'],
  ] },
] })
function config() { return parseAtlasDraft(JSON.stringify(proposal()), source, { existingNamesOnly: true }) }

describe('一个世界大地图内切换完整位面，拒绝拼版', () => {
  it('保留各位面的完整坐标，不缩小或平移到宫格，主位面有明确身份', () => {
    const map = config()
    expect(map.atlasDraft).toBeUndefined()
    expect(map.atlasScene?.primaryPlane).toBe('红尘天')
    const planes = map.atlasScene!.planes
    expect(planes.map(p => [p.geometry.width, p.geometry.height])).toEqual([[1200,700],[1200,700]])
    expect(planes[0].geometry.features.find(f => f.kind === 'city')?.points).toEqual([[200,100]])
    expect(planes[1].geometry.features.find(f => f.kind === 'landmark')?.points).toEqual([[800,100]])
    expect(planes.map(p => inspectCityPlacement(p.geometry))).toEqual([[],[]])
    expect(map.burgNames).toEqual(['如意城'])
    expect(map.spatialEntities?.find(f => f.name === '碧落赋')?.kind).toBe('landmark')
    expect(map.spatialEntities?.find(f => f.name === '天壑')?.kind).toBe('landmark')
  })
  it('未知位面、重名、缺失主位面、多格和超预算候选均不能正式采纳', () => {
    const unknown = proposal(); unknown.planes[1].name = '杜撰空间'
    expect(() => parseAtlasDraft(JSON.stringify(unknown), source, { existingNamesOnly: true })).toThrow(/登记资料/)
    const duplicate = proposal(); duplicate.planes[1].name = duplicate.planes[0].name
    expect(() => parseAtlasDraft(JSON.stringify(duplicate), source)).toThrow(/重复/)
    const missing = proposal(); missing.primaryPlane = '没有的空间'
    expect(() => parseAtlasDraft(JSON.stringify(missing), source)).toThrow(/主位面/)
    const panels = proposal(); panels.planes[0].features.push(panels.planes[1].features[0])
    expect(() => parseAtlasDraft(JSON.stringify(panels), source)).toThrow(/多宫格/)
    const oversized = proposal(); oversized.planes[0].features = Array.from({ length: 301 }, () => oversized.planes[0].features[0])
    expect(() => parseAtlasDraft(JSON.stringify(oversized), source)).toThrow(/预算/)
    const extra = { ...proposal(), atlasReference: {} }
    expect(() => parseAtlasDraft(JSON.stringify(extra), source)).toThrow()
  })
  it('参考布局只写选中位面，增强缓存按位面隔离，工程往返不丢图层', () => {
    const original = config(), before = structuredClone(original)
    const ref = { version: 1 as const, width: 1200, height: 700, features: [
      { kind: 'land' as const, name: '', rank: 0, points: [[100,100],[1100,100],[600,600]] as [number,number][] },
    ] }
    const changed = withAtlasReference(original, ref, '清虚天')
    expect(original).toEqual(before)
    expect(changed.atlasScene!.planes[0]).toEqual(before.atlasScene!.planes[0])
    expect(changed.atlasScene!.planes[1].reference).toEqual(ref)
    expect(changed.atlasReference).toBeUndefined()
    expect(() => withAtlasReference(original, ref)).toThrow(/所属位面/)
    expect(() => withAtlasReference(original, ref, '不存在')).toThrow(/所属位面/)
    expect(atlasPlaneOwnerKey('workspace:map:1', '红尘天')).not.toBe(atlasPlaneOwnerKey('workspace:map:1', '清虚天'))
    expect(atlasPlaneOwnerKey(undefined, '红尘天')).toBeUndefined()
    const restored = parseAtlasScene(JSON.parse(JSON.stringify(changed.atlasScene)))
    expect(restored).toEqual(changed.atlasScene)
  })
})
