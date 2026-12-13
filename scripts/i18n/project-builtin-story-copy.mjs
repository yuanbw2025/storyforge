import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { builtinGamePresentationPlan } from './builtin-game-presentation.mjs'
import { collectBuiltinGameScript } from './builtin-game-source-corpus.mjs'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** @param {string | Uint8Array} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {string} message @returns {never} */
const fail = message => { throw Error('I18N_BUILTIN_STORY_COPY_INVALID:' + message) }
export const BUILTIN_STORY_KEYS = 'src/i18n/builtin-story-copy-keys.json'
export const BUILTIN_STORY_MANIFEST = 'docs/roadmap/internationalization-builtin-story-manifest.json'
const consumers = ['src/i18n/builtin-story-copy.ts', 'src/i18n/builtin-story-copy-react.ts', 'src/pages/AphelionPage.tsx', 'src/pages/TidemarkPage.tsx',
  'src/lib/aphelion/compiler.ts', 'src/lib/tidemark/compiler.ts', 'src/lib/aphelion/use-player.ts',
  'src/i18n/builtin-game-copy.ts', 'src/i18n/builtin-game-copy-react.ts']
/** @typedef {{start:number,end:number,textHash:string,params:unknown[],references:string[][],builtinBeat?:{beatKey:string},binding:string,canonicalProjection?:{manifest:string,manifestHash:string,beatKey:string}}} Occurrence */
/** @typedef {{path:string,sha256:string,occurrences:Occurrence[]}} IndexedFile */
/** @typedef {{start:number,end:number,textHash:string,key:string,beatKey:string,localeValueHashes:Record<string,string>}} Binding */
/** @typedef {{path:string,sha256:string,bindings:Binding[]}} BoundSource */
/** @typedef {{path:string,sha256:string,bindings:{start:number,end:number,textHash:string,key:string}[]}} PresentationSource */
/** @typedef {{schema:string,locales:string[],sources:BoundSource[],presentationSources?:PresentationSource[]}} Manifest */

/** Only the two shipped script families, at exact inventoried origins.
 * @param {Map<string,string>} sources @param {{rows:unknown[][]}} table @param {IndexedFile[]} indexed
 */
export function builtinStoryCopyPlan(sources, table, indexed) {
  const rows = new Map(projectResourceRows(table).map(r => [r.key, r]))
  const files = new Map(indexed.map(f => [f.path, f]))
  /** @type {Record<string,Record<string,{key:string,sourceHash:string,nodeKey:string,speakerKey:string|null,order:number}>>} */
  const stories = { aphelion: {}, tidemark: {} }
  /** @type {BoundSource[]} */
  const bindings = []
  for (const [file, source] of sources) {
    const game = /^src\/lib\/(aphelion|tidemark)\/story\/[^/]+\.txt$/.exec(file)?.[1]
    const origin = files.get(file)
    if (!game || origin?.sha256 !== sha(source)) fail('source')
    const positions = new Map(origin.occurrences.map(o => [o.start + ':' + o.end, o]))
    const records = collectBuiltinGameScript(file, source).records, entries = []
    if (records.length !== origin.occurrences.length) fail('coverage')
    for (const record of records) {
      const occurrence = positions.get(record.start + ':' + record.end)
      const reference = occurrence?.references?.[0]
      const row = reference && rows.get(reference[1])
      if (!row || reference[0] !== 'domain:project-source' || occurrence.params.length
        || messageParameters(row.source).length || formatMessage('zh-CN', row.key, row.source, {}) !== record.text) fail('table-origin')
      /** @type {Record<string,string>} */
      const localeValueHashes = {}
      for (const [i, locale] of locales.entries()) {
        const value = row.row[i + 2]
        if (typeof value !== 'string' || !value.trim() || messageParameters(value).length) fail('translation')
        localeValueHashes[locale] = messageCatalogSourceHash(formatMessage(locale, row.key, value, {}))
      }
      const { beatKey, nodeKey, speakerKey } = record.builtinBeat
      const order = Number(beatKey.slice(beatKey.lastIndexOf('.b') + 2))
      if (Object.hasOwn(stories[game], beatKey)) fail('duplicate-beat')
      stories[game][beatKey] = { key: row.key, sourceHash: messageCatalogSourceHash(record.text), nodeKey, speakerKey, order }
      entries.push({ start: record.start, end: record.end, textHash: occurrence.textHash, key: row.key, beatKey, localeValueHashes })
    }
    bindings.push({ path: file, sha256: sha(source), bindings: entries })
  }
  return { keys: { version: 1, stories }, sources: bindings }
}

/** Whole-file/consumer checks precede exact-position reconciliation.
 * @param {IndexedFile[]} indexed @param {Manifest} manifest @param {string} manifestHash
 */
export function bindCheckedBuiltinStorySources(indexed, manifest, manifestHash) {
  if (manifest.schema !== 'storyforge.i18n.builtin-story-copy.v1' || JSON.stringify(manifest.locales) !== JSON.stringify(locales)
    || !Array.isArray(manifest.sources) || !/^[a-f0-9]{64}$/.test(manifestHash)) fail('proof')
  let bound = 0
  for (const file of indexed) {
    const source = manifest.sources.find(s => s.path === file.path)
    if (!source) continue
    if (source.sha256 !== file.sha256) fail('index-source')
    const positions = new Map(source.bindings.map(b => [b.start + ':' + b.end, b]))
    if (positions.size !== source.bindings.length || file.occurrences.length !== positions.size) fail('index-coverage')
    for (const occurrence of file.occurrences) {
      const entry = positions.get(occurrence.start + ':' + occurrence.end)
      if (!entry || occurrence.textHash !== entry.textHash || !/^\/source_[a-f0-9]{24}$/.test(entry.key)
        || JSON.stringify(occurrence.references) !== JSON.stringify([['domain:project-source', entry.key]])
        || occurrence.builtinBeat?.beatKey !== entry.beatKey
        || JSON.stringify(Object.keys(entry.localeValueHashes).sort()) !== JSON.stringify([...locales].sort())
        || !Object.values(entry.localeValueHashes).every(h => /^[a-f0-9]{64}$/.test(h))) fail('index-origin')
      occurrence.binding = 'bound-native-metadata-projection'
      occurrence.canonicalProjection = { manifest: BUILTIN_STORY_MANIFEST, manifestHash, beatKey: entry.beatKey }
      bound++
    }
  }
  let presentationOrigins = 0
  for (const file of indexed) {
    const source = manifest.presentationSources?.find(s => s.path === file.path)
    if (!source) continue
    if (source.sha256 !== file.sha256) fail('presentation-source')
    for (const entry of source.bindings) {
      const occurrence = file.occurrences.find(o => o.start === entry.start && o.end === entry.end)
      if (!occurrence || occurrence.textHash !== entry.textHash) fail('presentation-origin')
      Reflect.set(occurrence, 'nativePresentation', { manifest: BUILTIN_STORY_MANIFEST, manifestHash, key: entry.key,
        scope: 'builtin-game-page-presentation', otherConsumersPending: true })
      presentationOrigins++
    }
  }
  return { manifest: BUILTIN_STORY_MANIFEST, manifestHash, boundOccurrences: bound, presentationOrigins,
    presentationSourceBindingClosure: false, wholeProjectAccepted: false }
}

/** @param {string} projectRoot @param {IndexedFile[]} indexed */
export function reconcileBuiltinStorySources(projectRoot, indexed) {
  execFileSync(process.execPath, [path.join(projectRoot, 'scripts/i18n/project-builtin-story-copy.mjs'), '--check'], { cwd: projectRoot, stdio: 'pipe' })
  const bytes = fs.readFileSync(path.join(projectRoot, BUILTIN_STORY_MANIFEST))
  return bindCheckedBuiltinStorySources(indexed, JSON.parse(bytes.toString('utf8')), sha(bytes))
}

async function main() {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode)) fail('mode')
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  const sources = new Map()
  for (const game of ['aphelion', 'tidemark']) {
    const directory = `src/lib/${game}/story`
    for (const name of fs.readdirSync(path.join(root, directory)).filter(n => n.endsWith('.txt')).sort()) sources.set(directory + '/' + name, read(directory + '/' + name))
  }
  const indexed = JSON.parse(read('docs/roadmap/internationalization-source-index/application.json')).files
  const table = JSON.parse(read('i18n/translations.json'))
  const result = builtinStoryCopyPlan(sources, table, indexed)
  const presentation = await builtinGamePresentationPlan(root, table, indexed)
  const review = JSON.parse(read('scripts/i18n/builtin-story-consumers.json'))
  for (const file of consumers) if (review[file] !== sha(read(file))) fail('consumer-review-required:' + file)
  for (const game of ['aphelion', 'tidemark']) {
    const file = `src/lib/${game}/compiler.ts`, tree = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true)
    const actual = tree.statements.flatMap(statement => ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)
      && /^\.\/story\/[^/]+\.txt\?raw$/.test(statement.moduleSpecifier.text)
      ? [path.posix.normalize(path.posix.join(path.posix.dirname(file), statement.moduleSpecifier.text.slice(0, -4)))] : []).sort()
    const expected = [...sources.keys()].filter(f => f.startsWith(`src/lib/${game}/story/`)).sort()
    if (JSON.stringify(actual) !== JSON.stringify(expected)) fail('script-consumer-coverage:' + game)
  }
  const manifest = { schema: 'storyforge.i18n.builtin-story-copy.v1', locales, sources: result.sources,
    presentationSources: presentation.sources, presentationSourceBindingClosure: false,
    generatorHash: sha(read('scripts/i18n/project-builtin-story-copy.mjs')),
    evidence: [...consumers, 'scripts/i18n/builtin-game-presentation.mjs', 'scripts/i18n/builtin-story-consumers.json', 'i18n/translations.json'].map(file => ({ path: file, sha256: sha(read(file)) })),
    wholeProjectAccepted: false }
  /** @type {Array<[string,unknown]>} */
  const outputs = [[BUILTIN_STORY_KEYS, result.keys], ['src/i18n/builtin-game-copy-keys.json', { version: 1, metadata: presentation.metadata, choices: presentation.choices }], [BUILTIN_STORY_MANIFEST, manifest]]
  for (const [file, value] of outputs) {
    const text = JSON.stringify(value, null, 2) + '\n'
    if (mode === '--write') fs.writeFileSync(path.join(root, file), text)
    else if (read(file) !== text) fail('stale:' + file)
  }
  process.stdout.write(JSON.stringify({ sources: sources.size, beats: result.sources.reduce((n, s) => n + s.bindings.length, 0), locales: 6, wholeProjectAccepted: false }) + '\n')
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
