import { projectCopyBucket } from '../../src/i18n/project-copy-core.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

/** @typedef {{path: string; sha256: string}} ConsumerProof */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @param {string | Buffer} value */
const hash = value => createHash('sha256').update(value).digest('hex')
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
export const FACT_PREDICATE_SOURCE = 'src/lib/registry/fact-predicate-registry.ts'
export const FACT_PREDICATE_RUNTIME = 'src/i18n/fact-predicate-copy.ts'
export const FACT_PREDICATE_MANIFEST = 'docs/roadmap/internationalization-fact-predicate-copy-manifest.json'
// Reviewed actual presentation/prompt/export callers. --write cannot approve a change.
export const FACT_PREDICATE_CONSUMERS = [
  {
    "path": "src/i18n/fact-predicate-copy.ts",
    "sha256": "234b200122a31813cc5a0781b416fcc64a3dd217fa9e0820796224724172316a"
  },
  {
    "path": "src/lib/ai/adapters/fact-extract-adapter.ts",
    "sha256": "55bbe722c1c6e74dd1969b1a015730ce25ca063fcc1f50fd6d3f89c14eb7959a"
  },
  {
    "path": "src/lib/fact-ledger/human-readable-io.ts",
    "sha256": "fd8dbc8aa7ef7614a88d253d18995111b1b9e27939acef5005992fc01dd9bbe6"
  },
  {
    "path": "src/components/facts/FactLibraryPanel.tsx",
    "sha256": "3b19cafaf20fea952f8b37c895c207a7cf731edc9ed347ea20c7f9d3c9c4ba9e"
  },
  {
    "path": "src/components/facts/WorldConstitutionPanel.tsx",
    "sha256": "8a782597e3bb9555cde9a2fae5dff31bcea40839e76d6452a7e6f046cc125873"
  }
]
/** @param {string} code @returns {never} */
const fail = code => { throw Error('I18N_FACT_PREDICATE_' + code) }
/** @param {string} file @param {string} text */
const tree = (file, text) => ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
/** @param {ts.ObjectLiteralExpression} node @param {string} name */
const literalProperty = (node, name) => node.properties.filter(ts.isPropertyAssignment)
  .find(p => p.name.getText().replace(/^['"]|['"]$/g, '') === name)?.initializer

/** @param {string} source @param {string} runtime @param {TranslationTable} table */
export function factPredicateCaptionOrigins(source, runtime, table) {
  const sourceTree = tree(FACT_PREDICATE_SOURCE, source), runtimeTree = tree(FACT_PREDICATE_RUNTIME, runtime)
  let definitions, captions
  for (const statement of sourceTree.statements) if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) {
    if (declaration.name.getText(sourceTree) === 'FACT_PREDICATE_REGISTRY' && declaration.initializer && ts.isCallExpression(declaration.initializer)
      && declaration.initializer.expression.getText(sourceTree) === 'Object.freeze' && declaration.initializer.arguments.length === 1
      && ts.isArrayLiteralExpression(declaration.initializer.arguments[0])) definitions = declaration.initializer.arguments[0]
  }
  for (const statement of runtimeTree.statements) if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) {
    if (declaration.name.getText(runtimeTree) === 'captions' && declaration.initializer && ts.isObjectLiteralExpression(declaration.initializer)) captions = declaration.initializer
  }
  if (!definitions || !captions) fail('DECLARATIONS')
  /** @type {Map<string, ProjectResourceRow>} */
  const rows = new Map()
  for (const row of projectResourceRows(table)) if (row.reference) rows.set(row.reference.join('\0'), row)
  /** @type {Map<string, string>} */
  const readers = new Map()
  for (const property of captions.properties) {
    if (!ts.isPropertyAssignment(property) || !ts.isStringLiteralLike(property.name) || !ts.isArrowFunction(property.initializer)) fail('READER')
    const reader = property.initializer, call = reader.body
    if (reader.parameters.length !== 1 || !ts.isIdentifier(reader.parameters[0].name) || reader.parameters[0].name.text !== 'locale'
      || !ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression) || call.expression.name.text !== 'text'
      || call.expression.expression.getText(runtimeTree) !== 'getProjectCopy(locale)' || call.arguments.length !== 1
      || !ts.isStringLiteralLike(call.arguments[0]) || readers.has(property.name.text)) fail('READER')
    readers.set(property.name.text, call.arguments[0].text)
  }
  const entries = [], ids = new Set()
  for (const definition of definitions.elements) {
    if (!ts.isObjectLiteralExpression(definition)) fail('DEFINITION')
    const key = literalProperty(definition, 'key'), label = literalProperty(definition, 'label')
    if (!key || !label || !ts.isStringLiteralLike(key) || !ts.isStringLiteralLike(label) || ids.has(key.text)) fail('DEFINITION')
    ids.add(key.text)
    const reference = ['domain:canon-context', '/predicate_' + key.text], row = rows.get(reference.join('\0'))
    if (!row || row.source !== label.text || readers.get(key.text) !== row.key) fail('RESOURCE_IDENTITY')
    for (const [i, locale] of locales.entries()) {
      const value = row.row[i + 2]
      if (typeof value !== 'string' || formatMessage(locale, row.key, value) !== value) fail('RESOURCE_PARAMETERS')
    }
    entries.push({ coordinate: { predicate: key.text }, origin: { start: label.getStart(sourceTree), end: label.end,
      line: sourceTree.getLineAndCharacterOfPosition(label.getStart(sourceTree)).line + 1, textHash: hash(label.text) }, reference, key: row.key })
  }
  if (!entries.length || readers.size !== entries.length) fail('READER_SCOPE')
  return entries
}

/** @param {ReadonlyMap<string, string>} files @param {readonly ConsumerProof[]} consumers */
export function assertFactPredicateConsumers(files, consumers) {
  const approved = new Map(consumers.map(c => [c.path, c.sha256]))
  for (const [file, source] of files) {
    const parsed = tree(file, source)
    /** @param {ts.Node} node */
    function inspect(node) {
      let specifier
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteralLike(node.moduleSpecifier)) specifier = node.moduleSpecifier.text
      else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length && ts.isStringLiteralLike(node.arguments[0])) specifier = node.arguments[0].text
      if (specifier) {
        const base = specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : specifier.startsWith('@/') ? 'src/' + specifier.slice(2) : ''
        if (base.replace(/\.[cm]?[jt]sx?$/, '') === FACT_PREDICATE_RUNTIME.slice(0, -3) && !approved.has(file)) fail('NEW_CONSUMER:' + file)
      }
      ts.forEachChild(node, inspect)
    }
    inspect(parsed)
  }
  for (const consumer of consumers) {
    const source = files.get(consumer.path)
    if (source === undefined || hash(source) !== consumer.sha256) fail('CONSUMER_CHANGED:' + consumer.path)
  }
}

/** @param {string} root */
export function factPredicateCopyProof(root) {
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  const source = read(FACT_PREDICATE_SOURCE), runtime = read(FACT_PREDICATE_RUNTIME)
  /** @type {Map<string, string>} */
  const files = new Map()
  /** @param {string} folder */
  function scan(folder) { for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
    const file = path.posix.join(folder, entry.name)
    if (entry.isSymbolicLink()) fail('SOURCE_LINK')
    if (entry.isDirectory()) scan(file)
    else if (/\.[cm]?[jt]sx?$/.test(file)) { const text = read(file); if (text.includes('fact-predicate-copy')) files.set(file, text) }
  } }
  scan('src')
  // The helper is pinned as well as its callers, including its source-label guard.
  files.set(FACT_PREDICATE_RUNTIME, runtime)
  assertFactPredicateConsumers(files, FACT_PREDICATE_CONSUMERS)
  const table = JSON.parse(read('i18n/translations.json')), entries = factPredicateCaptionOrigins(source, runtime, table), rows = new Map(projectResourceRows(table).map(r => [r.key, r]))
  for (const entry of entries) for (let i = 0; i < locales.length; i++) {
    const file = 'src/i18n/project-copy/' + locales[i] + '/' + projectCopyBucket(entry.key) + '.json'
    const row = rows.get(entry.key)
    if (!row || JSON.parse(read(file))[entry.key] !== row.row[i + 2]) fail('DERIVED_RESOURCE')
  }
  return { schema: 'storyforge.i18n.fact-predicate-native-copy.v1', locales, source: { path: FACT_PREDICATE_SOURCE, sha256: hash(source) },
    runtime: { path: FACT_PREDICATE_RUNTIME, sha256: hash(runtime) }, entries, consumers: FACT_PREDICATE_CONSUMERS,
    generatorHash: hash(fs.readFileSync(new URL(import.meta.url))), boundary: 'Only the sixteen registry-owned display labels. Canonical keys, enums, matching aliases, user values and unrelated source positions are unchanged and not accepted by this proof.' }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2]
  if (process.argv.length !== 3 || !['--write', '--check'].includes(mode)) fail('MODE')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), proof = factPredicateCopyProof(root), target = path.join(root, FACT_PREDICATE_MANIFEST), text = JSON.stringify(proof, null, 2) + '\n'
  if (mode === '--write') fs.writeFileSync(target, text)
  else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) fail('PROOF_STALE')
  console.log(JSON.stringify({ labels: proof.entries.length, cells: proof.entries.length * locales.length, wholeProjectAccepted: false }))
}
