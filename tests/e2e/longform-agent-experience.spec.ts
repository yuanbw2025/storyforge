import { installBrowserServiceCapacityFixtureV1 } from './helpers/browser-ai-config'
import { expect, test, type Page } from '@playwright/test'
import { createLongform } from './helpers/product-entry'

const endpoint = 'https://agent-experience.invalid/v1/chat/completions'

for (const scenario of ['hot-detail', 'restored-character'] as const) {
  test(`author can adopt a ${scenario} master candidate without a second generation`, async ({ page }) => {
    const detail = scenario === 'hot-detail'
    await setup(page, detail ? '场景细纲即时采纳' : '刷新后采纳角色')
    if (detail) {
      await page.getByRole('navigation', { name: '长篇工作台二级导航' })
        .getByRole('button', { name: '大纲与章纲', exact: true }).click()
      await page.getByRole('button', { name: '添加卷', exact: true }).click()
      await page.getByRole('button', { name: '添加章节', exact: true }).click()
    }
    const request = detail ? '生成第一章的场景细纲' : '创建一个新的主要角色'
    const candidate = detail ? {
      openingHook: '来信上的印章仍然温热。', endingCliffhanger: '失踪的亲人正在敲门。',
      sceneLocation: '旧港邮局', emotionArc: 'rising', appearingCharacterIds: [], foreshadowIds: [], prohibitions: [],
      scenes: [{ title: '查验来信', summary: '主角翻开登记簿，查验一封本不该存在的家书。',
        location: '邮局柜台', conflict: '邮差急于关门，主角仍然需要证据。', pace: 'fast', characterIds: [], estimatedWords: 1200 }],
    } : {
      name: '旧港修表师', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral',
      relationships: '帮助港口居民保存来信。', shortDescription: '用怀表记录邮轮抵港时间的修表师。',
    }
    let generations = 0
    await page.route(endpoint, async route => {
      const messages = route.request().postDataJSON().messages as Array<{ content: string }>
      const planning = messages.some(message => message.content.includes('你只把用户目标拆成幕后领域任务'))
      if (!planning) generations++
      const content = planning
        ? { summary: request, tasks: [{ id: 'create', agentId: detail ? 'outline' : 'character', instruction: request, dependsOn: [] }] }
        : candidate
      await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content: JSON.stringify(content) }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 31, completion_tokens: 17, total_tokens: 48 } } })
    })
    await agent(page)
    await page.getByRole('textbox', { name: '告诉主 Agent 你的目标' }).fill(request)
    await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
    await page.getByRole('button', { name: '确认计划并开始', exact: true }).click()
    const approve = page.getByRole('button', { name: '采纳', exact: true })
    await expect(approve).toBeEnabled()
    if (!detail) await page.reload()
    await approve.click()
    await expect.poll(() => page.evaluate(async detail => {
      const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
      const rows = detail ? await db.detailedOutlines.toArray() : await db.characters.toArray()
      const receipts = await db.agentRunEvents.filter((event: { type: string }) => event.type === 'adoption.committed').count()
      return { rows: rows.map((row: { scenes?: Array<{ title: string }>; name?: string }) => detail ? row.scenes?.[0]?.title : row.name), receipts }
    }, detail)).toEqual({ rows: [detail ? '查验来信' : '旧港修表师'], receipts: 1 })
    expect(generations).toBe(1)
  })
}
const draft =
  '雨停以后，邮差发现信箱里有一封来自自己的信。他推开值班室的门，将信放在灯下。' +
  '信上的日期还没有到来，他决定追查邮戳，却发现登记簿已经被人撕去一页。'.repeat(6)

async function setup(page: Page, name: string) {
  await page.addInitScript(() => {
    localStorage.setItem('storyforge_guide_completed', 'e2e')
    localStorage.setItem(
      'storyforge-ai-config',
      JSON.stringify({
        provider: 'ollama',
        baseUrl: 'https://agent-experience.invalid/v1',
        model: 'isolated-agent-test',
        temperature: 0,
        maxTokens: 4000,
        contextWindow: 100000,
      }),
    )
  })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'ollama', baseUrl: 'https://agent-experience.invalid/v1', model: 'isolated-agent-test' }, 100000)
  await createLongform(page, name)
}
async function agent(page: Page) {
  await page
    .getByRole('navigation', { name: '工作台创作方式' })
    .getByRole('button', { name: '代理', exact: true })
    .click()
  await expect(page.getByRole('textbox', { name: '告诉主 Agent 你的目标' })).toBeEnabled()
}
async function storedCounts(page: Page) {
  return page.evaluate(async () => {
    const importer = new Function('path', 'return import(path)') as (path: string) => Promise<any>
    const { db } = await importer('/storyforge/src/lib/db/schema.ts')
    return {
      chapters: await db.chapters.toArray(),
      characters: await db.characters.count(),
      outlines: await db.outlineNodes.toArray(),
    }
  })
}

test('existing world context does not add a world task or misleading plan summary to character work', async ({ page }) => {
  await setup(page, '角色引用世界隔离验收')
  let calls = 0
  await page.route(endpoint, async route => {
    calls++
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
        summary: '先补世界设定，再设计主角。',
        tasks: [
          { id: 'world', agentId: 'world-origin', instruction: '补全世界设定', dependsOn: [] },
          { id: 'character', agentId: 'character', instruction: '设计一位主角', dependsOn: ['world'] },
        ],
      }) } }],
      usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 },
    }) })
  })
  await agent(page)
  const request = '基于已有世界设定设计一位主角'
  await page.getByRole('textbox', { name: '告诉主 Agent 你的目标' }).fill(request)
  await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
  const plan = page.getByRole('region', { name: '待确认创作计划' })
  await expect(plan.getByRole('listitem')).toHaveText([request])
  await expect(page.getByText('先补世界设定，再设计主角。', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(plan.getByRole('listitem')).toHaveText([request])
  expect(calls).toBe(1)
  expect(await page.evaluate(async () => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return { worlds: await db.worldviews.count(), characters: await db.characters.count() }
  })).toEqual({ worlds: 0, characters: 0 })
})

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]) {
  test(`Agent keeps the conversation and composer usable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await setup(page, '布局隔离验收')
    await agent(page)
    await page
      .getByRole('textbox', { name: '告诉主 Agent 你的目标' })
      .fill('只写第一个场景，不要补全世界设定和角色卡。')
    const bounds = await page.locator('.agent-messages').boundingBox()
    expect(bounds!.height).toBeGreaterThan(260)
    const composer = await page.getByRole('button', { name: '讨论与规划', exact: true }).boundingBox()
    expect(composer!.y + composer!.height).toBeLessThanOrEqual(viewport.height)
    await expect(page.locator('.lf-agent-progress')).not.toHaveAttribute('open', '')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    )
    if (viewport.width < 1000) {
      await page.getByRole('button', { name: '创作区', exact: true }).click()
      await expect(page.getByText('从你最想写的地方开始', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: '对话与计划', exact: true }).click()
      await expect(page.getByRole('textbox', { name: '告诉主 Agent 你的目标' })).toHaveValue(
        '只写第一个场景，不要补全世界设定和角色卡。',
      )
    }
    await page.screenshot({ path: test.info().outputPath(`agent-${viewport.width}.png`) })
  })
}

test('sparse chapter can be written, discussed, restored, edited and adopted without extra world or character writes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await setup(page, '自由选写隔离验收')
  await page
    .getByRole('navigation', { name: '长篇工作台二级导航' })
    .getByRole('button', { name: '大纲与章纲', exact: true })
    .click()
  await page.getByRole('button', { name: '添加卷', exact: true }).click()
  await page.getByRole('button', { name: '添加章节', exact: true }).click()
  let generationCalls = 0
  let discussionCalls = 0
  await page.route(endpoint, async (route) => {
    const combined = route
      .request()
      .postDataJSON()
      .messages.map((message: { content: string }) => message.content)
      .join('\n')
    const discussingDraft = combined.includes('当前有未处理候选')
    const planning = combined.includes('你只把用户目标拆成幕后领域任务')
    if (discussingDraft) {
      discussionCalls++
      expect(combined).toContain('作者补充：信封封蜡已经碎裂')
    }
    if (!planning) generationCalls++
    const content = discussingDraft
      ? JSON.stringify({
          summary: '他需要查验日期，候选尚未写入作品。',
          tasks: [{ id: 'forbidden', agentId: 'character', instruction: '创建角色', dependsOn: [] }],
        })
      : planning
        ? JSON.stringify({
            summary: '只写第一章的雨夜场景，其他资料可以留白。',
            tasks: [
              {
                id: 'scene',
                agentId: 'prose',
                instruction: '写第一章正文：雨停以后，邮差发现信箱里有一封来自自己的信。不要补全世界和角色。',
                dependsOn: [],
              },
            ],
          })
        : draft
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        choices: [{ message: { content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 100, completion_tokens: 300, total_tokens: 400 },
      }),
    })
  })
  await agent(page)
  await page
    .getByRole('textbox', { name: '告诉主 Agent 你的目标' })
    .fill('只写第一章正文：邮差收到来自自己的信，不要补全世界设定和角色卡。')
  await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
  await page.getByRole('button', { name: '确认计划并开始', exact: true }).click()
  await expect(page.getByText('写入位置：《第1章》正文。确认采纳前，作品原文保持不变。', { exact: true })).toBeVisible()
  const candidate = page.getByRole('textbox', { name: '正文候选内容', exact: true })
  await expect(candidate).toHaveValue(draft)
  expect((await storedCounts(page)).chapters).toHaveLength(0)
  const discussionDraft = `${draft}\n作者补充：信封封蜡已经碎裂。`
  await candidate.fill(discussionDraft)
  await page.getByRole('textbox', { name: '告诉主 Agent 你的目标' }).fill('为什么邮差要查验日期？')
  await page.getByRole('button', { name: '讨论候选', exact: true }).click()
  await expect(page.getByText('他需要查验日期，候选尚未写入作品。', { exact: true })).toBeVisible()
  expect(discussionCalls).toBe(1)
  expect(generationCalls).toBe(1)
  expect((await storedCounts(page)).characters).toBe(0)
  await page.reload()
  await expect(candidate).toHaveValue(discussionDraft)
  expect(generationCalls).toBe(1)
  const edited = discussionDraft.replace('雨停以后', '作者修订：天刚破晓')
  await candidate.fill(edited)
  await page.getByRole('button', { name: '采纳', exact: true }).click()
  await expect(candidate).toHaveCount(0)
  const saved = await storedCounts(page)
  expect(saved.characters).toBe(0)
  expect(saved.chapters).toHaveLength(1)
  expect(saved.chapters[0].content).toContain('作者修订：天刚破晓')
  await page.getByRole('button', { name: '打开作品正文', exact: true }).click()
  await page.getByText('第1章', { exact: true }).first().click()
  await expect(page.locator('.tiptap-editor')).toContainText('作者修订：天刚破晓')
  const expectedWords = await page.evaluate(async () => {
    const {countWords} = await (new Function('return import("/storyforge/src/lib/utils/html.ts")'))()
    return countWords(document.querySelector('.tiptap-editor')!.textContent!)
  })
  expect(expectedWords).toBeGreaterThan(0)
  await page.getByRole('button', {name: '作品库', exact: true}).click()
  const workCard = page.getByRole('article').filter({has: page.getByRole('heading', {name: '自由选写隔离验收', exact: true})})
  await expect(workCard).toContainText(`${expectedWords} 字`)
  await page.reload()
  await expect(workCard).toContainText(`${expectedWords} 字`)
  await page.getByRole('link', {name: '首页', exact: true}).click()
  await expect(workCard).toContainText(`${expectedWords} 字`)
})

test('stopping a waiting planner restores input and does not resend or publish its late response', async ({
  page,
}) => {
  await setup(page, '停止会谈隔离验收')
  let calls = 0
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(endpoint, async (route) => {
    calls++
    await gate
    await route
      .fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ summary: '不应出现的晚到计划', tasks: [] }) } }],
        }),
      })
      .catch(() => undefined)
  })
  await agent(page)
  await page.getByRole('textbox', { name: '告诉主 Agent 你的目标' }).fill('讨论一个雨夜场景')
  await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
  await expect.poll(() => calls).toBe(1)
  await expect(page.getByRole('status').filter({ hasText: '正在理解你的要求' })).toBeVisible()
  await page.getByRole('button', { name: '停止', exact: true }).click()
  await expect(page.getByRole('textbox', { name: '告诉主 Agent 你的目标' })).toBeEnabled()
  release()
  await expect(page.getByText('本轮已停止。', { exact: false })).toBeVisible()
  await page.reload()
  await expect(page.getByText('本轮已停止。', { exact: false })).toBeVisible()
  await expect(page.getByText('不应出现的晚到计划', { exact: true })).toHaveCount(0)
  expect(calls).toBe(1)
})

test('a blank work starts with one visible chapter plan and reaches saved prose through author approvals', async ({
  page,
}) => {
  test.setTimeout(90000)
  await page.setViewportSize({ width: 1366, height: 768 })
  await setup(page, '最小起步隔离验收')
  const calls: string[] = []
  await page.route(endpoint, async (route) => {
    const text = route
      .request()
      .postDataJSON()
      .messages.map((message: { content: string }) => message.content)
      .join('\n')
    let content: string
    if (text.includes('你只把用户目标拆成幕后领域任务')) {
      calls.push('plan')
      content = JSON.stringify({
        summary: '写第一章场景',
        tasks: [
          {
            id: 'start',
            agentId: 'prose',
            instruction: '写第一章正文，一个邮差收到来自自己的信',
            dependsOn: [],
          },
        ],
      })
    } else if (text.includes('只拟定 1 个卷的简短标题')) {
      expect(text).toContain('夜班邮差')
      expect(text).toContain('三天后')
      calls.push('volume')
      content = JSON.stringify([{ title: '来信', summary: '一个邮差收到来自未来的信。' }])
    } else if (text.includes('只拟定 1 个章节标题')) {
      expect(text).toContain('夜班邮差')
      expect(text).toContain('三天后')
      calls.push('chapter')
      content = JSON.stringify([
        { title: '雨夜来信', summary: '邮差发现一封来自自己的信，决定核对日期并追查来源。' },
      ])
    } else {
      calls.push('prose')
      content = draft
    }
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        choices: [{ message: { content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 100, completion_tokens: 200, total_tokens: 300 },
      }),
    })
  })
  await agent(page)
  await page
    .getByRole('textbox', { name: '告诉主 Agent 你的目标' })
    .fill('写第一章正文，夜班邮差收到自己三天后寄来的信')
  await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
  await expect(page.getByRole('region', { name: '待确认创作计划' })).toContainText('只准备一个章节')
  expect((await storedCounts(page)).outlines).toHaveLength(0)
  await page.getByRole('button', { name: '确认计划并开始', exact: true }).click()
  await expect(page.getByRole('textbox', { name: '标题 · 候选 1', exact: true })).toHaveValue('来信')
  await expect(page.getByText(/本轮团队约使用 [1-9][\d,]* tokens，\s*1 次调用/)).toBeVisible()
  await page.getByRole('button', { name: '采纳', exact: true }).click()
  await expect(page.getByRole('textbox', { name: '标题 · 候选 1', exact: true })).toHaveValue('雨夜来信')
  await expect(page.getByRole('button', { name: '采纳', exact: true })).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('textbox', { name: '标题 · 候选 1', exact: true }).fill('作者改名：未来来信')
  await page.getByRole('button', { name: '查看原始结构', exact: true }).click()
  const rawOutline = page.locator('.agent-candidate-editor')
  await expect(rawOutline).toHaveValue(/作者改名：未来来信/)
  await expect(rawOutline).toHaveValue(/决定核对日期并追查来源/)
  await page.getByRole('button', { name: '返回内容编辑', exact: true }).click()
  await expect(page.getByRole('textbox', { name: '标题 · 候选 1', exact: true })).toHaveValue('作者改名：未来来信')
  await page.getByRole('button', { name: '采纳', exact: true }).click()
  await expect(page.getByText('写入位置：《作者改名：未来来信》正文。确认采纳前，作品原文保持不变。', { exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: '正文候选内容', exact: true })).toHaveValue(
    draft,
  )
  await expect(page.getByRole('button', { name: '采纳', exact: true })).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('agent-candidate.png') })
  await page.getByRole('button', { name: '采纳', exact: true }).click()
  await expect.poll(async () => (await storedCounts(page)).chapters.length).toBe(1)
  expect(calls).toEqual(['plan', 'volume', 'chapter', 'prose'])
  const state = await storedCounts(page)
  expect(state.characters).toBe(0)
  expect(state.outlines).toHaveLength(2)
  expect(state.outlines.find((node: { type: string }) => node.type === 'chapter')?.title).toBe('作者改名：未来来信')
  await expect(page.getByText(/本轮所有步骤均已通过终态校验/)).toBeVisible()
  await page.getByRole('button', { name: '打开作品正文', exact: true }).click()
  await page.getByRole('button', { name: '本次不运行', exact: true }).click()
  await expect(page.getByText(/作者已跳过本轮章后任务/)).toBeVisible()
  await expect(page.getByRole('button', { name: '继续章后处理', exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(/作者已跳过本轮章后任务/)).toBeVisible()
  await expect(page.getByRole('button', { name: '继续章后处理', exact: true })).toHaveCount(0)
  expect(calls).toEqual(['plan', 'volume', 'chapter', 'prose'])
  await page.getByRole('button', { name: '版本与导出', exact: true }).click()
  await expect(page.getByText('现有章纲均已有正文，已持久化的创作运行没有待处理项。')).toBeVisible()
  await page.getByRole('checkbox', { name: '我已核对全书目标、结局、卷章覆盖与必要修订，确认当前作品可以交付。' }).check()
  await page.getByRole('button', { name: '确认作品完成并备份', exact: true }).click()
  const completion = page.locator('details').filter({ has: page.getByText('全书验收与交付', { exact: true }) })
  await expect(completion.getByRole('status')).toContainText('已记录作品完成，并生成完稿前的完整备份')
  expect(calls).toEqual(['plan', 'volume', 'chapter', 'prose'])
})

test('authorization failure explains the next step and never retries behind the author', async ({ page }) => {
  await setup(page, '失败提示隔离验收')
  let calls = 0
  await page.route(endpoint, async (route) => {
    calls++
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ error: { message: 'Invalid API key' } }),
    })
  })
  await agent(page)
  await page.getByRole('textbox', { name: '告诉主 Agent 你的目标' }).fill('帮我讨论一位邮差主角')
  await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: '检查模型设置', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: '告诉主 Agent 你的目标' })).toBeEnabled()
  expect(calls).toBe(1)
  await page.reload()
  await expect(page.getByText('本轮没有完成：', { exact: false })).toBeVisible()
  expect(calls).toBe(1)
})

test('a silent planner times out visibly without retrying or losing the author request', async ({ page }) => {
  await setup(page, '会谈超时隔离验收')
  await agent(page)
  await page.clock.install()
  let calls = 0
  let release: () => void = () => undefined
  const gate = new Promise<void>(resolve => { release = resolve })
  await page.route(endpoint, async route => {
    calls++
    await gate
    await route.abort().catch(() => undefined)
  })
  await page.getByRole('textbox', { name: '告诉主 Agent 你的目标' }).fill('讨论雨夜场景的悬念')
  await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
  await expect.poll(() => calls).toBe(1)
  await page.clock.fastForward(91_000)
  await expect(page.getByRole('alert')).toContainText('90 秒')
  await expect(page.getByRole('textbox', { name: '告诉主 Agent 你的目标' })).toBeEnabled()
  release()
  await page.reload()
  await expect(page.getByText('讨论雨夜场景的悬念', { exact: true })).toBeVisible()
  await expect(page.getByText('模型在 90 秒内没有完成回复', { exact: false })).toBeVisible()
  expect(calls).toBe(1)
})

test('outline.compose candidate survives refresh and author adoption (feedback 136)', async ({ page }) => {
  await setup(page, '大纲策略身份隔离回归')
  let calls = 0
  await page.route(endpoint, async route => {
    calls++
    const text = route.request().postDataJSON().messages.map((m: { content: string }) => m.content).join('\n')
    const content = text.includes('你只把用户目标拆成幕后领域任务')
      ? JSON.stringify({ summary: '规划卷级大纲', tasks: [{ id: 'outline', agentId: 'outline', skillId: 'outline.compose', instruction: '规划两个卷的大纲', dependsOn: [] }] })
      : JSON.stringify([{ title: '潮门初开', summary: '守灯人追查失踪的船。' }, { title: '潮门归航', summary: '守灯人找回船员并封闭裂隙。' }])
    await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 } }) })
  })
  await agent(page)
  await page.getByRole('textbox', { name: '告诉主 Agent 你的目标' }).fill('规划两个卷的大纲')
  await page.getByRole('button', { name: '讨论与规划', exact: true }).click()
  await expect(page.getByRole('region', { name: '待确认创作计划' })).toBeVisible()
  await page.getByRole('button', { name: '确认计划并开始', exact: true }).click()
  await expect(page.getByRole('textbox', { name: '标题 · 候选 1', exact: true })).toHaveValue('潮门初开')
  expect((await storedCounts(page)).outlines).toHaveLength(0)
  await page.reload()
  await expect(page.getByRole('textbox', { name: '标题 · 候选 1', exact: true })).toHaveValue('潮门初开')
  await page.getByRole('button', { name: '采纳', exact: true }).click()
  await expect(page.getByText(/本轮所有步骤均已通过终态校验/)).toBeVisible()
  expect((await storedCounts(page)).outlines.map((row: { title: string }) => row.title)).toEqual(['潮门初开', '潮门归航'])
  expect(calls).toBe(2)
  await page.reload()
  expect((await storedCounts(page)).outlines).toHaveLength(2)
  expect(calls).toBe(2)
})
