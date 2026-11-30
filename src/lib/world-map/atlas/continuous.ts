import type { AtlasFeature, AtlasGeometry } from './geometry'
import type { AtlasLayers } from './layers'
import { along, line } from './paths'
import { seedRandom } from '../engine/random'

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))

/** An illustrative surface, not measured elevation. Only registered ridges/biomes
 * contribute landforms; seed noise supplies material and small-scale relief. */
export function continuousTerrain(g: AtlasGeometry, seed: string, layers: AtlasLayers) {
  const ratio = Math.min(2, 2400 / g.width, 1600 / g.height)
  const w = Math.ceil(g.width * ratio), h = Math.ceil(g.height * ratio), n = w * h
  const ridge = new Float32Array(n), cold = new Float32Array(n), wood = new Float32Array(n)
  const desert = new Float32Array(n), wet = new Float32Array(n), valley = new Float32Array(n)
  const rng = seedRandom(seed + '-continuous-material')
  const lattice = Float32Array.from({ length: 256 * 256 }, () => rng())
  const noise = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y)
    let u = x - ix, v = y - iy
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    return (lattice[(ix & 255) + (iy & 255) * 256] * (1 - u) + lattice[((ix + 1) & 255) + (iy & 255) * 256] * u) * (1 - v)
      + (lattice[(ix & 255) + ((iy + 1) & 255) * 256] * (1 - u) + lattice[((ix + 1) & 255) + ((iy + 1) & 255) * 256] * u) * v
  }
  // Gradient noise avoids the rectilinear grooves of a value-noise ridge filter.
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const gx = Float32Array.from(lattice, value => Math.cos(value * Math.PI * 2))
  const gy = Float32Array.from(lattice, value => Math.sin(value * Math.PI * 2))
  const gradient = (ix: number, iy: number, dx: number, dy: number) => {
    const k = (ix & 255) + (iy & 255) * 256
    return gx[k] * dx + gy[k] * dy
  }
  const reliefNoise = (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), dx = x - ix, dy = y - iy
    const u = fade(dx), v = fade(dy)
    return (gradient(ix, iy, dx, dy) * (1 - u) + gradient(ix + 1, iy, dx - 1, dy) * u) * (1 - v)
      + (gradient(ix, iy + 1, dx, dy - 1) * (1 - u) + gradient(ix + 1, iy + 1, dx - 1, dy - 1) * u) * v
  }
  const splat = (field: Float32Array, x: number, y: number, radius: number, amplitude = 1) => {
    x *= ratio; y *= ratio; radius *= ratio
    for (let j = Math.max(0, Math.floor(y - radius)); j <= Math.min(h - 1, y + radius); j++) {
      for (let i = Math.max(0, Math.floor(x - radius)); i <= Math.min(w - 1, x + radius); i++) {
        const d = ((i - x) ** 2 + (j - y) ** 2) / (radius * radius)
        if (d < 1) field[j * w + i] = Math.max(field[j * w + i], (1 - d) ** 2 * amplitude)
      }
    }
  }
  const patch = (f: AtlasFeature, field: Float32Array, radius: number) => {
    const xs = f.points.map(p => p[0]), ys = f.points.map(p => p[1])
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys)
    if (f.points.length >= 5 && right - left > 22 && bottom - top > 20) {
      const mask = document.createElement('canvas'); mask.width = w; mask.height = h
      const c = mask.getContext('2d')!; c.scale(ratio, ratio); c.fillStyle = '#fff'; c.fill(line(f.points, true))
      // Feather inward: vegetation may soften its edge but cannot claim land
      // outside the author's polygon. Interior texture breaks up hard brush edges.
      const edge = document.createElement('canvas'); edge.width = w; edge.height = h
      const ec = edge.getContext('2d')!; ec.filter = `blur(${9 * ratio}px)`
      ec.drawImage(mask, 0, 0); ec.filter = 'none'
      ec.globalCompositeOperation = 'destination-in'; ec.drawImage(mask, 0, 0)
      const pixels = ec.getImageData(0, 0, w, h).data
      for (let i = 0; i < n; i++) field[i] = Math.max(field[i], (pixels[i * 4 + 3] / 255) ** 2)
    } else along(f.points, radius * 0.36, (x, y) => splat(field, x, y, radius))
  }
  for (const f of g.features) {
    if (f.kind === 'ridge' && layers.mountains) {
      const r = seedRandom(seed + JSON.stringify(f.points) + '-ridge')
      along(f.points, 5, (x, y) => {
        const radius = /丘陵|高地/.test(f.name) ? 24 : 36 + r() * 9, amplitude = /丘陵|高地/.test(f.name) ? 0.45 : 0.86 + r() * 0.14
        splat(ridge, x, y, radius, amplitude)
        if (/雪|霜|冰|寒/.test(f.name)) splat(cold, x, y, radius, amplitude)
      })
    } else if (f.kind === 'wood' && layers.forests) patch(f, wood, 22)
    else if (f.kind === 'desert' && layers.terrain) patch(f, desert, 30)
    else if (f.kind === 'marsh' && layers.terrain) patch(f, wet, 22)
    else if (f.kind === 'river') along(f.points, 7, (x, y) => splat(valley, x, y, 8))
  }
  const field = new Float32Array(n), canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  const c = canvas.getContext('2d')!, pixels = c.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, u = x / ratio, v = y / ratio
    // Domain-warped ridges make connected spurs rather than a row of icons.
    // Their entire relief envelope still comes from authored mountain strokes.
    const warpX = (noise(u * 0.021 + 40, v * 0.021) - 0.5) * 18
    const warpY = (noise(u * 0.021, v * 0.021 + 70) - 0.5) * 18
    const a = u + warpX, b = v + warpY
    let crags = 0, amplitude = 1, frequency = 0.045
    for (let octave = 0; octave < 4; octave++) {
      crags += reliefNoise(a * frequency, b * frequency) * amplitude
      amplitude *= 0.5; frequency *= 2.1
    }
    field[k] = (layers.terrain ? noise(u * 0.012, v * 0.012) * 0.38 + reliefNoise(u * 0.07, v * 0.07) * 0.08 : 0)
      + Math.pow(ridge[k], 0.8) * (22 + 28 * crags) * (1 - valley[k] * 0.85)
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x, u = x / ratio, v = y / ratio
    // Lowlands stay quiet so watersheds, settlements and authored biomes read first.
    const fertility = noise(u * 0.012 + 11, v * 0.012) * 0.65 + noise(u * 0.045, v * 0.045) * 0.35
    let red = layers.terrain ? 212 - fertility * 24 : 224
    let green = layers.terrain ? 201 - fertility * 20 : 215
    let blue = layers.terrain ? 148 - fertility * 16 : 179
    let t = desert[k] * 0.95
    red += (218 - red) * t; green += (174 - green) * t; blue += (105 - blue) * t
    t = wet[k] * 0.82
    red += (91 - red) * t; green += (138 - green) * t; blue += (119 - blue) * t
    t = wood[k] * (0.55 + noise(u * 0.21, v * 0.21) * 0.25)
    red += (56 - red) * t; green += (91 - green) * t; blue += (61 - blue) * t
    const altitude = field[k]
    t = clamp((altitude - 10) / 25) * clamp(ridge[k] * 3)
    red += (148 - red) * t; green += (143 - green) * t; blue += (119 - blue) * t
    // Snow follows summit relief inside explicitly cold ranges, not latitude guesses.
    t = clamp((altitude - 17 - noise(u * 0.1, v * 0.1) * 4) / 6) * clamp(cold[k] * 3)
    red += (235 - red) * t; green += (238 - green) * t; blue += (221 - blue) * t
    const dx = (field[y * w + Math.min(w - 1, x + 1)] - field[y * w + Math.max(0, x - 1)]) * ratio
    const dy = (field[Math.min(h - 1, y + 1) * w + x] - field[Math.max(0, y - 1) * w + x]) * ratio
    const normal = Math.sqrt(dx * dx + dy * dy + 2.6)
    const light = (-dx * 0.62 - dy * 0.54 + 1.3) / normal
    const shade = clamp(light * 0.6 + 0.49, 0.46, 1.22)
    const grain = (noise(u * 1.7, v * 1.7) - 0.5) * 5
    pixels.data[k * 4] = clamp(red * shade + grain, 0, 255)
    pixels.data[k * 4 + 1] = clamp(green * shade + grain, 0, 255)
    pixels.data[k * 4 + 2] = clamp(blue * shade + grain, 0, 255)
    pixels.data[k * 4 + 3] = 255
  }
  c.putImageData(pixels, 0, 0)
  c.scale(ratio, ratio)
  if (layers.terrain) {
    // Fine leeward dune strokes, restricted to the authored desert mask.
    const dunes = seedRandom(seed + '-dunes')
    for (let y = 4; y < g.height; y += 5) for (let x = 4; x < g.width; x += 9) {
      const u = x + dunes() * 8, v = y + dunes() * 4
      const k = Math.min(h - 1, Math.floor(v * ratio)) * w + Math.min(w - 1, Math.floor(u * ratio))
      if (desert[k] < 0.7 || dunes() > 0.65) continue
      c.beginPath(); c.moveTo(u - 3, v + 1); c.quadraticCurveTo(u, v - 2.5, u + 4, v)
      c.strokeStyle = '#946a394a'; c.lineWidth = 0.45; c.stroke()
    }
  }
  if (layers.forests) {
    const trees = seedRandom(seed + '-canopy')
    for (let y = 2; y < g.height; y += 5) for (let x = 2; x < g.width; x += 5) {
      const u = x + trees() * 4, v = y + trees() * 4
      const k = Math.min(h - 1, Math.floor(v * ratio)) * w + Math.min(w - 1, Math.floor(u * ratio))
      if (trees() > wood[k] * (0.55 + noise(u * 0.08, v * 0.08) * 0.45) || ridge[k] > 0.74) continue
      const height = 2.5 + trees() * 3.5, width = height * 0.6
      c.fillStyle = '#293f3340'; c.beginPath(); c.ellipse(u + 1.5, v + 1, width, width * 0.4, -0.3, 0, Math.PI * 2); c.fill()
      const fill = c.createLinearGradient(u - width, v - height, u + width, v)
      fill.addColorStop(0, '#8b9f55'); fill.addColorStop(0.4, '#567a42'); fill.addColorStop(1, '#2e5139')
      c.fillStyle = fill
      if (trees() < 0.65) c.fill(line([[u, v - height], [u - width, v], [u, v - 0.6], [u + width, v]], true))
      else { c.beginPath(); c.ellipse(u, v - height * 0.45, width * 0.9, height * 0.6, 0, 0, Math.PI * 2); c.fill() }
    }
  }
  return canvas
}
