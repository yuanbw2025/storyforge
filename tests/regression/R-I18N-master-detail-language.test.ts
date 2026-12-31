import currentChinese from '../../src/i18n/domains/detail-generation/zh-CN.json'
import { useCapturedLongformInstructions, installCapturedLongformTemplates } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { DETAIL_GENERATION_CATALOGS, parseDetailInstructionLanguageV1, detailGenerationTranslatorV1 } from '../../src/i18n/detail-generation-source'
import { captureEnhancedDetailInstructionLanguageV1, restoreEnhancedDetailInstructionsV1, assertDetailSceneInstructionsCurrentV1 } from '../../src/i18n/detail-generation'
import { prepareDetailedOutlineAuthoringV1, buildDetailedOutlineAuthoringPromptV1 } from '../../src/lib/agent/detailed-outline-authoring'
import { createMasterAgentPlan, createMasterAgentReplanV1, masterTaskInstructionLocaleV1 } from '../../src/lib/agent/orchestrator'
import { parseMasterAgentPlanV1, hashMasterAgentPlanV1, buildMasterAgentRunContractV1, runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1 } from '../../src/lib/agent/run/master-durable'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { verifyMasterAgentRunV1 } from '../../src/lib/agent/run/master-verification'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import * as usageLog from '../../src/lib/ai/usage-log'
import legacy from '../fixtures/i18n/master-detail-authoring-legacy-v1.json'
import type { AIConfig, ChatMessage, WorkspaceScope } from '../../src/lib/types'

prepareLanguageSwitches()

const config = legacy.config as AIConfig, args = legacy.input as typeof legacy.input & { scope: WorkspaceScope }
const output = JSON.stringify({ scenePlanMode: 'replace', openingHook: 'The tide returns.', endingCliffhanger: 'A bell answers.', sceneLocation: 'The pier', emotionArc: 'rising', appearingCharacterIds: [], foreshadowIds: [], prohibitions: [], scenes: [{ action: 'add', title: 'The tide scene', summary: 'A keeper opens the gate.', location: 'The pier', conflict: '', pace: 'medium', characterIds: [], estimatedWords: 900 }] })
const requests: ChatMessage[][] = [], usage: Promise<unknown>[] = []
const snapshot = async () => JSON.stringify(await Promise.all(db.tables.map(async t => [t.name, await t.toArray()])))
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); vi.spyOn(Date, 'now').mockReturnValue(legacy.clock)
  await db.delete(); await db.open()
  for (const [table, rows] of Object.entries(legacy.tables)) if (rows.length) await db.table(table).bulkPut(structuredClone(rows))
  usePromptStore.setState({ templates: [], loaded: true }); useAIConfigStore.setState({ config: structuredClone(config), presets: [], taskRoutes: {}, creativeQualityMode: 'balanced' })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 131072)
  const record = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const p = record.call(this, input); usage.push(p); return p })
  requests.length = 0
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl.replace(/\/$/, '') + '/chat/completions' || init?.method !== 'POST') throw Error('UNEXPECTED_EXTERNAL_MODEL_REQUEST')
    requests.push(JSON.parse(String(init.body)).messages)
    return Response.json({ choices: [{ message: { content: output }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
})
afterEach(async () => {
  await Promise.allSettled(usage.splice(0)); resetModelCapacityForTestsV1(); db.close(); setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it('keeps the independently captured old full request, snapshot and label when language metadata is omitted, even after UI switching', async () => {
  useCapturedLongformInstructions('detail-generation', currentChinese)
  installCapturedLongformTemplates('detail.scene')
  setLang('es'); const before = await snapshot(), p = await prepareDetailedOutlineAuthoringV1(args)
  expect(p.prepared.messages).toEqual(legacy.messages); expect(p.snapshot).toEqual(legacy.snapshot); expect(p.label).toBe(legacy.label)
  expect(await snapshot()).toBe(before); expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s freezes the actual Master task before waits, sends native real requests and restores/adopts its original candidate', async locale => {
  setLang(locale)
  const creating = createMasterAgentPlan({ ...args, request: args.authorRequest, pinnedTask: { agentId: 'outline', skillId: 'outline.details', instruction: args.authorRequest } })
  setLang(locale === 'fr' ? 'de' : 'fr')
  const plan = await creating, language = plan.tasks[0].detailInstructionLanguage
  expect(language?.locale).toBe(locale); expect(masterTaskInstructionLocaleV1(plan.tasks[0])).toBe(locale)
  expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
  const original = structuredClone(plan), budget = new AgentTeamBudgetTracker('balanced')
  const replanned = await createMasterAgentReplanV1({ projectId: args.projectId, plan, failures: [{ taskId: plan.tasks[0].id, code: 'SYNTHETIC', category: 'test', fingerprint: 'synthetic' }], budget }, { complete: async messages => {
    if (locale !== 'zh-CN') expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
    return JSON.stringify({ summary: 'An updated bounded plan', tasks: [{ id: plan.tasks[0].id, instruction: args.authorRequest + ' Preserve the gate.', dependsOn: [] }] })
  } })
  expect(replanned.tasks[0].detailInstructionLanguage).toEqual(language); expect(plan).toEqual(original)
  const conversation = await getOrCreateAgentConversation({ projectId: args.projectId, scope: args.scope, worldGroupId: null, purpose: 'master-authoring' })
  const result = await runDurableMasterAgentPlanV1({ scope: args.scope, worldGroupId: null, plan, conversationId: conversation.id! })
  expect(fetch).toHaveBeenCalledTimes(1); expect(requests).toHaveLength(1)
  expect(requests[0].some(m => m.content === detailGenerationTranslatorV1(locale)('enhancedSystem'))).toBe(true)
  if (locale !== 'zh-CN') expect(requests[0].map(m => m.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  expect(await db.detailedOutlines.count()).toBe(0)
  db.close(); await db.open(); setLang(locale === 'es' ? 'en' : 'es')
  const restored = await restoreMasterAgentCandidatesV1({ scope: args.scope, runId: result.runId })
  expect(restored.plan.tasks[0].detailInstructionLanguage).toEqual(language)
  expect(restored.snapshot.contract.executionBindings?.[0].instructionLocale).toBe(locale)
  expect(restored.candidates).toHaveLength(1); expect(restored.candidates[0].draft).toBe(output)
  await commitMasterAgentCandidateAdoptionV1({ scope: args.scope, runId: result.runId, candidateEventId: restored.candidates[0].event.id!, worldGroupId: null })
  const detail = await db.detailedOutlines.where('outlineNodeId').equals(legacy.snapshot.outlineNodeId).first()
  expect(detail?.scenes[0].title).toBe('The tide scene'); expect(detail?.workId).toBe(args.scope.workId)
  expect((await verifyMasterAgentRunV1({ scope: args.scope, runId: result.runId })).accepted).toBe(true)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it.each(SUPPORTED_LOCALES)('%s validates exact frozen metadata, changes plan identity and retains original authority', async locale => {
  const language = await captureEnhancedDetailInstructionLanguageV1(locale), task = { agentId: 'outline' as const, skillId: 'outline.details' as const, instruction: args.authorRequest }
  // Use the production factory's current workflow instead of an invented identity.
  const factory = await createMasterAgentPlan({ ...args, request: args.authorRequest, pinnedTask: task })
  const old = parseMasterAgentPlanV1({ ...factory, tasks: factory.tasks.map(({ detailInstructionLanguage: _language, ...task }) => task) }), native = { ...old, tasks: [{ ...old.tasks[0], detailInstructionLanguage: language }] }
  expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(native)))).toEqual(native)
  expect(await hashMasterAgentPlanV1(native)).not.toBe(await hashMasterAgentPlanV1(old))
  const original = buildMasterAgentRunContractV1({ scope: args.scope, worldGroupId: null, plan: old, budgetEvidence: new AgentTeamBudgetTracker('balanced').snapshot() }), contract = buildMasterAgentRunContractV1({ scope: args.scope, worldGroupId: null, plan: native, budgetEvidence: new AgentTeamBudgetTracker('balanced').snapshot() })
  expect(contract.permissions).toEqual(original.permissions); expect(contract.executionBindings?.[0]).toEqual({ ...original.executionBindings?.[0], instructionLocale: locale })
  for (const bad of [null, [], {}, { ...language, version: 2 }, { ...language, locale: 'en-US' }, { ...language, resourceVersion: 'bad' }, { ...language, extra: true }]) {
    expect(() => parseDetailInstructionLanguageV1(bad)).toThrow()
    expect(() => parseMasterAgentPlanV1({ ...native, tasks: [{ ...native.tasks[0], detailInstructionLanguage: bad }] })).toThrow()
  }
  expect(() => parseMasterAgentPlanV1({ ...native, tasks: [{ ...native.tasks[0], skillId: 'outline.chapters' }] })).toThrow()
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s rejects stale resources both before entry and at actual model dispatch without sending', async locale => {
  const instructionLanguage = await captureEnhancedDetailInstructionLanguageV1(locale), p = await prepareDetailedOutlineAuthoringV1({ ...args, instructionLanguage })
  const dictionary = DETAIL_GENERATION_CATALOGS[locale], original = dictionary.generateEnhanced
  try {
    dictionary.generateEnhanced += ' CHANGED'
    await expect(p.runRaw(p.prepared.messages)).rejects.toThrow(); expect(fetch).not.toHaveBeenCalled()
    dictionary.generateEnhanced = original
    const previous = vi.fn(async () => { dictionary.generateEnhanced += ' LATE_CHANGE' })
    await expect(p.runRaw(p.prepared.messages, { beforeModelDispatch: previous })).rejects.toThrow()
    expect(previous).toHaveBeenCalledOnce(); expect(fetch).not.toHaveBeenCalled()
  } finally { dictionary.generateEnhanced = original }
  await expect(prepareDetailedOutlineAuthoringV1({ ...args, instructionLanguage: { ...instructionLanguage, resourceVersion: '0'.repeat(64) } })).rejects.toThrow()
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s keeps author material exact and fixed enhanced instructions independent of active scene templates', async locale => {
  const instructionLanguage = await captureEnhancedDetailInstructionLanguageV1(locale), raw = '作者原文 {text} <tag> 😀', before = await snapshot()
  const active = vi.spyOn(usePromptStore.getState(), 'getActive').mockImplementation(() => { throw Error('ENHANCED_MUST_NOT_SELECT_A_TEMPLATE') })
  const p = await prepareDetailedOutlineAuthoringV1({ ...args, authorRequest: args.authorRequest + ' ' + raw, instructionLanguage })
  expect(p.prepared.messages.map(m => m.content).join('\n')).toContain(raw)
  expect(p.label).toBe(detailGenerationTranslatorV1(locale)('label', { title: 'The tide' }))
  const instructions = await restoreEnhancedDetailInstructionsV1(instructionLanguage)
  expect(instructions).not.toHaveProperty('template'); expect(active).not.toHaveBeenCalled()
  await expect(assertDetailSceneInstructionsCurrentV1(instructions, 'scenes')).rejects.toThrow()
  expect(() => buildDetailedOutlineAuthoringPromptV1({ operation: 'scenes', chapterTitle: 'The tide', chapterSummary: '', assembled: p.assembled, instructions })).toThrow()
  expect(await snapshot()).toBe(before); expect(fetch).not.toHaveBeenCalled()
})
