import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import console from 'node:console'
import { collectRepositorySource } from './collect-source-text.mjs'
import { createSourceSymbolChecker, collectProjectCopyBindings } from './project-copy-bindings.mjs'
import { projectResourceRows } from './registered-project-copy.mjs'
import { parseReviews } from './check-changed-source.mjs'
import { findHan } from './inventory.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'

const sha = value => createHash('sha256').update(value).digest('hex')
const transparent = node => ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)
const unwrap = node => transparent(node) ? unwrap(node.expression) : node

export function bindProjectDisplayMaps(file, source, occurrences) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true), checker = createSourceSymbolChecker(tree)
  const nodes = [], names = new Set(), edits = [], moved = new Map(), hooks = new Map(), bindings = [], skipped = []
  function visit(node) { nodes.push(node); if (ts.isIdentifier(node)) names.add(node.text); ts.forEachChild(node, visit) }
  visit(tree)
  const bySpan = new Map(occurrences.map(o => [o.start + ':' + o.end, o]))
  function unique(base) { let name = base; for (let n = 2; names.has(name); n++) name = base + n; names.add(name); return name }
  const hookName = unique('useSfDisplayCopy')
  function component(node) {
    for (let p = node.parent; p; p = p.parent) {
      if (ts.isCallExpression(p) && /^(?:React\.)?use(?:Memo|Callback|Effect|LayoutEffect|Reducer|State)$/.test(p.expression.getText(tree))) return undefined
      if (!ts.isFunctionLike(p)) continue
      const name = p.name && ts.isIdentifier(p.name) ? p.name.text
        : ts.isVariableDeclaration(p.parent) && ts.isIdentifier(p.parent.name) ? p.parent.name.text : ''
      if (!/^[A-Z]/.test(name)) continue
      return p.body && ts.isBlock(p.body) && !p.asteriskToken && !p.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword) ? p : undefined
    }
  }
  function displayed(node) {
    let current = node
    for (let p = current.parent; p; current = p, p = p.parent) {
      if (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p)) continue
      if (ts.isConditionalExpression(p) && p.condition !== current) continue
      if (ts.isBinaryExpression(p) && [ts.SyntaxKind.PlusToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(p.operatorToken.kind)) continue
      if (ts.isTemplateSpan(p) || ts.isTemplateExpression(p)) continue
      if (!ts.isJsxExpression(p)) return false
      const target = p.parent
      if (ts.isJsxFragment(target)) return true
      if (ts.isJsxElement(target)) {
        const tag = target.openingElement.tagName.getText(tree)
        return !['textarea', 'script', 'style'].includes(tag) && (tag !== 'option'
          || target.openingElement.attributes.properties.some(a => ts.isJsxAttribute(a) && a.name.getText(tree) === 'value'))
      }
      return ts.isJsxAttribute(target) && /^(?:title|alt|placeholder|aria-label|aria-description|aria-roledescription|aria-valuetext)$/.test(target.name.getText(tree))
    }
    return false
  }
  function symbolOf(node) {
    return ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node
      ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node)
  }
  function translatable(node) {
    const occurrence = bySpan.get(node.getStart(tree) + ':' + node.end)
    return occurrence && !occurrence.params?.length && (occurrence.lookupKey || occurrence.references?.length === 1 && occurrence.references[0][0] === 'domain:project-source')
      ? { node, occurrence } : undefined
  }
  function tupleItems(array) {
    if (!ts.isArrayLiteralExpression(array) || !array.elements.length || !array.elements.every(row => ts.isArrayLiteralExpression(row)
      && row.elements.length >= 2 && ts.isStringLiteralLike(row.elements[1])
      && row.elements.every((value, index) => index === 1 || ts.isStringLiteralLike(value) || ts.isNumericLiteral(value) || ts.isIdentifier(value)))) return []
    return array.elements.map(row => translatable(row.elements[1])).filter(Boolean)
  }
  function stableModuleTuple(array) {
    return array.elements.every(row => row.elements.every(value => !ts.isIdentifier(value)
      || checker.getSymbolAtLocation(value)?.declarations?.some(d => ts.isImportSpecifier(d) || ts.isImportClause(d)
        || ts.isNamespaceImport(d) || ts.isVariableDeclaration(d) && d.parent.flags & ts.NodeFlags.Const)))
  }
  function mapOwner(reference) {
    const property = reference.parent, call = property.parent
    if (!ts.isPropertyAccessExpression(property) || property.expression !== reference || property.name.text !== 'map'
      || !ts.isCallExpression(call) || call.expression !== property || !displayed(call)) return undefined
    const callback = call.arguments[0]
    if (!callback || !(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) return undefined
    const parameter = callback.parameters[0]?.name
    if (!parameter || !ts.isArrayBindingPattern(parameter)) return undefined
    const label = parameter.elements[1]
    if (!label || !ts.isBindingElement(label) || label.dotDotDotToken || label.initializer || !ts.isIdentifier(label.name)) return undefined
    const symbol = checker.getSymbolAtLocation(label.name)
    const reads = nodes.filter(n => ts.isIdentifier(n) && n !== label.name && symbolOf(n) === symbol)
    return reads.length && reads.every(displayed) ? component(call) : undefined
  }
  function translated(text, start, items, owner, name) {
    if (!hooks.has(owner)) hooks.set(owner, unique('sfDisplayCopy'))
    for (const { node, occurrence } of [...items].sort((a, b) => b.node.getStart(tree) - a.node.getStart(tree))) {
      const key = occurrence.lookupKey ?? occurrence.references[0][1], at = node.getStart(tree) - start, end = node.end - start
      text = text.slice(0, at) + hooks.get(owner) + '.text(' + JSON.stringify(key) + ')' + text.slice(end)
      bindings.push({ key, line: occurrence.line, name })
    }
    return text
  }
  for (const declaration of nodes.filter(ts.isVariableDeclaration)) {
    if (!ts.isIdentifier(declaration.name) || !declaration.initializer || !(declaration.parent.flags & ts.NodeFlags.Const)) continue
    const object = unwrap(declaration.initializer)
    if (!ts.isObjectLiteralExpression(object) || !object.properties.length || !object.properties.every(p => ts.isPropertyAssignment(p)
      && !ts.isComputedPropertyName(p.name) && ts.isStringLiteralLike(p.initializer))) continue
    const items = object.properties.map(p => ({ node: p.initializer, occurrence: bySpan.get(p.initializer.getStart(tree) + ':' + p.initializer.end) }))
      .filter(item => item.occurrence && !item.occurrence.params?.length && (item.occurrence.lookupKey || item.occurrence.references?.length === 1 && item.occurrence.references[0][0] === 'domain:project-source'))
    if (!items.length) continue
    const symbol = checker.getSymbolAtLocation(declaration.name), references = nodes.filter(n => ts.isIdentifier(n) && n !== declaration.name && symbolOf(n) === symbol)
    const reads = references.map(node => ({ node, owner: component(node), access: node.parent }))
    if (!reads.length || reads.some(r => !r.owner || !ts.isElementAccessExpression(r.access) || r.access.expression !== r.node || !displayed(r.access))) {
      skipped.push({ name: declaration.name.text, line: tree.getLineAndCharacterOfPosition(declaration.getStart(tree)).line + 1, reason: 'not-exclusively-live-display-lookups' }); continue
    }
    const owners = new Set(reads.map(r => r.owner)), statement = declaration.parent.parent
    const moduleLevel = ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent)
    const localOwner = component(declaration)
    if (moduleLevel ? statement.declarationList.declarations.length !== 1 || statement.modifiers?.length
      : !localOwner || owners.size !== 1 || !owners.has(localOwner)) continue
    const replacements = new Map()
    for (const owner of owners) {
      if (!hooks.has(owner)) hooks.set(owner, unique('sfDisplayCopy'))
      let text = source.slice(declaration.getStart(tree), declaration.end)
      for (const { node, occurrence } of items.sort((a, b) => b.node.getStart(tree) - a.node.getStart(tree))) {
        const key = occurrence.lookupKey ?? occurrence.references[0][1], start = node.getStart(tree) - declaration.getStart(tree), end = node.end - declaration.getStart(tree)
        text = text.slice(0, start) + hooks.get(owner) + '.text(' + JSON.stringify(key) + ')' + text.slice(end)
        bindings.push({ key, line: occurrence.line, name: declaration.name.text })
      }
      replacements.set(owner, text)
    }
    if (moduleLevel) {
      edits.push({ start: statement.getStart(tree), end: statement.end, text: '' })
      for (const [owner, text] of replacements) { if (!moved.has(owner)) moved.set(owner, []); moved.get(owner).push('const ' + text) }
    } else edits.push({ start: declaration.getStart(tree), end: declaration.end, text: replacements.get(localOwner) })
  }
  for (const declaration of nodes.filter(ts.isVariableDeclaration)) {
    if (!ts.isIdentifier(declaration.name) || !declaration.initializer || !(declaration.parent.flags & ts.NodeFlags.Const)) continue
    const items = tupleItems(unwrap(declaration.initializer))
    if (!items.length) continue
    const symbol = checker.getSymbolAtLocation(declaration.name), references = nodes.filter(n => ts.isIdentifier(n) && n !== declaration.name && symbolOf(n) === symbol)
    const owners = new Set(references.map(mapOwner)), statement = declaration.parent.parent
    if (!references.length || owners.has(undefined)) continue
    const moduleLevel = ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent), localOwner = component(declaration)
    if (moduleLevel ? statement.declarationList.declarations.length !== 1 || statement.modifiers?.length
      : !localOwner || owners.size !== 1 || !owners.has(localOwner)) continue
    if (moduleLevel && !stableModuleTuple(unwrap(declaration.initializer))) continue
    const replacements = new Map([...owners].map(owner => [owner,
      translated(source.slice(declaration.getStart(tree), declaration.end), declaration.getStart(tree), items, owner, declaration.name.text)]))
    if (moduleLevel) {
      edits.push({ start: statement.getStart(tree), end: statement.end, text: '' })
      for (const [owner, text] of replacements) { if (!moved.has(owner)) moved.set(owner, []); moved.get(owner).push('const ' + text) }
    } else edits.push({ start: declaration.getStart(tree), end: declaration.end, text: replacements.get(localOwner) })
  }
  for (const object of nodes.filter(ts.isObjectLiteralExpression)) {
    if (!object.properties.length || !object.properties.every(p => ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name) && ts.isStringLiteralLike(p.initializer))) continue
    let root = object
    while (transparent(root.parent)) root = root.parent
    const access = root.parent, owner = component(access)
    if (!owner || !ts.isElementAccessExpression(access) || access.expression !== root || !displayed(access)) continue
    const items = object.properties.map(p => translatable(p.initializer)).filter(Boolean)
    if (items.length) edits.push({ start: object.getStart(tree), end: object.end,
      text: translated(source.slice(object.getStart(tree), object.end), object.getStart(tree), items, owner, 'inline-display-map') })
  }
  for (const array of nodes.filter(ts.isArrayLiteralExpression)) {
    const owner = mapOwner(array), items = tupleItems(array)
    if (owner && items.length) edits.push({ start: array.getStart(tree), end: array.end,
      text: translated(source.slice(array.getStart(tree), array.end), array.getStart(tree), items, owner, 'inline-display-tuples') })
  }
  if (!bindings.length) return { source, bindings, skipped }
  for (const [owner, reader] of hooks) edits.push({ start: owner.body.getStart(tree) + 1, end: owner.body.getStart(tree) + 1,
    text: '\n const ' + reader + '=' + hookName + '()\n' + (moved.get(owner) ?? []).join('\n') + '\n' })
  const module = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-react')
  const first = tree.statements.find(n => !ts.isExpressionStatement(n) || !ts.isStringLiteral(n.expression))
  edits.push({ start: first?.getFullStart() ?? 0, end: first?.getFullStart() ?? 0,
    text: 'import { useProjectCopy as ' + hookName + ' } from ' + JSON.stringify(module.startsWith('.') ? module : './' + module) + '\n' })
  for (const edit of edits.sort((a, b) => b.start - a.start)) source = source.slice(0, edit.start) + edit.text + source.slice(edit.end)
  if (ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true).parseDiagnostics.length) throw Error('DISPLAY_MAP_GENERATED_SYNTAX:' + file)
  return { source, bindings, skipped }
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), args = process.argv.slice(2), write = args.includes('--write')
  const files = execFileSync('git', ['ls-files', '-z', 'src/pages', 'src/components'], { cwd: root, encoding: 'utf8' }).split('\0').filter(f => f.endsWith('.tsx'))
  const sources = new Map(files.map(f => [f, fs.readFileSync(path.join(root, f), 'utf8')])), hashes = new Map([...sources].map(([f, s]) => [f, sha(s)]))
  const tableBytes = fs.readFileSync(path.join(root, 'i18n/translations.json')), table = JSON.parse(tableBytes), master = new Map(projectResourceRows(table).map(r => [r.key, r]))
  const reviews = new Map()
  for (const r of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'))))) {
    if (hashes.get(r.file) !== r.contentHash || !r.evidence.every(e => sha(fs.readFileSync(path.join(root, e.path))) === e.sha256)) continue
    if (!reviews.has(r.file)) reviews.set(r.file, [])
    reviews.get(r.file).push(r)
  }
  const result = collectRepositorySource({ table, includeEnglish: true, reviews, readFile: f => sources.get(f),
    files: files.map(f => ({ path: f, area: 'application', status: 'text-scanned', sha256: hashes.get(f), han: findHan(sources.get(f)) })) })
  const report = [], plans = []
  for (const file of result.indexed) {
    const before = sources.get(file.path), next = bindProjectDisplayMaps(file.path, before, file.occurrences)
    if (next.source === before && !next.skipped.length) continue
    for (const binding of collectProjectCopyBindings(ts.createSourceFile(file.path, next.source, ts.ScriptTarget.Latest, true))) {
      const row = master.get(binding.key)
      if (!row || row.row.slice(2).some(v => typeof v !== 'string' || !v.trim())) throw Error('DISPLAY_MAP_TRANSLATIONS_INCOMPLETE:' + file.path + ':' + binding.key)
      if (JSON.stringify(messageParameters(row.source).sort()) !== JSON.stringify(binding.parameterNames)) throw Error('DISPLAY_MAP_PARAMETERS_CHANGED:' + file.path + ':' + binding.key)
    }
    if (next.source !== before) plans.push([file.path, next.source])
    report.push({ path: file.path, before: sha(before), after: sha(next.source), bindings: next.bindings, skipped: next.skipped })
  }
  if (sha(tableBytes) !== sha(fs.readFileSync(path.join(root, 'i18n/translations.json')))) throw Error('DISPLAY_MAP_MASTER_CHANGED')
  const at = args.indexOf('--report')
  if (at >= 0) fs.writeFileSync(args[at + 1], JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  if (write) for (const [file, source] of plans) fs.writeFileSync(path.join(root, file), source)
  console.log(JSON.stringify({ changedFiles: plans.length, bindings: report.reduce((n, r) => n + r.bindings.length, 0), skipped: report.reduce((n, r) => n + r.skipped.length, 0), write }))
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
