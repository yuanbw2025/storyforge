import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
export const CHARACTER_ALPHA_MATTING_ID_V1 = 'storyforge.character-alpha.edge-connected.v2'
export const DECLARED_MAGENTA_ALPHA_MATTING_ID_V1 = 'storyforge.character-alpha.declared-magenta.v1'
export const DECLARED_MAGENTA_PIXEL_LIMIT_V1 = 4 * 1024 * 1024

export interface CharacterAlphaMattingResultV1 {
  data: ArrayBuffer
  width: number
  height: number
  changed: boolean
  removedPixelRatio: number
  mattingId: typeof CHARACTER_ALPHA_MATTING_ID_V1
}

interface RgbaRasterV1 {
  width: number
  height: number
  data: Uint8ClampedArray
  /** Explicit provider contract: the reserved backdrop colour is not subject paint. */
  reservedMagentaBackdrop?: boolean
}

function removeTransparentMagentaFringe(data: Uint8ClampedArray, width: number, height: number): number {
  const pixelCount = width * height
  const transparent = new Uint8Array(pixelCount)
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    if (data[pixel * 4 + 3] < 32) transparent[pixel] = 1
  }
  const magentaFringe = (pixel: number) => {
    const offset = pixel * 4
    const red = data[offset]
    const green = data[offset + 1]
    const blue = data[offset + 2]
    return data[offset + 3] > 0
      && red >= 140 && blue >= 140
      && Math.min(red, blue) - green >= 45
      && Math.abs(red - blue) <= 110
  }
  let removed = 0
  // Provider chroma-key halos are normally thin, but real 1K deliveries can
  // contain a 5–20px antialiased magenta band. Remove only magenta pixels that
  // remain connected to already transparent backdrop; this preserves an
  // interior costume colour while allowing the whole key-colour fringe to be
  // consumed instead of freezing a visibly contaminated cutout.
  const maximumPasses = 24
  for (let pass = 0; pass < maximumPasses; pass += 1) {
    const newlyTransparent: number[] = []
    for (let pixel = 0; pixel < pixelCount; pixel += 1) {
      if (transparent[pixel] || !magentaFringe(pixel)) continue
      const x = pixel % width
      const y = Math.floor(pixel / width)
      if ((x > 0 && transparent[pixel - 1])
        || (x + 1 < width && transparent[pixel + 1])
        || (y > 0 && transparent[pixel - width])
        || (y + 1 < height && transparent[pixel + width])) {
        newlyTransparent.push(pixel)
      }
    }
    if (newlyTransparent.length === 0) break
    for (const pixel of newlyTransparent) {
      transparent[pixel] = 1
      data[pixel * 4 + 3] = 0
      removed += 1
    }
  }
  return removed
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_f0ce0bf537e41cb99b17d176", `[product-character-alpha] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function squaredDistance(data: Uint8ClampedArray, offset: number, color: readonly number[]): number {
  const red = data[offset] - color[0]
  const green = data[offset + 1] - color[1]
  const blue = data[offset + 2] - color[2]
  return red * red + green * green + blue * blue
}

function borderOffsets(width: number, height: number): number[] {
  const offsets: number[] = []
  for (let x = 0; x < width; x += 1) {
    offsets.push(x * 4)
    if (height > 1) offsets.push(((height - 1) * width + x) * 4)
  }
  for (let y = 1; y < height - 1; y += 1) {
    offsets.push((y * width) * 4)
    if (width > 1) offsets.push((y * width + width - 1) * 4)
  }
  return offsets
}

function openForegroundMask(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  const eroded = new Uint8Array(mask.length)
  for (let y = radius; y < height - radius; y += 1) for (let x = radius; x < width - radius; x += 1) {
    let keep = true
    for (let dy = -radius; dy <= radius && keep; dy += 1) for (let dx = -radius; dx <= radius; dx += 1) {
      if (!mask[(y + dy) * width + x + dx]) { keep = false; break }
    }
    if (keep) eroded[y * width + x] = 1
  }
  const opened = new Uint8Array(mask.length)
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    let keep = false
    for (let dy = -radius; dy <= radius && !keep; dy += 1) for (let dx = -radius; dx <= radius; dx += 1) {
      const sampleX = x + dx; const sampleY = y + dy
      if (sampleX >= 0 && sampleX < width && sampleY >= 0 && sampleY < height
        && eroded[sampleY * width + sampleX]) { keep = true; break }
    }
    if (keep) opened[y * width + x] = 1
  }
  return opened
}

/**
 * Removes only backdrop-colored pixels connected to the canvas edge. This is
 * intentionally narrower than global chroma-keying: a white shirt or paper in
 * the middle of the character remains opaque because it is not edge-connected.
 */
export function matteEdgeConnectedCharacterBackdropV1(input: RgbaRasterV1): {
  data: Uint8ClampedArray
  removedPixelRatio: number
  alreadyTransparent: boolean
  changed: boolean
} {
  return matteCharacterBackdrop(input, false)
}

function matteCharacterBackdrop(input: RgbaRasterV1, strictReservedMagenta: boolean) {
  const { width, height } = input
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2
    || width > 10_000 || height > 10_000 || input.data.length !== width * height * 4) {
    fail(new SfProjectCopyText("/source_7842bb2d66c31d06a5dd0009",'RGBA 栅格无效'))
  }
  const data = new Uint8ClampedArray(input.data)
  let transparent = 0
  for (let offset = 3; offset < data.length; offset += 4) if (data[offset] < 250) transparent += 1
  if (transparent / (width * height) >= 0.001) {
    const removedFringe = removeTransparentMagentaFringe(data, width, height)
    return {
      data,
      removedPixelRatio: (transparent + removedFringe) / (width * height),
      alreadyTransparent: true,
      changed: removedFringe > 0,
    }
  }

  const borders = borderOffsets(width, height)
  const magenta = (offset: number) => strictReservedMagenta
    ? isDeclaredMagenta(data, offset)
    : Math.min(data[offset], data[offset + 2]) - data[offset + 1] > 55
      && Math.min(data[offset], data[offset + 2]) > 100
  const useReservedMagenta = input.reservedMagentaBackdrop === true
    && borders.filter(magenta).length / borders.length > 0.8
  const buckets = new Map<string, { count: number; red: number; green: number; blue: number }>()
  for (const offset of borders) {
    const key = `${data[offset] >> 4}:${data[offset + 1] >> 4}:${data[offset + 2] >> 4}`
    const current = buckets.get(key) ?? { count: 0, red: 0, green: 0, blue: 0 }
    current.count += 1
    current.red += data[offset]
    current.green += data[offset + 1]
    current.blue += data[offset + 2]
    buckets.set(key, current)
  }
  const ranked = [...buckets.values()].sort((left, right) => right.count - left.count)
  const palette: number[][] = []
  let covered = 0
  for (const bucket of ranked) {
    if (palette.length >= 4 || bucket.count / borders.length < 0.03) break
    palette.push([
      Math.round(bucket.red / bucket.count),
      Math.round(bucket.green / bucket.count),
      Math.round(bucket.blue / bucket.count),
    ])
    covered += bucket.count
    if (covered / borders.length >= 0.78) break
  }
  if (palette.length === 0 || covered / borders.length < 0.45) fail(new SfProjectCopyText("/source_c0543d6e6ccca509ff04e6d0",'边缘背景色不稳定，拒绝自动抠图'))

  const maximumDistanceSquared = 34 * 34
  const distanceAt = (pixelIndex: number) => {
    const offset = pixelIndex * 4
    return Math.min(...palette.map(color => squaredDistance(data, offset, color)))
  }
  const pixelCount = width * height
  const removed = new Uint8Array(pixelCount)
  const queue = new Uint32Array(pixelCount)
  let head = 0
  let tail = 0
  const enqueue = (pixelIndex: number) => {
    if (removed[pixelIndex] || distanceAt(pixelIndex) > maximumDistanceSquared) return
    removed[pixelIndex] = 1
    queue[tail++] = pixelIndex
  }
  for (const offset of borders) enqueue(offset / 4)
  while (head < tail) {
    const pixel = queue[head++]
    const x = pixel % width
    const y = Math.floor(pixel / width)
    if (x > 0) enqueue(pixel - 1)
    if (x + 1 < width) enqueue(pixel + 1)
    if (y > 0) enqueue(pixel - width)
    if (y + 1 < height) enqueue(pixel + width)
  }
  const edgeRemovedPixelRatio = tail / pixelCount
  if (edgeRemovedPixelRatio < 0.05 || edgeRemovedPixelRatio > 0.92) {
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_96cd2ec3c50da27eeedb3275",`自动抠图移除比例异常:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(edgeRemovedPixelRatio.toFixed(4))))
  }
  const edgeRemoved = removed.slice()
  // Agnes can paint thin checker/grid strokes that are detached from the
  // canvas edge. A small morphological opening removes those strokes without
  // globally keying neutral colours inside the character (shirts, paper, eyes).
  const foreground = new Uint8Array(pixelCount)
  for (let pixel = 0; pixel < pixelCount; pixel += 1) foreground[pixel] = removed[pixel] ? 0 : 1
  const openedForeground = openForegroundMask(foreground, width, height, Math.max(width, height) >= 640 ? 2 : 1)
  let finalRemoved = 0
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    if (!openedForeground[pixel] || (useReservedMagenta && magenta(pixel * 4))) {
      removed[pixel] = 1; finalRemoved += 1
    }
  }
  const removedPixelRatio = finalRemoved / pixelCount
  if (removedPixelRatio > 0.92) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_d4fe2fc7dbd313cd66db0b58",`自动去网格后主体占比异常:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(removedPixelRatio.toFixed(4))))
  }
  const opaqueDistance = 34
  const transparentDistance = 20
  for (let pixel = 0; pixel < pixelCount; pixel += 1) {
    if (!removed[pixel]) continue
    if (useReservedMagenta && magenta(pixel * 4)) { data[pixel * 4 + 3] = 0; continue }
    if (!edgeRemoved[pixel]) { data[pixel * 4 + 3] = 0; continue }
    const distance = Math.sqrt(distanceAt(pixel))
    data[pixel * 4 + 3] = distance <= transparentDistance
      ? 0
      : Math.round(Math.min(1, (distance - transparentDistance) / (opaqueDistance - transparentDistance)) * 255)
  }
  return { data, removedPixelRatio, alreadyTransparent: false, changed: true }
}

function isDeclaredMagenta(data: Uint8ClampedArray, offset: number) {
  return data[offset] >= 230 && data[offset + 1] <= 25 && data[offset + 2] >= 230
    && Math.abs(data[offset] - data[offset + 2]) <= 25
}

/** Pure pixels, without production or adoption authority. This explicit mode
 * never guesses another backdrop or treats transparent padding as a cutout.
 * A caller must prove the frozen reservation before invoking it. */
export function matteDeclaredMagentaCharacterBackdropV1(input: RgbaRasterV1) {
  const { width, height, data } = input
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2
    || width > 10_000 || height > 10_000 || width * height > DECLARED_MAGENTA_PIXEL_LIMIT_V1
    || data.length !== width * height * 4) fail(new SfProjectCopyText("/source_b5a56b447a4c807b787f4ae7",'声明底色加工的 RGBA 栅格或像素上限无效'))
  for (let offset = 3; offset < data.length; offset += 4) {
    if (data[offset] !== 255) fail(new SfProjectCopyText("/source_456d19790fefce6da90c7c93",'声明底色加工只接受不透明原图；已有或混合 alpha 须使用明确的其他配方'))
  }
  const borders = borderOffsets(width, height)
  const reservedBorderRatio = borders.filter(offset => isDeclaredMagenta(data, offset)).length / borders.length
  if (reservedBorderRatio < 0.95) {
    fail(((sfDetailP03)=>new SfProjectCopyText("/source_c819900b3c1e7f1f11241b0c",`原图边缘不符合已声明的纯品红保留底色（边缘精确色键覆盖率 ${sfDetailP03}，要求至少 0.9500）`,{p0:sfDetailP03}))(sfCopyParameter(reservedBorderRatio.toFixed(4))))
  }
  const result = matteCharacterBackdrop({ ...input, reservedMagentaBackdrop: true }, true)
  let clearedPixelCount = 0, translucentPixelCount = 0, opaquePixelCount = 0
  for (let offset = 3; offset < result.data.length; offset += 4) {
    const alpha = result.data[offset]
    if (alpha === 0) clearedPixelCount += 1
    else if (alpha === 255) opaquePixelCount += 1
    else translucentPixelCount += 1
  }
  if (!clearedPixelCount || !opaquePixelCount) fail(new SfProjectCopyText("/source_14d2e630d3169000295a77f3",'声明底色加工缺少实际透明背景或保留主体'))
  return { ...result, algorithm: DECLARED_MAGENTA_ALPHA_MATTING_ID_V1, reservedBorderRatio,
    clearedPixelCount, translucentPixelCount, opaquePixelCount }
}

async function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new SfProjectCopyError("/source_cd980495dd0c017515a4cae6", '[product-character-alpha] PNG 编码失败')),
    'image/png',
  ))
}

/** Browser-only governed post-process used before character media is frozen. */
export async function ensureGeneratedCharacterAlphaV1(data: ArrayBuffer, mimeType: string, reservedMagentaBackdrop = false): Promise<CharacterAlphaMattingResultV1> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) fail(new SfProjectCopyText("/source_a27738400c761f6928129a9d",'输入 MIME 不支持抠图'))
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') fail(new SfProjectCopyText("/source_b3f28eac22054fff5ffd9218",'浏览器图片抠图能力不可用'))
  const bitmap = await createImageBitmap(new Blob([data], { type: mimeType }))
  try {
    if (bitmap.width < 2 || bitmap.height < 2 || bitmap.width > 10_000 || bitmap.height > 10_000) {
      fail(new SfProjectCopyText("/source_fa964dbcde04c18ba1eeaeff",'解码图片尺寸无效'))
    }
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) fail(new SfProjectCopyText("/source_00c1d64c8e431b02c4725e4a",'Canvas 2D 不可用'))
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height)
    const matte = matteEdgeConnectedCharacterBackdropV1({
      width: bitmap.width, height: bitmap.height, data: pixels.data, reservedMagentaBackdrop,
    })
    if (matte.alreadyTransparent && !matte.changed) return {
      data: data.slice(0), width: bitmap.width, height: bitmap.height,
      changed: false, removedPixelRatio: matte.removedPixelRatio,
      mattingId: CHARACTER_ALPHA_MATTING_ID_V1,
    }
    pixels.data.set(matte.data)
    context.putImageData(pixels, 0, 0)
    const encoded = await (await canvasBlob(canvas)).arrayBuffer()
    return {
      data: encoded, width: bitmap.width, height: bitmap.height,
      changed: true, removedPixelRatio: matte.removedPixelRatio,
      mattingId: CHARACTER_ALPHA_MATTING_ID_V1,
    }
  } finally {
    bitmap.close()
  }
}
