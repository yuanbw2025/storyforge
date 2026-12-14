import { readServiceMessage } from '../../i18n/service-message'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import {
  verifyProductDistributionBundleV2,
  type ProductDistributionBundleV2,
  type MarketplaceImportProvenanceV2,
} from '../product-platform/distribution-bundle'
import type {
  CommercialEntitlementV1,
  CommercialLicenseV1,
  CommercialListingV1,
  CommercialOrderV1,
} from './authority'
import type { CommercialCheckoutSessionV1 } from './gateway'
import type {
  CommercialReleaseRegistrationReceiptV1,
  CommercialTextAdventureReviewProjectionV1,
} from './release-delivery'
import {
  parseTextAdventureCommunityCandidateDossierV1,
  type TextAdventureCommunityCandidateDossierV1,
  type TextAdventureCommunitySubmissionV1,
} from '../adventure/community-package'
import {
  canonicalProductProductionJsonV2,
} from '../product-production/hash'
import { PRODUCTION_PRODUCT_KINDS_V1, type ProductionProductKindV1 } from '../types'
import { parseCommercialDiscoveryCursorV1 } from './discovery-cursor'

interface FetchResponseV1 {
  ok: boolean
  status: number
  headers?: { get(name: string): string | null }
  text(): Promise<string>
}

type FetchV1 = (input: string, init: {
  method: 'POST'
  headers: Record<string, string>
  body: string
  signal: AbortSignal
}) => Promise<FetchResponseV1>

export class CommercialHttpErrorV1 extends SfNativeDiagnosticError {
  constructor(
    public readonly code: string,
    message: string | SfNativeDiagnosticFragment,
    public readonly retryable: boolean,
    public readonly status: number | null = null,
  ) {
    super(message, `[commercial-http:${code}] `)
    this.name = 'CommercialHttpErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment, retryable = false, status: number | null = null): never {
  throw new CommercialHttpErrorV1(code, message, retryable, status)
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('protocol', ((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, expected: string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(value).length !== expected.length || Object.keys(value).some(key => !expected.includes(key))) {
    fail('protocol', ((sfDetailP02)=>new SfProjectCopyText("/source_cd969de5c20c1f5600d04789",`${sfDetailP02} 字段不符合协议`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail('protocol', ((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

function nullableText(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string | null {
  return value == null ? null : text(value, label, maximum)
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (!Number.isInteger(value) || Number(value) < minimum) fail('protocol', ((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}

function boolean(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') fail('protocol', ((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function sha(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 64)
  if (!/^[0-9a-f]{64}$/.test(result)) fail('protocol', ((sfDetailP06)=>new SfProjectCopyText("/source_000a244726ec7be93f9463dd",`${sfDetailP06} 不是 sha256`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return result
}

function parseLicense(value: unknown): CommercialLicenseV1 {
  const row = record(value, 'license')
  exact(row, [
    'licenseId', 'licenseVersion', 'allowOfflineExport', 'allowRemix', 'commercialReuse',
    'requiresAttribution', 'termsUrl',
  ], 'license')
  const termsUrl = text(row.termsUrl, 'license.termsUrl')
  try {
    if (new URL(termsUrl).protocol !== 'https:') fail('protocol', new SfProjectCopyText("/source_982228951aa491c6aa88c51a",'license.termsUrl 必须使用 HTTPS'))
  } catch { fail('protocol', new SfProjectCopyText("/source_049945761de763103f93c979",'license.termsUrl 无效')) }
  return {
    licenseId: text(row.licenseId, 'license.licenseId', 200),
    licenseVersion: text(row.licenseVersion, 'license.licenseVersion', 200),
    allowOfflineExport: boolean(row.allowOfflineExport, 'license.allowOfflineExport'),
    allowRemix: boolean(row.allowRemix, 'license.allowRemix'),
    commercialReuse: boolean(row.commercialReuse, 'license.commercialReuse'),
    requiresAttribution: boolean(row.requiresAttribution, 'license.requiresAttribution'),
    termsUrl,
  }
}

function parseListing(value: unknown): CommercialListingV1 {
  const row = record(value, 'listing')
  exact(row, [
    'listingId', 'releaseHash', 'creatorId', 'productType', 'title', 'summary', 'contentWarnings',
    'license', 'currency', 'amountMinor', 'creatorShareBps', 'status', 'rightsConfirmed', 'reviewedBy',
    'reviewReasonCode', 'createdAt', 'updatedAt',
  ], 'listing')
  const products: readonly ProductionProductKindV1[] = PRODUCTION_PRODUCT_KINDS_V1
  if (!products.includes(row.productType as ProductionProductKindV1) || !['draft', 'submitted', 'changes-requested', 'published', 'suspended', 'withdrawn'].includes(String(row.status))
    || !Array.isArray(row.contentWarnings) || row.contentWarnings.some(item => typeof item !== 'string')) {
    fail('protocol', new SfProjectCopyText("/source_701beb975cb6e0bd53027dd6",'listing 枚举或警告字段无效'))
  }
  return {
    listingId: text(row.listingId, 'listing.listingId', 200), releaseHash: sha(row.releaseHash, 'listing.releaseHash'),
    creatorId: text(row.creatorId, 'listing.creatorId', 200), productType: row.productType as ProductionProductKindV1,
    title: text(row.title, 'listing.title'), summary: text(row.summary, 'listing.summary', 4_000),
    contentWarnings: [...row.contentWarnings] as string[], license: parseLicense(row.license),
    currency: text(row.currency, 'listing.currency', 3), amountMinor: integer(row.amountMinor, 'listing.amountMinor'),
    creatorShareBps: integer(row.creatorShareBps, 'listing.creatorShareBps'),
    status: row.status as CommercialListingV1['status'], rightsConfirmed: boolean(row.rightsConfirmed, 'listing.rightsConfirmed'),
    reviewedBy: nullableText(row.reviewedBy, 'listing.reviewedBy', 200),
    reviewReasonCode: nullableText(row.reviewReasonCode, 'listing.reviewReasonCode', 200),
    createdAt: integer(row.createdAt, 'listing.createdAt'), updatedAt: integer(row.updatedAt, 'listing.updatedAt'),
  }
}

function parseOrder(value: unknown): CommercialOrderV1 {
  const row = record(value, 'order')
  exact(row, [
    'orderId', 'listingId', 'releaseHash', 'buyerId', 'creatorId', 'currency', 'amountMinor',
    'creatorShareMinor', 'platformShareMinor', 'status', 'providerReference', 'createdAt', 'updatedAt',
  ], 'order')
  if (!['pending', 'paid', 'failed', 'refunded', 'disputed'].includes(String(row.status))) fail('protocol', new SfProjectCopyText("/source_b5929765d4e38402f03f21e6",'order.status 无效'))
  return {
    orderId: text(row.orderId, 'order.orderId', 200), listingId: text(row.listingId, 'order.listingId', 200),
    releaseHash: sha(row.releaseHash, 'order.releaseHash'), buyerId: text(row.buyerId, 'order.buyerId', 200),
    creatorId: text(row.creatorId, 'order.creatorId', 200), currency: text(row.currency, 'order.currency', 3),
    amountMinor: integer(row.amountMinor, 'order.amountMinor'),
    creatorShareMinor: integer(row.creatorShareMinor, 'order.creatorShareMinor'),
    platformShareMinor: integer(row.platformShareMinor, 'order.platformShareMinor'),
    status: row.status as CommercialOrderV1['status'],
    providerReference: nullableText(row.providerReference, 'order.providerReference'),
    createdAt: integer(row.createdAt, 'order.createdAt'), updatedAt: integer(row.updatedAt, 'order.updatedAt'),
  }
}

function parseEntitlement(value: unknown): CommercialEntitlementV1 | null {
  if (value == null) return null
  const row = record(value, 'entitlement')
  exact(row, [
    'entitlementId', 'orderId', 'listingId', 'releaseHash', 'buyerId', 'license', 'status',
    'hostedAccess', 'localCopyPreserved', 'acquiredAt', 'updatedAt',
  ], 'entitlement')
  if (!['active', 'refunded', 'disputed', 'moderation-hold'].includes(String(row.status))) {
    fail('protocol', new SfProjectCopyText("/source_9d9432f764b62ce6191b9773",'entitlement.status 无效'))
  }
  return {
    entitlementId: text(row.entitlementId, 'entitlement.entitlementId', 200),
    orderId: text(row.orderId, 'entitlement.orderId', 200), listingId: text(row.listingId, 'entitlement.listingId', 200),
    releaseHash: sha(row.releaseHash, 'entitlement.releaseHash'), buyerId: text(row.buyerId, 'entitlement.buyerId', 200),
    license: parseLicense(row.license), status: row.status as CommercialEntitlementV1['status'],
    hostedAccess: boolean(row.hostedAccess, 'entitlement.hostedAccess'),
    localCopyPreserved: boolean(row.localCopyPreserved, 'entitlement.localCopyPreserved'),
    acquiredAt: integer(row.acquiredAt, 'entitlement.acquiredAt'), updatedAt: integer(row.updatedAt, 'entitlement.updatedAt'),
  }
}

function parseCheckout(value: unknown): CommercialCheckoutSessionV1 | null {
  if (value == null) return null
  const row = record(value, 'checkout')
  exact(row, ['checkoutSessionId', 'orderId', 'checkoutUrl', 'expiresAt'], 'checkout')
  const checkoutUrl = text(row.checkoutUrl, 'checkout.checkoutUrl')
  try { if (new URL(checkoutUrl).protocol !== 'https:') fail('protocol', new SfProjectCopyText("/source_922ebf420666fcf574910c35",'checkout URL 必须使用 HTTPS')) } catch {
    fail('protocol', new SfProjectCopyText("/source_dd705072f855dfa79ae7a5a8",'checkout URL 无效'))
  }
  return {
    checkoutSessionId: text(row.checkoutSessionId, 'checkout.checkoutSessionId', 200),
    orderId: text(row.orderId, 'checkout.orderId', 200), checkoutUrl,
    expiresAt: integer(row.expiresAt, 'checkout.expiresAt'),
  }
}

function parseTextAdventureReviewProjection(value: unknown): CommercialTextAdventureReviewProjectionV1 {
  const row = record(value, new SfProjectCopyText("/source_fc1dd7219e35fd08dd440466",'text adventure review projection'))
  exact(row, [
    'schema', 'version', 'status', 'listingId', 'releaseHash', 'bundleHash', 'candidateHash',
    'recordHash', 'verifiedAt', 'dossier', 'evidenceSummary',
  ], new SfProjectCopyText("/source_fc1dd7219e35fd08dd440466",'text adventure review projection'))
  let dossier: TextAdventureCommunityCandidateDossierV1
  try { dossier = parseTextAdventureCommunityCandidateDossierV1(row.dossier) } catch {
    fail('protocol', new SfProjectCopyText("/source_5a781d7e8cd0625a024220d6",'text adventure review dossier 无效'))
  }
  const evidenceSummary = record(row.evidenceSummary, new SfProjectCopyText("/source_4cda9d02229401f56ad496b5",'text adventure review evidence summary'))
  if (row.schema !== 'storyforge.commercial-text-adventure-review-projection'
    || row.version !== 1 || row.status !== 'pending-review'
    || canonicalProductProductionJsonV2(dossier.evidence) !== canonicalProductProductionJsonV2(evidenceSummary)
    || dossier.releaseContentHash !== row.releaseHash
    || dossier.distributionBundleHash !== row.bundleHash) {
    fail('protocol', new SfProjectCopyText("/source_2a47d5d202bcef5155cb63b9",'text adventure review projection 绑定无效'))
  }
  return {
    schema: row.schema,
    version: 1,
    status: row.status,
    listingId: text(row.listingId, new SfProjectCopyText("/source_3fa7b9246e38cc1554307ecf",'text adventure review listingId'), 200),
    releaseHash: sha(row.releaseHash, new SfProjectCopyText("/source_92d7a1122deac855faaccd31",'text adventure review releaseHash')),
    bundleHash: sha(row.bundleHash, new SfProjectCopyText("/source_49fc7e12ecebbe77e7612c4a",'text adventure review bundleHash')),
    candidateHash: sha(row.candidateHash, new SfProjectCopyText("/source_3344c3ca44d76e2f7c3510e7",'text adventure review candidateHash')),
    recordHash: sha(row.recordHash, new SfProjectCopyText("/source_371c76a505301020c74b4612",'text adventure review recordHash')),
    verifiedAt: integer(row.verifiedAt, new SfProjectCopyText("/source_290bc9de3cb10112d9c4a02b",'text adventure review verifiedAt')),
    dossier,
    evidenceSummary: structuredClone(dossier.evidence),
  }
}

function normalizedBaseUrl(value: string): string {
  const raw = value.trim().replace(/\/+$/, '')
  let url: URL
  try { url = new URL(raw) } catch { fail('configuration', new SfProjectCopyText("/source_3f34142ebd1ab81c919ba73f",'市场服务地址无效')) }
  if (url.username || url.password || url.search || url.hash
    || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
    fail('configuration', new SfProjectCopyText("/source_03218d862e9077fa4633dec8",'市场服务必须使用 HTTPS（本机开发地址除外）'))
  }
  return raw
}

export class CommercialHttpClientV1 {
  private readonly baseUrl: string
  private readonly fetchImpl: FetchV1
  private readonly timeoutMs: number

  constructor(input: { baseUrl: string; fetch?: FetchV1; timeoutMs?: number }) {
    this.baseUrl = normalizedBaseUrl(input.baseUrl)
    this.fetchImpl = input.fetch ?? globalThis.fetch?.bind(globalThis)
    this.timeoutMs = input.timeoutMs ?? 30_000
    if (typeof this.fetchImpl !== 'function' || !Number.isInteger(this.timeoutMs)
      || this.timeoutMs < 100 || this.timeoutMs > 300_000) fail('configuration', new SfProjectCopyText("/source_d6c382b060fe816685d0b674",'市场 HTTP 配置无效'))
  }

  async discover(input: {
    productType?: ProductionProductKindV1
    query?: string
    cursor?: string
    limit?: number
  } = {}): Promise<CommercialListingV1[]> {
    return (await this.discoverPage(input)).items
  }

  async discoverPage(input: {
    productType?: ProductionProductKindV1
    query?: string
    cursor?: string
    limit?: number
  } = {}): Promise<{ items: CommercialListingV1[]; nextCursor: string | null }> {
    if (input.cursor != null && !parseCommercialDiscoveryCursorV1({
      value: input.cursor, productType: input.productType, query: input.query,
    })) fail('protocol', new SfProjectCopyText("/source_3525760974e63225a738ea8f",'discover 请求分页游标无效或不属于当前筛选'))
    const { value, response } = await this.postWithResponse(
      '/v1/commercial/discover', input, null, 2_000_000,
    )
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_972535c3e28ec5ae12f0df4c",'discover 响应无效'))
    const nextCursor = response.headers?.get('x-storyforge-next-cursor') ?? null
    if (nextCursor != null && !parseCommercialDiscoveryCursorV1({
      value: nextCursor, productType: input.productType, query: input.query,
    })) {
      fail('protocol', new SfProjectCopyText("/source_44cd29a20735b13a4a41d124",'discover 分页游标无效'))
    }
    return { items: value.map(parseListing), nextCursor }
  }

  async createListing(input: {
    accessToken: string
    requestId: string
    releaseHash: string
    productType: ProductionProductKindV1
    title: string
    summary: string
    contentWarnings: string[]
    license: CommercialLicenseV1
    currency: string
    amountMinor: number
    creatorShareBps: number
  }): Promise<CommercialListingV1> {
    assertCurrentProductEntryV1('platform.marketplace')
    const { accessToken, ...body } = input
    return parseListing(await this.post('/v1/commercial/listings', body, accessToken))
  }

  async myListings(accessToken: string): Promise<CommercialListingV1[]> {
    const value = await this.post('/v1/commercial/listings/mine', {}, accessToken)
    if (!Array.isArray(value) || value.length > 100_000) fail('protocol', new SfProjectCopyText("/source_40a41efd72b78d5b967dc555",'my listings 响应无效'))
    return value.map(parseListing)
  }

  async reviewQueue(accessToken: string): Promise<CommercialListingV1[]> {
    const value = await this.post('/v1/commercial/listings/review-queue', {}, accessToken)
    if (!Array.isArray(value) || value.length > 100_000) fail('protocol', new SfProjectCopyText("/source_9b31c54af6787478e9c955ed",'review queue 响应无效'))
    return value.map(parseListing)
  }

  async publishListing(input: {
    accessToken: string
    requestId: string
    listingId: string
  }): Promise<CommercialListingV1> {
    assertCurrentProductEntryV1('platform.marketplace')
    const { accessToken, ...body } = input
    return parseListing(await this.post('/v1/commercial/listings/publish', {
      ...body, rightsConfirmed: true,
    }, accessToken))
  }

  async requestListingChanges(input: {
    accessToken: string; requestId: string; listingId: string; reasonCode: string
  }): Promise<CommercialListingV1> {
    const { accessToken, ...body } = input
    return parseListing(await this.post('/v1/commercial/listings/request-changes', body, accessToken))
  }

  async reviseListing(input: {
    accessToken: string
    requestId: string
    listingId: string
    releaseHash: string
    title: string
    summary: string
    contentWarnings: string[]
    license: CommercialLicenseV1
    currency: string
    amountMinor: number
    creatorShareBps: number
  }): Promise<CommercialListingV1> {
    assertCurrentProductEntryV1('platform.marketplace')
    const { accessToken, ...body } = input
    return parseListing(await this.post('/v1/commercial/listings/revise', body, accessToken))
  }

  async submitListing(input: {
    accessToken: string
    requestId: string
    listingId: string
  }): Promise<CommercialListingV1> {
    assertCurrentProductEntryV1('platform.marketplace')
    const { accessToken, ...body } = input
    return parseListing(await this.post('/v1/commercial/listings/submit', {
      ...body, rightsConfirmed: true,
    }, accessToken))
  }

  async suspendListing(input: {
    accessToken: string; requestId: string; listingId: string; reasonCode: string
  }): Promise<CommercialListingV1> {
    const { accessToken, ...body } = input
    return parseListing(await this.post('/v1/commercial/listings/suspend', body, accessToken))
  }

  async withdrawListing(input: {
    accessToken: string; requestId: string; listingId: string
  }): Promise<CommercialListingV1> {
    const { accessToken, ...body } = input
    return parseListing(await this.post('/v1/commercial/listings/withdraw', body, accessToken))
  }

  async acquire(input: { accessToken: string; requestId: string; listingId: string }): Promise<{
    order: CommercialOrderV1
    entitlement: CommercialEntitlementV1 | null
    checkout: CommercialCheckoutSessionV1 | null
  }> {
    assertCurrentProductEntryV1('platform.marketplace')
    const { accessToken, ...body } = input
    const row = record(await this.post('/v1/commercial/acquisitions', body, accessToken), 'acquisition')
    exact(row, ['order', 'entitlement', 'checkout'], 'acquisition')
    const order = parseOrder(row.order)
    const entitlement = parseEntitlement(row.entitlement)
    const checkout = parseCheckout(row.checkout)
    if ((order.status === 'pending') !== Boolean(checkout)
      || (checkout && checkout.orderId !== order.orderId)
      || (entitlement && entitlement.orderId !== order.orderId)) fail('protocol', new SfProjectCopyText("/source_2b8ab2a3914e23029b057d75",'acquisition 回执不闭合'))
    return { order, entitlement, checkout }
  }

  async registerRelease(input: {
    accessToken: string
    requestId: string
    bundle: ProductDistributionBundleV2
    listingId?: string
    textAdventureCandidate?: TextAdventureCommunitySubmissionV1
  }): Promise<CommercialReleaseRegistrationReceiptV1> {
    assertCurrentProductEntryV1('platform.marketplace')
    input = structuredClone(input)
    const bundle = await verifyProductDistributionBundleV2(input.bundle)
    const hasCandidate = input.listingId != null || input.textAdventureCandidate != null
    if ((input.listingId == null) !== (input.textAdventureCandidate == null)) {
      fail('protocol', new SfProjectCopyText("/source_1912afc5edb81b4095ef8af0",'文字冒险候选上传必须同时携带 listingId 与候选证据'))
    }
    assertCurrentProductEntryV1('platform.marketplace')
    const row = record(await this.post('/v1/commercial/releases/register', {
      requestId: input.requestId, bundle,
      ...(hasCandidate ? {
        listingId: input.listingId,
        textAdventureCandidate: input.textAdventureCandidate,
      } : {}),
    }, input.accessToken, 2_000_000), new SfProjectCopyText("/source_4220496078a52ef90de27912",'release registration'))
    const hasReview = 'textAdventureReview' in row
    exact(row, hasReview
      ? ['releaseHash', 'bundleHash', 'duplicate', 'textAdventureReview']
      : ['releaseHash', 'bundleHash', 'duplicate'], new SfProjectCopyText("/source_4220496078a52ef90de27912",'release registration'))
    const result: CommercialReleaseRegistrationReceiptV1 = {
      releaseHash: sha(row.releaseHash, new SfProjectCopyText("/source_686d6565bb8b09e07ce642eb",'release registration.releaseHash')),
      bundleHash: sha(row.bundleHash, new SfProjectCopyText("/source_3768719b15596608e46ba147",'release registration.bundleHash')),
      duplicate: boolean(row.duplicate, new SfProjectCopyText("/source_8cacdb720dd6217ee419118a",'release registration.duplicate')),
    }
    if (result.releaseHash !== bundle.productRelease.contentHash || result.bundleHash !== bundle.bundleHash) {
      fail('protocol', new SfProjectCopyText("/source_6a5dbf9dad9b97855324613d",'release registration 回执与上传包不一致'))
    }
    if (hasCandidate !== hasReview) fail('protocol', new SfProjectCopyText("/source_7153f9903fbd6dc8486c4c18",'release registration 候选审核回执缺失或意外出现'))
    if (hasReview) {
      const review = record(row.textAdventureReview, new SfProjectCopyText("/source_599ed81b16d0da32150ece80",'release registration.textAdventureReview'))
      exact(review, ['schema', 'version', 'status', 'listingId', 'candidateHash', 'recordHash'], new SfProjectCopyText("/source_599ed81b16d0da32150ece80",'release registration.textAdventureReview'))
      if (review.schema !== 'storyforge.commercial-text-adventure-review-projection'
        || review.version !== 1 || review.status !== 'pending-review'
        || review.listingId !== input.listingId
        || review.candidateHash !== input.textAdventureCandidate?.candidateHash) {
        fail('protocol', new SfProjectCopyText("/source_49c64138ab76f23cde981cc7",'release registration 候选审核回执绑定无效'))
      }
      result.textAdventureReview = {
        schema: review.schema,
        version: 1,
        status: review.status,
        listingId: text(review.listingId, new SfProjectCopyText("/source_186938eb8f127e2cd02c5cc7",'release registration.textAdventureReview.listingId'), 200),
        candidateHash: sha(review.candidateHash, new SfProjectCopyText("/source_e9209a34ab28664d9dec8657",'release registration.textAdventureReview.candidateHash')),
        recordHash: sha(review.recordHash, new SfProjectCopyText("/source_eb6395cac37783af2ed51ae0",'release registration.textAdventureReview.recordHash')),
      }
    }
    return result
  }

  async reviewTextAdventureCandidate(input: {
    accessToken: string
    listingId: string
  }): Promise<CommercialTextAdventureReviewProjectionV1> {
    return parseTextAdventureReviewProjection(await this.post('/v1/commercial/releases/review-candidate', {
      listingId: input.listingId,
    }, input.accessToken))
  }

  async downloadRelease(input: { accessToken: string; releaseHash: string }): Promise<{
    bundle: ProductDistributionBundleV2
    provenance: MarketplaceImportProvenanceV2
  }> {
    const row = record(await this.post('/v1/commercial/releases/download', {
      releaseHash: input.releaseHash,
    }, input.accessToken, 380 * 1024 * 1024), new SfProjectCopyText("/source_89a3b3453869517c73482a04",'release download'))
    exact(row, ['authorization', 'bundle'], new SfProjectCopyText("/source_89a3b3453869517c73482a04",'release download'))
    const authorization = record(row.authorization, new SfProjectCopyText("/source_24f61075d02d0ec331f84813",'release authorization'))
    exact(authorization, [
      'releaseHash', 'listingId', 'orderId', 'entitlementId', 'license', 'attribution',
      'localCopyPreserved', 'acquiredAt',
    ], new SfProjectCopyText("/source_24f61075d02d0ec331f84813",'release authorization'))
    if (!Array.isArray(authorization.attribution) || authorization.attribution.some(item => typeof item !== 'string')) {
      fail('protocol', new SfProjectCopyText("/source_d93d9e3b2af5f6a9764af15c",'release authorization.attribution 无效'))
    }
    const bundle = await verifyProductDistributionBundleV2(row.bundle)
    if (sha(authorization.releaseHash, new SfProjectCopyText("/source_03c0065bc38923e08a157bd4",'release authorization.releaseHash')) !== bundle.productRelease.contentHash) {
      fail('protocol', new SfProjectCopyText("/source_4eb8553a1bf73edb50cc0fbc",'下载授权与发行物哈希不一致'))
    }
    return {
      bundle,
      provenance: {
        listingId: text(authorization.listingId, new SfProjectCopyText("/source_c332c89781793e66d0676165",'release authorization.listingId'), 200),
        orderId: nullableText(authorization.orderId, new SfProjectCopyText("/source_90b3a3fed4159fe848fb5818",'release authorization.orderId'), 200),
        entitlementId: nullableText(authorization.entitlementId, new SfProjectCopyText("/source_2b0d712bd274a73c62ab7980",'release authorization.entitlementId'), 200),
        license: parseLicense(authorization.license),
        attribution: [...authorization.attribution] as string[],
        localCopyPreserved: boolean(authorization.localCopyPreserved, new SfProjectCopyText("/source_b11011912217d8872f1463ec",'release authorization.localCopyPreserved')),
        acquiredAt: integer(authorization.acquiredAt, new SfProjectCopyText("/source_c0e157a848f39938bc740fd6",'release authorization.acquiredAt')),
      },
    }
  }

  private async post(path: string, body: unknown, accessToken: string | null, maximumResponseBytes = 2_000_000) {
    return (await this.postWithResponse(path, body, accessToken, maximumResponseBytes)).value
  }

  private async postWithResponse(
    path: string,
    body: unknown,
    accessToken: string | null,
    maximumResponseBytes = 2_000_000,
  ): Promise<{ value: unknown; response: FetchResponseV1 }> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs)
    try {
      const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' }
      if (accessToken) headers.authorization = `Bearer ${accessToken}`
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal,
      })
      const raw = await response.text()
      if (new TextEncoder().encode(raw).byteLength > maximumResponseBytes) fail('response_too_large', new SfProjectCopyText("/source_d5748fb9eef07a0ac083b33a",'市场响应超过客户端上限'))
      let value: unknown
      try { value = JSON.parse(raw) } catch { fail('protocol', new SfProjectCopyText("/source_7aa469d77c4ddd0c63b0eb69",'市场响应不是合法 JSON')) }
      if (!response.ok) {
        const error = record(value, new SfProjectCopyText("/source_b29ea827089649e3d948d9da",'error response'))
        const code = typeof error.code === 'string' ? error.code : 'request_failed'
        const message = readServiceMessage(error, new SfProjectCopyText('/source_e6be9b5a46243eaa990fb59f', '市场请求失败'))
        fail(code, message, response.status === 408 || response.status === 429 || response.status >= 500, response.status)
      }
      return { value, response }
    } catch (error) {
      if (error instanceof CommercialHttpErrorV1) throw error
      if (controller.signal.aborted) fail('timeout', new SfProjectCopyText("/source_9f4713106f2273acb155815f",'市场请求超时'), true)
      fail('network', new SfProjectCopyText("/source_30ff73cd4a12be77f60c94db",'无法连接市场服务'), true)
    } finally {
      clearTimeout(timeout)
    }
  }
}
