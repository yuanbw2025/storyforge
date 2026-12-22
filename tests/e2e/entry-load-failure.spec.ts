import { expect, test } from '@playwright/test'
import { wrapAccountEntry } from '../../scripts/local-account/bridge.mjs'
import emergency from '../../src/i18n/emergency.json' with { type: 'json' }

for (const wrapped of [false, true]) {
  test(`entry not downloaded: ${wrapped ? 'local account' : 'direct'} shows manual retry and recovers`, async ({ page }) => {
    const errors: string[] = []
    let attempts = 0, accounts = 0, modelRequests = 0
    page.on('pageerror', error => errors.push(error.name))
    page.on('request', request => {
      if (/\/(chat\/completions|responses)(?:\?|$)/.test(request.url())) modelRequests++
    })
    await page.route('https://**/*', route => route.abort())
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('sf_lang', 'fr')
        localStorage.setItem('sentinel', 'preserved')
        sessionStorage.setItem('seeded', 'yes')
      }
    })
    // Vite may reload during initial dependency optimization. Measure only
    // after the unmodified app is ready, as in bootstrap-module-recovery.
    await page.goto('./')
    await expect(page.locator('.home-hero')).toBeVisible({ timeout: 30000 })
    if (wrapped) {
      await page.route('**/storyforge/', async route => {
        const response = await route.fetch()
        await route.fulfill({ response, body: wrapAccountEntry(await response.text()) })
      })
      await page.route('**/local-account/v1/bootstrap.js', async route => {
        accounts++
        await route.fulfill({ contentType: 'text/javascript', body: 'export function initializeLocalAccount() {}' })
      })
    }
    await page.route(/\/src\/entry\.ts(?:\?.*)?$/, async route => {
      attempts++
      if (attempts === 1) return route.abort('internetdisconnected')
      await route.continue()
    })
    await page.goto('./')
    await expect(page.locator('#root')).toContainText(emergency.fr.bootstrap.failed)
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
    expect(attempts).toBe(1)
    expect(accounts).toBe(wrapped ? 1 : 0)
    expect(errors).toEqual([])
    await page.getByRole('button', { name: emergency.fr.bootstrap.reload, exact: true }).click()
    await expect(page.locator('.home-hero')).toBeVisible({ timeout: 30000 })
    await expect(page.locator('#root')).not.toContainText(emergency.fr.bootstrap.failed)
    expect(await page.evaluate(() => localStorage.getItem('sentinel'))).toBe('preserved')
    expect(attempts).toBe(2)
    expect(accounts).toBe(wrapped ? 2 : 0)
    expect(modelRequests).toBe(0)
    expect(errors).toEqual([])
  })
}

test('a missing static dependency allows repeated manual attempts without taking over the mounted app', async ({ page }) => {
  let attempts = 0
  await page.route('https://**/*', route => route.abort())
  await page.goto('./')
  await expect(page.locator('.home-hero')).toBeVisible({ timeout: 30000 })
  const dependency = /\/src\/i18n\/browser-locale\.ts(?:\?.*)?$/
  await page.route(dependency, async route => {
    attempts++
    return route.abort('internetdisconnected')
  })
  await page.goto('./')
  const retry = page.getByRole('button', { name: emergency['zh-CN'].bootstrap.reload, exact: true })
  await expect(retry).toBeVisible()
  expect(attempts).toBe(1)
  await retry.click()
  await expect.poll(() => attempts).toBe(2)
  await expect(retry).toBeVisible()
  await page.unroute(dependency)
  await retry.click()
  await expect(page.locator('.home-hero')).toBeVisible({ timeout: 30000 })
  await page.evaluate(() => {
    const unrelated = document.createElement('script')
    document.head.append(unrelated)
    unrelated.dispatchEvent(new Event('error'))
  })
  await expect(page.locator('.home-hero')).toBeVisible()
  await expect(retry).toHaveCount(0)
})
