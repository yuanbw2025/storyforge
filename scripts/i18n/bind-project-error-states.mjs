import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { collectRepositorySource } from './collect-source-text.mjs'
import { createSourceSymbolChecker } from './project-copy-bindings.mjs'
import { findHan } from './inventory.mjs'
import { parseReviews } from './check-changed-source.mjs'

/** @typedef {import('./collect-source-text.mjs').IndexedOccurrence} IndexedOccurrence */
/** @typedef {import('./check-changed-source.mjs').Review} Review */
/** @typedef {{start: number; end: number; text: string}} FeedbackEdit */
/** @typedef {{node: ts.VariableDeclaration; initializer: ts.CallExpression; state: ts.Identifier; setter: ts.Identifier}} FeedbackDeclaration */

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const names = /^(?:error|errorMessage|errorText|loadError|saveError|validationError|failureMessage|notice|message|statusMessage)$/

/** Ephemeral feedback only: prove every getter read is display/emptiness.
 * Setters may be direct calls or a child's onNotice callback. Controlled
 * inputs, escaping values, comparisons and unbounded effects stay pending.
 * @param {string} file
 * @param {string} source
 * @param {readonly IndexedOccurrence[]} occurrences
 * @param {{noticeCallbacks?: boolean}} [options]
 */
export function bindProjectErrorStates(file, source, occurrences, { noticeCallbacks = false } = {}) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const checker = createSourceSymbolChecker(tree)
  const identifiers = new Set()
  /** @type {FeedbackDeclaration[]} */
  const declarations = []
  /** @type {ts.Node[]} */
  const allNodes = []
  /** @param {ts.Node} node */
  function scan(node) {
    allNodes.push(node)
    if (ts.isIdentifier(node)) identifiers.add(node.text)
    if (ts.isVariableDeclaration(node) && ts.isArrayBindingPattern(node.name) && node.name.elements.length === 2
      && node.initializer && ts.isCallExpression(node.initializer) && node.initializer.arguments.length === 1) {
      const [state, setter] = node.name.elements
      const [initialValue] = node.initializer.arguments
      if (ts.isBindingElement(state) && ts.isIdentifier(state.name) && names.test(state.name.text)
        && ts.isBindingElement(setter) && ts.isIdentifier(setter.name)
        && ts.isStringLiteralLike(initialValue) && initialValue.text === '') {
        declarations.push({ node, state: state.name, setter: setter.name, initializer: node.initializer })
      }
    }
    ts.forEachChild(node, scan)
  }
  scan(tree)
  /** @param {string} base */
  const unique = base => {
    let name = base
    for (let i = 2; identifiers.has(name); i++) name = base + i
    identifiers.add(name); return name
  }
  const hook = unique('useSfProjectMessageState'), preserve = unique('preserveSfProjectMessage'), textCtor = unique('SfProjectCopyText'), capture = unique('captureSfFeedbackParameter')
  /** @param {ts.ImportSpecifier} declaration */
  function importSource(declaration) {
    const statement = declaration.parent.parent.parent
    return ts.isStringLiteralLike(statement.moduleSpecifier) ? statement.moduleSpecifier.text : ''
  }
  /** @param {ts.ImportSpecifier} declaration @param {string} module */
  function fromProject(declaration, module) {
    const specifier = importSource(declaration)
    const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
      : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
    return resolved.replace(/\.tsx?$/, '') === 'src/i18n/' + module
  }
  /** @param {ts.Node} node */
  function messageHook(node) {
    if (!ts.isIdentifier(node)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => ts.isImportSpecifier(declaration)
      && !declaration.isTypeOnly && !declaration.parent.parent.isTypeOnly
      && (declaration.propertyName ?? declaration.name).text === 'useProjectMessageState'
      && fromProject(declaration, 'project-message-state')) ?? false
  }
  /** @param {ts.Node} node @param {readonly string[]} allowed */
  function reactHook(node, allowed) {
    if (!ts.isIdentifier(node)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => ts.isImportSpecifier(declaration)
      && !declaration.isTypeOnly && allowed.includes((declaration.propertyName ?? declaration.name).text)
      && importSource(declaration) === 'react') ?? false
  }
  /** @param {ts.Node} node */
  function owner(node) {
    for (let parent = node.parent; parent; parent = parent.parent) if (ts.isFunctionLike(parent)) {
      const name = parent.name && ts.isIdentifier(parent.name) ? parent.name.text
        : ts.isVariableDeclaration(parent.parent) && ts.isIdentifier(parent.parent.name) ? parent.parent.name.text : ''
      return /^[A-Z]/.test(name) && 'body' in parent && parent.body ? parent : undefined
    }
  }
  /** @param {ts.Symbol | undefined} symbol @param {ts.Node} declaration */
  function references(symbol, declaration) {
    return allNodes.filter(ts.isIdentifier).filter(node => node !== declaration
      && (ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node
        ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node)) === symbol)
  }
  /** @param {ts.Node} node */
  function projectMessageTag(node) {
    if (!ts.isIdentifier(node)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => ts.isImportSpecifier(declaration)
      && (declaration.propertyName ?? declaration.name).text === 'ProjectCopyMessage'
      && fromProject(declaration, 'project-copy-react')) ?? false
  }
  /** @param {ts.Node} node @param {ts.Node} scope */
  function displayRead(node, scope) {
    for (let parent = node.parent; parent && parent !== scope; parent = parent.parent) {
      if (ts.isCallExpression(parent) && reactHook(parent.expression, ['useMemo', 'useCallback'])) return false
    }
    let current = node
    for (let parent = current.parent; parent; current = parent, parent = parent.parent) {
      if (ts.isParenthesizedExpression(parent) || ts.isNonNullExpression(parent)) continue
      if (ts.isPrefixUnaryExpression(parent) && parent.operator === ts.SyntaxKind.ExclamationToken) return true
      if (ts.isConditionalExpression(parent)) { if (parent.condition === current) return true; continue }
      if (ts.isBinaryExpression(parent)) {
        const other = parent.left === current ? parent.right : parent.left
        if ([ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken,
          ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(parent.operatorToken.kind)) return ts.isStringLiteralLike(other) && other.text === ''
        if ([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.PlusToken].includes(parent.operatorToken.kind)) continue
        return false
      }
      if (ts.isTemplateSpan(parent)) { current = parent; continue }
      if (ts.isTemplateExpression(parent)) continue
      if (ts.isJsxExpression(parent)) {
        const target = parent.parent
        return ts.isJsxElement(target) || ts.isJsxFragment(target)
          || ts.isJsxAttribute(target) && /^(?:title|alt|aria-label|aria-description|aria-valuetext)$/.test(target.name.getText(tree))
      }
      if (ts.isPropertyAssignment(parent) && parent.initializer === current) {
        const object = parent.parent, expression = object.parent, attribute = expression?.parent
        if (ts.isObjectLiteralExpression(object) && ts.isJsxExpression(expression) && ts.isJsxAttribute(attribute)
          && attribute.name.getText(tree) === 'params' && projectMessageTag(attribute.parent.parent.tagName)) return true
      }
      return false
    }
    return false
  }
  const fixed = new Map(occurrences.filter(item => ['string', 'template'].includes(item.kind))
    .map(item => [item.start + ':' + item.end, { ...item, key: item.resourceKind === 'registered-table-alias' ? item.lookupKey
      : item.references?.length === 1 && item.references[0][0] === 'domain:project-source' ? item.references[0][1] : undefined }]))
  const nodesBySpan = new Map(allNodes.map(node => [node.getStart(tree) + ':' + node.end, node]))
  /** @type {FeedbackEdit[]} */
  const edits = []
  const states = [], callbacks = [], skipped = []
  /** @type {Map<ts.ArrayLiteralExpression, Set<string>>} */
  const dependencies = new Map()
  /** @type {Set<ts.Node>} */
  const removedReactUses = new Set()
  let usesPreserve = false, usesText = false, usesCapture = false, usesHook = false
  /** @param {ts.Node} node @returns {string} */
  function fixedOrOriginal(node) {
    const item = fixed.get(node.getStart(tree) + ':' + node.end), key = item?.key
    if (key && (ts.isStringLiteralLike(node) && node.text || ts.isTemplateExpression(node))) {
      usesText = true
      if (ts.isTemplateExpression(node)) {
        const locations = item.paramLocations ?? []
        if (locations.length !== item.params?.length) throw Error('I18N_FEEDBACK_PARAMETER_LOCATIONS_MISSING')
        const parameters = locations.map((_, index) => unique('sfFeedbackP' + index))
        let legacy = node.getText(tree)
        for (let i = locations.length - 1; i >= 0; i--) {
          const p = locations[i]
          legacy = legacy.slice(0, p.start - node.getStart(tree)) + parameters[i] + legacy.slice(p.end - node.getStart(tree))
        }
        const values = locations.map(p => {
          const expression = nodesBySpan.get(p.start + ':' + p.end)
          if (!expression) throw Error('I18N_FEEDBACK_PARAMETER_NODE_MISSING')
          return capture + '(' + fixedOrOriginal(expression) + ')'
        })
        usesCapture = true
        return '((' + parameters.join(',') + ') => new ' + textCtor + '(' + JSON.stringify(key) + ', ' + legacy
          + ', {' + parameters.map((name, index) => 'p' + index + ':' + name).join(',') + '}))(' + values.join(',') + ')'
      }
      return 'new ' + textCtor + '(' + JSON.stringify(key) + ', ' + node.getText(tree) + ')'
    }
    if (ts.isParenthesizedExpression(node)) {
      const value = fixedOrOriginal(node.expression)
      return value === node.expression.getText(tree) ? node.getText(tree) : '(' + value + ')'
    }
    if (ts.isConditionalExpression(node)) {
      const yes = fixedOrOriginal(node.whenTrue), no = fixedOrOriginal(node.whenFalse)
      return yes === node.whenTrue.getText(tree) && no === node.whenFalse.getText(tree) ? node.getText(tree)
        : node.condition.getText(tree) + ' ? ' + yes + ' : ' + no
    }
    return node.getText(tree)
  }
  /** @param {ts.Node} node */
  function argument(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'String'
      && !checker.getSymbolAtLocation(node.expression) && node.arguments.length === 1 && ts.isIdentifier(node.arguments[0])) {
      usesPreserve = true
      return preserve + '(' + node.arguments[0].getText(tree) + ', ' + node.getText(tree) + ', "string")'
    }
    if (ts.isConditionalExpression(node) && ts.isBinaryExpression(node.condition)
      && node.condition.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword && ts.isIdentifier(node.condition.left)
      && ts.isIdentifier(node.condition.right) && node.condition.right.text === 'Error' && !checker.getSymbolAtLocation(node.condition.right)
      && ts.isPropertyAccessExpression(node.whenTrue) && node.whenTrue.name.text === 'message'
      && node.whenTrue.expression.getText(tree) === node.condition.left.getText(tree)) {
      usesPreserve = true
      return preserve + '(' + node.condition.left.getText(tree) + ', ' + node.condition.getText(tree) + ' ? '
        + node.whenTrue.getText(tree) + ' : ' + fixedOrOriginal(node.whenFalse) + ')'
    }
    return fixedOrOriginal(node)
  }
  for (const { node: declaration, initializer, state, setter } of declarations) {
    const existing = messageHook(initializer.expression)
    if (!existing && !reactHook(initializer.expression, ['useState'])) continue
    const scope = owner(declaration)
    const stateSymbol = checker.getSymbolAtLocation(state), setterSymbol = checker.getSymbolAtLocation(setter)
    const reads = references(stateSymbol, state), writes = references(setterSymbol, setter)
    /** @param {ts.Identifier} node @returns {node is ts.Identifier & {parent: ts.CallExpression}} */
    const isDirectCall = node => ts.isCallExpression(node.parent) && node.parent.expression === node && node.parent.arguments.length === 1
    const direct = writes.filter(isDirectCall)
    /** @param {ts.Identifier} node */
    const onNotice = node => state.text === 'notice' && ts.isJsxExpression(node.parent) && node.parent.expression === node
      && ts.isJsxAttribute(node.parent.parent) && node.parent.parent.name.getText(tree) === 'onNotice'
    const hooks = allNodes.filter(ts.isCallExpression).filter(node => node.getStart(tree) >= (scope?.getStart(tree) ?? Infinity)
      && node.end <= (scope?.end ?? -1) && reactHook(node.expression, ['useEffect', 'useLayoutEffect', 'useMemo', 'useCallback']))
    const types = initializer.typeArguments
    let reason = types?.length && (types.length !== 1 || types[0].kind !== ts.SyntaxKind.StringKeyword) ? 'non-string-feedback-contract'
      : !scope ? 'non-component-owner' : reads.some(node => !displayRead(node, scope)) ? 'non-display-or-captured-state-read'
      : writes.some(node => !isDirectCall(node) && !onNotice(node)) ? 'escaping-setter'
        : direct.some(node => ts.isArrowFunction(node.parent.arguments[0]) || ts.isFunctionExpression(node.parent.arguments[0])) ? 'functional-setter-requires-review'
        : hooks.some(call => reactHook(call.expression, ['useEffect', 'useLayoutEffect']) && (!call.arguments[1] || !ts.isArrayLiteralExpression(call.arguments[1]))) ? 'effect-without-explicit-dependencies' : undefined
    if (!reason) for (const call of hooks) {
      const callback = call.arguments[0]
      if (!callback || !writes.some(node => node.getStart(tree) >= callback.getStart(tree) && node.end <= callback.end)) continue
      if (!call.arguments[1] || !ts.isArrayLiteralExpression(call.arguments[1])) { reason = 'setter-capture-without-explicit-dependencies'; break }
    }
    if (reason) { skipped.push({ line: tree.getLineAndCharacterOfPosition(declaration.getStart(tree)).line + 1, state: state.text, reason }); continue }
    const valueEdits = []
    for (const write of direct) {
      const value = write.parent.arguments[0], replacement = argument(value)
      if (replacement !== value.getText(tree)) valueEdits.push({ start: value.getStart(tree), end: value.end, text: replacement })
    }
    if (!valueEdits.length) continue
    edits.push(...valueEdits)
    if (!existing) {
      usesHook = true
      edits.push({ start: initializer.getStart(tree), end: initializer.end, text: hook + "('')" })
      removedReactUses.add(initializer.expression)
    }
    for (const call of hooks) {
      if (existing) continue
      const callback = call.arguments[0], array = call.arguments[1]
      if (!callback || !array || !ts.isArrayLiteralExpression(array) || !writes.some(node => node.getStart(tree) >= callback.getStart(tree) && node.end <= callback.end)) continue
      if (array.elements.some(node => ts.isIdentifier(node) && checker.getSymbolAtLocation(node) === setterSymbol)) continue
      const required = dependencies.get(array) ?? new Set()
      required.add(setter.text)
      dependencies.set(array, required)
    }
    states.push({ state: state.text, line: tree.getLineAndCharacterOfPosition(declaration.getStart(tree)).line + 1,
      setterCalls: direct.length, callbackProps: writes.length - direct.length, existingHook: existing, changedValues: valueEdits.length })
  }
  // Opt-in only after the callback graph has been reviewed to terminate at
  // ephemeral UI feedback. Every onNotice contract must explicitly accept the
  // existing ProjectUiMessage type; unrelated callbacks remain untouched.
  if (noticeCallbacks) {
    /** @param {ts.TypeNode | undefined} node */
    function messageType(node) {
      if (!node || !ts.isTypeReferenceNode(node) || !ts.isIdentifier(node.typeName)) return false
      return checker.getSymbolAtLocation(node.typeName)?.declarations?.some(declaration => ts.isImportSpecifier(declaration)
        && (declaration.propertyName ?? declaration.name).text === 'ProjectUiMessage'
        && fromProject(declaration, 'project-message-state')) ?? false
    }
    const contracts = allNodes.filter(ts.isPropertySignature).filter(node => node.name.getText(tree).replace(/^['"]|['"]$/g, '') === 'onNotice')
    /** @type {Map<ts.Symbol | undefined, boolean>} */
    const rebound = new Map()
    /** @param {ts.Symbol | undefined} symbol @param {ts.Node} declaration */
    function reassigned(symbol, declaration) {
      const prior = rebound.get(symbol)
      if (prior !== undefined) return prior
      const changed = references(symbol, declaration).some(node => {
        for (let parent = node.parent; parent && parent !== tree; parent = parent.parent) {
          if (ts.isBinaryExpression(parent) && parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
            && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment
            && parent.left.getStart(tree) <= node.getStart(tree) && parent.left.end >= node.end) return true
          if ((ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent))
            && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(parent.operator)) return true
        }
        return false
      })
      rebound.set(symbol, changed)
      return changed
    }
    const checked = contracts.length && contracts.every(node => node.type && ts.isFunctionTypeNode(node.type)
      && node.type.parameters.length === 1 && !node.type.parameters[0].dotDotDotToken
      && messageType(node.type.parameters[0].type) && node.type.type.kind === ts.SyntaxKind.VoidKeyword)
    if (checked) for (const call of allNodes.filter(ts.isCallExpression)) {
      if (!ts.isIdentifier(call.expression) || call.arguments.length !== 1 || ts.isSpreadElement(call.arguments[0])) continue
      const symbol = checker.getSymbolAtLocation(call.expression), declarations = symbol?.declarations
      if (declarations?.length !== 1 || !ts.isBindingElement(declarations[0])) continue
      const declaration = declarations[0]
      if (reassigned(symbol, declaration.name)) continue
      if ((declaration.propertyName ?? declaration.name).getText(tree) !== 'onNotice'
        || !ts.isObjectBindingPattern(declaration.parent) || !owner(declaration)) continue
      const root = declaration.parent.parent
      if (!ts.isParameter(root) && !(ts.isVariableDeclaration(root) && root.initializer && ts.isIdentifier(root.initializer))) continue
      const value = call.arguments[0], text = argument(value)
      if (text === value.getText(tree)) continue
      edits.push({ start: value.getStart(tree), end: value.end, text })
      callbacks.push({ name: call.expression.text, line: tree.getLineAndCharacterOfPosition(call.getStart(tree)).line + 1 })
    }
  }
  if (!states.length && !callbacks.length) return { source, states, callbacks, skipped }
  for (const [array, names] of dependencies) edits.push({ start: array.getStart(tree), end: array.end,
    text: '[' + [...array.elements.map(node => node.getText(tree)), ...names].join(', ') + ']' })
  // Remove a React hook import only when all references were replaced.
  for (const statement of tree.statements.filter(ts.isImportDeclaration)) {
    const clause = statement.importClause
    const bindings = clause?.namedBindings
    if (!bindings || !ts.isNamedImports(bindings)) continue
    const keep = bindings.elements.filter(specifier => {
      if ((specifier.propertyName ?? specifier.name).text !== 'useState') return true
      const refs = references(checker.getSymbolAtLocation(specifier.name), specifier.name).filter(node => node !== specifier.propertyName)
      return refs.some(node => !removedReactUses.has(node))
    })
    if (keep.length === bindings.elements.length) continue
    if (!keep.length && !clause.name) edits.push({ start: statement.getStart(tree), end: statement.end, text: '' })
    else edits.push({ start: bindings.getStart(tree), end: bindings.end, text: '{ ' + keep.map(node => node.getText(tree)).join(', ') + ' }' })
  }
  let output = source
  for (const edit of edits.sort((a, b) => b.start - a.start)) output = output.slice(0, edit.start) + edit.text + output.slice(edit.end)
  /** @param {string} module */
  const relative = module => {
    const value = path.posix.relative(path.posix.dirname(file), 'src/i18n/' + module)
    return JSON.stringify(value.startsWith('.') ? value : './' + value)
  }
  const imports = [...(usesHook ? ['useProjectMessageState as ' + hook] : []), ...(usesPreserve ? ['preserveProjectUiMessage as ' + preserve] : [])]
  const statement = (imports.length ? 'import { ' + imports.join(', ') + ' } from ' + relative('project-message-state') + '\n' : '')
    + (usesText ? 'import { ProjectCopyText as ' + textCtor + (usesCapture ? ', captureProjectCopyParameter as ' + capture : '') + ' } from ' + relative('project-copy-value') + '\n' : '')
  const first = tree.statements.find(node => !ts.isExpressionStatement(node) || !ts.isStringLiteral(node.expression))
  const at = first?.getFullStart() ?? 0
  output = output.slice(0, at) + statement + output.slice(at)
  const generatedTree = ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true)
  if (!('parseDiagnostics' in generatedTree) || !Array.isArray(generatedTree.parseDiagnostics) || generatedTree.parseDiagnostics.length) {
    throw Error('I18N_FEEDBACK_GENERATED_SYNTAX_INVALID')
  }
  return { source: output, states, callbacks, skipped }
}

function main() {
  const args = process.argv.slice(2), write = args.includes('--write'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const files = execFileSync('git', ['ls-files', '-z', 'src/pages', 'src/components'], { cwd: root, encoding: 'utf8' }).split('\0').filter(file => file.endsWith('.tsx'))
  const sources = new Map(files.map(file => [file, fs.readFileSync(path.join(root, file), 'utf8')]))
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  /** @type {Map<string, Review[]>} */
  const reviews = new Map()
  /** @param {string} file */
  const sourceText = file => {
    const value = sources.get(file)
    if (value === undefined) throw Error('I18N_FEEDBACK_SOURCE_MISSING: ' + file)
    return value
  }
  for (const review of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    if (!sources.has(review.file) || sha(sourceText(review.file)) !== review.contentHash
      || !review.evidence.every(proof => sha(fs.readFileSync(path.join(root, proof.path))) === proof.sha256)) continue
    const entries = reviews.get(review.file) ?? []
    entries.push(review)
    reviews.set(review.file, entries)
  }
  const collected = collectRepositorySource({ table, includeEnglish: true, reviews,
    files: files.map(file => ({ path: file, area: 'application', status: 'text-scanned', sha256: sha(sourceText(file)), han: findHan(sourceText(file)) })), readFile: file => sources.get(file) })
  const prepared = collected.indexed.map(file => ({ path: file.path, before: sha(sourceText(file.path)),
    ...bindProjectErrorStates(file.path, sourceText(file.path), file.occurrences) })).filter(file => file.states.length || file.skipped.length)
  const report = args.indexOf('--report')
  if (report >= 0) fs.writeFileSync(args[report + 1], JSON.stringify(prepared.map(file => ({ path: file.path, before: file.before,
    after: sha(file.source), states: file.states, skipped: file.skipped })), null, 2) + '\n', { flag: 'wx' })
  if (write) for (const file of prepared) {
    if (sha(fs.readFileSync(path.join(root, file.path))) !== file.before) throw Error('I18N_FEEDBACK_CONCURRENT_SOURCE_CHANGE')
    if (file.states.length) fs.writeFileSync(path.join(root, file.path), file.source)
  }
  console.log(JSON.stringify({ changedFiles: prepared.filter(file => file.states.length).length,
    states: prepared.reduce((n, file) => n + file.states.length, 0), skipped: prepared.reduce((n, file) => n + file.skipped.length, 0), write }))
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
