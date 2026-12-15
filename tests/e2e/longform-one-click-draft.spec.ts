import { expect, test } from '@playwright/test'
import { bookChapterOutline, bookFoundation, bookMemory, bookVolumeOutline, BOOK_IDEA, finale, prologue } from '../helpers/longform-book-fixture'
import { installBrowserServiceCapacityFixtureV1 } from './helpers/browser-ai-config'
import { createLongform } from './helpers/product-entry'

test.use({ locale: 'zh-CN' })


const baseUrl = 'https://one-click-draft.invalid/v1'

for (const short of [false, true]) test(short ? '炉娘保留完整偏短章节，刷新后按实际字数采纳，无额外补写' : '炉娘接受一句话，连续生成全书，刷新后一次采纳设定、大纲和正文', async ({ page }) => {
  const config = { provider: 'ollama' as const, baseUrl, model: 'one-click-draft-test', temperature: 0, maxTokens: 12000, contextWindow: 100_000 }
  await page.addInitScript(config => {
    localStorage.setItem('storyforge_guide_completed', 'e2e')
    localStorage.setItem('storyforge-ai-config', JSON.stringify(config))
  }, config)
  await installBrowserServiceCapacityFixtureV1(page, config, 100_000)
  const responses = [bookFoundation, bookVolumeOutline(1), bookChapterOutline([1, 2]), prologue, bookMemory(prologue, 1), finale, bookMemory(finale, 2)]
  const requests: string[] = []
  const formats: (string | undefined)[] = []
  await page.route(baseUrl + '/chat/completions', async route => {
    const body = route.request().postDataJSON()
    const messages = body.messages as Array<{ content: string }>
    const content = responses[requests.length]
    formats.push(body.response_format?.type)
    requests.push(messages.map(message => message.content).join('\n'))
    await route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }] } })
  })
  await createLongform(page, '停摆的港口')
  await page.getByRole('navigation', { name: '工作台创作方式' }).getByRole('button', { name: 'Agent', exact: true }).click()
  const composer = page.getByRole('textbox', { name: '告诉主 Agent 你的目标' })
  await composer.fill(BOOK_IDEA)
  const card = page.getByRole('region', { name: '炉娘长篇初稿' })
  await expect(card.getByText('1,000,000 字 · 21 卷 · 334 章', { exact: false })).toBeVisible()
  await card.getByRole('button', { name: '篇幅设置' }).click()
  await card.getByLabel('全书目标字数').fill(short ? '400' : '100')
  await card.getByLabel('每章目标字数').fill(short ? '200' : '50')
  await expect(card.getByRole('checkbox', { name: /自动补写偏短章节/ })).not.toBeChecked()
  await card.getByRole('button', { name: '一键写长篇' }).click()
  await expect(card.getByText('初稿已写完，等待采纳', { exact: false })).toBeVisible({ timeout: 25_000 })
  const saved = () => page.evaluate(async () => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return {
      titles: (await db.chapters.orderBy('order').toArray()).map((row: { title: string }) => row.title),
      scenes: await db.detailedOutlines.count(),
      characters: await db.characters.count(),
    }
  })
  expect(requests).toHaveLength(7)
  expect(formats).toEqual(['json_object', undefined, undefined, undefined, 'json_object', undefined, 'json_object'])
  expect(requests[0]).toContain(BOOK_IDEA)
  expect(requests[5]).toContain('第 1 章实际交接')
  expect(await saved()).toEqual({ titles: [], scenes: 0, characters: 0 })
  await page.reload()
  await card.getByText('查看全书设定与大纲', { exact: true }).click()
  await expect(card.getByText('世界观与历史', { exact: true })).toBeVisible()
  await card.getByText('预览初稿', { exact: true }).click()
  await expect(card.getByText(prologue)).toBeVisible()
  if (short) await expect(card.getByText(/2 章未达到各章目标。全书比目标少/)).toBeVisible()
  await card.getByRole('button', { name: '采纳全书' }).click()
  await expect(card.getByText('全书已采纳', { exact: false })).toBeVisible({ timeout: 25_000 })
  expect(await saved()).toEqual({ titles: ['未来的信', '港口的预兆 2'], scenes: 2, characters: 2 })
  expect(requests).toHaveLength(7)
  await card.getByRole('button', { name: '打开正文' }).click()
  await expect(page.getByText('未来的信', { exact: true }).first()).toBeVisible()
})
