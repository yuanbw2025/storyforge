import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { readAvgHistoricalRawImageV4 } from './visual-image-history'
import { avgHash, avgKey, avgProtocolBody, avgRecord, avgList, avgUnique } from './protocol-validation'
import { parseAvgVisualArtifactRefV4, type AvgVisualArtifactRefV4 } from './visual-planning-reuse-contract'
import { parseAvgVisualRawProducerProofV4,parseAvgVisualRawProducerProofV5, type AvgGeneratedReferenceSourceV2, type AvgGeneratedReferenceSourceV5 } from './media-generated-reference-contract'
import { parseAvgVisualProductionRequirementV1 } from './media-production-contract'
import { parseAvgVisualProductionRequirementV2 } from './media-production-contract-v2'
import { hashProductProductionValueV2 } from '../product-production/hash'

/** Original unselected pixels, without an old author choice or host-local
 * locator. This descriptor grants neither current adoption nor outbound use. */
export interface AvgVisualRawReuseSourceV4 {
  schema:'storyforge.avg.visual-raw-reuse-source'; version:1
  productionKey:string; requirementKey:string
  raw:AvgGeneratedReferenceSourceV2['raw']
  compilation:AvgVisualArtifactRefV4
  sourceWorldContentHash:string
  requirementHash:string; semanticRequirementHash:string
}

/** V5 keeps the original raw2 producer and compilation proof. It is a source
 * selection only; a later Build must produce its own zero-call reuse receipt,
 * review and author choice. */
export interface AvgVisualRawReuseSourceV5 {
  schema:'storyforge.avg.visual-raw-reuse-source'; version:2
  productionKey:string; requirementKey:string
  raw:AvgGeneratedReferenceSourceV5['raw']
  compilation:AvgVisualArtifactRefV4
  sourceWorldContentHash:string
  requirementHash:string; semanticRequirementHash:string
}

export function parseAvgVisualRawReuseSourceV4(value:unknown):AvgVisualRawReuseSourceV4 {
  const r=avgRecord(avgProtocolBody(value),['schema','version','productionKey','requirementKey','raw','compilation',
    'sourceWorldContentHash','requirementHash','semanticRequirementHash'],new SfForwardedCopy("/source_596b8f2cd7f8b2b71fff6359",'visual raw reuse source'))
  if(r.schema!=='storyforge.avg.visual-raw-reuse-source'||r.version!==1)throw new SfProjectCopyError("/source_2a91ee6235c7662f07e01307", '[avg-visual-raw-reuse] 原图来源版本无效')
  const requirementKey=avgKey(r.requirementKey,new SfForwardedCopy("/source_ade616bcd30449526b3d5adb",'raw reuse requirementKey')),compilation=parseAvgVisualArtifactRefV4(r.compilation)
  if(compilation.artifactKey!=='avg.media.compiled-visual-requirements')throw new SfProjectCopyError("/source_eb9b156c5d06855e7d90bdf4", '[avg-visual-raw-reuse] 原图必须绑定原始需求编译')
  return {schema:r.schema,version:1,productionKey:avgKey(r.productionKey,new SfForwardedCopy("/source_e14faad8f063faf10174a732",'raw reuse productionKey')),requirementKey,
    raw:parseAvgVisualRawProducerProofV4(r.raw,requirementKey),compilation,
    sourceWorldContentHash:avgHash(r.sourceWorldContentHash,new SfForwardedCopy("/source_efe1d1c70f0e72e588903505",'raw reuse world hash')),
    requirementHash:avgHash(r.requirementHash,new SfForwardedCopy("/source_da637341c867d444a167f667",'raw reuse requirement hash')),semanticRequirementHash:avgHash(r.semanticRequirementHash,new SfForwardedCopy("/source_7753ab5be799fa27e3fb1673",'raw reuse semantic hash'))}
}

export function parseAvgVisualRawReuseSourceV5(value:unknown):AvgVisualRawReuseSourceV5 {
  const r=avgRecord(avgProtocolBody(value),['schema','version','productionKey','requirementKey','raw','compilation',
    'sourceWorldContentHash','requirementHash','semanticRequirementHash'],new SfForwardedCopy("/source_9f23bb82fe07b0771b6736d8",'V5 visual raw reuse source'))
  if(r.schema!=='storyforge.avg.visual-raw-reuse-source'||r.version!==2)throw new SfProjectCopyError("/source_69ca8922a5384d1cfece3608", '[avg-visual-raw-reuse] V5 原图来源版本无效')
  const requirementKey=avgKey(r.requirementKey,new SfForwardedCopy("/source_4adfec1095e744c787994029",'V5 raw reuse requirementKey')),compilation=parseAvgVisualArtifactRefV4(r.compilation)
  if(compilation.artifactKey!=='avg.media.compiled-visual-requirements')throw new SfProjectCopyError("/source_73bbe60599609d46fdfb8395", '[avg-visual-raw-reuse] V5 原图必须绑定原始需求编译')
  return {schema:r.schema,version:2,productionKey:avgKey(r.productionKey,new SfForwardedCopy("/source_a4aad479d88a40bec4254cf3",'V5 raw reuse productionKey')),requirementKey,
    raw:parseAvgVisualRawProducerProofV5(r.raw,requirementKey),compilation,
    sourceWorldContentHash:avgHash(r.sourceWorldContentHash,new SfForwardedCopy("/source_51a7dfbf252e5791e434a8df",'V5 raw reuse world hash')),
    requirementHash:avgHash(r.requirementHash,new SfForwardedCopy("/source_c7c2634970d7c607ebf0e00c",'V5 raw reuse requirement hash')),semanticRequirementHash:avgHash(r.semanticRequirementHash,new SfForwardedCopy("/source_a24b4e7bd277a5a83a42e964",'V5 raw reuse semantic hash'))}
}

/** Only the top-level logical requirement revision may differ. The positive
 * requirement codec retains every prompt, family revision, consumer, pixel
 * requirement and reference permission; future fields cannot be erased. */
export async function avgVisualRawRequirementHashesV4(value:unknown) {
  const requirement=parseAvgVisualProductionRequirementV1(value)
  const {revision:_revision,...semantic}=requirement
  return {requirement,requirementHash:await hashProductProductionValueV2(requirement),
    semanticRequirementHash:await hashProductProductionValueV2(semantic)}
}

export async function avgVisualRawRequirementHashesV5(value:unknown) {
  const requirement=parseAvgVisualProductionRequirementV2(value)
  const {revision:_revision,...semantic}=requirement
  return {requirement,requirementHash:await hashProductProductionValueV2(requirement),
    semanticRequirementHash:await hashProductProductionValueV2(semantic)}
}

/** Portable metadata construction only, called after the existing historical
 * proof reader. Consumers must prove these records again before use. */
export async function avgVisualRawReuseDescriptorV4(history:Awaited<ReturnType<typeof readAvgHistoricalRawImageV4>>):Promise<AvgVisualRawReuseSourceV4> {
  const hashes=await avgVisualRawRequirementHashesV4(history.payload.requirement)
  return parseAvgVisualRawReuseSourceV4({schema:'storyforge.avg.visual-raw-reuse-source',version:1,
    productionKey:history.production.productionKey,requirementKey:hashes.requirement.requirementKey,
    raw:history.provenance,compilation:history.definition.compilation,sourceWorldContentHash:history.brief.source.worldContentHash,
    requirementHash:hashes.requirementHash,semanticRequirementHash:hashes.semanticRequirementHash})
}

/** Constructed only after V5's original compiler, raw2 request, producer and
 * Blob have been re-proved. The portable value contains no local locator. */
export async function avgVisualRawReuseDescriptorV5(history:{production:{productionKey:string};payload:{requirement:unknown};provenance:AvgGeneratedReferenceSourceV5['raw'];
  definition:{compilation:AvgVisualArtifactRefV4};brief:{source:{worldContentHash:string}}}):Promise<AvgVisualRawReuseSourceV5>{
  const hashes=await avgVisualRawRequirementHashesV5(history.payload.requirement)
  return parseAvgVisualRawReuseSourceV5({schema:'storyforge.avg.visual-raw-reuse-source',version:2,
    productionKey:history.production.productionKey,requirementKey:hashes.requirement.requirementKey,raw:history.provenance,
    compilation:history.definition.compilation,sourceWorldContentHash:history.brief.source.worldContentHash,
    requirementHash:hashes.requirementHash,semanticRequirementHash:hashes.semanticRequirementHash})
}

export function parseAvgVisualRawReuseSourcesV4(value:unknown,requirementKeys:readonly string[]){
  const sources=avgUnique(avgList(value,new SfForwardedCopy2("/source_81cf603b5ab1d1b6d74b2a10",'raw reuse'),parseAvgVisualRawReuseSourceV4,8),s=>s.requirementKey,new SfForwardedCopy("/source_b03f3847f98571a02a3cb53c",'raw reuse requirement'))
  if(!sources.length||sources.some(s=>!requirementKeys.includes(s.requirementKey)))throw new SfProjectCopyError("/source_b61a91a9a8a9b77a02ea8a87", '[avg-visual-raw-reuse] 原图沿用为空或超出准确批次')
  return sources
}

export function parseAvgVisualRawReuseSourcesV5(value:unknown,requirementKeys:readonly string[]){
  const sources=avgUnique(avgList(value,new SfForwardedCopy2("/source_283a089363a4ca69fd12cbbb",'V5 raw reuse'),parseAvgVisualRawReuseSourceV5,8),s=>s.requirementKey,new SfForwardedCopy("/source_4f276ebca973794e3a428d6a",'V5 raw reuse requirement'))
  if(!sources.length||sources.some(s=>!requirementKeys.includes(s.requirementKey)))throw new SfProjectCopyError("/source_f34dcdd6828770cd7636af0f", '[avg-visual-raw-reuse] V5 原图沿用为空或超出准确批次')
  return sources
}
