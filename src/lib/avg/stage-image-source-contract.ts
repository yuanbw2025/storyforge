import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import { parseAvgGeneratedImageSource, type AvgGeneratedImageSource } from './media-generated-reference-contract'
import { avgKey, avgList, avgRecord, avgText, avgUnique } from './protocol-validation'

/** Stage use is confirmed by the new author-stage adoption, separately from
 * reference outbound consent. All locators are portable content identities. */
export interface AvgInheritedStageImageV1 {
  assetKey:string;source:AvgGeneratedImageSource;declaration:string
}
export function parseAvgInheritedStageImagesV1(value:unknown,assets:FrozenRuntimeMediaAssetV2[]):AvgInheritedStageImageV1[]{
  return avgUnique(avgList(value,'inheritedImages',value=>{
    const r=avgRecord(value,['assetKey','source','declaration'],new SfForwardedCopy("/source_bf98e10f8b0c35e4c5d9b6ae",'inherited stage image')),assetKey=avgKey(r.assetKey,'inherited.assetKey')
    const source=parseAvgGeneratedImageSource(r.source),asset=assets.find(asset=>asset.assetKey===assetKey)
    const sourceContentHash='processing'in source&&source.processing?source.processing.contentHash:source.raw.contentHash
    if(!asset?.mimeType.startsWith('image/')||asset.contentHash!==sourceContentHash)throw new SfProjectCopyError("/source_f05f7ad41dc02fd47f342bf1", '[avg-media] 演出继承必须指向目录中准确的原图或加工图字节')
    return {assetKey,source,declaration:avgText(r.declaration,'inherited.declaration',2000)}
  },128),r=>r.assetKey,new SfForwardedCopy("/source_753b1640a88ff46b3bdd98af",'inherited stage images'))
}
