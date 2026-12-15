import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseAvgVisualRawReuseSourceV4, type AvgVisualRawReuseSourceV4 } from './visual-image-reuse-contract'
import { avgHash, avgKey, avgNumber, avgRecord } from './protocol-validation'
import { parseAvgRetainedRawProofV1, type AvgRetainedRawProofV1 } from './media-recovery-contract'
import { parseAvgGeneratedReferenceSourceV4,parseAvgLocalProcessingProducerProofV1,type AvgGeneratedReferenceSourceV4 } from './visual-processed-source-contract'
import { parseAvgVisualRawReuseSourceV5,type AvgVisualRawReuseSourceV5 } from './visual-image-reuse-contract'
import { parseAvgGeneratedReferenceSourceV9, type AvgGeneratedReferenceSourceV9 } from './visual-region-source-contract'

/** Portable origin, never a host-local Build/Run/Blob locator. Outbound and
 * derivative consent still belong to each later reference request. */
export interface AvgGeneratedReferenceSourceV1 {
  schema: 'storyforge.avg.generated-reference-source'
  version: 1
  productionKey: string
  requirementKey: string
  raw: AvgRetainedRawProofV1
  processing?: Omit<AvgRetainedRawProofV1,'schema'> & {schema:'storyforge.avg.processed-image-proof'}
  choice: { artifactKey: string; version: number; contentHash: string; authorReceiptHash: string }
}

export function parseAvgGeneratedReferenceSourceV1(value: unknown): AvgGeneratedReferenceSourceV1 {
  const hasProcessing=!!value&&typeof value==='object'&&Object.prototype.hasOwnProperty.call(value,'processing')
  const r = avgRecord(value, ['schema','version','productionKey','requirementKey','raw','choice',...(hasProcessing?['processing']:[])], new SfForwardedCopy("/source_9444981bcfc6423fc7d7e058",'generated reference source'))
  if (r.schema !== 'storyforge.avg.generated-reference-source' || r.version !== 1) throw new SfProjectCopyError("/source_44d898554ea48e3c4c50b0aa", '[avg-media] 生成参考来源版本无效')
  const requirementKey = avgKey(r.requirementKey, 'reference.requirementKey'), raw = parseAvgRetainedRawProofV1(r.raw)
  const c = avgRecord(r.choice, ['artifactKey','version','contentHash','authorReceiptHash'], new SfForwardedCopy("/source_db94e931b6ca4ab381419574",'generated reference choice'))
  let processing:AvgGeneratedReferenceSourceV1['processing']
  if(hasProcessing){
    const p=avgRecord(r.processing,['schema','version','buildNumber','briefHash','planHash','controlEpoch','taskKey','artifactKey','artifactVersion','contentHash','inputHash','producerReceiptHash','candidateHash','proofHash'],new SfForwardedCopy("/source_b95ac59eed94b5e05c85904b",'processed image proof'))
    if(p.schema!=='storyforge.avg.processed-image-proof'||p.version!==1||p.buildNumber!==raw.buildNumber||p.briefHash!==raw.briefHash||p.planHash!==raw.planHash||p.controlEpoch!==raw.controlEpoch
      ||p.taskKey!==`avg.media.process.${requirementKey}`||p.artifactKey!==`avg.media.processed.${requirementKey}`)throw new SfProjectCopyError("/source_7f1083950c03495368f4028a", '[avg-process] 加工来源不属于准确原图版本和需求')
    processing={schema:'storyforge.avg.processed-image-proof',version:1,buildNumber:raw.buildNumber,briefHash:raw.briefHash,planHash:raw.planHash,controlEpoch:raw.controlEpoch,
      taskKey:p.taskKey,artifactKey:p.artifactKey,artifactVersion:avgNumber(p.artifactVersion,'processed.artifactVersion',1,1e9),contentHash:avgHash(p.contentHash,'processed.contentHash'),
      inputHash:avgHash(p.inputHash,'processed.inputHash'),producerReceiptHash:avgHash(p.producerReceiptHash,'processed.producerReceiptHash'),candidateHash:avgHash(p.candidateHash,'processed.candidateHash'),proofHash:avgHash(p.proofHash,'processed.proofHash')}
  }
  if (raw.artifactKey !== `avg.media.raw.${requirementKey}` || raw.taskKey !== `avg.media.generate.${requirementKey}`
    || c.artifactKey !== `avg.media.choice.${requirementKey}`) throw new SfProjectCopyError("/source_b3d88734d9e583584663c41e", '[avg-media] 生成参考的原图与作者选择不属于同一需求')
  return { schema:r.schema,version:1,productionKey:avgKey(r.productionKey,'reference.productionKey'),requirementKey,raw,...(processing?{processing}:{}),
    choice:{artifactKey:c.artifactKey,version:avgNumber(c.version,'reference.choice.version',1,1e9),
      contentHash:avgHash(c.contentHash,'reference.choice.contentHash'),authorReceiptHash:avgHash(c.authorReceiptHash,'reference.choice.authorReceiptHash')} }
}

/** V4 originals use a distinct tagged source. V1 reference requests keep
 * their own parser; this source first serves explicit local stage retention. */
export interface AvgGeneratedReferenceSourceV2 {
  schema:'storyforge.avg.generated-reference-source';version:2
  productionKey:string;requirementKey:string
  raw:{schema:'storyforge.avg.visual-image-producer-proof';version:4;buildNumber:number;briefHash:string;planHash:string;controlEpoch:number;
    taskKey:string;artifactKey:string;artifactVersion:number;contentHash:string;inputHash:string;producerReceiptHash:string;
    candidateHash:string;responseEvidenceHash:string;proofHash:string}
  compilation:{artifactKey:'avg.media.compiled-visual-requirements';version:number;contentHash:string}
  choice:{artifactKey:string;version:number;contentHash:string;authorReceiptHash:string}
  review:{artifactKey:string;version:number;contentHash:string;authorReceiptHash:string}
  processing?:never
}
export interface AvgGeneratedReferenceSourceV3 extends Omit<AvgGeneratedReferenceSourceV2,'version'|'raw'> {
  version:3
  raw:Omit<AvgGeneratedReferenceSourceV2['raw'],'schema'|'version'|'responseEvidenceHash'>&{
    schema:'storyforge.avg.image-revalidation-producer-proof';version:1;noProviderRequest:true;revalidationEvidenceHash:string}
  original:AvgVisualRawReuseSourceV4
}
/** V5/raw2 policy semantics keep an explicitly tagged original provenance.
 * Parsing never proves actual producer, author observation or usage rights. */
export interface AvgGeneratedReferenceSourceV5 extends Omit<AvgGeneratedReferenceSourceV2,'version'|'raw'>{
  version:5
  raw:Omit<AvgGeneratedReferenceSourceV2['raw'],'version'>&{version:5}
}
/** Actual V5 original/raw2 with a separate bounded local derivative. Source5
 * stays original-only; this packet cannot grant a legacy request authority. */
export interface AvgGeneratedReferenceSourceV6 extends Omit<AvgGeneratedReferenceSourceV5,'version'|'processing'>{
  version:6
  processing:AvgGeneratedReferenceSourceV4['processing']
}
/** V5 raw reuse keeps the current Build's local receipt and original raw2
 * source distinct. Its processed form adds the current local pixel receipt. */
export interface AvgGeneratedReferenceSourceV7 {
  schema:'storyforge.avg.generated-reference-source';version:7;productionKey:string;requirementKey:string
  raw:AvgGeneratedReferenceSourceV3['raw'];original:AvgVisualRawReuseSourceV5
  compilation:AvgGeneratedReferenceSourceV5['compilation'];choice:AvgGeneratedReferenceSourceV5['choice'];review:AvgGeneratedReferenceSourceV5['review']
}
export interface AvgGeneratedReferenceSourceV8 extends Omit<AvgGeneratedReferenceSourceV7,'version'> {
  version:8;processing:AvgGeneratedReferenceSourceV4['processing']
}
export type AvgGeneratedImageSource=AvgGeneratedReferenceSourceV1|AvgGeneratedReferenceSourceV2|AvgGeneratedReferenceSourceV3|AvgGeneratedReferenceSourceV4|AvgGeneratedReferenceSourceV5|AvgGeneratedReferenceSourceV6|AvgGeneratedReferenceSourceV7|AvgGeneratedReferenceSourceV8|AvgGeneratedReferenceSourceV9

/** Structural original HTTP proof only. Every consumer must independently
 * verify the actual portable producer and bytes; parsing grants no use. */
export function parseAvgVisualRawProducerProofV4(value:unknown,requirementKey:string):AvgGeneratedReferenceSourceV2['raw'] {
  return parseAvgVisualRawProducerProof(value,requirementKey,4)
}
export function parseAvgVisualRawProducerProofV5(value:unknown,requirementKey:string):AvgGeneratedReferenceSourceV5['raw'] {
  return parseAvgVisualRawProducerProof(value,requirementKey,5)
}
function parseAvgVisualRawProducerProof<V extends 4|5>(value:unknown,requirementKey:string,version:V) {
  const p=avgRecord(value,['schema','version','buildNumber','briefHash','planHash','controlEpoch','taskKey','artifactKey','artifactVersion','contentHash','inputHash','producerReceiptHash','candidateHash','responseEvidenceHash','proofHash'],new SfForwardedCopy("/source_887e73adc21310ee3ce6ee97",'V4 image producer'))
  if(p.schema!=='storyforge.avg.visual-image-producer-proof'||p.version!==version||p.taskKey!==`avg.media.generate.${requirementKey}`||p.artifactKey!==`avg.media.raw.${requirementKey}`)throw new SfProjectCopyError("/source_b0bfbec22d6c5f292f0c7137", '[avg-visual-history] 来源不是准确 V4 图片 producer')
  return {schema:'storyforge.avg.visual-image-producer-proof' as const,version,buildNumber:avgNumber(p.buildNumber,'source.buildNumber',1,1e9),
    briefHash:avgHash(p.briefHash,'source.briefHash'),planHash:avgHash(p.planHash,'source.planHash'),controlEpoch:avgNumber(p.controlEpoch,'source.controlEpoch',0,1e9),
    taskKey:p.taskKey,artifactKey:p.artifactKey,artifactVersion:avgNumber(p.artifactVersion,'source.artifactVersion',1,1e9),
    contentHash:avgHash(p.contentHash,'source.contentHash'),inputHash:avgHash(p.inputHash,'source.inputHash'),producerReceiptHash:avgHash(p.producerReceiptHash,'source.producerReceiptHash'),
    candidateHash:avgHash(p.candidateHash,'source.candidateHash'),responseEvidenceHash:avgHash(p.responseEvidenceHash,'source.responseEvidenceHash'),proofHash:avgHash(p.proofHash,'source.proofHash')}
}

function parseOriginalImageSourceFields<V extends 2|5|6>(value:unknown,version:V) {
  const r=avgRecord(value,['schema','version','productionKey','requirementKey','raw','compilation','choice','review',...(version===6?['processing']:[])],new SfForwardedCopy("/source_695e2004cb9e57c1bf823283",'visual image source'))
  if(r.schema!=='storyforge.avg.generated-reference-source'||r.version!==version)throw new SfProjectCopyError("/source_e748168ec75b41a96b2305cb", '[avg-visual-history] 图片来源版本无效')
  const requirementKey=avgKey(r.requirementKey,'source.requirementKey')
  const c=avgRecord(r.compilation,['artifactKey','version','contentHash'],new SfForwardedCopy("/source_b5379505cf54b033779fefce",'V4 image compilation'))
  if(c.artifactKey!=='avg.media.compiled-visual-requirements')throw new SfProjectCopyError("/source_99ab9a6bca0b08357bf2d048", '[avg-visual-history] 原编译来源不匹配')
  const author=(value:unknown,key:string)=>{
    const a=avgRecord(value,['artifactKey','version','contentHash','authorReceiptHash'],new SfForwardedCopy("/source_3aa7b7215a3b2fbe4e173f5e",'V4 image author source'))
    if(a.artifactKey!==key)throw new SfProjectCopyError("/source_cf703d67e0d09847302bb01d", '[avg-visual-history] 原作者来源不匹配')
    return {artifactKey:key,version:avgNumber(a.version,'source.authorVersion',1,1e9),contentHash:avgHash(a.contentHash,'source.authorContentHash'),authorReceiptHash:avgHash(a.authorReceiptHash,'source.authorReceiptHash')}
  }
  return {schema:'storyforge.avg.generated-reference-source' as const,version,rawValue:r.raw,productionKey:avgKey(r.productionKey,'source.productionKey'),requirementKey,
    compilation:{artifactKey:'avg.media.compiled-visual-requirements' as const,version:avgNumber(c.version,'source.compilationVersion',1,1e9),contentHash:avgHash(c.contentHash,'source.compilationHash')},
    choice:author(r.choice,`avg.media.choice.${requirementKey}`),review:author(r.review,`avg.review.visual.${requirementKey}`)}
}

export function parseAvgGeneratedReferenceSourceV2(value:unknown):AvgGeneratedReferenceSourceV2 {
  const source=parseOriginalImageSourceFields(value,2)
  return {schema:source.schema,version:source.version,productionKey:source.productionKey,requirementKey:source.requirementKey,
    raw:parseAvgVisualRawProducerProofV4(source.rawValue,source.requirementKey),compilation:source.compilation,choice:source.choice,review:source.review}
}
export function parseAvgGeneratedReferenceSourceV5(value:unknown):AvgGeneratedReferenceSourceV5 {
  const source=parseOriginalImageSourceFields(value,5)
  return {schema:source.schema,version:source.version,productionKey:source.productionKey,requirementKey:source.requirementKey,
    raw:parseAvgVisualRawProducerProofV5(source.rawValue,source.requirementKey),compilation:source.compilation,choice:source.choice,review:source.review}
}

export function parseAvgImageRevalidationProducerProofV1(value:unknown,requirementKey:string):AvgGeneratedReferenceSourceV3['raw']{
  const p=avgRecord(value,['schema','version','buildNumber','briefHash','planHash','controlEpoch','taskKey','artifactKey','artifactVersion','contentHash',
    'inputHash','producerReceiptHash','candidateHash','proofHash','noProviderRequest','revalidationEvidenceHash'],new SfForwardedCopy("/source_c4f8a91b3a5ab2ec0b0ddd78",'local image producer'))
  if(p.schema!=='storyforge.avg.image-revalidation-producer-proof'||p.version!==1||p.noProviderRequest!==true
    ||p.taskKey!==`avg.media.generate.${requirementKey}`||p.artifactKey!==`avg.media.raw.${requirementKey}`)throw new SfProjectCopyError("/source_f7a3f11c93835bac67f357f7", '[avg-visual-raw-reuse] 本地复验与原始图片来源不闭合')
  const raw:AvgGeneratedReferenceSourceV3['raw']={schema:p.schema,version:1,noProviderRequest:true,
    buildNumber:avgNumber(p.buildNumber,new SfForwardedCopy("/source_4058e5a8bec8379788cecf29",'local buildNumber'),1,1e9),controlEpoch:avgNumber(p.controlEpoch,new SfForwardedCopy("/source_4e041043f099e58c6426f5cc",'local controlEpoch'),0,1e9),
    briefHash:avgHash(p.briefHash,new SfForwardedCopy("/source_0c9167e18d6fe8cb6c6b0b09",'local briefHash')),planHash:avgHash(p.planHash,new SfForwardedCopy("/source_af7f7841f490fddb79350e86",'local planHash')),taskKey:p.taskKey,artifactKey:p.artifactKey,
    artifactVersion:avgNumber(p.artifactVersion,new SfForwardedCopy("/source_57d94ed8c34d6c5a20c00bbf",'local artifactVersion'),1,1e9),contentHash:avgHash(p.contentHash,new SfForwardedCopy("/source_671ad80aa517ec7ff214323e",'local contentHash')),
    inputHash:avgHash(p.inputHash,new SfForwardedCopy("/source_4bbe385efc1ea13837fea6d1",'local inputHash')),producerReceiptHash:avgHash(p.producerReceiptHash,new SfForwardedCopy("/source_34c66ce7d02c8d590255f560",'local producerReceiptHash')),
    candidateHash:avgHash(p.candidateHash,new SfForwardedCopy("/source_4343fd674a9996a003a472ce",'local candidateHash')),proofHash:avgHash(p.proofHash,new SfForwardedCopy("/source_681eb75a7b197ce845305678",'local proofHash')),
    revalidationEvidenceHash:avgHash(p.revalidationEvidenceHash,new SfForwardedCopy("/source_ceef990f78ae8b3d69499ee2",'local quality hash'))}
  return raw
}

/** A current local producer and current author witnesses, with the original
 * HTTP origin kept separately. Existing V1/V2 sources stay closed. */
export function parseAvgGeneratedReferenceSourceV3(value:unknown):AvgGeneratedReferenceSourceV3 {
  const r=avgRecord(value,['schema','version','productionKey','requirementKey','raw','compilation','choice','review','original'],new SfForwardedCopy("/source_86878ee6757658f78f4ece34",'revalidated image source'))
  if(r.schema!=='storyforge.avg.generated-reference-source'||r.version!==3)throw new SfProjectCopyError("/source_f27e370e820c727b24501f39", '[avg-visual-raw-reuse] 本地复验图片来源版本无效')
  const requirementKey=avgKey(r.requirementKey,'source.requirementKey'),productionKey=avgKey(r.productionKey,'source.productionKey')
  const original=parseAvgVisualRawReuseSourceV4(r.original)
  const raw=parseAvgImageRevalidationProducerProofV1(r.raw,requirementKey)
  if(original.productionKey!==productionKey||original.requirementKey!==requirementKey||original.raw.contentHash!==raw.contentHash
    ||original.raw.buildNumber>=raw.buildNumber)throw new SfProjectCopyError("/source_8f811a257a14c670459266f4", '[avg-visual-raw-reuse] 原始图片与本次复验不闭合')
  const c=avgRecord(r.compilation,['artifactKey','version','contentHash'],new SfForwardedCopy("/source_4b0ec20f49e6ef755a0076d6",'local compilation'))
  if(c.artifactKey!=='avg.media.compiled-visual-requirements')throw new SfProjectCopyError("/source_8b85d3794c707b111c0524f0", '[avg-visual-raw-reuse] 本次编译来源不准确')
  const author=(value:unknown,key:string)=>{
    const a=avgRecord(value,['artifactKey','version','contentHash','authorReceiptHash'],new SfForwardedCopy("/source_af1f8aa8653d31ef78d3ffb6",'local visual author'))
    if(a.artifactKey!==key)throw new SfProjectCopyError("/source_340e960d6d0eca010a9cf171", '[avg-visual-raw-reuse] 本次评审或选择不准确')
    return {artifactKey:key,version:avgNumber(a.version,new SfForwardedCopy("/source_707c36c278234ffb5e784079",'local authorVersion'),1,1e9),contentHash:avgHash(a.contentHash,new SfForwardedCopy("/source_6c70dda721391cbbe2e88385",'local authorHash')),authorReceiptHash:avgHash(a.authorReceiptHash,new SfForwardedCopy("/source_f8ffd055bbe8bc20945965c0",'local authorReceipt'))}
  }
  return {schema:r.schema,version:3,productionKey,requirementKey,raw,original,
    compilation:{artifactKey:c.artifactKey,version:avgNumber(c.version,new SfForwardedCopy("/source_e037ce6a37a5524a597f5803",'local compilationVersion'),1,1e9),contentHash:avgHash(c.contentHash,new SfForwardedCopy("/source_89f199abe8ded67e60ca00f3",'local compilationHash'))},
    choice:author(r.choice,`avg.media.choice.${requirementKey}`),review:author(r.review,`avg.review.visual.${requirementKey}`)}
}

export function parseAvgGeneratedReferenceSourceV6(value:unknown):AvgGeneratedReferenceSourceV6 {
  const s=parseOriginalImageSourceFields(value,6),raw=parseAvgVisualRawProducerProofV5(s.rawValue,s.requirementKey)
  const processing=parseAvgLocalProcessingProducerProofV1((value as {processing?:unknown}).processing,s.requirementKey,raw)
  return {schema:s.schema,version:6,productionKey:s.productionKey,requirementKey:s.requirementKey,raw,processing,
    compilation:s.compilation,choice:s.choice,review:s.review}
}

export function parseAvgGeneratedReferenceSourceV7(value:unknown):AvgGeneratedReferenceSourceV7{
  const r=avgRecord(value,['schema','version','productionKey','requirementKey','raw','original','compilation','choice','review'],new SfForwardedCopy("/source_34b0af1a8bf04d1d3f32f8be",'V5 reused visual source'))
  if(r.schema!=='storyforge.avg.generated-reference-source'||r.version!==7)throw new SfProjectCopyError("/source_3773712a1d1f46b5e85a8492", '[avg-visual-raw-reuse] V5 原图沿用消费来源版本无效')
  const requirementKey=avgKey(r.requirementKey,new SfForwardedCopy("/source_225fdfdb4130b9b2f46bb9ad",'V5 reused requirementKey')),productionKey=avgKey(r.productionKey,new SfForwardedCopy("/source_4aa637b18ff1c6b9db80fb58",'V5 reused productionKey'))
  const original=parseAvgVisualRawReuseSourceV5(r.original),raw=parseAvgImageRevalidationProducerProofV1(r.raw,requirementKey)
  if(original.productionKey!==productionKey||original.requirementKey!==requirementKey||original.raw.contentHash!==raw.contentHash
    ||original.raw.buildNumber>=raw.buildNumber)throw new SfProjectCopyError("/source_3cf120c4453e1aa9d9bd8e4e", '[avg-visual-raw-reuse] V5 原始图片与本版零调用来源不闭合')
  const c=avgRecord(r.compilation,['artifactKey','version','contentHash'],new SfForwardedCopy("/source_6478916b8b18773418ecddce",'V5 reused compilation'))
  if(c.artifactKey!=='avg.media.compiled-visual-requirements')throw new SfProjectCopyError("/source_a821b0d867fdd60af43c8139", '[avg-visual-raw-reuse] V5 当前编译来源不准确')
  const author=(value:unknown,key:string)=>{
    const a=avgRecord(value,['artifactKey','version','contentHash','authorReceiptHash'],new SfForwardedCopy("/source_4e2792edcba229cef77f4339",'V5 reused author witness'))
    if(a.artifactKey!==key)throw new SfProjectCopyError("/source_005a88a71e8fdc2c587895c8", '[avg-visual-raw-reuse] V5 评审或采用来源不准确')
    return {artifactKey:key,version:avgNumber(a.version,new SfForwardedCopy("/source_cbc25eb410966b784be8d712",'V5 reused author version'),1,1e9),contentHash:avgHash(a.contentHash,new SfForwardedCopy("/source_98b44f496ed33b3520ed10cf",'V5 reused author hash')),authorReceiptHash:avgHash(a.authorReceiptHash,new SfForwardedCopy("/source_4a5ff2680111260cea241993",'V5 reused author receipt'))}
  }
  return {schema:r.schema,version:7,productionKey,requirementKey,raw,original,
    compilation:{artifactKey:c.artifactKey,version:avgNumber(c.version,new SfForwardedCopy("/source_1d18d6ac92073b9c6df6dbd5",'V5 reused compilation version'),1,1e9),contentHash:avgHash(c.contentHash,new SfForwardedCopy("/source_746092d13284a81507d2af9c",'V5 reused compilation hash'))},
    choice:author(r.choice,`avg.media.choice.${requirementKey}`),review:author(r.review,`avg.review.visual.${requirementKey}`)}
}

export function parseAvgGeneratedReferenceSourceV8(value:unknown):AvgGeneratedReferenceSourceV8{
  const r=avgRecord(value,['schema','version','productionKey','requirementKey','raw','original','compilation','choice','review','processing'],new SfForwardedCopy("/source_4baaa00bcb8cbf691333edb0",'V5 reused processed visual source'))
  if(r.schema!=='storyforge.avg.generated-reference-source'||r.version!==8)throw new SfProjectCopyError("/source_1ae385fa6a1399a56fbd1327", '[avg-visual-raw-reuse] V5 加工沿用消费来源版本无效')
  const {processing:_processing,...baseValue}=r
  const base=parseAvgGeneratedReferenceSourceV7({...baseValue,version:7})
  const processing=parseAvgLocalProcessingProducerProofV1(r.processing,base.requirementKey,base.raw)
  return {...base,version:8,processing}
}

export function parseAvgGeneratedImageSource(value:unknown):AvgGeneratedImageSource {
  if(value&&typeof value==='object'&&'version'in value&&value.version===9)return parseAvgGeneratedReferenceSourceV9(value)
  if(value&&typeof value==='object'&&'version'in value&&value.version===8)return parseAvgGeneratedReferenceSourceV8(value)
  if(value&&typeof value==='object'&&'version'in value&&value.version===7)return parseAvgGeneratedReferenceSourceV7(value)
  if(value&&typeof value==='object'&&'version'in value&&value.version===6)return parseAvgGeneratedReferenceSourceV6(value)
  if(value&&typeof value==='object'&&'version'in value&&value.version===5)return parseAvgGeneratedReferenceSourceV5(value)
  if(value&&typeof value==='object'&&'version'in value&&value.version===4)return parseAvgGeneratedReferenceSourceV4(value)
  if(value&&typeof value==='object'&&'version'in value&&value.version===3)return parseAvgGeneratedReferenceSourceV3(value)
  return value&&typeof value==='object'&&'version'in value&&value.version===2
    ?parseAvgGeneratedReferenceSourceV2(value):parseAvgGeneratedReferenceSourceV1(value)
}
