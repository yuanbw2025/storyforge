import { defineConfig } from '@playwright/test'
import base from './playwright.config.js'
const server = base.webServer
if (!server || Array.isArray(server)) throw new Error('Account tests require one isolated web server')
export default defineConfig({ ...base, testMatch: '**/client-account.spec.ts', testIgnore: [],
  webServer: { ...server, env: { ...server.env, VITE_STORYFORGE_ACCOUNT_TEST_BYPASS: '0' } },
})
