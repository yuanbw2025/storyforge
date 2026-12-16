import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

/** @typedef {{key: string; parameters: string[]; start: number; end: number}} PluginSourceBinding */

// Resource dependencies of the shipped reference modules. This inventories
// actual SDK calls without executing plugins or asserting whole-source coverage.
/** @param {string} source @param {string} file @returns {PluginSourceBinding[]} */
export function pluginSourceBindings(source, file) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  if (!('parseDiagnostics' in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length)
    throw Error('I18N_PLUGIN_SOURCE_SYNTAX')
  const contextTypes = new Set()
  for (const statement of tree.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)
      || statement.moduleSpecifier.text !== '@storyforge/plugin-sdk') continue
    const bindings = statement.importClause?.namedBindings
    if (bindings && ts.isNamedImports(bindings)) for (const element of bindings.elements) {
      if ((element.propertyName ?? element.name).text === 'ExtensionContext') contextTypes.add(element.name.text)
    }
  }
  const exported = tree.statements.filter(ts.isExportAssignment).find(statement => !statement.isExportEquals)
  if (!exported || !ts.isObjectLiteralExpression(exported.expression)) return []
  const activate = exported.expression.properties.filter(ts.isMethodDeclaration).find(member => member.name.getText(tree) === 'activate')
  const parameter = activate?.parameters[0]
  if (!activate?.body || !parameter || !ts.isIdentifier(parameter.name) || !parameter.type
    || !ts.isTypeReferenceNode(parameter.type) || !contextTypes.has(parameter.type.typeName.getText(tree))) return []
  const context = parameter.name.text
  /** @type {PluginSourceBinding[]} */
  const bindings = []
  /** @param {ts.Node} node */
  function visit(node) {
    // Reject shadowed SDK names instead of accidentally treating another .text
    // method as the host reader. The standalone compiler checks the public type.
    if ((ts.isVariableDeclaration(node) || ts.isParameter(node) || ts.isFunctionDeclaration(node)
      || ts.isClassDeclaration(node) || ts.isBindingElement(node)) && node.name?.getText(tree) === context) {
      throw Error('I18N_PLUGIN_CONTEXT_SHADOWED')
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && node.expression.name.text === 'text' && ts.isPropertyAccessExpression(node.expression.expression)
      && node.expression.expression.name.text === 'i18n' && ts.isIdentifier(node.expression.expression.expression)
      && node.expression.expression.expression.text === context) {
      const [key, params] = node.arguments
      if (node.arguments.length < 1 || node.arguments.length > 2 || !ts.isStringLiteral(key)
        || !/^\/source_[a-f0-9]{24}$/.test(key.text)) throw Error('I18N_PLUGIN_KEY_NOT_LITERAL')
      const parameters = []
      if (params) {
        if (!ts.isObjectLiteralExpression(params)) throw Error('I18N_PLUGIN_PARAMETERS_NOT_LITERAL')
        for (const property of params.properties) {
          if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.name) && !ts.isStringLiteral(property.name)) throw Error('I18N_PLUGIN_PARAMETERS_NOT_LITERAL')
          parameters.push(property.name.text)
        }
      }
      if (new Set(parameters).size !== parameters.length) throw Error('I18N_PLUGIN_PARAMETERS_DUPLICATE')
      bindings.push({key: key.text, parameters: parameters.sort(), start: node.getStart(tree), end: node.end})
    }
    ts.forEachChild(node, visit)
  }
  visit(activate.body)
  return bindings
}

/** @param {string} root */
export function referencePluginSourceBindings(root) {
  const directory = path.join(root, 'examples/plugins')
  if (!fs.existsSync(directory)) return []
  const realRoot = fs.realpathSync(root), files = []
  for (const folder of fs.readdirSync(directory, {withFileTypes: true}).sort((a,b) => a.name.localeCompare(b.name, 'en'))) {
    if (folder.isSymbolicLink()) throw Error('I18N_PLUGIN_SOURCE_OUTSIDE_ROOT')
    if (!folder.isDirectory()) continue
    const file = path.posix.join('examples/plugins', folder.name, 'src/index.tsx'), absolute = path.join(root, file)
    if (!fs.existsSync(absolute)) continue
    if (!fs.realpathSync(absolute).startsWith(realRoot + path.sep)) throw Error('I18N_PLUGIN_SOURCE_OUTSIDE_ROOT')
    files.push({file, bindings: pluginSourceBindings(fs.readFileSync(absolute, 'utf8'), file)})
  }
  return files
}
