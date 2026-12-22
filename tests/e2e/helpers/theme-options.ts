import type { Page } from '@playwright/test'

// Let Vite load the same localized catalog as the page, including its JSON resources.
export function readThemeOptions(page: Page) {
  return page.evaluate(async path => {
    const theme: typeof import('../../../src/lib/theme') = await import(path)
    return theme.THEME_OPTIONS
  }, '/storyforge/src/lib/theme.ts')
}
