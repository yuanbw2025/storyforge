import { test, expect } from '@playwright/test'

test('World history consult and storm keep real World runs through reload and author confirmation', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const consult = '## 前提识别\n- World考据候选：盐票为作者明确的架空设定。\n\n## 可能存在的问题\n- 兑付执行成本需要说明，信心：高。\n\n## 修改方案 / 折中方案\n- 增设分级验票与行会连带责任。\n\n## 时代质感补充\n- 可描写封签、簿册和码头抽验；真实类比出处待考。'
  const storm = '## 场景画面\n- World风暴候选：码头验票人把盐票贴近镜灯辨认暗纹。\n\n## 人物与对白触点\n- 脚夫抱怨兑票只能在指定行栈使用。\n\n## 可写进小说的冲突灵感\n- 黑市用旧封签调包新票。\n\n## 可选的史实补强\n- 票据制度类比需要进一步查证，标记为待考。'
  let calls = 0
  await context.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'world-history-analysis061'))
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url())
    if (req.method() === 'POST' && url.pathname.endsWith('/synthetic-history-analysis/v1/chat/completions')) {
      calls++
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: calls === 1 ? consult : storm } }], usage: { prompt_tokens: 800, completion_tokens: 200, total_tokens: 1000 } }) })
    }
    return url.origin === origin && ['GET', 'HEAD'].includes(req.method()) ? route.continue() : route.abort()
  })
  await page.goto('./')
  const scope = await page.evaluate(async endpoint => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { seedCurrentWorkspace } = await load<typeof import('../helpers/current-workspace')>('/storyforge/tests/helpers/current-workspace.ts')
    const { useHistoricalStore } = await load<typeof import('../../src/stores/historical')>('/storyforge/src/stores/historical.ts')
    const { useAIConfigStore } = await load<typeof import('../../src/stores/ai-config')>('/storyforge/src/stores/ai-config.ts')
    const f = await seedCurrentWorkspace('World历史考据与风暴', { purpose: 'world-engine' })
    await useHistoricalStore.getState().addEvent({ projectId: f.scope.projectId, era: 'custom', year: null, date: '初燃元旬', title: '盐晶新律', description: '作者的完整原过程', isHistorical: false }, { projectId: f.scope.projectId, worldId: f.scope.worldId })
    useAIConfigStore.getState().setConfig({ provider: 'openai', apiKey: 'synthetic-local-only', model: 'gpt-4.1-mini', baseUrl: endpoint, maxTokens: 0, temperature: 0.35 })
    return { projectId: f.scope.projectId, worldId: f.scope.worldId }
  }, `${origin}/synthetic-history-analysis/v1`)
  const open = async () => { await page.goto(`./world/history?project=${scope.projectId}`); await page.getByText('盐晶新律', { exact: true }).click() }
  await open()
  await page.getByRole('button', { name: 'AI 历史考据', exact: true }).click()
  await expect(page.getByText('World考据候选', { exact: false })).toBeVisible()
  await page.reload()
  await page.getByText('盐晶新律', { exact: true }).click()
  await expect(page.getByText('已恢复待确认候选；没有重复调用模型。', { exact: true })).toBeVisible()
  expect(calls).toBe(1)
  await page.getByRole('button', { name: '确认写入', exact: true }).click()
  await expect(page.getByText('AI 历史考据结果', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'AI 头脑风暴', exact: true }).click()
  await expect(page.getByText('World风暴候选', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: '确认写入', exact: true }).click()
  await expect(page.getByText('AI 头脑风暴结果', { exact: true })).toBeVisible()
  const result = await page.evaluate(async scope => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { readAgentRunV1 } = await load<typeof import('../../src/lib/agent/run/event-store')>('/storyforge/src/lib/agent/run/event-store.ts')
    const runs = await db.agentRuns.where('projectId').equals(scope.projectId).toArray()
    return { event: await db.historicalTimelineEvents.where('projectId').equals(scope.projectId).first(), runs: await Promise.all(runs.map(async run => ({ worldId: run.worldId, workId: run.workId, state: (await readAgentRunV1(scope, run.id!)).projection.state }))) }
  }, scope)
  expect(result.event).toMatchObject({ aiConsult: consult, aiBrainstorm: storm, description: '作者的完整原过程' })
  expect(result.runs).toEqual([{ worldId: scope.worldId, workId: null, state: 'completed' }, { worldId: scope.worldId, workId: null, state: 'completed' }])
  expect(calls).toBe(2)
})
