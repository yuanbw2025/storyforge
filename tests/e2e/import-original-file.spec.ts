import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

test('032 original file downloads byte-exact and remains after closing a failed report, restarting and refreshing', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  let posts = 0
  await context.addInitScript(() => localStorage.setItem('storyforge_guide_completed', '032-original-retention'))
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    if (request.method() === 'POST') posts++
    return url.origin === origin && ['GET', 'HEAD'].includes(request.method()) ? route.continue() : route.abort()
  })
  await page.goto('./')
  const text = '原始资料😀\r\n尾空格  '
  const f = await page.evaluate(async text => {
    const load = new Function('path', 'return import(path)')
    const { seedCurrentWorkspace } = await load('/storyforge/tests/helpers/current-workspace.ts')
    const { scope } = await seedCurrentWorkspace('032 原件保留')
    const { useImportSessionStore, hashImportChunkTextV1 } = await load('/storyforge/src/stores/import-session.ts')
    const { quickHash } = await load('/storyforge/src/lib/import/chunker.ts')
    const id = await useImportSessionStore.getState().create({ projectId: scope.projectId, filename: 'original.txt', fileHash: quickHash(text),
      totalChars: text.length, totalChunks: 1, chunkSize: 50000, chunks: [{ index: 0, startChar: 0, endChar: text.length, charCount: text.length,
        status: 'pending', attempts: 0, sourceTextHash: await hashImportChunkTextV1(text) }],
      merged: {}, rollingContext: '', importTarget: 'project', status: 'failed', fatalError: '合成中断，尚未发起模型请求' })
    await useImportSessionStore.getState().saveBlob(id, 'original.txt', new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' }), quickHash(text))
    return { scope, id }
  }, text)
  await page.goto(`./workspace/${f.scope.projectId}?module=import-doc`)
  await page.evaluate(async id => {
    const { useImportStatusStore } = await (new Function('return import("/storyforge/src/stores/import-status.ts")'))()
    useImportStatusStore.getState().attachSession({ sessionId: id, filename: 'original.txt', totalChunks: 1, phase: 'failed' })
  }, f.id)
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载原文件', exact: true }).click()
  const download = await downloaded
  expect(download.suggestedFilename()).toBe('original.txt')
  expect(await readFile((await download.path())!)).toEqual(Buffer.from('\uFEFF' + text, 'utf8'))
  await page.getByRole('button', { name: '完成', exact: true }).click()
  await page.getByRole('button', { name: '重新开始', exact: true }).click()
  await page.reload()
  const bytes = await page.evaluate(async id => {
    const { db } = await (new Function('return import("/storyforge/src/lib/db/schema.ts")'))()
    const source = await db.importFiles.get(id)
    return Array.from(new Uint8Array(await source.blob.arrayBuffer()))
  }, f.id)
  expect(Buffer.from(bytes)).toEqual(Buffer.from('\uFEFF' + text, 'utf8'))
  expect(posts).toBe(0)
})
