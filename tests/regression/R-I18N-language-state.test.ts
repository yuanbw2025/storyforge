import { describe, expect, it, vi } from 'vitest'
import { matchLocale, resolveInitialLocale, selectableLocales, SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { createLanguageController } from '../../src/i18n/state'
import { compareDisplayText, formatCurrency, formatDate, formatNumber } from '../../src/i18n/format'

function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((done, fail) => { resolve = done; reject = fail })
  return { promise, resolve, reject }
}

describe('locale matching and readiness', () => {
  it.each([['en-US', 'en'], ['fr-CA', 'fr'], ['de_AT', 'de'], ['it-CH', 'it'], ['es-MX', 'es'], ['zh-Hans-CN', 'zh-CN']] as const)('matches %s to %s', (input, locale) => {
    expect(matchLocale(input)).toBe(locale)
  })
  it('uses saved choice, browser preference order and the available fallback in that order', () => {
    expect(resolveInitialLocale({ saved: 'fr-CA', browserLanguages: ['de'], available: SUPPORTED_LOCALES })).toBe('fr')
    expect(resolveInitialLocale({ saved: 'broken-$', browserLanguages: ['pt-BR', 'de-AT', 'en'], available: SUPPORTED_LOCALES })).toBe('de')
    expect(resolveInitialLocale({ browserLanguages: ['pt-BR'], available: SUPPORTED_LOCALES })).toBe('en')
    expect(() => resolveInitialLocale({ available: [] })).toThrow('I18N_NO_AVAILABLE_LOCALE')
  })
  it('offers all six languages and honors an explicit choice over the device locale', () => {
    expect(selectableLocales().map(locale => locale.code)).toEqual(['zh-CN', 'en', 'fr', 'de', 'it', 'es'])
    for (const saved of SUPPORTED_LOCALES) {
      expect(resolveInitialLocale({ saved, browserLanguages: ['en-US'] })).toBe(saved)
    }
    expect(resolveInitialLocale({ browserLanguages: ['fr-CA'] })).toBe('fr')
    expect(resolveInitialLocale({ saved: 'fr', browserLanguages: ['en-US'], available: ['zh-CN'] })).toBe('zh-CN')
  })
})

describe('atomic language changes', () => {
  it('checks external authority before native synchronization and again before committing', async () => {
    const persist = vi.fn()
    const onCommit = vi.fn()
    let authorized = false
    const beforeCommit = vi.fn(async (_locale: string, isCurrent: () => boolean) => {
      expect(isCurrent()).toBe(true)
      authorized = false
      expect(isCurrent()).toBe(false)
    })
    const controller = createLanguageController({
      initialLocale: 'zh-CN', prepare: async () => {}, beforeCommit, persist, onCommit,
    })
    expect(await controller.changeLanguage('en', true, () => authorized)).toBe(false)
    expect(beforeCommit).not.toHaveBeenCalled()
    authorized = true
    expect(await controller.changeLanguage('en', true, () => authorized)).toBe(false)
    expect(beforeCommit).toHaveBeenCalledTimes(1)
    expect(controller.getLang()).toBe('zh-CN')
    expect(persist).not.toHaveBeenCalled()
    expect(onCommit).not.toHaveBeenCalled()
  })

  it('does not send a stale prepared language to the native client and suppresses an obsolete native failure', async () => {
    const source = deferred()
    const native = vi.fn(async (_locale: string) => {})
    const controller = createLanguageController({ initialLocale: 'en', prepare: locale => locale === 'fr' ? source.promise : Promise.resolve(), beforeCommit: native })
    const first = controller.changeLanguage('fr')
    await controller.changeLanguage('de')
    source.resolve()
    expect(await first).toBe(false)
    expect(native.mock.calls.map(call => call[0])).toEqual(['de'])
    expect(controller.getLang()).toBe('de')

    const waiting = deferred()
    const second = createLanguageController({ initialLocale: 'en', prepare: async () => {}, beforeCommit: locale => locale === 'fr' ? waiting.promise : Promise.resolve() })
    const obsolete = second.changeLanguage('fr')
    await Promise.resolve()
    await second.changeLanguage('de')
    waiting.reject(new Error('obsolete native failure'))
    expect(await obsolete).toBe(false)
    expect(second.getLang()).toBe('de')
  })
  it('does not publish or persist before preparation and preserves the previous language on failure', async () => {
    const load = deferred()
    const persist = vi.fn()
    const observer = vi.fn()
    const controller = createLanguageController({ initialLocale: 'zh-CN', prepare: () => load.promise, persist })
    controller.subscribe(observer)
    const change = controller.changeLanguage('fr')
    expect(controller.getLang()).toBe('zh-CN')
    expect(persist).not.toHaveBeenCalled()
    load.reject(new Error('unavailable resource'))
    await expect(change).rejects.toThrow('unavailable resource')
    expect(controller.getLang()).toBe('zh-CN')
    expect(observer).not.toHaveBeenCalled()
    expect(persist).not.toHaveBeenCalled()
    expect(() => controller.setLang('fr')).toThrow('I18N_LOCALE_NOT_PREPARED')
  })
  it('keeps the last request when responses arrive out of order', async () => {
    const slow = deferred()
    const fast = deferred()
    const persist = vi.fn()
    const controller = createLanguageController({ initialLocale: 'zh-CN', prepare: locale => locale === 'fr' ? slow.promise : fast.promise, persist })
    const first = controller.changeLanguage('fr')
    const second = controller.changeLanguage('de')
    fast.resolve()
    await expect(second).resolves.toBe(true)
    slow.resolve()
    await expect(first).resolves.toBe(false)
    expect(controller.getLang()).toBe('de')
    expect(persist.mock.calls).toEqual([['de']])
  })
  it('ignores an obsolete failed load after a newer selection succeeded', async () => {
    const obsolete = deferred()
    const controller = createLanguageController({ initialLocale: 'zh-CN', prepare: locale => locale === 'fr' ? obsolete.promise : Promise.resolve() })
    const first = controller.changeLanguage('fr')
    await controller.changeLanguage('es')
    obsolete.reject(new Error('old request failed'))
    await expect(first).resolves.toBe(false)
    expect(controller.getLang()).toBe('es')
  })
  it('supports prepared synchronous changes, unsubscribing, restricted storage and cross-tab non-persistence', async () => {
    const persist = vi.fn(() => { throw new Error('storage blocked') })
    const controller = createLanguageController({ initialLocale: 'zh-CN', preparedLocales: ['en'], prepare: async () => {}, persist })
    const observer = vi.fn()
    const unsubscribe = controller.subscribe(observer)
    controller.setLang('en')
    expect(observer).toHaveBeenCalledTimes(1)
    expect(controller.getLang()).toBe('en')
    unsubscribe()
    await controller.changeLanguage('fr', false)
    expect(controller.getLang()).toBe('fr')
    expect(observer).toHaveBeenCalledTimes(1)
    expect(persist).toHaveBeenCalledTimes(1)
  })
})

it('formats display numbers, dates, currency and natural-order collation', () => {
  expect(formatNumber('de', 1234.5)).toBe('1.234,5')
  expect(formatNumber('fr', 1234.5).replace(/\s/g, '')).toBe('1234,5')
  expect(formatCurrency('de', 12.5, 'EUR').replace(/\s/g, '')).toBe('12,50€')
  const stamp = Date.UTC(2026, 0, 2)
  expect(formatDate('fr', stamp, { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' })).toBe('02/01/2026')
  expect(compareDisplayText('fr', 'chapitre 2', 'chapitre 10')).toBeLessThan(0)
})
