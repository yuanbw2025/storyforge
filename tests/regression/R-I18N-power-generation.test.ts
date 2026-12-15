import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { capturePowerInstructionLanguageV1, assertCurrentPowerInstructionLanguageV1, POWER_AUTHORING_CATALOGS, powerTranslator } from '../../src/i18n/power-authoring'
import { preparePowerAuthoringCopilotV1, parsePowerAuthoringRequestV1, type PowerAuthoringRequestV1 } from '../../src/lib/agent/power-authoring-copilot'
import { parsePowerInstructionLanguageV1 } from '../../src/lib/cultivation/power-instruction-language'
import { seedPowerLanguageFixture } from '../fixtures/i18n/power-language-fixture'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { parsePowerAuthoringSnapshotV1, adoptRestoredPowerAuthoringCandidateV1 } from '../../src/lib/agent/power-authoring-copilot'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import gold from '../fixtures/i18n/power-request-legacy-v1.json'

prepareLanguageSwitches()

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_UNEXPECTED_NETWORK') }))
  await db.delete(); await db.open(); resetModelCapacityForTestsV1()
})
afterEach(async () => {
  await db.delete(); setLang('zh-CN'); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
  window.history.replaceState(null, '', '/')
})
it('retains independent pre-edit complete Chinese requests and omission semantics under a foreign display preference', async () => {
  const f = await seedPowerLanguageFixture(); setLang('fr')
  for (const row of gold) {
    const prepared = await preparePowerAuthoringCopilotV1({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null,
      request: row.request as PowerAuthoringRequestV1, authorRequest: 'Keep the original boundaries.' })
    expect(prepared.prepared.messages).toEqual(row.messages)
    expect(prepared.label).toBe(row.label)
    expect(Object.prototype.hasOwnProperty.call(prepared.snapshot.request, 'instructionLanguage')).toBe(false)
  }
  expect(fetch).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s renders all 14 actual fixed power targets with native complete instructions and canonical source evidence', async locale => {
  const f = await seedPowerLanguageFixture(), instructionLanguage = await capturePowerInstructionLanguageV1(locale)
  setLang(locale === 'fr' ? 'de' : 'fr')
  const requests: PowerAuthoringRequestV1[] = [
    { target: { table: 'worldviews', recordId: f.worldviewId, field: 'powerHierarchy' }, allocatedStageIds: [] },
    ...(['name', 'description', 'rules', 'levels'] as const).map(field => ({ target: { table: 'powerSystems' as const, recordId: f.powerId, field }, allocatedStageIds: [] })),
    ...(['name', 'description'] as const).map(field => ({ target: { table: 'cultivationSystems' as const, recordId: f.id, field }, allocatedStageIds: [] })),
    { target: { table: 'cultivationSystems', recordId: f.id, field: 'stages' }, allocatedStageIds: ['host-new'] },
    ...(['name', 'features', 'breakthrough', 'parentStageIds', 'tier', 'branchLabel'] as const).map(stageField => ({ target: { table: 'cultivationSystems' as const, recordId: f.id, field: 'stages' as const, stageId: 'root', stageField }, allocatedStageIds: [] })),
  ]
  expect(requests).toHaveLength(14)
  for (const request of requests) {
    const prepared = await preparePowerAuthoringCopilotV1({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null,
      request: { ...request, instructionLanguage }, authorRequest: 'Keep the original boundaries.' })
    const text = prepared.prepared.messages.map(message => message.content).join('\n')
    expect(text).toContain(JSON.stringify(request.target))
    expect(text).toContain('Power requires a measurable personal cost.')
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(prepared.snapshot.request.instructionLanguage).toEqual(instructionLanguage)
    expect(prepared.contextGatewayExecution.contextPacket.sourceRefs.length).toBeGreaterThan(0)
  }
  expect((await db.cultivationSystems.get(f.id))!.stages).toBe(f.stages)
  expect(fetch).not.toHaveBeenCalled()
}, 15_000)
it.each([null, undefined, {}, { version: 2, locale: 'en', resourceVersion: 'a'.repeat(64) },
  { version: 1, locale: 'en-US', resourceVersion: 'a'.repeat(64) }, { version: 1, locale: 'en', resourceVersion: 'a'.repeat(64) + '\n' },
  { version: 1, locale: 'en', resourceVersion: 'a'.repeat(64), extra: true }])('rejects invalid power instruction metadata: %j', value => {
  expect(() => parsePowerInstructionLanguageV1(value)).toThrow('POWER_INSTRUCTION_LANGUAGE_INVALID')
  expect(() => parsePowerAuthoringRequestV1({ ...gold[0].request, instructionLanguage: value })).toThrow('POWER_INSTRUCTION_LANGUAGE_INVALID')
})
it('clones the closed instruction carrier and versions actual instructions independently of transient UI copy', async () => {
  const language = await capturePowerInstructionLanguageV1('en'), external = { ...language }
  const request = parsePowerAuthoringRequestV1({ ...gold[0].request, instructionLanguage: external })
  external.locale = 'fr'; expect(request.instructionLanguage).toEqual(language)
  const original = POWER_AUTHORING_CATALOGS.en.generate
  try { POWER_AUTHORING_CATALOGS.en.generate = 'Transient button label'; expect(await capturePowerInstructionLanguageV1('en')).toEqual(language) }
  finally { POWER_AUTHORING_CATALOGS.en.generate = original }
  const instruction = POWER_AUTHORING_CATALOGS.en.generation_intro
  try {
    POWER_AUTHORING_CATALOGS.en.generation_intro += ' Changed instructions.'
    await expect(assertCurrentPowerInstructionLanguageV1(language)).rejects.toThrow(POWER_AUTHORING_CATALOGS['zh-CN'].errorInstructionChanged)
  } finally { POWER_AUTHORING_CATALOGS.en.generation_intro = instruction }
  expect(fetch).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s dispatches the actual durable power task in its original language and restores/adopts after another display preference without resending', async locale => {
  const f = await seedPowerLanguageFixture()
  const plan = await createMasterAgentPlan({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null,
    instructionLocale: locale, request: 'Create a candidate for the selected field.', pinnedTask: {
      agentId: 'world-origin', skillId: 'world-origin.power-authoring', instruction: 'Keep the original boundaries.', powerAuthoringRequest: f.request,
    } })
  expect(parseMasterAgentPlanV1(plan).tasks[0].powerAuthoringRequest!.instructionLanguage).toEqual(await capturePowerInstructionLanguageV1(locale))
  setLang(locale === 'fr' ? 'de' : 'fr')
  const posts: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (_url: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') throw Error('UNEXPECTED_METADATA_REQUEST')
    posts.push(String(init.body))
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ version: 1, value: 'Native new ability' }) }, finish_reason: 'stop' }] }), { headers: { 'Content-Type': 'application/json' } })
  }))
  const conversation = await getOrCreateAgentConversation({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, purpose: 'power-language' })
  const run = await runDurableMasterAgentPlanV1({ scope: f.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
  expect(posts).toHaveLength(1)
  const text = JSON.parse(posts[0]).messages.map((message: { content: string }) => message.content).join('\n')
  expect(text).toContain(powerTranslator(locale)('generation_intro'))
  if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  const binding = (await readAgentRunV1(f.scope, run.runId)).contract.executionBindings![0]
  expect(binding.version).toBe(1)
  if (binding.version !== 1) throw Error('EXPECTED_ORIGINAL_V1_BINDING')
  expect(binding.instructionLocale).toBe(locale)
  const checkpoints = await db.agentRunCheckpoints.toArray()
  const restored = await restoreMasterAgentCandidatesV1({ scope: f.scope, runId: run.runId })
  expect(restored.candidates).toHaveLength(1)
  await commitMasterAgentCandidateAdoptionV1({ scope: f.scope, worldGroupId: null, runId: run.runId, candidateEventId: restored.candidates[0].event.id! })
  expect(JSON.parse((await db.cultivationSystems.get(f.id))!.stages)[0].features).toBe('Native new ability')
  for (const checkpoint of checkpoints) expect(await db.agentRunCheckpoints.get(checkpoint.id!)).toEqual(checkpoint)
  expect(posts).toHaveLength(1)
})

it.each(SUPPORTED_LOCALES)('%s adopts an independently captured old power candidate without inferring language or rewriting its baseline', async locale => {
  const f = await seedPowerLanguageFixture(); setLang(locale)
  const snapshot = parsePowerAuthoringSnapshotV1(gold[0].snapshot), before = structuredClone(snapshot)
  expect(Object.prototype.hasOwnProperty.call(snapshot.request, 'instructionLanguage')).toBe(false)
  await adoptRestoredPowerAuthoringCandidateV1({ scope: f.scope, worldGroupId: null, snapshot, draft: '{"version":1,"value":"Old candidate exact value"}' })
  expect(JSON.parse((await db.cultivationSystems.get(f.id))!.stages)[0].features).toBe('Old candidate exact value')
  expect(snapshot).toEqual(before); expect(fetch).not.toHaveBeenCalled()
})
it('refuses an actual prepared power dispatch after its original instruction resources change, before the model callback', async () => {
  const f = await seedPowerLanguageFixture(), instructionLanguage = await capturePowerInstructionLanguageV1('en'), runAI = vi.fn(async () => '{"version":1,"value":"unused"}')
  const prepared = await preparePowerAuthoringCopilotV1({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null,
    request: { ...f.request, instructionLanguage }, authorRequest: 'Keep the original boundaries.' }, { runAI })
  const original = POWER_AUTHORING_CATALOGS.en.generation_intro
  try {
    POWER_AUTHORING_CATALOGS.en.generation_intro += ' Changed instructions.'
    await expect(prepared.runRaw(prepared.prepared.messages)).rejects.toThrow(POWER_AUTHORING_CATALOGS['zh-CN'].errorInstructionChanged)
    expect(runAI).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled()
  } finally { POWER_AUTHORING_CATALOGS.en.generation_intro = original }
})
it('keeps fixed power editor text in resources while retaining original data and scope algorithms', () => {
  const failures: string[] = []
  for (const path of ['src/components/worldview/PowerSystemDetails.tsx', 'src/components/worldview/CultivationSystemsPanel.tsx', 'src/components/worldview/PowerAuthoringControls.tsx']) {
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    function walk(node: ts.Node) {
      if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && /\p{Script=Han}/u.test(node.text)) failures.push(node.text)
      ts.forEachChild(node, walk)
    }
    walk(source)
  }
  expect(failures).toEqual([])
})
