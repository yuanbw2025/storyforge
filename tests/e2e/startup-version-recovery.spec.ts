import { expect, test } from '@playwright/test'

test('an incompatible library stays intact across an explicit startup retry', async ({ page }) => {
  // Prepare the isolated origin before StoryForge or its migrations can start.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => route.abort())
  await page.goto('./brand/xuanxiang-mark.svg')
  const futureVersion = 1_000_000
  const work = { id: 1, title: 'Untouched future work', extension: { draft: true } }
  await page.evaluate(({ version, row }) => new Promise<void>((resolve, reject) => {
    localStorage.setItem('sf_lang', 'zh-CN')
    const request = indexedDB.open('storyforge-core', version)
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () => request.result.createObjectStore('works', { keyPath: 'id' }).add(row)
    request.onsuccess = () => { request.result.close(); resolve() }
  }), { version: futureVersion, row: work })

  await page.goto('./')
  const alert = page.locator('main[role="alert"]')
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) {
      await Promise.all([page.waitForEvent('load'), alert.getByRole('button', { name: '重新加载' }).click()])
    }
    // entry.ts loads the application asynchronously after document load.
    await page.locator('#root > *').first().waitFor({ state: 'attached' })
    await expect(alert.locator('pre')).toContainText('[schema] 只支持当前 schema')
    await expect(alert.locator('p').first()).toContainText('请勿清除')
    await expect(alert.locator('p').first()).toContainText('上次成功打开')
    const readback = await page.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.open('storyforge-core')
      request.onupgradeneeded = () => request.transaction?.abort()
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const read = db.transaction('works').objectStore('works').get(1)
        read.onerror = () => reject(read.error)
        read.onsuccess = () => { resolve({ version: db.version, tables: Array.from(db.objectStoreNames), row: read.result }); db.close() }
      }
    }))
    expect(readback).toEqual({ version: futureVersion, tables: ['works'], row: work })
  }
})
