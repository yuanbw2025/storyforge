import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'

const catalog = 'scripts/storyforge-mcp/catalog.mjs'
const reader = 'src/components/settings/mcp-approval/titles.ts'
const view = 'src/components/settings/mcp-approval/use-approval.ts'
const reviewedConsumers = [
  { path: reader, sha256: 'c0a4f4fea555185e0087689b1ef2e0769b9dc441ddf8305912d8a599cdffdd01' },
  { path: view, sha256: 'b9b021e0ae0d78a88fbfd2d82a46df8dae7208eaa6612146049d08ffdfefdd73' },
]
/** @param {string} value */
const hash = value => createHash('sha256').update(value).digest('hex')
/** @returns {never} */
const fail = () => { throw Error('I18N_APPROVAL_TITLE_REVIEW_REQUIRED') }
/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile} SourceFile */
/** @typedef {import('./translation-table.mjs').TranslationTable} Table */

/**
 * The typed approval map must cover RequestedCommand, including the Workshop
 * alias. Check actual, unshadowed readers, not just keys found in the file.
 * @param {string} code
 */
function approvalKeys(code) {
  const tree = ts.createSourceFile(reader, code, ts.ScriptTarget.Latest, true)
  const calls = new Map(collectProjectCopyBindings(tree).map(entry => [entry.start, entry]))
  /** @type {Map<string, string>} */
  const keys = new Map()
  for (const statement of tree.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const item of statement.declarationList.declarations) {
      if (item.name.getText() !== 'APPROVAL_TITLES') continue
      if (!item.initializer || !ts.isObjectLiteralExpression(item.initializer)) fail()
      for (const field of item.initializer.properties) {
        if (!ts.isPropertyAssignment(field) || !ts.isIdentifier(field.name) || !ts.isArrowFunction(field.initializer)) fail()
        const body = field.initializer.body
        const call = calls.get(body.getStart())
        if (!call || call.end !== body.end || call.parameterNames.length || call.kind !== 'project-copy-text' || keys.has(field.name.text)) fail()
        keys.set(field.name.text, call.key)
      }
    }
  }
  if (!keys.size || keys.size !== calls.size) fail()
  return keys
}

/**
 * Only registry.<name> = tool(scopes, title, ...) can supply that approval's
 * English title. The API description, schema, other arguments and read-only
 * tools are separate sources, even when they contain the very same text.
 * @param {string} code
 * @param {Map<string, string>} keys
 * @param {Table['rows']} rows
 */
function approvalOrigins(code, keys, rows) {
  const tree = ts.createSourceFile(catalog, code, ts.ScriptTarget.Latest, true)
  const translations = new Map(rows.filter(row => row[0] === 'domain:project-source').map(row => [row[1], row]))
  /** @type {Map<number, {end: number, textHash: string, key: string}>} */
  const origins = new Map()
  const seen = new Set()
  for (const statement of tree.statements) {
    if (!ts.isVariableStatement(statement)) continue
    for (const item of statement.declarationList.declarations) {
      if (item.name.getText() !== 'registry') continue
      const init = item.initializer
      if (!init || !ts.isCallExpression(init) || init.expression.getText() !== 'Object.freeze'
        || init.arguments.length !== 1 || !ts.isObjectLiteralExpression(init.arguments[0])) fail()
      for (const field of init.arguments[0].properties) {
        if (!ts.isPropertyAssignment(field) || !ts.isIdentifier(field.name) || seen.has(field.name.text)) fail()
        seen.add(field.name.text)
        const key = keys.get(field.name.text)
        if (!key) continue
        const call = field.initializer
        if (!ts.isCallExpression(call) || call.expression.getText() !== 'tool' || call.arguments.length < 4) fail()
        const title = call.arguments[1]
        const row = translations.get(key)
        if (!ts.isStringLiteral(title) || !row || row.length !== 8 || row.slice(2).some(s => typeof s !== 'string' || !s.trim())) fail()
        // Never equate an editorial paraphrase with the English wire title.
        if (title.text !== row[3]) continue
        origins.set(title.getStart(), { end: title.end, textHash: hash(title.text), key })
      }
    }
  }
  if (!origins.size) fail()
  return origins
}

/** @param {string} root @param {readonly SourceFile[]} indexed */
export function reconcileApprovalTitleBindings(root, indexed) {
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root, file), 'utf8')
  const code = read(catalog)
  const digest = hash(code)
  if (digest !== '39d3f2e1b5aae286cd2811c8fd706aaa29dc30faca19ae56a2754694bb6ee169') fail()
  for (const consumer of reviewedConsumers) if (hash(read(consumer.path)) !== consumer.sha256) fail()
  const runtime = read(reader)
  const manifestHash = hash(runtime)
  const origins = approvalOrigins(code, approvalKeys(runtime), JSON.parse(read('i18n/translations.json')).rows)
  const bound = new Set()
  for (const file of indexed) {
    if (file.path !== catalog) continue
    if (file.sha256 !== digest) fail()
    for (const occurrence of file.occurrences ?? []) {
      if (occurrence.start === undefined) continue
      const origin = origins.get(occurrence.start)
      if (!origin) continue
      const { key, textHash, end } = origin
      const proof = occurrence.canonicalProjection
      const existing = occurrence.binding === 'bound-native-metadata-projection'
        && proof?.profile === 'mcpApprovalTitles' && proof.manifest === reader && proof.manifestHash === manifestHash
        && occurrence.references?.length === 1 && occurrence.references[0][0] === 'domain:project-source'
        && occurrence.references[0][1] === key
      const proposal = occurrence.binding === 'requires-review' && occurrence.references?.length === 1
        && occurrence.references[0][0] === 'domain:project-source'
        && occurrence.references[0][1] === '/source_' + textHash.slice(0, 24)
      if (bound.has(occurrence.start) || end !== occurrence.end || textHash !== occurrence.textHash
        || (!existing && !proposal)) fail()
      occurrence.binding = 'bound-native-metadata-projection'
      occurrence.references = [['domain:project-source', key]]
      occurrence.canonicalProjection = { manifest: reader, manifestHash, runtime: reader,
        profile: 'mcpApprovalTitles', role: 'canonical-native-presentation' }
      bound.add(occurrence.start)
    }
    if (bound.size !== origins.size) fail()
  }
  return { manifest: reader, manifestHash, verifiedOrigins: origins.size, canonicalBindings: bound.size, reviewedConsumers }
}
