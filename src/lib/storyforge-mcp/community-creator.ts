import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue, canonicalStringify } from '../agent/run/hash'
import type { CommercialListingV1 } from '../commercial/authority'
import { creatorListingTermsV1, creatorSubmissionIdsV1, prepareCreatorReleaseV1, releaseView, submitCreatorReleaseV1 } from '../commercial/creator-submission'
import { CommercialHttpClientV1 } from '../commercial/http-client'
import { communityCatalogDecision } from '../community/catalog-access'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1, productCatalogIdForProductionV1 } from '../product/product-catalog'
import { hashProductProductionValueV2 } from '../product-production/hash'
import type { ProductBuildRecordV1, ProductProductionRecordV1, ProductRelease, WorkspaceScope } from '../types'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { readOwnedRows, resolveScope } from '../workspace/scope'
import { assertMcpAuthorization, isMcpProjectWork, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Status = McpToolArguments['storyforge_community_creator_status']
type Release = McpToolArguments['storyforge_community_creator_preview']
type Submit = McpToolArguments['storyforge_community_creator_submit']
type Change = Submit | McpToolArguments['storyforge_community_creator_withdraw']
export type CreatorPanel = { baseUrl: string; accessToken?: string; scope: WorkspaceScope; panel: AbortSignal }
export type McpCreatorGrant = CreatorPanel & { workspaceUid: string; workCode: string; worldCode: string }
const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_636d87f8c2f9514ae9326178', 'The release, package or creator listing changed. Refresh the original Work and review again.'))

function checkPanel(panel: CreatorPanel) {
  if (panel.panel.aborted || !evaluateCurrentProductEntryV1('platform.marketplace').enterable ||
    communityCatalogDecision(Boolean(panel.baseUrl)).blockers.some(reason => reason !== '在线服务未配置')) throw mcpUnavailable()
}

async function ownerFor(panel: CreatorPanel) {
  checkPanel(panel)
  const scope = await resolveScope({ scope: panel.scope }).catch(() => { throw mcpUnavailable() })
  const [project, work, world] = await Promise.all([
    db.projects.get(scope.projectId), db.works.get(scope.workId), db.worlds.get(scope.worldId),
  ])
  if (!project?.workspaceUid || isBuiltinWorkspace(project.workspaceUid) || !work || !world || !isMcpProjectWork(work)
    || work.worldId !== world.id || world.projectId !== project.id || work.projectId !== project.id) throw mcpUnavailable()
  return { workspaceUid: project.workspaceUid, workCode: work.code, worldCode: world.code, workTitle: work.title }
}

export async function prepareMcpCreatorGrant(draft: CreatorPanel, accountId: string) {
  const baseUrl = draft.baseUrl.trim().replace(/\/+$/, '')
  const accessToken = draft.accessToken?.trim() || undefined
  if (baseUrl) new CommercialHttpClientV1({ baseUrl })
  const { workspaceUid, workCode, worldCode } = await ownerFor(draft)
  const identity = { scope: { ...draft.scope }, workspaceUid, workCode, worldCode, baseUrl, accessToken }
  const digest = await hashCanonicalValue({ ...identity, accountId })
  checkPanel(draft)
  return { product: 'platform.marketplace' as const, scopeKey: 'community-creator:' + digest,
    communityCreator: { ...identity, panel: draft.panel } }
}

export async function assertMcpCreatorAccess(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  const grant = auth.communityCreator
  if (auth.capability !== 'community-creator' || auth.product !== 'platform.marketplace' || !grant) throw mcpUnavailable()
  const owner = await ownerFor(grant)
  assertMcpAuthorization(auth)
  checkPanel(grant)
  if (owner.workspaceUid !== grant.workspaceUid || owner.workCode !== grant.workCode || owner.worldCode !== grant.worldCode) throw mcpUnavailable()
  return { grant, workTitle: owner.workTitle }
}

// Only the page supplies the service, account and Work. Recheck them on each native HTTP step.
function remote(auth: McpAuthorization, grant: McpCreatorGrant, beforeSend?: () => Promise<void>) {
  const { baseUrl, accessToken } = grant
  if (!baseUrl || !accessToken || !communityCatalogDecision(true).enabled) throw mcpUnavailable()
  const client = new CommercialHttpClientV1({ baseUrl, timeoutMs: 180_000, fetch: async (url, init) => {
    await beforeSend?.()
    await assertMcpCreatorAccess(auth)
    return globalThis.fetch(url, { ...init, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: AbortSignal.any([init.signal, auth.signal, grant.panel]) })
  } })
  return { client, accessToken }
}

// A copy obtained through distribution has no local author authority. Require the
// native adoption chain as well as the current Work, not just a matching title.
async function ownedReleases(auth: McpAuthorization) {
  const { grant, workTitle } = await assertMcpCreatorAccess(auth)
  const { scope } = grant
  const [rows, builds, productions] = await Promise.all([
    readOwnedRows<ProductRelease>(scope, 'productReleases', { owner: 'work' }),
    readOwnedRows<ProductBuildRecordV1>(scope, 'productBuilds', { owner: 'work' }),
    readOwnedRows<ProductProductionRecordV1>(scope, 'productProductions', { owner: 'work' }),
  ])
  const sources = new Map(productions.filter(row => row.worldId === scope.worldId).map(row => [row.id, row]))
  const adopted = new Map(builds.filter(row => row.worldId === scope.worldId && row.status === 'released')
    .map(row => [row.releasedProductReleaseId, sources.get(row.productionId)]))
  const releases = rows.flatMap(row => {
    if (!row.id || row.worldId !== scope.worldId || row.distributionProvenance) return []
    const production = adopted.get(row.id)
    if (!production || production.productionKey !== row.productionKey || production.productType !== row.productType) return []
    const view = releaseView(row)
    if (!view || !evaluateCurrentProductEntryV1(productCatalogIdForProductionV1(view.productType)).enterable) return []
    return [{ releaseId: row.id, releaseHash: row.contentHash, productType: view.productType, version: row.version,
      title: view.title, productionKey: row.productionKey }]
  }).sort((a, b) => b.releaseId - a.releaseId)
  await assertMcpCreatorAccess(auth)
  return { grant, workTitle, releases }
}

type OwnedRelease = Awaited<ReturnType<typeof ownedReleases>>['releases'][number]

async function exactRelease(auth: McpAuthorization, input: Release) {
  const context = await ownedReleases(auth)
  const release = context.releases.find(item => item.releaseId === input.releaseId)
  if (!release) throw mcpUnavailable()
  if (release.releaseHash !== input.releaseHash) throw conflict()
  const row = await db.productReleases.get(input.releaseId)
  if (!row || row.distributionProvenance || row.workId !== context.grant.scope.workId ||
    row.productionKey !== release.productionKey || row.contentHash !== input.releaseHash ||
    await hashProductProductionValueV2(JSON.parse(row.manifestJson)) !== input.releaseHash) throw conflict()
  return { ...context, release }
}

function matches(row: CommercialListingV1, release: OwnedRelease) {
  return row.productType === release.productType && row.releaseHash === release.releaseHash
}

function listingView(row: CommercialListingV1) {
  return { listingId: row.listingId, releaseHash: row.releaseHash, productType: row.productType,
    title: row.title, summary: row.summary, status: row.status, updatedAt: row.updatedAt, reviewReasonCode: row.reviewReasonCode,
    amountMinor: row.amountMinor, currency: row.currency, license: row.license, rightsConfirmed: row.rightsConfirmed }
}

export async function readMcpCreatorStatus(auth: McpAuthorization, input: Status) {
  const { grant, releases, workTitle } = await ownedReleases(auth)
  const selected = releases.filter(row => (!input.releaseId || row.releaseId === input.releaseId)
    && (!input.beforeReleaseId || row.releaseId < input.beforeReleaseId))
  if (input.releaseId && !selected.length) throw mcpUnavailable()
  const page = selected.slice(0, 25)
  const connected = Boolean(grant.accessToken && grant.baseUrl)
  let listings: CommercialListingV1[] = []
  if (connected && page.length) {
    const { client, accessToken } = remote(auth, grant)
    listings = (await client.myListings(accessToken)).filter(row => page.some(release => matches(row, release)))
  }
  await assertMcpCreatorAccess(auth)
  const start = input.listingOffset ?? 0
  return { workTitle, connected, releases: page, listings: listings.slice(start, start + 25).map(listingView),
    nextBeforeReleaseId: selected.length > page.length ? page[page.length - 1].releaseId : null,
    nextListingOffset: start + 25 < listings.length ? start + 25 : null }
}

async function preparePackage(auth: McpAuthorization, grant: McpCreatorGrant, release: OwnedRelease) {
  const prepared = await prepareCreatorReleaseV1({
    scope: grant.scope, productReleaseId: release.releaseId, productType: release.productType,
  })
  await assertMcpCreatorAccess(auth)
  const { bundle, candidate } = prepared
  if (bundle.productRelease.contentHash !== release.releaseHash || bundle.productRelease.manifest.productType !== release.productType) throw conflict()
  const summary = { ...release, bundleHash: bundle.bundleHash, mediaCount: bundle.media.length,
    mediaBytes: bundle.media.reduce((total, row) => total + row.asset.byteSize, 0),
    candidate: candidate ? { hash: candidate.candidatePackageHash, metrics: candidate.dossier.metrics } : null }
  return { prepared, summary }
}

export async function previewMcpCreatorRelease(auth: McpAuthorization, input: Release) {
  const { grant, release } = await exactRelease(auth, input)
  return (await preparePackage(auth, grant, release)).summary
}

async function plan(auth: McpAuthorization, input: Change) {
  const { grant, workTitle, releases, release } = await exactRelease(auth, input)
  const { client, accessToken } = remote(auth, grant)
  const target = 'listingId' in input ? input : input.revision
  const upload = 'expectedBundleHash' in input ? await preparePackage(auth, grant, release) : null
  if ('expectedBundleHash' in input && input.expectedBundleHash !== upload?.summary.bundleHash) throw conflict()
  let current: CommercialListingV1 | undefined
  if (target) {
    const mine = (await client.myListings(accessToken)).filter(row => row.listingId === target.listingId)
    if (mine.length !== 1 || !releases.some(item => item.productionKey === release.productionKey && matches(mine[0], item))) throw mcpUnavailable()
    current = mine[0]
    if (current.updatedAt !== target.expectedUpdatedAt || current.productType !== release.productType
      || (upload ? current.status !== 'changes-requested' : !matches(current, release) || ['suspended', 'withdrawn'].includes(current.status))) throw conflict()
  }
  await assertMcpCreatorAccess(auth)
  const review = { workTitle, release, destination: grant.baseUrl, current: current ? listingView(current) : null,
    priorHash: current ? await hashCanonicalValue(current) : null,
    terms: 'title' in input ? creatorListingTermsV1(input) : null, upload: upload?.summary ?? null }
  return { review, grant, current, upload }
}

export type McpCreatorReview = Awaited<ReturnType<typeof plan>>['review']
export type McpCreatorReceipt = Release & { listingId?: string; intendedStatus: 'submitted' | 'withdrawn'; termsHash: string; creatorHash?: string }
export async function prepareMcpCreatorChange(auth: McpAuthorization, input: Change) {
  return (await plan(auth, input)).review
}

function termsOf(row: CommercialListingV1) {
  const { title, summary, amountMinor, currency, creatorShareBps, contentWarnings, license } = row
  return { title, summary, amountMinor, currency, creatorShareBps, contentWarnings, license }
}

async function verifiedResult(row: CommercialListingV1 | undefined, receipt: McpCreatorReceipt, release: OwnedRelease) {
  if (!row || !matches(row, release) || row.listingId !== receipt.listingId || row.status !== receipt.intendedStatus
    || row.status === 'submitted' && !row.rightsConfirmed || await hashCanonicalValue(row.creatorId) !== receipt.creatorHash
    || await hashCanonicalValue(termsOf(row)) !== receipt.termsHash) return undefined
  return { releaseId: release.releaseId, listing: listingView(row) }
}

export async function recoverMcpCreatorChange(auth: McpAuthorization, receipt: McpCreatorReceipt) {
  if (!receipt.listingId || !receipt.creatorHash) return undefined
  const { grant, release } = await exactRelease(auth, receipt)
  const { client, accessToken } = remote(auth, grant)
  const rows = await client.myListings(accessToken)
  await assertMcpCreatorAccess(auth)
  return verifiedResult(rows.find(row => row.listingId === receipt.listingId), receipt, release)
}

export async function sendMcpCreatorChange(auth: McpAuthorization, input: Change, approved: McpCreatorReview,
  record: (receipt: McpCreatorReceipt) => Promise<void>) {
  const { review, grant, current, upload } = await plan(auth, input)
  if (canonicalStringify(approved) !== canonicalStringify(review)) throw conflict()
  const { release } = review
  const { client, accessToken } = remote(auth, grant, async () => {
    const { release: fresh } = await exactRelease(auth, input)
    if (canonicalStringify(fresh) !== canonicalStringify(release)) throw conflict()
  })
  let receipt: McpCreatorReceipt = {
    releaseId: input.releaseId, releaseHash: input.releaseHash, intendedStatus: upload ? 'submitted' : 'withdrawn',
    termsHash: await hashCanonicalValue(review.terms ?? (current && termsOf(current))),
  }
  let rows: CommercialListingV1[]
  if (upload && 'title' in input) {
    await record(receipt)
    const outcome = await submitCreatorReleaseV1({
      client, accessToken, prepared: upload.prepared, terms: input, revisionListingId: current?.listingId, ids: creatorSubmissionIdsV1(),
      verifyDraft: async draft => {
        if (!matches(draft, release) || draft.status !== 'draft' || current && (current.listingId !== draft.listingId || current.creatorId !== draft.creatorId)
          || await hashCanonicalValue(termsOf(draft)) !== receipt.termsHash) throw conflict()
        receipt = { ...receipt, listingId: draft.listingId, creatorHash: await hashCanonicalValue(draft.creatorId) }
        await record(receipt)
      },
    })
    if (!await verifiedResult(outcome.submitted, receipt, release)) throw conflict()
    rows = outcome.listings
  } else if (current && !upload) {
    receipt = { ...receipt, listingId: current.listingId, creatorHash: await hashCanonicalValue(current.creatorId) }
    await record(receipt)
    const withdrawn = await client.withdrawListing({ accessToken, requestId: 'withdraw.' + crypto.randomUUID(), listingId: current.listingId })
    if (!await verifiedResult(withdrawn, receipt, release)) throw conflict()
    rows = await client.myListings(accessToken)
  } else throw mcpUnavailable()
  const result = await verifiedResult(rows.find(row => row.listingId === receipt.listingId), receipt, release)
  await assertMcpCreatorAccess(auth)
  if (!result) throw new ProjectCopyError('/source_f875aac151ea3e311c73fd1a', 'Verify the original creator listing before continuing.')
  return result
}
