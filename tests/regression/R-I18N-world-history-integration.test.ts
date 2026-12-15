import { stampNewRecord } from '../../src/lib/workspace/scope'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import { useHistoryStore } from '../../src/stores/project-singletons'
import { useHistoricalStore } from '../../src/stores/historical'
import { usePromptStore } from '../../src/stores/prompt'
import { createHistoryKeywordDraftV1, saveHistoryKeywordDraftsV1 } from '../../src/lib/history/keyword-drafts'
import { allocateHistoryEventDraftIdsV1 } from '../../src/lib/history/event-creation-contract'
import { allocateHistoryKeywordSuggestionIdsV1 } from '../../src/lib/history/keyword-suggestions'
import { prepareHistoryTextCopilotV1 } from '../../src/lib/agent/history-text-copilot'
import { prepareHistoryEventsCopilotV1 } from '../../src/lib/agent/history-events-copilot'
import { prepareHistoryKeywordSuggestionsCopilotV1 } from '../../src/lib/agent/history-keyword-suggestions-copilot'
import { prepareHistoryKeywordContentCopilotV1 } from '../../src/lib/agent/history-keyword-content-copilot'
import { prepareHistoryKeywordRefineCopilotV1 } from '../../src/lib/agent/history-keyword-refine-copilot'
import { freezePromptExecutionOptionsV1, type GovernedPromptModuleKeyV1 } from '../../src/lib/agent/prompt-execution'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale } from '../../src/i18n/builtin-prompts'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { changeLanguage, setLang } from '../../src/i18n'

const configOverride = { provider: 'openai' as const, apiKey: 'fixture-key', baseUrl: 'https://example.invalid/v1', model: 'gpt-4o', temperature: 0.35, maxTokens: 8000 }
const authorRequest = 'Author original requirement 原文 {instruction} $& $$ é 😀\r\nFull original input.'
async function fixture() {
  const created = await seedCurrentWorkspace('Original author World 原文', { purpose: 'world-engine' }), scope = { projectId: created.scope.projectId, worldId: created.scope.worldId }
  await db.works.delete(created.scope.workId); await db.projects.update(scope.projectId, { activeWorkId: null })
  await db.worlds.update(scope.worldId, { name: 'Original world name 原文' })
  await useHistoryStore.getState().saveForHistoryAuthorV1({ origin: { version: 1, kind: 'world', scope }, selection: { kind: 'partition', worldGroupId: null }, patch: { overview: 'Original author history 原文', eraSystem: 'Original author calendar 原文' } })
  await db.worldviews.add(stampNewRecord(scope, 'worldviews', { projectId: scope.projectId, worldOrigin: 'Original author world origin 原文', createdAt: 1, updatedAt: 1 }, { owner: 'world' }))
  const eventId = await useHistoricalStore.getState().addEvent({ projectId: scope.projectId, title: 'Original author event 原文', era: 'custom', year: null, date: 'Original relative date 原文', description: 'Original event cause 原文', impact: 'Original impact 原文', isHistorical: false }, scope)
  const keywordId = await useHistoricalStore.getState().addKeyword({ projectId: scope.projectId, keyword: 'Original keyword 原文', category: 'economy', era: 'custom', description: 'Original keyword text 原文', location: 'Original location 原文' }, scope)
  const draft = { ...createHistoryKeywordDraftV1('Original author draft 原文'), description: 'Original draft text 原文', conceptNote: 'Original author intention 原文' }
  await saveHistoryKeywordDraftsV1({ scope, worldGroupId: null, expectedRevision: null, value: { version: 1, drafts: [draft] } })
  await stampCurrentFixtureResourceUidsV1(scope.projectId)
  const foreign = await seedCurrentWorkspace('FOREIGN_WORK_SECRET')
  await db.worldviews.add(stampNewRecord({ projectId: foreign.scope.projectId, worldId: foreign.scope.worldId }, 'worldviews', { projectId: foreign.scope.projectId, worldOrigin: 'FOREIGN_WORLD_SECRET', createdAt: 1, updatedAt: 1 }, { owner: 'world' }))
  return { scope, eventId, keywordId, draft, foreign: foreign.scope }
}
async function snapshot() {
  return { projects: await db.projects.toArray(), worlds: await db.worlds.toArray(), works: await db.works.toArray(), histories: await db.histories.toArray(), events: await db.historicalTimelineEvents.toArray(), keywords: await db.historicalKeywords.toArray(), worldviews: await db.worldviews.toArray(), conversations: await db.agentConversations.toArray(), drafts: await db.agentEvents.toArray() }
}
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}
function withoutOriginals(text: string, original: unknown): string {
  for (const value of [...new Set([...strings(original), authorRequest])].filter(value => /\p{Script=Han}/u.test(value)).sort((a,b)=>b.length-a.length)) {
    text = text.split(value).join('ORIGINAL_SOURCE'); text = text.split(JSON.stringify(value).slice(1,-1)).join('ORIGINAL_SOURCE')
  }
  return text
}
beforeEach(async () => {
  vi.stubEnv('DEV', true);window.history.replaceState(null,'','/');setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_WORLD_HISTORY_TEST') }))
  await db.delete();await db.open();usePromptStore.setState({ templates: [], loaded: false })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled();setLang('zh-CN');vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();usePromptStore.setState({ templates: [], loaded: false });db.close() })
it.each(SUPPORTED_LOCALES)('%s prepares all eight history modules from an actual World owner without borrowing a Work or changing originals', async locale => {
  const f = await fixture(), before = await snapshot()
  await prepareBuiltinPromptLocale(locale)
  const workRead = vi.spyOn(db.works,'get').mockImplementation(() => { throw Error('WORLD_MUST_NOT_BORROW_WORK') })
  const base = { projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, locale, authorRequest, configOverride }
  const options = async (moduleKey: GovernedPromptModuleKeyV1) => freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey }, template: usePromptStore.getState().getActive(moduleKey, locale), instructionLocale: locale })
  const results = [
    await prepareHistoryTextCopilotV1({ ...base, promptExecution: await options('history.overview'), request: { field: 'overview', mode: 'expand' } }),
    await prepareHistoryTextCopilotV1({ ...base, promptExecution: await options('history.calendar'), request: { field: 'eraSystem', mode: 'rewrite' } }),
    await prepareHistoryTextCopilotV1({ ...base, promptExecution: await options('history.overview-calendar'), request: { field: 'joint', mode: 'polish' } }),
    await prepareHistoryEventsCopilotV1({ ...base, promptExecution: await options('history.timeline'), request: { mode: 'supplement', draftIds: allocateHistoryEventDraftIdsV1(1) } }),
    await prepareHistoryEventsCopilotV1({ ...base, promptExecution: await options('history.event-refine'), request: { mode: 'refine', targetId: f.eventId, fields: ['description'], draftIds: allocateHistoryEventDraftIdsV1(1) } }),
    await prepareHistoryKeywordSuggestionsCopilotV1({ ...base, promptExecution: await options('history.keyword-suggestions'), request: { draftIds: allocateHistoryKeywordSuggestionIdsV1(1) } }),
    await prepareHistoryKeywordContentCopilotV1({ ...base, promptExecution: await options('history.keyword-content'), request: { mode: 'fill-empty', targets: [{ draftId: f.draft.draftId, fields: ['location'] }] } }),
    await prepareHistoryKeywordRefineCopilotV1({ ...base, promptExecution: await options('history.keyword-refine'), request: { keywordId: f.keywordId, fields: ['description'], mode: 'expand' } }),
  ]
  for (const result of results) {
    const text = result.prepared.messages.map(message=>message.content).join('\n')
    const eventScope = ['world-origin.history-events','world-origin.history-event-refine'].includes(result.node.kind)
    expect(result.snapshot.scope).toStrictEqual({ ...f.scope, ...(eventScope ? { worldGroupId: null } : {}) });expect(Object.prototype.hasOwnProperty.call(result.snapshot.scope,'workId')).toBe(false)
    expect(result.contextGatewayExecution.session.scope).toStrictEqual({ ...f.scope, workId: undefined, worldGroupId: null })
    expect(result.contextGatewayExecution.session.locale).toBe(locale)
    expect(text).toContain(authorRequest);expect(text).toContain('Original author history 原文')
    expect(text).not.toContain('FOREIGN_WORLD_SECRET');expect(text).not.toContain('FOREIGN_WORK_SECRET')
    expect(result.promptExecutionEvidence!.renderedPromptHash).toBe(await hashCanonicalValue(result.prepared.messages))
    expect(result.prepared.messages.filter(message=>message.role==='system')).toHaveLength(1)
    if (locale !== 'zh-CN') expect(withoutOriginals(text,{ before, draft: f.draft, snapshot: result.snapshot })).not.toMatch(/\p{Script=Han}/u)
  }
  expect(workRead).not.toHaveBeenCalled();expect(await snapshot()).toEqual(before)
})
it.each(SUPPORTED_LOCALES)('%s retains World-only registered source admission and native refusals for mixed or forbidden Work reads', async locale => {
  const f = await fixture();await prepareRegisteredContextLocale(locale)
  const workRead = vi.spyOn(db.works,'get').mockImplementation(() => { throw Error('WORLD_MUST_NOT_BORROW_WORK') })
  const base = { projectId: f.scope.projectId, worldHistoryScope: f.scope, locale, sourceKeys: ['worldview'], worldGroupId: null }
  const result = await assembleContext(base)
  expect(result.text).toContain('Original author world origin 原文');expect(result.text).not.toContain('FOREIGN_WORLD_SECRET')
  if (locale !== 'zh-CN') expect(withoutOriginals(result.text,await snapshot())).not.toMatch(/\p{Script=Han}/u)
  await expect(assembleContext({ ...base, scope: f.foreign })).rejects.toThrow(registeredContextTranslator(locale)('worldHistoryMixedScope'))
  await expect(assembleContext({ ...base, sourceKeys: ['storyCore'] })).rejects.toThrow(registeredContextTranslator(locale)('worldHistorySourcesOnly'))
  await expect(assembleContext({ ...base, sourceKeys: [] })).rejects.toThrow(registeredContextTranslator(locale)('worldHistorySourcesOnly'))
  expect(workRead).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s snapshots World identity, selected sources and language before any resource preparation await', async locale => {
  const f = await fixture();await prepareRegisteredContextLocale(locale)
  // Load the switch target first, so the actual switch below stays synchronous
  // while the original request is still pending.
  const target = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+2)%6]
  expect(await changeLanguage(target)).toBe(true)
  expect(await changeLanguage(locale)).toBe(true)
  const input = { projectId: f.scope.projectId, worldHistoryScope: { ...f.scope }, locale, sourceKeys: ['worldview'], worldGroupId: null }, expected = await assembleContext(structuredClone(input)), pending = assembleContext(input)
  input.worldHistoryScope.worldId=f.foreign.worldId;input.sourceKeys[0]='storyCore';input.locale=SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+1)%6]
  setLang(target)
  const result = await pending
  expect(result).toEqual(expected)
  expect(result.text).not.toContain('FOREIGN_WORLD_SECRET');expect(result.text).not.toContain('FOREIGN_WORK_SECRET')
})
