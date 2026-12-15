import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../db/schema'
import type { FrozenRuntimeMediaAssetV2, ProductBuildArtifactRecordV1, ProductProductionBriefV3, WorkspaceScope } from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { verifyAcceptedProductBuildArtifactV1 } from '../product-production/artifact-store'
import { readVerifiedMediaBlobObjectData } from '../product-production/media-blob-store'
import { parseAvgAuthorMediaChoice, type AvgAuthorMediaChoice, type AvgVisualProductionRequirementV1 } from './media-production-contract'
import { inspectAvgImageBytesV1 } from './image-decoder'
import { inspectAvgProcessedImageSourceV1, readAvgProcessedImageSourceV1,type AvgInspectedProcessedImageV1 } from './image-processing-source'
import { assertAvgConsumedRawImageV4, readAvgImageConsumptionDefinitionV4 } from './image-consumption'
import { readAvgCurrentChosenMediaSource } from './current-image-consumption'

export interface AvgMediaChoiceValidationV1 {
  schema: 'storyforge.avg.media-choice-validation'
  version: 1
  choiceHash: string
  rawReceiptHash: string
  width: number
  height: number
  hasAlpha: boolean
}
export type AvgMediaChoiceValidation=AvgMediaChoiceValidationV1|(Omit<AvgMediaChoiceValidationV1,'version'>&{
  version:2;processedProducerReceiptHash:string;processingReceiptHash:string
})

/** Exact producer evidence, original pixels and actual browser decoding are
 * rechecked before candidate staging, adoption and stage compilation. */
export async function readAvgChosenMediaSourceV2(input: { scope: WorkspaceScope; buildId: number; brief: ProductProductionBriefV3; choice: AvgAuthorMediaChoice }) {
  const choice = parseAvgAuthorMediaChoice(input.choice)
  const row = await verifyAcceptedProductBuildArtifactV1({ scope: input.scope, buildId: input.buildId, ...choice.raw })
  return inspectAvgChosenImageV1({ ...input, choice, row })
}

/** Byte/choice validation only. Callers separately supply a verified current
 * or read-only historical producer proof; this grants no adoption authority. */
export async function inspectAvgChosenImageV1(input: { scope: WorkspaceScope; brief: ProductProductionBriefV3;
  choice: AvgAuthorMediaChoice; row: ProductBuildArtifactRecordV1; processed?:ProductBuildArtifactRecordV1 }) {
  const choice = parseAvgAuthorMediaChoice(input.choice), row = input.row
  const raw = await assertAvgConsumedRawImageV4(input), r = raw.requirement
  const definition=await readAvgImageConsumptionDefinitionV4({...input,buildId:row.buildId})
  const frozenProcessing=definition.imageProcessing?.entries.some(e=>e.requirementKey===r.requirementKey)??false
  if(frozenProcessing!==(choice.version===2))throw new SfProjectCopyError("/source_084ab13f37acbb054b664e48", '[avg-process] 选择不能绕过冻结的加工步骤，也不能夹带未冻结加工')
  const processed=choice.version===2?(input.processed?await inspectAvgProcessedImageSourceV1({...input,raw:row,processed:input.processed})
    :await readAvgProcessedImageSourceV1({scope:input.scope,buildId:row.buildId,brief:input.brief,raw:row,version:choice.processed.version,contentHash:choice.processed.contentHash})):undefined
  if(choice.version===2&&(!processed||processed.row.artifactKey!==choice.processed.artifactKey||processed.row.version!==choice.processed.version||processed.row.contentHash!==choice.processed.contentHash))throw new SfProjectCopyError("/source_d1c1db0b99824fd800c94d66", '[avg-process] 选择的准确加工版本已变化')
  const asset=processed?.asset??raw.asset,image=processed?.row??row
  return inspectAvgChosenImageBytesV1({scope:input.scope,choice,row,processed,asset,image,requirement:r})
}

/** Byte/choice checks shared by current consumption and the separate original
 * V4 historical proof. The caller must prove its own exact definition,
 * producer, processing and author authority before supplying these records. */
export async function inspectAvgChosenImageBytesV1<R extends Omit<AvgVisualProductionRequirementV1,'references'>>(input:{scope:WorkspaceScope;choice:AvgAuthorMediaChoice;
  row:ProductBuildArtifactRecordV1;image:ProductBuildArtifactRecordV1;asset:FrozenRuntimeMediaAssetV2;
  requirement:R;processed?:AvgInspectedProcessedImageV1<R>}){
  const {row,image,asset,processed,requirement:r}=input,choice=parseAvgAuthorMediaChoice(input.choice)
  if(choice.raw.artifactKey!==row.artifactKey||choice.raw.version!==row.version||choice.raw.contentHash!==row.contentHash)throw new SfProjectCopyError("/source_5509e82b10e2eba228aa1cb2", '[avg-media] 选择未绑定准确原图版本')
  if (choice.requirementKey !== r.requirementKey || choice.requirementRevision !== r.revision
    || choice.referenceOnly !== (r.consumer.domain === 'reference') || canonicalProductProductionJsonV2(choice.asset) !== canonicalProductProductionJsonV2(asset)) {
    throw new SfProjectCopyError("/source_5ae3f5e7197e3676da57a7b4", '[avg-media] 作者选择与准确的原图、需求修订或用途不一致')
  }
  if (asset.width! < r.width || asset.height! < r.height
    || Math.abs(asset.width! / asset.height! / (r.width / r.height) - 1) > 0.02) {
    throw new SfProjectCopyError("/source_4f09e12e13d64a9328197373", '[avg-media] 原图未达到冻结的最小尺寸或画幅；保留候选待返修')
  }
  const blob = image.blobObjectId === null ? null : await db.mediaBlobObjects.get(image.blobObjectId)
  if (!blob || !await assertRecordInScope(input.scope, 'mediaBlobObjects', blob, { owner: 'work' }) || blob.contentHash !== asset.contentHash
    || blob.byteSize !== asset.byteSize || blob.mimeType !== asset.mimeType) throw new SfProjectCopyError("/source_ec1eb69d7f7e65e81cddd7ce", '[avg-media] 作者选择缺少同作品的准确图片字节')
  const inspect = async () => {
    const bytes = await readVerifiedMediaBlobObjectData(blob)
    return inspectAvgImageBytesV1({ data: bytes, ...asset, requireAlpha: r.alpha === 'required' })
  }
  const measured = Dexie.currentTransaction ? await Dexie.waitFor(Dexie.ignoreTransaction(inspect), 20_000) : await inspect()
  const base={schema:'storyforge.avg.media-choice-validation' as const,choiceHash:await hashProductProductionValueV2(choice),rawReceiptHash:row.producerReceiptHash!,...measured}
  const validation:AvgMediaChoiceValidation=processed?{...base,version:2,processedProducerReceiptHash:processed.row.producerReceiptHash!,processingReceiptHash:processed.payload.receipt.receiptHash}:{...base,version:1}
  return { validation, raw: row, image, processed, asset, requirement: r }
}

export async function validateAvgMediaChoiceV1(input: Parameters<typeof readAvgChosenMediaSourceV2>[0]): Promise<AvgMediaChoiceValidation> {
  return (await readAvgCurrentChosenMediaSource(input)).validation
}
