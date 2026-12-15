import path from 'node:path'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual as same } from 'node:util'
import { build } from 'esbuild'
import ts from 'typescript'
import { collectCodeText } from './collect-source-text.mjs'

export const CRAFT_PROMPT_SOURCE = 'src/lib/ai/prompt-seeds-craft.ts'
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const sha = value => createHash('sha256').update(value).digest('hex')
const fail = () => { throw Error('I18N_CRAFT_PROMPT_ORIGIN_INVALID') }
const property = parts => '/' + parts.map(p => String(p).replaceAll('~', '~0').replaceAll('/', '~1')).join('/')
const at = (value, parts) => parts.reduce((v, p) => v?.[p], value)
const displayed = parts => /^(?:name|description|systemPrompt|userPromptTemplate)$/.test(parts.join('/'))
  || /^variableBindings\/\d+\/(?:label|placeholder)$/.test(parts.join('/'))
  || /^examples\/(?:good|bad)\/\d+\/(?:text|note)$/.test(parts.join('/'))

/** Only the existing closed factory and literal specs may be replayed. There
 * are no runtime imports, side effects, external values, getters or calls. */
export function assertStaticCraftFactory(source) {
  const tree = ts.createSourceFile(CRAFT_PROMPT_SOURCE, source, ts.ScriptTarget.Latest, true)
  if (tree.parseDiagnostics.length) fail()
  let factory, system, seeds
  for (const statement of tree.statements) {
    if (ts.isImportDeclaration(statement)) { if (!statement.importClause?.isTypeOnly) fail(); continue }
    if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) continue
    if (ts.isFunctionDeclaration(statement) && statement.name?.text === 'craft' && !factory
      && !statement.modifiers?.length && !statement.asteriskToken) { factory = statement; continue }
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)
      || statement.declarationList.declarations.length !== 1) fail()
    const declaration = statement.declarationList.declarations[0]
    if (!ts.isIdentifier(declaration.name)) fail()
    if (declaration.name.text === 'CRAFT_SYSTEM' && !system && !statement.modifiers?.length) system = declaration
    else if (declaration.name.text === 'CRAFT_PROMPT_SEEDS' && !seeds
      && statement.modifiers?.length === 1 && statement.modifiers[0].kind === ts.SyntaxKind.ExportKeyword) seeds = declaration
    else fail()
  }
  if (!factory || !system || !seeds || !ts.isStringLiteralLike(system.initializer)
    || factory.parameters.length !== 1 || factory.parameters[0].name.getText(tree) !== 'spec'
    || factory.parameters[0].initializer || factory.parameters[0].dotDotDotToken || factory.parameters[0].questionToken || factory.parameters[0].modifiers?.length
    || !factory.body || factory.body.statements.length !== 1 || !ts.isReturnStatement(factory.body.statements[0])
    || !ts.isArrayLiteralExpression(seeds.initializer)) fail()
  const members = new Set(['id', 'moduleKey', 'name', 'description', 'task', 'inputLabel', 'placeholder',
    'optionalInput', 'example', 'before', 'after', 'note'])
  function expression(node, spec = false) {
    if (!node) return false
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return expression(node.expression, spec)
    if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)) return true
    if (ts.isObjectLiteralExpression(node)) return node.properties.every(p => ts.isPropertyAssignment(p)
      && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && !['__proto__', 'constructor', 'prototype'].includes(p.name.text) && expression(p.initializer, spec)
      || spec && ts.isSpreadAssignment(p) && expression(p.expression, spec))
    if (ts.isArrayLiteralExpression(node)) return node.elements.every(n => expression(n, spec))
    if (!spec) return false
    if (ts.isIdentifier(node)) return ['spec', 'CRAFT_SYSTEM'].includes(node.text)
    if (ts.isPropertyAccessExpression(node)) return members.has(node.name.text) && expression(node.expression, spec)
    if (ts.isTemplateExpression(node)) return node.templateSpans.every(s => expression(s.expression, spec))
    if (ts.isConditionalExpression(node)) return [node.condition, node.whenTrue, node.whenFalse].every(n => expression(n, spec))
    if (ts.isPrefixUnaryExpression(node)) return node.operator === ts.SyntaxKind.ExclamationToken && expression(node.operand, spec)
    return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken
      && expression(node.left, spec) && expression(node.right, spec)
  }
  if (!expression(factory.body.statements[0].expression, true)) fail()
  for (const item of seeds.initializer.elements) if (!ts.isCallExpression(item) || item.expression.getText(tree) !== 'craft'
    || item.arguments.length !== 1 || !ts.isObjectLiteralExpression(item.arguments[0]) || !expression(item.arguments[0])) fail()
}

async function compile(root, source) {
  const result = await build({ stdin: { contents: source, resolveDir: path.join(root, path.dirname(CRAFT_PROMPT_SOURCE)),
    sourcefile: path.basename(CRAFT_PROMPT_SOURCE), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent' })
  return (await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))).CRAFT_PROMPT_SEEDS
}

/** Mark text expressions without changing their evaluation; stripping marks
 * must restore every compiled field exactly. Origins bind only when every use
 * reaches an existing translated display/instruction field of the same asset. */
export async function craftedPromptOrigins({ root, source, templates, rows }) {
  assertStaticCraftFactory(source)
  const found = collectCodeText(CRAFT_PROMPT_SOURCE, source, { includeEnglish: true })
  if (found.parseErrors || source.includes('__SF_CRAFT_ORIGIN_')) fail()
  const records = found.records.filter(r => /\p{Script=Han}/u.test(r.text))
  if (records.some(r => !['string', 'template'].includes(r.kind))) fail()
  const marker = (i, side) => '__SF_CRAFT_ORIGIN_' + i + '_' + side + '__'
  let traced = source
  const edits = records.flatMap((r, i) => [{ at: r.start, text: '(' + JSON.stringify(marker(i, 'BEGIN')) + '+(' },
    { at: r.end, text: ')+' + JSON.stringify(marker(i, 'END')) + ')' }])
  for (const edit of edits.sort((a, b) => b.at - a.at)) traced = traced.slice(0, edit.at) + edit.text + traced.slice(edit.at)
  const [originals, marked] = await Promise.all([compile(root, source), compile(root, traced)])
  const expected = templates.filter(t => t.seed.assetId.startsWith('CRAFT-')).map(t => t.seed)
  if (!originals?.length || !same(originals, expected) || marked.length !== originals.length) fail()
  for (const seed of originals) if (!same(seed, rows.get(seed.assetId)?.[2])) fail()
  const uses = new Map(records.map((_, i) => [i, []])), forbidden = new Set()
  function restore(value, assetId, parts = []) {
    if (typeof value === 'string') {
      for (const match of value.matchAll(/__SF_CRAFT_ORIGIN_(\d+)_BEGIN__/g)) {
        const i = Number(match[1]); if (!uses.has(i) || !value.includes(marker(i, 'END'))) fail()
        if (!displayed(parts)) forbidden.add(i)
        uses.get(i).push({ assetId, parts })
      }
      return value.replace(/__SF_CRAFT_ORIGIN_\d+_(?:BEGIN|END)__/g, '')
    }
    if (Array.isArray(value)) return value.map((v, i) => restore(v, assetId, [...parts, i]))
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, restore(v, assetId, [...parts, k])]))
    return value
  }
  if (!same(originals, marked.map((seed, i) => restore(seed, originals[i].assetId)))) fail()
  const bindings = [], remaining = []
  for (const [i, record] of records.entries()) {
    if (!uses.get(i).length || forbidden.has(i)) { remaining.push({ start: record.start, end: record.end, kind: record.kind }); continue }
    const projections = [...new Map(uses.get(i).map(({ assetId, parts }) => {
      const row = rows.get(assetId), values = locales.map((_, n) => at(row?.[n + 2], parts))
      if (values.some(v => typeof v !== 'string' || !v.trim())) fail()
      return [assetId + '\0' + property(parts), { assetId, property: property(parts), valueRole: 'compiled-native-field',
        localeValueHashes: Object.fromEntries(locales.map((locale, n) => [locale, sha(values[n])])) }]
    })).values()]
    bindings.push({ start: record.start, end: record.end, textHash: sha(record.text),
      references: [...new Set(projections.map(p => p.assetId))].sort().map(id => ['prompts', '/' + id]), projections })
  }
  return { source: CRAFT_PROMPT_SOURCE, sourceHash: sha(source), bindings, remaining,
    compilerTrace: { templates: originals.length, origins: records.length, nativeUses: [...uses.values()].reduce((n, v) => n + v.length, 0),
      fullCompiledContentRestoredExactly: true, staticFactoryOnly: true } }
}
