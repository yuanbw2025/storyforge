import type { VoiceObserver, VoiceSession, VoiceSnapshot } from '../longform-voice/session'
import type { ChatComposerDraftV1, WorkspaceScope } from '../types'
import type { ChatComposerDraftAuthorizationV1 } from './runtime-commands'
import type { readChatVoicePreferencesV1 } from './voice-preferences'

export interface ChatVoiceMessage {
  messageId: string
  speakerKey: string
  role: string
  text: string
  audienceKeys: string[] | null
  supersededBySequence: number | null
}

export function isChatVoiceMessage(item: ChatVoiceMessage, playerKey: string) {
  return item.role === 'character' && item.supersededBySequence == null
    && (item.audienceKeys == null || item.audienceKeys.includes(playerKey))
}

export interface ChatVoiceController {
  capture(): { session: VoiceSession; snapshot: VoiceSnapshot; generation: number; transcript: string; speakingId: string | null;
    available: boolean; preferences: ReturnType<typeof readChatVoicePreferencesV1>['preferences'] } | undefined
  source(messageId: string): ChatVoiceMessage | undefined
  listen(observer: VoiceObserver): Promise<void> | undefined
  speak(messageId: string, observer: VoiceObserver): Promise<void> | undefined
  finish(): void
  pause(): void
  resume(): Promise<void> | undefined
  stop(): void
  discard(text: string): boolean
}

export interface ChatVoiceTarget {
  scope: WorkspaceScope
  sessionId: number
  runtimeSourceHash: string
}

export interface MountedChatVoice {
  target: ChatVoiceTarget
  controls(): ChatVoiceController | undefined
  runtimeSequence(): number | undefined
  readDraft(): { revision: number; text: string; audienceKeys?: string[] | null } | undefined
  confirmDraft(transcript: string, expectedRevision: number, host: ChatComposerDraftAuthorizationV1): Promise<ChatComposerDraftV1>
}

const mounted = new Set<MountedChatVoice>()

export function registerMountedChatVoice(panel: MountedChatVoice) {
  mounted.add(panel)
  return () => { mounted.delete(panel) }
}

export function findMountedChatVoice(target: ChatVoiceTarget) {
  const { projectId, workId, worldId } = target.scope
  const matching = [...mounted].filter(({ target: bound, controls }) => bound.scope.projectId === projectId
    && bound.scope.workId === workId && bound.scope.worldId === worldId
    && bound.sessionId === target.sessionId && bound.runtimeSourceHash === target.runtimeSourceHash && controls())
  return matching.length === 1 ? matching[0] : undefined
}
