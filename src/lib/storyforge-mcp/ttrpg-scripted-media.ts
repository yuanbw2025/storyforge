import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { resolveProductRuntimeSource } from '../product-production/preview-source'
import { cancelTtrpgRuntimeAssetRequestV1, inspectConfiguredTtrpgRuntimeImageV1, readTtrpgRuntimeMediaBlobV1,
  readVisibleTtrpgRuntimeMediaRequestsV1, requestConfiguredTtrpgRuntimeAssetV1, retryConfiguredTtrpgRuntimeAssetRequestV1,
  type TtrpgRuntimeMediaAuthorityV1, type VisibleTtrpgRuntimeMediaRequestV1 } from '../ttrpg/runtime-media'
import { readRuntimeMediaAccounting } from '../ttrpg/runtime-media-attempt-accounting'
import type { TtrpgViewerProjectionV1 } from '../ttrpg/viewer-projection'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { productMediaFilename } from './attachments'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { projectMcpScriptedTable, readMcpScriptedTableSeat, scriptedTableCommitAuthority, type ScriptedTableReview } from './ttrpg-scripted'

type Owner = WorkspaceOwnershipResolution
type Listing = McpToolArguments['storyforge_ttrpg_scripted_media_list']
type Read = McpToolArguments['storyforge_ttrpg_scripted_media_read']
type Change = McpToolArguments['storyforge_ttrpg_scripted_media_change']
type TableSeat = Awaited<ReturnType<typeof readMcpScriptedTableSeat>>
type Slot = NonNullable<TtrpgViewerProjectionV1['media']>['slots'][number]
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_955bf790dfc65d90fd3077c6', 'The exact scripted tabletop media slot or request changed.'))
export type ScriptedMediaWitness = Pick<Change, 'sessionId' | 'seat' | 'runtimeSourceHash' | 'baseSequence'> & {
  kind: Change['change']['kind']; slotKey: string; requestKey: string; requestId?: number
}
const mediaCommandKey = (id: string) => `mcp.media.${id}`
const mediaLeaseId = (id: string) => id.slice('op_'.length)

function originalForSlot(table: TableSeat['table'], slot: Slot) {
  if (slot.status !== 'available' || !slot.assetKey) return undefined
  if (slot.runtimeAsset) return { source: 'runtime' as const, assetKey: slot.assetKey, contentHash: slot.runtimeAsset.contentHash }
  if (slot.requestKey) return undefined
  const asset = table.runtimePackage.presentation?.assets.find(row => row.assetKey === slot.assetKey)
  if (!asset) return undefined
  return { source: 'frozen' as const, assetKey: asset.assetKey, contentHash: asset.blobContentHash ?? asset.contentHash,
    byteSize: asset.byteSize, mimeType: asset.mimeType }
}

function summarizeRequest(row: VisibleTtrpgRuntimeMediaRequestV1) {
  return { id: row.id, slotKey: row.slotKey, requestKey: row.requestKey, revision: row.revision, status: row.status,
    attemptCount: row.attemptCount, maximumAttempts: row.maximumAttempts, canResume: row.canResume, canRetry: row.canRetry,
    hasUnresolvedAttempt: row.hasUnresolvedAttempt, lastErrorCode: row.lastErrorCode,
    estimatedCostUsd: row.estimatedCostUsd, costReservationUsd: row.costReservationUsd, actualCostUsd: row.actualCostUsd,
    requestedAtSequence: row.requestedAtSequence, terminalEventSequence: row.terminalEventSequence, contentHash: row.mediaContentHash }
}

async function visibleMedia(owner: Owner, input: Listing) {
  const access = await readMcpScriptedTableSeat(owner, input, input)
  const { table, seat } = access
  const media = projectMcpScriptedTable(table, table.state, seat).media
  return { ...access, media }
}

export async function prepareMcpScriptedMediaList(owner: Owner, input: Listing) {
  const { table, seat, review, media } = await visibleMedia(owner, input)
  const requests = media?.slots.length && table.campaign.mediaManifest
    ? await readVisibleTtrpgRuntimeMediaRequestsV1({ sessionId: input.sessionId, viewerKey: seat.viewerKey }) : []
  const listing = { sessionId: input.sessionId, role: input.seat.role, baseSequence: table.summary.baseSequence,
    generatedCount: media?.generatedCount ?? 0, maximumGeneratedAssets: media?.maximumGeneratedAssets ?? 0,
    slots: (media?.slots ?? []).map(slot => ({ slotKey: slot.slotKey, kind: slot.kind, targetRef: slot.targetRef, status: slot.status,
      altText: slot.altText, fallbackText: slot.fallbackText, lastErrorCode: slot.lastErrorCode,
      requestKey: slot.requestKey, original: originalForSlot(table, slot) ?? null })), requests: requests.map(summarizeRequest) }
  return { listing, review: { ...review('media-list'), evidenceHash: await hashCanonicalValue(listing) } }
}

export async function prepareMcpScriptedMediaRead(owner: Owner, input: Read) {
  const { table, seat, review, media } = await visibleMedia(owner, input)
  const slot = media?.slots.find(row => row.slotKey === input.slotKey)
  const original = slot && originalForSlot(table, slot)
  if (!slot || !original) throw mcpUnavailable()
  if (original.contentHash !== input.contentHash) throw changed()
  return { table, seat, slot, original, review: { ...review('media-read'), detail: slot.altText,
    text: [slot.slotKey, original.mimeType, original.contentHash].filter(Boolean).join('\n'), evidenceHash: original.contentHash } }
}

export async function readMcpScriptedMedia(owner: Owner, auth: McpAuthorization, input: Read, approved: ScriptedTableReview) {
  const prepared = await prepareMcpScriptedMediaRead(owner, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(approved)) throw changed()
  const { table, seat, slot, original } = prepared
  let blob: Blob
  if (slot.runtimeAsset) {
    blob = await readTtrpgRuntimeMediaBlobV1({ scope: owner.scope, sessionId: input.sessionId, viewerKey: seat.viewerKey, runtimeAsset: slot.runtimeAsset })
  } else {
    const frozen = await resolveProductRuntimeSource({ scope: owner.scope, source: table.source })
    try {
      if (frozen.runtimeSourceHash !== input.runtimeSourceHash) throw changed()
      blob = await frozen.mediaResolver.read(original.assetKey)
      if (blob.size !== original.byteSize || blob.type !== original.mimeType) throw changed()
    } finally { frozen.mediaResolver.dispose() }
  }
  if (!blob.type.startsWith('image/')) throw mcpUnavailable()
  const checked = await prepareMcpScriptedMediaRead(await readAuthorizedWorkspace(auth), input)
  if (canonicalStringify(checked.review) !== canonicalStringify(approved)) throw changed()
  return { blob, filename: productMediaFilename(original.assetKey, blob.type), asset: {
    slotKey: slot.slotKey, ...original, byteSize: blob.size, mimeType: blob.type,
  } }
}

export async function prepareMcpScriptedMediaChange(owner: Owner, input: Change) {
  const { table, seat, review, media } = await visibleMedia(owner, input)
  const { change, sessionId } = input
  const manifest = table.campaign.mediaManifest
  if (!manifest || !media || table.session.status !== 'active') throw mcpUnavailable()
  const requests = await readVisibleTtrpgRuntimeMediaRequestsV1({ sessionId, viewerKey: seat.viewerKey })
  const request = change.kind === 'generate' ? undefined : requests.find(row => row.id === change.requestId)
  const slot = media.slots.find(row => row.slotKey === (change.kind === 'generate' ? change.slotKey : request?.slotKey))
  if (!slot) throw mcpUnavailable()
  if (change.kind === 'generate') {
    const definition = manifest.slots.find(row => row.slotKey === change.slotKey)
    if (!definition || !manifest.runtimePolicy.enabled || manifest.runtimePolicy.networkPolicy === 'disabled'
      || media.generatedCount >= media.maximumGeneratedAssets || change.maximumCostUsd > manifest.runtimePolicy.maximumSessionCostUsd
      || (slot.status !== 'placeholder' && slot.status !== 'cancelled')) throw changed()
    if (['character-portrait', 'character-expression', 'token'].includes(slot.kind)
      && table.rows.some(row => row.actorKey === definition.targetRef && !row.consent.generatedPortraitAllowed)) throw mcpUnavailable()
  } else {
    if (!request || (seat.role !== 'gm' && request.requesterViewerKey !== seat.viewerKey)) throw mcpUnavailable()
    if (request.revision !== change.expectedRevision || slot.requestKey !== request.requestKey
      || (change.kind === 'retry' && !request.canRetry) || (change.kind === 'resume' && !request.canResume)
      || (change.kind === 'cancel' && request.status !== 'queued' && request.status !== 'failed')) throw changed()
  }
  if (change.kind !== 'cancel' && table.product.safety.status !== 'active') throw changed()
  const maximumCostUsd = change.kind === 'generate' ? change.maximumCostUsd
    : Math.min(request?.costReservationUsd ?? 0, manifest.runtimePolicy.maximumSessionCostUsd)
  const provider = change.kind === 'cancel' ? undefined : await inspectConfiguredTtrpgRuntimeImageV1({ sessionId, maximumRequestCostUsd: maximumCostUsd })
    .catch(() => { throw new McpActionError('not_available', new ProjectCopyText('/source_3d5ba6f4392fc6ed4eeb20bb', 'The native tabletop has no configured image service for this request.')) })
  if (provider && request && provider.adapterId !== request.adapterId) throw changed()
  const exact = { slotKey: slot.slotKey, request: request && summarizeRequest(request), provider, change }
  const text = [slot.slotKey, provider?.adapterId, provider && `${maximumCostUsd} USD`, change.kind === 'generate' && change.promptAddition]
    .filter(Boolean).join('\n')
  return { table, seat, slot, request, provider, review: { ...review(`media-${change.kind}`), detail: slot.altText, text,
    evidenceHash: await hashCanonicalValue(exact) } }
}

export async function recoverMcpScriptedMediaChange(owner: Owner, operationId: string, witness: ScriptedMediaWitness) {
  const { table, seat } = await readMcpScriptedTableSeat(owner, witness)
  if (table.session.runtimeSourceHash !== witness.runtimeSourceHash) throw changed()
  const rows = await readVisibleTtrpgRuntimeMediaRequestsV1({ sessionId: witness.sessionId, viewerKey: seat.viewerKey })
  const row = rows.find(item => item.slotKey === witness.slotKey && item.requestKey === witness.requestKey
    && (witness.requestId == null || item.id === witness.requestId))
  if (!row || (seat.role !== 'gm' && row.requesterViewerKey !== seat.viewerKey)) return undefined
  const commandKey = mediaCommandKey(operationId)
  if (witness.kind === 'resume') {
    const leaseId = mediaLeaseId(operationId)
    const actual = await db.ttrpgRuntimeAssetRequests.get(row.id!)
    if (!actual || actual.revision !== row.revision || actual.sessionId !== witness.sessionId
      || (actual.processorLeaseId !== leaseId && !readRuntimeMediaAccounting(actual)?.attempts.some(attempt => attempt.dispatchKey === leaseId))) return undefined
    return { sessionId: witness.sessionId, request: summarizeRequest(row), head: table.summary }
  }
  const commandId = witness.kind === 'generate' ? `media.request.${witness.requestKey}` : commandKey
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([witness.sessionId, commandId]).first()
  if (event?.type !== (witness.kind === 'cancel' ? 'ttrpg.media.cancelled' : 'ttrpg.media.requested')
    || event.sequence !== witness.baseSequence + 1 || event.targetKey !== witness.slotKey) return undefined
  const { requestKey, slotKey } = JSON.parse(event.payloadJson)
  if (requestKey !== row.requestKey || slotKey !== row.slotKey) return undefined
  return { sessionId: witness.sessionId, eventSequence: event.sequence, request: summarizeRequest(row), head: table.summary }
}

export async function executeMcpScriptedMediaChange(owner: Owner, auth: McpAuthorization, input: Change, operationId: string, approved: ScriptedTableReview,
  bind: (witness: ScriptedMediaWitness) => Promise<void>) {
  const { table, seat, slot, request, provider, review } = await prepareMcpScriptedMediaChange(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const { change, sessionId } = input
  const commandKey = mediaCommandKey(operationId)
  const requestKey = request?.requestKey ?? commandKey
  const witness = { sessionId, seat: input.seat, runtimeSourceHash: input.runtimeSourceHash, baseSequence: input.baseSequence,
    kind: change.kind, requestKey, requestId: request?.id, slotKey: slot.slotKey }
  await bind(witness)
  const authority: TtrpgRuntimeMediaAuthorityV1 = { commandKey, leaseId: mediaLeaseId(operationId), expectedSequence: input.baseSequence, expectedRevision: request?.revision,
    assertCurrent: scriptedTableCommitAuthority(auth, table.session) }
  const execution = { viewerKey: seat.viewerKey, authority, expectedProviderBindingHash: provider?.bindingHash, signal: auth.signal, waitForResult: true }
  if (change.kind === 'generate') {
    await requestConfiguredTtrpgRuntimeAssetV1({ ...execution, sessionId, slotKey: slot.slotKey, requestKey, promptAddition: change.promptAddition,
      maximumRequestCostUsd: change.maximumCostUsd })
  } else if (change.kind === 'cancel') await cancelTtrpgRuntimeAssetRequestV1({ ...execution, requestId: change.requestId })
  else await retryConfiguredTtrpgRuntimeAssetRequestV1({ ...execution, requestId: change.requestId })
  const result = await recoverMcpScriptedMediaChange(await readAuthorizedWorkspace(auth), operationId, witness)
  return result ? { state: 'committed' as const, result } : { state: 'needs_verification' as const }
}
