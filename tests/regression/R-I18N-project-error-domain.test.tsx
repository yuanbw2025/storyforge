import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {changeLanguage, setLang} from '../../src/i18n'
import {LocalizedDomainError} from '../../src/i18n/domain-error'
import {ProjectCopyError} from '../../src/i18n/project-copy-value'
import {characterInteractionFailureText} from '../../src/i18n/character-interaction'
import {shortNovelFailureTextV1} from '../../src/i18n/short-novel'
import {exampleFailureTextV1} from '../../src/i18n/examples'
import {contextPreviewFailureText} from '../../src/i18n/context-preview'
import {authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure} from '../../src/i18n/author-save'
import {comicFailureTextV1} from '../../src/i18n/comic-ui'
import {screenplayFailureTextV1} from '../../src/i18n/screenplay-ui'
import {motionFailureTextV1} from '../../src/i18n/motion-ui'
import {productProductionFailureDisplay} from '../../src/i18n/product-production'
import {ProductProductionNotice} from '../../src/components/product/ProductProductionNotice'

const originalUrl = location.href, author = 'Auteur 原文 {p0} 😀'
const legacy = author + ' 的树形便携身份/父引用未登记。'
const createError = () => new ProjectCopyError('/source_7cb290901d4f80d95b6ca148', legacy, {p0: author})
let host: HTMLDivElement, root: Root
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => {throw Error('NO_NETWORK')}))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals()
  setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})

it('preserves Error evidence while all existing domain adapters show the registered project explanation', () => {
  const params = {p0: author}, error = new ProjectCopyError('/source_7cb290901d4f80d95b6ca148', legacy, params), stack = error.stack, translated = error.formatNative('en')
  expect(error).toBeInstanceOf(Error); expect(error).toBeInstanceOf(LocalizedDomainError)
  expect(error.message).toBe(legacy); expect(String(error)).toBe('Error: ' + legacy)
  expect(Object.keys(error)).toEqual([]); expect(JSON.stringify(error)).toBe('{}')
  expect(translated).toContain(author); expect(translated.split(author).join('')).not.toMatch(/\p{Script=Han}/u)
  for (const render of [characterInteractionFailureText, shortNovelFailureTextV1, exampleFailureTextV1, contextPreviewFailureText,
    authorSaveFailureText, comicFailureTextV1, screenplayFailureTextV1, motionFailureTextV1]) expect(render('en', error)).toBe(translated)
  expect(productProductionFailureDisplay(error, 'en')).toBe(translated)
  expect(isKnownAuthorSaveFailure(error)).toBe(true); expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
  expect(error.stack).toBe(stack); expect(error.message).toBe(legacy); expect(params).toEqual({p0: author})
  const unknown = new Error(author)
  expect(isKnownAuthorSaveFailure(unknown)).toBe(false); expect(authorSaveOriginalDiagnostic(unknown)).toBe(author)
  expect(productProductionFailureDisplay(unknown, 'en')).not.toBe(translated); expect(unknown.message).toBe(author)
})

it('rerenders the same specific project error after switching settings and retains unknown original diagnostics separately', async () => {
  const error = createError()
  act(() => root.render(<ProductProductionNotice value={error} failure />))
  expect(host.textContent).toBe(error.formatNative('en')); expect(host.querySelector('details')).toBeNull()
  await act(async () => {await changeLanguage('fr')})
  expect(host.textContent).toBe(error.formatNative('fr')); expect(error.message).toBe(legacy)
  const unknown = new Error('Diagnostic auteur 原文 {p1}')
  act(() => root.render(<ProductProductionNotice value={unknown} failure />))
  expect(host.querySelector('pre')?.textContent).toBe(unknown.message)
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.firstChild?.textContent).not.toContain(legacy)
})
