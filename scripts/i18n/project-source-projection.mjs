import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import { LOCALES } from './translation-table.mjs'
import { sourceTranslationRows } from './translate-source-table.mjs'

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
