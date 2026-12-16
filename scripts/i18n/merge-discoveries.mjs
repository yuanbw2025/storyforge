import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { collectRepositorySource } from './collect-source-text.mjs'
import { decodeText, findHan } from './inventory.mjs'

/** @typedef {import('./source-coverage.mjs').CoverageOccurrence & {
 * kind?: string; purpose?: string; textHash?: string; sourceTranslationHashes?: Record<string, string>;
 * reusedExistingTranslation?: boolean}} Discovery */
/** @template {Discovery} T
 * @typedef {{path: string; area?: string; disposition?: string; parseErrors?: number; occurrences?: T[]}} DiscoveryFile */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @param {Buffer} bytes */
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const source = 'domain:project-source'

// The scanner proposes a content address even for text with no lookup in the
// program. A reference actually read by the program must always be registered.
/** @param {Discovery} item @param {ReadonlySet<string>} known */
function proposal(item, known) {
  const ref = item.references?.[0]
  if (item.reusedExistingTranslation !== false || !/^requires-/.test(item.binding ?? '')
    || !/^[a-f0-9]{64}$/.test(item.textHash ?? '') || !Array.isArray(item.references) || item.references.length !== 1
    || !Array.isArray(ref) || ref.length !== 2 || ref[0] !== source || !/^\/source_[a-f0-9]{24}$/.test(ref[1])
    || known.has(ref[1]) || item.lookupKey || item.canonicalProjection) return null
  return JSON.stringify([ref[1], item.textHash, item.kind, item.purpose, item.binding, item.sourceTranslationHashes])
}

/** @template {Discovery} T
 * @param {readonly DiscoveryFile<Discovery>[]} before @param {readonly DiscoveryFile<T>[]} after
 * @param {ReadonlySet<string>} known */
export function matchPendingDiscoveries(before, after, known) {
  /** @type {Set<T>} */
  const matched = new Set()
  const originals = new Map(before.map(file => [file.path, file]))
  for (const file of after) {
    const previous = originals.get(file.path)
    if (!previous || previous.parseErrors || file.parseErrors) continue
    /** @type {Map<string, number>} */
    const counts = new Map()
    for (const item of previous.occurrences ?? []) {
      const id = proposal(item, known)
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    for (const item of file.occurrences ?? []) {
      const id = proposal(item, known)
      if (!id) continue
      const count = counts.get(id)
      if (!count) continue
      counts.set(id, count - 1)
      matched.add(item)
    }
  }
  return matched
}

/** Compare scanner proposals with the actual PR base, once per source file.
 * Deleted table rows, new occurrences, other files and all real lookups stay
 * subject to the ordinary source and resource checks. Nothing is marked bound.
 * @template {Discovery} T
 * @param {string} root @param {string} base @param {Pick<TranslationTable, 'rows'>} table
 * @param {readonly DiscoveryFile<T>[]} files
 */
export function inheritedDiscoveries(root, base, table, files) {
  if (!/^[0-9a-f]{40}$/.test(base)) throw Error('I18N_MERGE_BASE_REQUIRED')
  /** @param {...string} args */
  const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 128 * 1024 * 1024 })
  const tree = new Map(git('ls-tree', '-rz', base).toString().split('\0').flatMap(line => {
    const match = /^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$/.exec(line)
    return match ? [[match[2], match[1]]] : []
  }))
  const known = new Set(table.rows.filter(row => row[0] === source).map(row => row[1]))
  const master = tree.get('i18n/translations.json')
  if (master) {
    /** @type {TranslationTable} */
    const previous = JSON.parse(git('cat-file', 'blob', master).toString())
    for (const row of previous.rows) if (row[0] === source) known.add(row[1])
  }
  /** @type {Map<string, string>} */
  const originals = new Map()
  /** @type {import('./collect-source-text.mjs').SourceInventoryItem[]} */
  const inputs = []
  for (const file of files) {
    const id = tree.get(file.path)
    if (!id || file.disposition !== 'project-source' || !file.occurrences?.some(item => proposal(item, known))) continue
    const bytes = git('cat-file', 'blob', id)
    const decoded = decodeText(bytes)
    if (!decoded) continue
    originals.set(file.path, decoded.text)
    inputs.push({ path: file.path, area: file.area, status: 'text-scanned', sha256: sha(bytes), han: findHan(decoded.text) })
  }
  if (!inputs.length) return /** @type {Set<T>} */ (new Set())
  const before = collectRepositorySource({ table, files: inputs, readFile: file => originals.get(file), includeEnglish: true })
  return matchPendingDiscoveries(before.indexed, files, known)
}
