import { test as base, expect, chromium } from '@playwright/test'
import { mkdtemp, open, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const test = base.extend({
  context: async ({ context, baseURL }, runWithContext) => {
    if (process.env.REFERENCE_LARGE_UPLOAD !== '1') return runWithContext(context)
    // A private context never persists its Blob data to disk. Verify desktop
    // storage/reload in an isolated regular profile, never the author's DB.
    const profile = await mkdtemp(join(tmpdir(), 'storyforge-reference-profile-'))
    const persistent = await chromium.launchPersistentContext(profile, {
      ...(process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === '1' ? { channel: 'chrome' } : {}),
      baseURL,
    })
    try { await runWithContext(persistent) }
    finally {
      await persistent.close()
      await rm(profile, { recursive: true, force: true })
    }
  },
})

let scaleDirectory: string | undefined
test.afterEach(async () => {
  if (scaleDirectory) await rm(scaleDirectory, { recursive: true, force: true })
  scaleDirectory = undefined
})

test('031 actual reference upload saves bounded original ranges and reopens them without a full-file read or paid request', async ({ page, context, baseURL }) => {
  expect(page.context() === context).toBe(true)
  // The scale case is explicitly opt-in; ordinary CI keeps its small fixture.
  const large = process.env.REFERENCE_LARGE_UPLOAD === '1'
  if (large) test.setTimeout(180000)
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
    const read = Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer = function () {
      if (this.size > 6 * 512 * 1024 + 2) throw new Error('unbounded Blob read forbidden')
      return read.call(this).catch(error => {
        Object.assign(window, { __referenceReadFailure: `${this.size} bytes: ${String(error)}` })
        throw error
      })
    }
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
  if (large) {
    // Exercise a native file selection, without sending 256 MiB over the
    // Playwright transport or allocating a whole decoded source string.
    scaleDirectory = await mkdtemp(join(tmpdir(), 'storyforge-reference-scale-'))
    const path = join(scaleDirectory, 'large-original.txt')
    const file = await open(path, 'w')
    try {
      const part = Buffer.alloc(1024 * 1024, 'a')
      for (let index = 0; index < 256; index++) await file.writeFile(part)
      await file.writeFile(text, 'utf8')
    } finally { await file.close() }
    await page.locator('main input[type=file]').setInputFiles(path)
  } else {
    await page.locator('main input[type=file]').setInputFiles({ name: 'original.txt', mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8') })
  }
  await expect.poll(() => page.evaluate(async id => {
    const failure = (window as unknown as { __referenceReadFailure?: string }).__referenceReadFailure
    if (failure) throw new Error(failure)
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    const count = await db.referenceAnalysisRuns.where('referenceId').equals(id).count()
    const view = document.querySelector('body > main')?.textContent ?? ''
    if (!count && /已取消读取|原文读取或保存失败|could not be read/.test(view)) throw new Error(view.slice(-1000))
    return count
  }, fixture.id), { timeout: large ? 150000 : 10000 }).toBe(1)
  if (large) {
    const readable = await page.evaluate(async id => {
      const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
      const run = await db.referenceAnalysisRuns.where('referenceId').equals(id).first()
      const source = await db.referenceAnalysisSources.get(run.id)
      const blob = source.chunks[0].textBlobV1
      return { chunks: source.chunks.length, bytes: blob.size, read: (await blob.arrayBuffer()).byteLength }
    }, fixture.id)
    expect(readable).toEqual({ chunks: 514, bytes: 512 * 1024 + 2, read: 512 * 1024 + 2 })
  }
  await page.reload()
  const saved = await page.evaluate(async id => {
    const load = new Function('path', 'return import(path)')
    const { db } = await load('/storyforge/src/lib/db/schema.ts')
    const { readReferenceAnalysisChunkV1 } = await load('/storyforge/src/lib/reference-analysis/lifecycle.ts')
    const run = await db.referenceAnalysisRuns.where('referenceId').equals(id).first()
    const source = await db.referenceAnalysisSources.get(run.id)
    let end = 0
    const contiguous = source.chunks.every((chunk: { index: number; startChar: number; endChar: number; charCount: number }, index: number) => {
      const valid = chunk.index === index && chunk.startChar === end && chunk.charCount === chunk.endChar - chunk.startChar
      end = chunk.endChar
      return valid
    })
    const read = async (index: number) => {
      try { return await readReferenceAnalysisChunkV1(run.id, index) }
      catch (error) { throw new Error(`reopened chunk ${index}: ${error instanceof Error ? error.message : String(error)}`) }
    }
    const first = await read(0)
    const middle = await read(Math.floor(source.chunks.length / 2))
    return { depth: run.depth, total: run.totalChars, storage: source.sourceStorageV1,
      storedText: source.chunks.map((chunk: { text: string }) => chunk.text),
      contiguous, coveredChars: end, first: first.text, middle: middle.text,
      tail: (await read(source.chunks.length - 1)).text }
  }, fixture.id)
  const total = (large ? 256 * 1024 * 1024 : 0) + text.length
  expect(saved).toEqual({ depth: 'quick', total, storage: 'json-utf8-blob-chunks',
    storedText: Array(large ? 514 : 2).fill(''), contiguous: true, coveredChars: total,
    first: 'a'.repeat(large ? 512 * 1024 : 512 * 1024 - 1),
    middle: large ? 'a'.repeat(512 * 1024) : '😀\r\n尾空格  ', tail: '😀\r\n尾空格  ' })
  expect(posts).toBe(0)
})
