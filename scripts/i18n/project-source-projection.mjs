import { generateStandaloneHosts } from './project-standalone-hosts.mjs'
import { projectCopyBucket, projectCopyBuckets } from '../../src/i18n/project-copy-core.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import { LOCALES } from './translation-table.mjs'
import { projectResourceRows } from './registered-project-copy.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { referencePluginSourceBindings } from './plugin-source-keys.mjs'
import { referencePluginCopyKeys } from './project-reference-plugins.mjs'

export const PROJECT_COPY_BUCKETS = projectCopyBuckets
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./source-coverage.mjs').CoverageFile} CoverageFile */
/** @typedef {Record<string, Record<string, string>>} CopyBuckets */

/** A generated projection of selected source keys, never a second editable
 * translation table. The caller selects actual bound consumers; this function
 * does not assert that the rest of the project has been integrated.
 * @param {TranslationTable} table @param {readonly string[]} selectedKeys */
export function projectSourceResources(table, selectedKeys) {
  if (table.version !== 1 || JSON.stringify(table.columns) !== JSON.stringify(['catalog', 'key', ...LOCALES])
    || !Array.isArray(table.rows) || !Array.isArray(selectedKeys) || !selectedKeys.length
    || new Set(selectedKeys).size !== selectedKeys.length) throw Error('I18N_PROJECT_PROJECTION_INVALID')
  const selected = new Set(selectedKeys)
  const rows = new Map(projectResourceRows(table).filter(row => selected.has(row.key)).map(row => [row.key, row]))
  /** @type {Record<string, CopyBuckets>} */
  const resources = Object.fromEntries(LOCALES.map(locale => [locale,
    Object.fromEntries(PROJECT_COPY_BUCKETS.map(bucket => [bucket, {}]))]))
  /** @type {CopyBuckets} */
  const sources = Object.fromEntries(PROJECT_COPY_BUCKETS.map(bucket => [bucket, {}]))
  for (const key of [...selected].sort()) {
    const entry = rows.get(key)
    if (!/^\/source_[a-f0-9]{24}$/.test(key) || !entry) throw Error('I18N_PROJECT_SOURCE_MISSING')
    const { row, source, sourceHash } = entry, parameters = messageParameters(source), bucket = projectCopyBucket(key)
    sources[bucket][key] = sourceHash
    for (const [index, locale] of LOCALES.entries()) {
      const value = row[index + 2]
      if (typeof value !== 'string' || !value.trim()) throw Error('I18N_PROJECT_TRANSLATION_MISSING')
      // Only packaged product strings are checked here, before any user data is interpolated.
      if (locale !== 'zh-CN' && /\p{Script=Han}/u.test(value)) throw Error('I18N_PROJECT_UNTRANSLATED_TEXT ' + locale + ':' + key)
      if (/\/source_[0-9a-f]{24}/u.test(value)) throw Error('I18N_PROJECT_EXPOSED_KEY ' + locale + ':' + key)
      if (JSON.stringify(messageParameters(value)) !== JSON.stringify(parameters)) throw Error('I18N_PROJECT_PARAMETERS_CHANGED')
      Object.defineProperty(resources[locale][bucket], key, { value, enumerable: true })
    }
  }
  const buckets = Object.fromEntries(PROJECT_COPY_BUCKETS.map(bucket => {
    const keys = Object.keys(sources[bucket])
    return [bucket, { count: keys.length, keyHash: messageCatalogSourceHash(keys), sourceHash: messageCatalogSourceHash(sources[bucket]),
      resourceHashes: Object.fromEntries(LOCALES.map(locale => [locale, messageCatalogSourceHash(resources[locale][bucket])])) }]
  }))
  return { manifest: { schema: 'storyforge.i18n.project-copy.v2', locales: [...LOCALES], buckets }, resources }
}

/** The Web host excludes documents, native programs and archived packages.
 * Those hosts project their own keys from the same master table.
 * @param {string} root @param {ReadonlySet<string>} [files] */
export function appProjectSourceKeys(root, files) {
  const directory = path.join(root, 'docs/roadmap/internationalization-source-index')
  /** @type {Set<string>} */
  const keys = new Set()
  // Installed reference modules are loaded dynamically, outside the App import
  // graph. They use the same host reader and master table; the player does not.
  if (!files) for (const source of referencePluginSourceBindings(root)) {
    for (const binding of source.bindings) keys.add(binding.key)
  }
  if (!files) for (const key of referencePluginCopyKeys(root)) keys.add(key)
  for (const name of fs.readdirSync(directory).filter(name => name.endsWith('.json') && name !== 'index.json')) {
    /** @type {{files: CoverageFile[]}} */
    const area = JSON.parse(fs.readFileSync(path.join(directory, name), 'utf8'))
    for (const file of area.files) if (file.path.startsWith('src/') && !file.path.includes('!/') && (!files || files.has(file.path))) {
      for (const occurrence of file.occurrences ?? []) if (occurrence.lookupKey) keys.add(occurrence.lookupKey)
      for (const occurrence of file.occurrences ?? []) for (const [catalog, key] of occurrence.references ?? []) {
        if (catalog === 'domain:project-source') keys.add(key)
      }
    }
  }
  // New consumers must not wait for a discovery-index refresh before their
  // resources can load. Include literal addresses in modules importing the
  // actual readers, including finite key maps. This projects availability;
  // the independent source audit still proves each consumer binding.
  /** @param {string} folder @returns {string[]} */
  function walk(folder) {
    if (!fs.existsSync(folder)) return []
    return fs.readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
      const file = path.join(folder, entry.name)
      if (entry.isSymbolicLink()) throw Error('I18N_PROJECT_DEPENDENCY_OUTSIDE_ROOT')
      return entry.isDirectory() ? walk(file) : /\.[cm]?[jt]sx?$/.test(file) ? [path.relative(root, file).split(path.sep).join('/')] : []
    })
  }
  const currentFiles = files ?? [...walk(path.join(root, 'src')), ...walk(path.join(root, 'ui-preview/src'))]
  for (const file of currentFiles) {
    if (!(file.startsWith('src/') || !files && file.startsWith('ui-preview/src/')) || !/\.[cm]?[jt]sx?$/.test(file)) continue
    const absolute = path.resolve(root, file)
    if (!fs.realpathSync(absolute).startsWith(fs.realpathSync(root) + path.sep)) throw Error('I18N_PROJECT_DEPENDENCY_OUTSIDE_ROOT')
    const source = fs.readFileSync(absolute, 'utf8')
    if (!source.includes('/source_')) continue
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
    const importsReader = tree.statements.some(statement => {
      if (!ts.isImportDeclaration(statement) || statement.importClause?.isTypeOnly || !statement.importClause || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const bindings = statement.importClause.namedBindings
      if (!statement.importClause.name && bindings && ts.isNamedImports(bindings) && bindings.elements.every(item => item.isTypeOnly)) return false
      const specifier = statement.moduleSpecifier.text
      const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2) : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
      return /^src\/i18n\/project-copy(?:-react|-browser|-value)?(?:\.tsx?)?$/.test(resolved)
    })
    if (!importsReader) continue
    /** @param {ts.Node} node */
    const visit = node => {
      if (ts.isStringLiteralLike(node) && /^\/source_[a-f0-9]{24}$/.test(node.text)) keys.add(node.text)
      ts.forEachChild(node, visit)
    }
    visit(tree)
  }
  return [...keys].sort()
}

/** Parse local imports only. No module, model, store or author data is executed.
 * The player resolves its own host before collecting the resource dependency set.
 * @param {string} root */
export function playerProjectSourceFiles(root) {
  const realRoot = fs.realpathSync(root), queue = ['src/adventure-web-entry.ts']
  /** @type {Set<string>} */
  const visited = new Set()
  for (let relative = queue.pop(); relative !== undefined; relative = queue.pop()) {
    if (visited.has(relative)) continue
    const file = path.join(root, relative)
    if (!fs.realpathSync(file).startsWith(realRoot + path.sep)) throw Error('I18N_PROJECT_DEPENDENCY_OUTSIDE_ROOT')
    visited.add(relative)
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue
    const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    /** @type {string[]} */
    const imports = []
    /** @param {ts.Node} node */
    const visit = node => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const clause = node.importClause, bindings = clause?.namedBindings
        if (!clause?.isTypeOnly && !(bindings && ts.isNamedImports(bindings) && bindings.elements.length
          && !clause.name && bindings.elements.every(element => element.isTypeOnly))) imports.push(node.moduleSpecifier.text)
      } else if (ts.isExportDeclaration(node) && !node.isTypeOnly && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        const clause = node.exportClause
        if (!(clause && ts.isNamedExports(clause) && clause.elements.length && clause.elements.every(element => element.isTypeOnly))) imports.push(node.moduleSpecifier.text)
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length && ts.isStringLiteral(node.arguments[0])) imports.push(node.arguments[0].text)
      ts.forEachChild(node, visit)
    }
    visit(tree)
    for (const specifier of imports) {
      let target
      if (specifier === '#project-copy-host') target = path.join(root, 'src/i18n/project-copy-player-host.ts')
      else if (specifier.startsWith('.')) target = path.resolve(path.dirname(file), specifier.split('?')[0])
      else if (specifier.startsWith('@/')) target = path.join(root, 'src', specifier.slice(2))
      else continue
      const candidates = [target, ...['.ts', '.tsx', '.mjs', '.js', '.json', '/index.ts', '/index.tsx'].map(extension => target + extension)]
      const resolved = candidates.find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
      if (!resolved) continue
      const name = path.relative(root, resolved).split(path.sep).join('/')
      if (name.startsWith('../') || path.isAbsolute(name)) throw Error('I18N_PROJECT_DEPENDENCY_OUTSIDE_ROOT')
      queue.push(name)
    }
  }
  return visited
}

/** @param {string} root */
export function generateAppProjectSourceResources(root, write = false) {
  return generateProjectHostResources(root, 'app', write)
}

/** @param {string} root */
export function generatePlayerProjectSourceResources(root, write = false) {
  return generateProjectHostResources(root, 'player', write)
}

/** @param {string} root @param {'app' | 'player'} host @param {boolean} write */
function generateProjectHostResources(root, host, write) {
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const keys = appProjectSourceKeys(root, host === 'player' ? playerProjectSourceFiles(root) : undefined)
  const { manifest, resources } = projectSourceResources(table, keys)
  const outputs = new Map([['catalog.json', JSON.stringify(manifest, null, 2) + '\n']])
  for (const locale of LOCALES) for (const bucket of PROJECT_COPY_BUCKETS) {
    outputs.set(locale + '/' + bucket + '.json', JSON.stringify(resources[locale][bucket]) + '\n')
  }
  const target = path.join(root, 'src/i18n', host === 'player' ? 'project-copy-player' : 'project-copy'), changed = []
  for (const [relative, content] of outputs) {
    const file = path.join(target, relative)
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) continue
    changed.push(relative)
    if (write) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content) }
  }
  return { host, sourceKeys: keys.length, locales: LOCALES.length, bucketsPerLocale: PROJECT_COPY_BUCKETS.length,
    changedFiles: changed, largestResourceBytes: Math.max(...[...outputs].filter(([name]) => name !== 'catalog.json').map(([, value]) => Buffer.byteLength(value))),
    bindingComplete: false }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode)) throw Error('I18N_PROJECT_PROJECTION_MODE_INVALID')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const report = [generateAppProjectSourceResources(root, mode === '--write'), generatePlayerProjectSourceResources(root, mode === '--write'), generateStandaloneHosts(root, mode === '--write')]
  console.log(JSON.stringify(report))
  if (mode === '--check' && report.some(host => host.changedFiles.length)) process.exitCode = 1
}
