import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import NodeAuthoringWorkspace from '../../src/components/node-authoring/NodeAuthoringWorkspace'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { db } from '../../src/lib/db/schema'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { setLang } from '../../src/i18n'
import { legacyOverviewFlowText } from '../helpers/node-flow-legacy-text'
import { nodeWorkspaceTranslator } from '../../src/i18n/node-workspace-source'

prepareLanguageSwitches(['en', 'fr'])

let host: HTMLDivElement, root: Root | undefined, compositionActive = false
const previousUrl = location.href
const snapshot = async () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
async function settle(check: () => void | Promise<void>) {
  const deadline = performance.now() + 5_000; let last: unknown
  do { try { await check(); return } catch (error) { last = error }
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 15)) })
  } while (performance.now() < deadline)
  throw last
}
async function render(project: Awaited<ReturnType<typeof seedCurrentWorkspace>>['project']) {
  await act(async () => root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null, createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project, worldGroupId: null }))))))
}
async function inputText(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
beforeEach(async () => {
  await db.delete(); await db.open(); localStorage.clear(); compositionActive = false
  history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('UNEXPECTED_FLOW_HEADER_NETWORK') }))
})
afterEach(async () => {
  const input = host.querySelector<HTMLInputElement>('.node-flow-name')
  if (input && compositionActive) await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await act(async () => { await flushPendingEditsV1() })
  await act(async () => { root?.unmount(); root = undefined; setLang('zh-CN') })
  host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); await db.delete(); localStorage.clear(); history.replaceState(null, '', previousUrl)
})
it('keeps stored English headers, author edits and legacy origins unchanged when the UI language changes', async () => {
  const workspace = await seedCurrentWorkspace('Original work'), text = legacyOverviewFlowText('en')
  await act(async () => setLang('en'))
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, text)
  await render(workspace.project)
  await settle(() => expect(host.querySelector('.node-flow-name')).not.toBeNull())
  const input = host.querySelector<HTMLInputElement>('.node-flow-name')!, before = await snapshot(); input.focus()
  await act(async () => setLang('fr'))
  expect(input.value).toBe(text.name); expect(input.title).toBe(text.description)
  expect(document.activeElement).toBe(input); expect(await snapshot()).toEqual(before)
  const author = '作者输入中 {{name}} é 😀'
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))); compositionActive = true
  await inputText(input, author)
  await act(async () => setLang('en'))
  expect(input.value).toBe(author)
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))); compositionActive = false
  await act(async () => { await flushPendingEditsV1() })
  const stored = (await db.nodeFlows.get(id))!
  expect(stored.name).toBe(author); expect(stored.systemTextV1).toEqual(text.systemTextV1)
  const saved = await snapshot()
  await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="' + nodeWorkspaceTranslator('en')('deleteCurrentGraph') + '"]')!.click())
  await settle(() => expect(host.querySelector('[role=dialog]')).not.toBeNull())
  const dialog = host.querySelector('[role=dialog]')!
  await act(async () => setLang('fr'))
  expect(dialog.textContent).toContain(nodeWorkspaceTranslator('fr')('deleteFlowTitle', { name: author }))
  expect(input.value).toBe(author); expect(await snapshot()).toEqual(saved)
  await act(async () => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  expect(fetch).not.toHaveBeenCalled()
}, 15_000)
it('stores official defaults once in the click language while readonly notices follow the current UI language', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  await act(async () => setLang('en')); await render(workspace.project)
  const en = nodeWorkspaceTranslator('en')
  await settle(() => expect([...host.querySelectorAll('button')].some(button => button.textContent?.startsWith(en('official_long__dash__novel_name')))).toBe(true))
  let release!: () => void; const barrier = new Promise<void>(resolve => { release = resolve })
  const unregister = registerPendingDraftFlusherV1(() => barrier)
  try {
    const button = [...host.querySelectorAll('button')].find(item => item.textContent?.startsWith(en('official_long__dash__novel_name')))!
    await act(async () => button.click()); await act(async () => setLang('fr'))
    expect(await db.nodeFlows.count()).toBe(0)
    release(); unregister()
    await settle(async () => expect(await db.nodeFlows.count()).toBe(1))
    await settle(() => expect(host.querySelector<HTMLInputElement>('.node-flow-name')?.value).toBe(en('official_long__dash__novel_name')))
    const stored = (await db.nodeFlows.toArray())[0]
    expect(stored.name).toBe(en('official_long__dash__novel_name')); expect(stored.systemTextV1).toBeUndefined()
    expect(stored.description).toBe(en('official_long__dash__novel_description'))
    expect(host.textContent).toContain(nodeWorkspaceTranslator('fr')('templateCreated', { name: stored.name }))
    expect(fetch).not.toHaveBeenCalled()
  } finally { release(); unregister() }
}, 15_000)
