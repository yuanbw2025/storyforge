import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgHash,avgKey,avgNumber,avgRecord } from './protocol-validation'
import { parseAvgVisualRawProducerProofV4,parseAvgImageRevalidationProducerProofV1,
  type AvgGeneratedReferenceSourceV2,type AvgGeneratedReferenceSourceV3 } from './media-generated-reference-contract'
import { parseAvgVisualRawReuseSourceV4,type AvgVisualRawReuseSourceV4 } from './visual-image-reuse-contract'

export interface AvgGeneratedReferenceSourceV4 extends Omit<AvgGeneratedReferenceSourceV2,'version'|'raw'|'processing'> {
  version:4
  raw:AvgGeneratedReferenceSourceV2['raw']|AvgGeneratedReferenceSourceV3['raw']
  original?:AvgVisualRawReuseSourceV4
  processing:{schema:'storyforge.avg.image-processing-producer-proof';version:1;noProviderRequest:true;
    buildNumber:number;briefHash:string;planHash:string;controlEpoch:number;taskKey:string;artifactKey:string;artifactVersion:number;
    contentHash:string;inputHash:string;producerReceiptHash:string;candidateHash:string;proofHash:string;processingEvidenceHash:string}
}

/** Local derivative only. Original HTTP and optional current revalidation
 * remain distinct from processing; outbound reference V1 remains closed. */
export function parseAvgGeneratedReferenceSourceV4(value:unknown):AvgGeneratedReferenceSourceV4{
  const hasOriginal=!!value&&typeof value==='object'&&Object.prototype.hasOwnProperty.call(value,'original')
  const r=avgRecord(value,['schema','version','productionKey','requirementKey','raw','compilation','review','choice','processing',...(hasOriginal?['original']:[])],new SfForwardedCopy("/source_819d6b7bff900079f3e93bd1",'V4 processed image source'))
  if(r.schema!=='storyforge.avg.generated-reference-source'||r.version!==4)throw new SfProjectCopyError("/source_a90dd85e9d8b8db8ef1252e1", '[avg-process] 本地加工选图来源版本无效')
  const productionKey=avgKey(r.productionKey,new SfForwardedCopy("/source_f8a9fead9dff05676f542d8e",'processed productionKey')),requirementKey=avgKey(r.requirementKey,new SfForwardedCopy("/source_cc35101cce5781cceaea98df",'processed requirementKey'))
  const rawValue=r.raw as {schema?:unknown}|null
  const raw=rawValue?.schema==='storyforge.avg.image-revalidation-producer-proof'?parseAvgImageRevalidationProducerProofV1(r.raw,requirementKey)
    :parseAvgVisualRawProducerProofV4(r.raw,requirementKey)
  const original=hasOriginal?parseAvgVisualRawReuseSourceV4(r.original):undefined
  if((raw.schema==='storyforge.avg.image-revalidation-producer-proof')!==!!original
    ||original&&(original.productionKey!==productionKey||original.requirementKey!==requirementKey||original.raw.contentHash!==raw.contentHash
      ||original.raw.buildNumber>=raw.buildNumber))throw new SfProjectCopyError("/source_c43ffb1f0cfc4d1d9da796c8", '[avg-process] 加工图原始来源与本版复验不闭合')
  const processing=parseAvgLocalProcessingProducerProofV1(r.processing,requirementKey,raw)
  const c=avgRecord(r.compilation,['artifactKey','version','contentHash'],new SfForwardedCopy("/source_3ddd322032e15193358dd3b5",'processing compilation'))
  if(c.artifactKey!=='avg.media.compiled-visual-requirements')throw new SfProjectCopyError("/source_94b056d2ce4ee8e42cd87c4f", '[avg-process] 加工缺少准确编译来源')
  const author=(v:unknown,key:string)=>{
    const a=avgRecord(v,['artifactKey','version','contentHash','authorReceiptHash'],new SfForwardedCopy("/source_2859e0ec0d9796a337289717",'processed author witness'))
    if(a.artifactKey!==key)throw new SfProjectCopyError("/source_e7038d95621b671347e205ee", '[avg-process] 加工评审或选图来源不准确')
    return {artifactKey:key,version:avgNumber(a.version,new SfForwardedCopy("/source_7f6fbca69d1dd71aeee5eeb3",'processed authorVersion'),1,1e9),contentHash:avgHash(a.contentHash,new SfForwardedCopy("/source_b24294b663a993e625082a87",'processed authorHash')),authorReceiptHash:avgHash(a.authorReceiptHash,new SfForwardedCopy("/source_7f628b5895e59126787c7312",'processed authorReceipt'))}
  }
  return {schema:r.schema,version:4,productionKey,requirementKey,raw,processing,...(original?{original}:{}),
    compilation:{artifactKey:c.artifactKey,version:avgNumber(c.version,new SfForwardedCopy("/source_28351d4ccece1295872b4619",'processing compilationVersion'),1,1e9),contentHash:avgHash(c.contentHash,new SfForwardedCopy("/source_9f167acb3d7f819ca502c83e",'processing compilationHash'))},
    review:author(r.review,`avg.review.visual.${requirementKey}`),choice:author(r.choice,`avg.media.choice.${requirementKey}`)}
}

/** Shared physical local producer identity. Actual V4/V5 semantic evidence,
 * author review and source bytes are independently proved by their readers. */
export function parseAvgLocalProcessingProducerProofV1(value:unknown,requirementKey:string,raw:Pick<AvgGeneratedReferenceSourceV4['raw'],'buildNumber'|'briefHash'|'planHash'|'controlEpoch'>):AvgGeneratedReferenceSourceV4['processing']{
  const p=avgRecord(value,['schema','version','noProviderRequest','buildNumber','briefHash','planHash','controlEpoch','taskKey','artifactKey',
    'artifactVersion','contentHash','inputHash','producerReceiptHash','candidateHash','proofHash','processingEvidenceHash'],new SfForwardedCopy("/source_990c9b885c2ab09430f740e3",'local processing producer'))
  if(p.schema!=='storyforge.avg.image-processing-producer-proof'||p.version!==1||p.noProviderRequest!==true
    ||p.taskKey!==`avg.media.process.${requirementKey}`||p.artifactKey!==`avg.media.processed.${requirementKey}`
    ||p.buildNumber!==raw.buildNumber||p.briefHash!==raw.briefHash||p.planHash!==raw.planHash||p.controlEpoch!==raw.controlEpoch)throw new SfProjectCopyError("/source_a5efd6e56679b614eda8696e", '[avg-process] 原图与加工必须属于准确同版任务')
  return {schema:p.schema,version:1,noProviderRequest:true,
    buildNumber:avgNumber(p.buildNumber,new SfForwardedCopy("/source_64fb12ac933eba9f53c10052",'processing buildNumber'),1,1e9),briefHash:avgHash(p.briefHash,new SfForwardedCopy("/source_31611b3d016f85e2a18a1bed",'processing briefHash')),planHash:avgHash(p.planHash,new SfForwardedCopy("/source_7a14c3af3b00a825fa83f6cb",'processing planHash')),
    controlEpoch:avgNumber(p.controlEpoch,new SfForwardedCopy("/source_d2d88f456ae637c92b59e44a",'processing epoch'),0,1e9),taskKey:p.taskKey,artifactKey:p.artifactKey,
    artifactVersion:avgNumber(p.artifactVersion,new SfForwardedCopy("/source_c7d126c36bfa531c5efe6bd4",'processing artifactVersion'),1,1e9),contentHash:avgHash(p.contentHash,new SfForwardedCopy("/source_5731b269986964fc2153cd22",'processing contentHash')),
    inputHash:avgHash(p.inputHash,new SfForwardedCopy("/source_3d57d5422aca327e38f571ab",'processing inputHash')),producerReceiptHash:avgHash(p.producerReceiptHash,new SfForwardedCopy("/source_af622398445404bbb3db9f1f",'processing producerReceipt')),
    candidateHash:avgHash(p.candidateHash,new SfForwardedCopy("/source_4f121897a5c1a48de0ccfb23",'processing candidateHash')),proofHash:avgHash(p.proofHash,new SfForwardedCopy("/source_9ce6155352e6cadb4fb4a2bf",'processing proofHash')),processingEvidenceHash:avgHash(p.processingEvidenceHash,new SfForwardedCopy("/source_994fa43548bee0b851170e82",'processing evidenceHash'))}
}
