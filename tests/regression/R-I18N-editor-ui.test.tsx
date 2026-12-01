import { act, createRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { undoDepth } from '@tiptap/pm/history'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import RichEditor, { type RichEditorHandle } from '../../src/components/editor/RichEditor'
import ChapterEditorHeader from '../../src/components/editor/ChapterEditorHeader'
import ReconciliationTable from '../../src/components/editor/ReconciliationTable'
import { ToastProvider, useToast } from '../../src/components/shared/Toast'
import { DialogProvider, useDialog } from '../../src/components/shared/Dialog'
import { getLang, setLang } from '../../src/i18n'
import type { LangCode } from '../../src/i18n/catalog'
import { validateMessageCatalogs } from '../../src/i18n/core'
import { EDITOR_UI_MESSAGES, editorUiTextV1, editorNoticeV1, editorFailureNoticeV1, editorToastNoticeV1, editorDialogNoticeV1, EditorUiNoticeErrorV1 } from '../../src/i18n/editor-ui'
import { contextPreviewOriginalDiagnostic } from '../../src/i18n/context-preview'
import type { ChapterPlanReconciliation } from '../../src/lib/types'

const locales: LangCode[] = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const oldUrl = location.href
let host: HTMLDivElement, root: Root
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(() => { vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.unstubAllEnvs(); vi.restoreAllMocks() })
const button = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent?.trim() === text.trim())!

it('the whole editor dictionary has complete six-language keys, plurals and placeholder contracts', () => {
  expect(validateMessageCatalogs(EDITOR_UI_MESSAGES, locales)).toEqual([])
  for (const locale of locales.filter(code => code !== 'zh-CN')) expect(JSON.stringify(EDITOR_UI_MESSAGES[locale])).not.toMatch(/\p{Script=Han}/u)
})

for (const locale of locales) {
  it(`${locale}: header status labels and counts change without changing stored status IDs`, async () => {
    const onStatusChange = vi.fn()
    await act(async () => { setLang(locale); root.render(<ChapterEditorHeader title="Author title" wordCount={1} status="draft" showContext={false} canCompare={false} saveDisabled={false} saving={false} saveError="" isSaved onStatusChange={onStatusChange} onToggleContext={() => {}} onOpenCompare={() => {}} onSave={() => {}} />) })
    expect(host.textContent).toContain(editorUiTextV1(locale, 'editorCharacterCount', { count: 1 }))
    expect([...host.querySelectorAll('option')].map(option => option.value)).toEqual(['outline', 'draft', 'revised', 'polished', 'final'])
    const select = host.querySelector('select')!
    await act(async () => { select.value = 'final'; select.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(onStatusChange).toHaveBeenCalledTimes(1); expect(onStatusChange).toHaveBeenCalledWith('final')
    if (locale !== 'zh-CN') expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  })
}

it('a visible toast and pending prompt switch language while retaining original author input and failure evidence', async () => {
  const author = '作者原文 {name}', failure = new Error('供应商原始诊断 e\u0301')
  const notice = editorNoticeV1('ChapterEditorHeader_6ba723c9', { p0: author })
  function Controls() {
    const toast = useToast(), dialog = useDialog()
    return <><button onClick={() => toast.error(editorToastNoticeV1(notice, getLang))}>toast</button><button onClick={() => { void dialog.prompt({ title: editorDialogNoticeV1(notice, getLang), defaultValue: author }) }}>dialog</button></>
  }
  await act(async () => { setLang('en'); root.render(<ToastProvider><DialogProvider><Controls /></DialogProvider></ToastProvider>) })
  await act(async () => { button('toast').click(); button('dialog').click() })
  expect(host.querySelector<HTMLInputElement>('[role="dialog"] input')?.value).toBe(author)
  await act(async () => setLang('fr'))
  expect(host.querySelector('[role="dialog"] h2')?.textContent).toBe(editorUiTextV1('fr', 'ChapterEditorHeader_6ba723c9', { p0: author }))
  expect(host.querySelector<HTMLInputElement>('[role="dialog"] input')?.value).toBe(author)
  expect(host.textContent?.split(editorUiTextV1('fr', 'ChapterEditorHeader_6ba723c9', { p0: author })).length).toBeGreaterThan(2)
  expect(contextPreviewOriginalDiagnostic(new EditorUiNoticeErrorV1(editorFailureNoticeV1(failure)))).toBe(failure.message)
})

it('an existing rich editor updates its placeholder without recreating the editor or editing the document', async () => {
  const ref = createRef<RichEditorHandle>(), changed = vi.fn()
  await act(async () => { setLang('en'); root.render(<RichEditor ref={ref} value="" onChange={changed} />) })
  const editor = ref.current!.getEditor()!, doc = editor.state.doc.toJSON(), selection = editor.state.selection.toJSON(), historySize = undoDepth(editor.state)
  expect(host.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe(editorUiTextV1('en', 'ChapterEditor_1a746989'))
  await act(async () => setLang('de'))
  expect(ref.current!.getEditor()).toBe(editor)
  expect(host.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe(editorUiTextV1('de', 'ChapterEditor_1a746989'))
  expect(editor.state.doc.toJSON()).toEqual(doc); expect(editor.state.selection.toJSON()).toEqual(selection); expect(undoDepth(editor.state)).toBe(historySize)
  expect(changed).not.toHaveBeenCalled()
})

it('a rich-text language switch preserves authored HTML, selection and a real undo step', async () => {
  const ref = createRef<RichEditorHandle>(), changed = vi.fn()
  function Controlled() { const [html, setHtml] = useState('<p>Author 原文 e\u0301</p>'); return <RichEditor ref={ref} value={html} onChange={(value, text) => { changed(value, text); setHtml(value) }} /> }
  await act(async () => root.render(<Controlled />))
  await act(async () => { ref.current!.appendContent('<p>Second paragraph</p>') })
  const editor = ref.current!.getEditor()!
  await act(async () => { editor.commands.setTextSelection({ from: 2, to: 5 }) })
  const html = ref.current!.getHTML(), selection = editor.state.selection.toJSON(), historySize = undoDepth(editor.state)
  expect(historySize).toBeGreaterThan(0); changed.mockClear()
  await act(async () => setLang('es'))
  expect(ref.current!.getHTML()).toBe(html); expect(editor.state.selection.toJSON()).toEqual(selection); expect(undoDepth(editor.state)).toBe(historySize); expect(changed).not.toHaveBeenCalled()
  await act(async () => { editor.commands.undo() })
  expect(ref.current!.getPlainText()).toBe('Author 原文 e\u0301')
})

it('changing reconciliation headings preserves unsaved author decisions and their stable writeback keys', async () => {
  const onSave = vi.fn(async () => {})
  const reconciliation: ChapterPlanReconciliation = { chapterId: 1, sourceTextHash: 'source', planSourceHash: 'plan', schemaVersion: 1, extractorVersion: 'i18n-test', textNormalizationVersion: 'v1', completedGoals: [], unfinishedGoals: [{ text: 'Preserve this author fact', evidenceQuotes: [] }], deviations: [], newConstraints: [], nextChapterImpacts: [], reviewStatus: 'pending', generatedAt: 1 }
  await act(async () => { setLang('en'); root.render(<ReconciliationTable reconciliation={reconciliation} chapterTitle="Author chapter" onSave={onSave} onForeshadow={async () => {}} />) })
  const apply = host.querySelector<HTMLButtonElement>(`button[title="${editorUiTextV1('en', 'ReconciliationTable_2ac19b9f')}"]`)!
  expect(apply).not.toBeNull()
  await act(async () => apply.click())
  await act(async () => setLang('it'))
  expect(host.textContent).toContain(editorUiTextV1('it', 'ReconciliationTable_46611c8a'))
  expect(host.textContent).toContain('Preserve this author fact')
  const save = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent?.includes(editorUiTextV1('it', 'ReconciliationTable_ecf0ea01')))
  expect(save).toBeDefined()
  await act(async () => save!.click())
  expect(onSave).toHaveBeenCalledTimes(1); expect(onSave).toHaveBeenCalledWith({ 'unfinishedGoals:apply': { action: 'apply', indices: [0] } })
})
