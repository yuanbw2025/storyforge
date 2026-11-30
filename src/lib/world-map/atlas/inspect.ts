import type { AtlasGeometry, Point } from './geometry'

export function atlasRingContains([x, y]: Point, ring: Point[]) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [u, v] = ring[j]
    if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) inside = !inside
  }
  return inside
}

/** Interior text anchor for a proposed region area; preserve its source ring. */
export function atlasRegionLabelPoint(points: Point[]): Point {
  if (points.length === 1) return points[0]
  let area = 0, cx = 0, cy = 0
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i], [u, v] = points[(i + 1) % points.length]
    const cross = x * v - u * y
    area += cross; cx += (x + u) * cross; cy += (y + v) * cross
  }
  if (Math.abs(area) > 1e-8) {
    const center: Point = [cx / (3 * area), cy / (3 * area)]
    if (atlasRingContains(center, points)) return center
  }
  // Concave rings can have an exterior centroid. Use the widest interior
  // interval on their middle scanline, rather than labelling a boundary vertex.
  const y = (Math.min(...points.map(p => p[1])) + Math.max(...points.map(p => p[1]))) / 2
  const xs: number[] = []
  for (let i = 0; i < points.length; i++) {
    const [x, v] = points[i], [u, w] = points[(i + 1) % points.length]
    if ((v > y) !== (w > y)) xs.push(x + (y - v) * (u - x) / (w - v))
  }
  xs.sort((a, b) => a - b)
  let best = 0, anchor: Point = points[0]
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1] - xs[i] > best) { best = xs[i + 1] - xs[i]; anchor = [(xs[i] + xs[i + 1]) / 2, y] }
  }
  return anchor
}

export function atlasIslandInsideWater(land: AtlasGeometry['features'][number], water: AtlasGeometry['features'][number]) {
  return land.kind === 'land' && water.kind === 'water' && land.points.every(p => atlasRingContains(p, water.points))
}

/** Geographic realm frames surround their own seas and continents. Only an
 * abstract realm with no land geometry may itself supply a schematic surface. */
export function atlasSurfaceFeatures(g: AtlasGeometry) {
  const lands = g.features.filter(f => f.kind === 'land')
  const frames = g.features.filter(f => f.kind === 'realm' && lands.some(land =>
    land.points.some(p => atlasRingContains(p, f.points))))
  const frameSet = new Set(frames)
  return { frames, surfaces: g.features.filter(f => f.kind === 'land' || f.kind === 'realm' && !frameSet.has(f)) }
}

/** Only diagnose point-in-water. A landward point alone cannot prove a river mouth. */
export function inspectCityPlacement(g: AtlasGeometry): string[] {
  const rings = atlasSurfaceFeatures(g).surfaces
  const waters = g.features.filter((f) => f.kind === 'water')
  return g.features
    .filter(
      (f) =>
        (f.kind === 'city' || f.kind === 'fortress') &&
        (!(g.cellCoast
          ? rings.reduce((land, r) => (atlasRingContains(f.points[0], r.points) ? !land : land), false)
          : rings.some((r) => atlasRingContains(f.points[0], r.points))) ||
          waters.some((water) => atlasRingContains(f.points[0], water.points) &&
            !rings.some(land => atlasIslandInsideWater(land, water) && atlasRingContains(f.points[0], land.points)))),
    )
    .map((f) => f.name)
}
