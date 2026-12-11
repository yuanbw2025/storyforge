import type { NodeFlow, WorkspaceScope } from '../types'

export interface MountedNodeWorkspace {
  scope: WorkspaceScope
  worldGroupId: number | null
  read(): { flow: NodeFlow | null; ready: boolean; dirty: boolean; busy: boolean }
  select(flowId: number, beforeSelect?: () => Promise<void>): Promise<void>
}

const mounted = new Set<MountedNodeWorkspace>()

export function registerMountedNodeWorkspace(workspace: MountedNodeWorkspace) {
  mounted.add(workspace)
  return () => { mounted.delete(workspace) }
}

export function findMountedNodeWorkspace(scope: WorkspaceScope) {
  const matches = [...mounted].filter(entry => entry.scope.projectId === scope.projectId
    && entry.scope.worldId === scope.worldId && entry.scope.workId === scope.workId)
  return matches.length === 1 ? matches[0] : undefined
}
