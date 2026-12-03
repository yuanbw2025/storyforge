import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { projectAdventurePlayerMapV1 } from '../adventure/player-runtime'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { textAdventureSceneMediaAssetKeysV1 } from '../product-production/first-interactive-resources'
import { resolveProductRuntimeSource } from '../product-production/preview-source'
import { recoverProductRuntimeCheckpointFromEventsV1 } from '../product/runtime-checkpoints'
import { branchProductRuntimeSession, createProductRuntimeCheckpoint, deleteProductRuntimeSession,
  readLatestSessionEventSequenceV1, verifyProductRuntimeCheckpoint } from '../product/runtime-core'
import type { ProductRuntimeCheckpoint, ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertSameAdventureSave, isSameAdventureHead, readAdventurePlayer, sameAdventureOwnerAndSource, type AdventurePlayerConsent } from './adventure-player'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { productMediaFilename } from './attachments'
import { listMcpRuntimeCheckpoints, recoverMcpRuntimeCheckpoint, summarizeMcpCheckpoint } from './runtime-checkpoints'

type Owner = WorkspaceOwnershipResolution
type Native = Awaited<ReturnType<typeof readAdventurePlayer>>
type Save = McpToolArguments['storyforge_adventure_player_checkpoint_save']
type Repair = McpToolArguments['storyforge_adventure_player_checkpoint_repair']
type Branch = McpToolArguments['storyforge_adventure_player_fork']
type Delete = McpToolArguments['storyforge_adventure_player_save_delete']
type Media = McpToolArguments['storyforge_adventure_player_media_read']

const changed = () => new McpActionError('conflict', 'The native adventure save, checkpoint, or visible media revision changed.')

function review({ summary }: Native, extra: Partial<AdventurePlayerConsent>): AdventurePlayerConsent {
  return { title: summary.title, location: summary.location.title, baseSequence: summary.baseSequence, ...extra }
}

async function requireHead(owner: Owner, input: Pick<Save, 'sessionId' | 'baseSequence' | 'baseStateHash'>) {
  const native = await readAdventurePlayer(owner, input.sessionId)
  if (!isSameAdventureHead(native.summary, input)) throw changed()
  return native
}

export async function getMcpAdventureMap(owner: Owner, sessionId: number) {
  const { manifest, state, summary } = await readAdventurePlayer(owner, sessionId)
  return { sessionId, baseSequence: summary.baseSequence, baseStateHash: summary.baseStateHash,
    regions: projectAdventurePlayerMapV1(manifest, state) }
}

function visibleMedia({ state, manifest, summary }: Native) {
  const assets = manifest.presentation?.assets ?? []
  const visible = new Set(state.narrative?.currentNodeKey ? textAdventureSceneMediaAssetKeysV1(manifest, state.narrative.currentNodeKey) : [])
  const portrait = manifest.adventure.version === 2 && assets.find(asset => asset.kind === 'character-pose' || asset.kind === 'character-expression')
  if (portrait) visible.add(portrait.assetKey)
  return { sessionId: summary.sessionId, runtimeSourceHash: summary.runtimeSourceHash, baseSequence: summary.baseSequence,
    baseStateHash: summary.baseStateHash, assets: assets.filter(asset => visible.has(asset.assetKey)).map(asset => ({ assetKey: asset.assetKey,
      kind: asset.kind, name: asset.name, mimeType: asset.mimeType, byteSize: asset.byteSize, assetHash: asset.blobContentHash })) }
}

export async function listMcpAdventureMedia(owner: Owner, sessionId: number) {
  return visibleMedia(await readAdventurePlayer(owner, sessionId))
}

export async function previewMcpAdventureMedia(owner: Owner, input: Media) {
  const native = await requireHead(owner, input)
  const current = visibleMedia(native)
  const asset = current.assets.find(row => row.assetKey === input.assetKey)
  if (!asset) throw mcpUnavailable()
  if (current.runtimeSourceHash !== input.runtimeSourceHash || asset.assetHash !== input.assetHash) throw changed()
  return { native, asset, review: review(native, { target: asset.name, detail: asset.mimeType }) }
}

export async function readMcpAdventureMedia(owner: Owner, auth: McpAuthorization, input: Media) {
  const { native, asset } = await previewMcpAdventureMedia(owner, input)
  const lease = await resolveProductRuntimeSource({ scope: owner.scope, source: native.source.source })
  try {
    if (lease.runtimeSourceHash !== input.runtimeSourceHash) throw changed()
    const blob = await lease.mediaResolver.read(asset.assetKey)
    if (blob.size !== asset.byteSize || blob.type !== asset.mimeType) throw changed()
    await previewMcpAdventureMedia(await readAuthorizedWorkspace(auth), input)
    return { blob, asset, filename: productMediaFilename(asset.assetKey, asset.mimeType) }
  } finally { lease.mediaResolver.dispose() }
}

function checkpointLocator(row: ProductRuntimeCheckpoint) {
  const { id: checkpointId, sessionId, throughSequence, name } = row
  if (!checkpointId || !Number.isSafeInteger(throughSequence) || throughSequence < 0 || typeof name !== 'string' || !name.trim() || name.length > 200)
    throw mcpUnavailable()
  return { checkpointId, sessionId, throughSequence, name }
}

function listCheckpoint(row: ProductRuntimeCheckpoint) {
  try { return { ...summarizeMcpCheckpoint(row), malformed: false } }
  catch { return { ...checkpointLocator(row), checkpointHash: null, purpose: null, createdAt: null, malformed: true } }
}

export async function listMcpAdventureCheckpoints(owner: Owner, input: McpToolArguments['storyforge_adventure_player_checkpoint_list']) {
  const { session } = await readAdventurePlayer(owner, input.sessionId)
  return listMcpRuntimeCheckpoints(session, input.beforeCheckpointId, listCheckpoint)
}

async function readCheckpoint(session: ProductRuntimeSession, checkpointId: number) {
  const row = await db.productRuntimeCheckpoints.get(checkpointId)
  if (!row || row.sessionId !== session.id || row.projectId !== session.projectId ||
    (row.worldGroupId ?? null) !== (session.worldGroupId ?? null)) throw mcpUnavailable()
  return row
}

export async function inspectMcpAdventureCheckpoint(owner: Owner, input: McpToolArguments['storyforge_adventure_player_checkpoint_inspect']) {
  const native = await readAdventurePlayer(owner, input.sessionId)
  const checkpoint = await readCheckpoint(native.session, input.checkpointId)
  const verified = await verifyProductRuntimeCheckpoint(input.checkpointId)
  const locator = checkpointLocator(checkpoint)
  if (canonicalStringify(await readCheckpoint(native.session, input.checkpointId)) !== canonicalStringify(checkpoint)) throw changed()
  return { native, checkpoint, summary: { ...locator, verified, recoverable: !verified && locator.throughSequence <= native.state.lastSequence,
    expectedRevision: await hashCanonicalValue(checkpoint) } }
}

export async function previewMcpAdventureCheckpoint(owner: Owner, input: Save) {
  const native = await requireHead(owner, input)
  return { native, review: review(native, { target: input.name }) }
}

export async function previewMcpAdventureRepair(owner: Owner, input: Repair) {
  const current = await inspectMcpAdventureCheckpoint(owner, input)
  if (current.summary.expectedRevision !== input.expectedRevision || !current.summary.recoverable) throw changed()
  return { ...current, review: review(current.native, { target: current.checkpoint.name, baseSequence: current.summary.throughSequence }) }
}

export async function recoverMcpAdventureCheckpoint(owner: Owner, sessionId: number, operationId: string) {
  const { session } = await readAdventurePlayer(owner, sessionId)
  return recoverMcpRuntimeCheckpoint(session, operationId)
}

export async function saveMcpAdventureCheckpoint(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const { native } = await previewMcpAdventureCheckpoint(owner, input)
  const checkpoint = await createProductRuntimeCheckpoint({ sessionId: input.sessionId, name: input.name, throughSequence: input.baseSequence }, {
    commandId: operationId, expectedStateHash: input.baseStateHash, assertCurrent: async current => {
      assertSameAdventureSave(current, native.session)
      await assertWorkspaceCommitAuthority(auth)
    },
  })
  const result = await recoverMcpAdventureCheckpoint(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.checkpointId !== checkpoint.id) throw Error('The native adventure checkpoint could not be verified.')
  return result
}

export async function repairMcpAdventureCheckpoint(owner: Owner, auth: McpAuthorization, input: Repair, operationId: string) {
  const { native, checkpoint } = await previewMcpAdventureRepair(owner, input)
  const repaired = await recoverProductRuntimeCheckpointFromEventsV1(input.checkpointId, { damagedSource: checkpoint, commandId: operationId,
    assertCurrent: async current => { assertSameAdventureSave(current, native.session); await assertWorkspaceCommitAuthority(auth) } })
  const result = await recoverMcpAdventureCheckpoint(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.checkpointId !== repaired.checkpoint.id) throw Error('The recovered adventure checkpoint could not be verified.')
  return result
}

export async function previewMcpAdventureFork(owner: Owner, input: Branch) {
  const source = input.source
  if (source.kind === 'head') {
    const native = await requireHead(owner, { ...source, sessionId: input.sessionId })
    return { native, through: native.summary.baseSequence, checkpoint: undefined, review: review(native, { target: input.title }) }
  }
  const native = await readAdventurePlayer(owner, input.sessionId)
  const checkpoint = await readCheckpoint(native.session, source.checkpointId)
  if (checkpoint.stateHash !== source.checkpointHash || !await verifyProductRuntimeCheckpoint(source.checkpointId) ||
    canonicalStringify(await readCheckpoint(native.session, source.checkpointId)) !== canonicalStringify(checkpoint)) throw changed()
  return { native, checkpoint, through: checkpoint.throughSequence,
    review: review(native, { target: input.title, baseSequence: checkpoint.throughSequence, detail: checkpoint.name }) }
}

const branchSeed = (operationId: string) => 'mcp-adventure-branch:' + operationId

export async function recoverMcpAdventureFork(owner: Owner, sessionId: number, operationId: string) {
  const { session: parent } = await readAdventurePlayer(owner, sessionId)
  const rows = await db.productRuntimeSessions.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.seed === branchSeed(operationId) && row.parentSessionId === sessionId).toArray()
  if (rows.length !== 1 || rows[0].id == null) return undefined
  const { session } = await readAdventurePlayer(owner, rows[0].id)
  if (!sameAdventureOwnerAndSource(session, parent)) return undefined
  return { sessionId: session.id, title: session.title, runtimeSourceHash: session.runtimeSourceHash,
    parentSessionId: sessionId, parentThroughSequence: session.parentThroughSequence }
}

export async function forkMcpAdventureSave(owner: Owner, auth: McpAuthorization, input: Branch, operationId: string) {
  const { native, checkpoint, through } = await previewMcpAdventureFork(owner, input)
  const child = await branchProductRuntimeSession({ parentSessionId: input.sessionId, throughSequence: through,
    title: input.title, seed: branchSeed(operationId) }, async current => {
    assertSameAdventureSave(current, native.session)
    await assertWorkspaceCommitAuthority(auth)
    if (checkpoint) {
      if (canonicalStringify(await readCheckpoint(current, checkpoint.id!)) !== canonicalStringify(checkpoint)) throw changed()
    } else if (await readLatestSessionEventSequenceV1(input.sessionId) !== through) throw changed()
  })
  const result = await recoverMcpAdventureFork(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.sessionId !== child.id || result.parentThroughSequence !== through) throw Error('The native adventure branch could not be verified.')
  return result
}

function deletionRevision(native: Native, session: ProductRuntimeSession, children: ProductRuntimeSession[]) {
  const links = children.map(child => {
    if (child.id == null || child.parentSessionId !== session.id || !sameAdventureOwnerAndSource(child, session)) throw mcpUnavailable()
    return { sessionId: child.id, through: child.parentThroughSequence }
  }).sort((left, right) => left.sessionId - right.sessionId)
  return hashCanonicalValue({ session, baseSequence: native.summary.baseSequence, baseStateHash: native.summary.baseStateHash, links })
}

export async function getMcpAdventureSaveRemoval(owner: Owner, sessionId: number) {
  const native = await readAdventurePlayer(owner, sessionId)
  const children = await db.productRuntimeSessions.where('parentSessionId').equals(sessionId).toArray()
  return { native, summary: { sessionId, title: native.session.title, childCount: children.length, baseSequence: native.summary.baseSequence,
    expectedRevision: await deletionRevision(native, native.session, children) } }
}

export async function previewMcpAdventureSaveRemoval(owner: Owner, input: Delete) {
  const current = await getMcpAdventureSaveRemoval(owner, input.sessionId)
  if (current.summary.expectedRevision !== input.expectedRevision) throw changed()
  return { ...current, review: review(current.native, { branchCount: current.summary.childCount }) }
}

export async function recoverMcpAdventureSaveRemoval(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const removed = proof?.receipt.adventureSaveRemoval
  return proof && removed ? { ...removed, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash } : undefined
}

export async function removeMcpAdventureSave(owner: Owner, auth: McpAuthorization, input: Delete, operationId: string) {
  const { native } = await previewMcpAdventureSaveRemoval(owner, input)
  let snapshotId: number
  try {
    snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '删除文字冒险存档前', 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  } catch {
    await readAuthorizedWorkspace(auth)
    throw new McpActionError('conflict', 'StoryForge could not create a verified workspace backup. The original adventure save is intact.')
  }
  await deleteProductRuntimeSession(input.sessionId, {
    verify: async (current, children, tx) => {
      assertSameAdventureSave(current, native.session)
      await assertWorkspaceCommitAuthority(auth, tx)
      if (await readLatestSessionEventSequenceV1(input.sessionId, tx) !== native.summary.baseSequence ||
        await deletionRevision(native, current, children) !== input.expectedRevision) throw changed()
    },
    record: async (detachedSessionIds, tx) => {
      const actual = { sessionId: input.sessionId, title: native.session.title, detachedSessionIds: [...detachedSessionIds].sort((a, b) => a - b) }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: await hashCanonicalValue(actual),
        changedRecords: 1 + detachedSessionIds.length, changeCount: 1, adventureSaveRemoval: actual }, tx)
    },
  })
  const result = await recoverMcpAdventureSaveRemoval(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw Error('The native adventure save removal receipt could not be verified.')
  return result
}
