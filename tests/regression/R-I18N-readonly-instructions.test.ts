import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareAgentToolPresentationV1, agentToolPresentationV1, agentToolPresentationVersionV1 } from '../../src/i18n/agent-tool-presentation'
import { readAgentToolDescriptionV1 } from '../../src/i18n/agent-tool-descriptions.generated'
import { agentProtocolFailureTextV1 } from '../../src/i18n/agent-protocol-failure'
import { AGENT_READ_TOOLS, executeAgentTool } from '../../src/lib/agent/tool-registry'
import { runReadOnlyAgent, resolveReadOnlyAgentLocaleV1 } from '../../src/lib/agent/runner'
import { runReadOnlyAgentWithClient, runDurableReadOnlyAgentWithClientV1 } from '../../src/lib/agent/client-adapter'
import { registeredContextTranslator } from '../../src/i18n/registered-context'
import { buildAgentProtocolSystemPrompt } from '../../src/lib/agent/protocol'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { db } from '../../src/lib/db/schema'
import * as client from '../../src/lib/ai/client'
import * as gateway from '../../src/lib/registry/assemble-context'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import type { AIConfig, ChatMessage } from '../../src/lib/types'

const author = 'Author 原文 {keep} 😀', originalAI = useAIConfigStore.getState(), oldUrl = location.href
const snapshot = () => Promise.all(db.tables.filter(t => !t.name.startsWith('agentRun') && t.name !== 'aiUsageLog').map(async t => [t.name, await t.toArray()]))
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); await db.delete(); await db.open(); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(async () => {
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals()
  useAIConfigStore.setState(originalAI, true); db.close(); setLang('zh-CN'); history.replaceState(null, '', oldUrl)
})
function withoutDescriptions(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutDescriptions)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([k, v]) => k !== 'description' || typeof v !== 'string').map(([k, v]) => [k, withoutDescriptions(v)]))
  return value
}

it('loads every complete six-language tool description and nested parameter description while retaining all canonical schemas and grants', async () => {
  const before = JSON.stringify(AGENT_READ_TOOLS), versions = []
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareAgentToolPresentationV1(locale)
    for (const tool of AGENT_READ_TOOLS) {
      const native = agentToolPresentationV1(locale, tool.name)
      expect(native.name).toBe(tool.name); expect(withoutDescriptions(native.parameters)).toEqual(withoutDescriptions(tool.parameters))
      if (locale === 'zh-CN') expect(native).toEqual({ name: tool.name, description: tool.description, parameters: tool.parameters })
      else expect(JSON.stringify(native)).not.toMatch(/\p{Script=Han}/u)
    }
    expect(buildAgentProtocolSystemPrompt(AGENT_READ_TOOLS.map(t => t.name), registeredContextTranslator(locale), locale)).not.toContain('__I18N_SLOT_')
    versions.push(agentToolPresentationVersionV1(locale, AGENT_READ_TOOLS.map(t => t.name)))
    expect(() => readAgentToolDescriptionV1(locale, 'UNREGISTERED_TOOL_METADATA')).toThrow('I18N_AGENT_TOOL_METADATA_CHANGED')
  }
  expect(new Set(versions).size).toBe(6); expect(JSON.stringify(AGENT_READ_TOOLS)).toBe(before)
})

it('keeps one English shared loop and real read scope after a UI switch, including bounded protocol and unauthorized-tool feedback', async () => {
  const f = await seedCurrentWorkspace('Read only'); await db.works.update(f.work.id!, { title: author })
  const before = await snapshot(), calls: ChatMessage[][] = [], reads = vi.spyOn(gateway, 'assembleContext')
  const complete = vi.fn(async (messages: ChatMessage[]) => {
    calls.push(structuredClone(messages))
    if (calls.length === 1) { await changeLanguage('fr'); return { content: 'NOT_JSON' } }
    if (calls.length === 2) return { content: JSON.stringify({ type: 'tool', calls: [{ name: 'read_worldview', arguments: {} }] }) }
    if (calls.length === 3) return { content: JSON.stringify({ type: 'tool', calls: [{ name: 'read_work_status', arguments: {} }] }) }
    return { content: JSON.stringify({ type: 'final', answer: author }) }
  })
  const input = { locale: 'en' as const, goal: author, context: { projectId: f.scope.projectId, scope: f.scope }, allowedToolNames: ['read_work_status'], model: { complete } }
  const result = await runReadOnlyAgent(input)
  expect(result.status).toBe('completed'); expect(result.answer).toBe(author); expect(complete).toHaveBeenCalledTimes(4)
  expect(result.toolCalls).toBe(1); expect(result.events.filter(e => e.type === 'protocol-error')).toHaveLength(2)
  for (const index of [1, 2]) expect(calls[index][calls[index].length - 1].content).not.toMatch(/\p{Script=Han}/u)
  expect(calls[0][1].content).toContain(author); expect(calls[3][calls[3].length - 1].content).toContain(author)
  expect(reads).toHaveBeenCalledTimes(1); expect(reads.mock.calls[0][0].locale).toBe('en')
  expect(input.context).not.toHaveProperty('locale'); expect(await snapshot()).toEqual(before)
  expect(resolveReadOnlyAgentLocaleV1({ context: { projectId: 1, locale: 'de' } })).toBe('de')
  expect(() => resolveReadOnlyAgentLocaleV1({ locale: 'en', context: { projectId: 1, locale: 'fr' } })).toThrow('I18N_GATEWAY_LOCALE_MISMATCH')
})

it('renders typed tool failures and empty results natively and retains unknown external diagnostics verbatim', async () => {
  const f = await seedCurrentWorkspace('Empty readonly'), context = { projectId: f.scope.projectId, scope: f.scope, locale: 'en' as const }, before = await snapshot()
  const missing = await executeAgentTool('read_chapter', context, {}), unknown = await executeAgentTool('not-a-tool', context), empty = await executeAgentTool('read_history', context)
  expect(missing.ok).toBe(false); expect(unknown.ok).toBe(false)
  expect(missing.error! + unknown.error! + empty.content).not.toMatch(/\p{Script=Han}/u)
  const cause = new Error(author); expect(agentProtocolFailureTextV1('en', cause, cause.message)).toBe(author); expect(cause.message).toBe(author)
  const failed = await runReadOnlyAgent({ locale: 'en', goal: 'Failure boundary', context, allowedToolNames: [], model: { complete: async () => { throw cause } } })
  expect(failed.status).toBe('model_error'); expect(failed.transcript[failed.transcript.length - 1].content).toContain(author)
  expect(await snapshot()).toEqual(before)
})

it('sends an English native tool system and exact translated schema through one synthetic client path despite a later UI switch', async () => {
  const f = await seedCurrentWorkspace('Native readonly'), before = await snapshot(), config: AIConfig = { provider: 'openai', apiKey: 'SYNTHETIC_ONLY', model: 'native-i18n-fixture', baseUrl: 'https://example.invalid/v1', temperature: 0, maxTokens: 1024 }
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  const chat = vi.spyOn(client, 'chat').mockImplementation(async (_messages, _config, _meta, _signal, result) => {
    if (chat.mock.calls.length === 1) {
      await changeLanguage('fr'); result!.toolCallsPresent = true; result!.finishReason = 'tool_calls'
      result!.toolCalls = [{ id: 'call-1', type: 'function', function: { name: 'read_work_status', arguments: '{}' } }]
      return ''
    }
    return author
  })
  const result = await runReadOnlyAgentWithClient({ config, transport: 'native-tools-v1', goal: author, context: { projectId: f.scope.projectId, scope: f.scope }, allowedToolNames: ['read_work_status'] })
  expect(result.status).toBe('completed'); expect(result.answer).toBe(author); expect(chat).toHaveBeenCalledTimes(2)
  for (const call of chat.mock.calls) {
    expect(call[0][0].content).not.toMatch(/\p{Script=Han}/u)
    expect(call[5]!.tools).toEqual([{ type: 'function', function: agentToolPresentationV1('en', 'read_work_status') }])
  }
  expect(await snapshot()).toEqual(before)
})

it('binds a new foreign durable run to its instruction language and rejects a conflicting replay before another model dispatch', async () => {
  const f = await seedCurrentWorkspace('Durable readonly'), before = await snapshot()
  const config: AIConfig = { provider: 'openai', apiKey: 'SYNTHETIC_ONLY', model: 'native-i18n-fixture', baseUrl: 'https://example.invalid/v1', temperature: 0, maxTokens: 1024 }
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  const chat = vi.spyOn(client, 'chat').mockResolvedValue(author)
  const request = { locale: 'en' as const, goal: author, scope: f.scope, worldGroupId: null, context: { projectId: f.scope.projectId, scope: f.scope }, allowedToolNames: ['read_work_status'], config, transport: 'native-tools-v1' as const }
  const result = await runDurableReadOnlyAgentWithClientV1(request), saved = await readAgentRunV1(f.scope, result.runId)
  expect(result.execution.status).toBe('completed'); expect(chat).toHaveBeenCalledTimes(1)
  expect((await runDurableReadOnlyAgentWithClientV1({ ...request, runId: result.runId })).resumed).toBe(true)
  await expect(runDurableReadOnlyAgentWithClientV1({ ...request, runId: result.runId, locale: 'fr' })).rejects.toThrow()
  expect(chat).toHaveBeenCalledTimes(1); expect(await readAgentRunV1(f.scope, result.runId)).toEqual(saved); expect(await snapshot()).toEqual(before)
})
