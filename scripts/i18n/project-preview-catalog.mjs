import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { collectRepositorySource } from './collect-source-text.mjs'
import { projectResourceRows } from './registered-project-copy.mjs'
import { findHan } from './inventory.mjs'
import { validateSourceTranslation } from './translation-controls.mjs'
import { collectProjectCopyBindings } from './project-copy-bindings.mjs'

const sourceFile = 'ui-preview/src/catalog.ts'
const outputFile = 'ui-preview/src/catalog.generated.ts'
const manifestFile = 'docs/roadmap/internationalization-preview-catalog-manifest.json'
const exports = ['products', 'allPages', 'stages', 'chapters', 'prose', 'people']
const bindings = ['p', 'home', 'world', 'long', 'short', 'script', 'comic', 'motion', 'configs', 'upper', 'community', ...exports]
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @param {string} value */
const sha = value => createHash('sha256').update(value).digest('hex')
// Exact authoring/navigation roles where the source registry lists several
// existing translations. No first-match or runtime source-text lookup.
const vocabulary = new Map([
  ['剧本', ['core', '/nav/screenplay']], ['漫画', ['core', '/nav/comic']],
  ['世界引擎', ['core', '/nav/worldEngine']], ['作品', ['core', '/terms/work']],
  ['故事设计', ['domain:short-novel', '/storyDesign']], ['场景细纲', ['domain:detail-ui', '/title']],
  ['正文', ['domain:master-ui', '/domainProse']], ['故事线', ['domain:canon-context', '/table_storyArcs']],
  ['角色驱动', ['domain:world-engine', '/module_character_driven_plot']],
  ['故事年表', ['domain:canon-context', '/table_storyTimelineEvents']],
  ['修炼进度', ['domain:canon-context', '/table_cultivationProgress']],
  ['版本与导出', ['domain:master-ui', '/versionsAndExport']], ['创作意图', ['domain:short-novel', '/intent']],
  ['剧本编辑', ['domain:screenplay-ui', '/msg_0ee53f44ea']], ['跑团', ['core', '/nav/ttrpg']],
  ['角色聊天', ['core', '/nav/characterChat']], ['AI 小镇', ['core', '/nav/aiTown']],
  ['文字冒险', ['core', '/nav/textAdventure']], ['文字开放世界', ['core', '/nav/openWorld']],
  ['作品库', ['domain:character-interaction', '/chatPage79']],
  ['社区与发行', ['domain:world-engine', '/page_community']],
])

/** The canonical read-only design fixture retains its machine identities.
 * This derived factory contains resource addresses, never editable translations.
 * @param {string} root @param {{source?: string; table?: TranslationTable}} inputs */
export function projectPreviewCatalog(root, inputs = {}) {
  const source = inputs.source ?? fs.readFileSync(path.join(root, sourceFile), 'utf8')
  const table = inputs.table ?? JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const tree = ts.createSourceFile(sourceFile, source, ts.ScriptTarget.Latest, true)
  if (!('parseDiagnostics' in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length
    || /\bsfCatalogCopy\b/.test(source)) throw Error('I18N_PREVIEW_CATALOG_SOURCE_INVALID')
  if (tree.statements.some(statement => !ts.isTypeAliasDeclaration(statement) && !ts.isVariableStatement(statement))) throw Error('I18N_PREVIEW_CATALOG_UNREVIEWED_STATEMENT')
  const result = collectRepositorySource({ table, includeEnglish: true, reviews: new Map(),
    files: [{ path: sourceFile, sha256: sha(source), area: 'website-and-preview', status: 'text-scanned', han: findHan(source) }],
    readFile: () => source })
  const indexed = result.indexed[0]
  if (!indexed || indexed.parseErrors || indexed.uncollectedHanSpans?.length) throw Error('I18N_PREVIEW_CATALOG_COVERAGE_INVALID')
  const master = new Map(projectResourceRows(table).map(row => [row.key, row]))
  /** @type {Map<string, ProjectResourceRow>} */
  const registered = new Map()
  for (const row of master.values()) if (row.reference) registered.set(row.reference.join('\0'), row)
  /** @type {Map<string, ts.Node>} */
  const nodes = new Map()
  /** @type {{start: number; end: number; value: string}[]} */
  const edits = []
  /** @type {Map<string, ProjectResourceRow>} */
  const used = new Map()
  /** @type {Map<string, string>} */
  const textKeys = new Map()
  const sources = []
  /** @param {ts.Node} node @param {string} name */
  const named = (node, name) => ts.isIdentifier(node) && node.text === name
  /** @param {ts.Node} node @param {string} owner @param {string} name */
  const member = (node, owner, name) => ts.isPropertyAccessExpression(node) && !node.questionDotToken && named(node.expression, owner) && node.name.text === name
  /** @param {ts.CallExpression} node */
  function approvedCall(node) {
    const expression = node.expression
    if (node.questionDotToken) return false
    if (named(expression, 'p') || member(expression, 'Object', 'entries') || member(expression, 'cover', 'split') || member(expression, 'products', 'flatMap')) return true
    if (!ts.isPropertyAccessExpression(expression) || expression.questionDotToken) return false
    const owner = expression.expression
    return expression.name.text === 'map' && (member(owner, 'product', 'pages')
      || ts.isCallExpression(owner) && member(owner.expression, 'Object', 'entries') && owner.arguments.length === 1 && named(owner.arguments[0], 'configs'))
      || expression.name.text === 'filter' && ts.isCallExpression(owner) && member(owner.expression, 'cover', 'split')
  }
  /** @param {ts.Node} node */
  function scan(node) {
    if (ts.isCallExpression(node) && !approvedCall(node) || ts.isNewExpression(node) || ts.isAwaitExpression(node)
      || ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) throw Error('I18N_PREVIEW_CATALOG_UNREVIEWED_CALL')
    nodes.set(node.getStart(tree) + ':' + node.end, node); ts.forEachChild(node, scan)
  }
  scan(tree)
  for (const occurrence of indexed.occurrences) {
    const { start, end, line } = occurrence
    if (start === undefined || end === undefined) throw Error('I18N_PREVIEW_CATALOG_SOURCE_UNBOUND:' + line)
    const node = nodes.get(start + ':' + end)
    if (!node || !ts.isStringLiteralLike(node)) throw Error('I18N_PREVIEW_CATALOG_SOURCE_UNBOUND:' + line)
    const selected = vocabulary.get(node.text)
    const key = selected ? registered.get(selected.join('\0'))?.key
      : ['创作模式', '主要角色', '作品管理'].includes(node.text) ? '/source_' + sha(node.text).slice(0, 24)
        : occurrence.lookupKey || (occurrence.references?.length === 1 && occurrence.references[0][0] === 'domain:project-source' ? occurrence.references[0][1] : undefined)
    if (!key) throw Error('I18N_PREVIEW_CATALOG_SOURCE_UNBOUND:' + line)
    const row = master.get(key)
    if (!row || occurrence.params?.length || row.source !== node.text
      || row.row.slice(2).some(value => typeof value !== 'string' || !value.trim())) throw Error('I18N_PREVIEW_CATALOG_SOURCE_UNBOUND:' + line)
    for (const [index, locale] of ['en', 'fr', 'de', 'it', 'es'].entries()) {
      const target = row.row[index + 3]
      if (typeof target !== 'string' || !validateSourceTranslation(row.source, target, { targetLocale: locale }).valid) throw Error('I18N_PREVIEW_CATALOG_TRANSLATION_INVALID:' + key + ':' + locale)
      // Compact Fields strings are display labels/initial values plus an unchanged widget type.
      if (row.source.includes('|')) {
        const before = row.source.split('|'), after = target.split('|')
        if (before.length !== after.length || before.length === 3 && before[2] !== after[2]) throw Error('I18N_PREVIEW_CATALOG_FIELD_TYPE_CHANGED')
      }
      if (JSON.stringify(row.source.match(/\bS[123]\b/g) ?? []) !== JSON.stringify(target.match(/\bS[123]\b/g) ?? [])) throw Error('I18N_PREVIEW_CATALOG_STAGE_CHANGED')
    }
    used.set(key, row)
    if (textKeys.has(node.text) && textKeys.get(node.text) !== key) throw Error('I18N_PREVIEW_CATALOG_AMBIGUOUS_GROUP')
    textKeys.set(node.text, key)
    sources.push({ start, end, line, key,
      reference: row.reference ?? ['domain:project-source', key], textHash: sha(node.text), masterSourceHash: row.sourceHash })
    edits.push({ start, end, value: 'sfCatalogCopy.text(' + JSON.stringify(key) + ')' })
  }
  const actualExports = []
  for (const statement of tree.statements) {
    if (ts.isTypeAliasDeclaration(statement)) {
      edits.push({ start: statement.getStart(tree), end: statement.end, value: '' })
    } else if (ts.isVariableStatement(statement)) {
      const modifier = statement.modifiers?.find(item => item.kind === ts.SyntaxKind.ExportKeyword)
      if (modifier) {
        actualExports.push(...statement.declarationList.declarations.map(item => item.name.getText(tree)))
        edits.push({ start: modifier.getStart(tree), end: modifier.end, value: '' })
      }
    } else throw Error('I18N_PREVIEW_CATALOG_UNREVIEWED_STATEMENT')
  }
  if (JSON.stringify(actualExports) !== JSON.stringify(exports)) throw Error('I18N_PREVIEW_CATALOG_EXPORT_CHANGED')
  const actualBindings = tree.statements.filter(ts.isVariableStatement).flatMap(statement => statement.declarationList.declarations.map(item => item.name.getText(tree)))
  if (JSON.stringify(actualBindings) !== JSON.stringify(bindings)) throw Error('I18N_PREVIEW_CATALOG_BINDINGS_CHANGED')
  const groupKeys = ['游玩', '制作台 · S2', '制作台 · S3'].map(value => {
    const key = textKeys.get(value)
    if (!key) throw Error('I18N_PREVIEW_CATALOG_GROUP_MISSING')
    return key
  })
  let body = source
  for (const edit of edits.sort((a, b) => b.start - a.start)) body = body.slice(0, edit.start) + edit.value + body.slice(edit.end)
  const generated = '// Generated by scripts/i18n/project-preview-catalog.mjs; edit the canonical fixture and the one master table.\n'
    + '// Canonical source SHA-256: ' + sha(source) + '\n'
    + "import type { Page, Product } from './catalog'\n"
    + "import type { LangCode } from '../../src/i18n/catalog'\n"
    + "import { projectCopyTranslator } from '../../src/i18n/project-copy'\n"
    + 'export function createPreviewCatalog(locale: LangCode) {\nconst sfCatalogCopy = projectCopyTranslator(locale)\n'
    + body.trim() + '\nreturn { ' + exports.join(', ') + ', groups: { play: sfCatalogCopy.text(' + JSON.stringify(groupKeys[0])
    + '), builder: [sfCatalogCopy.text(' + JSON.stringify(groupKeys[1]) + '), sfCatalogCopy.text(' + JSON.stringify(groupKeys[2]) + ')] } }\n}\n'
  const generatedTree = ts.createSourceFile(outputFile, generated, ts.ScriptTarget.Latest, true)
  if (!('parseDiagnostics' in generatedTree) || !Array.isArray(generatedTree.parseDiagnostics) || generatedTree.parseDiagnostics.length)
    throw Error('I18N_PREVIEW_CATALOG_GENERATED_INVALID')
  const readers = collectProjectCopyBindings(generatedTree), expected = new Map(), actual = new Map()
  for (const key of [...sources.map(item => item.key), ...groupKeys]) expected.set(key, (expected.get(key) ?? 0) + 1)
  for (const reader of readers) actual.set(reader.key, (actual.get(reader.key) ?? 0) + 1)
  if (JSON.stringify([...expected].sort()) !== JSON.stringify([...actual].sort())) throw Error('I18N_PREVIEW_CATALOG_READER_PROOF_INVALID')
  const ordered = [...used].sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
  const manifest = { schema: 'storyforge.i18n.preview-catalog.v1', source: { path: sourceFile, sha256: sha(source) },
    runtime: { path: outputFile, sha256: sha(generated), readers: readers.length },
    locales: ['zh-CN', 'en', 'fr', 'de', 'it', 'es'],
    resourceHashes: Object.fromEntries(['zh-CN', 'en', 'fr', 'de', 'it', 'es'].map((locale, index) => [locale,
      sha(JSON.stringify(ordered.map(([key, resource]) => [key, resource.row[index + 2]])))])),
    sources, groupMetadataKeys: groupKeys }
  return { outputFile, generated, manifestFile, manifest: JSON.stringify(manifest, null, 2) + '\n',
    sourceHash: sha(source), occurrences: indexed.occurrences.length, keys: used.size, readers: readers.length }
}

function main() {
  if (process.argv.length !== 3 || !['--write', '--check'].includes(process.argv[2])) throw Error('Usage: project-preview-catalog.mjs --write|--check')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), output = projectPreviewCatalog(root), changed = []
  for (const [relative, content] of [[output.outputFile, output.generated], [output.manifestFile, output.manifest]]) {
    const file = path.join(root, relative), current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
    if (current === content) continue
    if (process.argv[2] !== '--write') throw Error('I18N_PREVIEW_CATALOG_PROJECTION_STALE')
    fs.writeFileSync(file, content); changed.push(relative)
  }
  console.log(JSON.stringify({ sourceHash: output.sourceHash, occurrences: output.occurrences, keys: output.keys,
    readers: output.readers, changed, write: process.argv[2] === '--write' }))
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
