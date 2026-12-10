import type { WorkspaceScope } from '../types'

export type WorkPanelLayoutKind = 'outline' | 'chapters'
export type WorkPanelLayoutChange = { kind: 'expand' | 'collapse' } | { kind: 'resize'; width: number }

export interface WorkPanelLayoutState {
  sequence: number
  collapsed: boolean
  width: number
  minWidth: number
  maxWidth: number
  stacked: boolean
  busy: boolean
}

interface MountedWorkPanelLayout {
  scope: WorkspaceScope
  kind: WorkPanelLayoutKind
  read(): WorkPanelLayoutState | undefined
  change(change: WorkPanelLayoutChange): void
}

const mountedLayouts = new Set<MountedWorkPanelLayout>()

export function registerMountedWorkPanelLayout(layout: MountedWorkPanelLayout) {
  mountedLayouts.add(layout)
  return () => { mountedLayouts.delete(layout) }
}

export function findMountedWorkPanelLayout(scope: WorkspaceScope, kind: WorkPanelLayoutKind) {
  const matches = [...mountedLayouts].filter(layout => layout.kind === kind && layout.scope.projectId === scope.projectId
    && layout.scope.workId === scope.workId && layout.scope.worldId === scope.worldId && layout.read())
  return matches.length === 1 ? matches[0] : undefined
}
