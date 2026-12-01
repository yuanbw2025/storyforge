import type { Page } from '@playwright/test'
/** Synthetic authenticated state for unrelated production UI checks, isolated per test. */
export async function mockClientAccount(page: Page) {
  await page.route('https://accounts.storyforge-lab.com/account/client/**', route => route.fulfill({ json: { accepted: true } }))
  await page.addInitScript(() => localStorage.setItem('storyforge-client-account-v1:https://accounts.storyforge-lab.com', JSON.stringify({
    token: 'a'.repeat(43), userId: '36c67826-fcbb-43c7-9ad1-3b52ab709aa3', email: 'reader@example.test', verifiedAt: 1,
  })))
}
