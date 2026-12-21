import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { readTextOpenWorldVisualReviewWorkspaceV1, recordTextOpenWorldVisualReviewV1 } from '../open-world/creator-quality'
import { parseTextOpenWorldVisualReviewEvidenceV1, TEXT_OPEN_WORLD_VISUAL_REVIEW_GATE_V1 } from '../open-world/creator-visual-review-contract'
import { readMediaBlobObjectData } from '../product-production/media-blob-store'
import { verifyProductQualityGateReceiptRecordV1 } from '../product-production/quality-receipts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { productMediaFilename } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { creatorReviewConflict, requireOwnedCreatorBuild, requireReadableCreatorBuild } from './open-world-creator-build'

type Owner = WorkspaceOwnershipResolution
type Inspect = McpToolArguments['storyforge_open_world_creator_visual_review']
type Read = McpToolArguments['storyforge_open_world_creator_visual_read']
type Confirm = McpToolArguments['storyforge_open_world_creator_visual_confirm']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_b2ca6f996572a4c4ccff57a0', 'Review the exact current Creator images and all recorded decisions.'))

async function visualWorkspace(owner: Owner, input: Inspect & { assetsHash?: string }) {
  await requireReadableCreatorBuild(owner, input)
  const current = await readTextOpenWorldVisualReviewWorkspaceV1({ scope: owner.scope,
    productionId: input.productionId, buildId: input.buildId })
    .catch(() => creatorReviewConflict(owner, input, changed()))
  if (input.assetsHash !== undefined && input.assetsHash !== current.consistency.assetsHash) throw changed()
  return current
}

export async function readMcpCreatorVisualReview(owner: Owner, input: Inspect) {
  const workspace = await visualWorkspace(owner, input)
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: workspace.build.buildNumber,
    immutableRelease: workspace.immutableRelease, ...workspace.consistency,
    assets: workspace.assets.map(({ blobObjectId: _blobId, ...asset }) => asset),
    receiptHash: workspace.receipt?.receiptHash ?? null, receiptStatus: workspace.receipt?.status ?? null }
}

export async function checkMcpCreatorVisualImage(owner: Owner, input: Omit<Read, 'requestKey'>) {
  const workspace = await visualWorkspace(owner, input)
  const asset = workspace.assets.find(item => item.artifactKey === input.artifactKey && item.contentHash === input.contentHash)
  if (!asset) throw changed()
  return { asset, buildNumber: workspace.build.buildNumber }
}

export async function readMcpCreatorVisualImage(owner: Owner, input: Omit<Read, 'requestKey'>) {
  const { asset, buildNumber } = await checkMcpCreatorVisualImage(owner, input)
  return { buildNumber, asset, blob: await readMcpCreatorVisualImageBytes(owner, asset), filename: productMediaFilename(asset.artifactKey, asset.mimeType) }
}

export async function readMcpCreatorVisualImageBytes(owner: Owner, asset: Awaited<ReturnType<typeof visualWorkspace>>['assets'][number]) {
  const bytes = await readMediaBlobObjectData({ scope: owner.scope, blobObjectId: asset.blobObjectId,
    expected: { contentHash: asset.contentHash, mimeType: asset.mimeType, byteSize: asset.byteSize } })
  return new Blob([bytes], { type: asset.mimeType })
}

export async function checkMcpCreatorVisualConfirmation(owner: Owner, input: Confirm) {
  await requireOwnedCreatorBuild(owner, input)
  const current = await visualWorkspace(owner, input)
  const decisions = new Map(input.decisions.map(item => [item.artifactKey, item]))
  if (current.immutableRelease || current.consistency.issues.length > 0 || current.assets.length === 0
    || current.assets.length !== decisions.size || input.decisions.length !== decisions.size
    || current.assets.some(asset => !decisions.has(asset.artifactKey))
    || input.decisions.some(item => item.decision === 'rejected' && item.note.trim().length < 5)) throw changed()
  const assets = current.assets.map(asset => {
    const { blobObjectId: _blobId, ...publicAsset } = asset
    return { ...publicAsset, decision: decisions.get(asset.artifactKey)! }
  })
  return { originals: current.assets, review: { productionId: input.productionId, buildId: input.buildId, buildNumber: current.build.buildNumber,
    assetsHash: current.consistency.assetsHash, characterGroups: current.consistency.characterGroups, assets } }
}

export async function recoverMcpCreatorVisualConfirmation(owner: Owner, productionId: number, buildId: number, operationId: string) {
  const build = await requireOwnedCreatorBuild(owner, { productionId, buildId })
  const rows = await db.productQualityGateReceipts.where('[buildId+gateId]').equals([buildId, TEXT_OPEN_WORLD_VISUAL_REVIEW_GATE_V1])
    .filter(row => row.authorOperationId === operationId).limit(2).toArray()
  if (rows.length !== 1 || !await assertRecordInScope(owner.scope, 'productQualityGateReceipts', rows[0], { owner: 'work' })) return undefined
  const receipt = await verifyProductQualityGateReceiptRecordV1(rows[0]!)
  const evidence = parseTextOpenWorldVisualReviewEvidenceV1(JSON.parse(receipt.measuredJson))
  if (receipt.inputHashes[0] !== build.packageHash || receipt.inputHashes[1] !== evidence.assetsHash) return undefined
  return { productionId, buildId, assetsHash: evidence.assetsHash, receiptHash: receipt.receiptHash, status: receipt.status }
}

export async function recordMcpCreatorVisualConfirmation(owner: Owner, auth: McpAuthorization, input: Confirm, operationId: string, inspected: boolean) {
  if (!inspected) throw mcpUnavailable()
  await checkMcpCreatorVisualConfirmation(owner, input)
  await recordTextOpenWorldVisualReviewV1({ scope: owner.scope, productionId: input.productionId, buildId: input.buildId,
    expectedAssetsHash: input.assetsHash, decisions: input.decisions, characterConsistencyConfirmed: true,
    imagesActuallyViewed: true, noAutomationProxy: true,
  }, { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const result = await recoverMcpCreatorVisualConfirmation(await readAuthorizedWorkspace(auth), input.productionId, input.buildId, operationId)
  if (!result || result.assetsHash !== input.assetsHash) throw changed()
  return result
}
