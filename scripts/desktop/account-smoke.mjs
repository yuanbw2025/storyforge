/* global localStorage */
// Isolated acceptance fixture only; never included in the packaged application.
import { expect } from '@playwright/test'
/** @param {import('@playwright/test').BrowserContext} context */
export async function mockAccountService(context) {
  await context.route('https://accounts.storyforge-lab.com/account/client/**', route => route.fulfill({
    json: route.request().url().endsWith('/verify')
      ? { token: 'a'.repeat(43), userId: '36c67826-fcbb-43c7-9ad1-3b52ab709aa3', email: 'native@example.test' }
      : { accepted: true, cooldownSeconds: 60 },
  }))
}
/** @param {import('@playwright/test').Page} page */
export async function signInTestAccount(page, base = 'http://localhost:17831/storyforge/') {
  await mockAccountService(page.context())
  // Native runners can start in English; the downstream smoke uses Chinese labels.
  await page.evaluate(() => localStorage.setItem('sf_lang', 'zh-CN'))
  await page.goto(new URL('home/settings', base).href)
  const heading = page.getByRole('heading', { name: '邮箱登录，开始创作' })
  await expect(heading.or(page.getByRole('region', { name: '问题与故障反馈' }))).toBeVisible({ timeout: 60000 })
  if (!await heading.isVisible()) return // Older client or persisted signed-in session.
  await page.getByLabel('邮箱', { exact: true }).fill('native@example.test')
  await page.getByRole('button', { name: '发送验证码', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('验证码已申请')
  await page.getByLabel('邮件中的验证码').fill('12345678')
  await page.getByRole('button', { name: '验证并进入', exact: true }).click()
  await expect(heading).toHaveCount(0)
}
