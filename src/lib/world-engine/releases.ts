import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { ProjectCopyText as SfProjectCopyText, ProjectCopyDiagnosticError as LocalizedConflictError } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { PROJECT_TABLES } from '../registry/project-tables'
import { WORLD_CAPABILITY_AREAS_V3 as WORLD_CAPABILITY_AREAS, WORLD_SEMANTIC_REGISTRY_V3 as V3_TABLES, type WorldSemanticTableV3 } from './semantic-registry-v3'
import type {
  WorldRelease,
  WorldReleaseManifestV3,
  WorldSemanticSnapshotV1,
  WorldRevision,
  WorkspaceScope,
} from '../types'
import type { WorldReleaseSection } from '../registry/types'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import {
  deriveStrictExportProjectSnapshot,
  deriveStrictExportProjectSnapshotInCurrentTransaction,
  type StrictProjectExportSnapshot,
} from '../export/registry-export'
import { isShareableWorld } from './world-identity'
import { effectiveWorkKind } from '../workspace/work-kind'
import { verifyWorldReleaseManifestV1, verifyWorldReleaseRecordV1 } from './release-codec'
import { canonicalWorldReleaseJsonV1, hashWorldReleaseValueV1 } from './release-hash'
import { isWorkCode, isWorkspaceUid } from '../memory/identity'
import { NARRATIVE_DOMAIN_FIELDS_V1 } from '../narrative-domain/codec'
import Dexie, { type Table, type Transaction } from 'dexie'
import { readWorldPublicationAuthorityV1 } from './publication-origin'
import { worldRevisionOriginV1 } from './publication-origin-contract'
import { captureWorldReleaseInputV4, captureWorldReleaseInputInTransactionV4, narrativeReleaseCaptureTablesV4, type WorldReleaseInputV4 } from './narrative-release-capture'
import { compileNarrativeReleaseInWorkerV1 } from './narrative-release-worker'
import { verifyWorldReleaseContentV4 } from './narrative-release-v4'
import type { NarrativeDomainCompilerV4, WorldReleaseCompiledV4 } from '../types/narrative-release'
import { WORLD_SEMANTIC_REGISTRY_V4 } from './semantic-registry-v4'
import { canonicalNarrativeJsonV1 } from './narrative-json'

export class WorldReleaseConflictError extends LocalizedConflictError {}

export const WORLD_RELEASE_SECTIONS: ReadonlyArray<{
  key: WorldReleaseSection
  label: string
  description: string
}> = [
  { key: 'foundation', label: '世界基础', description: '自然、人文、规则、地点、实体、词条与多世界结构' },
  { key: 'characters', label: '角色与关系', description: '角色主档、关系与已确认认知' },
  { key: 'narrative', label: '故事设计', description: '故事核心、主线支线、年表、事实与伏笔' },
  { key: 'outline', label: '大纲、细纲与正文', description: '卷章结构、场景级细纲及作者确认正文' },
]

export function worldReleaseSectionTables(section: WorldReleaseSection, version: 3 | 4 = 3): string[] {
  const areas = section === 'foundation'
    ? new Set(['foundation', 'entities', 'multi-world'])
    : section === 'characters'
      ? new Set(['characters', 'relations'])
      : section === 'narrative'
        ? new Set(['story', 'storylines'])
        : new Set(['outline', 'detailed-outline', 'manuscript'])
  return (version === 4 ? WORLD_SEMANTIC_REGISTRY_V4.tables : V3_TABLES)
    .filter(spec => spec.worldSemantic && areas.has(spec.worldSemantic.area))
    .map(spec => spec.name)
}

export function stableJson(value: unknown): string {
  return canonicalWorldReleaseJsonV1(value)
}

function strictSnapshotContentJson(snapshot: StrictProjectExportSnapshot): string {
  // exportedAt is backup transport metadata, not source content. Normalizing
  // it lets the transaction compare two exact registry snapshots without
  // invoking WebCrypto while IndexedDB must remain live. `ownership` is also
  // transport metadata: an explicit non-active Work release legitimately uses
  // a different export root while the stored project/World/Work rows remain
  // identical and are still compared below.
  const { ownership: _transportOwnership, ...content } = snapshot.data
  return stableJson({ ...content, exportedAt: 0 })
}

/** Canonical content hash used by WorldRevision and WorldRelease integrity checks. */
export async function hashWorldReleaseManifestV1(value: unknown): Promise<string> {
  return hashWorldReleaseValueV1(value)
}

/** Portable, content-bound identity. The local numeric row id is deliberately
 * excluded so export/import reference remapping cannot change the identity. */
export function worldReleaseUidV1(input: {
  worldCode: string
  version: number
  contentHash: string
}): string {
  return `WR-${encodeURIComponent(input.worldCode)}-v${input.version}-${input.contentHash.slice(0, 24)}`
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function rowMatchesScope(row: Record<string, unknown>, worldExportId: number, workExportId: number): boolean {
  return row._worldOwnerExportId === worldExportId || row._workOwnerExportId === workExportId
}

function isSemanticCanonRow(spec: WorldSemanticTableV3, row: Record<string, unknown>): boolean {
  const policy = spec.worldSemantic
  if (!policy) return false
  if (policy.canonPolicy === 'authoritative-table') return true
  const status = policy.statusField ? row[policy.statusField] : undefined
  return typeof status === 'string' && Boolean(policy.confirmedStatusValues?.includes(status))
}

interface SemanticSelectionStatsV1 {
  table: string
  selected: boolean
  confirmedRowCount: number
  candidateRowCount: number
  conflictRowCount: number
  omittedRowCount: number
  latestRevision: number | null
}

function semanticExcludedState(
  spec: WorldSemanticTableV3,
  row: Record<string, unknown>,
): 'candidate' | 'conflict' | 'omitted' {
  const status = spec.worldSemantic?.statusField
    ? String(row[spec.worldSemantic.statusField] ?? '').trim().toLocaleLowerCase('en-US')
    : ''
  if (['conflict', 'conflicted', 'contradicted', 'disputed', 'stale', 'source-missing', 'invalid-range'].includes(status)) return 'conflict'
  if (['candidate', 'proposed', 'proposal', 'pending', 'draft', 'suggested'].includes(status)) return 'candidate'
  return 'omitted'
}

function latestSemanticRevision(rows: readonly Record<string, unknown>[]): number | null {
  const values = rows.flatMap(row => [row.updatedAt, row.createdAt, row.revision, row.version])
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  return values.length ? Math.max(...values) : null
}

async function buildWorldSemanticSnapshot(input: {
  scope: WorkspaceScope
  requestedTables: string[]
  strictSnapshot?: StrictProjectExportSnapshot
}): Promise<{
  semanticSnapshot: WorldSemanticSnapshotV1
  records: Record<string, unknown[]>
  semanticSelectionStats: SemanticSelectionStatsV1[]
}> {
  const snapshot = input.strictSnapshot
    ?? await deriveStrictExportProjectSnapshot(input.scope.projectId)
  const backup = snapshot.data
  if (!backup.ownership || !backup.worlds || !backup.works) throw new SfProjectCopyError("/source_9b4367f387c4731cea96caa4", '[release] 当前严格快照缺少所有权根')
  const worldExportId = snapshot.exportIds.get('worlds')?.get(input.scope.worldId)
  const workExportId = snapshot.exportIds.get('works')?.get(input.scope.workId)
  const worldRoot = backup.worlds.find(row => row._exportId === worldExportId)
  const workRoot = backup.works.find(row => row._exportId === workExportId)
  if (!worldRoot || !workRoot) throw new SfProjectCopyError("/source_bd531890c6e23e86afcf3e9b", '[release] 当前 World/Work 不在严格备份中')
  const portableWorldId = worldRoot._exportId
  const portableWorkId = workRoot._exportId
  const sourceProject = clone(backup.project) as Record<string, unknown>
  const project: Record<string, unknown> = {
    workspaceUid: sourceProject.workspaceUid,
    workspacePurpose: 'world-engine',
    name: worldRoot.name ?? workRoot.title,
    enableMultiWorld: Boolean(sourceProject.enableMultiWorld),
    _activeWorldExportId: portableWorldId,
    _activeWorkExportId: portableWorkId,
    createdAt: 0,
    updatedAt: 0,
  }
  const semanticSnapshot: WorldSemanticSnapshotV1 = {
    schema: 'storyforge.world-semantic-snapshot',
    version: 1,
    ownership: { contractVersion: 1, worldExportId: portableWorldId, workExportId: portableWorkId },
    project,
    worlds: [clone(worldRoot)],
    works: [{ ...clone(workRoot), _activeCharacterDrivenPlanExportId: null }],
  }
  const source = backup as unknown as Record<string, unknown>
  const requestedTableSet = new Set(input.requestedTables)
  const semanticSelectionStats = V3_TABLES.filter(spec => spec.worldSemantic).map(spec => {
    const rows = Array.isArray(source[spec.name])
      ? clone(source[spec.name] as Record<string, unknown>[])
        .filter(row => rowMatchesScope(row, portableWorldId, portableWorkId))
      : []
    const selected = requestedTableSet.has(spec.name)
    if (!selected) {
      return {
        table: spec.name,
        selected,
        confirmedRowCount: 0,
        candidateRowCount: 0,
        conflictRowCount: 0,
        omittedRowCount: rows.length,
        latestRevision: latestSemanticRevision(rows),
      }
    }
    const confirmed = rows.filter(row => isSemanticCanonRow(spec, row))
    const excluded = rows.filter(row => !isSemanticCanonRow(spec, row)).map(row => semanticExcludedState(spec, row))
    return {
      table: spec.name,
      selected,
      confirmedRowCount: confirmed.length,
      candidateRowCount: excluded.filter(state => state === 'candidate').length,
      conflictRowCount: excluded.filter(state => state === 'conflict').length,
      omittedRowCount: excluded.filter(state => state === 'omitted').length,
      latestRevision: latestSemanticRevision(rows),
    }
  })
  const records: Record<string, unknown[]> = {}
  for (const tableName of input.requestedTables) {
    if (tableName === 'worlds' || tableName === 'works' || tableName === 'worldReleases') continue
    const rows = Array.isArray(source[tableName]) ? clone(source[tableName] as Record<string, unknown>[]) : []
    const spec = V3_TABLES.find(candidate => candidate.name === tableName)
    if (!spec?.worldSemantic) throw ((sfErrorP02) => new SfProjectCopyError("/source_d4752b3a52e55e0c13c81afb", `[release] ${sfErrorP02} 未登记为世界语义资源`, {p0: sfErrorP02}))(`${(tableName)}`)
    records[tableName] = rows
      .filter(row => rowMatchesScope(row, portableWorldId, portableWorkId))
      .filter(row => isSemanticCanonRow(spec, row))
    if ((records[tableName] as Record<string, unknown>[]).some(row => NARRATIVE_DOMAIN_FIELDS_V1
      .some(field => field in row || `_${field}Portable` in row))) {
      throw new SfProjectCopyError("/source_4cb5ed6d8ec8f6c6cbb89942", '[release] 带叙事注释的来源需要 v4 封存；v3 无法表达其证据与可见范围')
    }
  }
  const portableWorks = semanticSnapshot.works
  portableWorks[0]._activeCharacterDrivenPlanExportId = null
  portableWorks[0]._activeNarrativeModuleExportId = null
  for (const field of ['coverImage', 'writingStyleId', 'methodologyId']) delete portableWorks[0][field]
  // A WorldRelease owns semantic world content, not a source product workflow.
  // Its materialization root is therefore a neutral current-schema novel Work;
  // workflow fields below are fixed scaffolding defaults, never copied source state.
  portableWorks[0].kind = 'novel'
  portableWorks[0].novelProfile = 'long'
  portableWorks[0].status = 'drafting'
  portableWorks[0].targetWordCount = 0
  portableWorks[0].currentWordCount = 0
  portableWorks[0].includeCultivationProgressInAI = false
  portableWorks[0].postAdoptionPolicy = 'suggest'
  portableWorks[0].postAdoptionTaskTypes = ['organization', 'memory', 'retrieval', 'consistency']
  portableWorks[0].postAdoptionBudget = {
    maxModelCalls: 2,
    maxInputTokens: 48_000,
    maxOutputTokens: 16_000,
    maxCostUsd: 0.25,
    allowUnknownCost: false,
  }
  return {
    semanticSnapshot,
    records,
    semanticSelectionStats,
  }
}

async function buildWorldReleaseManifestInternal(input: {
  scope: WorkspaceScope
  selectedTables?: string[]
}, strictSnapshot?: StrictProjectExportSnapshot, options?: {
  allowInternalSource?: boolean
  sourceKind?: 'world-draft' | 'independent-work-derivation'
}): Promise<WorldReleaseManifestV3> {
  const scope = await resolveScope({ scope: input.scope })
  const world = await db.worlds.get(scope.worldId)
  if (!world || world.projectId !== scope.projectId) throw new SfProjectCopyError("/source_f57942bd11a0559574ef9317", '[release] World 不属于当前工作区')
  if (!options?.allowInternalSource && !isShareableWorld(world)) {
    throw new SfProjectCopyError("/source_38b680d0698a2c109d8d3c70", '[release] 独立作品的内部作用域不能直接发布；请先显式派生世界草稿')
  }
  const publishable = V3_TABLES.filter(spec => spec.worldSemantic)
  const requested = input.selectedTables ?? publishable.map(spec => spec.name)
  const unknown = requested.filter(name => !publishable.some(spec => spec.name === name))
  if (unknown.length) throw ((sfErrorP0) => new SfProjectCopyError("/source_7785c4a06fb1a4b17524ae89", `[release] 表未登记为可发布:${sfErrorP0}`, {p0: sfErrorP0}))(`${(unknown.join(', '))}`)
  const selectedTables = [...new Set(requested)]
  const { semanticSnapshot, records, semanticSelectionStats } = await buildWorldSemanticSnapshot({
    scope,
    requestedTables: selectedTables,
    strictSnapshot,
  })
  for (const tableName of selectedTables) records[tableName] ??= []
  const dependencies = await Promise.all(Object.entries(records).map(async ([table, rows]) => ({
    table,
    rowCount: rows.length,
    contentHash: await hashWorldReleaseValueV1(rows),
  })))
  const resourceCatalog = dependencies.map(dependency => {
    const semantic = V3_TABLES.find(spec => spec.name === dependency.table)!.worldSemantic!
    const stats = semanticSelectionStats.find(item => item.table === dependency.table)!
    return {
      // Public release coordinates describe semantic capabilities. The
      // physical table remains an internal import locator and must never leak
      // into product adapters or prompts.
      resourceId: `world:${world.code}:semantic:${semantic.area}:${semantic.resourceKind}`,
      resourceKind: semantic.resourceKind,
      area: semantic.area,
      table: dependency.table,
      rowCount: dependency.rowCount,
      contentHash: dependency.contentHash,
      confirmedRowCount: stats.confirmedRowCount,
      candidateRowCount: stats.candidateRowCount,
      conflictRowCount: stats.conflictRowCount,
      omittedRowCount: stats.omittedRowCount,
      latestRevision: stats.latestRevision,
    }
  })
  const capabilityProfile = WORLD_CAPABILITY_AREAS.map(area => {
    const areaSpecs = V3_TABLES.filter(spec => spec.worldSemantic?.area === area)
    const areaStats = semanticSelectionStats.filter(item => areaSpecs.some(spec => spec.name === item.table))
    const resources = resourceCatalog.filter(resource => resource.area === area)
    const rowCount = resources.reduce((sum, resource) => sum + resource.rowCount, 0)
    const selectedResourceCount = areaStats.filter(item => item.selected).length
    const omittedResourceCount = areaStats.length - selectedResourceCount
    const latestRevisions = areaStats.map(item => item.latestRevision).filter((value): value is number => value != null)
    return {
      area,
      resourceCount: areaStats.length,
      rowCount,
      status: rowCount === 0
        ? 'missing' as const
        : omittedResourceCount === 0 && resources.every(resource => resource.rowCount > 0)
          ? 'available' as const
          : 'partial' as const,
      selectionStatus: selectedResourceCount === 0
        ? 'omitted' as const
        : omittedResourceCount === 0
          ? 'selected' as const
          : 'partial-selection' as const,
      selectedResourceCount,
      omittedResourceCount,
      confirmedRowCount: areaStats.reduce((sum, item) => sum + item.confirmedRowCount, 0),
      candidateRowCount: areaStats.reduce((sum, item) => sum + item.candidateRowCount, 0),
      conflictRowCount: areaStats.reduce((sum, item) => sum + item.conflictRowCount, 0),
      omittedRowCount: areaStats.reduce((sum, item) => sum + item.omittedRowCount, 0),
      latestRevision: latestRevisions.length ? Math.max(...latestRevisions) : null,
      originalEvidenceAvailable: rowCount > 0,
      queryableIndexAvailable: rowCount > 0,
    }
  })
  const work = await db.works.get(scope.workId)
  const project = await db.projects.get(scope.projectId)
  if (!project || !work || !isWorkspaceUid(project.workspaceUid) || !isWorkCode(work.code)) {
    throw new SfProjectCopyError("/source_7894a64b583a0744be4d51c9", '[release] 工作区或作品缺少当前架构的稳定身份')
  }
  const semanticResourceId = (spec: WorldSemanticTableV3) =>
    `world:${world.code}:semantic:${spec.worldSemantic!.area}:${spec.worldSemantic!.resourceKind}`
  const selectedResourceIds = publishable.filter(spec => selectedTables.includes(spec.name)).map(semanticResourceId)
  const omittedResourceIds = publishable.filter(spec => !selectedTables.includes(spec.name)).map(semanticResourceId)
  const sourceManifestBase = {
    sourceKind: options?.sourceKind ?? 'world-draft' as const,
    sourceWorkspaceUid: project.workspaceUid,
    sourceWorldCode: world.code,
    sourceWorkCode: work.code,
    selectedResourceIds,
    omittedResourceIds,
  }
  const sourceManifest = { ...sourceManifestBase, contentHash: await hashWorldReleaseValueV1(sourceManifestBase) }
  return {
    schema: 'storyforge.world-release',
    version: 3,
    semanticContract: 3,
    worldCode: world.code,
    worldName: world.name,
    workTitle: work.title,
    selectedTables,
    dependencies,
    records,
    semanticSnapshot,
    capabilityProfile,
    resourceCatalog,
    sourceManifest,
  }
}

export async function buildWorldReleaseManifest(input: {
  scope: WorkspaceScope
  selectedTables?: string[]
}, strictSnapshot?: StrictProjectExportSnapshot): Promise<WorldReleaseManifestV3> {
  return buildWorldReleaseManifestInternal(input, strictSnapshot)
}

export async function previewWorldRevisionV3(input: { scope: WorkspaceScope; selectedTables?: string[] }) {
  const manifest = await buildWorldReleaseManifest(input)
  return {
    revisionHash: await hashWorldReleaseManifestV1(manifest),
    worldName: manifest.worldName,
    capabilities: manifest.capabilityProfile,
  }
}

/**
 * ARCH-01: capture a novel's confirmed semantic Canon for an explicit,
 * immutable derivation.  This never publishes the source's internal scope.
 */
export async function buildIndependentWorkWorldSnapshot(input: {
  scope: WorkspaceScope
  selectedTables?: string[]
}): Promise<WorldReleaseManifestV3> {
  const scope = await resolveScope({ scope: input.scope })
  const [project, world, work] = await Promise.all([
    db.projects.get(scope.projectId),
    db.worlds.get(scope.worldId),
    db.works.get(scope.workId),
  ])
  if (!project || !world || !work) throw new SfProjectCopyError("/source_09a8818caf50953235880c33", '[derivation] 源作品作用域不存在')
  if (project.workspacePurpose === 'world-engine' || isShareableWorld(world)) {
    throw new SfProjectCopyError("/source_912b77ad91b703025531d246", '[derivation] 该来源已经是世界引擎，不需要再次派生')
  }
  if (effectiveWorkKind(work) !== 'novel') {
    throw new SfProjectCopyError("/source_59472c79b838325f639fbf23", '[derivation] 只有长篇或短篇小说可以显式派生世界')
  }
  const manifest = await buildWorldReleaseManifestInternal({
    scope,
    selectedTables: input.selectedTables,
  }, undefined, {
    allowInternalSource: true,
    sourceKind: 'independent-work-derivation',
  })
  manifest.workTitle = work.title
  return manifest
}

export async function createWorldRevision(input: {
  scope: WorkspaceScope
  label: string
  parentRevisionId?: number | null
  selectedTables?: string[]
  /** Explicit v4 opt-in until its author-facing readiness gate is released. */
  formatVersion?: 3 | 4
  compilerVersion?: NarrativeDomainCompilerV4
  /** Explicit source Work lineage for world-engine-owned draft authoring. */
  includeWorkSources?: boolean
  signal?: AbortSignal
  /** A caller can bind a native author confirmation to a previewed v3 draft. */
  expectedContentHash?: string
  assertCommitAuthority?: () => void | Promise<void>
}): Promise<WorldRevision> {
  input = { ...input, scope: { ...input.scope }, selectedTables: input.selectedTables && [...input.selectedTables] }
  if (input.formatVersion !== undefined && input.formatVersion !== 3 && input.formatVersion !== 4) throw new SfProjectCopyError("/source_967a645f6a499afa1b2827f4", '[release] 未知封存格式')
  if (input.compilerVersion !== undefined && input.formatVersion !== 4) throw new SfProjectCopyError("/source_8c63e53021aae9519cb5517a", '[release] 编译器版本只能用于明确的 v4 封存')
  if (input.formatVersion === 4) {
    if (input.expectedContentHash !== undefined || input.assertCommitAuthority) throw new SfProjectCopyError('/source_21572c0145093fa32b9cb290', '[release] v4 封存需要自己的编译校验与确认')
    return createNarrativeWorldRevisionV4(input)
  }
  const scope = await resolveScope({ scope: input.scope })
  if (input.parentRevisionId != null) {
    const parent = await db.worldRevisions.get(input.parentRevisionId)
    if (!parent || parent.worldId !== scope.worldId || parent.projectId !== scope.projectId) {
      throw new SfProjectCopyError("/source_bd66f61479d5e9bf9d28926a", '[release] 父修订不属于当前 World')
    }
  }
  const sourceSnapshot = await deriveStrictExportProjectSnapshot(scope.projectId)
  const sourceSnapshotJson = strictSnapshotContentJson(sourceSnapshot)
  const manifest = await buildWorldReleaseManifest({ ...input, scope }, sourceSnapshot)
  const manifestJson = stableJson(manifest)
  const contentHash = await hashWorldReleaseManifestV1(manifest)
  if (input.expectedContentHash !== undefined && input.expectedContentHash !== contentHash) {
    throw new WorldReleaseConflictError(new SfProjectCopyText('/source_73cbaa8ae867f17da4fba179', '[release] 世界内容已变化，请重新预览并确认封存'))
  }
  return db.transaction('rw', scopeTransactionTables(
    ...PROJECT_TABLES.map(spec => spec.table),
  ), async () => {
    const currentScope = await resolveScope({ scope })
    if (input.parentRevisionId != null) {
      const parent = await db.worldRevisions.get(input.parentRevisionId)
      if (!parent || parent.worldId !== currentScope.worldId || parent.projectId !== currentScope.projectId) {
        throw new SfProjectCopyError("/source_bd66f61479d5e9bf9d28926a", '[release] 父修订不属于当前 World')
      }
    }
    const strictSnapshot = await deriveStrictExportProjectSnapshotInCurrentTransaction(
      currentScope.projectId,
      currentScope,
    )
    if (strictSnapshotContentJson(strictSnapshot) !== sourceSnapshotJson) {
      throw new WorldReleaseConflictError(new SfProjectCopyText('/source_cf78078f90de95cf8c073f3f', '[release] 世界内容在修订冻结过程中发生变化，请重试'))
    }
    const revisions = await db.worldRevisions.where('worldId').equals(currentScope.worldId).toArray()
    const ts = Date.now()
    const row: WorldRevision = {
      projectId: currentScope.projectId,
      worldId: currentScope.worldId,
      parentRevisionId: input.parentRevisionId ?? null,
      revision: Math.max(0, ...revisions.map(item => item.revision)) + 1,
      label: input.label.trim() || `修订 ${revisions.length + 1}`,
      manifestJson,
      contentHash,
      publicationOrigin: worldRevisionOriginV1('author-seal', manifest, contentHash),
      createdAt: ts,
      updatedAt: ts,
    }
    const id = await db.worldRevisions.add(row) as number
    if (input.assertCommitAuthority) await input.assertCommitAuthority()
    return { ...row, id }
  })
}

async function createNarrativeWorldRevisionV4(input: {
  scope: WorkspaceScope; label: string; parentRevisionId?: number | null; selectedTables?: string[]; includeWorkSources?: boolean; signal?: AbortSignal
  compilerVersion?: NarrativeDomainCompilerV4
}): Promise<WorldRevision> {
  const captured = await captureWorldReleaseInputV4(input).catch(cause => {
    throw Object.assign(new Error('[release:capture] ' + (cause instanceof Error ? cause.message : String(cause))), { cause })
  })
  const compiled = await compileNarrativeReleaseInWorkerV1(captured.input, { signal: input.signal })
  return commitNarrativeWorldRevisionV4({ ...input, compilerVersion: captured.input.compilerVersion }, captured.inputJson, compiled)
}

/** Explicit seal of a completed compilation. Checkpoints are not authority:
 * verify the complete result against its original input, then compare that
 * input with current sources inside the single revision write transaction. */
export interface NarrativeWorldRevisionAuthorityV4 {
  tables: readonly Table[]
  before(transaction: Transaction): Promise<void>
  record(revision: WorldRevision, transaction: Transaction): Promise<void>
}

export async function sealPreparedNarrativeWorldRevisionV4(input: {
  scope: WorkspaceScope; label: string; parentRevisionId?: number | null
  includeWorkSources?: boolean
  capturedInput: WorldReleaseInputV4; result: Omit<WorldReleaseCompiledV4, 'manifestJson'>
}, authority?: NarrativeWorldRevisionAuthorityV4): Promise<WorldRevision> {
  const request = clone(input)
  const { narrative: _narrative, semanticRootHash: _root, indexDescriptor: _index, ...compiledSource } = request.result.manifest
  const inputJson = canonicalNarrativeJsonV1(request.capturedInput)
  if (canonicalNarrativeJsonV1(compiledSource) !== inputJson) throw new SfProjectCopyError("/source_f7ec0b5376cebc5864efee01", '[release] 编译结果与捕获来源不一致')
  await verifyWorldReleaseContentV4({ manifest: request.result.manifest, expectedContentHash: request.result.contentHash, index: request.result.index })
  return commitNarrativeWorldRevisionV4({ scope: request.scope, label: request.label, parentRevisionId: request.parentRevisionId,
    selectedTables: request.capturedInput.selectedTables, includeWorkSources: request.includeWorkSources,
    compilerVersion: request.capturedInput.compilerVersion },
  inputJson, { ...request.result, manifestJson: canonicalNarrativeJsonV1(request.result.manifest) }, authority)
}

async function commitNarrativeWorldRevisionV4(input: {
  scope: WorkspaceScope; label: string; parentRevisionId?: number | null; selectedTables?: string[]; includeWorkSources?: boolean; signal?: AbortSignal
  compilerVersion?: NarrativeDomainCompilerV4
}, inputJson: string, compiled: WorldReleaseCompiledV4, authority?: NarrativeWorldRevisionAuthorityV4): Promise<WorldRevision> {
  const label = input.label.trim() || getProjectCopy().text('/source_c63e5827d9ad8ddaf947f7eb')
  return db.transaction('rw', [...narrativeReleaseCaptureTablesV4(), db.worldRevisions, ...(authority?.tables ?? [])], async transaction => {
    if (input.signal?.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_95b857fa264e69707d494218', '编译已取消'))
    if (authority) await authority.before(transaction)
    const current = await Dexie.Promise.resolve(captureWorldReleaseInputInTransactionV4(input))
    if (canonicalNarrativeJsonV1(current) !== inputJson) throw new WorldReleaseConflictError(new SfProjectCopyText('/source_8e2eb5347e34cdb8c93b104b', '[release] 封存期间来源或审核状态已变化，请重新捕获'))
    const parentRevisionId = input.parentRevisionId ?? null
    if (parentRevisionId !== null) {
      const parent = await db.worldRevisions.get(parentRevisionId)
      if (!parent || parent.worldId !== input.scope.worldId || parent.projectId !== input.scope.projectId) throw new SfProjectCopyError("/source_bd66f61479d5e9bf9d28926a", '[release] 父修订不属于当前 World')
    }
    const revisions = await db.worldRevisions.where('worldId').equals(input.scope.worldId).toArray()
    const existing = revisions.find(row => row.projectId === input.scope.projectId && row.publicationOrigin?.kind === 'author-seal'
      && row.contentHash === compiled.contentHash && row.manifestJson === compiled.manifestJson
      && row.parentRevisionId === parentRevisionId && row.label === label)
    if (input.signal?.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_95b857fa264e69707d494218', '编译已取消'))
    if (existing) {
      if (authority) await authority.record(existing, transaction)
      return existing
    }
    const ts = Date.now()
    const row: WorldRevision = { projectId: input.scope.projectId, worldId: input.scope.worldId, parentRevisionId,
      revision: Math.max(0, ...revisions.map(item => item.revision)) + 1, label,
      manifestJson: compiled.manifestJson, contentHash: compiled.contentHash,
      publicationOrigin: worldRevisionOriginV1('author-seal', compiled.manifest, compiled.contentHash), createdAt: ts, updatedAt: ts }
    const id = await db.worldRevisions.add(row) as number
    const sealed = { ...row, id }
    if (authority) await authority.record(sealed, transaction)
    return sealed
  }).catch(cause => {
    if (cause instanceof WorldReleaseConflictError) throw cause
    throw Object.assign(new Error('[release:commit] ' + (cause instanceof Error ? cause.message : String(cause))), { cause })
  })
}

export async function publishWorldRevision(revisionId: number, label?: string, options: {
  expectedContentHash?: string
  assertCommitAuthority?: () => void | Promise<void>
} = {}): Promise<WorldRelease> {
  const { expectedContentHash, assertCommitAuthority } = options
  const revision = await db.worldRevisions.get(revisionId)
  if (!revision) throw new SfProjectCopyError("/source_86748034daab7d80da6dc89a", '[release] 修订不存在')
  if (expectedContentHash !== undefined && expectedContentHash !== revision.contentHash) {
    throw new WorldReleaseConflictError(new SfProjectCopyText('/source_7df4dd3e7b245d4e9d871579', '[release] 指定修订与已确认的内容校验不一致'))
  }
  const verified = await verifyWorldReleaseManifestV1({ manifest: revision.manifestJson, expectedContentHash: revision.contentHash })
  return db.transaction('rw', db.worldRevisions, db.worldReleases, db.worlds, db.projects, db.works, async () => {
    const currentRevision = await db.worldRevisions.get(revisionId)
    if (!currentRevision
      || currentRevision.manifestJson !== revision.manifestJson
      || currentRevision.contentHash !== revision.contentHash) {
      throw new WorldReleaseConflictError(new SfProjectCopyText('/source_e8fec83aba510372f73b37b1', '[release] 修订在发布过程中发生变化'))
    }
    const world = await db.worlds.get(currentRevision.worldId)
    if (!world || world.projectId !== currentRevision.projectId) throw new SfProjectCopyError("/source_b29078d8efbcdda6aca8eb59", '[release] 修订 World 不存在')
    if (!isShareableWorld(world)) throw new SfProjectCopyError("/source_3f02584aa7258380b21bfaf5", '[release] 内部作用域不能发布为 WorldRelease')
    if (verified.manifest.worldCode !== world.code) throw new SfProjectCopyError("/source_3cbc688996974d88df8320bf", '[release] 冻结内容与目标 World 身份不一致')
    const authority = await readWorldPublicationAuthorityV1({ ...currentRevision, revisionId,
      sourceWorldCode: world.code }, verified)
    if (!authority.author) throw new SfProjectCopyError("/source_eaa123f4dedbf8593400ee24", '[release] 只读缓存或未知作者来源不能冒充本地封存发布')
    const existing = await db.worldReleases.where('revisionId').equals(revisionId).first()
    if (existing) return existing
    const releases = await db.worldReleases.where('worldId').equals(currentRevision.worldId).toArray()
    const row: WorldRelease = {
      releaseUid: worldReleaseUidV1({
        worldCode: world.code,
        version: Math.max(0, ...releases.map(item => item.version)) + 1,
        contentHash: currentRevision.contentHash,
      }),
      projectId: currentRevision.projectId,
      worldId: currentRevision.worldId,
      revisionId: currentRevision.id!,
      version: Math.max(0, ...releases.map(item => item.version)) + 1,
      label: label?.trim() || currentRevision.label,
      manifestJson: currentRevision.manifestJson,
      contentHash: currentRevision.contentHash,
      sourceWorldCode: world.code,
      createdAt: Date.now(),
    }
    const id = await db.worldReleases.add(row) as number
    const updatedAt = Date.now()
    await db.worlds.update(world.id!, { currentVersion: row.version, updatedAt })
    if (assertCommitAuthority) await assertCommitAuthority()
    return { ...row, id }
  })
}

export async function diffWorldRevisions(leftId: number, rightId: number): Promise<{
  added: string[]
  removed: string[]
  changed: string[]
}> {
  const [left, right] = await Promise.all([db.worldRevisions.get(leftId), db.worldRevisions.get(rightId)])
  if (!left || !right || left.worldId !== right.worldId) throw new SfProjectCopyError("/source_3ffcd22e7f57da74429ae81a", '[release] 只能比较同一 World 的修订')
  const [leftContent, rightContent] = await Promise.all([
    verifyWorldReleaseManifestV1({ manifest: left.manifestJson, expectedContentHash: left.contentHash }),
    verifyWorldReleaseManifestV1({ manifest: right.manifestJson, expectedContentHash: right.contentHash }),
  ])
  const leftRecords = leftContent.manifest.records
  const rightRecords = rightContent.manifest.records
  const names = new Set([...Object.keys(leftRecords), ...Object.keys(rightRecords)])
  const added: string[] = []; const removed: string[] = []; const changed: string[] = []
  for (const name of names) {
    if (!(name in leftRecords)) added.push(name)
    else if (!(name in rightRecords)) removed.push(name)
    else if (stableJson(leftRecords[name]) !== stableJson(rightRecords[name])) changed.push(name)
  }
  return { added, removed, changed }
}

export async function assertReleaseUnchanged(releaseId: number): Promise<void> {
  const release = await db.worldReleases.get(releaseId)
  if (!release) throw new SfProjectCopyError("/source_4ec8b10323b2e202f351977a", '[release] 发布版本不存在')
  await verifyWorldReleaseRecordV1(release as WorldRelease & { id: number })
}

export async function listWorldRevisions(scope: WorkspaceScope): Promise<WorldRevision[]> {
  scope = await resolveScope({ scope })
  const world = await db.worlds.get(scope.worldId)
  if (!world || world.projectId !== scope.projectId) throw new SfProjectCopyError("/source_f57942bd11a0559574ef9317", '[release] World 不属于当前工作区')
  const rows = await db.worldRevisions.where('worldId').equals(scope.worldId).toArray()
  return rows.sort((left, right) => right.revision - left.revision)
}

/** Read the owner and format needed to authorize an explicit publication. */
export async function readWorldRevisionPublicationCandidateV1(scope: WorkspaceScope, revisionId: number) {
  scope = await resolveScope({ scope })
  const revision = await db.worldRevisions.get(revisionId)
  if (!revision || revision.projectId !== scope.projectId || revision.worldId !== scope.worldId
    || revision.publicationOrigin?.kind === 'reference-cache') return null
  const { version } = JSON.parse(revision.manifestJson) as { version?: unknown }
  if (version !== 3 && version !== 4) throw new SfProjectCopyError('/source_bcf1b74282c39815049fad1f', '[release] 修订使用了未知的封存格式')
  return { label: revision.label, contentHash: revision.contentHash, formatVersion: version }
}

export async function listWorldReleases(scope: WorkspaceScope): Promise<WorldRelease[]> {
  scope = await resolveScope({ scope })
  const world = await db.worlds.get(scope.worldId)
  if (!world || world.projectId !== scope.projectId) throw new SfProjectCopyError("/source_f57942bd11a0559574ef9317", '[release] World 不属于当前工作区')
  const rows = await db.worldReleases.where('worldId').equals(scope.worldId).toArray()
  return rows.sort((left, right) => right.version - left.version)
}

async function checkWorldAuthorPublication(release: WorldRelease) {
  const verified = await verifyWorldReleaseRecordV1(release)
  const authority = await readWorldPublicationAuthorityV1(release, verified)
  return authority.author ? { formatVersion: verified.version, contentHash: release.contentHash } : null
}

/** The author outlet only opens a release with its own verified sealed
 * revision. Installed source packages are addressed by source declaration. */
export async function readWorldAuthorPublicationV1(scope: WorkspaceScope, releaseId: number) {
  const { projectId, worldId } = await resolveScope({ scope })
  const release = await db.worldReleases.get(releaseId)
  if (!release || release.projectId !== projectId || release.worldId !== worldId) return null
  const publication = await checkWorldAuthorPublication(release)
  return publication && { ...publication, label: release.label, version: release.version }
}

export async function listWorldAuthorPublicationsV1(scope: WorkspaceScope, options: {
  beforeVersion?: number
  includeNarrativePreview?: boolean
  limit: number
}) {
  const releases = await listWorldReleases(scope)
  const world = await db.worlds.get(scope.worldId)
  const rows: WorldRelease[] = []
  for (const release of releases) {
    if (release.version >= (options.beforeVersion ?? Infinity) || release.sourceWorldCode !== world?.code) continue
    const publication = await checkWorldAuthorPublication(release)
    if (!publication || (publication.formatVersion === 4 && !options.includeNarrativePreview)) continue
    rows.push(release)
    if (rows.length === options.limit) break
  }
  return rows
}
