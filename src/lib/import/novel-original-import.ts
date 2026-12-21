import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ImportBlobTextSourceV1 } from './blob-text-source'
import { splitDocumentChapters } from './chunker'
import { PASTED_IMPORT_FILENAME_V1 } from './pasted-text-source'

/** Deterministic author import. This never invokes the semantic parse pipeline.
 * The existing allocator remains the sole atomic chapter/outline writer. */
export async function prepareOriginalNovelImportV1(input: {
  filename: string
  rawText: string
  blobTextSource: ImportBlobTextSourceV1 | null
  signal?: AbortSignal
}) {
  input.signal?.throwIfAborted()
  if (input.filename && !/\.(txt|md)$/i.test(input.filename))
    throw new SfProjectCopyError("/source_6389a3aa7b244a642c2eb243", '原文落章接受 TXT、Markdown 或粘贴文本；其它格式请先核对抽取结果，再以纯文本导入。')
  const total = input.blobTextSource?.totalChars ?? input.rawText.length
  const text = input.blobTextSource ? await input.blobTextSource.read(0, total, input.signal) : input.rawText
  input.signal?.throwIfAborted()
  if (!text.trim() || text.length !== total) throw new SfProjectCopyError("/source_73431b5e4a609d7812bd017e", '原文为空或读取不完整；未创建作品。')
  const filename = input.filename || PASTED_IMPORT_FILENAME_V1
  return { text, filename, title: input.filename.replace(/\.(txt|md)$/i, '') || getProjectCopy().text('/source_e39463e14ab6b9a11d86454b'),
    chapterCount: splitDocumentChapters(text).length }
}
