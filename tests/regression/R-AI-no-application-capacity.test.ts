import {buildRollingContext} from '../../src/lib/import/unified-merge'
import {expect, it} from 'vitest'
import {productProductionTaskUsageBudgetViolationsV1} from '../../src/lib/product-production/contracts'
import {parseLegacyModelJsonV1} from '../../src/lib/ai/legacy-model-json'
import {assertTtrpgOpenRuntimeInputAllowanceV1} from '../../src/lib/ttrpg/open-runtime-wire-budget'
import {buildImportAIConfigOverride, buildImportParsePrompt} from '../../src/lib/ai/adapters/import-adapter'
import {parseChatRoleProfileCandidateV1, composeChatRoleVoiceRulesV1} from '../../src/lib/character-interaction/role-profile'

it('keeps token measurements above the old task forecast, while calls, money and malformed usage still fail', () => {
  const reservation = {modelCalls: 1, inputTokens: 1, outputTokens: 1, mediaCalls: 0, durationMs: 10, storageBytes: 0, maximumCostUsd: 0.1}
  const usage = {...reservation, inputTokens: 2_000_000, outputTokens: 200_000, costUsd: 0.05}
  expect(productProductionTaskUsageBudgetViolationsV1(usage, reservation)).toEqual([])
  expect(productProductionTaskUsageBudgetViolationsV1({...usage, modelCalls: 2}, reservation)).toContain('modelCalls=2/1')
  expect(productProductionTaskUsageBudgetViolationsV1({...usage, costUsd: 0.2}, reservation)).toContain('costUsd=0.2/0.1')
  expect(productProductionTaskUsageBudgetViolationsV1({...usage, inputTokens: -1}, reservation)).toEqual(['usage-invalid'])
})
it('does not refuse a complete runtime input because a legacy token forecast is exhausted', () => {
  expect(() => assertTtrpgOpenRuntimeInputAllowanceV1(-100, 10_000)).not.toThrow()
  expect(() => assertTtrpgOpenRuntimeInputAllowanceV1(Number.NaN, 10_000)).toThrow()
})
it('keeps long character interpretations and all voice passages without weakening category or reference shape', () => {
  const text = '完整角色说明'.repeat(2000)
  const candidate = {traits: [{kind: 'voice', text, evidence: [{fragmentKey: 'source.personality', quote: text}]}]}
  expect(parseChatRoleProfileCandidateV1(candidate).traits[0].text).toBe(text)
  expect(composeChatRoleVoiceRulesV1(text, text, text)).toContain(text + '\n' + text)
  expect(() => parseChatRoleProfileCandidateV1({traits: [{...candidate.traits[0], kind: 'invented'}]})).toThrow()
})
it('does not shorten the legacy import source or install a replacement output ceiling', () => {
  const source = '原文完整'.repeat(20_000) + 'SOURCE_END'
  expect(buildImportParsePrompt('all', source).some(message => message.content.includes(source))).toBe(true)
  expect(buildImportAIConfigOverride('all')).toEqual({maxTokens: 0})
})

it('parses complete large model JSON instead of rejecting the old two-million-character threshold', () => {
  const body = {text: '原'.repeat(2_000_001), end: 'retained'}
  expect(parseLegacyModelJsonV1(JSON.stringify(body), 'test')).toEqual(body)
})

it('delivers earlier import identities and complete continuity text beyond the old rolling context caps', () => {
  const description = '完整描述'.repeat(300)
  const input: Parameters<typeof buildRollingContext>[0] = {characters: Array.from({length: 45}, (_, index) => ({name: `人物${index}`, shortDescription: description})),
    worldview: {races: description}, history: {overview: description},
    codexCandidates: Array.from({length: 35}, (_, index) => ({categoryRef: 'builtin:concept', name: `词条${index}`, summary: '', description: '', fields: {}, tags: [], confidence: 1, evidence: []}))}
  const context = buildRollingContext(input)
  expect(context).toContain('人物0')
  expect(context).toContain('词条0')
  expect(context).toContain(description)
})
