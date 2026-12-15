import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import legacy from '../fixtures/i18n/outline-rules-guards-legacy-v1.json'
import { outlineRulesGuardCasesV1 } from '../helpers/outline-rules-guard-cases'
import { OutlineRulesGuardErrorV1 } from '../../src/lib/authoring/outline-rules-errors'
import { OUTLINE_RULES_ERROR_CATALOGS, outlineRulesGuardFailureTextV1 } from '../../src/i18n/outline-rules-errors'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from '../../src/i18n/author-save'
import { PendingEditFlushErrorV1 } from '../../src/lib/authoring/save-errors'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { useCharacterDrivenPlanStore } from '../../src/stores/character-driven-plan'
import { useCreativeRulesStore } from '../../src/stores/project-singletons'
import { parseCharacterDrivenPlanArcs, parseCharacterDrivenPlotVolumes } from '../../src/lib/types'
import { readCharacterDrivenInputSourceV1 } from '../../src/lib/authoring/character-driven-input-save'
import { assertCreativeRuleSaveExpectedV1, readCreativeRuleSaveWitnessesV1, creativeRulesFormFieldsV1, assertCreativeRulesFormWrittenV1 } from '../../src/lib/authoring/creative-rules-local-save-evidence'
import { createSystemFictionElementsV1, parseSystemFictionElementsV1, SYSTEM_FICTION_ELEMENT_FIELDS } from '../../src/lib/prose/system-fiction-contract'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import type { LocalSaveIntentV1 } from '../../src/lib/authoring/local-save-evidence'

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('GUARDS_FORBID_NETWORK_OR_MODEL') }))
  resetPendingEditCoordinatorForTestsV1(); await db.delete(); await db.open()
  useCharacterDrivenPlanStore.setState({ plans: [], loadedScope: null, currentPlanId: null, activePlanId: null, loading: false })
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1(); db.close()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function failure(run: () => unknown): Promise<OutlineRulesGuardErrorV1> {
  try { await run() } catch (error) { expect(error).toBeInstanceOf(OutlineRulesGuardErrorV1); return error as OutlineRulesGuardErrorV1 }
  throw Error('Expected an owned guard failure')
}

const textCases = new Set(['system.total', ...SYSTEM_FICTION_ELEMENT_FIELDS.map(({ key }) => 'system.' + key + '.length')])
const guardCases = outlineRulesGuardCasesV1().filter(row => !textCases.has(row.id))
it.each(outlineRulesGuardCasesV1().filter(row => textCases.has(row.id)))('$id accepts the full field after removal of character caps', ({ id, run }) => {
  const row = run() as Record<string, unknown>
  const keys = id === 'system.total' ? SYSTEM_FICTION_ELEMENT_FIELDS.map(field => field.key) : [id.split('.')[1]]
  for (const key of keys) expect(row[key]).toBe('x'.repeat(id === 'system.total' ? 8_000 : 8_001))
})
it.each(guardCases)('$id retains the independently captured old decision, diagnostic, Error name and portable shape', async ({ id, run }) => {
  const error = await failure(run), old = legacy.errors[id as keyof typeof legacy.errors]
  expect(old, id).toBeDefined()
  expect({ message: error.message, name: error.name, keys: Object.keys(error), json: JSON.stringify(error) }).toEqual(old)
  expect(isKnownAuthorSaveFailure(error)).toBe(true); expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
  expect(Object.getOwnPropertyDescriptor(error, 'kind')?.enumerable).toBe(false)
  expect(Object.isFrozen(error.params)).toBe(true)
})

it.each(SUPPORTED_LOCALES)('%s renders every concrete parser/guard reason and nested save barrier without changing author input or error evidence', async locale => {
  await changeLanguage(locale)
  for (const { run } of guardCases) {
    const error = await failure(run), original = error.message
    const native = authorSaveFailureText(locale, error)
    expect(native).toBe(outlineRulesGuardFailureTextV1(locale, error))
    expect(native).not.toBe(authorSaveFailureText(locale, new Error(original)))
    if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
    expect(error.message).toBe(original)
    expect(authorSaveFailureText(locale, new PendingEditFlushErrorV1([error]))).toContain(native)
  }
  const arc = { characterId: null, name: '  作者名 e\u0301  ', role: '', initialState: '原始\r\n{key} $&', targetState: '目标' }
  const volume = { volumeTitle: '  原卷名 ', volumeSummary: '\r\n 原文', characterArcs: '', chapters: [{ title: '原章名', summary: '', keyCharacters: ['原角色'], arcProgress: '' }] }
  const elements = { ...createSystemFictionElementsV1(), protagonistIntent: arc.initialState }
  expect(parseCharacterDrivenPlanArcs(JSON.stringify([arc]))).toEqual([arc])
  expect(parseCharacterDrivenPlotVolumes(JSON.stringify([volume]))).toEqual([volume])
  expect(parseSystemFictionElementsV1(elements)).toEqual(elements)
  expect(isKnownAuthorSaveFailure(new Error('系统文元素版本不受支持，原数据未被更改'))).toBe(false)
  expect(authorSaveOriginalDiagnostic(new Error('系统文元素版本不受支持，原数据未被更改'))).toBe('系统文元素版本不受支持，原数据未被更改')
  expect(await db.agentRuns.count()).toBe(0); expect(await db.works.count()).toBe(0)
})

it.each(SUPPORTED_LOCALES)('%s keeps the actual database unchanged on plan/rule validation failures and permits an explicit valid retry', async locale => {
  await changeLanguage(locale)
  const { scope } = await seedCurrentWorkspace('Guard identity fixture'), plans = useCharacterDrivenPlanStore.getState()
  await plans.loadAll(scope); const id = await plans.createPlan(scope.projectId, 'Original plan')
  await db.characterDrivenPlans.update(id, { userHint: 123 as unknown as string })
  const hint = await failure(() => readCharacterDrivenInputSourceV1(id, scope)); expect(hint.kind).toBe('planHintType')
  expect(hint.message).toBe('方案作者要求格式异常，原数据已保留。')
  expect((await db.characterDrivenPlans.get(id))?.userHint).toBe(123)
  await db.characterDrivenPlans.update(id, { userHint: '' })
  const rules = useCreativeRulesStore.getState(); await rules.loadAll(scope)
  const raw = '  AUTHOR 原文 e\u0301\r\n{system} $& 😀  '
  await rules.save({ projectId: scope.projectId, writingStyle: raw }, scope)
  const row = (await db.creativeRules.toArray())[0]
  const expected = (await readCreativeRuleSaveWitnessesV1(scope)).writingStyle!
  const intent: LocalSaveIntentV1 = { kind: 'natural-field-local-save-v1', session: 'guard-test', generation: 1, expected }
  const changed = structuredClone(intent); changed.expected.value = 'stale author basis'
  const stale = await failure(() => rules.save({ projectId: scope.projectId, writingStyle: 'new' }, scope, changed))
  expect(stale.kind).toBe('ruleChanged'); expect(stale.message).toBe('此字段已被修改或记录已变化，已保留草稿；请核对后重新读取。')
  const forged = structuredClone(intent); forged.expected.valueHash = '0'.repeat(64)
  const hash = await failure(() => rules.save({ projectId: scope.projectId, writingStyle: 'new' }, scope, forged))
  expect(hash.kind).toBe('rulePreimage'); expect(hash.message).toBe('字段预像已变化，已保留草稿。')
  expect(await db.creativeRules.get(row.id!)).toEqual(row)
  const project = await db.projects.get(scope.projectId)
  await db.projects.update(scope.projectId, { workspacePurpose: 'world-engine' })
  const product = await failure(() => db.transaction('r', db.projects, db.works, tx => assertCreativeRuleSaveExpectedV1(row, scope, intent, tx)))
  expect(product.kind).toBe('ruleSaveProduct'); expect(product.message).toBe('本机保存确认仅开放独立长篇。')
  await db.projects.update(scope.projectId, { workspacePurpose: project!.workspacePurpose })
  const duplicateId = await db.creativeRules.add({ ...row, id: undefined })
  const duplicate = await failure(() => readCreativeRuleSaveWitnessesV1(scope))
  expect(duplicate.kind).toBe('ruleRecordUnique'); expect(duplicate.message).toBe('创作规则记录不唯一，不能确认本机保存。')
  await db.creativeRules.delete(duplicateId)
  for (const error of [hint, stale, hash, product, duplicate]) {
    expect(authorSaveFailureText(locale, error)).toBe(outlineRulesGuardFailureTextV1(locale, error))
    if (locale !== 'zh-CN') expect(authorSaveFailureText(locale, error)).not.toMatch(/\p{Script=Han}/u)
  }
  const saved = await rules.save({ projectId: scope.projectId, writingStyle: raw + 'explicit retry' }, scope, intent)
  expect(saved.witness.value).toBe(raw + 'explicit retry'); expect(saved.witness.resourceUid).toBe(row.ragDocumentId)
  expect(await db.creativeRules.count()).toBe(1); expect(await db.agentRuns.count()).toBe(0)
})

it('keeps form validation strict while presenting its errors in the selected language', async () => {
  const { scope } = await seedCurrentWorkspace('Rules form')
  const data = { projectId: scope.projectId, narrativePOV: 'third-limited', prohibitions: '[]', citedReferenceIds: '[1,2]' }
  const fields = creativeRulesFormFieldsV1(data, scope)
  expect(fields).toEqual(['narrativePOV', 'prohibitions', 'citedReferenceIds'])
  const rejected = await Promise.all([
    failure(() => creativeRulesFormFieldsV1({ ...data, projectId: scope.projectId + 1 }, scope)),
    failure(() => creativeRulesFormFieldsV1({ ...data, writingStyle: 1 }, scope)),
    failure(() => creativeRulesFormFieldsV1({ ...data, narrativePOV: 'unknown' }, scope)),
    failure(() => creativeRulesFormFieldsV1({ ...data, prohibitions: '[' }, scope)),
    failure(() => creativeRulesFormFieldsV1({ ...data, citedReferenceIds: '[1,1]' }, scope)),
    failure(() => assertCreativeRulesFormWrittenV1(undefined, scope, data, fields, null)),
  ])
  expect(rejected.map(error => error.kind)).toEqual(['ruleFormScope', 'ruleFormFormat', 'ruleFormPerspective', 'ruleFormList', 'ruleFormList', 'ruleFormReadback'])
  for (const locale of SUPPORTED_LOCALES) for (const error of [
    ...rejected, new OutlineRulesGuardErrorV1('ruleFormChanged'), new OutlineRulesGuardErrorV1('ruleFormReference'),
  ]) {
    const text = outlineRulesGuardFailureTextV1(locale, error)
    expect(text).toBe(OUTLINE_RULES_ERROR_CATALOGS[locale][error.kind])
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  }
})

it('keeps field labels bound to compiled identities and disallows new opaque errors in the four owned validators', () => {
  expect(Object.keys(OUTLINE_RULES_ERROR_CATALOGS['zh-CN'])).toHaveLength(41)
  for (const { key, label } of SYSTEM_FICTION_ELEMENT_FIELDS) expect(OUTLINE_RULES_ERROR_CATALOGS['zh-CN'][`label_${key}`]).toBe(label)
  for (const path of ['src/lib/types/character-driven-plan.ts', 'src/lib/prose/system-fiction-contract.ts',
    'src/lib/authoring/character-driven-input-save.ts', 'src/lib/authoring/creative-rules-local-save-evidence.ts']) {
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.ES2020, true)
    const visit = (node: ts.Node) => {
      if (ts.isThrowStatement(node)) expect(['OutlineRulesGuardErrorV1', 'OutlineRulesInstructionErrorV1']).toContain(ts.isNewExpression(node.expression) && node.expression.expression.getText(source))
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  const low = readFileSync('src/lib/authoring/outline-rules-errors.ts', 'utf8')
  expect(low).not.toMatch(/import\(|domains\/outline-rules-errors\/(?:en|fr|de|it|es)\.json|stores\/|from ['"]react/)
})
