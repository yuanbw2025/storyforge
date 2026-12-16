import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { FeedbackError } from '../../i18n/client-feedback'
import { imageSize } from 'image-size'

export const MAX_FEEDBACK_IMAGES = 3
export const MAX_FEEDBACK_IMAGE_BYTES = 2 * 1024 * 1024
export const MAX_FEEDBACK_TOTAL_BYTES = 4 * 1024 * 1024
export interface FeedbackImage {
  name: string
  mime: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
  data: string
}
export function imageFormat(bytes: Uint8Array): FeedbackImage['mime'] | undefined {
  if (bytes.length >= 24 && [137,80,78,71,13,10,26,10].every((v, i) => bytes[i] === v)
    && String.fromCharCode(...bytes.slice(12, 16)) === 'IHDR') return 'image/png'
  if (bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    && bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217) return 'image/jpeg'
  const head = String.fromCharCode(...bytes.slice(0, 12))
  if (bytes.length >= 14 && /^(GIF87a|GIF89a)/.test(head) && bytes[bytes.length - 1] === 59) return 'image/gif'
  if (bytes.length >= 16 && head.startsWith('RIFF') && head.slice(8) === 'WEBP'
    && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) + 8 === bytes.length) return 'image/webp'
}
export function feedbackImageBytes(image: FeedbackImage): number { return Math.floor(image.data.length * 3 / 4) - (image.data.endsWith('==') ? 2 : image.data.endsWith('=') ? 1 : 0) }

export async function readFeedbackImages(files: readonly File[], existing: readonly FeedbackImage[] = []) {
  if (existing.length + files.length > MAX_FEEDBACK_IMAGES) throw new SfProjectCopyError("/source_74d44f674cc842132612085b", '最多附带 3 张截图。')
  const totalBytes = existing.reduce((sum, row) => sum + feedbackImageBytes(row), 0) + files.reduce((sum, file) => sum + file.size, 0)
  if (totalBytes > MAX_FEEDBACK_TOTAL_BYTES) throw new SfProjectCopyError("/source_93fe6a0ddc7d5d88c45dc567", '截图合计不能超过 4 MB。')
  return Promise.all(files.map((file, index) => readFeedbackImage(file, existing.length + index)))
}

export async function readFeedbackImage(file: File, index: number): Promise<FeedbackImage> {
  if (!file.size || file.size > MAX_FEEDBACK_IMAGE_BYTES) throw new FeedbackError('imageSize')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const mime = imageFormat(bytes)
  if (!mime || (file.type && file.type !== mime)) throw new FeedbackError('imageFormat')
  // Bound the declared pixel allocation before the browser decoder runs.
  let dimensions: ReturnType<typeof imageSize>
  try { dimensions = imageSize(bytes) } catch { throw new FeedbackError('imageHeader') }
  const formats: Record<string, FeedbackImage['mime']> = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }
  if (formats[dimensions.type ?? ''] !== mime || !Number.isSafeInteger(dimensions.width) || !Number.isSafeInteger(dimensions.height)
    || dimensions.width <= 0 || dimensions.height <= 0 || dimensions.width * dimensions.height > 40_000_000) throw new FeedbackError('imageDimensions')
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192))
  const data = btoa(binary)
  // Decode locally before accepting. Neither paste nor preview sends a request.
  if (typeof createImageBitmap === 'function') {
    const decoded = await createImageBitmap(new Blob([bytes], { type: mime })).catch(() => { throw new FeedbackError('imageDecode') })
    const valid = decoded.width > 0 && decoded.height > 0 && decoded.width * decoded.height <= 40_000_000
    decoded.close()
    if (!valid) throw new FeedbackError('imagePixels')
  } else {
    const preview = new Image()
    if (typeof preview.decode !== 'function') throw new FeedbackError('imageBrowser')
    preview.src = `data:${mime};base64,${data}`
    await preview.decode().catch(() => { throw new FeedbackError('imageDecode') })
    if (!preview.naturalWidth || !preview.naturalHeight || preview.naturalWidth * preview.naturalHeight > 40_000_000) throw new FeedbackError('imageDimensions')
  }
  const extension = mime === 'image/jpeg' ? 'jpg' : mime.slice(6)
  return { name: `screenshot-${index + 1}.${extension}`, mime, data }
}
