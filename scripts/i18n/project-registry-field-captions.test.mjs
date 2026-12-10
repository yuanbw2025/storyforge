import assert from 'node:assert/strict'
import test from 'node:test'
import { registryCaptionPlan, registryCaptionModule } from './project-registry-field-captions.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'

const row = (catalog = 'domain:canon-context', key = '/field_characters_name', source = '名称') =>
  [catalog, key, source, 'Name', 'Nom', 'Name', 'Nome', 'Nombre']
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
