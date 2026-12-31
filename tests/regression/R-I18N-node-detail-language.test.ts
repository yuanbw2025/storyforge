import currentChinese from '../../src/i18n/domains/detail-generation/zh-CN.json'
import { useCapturedLongformInstructions, installCapturedLongformTemplates } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { DETAIL_GENERATION_CATALOGS, detailGenerationTranslatorV1, DetailNodeErrorV1 } from '../../src/i18n/detail-generation-source'
import { captureEnhancedDetailInstructionLanguageV1 } from '../../src/i18n/detail-generation'
import { executeDomainNode } from '../../src/lib/node-authoring/domain-execution'
import { runAuthoringGraph, parseAuthoringExecutionPlan, adoptAuthoringCandidate } from '../../src/lib/node-authoring/executor'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../../src/lib/node-authoring/catalog'
import { validateAuthoringGraph } from '../../src/lib/node-authoring/graph'
import { emptyAuthoringGraph } from '../../src/lib/node-authoring/contracts'
import type { AuthoringNodeInstance, AuthoringInputEnvelope, AuthoringNodeGraph } from '../../src/lib/node-authoring/contracts'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { buildRagLibrary } from '../../src/lib/retrieval/rag-library'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import * as usageLog from '../../src/lib/ai/usage-log'
import master from '../fixtures/i18n/master-detail-authoring-legacy-v1.json'
import gold from '../fixtures/i18n/node-detail-legacy-v1.json'
import type { AIConfig, ChatMessage, WorkspaceScope, OutlineNode, NodeFlow } from '../../src/lib/types'

prepareLanguageSwitches()

const scope = master.input.scope as WorkspaceScope, config = master.config as AIConfig
const requests: ChatMessage[][] = [], usage: Promise<unknown>[] = []
const cloneNode = () => structuredClone(gold.node) as AuthoringNodeInstance
function direct(node = cloneNode(), inputs: AuthoringInputEnvelope[] = []) { return { node, inputs, projectId: scope.projectId, scope, worldGroupId: null, aiConfig: config } }
const different = (locale: LangCode): LangCode => locale === 'es' ? 'en' : 'es'
const business = async () => JSON.stringify(await Promise.all(['works', 'worlds', 'outlineNodes', 'detailedOutlines'].map(async t => [t, await db.table(t).toArray()])))
const chosenPrompt = (content: string): AuthoringInputEnvelope => ({ sourceNodeId: 'prompt', sourcePortId: 'value', targetPortId: 'prompt', semantic: 'control.prompt', state: 'control', cardinality: 'one', content, tokens: 7 })
function node(templateId: string, id: string): AuthoringNodeInstance {
  const t = AUTHORING_NODE_BY_ID.get(templateId)!
  return { id, templateId, templateVersion: 1, title: 'Original ' + id, x: 0, y: 0, config: defaultConfigForTemplate(t), inputs: structuredClone(t.inputs), outputs: structuredClone(t.outputs) }
}
async function flowFixture(): Promise<NodeFlow> {
  const volumeId = await db.outlineNodes.add(stampNewRecord<OutlineNode>(scope, 'outlineNodes', { projectId: scope.projectId, parentId: null, type: 'volume', title: 'Original volume', summary: 'Original volume summary', order: 0, createdAt: 1, updatedAt: 1 }, { owner: 'work' })) as number
  await db.outlineNodes.update(master.snapshot.outlineNodeId, { parentId: volumeId })
  const entries = await buildRagLibrary({ projectId: scope.projectId, scope, worldGroupId: null })
  const volume = node('outline.volume', 'volume'), chapter = node('outline.chapter', 'chapter'), detail = cloneNode()
  for (const [n, id] of [[volume, volumeId], [chapter, master.snapshot.outlineNodeId]] as const) {
    const e = entries.find(e => e.tableName === 'outlineNodes' && e.recordId === id && e.fieldKey === 'title')!
    expect(e).toBeDefined(); n.binding = { mode: 'live', ref: { documentId: e.documentId, fieldKey: e.fieldKey, target: 'outlineNodes' } }
  }
  const graph: AuthoringNodeGraph = { ...emptyAuthoringGraph(), nodes: [volume, chapter, detail], edges: [
    { id: 'volume-chapter', sourceNodeId: volume.id, sourcePortId: 'candidate', targetNodeId: chapter.id, targetPortId: 'volume' },
    { id: 'chapter-detail', sourceNodeId: chapter.id, sourcePortId: 'candidate', targetNodeId: detail.id, targetPortId: 'chapter' },
  ] }
  expect(validateAuthoringGraph(graph)).toEqual([])
  const id = await useNodeFlowStore.getState().createFlow(scope.projectId, null, { graph })
  return (await db.nodeFlows.get(id))!
}
async function pause(flow: NodeFlow, locale: LangCode) {
  setLang(locale); const stop = new AbortController()
  const pending = runAuthoringGraph({ flow, signal: stop.signal, onUpdate: u => { if (u.candidates.chapter) stop.abort('paused') } })
  setLang(different(locale)); const paused = await pending
  expect(paused.run.status).toBe('paused'); expect(fetch).not.toHaveBeenCalled()
  expect(parseAuthoringExecutionPlan(paused.run.executionPlanJson)?.detailInstructionLanguage?.locale).toBe(locale)
  return paused
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); vi.spyOn(Date, 'now').mockReturnValue(master.clock)
  await db.delete(); await db.open()
  for (const [t, rows] of Object.entries(master.tables)) if (rows.length) await db.table(t).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config: structuredClone(config), presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  useNodeFlowStore.setState({ projectId: null, flows: [], runs: [], loading: false })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 131072); requests.length = 0
  const record = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const p = record.call(this, input); usage.push(p); return p })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl.replace(/\/$/, '') + '/chat/completions' || init?.method !== 'POST') throw Error('UNEXPECTED_EXTERNAL_MODEL_REQUEST')
    requests.push(JSON.parse(String(init.body)).messages)
    return Response.json({ choices: [{ message: { content: gold.output }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
})
afterEach(async () => { await Promise.allSettled(usage.splice(0)); resetModelCapacityForTestsV1(); db.close(); setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('retains both independent original default/control requests when language metadata is omitted after a UI switch', async () => {
  useCapturedLongformInstructions('detail-generation', currentChinese)
  installCapturedLongformTemplates('detail.scene')
  setLang('fr'); const before = await business()
  await executeDomainNode(direct()); await executeDomainNode(direct(cloneNode(), [chosenPrompt('Author chosen template')]))
  expect(requests).toEqual(gold.requests); expect(await business()).toBe(before)
})

it.each(SUPPORTED_LOCALES)('%s accepts the app language captured before the UI save barrier rather than the later global choice', async locale => {
  const flow = await flowFixture(), stop = new AbortController()
  setLang(different(locale))
  const paused = await runAuthoringGraph({ flow, instructionLocale: locale, signal: stop.signal,
    onUpdate: update => { if (update.candidates.chapter) stop.abort('paused') } })
  expect(paused.run.status).toBe('paused')
  expect(parseAuthoringExecutionPlan(paused.run.executionPlanJson)?.detailInstructionLanguage).toEqual(await captureEnhancedDetailInstructionLanguageV1(locale))
  expect(fetch).not.toHaveBeenCalled()
})

it('refuses invalid captured language before creating a run or reserving any request', async () => {
  const flow = await flowFixture(), before = await db.nodeRuns.toArray(), data = await business()
  for (const value of [null, 'en-US', 'unknown', 0, {}]) {
    await expect(runAuthoringGraph({ flow, instructionLocale: value as LangCode })).rejects.toThrow('I18N_NODE_RUN_LOCALE_INVALID')
    expect(await db.nodeRuns.toArray()).toEqual(before)
    expect(await business()).toBe(data)
  }
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s freezes a real valid official graph before waits and keeps it through cold pause/resume and author adoption', async locale => {
  const flow = await flowFixture(), paused = await pause(flow, locale), original = parseAuthoringExecutionPlan(paused.run.executionPlanJson)!.detailInstructionLanguage!
  db.close(); await db.open(); setLang(different(locale))
  const completed = await runAuthoringGraph({ flow, resumeRunId: paused.run.id! })
  expect(completed.run.id).toBe(paused.run.id); expect(completed.run.status).toBe('completed')
  expect(parseAuthoringExecutionPlan(completed.run.executionPlanJson)!.detailInstructionLanguage).toEqual(original)
  expect(requests).toHaveLength(1); expect(requests[0].some(m => m.content === detailGenerationTranslatorV1(locale)('enhancedSystem'))).toBe(true)
  if (locale !== 'zh-CN') expect(requests[0].map(m => m.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  const reportDirectory = process.env.STORYFORGE_I18N_NODE_REQUEST_REPORT_DIR
  if (reportDirectory) {
    const directory = path.resolve(reportDirectory)
    if (directory === process.cwd() || directory.startsWith(process.cwd() + path.sep)) throw new Error('I18N_REQUEST_REPORT_MUST_BE_EXTERNAL')
    fs.mkdirSync(directory, { recursive: true })
    fs.writeFileSync(path.join(directory, 'http-native-' + locale + '.json'), JSON.stringify(requests[0], null, 2) + '\n')
  }
  expect(await db.detailedOutlines.count()).toBe(0)
  const result = await adoptAuthoringCandidate({ flow, scope, nodeId: 'detail', runId: completed.run.id!, output: completed.candidates.detail.output })
  expect(result.written.length).toBeGreaterThan(0)
  const saved = await db.detailedOutlines.where('outlineNodeId').equals(master.snapshot.outlineNodeId).first()
  expect(saved?.workId).toBe(scope.workId); expect(saved?.scenes[0].title).toBe('The tide scene')
  expect(fetch).toHaveBeenCalledTimes(1)
})

it.each(SUPPORTED_LOCALES)('%s leaves an old omitted-language paused record in its original Chinese request semantics', async locale => {
  const flow = await flowFixture(), paused = await pause(flow, 'zh-CN'), plan = parseAuthoringExecutionPlan(paused.run.executionPlanJson)!
  delete plan.detailInstructionLanguage; const legacy = JSON.stringify(plan); await db.nodeRuns.update(paused.run.id!, { executionPlanJson: legacy })
  setLang(locale); const completed = await runAuthoringGraph({ flow, resumeRunId: paused.run.id! })
  expect(completed.run.status).toBe('completed'); expect(parseAuthoringExecutionPlan(completed.run.executionPlanJson)).not.toHaveProperty('detailInstructionLanguage')
  expect(requests).toHaveLength(1); expect(requests[0].some(m => m.content === detailGenerationTranslatorV1('zh-CN')('enhancedSystem'))).toBe(true)
})

it.each(SUPPORTED_LOCALES)('%s rejects stale paused instructions before changing the saved claim and validates the exact metadata leaf', async locale => {
  const flow = await flowFixture(), paused = await pause(flow, locale), before = JSON.stringify(await db.nodeRuns.get(paused.run.id!)), dictionary = DETAIL_GENERATION_CATALOGS[locale], old = dictionary.generateEnhanced
  try {
    dictionary.generateEnhanced += ' CHANGED'
    await expect(runAuthoringGraph({ flow, resumeRunId: paused.run.id! })).rejects.toThrow(detailGenerationTranslatorV1(locale)('changed'))
    expect(JSON.stringify(await db.nodeRuns.get(paused.run.id!))).toBe(before); expect(fetch).not.toHaveBeenCalled()
  } finally { dictionary.generateEnhanced = old }
  const plan = parseAuthoringExecutionPlan(paused.run.executionPlanJson)!
  for (const bad of [null, [], {}, { ...plan.detailInstructionLanguage, version: 2 }, { ...plan.detailInstructionLanguage, locale: 'en-US' }, { ...plan.detailInstructionLanguage, resourceVersion: 'bad' }, { ...plan.detailInstructionLanguage, extra: true }]) expect(parseAuthoringExecutionPlan(JSON.stringify({ ...plan, detailInstructionLanguage: bad }))).toBeNull()
})

it.each(SUPPORTED_LOCALES)('%s blocks a last-moment resource change at the real client guard and releases the unsent reservation', async locale => {
  const detailInstructionLanguage = await captureEnhancedDetailInstructionLanguageV1(locale), dictionary = DETAIL_GENERATION_CATALOGS[locale], old = dictionary.generateEnhanced
  const release = vi.spyOn(AgentTeamBudgetTracker.prototype, 'releaseUnsentCall'), failed = vi.spyOn(AgentTeamBudgetTracker.prototype, 'settleFailedCall')
  let calls = 0
  try {
    await expect(executeDomainNode({ ...direct(), detailInstructionLanguage, assertResumeSourcesCurrent: async () => { if (++calls === 2) dictionary.generateEnhanced += ' LATE_CHANGE' } })).rejects.toThrow(detailGenerationTranslatorV1(locale)('changed'))
    expect(calls).toBe(2); expect(fetch).not.toHaveBeenCalled(); expect(release).toHaveBeenCalledOnce(); expect(failed).not.toHaveBeenCalled()
  } finally { dictionary.generateEnhanced = old }
})

it.each(SUPPORTED_LOCALES)('%s starts an explicitly new rerun in the newly selected language without rewriting the original run', async locale => {
  const flow = await flowFixture(); setLang(different(locale)); const first = await runAuthoringGraph({ flow }); expect(first.run.status).toBe('completed')
  const old = JSON.stringify(await db.nodeRuns.get(first.run.id!)); requests.length = 0; vi.mocked(fetch).mockClear(); setLang(locale)
  const second = await runAuthoringGraph({ flow, baseRunId: first.run.id!, runNodeIds: new Set(['detail']) })
  expect(second.run.status).toBe('completed'); expect(second.run.id).not.toBe(first.run.id)
  expect(parseAuthoringExecutionPlan(second.run.executionPlanJson)?.detailInstructionLanguage?.locale).toBe(locale)
  expect(JSON.stringify(await db.nodeRuns.get(first.run.id!))).toBe(old)
  expect(requests).toHaveLength(1); expect(requests[0].some(m => m.content === detailGenerationTranslatorV1(locale)('enhancedSystem'))).toBe(true)
})

it.each(SUPPORTED_LOCALES)('%s preserves exact author instructions and chosen templates while using native default/control wrappers', async locale => {
  const detailInstructionLanguage = await captureEnhancedDetailInstructionLanguageV1(locale), n = cloneNode(), raw = '作者原文 {text} <tag> 😀'
  const before = JSON.stringify(n), data = await business()
  await executeDomainNode({ ...direct(n, [chosenPrompt('Original template')]), detailInstructionLanguage })
  if (locale !== 'zh-CN') expect(requests[0].map(m => m.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  const authored = cloneNode(); authored.config.request = raw
  await executeDomainNode({ ...direct(authored, [chosenPrompt(raw)]), detailInstructionLanguage })
  expect(requests[1].map(m => m.content).join('\n')).toContain(raw)
  expect(JSON.stringify(n)).toBe(before); expect(authored.config.request).toBe(raw); expect(await business()).toBe(data)
})

it.each(SUPPORTED_LOCALES)('%s presents owned target/project failures natively and refuses foreign Work targets without a request', async locale => {
  const detailInstructionLanguage = await captureEnhancedDetailInstructionLanguageV1(locale), t = detailGenerationTranslatorV1(locale), missing = cloneNode(); missing.config.chapterTitle = 'Missing target'
  await expect(executeDomainNode({ ...direct(missing), detailInstructionLanguage })).rejects.toThrow(t('nodeTargetAmbiguous', { title: 'Missing target' }))
  await expect(executeDomainNode({ ...direct(), projectId: 999999, detailInstructionLanguage })).rejects.toThrow(t('nodeProjectMissing'))
  const foreign = await seedCurrentWorkspace('Foreign Work'), before = await business()
  await expect(executeDomainNode({ ...direct(), projectId: foreign.scope.projectId, scope: foreign.scope, detailInstructionLanguage })).rejects.toThrow(t('nodeTargetAmbiguous', { title: 'The tide' }))
  expect(await business()).toBe(before); expect(fetch).not.toHaveBeenCalled()
  const e = new DetailNodeErrorV1(locale, 'nodeTargetRequired'); expect(e.formatNative(locale)).toBe(t('nodeTargetRequired'))
})
