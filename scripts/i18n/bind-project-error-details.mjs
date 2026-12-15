import path from 'node:path'
import ts from 'typescript'
import { collectProjectCopyBindings, createSourceSymbolChecker } from './project-copy-bindings.mjs'
import { isNativeParserDiagnosticSink } from './bind-project-forwarded-errors.mjs'

const unwrap = node => {
  while (node && ts.isParenthesizedExpression(node)) node = node.expression
  return node
}
const pathPattern = /^@(?:\[@\]|\[(?:\d+|[A-Za-z_]\w*)\]|\.[A-Za-z_]\w*)*$/

/** Follow only diagnostic parameters whose complete uses end in a native
 * error or reviewed parser label. Comparisons, string methods, object/array escapes,
 * returns and unknown calls disqualify the parameter and its predecessors. */
export function bindProjectErrorDetails(file, source, occurrences, options = {}) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  if (tree.parseDiagnostics.length) throw Error('I18N_ERROR_DETAIL_SOURCE_SYNTAX')
  const nativeBindings = collectProjectCopyBindings(tree)
  const errorBindings = new Map(nativeBindings.filter(b => b.kind === 'project-copy-error').map(b => [b.start, b]))
  const textBindings = new Map(nativeBindings.filter(b => b.kind === 'project-copy-value').map(b => [b.start, b]))
  if (!errorBindings.size && !textBindings.size && !source.includes('ProjectCopyDiagnosticError')
    && !source.includes('open-contract-parse') && !options.resolveSink) return { source, bindings: [], helpers: [], paths: 0 }
  const checker = createSourceSymbolChecker(tree), candidates = new Map(), functions = new Map(), names = new Set(), ids = []
  const positions = new Map(occurrences.filter(o => ['string', 'template'].includes(o.kind) && /requires-/.test(o.binding)
    && (o.lookupKey || o.references?.length === 1 && o.references[0][0] === 'domain:project-source')).map(o => [o.start + ':' + o.end, o]))
  function inventory(node) {
    if (ts.isIdentifier(node)) { names.add(node.text); ids.push(node) }
    const callable = ts.isFunctionDeclaration(node) && node.name && node.body && !node.asteriskToken ? { node, name: node.name }
      : ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.parent.flags & ts.NodeFlags.Const
        && node.initializer && ts.isArrowFunction(node.initializer)
        && !node.initializer.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword) ? { node: node.initializer, name: node.name } : undefined
    if (callable) {
      const fn = { ...callable, parameters: [] }
      functions.set(checker.getSymbolAtLocation(fn.name), fn)
      for (let index = 0; index < fn.node.parameters.length; index++) {
        const p = fn.node.parameters[index]
        if (!ts.isIdentifier(p.name) || p.type?.kind !== ts.SyntaxKind.StringKeyword || p.initializer || p.dotDotDotToken || p.questionToken) continue
        const item = { fn, index, node: p, refs: [], edges: [], invalid: false, seed: null }
        candidates.set(checker.getSymbolAtLocation(p.name), item)
        fn.parameters[index] = item
      }
    }
    ts.forEachChild(node, inventory)
  }
  inventory(tree)
  // Existing generated errors coerce their diagnostic parameters in an IIFE.
  // Admit only that exact, already-bound scaffold; an arbitrary arrow call is
  // never a diagnostic sink. Keep the identity through the original capture.
  const inlineTerminals = new Map()
  function importedProjectValue(node, name) {
    if (!ts.isIdentifier(node)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => {
      if (!ts.isImportSpecifier(declaration) || declaration.isTypeOnly || (declaration.propertyName ?? declaration.name).text !== name) return false
      const statement = declaration.parent.parent.parent
      if (statement.importClause.isTypeOnly || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const specifier = statement.moduleSpecifier.text, resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
        : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
      return resolved.replace(/\.tsx?$/, '') === 'src/i18n/project-copy-value'
    }) ?? false
  }
  const resolveSink = (call, argument) => isNativeParserDiagnosticSink(call, argument, checker)
    || options.resolveSink?.(call, argument, checker)
  function inlineErrors(node) {
    if (ts.isCallExpression(node)) {
      const arrow = unwrap(node.expression)
      let sinkArgument = node
      while (ts.isParenthesizedExpression(sinkArgument.parent)) sinkArgument = sinkArgument.parent
      const nativeText = ts.isArrowFunction(arrow) && ts.isNewExpression(arrow.body)
        && textBindings.get(arrow.body.getStart(tree)) && resolveSink(sinkArgument.parent, sinkArgument)
      if (ts.isArrowFunction(arrow) && !arrow.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)
        && ts.isNewExpression(arrow.body) && (errorBindings.has(arrow.body.getStart(tree)) || nativeText)
        && arrow.parameters.length === node.arguments.length && !node.arguments.some(ts.isSpreadElement)) {
        const binding = errorBindings.get(arrow.body.getStart(tree)) ?? textBindings.get(arrow.body.getStart(tree)), args = arrow.body.arguments
        if (args?.length === 3 && ts.isTemplateExpression(args[1]) && ts.isObjectLiteralExpression(args[2])
          && binding.parameterNames.length === arrow.parameters.length
          && args[1].templateSpans.length === arrow.parameters.length && args[2].properties.length === arrow.parameters.length) {
          const entries = arrow.parameters.map((p, i) => {
            const argument = unwrap(node.arguments[i]), span = args[1].templateSpans[i], property = args[2].properties[i]
            const expression = ts.isTemplateExpression(argument) && !argument.head.text
              && argument.templateSpans.length === 1 && !argument.templateSpans[0].literal.text
              ? unwrap(argument.templateSpans[0].expression)
              : ts.isCallExpression(argument) && importedProjectValue(argument.expression, 'captureProjectCopyParameter')
                && argument.arguments.length === 1 && !argument.arguments.some(ts.isSpreadElement) ? unwrap(argument.arguments[0]) : undefined
            if (!expression || !ts.isIdentifier(p.name) || p.initializer || p.dotDotDotToken || p.questionToken
              || !ts.isIdentifier(unwrap(span.expression))
              || checker.getSymbolAtLocation(unwrap(span.expression)) !== checker.getSymbolAtLocation(p.name)
              || !ts.isPropertyAssignment(property) || property.name.text !== binding.parameterNames[i]
              || !ts.isIdentifier(unwrap(property.initializer))
              || checker.getSymbolAtLocation(unwrap(property.initializer)) !== checker.getSymbolAtLocation(p.name)) return undefined
            return { expression, argument }
          })
          if (entries.every(Boolean)) for (const entry of entries) inlineTerminals.set(entry.expression, entry)
        }
      }
    }
    ts.forEachChild(node, inlineErrors)
  }
  inlineErrors(tree)
  function diagnosticConstructor(node) {
    if (!ts.isIdentifier(node)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => {
      if (!ts.isImportSpecifier(declaration) || declaration.isTypeOnly || (declaration.propertyName ?? declaration.name).text !== 'ProjectCopyDiagnosticError') return false
      const statement = declaration.parent.parent.parent
      if (statement.importClause.isTypeOnly || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const specifier = statement.moduleSpecifier.text, resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
        : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
      return resolved.replace(/\.tsx?$/, '') === 'src/i18n/project-copy-value'
    }) ?? false
  }
  // A value reference does not change a function declaration's body. Only
  // direct, statically resolved calls are rewritten; unknown callers retain
  // their original inputs. Rebinding the declaration invalidates that proof.
  function rebindsFunction(id) {
    let current = id
    for (let parent = id.parent; parent; current = parent, parent = parent.parent) {
      if (ts.isParenthesizedExpression(parent) || ts.isNonNullExpression(parent)
        || ts.isAsExpression(parent) || ts.isSatisfiesExpression(parent)
        || ts.isArrayLiteralExpression(parent) || ts.isObjectLiteralExpression(parent)
        || ts.isShorthandPropertyAssignment(parent) || ts.isSpreadElement(parent)
        || ts.isPropertyAssignment(parent) && parent.initializer === current) continue
      return ts.isBinaryExpression(parent) && ts.isAssignmentOperator(parent.operatorToken.kind) && parent.left === current
        || (ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent))
          && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(parent.operator)
        || ts.isDeleteExpression(parent)
    }
    return false
  }
  if (ids.some(id => id.text === 'eval' && ts.isCallExpression(id.parent) && id.parent.expression === id)) {
    return { source, bindings: [], helpers: [], paths: 0 }
  }
  for (const id of ids) {
    const symbol = ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id
      ? checker.getShorthandAssignmentValueSymbol(id.parent) : checker.getSymbolAtLocation(id)
    const item = candidates.get(symbol)
    if (item && id !== item.node.name) item.refs.push(id)
    const fn = functions.get(symbol)
    if (fn && id !== fn.name && rebindsFunction(id)) fn.escapes = true
    if (['arguments', 'eval'].includes(id.text)) {
      for (const fn of functions.values()) if (id.getStart(tree) >= fn.node.body.pos && id.end <= fn.node.body.end) fn.escapes = true
    }
  }
  function target(expression) {
    while (ts.isParenthesizedExpression(expression.parent)) expression = expression.parent
    const call = expression.parent
    if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.arguments.some(ts.isSpreadElement)) return undefined
    const at = call.arguments.indexOf(expression)
    return at < 0 ? undefined : functions.get(checker.getSymbolAtLocation(call.expression))?.parameters[at]
  }
  function frame(node) {
    if (positions.has(node.getStart(tree) + ':' + node.end)) return true
    return ts.isTemplateExpression(node) && pathPattern.test([node.head.text, ...node.templateSpans.map(s => s.literal.text)].join('@'))
  }
  for (const item of candidates.values()) {
    if (item.fn.escapes) { item.invalid = true; continue }
    const statements = ts.isBlock(item.fn.node.body) ? item.fn.node.body.statements : []
    if (item.fn.node.parameters.length !== 1 || statements.length !== 1 || !ts.isThrowStatement(statements[0]) || item.refs.length !== 1) continue
    const call = unwrap(statements[0].expression)
    if (ts.isNewExpression(call) && diagnosticConstructor(call.expression) && call.arguments?.length === 1
      && unwrap(call.arguments[0]) === item.refs[0]) {
      item.seed = call.arguments[0]
      continue
    }
    if (!ts.isCallExpression(call) || call.arguments.length !== 1) continue
    const arrow = unwrap(call.expression), arg = unwrap(call.arguments[0])
    if (!ts.isArrowFunction(arrow) || arrow.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)
      || arrow.parameters.length !== 1 || !ts.isIdentifier(arrow.parameters[0].name)
      || !ts.isNewExpression(arrow.body) || !errorBindings.has(arrow.body.getStart(tree))
      || !ts.isTemplateExpression(arg) || arg.head.text || arg.templateSpans.length !== 1 || arg.templateSpans[0].literal.text
      || unwrap(arg.templateSpans[0].expression) !== item.refs[0]) continue
    const binding = errorBindings.get(arrow.body.getStart(tree)) ?? textBindings.get(arrow.body.getStart(tree)), args = arrow.body.arguments, parameter = arrow.parameters[0].name
    if (binding.parameterNames.length !== 1 || args?.length !== 3 || !ts.isTemplateExpression(args[1]) || args[1].templateSpans.length !== 1
      || checker.getSymbolAtLocation(unwrap(args[1].templateSpans[0].expression)) !== checker.getSymbolAtLocation(parameter)
      || !ts.isObjectLiteralExpression(args[2]) || args[2].properties.length !== 1) continue
    const property = args[2].properties[0]
    if (!ts.isPropertyAssignment(property) || checker.getSymbolAtLocation(unwrap(property.initializer)) !== checker.getSymbolAtLocation(parameter)) continue
    item.seed = arg
  }
  for (const item of candidates.values()) {
    if (item.invalid) continue
    if (item.seed) continue
    if (!item.refs.length) item.invalid = true
    for (let ref of item.refs) {
      while (ts.isParenthesizedExpression(ref.parent)) ref = ref.parent
      let expression = ref
      const directInline = inlineTerminals.get(unwrap(expression))
      if (directInline) {
        item.terminal = true
        ;(item.inline ??= new Set()).add(directInline)
        continue
      }
      if (ts.isTemplateSpan(ref.parent) && ref.parent.expression === ref) {
        expression = ref.parent.parent
        if (!frame(expression)) { item.invalid = true; continue }
      }
      const framedInline = inlineTerminals.get(unwrap(expression))
      if (framedInline) {
        item.terminal = true
        ;(item.inline ??= new Set()).add(framedInline)
        continue
      }
      if (resolveSink(expression.parent, expression)) {
        item.terminal = true
        continue
      }
      const next = target(expression)
      if (!next) item.invalid = true
      else item.edges.push(next)
    }
  }
  const safe = new Set([...candidates.values()].filter(p => !p.invalid))
  let changed
  do {
    changed = false
    for (const item of safe) if (item.edges.some(next => !safe.has(next))) { safe.delete(item); changed = true }
  } while (changed)
  const reachesError = new Set([...safe].filter(p => p.seed || p.terminal))
  do {
    changed = false
    for (const item of safe) if (!reachesError.has(item) && item.edges.some(next => reachesError.has(next))) { reachesError.add(item); changed = true }
  } while (changed)
  for (const item of safe) if (!reachesError.has(item)) safe.delete(item)
  // A disconnected loop must not let a predecessor escape the proven closure.
  do {
    changed = false
    for (const item of safe) if (item.edges.some(next => !safe.has(next))) { safe.delete(item); changed = true }
  } while (changed)
  if (!safe.size) return { source, bindings: [], helpers: [], paths: 0 }
  const unique = base => { let name = base; for (let n = 2; names.has(name); n++) name = base + n; names.add(name); return name }
  const ctor = unique('SfProjectCopyText'), capture = unique('sfCopyParameter'), pathFn = unique('sfCopyPath'), fragment = unique('SfProjectCopyFragment')
  const edits = [], bindings = [], rendered = new Map()
  const slice = node => source.slice(node.getStart(tree), node.end)
  const captured = node => capture + '(' + ((ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.CommaToken)
    || ts.isCommaListExpression(node) ? '(' + slice(node) + ')' : slice(node)) + ')'
  let paths = 0
  function render(node) {
    const id = node.getStart(tree) + ':' + node.end
    if (rendered.has(id)) return rendered.get(id)
    const occurrence = positions.get(id)
    if (occurrence) {
      const key = occurrence.lookupKey || occurrence.references[0][1]
      const params = occurrence.paramLocations ?? []
      if (params.length !== occurrence.params.length) throw Error('I18N_ERROR_DETAIL_PARAMETERS')
      const names = params.map((_, i) => unique('sfDetailP' + i))
      let legacy = slice(node)
      for (let i = params.length - 1; i >= 0; i--) legacy = legacy.slice(0, params[i].start - node.getStart(tree)) + names[i] + legacy.slice(params[i].end - node.getStart(tree))
      const values = ts.isTemplateExpression(node) ? node.templateSpans.map(s => captured(s.expression)) : []
      const expression = params.length ? '((' + names.join(',') + ')=>new ' + ctor + '(' + JSON.stringify(key) + ',' + legacy + ',{'
        + names.map((name, i) => 'p' + i + ':' + name).join(',') + '}))(' + values.join(',') + ')'
        : 'new ' + ctor + '(' + JSON.stringify(key) + ',' + legacy + ')'
      bindings.push({ key, line: occurrence.line, kind: occurrence.kind })
      rendered.set(id, expression)
      return expression
    }
    if (ts.isTemplateExpression(node) && pathPattern.test([node.head.text, ...node.templateSpans.map(s => s.literal.text)].join('@'))) {
      paths++
      const value = pathFn + '(' + JSON.stringify([node.head.text, ...node.templateSpans.map(s => s.literal.text)]) + ',['
        + node.templateSpans.map(s => captured(s.expression)).join(',') + '])'
      rendered.set(id, value)
      return value
    }
    return slice(node)
  }
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const fn = functions.get(checker.getSymbolAtLocation(node.expression))
      if (fn && !node.arguments.some(ts.isSpreadElement)) for (let i = 0; i < node.arguments.length; i++) if (safe.has(fn.parameters[i])) {
        const arg = unwrap(node.arguments[i])
        if (!positions.has(arg.getStart(tree) + ':' + arg.end) && !ts.isTemplateExpression(arg)) continue
        const value = render(arg)
        if (value !== slice(arg)) edits.push({ start: arg.getStart(tree), end: arg.end, text: value })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  if (!bindings.length) return { source, bindings: [], helpers: [], paths: 0 }
  for (const item of safe) {
    edits.push({ start: item.node.type.getStart(tree), end: item.node.type.end, text: 'string | ' + fragment })
    if (item.seed) edits.push({ start: item.seed.getStart(tree), end: item.seed.end, text: capture + '(' + slice(item.refs[0]) + ')' })
  }
  const capturedInline = new Set([...safe].flatMap(item => [...(item.inline ?? [])]))
  for (const entry of capturedInline) {
    const value = render(entry.expression)
    const captureName = ts.isCallExpression(entry.argument)
      && importedProjectValue(entry.argument.expression, 'captureProjectCopyParameter')
      ? slice(entry.argument.expression) : capture
    edits.push({ start: entry.argument.getStart(tree), end: entry.argument.end,
      text: captureName + '(' + (ts.isCommaListExpression(entry.expression)
        || ts.isBinaryExpression(entry.expression) && entry.expression.operatorToken.kind === ts.SyntaxKind.CommaToken ? '(' + value + ')' : value) + ')' })
  }
  edits.sort((a, b) => b.start - a.start)
  for (let i = 1; i < edits.length; i++) if (edits[i].end > edits[i - 1].start) throw Error('I18N_ERROR_DETAIL_OVERLAPPING_EDITS')
  let output = source
  for (const edit of edits) output = output.slice(0, edit.start) + edit.text + output.slice(edit.end)
  const relative = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-value')
  const at = tree.statements.find(s => !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression))?.getFullStart() ?? 0
  const imported = ['ProjectCopyText as ' + ctor,
    ...(edits.some(edit => edit.text.includes(capture + '(')) ? ['captureProjectCopyParameter as ' + capture] : []),
    ...(paths ? ['projectCopyPath as ' + pathFn] : []), 'type ProjectCopyFragment as ' + fragment]
  output = output.slice(0, at) + 'import { ' + imported.join(', ') + ' } from ' + JSON.stringify(relative.startsWith('.') ? relative : './' + relative) + '\n' + output.slice(at)
  if (ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true).parseDiagnostics.length) throw Error('I18N_ERROR_DETAIL_GENERATED_SYNTAX')
  return { source: output, bindings, helpers: [...safe].map(p => ({ function: p.fn.name.text, parameter: p.node.name.text })), paths }
}
