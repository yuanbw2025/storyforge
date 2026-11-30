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
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { newOverviewNodeFlowTextV1, newChainNodeFlowTextV1, nodeFlowTextFieldV1 } from '../../src/i18n/node-flow-text'
import { nodeWorkspaceTranslator } from '../../src/i18n/node-workspace-source'
import { AUTHORING_OFFICIAL_TEMPLATES } from '../../src/lib/node-authoring/templates'
import { AuthorSaveGuardErrorV1, PendingEditFlushErrorV1 } from '../../src/lib/authoring/save-errors'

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
it('switches stored default headers, description hints and an open confirmation without rewriting rows, losing focus or translating author edits', async () => {
  const workspace = await seedCurrentWorkspace('Original work'), text = newOverviewNodeFlowTextV1('zh-CN', 1905)
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, text)
  await render(workspace.project)
  await settle(() => expect(host.querySelector('.node-flow-name')).not.toBeNull())
  const input = host.querySelector<HTMLInputElement>('.node-flow-name')!, before = await snapshot(); input.focus()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => setLang(locale))
    expect(host.querySelector('.node-flow-name')).toBe(input); expect(document.activeElement).toBe(input)
    expect(input.value).toBe(nodeFlowTextFieldV1(text, 'name', locale))
    expect(input.getAttribute('title')).toBe(nodeFlowTextFieldV1(text, 'description', locale))
    expect(input.getAttribute('aria-description')).toBe(nodeFlowTextFieldV1(text, 'description', locale))
    const savedButton = host.querySelector<HTMLButtonElement>('.node-library > div > button')!
    expect(savedButton.textContent).toBe(input.value); expect(savedButton.title).toBe(input.title)
    expect(await snapshot()).toEqual(before)
  }
  await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="' + nodeWorkspaceTranslator('es')('deleteCurrentGraph') + '"]')!.click())
  await settle(() => expect(host.querySelector('[role=dialog]')).not.toBeNull())
  const dialog = host.querySelector('[role=dialog]')!
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => setLang(locale))
    expect(dialog.textContent).toContain(nodeWorkspaceTranslator(locale)('deleteFlowTitle', { name: nodeFlowTextFieldV1(text, 'name', locale) }))
    if (locale !== 'zh-CN') expect(dialog.textContent).not.toMatch(/\p{Script=Han}/u)
    expect(await snapshot()).toEqual(before)
  }
  await act(async () => dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  const identical = input.value
  await inputText(input, identical); await act(async () => { await flushPendingEditsV1() })
  expect((await db.nodeFlows.get(id))!.name).toBe(identical)
  expect((await db.nodeFlows.get(id))!.systemTextV1!.name).toBeUndefined()
  const author = '作者 {{name}} <b>原字</b> é 😀'
  await inputText(input, author); await act(async () => { await flushPendingEditsV1() })
  const stored = (await db.nodeFlows.get(id))!
  expect(stored.name).toBe(author); expect(stored.systemTextV1!.name).toBeUndefined(); expect(stored.systemTextV1!.description).toEqual(text.systemTextV1.description)
  const edited = await snapshot()
  for (const locale of SUPPORTED_LOCALES) { await act(async () => setLang(locale)); expect(input.value).toBe(author); expect(await snapshot()).toEqual(edited) }
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)
it('keeps composition input across a language switch and blocks saving until composition ends', async () => {
  const workspace = await seedCurrentWorkspace('Original work'), text = newChainNodeFlowTextV1('en')
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, text)
  await act(async () => setLang('en')); await render(workspace.project)
  await settle(() => expect(host.querySelector('.node-flow-name')).not.toBeNull())
  const input = host.querySelector<HTMLInputElement>('.node-flow-name')!, before = await snapshot(); input.focus()
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))); compositionActive = true
  await act(async () => setLang('fr'))
  expect(input.value).toBe(text.name); expect(document.activeElement).toBe(input)
  await inputText(input, '作者输入中 {{name}}')
  let failure: unknown
  await act(async () => { try { await flushPendingEditsV1() } catch (cause) { failure = cause } })
  expect(failure).toBeInstanceOf(PendingEditFlushErrorV1)
  expect((failure as PendingEditFlushErrorV1).failures.some(cause => cause instanceof AuthorSaveGuardErrorV1 && cause.kind === 'inlineComposing')).toBe(true)
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 750)) })
  expect(await snapshot()).toEqual(before)
  await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))); compositionActive = false
  await act(async () => { await flushPendingEditsV1() })
  expect((await db.nodeFlows.get(id))!.name).toBe('作者输入中 {{name}}')
  expect((await db.nodeFlows.get(id))!.systemTextV1!.name).toBeUndefined()
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)
it('captures an official creation before a pending save and translates its current header and toast independently of stored creation bytes', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  await act(async () => setLang('en')); await render(workspace.project)
  const source = AUTHORING_OFFICIAL_TEMPLATES.find(item => item.id === 'long-novel')!, en = nodeWorkspaceTranslator('en')
  await settle(() => expect([...host.querySelectorAll('button')].some(button => button.textContent?.startsWith(en('official_long__dash__novel_name')))).toBe(true))
  let release!: () => void; const barrier = new Promise<void>(resolve => { release = resolve })
  const unregister = registerPendingDraftFlusherV1(() => barrier)
  try {
    const button = [...host.querySelectorAll('button')].find(item => item.textContent?.startsWith(en('official_long__dash__novel_name')))!
    await act(async () => button.click()); await act(async () => setLang('fr'))
    expect(await db.nodeFlows.count()).toBe(0)
    release(); unregister()
    await settle(async () => expect(await db.nodeFlows.count()).toBe(1))
    await settle(() => expect(host.querySelector<HTMLInputElement>('.node-flow-name')?.value).toBe(nodeWorkspaceTranslator('fr')('official_long__dash__novel_name')))
    const stored = (await db.nodeFlows.toArray())[0]
    expect(stored.name).toBe(en('official_long__dash__novel_name')); expect(stored.systemTextV1!.name!.locale).toBe('en')
    expect(stored.description).toBe(en('official_long__dash__novel_description'))
    expect(source.name).not.toBe(stored.name)
    for (const locale of ['fr', 'de', 'es'] as const) {
      await act(async () => setLang(locale))
      expect(host.textContent).toContain(nodeWorkspaceTranslator(locale)('templateCreated', { name: nodeFlowTextFieldV1(stored, 'name', locale) }))
      expect((await db.nodeFlows.get(stored.id!))!).toEqual(stored)
    }
    expect(fetch).not.toHaveBeenCalled()
  } finally { release(); unregister() }
}, 30_000)
