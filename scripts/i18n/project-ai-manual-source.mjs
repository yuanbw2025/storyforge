import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const source = 'docs/AI-FUNCTIONS-MANUAL.generated.md'
const manifest = 'docs/roadmap/internationalization-ai-manual-manifest.json'
const generator = 'scripts/i18n/project-ai-manual.mjs'
const locales = ['en', 'fr', 'de', 'it', 'es']
const edition = /^docs\/AI-FUNCTIONS-MANUAL\.generated\.(?:en|fr|de|it|es)\.md$/
/** @typedef {{path: string; sha256: string}} Witness */
/** @typedef {{start: number; end: number; textHash: string; reference: [string,string]}} Binding */
/** @typedef {{schema: string; source: Witness; generator: Witness; targets: Array<Witness & {locale: string}>; bindings: Binding[]}} ManualManifest */
/** @typedef {Omit<import('./source-coverage.mjs').CoverageFile, 'occurrences'> & {
 * occurrences?: Array<import('./source-coverage.mjs').CoverageOccurrence & {textHash?: string}>
 * }} IndexedManualFile */
/** @param {Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @returns {never} */
const fail = () => { throw Error('I18N_AI_MANUAL_SOURCE_WITNESS_CHANGED') }

/** @param {string} file */
export function isAiManualEdition(file) {
  return edition.test(file)
}

/** @param {string} root @param {IndexedManualFile[]} indexed */
export function reconcileAiManualSource(root, indexed) {
  execFileSync(process.execPath, [path.join(root, generator), '--check'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 * 1024 * 1024,
  })
  const bytes = fs.readFileSync(path.join(root, manifest))
  /** @type {ManualManifest} */
  const plan = JSON.parse(bytes.toString('utf8'))
  const file = indexed.find(value => value.path === source)
  if (plan.schema !== 'storyforge.i18n.ai-manual.v1' || plan.source.path !== source
    || plan.generator.path !== generator || !file || file.sha256 !== plan.source.sha256
    || !Array.isArray(plan.targets) || !Array.isArray(plan.bindings) || !Array.isArray(file.occurrences)
    || plan.targets.length !== locales.length || plan.bindings.length !== file.occurrences.length) fail()
  const manifestHash = sha(bytes)
  const indexedFiles = new Map(indexed.map(value => [value.path, value]))
  for (const [i, locale] of locales.entries()) {
    const target = plan.targets[i]
    if (target.locale !== locale || target.path !== source.replace(/\.md$/, '.' + locale + '.md')
      || indexedFiles.get(target.path)?.sha256 !== target.sha256) fail()
  }
  for (const [i, occurrence] of file.occurrences.entries()) {
    const binding = plan.bindings[i]
    if (occurrence.start !== binding.start || occurrence.end !== binding.end
      || occurrence.textHash !== binding.textHash || !/^requires-/.test(occurrence.binding ?? '')
      || !Array.isArray(binding.reference) || binding.reference.length !== 2) fail()
  }
  for (const [i, occurrence] of file.occurrences.entries()) {
    occurrence.binding = 'bound-document-projection'
    occurrence.references = [plan.bindings[i].reference]
    occurrence.canonicalProjection = { manifest, manifestHash }
  }
  return { manifest, manifestHash, bindings: plan.bindings.length, editions: plan.targets.length }
}
