import { defineConfig } from '@playwright/test'

// Run packaged account and support checks against the real portable build.
// Two account tests also import TS fixtures and use the Vite-only stdio bridge.
process.env.PLAYWRIGHT_PRODUCTION_PREVIEW = '1'
const portable = 'http://127.0.0.1:4182/storyforge/'
const source = 'http://127.0.0.1:4183/storyforge/'
const sourceAccount = /@source-account\b/
export default defineConfig({
  testDir: './tests/e2e', testMatch: ['client-support.spec.ts', 'client-account.spec.ts'], workers: 1,
  use: { locale: 'zh-CN', trace: 'retain-on-failure', ...(process.env.PLAYWRIGHT_USE_SYSTEM_CHROME === '1' ? { channel: 'chrome' } : {}) },
  projects: [
    { name: 'portable', grepInvert: sourceAccount, use: { baseURL: portable } },
    { name: 'source-account', grep: sourceAccount, use: { baseURL: source } },
  ],
  webServer: [
    { command: 'npm run preview -- --host 127.0.0.1 --port 4182 --strictPort --outDir dist', url: portable, reuseExistingServer: false, timeout: 120000 },
    {
      // HTML is served before Vite has transformed its entry. Start that work
      // while the portable checks run, before the first source account login.
      command: 'node scripts/serve-e2e-snapshot.mjs --port 4183', url: source + 'src/main.tsx', reuseExistingServer: false, timeout: 120000,
      env: { VITE_STORYFORGE_ACCOUNT_TEST_BYPASS: '0', STORYFORGE_LOCAL_ACCOUNT_DISABLED: '1' },
    },
  ],
})
