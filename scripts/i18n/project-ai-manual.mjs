import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { createMarkdownRenderer } from 'vitepress'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { parseReviews } from './check-changed-source.mjs'
import { findHan } from './inventory.mjs'
import { DOCUMENT_LOCALES, resolveDocumentMessage } from './project-documents.mjs'
import { documentControls } from './project-readmes.mjs'
import { GENERATED_AI_MANUAL, NATIVE_REFERENCE_GUIDES, referenceEditionPath, referenceLocales } from './project-ai-manual-source.mjs'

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

// An illustrative Windows path, a directory tree and two spoken readings
// are data inside translated paragraphs. Keep their bytes in every edition.
// The source references identify only those three exact rows.
/** @param {string} file @param {string} key @param {string} source @param {string} text */
function preserveGuideExamples(file, key, source, text) {
  // This is the verbatim SRD notice. Localize the surrounding instructions,
  // while reproducing the complete original quote in each edition.
  if (file === 'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0.md' && key === '/source_e2fce070a530088b0bfc4b10') {
    if (sha(source).slice(0, 24) !== key.slice(8)) fail('ATTRIBUTION_SOURCE_CHANGED')
    return source
  }
  if (file === 'docs/MEMORY-WORKSPACE-GUIDE.md' && key === '/source_3839c30070a3625c9a0f3235') {
    const lines = source.split('\n')
    const localized = text.split('\n')
    if (lines.length !== localized.length || !localized[1].endsWith('/') || localized.slice(2).join('\n') !== lines.slice(2).join('\n')) fail('DIRECTORY_TREE_CHANGED')
    localized[1] = lines[1]
    return localized.join('\n')
  }
  const pathExample = file === 'docs/MEMORY-WORKSPACE-GUIDE.md' && key === '/source_63a74adf6b75a6d174659401'
  const readings = file === 'scripts/ttrpg-local-tts/README.md' && key === '/source_caba4ac5aa02821b17ab2da6'
  if (!pathExample && !readings) return text
  const examples = pathExample ? /\x60D:\\StoryForge\\[^\x60\n]+\\\x60/g : /\x60(?:001|2d6\+3) → [^\x60\n]+\x60/g
  const originals = source.match(examples) ?? []
  const translated = text.match(examples) ?? []
  if (originals.length !== (readings ? 2 : 1) || translated.length !== originals.length) fail('EXAMPLE_COUNT_CHANGED')
  let index = 0
  return text.replace(examples, part => {
    const original = originals[index++]
    if (readings && original.split(' → ')[0] !== part.split(' → ')[0]) fail('READING_INPUT_CHANGED')
    return original
  })
}

/** @param {string} source @param {TranslationTable} table @param {Occurrence[]} occurrences @param {string} [file] */
export function buildAiManualEditions(source, table, occurrences, file = GENERATED_AI_MANUAL.source) {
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
    const structured = file === GENERATED_AI_MANUAL.source ? renderStructuredBlock(rows, original) : undefined
    if (structured) {
      bindings.push({ start, end, textHash, reference: structured.reference, translations: structured.translations })
      continue
    }
    const context = contextReference(entry, lines)
    const selected = context ? { ...entry, references: [context] } : entry
    const translations = DOCUMENT_LOCALES.map(locale => resolveDocumentMessage(rows, selected, original, locale))
    const originalIndex = DOCUMENT_LOCALES.indexOf(entry.sourceLanguage ?? 'zh-CN')
    if (translations[originalIndex]?.text !== original || translations.some(message => message.reference.join('\0') !== translations[0].reference.join('\0'))) fail('SOURCE_RESOURCE_CHANGED')
    bindings.push({ start, end, textHash, reference: translations[0].reference, translations: translations.map(message => preserveGuideExamples(file, message.reference[1], original, message.text)) })
  }
  return {
    bindings,
    editions: referenceLocales(file).map(locale => {
      const column = DOCUMENT_LOCALES.indexOf(locale)
      if (column < 0) fail('UNKNOWN_LOCALE')
      const chunks = []
      let offset = 0
      for (const binding of bindings) {
        chunks.push(source.slice(offset, binding.start), binding.translations[column])
        offset = binding.end
      }
      chunks.push(source.slice(offset))
      return { locale, path: referenceEditionPath(file, locale), text: chunks.join('') }
    }),
  }
}

/**
 * @param {string} root @param {TranslationTable} table
 * @param {import('./project-ai-manual-source.mjs').ReferenceProfile} profile
 */
async function projectReferenceDocument(root, table, { source: sourceFile, manifest: manifestFile }) {
  const source = fs.readFileSync(path.join(root, sourceFile), 'utf8')
  const sourceHash = sha(source)
  const reviewed = parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))
    .filter(row => row.file === sourceFile && row.contentHash === sourceHash)
  for (const row of reviewed) if (row.evidence.some(item => sha(fs.readFileSync(path.join(root, item.path))) !== item.sha256)) fail('REVIEW_WITNESS_CHANGED:' + sourceFile)
  const reviews = new Map([[sourceFile, reviewed]])
  const { indexed: [file] } = collectRepositorySource({ table, reviews, includeEnglish: true,
    files: [{ path: sourceFile, area: 'engineering-documents', status: 'text-scanned', sha256: sourceHash, han: findHan(source) }], readFile: () => source })
  if (!file || file.parseErrors || file.uncollectedHanSpans?.length || !file.occurrences?.length) fail('SOURCE_NOT_COLLECTED')
  const { bindings, editions } = buildAiManualEditions(source, table, file.occurrences, sourceFile)
  const md = await createMarkdownRenderer(path.join(root, 'website-docs'))
  /** @param {string} value */
  const controls = value => {
    const { links, code, fences, tokens } = documentControls(md, value)
    return JSON.stringify({ links, code: [...code].sort(), fences, headings: tokens.filter(token => token.type === 'heading_open').map(token => token.tag) })
  }
  const originalControls = controls(source)
  for (const edition of editions) if (controls(edition.text) !== originalControls) fail('CODE_OR_MARKUP_CHANGED:' + sourceFile + ':' + edition.locale)
  // Code labels can move for native word order inside a translated paragraph.
  // Require the byte-identical literals to remain in that same paragraph.
  if (sourceFile !== GENERATED_AI_MANUAL.source) {
    for (const binding of bindings) {
      const original = documentControls(md, source.slice(binding.start, binding.end))
      const exact = JSON.stringify([...original.code].sort())
      for (const text of binding.translations) if (JSON.stringify(documentControls(md, text).code.sort()) !== exact) fail('PARAGRAPH_LITERAL_CHANGED:' + sourceFile)
    }
  }
  const manifest = {
    schema: 'storyforge.i18n.ai-manual.v1',
    source: { path: sourceFile, sha256: sourceHash },
    generator: { path: 'scripts/i18n/project-ai-manual.mjs', sha256: sha(fs.readFileSync(fileURLToPath(import.meta.url))) },
    targets: editions.map(edition => ({ locale: edition.locale, path: edition.path, sha256: sha(edition.text) })),
    bindings: bindings.map(({ start, end, textHash, reference }) => ({ start, end, textHash, reference })),
  }
  return { sourceFile, sourceHash, origins: bindings.length, editions: editions.length, manifestFile,
    outputs: [...editions, { path: manifestFile, text: JSON.stringify(manifest, null, 2) + '\n' }] }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, includeGuides, extra] = process.argv.slice(2)
  if (!['--write', '--check'].includes(mode) || extra !== undefined || (includeGuides !== undefined && includeGuides !== '--include-guides')) fail('MODE')
  const root = path.resolve(import.meta.dirname, '../..')
  const master = path.join(root, 'i18n/translations.json')
  const tableBytes = fs.readFileSync(master)
  const table = /** @type {TranslationTable} */ (JSON.parse(tableBytes.toString('utf8')))
  const profiles = includeGuides ? [GENERATED_AI_MANUAL, ...NATIVE_REFERENCE_GUIDES] : [GENERATED_AI_MANUAL]
  /** @type {Awaited<ReturnType<typeof projectReferenceDocument>>[]} */
  const plans = []
  for (const profile of profiles) plans.push(await projectReferenceDocument(root, table, profile))
  if (sha(fs.readFileSync(master)) !== sha(tableBytes)) fail('MASTER_CHANGED_DURING_GENERATION')
  for (const plan of plans) if (sha(fs.readFileSync(path.join(root, plan.sourceFile))) !== plan.sourceHash) fail('SOURCE_CHANGED_DURING_GENERATION')
  if (mode === '--write') {
    for (const plan of plans) {
      const previousPath = path.join(root, plan.manifestFile)
      /** @type {import('./project-ai-manual-source.mjs').ManualManifest | undefined} */
      const previous = fs.existsSync(previousPath) ? JSON.parse(fs.readFileSync(previousPath, 'utf8')) : undefined
      for (const entry of plan.outputs.filter(item => item.path !== plan.manifestFile)) {
        const target = path.join(root, entry.path)
        const digest = previous?.targets.find(item => item.path === entry.path)?.sha256
        if (fs.existsSync(target) && (!fs.lstatSync(target).isFile() || ![digest, sha(entry.text)].includes(sha(fs.readFileSync(target))))) fail('EDITED_EDITION:' + entry.path)
      }
    }
  }
  for (const plan of plans) for (const entry of plan.outputs) {
    const target = path.join(root, entry.path)
    if (mode === '--write') fs.writeFileSync(target, entry.text)
    else if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== entry.text) fail('OUTPUT_STALE:' + entry.path)
  }
  console.log(JSON.stringify(plans.map(({ sourceFile, origins, editions }) => ({ sourceFile, origins, editions }))))
}
