import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { readChatComposerDraftV1 } from '../character-interaction/composer-draft-read'
import { CHAT_COMPOSER_MAX_CHARACTERS, ChatComposerConflictError, chatComposerContentEqualV1 } from '../character-interaction/composer-draft-contract'
import { findMountedChatVoice, isChatVoiceMessage } from '../character-interaction/mounted-voice'
import { speechText, VOICE_MAX_TEXT } from '../longform-voice/contract'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { recoverMcpChatDraftSave } from './chat-draft'
import { assertSameChatSave, checkMcpChatSaveHead, readChat } from './chat-player'
import { nativeVoiceInstanceId, observeMcpVoice } from './native-voice'

type Native = Awaited<ReturnType<typeof readChat>>
type Status = McpToolArguments['storyforge_chat_player_voice_session_get']
type Control = McpToolArguments['storyforge_chat_player_voice_session_control']
type TranscriptRead = McpToolArguments['storyforge_chat_player_voice_transcript_read']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_d07f8a0c1e243f35f7adbdc6', 'Review the current chat save, voice session and draft again.'))

function transcriptRef(text: string) {
  return { characters: text.length, transcriptHash: bytesToHex(sha256(new TextEncoder().encode(text))) }
}

function captureVoice(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, native: Native) {
  assertMcpAuthorization(auth)
  const { sessionId, runtimeSourceHash, baseSequence, baseStateHash } = native.view
  const panel = findMountedChatVoice({ scope: owner.scope, sessionId, runtimeSourceHash })
  const controls = panel?.controls()
  const voice = controls?.capture()
  if (!panel || !controls || !voice) throw mcpUnavailable()
  if (panel.runtimeSequence() !== baseSequence) throw changed()
  const draft = panel.readDraft()
  const { phase, paused, error } = voice.snapshot
  const ready = voice.available && voice.session.canStartWithoutInterrupting()
  const state = {
    sessionId, runtimeSourceHash, baseSequence, baseStateHash, phase, paused: Boolean(paused),
    speakingMessageId: voice.speakingId, volume: voice.preferences.volume, hasError: Boolean(error),
    canListen: ready && !voice.transcript, canSpeak: ready, canFinish: voice.available && phase === 'listening',
    canPause: voice.available && phase === 'speaking' && !paused, canResume: voice.available && phase === 'speaking' && !!paused,
    canStop: phase !== 'idle', canDiscard: !!voice.transcript,
    canConfirm: voice.available && !!voice.transcript && !!draft
      && (draft.text ? draft.text.length + 1 : 0) + voice.transcript.length <= CHAT_COMPOSER_MAX_CHARACTERS,
    transcript: voice.transcript ? transcriptRef(voice.transcript) : null,
  }
  const revision = hashCanonicalValueInTransactionV1({ state, instance: nativeVoiceInstanceId(voice.session), generation: voice.generation,
    draft, preferences: voice.preferences })
  return { panel, controls, voice, draft, status: { ...state, revision } }
}

function speechSource(native: Native, controls: ReturnType<typeof captureVoice>['controls'], messageId: string) {
  const message = native.messages.find(entry => entry.messageId === messageId && isChatVoiceMessage(entry, native.interaction.playerKey))
  if (!message) throw mcpUnavailable()
  const mountedMessage = controls.source(messageId)
  if (mountedMessage?.text !== message.text || mountedMessage.speakerKey !== message.speakerKey) throw changed()
  const spoken = speechText(message.text)
  if (!spoken || message.text.length > VOICE_MAX_TEXT) throw mcpUnavailable()
  return { spoken, ref: { messageId, speakerKey: message.speakerKey, sequence: message.eventSequence,
    characters: spoken.length, sourceHash: hashCanonicalValueInTransactionV1(message) } }
}

export async function getMcpChatVoiceSession(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: Status) {
  const native = await readChat(owner, input.sessionId)
  const { status, controls } = captureVoice(auth, owner, native)
  return { ...status, ...(input.messageId && { source: speechSource(native, controls, input.messageId).ref }) }
}

export async function prepareMcpChatVoiceSession(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: Control) {
  const native = await checkMcpChatSaveHead(owner, input)
  const current = captureVoice(auth, owner, native)
  const { status } = current
  const { action } = input
  const available = { listen: status.canListen, speak: status.canSpeak, finish: status.canFinish, stop: status.canStop,
    pause: status.canPause, resume: status.canResume, 'discard-transcript': status.canDiscard, 'confirm-transcript': status.canConfirm }
  if (input.expectedRevision !== status.revision || !available[action.kind]) throw changed()
  const speech = action.kind === 'speak' ? speechSource(native, current.controls, action.messageId) : undefined
  if (action.kind === 'speak' && speech?.ref.sourceHash !== action.sourceHash) throw changed()
  if (action.kind === 'confirm-transcript') {
    const saved = await readChatComposerDraftV1(owner.scope, input.sessionId)
    const live = captureVoice(auth, owner, native)
    if (live.status.revision !== input.expectedRevision || !live.draft || live.draft.revision !== (saved?.revision ?? 0)
      || !chatComposerContentEqualV1(live.draft, saved)) throw changed()
    return { ...live, owner, native, speech }
  }
  return { ...current, owner, native, speech }
}

type Prepared = Awaited<ReturnType<typeof prepareMcpChatVoiceSession>>

export function startMcpChatVoiceSession(auth: McpAuthorization, prepared: Prepared, action: 'listen' | 'speak') {
  const { owner, native, status, speech } = prepared
  const live = captureVoice(auth, owner, native)
  if (live.status.revision !== status.revision) throw changed()
  const { sessionId, runtimeSourceHash } = status
  return observeMcpVoice(auth, live.voice.session, { sessionId, runtimeSourceHash }, observer => action === 'listen'
    ? live.controls.listen(observer) : live.controls.speak(speech!.ref.messageId, observer))
}

export function readMcpChatVoiceOutcome(prepared: Prepared, text: string) {
  const voice = prepared.panel.controls()?.capture()
  return voice?.available && voice.session === prepared.voice.session && voice.transcript === text ? transcriptRef(text) : undefined
}

export async function controlMcpChatVoiceSession(auth: McpAuthorization, prepared: Prepared,
  action: Exclude<Control['action']['kind'], 'listen' | 'speak'>, operationId: string) {
  const { owner, native, status } = prepared
  const live = captureVoice(auth, owner, native)
  if (live.status.revision !== status.revision) throw changed()
  const { controls, voice } = live
  switch (action) {
    case 'finish': controls.finish(); break
    case 'stop': controls.stop(); break
    case 'pause': controls.pause(); break
    case 'resume': await controls.resume(); break
    case 'discard-transcript':
      if (!controls.discard(voice.transcript)) throw changed()
      break
    case 'confirm-transcript': {
      const expected = live.draft?.revision
      if (expected === undefined) throw changed()
      const saved = await live.panel.confirmDraft(voice.transcript, expected, {
        operationId, expectedRuntimeSequence: status.baseSequence,
        async assertCommitAuthority(current) {
          await assertWorkspaceCommitAuthority(auth)
          assertSameChatSave(current, native.session)
          if (!readMcpChatVoiceOutcome(prepared, voice.transcript)) throw changed()
        },
      }).catch(error => {
        if (error instanceof ChatComposerConflictError) throw changed()
        throw error
      })
      const actual = await recoverMcpChatDraftSave(await readAuthorizedWorkspace(auth), status.sessionId, operationId)
      if (saved.mcpOperationId !== operationId || actual?.revision !== saved.revision) throw new ProjectCopyError('/source_8d99fb8d855920bfa2365b6a', 'Verify the saved native chat draft.')
      return { state: 'committed' as const, result: actual }
    }
  }
  return { state: 'completed' as const, result: captureVoice(auth, owner, native).status }
}

export async function readMcpChatVoiceTranscript(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: TranscriptRead) {
  const native = await checkMcpChatSaveHead(owner, input)
  const { status, voice } = captureVoice(auth, owner, native)
  if (status.revision !== input.expectedRevision || status.transcript?.transcriptHash !== input.transcriptHash) throw changed()
  return { title: native.view.title, text: voice.transcript, blob: new Blob([voice.transcript], { type: 'text/plain;charset=utf-8' }),
    filename: `storyforge-chat-transcript-${input.sessionId}.txt`, sha256: input.transcriptHash }
}
