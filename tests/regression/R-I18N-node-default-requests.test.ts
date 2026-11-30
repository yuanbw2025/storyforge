import { createQualityNodeFieldFlow } from '../helpers/quality002-node-field'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../../src/lib/node-authoring/catalog'
import { emptyAuthoringGraph, type AuthoringNodeInstance, type AuthoringNodeGraph } from '../../src/lib/node-authoring/contracts'
import { buildAuthoringCreationChainGraph } from '../../src/lib/node-authoring/creation-chain'
import { runAuthoringGraph, adoptAuthoringCandidate, parseAuthoringExecutionPlan, type AuthoringRunSnapshotMap } from '../../src/lib/node-authoring/executor'
import * as usageLog from '../../src/lib/ai/usage-log'
import { stampNewRecord, assertRecordInScope } from '../../src/lib/workspace/scope'
import { buildRagLibrary } from '../../src/lib/retrieval/rag-library'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { nodeDefaultsTranslator } from '../../src/i18n/node-defaults'
import master from '../fixtures/i18n/master-detail-authoring-legacy-v1.json'
import gold from '../fixtures/i18n/node-detail-legacy-v1.json'
import type { AIConfig, ChatMessage, NodeFlow, OutlineNode, WorkspaceScope } from '../../src/lib/types'

const scope = master.input.scope as WorkspaceScope, config = master.config as AIConfig, oldAI = useAIConfigStore.getState()
const requests: ChatMessage[][] = [], usage: Promise<unknown>[] = []
const previousUrl = location.href
function node(templateId: string, id: string): AuthoringNodeInstance {
  const template = AUTHORING_NODE_BY_ID.get(templateId)!
  return { id, templateId, templateVersion: 1, title: 'Original ' + id, x: 0, y: 0, config: defaultConfigForTemplate(template), inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs) }
}
async function fixture(): Promise<NodeFlow> {
  const volumeId = await db.outlineNodes.add(stampNewRecord<OutlineNode>(scope, 'outlineNodes', {
    projectId: scope.projectId, parentId: null, type: 'volume', title: 'Original volume', summary: 'Original volume summary', order: 0, createdAt: 1, updatedAt: 1,
  }, { owner: 'work' })) as number
  await db.outlineNodes.update(master.snapshot.outlineNodeId, { parentId: volumeId })
  const entries = await buildRagLibrary({ projectId: scope.projectId, scope, worldGroupId: null })
  const volume = node('outline.volume', 'volume'), chapter = node('outline.chapter', 'chapter'), detail = structuredClone(gold.node) as AuthoringNodeInstance
  const seed = buildAuthoringCreationChainGraph({ locale: 'en' }).graph.nodes.find(row => row.templateId === 'outline.plan')!
  detail.title = seed.title; detail.config.request = seed.config.request; detail.systemTextV1 = seed.systemTextV1
  for (const [item, id] of [[volume, volumeId], [chapter, master.snapshot.outlineNodeId]] as const) {
    const entry = entries.find(row => row.tableName === 'outlineNodes' && row.recordId === id && row.fieldKey === 'title')!
    expect(entry).toBeDefined(); item.binding = { mode: 'live', ref: { documentId: entry.documentId, fieldKey: entry.fieldKey, target: 'outlineNodes' } }
  }
  const graph: AuthoringNodeGraph = { ...emptyAuthoringGraph(), nodes: [volume, chapter, detail], edges: [
    { id: 'volume-chapter', sourceNodeId: volume.id, sourcePortId: 'candidate', targetNodeId: chapter.id, targetPortId: 'volume' },
    { id: 'chapter-detail', sourceNodeId: chapter.id, sourcePortId: 'candidate', targetNodeId: detail.id, targetPortId: 'chapter' },
  ] }
  const id = await useNodeFlowStore.getState().createFlow(scope.projectId, null, { graph })
  return (await db.nodeFlows.get(id))!
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('de')
  vi.spyOn(Date, 'now').mockReturnValue(master.clock)
  await db.delete(); await db.open()
  for (const [table, rows] of Object.entries(master.tables)) if (rows.length) await db.table(table).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config: structuredClone(config), presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 131072)
  requests.length = 0; usage.length = 0
  const record = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const result = record.call(this, input); usage.push(result); return result })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl.replace(/\/$/, '') + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_EXTERNAL_REQUEST')
    requests.push(JSON.parse(String(init.body)).messages)
    return Response.json({ choices: [{ message: { content: gold.output }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
})
afterEach(async () => {
  await Promise.allSettled(usage); db.close(); setLang('zh-CN'); history.replaceState(null, '', previousUrl)
  resetModelCapacityForTestsV1(); useAIConfigStore.setState(oldAI, true); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it.each(SUPPORTED_LOCALES)('%s sends the native default through the actual source gateway and registered client while preserving the original saved graph and author ownership', async locale => {
  const flow = await fixture(), graphBefore = (await db.nodeFlows.get(flow.id!))!.graphJson
  const result = await runAuthoringGraph({ flow, instructionLocale: locale })
  expect(result.run.status).toBe('completed')
  expect(requests).toHaveLength(1)
  const messages = requests[0].map(row => row.content).join('\n')
  expect(messages).toContain(nodeDefaultsTranslator(locale)('requestDetail'))
  if (locale !== 'zh-CN') expect(messages).not.toMatch(/\p{Script=Han}/u)
  expect(parseAuthoringExecutionPlan(result.run.executionPlanJson)?.systemTextLanguage?.locale).toBe(locale)
  const persisted = (await db.nodeRuns.get(result.run.id!))!
  const snapshots = JSON.parse(persisted.inputSnapshotsJson) as AuthoringRunSnapshotMap
  expect(snapshots.detail.config.request).toBe(nodeDefaultsTranslator('en')('requestDetail'))
  expect(snapshots.detail.effectiveConfig?.request).toBe(nodeDefaultsTranslator(locale)('requestDetail'))
  expect((await db.nodeFlows.get(flow.id!))!.graphJson).toBe(graphBefore)
  expect(await db.detailedOutlines.count()).toBe(0)
  expect(await assertRecordInScope(scope, 'nodeRuns', result.run, { owner: 'work' })).toBe(true)
})

it('resumes after a real close/reopen using frozen English defaults through a later French application choice', async () => {
  const flow = await fixture(), controller = new AbortController()
  const paused = await runAuthoringGraph({ flow, instructionLocale: 'en', signal: controller.signal, onUpdate: update => {
    if (parseAuthoringExecutionPlan(update.run.executionPlanJson)?.completedNodeIds.includes('chapter')) controller.abort('paused')
  } })
  expect(paused.run.status).toBe('paused'); expect(requests).toHaveLength(0)
  db.close(); await db.open(); setLang('fr')
  const result = await runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'es' })
  expect(result.run.status).toBe('completed'); expect(requests).toHaveLength(1)
  expect(requests[0].map(row => row.content).join('\n')).toContain(nodeDefaultsTranslator('en')('requestDetail'))
  expect(parseAuthoringExecutionPlan(result.run.executionPlanJson)?.systemTextLanguage?.locale).toBe('en')
})

it('rejects changed frozen default resources without updating the paused run or making any model request', async () => {
  const flow = await fixture(), controller = new AbortController()
  const paused = await runAuthoringGraph({ flow, instructionLocale: 'en', signal: controller.signal, onUpdate: update => {
    if (parseAuthoringExecutionPlan(update.run.executionPlanJson)?.completedNodeIds.includes('chapter')) controller.abort('paused')
  } })
  expect(paused.run.status).toBe('paused')
  const plan = parseAuthoringExecutionPlan(paused.run.executionPlanJson)!
  plan.systemTextLanguage!.resourceVersion = '0'.repeat(64)
  await db.nodeRuns.update(paused.run.id!, { executionPlanJson: JSON.stringify(plan) })
  const before = await db.nodeRuns.get(paused.run.id!)
  await expect(runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'fr' })).rejects.toThrow()
  expect(await db.nodeRuns.get(paused.run.id!)).toEqual(before); expect(requests).toHaveLength(0)
})


it('keeps the original formal field producer guard while sending a native default, then adopts only through the real author boundary', async () => {
  const f = await createQualityNodeFieldFlow('story', 1)
  const source = buildAuthoringCreationChainGraph({ locale: 'en' }).graph.nodes.find(row => row.templateId === 'story.concept')!
  const node = { ...source, id: 'field', config: { ...source.config, candidateCount: 1 } }
  const flow = { ...f.flow, graphJson: JSON.stringify({ ...emptyAuthoringGraph(), nodes: [node] }) }
  await useNodeFlowStore.getState().saveFlow(flow)
  requests.length = 0
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl.replace(/\/$/, '') + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_EXTERNAL_REQUEST')
    requests.push(JSON.parse(String(init.body)).messages)
    if (requests.length !== 1) throw new Error('UNEXPECTED_REPEAT')
    return Response.json({ choices: [{ message: { content: JSON.stringify({ field: 'concept', value: 'A promise binds the crossing.' }) }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
  const before = (await db.storyCores.where('projectId').equals(f.scope.projectId).first())!
  const result = await runAuthoringGraph({ flow, instructionLocale: 'fr' })
  expect(result.run.status).toBe('completed'); expect(requests).toHaveLength(1)
  expect(requests[0].map(row => row.content).join('\n')).toContain(nodeDefaultsTranslator('fr')('requestConcept'))
  expect(await db.storyCores.get(before.id!)).toEqual(before)
  const candidate = result.candidates.field
  const adopted = await adoptAuthoringCandidate({ flow, runId: result.run.id, nodeId: node.id, output: candidate.output, scope: f.scope })
  expect(adopted.written).toHaveLength(1)
  expect((await db.storyCores.get(before.id!))?.concept).toBe('A promise binds the crossing.')
  expect(requests).toHaveLength(1)
})
