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
import { projectResourceRows, translatableSourceOccurrences } from './registered-project-copy.mjs'
import { parseReviews } from './check-changed-source.mjs'
import { findHan } from './inventory.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'

/** @typedef {{start?: number; end?: number; line?: number | null; kind?: string; binding?: string; params?: string[];
 * references?: readonly (readonly string[])[]; lookupKey?: string; paramLocations?: {start: number; end: number}[]}} DisplayOccurrence */
/** @typedef {ts.SignatureDeclaration & {body: ts.Block}} DisplayOwner */
/** @typedef {{node: ts.Node; occurrence: DisplayOccurrence; key: string}} DisplayItem */
/** @typedef {DisplayItem & {owner: DisplayOwner}} ScalarItem */
/** @typedef {{owner: DisplayOwner; fields: Map<string, boolean[]>}} MapRead */
/** @typedef {ts.PropertyAssignment & {name: Exclude<ts.PropertyName, ts.ComputedPropertyName>}} NamedProperty */
/** @typedef {Omit<ts.ObjectLiteralExpression, 'properties'> & {properties: ts.NodeArray<NamedProperty>}} StaticRecord */
/** @typedef {Omit<ts.ArrayLiteralExpression, 'elements'> & {elements: ts.NodeArray<StaticRecord>}} RecordArray */

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {ts.Node} node */
const transparent = node => ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)
/** @param {ts.Node} node @returns {ts.Node} */
const unwrap = node => {
  while (transparent(node)) node = node.expression
  return node
}

/** @param {ts.SyntaxKind} kind */
const isAssignment = kind => kind >= ts.SyntaxKind.FirstAssignment && kind <= ts.SyntaxKind.LastAssignment
/** @param {ts.SignatureDeclaration} node @returns {node is DisplayOwner} */
const hasBlockBody = node => 'body' in node && !!node.body && ts.isBlock(node.body)
/** @param {DisplayOccurrence | undefined} occurrence */
function sourceKey(occurrence) {
  return occurrence?.lookupKey ?? (occurrence?.references?.length === 1
    && occurrence.references[0][0] === 'domain:project-source' ? occurrence.references[0][1] : undefined)
}

/** @param {string} file @param {string} source @param {readonly DisplayOccurrence[]} occurrences */
export function bindProjectDisplayMaps(file, source, occurrences) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true), checker = createSourceSymbolChecker(tree)
  /** @type {ts.Node[]} */
  const nodes = []
  /** @type {{start: number; end: number; text: string}[]} */
  const edits = []
  /** @type {Map<DisplayOwner, string[]>} */
  const moved = new Map()
  /** @type {Map<DisplayOwner, string>} */
  const hooks = new Map()
  /** @type {{key: string; name: string; line?: number | null}[]} */
  const bindings = []
  const names = new Set(), skipped = []
  /** @param {ts.Node} node */
  function visit(node) { nodes.push(node); if (ts.isIdentifier(node)) names.add(node.text); ts.forEachChild(node, visit) }
  visit(tree)
  const messageCalls = new Set(collectProjectCopyBindings(tree).filter(b => b.kind === 'project-copy-text').map(b => b.start + ':' + b.end))
  const bySpan = new Map(occurrences.map(o => [o.start + ':' + o.end, o]))
  /** @param {string} base */
  function unique(base) { let name = base; for (let n = 2; names.has(name); n++) name = base + n; names.add(name); return name }
  const hookName = unique('useSfDisplayCopy')
  /** @param {ts.Node} node @returns {DisplayOwner | undefined} */
  function component(node) {
    for (let p = node.parent; p; p = p.parent) {
      if (ts.isCallExpression(p) && /^(?:React\.)?use(?:Memo|Callback|Effect|LayoutEffect|Reducer|State)$/.test(p.expression.getText(tree))) return undefined
      if (!ts.isFunctionLike(p)) continue
      const name = p.name && ts.isIdentifier(p.name) ? p.name.text
        : ts.isVariableDeclaration(p.parent) && ts.isIdentifier(p.parent.name) ? p.parent.name.text : ''
      if (!/^[A-Z]/.test(name)) continue
      return hasBlockBody(p) && !('asteriskToken' in p && p.asteriskToken)
        && !(ts.canHaveModifiers(p) && ts.getModifiers(p)?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)) ? p : undefined
    }
  }
  /** @param {ts.Node} node */
  function projectMessage(node) {
    return ts.isIdentifier(node) && checker.getSymbolAtLocation(node)?.declarations?.some(d => {
      if (!ts.isImportSpecifier(d) || d.isTypeOnly || (d.propertyName ?? d.name).text !== 'ProjectCopyMessage') return false
      const statement = d.parent.parent.parent
      if (!statement.importClause || statement.importClause.isTypeOnly || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const specifier = statement.moduleSpecifier.text
      const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
        : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
      return resolved.replace(/\.tsx?$/, '') === 'src/i18n/project-copy-react'
    }) === true
  }
  /** @param {ts.Node} node */
  function displayed(node) {
    let current = node
    for (let p = current.parent; p; current = p, p = p.parent) {
      if (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p)) continue
      // A pure list of captions may be rendered as one joined text node.
      // The final consumer must still be display, never a stored value.
      if (ts.isPropertyAccessExpression(p) && p.expression === current && p.name.text === 'join'
        && ts.isCallExpression(p.parent) && p.parent.expression === p && p.parent.arguments.length <= 1
        && p.parent.arguments.every(ts.isStringLiteralLike)) { current = p.parent; p = current; continue }
      if (ts.isArrowFunction(p) && p.body === current && !p.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)
        && ts.isCallExpression(p.parent) && p.parent.arguments[0] === p && p.parent.arguments.length === 1
        && ts.isPropertyAccessExpression(p.parent.expression) && p.parent.expression.name.text === 'map') {
        current = p.parent; p = current; continue
      }
      if (ts.isConditionalExpression(p) && p.condition !== current) continue
      if (ts.isBinaryExpression(p) && [ts.SyntaxKind.PlusToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(p.operatorToken.kind)) continue
      if (ts.isTemplateSpan(p) || ts.isTemplateExpression(p)) continue
      if (ts.isPropertyAssignment(p) && p.initializer === current) {
        const object = p.parent, expression = object.parent, attribute = expression.parent
        if (ts.isObjectLiteralExpression(object) && ts.isCallExpression(expression)
          && expression.arguments[1] === object && messageCalls.has(expression.getStart(tree) + ':' + expression.end)) return true
        return ts.isObjectLiteralExpression(object) && ts.isJsxExpression(expression) && ts.isJsxAttribute(attribute)
          && attribute.name.getText(tree) === 'params' && projectMessage(attribute.parent.parent.tagName)
      }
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
  /** @param {ts.Node} node */
  function symbolOf(node) {
    if (ts.isExportSpecifier(node.parent)) return checker.getExportSpecifierLocalTargetSymbol(node.parent)
    return ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node
      ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node)
  }
  /** @param {ts.Node} node @returns {DisplayItem | undefined} */
  function translatable(node) {
    const occurrence = bySpan.get(node.getStart(tree) + ':' + node.end)
    const key = sourceKey(occurrence)
    return occurrence && key && !occurrence.params?.length ? { node, occurrence, key } : undefined
  }
  /** @param {ts.Node} node @returns {node is ts.ArrayLiteralExpression} */
  const tupleRow = node => ts.isArrayLiteralExpression(node)
    && node.elements.length >= 2 && ts.isStringLiteralLike(node.elements[1])
    && node.elements.every((value, index) => index === 1 || ts.isStringLiteralLike(value) || ts.isNumericLiteral(value) || ts.isIdentifier(value))
  /** @param {ts.Node} array */
  function tupleItems(array) {
    if (!ts.isArrayLiteralExpression(array) || !array.elements.length) return []
    const tuples = array.elements.filter(tupleRow)
    if (tuples.length !== array.elements.length) return []
    return tuples.map(row => translatable(row.elements[1])).filter(item => item !== undefined)
  }
  /** @param {ts.Node} array */
  function stableModuleTuple(array) {
    return ts.isArrayLiteralExpression(array) && array.elements.every(row => tupleRow(row) && row.elements.every(stableBinding))
  }
  /** @param {ts.Node} value */
  function stableBinding(value) {
    return !ts.isIdentifier(value) || checker.getSymbolAtLocation(value)?.declarations?.some(d => ts.isImportSpecifier(d) || ts.isImportClause(d)
      || ts.isNamespaceImport(d) || ts.isVariableDeclaration(d) && d.parent.flags & ts.NodeFlags.Const)
  }
  /** @param {ts.ObjectLiteralElementLike} property @returns {property is NamedProperty} */
  const namedAssignment = property => ts.isPropertyAssignment(property) && !ts.isComputedPropertyName(property.name)
  /** @param {ts.ObjectLiteralElementLike} property @returns {property is NamedProperty} */
  const stringAssignment = property => namedAssignment(property) && ts.isStringLiteralLike(property.initializer)
  /** @param {ts.Node} array @returns {array is RecordArray} */
  function recordArray(array) {
    return ts.isArrayLiteralExpression(array) && array.elements.length > 0 && array.elements.every(row => ts.isObjectLiteralExpression(row)
      && row.properties.every(p => namedAssignment(p)
        && (ts.isStringLiteralLike(p.initializer) || ts.isNumericLiteral(p.initializer) || ts.isIdentifier(p.initializer)
          || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(p.initializer.kind))))
  }
  /** @param {ts.CallExpression} call */
  function mapCallback(call) {
    const callback = call.arguments[0]
    if (!callback || !(ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) || callback.parameters.length > 2
      || callback.parameters.some(p => p.dotDotDotToken) || callback.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)) return undefined
    if (ts.isFunctionExpression(callback)) {
      let argumentsRead = false
      /** @param {ts.Node} node */
      function scan(node) { if (ts.isIdentifier(node) && node.text === 'arguments') argumentsRead = true; ts.forEachChild(node, scan) }
      scan(callback.body)
      if (argumentsRead) return undefined
    }
    return callback
  }
  /** @param {ts.Node} reference @returns {MapRead | undefined} */
  function recordMapRead(reference) {
    while (transparent(reference.parent)) reference = reference.parent
    const property = reference.parent, call = property.parent
    if (!ts.isPropertyAccessExpression(property) || property.expression !== reference || property.name.text !== 'map'
      || !ts.isCallExpression(call) || call.expression !== property || !displayed(call)) return undefined
    const owner = component(call), callback = mapCallback(call)
    if (!owner || !callback) return undefined
    const parameter = callback.parameters[0]?.name
    /** @type {Map<string, boolean[]>} */
    const fields = new Map()
    if (!parameter) return undefined
    if (ts.isObjectBindingPattern(parameter)) {
      if (parameter.elements.some(e => !ts.isBindingElement(e) || e.dotDotDotToken || e.initializer || !ts.isIdentifier(e.name)
        || e.propertyName && ts.isComputedPropertyName(e.propertyName))) return undefined
      for (const element of parameter.elements) {
        const field = element.propertyName ?? element.name
        if (!('text' in field)) return undefined
        const symbol = checker.getSymbolAtLocation(element.name)
        const reads = nodes.filter(n => ts.isIdentifier(n) && n !== element.name && symbolOf(n) === symbol)
        if (reads.length) fields.set(field.text, reads.map(displayed))
      }
      return { owner, fields }
    }
    if (!ts.isIdentifier(parameter)) return undefined
    const symbol = checker.getSymbolAtLocation(parameter)
    const reads = nodes.filter(n => ts.isIdentifier(n) && n !== parameter && symbolOf(n) === symbol)
    if (!reads.length) return undefined
    for (const read of reads) {
      const access = read.parent
      const parent = access.parent
      if (ts.isBinaryExpression(parent) && parent.left === access && isAssignment(parent.operatorToken.kind)
        || ts.isDeleteExpression(parent) || (ts.isPostfixUnaryExpression(parent) || ts.isPrefixUnaryExpression(parent))
          && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(parent.operator)) return undefined
      const field = ts.isPropertyAccessExpression(access) && access.expression === read ? access.name.text
        : ts.isElementAccessExpression(access) && access.expression === read && ts.isStringLiteralLike(access.argumentExpression) ? access.argumentExpression.text : undefined
      if (!field) return undefined
      const uses = fields.get(field) ?? []
      uses.push(displayed(access))
      fields.set(field, uses)
    }
    return { owner, fields }
  }
  /** @param {RecordArray} array @param {MapRead[]} reads */
  function recordItems(array, reads) {
    /** @type {Map<string, boolean[]>} */
    const fieldReads = new Map()
    for (const read of reads) for (const [field, uses] of read.fields) {
      const items = fieldReads.get(field) ?? []
      items.push(...uses)
      fieldReads.set(field, items)
    }
    return array.elements.flatMap(row => row.properties.filter(p => fieldReads.get(p.name.text)?.every(Boolean))
      .map(p => translatable(p.initializer)).filter(item => item !== undefined))
  }
  /** @param {ts.Node} reference */
  function mapOwner(reference) {
    while (transparent(reference.parent)) reference = reference.parent
    const property = reference.parent, call = property.parent
    if (!ts.isPropertyAccessExpression(property) || property.expression !== reference || property.name.text !== 'map'
      || !ts.isCallExpression(call) || call.expression !== property || !displayed(call)) return undefined
    const callback = mapCallback(call)
    if (!callback) return undefined
    const parameter = callback.parameters[0]?.name
    if (!parameter || !ts.isArrayBindingPattern(parameter)) return undefined
    const label = parameter.elements[1]
    if (!label || !ts.isBindingElement(label) || label.dotDotDotToken || label.initializer || !ts.isIdentifier(label.name)) return undefined
    const symbol = checker.getSymbolAtLocation(label.name)
    const reads = nodes.filter(n => ts.isIdentifier(n) && n !== label.name && symbolOf(n) === symbol)
    return reads.length && reads.every(displayed) ? component(call) : undefined
  }
  /** @param {ts.Node} reference */
  function objectEntries(reference) {
    const call = reference.parent
    if (!ts.isCallExpression(call) || call.arguments.length !== 1 || call.arguments[0] !== reference
      || !ts.isPropertyAccessExpression(call.expression) || call.expression.name.text !== 'entries'
      || !ts.isIdentifier(call.expression.expression) || call.expression.expression.text !== 'Object') return undefined
    return checker.getSymbolAtLocation(call.expression.expression)?.declarations?.some(d => d.getSourceFile() === tree) ? undefined : call
  }
  /** @param {string} text @param {number} start @param {DisplayItem[]} items @param {DisplayOwner} owner @param {string} name */
  function translated(text, start, items, owner, name) {
    if (!hooks.has(owner)) hooks.set(owner, unique('sfDisplayCopy'))
    for (const { node, occurrence, key } of [...items].sort((a, b) => b.node.getStart(tree) - a.node.getStart(tree))) {
      const at = node.getStart(tree) - start, end = node.end - start
      text = text.slice(0, at) + hooks.get(owner) + '.text(' + JSON.stringify(key) + ')' + text.slice(end)
      bindings.push({ key, line: occurrence.line, name })
    }
    return text
  }
  /** @param {ts.Node} node */
  function implicitOption(node) {
    let expression = node
    while (ts.isParenthesizedExpression(expression.parent)) expression = expression.parent
    const jsx = expression.parent, element = jsx.parent
    if (!ts.isJsxExpression(jsx) || !ts.isJsxElement(element) || element.openingElement.tagName.getText(tree) !== 'option'
      || element.openingElement.attributes.properties.some(a => ts.isJsxAttribute(a) && a.name.getText(tree) === 'value')) return undefined
    const children = element.children.filter(child => !ts.isJsxText(child) || child.text.trim())
    return children.length === 1 && children[0] === jsx ? element : undefined
  }
  /** @param {DisplayOwner} owner @param {string} text */
  function moveDeclaration(owner, text) {
    const declarations = moved.get(owner) ?? []
    declarations.push('const ' + text)
    moved.set(owner, declarations)
  }
  /** @param {ts.VariableDeclaration} declaration @param {Map<DisplayOwner, string>} replacements
   * @param {DisplayOwner | undefined} owner */
  function replaceLocalDeclaration(declaration, replacements, owner) {
    const text = owner && replacements.get(owner)
    if (text === undefined) throw Error('DISPLAY_MAP_OWNER_CHANGED:' + file)
    edits.push({ start: declaration.getStart(tree), end: declaration.end, text })
  }
  for (const declaration of nodes.filter(ts.isVariableDeclaration)) {
    if (!ts.isIdentifier(declaration.name) || !declaration.initializer || !(declaration.parent.flags & ts.NodeFlags.Const)) continue
    const object = unwrap(declaration.initializer)
    if (!ts.isObjectLiteralExpression(object) || !object.properties.length) continue
    const literals = object.properties.filter(stringAssignment)
    if (literals.length !== object.properties.length) continue
    const items = literals.map(p => translatable(p.initializer)).filter(item => item !== undefined)
    if (!items.length) continue
    const symbol = checker.getSymbolAtLocation(declaration.name), references = nodes.filter(n => ts.isIdentifier(n) && n !== declaration.name && symbolOf(n) === symbol)
    const targets = references.map(node => {
      const access = node.parent, entries = objectEntries(node)
      return ts.isElementAccessExpression(access) && access.expression === node && displayed(access) ? component(node)
        : entries ? mapOwner(entries) : undefined
    })
    if (!targets.length || !targets.every(owner => owner !== undefined)) {
      skipped.push({ name: declaration.name.text, line: tree.getLineAndCharacterOfPosition(declaration.getStart(tree)).line + 1, reason: 'not-exclusively-live-display-lookups' }); continue
    }
    const owners = new Set(targets)
    const statement = declaration.parent.parent
    const moduleLevel = ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent)
    const localOwner = component(declaration)
    if (moduleLevel ? statement.declarationList.declarations.length !== 1 || statement.modifiers?.length
      : !localOwner || owners.size !== 1 || !owners.has(localOwner)) continue
    const name = declaration.name.text
    const replacements = new Map([...owners].map(owner => [owner,
      translated(source.slice(declaration.getStart(tree), declaration.end), declaration.getStart(tree), items, owner, name)]))
    if (moduleLevel) {
      edits.push({ start: statement.getStart(tree), end: statement.end, text: '' })
      for (const [owner, text] of replacements) moveDeclaration(owner, text)
    } else replaceLocalDeclaration(declaration, replacements, localOwner)
  }
  for (const declaration of nodes.filter(ts.isVariableDeclaration)) {
    if (!ts.isIdentifier(declaration.name) || !declaration.initializer || !(declaration.parent.flags & ts.NodeFlags.Const)) continue
    const items = tupleItems(unwrap(declaration.initializer))
    if (!items.length) continue
    const symbol = checker.getSymbolAtLocation(declaration.name), references = nodes.filter(n => ts.isIdentifier(n) && n !== declaration.name && symbolOf(n) === symbol)
    const targets = references.map(mapOwner), statement = declaration.parent.parent
    if (!targets.length || !targets.every(owner => owner !== undefined)) continue
    const owners = new Set(targets)
    const moduleLevel = ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent), localOwner = component(declaration)
    if (moduleLevel ? statement.declarationList.declarations.length !== 1 || statement.modifiers?.length
      : !localOwner || owners.size !== 1 || !owners.has(localOwner)) continue
    if (moduleLevel && !stableModuleTuple(unwrap(declaration.initializer))) continue
    const name = declaration.name.text
    const replacements = new Map([...owners].map(owner => [owner,
      translated(source.slice(declaration.getStart(tree), declaration.end), declaration.getStart(tree), items, owner, name)]))
    if (moduleLevel) {
      edits.push({ start: statement.getStart(tree), end: statement.end, text: '' })
      for (const [owner, text] of replacements) moveDeclaration(owner, text)
    } else replaceLocalDeclaration(declaration, replacements, localOwner)
  }
  for (const object of nodes.filter(ts.isObjectLiteralExpression)) {
    const literals = object.properties.filter(stringAssignment)
    if (!literals.length || literals.length !== object.properties.length) continue
    /** @type {ts.Node} */
    let root = object
    while (transparent(root.parent)) root = root.parent
    const access = root.parent, owner = component(access)
    if (!owner || !ts.isElementAccessExpression(access) || access.expression !== root || !displayed(access)) continue
    const items = literals.map(p => translatable(p.initializer)).filter(item => item !== undefined)
    if (items.length) edits.push({ start: object.getStart(tree), end: object.end,
      text: translated(source.slice(object.getStart(tree), object.end), object.getStart(tree), items, owner, 'inline-display-map') })
  }
  for (const declaration of nodes.filter(ts.isVariableDeclaration)) {
    if (!ts.isIdentifier(declaration.name) || !declaration.initializer || !(declaration.parent.flags & ts.NodeFlags.Const)) continue
    const array = unwrap(declaration.initializer)
    if (!recordArray(array)) continue
    const symbol = checker.getSymbolAtLocation(declaration.name), references = nodes.filter(n => ts.isIdentifier(n) && n !== declaration.name && symbolOf(n) === symbol)
    const reads = references.map(recordMapRead)
    if (!reads.length || !reads.every(read => read !== undefined)) continue
    const items = recordItems(array, reads)
    if (!items.length) continue
    const owners = new Set(reads.map(read => read.owner)), statement = declaration.parent.parent
    const moduleLevel = ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent), localOwner = component(declaration)
    if (moduleLevel ? statement.declarationList.declarations.length !== 1 || statement.modifiers?.length
      || !array.elements.every(row => row.properties.every(p => stableBinding(p.initializer)))
      : !localOwner || owners.size !== 1 || !owners.has(localOwner)) continue
    const name = declaration.name.text
    const replacements = new Map([...owners].map(owner => [owner,
      translated(source.slice(declaration.getStart(tree), declaration.end), declaration.getStart(tree), items, owner, name)]))
    if (moduleLevel) {
      edits.push({ start: statement.getStart(tree), end: statement.end, text: '' })
      for (const [owner, text] of replacements) moveDeclaration(owner, text)
    } else replaceLocalDeclaration(declaration, replacements, localOwner)
  }
  for (const array of nodes.filter(ts.isArrayLiteralExpression)) {
    const owner = mapOwner(array), items = tupleItems(array)
    if (owner && items.length) edits.push({ start: array.getStart(tree), end: array.end,
      text: translated(source.slice(array.getStart(tree), array.end), array.getStart(tree), items, owner, 'inline-display-tuples') })
    if (recordArray(array)) {
      const read = recordMapRead(array)
      if (read) {
        const recordLabels = recordItems(array, [read])
        if (recordLabels.length) edits.push({ start: array.getStart(tree), end: array.end,
          text: translated(source.slice(array.getStart(tree), array.end), array.getStart(tree), recordLabels, read.owner, 'inline-display-records') })
      }
    }
    if (array.elements.length && array.elements.every(ts.isStringLiteralLike)) {
      const property = array.parent, call = property.parent, owner = component(array)
      if (!owner || !ts.isPropertyAccessExpression(property) || property.expression !== array || property.name.text !== 'map'
        || !ts.isCallExpression(call) || call.arguments.length !== 1 || !displayed(call)) continue
      const callback = call.arguments[0]
      if (!ts.isArrowFunction(callback)) continue
      const parameter = callback.parameters[0]
      if (!parameter || callback.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword) || callback.parameters.length > 2
        || !ts.isIdentifier(parameter.name) || parameter.initializer || parameter.type || parameter.dotDotDotToken) continue
      const symbol = checker.getSymbolAtLocation(parameter.name), references = nodes.filter(n => ts.isIdentifier(n) && n !== parameter.name && symbolOf(n) === symbol)
      if (references.some(n => ts.isBinaryExpression(n.parent) && n.parent.left === n && isAssignment(n.parent.operatorToken.kind)
        || (ts.isPostfixUnaryExpression(n.parent) || ts.isPrefixUnaryExpression(n.parent))
          && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(n.parent.operator))) continue
      const reads = references.map(node => ({ node, option: implicitOption(node) })).filter(r => displayed(r.node) || r.option)
      const items = array.elements.map(translatable)
      if (!reads.length || !items.every(item => item !== undefined)) continue
      const label = unique('sfDisplayLabel')
      if (!hooks.has(owner)) hooks.set(owner, unique('sfDisplayCopy'))
      const values = items.map(({ node, occurrence, key }) => {
        bindings.push({ key, line: occurrence.line, name: 'inline-fixed-options' })
        return '[' + node.getText(tree) + ',' + hooks.get(owner) + '.text(' + JSON.stringify(key) + ')] as const'
      })
      edits.push({ start: array.getStart(tree), end: array.end, text: '[' + values.join(',') + ']' })
      const tupleParameter = '[' + parameter.name.text + ',' + label + ']'
      edits.push({ start: parameter.name.getStart(tree), end: parameter.name.end,
        text: callback.getStart(tree) === parameter.getStart(tree) ? '(' + tupleParameter + ')' : tupleParameter })
      const options = new Set()
      for (const read of reads) {
        edits.push({ start: read.node.getStart(tree), end: read.node.end, text: label })
        if (read.option) options.add(read.option)
      }
      for (const option of options) edits.push({ start: option.openingElement.end - 1, end: option.openingElement.end - 1, text: ' value={' + parameter.name.text + '}' })
    }
  }
  // Local render helpers may receive captions alongside field IDs and values.
  // Prove each caption parameter has only direct JSX display reads, and every
  // helper reference is an inline render call. Never translate its other args.
  for (const declaration of nodes.filter(n => ts.isVariableDeclaration(n) || ts.isFunctionDeclaration(n))) {
    if (!declaration.name || !ts.isIdentifier(declaration.name) || !/^[a-z]/.test(declaration.name.text)) continue
    const isFunction = ts.isFunctionDeclaration(declaration)
    if (!isFunction && (!declaration.initializer || !(declaration.parent.flags & ts.NodeFlags.Const))) continue
    const helper = isFunction ? declaration : declaration.initializer && unwrap(declaration.initializer), owner = component(declaration)
    const statement = isFunction ? declaration : declaration.parent.parent
    if (!owner && (!ts.isSourceFile(statement.parent)
      || 'modifiers' in statement && Array.isArray(statement.modifiers) && statement.modifiers.length)) continue
    if (!helper || !(ts.isArrowFunction(helper) || ts.isFunctionExpression(helper) || ts.isFunctionDeclaration(helper)) || !helper.body
      || ts.isFunctionExpression(helper) && helper.name || 'asteriskToken' in helper && helper.asteriskToken
      || helper.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)
      || helper.parameters.some(p => !ts.isIdentifier(p.name) || p.dotDotDotToken || p.initializer)) continue
    /** @type {ts.Node[]} */
    const helperNodes = []
    /** @param {ts.Node} node */
    function scan(node) { helperNodes.push(node); ts.forEachChild(node, scan) }
    scan(helper.body)
    if (helperNodes.some(n => ts.isIdentifier(n) && ['arguments', 'eval'].includes(n.text))) continue
    const symbol = checker.getSymbolAtLocation(declaration.name)
    const references = nodes.filter(n => ts.isIdentifier(n) && n !== declaration.name && symbolOf(n) === symbol)
    const calls = references.map(n => n.parent)
    if (!calls.length || !calls.every(ts.isCallExpression)) continue
    const callOwners = calls.map(component)
    if (calls.some((call, index) => call.expression !== references[index]
      || call.questionDotToken || call.arguments.some(ts.isSpreadElement) || !displayed(call) || !callOwners[index]
      || owner && callOwners[index] !== owner)) continue
    for (const [index, parameter] of helper.parameters.entries()) {
      if (!ts.isIdentifier(parameter.name)) continue
      const parameterSymbol = checker.getSymbolAtLocation(parameter.name)
      const reads = helperNodes.filter(n => ts.isIdentifier(n) && symbolOf(n) === parameterSymbol)
      /** @param {ts.Node} node */
      const directDisplay = node => {
        let current = node
        while (ts.isParenthesizedExpression(current.parent) || ts.isNonNullExpression(current.parent)) current = current.parent
        return ts.isJsxExpression(current.parent) && displayed(current)
      }
      if (!reads.length || !reads.every(directDisplay)) continue
      for (const [callIndex, call] of calls.entries()) {
        const callOwner = callOwners[callIndex]
        const argument = call.arguments[index], item = argument && ts.isStringLiteralLike(argument) ? translatable(argument) : undefined
        if (!callOwner || !item || edits.some(e => e.start <= argument.getStart(tree) && e.end >= argument.end)) continue
        edits.push({ start: argument.getStart(tree), end: argument.end,
          text: translated(argument.getText(tree), argument.getStart(tree), [item], callOwner, 'render-helper:' + declaration.name.text + ':' + parameter.name.text) })
      }
    }
  }
  // An already-bound complete message can still contain fixed scalar text in
  // a parameter (for example a ternary status caption). Prove the actual
  // imported message/display consumer, and keep this within the live render.
  // Templates retain their original ToString conversion and parameter order.
  /** @type {ScalarItem[]} */
  const scalar = []
  for (const node of nodes) {
    if (!(ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) || !displayed(node)) continue
    const occurrence = bySpan.get(node.getStart(tree) + ':' + node.end), owner = component(node)
    const key = sourceKey(occurrence)
    if (!owner || !occurrence || !key || !occurrence.kind || !['string', 'template'].includes(occurrence.kind)
      || occurrence.binding?.startsWith('bound-')
      || edits.some(e => e.start < node.end && e.end > node.getStart(tree))) continue
    if (!occurrence.params || occurrence.params.length !== (occurrence.paramLocations?.length ?? 0)) throw Error('DISPLAY_SCALAR_PARAMETERS_MISSING')
    if (!hooks.has(owner)) hooks.set(owner, unique('sfDisplayCopy'))
    scalar.push({ node, occurrence, owner, key })
  }
  scalar.sort((a, b) => a.node.getStart(tree) - b.node.getStart(tree) || b.node.end - a.node.end)
  /** @param {number} start @param {number} end @param {ScalarItem} exclude @returns {string} */
  function scalarSlice(start, end, exclude) {
    const children = scalar.filter(item => item !== exclude && item.node.getStart(tree) >= start && item.node.end <= end)
      .filter((item, index, list) => !list.slice(0, index).some(parent => parent.node.end >= item.node.end))
    let text = source.slice(start, end)
    for (const item of children.reverse()) {
      const at = item.node.getStart(tree) - start
      text = text.slice(0, at) + scalarText(item) + text.slice(item.node.end - start)
    }
    return text
  }
  /** @param {ScalarItem} item @returns {string} */
  function scalarText(item) {
    bindings.push({ key: item.key, line: item.occurrence.line, name: 'inline-display-scalar' })
    const params = (item.occurrence.paramLocations ?? []).map((p, index) =>
      'p' + index + ': (`${(' + scalarSlice(p.start, p.end, item) + ')}`)')
    return hooks.get(item.owner) + '.text(' + JSON.stringify(item.key) + (params.length ? ', {' + params.join(', ') + '}' : '') + ')'
  }
  for (const item of scalar.filter((item, index, list) => !list.slice(0, index).some(parent => parent.node.end >= item.node.end))) {
    edits.push({ start: item.node.getStart(tree), end: item.node.end, text: scalarText(item) })
  }
  if (!bindings.length) return { source, bindings, skipped }
  for (const [owner, reader] of hooks) edits.push({ start: owner.body.getStart(tree) + 1, end: owner.body.getStart(tree) + 1,
    text: '\n const ' + reader + '=' + hookName + '()\n' + (moved.get(owner) ?? []).join('\n') + '\n' })
  const module = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-react')
  const first = tree.statements.find(n => !ts.isExpressionStatement(n) || !ts.isStringLiteral(n.expression))
  edits.push({ start: first?.getFullStart() ?? 0, end: first?.getFullStart() ?? 0,
    text: 'import { useProjectCopy as ' + hookName + ' } from ' + JSON.stringify(module.startsWith('.') ? module : './' + module) + '\n' })
  for (const edit of edits.sort((a, b) => b.start - a.start)) source = source.slice(0, edit.start) + edit.text + source.slice(edit.end)
  const verifiedTree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  if (!('parseDiagnostics' in verifiedTree) || !Array.isArray(verifiedTree.parseDiagnostics) || verifiedTree.parseDiagnostics.length) {
    throw Error('DISPLAY_MAP_GENERATED_SYNTAX:' + file)
  }
  return { source, bindings, skipped }
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), args = process.argv.slice(2), write = args.includes('--write')
  const files = execFileSync('git', ['ls-files', '-z', 'src/pages', 'src/components'], { cwd: root, encoding: 'utf8' }).split('\0').filter(f => f.endsWith('.tsx'))
  const sources = new Map(files.map(f => [f, fs.readFileSync(path.join(root, f), 'utf8')])), hashes = new Map([...sources].map(([f, s]) => [f, sha(s)]))
  const tableBytes = fs.readFileSync(path.join(root, 'i18n/translations.json'))
  /** @type {import('./translation-table.mjs').TranslationTable} */
  const table = JSON.parse(tableBytes.toString('utf8'))
  const master = new Map(projectResourceRows(table).map(r => [r.key, r]))
  /** @type {Map<string, import('./check-changed-source.mjs').Review[]>} */
  const reviews = new Map()
  for (const r of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    if (hashes.get(r.file) !== r.contentHash || !r.evidence.every(e => sha(fs.readFileSync(path.join(root, e.path))) === e.sha256)) continue
    const matches = reviews.get(r.file) ?? []
    matches.push(r)
    reviews.set(r.file, matches)
  }
  const result = collectRepositorySource({ table, includeEnglish: true, reviews, readFile: f => sources.get(f),
    files: [...sources].map(([f, source]) => ({ path: f, area: 'application', status: 'text-scanned', sha256: hashes.get(f), han: findHan(source) })) })
  const report = [], plans = []
  for (const file of result.indexed) {
    const before = sources.get(file.path)
    if (before === undefined) throw Error('DISPLAY_MAP_SOURCE_MISSING:' + file.path)
    const translated = translatableSourceOccurrences(file.occurrences, master)
    const next = bindProjectDisplayMaps(file.path, before, translated)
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
