import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { registryCaptionPlan, registryCaptionModule, registryCaptionOrigins } from './project-registry-field-captions.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'

/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @returns {TranslationRow} */
const row = (catalog = 'domain:canon-context', key = '/field_characters_name', source = '名称') =>
  [catalog, key, source, 'Name', 'Nom', 'Name', 'Nome', 'Nombre']
/** @param {TranslationRow[]} rows */
const table = rows => ({ version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows })
const field = { target: 'characters', field: 'name', labels: ['名称'] }
test('uses the same master row and compiled field identity in a generated native reader without copying source text', () => {
  const plan = registryCaptionPlan([field], table([row()])), code = registryCaptionModule(plan)
  assert.equal(plan.length, 1); assert.equal(plan[0].sourceHash, messageCatalogSourceHash('名称'))
  assert.deepEqual(plan[0].reference, ['domain:canon-context', '/field_characters_name'])
  assert.ok(code.includes(`readPreparedProjectCopy(locale).text("${plan[0].key}")`))
  assert.equal(code.includes('名称'), false)
  assert.ok(code.includes('target + "\\u0000" + field'))
})
test('rejects missing, incomplete and ambiguous captions rather than using a source-language fallback', () => {
  assert.throws(() => registryCaptionPlan([field], table([])), /CONTEXT_MISSING/)
  const incomplete = row(); incomplete[4] = null
  assert.throws(() => registryCaptionPlan([field], table([incomplete])), /MISSING/)
  const first = row('domain:first', '/a'), second = row('domain:second', '/b'); second[3] = 'Different meaning'
  assert.throws(() => registryCaptionPlan([field], table([first, second])), /CONTEXT_MISSING/)
})
test('resolves identical wording through the exact registered field context when other products differ', () => {
  const unrelated = row('domain:elsewhere', '/other'); unrelated[3] = 'Unrelated meaning'
  const plan = registryCaptionPlan([field], table([unrelated, row()]))
  assert.deepEqual(plan[0].reference, ['domain:canon-context', '/field_characters_name'])
})
test('retains only the existing explicit protocol alias and rejects unrelated unregistered aliases or duplicate identities', () => {
  const protocol = { target: 'creativeRules', field: 'narrativePOV', labels: ['pov', '叙事视角'] }
  assert.deepEqual(registryCaptionPlan([protocol], table([])), [{ target: protocol.target, field: protocol.field, sourceHash: messageCatalogSourceHash('pov'), retained: 'machine-alias' }])
  assert.throws(() => registryCaptionPlan([{ ...protocol, target: 'other' }], table([])), /CONTEXT_MISSING/)
  assert.throws(() => registryCaptionPlan([field, field], table([row()])), /DUPLICATE/)
})

test('associates only first aliases in the actual registered declarations, not legacy aliases or unrelated lookalikes', () => {
  const source = "const unrelated = text('characters', 'name', ['名称']); export const FIELD_REGISTRY = [text('characters', 'name', ['名称', '旧名称'])]"
  const plan = registryCaptionPlan([field], table([row()])), origins = registryCaptionOrigins(source, plan)
  assert.equal(origins.length, 1)
  assert.equal(source.slice(origins[0].origin.start, origins[0].origin.end), "'名称'")
  assert.ok(origins[0].origin.start > source.indexOf('FIELD_REGISTRY'))
  assert.deepEqual(origins[0].reference, ['domain:canon-context', '/field_characters_name'])
})
test('resolves object and enum first-label origins while requiring a complete exact source identity', () => {
  const source = "const WORLDVIEW_GENERATABLE_FIELD_SPECS = [{target:'characters',field:'name',labels:['名称','别名']}]; const FIELD_REGISTRY = [enumeration('works','status',['draft'],['状态'])]"
  const status = {target: 'works', field: 'status', labels: ['状态']}
  const plan = registryCaptionPlan([field,status], table([row(),row('domain:canon-context','/field_works_status','状态')]))
  assert.equal(registryCaptionOrigins(source, plan).length, 2)
  assert.throws(() => registryCaptionOrigins(source.replace("'名称'", "'更改'"), plan), /ORIGIN_INVALID/)
  assert.throws(() => registryCaptionOrigins(source.replace("field:'name'", "field:'other'"), plan), /ORIGIN_MISSING/)
  assert.throws(() => registryCaptionOrigins(source + "; const STORY_CORE_GENERATABLE_FIELD_SPECS = [text('characters','name',['名称'])]", plan), /ORIGIN_INVALID/)
})

test('keeps the explicit identity of a direct master-table source caption', () => {
  const key = '/source_' + createHash('sha256').update('名称').digest('hex').slice(0, 24)
  const plan = registryCaptionPlan([field], table([row('domain:project-source', key)]))
  assert.deepEqual(plan[0].reference, ['domain:project-source', key])
  assert.equal(registryCaptionOrigins("const FIELD_REGISTRY = [text('characters','name',['名称'])]", plan).length, 1)
})
