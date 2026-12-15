import { useProjectMessageState } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { sha256MediaData } from '../../lib/product-production/media-blob-store'
import { createAvgSoundAuditionCaptureV1, type AvgSoundAuditionObservationV1 } from '../../lib/avg/sound-audition'

export type SoundObservation = { audioHash: string; requestIdentityHash: string; audition: AvgSoundAuditionObservationV1 }
type Props = { sourceKey: string; data: ArrayBuffer; assetKey: string; contentHash: string; requestIdentityHash: string
  durationMs: number; channelCount: number; loop: boolean; disabled: boolean; variant?: 'original' | 'processed'; onObservation: (value: SoundObservation | null) => void }
type Engine = { context: AudioContext; source: AudioBufferSourceNode | null; gain: GainNode | null
  capture: ReturnType<typeof createAvgSoundAuditionCaptureV1> | null; timer: ReturnType<typeof setInterval> | null; deadline: ReturnType<typeof setTimeout> | null }

/** Exactly one verified native source per generation. Loops are scheduled in
 * the rendering graph, not by restarting an ended element. Device output time
 * and original source end are both required. No Blob/URL/store/model writes. */
export default function SoundAuditionPlayer(props: Props) {
  return <ExactSoundAudition key={JSON.stringify([props.sourceKey, props.assetKey, props.contentHash, props.requestIdentityHash,
    props.durationMs, props.channelCount, props.loop, props.variant ?? 'original'])} {...props} />
}
function ExactSoundAudition({ data, contentHash, requestIdentityHash, durationMs, channelCount, loop, disabled, variant = 'original', onObservation }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const versionName = variant === 'processed' ? getSfHelperCopy().text("/source_baa2c711362c92996ba4626a") : getSfHelperCopy().text("/source_c300a57610b6a4101a37d510")
  const [playing, setPlaying] = useState(false), [error, setError] = useProjectMessageState('')
  const [observation, setObservation] = useState<AvgSoundAuditionObservationV1 | null>(null)
  const [muted, setMuted] = useState(false), [volume, setVolume] = useState(1)
  const engine = useRef<Engine | null>(null), alive = useRef(true), callback = useRef(onObservation)
  callback.current = onObservation
  const release = (e: Engine) => {
    if (engine.current === e) engine.current = null
    if (e.timer) clearInterval(e.timer)
    if (e.deadline) clearTimeout(e.deadline)
    e.context.onstatechange = null
    if (e.source) { e.source.onended = null; try { e.source.stop(); e.source.disconnect() } catch { /* already stopped */ } }
    e.gain?.disconnect()
    void e.context.close().catch(() => { /* disconnected native graph owns no sound */ })
    if (alive.current) setPlaying(false)
  }
  const observe = (e: Engine, event: 'sample' | 'source-ended' | 'interrupt' | 'error') => {
    if (engine.current !== e || !e.capture || !e.source || !e.gain) return
    try {
      const r = e.capture.observe(event, { generation: e.capture.snapshot()?.generation ?? generationOf.current,
        outputTimeSeconds: e.context.getOutputTimestamp().contextTime ?? Number.NaN, renderTimeSeconds: e.context.currentTime,
        contextState: e.context.state, bufferDurationMs: e.source.buffer!.duration * 1000, loop: e.source.loop,
        playbackRate: e.source.playbackRate.value, detune: e.source.detune.value, volume: e.gain.gain.value,
        muted: e.gain.gain.value === 0 })
      if (alive.current) { setObservation(r); callback.current(r ? { audioHash: contentHash, requestIdentityHash, audition: r } : null) }
      if (e.capture.isTerminal()) release(e)
    } catch {
      release(e)
      if (alive.current) { setObservation(null); callback.current(null); setError(new ProjectCopyText('/source_c08425ecdbce1a3e708e75ca', '原音频或原生输出观察已变化，本轮不能作为审听依据。')) }
    }
  }
  const generationOf = useRef('')
  const interrupt = () => {
    const e = engine.current
    if (!e) return
    if (e.capture) observe(e, 'interrupt')
    if (engine.current === e) release(e)
  }
  const currentInterrupt = useRef(interrupt)
  currentInterrupt.current = interrupt
  useEffect(() => {
    alive.current = true; callback.current(null)
    const stop = () => currentInterrupt.current()
    const hide = () => { if (document.visibilityState === 'hidden') stop() }
    document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', stop)
    return () => {
      alive.current = false; stop(); callback.current(null)
      document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', stop)
    }
  }, [])
  useEffect(() => { if (disabled) interrupt() })
  const start = async () => {
    interrupt(); setObservation(null); callback.current(null); setError('')
    let e: Engine | null = null
    try {
      const context = new AudioContext()
      e = { context, source: null, gain: null, capture: null, timer: null, deadline: null }
      engine.current = e; setPlaying(true)
      // Watchdog only interrupts; wall time can never grant heard coverage.
      e.deadline = setTimeout(() => { if (engine.current === e) { interrupt(); setError(new ProjectCopyText('/source_29cc4596e360c0df177fb947', '原生播放未在期限内完成，请检查声音权限后从头重听。')) } }, durationMs * (loop ? 2 : 1) + 15_000)
      await context.resume()
      if (!alive.current || engine.current !== e) return
      if (typeof context.getOutputTimestamp !== 'function' || context.state !== 'running') throw new SfProjectCopyError("/source_5ccefad2676748f30b990482", 'Native output clock unavailable')
      if (data.byteLength < 27 || data.byteLength > 8 * 1024 * 1024 || await sha256MediaData(data) !== contentHash) throw new SfProjectCopyError("/source_a534fc9a529bef62bc310fc5", 'Original bytes changed')
      const buffer = await context.decodeAudioData(data.slice(0))
      if (!alive.current || engine.current !== e) return
      if (Math.abs(buffer.duration * 1000 - durationMs) > 1 || buffer.numberOfChannels !== channelCount) throw new SfProjectCopyError("/source_e9ce84cebc1080deb65f55bb", 'Original decode changed')
      const source = context.createBufferSource(), gain = context.createGain()
      source.buffer = buffer; source.loop = loop; source.loopStart = 0; source.loopEnd = buffer.duration
      source.playbackRate.value = 1; source.detune.value = 0; gain.gain.value = muted ? 0 : volume
      source.connect(gain); gain.connect(context.destination); e.source = source; e.gain = gain
      const startTimeSeconds = context.currentTime + .05
      generationOf.current = `audition.${crypto.randomUUID()}`
      e.capture = createAvgSoundAuditionCaptureV1({ generation: generationOf.current, durationMs,
        decodedDurationMs: buffer.duration * 1000, startTimeSeconds, loop })
      const owned = e
      context.onstatechange = () => { if (context.state !== 'running') observe(owned, 'interrupt') }
      source.onended = () => observe(owned, 'source-ended')
      source.start(startTimeSeconds, 0); source.stop(startTimeSeconds + buffer.duration * (loop ? 2 : 1))
      e.timer = setInterval(() => observe(owned, 'sample'), 50)
    } catch {
      if (e && engine.current === e) {
        release(e); setObservation(null); callback.current(null)
        if (alive.current) setError(new ProjectCopyText('/source_3789ed3a5d9b8c114015fee7', '准确声音无法在当前浏览器解码或启动原生输出，请检查声音权限后重新审听。'))
      }
      if (!e && alive.current) setError(new ProjectCopyText('/source_c3760d22959a68994849a972', '当前浏览器不支持所需的原生声音输出，请使用兼容浏览器。'))
    }
  }
  return <section className="avg-sound-audition" aria-label={sfProjectCopy.text("/source_c51b1f4ba645e1ecf4ce916a")}>
    <p><SfProjectMessage id="/source_1006faeb00280b7644681703" params={{p0: (loop ? getSfHelperCopy().text("/source_c99c90541f68236314ac9811") : getSfHelperCopy().text("/source_0ba539ad92f9d9d0b47047a6"))}} /></p>
    {error && <p role="alert">{error}</p>}
    <div className="avg-actions"><button className="lf-action" disabled={disabled || playing || muted || volume <= 0} onClick={() => void start()}><SfProjectMessage id="/source_39231c106fddf567d37c144f" params={{p0: (versionName)}} /></button>
      <button className="lf-action" disabled={!playing} onClick={interrupt}><SfProjectMessage id="/source_d88469f619336c38550b3c7c" /></button></div>
    <label><SfProjectMessage id="/source_3cf5cadca3eb53a927b22bf8" params={{p0: (<input type="checkbox" checked={muted} onChange={event => {
      const next = event.target.checked; setMuted(next)
      const e = engine.current; if (e?.gain) { e.gain.gain.value = next ? 0 : volume; observe(e, 'sample') }
    }}/>)}} /></label>
    <label><SfProjectMessage id="/source_7e0f3172865edd853dc09e15" params={{p0: (<input type="range" min="0" max="1" step="0.05" value={volume} onChange={event => {
      const next = Number(event.target.value); setVolume(next)
      const e = engine.current; if (e?.gain) { e.gain.gain.value = muted ? 0 : next; observe(e, 'sample') }
    }}/>)}} /></label>
    {playing && <p role="status"><SfProjectMessage id="/source_f641047049d143937555ff05" params={{p0: (observation?.completedCycles ?? 0), p1: (observation?.continuousLoops ?? 0)}} /></p>}
    {playing && <progress aria-label={sfProjectCopy.text("/source_92867e3232d88895983bf665")} max={durationMs * (loop ? 2 : 1)} value={observation?.playedMs ?? 0}/>}
    {observation && !playing && <p role="status">{observation.outcome === 'ended'
      ? <SfProjectMessage2 id="/source_43714d02fd420eb47ff57ae7" params={{p0: (`${(versionName)}`), p1: (`${(observation.completedCycles)}`)}} />
      : <SfProjectMessage2 id="/source_162fabe73d9002b98241fa51" params={{p0: (`${(observation.playedMs)}`)}} />}</p>}
  </section>
}
