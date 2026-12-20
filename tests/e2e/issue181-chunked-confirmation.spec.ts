import { expect, test } from '@playwright/test'
import { registerBrowserFixtureAIConfigV1, gotoWithBrowserFixtureAIConfigV1 } from './helpers/browser-ai-config'

test('the author can recover from a catalog change during fine-grained outline confirmation', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => { errors.push(error.message) })
  registerBrowserFixtureAIConfigV1(page, { provider: 'ollama', baseUrl: 'https://longform-chunked.invalid/v1', model: 'chunked-e2e', temperature: 0.2, maxTokens: 4000, apiKey: '' }, { serviceContextWindow: 64000 })
  await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'e2e'))
  let calls = 0
  await page.route('https://longform-chunked.invalid/v1/chat/completions', async route => {
    calls++
    const content = JSON.stringify({ title: '旧信的方向', coreConflict: '主角寻找旧信来源，邮差阻止他查验。', characterChange: '从迟疑到决意', keyEvents: ['收到旧信', '查验邮戳'], mainNarrativeTrack: '寻找亲人', tension: 6 })
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 120, total_tokens: 220 } }) })
  })
  await gotoWithBrowserFixtureAIConfigV1(page, './long')
  await page.getByRole('button', { name: '新建长篇', exact: true }).click()
  await page.getByRole('textbox', { name: '新长篇名称' }).fill('精细章纲浏览器验收')
  await page.getByRole('button', { name: '创建并进入工作台' }).click()
  await page.getByRole('navigation', { name: '长篇工作台二级导航' }).getByRole('button', { name: '大纲与章纲', exact: true }).click()
  await page.getByRole('button', { name: '添加卷', exact: true }).click()
  await page.getByRole('button', { name: '生成本卷所有章节', exact: true }).click()
  await page.getByRole('button', { name: /^精细生成/ }).click()
  await page.getByRole('spinbutton', { name: '本卷章节数', exact: true }).fill('20')
  await page.locator('input[type="range"][min="3"]').fill('3')
  const confirm = page.getByRole('button', { name: '确认生成', exact: true })
  const retry = page.getByRole('button', { name: '重新读取', exact: true })
  await expect(confirm).toBeEnabled()
  await page.evaluate(async () => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    const { invalidateContextGatewayCacheV1 } = await (new Function('return import("/storyforge/src/lib/context-gateway/provider-cache.ts")'))()
    invalidateContextGatewayCacheV1('isolated-confirmation-read')
    // Overlap a real edit with the real catalog read, before creating any generation session.
    const { UNCACHED_CANON_RESOURCE_PROVIDER_V1: provider } = await (new Function('return import("/storyforge/src/lib/context-gateway/canon-provider.ts")'))()
    const table = db.outlineNodes
    const list = provider.listMetadata
    const read = table.get.bind(table)
    provider.listMetadata = async (request: unknown) => {
      table.get = async (key: number) => {
        const row = await read(key)
        if (row && row.type === 'volume') {
          provider.listMetadata = list
          table.get = read
          await table.update(key, { summary: '作者新改的第一卷摘要' })
        }
        return row
      }
      try { return await list(request) } finally { table.get = read }
    }
  })
  await confirm.click()
  await expect.poll(async () => errors.length > 0 || await retry.isVisible() || calls > 0).toBe(true)
  expect(errors).toEqual([])
  await expect(page.getByText(/canon-resource:catalog-mutated/).first()).toBeVisible()
  await expect(retry).toBeEnabled()
  await expect(confirm).toBeDisabled()
  expect(await page.evaluate(async () => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return { summaries: (await db.outlineNodes.toArray()).map((v: { summary: string }) => v.summary), runs: await db.agentRuns.count(),
      sessions: (await db.agentConversations.toArray()).filter((c: { purpose: string }) => c.purpose.startsWith('outline-chunked:')).length }
  })).toEqual({ summaries: ['作者新改的第一卷摘要'], runs: 0, sessions: 0 })
  expect(calls).toBe(0)
  await retry.click()
  await expect(confirm).toBeEnabled()
  await expect(page.locator('input[type="range"][min="3"]')).toHaveValue('3')
  expect(calls).toBe(0)
  await confirm.click()
  await expect(page.getByRole('button', { name: '选定此方案', exact: true })).toBeVisible()
  expect(calls).toBe(1)
  expect(errors).toEqual([])
})
