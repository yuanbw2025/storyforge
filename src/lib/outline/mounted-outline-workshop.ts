import type { WorkspaceContentRevisionVectorV1 } from '../authoring/content-revision'
import type { PreparedGenerationNode } from '../generation/generation-node'
import type { AIConfig, ChatMessage, WorkspaceScope } from '../types'
import type { OutlineWorkshopArtifacts, OutlineWorkshopStage } from './workshop'

export type OutlineWorkshopLocalEdit =
  | { kind: 'retry-source' | 'preview-prompt' | 'dismiss-prompt' | 'confirm-step' | 'stop' }
  | { kind: 'set-transparent'; enabled: boolean }
  | { kind: 'edit-draft'; text: string }
  | { kind: 'restore-attempt'; index: number }
  | { kind: 'rewind'; stage: OutlineWorkshopStage }

export interface OutlineWorkshopSnapshot {
  stage: OutlineWorkshopStage
  artifacts: OutlineWorkshopArtifacts
  attempts: Partial<Record<OutlineWorkshopStage, string[]>>
  draft: string
  prompt: PreparedGenerationNode | null
  transparent: boolean
  initializing: boolean
  busy: boolean
  ready: boolean
  quality: 'pass' | 'blocked' | null
  failure: boolean
  worldGroupId: number | null
  source: WorkspaceContentRevisionVectorV1 | null
}

export interface OutlineWorkshopModelControl {
  signal: AbortSignal
  beforeDispatch(config: AIConfig): Promise<void>
}

type WorkshopTarget = { scope: WorkspaceScope; nodeId: number; instanceId: string }

export interface MountedOutlineWorkshopView extends WorkshopTarget {
  setOpen(open: boolean): void
  refresh(): Promise<void>
}

export interface MountedOutlineWorkshop extends WorkshopTarget {
  read(): OutlineWorkshopSnapshot
  apply(edit: OutlineWorkshopLocalEdit): boolean
  prepare(): PreparedGenerationNode
  generate(prepared: PreparedGenerationNode, messages: ChatMessage[], control: OutlineWorkshopModelControl):
    Promise<'candidate_ready' | 'cancelled' | 'failed' | 'needs_verification'>
  canAdopt(): boolean
  beginAdoption(): boolean
  endAdoption(): void
}

const views = new Set<MountedOutlineWorkshopView>()
const sessions = new Set<MountedOutlineWorkshop>()

export function registerOutlineWorkshopView(view: MountedOutlineWorkshopView) {
  views.add(view)
  return () => { views.delete(view) }
}

export function registerOutlineWorkshop(session: MountedOutlineWorkshop) {
  sessions.add(session)
  return () => { sessions.delete(session) }
}

function find<T extends WorkshopTarget>(mounted: ReadonlySet<T>, scope: WorkspaceScope, nodeId: number) {
  const matches = [...mounted].filter(item => item.nodeId === nodeId && item.scope.projectId === scope.projectId
    && item.scope.workId === scope.workId && item.scope.worldId === scope.worldId)
  return matches.length === 1 ? matches[0] : undefined
}

export const findOutlineWorkshopView = (scope: WorkspaceScope, nodeId: number) => find(views, scope, nodeId)
export const findOutlineWorkshop = (scope: WorkspaceScope, nodeId: number) => find(sessions, scope, nodeId)
