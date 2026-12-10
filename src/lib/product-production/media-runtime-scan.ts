import { avgRuntimeStage } from '../avg/executable-module'
import type { AnyProductBuildPreviewManifest, WorkspaceScope } from '../types'
import { createBuildProductMediaResolver } from './media-resolver'
import { verifyProductMediaRuntimeUrlsV1 } from './media-runtime-verifier'
import type { ProductMediaRuntimeMeasurementV1, ProductPlaythroughBrowserEnvironmentV1 } from './quality-receipts'

/** Decode the frozen Build catalog without populating the player's scene cache. */
export async function scanProductBuildMediaRuntimeV1(input: {
  scope: WorkspaceScope
  productBuildId: number
  preview: AnyProductBuildPreviewManifest
  environment: ProductPlaythroughBrowserEnvironmentV1
  signal: AbortSignal
  onProgress?: (completed: number, total: number) => void
}): Promise<ProductMediaRuntimeMeasurementV1 | null> {
  input.signal.throwIfAborted()
  const assets = avgRuntimeStage(input.preview.runtimePackage)?.assets ?? []
  if (!assets.length) return null
  const resolver = await createBuildProductMediaResolver(input)
  const dispose = () => resolver.dispose()
  input.signal.addEventListener('abort', dispose, { once: true })
  const results: ProductMediaRuntimeMeasurementV1['assets'] = []
  try {
    input.onProgress?.(0, assets.length)
    for (let offset = 0; offset < assets.length; offset += 2) {
      input.signal.throwIfAborted()
      const batch = assets.slice(offset, offset + 2)
      const { urls } = await resolver.preload({ assetKeys: batch.map(asset => asset.assetKey),
        maximumBytes: 64 * 1024 * 1024, retainOnlyRequested: true })
      const measurement = await verifyProductMediaRuntimeUrlsV1({
        assets: batch.map(asset => ({ ...asset, contentHash: asset.blobContentHash })),
        urls, environment: input.environment, signal: input.signal,
      })
      results.push(...measurement.assets)
      input.onProgress?.(results.length, assets.length)
    }
    input.signal.throwIfAborted()
    return { assets: results.sort((left, right) => left.assetKey.localeCompare(right.assetKey)),
      environment: input.environment, measuredAt: Date.now() }
  } finally {
    input.signal.removeEventListener('abort', dispose)
    dispose()
  }
}
