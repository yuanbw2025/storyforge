import { useTranslation } from '../../../i18n'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../../i18n/project-copy-react"
import { Upload, Sparkles, AlertTriangle, FileText, Wand2 } from 'lucide-react'
import { ACCEPT_ATTR } from '../../../lib/doc-parser'
import type { ChunkPlan } from '../../../lib/import/chunker'

interface Props {
  filename: string
  rawText: string
  totalChars?: number
  hasSourceText?: boolean
  largePreview?: boolean
  onCancelRead?: () => void
  loadingFile: boolean
  fileError: string | null
  extractInfo: string | null
  chunkSize: number
  automaticChunking?: boolean
  previewPlans: ChunkPlan[] | null
  onFile: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRawTextChange: (text: string) => void
  onStart: () => void
}

/**
 * 上传区：文件上传按钮 + textarea + 预切块提示 + 「开始解析」按钮。
 * 从 ImportDocPanel.tsx 抽出，纯受控组件。
 */
export default function ImportUploadZone({
  filename,
  rawText,
  totalChars = rawText.length, hasSourceText = !!rawText.trim(), largePreview = false, onCancelRead,
  loadingFile,
  fileError,
  extractInfo,
  chunkSize,
  automaticChunking = false,
  previewPlans,
  onFile,
  onRawTextChange,
  onStart,
}: Props) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs text-text-secondary"><SfProjectMessage id="/source_e6bdf9a1bd91b2e4f2ca1f81" /></label>
        <label
          className={`flex items-center gap-1 px-2 py-1 text-xs rounded cursor-pointer ${
            loadingFile ? 'text-text-muted bg-bg-hover' : 'text-accent hover:bg-accent/10'
          }`}
        >
          <Upload className="w-3 h-3" />
          {loadingFile ? <SfProjectMessage2 id="/source_d6a4a0d00b6ae3f6c82fe504" /> : <SfProjectMessage2 id="/source_bb5caa9c59767eb864f7427c" />}
          <input
            type="file"
            accept={ACCEPT_ATTR}
            disabled={loadingFile}
            className="hidden"
            onChange={onFile}
          />
        </label>
      </div>

      {fileError && (
        <div className="mb-1.5 px-2 py-1.5 bg-error/10 border border-error/30 rounded text-xs text-error flex items-start gap-1.5">
          <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" /> {fileError}
        </div>
      )}

      {filename && !fileError && (
        <p className="text-xs text-text-muted mb-1.5 flex items-center gap-1">
          <FileText className="w-3 h-3" /> {filename}
          {extractInfo && <span className="ml-1 opacity-70">· {extractInfo}</span>}
        </p>
      )}

      {(loadingFile || largePreview) && <button type="button" onClick={onCancelRead} className="mb-2 text-xs text-accent">
        {loadingFile ? <SfProjectMessage2 id="/source_caf06adff4f18c9eed1de3fd" /> : <SfProjectMessage2 id="/source_f39a2d876bd2ca2906423e52" />}
      </button>}
      <textarea
        readOnly={largePreview}
        value={rawText}
        onChange={e => onRawTextChange(e.target.value)}
        placeholder={sfProjectCopy.text("/source_858bf985a5aa4292930ad203")}
        rows={10}
        className="w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-primary font-mono resize-y focus:outline-none focus:border-accent"
      />

      {automaticChunking && hasSourceText && <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_256450a76896dce2bba6e1be" params={{p0: (totalChars.toLocaleString(lang))}} /></p>}

      {/* 预切块预览 */}
      {previewPlans && previewPlans.length > 0 && (
        <div className="mt-2 text-xs text-text-muted flex items-center gap-1"><SfProjectMessage id="/source_b42638254a85c821f0a2f127" params={{p0: (<Wand2 className="w-3 h-3 text-accent" />), p1: (<strong className="text-accent">{previewPlans.length}</strong>), p2: (chunkSize.toLocaleString(lang)), p3: (totalChars.toLocaleString(lang))}} /></div>
      )}

      {/* 开始按钮 */}
      <div className="mt-3 flex items-center gap-2">
        <button
          onClick={onStart}
          disabled={loadingFile || !hasSourceText}
          className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded hover:bg-accent-hover disabled:opacity-50"
        ><SfProjectMessage id="/source_00b56285e9bf0b7284090b41" params={{p0: (<Sparkles className="w-4 h-4" />)}} /></button>
      </div>
    </div>
  )
}
