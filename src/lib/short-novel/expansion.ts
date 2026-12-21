import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyDiagnosticError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Table, Transaction } from 'dexie'
import { hashCanonicalValue } from '../agent/run/hash'
import { createProjectJSONBlob } from '../export/json-file'
import { exportProjectJSON } from '../export/json-export'
import { saveFile } from '../platform/save-file'
import type { ShortNovelProductionV1, Work, WorkspaceScope } from '../types'
import { db } from '../db/schema'
import { resolveHistoryWorkAuthorScopeV1 } from '../workspace/ownership'
import { switchNovelProfile } from '../workspace/works'
import { buildShortNovelManuscriptSnapshotV1, readShortNovelProductionV1, readShortNovelSourceGuardV1 } from './service'

export class ShortNovelExpansionConflict extends ProjectCopyDiagnosticError {}

async function readShortNovelExpansionRootsV1(scope: WorkspaceScope, transaction?: Transaction) {
  const [project, selected] = await Promise.all([db.projects.get(scope.projectId), db.works.get(scope.workId)])
  if (project?.activeWorkId !== scope.workId || project.activeWorldId !== scope.worldId || project.workspacePurpose !== 'independent-work'
    || selected?.kind !== 'novel' || selected.novelProfile !== 'short') throw new ShortNovelExpansionConflict(new ProjectCopyText('/source_79872c67902a892093263c0a', '当前工作区已切换或作品已不再是短篇。'))
  await resolveHistoryWorkAuthorScopeV1(scope, transaction)
  return { workspaceUid: project.workspaceUid!, selected }
}

async function prepareShortNovelExpansionV1(scope: WorkspaceScope) {
  const { workspaceUid, selected } = await readShortNovelExpansionRootsV1(scope)
  const sourceGuard = await readShortNovelSourceGuardV1(scope)
  const [production, manuscript] = await Promise.all([
    readShortNovelProductionV1(scope), buildShortNovelManuscriptSnapshotV1(scope),
  ])
  if (selected.code !== manuscript.work.code || selected.updatedAt !== manuscript.work.updatedAt ||
    await readShortNovelSourceGuardV1(scope) !== sourceGuard) {
    throw new ShortNovelExpansionConflict(new ProjectCopyText('/source_2c538e45f7f4843cd1f68aef', '短篇内容正在变化，请重新载入。'))
  }
  const { work, chapters, manuscriptHash } = manuscript
  const plan = { workId: scope.workId, workCode: work.code, workUpdatedAt: work.updatedAt, title: work.title,
    previousTargetWordCount: work.targetWordCount, targetWordCount: Math.max(100_000, work.targetWordCount), chapters: chapters.length,
    manuscriptHash, productionId: production?.id ?? null, productionRevision: production?.revision ?? null,
    releaseId: production?.currentReleaseId ?? null, workspaceUid }
  return { plan: { ...plan, revision: await hashCanonicalValue(plan) }, sourceGuard }
}

export async function previewShortNovelExpansionV1(scope: WorkspaceScope) {
  return (await prepareShortNovelExpansionV1(scope)).plan
}

type ExpansionPlan = Awaited<ReturnType<typeof previewShortNovelExpansionV1>>

export async function downloadAndExpandShortNovelV1(scope: WorkspaceScope, options?: {
  expectedRevision: string
  assertCommitAuthority(transaction?: Transaction): Promise<void>
  prepareEvidence?(backup: Blob, plan: ExpansionPlan): Promise<{
    tables: Table[]; record(work: Work, production: ShortNovelProductionV1 | undefined, transaction: Transaction): Promise<void>
  }>
}) {
  const { plan, sourceGuard } = await prepareShortNovelExpansionV1(scope)
  if (options && plan.revision !== options.expectedRevision) throw new ShortNovelExpansionConflict(new ProjectCopyText('/source_cf1020864f9b1c5e192622b6', '作品、稿件或短篇版本已变化，请重新确认。'))
  const data = await exportProjectJSON(scope.projectId)
  if (data.project.workspaceUid !== plan.workspaceUid) throw new ShortNovelExpansionConflict(new ProjectCopyText('/source_e296deea4c2db9b11ac9d984', '导出的工作区身份已变化。'))
  const backup = createProjectJSONBlob(data)
  const evidence = await options?.prepareEvidence?.(backup, plan)
  await options?.assertCommitAuthority()
  await saveFile(backup, getProjectCopy().text('/source_144e6e2838ab8b011df01fe1', { p0: plan.title }) + '.json')
  return switchNovelProfile({ projectId: scope.projectId, workId: scope.workId, profile: 'long', targetWordCount: plan.targetWordCount }, {
    tables: [db.outlineNodes, ...(evidence?.tables ?? [])],
    assertBefore: async (_work, transaction) => {
      const { workspaceUid } = await readShortNovelExpansionRootsV1(scope, transaction)
      const production = await readShortNovelProductionV1(scope)
      if (workspaceUid !== plan.workspaceUid || (production?.id ?? null) !== plan.productionId ||
        (production?.revision ?? null) !== plan.productionRevision || (production?.currentReleaseId ?? null) !== plan.releaseId ||
        await readShortNovelSourceGuardV1(scope) !== sourceGuard) {
        throw new ShortNovelExpansionConflict(new ProjectCopyText('/source_75e64421b2c443547704f758', '备份期间作品、稿件或短篇版本已变化，请重新确认。'))
      }
      await options?.assertCommitAuthority(transaction)
    },
    record: evidence?.record,
  })
}
