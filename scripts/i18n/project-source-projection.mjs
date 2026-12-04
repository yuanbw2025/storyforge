import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import { LOCALES } from './translation-table.mjs'
import { sourceTranslationRows } from './translate-source-table.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const PROJECT_COPY_BUCKETS = Object.freeze([... '0123456789abcdef'])

/** A generated projection of selected source keys, never a second editable
 * translation table. The caller selects actual bound consumers; this function
 * does not assert that the rest of the project has been integrated. */
export function projectSourceResources(table, selectedKeys) {
  if (table.version !== 1 || JSON.stringify(table.columns) !== JSON.stringify(['catalog', 'key', ...LOCALES])
    || !Array.isArray(table.rows) || !Array.isArray(selectedKeys) || !selectedKeys.length
    || new Set(selectedKeys).size !== selectedKeys.length) throw Error('I18N_PROJECT_PROJECTION_INVALID')
  const selected = new Set(selectedKeys)
  const rows = new Map(sourceTranslationRows(table).filter(row => selected.has(row.key)).map(row => [row.key, row]))
  const resources = Object.fromEntries(LOCALES.map(locale => [locale,
    Object.fromEntries(PROJECT_COPY_BUCKETS.map(bucket => [bucket, {}]))]))
  const sources = Object.fromEntries(PROJECT_COPY_BUCKETS.map(bucket => [bucket, {}]))
  for (const key of [...selected].sort()) {
    const entry = rows.get(key)
    if (!/^\/source_[a-f0-9]{24}$/.test(key) || !entry) throw Error('I18N_PROJECT_SOURCE_MISSING')
    const { row, source, sourceHash } = entry, parameters = messageParameters(source), bucket = key[8]
    sources[bucket][key] = sourceHash
    for (const [index, locale] of LOCALES.entries()) {
      const value = row[index + 2]
      if (typeof value !== 'string' || !value.trim()) throw Error('I18N_PROJECT_TRANSLATION_MISSING')
      if (JSON.stringify(messageParameters(value)) !== JSON.stringify(parameters)) throw Error('I18N_PROJECT_PARAMETERS_CHANGED')
      Object.defineProperty(resources[locale][bucket], key, { value, enumerable: true })
    }
  }
  const buckets = Object.fromEntries(PROJECT_COPY_BUCKETS.map(bucket => {
    const keys = Object.keys(sources[bucket])
    return [bucket, { count: keys.length, keyHash: messageCatalogSourceHash(keys), sourceHash: messageCatalogSourceHash(sources[bucket]),
      resourceHashes: Object.fromEntries(LOCALES.map(locale => [locale, messageCatalogSourceHash(resources[locale][bucket])])) }]
  }))
  return { manifest: { schema: 'storyforge.i18n.project-copy.v1', locales: [...LOCALES], buckets }, resources }
}

/** The Web host excludes documents, native programs and archived packages.
 * Those hosts project their own keys from the same master table. */
export function appProjectSourceKeys(root) {
  const directory = path.join(root, 'docs/roadmap/internationalization-source-index')
  const keys = new Set()
  for (const name of fs.readdirSync(directory).filter(name => name.endsWith('.json') && name !== 'index.json')) {
    const area = JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8'))
    for (const file of area.files) if (file.path.startsWith('src/') && !file.path.includes('!/')) {
      for (const occurrence of file.occurrences ?? []) for (const [catalog, key] of occurrence.references ?? []) {
        if (catalog === 'domain:project-source') keys.add(key)
      }
    }
  }
  return [...keys].sort()
}

export function generateAppProjectSourceResources(root, write = false) {
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const keys = appProjectSourceKeys(root), { manifest, resources } = projectSourceResources(table, keys)
  const outputs = new Map([['catalog.json', JSON.stringify(manifest, null, 2) + '\n']])
  for (const locale of LOCALES) for (const bucket of PROJECT_COPY_BUCKETS) {
    outputs.set(locale + '/' + bucket + '.json', JSON.stringify(resources[locale][bucket]) + '\n')
  }
  const target = path.join(root, 'src/i18n/project-copy'), changed = []
  for (const [relative, content] of outputs) {
    const file = path.join(target, relative)
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) continue
    changed.push(relative)
    if (write) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content) }
  }
  return { sourceKeys: keys.length, locales: LOCALES.length, bucketsPerLocale: PROJECT_COPY_BUCKETS.length,
    changedFiles: changed, largestResourceBytes: Math.max(...[...outputs].filter(([name]) => name !== 'catalog.json').map(([, value]) => Buffer.byteLength(value))),
    bindingComplete: false }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode)) throw Error('I18N_PROJECT_PROJECTION_MODE_INVALID')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const report = generateAppProjectSourceResources(root, mode === '--write')
  console.log(JSON.stringify(report))
  if (mode === '--check' && report.changedFiles.length) process.exitCode = 1
}
