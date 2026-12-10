import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { WORLDVIEW_GENERATABLE_FIELD_SPECS } from '../registry/field-registry'
import { estimateTokens } from '../ai/context-budget'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type {
  ContextResourceDescriptorV1,
  ContextResourceKind,
  ContextResourceProviderV1,
  ContextResourceReadV1,
  ContextSourceRefV1,
  FrozenResourceScopeV1,
  OriginalEvidenceReadInputV1,
  OriginalEvidenceReadV1,
  ResourceListInputV1,
  ResourcePageV1,
  ResourceReadInputV1,
  ResourceSearchInputV1,
  WorldCapabilityArea,
} from '../registry/types'
import type { WorldRelease } from '../types'
import {
  type PureWorldReleaseManifestV3,
  verifyPureWorldReleaseRecordV3,
} from '../world-engine/release-codec'
import { createWorldReferenceV1, ensureWorldReleaseUidV1 } from '../world-engine/world-reference'
import {
  WORLD_RELEASE_NORMALIZATION_VERSION_V1,
  WORLD_RELEASE_PROVIDER_ID_V1,
  WORLD_RELEASE_PROVIDER_VERSION_V1,
  WORLD_RELEASE_RESOURCE_KINDS_V1,
} from './world-release-provider-contract'

export { WORLD_RELEASE_RESOURCE_KINDS_V1 } from './world-release-provider-contract'

const SOURCE_KEY = 'worldRelease'
const PROVIDER_VERSION = WORLD_RELEASE_PROVIDER_VERSION_V1
const NORMALIZATION_VERSION = WORLD_RELEASE_NORMALIZATION_VERSION_V1
const HASH = /^[a-f0-9]{64}$/
const MAX_PAGE = 100
// A release may contain a novel-sized semantic corpus. Keep only a very small
// hot set and never cache a second copy of row payloads/projections.
const RELEASE_CACHE_LIMIT = 3

const validatedReleaseCache = new Map<number, LoadedReleaseV1>()
const projectedReleaseCache = new Map<string, Promise<ProjectedReleaseResourceV1[]>>()

function rememberBounded<K, V>(map: Map<K, V>, key: K, value: V): void {
  map.delete(key)
  map.set(key, value)
  while (map.size > RELEASE_CACHE_LIMIT) map.delete(map.keys().next().value!)
}

interface LoadedReleaseV1 {
  release: WorldRelease & { id: number }
  releaseUid: string
  manifest: PureWorldReleaseManifestV3
  fingerprint: string
}

interface ProjectedReleaseResourceV1 {
  descriptor: ContextResourceDescriptorV1
  table: string
  coordinate: string
  rowIndex: number
}

interface CursorV1 {
  version: 1
  offset: number
  requestHash: string
  fingerprint: string
}

export interface WorldReleaseDescriptionV1 {
  schema: 'storyforge.world-release-description'
  version: 1
  worldReference: Awaited<ReturnType<typeof createWorldReferenceV1>>
  sourceManifestHash: string
  identity: {
    worldCode: string
    worldName: string
    workTitle: string
    releaseVersion: number
    releaseLabel: string
    releaseHash: string
    releasedAt: number
  }
  capabilities: PureWorldReleaseManifestV3['capabilityProfile']
  resources: Array<{
    resourceId: string
    area: WorldCapabilityArea
    resourceKind: string
    rowCount: number
    contentHash: string
  }>
  scopeFingerprint: string
}

export interface OpenWorldReleaseV1 {
  description: WorldReleaseDescriptionV1
  scope: FrozenResourceScopeV1 & {
    worldId: number
    worldReleaseId: number
    worldReleaseHash: string
  }
}

export class WorldReleaseResourceProviderErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[world-release-provider:${code}] `)
    this.name = 'WorldReleaseResourceProviderErrorV1'
  }
}

/** Transaction-safe identity compare-and-swap used by neutral clients. It
 * deliberately returns no physical release row or manifest and performs no
 * external hashing between this read and the caller's next IndexedDB write. */
export async function assertWorldReleaseIdentityCurrentV1(input: {
  localReleaseRecordId: number
  expectedProjectId: number
  expectedWorldId?: number
  expectedReleaseHash: string
}): Promise<void> {
  if (!Number.isSafeInteger(input.localReleaseRecordId) || input.localReleaseRecordId < 1
    || !HASH.test(input.expectedReleaseHash)) {
    fail('reference', new SfProjectCopyText("/source_39c4b9c98e254658217f1fb3",'WorldRelease 身份 CAS 参数无效'))
  }
  const release = await db.worldReleases.get(input.localReleaseRecordId)
  if (!release?.id || release.projectId !== input.expectedProjectId
    || (input.expectedWorldId != null && release.worldId !== input.expectedWorldId)
    || release.contentHash !== input.expectedReleaseHash) {
    fail('reference', new SfProjectCopyText("/source_fd1053889e0099b23bfb9bb5",'WorldRelease 本地 ID、scope 与冻结 hash 不同时匹配'))
  }
}

/** Physical table capability retained inside the provider. Neutral clients
 * may use it only to compose an atomic CAS transaction, never to read rows. */
export function worldReleaseIdentityTransactionTablesV1() {
  return [db.worldReleases]
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new WorldReleaseResourceProviderErrorV1(code, message)
}

function assertScope(scope: FrozenResourceScopeV1): { releaseId: number; releaseHash: string } {
  if (scope.characterId !== undefined) fail('unsupported', new SfProjectCopyText("/source_e9881ec25628fe51f19898be",'旧版世界不支持角色视角；请使用带授权的叙事查询'))
  if (!Number.isSafeInteger(scope.worldReleaseId) || Number(scope.worldReleaseId) < 1) {
    fail('scope', new SfProjectCopyText("/source_7a25f05f85ea8b3213f197ca",'冻结 scope 缺少 worldReleaseId'))
  }
  if (typeof scope.worldReleaseHash !== 'string' || !HASH.test(scope.worldReleaseHash)) {
    fail('scope', new SfProjectCopyText("/source_9fadda5a970d44b6770ccc30",'冻结 scope 缺少合法 worldReleaseHash'))
  }
  return { releaseId: Number(scope.worldReleaseId), releaseHash: scope.worldReleaseHash }
}

async function load(scope: FrozenResourceScopeV1): Promise<LoadedReleaseV1> {
  const frozen = assertScope(scope)
  const release = await db.worldReleases.get(frozen.releaseId)
  if (!release?.id || release.contentHash !== frozen.releaseHash) {
    fail('reference', new SfProjectCopyText("/source_f33320fae1c24d40aa7740e7",'WorldRelease 本地 ID 与冻结 hash 不同时匹配'))
  }
  if (scope.projectId !== release.projectId || (scope.worldId != null && scope.worldId !== release.worldId)) {
    fail('scope', new SfProjectCopyText("/source_628db8ac6628f8a63f5098e2",'WorldRelease 不属于冻结来源 scope'))
  }
  const cached = validatedReleaseCache.get(frozen.releaseId)
  if (cached
    && cached.release.projectId === release.projectId
    && cached.release.worldId === release.worldId
    && cached.release.sourceWorldCode === release.sourceWorldCode
    && cached.release.version === release.version
    && cached.release.manifestJson === release.manifestJson
    && cached.release.contentHash === release.contentHash
    && (release.releaseUid == null || cached.releaseUid === release.releaseUid)) {
    rememberBounded(validatedReleaseCache, frozen.releaseId, cached)
    return cached
  }
  const manifest = await verifyPureWorldReleaseRecordV3(release as WorldRelease & { id: number })
  const releaseUid = await ensureWorldReleaseUidV1(release as WorldRelease & { id: number })
  const loaded: LoadedReleaseV1 = {
    release: { ...release, releaseUid } as WorldRelease & { id: number },
    releaseUid,
    manifest,
    fingerprint: await hashCanonicalValue({
      provider: PROVIDER_VERSION,
      releaseUid,
      releaseHash: release.contentHash,
      localScope: {
        projectId: release.projectId,
        worldId: release.worldId,
        worldReleaseId: release.id,
      },
    }),
  }
  rememberBounded(validatedReleaseCache, release.id, loaded)
  return loaded
}

function contextKind(area: WorldCapabilityArea, resourceKind: string): ContextResourceKind {
  if (resourceKind === 'character' || resourceKind === 'work-character-binding') return 'character'
  if (resourceKind === 'character-relation' || resourceKind === 'knowledge-event') return 'character-relation'
  if (resourceKind === 'story-arc') return 'story-arc'
  if (resourceKind === 'storyline-progress' || resourceKind === 'storyline-crossing') return 'storyline-progress'
  if (resourceKind === 'outline-node') return 'outline-node'
  if (resourceKind === 'detailed-outline') return 'detailed-outline'
  if (resourceKind === 'chapter') return 'chapter'
  if (resourceKind === 'foreshadow') return 'foreshadow'
  if (resourceKind === 'location' || resourceKind === 'world-node') return 'location'
  if (resourceKind === 'codex-entry' || resourceKind === 'codex-category' || area === 'entities') return 'codex-entry'
  if (resourceKind === 'world-link') return 'world-link'
  if (area === 'story') return 'story-core-field'
  if (area === 'multi-world') return 'world'
  return area === 'foundation' ? 'worldview-field' : 'fact'
}

function coordinate(row: unknown, index: number): string {
  if (row && typeof row === 'object' && !Array.isArray(row)) {
    const value = (row as Record<string, unknown>)._exportId
      ?? (row as Record<string, unknown>).stableKey
      ?? (row as Record<string, unknown>).key
      ?? (row as Record<string, unknown>).code
    if (typeof value === 'string' || typeof value === 'number') return String(value)
  }
  return String(index)
}

function titleFor(row: unknown, resourceKind: string, index: number): string {
  if (row && typeof row === 'object' && !Array.isArray(row)) {
    const record = row as Record<string, unknown>
    const value = [record.name, record.title, record.label, record.theme, record.role, record.summary]
      .find(item => typeof item === 'string' && item.trim())
    if (typeof value === 'string') return value.trim().slice(0, 300)
  }
  return `${resourceKind} ${index + 1}`
}

function summaryFor(row: unknown): string {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return String(row ?? '').slice(0, 800)
  const record = row as Record<string, unknown>
  const values = [
    record.summary, record.description, record.shortDescription, record.overview,
    record.centralConflict, record.outcome, record.significance, record.globalNote,
    ...WORLDVIEW_GENERATABLE_FIELD_SPECS.map(spec => record[spec.field]),
  ].filter(item => typeof item === 'string' && item.trim()) as string[]
  return values.join('；').slice(0, 800)
}

function focusedFor(row: unknown): string {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return canonicalStringify(row)
  return canonicalStringify(Object.fromEntries(Object.entries(row as Record<string, unknown>)
    .filter(([key, value]) => !key.startsWith('_') && key !== 'id'
      && !key.endsWith('Id') && !key.endsWith('Ids')
      && value != null && value !== '' && value !== '[]' && value !== '{}')))
}

function addRelation(
  source: ContextResourceDescriptorV1,
  targetResourceKey: string,
  direction: 'outgoing' | 'incoming',
  kind: ContextResourceDescriptorV1['relations'][number]['kind'],
): void {
  if (source.relations.some(item => item.kind === kind
    && item.targetResourceKey === targetResourceKey && item.direction === direction)) return
  source.relations.push({ kind, targetResourceKey, direction })
}

async function mapWithConcurrencyV1<T, R>(
  values: readonly T[],
  concurrency: number,
  project: (value: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length)
  let nextIndex = 0
  const workers = Array.from({ length: Math.min(Math.max(1, concurrency), values.length) }, async () => {
    while (nextIndex < values.length) {
      const index = nextIndex
      nextIndex += 1
      results[index] = await project(values[index]!, index)
    }
  })
  await Promise.all(workers)
  return results
}

async function buildProjections(loaded: LoadedReleaseV1): Promise<ProjectedReleaseResourceV1[]> {
  const catalogs = [...loaded.manifest.resourceCatalog]
    .sort((left, right) => left.area.localeCompare(right.area) || left.resourceKind.localeCompare(right.resourceKind))
  const grouped = await Promise.all(catalogs.map(async catalog => {
    const rows = loaded.manifest.records[catalog.table] ?? []
    const coordinates = rows.map((row, index) => coordinate(row, index))
    if (new Set(coordinates).size !== coordinates.length) {
      fail('resource-coordinate', ((sfDetailP0)=>new SfProjectCopyText("/source_8b213bc0794fdab9d61d4bca",`WorldRelease 资源坐标重复:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(catalog.resourceId)))
    }
    const policyHash = await hashCanonicalValue({
      provider: PROVIDER_VERSION,
      normalization: NORMALIZATION_VERSION,
      area: catalog.area,
      resourceKind: catalog.resourceKind,
    })
    return mapWithConcurrencyV1(rows, 32, async (row, index) => {
      const original = canonicalStringify(row)
      const rowHash = await sha256Text(original)
      const coord = coordinate(row, index)
      const coordinateHash = await hashCanonicalValue({ resourceId: catalog.resourceId, coordinate: coord })
      const resourceKey = `world-release:${loaded.release.contentHash}:${catalog.area}:${catalog.resourceKind}:${coordinateHash}`
      const title = titleFor(row, catalog.resourceKind, index)
      const summary = summaryFor(row)
      const focused = focusedFor(row)
      const kind = contextKind(catalog.area, catalog.resourceKind)
      const indexTokens = estimateTokens(`${title}\n${summary}`)
      const summaryTokens = estimateTokens(summary)
      const focusedTokens = estimateTokens(focused)
      const originalTokens = estimateTokens(original)
      const sourceRef: ContextSourceRefV1 = {
        table: 'worldReleases',
        recordId: loaded.release.id,
        field: `records.${catalog.resourceKind}.${encodeURIComponent(coord)}`,
        revision: loaded.releaseUid,
        contentHash: rowHash,
      }
      const descriptor: ContextResourceDescriptorV1 = {
        version: 1,
        resourceKey,
        sourceKey: SOURCE_KEY,
        kind,
        title,
        shortSummary: summary,
        authority: 'author-canon',
        contentRevision: loaded.releaseUid,
        contentHash: rowHash,
        policyRevision: 1,
        policyHash,
        scope: {
          projectId: loaded.release.projectId,
          worldId: loaded.release.worldId,
          worldReleaseId: loaded.release.id,
          worldReleaseHash: loaded.release.contentHash,
        },
        worldSemantic: { area: catalog.area, resourceKind: catalog.resourceKind, resourceCoordinate: coord },
        relations: [],
        sourceRefs: [sourceRef],
        tokenEstimate: {
          index: indexTokens,
          summary: summaryTokens,
          focused: focusedTokens,
          full: originalTokens,
          original: originalTokens,
        },
        availableDepths: ['index', 'summary', 'focused', 'full', 'original'],
        priority: 'normal',
        retrievalWeight: 1,
        tokenCap: Math.min(50_000, Math.max(100, originalTokens)),
      }
      return { descriptor, table: catalog.table, coordinate: coord, rowIndex: index }
    })
  }))
  const result = grouped.flat()
  if (new Set(result.map(item => item.descriptor.resourceKey)).size !== result.length) {
    fail('resource-key', new SfProjectCopyText("/source_c2220e96fa1a433395f546ba",'WorldRelease 资源键发生碰撞'))
  }
  const byTableCoordinate = new Map(result.map(item => [`${item.table}:${item.coordinate}`, item] as const))
  for (const entry of result.filter(item => item.table === 'codexEntries')) {
    const row = loaded.manifest.records[entry.table]?.[entry.rowIndex]
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue
    const categoryCoordinate = (row as Record<string, unknown>)._categoryExportId
    if (typeof categoryCoordinate !== 'number' && typeof categoryCoordinate !== 'string') continue
    const category = byTableCoordinate.get(`codexCategories:${String(categoryCoordinate)}`)
    if (!category) continue
    addRelation(entry.descriptor, category.descriptor.resourceKey, 'outgoing', 'same-entity')
    addRelation(category.descriptor, entry.descriptor.resourceKey, 'incoming', 'same-entity')
  }
  for (const relation of result.filter(item => item.table === 'characterRelations')) {
    const row = loaded.manifest.records[relation.table]?.[relation.rowIndex]
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue
    const record = row as Record<string, unknown>
    const from = typeof record._fromCharacterIndex === 'number' || typeof record._fromCharacterIndex === 'string'
      ? byTableCoordinate.get(`characters:${String(record._fromCharacterIndex)}`) : undefined
    const to = typeof record._toCharacterIndex === 'number' || typeof record._toCharacterIndex === 'string'
      ? byTableCoordinate.get(`characters:${String(record._toCharacterIndex)}`) : undefined
    if (!from || !to) continue
    // Direction on the relation descriptor encodes its semantic endpoints:
    // outgoing = from, incoming = to. Endpoint back-links are undirected
    // membership and are not used to infer direction.
    addRelation(relation.descriptor, from.descriptor.resourceKey, 'outgoing', 'depends-on')
    addRelation(relation.descriptor, to.descriptor.resourceKey, 'incoming', 'depends-on')
    addRelation(from.descriptor, relation.descriptor.resourceKey, 'outgoing', 'appears-in')
    addRelation(to.descriptor, relation.descriptor.resourceKey, 'incoming', 'appears-in')
  }
  for (const link of result.filter(item => item.table === 'worldGroupLinks')) {
    const row = loaded.manifest.records[link.table]?.[link.rowIndex]
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue
    const record = row as Record<string, unknown>
    for (const rawEndpoint of [record._fromGroupExportId, record._toGroupExportId]) {
      if (typeof rawEndpoint !== 'number' && typeof rawEndpoint !== 'string') continue
      const endpoint = byTableCoordinate.get(`worldGroups:${String(rawEndpoint)}`)
      if (!endpoint) continue
      addRelation(link.descriptor, endpoint.descriptor.resourceKey, 'outgoing', 'world-link')
      addRelation(endpoint.descriptor, link.descriptor.resourceKey, 'incoming', 'world-link')
    }
  }
  for (const item of result) {
    item.descriptor.relations.sort((left, right) => left.targetResourceKey.localeCompare(right.targetResourceKey)
      || left.direction.localeCompare(right.direction))
  }
  return result.sort((left, right) => left.descriptor.resourceKey.localeCompare(right.descriptor.resourceKey))
}

async function projections(loaded: LoadedReleaseV1): Promise<ProjectedReleaseResourceV1[]> {
  const existing = projectedReleaseCache.get(loaded.fingerprint)
  if (existing) {
    rememberBounded(projectedReleaseCache, loaded.fingerprint, existing)
    return existing
  }
  const created = buildProjections(loaded)
  rememberBounded(projectedReleaseCache, loaded.fingerprint, created)
  try { return await created } catch (reason) {
    projectedReleaseCache.delete(loaded.fingerprint)
    throw reason
  }
}

async function requestHash(input: ResourceListInputV1 | ResourceSearchInputV1, fingerprint: string): Promise<string> {
  return hashCanonicalValue({
    fingerprint,
    kinds: [...(input.kinds ?? [])].sort(),
    query: 'query' in input ? input.query.trim().toLocaleLowerCase('zh-CN') : null,
    entityKeys: 'entityKeys' in input ? [...(input.entityKeys ?? [])].sort() : [],
    storyArcKeys: 'storyArcKeys' in input ? [...(input.storyArcKeys ?? [])].sort() : [],
    timeRange: 'timeRange' in input ? input.timeRange ?? null : null,
    limit: input.limit,
  })
}

function encodeCursor(cursor: CursorV1): string {
  return encodeURIComponent(JSON.stringify(cursor))
}

function decodeCursor(value: string | undefined): CursorV1 | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(decodeURIComponent(value)) as CursorV1
    if (parsed.version !== 1 || !Number.isSafeInteger(parsed.offset) || parsed.offset < 0
      || !HASH.test(parsed.requestHash) || !HASH.test(parsed.fingerprint)) throw new SfProjectCopyError("/source_f1234d75178d892a133a4103", 'invalid')
    return parsed
  } catch { return fail('cursor', new SfProjectCopyText("/source_1a77be44b3f93eeef54a950a",'世界资源 cursor 非法')) }
}

async function page(input: ResourceListInputV1 | ResourceSearchInputV1): Promise<ResourcePageV1> {
  if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > MAX_PAGE) fail('page', ((sfDetailP02)=>new SfProjectCopyText("/source_4dfeccb3ca53bb82d883ebaf",`limit 必须在 1..${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(MAX_PAGE)))
  const loaded = await load(input.scope)
  const expectedRequestHash = await requestHash(input, loaded.fingerprint)
  const cursor = decodeCursor(input.cursor)
  if (cursor && (cursor.requestHash !== expectedRequestHash || cursor.fingerprint !== loaded.fingerprint)) {
    fail('cursor', new SfProjectCopyText("/source_11a5c0d1eb0b4e2f33e70029",'世界资源 cursor 不属于当前 release/filter'))
  }
  const kinds = new Set(input.kinds ?? WORLD_RELEASE_RESOURCE_PROVIDER_V1.kinds)
  if ([...kinds].some(kind => !WORLD_RELEASE_RESOURCE_PROVIDER_V1.kinds.includes(kind))) fail('unsupported', new SfProjectCopyText("/source_a4c95ebf53e36b44d6a730be",'世界目录不支持请求的资源类型'))
  if ('timeRange' in input && input.timeRange) fail('unsupported', new SfProjectCopyText("/source_bd29d7056ea01e4ab58a4a5c",'旧版世界没有独立时间轴索引；不能忽略时间条件'))
  const query = 'query' in input ? input.query.trim().toLocaleLowerCase('zh-CN') : ''
  if ('query' in input && !query) fail('query', new SfProjectCopyText("/source_90c5d8413f6cd204c2bf450e",'搜索 query 不能为空'))
  const projected = await projections(loaded)
  const available = new Map(projected.map(item => [item.descriptor.resourceKey, item.descriptor]))
  const entityKeys = 'entityKeys' in input ? input.entityKeys ?? [] : []
  const storyArcKeys = 'storyArcKeys' in input ? input.storyArcKeys ?? [] : []
  if ([...entityKeys, ...storyArcKeys].some(key => !available.has(key))
    || storyArcKeys.some(key => available.get(key)!.kind !== 'story-arc')) fail('access-unavailable', new SfProjectCopyText("/source_6520089d545c6394904aa0e3",'请求的资源身份不可用'))
  const matches = (descriptor: ContextResourceDescriptorV1, keys: string[]) => !keys.length
    || keys.some(key => descriptor.resourceKey === key || descriptor.relations.some(relation => relation.targetResourceKey === key))
  const all = projected.filter(item => {
    if (!kinds.has(item.descriptor.kind)) return false
    if (!matches(item.descriptor, entityKeys) || !matches(item.descriptor, storyArcKeys)) return false
    if (!query) return true
    const searchable = [
      item.descriptor.resourceKey,
      item.descriptor.title,
      item.descriptor.shortSummary,
      item.descriptor.worldSemantic?.area,
      item.descriptor.worldSemantic?.resourceKind,
    ].join('\n').toLocaleLowerCase('zh-CN')
    return searchable.includes(query)
  })
  const offset = cursor?.offset ?? 0
  const items = all.slice(offset, offset + input.limit).map(item => structuredClone(item.descriptor))
  const nextOffset = offset + items.length
  return {
    version: 1,
    items,
    nextCursor: nextOffset < all.length
      ? encodeCursor({ version: 1, offset: nextOffset, requestHash: expectedRequestHash, fingerprint: loaded.fingerprint })
      : null,
    scopeFingerprint: loaded.fingerprint,
  }
}

function rowFor(loaded: LoadedReleaseV1, projected: ProjectedReleaseResourceV1): unknown {
  const row = loaded.manifest.records[projected.table]?.[projected.rowIndex]
  if (row == null || coordinate(row, projected.rowIndex) !== projected.coordinate) {
    fail('resource-drift', ((sfDetailP03)=>new SfProjectCopyText("/source_18162cb5fa30006458d03c28",`冻结世界资源坐标已漂移:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(projected.descriptor.resourceKey)))
  }
  return row
}

function capped(content: string, maxTokens: number): string {
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1) fail('budget', new SfProjectCopyText("/source_a3d49f977391e4aa9abe0bee",'maxTokens 非法'))
  return content
}

async function read(input: ResourceReadInputV1): Promise<ContextResourceReadV1> {
  const loaded = await load(input.scope)
  const projected = (await projections(loaded)).find(item => item.descriptor.resourceKey === input.resourceKey)
    ?? fail('not-found', ((sfDetailP04)=>new SfProjectCopyText("/source_5af5402e6fb7f706f1c87c7b",`世界资源不存在:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(input.resourceKey)))
  const row = rowFor(loaded, projected)
  const source = input.depth === 'index'
    ? `${projected.descriptor.title}\n${projected.descriptor.shortSummary}`
    : input.depth === 'summary'
      ? projected.descriptor.shortSummary
      : input.depth === 'focused'
        ? focusedFor(row)
        : canonicalStringify(row)
  const content = capped(source, input.maxTokens)
  return {
    version: 1,
    descriptor: structuredClone(projected.descriptor),
    depth: input.depth,
    content,
    contentHash: await sha256Text(content),
    tokenCount: estimateTokens(content),
    sourceRefs: projected.descriptor.sourceRefs,
  }
}

function sameRef(left: ContextSourceRefV1, right: ContextSourceRefV1): boolean {
  return canonicalStringify(left) === canonicalStringify(right)
}

async function readOriginal(input: OriginalEvidenceReadInputV1): Promise<OriginalEvidenceReadV1> {
  const loaded = await load(input.scope)
  const projected = (await projections(loaded)).find(item => item.descriptor.resourceKey === input.resourceKey)
    ?? fail('not-found', ((sfDetailP05)=>new SfProjectCopyText("/source_5af5402e6fb7f706f1c87c7b",`世界资源不存在:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(input.resourceKey)))
  const original = canonicalStringify(rowFor(loaded, projected))
  const sourceRef = projected.descriptor.sourceRefs.find(ref => sameRef(ref, input.sourceRef))
    ?? fail('source-ref', new SfProjectCopyText("/source_234ed79c03115c3b22f5bfd0",'source ref 不属于冻结世界资源'))
  if (sourceRef.contentHash !== await sha256Text(original)) fail('source-ref', new SfProjectCopyText("/source_a28ce1d6200b7c86c2b1ca8c",'世界原文证据 hash 损坏'))

  return {
    version: 1,
    descriptor: structuredClone(projected.descriptor),
    sourceRef: structuredClone(sourceRef),
    content: original,
    contentHash: sourceRef.contentHash,
    tokenCount: estimateTokens(original),
  }
}

export const WORLD_RELEASE_RESOURCE_PROVIDER_V1: ContextResourceProviderV1 = {
  version: 'context-resource-provider-v1',
  providerId: WORLD_RELEASE_PROVIDER_ID_V1,
  providerVersion: PROVIDER_VERSION,
  normalizationVersion: NORMALIZATION_VERSION,
  kinds: WORLD_RELEASE_RESOURCE_KINDS_V1,
  listMetadata: page,
  searchMetadata: page,
  read,
  readOriginal,
  fingerprint: async scope => (await load(scope)).fingerprint,
  worldQuery: {
    openAuthor: async input => (await import('./world-release-query-provider')).WORLD_RELEASE_QUERY_PROTOCOL_V1.openAuthor(input),
    openPreparation: async input => (await import('./world-release-query-provider')).WORLD_RELEASE_QUERY_PROTOCOL_V1.openPreparation(input),
    openProduction: async input => (await import('./world-release-query-provider')).WORLD_RELEASE_QUERY_PROTOCOL_V1.openProduction(input),
    describe: async access => (await import('./world-release-query-provider')).WORLD_RELEASE_QUERY_PROTOCOL_V1.describe(access),
    bind: async (access, narrowing) => (await import('./world-release-query-provider')).WORLD_RELEASE_QUERY_PROTOCOL_V1.bind(access, narrowing),
    query: async (access, query) => (await import('./world-release-query-provider')).WORLD_RELEASE_QUERY_PROTOCOL_V1.query(access, query),
    close: async access => (await import('./world-release-query-provider')).WORLD_RELEASE_QUERY_PROTOCOL_V1.close(access),
  },
}

/** Stable neutral protocol names used by product adapters and non-Agent tools. */
export async function searchWorldReleaseV1(input: ResourceSearchInputV1): Promise<ResourcePageV1> {
  return WORLD_RELEASE_RESOURCE_PROVIDER_V1.searchMetadata(input)
}

export async function listWorldReleaseV1(input: ResourceListInputV1): Promise<ResourcePageV1> {
  return WORLD_RELEASE_RESOURCE_PROVIDER_V1.listMetadata(input)
}

export async function readWorldResourceV1(input: ResourceReadInputV1): Promise<ContextResourceReadV1> {
  return WORLD_RELEASE_RESOURCE_PROVIDER_V1.read(input)
}

export async function readWorldOriginalEvidenceV1(input: OriginalEvidenceReadInputV1): Promise<OriginalEvidenceReadV1> {
  return WORLD_RELEASE_RESOURCE_PROVIDER_V1.readOriginal(input)
}

export async function listAllWorldReleaseResourceDescriptorsV1(
  scope: FrozenResourceScopeV1,
): Promise<ContextResourceDescriptorV1[]> {
  return (await projections(await load(scope))).map(item => structuredClone(item.descriptor))
}

/** Metadata-only neutral handoff. No physical table or row payload crosses
 * this boundary; products discover details through the registered provider. */
export async function describeWorldReleaseV1(
  scope: FrozenResourceScopeV1,
): Promise<WorldReleaseDescriptionV1> {
  const loaded = await load(scope)
  return {
    schema: 'storyforge.world-release-description',
    version: 1,
    worldReference: await createWorldReferenceV1(loaded.release.id),
    sourceManifestHash: loaded.manifest.sourceManifest?.contentHash
      ?? await hashCanonicalValue(loaded.manifest.sourceManifest ?? null),
    identity: {
      worldCode: loaded.manifest.worldCode,
      worldName: loaded.manifest.worldName,
      workTitle: loaded.manifest.workTitle,
      releaseVersion: loaded.release.version,
      releaseLabel: loaded.release.label,
      releaseHash: loaded.release.contentHash,
      releasedAt: loaded.release.createdAt,
    },
    capabilities: loaded.manifest.capabilityProfile
      .map(item => ({ ...item }))
      .sort((left, right) => left.area.localeCompare(right.area)),
    resources: loaded.manifest.resourceCatalog
      .map(({ table: _internalTable, ...resource }) => resource)
      .sort((left, right) => left.area.localeCompare(right.area)
        || left.resourceKind.localeCompare(right.resourceKind)),
    scopeFingerprint: loaded.fingerprint,
  }
}

/**
 * Product-facing entry for resolving a user-selected local WorldRelease.
 * The database row and physical manifest stay behind the provider boundary;
 * callers receive only a frozen scope, WorldReference and semantic metadata.
 */
export async function openWorldReleaseV1(input: {
  localReleaseRecordId: number
  expectedProjectId: number
  expectedWorldId?: number
}): Promise<OpenWorldReleaseV1> {
  if (!Number.isSafeInteger(input.localReleaseRecordId) || input.localReleaseRecordId < 1
    || !Number.isSafeInteger(input.expectedProjectId) || input.expectedProjectId < 1
    || (input.expectedWorldId != null
      && (!Number.isSafeInteger(input.expectedWorldId) || input.expectedWorldId < 1))) {
    fail('open-input', new SfProjectCopyText("/source_7723edc27983809ba40d4b50",'打开 WorldRelease 的 ID/scope 非法'))
  }
  const release = await db.worldReleases.get(input.localReleaseRecordId)
  if (!release?.id || release.projectId !== input.expectedProjectId
    || (input.expectedWorldId != null && release.worldId !== input.expectedWorldId)) {
    fail('open-scope', new SfProjectCopyText("/source_03f67e691b2fdc18c63f0709",'WorldRelease 不存在或不属于请求的世界作用域'))
  }
  const scope = {
    projectId: release.projectId,
    worldId: release.worldId,
    worldReleaseId: release.id,
    worldReleaseHash: release.contentHash,
  }
  return {
    scope,
    description: await describeWorldReleaseV1(scope),
  }
}

/** Author browser dispatch. Old consumers continue to explicitly request V1;
 * v4 reads require the separately bound perspective capability. */
export async function openWorldReleaseAuthorBrowserV1(input: {
  localReleaseRecordId: number; expectedProjectId: number; expectedWorldId: number
}): Promise<{ version: 3; opened: OpenWorldReleaseV1 } | { version: 4; access: import('../types/world-query').WorldQueryAccessV1 }> {
  const release = await db.worldReleases.get(input.localReleaseRecordId)
  if (!release?.id || release.projectId !== input.expectedProjectId || release.worldId !== input.expectedWorldId) fail('open-scope', new SfProjectCopyText("/source_358025f4572bd2f32c0c377d",'世界版本不属于请求的作者工作区'))
  let version: unknown
  try { version = (JSON.parse(release.manifestJson) as { version?: unknown }).version } catch { fail('release-codec', new SfProjectCopyText("/source_3e54910dc8fa1963de244fab",'世界版本编码损坏')) }
  if (version === 4) return { version: 4, access: await WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.openAuthor({
    scope: { projectId: input.expectedProjectId, worldId: input.expectedWorldId }, localReleaseRecordId: release.id,
    view: 'canon', perspective: { kind: 'author' }, knowledgeThrough: null, disclosedThrough: null }) }
  if (version !== 3) fail('unsupported', new SfProjectCopyText("/source_96a113c2c8c12f1a269a4931",'此世界版本不支持当前浏览器'))
  return { version: 3, opened: await openWorldReleaseV1(input) }
}
