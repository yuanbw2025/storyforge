import { afterEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage, getLang, initializeLanguage, setLang, subscribeLanguage, subscribeTranslationIssues, t } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { createTranslator, translate, translateForDisplay, validateMessageCatalogs } from '../../src/i18n/core'
import { CORE_CATALOGS } from '../../src/i18n/resources'
import type { MessageCatalog, MessageKey } from '../../src/i18n/types'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'

afterEach(() => { vi.restoreAllMocks(); setLang('zh-CN') })

describe('six-language message contract', () => {
  it('rejects programmatic switching to an unsupported language', async () => {
    expect(() => setLang('xx' as LangCode)).toThrow('[I18N_UNSUPPORTED_LOCALE]')
    await expect(changeLanguage('xx' as LangCode)).rejects.toThrow('[I18N_UNSUPPORTED_LOCALE]')
    expect(getLang()).toBe('zh-CN')
  })
  it('has matching message shapes, named parameters and explicit plural leaves', () => {
    expect(validateMessageCatalogs(CORE_CATALOGS, SUPPORTED_LOCALES)).toEqual([])
  })

  it('synchronizes public languages across tabs without writing back or admitting an unknown locale', async ({ onTestFinished }) => {
    initializeLanguage()
    const persist = vi.spyOn(Storage.prototype, 'setItem')
    const switchInOtherTab = (newValue: LangCode) => new Promise<LangCode>((resolve, reject) => {
      const stopWatchingLanguage = subscribeLanguage(() => {
        stopWatchingLanguage()
        stopWatchingIssues()
        resolve(getLang())
      })
      const stopWatchingIssues = subscribeTranslationIssues(reject)
      onTestFinished(() => {
        stopWatchingLanguage()
        stopWatchingIssues()
      })
      window.dispatchEvent(new StorageEvent('storage', { key: 'sf_lang', newValue, storageArea: localStorage }))
    })
    await expect(switchInOtherTab('fr')).resolves.toBe('fr')
    expect(persist).not.toHaveBeenCalled()
    await expect(switchInOtherTab('en')).resolves.toBe('en')
    window.dispatchEvent(new StorageEvent('storage', { key: 'sf_lang', newValue: 'xx', storageArea: localStorage }))
    await Promise.resolve()
    expect(getLang()).toBe('en')
    expect(persist).not.toHaveBeenCalled()
  })

  it.each([
    ['zh-CN', '保存'], ['en', 'Save'], ['fr', 'Enregistrer'],
    ['de', 'Speichern'], ['it', 'Salva'], ['es', 'Guardar'],
  ] as const)('selects %s without a second language setting', async (locale, expected) => {
    expect(await changeLanguage(locale)).toBe(true)
    expect(getLang()).toBe(locale)
    expect(t('common.save')).toBe(expected)
    expect(document.documentElement.lang).toBe(locale)
    expect(localStorage.getItem('sf_lang')).toBe(locale)
  })

  it('keeps regular nodes named other distinct from plural message leaves', () => {
    expect(translate('en', 'settings.other')).toBe('Other')
    expect(translate('de', 'common.itemCount', { count: 1 })).toBe('1 Eintrag')
    expect(translate('de', 'common.itemCount', { count: 2 })).toBe('2 Einträge')
    expect(translate('fr', 'common.wordCount', { count: 0 })).toBe('0 mot')
    expect(translate('fr', 'common.wordCount', { count: 2 })).toBe('2 mots')
    expect(translate('zh-CN', 'common.characterCount', { count: 2 })).toBe('2 字符')
  })

  it('interpolates the full sentence and keeps author values intact', () => {
    const params = Object.freeze({ title: '<author text>' })
    expect(translate('fr', 'nav.pageNavigation', params)).toBe('Navigation : <author text>')
    expect(params.title).toBe('<author text>')
  })

  it('supports literal JSON braces without reinterpreting author text as another template', () => {
    const text = 'JSON: {{"title": "{title}"}}'
    expect(messageParameters(text)).toEqual(['title'])
    expect(formatMessage('en', 'example', text, { title: '{author text}' })).toBe('JSON: {"title": "{author text}"}')
    expect(formatMessage('en', 'example', '{{{{name}}}}')).toBe('{{name}}')
    expect(() => formatMessage('en', 'example', '{unclosed')).toThrow('[I18N_INVALID_MESSAGE]')
  })

  it('blocks missing keys and resources instead of falling back to Chinese or a naked key', () => {
    const missing = 'common.nonexistent' as MessageKey
    expect(() => translate('en', missing)).toThrow('[I18N_MISSING_MESSAGE]')
    const resolve = createTranslator({ 'zh-CN': CORE_CATALOGS['zh-CN'] })
    expect(() => resolve('fr', 'common.save')).toThrow('[I18N_MISSING_RESOURCE]')
    const inherited = createTranslator(Object.create({ en: CORE_CATALOGS.en }) as Partial<Record<LangCode, MessageCatalog>>)
    expect(() => inherited('en', 'common.save')).toThrow('[I18N_MISSING_RESOURCE]')
    expect(() => translate('xx' as LangCode, 'common.save')).toThrow('[I18N_UNSUPPORTED_LOCALE]')
  })

  it.each(['en', 'fr', 'de', 'it', 'es'] as const)('shows a %s emergency message and reports the fault', locale => {
    const resolve = createTranslator({ 'zh-CN': CORE_CATALOGS['zh-CN'] })
    const onIssue = vi.fn()
    const text = translateForDisplay(locale, 'common.save', undefined, { resolve, onIssue })
    expect(text).toBe(CORE_CATALOGS[locale].common.unavailable)
    expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(text).not.toContain('common.save')
    expect(onIssue).toHaveBeenCalledWith(expect.objectContaining({ code: 'I18N_MISSING_RESOURCE', locale }))
    expect(() => translateForDisplay(locale, 'common.save', undefined, { strict: true, resolve })).toThrow()
  })

  it('does not use a Chinese string when one foreign key disappears', () => {
    const french = structuredClone(CORE_CATALOGS.fr) as unknown as Record<string, Record<string, unknown>>
    delete french.common.cancel
    const resolve = createTranslator({ ...CORE_CATALOGS, fr: french as unknown as MessageCatalog })
    expect(() => resolve('fr', 'common.cancel')).toThrow('[I18N_MISSING_MESSAGE]')
    expect(translateForDisplay('fr', 'common.cancel', undefined, { resolve })).toBe(CORE_CATALOGS.fr.common.unavailable)
  })

  it('rejects missing, extra, invalid and non-finite parameters without exposing their values', () => {
    expect(() => translate('en', 'nav.pageNavigation')).toThrow('[I18N_MISSING_PARAMETER]')
    expect(() => translate('en', 'common.save', { secret: 'private' })).toThrow('[I18N_UNEXPECTED_PARAMETER]')
    for (const count of [NaN, Infinity]) expect(() => translate('en', 'common.itemCount', { count })).toThrow('[I18N_INVALID_COUNT]')
    expect(() => translate('en', 'common.itemCount', { count: '2' })).toThrow('[I18N_INVALID_COUNT]')
    try { translate('en', 'common.save', { secret: 'private' }) } catch (error) {
      expect(String(error)).not.toContain('private')
    }
  })
})
