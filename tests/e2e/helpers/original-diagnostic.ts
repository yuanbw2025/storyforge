import { expect, type Page } from '@playwright/test'

type Source = 'inline-editor' | 'toast' | 'quality-review' | 'master'

// The localized explanation and the original fault have separate UI surfaces.
// Open the matching disclosure as an author would, including after a reload.
export async function expectOriginalDiagnostic(page: Page, source: Source, expected: string | RegExp) {
  const selector = '[data-i18n-original-diagnostic="' + source + '"]'
  const details = page.locator('details').filter({
    has: page.locator(selector).filter({ hasText: expected }),
  }).last()
  const summary = details.locator(':scope > summary')
  await expect(summary).toBeVisible()
  if (source === 'inline-editor') {
    await expect(details.locator('..').getByRole('alert')).toContainText('未保存')
  }
  if (!await details.evaluate(element => (element as HTMLDetailsElement).open)) await summary.click()
  const diagnostic = details.locator(selector)
  await expect(diagnostic).toBeVisible()
  if (typeof expected === 'string') await expect(diagnostic).toHaveText(expected)
  else await expect(diagnostic).toContainText(expected)
}
