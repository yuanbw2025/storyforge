import path from 'node:path'
import ts from 'typescript'
import { createSourceSymbolChecker } from './project-copy-bindings.mjs'

// Existing domain-specific identities own their native rendering contract.
const reserved = new Set(['diagnostic', 'diagnosticPrefix', 'formatNative', 'projectCopyMessageV1', 'message', 'identity'])
const plain = node => {
  while (node && ts.isParenthesizedExpression(node)) node = node.expression
  return node
}
const isAssigned = node => {
  let current = node
  for (let p = node.parent; p; current = p, p = p.parent) {
    if (ts.isParenthesizedExpression(p) || ts.isArrayLiteralExpression(p) || ts.isObjectLiteralExpression(p)
      || ts.isShorthandPropertyAssignment(p) || ts.isSpreadElement(p)
      || ts.isPropertyAssignment(p) && p.initializer === current) continue
    return ts.isBinaryExpression(p) && ts.isAssignmentOperator(p.operatorToken.kind) && p.left === current
      || (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p))
        && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(p.operator)
      || ts.isDeleteExpression(p)
  }
  return false
}

/** A closed, mechanical subset: a native Error subclass whose message is used
 * only by super(message), optionally after an ASCII machine prefix. Nothing
 * here inspects author values, translates codes or changes validation rules. */
export function inspectTypedDiagnosticClasses(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  if (tree.parseDiagnostics.length) throw Error('I18N_TYPED_DIAGNOSTIC_SYNTAX')
  const checker = createSourceSymbolChecker(tree), identifiers = [], classes = []
  function scan(node) {
    if (ts.isIdentifier(node)) identifiers.push(node)
    if (ts.isClassDeclaration(node) && node.name) classes.push(node)
    ts.forEachChild(node, scan)
  }
  scan(tree)
  if (identifiers.some(n => n.text === 'eval' && ts.isCallExpression(n.parent) && n.parent.expression === n)) return []
  const result = []
  for (const node of classes) {
    const heritage = node.heritageClauses?.find(h => h.token === ts.SyntaxKind.ExtendsKeyword)
    if (heritage?.types.length !== 1 || !ts.isIdentifier(heritage.types[0].expression)
      || heritage.types[0].expression.text !== 'Error' || checker.getSymbolAtLocation(heritage.types[0].expression)) continue
    const constructors = node.members.filter(ts.isConstructorDeclaration), ctor = constructors[0]
    if (constructors.length !== 1 || !ctor.body || ctor.parameters.some(p => p.dotDotDotToken)
      || node.members.some(m => m.name && reserved.has(m.name.text))
      || ctor.parameters.some(p => p.modifiers?.length && reserved.has(p.name.text))) continue
    const first = ctor.body.statements[0]
    if (!first || !ts.isExpressionStatement(first) || !ts.isCallExpression(first.expression)
      || first.expression.expression.kind !== ts.SyntaxKind.SuperKeyword || first.expression.arguments.length !== 1) continue
    const argument = first.expression.arguments[0]
    let message = plain(argument), prefix
    if (ts.isTemplateExpression(argument)) {
      const last = argument.templateSpans.at(-1)
      if (last.literal.text || !/^[\x20-\x7e]+$/.test([argument.head.text, ...argument.templateSpans.slice(0, -1).map(s => s.literal.text)].join(''))
        || !argument.head.text.startsWith('[') || !argument.templateSpans.at(-2)?.literal.text.endsWith('] ')
          && !argument.head.text.endsWith('] ') || source.slice(last.expression.getStart(tree) - 2, last.expression.getStart(tree)) !== '${') continue
      message = last.expression
      prefix = source.slice(argument.getStart(tree), last.expression.getStart(tree) - 2) + '`'
    }
    if (!ts.isIdentifier(message)) continue
    const index = ctor.parameters.findIndex(p => ts.isIdentifier(p.name)
      && checker.getSymbolAtLocation(p.name) === checker.getSymbolAtLocation(message))
    const parameter = ctor.parameters[index]
    if (!parameter || parameter.type?.kind !== ts.SyntaxKind.StringKeyword || parameter.modifiers?.length
      || parameter.initializer || parameter.questionToken) continue
    const refs = identifiers.filter(id => checker.getSymbolAtLocation(id) === checker.getSymbolAtLocation(message))
    if (refs.length !== 2 || identifiers.some(id => checker.getSymbolAtLocation(id) === checker.getSymbolAtLocation(node.name) && isAssigned(id))) continue
    if (identifiers.some(id => id.text === 'arguments' && id.getStart(tree) >= ctor.body.pos && id.end <= ctor.body.end)) continue
    result.push({ file, name: node.name.text, index,
      minimum: ctor.parameters.filter(p => !p.initializer && !p.questionToken).length, maximum: ctor.parameters.length,
      exported: node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) ?? false,
      base: { start: heritage.types[0].getStart(tree), end: heritage.types[0].end },
      type: { start: parameter.type.getStart(tree), end: parameter.type.end },
      ...(prefix ? { argument: { start: argument.getStart(tree), end: argument.end, message: message.text, prefix } } : {}) })
  }
  return result
}

export function bindTypedDiagnosticClasses(file, source, specs) {
  if (!specs.length) return source
  const names = new Set(source.match(/[A-Za-z_$][\w$]*/g)), unique = base => {
    let name = base
    for (let n = 2; names.has(name); n++) name = base + n
    names.add(name)
    return name
  }
  const base = unique('SfNativeDiagnosticError'), fragment = unique('SfNativeDiagnosticFragment'), edits = []
  for (const spec of specs) {
    edits.push({ ...spec.base, value: base }, { ...spec.type, value: 'string | ' + fragment })
    if (spec.argument) edits.push({ ...spec.argument, value: spec.argument.message + ', ' + spec.argument.prefix })
  }
  let output = source
  for (const edit of edits.sort((a, b) => b.start - a.start)) output = output.slice(0, edit.start) + edit.value + output.slice(edit.end)
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const at = tree.statements.find(s => !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression))?.getFullStart() ?? 0
  const relative = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-value')
  return output.slice(0, at) + 'import { ProjectCopyDiagnosticError as ' + base + ', type ProjectCopyFragment as ' + fragment
    + ' } from ' + JSON.stringify(relative.startsWith('.') ? relative : './' + relative) + '\n' + output.slice(at)
}

/** Resolve actual lexical symbols. Only direct imports of verified exported
 * classes and local one-statement diagnostic forwards are admitted. Barrels,
 * dynamic properties, spreads, reassignment and unknown constructors stay out. */
export function typedDiagnosticSinkResolver(specifications) {
  const registry = new Map(specifications.map(s => [s.file.replace(/\.tsx?$/, '') + ':' + s.name, s]))
  const caches = new WeakMap()
  return function resolveSink(call, argument, checker) {
    if (!(ts.isCallExpression(call) || ts.isNewExpression(call)) || !call.arguments
      || call.arguments.some(ts.isSpreadElement) || !ts.isIdentifier(call.expression)) return undefined
    const tree = call.getSourceFile(), file = tree.fileName
    let state = caches.get(tree)
    if (!state) {
      state = { identifiers: [], symbols: new Map(), references: new Map(), assigned: new Set() }
      function scan(node) { if (ts.isIdentifier(node)) state.identifiers.push(node); ts.forEachChild(node, scan) }
      scan(tree)
      for (const id of state.identifiers) {
        const symbol = checker.getSymbolAtLocation(id)
        if (!symbol) continue
        if (!state.references.has(symbol)) state.references.set(symbol, [])
        state.references.get(symbol).push(id)
        if (isAssigned(id)) state.assigned.add(symbol)
      }
      state.eval = state.identifiers.some(n => n.text === 'eval' && ts.isCallExpression(n.parent) && n.parent.expression === n)
      caches.set(tree, state)
    }
    if (state.eval) return undefined
    function symbolInfo(symbol, active = new Set()) {
      if (!symbol || active.has(symbol)) return undefined
      if (state.symbols.has(symbol)) return state.symbols.get(symbol)
      active.add(symbol)
      const declarations = symbol.declarations
      let info
      if (declarations?.length === 1) {
        const declaration = declarations[0]
        if (ts.isImportSpecifier(declaration) && !declaration.isTypeOnly) {
          const statement = declaration.parent.parent.parent
          if (!statement.importClause.isTypeOnly && ts.isStringLiteral(statement.moduleSpecifier)) {
            const module = statement.moduleSpecifier.text, resolved = module.startsWith('@/') ? 'src/' + module.slice(2)
              : module.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), module)) : ''
            const spec = registry.get(resolved.replace(/\.tsx?$/, '') + ':' + (declaration.propertyName ?? declaration.name).text)
            if (spec?.exported) info = { ...spec, kind: 'constructor', parameters: [] }
          }
        } else if (ts.isClassDeclaration(declaration)) {
          const spec = registry.get(file.replace(/\.tsx?$/, '') + ':' + declaration.name?.text)
          if (spec) info = { ...spec, kind: 'constructor', parameters: [] }
        } else if (ts.isFunctionDeclaration(declaration) && declaration.body && !declaration.asteriskToken
          && !declaration.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword)
          && declaration.body.statements.length === 1 && ts.isThrowStatement(declaration.body.statements[0])
          && !declaration.parameters.some(p => p.dotDotDotToken)) {
          const target = plain(declaration.body.statements[0].expression)
          if (ts.isNewExpression(target) && ts.isIdentifier(target.expression) && target.arguments && !target.arguments.some(ts.isSpreadElement)) {
            const next = symbolInfo(checker.getSymbolAtLocation(target.expression), active)
            const message = next && plain(target.arguments[next.index])
            if (next?.kind === 'constructor' && target.arguments.length >= next.minimum && target.arguments.length <= next.maximum && ts.isIdentifier(message)) {
              const index = declaration.parameters.findIndex(p => ts.isIdentifier(p.name) && checker.getSymbolAtLocation(p.name) === checker.getSymbolAtLocation(message))
              const parameter = declaration.parameters[index], references = state.references.get(checker.getSymbolAtLocation(message)) ?? []
              if (parameter && !parameter.initializer && !parameter.questionToken && references.length === 2
                && (parameter.type?.kind === ts.SyntaxKind.StringKeyword || parameter.type && ts.isUnionTypeNode(parameter.type)
                  && parameter.type.types.some(t => t.kind === ts.SyntaxKind.StringKeyword))
                && !state.identifiers.some(id => id.text === 'arguments' && id.getStart(tree) >= declaration.body.pos && id.end <= declaration.body.end)) {
                info = { kind: 'function', index, minimum: declaration.parameters.filter(p => !p.initializer && !p.questionToken).length,
                  maximum: declaration.parameters.length, parameters: [parameter] }
              }
            }
          }
        }
      }
      if (state.assigned.has(symbol)) info = undefined
      state.symbols.set(symbol, info)
      return info
    }
    const info = symbolInfo(checker.getSymbolAtLocation(call.expression))
    return info && (ts.isNewExpression(call) ? info.kind === 'constructor' : info.kind === 'function')
      && call.arguments.length >= info.minimum && call.arguments.length <= info.maximum && call.arguments[info.index] === argument ? info : undefined
  }
}
