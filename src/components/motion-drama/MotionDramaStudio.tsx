import { motionChoiceTextV1 } from '../../i18n/motion-choice-labels'
import { motionOwnedDiagnosticTextV1 } from '../../i18n/motion-diagnostics'
import { motionUiNoticeV1, motionFailureTextV1, motionOptionTextV1, type MotionUiNoticeV1 } from '../../i18n/motion-ui'
import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { motionUiTextV1, MotionUiErrorV1, motionDialogNoticeV1, motionJsxParamV1, motionConfigNoticeV1 } from '../../i18n/motion-ui'
import { motionPromptMetadataV1 } from '../../i18n/motion-metadata'
import { liveQuery } from 'dexie'
import { Link, useNavigate } from 'react-router'
import { useDialog } from '../shared/Dialog'
import { readMotionAuthorDraft, saveMotionAuthorDraft } from '../../lib/motion-drama/author-drafts'
import { exportMotionMaterialBundle } from '../../lib/motion-drama/delivery'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { downloadJSON, exportProjectJSON } from '../../lib/export/json-export'
import { listActiveSourceUnits } from '../../lib/adaptation/source-manifest'
import { motionStageDraft } from '../../lib/motion-drama/editing'
import MotionFields from './MotionFields'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Archive, BookOpenText, Boxes, Check, ChevronRight, Clapperboard, Copy, Download, Film, Image, Layers3, Library, Loader2, PackageCheck, RefreshCw, Save, ShieldCheck, Sparkles, Upload, X } from 'lucide-react'
import type { MotionDramaPromptPackMaturityV1, MotionDramaPromptStageV1, MotionDramaProviderTargetV1, Project, WorkspaceScope } from '../../lib/types'
import { useAIConfigStore } from '../../stores/ai-config'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { mediaObjectDataUrlV1 } from '../../lib/media/blob-store'
import {
  adoptMotionDramaProfessionalCandidateV1,
  listMotionMaterialTasks,
  generateMotionDramaCandidateV1,
  readPendingMotionDramaCandidateV1,
  readMotionDramaTaskV1,
  stopWaitingMotionDramaTaskV1,
  recoverMotionDramaCandidateV1,
  type MotionDramaTaskV1,
  rejectMotionDramaProfessionalCandidateV1,
} from '../../lib/motion-drama/durable-production'
import {
  adoptMotionDramaCandidateV1,
  selectMotionMaterialReference,
  removeMotionMaterialSubject,
  selectMotionFrameReference,
  commitMotionDramaAssetReferenceV1,
  commitMotionDramaShotReferenceV1,
  loadMotionDramaStudioV1,
  resyncMotionDramaSourceV1,
  setCurrentMotionDramaEpisodeV1,
  updateMotionDramaReviewIssueStatusV1,
  type MotionDramaStudioSnapshotV1,
} from '../../lib/motion-drama/service'
import { compileMotionDramaPromptPackV1, SEEDANCE_PROVIDER_PROFILE_IDS, verifyMotionDramaPromptPackV1, type MotionDramaPromptPackManifest, type SeedanceProviderProfileId } from '../../lib/motion-drama/prompt-pack'
import { inspectMotionDramaQualityV1, type MotionDramaQualityReportV1 } from '../../lib/motion-drama/quality'
import { listMotionDramaReleasesV1, publishMotionDramaReleaseV1, readMotionDramaReleaseManifestV1 } from '../../lib/motion-drama/release'
import { deleteMotionDramaPromptOverrideV1, listMotionDramaPromptOverridesV1, resolveMotionDramaPromptV1, saveMotionDramaPromptOverrideV1, type ResolvedMotionDramaPromptV1 } from '../../lib/motion-drama/prompts'
import type { CreationReleaseV1, MotionDramaPromptOverrideV1 } from '../../lib/types'
import MotionDramaShowcase from './MotionDramaShowcase'
import './motion-drama-studio.css'

const ShortNovelStudio = lazy(() => import('../short-novel/ShortNovelStudio'))

interface Props { scope: WorkspaceScope; project: Project; page?: string }
type View = 'source' | 'series-bible' | 'asset-bible' | 'episode-outline' | 'episode-script' | 'shot-design' | 'prompt-pack' | 'quality-review'

function motionViewsV1(locale:LangCode): Array<{ id: View; label: string; note: string; icon: typeof BookOpenText }> { return [
  { id: 'source', label: motionUiTextV1(locale, 'msg_a793903320'), note: motionUiTextV1(locale, 'msg_63332ae25c'), icon: BookOpenText },
  { id: 'series-bible', label: motionUiTextV1(locale, 'msg_44f6b9f458'), note: motionUiTextV1(locale, 'msg_c860cc8428'), icon: Library },
  { id: 'asset-bible', label: motionUiTextV1(locale, 'msg_1aa7889021'), note: motionUiTextV1(locale, 'msg_dfc294a730'), icon: Boxes },
  { id: 'episode-outline', label: motionUiTextV1(locale, 'msg_d2d1358a7b'), note: motionUiTextV1(locale, 'msg_09a3c97d33'), icon: Layers3 },
  { id: 'episode-script', label: motionUiTextV1(locale, 'msg_2a6106bdc6'), note: motionUiTextV1(locale, 'msg_ef98e0e1cf'), icon: Clapperboard },
  { id: 'shot-design', label: motionUiTextV1(locale, 'msg_495a98e79b'), note: motionUiTextV1(locale, 'msg_a13b6d057b'), icon: Film },
  { id: 'prompt-pack', label: motionUiTextV1(locale, 'msg_3f177decf9'), note: 'Seedance / Runway / LTX', icon: PackageCheck },
  { id: 'quality-review', label: motionUiTextV1(locale, 'msg_8e285692f9'), note: motionUiTextV1(locale, 'msg_ad51230fdf'), icon: ShieldCheck },
]}

function generationStage(view: View, promptKind: 'image' | 'video'): MotionDramaPromptStageV1 | null {
  if (view === 'series-bible' || view === 'asset-bible' || view === 'episode-outline' || view === 'episode-script' || view === 'shot-design' || view === 'quality-review') return view
  if (view === 'prompt-pack') return promptKind === 'image' ? 'image-prompts' : 'video-prompts'
  return null
}

function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json;charset=utf-8' }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function safeName(value: string) { return value.replace(/[/:*?"<>|]/g, '_').trim() || motionUiTextV1(getLang(), 'msg_8e076474f0') }

function motionTaskStatus(task: MotionDramaTaskV1): string {
  if (!task.verified) return motionUiTextV1(getLang(), 'msg_f6a9ee6b72')
  if (task.resuming) return motionUiTextV1(getLang(), 'msg_8c84d69fa8')
  if (!task.controlVerified || task.candidateState === 'unverified') return motionUiTextV1(getLang(), 'msg_3a3abcef73')
  if (task.canRecoverCandidate) return motionUiTextV1(getLang(), 'msg_d02a928644')
  if (task.hasUnresolvedRequest) return motionUiTextV1(getLang(), 'msg_fa17da6ed0')
  if (task.status === 'running' && task.diagnostics.length) return task.requestedAttempts === 0 ? motionUiTextV1(getLang(), 'msg_ba8c8d397e') : motionUiTextV1(getLang(), 'msg_0fb4597abf')
  if (task.status === 'awaiting_confirmation') return task.stoppedWaiting ? motionUiTextV1(getLang(), 'msg_07c67d0d51') : motionUiTextV1(getLang(), 'msg_9095d4d282')
  return ({ completed: motionUiTextV1(getLang(), 'msg_f28461bb49'), failed: motionUiTextV1(getLang(), 'msg_7e53786684'), cancelled: motionUiTextV1(getLang(), 'msg_dfc15f22f0'), paused: motionUiTextV1(getLang(), 'msg_5af9648afd'), planned: motionUiTextV1(getLang(), 'msg_b53be09930'), running: motionUiTextV1(getLang(), 'msg_694b71bc80'), verifying: motionUiTextV1(getLang(), 'msg_8166208078'), recovering: motionUiTextV1(getLang(), 'msg_21de2814fb'), recovery_required: motionUiTextV1(getLang(), 'msg_708e0ac42e') } as Record<string, string>)[task.status] ?? task.status
}

export default function MotionDramaStudio({ scope, project, page }: Props) {
 const setError=useCallback((failure:unknown)=>setErrorState(()=>failure),[])
  const {lang,t:commonText}=useTranslation()
  const VIEWS=motionViewsV1(lang)
  const scopeKey = `${scope.projectId}:${scope.worldId}:${scope.workId}`
  const taskScope = useMemo(() => ({ projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId }), [scope.projectId, scope.worldId, scope.workId])
  const alive = useRef(true)
  const visibleScope = useRef(scopeKey); visibleScope.current = scopeKey
  const visibleEpisode = useRef<number | null>(null)
  const selectionSerial = useRef(0)
  const inspectionSerial = useRef(0)
  const reloadSerial = useRef(0)
  const isCurrentScope = useCallback((key: string) => alive.current && visibleScope.current === key, [])
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const [snapshotState, setSnapshot] = useState<MotionDramaStudioSnapshotV1 | null>(null)
  const snapshot = snapshotState?.scope.projectId === scope.projectId && snapshotState.scope.worldId === scope.worldId && snapshotState.scope.workId === scope.workId ? snapshotState : null
  visibleEpisode.current = snapshot?.production.currentEpisodeNumber ?? null
  const [quality, setQuality] = useState<MotionDramaQualityReportV1 | null>(null)
  const [releases, setReleases] = useState<CreationReleaseV1[]>([])
  const [overrides, setOverrides] = useState<MotionDramaPromptOverrideV1[]>([])
  const navigate=useNavigate(); const dialog=useDialog()
  const [localView,setView]=useState<View>('source')
  const viewMap:Record<string,View>={source:'source',series:'series-bible',episodes:'series-bible',assets:'asset-bible',beats:'episode-outline',script:'episode-script',shots:'shot-design',frames:'shot-design',image:'prompt-pack',video:'prompt-pack',pack:'prompt-pack',review:'quality-review',versions:'quality-review',prompts:'source'}
  const view=page?viewMap[page]??'source':localView
  const [units,setUnits]=useState<Awaited<ReturnType<typeof listActiveSourceUnits>>>([])
  const [taskState, setTaskState] = useState<{ key: string; rows: MotionDramaTaskV1[] }>({ key: scopeKey, rows: [] })
  const tasks = useMemo(() => taskState.key === scopeKey ? taskState.rows : [], [scopeKey, taskState])
  const [taskBusy, setTaskBusy] = useState<number | null>(null)
  const [activeRunId, setActiveRunId] = useState<number | null>(null)
  const [inspection, setInspection] = useState<{ key: string; runId: number; detail?: Awaited<ReturnType<typeof readMotionDramaTaskV1>>; error?: unknown } | null>(null)
  const [draftStatus,setDraftStatus]=useState<string|MotionUiNoticeV1>('')
  const [assetFilter,setAssetFilter]=useState('all')
  const [assetSearch,setAssetSearch]=useState('')
  const [deliveryRange,setDeliveryRange]=useState('current')
  const [releasePreview,setReleasePreview]=useState<string|null>(null)
  const [promptHistory,setPromptHistory]=useState<Array<{key:string;text:string}>>([])
  const [selectedHistory,setSelectedHistory]=useState('')
  const [promptKind, setPromptKind] = useState<'image' | 'video'>('image')
  const [candidateState, setCandidate] = useState<{ scopeKey: string; runId: number; stage: MotionDramaPromptStageV1; text: string; resuming?:boolean; productionRevision?:number; adaptationRevision?:number; episodeNumber:number } | null>(null)
  const candidate = candidateState?.scopeKey === scopeKey && candidateState.episodeNumber === snapshot?.production.currentEpisodeNumber ? candidateState : null
  const [authorInstruction, setAuthorInstruction] = useState('')
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [error,setErrorState]=useState<unknown>('')
  const [showSourceStudio, setShowSourceStudio] = useState(false)
  const [showPromptLibrary, setShowPromptLibrary] = useState(false)
  const [promptEditorStage, setPromptEditorStage] = useState<MotionDramaPromptStageV1>('series-bible')
  const [promptEditorScope, setPromptEditorScope] = useState<'work' | 'episode'>('work')
  const [promptEditorText, setPromptEditorText] = useState('')
  const promptEditorBaseline=useRef<{key:string;locale:LangCode;ownedBuiltin:boolean}|null>(null)
  const authoredPromptEditor=useRef<string|null>(null)
  const promptEditorKey=`${scopeKey}:${promptEditorStage}:${promptEditorScope}:${snapshot?.production.currentEpisodeNumber??0}`
  const editorBaseline=promptEditorBaseline.current
  const promptEditorPending=!editorBaseline || editorBaseline.key!==promptEditorKey || (editorBaseline.ownedBuiltin && editorBaseline.locale!==lang && authoredPromptEditor.current!==promptEditorKey)
  const editPromptText=(text:string)=>{authoredPromptEditor.current=promptEditorKey;setPromptEditorText(text)}
  const [resolvedPrompt, setResolvedPrompt] = useState<ResolvedMotionDramaPromptV1 | null>(null)
  const [rightsConfirmed, setRightsConfirmed] = useState(false)
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({})
  const [packManifests, setPackManifests] = useState<Partial<Record<MotionDramaProviderTargetV1, MotionDramaPromptPackManifest>>>({})
  const [copiedShotKey, setCopiedShotKey] = useState<string | null>(null)
  const [seedanceProfileId, setSeedanceProfileId] = useState<SeedanceProviderProfileId>(SEEDANCE_PROVIDER_PROFILE_IDS[0])
  const activeGeneration = useRef<{ key: string; scope: WorkspaceScope; episodeNumber: number; stage: MotionDramaPromptStageV1; runId: number | null; stopped: boolean; controller: AbortController } | null>(null)
  const aiConfig = useAIConfigStore(state => state.config)

  const reload = useCallback(async (followPhase = false) => {
    const key = scopeKey; const serial = ++reloadSerial.current
    const studio = await loadMotionDramaStudioV1(taskScope)
    const [report, releaseRows, promptRows] = await Promise.all([
      inspectMotionDramaQualityV1({ scope: taskScope, episodeNumber: studio.production.currentEpisodeNumber }),
      listMotionDramaReleasesV1(taskScope), listMotionDramaPromptOverridesV1(taskScope),
    ])
    const latestByProvider = [...studio.promptPacks]
      .filter(pack => pack.episodeNumber === studio.production.currentEpisodeNumber)
      .sort((a, b) => b.version - a.version)
      .filter((pack, index, rows) => rows.findIndex(row => row.provider === pack.provider) === index)
    const verified = await Promise.all(latestByProvider.map(async pack => {
      try { return [pack.provider, await verifyMotionDramaPromptPackV1(pack)] as const } catch { return null }
    }))
    const manifests = Object.fromEntries(verified.filter((value): value is NonNullable<typeof value> => value !== null)) as Partial<Record<MotionDramaProviderTargetV1, MotionDramaPromptPackManifest>>
    const sourceRows = await listActiveSourceUnits(studio.adaptation.id!)
    const urls: Record<string, string> = {}
    const selected = studio.assets.flatMap(subject => studio.assetVersions.filter(version => version.stableKey === subject.selectedVersionKey && version.blobObjectId != null).map(version => [subject.stableKey, version.blobObjectId!] as const))
    const frames = studio.shotReferences.filter(reference => reference.selected && reference.blobObjectId != null).map(reference => [reference.stableKey, reference.blobObjectId!] as const)
    await Promise.all([...selected, ...frames].map(async ([subjectKey, blobObjectId]) => { try { urls[subjectKey] = await mediaObjectDataUrlV1({ scope: taskScope, blobObjectId }) } catch { /* broken refs remain visibly absent */ } }))
    if (!isCurrentScope(key) || reloadSerial.current !== serial) return studio
    visibleEpisode.current = studio.production.currentEpisodeNumber
    setPackManifests(manifests)
    if (manifests.seedance?.version === 2 && SEEDANCE_PROVIDER_PROFILE_IDS.includes(manifests.seedance.providerProfile.id as SeedanceProviderProfileId)) setSeedanceProfileId(manifests.seedance.providerProfile.id as SeedanceProviderProfileId)
    setUnits(sourceRows); setSnapshot(studio); setQuality(report); setReleases(releaseRows); setOverrides(promptRows); setPreviewUrls(urls)
    if (followPhase) {
      const phaseMap: Record<string, View> = { source: 'source', 'series-bible': 'series-bible', 'asset-bible': 'asset-bible', 'episode-outline': 'episode-outline', script: 'episode-script', storyboard: 'shot-design', 'prompt-pack': 'prompt-pack', review: 'quality-review', 'release-ready': 'quality-review', complete: 'quality-review' }
      setView(phaseMap[studio.production.phase] ?? 'source')
    }
    return studio
  }, [isCurrentScope, scopeKey, taskScope])

  const showTaskCandidate = useCallback(async (runId: number, key: string, serial: number) => {
const ownedRequestLocale=getLang()

    const detail = await readMotionDramaTaskV1(taskScope, runId)
    if (!detail.candidate || (!detail.task.resuming && detail.task.status !== 'awaiting_confirmation')) throw new MotionUiErrorV1('msg_e07db11d34')
    const saved = detail.task.resuming ? null : await readMotionAuthorDraft(taskScope, `candidate:${runId}`, ownedRequestLocale)
    if (!isCurrentScope(key) || selectionSerial.current !== serial) return
    if (visibleEpisode.current !== detail.candidate.episodeNumber) throw new MotionUiErrorV1('msg_dd5ac562c6', { p0: String(detail.candidate.episodeNumber) })
    setCandidate({ scopeKey: key, runId, stage: detail.candidate.stage, resuming: detail.task.resuming,
      episodeNumber: detail.candidate.episodeNumber, text: saved ?? JSON.stringify(detail.authorPayload ?? detail.candidate.payload, null, 2) })
    setDraftStatus(detail.task.resuming ? motionUiTextV1(ownedRequestLocale, 'msg_73ed344050') : '')
  }, [isCurrentScope, taskScope])

  useEffect(() => {
    let active = true
    const key = scopeKey; const serial = ++selectionSerial.current
    setCandidate(null); setError(''); setBusy(false); setGenerating(false); setActiveRunId(null); setTaskBusy(null); setInspection(null)
    setDraftStatus(''); setTaskState({ key, rows: [] }); setShowPromptLibrary(false); setShowSourceStudio(false); setReleasePreview(null)
    const studioSubscription = liveQuery(async () => await loadMotionDramaStudioV1(taskScope)).subscribe({
      next: () => { if (active && isCurrentScope(key)) void reload().catch(cause => { if (active && isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_7ea4d1cfd1')) }) },
      error: cause => { if (active && isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_7ea4d1cfd1')) },
    })
    const taskSubscription = liveQuery(async () => await listMotionMaterialTasks(taskScope)).subscribe({
      next: rows => { if (active && isCurrentScope(key)) setTaskState({ key, rows }) },
      error: cause => { if (active && isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_3856d5d9f0')) },
    })
    void reload(true).then(async () => {
      const pending = await readPendingMotionDramaCandidateV1(taskScope)
      if (pending && active && isCurrentScope(key) && selectionSerial.current === serial) await showTaskCandidate(pending.snapshot.run.id, key, serial)
    }).catch(cause => { if (active && isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_34f535e49f')) })
    // Navigation only detaches this view. It cannot revoke an already sent request.
    return () => { active = false; studioSubscription.unsubscribe(); taskSubscription.unsubscribe() }
  }, [isCurrentScope, reload, scopeKey, setError, showTaskCandidate, taskScope])
  useEffect(() => {
    const operation = activeGeneration.current
    if (!operation || operation.key !== scopeKey || operation.runId == null || operation.stopped) return
    if (tasks.find(task => task.id === operation.runId)?.stoppedWaiting) { operation.stopped = true; setBusy(false); setGenerating(false) }
  }, [scopeKey, tasks])

  const inspectTask = async (runId: number) => {

    const key = scopeKey; const serial = ++inspectionSerial.current
    try {
      const detail = await readMotionDramaTaskV1(taskScope, runId)
      if (isCurrentScope(key) && inspectionSerial.current === serial) setInspection({ key, runId, detail })
    } catch (cause) {
      if (isCurrentScope(key) && inspectionSerial.current === serial) setInspection({ key, runId, error: cause instanceof Error ? cause : motionUiNoticeV1('msg_308f038965') })
    }
  }
  const stopTaskWaiting = async (runId: number) => {
const ownedRequestLocale=getLang()

    const key = scopeKey
    setTaskBusy(runId)
    try {
      const detail = await readMotionDramaTaskV1(taskScope, runId)
      await stopWaitingMotionDramaTaskV1(taskScope, runId, { generation: detail.task.generation, lastSequence: detail.task.lastSequence }, ownedRequestLocale)
      const operation = activeGeneration.current
      if (operation?.key === key && operation.runId === runId) operation.stopped = true
      if (isCurrentScope(key)) {
        if (operation?.key === key && operation.runId === runId) { setBusy(false); setGenerating(false) }
      }
    } catch (cause) { if (isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_545f85524b')) }
    finally { if (isCurrentScope(key)) setTaskBusy(null) }
  }
  const openTaskCandidate = async (runId: number, recover = false) => {

    const key = scopeKey; const serial = ++selectionSerial.current
    setTaskBusy(runId)
    try {
      await flushPendingEditsV1()
      if (recover) {
        const detail = await readMotionDramaTaskV1(taskScope, runId)
        if (!detail.candidate) throw new MotionUiErrorV1('msg_c547d95375')
        await recoverMotionDramaCandidateV1(taskScope, runId, { generation: detail.task.generation, lastSequence: detail.task.lastSequence, candidateHash: detail.candidate.candidateHash })
      }
      await showTaskCandidate(runId, key, serial)
    } catch (cause) { if (isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_e5f7f7cebb')) }
    finally { if (isCurrentScope(key)) setTaskBusy(null) }
  }

  useEffect(() => {
    if (!snapshot || !showPromptLibrary) return
    let active = true; const key = scopeKey
    void readMotionAuthorDraft(taskScope, `prompt-history:${promptEditorStage}:${promptEditorScope}:${snapshot.production.currentEpisodeNumber}`, getLang()).then(value=>{if(active&&isCurrentScope(key))setPromptHistory(JSON.parse(value??'[]'))}).catch(c=>{if(active&&isCurrentScope(key))setError(c)})
    void resolveMotionDramaPromptV1(taskScope, promptEditorStage, snapshot.production.currentEpisodeNumber, lang).then(value => {
      if (!active || !isCurrentScope(key)) return
      const definition = value.definition
      const selected = overrides.find(row => row.stage === promptEditorStage && row.scope === promptEditorScope && row.episodeNumber === (promptEditorScope === 'episode' ? snapshot.production.currentEpisodeNumber : null))
      const workFallback = overrides.find(row => row.stage === promptEditorStage && row.scope === 'work' && row.episodeNumber === null)?.instruction
      setResolvedPrompt(value)
      const text=selected?.instruction ?? (promptEditorScope === 'episode' ? workFallback : null) ?? definition.instruction
      const editorKey=`${key}:${promptEditorStage}:${promptEditorScope}:${snapshot.production.currentEpisodeNumber}`
      setPromptEditorText(current => authoredPromptEditor.current===editorKey ? current : text)
      promptEditorBaseline.current={key:editorKey,locale:lang,ownedBuiltin:!selected && !(promptEditorScope==='episode' && workFallback!==undefined)}
    }).catch(cause => { if (active && isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_a873b5b82a')) })
    return () => { active = false }
  }, [isCurrentScope, lang, promptEditorScope, promptEditorStage, showPromptLibrary, snapshot, scopeKey, setError, taskScope, overrides])

  const act = async (operation: () => Promise<unknown>, followPhase = false) => {

    if (busy) return
    const key = scopeKey
    setBusy(true); setError('')
    try { await operation(); if (isCurrentScope(key)) await reload(followPhase) }
    catch (cause) { if (isCurrentScope(key)) setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_0c3b4cf7aa')) }
    finally { if (isCurrentScope(key)) setBusy(false) }
  }

  const runStage = async (stage: MotionDramaPromptStageV1) => {
const ownedRequestLocale=getLang()

    if (!snapshot || busy || candidate || (activeGeneration.current?.key === scopeKey && !activeGeneration.current.stopped)) return
    const config = { ...aiConfig }
    if (!isAIConfigReady(config)) { setError(motionConfigNoticeV1(config)); return }
    const controller = new AbortController(); let timedOut = false
    const operation = { key: scopeKey, scope: { ...taskScope }, episodeNumber: snapshot.production.currentEpisodeNumber, stage, runId: null as number | null, stopped: false, controller }
    activeGeneration.current = operation
    selectionSerial.current += 1
    let timeout: number | undefined
    setBusy(true); setGenerating(true); setActiveRunId(null); setError('')
    try {
      const currentTasks = await listMotionMaterialTasks(operation.scope)
      if (!isCurrentScope(operation.key) || activeGeneration.current !== operation || operation.stopped || visibleEpisode.current !== operation.episodeNumber) return
      const unknown = currentTasks.filter(task => task.hasUnresolvedRequest && task.stage === stage)
      if (unknown.length && !await dialog.confirm({ title: motionDialogNoticeV1('msg_cdcacbe1c8'), message: motionDialogNoticeV1('msg_0dc89e7551', { p0: String(unknown.map(task => `#${task.id}`).join('、')) }), confirmText: motionDialogNoticeV1('msg_8f270dc4b8') })) return
      if (!isCurrentScope(operation.key) || activeGeneration.current !== operation || operation.stopped || visibleEpisode.current !== operation.episodeNumber) return
      timeout = window.setTimeout(() => { timedOut = true; controller.abort() }, 120_000)
      const result = await generateMotionDramaCandidateV1({ scope: operation.scope, stage, episodeNumber: operation.episodeNumber, authorInstruction, aiConfig: config, signal: controller.signal,
        onTaskCreated: task => { operation.runId = task.runId; if (isCurrentScope(operation.key) && activeGeneration.current === operation) setActiveRunId(task.runId) },
      locale:ownedRequestLocale})
      if (isCurrentScope(operation.key) && activeGeneration.current === operation && !operation.stopped && visibleEpisode.current === operation.episodeNumber) {
        setCandidate({ scopeKey: operation.key, runId: result.snapshot.run.id, stage: result.candidate.stage, episodeNumber: result.candidate.episodeNumber, text: JSON.stringify(result.candidate.payload, null, 2) })
      }
    } catch (cause) {
      if (isCurrentScope(operation.key) && activeGeneration.current === operation && !operation.stopped && visibleEpisode.current === operation.episodeNumber) {
        setError(timedOut ? motionUiNoticeV1('msg_1782c2813f') : cause instanceof Error ? cause.message : motionUiTextV1(ownedRequestLocale, 'msg_470f92db3d'))
      }
    } finally {
      window.clearTimeout(timeout)
      if (activeGeneration.current === operation) {
        activeGeneration.current = null
        if (isCurrentScope(operation.key) && !operation.stopped) { setGenerating(false); setBusy(false); setActiveRunId(null) }
      }
    }
  }

  const acceptCandidate = async () => {
const ownedRequestLocale=getLang()

    if (!candidate||!snapshot||busy) return
    const key = scopeKey; const selected = candidate; const capturedScope = { ...taskScope }
    if(!selected.resuming&&['episode-outline','episode-script','shot-design'].includes(selected.stage)&&(snapshot.shots.some(row=>row.episodeNumber===selected.episodeNumber)||(selected.stage==='episode-outline'&&snapshot.scenes.some(row=>row.episodeNumber===selected.episodeNumber)))){
      if(!await dialog.confirm({title:motionDialogNoticeV1('msg_4dd53ec940'),message:motionDialogNoticeV1('msg_2443a46157'),confirmText:motionDialogNoticeV1('msg_6faac0647a')}))return
      if (!isCurrentScope(key)) return
      try{await downloadJSON(await exportProjectJSON(capturedScope.projectId),motionUiTextV1(ownedRequestLocale, 'msg_2d77f3fc27', { p0: String(snapshot.work.title) }))}catch(c){if(isCurrentScope(key))setError(c);return}
    }
    if (!isCurrentScope(key) || visibleEpisode.current !== selected.episodeNumber) return
    await act(async () => {
      await flushPendingEditsV1()
      const payload=JSON.parse(selected.text)
      if(selected.runId) await adoptMotionDramaProfessionalCandidateV1({scope:capturedScope,runId:selected.runId,authorPayload:selected.resuming?undefined:payload})
      else await adoptMotionDramaCandidateV1({scope:capturedScope,stage:selected.stage,payload,episodeNumber:selected.episodeNumber,expectedProductionRevision:selected.productionRevision!,expectedAdaptationRevision:selected.adaptationRevision!})
      if (isCurrentScope(key)) { setCandidate(null);setAuthorInstruction('');setDraftStatus('') }
    },true)
  }

  const editCandidate=(text:string)=>{
    if(!candidate||candidate.resuming)return
    const currentScope = scopeKey; const capturedScope = { ...taskScope }
    setCandidate({...candidate,text});setDraftStatus(motionUiNoticeV1('msg_7e37ab22ad'))
    const key=candidate.runId?`candidate:${candidate.runId}`:`manual:${candidate.stage}:${candidate.episodeNumber}:${candidate.productionRevision}`
    void saveMotionAuthorDraft(capturedScope, key, text, getLang()).then(()=>{if(isCurrentScope(currentScope))setDraftStatus(motionUiNoticeV1('msg_16af4a6624'))}).catch(c=>{if(isCurrentScope(currentScope)){setDraftStatus(motionUiNoticeV1('msg_c8c1b1792a'));setError(c)}})
  }
  const openManual=async(stage:MotionDramaPromptStageV1)=>{
const ownedRequestLocale=getLang()

    if(!snapshot)return
    const currentScope = scopeKey; const serial = ++selectionSerial.current
    const key=`manual:${stage}:${snapshot.production.currentEpisodeNumber}:${snapshot.production.revision}`
    try{const text=await readMotionAuthorDraft(taskScope, key, ownedRequestLocale)??JSON.stringify(motionStageDraft(snapshot,stage,units.map(row=>row.sourceUnitKey)),null,2);if(isCurrentScope(currentScope)&&selectionSerial.current===serial&&visibleEpisode.current===snapshot.production.currentEpisodeNumber)setCandidate({scopeKey:currentScope,runId:0,stage,text,productionRevision:snapshot.production.revision,adaptationRevision:snapshot.adaptation.revision,episodeNumber:snapshot.production.currentEpisodeNumber})}catch(c){if(isCurrentScope(currentScope))setError(c)}
  }
  const syncSource=async()=>{
const ownedRequestLocale=getLang()

    if(!snapshot||!await dialog.confirm({title:motionDialogNoticeV1('msg_19d754623c'),message:motionDialogNoticeV1('msg_222955234c'),confirmText:motionDialogNoticeV1('msg_fd81a74ed6')}))return
    await act(async()=>{await downloadJSON(await exportProjectJSON(scope.projectId),motionUiTextV1(ownedRequestLocale, 'msg_bd2872dffd', { p0: String(snapshot.work.title) }));await resyncMotionDramaSourceV1({scope,expectedAdaptationRevision:snapshot.adaptation.revision,expectedProductionRevision:snapshot.production.revision})},true)
  }
  const exportBundle=async(release:CreationReleaseV1)=>{
const ownedRequestLocale=getLang()

    try{const blob=await exportMotionMaterialBundle(scope, release.id!, ownedRequestLocale);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${safeName(snapshot?.work.title??motionUiTextV1(ownedRequestLocale, 'msg_9af69965f1'))}-v${release.version}.zip`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(c){setError(c)}
  }
  const rejectCandidate = async () => {
    if (!candidate) return
    const key = scopeKey; const selected = candidate; const capturedScope = { ...taskScope }
    await act(async () => { if(selected.resuming)throw new MotionUiErrorV1('msg_80568a7513');if(selected.runId)await rejectMotionDramaProfessionalCandidateV1(capturedScope, selected.runId); if(isCurrentScope(key))setCandidate(null) })
  }

  const savePrompt = async () => {
const ownedRequestLocale=getLang()

    if (!snapshot) return
    await act(async () => {
      const historyKey=`prompt-history:${promptEditorStage}:${promptEditorScope}:${snapshot.production.currentEpisodeNumber}`
      const history=JSON.parse(await readMotionAuthorDraft(scope, historyKey, ownedRequestLocale)??'[]') as Array<{key:string;text:string}>
      const existing=await resolveMotionDramaPromptV1(scope, promptEditorStage, snapshot.production.currentEpisodeNumber, ownedRequestLocale)
      await saveMotionAuthorDraft(scope, historyKey, JSON.stringify([...history,{key:String(Date.now()),text:existing.instruction}]), ownedRequestLocale)
      await saveMotionDramaPromptOverrideV1({ scope, stage: promptEditorStage, overrideScope: promptEditorScope, episodeNumber: snapshot.production.currentEpisodeNumber, instruction: promptEditorText })
    })
  }

  const resetPrompt = async () => {
    if (!snapshot) return
    await act(async () => { await deleteMotionDramaPromptOverrideV1({ scope, stage: promptEditorStage, overrideScope: promptEditorScope, episodeNumber: snapshot.production.currentEpisodeNumber }); if(authoredPromptEditor.current===promptEditorKey)authoredPromptEditor.current=null })
  }

  const uploadRights = () => ({ version: 1 as const, source: 'author-upload' as const, commercialUse: 'allowed' as const, redistribution: 'allowed' as const, attribution: '', declaration: motionUiTextV1(getLang(), 'msg_b399320558'), declaredAt: Date.now() })

  const uploadSubject = (subjectKey: string, file?: File) => {
    if (!file || !snapshot || !rightsConfirmed) return
    void act(async () => commitMotionDramaAssetReferenceV1({ scope, subjectKey, data: await file.arrayBuffer(), rights: uploadRights() }))
  }

  const uploadFrame = (shotKey: string, file?: File, role:'start-frame'|'key-frame'|'end-frame'='start-frame') => {
    if (!file || !snapshot || !rightsConfirmed) return
    void act(async () => commitMotionDramaShotReferenceV1({ scope, shotKey, role, data: await file.arrayBuffer(), rights: uploadRights() }))
  }

  const compilePack = (provider: MotionDramaProviderTargetV1) => {
    if (!snapshot) return
    void act(() => compileMotionDramaPromptPackV1({ scope, episodeNumber: snapshot.production.currentEpisodeNumber, provider, providerProfileId: provider === 'seedance' ? seedanceProfileId : undefined, expectedProductionRevision: snapshot.production.revision , locale:getLang()}))
  }

  const exportLatestPack = async (provider: MotionDramaProviderTargetV1) => {

    if (!snapshot) return
    const rows = snapshot.promptPacks.filter(pack => pack.episodeNumber === snapshot.production.currentEpisodeNumber && pack.provider === provider).sort((a, b) => b.version - a.version)
    if (!rows[0]) { setError(motionUiNoticeV1('msg_4e36bd93b5', { p0: String(provider) })); return }
    try { const manifest = await verifyMotionDramaPromptPackV1(rows[0]); download(`${safeName(snapshot.work.title)}-EP${snapshot.production.currentEpisodeNumber}-${provider}-v${rows[0].version}.json`, JSON.stringify(manifest, null, 2)) } catch (cause) { setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_6e4445df69')) }
  }

  const copyProviderPrompt = async (shotKey: string, content: string) => {

    try {
      await navigator.clipboard.writeText(content)
      setCopiedShotKey(shotKey)
      window.setTimeout(() => setCopiedShotKey(current => current === shotKey ? null : current), 1_500)
    } catch { setError(motionUiNoticeV1('msg_d3196cc753')) }
  }

  const publish = (tier: MotionDramaPromptPackMaturityV1) => {
    if (!snapshot) return
    const target = snapshot.adaptation.targetSpec as import('../../lib/types').MotionDramaTargetSpecV1
    void act(() => publishMotionDramaReleaseV1({ scope, episodeNumbers:deliveryRange==='all'?Array.from({length:target.episodeCount},(_,i)=>i+1):[snapshot.production.currentEpisodeNumber], providers: target.providerTargets, tier, expectedProductionRevision: snapshot.production.revision , locale:getLang()}), false)
  }

  const exportRelease = async (release: CreationReleaseV1) => {

    if (!snapshot || !release.id) return
    try { const manifest = await readMotionDramaReleaseManifestV1(scope, release.id); download(`${safeName(snapshot.work.title)}-release-v${release.version}.json`, JSON.stringify(manifest, null, 2)) } catch (cause) { setError(cause instanceof Error ? cause : motionUiNoticeV1('msg_7871234638')) }
  }

  const currentStage = page==='image'?'image-prompts':page==='video'?'video-prompts':page==='frames'||page==='pack'||page==='versions'||page==='episodes'||page==='prompts'?null:generationStage(view,promptKind)
  useEffect(()=>{let cancelled=false;const key=scopeKey;setAuthorInstruction('');if(currentStage&&snapshot)void readMotionAuthorDraft(taskScope, `instruction:${currentStage}:${snapshot.production.currentEpisodeNumber}`, getLang()).then(value=>{if(!cancelled&&isCurrentScope(key))setAuthorInstruction(value??'')}).catch(c=>{if(!cancelled&&isCurrentScope(key))setError(c)});return()=>{cancelled=true}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[currentStage,snapshot?.production.currentEpisodeNumber,taskScope])
  const sourceWork = snapshot?.sourceWork ?? null
  const episode = snapshot?.episodes.find(row => row.episodeNumber === snapshot.production.currentEpisodeNumber)
  const scenes = snapshot?.scenes.filter(row => row.episodeNumber === snapshot.production.currentEpisodeNumber) ?? []
  const shots = snapshot?.shots.filter(row => row.episodeNumber === snapshot.production.currentEpisodeNumber) ?? []
  const targetSpec = snapshot?.adaptation.targetSpec as import('../../lib/types').MotionDramaTargetSpecV1 | undefined
  const seedanceManifest = packManifests.seedance?.version === 2 ? packManifests.seedance : null
  const sourceReady = snapshot?.adaptation.sourceCoverage === 'full-text'
  const stageDone = useMemo(() => new Set<View>([
    'source', ...(snapshot?.seriesBibleRecord ? ['series-bible' as View] : []), ...(snapshot?.assets.length ? ['asset-bible' as View] : []), ...(episode ? ['episode-outline' as View] : []), ...(scenes.length ? ['episode-script' as View] : []), ...(shots.length ? ['shot-design' as View] : []), ...(snapshot?.promptPacks.some(row => row.episodeNumber === snapshot.production.currentEpisodeNumber) ? ['prompt-pack' as View] : []), ...(quality?.ready ? ['quality-review' as View] : []),
  ]), [episode, quality?.ready, scenes.length, shots.length, snapshot])

  const taskHistory = (tasks.length > 0 || generating) && <section className="mm-tasks" aria-label={motionUiTextV1(getLang(), 'msg_4a5d78ab90')} data-testid="motion-task-history">
    <h4>{motionUiTextV1(getLang(), 'msg_c542f21d8c')}</h4><p>{motionUiTextV1(getLang(), 'msg_30e13370d5')}</p>
    {tasks.map(task => <article key={task.id} data-testid={`motion-task-${task.id}`}>
      <strong>#{task.id} · {task.stage ? motionPromptMetadataV1(getLang(),task.stage).label : motionUiTextV1(getLang(), 'msg_ae815af3d9')} · {motionTaskStatus(task)}</strong>
      {task.verified && <p>{motionUiTextV1(getLang(), 'msg_cd88e1ba92', { p0: motionJsxParamV1(task.requestedAttempts), p1: motionJsxParamV1(task.respondedAttempts), p2: motionJsxParamV1(task.hasUnresolvedRequest ? motionUiTextV1(getLang(), 'msg_c583703306') : '') })}</p>}
      {task.stoppedWaiting && <p>{motionUiTextV1(getLang(), 'msg_870cdcf49e')}</p>}
      {task.diagnostics.map((message, index) => { const native=motionOwnedDiagnosticTextV1(lang,message); return <p key={index}>{native.length > 600 ? motionUiTextV1(lang, 'msg_6ba7773383', { p0: native.slice(0, 600) }) : native}</p> })}
      <div><button onClick={() => void inspectTask(task.id)}>{motionUiTextV1(getLang(), 'msg_c51dd203e3')}</button>
        {task.canStopWaiting && <button disabled={taskBusy !== null || (busy && !generating)} onClick={() => void stopTaskWaiting(task.id)}>{motionUiTextV1(getLang(), 'msg_4622e3526b')}</button>}
        {task.canRecoverCandidate && <button disabled={taskBusy !== null || busy} onClick={() => void openTaskCandidate(task.id, true)}>{motionUiTextV1(getLang(), 'msg_483e8e141c')}</button>}
        {(task.resuming || (task.candidateState === 'available' && task.status === 'awaiting_confirmation')) && <button disabled={taskBusy !== null || busy} onClick={() => void openTaskCandidate(task.id)}>{task.resuming ? motionUiTextV1(getLang(), 'msg_83508e0d22') : task.stoppedWaiting ? motionUiTextV1(getLang(), 'msg_4fc2e56a4e') : motionUiTextV1(getLang(), 'msg_8ec46db6d6')}</button>}
      </div>
    </article>)}
    {inspection?.key === scopeKey && <details open><summary>{motionUiTextV1(getLang(), 'msg_fb3c5fc9ac', { p0: motionJsxParamV1(inspection.runId) })}</summary>
      {inspection.error ? <p role="alert">{motionFailureTextV1(getLang(),inspection.error)}</p> : inspection.detail && <>
        <p>{inspection.detail.task.rawResponseReferences.length ? motionUiTextV1(getLang(), 'msg_a56f8fe0e6') : motionUiTextV1(getLang(), 'msg_28acff9189')}</p>
        <pre>{JSON.stringify({ task: inspection.detail.task, events: inspection.detail.snapshot.events, candidate: inspection.detail.candidate, authorPayload: inspection.detail.authorPayload }, null, 2)}</pre>
      </>}
    </details>}
  </section>
  if (!snapshot) return <div className="motion-loading">{taskHistory}<p>{motionFailureTextV1(getLang(),error)||motionUiTextV1(getLang(), 'msg_7b40d3fc85')}</p></div>

  const sourceProject: Project = { ...project, activeWorldId: snapshot.adaptation.worldId, activeWorkId: snapshot.adaptation.sourceWorkId }
  const sourceScope: WorkspaceScope = { projectId: scope.projectId, worldId: scope.worldId, workId: snapshot.adaptation.sourceWorkId! }

  return <div className={`motion-studio ${page?'motion-integrated':''}`} data-testid="motion-drama-studio">
    <header className="motion-hero">
      <div className="motion-hero-copy"><h2>{snapshot.work.title}</h2><div className="motion-hero-tags"><span>{targetSpec?.aspectRatio}</span><span>{motionUiTextV1(getLang(), 'msg_cc111ed220', { p0: motionJsxParamV1(targetSpec?.targetSecondsPerEpisode) })}</span><span>{motionUiTextV1(getLang(), 'msg_30b49c48c4', { p0: motionJsxParamV1(targetSpec?.episodeCount) })}</span><span>{motionChoiceTextV1(lang,targetSpec?.narrativeMode ?? '')}</span></div></div>
      <div className="motion-episode-switch"><select aria-label={motionUiTextV1(getLang(), 'msg_1e8f4d8a46')} value={snapshot.production.currentEpisodeNumber} onChange={event => void act(() => setCurrentMotionDramaEpisodeV1({ scope, episodeNumber: Number(event.target.value), expectedRevision: snapshot.production.revision }), true)}>{Array.from({ length: targetSpec?.episodeCount ?? 1 }, (_, index) => <option key={index + 1} value={index + 1}>{motionUiTextV1(getLang(), 'msg_4d8a027933', { p0: motionJsxParamV1(index + 1) })}</option>)}</select><span className={`motion-source-state ${snapshot.sourceFreshness.status}`}>{snapshot.sourceFreshness.status === 'unchanged' ? motionUiTextV1(getLang(), 'msg_41944f22c4') : motionUiTextV1(getLang(), 'msg_a01a1e1daa')}</span></div>
    </header>

    <div className="motion-shell">
      <aside className="motion-rail"><div className="motion-progress-line" />{VIEWS.map((item, index) => { const Icon = item.icon; return <button key={item.id} className={view === item.id ? 'active' : ''} onClick={() => setView(item.id)}><span className={stageDone.has(item.id) ? 'done' : ''}>{stageDone.has(item.id) ? <Check /> : <Icon />}</span><div><small>{String(index + 1).padStart(2, '0')}</small><strong>{item.label}</strong><em>{item.note}</em></div><ChevronRight /></button> })}<button className="motion-library-button" onClick={() => setShowPromptLibrary(true)}><Library /><div><strong>{motionUiTextV1(getLang(), 'msg_254eb32b14')}</strong><em>{motionUiTextV1(getLang(), 'msg_ea0a184838')}</em></div></button></aside>

      <main className="motion-workbench">
        <section className="motion-stage-head"><div><span>{motionUiTextV1(getLang(), 'msg_91fa28bf3b', { p0: motionJsxParamV1(VIEWS.findIndex(item => item.id === view) + 1) })}</span><h3>{VIEWS.find(item => item.id === view)?.label}</h3><p>{VIEWS.find(item => item.id === view)?.note}</p></div>{currentStage && <button className="motion-primary" title={sourceReady ? undefined : motionUiTextV1(getLang(), 'msg_3fd0a5331f')} onClick={() => void runStage(currentStage)} disabled={busy || Boolean(candidate) || !sourceReady}>{generating ? <Loader2 className="spin" /> : <Sparkles />}{motionUiTextV1(getLang(), 'msg_68320205e9')}</button>}</section>

        {generating && <div className="motion-generating"><span><Loader2 className="spin" />{motionUiTextV1(getLang(), 'msg_ba9e53e7e6', { p0: motionJsxParamV1(activeGeneration.current?.key === scopeKey ? motionPromptMetadataV1(getLang(),activeGeneration.current.stage).profession : motionUiTextV1(getLang(), 'msg_2a922c8433')), p1: motionJsxParamV1(activeRunId ? ` #${activeRunId}` : motionUiTextV1(getLang(), 'msg_8302c618cd')) })}</span>{activeRunId && <button disabled={taskBusy !== null} onClick={() => void stopTaskWaiting(activeRunId)}><X />{motionUiTextV1(getLang(), 'msg_4622e3526b')}</button>}</div>}
        {taskHistory}
        {currentStage&&currentStage!=='quality-review'&&<div className="mm-edit-actions"><button disabled={busy||!!candidate||!sourceReady} onClick={()=>void openManual(currentStage)}>{motionUiTextV1(getLang(), 'msg_203b839be7')}</button><small>{motionUiTextV1(getLang(), 'msg_0a4f19a98d')}</small></div>}
        {page==='episodes'&&<section className="mm-episode-grid">{Array.from({length:targetSpec?.episodeCount??1},(_,i)=>{const ep=snapshot.episodes.find(row=>row.episodeNumber===i+1);return <article key={i}><h4>{motionUiTextV1(getLang(), 'msg_ecfdbc85ec', { p0: motionJsxParamV1(i+1), p1: motionJsxParamV1(ep?.title??motionUiTextV1(getLang(), 'msg_289bbfd152')) })}</h4><p>{ep?.logline??motionUiTextV1(getLang(), 'msg_6da4e4f8e5')}</p><p>{ep?.continuityOut.join('；')}</p><button onClick={()=>void act(async()=>{await setCurrentMotionDramaEpisodeV1({scope,episodeNumber:i+1,expectedRevision:snapshot.production.revision});navigate(`/motion/beats?work=${scope.workId}`)})}>{motionUiTextV1(getLang(), 'msg_2bda8d8691')}</button></article>})}</section>}
        {page==='prompts'&&<section className="lf-paper"><h3>{motionUiTextV1(getLang(), 'msg_aa2b5e59e6')}</h3><p>{motionUiTextV1(getLang(), 'msg_ccab0d03c4')}</p><button onClick={()=>setShowPromptLibrary(true)}>{motionUiTextV1(getLang(), 'msg_046af93956')}</button></section>}
        {snapshot.sourceFreshness.status !== 'unchanged' && <div className="motion-warning"><AlertTriangle /><div><strong>{motionUiTextV1(getLang(), 'msg_532777985c')}</strong><p>{motionUiTextV1(getLang(), 'msg_be7e45f727')}</p></div><button onClick={()=>void syncSource()}>{motionUiTextV1(getLang(), 'msg_9a2beab91d')}</button></div>}
        {!sourceReady && <div className="motion-warning"><BookOpenText /><div><strong>{motionUiTextV1(getLang(), 'msg_a5b5dff92f')}</strong><p>{motionUiTextV1(getLang(), 'msg_404d3ba482')}</p></div>{view !== 'source' && <button onClick={()=>page?navigate(`/motion/source?work=${scope.workId}`):setView('source')}>{motionUiTextV1(getLang(), 'msg_a5208ba485')}</button>}</div>}

        {view === 'source' && page!=='prompts' && <section className="motion-source-panel"><div className="motion-source-summary"><span><Archive />{motionUiTextV1(getLang(), 'msg_1045ed21c3', { p0: motionJsxParamV1(snapshot.adaptation.activeSourceManifestVersion) })}</span><h4>{sourceWork?.title ?? motionUiTextV1(getLang(), 'msg_70dc3c9e8b')}</h4><p>{sourceWork?.description || motionUiTextV1(getLang(), 'msg_fa768d928e')}</p><dl><div><dt>{motionUiTextV1(getLang(), 'msg_4ce4c98eb2')}</dt><dd>{snapshot.adaptation.sourceCoverage === 'full-text' ? motionUiTextV1(getLang(), 'msg_435f598c72') : motionUiTextV1(getLang(), 'msg_e2d29e032f')}</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_253aaff19a')}</dt><dd>{motionUiTextV1(getLang(), 'msg_b49c46df3a')}</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_1e9b3dc5ae')}</dt><dd>{motionUiTextV1(getLang(), 'msg_cebc610391')}</dd></div></dl><button className="motion-secondary" onClick={() => setShowSourceStudio(value => !value)}><BookOpenText />{showSourceStudio ? motionUiTextV1(getLang(), 'msg_3455d0e3ff') : motionUiTextV1(getLang(), 'msg_755778290f')}</button></div>{units.length>0&&<details className="mm-source-units"><summary>{motionUiTextV1(getLang(), 'msg_b99f4abfae', { p0: motionJsxParamV1(units.length) })}</summary>{units.map(unit=><article key={unit.sourceUnitKey}><h4>{unit.label}</h4><p>{unit.summary}</p><small>{motionUiTextV1(getLang(), 'msg_024d3fde34', { p0: motionJsxParamV1(unit.wordCount), p1: motionJsxParamV1(unit.manifestVersion) })}</small></article>)}</details>}{showSourceStudio && sourceWork && <div className="motion-embedded-novel"><Suspense fallback={<div className="motion-loading">{motionUiTextV1(getLang(), 'msg_b4afd6efac')}</div>}>{sourceWork.novelProfile==='short'?<ShortNovelStudio structured project={sourceProject} scope={sourceScope}/>:<div className="lf-paper"><h4>{motionUiTextV1(getLang(), 'msg_a325d1ade4')}</h4><p>{motionUiTextV1(getLang(), 'msg_45d38a7f9b')}</p><Link onClick={e=>{e.preventDefault();void import('../../lib/workspace/works').then(m=>m.switchActiveWork(scope.projectId,sourceWork.id!)).then(()=>navigate(`/workspace/${scope.projectId}?module=info`)).catch(c=>setError(c))}} to={`/workspace/${scope.projectId}?module=info`}>{motionUiTextV1(getLang(), 'msg_3652ae3ad7')}</Link></div>}</Suspense></div>}</section>}

        {view === 'series-bible' && page!=='episodes' && <section className="motion-bible">{snapshot.seriesBibleRecord ? <><div className="motion-promise"><span>{motionUiTextV1(getLang(), 'msg_8a094cd148', { p0: motionJsxParamV1(snapshot.seriesBibleRecord.version) })}</span><h4>{snapshot.seriesBibleRecord.bible.titlePromise}</h4><p>{snapshot.seriesBibleRecord.bible.logline}</p></div><div className="motion-bible-grid"><article><small>{motionUiTextV1(getLang(), 'msg_1a1b36b0aa')}</small><p>{snapshot.seriesBibleRecord.bible.storyEngine}</p></article><article><small>{motionUiTextV1(getLang(), 'msg_9cce497910')}</small><p>{snapshot.seriesBibleRecord.bible.seasonArc}</p></article><article><small>{motionUiTextV1(getLang(), 'msg_ada1f56a2b')}</small><p>{snapshot.seriesBibleRecord.bible.protagonistArc}</p></article><article><small>{motionUiTextV1(getLang(), 'msg_038f3da239')}</small><p>{snapshot.seriesBibleRecord.bible.episodeArchitecture}</p></article></div><div className="motion-chip-groups"><div><strong>{motionUiTextV1(getLang(), 'msg_5582bbdf9a')}</strong>{snapshot.seriesBibleRecord.bible.hookPatterns.map(item => <span key={item}>{item}</span>)}</div><div><strong>{motionUiTextV1(getLang(), 'msg_374560ab42')}</strong>{snapshot.seriesBibleRecord.bible.continuityRules.map(item => <span key={item}>{item}</span>)}</div></div></> : <EmptyStage icon={Library} title={motionUiTextV1(getLang(), 'msg_6e66bf74f2')} text={motionUiTextV1(getLang(), 'msg_74f2ea3201')} />}</section>}

        {view === 'asset-bible' && <section><div className="mm-material-filters"><label>{motionUiTextV1(getLang(), 'msg_d97d22cf37')}<select aria-label={motionUiTextV1(getLang(), 'msg_d97d22cf37')} value={assetFilter} onChange={e=>setAssetFilter(e.target.value)}>{[['all',motionUiTextV1(getLang(), 'msg_5c55a67935')],['style',motionUiTextV1(getLang(), 'msg_ba21dda50e')],['character',motionUiTextV1(getLang(), 'msg_c47b54e84e')],['costume',motionUiTextV1(getLang(), 'msg_be24524d45')],['location',motionUiTextV1(getLang(), 'msg_7f72f06a88')],['prop',motionUiTextV1(getLang(), 'msg_7483f8ec95')],['voice',motionUiTextV1(getLang(), 'msg_6ab9d2bde9')],['sound',motionUiTextV1(getLang(), 'msg_473400815c')]].map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><input aria-label={motionUiTextV1(getLang(), 'msg_ef17b330cb')} placeholder={motionUiTextV1(getLang(), 'msg_59c056157f')} value={assetSearch} onChange={e=>setAssetSearch(e.target.value)}/></div><div className="motion-rights"><label><input type="checkbox" checked={rightsConfirmed} onChange={event => setRightsConfirmed(event.target.checked)} />{motionUiTextV1(getLang(), 'msg_7707909a4f')}</label><span>{motionUiTextV1(getLang(), 'msg_3c3b00c589')}</span></div>{snapshot.assets.length ? <div className="motion-assets">{snapshot.assets.filter(subject=>(assetFilter==='all'||subject.kind===assetFilter)&&`${subject.label} ${subject.identity}`.includes(assetSearch)).map(subject => { const actual = snapshot.assetVersions.find(version => version.stableKey === subject.selectedVersionKey && version.blobObjectId != null); const isAudio = subject.kind === 'voice' || subject.kind === 'sound'; return <article key={subject.stableKey}><div className={`motion-asset-visual ${isAudio ? 'audio' : ''}`}>{previewUrls[subject.stableKey] ? isAudio ? <audio src={previewUrls[subject.stableKey]} controls preload="metadata" aria-label={motionUiTextV1(getLang(), 'msg_e8e4394145', { p0: String(subject.label) })} /> : <img src={previewUrls[subject.stableKey]} alt={motionUiTextV1(getLang(), 'msg_35ef036139', { p0: String(subject.label) })} /> : <span>{motionChoiceTextV1(lang,isAudio ? 'sound' : subject.kind)}</span>}<em>{motionChoiceTextV1(lang,actual ? 'reference-locked' : 'prompt-only')}</em></div><div className="motion-asset-copy"><small>{motionChoiceTextV1(lang,subject.kind)} · {subject.stableKey}</small><h4>{subject.label}</h4><p>{subject.identity}</p><button disabled={busy} onClick={()=>void dialog.confirm({title:motionDialogNoticeV1('msg_a4fa33eb9f'),message:motionDialogNoticeV1('msg_275034c1c8'),confirmText:motionDialogNoticeV1('msg_f96a6b0fab')}).then(ok=>{if(ok)void act(()=>removeMotionMaterialSubject({scope,subjectKey:subject.stableKey,expectedRevision:snapshot.production.revision}))})}>{motionUiTextV1(getLang(), 'msg_f96a6b0fab')}</button><details><summary>{motionUiTextV1(getLang(), 'msg_48b5819760')}</summary><p>{subject.appearance}</p><p>{subject.basePrompt}</p><p>{subject.negativePrompt}</p><p>{subject.referenceBrief}</p></details><label>{motionUiTextV1(getLang(), 'msg_e7afe6c5dd')}<select aria-label={motionUiTextV1(getLang(), 'msg_d08b3aaca4', { p0: String(subject.label) })} value={subject.selectedVersionKey??''} disabled={busy} onChange={e=>void act(()=>selectMotionMaterialReference({scope,subjectKey:subject.stableKey,versionKey:e.target.value||null,expectedRevision:snapshot.production.revision}))}><option value="">{motionUiTextV1(getLang(), 'msg_96a98657bf')}</option>{snapshot.assetVersions.filter(v=>v.subjectKey===subject.stableKey&&v.blobObjectId!=null).map(v=><option key={v.stableKey} value={v.stableKey}>v{v.version} · {v.referenceNotes||motionUiTextV1(getLang(), 'msg_83a8f18a3f')}</option>)}</select></label><div>{subject.continuityLocks.map(lock => <span key={lock}>{lock}</span>)}</div><label className={rightsConfirmed ? 'motion-upload' : 'motion-upload disabled'}><Upload />{isAudio ? motionUiTextV1(getLang(), 'msg_384e39905e') : motionUiTextV1(getLang(), 'msg_a384219606')}<input type="file" accept={isAudio ? 'audio/mpeg,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.ogg,.m4a' : 'image/png,image/jpeg,image/webp'} disabled={!rightsConfirmed || busy} onChange={event => uploadSubject(subject.stableKey, event.target.files?.[0])} /></label></div></article> })}</div> : <EmptyStage icon={Boxes} title={motionUiTextV1(getLang(), 'msg_83b279c9da')} text={motionUiTextV1(getLang(), 'msg_fa827ab750')} />}</section>}

        {view === 'episode-outline' && (episode ? <section className="motion-episode"><div className="motion-episode-title"><span>{motionUiTextV1(getLang(), 'msg_c1596147e7', { p0: motionJsxParamV1(String(episode.episodeNumber).padStart(2, '0')) })}</span><div><h4>{episode.title}</h4><p>{episode.logline}</p></div><strong>{episode.beats.reduce((sum, beat) => sum + beat.targetSeconds, 0)}s</strong></div><div className="motion-hook"><strong>{motionUiTextV1(getLang(), 'msg_6e10953f3e')}</strong><p>{episode.openingHook}</p></div><div className="motion-beats">{episode.beats.map((beat, index) => <article key={beat.stableKey}><span>{String(index + 1).padStart(2, '0')}</span><div><small>{beat.function} · {beat.targetSeconds}s</small><h5>{beat.visibleAction}</h5><p>{beat.conflict}</p><em>{beat.turn}</em></div></article>)}</div><div className="motion-hook end"><strong>{motionUiTextV1(getLang(), 'msg_7a66eabf63')}</strong><p>{episode.endHook}</p></div></section> : <EmptyStage icon={Layers3} title={motionUiTextV1(getLang(), 'msg_07dedcf510', { p0: String(snapshot.production.currentEpisodeNumber) })} text={motionUiTextV1(getLang(), 'msg_14ae7bf016')} />)}

        {view === 'episode-script' && (scenes.length ? <section className="motion-scenes">{scenes.map(scene => <article key={scene.stableKey}><header><span>{String(scene.sceneNumber).padStart(2, '0')}</span><div><small>{scene.heading}</small><h4>{scene.dramaticPurpose}</h4></div><strong>{scene.estimatedSeconds}s</strong></header><p className="motion-action">{scene.visibleAction}</p><div className="motion-dialogue">{scene.dialogue.map((line, index) => <p key={`${line.speakerKey}-${index}`}><strong>{line.speakerKey}</strong><span>{line.text}</span><em>{line.delivery}</em></p>)}</div><footer><span>{motionUiTextV1(getLang(), 'msg_f15a7691a5', { p0: motionJsxParamV1(scene.entryState) })}</span><ChevronRight /><span>{motionUiTextV1(getLang(), 'msg_9b6b868f27', { p0: motionJsxParamV1(scene.exitState) })}</span></footer></article>)}</section> : <EmptyStage icon={Clapperboard} title={motionUiTextV1(getLang(), 'msg_b3e8842493')} text={motionUiTextV1(getLang(), 'msg_7364f4465c')} />)}

        {view==='shot-design'&&<section><div className="motion-rights"><label><input type="checkbox" checked={rightsConfirmed} onChange={e=>setRightsConfirmed(e.target.checked)}/>{motionUiTextV1(getLang(), 'msg_82ef517ca1')}</label><p>{motionUiTextV1(getLang(), 'msg_a5038a08a3')}</p></div>{shots.length?<div className="motion-storyboard">{shots.map(shot=><article key={shot.stableKey}><div className="motion-shot-copy"><small>{motionUiTextV1(getLang(), 'msg_33641b0458', { p0: motionJsxParamV1(shot.shotNumber), p1: motionJsxParamV1(shot.targetSeconds), p2: motionChoiceTextV1(lang,shot.shotSize) })}</small><h4>{shot.visibleAction}</h4><p>{shot.composition}</p><p>{shot.performance}</p><p>{shot.lighting}</p><p>{shot.dialogue}</p><div className="mm-frames">{(['start-frame','key-frame','end-frame'] as const).map((role,i)=>{const rows=snapshot.shotReferences.filter(row=>row.shotKey===shot.stableKey&&row.role===role);const selected=rows.find(row=>row.selected);const label=[motionUiTextV1(getLang(), 'msg_5b028a656e'),motionUiTextV1(getLang(), 'msg_178fd037ae'),motionUiTextV1(getLang(), 'msg_4e332402a4')][i];return <section key={role}><h5>{label}</h5>{selected&&previewUrls[selected.stableKey]?<img src={previewUrls[selected.stableKey]} alt={motionUiTextV1(getLang(), 'msg_43610884d4', { p0: String(shot.shotNumber), p1: String(label) })}/>:<div className="mm-frame-empty">{motionUiTextV1(getLang(), 'msg_3c061c551a', { p0: motionJsxParamV1(label) })}</div>}<p>{[shot.firstFramePrompt,shot.keyFramePrompt,shot.lastFramePrompt][i]||motionUiTextV1(getLang(), 'msg_2b8569bac0')}</p><select aria-label={motionUiTextV1(getLang(), 'msg_faf44f7b05', { p0: String(shot.shotNumber), p1: String(label) })} value={selected?.stableKey??''} disabled={busy} onChange={e=>void act(()=>selectMotionFrameReference({scope,shotKey:shot.stableKey,role,referenceKey:e.target.value||null,expectedRevision:snapshot.production.revision}))}><option value="">{motionUiTextV1(getLang(), 'msg_dd32e9d63b')}</option>{rows.map((row,j)=><option key={row.stableKey} value={row.stableKey}>{motionUiTextV1(getLang(), 'msg_fe01fab5a1', { p0: motionJsxParamV1(j+1), p1: motionJsxParamV1(new Date(row.createdAt).toLocaleString()) })}</option>)}</select><label className="motion-upload">{motionUiTextV1(getLang(), 'msg_cf0940ca2b', { p0: motionJsxParamV1(label) })}<input aria-label={motionUiTextV1(getLang(), 'msg_c5f4038ce6', { p0: String(shot.shotNumber), p1: String(label) })} type="file" accept="image/png,image/jpeg,image/webp" disabled={!rightsConfirmed||busy} onChange={e=>uploadFrame(shot.stableKey,e.target.files?.[0],role)}/></label></section>})}</div></div></article>)}</div>:<EmptyStage icon={Film} title={motionUiTextV1(getLang(), 'msg_c4541858e9')} text={motionUiTextV1(getLang(), 'msg_bb6304be2b')}/>}</section>}


        {view === 'prompt-pack' && page!=='image' && page!=='video' && <section className="motion-pack-stage">
          <div className="motion-ir-switch"><button className={promptKind === 'image' ? 'active' : ''} onClick={() => setPromptKind('image')}>{motionUiTextV1(getLang(), 'msg_32fb20f50a')}</button><button className={promptKind === 'video' ? 'active' : ''} onClick={() => setPromptKind('video')}>{motionUiTextV1(getLang(), 'msg_16008556dc')}</button><span>{motionUiTextV1(getLang(), 'msg_062ec038f5', { p0: motionJsxParamV1(shots.filter(shot => promptKind === 'image' ? shot.imagePrompt : shot.videoPrompt).length), p1: motionJsxParamV1(shots.length) })}</span></div>
          <p className="motion-pack-intro">{motionUiTextV1(getLang(), 'msg_9bd5f47fe0')}</p>
          <div className="motion-provider-grid">{(targetSpec?.providerTargets ?? []).map(provider => {
            const pack = snapshot.promptPacks.filter(row => row.episodeNumber === snapshot.production.currentEpisodeNumber && row.provider === provider).sort((a, b) => b.version - a.version)[0]
            const manifest = packManifests[provider]
            const direct = manifest?.version === 2 && manifest.directUseReady
            return <article key={provider}><span>{provider.toUpperCase()}</span><h4>{provider === 'seedance' ? motionUiTextV1(getLang(), 'msg_5ac3a14f07') : provider === 'runway' ? motionUiTextV1(getLang(), 'msg_87b97700ae') : provider === 'ltx' ? motionUiTextV1(getLang(), 'msg_7dc3e8b7a5') : motionUiTextV1(getLang(), 'msg_e96bbcbf9f')}</h4><p>{pack ? `v${pack.version} · ${direct ? motionUiTextV1(getLang(), 'msg_72d9ac09f2') : pack.maturity === 'reference-ready' ? motionUiTextV1(getLang(), 'msg_4bf85f3c3d') : motionUiTextV1(getLang(), 'msg_a0c3aead74')}` : motionUiTextV1(getLang(), 'msg_8b000f7365')}</p>{provider === 'seedance' && <select aria-label={motionUiTextV1(getLang(), 'msg_bc05aaa1c7')} value={seedanceProfileId} onChange={event => setSeedanceProfileId(event.target.value as SeedanceProviderProfileId)}><option value="seedance-2.5-2026-07">{motionUiTextV1(getLang(), 'msg_73fd29ae36')}</option><option value="seedance-2.0-2026-02">{motionUiTextV1(getLang(), 'msg_060f2c88b6')}</option></select>}<div><button onClick={() => compilePack(provider)} disabled={busy || shots.some(shot => !shot.imagePrompt || !shot.videoPrompt)}><RefreshCw />{pack ? motionUiTextV1(getLang(), 'msg_dca14abb77') : motionUiTextV1(getLang(), 'msg_25cdb4b176')}</button><button onClick={() => void exportLatestPack(provider)} disabled={!pack}><Download />{motionUiTextV1(getLang(), 'msg_76420433f2')}</button></div></article>
          })}</div>

          {seedanceManifest && <section className="motion-execution-pack" aria-label={motionUiTextV1(getLang(), 'msg_aa79bff80d')}>
            <header><div><span>{motionUiTextV1(getLang(), 'msg_6442995daf')}</span><h4>{motionUiTextV1(getLang(), 'msg_0940b90a4e')}</h4><p>{motionUiTextV1(getLang(), 'msg_9751a8eaa8', { p0: motionJsxParamV1(seedanceManifest.providerProfile.label), p1: motionJsxParamV1(seedanceManifest.target.aspectRatio), p2: motionJsxParamV1(seedanceManifest.providerProfile.limits.maxDurationSeconds), p3: motionJsxParamV1(seedanceManifest.providerProfile.limits.maxImages), p4: motionJsxParamV1(seedanceManifest.providerProfile.limits.maxAudios) })}</p></div><strong className={seedanceManifest.directUseReady ? 'ready' : ''}>{seedanceManifest.directUseReady ? motionUiTextV1(getLang(), 'msg_72d9ac09f2') : motionUiTextV1(getLang(), 'msg_91ff10329f')}</strong></header>
            <ol className="motion-run-checklist">{seedanceManifest.executionPlan.operatorChecklist.map(item => <li key={item}>{item}</li>)}</ol>
            <div className="motion-execution-shots">{seedanceManifest.shots.map((shot, index) => <article key={shot.shotKey}>
              <header><span>{motionUiTextV1(getLang(), 'msg_c2c61f6b99', { p0: motionJsxParamV1(String(index + 1).padStart(2, '0')) })}</span><div><strong>{motionUiTextV1(getLang(), 'msg_1b09e571a3', { p0: motionJsxParamV1(shot.durationSeconds), p1: motionJsxParamV1(shot.generation.candidateCount) })}</strong><small>{shot.continuity.strategy} · {shot.generation.mode}</small></div><em className={shot.directUseReady ? 'ready' : ''}>{shot.directUseReady ? 'READY' : 'MATERIALS PENDING'}</em></header>
              <div className="motion-slot-map"><strong>{motionUiTextV1(getLang(), 'msg_2fd0c8c880')}</strong>{shot.providerInputs.map(input => <div key={input.slot} className={input.ready ? 'ready' : ''}><span>{input.uploadOrder}</span><b>{input.slot}</b><p>{input.purpose}</p><em>{input.ready ? motionUiTextV1(getLang(), 'msg_ab27f80d04') : motionUiTextV1(getLang(), 'msg_f65711a179')}</em></div>)}</div>
              <div className="motion-handoff"><strong>{motionUiTextV1(getLang(), 'msg_770be49c2d')}</strong><p>{shot.continuity.operatorInstruction}</p><small>{shot.continuity.transition}</small></div>
              <details open><summary>{motionUiTextV1(getLang(), 'msg_a3cdcd0c98')}<button aria-label={motionUiTextV1(getLang(), 'msg_75e839f5a2', { p0: String(index + 1) })} onClick={event => { event.preventDefault(); void copyProviderPrompt(shot.shotKey, shot.providerPrompt) }}><Copy />{copiedShotKey === shot.shotKey ? motionUiTextV1(getLang(), 'msg_8f6f8d979c') : motionUiTextV1(getLang(), 'msg_63d90d9773')}</button></summary><pre>{shot.providerPrompt}</pre></details>
              <details><summary>{motionUiTextV1(getLang(), 'msg_6c73ce2f34')}</summary><ul>{shot.generation.selectionChecks.map(check => <li key={check}>{check}</li>)}</ul></details>
              <details><summary>{motionUiTextV1(getLang(), 'msg_56e8b2141f')}</summary><dl><div><dt>{motionUiTextV1(getLang(), 'msg_fa922a1e10')}</dt><dd>{shot.retryPrompts.identityDrift}</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_909f2bfe25')}</dt><dd>{shot.retryPrompts.motionFailure}</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_b73bfb5d5c')}</dt><dd>{shot.retryPrompts.continuityFailure}</dd></div></dl></details>
            </article>)}</div>
          </section>}
        </section>}

        {(page==='image'||page==='video')&&<section className="mm-ir-list">{shots.length?shots.map(shot=><article key={shot.stableKey}><h4>{motionUiTextV1(getLang(), 'msg_9bd31d9d85', { p0: motionJsxParamV1(shot.shotNumber), p1: motionJsxParamV1(shot.visibleAction) })}</h4>{(page==='image'?[[motionUiTextV1(getLang(), 'msg_c8d0115ae6'),shot.imagePrompt],[motionUiTextV1(getLang(), 'msg_a331dc303a'),shot.negativeImagePrompt],[motionUiTextV1(getLang(), 'msg_5b028a656e'),shot.firstFramePrompt],[motionUiTextV1(getLang(), 'msg_178fd037ae'),shot.keyFramePrompt],[motionUiTextV1(getLang(), 'msg_4e332402a4'),shot.lastFramePrompt]]:[[motionUiTextV1(getLang(), 'msg_1be8110ec8'),shot.videoPrompt],[motionUiTextV1(getLang(), 'msg_bad6dff298'),shot.negativeVideoPrompt]]).map(([label,text])=><div key={label}><h5>{label}</h5><p>{text||motionUiTextV1(getLang(), 'msg_1c64182187')}</p></div>)}</article>):<p>{motionUiTextV1(getLang(), 'msg_d0c6121169')}</p>}</section>}
        {view === 'quality-review' && <section className="motion-review"><div className={`motion-quality-score ${quality?.ready ? 'ready' : ''}`}><div><small>{motionUiTextV1(getLang(), 'msg_02652e8864')}</small><strong>{Math.round((quality?.metrics.promptCoverage ?? 0) * 100)}%</strong></div><dl><div><dt>{motionUiTextV1(getLang(), 'msg_7f72f06a88')}</dt><dd>{quality?.metrics.sceneCount ?? 0}</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_bec5dd6e90')}</dt><dd>{quality?.metrics.shotCount ?? 0}</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_04a95e0654')}</dt><dd>{quality?.metrics.totalSeconds ?? 0}s</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_887be00e82')}</dt><dd>{quality?.metrics.providerPackCount ?? 0}</dd></div><div><dt>{motionUiTextV1(getLang(), 'msg_4a8051a689')}</dt><dd>{quality?.metrics.directUseReadyProviderCount ?? 0}</dd></div></dl><span>{motionChoiceTextV1(lang,quality?.achievableTier ?? 'prompt-only')}</span></div>{quality?.blockers.length ? <div className="motion-issues blockers"><h4>{motionUiTextV1(getLang(), 'msg_8499714b3b')}</h4>{quality.blockers.map(item => <p key={item}><AlertTriangle />{motionOwnedDiagnosticTextV1(lang,item)}</p>)}</div> : <div className="motion-quality-pass"><PackageCheck /><div><strong>{motionUiTextV1(getLang(), 'msg_ba9e96dfe2')}</strong><p>{motionUiTextV1(getLang(), 'msg_a6aa74af9c')}</p></div></div>}{quality?.warnings.length? <div className="motion-warning"><div><h4>{motionUiTextV1(getLang(), 'msg_e1b0492354')}</h4>{quality.warnings.map(w=><p key={w}>{motionOwnedDiagnosticTextV1(lang,w)}</p>)}</div></div>:null}{snapshot.reviewIssues.filter(issue => issue.episodeNumber === snapshot.production.currentEpisodeNumber).length > 0 && <div className="motion-issue-list">{snapshot.reviewIssues.filter(issue => issue.episodeNumber === snapshot.production.currentEpisodeNumber).map(issue => <article key={issue.stableKey} className={issue.severity}><span>{motionChoiceTextV1(lang,issue.severity)} · {motionChoiceTextV1(lang,issue.category)}</span><h4>{issue.problem}</h4><p>{issue.evidence}</p><em>{issue.suggestion}</em>{issue.status === 'open' && <div><button onClick={() => void act(() => updateMotionDramaReviewIssueStatusV1({ scope, issueId: issue.id!, status: 'resolved', expectedProductionRevision: snapshot.production.revision }))}>{motionUiTextV1(getLang(), 'msg_38acfccbbc')}</button><button onClick={() => void act(() => updateMotionDramaReviewIssueStatusV1({ scope, issueId: issue.id!, status: 'dismissed', expectedProductionRevision: snapshot.production.revision }))}>{motionUiTextV1(getLang(), 'msg_6e90ac9407')}</button></div>}</article>)}</div>}<div className="motion-release-actions"><label>{motionUiTextV1(getLang(), 'msg_3cb6214672')}<select aria-label={motionUiTextV1(getLang(), 'msg_3cb6214672')} value={deliveryRange} onChange={e=>setDeliveryRange(e.target.value)}><option value="current">{motionUiTextV1(getLang(), 'msg_240028d67d')}</option><option value="all">{motionUiTextV1(getLang(), 'msg_3c230c98d9')}</option></select></label><button className="motion-primary" disabled={!quality?.ready || busy} onClick={() => publish('prompt-only')}><PackageCheck />{motionUiTextV1(getLang(), 'msg_3e7a581808')}</button><button className="motion-primary accent" disabled={!quality?.ready || quality?.achievableTier !== 'reference-ready' || busy} onClick={() => publish('reference-ready')}><Image />{motionUiTextV1(getLang(), 'msg_ed0fa0a65f')}</button></div>{releases.length > 0 && <div className="motion-releases"><h4>{motionUiTextV1(getLang(), 'msg_e452cff93e')}</h4>{releases.map(release=><article className="mm-release" key={release.id}><strong>v{release.version} · {release.label}</strong><small>{new Date(release.createdAt).toLocaleString()}</small><button onClick={()=>void exportRelease(release)}>{motionUiTextV1(getLang(), 'msg_478e8b0980')}</button><button onClick={()=>void exportBundle(release)}>{motionUiTextV1(getLang(), 'msg_0f28f9d148')}</button><button onClick={()=>void readMotionDramaReleaseManifestV1(scope,release.id!).then(value=>setReleasePreview(JSON.stringify(value,null,2))).catch(c=>setError(c))}>{motionUiTextV1(getLang(), 'msg_b1ac8df33f')}</button></article>)}</div>}</section>}

        {currentStage && <section className="motion-author-note"><label>{motionUiTextV1(getLang(), 'msg_d80a3fd47b')}<textarea value={authorInstruction} onChange={event=>{setAuthorInstruction(event.target.value);void saveMotionAuthorDraft(scope, `instruction:${currentStage}:${snapshot.production.currentEpisodeNumber}`, event.target.value, getLang()).catch(c=>setError(c))}} placeholder={motionUiTextV1(getLang(), 'msg_1d07c2d542')} /></label><button onClick={() => { setPromptEditorStage(currentStage); setShowPromptLibrary(true) }}><Library />{motionUiTextV1(getLang(), 'msg_59de5d519e')}</button></section>}
      </main>
    </div>

    {!page&&<MotionDramaShowcase />}

    {candidate && <div className="motion-candidate-backdrop"><aside className="motion-candidate"><header><div><span>{motionUiTextV1(lang,candidate.resuming ? 'frozenAuthorIntent' : 'unadoptedCandidate')}</span><h3>{motionPromptMetadataV1(getLang(),candidate.stage).label}{candidate.resuming ? motionUiTextV1(getLang(), 'msg_538a826f0c') : motionUiTextV1(getLang(), 'msg_64af28c772')}</h3><p>{candidate.resuming ? motionUiTextV1(getLang(), 'msg_5a8fc294b8') : motionUiTextV1(getLang(), 'msg_a0523ac2ba')}</p></div><button disabled={candidate.resuming} onClick={() => void rejectCandidate()}><X /></button></header><div className="mm-candidate-content">{candidate.stage==='asset-bible'&&<p>{motionUiTextV1(getLang(), 'msg_5c2bec3fba')}</p>}<fieldset disabled={busy||candidate.resuming}>{(()=>{try{return <MotionFields removalLabel={candidate.stage==='asset-bible'?motionUiTextV1(getLang(), 'msg_4e741321e8'):undefined} value={JSON.parse(candidate.text)} onChange={value=>editCandidate(JSON.stringify(value,null,2))}/> }catch{return <p>{motionUiTextV1(getLang(), 'msg_7226c3af39')}</p>}})()}<details><summary>{motionUiTextV1(getLang(), 'msg_6e814135ad')}</summary><textarea aria-label={motionUiTextV1(getLang(), 'msg_dc061d7417')} value={candidate.text} onChange={event=>editCandidate(event.target.value)} spellCheck={false}/></details></fieldset><p role="status">{candidate.resuming?motionUiTextV1(getLang(), 'msg_91dd0e06a5'):motionOptionTextV1(lang,draftStatus)}</p></div><footer><button onClick={() => void rejectCandidate()} disabled={busy||candidate.resuming}>{motionUiTextV1(getLang(), 'msg_98b8273204')}</button><button className="motion-primary" onClick={() => void acceptCandidate()} disabled={busy}><Check />{candidate.resuming?motionUiTextV1(getLang(), 'msg_9da4ad8433'):motionUiTextV1(getLang(), 'msg_545ef9fb0b')}</button></footer></aside></div>}

    {showPromptLibrary && <div className="motion-candidate-backdrop"><aside className="motion-prompt-library"><header><div><span>{motionUiTextV1(getLang(), 'msg_bc787aa8c4')}</span><h3>{motionUiTextV1(getLang(), 'msg_665007c993')}</h3><p>{motionUiTextV1(getLang(), 'msg_850da85c62')}</p></div><button onClick={() => setShowPromptLibrary(false)}><X /></button></header><div className="motion-prompt-controls"><select value={promptEditorStage} onChange={event => setPromptEditorStage(event.target.value as MotionDramaPromptStageV1)}>{(['series-bible', 'asset-bible', 'episode-outline', 'episode-script', 'shot-design', 'image-prompts', 'video-prompts', 'quality-review'] as MotionDramaPromptStageV1[]).map(stage => <option key={stage} value={stage}>{motionPromptMetadataV1(getLang(),stage).label} · {motionPromptMetadataV1(getLang(),stage).profession}</option>)}</select><select value={promptEditorScope} onChange={event => setPromptEditorScope(event.target.value as 'work' | 'episode')}><option value="work">{motionUiTextV1(getLang(), 'msg_08f3e21f33')}</option><option value="episode">{motionUiTextV1(getLang(), 'msg_3bfee13eaf', { p0: motionJsxParamV1(snapshot.production.currentEpisodeNumber) })}</option></select></div><div className="motion-prompt-meta"><span>{motionUiTextV1(getLang(), 'msg_fbc2080c82', { p0: motionJsxParamV1(resolvedPrompt?.source === 'built-in' ? motionUiTextV1(getLang(), 'msg_937e7476e4') : resolvedPrompt?.source === 'work' ? motionUiTextV1(getLang(), 'msg_686aeb7539') : motionUiTextV1(getLang(), 'msg_416777451a')) })}</span><span>{motionUiTextV1(getLang(), 'msg_e1935585f3', { p0: motionJsxParamV1(motionPromptMetadataV1(getLang(),promptEditorStage).purpose) })}</span></div><label>{motionUiTextV1(getLang(), 'msg_6fd29579ab')}<select aria-label={motionUiTextV1(getLang(), 'msg_3a775cb5dc')} value={selectedHistory} onChange={e=>setSelectedHistory(e.target.value)}><option value="">{motionUiTextV1(getLang(), 'msg_489909e261')}</option>{promptHistory.map(h=><option key={h.key} value={h.key}>{new Date(Number(h.key)).toLocaleString()}</option>)}</select></label>{selectedHistory&&<details open><summary>{motionUiTextV1(getLang(), 'msg_37b84d84e4')}</summary><pre>{promptHistory.find(h=>h.key===selectedHistory)?.text}</pre><button onClick={()=>editPromptText(promptHistory.find(h=>h.key===selectedHistory)?.text??promptEditorText)}>{motionUiTextV1(getLang(), 'msg_42d76f66ed')}</button></details>}{promptEditorPending&&<p role="status">{commonText('common.loading')}</p>}<textarea aria-label={motionUiTextV1(lang,'msg_665007c993')} disabled={promptEditorPending} value={promptEditorPending?'':promptEditorText} onChange={event => editPromptText(event.target.value)} spellCheck={false} /><footer><button onClick={() => void resetPrompt()} disabled={busy||promptEditorPending}><RefreshCw />{motionUiTextV1(getLang(), 'msg_d8676427cb')}</button><button className="motion-primary" onClick={() => void savePrompt()} disabled={busy || promptEditorPending || !promptEditorText.trim()}><Save />{motionUiTextV1(getLang(), 'msg_0fb678a17e')}</button></footer></aside></div>}

    {releasePreview&&<div className="motion-candidate-backdrop"><aside className="motion-prompt-library"><header><h3>{motionUiTextV1(getLang(), 'msg_c42b711ede')}</h3><button onClick={()=>setReleasePreview(null)}>{motionUiTextV1(getLang(), 'msg_3fd47edce4')}</button></header><pre>{releasePreview}</pre></aside></div>}
    {Boolean(error) && <div className="motion-error" role="alert"><AlertTriangle />{motionFailureTextV1(getLang(),error)}<button onClick={() => setError('')}><X /></button></div>}
  </div>
}

function EmptyStage({ icon: Icon, title, text }: { icon: typeof Library; title: string; text: string }) {
  return <div className="motion-empty"><span><Icon /></span><h4>{title}</h4><p>{text}</p><em>{motionUiTextV1(getLang(), 'msg_d52f361a1b')}</em></div>
}
