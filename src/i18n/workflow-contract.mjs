/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
/** @param {Record<string, unknown>} value */
const keys = value => Object.keys(value).sort().join('|')
/** @param {unknown} value @returns {value is string} */
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
/** @param {string} code @returns {never} */
function fail(code) { throw new Error(code) }
/** @param {unknown} value @returns {value is string} */
const text = value => typeof value === 'string' && value.trim().length > 0
/** @param {string | null | undefined} value */
const tokens = value => (value ?? '').match(/\{\{[\s\S]*?\}\}/g) ?? []

/** Immutable source identities plus text only; local execution fields cannot enter here.
 * @param {unknown} value @param {unknown} catalog @param {string} locale */
export function parseWorkflowResource(value, catalog, locale) {
  if (!record(catalog) || catalog.version !== 1 || !record(catalog.entries) || keys(catalog) !== 'entries|version') fail('I18N_WORKFLOW_CATALOG_INVALID')
  if (!record(value) || value.version !== 1 || value.locale !== locale || !record(value.entries)
    || keys(value) !== 'entries|locale|version' || keys(value.entries) !== keys(catalog.entries)) fail('I18N_WORKFLOW_RESOURCE_INVALID')
  for (const [id, source] of Object.entries(catalog.entries)) {
    const entry = value.entries[id]
    if (!record(source) || keys(source) !== 'sourceHash|stepHints|stepIds' || !hash(source.sourceHash)
      || !Array.isArray(source.stepHints) || !source.stepHints.length
      || source.stepHints.some(/** @param {string} mode */ mode => !['absent', 'empty', 'text'].includes(mode))
      || !Array.isArray(source.stepIds) || source.stepIds.length !== source.stepHints.length
      || source.stepIds.some(id => !text(id)) || new Set(source.stepIds).size !== source.stepIds.length
      || !record(entry) || keys(entry) !== 'description|name|sourceHash|steps'
      || entry.sourceHash !== source.sourceHash || !text(entry.name) || !text(entry.description)
      || !Array.isArray(entry.steps) || entry.steps.length !== source.stepHints.length) fail('I18N_WORKFLOW_RESOURCE_IDENTITY')
    const { stepHints, stepIds } = source
    entry.steps.forEach((step, index) => {
      const mode = stepHints[index]
      if (!record(step) || !text(step.label) || step.sourceStepId !== stepIds[index]
        || keys(step) !== (mode === 'absent' ? 'label|sourceStepId' : 'label|sourceStepId|userHint')
        || (mode === 'text' && !text(step.userHint)) || (mode === 'empty' && step.userHint !== '')) fail('I18N_WORKFLOW_TEXT_INVALID')
    })
    /** @param {unknown} item */
    const inspect = item => {
      if (typeof item === 'string' && /\p{Script=Han}|\b(?:TODO|TBD|FIXME|TRANSLATE_ME)\b/u.test(item)) fail('I18N_WORKFLOW_UNTRANSLATED_TEXT')
      if (record(item)) Object.values(item).forEach(inspect)
      if (Array.isArray(item)) item.forEach(inspect)
    }
    inspect(entry)
  }
  return value
}

/** @param {{steps: {stepId: string; userHint?: string}[]}} source
 * @param {import('./workflow-contract.mjs').WorkflowTranslationEntry} entry
 * @param {string} sourceHash */
export function assertWorkflowTranslation(source, entry, sourceHash) {
  if (entry.sourceHash !== sourceHash) fail('I18N_WORKFLOW_SOURCE_STALE')
  if (!Array.isArray(source.steps) || source.steps.length !== entry.steps.length) fail('I18N_WORKFLOW_STEPS_CHANGED')
  source.steps.forEach((step, index) => {
    const translated = entry.steps[index]
    if (step.stepId !== translated.sourceStepId
      || Object.prototype.hasOwnProperty.call(step, 'userHint') !== Object.prototype.hasOwnProperty.call(translated, 'userHint')
      || (step.userHint === '' && translated.userHint !== '')
      || JSON.stringify(tokens(step.userHint)) !== JSON.stringify(tokens(translated.userHint))) fail('I18N_WORKFLOW_INSTRUCTION_CHANGED')
  })
}
