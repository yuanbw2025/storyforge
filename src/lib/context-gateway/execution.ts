import { joinProjectCopyMessages, ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../i18n/registered-context'
import { verifiedResourcePresentationMetadataV1, verifiedResourceReadPresentationV1, verifyResourcePresentationEvidenceV1, type ResourcePresentationEvidenceV1 } from './resource-presentation'
import { formatGatewayResourceBlock, formatGatewayAdditionalBlock, formatGatewayOriginalBlock, formatGatewayPlanningGoal } from './context-text'
import type { ContextMaterialAllocationV2 } from '../types/agent-run'
import { createContextAccessPolicyForExecutionV2 } from './skill-policy'
import { ensureLocalNarrativeIndexV1 } from '../retrieval/retrieval'
import { prepareModelCapacityV1, serviceInputBudgetV1, type ModelCapacityV1 } from '../ai/model-capacity'
import type { AIConfig } from '../types'
import { estimateTokens } from '../ai/context-budget'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { AGENT_TOOL_SCHEMA_HASH_V1 } from '../agent/execution-binding'
import { runReadOnlyAgent, type AgentModelAdapter, type ReadOnlyAgentResult } from '../agent/runner'
import { assertProseTaskProfileV2, type AgentSkillDefinitionV1 } from '../agent/skill-registry'
import type { AgentToolResult } from '../agent/types'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { CONTEXT_SOURCES } from '../registry/context-sources'
import type {
  ContextPacketV1,
  ContextAccessPolicyV1,
  ContextResourceDescriptorV1,
  ContextSufficiencyObligationV1,
  ContextSufficiencyReportV1,
  ContextTimeRangeV1,
  FrozenResourceScopeV1,
  RetrievalDecisionV1,
  RetrievalQueryTraceV1,
  RetrievalTraceV1,
} from '../registry/types'
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from '../agent/run/owner-scope'
import {
  createContextGatewayContractSnapshotV1,
  createContextPacketV1,
  createContextSufficiencyReportV1,
  createRetrievalTraceV1,
  filterContextResourcePageV1,
  assertResourcePageV1,
} from './contracts'
import {
  inspectContextGatewayManifestFreshnessV1,
  verifyContextGatewayCandidateEvidenceV1,
  type ContextGatewaySourceSnapshotInputV1,
  type ContextGatewayToolTranscriptInputV1,
} from './attempt-evidence'
import {
  CONTEXT_SELECTOR_VERSION_V1,
  contextSelectorCategoryForKindV1,
  selectContextResourcesV1,
  type ContextSelectorResultV1,
} from './selector'
import {
  createContextGatewayToolSessionV1,
  MAX_SOURCE_CAPABILITIES_PER_RESOURCE,
  isContextGatewayResourceAllowedV1,
  settleContextGatewayTokensV1,
  type ContextGatewayProviderBindingV1,
  type ContextGatewayToolSessionV1,
} from './tool-session'
import {
  assertAgentSkillContextGatewayPolicyV1,
  contextGatewayAdditionalReadToolNamesForSkillV1,
  createContextAccessPolicyForExecutionV1,
  isContextGatewayRequiredForWriteTargetV1,
} from './skill-policy'

const CATALOG_PAGE_SIZE = 50
const MAX_CATALOG_PAGES = 20_000

export type ContextGatewayExecutionPathV1 =
  | 'deterministic-fast'
  | 'bounded-additional-read'
  | 'deterministic-fallback'

export interface ExecuteContextGatewayInputV1 {
  /** Captured request language; never an access-policy or source identity. */
  locale?: import('../../i18n/catalog').LangCode
  taskRequestV2?: { material: ContextMaterialAllocationV2 }
  modelConfig?: AIConfig
  skill: AgentSkillDefinitionV1
  scope: AgentRunOwnerScopeV1
  worldGroupId?: number | null
  chapterId?: number | null
  characterId?: number | null
  query?: string
  budgetTokens?: number
  mandatoryResourceKeys?: readonly string[]
  /** Mandatory whole-resource reads; supports aggregate resources with multiple source refs. */
  mandatoryFullResourceKeys?: readonly string[]
  /**
   * Mandatory target resources whose exact source value must be delivered.
   * This is a deterministic escalation for known edit targets, not an Agent
   * search shortcut; every key must also be declared mandatory.
   */
  mandatoryOriginalResourceKeys?: readonly string[]
  targetResourceKeys?: readonly string[]
  entityKeys?: readonly string[]
  storyArcKeys?: readonly string[]
  timeRange?: ContextTimeRangeV1
  /** Runtime narrowing only; callers cannot add kinds not declared by the Skill. */
  excludedResourceKinds?: readonly ContextResourceDescriptorV1['kind'][]
  /** Cross-product production may read an immutable WorldRelease instead of
   * the mutable current Work scope. The locator must still belong to scope. */
  resourceScope?: FrozenResourceScopeV1
  /** Adapter-frozen policy; validated as a narrowing of the Skill grant. */
  accessPolicyOverride?: ContextAccessPolicyV1
  /** Exact resource permission derived from ProductSourcePlan selectors. */
  allowedResourceKeys?: readonly string[]
  worldQueryAccess?: import('../types/world-query').WorldQueryAccessV1
  /** Deterministic adapter boundary; excludes a record and all field/aggregate resources. */
  excludedRecordResourceKeys?: readonly string[]
  /** Omit to disable extra planning calls while preserving deterministic selection. */
  additionalReadModel?: AgentModelAdapter
  additionalReadsEnabled?: boolean
  signal?: AbortSignal
}

export interface ContextGatewayExecutionV1 {
  modelBudget?: { capacity: ModelCapacityV1; inputBudget: number }
  version: 'context-gateway-execution-v1'
  path: ContextGatewayExecutionPathV1
  session: ContextGatewayToolSessionV1
  selector: ContextSelectorResultV1
  sufficiency: ContextSufficiencyReportV1
  retrievalTrace: RetrievalTraceV1
  contextPacket: ContextPacketV1
  sourceSnapshots: ContextGatewaySourceSnapshotInputV1[]
  /** Actual packet blocks by registered provider, for per-source manifest evidence. */
  sourceBlocks?: Array<{ sourceKey: string; content: string; contentHash: string; tokenCount: number }>
  toolTranscript: ContextGatewayToolTranscriptInputV1[]
  metrics: {
    catalogPages: number
    catalogResources: number
    deterministicResourceReads: number
    deterministicOriginalReadCalls: number
    additionalPlanningModelCalls: number
    additionalToolCalls: number
    additionalReadResources: number
    retrievedTokens: number
    stopReason: string
  }
}

export class ContextGatewayExecutionErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[context-gateway-execution:${code}] `)
    this.name = 'ContextGatewayExecutionErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new ContextGatewayExecutionErrorV1(code, message)
}

function frozenScope(input: ExecuteContextGatewayInputV1): FrozenResourceScopeV1 {
  if (input.resourceScope) {
    if (input.resourceScope.runtimeActorKey !== undefined && (input.resourceScope.productRuntimeSessionId == null
      || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(input.resourceScope.runtimeActorKey))) {
      fail('resource-scope', new SfProjectCopyText("/source_cb5e195dc7d80c6b8344088d",'runtimeActorKey 必须绑定明确 instance'))
    }
    if (input.resourceScope.projectId !== input.scope.projectId
      || (input.resourceScope.worldId != null && input.resourceScope.worldId !== input.scope.worldId)
      || (input.resourceScope.workId != null && input.resourceScope.workId !== input.scope.workId)
      || (input.resourceScope.productRuntimeSessionId != null
        && (!Number.isSafeInteger(input.resourceScope.productRuntimeSessionId)
          || input.resourceScope.productRuntimeSessionId < 1))) {
      fail('resource-scope', new SfProjectCopyText("/source_78fa7896d18e903024248958",'冻结资源 scope 不属于当前 AgentRunOwnerScopeV1'))
    }
    return { ...input.resourceScope }
  }
  return {
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    worldGroupId: input.worldGroupId ?? null,
    ...(input.chapterId == null ? {} : { chapterId: input.chapterId }),
    ...(input.characterId === undefined ? {} : { characterId: input.characterId }),
  }
}

function narrowedAccessPolicy(input: ExecuteContextGatewayInputV1, materialPolicy?: ContextAccessPolicyV1): ContextAccessPolicyV1 {
  const declared = materialPolicy ?? createContextAccessPolicyForExecutionV1(input.skill, input.excludedResourceKinds)
  const override = input.accessPolicyOverride
  if (!override) return declared
  const subset = <T>(values: readonly T[], allowed: readonly T[]) => values.every(value => allowed.includes(value))
  if (!subset(override.allowedSourceKeys, declared.allowedSourceKeys)
    || !subset(override.mandatorySourceKeys, override.allowedSourceKeys)
    || !subset(override.allowedResourceKinds, declared.allowedResourceKinds)
    || !subset(override.allowedDepths, declared.allowedDepths)
    || override.selectorPolicyId !== declared.selectorPolicyId
    || override.maxReadCalls > declared.maxReadCalls
    || (override.allowOriginalRead && !declared.allowOriginalRead)
    || override.candidateAccess !== 'forbidden') {
    fail('policy-override', new SfProjectCopyText("/source_2023478173421929d3bfcfdf",'SourcePlan policy 超出 Agent Skill 的静态权限'))
  }
  return structuredClone(override)
}

function hardFailure(report: ContextSufficiencyReportV1): ContextSufficiencyObligationV1 | undefined {
  return report.obligations.find(item => item.required && (item.status === 'missing' || item.status === 'conflicted'))
}

async function collectCatalog(session: ContextGatewayToolSessionV1): Promise<{
  descriptors: ContextResourceDescriptorV1[]
  omitted: Array<{ resourceKey: string; sourceKey: string; reasonCode: string; tokenEstimate: number }>
  pages: number
}> {
  const descriptors: ContextResourceDescriptorV1[] = []
  const omitted: Array<{ resourceKey: string; sourceKey: string; reasonCode: string; tokenEstimate: number }> = []
  const keys = new Set<string>()
  let pages = 0
  for (const binding of session.providers) {
    const kinds = session.policy.allowedResourceKinds.filter(kind => binding.provider.kinds.includes(kind))
    if (!kinds.length) continue
    let cursor: string | undefined
    do {
      if (++pages > MAX_CATALOG_PAGES) fail('catalog-page-budget', ((sfDetailP0)=>new SfProjectCopyText("/source_d508a1878da5713eb0d36379",`目录超过 ${sfDetailP0} 页，拒绝静默截断`,{p0:sfDetailP0}))(sfCopyParameter(MAX_CATALOG_PAGES)))
      const raw = await binding.provider.listMetadata({
        scope: session.scope,
        locale: session.locale,
        kinds,
        limit: CATALOG_PAGE_SIZE,
        cursor,
      })
      const page = filterContextResourcePageV1({
        page: assertResourcePageV1({
          page: raw,
          source: binding.source,
          expectedScopeFingerprint: session.scopeFingerprint,
          maxItems: CATALOG_PAGE_SIZE,
        }),
        policy: session.policy,
      })
      for (const descriptor of raw.items) {
        if (descriptor.automaticSelectionEnabled === false
          && session.policy.allowedResourceKinds.includes(descriptor.kind)
          && isContextGatewayResourceAllowedV1(session, descriptor.resourceKey)) {
          omitted.push({ resourceKey: descriptor.resourceKey, sourceKey: descriptor.sourceKey, reasonCode: 'author-disabled', tokenEstimate: descriptor.tokenEstimate.index ?? 0 })
        }
      }
      for (const descriptor of page.items) {
        if (!isContextGatewayResourceAllowedV1(session, descriptor.resourceKey)) {
          omitted.push({ resourceKey: descriptor.resourceKey, sourceKey: descriptor.sourceKey, reasonCode: 'adapter-resource-boundary', tokenEstimate: descriptor.tokenEstimate.index ?? 0 })
          continue
        }
        if (keys.has(descriptor.resourceKey)) fail('duplicate-resource', ((sfDetailP02)=>new SfProjectCopyText("/source_e042c376693fc4bf940b070a",`目录重复 ${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(descriptor.resourceKey)))
        keys.add(descriptor.resourceKey)
        descriptors.push(descriptor)
      }
      cursor = raw.nextCursor ?? undefined
    } while (cursor)
  }
  return {
    descriptors: descriptors.sort((left, right) => left.resourceKey.localeCompare(right.resourceKey)),
    omitted: omitted.sort((left, right) => left.resourceKey.localeCompare(right.resourceKey)),
    pages,
  }
}

function bindingFor(
  session: ContextGatewayToolSessionV1,
  sourceKey: string,
): ContextGatewayProviderBindingV1 {
  return session.providers.find(item => item.source.key === sourceKey)
    ?? fail('provider-missing', ((sfDetailP03)=>new SfProjectCopyText("/source_dd9e0418bdab260234402284",`资源来源 ${sfDetailP03} 不在冻结 Gateway session`,{p0:sfDetailP03}))(sfCopyParameter(sourceKey)))
}

function retrievalDecision(input: {
  decision: ContextSelectorResultV1['selected'][number]
  descriptor: ContextResourceDescriptorV1
  tokenCount: number
}): RetrievalDecisionV1 {
  return {
    resourceKey: input.decision.resourceKey,
    sourceKey: input.decision.sourceKey,
    reason: input.decision.reasonCodes.join('+'),
    depth: input.decision.depth,
    revision: input.decision.contentRevision,
    contentHash: input.decision.contentHash,
    policyRevision: input.decision.policyRevision,
    policyHash: input.decision.policyHash,
    sourceRefs: [...input.descriptor.sourceRefs],
    tokenCount: input.tokenCount,
  }
}

function timeBoundary(descriptor: ContextResourceDescriptorV1): number | string | null {
  return descriptor.timeRange?.start
    ?? descriptor.timeRange?.end
    ?? descriptor.scope.chapterId
    ?? null
}

function compareBoundary(left: number | string, right: number | string): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right
  return String(left).localeCompare(String(right), 'zh-CN', { numeric: true })
}

async function reconcileSufficiency(input: {
  selector: ContextSelectorResultV1
  descriptors: readonly ContextResourceDescriptorV1[]
  agentReads: readonly RetrievalDecisionV1[]
  readsAllowed: boolean
  assumptions?: readonly string[]
}): Promise<ContextSufficiencyReportV1> {
  const readKeys = new Set(input.agentReads.map(item => item.resourceKey))
  const descriptorByKey = new Map(input.descriptors.map(item => [item.resourceKey, item]))
  const additionalTokensByCategory = new Map<string, number>()
  for (const read of input.agentReads) {
    const descriptor = descriptorByKey.get(read.resourceKey)
    if (!descriptor) continue
    const category = contextSelectorCategoryForKindV1(descriptor.kind)
    additionalTokensByCategory.set(category, (additionalTokensByCategory.get(category) ?? 0) + read.tokenCount)
  }
  const temporal = input.descriptors
    .filter(item => timeBoundary(item) != null)
    .sort((left, right) => compareBoundary(timeBoundary(left)!, timeBoundary(right)!))
  const earliestKey = temporal[0]?.resourceKey
  const obligations = input.selector.sufficiency.obligations.map(obligation => {
    if (obligation.required || obligation.status !== 'missing') return obligation
    if (obligation.id.startsWith('category-quota:')) {
      const category = obligation.id.slice('category-quota:'.length)
      const budget = input.selector.categoryBudgets.find(item => item.category === category)
      const delivered = (budget?.selectedTokens ?? 0) + (additionalTokensByCategory.get(category) ?? 0)
      if (budget && delivered >= budget.targetTokens) {
        const evidence = input.agentReads
          .filter(read => contextSelectorCategoryForKindV1(descriptorByKey.get(read.resourceKey)!.kind) === category)
          .map(read => read.resourceKey)
        return {
          ...obligation,
          status: 'satisfied' as const,
          evidenceResourceKeys: [...new Set([...obligation.evidenceResourceKeys, ...evidence])].sort(),
          reasonCode: 'category-quota-delivered-with-agent-read',
        }
      }
    }
    if (obligation.id === 'early-anchor' && earliestKey && readKeys.has(earliestKey)) {
      return {
        ...obligation,
        status: 'satisfied' as const,
        evidenceResourceKeys: [earliestKey],
        reasonCode: 'early-anchor-delivered-with-agent-read',
      }
    }
    return obligation
  })
  return createContextSufficiencyReportV1({
    obligations,
    assumptions: [...input.selector.sufficiency.assumptions, ...(input.assumptions ?? [])],
    readsAllowed: input.readsAllowed,
  })
}

async function selectorWithSufficiency(
  selector: ContextSelectorResultV1,
  sufficiency: ContextSufficiencyReportV1,
): Promise<ContextSelectorResultV1> {
  const { selectorHash: _hash, ...body } = selector
  const next = { ...body, sufficiency }
  return { ...next, selectorHash: await hashCanonicalValue(next) }
}

function parseAgentRead(
  result: AgentToolResult,
  descriptors: ReadonlyMap<string, ContextResourceDescriptorV1>,
): { decision?: RetrievalDecisionV1; content?: string } {
  if (!result.ok || !result.meta.gateway) return {}
  const resourceKey = result.meta.gateway.resourceKeys[0]
  if (!resourceKey) return {}
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(result.content) as Record<string, unknown>
  } catch {
    fail('tool-result-json', ((sfDetailP04)=>new SfProjectCopyText("/source_fe3027d7c5839e535949c464",`${sfDetailP04} 返回非法 JSON`,{p0:sfDetailP04}))(sfCopyParameter(result.meta.toolName)))
  }
  if (result.meta.gateway.operation === 'original') {
    return { content: typeof parsed.content === 'string' ? parsed.content : undefined }
  }
  if (result.meta.gateway.operation !== 'read') return {}
  const descriptor = descriptors.get(resourceKey)
  if (!descriptor || !parsed.descriptor || typeof parsed.content !== 'string') {
    fail('tool-result-resource', ((sfDetailP05)=>new SfProjectCopyText("/source_7841961a35e3f4eae3386708",`工具结果 ${sfDetailP05} 与冻结目录不一致`,{p0:sfDetailP05}))(sfCopyParameter(resourceKey)))
  }
  const publicDescriptor = parsed.descriptor as Record<string, unknown>
  if (publicDescriptor.contentHash !== descriptor.contentHash
    || publicDescriptor.policyHash !== descriptor.policyHash) {
    fail('tool-result-descriptor', ((sfDetailP06)=>new SfProjectCopyText("/source_408d5d0a266a142809471dfb",`工具结果 ${sfDetailP06} 的 descriptor 已漂移`,{p0:sfDetailP06}))(sfCopyParameter(resourceKey)))
  }
  return {
    decision: {
      resourceKey,
      sourceKey: descriptor.sourceKey,
      reason: 'agent-additional-read',
      depth: parsed.depth as RetrievalDecisionV1['depth'],
      revision: descriptor.contentRevision,
      contentHash: descriptor.contentHash,
      policyRevision: descriptor.policyRevision,
      policyHash: descriptor.policyHash,
      sourceRefs: result.meta.gateway.sourceRefEvidence.map(item => item.sourceRef),
      tokenCount: estimateTokens(parsed.content),
    },
    content: parsed.content,
  }
}

async function validatedAgentRead(
  result: AgentToolResult,
  descriptors: ReadonlyMap<string, ContextResourceDescriptorV1>,
): Promise<{ decision?: RetrievalDecisionV1; content?: string }> {
  const parsed = parseAgentRead(result, descriptors)
  if (!parsed.content || result.meta.gateway?.operation !== 'read') return parsed
  const wire = JSON.parse(result.content) as Record<string, unknown>
  const descriptor = parsed.decision && descriptors.get(parsed.decision.resourceKey)
  if (Boolean(descriptor?.presentation) !== Boolean(wire.presentation)) fail('tool-result-presentation', 'I18N_RESOURCE_PRESENTATION_INTEGRITY')
  if (wire.presentation) {
    const evidence = wire.presentation as ResourcePresentationEvidenceV1
    if (evidence.metadata.metadataHash !== descriptor?.presentation?.metadataHash) fail('tool-result-presentation', 'I18N_RESOURCE_PRESENTATION_INTEGRITY')
    await verifyResourcePresentationEvidenceV1(evidence, parsed.content)
  }
  if (wire.contentHash !== await sha256Text(parsed.content)) fail('tool-result-hash', new SfProjectCopyText("/source_f974c9a09926b0cf5f881175",'追加读取正文 hash 不匹配'))
  return parsed
}

export async function executeContextGatewayV1(
  input: ExecuteContextGatewayInputV1,
): Promise<ContextGatewayExecutionV1> {
  const locale = input.locale ?? 'zh-CN'
  input = { ...input, locale }
  await prepareRegisteredContextLocale(locale)
  const t = registeredContextTranslator(locale)
  const proseTask = assertProseTaskProfileV2(input.skill)
  const materialPolicy = input.taskRequestV2 ? await createContextAccessPolicyForExecutionV2(input.skill, input.taskRequestV2.material, input.excludedResourceKinds) : undefined
  // A V2 chapter collects its finite selected material before preparing the
  // complete model request. Legacy fallback windows are not service evidence.
  const prepared = !materialPolicy && !proseTask && input.modelConfig ? await prepareModelCapacityV1(input.modelConfig) : undefined
  const physicalInput = prepared?.modelCapacity ? serviceInputBudgetV1(prepared.modelCapacity) : null
  const modelBudget = prepared?.modelCapacity && physicalInput != null ? {
    capacity: prepared.modelCapacity,
    inputBudget: physicalInput,
  } : undefined
  input = { ...input, ...(modelBudget ? { budgetTokens: modelBudget.inputBudget } : {}) }
  delete input.modelConfig
  const gatewayPolicy = assertAgentSkillContextGatewayPolicyV1(input.skill)
  const declaredAccessPolicy = narrowedAccessPolicy(input, materialPolicy)
  const accessPolicy = declaredAccessPolicy.retrievalBudgetMode === 'model-capacity' && modelBudget
    ? { ...declaredAccessPolicy, maxRetrievedTokens: modelBudget.inputBudget }
    : declaredAccessPolicy
  const indexScope = frozenScope(input)
  if (isWorkAgentRunScopeV1(input.scope) && accessPolicy.allowedResourceKinds.includes('chapter') && indexScope.worldReleaseId == null && indexScope.productRuntimeSessionId == null) {
    // Repair derived caches before opening the immutable catalog read session.
    await ensureLocalNarrativeIndexV1({ projectId: input.scope.projectId, scope: input.scope })
  }
  const session = await createContextGatewayToolSessionV1({
    scope: frozenScope(input),
    policy: accessPolicy,
    allowedResourceKeys: input.allowedResourceKeys,
    freezeProviderReads: true,
    locale,
    worldQueryAccess: input.worldQueryAccess,
    excludedRecordResourceKeys: input.excludedRecordResourceKeys,
  })
  const catalog = await collectCatalog(session)
  const selectionDescriptors = await Promise.all(catalog.descriptors.map(async descriptor => {
    const presentation = await verifiedResourcePresentationMetadataV1(descriptor, locale)
    return presentation ? { ...descriptor, tokenEstimate: presentation.tokenEstimate } : descriptor
  }))
  {
    // Quantities come from this frozen catalog, including its actual reference
    // and framing metadata. This is a local collection forecast, not a model
    // window or a replacement project quota. Provider guards/scope stay exact.
    const collectionTokens = catalog.descriptors.reduce((sum, descriptor) => sum
      + Math.max(0, ...Object.values(descriptor.tokenEstimate).filter((value): value is number => typeof value === 'number'))
      + estimateTokens(canonicalStringify(descriptor)), 0)
    if (!Number.isSafeInteger(collectionTokens)) fail('material-size', new SfProjectCopyText("/source_6600fe13c284d999744a34f8",'当前资料量无法可靠计数，请保留来源。'))
    // Reading quantity is not part of permission identity. Keep the exact
    // frozen SourcePlan policy/hash; token hints no longer constrain delivery.
    input = { ...input, budgetTokens: Math.max(1, collectionTokens) }
  }
  const readsAllowed = input.additionalReadsEnabled !== false
    && input.additionalReadModel != null
    && gatewayPolicy.additionalReadToolNames.length > 0
  let selector = await selectContextResourcesV1({
    taskKind: input.skill.contextTaskKind,
    accessPolicy: session.policy,
    scope: session.scope,
    descriptors: selectionDescriptors,
    budgetTokens: input.budgetTokens ?? Math.max(1, session.policy.maxRetrievedTokens),
    mandatoryResourceKeys: input.mandatoryResourceKeys,
    mandatoryFullResourceKeys: input.mandatoryFullResourceKeys,
    mandatoryOriginalResourceKeys: input.mandatoryOriginalResourceKeys,
    targetResourceKeys: input.targetResourceKeys,
    entityKeys: input.entityKeys,
    storyArcKeys: input.storyArcKeys,
    timeRange: input.timeRange,
    query: input.query,
    readsAllowed,
  })
  const initialHardFailure = hardFailure(selector.sufficiency)
  if (initialHardFailure) {
    const omission = [...selector.omitted, ...catalog.omitted].find(item => initialHardFailure.id.endsWith(item.resourceKey))
    fail('hard-sufficiency', joinProjectCopyMessages([
      initialHardFailure.id,
      initialHardFailure.reasonCode,
      omission ? `omitted=${omission.reasonCode}` : '',
      omission?.reasonCode === 'author-disabled'
        ? new SfProjectCopyText('/source_a6c38b58e8154c92c520d2d5', '必读资料或其实际依赖已被作者停用；请在“资料与检索库”恢复启用，或明确调整本次任务后重新准备上下文。')
        : '',
    ].filter(Boolean), ':'))
  }

  const mandatoryInputKeys = new Set(input.mandatoryResourceKeys ?? [])
  const mandatoryOriginalKeys = new Set(input.mandatoryOriginalResourceKeys ?? [])
  for (const key of mandatoryOriginalKeys) {
    if (!mandatoryInputKeys.has(key)) {
      fail('original-not-mandatory', ((sfDetailP07)=>new SfProjectCopyText("/source_d37d28130103f68cd6d288e7",`原文定点读取必须同时声明 mandatory resource: ${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(key)))
    }
    if (!session.policy.allowOriginalRead || !session.policy.allowedDepths.includes('original')) {
      fail('original-forbidden', ((sfDetailP08)=>new SfProjectCopyText("/source_8bb79789535be382e805398d",`Skill 不允许原文定点读取: ${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(key)))
    }
  }

  const descriptorByKey = new Map(catalog.descriptors.map(item => [item.resourceKey, item]))
  const deterministicReads: RetrievalDecisionV1[] = []
  let deterministicOriginalReadCalls = 0
  const sourceSnapshots: ContextGatewaySourceSnapshotInputV1[] = []
  const packetBlocks: string[] = []
  const packetBlockSources: string[] = []
  const deterministicDecisions = [...selector.selected].sort((left, right) => (
    Number(mandatoryOriginalKeys.has(right.resourceKey))
    - Number(mandatoryOriginalKeys.has(left.resourceKey))
    || left.resourceKey.localeCompare(right.resourceKey)
  ))
  for (const decision of deterministicDecisions) {
    const descriptor = descriptorByKey.get(decision.resourceKey)
      ?? fail('selector-resource', ((sfDetailP09)=>new SfProjectCopyText("/source_b4e59b39ef16c27f933a0239",`选择结果缺少目录资源 ${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(decision.resourceKey)))
    const remaining = Math.max(1, session.policy.maxRetrievedTokens)
    const binding = bindingFor(session, decision.sourceKey)
    if (mandatoryOriginalKeys.has(decision.resourceKey)) {
      const refs = descriptor.sourceRefs
      if (!refs.length || !proseTask && refs.length > MAX_SOURCE_CAPABILITIES_PER_RESOURCE
        || new Set(refs.map(ref => canonicalStringify(ref))).size !== refs.length) {
        fail('mandatory-original-ambiguous', ((sfDetailP010)=>new SfProjectCopyText("/source_1aefc2a8b97761d1cd4fde89",`原文证据为空、重复或超过单资源引用上限: ${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(decision.resourceKey)))
      }
      const spans: Array<{ field: string; contentHash: string; text: string }> = []
      let settledTokens = 0
      for (const sourceRef of refs) {
        // As with deterministic full reads, these host-selected mandatory
        // reads do not spend the model's bounded additional-tool-call budget.
        // Count every physical span read separately; the 64-ref resource cap
        // and the shared retrieved-token budget still apply before delivery.
        deterministicOriginalReadCalls += 1
        const read = await binding.provider.readOriginal({ scope: session.scope, locale, resourceKey: decision.resourceKey,
          sourceRef, maxTokens: Math.max(1, session.policy.maxRetrievedTokens) })
        const exactHash = sourceRef.anchor?.quoteHash ?? sourceRef.contentHash
        if (descriptor.contentHash !== decision.contentHash || descriptor.policyHash !== decision.policyHash
          || read.descriptor.contentHash !== decision.contentHash || read.descriptor.policyHash !== decision.policyHash
          || canonicalStringify(read.sourceRef) !== canonicalStringify(sourceRef)
          || read.contentHash !== exactHash || read.contentHash !== await sha256Text(read.content)
          || read.tokenCount !== estimateTokens(read.content)) {
          fail('mandatory-original-incomplete', ((sfDetailP011)=>new SfProjectCopyText("/source_b2892f0778eff4ef74241472",`${sfDetailP011} 原文超出本轮预算或验签失败，拒绝静默截断`,{p0:sfDetailP011}))(sfCopyParameter(decision.resourceKey)))
        }
        settleContextGatewayTokensV1(session, read.tokenCount)
        settledTokens += read.tokenCount
        spans.push({ field: sourceRef.field, contentHash: read.contentHash, text: read.content })
      }
      // A multi-span resource is an evidence bundle, never a fabricated
      // contiguous quotation. Keep each exact string and ref separately.
      const authorSource = descriptor.worldSemantic?.authorSource
      const content = spans.length === 1 && !authorSource ? spans[0]!.text : canonicalStringify({
        schema: 'storyforge.original-evidence-bundle', version: 1, spans,
        ...(authorSource ? { authorSource } : {}),
      })
      const tokenCount = estimateTokens(content)
      settleContextGatewayTokensV1(session, Math.max(0, tokenCount - settledTokens))
      deterministicReads.push({ ...retrievalDecision({ decision, descriptor, tokenCount }), depth: 'original', sourceRefs: [...refs] })
      sourceSnapshots.push({ sourceKey: decision.sourceKey, resourceKey: decision.resourceKey, sourceRefs: [...refs], content })
      packetBlocks.push(formatGatewayResourceBlock({ kind: descriptor.kind, title: (await verifiedResourcePresentationMetadataV1(descriptor, locale))?.title ?? descriptor.title, depth: 'original', content }, t))
      packetBlockSources.push(decision.sourceKey)
      continue
    }
    if (decision.depth === 'original') {
      fail('original-not-declared', ((sfDetailP012)=>new SfProjectCopyText("/source_7ae81913b06b5ffc32ed4ead",`selector 返回了未声明的原文读取: ${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(decision.resourceKey)))
    }
    const read = await binding.provider.read({
      scope: session.scope,
      locale,
      resourceKey: decision.resourceKey,
      depth: decision.depth,
      maxTokens: remaining,
    })
    if (read.depth !== decision.depth
      || descriptor.contentHash !== decision.contentHash
      || descriptor.policyHash !== decision.policyHash
      || read.descriptor.contentHash !== decision.contentHash
      || read.descriptor.policyHash !== decision.policyHash
      || read.contentHash !== await sha256Text(read.content)
      || read.tokenCount !== estimateTokens(read.content)) {
      fail('deterministic-read-integrity', ((sfDetailP013)=>new SfProjectCopyText("/source_2ff47c27128172965dfc53f7",`${sfDetailP013} 在选择后发生漂移或正文验签失败`,{p0:sfDetailP013}))(sfCopyParameter(decision.resourceKey)))
    }
    const display = await verifiedResourceReadPresentationV1(read, locale, descriptor)
    if ((input.mandatoryFullResourceKeys?.includes(decision.resourceKey) || proseTask && decision.depth === 'full') && (read.depth !== 'full' || !display.complete)) {
      fail('mandatory-full-incomplete', ((sfDetailP014)=>new SfProjectCopyText("/source_478d645b162c7db9c046bc30",`${sfDetailP014} 完整资料超出检索或模型预算，拒绝静默截断`,{p0:sfDetailP014}))(sfCopyParameter(decision.resourceKey)))
    }
    settleContextGatewayTokensV1(session, display.tokenCount)
    deterministicReads.push(retrievalDecision({ decision, descriptor: read.descriptor, tokenCount: display.tokenCount }))
    sourceSnapshots.push({
      sourceKey: decision.sourceKey,
      resourceKey: decision.resourceKey,
      sourceRefs: read.descriptor.sourceRefs,
      content: display.content,
      ...(display.evidence ? { presentation: display.evidence } : {}),
    })
    packetBlocks.push(formatGatewayResourceBlock({ kind: read.descriptor.kind, title: display.title, depth: decision.depth, content: display.content }, t))
    packetBlockSources.push(decision.sourceKey)
  }

  const agentReads = new Map<string, RetrievalDecisionV1>()
  const deterministicReadKeys = new Set(deterministicReads.map(item => item.resourceKey))
  const toolTranscript: ContextGatewayToolTranscriptInputV1[] = []
  const queryTrace: RetrievalQueryTraceV1[] = []
  let planning: ReadOnlyAgentResult | null = null
  let path: ContextGatewayExecutionPathV1 = 'deterministic-fast'
  let stopReason = 'sufficient-with-deterministic-selection'
  let liveSufficiency = selector.sufficiency
  let callIndex = 0

  if (selector.sufficiency.additionalRead === 'needed' && readsAllowed) {
    path = 'bounded-additional-read'
    planning = await runReadOnlyAgent({
      locale,
      goal: formatGatewayPlanningGoal({ skill: input.skill.id, query: input.query, selected: selector.selected.map(item => item.resourceKey), missing: selector.sufficiency.obligations.filter(item => item.status === 'missing').map(item => item.id) }, t),
      context: {
        projectId: input.scope.projectId,
        scope: isWorkAgentRunScopeV1(input.scope) ? input.scope : undefined,
        worldGroupId: input.worldGroupId ?? null,
        contextGatewaySession: session,
      },
      model: input.additionalReadModel!,
      allowedToolNames: contextGatewayAdditionalReadToolNamesForSkillV1(input.skill),
      limits: {
        maxSteps: gatewayPolicy.maxPlanningSteps,
        maxToolCalls: gatewayPolicy.maxReadCalls,
        maxTotalTokens: gatewayPolicy.maxPlanningModelTokens,
        maxToolResultTokens: gatewayPolicy.maxRetrievedTokens,
        maxProtocolErrors: 1,
      },
      signal: input.signal,
      stopAfterToolBatch: async batch => {
        let evidenceCalls = 0
        let added = 0
        for (const item of batch.results) {
          const resourceKey = item.result.meta.gateway?.resourceKeys[0]
          toolTranscript.push({
            toolName: item.name,
            callIndex: callIndex++,
            ...(resourceKey ? { resourceKey } : {}),
            arguments: item.arguments,
            result: item.result,
          })
          if (item.result.meta.gateway?.operation === 'search' || item.result.meta.gateway?.operation === 'list') {
            queryTrace.push({
              query: item.name === 'search_context'
                ? String(item.arguments.query ?? '')
                : item.name === 'query_world_release' ? JSON.stringify(item.arguments) : '[catalog]',
              sourceKeys: [...item.result.meta.sourceKeys].sort(),
              resultResourceKeys: [...item.result.meta.gateway.resourceKeys],
              resultFingerprint: await hashCanonicalValue({
                tool: item.name,
                arguments: item.arguments,
                resourceKeys: item.result.meta.gateway.resourceKeys,
              }),
            })
          }
          if (item.result.meta.gateway?.operation === 'read') {
            evidenceCalls++
            const parsed = await validatedAgentRead(item.result, descriptorByKey)
            if (parsed.decision
              && !deterministicReadKeys.has(parsed.decision.resourceKey)
              && !agentReads.has(parsed.decision.resourceKey)) {
              agentReads.set(parsed.decision.resourceKey, parsed.decision)
              packetBlocks.push(formatGatewayAdditionalBlock({ key: parsed.decision.resourceKey, depth: parsed.decision.depth, content: parsed.content ?? '' }, t))
              packetBlockSources.push(parsed.decision.sourceKey)
              added++
            }
          } else if (item.result.meta.gateway?.operation === 'original' && item.result.ok) {
            packetBlocks.push(formatGatewayOriginalBlock({ key: resourceKey ?? 'unknown', content: (await validatedAgentRead(item.result, descriptorByKey)).content ?? '' }, t))
            const sourceKey = descriptorByKey.get(resourceKey ?? '')?.sourceKey
            if (!sourceKey) fail('packet-source', new SfProjectCopyText("/source_99d5cad418cc5597d4697dcc",'原文回查缺少已登记 Provider 身份'))
            packetBlockSources.push(sourceKey)
          }
        }
        liveSufficiency = await reconcileSufficiency({
          selector,
          descriptors: catalog.descriptors,
          agentReads: [...agentReads.values()],
          readsAllowed: true,
        })
        if (liveSufficiency.additionalRead === 'not-needed') return 'context-sufficient'
        if (evidenceCalls > 0 && added === 0) return 'context-read-no-new-evidence'
        return null
      },
    })
    stopReason = planning.status
    liveSufficiency = await reconcileSufficiency({
      selector,
      descriptors: catalog.descriptors,
      agentReads: [...agentReads.values()],
      readsAllowed: false,
      ...(liveSufficiency.additionalRead === 'needed'
        ? { assumptions: [`additional-read-stopped:${planning.status}`] }
        : {}),
    })
  } else if (selector.sufficiency.additionalRead !== 'not-needed') {
    path = 'deterministic-fallback'
    stopReason = readsAllowed ? 'additional-read-not-needed-state-invalid' : 'additional-reads-disabled'
    liveSufficiency = await reconcileSufficiency({
      selector,
      descriptors: catalog.descriptors,
      agentReads: [],
      readsAllowed: false,
      assumptions: ['additional-reads-disabled'],
    })
  }
  if (hardFailure(liveSufficiency)) fail('hard-sufficiency-after-read', new SfProjectCopyText("/source_9fffbf5af4e7b4d394eee273",'追加读取后仍有硬缺失或冲突'))
  selector = await selectorWithSufficiency(selector, liveSufficiency)

  const mandatoryKeys = new Set(selector.selected.filter(item => item.hardRequirement).map(item => item.resourceKey))
  const retrievalTrace = await createRetrievalTraceV1({
    catalogVersion: selector.inventoryHash,
    selectorPolicyId: selector.selectorPolicyId,
    mandatory: deterministicReads.filter(item => mandatoryKeys.has(item.resourceKey)),
    autoSelected: deterministicReads.filter(item => !mandatoryKeys.has(item.resourceKey)),
    agentReads: [...agentReads.values()].sort((left, right) => left.resourceKey.localeCompare(right.resourceKey)),
    omitted: [...catalog.omitted, ...selector.omitted.map(item => ({
      resourceKey: item.resourceKey,
      sourceKey: item.sourceKey,
      reasonCode: item.reasonCode,
      tokenEstimate: item.estimatedTokens,
    }))],
    queries: queryTrace,
    fallbackUsed: path === 'deterministic-fallback',
  })
  const providerSources = CONTEXT_SOURCES.filter(source => accessPolicy.allowedSourceKeys.includes(source.key))
  const contract = await createContextGatewayContractSnapshotV1({
    policy: session.policy,
    sources: providerSources,
    gatewayVersion: 'context-gateway-execution-v2-original-bundles',
    selectorVersion: CONTEXT_SELECTOR_VERSION_V1,
    sufficiencyObligationsVersion: 'context-sufficiency-v1',
    toolSchemaHash: AGENT_TOOL_SCHEMA_HASH_V1,
    normalizationVersion: 'context-gateway-execution-v2-original-bundles',
  })
  const content = packetBlocks.join('\n\n')
  for (const assertCurrent of session.readSessionGuards ?? []) await assertCurrent()
  const contextPacket = await createContextPacketV1({
    scopeFingerprint: session.scopeFingerprint,
    gatewayVersionHash: contract.gateway.versionHash,
    policyHash: session.policyHash,
    sufficiencyReportHash: liveSufficiency.reportHash,
    retrievalTraceHash: retrievalTrace.traceHash,
    content,
    sourceRefs: [...deterministicReads, ...agentReads.values()].flatMap(item => item.sourceRefs),
  })
  const groupedBlocks = new Map<string, string[]>()
  for (const [index, block] of packetBlocks.entries()) {
    const sourceKey = packetBlockSources[index]
    if (!sourceKey) fail('packet-source', new SfProjectCopyText("/source_3681291b16281ff4d982494c",'实际 packet block 缺少已登记 Provider 身份'))
    groupedBlocks.set(sourceKey, [...groupedBlocks.get(sourceKey) ?? [], block])
  }
  const sourceBlocks = await Promise.all([...groupedBlocks].map(async ([sourceKey, blocks]) => {
    const text = blocks.join('\n\n')
    return { sourceKey, content: text, contentHash: await sha256Text(text), tokenCount: estimateTokens(text) }
  }))
  // Grouping can shift estimator rounding by a few tokens. Preserve the exact
  // whole-packet total used by the request budget and manifest contract.
  const estimatedTotal = sourceBlocks.reduce((sum, block) => sum + block.tokenCount, 0)
  const largest = sourceBlocks.reduce((best, block) => !best || block.tokenCount > best.tokenCount ? block : best, undefined as typeof sourceBlocks[number] | undefined)
  if (largest) largest.tokenCount += contextPacket.tokenCount - estimatedTotal
  if (sourceBlocks.some(block => block.tokenCount < 0)) fail('packet-source-tokens', new SfProjectCopyText("/source_37f63c5a8048755a4f0d51fa",'Provider token accounting 超出实际 packet'))
  return {
    version: 'context-gateway-execution-v1',
    path,
    session,
    selector,
    sufficiency: liveSufficiency,
    retrievalTrace,
    contextPacket,
    sourceSnapshots,
    sourceBlocks,
    toolTranscript,
    metrics: {
      catalogPages: catalog.pages,
      catalogResources: catalog.descriptors.length,
      deterministicResourceReads: deterministicReads.length,
      deterministicOriginalReadCalls,
      additionalPlanningModelCalls: planning?.steps ?? 0,
      additionalToolCalls: planning?.toolCalls ?? 0,
      additionalReadResources: agentReads.size,
      retrievedTokens: session.usage.retrievedTokens,
      stopReason,
    },
  }
}

export async function assertContextGatewayCandidateAdoptableV1(input: {
  skill: AgentSkillDefinitionV1
  writeTarget?: string
  scope: AgentRunOwnerScopeV1
  worldGroupId?: number | null
  chapterId?: number | null
  characterId?: number | null
  runId: number
  stepId: string
  attempt: number
  candidateHash: string
  contextManifestHash?: string
  sourceGeneration?: number
  excludedResourceKinds?: readonly ContextResourceDescriptorV1['kind'][]
}): Promise<{ mode: 'registry-context' } | { mode: 'required'; manifestHash: string; freshnessHash: string }> {
  if (!isContextGatewayRequiredForWriteTargetV1(input.skill, input.writeTarget)) {
    return { mode: 'registry-context' }
  }
  if (!input.contextManifestHash) fail('candidate-manifest-required', ((sfDetailP015)=>new SfProjectCopyText("/source_bbc53e156e7e280cae15740b",`Skill ${sfDetailP015} 的候选缺少 ContextManifestV3`,{p0:sfDetailP015}))(sfCopyParameter(input.skill.id)))
  const verified = await verifyContextGatewayCandidateEvidenceV1({
    scope: input.scope,
    runId: input.runId,
    stepId: input.stepId,
    attempt: input.attempt,
    candidateHash: input.candidateHash,
    ...(input.sourceGeneration === undefined ? {} : { sourceGeneration: input.sourceGeneration }),
  })
  if (verified.manifest.manifestHash !== input.contextManifestHash) {
    fail('candidate-manifest-mismatch', new SfProjectCopyText("/source_024fc6b5f985e74dadee5a3f",'候选声明的 Context Manifest 与 exact evidence 不一致'))
  }
  const session = await createContextGatewayToolSessionV1({
    scope: {
      projectId: input.scope.projectId,
      worldId: input.scope.worldId,
      workId: input.scope.workId,
      worldGroupId: input.worldGroupId ?? null,
      ...(input.chapterId == null ? {} : { chapterId: input.chapterId }),
      ...(input.characterId === undefined ? {} : { characterId: input.characterId }),
    },
    policy: createContextAccessPolicyForExecutionV1(input.skill, input.excludedResourceKinds),
  })
  const freshness = await inspectContextGatewayManifestFreshnessV1({ manifest: verified.manifest, session })
  if (freshness.status !== 'fresh') fail('candidate-context-stale', freshness.reasonCodes.join(','))
  return {
    mode: 'required',
    manifestHash: verified.manifest.manifestHash,
    freshnessHash: freshness.reportHash,
  }
}
