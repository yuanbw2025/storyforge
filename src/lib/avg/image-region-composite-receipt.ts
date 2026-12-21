import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { avgBoolean, avgEnum, avgHash, avgKey, avgList, avgNumber, avgProtocolBody, avgRecord, avgText } from './protocol-validation'
import { AVG_REGION_COMPOSITE_ALGORITHM_V1, assertAvgRegionCompositeRasterV1, deriveAvgRegionCompositeGeometryV1,
  parseAvgImageRegionCompositeRecipeV3, type AvgImageRegionCompositeRecipeV3, type AvgRegionCompositeGeometryV1 } from './image-region-composite-contract'
import { AVG_STRAIGHT_PNG_CODEC_V1 } from './image-straight-png'

export const AVG_IMAGE_PROCESSOR_V3 = 'storyforge.avg.local-region-composite.v3' as const
export interface AvgRegionImagePhysicalV1 {
  contentHash: string; mimeType: 'image/png'; byteSize: number; width: number; height: number
}
/** Portable source hashes only. A pixel receipt never grants Work/Plan/author authority. */
export interface AvgRegionInputProofV1 {
  rawProducerReceiptHash: string; baseReferenceHash: string; baseGeneratedSourceHash: string; inputProofHash: string
}
export interface AvgImageRegionCompositeReceiptV3 {
  schema: 'storyforge.avg.image-processing-receipt'; version: 3; processor: typeof AVG_IMAGE_PROCESSOR_V3
  recipeHash: string; source: AvgRegionImagePhysicalV1
  base: AvgRegionImagePhysicalV1 & { assetKey: string; assetVersion: number }
  inputProof: AvgRegionInputProofV1
  output: AvgRegionImagePhysicalV1 & { pixelHash: string; hasAlpha: boolean }
  geometry: AvgRegionCompositeGeometryV1[]
  preservation: { algorithm: typeof AVG_REGION_COMPOSITE_ALGORITHM_V1; sourcePixelHash: string; basePixelHash: string;
    alphaPlaneHash: string; regionMaskHash: string; protectedRgbaHash: string; regionPixelCount: number; changedPixelCount: number }
  renderer: { userAgent: string; platform: string; codec: typeof AVG_STRAIGHT_PNG_CODEC_V1 }
  receiptHash: string
}
export const sameAvgRegionValueV1 = (a: unknown, b: unknown) => canonicalProductProductionJsonV2(a) === canonicalProductProductionJsonV2(b)
export function parseAvgRegionImagePhysicalV1(value: unknown): AvgRegionImagePhysicalV1 {
  const r = avgRecord(value, ['contentHash', 'mimeType', 'byteSize', 'width', 'height'], new SfForwardedCopy("/source_ee22ad1938e923a85841e925",'region physical image'))
  const width = avgNumber(r.width, new SfForwardedCopy("/source_13513865b1d185691db91a0b",'region image.width'), 1, 32768), height = avgNumber(r.height, new SfForwardedCopy("/source_642ed8af020e8bdeaa2e94a2",'region image.height'), 1, 32768)
  assertAvgRegionCompositeRasterV1(width, height, width * height * 4)
  return { contentHash: avgHash(r.contentHash, new SfForwardedCopy("/source_a8245ad812c4e812a5e4fca6",'region image.hash')), mimeType: avgEnum(r.mimeType, ['image/png'], new SfForwardedCopy("/source_4ecd508b5c99af490df9bbe1",'region image.mimeType')),
    byteSize: avgNumber(r.byteSize, new SfForwardedCopy("/source_9a48fce1961a94661b705560",'region image.byteSize'), 57, 32 * 1024 * 1024), width, height }
}
export function parseAvgRegionInputProofV1(value: unknown): AvgRegionInputProofV1 {
  const r = avgRecord(value, ['rawProducerReceiptHash', 'baseReferenceHash', 'baseGeneratedSourceHash', 'inputProofHash'], new SfForwardedCopy("/source_8217c68b882d7955e96bb007",'region input proof'))
  return { rawProducerReceiptHash: avgHash(r.rawProducerReceiptHash, 'region.rawProducerReceiptHash'),
    baseReferenceHash: avgHash(r.baseReferenceHash, 'region.baseReferenceHash'), baseGeneratedSourceHash: avgHash(r.baseGeneratedSourceHash, 'region.baseGeneratedSourceHash'),
    inputProofHash: avgHash(r.inputProofHash, 'region.inputProofHash') }
}
function parsePixelRect(value: unknown, label: string | ProjectCopyFragment) {
  const r = avgRecord(value, ['x', 'y', 'width', 'height'], label)
  return { x: avgNumber(r.x, label, 0, 32768), y: avgNumber(r.y, label, 0, 32768),
    width: avgNumber(r.width, label, 1, 32768), height: avgNumber(r.height, label, 1, 32768) }
}
export function parseAvgImageRegionCompositeReceiptV3(value: unknown): AvgImageRegionCompositeReceiptV3 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'processor', 'recipeHash', 'source', 'base', 'inputProof', 'output', 'geometry', 'preservation', 'renderer', 'receiptHash'], new SfForwardedCopy("/source_7b4f6a24c3fc2cc1284022e9",'region receipt'))
  if (r.schema !== 'storyforge.avg.image-processing-receipt' || r.version !== 3 || r.processor !== AVG_IMAGE_PROCESSOR_V3) throw new SfProjectCopyError("/source_92ada616faed9491ff4f2281", '[avg-composite] 合成回执版本无效')
  const base = avgRecord(r.base, ['contentHash', 'mimeType', 'byteSize', 'width', 'height', 'assetKey', 'assetVersion'], new SfForwardedCopy("/source_0dc6a1e7904433052a500c64",'region base'))
  const { assetKey, assetVersion, ...physicalBase } = base
  const output = avgRecord(r.output, ['contentHash', 'mimeType', 'byteSize', 'width', 'height', 'pixelHash', 'hasAlpha'], new SfForwardedCopy("/source_39219ccc823a3399a23e162a",'region output'))
  const { pixelHash, hasAlpha, ...physicalOutput } = output
  const p = avgRecord(r.preservation, ['algorithm', 'sourcePixelHash', 'basePixelHash', 'alphaPlaneHash', 'regionMaskHash', 'protectedRgbaHash', 'regionPixelCount', 'changedPixelCount'], new SfForwardedCopy("/source_b2c42eef0da990d8caf68012",'region preservation'))
  const renderer = avgRecord(r.renderer, ['userAgent', 'platform', 'codec'], new SfForwardedCopy("/source_b2f688473ba68fff84dc4b89",'region renderer'))
  const source = parseAvgRegionImagePhysicalV1(r.source), parsedBase = parseAvgRegionImagePhysicalV1(physicalBase), parsedOutput = parseAvgRegionImagePhysicalV1(physicalOutput)
  const regionPixelCount = avgNumber(p.regionPixelCount, new SfForwardedCopy("/source_5798c1f1dc2edba4561e9c1b",'region pixel count'), 1, parsedBase.width * parsedBase.height)
  const geometry = avgList(r.geometry, new SfForwardedCopy2("/source_fb77a513e172c43a63b0624e",'region geometry'), (value, label) => {
    const g = avgRecord(value, ['source', 'target', 'featherPx'], label)
    return { source: parsePixelRect(g.source, label), target: parsePixelRect(g.target, label), featherPx: avgNumber(g.featherPx, label, 0, 16) }
  }, 4)
  if (!geometry.length) throw new SfProjectCopyError("/source_0298a4464377c14d376e7c43", '[avg-composite] 合成回执缺少实际几何')
  return { schema: r.schema, version: 3, processor: AVG_IMAGE_PROCESSOR_V3, recipeHash: avgHash(r.recipeHash, new SfForwardedCopy("/source_f05484d5bd601478b7eeb0da",'region recipeHash')), source,
    base: { ...parsedBase, assetKey: avgKey(assetKey, new SfForwardedCopy("/source_36f7fb4d3777e8adcae9fdb7",'region base.assetKey')), assetVersion: avgNumber(assetVersion, new SfForwardedCopy("/source_18922a97457b8dff4520e8dd",'region base.assetVersion'), 1, 1_000_000) },
    inputProof: parseAvgRegionInputProofV1(r.inputProof), output: { ...parsedOutput, pixelHash: avgHash(pixelHash, new SfForwardedCopy("/source_a038acb83f884802e934b58f",'region output.pixelHash')), hasAlpha: avgBoolean(hasAlpha, new SfForwardedCopy("/source_467a32e137100cea35463350",'region output.hasAlpha')) },
    geometry, preservation: { algorithm: avgEnum(p.algorithm, [AVG_REGION_COMPOSITE_ALGORITHM_V1], new SfForwardedCopy("/source_ef67923285144b66710969a1",'region algorithm')),
      sourcePixelHash: avgHash(p.sourcePixelHash, new SfForwardedCopy("/source_b2be5c703e17f682fc08fc6a",'region sourcePixelHash')), basePixelHash: avgHash(p.basePixelHash, new SfForwardedCopy("/source_a29a1277059e216e88817cf9",'region basePixelHash')),
      alphaPlaneHash: avgHash(p.alphaPlaneHash, new SfForwardedCopy("/source_66ad75b1356e5e24f74e99d0",'region alphaPlaneHash')), regionMaskHash: avgHash(p.regionMaskHash, new SfForwardedCopy("/source_4c393a0ac8e66fcbcdf55671",'region maskHash')),
      protectedRgbaHash: avgHash(p.protectedRgbaHash, new SfForwardedCopy("/source_3d0fb674dd47a176b7d4c563",'region protectedHash')), regionPixelCount,
      changedPixelCount: avgNumber(p.changedPixelCount, new SfForwardedCopy("/source_35f21cd050295ca1023983ab",'region changed count'), 1, regionPixelCount) },
    renderer: { userAgent: avgText(renderer.userAgent, new SfForwardedCopy("/source_e609b4ad7b79347188e8efd6",'region renderer.userAgent'), 2000, true), platform: avgText(renderer.platform, new SfForwardedCopy("/source_50dbd62e690de1f8071b4942",'region renderer.platform'), 500, true),
      codec: avgEnum(renderer.codec, [AVG_STRAIGHT_PNG_CODEC_V1], new SfForwardedCopy("/source_b0f0ecc4f1d07de3a99081f6",'region renderer.codec')) }, receiptHash: avgHash(r.receiptHash, new SfForwardedCopy("/source_399dbdf91d8bbde62cee490a",'region receiptHash')) }
}
export async function assertAvgImageRegionCompositeReceiptV3(recipeInput: AvgImageRegionCompositeRecipeV3, value: unknown) {
  const recipe = parseAvgImageRegionCompositeRecipeV3(recipeInput), receipt = parseAvgImageRegionCompositeReceiptV3(value)
  const { receiptHash, ...body } = receipt, geometry = deriveAvgRegionCompositeGeometryV1(recipe, receipt.source.width, receipt.source.height)
  const regionPixels = geometry.reduce((sum, region) => sum + region.target.width * region.target.height, 0)
  if (receipt.recipeHash !== await hashProductProductionValueV2(recipe) || receiptHash !== await hashProductProductionValueV2(body)
    || !sameAvgRegionValueV1(receipt.geometry, geometry) || receipt.preservation.regionPixelCount !== regionPixels
    || !sameAvgRegionValueV1(recipe.baseReference, { assetKey: receipt.base.assetKey, assetVersion: receipt.base.assetVersion, contentHash: receipt.base.contentHash })
    || receipt.base.width !== recipe.width || receipt.base.height !== recipe.height || receipt.output.width !== recipe.width || receipt.output.height !== recipe.height) {
    throw new SfProjectCopyError("/source_3ee44c3b9b777f7381505feb", '[avg-composite] 合成回执未绑定准确配方、基准、几何或输出')
  }
  return receipt
}
