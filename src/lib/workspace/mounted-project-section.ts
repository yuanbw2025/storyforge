import { useEffect } from 'react'
import { useLocation } from 'react-router'
import type { WorkspaceScope } from '../types'

interface MountedProjectSection extends WorkspaceScope {
  sectionId: string
  windowPath: string
}

const mounted = new Set<MountedProjectSection>()
const currentWindowPath = () => window.location.pathname + window.location.search

/** Report the section selected by the native page after it has resolved its work. */
export function useMountedProjectSection(scope: WorkspaceScope | null, sectionId: string | null) {
  const { pathname, search } = useLocation()
  const projectId = scope?.projectId
  const worldId = scope?.worldId
  const workId = scope?.workId
  useEffect(() => {
    if (projectId == null || worldId == null || workId == null || sectionId == null) return
    const entry = { projectId, worldId, workId, sectionId, windowPath: currentWindowPath() }
    mounted.add(entry)
    return () => { mounted.delete(entry) }
  }, [projectId, worldId, workId, sectionId, pathname, search])
}

export function readMountedProjectSection(scope: WorkspaceScope) {
  const path = currentWindowPath()
  const matches = [...mounted].filter(section => section.windowPath === path && section.projectId === scope.projectId
    && section.worldId === scope.worldId && section.workId === scope.workId)
  return matches.length === 1 ? matches[0].sectionId : undefined
}
