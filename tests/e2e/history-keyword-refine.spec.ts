import { test, expect } from '@playwright/test'

test('061 formal keyword field candidates restore author edits and update only selected fields on the same row', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  let calls = 0
  await context.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'history061-keyword-refine'))
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url())
    if (req.method() === 'POST' && url.pathname.endsWith('/synthetic-keyword-refine/v1/chat/completions')) {
      calls++
      const sent = JSON.parse(req.postData()!).messages.map((row: { content: string }) => row.content).join('\n')
      expect(sent).toContain('原完整条目'); expect(sent).toContain('作者原方向')
      const match = /本次原关键词与固定字段范围：(\{[^\n]*\})/.exec(sent)
      expect(match).not.toBeNull(); expect(JSON.parse(match![1]).request.fields).toEqual(['description', 'location'])
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ version: 1, values: { description: '待确认完善条目', location: '待确认候选地点' } }) } }], usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 } }) })
    }
    return url.origin === origin && ['GET', 'HEAD'].includes(req.method()) ? route.continue() : route.abort()
  })
  await page.goto('./')
  const f = await page.evaluate(async endpoint => {
    const load = new Function('path', 'return import(path)')
    const { seedCurrentWorkspace } = await load('/storyforge/tests/helpers/current-workspace.ts')
    const { scope } = await seedCurrentWorkspace('061 完善正式关键词')
    const { useHistoricalStore } = await load('/storyforge/src/stores/historical.ts'), { useAIConfigStore } = await load('/storyforge/src/stores/ai-config.ts'), { db } = await load('/storyforge/src/lib/db/schema.ts')
    const id = await useHistoricalStore.getState().addKeyword({ projectId: scope.projectId, keyword: '盐路飞钱', category: 'institution', era: 'custom', description: '原完整条目', conceptNote: '作者原方向', location: '原地点', relatedChapterIds: [] }, { projectId: scope.projectId, worldId: scope.worldId })
    useAIConfigStore.getState().setConfig({ provider: 'openai', apiKey: 'synthetic-local-only', model: 'gpt-4.1-mini', baseUrl: endpoint, maxTokens: 0, temperature: 0.35 })
    return { scope, id, before: await db.historicalKeywords.get(id) }
  }, `${origin}/synthetic-keyword-refine/v1`)
  const read = () => page.evaluate(async id => { const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))(); return db.historicalKeywords.get(id) }, f.id)
  await page.goto(`./workspace/${f.scope.projectId}?module=history`)
  await page.getByRole('button', { name: '历史细节风暴', exact: true }).click()
  await page.getByRole('button', { name: /盐路飞钱/ }).click()
  await page.getByRole('button', { name: 'AI 完善关键词：盐路飞钱', exact: true }).click()
  let dialog = page.getByRole('dialog', { name: '完善历史关键词', exact: true })
  await dialog.getByRole('checkbox', { name: '完善字段：地点', exact: true }).check()
  await dialog.getByRole('button', { name: '生成字段候选', exact: true }).click()
  await expect(dialog.getByRole('textbox', { name: '关键词候选：条目内容', exact: true })).toHaveValue('待确认完善条目')
  await dialog.getByRole('textbox', { name: '关键词候选：条目内容', exact: true }).fill('作者修改后的条目\n尾空格  ')
  await dialog.getByRole('checkbox', { name: '采用关键词字段：条目内容', exact: true }).check()
  await dialog.getByRole('button', { name: '关闭关键词完善候选', exact: true }).click()
  await expect(dialog).not.toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: '继续编辑：完善已有历史关键词', exact: true }).click()
  dialog = page.getByRole('dialog', { name: '完善历史关键词', exact: true })
  await expect(dialog.getByRole('textbox', { name: '关键词候选：条目内容', exact: true })).toHaveValue('作者修改后的条目\n尾空格  ')
  await expect(dialog.getByRole('checkbox', { name: '采用关键词字段：条目内容', exact: true })).toBeChecked()
  await expect(dialog.getByRole('checkbox', { name: '采用关键词字段：地点', exact: true })).not.toBeChecked()
  expect(await read()).toEqual(f.before); expect(calls).toBe(1)
  await dialog.getByRole('button', { name: '采用所选关键词字段', exact: true }).click()
  await expect(dialog).not.toBeVisible(); await page.reload()
  const after = await read()
  expect({ ...after, updatedAt: f.before.updatedAt }).toEqual({ ...f.before, description: '作者修改后的条目\n尾空格  ' })
  expect(calls).toBe(1)
})
