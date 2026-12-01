import { defineConfig } from '@playwright/test'
import base from './playwright.config'
export default defineConfig({ ...base, testMatch: '**/client-account.spec.ts', testIgnore: [],
  webServer: { ...base.webServer, env: { VITE_STORYFORGE_ACCOUNT_TEST_BYPASS: '0' } },
})
