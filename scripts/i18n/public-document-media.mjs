import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'

export const PUBLIC_MEDIA_MANIFEST = 'docs/roadmap/internationalization-public-media-manifest.json'
export const PUBLIC_MEDIA_LOCALES = ['en','fr','de','it','es']
export const PUBLIC_MEDIA_NAMES = ['home-current','longform-create-current','longform-outline-current','data-current','ttrpg-current']
export const PUBLIC_TUTORIAL_MEDIA_NAMES = ['openworld-source','openworld-brief','openworld-scale','openworld-confirmation','openworld-model-budget','openworld-showcase-start','openworld-player-scene','openworld-player-map','openworld-player-saves', "ttrpg-library", "ttrpg-world-selection", "ttrpg-vision", "ttrpg-rules", "ttrpg-seats", "ttrpg-plan-confirmation",'ttrpg-session-zero','ttrpg-consensus', "shared-world-release", "adventure-wizard", "adventure-direction", "adventure-analysis-entry", "adventure-starting-points", "adventure-brief-save", "adventure-production-start", "adventure-export-gates"]
const LANGUAGE_MEDIA = 'language-settings'
const GLM_MEDIA = 'glm-proxy'
export const PUBLIC_SETTINGS_MEDIA_NAMES = ['qwen-retirement-plan', LANGUAGE_MEDIA, GLM_MEDIA]
const MCP_AUTHORIZATION_MEDIA = 'mcp-authorization'
const MCP_AUTHORIZATION_SOURCES = ['/images/tutorials/mcp/authorization.png', '/images/tutorials/mcp/authorization-en.png']
const LONGFORM_LENGTH_MEDIA = 'one-click-book'

/** @typedef {{path: string, sha256: string}} FileProof */
/** @typedef {{id: string, sources: FileProof[], editions: Record<string, FileProof & {height?: number}>, captureProof?: FileProof}} MediaAsset */
/** @typedef {{schema: string, locales: string[], captureProof: FileProof, assets: MediaAsset[]}} PublicMediaManifest */

/** @param {string} name */
function tutorialMediaSource(name) {
  if (PUBLIC_TUTORIAL_MEDIA_NAMES.includes(name)) return { directory: 'interactive', extension: 'webp' }
  if (PUBLIC_SETTINGS_MEDIA_NAMES.includes(name)) return { directory: 'settings', extension: 'png' }
  if (name === LONGFORM_LENGTH_MEDIA) return { directory: 'longform', extension: 'png' }
}

/** Only reviewed project screenshots have locale editions. Work artwork,
 * external media, unknown assets and executable examples retain their URLs.
 * @param {string} href @param {string} locale */
export function localizePublicDocumentMedia(href, locale) {
  const mcp = typeof href === 'string' && href.match(/^\/images\/tutorials\/mcp\/authorization(?:-en)?\.png([?#].*)?$/)
  if (mcp && locale !== 'zh-CN') {
    if (!PUBLIC_MEDIA_LOCALES.includes(locale)) throw Error('I18N_PUBLIC_MEDIA_LOCALE_INVALID')
    return '/images/tutorials/' + locale + '/mcp/authorization.png' + (mcp[1] ?? '')
  }
  const tutorialMatch = typeof href === 'string' && href.match(/^\/images\/tutorials\/(interactive|settings|longform)\/([a-z-]+)\.(webp|png)([?#].*)?$/)
  const tutorial = tutorialMatch ? tutorialMediaSource(tutorialMatch[2]) : undefined
  if (tutorial && tutorialMatch && tutorial.directory === tutorialMatch[1] && tutorial.extension === tutorialMatch[3] && locale !== 'zh-CN') {
    if (!PUBLIC_MEDIA_LOCALES.includes(locale)) throw Error('I18N_PUBLIC_MEDIA_LOCALE_INVALID')
    return '/images/tutorials/' + locale + '/' + tutorial.directory + '/' + tutorialMatch[2] + '.png' + (tutorialMatch[4] ?? '')
  }
  const match = typeof href === 'string' && href.match(/^(\.\/docs\/assets\/readme\/|\/assets\/current\/)([a-z-]+)\.png([?#].*)?$/)
  if (!match || !PUBLIC_MEDIA_NAMES.includes(match[2]) || locale === 'zh-CN') return href
  if (!PUBLIC_MEDIA_LOCALES.includes(locale)) throw Error('I18N_PUBLIC_MEDIA_LOCALE_INVALID')
  return (match[1].startsWith('.') ? './website-docs/public' : '') + '/assets/current/' + locale + '/' + match[2] + '.png' + (match[3] ?? '')
}

/** @param {string} root @param {PublicMediaManifest} manifest */
export function checkPublicDocumentMedia(root, manifest = JSON.parse(fs.readFileSync(path.join(root, PUBLIC_MEDIA_MANIFEST), 'utf8'))) {
  /** @param {Buffer} data */
  const sha = data => createHash('sha256').update(data).digest('hex')
  /** @type {() => never} */
  const fail = () => { throw Error('I18N_PUBLIC_MEDIA_MANIFEST_INVALID') }
  if (manifest.schema !== 'storyforge.i18n.public-document-media.v1' || JSON.stringify(manifest.locales) !== JSON.stringify(PUBLIC_MEDIA_LOCALES)
    || !Array.isArray(manifest.assets) || JSON.stringify(manifest.assets.map(a => a.id)) !== JSON.stringify([
      ...PUBLIC_MEDIA_NAMES, ...PUBLIC_TUTORIAL_MEDIA_NAMES, ...PUBLIC_SETTINGS_MEDIA_NAMES, MCP_AUTHORIZATION_MEDIA, LONGFORM_LENGTH_MEDIA,
    ])) fail()
  /** @param {FileProof | undefined} row */
  const file = row => {
    if (!row || typeof row.path !== 'string' || path.isAbsolute(row.path) || row.path.split('/').includes('..') || !/^[a-f0-9]{64}$/.test(row.sha256 ?? '')) fail()
    const absolute = path.join(root, row.path)
    if (!fs.lstatSync(absolute).isFile() || fs.lstatSync(absolute).isSymbolicLink()) fail()
    const bytes = fs.readFileSync(absolute)
    if (sha(bytes) !== row.sha256) fail()
    return bytes
  }
  file(manifest.captureProof)
  let sources = 0, editions = 0, bytes = 0
  for (const asset of manifest.assets) {
    const tutorial = tutorialMediaSource(asset.id)
    const mcp = asset.id === MCP_AUTHORIZATION_MEDIA
    const longform = asset.id === LONGFORM_LENGTH_MEDIA
    const language = asset.id === LANGUAGE_MEDIA
    const glm = asset.id === GLM_MEDIA
    const nativeCrop = language || longform || glm
    const canonical = mcp ? MCP_AUTHORIZATION_SOURCES.map(url => 'website-docs/public' + url)
      : tutorial ? ['website-docs/public/images/tutorials/' + tutorial.directory + '/' + asset.id + '.' + tutorial.extension]
      : ['docs/assets/readme/' + asset.id + '.png', ...(asset.id === 'ttrpg-current' ? [] : ['website-docs/public/assets/current/' + asset.id + '.png'])]
    if (tutorial) file(asset.captureProof)
    /** @type {Map<string, {locale: string; sha256: string; width: number; height: number}>} */
    const capturedSizes = new Map()
    if (mcp || nativeCrop) {
      const witness = JSON.parse(file(asset.captureProof).toString('utf8'))
      const { localeReadback } = witness
      if (glm && (witness.schema !== 'storyforge.docs.glm-proxy-capture.v1'
        || witness.nativeComponent !== 'src/components/settings/AIConfigPanel.tsx' || witness.route !== '/storyforge/home/settings'
        || witness.componentPreview !== true || witness.emptyIsolatedBrowser !== true || witness.provider !== 'glm'
        || witness.modelRequests !== 0 || witness.authorDataAccessed !== false || !/^[a-f0-9]{40}$/.test(witness.sourceHead))) fail()
      if (language && (witness.schema !== 'storyforge.i18n.language-selector-screenshot.v1'
        || witness.nativeComponent !== 'src/components/settings/LanguageSelector.tsx' || witness.route !== '/storyforge/home/settings'
        || witness.modelRequests !== 0 || witness.authorDataAccessed !== false || !/^[a-f0-9]{40}$/.test(witness.sourceHead)
        || JSON.stringify(witness.selectableLocales) !== JSON.stringify(['zh-CN', ...PUBLIC_MEDIA_LOCALES]))) fail()
      if (longform && (witness.schema !== 'storyforge.i18n.longform-help-screenshot.v1'
        || witness.nativeComponent !== 'src/components/agent/LongformDraftPanel.tsx' || witness.route !== '/long'
        || witness.modelRequests !== 0 || !/^[a-f0-9]{40}$/.test(witness.sourceHead))) fail()
      if (!Array.isArray(localeReadback) || localeReadback.length !== PUBLIC_MEDIA_LOCALES.length + 1) fail()
      for (const capture of localeReadback) {
        if (!capture || typeof capture.locale !== 'string' || capturedSizes.has(capture.locale)) fail()
        if (longform && JSON.stringify(capture.lengthInputs) !== JSON.stringify(['1000000','3000'])) fail()
        if (glm && (capture.width !== 689 || capture.height !== 102
          || (capture.locale === 'zh-CN' && capture.sha256 !== asset.sources?.[0]?.sha256))) fail()
        if (language && (capture.width !== 1032 || capture.height !== 110 || !capture.heading?.trim() || !capture.label?.trim()
          || (capture.locale === 'zh-CN' && capture.sha256 !== asset.sources?.[0]?.sha256))) fail()
        capturedSizes.set(capture.locale, capture)
      }
      if (!capturedSizes.has('zh-CN')) fail()
    }
    if (!Array.isArray(asset.sources) || JSON.stringify(asset.sources.map(s => s.path)) !== JSON.stringify(canonical)
      || JSON.stringify(Object.keys(asset.editions ?? {})) !== JSON.stringify(PUBLIC_MEDIA_LOCALES)) fail()
    for (const source of asset.sources) {
      const image = file(source)
      if (glm && (image.length < 24 || image.subarray(0,8).toString('hex') !== '89504e470d0a1a0a'
        || image.readUInt32BE(16) !== 689 || image.readUInt32BE(20) !== 102)) fail()
      sources++
    }
    for (const locale of PUBLIC_MEDIA_LOCALES) {
      const row = asset.editions[locale]
      const expected = mcp ? 'website-docs/public/images/tutorials/' + locale + '/mcp/authorization.png'
        : tutorial ? 'website-docs/public/images/tutorials/' + locale + '/' + tutorial.directory + '/' + asset.id + '.png'
        : 'website-docs/public/assets/current/' + locale + '/' + asset.id + '.png'
      if (row?.path !== expected) fail()
      const image = file(row)
      const capture = capturedSizes.get(locale)
      const width = nativeCrop ? capture?.width : mcp ? 1192 : 1440
      const height = mcp || nativeCrop ? row.height : 1000
      if ((mcp || nativeCrop) && (!capture || capture.width !== width || capture.height !== height || capture.sha256 !== row.sha256)) fail()
      if (width === undefined || !Number.isSafeInteger(width) || width <= 0
        || height === undefined || !Number.isSafeInteger(height) || height <= 0 || image.length < 24
        || image.subarray(0,8).toString('hex') !== '89504e470d0a1a0a'
        || image.readUInt32BE(16) !== width || image.readUInt32BE(20) !== height) fail()
      editions++; bytes += image.length
    }
  }
  return {sources,editions,bytes,locales:PUBLIC_MEDIA_LOCALES.length}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3 || process.argv[2] !== '--check') throw Error('I18N_PUBLIC_MEDIA_CHECK_MODE_INVALID')
  console.log(JSON.stringify(checkPublicDocumentMedia(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'))))
}
