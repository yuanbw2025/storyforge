import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { avgImageRequestRequirementV1, avgRecordedImageInstructionsV1, type AvgImageInstructionsV1 } from './media-instructions'
import type { AvgVisualProductionBatchV2, AvgVisualProductionRequirementV2 } from './media-production-contract-v2'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2, ProductProductionBriefV3, ProductBuildArtifactRecordV1, ProviderCapabilityRequirementV1 } from '../types'
import type { ProductMediaRequestV1, ProductMediaCandidateV1 } from '../product-production/media-adapters'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { assertAvgImageRequestV1, freezeAvgImageRequestV1, type AvgImageRequestV1 } from './media-reference-contract'
import { avgRawMediaArtifactKeyV1, parseAvgVisualProductionRequirementV1, type AvgVisualProductionRequirementV1, type AvgVisualProductionBatchV1 } from './media-production-contract'
import { parseAvgExecutableStageV1 } from './stage-contract'
import { avgHash, avgKey, avgNumber, avgProtocolBody, avgRecord } from './protocol-validation'
import { assertAvgImageProductionDefinitionV3 } from './media-production-definition'
import { AVG_IMAGE_CAPABILITY_REQUIREMENT_KEY_V1 } from './assembly-plan'
import { avgImageReferenceCapabilityV2,type AvgImageAdapterIdV4 } from './media-reference-contract'

export interface AvgRawImagePayloadV1 {
  schema: 'storyforge.avg.raw-image'
  version: 1
  batchKey: string
  batchRevision: number
  sourceInputHash: string
  requirement: AvgVisualProductionRequirementV1
  request: AvgImageRequestV1
  provider: ProductMediaCandidateV1['providerReceipt']
  rights: ProductMediaCandidateV1['rights']
  capabilityBindingHash: string
}

export function avgVisualRequestTextV1(r: Pick<AvgVisualProductionRequirementV1,'prompt'|'invariants'|'negativePrompt'|'forbiddenDepictions'>, locale?: LangCode) {
  return { prompt: [r.prompt, ...r.invariants.map(text => formatProjectCopyText(locale, '/source_34d30db42c201e629a843c98', `必须保持：${text}`, {p0:text}))].join('\n'),
    negativePrompt: [r.negativePrompt, ...r.forbiddenDepictions].filter(Boolean).join('\n') }
}

export async function prepareAvgRawImageRequestV1(input: { brief: ProductProductionBriefV3; requirementKey: string; idempotencyKey: string }) {
  const { assembly, capability } = await assertAvgImageProductionDefinitionV3(input.brief)
  return prepareAvgRawImageRequestFromBatchV1({ batch: assembly.mediaBatch, capability,
    instructions: input.brief.instructionLocale ? { locale: input.brief.instructionLocale } : undefined,
    qualityProfile: input.brief.qualityProfile, requirementKey: input.requirementKey, idempotencyKey: input.idempotencyKey })
}

/** Shared pure request construction. Version-specific readers prove the real
 * authorized definition; this helper grants no Build, adoption or dispatch. */
export async function prepareAvgRawImageRequestFromBatchV1(input: {
  batch: AvgVisualProductionBatchV1; capability: ProviderCapabilityRequirementV1
  qualityProfile: ProductProductionBriefV3['qualityProfile']; requirementKey: string; idempotencyKey: string
  adapterId?:AvgImageAdapterIdV4
  instructions?: AvgImageInstructionsV1
}) {
  const fields=await prepareAvgRawImageRequestFieldsV1(input)
  return freezeAvgImageRequestV1({request:fields.request,resolutionTier:fields.resolutionTier,references:fields.requirement.references})
}

/** Pure shared request fields. The enclosing reference/request version is never rewritten. */
export async function prepareAvgRawImageRequestFieldsV1<R extends AvgVisualProductionRequirementV1 | AvgVisualProductionRequirementV2>(input:{
  batch:Pick<AvgVisualProductionBatchV1,'batchKey'|'revision'|'sourceInputHash'>&{
    requirements:R[];characterFamily?:AvgVisualProductionBatchV1['characterFamily'] | AvgVisualProductionBatchV2['characterFamily']
  };capability:ProviderCapabilityRequirementV1
  instructions?: AvgImageInstructionsV1
  qualityProfile:ProductProductionBriefV3['qualityProfile'];requirementKey:string;idempotencyKey:string;adapterId?:AvgImageAdapterIdV4
}){
  const { batch, capability } = input, r = batch.requirements.find(r => r.requirementKey === input.requirementKey)
  if (!r) throw new SfProjectCopyError("/source_16bad359693fed91ec81168b", '[avg-media] 请求不在冻结图片批次中')
  const locale = input.instructions?.locale
  const projected = await avgImageRequestRequirementV1(r, batch.characterFamily?.proposal.plan, input.instructions)
  const request: ProductMediaRequestV1 = { schema: 'storyforge.product-media-request', version: 1,
    requestId: `avg.media.${input.idempotencyKey.slice(0, 64)}`, adapterId: input.adapterId??'agnes.image-2.1-flash.v1', mediaClass: 'image', mediaKind: r.mediaKind,
    requirementKey: AVG_IMAGE_CAPABILITY_REQUIREMENT_KEY_V1, artifactKey: avgRawMediaArtifactKeyV1(r.requirementKey),
    ...avgVisualRequestTextV1(projected, locale), ...(locale ? { instructionLocale: locale } : {}), count: 1, width: r.width, height: r.height, durationMs: null,
    inputHash: await hashProductProductionValueV2({ idempotencyKey: input.idempotencyKey, batchKey: batch.batchKey,
      batchRevision: batch.revision, sourceInputHash: batch.sourceInputHash, requirement: r }),
    qualityProfile: input.qualityProfile, environment: import.meta.env.MODE === 'test' ? 'test' : import.meta.env.PROD ? 'production' : 'development',
    allowedDataClasses: [...capability.allowedDataClasses], rightsPolicyVersion: capability.rightsPolicyVersion }
  return {request,requirement:projected,resolutionTier:r.resolutionTier}
}

/** Only portable metadata lives in payload. The exact original bytes are owned
 * by the Blob row; raw HTTP evidence is retained by the Run raw-response store. */
export async function parseAvgRawImagePayloadV1(value: unknown): Promise<AvgRawImagePayloadV1> {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'batchKey', 'batchRevision', 'sourceInputHash',
    'requirement', 'request', 'provider', 'rights', 'capabilityBindingHash'], new SfForwardedCopy("/source_6b34af6b85f08eca9f1e3c61",'raw image'))
  if (r.schema !== 'storyforge.avg.raw-image' || r.version !== 1) throw new SfProjectCopyError("/source_ab7b972aef2dd8aa034e5ada", '[avg-media] 原始图片版本无效')
  const requirement = parseAvgVisualProductionRequirementV1(r.requirement), request = await assertAvgImageRequestV1(r.request as AvgImageRequestV1)
  const {provider,rights}=parseAvgRawImageProviderRightsV1({provider:r.provider,rights:r.rights},request.request)
  return { schema: r.schema, version: 1, batchKey: avgKey(r.batchKey, 'batchKey'), batchRevision: avgNumber(r.batchRevision, 'batchRevision', 1, 1_000_000),
    sourceInputHash: avgHash(r.sourceInputHash, 'sourceInputHash'), requirement, request,provider,rights,
    capabilityBindingHash: avgHash(r.capabilityBindingHash, 'capabilityBindingHash') }
}

/** Shared physical receipt grammar, independent of the reference version. */
export function parseAvgRawImageProviderRightsV1(r:{provider:unknown;rights:unknown},request:ProductMediaRequestV1){
  const provider = avgRecord(r.provider, ['providerRequestId', 'executionLocation', 'usage', 'costUsd'], new SfForwardedCopy("/source_e525aaf41f3bbb310f0e437a",'provider receipt'))
  const rights = avgRecord(r.rights, ['origin', 'adapterId', 'rightsPolicyVersion', 'commercialUse', 'requiresProviderTermsReview'], new SfForwardedCopy("/source_7bd90168fb0c862c22e53bba",'image rights'))
  if (provider.providerRequestId !== null && typeof provider.providerRequestId !== 'string'
    || provider.executionLocation !== 'browser-direct' || provider.costUsd !== null && (typeof provider.costUsd !== 'number' || !Number.isFinite(provider.costUsd) || provider.costUsd < 0)
    || rights.origin !== 'generated' || rights.adapterId !== request.adapterId || rights.rightsPolicyVersion !== request.rightsPolicyVersion
    || typeof rights.commercialUse !== 'boolean' || rights.requiresProviderTermsReview !== true) throw new SfProjectCopyError("/source_2698c86e7ccd78d7cc87d60f", '[avg-media] 原图缺少准确的 provider/权利回执')
  return {provider:provider as unknown as AvgRawImagePayloadV1['provider'],rights:rights as unknown as AvgRawImagePayloadV1['rights']}
}

export async function assertAvgRawImageArtifactV1(brief: ProductProductionBriefV3, row: Pick<ProductBuildArtifactRecordV1,
  'artifactKey' | 'kind' | 'mediaKind' | 'payloadJson' | 'metadataJson' | 'rightsJson' | 'contentHash' | 'mimeType' | 'byteSize'>): Promise<{ payload: AvgRawImagePayloadV1; asset: FrozenRuntimeMediaAssetV2 }> {
  const { assembly, capability } = await assertAvgImageProductionDefinitionV3(brief)
  return assertAvgRawImageArtifactFromDefinitionV1({ mediaBatch: assembly.mediaBatch, imageBinding: assembly.imageBinding,
    instructions: brief.instructionLocale ? { locale: brief.instructionLocale } : undefined,
    capability, qualityProfile: brief.qualityProfile }, row)
}

/** Same raw-request/asset checks for a proven definition. The V4 caller must
 * first read the actual adopted compiler artifact under its original Brief. */
export async function assertAvgRawImageArtifactFromDefinitionV1(definition: {
  instructions?: AvgImageInstructionsV1
  mediaBatch: AvgVisualProductionBatchV1; imageBinding: { bindingHash: string;adapterId?:AvgImageAdapterIdV4 }
  capability: ProviderCapabilityRequirementV1; qualityProfile: ProductProductionBriefV3['qualityProfile']
}, row: Parameters<typeof assertAvgRawImageArtifactV1>[1]): Promise<{ payload: AvgRawImagePayloadV1; asset: FrozenRuntimeMediaAssetV2 }> {
  const { capability } = definition
  const payload = await parseAvgRawImagePayloadV1(row.payloadJson), batch = definition.mediaBatch
  const r = batch.requirements.find(r => row.artifactKey === avgRawMediaArtifactKeyV1(r.requirementKey))
  const request = payload.request.request
  const source = avgRecordedImageInstructionsV1(request.instructionLocale, definition.instructions)
  const projected = r && await avgImageRequestRequirementV1(r, batch.characterFamily?.proposal.plan, source)
  const text = projected && avgVisualRequestTextV1(projected, source?.locale)
  const adapterId=definition.imageBinding.adapterId??'agnes.image-2.1-flash.v1'
  if (capability.capabilityHash !== await hashProductProductionValueV2(avgImageReferenceCapabilityV2(adapterId))
    ||request.adapterId!==adapterId) throw new SfProjectCopyError("/source_4f3216e9fb8e60bee1c1ae71", '[avg-media] 原图能力快照与准确冻结的图片模型协议不一致')
  const same = (a: unknown, b: unknown) => canonicalProductProductionJsonV2(a) === canonicalProductProductionJsonV2(b)
  if (!r || !same(payload.requirement, r) || payload.batchKey !== batch.batchKey || payload.batchRevision !== batch.revision || payload.sourceInputHash !== batch.sourceInputHash
    || payload.capabilityBindingHash !== definition.imageBinding.bindingHash
    || row.kind !== 'image' || row.mediaKind !== r.mediaKind || request.artifactKey !== row.artifactKey || request.requirementKey !== capability.requirementKey
    || request.mediaKind !== r.mediaKind || request.prompt !== text!.prompt || request.negativePrompt !== text!.negativePrompt
    || request.width !== r.width || request.height !== r.height || request.qualityProfile !== definition.qualityProfile
    || request.rightsPolicyVersion !== capability.rightsPolicyVersion || !same([...request.allowedDataClasses].sort(), [...capability.allowedDataClasses].sort())
    || payload.request.resolutionTier !== r.resolutionTier || !same(payload.request.references, projected!.references)) throw new SfProjectCopyError("/source_f0d542f0ddeaa3c4fb062539", '[avg-media] 原图与准确冻结需求不一致')
  return {payload,asset:assertAvgRawImageAssetMetadataV1({requirement:r,request,rights:payload.rights,capability},row)}
}

/** Pixel/header and stage metadata checks do not reinterpret semantic versions. */
export function assertAvgRawImageAssetMetadataV1(input:{requirement:Omit<AvgVisualProductionRequirementV1,'references'>;
  request:ProductMediaRequestV1;rights:ProductMediaCandidateV1['rights'];capability:ProviderCapabilityRequirementV1},row:Parameters<typeof assertAvgRawImageArtifactV1>[1]){
  const {requirement:r,request,rights,capability}=input
  const asset = parseAvgExecutableStageV1({ version: 1, cues: [], assets: [JSON.parse(row.metadataJson)] }).assets[0]!
  if (asset.assetKey !== r.assetKey || asset.version !== 1 || asset.kind !== r.mediaKind || asset.name !== r.name || asset.altText !== r.altText
    || asset.contentHash !== row.contentHash || asset.mimeType !== row.mimeType || asset.byteSize !== row.byteSize || asset.source !== request.adapterId
    || asset.license !== `rights-policy:${capability.rightsPolicyVersion}` || asset.characterTag !== (r.mediaKind.startsWith('character-') ? r.family.subjectKey : '')
    || asset.sceneTag !== (r.consumer.sceneKey ?? '') || asset.durationMs !== null || !asset.width || !asset.height
    || canonicalProductProductionJsonV2(JSON.parse(row.rightsJson))!==canonicalProductProductionJsonV2(rights)) throw new SfProjectCopyError("/source_4a1cd2eaea2071791c60876b", '[avg-media] 原图元数据或权利与真实候选不一致')
  return asset
}
