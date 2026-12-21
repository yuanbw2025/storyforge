import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import {
  canonicalProductProductionJsonV2,
  hashProductProductionValueV2,
  isSha256Hash,
} from '../product-production/hash'
import {
  discardUnreferencedMediaBlobObjectsV1,
  putMediaBlobObject,
  sha256MediaData,
} from '../product-production/media-blob-store'
import { readProductReleaseMediaBytes } from '../product-production/release-media'
import { prepareCommunityPrototypeProductReleaseV1 } from '../product-production/adoption'
import { createBuildProductMediaResolver } from '../product-production/media-resolver'
import { verifyProductReleaseManifestV1 } from '../product-production/runtime-package'
import type {
  FrozenRuntimeMediaAssetV2,
  ProductRelease,
  ProductReleaseManifestV1,
  ProductMediaAsset,
  ProductMediaBlob,
  ProductReleaseDistributionProvenanceV1,
  ProductReleaseMarketplaceProvenanceV1,
  ProductRuntimeSession,
  WorkspaceScope,
} from '../types'
import { assertProductReleaseUnchanged } from '../product/releases'
import { transactionTablesForReferenceCascade } from '../registry/lifecycle'
import { sanitizeSvgWithReportV1 } from '../utils/sanitize-svg'
import { cascadeRegisteredReferences } from '../workspace/lifecycle'
import {
  assertRecordInScope,
  resolveScope,
  scopeTransactionTables,
  stampNewRecord,
} from '../workspace/scope'

export interface ProductDistributionMediaV2 {
  asset: FrozenRuntimeMediaAssetV2
  dataBase64: string
}

/**
 * Self-contained upper-product distribution contract.
 *
 * The source world is provenance only. A distribution package never embeds,
 * recreates or dereferences WorldRelease tables; runtime truth is the frozen
 * ProductRelease manifest and its product-owned media.
 */
export interface ProductDistributionBundleV2 {
  schema: 'storyforge.product-distribution-bundle'
  version: 2
  productRelease: { contentHash: string; manifest: ProductReleaseManifestV1 }
  sourceWorld: { contentHash: string }
  media: ProductDistributionMediaV2[]
  bundleHash: string
}

export interface MarketplaceImportProvenanceV2 {
  listingId: string
  orderId: string | null
  entitlementId: string | null
  license: ProductReleaseMarketplaceProvenanceV1['license']
  attribution: string[]
  localCopyPreserved: boolean
  acquiredAt: number
}

export interface LocalFileImportProvenanceV1 {
  candidatePackageHash: string
  originalReleaseHash: string
  candidateStatus: 'eligible-for-community-submission'
}

export const DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1 = 'delete-imported-product-release-copy'

export interface DeleteImportedProductReleaseResultV1 {
  productReleaseId: number
  source: ProductReleaseDistributionProvenanceV1['source']
  deletedSessionCount: number
  deletedMediaAssetCount: number
  deletedMediaBindingCount: number
  reclaimedBlobObjectIds: number[]
  retainedBlobObjectIds: number[]
}

interface ImportedProductReleaseRemovalV1 {
  release: ProductRelease & { id: number; distributionProvenance: ProductReleaseDistributionProvenanceV1 }
  sessions: ProductRuntimeSession[]
  mediaAssetIds: number[]
  mediaBindingIds: number[]
  blobObjectIds: number[]
}

const MAXIMUM_DISTRIBUTION_BYTES = 256 * 1024 * 1024

function encodeBase64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

function decodeBase64(value: unknown, expectedBytes: number): ArrayBuffer {
  if (typeof value !== 'string'
    || value.length > Math.ceil(expectedBytes / 3) * 4 + 4
    || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new SfProjectCopyError("/source_7e5c217b4b8a40ba0ae6c7f5", '[distribution] 媒资 base64 无效或超限')
  }
  let binary: string
  try {
    binary = atob(value)
  } catch {
    throw new SfProjectCopyError("/source_9867ea5056ff52a474ec9a18", '[distribution] 媒资 base64 无法解码')
  }
  if (binary.length !== expectedBytes) {
    throw new SfProjectCopyError("/source_e3e2050ea2cec9f729126d5c", '[distribution] 媒资解码大小与清单不一致')
  }
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes.buffer
}

function assertDistributionSvgAlreadySanitized(data: ArrayBuffer, assetKey: string): void {
  let raw: string
  try {
    raw = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    throw ((sfErrorP08) => new SfProjectCopyError("/source_32589fcbc5c874fd261ee299", `[distribution] SVG 不是有效 UTF-8:${sfErrorP08}`, {p0: sfErrorP08}))(`${(assetKey)}`)
  }
  const report = sanitizeSvgWithReportV1(raw)
  if (!report.sanitized || report.removedUnsafeContent) {
    throw ((sfErrorP07) => new SfProjectCopyError("/source_83c42554f5bc11cb91f985c2", `[distribution] SVG 未经受治理净化或包含不安全内容:${sfErrorP07}`, {p0: sfErrorP07}))(`${(assetKey)}`)
  }
}

function exactKeys(value: Record<string, unknown>, expected: string[], label: string): void {
  const actual = Object.keys(value)
  if (actual.length !== expected.length || actual.some(key => !expected.includes(key))) {
    throw ((sfErrorP06) => new SfProjectCopyError("/source_e92be5f5e7e3006f6a1efe84", `[distribution] ${sfErrorP06} 字段不符合合同`, {p0: sfErrorP06}))(`${(label)}`)
  }
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP05) => new SfProjectCopyError("/source_24aae047b5e1ba4578a8ebd3", `[distribution] ${sfErrorP05} 必须是对象`, {p0: sfErrorP05}))(`${(label)}`)
  }
  return value as Record<string, unknown>
}

async function verifiedBundle(value: unknown): Promise<{
  bundle: ProductDistributionBundleV2
  decodedMedia: Array<{ asset: FrozenRuntimeMediaAssetV2; data: ArrayBuffer; sanitizedSvg: boolean }>
}> {
  const raw = record(value, 'bundle')
  exactKeys(raw, ['schema', 'version', 'productRelease', 'sourceWorld', 'media', 'bundleHash'], 'bundle')
  if (raw.schema !== 'storyforge.product-distribution-bundle'
    || raw.version !== 2
    || !isSha256Hash(raw.bundleHash)
    || !Array.isArray(raw.media)) {
    throw new SfProjectCopyError("/source_304214b93338edc9716752d0", '[distribution] 分发包结构无效')
  }
  const game = record(raw.productRelease, 'productRelease')
  const sourceWorld = record(raw.sourceWorld, 'sourceWorld')
  exactKeys(game, ['contentHash', 'manifest'], 'productRelease')
  exactKeys(sourceWorld, ['contentHash'], 'sourceWorld')
  if (!isSha256Hash(game.contentHash) || !isSha256Hash(sourceWorld.contentHash)) {
    throw new SfProjectCopyError("/source_59e7357b350d3c0a4c40648e", '[distribution] Release contentHash 无效')
  }
  const productManifest = await verifyProductReleaseManifestV1(game.manifest)
  if (await hashProductProductionValueV2(productManifest) !== game.contentHash) {
    throw new SfProjectCopyError("/source_707fd7849f04fc6e3416c176", '[distribution] ProductRelease contentHash 不一致')
  }
  if (productManifest.sourceWorldRelease.contentHash !== sourceWorld.contentHash) {
    throw new SfProjectCopyError("/source_7ea61c72660e25003af0a9ec", '[distribution] ProductRelease 世界来源证明不一致')
  }

  const expectedAssets = productManifest.runtimePackage.presentation?.assets ?? []
  if (raw.media.length !== expectedAssets.length) {
    throw new SfProjectCopyError("/source_1314727ee9dd9e7c5596a669", '[distribution] 分发媒资数量不闭合')
  }
  const expectedByKey = new Map(
    expectedAssets.map(asset => [`${asset.assetKey}\u0000${asset.version}`, asset]),
  )
  const decodedMedia: Array<{
    asset: FrozenRuntimeMediaAssetV2
    data: ArrayBuffer
    sanitizedSvg: boolean
  }> = []
  let totalBytes = 0
  for (const item of raw.media) {
    const media = record(item, 'media')
    exactKeys(media, ['asset', 'dataBase64'], 'media')
    const asset = media.asset as FrozenRuntimeMediaAssetV2
    const expected = expectedByKey.get(`${asset?.assetKey}\u0000${asset?.version}`)
    if (!expected || canonicalProductProductionJsonV2(asset) !== canonicalProductProductionJsonV2(expected)) {
      throw new SfProjectCopyError("/source_cc3430daee06866ead78a968", '[distribution] 媒资元数据未被 RuntimePackage 冻结')
    }
    if (!Number.isInteger(asset.byteSize) || asset.byteSize < 1) {
      throw new SfProjectCopyError("/source_186776978662044230489b45", '[distribution] 媒资 byteSize 无效')
    }
    totalBytes += asset.byteSize
    if (totalBytes > MAXIMUM_DISTRIBUTION_BYTES) {
      throw new SfProjectCopyError("/source_192a2ef6c9fe6cf577079e73", '[distribution] 分发包媒资超过 256MiB')
    }
    const data = decodeBase64(media.dataBase64, asset.byteSize)
    if (await sha256MediaData(data) !== asset.blobContentHash
      || asset.contentHash !== asset.blobContentHash) {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_319f11a8e96cac4fb449e13b", `[distribution] 媒资哈希不一致:${sfErrorP04}`, {p0: sfErrorP04}))(`${(asset.assetKey)}`)
    }
    const sanitizedSvg = asset.mimeType === 'image/svg+xml'
    if (sanitizedSvg) assertDistributionSvgAlreadySanitized(data, asset.assetKey)
    decodedMedia.push({ asset: structuredClone(asset), data, sanitizedSvg })
    expectedByKey.delete(`${asset.assetKey}\u0000${asset.version}`)
  }
  if (expectedByKey.size) {
    throw new SfProjectCopyError("/source_332c340a46235d60ae07f107", '[distribution] RuntimePackage 媒资未完整交付')
  }
  const payload = {
    schema: raw.schema,
    version: raw.version,
    productRelease: { contentHash: game.contentHash, manifest: productManifest },
    sourceWorld: { contentHash: sourceWorld.contentHash },
    media: raw.media,
  }
  if (await hashProductProductionValueV2(payload) !== raw.bundleHash) {
    throw new SfProjectCopyError("/source_139b74028db80debb8c19a8b", '[distribution] 分发包 bundleHash 不一致')
  }
  return {
    bundle: { ...payload, bundleHash: raw.bundleHash } as ProductDistributionBundleV2,
    decodedMedia,
  }
}

export async function verifyProductDistributionBundleV2(value: unknown): Promise<ProductDistributionBundleV2> {
  return (await verifiedBundle(value)).bundle
}

export async function exportProductDistributionBundleV2(input: {
  scope: WorkspaceScope
  productReleaseId: number
}): Promise<ProductDistributionBundleV2> {
  const scope = await resolveScope({ scope: input.scope })
  const release = await db.productReleases.get(input.productReleaseId)
  if (!release || !await assertRecordInScope(scope, 'productReleases', release, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_af9f38d3e45bd0aa7e3cb2ff", '[distribution] ProductRelease 不存在或跨 Work')
  }
  await assertProductReleaseUnchanged(release.id!)
  const manifest = await verifyProductReleaseManifestV1(release.manifestJson)
  const media: ProductDistributionMediaV2[] = []
  for (const asset of manifest.runtimePackage.presentation?.assets ?? []) {
    const data = await readProductReleaseMediaBytes({
      scope,
      productReleaseId: release.id!,
      asset,
    })
    media.push({ asset: structuredClone(asset), dataBase64: encodeBase64(data) })
  }
  const payload = {
    schema: 'storyforge.product-distribution-bundle' as const,
    version: 2 as const,
    productRelease: { contentHash: release.contentHash, manifest },
    sourceWorld: { contentHash: manifest.sourceWorldRelease.contentHash },
    media,
  }
  const bundle = { ...payload, bundleHash: await hashProductProductionValueV2(payload) }
  await verifyProductDistributionBundleV2(bundle)
  return bundle
}

/**
 * Export a release-ready Build as an explicitly non-commercial repository
 * prototype. This does not create a formal local ProductRelease and therefore
 * cannot bypass the commercial-rights adoption gate. The catalog importer adds
 * the community license provenance when a player installs the verified bundle.
 */
export async function exportCommunityPrototypeDistributionBundleV2(input: {
  scope: WorkspaceScope
  productionId: number
}): Promise<ProductDistributionBundleV2> {
  const scope = await resolveScope({ scope: input.scope })
  const prepared = await prepareCommunityPrototypeProductReleaseV1({
    scope,
    productionId: input.productionId,
  })
  const resolver = await createBuildProductMediaResolver({
    scope,
    productBuildId: prepared.productBuildId,
    preview: prepared.preview,
  })
  try {
    const media: ProductDistributionMediaV2[] = []
    let totalBytes = 0
    for (const asset of prepared.productRelease.manifest.runtimePackage.presentation?.assets ?? []) {
      totalBytes += asset.byteSize
      if (totalBytes > MAXIMUM_DISTRIBUTION_BYTES) {
        throw new SfProjectCopyError("/source_4a54d868494a299c4b01d6f3", '[distribution] 社区原型媒资超过 256MiB')
      }
      const data = await (await resolver.read(asset.assetKey)).arrayBuffer()
      media.push({ asset: structuredClone(asset), dataBase64: encodeBase64(data) })
    }
    const payload = {
      schema: 'storyforge.product-distribution-bundle' as const,
      version: 2 as const,
      productRelease: prepared.productRelease,
      sourceWorld: { contentHash: prepared.productRelease.manifest.sourceWorldRelease.contentHash },
      media,
    }
    const bundle = { ...payload, bundleHash: await hashProductProductionValueV2(payload) }
    await verifyProductDistributionBundleV2(bundle)
    return bundle
  } finally {
    resolver.dispose()
  }
}

function validateProvenance(value: MarketplaceImportProvenanceV2): MarketplaceImportProvenanceV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).some(key => ![
      'listingId', 'orderId', 'entitlementId', 'license', 'attribution',
      'localCopyPreserved', 'acquiredAt',
    ].includes(key))
    || !value.license || typeof value.license !== 'object' || Array.isArray(value.license)
    || Object.keys(value.license).length !== 7
    || Object.keys(value.license).some(key => ![
      'licenseId', 'licenseVersion', 'allowOfflineExport', 'allowRemix',
      'commercialReuse', 'requiresAttribution', 'termsUrl',
    ].includes(key))
    || value.license.allowOfflineExport !== true
    || ['allowRemix', 'commercialReuse', 'requiresAttribution']
      .some(key => typeof value.license[key as keyof typeof value.license] !== 'boolean')
    || value.localCopyPreserved !== true
    || !Number.isInteger(value.acquiredAt)
    || value.acquiredAt < 0
    || !Array.isArray(value.attribution)
    || value.attribution.length > 100
    || !/^listing\.[A-Za-z0-9._:-]+$/.test(value.listingId)
    || (value.orderId != null && !/^order\.[A-Za-z0-9._:-]+$/.test(value.orderId))
    || (value.entitlementId != null && !/^entitlement\.[A-Za-z0-9._:-]+$/.test(value.entitlementId))
    || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value.license.licenseId)
    || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value.license.licenseVersion)) {
    throw new SfProjectCopyError("/source_dc2e19f6e9375b08224d397a", '[distribution] 市场导入许可或来源回执无效')
  }
  let termsUrl: URL
  try {
    termsUrl = new URL(value.license.termsUrl)
  } catch {
    throw new SfProjectCopyError("/source_8328f89e8d9a598527d8c49a", '[distribution] 市场许可条款 URL 无效')
  }
  if (termsUrl.protocol !== 'https:' || value.license.termsUrl.length > 2_000) {
    throw new SfProjectCopyError("/source_2987eaa357cbe4b7faa66b48", '[distribution] 市场许可条款必须使用 HTTPS')
  }
  const attribution = value.attribution.map((item, index) => {
    if (typeof item !== 'string' || !item.trim() || item.length > 1_000) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_f48dfe10cd2c3e7c8fada6fd", `[distribution] attribution[${sfErrorP03}] 无效`, {p0: sfErrorP03}))(`${(index)}`)
    }
    return item.trim().normalize('NFC')
  })
  if (new Set(attribution).size !== attribution.length) {
    throw new SfProjectCopyError("/source_2fa0f06e94537c498d610345", '[distribution] attribution 不能重复')
  }
  if (value.license.requiresAttribution && attribution.length === 0) {
    throw new SfProjectCopyError("/source_f77d6eb427b7fa58bcd9b1f1", '[distribution] 当前许可要求归因信息')
  }
  return { ...structuredClone(value), attribution }
}

async function installProductDistributionV2(input: {
  source: 'marketplace' | 'community-bundle'
  scope: WorkspaceScope
  bundle: unknown
  provenance: MarketplaceImportProvenanceV2
}): Promise<ProductRelease> {
  const scope = await resolveScope({ scope: input.scope })
  const verified = await verifiedBundle(input.bundle)
  const provenance = validateProvenance(input.provenance)
  return importVerifiedProductDistributionV2({
    scope,
    verified,
    productionKeyPrefix: input.source === 'marketplace' ? 'marketplace' : 'community',
    labelSuffix: input.source === 'marketplace' ? getProjectCopy().text('/source_3eb34adc9aac8df9fe9d2509') : getProjectCopy().text('/source_58ded585e3b69fe7dc91e551'),
    distributionProvenance: {
      source: input.source,
      ...provenance,
      importedAt: Date.now(),
    },
  })
}

export async function importLocalProductDistributionV2(input: {
  scope: WorkspaceScope
  bundle: unknown
  provenance: LocalFileImportProvenanceV1
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>
  installationOperationId?: string
}): Promise<ProductRelease> {
  const scope = await resolveScope({ scope: input.scope })
  const verified = await verifiedBundle(input.bundle)
  if (!isSha256Hash(input.provenance?.candidatePackageHash)
    || input.provenance?.originalReleaseHash !== verified.bundle.productRelease.contentHash
    || input.provenance?.candidateStatus !== 'eligible-for-community-submission') {
    throw new SfProjectCopyError("/source_e0440ad487a40b74ee8dcd1a", '[distribution] 本地文字冒险候选包来源无效')
  }
  if (input.installationOperationId !== undefined && (!input.assertCommitAuthority ||
    !/^op_[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(input.installationOperationId))) {
    throw new SfProjectCopyError('/source_50c6d71b9ec457ecfc14bc9a', '[distribution] 本地包安装回执身份无效')
  }
  return importVerifiedProductDistributionV2({
    scope,
    verified,
    productionKeyPrefix: 'local-file',
    labelSuffix: getProjectCopy().text('/source_732dce19e38f9f2b8cb64df9'),
    assertCommitAuthority: input.assertCommitAuthority,
    distributionProvenance: {
      source: 'local-file',
      candidatePackageHash: input.provenance.candidatePackageHash,
      originalReleaseHash: input.provenance.originalReleaseHash,
      candidateStatus: input.provenance.candidateStatus,
      remoteCreatorIdentityVerified: false,
      localCopyPreserved: true,
      importedAt: Date.now(),
      ...(input.installationOperationId !== undefined && { installationOperationId: input.installationOperationId }),
    },
  })
}

export interface LocalProductBundleInstallAuthorityV1 {
  tables: readonly Table[]
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
  recordInstall: (result: { release: ProductRelease; reused: boolean }, transaction: Transaction) => Promise<void>
}

/** Install an explicitly selected self-contained package, without inventing a
 * catalog entry, candidate review, license, order or entitlement. The expected
 * product closes the caller's UI boundary before any Blob or Release write. */
export async function importLocalProductBundleV1(input: {
  scope: WorkspaceScope
  bundle: unknown
  productType: ProductRelease['productType']
  authority?: LocalProductBundleInstallAuthorityV1
}): Promise<ProductRelease> {
  const bundle = structuredClone(input.bundle)
  const expectedProduct = input.productType
  const scope = await resolveScope({ scope: { ...input.scope } })
  const verified = await verifiedBundle(bundle)
  if (verified.bundle.productRelease.manifest.productType !== expectedProduct) {
    throw new SfProjectCopyError("/source_fab3a993dc6e479ade3b2cfc", '[distribution] 本地体验包与当前产品不一致')
  }
  return importVerifiedProductDistributionV2({
    scope,
    verified,
    productionKeyPrefix: 'local-bundle',
    labelSuffix: getProjectCopy().text('/source_fba18bab55f09a5af33a9475'),
    assertCommitAuthority: input.authority?.assertCommitAuthority,
    recordInstall: input.authority,
    distributionProvenance: {
      source: 'local-bundle',
      bundleHash: verified.bundle.bundleHash,
      originalReleaseHash: verified.bundle.productRelease.contentHash,
      remoteCreatorIdentityVerified: false,
      localCopyPreserved: true,
      importedAt: Date.now(),
    },
  })
}

export async function listImportedProductReleasesV1(input: {
  scope: WorkspaceScope
  productType?: ProductRelease['productType']
}): Promise<ProductRelease[]> {
  const scope = await resolveScope({ scope: input.scope })
  const rows = await db.productReleases.where('workId').equals(scope.workId).toArray()
  const imported: ProductRelease[] = []
  for (const row of rows) {
    if (!row.distributionProvenance || (input.productType && row.productType !== input.productType)) continue
    if (!await assertRecordInScope(scope, 'productReleases', row, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_3cd6473a0aaec53c94ddb4ae", '[distribution] 导入 ProductRelease 越过当前 Work')
    }
    imported.push(row)
  }
  return imported.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))
}

async function readImportedProductReleaseRemovalV1(scope: WorkspaceScope, productReleaseId: number, tx?: Transaction): Promise<ImportedProductReleaseRemovalV1> {
  const releases = tx?.table<ProductRelease, number>(db.productReleases.name) ?? db.productReleases
  const release = await releases.get(productReleaseId)
  if (!release?.id || !await assertRecordInScope(scope, 'productReleases', release, { owner: 'work' })) {
    throw new SfProjectCopyError('/source_a91c915771a5cd9d29c7f98c', '[distribution] 导入 ProductRelease 不存在或跨 Work')
  }
  if (!release.distributionProvenance) throw new SfProjectCopyError('/source_8f6d7587b3d845778a3d8cf3', '[distribution] 原创 ProductRelease 不允许通过导入副本入口删除')
  const [releasedBuild, sourceBuild, currentProduction] = await Promise.all([
    (tx?.table(db.productBuilds.name) ?? db.productBuilds).where('releasedProductReleaseId').equals(release.id).first(),
    (tx?.table(db.productBuilds.name) ?? db.productBuilds).where('sourceProductReleaseId').equals(release.id).first(),
    (tx?.table(db.productProductions.name) ?? db.productProductions).where('currentProductReleaseId').equals(release.id).first(),
  ])
  if (releasedBuild || sourceBuild || currentProduction) {
    throw new SfProjectCopyError('/source_be86b3959a0d06b560c62dc1', '[distribution] ProductRelease 已进入本地生产血缘，必须先处理引用它的 Production/Build')
  }
  const instances = tx?.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name) ?? db.productRuntimeSessions
  const assets = tx?.table<ProductMediaAsset, number>(db.productMediaAssets.name) ?? db.productMediaAssets
  const bindings = tx?.table<ProductMediaBlob, number>(db.productMediaBlobs.name) ?? db.productMediaBlobs
  const sessions = await instances.where('productReleaseId').equals(release.id).toArray()
  const sessionIds = sessions.map(row => row.id).filter((id): id is number => id != null)
  const releaseAssets = await assets.where('productReleaseId').equals(release.id).toArray()
  const sessionAssets = sessionIds.length ? await assets.where('productRuntimeSessionId').anyOf(sessionIds).toArray() : []
  const mediaAssetIds = [...new Set([...releaseAssets, ...sessionAssets].flatMap(row => row.id == null ? [] : [row.id]))].sort((a, b) => a - b)
  const mediaBindings = mediaAssetIds.length ? await bindings.where('mediaAssetId').anyOf(mediaAssetIds).toArray() : []
  return { release: { ...release, id: release.id, distributionProvenance: release.distributionProvenance }, sessions,
    mediaAssetIds, mediaBindingIds: mediaBindings.flatMap(row => row.id == null ? [] : [row.id]).sort((a, b) => a - b),
    blobObjectIds: [...new Set(mediaBindings.map(row => row.blobObjectId))].sort((a, b) => a - b) }
}

export async function previewImportedProductReleaseRemovalV1(input: { scope: WorkspaceScope; productReleaseId: number }) {
  const scope = await resolveScope({ scope: input.scope })
  return readImportedProductReleaseRemovalV1(scope, input.productReleaseId)
}

/**
 * Remove one imported local copy and the product-private runtime state that was
 * created from it. The cascade topology is derived from PROJECT_TABLES; the
 * content-addressed Blob objects are reclaimed only after every registered
 * release/build binding has disappeared.
 */
export async function deleteImportedProductReleaseV1(input: {
  scope: WorkspaceScope
  productReleaseId: number
  confirmation: typeof DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1
  authority?: {
    verify: (current: ImportedProductReleaseRemovalV1, tx: Transaction) => Promise<void>
    record: (current: ImportedProductReleaseRemovalV1, tx: Transaction) => Promise<void>
  }
}): Promise<DeleteImportedProductReleaseResultV1> {
  if (input.confirmation !== DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1) {
    throw new SfProjectCopyError("/source_be0625046b17313dbf85d580", '[distribution] 删除导入副本需要明确确认')
  }
  if (!Number.isInteger(input.productReleaseId) || input.productReleaseId <= 0) {
    throw new SfProjectCopyError("/source_459a8e1b5f17950933a3e017", '[distribution] ProductRelease id 无效')
  }
  const scope = await resolveScope({ scope: input.scope })
  const cascadeTables = transactionTablesForReferenceCascade('productReleases')
  const deleted = await db.transaction('rw', scopeTransactionTables(
    ...cascadeTables,
    db.productBuilds,
    db.productProductions,
    ...(input.authority ? [db.snapshots] : []),
  ), tx => {
    const remove = async () => {
      const current = await readImportedProductReleaseRemovalV1(scope, input.productReleaseId, tx)
      if (input.authority) await input.authority.verify(current, tx)
      await cascadeRegisteredReferences('productReleases', current.release.id, tx)
      const releases = tx.table<ProductRelease, number>(db.productReleases.name)
      await releases.delete(current.release.id)
      if (input.authority) {
        const remaining = await Promise.all([
          releases.get(current.release.id),
          tx.table(db.productRuntimeSessions.name).bulkGet(current.sessions.flatMap(row => row.id == null ? [] : [row.id])),
          tx.table(db.productMediaAssets.name).bulkGet(current.mediaAssetIds),
          tx.table(db.productMediaBlobs.name).bulkGet(current.mediaBindingIds),
        ])
        if (remaining[0] || remaining[1].some(Boolean) || remaining[2].some(Boolean) || remaining[3].some(Boolean)) {
          throw new SfProjectCopyError('/source_f0c797acac176b00756f2eea', '[distribution] 导入副本或其支配记录未完成删除')
        }
        await input.authority.record(current, tx)
      }
      return { source: current.release.distributionProvenance.source, deletedSessionCount: current.sessions.length,
        deletedMediaAssetCount: current.mediaAssetIds.length, deletedMediaBindingCount: current.mediaBindingIds.length, blobObjectIds: current.blobObjectIds }
    }
    return input.authority ? Dexie.waitFor(remove()) : remove()
  })
  const reclaimedBlobObjectIds = await discardUnreferencedMediaBlobObjectsV1({
    scope,
    blobObjectIds: deleted.blobObjectIds,
  })
  const reclaimed = new Set(reclaimedBlobObjectIds)
  return {
    productReleaseId: input.productReleaseId,
    source: deleted.source,
    deletedSessionCount: deleted.deletedSessionCount,
    deletedMediaAssetCount: deleted.deletedMediaAssetCount,
    deletedMediaBindingCount: deleted.deletedMediaBindingCount,
    reclaimedBlobObjectIds,
    retainedBlobObjectIds: deleted.blobObjectIds.filter(id => !reclaimed.has(id)),
  }
}

async function importVerifiedProductDistributionV2(input: {
  scope: WorkspaceScope
  verified: Awaited<ReturnType<typeof verifiedBundle>>
  productionKeyPrefix: 'marketplace' | 'community' | 'local-file' | 'local-bundle'
  labelSuffix: string
  distributionProvenance: ProductReleaseDistributionProvenanceV1
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>
  recordInstall?: LocalProductBundleInstallAuthorityV1
}): Promise<ProductRelease> {
  const { scope, verified, distributionProvenance } = input
  const { bundle, decodedMedia } = verified
  const stagedIds: number[] = []
  const blobObjects: Array<Awaited<ReturnType<typeof putMediaBlobObject>>> = []

  try {
    await input.assertCommitAuthority?.()
    // Stage sequentially so a failure cannot race the scoped rollback while
    // sibling writes are still completing in the background.
    for (const item of decodedMedia) {
      const existed = await db.mediaBlobObjects
        .where('[workId+contentHash]').equals([scope.workId, item.asset.blobContentHash]).first()
      try {
        const row = await putMediaBlobObject({
          scope,
          data: item.data,
          mimeType: item.asset.mimeType,
          expectedContentHash: item.asset.blobContentHash,
          sanitizedSvg: item.sanitizedSvg,
        })
        if (!existed && row.id != null) stagedIds.push(row.id)
        blobObjects.push(row)
      } catch (cause) {
        const failed = !existed ? await db.mediaBlobObjects
          .where('[workId+contentHash]').equals([scope.workId, item.asset.blobContentHash]).first() : null
        if (failed?.id != null) stagedIds.push(failed.id)
        throw cause
      }
    }
    return await db.transaction('rw', scopeTransactionTables(
      db.productReleases,
      db.productMediaAssets,
      db.productMediaBlobs,
      db.mediaBlobObjects,
      ...(input.recordInstall?.tables ?? []),
    ), async transaction => {
    if (input.assertCommitAuthority) await input.assertCommitAuthority(transaction)
    // Staging is outside this transaction. Another failed install or GC may
    // reclaim an unreferenced object before we bind it. Recheck under the same
    // write transaction as the Release and references so no dangling binding
    // can be committed, including when OPFS deletion is still pending.
    for (let index = 0; index < blobObjects.length; index += 1) {
      const id = blobObjects[index].id
      const current = id == null ? null : await db.mediaBlobObjects.get(id)
      const { asset } = decodedMedia[index]
      if (!current || !await assertRecordInScope(scope, 'mediaBlobObjects', current, { owner: 'work' })
        || current.storageState !== 'ready' || current.contentHash !== asset.blobContentHash
        || current.mimeType !== asset.mimeType || current.byteSize !== asset.byteSize) {
        throw new SfProjectCopyError("/source_443d92e730e1618a6e740b78", '[distribution] 暂存媒资已变化或被回收，未安装发行版本，请重新选择原体验包')
      }
    }
    const manifest = bundle.productRelease.manifest
    const productKey = manifest.runtimePackage.definition.productKey
    const productionKey = manifest.productionProvenance?.productionKey
      ?? `${input.productionKeyPrefix}:${productKey}:${bundle.productRelease.contentHash.slice(0, 16)}`
    let release = await db.productReleases.where('contentHash')
      .equals(bundle.productRelease.contentHash)
      .filter(row => row.workId === scope.workId)
      .first()
    const reused = !!release
    if (release) {
      if (!await assertRecordInScope(scope, 'productReleases', release, { owner: 'work' })
        || release.productType !== manifest.productType || release.productionKey !== productionKey
        || release.version !== manifest.lineage.releaseVersion) {
        throw new SfProjectCopyError("/source_979b701fd04c4270956c441a", '[distribution] 已有 ProductRelease 身份与分发包冲突')
      }
      // A retained contentHash is not evidence that the local payload survived
      // intact. Never overwrite damaged content or silently reuse it on reinstall.
      let storedManifest: unknown
      try { storedManifest = JSON.parse(release.manifestJson) }
      catch { throw new SfProjectCopyError("/source_059e9c3737a04ec9abefc3f5", '[distribution] 已有 ProductRelease 内容损坏，原存档已保留') }
      if (canonicalProductProductionJsonV2(storedManifest) !== canonicalProductProductionJsonV2(manifest)) {
        throw new SfProjectCopyError("/source_e8fd8f661f20c464d38b74d3", '[distribution] 已有 ProductRelease 内容与分发包冲突，原存档已保留')
      }
    } else {
      const prior = (await db.productReleases.where('workId').equals(scope.workId).toArray())
        .filter(row => row.productionKey === productionKey)
      if (prior.some(row => row.version === manifest.lineage.releaseVersion)) {
        throw new SfProjectCopyError("/source_879acc087652e5291eb55620", '[distribution] 本作品已有同一发行版本号的不同内容，请选择另一部作品安装；原版本与存档保持不变')
      }
      const importedAt = distributionProvenance.importedAt
      const releaseRow = stampNewRecord(scope, 'productReleases', {
        projectId: scope.projectId,
        worldId: scope.worldId,
        workId: scope.workId,
        productionKey,
        productType: manifest.productType,
        worldReleaseId: null,
        // This is a frozen release identity, not a local installation counter.
        // Backups and lineage verification require the author's exact version.
        version: manifest.lineage.releaseVersion,
        label: `${manifest.runtimePackage.definition.title} · ${input.labelSuffix}`,
        manifestJson: canonicalProductProductionJsonV2(manifest),
        contentHash: bundle.productRelease.contentHash,
        createdAt: importedAt,
        distributionProvenance,
      } satisfies ProductRelease, { owner: 'work' })
      const id = await db.productReleases.add(releaseRow) as number
      release = { ...releaseRow, id }
    }

    for (let index = 0; index < decodedMedia.length; index += 1) {
      const { asset } = decodedMedia[index]
      const existing = await db.productMediaAssets
        .where('[productReleaseId+assetKey+version]')
        .equals([release.id!, asset.assetKey, asset.version])
        .first()
      let assetId: number
      if (existing) {
        if (!await assertRecordInScope(scope, 'productMediaAssets', existing, { owner: 'work' })
          || existing.contentHash !== asset.contentHash
          || existing.mimeType !== asset.mimeType
          || existing.byteSize !== asset.byteSize
          || existing.ownerKind !== 'release'
          || existing.productRuntimeSessionId !== null
          || existing.productType !== manifest.productType) {
          throw ((sfErrorP02, sfErrorP1) => new SfProjectCopyError("/source_03307e7ea3d88cd148128901", `[distribution] 本地媒资版本冲突:${sfErrorP02}@${sfErrorP1}`, {p0: sfErrorP02, p1: sfErrorP1}))(`${(asset.assetKey)}`, `${(asset.version)}`)
        }
        assetId = existing.id!
      } else {
        const { blobContentHash: _blobContentHash, ...frozenAsset } = asset
        const mediaRow = stampNewRecord(scope, 'productMediaAssets', {
          projectId: scope.projectId,
          worldId: scope.worldId,
          workId: scope.workId,
          ownerKind: 'release',
          productType: manifest.productType,
          productReleaseId: release.id!,
          productRuntimeSessionId: null,
          ...frozenAsset,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        } satisfies ProductMediaAsset, { owner: 'work' })
        assetId = await db.productMediaAssets.add(mediaRow) as number
      }
      const existingBlob = await db.productMediaBlobs.where('mediaAssetId').equals(assetId).first()
      if (existingBlob) {
        if (!await assertRecordInScope(scope, 'productMediaBlobs', existingBlob, { owner: 'work' })
          || existingBlob.blobObjectId !== blobObjects[index].id) {
          throw ((sfErrorP0) => new SfProjectCopyError("/source_9e5e2c9b5dd20f1f02d4ebe2", `[distribution] 本地媒资二进制绑定冲突:${sfErrorP0}`, {p0: sfErrorP0}))(`${(asset.assetKey)}`)
        }
      } else {
        await db.productMediaBlobs.add(stampNewRecord(scope, 'productMediaBlobs', {
          projectId: scope.projectId,
          worldId: scope.worldId,
          workId: scope.workId,
          mediaAssetId: assetId,
          blobObjectId: blobObjects[index].id!,
          data: null,
          createdAt: Date.now(),
        } satisfies ProductMediaBlob, { owner: 'work' }))
      }
    }

      if (input.recordInstall) await Dexie.Promise.resolve(input.recordInstall.recordInstall({ release, reused }, transaction))
      if (input.assertCommitAuthority) await input.assertCommitAuthority(transaction)
      return release
    })
  } catch (cause) {
    await discardUnreferencedMediaBlobObjectsV1({ scope, blobObjectIds: stagedIds }).catch(() => undefined)
    throw cause
  }
}

/** Marketplace orders retain their existing provenance contract. */
export function importMarketplaceProductDistributionV2(input: {
  scope: WorkspaceScope; bundle: unknown; provenance: MarketplaceImportProvenanceV2
}): Promise<ProductRelease> {
  return installProductDistributionV2({ ...input, source: 'marketplace' })
}

/** Free, repository-distributed releases do not invent an order or entitlement. */
export function importCommunityProductDistributionV1(input: {
  scope: WorkspaceScope; bundle: unknown; catalogKey: string;
  license: MarketplaceImportProvenanceV2['license']; attribution: string[]
}): Promise<ProductRelease> {
  if (!/^[a-z0-9][a-z0-9.-]{0,99}$/.test(input.catalogKey)) throw new SfProjectCopyError("/source_7c144015725964826ff41c29", '[distribution] 社区目录 key 无效')
  return installProductDistributionV2({ scope: input.scope, bundle: input.bundle, source: 'community-bundle', provenance: {
    listingId: `listing.community.${input.catalogKey}`, orderId: null, entitlementId: null,
    license: input.license, attribution: input.attribution, localCopyPreserved: true, acquiredAt: Date.now(),
  } })
}
