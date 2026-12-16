import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const MAP_STUDY_MANIFEST = 'docs/roadmap/internationalization-map-study-media-manifest.json'
export const MAP_STUDY_MEDIA_CLASSIFICATION = 'map-study-complete-locale-captions'
const study = 'examples/world-map-atlas'
const comparison = study + '/comparison'
const research = study + '/RESEARCH.md'
const locales = ['en', 'fr', 'de', 'it', 'es']
const names = ['对照-full.jpg', '对照-临冬城.jpg', '对照-卡林湾.jpg', '对照-君临.jpg']
const catalog = 'domain:project-source'

/** @typedef {{key: string; sourceHash: string; box: [number, number, number, number]}} Heading */
/** @typedef {{file: string; sha256: string; width: number; height: number; headings: Heading[]}} CompareSource */
/** @typedef {{schema: string; headerHeight: number; locales: string[]; sources: CompareSource[]}} Manifest */
/** @typedef {{path: string; sha256?: string; occurrences?: Array<{
 * binding?: string; box?: number[]; textHash?: string; references?: [string, string][];
 * canonicalProjection?: {manifest: string; manifestHash: string; source?: string; role?: string}
 * }>; mediaReview?: {classification: string; publicEdition?: {
 * manifest: string; manifestHash: string; assetHash: string; role: 'source' | 'edition'
 * }}}} IndexedMedia */

const fail = () => { throw new Error('I18N_MAP_STUDY_MEDIA_INVALID') }
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
/** @param {string} value */
const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
/** @param {string} locale */
const localeLink = locale => 'comparison/locales/' + locale + '.html'
export const MAP_STUDY_RESEARCH_LINKS = locales.map(locale => '[' + locale.toUpperCase() + '](' + localeLink(locale) + ')').join(' · ')

/** @param {CompareSource} shot @param {string[]} labels @param {number} headerHeight */
function figure(shot, labels, headerHeight) {
  // Percentage margins are relative to the containing width, including at
  // narrow viewport sizes. The source photograph's original header is clipped.
  const crop = (headerHeight / shot.width * 100).toFixed(8) + '%'
  return '<figure>\n<figcaption>' + labels.map(label => '<span>' + escapeHtml(label) + '</span>').join('')
    + '</figcaption>\n<div class="map"><img width="' + shot.width + '" height="' + shot.height
    + '" style="margin-top:-' + crop + '" src="../' + encodeURIComponent(shot.file)
    + '" alt="' + escapeHtml(shot.file.slice(3, -4)) + '"></div>\n</figure>'
}

/** @param {string} root @param {boolean} [write] */
export function checkMapStudyMedia(root, write = false) {
  const manifestText = fs.readFileSync(path.join(root, MAP_STUDY_MANIFEST))
  /** @type {Manifest} */
  const manifest = JSON.parse(manifestText.toString('utf8'))
  if (manifest.schema !== 'storyforge.i18n.map-study-media.v1' || manifest.headerHeight !== 40
    || !same(manifest.locales, locales) || !Array.isArray(manifest.sources)
    || !same(manifest.sources.map(value => value.file), names)) fail()

  /** @type {import('./translation-table.mjs').TranslationTable} */
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const resources = new Map(table.rows.filter(row => row[0] === catalog).map(row => [row[1], row]))
  const localeColumns = ['zh-CN', ...locales].map(locale => table.columns.indexOf(locale))
  if (localeColumns.some(index => index < 2) || new Set(localeColumns).size !== 6) fail()
  /** @type {Map<string, string[]>} */
  const localized = new Map()
  for (const [index, source] of manifest.sources.entries()) {
    if (source.width !== 1500 || source.height !== (index === 0 ? 380 : 390)
      || !Array.isArray(source.headings) || source.headings.length !== 3) fail()
    const image = path.join(root, comparison, source.file)
    if (!fs.lstatSync(image).isFile() || sha(fs.readFileSync(image)) !== source.sha256) fail()
    for (const [column, heading] of source.headings.entries()) {
      const row = resources.get(heading.key)
      const cells = row ? localeColumns.map(column => row[column]) : []
      const original = cells[0]
      const box = heading.box
      if (typeof original !== 'string' || sha(original) !== heading.sourceHash
        || !heading.key.startsWith('/source_') || !heading.sourceHash.startsWith(heading.key.slice(8))
        || cells.length !== 6 || !cells.every(cell => typeof cell === 'string' && cell.trim() && !/[\n{}<>]/.test(cell))
        || !Array.isArray(box) || box.length !== 4 || box.some(value => !Number.isFinite(value) || value < 0 || value > 1)
        || box[0] < column / 3 || box[0] + box[2] > (column + 1) / 3
        || (1 - box[1]) * source.height > manifest.headerHeight || box[1] + box[3] > 1) fail()
      localized.set(heading.key, /** @type {string[]} */ (cells))
    }
    if (index > 0 && !same(source.headings.map(heading => heading.key), manifest.sources[0].headings.map(heading => heading.key))) fail()
  }

  if (!fs.readFileSync(path.join(root, research), 'utf8').split('\n').includes(MAP_STUDY_RESEARCH_LINKS)) fail()
  for (const [index, locale] of locales.entries()) {
    const labels = manifest.sources[0].headings.map(heading => localized.get(heading.key)?.[index + 1] ?? fail())
    const navigation = '<nav><a lang="zh-CN" href="../../RESEARCH.md">ZH</a>' + locales.map(other =>
      '<a lang="' + other + '" href="' + other + '.html"' + (locale === other ? ' aria-current="page"' : '') + '>' + other.toUpperCase() + '</a>').join('') + '</nav>'
    const content = '<!doctype html>\n<html lang="' + locale + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
      + '<title>StoryForge · ' + escapeHtml(labels[1]) + '</title>\n'
      + '<style>body{margin:0;background:#f3efe5;color:#202a25;font:16px/1.4 system-ui,sans-serif}main{max-width:1500px;margin:auto;padding:16px}'
      + 'nav{display:flex;gap:1rem;flex-wrap:wrap;padding:.5rem 0 1rem}a{color:#284239}a[aria-current]{font-weight:700}'
      + 'figure{margin:0 0 1.5rem}figcaption{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:8px 0;font-weight:600;overflow-wrap:anywhere}'
      + 'figcaption span{padding:0 5px}.map{overflow:hidden}.map img{display:block;width:100%;height:auto}</style>\n</head>\n<body>\n<main>\n'
      + navigation + '\n' + manifest.sources.map(source => figure(source, labels, manifest.headerHeight)).join('\n')
      + '\n</main>\n</body>\n</html>\n'
    const target = path.join(root, study, localeLink(locale))
    if (write) {
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.writeFileSync(target, content)
    } else if (!fs.lstatSync(target).isFile() || fs.readFileSync(target, 'utf8') !== content) fail()
  }
  return { manifest: MAP_STUDY_MANIFEST, manifestHash: sha(manifestText), sources: manifest.sources, editions: locales.length }
}

/** @param {string} root @param {IndexedMedia[]} indexed */
export function reconcileMapStudyMedia(root, indexed) {
  const { manifest, manifestHash, sources, editions } = checkMapStudyMedia(root)
  const files = new Map(indexed.map(file => [file.path, file]))
  const reviewed = sources.map(source => {
    const file = files.get(comparison + '/' + source.file)
    if (!file || file.sha256 !== source.sha256 || file.mediaReview?.classification !== 'project-overlay-needs-localization'
      || file.occurrences?.length !== source.headings.length) throw new Error('I18N_MAP_STUDY_SOURCE_INVENTORY_CHANGED')
    for (const [index, heading] of source.headings.entries()) {
      const occurrence = file.occurrences[index]
      if (occurrence.binding !== 'requires-localized-asset' || occurrence.textHash !== heading.sourceHash
        || !same(occurrence.references, [[catalog, heading.key]]) || !same(occurrence.box, heading.box)) fail()
    }
    return { file, occurrences: file.occurrences, source }
  })
  for (const { file, occurrences, source } of reviewed) {
    for (const occurrence of occurrences) {
      occurrence.binding = 'bound-document-projection'
      occurrence.canonicalProjection = { manifest, manifestHash, source: file.path, role: 'map-study-heading' }
    }
    file.mediaReview = { ...file.mediaReview, classification: MAP_STUDY_MEDIA_CLASSIFICATION,
      publicEdition: { manifest, manifestHash, assetHash: source.sha256, role: 'source' } }
  }
  return { manifest, manifestHash, sources: sources.length, editions }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3 || !['--write', '--check'].includes(process.argv[2])) fail()
  const result = checkMapStudyMedia(path.resolve(import.meta.dirname, '../..'), process.argv[2] === '--write')
  console.log(JSON.stringify({ sources: result.sources.length, editions: result.editions }))
}
