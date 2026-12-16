import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createMarkdownRenderer } from 'vitepress'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { findHan } from './inventory.mjs'
import { DOCUMENT_LOCALES, resolveDocumentMessage } from './project-documents.mjs'
import { documentControls } from './project-readmes.mjs'

const sourceFile = 'docs/AI-FUNCTIONS-MANUAL.generated.md'
const manifestFile = 'docs/roadmap/internationalization-ai-manual-manifest.json'
const locales = DOCUMENT_LOCALES.slice(1)
const sourceCatalog = 'domain:project-source'
const parameterizedBlocks = [
  {
    pattern: /^共 (\d+) 个唯一 moduleKey，(\d+) 条内置模板定义。$/,
    source: '共 {modules} 个唯一 moduleKey，{templates} 条内置模板定义。',
    parameters: ['modules', 'templates'],
  },
  {
    pattern: /^共 (\d+) 个上下文源。assembleContext\(\{ sourceKeys \}\) 按 key 装配。$/,
    source: '共 {count} 个上下文源。assembleContext({{ sourceKeys }}) 按 key 装配。',
    parameters: ['count'],
  },
  {
    pattern: /^共 (\d+) 个 category。\n未分类调用: (\d+) 个。动态 category 调用: (\d+) 个。$/,
    source: '共 {categories} 个 category。\n未分类调用: {uncategorized} 个。动态 category 调用: {dynamic} 个。',
    parameters: ['categories', 'uncategorized', 'dynamic'],
  },
  {
    pattern: /^共 (\d+) 个操作级绑定。运行时按 entryId 校验 category 和 Skill；采纳权限不由文字说明决定。显式 outputModality=audio\/image 分别使用冻结音频执行器或临时图片预览执行器，文本入口不补默认字段。$/,
    source: '共 {count} 个操作级绑定。运行时按 entryId 校验 category 和 Skill；采纳权限不由文字说明决定。显式 outputModality=audio/image 分别使用冻结音频执行器或临时图片预览执行器，文本入口不补默认字段。',
    parameters: ['count'],
  },
  {
    pattern: /^生成时间基准:commit \x60([0-9a-f]{7,40})\x60$/,
    source: '生成时间基准:commit `{revision}`',
    parameters: ['revision'],
  },
]
const tableHeaders = new Map([
  ['| ID | 目标表 | 领域策略注册表 | 唯一入口 | 复审日期 |', 5],
  ['| category | 触发文件 |', 2],
])

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {TranslationTable['rows'][number]} TranslationRow */
/** @typedef {import('./project-documents.mjs').DocumentOccurrence & {textHash?: string; context?: string}} Occurrence */
/** @typedef {[string, string]} Reference */
/** @typedef {{start: number; end: number; textHash: string; reference: Reference; translations: string[]}} NativeBinding */
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {string} reason @returns {never} */
const fail = reason => { throw Error('I18N_AI_MANUAL_' + reason) }
/** @param {string} locale */
const targetFile = locale => sourceFile.replace(/\.md$/, '.' + locale + '.md')
/** @param {string} source @returns {Reference} */
const sourceReference = source => [sourceCatalog, '/source_' + sha(source).slice(0, 24)]

/** @param {ReadonlyMap<string, TranslationRow>} rows @param {string} source @param {Record<string, string>} values */
function registeredCopy(rows, source, values) {
  const reference = sourceReference(source)
  const row = rows.get(reference.join('\0'))
  if (!row || row[2] !== source || row.length !== DOCUMENT_LOCALES.length + 2) fail('RESOURCE_MISSING:' + source)
  const expected = messageParameters(source).sort().join(',')
  const translations = DOCUMENT_LOCALES.map((locale, i) => {
    const value = row[i + 2]
    if (typeof value !== 'string' || !value.trim()) return fail('RESOURCE_MISSING:' + reference[1] + ':' + locale)
    if (messageParameters(value).sort().join(',') !== expected) fail('RESOURCE_PARAMETERS_CHANGED:' + reference[1] + ':' + locale)
    return formatMessage(locale, reference[1], value, values)
  })
  return { reference, translations }
}

/** @param {ReadonlyMap<string, TranslationRow>} rows @param {string} original */
function renderStructuredBlock(rows, original) {
  const block = original.trimEnd()
  for (const { pattern, source, parameters } of parameterizedBlocks) {
    const match = pattern.exec(block)
    if (!match) continue
    const values = Object.fromEntries(parameters.map((key, i) => [key, match[i + 1]]))
    const { reference, translations } = registeredCopy(rows, source, values)
    if (translations[0] !== block) fail('SOURCE_PARAMETERS_CHANGED')
    return { reference, translations: translations.map(text => text + original.slice(block.length)) }
  }
  const [heading, divider, ...body] = original.split('\n')
  const columns = tableHeaders.get(heading)
  if (columns === undefined) return undefined
  if (divider !== '|' + '---|'.repeat(columns) || !body.length || body.some(line =>
    !line.startsWith('| `') || !line.endsWith(' |') || line.split('|').length !== columns + 2 || /\p{Script=Han}/u.test(line))) fail('TABLE_BODY_CHANGED')
  const { reference, translations } = registeredCopy(rows, heading, {})
  const localized = translations.map(label => {
    if (!label.startsWith('| ') || !label.endsWith(' |') || label.includes('\n') || label.split('|').length !== columns + 2) fail('TABLE_HEADING_CHANGED')
    return [label, divider, ...body].join('\n')
  })
  return { reference, translations: localized }
}

/** The context table quotes the same source key that indexes the node
 * workspace's registered label. This disambiguates shared Chinese captions.
 * @param {Occurrence} entry @param {readonly string[]} lines */
function contextReference(entry, lines) {
  if (entry.context !== 'CONTEXT_SOURCES.column.1' || !entry.line) return undefined
  const id = /^\| \x60([A-Za-z0-9._-]+)\x60 \| /.exec(lines[entry.line - 1])?.[1]
  if (!id) return undefined
  const key = '/source_' + id.replace(/[.-]/g, char => char === '.' ? '__dot__' : '__dash__')
  return entry.references.find(ref => ref[0] === 'domain:node-workspace' && ref[1] === key)
}

/** @param {string} source @param {TranslationTable} table @param {Occurrence[]} occurrences */
export function buildAiManualEditions(source, table, occurrences) {
  const rows = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  const lines = source.split('\n')
  /** @type {NativeBinding[]} */
  const bindings = []
  let cursor = 0
  for (const entry of occurrences) {
    const { start, end, textHash } = entry
    if (start === undefined || end === undefined || start < cursor || end <= start || end > source.length) fail('SOURCE_SPAN_CHANGED')
    cursor = end
    const original = source.slice(start, end)
    if (typeof textHash !== 'string' || sha(original) !== textHash) fail('SOURCE_TEXT_CHANGED:' + entry.line)
    const structured = renderStructuredBlock(rows, original)
    if (structured) {
      bindings.push({ start, end, textHash, reference: structured.reference, translations: structured.translations })
      continue
    }
    const context = contextReference(entry, lines)
    const selected = context ? { ...entry, references: [context] } : entry
    const translations = DOCUMENT_LOCALES.map(locale => resolveDocumentMessage(rows, selected, original, locale))
    const originalIndex = DOCUMENT_LOCALES.indexOf(entry.sourceLanguage ?? 'zh-CN')
    if (translations[originalIndex]?.text !== original || translations.some(message => message.reference.join('\0') !== translations[0].reference.join('\0'))) fail('SOURCE_RESOURCE_CHANGED')
    bindings.push({ start, end, textHash, reference: translations[0].reference, translations: translations.map(message => message.text) })
  }
  return {
    bindings,
    editions: locales.map((locale, i) => {
      const chunks = []
      let offset = 0
      for (const binding of bindings) {
        chunks.push(source.slice(offset, binding.start), binding.translations[i + 1])
        offset = binding.end
      }
      chunks.push(source.slice(offset))
      return { locale, path: targetFile(locale), text: chunks.join('') }
    }),
  }
}

/** @param {string} root @param {boolean} write */
async function projectAiManual(root, write) {
  const source = fs.readFileSync(path.join(root, sourceFile), 'utf8')
  const sourceHash = sha(source)
  const table = /** @type {TranslationTable} */ (JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8')))
  const { indexed: [file] } = collectRepositorySource({ table, includeEnglish: true,
    files: [{ path: sourceFile, area: 'engineering-documents', status: 'text-scanned', sha256: sourceHash, han: findHan(source) }], readFile: () => source })
  if (!file || file.parseErrors || file.uncollectedHanSpans?.length || !file.occurrences?.length) fail('SOURCE_NOT_COLLECTED')
  const { bindings, editions } = buildAiManualEditions(source, table, file.occurrences)
  const md = await createMarkdownRenderer(path.join(root, 'website-docs'))
  /** @param {string} value */
  const controls = value => {
    const { links, code, fences, tokens } = documentControls(md, value)
    return JSON.stringify({ links, code, fences, headings: tokens.filter(token => token.type === 'heading_open').map(token => token.tag) })
  }
  const originalControls = controls(source)
  for (const edition of editions) if (controls(edition.text) !== originalControls) fail('CODE_OR_MARKUP_CHANGED:' + edition.locale)
  const manifest = {
    schema: 'storyforge.i18n.ai-manual.v1',
    source: { path: sourceFile, sha256: sourceHash },
    generator: { path: 'scripts/i18n/project-ai-manual.mjs', sha256: sha(fs.readFileSync(fileURLToPath(import.meta.url))) },
    targets: editions.map(edition => ({ locale: edition.locale, path: edition.path, sha256: sha(edition.text) })),
    bindings: bindings.map(({ start, end, textHash, reference }) => ({ start, end, textHash, reference })),
  }
  for (const entry of [...editions, { path: manifestFile, text: JSON.stringify(manifest, null, 2) + '\n' }]) {
    const target = path.join(root, entry.path)
    if (write) fs.writeFileSync(target, entry.text)
    else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== entry.text) fail('OUTPUT_STALE:' + entry.path)
  }
  return { origins: bindings.length, editions: editions.length }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3 || !['--write', '--check'].includes(process.argv[2])) fail('MODE')
  console.log(JSON.stringify(await projectAiManual(path.resolve(import.meta.dirname, '../..'), process.argv[2] === '--write')))
}
