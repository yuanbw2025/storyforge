import path from 'node:path'
import ts from 'typescript'

/** Resolve actual import symbols, including local shadowing. Source is parsed,
 * never imported or executed. Only the public reader APIs count as bindings. */
export function createSourceSymbolChecker(tree) {
  const host = {
    getSourceFile: name => name === tree.fileName ? tree : undefined,
    getDefaultLibFileName: () => '', writeFile() {}, getCurrentDirectory: () => '/',
    getDirectories: () => [], fileExists: name => name === tree.fileName,
    readFile: name => name === tree.fileName ? tree.text : undefined,
    getCanonicalFileName: name => name, useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
  }
  return ts.createProgram([tree.fileName], { noLib: true, noResolve: true, jsx: ts.JsxEmit.Preserve }, host).getTypeChecker()
}

export function collectProjectCopyBindings(tree) {
  if (!tree.text.includes('project-copy') && !tree.text.includes('shared-error-copy')) return []
  const checker = createSourceSymbolChecker(tree)
  const importNames = new Set(tree.statements.filter(ts.isImportDeclaration)
    .flatMap(statement => statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)
      ? statement.importClause.namedBindings.elements.map(element => element.name.text) : []))
  function imported(node, module, name) {
    if (!ts.isIdentifier(node) || !importNames.has(node.text)) return false
    return checker.getSymbolAtLocation(node)?.declarations?.some(declaration => {
      if (!ts.isImportSpecifier(declaration) || declaration.isTypeOnly || (declaration.propertyName ?? declaration.name).text !== name) return false
      const statement = declaration.parent.parent.parent
      if (!ts.isImportDeclaration(statement) || statement.importClause.isTypeOnly || !ts.isStringLiteral(statement.moduleSpecifier)) return false
      const specifier = statement.moduleSpecifier.text
      const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
        : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(tree.fileName), specifier)) : ''
      return resolved.replace(/\.tsx?$/, '') === 'src/i18n/' + module
    }) ?? false
  }
  function factory(node) {
    if (ts.isCallExpression(node) && imported(node.expression, 'project-copy', 'projectCopyTranslator')) {
      if (node.questionDotToken || node.arguments.length !== 1 || ts.isSpreadElement(node.arguments[0])) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      return true
    }
    return ts.isCallExpression(node) && (imported(node.expression, 'project-copy-browser', 'getProjectCopy')
      || imported(node.expression, 'project-copy-react', 'useProjectCopy')
      || imported(node.expression, 'project-copy-value', 'readPreparedProjectCopy'))
  }
  function reader(node) {
    if (factory(node)) return true
    if (!ts.isIdentifier(node)) return false
    const declarations = checker.getSymbolAtLocation(node)?.declarations
    return declarations?.length === 1 && ts.isVariableDeclaration(declarations[0])
      && declarations[0].parent.flags & ts.NodeFlags.Const
      && declarations[0].initializer && factory(declarations[0].initializer)
  }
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
  const bindings = []
  // Complete instructions may be authored as adjacent literal/template
  // segments. Every operand must already be a string frame: a variable,
  // numeric expression or arbitrary dynamic concatenation stays rejected.
  function staticMessageFrame(node) {
    if (ts.isParenthesizedExpression(node)) return staticMessageFrame(node.expression)
    return ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)
      || ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken
        && staticMessageFrame(node.left) && staticMessageFrame(node.right)
  }
  function add(node, key, params, kind) {
    if (!key || !ts.isStringLiteralLike(key) || !/^\/source_[a-f0-9]{24}$/.test(key.text)) throw Error('I18N_PROJECT_BINDING_KEY_INVALID')
    bindings.push({ start: node.getStart(tree), end: node.end, line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1,
      key: key.text, keyStart: key.getStart(tree), keyEnd: key.end, parameterNames: params, kind, binding: 'bound-table-lookup' })
  }
  function visit(node) {
    if (ts.isCallExpression(node) && imported(node.expression, 'shared-error-copy', 'sharedErrorCopy')) {
      if (node.arguments.length !== 2) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      add(node, node.arguments[1], [], 'project-copy-text')
    }
    if (ts.isCallExpression(node) && imported(node.expression, 'project-copy-value', 'formatProjectCopyText')) {
      if (node.arguments.length < 3 || node.arguments.length > 4) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      add(node, node.arguments[1], parameters(node.arguments[3]), 'project-copy-format')
      const legacy = node.arguments[2]
      if (!staticMessageFrame(legacy)) throw Error('I18N_PROJECT_BINDING_DIAGNOSTIC_DYNAMIC')
      bindings.at(-1).legacyStart = legacy.getStart(tree)
      bindings.at(-1).legacyEnd = legacy.end
    }
    if (ts.isNewExpression(node) && (imported(node.expression, 'project-copy-value', 'ProjectCopyError')
      || imported(node.expression, 'project-copy-value', 'ProjectCopyText'))) {
      if (!node.arguments || node.arguments.length < 2 || node.arguments.length > 3) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      add(node, node.arguments[0], parameters(node.arguments[2]), imported(node.expression, 'project-copy-value', 'ProjectCopyError') ? 'project-copy-error' : 'project-copy-value')
      const legacy = node.arguments[1]
      if (!staticMessageFrame(legacy)) throw Error('I18N_PROJECT_BINDING_DIAGNOSTIC_DYNAMIC')
      bindings.at(-1).legacyStart = legacy.getStart(tree)
      bindings.at(-1).legacyEnd = legacy.end
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && ['text', 'parts'].includes(node.expression.name.text) && reader(node.expression.expression)) {
      if (node.arguments.length > 2) throw Error('I18N_PROJECT_BINDING_ARGUMENTS_INVALID')
      add(node, node.arguments[0], parameters(node.arguments[1]), 'project-copy-' + node.expression.name.text)
    }
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      if (imported(node.tagName, 'project-copy-react', 'ProjectCopyMessage')) {
        const attributes = node.attributes.properties
        if (attributes.some(attribute => !ts.isJsxAttribute(attribute))) throw Error('I18N_PROJECT_BINDING_ATTRIBUTES_DYNAMIC')
        const ids = attributes.filter(attribute => attribute.name.getText(tree) === 'id')
        const params = attributes.filter(attribute => attribute.name.getText(tree) === 'params')
        if (ids.length !== 1 || params.length > 1) throw Error('I18N_PROJECT_BINDING_ATTRIBUTES_INVALID')
        let key = ids[0].initializer
        if (key && ts.isJsxExpression(key)) key = key.expression
        add(node, key, parameters(params[0]?.initializer, true), 'project-copy-react-node')
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return bindings
}
