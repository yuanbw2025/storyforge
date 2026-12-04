import { expect, test } from '@playwright/test'
import { installBrowserServiceCapacityFixtureV1 } from './helpers/browser-ai-config'
import { createLongform } from './helpers/product-entry'

const baseUrl = 'https://one-click-draft.invalid/v1'
const first = '午夜，港口所有的钟都停在第十三响。季禾打开值班室的门，一封信正躺在她脚边。信纸写着她的名字，可邮戳的日期却在三天以后。她伸手去掏怀表，发现秒针正在倒走。灯塔亮起约好的三道短光。她决定赶在落潮前去码头。'
const ending = '第一缕日光照到防波堤时，邮船顺着季禾留下的三道灯光驶过浓雾。船长站在最前面，手里拿着一只坏掉的表。她把信递给他，又指了指空白的落款。直到船长写下名字，镇上的时钟才重新向前走。邮船轻轻碰上木桩，终于回到了港里。'

test('炉娘读取对话，一次按钮写完整初稿，刷新后一次采纳到账', async ({ page }) => {
  const config = { provider: 'ollama', baseUrl, model: 'one-click-draft-test', temperature: 0, maxTokens: 4000, contextWindow: 100_000 }
  await page.addInitScript(config => {
    localStorage.setItem('storyforge_guide_completed', 'e2e')
    localStorage.setItem('storyforge-ai-config', JSON.stringify(config))
  }, config)
  await installBrowserServiceCapacityFixtureV1(page, config, 100_000)
  const responses = [
    '可以把三天后的来信和停摆时钟放在同一个故事里。',
    JSON.stringify([{ title: '第十三响', summary: '季禾在停摆的港口收到来信。' }, { title: '还信', summary: '让邮船在落潮前回港，交还来信。' }]),
    first,
    ending,
  ]
  const requests: string[] = []
  await page.route(baseUrl + '/chat/completions', async route => {
    const messages = route.request().postDataJSON().messages as Array<{ content: string }>
    const content = responses[requests.length]
    requests.push(messages.map(message => message.content).join('\n'))
    await route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }] } })
  })
  await createLongform(page, '停摆的港口')
  await page.getByRole('navigation', { name: '工作台创作方式' }).getByRole('button', { name: 'Agent', exact: true }).click()
  await page.getByLabel('交流方式').selectOption('free')
  const composer = page.getByRole('textbox', { name: '告诉主 Agent 你的目标' })
  await composer.fill('主角季禾是一名修钟师，在停摆的港口收到来自三天后的信。')
  await page.getByRole('button', { name: '发送讨论 / 试写' }).click()
  await expect(page.getByText(responses[0], { exact: true })).toBeVisible()
  const card = page.getByRole('region', { name: '炉娘长篇初稿' })
  await card.getByRole('button', { name: '篇幅设置' }).click()
  await card.getByLabel('章数', { exact: true }).fill('2')
  await card.getByLabel('每章目标字数').fill('250')
  await card.getByRole('button', { name: '一键写长篇' }).click()
  await expect(card.getByText('初稿已写完，等待采纳', { exact: false })).toBeVisible({ timeout: 20_000 })
  const chapters = () => page.evaluate(async () => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return (await db.chapters.toArray()).map((row: { title: string }) => row.title)
  })
  expect(requests).toHaveLength(4)
  expect(requests[1]).toContain('主角季禾是一名修钟师')
  expect(requests[3]).toContain(first)
  expect(await chapters()).toEqual([])
  await page.reload()
  await card.getByText('预览初稿', { exact: true }).click()
  await expect(card.getByText(first)).toBeVisible()
  await card.getByRole('button', { name: '采纳为新卷' }).click()
  await expect(card.getByText('已采纳为新卷', { exact: false })).toBeVisible({ timeout: 20_000 })
  expect(await chapters()).toEqual(['第十三响', '还信'])
  expect(requests).toHaveLength(4)
  await card.getByRole('button', { name: '打开正文' }).click()
  await expect(page.getByText('第十三响', { exact: true }).first()).toBeVisible()
})
