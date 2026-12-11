import { mcpProjectLibraryKind, type McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { worldModulePath } from '../../components/world-engine/navigation'
import { matchesHomeLibraryWork, openHomeWork, readHomeCatalog, workPath, type HomeWork } from '../home/catalog'
import { isWorkspaceUid } from '../memory/identity'
import { evaluateCurrentProductEntryV1, productCatalogIdForWorkV1 } from '../product/product-catalog'
import type { WorkStatus } from '../types/project'
import { assertMcpAuthorization, isMcpProjectWork, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Kind = NonNullable<McpToolArguments['storyforge_library_list']['kind']>
interface LibraryItem {
  itemType: 'work' | 'world'
  itemId: number
  projectId: number
  workspaceUid: string
  kind: Kind
  title: string
  updatedAt: number
  path: string
  status?: WorkStatus
  currentVersion?: number
}

function workItem(row: HomeWork): LibraryItem | null {
  const { work, project } = row
  if (!project.id || !work.id || !isWorkspaceUid(project.workspaceUid)) return null
  const product = productCatalogIdForWorkV1(work)
  const kind = mcpProjectLibraryKind(product)
  if (!kind || !evaluateCurrentProductEntryV1(product).enterable) return null
  return {
    itemType: 'work', itemId: work.id, projectId: project.id, workspaceUid: project.workspaceUid,
    kind,
    title: work.title, updatedAt: work.updatedAt, status: work.status, path: workPath(row),
  }
}

async function readLibrary() {
  const { projects, rows, works, worlds } = await readHomeCatalog()
  const byProject = new Map(projects.map(project => [project.id, project]))
  const byWork = new Map(rows.map(({ work }) => [work.id, work]))
  const items = works.flatMap(row => {
    const item = workItem(row)
    return item ? [item] : []
  })
  if (evaluateCurrentProductEntryV1('world-engine').enterable) {
    for (const world of worlds) {
      const project = byProject.get(world.projectId)
      const activeWork = byWork.get(project?.activeWorkId ?? undefined)
      if (!project || !world.id || !isWorkspaceUid(project.workspaceUid) || !activeWork || activeWork.projectId !== project.id
        || activeWork.worldId !== world.id || !isMcpProjectWork(activeWork)) continue
      items.push({
        itemType: 'world', itemId: world.id, projectId: world.projectId, workspaceUid: project.workspaceUid,
        kind: 'world', title: world.name, updatedAt: world.updatedAt,
        currentVersion: world.currentVersion, path: worldModulePath(world.projectId, 'world-rules'),
      })
    }
  }
  return { items, works }
}

export async function listMcpLibrary(args: McpToolArguments['storyforge_library_list']) {
  const { items, works } = await readLibrary()
  const workMatches = new Set(works.filter(row => matchesHomeLibraryWork(row.work, args.query, args.status)).map(row => row.work.id))
  const needle = args.query?.toLowerCase()
  const matching = items.filter(item => (!args.kind || item.kind === args.kind) && (item.itemType === 'work'
    ? workMatches.has(item.itemId) : (!args.status && (!needle || item.title.toLowerCase().includes(needle)))))
  matching.sort((left, right) => (
    (args.order === 'title' ? left.title.localeCompare(right.title) : right.updatedAt - left.updatedAt)
    || left.itemType.localeCompare(right.itemType) || left.itemId - right.itemId
  ))
  const offset = args.offset ?? 0
  const page = matching.slice(offset, offset + 25)
  return { items: page, total: matching.length, nextOffset: offset + page.length < matching.length ? offset + page.length : null }
}

export async function checkMcpLibraryItem(args: McpToolArguments['storyforge_library_open']) {
  const { items, works } = await readLibrary()
  const item = items.find(item => item.itemType === args.itemType && item.itemId === args.itemId && item.workspaceUid === args.workspaceUid)
  if (!item) throw mcpUnavailable()
  if (item.updatedAt !== args.expectedUpdatedAt) throw new McpActionError('conflict', 'The library item changed. Read it again before opening it.')
  const work = item.itemType === 'work' ? works.find(row => row.work.id === item.itemId) : undefined
  return { item, work }
}

export async function openMcpLibraryItem(auth: McpAuthorization, args: McpToolArguments['storyforge_library_open']) {
  const { item, work } = await checkMcpLibraryItem(args)
  if (work) {
    await openHomeWork(work, (project, current) => {
      assertMcpAuthorization(auth)
      if (!isMcpProjectWork(current)) throw mcpUnavailable()
      if (project.workspaceUid !== args.workspaceUid || current.updatedAt !== args.expectedUpdatedAt || current.code !== work.work.code) {
        throw new McpActionError('conflict', 'The work changed before it could be opened.')
      }
    })
  }
  assertMcpAuthorization(auth)
  return item
}
