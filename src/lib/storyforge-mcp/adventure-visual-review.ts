import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { readMediaBlobObjectData } from '../product-production/media-blob-store'
import { readLatestTextAdventureHumanVisualReviewGateV1, readTextAdventureHumanVisualReviewWorkspaceV1,
  recordTextAdventureHumanVisualReviewV1 } from '../product-production/quality-receipts'
import { listTextAdventureMediaAssetsV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpAdventureAuthorBuild } from './adventure-author-review'
import { assertWorkspaceCommitAuthority, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Inspect = McpToolArguments['storyforge_adventure_author_visual_review']
type Confirm = McpToolArguments['storyforge_adventure_author_visual_confirm']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_75e0218143976c8fc199df25', 'Read the current commercial preview and the exact native review before confirming these images.'))

async function visualWorkspace(owner: Owner, input: Inspect) {
  const { production } = await readMcpAdventureAuthorBuild(owner, input)
  const native = await readTextAdventureHumanVisualReviewWorkspaceV1({ scope: owner.scope, productBuildId: input.buildId })
    .catch(() => { throw changed() })
  const { build, briefHash, packageHash, previewHash, mediaAuditHash, visualReviewHash, receipt } = native
  const priorReceiptHash = receipt?.gateReceipt.receiptHash ?? null
  const context = { briefHash, packageHash, previewHash, mediaAuditHash, visualReviewHash, priorReceiptHash }
  const productionStateRevision = production.stateRevision
  const reviewHash = await hashProductProductionValueV2({ ...context, productionStateRevision,
    buildNumber: build.buildNumber, controlEpoch: build.controlEpoch, assets: native.assets })
  const writable = production.status === 'preview-ready' && production.currentBuildNumber === build.buildNumber
    && ['preview-ready', 'release-ready'].includes(build.status) && build.releasedProductReleaseId == null
  return { native, productionStateRevision, summary: { productionId: input.productionId, buildId: input.buildId,
    title: production.title, buildNumber: build.buildNumber, reviewHash, writable, ...context,
    priorReceiptStatus: receipt?.gateReceipt.status ?? null } }
}

export async function readMcpAdventureVisualReview(owner: Owner, input: Inspect) {
  const { native, summary } = await visualWorkspace(owner, input)
  return { ...summary, assets: native.assets.map(({ assetKey, artifactKey, contentHash, mimeType, byteSize }) =>
    ({ assetKey, artifactKey, contentHash, mimeType, byteSize })) }
}

export async function checkMcpAdventureVisualConfirmation(owner: Owner, input: Confirm) {
  const { native, summary, productionStateRevision } = await visualWorkspace(owner, input)
  if (!summary.writable || summary.reviewHash !== input.reviewHash) throw changed()
  const decisions = new Map(input.decisions.map(item => [item.assetKey, item]))
  if (decisions.size !== native.assets.length || decisions.size !== input.decisions.length) throw changed()
  const nativeMedia = await listTextAdventureMediaAssetsV1({ scope: owner.scope, buildId: input.buildId })
  const assets = native.assets.map(asset => {
    const decision = decisions.get(asset.assetKey)
    const original = nativeMedia.find(media => media.assetKey === asset.assetKey && media.contentHash === asset.contentHash)
    if (!decision || decision.contentHash !== asset.contentHash || !original) throw changed()
    if (decision.decision === 'rejected' && !decision.note.trim()) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_4dc207929ee7eec0d485b368', 'Add an author note for each rejected image.'))
    }
    return { artifactKey: asset.artifactKey, assetKey: asset.assetKey, contentHash: asset.contentHash,
      alt: String(original.metadata.altText ?? original.metadata.name ?? asset.artifactKey),
      width: Number(original.metadata.width), height: Number(original.metadata.height), license: String(original.rights.license ?? ''),
      decision: { decision: decision.decision, note: decision.note.trim().normalize('NFC') } }
  })
  const submitted = assets.map(({ assetKey, decision }) => ({ assetKey, ...decision }))
  const previous = native.receipt?.evidence.assets.map(({ assetKey, decision, note }) => ({ assetKey, decision, note }))
  if (previous && canonicalProductProductionJsonV2(previous) === canonicalProductProductionJsonV2(submitted)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_dfd4ce05a792f91c61206d83', 'These decisions are already saved in the native review.'))
  }
  return { originals: native.assets, submitted, productionStateRevision, review: { ...summary, assets } }
}

export type AdventureVisualConsent = Awaited<ReturnType<typeof checkMcpAdventureVisualConfirmation>>

export async function readMcpAdventureVisualImageBytes(owner: Owner, original: AdventureVisualConsent['originals'][number]) {
  const { blobObjectId, contentHash, byteSize, mimeType } = original
  const data = await readMediaBlobObjectData({ scope: owner.scope, blobObjectId, expected: { contentHash, byteSize, mimeType } })
  return new Blob([data], { type: mimeType })
}

export async function recoverMcpAdventureVisualConfirmation(owner: Owner, input: Inspect, operationId: string) {
  await readMcpAdventureAuthorBuild(owner, input)
  const result = await readLatestTextAdventureHumanVisualReviewGateV1({ scope: owner.scope, productBuildId: input.buildId, authorOperationId: operationId })
  if (!result) return undefined
  return { ...input, receiptHash: result.gateReceipt.receiptHash, status: result.gateReceipt.status,
    previewHash: result.evidence.previewHash, assets: result.evidence.assets.map(({ assetKey, contentHash, decision }) => ({ assetKey, contentHash, decision })) }
}

export async function recordMcpAdventureVisualConfirmation(owner: Owner, auth: McpAuthorization, input: Confirm, operationId: string) {
  const { submitted, productionStateRevision, review } = await checkMcpAdventureVisualConfirmation(owner, input)
  await recordTextAdventureHumanVisualReviewV1({ scope: owner.scope, productBuildId: input.buildId, decisions: submitted,
    authority: { operationId, priorReceiptHash: review.priorReceiptHash, assertMayCommit: async () => {
      await assertWorkspaceCommitAuthority(auth)
      const production = await db.productProductions.get(input.productionId)
      if (production?.stateRevision !== productionStateRevision || production.currentBuildNumber !== review.buildNumber) throw changed()
    } },
  })
  const actual = await recoverMcpAdventureVisualConfirmation(await readAuthorizedWorkspace(auth),
    { productionId: input.productionId, buildId: input.buildId }, operationId)
  if (!actual || actual.previewHash !== review.previewHash) throw changed()
  return actual
}
