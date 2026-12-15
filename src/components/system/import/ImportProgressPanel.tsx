import { getProjectCopy as getSfPendingCopy } from "../../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../../i18n"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { useImportStatusStore } from '../../../stores/import-status'
import { useImportSessionStore } from '../../../stores/import-session'
import type { ImportSession, ChunkState } from '../../../lib/types/import-session'
import { CheckCircle2, XCircle, Loader2, Circle, Clock } from 'lucide-react'

/** 分块进度面板：N 个小方块，每个方块显示第 X 块状态 */
export default function ImportProgressPanel() {
  const { lang } = useSfHelperLocale()

  const status = useImportStatusStore()
  const [session, setSession] = useState<ImportSession | null>(null)

  // 每次状态变化都重新拉 session（chunk 列表最新）
  useEffect(() => {
    let cancelled = false
    if (!status.sessionId) { setSession(null); return }
    const load = async () => {
      const s = await useImportSessionStore.getState().load(status.sessionId!)
      if (!cancelled) setSession(s)
    }
    load()
    // 轮询：每 1.5s 刷一次
    const iv = setInterval(load, 1500)
    return () => { cancelled = true; clearInterval(iv) }
  }, [status.sessionId, status.finishedChunks, status.failedChunks, status.activeChunkIndex])

  if (!session) return null

  return (
    <div className="bg-bg-surface border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_fa797974edecfa9933e90665" params={{p0: (session.filename)}} /></div>
          <div className="text-xs text-text-muted mt-0.5"><SfProjectMessage id="/source_56c829e9473b53ae1966b641" params={{p0: (session.totalChunks), p1: (session.chunkSize.toLocaleString(lang)), p2: (session.totalChars.toLocaleString(lang))}} /></div>
        </div>
        <div className="text-right text-xs">
          <div className="text-success">✓ {status.finishedChunks}</div>
          {status.failedChunks > 0 && <div className="text-error">✗ {status.failedChunks}</div>}
          <div className="text-text-muted">/ {status.totalChunks}</div>
        </div>
      </div>

      <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(20px, 1fr))' }}>
        {session.chunks.map(c => (
          <ChunkCell
            key={c.index}
            chunk={c}
            lang={lang}
            isActive={status.activeChunkIndex === c.index}
            activeAttempts={status.activeChunkIndex === c.index ? status.activeAttempts : 0}
          />
        ))}
      </div>

      {/* 当前正在跑的 chunk 明细 */}
      {status.activeChunkIndex !== null && (
        <div className="mt-3 px-3 py-2 bg-accent/5 border border-accent/20 rounded text-xs text-accent"><SfProjectMessage id="/source_40fa36e66ae6e0484e26b3ce" params={{p0: (<Loader2 className="inline w-3 h-3 animate-spin mr-1" />), p1: (status.activeChunkIndex + 1), p2: (session.totalChunks), p3: (status.activeAttempts > 1 && getSfHelperCopy().text("/source_285e06e00e44e10d530503e9",{p0:(`${(status.activeAttempts)}`)})), p4: (session.chunks[status.activeChunkIndex]?.label &&
            ` · ${session.chunks[status.activeChunkIndex].label}`)}} /></div>
      )}
    </div>
  )
}

function ChunkCell({ chunk, isActive, activeAttempts, lang }: {
  lang: import('../../../i18n/catalog').LangCode
  chunk: ChunkState
  isActive: boolean
  activeAttempts: number
}) {
  let Icon = Circle
  let color = 'text-text-muted bg-bg-base'
  let title = getSfPendingCopy().text("/source_2778733cbc11c07980569dd0", { p0: `${(chunk.index + 1)}`, p1: `${(chunk.charCount.toLocaleString(lang))}` })
  if (chunk.label) title += ` · ${chunk.label}`

  if (chunk.status === 'done') {
    Icon = CheckCircle2
    color = 'text-success bg-success/10 border-success/30'
    title += getSfPendingCopy().text("/source_9929f7123380e981c7df0c0f")
    if (chunk.extractedCounts) {
      title += getSfPendingCopy().text("/source_7aba66372b1d9ad0ba993b3a", { p0: `${(chunk.extractedCounts.worldviewFields)}`, p1: `${(chunk.extractedCounts.characters)}`, p2: `${(chunk.extractedCounts.outlineNodes)}` })
    }
  } else if (chunk.status === 'failed') {
    Icon = XCircle
    color = 'text-error bg-error/10 border-error/30'
    title += getSfPendingCopy().text("/source_d9b3167a7081d7c80b7609f1", { p0: `${(chunk.attempts)}`, p1: `${(chunk.errorMessage || '')}` })
  } else if (chunk.status === 'running' || isActive) {
    Icon = Loader2
    color = 'text-accent bg-accent/20 border-accent animate-pulse'
    title += getSfPendingCopy().text("/source_4b1ba16e046eab5f5b83c003")
    if (activeAttempts > 1) title += getSfPendingCopy().text("/source_46d5ffa407c26a5806e207c5", { p0: `${(activeAttempts)}` })
  } else {
    Icon = Clock
    color = 'text-text-muted bg-bg-base border-border'
    title += getSfPendingCopy().text("/source_d3c6bbc2eda42b1939b92cb0")
  }

  return (
    <div
      title={title}
      className={`aspect-square flex items-center justify-center border rounded ${color} text-[9px] cursor-help`}
    >
      <Icon className={`w-3 h-3 ${isActive ? 'animate-spin' : ''}`} />
    </div>
  )
}
