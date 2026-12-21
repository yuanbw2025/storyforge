import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const manifest = 'scripts/i18n/native-views.json'
const manifestHash = '7f4f72cdd87a9037c4dc87f3787815362ada8e18efdb8c661a3eef23cd84ce18'
const profile = 'nativeViews'
const projection = 'bound-native-metadata-projection'
const originals = 'domain:project-source'
/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile} SourceFile */
/** @typedef {{path: string; sha256: string}} Pin */
/** @typedef {{file: string; start: number; end: number; sourceHash: string; view: string; runtime: string;
 * id: string; catalog: string; key: string; originalKey?: string; rowHash: string}} Entry */
/** @typedef {{schema: string; pins: Pin[]; entries: Entry[]}} Manifest */
/** @param {string} text */
const hash = text => createHash('sha256').update(text).digest('hex')
/** @param {string} file @returns {never} */
function fail(file) { throw new Error('I18N_NATIVE_VIEW_CHANGED ' + file) }

/** Every entry is exercised by the pinned six-language regression using its
 * actual domain reader. Verify the same bytes, arguments, original span and
 * master row here, including the error kinds with a different legacy message.
 * @param {string} root @param {readonly SourceFile[]} indexed */
export function reconcileNativeViews(root, indexed) {
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  const bytes = read(manifest)
  if (hash(bytes) !== manifestHash) fail(manifest)
  /** @type {Manifest} */
  const data = JSON.parse(bytes)
  if (data.schema !== 'storyforge.i18n.native-views.v1' || !data.entries.length) fail(manifest)
  const pins = new Map(data.pins.map(p => [p.path, p.sha256]))
  if (pins.size !== data.pins.length || !pins.has('tests/regression/R-I18N-native-views.test.ts')) fail(manifest)
  const files = new Map()
  for (const [file, sha] of pins) {
    const content = read(file)
    if (hash(content) !== sha) fail(file)
    files.set(file, content)
  }
  /** @type {import('./translation-table.mjs').TranslationTable} */
  const table = JSON.parse(read('i18n/translations.json'))
  const rows = new Map(table.rows.map(row => [row[0] + row[1], row]))
  /** @type {Map<string, Map<number, Entry>>} */
  const expected = new Map()
  for (const entry of data.entries) {
    const { file, start, end, sourceHash, runtime, view, catalog, key, originalKey } = entry
    const row = rows.get(catalog + key)
    const original = originalKey ? rows.get(originals + originalKey) : row
    if (!pins.has(file) || !pins.has(runtime) || start < 0 || end <= start + 2
      || !row || row.length !== 8 || hash(JSON.stringify(row)) !== entry.rowHash
      || row.slice(2).some(cell => typeof cell !== 'string' || !cell.trim())
      || originalKey && !['master', 'detail'].includes(view)
      || !original?.slice(2).some(cell => typeof cell === 'string' && hash(cell) === sourceHash)
      || hash(files.get(file).slice(start + 1, end - 1)) !== sourceHash) fail(file + ' ' + key)
    const group = expected.get(file) ?? new Map()
    if (group.has(start)) fail(file)
    group.set(start, entry)
    expected.set(file, group)
  }
  const seen = new Set()
  let bound = 0
  for (const file of indexed) {
    const group = expected.get(file.path)
    if (!group) continue
    if (seen.has(file.path) || file.sha256 !== pins.get(file.path)) fail(file.path)
    seen.add(file.path)
    const used = new Set()
    for (const item of file.occurrences ?? []) {
      if (item.start === undefined) continue
      const entry = group.get(item.start)
      if (!entry) continue
      const { runtime, originalKey, key, catalog } = entry
      const previous = item.canonicalProjection
      const existing = item.binding === projection && previous?.manifest === manifest
        && previous.manifestHash === manifestHash && previous.runtime === runtime && previous.profile === profile
        && previous.role === 'canonical-native-presentation'
      const refs = item.references
      if (used.has(item.start) || item.end !== entry.end || item.textHash !== entry.sourceHash
        || !existing && (previous || item.binding !== 'requires-review')
        || !refs?.some(([c, k]) => !existing && originalKey ? c === originals && k === originalKey : c === catalog && k === key)
        || existing && refs.length !== 1) fail(file.path + ' ' + item.start)
      used.add(item.start)
      if (originalKey) item.lookupKey = originalKey
      item.references = [[catalog, key]]
      item.binding = projection
      item.canonicalProjection = { manifest, manifestHash, profile, runtime, role: 'canonical-native-presentation' }
    }
    if (used.size !== group.size) fail(file.path)
    bound += used.size
  }
  return { manifest, manifestHash, canonicalBindings: bound, verifiedOrigins: data.entries.length, reviewedConsumers: data.pins }
}
