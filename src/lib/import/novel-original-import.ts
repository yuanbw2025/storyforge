import type { ImportBlobTextSourceV1 } from './blob-text-source'
import { splitDocumentChapters } from './chunker'
import { IMPORTED_NOVEL_MAX_CHARS_V1 } from '../workspace/novel-original-contract'

/** Deterministic author import. This never invokes the semantic parse pipeline.
 * Limit before decoding a large-file preview; the existing allocator remains
 * the sole atomic chapter/outline writer. */
export async function prepareOriginalNovelImportV1(input: {
  filename: string
  rawText: string
  blobTextSource: ImportBlobTextSourceV1 | null
  signal?: AbortSignal
}) {
  input.signal?.throwIfAborted()
  if (input.filename && !/\.(txt|md)$/i.test(input.filename))
    throw new Error('原文落章接受 TXT、Markdown 或粘贴文本；其它格式请先核对抽取结果，再以纯文本导入。')
  const total = input.blobTextSource?.totalChars ?? input.rawText.length
  if (total > IMPORTED_NOVEL_MAX_CHARS_V1) throw new Error('原文落章目前最多 500 万字符；未创建作品。')
  const text = input.blobTextSource ? await input.blobTextSource.read(0, total, input.signal) : input.rawText
  input.signal?.throwIfAborted()
  if (!text.trim() || text.length !== total) throw new Error('原文为空或读取不完整；未创建作品。')
  const filename = input.filename || '粘贴内容.txt'
  return { text, filename, title: input.filename.replace(/\.(txt|md)$/i, '') || '导入的长篇',
    chapterCount: splitDocumentChapters(text).length }
}
