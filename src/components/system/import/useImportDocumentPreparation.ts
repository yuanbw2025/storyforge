import { useNullableProjectMessageState, preserveProjectUiMessage } from '../../../i18n/project-message-state'
import { ProjectCopyText } from '../../../i18n/project-copy-value'
import { useTranslation } from '../../../i18n'
import { useProjectCopy } from '../../../i18n/project-copy-react'
import { formatNumber } from '../../../i18n/format'
import { useEffect, useMemo, useRef, useState } from 'react'
import { extractTextFromFile, importFormatNotice, textLayerReportMessageV1, type ExtractResult } from '../../../lib/doc-parser'
import type { CsvGridV1 } from '../../../lib/import/csv-grid'
import type { DocxStructureV1 } from '../../../lib/import/docx-structure'
import { publishCsvGridViewV1 } from './ImportDocOverview'
import { chunkDocument, type ChunkPlan } from '../../../lib/import/chunker'
import { detectVolumeStructure, type VolumeDetectResult } from '../../../lib/import/volume-detector'
import { createPastedImportFileV1 } from '../../../lib/import/pasted-text-source'

import { isLargeImportTextFileV1, openImportBlobTextSourceV1, type ImportBlobTextSourceV1 } from '../../../lib/import/blob-text-source'

const DEFAULT_CHUNK_SIZE = 50000

type ImportProgress = { percent: number }
  | { bytes: number; totalChars: number }
  | { bytes: number } & Pick<ExtractResult, 'rawChars' | 'pageCount' | 'sheetCount' | 'formatNotices' | 'warnings'>

/** 032-L1-a：准备阶段遇到"没有可复制文本"时的显式状态。
 * 只拦截进入分块/候选/adopt，不改抽取文本、不改上限、不碰原件存档路径。 */
export interface TextLayerBlockedV1 {
  filename: string
  sizeBytes: number
  pageCount?: number
  sheetCount?: number
  status: 'empty'
  warnings: ExtractResult['warnings']
}

export default function useImportDocumentPreparation() {
  const { lang } = useTranslation()
  const copy = useProjectCopy()
  const [blobTextSource, setBlobTextSource] = useState<ImportBlobTextSourceV1 | null>(null)
  const readController = useRef<AbortController | null>(null)
  const [filename, setFilename] = useState('')
  const [rawText, setRawText] = useState('')
  const [fileError, setFileError] = useNullableProjectMessageState(null)
  const [loadingFile, setLoadingFile] = useState(false)
  const [progress, setExtractInfo] = useState<ImportProgress | null>(null)
  const extractInfo = useMemo(() => {
    if (!progress) return null
    if ('percent' in progress) return copy.text('/source_41c4c2575b1cf9ca12d71238', { p0: progress.percent })
    const mb = formatNumber(lang, progress.bytes / 1024 / 1024, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    if ('totalChars' in progress) return copy.text('/source_8aebc750d592570e982dbc63', {
      p0: mb, p1: formatNumber(lang, progress.totalChars),
    })
    const parts = [
      copy.text('/source_07048111faf0e1d720c11211', { p0: mb }),
      copy.text('/source_59e6bdd3ccfa49c5939575d3', { p0: formatNumber(lang, progress.rawChars) }),
    ]
    if (progress.pageCount) parts.push(copy.text('/source_5dbd0dbc5ed46296a3d74d45', { p0: progress.pageCount }))
    if (progress.sheetCount) parts.push(copy.text('/source_494101b49adf919f652d88e6', { p0: progress.sheetCount }))
    for (const notice of progress.formatNotices ?? []) {
      const message = importFormatNotice(notice)
      parts.push(typeof message === 'string' ? message : message.formatNative(lang))
    }
    if (progress.warnings.includes('pdf-text-layer-sparse')) parts.push(copy.text('/source_3b40160d43fd292dcd746ff6'))
    return parts.join(' · ')
  }, [copy, lang, progress])
  const [plans, setPlans] = useState<ChunkPlan[] | null>(null)
  const [chunkSize, setChunkSize] = useState(DEFAULT_CHUNK_SIZE)
  const [automaticChunking, setAutomaticChunking] = useState(true)
  const [showConfirm, setShowConfirm] = useState(false)
  const [volumeDetect, setVolumeDetect] = useState<VolumeDetectResult | null>(null)
  const [textLayerBlocked, setTextLayerBlocked] = useState<TextLayerBlockedV1 | null>(null)
  /** 032-L1-c：仅 csv 成功抽取后出现的只读侧车快照，不进 AI/adopt/persistence。 */
  const [csvGrid, setCsvGrid] = useState<CsvGridV1 | null>(null)
  const [docxStructure, setDocxStructure] = useState<DocxStructureV1 | null>(null)
  const lastUploadedFile = useRef<File | null>(null)
  const sourceReadSequence = useRef(0)
  useEffect(() => () => { sourceReadSequence.current++; readController.current?.abort() }, [])

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    readController.current?.abort()
    const controller = new AbortController()
    readController.current = controller
    const request = ++sourceReadSequence.current
    setBlobTextSource(null)
    setFileError(null)
    setExtractInfo(null)
    setFilename(file.name)
    setRawText('')
    setPlans(null)
    setShowConfirm(false)
    setVolumeDetect(null)
    setAutomaticChunking(true)
    setTextLayerBlocked(null)
    setCsvGrid(null)
    setDocxStructure(null)
    publishCsvGridViewV1(null)
    setLoadingFile(true)
    lastUploadedFile.current = file
    try {
      if (isLargeImportTextFileV1(file)) {
        let lastPercent = -1
        const streamed = await openImportBlobTextSourceV1(file, { signal: controller.signal, onProgress: (read, total) => {
          const percent = Math.floor(read / total * 100)
          if (request === sourceReadSequence.current && percent !== lastPercent) {
            lastPercent = percent
            setExtractInfo({ percent })
          }
        } })
        if (request !== sourceReadSequence.current) return
        setBlobTextSource(streamed)
        setRawText(streamed.preview)
        setExtractInfo({ bytes: file.size, totalChars: streamed.totalChars })
        if (!streamed.hasText) setFileError(new ProjectCopyText('/source_26af1a6b98a877bb850603e9', '原文件没有可解析的正文。'))
        return
      }
      const result = await extractTextFromFile(file, { signal: controller.signal, includeDocxStructure: true })
      if (request !== sourceReadSequence.current) return
      if (result.status === 'empty') {
        const blocked = { filename: file.name, sizeBytes: file.size, pageCount: result.pageCount,
          sheetCount: result.sheetCount, status: result.status, warnings: result.warnings }
        setTextLayerBlocked(blocked)
        setFileError(textLayerReportMessageV1({ ...blocked, archived: false }))
        setCsvGrid(null)
        publishCsvGridViewV1(null)
        setRawText('')
        return
      }
      setCsvGrid(result.csvGrid ?? null)
      setDocxStructure(result.docxStructure ?? null)
      publishCsvGridViewV1(result.csvGrid ?? null)
      setRawText(result.text)
      const { rawChars, pageCount, sheetCount, formatNotices, warnings } = result
      setExtractInfo({ bytes: file.size, rawChars, pageCount, sheetCount, formatNotices, warnings })
    } catch (error) {
      if (request !== sourceReadSequence.current) return
      setFilename('')
      lastUploadedFile.current = null
      setFileError(preserveProjectUiMessage(error, error instanceof Error ? error.message : String(error)))
    } finally {
      if (request === sourceReadSequence.current) setLoadingFile(false)
    }
  }

  const handleRawTextChange = (text: string) => {
    sourceReadSequence.current++
    readController.current?.abort()
    setBlobTextSource(null)
    setLoadingFile(false)
    setFilename('')
    setExtractInfo(null)
    setTextLayerBlocked(null); setFileError(null); setCsvGrid(null); publishCsvGridViewV1(null)
    setDocxStructure(null)
    setRawText(text)
    setPlans(null)
    setShowConfirm(false)
    setVolumeDetect(null)
    setAutomaticChunking(true)
    lastUploadedFile.current = null
  }

  const totalChars = blobTextSource?.totalChars ?? rawText.length
  const hasSourceText = blobTextSource?.hasText ?? !!rawText.trim()
  const preview = () => [{ index: 0, startChar: 0, endChar: totalChars, charCount: totalChars, label: copy.text('/source_215a19876c18965df7d93b62'), text: rawText }]
  const manualPreview = (size: number) => blobTextSource ? Array.from({ length: Math.ceil(totalChars / size) }, (_, index) => {
    const startChar = index * size, endChar = Math.min(totalChars, startChar + size)
    return { index, startChar, endChar, charCount: endChar - startChar, label: copy.text('/source_b13a3c10af3c5fdd85058ed5', { p0: index + 1 }), text: '' }
  }) : chunkDocument(rawText, { targetChars: size })
  const prepareConfirmation = (structure = blobTextSource ? null : detectVolumeStructure(rawText)) => {
    // 没有可复制文本时，作者手动补文字前不允许进入确认/解析。
    if (textLayerBlocked || !hasSourceText) return
    setPlans(automaticChunking ? preview() : manualPreview(chunkSize))
    setVolumeDetect(structure)
    setShowConfirm(true)
  }

  const handleChunkSizeChange = (size: number) => {
    setAutomaticChunking(false)
    setChunkSize(size)
    if (hasSourceText) setPlans(manualPreview(size))
  }
  const handleAutomaticChunkingChange = (automatic: boolean) => {
    setAutomaticChunking(automatic)
    if (hasSourceText) setPlans(automatic ? preview() : manualPreview(chunkSize))
  }

  const sourceBlob = () => {
    const uploaded = lastUploadedFile.current
    const blob = uploaded ?? createPastedImportFileV1(rawText, copy.text('/source_d7a28295461440ae8443cebb'))
    return { blob, filename: blob.name, sourceInput: uploaded ? undefined : 'pasted-text' as const }
  }

  const previewPlans = useMemo(() => {
    if (blobTextSource || automaticChunking || !rawText.trim()) return null
    return plans || chunkDocument(rawText, { targetChars: chunkSize })
  }, [blobTextSource, automaticChunking, chunkSize, plans, rawText])

  return {
    filename,
    rawText,
    blobTextSource, totalChars, hasSourceText,
    cancelFileRead: () => handleRawTextChange(''),
    fileError,
    loadingFile,
    extractInfo,
    plans,
    chunkSize,
    automaticChunking,
    handleAutomaticChunkingChange,
    showConfirm,
    volumeDetect,
    previewPlans,
    textLayerBlocked,
    csvGrid,
    docxStructure,
    handleFile,
    handleRawTextChange,
    prepareConfirmation,
    handleChunkSizeChange,
    closeConfirm: () => setShowConfirm(false),
    sourceBlob,
  }
}
