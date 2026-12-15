import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import legacy from '../fixtures/i18n/outline-rules-copilot-errors-legacy-v1.json'
import { outlineRulesCopilotErrorCasesV1, outlineRulesErrorFixtureV1 } from '../helpers/outline-rules-copilot-error-cases'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from '../../src/i18n/author-save'
import { OUTLINE_RULES_COPILOT_ERROR_CATALOGS, isOutlineRulesCopilotFailureV1, outlineRulesCopilotFailureTextV1 } from '../../src/i18n/outline-rules-copilot-errors'
import { OutlineRulesCopilotErrorV1, OutlineRulesCopilotGateErrorV1, outlineCopilotGateIssueV1, outlineCopilotInputErrorV1 } from '../../src/lib/agent/outline-rules-errors'
import { StructuredOutputPipelineErrorV1 } from '../../src/lib/agent/structured-output-pipeline'
import { parseCharacterRevisionCandidateDraftV1, parseCharacterRevisionPlanDraftV1 } from '../../src/lib/agent/character-revision-copilot'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'

beforeEach(() => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN') })
afterEach(() => { setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs() })
async function caught(run: () => unknown): Promise<Error> {
  try { await run() } catch (error) { expect(error).toBeInstanceOf(Error); return error as Error }
  throw new Error('Expected a concrete Copilot failure')
}
const uncapped = new Map<string, number>([
  ['driven.characterLength', 161], ['driven.titleLength', 161], ['driven.summaryLength', 3_001],
  ['driven.arcLength', 1_501], ['driven.volumeTitleLength', 161], ['task.descriptionMax', 4_001],
  ['revision.largeSummary', 8_001],
] as const)
const cases = outlineRulesCopilotErrorCasesV1()
const failures = cases.filter(row => !uncapped.has(row.id))
it.each(cases.filter(row => uncapped.has(row.id)))('$id keeps the entire value after removal of character caps', ({ id, run }) => {
  expect(JSON.stringify(run())).toContain(JSON.stringify('x'.repeat(uncapped.get(id)!)))
})
it.each(failures)('$id retains the original diagnostic, class name, enumerable fields and exact structured evidence', async ({ id, run }) => {
  const error = await caught(run)
  expect({ message: error.message, name: error.name, keys: Object.keys(error), json: JSON.stringify(error) }).toEqual(legacy.failures[id as keyof typeof legacy.failures])
  expect(isKnownAuthorSaveFailure(error)).toBe(true)
  expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
})
it.each(SUPPORTED_LOCALES)('%s renders all parser/decision failures from identities without changing portable evidence', async locale => {
  for (const { run } of failures) {
    const error = await caught(run), original = JSON.stringify(error), message = error.message
    await changeLanguage(locale)
    const native = authorSaveFailureText(locale, error)
    expect(native).toBe(outlineRulesCopilotFailureTextV1(locale, error))
    if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(error)).toBe(original); expect(error.message).toBe(message)
  }
  expect(isKnownAuthorSaveFailure(new Error('角色重规划作者选择引用了未知方案。'))).toBe(false)
  expect(authorSaveOriginalDiagnostic(new Error('角色重规划作者选择引用了未知方案。'))).toBe('角色重规划作者选择引用了未知方案。')
})
it.each(SUPPORTED_LOCALES)('%s retains nested parser causes, gate issue wire shape and original external diagnostics', async locale => {
  const { snapshot, output, draft } = outlineRulesErrorFixtureV1()
  const invalidPlan = { ...(output as unknown as Record<string, unknown>), changeSummary: '' }
  const direct = await caught(() => parseCharacterRevisionPlanDraftV1(JSON.stringify(invalidPlan), snapshot.revision, snapshot.request))
  const persistent = { ...JSON.parse(draft), plan: invalidPlan }
  const nested = await caught(() => parseCharacterRevisionCandidateDraftV1(JSON.stringify(persistent), snapshot))
  expect(nested).toBeInstanceOf(StructuredOutputPipelineErrorV1)
  expect(JSON.stringify(nested)).toBe(JSON.stringify(direct))
  expect(authorSaveFailureText(locale, nested)).toBe(authorSaveFailureText(locale, direct))
  if (locale !== 'zh-CN') expect(authorSaveFailureText(locale, nested)).not.toMatch(/\p{Script=Han}/u)
  const first = new OutlineRulesCopilotErrorV1('drivenUnknownCharacters', { names: ['AUTHOR_NAME $& e\u0301'] })
  const second = new OutlineRulesCopilotErrorV1('drivenUncovered', { names: ['SECOND_NAME'] })
  const issues = [outlineCopilotGateIssueV1('character-driven-unknown-character', first), outlineCopilotGateIssueV1('character-driven-arc-uncovered', second)]
  expect(JSON.parse(JSON.stringify(issues))).toEqual([{ code: 'character-driven-unknown-character', message: first.message }, { code: 'character-driven-arc-uncovered', message: second.message }])
  const gate = new OutlineRulesCopilotGateErrorV1(issues)
  expect(gate.message).toBe(first.message + '；' + second.message); expect(JSON.stringify(gate)).toBe('{}')
  expect(authorSaveFailureText(locale, gate)).toContain('AUTHOR_NAME $& e\u0301'); expect(authorSaveFailureText(locale, gate)).toContain('SECOND_NAME')
  expect(authorSaveOriginalDiagnostic(gate)).toBeUndefined()
  const external = outlineCopilotInputErrorV1('EXTERNAL 原始工具诊断 $&')
  expect(external.message).toBe('EXTERNAL 原始工具诊断 $&'); expect(authorSaveOriginalDiagnostic(external)).toBe('EXTERNAL 原始工具诊断 $&')
  if (locale !== 'zh-CN') expect(authorSaveFailureText(locale, external)).not.toMatch(/\p{Script=Han}/u)
})
it('keeps native projection bounded to the four owned schemas and preserves unknown historical diagnostics', async () => {
  const original = await caught(outlineRulesCopilotErrorCasesV1().find(row => row.id === 'rules.valueType')!.run) as StructuredOutputPipelineErrorV1
  const restored = new StructuredOutputPipelineErrorV1(structuredClone(original.evidence))
  expect(isKnownAuthorSaveFailure(restored)).toBe(true); expect(authorSaveOriginalDiagnostic(restored)).toBe(original.message)
  const unrelated = new StructuredOutputPipelineErrorV1({ ...structuredClone(original.evidence), schemaId: 'another-product.v1' })
  expect(isOutlineRulesCopilotFailureV1(unrelated)).toBe(false)
  expect(isKnownAuthorSaveFailure(unrelated)).toBe(true)
  expect(authorSaveFailureText('en', unrelated)).toBe(unrelated.formatNative('en'))
  expect(unrelated.message).toBe(original.message)
  expect(Object.keys(OUTLINE_RULES_COPILOT_ERROR_CATALOGS['zh-CN'])).toHaveLength(86)
  const source = readFileSync('src/lib/agent/outline-rules-errors.ts', 'utf8')
  expect(source).not.toMatch(/domains\/outline-rules-copilot-errors\/(?:en|fr|de|it|es)\.json|stores\/|from ['"]react/)
})
