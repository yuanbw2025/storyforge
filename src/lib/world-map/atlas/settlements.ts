import type { AtlasFeature } from './geometry'
import { seedRandom } from '../engine/random'
import { line } from './paths'

/** Cartographic glyphs, not a generated street plan or new world entities. */
export function drawAtlasSettlement(c: CanvasRenderingContext2D, feature: AtlasFeature, zoom: number, sketch: boolean) {
  const [x, y] = feature.points[0], rng = seedRandom(feature.kind + ':' + feature.name)
  c.save(); c.translate(x, y); c.scale(1 / Math.pow(zoom, 0.4), 1 / Math.pow(zoom, 0.4))
  c.lineJoin = 'round'; c.lineWidth = 0.6
  const wall = sketch ? '#6c5b43' : '#6e5844', roof = sketch ? '#8b7457' : '#925e40'
  const house = (x: number, y: number, width: number, height: number) => {
    c.fillStyle = sketch ? '#eadcb9' : '#eddbb6'; c.strokeStyle = wall
    c.fillRect(x, y - height, width, height); c.strokeRect(x, y - height, width, height)
    c.fillStyle = roof; const peak = line([[x - 0.6,y - height],[x + width * 0.5,y - height - width * 0.6],[x + width + 0.6,y - height]],true)
    c.fill(peak); c.stroke(peak)
    c.fillStyle = wall; c.fillRect(x + width * 0.42,y - 1.6,0.8,1.6)
  }
  if (feature.kind === 'landmark') {
    c.strokeStyle = wall; c.fillStyle = sketch ? '#eadcb9' : '#e6cf99'
    c.fill(line([[-3,0],[-1.5,-5],[0,-8],[1.5,-5],[3,0]],true)); c.stroke(line([[-3,0],[-1.5,-5],[0,-8],[1.5,-5],[3,0]],true))
    c.restore(); return
  }
  const fortress = feature.kind === 'fortress', major = feature.rank === 0
  const radius = fortress ? 7 : major ? 10 : feature.rank === 1 ? 7 : 4.5
  c.fillStyle = sketch ? '#d1bf9350' : '#7e69452e'; c.beginPath(); c.ellipse(0,-2,radius + 3,radius * 0.45,0,0,Math.PI*2); c.fill()
  if (fortress) {
    c.fillStyle = '#ddc79f'; c.strokeStyle = wall
    c.fillRect(-5,-7,10,7); c.strokeRect(-5,-7,10,7)
    for (const u of [-6,3]) {
      c.fillRect(u,-10,3,10); c.strokeRect(u,-10,3,10)
      c.fillStyle = wall; for (let i=0;i<3;i++) c.fillRect(u+i*1.2,-11,0.7,1.8)
      c.fillStyle = '#ddc79f'
    }
    c.fillStyle = wall; c.fillRect(-1,-3,2,3)
  } else {
    const count = major ? 18 : feature.rank === 1 ? 10 : 4
    const buildings = Array.from({length:count},()=>({x:(rng()-0.5)*radius*1.6,y:(rng()-0.5)*radius*0.7,width:1.8+rng()*1.8,height:2+rng()*3})).sort((a,b)=>a.y-b.y)
    for (const b of buildings) house(b.x,b.y-2,b.width,b.height)
    if (major) { house(-2,-2,4,8); c.strokeStyle=wall; c.beginPath(); c.ellipse(0,-3,radius,radius*0.5,0,0,Math.PI*2); c.stroke() }
  }
  c.restore()
}
