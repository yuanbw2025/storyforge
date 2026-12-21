import { ProjectCopyText as SfProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import type { WorkspaceScope } from '../types'
import { assertRecordInScope } from '../workspace/scope'
import type { readAvgDraftV1 } from './draft-service'

/** Call in the final draft write transaction. A later start or another Work
 * cannot be overridden by an expensive source/configuration preparation. */
export async function assertAvgMediaProductionDraftEditableV1(scope: WorkspaceScope,
  draft: Awaited<ReturnType<typeof readAvgDraftV1>>, lane: 'voice' | 'sound') {
  if (!draft.productionId) return
  const name = lane === 'voice' ? new SfProjectCopyText('/source_6869aa8dae23c6ea407d6d69', '配音') : new SfProjectCopyText('/source_2dd55124c3b975d1a6d89154', '声音需求'), prefix = lane === 'voice' ? '[avg-voice]' : '[avg-sound]'
  const production = await db.productProductions.get(draft.productionId)
  if (!production || production.productType !== 'avg' || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
    throw ((sfErrorP03, sfErrorP13) => new SfProjectCopyError("/source_5bddd1220e999e4345f8205e", `${sfErrorP03} ${sfErrorP13}草稿的制作指针不存在或跨作品`, {p0: sfErrorP03, p1: sfErrorP13}))(`${(prefix)}`, name)
  }
  if (production.currentBuildNumber === null) return
  const build = await db.productBuilds.where('[productionId+buildNumber]').equals([draft.productionId, production.currentBuildNumber]).first()
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_19549d65b334a79838a0e390", `${sfErrorP02} ${sfErrorP12}草稿的制作版本不存在或跨作品`, {p0: sfErrorP02, p1: sfErrorP12}))(`${(prefix)}`, name)
  if (!build.previewHash && production.status !== 'brief-ready' && !['cancelled', 'failed', 'recovery-required'].includes(build.status)) {
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_32558370641cd35d355237e8", `${sfErrorP0} 当前${sfErrorP1}批次已开始，请先明确停止并保留调用记录后准备新版本`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(prefix)}`, name)
  }
}
