import { installCapturedLongformTemplates } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/outline-copilot-legacy-v1.json'
import { mainMessages } from '../fixtures/i18n/main-context'
import durableGold from '../fixtures/i18n/outline-durable-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareOutlineCopilot, runOutlineCreativeReliabilityV1 } from '../../src/lib/agent/outline-copilot'
import { buildNarrativeBriefV1, formatNarrativeBriefForPromptV1, parseNarrativeBriefV1 } from '../../src/lib/agent/narrative-brief'
import type { AssembleContextResult } from '../../src/lib/registry/types'
import type { AIConfig } from '../../src/lib/types'
import { outlineCopilotVersionForResourcesV1 } from '../../src/i18n/outline-copilot'
import { OUTLINE_COPILOT_CATALOGS, outlineCopilotTranslatorV1, OutlineCopilotTargetErrorV1 } from '../../src/i18n/outline-copilot-source'
import { NARRATIVE_BRIEF_CATALOGS } from '../../src/i18n/narrative-brief-source'
import { OUTLINE_REQUEST_CATALOGS } from '../../src/i18n/outline-request-source'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { parseMasterAgentPlanV1, runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1 } from '../../src/lib/agent/run/master-durable'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { verifyPromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import type { ChatMessage } from '../../src/lib/types'
import { formatWorkIntentGenres } from '../../src/i18n/work-intent'

prepareLanguageSwitches()

async function restoreFixture(tables: Record<string, unknown[]> = gold.tables) {
  await db.delete(); await db.open()
  for (const [table, rows] of Object.entries(tables)) await db.table(table).bulkAdd(structuredClone(rows))
  usePromptStore.setState({ templates: [], loaded: true })
  useAIConfigStore.setState({ config: structuredClone(gold.fixture.config) as AIConfig, presets: [], taskRoutes: {}, creativeQualityMode: 'balanced' })
}
const business = () => Promise.all(['projects', 'worlds', 'works', 'worldviews', 'storyCores', 'characters', 'creativeRules', 'outlineNodes', 'chapters'].map(async table => [table, await db.table(table).toArray()]))
async function nativePlan(locale: typeof SUPPORTED_LOCALES[number], skillId: 'outline.volumes' | 'outline.chapters' | 'outline.compose' = 'outline.chapters') {
  const instruction = skillId === 'outline.volumes' ? 'Generate new volume outlines for the original main plot.' : 'Generate chapter outlines for the original main plot.'
  return createMasterAgentPlan({ instructionLocale: locale, projectId: gold.fixture.scope.projectId, scope: gold.fixture.scope, worldGroupId: null,
    request: instruction, pinnedTask: { agentId: 'outline', skillId, instruction } })
}

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  await restoreFixture()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('OUTLINE_COPILOT_REAL_NETWORK_FORBIDDEN') }))
})

it.each(SUPPORTED_LOCALES)('%s persists native full Master requests for all three modes, restores and adopts without resending', async locale => {
  for (const skillId of ['outline.volumes', 'outline.chapters', 'outline.compose'] as const) {
    await restoreFixture()
    const before = await business(), plan = await nativePlan(locale, skillId), options = plan.tasks[0].promptExecution!
    expect(options.moduleKey).toBe(skillId === 'outline.volumes' ? 'outline.volume' : 'outline.chapter')
    await verifyPromptExecutionOptionsV1(options)
    expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
    const alternative = { ...usePromptStore.getState().getActive(options.moduleKey, 'zh-CN'), id: 777, scope: 'user' as const, isActive: true,
      name: 'A later active template', systemPrompt: 'LATER_TEMPLATE_MUST_NOT_ENTER_FROZEN_REQUEST', userPromptTemplate: 'Later user template' }
    usePromptStore.setState({ templates: [alternative], loaded: true })
    const conversation = await getOrCreateAgentConversation({ projectId: gold.fixture.scope.projectId, scope: gold.fixture.scope, worldGroupId: null, purpose: 'master-authoring' })
    const title = 'Original new ' + skillId, output = [{ title, summary: 'Keeper follows a visible lead and chooses to act.' }]
    let messages: ChatMessage[] = []
    const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(url)).toMatch(/^https:\/\/allocation\.invalid\/v1\//)
      messages = JSON.parse(String(init?.body)).messages
      return Response.json({ choices: [{ message: { content: JSON.stringify(output) }, finish_reason: 'stop' }] })
    })
    vi.stubGlobal('fetch', transport); setLang(locale === 'fr' ? 'de' : 'fr')
    const run = await runDurableMasterAgentPlanV1({ scope: gold.fixture.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
    expect(transport).toHaveBeenCalledOnce(); expect(run.candidates).toHaveLength(1)
    const candidate = run.candidates[0]
    expect(candidate.payload.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(messages))
    expect(messages.map(message => message.content).join('\n')).not.toContain('LATER_TEMPLATE_MUST_NOT_ENTER_FROZEN_REQUEST')
    if (locale !== 'zh-CN') expect(messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
    expect(await business()).toEqual(before)
    const catalog = OUTLINE_COPILOT_CATALOGS[locale], original = catalog.scoped
    try {
      // A completed candidate retains the original request and authority even
      // when the current UI/instruction resources subsequently change.
      catalog.scoped += ' UPDATED'
      db.close(); await db.open()
      const restored = await restoreMasterAgentCandidatesV1({ scope: gold.fixture.scope, runId: run.runId })
      expect(restored.candidates[0].draft).toBe(candidate.draft)
      expect(restored.candidates[0].payload.promptExecutionEvidence).toEqual(candidate.payload.promptExecutionEvidence)
      await commitMasterAgentCandidateAdoptionV1({ scope: gold.fixture.scope, worldGroupId: null, runId: run.runId, candidateEventId: candidate.event.id! })
      expect((await db.outlineNodes.toArray()).filter(node => node.title === title)).toEqual([expect.objectContaining({ summary: output[0].summary, workId: gold.fixture.scope.workId, type: skillId === 'outline.volumes' ? 'volume' : 'chapter' })])
      expect((await db.chapters.get(gold.fixture.chapterIds[0]))?.content).toBe('<p>Keeper promised to protect the harbour.</p>')
      expect(transport).toHaveBeenCalledOnce()
    } finally { catalog.scoped = original }
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves actual original durable candidates and their absent language metadata', async locale => {
  for (const row of durableGold.captures) {
    await restoreFixture(row.tables)
    setLang(locale)
    const before = await readAgentRunV1(row.input.scope, row.runId)
    expect(before).toEqual(row.runSnapshot)
    expect(parseMasterAgentPlanV1(row.plan).tasks[0].promptExecution).toBeUndefined()
    const restored = await restoreMasterAgentCandidatesV1({ scope: row.input.scope, runId: row.runId })
    expect(restored.candidates[0].draft).toBe(row.candidate.draft)
    expect(restored.candidates[0].payload.promptExecutionEvidence).toBeUndefined()
    expect(await readAgentRunV1(row.input.scope, row.runId)).toEqual(before)
    await commitMasterAgentCandidateAdoptionV1({ scope: row.input.scope, worldGroupId: null, runId: row.runId, candidateEventId: restored.candidates[0].event.id! })
    expect((await db.outlineNodes.toArray()).filter(node => node.title === 'Original recovered title')).toHaveLength(1)
  }
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s performs one native structural repair and preserves the exact first raw answer', async locale => {
  const raw = '[{"title":"Original harbour volume","summary":"Original conflicting title."}]'
  const output = [{ title: 'Repaired new volume', summary: 'Keeper follows the original main plot.' }]
  const calls: ChatMessage[][] = []
  vi.stubGlobal('fetch', vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    calls.push(JSON.parse(String(init?.body)).messages)
    setLang(locale === 'fr' ? 'de' : 'fr')
    return Response.json({ choices: [{ message: { content: calls.length === 1 ? raw : JSON.stringify(output) }, finish_reason: 'stop' }] })
  }))
  const prepared = await prepareOutlineCopilot({ ...gold.captures[0].input, locale } as Parameters<typeof prepareOutlineCopilot>[0])
  const result = await runOutlineCreativeReliabilityV1({ prepared, budget: new AgentTeamBudgetTracker('balanced'), qualityMode: 'balanced' })
  expect(fetch).toHaveBeenCalledTimes(2); expect(result.output).toEqual(output)
  expect(result.artifact.originalText).toBe(raw)
  expect(calls[1][0].content).toContain(outlineCopilotTranslatorV1(locale)('repairSystem'))
  expect(calls[1][1].content).toContain(raw)
  if (locale !== 'zh-CN') expect(calls[1].map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s fails a refused native Master request without retrying or changing author data', async locale => {
  const plan = await nativePlan(locale), before = await business()
  const conversation = await getOrCreateAgentConversation({ projectId: gold.fixture.scope.projectId, scope: gold.fixture.scope, worldGroupId: null, purpose: 'master-authoring' })
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: { message: 'SYNTHETIC_PROVIDER_REFUSAL' } }, { status: 403 })))
  await expect(runDurableMasterAgentPlanV1({ scope: gold.fixture.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })).rejects.toThrow('SYNTHETIC_PROVIDER_REFUSAL')
  expect(fetch).toHaveBeenCalledOnce()
  const run = (await db.agentRuns.toArray()).find(row => row.conversationId === conversation.id)!
  const snapshot = await readAgentRunV1(gold.fixture.scope, run.id!)
  expect(snapshot.projection.state).toBe('paused')
  expect(snapshot.events).toContainEqual(expect.objectContaining({ type: 'step.failed', payload: expect.objectContaining({ code: 'provider_authorization', retryable: false, action: 'pause-for-author' }) }))
  expect((await db.agentEvents.toArray()).filter(row => row.kind === 'candidate')).toHaveLength(0)
  expect(await business()).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('%s rejects changed brief, fixed-wrapper or Copilot resources before calling its model', async locale => {
  const runAI = vi.fn(async () => '[{"title":"New","summary":"Original"}]')
  const prepared = await prepareOutlineCopilot({ ...gold.captures[0].input, locale } as Parameters<typeof prepareOutlineCopilot>[0], { runAI })
  for (const [catalog, key] of [[NARRATIVE_BRIEF_CATALOGS[locale], 'header'], [OUTLINE_COPILOT_CATALOGS[locale], 'repairSystem'], [OUTLINE_REQUEST_CATALOGS[locale], 'skeleton']] as const) {
    const dictionary = catalog as Record<string, string>, original = dictionary[key]
    try { dictionary[key] += ' UPDATED'; await expect(prepared.node.run(prepared.prepared.messages)).rejects.toThrow(); expect(runAI).not.toHaveBeenCalled() }
    finally { dictionary[key] = original }
  }
})

it.each(SUPPORTED_LOCALES)('%s resolves an explicit native volume number and refuses missing or conflicting targets before writing', async locale => {
  const terms = { 'zh-CN': '第1卷', en: 'volume 1', fr: 'tome 1', de: 'Band 1', it: 'volume 1', es: 'volumen 1' }
  const input = { ...gold.captures[1].input, locale, authorRequest: terms[locale] + ': original request' } as Parameters<typeof prepareOutlineCopilot>[0]
  const prepared = await prepareOutlineCopilot(input, { runAI: async () => '[]' })
  expect(prepared.parentVolumeId).toBe(gold.fixture.volumeId)
  const before = await business()
  try { await prepareOutlineCopilot({ ...input, authorRequest: terms[locale].replace('1', '999') }, { runAI: async () => '[]' }); throw Error('EXPECTED_TARGET_REFUSAL') }
  catch (error) { expect(error).toBeInstanceOf(OutlineCopilotTargetErrorV1); expect((error as OutlineCopilotTargetErrorV1).formatNative(locale)).toBe(outlineCopilotTranslatorV1(locale)('targetMissingOrdinal', { ordinal: '999' })) }
  expect(await business()).toEqual(before); expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s ignores a substituted field value even when it is added to the packet text', locale => {
  const assembled = structuredClone(gold.packets.find(value => value.locale === locale)!.assembled)
  const gateway = assembled.contextGatewayExecution
  const snapshot = gateway.sourceSnapshots.find(value => value.resourceKey?.endsWith(':field:motivation'))!
  snapshot.content = 'FABRICATED_PRIVATE_MOTIVATION'
  gateway.contextPacket.content += '\nFABRICATED_PRIVATE_MOTIVATION'; assembled.text += '\nFABRICATED_PRIVATE_MOTIVATION'
  const brief = buildNarrativeBriefV1({ locale, authorRequest: '原始作者输入 {{name}} $&', assembled: assembled as AssembleContextResult, gateway: gateway as Parameters<typeof buildNarrativeBriefV1>[0]['gateway'] })
  expect(JSON.stringify(brief)).not.toContain('FABRICATED_PRIVATE_MOTIVATION')
  expect(brief.creativeGoal).toBe('原始作者输入 {{name}} $&')
  expect(formatNarrativeBriefForPromptV1(brief, locale)).toContain('原始作者输入 {{name}} $&')
  expect(() => parseNarrativeBriefV1({ ...brief, locale })).toThrow()
})

it.each(SUPPORTED_LOCALES)('%s keeps a directly requested single-chapter scope above the full-volume template defaults', async locale => {
  const request = { 'zh-CN': '只生成一章', en: 'Generate only one chapter', fr: 'Générer seulement un chapitre', de: 'Erstelle nur ein Kapitel', it: 'Genera solo un capitolo', es: 'Generar solo un capítulo' }[locale]
  const prepared = await prepareOutlineCopilot({ ...gold.captures[1].input, locale, authorRequest: request } as Parameters<typeof prepareOutlineCopilot>[0], { runAI: async () => '[]' })
  expect(prepared.snapshot.maxItems).toBe(1)
  expect(prepared.prepared.messages[0].content).toContain(outlineCopilotTranslatorV1(locale)('scoped'))
  expect(prepared.prepared.messages.map(message => message.content).join('\n')).toContain(request)
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s does not charge a native Master call stopped at its durable pre-dispatch boundary', async locale => {
  const plan = await nativePlan(locale), budget = new AgentTeamBudgetTracker('balanced'), controller = new AbortController()
  const conversation = await getOrCreateAgentConversation({ projectId: gold.fixture.scope.projectId, scope: gold.fixture.scope, worldGroupId: null, purpose: 'master-authoring' })
  await expect(runDurableMasterAgentPlanV1({ scope: gold.fixture.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget,
    signal: controller.signal, onDurableBoundary: boundary => { if (boundary.type === 'model.requested') controller.abort() },
  })).rejects.toThrow()
  expect(fetch).not.toHaveBeenCalled()
  expect(budget.snapshot().calls).toBe(0)
})

it.each(SUPPORTED_LOCALES)('%s projects registered genre IDs and historical aliases without altering the work', async locale => {
  const genres = ['xuanhuan', 'kehuan', 'An original custom genre']
  await db.works.update(gold.fixture.scope.workId, { genres })
  const before = await db.works.get(gold.fixture.scope.workId)
  const prepared = await prepareOutlineCopilot({ ...gold.captures[0].input, locale } as Parameters<typeof prepareOutlineCopilot>[0], { runAI: async () => '[]' })
  const text = prepared.prepared.messages.map(message => message.content).join('\n')
  expect(text).toContain(formatWorkIntentGenres(genres, locale))
  if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  expect(await db.works.get(gold.fixture.scope.workId)).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('%s preserves an unknown authored genre verbatim in the complete request', async locale => {
  const original = '作者自定题材 {{macro}} $&'
  await db.works.update(gold.fixture.scope.workId, { genres: [original] })
  const prepared = await prepareOutlineCopilot({ ...gold.captures[0].input, locale } as Parameters<typeof prepareOutlineCopilot>[0], { runAI: async () => '[]' })
  expect(prepared.prepared.messages.map(message => message.content).join('\n')).toContain(original)
  expect((await db.works.get(gold.fixture.scope.workId))?.genres).toEqual([original])
})
afterEach(() => { db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); usePromptStore.setState(usePromptStore.getInitialState()); useAIConfigStore.setState(useAIConfigStore.getInitialState()); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it('retains the three original full requests, snapshots, labels and three original narrative briefs', async () => {
  installCapturedLongformTemplates('outline.chapter', 'outline.volume')
  for (const value of gold.briefs) {
    const brief = buildNarrativeBriefV1({ ...value.input, assembled: value.input.assembled as AssembleContextResult })
    expect(brief).toEqual(value.brief); expect(formatNarrativeBriefForPromptV1(brief)).toBe(value.formatted)
  }
  for (const row of gold.captures) {
    const p = await prepareOutlineCopilot(row.input as Parameters<typeof prepareOutlineCopilot>[0], { runAI: async () => '[]' })
    expect(p.prepared.messages).toEqual(mainMessages(row.input.skillId, row.messages)); expect(p.snapshot).toEqual(row.snapshot)
    expect(p.input.narrativeBrief).toEqual(row.narrativeBrief); expect(p.label).toBe(row.label)
    expect(p.promptExecutionEvidence).toBeUndefined()
  }
})

it.each(SUPPORTED_LOCALES)('%s renders a native brief from exact delivered Gateway field identities', locale => {
  const assembled = gold.packets.find(value => value.locale === locale)!.assembled
  const brief = buildNarrativeBriefV1({ locale, authorRequest: 'Original author request', assembled: assembled as AssembleContextResult, gateway: assembled.contextGatewayExecution as Parameters<typeof buildNarrativeBriefV1>[0]['gateway'] })
  expect(brief.protagonistDesire).toBe('Protect the harbour')
  expect(brief.mustHonor).toContain('Keeper investigates the failing harbour gate.')
  expect(brief.entryState).toBe('The gate fails')
  expect(parseNarrativeBriefV1(brief)).toEqual(brief)
  if (locale !== 'zh-CN') expect(formatNarrativeBriefForPromptV1(brief, locale)).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s prepares all three native outline modes with frozen execution evidence', async locale => {
  for (const row of gold.captures) {
    const runAI = vi.fn(async () => '[{"title":"A new lead","summary":"Keeper follows the new evidence."}]')
    const prepared = await prepareOutlineCopilot({ ...row.input, locale } as Parameters<typeof prepareOutlineCopilot>[0], { runAI })
    const text = prepared.prepared.messages.map(message => message.content).join('\n')
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(prepared.promptExecutionEvidence?.moduleKey).toBe(prepared.mode === 'volumes' ? 'outline.volume' : 'outline.chapter')
    expect(prepared.input.instructions?.frozenExecution?.instructionResourceVersion).toBe(await outlineCopilotVersionForResourcesV1(prepared.mode === 'volumes' ? 'outline.volume' : 'outline.chapter', prepared.input.instructionResources!))
    setLang(locale === 'fr' ? 'de' : 'fr')
    await prepared.node.run(prepared.prepared.messages)
    expect(runAI).toHaveBeenCalledOnce()
  }
  expect(fetch).not.toHaveBeenCalled()
})
