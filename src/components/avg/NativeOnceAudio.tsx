import { getProjectCopy } from '../../i18n/project-copy-browser'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { AvgOnceAudioReceiptV1 } from '../../lib/avg/once-audio-runtime'
import { useAvgGamePlayerStore } from '../../stores/avg-game-player'

/** A persisted request is not proof that the browser played or finished it.
 * Only this mounted controller's newly admitted generation may auto-play. */
export function NativeOnceAudio(props: { sessionId: number; cueKey: string; visit: number; channel: AvgOnceAudioReceiptV1['channel']
  receipt: AvgOnceAudioReceiptV1 | null; src: string; paused: boolean; volume: number; durationMs: number }) {
  const sfProjectCopy = useSfProjectCopy()

  const [attempt, setAttempt] = useState(0), [generation, setGeneration] = useState<number | null>(null), [error, setError] = useSfProjectMessageState('')
  const reported = useRef<number | null>(null)
  const audio = useRef<HTMLAudioElement>(null), starts = useRef(new Map<number, Promise<number>>())
  const budget = useRef({ generation: 0, remaining: Math.min(86_400_000, Math.max(10_000, props.durationMs + 10_000)) })
  const status = props.receipt?.status ?? null
  useEffect(() => {
    if (props.paused || attempt === 0 && status !== null) return
    let active = true, request = starts.current.get(attempt)
    if (!request) {
      request = useAvgGamePlayerStore.getState().onceAudioCommand({ type: 'start', retry: props.receipt !== null,
        expectedSessionId: props.sessionId, cueKey: props.cueKey, visit: props.visit })
      starts.current.set(attempt, request)
    }
    void request.then(value => { if (active) { setGeneration(value); setError('') } })
      .catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [attempt, props.paused, setError]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (audio.current) audio.current.volume = Math.max(0, Math.min(1, props.volume)) }, [props.volume, props.src, generation])
  useEffect(() => {
    const element = audio.current
    if (!element || generation === null || props.receipt?.generation !== generation || status !== 'requested' || props.paused || reported.current === generation) return
    if (budget.current.generation !== generation) budget.current = { generation, remaining: Math.min(86_400_000, Math.max(10_000, props.durationMs + 10_000)) }
    let active = true, sent = false
    const started = performance.now()
    const report = (outcome: 'ended' | 'failed', reason: string) => {
      if (!active || sent) return
      sent = true; reported.current = generation; element.pause()
      void useAvgGamePlayerStore.getState().onceAudioCommand({ type: 'observe', expectedSessionId: props.sessionId,
        cueKey: props.cueKey, visit: props.visit, generation, outcome, reason,
        playedMs: Math.max(0, Math.round((Number.isFinite(element.currentTime) ? element.currentTime : 0) * 1000)) })
        .catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    }
    const ended = () => report('ended', '')
    const failed = () => report('failed', getProjectCopy().text('/source_dc8bd4b62eaabdc6f9fe9274', { p0: element.error?.code ?? 'unknown' }))
    element.addEventListener('ended', ended); element.addEventListener('error', failed)
    const timeout = window.setTimeout(() => report('failed', getProjectCopy().text('/source_be5eeddec62f05484f3092f2')), budget.current.remaining)
    void element.play().catch(cause => { if (active) report('failed', getProjectCopy().text('/source_01e6419327daa314a87f89ad', { p0: cause instanceof Error ? cause.message : String(cause) })) })
    return () => {
      active = false; window.clearTimeout(timeout); element.removeEventListener('ended', ended); element.removeEventListener('error', failed); element.pause()
      budget.current.remaining = Math.max(0, budget.current.remaining - (performance.now() - started))
    }
  }, [generation, props.receipt?.generation, status, props.src, props.paused, setError]) // eslint-disable-line react-hooks/exhaustive-deps
  const unknown = status === 'requested' && generation === null && starts.current.size === 0
  const recover = unknown || status === 'failed' || !!error
  const channelLabel = ({
    bgm: sfProjectCopy.text('/source_50561faf3f5f0fbab3d0b9da'),
    ambience: sfProjectCopy.text('/source_52e81210f24c0a3533b1754a'),
    sfx: sfProjectCopy.text('/source_5e9d80d0e3c3953a8a5bc76a'),
    voice: sfProjectCopy.text('/source_41318cd30bbc3cc22ed43940'),
  } as const)[props.channel]
  return <div className="avg-once-audio-transport" data-cue={props.cueKey} data-status={status ?? 'loading'}>
    <audio ref={audio} src={props.src} preload="auto" data-channel={props.channel} data-generation={generation ?? ''} />
    {recover && <div className="avg-voice-recovery" role="status" aria-label={sfProjectCopy.text("/source_2a8bd20f368f321db6224135", {p0: (`${(channelLabel)}`)})}><strong>{channelLabel}</strong><span>{error || (unknown ? <SfProjectMessage2 id="/source_3feb0f85e95112766ea5d66c" /> : props.receipt?.reason)}</span>
      <button type="button" disabled={props.paused} onClick={() => { audio.current?.pause(); setGeneration(null); setError(''); setAttempt(n => n + 1) }}><SfProjectMessage id="/source_10354b9b858039f78642c007" /></button>
    </div>}
  </div>
}
