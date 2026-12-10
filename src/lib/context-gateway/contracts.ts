import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { estimateTokens } from '../ai/context-budget'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { hashCanonicalValue } from '../agent/run/hash'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { CONTEXT_RESOURCE_KINDS_V1 } from '../registry/types'
import type {
  AgentRunArtifactV1,
  ContextAccessPolicyV1,
  ContextGatewayContractSnapshotV1,
  ContextGatewayVersionV1,
  ContextPacketV1,
  ContextResourceDepthV1,
  ContextResourceDescriptorV1,
  ContextResourceKind,
  ContextSource,
  ContextSourceRefV1,
  ContextSufficiencyObligationV1,
  ContextSufficiencyReportV1,
  DomainOwnershipSpec,
  ResourcePageV1,
  RetrievalTraceV1,
} from '../registry/types'
import { assertExactRunArtifactBodySafeV1 } from '../memory/evidence-policy'

const HASH = /^[a-f0-9]{64}$/
const RESOURCE_KEY = /^[a-z][a-z0-9-]*:[^\s:]+(?::[^\s:]+)*$/
const KINDS: readonly ContextResourceKind[] = CONTEXT_RESOURCE_KINDS_V1
const DEPTHS: readonly ContextResourceDepthV1[] = ['index', 'summary', 'focused', 'full', 'original']

export class ContextGatewayContractError extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message)
    this.name = 'ContextGatewayContractError'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new ContextGatewayContractError(code, message)
}

function requireHash(value: string, field: string | SfProjectCopyFragment): void {
  if (!HASH.test(value)) fail('invalid-hash', ((sfDetailP0)=>new SfProjectCopyText("/source_e335149e693ed8d31dbfb621",`${sfDetailP0} 必须是 SHA-256 hash`,{p0:sfDetailP0}))(sfCopyParameter(field)))
}

function uniqueSorted<T extends string>(values: readonly T[], field: string | SfProjectCopyFragment): T[] {
  if (values.some(value => typeof value !== 'string' || !value)) fail('invalid-string', ((sfDetailP02)=>new SfProjectCopyText("/source_e86df623a41d39d4d5de6948",`${sfDetailP02} 含空值`,{p0:sfDetailP02}))(sfCopyParameter(field)))
  return [...new Set(values)].sort() as T[]
}

function assertExactKeys(value: object, allowed: readonly string[], label: string | SfProjectCopyFragment): void {
  const extra = Object.keys(value).filter(key => !allowed.includes(key))
  if (extra.length) fail('unknown-field', ((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_3009bd282bc25a1c689b1315",`${sfDetailP03} 含未知字段: ${sfDetailP1}`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(extra.join(','))))
}

function assertScope(scope: ContextResourceDescriptorV1['scope']): void {
  if (!Number.isSafeInteger(scope.projectId) || scope.projectId < 1) fail('invalid-scope', new SfProjectCopyText("/source_042786fbe6e981ff9ae279db",'projectId 非法'))
  for (const field of ['worldId', 'workId', 'chapterId', 'productRuntimeSessionId'] as const) {
    const value = scope[field]
    if (value != null && (!Number.isSafeInteger(value) || value < 1)) fail('invalid-scope', ((sfDetailP04)=>new SfProjectCopyText("/source_f0139d6d85787b7e92ce3086",`${sfDetailP04} 非法`,{p0:sfDetailP04}))(sfCopyParameter(field)))
  }
  if (scope.worldGroupId != null && (!Number.isSafeInteger(scope.worldGroupId) || scope.worldGroupId < 1)) {
    fail('invalid-scope', new SfProjectCopyText("/source_1b014f3266414771e5c1f331",'worldGroupId 非法'))
  }
  if (scope.worldReleaseId != null
    && (!Number.isSafeInteger(scope.worldReleaseId) || scope.worldReleaseId < 1)) {
    fail('invalid-scope', new SfProjectCopyText("/source_1155ccc4a70845d9da1e0f84",'worldReleaseId 非法'))
  }
  if (scope.worldReleaseHash != null) requireHash(scope.worldReleaseHash, 'scope.worldReleaseHash')
  if (scope.runtimeActorKey !== undefined && (scope.productRuntimeSessionId == null
    || typeof scope.runtimeActorKey !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(scope.runtimeActorKey))) {
    fail('invalid-scope', new SfProjectCopyText("/source_0fb9a60948231dd84705cba3",'runtimeActorKey 必须属于明确 instance 并使用合法稳定 key'))
  }
}

export function contextSourceRefOwnerV1(ref: ContextSourceRefV1): DomainOwnershipSpec {
  const spec = REGISTRY_BY_NAME.get(ref.table)
  if (!spec) fail('unregistered-table', ((sfDetailP05)=>new SfProjectCopyText("/source_a71591dff2b0e8b30b95dd64",`SourceRef 引用了未登记 PROJECT_TABLES 的表 ${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(ref.table)))
  if (!spec.domainOwner) fail('missing-owner', ((sfDetailP06)=>new SfProjectCopyText("/source_daf8b76c3d32984c880f716a",`表 ${sfDetailP06} 缺少 PROJECT_TABLES.domainOwner`,{p0:sfDetailP06}))(sfCopyParameter(ref.table)))
  return spec.domainOwner
}

export function assertContextSourceRefV1(ref: ContextSourceRefV1): void {
  contextSourceRefOwnerV1(ref)
  if ((typeof ref.recordId !== 'number' && typeof ref.recordId !== 'string') || ref.recordId === '') {
    fail('invalid-record-id', ((sfDetailP07)=>new SfProjectCopyText("/source_9f537d9f29f317714a718e87",`SourceRef ${sfDetailP07} recordId 非法`,{p0:sfDetailP07}))(sfCopyParameter(ref.table)))
  }
  if (!ref.field || (typeof ref.revision !== 'number' && typeof ref.revision !== 'string')) {
    fail('invalid-source-ref', ((sfDetailP08)=>new SfProjectCopyText("/source_9f03cbf32bebe767c41c5166",`SourceRef ${sfDetailP08} 缺少 field/revision`,{p0:sfDetailP08}))(sfCopyParameter(ref.table)))
  }
  requireHash(ref.contentHash, `${ref.table}.${ref.field}.contentHash`)
  if (ref.anchor) {
    if (!Number.isSafeInteger(ref.anchor.start) || !Number.isSafeInteger(ref.anchor.end)
      || ref.anchor.start < 0 || ref.anchor.end < ref.anchor.start) {
      fail('invalid-anchor', ((sfDetailP09,sfDetailP12)=>new SfProjectCopyText("/source_2b31922597eb9ba8a6fe33d7",`SourceRef ${sfDetailP09}.${sfDetailP12} anchor 非法`,{p0:sfDetailP09,p1:sfDetailP12}))(sfCopyParameter(ref.table),sfCopyParameter(ref.field)))
    }
    requireHash(ref.anchor.quoteHash, `${ref.table}.${ref.field}.anchor.quoteHash`)
  }
}

function assertOwnerScope(owner: DomainOwnershipSpec, descriptor: ContextResourceDescriptorV1): void {
  const allowed = owner.allowed
  if (allowed.includes('workspace')) return
  const matched = allowed.some(kind => (
    (kind === 'world' && descriptor.scope.worldId != null)
    || (kind === 'work' && descriptor.scope.workId != null)
    || kind === 'instance'
  ))
  if (!matched) fail('owner-scope-mismatch', ((sfDetailP010)=>new SfProjectCopyText("/source_8cec1d04da8eade983312c48",`${sfDetailP010} scope 不满足 PROJECT_TABLES owner`,{p0:sfDetailP010}))(sfCopyParameter(descriptor.resourceKey)))
}

export function assertContextResourceDescriptorV1(input: {
  descriptor: ContextResourceDescriptorV1
  source: ContextSource
}): void {
  const { descriptor, source } = input
  if (descriptor.version !== 1) fail('unsupported-descriptor', new SfProjectCopyText("/source_441e0d527eb10555a737ecb8",'只支持 ContextResourceDescriptorV1'))
  if (!RESOURCE_KEY.test(descriptor.resourceKey)) fail('invalid-resource-key', ((sfDetailP011)=>new SfProjectCopyText("/source_580c6fdeee069bbe08f35429",`resourceKey 非法: ${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(descriptor.resourceKey)))
  if (descriptor.sourceKey !== source.key) fail('source-mismatch', ((sfDetailP012)=>new SfProjectCopyText("/source_a6c1b5dfb70c9af1040ed7ad",`${sfDetailP012} sourceKey 与 Provider 挂载点不一致`,{p0:sfDetailP012}))(sfCopyParameter(descriptor.resourceKey)))
  if (!source.resources) fail('missing-provider', ((sfDetailP013)=>new SfProjectCopyText("/source_1042204194e01ed68690c75a",`CONTEXT_SOURCES.${sfDetailP013} 未挂 resource provider`,{p0:sfDetailP013}))(sfCopyParameter(source.key)))
  if (!KINDS.includes(descriptor.kind) || !source.resources.kinds.includes(descriptor.kind)) {
    fail('unregistered-kind', ((sfDetailP014,sfDetailP13)=>new SfProjectCopyText("/source_4ac65099b9e1f059f260b6a3",`${sfDetailP014} 未由 ${sfDetailP13} Provider 声明`,{p0:sfDetailP014,p1:sfDetailP13}))(sfCopyParameter(descriptor.kind),sfCopyParameter(source.key)))
  }
  if (!descriptor.title.trim() || descriptor.shortSummary.length > 800) {
    fail('invalid-metadata', ((sfDetailP015)=>new SfProjectCopyText("/source_56970bd128abd9d34ec787b6",`${sfDetailP015} metadata 非法`,{p0:sfDetailP015}))(sfCopyParameter(descriptor.resourceKey)))
  }
  if ((typeof descriptor.contentRevision !== 'number' && typeof descriptor.contentRevision !== 'string')
    || descriptor.contentRevision === ''
    || !Number.isSafeInteger(descriptor.policyRevision) || descriptor.policyRevision < 0) {
    fail('invalid-revision', ((sfDetailP016)=>new SfProjectCopyText("/source_35db478e19cf809f97015a75",`${sfDetailP016} content/policy revision 非法`,{p0:sfDetailP016}))(sfCopyParameter(descriptor.resourceKey)))
  }
  requireHash(descriptor.contentHash, sfCopyPath(["",".contentHash"],[sfCopyParameter(descriptor.resourceKey)]))
  requireHash(descriptor.policyHash, sfCopyPath(["",".policyHash"],[sfCopyParameter(descriptor.resourceKey)]))
  if (descriptor.automaticSelectionEnabled !== undefined && typeof descriptor.automaticSelectionEnabled !== 'boolean') {
    fail('invalid-selection-permission', ((sfDetailP017)=>new SfProjectCopyText("/source_a9605c9ca57a352a6a1e1c2d",`${sfDetailP017} automaticSelectionEnabled 必须为布尔值`,{p0:sfDetailP017}))(sfCopyParameter(descriptor.resourceKey)))
  }
  if ('content' in descriptor || 'body' in descriptor || 'original' in descriptor) {
    fail('metadata-body-leak', ((sfDetailP018)=>new SfProjectCopyText("/source_b7e8fb20c92f1cfc81accafc",`${sfDetailP018} 的 metadata 夹带正文`,{p0:sfDetailP018}))(sfCopyParameter(descriptor.resourceKey)))
  }
  assertScope(descriptor.scope)
  if (descriptor.worldSemantic) {
    if (!descriptor.worldSemantic.area.trim() || !descriptor.worldSemantic.resourceKind.trim()
      || !descriptor.worldSemantic.resourceCoordinate.trim()) {
      fail('invalid-world-semantic', ((sfDetailP019)=>new SfProjectCopyText("/source_d2d3d9ef5eb194af704d80fc",`${sfDetailP019} 世界语义身份非法`,{p0:sfDetailP019}))(sfCopyParameter(descriptor.resourceKey)))
    }
    const narrative = descriptor.worldSemantic.narrative
    const authorSource = descriptor.worldSemantic.authorSource
    if (authorSource && (descriptor.sourceKey !== 'worldRelease' || !narrative || !descriptor.scope.worldReleaseHash
      || Object.keys(authorSource).sort().join(',') !== 'sourceResourceKey,sourceRevision,title,version'
      || authorSource.version !== 1 || typeof authorSource.title !== 'string' || !authorSource.title.trim()
      || typeof authorSource.sourceResourceKey !== 'string' || !authorSource.sourceResourceKey.trim()
      || typeof authorSource.sourceRevision !== 'string' || !authorSource.sourceRevision.trim())) {
      fail('invalid-world-semantic', ((sfDetailP020)=>new SfProjectCopyText("/source_003ca16165ccd7cd6d54db71",`${sfDetailP020} 作者来源目录合同非法`,{p0:sfDetailP020}))(sfCopyParameter(descriptor.resourceKey)))
    }
    if (narrative && (descriptor.sourceKey !== 'worldRelease' || narrative.version !== 1
      || narrative.resolverVersion !== 'narrative-neutral-closure-v1'
      || !Array.isArray(narrative.requiredResourceKeys) || narrative.requiredResourceKeys.length > 500
      || new Set(narrative.requiredResourceKeys).size !== narrative.requiredResourceKeys.length
      || narrative.requiredResourceKeys.some(key => typeof key !== 'string' || !/^world-narrative:[a-f0-9]{64}$/.test(key))
      || (narrative.relationEndpoints !== null && (!Array.isArray(narrative.relationEndpoints)
        || narrative.relationEndpoints.length !== 2
        || narrative.relationEndpoints.some(key => !narrative.requiredResourceKeys.includes(key) && key !== descriptor.resourceKey))))) {
      fail('invalid-world-semantic', ((sfDetailP021)=>new SfProjectCopyText("/source_a25e18fa8809f7f6794d6e97",`${sfDetailP021} 叙事依赖合同非法`,{p0:sfDetailP021}))(sfCopyParameter(descriptor.resourceKey)))
    }
  }
  if (descriptor.sourceRefs.length === 0) fail('missing-source-ref', ((sfDetailP022)=>new SfProjectCopyText("/source_04c4b98b95308e0ef7ff7a33",`${sfDetailP022} 没有 Canon/source ref`,{p0:sfDetailP022}))(sfCopyParameter(descriptor.resourceKey)))
  for (const ref of descriptor.sourceRefs) {
    assertContextSourceRefV1(ref)
    assertOwnerScope(contextSourceRefOwnerV1(ref), descriptor)
  }
  if (descriptor.availableDepths.length === 0) fail('missing-depth', ((sfDetailP023)=>new SfProjectCopyText("/source_037bdd47bbd3daa1233cc2f3",`${sfDetailP023} 没有可读 depth`,{p0:sfDetailP023}))(sfCopyParameter(descriptor.resourceKey)))
  for (const depth of descriptor.availableDepths) {
    if (!DEPTHS.includes(depth)) fail('unregistered-depth', ((sfDetailP024)=>new SfProjectCopyText("/source_bc72f5c72d562f06f286d5ef",`未登记 depth: ${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(String(depth))))
    const estimate = descriptor.tokenEstimate[depth]
    if (estimate != null && (!Number.isSafeInteger(estimate) || estimate < 0)) {
      fail('invalid-token-estimate', ((sfDetailP025,sfDetailP14)=>new SfProjectCopyText("/source_b7d97319a7664997b3cd41d0",`${sfDetailP025}.${sfDetailP14} token estimate 非法`,{p0:sfDetailP025,p1:sfDetailP14}))(sfCopyParameter(descriptor.resourceKey),sfCopyParameter(depth)))
    }
  }
  if (descriptor.retrievalWeight != null
    && (!Number.isFinite(descriptor.retrievalWeight) || descriptor.retrievalWeight < 0.1 || descriptor.retrievalWeight > 5)) {
    fail('invalid-retrieval-weight', ((sfDetailP026)=>new SfProjectCopyText("/source_9146b9a4deab7f90c3063127",`${sfDetailP026} retrievalWeight 必须在 0.1..5`,{p0:sfDetailP026}))(sfCopyParameter(descriptor.resourceKey)))
  }
  if (descriptor.tokenCap != null
    && (!Number.isSafeInteger(descriptor.tokenCap) || descriptor.tokenCap < 100 || descriptor.tokenCap > 50_000)) {
    fail('invalid-token-cap', ((sfDetailP027)=>new SfProjectCopyText("/source_8aca93359ff9eda80eb7f1f4",`${sfDetailP027} tokenCap 必须在 100..50000`,{p0:sfDetailP027}))(sfCopyParameter(descriptor.resourceKey)))
  }
  for (const relation of descriptor.relations) {
    if (!RESOURCE_KEY.test(relation.targetResourceKey)) fail('invalid-relation', ((sfDetailP028)=>new SfProjectCopyText("/source_10aefe0ead84224e2241d288",`${sfDetailP028} 含非法关系目标`,{p0:sfDetailP028}))(sfCopyParameter(descriptor.resourceKey)))
  }
}

export function assertResourcePageV1(input: {
  page: ResourcePageV1
  source: ContextSource
  expectedScopeFingerprint: string
  maxItems: number
}): ResourcePageV1 {
  const { page, source } = input
  if (page.version !== 1) fail('unsupported-page', new SfProjectCopyText("/source_e5854679351fb4f241a5ecb6",'只支持 ResourcePageV1'))
  if (page.scopeFingerprint !== input.expectedScopeFingerprint) fail('scope-mismatch', new SfProjectCopyText("/source_d3685cdec35701f526c76287",'Provider 返回了其它 scope 的目录页'))
  if (page.items.length > input.maxItems) fail('page-overflow', new SfProjectCopyText("/source_de326bf01e03cd9dd3513039",'Provider 返回项目数超过请求 limit'))
  const keys = new Set<string>()
  for (const descriptor of page.items) {
    assertContextResourceDescriptorV1({ descriptor, source })
    if (keys.has(descriptor.resourceKey)) fail('duplicate-resource', ((sfDetailP029)=>new SfProjectCopyText("/source_872ec76ac9822b664a8aa7e3",`目录页重复 ${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(descriptor.resourceKey)))
    keys.add(descriptor.resourceKey)
  }
  return page
}

function providerSnapshot(sources: readonly ContextSource[]) {
  const providers = sources
    .filter((source): source is ContextSource & { resources: NonNullable<ContextSource['resources']> } => !!source.resources)
    .map(source => ({
      sourceKey: source.key,
      providerId: source.resources.providerId,
      providerVersion: source.resources.providerVersion,
      normalizationVersion: source.resources.normalizationVersion,
      kinds: uniqueSorted(source.resources.kinds, sfCopyPath(["",".resources.kinds"],[sfCopyParameter(source.key)])),
    }))
    .sort((left, right) => left.sourceKey.localeCompare(right.sourceKey))
  const providerIds = new Set<string>()
  for (const provider of providers) {
    if (!provider.providerId || !provider.providerVersion || !provider.normalizationVersion) {
      fail('invalid-provider', ((sfDetailP030)=>new SfProjectCopyText("/source_f80335bed02a9c79ff2e5b8f",`${sfDetailP030} Provider 缺少 id/version/normalization`,{p0:sfDetailP030}))(sfCopyParameter(provider.sourceKey)))
    }
    if (providerIds.has(provider.providerId)) fail('duplicate-provider', ((sfDetailP031)=>new SfProjectCopyText("/source_c97b59043ae8743b5aa6f95f",`Provider id 重复: ${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(provider.providerId)))
    providerIds.add(provider.providerId)
    for (const kind of provider.kinds) {
      if (!KINDS.includes(kind)) fail('unregistered-kind', ((sfDetailP032,sfDetailP15)=>new SfProjectCopyText("/source_e3f56cad661a1a28d2ca393f",`Provider ${sfDetailP032} 声明未知 kind ${sfDetailP15}`,{p0:sfDetailP032,p1:sfDetailP15}))(sfCopyParameter(provider.providerId),sfCopyParameter(kind)))
    }
  }
  return providers
}

/** Retrieval capacity varies per request; permission identity remains stable.
 * Snapshot hashes still bind the exact numeric allocation separately. */
export function contextAccessPolicyHashV1(policy: ContextAccessPolicyV1): Promise<string> {
  return hashCanonicalValue(policy.retrievalBudgetMode === 'model-capacity' ? { ...policy, maxRetrievedTokens: 0 } : policy)
}

export function normalizeContextAccessPolicyV1(
  policy: ContextAccessPolicyV1,
  sources: readonly ContextSource[],
): ContextAccessPolicyV1 {
  assertExactKeys(policy, [
    'version', 'policyId', 'mandatorySourceKeys', 'allowedSourceKeys', 'allowedResourceKinds',
    'allowedDepths', 'selectorPolicyId', 'maxReadCalls', 'maxRetrievedTokens', 'retrievalBudgetMode',
    'perKindMinimumTokens', 'allowOriginalRead', 'candidateAccess',
  ], 'ContextAccessPolicyV1')
  if (policy.retrievalBudgetMode !== undefined && policy.retrievalBudgetMode !== 'model-capacity') fail('invalid-policy', new SfProjectCopyText("/source_63c913bae8436df27d86ccf9",'retrievalBudgetMode 无效'))
  if (policy.version !== 'context-access-policy-v1') fail('unsupported-policy', new SfProjectCopyText("/source_ac70db806057dc008c9930a2",'只支持 ContextAccessPolicyV1'))
  if (policy.allowOriginalRead !== true && policy.allowOriginalRead !== false) {
    fail('invalid-policy', new SfProjectCopyText("/source_28890b7ace12292da9a5d1b3",'allowOriginalRead 必须是 boolean'))
  }
  if (policy.candidateAccess !== 'forbidden' && policy.candidateAccess !== 'explicit-resource-key-only') {
    fail('invalid-policy', new SfProjectCopyText("/source_c7758a21e9a6f7fbea22cba3",'candidateAccess 非法'))
  }
  const sourceByKey = new Map(sources.map(source => [source.key, source]))
  const allowedSourceKeys = uniqueSorted(policy.allowedSourceKeys, 'allowedSourceKeys')
  const mandatorySourceKeys = uniqueSorted(policy.mandatorySourceKeys, 'mandatorySourceKeys')
  for (const sourceKey of allowedSourceKeys) {
    const source = sourceByKey.get(sourceKey)
    if (!source) fail('unregistered-source', ((sfDetailP033)=>new SfProjectCopyText("/source_215a0d46d16ae35d94930521",`Policy 引用了未登记 CONTEXT_SOURCES: ${sfDetailP033}`,{p0:sfDetailP033}))(sfCopyParameter(sourceKey)))
    if (!source.resources) fail('missing-provider', ((sfDetailP034)=>new SfProjectCopyText("/source_ca3aad2063574886cf4b446f",`Policy source ${sfDetailP034} 未挂 Provider`,{p0:sfDetailP034}))(sfCopyParameter(sourceKey)))
  }
  if (mandatorySourceKeys.some(sourceKey => !allowedSourceKeys.includes(sourceKey))) {
    fail('mandatory-outside-policy', new SfProjectCopyText("/source_1092c86a3f1a7a013118c6c2",'mandatory source 必须属于 allowed source'))
  }
  const allowedKinds = uniqueSorted(policy.allowedResourceKinds, 'allowedResourceKinds')
  const providerKinds = new Set(allowedSourceKeys.flatMap(key => sourceByKey.get(key)!.resources!.kinds))
  for (const kind of allowedKinds) {
    if (!KINDS.includes(kind) || !providerKinds.has(kind)) fail('unregistered-kind', ((sfDetailP035)=>new SfProjectCopyText("/source_ad598c95f00699f9a6a22728",`Policy kind 未由允许的 Provider 提供: ${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(kind)))
  }
  const allowedDepths = uniqueSorted(policy.allowedDepths, 'allowedDepths')
  for (const depth of allowedDepths) if (!DEPTHS.includes(depth)) fail('unregistered-depth', ((sfDetailP036)=>new SfProjectCopyText("/source_9b85957178299a6bd8cfb1a3",`Policy depth 非法: ${sfDetailP036}`,{p0:sfDetailP036}))(sfCopyParameter(depth)))
  if (allowedDepths.includes('original') && !policy.allowOriginalRead) fail('original-forbidden', new SfProjectCopyText("/source_37956bc44987e153207c4e76",'禁止 original read 时不得声明 original depth'))
  if (!policy.policyId.trim() || !policy.selectorPolicyId.trim()) fail('invalid-policy', new SfProjectCopyText("/source_440e2914c2b5406739e405fc",'Policy id/selector version 不得为空'))
  if (!Number.isSafeInteger(policy.maxReadCalls) || policy.maxReadCalls < 0
    || !Number.isSafeInteger(policy.maxRetrievedTokens) || policy.maxRetrievedTokens < 0) {
    fail('invalid-budget', new SfProjectCopyText("/source_c776271e1755ddf05059a529",'Gateway read/token budget 非法'))
  }
  if (policy.perKindMinimumTokens) {
    for (const [kind, tokens] of Object.entries(policy.perKindMinimumTokens)) {
      if (!KINDS.includes(kind as ContextResourceKind)
        || !Number.isSafeInteger(tokens) || tokens! < 0) {
        fail('invalid-budget', ((sfDetailP037)=>new SfProjectCopyText("/source_8a1a0230dc1f51cb7e4f56f3",`perKindMinimumTokens.${sfDetailP037} 非法`,{p0:sfDetailP037}))(sfCopyParameter(kind)))
      }
    }
  }
  return {
    ...policy,
    mandatorySourceKeys,
    allowedSourceKeys,
    allowedResourceKinds: allowedKinds,
    allowedDepths,
    ...(policy.perKindMinimumTokens == null ? {} : {
      perKindMinimumTokens: Object.fromEntries(Object.entries(policy.perKindMinimumTokens)
        .sort(([left], [right]) => left.localeCompare(right))),
    }),
  }
}

export function isContextResourceDiscoverableV1(input: {
  descriptor: ContextResourceDescriptorV1
  policy: ContextAccessPolicyV1
  explicitResourceKey?: string
}): boolean {
  const { descriptor, policy } = input
  if (descriptor.automaticSelectionEnabled === false) return false
  if (!policy.allowedSourceKeys.includes(descriptor.sourceKey)
    || !policy.allowedResourceKinds.includes(descriptor.kind)) return false
  if (descriptor.authority !== 'candidate') return true
  return policy.candidateAccess === 'explicit-resource-key-only'
    && input.explicitResourceKey === descriptor.resourceKey
}

export function filterContextResourcePageV1(input: {
  page: ResourcePageV1
  policy: ContextAccessPolicyV1
  explicitResourceKey?: string
}): ResourcePageV1 {
  return {
    ...input.page,
    items: input.page.items.filter(descriptor => isContextResourceDiscoverableV1({
      descriptor,
      policy: input.policy,
      explicitResourceKey: input.explicitResourceKey,
    })),
  }
}

export function assertContextReadPermissionV1(input: {
  descriptor: ContextResourceDescriptorV1
  depth: ContextResourceDepthV1
  policy: ContextAccessPolicyV1
  explicitResourceKey?: string
}): void {
  if (input.descriptor.automaticSelectionEnabled === false) {
    fail('resource-forbidden', ((sfDetailP038)=>new SfProjectCopyText("/source_8fac6a3e457e234fb9ba6a06",`${sfDetailP038} 已被作者停用或依赖已停用；请在“资料与检索库”恢复启用后重试。`,{p0:sfDetailP038}))(sfCopyParameter(input.descriptor.resourceKey)))
  }
  if (!isContextResourceDiscoverableV1(input)) fail('resource-forbidden', ((sfDetailP039)=>new SfProjectCopyText("/source_b2becba47d57c98cc0101c9a",`${sfDetailP039} 不可发现或读取`,{p0:sfDetailP039}))(sfCopyParameter(input.descriptor.resourceKey)))
  if (!input.policy.allowedDepths.includes(input.depth) || !input.descriptor.availableDepths.includes(input.depth)) {
    fail('depth-forbidden', ((sfDetailP040,sfDetailP16)=>new SfProjectCopyText("/source_f86cf92dd67edac8023c7ed7",`${sfDetailP040} 不允许 depth ${sfDetailP16}`,{p0:sfDetailP040,p1:sfDetailP16}))(sfCopyParameter(input.descriptor.resourceKey),sfCopyParameter(input.depth)))
  }
  if (input.depth === 'original' && !input.policy.allowOriginalRead) fail('original-forbidden', new SfProjectCopyText("/source_d50a867f47e32510e4078bba",'Policy 禁止 original read'))
}

export async function createContextSufficiencyReportV1(input: {
  obligations: readonly ContextSufficiencyObligationV1[]
  assumptions?: readonly string[]
  readsAllowed: boolean
}): Promise<ContextSufficiencyReportV1> {
  const obligations = [...input.obligations]
    .map(obligation => {
      assertExactKeys(obligation, ['id', 'kind', 'required', 'status', 'evidenceResourceKeys', 'reasonCode'], 'ContextSufficiencyObligationV1')
      if (!obligation.id.trim() || !obligation.reasonCode.trim()) fail('invalid-obligation', new SfProjectCopyText("/source_4188671c8513adb0fb70a34e",'Sufficiency obligation 缺少 id/reasonCode'))
      if (!['mandatory-source', 'resource-kind', 'entity', 'time-boundary', 'conflict-check'].includes(obligation.kind)
        || !['satisfied', 'missing', 'conflicted', 'not-applicable'].includes(obligation.status)
        || (obligation.required !== true && obligation.required !== false)) {
        fail('invalid-obligation', ((sfDetailP041)=>new SfProjectCopyText("/source_b899482fa34ecfbb9cc17a15",`${sfDetailP041} 的 kind/status/required 非法`,{p0:sfDetailP041}))(sfCopyParameter(obligation.id)))
      }
      const evidenceResourceKeys = uniqueSorted(obligation.evidenceResourceKeys, sfCopyPath(["",".evidenceResourceKeys"],[sfCopyParameter(obligation.id)]))
      if (obligation.status === 'satisfied' && evidenceResourceKeys.length === 0) {
        fail('invalid-obligation', ((sfDetailP042)=>new SfProjectCopyText("/source_5154bf0891d48ca53d9c94c8",`${sfDetailP042} satisfied 时必须提供 evidenceResourceKeys`,{p0:sfDetailP042}))(sfCopyParameter(obligation.id)))
      }
      if (obligation.status === 'not-applicable' && evidenceResourceKeys.length !== 0) {
        fail('invalid-obligation', ((sfDetailP043)=>new SfProjectCopyText("/source_4a2615ef0b9f0551aee0f2c7",`${sfDetailP043} not-applicable 时不得提供 evidenceResourceKeys`,{p0:sfDetailP043}))(sfCopyParameter(obligation.id)))
      }
      return { ...obligation, evidenceResourceKeys }
    })
    .sort((left, right) => left.id.localeCompare(right.id))
  if (new Set(obligations.map(item => item.id)).size !== obligations.length) fail('duplicate-obligation', new SfProjectCopyText("/source_9be959b66e38c79a62179595",'Sufficiency obligation id 重复'))
  const hardFailure = obligations.some(item => item.required && (item.status === 'missing' || item.status === 'conflicted'))
  const softMissing = obligations.some(item => !item.required && (item.status === 'missing' || item.status === 'conflicted'))
  const additionalRead = hardFailure
    ? 'forbidden' as const
    : softMissing
      ? input.readsAllowed ? 'needed' as const : 'forbidden' as const
      : 'not-needed' as const
  const body = {
    version: 'context-sufficiency-v1' as const,
    obligations,
    assumptions: uniqueSorted(input.assumptions ?? [], 'assumptions'),
    additionalRead,
  }
  return { ...body, reportHash: await hashCanonicalValue(body) }
}

export async function createRetrievalTraceV1(
  input: Omit<RetrievalTraceV1, 'version' | 'totalTokens' | 'traceHash'>,
): Promise<RetrievalTraceV1> {
  const totalTokens = [...input.mandatory, ...input.autoSelected, ...input.agentReads]
    .reduce((sum, item) => sum + item.tokenCount, 0)
  const body = { version: 1 as const, ...input, totalTokens }
  return { ...body, traceHash: await hashCanonicalValue(body) }
}

export async function createContextPacketV1(input: {
  scopeFingerprint: string
  gatewayVersionHash: string
  policyHash: string
  sufficiencyReportHash: string
  retrievalTraceHash: string
  content: string
  sourceRefs: readonly ContextSourceRefV1[]
}): Promise<ContextPacketV1> {
  for (const field of ['gatewayVersionHash', 'policyHash', 'sufficiencyReportHash', 'retrievalTraceHash'] as const) {
    requireHash(input[field], field)
  }
  for (const ref of input.sourceRefs) assertContextSourceRefV1(ref)
  const contentHash = await sha256Text(input.content)
  const body = {
    version: 'context-packet-v1' as const,
    ...input,
    sourceRefs: [...input.sourceRefs].sort((left, right) => (
      left.table.localeCompare(right.table)
        || String(left.recordId).localeCompare(String(right.recordId))
        || left.field.localeCompare(right.field)
    )),
    contentHash,
    tokenCount: estimateTokens(input.content),
  }
  return { ...body, packetHash: await hashCanonicalValue(body) }
}

export async function createAgentRunArtifactWireV1(
  input: Omit<AgentRunArtifactV1, 'version' | 'contentHash' | 'byteSize'>,
): Promise<AgentRunArtifactV1> {
  if (typeof input.content === 'string') {
    assertExactRunArtifactBodySafeV1({ artifactKind: input.artifactKind, body: input.content })
  } else if (input.encoding !== 'gzip-utf-8') {
    fail('invalid-artifact-encoding', new SfProjectCopyText("/source_bff37308620059d4a8b613d7",'Uint8Array artifact 必须声明 gzip-utf-8'))
  }
  const bytes = typeof input.content === 'string' ? new TextEncoder().encode(input.content) : input.content
  const contentHash = typeof input.content === 'string'
    ? await sha256Text(input.content)
    : [...new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(input.content).buffer))]
      .map(byte => byte.toString(16).padStart(2, '0')).join('')
  return { version: 'agent-run-artifact-v1', ...input, contentHash, byteSize: bytes.byteLength }
}

export async function createContextGatewayContractSnapshotV1(input: {
  policy: ContextAccessPolicyV1
  sources: readonly ContextSource[]
  gatewayVersion: string
  selectorVersion: string
  sufficiencyObligationsVersion: string
  toolSchemaHash: string
  normalizationVersion: string
}): Promise<ContextGatewayContractSnapshotV1> {
  requireHash(input.toolSchemaHash, 'toolSchemaHash')
  const policy = normalizeContextAccessPolicyV1(input.policy, input.sources)
  const policyHash = await contextAccessPolicyHashV1(policy)
  const providers = providerSnapshot(input.sources)
  const providerSetHash = await hashCanonicalValue(providers)
  const gatewayBody = {
    version: 'context-gateway-version-v1' as const,
    gatewayVersion: input.gatewayVersion,
    selectorVersion: input.selectorVersion,
    descriptorContractVersion: 'context-resource-descriptor-v1' as const,
    providerSetHash,
    sufficiencyObligationsVersion: input.sufficiencyObligationsVersion,
    toolSchemaHash: input.toolSchemaHash,
    normalizationVersion: input.normalizationVersion,
  }
  const gateway: ContextGatewayVersionV1 = {
    ...gatewayBody,
    versionHash: await hashCanonicalValue(gatewayBody),
  }
  const snapshotBody = { version: 1 as const, policy, policyHash, providers, gateway }
  return { ...snapshotBody, snapshotHash: await hashCanonicalValue(snapshotBody) }
}

/** Strict read-only parser for frozen V1 Run snapshots; it never upgrades them to current code. */
export async function parseContextGatewayContractSnapshotV1(
  value: unknown,
): Promise<ContextGatewayContractSnapshotV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('invalid-snapshot', new SfProjectCopyText("/source_0fc59e4be889d02aa8790e91",'Gateway snapshot 必须是对象'))
  const snapshot = value as ContextGatewayContractSnapshotV1
  if (snapshot.version !== 1 || snapshot.gateway?.version !== 'context-gateway-version-v1') {
    fail('unsupported-snapshot', new SfProjectCopyText("/source_6d82ce63d487b2cc2bdc04c2",'只支持冻结的 Context Gateway V1 snapshot'))
  }
  assertExactKeys(snapshot, ['version', 'policy', 'policyHash', 'providers', 'gateway', 'snapshotHash'], new SfProjectCopyText("/source_4a15d83e56269f60e8382e94",'Gateway snapshot'))
  if (!snapshot.policy || !Array.isArray(snapshot.providers) || !snapshot.gateway) fail('invalid-snapshot', new SfProjectCopyText("/source_5842746895812bfdbd3ae8f7",'Gateway snapshot 字段缺失'))
  assertExactKeys(snapshot.policy, [
    'version', 'policyId', 'mandatorySourceKeys', 'allowedSourceKeys', 'allowedResourceKinds',
    'allowedDepths', 'selectorPolicyId', 'maxReadCalls', 'maxRetrievedTokens', 'retrievalBudgetMode',
    'perKindMinimumTokens', 'allowOriginalRead', 'candidateAccess',
  ], new SfProjectCopyText("/source_4f149b418a2d1da48927efc5",'Gateway policy'))
  if (snapshot.policy.version !== 'context-access-policy-v1'
    || !['forbidden', 'explicit-resource-key-only'].includes(snapshot.policy.candidateAccess)
    || !Array.isArray(snapshot.policy.allowedSourceKeys)
    || !Array.isArray(snapshot.policy.mandatorySourceKeys)
    || !Array.isArray(snapshot.policy.allowedResourceKinds)
    || snapshot.policy.allowedResourceKinds.some(kind => !KINDS.includes(kind))
    || !Array.isArray(snapshot.policy.allowedDepths)
    || snapshot.policy.allowedDepths.some(depth => !DEPTHS.includes(depth))) {
    fail('invalid-policy', new SfProjectCopyText("/source_742844b593e9289123579b87",'冻结 Gateway policy 不符合 V1 闭集'))
  }
  if (snapshot.policy.mandatorySourceKeys.some(key => !snapshot.policy.allowedSourceKeys.includes(key))) {
    fail('invalid-policy', new SfProjectCopyText("/source_7807340fbdaa57ec9ec82823",'冻结 Gateway mandatory source 越权'))
  }
  const providerSourceKeys = new Set<string>()
  const providerIds = new Set<string>()
  for (const provider of snapshot.providers) {
    assertExactKeys(provider, ['sourceKey', 'providerId', 'providerVersion', 'normalizationVersion', 'kinds'], new SfProjectCopyText("/source_0309ef523446e7a4aa0258f6",'Gateway provider snapshot'))
    if (!provider.sourceKey || !provider.providerId || !provider.providerVersion || !provider.normalizationVersion
      || !Array.isArray(provider.kinds) || provider.kinds.some(kind => !KINDS.includes(kind))
      || providerSourceKeys.has(provider.sourceKey) || providerIds.has(provider.providerId)) {
      fail('invalid-provider', new SfProjectCopyText("/source_d85bbdd9b608fb4adb8dc662",'冻结 Gateway provider set 不符合 V1 合同'))
    }
    providerSourceKeys.add(provider.sourceKey)
    providerIds.add(provider.providerId)
  }
  if (snapshot.policy.allowedSourceKeys.some(key => !providerSourceKeys.has(key))) {
    fail('invalid-policy', new SfProjectCopyText("/source_1b54194b6bee3c462b7b79cd",'冻结 Gateway policy 引用了未冻结 Provider'))
  }
  assertExactKeys(snapshot.gateway, [
    'version', 'gatewayVersion', 'selectorVersion', 'descriptorContractVersion',
    'providerSetHash', 'sufficiencyObligationsVersion', 'toolSchemaHash',
    'normalizationVersion', 'versionHash',
  ], new SfProjectCopyText("/source_c946e79fdb0538079b9ef9f6",'Gateway version'))
  const policyHash = await contextAccessPolicyHashV1(snapshot.policy)
  if (policyHash !== snapshot.policyHash) fail('policy-hash-mismatch', new SfProjectCopyText("/source_d1ca6b6d1a354eca93c68953",'Gateway policy hash 不匹配'))
  const providers = [...snapshot.providers].sort((left, right) => left.sourceKey.localeCompare(right.sourceKey))
  const providerSetHash = await hashCanonicalValue(providers)
  if (providerSetHash !== snapshot.gateway.providerSetHash) fail('provider-hash-mismatch', new SfProjectCopyText("/source_4f3e86ae7acba906354f1ed1",'Gateway provider set hash 不匹配'))
  const { versionHash, ...gatewayBody } = snapshot.gateway
  if (await hashCanonicalValue(gatewayBody) !== versionHash) fail('version-hash-mismatch', new SfProjectCopyText("/source_f678dad3810b51956f567175",'Gateway version hash 不匹配'))
  const { snapshotHash, ...snapshotBody } = snapshot
  if (await hashCanonicalValue(snapshotBody) !== snapshotHash) fail('snapshot-hash-mismatch', new SfProjectCopyText("/source_0a1524bd3b074084baa1b574",'Gateway snapshot hash 不匹配'))
  return snapshot
}

export const CONTEXT_GATEWAY_RESOURCE_KINDS_V1 = KINDS
export const CONTEXT_GATEWAY_DEPTHS_V1 = DEPTHS
