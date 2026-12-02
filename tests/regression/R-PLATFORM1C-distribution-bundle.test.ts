import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import {
  DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
  deleteImportedProductReleaseV1,
  exportProductDistributionBundleV2,
  importLocalProductDistributionV2,
  importLocalProductBundleV1,
  importMarketplaceProductDistributionV2,
  listImportedProductReleasesV1,
  verifyProductDistributionBundleV2,
  type MarketplaceImportProvenanceV2,
} from '../../src/lib/product-platform/distribution-bundle'
import { hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import { discardUnreferencedMediaBlobObjectsV1, putMediaBlobObject, sha256MediaData } from '../../src/lib/product-production/media-blob-store'
import { parseProductRuntimePackageV1 } from '../../src/lib/product-production/runtime-package'
import { assertProductReleaseUnchanged } from '../../src/lib/product/releases'
import { createAvgGameInstance } from '../../src/lib/product/runtime-instances'
import type { FrozenRuntimeMediaAssetV2, ProductRuntimePackageV1, WorkspaceScope } from '../../src/lib/types'
import { sanitizeSvg } from '../../src/lib/utils/sanitize-svg'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
import { createWorldRevision, publishWorldRevision } from '../../src/lib/world-engine/releases'
import { CURRENT_PRODUCT_RESOURCE_KEYS, currentProductSelection } from '../helpers/current-product-world'
import { createFixtureProductReleaseManifestV1 } from '../helpers/product-release-v1'
import { seedCurrentProject } from '../helpers/current-workspace'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { checkMcpProductRelease, exportMcpProductRelease, listMcpProductReleases } from '../../src/lib/storyforge-mcp/production'

async function workspace(name: string) {
  const now = Date.now()
  const projectId = await seedCurrentProject({
    workspacePurpose: 'world-engine',
    name, genres: ['interactive-fiction'], status: 'drafting',
    description: '', targetWordCount: 1, createdAt: now, updatedAt: now,
  } as never) as number
  return resolveWorkspaceOwnership(projectId)
}

function narrative(): ProductRuntimePackageV1['narrative'] {
  return {
    moduleKind: 'main', moduleTitle: '可分发短篇', entryNodeKey: 'ending.arrive',
    nodes: [{
      key: 'ending.arrive', kind: 'ending', title: '抵达', summary: '', conditionJson: '{}',
      effectsJson: '[]', successorKeys: [],
    }],
    beats: [{
      beatKey: 'beat.arrive', nodeKey: 'ending.arrive', kind: 'narration', speakerKey: null,
      text: '完整发行物已经抵达。', order: 0,
    }],
    choices: [],
  }
}

function avgPackage(worldContentHash: string, asset: FrozenRuntimeMediaAssetV2): ProductRuntimePackageV1 {
  return parseProductRuntimePackageV1({
    schema: 'storyforge.product-runtime-package', version: 1, productType: 'avg',
    definition: {
      productKey: 'market.harbor', title: '市场雾港', description: '可离线导入的完整游戏。',
      enabledCapabilities: ['narrative', 'presentation'], rulesetVersion: 1, initialVariables: {},
    },
    sourceWorld: {
      contentHash: worldContentHash,
      selection: currentProductSelection('avg', {
        story: [CURRENT_PRODUCT_RESOURCE_KEYS.story],
      }),
    },
    narrative: narrative(),
    presentation: { version: 1, cues: [], assets: [asset] },
  })
}

async function publishedFixture(scope: WorkspaceScope, media?: {
  data: ArrayBuffer
  mimeType: 'image/png' | 'image/svg+xml'
  sanitizedSvg?: boolean
}) {
  const revision = await createWorldRevision({ scope, label: '市场来源世界' })
  const worldRelease = await publishWorldRevision(revision.id!)
  const data = media?.data ?? new TextEncoder().encode('storyforge-distribution-image-v1').buffer
  const contentHash = await sha256MediaData(data)
  const asset: FrozenRuntimeMediaAssetV2 = {
    assetKey: 'background.harbor', version: 1, kind: 'background', name: '雾港',
    mimeType: media?.mimeType ?? 'image/png', byteSize: data.byteLength, width: 1920, height: 1080, durationMs: null,
    contentHash, blobContentHash: contentHash, source: 'creator-upload', license: 'CC-BY-4.0',
    altText: '雾中的港口', characterTag: '', sceneTag: 'harbor',
  }
  const object = await putMediaBlobObject({
    scope,
    data,
    mimeType: asset.mimeType,
    expectedContentHash: contentHash,
    sanitizedSvg: media?.sanitizedSvg,
  })
  const now = Date.now()
  const manifest = await createFixtureProductReleaseManifestV1({
    runtimePackage: avgPackage(worldRelease.contentHash, asset), productionKey: 'market.harbor',
  })
  const releaseId = await db.productReleases.add({
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    productionKey: 'market.harbor', productType: 'avg', worldReleaseId: worldRelease.id!, version: 1, label: '市场雾港 v1',
    manifestJson: JSON.stringify(manifest), contentHash: await hashProductProductionValueV2(manifest), createdAt: now,
  }) as number
  const mediaAssetId = await db.productMediaAssets.add({
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    ownerKind: 'release', productType: 'avg', productReleaseId: releaseId, productRuntimeSessionId: null,
    assetKey: asset.assetKey, version: asset.version, kind: asset.kind, name: asset.name,
    mimeType: asset.mimeType, byteSize: asset.byteSize, width: asset.width, height: asset.height,
    durationMs: asset.durationMs, contentHash: asset.contentHash, source: asset.source, license: asset.license,
    altText: asset.altText, characterTag: asset.characterTag, sceneTag: asset.sceneTag,
    createdAt: now, updatedAt: now,
  }) as number
  await db.productMediaBlobs.add({
    projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
    mediaAssetId, blobObjectId: object.id!, data: null, createdAt: now,
  })
  return { releaseId, data, asset }
}

function provenance(overrides: Partial<MarketplaceImportProvenanceV2> = {}): MarketplaceImportProvenanceV2 {
  return {
    listingId: 'listing.market-harbor', orderId: 'order.market-harbor',
    entitlementId: 'entitlement.market-harbor',
    license: {
      licenseId: 'license.community', licenseVersion: '1.0.0', allowOfflineExport: true,
      allowRemix: true, commercialReuse: false, requiresAttribution: true,
      termsUrl: 'https://storyforge.example/licenses/community-1',
    },
    attribution: ['雾港工作室 · 原作'], localCopyPreserved: true, acquiredAt: 1_755_734_400_000,
    ...overrides,
  }
}

describe('PLATFORM-1C · Marketplace ProductDistributionBundle', () => {
  beforeEach(async () => {
    db.close()
    await db.delete()
    await db.open()
  })
  afterEach(() => db.close())

  it('exposes an authored immutable release to MCP without re-exporting installed copies', async () => {
    const source = await workspace('MCP 作者工作区')
    const target = await workspace('MCP 安装工作区')
    const fixture = await publishedFixture(source.scope)
    const { releases } = await listMcpProductReleases(source, { productType: 'avg' })
    expect(releases).toEqual([expect.objectContaining({ releaseId: fixture.releaseId, canExport: true })])
    const request = { ...releases[0], requestKey: 'export-installed-fixture' }
    await expect(checkMcpProductRelease(target, request)).rejects.toMatchObject({ state: 'not_available' })
    await expect(checkMcpProductRelease(source, { ...request, releaseHash: '0'.repeat(64) })).rejects.toMatchObject({ state: 'conflict' })
    const file = await exportMcpProductRelease(source, request)
    const bundle = await verifyProductDistributionBundleV2(JSON.parse(await file.blob.text()))
    expect(file.bundleHash).toBe(bundle.bundleHash)
    expect(file.release.releaseHash).toBe(bundle.productRelease.contentHash)
    expect(bundle.media).toHaveLength(1)
    const imported = await importLocalProductBundleV1({ scope: target.scope, bundle, productType: 'avg' })
    const installed = await listMcpProductReleases(target, {})
    expect(installed.releases).toEqual([expect.objectContaining({ releaseId: imported.id, canExport: false })])
    await expect(checkMcpProductRelease(target, { ...request, releaseId: imported.id!, releaseHash: imported.contentHash }))
      .rejects.toMatchObject({ state: 'not_available' })
  })

  it('冻结自包含 ProductRelease、世界来源证明与产品媒资，导入后无需复制 WorldRelease 即可运行', async () => {
    const source = await workspace('创作者工作区')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })
    expect(bundle.media).toHaveLength(1)
    await expect(verifyProductDistributionBundleV2(JSON.parse(JSON.stringify(bundle)))).resolves.toEqual(bundle)

    const target = await workspace('玩家工作区')
    const imported = await importMarketplaceProductDistributionV2({
      scope: target.scope, bundle: JSON.parse(JSON.stringify(bundle)), provenance: provenance(),
    })
    await expect(assertProductReleaseUnchanged(imported.id!)).resolves.toMatchObject({ id: imported.id })
    expect(imported.distributionProvenance).toMatchObject({
      source: 'marketplace', listingId: 'listing.market-harbor', localCopyPreserved: true,
      attribution: ['雾港工作室 · 原作'],
    })
    expect(await db.worldReleases.where('worldId').equals(target.scope.worldId).count()).toBe(0)
    expect(await db.productMediaAssets.where('workId').equals(target.scope.workId).first()).not.toHaveProperty('blobContentHash')
    const importedBlob = await db.mediaBlobObjects.where('workId').equals(target.scope.workId).first()
    expect(new Uint8Array(importedBlob!.data!)).toEqual(new Uint8Array(fixture.data))

    const repeated = await importMarketplaceProductDistributionV2({
      scope: target.scope, bundle, provenance: provenance(),
    })
    expect(repeated.id).toBe(imported.id)
    expect(await db.productReleases.where('workId').equals(target.scope.workId).count()).toBe(1)
    expect(await db.mediaBlobObjects.where('workId').equals(target.scope.workId).count()).toBe(1)
  }, 40_000)

  it('受治理净化且字节稳定的 SVG 可随正式分发包导入，不安全 SVG 零写入拒绝', async () => {
    const safeSource = await workspace('安全 SVG 来源')
    const safeText = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="18"><rect width="32" height="18" fill="#123456"/></svg>')
    expect(safeText).not.toBe('')
    const safeFixture = await publishedFixture(safeSource.scope, {
      data: new TextEncoder().encode(safeText).buffer,
      mimeType: 'image/svg+xml',
      sanitizedSvg: true,
    })
    const safeBundle = await exportProductDistributionBundleV2({
      scope: safeSource.scope,
      productReleaseId: safeFixture.releaseId,
    })
    const safeTarget = await workspace('安全 SVG 目标')
    const imported = await importMarketplaceProductDistributionV2({
      scope: safeTarget.scope,
      bundle: JSON.parse(JSON.stringify(safeBundle)),
      provenance: provenance({ listingId: 'listing.safe-svg' }),
    })
    expect(imported.productType).toBe('avg')
    const importedBlob = await db.mediaBlobObjects.where('workId').equals(safeTarget.scope.workId).first()
    expect(importedBlob).toMatchObject({ mimeType: 'image/svg+xml', contentHash: safeFixture.asset.contentHash })

    const unsafeBytes = new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><rect width="1" height="1"/></svg>',
    )
    const unsafeHash = await sha256MediaData(unsafeBytes.buffer)
    const unsafeAsset = {
      ...safeBundle.media[0].asset,
      byteSize: unsafeBytes.byteLength,
      contentHash: unsafeHash,
      blobContentHash: unsafeHash,
    }
    const unsafeRuntimePackage = structuredClone(safeBundle.productRelease.manifest.runtimePackage)
    unsafeRuntimePackage.presentation!.assets[0] = unsafeAsset
    const unsafeManifest = await createFixtureProductReleaseManifestV1({
      runtimePackage: unsafeRuntimePackage,
      productionKey: 'market.unsafe-svg',
    })
    const frozenUnsafeAsset = unsafeManifest.runtimePackage.presentation!.assets[0]
    const unsafeMedia = [{
      asset: frozenUnsafeAsset,
      dataBase64: btoa(String.fromCharCode(...unsafeBytes)),
    }]
    const unsafeProductRelease = {
      manifest: unsafeManifest,
      contentHash: await hashProductProductionValueV2(unsafeManifest),
    }
    const unsafePayload = {
      schema: 'storyforge.product-distribution-bundle' as const,
      version: 2 as const,
      productRelease: unsafeProductRelease,
      sourceWorld: { contentHash: unsafeManifest.sourceWorldRelease.contentHash },
      media: unsafeMedia,
    }
    const unsafeBundle = {
      ...unsafePayload,
      bundleHash: await hashProductProductionValueV2(unsafePayload),
    }
    await expect(verifyProductDistributionBundleV2(unsafeBundle)).rejects.toThrow(/SVG.*净化|不安全/)
    const unsafeTarget = await workspace('危险 SVG 目标')
    await expect(importMarketplaceProductDistributionV2({
      scope: unsafeTarget.scope,
      bundle: unsafeBundle,
      provenance: provenance({ listingId: 'listing.unsafe-svg' }),
    })).rejects.toThrow(/SVG.*净化|不安全/)
    expect(await db.productReleases.where('workId').equals(unsafeTarget.scope.workId).count()).toBe(0)
    expect(await db.mediaBlobObjects.where('workId').equals(unsafeTarget.scope.workId).count()).toBe(0)
  }, 40_000)

  it('拒绝媒资、世界来源证明和总包任一层篡改', async () => {
    const source = await workspace('篡改来源')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })

    const mediaTamper = structuredClone(bundle)
    mediaTamper.media[0].dataBase64 = `${mediaTamper.media[0].dataBase64.slice(0, -4)}AAAA`
    await expect(verifyProductDistributionBundleV2(mediaTamper)).rejects.toThrow(/媒资/)

    const worldTamper = structuredClone(bundle)
    worldTamper.sourceWorld.contentHash = 'f'.repeat(64)
    await expect(verifyProductDistributionBundleV2(worldTamper)).rejects.toThrow(/世界来源证明/)

    const bundleTamper = structuredClone(bundle)
    bundleTamper.bundleHash = '0'.repeat(64)
    await expect(verifyProductDistributionBundleV2(bundleTamper)).rejects.toThrow(/bundleHash/)
  }, 40_000)

  it('许可不允许离线交付或归因回执不完整时，在目标 Work 中零业务写入', async () => {
    const source = await workspace('许可来源')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })
    const target = await workspace('许可目标')

    await expect(importMarketplaceProductDistributionV2({
      scope: target.scope, bundle,
      provenance: provenance({ license: { ...provenance().license, allowOfflineExport: false } }),
    })).rejects.toThrow(/许可/)
    await expect(importMarketplaceProductDistributionV2({
      scope: target.scope, bundle, provenance: provenance({ attribution: [] }),
    })).rejects.toThrow(/归因/)
    expect(await db.productReleases.where('workId').equals(target.scope.workId).count()).toBe(0)
    expect(await db.worldReleases.where('worldId').equals(target.scope.worldId).count()).toBe(0)
    expect(await db.mediaBlobObjects.where('workId').equals(target.scope.workId).count()).toBe(0)
  }, 40_000)

  it('本地完整包按真实 hash 记录来源，冻结调用输入、重复安装与备份恢复均不伪造权益', async () => {
    const source = await workspace('完整包来源')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })
    const original = structuredClone(bundle), target = await workspace('完整包目标')
    const input = { scope: { ...target.scope }, bundle, productType: 'avg' as const }
    const pending = importLocalProductBundleV1(input)
    input.scope.workId = source.scope.workId
    bundle.productRelease.manifest.runtimePackage.definition.title = '异步迟到篡改'
    bundle.media[0].dataBase64 = 'AAAA'
    const imported = await pending
    expect(imported.workId).toBe(target.scope.workId)
    expect(imported.distributionProvenance).toEqual({
      source: 'local-bundle', bundleHash: original.bundleHash,
      originalReleaseHash: original.productRelease.contentHash,
      remoteCreatorIdentityVerified: false, localCopyPreserved: true,
      importedAt: expect.any(Number),
    })
    expect(await exportProductDistributionBundleV2({scope: target.scope, productReleaseId: imported.id!})).toEqual(original)
    const repeated = await importLocalProductBundleV1({scope: target.scope, bundle: original, productType: 'avg'})
    expect(repeated).toEqual(imported)
    expect(await db.productReleases.where('workId').equals(target.scope.workId).count()).toBe(1)
    expect(await db.mediaBlobObjects.where('workId').equals(target.scope.workId).count()).toBe(1)
    expect(await db.worldReleases.where('worldId').equals(target.scope.worldId).count()).toBe(0)
    const copiedProjectId = await importProjectJSON(await exportProjectJSON(target.scope.projectId))
    const copy = (await db.productReleases.where('projectId').equals(copiedProjectId).first())!
    expect(copy.distributionProvenance).toEqual(imported.distributionProvenance)
    expect(copy.id).not.toBe(imported.id)
    const copiedScope = {projectId: copy.projectId, workId: copy.workId, worldId: copy.worldId}
    expect(await exportProductDistributionBundleV2({scope: copiedScope, productReleaseId: copy.id!})).toEqual(original)
    await expect(deleteImportedProductReleaseV1({scope: copiedScope, productReleaseId: copy.id!,
      confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1})).resolves.toMatchObject({source: 'local-bundle', deletedMediaAssetCount: 1})
    expect(await db.productReleases.get(imported.id!)).toEqual(imported)
    const corrupt = structuredClone(original.productRelease.manifest)
    corrupt.runtimePackage.definition.title = '本机内容损坏但仍保留旧 hash'
    await db.productReleases.update(imported.id!, {manifestJson: JSON.stringify(corrupt)})
    await expect(importLocalProductBundleV1({scope: target.scope, bundle: original, productType: 'avg'})).rejects.toThrow('内容与分发包冲突')
    expect((await db.productReleases.get(imported.id!))!.manifestJson).toBe(JSON.stringify(corrupt))
    expect(await db.mediaBlobObjects.where('workId').equals(target.scope.workId).count()).toBe(1)
    await db.productReleases.update(imported.id!, {manifestJson: 'broken-json'})
    await expect(importLocalProductBundleV1({scope: target.scope, bundle: original, productType: 'avg'})).rejects.toThrow('内容损坏')
  }, 40_000)

  it('完整包在写入前拒绝错误产品与损坏图片，来源不能代替内容校验', async () => {
    const source = await workspace('完整包反例来源'), target = await workspace('完整包反例目标')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({scope: source.scope, productReleaseId: fixture.releaseId})
    await expect(importLocalProductBundleV1({scope: target.scope, bundle, productType: 'character-interaction'})).rejects.toThrow('当前产品不一致')
    bundle.media[0].dataBase64 = 'AAAA'
    await expect(importLocalProductBundleV1({scope: target.scope, bundle, productType: 'avg'})).rejects.toThrow()
    expect(await db.productReleases.where('workId').equals(target.scope.workId).count()).toBe(0)
    expect(await db.mediaBlobObjects.where('workId').equals(target.scope.workId).count()).toBe(0)
    expect(await db.productMediaAssets.where('workId').equals(target.scope.workId).count()).toBe(0)
  }, 40_000)

  it('本地文件导入使用独立来源语义，重复导入幂等且不伪造市场权益', async () => {
    const source = await workspace('本地包来源')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })
    const target = await workspace('本地包目标')
    const candidatePackageHash = 'c'.repeat(64)

    const imported = await importLocalProductDistributionV2({
      scope: target.scope,
      bundle,
      provenance: {
        candidatePackageHash,
        originalReleaseHash: bundle.productRelease.contentHash,
        candidateStatus: 'eligible-for-community-submission',
      },
    })
    expect(imported.distributionProvenance).toEqual(expect.objectContaining({
      source: 'local-file', candidatePackageHash,
      originalReleaseHash: bundle.productRelease.contentHash,
      remoteCreatorIdentityVerified: false, localCopyPreserved: true,
    }))
    expect(imported.distributionProvenance).not.toHaveProperty('listingId')
    expect(imported.distributionProvenance).not.toHaveProperty('entitlementId')

    const repeated = await importLocalProductDistributionV2({
      scope: target.scope,
      bundle,
      provenance: {
        candidatePackageHash,
        originalReleaseHash: bundle.productRelease.contentHash,
        candidateStatus: 'eligible-for-community-submission',
      },
    })
    expect(repeated.id).toBe(imported.id)
    expect(await db.productReleases.where('workId').equals(target.scope.workId).count()).toBe(1)
    expect(await db.mediaBlobObjects.where('workId').equals(target.scope.workId).count()).toBe(1)
  }, 40_000)

  it('本地导入在 Release 身份冲突后回收本次暂存 Blob，不留下半成品', async () => {
    const source = await workspace('冲突包来源')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })
    const target = await workspace('冲突包目标')
    await db.productReleases.add({
      projectId: target.scope.projectId, worldId: target.scope.worldId, workId: target.scope.workId,
      productionKey: 'conflicting.production', productType: 'avg', worldReleaseId: null,
      version: 1, label: '冲突占位', manifestJson: '{}',
      contentHash: bundle.productRelease.contentHash, createdAt: Date.now(),
    })

    await expect(importLocalProductDistributionV2({
      scope: target.scope,
      bundle,
      provenance: {
        candidatePackageHash: 'd'.repeat(64),
        originalReleaseHash: bundle.productRelease.contentHash,
        candidateStatus: 'eligible-for-community-submission',
      },
    })).rejects.toThrow(/身份.*冲突/)
    expect(await db.productReleases.where('workId').equals(target.scope.workId).count()).toBe(1)
    expect(await db.productMediaAssets.where('workId').equals(target.scope.workId).count()).toBe(0)
    expect(await db.mediaBlobObjects.where('workId').equals(target.scope.workId).count()).toBe(0)
  }, 40_000)

  it.each(['deleted', 'pending-delete'] as const)('暂存图片被并发回收（%s）时原子拒绝安装，保留无关上传并可显式重选', async deletion => {
    const source = await workspace('并发回收来源'), target = await workspace('并发回收目标')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({scope: source.scope, productReleaseId: fixture.releaseId})
    const unrelated = await putMediaBlobObject({scope: target.scope,
      data: new TextEncoder().encode('unrelated-author-upload').buffer, mimeType: 'image/png'})
    const transaction = db.transaction.bind(db)
    let injected = false
    const spy = vi.spyOn(db, 'transaction').mockImplementation((async (...args: Parameters<typeof db.transaction>) => {
      if (!injected && args.slice(1, -1).flat().includes(db.productReleases)) {
        injected = true
        const staged = await db.mediaBlobObjects.where('[workId+contentHash]')
          .equals([target.scope.workId, fixture.asset.blobContentHash]).first()
        expect(staged?.storageState).toBe('ready')
        if (deletion === 'deleted') {
          expect(await discardUnreferencedMediaBlobObjectsV1({scope: target.scope, blobObjectIds: [staged!.id!]})).toEqual([staged!.id])
        } else {
          // GC has claimed the row but has not finished physical deletion.
          await db.mediaBlobObjects.update(staged!.id!, {storageState: 'pending-delete'})
        }
      }
      return transaction(...args)
    }) as typeof db.transaction)
    try {
      await expect(importLocalProductBundleV1({scope: target.scope, bundle, productType: 'avg'})).rejects.toThrow('暂存媒资已变化或被回收')
    } finally { spy.mockRestore() }
    expect(injected).toBe(true)
    expect(await db.productReleases.where('workId').equals(target.scope.workId).count()).toBe(0)
    expect(await db.productMediaAssets.where('workId').equals(target.scope.workId).count()).toBe(0)
    expect(await db.productMediaBlobs.where('workId').equals(target.scope.workId).count()).toBe(0)
    expect(await db.mediaBlobObjects.get(unrelated.id!)).toEqual(unrelated)
    expect(await db.productReleases.get(fixture.releaseId)).toBeDefined()
    const selectedAgain = await importLocalProductBundleV1({scope: target.scope, bundle, productType: 'avg'})
    expect(await exportProductDistributionBundleV2({scope: target.scope, productReleaseId: selectedAgain.id!})).toEqual(bundle)
    const restoredProject = await importProjectJSON(await exportProjectJSON(target.scope.projectId))
    const restoredRelease = (await db.productReleases.where('projectId').equals(restoredProject).toArray())[0]
    expect(await exportProductDistributionBundleV2({scope: {projectId: restoredProject, workId: restoredRelease.workId, worldId: restoredRelease.worldId},
      productReleaseId: restoredRelease.id!})).toEqual(bundle)
  }, 40_000)

  it('只删除导入副本及其私域会话，并按注册引用保留其他 Release 共用的 Blob', async () => {
    const source = await workspace('删除副本来源')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })
    const target = await workspace('删除副本目标')
    const imported = await importLocalProductDistributionV2({
      scope: target.scope,
      bundle,
      provenance: {
        candidatePackageHash: 'e'.repeat(64),
        originalReleaseHash: bundle.productRelease.contentHash,
        candidateStatus: 'eligible-for-community-submission',
      },
    })
    const session = await createAvgGameInstance({
      scope: target.scope,
      productReleaseId: imported.id!,
      title: '待删除导入副本存档',
      seed: 'delete-imported-copy',
    })
    const importedAsset = await db.productMediaAssets.where('productReleaseId').equals(imported.id!).first()
    const importedBinding = await db.productMediaBlobs.where('mediaAssetId').equals(importedAsset!.id!).first()
    const sharedReleaseId = await db.productReleases.add({
      ...imported,
      id: undefined,
      productionKey: 'local-file:shared-copy',
      version: 1,
      label: '仍需保留的导入副本',
      createdAt: Date.now() + 1,
    }) as number
    const sharedAssetId = await db.productMediaAssets.add({
      ...importedAsset!,
      id: undefined,
      productReleaseId: sharedReleaseId,
      createdAt: Date.now() + 1,
      updatedAt: Date.now() + 1,
    }) as number
    await db.productMediaBlobs.add({
      ...importedBinding!,
      id: undefined,
      mediaAssetId: sharedAssetId,
      createdAt: Date.now() + 1,
    })

    await expect(listImportedProductReleasesV1({ scope: target.scope, productType: 'avg' }))
      .resolves.toHaveLength(2)
    await expect(deleteImportedProductReleaseV1({
      scope: target.scope,
      productReleaseId: imported.id!,
      confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
    })).resolves.toMatchObject({
      productReleaseId: imported.id,
      source: 'local-file',
      deletedSessionCount: 1,
      deletedMediaAssetCount: 1,
      deletedMediaBindingCount: 1,
      reclaimedBlobObjectIds: [],
      retainedBlobObjectIds: [importedBinding!.blobObjectId],
    })
    expect(await db.productReleases.get(imported.id!)).toBeUndefined()
    expect(await db.productRuntimeSessions.get(session.id!)).toBeUndefined()
    expect(await db.productRuntimeEvents.where('sessionId').equals(session.id!).count()).toBe(0)
    expect(await db.productReleases.get(sharedReleaseId)).toBeDefined()
    expect(await db.mediaBlobObjects.get(importedBinding!.blobObjectId)).toBeDefined()
    expect(await db.worldReleases.where('worldId').equals(source.scope.worldId).count()).toBe(1)

    const finalRemoval = await deleteImportedProductReleaseV1({
      scope: target.scope,
      productReleaseId: sharedReleaseId,
      confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
    })
    expect(finalRemoval.reclaimedBlobObjectIds).toEqual([importedBinding!.blobObjectId])
    expect(await db.mediaBlobObjects.get(importedBinding!.blobObjectId)).toBeUndefined()
  }, 40_000)

  it('拒绝无确认、跨 Work、原创 Release 与已进入生产血缘的导入副本删除', async () => {
    const source = await workspace('删除边界来源')
    const fixture = await publishedFixture(source.scope)
    const bundle = await exportProductDistributionBundleV2({ scope: source.scope, productReleaseId: fixture.releaseId })
    const target = await workspace('删除边界目标')
    const imported = await importLocalProductDistributionV2({
      scope: target.scope,
      bundle,
      provenance: {
        candidatePackageHash: 'f'.repeat(64),
        originalReleaseHash: bundle.productRelease.contentHash,
        candidateStatus: 'eligible-for-community-submission',
      },
    })

    await expect(deleteImportedProductReleaseV1({
      scope: target.scope,
      productReleaseId: imported.id!,
      confirmation: 'missing-confirmation' as typeof DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
    })).rejects.toThrow(/明确确认/)
    await expect(deleteImportedProductReleaseV1({
      scope: source.scope,
      productReleaseId: imported.id!,
      confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
    })).rejects.toThrow(/不存在或跨 Work/)
    await expect(deleteImportedProductReleaseV1({
      scope: source.scope,
      productReleaseId: fixture.releaseId,
      confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
    })).rejects.toThrow(/原创 ProductRelease/)

    const productionId = await db.productProductions.add({
      projectId: target.scope.projectId,
      worldId: target.scope.worldId,
      workId: target.scope.workId,
      productType: 'avg',
      productionKey: 'lineage-protection',
      currentProductReleaseId: imported.id!,
      status: 'released',
      updatedAt: Date.now(),
    } as never) as number
    await expect(deleteImportedProductReleaseV1({
      scope: target.scope,
      productReleaseId: imported.id!,
      confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
    })).rejects.toThrow(/生产血缘/)
    expect(await db.productReleases.get(imported.id!)).toBeDefined()
    await db.productProductions.delete(productionId)
  }, 40_000)
})
