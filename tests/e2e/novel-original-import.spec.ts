import { test, expect } from '@playwright/test'

test('033 author confirms original text import from the document page and reads the independent chapters after refresh', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  let posts = 0
  await context.addInitScript(() => localStorage.setItem('storyforge_guide_completed', '033-original-entry'))
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() === 'POST') posts++
    return url.origin === origin && ['GET', 'HEAD'].includes(request.method()) ? route.continue() : route.abort()
  })
  await page.goto('./')
  const f = await page.evaluate(async () => {
    const { seedCurrentWorkspace } = await (new Function('return import("/storyforge/tests/helpers/current-workspace.ts")'))()
    return seedCurrentWorkspace('033 保留原作品')
  })
  const count = () => page.evaluate(async () => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return db.projects.count()
  })
  await page.goto(`./workspace/${f.scope.projectId}?module=import-doc`)
  const text = '第一章 起\n\t作者原句😀 & <原文>  \n\n第二章 末\n尾空格  '
  await page.getByPlaceholder(/把文档内容粘贴在这里/).fill(text)
  const start = page.getByRole('button', { name: '正文原样导入为新长篇', exact: true })
  await start.click()
  await page.getByRole('button', { name: '取消', exact: true }).click()
  expect(await count()).toBe(1)
  await start.click()
  await page.getByRole('button', { name: '创建长篇并导入正文', exact: true }).click()
  await expect(page).toHaveURL(/module=chapters-list/)
  await page.reload()
  await expect(page.getByText('第一章 起', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('第二章 末', { exact: true }).first()).toBeVisible()
  const saved = await page.evaluate(async oldId => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    const projects = await db.projects.toArray(), created = projects.find((row: { id: number }) => row.id !== oldId)
    const chapters = await db.chapters.where('projectId').equals(created.id).sortBy('order')
    const decode = (html: string) => {
      const node = document.createElement('div'); node.innerHTML = html
      return Array.from(node.children).map(p => p.textContent).join('\n')
    }
    return { count: projects.length, original: await db.projects.get(oldId),
      text: chapters.map((row: { content: string }) => decode(row.content)).join(''),
      notes: chapters.map((row: { notes: string }) => row.notes) }
  }, f.scope.projectId)
  expect(saved.count).toBe(2); expect(saved.original.id).toBe(f.scope.projectId)
  expect(saved.text).toBe(text); expect(saved.notes.every((note: string) => note.includes('原文导入来源：粘贴内容.txt'))).toBe(true)
  const createdId = /\/workspace\/(\d+)/.exec(page.url())![1]
  await page.goto(`./workspace/${createdId}?module=import-doc`)
  await page.getByPlaceholder(/把文档内容粘贴在这里/).fill('第三章 追加\n新卷原文😀  ')
  await page.getByRole('button', { name: '原文追加到当前长篇（新卷）', exact: true }).click()
  await page.getByRole('button', { name: '追加新卷和正文', exact: true }).click()
  await expect(page).toHaveURL(/module=chapters-list/)
  await page.reload()
  const appended = await page.evaluate(async id => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return { chapters: await db.chapters.where('projectId').equals(Number(id)).sortBy('order'),
      nodes: await db.outlineNodes.where('projectId').equals(Number(id)).toArray() }
  }, createdId)
  expect(appended.chapters).toHaveLength(3)
  expect(appended.chapters[2].title).toBe('第三章 追加')
  expect(appended.nodes.filter((row: { type: string }) => row.type === 'volume')).toHaveLength(1)
  await expect(page.getByText('第一章 起', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: '导入原作：粘贴内容.txt 1', exact: true }).click()
  await expect(page.getByText('第三章 追加', { exact: true }).first()).toBeVisible()
  expect(posts).toBe(0)
})
