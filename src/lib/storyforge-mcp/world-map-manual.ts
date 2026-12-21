import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 as hashRevision } from '../agent/run/hash'
import { db } from '../db/schema'
import type { SnapshotAuthorEditReceiptV1 } from '../types/snapshot'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1 } from '../workspace/scope'
import { applyWorldNodeChange, planWorldNodeRemoval, readWorldMapConfiguration, type SavedWorldNode, type WorldNodeChange } from '../world-map/authoring-commands'
import { indicateMapChanged } from '../world-map/update-events'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { mapMcpRevision, readMcpMapTree, worldMapMcpPath } from './world-map'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_world_map_manual_change']
type MapReceipt = NonNullable<SnapshotAuthorEditReceiptV1['worldMapManualChange']>

export type McpWorldMapManualReview = {
  action: Input['change']['action']
  name: string
  priorName?: string
  parentName?: string
  groupName?: string
  previousScale?: number
  kmPerPixel?: number
  subtree?: { id: number; name: string }[]
  portalSources?: { id: number; name: string }[]
}

function stale() {
  return new McpActionError('conflict', new ProjectCopyText('/source_c013bd98b27d925c2afa211b', 'The saved map, its tree or the reviewed portal references changed. Review the current version.'))
}

function nodeSummary({ id, name }: SavedWorldNode) { return { id, name } }

async function readGroup(owner: Owner, groupId: number | null, transaction?: Transaction) {
  if (groupId == null) return undefined
  const group = await (transaction?.table(db.worldGroups.name) ?? db.worldGroups).get(groupId)
  const valid = transaction
    ? await assertWorkContentRevisionRowInTransactionV1(transaction, owner.scope, 'worldGroups', group, { owner: 'world' })
    : await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' })
  if (!group || !valid) throw mcpUnavailable()
  return group
}

async function planChange(owner: Owner, { expectedRevision, change }: Input, transaction?: Transaction) {
  const tree = await readMcpMapTree(owner, transaction)
  const { action } = change
  if (action === 'create-node') {
    if (tree.treeRevision !== expectedRevision) throw stale()
    const worldGroupId = change.worldGroupId ?? null
    if (tree.enabled !== (worldGroupId != null)) throw mcpUnavailable()
    const group = await readGroup(owner, worldGroupId, transaction)
    const parent = tree.visible.find(node => node.id === change.parentId)
    if (change.parentId != null && (!parent || (parent.worldGroupId ?? null) !== worldGroupId)) throw mcpUnavailable()
    const sortOrder = tree.visible.filter(node => node.parentId === change.parentId && (node.worldGroupId ?? null) === worldGroupId).length
    const nativeChange: WorldNodeChange = { kind: 'create', data: { projectId: owner.scope.projectId, parentId: change.parentId,
      worldGroupId, name: change.name, description: '', icon: parent ? '🌀' : '🌍', sortOrder } }
    const review: McpWorldMapManualReview = { action, name: change.name, parentName: parent?.name, groupName: group?.name }
    return { nativeChange, review, worldGroupId, approvalHash: hashRevision({ expectedRevision, nativeChange, group }) }
  }

  const node = tree.visible.find(row => row.id === change.worldNodeId)
  if (!node) throw mcpUnavailable()
  if (mapMcpRevision(node) !== expectedRevision) throw stale()
  const worldGroupId = node.worldGroupId ?? null
  const group = await readGroup(owner, worldGroupId, transaction)
  const review: McpWorldMapManualReview = { action, name: node.name, groupName: group?.name }
  let nativeChange: WorldNodeChange
  let removal: ReturnType<typeof planWorldNodeRemoval> | undefined
  if (action === 'remove-node') {
    removal = planWorldNodeRemoval(tree.all, node)
    review.subtree = removal.subtree.map(nodeSummary)
    review.portalSources = removal.portals.map(({ source }) => nodeSummary(source))
    nativeChange = { kind: 'delete', id: node.id }
  } else if (action === 'rename-node') {
    if (change.name === node.name) throw new McpActionError('invalid_input', new ProjectCopyText('/source_869478b0e5c622fc6392ca2c', 'The world node already has that name.'))
    review.priorName = node.name
    review.name = change.name
    nativeChange = { kind: 'update', id: node.id, patch: { name: change.name } }
  } else {
    if (change.action === 'scale') {
      review.previousScale = readWorldMapConfiguration(node)?.kmPerPixel
      review.kmPerPixel = change.kmPerPixel
      if (review.previousScale === review.kmPerPixel) throw new McpActionError('invalid_input', new ProjectCopyText('/source_7f6332a6ee5da4f323038cba', 'The saved map already has that manual scale.'))
    }
    nativeChange = { kind: 'config', id: node.id, change: change.action === 'scale'
      ? { action: 'scale', kmPerPixel: change.kmPerPixel } : { action: 'regenerate' } }
  }
  return { nativeChange, review, worldGroupId, removal, approvalHash: hashRevision({ nativeChange, node, group, removal }) }
}

export async function previewMcpWorldMapManual(owner: Owner, input: Input) {
  const { review, approvalHash } = await planChange(owner, input)
  return { review, approvalHash }
}

export async function recoverMcpWorldMapManual(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.worldMapManualChange) return undefined
  return { ...proof.receipt.worldMapManualChange, snapshotId: proof.snapshotId, revision: proof.receipt.postStateHash, path: worldMapMcpPath(owner) }
}

export async function applyMcpWorldMapManual(owner: Owner, auth: McpAuthorization, input: Input, operationId: string, approvalHash: string) {
  const plan = await planChange(owner, input)
  if (plan.approvalHash !== approvalHash) throw stale()
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_1c1ac5220b11418000ead757'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const { action } = input.change
  await applyWorldNodeChange(scope, plan.nativeChange, {
    tables: [db.worldGroups, db.snapshots],
    async assertCurrent(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await planChange(owner, input, transaction)).approvalHash !== approvalHash) throw stale()
    },
    async recordAfter({ nodeId, deletedNodeIds, updatedPortalNodeIds }, transaction) {
      const tree = await readMcpMapTree(owner, transaction)
      const affected = new Set(deletedNodeIds)
      const node = tree.visible.find(row => row.id === nodeId)
      if (action === 'remove-node' ? node || !affected.has(nodeId) || tree.all.some(row => affected.has(row.id)) : !node) {
        throw new ProjectCopyError('/source_1ebc47104fee606d006fb68f', 'The native world map change could not be read back.')
      }
      if (plan.nativeChange.kind === 'create' && node) {
        const { parentId, name, sortOrder } = plan.nativeChange.data
        if (node.parentId !== parentId || node.name !== name || node.sortOrder !== sortOrder
          || (node.worldGroupId ?? null) !== plan.worldGroupId) throw new ProjectCopyError('/source_9a8feb6ab3fa4d4532c88583', 'The created world node differs from the approved node.')
      }
      if (input.change.action === 'rename-node' && node?.name !== input.change.name) {
        throw new ProjectCopyError('/source_2271effbf191a2ed52182410', 'The native world node name could not be read back.')
      }
      if (plan.removal && (plan.removal.subtree.length !== deletedNodeIds.length
        || plan.removal.subtree.some(source => !affected.has(source.id)) || plan.removal.portals.length !== updatedPortalNodeIds.length
        || plan.removal.portals.some(({ source, portalsJSON }) =>
          tree.all.find(item => item.id === source.id)?.portalsJSON !== portalsJSON))) {
        throw new ProjectCopyError('/source_b40a9a478ae944fcb7c7b7de', 'The native world subtree or its incoming portals could not be read back.')
      }
      const config = node && readWorldMapConfiguration(node)
      const receipt: MapReceipt = { action, worldNodeId: nodeId, worldGroupId: plan.worldGroupId, deletedNodeIds, updatedPortalNodeIds }
      if (action === 'regenerate') {
        if (!config?.seed) throw new ProjectCopyError('/source_baee9ed01ec5c9cd9d72272e', 'The native procedural seed could not be read back.')
        receipt.seed = config.seed
      }
      if (input.change.action === 'scale') {
        if (config?.kmPerPixel !== input.change.kmPerPixel) throw new ProjectCopyError('/source_46804b403c53191e60df5551', 'The native map scale could not be read back.')
        receipt.kmPerPixel = config.kmPerPixel
      }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId,
        worldMapManualChange: receipt, changedRecords: node ? 1 : deletedNodeIds.length + updatedPortalNodeIds.length,
        changeCount: 1, postStateHash: node ? mapMcpRevision(node) : tree.treeRevision }, transaction)
    },
  })
  const saved = await recoverMcpWorldMapManual(owner, operationId)
  if (saved?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_24e8316e0eba4ceb952c2697', 'The native world map change receipt could not be verified.')
  indicateMapChanged(owner.scope.projectId)
  return saved
}
