import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {createMarkdownRenderer} from 'vitepress'
import {collectRepositorySource} from './collect-source-text.mjs'
import {findHan} from './inventory.mjs'
import {resolveDocumentMessage} from './project-documents.mjs'
import {localizePublicDocumentMedia,checkPublicDocumentMedia,PUBLIC_MEDIA_MANIFEST} from './public-document-media.mjs'

/** @typedef {Awaited<ReturnType<typeof createMarkdownRenderer>>} MarkdownRenderer */
/** @typedef {ReturnType<MarkdownRenderer['parse']>[number]} MarkdownToken */
/** @typedef {{root?: string[]; sections?: Record<string, string[]>}} ReadmeAliases */
/** @typedef {{schema: string; locales: Record<string, ReadmeAliases>}} ReadmeAliasManifest */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */

export const README_LOCALES = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
export const README_MANIFEST = 'docs/roadmap/internationalization-readme-manifest.json'
const supportProfilePath = 'docs/assets/support/afdian-aloneone.jpeg'
const supportProfileSha256 = '18dadce2cca661191179fe041791614bf7bf022d8bc876d034cc7578cccdb49a'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {string} code @returns {never} */
const fail = code => { throw Error('I18N_README_' + code) }
/** @param {string} text */
const identity = text => text.normalize('NFC').toLowerCase().replace(/[^\p{Letter}\p{Number}]/gu, '')

/** @param {string} text @param {string} locale */
export function supportProfileLabel(text, locale) {
  const destination = '](' + './' + supportProfilePath + ')'
  const lines = text.split('\n').filter(line => line.includes(supportProfilePath))
  if (lines.length !== 1 || !lines[0].startsWith('[') || !lines[0].endsWith(destination)) fail('SUPPORT_PROFILE_LINK_INVALID')
  const label = lines[0].slice(1, -destination.length)
  if (!label.trim() || label.includes('[') || label.includes(']') || locale !== 'zh-CN' && /\p{Script=Han}/u.test(label)) fail('SUPPORT_PROFILE_LABEL_INVALID')
  return label
}

/** @param {string} value */
export function plainCommandFence(value) {
  const match = value.match(/^```bash\r?\n([\s\S]*?)\r?\n```$/)
  return !!match && !/\p{Script=Han}|#/u.test(match[1])
    && match[1].split(/\r?\n/).every(/** @param {string} line */ line => /^(?:git|cd|npm)\s+\S+(?:[^\r\n]*)$/.test(line))
}

/** @param {readonly MarkdownToken[]} tokens @param {(token: MarkdownToken) => void} visitor */
function walkTokens(tokens, visitor) {
  for (const token of tokens) { visitor(token); if (token.children) walkTokens(token.children, visitor) }
}

/** @param {MarkdownRenderer} md @param {string} text */
export function documentControls(md, text) {
  const tokens = md.parse(text, {})
  /** @type {(string | null)[]} */
  const links = []
  /** @type {string[]} */
  const code = []
  /** @type {{info: string; control: string}[]} */
  const fences = []
  walkTokens(tokens, token => {
    if (token.type === 'link_open' && token.attrGet('class') !== 'header-anchor') links.push(token.attrGet('href'))
    if (token.type === 'image') links.push(token.attrGet('src'))
    if (token.type === 'code_inline' && !/\p{Script=Han}/u.test(token.content)) code.push(token.content)
    if (token.type === 'fence') {
      const control = token.info === 'mermaid'
        ? token.content.replace(/"(?:[^"\\]|\\.)*"/g, '""')
          .replace(/\[[^\]\r\n]*\]/g, '[]').replace(/\|[^|\r\n]*\|/g, '||').replace(/\s+/g, ' ').trim()
        : token.content.split('\n').map(/** @param {string} line */ line => line.replace(/\s+#.*$/, '').trimEnd()).join('\n')
      fences.push({info: token.info, control})
    }
    if (token.type === 'html_block' || token.type === 'html_inline') {
      for (const match of token.content.matchAll(/\b(?:href|src)=["']([^"']*)["']/g)) links.push(match[1])
    }
  })
  return {tokens, links, code, fences}
}

/** @param {readonly MarkdownToken[]} tokens */
function headings(tokens) {
  return tokens.flatMap((token, index) => {
    if (token.type !== 'heading_open') return []
    const id = token.attrGet('id'), content = tokens[index + 1]
    if (!token.map || !id || !content) fail('HEADING_STRUCTURE_CHANGED')
    return [{level: token.tag, line: token.map[0], id, text: content.content}]
  })
}

/** @param {string} source @param {string} translated @param {string} locale
 * @param {MarkdownRenderer} md @param {ReadmeAliases} aliases @param {ReadonlySet<string>} [documentRoutes] */
export function stabilizeReadme(source, translated, locale, md, aliases, documentRoutes = new Set()) {
  const sourceControl = documentControls(md, source), targetControl = documentControls(md, translated)
  const original = headings(sourceControl.tokens), native = headings(targetControl.tokens)
  if (original.length !== native.length || original.some((h, i) => h.level !== native[i].level)) fail('HEADING_STRUCTURE_CHANGED')
  const addresses = new Map(), byName = new Map()
  const canonicalIds = original.map(h => {
    const id = 'section-' + sha(h.text).slice(0, 16)
    addresses.set(h.id, id)
    byName.set(identity(h.text), id)
    return id
  })
  if (Object.keys(aliases?.sections ?? {}).some(id => !addresses.has(id))) fail('ANCHOR_REVIEW_REQUIRED')
  /** @param {string | null} href */
  const localize = href => {
    if (href === null) return href
    const media = localizePublicDocumentMedia(href, locale)
    if (media !== href) return media
    if (!href?.startsWith('#')) {
      if (href === './docs/AI-FUNCTIONS-MANUAL.generated.md') return './docs/AI-FUNCTIONS-MANUAL.generated.' + locale + '.md'
      if (href?.startsWith('https://docs.storyforge-lab.com/')) {
        const url = new URL(href), route = url.pathname.replace(/\.html$/, '').replace(/\/index$/, '/')
        if (documentRoutes.has(route)) {url.pathname = '/' + locale + url.pathname; return url.href}
      }
      return href
    }
    let name
    try { name = decodeURIComponent(href.slice(1)) } catch { fail('INVALID_FRAGMENT') }
    const id = addresses.get(name) ?? byName.get(identity(name))
    if (!id) fail('SOURCE_LINK_TARGET_MISSING:' + name)
    return '#' + id
  }
  // All links and media paths must first be preserved by the translation.
  if (JSON.stringify(sourceControl.links) !== JSON.stringify(targetControl.links)) fail('TRANSLATED_LINK_CHANGED:' + locale)
  if (JSON.stringify(sourceControl.fences) !== JSON.stringify(targetControl.fences)) fail('CODE_OR_DIAGRAM_CONTROL_CHANGED:' + locale)
  if (JSON.stringify(sourceControl.code) !== JSON.stringify(targetControl.code)) fail('INLINE_MACHINE_TOKEN_CHANGED:' + locale)
  const lines = translated.split('\n'), fenced = new Set()
  for (const token of targetControl.tokens.filter(t => t.type === 'fence' || t.type === 'code_block')) {
    if (!token.map) fail('CODE_OR_DIAGRAM_CONTROL_CHANGED:' + locale)
    for (let i = token.map[0]; i < token.map[1]; i++) fenced.add(i)
  }
  /** @param {string} value */
  const escape = value => md.utils.escapeHtml(value)
  for (const [i, h] of native.entries()) {
    const ids = new Set([canonicalIds[i], ...(aliases?.sections?.[original[i].id] ?? [])])
    const anchors = [...ids].map(id => '<a id="' + escape(id) + '"></a>').join('\n')
    lines[h.line] = anchors + '\n\n' + lines[h.line]
  }
  for (let i = 0; i < lines.length; i++) {
    if (fenced.has(i)) continue
    lines[i] = lines[i].replace(/(\]\()([^\s)]*)(?=[\s)])/g, (_whole, prefix, href) => prefix + localize(href))
      .replace(/(\b(?:href|src)=["'])([^"']*)(["'])/g, (_whole, prefix, href, quote) => prefix + localize(href) + quote)
  }
  const rootAnchors = [...new Set(aliases?.root ?? [])].map(id => '<a id="' + escape(id) + '"></a>').join('\n')
  const result = '<!-- Generated from README.md and i18n/translations.json; do not edit this language file directly. -->\n'
    + (rootAnchors ? rootAnchors + '\n\n' : '') + lines.join('\n')
  const final = documentControls(md, result)
  if (JSON.stringify(final.links) !== JSON.stringify(sourceControl.links.map(localize))) fail('FINAL_LINK_CHANGED')
  const rendered = md.render(result)
  const attributes = [...rendered.matchAll(/\b(?:alt|title|aria-label)="([^"]*)"/g)].map(match => match[1]).join(' ')
  const visible = md.utils.unescapeAll(rendered.replace(/<[^>]*>/g, '').replace(/https?:\/\/\S+/g, '') + ' ' + attributes)
  if (/\p{Script=Han}/u.test(visible)) fail('VISIBLE_CHINESE:' + locale)
  return {text:result, sections:original.map((h, i) => ({source:h.id,id:canonicalIds[i]})), links:final.links.length}
}

// The MCP instructions arrived in #991 as an independently maintained pair.
// Pin both exact chapters until their four additional translations land. Keep
// them visible to discovery without claiming six-language coverage for them.
/** @param {string} zh @param {string} en */
export function nativeMcpReadmeSections(zh, en) {
  const anchor = '<a id="section-c9d595f176898f8a"></a>'
  /** @param {string} text @param {string} heading @param {string} boundary @param {string} digest */
  function section(text, heading, boundary, digest) {
    const start = text.indexOf(heading)
    const end = text.indexOf(boundary, start + heading.length)
    const body = text.slice(start, end)
    if (start < 0 || end <= start || text.lastIndexOf(heading) !== start || sha(body) !== digest) fail('MCP_SECTION_CHANGED')
    return {start, end, body, digest}
  }
  const original = section(zh, '### 从 Codex 或 IDE 连接 StoryForge\n', '### 第一次接入 AI\n',
    '0c8d6dee7552c8c763b594676edfa200f1e9fbb00f9375c1f0c09d2976482ef8')
  const english = section(en, '### Connect Codex or an IDE to StoryForge\n', anchor,
    'dee665e2fa3098124c18ab47c32b0e1354fac429f3c18055461edf69a3e0396a')
  return {original, english, anchor}
}

export async function projectReadmes(projectRoot = root) {
  checkPublicDocumentMedia(projectRoot)
  const sourceFile = 'README.md', source = fs.readFileSync(path.join(projectRoot, sourceFile), 'utf8')
  const profile = fs.readFileSync(path.join(projectRoot, supportProfilePath))
  if (sha(profile) !== supportProfileSha256) fail('SUPPORT_PROFILE_ORIGINAL_CHANGED')
  const supportLabels = [['zh-CN', sha(supportProfileLabel(source, 'zh-CN'))]]
  const {original: mcp, english, anchor} = nativeMcpReadmeSections(source, fs.readFileSync(path.join(projectRoot, 'README.en.md'), 'utf8'))
  const sharedSource = source.slice(0, mcp.start) + source.slice(mcp.end)
  const table = /** @type {TranslationTable} */ (JSON.parse(fs.readFileSync(path.join(projectRoot, 'i18n/translations.json'), 'utf8')))
  const rows = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  const aliasesFile = 'i18n/readme-anchor-identities.json'
  const aliases = /** @type {ReadmeAliasManifest} */ (JSON.parse(fs.readFileSync(path.join(projectRoot, aliasesFile), 'utf8')))
  if (aliases.schema !== 'storyforge.i18n.readme-anchor-identities.v1'
    || JSON.stringify(Object.keys(aliases.locales).sort()) !== JSON.stringify(README_LOCALES.slice(1).sort())) fail('ANCHOR_REVIEW_REQUIRED')
  const audit = collectRepositorySource({table, includeEnglish:true,
    files:[{path:sourceFile,area:'root-and-other',status:'text-scanned',sha256:sha(source),han:findHan(source)}], readFile:() => source}).indexed[0]
  if (audit.parseErrors || audit.uncollectedHanSpans.length) fail('UNCOLLECTED_SOURCE')
  const retained = [], origins = [], outputs = [], referenced = new Set()
  const sharedEntries = audit.occurrences.flatMap(entry => {
    const {start, end} = entry
    if (start === undefined || end === undefined) fail('UNCOLLECTED_SOURCE')
    if (end <= mcp.start || start >= mcp.end) return [{...entry, start, end}]
    if (start < mcp.start || end > mcp.end) fail('MCP_SECTION_BOUNDARY')
    return []
  })
  for (const entry of sharedEntries) {
    const original = source.slice(entry.start, entry.end)
    if (plainCommandFence(original)) {retained.push({...entry,role:'machine-command-example'}); continue}
    const translations = README_LOCALES.map(locale => resolveDocumentMessage(rows, entry, original, locale))
    if (translations[README_LOCALES.indexOf(entry.sourceLanguage ?? 'zh-CN')].text !== original) fail('SOURCE_CHANGED')
    for (const reference of entry.references) referenced.add(reference.join('\0'))
    origins.push({start:entry.start,end:entry.end,textHash:entry.textHash,sourceLanguage:entry.sourceLanguage ?? 'zh-CN',references:entry.references,
      translations:Object.fromEntries(README_LOCALES.map((locale,i) => [locale,sha(translations[i].text)]))})
  }
  const md = await createMarkdownRenderer(path.join(projectRoot, 'website-docs'))
  const documentRoutes = new Set()
  /** @param {string} directory */
  function documents(directory) {
    for (const entry of fs.readdirSync(path.join(projectRoot,directory),{withFileTypes:true})) {
      const file = directory + '/' + entry.name
      if (entry.isDirectory() && !entry.name.startsWith('.') && !README_LOCALES.includes(entry.name)) documents(file)
      else if (entry.isFile() && file.endsWith('.md') && !file.endsWith('/AGENTS.md')) {
        const route = '/' + file.slice('website-docs/'.length).replace(/index\.md$/, '').replace(/\.md$/, '')
        documentRoutes.add(route); documentRoutes.add(route.endsWith('/') ? route.slice(0,-1) : route + '/')
      }
    }
  }
  documents('website-docs')
  for (const locale of README_LOCALES.slice(1)) {
    let text = sharedSource
    for (const entry of [...sharedEntries].sort((a,b) => b.start - a.start)) {
      const offset = entry.start >= mcp.end ? mcp.body.length : 0
      const original = source.slice(entry.start, entry.end)
      if (!plainCommandFence(original)) text = text.slice(0,entry.start - offset) + resolveDocumentMessage(rows,entry,original,locale).text + text.slice(entry.end - offset)
    }
    const result = stabilizeReadme(sharedSource,text,locale,md,aliases.locales[locale],documentRoutes)
    if (locale === 'en') {
      if (result.text.split(anchor).length !== 2) fail('MCP_SECTION_BOUNDARY')
      result.text = result.text.replace(anchor, () => english.body + anchor)
      result.links += documentControls(md, english.body).links.length
    }
    supportLabels.push([locale, sha(supportProfileLabel(result.text, locale))])
    outputs.push({path:'README.'+locale+'.md',...result})
  }
  const manifest = {schema:'storyforge.i18n.readme-native-source.v1',locales:README_LOCALES,
    generator:{path:'scripts/i18n/project-readmes.mjs',sha256:sha(fs.readFileSync(path.join(projectRoot,'scripts/i18n/project-readmes.mjs')))},
    media:[{path:'scripts/i18n/public-document-media.mjs',sha256:sha(fs.readFileSync(path.join(projectRoot,'scripts/i18n/public-document-media.mjs')))},
      {path:PUBLIC_MEDIA_MANIFEST,sha256:sha(fs.readFileSync(path.join(projectRoot,PUBLIC_MEDIA_MANIFEST)))}],
    source:{path:sourceFile,sha256:sha(source)},aliases:{path:aliasesFile,sha256:sha(fs.readFileSync(path.join(projectRoot,aliasesFile)))},
    supportProfile:{path:supportProfilePath,sha256:supportProfileSha256,labels:Object.fromEntries(supportLabels)},
    referencesHash:sha(JSON.stringify([...referenced].sort().map(id=>rows.get(id)))),
    bilingualSupplement:{section:'StoryForge MCP', zh:mcp.digest, en:english.digest, pending:README_LOCALES.slice(2)},
    origins,retained:retained.map(({start,end,textHash,role})=>({start,end,textHash,role})),
    targets:outputs.map(output=>({path:output.path,sha256:sha(output.text),links:output.links})),
    scope:{machineCodeRetained:true,wholeProjectAccepted:false}}
  return {outputs,manifest}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2]
  if (!['--write','--check'].includes(mode) || process.argv.length !== 3) fail('CHECK_MODE')
  const result = await projectReadmes(), outputs = [...result.outputs,{path:README_MANIFEST,text:JSON.stringify(result.manifest,null,2)+'\n'}]
  const stale = outputs.filter(output=>!fs.existsSync(path.join(root,output.path)) || fs.readFileSync(path.join(root,output.path),'utf8')!==output.text)
  if (mode === '--write') for (const output of stale) fs.writeFileSync(path.join(root,output.path),output.text)
  console.log(JSON.stringify({documents:result.outputs.length,origins:result.manifest.origins.length,retainedCommands:result.manifest.retained.length,changed:stale.map(o=>o.path),wholeProjectAccepted:false}))
  if (mode === '--check' && stale.length) process.exitCode = 1
}
