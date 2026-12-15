import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { assertRecordInScope } from '../../src/lib/workspace/scope'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { PROSE_AUTHORING_MESSAGES } from '../../src/i18n/prose-authoring-source'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../../src/lib/node-authoring/catalog'
import { emptyAuthoringGraph, type AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import { runAuthoringGraph, parseAuthoringExecutionPlan, adoptAuthoringCandidate } from '../../src/lib/node-authoring/executor'
import { createMasterAgentPlan, masterTaskInstructionLocaleV1 } from '../../src/lib/agent/orchestrator'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import * as usageLog from '../../src/lib/ai/usage-log'
import gold from '../fixtures/i18n/prose-copilot-legacy-v1.json'
import type { AIConfig, ChatMessage } from '../../src/lib/types'

prepareLanguageSwitches(['de', 'fr'])

const prior = useAIConfigStore.getState(), promptPrior = usePromptStore.getState(), oldUrl = location.href
const config: AIConfig = { ...gold.config as AIConfig, model: 'prose-native-runs' }
const packets: ChatMessage[][] = [], usage: Promise<unknown>[] = []
const business = () => Promise.all(['chapters', 'outlineNodes', 'characters', 'storyArcs'].map(name => db.table(name).toArray()))
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) if (rows.length) await db.table(name).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  usePromptStore.setState({ templates: [], loaded: true, initializationIssue: null })
  useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 128000)
  packets.length = 0; usage.length = 0
  const original = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const result = original.call(this, input); usage.push(result); return result })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_PROSE_RUN_NETWORK')
    packets.push(JSON.parse(String(init.body)).messages)
    if (packets.length > 1) throw new Error('UNEXPECTED_PROSE_RUN_RETRY')
    return Response.json({ choices: [{ message: { content: gold.captures[0].output }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
})
afterEach(async () => {
  await Promise.allSettled(usage); db.close(); useAIConfigStore.setState(prior, true); usePromptStore.setState(promptPrior, true)
  resetModelCapacityForTestsV1(); setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

async function pauseNode(locale: LangCode) {
  const anchorTemplate = AUTHORING_NODE_BY_ID.get('input.manual-text')!, proseTemplate = AUTHORING_NODE_BY_ID.get('chapter.prose')!
  const node = (id: string, template: typeof proseTemplate, config: Record<string, unknown>): AuthoringNodeInstance => ({ id, templateId: template.id, templateVersion: template.version,
    title: id, x: 0, y: 0, config: { ...defaultConfigForTemplate(template), ...config }, inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs) })
  const anchor = node('anchor', anchorTemplate, { text: 'Original author evidence {literal} e\u0301 🌙' })
  const target = node('prose', proseTemplate, { chapterTitle: 'The bell answers', request: 'Generate chapter 2 “The bell answers”.' })
  const graph = { ...emptyAuthoringGraph(), nodes: [anchor, target], edges: [{ id: 'anchor-prose', sourceNodeId: anchor.id, sourcePortId: 'text', targetNodeId: target.id, targetPortId: 'context' }] }
  const id = await useNodeFlowStore.getState().createFlow(1, null, { name: 'Original author flow', graph })
  const flow = (await db.nodeFlows.get(id))!, controller = new AbortController()
  const paused = await runAuthoringGraph({ flow, instructionLocale: locale, signal: controller.signal, onUpdate: update => {
    if (parseAuthoringExecutionPlan(update.run.executionPlanJson)?.completedNodeIds.includes('anchor')) controller.abort('paused')
  } })
  expect(paused.run.status).toBe('paused'); expect(packets).toHaveLength(0)
  return { flow, paused }
}
async function pauseMaster(locale: LangCode) {
  const instruction = 'Generate chapter 2 “The bell answers”.'
  const plan = await createMasterAgentPlan({ instructionLocale: locale, projectId: 1, scope: gold.scope, worldGroupId: null, request: instruction,
    pinnedTask: { agentId: 'prose', skillId: 'prose.generate', instruction } })
  const conversation = await getOrCreateAgentConversation({ projectId: 1, scope: gold.scope, worldGroupId: null, purpose: 'master-authoring' })
  let runId: number | undefined
  await expect(runDurableMasterAgentPlanV1({ scope: gold.scope, worldGroupId: null, conversationId: conversation.id!, plan,
    budget: new AgentTeamBudgetTracker('balanced'), onDurableBoundary: boundary => {
      if (boundary.type === 'checkpoint.created') { runId = boundary.runId; throw new Error('CONTROLLED_PROSE_HOST_STOP') }
    } })).rejects.toThrow('CONTROLLED_PROSE_HOST_STOP')
  expect(runId).toBeDefined(); expect(packets).toHaveLength(0)
  return { plan, runId: runId! }
}

it.each(SUPPORTED_LOCALES)('%s cold-resumes the original Node instruction language, preserves source rows and adopts explicitly', async locale => {
  const { flow, paused } = await pauseNode(locale), originalGraph = flow.graphJson, before = await business()
  expect(parseAuthoringExecutionPlan(paused.run.executionPlanJson)?.proseInstructionLanguage?.locale).toBe(locale)
  db.close(); await db.open(); setLang(locale === 'fr' ? 'de' : 'fr')
  const resumed = await runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'es' })
  expect(resumed.run.status, JSON.stringify(resumed.candidates)).toBe('completed'); expect(packets).toHaveLength(1)
  expect(packets[0].map(row => row.content).join('\n')).toContain(PROSE_AUTHORING_MESSAGES[locale].boundaryHeader)
  if (locale !== 'zh-CN') expect(JSON.stringify(packets)).not.toMatch(/\p{Script=Han}/u)
  expect(await business()).toEqual(before); expect((await db.nodeFlows.get(flow.id!))!.graphJson).toBe(originalGraph)
  const original = PROSE_AUTHORING_MESSAGES[locale].repairRole
  try {
    PROSE_AUTHORING_MESSAGES[locale].repairRole += ' CHANGED_AFTER_COMPLETION'
    const adopted = await adoptAuthoringCandidate({ flow, scope: gold.scope, runId: resumed.run.id, nodeId: 'prose', output: resumed.candidates.prose.output })
    expect(adopted.written).toHaveLength(1)
    expect(await assertRecordInScope(gold.scope, 'chapters', (await db.chapters.get(adopted.written[0].id))!, { owner: 'work' })).toBe(true)
    expect((await db.chapters.get(1))?.content).toEqual(gold.tables.chapters[0].content)
    expect(packets).toHaveLength(1)
  } finally { PROSE_AUTHORING_MESSAGES[locale].repairRole = original }
})

it.each(SUPPORTED_LOCALES)('%s freezes the Master contract, cold-recovers the original language and adopts a completed candidate after resource changes', async locale => {
  const { plan, runId } = await pauseMaster(locale), before = await business()
  expect(plan.tasks[0].proseInstructionLanguage?.locale).toBe(locale)
  expect(masterTaskInstructionLocaleV1(plan.tasks[0])).toBe(locale)
  expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
  const initial = await readAgentRunV1(gold.scope, runId)
  expect(initial.contract.executionBindings?.some(binding => binding.instructionLocale === locale)).toBe(true)
  db.close(); await db.open(); setLang(locale === 'fr' ? 'de' : 'fr')
  const recovered = await runDurableMasterAgentPlanV1({ scope: gold.scope, worldGroupId: null, runId })
  expect(recovered.candidates).toHaveLength(1); expect(packets).toHaveLength(1)
  expect(packets[0].map(row => row.content).join('\n')).toContain(PROSE_AUTHORING_MESSAGES[locale].boundaryHeader)
  if (locale !== 'zh-CN') expect(JSON.stringify(packets)).not.toMatch(/\p{Script=Han}/u)
  expect(await business()).toEqual(before)
  const original = PROSE_AUTHORING_MESSAGES[locale].repairRole
  try {
    PROSE_AUTHORING_MESSAGES[locale].repairRole += ' CHANGED_AFTER_COMPLETION'
    db.close(); await db.open()
    const restored = await restoreMasterAgentCandidatesV1({ scope: gold.scope, runId })
    expect(restored.candidates[0].draft).toBe(recovered.candidates[0].draft)
    await commitMasterAgentCandidateAdoptionV1({ scope: gold.scope, worldGroupId: null, runId, candidateEventId: restored.candidates[0].event.id! })
    expect((await db.chapters.toArray()).some(row => row.outlineNodeId === 2 && row.content.includes('keeper'))).toBe(true)
    expect((await db.chapters.get(1))?.content).toBe(gold.tables.chapters[0].content)
    expect(packets).toHaveLength(1)
  } finally { PROSE_AUTHORING_MESSAGES[locale].repairRole = original }
})

it('blocks changed resources before mutating a paused Node run or dispatching', async () => {
  const { flow, paused } = await pauseNode('en'), before = await db.nodeRuns.get(paused.run.id!), original = PROSE_AUTHORING_MESSAGES.en.repairRole
  try {
    PROSE_AUTHORING_MESSAGES.en.repairRole += ' CHANGED'
    await expect(runAuthoringGraph({ flow, resumeRunId: paused.run.id })).rejects.toThrow()
    expect(await db.nodeRuns.get(paused.run.id!)).toEqual(before); expect(packets).toHaveLength(0)
  } finally { PROSE_AUTHORING_MESSAGES.en.repairRole = original }
})

it('blocks changed resources before mutating a paused Master run or dispatching', async () => {
  const { runId } = await pauseMaster('es'), before = await readAgentRunV1(gold.scope, runId), original = PROSE_AUTHORING_MESSAGES.es.repairRole
  try {
    PROSE_AUTHORING_MESSAGES.es.repairRole += ' CHANGED'
    await expect(runDurableMasterAgentPlanV1({ scope: gold.scope, worldGroupId: null, runId })).rejects.toThrow()
    expect(await readAgentRunV1(gold.scope, runId)).toEqual(before); expect(packets).toHaveLength(0)
  } finally { PROSE_AUTHORING_MESSAGES.es.repairRole = original }
})
