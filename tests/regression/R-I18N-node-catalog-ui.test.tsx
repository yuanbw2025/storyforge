import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import NodeAuthoringWorkspace from '../../src/components/node-authoring/NodeAuthoringWorkspace'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { db } from '../../src/lib/db/schema'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../../src/lib/node-authoring/catalog'
import { emptyAuthoringGraph, type AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { assertRecordInScope } from '../../src/lib/workspace/scope'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { authoringTemplatePresentation, nodeCatalogTranslator } from '../../src/i18n/node-catalog'

prepareLanguageSwitches(['es', 'en'])

let host: HTMLDivElement, root: Root | undefined
const previousUrl = location.href
const authorTitle = '作者题名 {{title}} <b>原字</b> é 😀'
const authorSearch = '作者搜索 {{value}} é 😀'
const snapshot = async () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
async function settle(check: () => void | Promise<void>) {
  const deadline = Date.now() + 4_000
  let last: unknown
  do {
    try { await check(); return } catch (error) { last = error }
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 15)) })
  } while (Date.now() < deadline)
  throw last
}
async function inputText(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
beforeEach(async () => {
  await db.delete(); await db.open(); localStorage.clear()
  history.replaceState(null, '', '/?i18nPreview=1')
  setLang('zh-CN')
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('UNEXPECTED_NETWORK_IN_NODE_CATALOG_UI') }))
})
afterEach(async () => {
  await act(async () => { root?.unmount(); root = undefined; setLang('zh-CN') })
  host.remove(); vi.unstubAllGlobals(); await db.delete(); localStorage.clear()
  history.replaceState(null, '', previousUrl)
})

it('switches the actual library and inspector across six languages without changing any stored row, author text, focus or select value', async () => {
  const workspace = await seedCurrentWorkspace('Isolated 原作品 😀')
  const source = AUTHORING_NODE_BY_ID.get('chapter.quality-review')!
  const node: AuthoringNodeInstance = { id: 'owned-node', templateId: source.id, templateVersion: source.version,
    title: authorTitle, x: 0, y: 0, favorite: true, config: { ...defaultConfigForTemplate(source), mode: '审校' },
    inputs: structuredClone(source.inputs), outputs: structuredClone(source.outputs) }
  const flowId = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, {
    name: '作者节点图 中文 😀', graph: { ...emptyAuthoringGraph(), nodes: [node] },
  })
  await act(async () => {
    root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null,
      createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null })))))
  })
  await settle(() => expect(host.querySelector('[data-authoring-node-template="chapter.quality-review"]')).not.toBeNull())
  await act(async () => { (host.querySelector('[data-authoring-node-template="chapter.quality-review"]') as HTMLElement).click() })
  await settle(() => expect(host.querySelector('.node-workspace-header > span')?.textContent).toBe('已保存'))
  const library = host.querySelector('.node-library aside') as HTMLElement
  expect(library).not.toBeNull()
  const search = library.querySelector('input:not([type="checkbox"])') as HTMLInputElement
  await inputText(search, authorSearch)
  search.focus()
  const before = await snapshot()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const t = nodeCatalogTranslator(locale), presented = authoringTemplatePresentation(locale, source.id)
    expect(library.querySelector('input:not([type="checkbox"])')).toBe(search)
    expect(search.value).toBe(authorSearch)
    expect(document.activeElement).toBe(search)
    expect(search.placeholder).toBe(t('searchPlaceholder'))
    expect(library.textContent).toContain(t('libraryTitle'))
    expect(library.textContent).toContain(t('libraryEmpty'))
    expect(library.textContent).toContain(authorTitle)
    if (locale !== 'zh-CN') expect(library.textContent?.split(authorTitle).join('')).not.toMatch(/\p{Script=Han}/u)
    const select = Array.from(host.querySelectorAll<HTMLSelectElement>('.node-inspector select')).find(row => row.getAttribute('aria-label') === presented.parameters?.find(p => p.key === 'mode')?.label)
    expect(select).toBeDefined()
    expect(select!.value).toBe('审校')
    const parameter = presented.parameters!.find(p => p.key === 'mode')!
    expect(Array.from(select!.options).map(option => [option.value, option.textContent])).toEqual(parameter.options!.map(value => [value, parameter.optionLabels[value]]))
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('.node-inspector input')).some(input => input.value === authorTitle)).toBe(true)
    expect(await snapshot()).toEqual(before)
  }
  expect(fetch).not.toHaveBeenCalled()
  expect(await assertRecordInScope(workspace.scope, 'nodeFlows', (await db.nodeFlows.get(flowId))!, { owner: 'work' })).toBe(true)

  // This is an explicit author add action; only its new default title is native.
  await act(async () => { setLang('es') })
  await inputText(search, '')
  const label = authoringTemplatePresentation('es', 'world.origin').label
  const add = Array.from(library.querySelectorAll('button')).find(button => button.querySelector('span.font-medium')?.textContent === label)
  expect(add).toBeDefined()
  await act(async () => { add!.click(); setLang('en') })
  await settle(async () => {
    const saved = JSON.parse((await db.nodeFlows.get(flowId))!.graphJson)
    expect(saved.nodes).toHaveLength(2)
    const added = saved.nodes.find((row: AuthoringNodeInstance) => row.id !== node.id)
    expect(added.title).toBe(label)
    expect(added.inputs).toEqual(AUTHORING_NODE_BY_ID.get('world.origin')!.inputs)
    expect(added.outputs).toEqual(AUTHORING_NODE_BY_ID.get('world.origin')!.outputs)
    expect(added.config).toEqual(defaultConfigForTemplate(AUTHORING_NODE_BY_ID.get('world.origin')!))
    expect(saved.nodes.find((row: AuthoringNodeInstance) => row.id === node.id).title).toBe(authorTitle)
  })
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)

it('keeps unknown author select values and custom port labels visible and unchanged in all six languages', async () => {
  const workspace = await seedCurrentWorkspace('Isolated custom graph')
  const source = AUTHORING_NODE_BY_ID.get('chapter.quality-review')!
  const customMode = '作者模式 {{mode}} <b>原字</b> 😀', customPort = '作者端口 {{port}} é 😀'
  const node: AuthoringNodeInstance = { id: 'custom-node', templateId: source.id, templateVersion: source.version,
    title: 'Original node', x: 0, y: 0, config: { ...defaultConfigForTemplate(source), mode: customMode },
    inputs: source.inputs.map((port, index) => index ? { ...port } : { ...port, label: customPort }), outputs: structuredClone(source.outputs) }
  const flowId = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, { graph: { ...emptyAuthoringGraph(), nodes: [node] } })
  await act(async () => {
    root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null,
      createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null })))))
  })
  await settle(() => expect(host.querySelector('[data-authoring-node-template="chapter.quality-review"]')).not.toBeNull())
  await act(async () => { (host.querySelector('[data-authoring-node-template="chapter.quality-review"]') as HTMLElement).click() })
  await settle(() => expect(host.querySelector('.node-workspace-header > span')?.textContent).toBe('已保存'))
  const before = await snapshot()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const parameter = authoringTemplatePresentation(locale, source.id).parameters!.find(row => row.key === 'mode')!
    const select = Array.from(host.querySelectorAll<HTMLSelectElement>('.node-inspector select')).find(row => row.getAttribute('aria-label') === parameter.label)!
    expect(select.value).toBe(customMode)
    expect(select.selectedOptions[0].textContent).toBe(customMode)
    expect(Array.from(select.options).map(option => option.value)).toEqual([customMode, ...parameter.options!])
    expect(host.querySelector('.node-inspector')?.textContent).toContain(customPort)
    expect(host.querySelector('[data-authoring-node-template="chapter.quality-review"]')?.textContent).toContain(customPort)
    expect(await snapshot()).toEqual(before)
  }
  expect(JSON.parse((await db.nodeFlows.get(flowId))!.graphJson).nodes[0].inputs[0].label).toBe(customPort)
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)
