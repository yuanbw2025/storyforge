import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { aiTownAuthorBuildCollectionsV1, aiTownAuthorBuildShowsMediaV1, aiTownAuthorEvolutionLanesV1,
  readAiTownAuthorBuildV1 } from '../ai-town/author-build'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { createBuildProductMediaResolver } from '../product-production/media-resolver'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { productMediaFilename } from './attachments'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_town_author_build_read']
type Asset = McpToolArguments['storyforge_town_author_build_asset']
type Revise = McpToolArguments['storyforge_town_author_build_revise']
type Locator = Pick<Read, 'productionId' | 'buildId' | 'previewHash'>

export interface TownBuildConsent {
  title: string
  buildNumber: number
  previewHash: string
  page?: Read['page']
  asset?: { name: string; mimeType: string; license: string }
  instruction?: string
  lanes?: string[]
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_ee0872cd0afd242db9ebfd57', 'Read the native town production and exact preview revision before proceeding.'))

async function readMcpTownAuthorBuild(owner: Owner, productionId: number) {
  if (owner.work.kind !== 'ai-town' || !evaluateCurrentProductEntryV1('upper.ai-town').enterable) throw mcpUnavailable()
  return readAiTownAuthorBuildV1(owner.scope, productionId).catch(() => { throw mcpUnavailable() })
}

export async function getMcpTownAuthorBuild(owner: Owner, productionId: number) {
  const { details, preview } = await readMcpTownAuthorBuild(owner, productionId)
  const { production, build } = details
  const boundBrief = build && details.briefHistory.find(brief => brief.revision === build.briefRevision && brief.briefHash === build.briefHash)
  return { productionId, title: production.title, productionState: production.status, expectedStateRevision: production.stateRevision,
    build: build ? { buildId: build.id, buildNumber: build.buildNumber, status: build.status, previewHash: preview?.previewHash ?? null,
      qualityReportHash: build.qualityReportHash || null, sourceWorldReleaseId: boundBrief?.sourceWorldReleaseId ?? null } : null }
}

async function requireMcpTownBuildPreview(owner: Owner, input: Locator) {
  const { details, preview } = await readMcpTownAuthorBuild(owner, input.productionId)
  const town = preview?.runtimePackage.town
  const build = details.build
  if (!town || !preview || build?.id !== input.buildId || preview.previewHash !== input.previewHash) throw changed()
  const review: TownBuildConsent = { title: details.production.title, buildNumber: build.buildNumber, previewHash: preview.previewHash }
  return { details, build, preview, town, review }
}

export async function readMcpTownBuildPanel(owner: Owner, input: Read) {
  const { preview, town, review } = await requireMcpTownBuildPreview(owner, input)
  const assets = aiTownAuthorBuildShowsMediaV1(input.page) ? preview.runtimePackage.presentation?.assets ?? [] : []
  const collections = aiTownAuthorBuildCollectionsV1(town, input.page).map(([title, records]) => ({ title, records }))
  return { review: { ...review, page: input.page }, original: { page: input.page, collections, assets } }
}

export async function previewMcpTownBuildAsset(owner: Owner, input: Asset) {
  const native = await requireMcpTownBuildPreview(owner, input)
  const asset = native.preview.runtimePackage.presentation?.assets.find(row => row.assetKey === input.assetKey)
  if (!asset) throw mcpUnavailable()
  if (asset.blobContentHash !== input.assetHash) throw changed()
  return { ...native, asset, review: { ...native.review, asset: { name: asset.name, mimeType: asset.mimeType, license: asset.license } } }
}

export async function readMcpTownBuildAsset(owner: Owner, input: Asset) {
  const { preview, asset } = await previewMcpTownBuildAsset(owner, input)
  const media = await createBuildProductMediaResolver({ scope: owner.scope, productBuildId: input.buildId, preview })
  try {
    const original = await media.read(asset.assetKey)
    if (original.size !== asset.byteSize || original.type !== asset.mimeType) throw changed()
    return { original, filename: productMediaFilename(asset.assetKey, asset.mimeType) }
  } finally { media.dispose() }
}

export async function previewMcpTownBuildRevision(owner: Owner, input: Revise) {
  const native = await requireMcpTownBuildPreview(owner, input)
  if (native.details.production.stateRevision !== input.expectedStateRevision || !['preview-ready', 'released'].includes(native.details.production.status) ||
    !['preview-ready', 'release-ready', 'released'].includes(native.build.status)) throw changed()
  const lanes = aiTownAuthorEvolutionLanesV1(input.page)
  return { ...native, lanes, review: { ...native.review, page: input.page, instruction: input.instruction, lanes } }
}

export async function recoverMcpTownBuildRevision(owner: Owner, productionId: number, operationId: string) {
  const { details } = await readMcpTownAuthorBuild(owner, productionId)
  const receipt = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!receipt || receipt.type !== 'evolve' || receipt.status !== 'succeeded' ||
    !await assertRecordInScope(owner.scope, 'productProductionCommands', receipt, { owner: 'work' })) return undefined
  const { briefRevision } = JSON.parse(receipt.resultJson)
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([productionId, briefRevision]).first()
  if (!row || !await assertRecordInScope(owner.scope, 'productProductionBriefs', row, { owner: 'work' })) return undefined
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (!brief.evolution || brief.intent.productType !== 'ai-town') return undefined
  return { productionId, commandId: operationId, title: details.production.title, briefRevision: row.revision, briefHash: row.briefHash,
    sourcePlanHash: row.sourcePlanHash, sourceWorldHash: row.sourceWorldContentHash, base: brief.evolution.base,
    affectedLanes: brief.evolution.affectedLanes }
}

export async function reviseMcpTownBuild(owner: Owner, auth: McpAuthorization, input: Revise, operationId: string) {
  const { lanes, build } = await previewMcpTownBuildRevision(owner, input)
  const { beginProductProductionEvolutionV1 } = await import('../product-production/service')
  const receipt = await beginProductProductionEvolutionV1({ scope: owner.scope, productionId: input.productionId,
    expectedStateRevision: input.expectedStateRevision, userText: input.instruction, affectedLanes: lanes, commandId: operationId,
    assertCommitAuthority: async () => {
      await assertWorkspaceCommitAuthority(auth)
      const actual = await db.productBuilds.get(input.buildId)
      if (actual?.manifestHash !== build.manifestHash || actual?.previewHash !== input.previewHash || actual.productionId !== input.productionId) throw changed()
    } })
  const actual = await recoverMcpTownBuildRevision(await readAuthorizedWorkspace(auth), input.productionId, operationId)
  if (!actual || actual.briefRevision !== receipt.briefRevision) throw new ProjectCopyError('/source_9e90ceef06bb303d591e25d0', 'The native town production revision could not be verified.')
  return actual
}
