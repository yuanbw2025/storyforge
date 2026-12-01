import type { AtlasFeature, Point } from './geometry'
import { parseAtlasScene, type AtlasScene } from './scene'
import { atlasIslandInsideWater, atlasRegionLabelPoint, atlasRingContains, atlasSurfaceFeatures } from './inspect'
import { seedRandom } from '../engine/random'
import { ATLAS_PLACE_FEATURE_KIND, type AtlasPlace, type AtlasQuality, type AtlasSourcePlan } from './source-plan'

const points = new Set(['city', 'fortress', 'landmark', 'region', 'sea'])
const areaKinds = new Set(['land', 'realm', 'region', 'water'])
const anchor = (f: AtlasFeature): Point => f.points.length === 1 ? f.points[0]
  : areaKinds.has(f.kind) ? atlasRegionLabelPoint(f.points) : f.points[Math.floor(f.points.length / 2)]
const bounds = (f: AtlasFeature) => ({ left: Math.min(...f.points.map(p => p[0])), right: Math.max(...f.points.map(p => p[0])),
  top: Math.min(...f.points.map(p => p[1])), bottom: Math.max(...f.points.map(p => p[1])) })
const squared = (a: Point, b: Point) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2

/** Deterministic cartographic inference on an unadopted model draft. Source
 * semantics/quotes remain unchanged. Every added footprint or moved anchor is
 * recorded, and unresolved hard conflicts cannot masquerade as a verified map. */
export function refineAtlasScene(input: AtlasScene, plan: AtlasSourcePlan, seed: string): { scene: AtlasScene; quality: AtlasQuality } {
  const scene = structuredClone(input)
  const quality: AtlasQuality = { version: 1, sourcePlaces: plan.places.length, changes: [], issues: [] }
  const change = (plane: string, name: string, action: string, quote: string) => quality.changes.push({ plane, name, action, quote })
  const issue = (plane: string, name: string, severity: 'error' | 'warning', message: string) => {
    if (!quality.issues.some(i => i.plane === plane && i.name === name && i.message === message)) quality.issues.push({ plane, name, severity, message })
  }
  for (const plane of scene.planes) {
    const g = plane.geometry, features = g.features
    const local = plan.places.filter(p => p.plane === plane.name)
    const canonical = (name: string) => plan.aliases.find(a => a.alias === name)?.canonical ?? name
    for (const f of features) {
      const name = canonical(f.name)
      if (name !== f.name) { change(plane.name, f.name, '合并有据别名为' + name, plan.aliases.find(a => a.alias === f.name)!.quote); f.name = name }
    }
    const find = (name: string) => features.find(f => f.name === name && f.kind === ATLAS_PLACE_FEATURE_KIND[local.find(p => p.name === name)?.kind ?? 'region'])
      ?? features.find(f => f.name === name)
    let surfaces = atlasSurfaceFeatures(g).surfaces
    let waters = features.filter(f => f.kind === 'water')
    const refreshSurfaces = () => { surfaces = atlasSurfaceFeatures(g).surfaces; waters = features.filter(f => f.kind === 'water') }
    const onLand = (p: Point) => {
      return surfaces.some(f => atlasRingContains(p, f.points)) && !waters.some(w => atlasRingContains(p, w.points)
        && !surfaces.some(land => atlasIslandInsideWater(land, w) && atlasRingContains(p, land.points)))
    }
    const inside = (p: Point, parent?: AtlasFeature) => p[0] >= 3 && p[0] <= g.width - 3 && p[1] >= 3 && p[1] <= g.height - 3
      && onLand(p) && (!parent || parent.points.length < 3 || !areaKinds.has(parent.kind) || atlasRingContains(p, parent.points))
    const pick = (desired: Point, parent?: AtlasFeature, predicate?: (p: Point) => boolean): Point | undefined => {
      const test = (p: Point) => inside(p, parent) && (!predicate || predicate(p))
      if (test(desired)) return desired
      const b = parent && parent.points.length >= 3 && areaKinds.has(parent.kind) ? bounds(parent) : { left: 3, right: g.width - 3, top: 3, bottom: g.height - 3 }
      let best: Point | undefined, cost = Infinity
      for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) {
        const p: Point = [b.left + (x + 0.5) / 48 * (b.right - b.left), b.top + (y + 0.5) / 32 * (b.bottom - b.top)]
        if (test(p) && squared(p, desired) < cost) { best = p; cost = squared(p, desired) }
      }
      return best
    }
    const depth = (place: AtlasPlace) => {
      let d = 0, current = place
      while (current.parent && d < local.length) { const next = local.find(p => p.name === current.parent); if (!next) break; current = next; d++ }
      return d
    }
    const fitRegion = (f: AtlasFeature, parent: AtlasFeature | undefined, desired: Point, predicate?: (p: Point) => boolean) => {
      if (f.kind !== 'region' || f.points.length < 3) return false
      const origin = anchor(f), relative = f.points.map(p => [p[0] - origin[0], p[1] - origin[1]] as Point)
      const center = pick(desired, parent, predicate)
      if (!center) return false
      const b = parent ? bounds(parent) : { left: 3, right: g.width - 3, top: 3, bottom: g.height - 3 }
      const centers = [center, ...(parent ? [anchor(parent)] : [])]
      for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) centers.push([
        b.left + (x + 0.5) / 12 * (b.right - b.left), b.top + (y + 0.5) / 8 * (b.bottom - b.top),
      ])
      centers.sort((a, b) => squared(a, desired) - squared(b, desired))
      for (const scale of [1, 0.8, 0.6, 0.45, 0.3, 0.2, 0.1]) {
        for (const center of centers) {
        if (!inside(center, parent) || predicate && !predicate(center)) continue
        const ring = relative.map(p => [center[0] + p[0] * scale, center[1] + p[1] * scale] as Point)
        if (!ring.every(p => inside(p, parent))) continue
        f.points = ring
        // Labels and nested regional footprints follow their enclosing region;
        // actual continents/islands are never translated by this label solver.
        for (const place of local) {
          let current = place, nested = false
          for (let i = 0; i < local.length && current.parent; i++) {
            if (current.parent === f.name) { nested = true; break }
            const next = local.find(p => p.name === current.parent); if (!next) break; current = next
          }
          const child = nested ? find(place.name) : undefined
          if (child && child !== f && (points.has(child.kind) || child.kind === 'ridge')) child.points = child.points.map(p =>
            [Math.max(3, Math.min(g.width - 3, center[0] + (p[0] - origin[0]) * scale)),
              Math.max(3, Math.min(g.height - 3, center[1] + (p[1] - origin[1]) * scale))])
        }
        return true
        }
      }
      return false
    }
    const mobile = new Set(plan.relations.filter(r => r.plane === plane.name && r.predicate === 'mobile').map(r => r.subject))
    for (const place of local.filter(p => p.kind === 'realm' && p.name !== plane.name)) {
      mobile.add(place.name)
      for (let i = features.length - 1; i >= 0; i--) if (features[i].name === place.name) features.splice(i, 1)
      change(plane.name, place.name, '独立空间不作为当前位面的陆地或固定地点绘制', place.quote)
      issue(plane.name, place.name, 'warning', '该独立空间尚无专属地图图层，未把它混画为当前位面的地区。')
    }
    for (const name of mobile) {
      const f = find(name)
      if (f && ['landmark', 'city', 'fortress'].includes(f.kind)) {
        features.splice(features.indexOf(f), 1)
        change(plane.name, name, '游移地点不作为固定坐标绘制', plan.relations.find(r => r.plane === plane.name && r.subject === name && r.predicate === 'mobile')!.quote)
      }
    }
    for (const place of [...local].sort((a, b) => depth(a) - depth(b))) {
      if (mobile.has(place.name)) continue
      let f = find(place.name)
      const expected = ATLAS_PLACE_FEATURE_KIND[place.kind], parent = place.parent ? find(place.parent) : undefined
      if (!f && place.name === plane.name && surfaces.length) {
        f = { kind: 'region', name: place.name, rank: 0, points: [anchor(surfaces[0])] }; features.push(f)
        change(plane.name, place.name, '主体空间共用其陆地轮廓，未重复生成一块同名大陆', place.quote)
      }
      if (place.kind === 'island' && f?.kind !== 'land') {
        const rng = seedRandom(seed + plane.name + place.name + ':island')
        const center = f ? anchor(f) : parent ? anchor(parent) : [g.width * 0.8, g.height * 0.5] as Point
        const radius = 8 + rng() * 8
        const outline: Point[] = Array.from({ length: 16 }, (_, i) => {
          const t = i * Math.PI / 8, r = radius * (0.76 + rng() * 0.4)
          return [Math.cos(t) * r, Math.sin(t) * r * 0.7]
        })
        const waterPoint = (p: Point) => p[0] > 3 && p[0] < g.width - 3 && p[1] > 3 && p[1] < g.height - 3
          && !onLand(p) && (!parent || parent.kind !== 'water' || atlasRingContains(p, parent.points))
        const fits = (p: Point) => waterPoint(p) && outline.every(([x, y]) => waterPoint([p[0] + x, p[1] + y]))
        let selected: Point | undefined
        for (let n = 0; n < 80; n++) {
          const p: Point = n === 0 ? center : [center[0] + (rng() - 0.5) * 180, center[1] + (rng() - 0.5) * 140]
          if (fits(p)) { selected = p; break }
        }
        // A model anchor can be deep inland. Search the whole eligible sea,
        // rather than declaring it impossible after a few nearby random probes.
        // This only places an inferred island; existing continents never move.
        if (!selected) {
          const b = parent?.kind === 'water' ? bounds(parent)
            : { left: 3, right: g.width - 3, top: 3, bottom: g.height - 3 }
          let cost = Infinity
          for (let y = 0; y < 48; y++) for (let x = 0; x < 72; x++) {
            const p: Point = [b.left + (x + 0.5) / 72 * (b.right - b.left), b.top + (y + 0.5) / 48 * (b.bottom - b.top)]
            const distance = squared(p, center)
            if (distance < cost && fits(p)) { selected = p; cost = distance }
          }
        }
        if (selected) {
          if (f) { f.kind = 'region'; f.points = [selected] }
          const ring: Point[] = outline.map(([x, y]) => [selected[0] + x, selected[1] + y])
          f = { kind: 'land', name: place.name, rank: 1, points: ring }; features.push(f)
          refreshSurfaces()
          change(plane.name, place.name, '根据岛屿设定补齐推测岛面', place.quote)
        } else issue(plane.name, place.name, 'error', '没有找到可放置岛面的水域，需重新布局。')
      }
      if (!f) {
        if (!points.has(expected) && !['ridge','wood','desert','marsh'].includes(expected)) {
          issue(plane.name, place.name, place.kind === 'continent' ? 'error' : 'warning', '设定有此地理要素，但候选尚缺少可绘制轮廓。'); continue
        }
        const rng = seedRandom(seed + plane.name + place.name + ':anchor')
        const center = parent ? anchor(parent) : [g.width / 2, g.height / 2] as Point
        const p = pick([center[0] + (rng() - 0.5) * 90, center[1] + (rng() - 0.5) * 70], parent)
        if (!p) { issue(plane.name, place.name, 'error', '未找到符合归属的陆地落点。'); continue }
        f = { kind: expected, name: place.name, rank: 1, points: [p] }; features.push(f)
        change(plane.name, place.name, '补齐设定中遗漏的地点，位置为程序推测', place.quote)
      } else if (f.kind !== expected && points.has(f.kind) && points.has(expected)) {
        const p = anchor(f); f.kind = expected; f.points = [p]
        change(plane.name, place.name, '按设定区分国家、城镇、宗门或要塞', place.quote)
      }
      if (['wood','marsh','desert'].includes(expected) && f.kind === expected && f.points.length === 1) {
        const center = pick(anchor(f), parent), b = parent ? bounds(parent) : undefined
        const rng = seedRandom(seed + plane.name + place.name + ':biome-area')
        let radius = b && parent!.points.length >= 3 ? Math.min(65,(b.right-b.left)*0.28,(b.bottom-b.top)*0.28) : 32
        let ring: Point[] = []
        if (center) for (let n=0;n<10;n++) {
          ring=Array.from({length:12},(_,i)=>{const t=i*Math.PI/6,r=radius*(0.8+rng()*0.2)
            return [center[0]+Math.cos(t)*r,center[1]+Math.sin(t)*r*0.7] as Point})
          if(ring.every(p=>inside(p,parent)))break
          radius*=0.72
        }
        if(center && radius>=3 && ring.every(p=>inside(p,parent))) {
          f.points=ring
          change(plane.name,place.name,'将仅有标记的地貌补为连片制图范围；面积与边缘形状为程序推测',place.quote)
        } else issue(plane.name,place.name,'warning','此地貌仍缺少可绘制范围，未用地名文字冒充面积表现。')
      }
      if (f.kind === 'region' && f.points.length >= 3
        && (!parent || areaKinds.has(parent.kind) && parent.points.length >= 3)
        && !f.points.every(p => inside(p, parent))) {
        if (fitRegion(f, parent, anchor(f))) change(plane.name, place.name, '将地区制图范围放回有据上级地区内', place.quote)
        else issue(plane.name, place.name, 'error', '地区范围无法满足原文所属关系。')
      }
      if (['city','fortress','landmark','region'].includes(f.kind) && f.points.length === 1
        && !['sea','lake'].includes(local.find(p => p.name === place.parent)?.kind ?? '')) {
        const p = pick(f.points[0], parent)
        if (p && squared(p, f.points[0]) > 0.01) {
          f.points = [p]; change(plane.name, place.name, '修正离岸或超出上级地区的落点', place.quote)
        } else if (!p) issue(plane.name, place.name, 'error', '地点落点与陆地或上级地区范围冲突。')
      }
    }
    const directions: Record<string, Point> = { north: [0,-1], south: [0,1], east: [1,0], west: [-1,0] }
    const moveForDirection = (f: AtlasFeature, desired: Point, predicate: (p: Point) => boolean) => {
      const place = local.find(item => item.name === f.name), parent = place?.parent ? find(place.parent) : undefined
      if (f.points.length !== 1) return fitRegion(f, parent, desired, predicate)
      const next = pick(desired, parent, predicate)
      if (!next) return false
      f.points = [next]; return true
    }
    const solveDirection = (a: AtlasFeature, b: AtlasFeature, v: Point, quote: string) => {
      const p = anchor(a), q = anchor(b)
      if ((p[0] - q[0]) * v[0] + (p[1] - q[1]) * v[1] >= 8) return true
      if (moveForDirection(a, [q[0] + v[0] * 65, q[1] + v[1] * 65],
        c => (c[0] - q[0]) * v[0] + (c[1] - q[1]) * v[1] >= 8)) {
        change(plane.name, a.name, '按原文核对相对方位并联动下属标注', quote); return true
      }
      // A continent cannot be shifted just to place its label. Move the other
      // inferred regional/point footprint if it can satisfy the same relation.
      if (moveForDirection(b, [p[0] - v[0] * 65, p[1] - v[1] * 65],
        c => (p[0] - c[0]) * v[0] + (p[1] - c[1]) * v[1] >= 8)) {
        change(plane.name, b.name, '保留大陆轮廓，调整关联地区以满足原文方位', quote); return true
      }
      return false
    }
    for (const relation of plan.relations.filter(r => r.plane === plane.name)) {
      const a = find(relation.subject), b = find(relation.object)
      if (!a || !b) continue
      if (relation.predicate === 'within') {
        if (a.points.length === 1) {
          const next = pick(a.points[0], b)
          if (next && squared(next, a.points[0]) > 0.01) { a.points = [next]; change(plane.name, a.name, '按原文核对地点所属范围', relation.quote) }
          else if (!next) issue(plane.name, a.name, 'error', '地点无法落入原文指定的所属范围。')
        } else if (a.kind === 'region' && b.points.length >= 3 && !a.points.every(p => inside(p, b))) {
          if (fitRegion(a, b, anchor(a))) change(plane.name, a.name, '按原文核对地区所属范围', relation.quote)
          else issue(plane.name, a.name, 'error', '地区无法放入原文指定范围。')
        }
      }
      if (!directions[relation.predicate]) continue
      solveDirection(a, b, directions[relation.predicate], relation.quote)
    }
    for (const landscape of plan.landscapes.filter(l => l.plane === plane.name)) {
      const parent = find(landscape.owner)
      if (!parent) { issue(plane.name, landscape.owner, 'warning', '未找到地貌描述对应地区，未添加填充。'); continue }
      const b = bounds(parent), width = Math.max(100, b.right - b.left), height = Math.max(80, b.bottom - b.top)
      const target = landscape.density === 'dense' ? 3 : landscape.density === 'mixed' ? 2 : 1
      const existing = features.filter(f => f.kind === landscape.kind && f.points.length >= 3
        && (parent.points.length < 3 ? squared(anchor(f), anchor(parent)) < 90 ** 2 : atlasRingContains(anchor(f), parent.points))).length
      const rng = seedRandom(seed + plane.name + landscape.owner + landscape.kind)
      let added = 0
      for (let n = 0; n < Math.max(0, target - existing); n++) {
        const center = pick([anchor(parent)[0] + (rng() - 0.5) * width * 0.7, anchor(parent)[1] + (rng() - 0.5) * height * 0.7], parent)
        if (!center) continue
        let radius = Math.min(58, width * 0.2, height * 0.25), ring: Point[] = []
        for (let attempt = 0; attempt < 8; attempt++) {
          ring = Array.from({ length: 9 }, (_, i) => { const t = i * Math.PI * 2 / 9, r = radius * (0.75 + rng() * 0.25)
            return [center[0] + Math.cos(t) * r, center[1] + Math.sin(t) * r * 0.72] as Point })
          if (ring.every(p => inside(p, parent))) break
          radius *= 0.7
        }
        if (radius < 3 || !ring.every(p => inside(p, parent))) continue
        features.push({ kind: landscape.kind, name: '', rank: 2,
          points: landscape.kind === 'ridge' ? [ring[5], center, ring[1]] : ring })
        added++
      }
      if (added) change(plane.name, landscape.owner, `按原文地貌描述补充${added}处无名${{wood:'林地',ridge:'山地',marsh:'湿地',desert:'沙地'}[landscape.kind]}表现`, landscape.quote)
    }
    for (const place of local) {
      const f = find(place.name)
      if (!f || mobile.has(place.name)) continue
      const parent = place.parent ? find(place.parent) : undefined
      if (['city','fortress','landmark','region'].includes(f.kind) && f.points.length === 1 && parent && parent.kind !== 'water') {
        const next = pick(f.points[0], parent)
        if (next && squared(next, f.points[0]) > 0.01) { f.points = [next]; change(plane.name, f.name, '同步核对地区调整后的地点落点', place.quote) }
      }
      if (['city','fortress','landmark','region'].includes(f.kind) && f.points.length === 1
        && !['sea','lake'].includes(local.find(p => p.name === place.parent)?.kind ?? '') && !onLand(f.points[0])) {
        issue(plane.name, place.name, 'error', '仍有应在陆地的地点位于水中。')
      }
    }
    for (let pass = 0; pass < 3; pass++) for (const relation of plan.relations.filter(r => r.plane === plane.name && directions[r.predicate])) {
      const a = find(relation.subject), b = find(relation.object)
      if (a && b) solveDirection(a, b, directions[relation.predicate], relation.quote)
    }
    for (const relation of plan.relations.filter(r => r.plane === plane.name && directions[r.predicate])) {
      const a = find(relation.subject), b = find(relation.object), v = directions[relation.predicate]
      if (a && b && (anchor(a)[0] - anchor(b)[0]) * v[0] + (anchor(a)[1] - anchor(b)[1]) * v[1] < 8) {
        issue(plane.name, a.name, 'error', '最终方位仍与原文关系冲突。')
      }
    }
    if (features.length > 1200) throw Error('地图细化超出要素预算。')
  }
  return { scene: parseAtlasScene(scene), quality }
}
