import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import NodeAuthoringWorkspace from '../../src/components/node-authoring/NodeAuthoringWorkspace'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { db } from '../../src/lib/db/schema'
import { buildOfficialAuthoringTemplate } from '../../src/lib/node-authoring/templates'
import type { AuthoringNodeGraph } from '../../src/lib/node-authoring/contracts'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { assertRecordInScope } from '../../src/lib/workspace/scope'
import { flushPendingEditsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { authoringNodeTitleV1, authoringNodeRequestV1, nodeDefaultsTranslator } from '../../src/i18n/node-defaults'
import { nodeWorkspaceTranslator } from '../../src/i18n/node-workspace'

prepareLanguageSwitches()

let host: HTMLDivElement, root: Root | undefined
const previousUrl = location.href
const author = '作者原文 {{title}} <b>原字</b> é 😀'
const snapshot = async () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
async function settle(check: () => void | Promise<void>) {
  const deadline = performance.now() + 5_000
  let last: unknown
  do {
    try { await check(); return } catch (error) { last = error }
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 15)) })
  } while (performance.now() < deadline)
  throw last
}
async function inputText(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const ownText = (element: Element) => {
  const clone = element.cloneNode(true) as Element
  clone.querySelectorAll('[data-node-original-diagnostic] pre').forEach(node => node.remove())
  return clone.textContent ?? ''
}
beforeEach(async () => {
  await db.delete(); await db.open(); localStorage.clear()
  history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('UNEXPECTED_NETWORK_IN_NODE_WORKSPACE_UI') }))
})
afterEach(async () => {
  await act(async () => { root?.unmount(); root = undefined; setLang('zh-CN') })
  host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); await db.delete(); localStorage.clear()
  history.replaceState(null, '', previousUrl)
})

it('switches an actual official graph and its untouched request editor through all languages without any business write, then preserves an explicit author edit', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  const graph = buildOfficialAuthoringTemplate('long-novel', { locale: 'en' })
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, { name: 'Original flow', graph })
  await act(async () => { root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null, createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null }))))) })
  await settle(() => expect(host.querySelector('[data-authoring-node-template="story.concept"]')).not.toBeNull())
  await act(async () => { (host.querySelector('[data-authoring-node-template="story.concept"]') as HTMLElement).click() })
  await settle(() => expect(host.querySelector('.node-workspace-header > span')?.textContent).toBe('已保存'))
  const source = graph.nodes.find(node => node.templateId === 'story.concept')!
  const titleInput = host.querySelector<HTMLInputElement>('.node-inspector input:not([type="checkbox"])')!
  const request = host.querySelector<HTMLTextAreaElement>('.node-inspector textarea')!
  expect(titleInput.value).toBe(authoringNodeTitleV1(source, 'zh-CN'))
  const before = await snapshot(); request.focus()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { setLang(locale) })
    expect(host.querySelector('.node-inspector textarea')).toBe(request)
    expect(request.value).toBe(nodeDefaultsTranslator(locale)('requestConcept'))
    expect(titleInput.value).toBe(authoringNodeTitleV1(source, locale))
    expect(document.activeElement).toBe(request)
    if (locale !== 'zh-CN') expect(ownText(host)).not.toMatch(/\p{Script=Han}/u)
    expect(await snapshot()).toEqual(before)
  }
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(request, author)
    request.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await inputText(titleInput, author)
  await act(async () => { await flushPendingEditsV1() })
  const saved = JSON.parse((await db.nodeFlows.get(id))!.graphJson) as AuthoringNodeGraph
  const changed = saved.nodes.find(node => node.id === source.id)!
  expect(changed.title).toBe(author); expect(changed.config.request).toBe(author)
  expect(changed.systemTextV1?.title).toBeUndefined(); expect(changed.systemTextV1?.config?.request).toBeUndefined()
  const editedRows = await snapshot()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { setLang(locale) })
    expect(request.value).toBe(author); expect(titleInput.value).toBe(author)
    expect(authoringNodeRequestV1(changed, locale)).toBe(author)
    expect(await snapshot()).toEqual(editedRows)
  }
  expect(await assertRecordInScope(workspace.scope, 'nodeFlows', (await db.nodeFlows.get(id))!, { owner: 'work' })).toBe(true)
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)

it('creates the actual official chain from a foreign empty-state action and saves native defaults rather than source-language requests', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  await act(async () => { setLang('fr'); root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null, createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null }))))) })
  await settle(() => expect(Array.from(host.querySelectorAll('button')).some(button => button.textContent === nodeWorkspaceTranslator('fr')('createChain'))).toBe(true))
  const button = Array.from(host.querySelectorAll('button')).find(button => button.textContent === nodeWorkspaceTranslator('fr')('createChain'))!
  await act(async () => { button.click() })
  await settle(async () => expect(await db.nodeFlows.count()).toBe(1))
  const saved = (await db.nodeFlows.toArray())[0], graph = JSON.parse(saved.graphJson) as AuthoringNodeGraph
  expect(saved.name).toBe(nodeWorkspaceTranslator('fr')('creationChainName'))
  const text = [...graph.nodes.flatMap(node => [node.title, String(node.config.request ?? '')]), ...graph.groups!.map(group => group.title)].join('\n')
  expect(text).not.toMatch(/\p{Script=Han}/u)
  expect(graph.nodes.find(node => node.templateId === 'outline.plan')!.config.request).toBe(nodeDefaultsTranslator('fr')('requestDetail'))
  expect(await assertRecordInScope(workspace.scope, 'nodeFlows', saved, { owner: 'work' })).toBe(true)
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)
