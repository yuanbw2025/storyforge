import { authoringGraphFailure, describeAuthoringGraphIssues, validateAuthoringGraph } from '../../src/lib/node-authoring/graph'
import { withNewCatalogNodeTitleV1 } from '../../src/i18n/node-defaults'
import { authoringPortPresentationLabel } from '../../src/i18n/node-catalog'
import { nodeWorkspaceFailureText } from '../../src/i18n/node-workspace'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import NodeAuthoringWorkspace from '../../src/components/node-authoring/NodeAuthoringWorkspace'
import QualityNodeActions from '../../src/components/node-authoring/QualityNodeActions'
import RevisionNodeSelection from '../../src/components/node-authoring/RevisionNodeSelection'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { db } from '../../src/lib/db/schema'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../../src/lib/node-authoring/catalog'
import { AUTHORING_OFFICIAL_TEMPLATES } from '../../src/lib/node-authoring/templates'
import { CONTEXT_SOURCES } from '../../src/lib/registry/context-sources'
import { emptyAuthoringGraph, type AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { assertRecordInScope } from '../../src/lib/workspace/scope'
import { flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import * as qualityExecution from '../../src/lib/node-authoring/quality-execution'
import { registeredSourceLabelTextV1 } from '../../src/i18n/registered-source-labels.generated'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { nodeSourceLabel, nodeOfficialTemplatePresentation, nodeWorkspaceTranslator } from '../../src/i18n/node-workspace'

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
const makeNode = (id: string): AuthoringNodeInstance => {
  const template = AUTHORING_NODE_BY_ID.get(id)!
  return { id: 'node-' + id, templateId: id, templateVersion: 1, title: 'Author node', x: 0, y: 0,
    config: defaultConfigForTemplate(template), inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs) }
}
const ownText = (element: Element) => {
  const clone = element.cloneNode(true) as Element
  clone.querySelectorAll('[data-node-original-diagnostic] pre').forEach(node => node.remove())
  return clone.textContent ?? ''
}
beforeEach(async () => {
  await db.delete(); await db.open(); localStorage.clear()
  history.replaceState(null, '', '/'); await changeLanguage('zh-CN')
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

it('localizes validation failures including built-in node and port captions, leaving custom names and graphs intact', async () => {
  const template = [...AUTHORING_NODE_BY_ID.values()].find(row => row.inputs.some(port => port.required))!
  const graph = emptyAuthoringGraph()
  const node = withNewCatalogNodeTitleV1({ ...makeNode(template.id), title: template.label }, 'zh-CN')
  graph.nodes = [node]
  const input = node.inputs.find(port => port.required)!
  const before = structuredClone(graph)
  const report = validateAuthoringGraph(graph)
  expect(report.some(issue => issue.code === 'required-port')).toBe(true)
  const failure = authoringGraphFailure(describeAuthoringGraphIssues(graph))
  expect(failure.message).toBe(report.map(item => item.message).join('；'))
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const text = nodeWorkspaceFailureText(locale, failure, 'errorGraph')
    expect(text).toContain(authoringPortPresentationLabel(locale, template.id, 'inputs', input))
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
  }
  expect(graph).toEqual(before)
  const custom = structuredClone(graph)
  custom.nodes[0].title = author
  custom.nodes[0].inputs.find(port => port.required)!.label = '原输入 {p1}'
  const displayed = authoringGraphFailure(describeAuthoringGraphIssues(custom)).formatNative('en')
  expect(displayed).toContain(author)
  expect(displayed).toContain('原输入 {p1}')
  expect(validateAuthoringGraph(graph)).toEqual(report)
})

it('projects all current source labels and official template labels without executing or changing registry/template entries', async () => {
  const sources = CONTEXT_SOURCES.map(row => ({ ...row })), templates = AUTHORING_OFFICIAL_TEMPLATES.map(row => ({ ...row }))
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const labels = CONTEXT_SOURCES.map(source => nodeSourceLabel(locale, source))
    const prior = sources.findIndex(row => row.key === 'longformDraftPredecessors')
    expect(labels[prior]).toBe(registeredSourceLabelTextV1(locale, 'longformDraftPredecessors'))
    const views = AUTHORING_OFFICIAL_TEMPLATES.map(row => nodeOfficialTemplatePresentation(locale, row))
    if (locale === 'zh-CN') { expect(labels).toEqual(sources.map(row => row.label)); expect(views).toEqual(templates) }
    else expect([...labels, ...views.flatMap(row => [row.name, row.description])].join('\n')).not.toMatch(/\p{Script=Han}/u)
    expect(views.map(row => row.build)).toEqual(templates.map(row => row.build))
  }
  expect(CONTEXT_SOURCES).toEqual(sources); expect(AUTHORING_OFFICIAL_TEMPLATES).toEqual(templates)
  expect(() => nodeSourceLabel('de', { key: 'longformDraftPredecessors', label: 'Changed' })).toThrow('I18N_NODE_SOURCE_LABEL_CHANGED')
  expect(() => nodeSourceLabel('en', { key: 'untranslated-new-source', label: '新来源' })).toThrow('I18N_NODE_SOURCE_LABEL_CHANGED')
  expect(() => nodeSourceLabel('en', { ...sources[0], label: '修改来源' })).toThrow('I18N_NODE_SOURCE_LABEL_CHANGED')
  expect(() => nodeOfficialTemplatePresentation('fr', { ...templates[0], description: 'Changed source' })).toThrow('I18N_NODE_OFFICIAL_LABEL_CHANGED')
  expect(fetch).not.toHaveBeenCalled()
})

it('switches the whole source selector, toolbar, template menu and status in place with all database rows, focus and author text unchanged', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  const node = makeNode('source.project-context'); node.config.sourceKeys = ['worldview', 'storyCore']
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, { name: 'Author graph', graph: { ...emptyAuthoringGraph(), nodes: [node] } })
  await act(async () => { root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null, createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null }))))) })
  await settle(() => expect(host.querySelector('[data-authoring-node-template="source.project-context"]')).not.toBeNull())
  await act(async () => { (host.querySelector('[data-authoring-node-template="source.project-context"]') as HTMLElement).click() })
  await settle(() => expect(host.querySelector('.node-workspace-header > span')?.textContent).toBe('已保存'))
  await act(async () => { (host.querySelector('button[aria-label="选择官方模板"]') as HTMLButtonElement).click() })
  const input = host.querySelector<HTMLInputElement>('input[aria-label="节点图名称"]')!
  await inputText(input, author)
  await act(async () => { await flushPendingEditsV1() })
  input.focus()
  const before = await snapshot(), sourceControls = Array.from(host.querySelectorAll<HTMLInputElement>('.node-inspector input[type="checkbox"]'))
  expect(sourceControls.length).toBe(CONTEXT_SOURCES.filter(row => row.key !== 'ragSelection').length)
  const selected = sourceControls.map(input => input.checked)
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const nw = nodeWorkspaceTranslator(locale)
    expect(host.querySelector('.node-workspace-header > span')?.textContent).toBe(nw('saved'))
    expect(host.querySelector('input[aria-label="' + nw('flowName') + '"]')).toBe(input)
    expect(input.value).toBe(author); expect(document.activeElement).toBe(input)
    expect(sourceControls.map(input => input.checked)).toEqual(selected)
    expect(Array.from(host.querySelectorAll<HTMLInputElement>('.node-inspector input[type="checkbox"]'))).toEqual(sourceControls)
    for (const source of CONTEXT_SOURCES.filter(row => row.key !== 'ragSelection')) expect(host.querySelector('.node-inspector')?.textContent).toContain(nodeSourceLabel(locale, source))
    expect(host.textContent).toContain(nodeOfficialTemplatePresentation(locale, AUTHORING_OFFICIAL_TEMPLATES[0]).name)
    if (locale !== 'zh-CN') expect(ownText(host).split(author).join('')).not.toMatch(/\p{Script=Han}/u)
    expect(await snapshot()).toEqual(before)
  }
  expect(await assertRecordInScope(workspace.scope, 'nodeFlows', (await db.nodeFlows.get(id))!, { owner: 'work' })).toBe(true)
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)

it('retains a failed-save draft and raw diagnostic while changing only its native summary and retry label', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, { name: 'Original graph' })
  await act(async () => { root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null, createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null }))))) })
  await settle(() => expect(host.querySelector('input[aria-label="节点图名称"]')).not.toBeNull())
  const original = useNodeFlowStore.getState().saveFlow, failure = '底层原始故障 <img src=x onerror=bad()> {{key}} 😀'
  const save = vi.fn().mockRejectedValue(new Error(failure)); useNodeFlowStore.setState({ saveFlow: save })
  try {
    const input = host.querySelector<HTMLInputElement>('input[aria-label="节点图名称"]')!
    await inputText(input, author)
    await act(async () => { await flushPendingEditsV1().catch(() => undefined) })
    await settle(() => expect(host.querySelector('[data-node-original-diagnostic] pre')?.textContent).toBe(failure))
    // Wait for the original autosave timer before measuring locale-only work.
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 750)) })
    const before = await snapshot(), calls = save.mock.calls.length
    for (const locale of SUPPORTED_LOCALES) {
      await act(async () => { await changeLanguage(locale) })
      const nw = nodeWorkspaceTranslator(locale), alert = host.querySelector('[role="alert"]')!
      expect(alert.querySelector('p')?.textContent).toBe(nw('errorSave'))
      expect(alert.querySelector('pre')?.textContent).toBe(failure)
      expect(alert.querySelector('details')?.open).toBe(false)
      expect(alert.querySelector('img')).toBeNull()
      expect(input.value).toBe(author)
      if (locale !== 'zh-CN') expect(ownText(alert)).not.toMatch(/\p{Script=Han}/u)
      expect(save.mock.calls).toHaveLength(calls); expect(await snapshot()).toEqual(before)
    }
    expect((await db.nodeFlows.get(id))!.name).toBe('Original graph')
  } finally {
    useNodeFlowStore.setState({ saveFlow: original })
    // Resolve this fixture's deliberately failed write before unmounting its
    // flusher; a later test must not inherit an unresolved author-save failure.
    await act(async () => { await flushPendingEditsV1() })
  }
  expect(fetch).not.toHaveBeenCalled()
}, 30_000)

it.each(['quality', 'revision'] as const)('switches the actual %s panel including its read failure without repeating reads on language changes', async kind => {
  const workspace = await seedCurrentWorkspace('Original work')
  const node = makeNode(kind === 'quality' ? 'chapter.quality-review' : 'chapter.quality-revision')
  const read = vi.spyOn(qualityExecution, 'resolveQualityAuthoringChapterV1')
  const title = 'Missing author chapter 原文 {p0}'
  node.config.chapterTitle = title
  await act(async () => { root!.render(kind === 'quality'
    ? createElement(QualityNodeActions, { projectId: workspace.scope.projectId, worldGroupId: null, node, ready: false })
    : createElement(RevisionNodeSelection, { projectId: workspace.scope.projectId, worldGroupId: null, node, onConfigChange: vi.fn() })) })
  await settle(() => expect(host.querySelector('[role="alert"] p')).not.toBeNull())
  const before = await snapshot(), reads = read.mock.calls.length
  expect(reads).toBeGreaterThan(0)
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const expected = projectCopyTranslator(locale).text('/source_da154cb6b732849cd19aab1e', { p0: title })
    expect(host.querySelector('[role="alert"] p')?.textContent).toBe(expected)
    expect(expected).toContain(title)
    expect(host.querySelector('[data-node-original-diagnostic]')).toBeNull()
    if (locale !== 'zh-CN') expect(ownText(host).split(title).join('')).not.toMatch(/\p{Script=Han}|\/source_/u)
    expect(read).toHaveBeenCalledTimes(reads)
    expect(await snapshot()).toEqual(before)
  }
  expect(fetch).not.toHaveBeenCalled()
})

it('retranslates an open destructive confirmation while retaining its captured author title and cancelling without any deletion', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, { name: author })
  await act(async () => { root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null, createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null }))))) })
  await settle(() => expect(host.querySelector('button[aria-label="删除当前节点图"]')).not.toBeNull())
  await act(async () => { (host.querySelector('button[aria-label="删除当前节点图"]') as HTMLButtonElement).click() })
  await settle(() => expect(host.querySelector('[role="dialog"]')).not.toBeNull())
  const modal = host.querySelector('[role="dialog"]')!, before = await snapshot()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const nw = nodeWorkspaceTranslator(locale)
    expect(host.querySelector('[role="dialog"]')).toBe(modal)
    expect(modal.textContent).toContain(nw('deleteFlowTitle', { name: author }))
    expect(modal.textContent).toContain(nw('deleteFlowWarning'))
    if (locale !== 'zh-CN') expect(modal.textContent!.split(author).join('')).not.toMatch(/\p{Script=Han}/u)
    expect(modal.querySelector('b')).toBeNull()
    expect(await snapshot()).toEqual(before)
  }
  await act(async () => { modal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  await settle(() => expect(host.querySelector('[role="dialog"]')).toBeNull())
  expect((await db.nodeFlows.get(id))?.name).toBe(author)
  expect(await snapshot()).toEqual(before); expect(fetch).not.toHaveBeenCalled()
}, 30_000)


it('captures the new blank graph name before a pending-save wait and preserves its original owner through a UI language change', async () => {
  const workspace = await seedCurrentWorkspace('Original work')
  await act(async () => { await changeLanguage('en'); root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null, createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project: workspace.project, worldGroupId: null }))))) })
  await settle(() => expect(Array.from(host.querySelectorAll('button')).some(button => button.textContent === 'Create a blank node graph')).toBe(true))
  let release = () => {}, waiting = false
  const gate = new Promise<void>(resolve => { release = resolve })
  const unregister = registerPendingDraftFlusherV1(async () => { waiting = true; await gate })
  try {
    const create = Array.from(host.querySelectorAll('button')).find(button => button.textContent === 'Create a blank node graph')!
    await act(async () => { create.click() })
    await settle(() => expect(waiting).toBe(true))
    expect(await db.nodeFlows.count()).toBe(0)
    await act(async () => { await changeLanguage('fr'); release() })
    await settle(async () => expect(await db.nodeFlows.count()).toBe(1))
    const saved = (await db.nodeFlows.toArray())[0]
    expect(saved.name).toBe('Untitled node graph')
    expect(JSON.parse(saved.graphJson)).toEqual(emptyAuthoringGraph())
    expect(await assertRecordInScope(workspace.scope, 'nodeFlows', saved, { owner: 'work' })).toBe(true)
    expect(fetch).not.toHaveBeenCalled()
  } finally { release(); unregister() }
}, 30_000)
