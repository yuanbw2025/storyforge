import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import { generateHistoryAgentCandidateV1, readHistoryAgentRunV1, readPendingHistoryAgentCandidateV1, adoptHistoryAgentCandidateV1 } from '../../src/lib/agent/run/history-agent-durable'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { adopt, hashAdoptFieldValueV1 } from '../../src/lib/registry/adopt'
import { prepareMcpGrant, readAuthorizedWorkspace } from '../../src/lib/storyforge-mcp/authorization'
import { executeMcpHistoryAnalysisControl, recoverMcpHistoryAnalysis } from '../../src/lib/storyforge-mcp/history-analysis'
beforeEach(async () => { await db.delete(); await db.open() })
afterEach(() => { vi.restoreAllMocks(); db.close() })
async function seed(suffix = '', keepActiveWork = false) {
  const now = Date.now()
  const created = await seedCurrentWorkspace(`镜城史志${suffix}`, { enableMultiWorld: true, purpose: 'world-engine' })
  const { projectId, worldId, workId } = created.scope
  const worldGroupId = await db.worldGroups.add({
    projectId, worldId, name: '镜城', description: '', type: 'primary', icon: '🪞', order: 0,
    createdAt: now, updatedAt: now,
  } as any) as number
  await db.worldviews.add({
    projectId, worldId, worldGroupId,
    worldOrigin: '镜海退潮后，记忆凝结为可交易盐晶。',
    factionLayout: '镜税署垄断盐晶登记，拾忆行会负责民间兑付。',
    createdAt: now, updatedAt: now,
  } as any)
  const historyId = await db.histories.add({
    projectId, worldId, worldGroupId,
    overview: '星历建立后，镜税署逐步收紧盐晶流通。',
    eraSystem: '以第一次镜海退潮为星历元年。', events: '[]',
    createdAt: now, updatedAt: now,
  } as any) as number
  const eventId = await db.historicalTimelineEvents.add({
    projectId, worldId, worldGroupId, era: 'custom', year: 300, date: '星历三百年',
    title: '盐晶新律颁布', description: '镜税署要求每枚盐晶登记来源。',
    conceptNote: '允许借鉴前现代盐铁专卖，但官署为架空设定。', impact: '地下交易兴起。',
    isHistorical: false, source: '', consultPrompt: '重点检查垄断制度的执行成本。',
    stormPrompt: '发散市井规避登记的具体场景。', relatedChapterIds: [],
    customTimeRange: '星历三百年至三百零二年', location: '镜城',
    createdAt: now, updatedAt: now,
  } as any) as number
  const keywordId = await db.historicalKeywords.add({
    projectId, worldId, worldGroupId, keyword: '盐晶兑票', category: 'economy', era: 'custom',
    description: '拾忆行会签发的盐晶远程兑付凭证。', conceptNote: '用于商战与诈骗剧情。',
    consultPrompt: '核对票据防伪与兑付责任。', stormPrompt: '强调码头、驿站和黑市细节。',
    relatedChapterIds: [], customTimeRange: '星历三世纪', location: '镜海沿岸',
    createdAt: now, updatedAt: now,
  } as any) as number
  await stampCurrentFixtureResourceUidsV1(projectId)
  if (!keepActiveWork) {
    await db.works.delete(workId)
    await db.projects.update(projectId, { activeWorkId: null })
  }
  return {
    scope: { projectId, worldId },
    projectId, worldId, workId, worldGroupId, historyId, eventId, keywordId,
  }
}

function consultResult(tag = '可信') {
  return `## 前提识别\n- ${tag}：镜税署与盐晶均为作者声明的架空设定。\n\n## 可能存在的问题\n- 垄断执行成本需要说明，信心：高。\n\n## 修改方案 / 折中方案\n- 增设分级验票与行会连带责任。\n\n## 时代质感补充\n- 可描写封签、簿册和码头抽验；真实类比出处待考。`
}

function stormResult(tag = '可写') {
  return `## 场景画面\n- ${tag}：码头验票人把盐晶贴近镜灯辨认暗纹。\n\n## 人物与对白触点\n- 脚夫抱怨兑票只能在指定行栈使用。\n\n## 可写进小说的冲突灵感\n- 黑市用旧封签调包新票。\n\n## 可选的史实补强\n- 票据制度类比需要进一步查证，标记为待考。`
}


it('uses real World context with zero Works and restores/adopts consult and storm only into their original fields', async () => {
  const f = await seed()
  vi.spyOn(db.works, 'get').mockImplementation(() => { throw Error('World history must not borrow Work') })
  let calls = 0
  const generated = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: f.worldGroupId, mode: 'consult', targetKind: 'event', targetId: f.eventId,
    runAI: async messages => { calls++; const prompt = messages.map(row => row.content).join('\n'); expect(prompt).toContain('镜海退潮后');expect(prompt).toContain('盐晶新律颁布'); return consultResult() } })
  expect(generated.snapshot.run).toMatchObject({ worldId: f.worldId, workId: null })
  expect(generated.snapshot.contract.scope.worldId).toBe(f.worldId)
  expect(Object.prototype.hasOwnProperty.call(generated.candidate, 'workId')).toBe(false)
  expect((await db.historicalTimelineEvents.get(f.eventId))?.aiConsult).toBeUndefined()
  db.close(); await db.open()
  const pending = await readPendingHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: f.worldGroupId, mode: 'consult' })
  expect(pending?.candidate.result).toBe(consultResult())
  await db.historicalTimelineEvents.update(f.eventId, { aiBrainstorm: '作者独立保留的风暴' })
  const accepted = await adoptHistoryAgentCandidateV1({ scope: f.scope, runId: generated.snapshot.run.id })
  expect(accepted.snapshot.projection.state).toBe('completed')
  expect(await db.historicalTimelineEvents.get(f.eventId)).toMatchObject({ aiConsult: consultResult(), aiBrainstorm: '作者独立保留的风暴', description: '镜税署要求每枚盐晶登记来源。' })
  const storm = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: f.worldGroupId, mode: 'storm', targetKind: 'keyword', targetId: f.keywordId, runAI: async () => { calls++; return stormResult() } })
  await adoptHistoryAgentCandidateV1({ scope: f.scope, runId: storm.snapshot.run.id })
  expect(await db.historicalKeywords.get(f.keywordId)).toMatchObject({ aiBrainstorm: stormResult(), description: '拾忆行会签发的盐晶远程兑付凭证。' })
  expect(calls).toBe(2)
})

it('refuses Work sources, foreign partitions, nonanalysis fields and changed source text before World writes', async () => {
  const f = await seed(), other = await seed('other')
  await expect(assembleContext({ projectId: f.projectId, worldHistoryScope: f.scope, worldGroupId: f.worldGroupId, sourceKeys: ['storyCore'] })).rejects.toThrow(/World 历史/)
  const input = { projectId: f.projectId, scope: f.scope, worldHistoryAnalysis: true as const, worldGroupId: f.worldGroupId, target: 'historicalTimelineEvents', recordId: f.eventId, mode: 'replace' as const, data: { description: '越权正文' }, compareAndSet: { kind: 'record-field-value-hash' as const, field: 'description', expectedHash: await hashAdoptFieldValueV1('镜税署要求每枚盐晶登记来源。') } }
  await expect(adopt(input)).rejects.toThrow(/考据或风暴/)
  const wrongPartition = { ...input, worldGroupId: other.worldGroupId, data: { aiConsult: consultResult() }, compareAndSet: { ...input.compareAndSet, field: 'aiConsult', expectedHash: await hashAdoptFieldValueV1(undefined) } }
  await expect(adopt(wrongPartition)).rejects.toThrow(/越界/)
  const generated = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: f.worldGroupId, mode: 'consult', targetKind: 'event', targetId: f.eventId, runAI: async () => consultResult() })
  await db.historicalTimelineEvents.update(f.eventId, { description: '作者修改过的原文' })
  await expect(adoptHistoryAgentCandidateV1({ scope: f.scope, runId: generated.snapshot.run.id })).rejects.toThrow(/变化|变更/)
  expect((await db.historicalTimelineEvents.get(f.eventId))?.aiConsult).toBeUndefined()
})

it('revoked World MCP adoption rolls back the native field and later completes the same approved intent', async () => {
  const f = await seed('撤权', true)
  const runAI = vi.fn().mockResolvedValue(consultResult())
  const generated = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: f.worldGroupId, mode: 'consult',
    targetKind: 'event', targetId: f.eventId, runAI })
  const grant = await prepareMcpGrant('workspace-author', f.projectId)
  const controller = new AbortController()
  const auth = { ...grant, signal: controller.signal, expiresAt: Date.now() + 60_000 }
  const owner = await readAuthorizedWorkspace(auth)
  const operation = 'op_' + crypto.randomUUID()
  const input = { requestKey: 'revoke-during-world-history', runId: generated.snapshot.run.id,
    expectedLastSequence: generated.snapshot.projection.lastSequence,
    change: { kind: 'adopt' as const, candidateHash: generated.candidate.candidateHash } }
  const revokeOnWrite = (fields: object) => { if (Object.prototype.hasOwnProperty.call(fields, 'aiConsult')) controller.abort() }
  db.historicalTimelineEvents.hook('updating', revokeOnWrite)
  try {
    await expect(executeMcpHistoryAnalysisControl(owner, auth, input, operation)).rejects.toBeDefined()
  } finally { db.historicalTimelineEvents.hook('updating').unsubscribe(revokeOnWrite) }
  expect(controller.signal.aborted).toBe(true)
  expect((await db.historicalTimelineEvents.get(f.eventId))?.aiConsult).toBeUndefined()
  expect((await recoverMcpHistoryAnalysis(owner, input.runId, operation)).state).toBe('needs_verification')
  const run = await readHistoryAgentRunV1(f.scope, input.runId)
  expect(run.intent?.candidate.candidateHash).toBe(generated.candidate.candidateHash)
  const renewedAuth = { ...auth, signal: new AbortController().signal }
  const retry = 'op_' + crypto.randomUUID()
  const completed = await executeMcpHistoryAnalysisControl(owner, renewedAuth, {
    ...input, requestKey: 'approve-frozen-world-history', expectedLastSequence: run.snapshot.projection.lastSequence,
  }, retry)
  expect(completed).toMatchObject({ state: 'committed', result: { field: 'aiConsult', runState: 'completed' } })
  expect((await db.historicalTimelineEvents.get(f.eventId))?.aiConsult).toBe(consultResult())
  expect(await recoverMcpHistoryAnalysis(owner, input.runId, retry)).toEqual(completed)
  expect(runAI).toHaveBeenCalledTimes(1)
})
