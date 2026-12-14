import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AvgVisualProductionRequirementV1 } from './media-production-contract'
import type { AvgMediaReferenceV1 } from './media-reference-contract'
import { AVG_IMAGE_REFERENCE_CAPABILITY_V1 } from './media-reference-contract'
import { parseAvgGeneratedReferenceSourceV1 } from './media-generated-reference-contract'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { avgBoolean, avgEnum, avgHash, avgKey, avgList, avgNumber, avgProtocolBody, avgRecord, avgText, avgUnique } from './protocol-validation'

export type AvgCharacterFamilyBaselineV1 = Pick<AvgMediaReferenceV1,'assetKey'|'assetVersion'|'contentHash'|'mimeType'|'byteSize'|'license'|'generatedSource'>
export interface AvgCharacterFamilyPlanV1 {
  schema:'storyforge.avg.character-family-plan';version:1
  familyKey:string;revision:number;subjectKey:string;name:string
  baseline:AvgCharacterFamilyBaselineV1
  stylePrompt:string;identityInvariants:string[];negativePrompt:string;forbiddenDepictions:string[]
  allowedChange:string;width:number;height:number;resolutionTier:'1K'|'2K';alpha:'required'|'not-required'
  variants:Array<{variantKey:string;name:string;mediaKind:'character-pose'|'character-expression';changeDescription:string;sceneKey:string;lineKey:string}>
}
export interface AvgCharacterFamilyProposalV1 {
  schema:'storyforge.avg.character-family-proposal';version:1;plan:AvgCharacterFamilyPlanV1;sourceInputHash:string;sourceDraftHash:string;proposalHash:string
}
export interface AvgCharacterFamilyBatchV1 {
  proposal:AvgCharacterFamilyProposalV1
  approval:{proposalHash:string;providerInputAllowed:true;derivativeUseAllowed:true;declaration:string}
}

function texts(value:unknown,label:string){return avgList(value,label,(v,p)=>avgText(v,p,1000),24)}
function parseAvgCharacterFamilyBaselineV1(value:unknown):AvgCharacterFamilyBaselineV1 {
  const hasGenerated=!!value&&Object.prototype.hasOwnProperty.call(value,'generatedSource')
  const b=avgRecord(value,['assetKey','assetVersion','contentHash','mimeType','byteSize','license',...(hasGenerated?['generatedSource']:[])],new SfForwardedCopy("/source_f8033cfbe2e811d2d89cf2c8",'family baseline'))
  const generatedSource=hasGenerated?parseAvgGeneratedReferenceSourceV1(b.generatedSource):null
  const baseline:AvgCharacterFamilyBaselineV1={assetKey:avgKey(b.assetKey,'baseline.assetKey'),assetVersion:avgNumber(b.assetVersion,'baseline.assetVersion',1,1e6),
    contentHash:avgHash(b.contentHash,'baseline.contentHash'),mimeType:avgEnum(b.mimeType,AVG_IMAGE_REFERENCE_CAPABILITY_V1.mimeTypes,'baseline.mimeType'),
    byteSize:avgNumber(b.byteSize,'baseline.byteSize',24,AVG_IMAGE_REFERENCE_CAPABILITY_V1.maximumReferenceBytes),license:avgText(b.license,'baseline.license',2000),
    ...(generatedSource?{generatedSource}:{})}
  if(generatedSource&&generatedSource.raw.contentHash!==baseline.contentHash)throw new SfProjectCopyError("/source_0d4fee573b40bba0ac04810b", '[avg-family] 基准图必须是准确的生成原图字节')
  return baseline
}

export function parseAvgCharacterFamilyPlanV1(value:unknown):AvgCharacterFamilyPlanV1 {
  return parseAvgCharacterFamilyPlanWithBaseline(value,1,parseAvgCharacterFamilyBaselineV1)
}

/** Scalar family/variant structure shared without changing baseline rights or source codecs. */
export function parseAvgCharacterFamilyPlanWithBaseline<V extends 1|2,B>(value:unknown,expectedVersion:V,parseBaseline:(value:unknown)=>B) {
  const r=avgRecord(avgProtocolBody(value),['schema','version','familyKey','revision','subjectKey','name','baseline','stylePrompt','identityInvariants',
    'negativePrompt','forbiddenDepictions','allowedChange','width','height','resolutionTier','alpha','variants'],new SfForwardedCopy("/source_6707b71dfd07dbac8b8a0f10",'character family plan'))
  if(r.schema!=='storyforge.avg.character-family-plan'||r.version!==expectedVersion)throw new SfProjectCopyError("/source_64212c755a8f867438589c29", '[avg-family] 人物家族方案版本无效')
  const baseline=parseBaseline(r.baseline)
  const familyKey=avgKey(r.familyKey,'familyKey'),revision=avgNumber(r.revision,'family.revision',1,1e6)
  const variants=avgUnique(avgList(r.variants,'variants',value=>{
    const v=avgRecord(value,['variantKey','name','mediaKind','changeDescription','sceneKey','lineKey'],new SfForwardedCopy("/source_0e823c1ff8cc2207157a63fd",'family variant')),variantKey=avgKey(v.variantKey,'variantKey')
    if(`cf.${familyKey}.r${revision}.${variantKey}`.length>80)throw new SfProjectCopyError("/source_b2a77a757ce324fbf90d14a3", '[avg-family] 家族或变体编号过长')
    return {variantKey,name:avgText(v.name,'variant.name',80),mediaKind:avgEnum(v.mediaKind,['character-pose','character-expression'] as const,'variant.mediaKind'),
      changeDescription:avgText(v.changeDescription,'variant.changeDescription',1500),sceneKey:avgKey(v.sceneKey,'variant.sceneKey'),lineKey:avgKey(v.lineKey,'variant.lineKey')}
  },8),v=>v.variantKey,new SfForwardedCopy("/source_97eedf6407b9c9ed6d9e4454",'family variants'))
  if(!variants.length)throw new SfProjectCopyError("/source_76842e0db4554f242471fca0", '[avg-family] 本批至少需要一个明确变体')
  avgUnique(variants,v=>`${v.sceneKey}\u0000${v.lineKey}`,new SfForwardedCopy("/source_9cf9e1228d6d0c47db3549de",'family consumer positions'))
  const identityInvariants=texts(r.identityInvariants,'identityInvariants')
  if(!identityInvariants.length)throw new SfProjectCopyError("/source_19f9fa109153a4b456790d56", '[avg-family] 请明确此家族必须保持的身份与造型约束')
  return {schema:'storyforge.avg.character-family-plan' as const,version:expectedVersion,familyKey,revision,subjectKey:avgKey(r.subjectKey,'subjectKey'),name:avgText(r.name,'family.name',100),baseline,
    stylePrompt:avgText(r.stylePrompt,'stylePrompt',7000),identityInvariants,negativePrompt:avgText(r.negativePrompt,'negativePrompt',3000,true),
    forbiddenDepictions:texts(r.forbiddenDepictions,'forbiddenDepictions'),allowedChange:avgText(r.allowedChange,'allowedChange',300),
    width:avgNumber(r.width,'width',320,8192),height:avgNumber(r.height,'height',320,8192),resolutionTier:avgEnum(r.resolutionTier,['1K','2K'] as const,'resolutionTier'),
    alpha:avgEnum(r.alpha,['required','not-required'] as const,'alpha'),variants}
}
export function parseAvgCharacterFamilyProposalV1(value:unknown):AvgCharacterFamilyProposalV1 {
  return parseAvgCharacterFamilyProposalWithPlan(value,1,parseAvgCharacterFamilyPlanV1)
}
export function parseAvgCharacterFamilyProposalWithPlan<V extends 1|2,P>(value:unknown,expectedVersion:V,parsePlan:(value:unknown)=>P) {
  const r=avgRecord(value,['schema','version','plan','sourceInputHash','sourceDraftHash','proposalHash'],new SfForwardedCopy("/source_9c1a3c3557ff681d525869f0",'character family proposal'))
  if(r.schema!=='storyforge.avg.character-family-proposal'||r.version!==expectedVersion)throw new SfProjectCopyError("/source_d9273ad529e8ec4ba4554536", '[avg-family] 家族提案版本无效')
  return {schema:'storyforge.avg.character-family-proposal' as const,version:expectedVersion,plan:parsePlan(r.plan),sourceInputHash:avgHash(r.sourceInputHash,'family.sourceInputHash'),sourceDraftHash:avgHash(r.sourceDraftHash,'family.sourceDraftHash'),proposalHash:avgHash(r.proposalHash,'family.proposalHash')}
}
export function parseAvgCharacterFamilyBatchV1(value:unknown):AvgCharacterFamilyBatchV1 {
  return parseAvgCharacterFamilyBatchWithProposal(value,parseAvgCharacterFamilyProposalV1)
}
export function parseAvgCharacterFamilyBatchWithProposal<P extends {proposalHash:string}>(value:unknown,parseProposal:(value:unknown)=>P) {
  const r=avgRecord(value,['proposal','approval'],new SfForwardedCopy("/source_4d37b40e4ab394934f463cf5",'character family batch')),proposal=parseProposal(r.proposal)
  const a=avgRecord(r.approval,['proposalHash','providerInputAllowed','derivativeUseAllowed','declaration'],new SfForwardedCopy("/source_5263b1944c625027fc9cda8f",'family approval'))
  if(a.proposalHash!==proposal.proposalHash||!avgBoolean(a.providerInputAllowed,'providerInputAllowed')||!avgBoolean(a.derivativeUseAllowed,'derivativeUseAllowed'))throw new SfProjectCopyError("/source_00a4938c32569ed01768d03f", '[avg-family] 请对准确家族提案确认本批全部外发与衍生授权')
  return {proposal,approval:{proposalHash:proposal.proposalHash,providerInputAllowed:true as const,derivativeUseAllowed:true as const,declaration:avgText(a.declaration,'family.approval.declaration',2000)}}
}
export async function hashAvgCharacterFamilyProposalV1(value:Omit<AvgCharacterFamilyProposalV1,'proposalHash'>){return hashProductProductionValueV2(value)}

/** Deterministic author-input composition only. The existing media Skill owns
 * every provider attempt; this creates no candidate image or adoption. */
export function composeAvgCharacterFamilyRequirementsV1(value:AvgCharacterFamilyPlanV1, locale?:LangCode):AvgVisualProductionRequirementV1[]{
  const plan=parseAvgCharacterFamilyPlanV1(value)
  return composeAvgCharacterFamilyRequirementsWithReferences(plan,v=>[{...plan.baseline,purpose:'identity',
    allowedChange:formatProjectCopyText(locale, '/source_6997a22fd0655d19497ca5a3',
      `${plan.allowedChange}\n本变体允许：${v.changeDescription}`, {p0:plan.allowedChange,p1:v.changeDescription}),dataClass:'avg-authorized-reference',
    providerInputAllowed:true,derivativeUseAllowed:true,crop:null,mask:null}], locale)
}

/** Pure composition of the same family targets; references keep their own codec. */
export function composeAvgCharacterFamilyRequirementsWithReferences<R>(plan:Omit<AvgCharacterFamilyPlanV1,'version'|'baseline'>,
  references:(variant:AvgCharacterFamilyPlanV1['variants'][number])=>R[], locale?:LangCode):Array<Omit<AvgVisualProductionRequirementV1,'references'>&{references:R[]}>{
  return plan.variants.map<Omit<AvgVisualProductionRequirementV1,'references'>&{references:R[]}>(v=>{
    const requirementKey=`cf.${plan.familyKey}.r${plan.revision}.${v.variantKey}`
    return {requirementKey,revision:1,assetKey:`avg.generated.${requirementKey}`,name:`${plan.name} · ${v.name}`,altText:`${plan.name}：${v.name}`,
      family:{subjectKey:plan.subjectKey,familyKey:plan.familyKey,variantKey:v.variantKey,revision:plan.revision},
      consumer:{consumerKey:requirementKey,domain:'stage',slot:'actor',subjectKey:plan.subjectKey,sceneKey:v.sceneKey,lineKey:null,required:true,fallback:'none'},
      triggerBeatKey:v.lineKey,itemVariantKey:null,mediaKind:v.mediaKind,
      prompt:formatProjectCopyText(locale, '/source_683f3ca01781a94980f2fe09',
        `${plan.stylePrompt}\n本变体：${v.changeDescription}\n同一家族保持画布、人物比例与站位锚点一致。`,
        {p0:plan.stylePrompt,p1:v.changeDescription}),negativePrompt:plan.negativePrompt,
      invariants:[...plan.identityInvariants],forbiddenDepictions:[...plan.forbiddenDepictions],width:plan.width,height:plan.height,
      resolutionTier:plan.resolutionTier,alpha:plan.alpha,references:references(v)}
  })
}
