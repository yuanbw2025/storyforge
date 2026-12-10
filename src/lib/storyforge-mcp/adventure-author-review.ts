import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { assertProductBuildArtifactContentHashV1 } from '../product-production/artifact-store'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { listProductProductionReviewArtifactsV1, listTextAdventureMediaAssetsV1, readTextAdventureMediaAssetBytesV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { productMediaFilename } from './attachments'
import { McpActionError, mcpUnavailable } from './authorization'
import { requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_adventure_author_review_list']
type Read = McpToolArguments['storyforge_adventure_author_review_read']

export interface AdventureAuthorReviewConsent {
  title: string
  buildNumber: number
  panel: List['panel']
  artifactKey: string
  version: number
  contentHash: string
  label?: string
  license?: string
}

const changed = () => new McpActionError('conflict', 'Read the current native artifact or image identity before sharing it.')
const PAGE_SIZE = 25

async function readAuthorBuild(owner: Owner, input: Pick<List, 'productionId' | 'buildId'>) {
  const [production, build] = await Promise.all([
    requireMcpProduction(owner, input.productionId), db.productBuilds.get(input.buildId),
  ])
  if (production.productType !== 'text-adventure' || build?.productionId !== production.id
    || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return { production, build }
}

export async function listMcpAdventureAuthorReview(owner: Owner, input: List) {
  const { build } = await readAuthorBuild(owner, input)
  const lookup = { scope: owner.scope, buildId: input.buildId }
  const entries = input.panel === 'media'
    ? (await listTextAdventureMediaAssetsV1(lookup)).map(({ artifactKey, assetKey, version, status, contentHash, byteSize, mimeType, mediaKind, locked }) =>
      ({ artifactKey, assetKey, version, status, contentHash, byteSize, mimeType, mediaKind, locked }))
    : (await listProductProductionReviewArtifactsV1(lookup)).map(({ artifactKey, version, kind, status, contentHash, byteSize }) =>
      ({ artifactKey, version, kind, status, contentHash, byteSize }))
  const offset = input.offset ?? 0
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber, panel: input.panel,
    entries: entries.slice(offset, offset + PAGE_SIZE), nextOffset: offset + PAGE_SIZE < entries.length ? offset + PAGE_SIZE : null }
}

export async function previewMcpAdventureAuthorReview(owner: Owner, input: Read) {
  const { production, build } = await readAuthorBuild(owner, input)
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
  return { row, media, revision, review }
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
