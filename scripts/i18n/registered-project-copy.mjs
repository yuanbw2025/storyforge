import { createHash } from 'node:crypto'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { sourceTranslationRows } from './translate-source-table.mjs'
import { LOCALES, SOURCE_COLLECTION_CATALOG } from './translation-table.mjs'

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./translate-source-table.mjs').CollectedTranslationRow} CollectedTranslationRow */
/** @typedef {{ key: import('../../src/i18n/project-copy-core.mjs').ProjectCopyKey; source: string; sourceHash: string; row: CollectedTranslationRow;
 * reference: [string, string]; parameters: string[]; resourceKind: 'registered-table-alias' }} RegisteredProjectResource */
/** @typedef {{ key: string; source: string; sourceHash: string; row: CollectedTranslationRow;
 * reference?: [string, string]; parameters?: string[]; sourceLocale?: string;
 * resourceKind?: 'registered-table-alias' }} ProjectResourceRow */

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')

/** Immutable resource addresses for already registered flat messages. Text
 * continues to live in its original master row, not in a copied source row.
 * @param {Pick<TranslationTable, 'rows'>} table @returns {RegisteredProjectResource[]} */
export function registeredProjectCopies(table) {
  /** @type {RegisteredProjectResource[]} */
  const entries = []
  for (const row of table.rows) {
    if (row[0] === SOURCE_COLLECTION_CATALOG || !(row[0] === 'core' || row[0].startsWith('domain:'))) continue
    const cells = row.slice(2)
    if (cells.length !== 6 || !cells.every(value => typeof value === 'string') || cells.some(value => !value.trim())) continue
    const [source, ...translations] = cells
    /** @type {string[]} */
    let parameters
    try {
      parameters = messageParameters(source).sort()
      if (translations.some(value => JSON.stringify(messageParameters(value).sort()) !== JSON.stringify(parameters))) continue
    } catch { continue /* Structured/raw templates are not message aliases. */ }
    const identity = row[0] + '\0' + row[1]
    entries.push({ key: `/source_${sha('registered\0' + identity).slice(0, 24)}`, reference: [row[0], row[1]],
      row: /** @type {CollectedTranslationRow} */ (row), source, sourceHash: sha(identity + '\0' + source), parameters, resourceKind: 'registered-table-alias' })
  }
  return entries
}

/** @param {TranslationTable} table @returns {ProjectResourceRow[]} */
export function projectResourceRows(table) {
  const rows = [...sourceTranslationRows(table), ...registeredProjectCopies(table)]
  if (new Set(rows.map(row => row.key)).size !== rows.length) throw Error('I18N_PROJECT_RESOURCE_IDENTITY_COLLISION')
  return rows
}

/** Discovery can propose source keys without a complete translation. A tool
 * that rewrites callers may use only the keys already translated in the master.
 * @template {{lookupKey?: string, resourceKind?: string, references?: readonly (readonly string[])[]}} T
 * @param {readonly T[]} occurrences
 * @param {ReadonlyMap<string, {row: readonly unknown[]}>} resources */
export function translatableSourceOccurrences(occurrences, resources) {
  return occurrences.filter(occurrence => {
    const [reference] = occurrence.references ?? []
    const key = occurrence.resourceKind === 'registered-table-alias' && occurrence.lookupKey
      || occurrence.references?.length === 1 && reference?.[0] === 'domain:project-source' && reference[1]
    if (!key) return false
    const cells = resources.get(key)?.row.slice(2)
    return cells?.length === LOCALES.length && cells.every(cell => typeof cell === 'string' && Boolean(cell.trim()))
  })
}

/** UI actions use the declared shared core vocabulary. Other matches must
 * produce exactly the same six messages; product wording stays unambiguous.
 * @param {{params?: readonly unknown[]; sourceLanguage?: string; purpose?: string; text: string}} record
 * @param {readonly (readonly [string, string])[] | undefined} references
 * @param {ReadonlyMap<string, RegisteredProjectResource>} entries */
export function registeredCopyForOccurrence(record, references, entries) {
  if (!references?.length) return undefined
  const parameters = (record.params ?? []).map((_, index) => 'p' + index).sort()
  const candidates = references.map(reference => entries.get(reference.join('\0')))
  const locale = record.sourceLanguage ?? 'zh-CN', column = LOCALES.indexOf(locale) + 2
  const slots = Object.fromEntries(parameters.map(name => [name, '{' + name + '}']))
  /** @param {RegisteredProjectResource | undefined} entry @returns {entry is RegisteredProjectResource} */
  const compatible = entry => Boolean(entry && JSON.stringify(entry.parameters) === JSON.stringify(parameters)
    && formatMessage(locale, entry.key, entry.row[column], slots) === record.text)
  if (record.purpose === 'ui-text' || record.purpose === 'ui-attribute') {
    const shared = candidates.filter(entry => compatible(entry) && entry.reference[0] === 'core'
      && /^\/(?:common\/|dialog\/|nav\/returnHome$)/.test(entry.reference[1]))
    if (shared.length === 1) return shared[0]
  }
  if (!candidates.every(compatible)) return undefined
  if (candidates.some(entry => JSON.stringify(entry.row.slice(2)) !== JSON.stringify(candidates[0].row.slice(2)))) return undefined
  return candidates.sort((a, b) => a.reference.join('\0') < b.reference.join('\0') ? -1 : a.reference.join('\0') > b.reference.join('\0') ? 1 : 0)[0]
}
