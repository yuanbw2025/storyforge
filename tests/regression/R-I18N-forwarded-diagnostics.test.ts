import { afterEach, beforeEach, expect, it } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { NarrativeContractErrorV1, objectV1, textV1 } from '../../src/lib/narrative-domain/json'

const originalUrl = location.href
beforeEach(async () => { history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage('en') })
afterEach(() => { setLang('zh-CN'); history.replaceState(null, '', originalUrl) })

it('retains one typed rejection while resources and existing UI rendering switch languages', async () => {
  let failure: NarrativeContractErrorV1 | undefined
  try { objectV1({ value: textV1 })({ extra: 'Author 原文 {keep} 😀' }, 'payload') }
  catch (error) { failure = error as NarrativeContractErrorV1 }
  expect(failure).toBeInstanceOf(NarrativeContractErrorV1)
  expect(failure!.code).toBe('exact-keys')
  const raw = failure!.message, json = JSON.stringify(failure)
  expect(raw).toBe('[narrative-ir:exact-keys] payload 缺少字段或含额外字段')
  const native = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const value = failure!.formatNative(locale)
    expect(value.startsWith('[narrative-ir:exact-keys] ')).toBe(true)
    expect(value).toContain('payload')
    if (locale === 'zh-CN') expect(value).toBe(raw)
    else expect(value).not.toMatch(/\p{Script=Han}/u)
    native.add(value)
  }
  expect(native.size).toBe(6)
  const held = preserveProjectUiMessage(failure, raw), display = renderProjectUiMessage(held)
  expect(held).toBe(failure); expect(display()).toBe(failure!.formatNative('en'))
  await changeLanguage('fr'); expect(display()).toBe(failure!.formatNative('fr'))
  expect(failure!.message).toBe(raw); expect(JSON.stringify(failure)).toBe(json)
})

it('keeps unknown author diagnostics verbatim and accepts valid multilingual content', () => {
  const author = 'Author 原文 {keep} 😀', error = new NarrativeContractErrorV1('external', author)
  expect(error.formatNative('en')).toBe('[narrative-ir:external] ' + author)
  expect(error.formatNative('fr')).toBe(error.message)
  const value = { value: author }
  expect(objectV1({ value: textV1 })(value, 'payload')).toEqual(value)
})
