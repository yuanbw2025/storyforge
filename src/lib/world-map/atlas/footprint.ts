import type { AtlasFeature, Point } from './geometry'

/** Three vertices can describe an area. Collinear brush samples remain strokes;
 * this distinction must be identical in native paint, masks and label placement. */
export function atlasAreaFootprint(points: Point[]): boolean {
  if (points.length < 3) return false
  let area = 0
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i], [u, v] = points[(i + 1) % points.length]
    area += x * v - u * y
  }
  return Math.abs(area) > 2
}

export function atlasBiomeArea(feature: AtlasFeature): boolean {
  return ['wood', 'desert', 'marsh'].includes(feature.kind) && atlasAreaFootprint(feature.points)
}
