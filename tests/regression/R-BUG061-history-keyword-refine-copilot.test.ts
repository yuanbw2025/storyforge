import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import Dexie from 'dexie'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { getOrCreateAgentConversation, updateAgentEventCandidate } from '../../src/lib/agent/conversations'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { verifyMasterAgentRunV1 } from '../../src/lib/agent/run/master-verification'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { parseHistoryKeywordRefineCandidateV1, readHistoryKeywordRefineSnapshotV1, historyKeywordRefineTransactionTablesV1, type HistoryKeywordRefineRequestV1 } from '../../src/lib/history/keyword-refine'
import { useHistoricalStore } from '../../src/stores/historical'
import { usePromptStore } from '../../src/stores/prompt'
import { adopt } from '../../src/lib/registry/adopt'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'

beforeEach(async () => { await db.delete(); await db.open(); usePromptStore.setState({ templates: [], loaded: false }) })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); usePromptStore.setState({ templates: [], loaded: false }); db.close() })
async function setup() {
  const f = await seedCurrentWorkspace('061 正式关键词原主Agent')
  const keywordId = await useHistoricalStore.getState().addKeyword({ projectId: f.scope.projectId, keyword: '盐路飞钱', category: 'institution', era: 'custom', description: '原完整条目', conceptNote: '作者原方向', location: '原地点', relatedChapterIds: [] }, { projectId: f.scope.projectId, worldId: f.scope.worldId })
  const before = (await db.historicalKeywords.get(keywordId))!
  return { ...f, keywordId, before, origin: { scope: f.scope, worldGroupId: null } }
}
async function fixture() {
  const f = await setup(), request: HistoryKeywordRefineRequestV1 = { keywordId: f.keywordId, fields: ['description', 'location'], mode: 'expand' }
  const output = { version: 1, values: { description: '待确认的完善条目', location: '待确认的新地点' } }
  const plan = await createMasterAgentPlan({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, request: '完善原条目所选字段', pinnedTask: { agentId: 'world-origin', skillId: 'world-origin.history-keyword-refine', instruction: '保留作者约束，仅起草所选字段候选。', historyKeywordRefineRequest: request } })
  const conversation = await getOrCreateAgentConversation({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, purpose: 'test-history-keyword-refine' })
  const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
    const sent = JSON.parse(String(init?.body)).messages.map((row: { content: string }) => row.content).join('\n')
    expect(sent).toContain('原完整条目'); expect(sent).toContain('作者原方向')
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(output) } }], usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 } }), { status: 200 })
  })
  vi.stubGlobal('fetch', fetch)
  const run = await runDurableMasterAgentPlanV1({ scope: f.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
  return { ...f, request, output, plan, run, fetch }
}
it('freezes the exact existing record and fields, preserves original data before confirmation and restores without redispatch', async () => {
  const f = await fixture()
  expect(f.run.candidates).toHaveLength(1); expect(f.fetch).toHaveBeenCalledTimes(1)
  expect(f.plan.tasks[0].promptExecution?.moduleKey).toBe('history.keyword-refine')
  expect(() => parseMasterAgentPlanV1({ ...f.plan, tasks: [{ ...f.plan.tasks[0], skillId: 'world-origin.history-keyword-content' }] })).toThrow()
  const restored = await restoreMasterAgentCandidatesV1({ scope: f.scope, runId: f.run.runId })
  expect(restored.candidates).toHaveLength(1)
  expect((await readAgentRunV1(f.scope, f.run.runId)).contract.permissions.writeTargets).toEqual([{ table: 'historicalKeywords', fields: ['description', 'location'], mode: 'author-confirmed', adoptionExtension: 'history-keyword-refine-v1' }])
  await expect(commitMasterAgentCandidateAdoptionV1({ scope: f.scope, worldGroupId: null, runId: f.run.runId, candidateEventId: restored.candidates[0].event.id! })).rejects.toThrow('先选择')
  expect(await db.historicalKeywords.get(f.keywordId)).toEqual(f.before); expect(f.fetch).toHaveBeenCalledTimes(1)
  const importedId = await importProjectJSON(await exportProjectJSON(f.scope.projectId))
  expect((await db.agentRuns.where('projectId').equals(importedId).toArray())[0].status).toBe('cancelled')
  expect((await db.historicalKeywords.where('projectId').equals(importedId).toArray())[0].description).toBe(f.before.description)
}, 15000)
it('commits only selected fields on the same original row atomically with its receipt and makes repeated adoption idempotent', async () => {
  const f = await fixture(), candidate = f.run.candidates[0]
  await updateAgentEventCandidate(candidate.event.id!, f.scope.projectId, JSON.stringify({ ...f.output, selectedFields: ['description'] }), f.scope)
  const ref = { scope: f.scope, worldGroupId: null, runId: f.run.runId, candidateEventId: candidate.event.id! }
  await expect(commitMasterAgentCandidateAdoptionV1(ref, { afterBusinessAdoption: () => { throw new Error('native receipt fault') } })).rejects.toThrow('native receipt fault')
  expect(await db.historicalKeywords.get(f.keywordId)).toEqual(f.before)
  await commitMasterAgentCandidateAdoptionV1(ref); await commitMasterAgentCandidateAdoptionV1(ref)
  const after = (await db.historicalKeywords.get(f.keywordId))!
  expect({ ...after, updatedAt: f.before.updatedAt }).toEqual({ ...f.before, description: '待确认的完善条目' })
  expect(await db.historicalKeywords.count()).toBe(1); expect(f.fetch).toHaveBeenCalledTimes(1)
  expect((await verifyMasterAgentRunV1({ scope: f.scope, runId: f.run.runId })).accepted).toBe(true)
})
it('refuses model-selected/unrequested fields and stale author changes while retaining the original candidate and no extra call', async () => {
  const f = await fixture(), candidate = f.run.candidates[0]
  for (const value of [{ ...f.output, selectedFields: ['description'] }, { version: 1, values: { relatedChapterIds: [] } }, { version: 1, values: { keyword: '模型改名' } }, { version: 1, values: { conceptNote: '未请求字段' } }]) expect(() => parseHistoryKeywordRefineCandidateV1(JSON.stringify(value), f.request, false)).toThrow()
  await updateAgentEventCandidate(candidate.event.id!, f.scope.projectId, JSON.stringify({ ...f.output, selectedFields: ['description'] }), f.scope)
  await useHistoricalStore.getState().updateKeyword(f.keywordId, { conceptNote: '作者生成期间的修改' }, { projectId: f.scope.projectId, worldId: f.scope.worldId })
  await expect(commitMasterAgentCandidateAdoptionV1({ scope: f.scope, worldGroupId: null, runId: f.run.runId, candidateEventId: candidate.event.id! })).rejects.toThrow('原关键词已变化')
  expect((await db.historicalKeywords.get(f.keywordId))?.conceptNote).toBe('作者生成期间的修改')
  expect((await restoreMasterAgentCandidatesV1({ scope: f.scope, runId: f.run.runId })).candidates[0].draft).toContain('待确认的完善条目'); expect(f.fetch).toHaveBeenCalledTimes(1)
})
it('uses the original native transaction and rejects foreign scope or incomplete transaction ownership', async () => {
  const f = await setup(), request: HistoryKeywordRefineRequestV1 = { keywordId: f.keywordId, fields: ['description'], mode: 'polish' }
  const snapshot = await readHistoryKeywordRefineSnapshotV1(f.origin, request)
  const input = { target: 'historicalKeywords' as const, mode: 'replace' as const, historyKeywordRefine: snapshot, data: { version: 1 as const, values: { description: '作者确认候选' }, selectedFields: request.fields } }
  await expect(db.transaction('rw', historyKeywordRefineTransactionTablesV1(), async () => { await adopt(input, { transaction: Dexie.currentTransaction! }); throw new Error('outer native failure') })).rejects.toThrow('outer native failure')
  expect(await db.historicalKeywords.get(f.keywordId)).toEqual(f.before)
  await expect(db.transaction('rw', db.historicalKeywords, async () => adopt(input, { transaction: Dexie.currentTransaction! }))).rejects.toThrow('原作用域事务')
  const other = await seedCurrentWorkspace('other original Work')
  await expect(readHistoryKeywordRefineSnapshotV1({ scope: other.scope, worldGroupId: null }, request)).rejects.toThrow('当前世界分区')
})
