import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang, changeLanguage, useTranslation } from '../../src/i18n'
import { displayLocalSave } from '../../src/i18n/local-save'
import { characterUiTranslator } from '../../src/i18n/character-ui'
import AcknowledgedTextField from '../../src/components/shared/AcknowledgedTextField'
import { flushPendingEditsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  resetPendingEditCoordinatorForTestsV1(); vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); resetPendingEditCoordinatorForTestsV1(); setLang('zh-CN')
  vi.restoreAllMocks(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/')
})
async function settled(check: () => void | Promise<void>) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); await check() })
}
async function edit(input: HTMLTextAreaElement | HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
it.each(SUPPORTED_LOCALES)('%s retains IME, an exact failure diagnostic and the original writer through a language switch and explicit retry', async locale => {
  await changeLanguage(locale)
  const diagnostic = new Error('原始保存诊断 e\u0301 😀'), writer = vi.fn(async (_value: string, _expected: unknown) => undefined)
    .mockRejectedValueOnce(diagnostic), replacement = vi.fn(async () => undefined)
  const Surface = ({ commit = writer }: { commit?: (value: string, expected: unknown) => Promise<void> }) => {
    const { lang } = useTranslation()
    return <AcknowledgedTextField label={characterUiTranslator(lang)('name')} value="Original value" onCommit={commit}/>
  }
  await act(async () => root.render(<Surface/>))
  const area = host.querySelector('textarea')!
  await edit(area, 'Captured author start')
  area.focus(); await act(async () => area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(area, 'Exact author draft e\u0301 😀'); area.focus(); area.setSelectionRange(1, 8)
  const next = locale === 'fr' ? 'de' : 'fr'
  await act(async () => changeLanguage(next))
  await act(async () => root.render(<Surface commit={replacement}/>))
  expect(host.querySelector('textarea')).toBe(area); expect(area.value).toBe('Exact author draft e\u0301 😀')
  expect(document.activeElement).toBe(area); expect([area.selectionStart, area.selectionEnd]).toEqual([1, 8])
  await act(async () => { await expect(flushPendingEditsV1()).rejects.toThrow() })
  expect(writer).not.toHaveBeenCalled(); expect(replacement).not.toHaveBeenCalled()
  await act(async () => {
    area.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
    await expect(flushPendingEditsV1()).rejects.toMatchObject({ failures: [diagnostic] })
  })
  await settled(() => expect(host.querySelector('[role="alert"]')).not.toBeNull())
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toContain(diagnostic.message)
  expect(host.querySelector('details')?.open).toBe(false)
  await act(async () => changeLanguage(locale))
  const label = characterUiTranslator(locale)('name'), retry = displayLocalSave(locale, 'ackRetry', { label })
  expect(host.textContent).toContain(retry)
  if (locale !== 'zh-CN') {
    const copy = host.cloneNode(true) as HTMLElement
    copy.querySelectorAll('textarea,[data-i18n-original-diagnostic]').forEach(node => node.remove())
    expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  expect(writer).toHaveBeenCalledTimes(1)
  await act(async () => [...host.querySelectorAll('button')].find(node => node.textContent === retry)!.click())
  await settled(() => expect(host.querySelector('[role="alert"]')).toBeNull())
  expect(writer).toHaveBeenCalledTimes(2); expect(replacement).not.toHaveBeenCalled()
  expect(writer.mock.calls[1]).toEqual(['Exact author draft e\u0301 😀', 'Original value'])
})
it.each(SUPPORTED_LOCALES)('%s gives a native blocking error for a corrupt source without coercing or committing it', async locale => {
  await changeLanguage(locale); const commit = vi.fn()
  await act(async () => root.render(<AcknowledgedTextField label={characterUiTranslator(locale)('name')} value={{ original: '原始数据' }} onCommit={commit}/>))
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(displayLocalSave(locale, 'ackInvalidFormat', { label: characterUiTranslator(locale)('name') }))
  expect(host.querySelector('textarea,input')).toBeNull(); expect(commit).not.toHaveBeenCalled()
})
it.each([new Error(''), null, undefined, false, 0])('retains an explicit retry when the original writer rejects with an empty or falsy cause (%s)', async cause => {
  await changeLanguage('en'); const writer = vi.fn(async () => undefined).mockRejectedValueOnce(cause)
  await act(async () => root.render(<AcknowledgedTextField label="Name" value="" onCommit={writer}/>))
  await edit(host.querySelector('textarea')!, 'Original author text')
  await act(async () => { try { await flushPendingEditsV1() } catch { /* original rejection is intentionally retained */ } })
  expect(host.textContent).toContain(displayLocalSave('en', 'ackFailed'))
  const retry = [...host.querySelectorAll('button')].find(node => node.textContent === displayLocalSave('en', 'ackRetry', { label: 'Name' }))!
  expect(retry).toBeTruthy()
  await act(async () => retry.click())
  await settled(() => expect(host.querySelector('[role="alert"]')).toBeNull())
  expect(writer).toHaveBeenCalledTimes(2)
})
