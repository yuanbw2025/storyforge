const coverTypes = ['image/png', 'image/jpeg', 'image/webp']

export async function prepareManualWorkCover(file: File) {
  if (!coverTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('请选择 5 MB 以内的 PNG、JPEG 或 WebP。')
  }
  const bitmap = await createImageBitmap(file)
  const { width, height } = bitmap
  bitmap.close()
  if (width * height > 20_000_000) throw new Error('图片尺寸过大，请缩小到 2000 万像素以内。')
  const image = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.onabort = () => reject(new Error('图片读取中断'))
    reader.readAsDataURL(file)
  })
  return { image, width, height }
}

export function readManualWorkCoverBytes(image: string) {
  const parts = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(image)
  if (!parts) throw new Error('原生封面格式无效。')
  return new Blob([Uint8Array.from(atob(parts[2]), character => character.charCodeAt(0))], { type: parts[1] })
}
