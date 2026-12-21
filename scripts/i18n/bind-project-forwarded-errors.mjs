import path from 'node:path'
import ts from 'typescript'
import { createSourceSymbolChecker } from './project-copy-bindings.mjs'

/** @typedef {import('./collect-source-text.mjs').IndexedOccurrence} IndexedOccurrence */
/** @typedef {readonly [index: number, minimum: number, maximum: number]} DiagnosticArgument */
/** @typedef {{resolveSink?: ReturnType<typeof import('./typed-diagnostic-sinks.mjs').typedDiagnosticSinkResolver>}} ForwardedOptions */

/** Only reviewed diagnostic sinks. Resolving the import symbol prevents a
 * same-name local function from receiving tagged values in business logic. */
const narrativeModules = new Set(['src/lib/narrative-domain/json', 'src/lib/world-engine/narrative-json'])
// These existing parameters accept ProjectCopyFragment and only label a
// rejection. Values, expected literals, enum lists and property keys stay raw.
/** @type {Readonly<Record<string, DiagnosticArgument>>} */
export const NATIVE_PARSER_DIAGNOSTIC_ARGUMENTS = Object.freeze({
  nullable: [2, 3, 3], list: [1, 3, 5], keys: [1, 2, 4], texts: [1, 2, 4],
  fail: [0, 1, 1], object: [1, 2, 2], exact: [2, 3, 3], record: [2, 3, 3],
  text: [1, 2, 3], contentText: [1, 2, 2], hash: [1, 2, 2],
  number: [1, 2, 4], integer: [1, 2, 4], bool: [1, 2, 2],
  literal: [2, 3, 3], oneOf: [2, 3, 3], unique: [1, 2, 2],
  known: [2, 3, 3], scalar: [1, 2, 2], recipients: [2, 3, 3],
  key: [1, 2, 2], numericRecord: [1, 2, 2], effectAudience: [1, 2, 2],
})

/** @type {Readonly<Record<string, DiagnosticArgument>>} */
export const AVG_DIAGNOSTIC_ARGUMENTS = Object.freeze({
  avgList: [1, 3, 4], avgKeys: [1, 2, 2],
  avgRecord: [2, 3, 3], avgText: [1, 2, 4], avgKey: [1, 2, 2], avgHash: [1, 2, 2],
  avgEnum: [2, 3, 3], avgNumber: [1, 4, 5], avgBoolean: [1, 2, 2], avgUnique: [2, 3, 3],
})

/** @type {Readonly<Record<string, DiagnosticArgument>>} */
const runtimeDiagnosticArguments = Object.freeze({ assertProductRuntimeIntegerV1: [1, 4, 4] })

/** The native parser accepts tagged fixed diagnostics, not business text.
 * @param {ts.Node} call @param {ts.Node} argument @param {ts.TypeChecker} checker
 */
export function isNativeParserDiagnosticSink(call, argument, checker) {
  if (!ts.isCallExpression(call) || call.arguments.some(ts.isSpreadElement)) return false
  const expression = call.expression, file = call.getSourceFile().fileName
  const declarations = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(expression) ? expression.expression : expression)?.declarations
  if (declarations?.length !== 1) return false
  const declaration = declarations[0]
  let statement, method
  if (ts.isIdentifier(expression) && ts.isImportSpecifier(declaration) && !declaration.isTypeOnly) {
    statement = declaration.parent.parent.parent; method = (declaration.propertyName ?? declaration.name).text
  }
  else if (ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression) && ts.isNamespaceImport(declaration)) {
    statement = declaration.parent.parent; method = expression.name.text
  }
  if (!statement || !method || !statement.importClause || statement.importClause.isTypeOnly
    || !ts.isStringLiteral(statement.moduleSpecifier)) return false
  const specifier = statement.moduleSpecifier.text
  const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
    : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
  const module = resolved.replace(/\.tsx?$/, '')
  const signatures = module === 'src/lib/ttrpg/open-contract-parse' ? NATIVE_PARSER_DIAGNOSTIC_ARGUMENTS
    : module === 'src/lib/avg/protocol-validation' ? AVG_DIAGNOSTIC_ARGUMENTS
      : module === 'src/lib/product/runtime-values' ? runtimeDiagnosticArguments : undefined
  const signature = signatures && Object.hasOwn(signatures, method) && signatures[method]
  return !!signature && call.arguments.length >= signature[1] && call.arguments.length <= signature[2]
    && call.arguments[signature[0]] === argument
}

/** @param {ts.SourceFile} tree */
function hasSyntaxError(tree) {
  return !('parseDiagnostics' in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length > 0
}

/** @param {string} file @param {string} source @param {readonly IndexedOccurrence[]} occurrences @param {ForwardedOptions} [options] */
export function bindProjectForwardedErrors(file, source, occurrences, options = {}) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  if (hasSyntaxError(tree)) throw Error('I18N_FORWARDED_ERROR_SOURCE_SYNTAX')
  const checker = createSourceSymbolChecker(tree), names = new Set()
  /** @type {Map<string, ts.Node>} */
  const nodes = new Map()
  /** @param {ts.Node} node */
  function inventory(node) {
    if (ts.isIdentifier(node)) names.add(node.text)
    nodes.set(node.getStart(tree) + ':' + node.end, node)
    ts.forEachChild(node, inventory)
  }
  inventory(tree)
  /** @param {ts.Node} node @param {string} name @param {ReadonlySet<string>} modules */
  function imported(node, name, modules) {
    if (!ts.isIdentifier(node)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => {
      if (!ts.isImportSpecifier(declaration) || declaration.isTypeOnly || (declaration.propertyName ?? declaration.name).text !== name) return false
      const statement = declaration.parent.parent.parent
      if (declaration.parent.parent.isTypeOnly || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const specifier = statement.moduleSpecifier.text, resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
        : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)) : ''
      return modules.has(resolved.replace(/\.tsx?$/, ''))
    }) ?? false
  }
  /** @type {Map<ts.Symbol | undefined, ts.TypeNode>} */
  const localForwards = new Map()
  /** @type {Set<ts.TypeNode>} */
  const usedForwards = new Set()
  /** @param {ts.Node} call @param {ts.Expression} argument */
  function sink(call, argument) {
    if (!(ts.isCallExpression(call) || ts.isNewExpression(call)) || call.arguments?.some(ts.isSpreadElement)) return false
    if (isNativeParserDiagnosticSink(call, argument, checker)) return true
    const native = options.resolveSink?.(call, argument, checker)
    if (native) {
      for (const parameter of native.parameters ?? []) {
        if (parameter.type?.kind === ts.SyntaxKind.StringKeyword) usedForwards.add(parameter.type)
      }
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
  /** @param {ts.Node} node */
  function forwards(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.parent.flags & ts.NodeFlags.Const
      && node.initializer && ts.isArrowFunction(node.initializer) && node.initializer.parameters.length === 1) {
      const parameter = node.initializer.parameters[0], call = node.initializer.body
      if (ts.isIdentifier(parameter.name) && parameter.type?.kind === ts.SyntaxKind.StringKeyword
        && !parameter.initializer && !parameter.dotDotDotToken && !parameter.questionToken
        && ts.isCallExpression(call) && call.arguments.length === 2 && !call.arguments.some(ts.isSpreadElement)
        && imported(call.expression, 'narrativeFail', narrativeModules) && ts.isIdentifier(call.arguments[1])
        && checker.getSymbolAtLocation(call.arguments[1]) === checker.getSymbolAtLocation(parameter.name)) {
        localForwards.set(checker.getSymbolAtLocation(node.name), parameter.type)
      }
    }
    ts.forEachChild(node, forwards)
  }
  forwards(tree)
  /** @param {ts.Expression} node */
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
  /** @param {string} base */
  const unique = base => { let name = base; for (let n = 2; names.has(name); n++) name = base + n; names.add(name); return name }
  const ctor = unique('SfForwardedCopy'), capture = unique('sfForwardedParameter'), fragment = unique('SfForwardedFragment'), edits = [], bindings = []
  for (const occurrence of occurrences) {
    const key = occurrence.lookupKey || (occurrence.references?.length === 1 && occurrence.references[0][0] === 'domain:project-source' && occurrence.references[0][1])
    if (!key || !['string', 'template'].includes(occurrence.kind) || !/requires-/.test(occurrence.binding ?? '')) continue
    const node = nodes.get(occurrence.start + ':' + occurrence.end)
    if (!node || !(ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) || !atSink(node)) continue
    const locations = occurrence.paramLocations ?? []
    if (locations.length !== occurrence.params?.length) throw Error('I18N_FORWARDED_ERROR_PARAMETERS')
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
  for (const type of usedForwards) edits.push({ start: type.getStart(tree), end: type.end, value: 'string | ' + fragment })
  edits.sort((a, b) => b.start - a.start)
  for (let i = 1; i < edits.length; i++) if (edits[i].end > edits[i - 1].start) throw Error('I18N_FORWARDED_ERROR_OVERLAP')
  let output = source
  for (const edit of edits) output = output.slice(0, edit.start) + edit.value + output.slice(edit.end)
  const relative = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-value'), at = tree.statements.find(s => !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression))?.getFullStart() ?? 0
  output = output.slice(0, at) + 'import { ProjectCopyText as ' + ctor
    + (bindings.some(b => b.kind === 'template') ? ', captureProjectCopyParameter as ' + capture : '')
    + (usedForwards.size ? ', type ProjectCopyFragment as ' + fragment : '') + ' } from '
    + JSON.stringify(relative.startsWith('.') ? relative : './' + relative) + '\n' + output.slice(at)
  if (hasSyntaxError(ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true))) throw Error('I18N_FORWARDED_ERROR_GENERATED_SYNTAX')
  return { source: output, bindings }
}
