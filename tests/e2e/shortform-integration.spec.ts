import { registerBrowserFixtureAIConfigV1, gotoWithBrowserFixtureAIConfigV1, reloadWithBrowserFixtureAIConfigV1 } from './helpers/browser-ai-config'
import { expect, test } from '@playwright/test'

test.use({ locale: 'zh-CN' })

test('shortform drafts and edited AI candidates survive navigation and refresh before explicit adoption',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('storyforge_guide_completed','e2e')
  })
  registerBrowserFixtureAIConfigV1(page, { provider: 'openai', baseUrl: 'https://short-test.invalid/v1', model: 'gpt-4o', temperature: 0.2, maxTokens: 4000, apiKey: 'isolated-test-key' })
  let calls=0
  await page.route('https://short-test.invalid/**',async route=>{
    calls++
    expect(JSON.stringify(route.request().postDataJSON())).toContain('不会自动保存为正式设定')
    const brief={version:1,premise:'旧港守灯人必须在风暴夜作出选择。',coreChange:'从等待过去到迎接明天。',dominantEmotion:'克制的希望',pointOfView:'third-limited',tense:'past',audience:'中文短篇读者',storyPromise:'以熄灯的代价兑现开篇承诺。',mustKeep:['旧灯'],forbidden:[],targetWordCount:5000,chapterCount:3}
    await route.fulfill({contentType:'application/json',body:JSON.stringify({choices:[{message:{role:'assistant',content:JSON.stringify(brief)},finish_reason:'stop'}],usage:{prompt_tokens:100,completion_tokens:100,total_tokens:200}})})
  })
  await gotoWithBrowserFixtureAIConfigV1(page, './short/editor')
  await page.getByRole('button',{name:'选择或创建短篇'}).click()
  await page.getByLabel('新短篇名称').fill('短篇恢复验收')
  await page.getByLabel('新短篇目标字数').fill('5000')
  await page.getByLabel('新短篇章节数').fill('3')
  await page.getByRole('button',{name:'创建并进入当前页面'}).click()
  await expect(page).toHaveURL(/short\/editor\?project=\d+/)
  const nav=page.getByRole('navigation',{name:'短篇页面导航'})
  await nav.getByRole('button',{name:'创作意图',exact:true}).click()
  await page.getByLabel('故事前提',{exact:true}).fill('不会自动保存为正式设定')
  await nav.getByRole('button',{name:'故事设计',exact:true}).click()
  await nav.getByRole('button',{name:'创作意图',exact:true}).click()
  await expect(page.getByLabel('故事前提',{exact:true})).toHaveValue('不会自动保存为正式设定')
  await reloadWithBrowserFixtureAIConfigV1(page)
  await expect(page.getByLabel('故事前提',{exact:true})).toHaveValue('不会自动保存为正式设定')
  await page.getByRole('button',{name:'AI 生成候选',exact:true}).click()
  await expect(page.locator('.short-candidate')).toBeVisible()
  await page.getByLabel('故事前提',{exact:true}).fill('作者修订后的旧港守灯故事。')
  await nav.getByRole('button',{name:'版本与导出',exact:true}).click()
  await expect(page.getByText('创作 Brief 尚未确认',{exact:false})).toBeVisible()
  await reloadWithBrowserFixtureAIConfigV1(page)
  await expect(page.getByLabel('故事前提',{exact:true})).toHaveValue('作者修订后的旧港守灯故事。')
  expect(calls).toBe(1)
  await page.getByRole('button',{name:'作者确认并采纳',exact:true}).click()
  await expect(page).toHaveURL(/short\/story\?project=\d+/)
  await nav.getByRole('button',{name:'创作意图',exact:true}).click()
  await expect(page.getByLabel('故事前提',{exact:true})).toHaveValue('作者修订后的旧港守灯故事。')
  await page.screenshot({path:'/tmp/storyforge-short-live-desktop.png'})
  await page.setViewportSize({width:390,height:844})
  await page.screenshot({path:'/tmp/storyforge-short-live-mobile.png'})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('短篇截断原答即使能解析也不自动转候选，允许取回文字', async ({ page }) => {
  registerBrowserFixtureAIConfigV1(page, { provider: 'openai', baseUrl: 'https://short-test.invalid/v1', model: 'gpt-4o', temperature: 0.2, maxTokens: 4000, apiKey: 'isolated-test-key' })
  await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed','e2e'))
  const raw = JSON.stringify({version:1,premise:'在夜里点灯。',coreChange:'不再害怕夜晚。',dominantEmotion:'坚定',pointOfView:'third-limited',
    tense:'past',audience:'读者',storyPromise:'重逢。',mustKeep:[],forbidden:[],targetWordCount:5000,chapterCount:3})
  let posts = 0
  await page.route('https://short-test.invalid/**', async route => {
    posts++
    await route.fulfill({ json: { choices:[{message:{role:'assistant',content:raw},finish_reason:'length'}] } })
  })
  await gotoWithBrowserFixtureAIConfigV1(page, './short/editor')
  await page.getByRole('button',{name:'选择或创建短篇'}).click()
  await page.getByLabel('新短篇名称').fill('短篇截断验收')
  await page.getByLabel('新短篇目标字数').fill('5000')
  await page.getByLabel('新短篇章节数').fill('3')
  await page.getByRole('button',{name:'创建并进入当前页面'}).click()
  await expect(page).toHaveURL(/short\/editor\?project=\d+/)
  const nav=page.getByRole('navigation',{name:'短篇页面导航'})
  await nav.getByRole('button',{name:'创作意图',exact:true}).click()
  await page.getByRole('button',{name:'AI 生成候选',exact:true}).click()
  await page.getByText('查看未通过校验的原答').click()
  await expect(page.getByLabel('未通过校验的短篇原答')).toHaveValue(raw)
  await expect(page.locator('.short-candidate')).toHaveCount(0)
  expect(posts).toBe(1)
})

test('短篇章卡合计偏离目标仍可直接确认，修改前后提示实际差额', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'e2e'))
  await page.goto('./short/chapters')
  const fixture = await page.evaluate(async () => {
    const base = '/storyforge/src/lib/'
    const { createWorkspace } = await import(base + 'workspace/create-workspace.ts')
    const { generateShortNovelCandidateV1, adoptShortNovelCandidateV1 } = await import(base + 'agent/run/short-novel-durable.ts')
    const { scope } = await createWorkspace({ name: '潮汐预算', description: '', genres: [], targetWordCount: 8000, status: 'drafting' },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'short', preferredChapterCount: 4 })
    const brief = { version: 1, premise: '信使必须在涨潮前捡回信。', coreChange: '信使学会求助', dominantEmotion: '笃定', pointOfView: 'third-limited',
      tense: 'past', audience: '冒险读者', storyPromise: '信物归原主。', mustKeep: ['潮汐'], forbidden: [], targetWordCount: 8000, chapterCount: 4 }
    const design = { version: 1, protagonist: '信使', desire: '找回信', pressure: '潮水', escalation: ['信沉入水中'],
      irreversibleTurn: '交出船桨', climaxChoice: '求救', endingImage: '捞到信', aftertaste: '释然', thematicQuestion: '相信谁？' }
    for (const [artifactKind, payload] of [['brief', brief], ['story-design', design]]) {
      const { snapshot } = await generateShortNovelCandidateV1({ scope, artifactKind, runAI: async () => JSON.stringify(payload) })
      await adoptShortNovelCandidateV1({ scope, runId: snapshot.run.id })
    }
    const plan = Array.from({ length: 4 }, (_, order) => ({
      stableKey: 'chapter-' + (order + 1), order, title: '潮汐' + order, purpose: '寻找信件', viewpoint: '信使',
      openingPressure: '海浪', conflict: '落水', turn: '伸出手', exitState: '登岸', targetWordCount: 1667,
    }))
    const { snapshot } = await generateShortNovelCandidateV1({ scope, artifactKind: 'scene-plan', runAI: async () => JSON.stringify(plan) })
    return { scope, runId: snapshot.run.id }
  })
  await page.goto('./short/chapters?project=' + fixture.scope.projectId)
  const notice = page.locator('.short-candidate-check')
  const accept = page.getByRole('button', { name: '作者确认并采纳', exact: true })
  await expect(notice).toContainText('合计 6668 字')
  await expect(notice).toContainText('7200～8800 字')
  await expect(notice).toContainText('少 1332 字')
  await expect(notice).toContainText('可直接采纳')
  await expect(accept).toBeEnabled()
  for (let index = 1; index <= 4; index++) {
    await page.getByLabel('第' + index + '章 字数预算', { exact: true }).fill('2000')
  }
  await expect(notice).toContainText('合计 8000 字')
  await expect(accept).toBeEnabled()
  await page.getByLabel('第1章 字数预算', { exact: true }).fill('0')
  await expect(accept).toBeDisabled()
  for (let index = 1; index <= 4; index++) {
    await page.getByLabel('第' + index + '章 字数预算', { exact: true }).fill('1667')
  }
  await expect(accept).toBeEnabled()
  await accept.click()
  await expect(page).toHaveURL(/short\/editor\?project=/)
  await page.reload()
  await expect(page.getByTestId('short-novel-studio')).toBeVisible()
  const saved = await page.evaluate(async ({ scope, runId }) => {
    const base = '/storyforge/src/lib/'
    const { readAgentRunV1 } = await import(base + 'agent/run/event-store.ts')
    const { buildShortNovelManuscriptSnapshotV1 } = await import(base + 'short-novel/service.ts')
    const task = await readAgentRunV1(scope, runId)
    const manuscript = await buildShortNovelManuscriptSnapshotV1(scope)
    return { target: manuscript.work.targetWordCount, state: task.projection.state, calls: task.events.filter((e: { type: string }) => e.type === 'model.requested').length,
      cards: manuscript.chapters.filter((c: { summary: string }) => c.summary.includes('字数预算：1667')).length }
  }, fixture)
  expect(saved).toEqual({ target: 8000, state: 'completed', calls: 1, cards: 4 })

  const body = '潮水退了，信还在。'
  await page.evaluate(async ({ scope, body }) => {
    const path = '/storyforge/src/lib/agent/run/short-novel-durable.ts'
    const { generateShortNovelCandidateV1 } = await import(path)
    const draft = { version: 1, chapterKey: 'chapter-1', title: '潮汐0', content: body }
    await generateShortNovelCandidateV1({ scope, artifactKind: 'chapter-draft', chapterKey: draft.chapterKey, runAI: async () => JSON.stringify(draft) })
  }, { scope: fixture.scope, body })
  await page.reload()
  await expect(notice).toContainText('可先采纳')
  await expect(accept).toBeEnabled()
  await accept.click()
  await expect(page.locator('.short-candidate')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('short-novel-studio')).toBeVisible()
  const first = await page.evaluate(async scope => {
    const path = '/storyforge/src/lib/short-novel/service.ts'
    const { buildShortNovelManuscriptSnapshotV1 } = await import(path)
    return (await buildShortNovelManuscriptSnapshotV1(scope)).chapters[0]
  }, fixture.scope)
  expect(first.contentHtml).toContain(body)
  expect(first.wordCount).toBe(body.length)
})
