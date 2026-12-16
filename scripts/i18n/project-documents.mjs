import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import console from 'node:console'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { createMarkdownRenderer } from 'vitepress'
import { collectRepositorySource } from './collect-source-text.mjs'
import { parseReviews } from './check-changed-source.mjs'
import { findHan } from './inventory.mjs'
import { formatMessage } from '../../src/i18n/message-contract.mjs'
import { messageParameters } from '../../src/i18n/message-contract.mjs'
import { projectResourceRows } from './registered-project-copy.mjs'
import { localizePublicDocumentMedia, checkPublicDocumentMedia, PUBLIC_MEDIA_MANIFEST } from './public-document-media.mjs'

/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./check-changed-source.mjs').Review} Review */
/** @typedef {Awaited<ReturnType<typeof createMarkdownRenderer>>} MarkdownRenderer */
/** @typedef {{anchor: string; aliases: string[]}} HeadingAlias */
/** @typedef {{sourceHash: string; field: string; variable: string; part: 'tag-pair' | 'opening-tag' | 'closing-tag';
 * prefix: string; suffix: string; encoding: {angleBrackets?: string; braces?: string}}} DocumentProjection */
/** @typedef {{line?: number | null; start?: number; end?: number; binding: string; sourceLanguage?: string;
 * references: [string, string][]; projection?: DocumentProjection}} DocumentOccurrence */
/** @typedef {{path: string; occurrences: DocumentOccurrence[]}} IndexedDocument */
/** @typedef {{target: string; targetHash: string}} DocumentTarget */
/** @typedef {{schema: string; targets?: DocumentTarget[]; ui?: {targets?: DocumentTarget[]}}} PublishedDocuments */
/** @typedef {{inputs: ReadonlyMap<string, string>; outputs: {path: string; text: string}[]; manifest: unknown}} DocumentOutput */

export const DOCUMENT_LOCALES = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const foreignPrefix = /^website-docs\/(?:en|fr|de|it|es)\//
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const frontPattern = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/
const warningKey = '/source_2c3197b51c0e3b7e7fed84d2'
const originalKey = '/source_943be7d30f1550ecbd8fbe92'
/** @param {string} file */
const history = file => file.startsWith('website-docs/archive/') && !file.endsWith('/index.md')
  || file === 'website-docs/updates/historical-feature-updates.md'
const legacyFile = 'website-docs/.vitepress/i18n-legacy-anchors.json'
/** @type {Record<string, number[]>} */
const legacyOverrides = {
  'website-docs/prompts/index.md': [0, 2, 3, 4, 5],
  'website-docs/prompts/d/d-rules.md': [0, 2, 3, 4, 10, 11, 12, 13, 14, 15],
}

/** @param {string} code @returns {never} */
function fail(code, file = '') { throw Error(code + (file ? ': ' + file : '')) }
/** @param {string} file */
function routeFor(file) { return '/' + file.replace(/^website-docs\//, '').replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '') }
/** @param {unknown} value @param {string[]} [keyPath] @param {{value: string; path: string[]}[]} [result] */
function allStrings(value, keyPath = [], result = []) {
  if (typeof value === 'string') result.push({ value, path: keyPath })
  else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) allStrings(child, [...keyPath, key], result)
  return result
}
/** @param {unknown} value @param {string[]} keys */
function at(value, keys) {
  for (const key of keys) {
    if (value == null || typeof value !== 'object') return undefined
    value = Reflect.get(value,key)
  }
  return value
}

/** A paragraph binds its exact original column and corresponding structured
 * field, never a best-effort text replacement or a Chinese fallback.
 * @param {ReadonlyMap<string, TranslationRow>} rows @param {DocumentOccurrence} occurrence
 * @param {string} original @param {string} locale */
export function resolveDocumentMessage(rows, occurrence, original, locale) {
  const column = DOCUMENT_LOCALES.indexOf(locale) + 2
  if (column < 2) fail('DOC_LOCALE_INVALID')
  const options = []
  for (const reference of occurrence.references ?? []) {
    const row = rows.get(reference.join('\0'))
    if (!row) continue
    if (occurrence.projection) {
      const p = occurrence.projection
      if (sha(original) !== p.sourceHash) fail('DOC_PROMPT_SOURCE_CHANGED')
      const text = at(row[column],[p.field])
      if (typeof text !== 'string') fail('DOC_PROMPT_RESOURCE_MISSING')
      const pairs = [...text.matchAll(/<([^<>/{}="'\r\n]+)>(\s*)\{\{([A-Za-z_]\w*)\}\}(\s*)<\/\1>/gu)]
        .filter(m => m[3] === p.variable)
      if (pairs.length !== 1) fail('DOC_PROMPT_VARIABLE_CHANGED')
      const pair = pairs[0]
      let part = p.part === 'tag-pair' ? pair[0] : p.part === 'opening-tag' ? '<' + pair[1] + '>' : '</' + pair[1] + '>'
      if (p.encoding.angleBrackets === 'markdown-escaped') part = part.replaceAll('<', '\\<').replaceAll('>', '\\>')
      if (p.encoding.braces === 'html-decimal') part = part.replaceAll('{', '&#123;').replaceAll('}', '&#125;')
      options.push({ text: p.prefix + part + p.suffix, reference, path: [p.field], projection: p })
      continue
    }
    const sourceLocale = occurrence.sourceLanguage ?? 'zh-CN', sourceColumn = DOCUMENT_LOCALES.indexOf(sourceLocale) + 2
    for (const field of allStrings(row[sourceColumn])) {
      let source
      try { source = formatMessage(sourceLocale, reference[1], field.value, {}) } catch { continue }
      if (source !== original) continue
      const targets = DOCUMENT_LOCALES.map((code, i) => {
        const value = at(row[i + 2], field.path)
        if (typeof value !== 'string' || !value.trim()) fail('DOC_TRANSLATION_MISSING', reference[1])
        return formatMessage(code, reference[1], value, {})
      })
      options.push({ text: targets[column - 2], targets, reference, path: field.path })
    }
  }
  if (!options.length || new Set(options.map(o => JSON.stringify(o.targets ?? o.text))).size !== 1) fail('DOC_RESOURCE_AMBIGUOUS_OR_MISSING', String(occurrence.line))
  return options[0]
}

/** @param {string} href @param {string} sourceFile @param {string} locale @param {ReadonlySet<string>} sources */
export function localizeDocumentLink(href, sourceFile, locale, sources) {
  if (!href || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(href)) return href
  const match = href.match(/^([^?#]*)([?#][\s\S]*)?$/)
  if (!match) return href
  const original = match[1], suffix = match[2] ?? ''
  if (/^\/downloads\/workshop\/(?:storyforge-plugin-author\.zip|developer-prompt\.txt|developer-kit\.json)$/.test(original)) return '/downloads/workshop/' + locale + '/' + original.slice(original.lastIndexOf('/') + 1) + suffix
  if (/^\/(?:en|fr|de|it|es)(?:\/|$)/.test(original)) return href
  const canonical = original.startsWith('/') ? original : '/' + path.posix.normalize(path.posix.join(path.posix.dirname(sourceFile.replace(/^website-docs\//, '')), original))
  const media = localizePublicDocumentMedia(canonical, locale)
  if (media !== canonical) return media + suffix
  const normalized = canonical.replace(/\.html?$/, '').replace(/\.md$/, '').replace(/\/index$/, '/')
  if (!sources.has(normalized) && !sources.has(normalized.endsWith('/') ? normalized.slice(0, -1) : normalized + '/')) return href
  return (locale === 'zh-CN' ? '' : '/' + locale) + normalized + suffix
}

/** @param {TranslationTable} table */
export function projectDocumentUi(table, root = ROOT) {
  const rows = new Map(projectResourceRows(table).map(row => [row.key, row])), keys = new Set(), sources = []
  const uiFiles = ['website-docs/.vitepress/config.mts', 'website-docs/.vitepress/theme/components/FeedbackForm.vue', 'website-docs/.vitepress/project-doc-copy.mjs', 'website-docs/.vitepress/project-doc-markdown.mjs', 'website-docs/.vitepress/project-doc-theme.mjs']
  const texts = new Map(uiFiles.map(file => [file, fs.readFileSync(path.join(root, file), 'utf8')]))
  /** @type {Map<string, Review[]>} */
  const reviews = new Map()
  for (const review of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    const text = texts.get(review.file)
    if (text === undefined || sha(text) !== review.contentHash) continue
    if (!review.evidence.every(file => sha(fs.readFileSync(path.join(root, file.path))) === file.sha256)) fail('DOC_UI_REVIEW_EVIDENCE_CHANGED', review.file)
    const matches = reviews.get(review.file) ?? []
    matches.push(review)
    reviews.set(review.file, matches)
  }
  /** @type {{indexed: IndexedDocument[]}} */
  const audit = collectRepositorySource({ table, reviews, includeEnglish: true,
    files: [...texts].map(([file, text]) => ({ path: file, area: 'public-knowledge-base', status: 'text-scanned', sha256: sha(text), han: findHan(text) })),
    /** @param {string} file */ readFile: file => texts.get(file) ?? fail('DOC_UI_SOURCE_MISSING', file) })
  const pending = audit.indexed.flatMap(file => file.occurrences.filter(o => /requires-/.test(o.binding)).map(o => ({ file: file.path, line: o.line })))
  if (pending.length) throw Object.assign(Error('DOC_UI_UNBOUND_TEXT'), { pending })
  for (const [file,text] of texts) {
    const references = []
    for (const match of text.matchAll(/["'`](\/source_[a-f0-9]{24})["'`]/g)) {
      if (!rows.has(match[1])) fail('DOC_UI_RESOURCE_MISSING', match[1])
      keys.add(match[1]); references.push({ key: match[1], start: match.index + 1, end: match.index + 1 + match[1].length })
    }
    sources.push({ source: file, sourceHash: sha(text), references })
  }
  const outputs = []
  for (const [index, locale] of DOCUMENT_LOCALES.entries()) {
    /** @type {Record<string, string>} */
    const messages = {}
    for (const key of [...keys].sort()) {
      const entry = rows.get(key)
      if (!entry) fail('DOC_UI_RESOURCE_MISSING', key)
      const value = entry.row[index + 2]
      if (typeof value !== 'string' || !value.trim() || JSON.stringify(messageParameters(value).sort()) !== JSON.stringify(messageParameters(entry.source).sort())) fail('DOC_UI_RESOURCE_INVALID', key)
      messages[key] = value
    }
    outputs.push({ path: 'website-docs/.vitepress/i18n/' + locale + '.json', text: JSON.stringify({ locale, messages }, null, 2) + '\n' })
  }
  return { outputs, sources, keys: keys.size }
}

/** @param {string} source */
function splitFront(source) { const m = source.match(frontPattern); return { front: m?.[0] ?? '', body: source.slice(m?.[0].length ?? 0), metadata: m ? parseYaml(m[1]) : {} } }
/** @param {unknown} before @param {unknown} after @param {string} file */
function validateMetadata(before, after, file, key = '') {
  if (Array.isArray(before)) {
    if (!Array.isArray(after) || before.length !== after.length) fail('DOC_FRONTMATTER_ARRAY_CHANGED', file)
    before.forEach((value, i) => validateMetadata(value, after[i], file, key))
  } else if (before && typeof before === 'object') {
    if (!after || typeof after !== 'object' || JSON.stringify(Object.keys(before).sort()) !== JSON.stringify(Object.keys(after).sort())) fail('DOC_FRONTMATTER_KEYS_CHANGED', file)
    for (const field of Object.keys(before)) validateMetadata(Reflect.get(before,field), Reflect.get(after,field), file, field)
  } else if (typeof before !== 'string' || !['name', 'text', 'title', 'description', 'details', 'tagline', 'alt', 'titleTemplate'].includes(key)) {
    if (before !== after) fail('DOC_FRONTMATTER_CONTROL_CHANGED', file + ':' + key)
  }
}

/** Restore original heading identities so existing links, including explicit
 * Chinese anchor IDs, continue to address the same section in every language.
 * @param {string} source @param {string} translated @param {string} file @param {string} locale
 * @param {ReadonlySet<string>} routes @param {MarkdownRenderer} md @param {HeadingAlias[]} [legacy] */
export function stabilizeDocument(source, translated, file, locale, routes, md, legacy = []) {
  const original = splitFront(source), target = splitFront(translated)
  validateMetadata(original.metadata, target.metadata, file)
  const sourceHeadings = md.parse(original.body, {}).filter(t => t.type === 'heading_open')
  const originalIds = new Set(sourceHeadings.map(heading => heading.attrGet('id')))
  for (const entry of legacy) if (!originalIds.has(entry.anchor)) fail('DOC_ANCHOR_MIGRATION_REQUIRED', file + ':' + entry.anchor)
  const targetTokens = md.parse(target.body, {}), headings = targetTokens.filter(t => t.type === 'heading_open')
  if (sourceHeadings.length !== headings.length || sourceHeadings.some((h, i) => h.tag !== headings[i].tag)) {
    throw Object.assign(Error('DOC_HEADING_STRUCTURE_CHANGED: ' + file), { details: {
      source: sourceHeadings.map(t => ({ tag: t.tag, id: t.attrGet('id'), line: t.map?.[0] })),
      target: headings.map(t => ({ tag: t.tag, id: t.attrGet('id'), line: t.map?.[0] })),
    } })
  }
  const lines = target.body.split('\n')
  const owners = new Map(sourceHeadings.map(h => [h.attrGet('id'), h.attrGet('id')]))
  for (const entry of legacy) for (const id of entry.aliases) {
    if (owners.has(id) && owners.get(id) !== entry.anchor) fail('DOC_ANCHOR_COMPATIBILITY_CONFLICT', file + ':' + id)
    owners.set(id, entry.anchor)
  }
  headings.forEach((heading, i) => {
    const id = sourceHeadings[i].attrGet('id')
    if (!id || /[{}\r\n]/.test(id)) fail('DOC_HEADING_ID_INVALID', file)
    const line = heading.map?.[0]
    if (line === undefined) fail('DOC_HEADING_SOURCE_POSITION_MISSING', file)
    const aliases = new Set(legacy.filter(entry => entry.anchor === id).flatMap(entry => entry.aliases))
    const nativeId = heading.attrGet('id')
    if (!nativeId) fail('DOC_HEADING_ID_INVALID', file)
    if (!owners.has(nativeId) || owners.get(nativeId) === id) { aliases.add(nativeId); owners.set(nativeId, id) }
    aliases.delete(id)
    const html = [...aliases].map(alias => '<span id="' + md.utils.escapeHtml(alias) + '" class="project-doc-anchor" aria-hidden="true"></span>').join('')
    lines[line] = lines[line].replace(/[ \t]+\{#[^}]+\}[ \t]*$/, '').replace(/^(#{1,6}\s+)/, '$1' + html) + ' {#' + id + '}'
  })
  const fenced = new Set()
  for (const t of targetTokens.filter(t => ['fence', 'code_block'].includes(t.type))) {
    if (!t.map) fail('DOC_FENCE_SOURCE_POSITION_MISSING', file)
    for (let i = t.map[0]; i < t.map[1]; i++) fenced.add(i)
  }
  /** @param {string} href */
  const localize = href => localizeDocumentLink(href, file, locale, routes)
  for (let i = 0; i < lines.length; i++) {
    if (fenced.has(i)) continue
    const code = [...lines[i].matchAll(/(`+)(.*?)\1/g)].map(m => [m.index, m.index + m[0].length])
    /** @param {number} offset */
    const protectedAt = offset => code.some(([a, b]) => offset >= a && offset < b)
    const edits = new Map()
    for (const pattern of [/(\]\()(\/[^\s)]*|\.{1,2}\/[^\s)]*)(?=[\s)])/g,
      /(\b(?:href|src)=["'])([^"']+)(["'])/g, /^(\s*\[[^\]]+\]:\s*)(\S+)/g]) {
      for (const match of lines[i].matchAll(pattern)) {
        if (protectedAt(match.index)) continue
        const start = match.index + match[1].length, end = start + match[2].length
        edits.set(start + ':' + end, { start, end, text: localize(match[2]) })
      }
    }
    for (const edit of [...edits.values()].sort((a, b) => b.start - a.start)) lines[i] = lines[i].slice(0, edit.start) + edit.text + lines[i].slice(edit.end)
  }
  /** @param {unknown} value @returns {unknown} */
  function links(value) {
    if (Array.isArray(value)) return value.map(links)
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, ['link', 'href'].includes(k) && typeof v === 'string' ? localize(v) : links(v)]))
    return value
  }
  const front = target.front ? '---\n' + stringifyYaml(links(target.metadata), { lineWidth: 0 }).trimEnd() + '\n---\n' : ''
  return front + '<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->\n' + lines.join('\n')
}

/** Capture the existing English section addresses once, before replacing the
 * handwritten mirror. Later generation consumes this immutable compatibility
 * map; translations are still maintained only in the master table. */
export async function captureDocumentAnchors(root = ROOT) {
  const md = await createMarkdownRenderer(path.join(root, 'website-docs'))
  const files = execFileSync('git', ['ls-files', '-z', 'website-docs'], { cwd: root, encoding: 'utf8' }).split('\0')
    .filter(f => f.endsWith('.md') && !foreignPrefix.test(f) && !f.startsWith('website-docs/.') && !f.endsWith('/AGENTS.md') && !history(f))
  const sources = []
  for (const file of files) {
    const english = file.replace('website-docs/', 'website-docs/en/')
    if (!fs.existsSync(path.join(root, english))) continue
    const source = fs.readFileSync(path.join(root, file), 'utf8'), old = fs.readFileSync(path.join(root, english), 'utf8')
    for (const [name, text] of [[file, source], [english, old]]) {
      const committed = execFileSync('git', ['show', 'HEAD:' + name], { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
      if (committed !== text) fail('DOC_LEGACY_CAPTURE_DIRTY_SOURCE', name)
    }
    const canonical = md.parse(splitFront(source).body, {}).filter(t => t.type === 'heading_open')
    const existing = md.parse(splitFront(old).body, {}).filter(t => t.type === 'heading_open')
    const indices = legacyOverrides[file] ?? (existing.length === 1 && existing[0].tag === 'h1' ? [0]
      : canonical.length === existing.length && canonical.every((h, i) => h.tag === existing[i].tag) ? existing.map((_, i) => i) : null)
    if (!indices || indices.length !== existing.length || indices.some(i => !canonical[i])) fail('DOC_LEGACY_MAPPING_REVIEW_REQUIRED', file)
    sources.push({ source: file, sourceHash: sha(source), englishHash: sha(old),
      headings: existing.map((h, i) => ({ anchor: canonical[indices[i]].attrGet('id'), aliases: [h.attrGet('id')] })) })
  }
  return { schema: 'storyforge.i18n.document-anchors.v1', snapshotCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), sources }
}

export async function projectDocuments(root = ROOT) {
  checkPublicDocumentMedia(root)
  const master = fs.readFileSync(path.join(root, 'i18n/translations.json'))
  /** @type {TranslationTable} */
  const table = JSON.parse(master.toString('utf8'))
  const inputs = new Map([['i18n/translations.json', sha(master)], [legacyFile, sha(fs.readFileSync(path.join(root, legacyFile)))],
    ['scripts/i18n/project-documents.mjs', sha(fs.readFileSync(path.join(root, 'scripts/i18n/project-documents.mjs')))],
    ['scripts/i18n/public-document-media.mjs', sha(fs.readFileSync(path.join(root, 'scripts/i18n/public-document-media.mjs')))],
    [PUBLIC_MEDIA_MANIFEST, sha(fs.readFileSync(path.join(root, PUBLIC_MEDIA_MANIFEST)))]] )
  const rows = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  const fileNames = [...new Set(execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', 'website-docs'], { cwd: root, encoding: 'utf8' }).split('\0'))]
  const paths = fileNames.filter(f => f.endsWith('.md') && !foreignPrefix.test(f) && !f.startsWith('website-docs/.') && !f.endsWith('/AGENTS.md'))
  const sources = new Map(paths.map(f => [f, fs.readFileSync(path.join(root, f), 'utf8')]))
  /** @param {string} file */
  const getSource = file => sources.get(file) ?? fail('DOC_SOURCE_MISSING', file)
  for (const [file, text] of sources) inputs.set(file, sha(text))
  /** @type {Map<string, Review[]>} */
  const reviews = new Map()
  for (const r of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    const text = sources.get(r.file)
    if (text === undefined || sha(text) !== r.contentHash) continue
    if (!r.evidence.every(p => sha(fs.readFileSync(path.join(root, p.path))) === p.sha256)) fail('DOC_REVIEW_EVIDENCE_CHANGED', r.file)
    const matches = reviews.get(r.file) ?? []
    matches.push(r)
    reviews.set(r.file, matches)
  }
  /** @type {{indexed: IndexedDocument[]; rows: TranslationRow[]}} */
  const collected = collectRepositorySource({ table, reviews, includeEnglish: true,
    files: [...sources].map(([file, text]) => ({ path: file, area: 'public-knowledge-base', status: 'text-scanned', sha256: sha(text), han: findHan(text) })), readFile: getSource })
  for (const row of collected.rows) if (JSON.stringify(rows.get(row[0] + '\0' + row[1])) !== JSON.stringify(row)) fail('DOC_SOURCE_NOT_IN_MASTER', row[1])
  const routes = new Set(paths.flatMap(f => { const r = routeFor(f); return [r, r.endsWith('/') ? r.slice(0, -1) : r + '/'] }))
  const md = await createMarkdownRenderer(path.join(root, 'website-docs'))
  /** @type {{schema: string; sources: {source: string; headings: HeadingAlias[]}[]}} */
  const compatibility = JSON.parse(fs.readFileSync(path.join(root, legacyFile), 'utf8'))
  if (compatibility.schema !== 'storyforge.i18n.document-anchors.v1') fail('DOC_LEGACY_MANIFEST_INVALID')
  const outputs = [], manifest = [], sourceManifest = [], issues = [], usedRows = new Set()
  const footerFile = collected.indexed.find(f => f.path === 'website-docs/archive/index.md')
  if (!footerFile) fail('DOC_HISTORY_FOOTER_MISSING')
  const footerSource = getSource(footerFile.path)
  const footer = footerFile.occurrences.find(o => footerSource.slice(o.start, o.end).startsWith('现行内容：'))
  if (!footer) fail('DOC_HISTORY_FOOTER_MISSING')
  const historyLinks = footerFile.occurrences.find(o => footerSource.slice(o.start, o.end).includes('](/archive/panorama-2026-05-28)'))
  if (!historyLinks) fail('DOC_HISTORY_LINKS_MISSING')
  for (const file of collected.indexed) {
    const source = getSource(file.path)
    const bindings = file.occurrences.filter(() => !history(file.path))
      .map(o => ({ start: o.start, end: o.end, references: o.references, projection: o.projection }))
    for (const binding of bindings) for (const ref of binding.references) usedRows.add(ref.join('\0'))
    sourceManifest.push({ source: file.path, sourceHash: sha(source), historicalOriginal: history(file.path), bindings })
    for (const locale of DOCUMENT_LOCALES.slice(1)) {
      let target
      try {
      if (history(file.path)) {
        /** @param {string} key */
        const copy = key => formatMessage(locale, key, rows.get('domain:project-source\0' + key)?.[DOCUMENT_LOCALES.indexOf(locale) + 2], {})
        const list = resolveDocumentMessage(rows, historyLinks, footerSource.slice(historyLinks.start, historyLinks.end), locale).text
        const inline = md.parse(list, {}).flatMap(t => t.children ?? [])
        const index = inline.findIndex(t => t.type === 'link_open' && t.attrGet('href') === routeFor(file.path))
        if (index < 0) fail('DOC_HISTORY_TITLE_MISSING', file.path)
        const close = inline.findIndex((t, i) => i > index && t.type === 'link_close')
        const heading = '# ' + inline.slice(index + 1, close).map(t => t.content).join('')
        const note = resolveDocumentMessage(rows, footer, footerSource.slice(footer.start, footer.end), locale).text
          .replace(/(\]\()(\/[^\s)]*)(?=[\s)])/g, (_, prefix, href) => prefix + localizeDocumentLink(href, footerFile.path, locale, routes))
        target = '---\nsearch: false\n---\n<!-- Generated from i18n/translations.json; the original historical record remains unchanged. -->\n'
          + heading + '\n\n' + copy(warningKey) + '\n\n[' + copy(originalKey) + '](' + routeFor(file.path) + ').\n\n' + note.trimEnd() + '\n'
      } else {
        target = source
        const occurrences = file.occurrences.map(o => {
          if (o.start === undefined || o.end === undefined) fail('DOC_OCCURRENCE_POSITION_MISSING', file.path)
          return { ...o, start: o.start, end: o.end }
        })
        for (const o of occurrences.sort((a, b) => b.start - a.start)) {
          let value
          try { value = resolveDocumentMessage(rows, o, source.slice(o.start, o.end), locale) }
          catch (cause) { fail(cause instanceof Error ? cause.message : String(cause), file.path + ':' + locale + ':' + o.line) }
          target = target.slice(0, o.start) + value.text + target.slice(o.end)
        }
        target = stabilizeDocument(source, target, file.path, locale, routes, md, compatibility.sources.find(entry => entry.source === file.path)?.headings)
      }
      const targetFile = 'website-docs/' + locale + '/' + file.path.slice('website-docs/'.length)
      outputs.push({ path: targetFile, text: target })
      manifest.push({ source: file.path, locale, target: targetFile, targetHash: sha(target) })
      } catch (cause) {
        const details = cause && typeof cause === 'object' && 'details' in cause ? cause.details : undefined
        issues.push({ file: file.path, locale, error: cause instanceof Error ? cause.message : String(cause), details, candidate: target })
      }
    }
  }
  if (issues.length) throw Object.assign(Error('DOC_NATIVE_GENERATION_FAILED'), { issues })
  const expectedTargets = new Set(outputs.map(file => file.path))
  for (const file of fileNames) if (foreignPrefix.test(file) && file.endsWith('.md') && !expectedTargets.has(file)) fail('DOC_ORPHAN_REQUIRES_REVIEW', file)
  usedRows.add('domain:project-source\0' + warningKey); usedRows.add('domain:project-source\0' + originalKey)
  const resourceHash = sha(JSON.stringify([...usedRows].sort().map(id => rows.get(id))))
  const ui = projectDocumentUi(table, root)
  for (const file of ui.sources) inputs.set(file.source, file.sourceHash)
  return { inputs, outputs: [...outputs, ...ui.outputs], manifest: { schema: 'storyforge.i18n.documents.v1', generatorHash: sha(fs.readFileSync(fileURLToPath(import.meta.url))), resourceHash, locales: DOCUMENT_LOCALES, sources: sourceManifest, targets: manifest,
    ui: { sources: ui.sources, keys: ui.keys, targets: ui.outputs.map(file => ({ target: file.path, targetHash: sha(file.text) })) } } }
}

/** Validate every existing target and source before any official writes. A
 * generated file may only be replaced if it still matches its last receipt.
 * @param {DocumentOutput} result */
export function writeProjectedDocuments(result, root = ROOT, write = false) {
  const manifestPath = 'website-docs/.vitepress/i18n-source-manifest.json'
  /** @param {string} file */
  const full = file => path.join(root, file)
  const manifestText = JSON.stringify(result.manifest, null, 2) + '\n'
  /** @type {PublishedDocuments | undefined} */
  const previous = fs.existsSync(full(manifestPath)) ? JSON.parse(fs.readFileSync(full(manifestPath), 'utf8')) : undefined
  if (previous && previous.schema !== 'storyforge.i18n.documents.v1') fail('DOC_PREVIOUS_MANIFEST_INVALID')
  const prior = new Map([...(previous?.targets ?? []), ...(previous?.ui?.targets ?? [])].map(file => [file.target, file.targetHash]))
  const targets = new Set(result.outputs.map(file => file.path))
  for (const file of prior.keys()) if (!targets.has(file)) fail('DOC_ORPHAN_REQUIRES_REVIEW', file)
  const changed = result.outputs.filter(file => !fs.existsSync(full(file.path)) || fs.readFileSync(full(file.path), 'utf8') !== file.text)
  const manifestChanged = !fs.existsSync(full(manifestPath)) || fs.readFileSync(full(manifestPath), 'utf8') !== manifestText
  if (!write && (changed.length || manifestChanged)) fail('DOC_PROJECTED_SOURCES_OUTDATED', String(changed.length) + ':manifest=' + manifestChanged)
  if (!write) return
  for (const [file, hash] of result.inputs) if (sha(fs.readFileSync(full(file))) !== hash) fail('DOC_CONCURRENT_SOURCE_CHANGE', file)
  for (const file of changed) {
    if (!fs.existsSync(full(file.path))) continue
    const current = fs.readFileSync(full(file.path))
    if (prior.has(file.path)) {
      if (sha(current) !== prior.get(file.path)) fail('DOC_EDITED_GENERATED_FILE', file.path)
    } else {
      let original
      try { original = execFileSync('git', ['show', 'HEAD:' + file.path], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }) } catch { fail('DOC_UNOWNED_TARGET', file.path) }
      if (sha(current) !== sha(original)) fail('DOC_DIRTY_ORIGINAL_TARGET', file.path)
    }
  }
  for (const file of changed) { fs.mkdirSync(path.dirname(full(file.path)), { recursive: true }); fs.writeFileSync(full(file.path), file.text) }
  if (manifestChanged) fs.writeFileSync(full(manifestPath), manifestText)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--capture-legacy')) {
    const captured = await captureDocumentAnchors()
    fs.writeFileSync(path.join(ROOT, legacyFile), JSON.stringify(captured, null, 2) + '\n', { flag: 'wx' })
    console.log(JSON.stringify({ capturedPages: captured.sources.length }))
  } else {
  const write = process.argv.includes('--write'), out = process.argv.indexOf('--out')
  let result
  try { result = await projectDocuments() }
  catch (cause) {
    if (out >= 0 && cause && typeof cause === 'object' && 'issues' in cause && Array.isArray(cause.issues)) {
      fs.writeFileSync(path.resolve(process.argv[out + 1]) + '.issues.json', JSON.stringify(cause.issues, null, 2) + '\n', { flag: 'wx' })
      console.error(JSON.stringify({ issues: cause.issues.length, errors: cause.issues.map(/** @param {{file: string; locale: string; error: string}} issue */ issue => ({ file: issue.file, locale: issue.locale, error: issue.error })) }))
    }
    throw cause
  }
  if (out >= 0) {
    const directory = path.resolve(process.argv[out + 1]); if (fs.existsSync(directory)) fail('DOC_FRESH_PREVIEW_REQUIRED')
    fs.mkdirSync(directory, { recursive: true })
    for (const file of result.outputs) { const target = path.join(directory, file.path); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, file.text) }
    fs.writeFileSync(path.join(directory, 'manifest.json'), JSON.stringify(result.manifest, null, 2) + '\n')
  } else {
    writeProjectedDocuments(result, ROOT, write)
  }
  console.log(JSON.stringify({ sourcePages: result.manifest.sources.length, translatedPages: result.manifest.targets.length, uiBundles: result.manifest.ui.targets.length, locales: 6, write, preview: out >= 0 }))
  }
}
