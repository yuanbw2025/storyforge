import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/frozen-envelope-legacy-v1.json'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { getLang, setLang } from '../../src/i18n'
import { PROMPT_EXECUTION_TEXT_CATALOGS } from '../../src/i18n/prompt-execution-text'
import { freezePromptExecutionOptionsV1, parsePromptExecutionOptionsV1, renderFrozenPromptExecutionV1, verifyPromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import type { ChatMessage } from '../../src/lib/types'
import type { PromptTemplate } from '../../src/lib/types/prompt'

prepareLanguageSwitches()

const inputFor = (row: typeof gold.rows[number], locale?: LangCode) => ({ ...structuredClone(row.input), options: parsePromptExecutionOptionsV1(structuredClone(row.input.options)), ...(locale === undefined ? {} : { locale }) })
const expectedMessages = (row: typeof gold.rows[number], locale: LangCode): ChatMessage[] => {
  const input = inputFor(row), rendered = renderPrompt(input.options.template as PromptTemplate, input.context, { locale, parameterValues: input.options.parameterValues, overrides: {
    ...(input.options.systemOverride == null ? {} : { systemPrompt: input.options.systemOverride }),
    ...(input.options.userOverride == null ? {} : { userPromptTemplate: input.options.userOverride }),
  } })
  const prefix = '【作者本轮明确要求】\n', capturedAuthor = row.output.messages.find(message => message.content.startsWith(prefix))!.content.slice(prefix.length)
  return [
    { role: 'system', content: [...rendered.messages.filter(message => message.role === 'system').map(message => message.content), input.hardSystem].join('\n\n') },
    ...rendered.messages.filter(message => message.role !== 'system'),
    { role: 'user', content: PROMPT_EXECUTION_TEXT_CATALOGS[locale].authorRequest.replace('{instruction}', () => capturedAuthor) },
    ...input.additionalUserMessages.map(content => ({ role: 'user' as const, content })),
  ]
}
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_ENVELOPE_TEST') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
it.each(gold.rows)('preserves the complete original $variant Chinese messages, controls and evidence hashes', async row => {
  const input = inputFor(row), before = structuredClone(input)
  expect(await renderFrozenPromptExecutionV1(input)).toEqual(row.output)
  expect(await renderFrozenPromptExecutionV1({ ...input, locale: 'zh-CN' })).toEqual(row.output)
  expect(input).toEqual(before)
})
it.each(SUPPORTED_LOCALES)('%s localizes the complete owned envelope and few-shot wrappers while retaining original data and control hashes', async locale => {
  for (const row of gold.rows) {
    const input = inputFor(row, locale), before = structuredClone(input), expected = expectedMessages(row, locale), result = await renderFrozenPromptExecutionV1(input)
    expect(result.messages).toEqual(expected)
    expect(result.messages.filter(message => message.role === 'system')).toHaveLength(1)
    expect(result.evidence).toEqual({ ...row.output.evidence, renderedPromptHash: await hashCanonicalValue(expected) })
    expect(result.generationOverrides).toEqual(row.output.generationOverrides)
    expect(input).toEqual(before)
    expect(result.messages[result.messages.length - 2]!.content).toBe(input.additionalUserMessages[0])
    expect(result.messages.slice(-1)[0]!.content).toBe(input.additionalUserMessages[1])
    if (locale !== 'zh-CN') expect(PROMPT_EXECUTION_TEXT_CATALOGS[locale].authorRequest).not.toMatch(/\p{Script=Han}/u)
  }
})
it.each(SUPPORTED_LOCALES)('%s freezes supplied language, context, selected options and appendices before the first hash await', async locale => {
  const row = gold.rows.find(row => row.variant === 'examples')!, input = inputFor(row, locale), before = structuredClone(input), expected = expectedMessages(row, locale), pending = renderFrozenPromptExecutionV1(input)
  input.locale = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  input.context.text = 'MUTATED_CONTEXT'; input.hardSystem = 'MUTATED_HOST'; input.authorInstruction = 'MUTATED_AUTHOR'
  input.additionalUserMessages[0] = 'MUTATED_APPENDIX'; input.additionalUserMessages.push('MUTATED_NEW_MESSAGE')
  input.options.template.systemPrompt = 'MUTATED_TEMPLATE'; input.options.template.examples!.good![0].text = 'MUTATED_EXAMPLE'
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 2) % SUPPORTED_LOCALES.length])
  const result = await pending
  expect(result.messages).toEqual(expected); expect(result.evidence.renderedPromptHash).toBe(await hashCanonicalValue(expected))
  expect(result.evidence.templateHash).toBe(before.options.templateHash)
  expect(result.messages.map(message => message.content).join('\n')).not.toContain('MUTATED_')
})
it.each(SUPPORTED_LOCALES)('%s UI changes do not infer a language for an older caller with no frozen language argument', async locale => {
  setLang(locale); expect(getLang()).toBe(locale)
  for (const row of gold.rows) expect(await renderFrozenPromptExecutionV1(inputFor(row))).toEqual(row.output)
})
it('keeps selected template, parameter and override tamper checks in force in every language', async () => {
  for (const locale of SUPPORTED_LOCALES) for (const key of ['templateHash', 'parameterValuesHash', 'overridesHash'] as const) {
    const input = inputFor(gold.rows[0], locale); input.options[key] = '0'.repeat(64)
    await expect(renderFrozenPromptExecutionV1(input)).rejects.toThrow()
    await expect(verifyPromptExecutionOptionsV1(input.options)).rejects.toThrow()
  }
})
it('rejects unsupported explicit language values instead of silently falling back to Chinese', async () => {
  for (const value of ['', 'pt', 'EN', null, {}, 1]) {
    const input = { ...inputFor(gold.rows[0]), locale: value as LangCode }
    await expect(renderFrozenPromptExecutionV1(input)).rejects.toThrow('I18N_UNSUPPORTED_LOCALE')
  }
})
it.each(SUPPORTED_LOCALES)('%s retains complete unbounded author requirements and literal braces for both supported paths', async locale => {
  for (const moduleKey of ['history.timeline', 'story.generate'] as const) {
    const row = gold.rows[0], template = { ...structuredClone(row.template), moduleKey } as PromptTemplate, options = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey }, template })
    const authorInstruction = '  ' + 'Original author requirement 原文 {instruction} $& $$ é 😀\r\n'.repeat(2400) + '  ', normalized = authorInstruction.trim()
    const result = await renderFrozenPromptExecutionV1({ ...inputFor(row), options, locale, authorInstruction })
    expect(normalized.length).toBeGreaterThan(100_000)
    expect(result.messages[result.messages.length - 3]!.content).toBe(PROMPT_EXECUTION_TEXT_CATALOGS[locale].authorRequest.replace('{instruction}', () => normalized))
    expect(result.evidence.renderedPromptHash).toBe(await hashCanonicalValue(result.messages))
  }
})
it('preserves the existing empty author-input refusal in every language', async () => {
  for (const locale of SUPPORTED_LOCALES) for (const authorInstruction of ['', '  ', '\r\n\t']) await expect(renderFrozenPromptExecutionV1({ ...inputFor(gold.rows[0], locale), authorInstruction })).rejects.toThrow()
})
