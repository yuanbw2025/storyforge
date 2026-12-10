import { parseAgentEventPayload, type AgentEvent, type WorkspaceScope } from '../types'
import type { VoiceSession } from './session'

export interface LongformVoiceTarget {
  scope: WorkspaceScope
  worldGroupId: number | null
  conversationId: number
}

export type LongformVoiceSource = { kind: 'reply' | 'prose-candidate'; event: AgentEvent }

interface MountedLongformVoice {
  target: LongformVoiceTarget
  session(): VoiceSession | null
  canDictate(): boolean
  canPlay(): boolean
  settingsOpen(): boolean
  showSettings(open: boolean): void
  source(eventId: number): LongformVoiceSource | undefined
}

const mounted = new Set<MountedLongformVoice>()

export function isLongformVoiceReply(event: AgentEvent) {
  return event.kind === 'message' && event.role === 'assistant'
    && parseAgentEventPayload<{ kind?: string }>(event, {}).kind !== 'harness-lifecycle'
}

export function registerMountedLongformVoice(voice: MountedLongformVoice) {
  mounted.add(voice)
  return () => { mounted.delete(voice) }
}

export function findMountedLongformVoice(target: LongformVoiceTarget) {
  const { projectId, workId, worldId } = target.scope
  const matches = [...mounted].filter(({ target: current, session }) => current.scope.projectId === projectId
    && current.scope.workId === workId && current.scope.worldId === worldId
    && current.worldGroupId === target.worldGroupId && current.conversationId === target.conversationId && session())
  return matches.length === 1 ? matches[0] : undefined
}
