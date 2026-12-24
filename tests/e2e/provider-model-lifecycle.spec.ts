import { expect, test, type Page } from '@playwright/test'
import { registerBrowserFixtureAIConfigV1, gotoWithBrowserFixtureAIConfigV1, reloadWithBrowserFixtureAIConfigV1 } from './helpers/browser-ai-config'

const officialGemini = 'https://generativelanguage.googleapis.com/v1beta/openai'

async function seedConfig(page: Page, model: string, baseUrl = officialGemini) {
  registerBrowserFixtureAIConfigV1(page, { provider: 'gemini', model, baseUrl, apiKey: 'synthetic-session-only', temperature: 0.3, maxTokens: 1024 }, { once: true })
  await page.addInitScript(() => {
    if (localStorage.getItem('issue214-seeded')) return
    localStorage.setItem('issue214-seeded', 'true')
    localStorage.setItem('storyforge_guide_completed', 'issue214-synthetic')
  })
}

// The navigation response can precede completion of a cold settings import.
// Wait for the actual panel before checking model identity and notifications.
async function openSettings(page: Page, reload = false) {
  if (reload) await reloadWithBrowserFixtureAIConfigV1(page)
  else await gotoWithBrowserFixtureAIConfigV1(page, './home/settings')
  await page.getByRole('combobox', { name: '提供商', exact: true }).waitFor()
}

async function mockTransport(page: Page) {
  const calls = { models: 0, generation: 0 }
  await page.route(/\/models(?:\?.*)?$/, async route => {
    calls.models += 1
    await route.fulfill({ json: { data: [{ id: 'models/gemini-3.6-flash' }, { id: 'models/gemini-2.0-flash' }] } })
  })
  await page.route(/\/(?:chat\/completions|responses|messages|embeddings)(?:\?.*)?$/, async route => {
    calls.generation += 1
    await route.fulfill({ status: 500, json: { error: { message: 'unexpected synthetic generation' } } })
  })
  return calls
}

for (const [baseUrl, official] of [
  ['https://dashscope.aliyuncs.com/compatible-mode/v1', true],
  ['https://private.invalid/v1', false],
  ['/qwen-proxy/compatible-mode/v1', false],
] as const) {
  test(`Qwen 下线计划仅对官方目标提示，保存型号与刷新不触发请求：${baseUrl}`, async ({ page }) => {
    registerBrowserFixtureAIConfigV1(page, { provider: 'qwen', model: 'qwen-max', baseUrl,
      apiKey: 'synthetic-session-only', temperature: .3, maxTokens: 1024 }, { once: true })
    await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'issue977'))
    const calls = await mockTransport(page)
    await openSettings(page)
    const manual = page.getByRole('textbox', { name: '手动输入模型名', exact: true })
    const notice = page.getByRole('alert').filter({ hasText: '2027-03-01' })
    const verify = async () => {
      await expect(manual).toHaveValue('qwen-max')
      await expect(manual).toBeEnabled()
      if (official) {
        await expect(notice).toBeVisible()
        await expect(notice).toContainText('2026-12-30')
        await expect(notice).not.toContainText('已于')
        await expect(notice.getByRole('link', { name: '官方说明' }))
          .toHaveAttribute('href', 'https://help.aliyun.com/zh/model-studio/model-depreciation')
      } else await expect(notice).toHaveCount(0)
    }
    await verify()
    await openSettings(page, true)
    await verify()
    expect(calls).toEqual({ models: 0, generation: 0 })
  })
}

test('手动型号在模型列表刷新和页面刷新后保留，只有显式选择才切换', async ({ page }) => {
  await seedConfig(page, 'gemini-3.5-flash')
  const calls = await mockTransport(page)
  await openSettings(page)
  const manual = page.getByPlaceholder('或手动输入模型名（列表中没有的型号）')
  await manual.fill('gemini-author-fixture-next')
  await page.locator('button[title="从当前服务刷新模型列表"]').click()
  const models = page.getByRole('combobox', { name: '服务返回的模型列表' })
  await expect(models).toBeVisible()
  await expect(models.locator('option[value="gemini-3.6-flash"]')).toBeEnabled()
  await expect(models.locator('option[value="gemini-2.0-flash"]')).toBeDisabled()
  await expect(manual).toHaveValue('gemini-author-fixture-next')
  await openSettings(page, true)
  await expect(manual).toHaveValue('gemini-author-fixture-next')
  await page.getByRole('combobox', { name: '模型', exact: true }).selectOption('gemini-3.6-flash')
  await openSettings(page, true)
  await expect(manual).toHaveValue('gemini-3.6-flash')
  expect(calls.models).toBe(1)
  expect(calls.generation).toBe(0)
})

for (const [baseUrl, retired] of [[officialGemini, true], ['https://example.invalid/private-gateway/v1', false]] as const) {
  test(`历史型号保持原值，官方退役提示按实际目标显示：${retired ? '官方' : '私有'}`, async ({ page }) => {
    await seedConfig(page, 'gemini-2.0-flash', baseUrl)
    const calls = await mockTransport(page)
    await openSettings(page)
    await expect(page.getByRole('combobox', { name: '模型', exact: true })).toHaveValue('gemini-2.0-flash')
    const notice = page.getByRole('alert').filter({ hasText: '2026-06-01' })
    if (retired) await expect(notice).toBeVisible()
    else await expect(notice).toHaveCount(0)
    const option = page.getByRole('option', { name: /gemini-2\.0-flash/ })
    if (retired) await expect(option).toBeDisabled()
    else await expect(option).toBeEnabled()
    await openSettings(page, true)
    await expect(page.getByPlaceholder('或手动输入模型名（列表中没有的型号）')).toHaveValue('gemini-2.0-flash')
    expect(calls.generation).toBe(0)
    expect(calls.models).toBe(0)
  })
}

test('新建 Claude 使用可用预设，新采样限制保留作者参数值', async ({ page }) => {
  await seedConfig(page, 'gemini-3.5-flash')
  const calls = await mockTransport(page)
  await openSettings(page)
  await page.locator('label:has-text("提供商") + select').selectOption('claude')
  const manual = page.getByPlaceholder('手动输入模型名', { exact: true })
  await expect(manual).toHaveValue('claude-sonnet-4-6')
  const temperature = page.getByRole('slider', { name: '温度', exact: true })
  const before = await temperature.inputValue()
  await manual.fill('claude-sonnet-5-5')
  await expect(temperature).toBeDisabled()
  await expect(temperature).toHaveValue(before)
  await openSettings(page, true)
  await expect(manual).toHaveValue('claude-sonnet-5-5')
  await expect(temperature).toHaveValue(before)
  expect(calls.generation).toBe(0)
})


test('新建Kimi使用当前同源默认，官方K3仅按固定采样请求', async ({ page }) => {
  await seedConfig(page, 'gemini-3.5-flash')
  const calls = await mockTransport(page)
  await openSettings(page)
  await page.locator('label:has-text("提供商") + select').selectOption('kimi')
  const manual = page.getByPlaceholder('手动输入模型名', { exact: true })
  await expect(manual).toHaveValue('kimi-k3')
  await expect(page.getByRole('slider', { name: '温度', exact: true })).toBeDisabled()
  await openSettings(page, true)
  await expect(manual).toHaveValue('kimi-k3')
  expect(calls.generation).toBe(0)
})

for (const [baseUrl, official] of [['https://api.moonshot.cn/v1', true], ['https://private.invalid/v1', false]] as const) {
  test(`旧Kimi保持作者配置、仅准确官方目标显示退役：${official}`, async ({ page }) => {
    registerBrowserFixtureAIConfigV1(page, { provider: 'kimi', model: 'moonshot-v1-8k', baseUrl,
      apiKey: 'synthetic-session-only', temperature: .3, maxTokens: 0 }, { once: true })
    await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'isolated-issue880'))
    const calls = await mockTransport(page)
    await openSettings(page)
    const manual = page.getByPlaceholder('手动输入模型名', { exact: true })
    await expect(manual).toHaveValue('moonshot-v1-8k')
    const notice = page.getByRole('alert').filter({ hasText: '2026-08' })
    if (official) await expect(notice).toBeVisible()
    else await expect(notice).toHaveCount(0)
    await openSettings(page, true)
    await expect(manual).toHaveValue('moonshot-v1-8k')
    expect(calls.models).toBe(0)
    expect(calls.generation).toBe(0)
  })
}

for (const [baseUrl, official] of [['https://api.anthropic.com/v1', true], ['https://private.invalid/v1', false]] as const) {
  test(`Claude4.5退役提示只适用准确官方目标且重载保留型号：${official}`, async ({ page }) => {
    registerBrowserFixtureAIConfigV1(page, { provider: 'claude', model: 'claude-sonnet-4-5', baseUrl,
      apiKey: 'synthetic-session-only', temperature: .3, maxTokens: 0 }, { once: true })
    await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'isolated-issue886'))
    const calls = await mockTransport(page)
    await openSettings(page)
    const manual = page.getByPlaceholder('手动输入模型名', { exact: true })
    await expect(manual).toHaveValue('claude-sonnet-4-5')
    const notice = page.getByRole('alert').filter({ hasText: '2026-11-30' })
    if (official) await expect(notice).toBeVisible()
    else await expect(notice).toHaveCount(0)
    await openSettings(page, true)
    await expect(manual).toHaveValue('claude-sonnet-4-5')
    expect(calls.models).toBe(0)
    expect(calls.generation).toBe(0)
  })
}

test('OpenAI model notice follows the language and saved target without network calls', async ({ page }) => {
  registerBrowserFixtureAIConfigV1(page, { provider: 'openai', model: 'gpt-4o', baseUrl: 'https://api.openai.com/v1',
    apiKey: 'synthetic-session-only', temperature: .3, maxTokens: 1024 }, { once: true })
  await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'issue216'))
  const calls = await mockTransport(page)
  await openSettings(page)
  const notice = page.getByRole('alert').filter({ hasText: '2027-01-14' })
  const input = page.locator('input[title="gpt-4o"]')
  await expect(input).toHaveValue('gpt-4o')
  await expect(notice).toBeVisible()
  await openSettings(page, true)
  const languages = [
    ['en', 'scheduled'], ['fr', 'prévoit'], ['de', 'plant'], ['it', 'prevede'], ['es', 'prevé'], ['zh-CN', '计划'],
  ] as const
  for (const [locale, phrase] of languages) {
    await page.locator('select:visible').filter({ has: page.locator('option[data-i18n-locale-name="en"]') }).first().selectOption(locale)
    await expect(notice).toContainText(phrase)
    await expect(notice.getByRole('link')).toHaveAttribute('href', 'https://developers.openai.com/api/docs/deprecations')
    await expect(notice).not.toContainText('2026-12-30')
    await expect(input).toHaveValue('gpt-4o')
    await expect(input).toBeEnabled()
  }
  await input.fill('gpt-4o-author')
  await expect(notice).toHaveCount(0)
  await openSettings(page, true)
  await expect(page.locator('input[title="gpt-4o-author"]')).toHaveValue('gpt-4o-author')
  await expect(notice).toHaveCount(0)
  expect(calls).toEqual({ models: 0, generation: 0 })
})

test('新建连接使用当前文本目录，旧目录外型号可编辑且刷新不覆盖', async ({ page }) => {
  await seedConfig(page, 'gemini-3.5-flash')
  const calls = await mockTransport(page)
  await openSettings(page)
  const provider = page.locator('label:has-text("提供商") + select')
  const manual = page.getByRole('textbox', { name: '手动输入模型名', exact: true })
  const picker = page.getByRole('combobox', { name: '模型', exact: true })
  for (const [id, model] of [
    ['openai', 'gpt-6-luna'], ['qwen', 'qwen4-max'], ['minimax', 'MiniMax-M3.1-Flash'],
    ['nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b'], ['modelscope', 'Qwen/Qwen3.5-35B-A3B'],
    ['agnes', 'agnes-3.0-flash'],
  ]) {
    await provider.selectOption(id)
    await expect(manual).toHaveValue(model)
  }
  await expect(picker.locator('option[value="agnes-3.0-flash"]')).toHaveCount(1)
  await expect(picker.locator('option[value="agnes-2.5-flash"]')).toHaveCount(1)
  await manual.fill('agnes-3.0-pro')
  await expect(picker).toHaveValue('agnes-3.0-pro')
  await openSettings(page, true)
  await expect(manual).toHaveValue('agnes-3.0-pro')
  await expect(picker).toHaveValue('agnes-3.0-pro')
  expect(calls).toEqual({ models: 0, generation: 0 })
})

test('切换型号后不沿用上个型号的连接测试结果，也不自动重发', async ({ page }) => {
  await seedConfig(page, 'gemini-3.6-flash', 'https://probe.invalid/v1')
  const probes: string[] = []
  await page.route('https://probe.invalid/v1/chat/completions', async route => {
    probes.push(route.request().postDataJSON().model)
    if (probes.length === 1) {
      await route.fulfill({ json: { choices: [{ message: { content: 'ok' } }] } })
    } else {
      await route.fulfill({ status: 403, json: { error: { message: 'probe-denied' } } })
    }
  })
  await openSettings(page)
  const probe = page.getByRole('button', { name: '测试最小连接', exact: true })
  const model = page.getByRole('textbox', { name: '手动输入模型名', exact: true })
  const success = page.getByText('最小连接成功', { exact: false })
  await probe.click()
  await expect(success).toBeVisible()
  await model.fill('other-model')
  await expect(success).toHaveCount(0)
  await probe.click()
  await expect(page.getByText('probe-denied', { exact: false })).toBeVisible()
  await model.fill('gemini-3.6-flash')
  await expect(page.getByText('probe-denied', { exact: false })).toHaveCount(0)
  await expect(success).toHaveCount(0)
  expect(probes).toEqual(['gemini-3.6-flash', 'other-model'])
})

test('OpenCode Go session rejection keeps the server detail across language changes without resending', async ({ page }) => {
  const baseUrl = 'https://opencode.ai/zen/go/v1'
  registerBrowserFixtureAIConfigV1(page, { provider: 'opencode', model: 'glm-5.3', baseUrl,
    apiKey: 'synthetic-session-only', temperature: .3, maxTokens: 1024 }, { once: true })
  await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'issue1209'))
  const error = 'Request is missing x-opencode-session and cannot be routed efficiently.'
  const posts: string[] = []
  await page.route('**/chat/completions', async route => {
    expect(await route.request().headerValue('x-opencode-session')).toMatch(/^ses_[0-9a-f]{32}$/)
    posts.push(route.request().url())
    await route.fulfill({ status: 403, json: { error: { message: error } } })
  })
  await openSettings(page)
  const language = page.locator('select:visible').filter({ has: page.locator('option[data-i18n-locale-name="en"]') }).first()
  await language.selectOption('en')
  await page.getByRole('button', { name: 'Run a minimal connection test', exact: true }).click()
  const feedback = page.locator('p').filter({ hasText: error })
  for (const [locale, phrase] of [
    ['en', 'session ID'], ['fr', 'identifiant de session'], ['de', 'Sitzungs-ID'],
    ['it', 'ID di sessione'], ['es', 'ID de sesión'], ['zh-CN', '会话标识'],
  ] as const) {
    await language.selectOption(locale)
    await expect(feedback).toContainText(phrase)
    await expect(feedback).not.toContainText('API Key 权限不足')
  }
  expect(posts).toEqual([baseUrl + '/chat/completions'])
})
