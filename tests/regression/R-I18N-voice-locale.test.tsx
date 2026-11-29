import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { VoiceSession, type VoiceSnapshot } from '../../src/lib/longform-voice/session'
import { DEFAULT_COMPANION } from '../../src/lib/longform-voice/contract'
import { VoiceErrorV1, displayVoiceError, voiceFailureTextV1 } from '../../src/i18n/voice-errors'
import { authorSaveOriginalDiagnostic } from '../../src/i18n/author-save'
import { changeLanguage, setLang } from '../../src/i18n'
import { LOCALE_CATALOG, SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { useCompanionVoice } from '../../src/components/agent/useCompanionVoice'
import { useCompanionStore } from '../../src/stores/companion'
import MasterFailure from '../../src/components/agent/MasterFailure'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
class Recognition {
  static last: Recognition
  lang = ''; continuous = false; interimResults = false
  onstart: (() => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onresult: ((event: { results: { isFinal: boolean; 0: { transcript: string } }[] }) => void) | null = null
  abort = vi.fn(); start() { this.onstart?.() }; stop() { this.onend?.() }
  constructor() { Recognition.last = this }
}
class Recorder {
  static last: Recorder; static isTypeSupported = () => true
  state = 'inactive'; mimeType = 'audio/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null; onerror: (() => void) | null = null
  constructor() { Recorder.last = this }
  start() { this.state = 'recording' }
  stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['fixture-audio'], { type: this.mimeType }) }); this.onstop?.() }
}
class Utterance {
  lang = ''; volume = 1
  onstart: (() => void) | null = null; onend: (() => void) | null = null; onerror: (() => void) | null = null
  constructor(public text: string) {}
}
const fetcher = vi.fn(), transcript = vi.fn(), stopTrack = vi.fn()
const synthesis = { speak: vi.fn((utterance: Utterance) => utterance.onstart?.()), cancel: vi.fn(), pause: vi.fn(), resume: vi.fn(), getVoices: () => [] }
const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop: stopTrack }] }))
let session: VoiceSession, state: VoiceSnapshot, root: ReturnType<typeof createRoot> | undefined, host: HTMLDivElement | undefined
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  useCompanionStore.setState({ preferences: structuredClone(DEFAULT_COMPANION), storageError: '' })
  vi.stubGlobal('SpeechRecognition', Recognition); vi.stubGlobal('SpeechSynthesisUtterance', Utterance); vi.stubGlobal('speechSynthesis', synthesis)
  vi.stubGlobal('MediaRecorder', Recorder); vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
  vi.stubGlobal('Audio', class { constructor() { throw Error('REAL_AUDIO_PLAYBACK_FORBIDDEN') } })
  vi.stubGlobal('fetch', fetcher); fetcher.mockRejectedValue(Error('UNEXPECTED_NETWORK'))
  state = { phase: 'idle', preview: '', error: '' }; session = new VoiceSession(next => { state = next }, transcript)
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount()); root = undefined; host?.remove(); host = undefined
  session.dispose(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
it.each(LOCALE_CATALOG)('$code captures browser recognition and synthesis locales, retains author speech, and never starts devices or a network request', async locale => {
  await session.listen(structuredClone(DEFAULT_COMPANION), locale.code)
  expect(Recognition.last.lang).toBe(locale.speechLocale)
  Recognition.last.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'Author 原文 {value}' } }] }); session.finish()
  expect(transcript).toHaveBeenCalledExactlyOnceWith('Author 原文 {value}')
  await session.speak('Original text.', structuredClone(DEFAULT_COMPANION), locale.code)
  expect(synthesis.speak.mock.calls[0][0].lang).toBe(locale.speechLocale)
  expect(synthesis.speak.mock.calls[0][0].text).toBe('Original text.')
  expect(getUserMedia).not.toHaveBeenCalled(); expect(fetcher).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s sends only the captured STT language and preserves finite HTTP failure identity without automatic retries', async locale => {
  const config = structuredClone(DEFAULT_COMPANION); config.inputMode = 'service'
  config.input = { baseUrl: 'https://fixture.invalid/v1', model: 'isolated-asr', voice: '', apiKey: '' }
  fetcher.mockResolvedValue(new Response('', { status: 429 }))
  await session.listen(config, locale); session.finish()
  await vi.waitFor(() => expect(state.errorCause).toBeInstanceOf(VoiceErrorV1))
  expect(state.errorCause).toMatchObject({ kind: 'httpQuota' }); expect(state.error).toContain('HTTP 429')
  const form = fetcher.mock.calls[0][1].body as FormData
  expect(form.get('language')).toBe(locale.split('-')[0]); expect(form.get('model')).toBe('isolated-asr')
  expect(fetcher).toHaveBeenCalledTimes(1); expect(getUserMedia).toHaveBeenCalledTimes(1)
  expect(voiceFailureTextV1(locale, state.errorCause)).toBe(displayVoiceError(locale, 'httpQuota', { status: '429' }))
  expect(authorSaveOriginalDiagnostic(state.errorCause)).toBeUndefined()
  session.cancel(); expect(state.error).toBe(''); expect(state).not.toHaveProperty('errorCause')
})
it.each(SUPPORTED_LOCALES)('%s keeps an idle error identity when switching language and cancels an active old-language operation without resending', async locale => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  let voice: ReturnType<typeof useCompanionVoice> | undefined
  function Harness() {
    voice = useCompanionVoice('same-owner', false, false, undefined, transcript)
    return voice.state.error ? <MasterFailure cause={voice.state.errorCause ?? voice.state.error} /> : null
  }
  await act(async () => { await changeLanguage(locale); root!.render(<Harness />) })
  await act(async () => voice!.listen())
  const first = Recognition.last
  await act(async () => first.onerror?.({ error: 'not-allowed' }))
  const cause = voice!.state.errorCause
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await act(async () => { await changeLanguage(next) })
  expect(voice!.state.errorCause).toBe(cause)
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayVoiceError(next, 'recognitionPermission'))
  await act(async () => voice!.listen())
  const active = Recognition.last, late = active.onend!
  await act(async () => { await changeLanguage(locale) })
  expect(active.abort).toHaveBeenCalledTimes(1); expect(voice!.state.phase).toBe('idle')
  await act(async () => late())
  expect(transcript).not.toHaveBeenCalled(); expect(fetcher).not.toHaveBeenCalled(); expect(synthesis.speak).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s classifies browser error identity and preserves external diagnostics without guessing from text', locale => {
  const diagnostic = new TypeError('Exact external 原始诊断 {value}')
  expect(voiceFailureTextV1(locale, diagnostic)).toBe(displayVoiceError(locale, 'connection'))
  expect(voiceFailureTextV1(locale, new Error(new VoiceErrorV1('connection').message))).toBe(displayVoiceError(locale, 'failed'))
  const cause = new VoiceErrorV1('connection', {}, diagnostic)
  expect(authorSaveOriginalDiagnostic(cause)).toBe(diagnostic.message)
  expect(cause.name).toBe('Error'); expect(Object.keys(cause)).toEqual([]); expect(JSON.stringify(cause)).toBe('{}')
})
