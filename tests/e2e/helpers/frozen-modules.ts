import type { Page } from '@playwright/test'

// Keep each real navigation and reload. Reuse only immutable local modules
// inside this test's isolated browser context, never page or IndexedDB state.
export async function reuseFrozenModules(page: Page) {
  if (process.env.PLAYWRIGHT_FROZEN_WORKSPACE !== '1') return
  await page.evaluate(async () => {
    if (location.hostname !== '127.0.0.1' && location.hostname !== 'sfqa004.localhost') throw new Error('Expected an isolated loopback snapshot')
    await navigator.serviceWorker.register('/storyforge/frozen-fixture-modules.js')
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }))
    }
  })
}
