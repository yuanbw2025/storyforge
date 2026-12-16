import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { providerModelCopyPlan, providerModelCopyModule, projectProviderModelCopy, PROVIDER_MODEL_COPY_CONSUMERS } from './project-provider-model-copy.mjs'

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
const file = 'src/lib/types/ai.ts'
const source = 'export const PROVIDER_MODELS = { demo: [{value:"same-id",label:"标签一",desc:"说明一"},{value:"same-id",label:"标签二",desc:"说明二"}] };'
/** @param {string} text @returns {TranslationTable} */
function tableFor(text) {
  const collected = collectRepositorySource({ table: { rows: [] }, includeEnglish: true,
    files: [{ path: file, area: 'application', status: 'text-scanned', han: findHan(text) }], readFile: () => text })
  return { version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'],
    rows: collected.rows.map((row, index) => [row[0], row[1], row[2] ?? ('测试文案 ' + index), row[3] ?? ('Translated copy ' + index), ...Array(4).fill('Translated copy ' + index)]) }
}

test('ordered duplicate IDs retain separate exact source fields and compile to separate readers', () => {
  const plan = providerModelCopyPlan(source, tableFor(source))
  assert.equal(plan.entries.length, 4)
  assert.deepEqual(plan.groups[0].models.map(m => [m.index, m.value]), [[0, 'same-id'], [1, 'same-id']])
  assert.equal(new Set(plan.entries.map(e => e.origin.start + ':' + e.origin.end)).size, 4)
  assert.equal(new Set(plan.entries.map(e => e.key)).size, 4)
  const module = providerModelCopyModule(plan)
  assert.match(module, /readonly ModelCopyReader\[\]/)
  assert.match(module, /findIndex\(option => option.value === model\)/)
  for (const entry of plan.entries) assert.ok(module.includes(JSON.stringify(entry.key)))
})

test('missing columns, changed copy, dynamic fields, spreads and unknown properties cannot be emitted', () => {
  const original = tableFor(source), missing = structuredClone(original)
  missing.rows[0][4] = null
  /** @type {[string, TranslationTable][]} */
  const cases = [
    [source, missing], [source.replace('说明一', '未归表的新说明'), original],
    [source.replace('label:"标签一"', 'label:compute()'), original],
    [source.replace('value:"same-id",label:"标签一"', '...external,value:"same-id",label:"标签一"'), original],
    [source.replace('desc:"说明一"', 'desc:"说明一",extra:"字段"'), original],
  ]
  for (const [text, table] of cases) assert.throws(() => providerModelCopyPlan(text, table))
})

test('proper product names are retained only at their reviewed canonical identities', () => {
  const text = 'export const PROVIDER_MODELS={gemini:[{value:"gemini-3.1-pro-preview",label:"Gemini 3.1 Pro (Preview)",desc:"说明"}]};'
  const plan = providerModelCopyPlan(text, tableFor(text))
  assert.equal(plan.identities.length, 1)
  assert.equal(plan.entries.length, 1)
  assert.match(providerModelCopyModule(plan), /return \{ label: canonicalLabel,/)
  assert.throws(() => providerModelCopyPlan(text.replace('Gemini 3.1 Pro (Preview)', 'Renamed brand'), tableFor(text)), /BRAND_IDENTITY_CHANGED/)
})

test('machine model identifiers remain exact while their display keys stay bound to unchanged copy', () => {
  const table = tableFor(source), changed = source.replaceAll('same-id', 'new/arbitrary-model')
  const plan = providerModelCopyPlan(changed, table)
  assert.deepEqual(plan.groups[0].models.map(m => m.value), ['new/arbitrary-model', 'new/arbitrary-model'])
  assert.deepEqual(plan.entries.map(e => e.key), providerModelCopyPlan(source, table).entries.map(e => e.key))
})

test('generator checks drift without overwriting and rejects new or changed canonical-data readers', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-model-copy-'))
  /** @param {string} file @param {string | Buffer} value */
  const put = (file, value) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), value) }
  try {
    put(file, source); put('i18n/translations.json', JSON.stringify(tableFor(source)))
    fs.mkdirSync(path.join(root, 'docs/roadmap'), { recursive: true })
    fs.mkdirSync(path.join(root, 'src/i18n'), { recursive: true })
    for (const reader of PROVIDER_MODEL_COPY_CONSUMERS) put(reader.path, fs.readFileSync(reader.path))
    assert.equal(projectProviderModelCopy(root, true).changed.length, 2)
    assert.equal(projectProviderModelCopy(root).changed.length, 0)
    const runtime = 'src/i18n/provider-model-copy.ts', modified = fs.readFileSync(path.join(root, runtime), 'utf8') + '\n// manual drift\n'
    put(runtime, modified)
    assert.ok(projectProviderModelCopy(root).changed.includes(runtime))
    assert.equal(fs.readFileSync(path.join(root, runtime), 'utf8'), modified)
    put('src/new-reader.ts', 'import {PROVIDER_MODELS} from "./lib/types/ai";')
    assert.throws(() => projectProviderModelCopy(root, true), /NEW_CONSUMER_REQUIRES_REVIEW/)
    assert.equal(fs.readFileSync(path.join(root, runtime), 'utf8'), modified)
    fs.unlinkSync(path.join(root, 'src/new-reader.ts'))
    const reader = PROVIDER_MODEL_COPY_CONSUMERS[0]
    put(reader.path, fs.readFileSync(reader.path, 'utf8') + '\n// changed reader\n')
    assert.throws(() => projectProviderModelCopy(root), /CONSUMER_REVIEW_REQUIRED/)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})
