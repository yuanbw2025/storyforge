const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const fail = code => { throw new Error(code) }
const keys = value => Object.keys(value).sort().join('|')

/** Text may change; blankness, machine keys, defaults, bindings, examples and execution policy may not. */
function textPath(path) {
  return /^(name|description|systemPrompt|userPromptTemplate)$/.test(path)
    || /^variableBindings\.\d+\.(label|description|placeholder)$/.test(path)
    || /^parameters\.\d+\.(label|description)$/.test(path)
    || /^examples\.(good|bad)\.\d+\.(text|note)$/.test(path)
}

/** Explicit labels keep stored choice values stable. Legacy parameters have no map. */
export function assertPromptParameterLabels(parameter) {
  if (!record(parameter)) fail('I18N_PROMPT_PARAMETER_INVALID')
  if (parameter.optionLabels === undefined) return
  const labels = parameter.optionLabels
  if (parameter.type !== 'select' || !Array.isArray(parameter.options)
    || !parameter.options.every(option => typeof option === 'string') || !record(labels)) fail('I18N_PROMPT_PARAMETER_LABELS_INVALID')
  const options = new Set(parameter.options)
  if (Object.keys(labels).length !== options.size
    || Object.keys(labels).some(key => !options.has(key))
    || [...options].some(option => !Object.prototype.hasOwnProperty.call(labels, option)
      || typeof labels[option] !== 'string' || !labels[option].trim())) fail('I18N_PROMPT_PARAMETER_LABELS_INVALID')
}

export function promptControlShape(value, path = '') {
  if (textPath(path)) {
    if (typeof value !== 'string') fail('I18N_PROMPT_TEXT_INVALID')
    return value.trim() ? '#text' : '#empty-text'
  }
  if (Array.isArray(value)) return value.map((item, i) => promptControlShape(item, `${path}.${i}`))
  if (record(value)) {
    const parameter = /^parameters\.\d+$/.test(path)
    if (parameter) assertPromptParameterLabels(value)
    return Object.fromEntries(Object.keys(value).filter(key => value[key] !== undefined && !(parameter && key === 'optionLabels')).sort().map(key =>
      [key, promptControlShape(value[key], path ? `${path}.${key}` : key)]))
  }
  return value
}

function inspect(value, locale, path = '', canonicalPaths = new Set()) {
  if (typeof value === 'string') {
    if (!canonicalPaths.has(path) && locale !== 'zh-CN' && /\p{Script=Han}|\b(?:TODO|FIXME|TRANSLATE_ME)\b/u.test(value)) fail('I18N_PROMPT_UNTRANSLATED_TEXT')
  } else if (Array.isArray(value)) value.forEach((item, index) => inspect(item, locale, `${path}.${index}`, canonicalPaths))
  else if (record(value)) Object.entries(value).forEach(([key, item]) => inspect(item, locale, path ? `${path}.${key}` : key, canonicalPaths))
}

/** Exempt only explicit stable option values, never their labels or other text. */
function canonicalParameterPaths(template) {
  const result = new Set()
  if (template.parameters === undefined) return result
  if (!Array.isArray(template.parameters)) fail('I18N_PROMPT_PARAMETER_INVALID')
  template.parameters.forEach((parameter, index) => {
    assertPromptParameterLabels(parameter)
    if (parameter.optionLabels === undefined) return
    parameter.options.forEach((option, optionIndex) => {
      const label = parameter.optionLabels[option]
      if (JSON.stringify(option.match(/{{[\s\S]*?}}/g) ?? []) !== JSON.stringify(label.match(/{{[\s\S]*?}}/g) ?? [])) fail('I18N_PROMPT_SLOTS_CHANGED')
      result.add(`parameters.${index}.options.${optionIndex}`)
    })
    if (typeof parameter.default === 'string' && parameter.options.includes(parameter.default)) result.add(`parameters.${index}.default`)
  })
  return result
}

export function parsePromptResource(value, catalog, locale) {
  if (!record(catalog) || catalog.version !== 1 || !record(catalog.entries) || keys(catalog) !== 'entries|version') fail('I18N_PROMPT_CATALOG_INVALID')
  if (!record(value) || value.version !== 1 || value.locale !== locale || !record(value.entries)
    || keys(value) !== 'entries|locale|version' || keys(value.entries) !== keys(catalog.entries)) fail('I18N_PROMPT_RESOURCE_INVALID')
  for (const [id, entry] of Object.entries(value.entries)) {
    const source = catalog.entries[id]
    if (!record(source) || !hash(source.sourceHash) || typeof source.moduleKey !== 'string'
      || keys(source) !== 'moduleKey|sourceHash' || !record(entry) || keys(entry) !== 'sourceHash|template'
      || entry.sourceHash !== source.sourceHash || !record(entry.template)
      || entry.template.assetId !== id || entry.template.moduleKey !== source.moduleKey
      || entry.template.scope !== 'system') fail('I18N_PROMPT_RESOURCE_IDENTITY')
    for (const key of ['name', 'description', 'systemPrompt', 'userPromptTemplate']) {
      // Some shipped prompts intentionally send only a user message. The
      // source-bound control shape below prevents deleting or inventing a system.
      if (typeof entry.template[key] !== 'string' || (key !== 'systemPrompt' && !entry.template[key].trim())) fail('I18N_PROMPT_TEXT_INVALID')
    }
    inspect(entry.template, locale, '', canonicalParameterPaths(entry.template))
    promptControlShape(entry.template)
  }
  return value
}

/** Called against actual source seeds, so a stale hash cannot bless a changed body. */
export function assertPromptTranslation(source, entry, sourceHash) {
  if (entry.sourceHash !== sourceHash) fail('I18N_PROMPT_SOURCE_STALE')
  if (JSON.stringify(promptControlShape(source)) !== JSON.stringify(promptControlShape(entry.template))) fail('I18N_PROMPT_CONTROL_CHANGED')
  const compareSlots = (before, after) => {
    if (typeof before === 'string') {
      if (JSON.stringify(before.match(/{{[\s\S]*?}}/g) ?? []) !== JSON.stringify(after.match(/{{[\s\S]*?}}/g) ?? [])) fail('I18N_PROMPT_SLOTS_CHANGED')
    } else if (Array.isArray(before)) before.forEach((item, index) => compareSlots(item, after[index]))
    else if (record(before)) Object.keys(before).forEach(key => compareSlots(before[key], after[key]))
  }
  compareSlots(source, entry.template)
}
