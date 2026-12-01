import type { AtlasGeometry } from './geometry'
import { atlasAreaFootprint } from './footprint'
import { atlasSurfacePaths, line } from './paths'
import { seedRandom } from '../engine/random'

/** Inferred label/layout areas have their own treatment, separate from borders. */
export function drawAtlasRegions(c: CanvasRenderingContext2D, g: AtlasGeometry, seed: string, sketch: boolean, waterBodies: boolean) {
  c.save()
  const {land,fillRule,outsideWaters}=atlasSurfacePaths(g,seed,waterBodies)
  c.clip(land,fillRule); for(const p of outsideWaters)c.clip(p,'nonzero')
  for(const f of g.features) if(f.kind==='region' && f.name && atlasAreaFootprint(f.points)) {
    const rng=seedRandom(f.name), hue=25+rng()*140
    c.fillStyle=sketch?'#81704e0b':`hsla(${hue},38%,58%,0.09)`
    const p=line(f.points,true); c.fill(p)
    c.strokeStyle=sketch?'#7b6a4940':`hsla(${hue},25%,30%,0.35)`
    c.setLineDash([1,4]); c.lineWidth=0.65; c.stroke(p)
  }
  c.restore()
}
