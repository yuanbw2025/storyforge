import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { build } from 'esbuild'
import { validateMessageCatalogs, messageParameters } from '../../src/i18n/message-contract.mjs'
import { createHash } from 'node:crypto'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import {collectLiveSourceCoverage} from './source-coverage.mjs'

export const LOCALES = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
export const SOURCE_COLLECTION_CATALOG = 'domain:project-source'
/** @typedef {[catalog: string, key: string, ...cells: unknown[]]} TranslationRow */
/** @typedef {{version: number; columns: string[]; rows: TranslationRow[]}} TranslationTable */
/** @typedef {ReturnType<import('./source-coverage.mjs').inspectSourceCoverage>} SourceCoverage */
/** @typedef {Record<string, unknown>} LocaleCatalog */
/** @typedef {Record<string, LocaleCatalog>} LocaleCatalogs */
/** @typedef {Record<string, Record<string, string>>} NativeMessages */
/** @typedef {{id: string; values: LocaleCatalogs; atomic?: boolean; rawText?: boolean;
 * write?: (locale: string, values: LocaleCatalog) => void; writeAll?: (values: LocaleCatalogs) => void}} CatalogGroup */
/** @typedef {{assetId: string; name: string; description: string;
 * steps?: {id: string; label: string; userHint?: string}[]}} BuiltinSeed */
const columns = ['catalog', 'key', ...LOCALES]
const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** @param {string} file */
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const same = isDeepStrictEqual
/** @param {string} key */
const escape = key => key.replaceAll('~', '~0').replaceAll('/', '~1')
/** @param {string} key */
const unescape = key => key.replaceAll('~1', '/').replaceAll('~0', '~')
/** @param {unknown} value @returns {value is Record<string, unknown>} */
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)

/** @param {unknown} row @returns {asserts row is TranslationRow} */
function validateRow(row) {
  if (!Array.isArray(row) || row.length !== columns.length || typeof row[0] !== 'string' || typeof row[1] !== 'string' || !row[1].startsWith('/') || /~(?![01])/u.test(row[1])) throw Error('Invalid translation table row')
  if (row[0] === SOURCE_COLLECTION_CATALOG && (!/^\/source_[a-f0-9]{24}$/.test(row[1])
    || !(typeof row[2] === 'string' && row[2].trim() || row[2] === null && typeof row[3] === 'string' && row[3].trim())
    || row.slice(3).some(value => value !== null && typeof value !== 'string'))) throw Error('Invalid collected source row')
}

/** Plurals remain one message, allowing each language's own plural categories.
 * @param {unknown} value @param {string} [prefix] @param {Map<string, unknown>} [result] */
function leaves(value, prefix = '', result = new Map()) {
  if (object(value) && !('$plural' in value)) {
    for (const [key, child] of Object.entries(value)) leaves(child, prefix + '/' + escape(key), result)
  } else result.set(prefix, value)
  return result
}

/** @param {LocaleCatalog} root @param {string} pointer @param {unknown} value */
function assign(root, pointer, value) {
  const parts = pointer.slice(1).split('/').map(unescape)
  const leaf = parts.pop()
  if (leaf === undefined) throw Error('Invalid translation table pointer')
  let target = root
  for (const key of parts) {
    if (!Object.hasOwn(target, key)) Object.defineProperty(target, key, { value: {}, enumerable: true })
    const intermediate = target[key]
    if (!object(intermediate)) throw Error('Conflicting translation table pointer: ' + pointer)
    target = intermediate
  }
  Object.defineProperty(target, leaf, { value, enumerable: true, configurable: true })
}

/** Read existing runtime formats once; the table does not introduce a runtime. @param {string} root */
export async function discoverCatalogs(root) {
  const base = path.join(root, 'src/i18n')
  /** @type {CatalogGroup[]} */
  const groups = []
  /** @param {string} id @param {string} directory */
  function files(id, directory) {
    const targets = Object.fromEntries(LOCALES.map(locale => [locale, path.join(directory, locale + '.json')]))
    groups.push({ id, values: Object.fromEntries(LOCALES.map(locale => [locale, read(targets[locale])])),
      write(locale, value) { fs.writeFileSync(targets[locale], JSON.stringify(value, null, 2) + '\n') } })
  }
  files('core', path.join(base, 'locales'))
  files('preview', path.join(base, 'preview'))
  const emergencyFile = path.join(base, 'emergency.json')
  groups.push({ id: 'emergency', values: read(emergencyFile), writeAll(values) { fs.writeFileSync(emergencyFile, JSON.stringify(values, null, 2) + '\n') } })
  for (const name of fs.readdirSync(path.join(base, 'domains')).sort()) {
    if (fs.statSync(path.join(base, 'domains', name)).isDirectory()) files('domain:' + name, path.join(base, 'domains', name))
  }
  // Chinese built-ins retain their immutable compatibility source. Foreign
  // columns project onto the existing template/workflow translation formats.
  if (fs.existsSync(path.join(base, 'prompts/catalog.json'))) {
    const bundled = await build({ stdin: { resolveDir: root, contents: `
      import {SYSTEM_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds.ts';
      import {NOVEL_CONTENT_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds-novel.ts';
      import {SYSTEM_WORKFLOW_SEEDS} from './src/lib/ai/workflow-seeds.ts';
      import {CRAFT_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds-craft.ts';
      export const prompts=[...SYSTEM_PROMPT_SEEDS,...NOVEL_CONTENT_PROMPT_SEEDS,...CRAFT_PROMPT_SEEDS];
      export const workflows=SYSTEM_WORKFLOW_SEEDS;
    ` }, bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent' })
    /** @type {Record<string, BuiltinSeed[]>} */
    const seeds = await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'))
    for (const kind of ['prompts', 'workflows']) {
      const catalog = read(path.join(base, kind, 'catalog.json'))
      const source = new Map(seeds[kind].map(row => [row.assetId, row]))
      const originals = Object.fromEntries(LOCALES.slice(1).map(locale => [locale, read(path.join(base, kind, locale + '.json'))]))
      /** @type {LocaleCatalogs} */
      const values = { 'zh-CN': {} }
      for (const id of Object.keys(catalog.entries)) {
        const row = source.get(id)
        if (!row) throw Error('Missing built-in source: ' + id)
        if (kind === 'workflows' && !row.steps) throw Error('Missing built-in workflow steps: ' + id)
        values['zh-CN'][id] = kind === 'prompts' ? row : {
          name: row.name, description: row.description,
          steps: row.steps?.map(step => ({ sourceStepId: step.id, label: step.label, userHint: step.userHint })),
        }
      }
      for (const locale of LOCALES.slice(1)) values[locale] = Object.fromEntries(Object.entries(originals[locale].entries).map(([id, entry]) => {
        if (!object(entry)) throw Error('Invalid built-in translation: ' + id)
        return [id, kind === 'prompts' ? entry.template : { name: entry.name, description: entry.description, steps: entry.steps }]
      }))
      for(const locale of LOCALES)values[locale]=JSON.parse(JSON.stringify(values[locale]))
      groups.push({ id: kind, values, atomic: true, write(locale, translated) {
        if (locale === 'zh-CN') {
          if (!same(translated, values['zh-CN'])) throw Error('Edit the registered Chinese built-in source before refreshing its table row')
          return
        }
        const resource = structuredClone(originals[locale])
        for (const [id, entry] of Object.entries(translated)) {
          if (!Object.hasOwn(resource.entries, id)) throw Error('Unregistered built-in: ' + id)
          if (kind === 'prompts') resource.entries[id].template = entry
          else Object.assign(resource.entries[id], entry)
        }
        fs.writeFileSync(path.join(base, kind, locale + '.json'), JSON.stringify(resource, null, 2) + '\n')
      } })
    }
  }
  return groups
}

/** @param {CatalogGroup[]} groups @param {TranslationTable} [previous] @returns {TranslationTable} */
export function tableFromCatalogs(groups, previous) {
  const old = new Map((previous?.rows ?? []).map(row => [row[0] + '\0' + row[1], row]))
  /** @type {TranslationRow[]} */
  const rows = []
  for (const group of groups) {
    const maps = Object.fromEntries(LOCALES.map(locale => [locale, group.atomic
      ? new Map(Object.entries(group.values[locale]).map(([id, value]) => ['/' + escape(id), value]))
      : leaves(group.values[locale])]))
    for (const [key, source] of maps['zh-CN']) {
      const before = old.get(group.id + '\0' + key)
      rows.push([group.id, key, source, ...LOCALES.slice(1).map((locale, index) =>
        before && !same(before[2],source) ? null : before && before[index + 3] != null ? before[index + 3] : maps[locale].get(key) ?? null)])
    }
  }
  // Collection rows also feed source projections and must retain their history
  // when registered catalogs are refreshed.
  const pending = new Set()
  for (const row of previous?.rows ?? []) if (row[0] === SOURCE_COLLECTION_CATALOG) {
    validateRow(row)
    if (pending.has(row[1])) throw Error('Duplicate collected source key: ' + row[1])
    pending.add(row[1]); rows.push(row)
  }
  return structuredClone({ version: 1, columns, rows })
}

/** @param {TranslationTable} table @param {CatalogGroup[]} groups @param {Set<string>} [acceptedSourceKeys] */
export function catalogsFromTable(table, groups, acceptedSourceKeys = new Set()) {
  if (table.version !== 1 || !same(table.columns, columns) || !Array.isArray(table.rows)) throw Error('Invalid translation table header')
  const known = new Map(groups.map(group => [group.id, group]))
  /** @type {Map<string, LocaleCatalogs>} */
  const values = new Map(groups.map(group => [group.id, Object.fromEntries(LOCALES.map(locale => [locale, {}]))]))
  const seen = new Set()
  const sourceKeys = new Set(table.rows.filter(row=>row?.[0]===SOURCE_COLLECTION_CATALOG).map(row=>row[1]))
  if (!(acceptedSourceKeys instanceof Set) || [...acceptedSourceKeys].some(key => !sourceKeys.has(key))) throw Error('Invalid source coverage acceptance')
  const missing = []
  const unbound = []
  for (const row of table.rows) {
    validateRow(row)
    const [id, key] = row, identity = id + '\0' + key, group = known.get(id)
    if (seen.has(identity)) throw Error('Unknown or duplicate translation key: ' + id + key)
    if (id === SOURCE_COLLECTION_CATALOG) {
      seen.add(identity); if(!acceptedSourceKeys.has(key))unbound.push(id + key)
      for (const [index, locale] of LOCALES.entries()) if (row[index + 2] == null) missing.push(id + key + ':' + locale)
      continue
    }
    const target = values.get(id)
    if (!group || !target) throw Error('Unknown or duplicate translation key: ' + id + key)
    if(group.atomic && (!Object.hasOwn(group.values['zh-CN'],unescape(key.slice(1))) || !same(row[2],group.values['zh-CN'][unescape(key.slice(1))]))) throw Error('Edit the registered Chinese built-in source before refreshing its table row')
    if(group.rawText && (key!=='/body' || row[2]!==group.values['zh-CN'].body || row.slice(3).some(/** @param {unknown} value */ value=>value!==null&&(typeof value!=='string'||!value.trim()||/\p{Script=Han}/u.test(value))))) throw Error('Invalid owned sample translation: '+id)
    seen.add(identity)
    for (const [index, locale] of LOCALES.entries()) {
      const value = row[index + 2]
      if (value == null) { missing.push(id + key + ':' + locale); continue }
      if (group.atomic) Object.defineProperty(target[locale], unescape(key.slice(1)), { value, enumerable: true })
      else assign(target[locale], key, value)
    }
  }
  for (const row of tableFromCatalogs(groups).rows) if (!seen.has(row[0] + '\0' + row[1])) throw Error('Missing table source: ' + row[0] + row[1])
  return { values, missing, unbound }
}

/** Availability only; exact native consumers are checked at their call sites.
 * These are shipped client sources, never tests, smoke scripts or author data. */
export const NATIVE_PROJECT_SOURCE_FILES = Object.freeze([
  'scripts/desktop/http-transport.mjs',
  'scripts/desktop/main.mjs',
  'scripts/desktop/updater.mjs',
  'android/app/src/main/java/com/storyforge/client/StoryForgeHttpPlugin.java',
  'android/app/src/main/java/com/storyforge/client/ClientUpdatePlugin.java',
])
export const DESKTOP_ENTRY_SOURCE_KEYS = Object.freeze({
  Name: '/source_3baed207bc6882f39a7fd89b',
  Comment: '/source_cd38d6afe03562618cc53b0b',
})
const desktopEntryPath = 'scripts/distribution/arch/storyforge.desktop'
/** @param {string} root */
export function nativeClientSourceKeys(root) {
  /** @type {Set<string>} */
  const keys = new Set()
  for (const relative of NATIVE_PROJECT_SOURCE_FILES) {
    const file = path.join(root, relative)
    if (!fs.existsSync(file)) continue
    if (fs.lstatSync(file).isSymbolicLink()) throw Error('I18N_NATIVE_SOURCE_SYMLINK')
    for (const match of fs.readFileSync(file, 'utf8').matchAll(/["'](\/source_[a-f0-9]{24})["']/g)) keys.add(match[1])
  }
  if (fs.existsSync(path.join(root, desktopEntryPath))) {
    if (fs.lstatSync(path.join(root, desktopEntryPath)).isSymbolicLink()) throw Error('I18N_NATIVE_SOURCE_SYMLINK')
    for (const key of Object.values(DESKTOP_ENTRY_SOURCE_KEYS)) keys.add(key)
  }
  return [...keys].sort()
}

/** Keep launcher identities and invocation bytes; only project registered display fields. @param {string} value */
export const encodeDesktopEntryValue = value => value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t')
/** @param {string} source @param {NativeMessages} messages */
export function desktopEntryFromMessages(source, messages) {
  const seen = new Set()
  const lines = source.split('\n').flatMap(/** @param {string} line */ line => {
    const match = /^(Name|Comment)(?:\[(?:zh_CN|en|fr|de|it|es)\])?=/.exec(line)
    if (!match) return [line]
    const field = match[1]
    if (field !== 'Name' && field !== 'Comment') throw Error('I18N_DESKTOP_ENTRY_FIELD_INVALID')
    if (seen.has(field)) return []
    seen.add(field)
    const key = DESKTOP_ENTRY_SOURCE_KEYS[field]
    if (LOCALES.some(locale => typeof messages[locale]?.[key] !== 'string' || !messages[locale][key].trim())) throw Error('I18N_DESKTOP_ENTRY_TRANSLATION_MISSING')
    return [`${field}=${encodeDesktopEntryValue(messages.en[key])}`, ...LOCALES.map(locale => `${field}[${locale === 'zh-CN' ? 'zh_CN' : locale}]=${encodeDesktopEntryValue(messages[locale][key])}`)]
  })
  if (seen.size !== Object.keys(DESKTOP_ENTRY_SOURCE_KEYS).length) throw Error('I18N_DESKTOP_ENTRY_FIELDS_MISSING')
  return lines.join('\n')
}

/** Project selected content-addressed rows; no second editable dictionary.
 * @param {TranslationTable} table @param {string[]} keys @returns {NativeMessages} */
export function nativeClientSourceMessages(table, keys) {
  if (table.version !== 1 || !same(table.columns, columns) || !Array.isArray(table.rows)
    || new Set(keys).size !== keys.length) throw Error('I18N_NATIVE_SOURCE_TABLE_INVALID')
  const selected = new Set(keys)
  /** @type {Map<string, TranslationRow>} */
  const rows = new Map()
  for (const row of table.rows) if (row[0] === SOURCE_COLLECTION_CATALOG && selected.has(row[1])) {
    if (rows.has(row[1])) throw Error('I18N_NATIVE_SOURCE_DUPLICATE')
    rows.set(row[1], row)
  }
  const values = Object.fromEntries(LOCALES.map(locale => [locale, {}]))
  for (const key of keys) {
    const row = rows.get(key)
    if (!/^\/source_[a-f0-9]{24}$/.test(key) || !row || row.length !== columns.length) throw Error('I18N_NATIVE_SOURCE_MISSING')
    const original = [row[2], row[3]].find(value => typeof value === 'string'
      && '/source_' + createHash('sha256').update(value).digest('hex').slice(0, 24) === key)
    if (typeof original !== 'string') throw Error('I18N_NATIVE_SOURCE_IDENTITY_CHANGED')
    const parameters = messageParameters(original)
    for (const [index, locale] of LOCALES.entries()) {
      const value = row[index + 2]
      if (typeof value !== 'string' || !value.trim()) throw Error('I18N_NATIVE_SOURCE_TRANSLATION_MISSING')
      if (!same(messageParameters(value), parameters)) throw Error('I18N_NATIVE_SOURCE_PARAMETERS_CHANGED')
      Object.defineProperty(values[locale], key, { value, enumerable: true })
    }
  }
  return values
}

/** Native processes read generated assets, without loading the web application.
 * @param {string} root @param {LocaleCatalogs} catalogs @param {unknown} catalog @param {boolean} [write] */
export function projectNativeClientResources(root, catalogs, catalog, write = false) {
  for (const values of Object.values(catalogs)) if (Object.values(values).some(value => typeof value !== 'string')) throw Error('Native client messages must be plain string entries')
  const messages = /** @type {NativeMessages} */ (catalogs)
  const keys = nativeClientSourceKeys(root)
  const sources = keys.length ? nativeClientSourceMessages(read(path.join(root, 'i18n/translations.json')), keys) : undefined
  const projected = sources ? Object.fromEntries(LOCALES.map(locale => {
    if (!messages[locale] || keys.some(key => Object.hasOwn(messages[locale], key))) throw Error('I18N_NATIVE_SOURCE_COLLISION')
    return [locale, { ...messages[locale], ...sources[locale] }]
  })) : messages
  const content = JSON.stringify({ version: 1, catalog, messages: projected }, null, 2) + '\n'
  const targets = ['scripts/desktop/locales.json', 'android/app/src/main/assets/storyforge-native-locales.json']
  const differences = []
  for (const relative of targets) {
    const file = path.join(root, relative)
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) continue
    differences.push(relative)
    if (write) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content) }
  }
  const desktopFile = path.join(root, desktopEntryPath)
  if (fs.existsSync(desktopFile)) {
    const before = fs.readFileSync(desktopFile, 'utf8'), after = desktopEntryFromMessages(before, projected)
    if (before !== after) {
      differences.push(desktopEntryPath)
      if (write) fs.writeFileSync(desktopFile, after)
    }
  }
  return differences
}

// Catalog checks run alongside the base-to-HEAD source check and the two
// packaged resource projections. Discovery candidates stay visible in the
// report. They never become accepted keys, including when a PR passes.
/** @param {string} mode
 * @param {{missing: string[]; differences: string[]; unbound: string[]; coverage: SourceCoverage}} options */
export function tableCheckFailed(mode, { missing, differences, unbound, coverage }) {
  if (mode !== '--check' && mode !== '--check-catalogs') throw Error('Unknown table check')
  if (missing.length || differences.length || coverage.errors.length || coverage.summary.missingTranslations) return true
  if (mode === '--check') return !coverage.complete || unbound.length !== 0
  return unbound.length !== coverage.summary.unresolvedSourceRows
}

async function main() {
  const mode = process.argv[2] ?? '--check', file = path.join(defaultRoot, 'i18n/translations.json')
  const groups = await discoverCatalogs(defaultRoot)
  if (mode === '--extract' || mode === '--refresh') {
    if (mode === '--extract' && fs.existsSync(file)) throw Error('Translation table already exists; use --refresh to retain its edits')
    const table = tableFromCatalogs(groups, fs.existsSync(file) ? read(file) : undefined)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(table, null, 2) + '\n')
    console.log(`Translation table: ${table.rows.length} rows, six language columns`)
    return
  }
  const checking = mode === '--check' || mode === '--check-catalogs'
  if (!checking && !['--write', '--write-native', '--check-native'].includes(mode)) throw Error('Use --extract, --refresh, --write, --write-native, --check-native, --check-catalogs or --check')
  const table=read(file)
  if (mode === '--write-native' || mode === '--check-native') {
    const { values, missing, unbound } = catalogsFromTable(table, groups)
    const native = values.get('domain:native-client')
    if (!native || missing.some(key => key.startsWith('domain:native-client/'))) throw Error('I18N_NATIVE_CLIENT_TRANSLATION_MISSING')
    const differences = projectNativeClientResources(defaultRoot, native, read(path.join(defaultRoot, 'src/i18n/catalog.json')), mode === '--write-native')
    if (mode === '--check-native' && differences.length) throw Error('I18N_NATIVE_CLIENT_ASSETS_STALE: ' + differences.join(', '))
    console.log(JSON.stringify({ scope: 'native-client-assets-only', files: differences, sourceKeys: nativeClientSourceKeys(defaultRoot).length,
      wholeProjectAccepted: false, unboundSourceRows: unbound.length }))
    return
  }
  const {projectResourceRows}=await import('./registered-project-copy.mjs')
  const at=process.argv.indexOf('--source-snapshot'),snapshotOutput=at<0?undefined:process.argv[at+1]
  if(at>=0&&!snapshotOutput)throw Error('Missing --source-snapshot output path')
  const baseAt = process.argv.indexOf('--base')
  /** @type {((files: import('./source-coverage.mjs').CoverageFile[]) => ReadonlySet<import('./source-coverage.mjs').CoverageOccurrence>) | undefined} */
  let compareBase
  if (baseAt >= 0) {
    if (mode !== '--check-catalogs') throw Error('Only merge catalog checks accept --base')
    const { inheritedDiscoveries } = await import('./merge-discoveries.mjs')
    const base = process.argv[baseAt + 1]
    compareBase = files => inheritedDiscoveries(defaultRoot, base, table, files)
  }
  const coverage=collectLiveSourceCoverage(defaultRoot,table,new Map(projectResourceRows(table).map(row=>[row.key,row])),{snapshotOutput,compareBase})
  const { values, missing, unbound } = catalogsFromTable(table, groups,coverage.acceptedSourceKeys)
  if (mode === '--write' && (unbound.length || !coverage.complete)) throw Error(`Complete collection, translation and runtime binding before generating resources: ${unbound.length} unresolved source rows; ${coverage.summary.unresolvedOccurrences} occurrences; ${coverage.summary.mediaPending} media; ${coverage.summary.localeRulesPending} language rules`)
  const differences = []
  for (const group of groups) {
    const generated = values.get(group.id)
    if (!generated) throw Error('Missing compiled translation catalog: ' + group.id)
    for (const locale of LOCALES) if (!same(group.values[locale], generated[locale])) differences.push(group.id + ':' + locale)
    if (mode === '--write') {
      if (group.writeAll) { if (!same(group.values,generated)) group.writeAll(generated) }
      else {
        if (!group.write) throw Error('Missing translation catalog writer: ' + group.id)
        for (const locale of LOCALES) if (!same(group.values[locale],generated[locale])) group.write(locale, generated[locale])
      }
    }
  }
  const native = values.get('domain:native-client')
  if (native) differences.push(...projectNativeClientResources(defaultRoot,
    native, read(path.join(defaultRoot, 'src/i18n/catalog.json')), mode === '--write'))
  if(mode==='--write') {
    const file=path.join(defaultRoot,'src/i18n/catalog-source-hashes.json'), manifest=read(file)
    for(const group of groups) {
      if(group.atomic || !manifest.catalogs[group.id])continue
      const resources=values.get(group.id)
      if (!resources) throw Error('Missing compiled translation catalog: ' + group.id)
      const sourceHash=messageCatalogSourceHash(resources['zh-CN'])
      const complete=!missing.some(row=>row.startsWith(group.id+'/')) && (group.id==='preview' || !validateMessageCatalogs(resources,LOCALES).length)
      // These hashes record source alignment, not a claim of translation quality.
      manifest.catalogs[group.id]={sourceHash,translationSourceHashes:Object.fromEntries(LOCALES.slice(1).map(locale=>[locale,complete?sourceHash:'0'.repeat(64)]))}
    }
    const next=JSON.stringify(manifest,null,2)+'\n'
    if(fs.readFileSync(file,'utf8')!==next)fs.writeFileSync(file,next)
  }
  console.log(JSON.stringify({ rows: table.rows.length, missingTranslations: missing.length, unboundSourceRows: unbound.length, catalogDifferences: differences.length,sourceCoverage:coverage.summary }))
  if (checking && tableCheckFailed(mode, { missing, differences, unbound, coverage })) {
    if (differences.length) console.error('Regenerate runtime catalogs: ' + differences.join(', '))
    if(coverage.errors.length)console.error('Source coverage errors: '+coverage.errors.slice(0,8).join(', '))
    process.exitCode = 1
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error.message); process.exitCode = 1 })
