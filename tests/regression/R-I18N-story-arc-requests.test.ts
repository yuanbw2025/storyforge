import currentChinese from '../../src/i18n/domains/story-arc-generation/zh-CN.json'
import { useCapturedLongformInstructions } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { STORY_ARC_GENERATION_CATALOGS, parseStoryArcInstructionLanguageV1, storyArcGenerationTranslatorV1 } from '../../src/i18n/story-arc-generation-source'
import { captureStoryArcInstructionLanguageV1, assertCurrentStoryArcInstructionLanguageV1 } from '../../src/i18n/story-arc-generation'
import { NARRATIVE_BRIEF_CATALOGS } from '../../src/i18n/narrative-brief-source'
import { REGISTERED_CONTEXT_CATALOGS } from '../../src/i18n/registered-context-catalogs'
import { MASTER_GENERATION_CATALOGS } from '../../src/i18n/master-generation-catalogs'
import { masterCandidateLabelV1 } from '../../src/i18n/master-candidate-label'
import { prepareStoryArcCopilot, runStoryArcCreativeReliabilityV1, adoptRestoredStoryArcCandidate, createStoryArcCopilotNode, parseStoryArcMutationRequestV1, resolveStoryArcRequestKindV1 } from '../../src/lib/agent/story-arc-copilot'
import { prepareGenerationNode, runGenerationNode } from '../../src/lib/generation/generation-node'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import * as usageLog from '../../src/lib/ai/usage-log'
import gold from '../fixtures/i18n/story-arc-legacy-v1.json'
import type { AIConfig, ChatMessage, StoryCore } from '../../src/lib/types'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { nodeDefaultsTranslator } from '../../src/i18n/node-defaults'

prepareLanguageSwitches(['de', 'fr'])

const previous = useAIConfigStore.getState(), previousUrl = location.href
const config: AIConfig = { ...gold.config, provider: 'custom', baseUrl: 'https://allocation.invalid/v1', model: 'story-arc-wire-native', apiKey: 'SYNTHETIC_ONLY' }
const requests: ChatMessage[][] = [], usage: Promise<unknown>[] = []
let answer = '{}', afterResponse: (() => void) | undefined
type Input = Parameters<typeof prepareStoryArcCopilot>[0]
const originalInput = (row: typeof gold.captures[number]) => structuredClone(row.input) as unknown as Input
const business = () => Promise.all(['storyArcs', 'storyCores', 'characters', 'outlineNodes', 'chapters'].map(table => db.table(table).toArray()))
async function restore(cfg: AIConfig = config) {
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) if (rows.length) await db.table(name).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config: structuredClone(cfg), presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(cfg, 128000)
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('de')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  await restore(); requests.length = 0; usage.length = 0; answer = '{}'; afterResponse = undefined
  const original = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const result = original.call(this, input); usage.push(result); return result })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_STORY_ARC_EXTERNAL_REQUEST')
    requests.push(JSON.parse(String(init.body)).messages)
    if (requests.length > 2) throw new Error('UNEXPECTED_STORY_ARC_RESEND')
    afterResponse?.()
    return Response.json({ choices: [{ message: { content: requests.length === 1 ? '{}' : answer }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
})
afterEach(async () => {
  await Promise.allSettled(usage); resetModelCapacityForTestsV1(); useAIConfigStore.setState(previous, true); db.close()
  setLang('zh-CN'); history.replaceState(null, '', previousUrl); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it.each(gold.captures)('retains independently captured original $kind full requests, repair, labels, absent metadata and original artifact', async row => {
  useCapturedLongformInstructions('story-arc-generation', currentChinese)
  await restore(gold.config as AIConfig); setLang('fr')
  const captured: ChatMessage[][] = [], before = await business()
  const prepared = await prepareStoryArcCopilot(originalInput(row), { runAI: async messages => { captured.push(structuredClone(messages)); return captured.length === 1 ? '{}' : JSON.stringify(row.output) } })
  const result = await runStoryArcCreativeReliabilityV1({ prepared, budget: new AgentTeamBudgetTracker('balanced'), qualityMode: 'balanced' })
  expect(captured).toEqual(row.messages)
  // Current main records the actual delivered size instead of a fixed quota.
  const { assembled } = row.preparedInput
  expect(prepared.input).toEqual({ ...row.preparedInput, assembled: { ...assembled, inputBudget: assembled.totalInputTokens } })
  expect(prepared.label).toBe(row.label)
  expect(prepared.mutation.instructionLanguage).toBeUndefined(); expect(result.artifact).toEqual(row.artifact)
  expect(await business()).toEqual(before); expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES.flatMap(locale => gold.captures.map(row => ({ locale, row }))))('$locale/$row.kind sends complete native generation and one repair through the registered client, then explicitly adopts without changing author fields', async ({ locale, row }) => {
  const args = originalInput(row)
  args.authorRequest = row.kind === 'sub' ? 'Plan a subplot from the confirmed original evidence.' : row.kind === 'mixed'
    ? 'Plan a main plot and a subplot from the confirmed original evidence.' : 'Preserve all confirmed facts and plan the main plot from the original evidence.'
  args.configOverride = config
  const pending = prepareStoryArcCopilot({ ...args, locale })
  setLang(locale === 'fr' ? 'de' : 'fr')
  const prepared = await pending, before = await business()
  answer = JSON.stringify(row.output)
  const budget = new AgentTeamBudgetTracker('balanced')
  const result = await runStoryArcCreativeReliabilityV1({ prepared, budget, qualityMode: 'balanced' })
  expect(result.artifact.status, JSON.stringify(result.artifact.issues)).toBe('ready')
  expect(requests).toHaveLength(2); expect(budget.snapshot().calls).toBe(2)
  expect(prepared.mutation.instructionLanguage?.locale).toBe(locale)
  if (locale !== 'zh-CN') expect(JSON.stringify(requests)).not.toMatch(/\p{Script=Han}/u)
  expect(result.artifact.originalText).toBe('{}'); expect(result.artifact.callEvidence).toHaveLength(2)
  expect(await business()).toEqual(before)
  const labels = { main: 'labelMain', sub: 'labelSub', mixed: 'labelMixed', expand: 'labelExpand', rewrite: 'labelRewrite', polish: 'labelPolish', replan: 'labelReplan', append: 'labelAppend', sort: 'labelSort' } as const
  expect(prepared.label).toBe(storyArcGenerationTranslatorV1(locale)(labels[row.kind as keyof typeof labels]))
  const payload = { skillId: 'outline.story-arcs' as const, label: prepared.label, storyArcKind: prepared.kind, storyArcMutationRequest: prepared.mutation }
  const labelBefore = structuredClone(payload)
  for (const displayLocale of SUPPORTED_LOCALES) expect(masterCandidateLabelV1(displayLocale, payload)).toBe(storyArcGenerationTranslatorV1(displayLocale)(labels[row.kind as keyof typeof labels]))
  expect(payload).toEqual(labelBefore)
  const adopted = await adoptRestoredStoryArcCandidate({ projectId: args.projectId, scope: args.scope, worldGroupId: null, snapshot: prepared.snapshot, mutation: prepared.mutation, draft: result.draft })
  expect(adopted.writtenCount).toBe(row.kind === 'mixed' ? 2 : 1); expect(requests).toHaveLength(2)
  const saved = await db.storyArcs.get(gold.arcId)
  if (row.kind === 'append' || row.kind === 'sort') {
    expect(saved!.name).toBe('Protect the gate')
    expect(JSON.parse(saved!.stages)[0]).toEqual({ ...gold.stages[0], keyEvents: (row.output as { keyEvents: string[] }).keyEvents })
  } else if (!['main', 'sub', 'mixed'].includes(row.kind)) {
    expect(saved!.name).toBe('Protect the gate'); expect(JSON.parse(saved!.stages)[0].authorNote).toBe(gold.stages[0].authorNote)
    expect(JSON.parse(saved!.stages)[0].id).toBe(gold.stages[0].id)
  }
})

it('copies the start intent before asynchronous preparation and protects the compiled snapshots without rewriting author content', async () => {
  const language = await captureStoryArcInstructionLanguageV1('en'), args = originalInput(gold.captures[0])
  args.authorRequest = 'Original {raw} e\u0301 🌙 — plan a main plot.'; args.configOverride = structuredClone(config); args.mutationRequest = { operation: 'create', instructionLanguage: language }
  const pending = prepareStoryArcCopilot(args)
  language.locale = 'fr'; args.authorRequest = 'LATER AUTHOR REQUEST'; args.configOverride.model = 'LATER MODEL'
  const prepared = await pending
  expect(prepared.mutation.instructionLanguage?.locale).toBe('en'); expect(prepared.input.authorRequest).toContain('Original {raw} e\u0301 🌙')
  expect(prepared.modelIdentity.model).toBe(config.model); expect(Object.isFrozen(prepared.mutation.instructionLanguage)).toBe(true)
  expect(Object.isFrozen(prepared.input.instructionResources?.messages)).toBe(true)
})

it.each(['own', 'brief', 'context', 'input'] as const)('rejects actual changed %s instruction resources before spending a generation call', async kind => {
  const prepared = await prepareStoryArcCopilot({ ...originalInput(gold.captures[0]), authorRequest: 'Plan a main plot.', configOverride: config, locale: 'en' })
  const target = kind === 'own' ? STORY_ARC_GENERATION_CATALOGS.en : kind === 'brief' ? NARRATIVE_BRIEF_CATALOGS.en : kind === 'context' ? REGISTERED_CONTEXT_CATALOGS.en : MASTER_GENERATION_CATALOGS.en
  const key = kind === 'input' ? 'inputHeader' : Object.keys(target)[0], values = target as Record<string, string>, original = values[key]
  const budget = new AgentTeamBudgetTracker('balanced')
  values[key] += ' UPDATED'
  try {
    await expect(runStoryArcCreativeReliabilityV1({ prepared, budget, qualityMode: 'balanced' })).rejects.toThrow()
    expect(budget.snapshot().calls).toBe(0); expect(requests).toHaveLength(0)
  } finally { values[key] = original }
})

it('stops before reserving a repair when actual resources change after the first response, retaining that exact first answer', async () => {
  const prepared = await prepareStoryArcCopilot({ ...originalInput(gold.captures[0]), authorRequest: 'Plan a main plot.', configOverride: config, locale: 'en' })
  const original = STORY_ARC_GENERATION_CATALOGS.en.fullSystem, budget = new AgentTeamBudgetTracker('balanced')
  afterResponse = () => { STORY_ARC_GENERATION_CATALOGS.en.fullSystem += ' UPDATED' }
  try {
    const result = await runStoryArcCreativeReliabilityV1({ prepared, budget, qualityMode: 'balanced' })
    expect(result.artifact.originalText).toBe('{}'); expect(result.artifact.callEvidence).toHaveLength(1)
    expect(result.artifact.repair).toBeNull(); expect(requests).toHaveLength(1); expect(budget.snapshot().calls).toBe(1)
  } finally { STORY_ARC_GENERATION_CATALOGS.en.fullSystem = original }
})

it('releases an unsent reservation when the source preflight changes resources immediately before registered HTTP dispatch', async () => {
  const prepared = await prepareStoryArcCopilot({ ...originalInput(gold.captures[0]), authorRequest: 'Plan a main plot.', configOverride: config, locale: 'en' })
  const original = STORY_ARC_GENERATION_CATALOGS.en.fullSystem, budget = new AgentTeamBudgetTracker('balanced'); let checks = 0
  try {
    await expect(runStoryArcCreativeReliabilityV1({ prepared, budget, qualityMode: 'balanced', assertBeforeModelCall: async () => {
      if (++checks === 2) STORY_ARC_GENERATION_CATALOGS.en.fullSystem += ' UPDATED'
    } })).rejects.toThrow()
    expect(budget.snapshot().calls).toBe(0); expect(requests).toHaveLength(0)
  } finally { STORY_ARC_GENERATION_CATALOGS.en.fullSystem = original }
})

it('also guards direct native generation-node construction before calling its transport', async () => {
  const p = await prepareStoryArcCopilot({ ...originalInput(gold.captures[0]), authorRequest: 'Plan a main plot.', configOverride: config, locale: 'en' })
  const node = createStoryArcCopilotNode(p.input), prepared = prepareGenerationNode(node, p.input), original = STORY_ARC_GENERATION_CATALOGS.en.fullSystem
  STORY_ARC_GENERATION_CATALOGS.en.fullSystem += ' UPDATED'
  try { await expect(runGenerationNode(node, prepared)).rejects.toThrow(); expect(requests).toHaveLength(0) }
  finally { STORY_ARC_GENERATION_CATALOGS.en.fullSystem = original }
})

it('keeps language metadata a copied closed contract, preserves legacy omissions and rejects locale retargeting', async () => {
  const language = await captureStoryArcInstructionLanguageV1('en')
  expect(parseStoryArcInstructionLanguageV1(language)).not.toBe(language)
  expect(parseStoryArcMutationRequestV1({ operation: 'create' })).toEqual({ operation: 'create' })
  for (const value of [null, undefined, [], {}, { ...language, version: 2 }, { ...language, locale: 'en-US' }, { ...language, resourceVersion: 'bad' }, { ...language, other: true }]) {
    expect(() => parseStoryArcMutationRequestV1({ operation: 'create', instructionLanguage: value })).toThrow()
  }
  await expect(prepareStoryArcCopilot({ ...originalInput(gold.captures[0]), locale: 'fr', mutationRequest: { operation: 'create', instructionLanguage: language } })).rejects.toThrow()
  await expect(assertCurrentStoryArcInstructionLanguageV1({ ...language, resourceVersion: '0'.repeat(64) })).rejects.toThrow()
  expect(requests).toHaveLength(0)
})

it.each([
  ['zh-CN', '规划主线', '规划支线', '规划主线和支线'], ['en', 'Plan a main plot', 'Plan a subplot', 'Plan a main plot and a subplot'],
  ['fr', 'Planifier une intrigue principale', 'Planifier une intrigue secondaire', 'Planifier une intrigue principale et une intrigue secondaire'],
  ['de', 'Plane eine Haupthandlung', 'Plane eine Nebenhandlung', 'Plane eine Haupthandlung und eine Nebenhandlung'],
  ['it', 'Pianifica una trama principale', 'Pianifica una sottotrama', 'Pianifica una trama principale e una sottotrama'],
  ['es', 'Planifica una trama principal', 'Planifica una subtrama', 'Planifica una trama principal y una subtrama'],
] as const)('%s recognizes bounded native main/sub/mixed requests while leaving the omitted-locale legacy parser unchanged', (locale, main, sub, mixed) => {
  expect(resolveStoryArcRequestKindV1(main, locale)).toBe('main'); expect(resolveStoryArcRequestKindV1(sub, locale)).toBe('sub'); expect(resolveStoryArcRequestKindV1(mixed, locale)).toBe('mixed')
  expect(resolveStoryArcRequestKindV1('Plan a subplot')).toBe('main')
})

it.each(SUPPORTED_LOCALES)('%s recognizes the actual native official main, character-subplot and world-subplot defaults', locale => {
  const t = nodeDefaultsTranslator(locale)
  expect(resolveStoryArcRequestKindV1(t('requestMainArc'), locale)).toBe('main')
  expect(resolveStoryArcRequestKindV1(t('requestCharacterSubplot'), locale)).toBe('sub')
  expect(resolveStoryArcRequestKindV1(t('requestWorldSubplot'), locale)).toBe('sub')
})

it.each([
  ['zh-CN', '只规划主线，不要输出支线', '不要生成主线，只规划支线', '不要生成主线和支线'],
  ['en', 'Plan a main plot, not a subplot', 'Not a main plot but a subplot', 'Do not generate a main plot or a subplot'],
  ['fr', 'Planifier une intrigue principale, pas d’intrigue secondaire', 'Pas d’intrigue principale, mais une intrigue secondaire', 'Sans intrigue principale ou intrigue secondaire'],
  ['de', 'Eine Haupthandlung, keine neue Nebenhandlung', 'Keine Haupthandlung, nur eine Nebenhandlung', 'Keine Haupthandlung oder Nebenhandlung'],
  ['it', 'Una trama principale, senza sottotrame', 'Non creare una trama principale, ma una sottotrama', 'Non creare una trama principale o una sottotrama'],
  ['es', 'Una trama principal, sin subtramas', 'No generes una trama principal, solo una subtrama', 'No generar una trama principal o una subtrama'],
] as const)('%s does not turn a denied arc type into a generation requirement', (locale, main, sub, neither) => {
  expect(resolveStoryArcRequestKindV1(main, locale)).toBe('main'); expect(resolveStoryArcRequestKindV1(sub, locale)).toBe('sub')
  expect(() => resolveStoryArcRequestKindV1(neither, locale)).toThrow()
})

it('keeps machine field references out of user intent classification while retaining ordinary subplot wording', () => {
  expect(resolveStoryArcRequestKindV1('Respect storyCore.mainPlot and storyCore.subPlots.', 'en')).toBe('main')
  expect(resolveStoryArcRequestKindV1('Plan a main plot; leave subPlots unchanged.', 'en')).toBe('main')
  expect(resolveStoryArcRequestKindV1('Plan a subplot from mainPlot.', 'en')).toBe('sub')
  expect(resolveStoryArcRequestKindV1('Not only a main plot but also a subplot.', 'en')).toBe('mixed')
})

it.each(SUPPORTED_LOCALES)('%s extracts confirmed brief facts by admitted field identity rather than translated labels', async locale => {
  const conflict = 'The keeper must choose between the gate and the original oath.'
  await db.storyCores.add(stampNewRecord<StoryCore>(gold.scope, 'storyCores', { projectId: gold.scope.projectId,
    theme: 'Promises have a cost.', plotPattern: '', logline: 'The keeper defends the original crossing.', centralConflict: conflict,
    mainPlot: 'The original oath guides the keeper.', subPlots: 'The harbour watches the rising tide.',
    createdAt: 1, updatedAt: 1,
  }, { owner: 'work' }))
  const prepared = await prepareStoryArcCopilot({ ...originalInput(gold.captures[0]), authorRequest: 'Plan a main plot around the confirmed centralConflict and logline without replacing mainPlot or subPlots.', configOverride: config, locale })
  expect(prepared.contextGatewayExecution!.contextPacket.content).toContain(conflict)
  expect(prepared.input.narrativeBrief.obstacle).toBe(conflict)
  expect(prepared.input.narrativeBrief.mustHonor).toContain('The keeper defends the original crossing.')
  expect(prepared.kind).toBe('main'); expect(requests).toHaveLength(0)
})
