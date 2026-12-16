import assert from 'node:assert/strict'
import test from 'node:test'
import { registeredSourceLabelPlan, registeredSourceLabelModule } from './registered-source-labels.mjs'

const registry = `export const CONTEXT_SOURCES = [{key:'new',label:'资料'}, {key:'old',label:'原标签'}]`
const reader = `export function registeredContextSourceLabel(key) { switch(key) { case 'old': return t('oldLabel'); default: return fallback } }`
/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @type {TranslationRow} */
const row = ['domain:example', '/label', '资料', 'Material', 'Documents', 'Material', 'Materiale', 'Material']
/** @type {TranslationRow} */
const oldRow = ['domain:registered-context','/oldLabel','原标签','Old label','Ancien libellé','Alte Bezeichnung','Etichetta precedente','Etiqueta anterior']
/** @param {TranslationRow[]} rows */
const table = rows => ({version:1,columns:['catalog','key','zh-CN','en','fr','de','it','es'],rows:[...rows,oldRow]})

test('binds only canonical registry labels to existing master rows and preserves existing readers', () => {
  const entries = registeredSourceLabelPlan(registry, reader, table([row]))
  assert.deepEqual(entries.map(e => [e.sourceKey, Boolean(e.existingReader)]), [['new',false],['old',true]])
  assert.deepEqual(entries[0].reference, row.slice(0,2))
  const module = registeredSourceLabelModule(entries)
  assert.ok(module.includes(`readPreparedProjectCopy(locale).text("${entries[0].key}")`))
  assert.ok(!module.includes('资料')); assert.ok(!module.includes('原标签'))
})
test('rejects missing languages, ambiguous meanings and changed registry shapes', () => {
  /** @type {TranslationRow} */
  const other = [...row]; other[0] = 'domain:other'; other[3] = 'Different'
  assert.throws(() => registeredSourceLabelPlan(registry, reader, table([row, other])), /RESOURCE_AMBIGUOUS/)
  /** @type {TranslationRow} */
  const missing = [...row]; missing[5] = null
  assert.throws(() => registeredSourceLabelPlan(registry, reader, table([missing])), /RESOURCE_AMBIGUOUS/)
  assert.throws(() => registeredSourceLabelPlan(registry.replace("label:'资料'", 'label:dynamic'), reader, table([row])), /REGISTRY_SHAPE/)
  assert.throws(() => registeredSourceLabelPlan(registry.replace("key:'old'", "key:'new'"), reader, table([row])), /DUPLICATE/)
  assert.throws(() => registeredSourceLabelPlan(registry, reader.replace("case 'old'", "case 'removed'"), table([row])), /OBSOLETE_READER|RESOURCE_AMBIGUOUS/)
})
test('resolves a source-specific existing label without taking unrelated product wording', () => {
  /** @type {TranslationRow} */
  const preferred = [...row]; preferred[0] = 'domain:node-workspace'; preferred[1] = '/source_new'; preferred[3] = 'Source material'
  const plan = registeredSourceLabelPlan(registry, reader, table([row, preferred]))
  assert.deepEqual(plan[0].reference, preferred.slice(0,2))
})
