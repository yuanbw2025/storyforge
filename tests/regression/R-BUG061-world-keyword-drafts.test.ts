import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { createHistoryKeywordDraftV1, readHistoryKeywordDraftsV1, saveHistoryKeywordDraftsV1, historyKeywordDraftTransactionTablesV1 } from '../../src/lib/history/keyword-drafts'
import { createHistoryKeywordsFromDraftsV1 } from '../../src/lib/history/keyword-draft-creation'
import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents, HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1 as purpose } from '../../src/lib/agent/conversation-channel'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { deleteWork, deleteWorld } from '../../src/lib/workspace/lifecycle'

beforeEach(async () => { await db.delete(); await db.open() })
afterEach(() => { vi.restoreAllMocks(); db.close() })
async function fixture(zeroWork = false) {
  const f = await seedCurrentWorkspace('World 关键词草稿', { purpose: 'world-engine' })
  const scope = { projectId: f.scope.projectId, worldId: f.scope.worldId }
  if (zeroWork) {
    await db.works.delete(f.scope.workId)
    await db.projects.update(scope.projectId, { activeWorkId: null })
  }
  const draft = { ...createHistoryKeywordDraftV1('潮历'), description: '完整原稿 Ω\n尾空格  ', selected: true }
  return { scope, workScope: f.scope, origin: { scope, worldGroupId: null }, value: { version: 1 as const, drafts: [draft] } }
}

it('saves and reopens true World drafts with zero Work reads or creations, then creates only the selected formal keyword', async () => {
  const f = await fixture(true)
  const get = vi.spyOn(db.works, 'get').mockImplementation(() => { throw Error('No Work may be borrowed') })
  const saved = await saveHistoryKeywordDraftsV1({ ...f.origin, expectedRevision: null, value: f.value })
  db.close(); await db.open()
  expect(await readHistoryKeywordDraftsV1(f.origin)).toEqual(saved)
  const result = await createHistoryKeywordsFromDraftsV1({ ...f.origin, expectedRevision: saved.revision! })
  expect(await db.historicalKeywords.get(result.created[0])).toMatchObject({ worldId: f.scope.worldId, keyword: '潮历', description: f.value.drafts[0].description })
  expect((await db.agentConversations.toArray())[0]).toMatchObject({ worldId: f.scope.worldId, workId: null })
  expect((await db.agentEvents.toArray()).every(row => row.worldId === f.scope.worldId && row.workId === null && row.durableRunId === null)).toBe(true)
  expect(await db.agentRuns.count()).toBe(0)
  expect(get).not.toHaveBeenCalled()
  get.mockRestore()
  expect(await db.works.count()).toBe(0)
})

it('isolates World and Work channels and rejects foreign scopes, arbitrary World purposes and model/Run writes', async () => {
  const f = await fixture(), other = await seedCurrentWorkspace('其他世界', { purpose: 'world-engine' })
  const work = await getOrCreateAgentConversation({ projectId: f.scope.projectId, scope: f.workScope, worldGroupId: null, purpose })
  await appendAgentEvent({ projectId: f.scope.projectId, scope: f.workScope, conversationId: work.id!, kind: 'message', role: 'user', content: 'PRIVATE_WORK_MESSAGE' })
  expect(await readHistoryKeywordDraftsV1(f.origin)).toMatchObject({ revision: null })
  const saved = await saveHistoryKeywordDraftsV1({ ...f.origin, expectedRevision: null, value: f.value })
  expect(await readHistoryKeywordDraftsV1(f.origin)).toEqual(saved)
  const world = (await db.agentConversations.toArray()).find(row => row.worldId === f.scope.worldId)!
  expect(await readAgentEvents(world.id!, f.workScope)).toEqual([])
  expect(await readAgentEvents(work.id!, f.scope)).toEqual([])
  await expect(getOrCreateAgentConversation({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, purpose: 'master' })).rejects.toThrow('只开放历史')
  await expect(appendAgentEvent({ projectId: f.scope.projectId, scope: f.scope, conversationId: world.id!, kind: 'candidate', role: 'assistant', content: '不许新增模型权限' })).rejects.toThrow('仅保存作者消息')
  await expect(appendAgentEvent({ projectId: f.scope.projectId, scope: f.scope, conversationId: world.id!, kind: 'message', role: 'user', durableRunId: 1, content: '不许借用Run' })).rejects.toThrow('仅保存作者消息')
  await expect(readHistoryKeywordDraftsV1({ ...f.origin, scope: { ...f.scope, worldId: other.scope.worldId } })).rejects.toThrow()
  expect((await readAgentEvents(work.id!, f.workScope))[0].content).toBe('PRIVATE_WORK_MESSAGE')
})

it('keeps native rollback, stale draft protection and foreign partition rejection on the World path', async () => {
  const f = await fixture(true)
  await expect(db.transaction('rw', historyKeywordDraftTransactionTablesV1(), async () => {
    await saveHistoryKeywordDraftsV1({ ...f.origin, expectedRevision: null, value: f.value })
    throw Error('native caller abort')
  })).rejects.toThrow('native caller abort')
  expect(await db.agentConversations.count()).toBe(0)
  const saved = await saveHistoryKeywordDraftsV1({ ...f.origin, expectedRevision: null, value: f.value })
  await expect(saveHistoryKeywordDraftsV1({ ...f.origin, expectedRevision: null, value: f.value })).rejects.toThrow('其他窗口')
  vi.spyOn(db.agentEvents, 'add').mockRejectedValueOnce(Error('native draft write failure'))
  await expect(createHistoryKeywordsFromDraftsV1({ ...f.origin, expectedRevision: saved.revision! })).rejects.toThrow('native draft write failure')
  expect(await db.historicalKeywords.count()).toBe(0)
  expect(await readHistoryKeywordDraftsV1(f.origin)).toEqual(saved)
  await db.projects.update(f.scope.projectId, { enableMultiWorld: true })
  await expect(readHistoryKeywordDraftsV1(f.origin)).rejects.toThrow('具体历史分区')
})

it('roundtrips World drafts through existing backup and keeps them after Work deletion, removing them with their actual World', async () => {
  const f = await fixture()
  const saved = await saveHistoryKeywordDraftsV1({ ...f.origin, expectedRevision: null, value: f.value })
  const imported = await importProjectJSON(await exportProjectJSON(f.scope.projectId))
  const project = (await db.projects.get(imported))!
  const copy = { scope: { projectId: imported, worldId: project.activeWorldId! }, worldGroupId: null }
  expect((await readHistoryKeywordDraftsV1(copy)).value).toEqual(saved.value)
  await deleteWork(f.workScope.workId)
  expect(await readHistoryKeywordDraftsV1(f.origin)).toEqual(saved)
  await deleteWorld(f.scope.worldId, { confirm: true })
  expect(await db.agentConversations.where('projectId').equals(f.scope.projectId).count()).toBe(0)
  expect(await db.agentEvents.where('projectId').equals(f.scope.projectId).count()).toBe(0)
  expect((await readHistoryKeywordDraftsV1(copy)).value).toEqual(saved.value)
}, 15000)
