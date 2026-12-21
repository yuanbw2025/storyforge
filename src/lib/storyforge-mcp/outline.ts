import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useOutlineStore, type ReviewedOutlineWrite } from '../../stores/outline'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { normalizeOutlineNode } from '../outline/normalize'
import { getDescendantChapters, isTopLevelVolumeNode } from '../outline/selectors'
import type { OutlineGenerationAuthorityV1 } from '../outline/candidate-lifecycle'
import type { OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { readMcpCommittedTextEdit, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, assertMcpNarrativeWorkbenchOwner } from './chapters'

type Owner = WorkspaceOwnershipResolution
type ReadOutline = McpToolArguments['storyforge_work_outline_read']
type WriteOutline = McpToolArguments['storyforge_work_outline_write']
type Change = WriteOutline['change']

export function outlineMcpAuthority(auth: McpAuthorization, operationFingerprint?: string): OutlineGenerationAuthorityV1 {
  const guarded = new WeakSet()
  return { operationFingerprint, async assertCommitAuthority(transaction) {
    if (transaction && !guarded.has(transaction)) {
      guardMcpTransaction(auth, transaction)
      guarded.add(transaction)
    }
    await assertWorkspaceCommitAuthority(auth, transaction)
  } }
}

function outlineLabel(node: OutlineNode) {
  return { nodeId: node.id!, title: node.title, parentId: node.parentId, kind: node.type, order: node.order,
    worldGroupId: node.worldGroupId ?? null }
}

export interface OutlineReview {
  action: Change['type']
  entries: Array<{ nodeId?: number; title: string }>
  parent?: string
  worldGroup?: string
  position?: number
  before?: { title: string; summary: string }
  after?: { title: string; summary: string }
  volume?: { nodeId: number; title: string }
  chapterCount?: number
  detailedOutlineCount?: number
}

function readTransaction<T>(read: () => Promise<T>) {
  return db.transaction('r', scopeTransactionTables(db.outlineNodes, db.worldGroups, db.chapters, db.detailedOutlines), read)
}

export async function readMcpOutlineTree(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const rows = (await readOwnedRows<OutlineNode>(owner.scope, 'outlineNodes', { owner: 'work' }))
    .map(normalizeOutlineNode).sort((a, b) => a.id! - b.id!)
  const expectedRevision = hashCanonicalValueInTransactionV1(rows.map(row => ({
    ...outlineLabel(row), summary: row.summary, updatedAt: row.updatedAt,
  })))
  return { rows, expectedRevision }
}

function checkRevision(expected: string, actual: string) {
  if (expected !== actual) throw new McpActionError('conflict', new ProjectCopyText('/source_c3769a6908b505bf14c3d8e8', 'The saved outline changed. Read the current revision before resubmitting.'))
}

function requireNode(rows: OutlineNode[], id: number) {
  const found = rows.find(row => row.id === id)
  if (!found) throw mcpUnavailable()
  return found
}

export async function listMcpOutline(owner: Owner, afterNodeId?: number) {
  return readTransaction(async () => {
    const { rows, expectedRevision } = await readMcpOutlineTree(owner)
    if (afterNodeId !== undefined) requireNode(rows, afterNodeId)
    const slice = rows.filter(row => row.id! > (afterNodeId ?? 0)).slice(0, 51)
    const page = slice.slice(0, 50)
    return { nodes: page.map(outlineLabel), expectedRevision, nextAfterNodeId: slice.length > 50 ? page[49].id : null }
  })
}

export async function readMcpOutline(owner: Owner, args: ReadOutline) {
  return readTransaction(async () => {
    const { rows, expectedRevision } = await readMcpOutlineTree(owner)
    const row = requireNode(rows, args.nodeId)
    checkRevision(args.expectedRevision, expectedRevision)
    return { ...outlineLabel(row), summary: row.summary, expectedRevision }
  })
}

function descendants(rows: OutlineNode[], root: OutlineNode) {
  const children = new Map<number, OutlineNode[]>()
  for (const row of rows) {
    if (row.parentId == null) continue
    const siblings = children.get(row.parentId) ?? []
    siblings.push(row)
    children.set(row.parentId, siblings)
  }
  const pending = [root]
  const seen = new Set<number>()
  const found: OutlineNode[] = []
  for (let index = 0; index < pending.length; index++) {
    const node = pending[index]
    if (seen.has(node.id!)) throw new McpActionError('conflict', new ProjectCopyText('/source_5752e84e47e3a3ab8d241358', 'The native outline contains a parent cycle.'))
    seen.add(node.id!)
    found.push(node)
    pending.push(...(children.get(node.id!) ?? []))
  }
  return found
}

function assertPlacement(kind: OutlineNode['type'], parent: OutlineNode | undefined) {
  const valid = kind === 'volume' ? !parent
    : kind === 'chapter' ? !!parent && parent.type !== 'chapter'
      : parent?.type === 'volume' || parent?.type === 'arc'
  if (!valid) throw new McpActionError('invalid_input', new ProjectCopyText('/source_229a2f28ac63012a4910f235', 'Choose a valid parent for the outline node type.'))
}

async function buildReview(owner: Owner, args: WriteOutline) {
  const { rows, expectedRevision } = await readMcpOutlineTree(owner)
  const change = args.change
  const node = 'nodeId' in change ? requireNode(rows, change.nodeId) : undefined
  const parent = 'parentId' in change && change.parentId != null ? requireNode(rows, change.parentId) : undefined
  checkRevision(args.expectedRevision, expectedRevision)
  const review: OutlineReview = { action: change.type, entries: node ? [outlineLabel(node)] : [] }
  let dependentRecords: unknown = null
  let deletionRoots: number[] = []
  if (change.type === 'add' || change.type === 'move') {
    assertPlacement(change.type === 'add' ? change.kind : node!.type, parent)
    review.parent = parent?.title
  }
  switch (change.type) {
    case 'add': {
      review.after = { title: change.title, summary: change.summary }
      if (change.worldGroupId !== undefined) {
        const group = await db.worldGroups.get(change.worldGroupId)
        if (!group || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' })) throw mcpUnavailable()
        if (change.kind !== 'volume') throw new McpActionError('invalid_input', new ProjectCopyText('/source_366d24ecc213a4a4fe0ac3bb', 'Select a world group on the containing volume.'))
        review.worldGroup = group.name
      }
      break
    }
    case 'edit':
      review.before = { title: node!.title, summary: node!.summary }
      review.after = { title: change.title, summary: change.summary }
      if (node!.title === change.title && node!.summary === change.summary) throw new McpActionError('invalid_input', new ProjectCopyText('/source_b17efda1ba11331d1fda0b88', 'The outline text already matches.'))
      break
    case 'move': {
      if (node!.type !== 'chapter') throw new McpActionError('invalid_input', new ProjectCopyText('/source_897ac771ff30024b9a569a8e', 'The native cross-parent move is for chapters.'))
      const targets = rows.filter(row => row.parentId === change.parentId && row.type === node!.type && row.id !== node!.id)
      if (change.position > targets.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_c6a60a72067c32b209ad44ed', 'The requested chapter position is outside its target list.'))
      review.position = change.position
      break
    }
    case 'reorder': {
      const order = change.nodeIds.map(id => requireNode(rows, id))
      const siblings = rows.filter(row => row.parentId === order[0].parentId && row.type === order[0].type)
      const supplied = new Set(change.nodeIds)
      if (supplied.size !== change.nodeIds.length || siblings.length !== supplied.size || siblings.some(row => !supplied.has(row.id!))) {
        throw new McpActionError('invalid_input', new ProjectCopyText('/source_163dadce87def2fe3f70e087', 'Provide every sibling of the same parent and node type exactly once.'))
      }
      review.entries = order.map(outlineLabel)
      break
    }
    case 'remove':
    case 'clear-volume-chapters': {
      const root = node!
      const clearChapters = change.type === 'clear-volume-chapters'
      if (clearChapters && !isTopLevelVolumeNode(root)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_e9904cbff70dc9b3038a499d', 'Choose a top-level volume to clear its chapters.'))
      const affected = clearChapters ? getDescendantChapters(rows, root.id!) : descendants(rows, root)
      const ids = affected.map(item => item.id!)
      if (clearChapters) {
        if (ids.length === 0) throw new McpActionError('invalid_input', new ProjectCopyText('/source_333cd8a9f4c8dd9522f3ecbd', 'This volume has no chapters to clear.'))
        const selected = new Set(ids)
        if (rows.some(row => row.type !== 'chapter' && row.parentId != null && selected.has(row.parentId))) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_382bcfdfb6dbb229ea009e17', 'Repair the outline structure before clearing this volume.'))
        }
        review.volume = { nodeId: root.id!, title: root.title }
      }
      deletionRoots = clearChapters ? ids : [root.id!]
      const [chapters, details] = await Promise.all([
        db.chapters.where('outlineNodeId').anyOf(ids).sortBy('id'),
        db.detailedOutlines.where('outlineNodeId').anyOf(ids).sortBy('id'),
      ])
      for (const chapter of chapters) {
        if (!await assertRecordInScope(owner.scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
      }
      for (const detail of details) {
        if (!await assertRecordInScope(owner.scope, 'detailedOutlines', detail, { owner: 'work' })) throw mcpUnavailable()
      }
      review.entries = affected.map(outlineLabel)
      review.chapterCount = chapters.length
      review.detailedOutlineCount = details.length
      dependentRecords = { chapters, details }
      break
    }
  }
  const reviewHash = await Dexie.waitFor(hashCanonicalValue({ expectedRevision, change, review, dependentRecords }))
  return { review, reviewHash, deletionRoots }
}

export function previewMcpOutlineWrite(owner: Owner, args: WriteOutline) {
  return readTransaction(() => buildReview(owner, args))
}

export async function recoverMcpOutlineWrite(owner: Owner, operationId: string) {
  const proof = await readMcpCommittedTextEdit(owner, operationId)
  if (!proof?.outlineChange) return undefined
  return { ...proof, expectedRevision: proof.postStateHash, path: workPath(owner, 'outline') }
}

export async function writeMcpOutline(owner: Owner, auth: McpAuthorization, operationId: string, args: WriteOutline, reviewHash: string) {
  const { scope, project } = owner
  const ensureReview = (actual: string) => {
    if (actual !== reviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_ee34138930ade815afc532de', 'The outline or related chapters changed after author review.'))
  }
  const plan = await previewMcpOutlineWrite(owner, args)
  ensureReview(plan.reviewHash)
  const snapshotId = await useBackupStore.getState().createSnapshot(
    scope.projectId, getProjectCopy().text('/source_b5bcb3c79f82a37b6a99ceee'), 'manual', project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) },
  )
  const review: ReviewedOutlineWrite = {
    assertBefore: async () => {
      const transaction = Dexie.currentTransaction!
      guardMcpTransaction(auth, transaction)
      await assertMcpEditableNovel(auth, owner, transaction)
      ensureReview((await buildReview(owner, args)).reviewHash)
    },
    verifyAfter: async (outlineChange) => {
      const { rows, expectedRevision } = await readMcpOutlineTree(owner)
      const byId = new Map(rows.map(row => [row.id!, row]))
      if (outlineChange.changedNodeIds.some(id => !byId.has(id)) || outlineChange.removedNodeIds.some(id => byId.has(id))) {
        throw new ProjectCopyError('/source_75bba9b671a379b08ea8c744', 'The saved outline did not match the native operation.')
      }
      if (args.change.type === 'add' || args.change.type === 'edit') {
        const saved = byId.get(outlineChange.changedNodeIds[0])
        if (saved?.title !== args.change.title || saved.summary !== args.change.summary) throw new ProjectCopyError('/source_86627fdd75fe51807f84857c', 'The reviewed outline text was not saved.')
      }
      if (args.change.type === 'clear-volume-chapters') {
        const removed = new Set(outlineChange.removedNodeIds)
        if (!byId.has(args.change.nodeId) || removed.size !== plan.deletionRoots.length || plan.deletionRoots.some(id => !removed.has(id))) {
          throw new ProjectCopyError('/source_62d5f3a6c54faf4b424f1aed', 'The selected volume did not clear its reviewed chapters.')
        }
        const [remainingChapters, remainingDetails] = await Promise.all([
          db.chapters.where('outlineNodeId').anyOf(plan.deletionRoots).count(),
          db.detailedOutlines.where('outlineNodeId').anyOf(plan.deletionRoots).count(),
        ])
        if (remainingChapters || remainingDetails) throw new ProjectCopyError('/source_d95ab77cf69d13b5c8e02eb5', 'The reviewed manuscripts or scene outlines remain in the project.')
      }
      const changedRecords = outlineChange.changedNodeIds.length + outlineChange.removedNodeIds.length
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords, changeCount: changedRecords,
        postStateHash: expectedRevision, outlineChange,
      })
    },
  }
  const api = useOutlineStore.getState()
  const change = args.change
  switch (change.type) {
    case 'add':
      await api.addNode({ projectId: scope.projectId, parentId: change.parentId, type: change.kind, title: change.title,
        summary: change.summary, order: 0, ...(change.worldGroupId === undefined ? {} : { worldGroupId: change.worldGroupId }) }, scope, review)
      break
    case 'edit':
      await api.updateNode(change.nodeId, { title: change.title, summary: change.summary }, { scope, review })
      break
    case 'move':
      await api.moveNodeToParent(change.nodeId, change.parentId, change.position, scope, review)
      break
    case 'reorder':
      await api.reorderNodes(change.nodeIds, scope, review)
      break
    case 'remove':
    case 'clear-volume-chapters':
      await api.deleteNodes(plan.deletionRoots, scope, review)
      break
  }
  const actual = await recoverMcpOutlineWrite(owner, operationId)
  if (!actual || actual.snapshotId !== snapshotId) throw new ProjectCopyError('/source_0e4c1fde15d0486dcfae9477', 'The native outline result could not be verified.')
  return actual
}
