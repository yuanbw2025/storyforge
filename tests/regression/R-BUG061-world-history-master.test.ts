import { usePromptStore } from '../../src/stores/prompt'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { useHistoryStore } from '../../src/stores/project-singletons'
import { parseHistoryTextRequestV1 } from '../../src/lib/agent/history-text-copilot'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'
import { allocateHistoryEventDraftIdsV1 } from '../../src/lib/history/event-creation-contract'
import { allocateHistoryKeywordSuggestionIdsV1 } from '../../src/lib/history/keyword-suggestions'
import { readHistoryKeywordDraftsV1 } from '../../src/lib/history/keyword-drafts'
import { useHistoricalStore } from '../../src/stores/historical'
import type { HistoryAuthorScopeV1 } from '../../src/lib/types/history'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { getOrCreateAgentConversation, updateAgentEventCandidate } from '../../src/lib/agent/conversations'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { verifyMasterAgentRunV1 } from '../../src/lib/agent/run/master-verification'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'

beforeEach(async () => { await db.delete(); await db.open(); usePromptStore.setState({ templates: [], loaded: false }) })
afterEach(() => { usePromptStore.setState({ templates: [], loaded: false }); vi.unstubAllGlobals(); vi.restoreAllMocks(); db.close() })
async function fixture(empty = false, keepCatalogWork = false) {
  const original = await seedCurrentWorkspace('061 World 原历史字段', { purpose: 'world-engine' })
  if (!keepCatalogWork) { await db.works.delete(original.scope.workId); await db.projects.update(original.scope.projectId, { activeWorkId: null }) }
  const f = { scope: { projectId: original.scope.projectId, worldId: original.scope.worldId } }
  if (!empty) await useHistoryStore.getState().saveForHistoryAuthorV1({ origin: { version: 1, kind: 'world', scope: f.scope }, selection: { kind: 'partition', worldGroupId: null }, patch: { overview: '作者原历史 α', eraSystem: '第三纪元；月有九日' } })
  return f
}
async function run(f: Awaited<ReturnType<typeof fixture>>, field: 'overview' | 'eraSystem' = 'overview') {
  const plan = await createMasterAgentPlan({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, request: '只生成指定历史文字，待作者确认。', pinnedTask: { agentId: 'world-origin', skillId: 'world-origin.history-text', instruction: '只创作选定历史字段；幻想设想标注待确认。', historyTextRequest: { field, mode: 'expand' } } })
  const sourceBefore = (await db.histories.where('projectId').equals(f.scope.projectId).toArray())[0]
  const conversation = await getOrCreateAgentConversation({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, purpose: 'world-history-master-v1' })
  const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
    const sent = JSON.parse(String(init?.body));expect(sent.messages.map((m: { content: string }) => m.content).join('\n')).toContain('只输出本次固定字段');if (sourceBefore) expect(sent.messages.map((m: { content: string }) => m.content).join('\n')).toContain(sourceBefore.overview)
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ version: 1, value: '候选历史 α\r\n精确保留尾空格  ' }) } }], usage: { prompt_tokens: 800, completion_tokens: 100, total_tokens: 900 } }), { status: 200 })
  })
  vi.stubGlobal('fetch', fetch)
  return { ...await runDurableMasterAgentPlanV1({ scope: f.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') }), fetch, plan }
}

async function worldTask(scope: HistoryAuthorScopeV1, task: PinnedMasterAgentTaskV1, output: unknown) {
  const plan = await createMasterAgentPlan({ projectId: scope.projectId, scope, worldGroupId: null, request: '只执行本次历史任务，等作者确认。', pinnedTask: task })
  const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, purpose: 'world-history-master-v1' })
  const fetch = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(output) } }], usage: { prompt_tokens: 900, completion_tokens: 200, total_tokens: 1100 } }), { status: 200 }))
  vi.stubGlobal('fetch', fetch)
  const result = await runDurableMasterAgentPlanV1({ scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(result.candidates).toHaveLength(1)
  const candidate = result.candidates[0]
  const adopt = async (edited: unknown) => {
    await updateAgentEventCandidate(candidate.event.id!, scope.projectId, JSON.stringify(edited), scope)
    return commitMasterAgentCandidateAdoptionV1({ scope, worldGroupId: null, runId: result.runId, candidateEventId: candidate.event.id! })
  }
  return { ...result, candidate, adopt }
}

it('creates World events only after selection, then refines the original event without allocating a Work', async () => {
  const { scope } = await fixture(true)
  vi.spyOn(db.works, 'get').mockImplementation(() => { throw Error('World must not read a Work') })
  const draftIds = allocateHistoryEventDraftIdsV1(1)
  const output = { version: 1, events: [{ draftId: draftIds[0], title: '初燃', era: 'custom', date: '初燃元旬', description: '候选原过程', impact: '候选后果' }] }
  const created = await worldTask(scope, { agentId: 'world-origin', skillId: 'world-origin.history-events', instruction: '从零起草一次事件', historyEventRequest: { mode: 'from-empty', draftIds } }, output)
  expect(await db.historicalTimelineEvents.count()).toBe(0)
  await created.adopt({ ...output, selectedIds: draftIds })
  const original = (await db.historicalTimelineEvents.toArray())[0]
  expect(original).toMatchObject({ worldId: scope.worldId, title: '初燃', description: '候选原过程' })
  const nextIds = allocateHistoryEventDraftIdsV1(1)
  const refinement = { version: 1, events: [{ draftId: nextIds[0], description: '作者确认的完善过程 Ω\n尾空格  ' }] }
  const refined = await worldTask(scope, { agentId: 'world-origin', skillId: 'world-origin.history-event-refine', instruction: '只完善原事件过程', historyEventRequest: { mode: 'refine', draftIds: nextIds, targetId: original.id!, fields: ['description'] } }, refinement)
  await refined.adopt({ ...refinement, selectedIds: nextIds })
  expect(await db.historicalTimelineEvents.count()).toBe(1)
  expect(await db.historicalTimelineEvents.get(original.id!)).toMatchObject({ title: original.title, description: refinement.events[0].description, worldId: scope.worldId })
})

it('keeps World keyword recommendations and generated fields private until author adoption, and refines only selected formal fields', async () => {
  const { scope } = await fixture(true), origin = { scope, worldGroupId: null }
  const keywordId = await useHistoricalStore.getState().addKeyword({ projectId: scope.projectId, keyword: '作者原词', category: 'economy', era: 'custom', description: '完整原文', location: '原地点' }, scope)
  vi.spyOn(db.works, 'get').mockImplementation(() => { throw Error('World must not read a Work') })
  const draftIds = allocateHistoryKeywordSuggestionIdsV1(1)
  const output = { version: 1, suggestions: [{ draftId: draftIds[0], keyword: '火盐贸易', category: 'economy', era: 'custom', reason: '待确认贸易设想' }] }
  const suggestions = await worldTask(scope, { agentId: 'world-origin', skillId: 'world-origin.history-keyword-suggestions', instruction: '推荐一个词，等待我选', historyKeywordSuggestionRequest: { draftIds } }, output)
  expect((await readHistoryKeywordDraftsV1(origin)).value.drafts).toHaveLength(0)
  await suggestions.adopt({ ...output, selectedIds: draftIds })
  const fields = ['description'] as const
  const content = { version: 1, patches: [{ draftId: draftIds[0], values: { description: '作者确认前的条目内容' } }] }
  const generated = await worldTask(scope, { agentId: 'world-origin', skillId: 'world-origin.history-keyword-content', instruction: '补全原草稿的正文', historyKeywordContentRequest: { mode: 'fill-empty', targets: [{ draftId: draftIds[0], fields: [...fields] }] } }, content)
  await generated.adopt({ ...content, selectedTargets: [{ draftId: draftIds[0], fields }] })
  expect((await readHistoryKeywordDraftsV1(origin)).value.drafts[0].description).toBe(content.patches[0].values.description)
  expect(await db.historicalKeywords.count()).toBe(1)
  const refinement = { version: 1, values: { description: '作者确认的新词条内容' } }
  const refined = await worldTask(scope, { agentId: 'world-origin', skillId: 'world-origin.history-keyword-refine', instruction: '完善原正式词条正文', historyKeywordRefineRequest: { keywordId, fields: [...fields], mode: 'expand' } }, refinement)
  await refined.adopt({ ...refinement, selectedFields: fields })
  expect(await db.historicalKeywords.get(keywordId)).toMatchObject({ description: refinement.values.description, location: '原地点', worldId: scope.worldId })
})
it('closes request permissions, binds the original field, and can start from no formal history row', async () => {
  const f = await fixture(true, true)
  expect(() => parseHistoryTextRequestV1({ field: 'events', mode: 'rewrite' })).toThrow()
  const r = await run(f)
  expect(r.candidates).toHaveLength(1);expect(r.fetch).toHaveBeenCalledTimes(1)
  expect(await db.histories.count()).toBe(0)
  expect(parseMasterAgentPlanV1(r.plan).tasks[0].historyTextRequest).toEqual({ field: 'overview', mode: 'expand' })
  expect(() => parseMasterAgentPlanV1({ ...r.plan, tasks: [{ ...r.plan.tasks[0], skillId: 'world-origin.worldview-field' }] })).toThrow()
  const contract = (await readAgentRunV1(f.scope, r.runId)).contract
  expect(contract.scope).toMatchObject({ worldId: f.scope.worldId })
  expect((await db.agentRuns.toArray())[0]).toMatchObject({ worldId: f.scope.worldId, workId: null })
  expect(contract.permissions.writeTargets).toEqual([{ table: 'histories', fields: ['overview'], mode: 'author-confirmed' }])
  const c = r.candidates[0]
  await commitMasterAgentCandidateAdoptionV1({ scope: f.scope, worldGroupId: null, runId: r.runId, candidateEventId: c.event.id! })
  expect((await db.histories.toArray())[0]).toMatchObject({ overview: '候选历史 α\r\n精确保留尾空格  ', eraSystem: '', events: '[]' })
  expect((await verifyMasterAgentRunV1({ scope: f.scope, runId: r.runId })).accepted).toBe(true)
  const imported = await importProjectJSON(await exportProjectJSON(f.scope.projectId))
  const project = (await db.projects.get(imported))!
  const copy = (await db.agentRuns.where('projectId').equals(imported).toArray())[0]
  expect(copy).toMatchObject({ worldId: project.activeWorldId, workId: null, status: 'running' })
  const restored = await readAgentRunV1({ projectId: imported, worldId: project.activeWorldId! }, copy.id!)
  // Scope rebinding invalidates the old terminal receipt; it never replays generation.
  expect(restored.projection.errors).toEqual([])
  expect(restored.events.some(event => event.type === 'verification.staled' && event.payload.reason === 'project-import-scope-rebound')).toBe(true)
  expect((await db.histories.where('projectId').equals(imported).toArray())[0].overview).toBe('候选历史 α\r\n精确保留尾空格  ')
})
it('restores an author-edited candidate without another request and atomically rolls back formal text when the receipt fails', async () => {
  const f = await fixture(), before = (await db.histories.toArray())[0], r = await run(f, 'eraSystem')
  const c = r.candidates[0], draft = JSON.stringify({ version: 1, value: '作者候选纪年\n末尾  ' })
  await updateAgentEventCandidate(c.event.id!, f.scope.projectId, draft, f.scope)
  const restored = await restoreMasterAgentCandidatesV1({ scope: f.scope, runId: r.runId })
  expect(restored.candidates[0].draft).toBe(draft)
  const ref = { scope: f.scope, worldGroupId: null, runId: r.runId, candidateEventId: c.event.id! }
  await expect(commitMasterAgentCandidateAdoptionV1(ref, { afterBusinessAdoption: () => { throw Error('receipt fault') } })).rejects.toThrow('receipt fault')
  expect((await db.histories.toArray())[0]).toEqual(before)
  expect((await readAgentRunV1(f.scope, r.runId)).events.some(e => e.type === 'adoption.committed')).toBe(false)
  const originalAdd = db.agentRunEvents.add
  const fault = vi.spyOn(db.agentRunEvents, 'add').mockImplementation(function (this: typeof db.agentRunEvents, event, key) {
    if (event.type === 'step.succeeded') return Promise.reject(new Error('final journal fault')) as ReturnType<typeof originalAdd>
    return originalAdd.call(this, event, key)
  })
  await expect(commitMasterAgentCandidateAdoptionV1(ref)).rejects.toThrow('final journal fault')
  fault.mockRestore()
  expect((await db.histories.toArray())[0]).toEqual(before)
  expect((await readAgentRunV1(f.scope, r.runId)).events.some(e => e.type === 'adoption.committed')).toBe(false)
  await commitMasterAgentCandidateAdoptionV1(ref)
  expect((await db.histories.get(before.id!))!).toMatchObject({ overview: before.overview, eraSystem: '作者候选纪年\n末尾  ', events: before.events })
  expect((await verifyMasterAgentRunV1({ scope: f.scope, runId: r.runId })).accepted).toBe(true)
  await commitMasterAgentCandidateAdoptionV1(ref)
  expect(await db.histories.count()).toBe(1);expect(r.fetch).toHaveBeenCalledTimes(1)
})
