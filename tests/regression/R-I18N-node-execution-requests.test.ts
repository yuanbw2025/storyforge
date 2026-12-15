import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { AUTHORING_NODE_BY_ID, defaultConfigForTemplate } from '../../src/lib/node-authoring/catalog'
import { emptyAuthoringGraph, type AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import { runAuthoringGraph, parseAuthoringExecutionPlan } from '../../src/lib/node-authoring/executor'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { nodeExecutionTranslatorV1, NODE_EXECUTION_MESSAGES, captureNodeExecutionInstructionLanguageV1, parseNodeExecutionInstructionLanguageV1 } from '../../src/i18n/node-execution'
import { authoringTemplatePresentation } from '../../src/i18n/node-catalog'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import * as usageLog from '../../src/lib/ai/usage-log'
import master from '../fixtures/i18n/master-detail-authoring-legacy-v1.json'
import type { AIConfig, Character, ChatMessage, NodeFlow } from '../../src/lib/types'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { captureNodeSystemTextLanguageV1 } from '../../src/i18n/node-defaults'
import { translateProseGeneration } from '../../src/i18n/prose-generation'
import { buildRagLibrary } from '../../src/lib/retrieval/rag-library'

prepareLanguageSwitches(['de', 'fr'])

const config = master.config as AIConfig, oldAI = useAIConfigStore.getState(), previousUrl = location.href
const requests: ChatMessage[][] = [], usage: Promise<unknown>[] = []
let raw = 'First candidate', mutateBeforeResponse: (() => void) | undefined
const node = (templateId: string, id: string, config: Record<string, unknown> = {}): AuthoringNodeInstance => {
  const template = AUTHORING_NODE_BY_ID.get(templateId)!
  return { id, templateId, templateVersion: 1, title: 'Original ' + id, x: 0, y: 0, config: { ...defaultConfigForTemplate(template), ...config }, inputs: structuredClone(template.inputs), outputs: structuredClone(template.outputs) }
}
async function fixture(templateId = 'processor.free-generation', config: Record<string, unknown> = {}, material = 'Original material e\u0301 🌙'): Promise<NodeFlow> {
  const source = node('input.manual-text', 'source', { text: material }), target = node(templateId, 'target', { instruction: 'Preserve the original promise.', ...config })
  const graph = { ...emptyAuthoringGraph(), nodes: [source, target], edges: [{ id: 'source-target', sourceNodeId: source.id, sourcePortId: 'text', targetNodeId: target.id, targetPortId: 'context' }] }
  const id = await useNodeFlowStore.getState().createFlow(master.input.scope.projectId, null, { graph })
  return (await db.nodeFlows.get(id))!
}
const packet = () => requests.map(messages => messages.map(message => message.content).join('\n')).join('\n')
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('de')
  vi.spyOn(Date, 'now').mockReturnValue(master.clock)
  await db.delete(); await db.open()
  for (const [table, rows] of Object.entries(master.tables)) if (rows.length) await db.table(table).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config: structuredClone(config), presets: [], taskRoutes: {}, creativeQualityMode: 'economy', agentTeamBudgetProfile: 'balanced' })
  usePromptStore.setState({ templates: [], loaded: true }); useNodeFlowStore.setState({ projectId: null, workId: null, flows: [], runs: [], loading: false })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 131072)
  requests.length = 0; usage.length = 0; raw = 'First candidate'; mutateBeforeResponse = undefined
  const record = usageLog.recordUsage
  vi.spyOn(usageLog, 'recordUsage').mockImplementation(function (this: unknown, input) { const result = record.call(this, input); usage.push(result); return result })
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url) !== config.baseUrl.replace(/\/$/, '') + '/chat/completions' || init?.method !== 'POST') throw new Error('UNEXPECTED_EXTERNAL_REQUEST')
    requests.push(JSON.parse(String(init.body)).messages); mutateBeforeResponse?.()
    return Response.json({ choices: [{ message: { content: raw }, finish_reason: 'stop' }], usage: { prompt_tokens: 17, completion_tokens: 9, total_tokens: 26 } })
  }))
})
afterEach(async () => {
  await Promise.allSettled(usage); db.close(); setLang('zh-CN'); history.replaceState(null, '', previousUrl)
  resetModelCapacityForTestsV1(); useAIConfigStore.setState(oldAI, true); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it.each(SUPPORTED_LOCALES)('%s sends complete free-generation wrappers and two numbered candidates through the registered client, despite a later UI change', async locale => {
  const flow = await fixture('processor.free-generation', { candidateCount: 2 }), before = (await db.nodeFlows.get(flow.id!))!
  const result = await runAuthoringGraph({ flow, instructionLocale: locale, onUpdate: () => setLang('fr') })
  expect(result.run.status, JSON.stringify(result.candidates)).toBe('completed'); expect(requests).toHaveLength(2)
  const t = nodeExecutionTranslatorV1(locale)
  expect(requests[0][0].content).toBe(t('freeSystem'))
  expect(requests[0][1].content).toBe(t('freeUser', { instruction: 'Preserve the original promise.', content: t('inputSection', { port: 'context', semantic: 'text', content: 'Original material e\u0301 🌙' }) }) + t('candidateOrdinal', { index: 1, count: 2 }))
  expect(requests[1][1].content).toContain(t('candidateOrdinal', { index: 2, count: 2 }))
  expect(result.candidates.target.output).toBe('First candidate' + t('candidateSeparator') + 'First candidate')
  expect(parseAuthoringExecutionPlan(result.run.executionPlanJson)?.instructionLanguage?.locale).toBe(locale)
  expect((await db.nodeFlows.get(flow.id!))!).toEqual(before)
  if (locale !== 'zh-CN') expect(packet()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s uses the native registered catalogue in the experimental candidate-only request without granting adoption', async locale => {
  const flow = await fixture('entity.location'), presentation = authoringTemplatePresentation(locale, 'entity.location')
  const result = await runAuthoringGraph({ flow, instructionLocale: locale })
  expect(result.run.status, JSON.stringify(result.candidates)).toBe('completed'); expect(requests).toHaveLength(1)
  expect(requests[0][0].content).toBe(nodeExecutionTranslatorV1(locale)('genericSystem', { label: presentation.label }))
  expect(packet()).toContain(presentation.description); expect(await db.importantLocations.count()).toBe(0)
  expect(result.candidates.target.status).toBe('candidate')
  if (locale !== 'zh-CN') expect(packet()).not.toMatch(/\p{Script=Han}/u)
})

for (const family of ['world.origin', 'story.concept', 'character.profile', 'outline.volume'] as const) {
  it.each(SUPPORTED_LOCALES)(`%s propagates the captured language through the complete ${family} domain request and leaves Canon untouched`, async locale => {
    raw = family === 'world.origin' ? JSON.stringify({ field: 'worldOrigin', value: 'Tides reveal the first settlement.' })
      : family === 'story.concept' ? JSON.stringify({ field: 'concept', value: 'A promise binds the crossing.' })
      : family === 'character.profile' ? JSON.stringify({ name: 'Original Keeper', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral', shortDescription: 'A keeper who protects the crossing.' })
      : JSON.stringify([{ title: 'A new crossing', summary: 'The keeper chooses to honour the original promise.' }])
    const flow = await fixture(family), before = await Promise.all(['worldviews', 'storyCores', 'characters', 'outlineNodes'].map(table => db.table(table).toArray()))
    const result = await runAuthoringGraph({ flow, instructionLocale: locale, onUpdate: () => setLang('fr') })
    expect(result.run.status, JSON.stringify(result.candidates)).toBe('completed'); expect(requests).toHaveLength(1)
    expect(await Promise.all(['worldviews', 'storyCores', 'characters', 'outlineNodes'].map(table => db.table(table).toArray()))).toEqual(before)
    if (locale !== 'zh-CN') expect(packet()).not.toMatch(/\p{Script=Han}/u)
  })
}

it.each(SUPPORTED_LOCALES)('%s keeps the native whole-chapter review request on the original run language after the UI changes', async locale => {
  const outline = (await db.outlineNodes.get(master.snapshot.outlineNodeId))!
  const chapterId = await db.chapters.add(stampNewRecord(master.input.scope, 'chapters', {
    projectId: master.input.scope.projectId, outlineNodeId: outline.id!, title: outline.title,
    content: '<p>The keeper protects the original crossing.</p>', wordCount: 8, status: 'draft', order: 0, notes: '', createdAt: 1, updatedAt: 1,
  }, { owner: 'work' })) as number
  const target = node('chapter.quality-review', 'review', { chapterTitle: outline.title, newReport: true })
  const id = await useNodeFlowStore.getState().createFlow(master.input.scope.projectId, null, { graph: { ...emptyAuthoringGraph(), nodes: [target] } })
  const flow = (await db.nodeFlows.get(id))!, before = await db.chapters.get(chapterId)
  raw = JSON.stringify({ summary: 'The promise is preserved.', strengths: [], issues: [] })
  const result = await runAuthoringGraph({ flow, instructionLocale: locale, onUpdate: () => setLang('fr') })
  expect(result.run.status, JSON.stringify(result.candidates)).toBe('completed'); expect(requests).toHaveLength(1)
  expect(requests[0][0].content).toContain(translateProseGeneration(locale, 'sceneReview'))
  expect(await db.chapters.get(chapterId)).toEqual(before)
  if (locale !== 'zh-CN') expect(packet()).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s carries the frozen language into the bound character supplement request and keeps the original character', async locale => {
  const scope = master.input.scope
  const characterId = await db.characters.add(stampNewRecord<Character>(scope, 'characters', {
    projectId: scope.projectId, homeWorldGroupId: null, isCrossWorld: false, name: 'Keeper', roleWeight: 'npc', moralAxis: 'good', orderAxis: 'lawful',
    shortDescription: 'An original gate keeper', appearance: '', personality: '', background: '', motivation: 'Protect the crossing',
    abilities: '', relationships: '', arc: '', goals: '', narrativeStatus: 'active', createdAt: 1, updatedAt: 1,
  }, { owner: 'world' })) as number
  const entry = (await buildRagLibrary({ projectId: scope.projectId, scope, worldGroupId: null })).find(row => row.tableName === 'characters' && row.recordId === characterId)!
  const target = node('character.field.motivation', 'supplement')
  target.binding = { mode: 'draft', ref: { documentId: entry.documentId, fieldKey: entry.fieldKey, target: 'characters' } }
  const id = await useNodeFlowStore.getState().createFlow(scope.projectId, null, { graph: { ...emptyAuthoringGraph(), nodes: [target] } })
  const flow = (await db.nodeFlows.get(id))!, before = await db.characters.get(characterId)
  raw = JSON.stringify({ version: 1, patch: { motivation: 'Keep the original promise.' } })
  const result = await runAuthoringGraph({ flow, instructionLocale: locale, onUpdate: () => setLang('fr') })
  expect(result.run.status, JSON.stringify(result.candidates)).toBe('completed'); expect(requests).toHaveLength(1)
  expect(await db.characters.get(characterId)).toEqual(before)
  expect(result.candidates.supplement.domain?.kind).toBe('character-supplement')
  if (locale !== 'zh-CN') expect(packet()).not.toMatch(/\p{Script=Han}/u)
})

it('cold-resumes the exact original English wrapper language and retains omitted metadata in an old paused plan', async () => {
  for (const legacy of [false, true]) {
    const flow = await fixture(), controller = new AbortController()
    const paused = await runAuthoringGraph({ flow, instructionLocale: 'en', signal: controller.signal, onUpdate: update => {
      if (parseAuthoringExecutionPlan(update.run.executionPlanJson)?.completedNodeIds.includes('source')) controller.abort('paused')
    } })
    expect(paused.run.status).toBe('paused'); expect(requests).toHaveLength(0)
    if (legacy) {
      const plan = parseAuthoringExecutionPlan(paused.run.executionPlanJson)!
      delete plan.instructionLanguage
      await db.nodeRuns.update(paused.run.id!, { executionPlanJson: JSON.stringify(plan) })
    }
    db.close(); await db.open(); setLang('fr')
    const result = await runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'es' })
    expect(result.run.status, JSON.stringify(result.candidates)).toBe('completed'); expect(requests).toHaveLength(1)
    expect(requests[0][0].content).toBe(nodeExecutionTranslatorV1(legacy ? 'zh-CN' : 'en')('freeSystem'))
    expect(parseAuthoringExecutionPlan(result.run.executionPlanJson)?.instructionLanguage?.locale).toBe(legacy ? undefined : 'en')
    requests.length = 0
  }
})

it('rejects actual changed resource bytes before a cold resume updates the paused row or sends a request', async () => {
  const flow = await fixture(), controller = new AbortController()
  const paused = await runAuthoringGraph({ flow, instructionLocale: 'en', signal: controller.signal, onUpdate: update => {
    if (parseAuthoringExecutionPlan(update.run.executionPlanJson)?.completedNodeIds.includes('source')) controller.abort('paused')
  } })
  const before = await db.nodeRuns.get(paused.run.id!), original = NODE_EXECUTION_MESSAGES.en.freeSystem
  db.close(); await db.open(); NODE_EXECUTION_MESSAGES.en.freeSystem += ' UPDATED'
  try {
    await expect(runAuthoringGraph({ flow, resumeRunId: paused.run.id, instructionLocale: 'fr' })).rejects.toThrow()
    expect(await db.nodeRuns.get(paused.run.id!)).toEqual(before); expect(requests).toHaveLength(0)
  } finally { NODE_EXECUTION_MESSAGES.en.freeSystem = original }
})

it('checks resources again before the second candidate dispatch without silently retrying the first answer', async () => {
  const flow = await fixture('processor.free-generation', { candidateCount: 2 }), original = NODE_EXECUTION_MESSAGES.en.freeSystem
  mutateBeforeResponse = () => { NODE_EXECUTION_MESSAGES.en.freeSystem += ' UPDATED' }
  try {
    const result = await runAuthoringGraph({ flow, instructionLocale: 'en' })
    expect(result.run.status).toBe('failed'); expect(requests).toHaveLength(1)
  } finally { NODE_EXECUTION_MESSAGES.en.freeSystem = original }
})

it('preserves author system instructions, raw Unicode, machine IDs and explicit composition templates', async () => {
  const original = '原文 e\u0301 🌙 {literal}', custom = '作者自定 system — {untouched}'
  const flow = await fixture('processor.free-generation', { systemPrompt: custom, instruction: original }, original)
  const result = await runAuthoringGraph({ flow, instructionLocale: 'en' })
  expect(result.run.status).toBe('completed'); expect(requests[0][0].content).toBe(custom); expect(packet()).toContain(original)
  const combined = await fixture('processor.compose', { template: 'Author {{{context}}} e\u0301' }, original)
  const composed = await runAuthoringGraph({ flow: combined, instructionLocale: 'fr' })
  expect(composed.candidates.target.output).toBe('Author {' + original + '} e\u0301'); expect(requests).toHaveLength(1)
})

it('parses a copied closed record and rejects malformed, mixed, future and null language records', () => {
  const valid = captureNodeExecutionInstructionLanguageV1('en'), copied = parseNodeExecutionInstructionLanguageV1(valid)
  expect(copied).toEqual(valid); expect(copied).not.toBe(valid)
  for (const value of [null, [], {}, { ...valid, version: 2 }, { ...valid, locale: 'en-US' }, { ...valid, resourceVersion: 'bad' }, { ...valid, extra: true }]) expect(() => parseNodeExecutionInstructionLanguageV1(value)).toThrow()
  const plan = { version: 1, graphHash: 'original', orderedNodeIds: [], completedNodeIds: [], pendingNodeIds: [], instructionLanguage: valid, systemTextLanguage: captureNodeSystemTextLanguageV1('fr') }
  expect(parseAuthoringExecutionPlan(JSON.stringify(plan))).toBeNull()
})
