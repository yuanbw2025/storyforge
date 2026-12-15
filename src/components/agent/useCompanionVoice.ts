import { useCallback, useEffect, useRef, useState } from 'react'
import { useCompanionStore } from '../../stores/companion'
import { VoiceSession, type VoiceSnapshot } from '../../lib/longform-voice/session'
import { getLang, useTranslation } from '../../i18n'

export function useCompanionVoice(
  scope: string,
  loading: boolean,
  busy: boolean,
  latestReply: { id?: number; content: string } | undefined,
  onTranscript: (text: string) => void,
) {
  const { lang } = useTranslation()
  const preferences = useCompanionStore((state) => state.preferences)
  const [state, setState] = useState<VoiceSnapshot>({ phase: 'idle', preview: '', error: '' })
  const session = useRef<VoiceSession | null>(null)
  const callback = useRef(onTranscript)
  useEffect(() => { callback.current = onTranscript }, [onTranscript])
  useEffect(() => {
    const current = new VoiceSession(setState, (text) => callback.current(text))
    session.current = current
    current.cancel()
    const onVisibility = () => { if (document.hidden) current.cancel() }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      current.dispose()
      if (session.current === current) session.current = null
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [scope])
  useEffect(() => { session.current?.cancel() }, [preferences])
  useEffect(() => { session.current?.cancelActive() }, [lang])
  // Establish a fresh baseline when opening a conversation or enabling auto-read.
  const seenReply = useRef<number | undefined>(undefined)
  const initialized = useRef(false)
  useEffect(() => { initialized.current = false }, [scope, preferences.autoRead, lang])
  useEffect(() => {
    if (loading) { initialized.current = false; return }
    if (!initialized.current) {
      seenReply.current = latestReply?.id
      initialized.current = true
      return
    }
    if (busy || !latestReply || latestReply.id === seenReply.current) return
    seenReply.current = latestReply.id
    if (preferences.autoRead && state.phase === 'idle') {
      void session.current?.speak(latestReply.content.slice(0, 400), preferences, getLang())
    }
  }, [loading, busy, latestReply, preferences, state.phase, lang])
  const listen = useCallback(() => { void session.current?.listen(preferences, getLang()) }, [preferences])
  const speak = useCallback((text: string) => { void session.current?.speak(text, preferences, getLang()) }, [preferences])
  const finish = useCallback(() => session.current?.finish(), [])
  const cancel = useCallback(() => session.current?.cancel(), [])
  const currentSession = useCallback(() => session.current, [])
  return { state, listen, speak, finish, cancel, currentSession }
}
