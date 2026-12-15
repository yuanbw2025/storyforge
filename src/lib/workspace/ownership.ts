import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { LocalizedDomainError } from '../../i18n/domain-error'
import type { LangCode } from '../../i18n/catalog'
import { db } from '../db/schema'
import Dexie, { type Table, type Transaction } from 'dexie'
import { isWorkspaceUid, isWorkCode } from '../memory/identity'
import type { Project, Work, WorkspaceScope, World, WorldOwnerScope } from '../types'
import { copyHistoryAuthorOriginV1 } from '../types/history'
import { isCurrentWorldCode } from './identity'

export interface WorkspaceOwnershipResolution {
  scope: WorkspaceScope
  project: Project
  world: World
  work: Work
}

export interface WorldAuthoringOwnershipResolutionV1 {
  scope: WorldOwnerScope
  project: Project
  world: World
}

/** New World authoring is deliberately narrower than generic World domain helpers.
 * Callers that write invoke this inside their native write transaction. */
export function resolveWorldAuthoringOwnershipV1(input: WorldOwnerScope, transaction?: Transaction): Promise<WorldAuthoringOwnershipResolutionV1> {
  try {
    const origin = copyHistoryAuthorOriginV1({ version: 1, kind: 'world', scope: input })
    const scope = origin.scope
    const read = historyAuthorRootReaderV1(transaction)
    return read(db.projects).get(scope.projectId).then(project => read(db.worlds).get(scope.worldId).then(world => {
      if (!project || !isWorkspaceUid(project.workspaceUid) || project.workspacePurpose !== 'world-engine') {
        fail('WORLD_AUTHORING_PROJECT_INVALID', new ProjectCopyText("/source_33ba50f287b299f4d070d0e1",'World 作者入口需要有效的世界引擎工作区'))
      }
      if (!world || world.projectId !== project.id || world.id !== scope.worldId
        || world.identityKind !== 'world-draft' || !isCurrentWorldCode(world.identityKind, world.code)) {
        fail('WORLD_AUTHORING_ROOT_INVALID', new ProjectCopyText("/source_a166fb84211e5842985065e5",'World 作者入口需要该工作区的有效世界草稿'))
      }
      return { scope, project, world }
    }))
  } catch (error) { return Dexie.Promise.reject(error) }
}

/** Validate the explicitly selected Work, never whichever Work is active later.
 * This is additive; the existing Work ownership resolver remains unchanged. */
export function resolveHistoryWorkAuthorScopeV1(input: WorkspaceScope, transaction?: Transaction): Promise<WorkspaceScope> {
  try {
    const origin = copyHistoryAuthorOriginV1({ version: 1, kind: 'work', scope: input })
    if (origin.kind !== 'work') throw new SfProjectCopyError("/source_511b193743f2a44d2fea944f", '历史 Work 作者入口无效')
    const scope = origin.scope
    const read = historyAuthorRootReaderV1(transaction)
    return read(db.projects).get(scope.projectId).then(project => read(db.worlds).get(scope.worldId).then(world =>
      read(db.works).get(scope.workId).then(work => {
        if (!project || !isWorkspaceUid(project.workspaceUid) || !world || world.projectId !== project.id
          || !isCurrentWorldCode(world.identityKind, world.code)
          || (project.workspacePurpose === 'world-engine' ? world.identityKind !== 'world-draft'
            : project.workspacePurpose !== 'independent-work' || world.identityKind !== 'workspace-scope')
          || !work || work.projectId !== project.id || work.worldId !== world.id || !isWorkCode(work.code)) {
          fail('HISTORY_WORK_AUTHOR_INVALID', new ProjectCopyText("/source_caefb868f4c3fa79fd7d482e",'历史作者入口需要真实且身份有效的 World/Work'))
        }
        return scope
      })))
  } catch (error) { return Dexie.Promise.reject(error) }
}

/** The two additive author validators share their existing rules. Only their
 * table transport opts into an already active native transaction. */
function historyAuthorRootReaderV1(transaction?: Transaction) {
  const native = transaction?.idbtrans
  return <T>(table: Table<T, number>): Table<T, number> => {
    if (!transaction) return table
    let root = transaction
    while (root.parent) root = root.parent
    if (transaction.db !== db || !transaction.active || !native || transaction.idbtrans !== native
      || !root.active || root.idbtrans !== native
      || !transaction.storeNames.includes(table.name) || !native.objectStoreNames.contains(table.name)) {
      throw new SfProjectCopyError("/source_f9ba5d4a3c737c4da9df34fc", '历史作者根读取的原事务已失效或缺少作用域表')
    }
    return transaction.table<T, number>(table.name)
  }
}

export class WorkspaceOwnershipError extends LocalizedDomainError {
  declare private readonly localizedText: string | ProjectCopyText
  constructor(public readonly code: string, message: string | ProjectCopyText) {
    const original = `${message}`
    super(original, original)
    Object.defineProperty(this, 'localizedText', { value: message })
    this.name = 'WorkspaceOwnershipError'
  }
  formatNative(locale: LangCode): string {
    return this.localizedText instanceof ProjectCopyText ? this.localizedText.formatNative(locale) : this.message
  }
}

const inFlightResolutions = new Map<number, Promise<WorkspaceOwnershipResolution>>()

function fail(code: string, message: string | ProjectCopyText): never {
  throw new WorkspaceOwnershipError(code, message)
}

async function resolveCurrentWorkspaceOwnership(
  projectId: number,
  transaction?: Transaction,
): Promise<WorkspaceOwnershipResolution> {
  if (!Number.isSafeInteger(projectId) || projectId < 1) {
    fail('WORKSPACE_ID_INVALID', new ProjectCopyText("/source_5bed471ee0258a66d49503f9",'本地工作区 ID 无效'))
  }
  const projects = transaction ? transaction.table<Project, number>(db.projects.name) : db.projects
  const worlds = transaction ? transaction.table<World, number>(db.worlds.name) : db.worlds
  const works = transaction ? transaction.table<Work, number>(db.works.name) : db.works
  const project = await projects.get(projectId)
  if (!project) fail('WORKSPACE_NOT_FOUND', ((sfOwnershipP0)=>new ProjectCopyText("/source_7a97afe4f2ca3f803ba1e92d",`本地工作区 ${sfOwnershipP0} 不存在`,{p0:sfOwnershipP0}))(`${(projectId)}`))
  if (!isWorkspaceUid(project.workspaceUid)) {
    fail('WORKSPACE_IDENTITY_INVALID', new ProjectCopyText("/source_89a05ea2734a732f0bfc5d3a",'本地工作区缺少当前格式的稳定身份'))
  }
  if (project.workspacePurpose !== 'independent-work' && project.workspacePurpose !== 'world-engine') {
    fail('WORKSPACE_PURPOSE_INVALID', new ProjectCopyText("/source_80e02d2e4558272d338b87ba",'本地工作区缺少明确产品用途'))
  }
  if (project.activeWorldId == null || project.activeWorkId == null) {
    fail('WORKSPACE_ROOTS_MISSING', new ProjectCopyText("/source_54a64221de470dfb424363dc",'本地工作区缺少当前 World/Work 根'))
  }

  const [world, work] = await Promise.all([
    worlds.get(project.activeWorldId),
    works.get(project.activeWorkId),
  ])
  if (!world || world.projectId !== projectId) {
    fail('WORLD_ROOT_INVALID', new ProjectCopyText("/source_37e1157d1f412bc3d95fb7c7",'当前 World 根不存在或不属于本地工作区'))
  }
  if (world.identityKind !== 'workspace-scope' && world.identityKind !== 'world-draft') {
    fail('WORLD_IDENTITY_INVALID', new ProjectCopyText("/source_0b3647aa1b45e6a5b787cd8b",'当前 World 根缺少明确身份'))
  }
  if (!isCurrentWorldCode(world.identityKind, world.code)) {
    fail('WORLD_CODE_INVALID', new ProjectCopyText("/source_a9f6d97b3782abbab038e4b4",'当前 World 根缺少当前格式的稳定身份'))
  }
  if (!work || work.projectId !== projectId || work.worldId !== world.id) {
    fail('WORK_ROOT_INVALID', new ProjectCopyText("/source_72a67fb6a37b12d3eb0e2b06",'当前 Work 根不存在、越界或未绑定当前 World'))
  }
  if (!isWorkCode(work.code)) fail('WORK_IDENTITY_INVALID', new ProjectCopyText("/source_83e5431aa1339813ff91c566",'当前 Work 缺少稳定身份'))
  if (project.workspacePurpose === 'world-engine' && world.identityKind !== 'world-draft') {
    fail('WORKSPACE_WORLD_MISMATCH', new ProjectCopyText("/source_133178538d015feb48c2e67c",'世界引擎工作区必须绑定可发布的 world-draft'))
  }
  if (project.workspacePurpose === 'independent-work' && world.identityKind !== 'workspace-scope') {
    fail('WORKSPACE_WORLD_MISMATCH', new ProjectCopyText("/source_5e2d9aae66b0cf028cf74410",'独立作品工作区只能绑定内部 workspace-scope'))
  }

  return {
    scope: { projectId, worldId: world.id!, workId: work.id! },
    project,
    world,
    work,
  }
}

/** Resolve only the current architecture. Missing or malformed roots fail closed. */
export function resolveWorkspaceOwnership(projectId: number, transaction?: Transaction): Promise<WorkspaceOwnershipResolution> {
  // Separate transactions cannot share an in-flight read of the active pointers.
  if (transaction) return resolveCurrentWorkspaceOwnership(projectId, transaction)
  const existing = inFlightResolutions.get(projectId)
  if (existing) return existing
  const pending = resolveCurrentWorkspaceOwnership(projectId)
    .finally(() => inFlightResolutions.delete(projectId))
  inFlightResolutions.set(projectId, pending)
  return pending
}

export async function resolveWorkspaceScope(projectId: number): Promise<WorkspaceScope> {
  return (await resolveWorkspaceOwnership(projectId)).scope
}

export function hasCurrentWorkspaceOwnership(project: Project): boolean {
  return isWorkspaceUid(project.workspaceUid)
    && (project.workspacePurpose === 'independent-work' || project.workspacePurpose === 'world-engine')
    && project.activeWorldId != null
    && project.activeWorkId != null
}
