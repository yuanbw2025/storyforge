import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { projectResourceRows, translatableSourceOccurrences } from './registered-project-copy.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { parseReviews } from './check-changed-source.mjs'

/** @typedef {import('./collect-source-text.mjs').IndexedOccurrence & {optionValue?: string}} JsxOccurrence */
/** @typedef {import('./check-changed-source.mjs').Review} Review */
/** @typedef {JsxOccurrence & {start: number; end: number; key: string; reader?: string; wrapAttribute?: boolean; renderedExpression?: boolean}} Candidate */
/** @typedef {{position: number; end?: number; text: string}} Edit */
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {string} value */
const quoted = value => JSON.stringify(value)

/** Rewrite only actual JSX messages and live component attributes. Stateful
 * strings, module data, hooks with captured dependencies and author fields are
 * left for their own consumers; no runtime matching or input inspection.
 * @param {string} file @param {string} source @param {readonly JsxOccurrence[]} occurrences */
export function bindProjectJsx(file, source, occurrences) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const identifiers = new Set()
  /** @type {Map<string, ts.Node>} */
  const nodes = new Map()
  /** @param {ts.Node} node */
  function inventory(node) {
    if (ts.isIdentifier(node)) identifiers.add(node.text)
    nodes.set(node.getStart(tree) + ':' + node.end, node)
    ts.forEachChild(node, inventory)
  }
  inventory(tree)
  /** @param {string} base */
  function unique(base) {
    let name = base
    for (let n = 2; identifiers.has(name); n++) name = base + n
    identifiers.add(name)
    return name
  }
  const messageName = unique('SfProjectMessage'), hookName = unique('useSfProjectCopy')
  /** @type {Map<ts.Block, string>} */
  const hooks = new Map()
  /** @type {Candidate[]} */
  const candidates = []
  /** @type {Edit[]} */
  const structural = []
  const skipped = []
  /** @param {ts.Node} node */
  function attributeScope(node) {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (ts.isCallExpression(parent) && /^(?:React\.)?use(?:Memo|Callback|State|Effect|LayoutEffect|Reducer)$/.test(parent.expression.getText(tree))) return undefined
      if (ts.isFunctionLike(parent)) {
        const name = parent.name && ts.isIdentifier(parent.name) ? parent.name.text
          : parent.parent && ts.isVariableDeclaration(parent.parent) && ts.isIdentifier(parent.parent.name) ? parent.parent.name.text : ''
        if (/^[A-Z]/.test(name)) return 'body' in parent && parent.body && ts.isBlock(parent.body) ? parent.body : undefined
      }
    }
  }
  /** @param {ts.Node} node */
  function renderedExpression(node) {
    let current = node
    for (let parent = current.parent; parent; current = parent, parent = parent.parent) {
      if (ts.isParenthesizedExpression(parent)) continue
      if (ts.isConditionalExpression(parent) && parent.condition !== current) continue
      if (ts.isBinaryExpression(parent) && parent.right === current
        && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(parent.operatorToken.kind)) continue
      if (!ts.isJsxExpression(parent) || parent.expression !== current) return false
      const owner = parent.parent
      if (ts.isJsxFragment(owner)) return owner
      if (!ts.isJsxElement(owner)) return false
      return (owner.openingElement.tagName.getText(tree) !== 'option'
        || owner.openingElement.attributes.properties.some(attribute => ts.isJsxAttribute(attribute) && attribute.name.getText(tree) === 'value')
      ) && owner
    }
    return false
  }
  /** @param {ts.Node} node */
  function renderedAttribute(node) {
    let current = node
    for (let parent = node.parent; parent; current = parent, parent = parent.parent) {
      if (ts.isParenthesizedExpression(parent)) continue
      if (ts.isConditionalExpression(parent) && parent.condition !== current) continue
      if (ts.isBinaryExpression(parent) && parent.right === current
        && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(parent.operatorToken.kind)) continue
      if (ts.isJsxAttribute(parent) && parent.initializer === current) return parent
      return ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent) && parent.parent.initializer === parent
        ? parent.parent : undefined
    }
  }
  for (const occurrence of occurrences) {
    const registered = occurrence.resourceKind === 'registered-table-alias' && occurrence.lookupKey
    if (!registered && (occurrence.references?.length !== 1 || occurrence.references[0][0] !== 'domain:project-source')) continue
    const { start, end } = occurrence
    if (start === undefined || end === undefined) continue
    const key = registered || occurrence.references[0][1], node = nodes.get(start + ':' + end)
    /** @type {Candidate} */
    const item = { ...occurrence, start, end, key }
    const scalar = node && (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) ? node : undefined
    const attributeNode = scalar && renderedAttribute(scalar)
    const owner = scalar && !attributeNode ? renderedExpression(scalar) : undefined
    if (occurrence.kind === 'jsx-message') {
      const implicitOption = [...nodes.values()].find(node => ts.isJsxElement(node) && node.openingElement.end <= start && node.closingElement.pos >= end
        && node.openingElement.tagName.getText(tree) === 'option' && !node.openingElement.attributes.properties.some(attribute => ts.isJsxAttribute(attribute) && attribute.name.getText(tree) === 'value'))
      if (implicitOption) { skipped.push({ key, line: occurrence.line, reason: 'implicit-dynamic-option-value' }); continue }
      if (!occurrence.params || occurrence.paramLocations?.length !== occurrence.params.length) throw Error('I18N_JSX_PARAMETER_LOCATIONS_MISSING')
      candidates.push(item)
    } else if (occurrence.kind === 'jsx-text' && node && ts.isJsxText(node)) {
      const owner = node.parent
      if (ts.isJsxElement(owner) && owner.openingElement.tagName.getText(tree) === 'option'
        && !owner.openingElement.attributes.properties.some(attribute => ts.isJsxAttribute(attribute) && attribute.name.getText(tree) === 'value')) {
        if (owner.children.some(child => child !== node && (!ts.isJsxText(child) || child.text.trim()))) {
          skipped.push({ key, line: occurrence.line, reason: 'implicit-dynamic-option-value' }); continue
        }
        const value = node.text.replace(/[\t\n\f\r ]+/g, ' ').trim()
        // Recover entity decoding from the collector's exact displayed value.
        structural.push({ position: owner.openingElement.end - 1, text: ' value={' + quoted(item.optionValue ?? value) + '}' })
      }
      candidates.push(item)
    }
    else if (scalar && attributeNode) {
      const attribute = attributeNode.name.getText(tree)
      if (!(occurrence.purpose === 'ui-attribute' || occurrence.kind === 'jsx-attribute'
        || /^(?:title|alt|placeholder|aria-label|aria-description|aria-roledescription|aria-valuetext)$/.test(attribute))) continue
      if (attribute === 'label' && ts.isStringLiteralLike(scalar) && /^(?:A|B)$/.test(scalar.text)
        && /^(?:CandidateReview|CandidateEditor)$/.test(attributeNode.parent.parent.tagName.getText(tree))
        && /^src\/components\/settings\/(?:CreativeReliabilityEvalPanel|H86HumanReviewPanel)\.tsx$/.test(file)) {
        skipped.push({ key, line: occurrence.line, reason: 'fixed-candidate-identity' }); continue
      }
      if (attribute === 'defaultValue' || attribute === 'value') { skipped.push({ key, line: occurrence.line, reason: 'controlled-or-initial-form-value' }); continue }
      const scope = attributeScope(scalar)
      if (!scope) { skipped.push({ key, line: occurrence.line, reason: 'attribute-without-live-component-scope' }); continue }
      if (!hooks.has(scope)) hooks.set(scope, unique('sfProjectCopy'))
      item.reader = hooks.get(scope)
      item.wrapAttribute = ts.isJsxAttribute(scalar.parent)
      candidates.push(item)
    } else if (scalar && owner) {
      const tag = ts.isJsxElement(owner) ? owner.openingElement.tagName.getText(tree) : ''
      if (/^[A-Z]/.test(tag) || ['title', 'textarea', 'style', 'script'].includes(tag)) {
        const scope = attributeScope(scalar)
        if (!scope) { skipped.push({ key, line: occurrence.line, reason: 'text-consumer-without-live-component-scope' }); continue }
        if (!hooks.has(scope)) hooks.set(scope, unique('sfProjectCopy'))
        candidates.push({ ...item, reader: hooks.get(scope), wrapAttribute: false })
      } else candidates.push({ ...item, renderedExpression: true })
    }
  }
  candidates.sort((a, b) => a.start - b.start || b.end - a.end)
  for (const [index, item] of candidates.entries()) for (const previous of candidates.slice(0, index)) {
    if (item.start < previous.end && item.end > previous.end) throw Error('I18N_JSX_CROSSING_RANGES')
  }
  let messages = 0
  /** @type {Set<Candidate>} */
  const rendered = new Set()
  /** @param {number} start @param {number} end @param {Candidate} [exclude] @returns {string} */
  function rewrite(start, end, exclude) {
    const selected = candidates.filter(item => item !== exclude && item.start >= start && item.end <= end)
      .filter((item, index, list) => !list.slice(0, index).some(parent => parent.start <= item.start && parent.end >= item.end))
    const edits = [...selected.map(item => ({ position: item.start, end: item.end, text: render(item) })),
      ...structural.filter(edit => edit.position >= start && edit.position < end
        && !selected.some(item => edit.position >= item.start && edit.position < item.end))]
    let result = source.slice(start, end)
    for (const edit of edits.sort((a, b) => b.position - a.position)) result = result.slice(0, edit.position - start) + edit.text + result.slice((edit.end ?? edit.position) - start)
    return result
  }
  /** @param {Candidate} item @returns {string} */
  function render(item) {
    rendered.add(item)
    const scalarValues = () => (item.paramLocations ?? []).map((parameter, index) => 'p' + index + ': (`${(' + rewrite(parameter.start, parameter.end, item) + ')}`)')
    if (item.reader) {
      const values = scalarValues()
      const call = item.reader + '.text(' + quoted(item.key) + (values.length ? ', {' + values.join(', ') + '}' : '') + ')'
      return item.wrapAttribute ? '{' + call + '}' : call
    }
    messages++
    if (item.renderedExpression) {
      const values = scalarValues()
      return '<' + messageName + ' id=' + quoted(item.key) + (values.length ? ' params={{' + values.join(', ') + '}}' : '') + ' />'
    }
    if (item.kind === 'jsx-message') {
      if (!item.paramLocations) throw Error('I18N_JSX_PARAMETER_LOCATIONS_MISSING')
      const values = item.paramLocations.map((parameter, index) => 'p' + index + ': (' + rewrite(parameter.start, parameter.end, item) + ')')
      return '<' + messageName + ' id=' + quoted(item.key) + ' params={{' + values.join(', ') + '}} />'
    }
    const node = nodes.get(item.start + ':' + item.end)
    if (!node || !ts.isJsxText(node)) throw Error('I18N_JSX_TEXT_NODE_MISSING')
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
  structural.push(...[...hooks].map(([body, name]) => ({ position: body.getStart(tree) + 1, text: '\n  const ' + name + ' = ' + hookName + '()\n' })))
  let output = rewrite(0, source.length)
  const imports = []
  if (messages) imports.push('ProjectCopyMessage as ' + messageName)
  if (hooks.size) imports.push('useProjectCopy as ' + hookName)
  const module = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-react')
  const statement = 'import { ' + imports.join(', ') + ' } from ' + quoted(module.startsWith('.') ? module : './' + module) + '\n'
  // Keep file directives before imports.
  const first = tree.statements.find(statement => !ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression))
  const at = first?.getFullStart() ?? 0
  output = output.slice(0, at) + statement + output.slice(at)
  const generated = ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true)
  if (!('parseDiagnostics' in generated) || !Array.isArray(generated.parseDiagnostics) || generated.parseDiagnostics.length)
    throw Error('I18N_JSX_GENERATED_SYNTAX_INVALID: ' + file)
  return { source: output, bindings: [...rendered].map(item => ({ key: item.key, line: item.line, kind: item.kind })), skipped }
}

function main() {
  const args = process.argv.slice(2), write = args.includes('--write')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const files = execFileSync('git', ['ls-files', '-z', 'src/pages', 'src/components'], { cwd: root, encoding: 'utf8' }).split('\0').filter(file => file.endsWith('.tsx'))
  const sources = new Map(files.map(file => [file, fs.readFileSync(path.join(root, file), 'utf8')]))
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const master = new Map(projectResourceRows(table).map(row => [row.key, row]))
  /** @type {Map<string, Review[]>} */
  const reviews = new Map()
  const hashes = new Map([...sources].map(([file, text]) => [file, sha(text)]))
  for (const review of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    if (hashes.get(review.file) !== review.contentHash) continue
    if (!review.evidence.every(proof => {
      if (!hashes.has(proof.path)) hashes.set(proof.path, sha(fs.readFileSync(path.join(root, proof.path))))
      return hashes.get(proof.path) === proof.sha256
    })) continue
    const matching = reviews.get(review.file) ?? []
    matching.push(review)
    reviews.set(review.file, matching)
  }
  const result = collectRepositorySource({ table, includeEnglish: true,
    files: [...sources].map(([file, source]) => ({ path: file, sha256: sha(source), area: 'application', status: 'text-scanned', han: findHan(source) })), reviews, readFile: file => sources.get(file) })
  const report = []
  for (const file of result.indexed) {
    const before = sources.get(file.path)
    if (before === undefined) throw Error('I18N_JSX_SOURCE_MISSING: ' + file.path)
    const transformed = bindProjectJsx(file.path, before, translatableSourceOccurrences(file.occurrences, master))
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
