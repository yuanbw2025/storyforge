import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import legacy from '../fixtures/i18n/inspiration-preparation-runtime-legacy-v1.json'
import fusionGold from '../fixtures/i18n/inspiration-fusion-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareRegisteredContextLocale } from '../../src/i18n/registered-context'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { prepareMasterGenerationLocale, masterGenerationTranslator } from '../../src/i18n/master-generation'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { masterCandidateLabelV1 } from '../../src/i18n/master-candidate-label'
import { db } from '../../src/lib/db/schema'
import { prepareInspirationCopilot, parseInspirationCandidateDraft, inspirationReverseRootFieldsV1 } from '../../src/lib/agent/inspiration-copilot'
import { inspirationPreparationModeFromRequest, inspirationReverseModeFromRequest, inspirationDirectionIndexFromRequest, isInspirationPreparationMode } from '../../src/lib/inspiration/preparation'
import { buildInspirationFusionInput } from '../../src/lib/inspiration/workspace'
import { freezePromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { buildCoreSkillInputGuidanceV1 } from '../../src/lib/agent/core-input-guidance'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import type { AIConfig, PromptTemplate } from '../../src/lib/types'
import type { AgentContextInputStateEvidenceV1 } from '../../src/lib/agent/context-policy'
import { INSPIRATION_I18N_MODES, inspirationFixtureResultV1, restoreInspirationI18NFixtureV1, inspirationTablesSnapshotV1 } from '../helpers/inspiration-i18n-fixture'

prepareLanguageSwitches(['es', 'de', 'fr'])

beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(1900000000000)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('INSPIRATION_PREPARE_NETWORK_FORBIDDEN') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); usePromptStore.setState({ templates: [], loaded: false }); vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })

it('retains five independently captured Chinese preparation requests and five fusion contexts with their exact evidence and budgets', async () => {
  for (const row of legacy.cases) {
    await db.delete(); await db.open()
    for (const [name, records] of Object.entries(row.tables)) if (records) await db.table(name).bulkAdd(structuredClone(records))
    usePromptStore.setState({ templates: structuredClone(legacy.templates) as PromptTemplate[], loaded: true })
    useAIConfigStore.setState({ config: structuredClone(legacy.config) as AIConfig })
    setLang('es')
    const before = await inspirationTablesSnapshotV1(), prepared = await prepareInspirationCopilot(row.input as Parameters<typeof prepareInspirationCopilot>[0])
    expect(prepared.prepared.messages).toEqual(row.messages); expect(prepared.snapshot).toEqual(row.snapshot)
    expect(prepared.promptExecutionEvidence).toEqual(row.promptExecutionEvidence)
    expect(await inspirationTablesSnapshotV1()).toEqual(before)
  }
  for (const row of fusionGold.cases) expect(buildInspirationFusionInput({ ...row.input,
    fragments: row.input.fragments as Parameters<typeof buildInspirationFusionInput>[0]['fragments'],
    selectedIds: new Set(row.input.selectedIds), previousVersion: row.input.previousVersion as Parameters<typeof buildInspirationFusionInput>[0]['previousVersion'],
    comparisonVersion: row.input.comparisonVersion as Parameters<typeof buildInspirationFusionInput>[0]['comparisonVersion'],
  })).toBe(row.output)
})

it.each(SUPPORTED_LOCALES)('%s prepares all seven modes in one captured language with only selected material and immutable original history', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const [index, mode] of INSPIRATION_I18N_MODES.entries()) {
    const fixture = await restoreInspirationI18NFixtureV1(mode, true), before = await inspirationTablesSnapshotV1()
    const preparation = isInspirationPreparationMode(mode)
    const request = `${preparation ? 'inspirationPreparationMode' : 'inspirationMode'}=${mode}\n${['deepen', 'position-defined'].includes(mode) ? 'inspirationDirectionIndex=2\n' : ''}Author request 原文 {request} 😀`
    const template = usePromptStore.getState().templates.find(template => template.moduleKey === (preparation ? `inspiration.prepare.${mode}` : mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'))!
    const promptExecution = index % 2 ? undefined : await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: template.moduleKey as 'inspiration.reverse' }, template: resolveBuiltinPrompt(template, locale), instructionLocale: locale })
    const frozen = JSON.stringify(promptExecution)
    const pending = prepareInspirationCopilot({ projectId: fixture.row.input.projectId, scope: fixture.row.input.scope,
      selectedFragmentIds: ['selected', 'selected'], authorRequest: request,
      skillId: preparation ? 'inspiration.prepare' : 'inspiration.reverse', locale, promptExecution })
    usePromptStore.setState({ templates: usePromptStore.getState().templates.map(template => ({ ...template, systemPrompt: 'LATE_TEMPLATE_MUST_NOT_APPEAR' })) })
    setLang(locale === 'fr' ? 'de' : 'fr')
    const prepared = await pending, text = prepared.prepared.messages.map(message => message.content).join('\n')
    expect(prepared.mode).toBe(mode); expect(prepared.selectedFragmentIds).toEqual(['selected'])
    expect(text).toContain('Original inspiration 原文 {fragment}'); expect(text).toContain('Historical model 原文 {history}')
    expect(text).not.toContain('DO_NOT_READ_HIDDEN_FRAGMENT'); expect(text).not.toContain('LATE_TEMPLATE_MUST_NOT_APPEAR')
    if (mode === 'deepen' || mode === 'position-defined') { expect(text).toContain('Selected content 原文'); expect(text).not.toContain('MUST_NOT_MERGE_DIRECTION_A') }
    let owned = text
    for (const raw of [...fixture.rawAuthorLeaves, ...fixture.historicalLeaves].filter(Boolean).sort((a, b) => b.length - a.length)) owned = owned.split(raw).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    expect(prepared.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(prepared.prepared.messages))
    expect(JSON.stringify(promptExecution)).toBe(frozen); expect(await inspirationTablesSnapshotV1()).toEqual(before)
    const skillId = preparation ? 'inspiration.prepare' : 'inspiration.reverse'
    const payload = { skillId: skillId as 'inspiration.prepare' | 'inspiration.reverse', label: '旧系统标签' }, saved = JSON.stringify(payload)
    expect(masterCandidateLabelV1(locale, payload)).toBe(displayMasterUI(locale, preparation ? 'inspirationPreparationCandidate' : 'inspirationReverseCandidate'))
    expect(JSON.stringify(payload)).toBe(saved)
  }
})

it.each(SUPPORTED_LOCALES)('%s keeps the real policy and all root-key contracts deterministic without accepting the old contradictory extra key', async locale => {
  await prepareMasterGenerationLocale(locale); await prepareRegisteredContextLocale(locale)
  for (const skillId of ['inspiration.reverse', 'inspiration.prepare'] as const) for (const state of ['empty', 'partial', 'complete'] as const) {
    const skill = getAgentSkillV1(skillId), evidence: AgentContextInputStateEvidenceV1 = { version: 1, state, handling: skill.inputPolicy.states[state].handling,
      consideredSourceKeys: ['inspirationWorkspace'], availableSourceKeys: ['inspirationWorkspace'], missingSourceKeys: [], truncatedSourceKeys: [], trimmedSourceKeys: [] }
    const before = JSON.stringify({ skill, evidence }), text = buildCoreSkillInputGuidanceV1(skill, evidence, locale)
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify({ skill, evidence })).toBe(before)
    if (locale !== 'zh-CN') expect(() => buildCoreSkillInputGuidanceV1({ ...skill, inputPolicy: { ...skill.inputPolicy,
      states: { ...skill.inputPolicy.states, [state]: { ...skill.inputPolicy.states[state], instruction: 'ALTERED_POLICY' } } } }, evidence, locale)).toThrow()
  }
  expect(fusionGold.multiworldContract.extraKeyRejected).toBe(true)
  for (const mode of ['single', 'multiworld'] as const) {
    const result = inspirationFixtureResultV1(mode), keys = inspirationReverseRootFieldsV1(mode)
    expect(Object.keys(parseInspirationCandidateDraft(JSON.stringify(result), mode)).sort()).toEqual([...keys].sort())
    const hard = masterGenerationTranslator(locale)('inspirationReverseHard', { fields: keys.join(', ') })
    expect(hard).not.toContain('primaryWorldIndex')
    for (const key of keys) expect(hard).toContain(key)
    expect(() => parseInspirationCandidateDraft(JSON.stringify({ ...result, primaryWorldIndex: 0 }), mode)).toThrow()
  }
})

it('recognizes only bounded old/native mode markers and the last explicit direction choice', () => {
  for (const mode of ['organize', 'compare', 'deepen', 'position-open', 'position-defined'] as const) {
    expect(inspirationPreparationModeFromRequest(`灵感准备任务=${mode}`)).toBe(mode)
    expect(inspirationPreparationModeFromRequest(`inspirationPreparationMode=${mode}`)).toBe(mode)
  }
  for (const mode of ['single', 'multiworld'] as const) {
    expect(inspirationReverseModeFromRequest(`灵感反推模式=${mode}。`)).toBe(mode)
    expect(inspirationReverseModeFromRequest(`inspirationMode=${mode}.`)).toBe(mode)
  }
  for (const request of ['inspirationPreparationMode=unknown', 'myinspirationPreparationMode=compare', 'inspirationPreparationMode=compareMore']) expect(() => inspirationPreparationModeFromRequest(request)).toThrow()
  expect(inspirationReverseModeFromRequest('myinspirationMode=multiworld')).toBeUndefined()
  expect(inspirationReverseModeFromRequest('inspirationMode=multiworldMore')).toBeUndefined()
  expect(inspirationDirectionIndexFromRequest('灵感方向选择=1；inspirationDirectionIndex=3')).toBe(3)
  for (const value of ['0', '5', '1.2', '-1', '2x']) expect(() => inspirationDirectionIndexFromRequest(`inspirationDirectionIndex=${value}`)).toThrow()
})
