import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { hashProductProductionValueV2 } from '../product-production/hash'
import type { ProductMediaRequestV1 } from '../product-production/media-adapters'
import { parseAvgGeneratedImageSource, type AvgGeneratedImageSource } from './media-generated-reference-contract'
import { freezeAvgImageRequestV1, parseAvgMediaReferencesV1, type AvgImageRequestV1, type AvgMediaReferenceV1 } from './media-reference-contract'
import { avgKey, avgList, avgNumber, avgRecord, avgText, avgUnique } from './protocol-validation'

/** Explicit later-request consent and content selection. Local stage adoption
 * never implies outbound permission. These instructions are not a guarantee
 * that a provider can isolate style, identity or any other visible content. */
export interface AvgMediaReferenceV2 extends Omit<AvgMediaReferenceV1, 'generatedSource'> {
  schema: 'storyforge.avg.media-reference'
  version: 2
  generatedSource?: AvgGeneratedImageSource
  contentPolicy: { permittedFeatures: string[]; excludedFeatures: string[] }
}
export interface AvgImageRequestV2 extends Omit<AvgImageRequestV1, 'version' | 'references'> {
  version: 2
  references: AvgMediaReferenceV2[]
  targetFamily: {subjectKey:string;familyKey:string;variantKey:string;revision:number}
}

/** Scalar input metadata only; never an alternate lookup for a generated source. */
export function avgReferenceMetadataV2(reference: AvgMediaReferenceV2): Omit<AvgMediaReferenceV1, 'generatedSource'> {
  const { schema: _schema, version: _version, contentPolicy: _policy, generatedSource: _source, ...metadata } = reference
  return metadata
}

export function parseAvgMediaReferencesV2(value: unknown): AvgMediaReferenceV2[] {
  const references = avgList(value, new SfForwardedCopy2("/source_a2a0f465a8e67ab1ea753715",'versioned references'), value => {
    const hasSource = !!value && Object.prototype.hasOwnProperty.call(value, 'generatedSource')
    const r = avgRecord(value, ['schema', 'version', 'assetKey', 'assetVersion', 'contentHash', 'mimeType', 'byteSize', 'purpose',
      'allowedChange', 'dataClass', 'license', 'providerInputAllowed', 'derivativeUseAllowed', 'crop', 'mask', 'contentPolicy',
      ...(hasSource ? ['generatedSource'] : [])], new SfForwardedCopy("/source_98c7b417a9e4af999ce41344",'versioned reference'))
    if (r.schema !== 'storyforge.avg.media-reference' || r.version !== 2) throw new SfProjectCopyError("/source_4225261b20374c3ee53b0e62", '[avg-reference] 参考输入版本无效')
    const { schema: _schema, version: _version, contentPolicy: policyValue, generatedSource: _source, ...metadata } = r
    const base = parseAvgMediaReferencesV1([metadata])[0]!
    const policy = avgRecord(policyValue, ['permittedFeatures', 'excludedFeatures'], new SfForwardedCopy("/source_aa1cfe0993b0e7b1cb2afeff",'reference content policy'))
    const features = (value: unknown, key: string) => avgUnique(avgList(value, key, (v, p) => avgText(v, p, 500), 16), v => v, key)
    const permittedFeatures = features(policy.permittedFeatures, 'permittedFeatures'), excludedFeatures = features(policy.excludedFeatures, 'excludedFeatures')
    if (!permittedFeatures.length || permittedFeatures.some(f => excludedFeatures.includes(f))) throw new SfProjectCopyError("/source_edcedc03ce846cc05fa34ff9", '[avg-reference] 必须明确允许的参考内容，且不能同时要求排除')
    const generatedSource = hasSource ? parseAvgGeneratedImageSource(r.generatedSource) : undefined
    const generatedContentHash=generatedSource&&'processing'in generatedSource&&generatedSource.processing
      ?generatedSource.processing.contentHash:generatedSource?.raw.contentHash
    if (generatedSource && generatedContentHash !== base.contentHash) {
      throw new SfProjectCopyError("/source_83f65d84d6812bb84870fbf3", '[avg-reference] 参考必须绑定准确已采用原图或衍生图字节')
    }
    return { schema: 'storyforge.avg.media-reference' as const, version: 2 as const, ...base, ...(generatedSource ? { generatedSource } : {}),
      contentPolicy: { permittedFeatures, excludedFeatures } }
  }, 4)
  // Reuse the established total-byte, format and duplicate-asset constraints.
  // No generated source is resolved through this scalar-only validation.
  parseAvgMediaReferencesV1(references.map(avgReferenceMetadataV2))
  if (JSON.stringify(references.map(r => r.contentPolicy)).length > 12_000) throw new SfProjectCopyError("/source_96bd88fed6403e6cda35d6b4", '[avg-reference] 参考内容声明超过本批文本上限')
  return references
}

export async function freezeAvgImageRequestV2(input: {
  request: ProductMediaRequestV1; resolutionTier: '1K' | '2K'; references: AvgMediaReferenceV2[]; targetFamily:AvgImageRequestV2['targetFamily']
}): Promise<AvgImageRequestV2> {
  const references = parseAvgMediaReferencesV2(input.references)
  const f=avgRecord(input.targetFamily,['subjectKey','familyKey','variantKey','revision'],new SfForwardedCopy("/source_f6de247be03746c0c411c7f4",'reference target family'))
  const targetFamily={subjectKey:avgKey(f.subjectKey,'target.subjectKey'),familyKey:avgKey(f.familyKey,'target.familyKey'),
    variantKey:avgKey(f.variantKey,'target.variantKey'),revision:avgNumber(f.revision,'target.revision',1,1e6)}
  // Reuse common request validation, never store or dispatch the temporary V1
  // envelope/hash. Only the explicit V2 body is the frozen request identity.
  const common = await freezeAvgImageRequestV1({ ...input, references: references.map(avgReferenceMetadataV2) })
  const body = { schema: common.schema, version: 2 as const, request: common.request, resolutionTier: common.resolutionTier,
    references, targetFamily, capabilityHash: common.capabilityHash }
  return { ...body, inputHash: await hashProductProductionValueV2(body) }
}

export async function assertAvgImageRequestV2(value: AvgImageRequestV2): Promise<AvgImageRequestV2> {
  const r = avgRecord(value, ['schema', 'version', 'request', 'references', 'resolutionTier', 'targetFamily', 'capabilityHash', 'inputHash'], new SfForwardedCopy("/source_b6665700c6743b85e84b00a8",'AVG versioned image request'))
  const frozen = await freezeAvgImageRequestV2(value)
  if (r.schema !== frozen.schema || r.version !== frozen.version || r.inputHash !== frozen.inputHash || r.capabilityHash !== frozen.capabilityHash) {
    throw new SfProjectCopyError("/source_9b9caabd6b4a1b58f3895d95", '[avg-reference] 参考、用途、排除声明或能力已 stale')
  }
  return frozen
}
