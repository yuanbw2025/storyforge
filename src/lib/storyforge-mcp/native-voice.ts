import type { VoiceObserver, VoiceOutcome, VoiceSession } from '../longform-voice/session'
import { assertMcpAuthorization, McpActionError, type McpAuthorization } from './authorization'

const instances = new WeakMap<object, string>()

export function nativeVoiceInstanceId(value: object) {
  let id = instances.get(value)
  if (!id) {
    id = crypto.randomUUID()
    instances.set(value, id)
  }
  return id
}

export function observeMcpVoice<T extends Record<string, unknown>>(auth: McpAuthorization, session: VoiceSession, identity: T,
  start: (observer: VoiceObserver) => Promise<void> | undefined) {
  assertMcpAuthorization(auth)
  if (!session.canStartWithoutInterrupting()) {
    throw new McpActionError('conflict', 'Another voice command is active in this StoryForge window.')
  }
  if (navigator.userActivation && !navigator.userActivation.isActive) {
    throw new McpActionError('conflict', 'Confirm in the StoryForge window again while it can access the device voice controls.')
  }
  let settle!: VoiceObserver
  const settled = new Promise<VoiceOutcome>(resolve => { settle = resolve })
  const stop = () => session.cancelObserved(settle)
  const expiry = setTimeout(stop, Math.max(0, auth.expiresAt - Date.now()))
  auth.signal.addEventListener('abort', stop, { once: true })
  const done = settled.finally(() => {
    clearTimeout(expiry)
    auth.signal.removeEventListener('abort', stop)
  })
  const fail = () => { settle({ kind: 'failed' }); stop() }
  try {
    const beginning = start(settle)
    if (beginning) void beginning.catch(fail)
    else fail()
  } catch { fail() }
  return { stop, done, session, identity, read: () => {
    const { phase, paused, error } = session.readState().snapshot
    return { ...identity, phase, paused: Boolean(paused), hasError: Boolean(error) }
  } }
}
