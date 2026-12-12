import path from 'node:path'
import ts from 'typescript'
import { createSourceSymbolChecker } from './project-copy-bindings.mjs'

/** Only reviewed diagnostic sinks. Resolving the import symbol prevents a
 * same-name local function from receiving tagged values in business logic. */
const narrativeModules = new Set(['src/lib/narrative-domain/json', 'src/lib/world-engine/narrative-json'])
export function bindProjectForwardedErrors(file, source, occurrences, options = {}) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  if (tree.parseDiagnostics.length) throw Error('I18N_FORWARDED_ERROR_SOURCE_SYNTAX')
  const checker = createSourceSymbolChecker(tree), names = new Set(), nodes = new Map()
  function inventory(node) {
    if (ts.isIdentifier(node)) names.add(node.text)
    nodes.set(node.getStart(tree) + ':' + node.end, node)
    ts.forEachChild(node, inventory)
  }
  inventory(tree)
  function imported(node, name, modules) {
    if (!ts.isIdentifier(node)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => {
      if (!ts.isImportSpecifier(declaration) || declaration.isTypeOnly || (declaration.propertyName ?? declaration.name).text !== name) return false
      const statement = declaration.parent.parent.parent
      if (statement.importClause.isTypeOnly || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const specifier = statement.moduleSpecifier.text, resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
        : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
      return modules.has(resolved.replace(/\.tsx?$/, ''))
    }) ?? false
  }
  const localForwards = new Map(), usedForwards = new Set()
  function sink(call, argument) {
    if (!(ts.isCallExpression(call) || ts.isNewExpression(call)) || call.arguments?.some(ts.isSpreadElement)) return false
    // This parser already carries ProjectCopyFragment through its native
    // error. Only its actual imported fail function is a diagnostic sink;
    // similarly named properties and author values are never translated.
    if (ts.isCallExpression(call) && call.arguments.length === 1 && call.arguments[0] === argument) {
      const module = 'src/lib/ttrpg/open-contract-parse'
      if (imported(call.expression, 'fail', new Set([module]))) return true
      if (ts.isPropertyAccessExpression(call.expression) && call.expression.name.text === 'fail'
        && ts.isIdentifier(call.expression.expression)) {
        const declarations = checker.getSymbolAtLocation(call.expression.expression)?.declarations
        if (declarations?.length === 1 && ts.isNamespaceImport(declarations[0])) {
          const clause = declarations[0].parent, statement = clause.parent
          if (!clause.isTypeOnly && ts.isStringLiteral(statement.moduleSpecifier)) {
            const specifier = statement.moduleSpecifier.text
            const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
              : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
            if (resolved.replace(/\.tsx?$/, '') === module) return true
          }
        }
      }
    }
    const native = options.resolveSink?.(call, argument, checker)
    if (native) {
      for (const parameter of native.parameters ?? []) if (parameter.type?.kind === ts.SyntaxKind.StringKeyword) usedForwards.add(parameter)
      return true
    }
    if (ts.isCallExpression(call) && ts.isIdentifier(call.expression) && call.arguments.length === 1 && call.arguments[0] === argument) {
      const forward = localForwards.get(checker.getSymbolAtLocation(call.expression))
      if (forward) { usedForwards.add(forward); return true }
    }
    if (call.arguments?.length !== 2 || call.arguments[1] !== argument) return false
    if (ts.isCallExpression(call) && imported(call.expression, 'narrativeFail', narrativeModules)
      || ts.isNewExpression(call) && imported(call.expression, 'NarrativeContractErrorV1', narrativeModules)) return true
    if (file !== 'src/lib/narrative-domain/json.ts' || !ts.isCallExpression(call) || !ts.isIdentifier(call.expression)) return false
    const declarations = checker.getSymbolAtLocation(call.expression)?.declarations
    return declarations?.length === 1 && ts.isFunctionDeclaration(declarations[0]) && declarations[0].name?.text === 'narrativeFail'
  }
  function forwards(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.parent.flags & ts.NodeFlags.Const
      && node.initializer && ts.isArrowFunction(node.initializer) && node.initializer.parameters.length === 1) {
      const parameter = node.initializer.parameters[0], call = node.initializer.body
      if (ts.isIdentifier(parameter.name) && parameter.type?.kind === ts.SyntaxKind.StringKeyword
        && !parameter.initializer && !parameter.dotDotDotToken && !parameter.questionToken
        && ts.isCallExpression(call) && call.arguments.length === 2 && !call.arguments.some(ts.isSpreadElement)
        && imported(call.expression, 'narrativeFail', narrativeModules) && ts.isIdentifier(call.arguments[1])
        && checker.getSymbolAtLocation(call.arguments[1]) === checker.getSymbolAtLocation(parameter.name)) {
        localForwards.set(checker.getSymbolAtLocation(node.name), parameter)
      }
    }
    ts.forEachChild(node, forwards)
  }
  forwards(tree)
  function atSink(node) {
    let current = node
    while (current.parent) {
      const parent = current.parent
      if (ts.isParenthesizedExpression(parent) || ts.isConditionalExpression(parent) && parent.condition !== current
        || ts.isBinaryExpression(parent) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(parent.operatorToken.kind)) current = parent
      else return sink(parent, current)
    }
    return false
  }
  const unique = base => { let name = base; for (let n = 2; names.has(name); n++) name = base + n; names.add(name); return name }
  const ctor = unique('SfForwardedCopy'), capture = unique('sfForwardedParameter'), fragment = unique('SfForwardedFragment'), edits = [], bindings = []
  for (const occurrence of occurrences) {
    const key = occurrence.lookupKey || (occurrence.references?.length === 1 && occurrence.references[0][0] === 'domain:project-source' && occurrence.references[0][1])
    if (!key || !['string', 'template'].includes(occurrence.kind) || !/requires-/.test(occurrence.binding)) continue
    const node = nodes.get(occurrence.start + ':' + occurrence.end)
    if (!node || !(ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) || !atSink(node)) continue
    const locations = occurrence.paramLocations ?? []
    if (locations.length !== occurrence.params.length) throw Error('I18N_FORWARDED_ERROR_PARAMETERS')
    const args = locations.map((_, i) => unique('sfForwardedP' + i)), start = node.getStart(tree)
    let legacy = source.slice(start, node.end)
    for (let i = locations.length - 1; i >= 0; i--) legacy = legacy.slice(0, locations[i].start - start) + args[i] + legacy.slice(locations[i].end - start)
    const value = locations.length ? '((' + args.join(',') + ') => new ' + ctor + '(' + JSON.stringify(key) + ',' + legacy + ',{'
      + args.map((name, i) => 'p' + i + ':' + name).join(',') + '}))('
      + locations.map(p => {
        const expression = nodes.get(p.start + ':' + p.end), text = source.slice(p.start, p.end)
        return capture + '(' + (expression && (ts.isCommaListExpression(expression)
          || ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.CommaToken) ? '(' + text + ')' : text) + ')'
      }).join(',') + ')'
      : 'new ' + ctor + '(' + JSON.stringify(key) + ',' + legacy + ')'
    edits.push({ start, end: node.end, value }); bindings.push({ key, line: occurrence.line, kind: occurrence.kind })
  }
  if (!edits.length) return { source, bindings }
  for (const parameter of usedForwards) edits.push({ start: parameter.type.getStart(tree), end: parameter.type.end, value: 'string | ' + fragment })
  edits.sort((a, b) => b.start - a.start)
  for (let i = 1; i < edits.length; i++) if (edits[i].end > edits[i - 1].start) throw Error('I18N_FORWARDED_ERROR_OVERLAP')
  let output = source
  for (const edit of edits) output = output.slice(0, edit.start) + edit.value + output.slice(edit.end)
  const relative = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-value'), at = tree.statements.find(s => !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression))?.getFullStart() ?? 0
  output = output.slice(0, at) + 'import { ProjectCopyText as ' + ctor
    + (bindings.some(b => b.kind === 'template') ? ', captureProjectCopyParameter as ' + capture : '')
    + (usedForwards.size ? ', type ProjectCopyFragment as ' + fragment : '') + ' } from '
    + JSON.stringify(relative.startsWith('.') ? relative : './' + relative) + '\n' + output.slice(at)
  if (ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true).parseDiagnostics.length) throw Error('I18N_FORWARDED_ERROR_GENERATED_SYNTAX')
  return { source: output, bindings }
}
