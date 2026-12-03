import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { resolveProductRuntimeSource } from '../product-production/preview-source'
import { deleteProductRuntimeSession, readLatestSessionEventSequenceV1 } from '../product/runtime-core'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertSameTownSave, readTown, type TownPlayerConsent } from './town-player'

type Owner = WorkspaceOwnershipResolution
type Native = Awaited<ReturnType<typeof readTown>>
type Delete = McpToolArguments['storyforge_town_player_save_delete']
type Media = McpToolArguments['storyforge_town_player_media_read']

const changed = () => new McpActionError('conflict', 'The native town save, branch links, or immutable media revision changed.')

function consent(native: Native, action: string, extra?: Partial<TownPlayerConsent>): TownPlayerConsent {
  const { title, day, slot, baseSequence } = native.summary
  return { title, day, slot, baseSequence, action, ...extra }
}

function childLinks(native: Native, children: ProductRuntimeSession[]) {
  const { session } = native
  return children.map(row => {
    if (row.id == null || row.parentSessionId !== session.id || row.projectId !== session.projectId || row.worldId !== session.worldId ||
      row.workId !== session.workId || row.kind !== 'ai-town' || row.runtimeSourceHash !== session.runtimeSourceHash) throw mcpUnavailable()
    return { sessionId: row.id, through: row.parentThroughSequence }
  }).sort((left, right) => left.sessionId - right.sessionId)
}

function deletionRevision(native: Native, session: ProductRuntimeSession, children: ProductRuntimeSession[]) {
  return hashCanonicalValue({ sessionId: native.summary.sessionId, sourceHash: session.runtimeSourceHash, status: session.status,
    title: session.title, updatedAt: session.updatedAt, baseSequence: native.summary.baseSequence, baseStateHash: native.summary.baseStateHash,
    children: childLinks(native, children) })
}

export async function getMcpTownSaveRemoval(owner: Owner, sessionId: number) {
  const native = await readTown(owner, sessionId)
  const children = await db.productRuntimeSessions.where('parentSessionId').equals(sessionId).toArray()
  const childCount = childLinks(native, children).length
  return { native, summary: { sessionId, title: native.session.title, childCount, baseSequence: native.summary.baseSequence,
    expectedRevision: await deletionRevision(native, native.session, children) } }
}

export async function previewMcpTownSaveRemoval(owner: Owner, input: Delete) {
  const current = await getMcpTownSaveRemoval(owner, input.sessionId)
  if (current.summary.expectedRevision !== input.expectedRevision) throw changed()
  return { ...current, review: consent(current.native, 'remove-save', { branchCount: current.summary.childCount }) }
}

export async function recoverMcpTownSaveRemoval(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const removed = proof?.receipt.townSaveRemoval
  return proof && removed ? { ...removed, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash } : undefined
}

export async function removeMcpTownSave(owner: Owner, auth: McpAuthorization, input: Delete, operationId: string) {
  const { native } = await previewMcpTownSaveRemoval(owner, input)
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '删除 AI 小镇存档前', 'manual', owner.project.workspaceUid,
    { assertCommitAuthority })
  await deleteProductRuntimeSession(input.sessionId, {
    verify: async (session, children, transaction) => {
      assertSameTownSave(session, native.session)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (await readLatestSessionEventSequenceV1(input.sessionId, transaction) !== native.summary.baseSequence ||
        await deletionRevision(native, session, children) !== input.expectedRevision) throw changed()
    },
    record: async (detachedSessionIds, transaction) => {
      const actual = { sessionId: input.sessionId, title: native.session.title, detachedSessionIds: [...detachedSessionIds].sort((a, b) => a - b) }
      const postStateHash = await hashCanonicalValue(actual)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash,
        changedRecords: 1 + detachedSessionIds.length, changeCount: 1, townSaveRemoval: actual }, transaction)
    },
  })
  const result = await recoverMcpTownSaveRemoval(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw Error('The native town save removal receipt could not be verified.')
  return result
}

export async function listMcpTownMedia(owner: Owner, sessionId: number) {
  const { source, session } = await readTown(owner, sessionId)
  const assets = source.runtimePackage.version === 1 ? source.runtimePackage.presentation?.assets ?? [] : []
  return { sessionId, runtimeSourceHash: session.runtimeSourceHash, assets: assets.map(asset => ({ assetKey: asset.assetKey,
    kind: asset.kind, name: asset.name, mimeType: asset.mimeType, byteSize: asset.byteSize, assetHash: asset.blobContentHash,
    characterTag: asset.characterTag, sceneTag: asset.sceneTag })) }
}

export async function previewMcpTownMedia(owner: Owner, input: Media) {
  const listed = await listMcpTownMedia(owner, input.sessionId)
  const asset = listed.assets.find(row => row.assetKey === input.assetKey)
  if (!asset) throw mcpUnavailable()
  if (input.runtimeSourceHash !== listed.runtimeSourceHash || input.assetHash !== asset.assetHash) throw changed()
  const native = await readTown(owner, input.sessionId)
  if (input.runtimeSourceHash !== native.session.runtimeSourceHash) throw changed()
  return { native, asset, review: consent(native, 'media', { target: asset.name, detail: asset.mimeType }) }
}

const mediaExtensions: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'audio/mpeg': 'mp3',
  'audio/wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'video/mp4': 'mp4' }

export function townMediaFilename(assetKey: string, mimeType: string) {
  return `${assetKey.replace(/[^a-zA-Z0-9._-]/g, '_')}.${mediaExtensions[mimeType] ?? 'bin'}`
}

export async function readMcpTownMedia(owner: Owner, input: Media) {
  const { native, asset } = await previewMcpTownMedia(owner, input)
  const resolved = await resolveProductRuntimeSource({ scope: owner.scope, source: native.source.source })
  try {
    if (resolved.runtimeSourceHash !== input.runtimeSourceHash) throw changed()
    const blob = await resolved.mediaResolver.read(asset.assetKey)
    if (blob.size !== asset.byteSize || blob.type !== asset.mimeType) throw changed()
    return { blob, asset, filename: townMediaFilename(asset.assetKey, asset.mimeType) }
  } finally { resolved.mediaResolver.dispose() }
}
