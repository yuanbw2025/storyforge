import { ProjectCopyError } from '../../i18n/project-copy-value'
export const PASTED_IMPORT_FILENAME_V1 = '粘贴内容.txt'

export function createPastedImportFileV1(text: string, filename = PASTED_IMPORT_FILENAME_V1): File {
  if (!text.trim()) throw new ProjectCopyError('/source_de0becb684968c676b7cfc4f', '粘贴的原文没有可用文字。')
  if (/\p{Surrogate}/u.test(text)) throw new ProjectCopyError('/source_5838764204ed82dca8f986d2', '粘贴的原文包含不完整的 Unicode 字符。')
  return new File([text], filename, { type: 'text/plain;charset=utf-8' })
}

/** A leading U+FEFF in pasted text is content. Keep it when restoring the UTF-8 archive. */
export async function readPastedImportTextV1(blob: Blob, signal?: AbortSignal): Promise<string> {
  signal?.throwIfAborted()
  const bytes = await blob.arrayBuffer()
  signal?.throwIfAborted()
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
}
