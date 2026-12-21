import { getLang } from '../../i18n'
import { presentAudioRecipientsV1, presentAudioPlayerV1, presentAudioUnavailableV1 } from '../../lib/ttrpg/open-audio-service'
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { readTtrpgOpenAudioDeskV1, prepareTtrpgOpenAudioUploadV1, prepareTtrpgOpenRetainedAudioV1, confirmTtrpgOpenAudioReviewV1,
  readTtrpgOpenAudioClipV1, readTtrpgOpenAudioTransitionsV1, ttrpgOpenAudioClipMatchesViewV1, type TtrpgOpenAudioDeskInputV1, type TtrpgOpenAudioDeskV1, type TtrpgOpenAudioReviewV1 } from '../../lib/ttrpg/open-audio-service'
import type { TtrpgAudioAudienceV1, TtrpgAudioChannelV1 } from '../../lib/ttrpg/open-audio-runtime'
import type { TtrpgOpenAudioRequestV1 } from '../../lib/ttrpg/open-audio-contract'
import TtrpgOpenAudioPlayer, { type TtrpgLocalAudioStopV1 } from './TtrpgOpenAudioPlayer'
import { rememberTtrpgAudioPositionV1 } from '../../lib/ttrpg/open-audio-playback'
import { createTtrpgAudioTransitionPlaybackV1 } from '../../lib/ttrpg/open-audio-transition-playback'
import { useTranslation } from '../../i18n'

const TtrpgOpenVoiceStudio = lazy(() => import('./TtrpgOpenVoiceStudio'))

const audiences: Record<TtrpgAudioAudienceV1, string> = { get public() { return getSfNativeCaptionCopy().text("/source_7a73baf0ce9abe54e3b5011d") }, get party() { return getSfNativeCaptionCopy().text("/source_bf2a3a827a295fce11c9c870") }, get private() { return getSfNativeCaptionCopy().text("/source_237ee2bfd4076bf61d7a0c4d") }, get 'gm-only'() { return getSfNativeCaptionCopy().text("/source_9ab8b5dd3c9df866756d2b86") } }
function duration(file: File, signal: AbortSignal): Promise<number | null> {
  return new Promise(resolve => {
    const element = document.createElement('audio'), url = URL.createObjectURL(file)
    const finish = (value: number | null) => { clearTimeout(timer); element.onloadedmetadata = null; element.onerror = null; signal.removeEventListener('abort', abort); element.removeAttribute('src'); element.load(); URL.revokeObjectURL(url); resolve(value) }
    const abort = () => finish(null), timer = setTimeout(() => finish(null), 10000)
    element.onloadedmetadata = () => finish(Number.isFinite(element.duration) && element.duration > 0 ? Math.round(element.duration * 1000) : null)
    element.onerror = () => finish(null); signal.addEventListener('abort', abort, { once: true })
    element.preload = 'metadata'; element.src = url
  })
}
export default function TtrpgOpenAudioPanel(props: {
  input: TtrpgOpenAudioDeskInputV1; sequence: number; paused: boolean; busy: boolean; onChanged: () => Promise<void>
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const channels: Record<TtrpgAudioChannelV1, string> = { music: sfDisplayCopy.text("/source_3c3638bb300c2032fec39135"), ambience: sfDisplayCopy.text("/source_ddb3bf0b2a687927e8d86858"), sfx: sfDisplayCopy.text("/source_5e9d80d0e3c3953a8a5bc76a"), voice: sfDisplayCopy.text("/source_41318cd30bbc3cc22ed43940") }

  const { t } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const { projectId, worldId, workId } = props.input.scope, { sessionId, viewerKey } = props.input
  const identity = `${projectId}:${worldId}:${workId}:${sessionId}:${viewerKey}`, currentIdentity = useRef({ identity })
  // A return to the same seat is still a new visit. Earlier promises must not
  // restore its cleared review or unlock a new visit's operation.
  if (currentIdentity.current.identity !== identity) currentIdentity.current = { identity }
  const [page, setPage] = useState<{ identity: string; value: TtrpgOpenAudioDeskV1 } | null>(null), [enabled, setEnabled] = useState(false)
  const [working, setWorking] = useState(false), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('')
  const [review, setReview] = useState<{ identity: string; value: TtrpgOpenAudioReviewV1 } | null>(null), [agreed, setAgreed] = useState(false)
  const [channel, setChannel] = useState<TtrpgAudioChannelV1>('music'), [audience, setAudience] = useState<TtrpgAudioAudienceV1>('party'), [actor, setActor] = useState('')
  const [cause, setCause] = useState(''), [file, setFile] = useState<File | null>(null), [durationMs, setDurationMs] = useState<number | null>(null)
  const [source, setSource] = useState(''), [license, setLicense] = useState(''), [voiceChecked, setVoiceChecked] = useState(false), [fadeMs, setFadeMs] = useState(0)
  const [follow, setFollow] = useState(false), [stopFadeMs, setStopFadeMs] = useState(0)
  const [urls, setUrls] = useState<Record<string, string>>({}), [clipFailures, setClipFailures] = useState<Record<string, boolean>>({}), [reload, setReload] = useState(0)
  const [retained, setRetained] = useState<Array<{ visit: typeof currentIdentity.current; track: TtrpgOpenAudioDeskV1['tracks'][number]; url: string }>>([])
  const playbackOrder = useRef<string[]>([])
  const voiceStop = useRef<()=>void>(()=>undefined)
  const registerVoiceStop = useCallback((handle:(()=>void)|null)=>{voiceStop.current=handle??(()=>undefined)},[])
  const revision = useRef(0), live = useRef(false), operationLocked = useRef(false), clips = useRef(new Map<string, { url: string; blob: Blob }>()), elements = useRef(new Map<string, TtrpgLocalAudioStopV1>()), bookmarks = useRef(new Map<string, number>()), fileRead = useRef<AbortController | null>(null)
  const lastView = useRef<{ visit: typeof currentIdentity.current; value: TtrpgOpenAudioDeskV1 } | null>(null)
  const localChoice = useRef({ visit: currentIdentity.current, enabled: false, follow: false })
  if (localChoice.current.visit !== currentIdentity.current) localChoice.current = { visit: currentIdentity.current, enabled: false, follow: false }
  const transitionRef = useRef<ReturnType<typeof createTtrpgAudioTransitionPlaybackV1> | null>(null)
  if (!transitionRef.current) transitionRef.current = createTtrpgAudioTransitionPlaybackV1()
  const transitions = transitionRef.current
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const visit = currentIdentity.current
  const remember = useCallback((key: string, seconds: number) => { if (currentIdentity.current === visit) rememberTtrpgAudioPositionV1(bookmarks.current, key, seconds) }, [visit])
  const releaseLocal = useCallback(() => {
    voiceStop.current()
    transitions.cancel()
    for (const stop of elements.current.values()) stop()
    for (const clip of clips.current.values()) URL.revokeObjectURL(clip.url)
    clips.current.clear()
  }, [transitions])
  const stopLocal = useCallback(() => { releaseLocal(); setRetained([]); setUrls({}) }, [releaseLocal])
  const register = useCallback((key: string, stop: TtrpgLocalAudioStopV1 | null) => {
    if (!stop) { elements.current.delete(key); return }
    elements.current.set(key, stop)
    // StrictMode's transient first mount must not start a play attempt.
    queueMicrotask(() => {
      if (!live.current || elements.current.get(key) !== stop || !localChoice.current.enabled || !localChoice.current.follow) return
      const page = lastView.current, clip = clips.current.get(key)
      if (page?.visit === currentIdentity.current && clip && stop.element.getAttribute('src') === clip.url && ttrpgOpenAudioClipMatchesViewV1(page.value, key, clip.blob)) transitions.attach(key, stop)
      else transitions.cancel()
    })
  }, [transitions])
  const refresh = useCallback(async () => {
    const owner = currentIdentity.current
    if (owner.identity !== identity) return
    const token = ++revision.current
    const current = () => live.current && revision.current === token && currentIdentity.current === owner
    const deadline = performance.now() + 3000
    const guard = localChoice.current.enabled && [...elements.current.values()].some(handle => handle.isPlaying()) ? setTimeout(() => {
      if (!current()) return
      localChoice.current.enabled = false; stopLocal(); setEnabled(false); setNotice(new SfProjectCopyText("/source_d2d157ac45509482cea37e1a", '音轨读取较慢，本机音频已停止；可重新开启。'))
    }, 3000) : null
    try {
      const value = await readTtrpgOpenAudioDeskV1(input())
      if (!current()) return
      const before = lastView.current?.visit === owner ? lastView.current.value : null
      // Duplicate same-head reads are not new playback controls. Only a newly
      // observed head invalidates an earlier tail; safety/read failures stop below.
      if (!before || before.sequence !== value.sequence) transitions.cancel()
      if (before && before.authorizationRevision !== value.authorizationRevision) {
        localChoice.current.enabled = false; stopLocal(); setEnabled(false)
      } else if (before && localChoice.current.enabled && !value.paused && before.tracks.map(row => row.clipKey).join('|') !== value.tracks.map(row => row.clipKey).join('|')) {
        const playingClips = before.tracks.flatMap(track => {
          const clip = clips.current.get(track.clipKey), handle = elements.current.get(track.clipKey)
          return clip && handle?.isPlaying() && handle.element.getAttribute('src') === clip.url ? [{ clipKey: track.clipKey, blob: clip.blob }] : []
        })
        if (playingClips.length) {
          try {
            const evidence = await readTtrpgOpenAudioTransitionsV1({ ...input(), before, after: value, playingClips })
            if (!current()) return
            if (localChoice.current.enabled) for (const plan of evidence.transitions) {
              const clip = clips.current.get(plan.fromClipKey), handle = elements.current.get(plan.fromClipKey)
              const track = before.tracks.find(row => row.clipKey === plan.fromClipKey)
              if (!clip || !handle || !track || handle.element.getAttribute('src') !== clip.url) continue
              const accepted = transitions.begin(plan, handle, { follow: localChoice.current.follow, deadline,
                release: () => { URL.revokeObjectURL(clip.url); if (live.current && currentIdentity.current === owner) setRetained(rows => rows.filter(row => row.visit !== owner || row.track.clipKey !== plan.fromClipKey)) },
                fallback: () => { if (live.current && currentIdentity.current === owner) setNotice(new SfProjectCopyText("/source_33477f5c18c1e097b9a447a6", '旧音轨已停止，新音轨请按播放继续。')) } })
              if (accepted) {
                clips.current.delete(plan.fromClipKey)
                if (transitions.retains(plan.fromClipKey)) setRetained(rows => [...rows.filter(row => row.track.clipKey !== plan.fromClipKey), { visit: owner, track, url: clip.url }])
              }
            }
          } catch { /* Failed/stale evidence means immediate old-node disposal at the view change. */ }
        }
      }
      if (current()) { lastView.current = { visit: owner, value }; setPage({ identity, value }); setError('') }
    } catch {
      if (current()) { localChoice.current.enabled = false; lastView.current = null; setPage(null); setEnabled(false); stopLocal(); setError(new SfProjectCopyText("/source_451292ce054ab29c849f994f", '音频资料暂不可读取，请重新读取或核对原存档。')) }
    } finally { if (guard !== null) clearTimeout(guard) }
  }, [identity, input, stopLocal, transitions, setError, setNotice])
  useLayoutEffect(() => { live.current = true; return () => { live.current = false; localChoice.current.enabled = false; releaseLocal() } }, [identity, releaseLocal])
  useEffect(() => {
    live.current = true; operationLocked.current = false
    setPage(null); setEnabled(false); setReview(null); setAgreed(false); setWorking(false); setError(''); setNotice('')
    setFile(null); setDurationMs(null); setSource(''); setLicense(''); setCause(''); setActor(''); setChannel('music'); setAudience('party'); setVoiceChecked(false); setFadeMs(0); setStopFadeMs(0); setFollow(false); bookmarks.current.clear(); lastView.current = null
    localChoice.current.enabled = false; localChoice.current.follow = false
    fileRead.current?.abort(); stopLocal()
    return () => { live.current = false; fileRead.current?.abort(); releaseLocal() }
  }, [identity, releaseLocal, stopLocal, setError, setNotice])
  useEffect(() => { void refresh() }, [props.sequence, refresh])
  const view = page?.identity === identity ? page.value : null, pending = review?.identity === identity ? review.value : null
  const currentTracks = useRef<TtrpgOpenAudioDeskV1['tracks']>([])
  currentTracks.current = view?.tracks ?? []
  const silenced = props.paused || view?.paused !== false, trackKey = view?.tracks.map(track => track.clipKey).join('|') ?? ''
  useLayoutEffect(() => { if (silenced) { localChoice.current.enabled = false; stopLocal(); setEnabled(false) } }, [silenced, stopLocal])
  useEffect(() => {
    let cancelled = false
    const owner = currentIdentity.current
    const tracks = currentTracks.current
    if (!enabled || silenced) { stopLocal(); return }
    const active = new Set(tracks.map(track => track.clipKey))
    for (const [key, clip] of clips.current) if (!active.has(key)) { elements.current.get(key)?.(); URL.revokeObjectURL(clip.url); clips.current.delete(key) }
    const cachedUrls = () => Object.fromEntries([...clips.current].map(([key, clip]) => [key, clip.url]))
    setUrls(cachedUrls()); setClipFailures({})
    for (const track of tracks) if (!clips.current.has(track.clipKey)) {
      void readTtrpgOpenAudioClipV1({ ...input(), sourceRef: track.sourceRef, expectedClipKey: track.clipKey }).then(result => {
        if (cancelled || !live.current || !localChoice.current.enabled || currentIdentity.current !== owner) return
        const url = URL.createObjectURL(result.blob); clips.current.set(track.clipKey, { url, blob: result.blob }); setUrls(cachedUrls())
      }).catch(() => { if (!cancelled && live.current && localChoice.current.enabled && currentIdentity.current === owner) setClipFailures(old => ({ ...old, [track.clipKey]: true })) })
    }
    return () => { cancelled = true }
    // Sequence-only game updates keep unchanged authorized tracks playing.
  }, [identity, enabled, silenced, trackKey, reload, input, stopLocal])
  const resetReview = () => { setReview(null); setAgreed(false); setError(''); setNotice('') }
  async function perform(job: () => Promise<void>) {
    if (!live.current || operationLocked.current) return
    operationLocked.current = true
    const owner = currentIdentity.current
    setWorking(true); setError(''); setNotice('')
    try { await job() } catch { if (live.current && currentIdentity.current === owner) setError(new SfProjectCopyText("/source_68f00773edf5b2224e2b8fdf", '音频操作未完成。请核对原文件、接收者和当前进度；已保存的规则结果不受影响。')) }
    finally { if (live.current && currentIdentity.current === owner) { operationLocked.current = false; setWorking(false) } }
  }
  const selectedCause = view?.causes.find(row => JSON.stringify(row.sourceRef) === cause)
  const prepareFile = () => perform(async () => {
    if (!file || !selectedCause) return
    const owner = currentIdentity.current, submissionKey = `audio.upload.${crypto.randomUUID()}`
    const request: TtrpgOpenAudioRequestV1 = { action: 'play', channel, audience, privateActorKey: audience === 'private' ? actor : null,
      narrationSourceRef: selectedCause.sourceRef, fade: channel === 'voice' ? 0 : fadeMs, media: { kind: 'upload', submissionKey }, voiceTimeline: channel === 'voice' && durationMs ? {
        granularity: 'char', speakerVoiceId: 'voice.uploaded', styleKey: null, styleDegree: null,
        marks: [{ textOffset: 0, textLength: selectedCause.text.length, startMs: 0, durationMs }] } : null }
    const value = await prepareTtrpgOpenAudioUploadV1({ ...input(), request, file, name: file.name, source, license, durationMs, decision: 'prepare-this-file-for-reviewed-audio' })
    if (live.current && currentIdentity.current === owner) { setReview({ identity, value }); setAgreed(false) }
  })
  const prepareSaved = (sourceRef: TtrpgOpenAudioDeskV1['tracks'][number]['sourceRef'], action: 'play' | 'stop') => perform(async () => {
    const owner = currentIdentity.current, value = await prepareTtrpgOpenRetainedAudioV1({ ...input(), sourceRef, action,
      ...(action === 'stop' ? { fade: view?.tracks.find(row => JSON.stringify(row.sourceRef) === JSON.stringify(sourceRef))?.channel === 'voice' ? 0 : stopFadeMs } : {}), submissionKey: `audio.${action}.${crypto.randomUUID()}` })
    if (live.current && currentIdentity.current === owner) { setReview({ identity, value }); setAgreed(false) }
  })
  const displayed = new Map<string, { track: TtrpgOpenAudioDeskV1['tracks'][number]; url: string | undefined; retiring: boolean }>()
  if (enabled && !silenced) for (const row of retained) if (row.visit === visit) displayed.set(row.track.clipKey, { track: row.track, url: row.url, retiring: true })
  for (const track of view?.tracks ?? []) displayed.set(track.clipKey, { track, url: urls[track.clipKey], retiring: false })
  // Preserve relative DOM order of every existing media node. Reordering a
  // connected audio node can interrupt native playback just like removing it.
  const order = enabled && !silenced ? playbackOrder.current.filter(key => displayed.has(key)) : []
  for (const key of displayed.keys()) if (!order.includes(key)) order.push(key)
  playbackOrder.current = order
  return <section className="sf-open-audio" data-testid="ttrpg-open-audio-panel">
    <h2><SfProjectMessage id="/source_db5de1d1161af5e2768be570" /></h2>
    <p><SfProjectMessage id="/source_23e9a3ebc81c5db37f1ebc0b" /></p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className="sf-open-audio-actions"><button onClick={() => { localChoice.current.enabled = false; transitions.cancel(); stopLocal(); setEnabled(false); setNotice(new SfProjectCopyText("/source_8270620951cfff81fe1444e9", '本机音频已关闭。')) }}><SfProjectMessage id="/source_fff4d5fce904910381b56103" /></button>
      <button disabled={!view || silenced || enabled} onClick={() => { localChoice.current.enabled = true; setClipFailures({}); setEnabled(true) }}><SfProjectMessage id="/source_8fd952bf17211d19ac928730" /></button>
      <button disabled={working} onClick={() => void refresh()}><SfProjectMessage id="/source_2bad104e98f275619bdfbc9e" /></button></div>
    <label><SfProjectMessage id="/source_cdc09752476d304b5b637a3d" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy.text("/source_287544f70755ddba628939a4")} disabled={!enabled || silenced} checked={follow && localChoice.current.follow} onChange={event => {
      localChoice.current.follow = event.target.checked; setFollow(event.target.checked); if (!event.target.checked) transitions.cancel()
    }} />)}} /></label>
    <p><SfProjectMessage id="/source_530eb841ebb2da3669714640" /></p>
    {view?.humanHost && <label><SfProjectMessage id="/source_cec4eba9ecdfdf75de9992a0" params={{p0: (<select aria-label={sfProjectCopy.text("/source_52e311a8d2ef45c48a2f31b0")} value={stopFadeMs} onChange={event => { resetReview(); setStopFadeMs(Number(event.target.value)) }}><option value={0}><SfProjectMessage id="/source_7b4e44378585966b68808b97" /></option><option value={1000}><SfProjectMessage id="/source_9ceb7bd7f29978bf699ae823" /></option><option value={3000}><SfProjectMessage id="/source_51a0691ddbebb6a47d86571d" /></option></select>)}} /></label>}
    {view?.tracks.length === 0 && <p><SfProjectMessage id="/source_1705d15b0415a20a6b36c384" /></p>}
    {order.map(key => { const { track, url, retiring } = displayed.get(key)!; return <article key={track.clipKey} className="sf-open-audio-track" hidden={retiring} style={retiring ? { display: 'none' } : undefined}>
      <h3>{channels[track.channel]} · {audiences[track.audience]}</h3>
      <TtrpgOpenAudioPlayer key={`${identity}:${track.clipKey}`} track={track} url={enabled && !silenced ? url : undefined}
        failed={!!clipFailures[track.clipKey]} resumeSeconds={bookmarks.current.get(track.clipKey) ?? 0} register={register} remember={remember}
        onVolumeTakeover={() => transitions.yieldToListener(track.clipKey)}
        onFailure={() => setClipFailures(old => ({ ...old, [track.clipKey]: true }))} />
      {clipFailures[track.clipKey] && <><p role="status"><SfProjectMessage id="/source_8a1902983d2149e69be0908c" /></p><button onClick={() => { const clip = clips.current.get(track.clipKey); if (clip) URL.revokeObjectURL(clip.url); clips.current.delete(track.clipKey); setReload(value => value + 1) }}><SfProjectMessage id="/source_bf2e9c9380e9a0dedb0397de" /></button></>}
      {!retiring && view?.humanHost && <button disabled={working || props.busy || !view.canStop} onClick={() => void prepareSaved(track.sourceRef, 'stop')}><SfProjectMessage id="/source_15f6c403e2e4380c5c1d262e" params={{p0: (channels[track.channel])}} /></button>}
    </article> })}
    {view?.humanHost && <Suspense fallback={<span role="status">{t('common.loading')}</span>}>
      <TtrpgOpenVoiceStudio key={`${identity}:${view.authorizationRevision}`} input={input()} view={view} enabled={enabled&&!silenced} busy={props.busy} sequence={props.sequence} registerStop={registerVoiceStop} onChanged={props.onChanged}/>
    </Suspense>}
    {view?.humanHost && <details><summary><SfProjectMessage id="/source_2ef5044940875a02233bf9a9" /></summary>
      {view.unavailable && <p>{presentAudioUnavailableV1(view.unavailable, getLang())}</p>}
      {!pending && <fieldset disabled={working || props.busy || !view.canPlay}>
        <legend><SfProjectMessage id="/source_9a695c6dbac002521d532757" /></legend>
        <label><SfProjectMessage id="/source_8db3be45a4a0eb7dc029f35c" params={{p0: (<select value={channel} aria-label={sfProjectCopy.text("/source_1d3a905a2ed34231bddc6455")} onChange={event => { resetReview(); setVoiceChecked(false); const next = event.target.value as TtrpgAudioChannelV1; setChannel(next); if (next === 'voice') setFadeMs(0); if (next === 'voice' && audience === 'public') setAudience('party') }}>{Object.entries(channels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}} /></label>
        {channel !== 'voice' && <label><SfProjectMessage id="/source_e73bf4f6a868d2165e206a16" params={{p0: (<select aria-label={sfProjectCopy.text("/source_eab04304ac7b6d454a655a7b")} value={fadeMs} onChange={event => { resetReview(); setFadeMs(Number(event.target.value)) }}><option value={0}><SfProjectMessage id="/source_79aaf3909d9fc9c0d3d14a0d" /></option><option value={1000}><SfProjectMessage id="/source_19260050c9185429e9b60561" /></option><option value={3000}><SfProjectMessage id="/source_02b92efef2d6f9a3a84f9026" /></option></select>)}} /></label>}
        <label><SfProjectMessage id="/source_4ac5ab94ccae0e7bb5d3aae3" params={{p0: (<select value={audience} aria-label={sfProjectCopy.text("/source_96a6b241d0ebe5296685697f")} onChange={event => { resetReview(); setAudience(event.target.value as TtrpgAudioAudienceV1) }}>{Object.entries(audiences).filter(([key]) => (key !== 'public' || channel !== 'voice') && (key === 'party' || key === 'public' || view.privateControlAllowed)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}} /></label>
        {audience === 'private' && <label><SfProjectMessage id="/source_36c1f7de895891a393f460d4" params={{p0: (<select aria-label={sfProjectCopy.text("/source_9890f01614488b28783c87c9")} value={actor} onChange={event => setActor(event.target.value)}><option value=""><SfProjectMessage id="/source_48712c79752e942d9725ae3d" /></option>{view.players.map(row => <option key={row.actorKey} value={row.actorKey}>{presentAudioPlayerV1(row, getLang())}</option>)}</select>)}} /></label>}
        <label><SfProjectMessage id="/source_fa0c9b5ace1ee9110ce72cca" params={{p0: (<select aria-label={sfProjectCopy.text("/source_96376a12c174dc88b9172a12")} value={cause} onChange={event => { setCause(event.target.value); setVoiceChecked(false) }}><option value=""><SfProjectMessage id="/source_d4f10690359c28a17e06143f" /></option>{view.causes.map(row => <option key={JSON.stringify(row.sourceRef)} value={JSON.stringify(row.sourceRef)}>{row.text.slice(0, 60)}</option>)}</select>)}} /></label>
        {channel === 'voice' && selectedCause && <><p className="sf-open-audio-caption">{selectedCause.text}</p><p><SfProjectMessage id="/source_8ea3db97dbbe0460d24d13c7" /></p>
          <label><SfProjectMessage id="/source_84ba41aa7b3570a758e168f5" params={{p0: (<input type="checkbox" checked={voiceChecked} onChange={event => setVoiceChecked(event.target.checked)} />)}} /></label></>}
        <label><SfProjectMessage id="/source_2aed56270a6aea8f4d1cb6f8" params={{p0: (<input key={identity} type="file" aria-label={sfProjectCopy.text("/source_d84378e7c299523ca57f9058")} accept="audio/wav,audio/mpeg,audio/ogg,.wav,.mp3,.ogg" onChange={event => {
          resetReview(); setVoiceChecked(false); fileRead.current?.abort(); const chosen = event.target.files?.[0] ?? null; setFile(chosen); setDurationMs(null)
          if (chosen) { const owner = currentIdentity.current, controller = new AbortController(); fileRead.current = controller; void duration(chosen, controller.signal).then(value => {
            if (!controller.signal.aborted && currentIdentity.current === owner && fileRead.current === controller) setDurationMs(value)
          }) }
        }} />)}} /></label>
        <label><SfProjectMessage id="/source_e61b98105957ae7738cf7b80" params={{p0: (<input aria-label={sfProjectCopy.text("/source_20a44a90b648b4d36f8c4951")} value={source} onChange={event => setSource(event.target.value)} maxLength={5000} />)}} /></label>
        <label><SfProjectMessage id="/source_f36302f4c4ceb35314dd99d8" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_ddda0e0061d2a30614cfceb5")} value={license} onChange={event => setLicense(event.target.value)} maxLength={5000} />)}} /></label>
        <p><SfProjectMessage id="/source_f776d0ec72cce3719ef93d2e" /></p>
        <button disabled={!file || !selectedCause || !source.trim() || !license.trim() || audience === 'private' && !actor || channel === 'voice' && (!voiceChecked || !durationMs)} onClick={() => void prepareFile()}><SfProjectMessage id="/source_6719ba726e1c9e74282a140f" /></button>
      </fieldset>}
      {pending && <section className="sf-open-audio-review" data-testid="ttrpg-open-audio-review">
        <h3><SfProjectMessage id="/source_18e13d269d947b9e52bb0018" params={{p0: (pending.request.action === 'stop' ? getSfHelperCopy().text("/source_69076ce75184ec551579d5ac") : getSfHelperCopy().text("/source_c3396195e91ccdd8468b38f0")), p1: (channels[pending.request.channel])}} /></h3>
        <p><SfProjectMessage id="/source_5e40812a6a80cb2b9701f60c" params={{p0: (audiences[pending.request.audience]), p1: (presentAudioRecipientsV1(pending.recipients, getLang()).join('、')), p2: (pending.request.audience === 'public' ? getSfHelperCopy().text("/source_66119fdd31f40c5a310fbea0") : '')}} /></p>
        {pending.request.action === 'play' && pending.request.channel !== 'voice' && <p><SfProjectMessage id="/source_96f71b5ad7b9bd430e94d9c4" params={{p0: (pending.request.fade ? getSfHelperCopy().text("/source_67d54f9c74b780b7c8b29102",{p0:(`${(pending.request.fade / 1000)}`)}) : getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></p>}
        {pending.request.action === 'stop' && <p><SfProjectMessage id="/source_140384b9bc82c9831549b88e" params={{p0: (pending.request.fade ? getSfHelperCopy().text("/source_9391bf993c2729984f76ecd9",{p0:(`${(Math.min(3000, pending.request.fade) / 1000)}`)}) : getSfHelperCopy().text("/source_7b4e44378585966b68808b97"))}} /></p>}
        {pending.asset && <><p><SfProjectMessage id="/source_6a0349f55f692e2266fba3db" params={{p0: (pending.asset.name), p1: (pending.asset.version)}} /></p><p><SfProjectMessage3 id="/source_4adccd598c048015c0275a23" params={{p0: (pending.asset.source)}} /></p><p><SfProjectMessage id="/source_87f5be205537c262d5060e8c" params={{p0: (pending.asset.license)}} /></p></>}
        <p className="sf-open-audio-caption">{pending.request.channel === 'voice' ? pending.fallbackText : <SfProjectMessage2 id="/source_2eef41bcd359112110ca393b" />}</p>
        <label><SfProjectMessage id="/source_f685d2458d3037a02705dc51" params={{p0: (<input type="checkbox" disabled={working} checked={agreed} onChange={event => setAgreed(event.target.checked)} />)}} /></label>
        <button disabled={!agreed || working || props.busy} onClick={() => void perform(async () => {
          const owner = currentIdentity.current; await confirmTtrpgOpenAudioReviewV1({ ...input(), review: pending, decision: 'confirm-this-audio-and-audience' })
          if (live.current && currentIdentity.current === owner) {
            setReview(null); setAgreed(false); setNotice(new SfProjectCopyText("/source_63be80397f151837c2935581", '音轨控制已保存。本机播放仍由本人开启。'))
            try { await props.onChanged(); await refresh() } catch { if (live.current && currentIdentity.current === owner) setError(new SfProjectCopyText("/source_03610623a4c2230dce4eef8c", '音轨已保存，桌面尚未刷新，请重新读取进度。')) }
          }
        })}><SfProjectMessage id="/source_ca278473cb4f0b8498a62900" /></button>
        <button disabled={working} onClick={resetReview}><SfProjectMessage id="/source_4b0ab365d1a5eeb997f65dee" /></button>
      </section>}
      {view.library.length > 0 && <details><summary><SfProjectMessage id="/source_cec78a33a9a38fd5cae9c396" /></summary>{view.library.map(row => <p key={JSON.stringify(row.sourceRef)}>{row.name} · {channels[row.channel]} · {audiences[row.audience]}
        <button disabled={working || props.busy || !view.canPlay || !!pending} onClick={() => void prepareSaved(row.sourceRef, 'play')}><SfProjectMessage id="/source_ba229568436a9961b3bfc7d3" /></button></p>)}</details>}
    </details>}
  </section>
}
