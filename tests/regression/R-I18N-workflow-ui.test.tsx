import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import PromptWorkflowsPanel from '../../src/components/settings/prompt/PromptWorkflowsPanel'
import WorkflowEditor from '../../src/components/settings/prompt/WorkflowEditor'
import WorkflowCanvas from '../../src/components/settings/prompt/WorkflowCanvas'
import WorkflowStepCard from '../../src/components/settings/prompt/WorkflowStepCard'
import WorkflowFailure from '../../src/components/settings/prompt/WorkflowFailure'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { changeLanguage, setLang, getLang } from '../../src/i18n'
import emergency from '../../src/i18n/emergency.json'
import { WORKFLOW_UI_CATALOGS, displayWorkflowFailure } from '../../src/i18n/workflow-ui'
import { MessageContractError } from '../../src/i18n/core'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { translateWorkflowUi as wt, workflowFailureText, WorkflowUiError, WorkflowInputError } from '../../src/i18n/workflow-ui'
import { useWorkflowStore } from '../../src/stores/workflow'
import { usePromptStore } from '../../src/stores/prompt'
import { db } from '../../src/lib/db/schema'
import type { PromptWorkflow, PromptTemplate } from '../../src/lib/types'
import { createLinearWorkflowGraph, validateWorkflowGraph, compileWorkflowGraph } from '../../src/lib/workflow/graph'
import { parseImportedWorkflows, serializeWorkflows } from '../../src/lib/workflow/import-export'
import { migrateLegacyWorkflowV1, previewLegacyWorkflowMigrationV1 } from '../../src/lib/node-authoring/legacy-workflow-migration'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement
let root: Root
const mount = (element: ReactElement) => act(async () => root.render(<MemoryRouter><DialogProvider><ToastProvider>{element}</ToastProvider></DialogProvider></MemoryRouter>))
const button = (key: Parameters<typeof wt>[1]) => {
  const result = [...host.querySelectorAll('button')].find(element => element.textContent?.trim().replace(/\s*\*$/, '') === wt(getLang(), key))
  expect(result, key).toBeTruthy(); return result!
}
const input = async (element: HTMLInputElement | HTMLTextAreaElement, value: string) => act(async () => {
  const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value)
  element.dispatchEvent(new Event('input', { bubbles: true }))
})
const surfaceText = () => host.textContent + [...host.querySelectorAll('[placeholder],[title],[aria-label]')]
  .flatMap(element => ['placeholder', 'title', 'aria-label'].map(name => element.getAttribute(name) ?? '')).join(' ')
function authoredWorkflow(): PromptWorkflow {
  const steps: PromptWorkflow['steps'] = [
    { stepId: 'a', label: 'AUTHOR_NODE_A', promptModuleKey: 'worldview.dimension', userHint: 'AUTHOR_HINT', saveTarget: { type: 'worldview-field', field: 'worldOrigin' }, userConfirmRequired: true },
    { stepId: 'b', label: 'AUTHOR_NODE_B', promptModuleKey: 'worldview.dimension', saveTarget: { type: 'worldview-field', field: 'powerHierarchy' } },
  ]
  return { scope: 'user', name: 'AUTHOR_FLOW', description: 'AUTHOR_DESCRIPTION', steps, graph: createLinearWorkflowGraph(steps), createdAt: 1, updatedAt: 2 }
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  await db.delete(); await db.open()
  useWorkflowStore.setState({ workflows: [], loaded: false, initializationIssue: null, initializationDiagnostic: null })
  await useWorkflowStore.getState().init()
  const template: PromptTemplate = { id: 8000, scope: 'user', moduleKey: 'worldview.dimension', promptType: 'generate', name: 'AUTHOR_TEMPLATE', description: 'AUTHOR_TEMPLATE_DESCRIPTION', systemPrompt: 'SYSTEM', userPromptTemplate: '{{manual}}', variables: ['manual'], variableBindings: [{ variable: 'manual', label: 'AUTHOR_BINDING', placeholder: 'AUTHOR_PLACEHOLDER', required: true }], isActive: true, createdAt: 1, updatedAt: 1 }
  usePromptStore.setState({ loaded: true, initializationIssue: null, templates: [template] })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); db.close(); setLang('zh-CN')
  window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllEnvs()
})

it('rejects runtime Han literals, including escapes, throughout the migrated workflow closure', () => {
  const paths = [
    ...['PromptWorkflowsPanel', 'WorkflowEditor', 'WorkflowCanvas', 'WorkflowExecutionGraph', 'WorkflowRunner', 'WorkflowStepCard', 'WorkflowFailure'].map(name => `components/settings/prompt/${name}.tsx`),
    'components/settings/prompt/workflow-helpers.ts', 'lib/workflow/graph.ts', 'lib/workflow/import-export.ts',
    'lib/node-authoring/legacy-workflow-migration.ts', 'stores/workflow.ts', 'i18n/workflow-ui.ts', 'i18n/use-workflow-ui.ts',
  ]
  for (const path of paths) {
    const source = readFileSync(resolve('src', path), 'utf8')
    const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const hits: string[] = []
    const visit = (node: ts.Node) => {
      if ((ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) hits.push(`${path}:${ast.getLineAndCharacterOfPosition(node.getStart()).line + 1}`)
      ts.forEachChild(node, visit)
    }
    visit(ast); expect(hits).toEqual([])
  }
})

it.each(SUPPORTED_LOCALES)('renders the %s workflow list and editor, without mutating original rows', async locale => {
  await changeLanguage(locale)
  const custom = authoredWorkflow(); custom.id = await db.promptWorkflows.add(custom); await useWorkflowStore.getState().reload()
  const before = await db.promptWorkflows.toArray()
  await mount(<PromptWorkflowsPanel />)
  expect(host.textContent).toContain(wt(locale, 'title'))
  if (locale !== 'zh-CN') expect(surfaceText()).not.toMatch(/\p{Script=Han}/u)
  const edit = host.querySelector<HTMLButtonElement>(`[aria-label="${wt(locale, 'editNamed', { name: custom.name })}"]`)!
  await act(async () => edit.click())
  expect(host.querySelector('textarea')?.value).toBe(custom.description)
  expect(host.querySelectorAll('option').length).toBeGreaterThan(40)
  if (locale !== 'zh-CN') expect(surfaceText()).not.toMatch(/\p{Script=Han}/u)
  expect(await db.promptWorkflows.toArray()).toEqual(before)
})

it('keeps unsaved fields, binding inputs, canvas positions and an open discard dialog through every language', async () => {
  const source = authoredWorkflow(); source.id = await db.promptWorkflows.add(source)
  await mount(<WorkflowEditor workflow={source} onClose={() => {}} />)
  const hint = host.querySelector<HTMLTextAreaElement>(`[aria-label="${wt('zh-CN', 'aiHint')}"]`)!
  const binding = host.querySelector<HTMLTextAreaElement>('[aria-label="AUTHOR_BINDING"]')!
  await input(hint, '作者原文 {literal}'); await input(binding, 'PRIVATE_BINDING_INPUT')
  const node = host.querySelector('[data-testid="workflow-node-a"]')
  const initialStyle = node?.getAttribute('style')
  await act(async () => button('back').click())
  const dialog = host.querySelector('[role="dialog"]')
  expect(dialog).toBeTruthy()
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('[role="dialog"]')).toBe(dialog)
    expect(dialog?.textContent).toContain(wt(locale, 'discardTitle'))
    expect(host.querySelector(`[aria-label="${wt(locale, 'aiHint')}"]`)).toBe(hint)
    expect(hint.value).toBe('作者原文 {literal}')
    expect(binding.value).toBe('PRIVATE_BINDING_INPUT')
    expect(host.querySelector('[data-testid="workflow-node-a"]')).toBe(node)
    expect(node?.getAttribute('style')).toBe(initialStyle)
  }
  expect(await db.promptWorkflows.get(source.id)).toEqual(source)
})

it('preserves a pending canvas connection while language changes', async () => {
  const source = authoredWorkflow(); const connect = vi.fn()
  await mount(<WorkflowCanvas workflow={source} selectedStepId="a" onSelectStep={() => {}} onAddStep={() => {}} onMoveNode={() => {}} onAddEdge={connect} onRemoveEdge={() => {}} onRemoveStep={() => {}} onViewportChange={() => {}} />)
  await act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="${wt('zh-CN', 'outputFrom', { label: 'AUTHOR_NODE_A' })}"]`)!.click())
  await act(async () => { await changeLanguage('de') })
  expect(host.textContent).toContain(wt('de', 'connecting', { label: 'AUTHOR_NODE_A' }))
  await act(async () => host.querySelector<HTMLButtonElement>(`[aria-label="${wt('de', 'connectTo', { label: 'AUTHOR_NODE_B' })}"]`)!.click())
  expect(connect).toHaveBeenCalledExactlyOnceWith('a', 'b')
  expect(source.graph).toEqual(authoredWorkflow().graph)
})

it('preserves edited output, optional input and review actions while translating labels and numeric units', async () => {
  const source = authoredWorkflow(); const extract = vi.fn(); const outputChange = vi.fn()
  await mount(<WorkflowStepCard step={source.steps[0]} index={0} result={{ stepId: 'a', status: 'done', output: 'INITIAL_OUTPUT', tokenUsage: { inputTokens: 12345, outputTokens: 6789, totalTokens: 19134 } }} isCurrent={false} onSkip={() => {}} onRetry={() => {}} onExtract={extract} onUserInputChange={() => {}} onOutputChange={outputChange} hasProject />)
  const output = host.querySelector<HTMLTextAreaElement>(`[aria-label="${wt('zh-CN', 'draftOutput')}"]`)!
  const authorInput = host.querySelector<HTMLTextAreaElement>(`[aria-label="${wt('zh-CN', 'userInput')}"]`)!
  await input(output, '作者原稿😀'); await input(authorInput, '作者补充')
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector(`[aria-label="${wt(locale, 'draftOutput')}"]`)).toBe(output)
    expect(output.value).toBe('作者原稿😀'); expect(authorInput.value).toBe('作者补充')
    expect(host.textContent).toContain(wt(locale, 'characters', { count: 5 }))
    expect(host.textContent).toContain(new Intl.NumberFormat(locale).format(12345))
  }
  await act(async () => button('extract').click())
  expect(extract).toHaveBeenCalledExactlyOnceWith('作者原稿😀')
  expect(outputChange).toHaveBeenLastCalledWith('作者原稿😀')
})

it('retranslates graph, input and unknown failures while showing raw diagnostics only in a collapsed leaf', async () => {
  const invalid = authoredWorkflow(); invalid.graph.edges.push({ edgeId: 'cycle', sourceStepId: 'b', targetStepId: 'a', targetVariable: 'worldContext' })
  let failure: unknown
  try { compileWorkflowGraph(invalid) } catch (error) { failure = error }
  expect(failure).toBeInstanceOf(WorkflowUiError)
  await mount(<WorkflowFailure cause={failure} />)
  const translated = host.querySelector('p')
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('p')?.textContent).toContain(wt(locale, 'graph_cycle'))
    expect(host.querySelector('p')).toBe(translated)
    expect(host.querySelector('details')).toBeNull()
    if (locale !== 'zh-CN') expect(workflowFailureText(locale, new WorkflowInputError('scopes', ['work', 'chapter']))).not.toMatch(/\p{Script=Han}/u)
  }
  await mount(<WorkflowFailure cause={new Error('原生底层原始错误 {unchanged}')} />)
  expect(host.querySelector('p')?.textContent).toBe(wt(getLang(), 'operationFailed'))
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('pre')?.textContent).toBe('原生底层原始错误 {unchanged}')
  expect(host.querySelector('pre')?.getAttribute('data-i18n-original-diagnostic')).toBe('workflow')
})

it.each(SUPPORTED_LOCALES)('keeps %s graph/import failures structured and rejects invalid entries before any writes', async locale => {
  const source = authoredWorkflow(); const before = await db.promptWorkflows.toArray()
  for (const invalid of [null, {}, [source, {}], { ...source, graph: null }, { ...source, assetId: 123 }, { ...source, graph: { ...source.graph, viewport: { x: 0, y: 0, zoom: Infinity } } }]) {
    let caught: unknown
    try { parseImportedWorkflows(invalid) } catch (error) { caught = error }
    expect(caught).toBeInstanceOf(WorkflowUiError)
    if (locale !== 'zh-CN') expect(workflowFailureText(locale, caught)).not.toMatch(/\p{Script=Han}/u)
  }
  source.graph.edges.push({ edgeId: 'bad', sourceStepId: 'missing', targetStepId: 'b', targetVariable: 'bad variable' })
  const issues = validateWorkflowGraph(source)
  expect(issues.map(issue => issue.code)).toEqual(['unknown-edge-source', 'invalid-target-variable'])
  if (locale !== 'zh-CN') for (const issue of issues) expect(workflowFailureText(locale, issue.failure)).not.toMatch(/\p{Script=Han}/u)
  expect(await db.promptWorkflows.toArray()).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('copies a %s formal graph with translated metadata and ports, preserving raw source and CAS', async locale => {
  const { scope } = await seedCurrentWorkspace('AUTHOR_PROJECT')
  const source = authoredWorkflow(); source.id = await db.promptWorkflows.add(source)
  const preview = previewLegacyWorkflowMigrationV1(source, locale)
  expect(preview.issues).toEqual([])
  if (locale !== 'zh-CN') expect(JSON.stringify(preview)).not.toMatch(/\p{Script=Han}/u)
  const id = await migrateLegacyWorkflowV1(source, scope.projectId, null, undefined, locale)
  const copied = await db.nodeFlows.get(id)
  expect(JSON.parse(copied!.graphJson)).toEqual(preview.graph)
  expect(copied!.name).toBe(wt(locale, 'conversion_name', { name: source.name }))
  expect(await db.promptWorkflows.get(source.id)).toEqual(source)
  expect(await db.worldviews.count()).toBe(0); expect(await db.nodeRuns.count()).toBe(0)
  expect(parseImportedWorkflows(JSON.parse(serializeWorkflows([source])), 3)[0].steps).toEqual(source.steps)
  await db.promptWorkflows.update(source.id!, { description: 'CHANGED_SOURCE' })
  await expect(migrateLegacyWorkflowV1(source, scope.projectId, null, undefined, locale)).rejects.toMatchObject({ key: 'conversion_changed' })
  expect(await db.nodeFlows.count()).toBe(1)
})

it.each(SUPPORTED_LOCALES)('validates the whole %s imported file before writing, then imports a valid file as user content', async locale => {
  await changeLanguage(locale); await mount(<PromptWorkflowsPanel />)
  const before = await db.promptWorkflows.toArray()
  const fileInput = host.querySelector<HTMLInputElement>('input[type="file"]')!
  const source = { ...authoredWorkflow(), id: 99999, scope: 'system', isDefault: true }
  const load = async (data: unknown) => {
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [{ text: async () => JSON.stringify(data) }] })
    await act(async () => { fileInput.dispatchEvent(new Event('change', { bubbles: true })) })
  }
  await load([source, {}])
  expect(await db.promptWorkflows.toArray()).toEqual(before)
  expect(host.textContent).toContain(wt(locale, 'exchange_format'))
  await load([source])
  await act(async () => { await vi.waitFor(() => expect(useWorkflowStore.getState().workflows).toHaveLength(before.length + 1)) })
  const after = await db.promptWorkflows.toArray()
  expect(after).toHaveLength(before.length + 1)
  expect(after.slice(0, before.length)).toEqual(before)
  expect(after[after.length - 1]).toMatchObject({ scope: 'user', name: source.name, steps: source.steps, graph: source.graph, isDefault: false })
  expect(after[after.length - 1]!.id).not.toBe(source.id)
  expect(host.textContent).toContain(wt(locale, 'importSuccess', { count: 1 }))
})

it('keeps every graph rejection structured and translatable without changing IDs or the invalid source', () => {
  const cases: [string, (source: PromptWorkflow) => void][] = [
    ['empty-step-id', source => { source.steps[0].stepId = '' }],
    ['duplicate-step-id', source => { source.steps[1].stepId = 'a' }],
    ['unsupported-version', source => { Object.assign(source.graph, { version: 99 }) }],
    ['missing-node', source => { source.graph.nodes.pop() }],
    ['unknown-node', source => { source.graph.nodes.push({ stepId: 'unknown', x: 1, y: 2 }) }],
    ['duplicate-node', source => { source.graph.nodes.push({ ...source.graph.nodes[0] }) }],
    ['invalid-position', source => { source.graph.nodes[0].x = NaN }],
    ['empty-edge-id', source => { source.graph.edges[0].edgeId = '' }],
    ['duplicate-edge-id', source => { source.graph.edges.push({ ...source.graph.edges[0], targetVariable: 'other' }) }],
    ['unknown-edge-source', source => { source.graph.edges[0].sourceStepId = 'unknown' }],
    ['unknown-edge-target', source => { source.graph.edges[0].targetStepId = 'unknown' }],
    ['self-edge', source => { source.graph.edges[0].targetStepId = 'a' }],
    ['empty-target-variable', source => { source.graph.edges[0].targetVariable = '' }],
    ['invalid-target-variable', source => { source.graph.edges[0].targetVariable = 'not a variable' }],
    ['duplicate-edge', source => { source.graph.edges.push({ ...source.graph.edges[0], edgeId: 'another' }) }],
    ['cycle', source => { source.graph.edges.push({ edgeId: 'reverse', sourceStepId: 'b', targetStepId: 'a', targetVariable: 'worldContext' }) }],
  ]
  for (const [code, mutate] of cases) {
    const source = authoredWorkflow(); mutate(source); const snapshot = structuredClone(source)
    const issues = validateWorkflowGraph(source)
    expect(issues.map(issue => issue.code), code).toContain(code)
    expect(() => compileWorkflowGraph(source)).toThrow(WorkflowUiError)
    for (const locale of SUPPORTED_LOCALES) for (const issue of issues) {
      const text = workflowFailureText(locale, issue.failure)
      expect(text).toBeTruthy()
      if (locale !== 'zh-CN') expect(text, `${locale}:${code}`).not.toMatch(/\p{Script=Han}/u)
    }
    expect(source).toEqual(snapshot)
  }
})

it.each(SUPPORTED_LOCALES)('reports %s unsupported migration data and missing formal inputs without silently copying part of a flow', async locale => {
  const { scope } = await seedCurrentWorkspace('MIGRATION_REJECTION')
  const source = authoredWorkflow(); source.steps[0].templateId = 123; source.steps[0].parameterValues = { custom: 'KEEP' }
  source.graph.edges[0].targetVariable = 'unsupported'; source.id = await db.promptWorkflows.add(source)
  const rejected = previewLegacyWorkflowMigrationV1(source, locale)
  expect(rejected.failures.map(failure => failure.key)).toEqual(expect.arrayContaining(['conversion_template', 'conversion_values', 'conversion_edge']))
  if (locale !== 'zh-CN') expect(rejected.issues.join('\n')).not.toMatch(/\p{Script=Han}/u)
  await expect(migrateLegacyWorkflowV1(source, scope.projectId, null, undefined, locale)).rejects.toBeInstanceOf(WorkflowUiError)
  expect(await db.nodeFlows.count()).toBe(0); expect(await db.promptWorkflows.get(source.id)).toEqual(source)
  const needsVolume = authoredWorkflow(); needsVolume.steps = [{ stepId: 'chapter', label: 'AUTHOR_CHAPTER', promptModuleKey: 'outline.chapter' }]
  needsVolume.graph = createLinearWorkflowGraph(needsVolume.steps)
  const preview = previewLegacyWorkflowMigrationV1(needsVolume, locale)
  expect(preview.failures.map(failure => failure.key)).toContain('formalGraph_required')
  expect(preview.issues.join('\n')).toContain(wt(locale, 'port_volume'))
  if (locale !== 'zh-CN') expect(preview.issues.join('\n')).not.toMatch(/\p{Script=Han}/u)
})

it('shows same-language emergency text for a missing workflow error translation and keeps strict operations blocked', async () => {
  await changeLanguage('en')
  const failure = new WorkflowUiError('graph_cycle')
  const original = WORKFLOW_UI_CATALOGS.en.graph_cycle
  Reflect.deleteProperty(WORKFLOW_UI_CATALOGS.en, 'graph_cycle')
  try {
    expect(() => workflowFailureText('en', failure)).toThrow(MessageContractError)
    expect(() => displayWorkflowFailure('en', failure)).toThrow(MessageContractError)
    vi.stubEnv('DEV', false)
    await mount(<WorkflowFailure cause={failure} />)
    expect(host.querySelector('p')?.textContent).toBe(emergency.en.unavailable)
    expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
    expect(host.textContent).not.toContain('graph_cycle')
  } finally { Reflect.set(WORKFLOW_UI_CATALOGS.en, 'graph_cycle', original) }
})
