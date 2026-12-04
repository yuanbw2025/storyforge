import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { sourceTranslationRows } from './translate-source-table.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { parseReviews } from './check-changed-source.mjs'

const sha = value => createHash('sha256').update(value).digest('hex')
const quoted = value => JSON.stringify(value)

/** Rewrite only actual JSX messages and live component attributes. Stateful
 * strings, module data, hooks with captured dependencies and author fields are
 * left for their own consumers; no runtime matching or input inspection. */
export function bindProjectJsx(file, source, occurrences) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const identifiers = new Set()
  const nodes = new Map()
  function inventory(node) {
    if (ts.isIdentifier(node)) identifiers.add(node.text)
    nodes.set(node.getStart(tree) + ':' + node.end, node)
    ts.forEachChild(node, inventory)
  }
  inventory(tree)
  function unique(base) {
    let name = base
    for (let n = 2; identifiers.has(name); n++) name = base + n
    identifiers.add(name)
    return name
  }
  const messageName = unique('SfProjectMessage'), hookName = unique('useSfProjectCopy')
  const hooks = new Map(), candidates = [], skipped = []
  function attributeScope(node) {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (ts.isCallExpression(parent) && /^(?:React\.)?use(?:Memo|Callback|State|Effect|LayoutEffect|Reducer)$/.test(parent.expression.getText(tree))) return undefined
      if (ts.isFunctionLike(parent)) {
        const name = parent.name && ts.isIdentifier(parent.name) ? parent.name.text
          : parent.parent && ts.isVariableDeclaration(parent.parent) && ts.isIdentifier(parent.parent.name) ? parent.parent.name.text : ''
        if (/^[A-Z]/.test(name)) return parent.body && ts.isBlock(parent.body) ? parent : undefined
      }
    }
  }
  for (const occurrence of occurrences) {
    if (occurrence.references?.length !== 1 || occurrence.references[0][0] !== 'domain:project-source') continue
    const key = occurrence.references[0][1], node = nodes.get(occurrence.start + ':' + occurrence.end)
    const item = { ...occurrence, key }
    if (occurrence.kind === 'jsx-message') {
      if (occurrence.paramLocations?.length !== occurrence.params.length) throw Error('I18N_JSX_PARAMETER_LOCATIONS_MISSING')
      candidates.push(item)
    } else if (occurrence.kind === 'jsx-text' && node && ts.isJsxText(node)) candidates.push(item)
    else if (occurrence.kind === 'jsx-attribute' && node && ts.isStringLiteral(node) && ts.isJsxAttribute(node.parent)) {
      const attribute = node.parent.name.getText(tree)
      if (attribute === 'defaultValue' || attribute === 'value') { skipped.push({ key, line: occurrence.line, reason: 'controlled-or-initial-form-value' }); continue }
      const scope = attributeScope(node)
      if (!scope) { skipped.push({ key, line: occurrence.line, reason: 'attribute-without-live-component-scope' }); continue }
      if (!hooks.has(scope)) hooks.set(scope, unique('sfProjectCopy'))
      item.reader = hooks.get(scope)
      candidates.push(item)
    }
  }
  candidates.sort((a, b) => a.start - b.start || b.end - a.end)
  for (const [index, item] of candidates.entries()) for (const previous of candidates.slice(0, index)) {
    if (item.start < previous.end && item.end > previous.end) throw Error('I18N_JSX_CROSSING_RANGES')
  }
  let messages = 0
  const rendered = new Set()
  function rewrite(start, end, exclude) {
    const selected = candidates.filter(item => item !== exclude && item.start >= start && item.end <= end)
      .filter((item, index, list) => !list.slice(0, index).some(parent => parent.start <= item.start && parent.end >= item.end))
    let result = source.slice(start, end)
    for (const item of selected.toReversed()) result = result.slice(0, item.start - start) + render(item) + result.slice(item.end - start)
    return result
  }
  function render(item) {
    rendered.add(item)
    if (item.reader) return '{' + item.reader + '.text(' + quoted(item.key) + ')}'
    messages++
    if (item.kind === 'jsx-message') {
      const values = item.paramLocations.map((parameter, index) => 'p' + index + ': (' + rewrite(parameter.start, parameter.end, item) + ')')
      return '<' + messageName + ' id=' + quoted(item.key) + ' params={{' + values.join(', ') + '}} />'
    }
    const node = nodes.get(item.start + ':' + item.end)
    const text = node.text.split(/\r\n|[\n\r\u2028\u2029]/).map((line, index, lines) => {
      const value = index ? line.trimStart() : line
      return index < lines.length - 1 ? value.trimEnd() : value
    }).filter(Boolean).join(' ')
    const leading = text.slice(0, text.length - text.trimStart().length)
    const trailing = text.slice(text.trimEnd().length)
    return (leading ? '{' + quoted(leading) + '}' : '') + '<' + messageName + ' id=' + quoted(item.key) + ' />' + (trailing ? '{' + quoted(trailing) + '}' : '')
  }
  if (!candidates.length) return { source, bindings: [], skipped }
  // Hook insertions are outside literal ranges and before any component return.
  const insertions = [...hooks].map(([scope, name]) => ({ position: scope.body.getStart(tree) + 1, text: '\n  const ' + name + ' = ' + hookName + '()\n' }))
  // Apply all edits in original coordinates so nested message length changes
  // cannot move the component body insertion point.
  const top = candidates.filter((item, index, list) => !list.slice(0, index).some(parent => parent.start <= item.start && parent.end >= item.end))
  const edits = [...top.map(item => ({ position: item.start, end: item.end, text: render(item) })), ...insertions]
  let output = source
  for (const edit of edits.sort((a, b) => b.position - a.position)) output = output.slice(0, edit.position) + edit.text + output.slice(edit.end ?? edit.position)
  const imports = []
  if (messages) imports.push('ProjectCopyMessage as ' + messageName)
  if (hooks.size) imports.push('useProjectCopy as ' + hookName)
  const module = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-react')
  const statement = 'import { ' + imports.join(', ') + ' } from ' + quoted(module.startsWith('.') ? module : './' + module) + '\n'
  // Keep file directives before imports.
  const first = tree.statements.find(statement => !ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression))
  const at = first?.getFullStart() ?? 0
  output = output.slice(0, at) + statement + output.slice(at)
  if (ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true).parseDiagnostics.length) throw Error('I18N_JSX_GENERATED_SYNTAX_INVALID: ' + file)
  return { source: output, bindings: [...rendered].map(item => ({ key: item.key, line: item.line, kind: item.kind })), skipped }
}

function main() {
  const args = process.argv.slice(2), write = args.includes('--write')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const files = execFileSync('git', ['ls-files', '-z', 'src/pages', 'src/components'], { cwd: root, encoding: 'utf8' }).split('\0').filter(file => file.endsWith('.tsx'))
  const sources = new Map(files.map(file => [file, fs.readFileSync(path.join(root, file), 'utf8')]))
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const master = new Map(sourceTranslationRows(table).map(row => [row.key, row]))
  const reviews = new Map(), hashes = new Map([...sources].map(([file, text]) => [file, sha(text)]))
  for (const review of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    if (hashes.get(review.file) !== review.contentHash) continue
    if (!review.evidence.every(proof => {
      if (!hashes.has(proof.path)) hashes.set(proof.path, sha(fs.readFileSync(path.join(root, proof.path))))
      return hashes.get(proof.path) === proof.sha256
    })) continue
    if (!reviews.has(review.file)) reviews.set(review.file, [])
    reviews.get(review.file).push(review)
  }
  const result = collectRepositorySource({ table, includeEnglish: true,
    files: files.map(file => ({ path: file, sha256: hashes.get(file), area: 'application', status: 'text-scanned', han: findHan(sources.get(file)) })), reviews, readFile: file => sources.get(file) })
  const report = []
  for (const file of result.indexed) {
    const before = sources.get(file.path), transformed = bindProjectJsx(file.path, before, file.occurrences)
    if (transformed.source === before && !transformed.skipped.length) continue
    for (const binding of collectProjectCopyBindings(ts.createSourceFile(file.path, transformed.source, ts.ScriptTarget.Latest, true))) {
      const entry = master.get(binding.key)
      if (!entry || entry.row.slice(2).some(value => typeof value !== 'string' || !value.trim())) throw Error('I18N_JSX_TRANSLATIONS_INCOMPLETE: ' + file.path + ':' + binding.key)
      if (JSON.stringify(messageParameters(entry.source).sort()) !== JSON.stringify(binding.parameterNames)) throw Error('I18N_JSX_PARAMETERS_CHANGED: ' + file.path + ':' + binding.key)
    }
    if (write && transformed.source !== before) fs.writeFileSync(path.join(root, file.path), transformed.source)
    report.push({ path: file.path, before: sha(before), after: sha(transformed.source), bindings: transformed.bindings, skipped: transformed.skipped })
  }
  const output = args.indexOf('--report')
  if (output >= 0) fs.writeFileSync(args[output + 1], JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  console.log(JSON.stringify({ changedFiles: report.filter(file => file.before !== file.after).length, bindings: report.reduce((n, file) => n + file.bindings.length, 0), skipped: report.reduce((n, file) => n + file.skipped.length, 0), write }))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
