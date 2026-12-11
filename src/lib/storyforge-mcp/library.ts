import { mcpProjectLibraryKind, type McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { worldModulePath } from '../../components/world-engine/navigation'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { matchesHomeLibraryWork, openHomeWork, readHomeCatalog, workPath, type HomeWork } from '../home/catalog'
import { isWorkspaceUid } from '../memory/identity'
import { evaluateCurrentProductEntryV1, productCatalogIdForWorkV1 } from '../product/product-catalog'
import type { LibraryOpenItemV1, LibraryOpenReceiptV1 } from '../types/project'
import { scopeTransactionTables } from '../workspace/scope'
import { isShareableWorld } from '../world-engine/world-identity'
import { assertMcpAuthorization, guardMcpTransaction, isMcpProjectWork, McpActionError, mcpUnavailable, readMcpAccount,
  type McpAuthorization } from './authorization'

type Kind = NonNullable<McpToolArguments['storyforge_library_list']['kind']>
interface LibraryItem extends LibraryOpenItemV1 {
  kind: Kind
}

function workItem(row: HomeWork): LibraryItem | null {
  const { work, project } = row
  if (project.workspacePurpose !== 'independent-work' || !project.id || !work.id || !isWorkspaceUid(project.workspaceUid)) return null
  const product = productCatalogIdForWorkV1(work)
  const kind = mcpProjectLibraryKind(product)
  if (!kind || !evaluateCurrentProductEntryV1(product).enterable) return null
  return {
    itemType: 'work', itemId: work.id, projectId: project.id, workspaceUid: project.workspaceUid,
    kind,
    title: work.title, updatedAt: work.updatedAt, status: work.status, path: workPath(row),
  }
}

function worldItem({ project, world, work }: HomeWork): LibraryItem | null {
  if (!project.id || !world.id || !work.id || !isWorkspaceUid(project.workspaceUid) || !isShareableWorld(world)
    || project.activeWorldId !== world.id || project.activeWorkId !== work.id || world.projectId !== project.id
    || work.projectId !== project.id || work.worldId !== world.id || !isMcpProjectWork(work)
    || !evaluateCurrentProductEntryV1('world-engine').enterable) return null
  return { itemType: 'world', itemId: world.id, projectId: project.id, workspaceUid: project.workspaceUid, kind: 'world',
    title: world.name, updatedAt: world.updatedAt, currentVersion: world.currentVersion, path: worldModulePath(project.id, 'world-rules') }
}

async function readLibrary() {
  const { projects, rows, works, worlds } = await readHomeCatalog()
  const byProject = new Map(projects.map(project => [project.id, project]))
  const byWork = new Map(rows.map(row => [row.work.id, row]))
  const items = works.flatMap(row => {
    const item = workItem(row)
    return item ? [item] : []
  })
  if (evaluateCurrentProductEntryV1('world-engine').enterable) {
    for (const world of worlds) {
      const project = byProject.get(world.projectId)
      const active = byWork.get(project?.activeWorkId ?? undefined)
      const item = project && active ? worldItem({ project, world, work: active.work }) : null
      if (item) items.push(item)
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

export async function checkMcpLibraryItem(args: McpToolArguments['storyforge_library_open']) {
  return db.transaction('r', scopeTransactionTables(), async () => {
    const row = await loadLibraryRow(args.itemType, args.itemId)
    if (!row) throw mcpUnavailable()
    const item = args.itemType === 'work' ? workItem(row) : worldItem(row)
    if (!item || item.workspaceUid !== args.workspaceUid) throw mcpUnavailable()
    if (item.updatedAt !== args.expectedUpdatedAt) throw staleLibrarySelection()
    return { item, row }
  })
}

export type McpLibraryOpenReview = Awaited<ReturnType<typeof checkMcpLibraryItem>>

function staleLibrarySelection() {
  return new McpActionError('conflict', 'The library item changed. Read it again before opening it.')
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
  if (project?.workspaceUid !== item.workspaceUid || world?.projectId !== item.projectId || world.code !== receipt.worldCode
    || work?.projectId !== item.projectId || work.worldId !== worldId || work.code !== receipt.workCode || !isMcpProjectWork(work)
    || (item.itemType === 'world' && !isShareableWorld(world))) return undefined
  return { receipt, project }
}

export async function recoverMcpLibraryOpen(auth: McpAuthorization, operationId: string) {
  const actual = await readLibraryOpenReceipt(auth, operationId)
  return actual && libraryOpenOutcome(actual.receipt)
}

function assertReviewedLibrarySelection(review: McpLibraryOpenReview, current: HomeWork) {
  const { item, row } = review
  const latest = item.itemType === 'work' ? workItem(current) : worldItem(current)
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
    if (project?.workspaceUid !== item.workspaceUid || project.activeWorldId !== world.id || project.activeWorkId !== work.id) {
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
  if (!actual) throw new Error('The native library selection receipt could not be verified.')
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
