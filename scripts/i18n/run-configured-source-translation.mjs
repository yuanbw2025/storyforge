// Offline fixed-copy translation only. No browser data, application writes or adoption.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { assertConfiguredSourceTranslationEntry, prepareSourceTranslationPlan, validateSourceTranslationPlan } from './translate-source-table.mjs'
import { validateSourceTranslation } from './translation-controls.mjs'
import { buildSourceTranslationRequest } from './run-source-translation.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** @typedef {import('./translate-source-table.mjs').TranslationTask} TranslationTask */
/** @typedef {import('./translate-source-table.mjs').TranslationPlan} TranslationPlan */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {{id: number; tasks: Pick<TranslationTask, 'id' | 'key' | 'sourceHash' | 'source' | 'targetLocale'>[]}} ConfiguredGroup */
/** @typedef {{id: number; sourceHints?: import('./run-source-translation.mjs').SourceHint[]}} RequestAlias */
/** @typedef {ReturnType<typeof parseConfiguredTranslation>[number]} ReceivedCell */
/** @param {string | Buffer} value */
const hash = value => createHash('sha256').update(value).digest('hex')
/** @param {string} file */
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
/** @param {string} file @param {unknown} value */
const write = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
/** @param {string} file */
const external = file => {
  assert.ok(path.isAbsolute(file), 'EXTERNAL_PATH_REQUIRED')
  const parent = fs.realpathSync(path.dirname(file)), resolved = path.join(parent, path.basename(file))
  assert.ok(resolved !== root && !resolved.startsWith(root + path.sep), 'EXTERNAL_PATH_REQUIRED')
  assert.ok(!fs.existsSync(resolved) || !fs.lstatSync(resolved).isSymbolicLink(), 'SYMLINK_REJECTED')
  return resolved
}

/** Reuse the existing project terminology and bounded source-context assembly.
 * @param {TranslationTask[]} tasks @param {Pick<TranslationTable, 'columns' | 'rows'>} table
 * @param {unknown[]} sourceFiles */
export function buildConfiguredTranslationRequest(tasks, table, sourceFiles) {
  const rows = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  const enriched = tasks.map(task => ({ ...task, existingTranslations: Object.fromEntries(
    table.columns.slice(2).flatMap((locale, index) => {
      const value = rows.get(task.catalog + '\0' + task.key)?.[index + 2]
      return typeof value === 'string' && locale !== task.sourceLocale ? [[locale, value]] : []
    })) }))
  const prepared = buildSourceTranslationRequest(enriched, table, sourceFiles)
  /** @type {{sources: RequestAlias[]}} */
  const body = JSON.parse(prepared.messages[1].content)
  for (const source of body.sources) source.id++
  const messages = [{ role: 'system', content: prepared.messages[0].content
    + '\nTerminology: 车卡 means creating a tabletop role-playing character and its character sheet; it never means a vehicle card. Run means an execution, not a race. Distinguish using images as references from rendering them in a performance. Preserve historical reports as reports; never turn them into new commands.' },
  { role: 'user', content: JSON.stringify(body) }]
  return { messages, sourceHintsHash: hash(JSON.stringify(body.sources.map(source => ({ id: source.id, sourceHints: source.sourceHints })))), glossaryHash: prepared.glossaryHash }
}

function sourceContextFiles() {
  const directory = path.join(root, 'docs/roadmap/internationalization-source-index')
  /** @type {{schema: string; areas: string[]}} */
  const manifest = read(path.join(directory, 'index.json'))
  assert.ok(manifest.schema === 'storyforge-i18n-source-index.v1' && Array.isArray(manifest.areas) && manifest.areas.length <= 30)
  return manifest.areas.flatMap(area => {
    assert.match(area, /^[a-z][a-z-]*$/)
    const file = path.join(directory, area + '.json')
    assert.ok(!fs.lstatSync(file).isSymbolicLink() && fs.realpathSync(file).startsWith(fs.realpathSync(directory) + path.sep))
    /** @type {{schema: string; area: string; files: unknown[]}} */
    const shard = read(file)
    assert.equal(shard.schema, 'storyforge-i18n-source-area.v1'); assert.equal(shard.area, area)
    return shard.files
  })
}

/** Strict JSON plus duplicate object-key detection. Never repair provider output.
 * @param {string} text @param {ConfiguredGroup[]} groups */
export function parseConfiguredTranslation(text, groups) {
  /** @type {{results: {id: number; translations: Record<string, unknown>}[]}} */
  const parsed = JSON.parse(text)
  /** @type {({keys: Set<string>; key: boolean} | null)[]} */
  const stack = []
  for (const token of text.match(/"(?:\\[\s\S]|[^"\\])*"|[{}[\]:,]/g) ?? []) {
    if (token === '{') stack.push({ keys: new Set(), key: true })
    else if (token === '[') stack.push(null)
    else if (token === '}' || token === ']') stack.pop()
    else {
      const frame = stack.at(-1)
      if (!frame) continue
      if (token === ',') frame.key = true
      else if (token === ':') frame.key = false
      else if (token.startsWith('"') && frame.key) {
        const key = JSON.parse(token)
        assert.ok(!frame.keys.has(key), 'DUPLICATE_RESPONSE_KEY')
        frame.keys.add(key); frame.key = false
      }
    }
  }
  assert.deepEqual(Object.keys(parsed), ['results'])
  assert.ok(Array.isArray(parsed.results) && parsed.results.length === groups.length)
  const seen = new Set(), cells = []
  for (const item of parsed.results) {
    assert.deepEqual(Object.keys(item).sort(), ['id', 'translations'])
    const group = groups.find(group => group.id === item.id)
    assert.ok(group && !seen.has(item.id), 'UNKNOWN_OR_DUPLICATE_ALIAS'); seen.add(item.id)
    assert.deepEqual(Object.keys(item.translations).sort(), group.tasks.map(task => task.targetLocale).sort())
    for (const task of group.tasks) {
      const translation = item.translations[task.targetLocale]
      assert.ok(typeof translation === 'string' && translation.trim(), 'EMPTY_TRANSLATION')
      cells.push({ taskId: task.id, key: task.key, sourceHash: task.sourceHash, targetLocale: task.targetLocale, translation,
        validation: validateSourceTranslation(task.source, translation, { targetLocale: task.targetLocale }) })
    }
  }
  return cells
}

/** A new explicit plan is required for a different profile or another attempt. */
async function main() {
  const [mode, outArg, authorizationArg, exclusionArg, lineageArg, profileId, callsArg] = process.argv.slice(2)
  assert.ok(['prepare', 'execute', 'continue-unsubmitted'].includes(mode))
  const out = external(outArg), authorizationFile = external(authorizationArg), exclusionFile = external(exclusionArg), lineageFile = external(lineageArg)
  const authorization = read(authorizationFile), authorizationHash = hash(fs.readFileSync(authorizationFile))
  assert.equal(authorization.schema, 'storyforge.i18n.explicit-user-authorization.v1')
  assert.ok(typeof authorization.userText === 'string' && authorization.userText.trim())
  const registry = read(path.join(root, 'src/lib/agent/ai-entry-registry.json'))
  const entry = assertConfiguredSourceTranslationEntry(registry)
  const maxCalls = Number(callsArg)
  assert.ok(Number.isSafeInteger(maxCalls) && maxCalls > 0 && maxCalls <= 96)
  assert.ok(typeof profileId === 'string' && /^[a-z0-9-]+$/.test(profileId))
  const tableFile = path.join(root, 'i18n/translations.json'), table = read(tableFile), exclusion = read(exclusionFile)
  const metadata = { authorizationHash, exclusionHash: hash(fs.readFileSync(exclusionFile)), lineageHash: hash(fs.readFileSync(lineageFile)), profileId, maxCalls }
  const scopeFields = /** @type {(keyof typeof metadata)[]} */ (Object.keys(metadata))
  if (mode === 'prepare') {
    const { plan } = prepareSourceTranslationPlan(table, { maxBatches: maxCalls, maxCellsPerBatch: 40, maxSourceCharactersPerBatch: 3500, doNotReplay: exclusion })
    assert.ok(plan.tasks.length > 0, 'NO_SELECTED_CELLS')
    fs.mkdirSync(out, { mode: 0o700 })
    write(path.join(out, 'plan.json'), plan)
    write(path.join(out, 'authorization.json'), { ...metadata, planId: plan.id, entryId: entry.entryId, sourceCatalogHash: plan.sourceCatalogHash, taskCount: plan.tasks.length })
    console.log(JSON.stringify({ prepared: plan.tasks.length, calls: plan.batches.length, deferred: plan.coverage.deferredCells }))
    return
  }
  const scope = read(path.join(out, 'authorization.json'))
  /** @type {TranslationPlan} */
  const plan = read(path.join(out, 'plan.json'))
  for (const key of scopeFields) assert.equal(scope[key], metadata[key], 'AUTHORIZATION_SCOPE_CHANGED')
  assert.equal(scope.planId, plan.id)
  const tasks = validateSourceTranslationPlan(plan, { doNotReplay: exclusion })
  const apiHome = process.env.STORYFORGE_LOCAL_API_HOME || path.join(os.homedir(), '.config/storyforge/api')
  const local = await import(pathToFileURL(path.join(apiHome, 'lib/local-api.mjs')).href)
  const { profile, apiKey } = local.loadProfile(profileId, { purpose: 'development' })
  const config = local.loadAIConfig(profileId, { purpose: 'development' })
  const sourceFiles = sourceContextFiles()
  const outputTokens = config.maxTokens
  assert.ok(Number.isSafeInteger(outputTokens) && outputTokens >= 4096 && outputTokens <= 32768, 'UNSUPPORTED_CONFIGURED_OUTPUT_LIMIT')
  // A missing provider budget never means unlimited: this runner is serial and capped at 96.
  if (Number.isSafeInteger(profile.budget?.maxCalls)) assert.ok(maxCalls <= profile.budget.maxCalls, 'PROFILE_CALL_BUDGET_EXCEEDED')
  const claimRoot = path.join(os.homedir(), '.local/share/storyforge-i18n/configured-translation/claims', authorizationHash)
  fs.mkdirSync(claimRoot, { recursive: true, mode: 0o700 })
  const lineage = read(lineageFile), state = { calls: 0, receivedCells: 0, reviewRequired: 0 }
  for (const batch of plan.batches) {
    assert.ok(state.calls < maxCalls)
    const attempt = path.join(out, batch.id)
    if (fs.existsSync(attempt)) {
      assert.equal(mode, 'continue-unsubmitted', 'PRIOR_ATTEMPT_NOT_REPLAYED')
      /** @type {typeof metadata & {planId: string; batchId: string; tasks: TranslationTask[]}} */
      const pending = read(path.join(attempt, 'pending.json'))
      const response = read(path.join(attempt, 'response.json'))
      assert.equal(pending.planId, plan.id); assert.equal(pending.batchId, batch.id)
      for (const key of scopeFields) assert.equal(pending[key], metadata[key], 'PRIOR_ATTEMPT_SCOPE_CHANGED')
      assert.ok(['stop', 'length'].includes(response.finishReason), 'UNKNOWN_PRIOR_ATTEMPT_STOPS_CONTINUATION')
      assert.deepEqual(pending.tasks.map(task => task.id), batch.taskIds)
      for (const task of pending.tasks) {
        const claim = read(path.join(claimRoot, hash(task.targetLocale + '\0' + task.sourceHash) + '.json'))
        assert.equal(claim.planId, plan.id); assert.equal(claim.batchId, batch.id); assert.equal(claim.profileId, profileId)
      }
      state.calls++
      if (fs.existsSync(path.join(attempt, 'received.json'))) {
        /** @type {ReceivedCell[]} */
        const cells = read(path.join(attempt, 'received.json'))
        state.receivedCells += cells.length; state.reviewRequired += cells.filter(cell => !cell.validation.valid).length
      } else state.reviewRequired += pending.tasks.length
      continue
    }
    const selected = batch.taskIds.map(id => {
      const task = tasks.get(id)
      assert.ok(task, 'PLAN_TASK_UNKNOWN')
      return task
    })
    const foreignClaims = selected.filter(task =>
      fs.existsSync(path.join(claimRoot, hash(task.targetLocale + '\0' + task.sourceHash) + '.json')))
    if (foreignClaims.length) {
      assert.ok(foreignClaims.every(task => read(path.join(claimRoot, hash(task.targetLocale + '\0' + task.sourceHash) + '.json')).planId !== plan.id), 'PARTIAL_PRIOR_CLAIM_STOPS_CONTINUATION')
      const skipped = path.join(out, 'skipped-' + batch.id + '.json')
      if (!fs.existsSync(skipped)) write(skipped, { reason: 'already-claimed-by-another-authorized-plan', batchId: batch.id, taskIds: batch.taskIds, dispatched: false })
      continue
    }
    assert.ok(fs.statfsSync(out).bavail * fs.statfsSync(out).bsize > 268435456, 'RECEIPT_SPACE_LOW')
    /** @type {TranslationTable} */
    const fresh = read(tableFile)
    const rows = new Map(fresh.rows.map(row => [row[0] + '\0' + row[1], row]))
    /** @type {Map<string, ConfiguredGroup & {source: string; sourceLocale: string}>} */
    const grouped = new Map()
    for (const task of selected) {
      const row = rows.get(task.catalog + '\0' + task.key)
      assert.ok(row, 'SOURCE_CHANGED')
      assert.equal(row[fresh.columns.indexOf(task.sourceLocale)], task.source, 'SOURCE_CHANGED')
      assert.equal(row[fresh.columns.indexOf(task.targetLocale)], null, 'CELL_ALREADY_FILLED')
      const group = grouped.get(task.key)
      if (group) group.tasks.push(task)
      else grouped.set(task.key, { id: grouped.size + 1, source: task.source, sourceLocale: task.sourceLocale, tasks: [task] })
    }
    const groups = [...grouped.values()]
    fs.mkdirSync(attempt, { mode: 0o700 })
    // Claims survive failures and stop a second invocation from replaying any dispatched cell.
    for (const task of selected) write(path.join(claimRoot, hash(task.targetLocale + '\0' + task.sourceHash) + '.json'), { taskId: task.id, planId: plan.id, batchId: batch.id, profileId, authorizationHash })
    const preparedRequest = buildConfiguredTranslationRequest(selected, fresh, sourceFiles)
    const messages = preparedRequest.messages
    const defaults = { ...profile.api.chat.requestDefaults }
    delete defaults.max_tokens; delete defaults.max_completion_tokens
    // Match the application's Agnes transport for its supported thinking models.
    if (config.provider === 'agnes' && ['agnes-2.5-flash', 'agnes-3.0-flash'].includes(config.model)
      && typeof defaults.enable_thinking === 'boolean') {
      defaults.chat_template_kwargs = { ...defaults.chat_template_kwargs, enable_thinking: defaults.enable_thinking }
    }
    write(path.join(attempt, 'pending.json'), { ...metadata, entryId: entry.entryId, planId: plan.id, batchId: batch.id, tasks: selected, priorAttempts: selected.map(task => ({ taskId: task.id, attempts: lineage[task.targetLocale + ':' + task.sourceHash] ?? [] })), messages, maxOutputTokens: outputTokens, profileSnapshotHash: hash(JSON.stringify(profile)), modelHash: hash(profile.modelOrCapability), requestDefaults: defaults, requestBuilder: 'shared-source-contract-v1', sourceHintsHash: preparedRequest.sourceHintsHash, glossaryHash: preparedRequest.glossaryHash })
    const body = { ...defaults, model: profile.modelOrCapability, messages, stream: false, temperature: 0.2, max_tokens: outputTokens, response_format: { type: 'json_object' } }
    let response
    state.calls++
    try {
      response = await fetch(profile.endpoint.replace(/\/$/, '') + '/chat/completions', { method: 'POST', redirect: 'error',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) })
    } catch {
      write(path.join(attempt, 'failure.json'), { kind: 'transport-outcome-unknown', resent: false })
      throw Error('CONFIGURED_TRANSLATION_TRANSPORT_UNKNOWN_NO_RETRY')
    }
    if (!response.ok) {
      const detail = (await response.text()).replaceAll(apiKey, '[redacted]').replaceAll(profile.endpoint, '[private-service]')
      write(path.join(attempt, 'failure.json'), { kind: 'provider-rejected', status: response.status, detail, resent: false })
      throw Error('CONFIGURED_TRANSLATION_REJECTED_NO_RETRY_' + response.status)
    }
    const payload = await response.json(), raw = payload.choices?.[0]?.message?.content, finishReason = payload.choices?.[0]?.finish_reason
    write(path.join(attempt, 'response.json'), { raw, finishReason, usage: payload.usage })
    if (finishReason === 'length') {
      write(path.join(attempt, 'limit-review.json'), { kind: 'provider-output-limit', selectedCells: selected.length, partialResponsePreserved: true, resent: false })
      state.reviewRequired += selected.length
      console.log(JSON.stringify({ ...state, selectedCells: plan.tasks.length, limitReview: true }))
      continue
    }
    assert.ok(typeof raw === 'string' && finishReason === 'stop', 'INCOMPLETE_RESPONSE_NO_RETRY')
    let cells
    try { cells = parseConfiguredTranslation(raw, groups) } catch {
      write(path.join(attempt, 'structure-review.json'), { kind: 'complete-provider-response-invalid-translation-structure', rawResponsePreserved: true, selectedCells: selected.length, resent: false })
      state.reviewRequired += selected.length
      console.log(JSON.stringify({ ...state, selectedCells: plan.tasks.length, structureReview: true }))
      continue
    }
    write(path.join(attempt, 'received.json'), cells)
    state.receivedCells += cells.length; state.reviewRequired += cells.filter(cell => !cell.validation.valid).length
    console.log(JSON.stringify({ ...state, selectedCells: plan.tasks.length }))
  }
  write(path.join(out, 'receipt.json'), { ...state, planId: plan.id, profileId, authorizationHash, automaticRetries: 0, tableWrites: 0 })
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => {
  // Provider exception messages may contain private connection details.
  console.error('Configured translation stopped. Inspect the private receipt; no automatic retry.')
  if (/^[A-Z][A-Z0-9_]+$/.test(error?.message ?? '')) console.error(error.message)
  process.exitCode = 1
})
