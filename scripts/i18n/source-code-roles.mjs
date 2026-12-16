import ts from 'typescript'
import path from 'node:path'

/** @typedef {ts.CallExpression | ts.NewExpression} Call */

const selectors = new Set(['querySelector', 'querySelectorAll', 'closest', 'matches',
  'locator', 'waitForSelector', 'getElementById', 'getElementsByClassName', 'getElementsByTagName'])
const attributes = new Set(['getAttribute', 'hasAttribute', 'setAttribute', 'removeAttribute', 'toggleAttribute'])
const namespacedAttributes = new Set(['getAttributeNS', 'hasAttributeNS', 'setAttributeNS', 'removeAttributeNS'])
const events = new Set(['addEventListener', 'removeEventListener', 'on', 'once', 'off',
  'addListener', 'removeListener', 'removeAllListeners', 'emit'])
const globalEvents = new Set(['addEventListener', 'removeEventListener'])
const matchingMethods = new Set(['indexOf', 'lastIndexOf', 'includes', 'startsWith', 'endsWith', 'match', 'matchAll', 'search', 'split', 'replace', 'replaceAll'])
const classAttributes = new Set(['className', 'class'])

/** @param {ts.Node | undefined} node */
function unwrapped(node) {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)
    || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression
  return node
}

/** Follow only expression positions that can pass the source value through.
 * @param {ts.Node} value */
function enclosingStringExpression(value) {
  for (;;) {
    const parent = value.parent
    if (parent && unwrapped(parent) === value) value = parent
    else if (parent && ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.PlusToken
      && (parent.left === value || parent.right === value)) value = parent
    else if (parent && ts.isTemplateSpan(parent) && parent.expression === value) value = parent.parent
    else if (parent && ts.isConditionalExpression(parent) && (parent.whenTrue === value || parent.whenFalse === value)) value = parent
    else return value
  }
}

/** @param {ts.Node} reference */
function isJsxClassOperand(reference) {
  const expression = enclosingStringExpression(reference)
  const container = expression.parent
  return container && ts.isJsxExpression(container) && container.expression === expression
    && ts.isJsxAttribute(container.parent) && classAttributes.has(container.parent.name.getText())
}

/** @param {ts.Node} declaration */
function callable(declaration) {
  if ((ts.isFunctionDeclaration(declaration) || ts.isFunctionExpression(declaration)) && declaration.body) return declaration
  if (ts.isVariableDeclaration(declaration)) {
    const value = unwrapped(declaration.initializer)
    if (value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value))) return value
  }
}

/** @param {ts.Node} declaration @param {number} index */
function codeParameter(declaration, index) {
  const parameter = callable(declaration)?.parameters[index]
  return Boolean(parameter && !parameter.dotDotDotToken && ts.isIdentifier(parameter.name) && parameter.name.text === 'code')
}

/** @param {Call} call @param {number} argumentIndex */
function propertyRole(call, argumentIndex) {
  const expression = unwrapped(call.expression)
  if (!expression || !ts.isPropertyAccessExpression(expression)) return
  const name = expression.name.text
  if (argumentIndex === 0 && selectors.has(name)) return 'selector-identity'
  if (argumentIndex === 0 && attributes.has(name)) return 'xml-attribute-identity'
  if (argumentIndex <= 1 && namespacedAttributes.has(name)) return 'xml-attribute-identity'
  if (argumentIndex <= 1 && name === 'getElementsByTagNameNS') return 'xml-name-identity'
  if (argumentIndex === 0 && events.has(name)) return 'event-identity'
}

/**
 * Exact member APIs and argument positions, never a substring/name-prefix rule.
 * @param {Call} call @param {number} argumentIndex
 */
export function isMachineApiArgument(call, argumentIndex) {
  return validArgument(call, argumentIndex) && propertyRole(call, argumentIndex) !== undefined
}

/** @param {Call} call @param {number} argumentIndex */
function validArgument(call, argumentIndex) {
  return Boolean((ts.isCallExpression(call) || ts.isNewExpression(call))
    && Number.isInteger(argumentIndex) && argumentIndex >= 0 && call.arguments?.[argumentIndex]
    && !call.arguments.slice(0, argumentIndex + 1).some(ts.isSpreadElement))
}

/**
 * Resolve local declarations with TypeScript's lexical binder. The virtual
 * single-file host never reads imports, libraries, or the filesystem, and no
 * source module is executed. Binding is lazy: ordinary member APIs need none.
 * @param {ts.SourceFile} tree
 */
export function createSourceCodeRoles(tree) {
  const candidates = new Set()
  /** @type {Set<string>} */
  const regexOperands = new Set()
  /** @type {Set<string>} */
  const classOperands = new Set()
  const fieldReaderExports = new Map([
    ['textOpenWorldPlayerIssueFieldCopyV1', { index: 1, fields: ['title', 'message', 'guidance'] }],
    ['textOpenWorldPlayerIssueFieldTextV1', { index: 2, fields: ['title', 'message', 'guidance'] }],
    ['textOpenWorldRuntimeFailureFieldCopyV1', { index: 1, fields: ['message', 'recovery'] }],
    ['textOpenWorldRuntimeFailureFieldTextV1', { index: 2, fields: ['message', 'recovery'] }],
  ])
  const fieldReaderImports = new Map()
  /** @type {Map<string, ts.ImportSpecifier>} */
  const mcpErrorImports = new Map()
  const narrativeError = { thrower: 'narrativeFail', error: 'NarrativeContractErrorV1' }
  const worldErrorExports = new Map([
    ['src/lib/narrative-domain/json', narrativeError],
    ['src/lib/world-engine/narrative-json', narrativeError],
    ['src/lib/context-gateway/world-query-contract', { thrower: 'worldQueryFailV1', error: 'WorldQueryErrorV1' }],
  ])
  /** @type {Map<string, { declaration: ts.ImportSpecifier; constructorCall: boolean }>} */
  const worldErrorImports = new Map()
  for (const statement of tree.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)
      || !statement.importClause || statement.importClause.isTypeOnly
      || !statement.importClause.namedBindings || !ts.isNamedImports(statement.importClause.namedBindings)) continue
    const specifier = statement.moduleSpecifier.text
    const resolved = specifier.startsWith('@/') ? 'src/' + specifier.slice(2)
      : specifier.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(tree.fileName), specifier)) : ''
    const module = resolved.replace(/\.tsx?$/, '')
    for (const element of statement.importClause.namedBindings.elements) {
      if (element.isTypeOnly) continue
      const exportedName = (element.propertyName ?? element.name).text
      if (module === 'src/i18n/open-world-player-errors.generated') {
        const spec = fieldReaderExports.get(exportedName)
        if (spec) fieldReaderImports.set(element.name.text, { ...spec, declaration: element })
      }
      if (exportedName === 'McpActionError' && (module === 'src/lib/storyforge-mcp/action-error' || module === 'src/lib/storyforge-mcp/authorization')) {
        mcpErrorImports.set(element.name.text, element)
      }
      const worldExports = worldErrorExports.get(module)
      if (worldExports && (exportedName === worldExports.thrower || exportedName === worldExports.error)) {
        worldErrorImports.set(element.name.text, { declaration: element, constructorCall: exportedName === worldExports.error })
      }
    }
  }
  /** @param {ts.Node} node @param {Set<string>} names */
  function collectNames(node, names) {
    if (ts.isIdentifier(node)) names.add(node.text)
    ts.forEachChild(node, child => collectNames(child, names))
  }

  /** @param {ts.Node} node */
  function findCandidates(node) {
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && ts.isIdentifier(node.expression)
      && node.expression.text === 'RegExp' && node.arguments?.[0]) {
      collectNames(node.arguments[0], regexOperands)
    }
    if (ts.isJsxAttribute(node) && classAttributes.has(node.name.getText(tree))
      && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
      collectNames(node.initializer.expression, classOperands)
    }
    const fn = callable(node)
    if (fn && (fn.parameters.some(parameter => !parameter.dotDotDotToken && ts.isIdentifier(parameter.name) && parameter.name.text === 'code')
      || /\.(?:indexOf|lastIndexOf|includes|startsWith|endsWith|match|matchAll|search|split|replace|replaceAll)\s*\(|\bRegExp\s*\(/.test(fn.body?.getText(tree) ?? ''))) {
      if ((ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isVariableDeclaration(node))
        && node.name && ts.isIdentifier(node.name)) candidates.add(node.name.text)
    }
    ts.forEachChild(node, findCandidates)
  }
  findCandidates(tree)

  /** @type {{checker: ts.TypeChecker, mutated: Set<ts.Symbol>} | undefined} */
  let binding
  function bind() {
    if (binding) return binding
    /** @type {ts.CompilerHost} */
    const host = {
      getSourceFile: name => name === tree.fileName ? tree : undefined,
      getDefaultLibFileName: () => '', writeFile: () => {}, getCurrentDirectory: () => '',
      getDirectories: () => [], fileExists: name => name === tree.fileName,
      readFile: () => undefined, useCaseSensitiveFileNames: () => true,
      getCanonicalFileName: name => name, getNewLine: () => '\n',
    }
    const program = ts.createProgram({ rootNames: [tree.fileName], host,
      options: { noResolve: true, noLib: true, allowJs: true, target: ts.ScriptTarget.Latest } })
    const checker = program.getTypeChecker(), mutated = new Set()
    /** @param {ts.Node} node */
    function target(node) {
      const value = unwrapped(node)
      if (!value) return
      node = value
      if (ts.isIdentifier(node)) {
        const symbol = checker.getSymbolAtLocation(node)
        if (symbol) mutated.add(symbol)
      } else if (ts.isArrayLiteralExpression(node)) node.elements.forEach(target)
      else if (ts.isObjectLiteralExpression(node)) {
        for (const property of node.properties) {
          if (ts.isShorthandPropertyAssignment(property)) {
            const symbol = checker.getShorthandAssignmentValueSymbol(property)
            if (symbol) mutated.add(symbol)
          }
          else if (ts.isPropertyAssignment(property)) target(property.initializer)
          else if (ts.isSpreadAssignment(property)) target(property.expression)
        }
      } else if (ts.isSpreadElement(node)) target(node.expression)
      else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) target(node.left)
    }
    /** @param {ts.Node} node */
    function writes(node) {
      if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
        && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) target(node.left)
      else if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node))
        && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator)) target(node.operand)
      else if ((ts.isForInStatement(node) || ts.isForOfStatement(node)) && !ts.isVariableDeclarationList(node.initializer)) target(node.initializer)
      ts.forEachChild(node, writes)
    }
    writes(tree)
    binding = { checker, mutated }
    return binding
  }

  /** @param {ts.Identifier} reference @param {ts.ImportSpecifier} declaration */
  function hasImportRole(reference, declaration) {
    const { checker, mutated } = bind()
    const symbol = checker.getSymbolAtLocation(reference)
    return symbol && !mutated.has(symbol) && symbol.declarations?.length === 1 && symbol.declarations[0] === declaration
  }

  /** A transparent string expression may only reach the first argument of the
   * unshadowed standard constructor. Calls/transforms and condition tests are
   * deliberately excluded. @param {ts.Node} value */
  function regexOperand(value) {
    const { checker } = bind()
    value = enclosingStringExpression(value)
    const call = value.parent
    if (!call || !(ts.isCallExpression(call) || ts.isNewExpression(call)) || !validArgument(call, 0)
      || call.arguments?.[0] !== value) return false
    const callee = unwrapped(call.expression)
    return Boolean(callee && ts.isIdentifier(callee) && callee.text === 'RegExp' && !checker.getSymbolAtLocation(callee))
  }

  const matchingParameters = new Map(), matchingInitializers = new Map()
  /** A non-exported constant used only as a class attribute has the same role
   * as a class literal written inline. Every reference must be accounted for.
   * @param {ts.VariableDeclaration} declaration
   * @param {ts.Identifier} name */
  function classInitializer(declaration, name) {
    const statement = declaration.parent.parent
    if (!ts.isVariableStatement(statement) || statement.modifiers?.some(item => item.kind === ts.SyntaxKind.ExportKeyword)
      || ts.isSourceFile(statement.parent) && !ts.isExternalModule(tree)) return false
    const { checker, mutated } = bind()
    const symbol = checker.getSymbolAtLocation(name)
    if (!symbol || mutated.has(symbol)) return false

    let used = false
    let otherUse = false
    /** @param {ts.Node} node */
    function visit(node) {
      if (node === name || otherUse) return
      if (ts.isExportSpecifier(node) && checker.getExportSpecifierLocalTargetSymbol(node) === symbol
        || ts.isShorthandPropertyAssignment(node) && checker.getShorthandAssignmentValueSymbol(node) === symbol) {
        otherUse = true
      } else if (ts.isIdentifier(node) && node.text === name.text && checker.getSymbolAtLocation(node) === symbol) {
        if (isJsxClassOperand(node)) used = true
        else otherUse = true
      }
      ts.forEachChild(node, visit)
    }
    visit(tree)
    return used && !otherUse
  }

  /** A local helper may only use this parameter as a matching operand, its
   * length, or a transparent pattern expression passed to the global RegExp.
   * A returned/displayed parameter invalidates the proof.
   * @param {ts.Node} declaration @param {number} index */
  function matchingParameter(declaration, index) {
    const fn = callable(declaration), parameter = fn?.parameters[index]
    if (!fn?.body || !parameter || parameter.dotDotDotToken || !ts.isIdentifier(parameter.name)) return false
    if (matchingParameters.has(parameter)) return matchingParameters.get(parameter)
    const { checker } = bind(), symbol = checker.getSymbolAtLocation(parameter.name)
    let matching = false, invalid = !symbol
    /** @param {ts.Node} node */
    function visit(node) {
      if (ts.isIdentifier(node) && checker.getSymbolAtLocation(node) === symbol) {
        /** @type {ts.Node} */
        let value = node
        while (value.parent && unwrapped(value.parent) === node) value = value.parent
        const parent = value.parent
        if (parent && ts.isPropertyAccessExpression(parent) && parent.expression === value && parent.name.text === 'length') { /* exact matching-length bookkeeping */ }
        else if (parent && ts.isCallExpression(parent) && validArgument(parent, 0) && parent.arguments[0] === value
          && ts.isPropertyAccessExpression(parent.expression) && matchingMethods.has(parent.expression.name.text)) matching = true
        else if (regexOperand(value)) matching = true
        else invalid = true
      }
      ts.forEachChild(node, visit)
    }
    visit(fn.body)
    const result = matching && !invalid
    matchingParameters.set(parameter, result)
    return result
  }

  return {
    /** A function-local constant is a matcher fragment only if every reference
     * has that proven role. Never classify by its variable name or language.
     * @param {ts.Node} node */
    roleForInitializer(node) {
      const declaration = node.parent
      if (!ts.isStringLiteralLike(node) || !declaration || !ts.isVariableDeclaration(declaration)
        || declaration.initializer !== node || !ts.isIdentifier(declaration.name)
        || !ts.isVariableDeclarationList(declaration.parent)
        || !(declaration.parent.flags & ts.NodeFlags.Const)) return
      if (classOperands.has(declaration.name.text) && classInitializer(declaration, declaration.name)) return 'style-or-test-identity'
      if (!regexOperands.has(declaration.name.text)) return
      if (matchingInitializers.has(declaration)) return matchingInitializers.get(declaration)
      /** @type {ts.Node | undefined} */
      let scope = declaration.parent
      while (scope && !ts.isSourceFile(scope) && !ts.isFunctionLike(scope)) scope = scope.parent
      if (!scope || ts.isSourceFile(scope) || !('body' in scope) || !scope.body) return
      const { checker, mutated } = bind(), symbol = checker.getSymbolAtLocation(declaration.name)
      let matching = false, invalid = !symbol || mutated.has(symbol)
      /** @param {ts.Node} value */
      const visit = value => {
        if (value === declaration.name) return
        if (ts.isIdentifier(value) && checker.getSymbolAtLocation(value) === symbol) {
          if (regexOperand(value)) matching = true
          else invalid = true
        }
        ts.forEachChild(value, visit)
      }
      visit(scope.body)
      const result = matching && !invalid ? 'local-matching-rule' : undefined
      matchingInitializers.set(declaration, result)
      return result
    },
    /**
     * Return a retained-token kind only when this exact argument has a proven role.
     * @param {Call} call @param {number} argumentIndex
     */
    roleForArgument(call, argumentIndex) {
      if (!validArgument(call, argumentIndex)) return
      const api = propertyRole(call, argumentIndex)
      if (api) return api
      const expression = unwrapped(call.expression)
      if (!expression || !ts.isIdentifier(expression)) return
      const name = expression.text
      const fieldReader = fieldReaderImports.get(name)
      if (fieldReader && ts.isCallExpression(call) && !call.questionDotToken && argumentIndex === fieldReader.index) {
        const argument = call.arguments[argumentIndex]
        if (ts.isStringLiteralLike(argument) && fieldReader.fields.includes(argument.text)
          && hasImportRole(expression, fieldReader.declaration)) return 'project-field-selector-identity'
      }
      const mcpError = mcpErrorImports.get(name)
      if (mcpError && ts.isNewExpression(call) && argumentIndex === 0) {
        const state = unwrapped(call.arguments?.[0])
        if (state && ts.isStringLiteralLike(state) && ['not_available', 'conflict', 'invalid_input'].includes(state.text)
          && hasImportRole(expression, mcpError)) return 'mcp-action-state-identity'
      }
      const worldError = worldErrorImports.get(name)
      if (worldError && argumentIndex === 0 && (worldError.constructorCall ? ts.isNewExpression(call) : ts.isCallExpression(call) && !call.questionDotToken)) {
        const code = unwrapped(call.arguments?.[0])
        if (code && ts.isStringLiteralLike(code) && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(code.text)
          && hasImportRole(expression, worldError.declaration)) return 'world-contract-error-code-identity'
      }
      if (argumentIndex === 0 && globalEvents.has(name)) {
        const { checker } = bind()
        if (!checker.getSymbolAtLocation(expression)) return 'event-identity'
      }
      if (!candidates.has(name)) return
      const { checker, mutated } = bind()
      const symbol = checker.getSymbolAtLocation(expression)
      if (!symbol || mutated.has(symbol)) return
      const declarations = symbol.declarations ?? []
      const implementations = declarations.filter(declaration => callable(declaration))
      // Overload signatures may share the symbol, but imports, parameters and
      // unrelated/redeclared bindings cannot prove the runtime argument role.
      if (implementations.length !== 1 || declarations.some(declaration => !callable(declaration)
        && !(ts.isFunctionDeclaration(declaration) && !declaration.body))) return
      if (codeParameter(implementations[0], argumentIndex)) return 'local-code-identity'
      if (matchingParameter(implementations[0], argumentIndex)) return 'local-matching-rule'
    },
  }
}
