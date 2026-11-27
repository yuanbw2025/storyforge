const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const fail = code => { throw new Error(code) }
const keys = value => Object.keys(value).sort().join('|')

/** Text may change; machine keys, defaults, bindings, examples and execution policy may not. */
function textPath(path) {
  return /^(name|description|systemPrompt|userPromptTemplate)$/.test(path)
    || /^variableBindings\.\d+\.(label|description|placeholder)$/.test(path)
    || /^parameters\.\d+\.(label|description)$/.test(path)
    || /^examples\.(good|bad)\.\d+\.(text|note)$/.test(path)
}

export function promptControlShape(value, path = '') {
  if (textPath(path)) {
    if (typeof value !== 'string') fail('I18N_PROMPT_TEXT_INVALID')
    return '#text'
  }
  if (Array.isArray(value)) return value.map((item, i) => promptControlShape(item, `${path}.${i}`))
  if (record(value)) return Object.fromEntries(Object.keys(value).filter(key => value[key] !== undefined).sort().map(key =>
    [key, promptControlShape(value[key], path ? `${path}.${key}` : key)]))
  return value
}

function inspect(value, locale) {
  if (typeof value === 'string') {
    if (locale !== 'zh-CN' && /\p{Script=Han}|\b(?:TODO|FIXME|TRANSLATE_ME)\b/u.test(value)) fail('I18N_PROMPT_UNTRANSLATED_TEXT')
  } else if (Array.isArray(value)) value.forEach(item => inspect(item, locale))
  else if (record(value)) Object.values(value).forEach(item => inspect(item, locale))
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
      if (typeof entry.template[key] !== 'string' || !entry.template[key].trim()) fail('I18N_PROMPT_TEXT_INVALID')
    }
    inspect(entry.template, locale)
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
