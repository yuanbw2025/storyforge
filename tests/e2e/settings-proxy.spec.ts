import { mockClientAccount } from './fixtures/client-account'
import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => { await mockClientAccount(page) })

const production = process.env.PLAYWRIGHT_PRODUCTION_PREVIEW === '1'

test('settings select environment-appropriate proxies and preserve explicit endpoints after refresh', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sf_lang', 'zh-CN')
    localStorage.setItem('storyforge_guide_completed', 'e2e')
  })
  await page.goto('./home/settings')
  await page.getByRole('combobox', { name: '提供商', exact: true }).selectOption('deepseek')
  const chatBase = page.getByRole('textbox', { name: '基础 URL', exact: true })
  await chatBase.fill('https://api.deepseek.com/v1')
  const proxy = page.getByRole('button', { name: '🔄 切换到本地代理', exact: true })
  if (production) {
    await expect(proxy).toHaveCount(0)
    await expect(page.getByText('线上部署不自带本地代理。', { exact: false })).toBeVisible()
  } else {
    await proxy.click()
    await expect(chatBase).toHaveValue('/deepseek-proxy/v1')
  }
  // An explicitly configured reverse proxy is never overwritten merely by opening settings.
  await chatBase.fill('/deepseek-proxy/v1')
  await page.reload()
  await expect(chatBase).toHaveValue('/deepseek-proxy/v1')
  await page.getByRole('button', { name: '🔗 恢复直连', exact: true }).click()
  await expect(chatBase).toHaveValue('https://api.deepseek.com/v1')

  const embedding = page.locator('details').filter({ has: page.locator('summary').filter({ hasText: '独立语义检索服务' }) })
  await embedding.locator('summary').click()
  await embedding.getByRole('checkbox').check()
  await embedding.getByRole('button', { name: /硅基流动 · bge-m3/ }).click()
  const embeddingBase = embedding.getByRole('textbox', { name: '语义检索服务 Base URL', exact: true })
  const expected = production ? 'https://api.siliconflow.cn/v1' : '/siliconflow-proxy/v1'
  await expect(embeddingBase).toHaveValue(expected)
  await page.reload()
  await embedding.locator('summary').click()
  await expect(embeddingBase).toHaveValue(expected)
  if (production) await expect(page.getByRole('button', { name: /切换到本地代理/ })).toHaveCount(0)
  await embeddingBase.fill('/glm-proxy/api/paas/v4')
  await page.reload()
  await embedding.locator('summary').click()
  await expect(embeddingBase).toHaveValue('/glm-proxy/api/paas/v4')
  await embedding.getByRole('button', { name: /切换到直连/ }).click()
  await expect(embeddingBase).toHaveValue('https://open.bigmodel.cn/api/paas/v4')
})

test('SiliconFlow embedding rotation notice follows the actual endpoint across reloads', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sf_lang', 'en')
    localStorage.setItem('storyforge_guide_completed', 'e2e')
  })
  const requests: string[] = []
  await page.route('**/embeddings', route => {
    requests.push(route.request().method())
    return route.abort()
  })
  await page.goto('./home/settings')
  const summary = page.locator('summary').filter({ hasText: 'Standalone semantic retrieval service' })
  await summary.click()
  const card = page.locator('details').filter({ has: summary })
  await card.getByRole('checkbox').check()
  const note = card.getByRole('note')
  await expect(note).toHaveCount(0)
  await card.getByRole('button', { name: /SiliconFlow · bge-m3/ }).click()
  await expect(note).toContainText('2027-01-01')
  if (!production) await card.getByRole('button', { name: /Switch to a direct connection/ }).click()
  await page.reload()
  await summary.click()
  const address = card.getByLabel('Semantic search service base URL')
  await expect(address).toHaveValue('https://api.siliconflow.cn/v1')
  await expect(card.getByLabel('Semantic search service API key')).toHaveAccessibleDescription(/2026-12-09 20:00/)
  await address.fill('https://example.invalid/v1')
  await expect(note).toHaveCount(0)
  expect(requests).toEqual([])
})

test('GLM chat proxy remains explicit across reloads without sending a model request', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sf_lang', 'zh-CN')
    localStorage.setItem('storyforge_guide_completed', 'e2e')
  })
  const calls: string[] = []
  await page.route('**/chat/completions*', route => {
    calls.push(route.request().method())
    return route.abort()
  })
  await page.goto('./home/settings')
  await page.getByRole('combobox', { name: '提供商', exact: true }).selectOption('glm')
  const base = page.getByRole('textbox', { name: '基础 URL', exact: true })
  const direct = 'https://open.bigmodel.cn/api/paas/v4'
  await expect(base).toHaveValue(direct)
  const toggle = page.getByRole('button', { name: '🔄 切换到本地代理', exact: true })
  if (production) {
    await expect(toggle).toHaveCount(0)
    await expect(page.getByText('线上部署不自带本地代理。', { exact: false })).toBeVisible()
  } else {
    await toggle.click()
    await expect(base).toHaveValue('/glm-proxy/api/paas/v4')
    await page.reload()
    await base.waitFor()
    await expect(base).toHaveValue('/glm-proxy/api/paas/v4')
    await page.getByRole('button', { name: '🔗 恢复直连', exact: true }).click()
    await expect(base).toHaveValue(direct)
  }
  expect(calls).toEqual([])
})

test('selecting Go uses the available loopback proxy and preserves a later direct selection', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('sf_lang', 'zh-CN')
    localStorage.setItem('storyforge_guide_completed', 'e2e')
  })
  await page.goto('./home/settings')
  await page.getByRole('combobox', { name: '提供商', exact: true }).selectOption('opencode')
  const base = page.getByRole('textbox', { name: '基础 URL', exact: true })
  const direct = 'https://opencode.ai/zen/go/v1'
  await expect(base).toHaveValue(production ? direct : '/opencode-proxy/v1')
  if (!production) await page.getByRole('button', { name: '🔗 恢复直连', exact: true }).click()
  await page.reload()
  await expect(base).toHaveValue(direct)
})
