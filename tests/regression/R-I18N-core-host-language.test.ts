import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import gold from '../fixtures/i18n/core-runtime-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { prepareMasterGenerationLocale } from '../../src/i18n/master-generation'
import { characterOutputContractV1, storyCoreHardSystemV1 } from '../../src/i18n/core-generation'
import { CHARACTER_DIMENSIONS } from '../../src/lib/character/character-dimensions'
import { prepareCharacterCopilot } from '../../src/lib/agent/character-copilot'
import { prepareStoryCoreCopilot, formatStoryCoreGenerationRequestV1, STORY_CORE_FIELDS, STORY_CORE_FIELD_LABELS, STORY_CORE_FIELD_CAPABILITIES } from '../../src/lib/agent/story-core-copilot'
import { prepareInspirationCopilot } from '../../src/lib/agent/inspiration-copilot'
import { buildCoreSkillInputGuidanceV1 } from '../../src/lib/agent/core-input-guidance'
import { buildAgentSkillInputGuidanceV1, getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { freezePromptExecutionOptionsV1, parsePromptExecutionOptionsV1, type PromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import type { AIConfig, PromptTemplate } from '../../src/lib/types'
import type { AgentContextInputStateEvidenceV1 } from '../../src/lib/agent/context-policy'

prepareLanguageSwitches(['es', 'de', 'fr'])

type Row = typeof gold.cases[number]
const templates = (gold.templates as PromptTemplate[]).map(row => row.moduleKey === 'character.generate'
  ? { ...row, ...SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === row.assetId)! } : row)
const coreRows = gold.cases.filter(row => !row.kind.startsWith('inspiration'))
async function restore(row: Row) {
  await db.delete(); await db.open()
  for (const [name, records] of Object.entries(row.tables)) if (records) await db.table(name).bulkAdd(structuredClone(records))
  usePromptStore.setState({ templates: structuredClone(templates), loaded: true })
}
function prepareRow(row: Row, promptExecution?: PromptExecutionOptionsV1, locale?: LangCode) {
  const common = { projectId: row.input.projectId, scope: row.input.scope, worldGroupId: row.input.worldGroupId ?? null,
    authorRequest: row.input.authorRequest, configOverride: gold.config as AIConfig, promptExecution, ...(locale === undefined ? {} : { locale }) }
  return row.kind.startsWith('character') ? prepareCharacterCopilot(common)
    : row.kind.startsWith('story') ? prepareStoryCoreCopilot(common)
      : prepareInspirationCopilot({ ...common, selectedFragmentIds: row.input.selectedFragmentIds! })
}
function ownText(text: string, row: Row) {
  // Only these exact authored leaves are supplied by this synthetic fixture.
  // Do not exempt a context block, message, table or generated default.
  for (const value of [row.input.authorRequest, 'Author work 原文 {work}', 'Original author description 原文 {description}', 'Original world 原文 {world}', 'Original concept 原文 {concept}'].sort((a, b) => b.length - a.length)) text = text.split(value).join('')
  return text
}
const tableSnapshot = () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('CORE_HOST_EXTERNAL_NETWORK_FORBIDDEN') }))
  useAIConfigStore.setState({ config: structuredClone(gold.config) as AIConfig })
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  usePromptStore.setState({ templates: [], loaded: false }); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks()
})

it('preserves eight legacy request snapshots after switching, with only the contradictory multiworld root-key instruction corrected', async () => {
  for (const row of gold.cases) {
    await restore(row); setLang('es')
    usePromptStore.setState({ templates: structuredClone(gold.templates) as PromptTemplate[] })
    const before = await tableSnapshot(), options = row.input.promptExecution ? parsePromptExecutionOptionsV1(row.input.promptExecution) : undefined
    const prepared = await prepareRow(row, options)
    // The old multiworld hard wrapper required an extra key rejected by the
    // existing parser. Only that contradictory root-key list is corrected.
    const messages = row.kind === 'inspiration-multi' ? row.messages.map(message => ({ ...message,
      content: message.content.replace('worlds、primaryWorldIndex、storyCore、characters', 'storyCore、worlds、characters'),
    })) : row.messages
    expect(prepared.prepared.messages).toEqual(messages)
    expect(prepared.snapshot).toEqual(row.snapshot)
    const evidence = row.kind === 'inspiration-multi' && row.promptExecutionEvidence
      ? { ...row.promptExecutionEvidence, renderedPromptHash: await hashCanonicalValue(messages) } : row.promptExecutionEvidence
    expect(prepared.promptExecutionEvidence ?? null).toEqual(evidence)
    expect(await tableSnapshot()).toEqual(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s keeps character and all four story operations in the captured request language while retaining literal author leaves', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const row of coreRows.filter(value => value.selected)) {
    await restore(row)
    const before = await tableSnapshot(), template = templates.find(value => value.moduleKey === row.module && value.isActive)!
    const options = await freezePromptExecutionOptionsV1({
      request: { version: 1, moduleKey: parsePromptExecutionOptionsV1(row.input.promptExecution).moduleKey },
      instructionLocale: locale, template: resolveBuiltinPrompt(template, locale),
    })
    const frozen = JSON.stringify(options), pending = prepareRow(row, options)
    setLang(locale === 'fr' ? 'de' : 'fr')
    const prepared = await pending, text = prepared.prepared.messages.map(message => message.content).join('\n')
    expect(text).toContain(row.input.authorRequest)
    expect(text).toContain('Original world 原文 {world}')
    expect(prepared.snapshot).toEqual(row.snapshot)
    if (locale !== 'zh-CN') expect(ownText(text, row)).not.toMatch(/\p{Script=Han}/u)
    expect('contextGatewayExecution' in prepared ? prepared.contextGatewayExecution?.session.locale : undefined).toBe(locale)
    expect(prepared.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(prepared.prepared.messages))
    expect(JSON.stringify(options)).toBe(frozen)
    expect(await tableSnapshot()).toEqual(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s captures direct-call templates before resource/context waits and rejects a conflicting explicit locale', async locale => {
  for (const row of [coreRows[0], coreRows.find(value => value.kind === 'story-create')!]) {
    await restore(row)
    const pending = prepareRow(row, undefined, locale)
    // An active-template change during a read cannot replace this request.
    usePromptStore.setState({ templates: templates.map(template => template.moduleKey === row.module ? { ...template, systemPrompt: 'LATE_TEMPLATE_SHOULD_NOT_APPEAR' } : template) })
    setLang(locale === 'fr' ? 'de' : 'fr')
    const prepared = await pending
    expect(prepared.prepared.messages.map(message => message.content).join('\n')).not.toContain('LATE_TEMPLATE_SHOULD_NOT_APPEAR')
    if (locale !== 'zh-CN') {
      const options = await freezePromptExecutionOptionsV1({
        request: { version: 1, moduleKey: row.kind.startsWith('character') ? 'character.generate' : 'story.generate' },
        instructionLocale: locale, template: resolveBuiltinPrompt(templates.find(template => template.moduleKey === row.module && template.isActive)!, locale),
      })
      await expect(prepareRow(row, options, 'zh-CN')).rejects.toThrow('I18N_PROMPT_FROZEN_LOCALE_MISMATCH')
    }
  }
})

it.each(SUPPORTED_LOCALES)('%s sends the actual native field default through the full preparer without exempting its system-owned instruction', async locale => {
  const row = coreRows.find(value => value.kind === 'story-expand')!
  for (const mode of ['expand', 'rewrite', 'polish'] as const) {
    await restore(row)
    const before = await tableSnapshot(), hint = 'Author hint 原文 {value}'
    const request = formatStoryCoreGenerationRequestV1({ field: 'concept', mode, hint, locale })
    const pending = prepareStoryCoreCopilot({ projectId: row.input.projectId, scope: row.input.scope,
      worldGroupId: null, authorRequest: request, configOverride: gold.config as AIConfig, locale })
    setLang(locale === 'de' ? 'fr' : 'de')
    const result = await pending, text = result.prepared.messages.map(message => message.content).join('\n')
    expect(result.input.targetField).toBe('concept'); expect(result.input.mode).toBe(mode)
    expect(text).toContain(request); expect(result.input.authorRequest).toBe(request)
    if (locale !== 'zh-CN') expect(ownText(text, row).split(hint).join('')).not.toMatch(/\p{Script=Han}/u)
    expect(result.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(result.prepared.messages))
    expect(await tableSnapshot()).toEqual(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s displays only the exact registered input policy and retains protocol source identities', async locale => {
  await prepareMasterGenerationLocale(locale)
  for (const id of ['character.create', 'world-origin.story-core'] as const) {
    const skill = getAgentSkillV1(id)
    for (const state of ['empty', 'partial', 'complete'] as const) {
      const evidence: AgentContextInputStateEvidenceV1 = { version: 1, state, handling: skill.inputPolicy.states[state].handling,
        consideredSourceKeys: ['worldview', 'characters'], availableSourceKeys: ['worldview'], missingSourceKeys: ['characters'],
        truncatedSourceKeys: ['worldview'], trimmedSourceKeys: ['worldview'] }
      const before = JSON.stringify({ skill, evidence }), text = buildCoreSkillInputGuidanceV1(skill, evidence, locale)
      if (locale === 'zh-CN') expect(text).toBe(buildAgentSkillInputGuidanceV1(skill, evidence))
      else {
        expect(text).not.toMatch(/\p{Script=Han}/u)
        const changed = structuredClone(skill); changed.inputPolicy.states[state].instruction += ' changed'
        expect(() => buildCoreSkillInputGuidanceV1(changed, evidence, locale)).toThrow()
      }
      expect(text).toContain('worldview'); expect(text).toContain('characters')
      expect(JSON.stringify({ skill, evidence })).toBe(before)
    }
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves the entire character JSON protocol and all seven story-field permissions in every operation', async locale => {
  await prepareMasterGenerationLocale(locale)
  const contract = characterOutputContractV1(locale, CHARACTER_DIMENSIONS)
  const schema = JSON.parse(contract.slice(contract.indexOf('{'), contract.lastIndexOf('}') + 1))
  expect(Object.keys(schema)).toEqual(['name', 'roleWeight', 'moralAxis', 'orderAxis', 'relationships', ...CHARACTER_DIMENSIONS.map(dimension => dimension.key)])
  expect(schema).toMatchObject({ roleWeight: 'main | secondary | npc | extra', moralAxis: 'good | neutral | evil', orderAxis: 'lawful | neutral | chaotic' })
  expect(Object.values(schema).every(value => typeof value === 'string')).toBe(true)
  if (locale !== 'zh-CN') expect(contract).not.toMatch(/\p{Script=Han}/u)
  for (const field of STORY_CORE_FIELDS) for (const mode of ['create', 'expand', 'rewrite', 'polish'] as const) {
    const dependencies = STORY_CORE_FIELD_CAPABILITIES.get(field)!.directDependencies
    const system = storyCoreHardSystemV1(locale, { field, mode, dependencies })
    const output = JSON.parse(system.slice(system.lastIndexOf('{')))
    expect(Object.keys(output)).toEqual(['field', 'value']); expect(output.field).toBe(field)
    expect(typeof output.value).toBe('string')
    for (const dependency of dependencies) expect(system).toContain(dependency)
    if (locale === 'zh-CN') expect(system).toContain(STORY_CORE_FIELD_LABELS[field])
    else expect(system).not.toMatch(/\p{Script=Han}/u)
  }
})

it.each(SUPPORTED_LOCALES)('%s reads an existing character profile without leaking system Chinese or treating its authored text as instructions', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const row of [coreRows.find(value => value.kind === 'character-selected')!, coreRows.find(value => value.kind === 'story-expand')!]) {
    await restore(row)
    const originalBackground = 'Original existing background 原文 {background}'
    await db.characters.add(stampNewRecord(row.input.scope, 'characters', {
      name: 'Rin', homeWorldGroupId: null, isCrossWorld: false, roleWeight: 'secondary',
      moralAxis: 'neutral', orderAxis: 'lawful', shortDescription: 'A harbor librarian.',
      identity: 'Librarian', appearance: 'An ink-stained coat', personality: 'Patient',
      background: originalBackground, motivation: 'Preserve the tide records', abilities: 'Reads old navigation charts',
      relationships: '', arc: '', createdAt: 1, updatedAt: 1,
    }, { owner: 'world' }) as never)
    const before = await tableSnapshot(), template = templates.find(value => value.moduleKey === row.module && value.isActive)!
    const options = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: row.kind.startsWith('character') ? 'character.generate' : 'story.generate' },
      instructionLocale: locale, template: resolveBuiltinPrompt(template, locale) })
    const prepared = await prepareRow(row, options), text = prepared.prepared.messages.map(message => message.content).join('\n')
    expect(text).toContain(originalBackground)
    if (locale !== 'zh-CN') expect(ownText(text, row).split(originalBackground).join('')).not.toMatch(/\p{Script=Han}/u)
    expect(await tableSnapshot()).toEqual(before)
  }
})
