import { db } from '../db/schema'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { listLocalWorldReferenceChoicesV1 } from '../world-engine/reference-cache'
import { mcpUnavailable } from './authorization'

export async function readMcpAuthorWorld(id: number) {
  const release = await db.worldReleases.get(id)
  const project = release && await db.projects.get(release.projectId)
  if (!release || !project || isBuiltinWorkspace(project.workspaceUid)) throw mcpUnavailable()
  return release
}

export async function listMcpAuthorWorlds(options: Parameters<typeof listLocalWorldReferenceChoicesV1>[0]) {
  const available = await listLocalWorldReferenceChoicesV1(options)
  const releases = await db.worldReleases.bulkGet(available.map(item => item.id))
  const ids = new Set(releases.flatMap(row => row ? [row.projectId] : []))
  const projects = await db.projects.bulkGet([...ids])
  const permitted = new Set(projects.flatMap(row => row?.id && !isBuiltinWorkspace(row.workspaceUid) ? [row.id] : []))
  return available.filter((_, index) => {
    const release = releases[index]
    return release && permitted.has(release.projectId)
  })
}
