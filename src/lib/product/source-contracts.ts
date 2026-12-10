import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { freezeWorldSourcePurposeV1, revalidateWorldSourcePurposeV1 } from '../world-engine/source-purpose-actions'
import { validateWorldSourcePurposeProofV1, type WorldSourcePurposeProofV1 } from '../world-engine/source-purpose-contract'
import { lookupContextResourceMetadataV1 } from '../context-gateway/resource-metadata'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AgentContextTaskKind } from '../agent/context-policy'
import { readContextGatewayManifestV3ForAttemptV1 } from '../context-gateway/attempt-evidence'
import { getContextSelectorPolicyV1 } from '../context-gateway/selector'
import { createContextGatewayToolSessionV1 } from '../context-gateway/tool-session'
import {
  describeWorldSemanticResourceV1,
  listWorldSemanticResourceDescriptorsV1,
  openProductWorldResourceCatalogV2,
} from '../context-gateway/world-release-client'
import type {
  ContextManifestPointerV1,
  LocalContextManifestAttemptV1,
  ConfirmedProductBriefV1,
  ProductReleaseLineageV1,
  ProductSourceManifestResourceV1,
  ProductSourceManifestV1,
  ProductSourceMissingStrategyV1,
  ProductSourcePlanV1,
  ProductSourcePlan,
  ProductSourceManifest,
  ProductSourceManifestV2,
  UpperProductKindV1,
  WorkspaceScope,
  WorldReferenceV1,
  WorldRequirementAdapterSnapshotV1,
  WorldResourceSelectorV1,
  WorldRequirementResolutionV1,
  WorldRequirementRuleV1,
  WorldRequirementStatusV1,
} from '../types'
import type {
  ContextResourceDescriptorV1,
  ContextResourceDepthV1,
  FrozenResourceScopeV1,
  RetrievalDecisionV1,
} from '../registry/types'
import {
  portableWorldReferenceV1,
  resolveWorldReferenceResourceScopeV1,
  validatePortableWorldReferenceV1,
  validateWorldReferenceV1,
} from '../world-engine/world-reference'

import {
  assertExactProductSourceCatalogV2, assertExactSourceManifestV2, exactManifestEvidenceV2,
  portableWorldSourceRefsHashV2, validateExactSourcePlanFieldsV2,
} from './exact-source-contracts'

import type { WorldReferenceV2 } from '../types/world-query'
import { portableWorldReference, validatePortableWorldReference, resolveWorldReferenceResourceScope } from '../world-engine/world-reference-v2'

const HASH = /^[a-f0-9]{64}$/
const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

export interface WorldRequirementAdapterV1<TGoal> {
  adapterId: string
  adapterVersion: number
  productType: UpperProductKindV1
  contextTaskKind: AgentContextTaskKind
  resolve(goal: TGoal): WorldRequirementRuleV1[]
}

export class ProductSourceContractErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[product-source-contract:${code}] `)
    this.name = 'ProductSourceContractErrorV1'
  }
}

/**
 * Pure, read-only projection of one product adapter against an already opened
 * neutral WorldRelease catalog. It deliberately does not create a SourcePlan,
 * permission, manifest, run, or any database row.
 */
export interface WorldRequirementPreviewV1 {
  adapter: WorldRequirementAdapterSnapshotV1
  requirements: WorldRequirementResolutionV1[]
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new ProductSourceContractErrorV1(code, message)
}

function uniqueSorted<T extends string>(values: readonly T[]): T[] {
  return [...new Set(values)].sort() as T[]
}

function assertHash(value: string, label: string | SfProjectCopyFragment): void {
  if (!HASH.test(value)) fail('hash', ((sfDetailP0)=>new SfProjectCopyText("/source_178b47f2205c5c0e38f0c51e",`${sfDetailP0} 必须是 SHA-256`,{p0:sfDetailP0}))(sfCopyParameter(label)))
}

function assertStableKey(value: string, label: string | SfProjectCopyFragment): void {
  if (!KEY.test(value)) fail('key', ((sfDetailP02)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP02} 不是稳定 key`,{p0:sfDetailP02}))(sfCopyParameter(label)))
}

function requirementMatches(
  requirement: WorldRequirementRuleV1,
  descriptor: ContextResourceDescriptorV1,
): boolean {
  const semantic = descriptor.worldSemantic
  if (!semantic) return false
  if (requirement.selector.areas.length && !requirement.selector.areas.includes(semantic.area)) return false
  if (requirement.selector.resourceKinds.length
    && !requirement.selector.resourceKinds.includes(semantic.resourceKind)) return false
  if (requirement.selector.contextKinds.length
    && !requirement.selector.contextKinds.includes(descriptor.kind)) return false
  const query = requirement.selector.query?.trim().toLocaleLowerCase('zh-CN')
  if (!query) return true
  return [descriptor.title, descriptor.shortSummary, semantic.area, semantic.resourceKind]
    .join('\n').toLocaleLowerCase('zh-CN').includes(query)
}

function normalizeRequirement(rule: WorldRequirementRuleV1): WorldRequirementRuleV1 {
  assertStableKey(rule.key, 'requirement.key')
  if (!rule.label.trim()) fail('requirement', ((sfDetailP03)=>new SfProjectCopyText("/source_b6df44456ab31e82812d1713",`${sfDetailP03} 缺少 label`,{p0:sfDetailP03}))(sfCopyParameter(rule.key)))
  if (!Number.isSafeInteger(rule.minimumResources) || rule.minimumResources < 0) {
    fail('requirement', ((sfDetailP04)=>new SfProjectCopyText("/source_427fe84aece9f590c36d3751",`${sfDetailP04}.minimumResources 非法`,{p0:sfDetailP04}))(sfCopyParameter(rule.key)))
  }
  if (rule.level === 'stable-required' && rule.minimumResources < 1) {
    fail('requirement', ((sfDetailP05)=>new SfProjectCopyText("/source_1d1392160159c2b633a4e24d",`${sfDetailP05} 必读需求必须至少要求一个资源`,{p0:sfDetailP05}))(sfCopyParameter(rule.key)))
  }
  if ((rule.level === 'conditional') !== (rule.condition != null)) {
    fail('requirement', ((sfDetailP06)=>new SfProjectCopyText("/source_e34d1ed4c4acbe69e5c2e22c",`${sfDetailP06} conditional 与 condition 必须同时出现`,{p0:sfDetailP06}))(sfCopyParameter(rule.key)))
  }
  return {
    ...rule,
    label: rule.label.trim(),
    selector: {
      areas: uniqueSorted(rule.selector.areas),
      resourceKinds: uniqueSorted(rule.selector.resourceKinds),
      contextKinds: uniqueSorted(rule.selector.contextKinds),
      query: rule.selector.query?.trim() || null,
    },
    condition: rule.condition == null ? null : {
      key: rule.condition.key.trim(),
      active: rule.condition.active,
      reason: rule.condition.reason.trim(),
    },
  }
}

function resolveRequirement(
  rule: WorldRequirementRuleV1,
  descriptors: readonly ContextResourceDescriptorV1[],
): WorldRequirementResolutionV1 {
  const inactive = rule.level === 'conditional' && !rule.condition?.active
  const prohibited = rule.level === 'prohibited'
  if (inactive || prohibited) {
    return {
      ...rule,
      status: 'omitted',
      matchedResourceKeys: [],
      availableResourceCount: 0,
      reasonCodes: [inactive ? 'condition-not-active' : 'prohibited-by-product-adapter'],
    }
  }
  const matches = descriptors.filter(descriptor => requirementMatches(rule, descriptor))
  const status: WorldRequirementStatusV1 = matches.length === 0
    ? 'missing'
    : matches.length < rule.minimumResources
      ? 'insufficient'
      : 'matched'
  return {
    ...rule,
    status,
    matchedResourceKeys: matches.map(item => item.resourceKey).sort(),
    availableResourceCount: matches.length,
    reasonCodes: status === 'matched'
      ? ['catalog-match']
      : status === 'missing'
        ? ['no-matching-world-resource']
        : ['below-minimum-resource-count'],
  }
}

function selectorMatches(
  selector: WorldResourceSelectorV1,
  descriptor: ContextResourceDescriptorV1,
): boolean {
  return requirementMatches({
    key: 'permission-check',
    label: 'permission-check',
    level: 'recommended',
    selector,
    minimumResources: 0,
    condition: null,
  }, descriptor)
}

function permissionFromRequirements(
  requirements: readonly WorldRequirementResolutionV1[],
  allowedDepths: ContextResourceDepthV1[],
): ProductSourcePlanV1['permission'] {
  const active = requirements.filter(item => item.level !== 'prohibited'
    && !(item.level === 'conditional' && !item.condition?.active))
  const prohibited = requirements.filter(item => item.level === 'prohibited')
  return {
    allowedSelectors: active.map(item => structuredClone(item.selector)),
    prohibitedSelectors: prohibited.map(item => structuredClone(item.selector)),
    allowedAreas: uniqueSorted(active.flatMap(item => item.selector.areas)),
    allowedResourceKinds: uniqueSorted(active.flatMap(item => item.selector.resourceKinds)),
    allowedContextKinds: uniqueSorted(active.flatMap(item => item.selector.contextKinds)),
    allowedDepths,
    prohibitedAreas: uniqueSorted(prohibited.flatMap(item => item.selector.areas)),
    prohibitedResourceKinds: uniqueSorted(prohibited.flatMap(item => item.selector.resourceKinds)),
  }
}

function portableSourcePlanBodyV1(
  body: Omit<ProductSourcePlan, 'planHash'>,
): unknown {
  const { localReleaseRecordId: _localLocator, ...portableWorldReference } = body.worldReference
  return { ...body, worldReference: portableWorldReference }
}

function readiness(input: {
  requirements: readonly WorldRequirementResolutionV1[]
  missingStrategy: ProductSourceMissingStrategyV1
}): ProductSourcePlanV1['readiness'] {
  const hardGaps = input.requirements.filter(item => item.level === 'stable-required'
    && (item.status === 'missing' || item.status === 'insufficient' || item.status === 'conflict'))
  if (!hardGaps.length) return 'ready'
  return input.missingStrategy === 'block' || input.missingStrategy === 'ask-author'
    ? 'blocked'
    : 'ready-with-gaps'
}

// Keep the serialized readiness rule for historical reads. New V1 execution
// and publication must also honor conditional requirements under the block policy.
function isBlockingConditionalV1(plan: ProductSourcePlan, requirement: WorldRequirementResolutionV1): boolean {
  return plan.version === 1 && plan.missingStrategy === 'block'
    && requirement.level === 'conditional' && requirement.condition?.active === true
}

export async function previewWorldRequirementsV1<TGoal>(input: {
  adapter: WorldRequirementAdapterV1<TGoal>
  goal: TGoal
  descriptors: readonly ContextResourceDescriptorV1[]
}): Promise<WorldRequirementPreviewV1> {
  assertStableKey(input.adapter.adapterId, 'adapterId')
  if (!Number.isSafeInteger(input.adapter.adapterVersion) || input.adapter.adapterVersion < 1) {
    fail('adapter', new SfProjectCopyText("/source_fe256e0da95ecfb748417c01",'adapterVersion 必须是正整数'))
  }
  const rules = input.adapter.resolve(input.goal).map(normalizeRequirement)
  if (!rules.length || new Set(rules.map(item => item.key)).size !== rules.length) {
    fail('adapter', new SfProjectCopyText("/source_e1cd7ac701c273b2bb6ad28c",'需求适配器必须返回非空且 key 唯一的规则'))
  }
  const requirements = rules.map(rule => resolveRequirement(rule, input.descriptors))
  const adapter: WorldRequirementAdapterSnapshotV1 = {
    adapterId: input.adapter.adapterId,
    adapterVersion: input.adapter.adapterVersion,
    productType: input.adapter.productType,
    contextTaskKind: input.adapter.contextTaskKind,
    contractHash: await hashCanonicalValue({
      adapterId: input.adapter.adapterId,
      adapterVersion: input.adapter.adapterVersion,
      productType: input.adapter.productType,
      contextTaskKind: input.adapter.contextTaskKind,
      rules,
    }),
  }
  return { adapter, requirements }
}

export interface ProductSourcePlanFreezeInputV1<TGoal> {
  productInstanceKey: string
  worldReference: WorldReferenceV1
  /** Explicit choice, never inferred from a cached R. */
  sourceDeclarationHash?: string
  sourcePurpose?: WorldSourcePurposeProofV1
  adapter: WorldRequirementAdapterV1<TGoal>
  goal: TGoal
  missingStrategy: ProductSourceMissingStrategyV1
  consultationContextManifests?: ContextManifestPointerV1[]
  initialResourceKeys?: string[]
  allowedDepths?: ContextResourceDepthV1[]
  maxReadCalls?: number
  maxRetrievedTokens?: number
  createdAt?: number
}

export async function freezeProductSourcePlanV1<TGoal>(input: ProductSourcePlanFreezeInputV1<TGoal>): Promise<ProductSourcePlanV1> {
  const worldReference = await validateWorldReferenceV1(input.worldReference)
  const scope = await resolveWorldReferenceResourceScopeV1(worldReference)
  const descriptors = await listWorldSemanticResourceDescriptorsV1(scope)
  const basis = await createProductSourcePlanBasisV2({ ...input, worldReference, descriptors })
  const body: Omit<ProductSourcePlanV1, 'planHash'> = { ...basis, version: 1, worldReference }
  return { ...body, planHash: await hashCanonicalValue(portableSourcePlanBodyV1(body)) }
}

/** In-memory compiler input, never a persisted or executable SourcePlan. */
export type ProductSourcePlanBasisV2 = Omit<ProductSourcePlanV1, 'version' | 'planHash' | 'worldReference'> & {
  worldReference: WorldReferenceV1 | WorldReferenceV2
}

export async function createProductSourcePlanBasisV2<TGoal>(input: Omit<ProductSourcePlanFreezeInputV1<TGoal>, 'worldReference'> & {
  worldReference: WorldReferenceV1 | WorldReferenceV2
  descriptors: readonly ContextResourceDescriptorV1[]
}): Promise<ProductSourcePlanBasisV2> {
  assertStableKey(input.productInstanceKey, 'productInstanceKey')
  const worldReference = await validatePortableWorldReference(input.worldReference)
  const sourceScope = await resolveWorldReferenceResourceScope(worldReference)
  if (sourceScope.worldId == null || sourceScope.worldReleaseId == null) fail('source-purpose', new SfProjectCopyText("/source_e18738beabf446481b2c37d3",'缺少冻结世界 owner'))
  const purposeInput = { worldReleaseId: sourceScope.worldReleaseId,
    expectedProjectId: sourceScope.projectId, expectedWorldId: sourceScope.worldId, purpose: input.adapter.productType }
  const sourcePurpose = input.sourcePurpose
    ? await revalidateWorldSourcePurposeV1({ ...purposeInput, proof: input.sourcePurpose })
    : await freezeWorldSourcePurposeV1({ ...purposeInput, sourceDeclarationHash: input.sourceDeclarationHash })
  const descriptors = [...input.descriptors]
  const requirementPreview = await previewWorldRequirementsV1({
    adapter: input.adapter,
    goal: input.goal,
    descriptors,
  })
  const { adapter, requirements } = requirementPreview
  const active = requirements.filter(item => item.level !== 'prohibited'
    && !(item.level === 'conditional' && !item.condition?.active))
  const allowedContextKinds = uniqueSorted(active.flatMap(item => item.selector.contextKinds))
  if (!allowedContextKinds.length) fail('adapter', new SfProjectCopyText("/source_9adb01563bb1d1e9f8e3920d",'适配器没有声明任何可读 Context kind'))
  const allowedDepths = uniqueSorted(input.allowedDepths ?? ['index', 'summary', 'focused', 'full', 'original'])
  const gatewayPolicy = {
    version: 'context-access-policy-v1' as const,
    policyId: `world-source-plan:${input.adapter.adapterId}:v${input.adapter.adapterVersion}`,
    mandatorySourceKeys: ['worldRelease'],
    allowedSourceKeys: ['worldRelease'],
    allowedResourceKinds: allowedContextKinds,
    allowedDepths,
    selectorPolicyId: getContextSelectorPolicyV1(input.adapter.contextTaskKind).selectorPolicyId,
    maxReadCalls: input.maxReadCalls ?? 200,
    maxRetrievedTokens: input.maxRetrievedTokens ?? 100_000,
    allowOriginalRead: allowedDepths.includes('original'),
    candidateAccess: 'forbidden' as const,
  }
  const consultationContextManifests = [...(input.consultationContextManifests ?? [])]
    .sort((left, right) => left.manifestHash.localeCompare(right.manifestHash)
      || left.stepId.localeCompare(right.stepId) || left.attempt - right.attempt)
  for (const pointer of consultationContextManifests) {
    if (!pointer.stepId.trim() || !Number.isSafeInteger(pointer.attempt) || pointer.attempt < 1) {
      fail('manifest-pointer', new SfProjectCopyText("/source_873db261acab334dcd799c0d",'咨询 Context Manifest 指针非法'))
    }
    assertHash(pointer.manifestHash, 'consultation.manifestHash')
  }
  const gatewayPolicyHash = await hashCanonicalValue(gatewayPolicy)
  const descriptorByKey = new Map(descriptors.map(item => [item.resourceKey, item]))
  const initialResourceKeys = uniqueSorted(input.initialResourceKeys ?? [])
  for (const resourceKey of initialResourceKeys) {
    const descriptor = descriptorByKey.get(resourceKey)
    if (!descriptor) fail('initial-resource', ((sfDetailP07)=>new SfProjectCopyText("/source_669350ae9dfecbb050781d40",`初始世界资源不属于 WorldReference:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(resourceKey)))
    const semantic = descriptor.worldSemantic
    if (!semantic || !active.some(item => selectorMatches(item.selector, descriptor))) {
      fail('initial-resource', ((sfDetailP08)=>new SfProjectCopyText("/source_93943b64cbf2edef0857d79a",`初始世界资源越过 adapter permission:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(resourceKey)))
    }
  }
  const base: ProductSourcePlanBasisV2 = {
    schema: 'storyforge.product-source-plan',
    productType: input.adapter.productType,
    productInstanceKey: input.productInstanceKey,
    worldReference,
    sourcePurpose,
    adapter,
    requirements,
    initialResourceKeys,
    permission: permissionFromRequirements(requirements, allowedDepths),
    gatewayPolicy,
    gatewayPolicyHash,
    missingStrategy: input.missingStrategy,
    consultationContextManifests,
    readiness: readiness({ requirements, missingStrategy: input.missingStrategy }),
    createdAt: input.createdAt ?? Date.now(),
  }
  return base
}

export async function validateProductSourcePlanV1(plan: ProductSourcePlanV1): Promise<ProductSourcePlanV1> {
  if (plan.version !== 1) fail('plan-contract', new SfProjectCopyText("/source_699b92c00240136376b915eb",'V1 入口只接受旧版 SourcePlan'))
  return await validateProductSourcePlan(plan) as ProductSourcePlanV1
}

/** Explicit dispatch; never coerces a frozen V1 plan into enhanced authority. */
export async function validateProductSourcePlan(plan: ProductSourcePlan): Promise<ProductSourcePlan> {
  if (plan.schema !== 'storyforge.product-source-plan' || ![1, 2].includes(plan.version)) fail('plan-contract', new SfProjectCopyText("/source_9bf006f7171ac589f03c07d2",'SourcePlan 合同身份无效'))
  assertHash(plan.planHash, 'planHash')
  assertHash(plan.gatewayPolicyHash, 'gatewayPolicyHash')
  if (plan.version === 1) await validatePortableWorldReferenceV1(plan.worldReference)
  else await validatePortableWorldReference(plan.worldReference)
  const { planHash, ...body } = plan
  if (await hashCanonicalValue(portableSourcePlanBodyV1(body)) !== planHash
    || await hashCanonicalValue(plan.gatewayPolicy) !== plan.gatewayPolicyHash) {
    fail('plan-hash', new SfProjectCopyText("/source_064ceffc8aa4b04c8cac6971",'SourcePlan 或 Gateway policy hash 不匹配'))
  }
  if (plan.sourcePurpose !== undefined) validateWorldSourcePurposeProofV1(plan.sourcePurpose, plan.worldReference, plan.productType)
  const expectedPermission = permissionFromRequirements(plan.requirements, plan.permission.allowedDepths)
  if (await hashCanonicalValue(expectedPermission) !== await hashCanonicalValue(plan.permission)) {
    fail('plan-permission', new SfProjectCopyText("/source_aa1166f2070ab156a3f9d3d3",'SourcePlan permission 不是由冻结需求规则推导所得'))
  }
  const normalizedReadiness = readiness({ requirements: plan.requirements, missingStrategy: plan.missingStrategy })
  if (normalizedReadiness !== plan.readiness) fail('plan-readiness', new SfProjectCopyText("/source_c46819b030eeec375d7e0393",'SourcePlan readiness 与必读缺口不一致'))
  if (plan.version === 2) await validateExactSourcePlanFieldsV2(plan)
  return structuredClone(plan)
}

/** Portable release form of a SourcePlan. Its identity is unchanged because
 * localReleaseRecordId is explicitly excluded from plan/reference hashes. */
export async function portableProductSourcePlanV1(planInput: ProductSourcePlanV1): Promise<ProductSourcePlanV1> {
  const plan = await validateProductSourcePlanV1(planInput)
  return {
    ...plan,
    worldReference: await portableWorldReferenceV1(plan.worldReference),
  }
}

export async function portableProductSourcePlan(planInput: ProductSourcePlan): Promise<ProductSourcePlan> {
  const plan = await validateProductSourcePlan(planInput)
  return plan.version === 1 ? portableProductSourcePlanV1(plan) : { ...plan, worldReference: await portableWorldReference(plan.worldReference) }
}

export async function createConfirmedProductBriefV1(input: {
  productType: UpperProductKindV1
  productInstanceKey: string
  sourcePlan: ProductSourcePlan
  briefRevision: number
  briefContentHash: string
  authorStartRevision: number
  confirmedAt?: number
}): Promise<ConfirmedProductBriefV1> {
  const plan = await validateProductSourcePlan(input.sourcePlan)
  if (plan.productType !== input.productType || plan.productInstanceKey !== input.productInstanceKey) {
    fail('brief-owner', new SfProjectCopyText("/source_8e8f933dad237088e4fcf0dc",'Brief owner 与 SourcePlan 不一致'))
  }
  if (!Number.isSafeInteger(input.briefRevision) || input.briefRevision < 1
    || !Number.isSafeInteger(input.authorStartRevision) || input.authorStartRevision < 1) {
    fail('brief-revision', new SfProjectCopyText("/source_947e8d231af216081381f471",'Brief/开始授权 revision 非法'))
  }
  assertHash(input.briefContentHash, 'briefContentHash')
  if (plan.version === 2 && plan.compiler.briefHash !== input.briefContentHash) fail('brief-stale', new SfProjectCopyText("/source_b659b30460933c1167fc6dcd",'Brief 已改变，必须重新冻结精确来源计划'))
  const base: Omit<ConfirmedProductBriefV1, 'confirmationHash'> = {
    schema: 'storyforge.confirmed-product-brief', version: 1,
    productType: input.productType,
    productInstanceKey: input.productInstanceKey,
    sourcePlanHash: plan.planHash,
    briefRevision: input.briefRevision,
    briefContentHash: input.briefContentHash,
    authorStartRevision: input.authorStartRevision,
    confirmedBy: 'author',
    confirmedAt: input.confirmedAt ?? Date.now(),
  }
  return { ...base, confirmationHash: await hashCanonicalValue(base) }
}

export async function validateConfirmedProductBriefV1(input: {
  brief: ConfirmedProductBriefV1
  sourcePlan: ProductSourcePlan
}): Promise<ConfirmedProductBriefV1> {
  const plan = await validateProductSourcePlan(input.sourcePlan)
  const brief = input.brief
  if (plan.version === 2 && brief.briefContentHash !== plan.compiler.briefHash) fail('brief-stale', new SfProjectCopyText("/source_66ad507c5d2f09bb4898e362",'确认 Brief 不匹配精确来源计划'))
  if (brief.schema !== 'storyforge.confirmed-product-brief' || brief.version !== 1
    || brief.sourcePlanHash !== plan.planHash || brief.productType !== plan.productType
    || brief.productInstanceKey !== plan.productInstanceKey) fail('brief-contract', new SfProjectCopyText("/source_f618a140c3c0fbb093d118e2",'确认 Brief 与 SourcePlan 不一致'))
  const { confirmationHash, ...body } = brief
  assertHash(confirmationHash, 'confirmationHash')
  if (await hashCanonicalValue(body) !== confirmationHash) fail('brief-hash', new SfProjectCopyText("/source_f95f54f62eba27b62c4dc710",'确认 Brief hash 不匹配'))
  return structuredClone(brief)
}

function traceDecisions(manifest: Awaited<ReturnType<typeof readContextGatewayManifestV3ForAttemptV1>>['manifest']): RetrievalDecisionV1[] {
  return [
    ...manifest.gateway.retrievalTrace.mandatory,
    ...manifest.gateway.retrievalTrace.autoSelected,
    ...manifest.gateway.retrievalTrace.agentReads,
  ]
}

function resourceAllowed(plan: ProductSourcePlan, descriptor: ContextResourceDescriptorV1): boolean {
  const semantic = descriptor.worldSemantic
  if (!semantic || (plan.version === 2 && !plan.exact.permittedResourceKeys.includes(descriptor.resourceKey))) return false
  if (!plan.permission.allowedSelectors.some(selector => selectorMatches(selector, descriptor))) return false
  if (plan.permission.prohibitedSelectors.some(selector => selectorMatches(selector, descriptor))) return false
  return plan.permission.allowedAreas.includes(semantic.area)
    && plan.permission.allowedContextKinds.includes(descriptor.kind)
}

export interface ProductSourceReadBoundaryV1 {
  sourceScope: FrozenResourceScopeV1
  worldQueryAccess?: import('../types/world-query').WorldQueryAccessV1
  allowedResourceKeys: string[]
  mandatoryResourceKeys: string[]
  mandatoryFullResourceKeys: string[]
  targetResourceKeys: string[]
}

/** Resolve the concrete read boundary at execution time from the frozen
 * SourcePlan. The plan freezes selectors (the protocol); this projection
 * resolves those selectors against the immutable WorldRelease catalog without
 * exposing physical world tables to an upper product. */
export async function resolveProductSourceReadBoundaryV1(sourcePlanInput: ProductSourcePlanV1): Promise<ProductSourceReadBoundaryV1> {
  await validateProductSourcePlanV1(sourcePlanInput)
  return resolveProductSourceReadBoundary(sourcePlanInput)
}

export async function resolveProductSourceReadBoundary(
  sourcePlanInput: ProductSourcePlan,
): Promise<ProductSourceReadBoundaryV1> {
  const plan = await validateProductSourcePlan(sourcePlanInput)
  const sourceScope = await resolveWorldReferenceResourceScope(plan.worldReference)
  const narrativeCatalog = plan.worldReference.version === 2 ? await openProductWorldResourceCatalogV2({
    localReleaseRecordId: plan.worldReference.localReleaseRecordId, expectedProjectId: sourceScope.projectId,
    expectedWorldId: sourceScope.worldId, productType: plan.productType, sourcePlan: plan }) : null
  const descriptors = narrativeCatalog?.resources ?? await listWorldSemanticResourceDescriptorsV1(sourceScope)
  if (plan.version === 2) {
    await assertExactProductSourceCatalogV2(plan, descriptors)
    const mandatory = plan.exact.slices.find(slice => slice.key === 'adaptation')!.resourceKeys
    return { sourceScope, ...(narrativeCatalog?.worldQueryAccess ? { worldQueryAccess: narrativeCatalog.worldQueryAccess } : {}),
      allowedResourceKeys: [...plan.exact.permittedResourceKeys],
      mandatoryResourceKeys: [...mandatory], mandatoryFullResourceKeys: [...mandatory], targetResourceKeys: [...mandatory] }
  }
  const allowed = descriptors.filter(descriptor => resourceAllowed(plan, descriptor))
  const allowedKeys = new Set(allowed.map(item => item.resourceKey))
  const mandatory = new Set<string>()
  for (const resourceKey of plan.initialResourceKeys) {
    if (!allowedKeys.has(resourceKey)) fail('initial-resource', ((sfDetailP09)=>new SfProjectCopyText("/source_6e85b52f7491b87722e7b466",`冻结初始资源已越过 SourcePlan:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(resourceKey)))
    mandatory.add(resourceKey)
  }
  for (const requirement of plan.requirements) {
    if (requirement.level !== 'stable-required' || requirement.status !== 'matched') continue
    const matches = allowed.filter(descriptor => requirementMatches(requirement, descriptor))
      .sort((left, right) => {
        const leftInitial = plan.initialResourceKeys.includes(left.resourceKey) ? 0 : 1
        const rightInitial = plan.initialResourceKeys.includes(right.resourceKey) ? 0 : 1
        return leftInitial - rightInitial || left.resourceKey.localeCompare(right.resourceKey)
      })
    for (const descriptor of matches.slice(0, requirement.minimumResources)) mandatory.add(descriptor.resourceKey)
  }
  const mandatoryResourceKeys = [...mandatory].sort()
  return {
    sourceScope,
    allowedResourceKeys: [...allowedKeys].sort(),
    mandatoryResourceKeys,
    mandatoryFullResourceKeys: [...mandatoryResourceKeys],
    targetResourceKeys: [...plan.initialResourceKeys].sort(),
  }
}

interface MutableResourceEvidenceV1 {
  descriptor: ContextResourceDescriptorV1
  status: 'matched' | 'omitted'
  depths: Set<ContextResourceDepthV1>
  contentHashes: Set<string>
  sourceRefsHash: string | null
  contextManifestHashes: Set<string>
  reasonCodes: Set<string>
}

async function descriptorForTrace(input: {
  scope: FrozenResourceScopeV1
  resourceKey: string
}): Promise<ContextResourceDescriptorV1> {
  return describeWorldSemanticResourceV1(input)
}

function addDecision(input: {
  map: Map<string, MutableResourceEvidenceV1>
  descriptor: ContextResourceDescriptorV1
  status: 'matched' | 'omitted'
  depth?: ContextResourceDepthV1
  contentHash?: string
  sourceRefsHash?: string | null
  manifestHash: string
  reasonCode: string
}): void {
  const existing = input.map.get(input.descriptor.resourceKey) ?? {
    descriptor: input.descriptor,
    status: input.status,
    depths: new Set<ContextResourceDepthV1>(),
    contentHashes: new Set<string>(),
    sourceRefsHash: input.sourceRefsHash ?? null,
    contextManifestHashes: new Set<string>(),
    reasonCodes: new Set<string>(),
  }
  if (input.status === 'matched') existing.status = 'matched'
  if (input.depth) existing.depths.add(input.depth)
  if (input.contentHash) existing.contentHashes.add(input.contentHash)
  if (input.sourceRefsHash) {
    if (existing.sourceRefsHash && existing.sourceRefsHash !== input.sourceRefsHash) {
      fail('source-ref-drift', ((sfDetailP010)=>new SfProjectCopyText("/source_8c998a0ea9a4269a3a573fdb",`资源 ${sfDetailP010} 在 run manifests 中的 SourceRefs 不一致`,{p0:sfDetailP010}))(sfCopyParameter(input.descriptor.resourceKey)))
    }
    existing.sourceRefsHash = input.sourceRefsHash
  }
  existing.contextManifestHashes.add(input.manifestHash)
  existing.reasonCodes.add(input.reasonCode)
  input.map.set(input.descriptor.resourceKey, existing)
}

/** An imported Run retains the exact historical manifest, including its old
 * local scope fingerprint. Re-prove its portable release/resource identity;
 * never rewrite that manifest or accept an arbitrary fingerprint mismatch. */
async function importedWorldManifestMatchesV1(input: {
  restored: Awaited<ReturnType<typeof readContextGatewayManifestV3ForAttemptV1>>
  sourceScope: FrozenResourceScopeV1
}): Promise<boolean> {
  const {manifest, snapshot} = input.restored
  const receipt = snapshot.projection.terminalReceiptHash
  if (snapshot.projection.state !== 'completed' || !receipt) return false
  const importedAt = snapshot.events.findIndex(event => event.type === 'verification.staled'
    && event.payload.reason === 'project-import-scope-rebound'
    && event.payload.previousReceiptHash === receipt)
  const assembledAt = snapshot.events.findIndex(event => event.type === 'context.assembled'
    && event.payload.manifestHash === manifest.manifestHash)
  if (importedAt < 0 || assembledAt < 0 || assembledAt >= importedAt) return false
  const decisions = traceDecisions(manifest)
  if (!decisions.length || decisions.some(decision => decision.sourceKey !== 'worldRelease')) return false
  const historicalLocators = new Set<number | string>()
  for (const decision of decisions) {
    const descriptor = await descriptorForTrace({scope: input.sourceScope, resourceKey: decision.resourceKey})
    if (decision.revision !== descriptor.contentRevision
      || decision.contentHash !== descriptor.contentHash
      || decision.policyRevision !== descriptor.policyRevision
      || decision.policyHash !== descriptor.policyHash
      || decision.sourceRefs.length !== descriptor.sourceRefs.length) return false
    for (let index = 0; index < decision.sourceRefs.length; index += 1) {
      const {recordId, ...historical} = decision.sourceRefs[index]!
      const {recordId: _local, ...current} = descriptor.sourceRefs[index]!
      if (historical.table !== 'worldReleases' || !Number.isSafeInteger(recordId) || Number(recordId) < 1
        || await hashCanonicalValue(historical) !== await hashCanonicalValue(current)) return false
      historicalLocators.add(recordId)
    }
  }
  return historicalLocators.size === 1
}

export async function aggregateProductSourceManifestFromExactRunsV1(input: {
  scope: WorkspaceScope; sourcePlan: ProductSourcePlanV1; runContextManifests: LocalContextManifestAttemptV1[]; createdAt?: number
}): Promise<ProductSourceManifestV1> {
  await validateProductSourcePlanV1(input.sourcePlan)
  return await aggregateProductSourceManifestFromExactRuns(input) as ProductSourceManifestV1
}

export async function aggregateProductSourceManifestFromExactRuns(input: {
  scope: WorkspaceScope
  sourcePlan: ProductSourcePlan
  runContextManifests: LocalContextManifestAttemptV1[]
  createdAt?: number
}): Promise<ProductSourceManifest> {
  const plan = await validateProductSourcePlan(input.sourcePlan)
  if (!input.runContextManifests.length) fail('run-manifest', new SfProjectCopyText("/source_69a3d20e7c77c8be97925877",'发布 SourceManifest 至少需要一个真实 production Context Manifest'))
  const sourceScope = await resolveWorldReferenceResourceScope(plan.worldReference)
  const readBoundary = await resolveProductSourceReadBoundary(plan)
  const gatewaySession = await createContextGatewayToolSessionV1({
    scope: sourceScope,
    worldQueryAccess: readBoundary.worldQueryAccess,
    policy: plan.gatewayPolicy,
    allowedResourceKeys: readBoundary.allowedResourceKeys,
  })
  if (gatewaySession.policyHash !== plan.gatewayPolicyHash) fail('policy', new SfProjectCopyText("/source_22a857c889e000d927f11c0c",'冻结 Gateway policy 与 SourcePlan 不一致'))
  const permittedFingerprints = new Set([gatewaySession.scopeFingerprint])
  if (plan.version === 2 && readBoundary.worldQueryAccess) for (const slice of plan.exact.slices) {
    const session = await createContextGatewayToolSessionV1({ scope: sourceScope, worldQueryAccess: readBoundary.worldQueryAccess,
      policy: plan.gatewayPolicy, allowedResourceKeys: slice.resourceKeys })
    permittedFingerprints.add(session.scopeFingerprint)
  }
  const resourceMap = new Map<string, MutableResourceEvidenceV1>()
  const pointers = [...input.runContextManifests]
    .sort((left, right) => left.runId - right.runId || left.stepId.localeCompare(right.stepId) || left.attempt - right.attempt)
  const pointerKeys = new Set<string>()
  for (const pointer of pointers) {
    const pointerKey = `${pointer.runId}:${pointer.stepId}:${pointer.attempt}`
    if (pointerKeys.has(pointerKey)) fail('run-manifest', ((sfDetailP011)=>new SfProjectCopyText("/source_47d72b3c8dda1df8ffc996ef",`重复 Context Manifest attempt:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(pointerKey)))
    pointerKeys.add(pointerKey)
    assertHash(pointer.manifestHash, 'runContextManifest.manifestHash')
    const restored = await readContextGatewayManifestV3ForAttemptV1({
      scope: input.scope,
      runId: pointer.runId,
      stepId: pointer.stepId,
      attempt: pointer.attempt,
    })
    const manifest = restored.manifest
    const reboundScope = manifest.gateway.scopeFingerprint !== gatewaySession.scopeFingerprint
    const scopeRebound = manifest.gateway.scopeFingerprint !== gatewaySession.scopeFingerprint
      && plan.productType === 'ttrpg' && plan.version === 1
      && await (await import('./world-context-portability')).verifyImportedWorldContextBindingV1({
        snapshot: restored.snapshot,manifestHash: manifest.manifestHash,sourceScopeFingerprint: manifest.gateway.scopeFingerprint,
        worldReleaseUid: plan.worldReference.releaseUid,worldReleaseHash: plan.worldReference.releaseHash,
      })
    if (manifest.manifestHash !== pointer.manifestHash
      || manifest.gateway.policyHash !== plan.gatewayPolicyHash
      || (!permittedFingerprints.has(manifest.gateway.scopeFingerprint)
        && !(plan.productType === 'ttrpg' && plan.version === 1
          ? scopeRebound : await importedWorldManifestMatchesV1({restored, sourceScope})))) {
      fail('run-manifest-binding', ((sfDetailP012)=>new SfProjectCopyText("/source_20ad5e9c9ba3c42d9f432b30",`Run ${sfDetailP012} 未绑定 SourcePlan 的 release/policy`,{p0:sfDetailP012}))(sfCopyParameter(pointerKey)))
    }
    const decisions = traceDecisions(manifest).filter(decision => decision.sourceKey === 'worldRelease')
    const descriptors = readBoundary.worldQueryAccess
      ? await lookupContextResourceMetadataV1({
        provider: gatewaySession.providers.find(binding => binding.source.key === 'worldRelease')!.provider,
        scope: sourceScope,
        resourceKeys: decisions.map(decision => decision.resourceKey),
      }) : null
    for (const decision of decisions) {
      const descriptor = descriptors
        ? descriptors.get(decision.resourceKey) ?? fail('permission', ((sfDetailP013,sfDetailP1)=>new SfProjectCopyText("/source_3ff0e5725b611a3c82d3ddf3",`Run ${sfDetailP013} 的资源在冻结授权下不可用:${sfDetailP1}`,{p0:sfDetailP013,p1:sfDetailP1}))(sfCopyParameter(pointerKey),sfCopyParameter(decision.resourceKey)))
        : await descriptorForTrace({ scope: sourceScope, resourceKey: decision.resourceKey })
      if (scopeRebound) {
        const portableRefs = (refs: typeof decision.sourceRefs) => refs.map(({ recordId: _localLocator,...ref }) => ref)
        if (decision.sourceRefs.some(ref => ref.table !== 'worldReleases' || ref.revision !== plan.worldReference.releaseUid)
          || await hashCanonicalValue(portableRefs(decision.sourceRefs)) !== await hashCanonicalValue(portableRefs(descriptor.sourceRefs))) {
          fail('run-manifest-binding', new SfProjectCopyText("/source_c1d98897c9e2409492a21439",'导入的世界读取 SourceRefs 与实际冻结版本不一致'))
        }
      }
      if (!resourceAllowed(plan, descriptor) || !plan.permission.allowedDepths.includes(decision.depth)) {
        fail('permission', ((sfDetailP014,sfDetailP12)=>new SfProjectCopyText("/source_2b1fcc6c965842b6e1642d7c",`Run ${sfDetailP014} 越过 SourcePlan 读取 ${sfDetailP12}`,{p0:sfDetailP014,p1:sfDetailP12}))(sfCopyParameter(pointerKey),sfCopyParameter(decision.resourceKey)))
      }
      if (descriptor.contentHash !== decision.contentHash) fail('resource-drift', ((sfDetailP015)=>new SfProjectCopyText("/source_057d2b748d85bb0ad8710f0a",`${sfDetailP015} contentHash 与冻结 release 不一致`,{p0:sfDetailP015}))(sfCopyParameter(decision.resourceKey)))
      addDecision({
        map: resourceMap,
        descriptor,
        status: 'matched',
        depth: decision.depth,
        contentHash: decision.contentHash,
        // Preserve historical manifests; normalize only verified imported refs.
        sourceRefsHash: plan.version === 2 ? await portableWorldSourceRefsHashV2(decision.sourceRefs)
          : await hashCanonicalValue(reboundScope ? descriptor.sourceRefs : decision.sourceRefs),
        manifestHash: manifest.manifestHash,
        reasonCode: decision.reason,
      })
    }
    // Per-resource omissions may cover the entire unread release and would
    // make a product manifest grow with world size. Requirement outcomes below
    // preserve omission/insufficiency semantics; `resources` is intentionally
    // an exact ledger of resources actually read by production runs.
  }
  const resources: ProductSourceManifestResourceV1[] = [...resourceMap.values()]
    .map(item => ({
      resourceKey: item.descriptor.resourceKey,
      area: item.descriptor.worldSemantic!.area,
      resourceKind: item.descriptor.worldSemantic!.resourceKind,
      status: item.status,
      depths: [...item.depths].sort(),
      contentHashes: [...item.contentHashes].sort(),
      sourceRefsHash: item.sourceRefsHash,
      contextManifestHashes: [...item.contextManifestHashes].sort(),
      reasonCodes: [...item.reasonCodes].sort(),
    }))
    .sort((left, right) => left.resourceKey.localeCompare(right.resourceKey))
  const matchedDescriptors = [...resourceMap.values()]
    .filter(item => item.status === 'matched')
    .map(item => item.descriptor)
  const requirementOutcomes = plan.requirements.map((requirement, index) => {
    if (requirement.status !== 'matched') {
      return {
        requirementKey: requirement.key,
        status: requirement.status,
        evidenceResourceKeys: [] as string[],
        reasonCodes: [...requirement.reasonCodes],
      }
    }
    const exactRequired = plan.version === 2 && (requirement.level === 'stable-required'
      || (requirement.level === 'conditional' && requirement.condition?.active))
      ? plan.exact.requirements[index]!.requiredResourceKeys : null
    const evidence = matchedDescriptors.filter(descriptor => exactRequired
      ? exactRequired.includes(descriptor.resourceKey) : requirementMatches(requirement, descriptor))
      .map(item => item.resourceKey).sort()
    const status: WorldRequirementStatusV1 = evidence.length === 0
      ? 'omitted'
      : evidence.length < (exactRequired?.length ?? requirement.minimumResources)
        ? 'insufficient'
        : 'matched'
    return {
      requirementKey: requirement.key,
      status,
      evidenceResourceKeys: evidence,
      reasonCodes: status === 'matched' ? ['actual-run-read']
        : status === 'omitted' ? ['catalog-match-never-read'] : ['actual-read-below-minimum'],
    }
  })
  const requiredFailure = plan.requirements.some(requirement => requirement.level === 'stable-required'
    && requirementOutcomes.find(item => item.requirementKey === requirement.key)?.status !== 'matched')
  if (requiredFailure) fail('required-source-evidence', new SfProjectCopyText("/source_9686338b4e971098d1bc2bbe",'正式发布缺少稳定必读世界资源的真实 run 读取证据'))
  if (plan.requirements.some((requirement, index) =>
    isBlockingConditionalV1(plan, requirement) && requirementOutcomes[index].status !== 'matched')) {
    fail('required-source-evidence', new SfProjectCopyText("/source_b5e7aafcf3d97b44e3ed12ba",'正式发布缺少已激活条件所需的世界资源真实读取证据'))
  }
  const statuses: WorldRequirementStatusV1[] = ['matched', 'missing', 'conflict', 'omitted', 'insufficient']
  const summary = Object.fromEntries(statuses.map(status => [
    status,
    requirementOutcomes.filter(item => item.status === status).length,
  ])) as ProductSourceManifestV1['summary']
  const base: Omit<ProductSourceManifestV1, 'manifestHash'> = {
    schema: 'storyforge.product-source-manifest', version: 1,
    productType: plan.productType,
    productInstanceKey: plan.productInstanceKey,
    worldReferenceHash: plan.worldReference.referenceHash,
    sourcePlanHash: plan.planHash,
    runContextManifests: pointers.map(({ runId: _localRunId, ...pointer }) => pointer)
      .sort((left, right) => left.manifestHash.localeCompare(right.manifestHash)
        || left.stepId.localeCompare(right.stepId) || left.attempt - right.attempt),
    requirementOutcomes,
    resources,
    summary,
    createdAt: input.createdAt ?? Date.now(),
  }
  if (plan.version === 2) {
    const body: Omit<ProductSourceManifestV2, 'manifestHash'> = { ...base, version: 2, exactEvidence: await exactManifestEvidenceV2(plan) }
    const manifest: ProductSourceManifestV2 = { ...body, manifestHash: await hashCanonicalValue(body) }
    await assertExactSourceManifestV2(plan, manifest)
    return manifest
  }
  return { ...base, manifestHash: await hashCanonicalValue(base) }
}

export async function validateProductSourceManifestV1(input: {
  sourceManifest: ProductSourceManifestV1; sourcePlan: ProductSourcePlanV1
}): Promise<ProductSourceManifestV1> {
  await validateProductSourcePlanV1(input.sourcePlan)
  return await validateProductSourceManifest(input) as ProductSourceManifestV1
}

export async function validateProductSourceManifest(input: {
  sourceManifest: ProductSourceManifest
  sourcePlan: ProductSourcePlan
}): Promise<ProductSourceManifest> {
  const plan = await validateProductSourcePlan(input.sourcePlan)
  const manifest = input.sourceManifest
  if (manifest.schema !== 'storyforge.product-source-manifest' || manifest.version !== plan.version
    || manifest.productType !== plan.productType || manifest.productInstanceKey !== plan.productInstanceKey
    || manifest.worldReferenceHash !== plan.worldReference.referenceHash
    || manifest.sourcePlanHash !== plan.planHash) {
    fail('source-manifest-contract', new SfProjectCopyText("/source_7cd1df8ac06c75a17ed609f0",'ProductSourceManifest 与 SourcePlan owner/hash 链不一致'))
  }
  assertHash(manifest.manifestHash, 'sourceManifest.manifestHash')
  const { manifestHash, ...body } = manifest
  if (await hashCanonicalValue(body) !== manifestHash) fail('source-manifest-hash', new SfProjectCopyText("/source_29adc4e4037a930a47c0590c",'ProductSourceManifest hash 不匹配'))
  const pointerKeys = new Set<string>()
  for (const pointer of manifest.runContextManifests) {
    const key = `${pointer.manifestHash}:${pointer.stepId}:${pointer.attempt}`
    if (!pointer.stepId.trim() || !Number.isSafeInteger(pointer.attempt) || pointer.attempt < 1
      || pointerKeys.has(key)) fail('source-manifest-pointer', new SfProjectCopyText("/source_e5e0e00d5c99454081e7cc0f",'ProductSourceManifest evidence pointer 非法或重复'))
    pointerKeys.add(key)
    assertHash(pointer.manifestHash, 'sourceManifest.pointer.manifestHash')
  }
  if (plan.version === 2 && manifest.version === 2) await assertExactSourceManifestV2(plan, manifest)
  return structuredClone(manifest)
}

export function productReleaseUidV1(input: {
  productType: UpperProductKindV1
  productInstanceKey: string
  releaseVersion: number
  releaseHash: string
}): string {
  assertStableKey(input.productInstanceKey, 'productInstanceKey')
  assertHash(input.releaseHash, 'releaseHash')
  if (!Number.isSafeInteger(input.releaseVersion) || input.releaseVersion < 1) fail('release-version', new SfProjectCopyText("/source_48cd56643684306a76923eb0",'releaseVersion 非法'))
  return `PR-${encodeURIComponent(input.productType)}-${encodeURIComponent(input.productInstanceKey)}-v${input.releaseVersion}-${input.releaseHash.slice(0, 24)}`
}

export async function createProductReleaseLineageV1(input: {
  productType: UpperProductKindV1
  productInstanceKey: string
  releaseUid: string
  releaseVersion: number
  releaseHash: string
  parentRelease: ProductReleaseLineageV1['parentRelease']
  worldReference: WorldReferenceV1 | WorldReferenceV2
  sourcePlan: ProductSourcePlan
  sourceManifest: ProductSourceManifest
  confirmedBrief: ConfirmedProductBriefV1
  build: ProductReleaseLineageV1['build']
  quality: ProductReleaseLineageV1['quality']
  compatibility: ProductReleaseLineageV1['compatibility']
  createdAt?: number
}): Promise<ProductReleaseLineageV1> {
  const plan = await validateProductSourcePlan(input.sourcePlan)
  await validatePortableWorldReference(input.worldReference)
  if (input.worldReference.referenceHash !== plan.worldReference.referenceHash) fail('lineage-chain', new SfProjectCopyText("/source_77a56591421db80b17cce62f",'lineage 与来源计划的世界引用不一致'))
  await assertProductSourcePurposeCurrentV1(plan, input.worldReference)
  await validateConfirmedProductBriefV1({ brief: input.confirmedBrief, sourcePlan: plan })
  await validateProductSourceManifest({ sourceManifest: input.sourceManifest, sourcePlan: plan })
  if (input.sourceManifest.sourcePlanHash !== plan.planHash
    || input.sourceManifest.worldReferenceHash !== plan.worldReference.referenceHash
    || input.sourceManifest.productType !== input.productType
    || input.sourceManifest.productInstanceKey !== input.productInstanceKey
    || input.confirmedBrief.productType !== input.productType
    || input.confirmedBrief.productInstanceKey !== input.productInstanceKey) {
    fail('lineage-chain', new SfProjectCopyText("/source_4c6154c042dd0c423bad14e5",'ProductRelease lineage 上游 owner/hash 链不一致'))
  }
  for (const hash of [input.releaseHash, input.sourceManifest.manifestHash,
    input.build.buildHash, ...input.quality.receiptHashes, ...input.compatibility.evidenceHashes]) assertHash(hash, new SfProjectCopyText("/source_65c65bd2b778174e845623cd",'lineage hash'))
  if (!input.quality.passed) fail('quality', new SfProjectCopyText("/source_4b22281fe61f0acc96ad5e27",'质量门未通过不能冻结 ProductRelease lineage'))
  if (!Number.isSafeInteger(input.releaseVersion) || input.releaseVersion < 1
    || !Number.isSafeInteger(input.compatibility.protocolVersion) || input.compatibility.protocolVersion < 1) {
    fail('lineage-version', new SfProjectCopyText("/source_b4578d8106e98d9b0d3916e2",'release/compatibility version 非法'))
  }
  if ((input.releaseVersion === 1) !== (input.parentRelease == null)) {
    fail('lineage-parent', new SfProjectCopyText("/source_80e3e935fe81f073a7ae4b87",'首版不得有 parent，后续版必须声明 parent'))
  }
  if (input.parentRelease) {
    assertHash(input.parentRelease.releaseHash, 'parent.releaseHash')
    if (input.compatibility.status === 'initial') fail('lineage-compatibility', new SfProjectCopyText("/source_c37a9179e791f436d7fb8359",'有父版本时 compatibility 不能是 initial'))
  } else if (input.compatibility.status !== 'initial') {
    fail('lineage-compatibility', new SfProjectCopyText("/source_121455c7766f6be51923542e",'首版 compatibility 必须是 initial'))
  }
  const base: Omit<ProductReleaseLineageV1, 'lineageHash'> = {
    schema: 'storyforge.product-release-lineage', version: 1,
    productType: input.productType,
    productInstanceKey: input.productInstanceKey,
    releaseUid: input.releaseUid,
    releaseVersion: input.releaseVersion,
    releaseHash: input.releaseHash,
    parentRelease: input.parentRelease,
    worldReferenceHash: input.worldReference.referenceHash,
    sourcePlanHash: plan.planHash,
    sourceManifestHash: input.sourceManifest.manifestHash,
    confirmedBriefHash: input.confirmedBrief.confirmationHash,
    build: { ...input.build },
    quality: { passed: true, receiptHashes: uniqueSorted(input.quality.receiptHashes) },
    compatibility: {
      ...input.compatibility,
      evidenceHashes: uniqueSorted(input.compatibility.evidenceHashes),
    },
    createdAt: input.createdAt ?? Date.now(),
  }
  return { ...base, lineageHash: await hashCanonicalValue(base) }
}

/** Runtime stage gate: only an immutable ProductRelease lineage can start. */
export async function validateProductReleaseLineageV1(value: ProductReleaseLineageV1): Promise<ProductReleaseLineageV1> {
  if (value.schema !== 'storyforge.product-release-lineage' || value.version !== 1) fail('lineage-contract', new SfProjectCopyText("/source_c220ff2f4bd785d6a844afbf",'ProductReleaseLineage 合同无效'))
  const { lineageHash, ...body } = value
  assertHash(lineageHash, 'lineageHash')
  if (await hashCanonicalValue(body) !== lineageHash || !value.quality.passed) fail('lineage-hash', new SfProjectCopyText("/source_27e829b48c3f68d9255e8c79",'ProductReleaseLineage hash/质量门无效'))
  return structuredClone(value)
}

export async function assertProductSourcePurposeCurrentV1(
  plan: ProductSourcePlan, currentReference = plan.worldReference,
) {
  if (currentReference.referenceHash !== plan.worldReference.referenceHash)
    fail('source-purpose', new SfProjectCopyText("/source_eee7da3c75ca7a19fd5ec6e1",'新动作的世界版本与来源计划不一致'))
  const scope = await resolveWorldReferenceResourceScope(currentReference)
  if (scope.worldId == null || scope.worldReleaseId == null) fail('source-purpose', new SfProjectCopyText("/source_e18738beabf446481b2c37d3",'缺少冻结世界 owner'))
  return revalidateWorldSourcePurposeV1({ worldReleaseId: scope.worldReleaseId,
    expectedProjectId: scope.projectId, expectedWorldId: scope.worldId, purpose: plan.productType, proof: plan.sourcePurpose })
}

export async function assertFormalProductProductionStartV1(input: {
  sourcePlan: ProductSourcePlan
  confirmedBrief: ConfirmedProductBriefV1
  authorStartRevision: number
}): Promise<void> {
  const plan = await validateProductSourcePlan(input.sourcePlan)
  await assertProductSourcePurposeCurrentV1(plan)
  await resolveProductSourceReadBoundary(plan)
  const brief = await validateConfirmedProductBriefV1({ brief: input.confirmedBrief, sourcePlan: plan })
  if (plan.readiness === 'blocked') fail('source-plan-blocked', new SfProjectCopyText("/source_e8d11bcaa2fb5dcf1394c04f",'SourcePlan 存在未解决的稳定必读缺口'))
  if (plan.requirements.some(requirement => isBlockingConditionalV1(plan, requirement) && requirement.status !== 'matched')) {
    fail('source-plan-blocked', new SfProjectCopyText("/source_07fcfd88c503681a5676a459",'SourcePlan 存在已激活条件的必读缺口'))
  }
  if (brief.authorStartRevision !== input.authorStartRevision) {
    fail('start-stale', new SfProjectCopyText("/source_5afb34b69b8ac581a35bc1cd",'用户开始授权 revision 已变化，必须重新确认 Brief/SourcePlan'))
  }
}
