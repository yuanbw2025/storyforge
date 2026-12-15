import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { History, HardDrive, PlayCircle } from 'lucide-react'
import type { ImportSession } from '../../../lib/types/import-session'

interface Props {
  unfinished: ImportSession
  restoringBlob: boolean
  blobRestored: boolean
  boundToOriginal: boolean
  /** 当前文本框里是否已经有原文（用于判断兜底续跑按钮是否可点） */
  hasRawText: boolean
  onResume: () => void
  onResumeWithUploaded: () => void
  onShowDetail: () => void
  onDiscard: () => void | Promise<void>
}

/**
 * 未完成会话横幅：打开面板时如果项目内有未完成任务，
 * 展示续跑入口与放弃按钮。从 ImportDocPanel.tsx 抽出。
 */
export default function ImportUnfinishedBanner({
  unfinished,
  restoringBlob,
  blobRestored,
  boundToOriginal,
  hasRawText,
  onResume,
  onResumeWithUploaded,
  onShowDetail,
  onDiscard,
}: Props) {
  const remaining = unfinished.chunks.filter(c => c.status !== 'done').length

  return (
    <div className="bg-warning/5 border border-warning/30 rounded-xl p-4 flex items-start gap-3">
      <History className="w-5 h-5 text-warning mt-0.5 flex-shrink-0" />
      <div className="flex-1">
        <div className="text-sm font-semibold text-warning mb-1">
          <SfProjectMessage id="/source_805a1c5906bbabfab65c812e" /></div>
        <div className="text-xs text-text-secondary leading-relaxed"><SfProjectMessage id="/source_dd173ba5eee972e01ad600e3" params={{p0: (<strong>{unfinished.filename}</strong>), p1: (remaining), p2: (unfinished.totalChunks), p3: (unfinished.status)}} /></div>
        {restoringBlob && (
          <div className="mt-1.5 text-[11px] text-text-muted flex items-center gap-1"><SfProjectMessage id="/source_8b546baea90e22914210859c" params={{p0: (<HardDrive className="w-3 h-3 animate-pulse" />)}} /></div>
        )}
        {!restoringBlob && blobRestored && (
          <div className="mt-1.5 text-[11px] text-accent flex items-center gap-1"><SfProjectMessage id="/source_c9b5389fdab50d57bbefdf79" params={{p0: (<HardDrive className="w-3 h-3" />)}} /></div>
        )}
        <div className="flex items-center gap-2 mt-2">
          {!boundToOriginal ? (
            <span className="text-xs text-text-muted"><SfProjectMessage id="/source_ea399e19e01558dce561dc7f" /></span>
          ) : blobRestored ? (
            <button
              onClick={onResume}
              className="flex items-center gap-1 px-3 py-1.5 bg-warning text-white text-xs rounded hover:bg-warning/90"
            ><SfProjectMessage id="/source_c6cd56d37050121ee8b1097f" params={{p0: (<PlayCircle className="w-3.5 h-3.5" />)}} /></button>
          ) : hasRawText ? (
            <button
              onClick={onResumeWithUploaded}
              className="flex items-center gap-1 px-3 py-1.5 bg-warning text-white text-xs rounded hover:bg-warning/90"
            ><SfProjectMessage id="/source_192164970994f1b20b4c06cd" params={{p0: (<PlayCircle className="w-3.5 h-3.5" />)}} /></button>
          ) : !restoringBlob ? (
            <span className="text-xs text-text-muted">
              <SfProjectMessage id="/source_6317813e72e71fe4733abcb2" /></span>
          ) : null}
          <button
            onClick={onShowDetail}
            className="px-3 py-1.5 text-xs text-text-secondary hover:bg-bg-hover rounded"
          >
            <SfProjectMessage2 id="/source_b42a5cb50b793c91730ca731" /></button>
          <button
            onClick={() => onDiscard()}
            className="px-3 py-1.5 text-xs text-text-muted hover:text-error rounded"
          >
            <SfProjectMessage2 id="/source_3b9503633bc57dc2d8deee5b" /></button>
        </div>
      </div>
    </div>
  )
}
