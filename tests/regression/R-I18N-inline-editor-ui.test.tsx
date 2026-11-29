import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { InlineInput, InlineTextarea } from '../../src/components/shared/InlineEdit'
import { CTextarea } from '../../src/components/shared/CompositionInput'
import * as pending from '../../src/lib/authoring/pending-edit-coordinator'
import { INPUT_AREA_STORAGE_KEY_V1, loadInputAreaBoxV1 } from '../../src/lib/input-area-layout'
import type { LocalSaveAckV1, LocalSaveContractV1, LocalSaveIntentV1 } from '../../src/lib/authoring/local-save-evidence'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { displayInlineEditor as t } from '../../src/i18n/inline-editor'
import { displayLocalSave } from '../../src/i18n/local-save'
import { displayInputArea as areaText } from '../../src/i18n/input-area'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const mounts: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = []
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('EDITOR_UI_FORBIDS_NETWORK_AND_MODEL') }))
  pending.resetPendingEditCoordinatorForTestsV1()
})
afterEach(async () => {
  for (const ui of mounts.splice(0)) { await act(async () => ui.root.unmount()); ui.host.remove() }
  pending.resetPendingEditCoordinatorForTestsV1(); expect(fetch).not.toHaveBeenCalled()
  localStorage.removeItem(INPUT_AREA_STORAGE_KEY_V1); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function language(locale: LangCode) { await act(async () => { await changeLanguage(locale) }) }
async function mount(node: React.ReactNode) {
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); mounts.push({ host, root })
  await act(async () => root.render(node)); return { host, root }
}
async function edit(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => { const prototype = input.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype; Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })) })
}
const raw = '作者 {instruction} $& <script> 👩🏽‍🚀 e\u0301　 '
const button = (host: HTMLElement, label: string) => {
  const result = [...host.querySelectorAll('button')].find(node => node.textContent === label)
  if (!result) throw Error('MISSING_EDITOR_CONTROL: ' + label)
  return result
}
for (const [name, Component] of [['input', InlineInput], ['textarea', InlineTextarea]] as const) {
  it.each(SUPPORTED_LOCALES)(`%s keeps a pending ${name} save on its original draft/writer and displays a delayed failure in the current language without a hidden retry`, async locale => {
    let reject!: (cause: unknown) => void
    const gate = new Promise<void>((_resolve, no) => { reject = no }), save = vi.fn((_value: string) => gate), laterSave = vi.fn(async () => undefined)
    const registered = vi.spyOn(pending, 'registerPendingDraftFlusherV1')
    const ui = await mount(<Component value={raw} onChange={save} />)
    await act(async () => ui.host.querySelector<HTMLElement>('.cursor-text')!.click())
    const input = ui.host.querySelector<HTMLInputElement | HTMLTextAreaElement>('input,textarea')!
    await edit(input, raw + '编辑'); input.setSelectionRange(2, 5)
    let flush!: ReturnType<typeof pending.flushPendingEditsV1>
    await act(async () => { flush = pending.flushPendingEditsV1(); void flush.catch(() => undefined); await Promise.resolve(); await Promise.resolve() })
    expect(save).toHaveBeenCalledExactlyOnceWith(raw + '编辑')
    const selection = [input.selectionStart, input.selectionEnd]
    await language(locale)
    await act(async () => ui.root.render(<Component value="LATE_EXTERNAL_SOURCE" onChange={laterSave} />))
    expect(ui.host.querySelector('input,textarea')).toBe(input); expect(input.value).toBe(raw + '编辑')
    expect([input.selectionStart, input.selectionEnd]).toEqual(selection); expect(registered).toHaveBeenCalledTimes(1)
    const diagnostic = 'Opaque 原始存储诊断 {reason} $& <script>'
    await act(async () => { reject(new Error(diagnostic)); await expect(flush).rejects.toThrow(diagnostic) })
    expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'notSaved', { reason: displayLocalSave(locale, 'saveIncomplete') }))
    const pre = ui.host.querySelector('[data-i18n-original-diagnostic=inline-editor]')!
    expect(pre.textContent).toBe(diagnostic); expect(pre.closest('details')!.open).toBe(false); expect(ui.host.querySelector('script')).toBeNull()
    const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
    await language(next)
    expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(next, 'notSaved', { reason: displayLocalSave(next, 'saveIncomplete') }))
    expect(ui.host.querySelector('input,textarea')).toBe(input); expect(input.value).toBe(raw + '编辑')
    expect(save).toHaveBeenCalledOnce(); expect(laterSave).not.toHaveBeenCalled()
    save.mockResolvedValueOnce(undefined)
    await act(async () => button(ui.host, t(next, 'retrySave')).click())
    expect(save.mock.calls.map(args => args[0])).toEqual([raw + '编辑', raw + '编辑']); expect(laterSave).not.toHaveBeenCalled()
    expect(ui.host.querySelector('input,textarea')).toBeNull()
    await act(async () => ui.root.render(<Component value="" onChange={laterSave} />))
    expect(ui.host.textContent).toBe(t(next, 'clickToEdit')); expect(laterSave).not.toHaveBeenCalled()
  })
}

it('retains a failed edit and blocks Escape even when the original Error message is empty', async () => {
  const cause = new Error(''), save = vi.fn(async () => { throw cause })
  const ui = await mount(<InlineInput value={raw} onChange={save} />)
  await act(async () => ui.host.querySelector<HTMLElement>('.cursor-text')!.click())
  const input = ui.host.querySelector('input')!; await edit(input, raw + '唯一未保存输入')
  await act(async () => { await expect(pending.flushPendingEditsV1()).rejects.toThrow('作者编辑保存失败') })
  await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  expect(ui.host.querySelector('input')).toBe(input); expect(input.value).toBe(raw + '唯一未保存输入')
  expect(ui.host.querySelector('[role=alert]')).toBeTruthy(); expect(save).toHaveBeenCalledOnce()
})

const identity = { projectId: 1, worldId: 2, workId: 3, worldGroupId: null, table: 'worldviews' as const, field: 'worldStructure' as const }
const contract = (): LocalSaveContractV1 => ({ identity, witness: { version: 1, source: 'database-read', identity, recordId: 4, resourceUid: 'uid1', present: true, value: raw, valueHash: 'old-hash', confirmedAt: 1 } })
it.each(SUPPORTED_LOCALES)('%s keeps IME and finite missing-ack refusal native while requiring the same matching save witness on explicit retry', async locale => {
  const source = contract(), copy = structuredClone(source)
  const save = vi.fn(async (_value: string, _intent?: LocalSaveIntentV1): Promise<void | LocalSaveAckV1> => undefined)
  const ui = await mount(<InlineInput value={raw} onChange={save} localSave={source} label="Original field label" />)
  await act(async () => ui.host.querySelector<HTMLElement>('.cursor-text')!.click())
  const input = ui.host.querySelector('input')!; await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await edit(input, raw + '输入'); input.setSelectionRange(1, 3)
  await language(locale)
  expect(ui.host.querySelector('input')).toBe(input); expect(document.activeElement).toBe(input); expect(input.value).toBe(raw + '输入')
  expect([input.selectionStart, input.selectionEnd]).toEqual([1, 3])
  await act(async () => { await expect(pending.flushPendingEditsV1()).rejects.toThrow('输入法仍在组合文字') })
  expect(save).not.toHaveBeenCalled()
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await act(async () => { await expect(pending.flushPendingEditsV1()).rejects.toThrow('没有匹配当前编辑的本机保存凭据') })
  expect(ui.host.querySelector('[data-local-save-status]')!.getAttribute('data-local-save-status')).toBe('failed')
  expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'notSaved', { reason: displayLocalSave(locale, 'inlineMismatchedWitness') }))
  expect(ui.host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
  expect(save).toHaveBeenCalledOnce(); expect(source).toEqual(copy)
  save.mockImplementationOnce(async (value, intent) => ({ kind: 'natural-field-local-save-ack-v1', session: intent!.session, generation: intent!.generation, witness: { ...intent!.expected, source: 'committed-write', value, valueHash: 'new-hash' } }))
  await act(async () => button(ui.host, displayLocalSave(locale, 'retry')).click())
  expect(save).toHaveBeenCalledTimes(2); expect(save.mock.calls.every(args => args[0] === raw + '输入')).toBe(true)
  expect(ui.host.querySelector('input')).toBeNull(); expect(source).toEqual(copy)
})

it.each(SUPPORTED_LOCALES)('%s localizes corrupt-field recovery while proving exact original-value/draft leaves and never overwriting them', async locale => {
  const save = vi.fn(async () => undefined), ui = await mount(<InlineInput value={raw} onChange={save} />)
  await act(async () => ui.host.querySelector<HTMLElement>('.cursor-text')!.click()); await edit(ui.host.querySelector('input')!, raw + '保留草稿')
  const original = { 原始字段: raw, nested: [17, null] }, before = structuredClone(original)
  await act(async () => ui.root.render(<InlineInput value={original as unknown as string} onChange={save} />))
  await language(locale)
  expect(ui.host.querySelector('[role=alert]')!.textContent).toContain(t(locale, 'invalidValue'))
  expect(ui.host.querySelector('[data-i18n-original-value=inline-editor]')!.textContent).toBe(JSON.stringify(original, null, 2))
  expect(ui.host.querySelector('[data-i18n-original-draft=inline-editor]')!.textContent).toBe(raw + '保留草稿')
  expect(ui.host.querySelector('input')).toBeNull(); expect(save).not.toHaveBeenCalled(); expect(original).toEqual(before)
  const circular: { self?: unknown } = {}; circular.self = circular
  await act(async () => ui.root.render(<InlineInput value={circular as unknown as string} onChange={save} />))
  expect(ui.host.textContent).toContain(t(locale, 'unprintableValue')); expect(ui.host.querySelector('[data-i18n-original-value]')).toBeNull()
  expect(circular.self).toBe(circular); expect(save).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s translates size controls while preserving textarea/ref/selection/geometry/expanded controls/IME and stored layout authority', async locale => {
  const ref = createRef<HTMLTextAreaElement>(), changed = vi.fn(), ui = await mount(<CTextarea ref={ref} value={raw} onChange={changed} inputAreaLayout={{ enabled: true, preferenceKey: 'world.origin/original' }} />)
  const frame = ui.host.querySelector<HTMLElement>('[data-input-area-layout]')!
  Object.defineProperty(frame, 'clientWidth', { configurable: true, value: 600 }); frame.getBoundingClientRect = () => new DOMRect(0, 0, 600, 200)
  await act(async () => window.dispatchEvent(new Event('resize')))
  const textarea = ref.current!, handle = ui.host.querySelector<HTMLButtonElement>('[aria-expanded]')!
  await act(async () => { handle.click(); handle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); handle.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true })) })
  const nudge = button(ui.host, areaText('zh-CN', 'narrower')), stored = loadInputAreaBoxV1('world.origin/original'), before = localStorage.getItem(INPUT_AREA_STORAGE_KEY_V1), dimensions = textarea.getAttribute('style')
  textarea.focus(); textarea.setSelectionRange(2, 4)
  await language(locale)
  expect(ref.current).toBe(textarea); expect(document.activeElement).toBe(textarea); expect(textarea.value).toBe(raw)
  expect([textarea.selectionStart, textarea.selectionEnd]).toEqual([2, 4]); expect(textarea.getAttribute('style')).toBe(dimensions)
  expect(handle.getAttribute('aria-label')).toBe(areaText(locale, 'resizeLabel')); expect(handle.title).toBe(areaText(locale, 'resizeHelp')); expect(handle.getAttribute('aria-expanded')).toBe('true')
  expect(button(ui.host, areaText(locale, 'narrower'))).toBe(nudge)
  expect(loadInputAreaBoxV1('world.origin/original')).toEqual(stored); expect(localStorage.getItem(INPUT_AREA_STORAGE_KEY_V1)).toBe(before)
  await act(async () => textarea.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await language(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length])
  expect(ref.current).toBe(textarea); expect([...ui.host.querySelectorAll('button')].every(node => node.disabled)).toBe(true)
  expect(changed).not.toHaveBeenCalled(); expect(localStorage.getItem(INPUT_AREA_STORAGE_KEY_V1)).toBe(before)
  await act(async () => textarea.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
})
