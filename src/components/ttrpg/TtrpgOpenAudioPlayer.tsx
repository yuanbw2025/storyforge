import { getLang } from '../../i18n'
import { presentTtrpgAudioFallbackV1 } from '../../lib/ttrpg/open-audio-contract'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TtrpgOpenAudioDeskV1 } from '../../lib/ttrpg/open-audio-service'
import { startTtrpgAudioFadeInV1, ttrpgVoiceCaptionNavigationV1, ttrpgVoiceCaptionMarksV1 } from '../../lib/ttrpg/open-audio-playback'
import type { TtrpgLocalAudioHandleV1 } from '../../lib/ttrpg/open-audio-transition-playback'
import { ttrpgOpenVoiceReadingPositionV1 } from '../../lib/ttrpg/open-voice-timeline-contract'
import { applyTtrpgNarrationRateV1, useTtrpgNarrationRateV1 } from '../../lib/ttrpg/narration-listening-preferences'

export type TtrpgLocalAudioStopV1 = TtrpgLocalAudioHandleV1
type Track = TtrpgOpenAudioDeskV1['tracks'][number]


/** File playback and its exact caption, including text while muted/unavailable. */
export default function TtrpgOpenAudioPlayer(props: {
  track: Track; url?: string; failed: boolean; resumeSeconds: number
  register: (key: string, stop: TtrpgLocalAudioStopV1 | null) => void
  remember: (key: string, seconds: number) => void; onFailure: () => void; onVolumeTakeover?: () => void
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const labels = { music: sfDisplayCopy.text("/source_3c3638bb300c2032fec39135"), ambience: sfDisplayCopy.text("/source_ddb3bf0b2a687927e8d86858"), sfx: sfDisplayCopy.text("/source_5e9d80d0e3c3953a8a5bc76a"), voice: sfDisplayCopy.text("/source_41318cd30bbc3cc22ed43940") }

  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { track, url, register, remember } = props, element = useRef<HTMLAudioElement | null>(null)
  const narrationRate = useTtrpgNarrationRateV1()
  useLayoutEffect(() => {
    if (element.current && track.channel === 'voice') applyTtrpgNarrationRateV1(element.current, narrationRate)
  }, [narrationRate, track.channel, url, props.failed])
  const [caption, setCaption] = useState({ active: -1, previous: -1, next: -1 }), [resumed, setResumed] = useState(false)
  const frame = useRef(0), stopFade = useRef<() => void>(() => undefined), latest = useRef(props)
  const nextFade = useRef<number | null>(null), followEpoch = useRef(0)
  const captionBox = useRef<HTMLParagraphElement | null>(null), captionMark = useRef<HTMLElement | null>(null)
  latest.current = props
  const marks = useMemo(() => ttrpgVoiceCaptionMarksV1(track.fallbackText, track.voiceMarks), [track.fallbackText, track.voiceMarks])
  const currentMarks = useRef(marks); currentMarks.current = marks
  const generated = track.generatedTimeline, currentGenerated = useRef(generated); currentGenerated.current = generated
  const sample = (node: HTMLAudioElement) => {
    const next = currentGenerated.current ? ttrpgOpenVoiceReadingPositionV1(currentGenerated.current.clock,node.currentTime)
      : ttrpgVoiceCaptionNavigationV1(currentMarks.current, node.currentTime)
    setCaption(old => old.active === next.active && old.previous === next.previous && old.next === next.next ? old : next)
  }
  const cancelFrame = useCallback(() => { cancelAnimationFrame(frame.current); frame.current = 0 }, [])
  useLayoutEffect(() => {
    const node = element.current
    if (!node || !url) return
    let transferred = false
    if (node.getAttribute('src') !== url) node.src = url
    const silence = () => {
      if (node.getAttribute('src')) remember(track.clipKey, node.ended ? 0 : node.currentTime)
      followEpoch.current++; nextFade.current = null
      node.pause(); cancelAnimationFrame(frame.current); frame.current = 0; stopFade.current()
      node.removeAttribute('src'); node.load()
    }
    const isPlaying = () => !node.paused && !node.ended && node.getAttribute('src') === url
    const cancelFollow = () => { followEpoch.current++; nextFade.current = null; node.pause(); stopFade.current(); cancelFrame() }
    const handle: TtrpgLocalAudioStopV1 = Object.assign(silence, {
      clipKey: track.clipKey, element: node, isPlaying, cancelFollow,
      take: () => {
        if (transferred || !isPlaying() || node.muted || node.volume <= 0) return null
        transferred = true
        const volume = node.volume; stopFade.current(); stopFade.current = () => undefined; node.volume = volume; cancelFrame()
        return { element: node, dispose: silence }
      },
      follow: async (fadeMs: number, volume: number) => {
        if (transferred || node.getAttribute('src') !== url || node.muted || !node.paused || node.volume !== 1) throw new SfProjectCopyError("/source_c787160d13215300f271339a", 'local audio follow is no longer available')
        const epoch = ++followEpoch.current
        nextFade.current = fadeMs; node.volume = volume
        try { await node.play() } catch (error) { nextFade.current = null; throw error }
        if (followEpoch.current !== epoch || !isPlaying()) throw new SfProjectCopyError("/source_1f87d5ca7c5636b6ac1af296", 'local audio follow was cancelled')
      },
    })
    register(track.clipKey, handle)
    return () => { if (!transferred) silence(); register(track.clipKey, null) }
  }, [track.clipKey, url, props.failed, register, remember, cancelFrame])
  useLayoutEffect(() => {
    const box = captionBox.current, current = captionMark.current
    if (!url || props.failed || !box?.clientHeight || !current) return
    const area = box.getBoundingClientRect(), range = current.getBoundingClientRect()
    // Keep scrolling inside the caption; a whole-span mark makes no claim
    // about the location of an individual word inside that span.
    if (range.height > box.clientHeight) return
    if (range.top < area.top) box.scrollTop += range.top - area.top
    else if (range.bottom > area.bottom) box.scrollTop += range.bottom - area.bottom
  }, [caption.active, url, props.failed])
  const mark = !generated && url && !props.failed && caption.active >= 0 ? marks[caption.active] : undefined
  const readingMark = generated && url && !props.failed && caption.active >= 0 ? generated.clock.segments[caption.active] : undefined
  const text = track.channel === 'voice' || props.failed ? presentTtrpgAudioFallbackV1(getLang(), track.channel, track.fallbackText) : sfProjectCopy.text('/source_dd1a5a4dc7179ca824f1956a')
  const seek = (index: number) => {
    const node = element.current, segment = generated?.clock.segments[index], target = marks[index]
    const seconds = segment && generated ? segment.sampleOffset/generated.clock.sampleRate : target ? target.startMs/1000 : null
    if (!node || seconds===null || !Number.isFinite(node.duration)) return
    try { node.currentTime = Math.min(seconds, node.duration); sample(node) } catch { props.onFailure() }
  }
  return <>
    <p className="sf-open-audio-caption" ref={generated?undefined:captionBox} aria-label={track.channel === 'voice' ? sfProjectCopy3.text("/source_8a3ec09cff45d88881988796") : undefined}>
      {mark ? <>{text.slice(0, mark.textOffset)}<mark ref={captionMark} data-testid="ttrpg-audio-caption-active">{text.slice(mark.textOffset, mark.textOffset + mark.textLength)}</mark>{text.slice(mark.textOffset + mark.textLength)}</> : text}
    </p>
    {generated&&<>
      <p aria-label={sfProjectCopy.text("/source_9491e9ee4cb707d7eb77840f")}>{track.fallbackText.slice(generated.clock.originalPart.textOffset,generated.clock.originalPart.textOffset+generated.clock.originalPart.textLength)}</p>
      <p className="sf-open-audio-caption" ref={captionBox} aria-label={sfProjectCopy.text("/source_522df2003e81dae61c7046c7")}>{readingMark?<>{generated.normalizedText.slice(0,readingMark.readingOffsetUtf16)}<mark ref={captionMark} data-testid="ttrpg-audio-reading-active">{generated.normalizedText.slice(readingMark.readingOffsetUtf16,readingMark.readingOffsetUtf16+readingMark.readingLengthUtf16)}</mark>{generated.normalizedText.slice(readingMark.readingOffsetUtf16+readingMark.readingLengthUtf16)}</>:generated.normalizedText}</p>
      <p><SfProjectMessage id="/source_a18159d7d7d3baf5ec4fb11c" /></p>
    </>}
    {url && !props.failed && <audio controls preload="metadata" loop={track.channel === 'music' || track.channel === 'ambience'} src={url} ref={element}
      aria-label={sfProjectCopy2.text("/source_17f3305d6cc78334ee71f0b6", {p0: (`${(labels[track.channel])}`)})} onError={event => { if (event.currentTarget === element.current) props.onFailure() }} onLoadedMetadata={event => {
        const node = event.currentTarget
        if (node !== element.current || !node.getAttribute('src')) return
        if (track.channel === 'voice' && track.durationMs !== null && (!Number.isFinite(node.duration) || node.duration <= 0 || Math.abs(node.duration * 1000 - track.durationMs) > 500)) {
          node.pause(); props.onFailure(); return
        }
        const previous = latest.current.resumeSeconds
        try {
          if (Number.isFinite(previous) && previous > 0 && previous < node.duration) { node.currentTime = previous; setResumed(true) }
          else setResumed(false)
        } catch { setResumed(false) }
        sample(node)
      }} onPlay={event => {
        const node = event.currentTarget
        if (node !== element.current || node.paused || node.ended || !node.getAttribute('src')) return
        setResumed(false)
        const fadeMs = nextFade.current ?? track.fade; nextFade.current = null
        stopFade.current(); stopFade.current = startTtrpgAudioFadeInV1(node, fadeMs, () => latest.current.onVolumeTakeover?.())
        if (track.channel !== 'voice') return
        cancelFrame()
        const tick = () => {
          if (element.current !== node || node.paused || node.ended || !node.getAttribute('src')) return
          sample(node); frame.current = requestAnimationFrame(tick)
        }
        sample(node); frame.current = requestAnimationFrame(tick)
      }} onVolumeChange={event => { if (event.currentTarget === element.current && event.currentTarget.muted) latest.current.onVolumeTakeover?.() }} onTimeUpdate={event => {
        if (event.currentTarget !== element.current) return
        remember(track.clipKey, event.currentTarget.ended ? 0 : event.currentTarget.currentTime)
        if (track.channel === 'voice') sample(event.currentTarget)
      }} onSeeked={event => { if (event.currentTarget === element.current && track.channel === 'voice') sample(event.currentTarget) }}
      onPause={event => {
        if (event.currentTarget !== element.current || !event.currentTarget.paused) return
        cancelFrame(); stopFade.current()
        if (event.currentTarget.getAttribute('src')) remember(track.clipKey, event.currentTarget.ended ? 0 : event.currentTarget.currentTime)
      }} onEnded={event => { if (event.currentTarget !== element.current || !event.currentTarget.ended) return; cancelFrame(); stopFade.current(); remember(track.clipKey, 0); sample(event.currentTarget) }} />}
    {url && !props.failed && resumed && <p><SfProjectMessage id="/source_4560840eb539098ec801c030" /></p>}
    {url && !props.failed && track.channel === 'voice' && (generated?generated.clock.segments.length:marks.length) > 1 && <div className="sf-open-audio-actions" aria-label={sfProjectCopy.text("/source_692593800966cfd97f75194f")}>
      <button disabled={caption.previous < 0} onClick={() => seek(caption.previous)}><SfProjectMessage id="/source_0e7e67438eea7d1cc23d0323" /></button>
      <button disabled={caption.active < 0} onClick={() => seek(caption.active)}><SfProjectMessage id="/source_ec8122412d086476a12223c9" /></button>
      <button disabled={caption.next < 0} onClick={() => seek(caption.next)}><SfProjectMessage id="/source_09c16686ffc7861977718865" /></button>
    </div>}
  </>
}
