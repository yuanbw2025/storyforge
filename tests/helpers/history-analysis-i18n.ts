import gold from '../fixtures/i18n/history-analysis-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from './current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from './current-resource-identity'
import type { AgentRunOwnerScopeV1 } from '../../src/lib/agent/run/owner-scope'
import type { HistoryAgentModeV1 } from '../../src/lib/history/agent-baseline'
import type { LangCode } from '../../src/i18n/catalog'
import { historyAnalysisTranslator } from '../../src/i18n/history-analysis'

export async function seedHistoryAnalysisI18n(owner: 'world' | 'work' = 'work') {
  const created = await seedCurrentWorkspace('原始作品 {{name}} 😀', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  const scope: AgentRunOwnerScopeV1 = owner === 'world' ? { projectId: created.scope.projectId, worldId: created.scope.worldId } : created.scope
  if (owner === 'world') {
    await db.works.delete(created.scope.workId)
    await db.projects.update(scope.projectId, { activeWorkId: null })
  }
  const baseline = gold.rows.find(row => row.mode === 'consult' && row.kind === 'event' && row.variant === 'full')!.baseline
  const history = { ...baseline.history!, projectId: scope.projectId, worldId: scope.worldId }
  const historyId = await db.histories.add(history) as number
  async function entry(kind: 'event' | 'keyword') {
    const item = structuredClone(gold.rows.find(row => row.kind === kind && row.variant === 'full')!.baseline.target.item) as Record<string, unknown>
    for (const field of ['aiConsult', 'aiBrainstorm']) {
      if (!item[`${field}Present`]) delete item[field]
      delete item[`${field}Present`]
    }
    return { ...item, projectId: scope.projectId, worldId: scope.worldId }
  }
  const eventId = await db.historicalTimelineEvents.add(await entry('event') as never) as number
  const keywordId = await db.historicalKeywords.add(await entry('keyword') as never) as number
  await stampCurrentFixtureResourceUidsV1(scope.projectId)
  return { scope, historyId, eventId, keywordId }
}
export function nativeHistoryAnalysisResult(mode: HistoryAgentModeV1, locale: LangCode) {
  const t = historyAnalysisTranslator(locale)
  return [1, 2, 3, 4].map(index => `## ${t(`${mode}Heading${index}` as 'consultHeading1')}
Synthetic model text only; no historical verification, original {literal} $& 😀.`).join('\n\n')
}
