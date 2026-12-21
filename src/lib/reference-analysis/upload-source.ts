import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { openImportBlobTextSourceV1 } from '../import/blob-text-source'
import type { ReferenceSourceChunkPlanV1, ReferenceSourceReaderV1 } from './source-storage'

// This is an IO/storage window, not an AI token budget. The original adaptive
// reference request planner still sizes every model request independently.
const WINDOW_CHARS = 512 * 1024

export async function planReferenceUploadSourceV1(blob: Blob, options: {
  locale?: LangCode
  signal?: AbortSignal
  onProgress?: (readBytes: number, totalBytes: number) => void
} = {}) {
  const source = await openImportBlobTextSourceV1(blob, options)
  if (!source.hasText) throw new SfProjectCopyError("/source_b28abd77b8a029b1093a9e88", '文件内容为空')
  const chunks: ReferenceSourceChunkPlanV1[] = []
  for (let startChar = 0; startChar < source.totalChars;) {
    options.signal?.throwIfAborted()
    let endChar = Math.min(startChar + WINDOW_CHARS, source.totalChars)
    if (endChar < source.totalChars) {
      const boundary = await source.read(endChar - 1, endChar + 1, options.signal)
      // Keep a CRLF and a supplementary Unicode character in one stored range.
      const lead = boundary.charCodeAt(0), tail = boundary.charCodeAt(1)
      if (boundary === '\r\n' || (lead >= 0xd800 && lead <= 0xdbff && tail >= 0xdc00 && tail <= 0xdfff)) endChar--
    }
    chunks.push({ index: chunks.length, startChar, endChar, charCount: endChar - startChar,
      label: ((p0) => formatProjectCopyText(options.locale, '/source_175d1d687a707a5c3eea3bb8', `第 ${p0} 块`, { p0 }))(`${(chunks.length + 1)}`) })
    startChar = endChar
  }
  const sourceReader: ReferenceSourceReaderV1 = {
    chunks,
    async read(index) {
      const chunk = chunks[index]
      if (!chunk || chunk.index !== index) return undefined
      return source.read(chunk.startChar, chunk.endChar, options.signal)
    },
  }
  return { totalChars: source.totalChars, fileHash: source.fileHash, sourceReader }
}
