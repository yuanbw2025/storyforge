import { aiTownMoodLabel } from '../../i18n/product-production'
import { captureMediaFailure, mediaFailureReason } from '../../i18n/product-media-failure'
import { preserveProjectUiMessage, projectUiMessageText, useProjectMessageState } from '../../i18n/project-message-state'
import { useTranslation } from '../../i18n'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage5, useProjectCopy as useSfProjectCopy4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useDialog } from '../shared/Dialog'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  Check,
  Clock3,
  Coffee,
  Coins,
  FastForward,
  GitBranch,
  Hammer,
  HeartHandshake,
  Home,
  Loader2,
  MapPin,
  MessageCircle,
  PackageOpen,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import { resolveRequestConfig } from '../../lib/ai/client'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import type { FrozenRuntimeMediaAssetV2, ProductMediaResolverV1, Project, WorkspaceScope } from '../../lib/types'
import type { AiTownPlayerActionKindV1 } from '../../lib/ai-town/runtime-api'
import { aiTownMajorChangeEligibilityV1, availableAiTownEventSeedsV1 } from '../../lib/ai-town/runtime'
import { projectAiTownObservableRelationshipsV1 } from '../../lib/ai-town/runtime-view'
import { productRuntimeSourceForSessionV1, resolveProductRuntimeSource } from '../../lib/product-production/preview-source'
import { useAIConfigStore } from '../../stores/ai-config'
import { useAiTownPlayerStore } from '../../stores/ai-town-player'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'

const emptyTownMedia = { assets: [] as FrozenRuntimeMediaAssetV2[], urls: {} as Record<string, string>,
  failures: [] as Array<{ assetKey: string; reason: string }> }

function ownsTownPlayerView(state: ReturnType<typeof useAiTownPlayerStore.getState>, scope: WorkspaceScope | undefined, groupId: number | null) {
  return scope != null && state.scope?.projectId === scope.projectId && state.scope.worldId === scope.worldId
    && state.scope.workId === scope.workId && state.worldGroupId === groupId
}







export default function AiTownPanel(props: {
  project: Project
  worldGroupId: number | null
  workspaceScope?: WorkspaceScope
  view?: "play" | "relationships" | "history"
  onSessionSelected?: (id:number)=>void
  initialSessionId?: number | null
}) {
  const sfProjectCopy4 = useSfProjectCopy4()

 const sfDisplayCopy=useSfDisplayCopy()
const SLOT_LABELS = {
  morning: sfDisplayCopy.text("/source_c6fe2eb2c986c38352fe8ca3"),
  'late-morning': sfDisplayCopy.text("/source_298336ec2c0e2e37cd12f98c"),
  noon: sfDisplayCopy.text("/source_5422a304a0bf193e48bdd6ab"),
  afternoon: sfDisplayCopy.text("/source_af81dcf37aa86091075e4394"),
  evening: sfDisplayCopy.text("/source_a9b1124b34615118f85ed09b"),
  midnight: sfDisplayCopy.text("/source_cabd0c664982e4983d84b298"),
} as const
const WEATHER_LABELS = { clear: sfDisplayCopy.text("/source_749c359ed036678928cbb772"), cloudy: sfDisplayCopy.text("/source_30c379777e5de311764e45ce"), rain: sfDisplayCopy.text("/source_3596bc4e6009fb17d227ff0f") } as const
const ACTIONS: Array<{ kind: AiTownPlayerActionKindV1; label: string; icon: typeof Coffee }> = [
  { kind: 'talk', label: sfDisplayCopy.text("/source_352d5e2beb30de08cf004752"), icon: MessageCircle },
  { kind: 'help', label: sfDisplayCopy.text("/source_de8f371434589d641a3b0f35"), icon: HeartHandshake },
  { kind: 'work', label: sfDisplayCopy.text("/source_46fd3e0f72f0edf1303d4777"), icon: Hammer },
  { kind: 'gift', label: sfDisplayCopy.text("/source_6bc7bd4f61ad6ba15dc2ccce"), icon: PackageOpen },
  { kind: 'cook', label: sfDisplayCopy.text("/source_39712e9368a8e037292019ad"), icon: Coffee },
  { kind: 'care', label: sfDisplayCopy.text("/source_6a386f9ca3e2a3becc703e88"), icon: HeartHandshake },
  { kind: 'observe', label: sfDisplayCopy.text("/source_4d7bf69c4db2ade3da9983b3"), icon: Users },
]

  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const dialog = useDialog()
  const store = useAiTownPlayerStore()
  const { config } = useAIConfigStore()
  const [selectedResidentKey, setSelectedResidentKey] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [actionNote, setActionNote] = useState('')
  const [checkpointName, setCheckpointName] = useState('')
  const [branchName, setBranchName] = useState('')
  const [localError, setLocalError] = useProjectMessageState('')
  const [media, setMedia] = useState<(typeof emptyTownMedia & { sessionId: number }) | null>(null)
  const mounted = useRef(false)
  const viewKey = `${props.workspaceScope?.projectId}:${props.workspaceScope?.worldId}:${props.workspaceScope?.workId}:${props.worldGroupId}:${props.initialSessionId}`
  const latestView = useRef(viewKey)
  latestView.current = viewKey
  useBeforeUnload(Boolean(message.trim() || actionNote.trim()))
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (props.workspaceScope) void store.load(props.workspaceScope, props.worldGroupId, props.initialSessionId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.workspaceScope?.projectId, props.workspaceScope?.worldId, props.workspaceScope?.workId, props.worldGroupId, props.initialSessionId])


  const ownsView = ownsTownPlayerView(store, props.workspaceScope, props.worldGroupId)
  const selectedSession = ownsView && !store.loading ? store.sessions.find(session => session.id === store.selectedSessionId) ?? null : null
  const town = selectedSession ? store.runtimeState.town : null
  const interaction = selectedSession ? store.runtimeState.interaction : null
  const currentResidents = useMemo(() => town ? Object.values(town.residents)
    .filter(resident => resident.residencyStatus === 'resident' && resident.locationKey === town.player.locationKey) : [], [town])
  const selectedResident = selectedResidentKey && town ? town.content.residents.find(resident => resident.residentKey === selectedResidentKey) ?? null : null
  const selectedResidentState = selectedResident && town ? town.residents[selectedResident.residentKey] : null
  const selectedParticipant = selectedResident ? interaction?.profiles.find(profile => (
    profile.characterKey === selectedResident.sourceCharacterResourceKey
  )) ?? null : null
  const messages = interaction?.messages.filter(item => item.supersededBySequence == null
    && (!selectedParticipant || item.audienceKeys == null || item.audienceKeys.includes(selectedParticipant.participantKey))) ?? []
  const eventAvailability = useMemo(() => town ? availableAiTownEventSeedsV1(town.content, town, lang) : [], [town, lang])
  const majorChangeEligibility = useMemo(() => town ? aiTownMajorChangeEligibilityV1(town, lang) : null, [town, lang])
  const resolvedAi = resolveRequestConfig(config, { category: 'runtime.character.interaction-reply' })
  const resolvedDirectorAi = resolveRequestConfig(config, { category: 'runtime.prose.ai-town-director' })
  const aiReady = isAIConfigReady(resolvedAi.config)
  const directorReady = isAIConfigReady(resolvedDirectorAi.config)
  const error = localError || projectUiMessageText(store.error, lang)
  const mediaProjectId = props.workspaceScope?.projectId
  const mediaWorldId = props.workspaceScope?.worldId
  const mediaWorkId = props.workspaceScope?.workId
  const mediaSessionId = selectedSession?.id
  const { assets: mediaAssets, urls: mediaUrls, failures: mediaFailures } = media && media.sessionId === mediaSessionId ? media : emptyTownMedia

  useEffect(() => {
    let cancelled = false
    let resolver: ProductMediaResolverV1 | null = null
    setMedia(null)
    if (mediaProjectId == null || mediaWorldId == null || mediaWorkId == null || mediaSessionId == null) return () => undefined
    const session = useAiTownPlayerStore.getState().sessions.find(item => item.id === mediaSessionId)
    if (!session) return () => undefined
    void (async () => {
      const resolved = await resolveProductRuntimeSource({
        scope: { projectId: mediaProjectId, worldId: mediaWorldId, workId: mediaWorkId },
        source: await productRuntimeSourceForSessionV1(session),
      })
      resolver = resolved.mediaResolver
      const assets = [...(resolved.runtimePackage.presentation?.assets ?? [])]
        .sort((left, right) => left.assetKey.localeCompare(right.assetKey))
      const catalog = await resolver.preload({
        assetKeys: assets.map(asset => asset.assetKey),
        maximumBytes: Math.min(128 * 1024 * 1024, assets.reduce((sum, asset) => sum + asset.byteSize, 0)),
      })
      if (cancelled) { resolver.dispose(); return }
      setMedia({ sessionId: mediaSessionId, assets, urls: catalog.urls, failures: catalog.failures })
    })().catch(reason => {
      if (!cancelled) setMedia({ ...emptyTownMedia, sessionId: mediaSessionId,
        failures: [captureMediaFailure('town.presentation', reason)] })
    })
    return () => { cancelled = true; resolver?.dispose() }
  }, [mediaProjectId, mediaSessionId, mediaWorkId, mediaWorldId])

  const locationMedia = useMemo(() => mediaAssets.filter(asset => asset.kind === 'background' || asset.kind === 'cg'), [mediaAssets])
  const residentArtwork = (residentKey: string, kind: 'character-pose' | 'character-expression') => {
    if (!town) return null
    const index = town.content.residents.findIndex(resident => resident.residentKey === residentKey)
    const resident = town.content.residents[index]
    return mediaAssets.find(asset => asset.kind === kind && asset.characterTag === resident?.sourceCharacterResourceKey)
      ?? mediaAssets.find(asset => asset.kind === kind && asset.sceneTag.includes(`town-resident-${String(index + 1).padStart(3, '0')}`))
      ?? mediaAssets.filter(asset => asset.kind === kind)[index] ?? null
  }
  const residentPortrait = (residentKey: string) => residentArtwork(residentKey, 'character-pose')
  const selectedResidentArtwork = selectedResident
    ? (selectedResidentState?.mood !== 'calm' ? residentArtwork(selectedResident.residentKey, 'character-expression') : null)
      ?? residentPortrait(selectedResident.residentKey)
    : null
  const ambientAsset = mediaAssets.find(asset => asset.kind === 'ambience' || asset.kind === 'bgm') ?? null

  useEffect(() => {
    if (selectedResidentKey && !currentResidents.some(resident => resident.residentKey === selectedResidentKey)) setSelectedResidentKey(null)
  }, [currentResidents, selectedResidentKey])

  const run = async (operation: () => Promise<void>) => {
    setLocalError('')
    const isCurrent = () => mounted.current && latestView.current === viewKey
      && ownsTownPlayerView(useAiTownPlayerStore.getState(), props.workspaceScope, props.worldGroupId)
    try {
      await operation()
      if (!isCurrent()) return
      const id = useAiTownPlayerStore.getState().selectedSessionId
      if (id != null && id !== props.initialSessionId) props.onSessionSelected?.(id)
    } catch (reason) {
      if (isCurrent()) setLocalError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)))
    }
  }

  if (!props.workspaceScope) return <div className="product-runtime-empty"><ShieldCheck className="h-8 w-8" /><h2><SfProjectMessage id="/source_6114c88fc1072e67a1932e84" /></h2><p><SfProjectMessage id="/source_de4cffefb22c46a4ae9cd204" /></p></div>
  if (!ownsView || store.loading) return <div className="product-runtime-empty" role="status"><Loader2 className="h-8 w-8 animate-spin" /><p><SfProjectMessage id="/source_7c8d93d9aeeafbfaa14a1900" /></p></div>

  return <div className="flex min-h-[46rem] flex-col bg-bg-base xl:flex-row" data-testid="ai-town-player">
    <aside className="w-full shrink-0 border-b border-border bg-bg-surface p-4 xl:w-72 xl:border-b-0 xl:border-r">
      <div className="mb-3 flex items-center gap-2"><Home className="h-4 w-4 text-accent" /><strong className="text-sm"><SfProjectMessage id="/source_e2cdd76a522c182b6a8ac4a1" /></strong></div>
      <p className="mb-4 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_d74c0b18d86491d5d4d51932" /></p>
      <div className="space-y-2">{store.releases.map(item => <article key={item.release.id} className="rounded border border-border bg-bg-base p-3">
        <strong className="block text-sm">{item.manifest?.definition.title ?? item.release.label}</strong>
        <span className="mt-1 block text-[10px] text-text-muted"><SfProjectMessage id="/source_b0c181fb24589bf4b3ca2eba" params={{p0: (item.release.version), p1: (item.manifest?.town.residents.length ?? 0), p2: (item.manifest?.town.map.locations.length ?? 0)}} /></span>
        {item.error && <p className="mt-2 text-[10px] text-danger">{projectUiMessageText(item.error, lang)}</p>}
        <button disabled={!item.manifest || !!item.error || store.busy} onClick={() => void run(async () => { await store.start(item.release.id!) })} className="mt-3 flex w-full items-center justify-center gap-1 rounded bg-accent px-2 py-1.5 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_a4bfcea97db03a7ac60f0c66" params={{p0: (<Plus className="h-3 w-3" />)}} /></button>
      </article>)}</div>
      {!store.releases.length && !store.loading && <div className="rounded border border-dashed border-border p-4 text-center text-xs text-text-muted"><SfProjectMessage id="/source_9075cfc929414836cfeadba7" /></div>}
      <div className="mb-2 mt-6 text-xs font-semibold"><SfProjectMessage id="/source_862ba7ac5027e5288d112b00" /></div>
      <div className="space-y-1">{store.sessions.map(session => <div key={session.id} className={`flex rounded ${session.id === selectedSession?.id ? 'bg-accent/10' : ''}`}><button className="min-w-0 flex-1 px-2 py-2 text-left text-xs" onClick={() => void run(async()=>{await store.select(session.id!)})}><strong className="block truncate">{session.title}</strong><span className="text-[9px] text-text-muted">{session.id === selectedSession?.id ? <SfProjectMessage2 id="/source_dc7648eb2c0d03787412b867" params={{p0: (`${(store.runtimeState.lastSequence)}`)}} /> : <SfProjectMessage3 id="/source_b03a8d7e677964d3c0e28dcf" />}</span></button><button aria-label={sfProjectCopy.text("/source_ffc60a648e8901ea21fb2c35")} onClick={() => void run(async()=>{if(await dialog.confirm({title:renderSfFeedback(new SfFeedbackText("/source_ffc60a648e8901ea21fb2c35","删除小镇存档")),message:renderSfFeedback(new SfFeedbackText("/source_0de853c50815782aa7ba1b83","此操作不可撤销，确认删除？")),tone:"danger"}))await store.remove(session.id!)})} className="px-2 text-text-muted hover:text-danger"><Trash2 className="h-3 w-3" /></button></div>)}</div>
    </aside>

    <main className="min-w-0 flex-1 p-4 sm:p-6">
      {error && <div className="mb-4 rounded border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
      {mediaFailures.length > 0 && <div className="mb-4 rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning"><SfProjectMessage id="/source_8f528b63a85ee1193200390e" params={{p0: (mediaFailures.map(item => `${item.assetKey}(${projectUiMessageText(mediaFailureReason(item), lang)})`).join(lang === 'zh-CN' ? '、' : ', '))}} /></div>}
      {!selectedSession && <div className="product-runtime-empty"><Home className="h-8 w-8" /><h2><SfProjectMessage id="/source_180046a16cda372773841944" /></h2><p><SfProjectMessage id="/source_1d9025a348e727a68881fec1" /></p></div>}
      {selectedSession && town && <div className="mx-auto max-w-7xl space-y-4">
        <header className="flex flex-wrap items-start justify-between gap-3"><div><span className="text-[10px] text-accent"><SfProjectMessage id="/source_55decdab9a34fb143839619c" /></span><h1 className="mt-1 text-xl font-semibold">{town.content.title}</h1><p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_2e388f198045b4eced973655" params={{p0: (town.day), p1: (SLOT_LABELS[town.slot]), p2: (WEATHER_LABELS[town.weatherKey]), p3: (town.content.premise)}} /></p>{ambientAsset && mediaUrls[ambientAsset.assetKey] && <audio className="mt-2 h-7 max-w-xs" controls loop preload="metadata" src={mediaUrls[ambientAsset.assetKey]} aria-label={ambientAsset.altText || sfProjectCopy4.text("/source_1047a2d146a3029a27ed098e")} />}</div><div className="flex flex-wrap gap-2 text-[10px]"><span className="rounded border border-border px-2 py-1"><SfProjectMessage id="/source_e3b36debd0abf83736893fb4" params={{p0: (<Clock3 className="mr-1 inline h-3 w-3" />), p1: (town.actionsRemaining)}} /></span><span className="rounded border border-border px-2 py-1"><SfProjectMessage id="/source_deaf3675e00c6df46142b109" params={{p0: (town.player.energy), p1: (town.player.maximumEnergy)}} /></span><span className="rounded border border-border px-2 py-1"><Coins className="mr-1 inline h-3 w-3" />{town.player.money}</span></div></header>

        <section hidden={!!props.view && props.view!=="play"} className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(20rem,.8fr)]">
          <article className="rounded-lg border border-border bg-bg-surface p-4"><div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_361223520015f94796c4119c" params={{p0: (<MapPin className="h-4 w-4 text-accent" />)}} /></h2><span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_12981d78da80ee3e9b5686de" /></span></div><div className="relative min-h-[25rem] overflow-hidden rounded-lg border border-border bg-gradient-to-br from-emerald-950/30 via-bg-base to-amber-950/20" data-testid="ai-town-map">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">{town.content.map.routes.map(route => { const from = town.content.map.locations.find(item => item.key === route.fromLocationKey)!; const to = town.content.map.locations.find(item => item.key === route.toLocationKey)!; return <line key={route.key} x1={`${from.x}%`} y1={`${from.y}%`} x2={`${to.x}%`} y2={`${to.y}%`} stroke="currentColor" strokeOpacity=".18" strokeWidth="3" strokeDasharray="7 7" /> })}</svg>
            {town.content.map.locations.map((location, locationIndex) => { const here = town.player.locationKey === location.key; const residents = Object.values(town.residents).filter(resident => resident.residencyStatus === 'resident' && resident.locationKey === location.key); const artwork = locationMedia[locationIndex] ?? null; return <button key={location.key} disabled={here || store.busy} style={{ left: `${location.x}%`, top: `${location.y}%` }} onClick={() => void run(async () => { await store.move(location.key) })} className={`absolute w-36 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-lg border p-3 text-left shadow-lg transition disabled:cursor-default ${here ? 'border-accent bg-accent/15' : 'border-border bg-bg-surface/95 hover:border-accent/60'}`}>{artwork && mediaUrls[artwork.assetKey] && <img src={mediaUrls[artwork.assetKey]} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}<span className="relative block truncate text-xs font-semibold">{location.title}</span><span className="relative mt-1 block text-[9px] text-text-muted">{residents.length ? <SfProjectMessage2 id="/source_9d589ac210e5c06d9ab33267" params={{p0: (`${(residents.length)}`)}} /> : <SfProjectMessage2 id="/source_50e6882c8f83fb1242668840" />}</span><span className="relative mt-2 flex -space-x-1">{residents.slice(0, 6).map(resident => { const definition = town.content.residents.find(item => item.residentKey === resident.residentKey)!; const portrait = residentPortrait(resident.residentKey); return portrait && mediaUrls[portrait.assetKey] ? <img key={resident.residentKey} title={definition.name} src={mediaUrls[portrait.assetKey]} alt={definition.name} className="h-5 w-5 rounded-full border border-bg-surface object-cover" /> : <i key={resident.residentKey} title={definition.name} className="flex h-5 w-5 items-center justify-center rounded-full border border-bg-surface bg-accent/30 text-[8px] not-italic">{definition.name.slice(0, 1)}</i> })}</span></button> })}
          </div></article>

          <div className="space-y-4"><article className="rounded-lg border border-border bg-bg-surface p-4"><h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_159523cbc4be4aff85afaa03" params={{p0: (<Users className="h-4 w-4 text-accent" />)}} /></h2><div className="space-y-2">{currentResidents.map(resident => { const definition = town.content.residents.find(item => item.residentKey === resident.residentKey)!; const portrait = (resident.mood !== 'calm' ? residentArtwork(resident.residentKey, 'character-expression') : null) ?? residentPortrait(resident.residentKey); return <button key={resident.residentKey} onClick={() => setSelectedResidentKey(resident.residentKey)} className={`flex w-full items-center gap-3 rounded border p-3 text-left ${selectedResidentKey === resident.residentKey ? 'border-accent bg-accent/10' : 'border-border bg-bg-base'}`}>{portrait && mediaUrls[portrait.assetKey] ? <img src={mediaUrls[portrait.assetKey]} alt={portrait.altText || definition.name} className="h-10 w-10 shrink-0 rounded-full object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm">{definition.name.slice(0, 1)}</span>}<span className="min-w-0 flex-1"><span className="flex items-center justify-between"><strong className="text-xs">{definition.name}</strong><span className="text-[9px] text-text-muted">{aiTownMoodLabel(lang, resident.mood)}</span></span><span className="mt-1 block truncate text-[10px] text-text-muted">{resident.activity}</span></span></button>})}{!currentResidents.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_4e5a608af3fe1094aaf736b2" /></p>}</div></article>
            <article className="rounded-lg border border-border bg-bg-surface p-4"><h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Hammer className="h-4 w-4 text-accent" />{town.sharedProject.title}</h2><div className="h-2 overflow-hidden rounded bg-bg-base"><span className="block h-full bg-accent" style={{ width: `${Math.round(town.sharedProject.progress / town.sharedProject.targetProgress * 100)}%` }} /></div><p className="mt-2 text-[10px] text-text-muted">{town.sharedProject.progress}/{town.sharedProject.targetProgress} · {town.sharedProject.completed ? <SfProjectMessage2 id="/source_000af625fc47edb3129339d6" /> : <SfProjectMessage2 id="/source_41d92c164e11aa164f6ed41e" />}</p><div className="mt-3 flex flex-wrap gap-2">{Object.entries(town.player.resources).map(([key, value]) => <span key={key} className="rounded bg-bg-base px-2 py-1 text-[10px]">{town.content.economy.resources.find(item => item.key === key)?.title ?? key} {value}</span>)}</div></article>
          </div>
        </section>

        <section hidden={!!props.view && props.view!=="play"} className="rounded-lg border border-border bg-bg-surface p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_979bc4f248537e1cb837cc83" params={{p0: (<Sparkles className="h-4 w-4 text-accent" />)}} /></h2><div className="flex flex-wrap gap-2"><button disabled={store.busy || !directorReady || (!eventAvailability.some(item => item.available) && !majorChangeEligibility?.eligible)} title={!directorReady ? sfProjectCopy4.text("/source_169fde0c5546938f1f6751b7") : eventAvailability.some(item => item.available) || majorChangeEligibility?.eligible ? sfProjectCopy4.text("/source_e1c592153a82f3fb051083de") : sfProjectCopy4.text("/source_04bd05074d7dffe75176d410")} onClick={() => void run(async () => { await store.direct(resolvedDirectorAi.config) })} className="flex items-center gap-1 rounded border border-accent/40 bg-accent/5 px-3 py-1.5 text-xs text-accent disabled:opacity-40">{store.directorRunId != null ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}{store.directorRunId != null ? <SfProjectMessage2 id="/source_0e0242805535526f08f4e076" /> : <SfProjectMessage2 id="/source_5c48e78c3b779552a7163c10" />}</button><button disabled={store.busy} onClick={() => void run(store.wait)} className="flex items-center gap-1 rounded border border-border px-3 py-1.5 text-xs"><SfProjectMessage id="/source_64373036156bb3d8fd10e33c" params={{p0: (<FastForward className="h-3 w-3" />)}} /></button></div></div><input value={actionNote} onChange={event => setActionNote(event.target.value)} placeholder={sfProjectCopy.text("/source_b13025a2d2da35236556bf7b")} className="mb-3 w-full rounded border border-border bg-bg-base px-3 py-2 text-xs" /><div className="flex flex-wrap gap-2">{ACTIONS.map(({ kind, label, icon: Icon }) => <button key={kind} disabled={store.busy || town.actionsRemaining < 1 || (['talk', 'help', 'gift'].includes(kind) && !selectedResidentState)} onClick={() => void run(async () => { await store.act(kind, selectedResidentKey, actionNote); setActionNote('') })} className="flex items-center gap-1 rounded border border-border px-3 py-2 text-xs hover:border-accent disabled:opacity-35"><Icon className="h-3.5 w-3.5" />{label}</button>)}</div>
          <div className="mt-3 flex flex-wrap gap-2">{eventAvailability.map(item => <button key={item.seed.key} disabled={store.busy || !item.available} title={item.reason ?? item.seed.summary} onClick={() => void run(async () => { await store.trigger(item.seed.key) })} className="rounded border border-accent/30 bg-accent/5 px-3 py-1.5 text-xs text-accent disabled:border-border disabled:bg-bg-base disabled:text-text-muted disabled:opacity-50"><SfProjectMessage id="/source_bf145b45a52d9a9b9388bdee" params={{p0: (item.seed.title), p1: (item.reason ? ` · ${item.reason}` : '')}} /></button>)}</div>
        </section>

        {selectedResident && <section hidden={!!props.view && props.view!=="play"} className="rounded-lg border border-border bg-bg-surface"><div className="flex items-center gap-3 border-b border-border px-4 py-3">{selectedResidentArtwork && mediaUrls[selectedResidentArtwork.assetKey] && <img src={mediaUrls[selectedResidentArtwork.assetKey]} alt={selectedResidentArtwork.altText || selectedResident.name} className="h-12 w-12 shrink-0 rounded-full object-cover" />}<div><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_4be2c36b379e7d4beba41d1e" params={{p0: (selectedResident.name)}} /></h2><p className="mt-1 text-[10px] text-text-muted">{selectedResident.summary} · {selectedResidentState?.activity}</p></div></div><div className="max-h-72 space-y-2 overflow-y-auto p-4">{messages.map(item => <div key={item.eventSequence} className={`flex ${item.role === 'player' ? 'justify-end' : 'justify-start'}`}><article className={`max-w-[85%] rounded-lg px-3 py-2 text-xs ${item.role === 'player' ? 'bg-accent/15' : 'bg-bg-base'}`}><span className="mb-1 block text-[9px] text-text-muted">{item.role === 'player' ? <SfProjectMessage5 id="/source_b759182aa16e08708bd19acb" /> : interaction?.profiles.find(profile => profile.participantKey === item.speakerKey)?.name ?? item.speakerKey} · #{item.eventSequence}</span><p className="whitespace-pre-wrap">{item.text}</p></article></div>)}{store.generatingRunId != null && <p className="flex items-center gap-2 text-xs text-text-muted"><SfProjectMessage id="/source_39d64c570a9865842582ea52" params={{p0: (<Loader2 className="h-3 w-3 animate-spin" />)}} /></p>}</div><div className="border-t border-border p-3"><textarea rows={2} value={message} onChange={event => setMessage(event.target.value)} placeholder={sfProjectCopy2.text("/source_1f2c38b3dc691672148c07ab", {p0: (`${(selectedResident.name)}`)})} className="w-full rounded border border-border bg-bg-base px-3 py-2 text-sm" /><div className="mt-2 flex items-center justify-between gap-2"><span className="text-[10px] text-text-muted">{aiReady ? <SfProjectMessage2 id="/source_e67c6e41cb5354e6b8b6e5fd" /> : <SfProjectMessage2 id="/source_f178d7a968395a469242c6cc" />}</span><button disabled={!message.trim() || store.busy} onClick={() => void run(async () => { const value = message.trim(); setMessage(''); await store.sendMessage(value, selectedResident.residentKey, aiReady ? resolvedAi.config : undefined) })} className="flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"><Send className="h-3 w-3" />{aiReady ? <SfProjectMessage2 id="/source_ca7c15c7cba41ffb44b58096" /> : <SfProjectMessage2 id="/source_0adada7d466c8e0ddad6fc35" />}</button></div></div></section>}

        <section hidden={props.view==="play"} className="grid gap-4 town-history-grid"><article hidden={props.view==="relationships"} className="rounded border border-border bg-bg-surface p-4"><h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_4958f396a52f335a847edb54" params={{p0: (<CalendarDays className="h-4 w-4 text-accent" />)}} /></h2><div className="space-y-2">{town.dailyDigests.slice(-5).reverse().map(digest => <details key={`${digest.day}:${digest.throughSequence}`} className="rounded bg-bg-base p-2 text-xs"><summary><SfProjectMessage id="/source_28300414838dc3da271eb2dc" params={{p0: (digest.day)}} /></summary><ul className="mt-2 list-disc space-y-1 pl-4 text-text-muted">{digest.publicSummary.map((line, index) => <li key={index}>{line}</li>)}</ul></details>)}{!town.dailyDigests.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_05f5792631520fdd4b5a9fc1" /></p>}</div>{town.content.offline.enabled ? <div className="mt-3 flex gap-2"><button disabled={store.busy} onClick={() => void run(async () => { await store.offline(1) })} className="rounded border border-border px-2 py-1 text-[10px]"><SfProjectMessage id="/source_756b04d7ee22d0490ca35ad8" /></button>{town.content.offline.maximumDays > 1 && <button disabled={store.busy} onClick={() => void run(async () => { await store.offline(town.content.offline.maximumDays) })} className="rounded border border-border px-2 py-1 text-[10px]"><SfProjectMessage id="/source_e3bd49a88cd9845b2d867f53" params={{p0: (town.content.offline.maximumDays)}} /></button>}</div> : <p className="mt-3 text-[10px] text-text-muted"><SfProjectMessage id="/source_976f094854fa5fa1e216c666" /></p>}</article>
          <article hidden={props.view === 'history'} className="rounded border border-border bg-bg-surface p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_51d8eb836bf0bc7c10444064" params={{ p0: <HeartHandshake className="h-4 w-4 text-accent" /> }} /></h2>
            <div className="space-y-2">{projectAiTownObservableRelationshipsV1(town, lang).map(edge => <div key={edge.key} className="rounded bg-bg-base p-2 text-xs">
              <strong>{edge.name}</strong>
              <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_2f8dc7764f26af1a6ce6dc14" params={{ p0: edge.trust, p1: edge.intimacy, p2: edge.wariness }} /></p>
              {edge.evidenceSequences.length > 0 && <span className="text-[9px] text-text-muted"><SfProjectMessage id="/source_5d58726f15fc056a07eca1fc" params={{ p0: edge.evidenceSequences.join(lang === 'zh-CN' ? '、#' : ', #') }} /></span>}
            </div>)}</div>
          </article>
          <article hidden={props.view==="relationships"} className="rounded border border-border bg-bg-surface p-4"><h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_f362f84c2080bbbca2b1b366" params={{p0: (<Save className="h-4 w-4 text-accent" />)}} /></h2><div className="flex gap-2"><input value={checkpointName} onChange={event => setCheckpointName(event.target.value)} placeholder={sfProjectCopy.text("/source_a9ba27e74ab5a0b7374806b4")} className="min-w-0 flex-1 rounded border border-border bg-bg-base px-2 py-1 text-xs" /><button disabled={!checkpointName.trim()} onClick={() => void run(async () => { await store.saveCheckpoint(checkpointName); setCheckpointName('') })} className="rounded border border-border px-2 text-[10px]"><Save className="h-3 w-3" /></button></div><div className="mt-2 space-y-1">{store.checkpoints.slice(0, 4).map(item => <button key={item.id} onClick={() => void run(async () => { await store.forkCheckpoint(item.id!) })} className="block w-full rounded bg-bg-base px-2 py-1 text-left text-[10px] text-text-muted">{item.name} · #{item.throughSequence}</button>)}</div><div className="mt-3 flex gap-2"><input value={branchName} onChange={event => setBranchName(event.target.value)} placeholder={sfProjectCopy3.text("/source_3145419fc75893a392a6e592")} className="min-w-0 flex-1 rounded border border-border bg-bg-base px-2 py-1 text-xs" /><button disabled={!branchName.trim()} onClick={() => void run(async () => { await store.forkCurrent(branchName); setBranchName('') })} className="rounded border border-border px-2 text-[10px]"><GitBranch className="h-3 w-3" /></button></div></article>
        </section>

        {town.pendingMajorChanges.some(candidate => candidate.status === 'pending') && <section className="rounded border border-warning/40 bg-warning/5 p-4"><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_1da316ad874df4304e4539f4" /></h2><p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_8e422a2988848d08240ae02e" /></p>{town.pendingMajorChanges.filter(candidate => candidate.status === 'pending').map(candidate => <article key={candidate.candidateKey} className="mt-3 rounded bg-bg-base p-3"><strong className="text-xs">{candidate.title}</strong><p className="my-2 text-xs text-text-muted">{candidate.summary}</p><div className="flex gap-2"><button onClick={() => void run(async () => { await store.resolveMajor(candidate.candidateKey, 'accepted') })} className="flex items-center gap-1 text-xs text-accent"><SfProjectMessage id="/source_167f74addf44574c23ce8346" params={{p0: (<Check className="h-3 w-3" />)}} /></button><button onClick={() => void run(async () => { await store.resolveMajor(candidate.candidateKey, 'rejected') })} className="text-xs text-text-muted"><SfProjectMessage4 id="/source_1623d1c8727acd2c96607a08" /></button></div></article>)}</section>}
      </div>}
    </main>
  </div>
}
