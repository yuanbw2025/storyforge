import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  ProductBuildArtifactRecordV1,
  ProviderCapabilityRequirementV1,
  TextOpenWorldMediaRequirementsV1,
} from '../types'
import { hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import {
  parseTextOpenWorldCreatorMediaAuthorizationV1,
  type TextOpenWorldCreatorMediaAuthorizationV1,
} from './creator-media-contract'

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_283b462c27a813c569003137", `[text-open-world-media-quality] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_64cd5150595220a5e010928b",`${sfDetailP0}不是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function requiredText(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !value.trim()) fail(((sfDetailP02)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP02}无效`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value
}

export interface TextOpenWorldVerifiedMediaRightsV1 {
  artifactKey: string
  assetKey: string
  origin: string
  adapterId: string
  source: string
  license: string
  commercialUse: true
  commercialPolicyPassed: boolean
  capabilityRequirementKey: string
  rightsPolicyVersion: string
  rightsBasis: string | null
  rightsNote: string | null
  producerReceiptHash: string
  providerReceiptHash: string | null
  evidenceHash: string
}

/** Validate the same immutable rights fields that release adoption later
 * rechecks. QA may cite this evidence, but it may never manufacture a
 * `rights.complete` result from a Blob and MIME type alone. */
export async function verifyTextOpenWorldMediaRightsV1(input: {
  artifact: ProductBuildArtifactRecordV1
  qualityProfile: 'prototype' | 'internal' | 'commercial-candidate'
  capabilityRequirement: ProviderCapabilityRequirementV1
  /** Only receipts from the current Build's verified Creator command lineage. */
  importAuthorizations?: readonly TextOpenWorldCreatorMediaAuthorizationV1[]
}): Promise<TextOpenWorldVerifiedMediaRightsV1> {
  let metadata: Record<string, unknown>
  let rights: Record<string, unknown>
  let quality: Record<string, unknown>
  try {
    metadata = object(JSON.parse(input.artifact.metadataJson), `metadata:${input.artifact.artifactKey}`)
    rights = object(JSON.parse(input.artifact.rightsJson), `rights:${input.artifact.artifactKey}`)
    quality = object(JSON.parse(input.artifact.qualityJson), `quality:${input.artifact.artifactKey}`)
  } catch (cause) {
    if (cause instanceof Error && cause.message.startsWith('[text-open-world-media-quality]')) throw cause
    fail(((sfDetailP03)=>new SfProjectCopyText("/source_f4c408351ff8e6777572b50a",`媒资权利JSON损坏:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  const origin = requiredText(rights.origin, `rights.origin:${input.artifact.artifactKey}`)
  const adapterId = requiredText(rights.adapterId, `rights.adapterId:${input.artifact.artifactKey}`)
  const license = requiredText(rights.license, `rights.license:${input.artifact.artifactKey}`)
  const metadataLicense = requiredText(metadata.license, `metadata.license:${input.artifact.artifactKey}`)
  const source = requiredText(metadata.source, `metadata.source:${input.artifact.artifactKey}`)
  const assetKey = requiredText(metadata.assetKey, `metadata.assetKey:${input.artifact.artifactKey}`)
  if (input.artifact.requirementKey !== input.capabilityRequirement.requirementKey
    || !isSha256Hash(input.artifact.producerReceiptHash)) {
    fail(((sfDetailP04)=>new SfProjectCopyText("/source_6ab10f493c12ffbab83aac71",`媒资没有绑定冻结Capability或生产回执:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  if (license !== metadataLicense || rights.commercialUse !== true) {
    fail(((sfDetailP05)=>new SfProjectCopyText("/source_fc29ff1354cc3ee7bc6cb449",`媒资权利与运行元数据不一致或不可商用:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  const isProcedural = origin === 'procedural'
  const isImported = origin === 'imported'
  if (!isProcedural && !isImported && origin !== 'generated') {
    fail(((sfDetailP06)=>new SfProjectCopyText("/source_31792798fcc56d8dd0f867bd",`媒资权利来源类型无效:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  const proceduralSources: Record<string, string> = {
    'storyforge.procedural-svg.v1': 'storyforge-procedural-svg-v1',
    'storyforge.procedural-audio.v1': 'storyforge-procedural-audio-v1',
  }
  if (isProcedural && (proceduralSources[adapterId] !== source || license !== 'CC0-1.0')) {
    fail(((sfDetailP07)=>new SfProjectCopyText("/source_e5fb66b6fd5b8844608fadb5",`程序化媒资来源、Adapter或CC0权利不匹配:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  if (!isProcedural && !isImported && adapterId !== source) {
    fail(((sfDetailP08)=>new SfProjectCopyText("/source_9e38acae00fb9467e7b6c1fc",`生成媒资Adapter与运行来源不匹配:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  const rightsBasis = isImported
    ? requiredText(rights.rightsBasis, `rights.rightsBasis:${input.artifact.artifactKey}`)
    : null
  const rightsNote = isImported
    ? requiredText(rights.rightsNote, `rights.rightsNote:${input.artifact.artifactKey}`)
    : null
  if (isImported && (!['author-owned', 'licensed', 'public-domain'].includes(rightsBasis!)
    || adapterId !== 'storyforge.creator-media-import.v1'
    || rights.source !== source
    || !isSha256Hash(rights.importReceiptHash)
    || quality.authorizationHash !== rights.importReceiptHash
    || quality.imported !== true || quality.mimeVerified !== true
    || quality.dimensionsVerified !== true
    || quality.importReceiptHash !== rights.importReceiptHash)) {
    fail(((sfDetailP09)=>new SfProjectCopyText("/source_ce56a347e9a44dee2e5891df",`导入媒资来源、权利声明或物理校验回执不闭合:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  if (isImported) {
    // The import command authorizes the original file; the scheduler later
    // signs its own task receipt. A carried or accepted artifact must retain
    // both identities instead of treating them as the same receipt.
    if (input.importAuthorizations) {
      const matches = input.importAuthorizations.filter(value => (
        value.authorizationHash === rights.importReceiptHash
      ))
      if (matches.length !== 1) fail(((sfDetailP010)=>new SfProjectCopyText("/source_fea1ca1b4b96932e6794cc00",`导入媒资缺少当前谱系的唯一授权:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(input.artifact.artifactKey)))
      const authorization = await parseTextOpenWorldCreatorMediaAuthorizationV1(matches[0])
      const plan = authorization.plan
      const descriptor = plan.imports.find(value => value.artifactKey === input.artifact.artifactKey)
      const slot = plan.slots.find(value => value.artifactKey === input.artifact.artifactKey)
      if (plan.mode !== 'author-import' || !descriptor || !slot
        || plan.capability.requirementKey !== input.artifact.requirementKey
        || plan.capability.adapterId !== adapterId
        || descriptor.contentHash !== input.artifact.contentHash
        || descriptor.mimeType !== input.artifact.mimeType || descriptor.byteSize !== input.artifact.byteSize
        || descriptor.assetKey !== assetKey || descriptor.name !== metadata.name
        || descriptor.altText !== metadata.altText || descriptor.width !== metadata.width
        || descriptor.height !== metadata.height || slot.subjectKey !== metadata.sceneTag
        || slot.mediaKind !== input.artifact.mediaKind
        || descriptor.source !== source || descriptor.license !== license
        || descriptor.rightsBasis !== rightsBasis || descriptor.rightsNote !== rightsNote
        || descriptor.commercialUse !== rights.commercialUse) {
        fail(((sfDetailP011)=>new SfProjectCopyText("/source_56b8c0c6ec3ddc22ccd2f267",`导入媒资与已签署文件或权利清单不一致:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(input.artifact.artifactKey)))
      }
    } else if (rights.importReceiptHash !== input.artifact.producerReceiptHash) {
      // Preserve direct staged-candidate inspection. Accepted task receipts
      // require the verified lineage supplied by the production assembler.
      fail(((sfDetailP012)=>new SfProjectCopyText("/source_6ebcd985a768126a8811a468",`导入媒资没有可核验的授权谱系:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(input.artifact.artifactKey)))
    }
  }
  const rightsPolicyVersion = isProcedural
    ? 'CC0-1.0'
    : isImported
      ? 'creator-import-v1'
      : requiredText(rights.rightsPolicyVersion, `rights.rightsPolicyVersion:${input.artifact.artifactKey}`)
  const providerReceiptHash = isProcedural || isImported ? null
    : requiredText(quality.providerReceiptHash, `quality.providerReceiptHash:${input.artifact.artifactKey}`)
  if (!isProcedural && !isImported && (!isSha256Hash(providerReceiptHash)
    || rightsPolicyVersion !== input.capabilityRequirement.rightsPolicyVersion
    || license !== `rights-policy:${rightsPolicyVersion}`
    || typeof rights.requiresProviderTermsReview !== 'boolean')) {
    fail(((sfDetailP013)=>new SfProjectCopyText("/source_ccddcdb3773431f766498c12",`媒资权利策略或Provider回执不匹配:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(input.artifact.artifactKey)))
  }
  const commercialPolicyPassed = input.qualityProfile !== 'commercial-candidate'
    || (isImported
      ? Boolean(rightsBasis && rightsNote && license)
      : (!isProcedural && !source.startsWith('storyforge-procedural-') && license.startsWith('rights-policy:')))
  if (!commercialPolicyPassed) fail(((sfDetailP014)=>new SfProjectCopyText("/source_5a258efa75f9dd764c43024e",`商业候选媒资不满足正式来源策略:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(input.artifact.artifactKey)))
  const body = {
    artifactKey: input.artifact.artifactKey,
    assetKey,
    contentHash: input.artifact.contentHash,
    origin,
    adapterId,
    source,
    license,
    commercialUse: true as const,
    commercialPolicyPassed,
    capabilityRequirementKey: input.capabilityRequirement.requirementKey,
    rightsPolicyVersion,
    rightsBasis,
    rightsNote,
    producerReceiptHash: input.artifact.producerReceiptHash,
    providerReceiptHash,
  }
  return { ...body, evidenceHash: await hashProductProductionValueV2(body) }
}

export interface TextOpenWorldMediaCoverageV1 {
  requiredSlotCount: number
  requiredGeneratedSlotCount: number
  generatedRequiredBindingCount: number
  fallbackReadyCount: number
  playableCoverage: number
  generatedRequiredCoverage: number
  evaluatedCoverage: number
  minimumCoverage: number
  releaseReady: boolean
}

/**
 * Prototype/internal Builds may be formally playable through declared text or
 * procedural fallbacks. A commercial candidate must instead cover every
 * non-procedural required portrait/background slot with a real accepted asset;
 * placeholders are never counted as commercial media coverage.
 */
export function evaluateTextOpenWorldMediaCoverageV1(input: {
  requirements: TextOpenWorldMediaRequirementsV1
  generatedSlotKeys: Iterable<string>
  qualityProfile: 'prototype' | 'internal' | 'commercial-candidate'
  minimumCoverage: number
}): TextOpenWorldMediaCoverageV1 {
  if (!Number.isFinite(input.minimumCoverage) || input.minimumCoverage < 0 || input.minimumCoverage > 1) {
    fail(new SfProjectCopyText("/source_73a8a304b4e643718b1784dc",'最低媒资覆盖率无效'))
  }
  const generated = new Set(input.generatedSlotKeys)
  const required = input.requirements.slots.filter(slot => slot.required)
  // Commercial proof covers every required non-procedural visual slot plus
  // every optional slot that the frozen Brief explicitly scheduled (audio and
  // optional UI included). `fallback-only` optional decoration is excluded,
  // while required portraits/backgrounds remain commercial obligations.
  const requiredGenerated = input.requirements.slots.filter(slot => (
    slot.productionMode !== 'procedural-code'
    && (slot.required || slot.productionMode !== 'fallback-only')
  ))
  const fallbackReadyCount = required.filter(slot => (
    !generated.has(slot.key) && slot.fallback !== 'silent'
  )).length
  const playableCount = required.filter(slot => (
    generated.has(slot.key) || slot.fallback !== 'silent'
  )).length
  const generatedRequiredBindingCount = requiredGenerated.filter(slot => generated.has(slot.key)).length
  const playableCoverage = required.length === 0 ? 1 : playableCount / required.length
  const generatedRequiredCoverage = requiredGenerated.length === 0
    ? 1 : generatedRequiredBindingCount / requiredGenerated.length
  const evaluatedCoverage = input.qualityProfile === 'commercial-candidate'
    ? generatedRequiredCoverage : playableCoverage
  return {
    requiredSlotCount: required.length,
    requiredGeneratedSlotCount: requiredGenerated.length,
    generatedRequiredBindingCount,
    fallbackReadyCount,
    playableCoverage,
    generatedRequiredCoverage,
    evaluatedCoverage,
    minimumCoverage: input.minimumCoverage,
    releaseReady: evaluatedCoverage >= input.minimumCoverage,
  }
}
