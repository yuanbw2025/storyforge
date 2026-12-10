import type { WorkspaceScope } from '../types'

export function characterChatPath(page: string, scope?: Pick<WorkspaceScope, 'projectId' | 'workId'>,
  options?: { productionId?: number | null; sessionId?: number | null; narrativePreview?: boolean }) {
  const query = new URLSearchParams()
  if (scope) {
    query.set('project', String(scope.projectId))
    query.set('work', String(scope.workId))
    if (options?.productionId) query.set('production', String(options.productionId))
    if (options?.sessionId) query.set('session', String(options.sessionId))
  }
  if (options?.narrativePreview) query.set('narrative-preview', '1')
  return `/chat/${page}${query.size ? `?${query}` : ''}`
}
