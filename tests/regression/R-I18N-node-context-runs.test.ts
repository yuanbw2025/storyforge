import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { usePromptStore } from '../../src/stores/prompt'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { NODE_CONTEXT_MESSAGES, NodeContextLanguageErrorV1, parseNodeContextLanguageV1 } from '../../src/i18n/node-context-source'
import { prepareNodeContextLocaleV1, captureNodeContextLanguageV1, assertCurrentNodeContextLanguageV1 } from '../../src/i18n/node-context'
import { REGISTERED_CONTEXT_CATALOGS } from '../../src/i18n/registered-context-catalogs'
import { CANON_CONTEXT_CATALOGS } from '../../src/i18n/canon-context-catalogs'
import { buildOfficialAuthoringTemplate } from '../../src/lib/node-authoring/templates'
import { runAuthoringGraph, parseAuthoringExecutionPlan, adoptAuthoringCandidate } from '../../src/lib/node-authoring/executor'
import { inspectAuthoringGraphFreshness } from '../../src/lib/node-authoring/freshness'
import { readOwnedRows } from '../../src/lib/workspace/scope'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import * as usageLog from '../../src/lib/ai/usage-log'
import type { AIConfig, ChatMessage, StoryArc } from '../../src/lib/types'
import gold from '../fixtures/i18n/story-arc-legacy-v1.json'
import { parseAuthoringGraph } from '../../src/lib/node-authoring/graph-codec'

prepareLanguageSwitches(['de', 'es', 'fr'])

const previous = useAIConfigStore.getState(), oldUrl = location.href
const config: AIConfig = { ...gold.config, provider: 'custom', baseUrl: 'https://allocation.invalid/v1', model: 'node-context-native', apiKey: 'SYNTHETIC_ONLY' }
const requests: ChatMessage[][] = [], usage: Promise<unknown>[] = []
const queue: string[] = [JSON.stringify({ field: 'concept', value: 'A promise binds the crossing.' }),
  JSON.stringify({ field: 'centralConflict', value: 'The keeper must choose between the crossing and the oath.' }), JSON.stringify(gold.captures.find(row => row.kind === 'sub')!.output)]
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('de'); vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) if (rows.length) await db.table(name).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  usePromptStore.setState({ templates: [], loaded: true }); useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 128000)
  requests.length = 0; usage.length = 0
  const original = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const result = original.call(this, input); usage.push(result); return result })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_NODE_CONTEXT_RUN_NETWORK')
    const index = requests.length; requests.push(JSON.parse(String(init.body)).messages)
    if (index >= queue.length) throw new Error('UNEXPECTED_NODE_CONTEXT_REPAIR')
    return new Response(JSON.stringify({ choices: [{ message: { role: 'assistant', content: queue[index] }, finish_reason: 'stop' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))
})
afterEach(async () => {
  await Promise.allSettled(usage); db.close(); resetModelCapacityForTestsV1(); useAIConfigStore.setState(previous)
  setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

async function pause(locale: LangCode) {
  const graph = buildOfficialAuthoringTemplate('multi-line-narrative', { locale: 'en' })
  const id = await useNodeFlowStore.getState().createFlow(gold.scope.projectId, null, { name: 'Original author graph', graph })
  const flow = (await db.nodeFlows.get(id))!, controller = new AbortController()
  const result = await runAuthoringGraph({ flow, targetNodeId: 'multiline-arc-1', instructionLocale: locale, signal: controller.signal,
    onUpdate: update => { if (parseAuthoringExecutionPlan(update.run.executionPlanJson)?.completedNodeIds.includes('multiline-context')) controller.abort('paused') } })
  expect(result.run.status).toBe('paused'); expect(requests).toHaveLength(0)
  return { flow, result }
}

it.each(SUPPORTED_LOCALES)('%s carries real stock Canon context through field producers, StoryArc, close/reopen and explicit author adoption', async locale => {
  const { flow, result } = await pause(locale), plan = parseAuthoringExecutionPlan(result.run.executionPlanJson)!
  const snapshot = result.snapshots['multiline-context']
  expect(plan.contextLanguage?.locale).toBe(locale)
  expect(snapshot.sourceEvidence?.contextLanguage).toEqual(plan.contextLanguage)
  if (locale !== 'zh-CN') expect(result.candidates['multiline-context'].output).not.toMatch(/\p{Script=Han}/u)
  const before = await Promise.all(['worldviews', 'storyCores', 'characters', 'storyArcs'].map(name => db.table(name).toArray()))
  const storedFlow = await db.nodeFlows.get(flow.id!)
  db.close(); await db.open(); setLang(locale === 'fr' ? 'es' : 'fr')
  expect((await inspectAuthoringGraphFreshness({ flow, scope: gold.scope, snapshots: result.snapshots, candidates: result.candidates }))['multiline-context'].status).toBe('fresh')
  const resumed = await runAuthoringGraph({ flow, resumeRunId: result.run.id, instructionLocale: 'es' })
  expect(resumed.run.status, JSON.stringify(resumed.candidates)).toBe('completed')
  expect(requests).toHaveLength(3)
  if (locale !== 'zh-CN') for (const packet of requests) expect(packet.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  expect(await Promise.all(['worldviews', 'storyCores', 'characters', 'storyArcs'].map(name => db.table(name).toArray()))).toEqual(before)
  expect(await db.nodeFlows.get(flow.id!)).toEqual(storedFlow)
  const candidate = resumed.candidates['multiline-arc-1']
  const adopted = await adoptAuthoringCandidate({ flow, scope: gold.scope, runId: resumed.run.id, nodeId: candidate.nodeId, output: candidate.output })
  expect(adopted.typeErrors).toEqual([]); expect(adopted.written.length).toBeGreaterThan(0)
  expect((await readOwnedRows<StoryArc>(gold.scope, 'storyArcs', { owner: 'work' })).length).toBeGreaterThan(before[3].length)
  expect(await db.storyCores.count()).toBe(0)
})

it('rejects changed context resources before mutating a paused run or dispatching a model request', async () => {
  const { flow, result } = await pause('en'), before = await db.nodeRuns.get(result.run.id!), original = NODE_CONTEXT_MESSAGES.en.traceMissing
  NODE_CONTEXT_MESSAGES.en.traceMissing += ' UPDATED'
  try {
    await expect(runAuthoringGraph({ flow, resumeRunId: result.run.id })).rejects.toBeInstanceOf(NodeContextLanguageErrorV1)
    expect(await db.nodeRuns.get(result.run.id!)).toEqual(before); expect(requests).toHaveLength(0)
  } finally { NODE_CONTEXT_MESSAGES.en.traceMissing = original }
})

it('retains native source freshness when Canon actually changes and keeps the paused run and author edit untouched', async () => {
  const { flow, result } = await pause('en'), before = await db.nodeRuns.get(result.run.id!)
  await db.worldviews.update(1, { worldOrigin: 'The author changed the original world origin.' })
  await expect(runAuthoringGraph({ flow, resumeRunId: result.run.id })).rejects.toThrow()
  expect(await db.nodeRuns.get(result.run.id!)).toEqual(before)
  expect((await db.worldviews.get(1))?.worldOrigin).toBe('The author changed the original world origin.')
  expect(requests).toHaveLength(0)
})

it('rejects a mismatched native source snapshot instead of replacing its fingerprint with the current UI language', async () => {
  const { flow, result } = await pause('en')
  result.snapshots['multiline-context'].sourceEvidence!.contextLanguage!.locale = 'fr'
  await db.nodeRuns.update(result.run.id!, { inputSnapshotsJson: JSON.stringify(result.snapshots) })
  const before = await db.nodeRuns.get(result.run.id!)
  await expect(runAuthoringGraph({ flow, resumeRunId: result.run.id })).rejects.toThrow()
  expect(await db.nodeRuns.get(result.run.id!)).toEqual(before); expect(requests).toHaveLength(0)
})

it('does not reinterpret malformed source-language metadata as a legacy omission inside a transaction', async () => {
  const { flow, result } = await pause('zh-CN'), before = await db.nodeRuns.get(result.run.id!)
  for (const value of [null, false, 0, { version: 2, locale: 'zh-CN', resourceVersion: 'a'.repeat(64) }]) {
    const snapshots = JSON.parse(JSON.stringify(result.snapshots))
    snapshots['multiline-context'].sourceEvidence.contextLanguage = value
    await db.transaction('r', db.tables, async () => {
      await expect(inspectAuthoringGraphFreshness({ flow, scope: gold.scope, snapshots, candidates: result.candidates })).rejects.toBeInstanceOf(NodeContextLanguageErrorV1)
    })
  }
  expect(await db.nodeRuns.get(result.run.id!)).toEqual(before); expect(requests).toHaveLength(0)
})

it('restores the real native field producer in a fresh module graph and adopts through the original guarded transaction', async () => {
  const graph = buildOfficialAuthoringTemplate('multi-line-narrative', { locale: 'en' })
  const id = await useNodeFlowStore.getState().createFlow(gold.scope.projectId, null, { name: 'Original field graph', graph })
  const flow = (await db.nodeFlows.get(id))!
  const generated = await runAuthoringGraph({ flow, instructionLocale: 'en', targetNodeId: 'multiline-concept' })
  expect(generated.run.status, JSON.stringify(generated.candidates)).toBe('completed')
  expect(requests).toHaveLength(1); await Promise.allSettled(usage); db.close(); vi.resetModules()
  const fresh = await import('../../src/lib/node-authoring/executor'), storage = await import('../../src/lib/db/schema')
  const freshLanguage = await import('../../src/i18n')
  try {
    await freshLanguage.changeLanguage('fr')
    const candidate = generated.candidates['multiline-concept']
    const result = await fresh.adoptAuthoringCandidate({ flow, scope: gold.scope, runId: generated.run.id, nodeId: candidate.nodeId, output: candidate.output })
    expect(result.typeErrors).toEqual([]); expect(result.written.length).toBeGreaterThan(0)
    const rows = await storage.db.storyCores.toArray()
    expect(rows).toHaveLength(1); expect(rows[0].concept).toBe('A promise binds the crossing.')
    expect(requests).toHaveLength(1)
    expect(parseAuthoringGraph((await storage.db.nodeFlows.get(id))!.graphJson)).toEqual(graph)
  } finally { freshLanguage.setLang('zh-CN'); storage.db.close() }
})

it('retains the legacy context contract when an old Chinese plan and source snapshot omit the new record', async () => {
  const { flow, result } = await pause('zh-CN'), plan = parseAuthoringExecutionPlan(result.run.executionPlanJson)!
  delete plan.contextLanguage; delete result.snapshots['multiline-context'].sourceEvidence!.contextLanguage
  await db.nodeRuns.update(result.run.id!, { executionPlanJson: JSON.stringify(plan), inputSnapshotsJson: JSON.stringify(result.snapshots) })
  db.close(); await db.open(); setLang('fr')
  const resumed = await runAuthoringGraph({ flow, resumeRunId: result.run.id })
  expect(resumed.run.status, JSON.stringify(resumed.candidates)).toBe('completed')
  expect(parseAuthoringExecutionPlan(resumed.run.executionPlanJson)?.contextLanguage).toBeUndefined()
  expect(resumed.snapshots['multiline-context'].sourceEvidence?.contextLanguage).toBeUndefined()
})

it('binds actual selected Canon and registered resources, rejects malformed records and ignores the current UI language', async () => {
  await prepareNodeContextLocaleV1('en')
  const record = captureNodeContextLanguageV1('en'), copy = parseNodeContextLanguageV1(record)
  expect(copy).toEqual(record); expect(copy).not.toBe(record); setLang('fr'); assertCurrentNodeContextLanguageV1(record)
  for (const [catalog, key] of [[NODE_CONTEXT_MESSAGES.en, 'traceMissing'], [CANON_CONTEXT_CATALOGS.en, 'table_chapters'], [REGISTERED_CONTEXT_CATALOGS.en, 'labelRagSelection']] as const) {
    const data = catalog as Record<string, string>, original = data[key]; data[key] += ' UPDATED'
    try { expect(() => assertCurrentNodeContextLanguageV1(record)).toThrow(NodeContextLanguageErrorV1) } finally { data[key] = original }
  }
  const plan = parseAuthoringExecutionPlan((await pause('en')).result.run.executionPlanJson)!
  for (const value of [null, [], {}, { ...record, version: 2 }, { ...record, locale: 'xx' }, { ...record, resourceVersion: '0' }, { ...record, extra: true }]) {
    expect(() => parseNodeContextLanguageV1(value)).toThrow(NodeContextLanguageErrorV1)
    expect(parseAuthoringExecutionPlan(JSON.stringify({ ...plan, contextLanguage: value }))).toBeNull()
  }
})
