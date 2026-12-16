import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { LOCALES, SOURCE_COLLECTION_CATALOG } from './translation-table.mjs'
import { prepareSourceTranslationPlan, importSourceTranslationResults, validateSourceTranslationPlan, assertSourceTranslationEntry, sourceTranslationTextHashes } from './translate-source-table.mjs'

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./translate-source-table.mjs').CollectedTranslationRow} CollectedTranslationRow */
/** @typedef {import('./translate-source-table.mjs').TranslationPlan} TranslationPlan */
/** @typedef {import('./translate-source-table.mjs').TranslationResults} TranslationResults */
/** @typedef {import('./translate-source-table.mjs').SourceRoleReview} SourceRoleReview */

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {unknown} value @returns {string | undefined} */
const canonical = value => Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']'
  : value !== null && typeof value === 'object' ? '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(Reflect.get(value,key))).join(',') + '}'
    : JSON.stringify(value)
/** @param {TranslationPlan} plan */
function reidentifyPlan(plan) {
  /** @type {Record<string, unknown>} */
  const body = { ...plan }; delete body.id
  const encoded = canonical(body)
  assert.ok(encoded)
  plan.id = 'plan_' + sha(encoded)
  return plan
}
const originals = { chinese: '保存文件 {name}。', english: 'Retry the upload.' }
/** @type {Record<string, Record<string, string>>} */
const translations = {
  [originals.chinese]: { en: 'Save the file {name}.', fr: 'Enregistrer le fichier {name}.', de: 'Datei {name} speichern.', it: 'Salva il file {name}.', es: 'Guardar el archivo {name}.' },
  [originals.english]: { 'zh-CN': '重试上传。', fr: 'Réessayer le téléversement.', de: 'Upload erneut versuchen.', it: 'Riprova il caricamento.', es: 'Reintentar la carga.' },
}
/** @param {string} locale @param {string} source @param {Record<string, string>} [existing] @returns {CollectedTranslationRow} */
function row(locale, source, existing = {}) {
  return [SOURCE_COLLECTION_CATALOG, '/source_' + sha(source).slice(0, 24), ...LOCALES.map(target => target === locale ? source : existing[target] ?? null)]
}
/** @returns {TranslationTable} */
function fixture() {
  return { version: 1, columns: ['catalog', 'key', ...LOCALES], rows: [
    ['core', '/structured', ...LOCALES.map(() => ({ $plural: { other: '{count} items' } }))],
    row('zh-CN', originals.chinese, { fr: 'Traduction française conservée {name}.' }),
    row('en', originals.english, { es: 'Traducción existente conservada.' }),
  ] }
}
/** @param {TranslationPlan} plan */
function results(plan) {
  return { schema: 'storyforge.i18n.source-translation-results', version: 1, planId: plan.id,
    results: plan.tasks.map(task => ({ taskId: task.id, sourceHash: task.sourceHash,
      targetLocale: task.targetLocale, translation: translations[task.source][task.targetLocale] })) }
}
const script = fileURLToPath(new URL('./translate-source-table.mjs', import.meta.url))
/** @param {string[]} arguments_ */
const run = arguments_ => spawnSync(process.execPath, [script, ...arguments_], { encoding: 'utf8' })

test('the development registry guard rejects adoption, extra callers and cross-layer aliases', () => {
  /** @type {{version: number; bindingVersion: number; scope: string; offlineEvaluations: {caller: string}[];
   * limitedTransports: {allowedCallers: string[]}[]; entries: {entryId: string}[];
   * offlineDevelopment: {entryId: string; boundary: string; adoptAllowed: boolean; caller: string;
   * contract: string; transport: string; reason: string; allowedCallers?: string[]}[]}} */
  const registry = { version: 2, bindingVersion: 1, scope: 'formal-ai-execution-entry', offlineEvaluations: [], limitedTransports: [], entries: [],
    offlineDevelopment: [{ entryId: 'development.i18n.source-translation', boundary: 'development-only', adoptAllowed: false,
      caller: 'scripts/i18n/run-source-translation.mjs', contract: 'scripts/i18n/translate-source-table.mjs', transport: 'local-codex-subscription', reason: 'Only fixed project text translations.' }] }
  assert.ok(Object.isFrozen(assertSourceTranslationEntry(registry)))
  /** @type {((value: typeof registry) => unknown)[]} */
  const changes = [
    value => { value.offlineDevelopment[0].adoptAllowed = true },
    value => { value.offlineDevelopment[0].boundary = 'eval-only' },
    value => { value.offlineDevelopment[0].allowedCallers = ['extra'] },
    value => { value.offlineDevelopment[0].reason = ' ' },
    value => { value.offlineDevelopment[0].transport = 'configured-chat-text-v1' },
    value => value.offlineDevelopment.push(value.offlineDevelopment[0]),
    value => value.entries.push({ entryId: 'development.i18n.source-translation' }),
    value => value.offlineEvaluations.push({ caller: 'scripts/i18n/run-source-translation.mjs' }),
    value => value.limitedTransports.push({ allowedCallers: ['scripts/i18n/run-source-translation.mjs'] }),
  ]
  for (const change of changes) {
    const changed = structuredClone(registry); change(changed)
    assert.throws(() => assertSourceTranslationEntry(changed), /SOURCE_TRANSLATION_ENTRY_/)
  }
})

test('plans every missing source cell with stable identities, including Chinese for English originals', () => {
  const table = fixture(), prepared = prepareSourceTranslationPlan(table)
  assert.deepEqual(prepared, prepareSourceTranslationPlan(structuredClone(table)))
  assert.equal(prepared.plan.tasks.length, 8)
  assert.equal(prepared.plan.coverage.remainingCells, 0)
  assert.equal(prepared.receipt.status, 'pending')
  assert.deepEqual(prepared.plan.tasks.filter(task => task.sourceLocale === 'en').map(task => task.targetLocale), ['zh-CN', 'fr', 'de', 'it'])
  const otherOrder = structuredClone(table); otherOrder.rows.reverse()
  assert.deepEqual(prepareSourceTranslationPlan(otherOrder).plan.tasks, prepared.plan.tasks)
  const allFive = prepareSourceTranslationPlan({ ...table, rows: [row('zh-CN', originals.chinese)] })
  assert.equal(allFive.plan.batches.length, 1)
  assert.equal(allFive.plan.batches[0].taskIds.length, 5)
  assert.deepEqual(allFive.plan.tasks.map(task => task.targetLocale), ['en', 'fr', 'de', 'it', 'es'])
})

test('finite cell, batch and source budgets make omitted work explicit without splitting messages', () => {
  const table = fixture(), { plan } = prepareSourceTranslationPlan(table, { maxCellsPerBatch: 2, maxSourceCharactersPerBatch: 100, maxCells: 7, maxBatches: 2 })
  assert.equal(plan.tasks.length, 4)
  assert.equal(plan.coverage.remainingCells, 4)
  assert.equal(plan.batches.length, 2)
  for (const batch of plan.batches) { assert.ok(batch.taskIds.length <= 2); assert.ok(batch.sourceCharacters <= 100) }
  assert.ok(plan.tasks.every(task => Object.values(originals).includes(task.source)))
  const short = 'A short source.'
  let long = 'Long source ' + 'x'.repeat(200)
  for (let index = 0; sha(long) < sha(short) && index < 1000; index++) long += 'x'
  assert.ok(sha(short) < sha(long))
  const bounded = prepareSourceTranslationPlan({ ...table, rows: [row('en', short), row('en', long)] },
    { maxCellsPerBatch: 5, maxSourceCharactersPerBatch: 100, maxBatches: 1 })
  assert.equal(bounded.plan.tasks.length, 5)
  assert.ok(bounded.plan.tasks.every(task => task.source === short), 'unselected later batches must not block a finite run')
  const oversized = prepareSourceTranslationPlan(table, { maxSourceCharactersPerBatch: 2 })
  assert.equal(oversized.plan.tasks.length, 0)
  assert.equal(oversized.plan.coverage.remainingCells, 8)
  assert.equal(oversized.plan.coverage.deferredCells, 8)
  assert.ok(oversized.plan.deferred.every(entry => entry.codes.includes('SOURCE_MESSAGE_EXCEEDS_BATCH_BUDGET')))
  validateSourceTranslationPlan(oversized.plan)
  const mixed = prepareSourceTranslationPlan({ ...table, rows: [row('en', long), row('en', short)] },
    { maxSourceCharactersPerBatch: 100 })
  assert.equal(mixed.plan.tasks.length, 5)
  assert.ok(mixed.plan.tasks.every(task => task.source === short))
  assert.deepEqual(mixed.plan.deferred.map(entry => [entry.sourceHash, entry.targetLocales.length, entry.codes]),
    [[sha(long), 5, ['SOURCE_MESSAGE_EXCEEDS_BATCH_BUDGET']]])
  assert.equal(mixed.plan.coverage.remainingCells, 5)
  validateSourceTranslationPlan(mixed.plan)
  for (const options of [{ maxCells: 0 }, { maxBatches: -1 }, { maxCellsPerBatch: Infinity }, { maxSourceCharactersPerBatch: 2000001 }, { unknown: 1 }]) assert.throws(() => prepareSourceTranslationPlan(table, options), /Invalid/)
})

test('imports shuffled complete results while preserving existing translations and unrelated structured cells', () => {
  const table = fixture(), before = structuredClone(table), { plan } = prepareSourceTranslationPlan(table), result = results(plan)
  result.results.reverse()
  const current = structuredClone(table); current.rows.reverse()
  const edited = current.rows.find(item => item[0] === 'core')
  assert.ok(edited)
  edited[3] = { $plural: { other: 'Existing edited value {count}' } }
  const snapshot = structuredClone(current), imported = importSourceTranslationResults(current, plan, result)
  assert.deepEqual(table, before)
  assert.deepEqual(current, snapshot)
  assert.equal(imported.receipt.status, 'candidate-prepared')
  assert.equal(imported.receipt.importedCells, 8)
  assert.equal(imported.receipt.remainingCells, 0)
  assert.deepEqual(imported.table.rows.map(item => item.slice(0, 2)), current.rows.map(item => item.slice(0, 2)))
  assert.deepEqual(imported.table.rows.find(item => item[0] === 'core'), current.rows.find(item => item[0] === 'core'))
  for (const old of table.rows.filter(item => item[0] === SOURCE_COLLECTION_CATALOG)) {
    const after = imported.table.rows.find(item => item[1] === old[1])
    assert.ok(after)
    old.slice(2).forEach((value, index) => { if (value !== null) assert.equal(after[index + 2], value) })
  }
})

test('download filename imports require explicit source and translation bound role reviews', () => {
  const source = '开放设计草稿.json', table = { ...fixture(), rows: [row('zh-CN', source)] }
  const { plan } = prepareSourceTranslationPlan(table)
  /** @type {Record<string, string>} */
  const names = { en: 'Open design draft.json', fr: 'Brouillon de conception ouverte.json', de: 'Entwurf für offenes Design.json', it: 'Bozza di progettazione aperta.json', es: 'Borrador de diseño abierto.json' }
  const result = { schema: 'storyforge.i18n.source-translation-results', version: 1, planId: plan.id,
    results: plan.tasks.map(task => ({ taskId: task.id, sourceHash: task.sourceHash, targetLocale: task.targetLocale, translation: names[task.targetLocale] })) }
  const reviews = result.results.map(item => ({ taskId: item.taskId, sourceHash: item.sourceHash, translationHash: sha(item.translation),
    role: 'download-filename', sourceEvidence: { path: 'src/components/download.tsx', sha256: '1'.repeat(64), purpose: 'localized-download-filename' } }))
  assert.throws(() => importSourceTranslationResults(table, plan, result), /translation controls failed/)
  const imported = importSourceTranslationResults(table, plan, result, { reviewedSourceRoles: reviews })
  assert.equal(imported.receipt.importedCells, 5)
  assert.deepEqual(imported.receipt.reviewedSourceRoles, reviews)
  assert.deepEqual(table.rows[0].slice(3), [null, null, null, null, null])
  /** @type {((values: SourceRoleReview[]) => unknown)[]} */
  const mutations = [
    values => { values[0].sourceHash = '0'.repeat(64) },
    values => { values[0].translationHash = '0'.repeat(64) },
    values => { values[0].role = 'protocol-path' },
    values => { values[0].sourceEvidence.path = 'src/../private/file.ts' },
    values => { values[0].sourceEvidence.purpose = 'ordinary-message' },
    values => { values.push(values[0]) },
  ]
  for (const mutate of mutations) {
    const changed = structuredClone(reviews); mutate(changed)
    assert.throws(() => importSourceTranslationResults(table, plan, result, { reviewedSourceRoles: changed }), /reviewed filename/)
  }
  const changed = structuredClone(result); changed.results[0].translation = 'Different name.json'
  assert.throws(() => importSourceTranslationResults(table, plan, changed, { reviewedSourceRoles: reviews }), /reviewed filename/)
})

test('static preview filename reviews require their own purpose and exact preview consumer', () => {
  const source = '第三章 · 海水退去以后.md', table = { ...fixture(), rows: [row('zh-CN', source)] }
  const { plan } = prepareSourceTranslationPlan(table)
  /** @type {Record<string, string>} */
  const names = { en: 'Chapter Three · After the Tide Recedes.md', fr: 'Chapitre trois · Après le retrait de la mer.md', de: 'Kapitel drei · Nachdem das Meer zurückgewichen ist.md', it: 'Capitolo tre · Dopo il ritiro del mare.md', es: 'Capítulo tres · Después de la retirada del mar.md' }
  const result = { schema: 'storyforge.i18n.source-translation-results', version: 1, planId: plan.id,
    results: plan.tasks.map(task => ({ taskId: task.id, sourceHash: task.sourceHash, targetLocale: task.targetLocale, translation: names[task.targetLocale] })) }
  const reviews = result.results.map(item => ({ taskId: item.taskId, sourceHash: item.sourceHash, translationHash: sha(item.translation),
    role: 'preview-filename', sourceEvidence: { path: 'ui-preview/src/workspaces.tsx', sha256: '1'.repeat(64), purpose: 'localized-static-preview-filename' } }))
  assert.throws(() => importSourceTranslationResults(table, plan, result), /translation controls failed/)
  assert.equal(importSourceTranslationResults(table, plan, result, { reviewedSourceRoles: reviews }).receipt.importedCells, result.results.length)
  /** @type {((values: SourceRoleReview[]) => unknown)[]} */
  const mutations = [
    values => { values[0].sourceEvidence.path = 'src/works/saved-name.ts' },
    values => { values[0].sourceEvidence.path = 'ui-preview/src/../src/workspaces.tsx' },
    values => { values[0].sourceEvidence.purpose = 'localized-download-filename' },
    values => { values[0].role = 'download-filename' },
    values => { values[0].sourceHash = '0'.repeat(64) },
    values => { values[0].translationHash = '0'.repeat(64) },
  ]
  for (const mutate of mutations) {
    const changed = structuredClone(reviews); mutate(changed)
    assert.throws(() => importSourceTranslationResults(table, plan, result, { reviewedSourceRoles: changed }), /reviewed filename/)
  }
  assert.equal(table.rows[0][3], null)
})

test('documented examples require exact owner purpose and result-bound role evidence', () => {
  const examples = [
    ['documented-service-identities', 'website-docs/guides/qqbot.md', 'documented-discontinued-service-identities', '选择“故事熔炉bot”，搜索“故事”或“熔炉”。', 'Select “故事熔炉bot”; search “故事” or “熔炉”.'],
    ['import-filename', 'src/components/system/import/useImportDocumentPreparation.ts', 'localized-default-import-filename', '粘贴内容.txt', 'Pasted content.txt'],
    ['example-project-directory', 'docs/MEMORY-WORKSPACE-GUIDE.md', 'localized-illustrative-project-directory', '示例 `D:\\StoryForge\\我的小说\\`', 'Example `D:\\StoryForge\\My Novel\\`'],
    ['engineering-baseline-command-example', 'docs/ENGINEERING-QUALITY-STANDARD.md', 'localized-engineering-command-placeholders', '运行 `npm run check:engineering -- --capture-baseline /绝对路径/待审基线.json --report /绝对路径/实际结果.json`', 'Run `npm run check:engineering -- --capture-baseline /absolute-path/pending-baseline.json --report /absolute-path/actual-results.json`'],
    ['preview-document-description', 'ui-preview/src/workspaces.tsx', 'localized-static-preview-document-description', '旧稿.txt · 28,432 字', 'Old Draft.txt · 28,432 characters'],
  ]
  for (const [role, path, purpose, source, translation] of examples) {
    const table = { ...fixture(), rows: [row('zh-CN', source)] }, { plan } = prepareSourceTranslationPlan(table)
    assert.equal(plan.tasks.length, 5)
    const result = { schema: 'storyforge.i18n.source-translation-results', version: 1, planId: plan.id,
      results: plan.tasks.map(task => ({ taskId: task.id, sourceHash: task.sourceHash, targetLocale: task.targetLocale, translation })) }
    const reviews = result.results.map(item => ({ taskId: item.taskId, sourceHash: item.sourceHash, translationHash: sha(item.translation), role,
      sourceEvidence: { path, sha256: '1'.repeat(64), purpose } }))
    assert.throws(() => importSourceTranslationResults(table, plan, result), /translation controls failed/)
    assert.equal(importSourceTranslationResults(table, plan, result, { reviewedSourceRoles: reviews }).receipt.importedCells, 5)
    /** @type {((values: SourceRoleReview[]) => unknown)[]} */
    const mutations = [values => { values[0].sourceEvidence.path = 'src/saved-user-data.ts' },
      values => { values[0].sourceEvidence.purpose = 'ordinary-file-path' }, values => { values[0].translationHash = '0'.repeat(64) },
      values => { values[0].sourceHash = '0'.repeat(64) }, values => { values[0].role = 'download-filename' }]
    for (const mutate of mutations) {
      const changed = structuredClone(reviews); mutate(changed)
      assert.throws(() => importSourceTranslationResults(table, plan, result, { reviewedSourceRoles: changed }), /reviewed filename or example/)
    }
    assert.equal(table.rows[0][3], null)
  }
})

test('rejects incomplete, duplicate, unexpected and malformed results instead of applying a partial batch', () => {
  const table = fixture(), { plan } = prepareSourceTranslationPlan(table), before = structuredClone(table)
  /** @type {((value: TranslationResults) => unknown)[]} */
  const mutations = [
    value => value.results.pop(),
    value => value.results.push(value.results[0]),
    value => { value.results[0].taskId = 'task_unknown' },
    value => { value.results[0].sourceHash = '0'.repeat(64) },
    value => { value.results[0].targetLocale = 'unknown' },
    value => { value.results[0].translation = '' },
    value => { value.results[0].translation = { text: 'wrong type' } },
    value => Reflect.set(value.results[0], 'explanation', 'Unknown schema field'),
    value => Reflect.set(value, 'extra', true),
  ]
  for (const mutate of mutations) {
    const result = results(plan); mutate(result)
    assert.throws(() => importSourceTranslationResults(table, plan, result))
    assert.deepEqual(table, before)
  }
})

test('rejects drifted originals and refuses to overwrite a translation filled after preparation', () => {
  const table = fixture(), { plan } = prepareSourceTranslationPlan(table), result = results(plan)
  const changedSource = structuredClone(table)
  const index = changedSource.rows.findIndex(item => item[0] === SOURCE_COLLECTION_CATALOG && item[2] === originals.chinese)
  changedSource.rows[index] = row('zh-CN', '修改后的原文 {name}。')
  assert.throws(() => importSourceTranslationResults(changedSource, plan, result), /Source catalog changed/)
  const staleKey = structuredClone(table); staleKey.rows[index][2] = '修改后的原文 {name}。'
  assert.throws(() => importSourceTranslationResults(staleKey, plan, result), /Source key does not match/)
  const concurrent = structuredClone(table), task = plan.tasks[0]
  const concurrentRow = concurrent.rows.find(item => item[1] === task.key)
  assert.ok(concurrentRow)
  concurrentRow[LOCALES.indexOf(task.targetLocale) + 2] = 'Existing author-reviewed translation'
  const snapshot = structuredClone(concurrent)
  assert.throws(() => importSourceTranslationResults(concurrent, plan, result), /refusing to overwrite/)
  assert.deepEqual(concurrent, snapshot)
})

test('an English source stays authoritative after its Chinese cell is filled', () => {
  const table = fixture(); table.rows = [row('en', originals.english, { 'zh-CN': '已核对并保留的中文。' })]
  const { plan } = prepareSourceTranslationPlan(table)
  assert.ok(plan.tasks.every(task => task.sourceLocale === 'en' && task.source === originals.english))
  assert.ok(plan.tasks.every(task => task.targetLocale !== 'zh-CN'))
  const imported = importSourceTranslationResults(table, plan, results(plan))
  assert.equal(imported.table.rows[0][2], '已核对并保留的中文。')
})

test('an identical proper-name translation preserves the English source and remaining task identities', () => {
  const table = { ...fixture(), rows: [row('en', 'Alice')] }
  const original = prepareSourceTranslationPlan(table).plan
  const { plan } = prepareSourceTranslationPlan(table, { maxCells: 1, maxBatches: 1 })
  assert.equal(plan.tasks[0].targetLocale, 'zh-CN')
  const imported = importSourceTranslationResults(table, plan, {
    schema: 'storyforge.i18n.source-translation-results', version: 1, planId: plan.id,
    results: [{ taskId: plan.tasks[0].id, sourceHash: plan.tasks[0].sourceHash, targetLocale: 'zh-CN', translation: 'Alice' }],
  })
  const remaining = prepareSourceTranslationPlan(imported.table).plan
  assert.equal(remaining.sourceCatalogHash, original.sourceCatalogHash)
  assert.ok(remaining.tasks.every(task => task.sourceLocale === 'en' && task.source === 'Alice'))
  assert.deepEqual(remaining.tasks, original.tasks.filter(task => task.targetLocale !== 'zh-CN'))
  assert.deepEqual(imported.table.rows[0].slice(2, 4), ['Alice', 'Alice'])
})

test('bilingual helper identities preserve existing English and French translations', () => {
  const english = 'Existing reviewed English {name}.', french = 'Traduction française vérifiée {name}.'
  const bilingual = row('zh-CN', originals.chinese, { en: english, fr: french })
  bilingual[1] = '/source_' + sha(originals.chinese + '\0' + english).slice(0, 24)
  const table = { ...fixture(), rows: [bilingual] }, { plan } = prepareSourceTranslationPlan(table)
  assert.deepEqual(plan.tasks.map(task => task.targetLocale), ['de', 'it', 'es'])
  assert.ok(plan.tasks.every(task => task.sourceLocale === 'zh-CN' && task.source === originals.chinese))
  const imported = importSourceTranslationResults(table, plan, results(plan))
  assert.equal(imported.table.rows[0][3], english)
  assert.equal(imported.table.rows[0][4], french)
  const drifted = structuredClone(table); drifted.rows[0][3] = 'Changed bilingual witness {name}.'
  assert.throws(() => importSourceTranslationResults(drifted, plan, results(plan)), /Source key does not match/)
})

test('target control mismatches reject import, while unresolved originals remain explicit deferred work', () => {
  const table = fixture(), { plan } = prepareSourceTranslationPlan(table), result = results(plan)
  const changed = result.results.find(item => plan.tasks.find(task => task.id === item.taskId)?.source === originals.chinese)
  assert.ok(changed)
  changed.translation = 'The name slot was lost.'
  assert.throws(() => importSourceTranslationResults(table, plan, result), /translation controls failed/)
  const unresolved = { ...fixture(), rows: [row('en', 'Use `opaque` before starting.')] }, prepared = prepareSourceTranslationPlan(unresolved)
  assert.equal(prepared.plan.tasks.length, 0)
  assert.equal(prepared.plan.coverage.eligibleCells, 0)
  assert.equal(prepared.plan.coverage.deferredCells, 5)
  assert.equal(prepared.plan.coverage.remainingCells, 5)
  assert.ok(prepared.plan.deferred[0].codes.includes('INLINE_CODE_ROLE_UNRESOLVED'))
  assert.equal(validateSourceTranslationPlan(prepared.plan).size, 0)
  const reviewedResults = { schema: 'storyforge.i18n.source-translation-results', version: 1, planId: prepared.plan.id,
    results: prepared.plan.tasks.map(task => ({ taskId: task.id, sourceHash: task.sourceHash, targetLocale: task.targetLocale, translation: 'Use `opaque` before continuing.' })) }
  const unchanged = importSourceTranslationResults(unresolved, prepared.plan, reviewedResults)
  assert.deepEqual(unchanged.table, unresolved)
  assert.equal(unchanged.receipt.importedCells, 0)
  assert.equal(unchanged.receipt.remainingCells, 5)
  const invalidSource = prepareSourceTranslationPlan({ ...fixture(), rows: [row('en', 'An unclosed {slot message.')] })
  assert.equal(invalidSource.plan.tasks.length, 0)
  assert.ok(invalidSource.plan.deferred[0].codes.includes('MESSAGE_INVALID_BRACE'))
})

test('exact prior-attempt denials bind the plan without blocking whole target languages', () => {
  const policy = { schema: 'storyforge.i18n-translation-do-not-replay.v1', entries: [{ targetLocale: 'fr',
    sourceTextSha256: sha(originals.chinese.replaceAll('{', '{{').replaceAll('}', '}}')), attemptIds: ['prior-attempt'], forms: ['literal-braces-escaped'] }] }
  const allFrenchMissing = { ...fixture(), rows: [row('zh-CN', originals.chinese)] }
  const before = structuredClone(allFrenchMissing), protectedPlan = prepareSourceTranslationPlan(allFrenchMissing, { doNotReplay: policy }).plan
  assert.deepEqual(protectedPlan.coverage, { sourceRows: 1, missingCells: 5, eligibleCells: 4, deferredCells: 1, selectedCells: 4, remainingCells: 1 })
  assert.deepEqual(protectedPlan.deferred, [{ key: allFrenchMissing.rows[0][1], sourceLocale: 'zh-CN', sourceHash: sha(originals.chinese), targetLocales: ['fr'], codes: ['PRIOR_RESULT_NOT_REPLAYED'] }])
  assert.deepEqual(protectedPlan.tasks.map(task => task.targetLocale), ['en', 'de', 'it', 'es'])
  assert.equal(validateSourceTranslationPlan(protectedPlan, { doNotReplay: policy }).size, 4)
  const partial = importSourceTranslationResults(allFrenchMissing, protectedPlan, results(protectedPlan), { doNotReplay: policy })
  assert.equal(partial.table.rows[0][LOCALES.indexOf('fr') + 2], null)
  assert.equal(partial.receipt.remainingCells, 1)
  assert.deepEqual(allFrenchMissing, before)
  const table = fixture(), { plan } = prepareSourceTranslationPlan(table, { doNotReplay: policy })
  assert.ok(plan.tasks.some(task => task.targetLocale === 'fr' && task.source === originals.english))
  assert.ok(plan.tasks.some(task => task.targetLocale === 'zh-CN'))
  assert.equal(validateSourceTranslationPlan(plan, { doNotReplay: policy }).size, plan.tasks.length)
  assert.throws(() => validateSourceTranslationPlan(plan), /policy differs/)
  const changed = structuredClone(policy); changed.entries[0].attemptIds.push('new-attempt')
  assert.throws(() => importSourceTranslationResults(table, plan, results(plan), { doNotReplay: changed }), /policy differs/)
  const imported = importSourceTranslationResults(table, plan, results(plan), { doNotReplay: policy })
  assert.equal(imported.receipt.doNotReplayHash, plan.doNotReplayHash)
  const encoded = 'Use {{literal}} before starting.', decodedPolicy = { ...policy, entries: [{ ...policy.entries[0], sourceTextSha256: sha('Use {literal} before starting.') }] }
  assert.deepEqual(sourceTranslationTextHashes(encoded), [sha('Use {{literal}} before starting.'), sha('Use {{{{literal}}}} before starting.'), sha('Use {literal} before starting.')].sort())
  const decoded = prepareSourceTranslationPlan({ ...table, rows: [row('en', encoded)] }, { doNotReplay: decodedPolicy }).plan
  assert.deepEqual(decoded.deferred[0].targetLocales, ['fr'])
  assert.ok(decoded.tasks.every(task => task.targetLocale !== 'fr'))
  assert.equal(validateSourceTranslationPlan(decoded, { doNotReplay: decodedPolicy }).size, 4)
  const zhPolicy = { ...policy, entries: [{ ...policy.entries[0], targetLocale: 'zh-CN', sourceTextSha256: sha(originals.english) }] }
  const zhProtected = prepareSourceTranslationPlan(table, { doNotReplay: zhPolicy }).plan
  assert.deepEqual(zhProtected.deferred[0].targetLocales, ['zh-CN'])
  assert.ok(zhProtected.tasks.every(task => task.source !== originals.english || task.targetLocale !== 'zh-CN'))
  assert.ok(prepareSourceTranslationPlan({ ...table, rows: [row('en', 'A different upload message.')] }, { doNotReplay: zhPolicy }).plan.tasks.some(task => task.targetLocale === 'zh-CN'))
})

test('prior-result deferrals merge by source while only identical key-locale task intersections are rejected', () => {
  const table = { ...fixture(), rows: [row('zh-CN', originals.chinese)] }
  const policy = { schema: 'storyforge.i18n-translation-do-not-replay.v1', entries: ['fr', 'de'].map(targetLocale => ({ targetLocale,
    sourceTextSha256: sha(originals.chinese), attemptIds: ['prior-attempt'], forms: ['exact'] })) }
  const { plan } = prepareSourceTranslationPlan(table, { doNotReplay: policy, maxCells: 2, maxBatches: 1 })
  assert.equal(plan.deferred.length, 1)
  assert.deepEqual(plan.deferred[0].targetLocales, ['fr', 'de'])
  assert.deepEqual(plan.deferred[0].codes, ['PRIOR_RESULT_NOT_REPLAYED'])
  assert.deepEqual(plan.coverage, { sourceRows: 1, missingCells: 5, eligibleCells: 3, deferredCells: 2, selectedCells: 2, remainingCells: 3 })
  assert.deepEqual(plan.tasks.map(task => task.targetLocale), ['en', 'it'])
  assert.equal(validateSourceTranslationPlan(plan, { doNotReplay: policy }).size, 2)
  const overlap = structuredClone(plan); overlap.deferred[0].targetLocales[0] = 'en'
  assert.throws(() => validateSourceTranslationPlan(reidentifyPlan(overlap), { doNotReplay: policy }), /Invalid deferred source/)
  const duplicate = structuredClone(plan), second = structuredClone(duplicate.deferred[0])
  duplicate.deferred[0].targetLocales = ['fr']; second.targetLocales = ['de']; duplicate.deferred.push(second)
  assert.throws(() => validateSourceTranslationPlan(reidentifyPlan(duplicate), { doNotReplay: policy }), /Invalid deferred source/)
  const drifted = structuredClone(plan); drifted.deferred[0].sourceHash = '0'.repeat(64)
  assert.throws(() => validateSourceTranslationPlan(reidentifyPlan(drifted), { doNotReplay: policy }), /Invalid deferred source/)
  const unresolved = 'Use `opaque` before starting.'
  const unclear = prepareSourceTranslationPlan({ ...table, rows: [row('en', unresolved)] }, { doNotReplay: { ...policy,
    entries: [{ ...policy.entries[0], sourceTextSha256: sha(unresolved) }] } }).plan
  assert.equal(unclear.deferred.length, 1)
  assert.equal(unclear.deferred[0].targetLocales.length, 5)
  assert.ok(unclear.deferred[0].codes.includes('INLINE_CODE_ROLE_UNRESOLVED'))
  assert.equal(unclear.tasks.length, 0)
})

test('manually selecting a protected prior-result cell still rejects execution validation and import', () => {
  const table = { ...fixture(), rows: [row('zh-CN', originals.chinese)] }
  const policy = { schema: 'storyforge.i18n-translation-do-not-replay.v1', entries: [{ targetLocale: 'fr',
    sourceTextSha256: sha(originals.chinese), attemptIds: ['prior-attempt'], forms: ['exact'] }] }
  const protectedPlan = prepareSourceTranslationPlan(table, { doNotReplay: policy }).plan
  const forged = prepareSourceTranslationPlan(table).plan
  forged.doNotReplayHash = protectedPlan.doNotReplayHash
  reidentifyPlan(forged)
  assert.throws(() => validateSourceTranslationPlan(forged, { doNotReplay: policy }), /Do-not-replay policy rejects selected task/)
  const snapshot = structuredClone(table)
  assert.throws(() => importSourceTranslationResults(table, forged, results(forged), { doNotReplay: policy }), /Do-not-replay policy rejects selected task/)
  assert.deepEqual(table, snapshot)
})

test('CLI prepares external tasks and receipts, then emits only an atomic external candidate', () => {
  const temporary = mkdtempSync(path.join(tmpdir(), 'storyforge-source-translation-'))
  try {
    const tableFile = path.join(temporary, 'table.json'), output = path.join(temporary, 'tasks'), candidate = path.join(temporary, 'candidate.json')
    const original = JSON.stringify(fixture(), null, 2) + '\n'; writeFileSync(tableFile, original)
    const prepared = run(['prepare', '--table', tableFile, '--out-dir', output, '--max-cells', '5', '--max-batches', '1'])
    assert.equal(prepared.status, 0, prepared.stderr)
    const planFile = path.join(output, 'plan.json'), plan = JSON.parse(readFileSync(planFile, 'utf8'))
    assert.equal(JSON.parse(readFileSync(path.join(output, 'pending-receipt.json'), 'utf8')).status, 'pending')
    assert.equal(plan.tasks.length, 5)
    const resultFile = path.join(temporary, 'results.json'), result = results(plan); result.results.reverse()
    writeFileSync(resultFile, JSON.stringify(result))
    const imported = run(['import', '--table', tableFile, '--plan', planFile, '--results', resultFile, '--out', candidate])
    assert.equal(imported.status, 0, imported.stderr)
    assert.equal(JSON.parse(readFileSync(candidate + '.receipt.json', 'utf8')).importedCells, 5)
    assert.equal(readFileSync(tableFile, 'utf8'), original)
    writeFileSync(candidate, 'Existing candidate artifact')
    assert.equal(run(['import', '--table', tableFile, '--plan', planFile, '--results', resultFile, '--out', candidate]).status, 1)
    assert.equal(readFileSync(candidate, 'utf8'), 'Existing candidate artifact')
    const blocked = path.join(temporary, 'blocked.json')
    writeFileSync(blocked + '.receipt.json', 'Existing receipt artifact')
    assert.equal(run(['import', '--table', tableFile, '--plan', planFile, '--results', resultFile, '--out', blocked]).status, 1)
    assert.equal(existsSync(blocked), false)
    assert.equal(readFileSync(blocked + '.receipt.json', 'utf8'), 'Existing receipt artifact')
    result.results.pop(); writeFileSync(resultFile, JSON.stringify(result))
    const rejected = path.join(temporary, 'rejected.json')
    assert.equal(run(['import', '--table', tableFile, '--plan', planFile, '--results', resultFile, '--out', rejected]).status, 1)
    assert.equal(existsSync(rejected), false)
    assert.equal(existsSync(rejected + '.receipt.json'), false)
    const inside = path.resolve(path.dirname(script), 'must-not-write-offline-translation-tasks')
    assert.equal(run(['prepare', '--table', tableFile, '--out-dir', inside]).status, 1)
    assert.equal(existsSync(inside), false)
  } finally { rmSync(temporary, { recursive: true, force: true }) }
})
