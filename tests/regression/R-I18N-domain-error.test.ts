import { afterEach, expect, it, vi } from 'vitest'
import { LocalizedDomainError } from '../../src/i18n/domain-error'
import { translate } from '../../src/i18n/core'
import { MessageContractError } from '../../src/i18n/message-contract.mjs'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from '../../src/i18n/author-save'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'

class DomainFailure extends LocalizedDomainError {
  formatNative(locale: LangCode) { return translate(locale, 'common.unavailable') }
}
afterEach(() => vi.unstubAllEnvs())
it.each(SUPPORTED_LOCALES)('%s projects a domain-owned identity at existing consumers and preserves only explicit external diagnostics', locale => {
  const external = new Error('Exact external 原始诊断 {key} $& 👩🏽‍🚀'), error = new DomainFailure('Exact legacy 原文\r\n  ', external)
  expect(error.message).toBe('Exact legacy 原文\r\n  '); expect(error.name).toBe('Error')
  expect(Object.keys(error)).toEqual([]); expect(JSON.stringify(error)).toBe('{}')
  expect(isKnownAuthorSaveFailure(error)).toBe(true)
  expect(authorSaveFailureText(locale, error)).toBe(translate(locale, 'common.unavailable'))
  expect(historyUIFailureText(locale, { cause: error, fallback: 'operationFailed' })).toBe(translate(locale, 'common.unavailable'))
  expect(authorSaveOriginalDiagnostic(error)).toBe(external.message)
  expect(historyUIOriginalDiagnostic({ cause: error, fallback: 'operationFailed' })).toBe(external.message)
  expect(authorSaveOriginalDiagnostic(new DomainFailure(error.message))).toBeUndefined()
  expect(isKnownAuthorSaveFailure(new Error(error.message))).toBe(false)
  expect(Object.getOwnPropertyDescriptor(error, 'diagnostic')).toMatchObject({ enumerable: false, writable: false })
  expect(Reflect.set(error, 'diagnostic', 'replacement')).toBe(false)
})
it('uses the existing same-language failure policy if a domain formatter cannot render', () => {
  class BrokenDomain extends LocalizedDomainError { formatNative(locale: LangCode): string { throw new MessageContractError('I18N_MISSING_MESSAGE', locale, 'test.missing') } }
  const error = new BrokenDomain('Original diagnostic 原文')
  vi.stubEnv('DEV', false)
  for (const locale of SUPPORTED_LOCALES) {
    const native = authorSaveFailureText(locale, error)
    expect(native).not.toContain('I18N_MISSING_MESSAGE')
    if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
  }
  vi.stubEnv('DEV', true)
  expect(() => authorSaveFailureText('en', error)).toThrow(MessageContractError)
})
