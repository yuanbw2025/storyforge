import { defineConfig, devices } from '@playwright/test'

const configuredPort = Number(process.env.PLAYWRIGHT_PORT ?? 4178)
const port = Number.isInteger(configuredPort) && configuredPort > 0 ? configuredPort : 4178
const frozenWorkspace = process.env.PLAYWRIGHT_FROZEN_WORKSPACE === '1'
const productionPreview = process.env.PLAYWRIGHT_PRODUCTION_PREVIEW === '1'
const useSystemChrome = process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === '1'

export default defineConfig({
  testDir: './tests/e2e',
  testIgnore: ['**/client-account.spec.ts'],
  timeout: 60_000,
  // Shared CI runners need time to load lazy pages and restore saved IndexedDB
  // state after navigation or refresh; retain all visibility and state assertions.
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}/storyforge/`,
    // The existing authoring assertions use Simplified Chinese. Locale-specific
    // scenarios supply their own browser or application language.
    locale: 'zh-CN',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(useSystemChrome ? { channel: 'chrome' as const } : {}),
      },
    },
  ],
  webServer: {
    // Existing product tests exercise authoring with an isolated account fixture.
    // client-account.spec runs separately with this explicitly disabled.
    env: { VITE_STORYFORGE_ACCOUNT_TEST_BYPASS: process.env.PLAYWRIGHT_ACCOUNT_REQUIRED === '1' ? '0' : '1', STORYFORGE_LOCAL_ACCOUNT_DISABLED: '1' },
    command: productionPreview
      ? `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`
      : frozenWorkspace
      ? `node scripts/serve-e2e-snapshot.mjs --port ${port}`
      : `npm run dev -- --host 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}/storyforge/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
