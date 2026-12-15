import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AnyProductBuildPreviewManifest, ProductBuildPreviewManifestV1, ProductBuildPreviewManifestV2, ProductBuildRecordV1 } from '../types'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from './hash'
import { parseProductRuntimePackageV1, parseProductRuntimePackageV2, productProtocolVersion, type ProductTtrpgProtocol2ReaderV1 } from './runtime-package'
import { avgExecutableModule } from '../avg/executable-module'
import { assertAdventureRuntimeDiceSupportV1 } from '../adventure/runtime'
import {
  createTtrpgVerifiedContentViewV1,
  verifyTtrpgFrozenContentHashesV1,
  type ProductRuntimePackageWithTtrpgV2,
} from '../ttrpg/content-version'

export type ProductBuildPreviewManifestWithTtrpgV2 =
  Omit<ProductBuildPreviewManifestV1, 'runtimePackage'> & {
    runtimePackage: ProductRuntimePackageWithTtrpgV2
  }

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_0e08666bf8c1171a01b4ab56", `[product-build-preview] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: string[], label: string | SfProjectCopyFragment): void {
  const expected = [...keys].sort()
  const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function integer(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 1) fail(((sfDetailP04)=>new SfProjectCopyText("/source_297411e126a7e0d1e12ac064",`${sfDetailP04} 必须是正整数`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}

function hash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (!isSha256Hash(value)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_3bee7b32593de19731b470a2",`${sfDetailP05} 不是 SHA-256`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function parseFallbackSummary(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 2_000) {
    fail(new SfProjectCopyText("/source_16be7b63b96b11124e10b99f",'fallbackSummary 必须是有界数组'))
  }
  const fallbackSummary = value.map((value, index) => text(value, `fallbackSummary[${index}]`))
  if (new Set(fallbackSummary).size !== fallbackSummary.length
    || [...fallbackSummary].sort().join('\u0000') !== fallbackSummary.join('\u0000')) {
    fail(new SfProjectCopyText("/source_7705d3946faf84ef76893eda",'fallbackSummary 必须唯一且排序'))
  }
  return fallbackSummary
}

function previewHashBody(manifest: Omit<ProductBuildPreviewManifestWithTtrpgV2, 'previewHash'>) {
  return {
    buildManifestHash: manifest.buildManifestHash,
    packageHash: manifest.packageHash,
    mediaBindings: manifest.mediaBindings,
    fallbackSummary: manifest.fallbackSummary,
  }
}

export function parseProductBuildPreviewManifestV1(value: string | unknown): ProductBuildPreviewManifestV1
export function parseProductBuildPreviewManifestV1(
  value: string | unknown, reader: ProductTtrpgProtocol2ReaderV1,
): ProductBuildPreviewManifestWithTtrpgV2
export function parseProductBuildPreviewManifestV1(
  value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1,
): ProductBuildPreviewManifestWithTtrpgV2 {
  let raw: unknown = value
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { fail(new SfProjectCopyText("/source_e69d6032f72bf877d8ca8f95",'不是合法 JSON')) }
  }
  const manifest = record(raw, 'manifest')
  exactKeys(manifest, [
    'schema', 'version', 'productionKey', 'buildNumber', 'buildManifestHash', 'runtimePackage',
    'packageHash', 'mediaBindings', 'fallbackSummary', 'previewHash',
  ], 'manifest')
  if (manifest.schema !== 'storyforge.product-build-preview' || manifest.version !== 1) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))
  if (!Array.isArray(manifest.mediaBindings) || manifest.mediaBindings.length > 10_000) {
    fail(new SfProjectCopyText("/source_d171871579085ae88afdca15",'mediaBindings 必须是有界数组'))
  }
  const mediaBindings = manifest.mediaBindings.map((value, index) => {
    const binding = record(value, `mediaBindings[${index}]`)
    exactKeys(binding, ['assetKey', 'artifactKey', 'blobContentHash'], `mediaBindings[${index}]`)
    return {
      assetKey: text(binding.assetKey, `mediaBindings[${index}].assetKey`, 500),
      artifactKey: text(binding.artifactKey, `mediaBindings[${index}].artifactKey`, 500),
      blobContentHash: hash(binding.blobContentHash, `mediaBindings[${index}].blobContentHash`),
    }
  })
  const bindingKeys = mediaBindings.map(binding => `${binding.assetKey}\u0000${binding.artifactKey}`)
  if (new Set(bindingKeys).size !== bindingKeys.length
    || new Set(mediaBindings.map(binding => binding.assetKey)).size !== mediaBindings.length) {
    fail(new SfProjectCopyText("/source_24aca7c115f3edcdc4c5e639",'每个 assetKey 必须且只能绑定一次'))
  }
  const sortedBindings = [...mediaBindings].sort((left, right) => (
    left.assetKey.localeCompare(right.assetKey) || left.artifactKey.localeCompare(right.artifactKey)
  ))
  if (canonicalProductProductionJsonV2(sortedBindings) !== canonicalProductProductionJsonV2(mediaBindings)) {
    fail(new SfProjectCopyText("/source_08c117013548ffaa0f4ff0e9",'mediaBindings 必须按 assetKey/artifactKey 排序'))
  }
  const fallbackSummary = parseFallbackSummary(manifest.fallbackSummary)
  const runtimePackage = reader
    ? parseProductRuntimePackageV1(manifest.runtimePackage, reader)
    : parseProductRuntimePackageV1(manifest.runtimePackage)
  const knownAssets = new Map((runtimePackage.presentation?.assets ?? []).map(asset => [asset.assetKey, asset]))
  for (const binding of mediaBindings) {
    const asset = knownAssets.get(binding.assetKey)
    if (!asset || asset.blobContentHash !== binding.blobContentHash) {
      fail(((sfDetailP06)=>new SfProjectCopyText("/source_fc9045ce23e6378a124dcb7d",`媒资绑定不属于 RuntimePackage 或 hash 不一致:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(binding.assetKey)))
    }
  }
  if (!runtimePackage.presentation && mediaBindings.length) fail(new SfProjectCopyText("/source_8b3b2a49062ff2e149a9b813",'非演出产品不能声明媒资绑定'))
  return {
    schema: 'storyforge.product-build-preview',
    version: 1,
    productionKey: text(manifest.productionKey, 'productionKey', 500),
    buildNumber: integer(manifest.buildNumber, 'buildNumber'),
    buildManifestHash: hash(manifest.buildManifestHash, 'buildManifestHash'),
    runtimePackage,
    packageHash: hash(manifest.packageHash, 'packageHash'),
    mediaBindings,
    fallbackSummary,
    previewHash: hash(manifest.previewHash, 'previewHash'),
  }
}

interface ProductBuildPreviewInputV1 {
  productionKey: string
  buildNumber: number
  buildManifestHash: string
  runtimePackage: ProductBuildPreviewManifestV1['runtimePackage']
  mediaBindings?: ProductBuildPreviewManifestV1['mediaBindings']
  fallbackSummary?: string[]
}
type ProductBuildPreviewInputWithTtrpgV2 =
  Omit<ProductBuildPreviewInputV1, 'runtimePackage'> & { runtimePackage: ProductRuntimePackageWithTtrpgV2 }

export function createProductBuildPreviewManifestV1(input: ProductBuildPreviewInputV1): Promise<ProductBuildPreviewManifestV1>
export function createProductBuildPreviewManifestV1(
  input: ProductBuildPreviewInputWithTtrpgV2, reader: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductBuildPreviewManifestWithTtrpgV2>
export async function createProductBuildPreviewManifestV1(
  input: ProductBuildPreviewInputWithTtrpgV2, reader?: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductBuildPreviewManifestWithTtrpgV2> {
  const body = await productBuildPreviewBodyV1(input, reader)
  if (body.runtimePackage.productType === 'text-adventure' && body.runtimePackage.adventure) {
    assertAdventureRuntimeDiceSupportV1(body.runtimePackage.adventure)
  }
  const manifest = {
    ...body,
    previewHash: await hashProductProductionValueV2(previewHashBody(body)),
  }
  return reader
    ? verifyProductBuildPreviewManifestV1(manifest, reader)
    : parseProductBuildPreviewManifestV1(manifest)
}

async function productBuildPreviewBodyV1(
  input: ProductBuildPreviewInputWithTtrpgV2, reader?: ProductTtrpgProtocol2ReaderV1,
): Promise<Omit<ProductBuildPreviewManifestWithTtrpgV2, 'previewHash'>> {
  const runtimePackage = reader
    ? parseProductRuntimePackageV1(input.runtimePackage, reader)
    : parseProductRuntimePackageV1(input.runtimePackage)
  return {
    schema: 'storyforge.product-build-preview',
    version: 1,
    productionKey: input.productionKey.trim().normalize('NFC'),
    buildNumber: input.buildNumber,
    buildManifestHash: input.buildManifestHash,
    runtimePackage,
    packageHash: await hashProductProductionValueV2(runtimePackage),
    mediaBindings: [...(input.mediaBindings ?? [])].sort((left, right) => (
      left.assetKey.localeCompare(right.assetKey) || left.artifactKey.localeCompare(right.artifactKey)
    )),
    fallbackSummary: [...new Set(input.fallbackSummary ?? [])].sort(),
  }
}

/** Imported proof recovery verifies the original frozen preview AND the entire
 * independently rebuilt body. It cannot mint a new preview or change old bytes. */
export function verifyRestoredProductBuildPreviewManifestV1(
  value: string | unknown, input: ProductBuildPreviewInputV1,
): Promise<ProductBuildPreviewManifestV1>
export function verifyRestoredProductBuildPreviewManifestV1(
  value: string | unknown, input: ProductBuildPreviewInputWithTtrpgV2, reader: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductBuildPreviewManifestWithTtrpgV2>
export async function verifyRestoredProductBuildPreviewManifestV1(
  value: string | unknown, input: ProductBuildPreviewInputWithTtrpgV2, reader?: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductBuildPreviewManifestWithTtrpgV2> {
  const manifest = reader
    ? await verifyProductBuildPreviewManifestV1(value, reader)
    : await verifyProductBuildPreviewManifestV1(value)
  const expected = await productBuildPreviewBodyV1(input, reader)
  const { previewHash: _previewHash, ...body } = manifest
  if (canonicalProductProductionJsonV2(body) !== canonicalProductProductionJsonV2(expected)) {
    fail(new SfProjectCopyText("/source_967f0e957d3931487ab8960d",'导入复验与独立重建的 Preview 内容或绑定不一致'))
  }
  return manifest
}

export function verifyProductBuildPreviewManifestV1(value: string | unknown): Promise<ProductBuildPreviewManifestV1>
export function verifyProductBuildPreviewManifestV1(
  value: string | unknown, reader: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductBuildPreviewManifestWithTtrpgV2>
export async function verifyProductBuildPreviewManifestV1(
  value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductBuildPreviewManifestWithTtrpgV2> {
  const manifest = reader
    ? parseProductBuildPreviewManifestV1(value, reader)
    : parseProductBuildPreviewManifestV1(value)
  if (await hashProductProductionValueV2(manifest.runtimePackage) !== manifest.packageHash) fail(new SfProjectCopyText("/source_81e0e96d3519f7cc68c58484",'packageHash 校验失败'))
  if (manifest.runtimePackage.ttrpg) {
    await verifyTtrpgFrozenContentHashesV1(manifest.runtimePackage.ttrpg)
  }
  const { previewHash: _previewHash, ...body } = manifest
  if (await hashProductProductionValueV2(previewHashBody(body)) !== manifest.previewHash) fail(new SfProjectCopyText("/source_a48218e0bf4f802c17b542b6",'previewHash 校验失败'))
  return manifest
}

export function parseProductBuildPreviewManifestV2(value: string | unknown): ProductBuildPreviewManifestV2 {
  productProtocolVersion(value, 'storyforge.product-build-preview')
  const manifest = record(typeof value === 'string' ? JSON.parse(value) : value, 'manifest')
  exactKeys(manifest, [
    'schema', 'version', 'productionKey', 'buildNumber', 'buildManifestHash', 'runtimePackage',
    'packageHash', 'mediaBindings', 'fallbackSummary', 'previewHash',
  ], 'manifest V2')
  if (manifest.version !== 2) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))
  const runtimePackage = parseProductRuntimePackageV2(manifest.runtimePackage)
  const executable = avgExecutableModule(runtimePackage)
  if (!executable && (!Array.isArray(manifest.mediaBindings) || manifest.mediaBindings.length !== 0)) fail(new SfProjectCopyText("/source_ff69620bb2b765f53087f62b",'V2 包含未登记媒资绑定'))
  const assets = executable?.stage.assets ?? []
  if (!Array.isArray(manifest.mediaBindings) || manifest.mediaBindings.length !== assets.length) fail(new SfProjectCopyText("/source_c89dcbfba9a0a5c8bffd299e",'V2 媒资绑定未闭合'))
  const mediaBindings = manifest.mediaBindings.map(value => {
    const row = record(value, new SfProjectCopyText("/source_db33a4677c116e5e0710c274",'V2 media binding'))
    exactKeys(row, ['assetKey','artifactKey','blobContentHash'], new SfProjectCopyText("/source_db33a4677c116e5e0710c274",'V2 media binding'))
    const binding = { assetKey: text(row.assetKey, 'assetKey', 200), artifactKey: text(row.artifactKey, 'artifactKey', 200), blobContentHash: hash(row.blobContentHash, 'blobContentHash') }
    if (!assets.some(asset => asset.assetKey === binding.assetKey && asset.blobContentHash === binding.blobContentHash)) fail(new SfProjectCopyText("/source_e795558a462c2ef8bb8c826d",'V2 媒资绑定与包不一致'))
    return binding
  })
  if (new Set(mediaBindings.map(binding => binding.assetKey)).size !== mediaBindings.length
    || canonicalProductProductionJsonV2([...mediaBindings].sort((a,b) => a.assetKey.localeCompare(b.assetKey) || a.artifactKey.localeCompare(b.artifactKey))) !== canonicalProductProductionJsonV2(mediaBindings)) fail(new SfProjectCopyText("/source_9fc670299fd629aa8e2e99d0",'V2 媒资绑定重复或未排序'))
  return {
    schema: 'storyforge.product-build-preview', version: 2,
    productionKey: text(manifest.productionKey, 'productionKey', 500),
    buildNumber: integer(manifest.buildNumber, 'buildNumber'),
    buildManifestHash: hash(manifest.buildManifestHash, 'buildManifestHash'),
    runtimePackage,
    packageHash: hash(manifest.packageHash, 'packageHash'), mediaBindings,
    fallbackSummary: parseFallbackSummary(manifest.fallbackSummary),
    previewHash: hash(manifest.previewHash, 'previewHash'),
  }
}

export function parseProductBuildPreviewManifest(value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1): AnyProductBuildPreviewManifest {
  return productProtocolVersion(value, 'storyforge.product-build-preview') === 1
    ? (reader ? parseProductBuildPreviewManifestV1(value, reader) : parseProductBuildPreviewManifestV1(value)) : parseProductBuildPreviewManifestV2(value)
}

export async function createProductBuildPreviewManifestV2(input: {
  productionKey: string
  buildNumber: number
  buildManifestHash: string
  runtimePackage: ProductBuildPreviewManifestV2['runtimePackage']
  fallbackSummary?: string[]
  mediaBindings?: ProductBuildPreviewManifestV2['mediaBindings']
}): Promise<ProductBuildPreviewManifestV2> {
  const runtimePackage = parseProductRuntimePackageV2(input.runtimePackage)
  const body: Omit<ProductBuildPreviewManifestV2, 'previewHash'> = {
    schema: 'storyforge.product-build-preview', version: 2,
    productionKey: input.productionKey.trim().normalize('NFC'), buildNumber: input.buildNumber,
    buildManifestHash: input.buildManifestHash, runtimePackage,
    packageHash: await hashProductProductionValueV2(runtimePackage), mediaBindings: [...(input.mediaBindings ?? [])].sort((a,b) => a.assetKey.localeCompare(b.assetKey) || a.artifactKey.localeCompare(b.artifactKey)),
    fallbackSummary: [...new Set(input.fallbackSummary ?? [])].sort(),
  }
  return parseProductBuildPreviewManifestV2({ ...body, previewHash: await hashProductProductionValueV2(body) })
}

export async function verifyProductBuildPreviewManifestV2(value: string | unknown): Promise<ProductBuildPreviewManifestV2> {
  const manifest = parseProductBuildPreviewManifestV2(value)
  if (await hashProductProductionValueV2(manifest.runtimePackage) !== manifest.packageHash) fail(new SfProjectCopyText("/source_81e0e96d3519f7cc68c58484",'packageHash 校验失败'))
  const { previewHash: _previewHash, ...body } = manifest
  if (await hashProductProductionValueV2(body) !== manifest.previewHash) fail(new SfProjectCopyText("/source_a48218e0bf4f802c17b542b6",'previewHash 校验失败'))
  return manifest
}

export async function verifyProductBuildPreviewManifest(value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1): Promise<AnyProductBuildPreviewManifest> {
  return productProtocolVersion(value, 'storyforge.product-build-preview') === 1
    ? (reader ? verifyProductBuildPreviewManifestV1(value, reader) : verifyProductBuildPreviewManifestV1(value)) : verifyProductBuildPreviewManifestV2(value)
}

/** Verify a persisted preview without changing its JSON bytes. Legacy backup
 * placeholders ({}, {version: 1}) remain opaque; neither is a runtime source.
 * Any full or newer envelope must pass strict version dispatch. */
export async function verifyStoredProductBuildPreview(build: Pick<ProductBuildRecordV1,
  'previewManifestJson' | 'previewHash' | 'packageHash' | 'manifestHash' | 'buildNumber'>, reader?: ProductTtrpgProtocol2ReaderV1,
): Promise<AnyProductBuildPreviewManifest | null> {
  let raw: unknown
  try { raw = JSON.parse(build.previewManifestJson) } catch { fail(new SfProjectCopyText("/source_b19baa8499609d387d076b66",'Build Preview 不是合法 JSON')) }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const keys = Object.keys(raw)
    if (keys.length === 0 || (keys.length === 1 && keys[0] === 'version'
      && (raw as Record<string, unknown>).version === 1)) return null
  }
  const preview = await verifyProductBuildPreviewManifest(raw, reader)
  if (preview.previewHash !== build.previewHash || preview.packageHash !== build.packageHash
    || preview.buildManifestHash !== build.manifestHash || preview.buildNumber !== build.buildNumber) {
    fail(new SfProjectCopyText("/source_a1c3961f93882f19b581465a",'Build Preview 指针或 hash 不一致'))
  }
  return preview
}
export async function verifyProductBuildPreviewRuntimeViewV1(
  value: string | unknown,
  reader: ProductTtrpgProtocol2ReaderV1,
) {
  const rawManifest = await verifyProductBuildPreviewManifestV1(value, reader)
  const rawRuntimePackage = rawManifest.runtimePackage
  return {
    rawManifest,
    rawRuntimePackage,
    validatedHashes: {
      previewHash: rawManifest.previewHash,
      packageHash: rawManifest.packageHash,
      ruleContentHash: rawRuntimePackage.ttrpg?.rulePack.contentHash ?? null,
    },
    runtimeView: rawRuntimePackage.ttrpg
      ? await createTtrpgVerifiedContentViewV1(rawRuntimePackage.ttrpg)
      : null,
  }
}
