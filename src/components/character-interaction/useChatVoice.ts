import { ProjectCopyText } from '../../i18n/project-copy-value'
import {useCallback, useEffect, useRef, useState} from 'react'
import {VoiceSession, type VoiceObserver, type VoiceSnapshot} from '../../lib/longform-voice/session'
import {DEFAULT_COMPANION, VOICE_MAX_TEXT} from '../../lib/longform-voice/contract'
import {CHAT_VOICE_PREFERENCES_CHANGED, CHAT_VOICE_PREFERENCES_KEY, chatRoleVoiceV1, readChatVoicePreferencesV1, saveChatVoicePreferenceV1} from '../../lib/character-interaction/voice-preferences'
import {isChatVoiceMessage, type ChatVoiceController, type ChatVoiceMessage} from '../../lib/character-interaction/mounted-voice'
import {getLang, useTranslation} from '../../i18n'
import {voiceFailureTextV1} from '../../i18n/voice-errors'

type VoiceOwner = {key: string; session: VoiceSession; speakingId: string | null; speakingText: string | null}
type PendingTranscript = {owner: VoiceOwner; text: string}
const idle = (): VoiceSnapshot => ({phase: 'idle', preview: '', error: '', paused: false})

/** A presentation-only controller. It can read an existing visible message or
 * offer a transcript for confirmation; it has no story/DB/adoption capability. */
export function useChatVoice(input: {
  ownerKey: string; voiceScopeKey: string; enabled: boolean; busy: boolean; playerKey: string
  messages: readonly ChatVoiceMessage[]; onConfirmTranscript(text: string): boolean
}) {
  const {lang} = useTranslation()
  const current = useRef(input); current.current = input
  const owner = useRef<VoiceOwner | null>(null)
  const [loaded, setLoaded] = useState<{key: string; state: VoiceSnapshot; speakingId: string | null}>({key: '', state: idle(), speakingId: null})
  const [pending, setPending] = useState<PendingTranscript | null>(null)
  const pendingRef = useRef<PendingTranscript | null>(null)
  const updatePending = useCallback((value: PendingTranscript | null) => {
    pendingRef.current = value
    setPending(value)
  }, [])
  const [localError, setLocalError] = useState<{key: string; text: ProjectCopyText} | null>(null)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [device, setDevice] = useState(readChatVoicePreferencesV1)
  const volume = device.preferences.volume
  const identity = JSON.stringify({owner: input.ownerKey, enabled: input.enabled})
  useEffect(() => {
    if (!input.enabled || !input.ownerKey) return
    const entry: VoiceOwner = {key: identity, session: null as unknown as VoiceSession, speakingId: null, speakingText: null}
    entry.session = new VoiceSession(state => {
      if (owner.current === entry) setLoaded({key: identity, state, speakingId: state.phase === 'idle' ? null : entry.speakingId})
    }, text => {
      if (owner.current === entry && current.current.ownerKey === input.ownerKey && current.current.enabled && !current.current.busy) {
        updatePending({owner: entry, text})
      }
    }, 'character-chat')
    owner.current = entry
    entry.session.cancel()
    const hidden = () => {if (document.hidden) {entry.session.cancel(); updatePending(null)}}
    document.addEventListener('visibilitychange', hidden)
    return () => {
      entry.session.dispose()
      if (owner.current === entry) owner.current = null
      if (pendingRef.current?.owner === entry) updatePending(null)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [identity, updatePending]) // eslint-disable-line react-hooks/exhaustive-deps -- immutable owner key includes save, source and conversation audience
  useEffect(() => {owner.current?.session.cancelActive()}, [lang])
  useEffect(() => {
    const sync = () => setVoices(window.speechSynthesis?.getVoices() ?? [])
    sync(); window.speechSynthesis?.addEventListener('voiceschanged', sync)
    return () => window.speechSynthesis?.removeEventListener('voiceschanged', sync)
  }, [])
  useEffect(() => {
    const refresh = () => {
      owner.current?.session.cancel()
      setDevice(readChatVoicePreferencesV1())
    }
    const sync = (event: StorageEvent) => {
      if (event.key === CHAT_VOICE_PREFERENCES_KEY || event.key === null) refresh()
    }
    window.addEventListener('storage', sync)
    window.addEventListener(CHAT_VOICE_PREFERENCES_CHANGED, refresh)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CHAT_VOICE_PREFERENCES_CHANGED, refresh)
    }
  }, [])
  useEffect(() => {if (input.busy) {owner.current?.session.cancel(); updatePending(null)}}, [input.busy, updatePending])
  useEffect(() => {
    const entry = owner.current
    if (entry?.speakingId && !input.messages.some(item => item.messageId === entry.speakingId && item.text === entry.speakingText
      && isChatVoiceMessage(item, input.playerKey))) entry.session.cancel()
  }, [input.messages, input.playerKey])
  useEffect(() => {owner.current?.session.setVolume(volume)}, [volume, identity])
  const state = loaded.key === identity ? loaded.state : idle()
  const transcript = pending?.owner.key === identity && pending.owner === owner.current ? pending.text : ''
  const error = localError?.key === identity ? localError.text.formatNative(lang) : state.error ? voiceFailureTextV1(lang, state.errorCause ?? state.error) : ''
  function ready() {return input.enabled && !input.busy && owner.current?.key === identity ? owner.current : null}
  function clearError() {setLocalError(null)}
  function stop() {owner.current?.session.cancel(); updatePending(null); clearError()}
  function source(messageId: string) {
    const {messages, playerKey} = current.current
    return messages.find(item => item.messageId === messageId && isChatVoiceMessage(item, playerKey))
  }
  function speak(messageId: string, observer?: VoiceObserver) {
    const entry = ready(); if (!entry) return
    const message = source(messageId)
    if (!message) {entry.session.cancel(); setLocalError({key: identity, text: new ProjectCopyText('/source_e63c691e56fa5c176d28310e', '这条消息已不可朗读，请选择当前可见的角色消息。')}); return}
    if (message.text.length > VOICE_MAX_TEXT) {entry.session.cancel(); setLocalError({key: identity, text: new ProjectCopyText('/source_44d0977848c78bcbad7e4197', `这条消息超过单次朗读的 ${VOICE_MAX_TEXT} 字上限，请继续阅读完整文字。`, { p0: VOICE_MAX_TEXT })}); return}
    const selectedVoice = chatRoleVoiceV1(device.preferences, input.voiceScopeKey, message.speakerKey)
    if (selectedVoice && !voices.some(voice => voice.voiceURI === selectedVoice)) {entry.session.cancel(); setLocalError({key: identity, text: new ProjectCopyText('/source_737fd3a02dc7f146b3c2ede6', '此设备已找不到所选音色，请重新选择。')}); return}
    clearError(); entry.speakingId = messageId; entry.speakingText = message.text
    return entry.session.speak(message.text, {...DEFAULT_COMPANION, browserVoice: selectedVoice}, observer, getLang())
  }
  function listen(observer?: VoiceObserver) {
    const entry = ready(); if (!entry || pendingRef.current?.owner === entry) return
    clearError(); entry.speakingId = null
    return entry.session.listen({...DEFAULT_COMPANION}, observer, getLang())
  }
  function discard(text: string) {
    const candidate = pendingRef.current
    if (!candidate || candidate.owner !== owner.current || candidate.owner.key !== identity || candidate.text !== text) return false
    updatePending(null)
    clearError()
    return true
  }
  function confirmTranscript() {
    if (!ready() || !transcript) return
    if (current.current.onConfirmTranscript(transcript)) discard(transcript)
    else setLocalError({key: identity, text: new ProjectCopyText('/source_56078710d41f6a02a7d4b2ee', '输入框暂时无法接收这段文字；请检查草稿状态或缩短输入后再确认。')})
  }
  const native: ChatVoiceController = {
    capture() {
      const entry = owner.current
      if (!entry || entry.key !== identity) return
      const state = entry.session.readState()
      const stored = pendingRef.current
      return { session: entry.session, ...state, speakingId: state.snapshot.phase === 'idle' ? null : entry.speakingId,
        transcript: stored?.owner === entry ? stored.text : '', available: !!ready(), preferences: device.preferences }
    },
    source, speak, listen, discard, stop,
    finish: () => ready()?.session.finish(), pause: () => ready()?.session.pause(), resume: () => ready()?.session.resume(),
  }
  return {state, transcript, error, preferencesError: device.errorCopy?.formatNative(lang) ?? device.error, voices, volume, speakingId: loaded.key === identity ? loaded.speakingId : null,
    available: !!ready(), speak: (messageId: string) => {void speak(messageId)}, listen: () => {void listen()}, confirmTranscript, stop,
    finish: native.finish, pause: native.pause, resume: () => {void native.resume()}, native,
    setVolume: (value: number) => {if (Number.isFinite(value) && value >= 0 && value <= 1) setDevice(saveChatVoicePreferenceV1(device, {volume: value}))},
    voiceFor: (key: string) => chatRoleVoiceV1(device.preferences, input.voiceScopeKey, key),
    setVoice: (key: string, uri: string) => {if (ready() && (uri === '' || voices.some(voice => voice.voiceURI === uri))) {
      owner.current?.session.cancel(); setDevice(saveChatVoicePreferenceV1(device, {sourceHash: input.voiceScopeKey, participantKey: key, voiceURI: uri}))
    }},
  }
}
