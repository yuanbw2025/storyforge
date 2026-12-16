import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { stateFieldsFailureText, localizeStateFieldsError, stateCardCategoryLabel } from '../../src/i18n/state-card'
import { StateFieldsParseError, parseFields, inspectStateFields, readStateCardFields, validateStateFields, STATE_CATEGORY_LABELS, type StateCategory } from '../../src/lib/types/state-card'
import { db } from '../../src/lib/db/schema'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { prepareProseGatewayAssemblyV1 } from '../../src/lib/prose/gateway-context'
import { UNCACHED_CANON_RESOURCE_PROVIDER_V1 as provider } from '../../src/lib/context-gateway/canon-provider'
import { seedPlanningContinuityFixture } from '../fixtures/i18n/planning-continuity-fixture'
import { useAIConfigStore } from '../../src/stores/ai-config'
import legacy from '../fixtures/i18n/state-fields-error-legacy-v1.json'

function capture(row: typeof legacy.cases[number]) {
  const input = 'undefined' in row.input ? undefined : row.input.value
  try {
    if (row.mode === 'parse') parseFields(input)
    else readStateCardFields({ fields: input, entityName: row.mode === 'named' ? '作者 {name} <tag> 😀' : row.mode === 'empty-name' ? '' : undefined })
  } catch (cause) { return cause as StateFieldsParseError }
  throw new Error('STATE_FIXTURE_DID_NOT_REJECT')
}
beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('retains all76 old exact messages, class names and inspection shapes', () => {
  expect(legacy.cases).toHaveLength(76)
  for (const row of legacy.cases) {
    const error = capture(row)
    expect(error).toBeInstanceOf(StateFieldsParseError)
    expect(error.message).toBe(row.message); expect(error.name).toBe(row.name)
    if ('inspection' in row) expect(inspectStateFields('undefined' in row.input ? undefined : row.input.value)).toEqual(row.inspection)
    expect(error.message).not.toContain('private-key'); expect(error.message).not.toContain('private-value')
    expect(JSON.stringify(error)).not.toContain('private-key'); expect(JSON.stringify(error)).not.toContain('private-value')
  }
})

it.each(SUPPORTED_LOCALES)('%s renders nested error identities without translating author names, exposing fields or changing the parser', locale => {
  for (const row of legacy.cases) {
    const original = capture(row), native = localizeStateFieldsError(locale, original) as StateFieldsParseError
    expect(native).toBeInstanceOf(StateFieldsParseError); expect(native.name).toBe(original.name)
    expect(native.identity).toEqual(original.identity); expect(Object.isFrozen(native.identity)).toBe(true)
    expect(native.message).toBe(stateFieldsFailureText(locale, original))
    if (locale !== 'zh-CN') expect(native.message.split('作者 {name} <tag> 😀').join('')).not.toMatch(/\p{Script=Han}/u)
    expect(stateFieldsFailureText('zh-CN', native)).toBe(row.message)
    expect(native.message).not.toContain('private-key'); expect(native.message).not.toContain('private-value')
    if (row.mode === 'named') expect(native.message).toContain('作者 {name} <tag> 😀')
    if (row.mode === 'empty-name') expect(native.identity).toMatchObject({ kind: 'card', name: '' })
  }
  for (const cause of [new Error('opaque 中文'), new StateFieldsParseError('legacy 中文'), undefined, 'opaque']) {
    expect(localizeStateFieldsError(locale, cause)).toBe(cause)
    expect(stateFieldsFailureText(locale, cause)).toBeUndefined()
  }
})

it('retains valid empty strings, author extensions and structured-array validation', () => {
  const text = '[ {"key":"作者 {key} 😀","value":"","originalExtension":{"author":"原文"}} ]'
  expect(parseFields(text)).toEqual(JSON.parse(text))
  expect(inspectStateFields(text)).toEqual({ ok: true, fields: JSON.parse(text) })
  const structured = JSON.parse(text); expect(() => validateStateFields(structured)).not.toThrow()
  expect(structured).toEqual(JSON.parse(text)); expect(() => validateStateFields([null])).toThrow(StateFieldsParseError)
})

it.each(SUPPORTED_LOCALES)('%s uses actual category identities and retains unknown codes', locale => {
  for (const category of Object.keys(STATE_CATEGORY_LABELS) as StateCategory[]) {
    if (locale === 'zh-CN') expect(stateCardCategoryLabel(locale, category)).toBe(STATE_CATEGORY_LABELS[category])
    else expect(stateCardCategoryLabel(locale, category)).not.toMatch(/\p{Script=Han}/u)
  }
  expect(stateCardCategoryLabel(locale, 'opaque-code' as never)).toBe('opaque-code')
})

it.each(SUPPORTED_LOCALES)('%s preserves corrupt storage and refuses ordinary, prose and Canon dossier reads in the captured language', async locale => {
  const f = await seedPlanningContinuityFixture('default'), fields = '[{"key":"private-key","value":null}]'
  const id = await db.stateCards.add(stampNewRecord(f.scope, 'stateCards', { projectId: f.scope.projectId, category: 'character', entityName: '作者 {name} <tag> 😀', fields, lastChapterId: f.older.chapterId, createdAt: Date.now(), updatedAt: Date.now() }, { owner: 'work' }))
  const before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
  const chapter = (await db.chapters.get(f.current.chapterId))!
  const calls = [
    () => assembleContext({ locale, projectId: f.scope.projectId, scope: f.scope, sourceKeys: ['stateCards'] }),
    () => prepareProseGatewayAssemblyV1({ locale, projectId: f.scope.projectId, scope: f.scope, chapterId: chapter.id, outlineNodeId: chapter.outlineNodeId, worldGroupId: null, operation: 'review', authorRequest: 'Original request', config: useAIConfigStore.getState().config }),
    () => provider.read({ locale, scope: { ...f.scope, worldGroupId: null, chapterId: chapter.id }, resourceKey: `chapter:${chapter.ragDocumentId}:consistency-dossier`, depth: 'full', maxTokens: 100_000 }),
  ]
  for (const call of calls) {
    const error = await call().catch(cause => cause)
    expect(error).toBeInstanceOf(StateFieldsParseError)
    expect(error.message).toBe(stateFieldsFailureText(locale, error))
    if (locale !== 'zh-CN') expect(error.message.split('作者 {name} <tag> 😀').join('')).not.toMatch(/\p{Script=Han}/u)
    expect(error.message).not.toContain('private-key')
  }
  expect((await db.stateCards.get(id))!.fields).toBe(fields)
  expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
})
