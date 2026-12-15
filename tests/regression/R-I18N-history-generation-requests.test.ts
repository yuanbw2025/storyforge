import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import * as gateway from '../../src/lib/context-gateway/execution'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/history-generation-legacy-v1.json'
import { mainMessages, mainPromptEvidence } from '../fixtures/i18n/main-context'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { prepareHistoryGenerationLocale, historyGenerationTranslator, HistoryGenerationError } from '../../src/i18n/history-generation'
import { HISTORY_GENERATION_CATALOGS } from '../../src/i18n/history-generation-catalogs'
import { translateProseGeneration } from '../../src/i18n/prose-generation'
import { buildHistorySkillInputGuidanceV1 } from '../../src/lib/agent/history-input-guidance'
import { buildAgentSkillInputGuidanceV1, resolveAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import type { AgentContextInputStateEvidenceV1 } from '../../src/lib/agent/context-policy'
import { prepareHistoryTextCopilotV1, parseHistoryTextRequestV1 } from '../../src/lib/agent/history-text-copilot'
import { prepareHistoryEventsCopilotV1 } from '../../src/lib/agent/history-events-copilot'
import { prepareHistoryKeywordSuggestionsCopilotV1 } from '../../src/lib/agent/history-keyword-suggestions-copilot'
import { prepareHistoryKeywordContentCopilotV1 } from '../../src/lib/agent/history-keyword-content-copilot'
import { prepareHistoryKeywordRefineCopilotV1 } from '../../src/lib/agent/history-keyword-refine-copilot'
import { parseHistoryEventCreationRequestV1 } from '../../src/lib/history/event-creation-contract'
import { parseHistoryKeywordSuggestionRequestV1 } from '../../src/lib/history/keyword-suggestions'
import { parseHistoryKeywordContentRequestV1 } from '../../src/lib/history/keyword-content'
import { parseHistoryKeywordRefineRequestV1 } from '../../src/lib/history/keyword-refine'
import { freezePromptExecutionOptionsV1, parsePromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import type { PromptTemplate } from '../../src/lib/types/prompt'

prepareLanguageSwitches()

type Row = typeof gold.rows[number]
async function resetDB() {
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) await db.table(name).bulkAdd(structuredClone(rows))
}
function inputFor(row: Row, locale?: LangCode) {
  const captured = structuredClone(row.input)
  return { projectId: captured.projectId, scope: captured.scope, worldGroupId: captured.worldGroupId, authorRequest: captured.authorRequest,
    configOverride: { ...captured.configOverride, provider: 'openai' as const },
    ...(locale === undefined ? {} : { locale }),
    ...('promptExecution' in captured ? { promptExecution: parsePromptExecutionOptionsV1(captured.promptExecution) } : {}),
  }
}
function prepareRow(row: Row, base = inputFor(row)) {
  switch (row.kind) {
    case 'text': return prepareHistoryTextCopilotV1({ ...base, request: parseHistoryTextRequestV1(row.request) })
    case 'events': return prepareHistoryEventsCopilotV1({ ...base, request: parseHistoryEventCreationRequestV1(row.request) })
    case 'suggestions': return prepareHistoryKeywordSuggestionsCopilotV1({ ...base, request: parseHistoryKeywordSuggestionRequestV1(row.request) })
    case 'content': return prepareHistoryKeywordContentCopilotV1({ ...base, request: parseHistoryKeywordContentRequestV1(row.request) })
    case 'refine': return prepareHistoryKeywordRefineCopilotV1({ ...base, request: parseHistoryKeywordRefineRequestV1(row.request) })
    default: throw Error('UNKNOWN_CAPTURED_KIND')
  }
}
async function nativeInput(row: Row, locale: LangCode) {
  const base = inputFor(row, locale)
  if (base.promptExecution) base.promptExecution = await freezePromptExecutionOptionsV1({
    request: { version: 1, moduleKey: base.promptExecution.moduleKey },
    template: resolveBuiltinPrompt(base.promptExecution.template as PromptTemplate, locale),
  })
  return base
}
function allStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(allStrings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(allStrings)
  return []
}
/** Exact persisted source leaves and this author's full input are originals,
 * including parsed draft snapshot fields; never arbitrary Han fragments or a blanket subtree exemption. */
function ownedText(text: string, row: Row): string {
  const originals = [...new Set([...allStrings(gold.tables), ...allStrings(row.snapshot), row.input.authorRequest])].filter(value => /\p{Script=Han}/u.test(value)).sort((a,b) => b.length-a.length)
  for (const original of originals) {
    text = text.split(original).join('ORIGINAL_SOURCE')
    text = text.split(JSON.stringify(original).slice(1,-1)).join('ORIGINAL_SOURCE')
  }
  return text
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_REQUEST_TEST') }))
  await resetDB()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); db.close() })
it.each(gold.rows)('retains the entire legacy $kind/$moduleKey selected=$selected request, snapshot, controls and evidence', async row => {
  const result = await prepareRow(row)
  expect(result.prepared.messages).toEqual(mainMessages('history.' + row.kind, row.messages))
  expect(result.snapshot).toEqual(row.snapshot)
  expect(result.promptExecutionEvidence).toEqual(mainPromptEvidence('promptExecutionEvidence' in row ? row.promptExecutionEvidence : undefined))
  expect(result.label).toBe(row.label)
})
it.each(SUPPORTED_LOCALES)('%s builds every complete history mode with native owned text, exact originals and actual final hashes', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const gatewaySpy = vi.spyOn(gateway, 'executeContextGatewayV1')
  const before = await Promise.all(Object.keys(gold.tables).map(async name => [name, await db.table(name).toArray()]))
  for (const row of gold.rows) {
    const input = await nativeInput(row, locale), inputBefore = structuredClone(input), result = await prepareRow(row, input), messages = result.prepared.messages
    const combined = messages.map(message => message.content).join('\n'), legacy = row.messages.map(message => message.content).join('\n')
    for (const original of [...allStrings(gold.tables), ...allStrings(row.snapshot)].filter(value => /\p{Script=Han}/u.test(value) && legacy.includes(value))) expect(combined).toContain(original)
    const t = historyGenerationTranslator(locale)
    const paragraphKeys = row.kind === 'text' ? ['textIntro', 'textScope', 'textFantasy'] as const
      : row.kind === 'events' ? ['eventsFantasy', 'eventsDates', 'eventsNoExtra'] as const
        : row.kind === 'suggestions' ? ['suggestionsIntro', 'keywordFantasy', 'suggestionsNoExtra'] as const
          : row.kind === 'content' ? ['contentIntro', 'keywordFantasy', 'contentNoExtra'] as const
            : ['refineIntro', 'keywordFantasy', 'refineNoExtra'] as const
    for (const key of paragraphKeys) expect(messages[0].content).toContain(t(key))
    expect(input).toEqual(inputBefore)
    expect(result.snapshot).toEqual(row.snapshot)
    expect(messages.filter(message => message.role === 'system')).toHaveLength(1)
    expect(messages.map(message => message.content).join('\n')).toContain(row.input.authorRequest)
    expect(messages[messages.length - 1].content).toContain(translateProseGeneration(locale, 'sourceIntegrityConstraint'))
    expect(result.contextGatewayExecution.session.locale).toBe(locale)
    if (result.promptExecutionEvidence) expect(result.promptExecutionEvidence.renderedPromptHash).toBe(await hashCanonicalValue(messages))
    if (locale !== 'zh-CN') {
      for (const message of messages) expect(ownedText(message.content, row)).not.toMatch(/\p{Script=Han}/u)
      expect(result.label).not.toMatch(/\p{Script=Han}/u)
      expect(ownedText(gatewaySpy.mock.calls[gatewaySpy.mock.calls.length - 1][0].query!, row)).not.toMatch(/\p{Script=Han}/u)
    }
  }
  expect(await Promise.all(Object.keys(gold.tables).map(async name => [name, await db.table(name).toArray()]))).toEqual(before)
})
it.each(SUPPORTED_LOCALES)('%s freezes explicit language and selected template before preparation awaits; legacy calls ignore current UI language', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const row of gold.rows.filter(row => row.selected)) {
    const expected = await prepareRow(row, await nativeInput(row, locale)), input = await nativeInput(row, locale), pending = prepareRow(row, input)
    input.locale = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+1)%6]
    input.authorRequest = 'MUTATED_AUTHOR'; input.scope.workId += 999
    input.promptExecution!.template.systemPrompt = 'MUTATED_TEMPLATE'
    setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+2)%6])
    const result = await pending
    expect(result.prepared.messages).toEqual(expected.prepared.messages)
    expect(result.promptExecutionEvidence).toEqual(expected.promptExecutionEvidence)
    expect((await prepareRow(row)).prepared.messages).toEqual(mainMessages('history.' + row.kind, row.messages))
  }
})
it.each(SUPPORTED_LOCALES)('%s preserves all 18 canonical Skill policies, source IDs and handling checks including degraded input', async locale => {
  await prepareHistoryGenerationLocale(locale)
  for (const row of gold.policies) {
    const skill = resolveAgentSkillV1('world-origin', row.skillId), before = structuredClone(skill)
    const state: AgentContextInputStateEvidenceV1 = { version: 1, consideredSourceKeys: ['worldview','storyCore','creativeRules'], state: row.state as AgentContextInputStateEvidenceV1['state'], handling: row.handling as AgentContextInputStateEvidenceV1['handling'], availableSourceKeys: ['worldview'], missingSourceKeys: ['storyCore','creativeRules'], truncatedSourceKeys: ['worldview'], trimmedSourceKeys: ['worldview','storyCore'] }
    const result = buildHistorySkillInputGuidanceV1(skill, state, locale)
    expect(skill).toEqual(before)
    for (const key of ['worldview','storyCore','creativeRules']) expect(result).toContain(key)
    if (locale === 'zh-CN') expect(result).toBe(buildAgentSkillInputGuidanceV1(skill, state))
    else expect(result).not.toMatch(/\p{Script=Han}/u)
    if (locale !== 'zh-CN') expect(() => buildHistorySkillInputGuidanceV1({ ...skill, inputPolicy: { ...skill.inputPolicy, states: { ...skill.inputPolicy.states, [state.state]: { ...skill.inputPolicy.states[state.state], instruction: 'Changed policy 原文' } } } }, state, locale)).toThrow(HistoryGenerationError)
    expect(() => buildHistorySkillInputGuidanceV1(skill, { ...state, handling: 'block' as AgentContextInputStateEvidenceV1['handling'] }, locale)).toThrow()
  }
})
it('refuses unsupported explicit languages for all five preparers before any model request', async () => {
  for (const kind of ['text','events','suggestions','content','refine']) for (const locale of ['', 'pt', null, {}]) {
    const row = gold.rows.find(row => row.kind === kind)!
    await expect(prepareRow(row, inputFor(row, locale as LangCode))).rejects.toThrow()
  }
})
it('keeps every complete translated message and all interpolation slots in the captured source version', async () => {
  expect(Object.keys(HISTORY_GENERATION_CATALOGS['zh-CN'])).toHaveLength(92)
  for (const locale of SUPPORTED_LOCALES) {
    await prepareHistoryGenerationLocale(locale)
    expect(historyGenerationTranslator(locale)('textUser', { target: 'ORIGINAL', request: '{context} $& $$ 原文', context: 'FULL_ORIGINAL' })).toContain('{context} $& $$ 原文')
  }
})
it.each(SUPPORTED_LOCALES)('%s keeps author-owned frozen template text verbatim inside the native execution envelope', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const kind of ['text','events','suggestions','content','refine']) {
    const row = gold.rows.find(row => row.kind === kind && row.selected)!, input = inputFor(row, locale)
    const template = { ...input.promptExecution!.template, scope: 'user' as const, name: 'Author template 原文',
      systemPrompt: 'AUTHOR SYSTEM 原文 {{worldContext}}', userPromptTemplate: 'AUTHOR USER 原文 {{userHint}}', variables: ['worldContext','userHint'] }
    input.promptExecution = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: input.promptExecution!.moduleKey }, template: template as PromptTemplate })
    const before = structuredClone(input.promptExecution), result = await prepareRow(row, input), text = result.prepared.messages.map(message => message.content).join('\n')
    expect(text).toContain('AUTHOR SYSTEM 原文'); expect(text).toContain('AUTHOR USER 原文'); expect(text).toContain(row.input.authorRequest)
    expect(input.promptExecution).toEqual(before)
    expect(result.promptExecutionEvidence!.templateHash).toBe(before.templateHash)
    expect(result.promptExecutionEvidence!.renderedPromptHash).toBe(await hashCanonicalValue(result.prepared.messages))
  }
})
it.each(SUPPORTED_LOCALES)('%s can draft new events from an empty history without inventing official rows or extra model reads', async locale => {
  await db.histories.clear(); await db.historicalTimelineEvents.clear(); await db.historicalKeywords.clear()
  await prepareBuiltinPromptLocale(locale)
  const row = gold.rows.find(row => row.kind === 'events' && row.moduleKey === 'history.timeline' && row.selected)!, base = await nativeInput(row, locale)
  const request = parseHistoryEventCreationRequestV1({ mode: 'from-empty', draftIds: parseHistoryEventCreationRequestV1(row.request).draftIds })
  const result = await prepareHistoryEventsCopilotV1({ ...base, request })
  expect(result.prepared.messages[0].content).toContain(historyGenerationTranslator(locale)('eventsCreateIntro'))
  expect(result.contextGatewayExecution.metrics.additionalPlanningModelCalls).toBe(0)
  expect(result.contextGatewayExecution.metrics.additionalToolCalls).toBe(0)
  expect(result.promptExecutionEvidence!.renderedPromptHash).toBe(await hashCanonicalValue(result.prepared.messages))
  expect(await db.histories.count()).toBe(0); expect(await db.historicalTimelineEvents.count()).toBe(0)
})
it('does not admit an unregistered Skill policy into a foreign history request', async () => {
  for (const locale of SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN')) {
    await prepareHistoryGenerationLocale(locale)
    const skill = resolveAgentSkillV1('world-origin', 'world-origin.history-text'), policy = gold.policies[0]
    const state: AgentContextInputStateEvidenceV1 = { version: 1, state: 'empty', handling: policy.handling as AgentContextInputStateEvidenceV1['handling'], consideredSourceKeys: [], availableSourceKeys: [], missingSourceKeys: [], truncatedSourceKeys: [], trimmedSourceKeys: [] }
    expect(() => buildHistorySkillInputGuidanceV1({ ...skill, id: 'world-origin.unregistered-history' }, state, locale)).toThrow(HistoryGenerationError)
  }
})
