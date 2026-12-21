import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { mcpProjectLibraryKind, type McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { worldModulePath, worldPagePath } from '../../components/world-engine/navigation'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { matchesHomeLibraryWork, matchesLocalWorldLibrary, openHomeWork, readHomeCatalog, workPath, type HomeWork } from '../home/catalog'
import { isWorkspaceUid } from '../memory/identity'
import { evaluateCurrentProductEntryV1, productCatalogIdForWorkV1 } from '../product/product-catalog'
import type { LibraryOpenItemV1, LibraryOpenReceiptV1 } from '../types/project'
import { scopeTransactionTables } from '../workspace/scope'
import { isShareableWorld } from '../world-engine/world-identity'
import { assertMcpAuthorization, guardMcpTransaction, isMcpProjectWork, McpActionError, mcpUnavailable, readMcpAccount,
  type McpAuthorization } from './authorization'

type Kind = NonNullable<McpToolArguments['storyforge_library_list']['kind']>
type LibraryOpenArgs = McpToolArguments['storyforge_library_open']
type LibraryDestination = NonNullable<LibraryOpenArgs['destination']>
interface LibraryItem extends LibraryOpenItemV1 {
  kind: Kind
}

function workItem(row: HomeWork, destination: LibraryDestination = 'workbench'): LibraryItem | null {
  const { work, project } = row
  if (project.workspacePurpose !== 'independent-work' || !project.id || !work.id || !isWorkspaceUid(project.workspaceUid) || isBuiltinWorkspace(project.workspaceUid)) return null
  const product = productCatalogIdForWorkV1(work)
  const kind = mcpProjectLibraryKind(product)
  if (!kind || !evaluateCurrentProductEntryV1(product).enterable) return null
  return {
    itemType: 'work', itemId: work.id, projectId: project.id, workspaceUid: project.workspaceUid,
    kind,
    title: work.title, updatedAt: work.updatedAt, status: work.status,
    path: workPath(row, destination === 'versions' ? 'versions' : undefined),
  }
}

function worldItem({ project, world, work }: HomeWork, destination: LibraryDestination = 'workbench'): LibraryItem | null {
  if (!project.id || !world.id || !work.id || !isWorkspaceUid(project.workspaceUid) || isBuiltinWorkspace(project.workspaceUid) || !isShareableWorld(world)
    || project.activeWorldId !== world.id || project.activeWorkId !== work.id || world.projectId !== project.id
    || work.projectId !== project.id || work.worldId !== world.id || !isMcpProjectWork(work)
    || !evaluateCurrentProductEntryV1('world-engine').enterable) return null
  return { itemType: 'world', itemId: world.id, projectId: project.id, workspaceUid: project.workspaceUid, kind: 'world',
    title: world.name, updatedAt: world.updatedAt, worldCode: world.code, currentVersion: world.currentVersion,
    path: destination === 'versions' ? worldPagePath('versions', project.id) : worldModulePath(project.id, 'world-rules') }
}

export async function listMcpLibrary(args: McpToolArguments['storyforge_library_list']) {
  const { projects, rows, works, worlds } = await readHomeCatalog()
  const items = args.kind === 'world' ? [] : works.flatMap(row => {
    if (!matchesHomeLibraryWork(row.work, args.query, args.status)) return []
    const item = workItem(row)
    return item && (!args.kind || item.kind === args.kind) ? [item] : []
  })
  if ((!args.kind || args.kind === 'world') && !args.status && evaluateCurrentProductEntryV1('world-engine').enterable) {
    const byProject = new Map(projects.map(project => [project.id, project]))
    const byWork = new Map(rows.map(row => [row.work.id, row]))
    for (const world of worlds) {
      if (!matchesLocalWorldLibrary(world, args.query)) continue
      const project = byProject.get(world.projectId)
      const active = byWork.get(project?.activeWorkId ?? undefined)
      const item = project && active ? worldItem({ project, world, work: active.work }) : null
      if (item) items.push(item)
    }
  }
  items.sort((left, right) => (
    (args.order === 'title' ? left.title.localeCompare(right.title) : right.updatedAt - left.updatedAt)
    || left.itemType.localeCompare(right.itemType) || left.itemId - right.itemId
  ))
  const offset = args.offset ?? 0
  const page = items.slice(offset, offset + 25)
  return { items: page, total: items.length, nextOffset: offset + page.length < items.length ? offset + page.length : null }
}

async function loadLibraryRow(itemType: LibraryItem['itemType'], itemId: number): Promise<HomeWork | undefined> {
  let work = itemType === 'work' ? await db.works.get(itemId) : undefined
  const worldId = itemType === 'world' ? itemId : work?.worldId
  if (worldId == null) return undefined
  const world = await db.worlds.get(worldId)
  if (!world) return undefined
  const project = await db.projects.get(world.projectId)
  if (!project) return undefined
  if (itemType === 'world') {
    if (project.activeWorldId !== worldId || project.activeWorkId == null) return undefined
    work = await db.works.get(project.activeWorkId)
  }
  if (!work || work.projectId !== project.id || work.worldId !== worldId) return undefined
  return { work, world, project }
}

export async function checkMcpLibraryItem(args: LibraryOpenArgs) {
  return db.transaction('r', scopeTransactionTables(), async () => {
    const row = await loadLibraryRow(args.itemType, args.itemId)
    if (!row) throw mcpUnavailable()
    const destination = args.destination ?? 'workbench'
    const item = args.itemType === 'work' ? workItem(row, destination) : worldItem(row, destination)
    if (!item || item.workspaceUid !== args.workspaceUid) throw mcpUnavailable()
    if (item.updatedAt !== args.expectedUpdatedAt) throw staleLibrarySelection()
    return { item, row, destination }
  })
}

export type McpLibraryOpenReview = Awaited<ReturnType<typeof checkMcpLibraryItem>>

function staleLibrarySelection() {
  return new McpActionError('conflict', new ProjectCopyText('/source_b73479c3a66604e1f64888cb', 'The library item changed. Read it again before opening it.'))
}

function libraryActorKey(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'library') throw mcpUnavailable()
  return hashCanonicalValueInTransactionV1({ domain: 'library-open', actor: readMcpAccount().id })
}

function libraryOpenOutcome(receipt: LibraryOpenReceiptV1) {
  const viewOpened = receipt.openedAt !== undefined
  const { item, worldId, workId } = receipt
  return { state: viewOpened ? 'completed' as const : 'committed' as const,
    result: { item, scope: { projectId: item.projectId, worldId, workId }, viewOpened } }
}

async function readLibraryOpenReceipt(auth: McpAuthorization, operationId: string) {
  const actorKey = libraryActorKey(auth)
  const receipt = await db.worldWorkSelectionReceipts.where('operationId').equals(operationId).first()
  if (receipt?.action !== 'library-open' || receipt.actorKey !== actorKey || receipt.expiresAt <= Date.now()) return undefined
  const { item, workId, worldId } = receipt
  const [project, work, world] = await Promise.all([db.projects.get(item.projectId), db.works.get(workId), db.worlds.get(worldId)])
  assertMcpAuthorization(auth)
  if (isBuiltinWorkspace(item.workspaceUid) || project?.workspaceUid !== item.workspaceUid || world?.projectId !== item.projectId || world.code !== receipt.worldCode
    || work?.projectId !== item.projectId || work.worldId !== worldId || work.code !== receipt.workCode || !isMcpProjectWork(work)
    || (item.itemType === 'world' && !isShareableWorld(world))) return undefined
  return { receipt, project }
}

export async function recoverMcpLibraryOpen(auth: McpAuthorization, operationId: string) {
  const actual = await readLibraryOpenReceipt(auth, operationId)
  return actual && libraryOpenOutcome(actual.receipt)
}

function assertReviewedLibrarySelection(review: McpLibraryOpenReview, current: HomeWork) {
  const { item, row, destination } = review
  const latest = item.itemType === 'work' ? workItem(current, destination) : worldItem(current, destination)
  if (!latest) throw mcpUnavailable()
  if (current.work.id !== row.work.id || current.work.code !== row.work.code || current.world.id !== row.world.id
    || current.world.code !== row.world.code || canonicalStringify(latest) !== canonicalStringify(item)) throw staleLibrarySelection()
}

export async function selectMcpLibraryItem(
  auth: McpAuthorization, review: McpLibraryOpenReview, operation: { id: string; expiresAt: number },
) {
  const actorKey = libraryActorKey(auth)
  const { item, row } = review
  const record = async (current: HomeWork) => {
    assertReviewedLibrarySelection(review, current)
    const { world, work } = current
    const project = await db.projects.get(item.projectId)
    if (isBuiltinWorkspace(item.workspaceUid) || project?.workspaceUid !== item.workspaceUid || project.activeWorldId !== world.id || project.activeWorkId !== work.id) {
      throw staleLibrarySelection()
    }
    const committedAt = Date.now()
    assertMcpAuthorization(auth)
    await db.worldWorkSelectionReceipts.where('expiresAt').belowOrEqual(committedAt).delete()
    await db.worldWorkSelectionReceipts.add({ action: 'library-open', operationId: operation.id, actorKey, item,
      worldId: world.id!, worldCode: world.code, workId: work.id!, workCode: work.code, committedAt, expiresAt: operation.expiresAt })
    assertMcpAuthorization(auth)
  }
  if (item.itemType === 'work') {
    await openHomeWork(row, async (project, work, transaction) => {
      guardMcpTransaction(auth, transaction)
      const world = await db.worlds.get(work.worldId)
      if (!world) throw mcpUnavailable()
      assertReviewedLibrarySelection(review, { project, work, world })
    }, {
      tables: [db.worldWorkSelectionReceipts],
      recordAfter: (_, current) => record(current),
    })
  } else {
    await db.transaction('rw', scopeTransactionTables(db.worldWorkSelectionReceipts), async transaction => {
      guardMcpTransaction(auth, transaction)
      const current = await loadLibraryRow('world', item.itemId)
      if (!current) throw mcpUnavailable()
      await record(current)
    })
  }
  const actual = await recoverMcpLibraryOpen(auth, operation.id)
  if (!actual) throw new ProjectCopyError('/source_31465ef010982c757b2d0b94', 'The native library selection receipt could not be verified.')
  return actual
}

export async function confirmMcpLibraryViewOpened(auth: McpAuthorization, operationId: string) {
  return db.transaction('rw', scopeTransactionTables(db.worldWorkSelectionReceipts), async transaction => {
    guardMcpTransaction(auth, transaction)
    const actual = await readLibraryOpenReceipt(auth, operationId)
    if (!actual) throw mcpUnavailable()
    const { receipt, project } = actual
    if (project.activeWorkId !== receipt.workId || project.activeWorldId !== receipt.worldId) throw staleLibrarySelection()
    const openedAt = receipt.openedAt ?? Date.now()
    const receipts = transaction.table<LibraryOpenReceiptV1, number>(db.worldWorkSelectionReceipts.name)
    if (receipt.openedAt === undefined && await receipts.update(receipt.id!, { openedAt }) !== 1) throw mcpUnavailable()
    assertMcpAuthorization(auth)
    return libraryOpenOutcome({ ...receipt, openedAt })
  })
}
