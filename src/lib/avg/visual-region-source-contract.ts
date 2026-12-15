import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgHash, avgKey, avgNumber, avgRecord } from './protocol-validation'
import { parseAvgVisualRawProducerProofV5, parseAvgImageRevalidationProducerProofV1,
  type AvgGeneratedReferenceSourceV5, type AvgGeneratedReferenceSourceV7, type AvgGeneratedReferenceSourceV8 } from './media-generated-reference-contract'
import { parseAvgVisualRawReuseSourceV5 } from './visual-image-reuse-contract'
import { parseAvgLocalProcessingProducerProofV1 } from './visual-processed-source-contract'
import { avgMediaChoiceArtifactKeyV1, avgVisualReviewArtifactKeyV1 } from './media-production-contract'

/** Distinct composed-image lineage. Older sources cannot acquire this
 * meaning from the existence of a similarly shaped processing proof. */
export interface AvgGeneratedReferenceSourceV9 extends Omit<AvgGeneratedReferenceSourceV5, 'version' | 'raw' | 'processing'> {
  version: 9
  raw: AvgGeneratedReferenceSourceV5['raw'] | AvgGeneratedReferenceSourceV7['raw']
  original: AvgGeneratedReferenceSourceV7['original'] | null
  processing: AvgGeneratedReferenceSourceV8['processing']
  composition: { recipeHash: string; processingReceiptHash: string; baseReferenceHash: string; baseGeneratedSourceHash: string; inputProofHash: string }
}
export function parseAvgGeneratedReferenceSourceV9(value: unknown): AvgGeneratedReferenceSourceV9 {
  const r = avgRecord(value, ['schema', 'version', 'productionKey', 'requirementKey', 'raw', 'original', 'compilation', 'choice', 'review', 'processing', 'composition'], new SfForwardedCopy("/source_cca8f6a1c8f6ffd43cdb30c3",'composed image source'))
  if (r.schema !== 'storyforge.avg.generated-reference-source' || r.version !== 9) throw new SfProjectCopyError("/source_0cfd269790b2022eb2f11e69", '[avg-composite] 合成图来源版本无效')
  const productionKey = avgKey(r.productionKey, new SfForwardedCopy("/source_c631fefeeacc1e9e5a51dbd1",'composed productionKey')), requirementKey = avgKey(r.requirementKey, new SfForwardedCopy("/source_fa5fbdf73a8e7963b9dfc146",'composed requirementKey'))
  const original = r.original === null ? null : parseAvgVisualRawReuseSourceV5(r.original)
  const raw = original ? parseAvgImageRevalidationProducerProofV1(r.raw, requirementKey) : parseAvgVisualRawProducerProofV5(r.raw, requirementKey)
  if (original && (original.productionKey !== productionKey || original.requirementKey !== requirementKey
    || original.raw.contentHash !== raw.contentHash || original.raw.buildNumber >= raw.buildNumber)) throw new SfProjectCopyError("/source_73041d84262977b9e9ec1946", '[avg-composite] 原始图片、本版复验与合成来源不闭合')
  const processing = parseAvgLocalProcessingProducerProofV1(r.processing, requirementKey, raw)
  const c = avgRecord(r.compilation, ['artifactKey', 'version', 'contentHash'], new SfForwardedCopy("/source_1a509e392d47a0e5c198e592",'composed compilation'))
  if (c.artifactKey !== 'avg.media.compiled-visual-requirements') throw new SfProjectCopyError("/source_2f2170a18d36108bebc02277", '[avg-composite] 合成缺少准确编译来源')
  const author = (value: unknown, artifactKey: string) => {
    const a = avgRecord(value, ['artifactKey', 'version', 'contentHash', 'authorReceiptHash'], new SfForwardedCopy("/source_18106a0bd0a9327a86071285",'composed author witness'))
    if (a.artifactKey !== artifactKey) throw new SfProjectCopyError("/source_fc5bc58a8d72f65e52889ce5", '[avg-composite] 合成缺少准确独立评审或作者采用')
    return { artifactKey, version: avgNumber(a.version, new SfForwardedCopy("/source_bd11c0f5ccadc2ff7752b0e7",'composed author version'), 1, 1e9), contentHash: avgHash(a.contentHash, new SfForwardedCopy("/source_5b051dcd908a6aebda004296",'composed author hash')), authorReceiptHash: avgHash(a.authorReceiptHash, new SfForwardedCopy("/source_6612bdcf5ad096f376b7b30f",'composed author receipt')) }
  }
  const p = avgRecord(r.composition, ['recipeHash', 'processingReceiptHash', 'baseReferenceHash', 'baseGeneratedSourceHash', 'inputProofHash'], new SfForwardedCopy("/source_ac1e89c99d9a295f85fa78b8",'composed physical witness'))
  return { schema: r.schema, version: 9, productionKey, requirementKey, raw, original, processing,
    compilation: { artifactKey: c.artifactKey, version: avgNumber(c.version, new SfForwardedCopy("/source_d62c56bccdbff22412d357f0",'composed compilation version'), 1, 1e9), contentHash: avgHash(c.contentHash, new SfForwardedCopy("/source_751109be5324d84aaed587e8",'composed compilation hash')) },
    choice: author(r.choice, avgMediaChoiceArtifactKeyV1(requirementKey)), review: author(r.review, avgVisualReviewArtifactKeyV1(requirementKey)),
    composition: { recipeHash: avgHash(p.recipeHash, new SfForwardedCopy("/source_514014e62eb28aedd9fa5fbb",'composition recipeHash')), processingReceiptHash: avgHash(p.processingReceiptHash, new SfForwardedCopy("/source_64390c9693d314ae0753d862",'composition receiptHash')),
      baseReferenceHash: avgHash(p.baseReferenceHash, new SfForwardedCopy("/source_93e3d5bd3c05e140ef2f772f",'composition baseReferenceHash')), baseGeneratedSourceHash: avgHash(p.baseGeneratedSourceHash, new SfForwardedCopy("/source_c75c54c58cfdc17fc4ec7d1a",'composition baseSourceHash')), inputProofHash: avgHash(p.inputProofHash, new SfForwardedCopy("/source_d92fafbba41c7be3be892054",'composition inputProofHash')) } }
}
