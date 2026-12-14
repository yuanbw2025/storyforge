import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { useTranslation } from '../../i18n'
import { projectUiMessageText, renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4, useProjectCopy as useSfProjectCopy4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { selectAvgSceneMediaWindowV1 } from '../../lib/avg/scene-media-window'
import { avgPlayerSourceMatchesV1, sameAvgPlayerScopeV1 } from '../../lib/avg/player-source-identity'
import { loadAvgReaderPreferencesV1, saveAvgReaderPreferencesV1 } from '../../lib/avg/reader-preferences'
import { NativeVoice } from '../avg/NativeVoice'
import { NativeVisualCue } from '../avg/NativeVisualCue'
import { useStageCssPause } from '../avg/useStageCssPause'
import { selectAvgTransientCuesV1,avgVisibleCueDurationsV1 } from '../../lib/avg/visual-cues'
import { ReadingHistory } from '../avg/ReadingHistory'
import { useCueClock } from '../avg/useCueClock'
import { avgVoiceReadyV1 } from '../../lib/avg/reading-runtime'
import { InventoryPanel } from '../avg/InventoryPanel'
import { projectAvgInventoryV1 } from '../../lib/avg/inventory-runtime'
import { avgExecutableModule, avgRuntimeStage } from '../../lib/avg/executable-module'
import StageAudio from '../avg/StageAudio'
import { NativeOnceAudio } from '../avg/NativeOnceAudio'
import { avgOnceAudioReceiptV1, selectAvgOnceAudioTargetV1 } from '../../lib/avg/once-audio-runtime'
import { avgCueTimeline } from '../../lib/avg/cue-timeline'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, BriefcaseBusiness, ChevronRight, Eye, EyeOff, FastForward, Gauge, GitBranch, History, ImageOff, Maximize2, Play, Plus, RotateCcw, Save, Settings2, SkipForward, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import type { FrozenNarrativeChoice, Project, WorkspaceScope, ProductMediaResolverV1 } from '../../lib/types'
import { useAvgGamePlayerStore } from '../../stores/avg-game-player'
import { applyAvgCue } from '../../lib/avg/runtime'
import { currentPlayerReleases } from '../../lib/text-game/player-library'
import { verifyProductMediaRuntimeUrlsV1 } from '../../lib/product-production/media-runtime-verifier'
import { recordProductMediaRuntimeMeasurementV1 } from '../../lib/product-production/quality-receipts'
import { useDialog } from '../shared/Dialog'
import './player-roadshow.css'

type PlayerPanel = 'history' | 'saves' | 'inventory' | null

export async function loadAvgPlayerInitialSelectionV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  initialSessionId?: number | null
  load: (scope: WorkspaceScope, worldGroupId: number | null, openLibrary?: boolean) => Promise<void>
  select: (sessionId: number | null) => Promise<void>
  cancelled?: () => boolean
  isAlreadySelected?:()=>boolean
}): Promise<void> {
  if(input.initialSessionId!=null&&input.isAlreadySelected?.())return
  // Always load the library without auto-selecting an arbitrary existing
  // session. Direct Build Preview then performs exactly one explicit select.
  // This prevents the first resolver from being disposed halfway through a
  // multi-asset preload by a second, same-session select.
  await input.load(input.scope, input.worldGroupId, true)
  if (input.initialSessionId != null && !input.cancelled?.()) {
    await input.select(input.initialSessionId)
  }
}

function splitAttributedText(text: string): { speaker: string; text: string } | null {
  const match = text.match(/^【([^】]+)】\s*([\s\S]*)$/)
  return match ? { speaker: match[1].trim(), text: match[2].trimStart() } : null
}

function currentBrowserEnvironment() {
  const userAgent = navigator.userAgent || 'unknown-browser'
  const browserName = /Edg\//.test(userAgent) ? 'edge'
    : /Chrome\//.test(userAgent) ? 'chromium'
      : /Firefox\//.test(userAgent) ? 'firefox'
        : /Safari\//.test(userAgent) ? 'safari' : 'browser'
  return {
    browserName,
    browserVersion: userAgent,
    platform: navigator.platform || 'desktop',
    viewport: {
      width: Math.max(1, window.innerWidth),
      height: Math.max(1, window.innerHeight),
    },
  }
}

export default function AvgGamePlayer(props: { project: Project; scope: WorkspaceScope; worldGroupId: number | null; initialSessionId?: number | null; initialPanel?: PlayerPanel; onReturnToWorkbench?:()=>void; onSessionChanged?:(id:number|null)=>void }) {
  const sfProjectCopy5 = useSfProjectCopy5()

  const sfProjectCopy4 = useSfProjectCopy4()

  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const {onSessionChanged}=props
  const store = useAvgGamePlayerStore()
  const { lang } = useTranslation()
  const dialog = useDialog()
  const [prefs, setPrefs] = useState(loadAvgReaderPreferencesV1)
  useEffect(() => saveAvgReaderPreferencesV1(prefs), [prefs])
  const [panel, setPanel] = useState<PlayerPanel>(props.initialPanel??null)
  const [foreground, setForeground] = useState(() => !document.hidden)
  useEffect(() => { const update = () => setForeground(!document.hidden); document.addEventListener('visibilitychange', update); return () => document.removeEventListener('visibilitychange', update) }, [])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [uiHidden, setUiHidden] = useState(false)
  const [mediaView,setMediaView]=useState<{resolver:ProductMediaResolverV1|null;sessionId:number|null;urls:Record<string,string>;failures:Array<{assetKey:string;reason:string}>;loading:boolean}>({resolver:null,sessionId:null,urls:{},failures:[],loading:false})
  const currentMedia=mediaView.resolver===store.selectedMediaResolver&&mediaView.sessionId===store.selectedSessionId?mediaView:null
  const mediaUrls=currentMedia?.urls??{},mediaFailures=currentMedia?.failures??[]
  const mediaLoading=currentMedia?.loading??!!store.selectedSessionId
  const [mediaRetry,setMediaRetry]=useState(0)
  const [historyRequest,setHistoryRequest]=useState<{sessionId:number;assetKey:string;attempt:number}|null>(null)
  useEffect(()=>{if(panel!=='history'||historyRequest?.sessionId!==store.selectedSessionId)setHistoryRequest(null)},[panel,store.selectedSessionId]) // eslint-disable-line react-hooks/exhaustive-deps
  const [visibleCharacters, setVisibleCharacters] = useState(0)
  const typingLine=useRef<{beat:string;text:string}|null>(null)
  const [sceneTitleVisible, setSceneTitleVisible] = useState(false)
  const [notice, setNotice] = useSfProjectMessageState('')
  const [savingCheckpoint, setSavingCheckpoint] = useState(false)
  const checkpointRequest = useRef<object | null>(null)
  const noticeTimer = useRef<number | null>(null)
  const checkpointReady = store.selectedSessionId != null && avgPlayerSourceMatchesV1({
    scope: props.scope, worldGroupId: props.worldGroupId, sessionId: store.selectedSessionId,
  }, store)
  useEffect(() => {
    checkpointRequest.current = null
    setSavingCheckpoint(false); setNotice('')
    if (noticeTimer.current != null) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = null
    return () => {
      checkpointRequest.current = null
      if (noticeTimer.current != null) window.clearTimeout(noticeTimer.current)
    }
  }, [props.scope.projectId, props.scope.worldId, props.scope.workId, props.worldGroupId, store.selectedSessionId, store.selectedSourceSessionId, setNotice])
  const [catalogReleaseId, setCatalogReleaseId] = useState<number | null>(null)
  const mediaVerificationKeys = useRef(new Set<string>())
  const stageRef=useRef<HTMLDivElement>(null)
  const initializing = useRef(false)

  useEffect(() => {
    let cancelled = false
    const alreadySelected=()=>props.initialSessionId!=null&&avgPlayerSourceMatchesV1({scope:props.scope,worldGroupId:props.worldGroupId,sessionId:props.initialSessionId},useAvgGamePlayerStore.getState())
    if(alreadySelected()){initializing.current=false;return}
    initializing.current=true
    setCatalogReleaseId(null)
    setPanel(props.initialPanel??null)
    void loadAvgPlayerInitialSelectionV1({
      scope: props.scope, worldGroupId: props.worldGroupId, initialSessionId: props.initialSessionId,
      load: store.load, select: store.select, cancelled: () => cancelled,isAlreadySelected:alreadySelected,
    }).catch(() => undefined).finally(()=>{if(!cancelled)initializing.current=false})
    return () => { cancelled = true }
  }, [props.scope.projectId, props.scope.worldId, props.scope.workId, props.worldGroupId, props.initialSessionId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{setPanel(props.initialPanel??null)},[props.initialPanel])
  useEffect(()=>{
    if(initializing.current||store.loading||store.error||!sameAvgPlayerScopeV1(props.scope,store.scope)||props.worldGroupId!==store.worldGroupId
      ||store.selectedSessionId!==store.selectedSourceSessionId||store.selectedSessionId===(props.initialSessionId??null))return
    onSessionChanged?.(store.selectedSessionId)
  },[store.loading,store.error,store.scope,store.worldGroupId,store.selectedSessionId,store.selectedSourceSessionId,props.scope,props.worldGroupId,props.initialSessionId,onSessionChanged])
  const catalog = useMemo(() => currentPlayerReleases(store.releases), [store.releases])
  const catalogRelease = catalog.find(item => item.release.id === catalogReleaseId) ?? null
  const nativeReading = store.runtimeState.avgReading
  const autoDelayMs = prefs.autoDelayMs ?? nativeReading?.plan.autoDelayMs ?? 650
  const nativeModule=store.selectedManifest?avgExecutableModule(store.selectedManifest):null
  const pausedTransport = !!nativeModule && (!!panel || settingsOpen || !foreground || store.loading || store.selectedSourceSessionId !== store.selectedSessionId)
  const voiceReady = avgVoiceReadyV1(store.runtimeState)
  const inventory = projectAvgInventoryV1(store.runtimeState)
  const narrative = store.runtimeState.narrative
  const presentation = store.runtimeState.presentation
  const node = narrative?.nodes.find(item => item.key === narrative.currentNodeKey)
  const beats = useMemo(() => (narrative?.beats ?? []).filter(beat => beat.nodeKey === narrative?.currentNodeKey).sort((a, b) => a.order - b.order), [narrative])
  const reachedBeatKey = presentation?.currentNodeKey === narrative?.currentNodeKey ? presentation?.currentBeatKey : null
  const reachedIndex = reachedBeatKey ? beats.findIndex(beat => beat.beatKey === reachedBeatKey) : -1
  const currentBeat = beats[reachedIndex + 1] ?? null
  const hasCurrentBeat = currentBeat !== null
  const choices = [...new Set(narrative?.visibleChoiceKeys ?? [])].map(key => narrative?.choices?.find(item => item.choiceKey === key)).filter((item): item is FrozenNarrativeChoice => !!item)
  const stage = presentation?.stage
  const currentCues = presentation?.cues.filter(cue => cue.beatKey === currentBeat?.beatKey) ?? []
  const beatIdentity = `${store.selectedSessionId}:${narrative?.lastEnteredNodeSequence}:${currentBeat?.beatKey ?? ''}`
  const [afterIdentity,setAfterIdentity] = useState<string|null>(null)
  const finishingBeat = afterIdentity === beatIdentity
  const timelineKey = `${beatIdentity}:${finishingBeat}`
  const timeline = avgCueTimeline(currentCues, finishingBeat)
  const elapsed = useCueClock(timelineKey, [...timeline.entries.map(e => e.at), timeline.duration], pausedTransport)
  const cueWaitComplete = elapsed >= timeline.duration
  const finishGuard = useRef('')
  useEffect(()=>{
    if (pausedTransport || !voiceReady || !finishingBeat || !cueWaitComplete || !currentBeat || store.busy || finishGuard.current===beatIdentity) return
    finishGuard.current=beatIdentity
    void store.reachBeat(currentBeat.beatKey).catch(()=>{finishGuard.current='';setAfterIdentity(null)})
  },[pausedTransport,voiceReady,finishingBeat,cueWaitComplete,beatIdentity,currentBeat,store.busy]) // eslint-disable-line react-hooks/exhaustive-deps
  const visualStage = useMemo(() => {
    if (!stage || !presentation || !currentBeat) return stage
    const initial = finishingBeat ? avgCueTimeline(currentCues,false).entries.map(entry=>entry.cue) : []
    const visible = [...initial,...timeline.entries.filter(entry=>entry.at<=elapsed).map(entry=>entry.cue)]
    return visible.reduce((next,cue)=>applyAvgCue(next,cue,presentation.assets,presentation.snapshots),stage)
  }, [stage,presentation,currentBeat,finishingBeat,elapsed]) // eslint-disable-line react-hooks/exhaustive-deps
  useStageCssPause({ target:stageRef, enabled:!!nativeModule, paused:pausedTransport, stage:visualStage,
    images:prefs.images, reducedMotion:prefs.reducedMotion })
  const activeCueEntries = [...(finishingBeat ? avgCueTimeline(currentCues,false).entries : []),...timeline.entries.filter(e => e.at <= elapsed)]
  const activeCues=activeCueEntries.map(entry=>entry.cue)
  const transientCues=nativeModule?selectAvgTransientCuesV1(activeCues):[]
  const visibleDurations=avgVisibleCueDurationsV1(activeCues)
  const cueDuration = Math.max(240, ...currentCues.map(cue => cue.durationMs))
  const attributedText = currentBeat ? splitAttributedText(currentBeat.text) : null
  const dialogueText = attributedText?.text ?? currentBeat?.text ?? ''
  const speakerLabel = currentBeat?.kind === 'dialogue'
    ? store.speakerNames[currentBeat.speakerKey ?? ''] ?? attributedText?.speaker ?? getSfHelperCopy().text("/source_dac7876083ddd5574db9e56d")
    : attributedText?.speaker ?? null
  const activeSpeakerKey = currentBeat?.kind === 'dialogue'
    ? currentBeat.speakerKey
    : attributedText ? Object.entries(store.speakerNames).find(([, name]) => name === attributedText.speaker)?.[0] ?? null : null
  const windowKeys=store.selectedManifest?selectAvgSceneMediaWindowV1({runtimePackage:store.selectedManifest,
    sceneKey:narrative?.currentNodeKey??null,currentLineKey:currentBeat?.beatKey??null,stage:visualStage??null,
    images:prefs.images,audio:!prefs.muted,inventoryEntries:panel==='inventory'?inventory.entries:[],
    historyAssetKey:panel==='history'&&historyRequest?.sessionId===store.selectedSessionId?historyRequest.assetKey:null}):null
  const mediaCacheKey = `${store.selectedSessionId??'title'}:${(presentation?.assets??[]).map(asset=>`${asset.assetKey}@${asset.version}:${asset.contentHash}`).join('|')}:${JSON.stringify(windowKeys)}:${mediaRetry}:${panel==='history'?historyRequest?.attempt??0:0}`
  useEffect(()=>{
    let cancelled=false
    const manifest=store.selectedManifest,resolver=store.selectedMediaResolver,sessionId=store.selectedSessionId
    const session=store.sessions.find(row=>row.id===sessionId)??null
    const isCurrent=()=>{const current=useAvgGamePlayerStore.getState();return !cancelled&&current.selectedSessionId===sessionId&&current.selectedSourceSessionId===sessionId&&current.selectedMediaResolver===resolver}
    if(!manifest||!resolver||store.selectedSourceSessionId!==sessionId){setMediaView({resolver:null,sessionId:null,urls:{},failures:[],loading:false});return}
    const keys=windowKeys??(avgRuntimeStage(manifest)?.assets??[]).map(asset=>asset.assetKey)
    setMediaView(previous=>({resolver,sessionId,urls:previous.resolver===resolver&&previous.sessionId===sessionId?previous.urls:{},failures:[],loading:keys.length>0}))
    void store.preloadMedia(undefined,windowKeys??undefined).then(result=>{
      if(!isCurrent())return
      setMediaView({resolver,sessionId,urls:result.urls,failures:result.failures,loading:false})
      void store.recordMediaFailures(result.failures).catch(()=>undefined)
      // Scene windows cannot sign a whole-package media quality gate. The
      // explicit full Build/Release qualification is a separate operation.
      if(windowKeys!==null)return
      if (session?.productBuildId == null || avgRuntimeStage(manifest)!.assets.length === 0) return
      const verificationKey = `${session.productBuildId}:${avgRuntimeStage(manifest)!.assets
        .map(asset => `${asset.assetKey}:${asset.contentHash}`).sort().join('|')}`
      if (mediaVerificationKeys.current.has(verificationKey)) return
      mediaVerificationKeys.current.add(verificationKey)
      void verifyProductMediaRuntimeUrlsV1({
        assets: avgRuntimeStage(manifest)!.assets.map(asset => ({
          assetKey: asset.assetKey, contentHash: asset.contentHash, mimeType: asset.mimeType,
          width: asset.width, height: asset.height, durationMs: asset.durationMs,
        })),
        urls: result.urls,
        environment: currentBrowserEnvironment(),
      }).then(measurement => recordProductMediaRuntimeMeasurementV1({
        scope: props.scope, productBuildId: session.productBuildId!, measurement,
      })).then(verified => {
        if (!verified.evidence.passed) mediaVerificationKeys.current.delete(verificationKey)
      }).catch(() => {
        // The existing media failure UI remains the user-facing surface. A failed
        // or interrupted measurement may be retried when this Preview is reopened.
        mediaVerificationKeys.current.delete(verificationKey)
      })
    }).catch(cause=>{
      if(isCurrent())setMediaView({resolver,sessionId,urls:{},failures:keys.map(assetKey=>({assetKey,reason:cause instanceof Error?cause.message:String(cause)})),loading:false})
    })
    return()=>{cancelled=true}
  },[mediaCacheKey,store.selectedMediaResolver,store.selectedSourceSessionId,props.scope.projectId,props.scope.worldId,props.scope.workId]) // eslint-disable-line react-hooks/exhaustive-deps

  const background = prefs.images && visualStage?.backgroundAssetKey ? visualStage.backgroundAssetKey : null
  const textComplete = !currentBeat || visibleCharacters >= dialogueText.length
  const visibleText = dialogueText.slice(0, visibleCharacters)
  const historyBeats = (narrative?.beats ?? []).filter(beat => presentation?.readBeatKeys.includes(beat.beatKey))
  const run = async (fn: () => Promise<unknown>) => { try { await fn() } catch { /* store exposes error */ } }

  useEffect(() => {
    const identity={beat:beatIdentity,text:dialogueText}
    const changed=typingLine.current?.beat!==identity.beat||typingLine.current?.text!==identity.text
    typingLine.current=identity
    if (!hasCurrentBeat) { setVisibleCharacters(0); return }
    if (prefs.reducedMotion) { setVisibleCharacters(dialogueText.length); return }
    if(changed)setVisibleCharacters(0)
    const interval = window.setInterval(() => setVisibleCharacters(value => {
      if(typingLine.current!==identity){window.clearInterval(interval);return value}
      if (value >= dialogueText.length) { window.clearInterval(interval); return value }
      return Math.min(dialogueText.length, value + 1)
    }), Math.max(12, Math.round(1000 / prefs.textSpeed)))
    return () => window.clearInterval(interval)
  }, [hasCurrentBeat, beatIdentity, dialogueText, prefs.textSpeed, prefs.reducedMotion])

  useEffect(() => {
    if (!node?.key) return
    setSceneTitleVisible(true)
    const timer = window.setTimeout(() => setSceneTitleVisible(false), prefs.reducedMotion ? 900 : 1800)
    return () => window.clearTimeout(timer)
  }, [node?.key, prefs.reducedMotion])

  const advance = (force = false) => {
    if (!currentBeat || store.busy || finishingBeat || pausedTransport) return
    if (!force && !textComplete) { setVisibleCharacters(dialogueText.length); return }
    if (!cueWaitComplete) return
    if (!voiceReady && nativeReading) {
      const c = nativeReading.current
      if (nativeReading.plan.manualVoice === 'interrupt' && c?.lineKey === currentBeat.beatKey) {
        void store.voiceCommand({ type: 'observe', expectedSessionId:store.selectedSessionId!, lineKey: currentBeat.beatKey, visit: narrative!.visitedNodeKeys.length-1, generation: c.generation, outcome: 'interrupted', reason: '用户手动推进/已读快进', playedMs: Math.max(0, Math.round(((document.querySelector('audio[data-channel="voice"]') as HTMLAudioElement | null)?.currentTime ?? 0)*1000)) }).then(() => setAfterIdentity(beatIdentity)).catch(() => undefined)
      }
      return
    }
    setAfterIdentity(beatIdentity)
  }
  useEffect(() => {
    if (pausedTransport || !voiceReady || panel || !prefs.auto || !currentBeat || store.busy || !textComplete || finishingBeat || !cueWaitComplete) return
    const timer = window.setTimeout(() => advance(true), autoDelayMs)
    return () => window.clearTimeout(timer)
  }, [pausedTransport, voiceReady, panel, prefs.auto, autoDelayMs, beatIdentity, store.busy, textComplete, finishingBeat, cueWaitComplete]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (pausedTransport || panel || !prefs.fast || !currentBeat || store.busy || finishingBeat || !cueWaitComplete) return
    if (!presentation?.readBeatKeys.includes(currentBeat.beatKey)) { setPrefs(value => ({ ...value, fast: false })); return }
    const timer = window.setTimeout(() => advance(true), 80)
    return () => window.clearTimeout(timer)
  }, [pausedTransport, voiceReady, panel, prefs.fast, beatIdentity, presentation?.readBeatKeys, store.busy, finishingBeat, cueWaitComplete]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (!store.selectedSessionId || store.busy || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      if (event.key === 'Escape') {
        if (panel) setPanel(null)
        else if (uiHidden) setUiHidden(false)
        return
      }
      // Enter/Space on a control belongs to that control, including the
      // settings menu. Global reading shortcuts must not eat its native click.
      if (settingsOpen || event.target instanceof Element && event.target.closest('button, summary, select, a, [role="button"], [contenteditable]')) return
      if ((event.key === ' ' || event.key === 'Enter') && currentBeat && !panel) { event.preventDefault(); advance() }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [store.selectedSessionId, store.busy, beatIdentity, textComplete, panel, settingsOpen, uiHidden, voiceReady, nativeReading?.current?.generation]) // eslint-disable-line react-hooks/exhaustive-deps

  const fullscreen = () => {
    if (document.fullscreenElement) { void document.exitFullscreen(); return }
    const target = document.querySelector('[data-testid="avg-player"]')
    if (target instanceof HTMLElement && target.requestFullscreen) void target.requestFullscreen()
  }
  const quickSave = async () => {
    const current = useAvgGamePlayerStore.getState()
    if (checkpointRequest.current || store.selectedSessionId == null) return
    const expected = { scope: { ...props.scope }, worldGroupId: props.worldGroupId, sessionId: store.selectedSessionId }
    if (!avgPlayerSourceMatchesV1(expected, current)) return
    const request = {}
    checkpointRequest.current = request
    setSavingCheckpoint(true); setNotice('')
    if (noticeTimer.current != null) window.clearTimeout(noticeTimer.current)
    try {
      await current.saveCheckpoint(getSfHelperCopy().text("/source_72ac0f329decc48ecf0fff76", {p0: `${(node?.title ?? '')}`}))
      if (checkpointRequest.current !== request || !avgPlayerSourceMatchesV1(expected, useAvgGamePlayerStore.getState())) return
      setNotice(new SfProjectCopyText("/source_07e9d84ed5a41f020823a0f0", '已快速存档'))
      noticeTimer.current = window.setTimeout(() => { setNotice(''); noticeTimer.current = null }, 1500)
    } catch { /* store exposes error */ }
    finally {
      if (checkpointRequest.current === request) {
        checkpointRequest.current = null
        setSavingCheckpoint(false)
      }
    }
  }
  const leaveToTitle = () => {
    setPanel(null)
    setUiHidden(false)
    setPrefs(value => ({ ...value, auto: false, fast: false }))
    if (document.fullscreenElement) void document.exitFullscreen()
    void store.select(null)
  }
  const returnToWorkbench = () => {
    setPrefs(value=>({...value,auto:false,fast:false}))
    if(document.fullscreenElement)void document.exitFullscreen()
    props.onReturnToWorkbench?.()
  }

  if (!store.selectedSessionId) return <div className="avg-player avg-title-screen" data-testid="avg-player">
    <div className="avg-title-atmosphere" aria-hidden="true" />
    <main className="avg-title-content">
      {props.onReturnToWorkbench&&<button type="button" className="textgame-catalog-back" onClick={returnToWorkbench}><SfProjectMessage id="/source_e2397499351637cc63777e69" params={{p0: (<ArrowLeft/>)}} /></button>}
      <span className="avg-title-kicker"><SfProjectMessage id="/source_08155c178faf741384aece03" /></span>
      <h2>{catalogRelease ? <SfProjectMessage2 id="/source_2674c80642ac88d35235e1dc" /> : <SfProjectMessage2 id="/source_f4de57609b8532a2cd6e9192" />}</h2>
      <p>{catalogRelease ? <SfProjectMessage2 id="/source_5067d772ab0b1322cb5777f5" /> : <SfProjectMessage2 id="/source_1566518e51fb16cfbfe618c7" />}</p>
      {store.loading&&<p role="status"><SfProjectMessage id="/source_e400c4f624fbd88d487f7c58" /></p>}
      {store.error && <div role="alert" className="avg-alert">{projectUiMessageText(store.error, lang)}</div>}
      {catalogRelease ? <section className="textgame-title-page avg-game-title-page" aria-label={sfProjectCopy.text("/source_e1704859d3b32c03fdee1ba0")}>
        <button type="button" className="textgame-catalog-back" onClick={() => setCatalogReleaseId(null)}><SfProjectMessage id="/source_b228ca6de25aa1b1ed12d736" params={{p0: (<ArrowLeft />)}} /></button>
        <div className="textgame-title-art" aria-hidden="true"><BookOpen /><span><SfProjectMessage id="/source_7b35c631447d6e34f142141e" params={{p0: (<br />)}} /></span></div>
        <div className="textgame-title-copy">
          <small><SfProjectMessage id="/source_3161c6c585c7cb7ea36b91b2" /></small>
          <h3>{catalogRelease.manifest?.definition.title ?? catalogRelease.release.label}</h3>
          <p>{catalogRelease.manifest?.definition.description || <SfProjectMessage2 id="/source_62607cc0868a3b560ce12cd5" />}</p>
          {catalogRelease.manifest && <div className="textgame-title-stats"><span><SfProjectMessage id="/source_e09255d7737cdc4fd9c18385" params={{p0: (catalogRelease.manifest.narrative.nodes.length)}} /></span><span><SfProjectMessage id="/source_df05ce6b32ef9b2a961fc980" params={{p0: (catalogRelease.manifest.narrative.beats.length)}} /></span><span><SfProjectMessage id="/source_5178f821003b2b0e43a3bc82" params={{p0: (avgRuntimeStage(catalogRelease.manifest)!.assets.length)}} /></span><span><SfProjectMessage id="/source_91ffe570d38db9a9e8cc7972" params={{p0: (avgRuntimeStage(catalogRelease.manifest)!.cues.length)}} /></span></div>}
          {catalogRelease.error ? <small>{projectUiMessageText(catalogRelease.error, lang)}</small> : <div className="textgame-title-actions"><button type="button" className="textgame-start" disabled={!catalogRelease.manifest || store.busy} onClick={() => void run(() => store.start(catalogRelease.release.id!))}><SfProjectMessage id="/source_cb7335ebeff8054e6143c012" params={{p0: (<Plus />)}} /></button>{store.sessions.find(session => session.productReleaseId === catalogRelease.release.id) && <button type="button" onClick={() => void store.select(store.sessions.find(session => session.productReleaseId === catalogRelease.release.id)!.id!)}><SfProjectMessage id="/source_18570be4462a0b9158bc5e51" params={{p0: (<Save />)}} /></button>}</div>}
        </div>
      </section> : <>
        <div className="textgame-catalog-heading"><span><SfProjectMessage id="/source_b8eb5f068cafa8dbc2d17751" /></span><small><SfProjectMessage id="/source_f7bafb3fceda18657865a598" params={{p0: (catalog.length)}} /></small></div>
        <section className="textgame-catalog-list" aria-label={sfProjectCopy.text("/source_b26c294fb53b1d2976e4d52a")}>
          {catalog.map(item => <article key={item.release.id}><button type="button" aria-label={sfProjectCopy2.text("/source_4a04310d9b72c1f603932a18", {p0: (`${(item.manifest?.definition.title ?? item.release.label)}`)})} onClick={() => setCatalogReleaseId(item.release.id!)}><span className="textgame-catalog-icon"><BookOpen /></span><span className="textgame-catalog-copy"><small><SfProjectMessage id="/source_5ac8817ed3f63aee5a725e70" /></small><strong>{item.manifest?.definition.title ?? item.release.label}</strong><p>{item.manifest?.definition.description || <SfProjectMessage2 id="/source_62607cc0868a3b560ce12cd5" />}</p>{item.manifest && <i><SfProjectMessage id="/source_c37afd40cff8c001942ad7da" params={{p0: (item.manifest.narrative.nodes.length), p1: (item.manifest.narrative.beats.length), p2: (avgRuntimeStage(item.manifest)!.assets.length), p3: (avgRuntimeStage(item.manifest)!.cues.length)}} /></i>}</span><span className="textgame-catalog-open"><SfProjectMessage id="/source_96077b6d386b850c1486340b" params={{p0: (<ChevronRight />)}} /></span></button></article>)}
          {!catalog.length && <div className="avg-title-empty"><BookOpen /><span><SfProjectMessage id="/source_11ca424d4c8562b58498bcb5" /></span></div>}
        </section>
        {store.sessions.length > 0 && <section className="avg-title-sessions" aria-label={sfProjectCopy.text("/source_cec2c0623d2cc38735b7d23c")}><h3><SfProjectMessage id="/source_a897aeb6cf428bb5ff30f60c" /></h3>{store.sessions.map(session => <button onClick={() => void store.select(session.id!)} key={session.id}><span>{session.title}</span><small><SfProjectMessage id="/source_70b801ff28769d8904ae4ca9" /></small></button>)}</section>}
      </>}
    </main>
  </div>

  return <div className={`avg-player avg-playing ${prefs.reducedMotion ? 'avg-reduced-motion' : ''} ${uiHidden ? 'avg-ui-hidden' : ''}`} data-testid="avg-player">
    <section className="avg-main">
      <header className="avg-toolbar">
        <div className="avg-game-title"><small><SfProjectMessage id="/source_62b273a708f49ecc496ec03b" /></small><strong>{store.selectedManifest?.definition.title ?? 'AVG / Galgame'}</strong></div>
        <nav aria-label={sfProjectCopy.text("/source_3dd42bd721e8830ad40e3595")}>
          {props.onReturnToWorkbench&&<button title={sfProjectCopy.text("/source_d8b4136a61c4dbb8669b7bbf")} aria-label={sfProjectCopy.text("/source_d8b4136a61c4dbb8669b7bbf")} onClick={returnToWorkbench}><ArrowLeft/><span><SfProjectMessage3 id="/source_2ec04d8e0c414b36c0a1ae69" /></span></button>}
          <button className="avg-exit-game" title={sfProjectCopy.text("/source_dbc0fe120d31d61a6823b1d8")} aria-label={sfProjectCopy.text("/source_dbc0fe120d31d61a6823b1d8")} onClick={leaveToTitle}><ArrowLeft /><span><SfProjectMessage id="/source_dbc0fe120d31d61a6823b1d8" /></span></button>
          {inventory.enabled && <button title={sfProjectCopy.text("/source_4e3118bc825a7db5f3352822")} aria-label={sfProjectCopy.text("/source_4e3118bc825a7db5f3352822")} onClick={() => setPanel(panel === 'inventory' ? null : 'inventory')}><BriefcaseBusiness /><span><SfProjectMessage3 id="/source_9d7c8fb1237110d50cb63be6" /></span></button>}
          <button title={sfProjectCopy4.text("/source_ed765ef62edc158375a13c2d")} aria-label={sfProjectCopy4.text("/source_ed765ef62edc158375a13c2d")} onClick={() => setPanel(panel === 'history' ? null : 'history')}><History /><span><SfProjectMessage4 id="/source_ed765ef62edc158375a13c2d" /></span></button>
          <button title={sfProjectCopy.text("/source_735427c9ab4b5611b8af92bb")} aria-label={sfProjectCopy.text("/source_735427c9ab4b5611b8af92bb")} onClick={() => setPanel(panel === 'saves' ? null : 'saves')}><Save /><span><SfProjectMessage id="/source_735427c9ab4b5611b8af92bb" /></span></button>
          <button title={sfProjectCopy.text("/source_f4f38e9216fd45fc873537c8")} aria-label={sfProjectCopy.text("/source_f4f38e9216fd45fc873537c8")} disabled={!checkpointReady || savingCheckpoint} onClick={() => void quickSave()}><Save /><span><SfProjectMessage id="/source_f4f38e9216fd45fc873537c8" /></span></button>
          <button title={sfProjectCopy.text("/source_a5a25e880c5e12bd1379af6d")} aria-label={sfProjectCopy.text("/source_a5a25e880c5e12bd1379af6d")} aria-pressed={prefs.auto} onClick={() => setPrefs(value => ({ ...value, auto: !value.auto, fast: false }))}><Play /><span><SfProjectMessage id="/source_7eb336e42cb5076b0eac0305" /></span></button>
          <button title={sfProjectCopy.text("/source_5588dd10cc041ec3e5bebf07")} aria-label={sfProjectCopy.text("/source_5588dd10cc041ec3e5bebf07")} aria-pressed={prefs.fast} disabled={!currentBeat || !presentation?.readBeatKeys.includes(currentBeat.beatKey)} onClick={() => setPrefs(value => ({ ...value, fast: !value.fast, auto: false }))}><FastForward /><span><SfProjectMessage id="/source_0fb5398434f986fb5b8d164a" /></span></button>
          <button title={sfProjectCopy4.text("/source_22ea3f47fee80536c2f2450d")} aria-label={sfProjectCopy4.text("/source_22ea3f47fee80536c2f2450d")} onClick={fullscreen}><Maximize2 /><span><SfProjectMessage4 id="/source_22ea3f47fee80536c2f2450d" /></span></button>
          <details className="avg-settings" onToggle={event => setSettingsOpen(event.currentTarget.open)}>
            <summary aria-label={sfProjectCopy3.text("/source_b2eff15c5c4bb3cfe731be39")} title={sfProjectCopy3.text("/source_b2eff15c5c4bb3cfe731be39")}><Settings2 /><span><SfProjectMessage3 id="/source_b2eff15c5c4bb3cfe731be39" /></span></summary>
            <div>
              <button onClick={() => setPrefs(value => ({ ...value, images: !value.images }))}><SfProjectMessage id="/source_c9020324e6eeb31d7f8733ec" params={{p0: (prefs.images ? <Eye /> : <EyeOff />)}} /></button>
              <button onClick={() => setPrefs(value => ({ ...value, muted: !value.muted }))}><SfProjectMessage id="/source_c76b0b14e1ca967e62922411" params={{p0: (prefs.muted ? <VolumeX /> : <Volume2 />)}} /></button>
              <label className="avg-volume"><SfProjectMessage id="/source_130754529bcf70fbdfcbd169" params={{p0: (<input aria-label={sfProjectCopy4.text("/source_3e70bd613f0d0f32ca35d0c5")} type="range" min="0" max="1" step="0.05" value={prefs.volume} onChange={event => setPrefs(value => ({ ...value, volume: Number(event.target.value) }))} />)}} /></label>
              {(['bgmVolume','ambienceVolume','sfxVolume','voiceVolume'] as const).map((key,index) => <label className="avg-volume" key={key}>{[getSfHelperCopy().text("/source_50561faf3f5f0fbab3d0b9da"),getSfHelperCopy().text("/source_ddb3bf0b2a687927e8d86858"),getSfHelperCopy().text("/source_5e9d80d0e3c3953a8a5bc76a"),getSfHelperCopy().text("/source_41318cd30bbc3cc22ed43940")][index]}<input type="range" min="0" max="1" step="0.05" aria-label={sfProjectCopy2.text("/source_9ee8e96a8078c125e381dd3b", {p0: (`${([getSfHelperCopy().text("/source_50561faf3f5f0fbab3d0b9da"),getSfHelperCopy().text("/source_ddb3bf0b2a687927e8d86858"),getSfHelperCopy().text("/source_5e9d80d0e3c3953a8a5bc76a"),getSfHelperCopy().text("/source_41318cd30bbc3cc22ed43940")][index])}`)})} value={prefs[key]} onChange={event => setPrefs(value => ({ ...value, [key]: Number(event.target.value) }))} /></label>)}
              <label className="avg-volume"><SfProjectMessage id="/source_b1eda10fb7182de14aa24f1f" params={{p0: (<input type="range" min="0" max="5000" step="100" aria-label={sfProjectCopy.text("/source_28a7c9e437f9dd9b96b77634")} value={autoDelayMs} onChange={event => setPrefs(value => ({ ...value, autoDelayMs: Number(event.target.value) }))} />)}} /></label>
              <button onClick={() => setPrefs(value => ({ ...value, reducedMotion: !value.reducedMotion }))}><SfProjectMessage id="/source_f3b882b9e8904d0bbe4892da" params={{p0: (<Gauge />)}} /></button>
              <button onClick={() => setPrefs(value => ({ ...value, textSpeed: value.textSpeed === 35 ? 80 : 35 }))}><SfProjectMessage id="/source_4bbfa7016d8745d5ad3cb760" params={{p0: (prefs.textSpeed === 35 ? getSfHelperCopy().text("/source_e2799fad4e1b3555e8fb0d90") : getSfHelperCopy().text("/source_db945cfe9f9f8ffeaa77a3d3"))}} /></button>
              <button onClick={() => setUiHidden(true)}><SfProjectMessage id="/source_ea606a013aad3a9e1bc6d4d6" params={{p0: (<EyeOff />)}} /></button>
              <button onClick={leaveToTitle}><SfProjectMessage id="/source_1bc6df59c5a86e8e4692f4b7" params={{p0: (<RotateCcw />)}} /></button>
            </div>
          </details>
        </nav>
      </header>
      {store.error && <div role="alert" className="avg-alert">{projectUiMessageText(store.error, lang)}</div>}
      <div className="avg-audio-transports" role="group" aria-label={sfProjectCopy.text("/source_9709e1a83221f1f70a76481c")} onClick={event => event.stopPropagation()}>
        {visualStage?.activeAudio.filter(audio => !nativeReading || audio.channel !== 'voice').map(audio => {
          const src = mediaUrls[audio.assetKey]
          if (!src) return null
          const volume = (prefs.muted ? 0 : audio.volume) * prefs.volume * prefs[`${audio.channel}Volume`]
          if (nativeModule && !audio.loop) {
            const target = selectAvgOnceAudioTargetV1(store.runtimeState, audio, activeCues)
            if (!target) return null
            return <NativeOnceAudio key={`${store.selectedSessionId}:${target.visit}:${target.cueKey}`}
              sessionId={store.selectedSessionId!} {...target} channel={audio.channel} src={src} paused={pausedTransport} volume={volume}
              receipt={avgOnceAudioReceiptV1(store.runtimeState, target.cueKey, target.visit)}
              durationMs={presentation!.assets.find(a => a.assetKey === audio.assetKey)?.durationMs ?? 0} />
          }
          if (nativeModule && ['sfx','voice'].includes(audio.channel) && !activeCueEntries.some(e => e.cue.type === 'play-audio' && e.cue.assetKey === audio.assetKey)) return null
          return <StageAudio key={`${audio.channel}:${audio.assetKey}`} src={src} loop={audio.loop} channel={audio.channel} paused={pausedTransport} volume={volume} />
        })}
        {nativeReading && currentBeat && nativeReading.plan.voices.some(v => v.lineKey === currentBeat.beatKey) && <NativeVoice key={beatIdentity} sessionId={store.selectedSessionId!} lineKey={currentBeat.beatKey} visit={narrative!.visitedNodeKeys.length-1} plan={nativeReading.plan} current={nativeReading.current} src={mediaUrls[nativeReading.plan.voices.find(v => v.lineKey === currentBeat.beatKey)!.assetKey]} missing={mediaFailures.some(f => f.assetKey === nativeReading.plan.voices.find(v => v.lineKey === currentBeat.beatKey)!.assetKey)} paused={pausedTransport} muted={prefs.muted} volume={prefs.volume * prefs.voiceVolume} />}
      </div>
      <div className="avg-stage" aria-busy={mediaLoading} style={{aspectRatio:(store.selectedManifest && (avgExecutableModule(store.selectedManifest)?.aspectRatio ?? store.selectedManifest.definition.initialVariables.avgAspectRatio)) === "4:3" ? "4 / 3" : "16 / 9"}} data-tone={visualStage?.tone ?? 'normal'} data-transition={visualStage?.lastTransition ?? 'none'} onClick={event => {
        if (event.target instanceof HTMLElement && event.target.closest('button, input, summary, details')) return
        if (currentBeat && !panel) advance()
      }} aria-label={background ? sfProjectCopy5.text("/source_b9f5a102d942fd069a1d9452", {p0: (`${(presentation?.assets.find(asset=>asset.assetKey===background)?.name??getSfHelperCopy().text("/source_f7031b9aa0db417bd1e4073d"))}`)}) : sfProjectCopy5.text("/source_708895e6db1bbeb896271b7e")}>
        <div ref={stageRef} className={`avg-stage-scene${nativeModule?'':` avg-effect-${visualStage?.lastTransition ?? 'none'}`}`} data-actor-count={visualStage?.actors.length ?? 0} data-character-layout={visualStage?.cgAssetKey || visualStage?.overlayAssetKey ? 'framed' : 'portrait-expanded'} style={{ transform: `translate(${(visualStage?.camera.x ?? 0) * -2}%, ${(visualStage?.camera.y ?? 0) * -2}%) scale(${visualStage?.camera.scale ?? 1})`, transitionDuration: nativeModule?`${visibleDurations.cameraMs}ms,${visibleDurations.toneMs}ms`:`${cueDuration}ms` }}>
          {background && <div key={background} className="avg-background" data-asset-key={background}>{mediaUrls[background] ? <img src={mediaUrls[background]} alt={presentation?.assets.find(asset => asset.assetKey === background)?.altText || background} /> : <span>{mediaLoading?<SfProjectMessage2 id="/source_5e2a43ad9be1f33f7bb7567f" />:<SfProjectMessage2 id="/source_2def4496c63d7695fcf8325c" />}</span>}</div>}
          {prefs.images && visualStage?.cgAssetKey && <div key={visualStage.cgAssetKey} className="avg-cg" data-asset-key={visualStage.cgAssetKey}>{mediaUrls[visualStage.cgAssetKey] ? <img src={mediaUrls[visualStage.cgAssetKey]} alt={presentation?.assets.find(asset => asset.assetKey === visualStage.cgAssetKey)?.altText || visualStage.cgAssetKey} /> : <span>{mediaLoading?<SfProjectMessage2 id="/source_09faa0283c3e5b9af0fca920" />:<SfProjectMessage2 id="/source_b0cb4cffa66d6e324f87ca40" />}</span>}</div>}
          {prefs.images && visualStage?.actors.map((actor) => {
            const speaking = !!activeSpeakerKey && actor.actorKey === activeSpeakerKey
            const displaySlot = actor.slot
            return <div key={`${actor.actorKey}:${actor.assetKey}`} className={`avg-actor avg-slot-${displaySlot} ${activeSpeakerKey ? speaking ? 'is-speaking' : 'is-listening' : ''}`} style={{ opacity: actor.opacity, transform: `translate(calc(-50% + ${actor.x * 20}px),${actor.y * 20}px) scale(${actor.scale})`, transitionDuration: `${nativeModule?visibleDurations.actors.get(actor.actorKey)??0:cueDuration}ms` }} aria-label={sfProjectCopy2.text("/source_2c05afa5a0ec63fd8da49090", {p0: (`${(actor.actorKey)}`)})}>{mediaUrls[actor.assetKey] ? <img src={mediaUrls[actor.assetKey]} alt={presentation?.assets.find(asset => asset.assetKey === actor.assetKey)?.altText || actor.actorKey} /> : <span>{mediaLoading?<SfProjectMessage2 id="/source_467acde0104e7bcc7eb25e57" />:<SfProjectMessage2 id="/source_7b579c3ddbc4cd3798881abb" />}</span>}</div>
          })}
          {prefs.images && visualStage?.overlayAssetKey && <div className="avg-overlay" data-asset-key={visualStage.overlayAssetKey}>{mediaUrls[visualStage.overlayAssetKey] ? <img src={mediaUrls[visualStage.overlayAssetKey]} alt={presentation?.assets.find(asset => asset.assetKey === visualStage.overlayAssetKey)?.altText || visualStage.overlayAssetKey} /> : <span>{mediaLoading?<SfProjectMessage2 id="/source_6873366223835535144ec10e" />:<SfProjectMessage2 id="/source_ad87e94baedf89eaebfed684" />}</span>}</div>}
        </div>
        {visualStage?.mask && <div className="avg-mask" data-mask={visualStage.mask} />}
        {nativeModule?transientCues.map(cue=><NativeVisualCue key={`${beatIdentity}:${cue.cueKey}`} cue={cue} stageRef={stageRef} paused={pausedTransport} reducedMotion={prefs.reducedMotion}/>):visualStage?.lastTransition === 'flash' && <div key={`flash:${currentBeat?.beatKey}`} className="avg-flash" />}
        {sceneTitleVisible && node?.title && <div key={`scene:${node.key}`} className="avg-scene-title" aria-label={sfProjectCopy2.text("/source_61b1f2156f4778d60cd8b115", {p0: (`${(node.title)}`)})}><span><SfProjectMessage id="/source_ccdcda42124d564fef6d24ca" /></span><strong>{node.title}</strong></div>}


        {(prefs.muted || prefs.reducedMotion) && <div className="avg-stage-status"><span>{prefs.muted ? <SfProjectMessage3 id="/source_b6a0daac930dacaf974ed11f" /> : ''}</span><span>{prefs.reducedMotion ? <SfProjectMessage2 id="/source_cdb4eb56c30621ac2d4c5ace" /> : ''}</span></div>}
        <section key={`dialogue:${currentBeat?.beatKey ?? narrative?.currentNodeKey}`} className={`avg-dialogue ${speakerLabel ? 'is-dialogue' : 'is-narration'} ${!currentBeat ? 'is-choice' : ''}`} aria-live="polite">
          {currentBeat ? <>
            {speakerLabel && <strong className="avg-speaker">{speakerLabel}</strong>}
            <p>{visibleText}<span className={`avg-text-cursor ${textComplete ? 'is-complete' : ''}`} aria-hidden="true" /></p>
            <button className="avg-continue" aria-label={sfProjectCopy4.text("/source_8e906f4df5a94351333b7896")} disabled={store.busy || finishingBeat || !cueWaitComplete || pausedTransport} onClick={() => advance(!nativeReading)}><SkipForward /><span className="avg-visually-hidden"><SfProjectMessage4 id="/source_8e906f4df5a94351333b7896" /></span></button>
          </> : narrative?.completed ? <div className="avg-ending"><small><SfProjectMessage id="/source_62db371e3b4a31b391f5d37d" /></small><h2>{node?.title}</h2><p><SfProjectMessage id="/source_c833cdd59b5f693d4a049a34" /></p></div> : <div className="avg-choices"><small><SfProjectMessage id="/source_722f3315a923cb5d868bbc2d" /></small>{choices.map(choice => <button key={choice.choiceKey} disabled={store.busy || pausedTransport || !narrative?.availableChoiceKeys?.includes(choice.choiceKey)} onClick={() => void run(() => store.choose(choice.choiceKey))}>{choice.text}</button>)}</div>}
        </section>
        {notice && <div className="avg-notice" role="status">{notice}</div>}
      </div>

      {panel && <div className="avg-panel-backdrop" onMouseDown={() => setPanel(null)}>
        <section className="avg-panel" role="dialog" aria-modal="true" aria-label={panel === 'inventory' ? sfProjectCopy5.text("/source_4e3118bc825a7db5f3352822") : panel === 'history' ? sfProjectCopy5.text("/source_94caba2641d56af7aea0bd85") : sfProjectCopy5.text("/source_735427c9ab4b5611b8af92bb")} onMouseDown={event => event.stopPropagation()}>
          <header><div><small>{panel === 'inventory' ? 'INVENTORY & EVIDENCE' : panel === 'history' ? <SfProjectMessage2 id="/source_7ee4e8ccf3c739056bb36a7e" /> : 'SAVE & LOAD'}</small><h2>{panel === 'inventory' ? <SfProjectMessage2 id="/source_4e3118bc825a7db5f3352822" /> : panel === 'history' ? <SfProjectMessage2 id="/source_94caba2641d56af7aea0bd85" /> : <SfProjectMessage2 id="/source_5afb05e7b51fd6281acdd4b6" />}</h2></div><button aria-label={sfProjectCopy3.text("/source_49d87c0ac9f440b68c6d14f1")} onClick={() => setPanel(null)}><X /></button></header>
          {panel === 'inventory' ? <InventoryPanel entries={inventory.entries} mediaUrls={prefs.images ? mediaUrls : {}} busy={store.busy} onAction={async action => { await store.actOnItem(action.key, action.target); const plan = store.runtimeState.avgRules?.systemPlan; return (plan?.version === 2 ? plan.inventory.actions.find(a => a.key === action.key)?.feedback : '') || getSfHelperCopy().text("/source_99ddd128a7cdd644f482cd6a") }} /> : panel === 'history' && nativeReading ? <ReadingHistory key={store.selectedSessionId} entries={nativeReading.history} urls={mediaUrls} volume={prefs.muted ? 0 : prefs.volume * prefs.voiceVolume} paused={!foreground}
            failedAssetKeys={mediaFailures.map(failure=>failure.assetKey)} onReplayRequested={assetKey=>setHistoryRequest(previous=>assetKey&&store.selectedSessionId?{sessionId:store.selectedSessionId,assetKey,attempt:(previous?.attempt??0)+1}:null)}/> : panel === 'history' ? <div className="avg-history">{historyBeats.map(beat => { const attributed = splitAttributedText(beat.text); return <article key={beat.beatKey}><strong>{beat.kind === 'dialogue' ? store.speakerNames[beat.speakerKey ?? ''] ?? attributed?.speaker ?? <SfProjectMessage2 id="/source_dac7876083ddd5574db9e56d" /> : attributed?.speaker ?? <SfProjectMessage3 id="/source_d7ccc83c58b44901a7d25417" />}</strong><p>{attributed?.text ?? beat.text}</p></article> })}{historyBeats.length === 0 && <p><SfProjectMessage id="/source_f6eb12d5d0035249a6f51b30" /></p>}</div> : <div className="avg-saves">
            <div className="avg-save-actions"><button disabled={!checkpointReady || savingCheckpoint} onClick={() => void quickSave()}><SfProjectMessage id="/source_6bdfa7b2ddb5a9bf7e37813c" params={{p0: (<Save />)}} /></button></div>
            <h3><SfProjectMessage id="/source_70599f5852643bc57e157a0e" /></h3>
            {store.checkpoints.map(checkpoint => <article key={checkpoint.id}><div><strong>{checkpoint.name}</strong><small><SfProjectMessage id="/source_9cd35344b3086049c1b4c75e" params={{p0: (checkpoint.throughSequence)}} /></small></div><button disabled={store.busy} onClick={() => void run(async () => { await store.forkCheckpoint(checkpoint.id!); setPanel(null) })}><SfProjectMessage id="/source_e5a2f57cbc38886cf5c392f4" params={{p0: (<GitBranch />)}} /></button></article>)}
            {store.checkpoints.length === 0 && <p><SfProjectMessage id="/source_fc0a3d5099095291232e5c65" /></p>}
            <h3><SfProjectMessage id="/source_488f1a87f4c4f629781341ca" /></h3>
            {store.sessions.filter(session => session.id !== store.selectedSessionId).map(session => <article key={session.id}><div><strong>{session.title}</strong><small><SfProjectMessage id="/source_f7a4474158398e179cd0319a" /></small></div><button onClick={() => { void store.select(session.id!); setPanel(null) }}><SfProjectMessage3 id="/source_75ae66292ad1a273babfee25" /></button></article>)}
            {store.sessions.filter(session => session.id !== store.selectedSessionId).length === 0 && <p><SfProjectMessage id="/source_97bf96b0790b51faf65cb122" /></p>}
            <button className="danger" onClick={() => void run(async () => { const confirmed = await dialog.confirm({ title: renderSfFeedback(new SfFeedbackText("/source_9b4797377aa80b146bd15c38",'删除当前 AVG 存档？')), message: renderSfFeedback(new SfFeedbackText("/source_a09859a2e8dd228091df4479",'该时间线的事件、检查点和实例级运行都会删除；其它存档及不可变发布保持不变。')), confirmText: renderSfFeedback(new SfFeedbackText("/source_9e6d9acc0f25eaaf0c07d07e",'删除存档')), tone: 'danger' }); if (confirmed) { await store.remove(store.selectedSessionId!); setPanel(null) } })}><SfProjectMessage id="/source_0128740df8a2feecc6e1a8a7" params={{p0: (<Trash2 />)}} /></button>
          </div>}
        </section>
      </div>}
      {!prefs.images && <div className="avg-degraded"><SfProjectMessage id="/source_726b51198773e9a63bf87b01" params={{p0: (<ImageOff />)}} /></div>}
      {mediaFailures.length > 0 && <div className="avg-degraded" role="status"><SfProjectMessage id="/source_d47e5d5f7fa760f91b17262a" params={{p0: (<ImageOff />), p1: (mediaFailures.length), p2: (<button type="button" onClick={()=>setMediaRetry(value=>value+1)}><SfProjectMessage id="/source_7bf50d3caf5a70a54671a2f2" /></button>)}} /></div>}
      {uiHidden && <button className="avg-ui-restore" onClick={() => setUiHidden(false)} aria-label={sfProjectCopy.text("/source_c7797b5b9754ce9677bf4be2")}><SfProjectMessage id="/source_1955507dbdc4006188a0103c" params={{p0: (<Eye />)}} /></button>}
    </section>
  </div>
}
