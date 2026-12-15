import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import ts from 'typescript'
import { collectCodeText } from './collect-source-text.mjs'
import { parsePromptResource, assertPromptTranslation } from '../../src/i18n/prompt-contract.mjs'

export const NOVEL_PROMPT_SOURCE_FILES = ['src/lib/ai/prompt-seeds-novel.ts', 'src/lib/ai/prompt-seed-bindings-novel.ts']
export const NOVEL_PROMPT_PROJECTION_MANIFEST = 'docs/roadmap/internationalization-novel-prompt-manifest.json'
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const sha = value => createHash('sha256').update(value).digest('hex')
const pointer = value => String(value).replaceAll('~', '~0').replaceAll('/', '~1')
const fail = () => { throw Error('I18N_NOVEL_PROMPT_PROJECTION_INVALID') }
// Reviewed getActive -> resolveTemplate -> resolveBuiltinPrompt, including
// edited-author preservation and atomic native-resource validation. A changed
// consumer needs an actual review; --write cannot silently bless its new bytes.
export const REVIEWED_NOVEL_PROMPT_CONSUMERS = {
  'src/i18n/builtin-prompts.ts': '47383ff529032f126e040a59ec7da7639d37e4bd7d15a6ff4e46ff1e3054f520',
  'src/stores/prompt.ts': 'ead079e40cc3e3718d4e33d4a9999337c149a95d7415228283aa53337e011592',
}
export function assertReviewedNovelPromptConsumers(sources) {
  for (const [file, hash] of Object.entries(REVIEWED_NOVEL_PROMPT_CONSUMERS)) {
    if (typeof sources.get(file) !== 'string' || sha(sources.get(file)) !== hash) throw Error('I18N_NOVEL_PROMPT_CONSUMER_REVIEW_REQUIRED')
  }
}
function readPointer(value, parts) { for (const part of parts) { if (!value || !Object.hasOwn(value, part)) fail(); value = value[part] } return value }

/** Only exact literal origins in the two compiled seed declarations qualify.
 * Equal text elsewhere is not evidence of ownership or a translated consumer. */
export function novelPromptProjection({ sources, templates, table, catalog, resources }) {
  const rows = new Map(table.rows.filter(r => r[0] === 'prompts').map(r => [r[1].slice(1), r]))
  const originals = new Map(templates.map(entry => [entry.seed.assetId, entry]))
  if (originals.size !== templates.length || !originals.size) fail()
  for (const locale of locales.slice(1)) parsePromptResource(resources[locale], catalog, locale)
  for (const [id, { seed, hash }] of originals) {
    const row = rows.get(id)
    if (!row || !isDeepStrictEqual(row[2], JSON.parse(JSON.stringify(seed))) || catalog.entries[id]?.sourceHash !== hash) fail()
    for (const [i, locale] of locales.slice(1).entries()) {
      const entry = resources[locale].entries[id]
      if (!isDeepStrictEqual(row[i + 3], entry.template)) fail()
      assertPromptTranslation(seed, entry, hash)
    }
  }
  const output = []
  for (const file of NOVEL_PROMPT_SOURCE_FILES) {
    const source = sources.get(file); if (typeof source !== 'string') fail()
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
    if (tree.parseDiagnostics.length) fail()
    const origins = new Map()
    function leaf(node, assetId, parts) {
      if (ts.isStringLiteralLike(node)) origins.set(node.getStart(tree) + ':' + node.end, { assetId, parts, source: node.text })
      else if (ts.isArrayLiteralExpression(node)) node.elements.forEach((item, i) => leaf(item, assetId, [...parts, i]))
      else if (ts.isObjectLiteralExpression(node)) for (const item of node.properties) {
        if (!ts.isPropertyAssignment(item) || !(ts.isIdentifier(item.name) || ts.isStringLiteral(item.name))) continue
        leaf(item.initializer, assetId, [...parts, item.name.text])
      }
    }
    let declaration
    function find(node) {
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)
        && node.name.text === (file === NOVEL_PROMPT_SOURCE_FILES[0] ? 'NOVEL_CONTENT_PROMPT_SEEDS_RAW' : 'NOVEL_PROMPT_SEED_BINDINGS')) declaration = node
      ts.forEachChild(node, find)
    }
    find(tree); if (!declaration?.initializer) fail()
    if (file === NOVEL_PROMPT_SOURCE_FILES[0]) {
      if (!ts.isArrayLiteralExpression(declaration.initializer)) fail()
      for (const item of declaration.initializer.elements) {
        if (!ts.isObjectLiteralExpression(item)) fail()
        const id = item.properties.find(p => ts.isPropertyAssignment(p)
          && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === 'assetId')?.initializer
        if (!id || !ts.isStringLiteral(id) || !originals.has(id.text)) fail()
        leaf(item, id.text, [])
      }
    } else {
      if (!ts.isObjectLiteralExpression(declaration.initializer)) fail()
      for (const item of declaration.initializer.properties) {
        if (!ts.isPropertyAssignment(item) || !(ts.isIdentifier(item.name) || ts.isStringLiteral(item.name)) || !originals.has(item.name.text)) fail()
        const body = item.initializer
        if (!ts.isObjectLiteralExpression(body)) fail()
        for (const child of body.properties) if (ts.isPropertyAssignment(child) && ['variableBindings', 'applicability', 'assetId'].includes(child.name.getText(tree).replace(/^["']|["']$/g, ''))) {
          leaf(child.initializer, item.name.text, [child.name.getText(tree).replace(/^["']|["']$/g, '')])
        }
      }
    }
    const collected = collectCodeText(file, source, { includeEnglish: true })
    if (collected.parseErrors) fail()
    const bindings = [], remaining = []
    for (const record of collected.records) {
      const origin = origins.get(record.start + ':' + record.end)
      if (!origin || origin.source !== record.text || !originals.has(origin.assetId)) { remaining.push({ start: record.start, end: record.end, kind: record.kind }); continue }
      const row = rows.get(origin.assetId)
      if (readPointer(row[2], origin.parts) !== origin.source) fail()
      const values = locales.map((_, i) => readPointer(row[i + 2], origin.parts))
      if (values.some(v => typeof v !== 'string' || !v.trim())) fail()
      bindings.push({ start: record.start, end: record.end, textHash: sha(record.text), assetId: origin.assetId,
        property: '/' + origin.parts.map(pointer).join('/'), references: [['prompts', '/' + origin.assetId]],
        localeValueHashes: Object.fromEntries(locales.map((locale, i) => [locale, sha(values[i])])) })
    }
    output.push({ source: file, sourceHash: sha(source), bindings, remaining })
  }
  return { schema: 'storyforge.i18n.novel-prompt-projection.v1', locales, assets: [...originals.keys()].sort(), sources: output,
    maintenance: 'i18n/translations.json', consumer: 'src/i18n/builtin-prompts.ts:resolveBuiltinPrompt',
    boundary: 'Compiled source definitions only; author-edited templates and unrelated literals are not covered.' }
}

/** Reject a newly discovered literal importer until its actual consumer is reviewed. */
export function novelPromptLiteralImporters(sources) {
  const found = new Map(NOVEL_PROMPT_SOURCE_FILES.map(file => [file, new Set()]))
  for (const [file, source] of sources) {
    if (!/prompt-seeds-novel|prompt-seed-bindings-novel/.test(source)) continue
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
    function visit(node) {
      const specifier = ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier
        : ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : undefined
      if (specifier && ts.isStringLiteral(specifier)) {
        const resolved = specifier.text.startsWith('@/') ? 'src/' + specifier.text.slice(2)
          : specifier.text.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier.text)) : ''
        const target = /\.[cm]?[jt]sx?$/.test(resolved) ? resolved : resolved + '.ts'
        if (found.has(target)) found.get(target).add(file)
      }
      ts.forEachChild(node, visit)
    }
    visit(tree)
  }
  const result = Object.fromEntries([...found].map(([target, files]) => [target, [...files].sort()]))
  const expected = { [NOVEL_PROMPT_SOURCE_FILES[0]]: ['src/i18n/builtin-prompts.ts', 'src/stores/prompt.ts'],
    [NOVEL_PROMPT_SOURCE_FILES[1]]: [NOVEL_PROMPT_SOURCE_FILES[0]] }
  if (!isDeepStrictEqual(result, expected)) throw Error('I18N_NOVEL_PROMPT_CONSUMER_REVIEW_REQUIRED')
  return result
}

async function main() {
  const mode = process.argv[2]; if (!['--write', '--check'].includes(mode)) fail()
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), read = file => fs.readFileSync(path.join(root, file), 'utf8')
  assertReviewedNovelPromptConsumers(new Map(Object.keys(REVIEWED_NOVEL_PROMPT_CONSUMERS).map(file => [file, read(file)])))
  const bundled = await build({ stdin: { resolveDir: root, contents: `import {NOVEL_CONTENT_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds-novel';
    import {builtinPromptContentHash} from './src/lib/ai/builtin-prompt-content';
    export const load=()=>Promise.all(NOVEL_CONTENT_PROMPT_SEEDS.map(async seed=>({seed,hash:await builtinPromptContentHash(seed)})));` }, bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent' })
  const templates = await (await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'))).load()
  const table = JSON.parse(read('i18n/translations.json')), catalog = JSON.parse(read('src/i18n/prompts/catalog.json')),
    resources = Object.fromEntries(locales.slice(1).map(locale => [locale, JSON.parse(read(`src/i18n/prompts/${locale}.json`))]))
  const sources = new Map(NOVEL_PROMPT_SOURCE_FILES.map(file => [file, read(file)]))
  const result = novelPromptProjection({ sources, templates, table, catalog, resources })
  const codeFiles = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', 'src/*.ts', 'src/*.tsx'],
    { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).split('\0').filter(Boolean)
  result.literalImporters = novelPromptLiteralImporters(new Map(codeFiles.map(file => [file, read(file)])))
  const evidence = [...new Set([...NOVEL_PROMPT_SOURCE_FILES, ...Object.values(result.literalImporters).flat(),
    'src/lib/ai/builtin-prompt-content.ts', 'src/lib/ai/builtin-prompt-signature.ts', 'src/i18n/content-signature.mjs', 'src/i18n/prompt-contract.mjs',
    'src/i18n/prompts/catalog.json', ...locales.slice(1).map(locale => `src/i18n/prompts/${locale}.json`), 'i18n/translations.json'])]
  result.evidence = evidence.map(file => ({ path: file, sha256: sha(read(file)) }))
  result.generatorHash = sha(read('scripts/i18n/project-novel-prompt-projection.mjs'))
  const text = JSON.stringify(result, null, 2) + '\n', file = path.join(root, NOVEL_PROMPT_PROJECTION_MANIFEST)
  if (mode === '--write') fs.writeFileSync(file, text)
  else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) throw Error('I18N_NOVEL_PROMPT_PROJECTION_STALE')
  process.stdout.write(JSON.stringify({ assets: result.assets.length, sources: result.sources.length,
    bindings: result.sources.reduce((n, s) => n + s.bindings.length, 0), remaining: result.sources.reduce((n, s) => n + s.remaining.length, 0) }) + '\n')
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
