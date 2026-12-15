import { VoiceErrorV1, voiceFailureCauseV1 } from '../../i18n/voice-errors'
import { LOCALE_CATALOG, type LangCode } from '../../i18n/catalog'
import {
  assertVoiceTransport, speechText, voiceEndpoint, VOICE_MAX_BYTES, VOICE_MAX_RECORDING_MS,
  type CompanionPreferences, type VoiceService,
} from './contract'

export type VoicePhase = 'idle' | 'requesting' | 'listening' | 'transcribing' | 'preparing' | 'speaking'
export interface VoiceSnapshot { phase: VoicePhase; preview: string; error: string; errorCause?: unknown; paused?: boolean }
export type VoiceOutcome = { kind: 'transcript'; text: string } | { kind: 'played' } | { kind: 'cancelled' } | { kind: 'failed' }
export type VoiceObserver = (outcome: VoiceOutcome) => void
interface RecognitionResult { isFinal: boolean; 0: { transcript: string } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean
  onstart: (() => void) | null
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void; stop(): void; abort(): void
}
type RecognitionConstructor = new () => Recognition
export function browserRecognition(): RecognitionConstructor | undefined {
  const host = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor }
  return host.SpeechRecognition ?? host.webkitSpeechRecognition
}
export function voiceError(error: unknown): string {
  const failure = voiceFailureCauseV1(error)
  return failure instanceof Error ? failure.message : new VoiceErrorV1('failed').message
}

/** One cancellable turn. No DB, model context, Agent execution or adoption capability. */
export class VoiceSession {
  // Browser synthesis has one global queue. Product views must not leave two
  // owners speaking/recording concurrently or pause another view's utterance.
  private static active: VoiceSession | undefined
  private generation = 0
  private recognition?: Recognition
  private recorder?: MediaRecorder
  private stream?: MediaStream
  private audio?: HTMLAudioElement
  private objectUrl?: string
  private utterance?: SpeechSynthesisUtterance
  private controller?: AbortController
  private timer?: ReturnType<typeof setTimeout>
  private snapshot: VoiceSnapshot = { phase: 'idle', preview: '', error: '' }
  private locale: LangCode = 'zh-CN'
  private disposed = false
  private volume = 1
  private pausedRemainingMs = 0
  private observer?: VoiceObserver
  private deadlineAt = 0
  private deadlineAction?: () => void
  private resumeContinuation?: () => void
  constructor(
    private readonly changed: (state: VoiceSnapshot) => void,
    private readonly transcript: (text: string) => void,
    private readonly boundary: 'longform' | 'character-chat' = 'longform',
  ) {
    if (boundary !== 'longform' && boundary !== 'character-chat') throw new VoiceErrorV1("boundary")
  }

  private update(patch: Partial<VoiceSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch }
    if (patch.error === '') delete this.snapshot.errorCause
    if (!this.disposed) this.changed(this.snapshot)
  }
  private current(generation: number) { return !this.disposed && generation === this.generation }
  private deadline(ms: number, action: () => void) {
    clearTimeout(this.timer)
    this.deadlineAt = Date.now() + ms
    this.deadlineAction = action
    this.timer = setTimeout(action, ms)
  }
  private activate() {
    if (VoiceSession.active && VoiceSession.active !== this) VoiceSession.active.cancel()
    VoiceSession.active = this
  }
  readState() { return { snapshot: this.snapshot, generation: this.generation } }
  canStartWithoutInterrupting() { return !this.disposed && !VoiceSession.active && this.snapshot.phase === 'idle' }
  cancelObserved(observer: VoiceObserver) {
    if (this.observer === observer) this.cancel()
  }
  setVolume(volume: number) {
    if (!Number.isFinite(volume) || volume < 0 || volume > 1) throw new VoiceErrorV1("volume")
    this.volume = volume
    if (this.audio) this.audio.volume = volume
    if (this.utterance) this.utterance.volume = volume
  }
  pause() {
    if (!this.current(this.generation) || VoiceSession.active !== this || this.snapshot.phase !== 'speaking' || this.snapshot.paused) return
    try {
      if (this.utterance) window.speechSynthesis.pause()
      else if (this.audio) this.audio.pause()
      else return
      this.pausedRemainingMs = Math.max(1, this.deadlineAt - Date.now())
      clearTimeout(this.timer)
      this.update({paused: true})
    } catch (cause) {this.fail(cause, this.generation)}
  }
  async resume(): Promise<void> {
    if (!this.current(this.generation) || VoiceSession.active !== this || !this.snapshot.paused) return
    const generation = this.generation
    try {
      if (this.utterance) window.speechSynthesis.resume()
      else if (this.audio) await this.audio.play()
      else return
      if (!this.current(generation)) return
      this.update({paused: false})
      if (this.resumeContinuation) {
        const next = this.resumeContinuation
        this.resumeContinuation = undefined
        next()
        return
      }
      if (this.deadlineAction) this.deadline(this.pausedRemainingMs, this.deadlineAction)
    } catch (cause) {this.fail(cause, generation)}
  }
  cancel() { this.settle({ kind: 'cancelled' }) }

  private settle(outcome: VoiceOutcome, error = '', errorCause?: unknown) {
    const observer = this.observer
    this.observer = undefined
    this.generation++
    clearTimeout(this.timer)
    this.deadlineAction = undefined
    this.resumeContinuation = undefined
    this.deadlineAt = this.pausedRemainingMs = 0
    if (VoiceSession.active === this) VoiceSession.active = undefined
    if (this.recognition) {
      this.recognition.onstart = this.recognition.onresult = this.recognition.onerror = this.recognition.onend = null
      this.recognition.abort()
      this.recognition = undefined
    }
    if (this.recorder) {
      this.recorder.ondataavailable = this.recorder.onstop = this.recorder.onerror = null
      if (this.recorder.state !== 'inactive') this.recorder.stop()
      this.recorder = undefined
    }
    this.stream?.getTracks().forEach((track) => track.stop())
    this.stream = undefined
    this.controller?.abort()
    this.controller = undefined
    if (this.utterance) {
      this.utterance.onstart = this.utterance.onend = this.utterance.onerror = null
      window.speechSynthesis?.cancel()
      this.utterance = undefined
    }
    if (this.audio) {
      this.audio.onended = this.audio.onerror = null
      this.audio.pause()
      this.audio.removeAttribute('src')
      this.audio.load()
      this.audio = undefined
    }
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl)
    this.objectUrl = undefined
    this.update({ phase: 'idle', preview: '', error, errorCause, paused: false })
    if (outcome.kind === 'transcript') {
      try { this.transcript(outcome.text) }
      catch (cause) {
        this.setFailure(cause)
        observer?.({ kind: 'failed' })
        return
      }
    }
    observer?.(outcome)
  }
  dispose() { this.disposed = true; this.cancel() }
  cancelActive() { if (this.snapshot.phase !== 'idle') this.cancel() }
  private setFailure(cause: unknown) {
    this.update({ error: voiceError(cause), errorCause: voiceFailureCauseV1(cause) })
  }
  private fail(error: unknown, generation: number) {
    if (!this.current(generation)) return
    this.settle({ kind: 'failed' }, voiceError(error), voiceFailureCauseV1(error))
  }
  private accept(text: string, generation: number) {
    if (!this.current(generation)) return
    const transcript = text.trim()
    if (transcript.length > 2000) this.fail(new VoiceErrorV1('transcriptLimit'), generation)
    else if (transcript) this.settle({ kind: 'transcript', text: transcript })
    else this.fail(new VoiceErrorV1('noTranscript'), generation)
  }

  async listen(config: CompanionPreferences, observerOrLocale?: VoiceObserver | LangCode, language?: LangCode): Promise<void> {
    const locale = typeof observerOrLocale === 'string' ? observerOrLocale : language ?? 'zh-CN'
    const observer = typeof observerOrLocale === 'function' ? observerOrLocale : undefined
    this.cancel()
    if (this.disposed) { observer?.({ kind: 'cancelled' }); return }
    this.observer = observer
    this.locale = locale
    this.activate()
    const generation = this.generation
    if (this.boundary === 'character-chat') assertVoiceTransport('chat.voice.input', 'src/lib/longform-voice/session.ts')
    else assertVoiceTransport('longform.voice.input', 'src/lib/longform-voice/session.ts')
    this.update({ phase: 'requesting' })
    this.deadline(30_000, () => this.fail(new VoiceErrorV1("microphoneTimeout"), generation))
    try {
      if (this.boundary === 'character-chat' && config.inputMode !== 'browser') throw new VoiceErrorV1("chatBrowserInputOnly")
      if (config.inputMode === 'browser') {
        const Constructor = browserRecognition()
        if (!Constructor) throw new VoiceErrorV1(this.boundary === 'character-chat' ? "chatRecognitionUnsupported" : "recognitionUnsupported")
        const recognition = new Constructor()
        this.recognition = recognition
        recognition.lang = LOCALE_CATALOG.find(item => item.code === locale)!.speechLocale
        recognition.continuous = false
        recognition.interimResults = true
        let finalText = ''
        recognition.onstart = () => {
          if (!this.current(generation)) return
          this.update({ phase: 'listening' })
          this.deadline(VOICE_MAX_RECORDING_MS, () => this.finish())
        }
        recognition.onresult = (event) => {
          if (!this.current(generation)) return
          const results = Array.from(event.results)
          finalText = results.filter((result) => result.isFinal).map((result) => result[0].transcript).join('')
          this.update({ preview: results.map((result) => result[0].transcript).join('') })
        }
        recognition.onerror = ({ error }) => this.fail(new VoiceErrorV1(
          error === 'not-allowed' || error === 'service-not-allowed' ? 'recognitionPermission'
            : error === 'no-speech' ? 'noSpeech'
              : error === 'network' ? this.boundary === 'character-chat' ? 'chatRecognitionNetwork' : 'recognitionNetwork'
                : 'recognitionInterrupted',
        ), generation)
        recognition.onend = () => this.accept(finalText, generation)
        recognition.start()
        return
      }
      voiceEndpoint(config.input, 'transcriptions')
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new VoiceErrorV1("recordingUnsupported")
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true,
          ...(config.inputDeviceId ? { deviceId: { exact: config.inputDeviceId } } : {}) },
      })
      if (!this.current(generation)) { stream.getTracks().forEach((track) => track.stop()); return }
      this.stream = stream
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((mime) => MediaRecorder.isTypeSupported(mime))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      this.recorder = recorder
      const chunks: Blob[] = []
      let size = 0
      recorder.ondataavailable = ({ data }) => {
        if (!this.current(generation)) return
        size += data.size
        if (size > VOICE_MAX_BYTES) { this.fail(new VoiceErrorV1("recordingSize"), generation); return }
        if (data.size) chunks.push(data)
      }
      recorder.onerror = () => this.fail(new VoiceErrorV1("recordingInterrupted"), generation)
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        if (!this.current(generation)) return
        void this.transcribe(new Blob(chunks, { type: recorder.mimeType }), config.input, generation)
      }
      recorder.start(1000)
      this.update({ phase: 'listening' })
      this.deadline(VOICE_MAX_RECORDING_MS, () => this.finish())
    } catch (error) { this.fail(error, generation) }
  }

  finish() {
    if (this.snapshot.phase !== 'listening') return
    this.update({ phase: 'transcribing' })
    const generation = this.generation
    this.deadline(15_000, () => this.fail(new VoiceErrorV1("recognitionTimeout"), generation))
    this.recognition?.stop()
    if (this.recorder?.state === 'recording') this.recorder.stop()
  }
  private async request(config: VoiceService, operation: 'transcriptions' | 'speech', body: BodyInit, generation: number): Promise<Response> {
    const controller = new AbortController()
    this.controller = controller
    this.deadline(90_000, () => this.fail(new VoiceErrorV1("serviceTimeout"), generation))
    const response = await fetch(voiceEndpoint(config, operation), {
      method: 'POST', body, signal: controller.signal, credentials: 'omit', redirect: 'error',
      headers: {
        ...(config.apiKey ? { Authorization: 'Bearer ' + config.apiKey } : {}),
        ...(operation === 'speech' ? { 'Content-Type': 'application/json' } : {}),
      },
    })
    if (!response.ok) throw new VoiceErrorV1([401, 403].includes(response.status) ? 'httpPermission' : response.status === 429 ? 'httpQuota' : 'httpService', { status: String(response.status) })
    return response
  }
  private async transcribe(blob: Blob, config: VoiceService, generation: number) {
    try {
      if (!blob.size) throw new VoiceErrorV1("noRecording")
      this.update({ phase: 'transcribing' })
      const form = new FormData()
      const ext = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm'
      form.set('file', blob, 'recording.' + ext)
      form.set('model', config.model.trim())
      form.set('language', this.locale.split('-')[0])
      form.set('response_format', 'json')
      const response = await this.request(config, 'transcriptions', form, generation)
      const encoded = await this.readResponse(response, 64 * 1024)
      let result: unknown
      try { result = JSON.parse(await encoded.text()) } catch { throw new VoiceErrorV1("invalidTranscript") }
      if (!result || typeof result !== 'object' || !('text' in result) || typeof result.text !== 'string') throw new VoiceErrorV1("invalidTranscript")
      this.accept(result.text, generation)
    } catch (error) { this.fail(error, generation) }
  }

  private async readResponse(response: Response, limit: number): Promise<Blob> {
    if (Number(response.headers.get('content-length')) > limit) throw new VoiceErrorV1("responseSize")
    const reader = response.body?.getReader()
    if (!reader) throw new VoiceErrorV1("emptyResponse")
    const chunks: ArrayBuffer[] = []
    let size = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > limit) { await reader.cancel(); throw new VoiceErrorV1("responseSize") }
        chunks.push(new Uint8Array(value).buffer)
      }
    } finally { reader.releaseLock() }
    return new Blob(chunks, { type: response.headers.get('content-type') || '' })
  }

  async speak(text: string, config: CompanionPreferences, observerOrLocale?: VoiceObserver | LangCode, language?: LangCode): Promise<void> {
    const locale = typeof observerOrLocale === 'string' ? observerOrLocale : language ?? 'zh-CN'
    const observer = typeof observerOrLocale === 'function' ? observerOrLocale : undefined
    this.cancel()
    if (this.disposed) { observer?.({ kind: 'cancelled' }); return }
    this.observer = observer
    this.activate()
    const generation = this.generation
    if (this.boundary === 'character-chat') assertVoiceTransport('chat.voice.output', 'src/lib/longform-voice/session.ts')
    else assertVoiceTransport('longform.voice.output', 'src/lib/longform-voice/session.ts')
    const input = speechText(text)
    if (!input) { this.fail(new VoiceErrorV1('noReadableText'), generation); return }
    this.update({ phase: 'preparing' })
    try {
      if (this.boundary === 'character-chat' && config.outputMode !== 'browser') throw new VoiceErrorV1("chatBrowserOutputOnly")
      if (config.outputMode === 'browser') {
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) throw new VoiceErrorV1(this.boundary === 'character-chat' ? "chatSpeechUnsupported" : "speechUnsupported")
        const chunks = input.match(/[^。！？\n]{1,150}[。！？\n]?/g) ?? [input]
        const voice = window.speechSynthesis.getVoices().find((item) => item.voiceURI === config.browserVoice)
        if (this.boundary === 'character-chat' && config.browserVoice && !voice) throw new VoiceErrorV1("voiceMissing")
        const next = (index: number) => {
          if (!this.current(generation)) return
          if (this.snapshot.paused) {this.resumeContinuation = () => next(index); return}
          if (index >= chunks.length) { this.settle({ kind: 'played' }); return }
          const utterance = new SpeechSynthesisUtterance(chunks[index])
          this.utterance = utterance
          utterance.lang = LOCALE_CATALOG.find(item => item.code === locale)!.speechLocale
          utterance.volume = this.volume
          if (voice) utterance.voice = voice
          utterance.onstart = () => { if (this.current(generation)) this.update({ phase: 'speaking' }) }
          utterance.onend = () => next(index + 1)
          utterance.onerror = () => this.fail(new VoiceErrorV1("speechInterrupted"), generation)
          this.deadline(60_000, () => this.fail(new VoiceErrorV1("speechTimeout"), generation))
          window.speechSynthesis.speak(utterance)
        }
        next(0)
        return
      }
      const response = await this.request(config.output, 'speech', JSON.stringify({
        input, model: config.output.model.trim(), voice: config.output.voice.trim(), response_format: 'mp3',
      }), generation)
      const blob = await this.readResponse(response, VOICE_MAX_BYTES)
      if (!this.current(generation)) return
      if (!blob.size || blob.size > VOICE_MAX_BYTES || !/^(audio\/|application\/octet-stream)/i.test(blob.type)) throw new VoiceErrorV1("invalidAudio")
      this.objectUrl = URL.createObjectURL(blob)
      const audio = new Audio(this.objectUrl)
      this.audio = audio
      audio.volume = this.volume
      if (config.outputDeviceId) {
        const sink = audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }
        if (!sink.setSinkId) throw new VoiceErrorV1("outputDeviceUnsupported")
        await sink.setSinkId(config.outputDeviceId)
      }
      if (!this.current(generation)) return
      audio.onended = () => { if (this.current(generation)) this.settle({ kind: 'played' }) }
      audio.onerror = () => this.fail(new VoiceErrorV1("playbackFormat"), generation)
      await audio.play()
      if (!this.current(generation)) return
      this.update({ phase: 'speaking' })
      this.deadline(10 * 60_000, () => this.cancel())
    } catch (error) { this.fail(error, generation) }
  }
}
