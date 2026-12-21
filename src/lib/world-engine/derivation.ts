import { getProjectCopy } from '../../i18n/project-copy-browser'
import { captureProjectCopyParameter as copyArgument } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, ProjectCopyDiagnosticError as LocalizedConflictError } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { importProjectJSON } from '../export/json-export'
import { hashCanonicalValue } from '../agent/run/hash'
import { isWorkCode, isWorkspaceUid } from '../memory/identity'
import {
  captureWorkspaceContentRevisionV1,
  verifyWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../authoring/content-revision'
import { cascadeDeleteProject } from '../registry/lifecycle'
import type {
  WorldDerivationV1,
  WorldRelease,
  WorldRevision,
  WorkspaceScope,
} from '../types'
import { promoteNovelWorkspaceToWorldEngine } from './promotion'
import {
  buildIndependentWorkWorldSnapshot,
  createWorldRevision,
  publishWorldRevision,
  stableJson,
} from './releases'
import { readOwnedRows, resolveScope, scopeTransactionTables } from '../workspace/scope'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { materializeWorldReleaseBackupV1 } from './semantic-snapshot'

export type WorldDerivationRangeV1 =
  | { kind: 'all-confirmed-canon' }
  | { kind: 'registered-tables'; tables: string[] }

export interface DeriveNovelToWorldInput {
  sourceScope: WorkspaceScope
  targetName?: string
  selectedTables?: string[]
  /** A draft always receives revision 1; publish additionally seals release 1. */
  publish?: boolean
  /** Explicit development preview; v3 remains the released default. */
  formatVersion?: 3 | 4
  /** Optional author-reviewed source preview. Omitted by existing derivation
   * callers; supplied by flows that must reject edits since their preview. */
  expectedSourceRevision?: WorkspaceContentRevisionVectorV1
  /** Internal reservation and connection authority used by author-confirmed external operations. */
  destinationWorkspaceUid?: string
  assertCommitAuthority?: () => Promise<void>
}

export interface DerivedNovelWorldResult {
  sourceScope: WorkspaceScope
  targetScope: WorkspaceScope
  targetProjectId: number
  revision: WorldRevision
  release: WorldRelease | null
  derivation: WorldDerivationV1
}

export interface NovelWorldDerivationPreviewV1 {
  sourceScope: WorkspaceScope
  workCode: string
  workTitle: string
  range: 'all-confirmed-canon'
  sourceRevision: WorkspaceContentRevisionVectorV1
  previewHash: string
}

export class NovelWorldDerivationConflictError extends LocalizedConflictError {}

async function readDerivationSource(scope: WorkspaceScope) {
  const [project, work] = await Promise.all([db.projects.get(scope.projectId), db.works.get(scope.workId)])
  if (!project || !work || work.projectId !== scope.projectId || work.worldId !== scope.worldId
    || project.workspacePurpose !== 'independent-work' || effectiveWorkKind(work) !== 'novel') {
    throw new SfProjectCopyError('/source_1d9dd82449cf8ffe0a45f27a', '请从一部独立长篇或短篇小说派生世界草稿。')
  }
  return { project, work }
}

export async function previewNovelWorldDerivationV1(scope: WorkspaceScope): Promise<NovelWorldDerivationPreviewV1> {
  const sourceScope = await resolveScope({ scope: { ...scope } })
  const { work } = await readDerivationSource(sourceScope)
  const sourceRevision = await captureWorkspaceContentRevisionV1({ scope: sourceScope, worldGroupId: null })
  const { work: current } = await readDerivationSource(sourceScope)
  if (current.code !== work.code || current.title !== work.title || current.updatedAt !== work.updatedAt) {
    throw new NovelWorldDerivationConflictError(new SfProjectCopyText('/source_39ae722830ee0c600e5f2137', '预览期间源作品已变化，请重新检查。'))
  }
  const body = {
    sourceScope, workCode: work.code, workTitle: work.title,
    range: 'all-confirmed-canon' as const, sourceRevision,
  }
  return { ...body, previewHash: await hashCanonicalValue(body) }
}

export async function verifyNovelWorldDerivationPreviewV1(input: NovelWorldDerivationPreviewV1) {
  const preview = structuredClone(input)
  const { previewHash, ...body } = preview
  if (preview.range !== 'all-confirmed-canon' || await hashCanonicalValue(body) !== previewHash) {
    throw new NovelWorldDerivationConflictError(new SfProjectCopyText('/source_c6bc9a3a3c491e1d54eb1ec1', '派生预览或范围已变化，请重新检查全部已确认语义；当前不支持按卷或章节范围派生。'))
  }
  const sourceScope = await resolveScope({ scope: preview.sourceScope })
  const { work } = await readDerivationSource(sourceScope)
  const checked = await verifyWorkspaceContentRevisionV1(preview.sourceRevision, { scope: sourceScope, worldGroupId: null })
  if (work.code !== preview.workCode || work.title !== preview.workTitle || !checked.fresh) {
    throw new NovelWorldDerivationConflictError(new SfProjectCopyText('/source_25eb4e786ab3a1a604d7ef91', '作者预览后源作品已变化，请重新检查后再派生世界草稿。'))
  }
  return { sourceScope, sourceRevision: preview.sourceRevision }
}

export async function readNovelWorldDerivationResultV1(input: {
  sourceScope: WorkspaceScope
  targetWorkspaceUid: string
  publish: boolean
}) {
  const sourceScope = await resolveScope({ scope: input.sourceScope })
  const source = await readDerivationSource(sourceScope)
  const target = await db.projects.where('workspaceUid').equals(input.targetWorkspaceUid).first()
  if (!target?.id || target.workspacePurpose !== 'world-engine' || !target.activeWorldId) return undefined
  const world = await db.worlds.get(target.activeWorldId)
  if (!world?.id || world.projectId !== target.id || world.identityKind !== 'world-draft') return undefined
  const scope = { projectId: target.id, worldId: world.id }
  const evidence = (await readOwnedRows<WorldDerivationV1>(scope, 'worldDerivations', { owner: 'world' }))
    .find(row => row.sourceWorkspaceUid === source.project.workspaceUid && row.sourceWorkCode === source.work.code)
  if (!evidence?.id || evidence.targetRevisionId == null || Boolean(evidence.targetReleaseId) !== input.publish) return undefined
  const revision = await db.worldRevisions.get(evidence.targetRevisionId)
  if (!revision?.id || revision.projectId !== scope.projectId || revision.worldId !== scope.worldId) return undefined
  const release = evidence.targetReleaseId == null ? null : await db.worldReleases.get(evidence.targetReleaseId)
  if (input.publish && (!release?.id || release.projectId !== scope.projectId || release.worldId !== scope.worldId
    || release.revisionId !== revision.id || release.contentHash !== revision.contentHash)) return undefined
  return {
    workspace: { ...scope, workspaceUid: target.workspaceUid, worldCode: world.code, name: world.name },
    derivation: { id: evidence.id, sourceWorkCode: evidence.sourceWorkCode, sourceKind: evidence.sourceKind, sourceContentHash: evidence.sourceContentHash },
    revision: { id: revision.id, revision: revision.revision, contentHash: revision.contentHash },
    release: release ? { id: release.id, version: release.version, contentHash: release.contentHash } : null,
  }
}

/** Shared metadata seam for a newly-created derived World. Never rename the
 * independent source, and keep Work metadata on its existing Work owner. */
export async function nameDerivedWorldV1(scope: WorkspaceScope, name: string, description: string): Promise<void> {
  scope = { ...scope }
  await db.transaction('rw', scopeTransactionTables(), async () => {
    const resolved = await resolveScope({ scope })
    if ((await db.projects.get(resolved.projectId))?.workspacePurpose !== 'world-engine') throw new SfProjectCopyError("/source_05af42a8b2315a6db5fdfda8", '[derivation] 目标不是独立世界草稿')
    const updatedAt = Date.now()
    await db.projects.update(resolved.projectId, { name, updatedAt })
    await db.worlds.update(resolved.worldId, { name, description, updatedAt })
    await db.works.update(resolved.workId, { title: name, description, updatedAt })
  })
}

/**
 * ARCH-01 / D-WORLD-03.
 *
 * Explicitly copies the registered semantic Canon of an independent long/short
 * novel into a new world-owned workspace. The source remains untouched and the
 * copy never follows later source edits. A failure after import removes only the
 * newly-created target workspace through the registered lifecycle.
 */
export async function deriveNovelToWorld(
  input: DeriveNovelToWorldInput,
): Promise<DerivedNovelWorldResult> {
  const { destinationWorkspaceUid, assertCommitAuthority } = input
  const expectedSourceRevision = input.expectedSourceRevision && structuredClone(input.expectedSourceRevision)
  if (input.formatVersion !== undefined && input.formatVersion !== 3 && input.formatVersion !== 4) throw new SfProjectCopyError("/source_29fef1ba5b4e7f24b34d7a69", '[derivation] 未知派生封存格式')
  if (input.formatVersion === 4) return (await import('./narrative-derivation')).deriveNarrativeNovelToWorldV4(input)
  const sourceScope = await resolveScope({ scope: input.sourceScope })
  const [sourceProject, sourceWork] = await Promise.all([
    db.projects.get(sourceScope.projectId),
    db.works.get(sourceScope.workId),
  ])
  if (!sourceProject || !sourceWork) throw new SfProjectCopyError("/source_f138c28a57b78f675b076d35", '[derivation] 源作品不存在')
  if (sourceProject.workspacePurpose === 'world-engine') {
    throw new SfProjectCopyError("/source_52834030050bf55b715169b0", '[derivation] 世界引擎不能再次作为独立作品派生')
  }
  if (effectiveWorkKind(sourceWork) !== 'novel') {
    throw new SfProjectCopyError("/source_1821eafa4cba51a378fd5919", '[derivation] 只有长篇或短篇小说可以派生世界')
  }
  if (!isWorkspaceUid(sourceProject.workspaceUid) || !isWorkCode(sourceWork.code)) {
    throw new SfProjectCopyError("/source_f426e1d135747c999be1b571", '[derivation] 源作品缺少当前架构的稳定工作区或作品身份')
  }

  const sourceRevision = await captureWorkspaceContentRevisionV1({
    scope: sourceScope,
    worldGroupId: null,
  })
  if (expectedSourceRevision) {
    const expected = await verifyWorkspaceContentRevisionV1(expectedSourceRevision, { scope: sourceScope, worldGroupId: null })
    if (!expected.fresh || expected.current.vectorHash !== sourceRevision.vectorHash) {
      throw new NovelWorldDerivationConflictError(new SfProjectCopyText('/source_10ad4940b8bec9897360439c', '[derivation] 作者预览后源作品已变化，请重新检查来源再派生世界草稿'))
    }
  }
  const snapshot = await buildIndependentWorkWorldSnapshot({
    scope: sourceScope,
    selectedTables: input.selectedTables,
  })
  const freshness = await verifyWorkspaceContentRevisionV1(sourceRevision, {
    scope: sourceScope,
    worldGroupId: null,
  })
  if (!freshness.fresh) {
    throw new NovelWorldDerivationConflictError(((p0) => new SfProjectCopyText('/source_3db13feef2f10882b26ab3b4', `[derivation] 捕获期间源作品发生变化：${p0}`, { p0 }))(copyArgument(freshness.changedTables.join('、') || new SfProjectCopyText('/source_cbcae8de19b55f1df9527b23', '未知表'))))
  }

  let targetProjectId: number | null = null
  try {
    // Import first as an independent workspace because the frozen source still
    // carries an internal workspace-scope World. The explicit promotion below
    // atomically creates the public world-draft identity.
    targetProjectId = await importProjectJSON(materializeWorldReleaseBackupV1(snapshot, {
      workspacePurpose: 'independent-work',
    }), {
      destinationWorkspaceUid,
      finalizeInTransaction: assertCommitAuthority && (async () => {
        await assertCommitAuthority()
        const current = await readDerivationSource(sourceScope)
        if (current.work.updatedAt !== sourceWork.updatedAt || current.work.title !== sourceWork.title
          || !(await verifyWorkspaceContentRevisionV1(sourceRevision, { scope: sourceScope, worldGroupId: null })).fresh) {
          throw new NovelWorldDerivationConflictError(new SfProjectCopyText('/source_428214f94441552ab4e42380', '[derivation] 派生期间源作品已变化，请重新审阅。'))
        }
        await assertCommitAuthority()
      }),
    })
    if (assertCommitAuthority) await assertCommitAuthority()
    await promoteNovelWorkspaceToWorldEngine(targetProjectId)
    const targetScope = await resolveScope({ projectId: targetProjectId })
    const targetName = input.targetName?.trim() || getProjectCopy().text('/source_72d22874e0b10b391c6bab10', { p0: `${(sourceWork.title)}` })
    const targetDescription = sourceWork.description?.trim()
      || getProjectCopy().text('/source_122ed191ae5e83600b95e60b', { p0: `${(sourceWork.title)}` })
    await nameDerivedWorldV1(targetScope, targetName, targetDescription)

    const revision = await createWorldRevision({
      scope: targetScope,
      label: getProjectCopy().text('/source_1307139b4b34b02f14c24e3b', { p0: `${(sourceWork.title)}` }),
      selectedTables: input.selectedTables,
      assertCommitAuthority,
    })
    const release = input.publish ? await publishWorldRevision(revision.id!, undefined, { assertCommitAuthority }) : null
    const selectedResourceIds = snapshot.sourceManifest?.selectedResourceIds ?? []
    const sourceRange: WorldDerivationRangeV1 = input.selectedTables
      ? { kind: 'registered-tables', tables: [...new Set(input.selectedTables)].sort() }
      : { kind: 'all-confirmed-canon' }
    const row: WorldDerivationV1 = {
      projectId: targetProjectId,
      worldId: targetScope.worldId,
      sourceWorkspaceUid: sourceProject.workspaceUid,
      sourceWorkCode: sourceWork.code,
      sourceWorkRevision: sourceWork.updatedAt,
      sourceRevisionVectorJson: stableJson(sourceRevision),
      sourceKind: effectiveNovelProfile(sourceWork) === 'short' ? 'short-novel' : 'long-novel',
      sourceRangeJson: stableJson(sourceRange),
      selectedResourceIdsJson: stableJson(selectedResourceIds),
      sourceContentHash: await hashCanonicalValue(snapshot),
      targetRevisionId: revision.id!,
      targetReleaseId: release?.id ?? null,
      createdAt: Date.now(),
    }
    const derivationId = assertCommitAuthority
      ? await db.transaction('rw', scopeTransactionTables(db.worldDerivations), async () => {
        await assertCommitAuthority()
        return db.worldDerivations.add(row)
      }) as number
      : await db.worldDerivations.add(row) as number
    return {
      sourceScope,
      targetScope,
      targetProjectId,
      revision,
      release,
      derivation: { ...row, id: derivationId },
    }
  } catch (cause) {
    if (targetProjectId != null && await db.projects.get(targetProjectId)) {
      try {
        await cascadeDeleteProject(targetProjectId)
      } catch (cleanupCause) {
        const primary = cause instanceof Error ? cause.message : String(cause)
        const cleanup = cleanupCause instanceof Error ? cleanupCause.message : String(cleanupCause)
        throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_a704aa40ead64794a157a9f4", `[derivation] 派生失败，且新目标工作区回滚失败：${sfErrorP0}；回滚：${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(primary)}`, `${(cleanup)}`)
      }
    }
    throw cause
  }
}
