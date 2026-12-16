import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { LOCALES, SOURCE_COLLECTION_CATALOG } from './translation-table.mjs'
import { inspectSourceMessage, validateSourceTranslation } from './translation-controls.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {{catalog: string; key: string; sourceLocale: string; sourceHash: string; targetLocale: string; source: string}} SourceCell */
/** @typedef {SourceCell & {id: string}} TranslationTask */
/** @typedef {{id: string; taskIds: string[]; sourceCharacters: number}} TranslationBatch */
/** @typedef {{maxCellsPerBatch?: number; maxSourceCharactersPerBatch?: number; maxCells?: number | null; maxBatches?: number | null}} LimitOptions */
/** @typedef {LimitOptions & {doNotReplay?: unknown}} PlanOptions */
/** @typedef {{doNotReplay?: unknown}} ReplayOptions */
/** @typedef {ReturnType<typeof prepareSourceTranslationPlan>['plan']} TranslationPlan */
/** @typedef {{taskId: string; sourceHash: string; targetLocale: string; translation: unknown}} TranslationResultRow */
/** @typedef {{schema: string; version: number; planId: string; results: TranslationResultRow[]}} TranslationResults */
/** @typedef {{taskId: string; sourceHash: string; translationHash: string; role: string;
 * sourceEvidence: {path: string; sha256: string; purpose: string}}} SourceRoleReview */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const schemas = {
  plan: 'storyforge.i18n.source-translation-plan',
  results: 'storyforge.i18n.source-translation-results',
  receipt: 'storyforge.i18n.source-translation-receipt',
}
const columns = ['catalog', 'key', ...LOCALES]
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {unknown} value @returns {value is Record<string, unknown>} */
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
/** @param {unknown} value @returns {string | undefined} */
const canonical = value => Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']'
  : object(value) ? '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
    : JSON.stringify(value)
/** @param {unknown} value */
const digest = value => {
  const serialized = canonical(value)
  if (serialized === undefined) fail('Cannot hash absent translation data')
  return sha(serialized)
}
/** @param {string} message @returns {never} */
function fail(message) { throw Error(message) }
/** @param {unknown} value @param {string[]} keys @param {string} label
 * @returns {asserts value is Record<string, unknown>} */
function exact(value, keys, label) {
  if (!object(value) || !isDeepStrictEqual(Object.keys(value).sort(), [...keys].sort())) fail('Invalid ' + label + ' schema')
}
/** @param {number | null} value @param {number} maximum @param {string} label */
const positive = (value, maximum, label, optional = false) => {
  if (optional && value === null) return
  if (value === null || !Number.isSafeInteger(value) || value < 1 || value > maximum) fail('Invalid ' + label)
}
/** @param {SourceCell} task */
const taskId = task => 'task_' + digest([task.catalog, task.key, task.sourceHash, task.sourceLocale, task.targetLocale])
/** @param {string[]} tasks */
const batchId = tasks => 'batch_' + digest(tasks)
/** @param {object} plan */
const planId = plan => {
  /** @type {Record<string, unknown>} */
  const body = { ...plan }
  delete body.id
  return 'plan_' + digest(body)
}

/** A development translation tool has no authoring/adoption authority. @param {unknown} registry */
export function assertSourceTranslationEntry(registry) {
  const entryId = 'development.i18n.source-translation', caller = 'scripts/i18n/run-source-translation.mjs'
  if (!object(registry) || registry.version !== 2 || registry.bindingVersion !== 1 || registry.scope !== 'formal-ai-execution-entry'
    || !Array.isArray(registry.offlineDevelopment) || registry.offlineDevelopment.some(entry => entry == null)) fail('SOURCE_TRANSLATION_ENTRY_REGISTRY_INVALID')
  const entries = registry.offlineDevelopment.filter(entry => object(entry) && entry.entryId === entryId)
  if (entries.length !== 1) fail('SOURCE_TRANSLATION_ENTRY_REGISTRY_INVALID')
  const entry = entries[0]
  if (!object(entry) || !isDeepStrictEqual(Object.keys(entry).sort(), ['entryId', 'boundary', 'adoptAllowed', 'caller', 'contract', 'transport', 'reason'].sort())
    || entry.entryId !== entryId || entry.boundary !== 'development-only' || entry.adoptAllowed !== false || entry.caller !== caller
    || entry.contract !== 'scripts/i18n/translate-source-table.mjs' || entry.transport !== 'local-codex-subscription'
    || typeof entry.reason !== 'string' || !entry.reason.trim()) fail('SOURCE_TRANSLATION_ENTRY_INVALID')
  for (const [layer, entries] of Object.entries(registry)) if (layer !== 'offlineDevelopment' && Array.isArray(entries)) {
    if (entries.some(other => object(other) && (other.entryId === entryId || other.caller === caller || Array.isArray(other.allowedCallers) && other.allowedCallers.includes(caller)))) fail('SOURCE_TRANSLATION_ENTRY_CROSS_LAYER_COLLISION')
  }
  return Object.freeze({ ...entry })
}

/** Configured API translation has the same project-only, non-adopting boundary. @param {unknown} registry */
export function assertConfiguredSourceTranslationEntry(registry) {
  const entryId = 'development.i18n.configured-source-translation'
  const caller = 'scripts/i18n/run-configured-source-translation.mjs'
  if (!object(registry) || !Array.isArray(registry.offlineDevelopment)
    || registry.offlineDevelopment.some(entry => entry == null)) fail('CONFIGURED_TRANSLATION_ENTRY_INVALID')
  const entries = registry.offlineDevelopment.filter(entry => object(entry) && entry.entryId === entryId)
  if (entries.length !== 1) fail('CONFIGURED_TRANSLATION_ENTRY_INVALID')
  const entry = entries[0]
  exact(entry, ['entryId', 'boundary', 'adoptAllowed', 'caller', 'contract', 'transport', 'reason'], 'configured translation entry')
  if (registry.version !== 2 || registry.bindingVersion !== 1 || registry.scope !== 'formal-ai-execution-entry'
    || entry.boundary !== 'development-only' || entry.adoptAllowed !== false || entry.caller !== caller
    || entry.contract !== 'scripts/i18n/translate-source-table.mjs' || entry.transport !== 'configured-chat-text-v1'
    || typeof entry.reason !== 'string' || !entry.reason.trim()) fail('CONFIGURED_TRANSLATION_ENTRY_INVALID')
  for (const [layer, values] of Object.entries(registry)) if (layer !== 'offlineDevelopment' && Array.isArray(values)) {
    if (values.some(other => {
      if (!object(other)) return false
      const allowed = other.allowedCallers
      if (allowed != null && !Array.isArray(allowed) && typeof allowed !== 'string') fail('CONFIGURED_TRANSLATION_ENTRY_INVALID')
      return other.entryId === entryId || other.caller === caller || Boolean(allowed?.includes(caller))
    })) fail('CONFIGURED_TRANSLATION_ENTRY_COLLISION')
  }
  return Object.freeze({ ...entry })
}

/** @typedef {[catalog: string, key: string, ...cells: (string | null)[]]} CollectedTranslationRow */
/** @typedef {{key: string; sourceLocale: string; source: string; sourceHash: string; row: CollectedTranslationRow}} CollectedSourceResource */
/** @param {import('./translation-table.mjs').TranslationTable} table @returns {CollectedSourceResource[]} */
function sourceRows(table) {
  exact(table, ['version', 'columns', 'rows'], 'translation table')
  if (table.version !== 1 || !isDeepStrictEqual(table.columns, columns) || !Array.isArray(table.rows)) fail('Invalid translation table header')
  const identities = new Set(), sources = []
  for (const row of table.rows) {
    if (!Array.isArray(row) || row.length !== columns.length || typeof row[0] !== 'string' || typeof row[1] !== 'string') fail('Invalid translation table row')
    const identity = row[0] + '\0' + row[1]
    if (identities.has(identity)) fail('Duplicate translation table row: ' + row[0] + row[1])
    identities.add(identity)
    if (row[0] !== SOURCE_COLLECTION_CATALOG) continue
    if (!/^\/source_[a-f0-9]{24}$/.test(row[1]) || row.slice(2).some(/** @param {unknown} value */ value => value !== null && (typeof value !== 'string' || !value.trim()))) fail('Invalid collected source row: ' + row[1])
    // The collector's content-addressed key identifies the original column even
    // after an English original receives a Chinese translation.
    const matchingLocales = ['zh-CN', 'en'].filter(locale => {
      const value = row[LOCALES.indexOf(locale) + 2]
      return typeof value === 'string' && row[1] === '/source_' + sha(value).slice(0, 24)
    })
    // The collector puts every non-Han original in en. Use that invariant only
    // when identical translated text makes both columns match the source key.
    let sourceLocale = matchingLocales.length === 2 && typeof row[2] === 'string' && !/\p{Script=Han}/u.test(row[2]) ? 'en' : matchingLocales[0]
    // Existing bilingual helpers have a key over their already reviewed pair.
    // Both cells remain witnesses; only their other missing columns are tasks.
    if (!sourceLocale && typeof row[2] === 'string' && typeof row[3] === 'string'
      && row[1] === '/source_' + sha(row[2] + '\0' + row[3]).slice(0, 24)) sourceLocale = 'zh-CN'
    if (!sourceLocale) fail('Source key does not match its Chinese or English original: ' + row[1])
    const source = row[LOCALES.indexOf(sourceLocale) + 2]
    if (typeof source !== 'string') fail('Invalid collected source row: ' + row[1])
    sources.push({ key: row[1], sourceLocale, source, sourceHash: sha(source), row: /** @type {CollectedTranslationRow} */ (row) })
  }
  return sources.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
}

/** @param {CollectedSourceResource[]} sources */
const sourceCatalogHash = sources => digest(sources.map(({ key, sourceLocale, sourceHash }) => ({ key, sourceLocale, sourceHash })))

/** Share the collector's original-column and bilingual-pair identities with
 * resource projection; callers must not infer the source from a filled column.
 * @param {import('./translation-table.mjs').TranslationTable} table */
export function sourceTranslationRows(table) {
  return sourceRows(table)
}

/** @param {unknown} value @returns {{hash: string | null; denied: Set<string>}} */
function replayPolicy(value) {
  if (value === null || value === undefined) return { hash: null, denied: new Set() }
  if (!object(value) || value.schema !== 'storyforge.i18n-translation-do-not-replay.v1' || !Array.isArray(value.entries)) fail('Invalid do-not-replay policy schema')
  const denied = new Set()
  for (const entry of value.entries) {
    exact(entry, ['targetLocale', 'sourceTextSha256', 'attemptIds', 'forms'], 'do-not-replay entry')
    if (typeof entry.targetLocale !== 'string' || !LOCALES.includes(entry.targetLocale)
      || typeof entry.sourceTextSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sourceTextSha256)
      || !Array.isArray(entry.attemptIds) || entry.attemptIds.some(item => typeof item !== 'string' || !item)
      || !Array.isArray(entry.forms) || entry.forms.some(item => typeof item !== 'string' || !item)) fail('Invalid do-not-replay entry')
    denied.add(entry.targetLocale + '\0' + entry.sourceTextSha256)
  }
  return { hash: digest(value), denied }
}

/** Exact, literal-brace and decoded aliases share prior-attempt protection. @param {unknown} source */
export function sourceTranslationTextHashes(source) {
  if (typeof source !== 'string') fail('Source alias hashing requires a string')
  const forms = new Set([source, source.replaceAll('{', '{{').replaceAll('}', '}}')])
  try {
    const params = Object.fromEntries(messageParameters(source).map(name => [name, '{' + name + '}']))
    forms.add(formatMessage('zh-CN', 'legacy-source', source, params))
  } catch { /* Unknown template syntax retains its exact and escaped forms. */ }
  return [...new Set([...forms].map(sha))].sort()
}

/** @param {Iterable<TranslationTask>} tasks @param {ReturnType<typeof replayPolicy>} policy */
function assertNotReplayed(tasks, policy) {
  if (!policy.denied.size) return
  for (const task of tasks) if (sourceTranslationTextHashes(task.source).some(hash => policy.denied.has(task.targetLocale + '\0' + hash))) fail('Do-not-replay policy rejects selected task: ' + task.id + ':' + task.targetLocale)
}

/** @param {LimitOptions} [options] */
function readLimits(options = {}) {
  exact(options, Object.keys(options).filter(key => ['maxCellsPerBatch', 'maxSourceCharactersPerBatch', 'maxCells', 'maxBatches'].includes(key)), 'plan options')
  const limits = { maxCellsPerBatch: options.maxCellsPerBatch ?? 50,
    maxSourceCharactersPerBatch: options.maxSourceCharactersPerBatch ?? 60000,
    maxCells: options.maxCells ?? null, maxBatches: options.maxBatches ?? null }
  positive(limits.maxCellsPerBatch, 500, 'maxCellsPerBatch')
  positive(limits.maxSourceCharactersPerBatch, 2000000, 'maxSourceCharactersPerBatch')
  positive(limits.maxCells, 1000000, 'maxCells', true)
  positive(limits.maxBatches, 100000, 'maxBatches', true)
  return limits
}

/** Plan only missing source-catalog cells. No model call or runtime projection.
 * @param {TranslationTable} table @param {PlanOptions} [options] */
export function prepareSourceTranslationPlan(table, options = {}) {
  if (!object(options)) fail('Invalid plan options schema')
  const { doNotReplay = null, ...limitOptions } = options
  const sources = sourceRows(table), limits = readLimits(limitOptions), policy = replayPolicy(doNotReplay), deferred = []
  /** @type {TranslationTask[]} */
  const allTasks = []
  let missingCells = 0
  for (const { key, sourceLocale, source, sourceHash, row } of sources) {
    const targetLocales = LOCALES.filter((_, index) => row[index + 2] === null)
    missingCells += targetLocales.length
    if (!targetLocales.length) continue
    const inspection = inspectSourceMessage(source)
    if (inspection.errors.length || inspection.reviewRequired) {
      deferred.push({ key, sourceLocale, sourceHash, targetLocales, codes: [...new Set([...inspection.errors, ...inspection.reviews].map(issue => issue.code))].sort() })
      continue
    }
    if (source.length > limits.maxSourceCharactersPerBatch) {
      deferred.push({ key, sourceLocale, sourceHash, targetLocales, codes: ['SOURCE_MESSAGE_EXCEEDS_BATCH_BUDGET'] })
      continue
    }
    const hashes = policy.denied.size ? sourceTranslationTextHashes(source) : []
    const protectedLocales = targetLocales.filter(locale => hashes.some(hash => policy.denied.has(locale + '\0' + hash)))
    if (protectedLocales.length) deferred.push({ key, sourceLocale, sourceHash, targetLocales: protectedLocales, codes: ['PRIOR_RESULT_NOT_REPLAYED'] })
    for (const targetLocale of targetLocales) {
      if (protectedLocales.includes(targetLocale)) continue
      const task = { catalog: SOURCE_COLLECTION_CATALOG, key, sourceLocale, sourceHash, targetLocale, source }
      allTasks.push({ id: taskId(task), ...task })
    }
  }
  const selected = limits.maxCells === null ? allTasks : allTasks.slice(0, limits.maxCells)
  /** @type {TranslationBatch[]} */
  const batches = []
  /** @type {string[]} */
  let current = []
  let characters = 0
  function flush() {
    if (!current.length) return
    batches.push({ id: batchId(current), taskIds: current, sourceCharacters: characters })
    current = []; characters = 0
  }
  groups: for (let index = 0; index < selected.length;) {
    if (limits.maxBatches !== null && batches.length >= limits.maxBatches) break
    const first = selected[index], group = []
    while (index < selected.length && selected[index].key === first.key) group.push(selected[index++])
    const groupCharacters = group.reduce((sum, task) => sum + task.source.length, 0)
    // Keep all missing languages of one message together when that fits. A
    // source cell itself is never split, truncated or sent as partial prose.
    if (current.length + group.length > limits.maxCellsPerBatch || characters + groupCharacters > limits.maxSourceCharactersPerBatch) flush()
    if (limits.maxBatches !== null && batches.length >= limits.maxBatches) break
    for (const task of group) {
      if (current.length >= limits.maxCellsPerBatch || characters + task.source.length > limits.maxSourceCharactersPerBatch) {
        flush()
        if (limits.maxBatches !== null && batches.length >= limits.maxBatches) break groups
      }
      current.push(task.id); characters += task.source.length
    }
  }
  flush()
  const chosenBatches = limits.maxBatches === null ? batches : batches.slice(0, limits.maxBatches)
  const chosen = new Set(chosenBatches.flatMap(batch => batch.taskIds))
  const tasks = selected.filter(task => chosen.has(task.id))
  assertNotReplayed(tasks, policy)
  const body = { schema: schemas.plan, version: 1, catalog: SOURCE_COLLECTION_CATALOG, locales: [...LOCALES],
    characterUnit: 'utf16-code-units', sourceCatalogHash: sourceCatalogHash(sources), preparedTableHash: digest(table), doNotReplayHash: policy.hash, limits,
    coverage: { sourceRows: sources.length, missingCells, eligibleCells: allTasks.length,
      deferredCells: missingCells - allTasks.length, selectedCells: tasks.length, remainingCells: missingCells - tasks.length },
    deferred, tasks, batches: chosenBatches }
  const plan = { ...body, id: planId(body) }
  const receipt = { schema: schemas.receipt, version: 1, status: 'pending', planId: plan.id,
    sourceCatalogHash: plan.sourceCatalogHash, doNotReplayHash: plan.doNotReplayHash, coverage: { ...plan.coverage },
    batches: plan.batches.map(batch => ({ batchId: batch.id, status: 'pending', taskIds: [...batch.taskIds] })) }
  return { plan, receipt }
}

/** @param {TranslationPlan} plan */
function validatePlanShape(plan) {
  exact(plan, ['schema', 'version', 'catalog', 'locales', 'characterUnit', 'sourceCatalogHash', 'preparedTableHash', 'doNotReplayHash', 'limits', 'coverage', 'deferred', 'tasks', 'batches', 'id'], 'translation plan')
  if (plan.schema !== schemas.plan || plan.version !== 1 || plan.catalog !== SOURCE_COLLECTION_CATALOG
    || !isDeepStrictEqual(plan.locales, LOCALES) || plan.characterUnit !== 'utf16-code-units'
    || !/^[a-f0-9]{64}$/.test(plan.sourceCatalogHash) || !/^[a-f0-9]{64}$/.test(plan.preparedTableHash)
    || plan.doNotReplayHash !== null && !/^[a-f0-9]{64}$/.test(plan.doNotReplayHash)
    || !Array.isArray(plan.deferred) || !Array.isArray(plan.tasks) || !Array.isArray(plan.batches) || plan.id !== planId(plan)) fail('Invalid translation plan identity')
  exact(plan.limits, ['maxCellsPerBatch', 'maxSourceCharactersPerBatch', 'maxCells', 'maxBatches'], 'plan limits')
  const limits = readLimits(plan.limits)
  exact(plan.coverage, ['sourceRows', 'missingCells', 'eligibleCells', 'deferredCells', 'selectedCells', 'remainingCells'], 'plan coverage')
  if (Object.values(plan.coverage).some(value => !Number.isSafeInteger(value) || value < 0)
    || plan.coverage.selectedCells !== plan.tasks.length || plan.coverage.remainingCells !== plan.coverage.missingCells - plan.tasks.length
    || plan.coverage.eligibleCells !== plan.coverage.missingCells - plan.coverage.deferredCells || plan.tasks.length > plan.coverage.eligibleCells
    || limits.maxCells !== null && plan.tasks.length > limits.maxCells
    || limits.maxBatches !== null && plan.batches.length > limits.maxBatches) fail('Invalid translation plan coverage')
  /** @type {Map<string, TranslationTask>} */
  const tasks = new Map()
  const inspectedSources = new Set()
  for (const task of plan.tasks) {
    exact(task, ['id', 'catalog', 'key', 'sourceLocale', 'sourceHash', 'targetLocale', 'source'], 'translation task')
    if (task.catalog !== SOURCE_COLLECTION_CATALOG || !['zh-CN', 'en'].includes(task.sourceLocale)
      || !LOCALES.includes(task.targetLocale) || task.sourceLocale === task.targetLocale || typeof task.source !== 'string' || !task.source.trim()
      || task.sourceHash !== sha(task.source) || !/^\/source_[a-f0-9]{24}$/.test(task.key)
      || task.id !== taskId(task) || tasks.has(task.id)) fail('Invalid or duplicate translation task')
    tasks.set(task.id, task)
    if (!inspectedSources.has(task.sourceHash)) {
      const inspection = inspectSourceMessage(task.source)
      if (inspection.errors.length || inspection.reviewRequired) fail('Translation task source controls require review: ' + task.key)
      inspectedSources.add(task.sourceHash)
    }
  }
  const deferredKeys = new Set(), taskCells = new Set([...tasks.values()].map(task => task.key + '\0' + task.targetLocale))
  const taskSources = new Map([...tasks.values()].map(task => [task.key, task]))
  let deferredCells = 0
  for (const entry of plan.deferred) {
    exact(entry, ['key', 'sourceLocale', 'sourceHash', 'targetLocales', 'codes'], 'deferred source')
    const taskSource = taskSources.get(entry.key)
    if (!/^\/source_[a-f0-9]{24}$/.test(entry.key) || !['zh-CN', 'en'].includes(entry.sourceLocale) || !/^[a-f0-9]{64}$/.test(entry.sourceHash)
      || deferredKeys.has(entry.key) || !Array.isArray(entry.targetLocales) || !entry.targetLocales.length || new Set(entry.targetLocales).size !== entry.targetLocales.length
      || entry.targetLocales.some(/** @param {string} locale */ locale => !LOCALES.includes(locale) || locale === entry.sourceLocale)
      || !Array.isArray(entry.codes) || !entry.codes.length || entry.codes.some(code => typeof code !== 'string' || !code)
      || entry.targetLocales.some(/** @param {string} locale */ locale => taskCells.has(entry.key + '\0' + locale))
      || taskSource && (taskSource.sourceLocale !== entry.sourceLocale || taskSource.sourceHash !== entry.sourceHash)) fail('Invalid deferred source')
    deferredKeys.add(entry.key); deferredCells += entry.targetLocales.length
  }
  if (deferredCells !== plan.coverage.deferredCells) fail('Deferred source coverage mismatch')
  const ordered = []
  for (const batch of plan.batches) {
    exact(batch, ['id', 'taskIds', 'sourceCharacters'], 'translation batch')
    if (!Array.isArray(batch.taskIds) || !batch.taskIds.length || batch.taskIds.some(id => !tasks.has(id))
      || batch.id !== batchId(batch.taskIds) || batch.taskIds.length > limits.maxCellsPerBatch
      || batch.sourceCharacters !== batch.taskIds.reduce((sum, id) => sum + (tasks.get(id)?.source.length ?? 0), 0)
      || batch.sourceCharacters > limits.maxSourceCharactersPerBatch) fail('Invalid translation batch or exceeded limit')
    ordered.push(...batch.taskIds)
  }
  if (!isDeepStrictEqual(ordered, plan.tasks.map(task => task.id))) fail('Translation batches do not cover each selected task exactly once')
  return tasks
}

/** The offline plan and a caller executing it share one deterministic gate.
 * @param {TranslationPlan} plan @param {ReplayOptions} [options] */
export function validateSourceTranslationPlan(plan, options = {}) {
  exact(options, Object.keys(options).filter(key => key === 'doNotReplay'), 'plan validation options')
  const tasks = validatePlanShape(plan), policy = replayPolicy(options.doNotReplay)
  if (plan.doNotReplayHash !== policy.hash) fail('Do-not-replay policy differs from the prepared plan')
  assertNotReplayed(tasks.values(), policy)
  return tasks
}

/** Every selected task must pass before a candidate table is constructed.
 * @param {TranslationTable} table @param {TranslationPlan} plan @param {TranslationResults} result
 * @param {ReplayOptions & {reviewedSourceRoles?: SourceRoleReview[]}} [options] */
export function importSourceTranslationResults(table, plan, result, options = {}) {
  const { reviewedSourceRoles = [], ...planOptions } = options
  if (!Array.isArray(reviewedSourceRoles)) fail('Invalid reviewed source roles')
  const sources = sourceRows(table), tasks = validateSourceTranslationPlan(plan, planOptions)
  if (plan.sourceCatalogHash !== sourceCatalogHash(sources) || plan.coverage.sourceRows !== sources.length) fail('Source catalog changed after preparation')
  exact(result, ['schema', 'version', 'planId', 'results'], 'translation results')
  if (result.schema !== schemas.results || result.version !== 1 || result.planId !== plan.id || !Array.isArray(result.results)) fail('Invalid translation results identity')
  /** @type {Map<string, TranslationResultRow>} */
  const received = new Map()
  for (const item of result.results) {
    exact(item, ['taskId', 'sourceHash', 'targetLocale', 'translation'], 'translation result item')
    if (typeof item.taskId !== 'string' || received.has(item.taskId) || !tasks.has(item.taskId)) fail('Unknown or duplicate result task: ' + item.taskId)
    received.set(item.taskId, item)
  }
  if (received.size !== tasks.size) fail('Missing translation results: expected ' + tasks.size + ', received ' + received.size)
  /** @type {Map<string, SourceRoleReview>} */
  const reviewedRoles = new Map()
  for (const review of reviewedSourceRoles) {
    exact(review, ['taskId', 'sourceHash', 'translationHash', 'role', 'sourceEvidence'], 'reviewed source role')
    exact(review.sourceEvidence, ['path', 'sha256', 'purpose'], 'reviewed source role evidence')
    const task = tasks.get(review.taskId), translation = received.get(review.taskId)?.translation
    const reviewedRole = review.role === 'download-filename'
      && review.sourceEvidence.purpose === 'localized-download-filename'
      && typeof review.sourceEvidence.path === 'string' && review.sourceEvidence.path.startsWith('src/')
      || review.role === 'preview-filename'
      && review.sourceEvidence.purpose === 'localized-static-preview-filename'
      && review.sourceEvidence.path === 'ui-preview/src/workspaces.tsx'
      || review.role === 'import-filename'
      && review.sourceEvidence.purpose === 'localized-default-import-filename'
      && review.sourceEvidence.path === 'src/components/system/import/useImportDocumentPreparation.ts'
      || review.role === 'example-project-directory'
      && review.sourceEvidence.purpose === 'localized-illustrative-project-directory'
      && review.sourceEvidence.path === 'docs/MEMORY-WORKSPACE-GUIDE.md'
      || review.role === 'engineering-baseline-command-example'
      && review.sourceEvidence.purpose === 'localized-engineering-command-placeholders'
      && review.sourceEvidence.path === 'docs/ENGINEERING-QUALITY-STANDARD.md'
      || review.role === 'preview-document-description'
      && review.sourceEvidence.purpose === 'localized-static-preview-document-description'
      && review.sourceEvidence.path === 'ui-preview/src/workspaces.tsx'
      || review.role === 'documented-service-identities'
      && review.sourceEvidence.purpose === 'documented-discontinued-service-identities'
      && review.sourceEvidence.path === 'website-docs/guides/qqbot.md'
    if (!task || reviewedRoles.has(task.id) || review.sourceHash !== task.sourceHash
      || typeof translation !== 'string' || review.translationHash !== sha(translation)
      || !reviewedRole
      || review.sourceEvidence.path.split('/').some(/** @param {string} part */ part => !part || part === '.' || part === '..')
      || !/^[a-f0-9]{64}$/.test(review.sourceEvidence.sha256)) fail('Invalid reviewed filename or example role')
    reviewedRoles.set(task.id, review)
  }
  const rows = new Map(sources.map(source => [source.key, source])), errors = []
  for (const task of tasks.values()) {
    const item = received.get(task.id), source = rows.get(task.key)
    if (!item) fail('Missing translation result: ' + task.id)
    if (!source || source.sourceLocale !== task.sourceLocale || source.sourceHash !== task.sourceHash || source.source !== task.source) {
      errors.push(task.id + ': source changed'); continue
    }
    if (source.row[LOCALES.indexOf(task.targetLocale) + 2] !== null) errors.push(task.id + ': refusing to overwrite an existing translation')
    if (item.sourceHash !== task.sourceHash || item.targetLocale !== task.targetLocale) errors.push(task.id + ': result source hash or locale mismatch')
    if (typeof item.translation !== 'string' || !item.translation.trim()) {
      errors.push(task.id + ': translation must be a nonempty string'); continue
    }
    const role = reviewedRoles.get(task.id)
    const validation = validateSourceTranslation(task.source, item.translation, { targetLocale: task.targetLocale,
      ...(role ? { sourceRole: role.role } : {}) })
    if (validation.valid !== true) errors.push(task.id + ': translation controls failed ' + JSON.stringify({ errors: validation.errors, reviews: validation.reviews }))
  }
  if (errors.length) fail('Translation import rejected (' + errors.length + '):\n' + errors.join('\n'))
  const candidate = structuredClone(table), candidateRows = new Map(candidate.rows.filter(row => row[0] === SOURCE_COLLECTION_CATALOG).map(row => [row[1], row]))
  for (const task of tasks.values()) {
    const row = candidateRows.get(task.key), item = received.get(task.id)
    if (!row || !item) fail('Missing verified translation cell: ' + task.id)
    row[LOCALES.indexOf(task.targetLocale) + 2] = item.translation
  }
  const receipt = { schema: schemas.receipt, version: 1, status: 'candidate-prepared', planId: plan.id,
    ...(reviewedRoles.size ? { reviewedSourceRoles: [...reviewedRoles.values()] } : {}),
    sourceCatalogHash: plan.sourceCatalogHash, doNotReplayHash: plan.doNotReplayHash, inputTableHash: digest(table), candidateTableHash: digest(candidate),
    importedCells: tasks.size, remainingCells: candidate.rows.filter(row => row[0] === SOURCE_COLLECTION_CATALOG).reduce((sum, row) => sum + row.slice(2).filter(value => value === null).length, 0),
    validation: 'source-and-controls-only', taskIds: plan.tasks.map(task => task.id) }
  return { table: candidate, receipt }
}

/** @param {string} file */
function externalPath(file) {
  if (!path.isAbsolute(file)) fail('Output path must be absolute and outside the repository')
  const requested = path.resolve(file)
  let ancestor = requested
  while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor)
  const resolved = path.resolve(fs.realpathSync(ancestor), path.relative(ancestor, requested))
  const relative = path.relative(fs.realpathSync(root), resolved)
  if (relative === '' || !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative)) fail('Output must remain outside the repository')
  return requested
}

/** @param {Record<string, unknown>} artifacts */
function writeArtifacts(artifacts) {
  const files = Object.keys(artifacts).map(externalPath), staged = [], written = []
  if (new Set(files).size !== files.length || files.some(file => fs.existsSync(file))) fail('Refusing to overwrite an existing output artifact')
  try {
    for (const file of files) {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      const temporary = file + '.' + randomUUID() + '.tmp'
      fs.writeFileSync(temporary, JSON.stringify(artifacts[file], null, 2) + '\n', { flag: 'wx', mode: 0o600 })
      staged.push([temporary, file])
    }
    for (const [temporary, file] of staged) { fs.linkSync(temporary, file); written.push(file) }
  } catch (error) {
    for (const file of written) fs.unlinkSync(file)
    throw error
  } finally {
    for (const [temporary] of staged) if (fs.existsSync(temporary)) fs.unlinkSync(temporary)
  }
}

/** @param {string} mode @param {string[]} arguments_ */
function argumentsFor(mode, arguments_) {
  const allowed = mode === 'prepare' ? ['table', 'out-dir', 'max-cells-per-batch', 'max-source-characters-per-batch', 'max-cells', 'max-batches', 'do-not-replay']
    : ['table', 'plan', 'results', 'out', 'do-not-replay']
  /** @type {Record<string, string>} */
  const values = {}
  for (let index = 0; index < arguments_.length; index += 2) {
    const flag = arguments_[index]
    if (!flag.startsWith('--') || !allowed.includes(flag.slice(2)) || Object.hasOwn(values, flag.slice(2)) || !arguments_[index + 1] || arguments_[index + 1].startsWith('--')) fail('Invalid or duplicate command option: ' + flag)
    values[flag.slice(2)] = arguments_[index + 1]
  }
  return values
}

function main() {
  const [mode, ...arguments_] = process.argv.slice(2)
  if (!['prepare', 'import'].includes(mode)) fail('Use prepare --out-dir /outside/repo/tasks [--table file] [--max-cells N] [--max-batches N], or import --plan file --results file --out /outside/repo/candidate.json [--table file]')
  const options = argumentsFor(mode, arguments_), read = /** @param {string} file */ file => JSON.parse(fs.readFileSync(file, 'utf8'))
  const table = read(options.table ?? path.join(root, 'i18n/translations.json'))
  const policyOptions = options['do-not-replay'] ? { doNotReplay: read(options['do-not-replay']) } : {}
  if (mode === 'prepare') {
    if (!options['out-dir']) fail('prepare requires --out-dir outside the repository')
    const output = externalPath(options['out-dir'])
    /** @type {LimitOptions} */
    const limits = {}
    /** @type {[string, keyof LimitOptions][]} */
    const flags = [['max-cells-per-batch', 'maxCellsPerBatch'], ['max-source-characters-per-batch', 'maxSourceCharactersPerBatch'], ['max-cells', 'maxCells'], ['max-batches', 'maxBatches']]
    for (const [flag, key] of flags) if (options[flag] !== undefined) limits[key] = /^\d+$/.test(options[flag]) ? Number(options[flag]) : NaN
    const { plan, receipt } = prepareSourceTranslationPlan(table, { ...limits, ...policyOptions })
    writeArtifacts({ [path.join(output, 'plan.json')]: plan, [path.join(output, 'pending-receipt.json')]: receipt })
    console.log(JSON.stringify({ planId: plan.id, batches: plan.batches.length, ...plan.coverage, output }))
  } else {
    if (!options.plan || !options.results || !options.out) fail('import requires --plan, --results and --out')
    const output = externalPath(options.out), imported = importSourceTranslationResults(table, read(options.plan), read(options.results), policyOptions)
    writeArtifacts({ [output]: imported.table, [output + '.receipt.json']: imported.receipt })
    console.log(JSON.stringify({ planId: imported.receipt.planId, importedCells: imported.receipt.importedCells, remainingCells: imported.receipt.remainingCells, output }))
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main() } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1 }
}
