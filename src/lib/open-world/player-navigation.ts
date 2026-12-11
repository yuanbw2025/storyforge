export function textOpenWorldPlayerPath(selection: {
  projectId?: number | null
  workId?: number | null
  sessionId: number | null
}) {
  const search = new URLSearchParams()
  if (selection.projectId != null) search.set('project', String(selection.projectId))
  if (selection.workId != null) search.set('work', String(selection.workId))
  if (selection.sessionId != null) search.set('session', String(selection.sessionId))
  search.set('mode', 'play')
  return `/openworld/runtime?${search}`
}
