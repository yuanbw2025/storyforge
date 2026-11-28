import { test, expect } from '@playwright/test'

test('031 actual reference upload saves bounded original ranges and reopens them without a full-file read or paid request', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin, modules: Record<string, string> = {}
  let posts = 0
  page.on('response', response => {
    const path = new URL(response.url()).pathname
    if (path.endsWith('/react.js')) modules.react = response.url()
    if (path.endsWith('/react-dom_client.js')) modules.dom = response.url()
  })
  await context.addInitScript(() => {
    localStorage.setItem('storyforge_guide_completed', '031-direct-upload')
    File.prototype.text = async () => { throw new Error('whole file text() forbidden') }
  })
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() === 'POST') posts++
    return url.origin === origin && ['GET', 'HEAD'].includes(request.method()) ? route.continue() : route.abort()
  })
  await page.goto('./')
  await expect.poll(() => !!modules.react && !!modules.dom, { timeout: 20000 }).toBe(true)
  const fixture = await page.evaluate(async modules => {
    const load = new Function('path', 'return import(path)')
    const { seedCurrentWorkspace } = await load('/storyforge/tests/helpers/current-workspace.ts')
    const { scope } = await seedCurrentWorkspace('031 真实上传入口')
    const { db } = await load('/storyforge/src/lib/db/schema.ts')
    const { stampNewRecord } = await load('/storyforge/src/lib/workspace/scope.ts')
    const { useAIConfigStore } = await load('/storyforge/src/stores/ai-config.ts')
    useAIConfigStore.getState().setConfig({ provider: 'openai', model: 'gpt-4.1-mini', baseUrl: 'http://127.0.0.1:9/v1', apiKey: '', maxTokens: 0, temperature: 0 })
    const id = await db.references.add(stampNewRecord(scope, 'references', { projectId: scope.projectId, workId: scope.workId, title: '上传原文', author: '', type: 'story', note: '', url: '', createdAt: 1, updatedAt: 1 }, { owner: 'work' }))
    const react = await load(modules.react), dom = await load(modules.dom)
    const component = await load('/storyforge/src/components/project/ReferenceDeepAnalysisTab.tsx')
    const host = document.createElement('main')
    host.style.cssText = 'position:fixed;inset:0;z-index:10000;overflow:auto;background:white;padding:24px'
    document.body.append(host)
    ;(dom.default ?? dom).createRoot(host).render((react.default ?? react).createElement(component.default, { reference: await db.references.get(id) }))
    return { id }
  }, modules)
  await page.getByRole('checkbox', { name: /我确认以上来源声明准确/ }).check()
  const text = 'a'.repeat(512 * 1024 - 1) + '😀' + '\r\n尾空格  '
  await page.locator('main input[type=file]').setInputFiles({ name: 'original.txt', mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8') })
  await expect.poll(() => page.evaluate(async id => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    return db.referenceAnalysisRuns.where('referenceId').equals(id).count()
  }, fixture.id)).toBe(1)
  await page.reload()
  const saved = await page.evaluate(async id => {
    const load = new Function('path', 'return import(path)')
    const { db } = await load('/storyforge/src/lib/db/schema.ts')
    const { readReferenceAnalysisChunkV1 } = await load('/storyforge/src/lib/reference-analysis/lifecycle.ts')
    const run = await db.referenceAnalysisRuns.where('referenceId').equals(id).first()
    const source = await db.referenceAnalysisSources.get(run.id)
    return { depth: run.depth, total: run.totalChars, storage: source.sourceStorageV1,
      storedText: source.chunks.map((chunk: { text: string }) => chunk.text),
      tail: (await readReferenceAnalysisChunkV1(run.id, 1)).text }
  }, fixture.id)
  expect(saved).toEqual({ depth: 'quick', total: text.length, storage: 'utf16le-blob-chunks', storedText: ['', ''], tail: '😀\r\n尾空格  ' })
  expect(posts).toBe(0)
})
