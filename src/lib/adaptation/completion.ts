import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import type { AdaptationProject, WorkspaceScope } from '../types'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'

export async function completeAdaptationProductionV1(input: { scope: WorkspaceScope; expectedRevision: number }): Promise<AdaptationProject> {
  const scope = await resolveScope({ scope: input.scope })
  const root = await db.adaptationProjects.where('workId').equals(scope.workId).first()
  if (!root?.id || root.projectId !== scope.projectId || root.worldId !== scope.worldId || !['producing', 'review'].includes(root.status)) throw new SfProjectCopyError("/source_a692a47ba71482b521adadd3", '[adaptation] 改编不在可完稿的生产/审校阶段')
  if (root.revision !== input.expectedRevision) throw new SfProjectCopyError("/source_2f9d8d67e1aa19a9f2dfe591", '[adaptation] 改编根已变化，请刷新')
  if (root.medium === 'screenplay') throw new SfProjectCopyError("/source_f15cef48fea98ffccfae52f2", '[adaptation] 旧剧本完稿入口已停用；请完成双重审查并发布不可变剧本 Release')
  if (root.medium === 'comic') throw new SfProjectCopyError("/source_a7aecc2d3400dca7dedde849", '[adaptation] 旧漫画完稿入口已停用；请通过专业分镜版或视觉版 Release 发布')
  throw new SfProjectCopyError("/source_cc81ebeccd754b5d5fc2745d", '[adaptation] 漫剧必须通过前期制作质量门并发布不可变 Prompt Pack Release')
}

/**
 * Completed adaptations are immutable until the author explicitly reopens
 * review. This keeps Work.status and the product root from silently drifting
 * away from the actual screenplay/comic rows.
 */
export async function reopenAdaptationProductionV1(input: { scope: WorkspaceScope; expectedRevision: number }): Promise<AdaptationProject> {
  const scope = await resolveScope({ scope: input.scope })
  return db.transaction('rw', scopeTransactionTables(db.adaptationProjects, db.works), async () => {
    const [root, work] = await Promise.all([
      db.adaptationProjects.where('workId').equals(scope.workId).first(),
      db.works.get(scope.workId),
    ])
    if (!root?.id || !work || root.projectId !== scope.projectId || root.worldId !== scope.worldId) throw new SfProjectCopyError("/source_f4eaf5ae76d13e336a8195e8", '[adaptation] 改编根不存在或越过当前 scope')
    if (root.status !== 'complete') throw new SfProjectCopyError("/source_b9eecdf855d4cfb36d4a7754", '[adaptation] 只有已完稿改编可以重新打开审校')
    if (root.revision !== input.expectedRevision) throw new SfProjectCopyError("/source_2f9d8d67e1aa19a9f2dfe591", '[adaptation] 改编根已变化，请刷新')
    const updatedAt = Date.now()
    const next: AdaptationProject = { ...root, status: 'review', revision: root.revision + 1, updatedAt }
    await db.adaptationProjects.put(next)
    await db.works.update(work.id!, { status: 'ongoing', updatedAt })
    return next
  })
}
