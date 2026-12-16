import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/history-analysis-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { usePromptStore } from '../../src/stores/prompt'
import { resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { PROMPT_MODULE_LABELS } from '../../src/i18n/prompt-library-labels'
import { displayPromptUi } from '../../src/i18n/prompt-library'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import PromptTemplateEditor from '../../src/components/settings/prompt/PromptTemplateEditor'
import { ToastProvider } from '../../src/components/shared/Toast'
import { DialogProvider } from '../../src/components/shared/Dialog'
import type { PromptTemplate } from '../../src/lib/types/prompt'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let ui: { host: HTMLDivElement; root: ReturnType<typeof createRoot> } | undefined
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_HISTORY_ANALYSIS_TEMPLATE_UI') }))
  await db.delete(); await db.open()
  const templates = gold.templates.map((row, index) => ({ ...structuredClone(row.template), id: index + 1, createdAt: 1, updatedAt: 1 })) as PromptTemplate[]
  await db.promptTemplates.bulkAdd(templates); usePromptStore.setState({ templates, loaded: true, initializationIssue: null })
})
afterEach(async () => {
  if (ui) { await act(async () => ui!.root.unmount()); ui.host.remove(); ui = undefined }
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); usePromptStore.setState({ templates: [], loaded: false })
  vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks()
})
it('exposes exactly one named presentation choice for each already registered history analysis module', () => {
  for (const row of gold.templates) expect(PROMPT_MODULE_LABELS.filter(option => option.value === row.template.moduleKey)).toHaveLength(1)
})
it.each(SUPPORTED_LOCALES)('%s clones, activates, edits and exports both complete native assets without rewriting author copies or selected module identities', async locale => {
  await changeLanguage(locale)
  const originals = await db.promptTemplates.toArray()
  for (const original of originals) {
    const native = resolveBuiltinPrompt(original, locale), name = 'Original author copy 原文 {{literal}}', id = await usePromptStore.getState().cloneTemplate(original.id!, name)
    const copy = (await db.promptTemplates.get(id))!
    expect(copy).toMatchObject({ scope: 'user', parentId: original.id, name, systemPrompt: native.systemPrompt, userPromptTemplate: native.userPromptTemplate })
    await usePromptStore.getState().setActive(id, { expectedModuleKey: original.moduleKey })
    const saved = (await db.promptTemplates.get(id))!, before = await db.promptTemplates.toArray(), host = document.createElement('div')
    document.body.append(host); ui = { host, root: createRoot(host) }
    await act(async () => ui!.root.render(createElement(ToastProvider, null, createElement(DialogProvider, null, createElement(PromptTemplateEditor, { template: saved, onChanged: vi.fn(), onDeleted: vi.fn() })))))
    const select = host.querySelector('select[aria-label]') as HTMLSelectElement
    expect(select.value).toBe(original.moduleKey); expect(select.getAttribute('aria-label')).toBe(displayPromptUi(locale, 'module'))
    expect(select.selectedOptions[0].text).toBe(displayPromptUi(locale, original.moduleKey === 'history.consult' ? 'moduleHistoryConsult' : 'moduleHistoryStorm'))
    const areas = host.querySelectorAll('textarea')
    expect(areas[0].value).toBe(native.systemPrompt); expect(areas[1].value).toBe(native.userPromptTemplate)
    areas[0].focus(); areas[0].setSelectionRange(3, 8)
    const next = locale === 'de' ? 'fr' : 'de'
    await act(async () => { await changeLanguage(next) })
    expect(host.querySelector('textarea')).toBe(areas[0]); expect(document.activeElement).toBe(areas[0]); expect(areas[0].selectionStart).toBe(3); expect(areas[0].selectionEnd).toBe(8)
    expect(areas[0].value).toBe(native.systemPrompt); expect(select.value).toBe(original.moduleKey)
    expect(select.selectedOptions[0].text).toBe(displayPromptUi(next, original.moduleKey === 'history.consult' ? 'moduleHistoryConsult' : 'moduleHistoryStorm'))
    expect(usePromptStore.getState().getActive(original.moduleKey, next)).toEqual(saved)
    expect(await db.promptTemplates.toArray()).toEqual(before)
    const decoded = decodePromptTemplateExchange(encodePromptTemplateExchange([saved]))[0]
    expect(decoded).toMatchObject({ name, moduleKey: original.moduleKey, systemPrompt: native.systemPrompt, userPromptTemplate: native.userPromptTemplate })
    expect(Object.prototype.hasOwnProperty.call(decoded, 'scope')).toBe(false) // Exchange carries content, not storage authority.
    await act(async () => ui!.root.unmount()); host.remove(); ui = undefined
    await changeLanguage(locale)
  }
})
