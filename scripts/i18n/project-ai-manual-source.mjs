import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'

export const GENERATED_AI_MANUAL = {
  source: 'docs/AI-FUNCTIONS-MANUAL.generated.md',
  manifest: 'docs/roadmap/internationalization-ai-manual-manifest.json',
}
export const NATIVE_REFERENCE_GUIDES = [
  {
    source: 'docs/AI-FUNCTIONS-MANUAL.semantic.md',
    manifest: 'docs/roadmap/internationalization-ai-semantic-guide-manifest.json',
  },
  {
    source: 'docs/guides/CLIENT-DISTRIBUTION.md',
    manifest: 'docs/roadmap/internationalization-client-distribution-guide-manifest.json',
  },
]
const generator = 'scripts/i18n/project-ai-manual.mjs'
const locales = ['en', 'fr', 'de', 'it', 'es']
/** @param {string} source @param {string} locale */
export const referenceEditionPath = (source, locale) => source.replace(/\.md$/, '.' + locale + '.md')
const profiles = [GENERATED_AI_MANUAL, ...NATIVE_REFERENCE_GUIDES]
const generatedEditions = new Set(profiles.flatMap(profile => locales.map(locale => referenceEditionPath(profile.source, locale))))
/** @typedef {typeof GENERATED_AI_MANUAL} ReferenceProfile */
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
export function isNativeReferenceEdition(file) {
  return generatedEditions.has(file)
}

/** @param {string} root @param {IndexedManualFile[]} indexed */
export function reconcileNativeReferenceSources(root, indexed) {
  execFileSync(process.execPath, [path.join(root, generator), '--check', '--include-guides'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 * 1024 * 1024,
  })
  const files = new Map(indexed.map(value => [value.path, value]))
  const verified = profiles.map(profile => verifyReferenceSource(root, files, profile))
  return verified.map(({ manifest, manifestHash, bindings, editions, occurrences, plan }) => {
    for (const [i, occurrence] of occurrences.entries()) {
      occurrence.binding = 'bound-document-projection'
      occurrence.references = [plan.bindings[i].reference]
      occurrence.canonicalProjection = { manifest, manifestHash }
    }
    return { manifest, manifestHash, bindings, editions }
  })
}

/** @param {string} root @param {ReadonlyMap<string, IndexedManualFile>} files @param {ReferenceProfile} profile */
function verifyReferenceSource(root, files, { source, manifest }) {
  const bytes = fs.readFileSync(path.join(root, manifest))
  /** @type {ManualManifest} */
  const plan = JSON.parse(bytes.toString('utf8'))
  const file = files.get(source)
  if (plan.schema !== 'storyforge.i18n.ai-manual.v1' || plan.source.path !== source
    || plan.generator.path !== generator || !file || file.sha256 !== plan.source.sha256
    || !Array.isArray(plan.targets) || !Array.isArray(plan.bindings) || !Array.isArray(file.occurrences)
    || plan.targets.length !== locales.length || plan.bindings.length !== file.occurrences.length) fail()
  const manifestHash = sha(bytes)
  for (const [i, locale] of locales.entries()) {
    const target = plan.targets[i]
    if (target.locale !== locale || target.path !== referenceEditionPath(source, locale)
      || files.get(target.path)?.sha256 !== target.sha256) fail()
  }
  for (const [i, occurrence] of file.occurrences.entries()) {
    const binding = plan.bindings[i]
    if (occurrence.start !== binding.start || occurrence.end !== binding.end
      || occurrence.textHash !== binding.textHash || !/^requires-/.test(occurrence.binding ?? '')
      || !Array.isArray(binding.reference) || binding.reference.length !== 2) fail()
  }
  return { manifest, manifestHash, bindings: plan.bindings.length, editions: plan.targets.length, occurrences: file.occurrences, plan }
}
