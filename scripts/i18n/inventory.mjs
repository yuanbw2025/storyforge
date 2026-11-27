import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

/** @typedef {{column: number, length: number, form: string}} Span */
/** @typedef {{line: number, spans: Span[]}} Hit */
/** @typedef {{path: string, area: string, tracked: boolean, pathHasHan: boolean, status: string, bytes?: number, sha256?: string, encoding?: string, han?: Hit[], locale?: Hit[], target?: string, reason?: string}} FileEntry */

const han = /\p{Script=Han}/u
const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** Inventory every direct or encoded Han run, including comments and regexes.
 * Columns and lengths are one-based/UTF-16, matching editor source positions.
 * This is discovery, never an assertion that a match is safe to translate.
 * @param {string} text
 * @returns {Hit[]} */
export function findHan(text) {
  /** @type {Hit[]} */
  const hits = []
  for (const [index, line] of text.split('\n').entries()) {
    /** @type {Span[]} */
    const spans = []
    for (const match of line.matchAll(/\p{Script=Han}+/gu)) {
      spans.push({ column: match.index + 1, length: match[0].length, form: 'literal' })
    }
    for (const match of line.matchAll(/\\u\{([\da-fA-F]{1,6})\}|\\u([\da-fA-F]{4})|&#[xX]([\da-fA-F]+);?|&#(\d+);?|\\U([\da-fA-F]{8})|\\([\da-fA-F]{1,6})/g)) {
      const numeric = Number.parseInt(match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5] ?? match[6], match[4] === undefined ? 16 : 10)
      if (numeric > 0x10ffff || !han.test(String.fromCodePoint(numeric))) continue
      spans.push({ column: match.index + 1, length: match[0].length, form: match[0].startsWith('&#') ? 'html-entity' : 'unicode-escape' })
    }
    // JS/JSON can encode supplementary Han using a UTF-16 surrogate pair.
    for (const match of line.matchAll(/\\u([dD][89aAbB][\da-fA-F]{2})\\u([dD][c-fC-F][\da-fA-F]{2})/g)) {
      const value = String.fromCharCode(Number.parseInt(match[1], 16), Number.parseInt(match[2], 16))
      if (han.test(value)) spans.push({ column: match.index + 1, length: match[0].length, form: 'unicode-surrogate-pair' })
    }
    for (const match of line.matchAll(/(?:%[\da-fA-F]{2})+/g)) {
      try {
        if (han.test(decodeURIComponent(match[0]))) spans.push({ column: match.index + 1, length: match[0].length, form: 'uri-escape' })
      } catch { /* Invalid URI bytes are not assumed to encode Han. */ }
    }
    if (spans.length) hits.push({ line: index + 1, spans: spans.sort((a, b) => a.column - b.column) })
  }
  return hits
}

/** These also matter when the file contains no Han text.
 * @param {string} text
 * @returns {Hit[]} */
export function findChineseLocaleSignals(text) {
  /** @type {Hit[]} */
  const hits = []
  for (const [index, line] of text.split('\n').entries()) {
    const spans = [...line.matchAll(/\bzh(?:[-_][A-Za-z0-9]+)*\b/g)]
      .map(match => ({ column: match.index + 1, length: match[0].length, form: 'locale-token' }))
    if (spans.length) hits.push({ line: index + 1, spans })
  }
  return hits
}

/** @param {Buffer} buffer
 * @returns {{text: string, encoding: string} | null} */
export function decodeText(buffer) {
  let encoding = 'utf-8'
  if (buffer[0] === 0xff && buffer[1] === 0xfe) encoding = 'utf-16le'
  if (buffer[0] === 0xfe && buffer[1] === 0xff) encoding = 'utf-16be'
  if (encoding === 'utf-8' && buffer.includes(0)) return null
  try {
    return { text: new TextDecoder(encoding, { fatal: true }).decode(buffer), encoding }
  } catch {
    return null
  }
}

/** Grouping does not exempt any directory from scanning.
 * @param {string} name */
export function areaFor(name) {
  if (name.startsWith('src/i18n/')) return 'language-resources'
  if (/^src\/lib\/(?:ai|agent|context-gateway|registry|product-production)\//.test(name)) return 'ai-context-governance'
  if (/^src\//.test(name)) return 'application'
  if (/^(?:android|packaging)\/|^scripts\/(?:desktop|distribution)\//.test(name)) return 'native-clients'
  if (/^website-docs\//.test(name)) return 'public-knowledge-base'
  if (/^(?:showcase|ui-preview)\//.test(name)) return 'website-and-preview'
  if (/^(?:public|examples)\//.test(name)) return 'assets-examples-packages'
  if (/^tests\//.test(name)) return 'tests-and-fixtures'
  if (/^docs\//.test(name)) return 'engineering-documents'
  if (/^(?:scripts|tools|services)\//.test(name)) return 'tooling-services'
  if (/^\.github\//.test(name)) return 'github-and-distribution'
  return 'root-and-other'
}

/** @param {string} root
 * @param {string[]} args */
function gitPaths(root, args) {
  return execFileSync('git', ['-C', root, 'ls-files', '-z', ...args], { maxBuffer: 64 * 1024 * 1024 })
    .toString('utf8').split('\0').filter(Boolean)
}

/** No path exemptions, no content excerpts, and no following source symlinks.
 * Binary files/archives/media are explicit review items, not silently clean.
 * @param {string} root */
export function scanRepository(root) {
  const tracked = new Set(gitPaths(root, ['--cached']))
  const names = [...new Set([...tracked, ...gitPaths(root, ['--others', '--exclude-standard'])])].sort()
  /** @type {FileEntry[]} */
  const files = []
  for (const name of names) {
    if (path.isAbsolute(name) || name.split(/[\\/]/).includes('..')) throw new Error(`Unsafe Git path: ${name}`)
    /** @type {FileEntry} */
    const entry = { path: name, area: areaFor(name), tracked: tracked.has(name), pathHasHan: han.test(name), status: 'pending' }
    files.push(entry)
    const absolute = path.join(root, name)
    try {
      const stat = fs.lstatSync(absolute)
      if (stat.isSymbolicLink()) {
        entry.status = 'symlink-review'
        entry.target = fs.readlinkSync(absolute)
        continue
      }
      if (!stat.isFile()) {
        entry.status = 'non-file-review'
        continue
      }
      const bytes = fs.readFileSync(absolute)
      entry.bytes = bytes.length
      entry.sha256 = createHash('sha256').update(bytes).digest('hex')
      const decoded = decodeText(bytes)
      if (decoded === null) {
        entry.status = 'binary-or-encoding-review'
        continue
      }
      entry.status = 'text-scanned'
      entry.encoding = decoded.encoding
      entry.han = findHan(decoded.text)
      entry.locale = findChineseLocaleSignals(decoded.text)
    } catch (error) {
      entry.status = 'read-error'
      entry.reason = error instanceof Error ? error.message : String(error)
    }
  }
  /** @type {Record<string, {files: number, hanFiles: number, hanLines: number, localeFiles: number, reviewFiles: number}>} */
  const areas = {}
  for (const file of files) {
    const area = areas[file.area] ??= { files: 0, hanFiles: 0, hanLines: 0, localeFiles: 0, reviewFiles: 0 }
    area.files++
    if (file.han?.length) { area.hanFiles++; area.hanLines += file.han.length }
    if (file.locale?.length) area.localeFiles++
    if (file.status !== 'text-scanned') area.reviewFiles++
  }
  return {
    schema: 'storyforge-i18n-discovery.v1',
    head: execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    scope: 'All index paths plus nonignored untracked paths, including hidden paths; working-copy bytes and per-file SHA-256.',
    columnUnits: 'one-based UTF-16 code units; line numbers are one-based',
    limitations: [
      'Han matches include Chinese, Japanese and other Han-script text; matches require semantic review.',
      'Discovery includes comments, tests and machine contracts; it never authorizes blind translation.',
      'Binary/media/archive, symlink, non-file and read-error entries remain explicitly unreviewed.',
      'Git-ignored paths are listed separately; generated output and dependencies are not source translation evidence.',
      'This does not prove rendered coverage, OCR, remote responses, translation quality or completed internationalization.',
    ],
    summary: {
      files: files.length,
      hanFiles: files.filter(f => f.han?.length).length,
      hanLines: files.reduce((n, f) => n + (f.han?.length ?? 0), 0),
      localeFiles: files.filter(f => f.locale?.length).length,
      pathHanFiles: files.filter(f => f.pathHasHan).length,
      manualReviewFiles: files.filter(f => f.status !== 'text-scanned').length,
      readErrors: files.filter(f => f.status === 'read-error').length,
      areas,
    },
    ignoredPaths: gitPaths(root, ['--others', '--ignored', '--exclude-standard', '--directory']),
    files,
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args.length !== 2 || args[0] !== '--out') throw new Error('Usage: node scripts/i18n/inventory.mjs --out /absolute/path/inventory.json')
  const output = path.resolve(args[1])
  if (output === defaultRoot || output.startsWith(defaultRoot + path.sep)) throw new Error('Write discovery output outside the repository to avoid self-counting generated reports.')
  const report = scanRepository(defaultRoot)
  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.writeFileSync(output, JSON.stringify(report) + '\n', { flag: 'wx' })
  console.log(JSON.stringify({ output, head: report.head, ...report.summary }, null, 2))
  if (report.summary.readErrors) process.exitCode = 1
}
