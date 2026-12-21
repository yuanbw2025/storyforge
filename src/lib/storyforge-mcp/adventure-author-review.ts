import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { assertProductBuildArtifactContentHashV1 } from '../product-production/artifact-store'
import { isTextAdventureVisualQaMediaRecoveryV1 } from '../product-production/commands'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { readMediaBlobObjectData, sha256MediaData } from '../product-production/media-blob-store'
import { verifyTextAdventureHumanVisualReviewReceiptV1 } from '../product-production/quality-receipts'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import { inspectTextAdventureMediaReplacementV1, listProductProductionReviewArtifactsV1, listTextAdventureMediaAssetsV1,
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
type Upload = Extract<Revise['change'], { kind: 'upload-replacement' }>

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
  replacementRights?: Omit<Upload, 'kind' | 'expectedSha256'>
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_4580d14c4d42fc403759841e', 'Read the current native artifact or image identity before sharing it.'))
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
  const previewReady = production.status === 'preview-ready' && ['preview-ready', 'release-ready'].includes(build.status)
  const recovery = change.kind === 'upload-replacement' && production.status === 'producing' && isTextAdventureVisualQaMediaRecoveryV1(build)
  if (!media || production.stateRevision !== input.expectedStateRevision || production.currentBuildNumber !== build.buildNumber
    || (!previewReady && !recovery) ||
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
  if (change.kind === 'upload-replacement') {
    const { license, declaration, attribution, altText, commercialUse, redistribution } = change
    if (!commercialUse || !redistribution) {
      const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['text-adventure'])
      if (details.executionBrief?.qualityProfile === 'commercial-candidate') {
        throw new McpActionError('invalid_input', new ProjectCopyText('/source_7eb2ba9ddd32aa234e21d547', 'Replacement images for a commercial Build require commercial and redistribution rights.'))
      }
    }
    review.replacementRights = { license, declaration, attribution, altText, commercialUse, redistribution }
  }
  const revision = await hashProductProductionValueV2({ asset: current.revision, expectedStateRevision: production.stateRevision,
    build, change, repairFeedback: repairFeedback ?? null })
  return { row, media, repairFeedback, review, revision }
}

export async function prepareMcpAdventureMediaReplacement(owner: Owner, input: Revise, file: File) {
  const { change } = input
  if (change.kind !== 'upload-replacement') throw mcpUnavailable()
  const { revision } = await previewMcpAdventureMediaRevision(owner, input)
  if (!file.name.trim() || file.name.length > 500) throw new McpActionError('invalid_input', new ProjectCopyText('/source_8ad51c26051441951a8bd553', 'Select a named image for the replacement.'))
  const { data, mimeType, width, height } = await inspectTextAdventureMediaReplacementV1(file)
    .catch(() => { throw new McpActionError('invalid_input', new ProjectCopyText('/source_92cc7b1ab9cab4a4d55a6529', 'Select a decodable PNG, JPEG or WebP within the native media size limit.')) })
  const digest = await sha256MediaData(data)
  if (change.expectedSha256 && change.expectedSha256 !== digest) throw changed()
  if (digest === input.contentHash) throw new McpActionError('invalid_input', new ProjectCopyText('/source_56db35e3b40a7d8b9bb7705a', 'This file is already the original image for this slot.'))
  return { kind: 'adventure-media-replacement' as const, fileName: file.name, byteSize: file.size, digest, revision, file,
    preview: { width, height, mimeType } }
}

export type PreparedMcpAdventureMediaReplacement = Awaited<ReturnType<typeof prepareMcpAdventureMediaReplacement>>

export async function recoverMcpAdventureMediaRevision(owner: Owner, productionId: number, operationId: string, expectedReplacement?: string) {
  if ((await requireMcpProduction(owner, productionId)).productType !== 'text-adventure') throw mcpUnavailable()
  const receipt = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (receipt?.type !== 'revise-media-asset' || receipt.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', receipt, { owner: 'work' })) return undefined
  const { action, artifactKey, buildId, buildNumber, parentBuildNumber } = JSON.parse(receipt.resultJson)
  if (!Number.isSafeInteger(buildId) || typeof artifactKey !== 'string' || !['lock', 'unlock', 'regenerate', 'upload-replacement'].includes(action)) return undefined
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
    || revision.priorContentHash !== row.parentArtifactHash) return undefined
  if (action === 'upload-replacement') {
    const rights = JSON.parse(row.rightsJson)
    if (metadata.source !== 'author-upload' || rights.origin !== 'author-upload' || row.contentHash !== expectedReplacement
      || row.blobObjectId == null || row.mimeType == null) return undefined
    await readMediaBlobObjectData({ scope: owner.scope, blobObjectId: row.blobObjectId,
      expected: { contentHash: row.contentHash, mimeType: row.mimeType, byteSize: row.byteSize } })
    return { ...base, contentHash: row.contentHash, sourceSha256: row.contentHash, locked: revision.locked, rights }
  }
  if (revision.priorContentHash !== row.contentHash || revision.locked !== (action === 'lock')) return undefined
  return { ...base, contentHash: row.contentHash, locked: revision.locked }
}

export async function applyMcpAdventureMediaRevision(owner: Owner, auth: McpAuthorization, input: Revise, operationId: string,
  approvedRevision: string, selected?: PreparedMcpAdventureMediaReplacement) {
  const { row, media, repairFeedback, revision } = await previewMcpAdventureMediaRevision(owner, input)
  if (revision !== approvedRevision) throw changed()
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['text-adventure'])
  if (details.build?.id !== input.buildId || details.production.stateRevision !== input.expectedStateRevision) throw changed()
  const upload = input.change.kind === 'upload-replacement' && selected ? {
    file: selected.file, expectedContentHash: selected.digest,
    altText: input.change.altText ?? String(media.metadata.altText ?? media.metadata.name ?? selected.fileName),
    license: input.change.license, declaration: input.change.declaration, attribution: input.change.attribution ?? '',
    commercialUse: input.change.commercialUse, redistribution: input.change.redistribution,
  } : undefined
  if (input.change.kind === 'upload-replacement' && (!upload || selected?.revision !== approvedRevision)) throw changed()
  const result = await reviseTextAdventureMediaAssetV1({
    scope: owner.scope, details, asset: media, action: input.change.kind, repairFeedback, commandId: operationId, upload,
    assertCommitAuthority: async () => {
      await assertWorkspaceCommitAuthority(auth)
      const actual = await db.productBuildArtifacts.get(row.id!)
      if (canonicalProductProductionJsonV2(actual ?? null) !== canonicalProductProductionJsonV2(row)) throw changed()
    },
  })
  const actual = await recoverMcpAdventureMediaRevision(await readAuthorizedWorkspace(auth), input.productionId, operationId, selected?.digest)
  if (!actual || actual.buildNumber !== result.buildNumber || actual.parentBuildNumber !== result.parentBuildNumber) {
    throw new ProjectCopyError('/source_e75182b9ddaeb6a8a460bd45', 'The native Text Adventure image revision could not be verified.')
  }
  return actual
}
