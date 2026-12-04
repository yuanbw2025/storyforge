import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
/**
 * 多格式文档文本抽取器
 *
 * 支持 txt / md / csv / pdf / docx / xlsx；旧格式的文本投影保持不变。
 * .doc（Word 97-2003 二进制格式）mammoth 不支持，会抛明确错误提示用户转成 .docx。
 *
 * 所有大小限制是「本地文件大小上限」，与 AI 一次处理能力无关——
 * 大 txt/md 由文档导入入口按窗口读取；正式 AI 请求按完整分块核对预算，不截断原文。
 */
// Vite URL import — pdfjs 的 worker 必须走 URL 引入（仅 URL 字符串，不进主包）
import { parseCsvGridV1, type CsvGridV1 } from './import/csv-grid'
import { XLSX_MAX_FILE_BYTES_V1 } from './import/xlsx-text'
import type { DocxStructureV1 } from './import/docx-structure'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url'

// pdfjs / mammoth 体积大（~870KB）且仅在用户导入文件时才需要，改为动态导入按需加载，
// 不进首屏主包。下面在解析函数内 await import。

/** 各文件类型的本地大小限制（单位字节） */
export const FILE_SIZE_LIMITS = {
  txt: null, // No fixed text-size admission quota.
  md: null,
  csv:  2 * 1024 * 1024,  // 2 MB
  pdf: 20 * 1024 * 1024,  // 20 MB —— pdfjs 能吃更大，但 20M 以上浏览器内抽文本很慢
  docx: 10 * 1024 * 1024, // 10 MB
  xlsx: XLSX_MAX_FILE_BYTES_V1,
} as const

export type SupportedExt = keyof typeof FILE_SIZE_LIMITS

/** 列表里面明确告诉用户 `.doc` 不行 */
export const UNSUPPORTED_EXTS = ['doc'] as const

/** 浏览器 <input accept> 字符串 */
export const ACCEPT_ATTR = '.txt,.md,.csv,.pdf,.docx,.xlsx'

/** 人类可读的大小说明（给 UI 用） */
export const FILE_LIMIT_HINTS: Array<{ ext: string; label: string; mb: number | null }> = [
  { ext: 'txt',  label: '纯文本',   mb: null },
  { ext: 'md',   label: 'Markdown', mb: null },
  { ext: 'csv',  label: 'CSV',      mb: FILE_SIZE_LIMITS.csv  / 1024 / 1024 },
  { ext: 'pdf',  label: 'PDF',      mb: FILE_SIZE_LIMITS.pdf  / 1024 / 1024 },
  { ext: 'docx', label: 'Word',     mb: FILE_SIZE_LIMITS.docx / 1024 / 1024 },
  { ext: 'xlsx', label: 'Excel / WPS 表格', mb: FILE_SIZE_LIMITS.xlsx / 1024 / 1024 },
]

export interface ExtractResult {
  text: string
  /** 源文件字符数（未截断） */
  rawChars: number
  /** 对于 PDF 会返回页数；docx 返回 undefined */
  pageCount?: number
  /** 032-L1-a：显式的文本层状态。`empty` 表示源文件给不出可复制正文
   * （扫描件 PDF／空 docx），必须由调用方拦截，不得当作解析成功继续送模型。 */
  status: ExtractStatusV1
  warnings: ExtractWarningV1[]
  /** 判定依据，供报告展示"为什么判为不可解析"，阈值与实测值同源。 */
  diagnostics: ExtractDiagnosticsV1
  /** 032-L1-c：仅 csv 扩展名且 status===ok 时填入；纯只读对照侧车，不参与 AI/adopt/persistence。 */
  csvGrid?: CsvGridV1
  /** Read-only Word structure evidence; never substitutes for the frozen text. */
  docxStructure?: DocxStructureV1
  /** 新格式的保真边界，必须随抽取结果展示给作者。 */
  formatNotices?: string[]
  sheetCount?: number
}

/** 032-L1-a 阈值：PDF 全篇非空白字符下限。低于此值视为"没有可复制文本层"
 * （典型：仅页脚/水印的扫描件），而不是"内容很短"。 */
export const TEXT_LAYER_MIN_TOTAL_UNITS_V1 = 32
/** 032-L1-a 阈值：单页非空白字符下限。低于此值的页记为 sparse 页，
 * 不作为空白判定的唯一依据，但会进报告，避免"有文字层却几乎读不到"。 */
export const TEXT_LAYER_SPARSE_PAGE_UNITS_V1 = 8
/** 032-L1-a 固定文案：作者侧必须看到的同一句话，不在组件里各写一份。 */
export const NO_TEXT_LAYER_NOTICE_V1 = '未识别到可复制文本，已保留原件；请另附可复制文本或人工录入'

export type ExtractStatusV1 = 'ok' | 'empty'
export type ExtractWarningV1 =
  | 'pdf-text-layer-empty' | 'pdf-text-layer-sparse'
  | 'docx-text-empty' | 'docx-text-sparse'
  | 'plain-text-empty'

export interface ExtractDiagnosticsV1 {
  /** 非空白字符数（不含空格/换行/制表）。 */
  nonWhitespaceUnits: number
  thresholdUnits: number
  /** 0-based 稀疏页序号（仅 PDF）。 */
  sparsePages: number[]
}

export function countNonWhitespaceUnitsV1(text: string): number {
  return text.replace(/\s+/g, '').length
}

/** 纯判定：把"抽出来的文本"分成 ok / empty，并给出可展示的警告。
 * 只做状态判定，不改文本、不截断、不重排。 */
export function assessExtractionQualityV1(input: {
  format: 'plain' | 'pdf' | 'docx'
  text: string
  pages?: readonly string[]
}): { status: ExtractStatusV1; warnings: ExtractWarningV1[]; diagnostics: ExtractDiagnosticsV1 } {
  const warnings: ExtractWarningV1[] = []
  if (input.format === 'pdf') {
    const pages = input.pages ?? []
    const counts = pages.map(page => countNonWhitespaceUnitsV1(page))
    const total = counts.reduce((sum, count) => sum + count, 0)
    const sparsePages = counts.flatMap((count, index) => (count < TEXT_LAYER_SPARSE_PAGE_UNITS_V1 ? [index] : []))
    // 全篇低于下限：视为没有文本层（扫描件），不当作"短文档"。
    if (total < TEXT_LAYER_MIN_TOTAL_UNITS_V1) warnings.push('pdf-text-layer-empty')
    else if (sparsePages.length) warnings.push('pdf-text-layer-sparse')
    return {
      status: total < TEXT_LAYER_MIN_TOTAL_UNITS_V1 ? 'empty' : 'ok',
      warnings,
      diagnostics: { nonWhitespaceUnits: total, thresholdUnits: TEXT_LAYER_MIN_TOTAL_UNITS_V1, sparsePages },
    }
  }
  const units = countNonWhitespaceUnitsV1(input.text)
  if (input.format === 'docx') {
    if (units === 0) warnings.push('docx-text-empty')
    else if (units < TEXT_LAYER_MIN_TOTAL_UNITS_V1) warnings.push('docx-text-sparse')
    return { status: units === 0 ? 'empty' : 'ok', warnings, diagnostics: { nonWhitespaceUnits: units, thresholdUnits: TEXT_LAYER_MIN_TOTAL_UNITS_V1, sparsePages: [] } }
  }
  // 纯文本类（txt/md/csv）：只有真的空文件才算 empty；短文本保持既有可用行为。
  if (units === 0) warnings.push('plain-text-empty')
  return { status: units === 0 ? 'empty' : 'ok', warnings, diagnostics: { nonWhitespaceUnits: units, thresholdUnits: 0, sparsePages: [] } }
}

/** 报告行：固定文案 + 文件名/大小/页数/状态，四项都来自同一次抽取。 */
export function textLayerReportLineV1(input: {
  filename: string; sizeBytes: number; pageCount?: number; status: ExtractStatusV1
}): string {
  const mb = (input.sizeBytes / 1024 / 1024).toFixed(2)
  const pages = input.pageCount == null ? '' : ` · ${input.pageCount} 页`
  const status = input.status === 'empty' ? '无可复制文本' : '可解析'
  return `${NO_TEXT_LAYER_NOTICE_V1}（文件 ${input.filename || '未命名'} · ${mb} MB${pages} · 状态 ${status}）`
}

/** 统一入口：给一个 File，返回提取到的纯文本 */
export async function extractTextFromFile(file: File, options: { signal?: AbortSignal; includeDocxStructure?: boolean } = {}): Promise<ExtractResult> {
  const extRaw = file.name.split('.').pop()?.toLowerCase() || ''
  options.signal?.throwIfAborted()

  if (extRaw === 'xls' || extRaw === 'xlsm' || extRaw === 'xlsb') {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_753658f8eb0e4fecc4606c89", `.${sfErrorP02} 暂不支持，请在 Excel / WPS 中另存为无宏 .xlsx 后上传；原文件未改动。`, {p0: sfErrorP02}))(`${(extRaw)}`)
  }

  // 明确不支持的
  if ((UNSUPPORTED_EXTS as readonly string[]).includes(extRaw)) {
    throw new Error(
      `.${extRaw} 是 Word 97-2003 二进制格式，纯前端无法解析。` +
      `请用 Word / WPS 另存为 .docx 后再上传。`,
    )
  }

  // 不认识的
  if (!(extRaw in FILE_SIZE_LIMITS)) {
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_b90783eb4872d35b957a1b80", `不支持的文件格式：.${sfErrorP0}。当前支持：${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(extRaw)}`, `${(ACCEPT_ATTR)}`)
  }

  const ext = extRaw as SupportedExt
  const limit = FILE_SIZE_LIMITS[ext]
  if (limit !== null && file.size > limit) {
    const limitMB = (limit / 1024 / 1024).toFixed(1)
    const actualMB = (file.size / 1024 / 1024).toFixed(2)
    throw new Error(
      `.${ext} 文件最大 ${limitMB} MB，当前 ${actualMB} MB。` +
      `请先压缩或只截取需要的部分。`,
    )
  }

  switch (ext) {
    case 'txt':
    case 'md':
    case 'csv': {
      const text = await file.text()
      const assessment = assessExtractionQualityV1({ format: 'plain', text })
      // 文本逐字保留；只追加显式状态，不改内容与长度口径。
      const base = { text, rawChars: text.length, ...assessment }
      // 032-L1-c：仅 CSV、且文本层非 empty 时追加只读侧车；不改变 plainText/adopt/AI 链。
      if (ext === 'csv' && assessment.status === 'ok') {
        return { ...base, csvGrid: parseCsvGridV1(text) }
      }
      return base
    }
    case 'pdf':  return extractPdf(file, options.signal)
    case 'docx': return extractDocx(file, options.signal, options.includeDocxStructure === true)
    case 'xlsx': {
      const { extractXlsxTextV1 } = await import('./import/xlsx-text')
      const result = await extractXlsxTextV1(file, options.signal)
      return { text: result.text, rawChars: result.text.length, sheetCount: result.sheetCount,
        formatNotices: [result.notice], ...assessExtractionQualityV1({ format: 'plain', text: result.hasContent ? result.text : '' }) }
    }
  }
}

async function extractPdf(file: File, signal?: AbortSignal): Promise<ExtractResult> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  const buf = await file.arrayBuffer()
  signal?.throwIfAborted()
  const task = pdfjs.getDocument({ data: buf })
  let disposal: Promise<void> | undefined, failed = false, failure: unknown, result: ExtractResult | undefined
  const dispose = () => disposal ??= task.destroy()
  const abort = () => { void dispose().catch(() => undefined) }
  signal?.addEventListener('abort', abort, { once: true })
  try {
    signal?.throwIfAborted()
    const pdf = await task.promise
    const pages: string[] = []
    for (let i = 1; i <= pdf.numPages; i++) {
      signal?.throwIfAborted()
      const page = await pdf.getPage(i)
      try {
        const content = await page.getTextContent()
        signal?.throwIfAborted()
        // Preserve the existing projection: old frozen session hashes depend on it.
        pages.push(content.items.map(it => ('str' in it ? it.str : '')).join(' '))
      } finally { page.cleanup() }
    }
    const text = pages.join('\n\n')
    result = { text, rawChars: text.length, pageCount: pdf.numPages,
      formatNotices: ['PDF 仅提取可复制文字；多栏阅读顺序、表格结构、图片和排版请对照原件。扫描页不自动 OCR，不保证逐字保真。'],
      ...assessExtractionQualityV1({ format: 'pdf', text, pages }) }
  } catch (cause) {
    failed = true
    failure = signal?.aborted ? signal.reason : cause
  } finally {
    signal?.removeEventListener('abort', abort)
    try { await dispose() } catch (cause) { if (!failed) { failed = true; failure = cause } }
  }
  if (failed) throw failure
  return result!
}

async function extractDocx(file: File, signal?: AbortSignal, includeStructure = false): Promise<ExtractResult> {
  const mammoth = (await import('mammoth')).default
  const buf = await file.arrayBuffer()
  // mammoth.extractRawText 返回纯文本（不带样式）
  signal?.throwIfAborted()
  const { value, messages = [] } = await mammoth.extractRawText({ arrayBuffer: buf })
  signal?.throwIfAborted()
  const base = { text: value, rawChars: value.length, ...assessExtractionQualityV1({ format: 'docx', text: value }) }
  const notices = messages.map(message => `Word 转换提示：${message.message}`)
  if (base.status === 'empty' || !includeStructure) return { ...base, formatNotices: notices }
  const { projectDocxStructureV1, DOCX_STRUCTURE_NOTICE_V1 } = await import('./import/docx-structure')
  try {
    const converted = await mammoth.convertToHtml({ arrayBuffer: buf }, {
      includeEmbeddedStyleMap: false, ignoreEmptyParagraphs: false, externalFileAccess: false,
      // A structural preview must not decode or embed document media.
      convertImage: mammoth.images.imgElement(async () => ({ src: '' })),
    })
    signal?.throwIfAborted()
    const conversionNotices = [...new Set([...notices, ...converted.messages.map(message => `Word 转换提示：${message.message}`)])]
    return { ...base, docxStructure: projectDocxStructureV1(converted.value, conversionNotices), formatNotices: [DOCX_STRUCTURE_NOTICE_V1, ...conversionNotices] }
  } catch (cause) {
    signal?.throwIfAborted()
    const formatNotices = [DOCX_STRUCTURE_NOTICE_V1, ...notices, `Word 结构对照未能生成：${cause instanceof Error ? cause.message : String(cause)}。原纯文本未改动，请对照原件。`]
    return { ...base, docxStructure: { blocks: [], notices: formatNotices }, formatNotices }
  }
}
