import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/frozen-envelope-legacy-v1.json'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { createPromptExecutionRequestV1, freezePromptExecutionOptionsV1, parsePromptExecutionOptionsV1, parsePromptTemplateSelectionV1, renderFrozenPromptExecutionV1, verifyPromptExecutionOptionsV1, assertPromptEvidenceMatchesOptionsV1, type PromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import type { PromptTemplate } from '../../src/lib/types/prompt'

prepareLanguageSwitches()

type Row = typeof gold.rows[number]
function factoryInput(row: Row, instructionLocale?: LangCode) {
  return { request: createPromptExecutionRequestV1({ ...structuredClone(row.request), moduleKey: parsePromptExecutionOptionsV1(row.input.options).moduleKey }),
    template: structuredClone(row.template) as PromptTemplate,
    ...(instructionLocale === undefined ? {} : { instructionLocale }),
  }
}
const renderInput = (row: Row, options: PromptExecutionOptionsV1, locale?: LangCode) => ({ ...structuredClone(row.input), options, ...(locale === undefined ? {} : { locale }) })
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_FROZEN_LOCALE_TEST') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
it.each(SUPPORTED_LOCALES)('%s binds frozen instruction language in override evidence while retaining original templates, parameters and Chinese bytes', async locale => {
  for (const row of gold.rows) {
    const input = factoryInput(row, locale), before = structuredClone(input), options = await freezePromptExecutionOptionsV1(input)
    const overridesHash = await hashCanonicalValue({ systemOverride: options.systemOverride ?? null, userOverride: options.userOverride ?? null,
      ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }) })
    expect(options).toEqual({ ...row.input.options, ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }), overridesHash })
    expect(input).toEqual(before)
    await verifyPromptExecutionOptionsV1(options)
    expect(parsePromptExecutionOptionsV1(JSON.parse(JSON.stringify(options)))).toEqual(options)
    setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+1)%6])
    const actual = await renderFrozenPromptExecutionV1(renderInput(row, options)), explicitLegacy = await renderFrozenPromptExecutionV1(renderInput(row, parsePromptExecutionOptionsV1(row.input.options), locale))
    expect(actual.messages).toEqual(explicitLegacy.messages)
    expect(actual.evidence).toEqual({ ...explicitLegacy.evidence, overridesHash })
    expect(actual.generationOverrides).toEqual(row.output.generationOverrides)
    expect(actual.evidence.renderedPromptHash).toBe(await hashCanonicalValue(actual.messages))
    expect(() => assertPromptEvidenceMatchesOptionsV1(actual.evidence, options)).not.toThrow()
    if (locale === 'zh-CN') expect(actual).toEqual(row.output)
  }
})
it.each(SUPPORTED_LOCALES)('%s metadata cannot be altered, removed or added without invalidating the frozen override hash', async locale => {
  for (const row of gold.rows) {
    const frozen = await freezePromptExecutionOptionsV1(factoryInput(row, locale))
    const mutated = { ...structuredClone(frozen), instructionLocale: SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+1)%6] }
    await expect(verifyPromptExecutionOptionsV1(mutated)).rejects.toThrow()
    await expect(renderFrozenPromptExecutionV1(renderInput(row, mutated))).rejects.toThrow()
    if (locale !== 'zh-CN') {
      const removed = structuredClone(frozen); delete removed.instructionLocale
      await expect(verifyPromptExecutionOptionsV1(removed)).rejects.toThrow()
      await expect(renderFrozenPromptExecutionV1(renderInput(row, removed))).rejects.toThrow()
    }
  }
})
it.each(SUPPORTED_LOCALES)('%s is captured before selected-template verification yields to caller or UI changes', async locale => {
  const row = gold.rows.find(row => row.variant === 'examples')!, old = parsePromptExecutionOptionsV1(row.input.options)
  const input = { instructionLocale: locale, request: createPromptExecutionRequestV1({ moduleKey: old.moduleKey, selection: { template: structuredClone(old.template), templateHash: old.templateHash } }) }
  const pending = freezePromptExecutionOptionsV1(input)
  input.instructionLocale = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+1)%6]
  input.request.selection!.template.systemPrompt = 'MUTATED_TEMPLATE';input.request.selection!.template.examples!.good![0].text = 'MUTATED_EXAMPLE'
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+2)%6])
  const options = await pending, expected = await freezePromptExecutionOptionsV1(factoryInput(row, locale))
  expect(options).toEqual(expected)
  expect((await renderFrozenPromptExecutionV1(renderInput(row, options))).messages).toEqual((await renderFrozenPromptExecutionV1(renderInput(row, expected))).messages)
})
it.each(SUPPORTED_LOCALES)('%s remains immutable when renderer inputs and UI language change during hash verification', async locale => {
  const row = gold.rows.find(row => row.variant === 'examples')!, options = await freezePromptExecutionOptionsV1(factoryInput(row, locale)), input = renderInput(row, options), expected = await renderFrozenPromptExecutionV1(renderInput(row, structuredClone(options))), pending = renderFrozenPromptExecutionV1(input)
  input.options.instructionLocale = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+1)%6]
  input.options.template.systemPrompt = 'MUTATED_TEMPLATE';input.authorInstruction = 'MUTATED_AUTHOR';input.additionalUserMessages[0] = 'MUTATED_APPENDIX'
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale)+2)%6])
  expect(await pending).toEqual(expected)
})
it.each(SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN'))('%s refuses a caller locale conflicting with frozen task language', async locale => {
  const row = gold.rows[0], options = await freezePromptExecutionOptionsV1(factoryInput(row, locale))
  for (const other of SUPPORTED_LOCALES) {
    if (other === locale) expect(await renderFrozenPromptExecutionV1(renderInput(row, options, other))).toEqual(await renderFrozenPromptExecutionV1(renderInput(row, options)))
    else await expect(renderFrozenPromptExecutionV1(renderInput(row, options, other))).rejects.toThrow('I18N_PROMPT_FROZEN_LOCALE_MISMATCH')
  }
})
it('keeps unsupported metadata and unrelated options keys outside the accepted frozen contract', async () => {
  for (const value of ['', 'pt', 'EN', null, {}, 1]) {
    await expect(freezePromptExecutionOptionsV1({ ...factoryInput(gold.rows[0]), instructionLocale: value as LangCode })).rejects.toThrow('I18N_UNSUPPORTED_LOCALE')
    expect(() => parsePromptExecutionOptionsV1({ ...gold.rows[0].input.options, instructionLocale: value })).toThrow('I18N_UNSUPPORTED_LOCALE')
  }
  expect(() => parsePromptExecutionOptionsV1({ ...gold.rows[0].input.options, instructionLocale: 'fr', extra: 'unknown' })).toThrow()
  expect(() => parsePromptTemplateSelectionV1({ template: gold.rows[0].input.options.template, templateHash: gold.rows[0].input.options.templateHash, instructionLocale: 'fr' }, 'history.timeline')).toThrow()
})
it('does not let an extra model request property set trusted language or change legacy hashes', async () => {
  const input = factoryInput(gold.rows[0]), request = { ...input.request, instructionLocale: 'fr' }
  const options = await freezePromptExecutionOptionsV1({ ...input, request })
  expect(options).toEqual(gold.rows[0].input.options)
  expect(await renderFrozenPromptExecutionV1(renderInput(gold.rows[0], options))).toEqual(gold.rows[0].output)
})
it.each(SUPPORTED_LOCALES)('%s survives strict durable-plan JSON round trips without a new root language selector', async locale => {
  const input = factoryInput(gold.rows[0], locale);input.template.moduleKey='history.overview';input.request.moduleKey='history.overview'
  const promptExecution = await freezePromptExecutionOptionsV1(input)
  const plan = { summary: 'Author original plan 原文', tasks: [{ id: 'history', agentId: 'world-origin', skillId: 'world-origin.history-text', instruction: 'Author original task 原文', dependsOn: [], historyTextRequest: { field: 'overview', mode: 'expand' }, promptExecution }], workflow: { version: 1, workflowId: 'single-domain-direct', reasonCodes: ['single-explicit-domain'] } }
  const parsed = parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan)))
  expect(parsed.tasks[0].promptExecution).toEqual(promptExecution)
  await verifyPromptExecutionOptionsV1(parsed.tasks[0].promptExecution!)
  expect(() => parseMasterAgentPlanV1({ ...plan, instructionLocale: locale })).toThrow()
})
