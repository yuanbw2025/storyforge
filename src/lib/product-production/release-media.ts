import { captureMediaFailure } from '../../i18n/product-media-failure'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import type { FrozenProductMediaAsset, WorkspaceScope } from '../types'
import { assertRecordInScope, resolveScope } from '../workspace/scope'
import { readProductMediaBlobData } from './media-blob-store'

function encodeBase64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data)
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

/** Resolve immutable product media through the product-owned binding and content-addressed object. */
export async function readProductReleaseMediaBytes(input: {
  scope: WorkspaceScope
  productReleaseId: number
  asset: Pick<FrozenProductMediaAsset, 'assetKey' | 'version' | 'contentHash' | 'mimeType' | 'byteSize'>
}): Promise<ArrayBuffer> {
  const scope = await resolveScope({ scope: input.scope })
  const release = await db.productReleases.get(input.productReleaseId)
  if (!release || !await assertRecordInScope(scope, 'productReleases', release, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_c892baa4775a20a0cdf611f1", '[product-media] ProductRelease 不存在或跨 Work')
  }
  const asset = await db.productMediaAssets
    .where('[productReleaseId+assetKey+version]')
    .equals([input.productReleaseId, input.asset.assetKey, input.asset.version])
    .first()
  if (!asset
    || !await assertRecordInScope(scope, 'productMediaAssets', asset, { owner: 'work' })
    || asset.ownerKind !== 'release'
    || asset.productReleaseId !== release.id
    || asset.productRuntimeSessionId !== null
    || asset.productType !== release.productType
    || asset.contentHash !== input.asset.contentHash
    || asset.mimeType !== input.asset.mimeType
    || asset.byteSize !== input.asset.byteSize) {
    throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_801477961a4a4030c6cef4cd", `[product-media] 冻结媒资版本缺失或元数据不匹配:${sfErrorP02}@${sfErrorP12}`, {p0: sfErrorP02, p1: sfErrorP12}))(`${(input.asset.assetKey)}`, `${(input.asset.version)}`)
  }
  const blob = await db.productMediaBlobs.where('mediaAssetId').equals(asset.id!).first()
  if (!blob || !await assertRecordInScope(scope, 'productMediaBlobs', blob, { owner: 'work' })) {
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_34342ccd9d71baf72f4ab1dd", `[product-media] 冻结媒资二进制缺失:${sfErrorP0}@${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(input.asset.assetKey)}`, `${(input.asset.version)}`)
  }
  return readProductMediaBlobData({
    scope,
    blob,
    expected: {
      contentHash: input.asset.contentHash,
      byteSize: input.asset.byteSize,
      mimeType: input.asset.mimeType,
    },
  })
}

export async function readProductReleaseMediaDataUrl(input: {
  scope: WorkspaceScope
  productReleaseId: number
  asset: FrozenProductMediaAsset
}): Promise<string> {
  const data = await readProductReleaseMediaBytes(input)
  return `data:${input.asset.mimeType};base64,${encodeBase64(data)}`
}

export async function preloadProductReleaseMedia(input: {
  scope: WorkspaceScope
  productReleaseId: number
  assets: FrozenProductMediaAsset[]
  maximumBytes?: number
}): Promise<{
  urls: Record<string, string>
  failures: Array<{ assetKey: string; reason: string }>
}> {
  const maximumBytes = input.maximumBytes ?? 64 * 1024 * 1024
  const urls: Record<string, string> = {}
  const failures: Array<{ assetKey: string; reason: string }> = []
  let usedBytes = 0
  for (const asset of input.assets) {
    if (usedBytes + asset.byteSize > maximumBytes) {
      failures.push(captureMediaFailure(asset.assetKey, new ProjectCopyText('/source_9b2b45a01bf9f3e0de71b89c', '预加载容量预算已满')))
      continue
    }
    try {
      urls[asset.assetKey] = await readProductReleaseMediaDataUrl({
        scope: input.scope,
        productReleaseId: input.productReleaseId,
        asset,
      })
      usedBytes += asset.byteSize
    } catch (cause) {
      failures.push(captureMediaFailure(asset.assetKey, cause))
    }
  }
  return { urls, failures }
}
