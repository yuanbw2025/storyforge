import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'

const manifest = 'scripts/i18n/project-reader-origins.json'
const manifestHash = '244719873fe224f2788b6e396eda0437f32582e85460b72211a41bec0f8edba4'
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const policy = 'scripts/local-codex/instructions.json'
const sourceCatalog = 'domain:project-source'
const profile = 'registeredReaders'
const projection = 'bound-native-metadata-projection'
/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile} SourceFile */
/** @typedef {{path: string; sha256: string}} Pin */
/** @typedef {{file: string; start?: number; end?: number; pointer?: string; key: string; reader: string}} Origin */
/** @typedef {{schema: string; sources: Pin[]; consumers: Pin[]; origins: Origin[]}} Proof */
/** @typedef {import('./translation-table.mjs').TranslationTable} Table */
/** @param {string} text */
const hash = text => createHash('sha256').update(text).digest('hex')
/** @param {string} file @returns {never} */
function fail(file) { throw new Error('I18N_REGISTERED_READER_REVIEW_REQUIRED ' + file) }

/**
 * These originals are contract labels and historical local diagnostics. They
 * cannot change language in storage. Check the exact producer and the actual
 * typed lookup, including its parameter set. Neither text similarity nor the
 * presence of a matching translation alone establishes a binding.
 * @param {string} root
 * @param {readonly SourceFile[]} indexed
 */
export function reconcileRegisteredReaders(root, indexed) {
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  const bytes = read(manifest)
  if (hash(bytes) !== manifestHash) fail(manifest)
  /** @type {Proof} */
  const proof = JSON.parse(bytes)
  if (proof.schema !== 'storyforge.i18n.registered-readers.v1') fail(manifest)
  const sources = new Map(proof.sources.map(pin => [pin.path, pin.sha256]))
  for (const pin of [...proof.sources, ...proof.consumers]) if (hash(read(pin.path)) !== pin.sha256) fail(pin.path)
  const readers = new Set(proof.consumers.map(pin => pin.path))
  /** @type {Table} */
  const table = JSON.parse(read('i18n/translations.json'))
  const rows = new Map(table.rows.filter(r => r[0] === sourceCatalog).map(r => [r[1], r]))
  const instructions = JSON.parse(read(policy))
  /** @type {Map<string, ReturnType<typeof collectProjectCopyBindings>>} */
  const typed = new Map()
  /** @type {Map<string, Map<number | string, {entry: Origin; digest: string; proposal: string}>>} */
  const origins = new Map()
  for (const entry of proof.origins) {
    const { file, key, reader, start, end, pointer } = entry
    const row = rows.get(key)
    if (!row || row.length !== 8 || !sources.has(file) || !readers.has(reader)
      || row.slice(2).some(value => typeof value !== 'string' || !value.trim())) fail(file)
    // Some provider-owned instruction contracts use English as the original.
    // Bind only the column whose exact digest identifies the source key.
    const english = String(row[3])
    const source = file !== policy && key === '/source_' + hash(english).slice(0, 24) ? english : String(row[2])
    const digest = hash(source)
    const params = JSON.stringify(messageParameters(source))
    if (row.slice(2).some(value => JSON.stringify(messageParameters(String(value))) !== params)) fail(key)
    let proposal = key
    if (file === policy) {
      if (reader !== 'scripts/local-codex/runtime.mjs' || !pointer || !/^\/zh-CN\/(base|json)$/.test(pointer)
        || start !== undefined || end !== undefined || key !== '/source_' + hash(String(row[3])).slice(0, 24)) fail(file)
      const field = pointer.slice('/zh-CN/'.length)
      if (!locales.every((locale, i) => instructions[locale]?.[field] === row[i + 2])) fail(pointer)
      proposal = '/source_' + hash(source + '\0' + row[3]).slice(0, 24)
    } else {
      if (pointer !== undefined || start === undefined || end === undefined || end <= start
        || key !== '/source_' + digest.slice(0, 24)) fail(file)
      let bindings = typed.get(reader)
      if (!bindings) {
        bindings = collectProjectCopyBindings(ts.createSourceFile(reader, read(reader), ts.ScriptTarget.Latest, true))
        typed.set(reader, bindings)
      }
      if (!bindings.some(b => b.key === key && JSON.stringify([...b.parameterNames].sort()) === params)) fail(reader + ' ' + key)
    }
    const address = pointer ?? start
    const records = origins.get(file) ?? new Map()
    if (address === undefined || records.has(address)) fail(file)
    records.set(address, { entry, digest, proposal })
    origins.set(file, records)
  }
  let bound = 0
  const observed = new Set()
  for (const file of indexed) {
    const records = origins.get(file.path)
    if (!records) continue
    if (file.sha256 !== sources.get(file.path) || observed.has(file.path)) fail(file.path)
    observed.add(file.path)
    const used = new Set()
    for (const item of file.occurrences ?? []) {
      const address = /** @type {{pointer?: string}} */ (item).pointer ?? item.start
      if (address === undefined) continue
      const target = records.get(address)
      if (!target) continue
      const { entry, digest, proposal } = target
      const existing = item.canonicalProjection
      const current = item.binding === projection && existing?.profile === profile
        && existing.manifest === manifest && existing.manifestHash === manifestHash
        && existing.runtime === entry.reader && existing.role === 'canonical-native-presentation'
      const pending = !existing && item.binding === (entry.pointer ? 'requires-owner-review' : 'requires-review')
      const refs = item.references
      if (used.has(address) || item.textHash !== digest || item.end !== entry.end || item.start !== entry.start
        || (!current && !pending) || refs?.length !== 1 || refs[0][0] !== sourceCatalog
        || refs[0][1] !== (current ? entry.key : proposal)) fail(file.path + ' ' + address)
      used.add(address)
      item.binding = projection
      item.references = [[sourceCatalog, entry.key]]
      item.canonicalProjection = { manifest, manifestHash, runtime: entry.reader, profile, role: 'canonical-native-presentation' }
    }
    if (used.size !== records.size) fail(file.path)
    bound += used.size
  }
  return { manifest, manifestHash, verifiedOrigins: proof.origins.length, canonicalBindings: bound, reviewedConsumers: proof.consumers }
}
