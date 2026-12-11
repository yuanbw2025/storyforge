import { useEffect } from 'react'
import type { ProductRuntimeSession, WorkspaceScope } from '../types'

export function localTtrpgTablePath(sessionId: number) {
  return `/play/session/${sessionId}`
}

interface MountedTtrpgTable {
  scope: WorkspaceScope
  sessionId: number
  sourceHash: string
  sequence: number
}

const mountedTables = new Set<MountedTtrpgTable>()

export function useMountedTtrpgTable(scope: WorkspaceScope, session: ProductRuntimeSession, sequence: number | null) {
  const { projectId, worldId, workId } = scope
  const sessionId = session.id
  const sourceHash = session.runtimeSourceHash
  useEffect(() => {
    if (sessionId == null || !sourceHash || sequence == null) return
    const table = { scope: { projectId, worldId, workId }, sessionId, sourceHash, sequence }
    mountedTables.add(table)
    return () => { mountedTables.delete(table) }
  }, [projectId, worldId, workId, sessionId, sourceHash, sequence])
}

export function findMountedTtrpgTable(scope: WorkspaceScope, sessionId: number) {
  const matches = [...mountedTables].filter(table => table.sessionId === sessionId && table.scope.projectId === scope.projectId
    && table.scope.worldId === scope.worldId && table.scope.workId === scope.workId)
  return matches.length === 1 ? matches[0] : undefined
}
