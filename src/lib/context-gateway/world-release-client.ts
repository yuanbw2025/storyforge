import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { lookupContextResourceMetadataV1 } from './resource-metadata'
import { canonicalStringify } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import type {
  ContextResourceDescriptorV1,
  FrozenResourceScopeV1,
  WorldCapabilityArea,
} from '../registry/types'
import {
  assertWorldReleaseIdentityCurrentV1,
  WORLD_RELEASE_RESOURCE_PROVIDER_V1,
  listAllWorldReleaseResourceDescriptorsV1,
  openWorldReleaseV1,
  readWorldResourceV1,
  type OpenWorldReleaseV1,
  worldReleaseIdentityTransactionTablesV1,
} from './world-release-provider'
import type { ProductSourcePlan, WorldReferenceV1 } from '../types/world-product-contracts'
import type { WorldQueryAccessV1, WorldReferenceV2 } from '../types/world-query'
import { createWorldReference, resolveWorldReferenceResourceScope } from '../world-engine/world-reference-v2'
import { openProductPreparationWorldQueryV1, openProductPlanWorldQueryV1, openAuthorWorldQueryAccessV1, bindWorldQueryResourcesV1,
  describeWorldQueryAccessV1, closeWorldQueryAccessV1 } from './world-query-client'

const MAX_RESOURCE_READ_TOKENS = 100_000

export interface WorldSemanticResourceSnapshotV1 {
  descriptor: ContextResourceDescriptorV1 & {
    worldSemantic: NonNullable<ContextResourceDescriptorV1['worldSemantic']>
  }
  /** Full registered read: a v3 semantic row or a v4 authorized atom envelope. */
  value: Record<string, unknown>
}

// A v4 descriptor identifies an authorized materialization, not the hash of
// JSON(value). Keep the actual full-read witness in memory; serialized/cloned
// data cannot stand in for a registered read, and later mutation invalidates it.
const verifiedProductReads = new WeakMap<WorldSemanticResourceSnapshotV1, string>()

export function assertVerifiedProductWorldResourceSnapshotV2(resource: WorldSemanticResourceSnapshotV1): void {
  if (verifiedProductReads.get(resource) !== canonicalStringify(resource)) {
    throw new SfProjectCopyError("/source_fe2b671329a132c67ffa5471", '[world-release-client] 世界资源缺少完整读取证据或读取后已变化')
  }
}

export interface WorldSemanticResourceCatalogV1 extends OpenWorldReleaseV1 {
  resources: ContextResourceDescriptorV1[]
}

/** Neutral release metadata only; avoids projecting every semantic row for a scope identity check. */
export function describeWorldSemanticReleaseV1(input: {
  localReleaseRecordId: number; expectedProjectId: number; expectedWorldId?: number
}): Promise<OpenWorldReleaseV1> {
  return openWorldReleaseV1(input)
}

export interface WorldProductResourceCatalogV2 {
  description: Pick<OpenWorldReleaseV1['description'], 'identity' | 'sourceManifestHash'> & {
    worldReference: WorldReferenceV1 | WorldReferenceV2
  }
  scope: OpenWorldReleaseV1['scope']
  resources: ContextResourceDescriptorV1[]
  worldQueryAccess?: WorldQueryAccessV1
}

/** Same registered provider, explicit version and product dispatch. S2 gets
 * only a preparation catalog. Explicit chat review uses an author grant;
 * formal reads still require the frozen exact plan and cannot reuse it. */
export async function openProductWorldResourceCatalogV2(input: {
  localReleaseRecordId: number; expectedProjectId: number; expectedWorldId?: number
  productType: string; sourcePlan?: ProductSourcePlan
  authorReview?: true
}): Promise<WorldProductResourceCatalogV2> {
  if (input.authorReview && (input.sourcePlan || input.productType !== 'character-interaction')) {
    throw new SfProjectCopyError("/source_111bc2201fa9f64ce602062d", '[world-release-client] 作者资料检查仅用于聊天确认，不能替代正式来源计划')
  }
  const reference = input.sourcePlan?.worldReference ?? await createWorldReference(input.localReleaseRecordId)
  if (reference.localReleaseRecordId !== input.localReleaseRecordId) throw new SfProjectCopyError("/source_564a2dbf880563b91ada26de", '[world-release-client] 计划 locator 不一致')
  if (reference.version === 1) return openWorldSemanticResourceCatalogV1(input)
  if (input.productType !== 'character-interaction' && input.productType !== 'avg') throw new SfProjectCopyError("/source_9632a53b9ba5d7afc6cafae9", '[world-release-client] 此产品尚未登记 v4 来源编译器')
  const scope = await resolveWorldReferenceResourceScope(reference)
  if (scope.projectId !== input.expectedProjectId || scope.worldId === undefined
    || (input.expectedWorldId !== undefined && scope.worldId !== input.expectedWorldId)) throw new SfProjectCopyError("/source_9ac33af880cbb34824fa722d", '[world-release-client] 世界来源越过产品 owner')
  const access = input.sourcePlan?.version === 2
    ? await openProductPlanWorldQueryV1({ scope: { ...scope, worldId: scope.worldId }, sourcePlan: input.sourcePlan })
    : input.authorReview
      ? await openAuthorWorldQueryAccessV1({scope: {...scope, worldId: scope.worldId}, localReleaseRecordId: reference.localReleaseRecordId,
        view: 'canon', perspective: {kind: 'author'}, knowledgeThrough: null, disclosedThrough: null})
      : await openProductPreparationWorldQueryV1({ scope: { ...scope, worldId: scope.worldId },
        localReleaseRecordId: reference.localReleaseRecordId, productType: input.productType })
  try {
    const provider = await bindWorldQueryResourcesV1(access), resources: ContextResourceDescriptorV1[] = []
    let cursor: string | undefined
    const cursors = new Set<string>()
    do {
      const page = await provider.listMetadata({ scope: access.scope, limit: 100, cursor })
      resources.push(...page.items)
      if (resources.length > 20000 || (page.nextCursor && cursors.has(page.nextCursor))) throw new SfProjectCopyError("/source_fc5e546d8b8b1662b2db4fdb", '[world-release-client] 目录超限或游标未前进')
      cursor = page.nextCursor ?? undefined
      if (cursor) cursors.add(cursor)
    } while (cursor)
    return { description: { ...await describeWorldQueryAccessV1(access), worldReference: access.reference },
      scope: { ...access.scope, worldId: scope.worldId, worldReleaseId: reference.localReleaseRecordId, worldReleaseHash: reference.releaseHash },
      resources: resources.sort((a, b) => a.resourceKey.localeCompare(b.resourceKey)), worldQueryAccess: access }
  } catch (error) { await closeWorldQueryAccessV1(access); throw error }
}

export async function closeProductWorldResourceCatalogV2(catalog: WorldProductResourceCatalogV2): Promise<void> {
  if (catalog.worldQueryAccess) await closeWorldQueryAccessV1(catalog.worldQueryAccess)
}

export async function readProductWorldResourcesV2(input: {
  catalog: WorldProductResourceCatalogV2; descriptors: ContextResourceDescriptorV1[]
}): Promise<WorldSemanticResourceSnapshotV1[]> {
  const access = input.catalog.worldQueryAccess
  if (!access) return readWorldSemanticResourcesV1({ scope: input.catalog.scope, descriptors: input.descriptors })
  const scope = structuredClone(input.catalog.scope), descriptors = structuredClone(input.descriptors)
  const provider = await bindWorldQueryResourcesV1(access)
  const resources: WorldSemanticResourceSnapshotV1[] = []
  for (const descriptor of descriptors) {
    if (!hasWorldSemantic(descriptor)) throw new SfProjectCopyError("/source_e6372d561bd06ffb0dacb9e7", '[world-release-client] 不是世界语义资源')
    const read = await provider.read({ scope, resourceKey: descriptor.resourceKey, depth: 'full', maxTokens: MAX_RESOURCE_READ_TOKENS })
    if (read.descriptor.contentHash !== descriptor.contentHash) throw new SfProjectCopyError("/source_b95014c5afe118a1319100c3", '[world-release-client] 读取内容身份已变化')
    if (canonicalStringify(read.descriptor) !== canonicalStringify(descriptor)) throw new SfProjectCopyError("/source_3f0090760f9b7480bb7f8146", '[world-release-client] 读取元数据已变化')
    if (await sha256Text(read.content) !== read.contentHash) throw new SfProjectCopyError("/source_da7dd27b96336fd520867e33", '[world-release-client] 完整读取内容与证据不一致')
    const resource = { descriptor: structuredClone(descriptor), value: parseSemanticValue(read.content, descriptor.resourceKey) }
    verifiedProductReads.set(resource, canonicalStringify(resource))
    resources.push(resource)
  }
  return resources
}

function hasWorldSemantic(
  descriptor: ContextResourceDescriptorV1,
): descriptor is ContextResourceDescriptorV1 & {
  worldSemantic: NonNullable<ContextResourceDescriptorV1['worldSemantic']>
} {
  return descriptor.sourceKey === 'worldRelease' && descriptor.worldSemantic != null
}

/** Neutral, transaction-safe compare-and-swap. No physical WorldRelease row
 * or manifest crosses this client boundary. */
export async function assertWorldSemanticReleaseCurrentV1(input: {
  localReleaseRecordId: number
  expectedProjectId: number
  expectedWorldId?: number
  expectedReleaseHash: string
}): Promise<void> {
  await assertWorldReleaseIdentityCurrentV1(input)
}

/** Opaque transaction capability for the identity CAS above. */
export function worldSemanticReleaseTransactionTablesV1() {
  return worldReleaseIdentityTransactionTablesV1()
}

/** Neutral descriptor boundary for product requirement resolution. Physical
 * WorldRelease decoding remains private to the provider behind this client. */
export async function listWorldSemanticResourceDescriptorsV1(
  scope: FrozenResourceScopeV1,
): Promise<Array<ContextResourceDescriptorV1 & {
  worldSemantic: NonNullable<ContextResourceDescriptorV1['worldSemantic']>
}>> {
  return (await listAllWorldReleaseResourceDescriptorsV1(scope))
    .filter(hasWorldSemantic)
    .sort((left, right) => left.resourceKey.localeCompare(right.resourceKey))
}

/** Resolve one immutable resource descriptor without exposing provider APIs to
 * an upper product. */
export async function describeWorldSemanticResourceV1(input: {
  scope: FrozenResourceScopeV1
  resourceKey: string
}): Promise<ContextResourceDescriptorV1 & {
  worldSemantic: NonNullable<ContextResourceDescriptorV1['worldSemantic']>
}> {
  const descriptor = (await lookupContextResourceMetadataV1({
    provider: WORLD_RELEASE_RESOURCE_PROVIDER_V1,
    scope: input.scope,
    resourceKeys: [input.resourceKey],
  })).get(input.resourceKey)
  if (!descriptor || !hasWorldSemantic(descriptor)) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_505f3e27adefd5c1b2c86387", `[world-release-client] 世界语义资源不可用:${sfErrorP04}`, {p0: sfErrorP04}))(`${(input.resourceKey)}`)
  }
  return descriptor
}

function parseSemanticValue(content: string, resourceKey: string): Record<string, unknown> {
  let value: unknown
  try { value = JSON.parse(content) }
  catch { throw ((sfErrorP03) => new SfProjectCopyError("/source_656d6bd505ad119066115292", `[world-release-client] 世界资源不是完整 JSON:${sfErrorP03}`, {p0: sfErrorP03}))(`${(resourceKey)}`) }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_5bd7ba5d841ddae9d6c69077", `[world-release-client] 世界资源不是语义对象:${sfErrorP02}`, {p0: sfErrorP02}))(`${(resourceKey)}`)
  }
  return value as Record<string, unknown>
}

export async function openWorldSemanticResourceCatalogV1(input: {
  localReleaseRecordId: number
  expectedProjectId: number
  expectedWorldId?: number
  areas?: WorldCapabilityArea[]
  resourceKinds?: string[]
}): Promise<WorldSemanticResourceCatalogV1> {
  const opened = await openWorldReleaseV1(input)
  const areaFilter = new Set(input.areas ?? [])
  const kindFilter = new Set(input.resourceKinds ?? [])
  const resources = (await listWorldSemanticResourceDescriptorsV1(opened.scope))
    .filter(descriptor => areaFilter.size === 0 || areaFilter.has(descriptor.worldSemantic.area))
    .filter(descriptor => kindFilter.size === 0 || kindFilter.has(descriptor.worldSemantic.resourceKind))
    .sort((left, right) => left.resourceKey.localeCompare(right.resourceKey))
  return { ...opened, resources }
}

export async function readWorldSemanticResourceV1(input: {
  scope: FrozenResourceScopeV1
  descriptor: ContextResourceDescriptorV1
}): Promise<WorldSemanticResourceSnapshotV1> {
  if (!hasWorldSemantic(input.descriptor)) {
    throw new SfProjectCopyError("/source_e430bd178067b50d19260819", '[world-release-client] descriptor 不是世界语义资源')
  }
  const requiredTokens = Math.max(1, input.descriptor.tokenEstimate.full ?? 1)

  const read = await readWorldResourceV1({
    scope: input.scope,
    resourceKey: input.descriptor.resourceKey,
    depth: 'full',
    maxTokens: requiredTokens,
  })
  if (read.descriptor.contentHash !== input.descriptor.contentHash) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_d4c6bcf7f6623828d6c28c91", `[world-release-client] 世界资源在读取期间发生漂移:${sfErrorP0}`, {p0: sfErrorP0}))(`${(input.descriptor.resourceKey)}`)
  }
  return {
    descriptor: structuredClone(input.descriptor),
    value: parseSemanticValue(read.content, input.descriptor.resourceKey),
  }
}

export async function readWorldSemanticResourcesV1(input: {
  scope: FrozenResourceScopeV1
  descriptors: ContextResourceDescriptorV1[]
  maximumResources?: number
}): Promise<WorldSemanticResourceSnapshotV1[]> {
  const maximum = input.maximumResources ?? 20_000
  if (!Number.isSafeInteger(maximum) || maximum < 1 || input.descriptors.length > maximum) {
    throw new SfProjectCopyError("/source_d931071eddde464ba35930a9", '[world-release-client] 世界资源批量读取数量超限')
  }
  const results = new Array<WorldSemanticResourceSnapshotV1>(input.descriptors.length)
  let nextIndex = 0
  const workers = Array.from({ length: Math.min(8, input.descriptors.length) }, async () => {
    while (nextIndex < input.descriptors.length) {
      const index = nextIndex
      nextIndex += 1
      results[index] = await readWorldSemanticResourceV1({
        scope: input.scope,
        descriptor: input.descriptors[index]!,
      })
    }
  })
  await Promise.all(workers)
  return results
}

/** Paginated author-facing browsing uses the same neutral frozen protocol as
 * product readers. It never exposes a physical release manifest. */
export { openWorldReleaseV1, openWorldReleaseAuthorBrowserV1, listWorldReleaseV1, searchWorldReleaseV1, readWorldResourceV1, readWorldOriginalEvidenceV1, type OpenWorldReleaseV1 } from './world-release-provider'
export { openAuthorWorldQueryAccessV1, bindWorldQueryResourcesV1, queryWorldReleaseV1, closeWorldQueryAccessV1, authorWorldQueryV1 } from './world-query-client'
export { WORLD_RELEASE_RESOURCE_KINDS_V1 } from './world-release-provider-contract'
