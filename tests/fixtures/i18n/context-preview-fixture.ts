import { seedPlanningContinuityFixture } from './planning-continuity-fixture'
import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { useAIConfigStore } from '../../../src/stores/ai-config'
import { useChapterStore } from '../../../src/stores/chapter'
import { useOutlineStore } from '../../../src/stores/outline'
import { useStateCardStore } from '../../../src/stores/state-card'

/** Isolated current-schema owner; no network credentials or model behavior. */
export async function seedContextPreviewFixture(damaged = false) {
  const f = await seedPlanningContinuityFixture('default')
  const project = (await db.projects.get(f.scope.projectId))!
  const config = { provider: 'agnes' as const, model: 'agnes-2.5-flash', baseUrl: 'https://synthetic.invalid/v1', apiKey: 'synthetic-only', temperature: 0, maxTokens: 1000 }
  useAIConfigStore.setState({ config, taskRoutes: {} })
  for (const [index, entityName] of ['Current', '作者 {name} 😀'].entries()) {
    await db.stateCards.add(stampNewRecord(f.scope, 'stateCards', { projectId: f.scope.projectId, category: index === 0 ? 'character' : 'location', entityName,
      fields: damaged && index === 1 ? '{private-broken' : JSON.stringify([{ key: 'Original field', value: `Original value ${index}` }]), lastChapterId: f.older.chapterId, createdAt: Date.now(), updatedAt: Date.now() }, { owner: 'work' }))
  }
  await useOutlineStore.getState().loadAll(f.scope.projectId)
  await useChapterStore.getState().loadAll(f.scope.projectId)
  useChapterStore.getState().selectChapter(f.current.chapterId)
  await useStateCardStore.getState().loadAll(f.scope)
  return { ...f, project, config, cards: useStateCardStore.getState().cards }
}
