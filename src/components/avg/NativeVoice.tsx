import { getProjectCopy } from '../../i18n/project-copy-browser'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { AvgReadingPlanV1, AvgVoiceReceiptV1 } from '../../lib/avg/reading-contract'
import { useAvgGamePlayerStore } from '../../stores/avg-game-player'

/** One controller per session/visit/line. Its generation is issued by the
 * durable command; stale DOM callbacks can never settle a later attempt. */
export function NativeVoice(props: { sessionId:number; lineKey: string; visit: number; plan: AvgReadingPlanV1; current: AvgVoiceReceiptV1 | null
  src: string | undefined; missing: boolean; paused: boolean; muted: boolean; volume: number }) {
  const sfProjectCopy = useSfProjectCopy()

  const [retry, setRetry] = useState(0), [generation, setGeneration] = useState<string | null>(null), [error, setError] = useSfProjectMessageState('')
  const starts = useRef(new Map<number, Promise<string>>()), audio = useRef<HTMLAudioElement>(null)
  const budget = useRef({ generation: '', remaining: props.plan.maximumVoiceWaitMs })
  const c = props.current?.lineKey === props.lineKey && props.current.visit === props.visit ? props.current : null
  const status = c?.status ?? null
  useEffect(() => {
    if (props.paused || retry === 0 && status && status !== 'requested') return
    let active = true
    let request = starts.current.get(retry)
    if (!request) {
      request = useAvgGamePlayerStore.getState().voiceCommand({ type: 'start', lineKey: props.lineKey, visit: props.visit, expectedSessionId:props.sessionId })
      starts.current.set(retry, request)
    }
    void request.then(value => { if (active) { setGeneration(value); setError('') } }).catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [retry, props.paused, setError]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (audio.current) audio.current.volume = props.muted ? 0 : Math.max(0, Math.min(1, props.volume)) }, [props.volume, props.muted, generation])
  useEffect(() => {
    const element = audio.current
    if (!element || !generation || c?.generation !== generation || status !== 'requested' || props.paused) return
    if (budget.current.generation !== generation) budget.current = { generation, remaining: props.plan.maximumVoiceWaitMs }
    let active = true, sent = false
    const started = performance.now()
    const report = (outcome: 'ended' | 'failed' | 'interrupted', reason: string) => {
      if (!active || sent) return
      sent = true; element.pause()
      void useAvgGamePlayerStore.getState().voiceCommand({ type: 'observe', lineKey: props.lineKey, visit: props.visit, expectedSessionId:props.sessionId, generation, outcome, reason, playedMs: Math.max(0, Math.round((Number.isFinite(element.currentTime) ? element.currentTime : 0)*1000)) })
        .catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    }
    const ended = () => report('ended', '')
    const failed = () => report('failed', getProjectCopy().text('/source_dc8bd4b62eaabdc6f9fe9274', { p0: element.error?.code ?? 'unknown' }))
    element.addEventListener('ended', ended); element.addEventListener('error', failed)
    const timeout = window.setTimeout(() => report('failed', getProjectCopy().text('/source_be5eeddec62f05484f3092f2')), Math.max(0, budget.current.remaining))
    if (props.muted && props.plan.manualVoice === 'interrupt') report('interrupted', getProjectCopy().text('/source_80194d7a4ff1a1755de8ad8f'))
    else if (props.missing) report('failed', getProjectCopy().text('/source_0266d309d6ab85f843e3e480'))
    else if (props.src) void element.play().catch(cause => { if (active) report('failed', cause instanceof DOMException && cause.name === 'NotAllowedError' ? getProjectCopy().text('/source_8693529ca8889c10d755e164') : cause instanceof DOMException && cause.name === 'NotSupportedError' ? getProjectCopy().text('/source_cae8085e83b3fc4642c52929') : getProjectCopy().text('/source_01e6419327daa314a87f89ad', { p0: cause instanceof Error ? cause.message : String(cause) })) })
    return () => {
      active = false; window.clearTimeout(timeout); element.removeEventListener('ended', ended); element.removeEventListener('error', failed); element.pause()
      budget.current.remaining = Math.max(0, budget.current.remaining - (performance.now() - started))
    }
  }, [generation, c?.generation, status, props.src, props.missing, props.paused, props.muted, setError]) // eslint-disable-line react-hooks/exhaustive-deps
  const failed = status === 'failed' || !!error
  return <div className="avg-voice-transport" data-status={error ? 'failed' : status ?? 'loading'}>
    <audio ref={audio} src={props.src} preload="auto" data-channel="voice" data-generation={generation ?? ''} />
    {failed && <div className="avg-voice-recovery" role="status" aria-label={sfProjectCopy.text("/source_10cbe23ef50d06de98fea711")}><strong><SfProjectMessage id="/source_41318cd30bbc3cc22ed43940" /></strong><span>{error || c?.reason || <SfProjectMessage2 id="/source_4f74aa6de3e9c13150899b7e" />}</span>
      <button type="button" onClick={() => { audio.current?.pause(); setError(''); setGeneration(null); setRetry(n => n+1) }}><SfProjectMessage id="/source_4641e62be0532e8ab9b7f491" /></button>
      {props.plan.manualVoice === 'interrupt' && c?.generation && <button type="button" onClick={() => {
        void useAvgGamePlayerStore.getState().voiceCommand({ type: 'observe', expectedSessionId:props.sessionId, lineKey: props.lineKey, visit: props.visit, generation: c.generation, outcome: 'interrupted', reason: getProjectCopy().text('/source_b52e6702a1ced2352bcc4c14'), playedMs: c.playedMs ?? 0 }).catch(cause => setError(preserveSfProjectMessage(cause, String(cause), "string")))
      }}><SfProjectMessage id="/source_ee0f18a116fa9173f6a086b9" /></button>}
    </div>}
  </div>
}
