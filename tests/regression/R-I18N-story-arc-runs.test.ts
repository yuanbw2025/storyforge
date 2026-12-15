import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { usePromptStore } from '../../src/stores/prompt'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { nodeDefaultsTranslator } from '../../src/i18n/node-defaults'
import { STORY_ARC_GENERATION_CATALOGS, storyArcGenerationTranslatorV1 } from '../../src/i18n/story-arc-generation-source'
import { HISTORY_GENERATION_CATALOGS } from '../../src/i18n/history-generation-catalogs'
import { buildOfficialAuthoringTemplate } from '../../src/lib/node-authoring/templates'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../../src/lib/node-authoring/catalog'
import { runAuthoringGraph, parseAuthoringExecutionPlan, adoptAuthoringCandidate } from '../../src/lib/node-authoring/executor'
import { emptyAuthoringGraph, type AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import { createMasterAgentPlan, masterTaskInstructionLocaleV1 } from '../../src/lib/agent/orchestrator'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import * as usageLog from '../../src/lib/ai/usage-log'
import gold from '../fixtures/i18n/story-arc-legacy-v1.json'
import type { AIConfig, ChatMessage, StoryArc } from '../../src/lib/types'
import { assertRecordInScope, readOwnedRows, resolveScope } from '../../src/lib/workspace/scope'

prepareLanguageSwitches(['de', 'fr'])

const previous = useAIConfigStore.getState(), previousUrl = location.href
const config: AIConfig = { ...gold.config, provider: 'custom', baseUrl: 'https://allocation.invalid/v1', model: 'story-arc-run-native', apiKey: 'SYNTHETIC_ONLY' }
const requests: ChatMessage[][] = [], usage: Promise<unknown>[] = []
let output = gold.captures[0].output
const business = () => Promise.all(['storyArcs', 'storyCores', 'characters', 'chapters'].map(table => db.table(table).toArray()))
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('de'); vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) if (rows.length) await db.table(name).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  usePromptStore.setState({ templates: [], loaded: true }); useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 128000)
  requests.length = 0; usage.length = 0; output = gold.captures[0].output
  const original = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const result = original.call(this, input); usage.push(result); return result })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_STORY_ARC_RUN_NETWORK')
    requests.push(JSON.parse(String(init.body)).messages)
    if (requests.length !== 1) throw new Error('UNEXPECTED_STORY_ARC_RUN_RESEND')
    return Response.json({ choices: [{ message: { content: JSON.stringify(output) }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
})
afterEach(async () => {
  await Promise.allSettled(usage); db.close(); useAIConfigStore.setState(previous, true); resetModelCapacityForTestsV1()
  setLang('zh-CN'); history.replaceState(null, '', previousUrl); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

async function nodeFlow(kind: 'main' | 'sub' = 'sub') {
  const official = buildOfficialAuthoringTemplate('multi-line-narrative', { locale: 'en' })
  const target = structuredClone(official.nodes.find(node => node.id === (kind === 'sub' ? 'multiline-arc-1' : 'multiline-arc-0'))!)
  const template = AUTHORING_NODE_BY_ID.get('input.manual-text')!
  const anchor: AuthoringNodeInstance = { id: 'anchor', templateId: template.id, templateVersion: 1, title: 'Original material', x: 0, y: 0,
    config: { ...defaultConfigForTemplate(template), text: 'Original author evidence e\u0301 🌙' }, inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs) }
  const graph = { ...emptyAuthoringGraph(), nodes: [anchor, target], groups: official.groups,
    edges: [{ id: 'anchor-arc', sourceNodeId: anchor.id, sourcePortId: 'text', targetNodeId: target.id, targetPortId: 'context' }] }
  const id = await useNodeFlowStore.getState().createFlow(gold.scope.projectId, null, { name: 'Original author flow', graph })
  return { flow: (await db.nodeFlows.get(id))!, target }
}
async function pauseNode(locale: LangCode) {
  const { flow, target } = await nodeFlow(), controller = new AbortController()
  const paused = await runAuthoringGraph({ flow, instructionLocale: locale, signal: controller.signal, onUpdate: update => {
    if (parseAuthoringExecutionPlan(update.run.executionPlanJson)?.completedNodeIds.includes('anchor')) controller.abort('paused')
  } })
  expect(paused.run.status).toBe('paused'); expect(requests).toHaveLength(0)
  return { flow, target, paused }
}
async function plan(locale: LangCode) {
  const request = 'Plan a main story arc from the original confirmed evidence.'
  return createMasterAgentPlan({ instructionLocale: locale, projectId: gold.scope.projectId, scope: gold.scope, worldGroupId: null, request,
    pinnedTask: { agentId: 'outline', skillId: 'outline.story-arcs', instruction: request } })
}
async function interruptMaster(locale: LangCode) {
  const frozen = await plan(locale), conversation = await getOrCreateAgentConversation({ projectId: gold.scope.projectId, scope: gold.scope, worldGroupId: null, purpose: 'master-authoring' })
  let runId: number | undefined
  await expect(runDurableMasterAgentPlanV1({ scope: gold.scope, worldGroupId: null, conversationId: conversation.id!, plan: frozen,
    budget: new AgentTeamBudgetTracker('balanced'), onDurableBoundary: boundary => {
      if (boundary.type === 'checkpoint.created') { runId = boundary.runId; throw new Error('CONTROLLED_STORY_ARC_HOST_STOP') }
    },
  })).rejects.toThrow('CONTROLLED_STORY_ARC_HOST_STOP')
  expect(runId).toBeDefined(); expect(requests).toHaveLength(0)
  return { frozen, runId: runId! }
}

it.each(SUPPORTED_LOCALES)('%s freezes a real standalone official subplot node before the run, cold-resumes in the original language and adopts with the original graph', async locale => {
  const { flow, target, paused } = await pauseNode(locale), graphBefore = (await db.nodeFlows.get(flow.id!))!.graphJson, before = await business()
  expect(parseAuthoringExecutionPlan(paused.run.executionPlanJson)?.storyArcInstructionLanguage?.locale).toBe(locale)
  db.close(); await db.open(); setLang(locale === 'fr' ? 'de' : 'fr'); output = gold.captures.find(row => row.kind === 'sub')!.output
  const resumed = await runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'es' })
  expect(resumed.run.status, JSON.stringify(resumed.candidates)).toBe('completed'); expect(resumed.run.id).toBe(paused.run.id); expect(requests).toHaveLength(1)
  expect(requests[0][0].content).toContain(storyArcGenerationTranslatorV1(locale)('kindSub'))
  expect(requests[0].map(message => message.content).join('\n')).toContain(nodeDefaultsTranslator(locale)('requestCharacterSubplot'))
  if (locale !== 'zh-CN') expect(JSON.stringify(requests)).not.toMatch(/\p{Script=Han}/u)
  expect((await db.nodeFlows.get(flow.id!))!.graphJson).toBe(graphBefore); expect(await business()).toEqual(before)
  const snapshot = resumed.snapshots[target.id]
  expect(snapshot.config.request).toBe(nodeDefaultsTranslator('en')('requestCharacterSubplot'))
  expect(snapshot.effectiveConfig?.request).toBe(nodeDefaultsTranslator(locale)('requestCharacterSubplot'))
  const adopted = await adoptAuthoringCandidate({ flow, runId: resumed.run.id, nodeId: target.id, output: resumed.candidates[target.id].output, scope: gold.scope })
  expect(adopted.written).toHaveLength(1); expect(requests).toHaveLength(1)
  const row = await db.storyArcs.get(adopted.written[0].id)
  expect(row?.type).toBe('sub'); expect(row?.workId).toBe(gold.scope.workId)
})

it('blocks changed full story-arc resources before a paused Node row changes or any HTTP is sent', async () => {
  const { flow, paused } = await pauseNode('en'), before = await db.nodeRuns.get(paused.run.id!), original = STORY_ARC_GENERATION_CATALOGS.en.fullSystem
  STORY_ARC_GENERATION_CATALOGS.en.fullSystem += ' UPDATED'
  try {
    await expect(runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'fr' })).rejects.toThrow()
    expect(await db.nodeRuns.get(paused.run.id!)).toEqual(before); expect(requests).toHaveLength(0)
  } finally { STORY_ARC_GENERATION_CATALOGS.en.fullSystem = original }
})

it('keeps an old Node plan without the new domain carrier on its original instruction contract', async () => {
  const { flow, paused } = await pauseNode('en'), old = parseAuthoringExecutionPlan(paused.run.executionPlanJson)!
  delete old.storyArcInstructionLanguage
  await db.nodeRuns.update(paused.run.id!, { executionPlanJson: JSON.stringify(old) }); db.close(); await db.open(); setLang('fr')
  output = gold.captures[0].output
  const resumed = await runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'es' })
  expect(resumed.run.status).toBe('completed'); expect(requests).toHaveLength(1)
  expect(requests[0][0].content).toContain(storyArcGenerationTranslatorV1('zh-CN')('kindMain'))
  expect(parseAuthoringExecutionPlan(resumed.run.executionPlanJson)?.storyArcInstructionLanguage).toBeUndefined()
})

it.each(SUPPORTED_LOCALES)('%s binds the native Master task and Run Contract, cold-recovers and adopts its completed candidate without regenerating after resource changes', async locale => {
  const { frozen, runId } = await interruptMaster(locale), before = await business()
  expect(frozen.tasks[0].storyArcMutationRequest?.instructionLanguage?.locale).toBe(locale)
  expect(masterTaskInstructionLocaleV1(frozen.tasks[0])).toBe(locale)
  expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(frozen)))).toEqual(frozen)
  const initial = await readAgentRunV1(gold.scope, runId)
  expect(initial.contract.executionBindings?.some(binding => binding.instructionLocale === locale)).toBe(true)
  db.close(); await db.open(); setLang(locale === 'fr' ? 'de' : 'fr')
  const recovered = await runDurableMasterAgentPlanV1({ scope: gold.scope, worldGroupId: null, runId })
  expect(recovered.candidates).toHaveLength(1); expect(requests).toHaveLength(1)
  expect(requests[0][0].content).toContain(storyArcGenerationTranslatorV1(locale)('kindMain'))
  if (locale !== 'zh-CN') expect(JSON.stringify(requests)).not.toMatch(/\p{Script=Han}/u)
  expect(await business()).toEqual(before)
  const original = STORY_ARC_GENERATION_CATALOGS[locale].fullSystem
  STORY_ARC_GENERATION_CATALOGS[locale].fullSystem += ' UPDATED'
  try {
    db.close(); await db.open()
    const restored = await restoreMasterAgentCandidatesV1({ scope: gold.scope, runId })
    expect(restored.candidates[0].draft).toBe(recovered.candidates[0].draft)
    await commitMasterAgentCandidateAdoptionV1({ scope: gold.scope, worldGroupId: null, runId, candidateEventId: restored.candidates[0].event.id! })
    expect(requests).toHaveLength(1)
    expect((await readOwnedRows<StoryArc>(gold.scope, 'storyArcs', { owner: 'work' })).some(row => row.name === 'New main crossing')).toBe(true)
  } finally { STORY_ARC_GENERATION_CATALOGS[locale].fullSystem = original }
})

it('blocks changed Master context-wrapper resources before recovering or mutating the original run', async () => {
  const { runId } = await interruptMaster('en'), before = await readAgentRunV1(gold.scope, runId), original = HISTORY_GENERATION_CATALOGS.en.masterTaskHeader
  HISTORY_GENERATION_CATALOGS.en.masterTaskHeader += ' UPDATED'
  try {
    await expect(runDurableMasterAgentPlanV1({ scope: gold.scope, worldGroupId: null, runId })).rejects.toThrow()
    expect(await readAgentRunV1(gold.scope, runId)).toEqual(before); expect(requests).toHaveLength(0)
  } finally { HISTORY_GENERATION_CATALOGS.en.masterTaskHeader = original }
})

it('rejects stale native Master intent before creating a run and keeps the new carrier exclusive to the registered Skill', async () => {
  const frozen = await plan('en'), conversation = await getOrCreateAgentConversation({ projectId: gold.scope.projectId, scope: gold.scope, worldGroupId: null, purpose: 'master-authoring' })
  const invalid = structuredClone(frozen); invalid.tasks[0].agentId = 'character'; invalid.tasks[0].skillId = 'character.create'
  expect(() => parseMasterAgentPlanV1(invalid)).toThrow()
  const before = await db.agentRuns.toArray(), original = STORY_ARC_GENERATION_CATALOGS.en.fullSystem
  STORY_ARC_GENERATION_CATALOGS.en.fullSystem += ' UPDATED'
  try {
    await expect(runDurableMasterAgentPlanV1({ scope: gold.scope, worldGroupId: null, conversationId: conversation.id!, plan: frozen })).rejects.toThrow()
    expect(await db.agentRuns.toArray()).toEqual(before); expect(requests).toHaveLength(0)
  } finally { STORY_ARC_GENERATION_CATALOGS.en.fullSystem = original }
})

it('retains the native plan record through actual project export/import with remapped Work ownership and unchanged original rows', async () => {
  const { flow, paused } = await pauseNode('es'), before = await db.nodeRuns.get(paused.run.id!)
  const backup = await exportProjectJSON(gold.scope.projectId), projectId = await importProjectJSON(backup)
  const importedFlow = (await db.nodeFlows.where('projectId').equals(projectId).toArray())[0]
  const importedRun = (await db.nodeRuns.where('projectId').equals(projectId).toArray())[0]
  expect(importedFlow.id).not.toBe(flow.id)
  const importedScope = await resolveScope({ projectId })
  expect(importedScope.workId).not.toBe(gold.scope.workId)
  expect(await assertRecordInScope(importedScope, 'nodeFlows', importedFlow, { owner: 'work' })).toBe(true)
  expect(await assertRecordInScope(gold.scope, 'nodeFlows', importedFlow, { owner: 'work' })).toBe(false)
  expect(importedRun.flowId).toBe(importedFlow.id)
  expect(parseAuthoringExecutionPlan(importedRun.executionPlanJson)?.storyArcInstructionLanguage).toEqual(parseAuthoringExecutionPlan(before!.executionPlanJson)?.storyArcInstructionLanguage)
  expect(await db.nodeRuns.get(paused.run.id!)).toEqual(before); expect(requests).toHaveLength(0)
})
