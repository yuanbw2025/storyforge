import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { AlertTriangle, FileBarChart2, PauseCircle, PlayCircle, RotateCcw, StopCircle } from 'lucide-react'
import type { PipelinePhase } from '../../../stores/import-status'
import ImportActivityLog from './ImportActivityLog'
import ImportProgressPanel from './ImportProgressPanel'
import ImportStatusBar from './ImportStatusBar'

export function ImportPipelineControls({
  phase,
  canResume,
  onPause,
  onResume,
  onCancel,
}: {
  phase: PipelinePhase
  canResume: boolean
  onPause: () => void
  onResume: () => void
  onCancel: () => void
}) {
  const isRunning = phase === 'running' || phase === 'merging' || phase === 'preparing'
  const isPaused = phase === 'paused'
  if (phase === 'idle') return null

  return (
    <div className="sticky top-0 z-10 bg-bg-base pb-2 flex items-center justify-between gap-3">
      <ImportStatusBar />
      <div className="flex items-center gap-1">
        {isRunning && (
          <button onClick={onPause} className="flex items-center gap-1 px-2 py-1 text-xs text-warning hover:bg-warning/10 rounded"><SfProjectMessage id="/source_cd5b2e322bafb832a3051e02" params={{p0: (<PauseCircle className="w-3.5 h-3.5" />)}} /></button>
        )}
        {isPaused && canResume && (
          <button onClick={onResume} className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded"><SfProjectMessage id="/source_7f8ae33179745a4eb8692b79" params={{p0: (<PlayCircle className="w-3.5 h-3.5" />)}} /></button>
        )}
        {(isRunning || isPaused) && (
          <button onClick={onCancel} className="flex items-center gap-1 px-2 py-1 text-xs text-error hover:bg-error/10 rounded"><SfProjectMessage id="/source_4ece11a7e5328a4013e6c55b" params={{p0: (<StopCircle className="w-3.5 h-3.5" />)}} /></button>
        )}
      </div>
    </div>
  )
}

export default function ImportRuntimeView({
  phase,
  fatalError,
  failedChunks,
  onRetryFailed,
  onShowReport,
  onRestart,
}: {
  phase: Exclude<PipelinePhase, 'idle'>
  fatalError: string | null
  failedChunks: number
  onRetryFailed: () => void
  onShowReport: () => void
  onRestart: () => void
}) {
  return (
    <div className="space-y-3">
      <ImportProgressPanel />
      <ImportActivityLog />
      {fatalError && (
        <div className="bg-error/10 border border-error/30 rounded-xl p-3 text-sm text-error">
          <AlertTriangle className="inline w-4 h-4 mr-1" />
          {fatalError}
        </div>
      )}

      {(phase === 'done' || phase === 'failed') && (
        <div className="bg-bg-surface border border-border rounded-xl p-4 space-y-3">
          {failedChunks > 0 && (
            <div className="bg-warning/10 border border-warning/30 rounded-lg p-3 flex items-center justify-between gap-3">
              <div className="text-sm text-warning flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span><SfProjectMessage id="/source_f870d61506e5bc73cbe0c826" params={{p0: (failedChunks)}} /></span>
              </div>
              <button onClick={onRetryFailed}
                className="flex items-center gap-1.5 px-4 py-2 bg-warning text-white text-sm rounded hover:bg-warning/90 shrink-0"><SfProjectMessage id="/source_95fc5daf0d777d600f55309d" params={{p0: (<RotateCcw className="w-4 h-4" />)}} /></button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <button onClick={onShowReport}
              className="flex items-center gap-1.5 px-3 py-2 text-xs text-text-secondary hover:text-accent hover:bg-accent/10 rounded border border-border"><SfProjectMessage id="/source_6d23576c49d68f169907469f" params={{p0: (<FileBarChart2 className="w-3.5 h-3.5" />)}} /></button>
            <button onClick={onRestart}
              className="flex items-center gap-1.5 px-3 py-2 text-xs text-text-muted hover:text-text-secondary hover:bg-bg-hover rounded border border-border">
              <SfProjectMessage id="/source_cc92cb4b8980dc15533dd910" /></button>
          </div>
        </div>
      )}
    </div>
  )
}
