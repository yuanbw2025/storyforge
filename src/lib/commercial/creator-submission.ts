import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import { exportProductDistributionBundleV2, type ProductDistributionBundleV2 } from '../product-platform/distribution-bundle'
import { createTextAdventureCommunitySubmissionV1, exportTextAdventureCommunityPackageV1, type TextAdventureCommunityPackageV1 } from '../adventure/community-package'
import { isProductionProductKindV1, type ProductionProductKindV1, type ProductRelease, type WorkspaceScope } from '../types'
import type { CommercialHttpClientV1 } from './http-client'
import type { CommercialListingV1 } from './authority'

export interface LocalReleaseView {
  row: ProductRelease
  productType: ProductionProductKindV1
  title: string
}

export function releaseView(row: ProductRelease): LocalReleaseView | null {
  try {
    const manifest = JSON.parse(row.manifestJson) as {
      productType?: ProductionProductKindV1
      runtimePackage?: { definition?: { title?: string } }
      definition?: { title?: string }
    }
    if (row.productType !== manifest.productType
      || !isProductionProductKindV1(row.productType)) return null
    return {
      row, productType: row.productType,
      title: manifest.runtimePackage?.definition?.title || manifest.definition?.title || row.label,
    }
  } catch { return null }
}

type Source = { scope: WorkspaceScope; productReleaseId: number }
type CreatorClient = Pick<CommercialHttpClientV1, 'createListing' | 'reviseListing' | 'registerRelease' | 'submitListing' | 'myListings'>
export type CreatorTermsV1 = { title: string; summary: string; amountMinor: number; allowRemix: boolean; requiresAttribution: boolean }

export async function prepareCreatorReleaseV1(input: Source & {
  productType: ProductionProductKindV1
  exportBundle?: (source: Source) => Promise<ProductDistributionBundleV2>
  exportTextAdventureCandidate?: (source: Source) => Promise<TextAdventureCommunityPackageV1>
}) {
  const source = { scope: input.scope, productReleaseId: input.productReleaseId }
  const candidate = input.productType === 'text-adventure'
    ? await (input.exportTextAdventureCandidate ?? exportTextAdventureCommunityPackageV1)(source) : null
  const bundle = candidate?.distributionBundle ?? await (input.exportBundle ?? exportProductDistributionBundleV2)(source)
  return { bundle, candidate, productType: input.productType }
}

export function creatorSubmissionIdsV1() {
  return {
    createRequestId: 'listing.' + crypto.randomUUID(),
    reviseRequestId: 'listing-revise.' + crypto.randomUUID(),
    uploadRequestId: 'upload.' + crypto.randomUUID(),
    submitRequestId: 'submit.' + crypto.randomUUID(),
  }
}

export function creatorListingTermsV1(terms: CreatorTermsV1) {
  return {
    title: terms.title.trim(), summary: terms.summary.trim(), contentWarnings: [] as string[],
    license: {
      licenseId: 'storyforge.creator-standard', licenseVersion: '1.0.0', allowOfflineExport: true,
      allowRemix: terms.allowRemix, commercialReuse: false, requiresAttribution: terms.requiresAttribution,
      termsUrl: 'https://storyforge.example/licenses/creator-standard-1',
    },
    currency: 'CNY', amountMinor: terms.amountMinor, creatorShareBps: 8_000,
  }
}

/** One native submission path. Callers retain the same request IDs for an interrupted intent. */
export async function submitCreatorReleaseV1(input: {
  client: CreatorClient
  accessToken: string
  ids: ReturnType<typeof creatorSubmissionIdsV1>
  prepared: Awaited<ReturnType<typeof prepareCreatorReleaseV1>>
  terms: CreatorTermsV1
  revisionListingId?: string | null
  verifyDraft?: (listing: CommercialListingV1) => Promise<void>
}) {
  const { client, accessToken, ids, revisionListingId, prepared: { bundle, candidate, productType } } = input
  const listingInput = { releaseHash: bundle.productRelease.contentHash, ...creatorListingTermsV1(input.terms) }
  assertCurrentProductEntryV1('platform.marketplace')
  const listing = revisionListingId
    ? await client.reviseListing({ accessToken, requestId: ids.reviseRequestId, listingId: revisionListingId, ...listingInput })
    : await client.createListing({ accessToken, requestId: ids.createRequestId, productType, ...listingInput })
  await input.verifyDraft?.(listing)
  assertCurrentProductEntryV1('platform.marketplace')
  await client.registerRelease({
    accessToken, requestId: ids.uploadRequestId, bundle,
    ...(candidate ? {
      listingId: listing.listingId,
      textAdventureCandidate: createTextAdventureCommunitySubmissionV1(candidate),
    } : {}),
  })
  assertCurrentProductEntryV1('platform.marketplace')
  const submitted = await client.submitListing({ accessToken, requestId: ids.submitRequestId, listingId: listing.listingId })
  return { listing, submitted, listings: await client.myListings(accessToken) }
}
