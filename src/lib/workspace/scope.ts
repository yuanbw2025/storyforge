import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/**
 * 统一 Workspace/World/Work 作用域门。
 *
 * 逻辑归属只从 PROJECT_TABLES.domainOwner 派生。这个模块不维护第二份表清单，
 * 也不允许调用方把 AI 返回的 owner id 当成可信输入。
 */
import { resolveWorkspaceScope } from './ownership'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import { PROJECT_TABLES } from '../registry/project-tables'
import type { DomainOwnerKind, TableSpec } from '../registry/types'
import type { WorkspaceScope, WorldOwnerScope } from '../types/world-ownership'
import type { Project, Work, World } from '../types'
import { isWorkspaceUid } from '../memory/identity'
import { isCurrentWorldCode } from './identity'
import { stampResourceIdentityV1 } from '../context-gateway/resource-uid'

export type ScopeOwner = Exclude<DomainOwnerKind, 'instance'>

export interface ScopeInput {
  projectId?: number
  scope?: WorkspaceScope
}

export interface ScopeReadOptions {
  owner?: ScopeOwner
}

/** Public convenience input. A physical project id is always resolved to the
 * current World/Work roots before any data is read or written. */
export type WorkspaceScopeLike = number | WorkspaceScope
export type WorldOwnerScopeLike = number | WorldOwnerScope

export function asScopeInput(value: WorkspaceScopeLike): ScopeInput {
  return typeof value === 'number' ? { projectId: value } : { scope: value }
}

export function scopeProjectId(value: WorkspaceScopeLike): number {
  return typeof value === 'number' ? value : value.projectId
}

export async function resolveScopeLike(value: WorkspaceScopeLike): Promise<WorkspaceScope> {
  return resolveScope(asScopeInput(value))
}

export async function resolveReadScopeLike(value: WorkspaceScopeLike): Promise<WorkspaceScope> {
  return resolveReadScope(asScopeInput(value))
}

/** Resolve only a genuine World owner. Explicit owners never follow active Work/World pointers. */
export async function resolveWorldOwnerScopeLike(value: WorldOwnerScopeLike): Promise<WorldOwnerScope> {
  const projectId = typeof value === 'number' ? value : value.projectId
  if (!Number.isSafeInteger(projectId) || projectId < 1) fail(new SfProjectCopyText("/source_d1c37658747d6dcfbe91a0db",'World owner 缺少有效的 projectId'))
  const project = await db.projects.get(projectId)
  if (!project || !isWorkspaceUid(project.workspaceUid)) fail(new SfProjectCopyText("/source_6522f0001cfbb6f228c99186",'World owner 对应的工作区身份无效'))
  const worldId = typeof value === 'number' ? project.activeWorldId : value.worldId
  if (worldId == null || !Number.isSafeInteger(worldId) || worldId < 1) fail(new SfProjectCopyText("/source_de0977055844fb59604de733",'World owner 缺少有效的 worldId'))
  const world = await db.worlds.get(worldId)
  if (!world || world.projectId !== projectId || !isCurrentWorldCode(world.identityKind, world.code)
    || (project.workspacePurpose === 'world-engine' ? world.identityKind !== 'world-draft'
      : project.workspacePurpose !== 'independent-work' || world.identityKind !== 'workspace-scope')) {
    fail(new SfProjectCopyText("/source_6ed851b8595903eacf65c4b6",'World owner 不是工作区中有效的世界'))
  }
  return { projectId, worldId }
}

const REGISTRY_BY_NAME = new Map(PROJECT_TABLES.map(spec => [spec.name, spec] as const))

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_fe6fb34f7b4b0a73956927bf", `[scope] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

export async function resolveScope(input: ScopeInput, transaction?: Transaction): Promise<WorkspaceScope> {
  if (input.scope) {
    const scope = input.scope
    if (
      !Number.isInteger(scope.projectId)
      || !Number.isInteger(scope.worldId)
      || !Number.isInteger(scope.workId)
      || scope.projectId <= 0
      || scope.worldId <= 0
      || scope.workId <= 0
    ) {
      fail(new SfProjectCopyText("/source_2ca8c7212ff5bdd093d7f14d",'WorkspaceScope 必须包含有效的 projectId/worldId/workId'))
    }
    if (input.projectId != null && input.projectId !== scope.projectId) {
      fail(new SfProjectCopyText("/source_84d224359f0c9afa02bfa9ea",'projectId 与 WorkspaceScope.projectId 不一致'))
    }
    const projects = transaction ? transaction.table<Project, number>(db.projects.name) : db.projects
    const worlds = transaction ? transaction.table<World, number>(db.worlds.name) : db.worlds
    const works = transaction ? transaction.table<Work, number>(db.works.name) : db.works
    const [project, world, work] = await Promise.all([
      projects.get(scope.projectId),
      worlds.get(scope.worldId),
      works.get(scope.workId),
    ])
    if (!project || world?.projectId !== scope.projectId || work?.projectId !== scope.projectId || work.worldId !== scope.worldId) {
      fail(new SfProjectCopyText("/source_f65d657d55486e7342170a49",'WorkspaceScope 不是当前工作区的有效 World/Work'))
    }
    return scope
  }
  if (transaction) fail(new SfProjectCopyText('/source_c82a4e4f42a73b719dd80828', '原事务读取需要确切 WorkspaceScope'))
  if (input.projectId == null) fail(new SfProjectCopyText("/source_cb10cdf5ad3ac2111fdb30c8",'缺少 projectId 或 WorkspaceScope'))
  return resolveWorkspaceScope(input.projectId)
}

/** Reads and writes share the same current scope contract; there is no
 * project-only or pre-cutover database path. */
export async function resolveReadScope(input: ScopeInput): Promise<WorkspaceScope> {
  return resolveScope(input)
}

/** Tables required when a caller invokes a scope-validating write inside its own transaction. */
export function scopeTransactionTables(...tables: Table[]): Table[] {
  return [...new Set([db.projects, db.worlds, db.works, ...tables])]
}

export function getTableSpec(tableName: string): TableSpec {
  const spec = REGISTRY_BY_NAME.get(tableName)
  if (!spec) fail(((sfDetailP0)=>new SfProjectCopyText("/source_59bcbac4d1730dd435378224",`目标表 ${sfDetailP0} 未登记在 PROJECT_TABLES`,{p0:sfDetailP0}))(sfCopyParameter(tableName)))
  return spec
}

function rowProjectId(row: Record<string, unknown>): number | undefined {
  return typeof row.projectId === 'number' ? row.projectId : undefined
}

function scopeValue(scope: WorldOwnerScope, owner: ScopeOwner): number | undefined {
  if (owner === 'world') return scope.worldId
  if (owner === 'work') return 'workId' in scope && typeof scope.workId === 'number' ? scope.workId : undefined
  return scope.projectId
}

function locatorOwner(spec: TableSpec, requested?: ScopeOwner): ScopeOwner | null {
  const locator = spec.domainOwner?.locator
  if (!locator || locator.kind === 'workspace') return null
  if (locator.kind === 'field') {
    return locator.owner === 'instance' ? null : locator.owner
  }
  if (locator.kind === 'exclusive-fields') return requested ?? (spec.domainOwner?.defaultOwner as ScopeOwner)
  if (locator.kind === 'exclusive-work-instance') return requested === 'world' && locator.worldField ? 'world' : 'work'
  if (locator.kind === 'parent') {
    if (locator.owner === 'inherit') return requested ?? (spec.domainOwner?.defaultOwner as ScopeOwner)
    return locator.owner === 'instance' ? null : locator.owner
  }
  return requested ?? null
}

function directOwnerMatches(spec: TableSpec, row: Record<string, unknown>, scope: WorldOwnerScope, requested?: ScopeOwner): boolean {
  // The LocalWorkspace root is the only project-owned row whose physical key
  // is the project identity instead of a projectId column.
  if (spec.name === 'projects') return row.id === scope.projectId
  const physicalProjectId = rowProjectId(row)
  if (
    spec.owner !== 'global'
    && (
      (spec.owner === 'project' || spec.owner === 'transient')
        ? physicalProjectId !== scope.projectId
        : physicalProjectId != null && physicalProjectId !== scope.projectId
    )
  ) return false
  const domain = spec.domainOwner
  if (!domain) return spec.owner === 'global' || rowProjectId(row) === scope.projectId
  const locator = domain.locator
  if (locator.kind === 'workspace') return rowProjectId(row) === scope.projectId
  if (locator.kind === 'field') {
    if (locator.owner === 'instance') return false
    return row[locator.field] === scopeValue(scope, locator.owner)
  }
  if (locator.kind === 'exclusive-fields') {
    const hasWorld = row[locator.worldField] != null
    const hasWork = row[locator.workField] != null
    if (hasWorld === hasWork) return false
    const owner = requested ?? (hasWorld ? 'world' : 'work')
    return owner === 'world'
      ? hasWorld && row[locator.worldField] === scope.worldId
      : hasWork && row[locator.workField] === scopeValue(scope, 'work')
  }
  if (locator.kind === 'exclusive-work-instance') {
    const hasWork = row[locator.workField] != null
    const hasInstance = row[locator.instanceField] != null
    const hasWorld = locator.worldField != null && row[locator.worldField] != null
    if (Number(hasWork) + Number(hasInstance) + Number(hasWorld) !== 1) return false
    if (requested === 'world') return hasWorld && row[locator.worldField!] === scope.worldId
    return !hasWorld
      && hasWork
      && row[locator.workField] === scopeValue(scope, 'work')
      && (requested == null || requested === 'work')
  }
  // Parent locators are validated by assertRecordInScope, after loading the parent.
  return rowProjectId(row) === scope.projectId
}

/** World-only scopes may enter only an explicitly requested, registered World owner. */
function assertOwnerScope(scope: WorldOwnerScope, spec: TableSpec, options: ScopeReadOptions): void {
  if ('workId' in scope && typeof scope.workId === 'number' && Number.isSafeInteger(scope.workId) && scope.workId > 0) return
  if (!Number.isSafeInteger(scope.projectId) || scope.projectId < 1 || !Number.isSafeInteger(scope.worldId) || scope.worldId < 1
    || options.owner !== 'world' || !spec.domainOwner?.allowed.includes('world') || locatorOwner(spec, 'world') !== 'world') {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_357581dc864dafeffc3e9169",`${sfDetailP02} 需要真实 Work 作用域；World owner 仅允许显式的世界操作`,{p0:sfDetailP02}))(sfCopyParameter(spec.name)))
  }
}

/**
 * Check one row without trusting any id supplied by a prompt or component.
 * Parent-owned records inherit their scope from the registered parent row.
 */
export function assertRecordInScope(scope: WorkspaceScope, tableName: string, row: unknown, options?: ScopeReadOptions): Promise<boolean>
export function assertRecordInScope(scope: WorldOwnerScope, tableName: string, row: unknown, options: ScopeReadOptions & { owner: 'world' }): Promise<boolean>
export function assertRecordInScope(scope: WorldOwnerScope, tableName: string, row: unknown, options: ScopeReadOptions = {}): Promise<boolean> {
  return recordInScope(scope, tableName, row, options)
}

async function recordInScope(
  scope: WorldOwnerScope,
  tableName: string,
  row: unknown,
  options: ScopeReadOptions = {},
): Promise<boolean> {
  return recordInScopeWithReaderV1(scope, tableName, row, options, spec => spec.table)
}

type ScopeReadTableV1 = (spec: TableSpec) => Table<Record<string, unknown>, number>

function recordInScopeWithReaderV1(
  scope: WorldOwnerScope,
  tableName: string,
  row: unknown,
  options: ScopeReadOptions,
  readTable: ScopeReadTableV1,
): boolean | Promise<boolean> {
  const spec = getTableSpec(tableName)
  assertOwnerScope(scope, spec, options)
  if (!row || typeof row !== 'object') return false
  const record = row as Record<string, unknown>
  if (spec.owner === 'global') return true
  const locator = spec.domainOwner?.locator
  if (locator?.kind === 'parent') {
    const parentSpec = getTableSpec(locator.table)
    const parentId = record[locator.field]
    if (parentId == null) return false
    return readTable(parentSpec).get(parentId as number).then(parent => !!parent
      && recordInScopeWithReaderV1(scope, parentSpec.name, parent, { owner: options.owner }, readTable))
  }
  return directOwnerMatches(spec, record, scope, options.owner)
}

/** Read only rows owned by the supplied scope. No component should hand-roll this filter. */
export function readOwnedRows<T = Record<string, unknown>>(scope: WorkspaceScope, tableName: string, options?: ScopeReadOptions): Promise<T[]>
export function readOwnedRows<T = Record<string, unknown>>(scope: WorldOwnerScope, tableName: string, options: ScopeReadOptions & { owner: 'world' }): Promise<T[]>
export async function readOwnedRows<T = Record<string, unknown>>(
  scope: WorldOwnerScope,
  tableName: string,
  options: ScopeReadOptions = {},
): Promise<T[]> {
  return readOwnedRowsWithReaderV1(scope, tableName, options, spec => spec.table)
}

/** Opt-in author reads use the same registry and ownership decisions, but every
 * physical request stays bound to the captured native transaction. No fallback. */
export function readOwnedRowsInTransactionV1<T = Record<string, unknown>>(
  transaction: Transaction,
  scope: WorldOwnerScope,
  tableName: 'histories' | 'worldGroups' | 'narrativeSummaryNodes' | 'inspirationWorkspaces' | 'agentConversations'
    | 'workCharacterBindings' | 'characters' | 'geographies' | 'creativeRules' | 'references' | 'referenceAnalysisRuns' | 'referenceChunkAnalysis'
    | 'outlineNodes' | 'chapters' | 'storyCores' | 'retrievalChunks' | 'temporalFacts',
  options: ScopeReadOptions & { owner: 'world' | 'work' },
): Promise<T[]> {
  try {
    const workAuthor = (tableName === 'narrativeSummaryNodes' || tableName === 'inspirationWorkspaces' || tableName === 'agentConversations'
      || tableName === 'workCharacterBindings' || tableName === 'creativeRules'
      || tableName === 'references' || tableName === 'referenceAnalysisRuns' || tableName === 'referenceChunkAnalysis'
      || tableName === 'outlineNodes' || tableName === 'chapters' || tableName === 'storyCores'
      || tableName === 'retrievalChunks' || tableName === 'temporalFacts')
      && options.owner === 'work'
    const worldAuthor = (tableName === 'histories' || tableName === 'worldGroups' || tableName === 'characters' || tableName === 'geographies')
      && options.owner === 'world'
    if (!workAuthor && !worldAuthor) {
      fail(new SfProjectCopyText("/source_0737704efd112c54cdab1f15",'原事务读取只开放已登记的作者工作表'))
    }
    const native = transaction.idbtrans
    const readTable: ScopeReadTableV1 = spec => {
      let root = transaction
      while (root.parent) root = root.parent
      if (transaction.db !== db || !transaction.active || !native || transaction.idbtrans !== native
        || !root.active || root.idbtrans !== native
        || !transaction.storeNames.includes(spec.table.name) || !native.objectStoreNames.contains(spec.table.name)) {
        fail(new SfProjectCopyText("/source_cfe5a5119e47c4efe710d303",'领域读取的原事务已失效或缺少注册表'))
      }
      return transaction.table<Record<string, unknown>, number>(spec.table.name)
    }
    return readOwnedRowsWithReaderV1(scope, tableName, options, readTable)
  } catch (error) { return Dexie.Promise.reject(error) }
}

function readOwnedRowsWithReaderV1<T>(
  scope: WorldOwnerScope,
  tableName: string,
  options: ScopeReadOptions,
  readTable: ScopeReadTableV1,
  unindexedProject = false,
): Promise<T[]> {
  const spec = getTableSpec(tableName)
  assertOwnerScope(scope, spec, options)
  const table = readTable(spec)
  if (spec.owner === 'global') return table.toArray() as Promise<T[]>
  // The current schema keeps projectId on physical rows. Filtering in memory here is
  // intentional until each domain table receives a dedicated owner index; correctness
  // takes precedence over an unsafe project-wide query.
  const rows = !unindexedProject && (spec.owner === 'project' || spec.owner === 'transient')
    ? table.where('projectId').equals(scope.projectId).toArray()
    : table.toArray()
  // Keep this to one awaited Promise while callers may be inside a Dexie
  // transaction. Most direct-owner checks resolve without issuing another IDB
  // request; awaiting them one by one can let a browser auto-commit a large
  // transaction before the caller performs its write.
  return rows.then(records => Dexie.Promise.all(records.map(row => (
    recordInScopeWithReaderV1(scope, tableName, row, options, readTable)
  ))).then(ownership => records.filter((_, index) => ownership[index]) as T[]))
}

/** Keep a registered Work Canon comparison on the exact author transaction.
 * Indirect owners use the same bound table reader for their parent lookups. */
export function readWorkContentRevisionRowsInTransactionV1<T = Record<string, unknown>>(
  transaction: Transaction, scope: WorkspaceScope, tableName: string, options: ScopeReadOptions = {},
): Promise<T[]> {
  const spec = getTableSpec(tableName)
  return readOwnedRowsWithReaderV1(scope, tableName, options, bindWorkContentRevisionReader(transaction, spec), !spec.table.schema.idxByName.projectId)
}

export function assertWorkContentRevisionRowInTransactionV1(
  transaction: Transaction, scope: WorkspaceScope, tableName: string, row: unknown, options: ScopeReadOptions = {},
): boolean | Promise<boolean> {
  return recordInScopeWithReaderV1(scope, tableName, row, options, bindWorkContentRevisionReader(transaction, getTableSpec(tableName)))
}

/** Verify each affected record and its registered parents on the lifecycle transaction. */
export function assertLifecycleRecordInTransactionV1(transaction: Transaction, scope: WorkspaceScope, tableName: string, row: unknown,
  options: ScopeReadOptions = {}): boolean | Promise<boolean> {
  return recordInScopeWithReaderV1(scope, tableName, row, options, bindLifecycleTransactionReader(transaction))
}

function bindWorkContentRevisionReader(transaction: Transaction, spec: TableSpec): ScopeReadTableV1 {
  if (!spec.workspaceProjection && !spec.worldSemantic && spec.name !== 'worldGroups') fail(((p0) => new SfProjectCopyText('/source_a68c5df5a051469f41df010a', `${p0} 未登记为作品内容修订来源`, { p0 }))(spec.name))
  return bindLifecycleTransactionReader(transaction)
}

function bindLifecycleTransactionReader(transaction: Transaction): ScopeReadTableV1 {
  return current => {
    if (!transaction.active || transaction.db !== db || !transaction.storeNames.includes(current.table.name)
      || !transaction.idbtrans?.objectStoreNames.contains(current.table.name)) fail(new SfProjectCopyText('/source_560a8ce2aa7e38008f2a5549', '作用域读取的原事务已失效或缺少注册表'))
    return transaction.table<Record<string, unknown>, number>(current.table.name)
  }
}

/** Stamp a new row from trusted scope. Existing owner ids must agree or the write fails closed. */
export function stampNewRecord<T>(scope: WorkspaceScope, tableName: string, input: T, options?: ScopeReadOptions): T
export function stampNewRecord<T>(scope: WorldOwnerScope, tableName: string, input: T, options: ScopeReadOptions & { owner: 'world' }): T
export function stampNewRecord<T>(
  scope: WorldOwnerScope,
  tableName: string,
  input: T,
  options: ScopeReadOptions = {},
): T {
  const spec = getTableSpec(tableName)
  assertOwnerScope(scope, spec, options)
  const result: Record<string, unknown> = { ...(input as Record<string, unknown>), projectId: scope.projectId }
  stampResourceIdentityV1(spec, result)
  const owner = locatorOwner(spec, options.owner)
  const locator = spec.domainOwner?.locator
  if (!locator || locator.kind === 'workspace' || owner == null) {
    if (result.worldId != null || result.workId != null) fail(((sfDetailP03)=>new SfProjectCopyText("/source_22d2f5e40c85e86980293efa",`${sfDetailP03} 不允许携带 World/Work owner`,{p0:sfDetailP03}))(sfCopyParameter(tableName)))
    return result as T
  }
  if (locator.kind === 'exclusive-fields') {
    const selected = owner === 'world' ? 'worldId' : 'workId'
    const other = selected === 'worldId' ? 'workId' : 'worldId'
    if (result[selected] != null && result[selected] !== scopeValue(scope, owner)) fail(((sfDetailP04,sfDetailP1)=>new SfProjectCopyText("/source_7a0ad2656361e7ee3e6418ca",`${sfDetailP04}.${sfDetailP1} 越过当前 scope`,{p0:sfDetailP04,p1:sfDetailP1}))(sfCopyParameter(tableName),sfCopyParameter(selected)))
    if (result[other] != null) fail(((sfDetailP05)=>new SfProjectCopyText("/source_2131d326eaaaea73282df5af",`${sfDetailP05} 不能同时绑定 World 和 Work`,{p0:sfDetailP05}))(sfCopyParameter(tableName)))
    result[selected] = scopeValue(scope, owner)
    result[other] = null
  } else if (locator.kind === 'exclusive-work-instance') {
    if (owner === 'world' && locator.worldField) {
      if (result[locator.workField] != null || result[locator.instanceField] != null) fail(((sfDetailP06)=>new SfProjectCopyText("/source_e64088be7021e6579c734d32",`${sfDetailP06} 不能同时绑定多个 owner`,{p0:sfDetailP06}))(sfCopyParameter(tableName)))
      if (result[locator.worldField] != null && result[locator.worldField] !== scope.worldId) fail(((sfDetailP07,sfDetailP12)=>new SfProjectCopyText("/source_7a0ad2656361e7ee3e6418ca",`${sfDetailP07}.${sfDetailP12} 越过当前 scope`,{p0:sfDetailP07,p1:sfDetailP12}))(sfCopyParameter(tableName),sfCopyParameter(locator.worldField)))
      result[locator.worldField] = scope.worldId
      result[locator.workField] = null
      result[locator.instanceField] = null
      return result as T
    }
    if (owner !== 'work') fail(((sfDetailP08)=>new SfProjectCopyText("/source_131e0a175a6af8b2dd765154",`${sfDetailP08} 通用 scope 只能创建 Work-owned 记录`,{p0:sfDetailP08}))(sfCopyParameter(tableName)))
    if (locator.worldField && result[locator.worldField] != null) fail(((sfDetailP09)=>new SfProjectCopyText("/source_2131d326eaaaea73282df5af",`${sfDetailP09} 不能同时绑定 World 和 Work`,{p0:sfDetailP09}))(sfCopyParameter(tableName)))
    if (result[locator.workField] != null && result[locator.workField] !== scopeValue(scope, 'work')) {
      fail(((sfDetailP010,sfDetailP13)=>new SfProjectCopyText("/source_7a0ad2656361e7ee3e6418ca",`${sfDetailP010}.${sfDetailP13} 越过当前 scope`,{p0:sfDetailP010,p1:sfDetailP13}))(sfCopyParameter(tableName),sfCopyParameter(locator.workField)))
    }
    if (result[locator.instanceField] != null) fail(((sfDetailP011)=>new SfProjectCopyText("/source_b0e29364b6c03d4e28dd8041",`${sfDetailP011} 不能同时绑定 Work 和运行实例`,{p0:sfDetailP011}))(sfCopyParameter(tableName)))
    result[locator.workField] = scopeValue(scope, 'work')
    result[locator.instanceField] = null
  } else if (locator.kind === 'field') {
    const field = locator.field
    const expected = scopeValue(scope, owner)
    if (result[field] != null && result[field] !== expected) fail(((sfDetailP012,sfDetailP14)=>new SfProjectCopyText("/source_7a0ad2656361e7ee3e6418ca",`${sfDetailP012}.${sfDetailP14} 越过当前 scope`,{p0:sfDetailP012,p1:sfDetailP14}))(sfCopyParameter(tableName),sfCopyParameter(field)))
    result[field] = expected
  }
  return result as T
}

export function assertScopedForeignKey(
  scope: WorkspaceScope,
  tableName: string,
  row: unknown,
  options?: ScopeReadOptions,
): Promise<boolean> {
  return assertRecordInScope(scope, tableName, row, options)
}
