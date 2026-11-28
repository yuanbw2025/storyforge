import { test, expect } from '@playwright/test'

test('063 startup retires exact old history data and preserves reused knowledge after reload', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  let posts = 0
  await context.addInitScript(() => localStorage.setItem('storyforge_guide_completed', '063-retirement'))
  await context.route('**/*', route => {
    const request = route.request()
    if (request.method() === 'POST') posts++
    return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method()) ? route.continue() : route.abort()
  })
  await page.goto('./')
  await expect(page.getByRole('heading', { name: /天地为炉/ })).toBeVisible({ timeout: 20000 })
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)')
    const { db } = await load('/storyforge/src/lib/db/schema.ts')
    const { seedCurrentWorkspace } = await load('/storyforge/tests/helpers/current-workspace.ts')
    const { stampNewRecord } = await load('/storyforge/src/lib/workspace/scope.ts')
    const { scope } = await seedCurrentWorkspace('063 原生清理入口')
    const old = await db.codexCategories.add(stampNewRecord(scope, 'codexCategories', {
      projectId: scope.projectId, domain: 'humanity', parentId: null, builtInKey: 'humEra', name: '历史时代', icon: '📜',
      fieldSchema: JSON.stringify([{ key: 'period', label: '时间/纪年', type: 'text' }, { key: 'feature', label: '时代特征/大事', type: 'longtext' }]),
      order: 0, createdAt: 1, updatedAt: 1,
    }, { owner: 'world' }))
    const reused = await db.codexCategories.add(stampNewRecord(scope, 'codexCategories', {
      projectId: scope.projectId, domain: 'humanity', parentId: null, builtInKey: 'humEvent', name: '设施与器物知识',
      fieldSchema: '[]', order: 1, createdAt: 1, updatedAt: 1,
    }, { owner: 'world' }))
    const make = (categoryId: number, name: string) => stampNewRecord(scope, 'codexEntries', {
      projectId: scope.projectId, categoryId, name, summary: '作者简介', description: '作者完整知识 海😀  ',
      fields: '{}', refs: '{}', tags: '[]', origin: 'manual', sourceEvidenceQuotes: '[]', sourceContentHash: '', producerRunId: null,
      producerCandidateHash: null, order: 0, worldGroupId: null, createdAt: 1, updatedAt: 1,
    }, { owner: 'world' })
    const oldEntry = await db.codexEntries.add(make(old, '旧历史原数据'))
    const kept = await db.codexEntries.add(make(reused, '被复用分类的炉具知识'))
    return { old, oldEntry, reused, kept, keptCategory: await db.codexCategories.get(reused), keptEntry: await db.codexEntries.get(kept) }
  })
  await page.reload()
  await expect(page.getByRole('heading', { name: /天地为炉/ })).toBeVisible({ timeout: 20000 })
  const read = () => page.evaluate(async fixture => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return { old: await db.codexCategories.get(fixture.old), oldEntry: await db.codexEntries.get(fixture.oldEntry),
      keptCategory: await db.codexCategories.get(fixture.reused), keptEntry: await db.codexEntries.get(fixture.kept) }
  }, fixture)
  const expected = { old: undefined, oldEntry: undefined, keptCategory: fixture.keptCategory, keptEntry: fixture.keptEntry }
  expect(await read()).toEqual(expected)
  await page.reload()
  await expect(page.getByRole('heading', { name: /天地为炉/ })).toBeVisible({ timeout: 20000 })
  expect(await read()).toEqual(expected)
  expect(posts).toBe(0)
})
