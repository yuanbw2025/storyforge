import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import AIStreamOutput from '../../src/components/shared/AIStreamOutput'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { streamUITranslator } from '../../src/i18n/stream-ui'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { InspirationUIErrorV1 } from '../../src/i18n/inspiration-errors'
import { db } from '../../src/lib/db/schema'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { usePromptStore } from '../../src/stores/prompt'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'

prepareLanguageSwitches()

let root: Root, host: HTMLDivElement
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_STREAM_PRESENTATION_TEST') }))
  resetPendingEditCoordinatorForTestsV1(); await db.delete(); await db.open()
  usePromptStore.setState({ templates: [], loaded: true, initializationIssue: undefined })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  setLang('zh-CN'); resetPendingEditCoordinatorForTestsV1(); usePromptStore.setState({ templates: [], loaded: false })
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); db.close()
})
function systemText() {
  const copy = host.cloneNode(true) as HTMLElement
  for (const node of copy.querySelectorAll('[data-i18n-origin], [data-i18n-original-diagnostic]')) node.remove()
  return copy.textContent ?? ''
}

it.each(SUPPORTED_LOCALES)('%s renders stream/structured/finalizing/error states in the current language and retains original output and diagnostics', async locale => {
  setLang(locale)
  const t = streamUITranslator(locale), stop = vi.fn(), accept = vi.fn()
  const raw = 'ORIGINAL_MODEL 原文 😀'
  for (const props of [
    { output: '', isStreaming: false }, { output: '', isStreaming: true },
    { output: raw, isStreaming: true }, { output: '{"title":"ORIGINAL_MODEL 原文"}', isStreaming: false, isFinalizing: true },
    { output: '{"title":"ORIGINAL_MODEL 原文"}', isStreaming: false, acceptMode: 'preview' as const, onAccept: accept },
  ]) {
    await act(async () => root.render(<AIStreamOutput error={null} onStop={stop} {...props} />))
    if (locale !== 'zh-CN') expect(systemText()).not.toMatch(/\p{Script=Han}/u)
    expect(accept).not.toHaveBeenCalled()
    if (props.isFinalizing) expect(host.textContent).toContain(t('finalizing'))
  }
  await act(async () => root.render(<AIStreamOutput output={raw} isStreaming={false} error="ORIGINAL_DIAGNOSTIC 原文 Failed to fetch" onStop={stop} />))
  expect(host.querySelector('[data-i18n-original-diagnostic="master"]')?.textContent).toBe('ORIGINAL_DIAGNOSTIC 原文 Failed to fetch')
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('[data-i18n-origin="model-original"]')?.textContent).toBe(raw)
  expect(host.textContent).toContain(t('networkHelp'))
  if (locale !== 'zh-CN') expect(systemText()).not.toMatch(/\p{Script=Han}/u)
  const cause = new InspirationUIErrorV1('errorLibraryFull', { limit: 24 })
  await act(async () => root.render(<AIStreamOutput output={raw} isStreaming={false} error={cause.message} errorCause={cause} onStop={stop} />))
  expect(host.textContent).toContain(cause.formatNative(locale))
  expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
})

it('keeps an edited candidate, focus, selection and an unsettled save through language changes without an extra save or adoption', async () => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), save = vi.fn(async () => { await gate }), adopt = vi.fn()
  const props = { output: 'ORIGINAL_MODEL 原文', isStreaming: false, error: null, editable: true, onStop: vi.fn(), onSaveDraft: save, onAccept: adopt }
  await act(async () => root.render(<AIStreamOutput {...props} />))
  const input = host.querySelector('textarea')!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, 'AUTHOR_EDIT 原文 😀')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  input.focus(); input.setSelectionRange(3, 9)
  for (const locale of SUPPORTED_LOCALES) {
    act(() => setLang(locale))
    expect(host.querySelector('textarea')).toBe(input); expect(input.value).toBe('AUTHOR_EDIT 原文 😀')
    expect(document.activeElement).toBe(input); expect([input.selectionStart, input.selectionEnd]).toEqual([3, 9])
  }
  expect(save).not.toHaveBeenCalled(); expect(adopt).not.toHaveBeenCalled()
  const t = streamUITranslator('es')
  act(() => [...host.querySelectorAll('button')].find(button => button.textContent?.trim() === t('saveDraft'))!.click())
  await act(async () => { await Promise.resolve() })
  expect(save).toHaveBeenCalledOnce()
  act(() => setLang('fr'))
  expect(host.textContent).toContain(streamUITranslator('fr')('savingDraft'))
  await act(async () => { release(); await gate; await new Promise(resolve => setTimeout(resolve, 0)) })
  expect(save).toHaveBeenCalledWith('AUTHOR_EDIT 原文 😀'); expect(adopt).not.toHaveBeenCalled()
  expect(host.textContent).toContain(streamUITranslator('fr')('savedDraft'))
})

it.each(SUPPORTED_LOCALES)('%s marks an original example on the real raw template without writing the translated instructions back to the database', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const seed = SYSTEM_PROMPT_SEEDS.find(seed => seed.moduleKey === 'inspiration.reverse')!
  const initial = { ...seed, createdAt: 1, updatedAt: 1 }
  const id = await db.promptTemplates.add(initial)
  usePromptStore.setState({ templates: [{ ...initial, id }], loaded: true })
  const before = (await db.promptTemplates.get(id))!, native = resolveBuiltinPrompt(before, locale), output = 'ORIGINAL_EXAMPLE 原文 😀'
  setLang(locale)
  await act(async () => root.render(<AIStreamOutput output={output} isStreaming={false} error={null} onStop={vi.fn()} moduleKey="inspiration.reverse" />))
  act(() => [...host.querySelectorAll('button')].find(button => button.textContent?.trim() === streamUITranslator(locale)('good'))!.click())
  await vi.waitFor(async () => {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect((await db.promptTemplates.get(id))?.examples?.good?.[0].text).toBe(output)
  })
  const after = (await db.promptTemplates.get(id))!
  for (const key of ['systemPrompt', 'userPromptTemplate', 'name', 'description', 'assetId', 'moduleKey', 'isActive', 'scope'] as const) expect(after[key]).toEqual(before[key])
  expect(after.examples?.good?.[0]).toMatchObject({ text: output, rating: 5, source: 'user-marked' })
  expect(resolveBuiltinPrompt(after, locale).systemPrompt).toBe(native.systemPrompt)
})
