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
import { emptyAuthoringGraph, type AuthoringNodeInstance, type AuthoringNodeGraph } from '../../src/lib/node-authoring/contracts'
import { validateAuthoringGraph } from '../../src/lib/node-authoring/graph'
import * as executor from '../../src/lib/node-authoring/executor'
import * as usageLog from '../../src/lib/ai/usage-log'
import { stampNewRecord, assertRecordInScope } from '../../src/lib/workspace/scope'
import { buildRagLibrary } from '../../src/lib/retrieval/rag-library'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { registerPendingDraftFlusherV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { getLang, setLang } from '../../src/i18n'
import { detailGenerationTranslatorV1 } from '../../src/i18n/detail-generation-source'
import master from '../fixtures/i18n/master-detail-authoring-legacy-v1.json'
import gold from '../fixtures/i18n/node-detail-legacy-v1.json'
import type { AIConfig, ChatMessage, NodeFlow, OutlineNode, WorkspaceScope } from '../../src/lib/types'

prepareLanguageSwitches()

const scope = master.input.scope as WorkspaceScope, config = master.config as AIConfig, oldAI = useAIConfigStore.getState()
let root: Root | undefined, host: HTMLDivElement, release = () => {}, unregister = () => {}
const pending: Promise<unknown>[] = [], usage: Promise<unknown>[] = [], requests: ChatMessage[][] = []
async function settle(check: () => void | Promise<void>) {
  const deadline = performance.now() + 5_000
  let last: unknown
  do {
    try { await check(); return } catch (error) { last = error }
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 15)) })
  } while (performance.now() < deadline)
  throw last
}
function node(templateId: string, id: string): AuthoringNodeInstance {
  const template = AUTHORING_NODE_BY_ID.get(templateId)!
  return { id, templateId, templateVersion: 1, title: 'Original ' + id, x: 0, y: 0,
    config: defaultConfigForTemplate(template), inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs) }
}
async function flowFixture(): Promise<NodeFlow> {
  const volumeId = await db.outlineNodes.add(stampNewRecord<OutlineNode>(scope, 'outlineNodes', {
    projectId: scope.projectId, parentId: null, type: 'volume', title: 'Original volume', summary: 'Original volume summary', order: 0, createdAt: 1, updatedAt: 1,
  }, { owner: 'work' })) as number
  await db.outlineNodes.update(master.snapshot.outlineNodeId, { parentId: volumeId })
  const entries = await buildRagLibrary({ projectId: scope.projectId, scope, worldGroupId: null })
  const volume = node('outline.volume', 'volume'), chapter = node('outline.chapter', 'chapter'), detail = structuredClone(gold.node) as AuthoringNodeInstance
  for (const [item, id] of [[volume, volumeId], [chapter, master.snapshot.outlineNodeId]] as const) {
    const entry = entries.find(row => row.tableName === 'outlineNodes' && row.recordId === id && row.fieldKey === 'title')!
    expect(entry).toBeDefined()
    item.binding = { mode: 'live', ref: { documentId: entry.documentId, fieldKey: entry.fieldKey, target: 'outlineNodes' } }
  }
  const graph: AuthoringNodeGraph = { ...emptyAuthoringGraph(), nodes: [volume, chapter, detail], edges: [
    { id: 'volume-chapter', sourceNodeId: volume.id, sourcePortId: 'candidate', targetNodeId: chapter.id, targetPortId: 'volume' },
    { id: 'chapter-detail', sourceNodeId: chapter.id, sourcePortId: 'candidate', targetNodeId: detail.id, targetPortId: 'chapter' },
  ] }
  expect(validateAuthoringGraph(graph)).toEqual([])
  const id = await useNodeFlowStore.getState().createFlow(scope.projectId, null, { graph })
  return (await db.nodeFlows.get(id))!
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('en')
  vi.spyOn(Date, 'now').mockReturnValue(master.clock)
  await db.delete(); await db.open()
  for (const [table, rows] of Object.entries(master.tables)) if (rows.length) await db.table(table).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config: structuredClone(config), presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 131072)
  pending.length = 0; usage.length = 0; requests.length = 0
  const original = executor.runAuthoringGraph, record = usageLog.recordUsage
  vi.spyOn(executor, 'runAuthoringGraph').mockImplementation(input => { const result = original(input); pending.push(result); return result })
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const result = record.call(this, input); usage.push(result); return result })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl.replace(/\/$/, '') + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_EXTERNAL_REQUEST')
    requests.push(JSON.parse(String(init.body)).messages)
    return Response.json({ choices: [{ message: { content: gold.output }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  release(); unregister()
  await act(async () => { await Promise.allSettled(pending); root?.unmount(); root = undefined })
  await Promise.allSettled(usage); host.remove(); db.close(); setLang('zh-CN')
  resetModelCapacityForTestsV1(); useAIConfigStore.setState(oldAI, true)
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it('keeps the clicked English request through a real pending-save barrier, a French UI switch, source assembly and the registered model client', async () => {
  const flow = await flowFixture(), project = (await db.projects.get(scope.projectId))!
  await act(async () => { root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null,
    createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project, worldGroupId: null }))))) })
  await settle(() => expect(host.querySelector('[data-authoring-node-template="outline.plan"]')).not.toBeNull())
  await settle(() => expect(host.querySelector('.node-workspace-header > span')?.textContent).toBe('Saved'))
  let waiting = false
  const gate = new Promise<void>(resolve => { release = resolve })
  unregister = registerPendingDraftFlusherV1(async () => { waiting = true; await gate })
  const run = host.querySelector('.node-workspace-header .lucide-play')?.closest('button')
  expect(run).not.toBeNull()
  await act(async () => { run!.click() })
  await settle(() => expect(waiting).toBe(true))
  expect(requests).toHaveLength(0); expect(await db.nodeRuns.count()).toBe(0)
  await act(async () => { setLang('fr') })
  expect(getLang()).toBe('fr')
  await act(async () => { release() })
  await settle(async () => expect((await db.nodeRuns.where('flowId').equals(flow.id!).first())?.status).toBe('completed'))
  const saved = (await db.nodeRuns.where('flowId').equals(flow.id!).first())!
  expect(executor.parseAuthoringExecutionPlan(saved.executionPlanJson)?.detailInstructionLanguage?.locale).toBe('en')
  expect(executor.runAuthoringGraph).toHaveBeenCalledTimes(1)
  expect(vi.mocked(executor.runAuthoringGraph).mock.calls[0][0].instructionLocale).toBe('en')
  expect(requests).toHaveLength(1)
  expect(requests[0].some(message => message.content === detailGenerationTranslatorV1('en')('enhancedSystem'))).toBe(true)
  expect(requests[0].map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  expect(await db.detailedOutlines.count()).toBe(0)
  expect(await assertRecordInScope(scope, 'nodeRuns', saved, { owner: 'work' })).toBe(true)
  expect(getLang()).toBe('fr')
}, 30_000)

it.each(['paused', 'failed'] as const)('never resumes a %s run as a full run after removal of its target', async status => {
  const flow = await flowFixture(), project = (await db.projects.get(scope.projectId))!
  const graph = JSON.parse(flow.graphJson) as AuthoringNodeGraph
  const targetNodeId = graph.nodes[2].id
  const plan = executor.buildAuthoringExecutionPlan({ graph, targetNodeId })
  const id = await db.nodeRuns.add(stampNewRecord(scope, 'nodeRuns', {
    projectId: flow.projectId, flowId: flow.id!, status, inputSnapshotsJson: '{}', nodeResultsJson: '{}',
    executionPlanJson: JSON.stringify(plan), graphSnapshotJson: flow.graphJson,
    startedAt: master.clock, updatedAt: master.clock,
  }, { owner: 'work' }))
  const before = await db.nodeRuns.get(id)
  const edited = { ...graph, nodes: graph.nodes.slice(0, 2), edges: graph.edges.slice(0, 1) }
  await useNodeFlowStore.getState().saveFlow({ ...flow, graphJson: JSON.stringify(edited) })
  await act(async () => { root!.render(createElement(MemoryRouter, null, createElement(DialogProvider, null,
    createElement(ToastProvider, null, createElement(NodeAuthoringWorkspace, { project, worldGroupId: null }))))) })
  const button = (text: string) => Array.from(host.querySelectorAll('button')).find(el => el.textContent === text)
  await settle(() => expect(button('Resume run')).toBeDefined())
  await act(async () => { button('Resume run')!.click() })
  expect(button('Resume run')!.disabled).toBe(true)
  expect(button('Run all')?.disabled).toBe(false)
  expect(host.textContent).toContain('The target node is missing')
  for (const [locale, message] of [
    ['fr', 'Le nœud cible est absent'], ['de', 'Der Zielknoten fehlt'],
    ['it', 'Il nodo di destinazione non è più presente'], ['es', 'Falta el nodo de destino'],
    ['zh-CN', '上次运行的目标节点已不存在'],
  ] as const) {
    await act(async () => { setLang(locale) })
    expect(host.textContent).toContain(message)
  }
  expect(executor.runAuthoringGraph).not.toHaveBeenCalled()
  expect(requests).toHaveLength(0)
  expect(await db.nodeRuns.toArray()).toEqual([before])
})
