import type { WorkspaceScope } from '../types'

const mounted = new Map<HTMLElement, WorkspaceScope>()

export function registerMountedWorldGroupPicker(scope: WorkspaceScope, element: HTMLElement) {
  mounted.set(element, scope)
  return () => { mounted.delete(element) }
}

export function hasMountedWorldGroupPicker(scope: WorkspaceScope) {
  return [...mounted].some(([element, owner]) => element.isConnected
    && owner.projectId === scope.projectId && owner.worldId === scope.worldId && owner.workId === scope.workId)
}
