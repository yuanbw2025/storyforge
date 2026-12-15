import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import { installEvalWebLocksFixtureV1 } from '../helpers/eval-web-locks'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { WORLD_FIELD_GENERATION_CATALOGS } from '../../src/i18n/world-field-generation-catalogs'
import { formatWorldviewFieldGenerationRequestV2, prepareWorldviewFieldCopilot } from '../../src/lib/agent/worldview-field-copilot'
import { freezePromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { runGenerationNode } from '../../src/lib/generation/generation-node'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { runMasterWithWorldviewV2 } from '../../src/lib/agent/run/master-worldview-v2'
import { restoreWorldviewFieldMasterV2 } from '../../src/lib/agent/run/worldview-field-v2-durable'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import type { AIConfig, ChatMessage } from '../../src/lib/types'

const raw = {
  title: 'Author title 原文 {title}', hint: 'Author instruction 原文 {hint}',
  worldOrigin: 'Author origin 原文', worldStructure: 'Author structure 原文',
  rank: 'Author belief rank 原文', names: 'Author divine names 原文', rules: 'Author divine rules 原文',
  animals: 'Author animals 原文', herbs: 'Author herbs 原文', minerals: 'Author minerals 原文', others: 'Author products 原文',
  example: 'Author example 原文 {example}', templateName: 'Author template name 原文', templateDescription: 'Author template description 原文',
}
const config: AIConfig = { provider: 'custom', model: 'world-i18n-inert-fixture', baseUrl: 'https://world-i18n.invalid/v1', apiKey: '', temperature: 0, maxTokens: 6000 }
const oldPrompt = usePromptStore.getState(), oldConfig = useAIConfigStore.getState()
let restoreLocks: () => void
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/'); setLang('zh-CN')
  restoreLocks = installEvalWebLocksFixtureV1(); await db.delete(); await db.open(); resetModelCapacityForTestsV1()
  useAIConfigStore.setState({ config, taskRoutes: {}, presets: [] })
  const seed = SYSTEM_PROMPT_SEEDS.find(row => row.assetId === 'SF-CORE-worldview.dimension')!
  usePromptStore.setState({ templates: [{ ...structuredClone(seed), id: 671, createdAt: 1, updatedAt: 1,
    name: raw.templateName, description: raw.templateDescription, modelOverride: { temperature: 0.25 },
    examples: { good: [{ id: 'author-example', source: 'user-marked', text: raw.example, createdAt: 1 }] } }], loaded: true })
})
afterEach(() => {
  restoreLocks(); usePromptStore.setState(oldPrompt, true); useAIConfigStore.setState(oldConfig, true)
  db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function workspace() {
  const f = await seedCurrentWorkspace(raw.title, { genres: ['fantasy'] }), now = 1
  await db.worldviews.add(stampNewRecord(f.scope, 'worldviews', { projectId: f.scope.projectId,
    worldOrigin: raw.worldOrigin, worldStructure: raw.worldStructure,
    divineDesign: { hasDivinity: true, divineRank: raw.rank, divineNames: raw.names, divineRules: raw.rules },
    naturalResources: { rareCreatures: raw.animals, herbs: raw.herbs, minerals: raw.minerals, others: raw.others },
    createdAt: now, updatedAt: now }, { owner: 'world' }) as never)
  await stampCurrentFixtureResourceUidsV1(f.scope.projectId)
  return f
}
function owned(messages: readonly ChatMessage[]) {
  let text = messages.map(row => row.content).join('\n')
  for (const value of Object.values(raw)) text = text.split(value).join('')
  return text
}
async function authors() { return JSON.stringify([await db.worldviews.toArray(), await db.works.toArray()]) }
function candidate(field: 'worldOrigin' | 'divineDesign' | 'naturalResources') {
  return { field, value: field === 'divineDesign' ? { hasDivinity: true, divineRank: 'New rank', divineNames: 'New names', divineRules: 'New rules' }
    : field === 'naturalResources' ? { rareCreatures: 'New animals', herbs: 'New herbs', minerals: 'New minerals', others: 'New products' }
    : 'A new candidate setting.' }
}
const promptRequest = { version: 1, moduleKey: 'worldview.dimension', parameterValues: { tone: '抒情', detailLevel: '详尽' } } as const

it.each(SUPPORTED_LOCALES)('%s prepares and runs actual V1 frozen and non-PromptExecution paths with native registered context and no author writes', async locale => {
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    expect(init?.method).toBe('GET'); expect(String(url)).toBe('https://world-i18n.invalid/api/v1/models')
    return new Response(JSON.stringify({ models: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))
  await changeLanguage(locale); const f = await workspace(), before = await authors()
  for (const field of ['worldOrigin', 'divineDesign', 'naturalResources'] as const) for (const frozen of [false, true]) {
    const authorRequest = formatWorldviewFieldGenerationRequestV2({ field, mode: 'rewrite', hint: raw.hint, locale })
    const template = resolveBuiltinPrompt(usePromptStore.getState().getActive('worldview.dimension', 'zh-CN'), locale)
    const options = frozen ? await freezePromptExecutionOptionsV1({ request: promptRequest, template, instructionLocale: locale }) : undefined
    let sent: ChatMessage[] = []
    const prepared = await prepareWorldviewFieldCopilot({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null,
      authorRequest, instructionLocale: locale, configOverride: config, promptExecution: options }, {
      runAI: async messages => { sent = structuredClone(messages); return JSON.stringify(candidate(field)) },
    })
    expect(await changeLanguage(locale === 'fr' ? 'de' : 'fr')).toBe(true)
    const result = await runGenerationNode(prepared.node, prepared.prepared)
    expect(result.output).toMatchObject({ field })
    expect(sent.length).toBeGreaterThan(0); expect(sent.map(row => row.content).join('\n')).toContain(raw.hint)
    if (locale !== 'zh-CN') expect(owned(sent)).not.toMatch(/\p{Script=Han}/u)
    expect(await authors()).toBe(before)
  }
  for (const call of vi.mocked(fetch).mock.calls) expect(call[1]?.method).toBe('GET')
}, 15000)

async function planFor(f: Awaited<ReturnType<typeof workspace>>, locale: LangCode, field: 'worldOrigin' | 'divineDesign' | 'naturalResources', mode: 'rewrite' | 'expand') {
  const instruction = formatWorldviewFieldGenerationRequestV2({ field, mode, hint: raw.hint, locale })
  const conversation = await getOrCreateAgentConversation({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null,
    purpose: 'world-i18n-' + field + '-' + mode, title: 'Synthetic instruction test' })
  const plan = await createMasterAgentPlan({ projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, request: instruction, instructionLocale: locale,
    pinnedTask: { agentId: 'world-origin', skillId: 'world-origin.worldview-field.v2', instruction,
      targetField: field, authorLengthIntent: null, promptExecution: promptRequest } })
  return { scope: f.scope, conversationId: conversation.id!, worldGroupId: null, plan }
}
function mockTransport(changeTo?: LangCode) {
  const posts: Array<{ messages: ChatMessage[] }> = []
  vi.stubGlobal('fetch', vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method !== 'POST') {
      expect(String(url)).toBe('https://world-i18n.invalid/api/v1/models')
      return new Response(JSON.stringify({ models: [] }), { status: 200 })
    }
    const body = JSON.parse(String(init.body)) as { messages: ChatMessage[] }
    posts.push(body)
    if (changeTo) await changeLanguage(changeTo)
    const objects = body.messages.flatMap(message => message.content.split('\n').flatMap(line => {
      try { return [JSON.parse(line) as Record<string, unknown>] } catch { return [] }
    }))
    const contract = objects.find(row => Array.isArray(row.edits))
    const target = contract?.field ?? objects.find(row => typeof row.field === 'string' && 'value' in row)?.field
    expect(['worldOrigin','divineDesign','naturalResources']).toContain(target)
    const answer = contract ? { ...contract, edits: (contract.edits as Record<string, unknown>[]).map(edit => ({ ...edit, text: '\nA proposed addition.' })) }
      : candidate(target as Parameters<typeof candidate>[0])
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 3, completion_tokens: 5, total_tokens: 8 } }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }))
  return posts
}

it.each(SUPPORTED_LOCALES)('%s dispatches actual V2 rewrite/addition requests for all three value kinds and restores without re-POST after language switches', async locale => {
  await changeLanguage(locale); const f = await workspace(), before = await authors()
  const posts = mockTransport(locale === 'fr' ? 'de' : 'fr')
  for (const field of ['worldOrigin','divineDesign','naturalResources'] as const) for (const mode of ['rewrite','expand'] as const) {
    const input = await planFor(f, locale, field, mode), beforePosts = posts.length, run = await runMasterWithWorldviewV2(input)
    expect(posts).toHaveLength(beforePosts + 1)
    if (locale !== 'zh-CN') expect(owned(posts[beforePosts].messages)).not.toMatch(/\p{Script=Han}/u)
    expect(run.candidates).toHaveLength(1); expect(await authors()).toBe(before)
    const restored = await restoreWorldviewFieldMasterV2(f.scope, run.runId)
    const language = restored.root.task.worldviewFieldPromptV2.instructionLanguage
    if (locale === 'zh-CN') expect(language).toBeUndefined()
    else expect(language?.locale).toBe(locale)
    expect(restored.candidates[0].draft).toBe(run.candidates[0].draft)
    expect(posts).toHaveLength(beforePosts + 1)
  }
}, 20000)

it('retains historical frozen requests when instruction resources change and refuses a newly rendered request before any additional POST', async () => {
  await changeLanguage('fr'); const f = await workspace(), posts = mockTransport()
  const input = await planFor(f, 'fr', 'worldOrigin', 'rewrite'), run = await runMasterWithWorldviewV2(input)
  const before = await restoreWorldviewFieldMasterV2(f.scope, run.runId), original = WORLD_FIELD_GENERATION_CATALOGS.fr.hard_system
  try {
    WORLD_FIELD_GENERATION_CATALOGS.fr.hard_system += '\nSynthetic resource revision.'
    expect((await restoreWorldviewFieldMasterV2(f.scope, run.runId)).root).toEqual(before.root)
    const another = await planFor(f, 'fr', 'naturalResources', 'rewrite')
    another.plan.tasks[0].worldviewFieldPromptV2!.instructionLanguage!.resourceVersion = before.root.task.worldviewFieldPromptV2.instructionLanguage!.resourceVersion
    await expect(runMasterWithWorldviewV2(another)).rejects.toThrow('I18N_WORLD_FIELD_INSTRUCTION_VERSION_CHANGED')
    expect(posts).toHaveLength(1)
  } finally { WORLD_FIELD_GENERATION_CATALOGS.fr.hard_system = original }
}, 15000)
