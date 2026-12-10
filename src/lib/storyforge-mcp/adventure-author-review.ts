import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { assertProductBuildArtifactContentHashV1 } from '../product-production/artifact-store'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { verifyTextAdventureHumanVisualReviewReceiptV1 } from '../product-production/quality-receipts'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import { listProductProductionReviewArtifactsV1, listTextAdventureMediaAssetsV1,
  readTextAdventureMediaAssetBytesV1, reviseTextAdventureMediaAssetV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { productMediaFilename } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_adventure_author_review_list']
type Read = McpToolArguments['storyforge_adventure_author_review_read']
type Revise = McpToolArguments['storyforge_adventure_author_media_revise']

export interface AdventureAuthorReviewConsent {
  title: string
  buildNumber: number
  panel: List['panel']
  artifactKey: string
  version: number
  contentHash: string
  label?: string
  license?: string
  action?: Revise['change']['kind']
  reason?: string
}

const changed = () => new McpActionError('conflict', 'Read the current native artifact or image identity before sharing it.')
const PAGE_SIZE = 25

export async function readMcpAdventureAuthorBuild(owner: Owner, input: Pick<List, 'productionId' | 'buildId'>) {
  const [production, build] = await Promise.all([
    requireMcpProduction(owner, input.productionId), db.productBuilds.get(input.buildId),
  ])
  if (production.productType !== 'text-adventure' || build?.productionId !== production.id
    || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return { production, build }
}

export async function listMcpAdventureAuthorReview(owner: Owner, input: List) {
  const { production, build } = await readMcpAdventureAuthorBuild(owner, input)
  const lookup = { scope: owner.scope, buildId: input.buildId }
  const entries = input.panel === 'media'
    ? (await listTextAdventureMediaAssetsV1(lookup)).map(({ artifactKey, assetKey, version, status, contentHash, byteSize, mimeType, mediaKind, locked }) =>
      ({ artifactKey, assetKey, version, status, contentHash, byteSize, mimeType, mediaKind, locked }))
    : (await listProductProductionReviewArtifactsV1(lookup)).map(({ artifactKey, version, kind, status, contentHash, byteSize }) =>
      ({ artifactKey, version, kind, status, contentHash, byteSize }))
  const offset = input.offset ?? 0
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber, panel: input.panel,
    productionState: production.status, expectedStateRevision: production.stateRevision,
    entries: entries.slice(offset, offset + PAGE_SIZE), nextOffset: offset + PAGE_SIZE < entries.length ? offset + PAGE_SIZE : null }
}

export async function previewMcpAdventureAuthorReview(owner: Owner, input: Read) {
  const { production, build } = await readMcpAdventureAuthorBuild(owner, input)
  const { buildId, artifactKey, version, contentHash, panel } = input
  const row = await db.productBuildArtifacts.where('[buildId+artifactKey+version]').equals([buildId, artifactKey, version]).first()
  if (!row || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) throw mcpUnavailable()
  const lookup = { scope: owner.scope, buildId }
  const sameItem = (entry: { artifactKey: string; version: number }) => entry.artifactKey === artifactKey && entry.version === version
  const media = panel === 'media' ? (await listTextAdventureMediaAssetsV1(lookup)).find(sameItem) : undefined
  const item = panel === 'artifacts' ? (await listProductProductionReviewArtifactsV1(lookup)).find(sameItem) : media
  if (!item) throw mcpUnavailable()
  if (row.contentHash !== contentHash || item.contentHash !== contentHash || row.status !== item.status) throw changed()
  if (!media) await assertProductBuildArtifactContentHashV1(row).catch(() => { throw changed() })
  const review: AdventureAuthorReviewConsent = { title: production.title, buildNumber: build.buildNumber,
    panel, artifactKey, version, contentHash }
  if (media) {
    const label = media.metadata.altText ?? media.metadata.name
    if (typeof label === 'string') review.label = label
    if (typeof media.rights.license === 'string') review.license = media.rights.license
  }
  const revision = await hashProductProductionValueV2({ buildId, panel, row })
  return { row, media, revision, review, production, build }
}

export async function readMcpAdventureAuthorReview(owner: Owner, input: Read, approvedRevision: string) {
  const { row, media, revision } = await previewMcpAdventureAuthorReview(owner, input)
  if (revision !== approvedRevision) throw changed()
  if (media) {
    const data = await readTextAdventureMediaAssetBytesV1({ scope: owner.scope, asset: media })
    return { blob: new Blob([data], { type: media.mimeType }), filename: productMediaFilename(media.assetKey, media.mimeType) }
  }
  return { blob: new Blob([row.payloadJson], { type: 'application/json' }), filename: `${row.artifactKey}.json` }
}

export async function previewMcpAdventureMediaRevision(owner: Owner, input: Revise) {
  const current = await previewMcpAdventureAuthorReview(owner, { ...input, panel: 'media' })
  const { change } = input
  const { production, build, media, row } = current
  if (!media || production.stateRevision !== input.expectedStateRevision || production.currentBuildNumber !== build.buildNumber
    || production.status !== 'preview-ready' || !['preview-ready', 'release-ready'].includes(build.status) ||
    build.releasedProductReleaseId != null || row.controlEpoch !== build.controlEpoch) throw changed()
  const review: AdventureAuthorReviewConsent = { ...current.review, action: change.kind }
  let repairFeedback: Parameters<typeof reviseTextAdventureMediaAssetV1>[0]['repairFeedback']
  if (change.kind === 'regenerate') {
    if (media.locked) throw changed()
    const { gateReceipt, evidence } = await verifyTextAdventureHumanVisualReviewReceiptV1({
      scope: owner.scope, productBuildId: input.buildId, receiptHash: change.reviewReceiptHash,
    }).catch(() => { throw changed() })
    const rejection = evidence.assets.find(asset => asset.artifactKey === media.artifactKey && asset.contentHash === media.contentHash)
    if (evidence.passed || gateReceipt.status !== 'failed' || rejection?.decision !== 'rejected' || !rejection.note.trim()) throw changed()
    repairFeedback = { sourceGateReceiptHash: gateReceipt.receiptHash, sourceEvidenceHash: await hashProductProductionValueV2(evidence),
      priorContentHash: media.contentHash, note: rejection.note }
    review.reason = rejection.note
  }
  const revision = await hashProductProductionValueV2({ asset: current.revision, expectedStateRevision: production.stateRevision,
    build: build.previewHash, action: change.kind, repairFeedback: repairFeedback ?? null })
  return { row, media, repairFeedback, review, revision }
}

export async function recoverMcpAdventureMediaRevision(owner: Owner, productionId: number, operationId: string) {
  if ((await requireMcpProduction(owner, productionId)).productType !== 'text-adventure') throw mcpUnavailable()
  const receipt = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (receipt?.type !== 'revise-media-asset' || receipt.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', receipt, { owner: 'work' })) return undefined
  const { action, artifactKey, buildId, buildNumber, parentBuildNumber } = JSON.parse(receipt.resultJson)
  if (!Number.isSafeInteger(buildId) || typeof artifactKey !== 'string' || !['lock', 'unlock', 'regenerate'].includes(action)) return undefined
  const { build } = await readMcpAdventureAuthorBuild(owner, { productionId, buildId })
  if (build.buildNumber !== buildNumber || build.parentBuildNumber !== parentBuildNumber) return undefined
  const proofKey = action === 'regenerate' ? 'media.repair-feedback' : artifactKey
  const row = await db.productBuildArtifacts.where('[buildId+artifactKey+version]').equals([buildId, proofKey, 1]).first()
  if (!row || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) return undefined
  const metadata = JSON.parse(row.metadataJson)
  const base = { productionId, commandId: operationId, action, artifactKey, buildId, buildNumber, parentBuildNumber }
  if (action === 'regenerate') {
    if (metadata.commandId !== operationId) return undefined
    return { ...base, repairFeedbackHash: row.contentHash }
  }
  const revision = metadata.authorRevision
  if (revision?.commandId !== operationId || revision.action !== action || revision.parentBuildNumber !== parentBuildNumber
    || revision.priorContentHash !== row.contentHash || revision.locked !== (action === 'lock')) return undefined
  return { ...base, contentHash: row.contentHash, locked: revision.locked }
}

export async function applyMcpAdventureMediaRevision(owner: Owner, auth: McpAuthorization, input: Revise, operationId: string, approvedRevision: string) {
  const { row, media, repairFeedback, revision } = await previewMcpAdventureMediaRevision(owner, input)
  if (revision !== approvedRevision) throw changed()
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['text-adventure'])
  if (details.build?.id !== input.buildId || details.production.stateRevision !== input.expectedStateRevision) throw changed()
  const result = await reviseTextAdventureMediaAssetV1({
    scope: owner.scope, details, asset: media, action: input.change.kind, repairFeedback, commandId: operationId,
    assertCommitAuthority: async () => {
      await assertWorkspaceCommitAuthority(auth)
      const actual = await db.productBuildArtifacts.get(row.id!)
      if (canonicalProductProductionJsonV2(actual ?? null) !== canonicalProductProductionJsonV2(row)) throw changed()
    },
  })
  const actual = await recoverMcpAdventureMediaRevision(await readAuthorizedWorkspace(auth), input.productionId, operationId)
  if (!actual || actual.buildNumber !== result.buildNumber || actual.parentBuildNumber !== result.parentBuildNumber) {
    throw new Error('The native Text Adventure image revision could not be verified.')
  }
  return actual
}
