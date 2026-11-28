import legacy from '../fixtures/i18n/markdown-ui-legacy-v1.json'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import * as pendingEdit from '../../src/lib/authoring/pending-edit-coordinator'
import { act, useState, useRef, useCallback } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { translateMarkdown as t, MarkdownDraftError, markdownLabelIdentity, markdownLabelText } from '../../src/i18n/markdown'
import MarkdownReadView from '../../src/components/shared/MarkdownReadView'
import MarkdownDraftField from '../../src/components/shared/MarkdownDraftField'
import { CTextarea } from '../../src/components/shared/CompositionInput'
import { flushPendingEditsV1, pendingEditDiagnosticsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const mounts: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = []
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
  resetPendingEditCoordinatorForTestsV1()
})
afterEach(async () => { for (const ui of mounts.splice(0)) { await act(async () => ui.root.unmount()); ui.host.remove() } expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1(); setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
function mount() { const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); const ui = { host, root }; mounts.push(ui); return ui }
function button(host: HTMLElement, label: string) { const found = [...host.querySelectorAll('button')].find(button => button.textContent === label); if (!found) throw Error('MISSING_MARKDOWN_BUTTON:'+label); return found }
async function click(host: HTMLElement, label: string) { await act(async () => button(host, label).click()) }
async function language(locale: typeof SUPPORTED_LOCALES[number]) { await act(async () => { await changeLanguage(locale) }) }
function deferred() { let resolve!: () => void, reject!: (reason: unknown) => void; const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
const raw = '# 作者 {title} 😀\r\n\r\nOriginal **body**\r\n\r\n![作者 {alt} <tag>](https://synthetic.invalid/image)\r\n\r\n![](https://synthetic.invalid/empty)\r\n\r\n- [x] Original done\r\n- [ ] Original pending\r\n\r\n<script>window.invalid=1</script>\r\n\r\n[unsafe](javascript:alert(1))\r\n\r\n```text\r\n  <raw> {value} 😀  \r\n```\r\n  '

it.each(SUPPORTED_LOCALES)('%s localizes reader controls/image fallback/tasks while keeping authored markup inert and original copy/source/edit exact', async locale => {
  await language(locale); const copy = vi.fn().mockResolvedValue(undefined), edit = vi.fn()
  vi.stubGlobal('navigator', { clipboard: { writeText: copy } })
  const ui = mount(); await act(async () => ui.root.render(<MarkdownReadView value={raw} onRequestEdit={edit} />))
  expect(ui.host.querySelector('h1')!.textContent).toBe('作者 {title} 😀')
  expect(ui.host.querySelectorAll('script,img,svg,iframe,[src]')).toHaveLength(0)
  expect(ui.host.querySelector('a')).toBeNull()
  expect(button(ui.host, t(locale, 'viewSource')).getAttribute('aria-label')).toBe(t(locale, 'viewSource'))
  expect(ui.host.querySelector('[data-markdown-body] li span[aria-label]')!.getAttribute('aria-label')).toBe(t(locale, 'taskDone'))
  expect(ui.host.textContent).toContain(t(locale, 'imageAlt', { alt: '作者 {alt} <tag>' }))
  expect(ui.host.textContent).toContain(t(locale, 'imageAlt', { alt: t(locale, 'imageNoDescription') }))
  await click(ui.host, t(locale, 'copySource')); expect(copy).toHaveBeenCalledExactlyOnceWith(raw)
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'copySuccess'))
  await click(ui.host, t(locale, 'viewSource')); const pre = ui.host.querySelector('[data-markdown-source]')!
  expect(pre.textContent).toBe(raw)
  expect(button(ui.host, t(locale, 'returnRead')).getAttribute('aria-label')).toBe(t(locale, 'returnRead'))
  await click(ui.host, t(locale, 'editSource')); expect(edit).toHaveBeenCalledExactlyOnceWith(raw)
  copy.mockRejectedValueOnce(new Error('opaque clipboard 中文')); await click(ui.host, t(locale, 'copySource'))
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'copyFailure'))
  if (locale !== 'zh-CN') expect(ui.host.querySelector('[role=status]')!.textContent).not.toMatch(/\p{Script=Han}/u)
})
it.each(SUPPORTED_LOCALES)('%s preserves source mode and pending copy identity across language changes without recopying', async locale => {
  const pending = deferred(), copy = vi.fn(() => pending.promise)
  vi.stubGlobal('navigator', { clipboard: { writeText: copy } })
  const ui = mount(); await act(async () => ui.root.render(<MarkdownReadView value={raw} />))
  await click(ui.host, t('zh-CN', 'viewSource')); const pre = ui.host.querySelector('[data-markdown-source]')!
  await click(ui.host, t('zh-CN', 'copySource')); await language(locale)
  expect(ui.host.querySelector('[data-markdown-source]')).toBe(pre); expect(pre.textContent).toBe(raw)
  expect(button(ui.host, t(locale, 'returnRead')).getAttribute('aria-expanded')).toBe('true')
  expect(copy).toHaveBeenCalledExactlyOnceWith(raw)
  await act(async () => pending.resolve()); expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'copySuccess'))
  await act(async () => ui.root.render(<MarkdownReadView value="Different author source" />))
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe('')
  expect(copy).toHaveBeenCalledTimes(1)
})
function DraftHarness({ onCommit, labelKey = 'candidate', label }: { onCommit: (value: string) => Promise<void>; labelKey?: 'candidate' | 'workDescription'; label?: string }) {
  const [value, setValue] = useState(raw), valueRef = useRef(value); valueRef.current = value
  const callbackRef = useRef(onCommit); callbackRef.current = onCommit
  const commit = useCallback(() => callbackRef.current(valueRef.current), [])
  return <MarkdownDraftField value={value} disabled={false} onCommit={commit} labelKey={label === undefined ? labelKey : undefined} label={label}>
    <CTextarea aria-label="Author source" value={value} onChange={event => setValue(event.target.value)} />
  </MarkdownDraftField>
}
async function input(textarea: HTMLTextAreaElement, value: string) { await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, value); textarea.dispatchEvent(new Event('input', { bubbles: true })) }) }
it.each(SUPPORTED_LOCALES)('%s retains the active IME/editor/flusher and uses a translated owned label without saving on language switch', async locale => {
  const registrations = vi.spyOn(pendingEdit, 'registerPendingDraftFlusherV1')
  const save = vi.fn().mockResolvedValue(undefined), ui = mount()
  await act(async () => ui.root.render(<DraftHarness onCommit={save} labelKey="workDescription" />))
  expect(registrations).toHaveBeenCalledTimes(1)
  await click(ui.host, t('zh-CN', 'editSource')); const textarea = ui.host.querySelector('textarea')!
  await act(async () => textarea.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await input(textarea, '作者正在输入 {value} 😀')
  const before = pendingEditDiagnosticsV1(); expect(before.draftCount).toBe(1)
  await language(locale)
  expect(ui.host.querySelector('textarea')).toBe(textarea); expect(document.activeElement).toBe(textarea)
  expect(pendingEditDiagnosticsV1()).toEqual(before); expect(save).not.toHaveBeenCalled()
  expect(registrations).toHaveBeenCalledTimes(1)
  let refusal: unknown
  await act(async () => { try { await flushPendingEditsV1() } catch (cause) { refusal = cause } })
  expect(refusal).toBeInstanceOf(Error); expect(save).not.toHaveBeenCalled()
  expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'unsaved', { detail: t(locale, 'errorComposing', { label: t(locale, 'workDescription') }) }))
  if (locale !== 'zh-CN') expect(ui.host.querySelector('[role=alert]')!.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async () => textarea.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await act(async () => { await flushPendingEditsV1() })
  expect(save).toHaveBeenCalledExactlyOnceWith('作者正在输入 {value} 😀')
  expect(ui.host.querySelector('[data-markdown-read-view]')!.textContent).toContain('作者正在输入 {value} 😀')
})
it.each(SUPPORTED_LOCALES)('%s keeps failed saves visible in the current language and retries only on an explicit action', async locale => {
  const failure = new Error('Original storage diagnostic 中文 {key}'), save = vi.fn().mockRejectedValueOnce(failure).mockResolvedValue(undefined), ui = mount()
  await act(async () => ui.root.render(<DraftHarness onCommit={save} />))
  await click(ui.host, t('zh-CN', 'editSource')); const textarea = ui.host.querySelector('textarea')!
  await input(textarea, 'Original changed {value} 😀')
  await click(ui.host, t('zh-CN', 'saveThenRead'))
  expect(save).toHaveBeenCalledTimes(1); await language(locale)
  expect(ui.host.querySelector('textarea')).toBe(textarea); expect(save).toHaveBeenCalledTimes(1)
  expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'unsaved', { detail: t(locale, 'syncFailed', { label: t(locale, 'candidate') }) }))
  const details = ui.host.querySelector('details')!
  expect(details.open).toBe(false); expect(details.querySelector('pre')!.textContent).toBe(failure.message)
  await click(ui.host, t(locale, 'retrySync', { label: t(locale, 'candidate') }))
  expect(save).toHaveBeenCalledTimes(2); expect(save).toHaveBeenLastCalledWith('Original changed {value} 😀')
  expect(ui.host.querySelector('[data-markdown-read-view]')).not.toBeNull()
})
it.each(SUPPORTED_LOCALES)('%s preserves raw custom labels literally and keeps the old composing Error message compatible', async locale => {
  const custom = '作者 {label} <tag> 😀', identity = markdownLabelIdentity(custom), error = new MarkdownDraftError(identity)
  expect(Object.isFrozen(identity)).toBe(true); expect(Object.isFrozen(error.label)).toBe(true)
  expect(error.name).toBe('Error'); expect(error.message).toBe(`输入法仍在组合文字，请完成输入后再保存${custom}。`)
  expect(markdownLabelText(locale, identity)).toBe(custom)
  const save = vi.fn().mockResolvedValue(undefined), ui = mount(); await language(locale)
  await act(async () => ui.root.render(<DraftHarness onCommit={save} label={custom} />))
  await click(ui.host, t(locale, 'editSource')); const textarea = ui.host.querySelector('textarea')!
  await act(async () => textarea.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  await click(ui.host, t(locale, 'saveThenRead'))
  expect(ui.host.querySelector('[role=alert]')!.textContent).toContain(t(locale, 'errorComposing', { label: custom }))
  expect(save).not.toHaveBeenCalled(); expect(ui.host.querySelector('tag')).toBeNull()
  await act(async () => textarea.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
})
it.each(SUPPORTED_LOCALES)('%s re-renders an in-flight save without a second write or replacing the editor', async locale => {
  const pending = deferred(), save = vi.fn(() => pending.promise), ui = mount()
  await act(async () => ui.root.render(<DraftHarness onCommit={save} />))
  await click(ui.host, t('zh-CN', 'editSource')); const textarea = ui.host.querySelector('textarea')!
  await input(textarea, 'Pending original {value} 😀'); await click(ui.host, t('zh-CN', 'saveThenRead'))
  expect(save).toHaveBeenCalledExactlyOnceWith('Pending original {value} 😀')
  const registry = pendingEditDiagnosticsV1(); await language(locale)
  expect(ui.host.querySelector('textarea')).toBe(textarea)
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'syncing', { label: t(locale, 'candidate') }))
  expect(pendingEditDiagnosticsV1()).toEqual(registry); expect(save).toHaveBeenCalledTimes(1)
  await act(async () => { pending.resolve(); await pending.promise })
  expect(ui.host.querySelector('[data-markdown-read-view]')).not.toBeNull(); expect(save).toHaveBeenCalledTimes(1)
})
it('keeps the captured writer and owned label when caller props change during an active edit', async () => {
  const old = vi.fn().mockRejectedValueOnce(new Error('Old owner failure')).mockResolvedValue(undefined), next = vi.fn().mockResolvedValue(undefined), ui = mount()
  const render = async (onCommit: () => Promise<void>, labelKey: 'candidate' | 'workDescription') => {
    await act(async () => ui.root.render(<MarkdownDraftField value={raw} disabled={false} onCommit={onCommit} labelKey={labelKey}><textarea aria-label="Original source" defaultValue={raw} /></MarkdownDraftField>))
  }
  await render(old, 'candidate'); await click(ui.host, t('zh-CN', 'editSource')); const textarea = ui.host.querySelector('textarea')!
  await render(next, 'workDescription'); await language('de')
  expect(ui.host.querySelector('textarea')).toBe(textarea)
  await click(ui.host, t('de', 'saveThenRead'))
  expect(old).toHaveBeenCalledTimes(1); expect(next).not.toHaveBeenCalled()
  expect(ui.host.querySelector('[role=alert]')!.textContent).toContain(t('de', 'syncFailed', { label: t('de', 'candidate') }))
  await click(ui.host, t('de', 'retrySync', { label: t('de', 'candidate') }))
  expect(old).toHaveBeenCalledTimes(2); expect(next).not.toHaveBeenCalled()
})
it('does not label a changed source as copied when an old clipboard operation completes after a language switch', async () => {
  const pending = deferred(), copy = vi.fn(() => pending.promise), ui = mount()
  vi.stubGlobal('navigator', { clipboard: { writeText: copy } })
  await act(async () => ui.root.render(<MarkdownReadView value={raw} />))
  await click(ui.host, t('zh-CN', 'viewSource')); await click(ui.host, t('zh-CN', 'copySource'))
  const changed = 'Different author source {value} 😀'
  await act(async () => ui.root.render(<MarkdownReadView value={changed} />)); await language('es')
  await act(async () => { pending.resolve(); await pending.promise })
  expect(copy).toHaveBeenCalledExactlyOnceWith(raw)
  expect(ui.host.querySelector('[data-markdown-source]')!.textContent).toBe(changed)
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe('')
})

it('requires shared Markdown UI text and aria labels to use language resources on future edits', () => {
  for (const file of ['MarkdownReadView.tsx', 'MarkdownDraftField.tsx']) {
    const source = readFileSync(new URL('../../src/components/shared/' + file, import.meta.url), 'utf8')
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const violations: string[] = []
    const visit = (node: ts.Node) => {
      if (ts.isJsxText(node) && node.text.trim()) violations.push(node.text)
      if (ts.isJsxAttribute(node) && ['aria-label', 'title', 'placeholder'].includes(node.name.getText(ast)) && node.initializer && ts.isStringLiteral(node.initializer)) violations.push(node.initializer.text)
      ts.forEachChild(node, visit)
    }
    visit(ast); expect(violations).toEqual([])
  }
})

it('keeps exact previous Chinese reader output and all three actual composing refusals', async () => {
  const ui = mount(), copy = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText: copy } })
  await act(async () => ui.root.render(<MarkdownReadView value={legacy.raw} onRequestEdit={() => undefined} />))
  expect([...ui.host.querySelectorAll('button')].map(button => button.textContent)).toEqual(legacy.reader.buttons)
  expect([...ui.host.querySelectorAll('[data-markdown-image-alt]')].map(node => node.textContent)).toEqual(legacy.reader.images)
  expect([...ui.host.querySelectorAll('[data-markdown-body] li span[aria-label]')].map(node => node.getAttribute('aria-label'))).toEqual(legacy.reader.tasks)
  await click(ui.host, t('zh-CN', 'copySource')); expect(ui.host.querySelector('[role=status]')!.textContent).toBe(legacy.reader.copied)
  copy.mockRejectedValueOnce(new Error('Original failure')); await click(ui.host, t('zh-CN', 'copySource'))
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(legacy.reader.failed)
  await click(ui.host, t('zh-CN', 'viewSource')); expect(ui.host.querySelector('button')!.textContent).toBe(legacy.reader.sourceButton)
  expect(ui.host.querySelector('[data-markdown-source]')!.textContent).toBe(legacy.raw)
  for (const row of legacy.composing) {
    const owned = row.label === '作品简介'
    await act(async () => ui.root.render(<MarkdownDraftField key={String(row.label)} value={legacy.raw} disabled={false} onCommit={async () => undefined} label={owned ? undefined : row.label ?? undefined} labelKey={owned ? 'workDescription' : undefined}><textarea defaultValue={legacy.raw} /></MarkdownDraftField>))
    await click(ui.host, t('zh-CN', 'editSource'))
    await act(async () => ui.host.querySelector('textarea')!.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
    let refusal: unknown
    await act(async () => { try { await flushPendingEditsV1() } catch (cause) { refusal = cause } })
    expect(refusal).toMatchObject({ name: row.name, message: row.message })
  }
})
