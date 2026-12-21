import { getLang } from '../../i18n'
import { referenceDimensionLabel } from '../../i18n/reference-dimensions'
import { useTranslation } from '../../i18n'
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {projectUiMessageParameter as nativeSfFeedbackParameter} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  CheckCircle2,
  History,
  Loader2,
  Microscope,
  RotateCcw,
  StopCircle,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import type {
  Reference,
  ReferenceAnalysisDepth,
  ReferenceAnalysisRun,
  ReferenceChunkAnalysis,
  ReferenceSourceKind,
  ReferenceUsageScope,
} from '../../lib/types'
import {
  cancelRefAnalysisPipeline,
  getActiveRefAnalysisRunId,
  isRefAnalysisPipelineRunning,
  runRefAnalysis,
  setRefAnalysisPipelineListener,
} from '../../lib/reference-analysis/pipeline'
import {
  activateReferenceAnalysisRun,
  createReferenceAnalysisRun,
  diffReferenceAnalysisChunks,
  discardReferenceAnalysisRun,
  listReferenceAnalysisRuns,
} from '../../lib/reference-analysis/lifecycle'
import { planReferenceUploadSourceV1 } from '../../lib/reference-analysis/upload-source'
import { useReferenceStore } from '../../stores/reference'
import AnalysisReportViewer from './AnalysisReportViewer'
import { communityClientConfig } from '../../lib/community-works/client'
import AnalysisSharePanel from '../community-works/AnalysisSharePanel'

interface Props {
  reference: Reference
}



export default function ReferenceDeepAnalysisTab({ reference }: Props) {
  const { lang } = useTranslation()
 const sfDisplayCopy=useSfDisplayCopy()
const STATUS_LABEL: Record<ReferenceAnalysisRun['status'], string> = {
  analyzing: sfDisplayCopy.text("/source_2a42a666ee64d9729ab26367"),
  ready: sfDisplayCopy.text('/source_0bf3a4f69b03769a8f0fd885'),
  active: sfDisplayCopy.text("/source_5ddff4afab2765c3f9e69e60"),
  superseded: sfDisplayCopy.text("/source_c3a44f922d805e435a538b11"),
  failed: sfDisplayCopy.text('/source_f6d42bb982b81577676a7092'),
  cancelled: sfDisplayCopy.text('/source_1f09917d209d3af7bbcd9e65'),
}

  const sfProjectCopy = useSfProjectCopy()

  const { getChunkAnalyses, loadAll } = useReferenceStore()
  const [runs, setRuns] = useState<ReferenceAnalysisRun[]>([])
  const [selectedRunId, setSelectedRunId] = useState<number>()
  const [chunks, setChunks] = useState<ReferenceChunkAnalysis[]>([])
  const [activeChunks, setActiveChunks] = useState<ReferenceChunkAnalysis[]>([])
  const [depth, setDepth] = useState<ReferenceAnalysisDepth>('quick')
  const [sourceKind, setSourceKind] = useState<ReferenceSourceKind>('unknown')
  const [usageScope, setUsageScope] = useState<ReferenceUsageScope>('analysis-only')
  const [rightsNote, setRightsNote] = useState('')
  const [rightsConfirmed, setRightsConfirmed] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useSfProjectMessageState('')
  const [activityLog, setActivityLog] = useState<{ level: string; msg: string }[]>([])
  const [running, setRunning] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const uploadControllerRef = useRef<AbortController | null>(null)
  const [showCommunityShare, setShowCommunityShare] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mountedRef = useRef(false)
  const reloadRequestRef = useRef(0)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      reloadRequestRef.current += 1
    }
  }, [])

  const reloadRuns = useCallback(async (preferRunId?: number) => {
    if (!reference.id) return
    const requestId = ++reloadRequestRef.current
    try {
      const nextRuns = await listReferenceAnalysisRuns(reference.id)
      const active = nextRuns.find(run => run.status === 'active')
      const selected = nextRuns.find(run => run.id === preferRunId)
        ?? active
        ?? nextRuns[0]
      const [nextChunks, nextActiveChunks] = await Promise.all([
        selected?.id ? getChunkAnalyses(reference.id, selected.id) : [],
        active?.id ? getChunkAnalyses(reference.id, active.id) : [],
      ])
      if (!mountedRef.current || requestId !== reloadRequestRef.current) return
      setRuns(nextRuns)
      setSelectedRunId(selected?.id)
      setChunks(nextChunks)
      setActiveChunks(nextActiveChunks)
      if (selected) setProgress(selected.progress)
      setRunning(isRefAnalysisPipelineRunning() && getActiveRefAnalysisRunId() === selected?.id)
    } catch (error) {
      if (!mountedRef.current || requestId !== reloadRequestRef.current) return
      setStatusMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error)))
    }
  }, [getChunkAnalyses, reference.id, setStatusMessage])

  useEffect(() => {
    reloadRuns()
  }, [reloadRuns])

  useEffect(() => () => { uploadControllerRef.current?.abort() }, [reference.id])

  useEffect(() => {
    setRefAnalysisPipelineListener({
      onProgress: (nextProgress, message) => {
        setProgress(nextProgress)
        if (message) setStatusMessage(message)
      },
      onActivity: (level, message) => {
        setActivityLog(current => [...current, { level, msg: message }])
      },
      onDone: (referenceId, _success, runId) => {
        if (reference.id !== referenceId) return
        setRunning(false)
        void (async () => {
          await reloadRuns(runId)
          if (mountedRef.current) await loadAll(reference.projectId)
        })().catch(error => {
          if (mountedRef.current) {
            setStatusMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error)))
          }
        })
      },
    })
    return () => setRefAnalysisPipelineListener({})
  }, [loadAll, reference.id, reference.projectId, reloadRuns, setStatusMessage])

  useEffect(() => {
    if ((sourceKind === 'research' || sourceKind === 'unknown') && usageScope !== 'analysis-only') {
      setUsageScope('analysis-only')
    }
  }, [sourceKind, usageScope])

  const selectedRun = runs.find(run => run.id === selectedRunId)
  const activeRun = runs.find(run => run.status === 'active')
  const isAnalyzing = running || preparing
  const isHistorical = reference.type === 'historical'
  const diff = useMemo(
    () => selectedRun?.status === 'ready'
      ? diffReferenceAnalysisChunks(activeChunks, chunks)
      : undefined,
    [activeChunks, chunks, selectedRun?.status],
  )

  const handleSelectRun = async (run: ReferenceAnalysisRun) => {
    if (!reference.id || !run.id) return
    setSelectedRunId(run.id)
    setChunks(await getChunkAnalyses(reference.id, run.id))
    setProgress(run.progress)
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const file = input.files?.[0]
    if (!file || !reference.id) return
    if (uploadControllerRef.current) return
    const controller = new AbortController()
    uploadControllerRef.current = controller
    setPreparing(true)
    try {
      if (!/\.(txt|md)$/i.test(file.name)) {
        throw new SfProjectCopyError("/source_672fef5d948d8b6a68d0da91", '此入口只接受 TXT / Markdown；EPUB 请通过侧边栏“导入”解析')
      }
      if (!rightsConfirmed) throw new SfProjectCopyError("/source_2796515e051e3d30399dd17e", '请先确认来源声明')
      setProgress(0)
      const plan = await planReferenceUploadSourceV1(file, {
        locale: getLang(),
        signal: controller.signal,
        onProgress: (read, total) => {
          setProgress(total ? Math.round(read / total * 100) : 0)
          setStatusMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>, sfFeedbackP1: ReturnType<typeof captureSfFeedbackParameter>, sfFeedbackP2: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_cc134df8478e23c5d57916f7", `正在读取「${sfFeedbackP0}」：${sfFeedbackP1} / ${sfFeedbackP2} 字节`, {p0: sfFeedbackP0, p1: sfFeedbackP1, p2: sfFeedbackP2}))(captureSfFeedbackParameter(file.name), captureSfFeedbackParameter(read.toLocaleString(lang)), captureSfFeedbackParameter(total.toLocaleString(lang))))
        },
      })
      setStatusMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_282f8aa2e87d9f780541b15a", `正在逐块保存「${sfFeedbackP0}」断点原文…`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(file.name)))
      const run = await createReferenceAnalysisRun({
        referenceId: reference.id,
        depth,
        sourceFilename: file.name,
        fileHash: plan.fileHash,
        totalChars: plan.totalChars,
        expectedChunks: plan.sourceReader.chunks.length,
        sourceKind,
        usageScope,
        rightsNote,
        rightsConfirmed: true,
        sourceReader: plan.sourceReader,
        signal: controller.signal,
      })
      setSelectedRunId(run.id)
      setStatusMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>, sfFeedbackP1: ReturnType<typeof captureSfFeedbackParameter>, sfFeedbackP2: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_a34c2814b7e96a125c6cf5fc", `已保存「${sfFeedbackP0}」断点原文，共 ${sfFeedbackP1} 字、${sfFeedbackP2} 块`, {p0: sfFeedbackP0, p1: sfFeedbackP1, p2: sfFeedbackP2}))(captureSfFeedbackParameter(file.name), captureSfFeedbackParameter(plan.totalChars.toLocaleString(lang)), captureSfFeedbackParameter(plan.sourceReader.chunks.length)))
      setActivityLog([])
      setProgress(0)
      await reloadRuns(run.id)
      // A completed native save remains recoverable if cancellation/navigation
      // arrived immediately after commit. Never start a paid request then.
      if (controller.signal.aborted) return
      setRunning(true)
      void runRefAnalysis(reference.id, run.id)
    } catch (error) {
      if (mountedRef.current) setStatusMessage(controller.signal.aborted
        ? new SfFeedbackText("/source_602d21380fa205c86465291c", '已取消读取；已保存的分析版本可从断点继续。')
        : ((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_da1b72f2748d1b1590a193e3", `参考原文读取或保存失败：${sfFeedbackP0}。原文件未改动，请保留原文件后重试；未完成的新版本不会替换已有分析。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter((error instanceof Error ? nativeSfFeedbackParameter(error, `${(error.message)}`) : String(error)))))
    } finally {
      uploadControllerRef.current = null
      if (mountedRef.current) setPreparing(false)
      input.value = ''
    }
  }

  const handleResume = async () => {
    if (!reference.id || !selectedRun?.id) return
    setRunning(true)
    setProgress(selectedRun.progress)
    setStatusMessage(new SfProjectCopyText("/source_bee100b733b9689cb3596200", '从本地断点原文继续分析'))
    void runRefAnalysis(reference.id, selectedRun.id)
  }

  const handleActivate = async () => {
    if (!selectedRun?.id) return
    try {
      await activateReferenceAnalysisRun(selectedRun.id)
      await reloadRuns(selectedRun.id)
      await loadAll(reference.projectId)
      setStatusMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_338e9bab038bea65a59ceab2", `v${sfFeedbackP0} 已激活`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(selectedRun.version)))
    } catch (error) {
      setStatusMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error)))
    }
  }

  const handleDiscard = async () => {
    if (!selectedRun?.id) return
    try {
      await discardReferenceAnalysisRun(selectedRun.id)
      await reloadRuns(activeRun?.id)
    } catch (error) {
      setStatusMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error)))
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-bg-elevated rounded-lg p-3 text-xs text-text-muted leading-relaxed"><SfProjectMessage id="/source_b77ba6d8173c985d35cac6b1" params={{p0: (<Microscope className="w-4 h-4 inline mr-1.5 text-accent" />), p1: (isHistorical ? getSfHelperCopy().text("/source_99ccb50acf1ad46c49feb19f")
          : getSfHelperCopy().text("/source_fc96f1c80ee64fb58e6c5b55"))}} /></div>

      <div className="grid gap-3 md:grid-cols-[1fr_1fr] bg-bg-elevated/60 border border-border rounded-lg p-3">
        <div className="space-y-2">
          <p className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_13f649d3d407fa4ac14deb67" /></p>
          <div className="flex flex-wrap gap-2">
            <select value={depth} onChange={event => setDepth(event.target.value as ReferenceAnalysisDepth)}
              className="bg-bg-elevated border border-border rounded px-2 py-1.5 text-xs text-text-primary">
              <option value="quick"><SfProjectMessage id="/source_4801507aeaa3a3297ea5c1a5" /></option>
              <option value="deep"><SfProjectMessage id="/source_2d098b806d84a2837e1f8892" /></option>
            </select>
            <select value={sourceKind} onChange={event => setSourceKind(event.target.value as ReferenceSourceKind)}
              className="bg-bg-elevated border border-border rounded px-2 py-1.5 text-xs text-text-primary">
              <option value="own-work"><SfProjectMessage id="/source_c5a9f92c470ab2d372156fe0" /></option>
              <option value="authorized"><SfProjectMessage id="/source_e2a7b494b5790730a4145adb" /></option>
              <option value="public-domain"><SfProjectMessage id="/source_71a5d9b9b1df966088f81647" /></option>
              <option value="research"><SfProjectMessage3 id="/source_e7a8dc093f5a7e726c9e04f9" /></option>
              <option value="unknown"><SfProjectMessage id="/source_980ad8407d16e07b1fa00cb6" /></option>
            </select>
            <select value={usageScope} onChange={event => setUsageScope(event.target.value as ReferenceUsageScope)}
              className="bg-bg-elevated border border-border rounded px-2 py-1.5 text-xs text-text-primary">
              <option value="analysis-only"><SfProjectMessage id="/source_d9b405017f108017c83edf41" /></option>
              <option value="creative-reference" disabled={sourceKind === 'research' || sourceKind === 'unknown'}><SfProjectMessage id="/source_756c9966a8498e36069bf69f" /></option>
              <option value="continuation-authorized" disabled={sourceKind === 'research' || sourceKind === 'unknown'}><SfProjectMessage id="/source_e834c765d2ed0b17bb4b3a74" /></option>
            </select>
          </div>
          <input value={rightsNote} onChange={event => setRightsNote(event.target.value)}
            placeholder={sfProjectCopy.text("/source_1b56ad4339c575203ab2f935")}
            className="w-full bg-bg-elevated border border-border rounded px-2 py-1.5 text-xs text-text-primary" />
          <label className="flex items-start gap-2 text-[11px] text-text-muted">
            <input type="checkbox" checked={rightsConfirmed} onChange={event => setRightsConfirmed(event.target.checked)}
              className="mt-0.5" />
            <span><SfProjectMessage id="/source_ec09cdd7c61ac672ce023576" /></span>
          </label>
          <input ref={fileInputRef} type="file" accept=".txt,.md" onChange={handleFileUpload} className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} disabled={isAnalyzing}
            className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded-lg hover:bg-accent-hover disabled:opacity-50 transition-colors"><SfProjectMessage id="/source_b8f887586fefa7f8908db8f3" params={{p0: (<UploadCloud className="w-4 h-4" />)}} /></button>
          {statusMessage && <p className="text-[11px] text-text-muted">{statusMessage}</p>}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-text-primary flex items-center gap-1"><SfProjectMessage id="/source_5087a63f23b624c0756bdc66" params={{p0: (<History className="w-3.5 h-3.5" />)}} /></p>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {runs.length === 0 && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_0409198b0d378145d5734b12" /></p>}
            {runs.map(run => (
              <button key={run.id} onClick={() => handleSelectRun(run)}
                className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded border text-xs ${
                  selectedRunId === run.id ? 'border-accent/50 bg-accent/10' : 'border-border hover:bg-bg-hover'
                }`}>
                <span className="text-text-primary"><SfProjectMessage id="/source_786cd28ff5ba93e9fee33d13" params={{p0: (run.version), p1: (run.depth === 'deep' ? getSfHelperCopy().text("/source_d94c1ab9bb5845d0906fa358") : getSfHelperCopy().text("/source_ee59c2bb4b341e728added36")), p2: (run.sourceFilename)}} /></span>
                <span className={run.status === 'active' ? 'text-green-400' : run.status === 'ready' ? 'text-amber-400' : 'text-text-muted'}>
                  {STATUS_LABEL[run.status]}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {isAnalyzing && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-accent"><Loader2 className="w-4 h-4 animate-spin" /> {preparing ? <SfProjectMessage2 id="/source_cdd3b99c58a236422b6871d7" /> : <SfProjectMessage2 id="/source_4e69635b3093d83083891948" params={{p0: (`${(selectedRun?.version)}`)}} />}</div>
            <button onClick={() => preparing ? uploadControllerRef.current?.abort() : cancelRefAnalysisPipeline()}
              className="flex items-center gap-1 px-3 py-1 text-xs text-red-400 border border-red-400/30 rounded"><SfProjectMessage id="/source_4ece11a7e5328a4013e6c55b" params={{p0: (<StopCircle className="w-3.5 h-3.5" />)}} /></button>
          </div>
          <div className="h-2 bg-bg-elevated rounded-full overflow-hidden">
            <div className="h-full bg-accent transition-all rounded-full" style={{ width: `${progress}%` }} />
          </div>
          <div className="text-xs text-text-muted">{progress}% — {statusMessage}</div>
        </div>
      )}

      {!isAnalyzing && selectedRun && (
        <div className="flex items-center justify-between gap-3 border border-border rounded-lg p-3">
          <div className="text-xs text-text-muted">
            <p className="text-sm text-text-primary flex items-center gap-1.5"><SfProjectMessage id="/source_2d2d7d9f4b2908b9c10355ff" params={{p0: (<BarChart3 className="w-4 h-4" />), p1: (selectedRun.version), p2: (STATUS_LABEL[selectedRun.status]), p3: (chunks.length), p4: (selectedRun.expectedChunks)}} /></p>
            <p className="mt-1"><SfProjectMessage id="/source_ad4a13f1c8baba362f367b7c" params={{p0: (selectedRun.sourceKind), p1: (selectedRun.usageScope), p2: (!selectedRun.rightsConfirmed && <span className="text-amber-400"> {" "}<SfProjectMessage id="/source_e61f0971330bc1eeb9ffa22d" /></span>)}} /></p>
            {selectedRun.error && <p className="text-amber-400 mt-1">{selectedRun.error}</p>}
          </div>
          <div className="flex items-center gap-2">
            {(selectedRun.status === 'analyzing' || selectedRun.status === 'failed' || selectedRun.status === 'cancelled') && (
              <button onClick={handleResume} className="flex items-center gap-1 px-3 py-1.5 text-xs border border-accent/40 text-accent rounded"><SfProjectMessage id="/source_01f6b37ad9a5de85554fb5a8" params={{p0: (<RotateCcw className="w-3.5 h-3.5" />)}} /></button>
            )}
            {(selectedRun.status === 'ready' || selectedRun.status === 'superseded') && (
              <button onClick={handleActivate} className="flex items-center gap-1 px-3 py-1.5 text-xs bg-accent text-white rounded">
                <CheckCircle2 className="w-3.5 h-3.5" /> {selectedRun.status === 'superseded' ? <SfProjectMessage2 id="/source_fd640d4abd9f3f1ee3d0cc35" /> : <SfProjectMessage2 id="/source_0eeeee788cb5d248c49e141a" />}
              </button>
            )}
            {selectedRun.status !== 'active' && (
              <button onClick={handleDiscard} className="p-1.5 text-text-muted hover:text-red-400" aria-label={sfProjectCopy.text("/source_e81dcd452fc1df04b2325775")}>
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {diff && (
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3 text-xs">
          <p className="font-medium text-amber-400 mb-1"><SfProjectMessage id="/source_f1f625d4245fff0eea88bb4c" /></p>
          <p className="text-text-muted"><SfProjectMessage id="/source_0ee56d54f2e73ec71f1a91f8" params={{p0: (diff.added.length), p1: (diff.changed.length), p2: (diff.removed.length), p3: (diff.unchanged.length)}} /></p>
          {(diff.added.length + diff.changed.length + diff.removed.length) > 0 && (
            <p className="mt-1 text-text-primary">
              {[...diff.added, ...diff.changed, ...diff.removed].map(dim => referenceDimensionLabel(lang, dim)).join(lang === 'zh-CN' ? '、' : ', ')}
            </p>
          )}
        </div>
      )}

      {isAnalyzing && activityLog.length > 0 && (
        <div className="bg-bg-elevated rounded-lg p-2 max-h-28 overflow-y-auto text-[11px] font-mono space-y-0.5">
          {activityLog.map((log, index) => (
            <div key={index} className={log.level === 'error' ? 'text-red-400' : log.level === 'warn' ? 'text-yellow-400' : log.level === 'success' ? 'text-green-400' : 'text-text-muted'}>
              {log.msg}
            </div>
          ))}
        </div>
      )}

      {chunks.length > 0 && !isAnalyzing && selectedRun && (
        <AnalysisReportViewer reference={reference} run={selectedRun} chunks={chunks} isHistorical={isHistorical} />
      )}
      {communityClientConfig() && !isAnalyzing && selectedRun?.id &&
        ['ready', 'active', 'superseded'].includes(selectedRun.status) && chunks.length > 0 && <>
          <button type="button" className="px-4 py-2 bg-accent text-white rounded-lg text-sm"
            onClick={() => setShowCommunityShare(true)}><SfProjectMessage id="/source_1980dabbb09b231acfa81484" /></button>
          {showCommunityShare && <AnalysisSharePanel key={`${reference.id}:${selectedRun.id}`}
            reference={reference} run={selectedRun} chunks={chunks}
            onClose={() => setShowCommunityShare(false)} />}
        </>}
    </div>
  )
}
