import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateMessageCatalogs } from '../../src/i18n/message-contract.mjs'
import { parsePromptResource, promptControlShape } from '../../src/i18n/prompt-contract.mjs'
import { parseWorkflowResource } from '../../src/i18n/workflow-contract.mjs'
import { validateCatalogSourceHashes } from '../../src/i18n/catalog-source-contract.mjs'

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** JSON.parse validates syntax; tokenization additionally detects overwritten keys.
 * @param {string} text @param {string} file @returns {unknown} */
export function parseResourceJSON(text, file) {
  let result
  try { result = JSON.parse(text) } catch { throw new Error(`Invalid resource JSON: ${file}`) }
  const tokens = text.match(/"(?:\\.|[^"\\])*"|[{}[\],:]/g) ?? []
  /** @type {(Set<string> | null)[]} */
  const stack = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (token === '{') stack.push(new Set())
    else if (token === '[') stack.push(null)
    else if (token === '}' || token === ']') stack.pop()
    else if (token.startsWith('"') && tokens[i + 1] === ':') {
      const keys = stack[stack.length - 1]
      const key = JSON.parse(token)
      if (keys?.has(key)) throw new Error(`Duplicate resource key: ${file}:${key}`)
      keys?.add(key)
    }
  }
  return result
}

/** @param {string} root
 * @param {{resourcesOnly?: boolean}} [options] */
export function checkResources(root, { resourcesOnly = false } = {}) {
  /** @param {string} file */
  const read = file => parseResourceJSON(fs.readFileSync(path.join(root, file), 'utf8'), file)
  // Reviewed legacy identities are source evidence, not display messages. Their
  // JSON must not silently overwrite keys; semantic/hash checks run in the identity suite.
  read('src/lib/ai/builtin-prompt-identities.json')
  const workflowIdentities = read('src/lib/ai/builtin-workflow-identities.json')
  if (!record(workflowIdentities) || !Object.keys(workflowIdentities).length) throw new Error('Missing workflow identities')
  const workflowNames = new Set()
  for (const entry of Object.values(workflowIdentities)) {
    if (!record(entry) || !Array.isArray(entry.legacyNames) || !entry.legacyNames.length) throw new Error('Invalid workflow identity')
    for (const name of entry.legacyNames) {
      if (typeof name !== 'string' || !name.trim() || workflowNames.has(name)) throw new Error('Ambiguous workflow identity')
      workflowNames.add(name)
    }
  }
  const directory = read('src/i18n/catalog.json')
  if (!record(directory) || !Object.keys(directory).length) throw new Error('Missing locale directory')
  const locales = Object.keys(directory)
  /** @type {Record<string, unknown>} */
  const catalogs = {}
  for (const locale of locales) {
    const entry = directory[locale]
    if (!record(entry) || entry.htmlLang !== locale || typeof entry.name !== 'string'
      || !entry.name.trim() || typeof entry.speechLocale !== 'string' || typeof entry.ready !== 'boolean') {
      throw new Error(`Invalid locale metadata: ${locale}`)
    }
    if (Intl.getCanonicalLocales(locale)[0] !== locale) throw new Error(`Noncanonical locale: ${locale}`)
    catalogs[locale] = read(`src/i18n/locales/${locale}.json`)
    if (!record(catalogs[locale])) throw new Error(`Invalid core catalog root: ${locale}`)
  }
  const extra = fs.readdirSync(path.join(root, 'src/i18n/locales')).filter(file => file.endsWith('.json') && !locales.includes(file.slice(0, -5)))
  if (extra.length) throw new Error(`Undeclared locale resources: ${extra.join(', ')}`)
  const emergency = read('src/i18n/emergency.json')
  if (!record(emergency)) throw new Error('Missing independent emergency messages')
  for (const locale of locales) {
    const entry = emergency[locale]
    if (!record(entry) || typeof entry.unavailable !== 'string' || !entry.unavailable.trim()
      || typeof entry.changeFailed !== 'string' || !entry.changeFailed.trim()) throw new Error(`Invalid emergency messages: ${locale}`)
  }
  const issues = [...validateMessageCatalogs(catalogs, locales), ...validateMessageCatalogs(emergency, locales)]
  if (issues.length) throw new Error(issues.map(issue => `${issue.code} ${issue.locale}:${issue.key}`).join('\n'))

  /** @param {unknown} value @param {string} locale @param {string} key */
  const inspect = (value, locale, key) => {
    if (typeof value === 'string') {
      if (locale !== 'zh-CN' && /\p{Script=Han}/u.test(value)) throw new Error(`Untranslated core text: ${locale}:${key}`)
      if (/\b(?:TODO|TBD|TRANSLATE_ME)\b/.test(value)) throw new Error(`Unfinished core text: ${locale}:${key}`)
    } else if (record(value)) for (const [name, child] of Object.entries(value)) inspect(child, locale, key ? `${key}.${name}` : name)
  }
  for (const locale of locales) { inspect(catalogs[locale], locale, ''); inspect(emergency[locale], locale, 'emergency') }

  // Discover product dictionaries rather than maintaining a second domain allowlist.
  const domainsRoot = path.join(root, 'src/i18n/domains')
  const domains = fs.readdirSync(domainsRoot, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)
  if (!domains.length) throw new Error('Missing product dictionaries')
  /** @type {Record<string, unknown>} */
  const sourceCatalogs = { core: catalogs, emergency }
  // The read-only movie shares the app locale but boots without the app bundle.
  const movie = read('public/demo-assets/last-letter/locales.json')
  if (!record(movie) || movie.version !== 1 || movie.languageStorageKey !== 'sf_lang' || !record(movie.locales)) throw new Error('Invalid movie locale contract')
  const movieHtml = fs.readFileSync(path.join(root, 'public/demo-assets/last-letter/index.html'), 'utf8')
  const movieEmergencyText = movieHtml.match(/<script id="localeEmergency" type="application\/json">([\s\S]*?)<\/script>/)?.[1]
  if (!movieEmergencyText) throw new Error('Missing independent movie emergency messages')
  const movieEmergency = parseResourceJSON(movieEmergencyText, 'movie emergency')
  if (!record(movieEmergency)) throw new Error('Invalid movie emergency messages')
  for (const locale of locales) {
    const messages = movieEmergency[locale]
    if (!record(messages) || typeof messages.javascriptRequired !== 'string'
      || !movieHtml.includes(`<p lang="${locale}">${messages.javascriptRequired}</p>`)) throw new Error(`Invalid movie noscript recovery: ${locale}`)
  }
  for (const [id, resources] of Object.entries({ 'public:comic-motion': movie.locales, 'public:comic-motion-emergency': movieEmergency })) {
    const failures = validateMessageCatalogs(resources, locales)
    if (failures.length) throw new Error(failures.map(issue => `${issue.code} ${id}:${issue.locale}:${issue.key}`).join('\n'))
    for (const locale of locales) inspect(resources[locale], locale, id)
    sourceCatalogs[id] = resources
  }
  for (const domain of domains) {
    const files = fs.readdirSync(path.join(domainsRoot, domain)).filter(file => file.endsWith('.json')).sort()
    if (files.join('|') !== locales.map(locale => `${locale}.json`).sort().join('|')) throw new Error(`Domain locale files differ: ${domain}`)
    /** @type {Record<string, unknown>} */
    const resources = {}
    for (const locale of locales) {
      resources[locale] = read(`src/i18n/domains/${domain}/${locale}.json`)
      if (!record(resources[locale])) throw new Error(`Invalid domain catalog: ${domain}:${locale}`)
      inspect(resources[locale], locale, domain)
    }
    const failures = validateMessageCatalogs(resources, locales)
    if (failures.length) throw new Error(failures.map(issue => `${issue.code} ${domain}:${issue.locale}:${issue.key}`).join('\n'))
    sourceCatalogs[`domain:${domain}`] = resources
  }

  const sourcePreview = read('src/i18n/preview/zh-CN.json')
  if (!record(sourcePreview)) throw new Error('Missing source preview material')
  /** @type {Record<string, unknown>} */
  const previewCatalogs = {}
  for (const locale of locales) {
    const preview = read(`src/i18n/preview/${locale}.json`)
    previewCatalogs[locale] = preview
    if (!record(preview) || Object.keys(preview).sort().join('|') !== Object.keys(sourcePreview).sort().join('|')) throw new Error(`Preview fields differ: ${locale}`)
    for (const [key, source] of Object.entries(sourcePreview)) {
      const value = preview[key]
      if (typeof value !== typeof source || (typeof source === 'number' && value !== source)
        || (key === 'locationTypes' && value !== source)
        || (source === '' && value !== '') || (typeof source === 'string' && source !== '' && (typeof value !== 'string' || !value.trim()))) throw new Error(`Preview field contract differs: ${locale}:${key}`)
    }
    inspect(preview, locale, 'preview')
  }

  const promptCatalog = read('src/i18n/prompts/catalog.json')
  let promptShape
  for (const locale of locales.filter(code => code !== 'zh-CN')) {
    const prompts = parsePromptResource(read(`src/i18n/prompts/${locale}.json`), promptCatalog, locale)
    const shape = JSON.stringify(Object.fromEntries(Object.entries(prompts.entries).map(([id, entry]) => [id, promptControlShape(entry.template)])))
    if (promptShape !== undefined && promptShape !== shape) throw new Error(`Prompt execution controls differ: ${locale}`)
    promptShape = shape
  }

  sourceCatalogs.preview = previewCatalogs
  validateCatalogSourceHashes(read('src/i18n/catalog-source-hashes.json'), sourceCatalogs, locales)

  const workflowCatalog = read('src/i18n/workflows/catalog.json')
  if (!record(workflowCatalog) || !record(workflowCatalog.entries)
    || Object.keys(workflowCatalog.entries).sort().join('|') !== Object.keys(workflowIdentities).sort().join('|')) throw new Error('Workflow source identities differ')
  const workflowLocales = locales.filter(code => code !== 'zh-CN')
  const workflowFiles = fs.readdirSync(path.join(root, 'src/i18n/workflows')).filter(file => file.endsWith('.json')).sort()
  if (workflowFiles.join('|') !== ['catalog.json', ...workflowLocales.map(locale => `${locale}.json`)].sort().join('|')) throw new Error('Workflow locale files differ')
  for (const locale of workflowLocales) parseWorkflowResource(read(`src/i18n/workflows/${locale}.json`), workflowCatalog, locale)

  const matrix = read('docs/roadmap/internationalization-work-matrix.json')
  if (!record(matrix) || !Array.isArray(matrix.locales) || JSON.stringify(matrix.locales) !== JSON.stringify(locales)) {
    throw new Error('Locale directory and implementation matrix differ')
  }
  // Branch resource checks may run before all product paths have been verified.
  // The default CLI, merge check and release workflow always require acceptance.
  if (!resourcesOnly) {
    for (const [locale, entry] of Object.entries(directory)) {
      if (locale === 'zh-CN' || !record(entry) || !entry.ready) continue
      const allRows = [matrix.products, matrix.surfaces]
      if (allRows.some(rows => !Array.isArray(rows) || !rows.length || rows.some(row => (
        !record(row) || !record(row.localeStatus) || row.localeStatus[locale] !== 'verified'
      )))) throw new Error(`Locale is public before product/surface acceptance: ${locale}`)
    }
  }
  return { locales: locales.length, domains: domains.length, result: resourcesOnly
    ? 'Resource files and parameters only. Product acceptance was not checked.'
    : 'Resources, parameters and product acceptance agree.' }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = checkResources(defaultRoot, { resourcesOnly: process.argv.includes('--resources-only') })
  console.log(`i18n resources passed: ${result.locales} locales. ${result.result}`)
}
