import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import type { AvgMediaReferenceV2 } from './media-reference-contract-v2'
import { parseAvgMediaReferencesV2 } from './media-reference-contract-v2'
import { parseAvgExecutableStageV1 } from './stage-contract'
import { avgHash, avgKey, avgNumber, avgProtocolBody, avgRecord } from './protocol-validation'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'

export interface AvgRegionInputEvidenceV1 {
  schema: 'storyforge.avg.region-input-evidence'; version: 1
  raw: { productionKey: string; buildNumber: number; briefHash: string; planHash: string; controlEpoch: number;
    artifactKey: string; version: number; contentHash: string; producerReceiptHash: string }
  sourceAsset: FrozenRuntimeMediaAssetV2
  base: { reference: AvgMediaReferenceV2; asset: FrozenRuntimeMediaAssetV2 }
}
/** Portable metadata, not producer/Work authority. Recovered consumers must
 * re-read the actual original/current source and compare this exact evidence. */
export function parseAvgRegionInputEvidenceV1(value: unknown, requirementKey: string): AvgRegionInputEvidenceV1 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'raw', 'sourceAsset', 'base'], new SfForwardedCopy("/source_e27fb04f4f3bdaf4a2659e89",'region input evidence'))
  if (r.schema !== 'storyforge.avg.region-input-evidence' || r.version !== 1) throw new SfProjectCopyError("/source_490f41c52d79b9058b5513c8", '[avg-composite] 两输入来源版本无效')
  const raw = avgRecord(r.raw, ['productionKey', 'buildNumber', 'briefHash', 'planHash', 'controlEpoch', 'artifactKey', 'version', 'contentHash', 'producerReceiptHash'], new SfForwardedCopy("/source_b31c72f8dc6e8d2b0e2ddca1",'region raw origin'))
  if (raw.artifactKey !== `avg.media.raw.${avgKey(requirementKey, new SfForwardedCopy("/source_0d71f3d0849148e3ba5f0ff1",'region requirementKey'))}`) throw new SfProjectCopyError("/source_80e928c1341787bdc2db0ecd", '[avg-composite] 两输入来源不属于准确原图')
  const base = avgRecord(r.base, ['reference', 'asset'], new SfForwardedCopy("/source_70abdd543705ead04c5ef367",'region base origin'))
  const reference = parseAvgMediaReferencesV2([base.reference])[0]!
  const sourceAsset = parseAvgExecutableStageV1({ version: 1, cues: [], assets: [r.sourceAsset] }).assets[0]!
  const asset = parseAvgExecutableStageV1({ version: 1, cues: [], assets: [base.asset] }).assets[0]!
  if (sourceAsset.kind !== 'character-expression' || sourceAsset.contentHash !== raw.contentHash || reference.purpose !== 'identity' || !reference.generatedSource
    || !['character-pose', 'character-expression'].includes(asset.kind)
    || canonicalProductProductionJsonV2([reference.assetKey, reference.assetVersion, reference.contentHash, reference.mimeType, reference.byteSize, reference.license])
      !== canonicalProductProductionJsonV2([asset.assetKey, asset.version, asset.contentHash, asset.mimeType, asset.byteSize, asset.license])) throw new SfProjectCopyError("/source_3c8cafbdf6d55158c51386c9", '[avg-composite] 两输入元数据缺少准确原图或已采用身份基准')
  return { schema: r.schema, version: 1, sourceAsset, base: { reference, asset }, raw: {
    productionKey: avgKey(raw.productionKey, new SfForwardedCopy("/source_19c374be5582ffb5cb30463e",'region source productionKey')), buildNumber: avgNumber(raw.buildNumber, new SfForwardedCopy("/source_b5293e73e1ca3e1f87fe179b",'region source buildNumber'), 1, 1e9),
    briefHash: avgHash(raw.briefHash, new SfForwardedCopy("/source_ae9799568e25013d7cfa2e3f",'region source briefHash')), planHash: avgHash(raw.planHash, new SfForwardedCopy("/source_e71c4375591898fe79b00aed",'region source planHash')),
    controlEpoch: avgNumber(raw.controlEpoch, new SfForwardedCopy("/source_0a5787c4050cbde614b23cfc",'region source epoch'), 0, 1e9), artifactKey: raw.artifactKey,
    version: avgNumber(raw.version, new SfForwardedCopy("/source_2ae215b401b5a21cfc02a158",'region raw version'), 1, 1e9), contentHash: avgHash(raw.contentHash, new SfForwardedCopy("/source_e658ba652b25a87cb042b21c",'region raw hash')),
    producerReceiptHash: avgHash(raw.producerReceiptHash, new SfForwardedCopy("/source_ddd8e4728710a70e48825f3c",'region raw producer')) } }
}
