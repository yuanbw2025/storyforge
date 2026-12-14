import { useProjectCopy } from '../../../i18n/project-copy-react'
import { useImportStatusStore } from '../../../stores/import-status'
import { Loader2, CheckCircle2, AlertTriangle, PauseCircle, Sparkles } from 'lucide-react'

/**
 * 顶部常驻状态条 —— 用户切到其它 Tab 再回来，能一眼看到导入流水线当前在做什么。
 */
export default function ImportStatusBar() {
  const sfProjectCopy = useProjectCopy()
  const s = useImportStatusStore()
  if (s.phase === 'idle') return null

  const pct = s.totalChunks > 0
    ? Math.round(((s.finishedChunks + s.failedChunks) / s.totalChunks) * 100)
    : 0

  const cfg = (() => {
    switch (s.phase) {
      case 'preparing': return { Icon: Loader2, color: 'text-accent', text: sfProjectCopy.text('/source_c68d88d6f41e5563905799ad'), spin: true }
      case 'running':   return { Icon: Sparkles, color: 'text-accent', text: sfProjectCopy.text('/source_a7d853d7eb285bdd8f76edfd', { p0: s.finishedChunks + s.failedChunks, p1: s.totalChunks, p2: pct }), spin: false }
      case 'merging':   return { Icon: Sparkles, color: 'text-warning', text: sfProjectCopy.text('/source_2ed5416108f06e7b94397184'), spin: true }
      case 'paused':    return { Icon: PauseCircle, color: 'text-warning', text: sfProjectCopy.text('/source_b992a8a07f879e79c987d5b9', { p0: pct }), spin: false }
      case 'failed':    return { Icon: AlertTriangle, color: 'text-error', text: sfProjectCopy.text('/source_403bc483d7e185f5380b4ad9', { p0: s.failedChunks }), spin: false }
      case 'done':      return { Icon: CheckCircle2, color: 'text-success', text: sfProjectCopy.text('/source_856989a3e63f11cbc68faacf'), spin: false }
      default:          return null
    }
  })()
  if (!cfg) return null
  const { Icon, color, text, spin } = cfg

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 bg-bg-surface border border-border rounded-lg text-xs ${color}`}>
      <Icon className={`w-3.5 h-3.5 ${spin ? 'animate-spin' : ''}`} />
      <span className="font-medium truncate max-w-[200px]">{s.filename}</span>
      <span>·</span>
      <span>{text}</span>
      {s.totalChunks > 0 && (s.phase === 'running' || s.phase === 'paused') && (
        <div className="w-16 h-1.5 bg-bg-base rounded overflow-hidden ml-1">
          <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  )
}
