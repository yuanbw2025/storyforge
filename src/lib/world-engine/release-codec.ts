import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import type { WorldCapabilityArea } from '../registry/types'
import { WORLD_CAPABILITY_AREAS_V3 as WORLD_CAPABILITY_AREAS, WORLD_SEMANTIC_REGISTRY_V3 as WORLD_SEMANTIC_SPECS } from './semantic-registry-v3'
import type { WorldRelease, WorldReleaseManifestV3 } from '../types'
import { hashWorldReleaseValueV1 } from './release-hash'
import { assertWorldSemanticSnapshotV1 } from './semantic-snapshot'
import { verifyWorldReleaseContentV4 } from './narrative-release-v4'
import type { WorldReleaseManifestV4 } from '../types/narrative-release'
import type { NarrativeIndexV1 } from '../types/narrative-index'

const HASH = /^[a-f0-9]{64}$/
const WORLD_SEMANTIC_TABLES = new Set(
  WORLD_SEMANTIC_SPECS.map(spec => spec.name),
)
const WORLD_SEMANTIC_BY_TABLE = new Map(WORLD_SEMANTIC_SPECS.map(spec => [spec.name, spec] as const))
const WORLD_RELEASE_MANIFEST_KEYS = new Set([
  'schema', 'version', 'semanticContract', 'worldCode', 'worldName', 'workTitle',
  'selectedTables', 'dependencies', 'records', 'semanticSnapshot',
  'capabilityProfile', 'resourceCatalog', 'sourceManifest',
])

function semanticResourceId(worldCode: string, table: string): string {
  const semantic = WORLD_SEMANTIC_BY_TABLE.get(table)?.worldSemantic
  if (!semantic) fail('ownership', ((sfDetailP0)=>new SfProjectCopyText("/source_c3dd05d02a5234b4c72f2d0d",`表 ${sfDetailP0} 未登记 worldSemantic`,{p0:sfDetailP0}))(sfCopyParameter(table)))
  return `world:${worldCode}:semantic:${semantic.area}:${semantic.resourceKind}`
}

export type PureWorldReleaseManifestV3 = WorldReleaseManifestV3 & {
  semanticContract: 3
  capabilityProfile: NonNullable<WorldReleaseManifestV3['capabilityProfile']>
  resourceCatalog: NonNullable<WorldReleaseManifestV3['resourceCatalog']>
  sourceManifest: NonNullable<WorldReleaseManifestV3['sourceManifest']>
}

export class WorldReleaseCodecErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[world-release-codec:${code}] `)
    this.name = 'WorldReleaseCodecErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new WorldReleaseCodecErrorV1(code, message)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function parseJson(value: string): unknown {
  try { return JSON.parse(value) }
  catch { return fail('json', new SfProjectCopyText("/source_2d657a5df690186c2866ecee",'WorldRelease manifest 不是合法 JSON')) }
}

function exactUniqueStrings(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) {
    fail('shape', ((sfDetailP02)=>new SfProjectCopyText("/source_cedf42c3a6fdea42f7d64601",`${sfDetailP02} 必须是非空字符串数组`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
  const result = value.map(item => String(item))
  if (new Set(result).size !== result.length) fail('duplicate', ((sfDetailP03)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP03} 不允许重复`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return result
}

/**
 * Frozen v3 decoder. Its historical registry and hash contract remain unchanged.
 *
 * Product modules must never import this codec. They consume the neutral
 * Context Gateway protocol instead.
 */
export function parsePureWorldReleaseManifestV3(
  value: string | unknown,
): PureWorldReleaseManifestV3 {
  const parsed = typeof value === 'string' ? parseJson(value) : value
  if (!isRecord(parsed)) fail('root', new SfProjectCopyText("/source_7d6eafb55e27603f43260a92",'WorldRelease manifest 根必须是对象'))
  const manifest = parsed as unknown as WorldReleaseManifestV3
  const unknownKeys = Object.keys(parsed).filter(key => !WORLD_RELEASE_MANIFEST_KEYS.has(key))
  if (unknownKeys.length > 0) fail('shape', ((sfDetailP04)=>new SfProjectCopyText("/source_54835e32057a0bfb5e716a65",`WorldRelease manifest 包含未知字段:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(unknownKeys.join(','))))
  if (manifest.schema !== 'storyforge.world-release' || manifest.version !== 3
    || manifest.semanticContract !== 3) {
    fail('contract', new SfProjectCopyText("/source_d6f11970173e93140b398598",'只允许 semanticContract=3 的纯语义 WorldRelease'))
  }
  if (typeof manifest.worldCode !== 'string' || !manifest.worldCode.trim()
    || typeof manifest.worldName !== 'string' || !manifest.worldName.trim()
    || typeof manifest.workTitle !== 'string') {
    fail('identity', new SfProjectCopyText("/source_4ce341c2c04fdc24dd313951",'WorldRelease 世界身份不完整'))
  }
  const selectedTables = exactUniqueStrings(manifest.selectedTables, 'selectedTables')
  if (selectedTables.some(table => !WORLD_SEMANTIC_TABLES.has(table))) {
    fail('ownership', new SfProjectCopyText("/source_e2188358530b834c20d31239",'WorldRelease 含非世界语义表'))
  }
  if (!isRecord(manifest.records)
    || Object.keys(manifest.records).length !== selectedTables.length
    || Object.keys(manifest.records).some(table => !selectedTables.includes(table))
    || Object.values(manifest.records).some(rows => !Array.isArray(rows))) {
    fail('records', new SfProjectCopyText("/source_8f93861e5664dd0869ea8bc1",'records 必须与 selectedTables 精确闭合'))
  }
  if (!Array.isArray(manifest.dependencies)
    || manifest.dependencies.length !== selectedTables.length) {
    fail('dependencies', new SfProjectCopyText("/source_d2fe5faa291e5287e9efd624",'dependencies 必须与 selectedTables 精确闭合'))
  }
  const dependencies = new Map<string, WorldReleaseManifestV3['dependencies'][number]>()
  for (const dependency of manifest.dependencies) {
    if (!dependency || typeof dependency.table !== 'string'
      || dependencies.has(dependency.table) || !selectedTables.includes(dependency.table)
      || !Number.isSafeInteger(dependency.rowCount) || dependency.rowCount < 0
      || !HASH.test(dependency.contentHash)) {
      fail('dependencies', new SfProjectCopyText("/source_d87943feabbfe5154eb8129c",'WorldRelease dependency 非法、重复或越界'))
    }
    dependencies.set(dependency.table, dependency)
  }
  if (!Array.isArray(manifest.resourceCatalog)
    || manifest.resourceCatalog.length !== selectedTables.length) {
    fail('catalog', new SfProjectCopyText("/source_ea2a57bd7df26f73317cff24",'resourceCatalog 必须与 selectedTables 精确闭合'))
  }
  const resourceIds = new Set<string>()
  const catalogTables = new Set<string>()
  for (const resource of manifest.resourceCatalog) {
    if (!resource || typeof resource.resourceId !== 'string' || !resource.resourceId.trim()
      || typeof resource.resourceKind !== 'string' || !resource.resourceKind.trim()
      || !WORLD_CAPABILITY_AREAS.includes(resource.area)
      || typeof resource.table !== 'string' || !selectedTables.includes(resource.table)
      || resourceIds.has(resource.resourceId) || catalogTables.has(resource.table)
      || !Number.isSafeInteger(resource.rowCount) || resource.rowCount < 0
      || !HASH.test(resource.contentHash)) {
      fail('catalog', new SfProjectCopyText("/source_518ae8fdd36988bbeb59ea52",'resourceCatalog 项非法、重复或越界'))
    }
    const dependency = dependencies.get(resource.table)
    const registered = WORLD_SEMANTIC_BY_TABLE.get(resource.table)?.worldSemantic
    if (!dependency || dependency.rowCount !== resource.rowCount
      || dependency.contentHash !== resource.contentHash
      || !registered || resource.area !== registered.area
      || resource.resourceKind !== registered.resourceKind
      || resource.resourceId !== semanticResourceId(manifest.worldCode, resource.table)) {
      fail('catalog', new SfProjectCopyText("/source_6bc7732490968cbfa10fe690",'resourceCatalog 与 dependency/PROJECT_TABLES 语义身份不一致'))
    }
    resourceIds.add(resource.resourceId)
    catalogTables.add(resource.table)
  }
  if (!Array.isArray(manifest.capabilityProfile)
    || manifest.capabilityProfile.length !== WORLD_CAPABILITY_AREAS.length) {
    fail('capabilities', new SfProjectCopyText("/source_88aff48d87b9e86a734d814d",'capabilityProfile 必须覆盖全部世界能力域'))
  }
  const capabilityAreas = new Set<WorldCapabilityArea>()
  for (const capability of manifest.capabilityProfile) {
    if (!capability || !WORLD_CAPABILITY_AREAS.includes(capability.area)
      || capabilityAreas.has(capability.area)
      || !Number.isSafeInteger(capability.resourceCount) || capability.resourceCount < 0
      || !Number.isSafeInteger(capability.rowCount) || capability.rowCount < 0
      || !['missing', 'partial', 'available'].includes(capability.status)) {
      fail('capabilities', new SfProjectCopyText("/source_e15ca82b12a5eb170f55fd6f",'capabilityProfile 项非法或重复'))
    }
    capabilityAreas.add(capability.area)
  }
  try {
    assertWorldSemanticSnapshotV1(manifest.semanticSnapshot)
  } catch (error) {
    fail('snapshot', error instanceof Error ? error.message : new SfForwardedCopy("/source_03c987dd6d8842349489b753",'世界语义快照无效'))
  }
  if (!manifest.sourceManifest || !isRecord(manifest.sourceManifest)
    || !['world-draft', 'independent-work-derivation'].includes(manifest.sourceManifest.sourceKind)
    || manifest.sourceManifest.sourceWorldCode !== manifest.worldCode
    || !Array.isArray(manifest.sourceManifest.selectedResourceIds)
    || !Array.isArray(manifest.sourceManifest.omittedResourceIds)
    || !HASH.test(manifest.sourceManifest.contentHash)) {
    fail('source-manifest', new SfProjectCopyText("/source_c30049616708e10fd0bfe1f8",'sourceManifest 身份或来源范围无效'))
  }
  if (new Set(manifest.sourceManifest.selectedResourceIds).size !== manifest.sourceManifest.selectedResourceIds.length
    || new Set(manifest.sourceManifest.omittedResourceIds).size !== manifest.sourceManifest.omittedResourceIds.length
    || manifest.sourceManifest.selectedResourceIds.some(id => manifest.sourceManifest!.omittedResourceIds.includes(id))) {
    fail('source-manifest', new SfProjectCopyText("/source_c7d3d645d30c1f4e24e6bb43",'sourceManifest 资源范围重复或相交'))
  }
  const expectedSelected = selectedTables.map(table => semanticResourceId(manifest.worldCode, table)).sort()
  const expectedOmitted = WORLD_SEMANTIC_SPECS
    .filter(spec => !selectedTables.includes(spec.name))
    .map(spec => semanticResourceId(manifest.worldCode, spec.name))
    .sort()
  if (JSON.stringify([...manifest.sourceManifest.selectedResourceIds].sort()) !== JSON.stringify(expectedSelected)
    || JSON.stringify([...manifest.sourceManifest.omittedResourceIds].sort()) !== JSON.stringify(expectedOmitted)) {
    fail('source-manifest', new SfProjectCopyText("/source_559a8ed58dd8ed2a9db02a5d",'sourceManifest selected/omitted 未与 PROJECT_TABLES 完整分区'))
  }
  return manifest as PureWorldReleaseManifestV3
}

export async function verifyPureWorldReleaseManifestV3(input: {
  manifest: string | unknown
  expectedContentHash?: string
  expectedWorldCode?: string
}): Promise<PureWorldReleaseManifestV3> {
  const manifest = parsePureWorldReleaseManifestV3(input.manifest)
  if (input.expectedWorldCode != null && manifest.worldCode !== input.expectedWorldCode) {
    fail('identity', new SfProjectCopyText("/source_8ee05e1183a5e238df8350dd",'manifest worldCode 与冻结发布身份不一致'))
  }
  if (input.expectedContentHash != null) {
    if (!HASH.test(input.expectedContentHash)
      || await hashWorldReleaseValueV1(manifest) !== input.expectedContentHash) {
      fail('content-hash', new SfProjectCopyText("/source_3434bed2e0585556e612d7a0",'WorldRelease contentHash 不匹配'))
    }
  }
  for (const resource of manifest.resourceCatalog) {
    const rows = manifest.records[resource.table]!
    if (rows.length !== resource.rowCount
      || await hashWorldReleaseValueV1(rows) !== resource.contentHash) {
      fail('resource-hash', ((sfDetailP05)=>new SfProjectCopyText("/source_8d7e975a52140103280dce97",`世界资源 ${sfDetailP05} 行数或 hash 损坏`,{p0:sfDetailP05}))(sfCopyParameter(resource.resourceId)))
    }
  }
  for (const area of WORLD_CAPABILITY_AREAS) {
    const capability = manifest.capabilityProfile.find(item => item.area === area)!
    const areaSpecs = WORLD_SEMANTIC_SPECS.filter(spec => spec.worldSemantic?.area === area)
    const resources = manifest.resourceCatalog.filter(resource => resource.area === area)
    const rowCount = resources.reduce((sum, resource) => sum + resource.rowCount, 0)
    const selectedResourceCount = resources.length
    const omittedResourceCount = areaSpecs.length - selectedResourceCount
    const latestRevisions = resources
      .map(resource => resource.latestRevision)
      .filter((value): value is number => value != null)
    const expected = {
      area,
      resourceCount: areaSpecs.length,
      rowCount,
      status: rowCount === 0
        ? 'missing'
        : omittedResourceCount === 0 && resources.every(resource => resource.rowCount > 0)
          ? 'available'
          : 'partial',
      selectionStatus: selectedResourceCount === 0
        ? 'omitted'
        : omittedResourceCount === 0
          ? 'selected'
          : 'partial-selection',
      selectedResourceCount,
      omittedResourceCount,
      confirmedRowCount: resources.reduce((sum, resource) => sum + (resource.confirmedRowCount ?? 0), 0),
      candidateRowCount: resources.reduce((sum, resource) => sum + (resource.candidateRowCount ?? 0), 0),
      conflictRowCount: resources.reduce((sum, resource) => sum + (resource.conflictRowCount ?? 0), 0),
      omittedRowCount: resources.reduce((sum, resource) => sum + (resource.omittedRowCount ?? 0), 0),
      latestRevision: latestRevisions.length ? Math.max(...latestRevisions) : null,
      originalEvidenceAvailable: rowCount > 0,
      queryableIndexAvailable: rowCount > 0,
    }
    // The historical v3 producer also counted rows in omitted tables and
    // included their latest revision. Those rows are deliberately absent from
    // the package, so only the selected portion can be reconstructed here.
    // Preserve these observational counters without using them as availability
    // or read authority. Selection, actual row counts and all other fields
    // remain exact; a fully selected area still has an exact aggregate.
    if (omittedResourceCount > 0) {
      if (!Number.isSafeInteger(capability.omittedRowCount)
        || capability.omittedRowCount! < expected.omittedRowCount) {
        fail('capabilities', ((sfDetailP06)=>new SfProjectCopyText("/source_6cf70b7edcdaf1762dae5949",`未选入资源计数非法:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(area)))
      }
      if (capability.omittedRowCount! > expected.omittedRowCount) {
        const latest = capability.latestRevision
        if (latest !== null && (!Number.isSafeInteger(latest) || latest! < 0)
          || expected.latestRevision !== null && (latest === null || latest! < expected.latestRevision)) {
          fail('capabilities', ((sfDetailP07)=>new SfProjectCopyText("/source_8e8c161b835d07f4149108e1",`未选入资源修订统计非法:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(area)))
        }
        expected.latestRevision = latest ?? null
      }
      expected.omittedRowCount = capability.omittedRowCount!
    }
    if (await hashWorldReleaseValueV1(capability) !== await hashWorldReleaseValueV1(expected)) {
      fail('capabilities', ((sfDetailP08)=>new SfProjectCopyText("/source_213d015e0b68f85b2de3686a",`capabilityProfile 与 catalog/PROJECT_TABLES 不一致:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(area)))
    }
  }
  const { contentHash: _sourceHash, ...sourceManifestBody } = manifest.sourceManifest
  if (await hashWorldReleaseValueV1(sourceManifestBody) !== manifest.sourceManifest.contentHash) {
    fail('source-manifest-hash', new SfProjectCopyText("/source_e4a0e3ffe36264786f1cdb2c",'sourceManifest contentHash 不匹配'))
  }
  return manifest
}

export async function verifyPureWorldReleaseRecordV3(
  release: WorldRelease,
): Promise<PureWorldReleaseManifestV3> {
  if (!release.id || !Number.isSafeInteger(release.id)) fail('release-id', new SfProjectCopyText("/source_4b396dfd3172241e2d4bd64c",'WorldRelease 缺少本地记录 ID'))
  return verifyPureWorldReleaseManifestV3({
    manifest: release.manifestJson,
    expectedContentHash: release.contentHash,
    expectedWorldCode: release.sourceWorldCode,
  })
}

export type VerifiedWorldReleaseV1 =
  | { version: 3; manifest: PureWorldReleaseManifestV3; index: null; readiness: 'legacy' }
  | { version: 4; manifest: WorldReleaseManifestV4; index: NarrativeIndexV1 | null; readiness: 'ready' | 'rebuilt' | 'unavailable' }

/** Single version-dispatch boundary. Never reinterpret old bytes with a new
 * registry, canonicalizer or index recipe. Unknown versions fail closed. */
export async function verifyWorldReleaseManifestV1(input: {
  manifest: string | unknown
  expectedContentHash?: string
  expectedWorldCode?: string
  index?: unknown
  mode?: 'complete' | 'source-only'
}): Promise<VerifiedWorldReleaseV1> {
  // compilerVersion is forbidden by the frozen v3 contract and is the first
  // root key of canonical v4 wire. Dispatch it directly to the COMPLETE v4
  // verifier, which still checks schema, version, canonical bytes, source
  // reprojection and index. No second full JSON tree is needed just to route.
  // Object v4 inputs must likewise reach its strict capture before any lossy
  // JSON.stringify could drop undefined, normalize -0 or invoke toJSON.
  const candidate = input.manifest
  const v4Wire = typeof candidate === 'string' && candidate.startsWith('{"compilerVersion":')
  const v4Object = isRecord(candidate) && (Object.getOwnPropertyDescriptor(candidate, 'version')?.value === 4
    || Object.prototype.hasOwnProperty.call(candidate, 'compilerVersion'))
  if (v4Wire || v4Object) return { version: 4, ...await verifyWorldReleaseContentV4(input) }
  const original = typeof input.manifest === 'string' ? input.manifest : JSON.stringify(input.manifest)
  const parsed = parseJson(original)
  if (!isRecord(parsed) || parsed.schema !== 'storyforge.world-release') fail('root', new SfProjectCopyText("/source_7efd6362b994ca5b845c274a",'不是已登记的世界封存内容'))
  if (parsed.version === 3) {
    if (input.index !== undefined) fail('legacy-index', new SfProjectCopyText("/source_d4c32c732e4b129ec605ba0a",'v3 不承诺 v4 索引，不能附加索引冒充升级'))
    return { version: 3, manifest: await verifyPureWorldReleaseManifestV3({ ...input, manifest: parsed }), index: null, readiness: 'legacy' }
  }
  if (parsed.version === 4) {
    const verified = await verifyWorldReleaseContentV4({ ...input, manifest: typeof input.manifest === 'string' ? original : candidate })
    return { version: 4, ...verified }
  }
  return fail('version', new SfProjectCopyText("/source_d52ea5f6568c2febb6e8c805",'未知 WorldRelease 版本，无法按当前合同验证'))
}

/** Match a built-in edition across installations while preserving portable row
 * identities, relationships and content. WorldRelease identity stays distinct. */
export async function readWorldReleaseEditionV3(input: Parameters<typeof verifyPureWorldReleaseManifestV3>[0]) {
  const manifest = await verifyPureWorldReleaseManifestV3(input)
  const content = Object.fromEntries(Object.entries(manifest.records).filter(([, rows]) => rows.length).map(([table, rows]) => [
    table, rows.map(row => {
      if (!isRecord(row)) fail('records', new SfProjectCopyText("/source_d491696021275eb3094582dc",'封存作品版本含无效语义记录'))
      const { createdAt: _created, updatedAt: _updated, ragDocumentId: _localDocument, ...portable } = row
      return portable
    }),
  ]))
  return {
    editionHash: await hashWorldReleaseValueV1(content),
    sourceWorkspaceUid: manifest.sourceManifest.sourceWorkspaceUid,
    sourceWorkCode: manifest.sourceManifest.sourceWorkCode,
  }
}

export async function verifyWorldReleaseRecordV1(release: WorldRelease): Promise<VerifiedWorldReleaseV1> {
  if (!release.id || !Number.isSafeInteger(release.id)) fail('release-id', new SfProjectCopyText("/source_4b396dfd3172241e2d4bd64c",'WorldRelease 缺少本地记录 ID'))
  return verifyWorldReleaseManifestV1({ manifest: release.manifestJson,
    expectedContentHash: release.contentHash, expectedWorldCode: release.sourceWorldCode })
}
