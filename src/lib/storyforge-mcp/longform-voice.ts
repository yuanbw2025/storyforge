import { flushSync } from 'react-dom'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useCompanionStore } from '../../stores/companion'
import { MASTER_AUTHOR_CONVERSATION_PURPOSE, readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import { masterConversationPendingCandidatesV1 } from '../agent/master-conversation-workflow'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { speechText } from '../longform-voice/contract'
import { findMountedLongformVoice, isLongformVoiceReply, type LongformVoiceTarget } from '../longform-voice/mounted-voice'
import type { VoiceObserver, VoiceOutcome, VoiceSession } from '../longform-voice/session'
import { parseAgentEventPayload } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { checkMcpLongformGroup } from './longform-draft'

type VoiceRead = McpToolArguments['storyforge_longform_voice_status']
type VoiceChange = McpToolArguments['storyforge_longform_voice_change']
type VoiceTranscriptRead = McpToolArguments['storyforge_longform_voice_transcript_read']
const instances = new WeakMap<object, string>()
const changed = () => new McpActionError('conflict', 'Review the current voice session, source and settings in the authorized longform panel again.')

function instanceId(value: object) {
  let id = instances.get(value)
  if (!id) {
    id = crypto.randomUUID()
    instances.set(value, id)
  }
  return id
}

async function readTarget(owner: WorkspaceOwnershipResolution, worldGroupId: number | null): Promise<LongformVoiceTarget> {
  await checkMcpLongformGroup(owner, worldGroupId)
  const conversation = await readActiveAgentConversationV1(owner.scope, MASTER_AUTHOR_CONVERSATION_PURPOSE, worldGroupId)
  if (conversation?.id == null) throw mcpUnavailable()
  return { scope: owner.scope, worldGroupId, conversationId: conversation.id }
}

function captureVoice(auth: McpAuthorization, target: LongformVoiceTarget) {
  assertMcpAuthorization(auth)
  const panel = findMountedLongformVoice(target)
  const session = panel?.session()
  if (!panel || !session) throw mcpUnavailable()
  const { snapshot, generation } = session.readState()
  const { phase } = snapshot
  const preferences = useCompanionStore.getState().preferences
  const ready = session.canStartWithoutInterrupting()
  const state = {
    phase, canListen: ready && panel.canDictate(), canSpeak: ready && panel.canPlay(),
    canFinish: phase === 'listening' && panel.canDictate(), canStop: phase !== 'idle',
    settingsOpen: panel.settingsOpen(),
    hasError: Boolean(snapshot.error), inputMode: preferences.inputMode, outputMode: preferences.outputMode,
    conversationId: target.conversationId, worldGroupId: target.worldGroupId,
  }
  const revision = hashCanonicalValueInTransactionV1({ session: instanceId(session), config: instanceId(preferences), generation, state })
  return { panel, session, preferences, status: { ...state, revision }, target }
}

type VoiceCapture = ReturnType<typeof captureVoice>

async function readSavedSpeech(target: LongformVoiceTarget, eventId: number) {
  const events = await readAgentEvents(target.conversationId, target.scope)
  const event = events.find(row => row.id === eventId)
  if (!event) throw mcpUnavailable()
  if (isLongformVoiceReply(event)) return { kind: 'reply' as const, event }
  const candidate = parseAgentEventPayload<{ agentId?: string; runId?: number; runStepId?: string; candidateHash?: string }>(event, {})
  if (event.kind === 'candidate' && candidate.agentId === 'prose' && event.durableRunId != null
    && event.durableRunId === candidate.runId && typeof candidate.runStepId === 'string' && typeof candidate.candidateHash === 'string'
    && masterConversationPendingCandidatesV1(events).some(candidate => candidate.id === eventId)) {
    return { kind: 'prose-candidate' as const, event }
  }
  throw mcpUnavailable()
}

function checkSpeech(panel: VoiceCapture['panel'], source: Awaited<ReturnType<typeof readSavedSpeech>>) {
  const { event, kind } = source
  const visible = panel.source(event.id!)
  if (!visible || visible.kind !== kind || visible.event.sequence !== event.sequence || visible.event.content !== event.content) throw changed()
  const text = speechText(event.content)
  if (!text) throw mcpUnavailable()
  const sourceHash = hashCanonicalValueInTransactionV1({ eventId: event.id, sequence: event.sequence, kind, content: event.content })
  return { text, original: event.content, ref: { kind, eventId: event.id!, sequence: event.sequence, sourceHash, characters: text.length } }
}

export async function readMcpLongformVoice(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: VoiceRead) {
  const target = await readTarget(owner, input.worldGroupId ?? null)
  const event = input.eventId === undefined ? undefined : await readSavedSpeech(target, input.eventId)
  const { panel, status } = captureVoice(auth, target)
  return { ...status, ...(event && { source: checkSpeech(panel, event).ref }) }
}

export async function prepareMcpLongformVoice(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: VoiceChange) {
  const { action } = input
  const target = await readTarget(owner, input.worldGroupId ?? null)
  const event = action.kind === 'speak' ? await readSavedSpeech(target, action.eventId) : undefined
  const current = captureVoice(auth, target)
  const { status } = current
  if (status.revision !== input.expectedRevision) throw changed()
  const available = { listen: status.canListen, finish: status.canFinish, stop: status.canStop, speak: status.canSpeak,
    'open-settings': !status.settingsOpen, 'close-settings': status.settingsOpen }
  if (!available[action.kind]) throw changed()
  if (action.kind !== 'speak' || !event) return { ...current, speech: undefined }
  const speech = checkSpeech(current.panel, event)
  if (action.sourceHash !== speech.ref.sourceHash) throw changed()
  return { ...current, speech }
}

export function controlMcpLongformVoice(auth: McpAuthorization,
  prepared: Awaited<ReturnType<typeof prepareMcpLongformVoice>>,
  action: Exclude<VoiceChange['action']['kind'], 'listen' | 'speak'>) {
  assertMcpAuthorization(auth)
  if (action === 'finish') prepared.session.finish()
  else if (action === 'stop') prepared.session.cancel()
  else flushSync(() => prepared.panel.showSettings(action === 'open-settings'))
  return captureVoice(auth, prepared.target).status
}

export interface McpVoiceTranscript {
  operationId: string
  session: VoiceSession
  blob: Blob
  sha256: string
  characters: number
}

export async function readMcpVoiceTranscript(auth: McpAuthorization, owner: WorkspaceOwnershipResolution,
  input: VoiceTranscriptRead, lastTranscript: McpVoiceTranscript | undefined) {
  if (!lastTranscript || input.operationId !== lastTranscript.operationId) throw mcpUnavailable()
  if (lastTranscript.sha256 !== input.transcriptHash) throw changed()
  const target = await readTarget(owner, input.worldGroupId ?? null)
  if (captureVoice(auth, target).session !== lastTranscript.session) throw mcpUnavailable()
  return { ...lastTranscript, filename: `storyforge-dictation-${input.operationId.slice(3)}.txt`, conversationId: target.conversationId }
}

export function startMcpLongformVoice(auth: McpAuthorization,
  prepared: Awaited<ReturnType<typeof prepareMcpLongformVoice>>, action: 'listen' | 'speak') {
  const { session, preferences, speech, target } = prepared
  const live = captureVoice(auth, target)
  if (live.status.revision !== prepared.status.revision) throw changed()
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
  const begin = action === 'listen' ? session.listen(preferences, settle) : session.speak(speech!.original, preferences, settle)
  void begin.catch(() => { settle({ kind: 'failed' }); stop() })
  const identity = { conversationId: target.conversationId, worldGroupId: target.worldGroupId }
  return { stop, done, session, identity, read: () => {
    const { phase, error } = session.readState().snapshot
    return { ...identity, phase, hasError: Boolean(error) }
  } }
}

export async function makeMcpVoiceTranscript(operationId: string, session: VoiceSession, text: string, signal: AbortSignal): Promise<McpVoiceTranscript> {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  return { operationId, session, blob, characters: text.length, sha256: await hashMcpFile(blob, signal) }
}
