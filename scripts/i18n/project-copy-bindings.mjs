import { hostReaders } from './standalone-hosts.mjs'
import path from 'node:path'
import ts from 'typescript'

/** @typedef {{start: number; end: number; line: number; key: string; keyStart: number; keyEnd: number;
 * parameterNames: string[]; kind: string; binding: 'bound-table-lookup'; legacyStart?: number; legacyEnd?: number;
 * legacySource?: string; legacyText?: string}} ProjectCopyBinding */

/** Resolve actual import symbols, including local shadowing. Source is parsed,
 * never imported or executed. Only the public reader APIs count as bindings.
 * @param {ts.SourceFile} tree */
export function createSourceSymbolChecker(tree) {
  /** @type {ts.CompilerHost} */
  const host = {
    getSourceFile: name => name === tree.fileName ? tree : undefined,
    getDefaultLibFileName: () => '', writeFile() {}, getCurrentDirectory: () => '/',
    getDirectories: () => [], fileExists: name => name === tree.fileName,
    readFile: name => name === tree.fileName ? tree.text : undefined,
    getCanonicalFileName: name => name, useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  }
  return ts.createProgram([tree.fileName], { noLib: true, noResolve: true, allowJs: true, noEmit: true, jsx: ts.JsxEmit.Preserve }, host).getTypeChecker()
}

/** Native hosts inject their existing language reader. Only the reviewed host
 * modules and actual imported factory/default symbols prove these bindings.
 * @param {ts.SourceFile} tree */
export function collectNativeProjectCopyBindings(tree) {
  const profiles = new Map([
    ['scripts/desktop/main.mjs', 'main'],
    ['scripts/desktop/updater.mjs', 'installUpdater'],
    ['scripts/desktop/http-transport.mjs', 'installHttpTransport'],
  ])
  const profile = profiles.get(tree.fileName)
  if (!profile) return []
  const checker = createSourceSymbolChecker(tree)
  /** @type {ProjectCopyBinding[]} */
  const bindings = []
  /** @param {ts.Node} node @param {string} name */
  function imported(node, name) {
    return ts.isIdentifier(node) && checker.getSymbolAtLocation(node)?.declarations?.some(declaration => {
      if (!ts.isImportSpecifier(declaration) || declaration.isTypeOnly || (declaration.propertyName ?? declaration.name).text !== name) return false
      const statement = declaration.parent.parent.parent
      return ts.isImportDeclaration(statement) && !!statement.importClause && !statement.importClause.isTypeOnly && ts.isStringLiteral(statement.moduleSpecifier)
        && statement.moduleSpecifier.text === './language.mjs'
    })
  }
  /** @param {ts.Node} node @returns {boolean} */
  function nativeDefault(node) {
    if (ts.isIdentifier(node)) {
      const declarations = checker.getSymbolAtLocation(node)?.declarations
      return Boolean(declarations?.length === 1 && ts.isVariableDeclaration(declarations[0])
        && declarations[0].parent.flags & ts.NodeFlags.Const && declarations[0].initializer && nativeDefault(declarations[0].initializer))
    }
    if (!ts.isArrowFunction(node) || !ts.isCallExpression(node.body)) return false
    const call = node.body
    return Boolean(imported(call.expression, 'nativeClientText')
      && node.parameters.length >= 1 && node.parameters.length <= 2 && call.arguments.length === node.parameters.length + 1
      && node.parameters.every((parameter, index) => ts.isIdentifier(parameter.name) && ts.isIdentifier(call.arguments[index + 1])
        && checker.getSymbolAtLocation(parameter.name) === checker.getSymbolAtLocation(call.arguments[index + 1])))
  }
  /** @param {ts.Node} node */
  function reader(node) {
    if (!ts.isIdentifier(node)) return false
    const declarations = checker.getSymbolAtLocation(node)?.declarations
    if (declarations?.length !== 1) return false
    const declaration = declarations[0]
    if (ts.isBindingElement(declaration) && declaration.name.getText(tree) === 'text' && declaration.initializer && nativeDefault(declaration.initializer)) {
      const parameter = declaration.parent.parent, owner = parameter.parent
      return ts.isParameter(parameter) && ts.isFunctionDeclaration(owner) && owner.name?.text === profile
    }
    if (profile !== 'main' || !ts.isVariableDeclaration(declaration) || !(declaration.parent.flags & ts.NodeFlags.Const)
      || !declaration.initializer || !ts.isPropertyAccessExpression(declaration.initializer) || declaration.initializer.name.text !== 'text'
      || !ts.isIdentifier(declaration.initializer.expression)) return false
    const symbol = checker.getSymbolAtLocation(declaration.initializer.expression)
    /** @type {ts.Expression[]} */
    const assignments = []
    /** @param {ts.Node} current */
    function find(current) {
      if (ts.isBinaryExpression(current) && current.operatorToken.kind === ts.SyntaxKind.EqualsToken
        && ts.isIdentifier(current.left) && checker.getSymbolAtLocation(current.left) === symbol) assignments.push(current.right)
      ts.forEachChild(current, find)
    }
    find(tree)
    return assignments.length === 1 && ts.isCallExpression(assignments[0]) && imported(assignments[0].expression, 'createDesktopLanguage')
  }
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isCallExpression(node) && reader(node.expression) && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])
      && /^\/source_[a-f0-9]{24}$/.test(node.arguments[0].text)) {
      if (node.arguments.length !== 1 || node.questionDotToken) throw Error('I18N_NATIVE_BINDING_ARGUMENTS_INVALID')
      const key = node.arguments[0]
      bindings.push({ start: node.getStart(tree), end: node.end, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1,
        key: key.text, keyStart: key.getStart(tree), keyEnd: key.end, parameterNames: [], kind: 'native-project-copy', binding: 'bound-table-lookup' })
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return bindings
}

/** @param {ts.SourceFile} tree */
export function collectProjectCopyBindings(tree) {
  if (!tree.text.includes('project-copy') && !tree.text.includes('shared-error-copy')) return []
  const checker = createSourceSymbolChecker(tree)
  const importNames = new Set(tree.statements.filter(ts.isImportDeclaration)
    .flatMap(statement => statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)
      ? statement.importClause.namedBindings.elements.map(element => element.name.text) : []))
  /** @param {ts.Node} node @param {string} module @param {string} name */
  function imported(node, module, name) {
    if (!ts.isIdentifier(node) || !importNames.has(node.text)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => {
      if (!ts.isImportSpecifier(declaration) || declaration.isTypeOnly || (declaration.propertyName ?? declaration.name).text !== name) return false
      const statement = declaration.parent.parent.parent
      if (!ts.isImportDeclaration(statement) || !statement.importClause || statement.importClause.isTypeOnly
        || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const specifier = statement.moduleSpecifier.text
      const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
        : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(tree.fileName), specifier)) : ''
      if (module === 'standalone') {
        return specifier.startsWith('.') && hostReaders.get(tree.fileName) === resolved
      }
      // Native package validators use NodeNext relative specifiers for the emitted JS.
      if (module === 'project-copy-value' && specifier.startsWith('.') && /\.tsx?$/.test(tree.fileName)
        && resolved === 'src/i18n/project-copy-value.js') return true
      return resolved.replace(/\.tsx?$/, '') === 'src/i18n/' + module
    }) ?? false
  }
  /** @param {ts.Node} node */
  function factory(node) {
    if (ts.isCallExpression(node) && imported(node.expression, 'standalone', 'hostCopy')) {
      const fallback = node.arguments[1]
      if (node.questionDotToken || node.arguments.length !== 2 || ts.isSpreadElement(node.arguments[0])
        || !ts.isStringLiteral(fallback) || !['zh-CN', 'en'].includes(fallback.text)) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      return true
    }
    if (ts.isCallExpression(node) && imported(node.expression, 'project-copy', 'projectCopyTranslator')) {
      if (node.questionDotToken || node.arguments.length !== 1 || ts.isSpreadElement(node.arguments[0])) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      return true
    }
    return ts.isCallExpression(node) && (imported(node.expression, 'project-copy-browser', 'getProjectCopy')
      || imported(node.expression, 'project-copy-react', 'useProjectCopy')
      || imported(node.expression, 'project-copy-value', 'readPreparedProjectCopy'))
  }
  /** @param {ts.Node} node */
  function reader(node) {
    if (factory(node)) return true
    if (!ts.isIdentifier(node)) return false
    const declarations = checker.getSymbolAtLocation(node)?.declarations
    return declarations?.length === 1 && ts.isVariableDeclaration(declarations[0])
      && declarations[0].parent.flags & ts.NodeFlags.Const
      && declarations[0].initializer && factory(declarations[0].initializer)
  }
  /** @param {ts.Node | undefined} node */
  function parameters(node, jsx = false) {
    if (!node) return []
    if (jsx) {
      if (!ts.isJsxExpression(node) || !node.expression) throw Error('I18N_PROJECT_BINDING_PARAMETERS_DYNAMIC')
      node = node.expression
    }
    if (!ts.isObjectLiteralExpression(node)) throw Error('I18N_PROJECT_BINDING_PARAMETERS_DYNAMIC')
    const names = node.properties.map(property => {
      if (!(ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property))
        || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) throw Error('I18N_PROJECT_BINDING_PARAMETERS_DYNAMIC')
      return property.name.text
    })
    if (new Set(names).size !== names.length) throw Error('I18N_PROJECT_BINDING_PARAMETERS_DUPLICATE')
    return names.sort()
  }
  /** @type {ProjectCopyBinding[]} */
  const bindings = []
  // Complete instructions may be authored as adjacent literal/template
  // segments. Every operand must already be a string frame: a variable,
  // numeric expression or arbitrary dynamic concatenation stays rejected.
  /** @param {ts.Node} node @returns {boolean} */
  function staticMessageFrame(node) {
    if (ts.isParenthesizedExpression(node)) return staticMessageFrame(node.expression)
    return ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)
      || ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken
        && staticMessageFrame(node.left) && staticMessageFrame(node.right)
  }
  /** @param {ts.Node} node @param {ts.Node | undefined} key @param {string[]} params @param {string} kind */
  function add(node, key, params, kind) {
    if (!key || !ts.isStringLiteralLike(key) || !/^\/source_[a-f0-9]{24}$/.test(key.text)) throw Error('I18N_PROJECT_BINDING_KEY_INVALID')
    /** @type {ProjectCopyBinding} */
    const binding = { start: node.getStart(tree), end: node.end, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1,
      key: key.text, keyStart: key.getStart(tree), keyEnd: key.end, parameterNames: params, kind, binding: 'bound-table-lookup' }
    bindings.push(binding)
    return binding
  }
  /** @param {ts.Node} node */
  function visit(node) {
    if (ts.isCallExpression(node) && imported(node.expression, 'shared-error-copy', 'sharedErrorCopy')) {
      if (node.arguments.length !== 2) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      add(node, node.arguments[1], [], 'project-copy-text')
    }
    if (ts.isCallExpression(node) && imported(node.expression, 'project-copy-value', 'formatProjectCopyText')) {
      if (node.arguments.length < 3 || node.arguments.length > 4) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      const binding = add(node, node.arguments[1], parameters(node.arguments[3]), 'project-copy-format')
      const legacy = node.arguments[2]
      if (!staticMessageFrame(legacy)) throw Error('I18N_PROJECT_BINDING_DIAGNOSTIC_DYNAMIC')
      binding.legacyStart = legacy.getStart(tree)
      binding.legacyEnd = legacy.end
    }
    if (ts.isNewExpression(node) && (imported(node.expression, 'project-copy-value', 'ProjectCopyError')
      || imported(node.expression, 'project-copy-value', 'ProjectCopyText'))) {
      if (!node.arguments || node.arguments.length < 2 || node.arguments.length > 3) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      const binding = add(node, node.arguments[0], parameters(node.arguments[2]), imported(node.expression, 'project-copy-value', 'ProjectCopyError') ? 'project-copy-error' : 'project-copy-value')
      const legacy = node.arguments[1]
      if (!staticMessageFrame(legacy)) throw Error('I18N_PROJECT_BINDING_DIAGNOSTIC_DYNAMIC')
      binding.legacyStart = legacy.getStart(tree)
      binding.legacyEnd = legacy.end
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && ['text', 'parts'].includes(node.expression.name.text) && reader(node.expression.expression)) {
      if (node.arguments.length > 2) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      add(node, node.arguments[0], parameters(node.arguments[1]), 'project-copy-' + node.expression.name.text)
    }
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      if (imported(node.tagName, 'project-copy-react', 'ProjectCopyMessage')) {
        const attributes = node.attributes.properties.filter(ts.isJsxAttribute)
        if (attributes.length !== node.attributes.properties.length) throw Error('I18N_PROJECT_BINDING_ATTRIBUTES_DYNAMIC')
        const ids = attributes.filter(attribute => attribute.name.getText(tree) === 'id')
        const params = attributes.filter(attribute => attribute.name.getText(tree) === 'params')
        if (ids.length !== 1 || params.length > 1) throw Error('I18N_PROJECT_BINDING_ATTRIBUTES_INVALID')
        const initializer = ids[0].initializer
        const key = initializer && ts.isJsxExpression(initializer) ? initializer.expression : initializer
        add(node, key, parameters(params[0]?.initializer, true), 'project-copy-react-node')
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return bindings
}
