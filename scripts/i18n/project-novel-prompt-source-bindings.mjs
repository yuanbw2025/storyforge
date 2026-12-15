import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const manifestFile = 'docs/roadmap/internationalization-novel-prompt-manifest.json'
const sourceFiles = ['src/lib/ai/prompt-seeds-novel.ts', 'src/lib/ai/prompt-seed-bindings-novel.ts']
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const sha = value => createHash('sha256').update(value).digest('hex')
const isHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const fail = () => { throw Error('I18N_NOVEL_PROMPT_PROJECTION_PROOF_INVALID') }

/** A definition is covered only at an exact, source-hashed origin checked
 * against its actual atomic template field and all six runtime resources. */
export function bindCheckedNovelPromptSources(indexed, manifest, manifestHash) {
  if (manifest.schema !== 'storyforge.i18n.novel-prompt-projection.v1' || JSON.stringify(manifest.locales) !== JSON.stringify(locales)
    || !Array.isArray(manifest.sources) || manifest.sources.length !== sourceFiles.length || !isHash(manifestHash)
    || !Array.isArray(manifest.assets) || !manifest.assets.length || new Set(manifest.assets).size !== manifest.assets.length) fail()
  const sources = new Map(); let bindings = 0, files = 0
  for (const source of manifest.sources) {
    if (!sourceFiles.includes(source.source) || sources.has(source.source) || !isHash(source.sourceHash) || !Array.isArray(source.bindings)) fail()
    const positions = new Map()
    for (const binding of source.bindings) {
      if (!Number.isInteger(binding.start) || !Number.isInteger(binding.end) || binding.start < 0 || binding.end <= binding.start
        || !isHash(binding.textHash) || !manifest.assets.includes(binding.assetId)
        || JSON.stringify(binding.references) !== JSON.stringify([['prompts', '/' + binding.assetId]])
        || typeof binding.property !== 'string' || !/^\/(?:[^~]|~[01])+$/.test(binding.property)
        || JSON.stringify(Object.keys(binding.localeValueHashes ?? {}).sort()) !== JSON.stringify([...locales].sort())
        || Object.values(binding.localeValueHashes).some(value => !isHash(value))) fail()
      const id = binding.start + ':' + binding.end; if (positions.has(id)) fail(); positions.set(id, binding)
    }
    sources.set(source.source, { source, positions })
  }
  for (const file of indexed) {
    const selected = sources.get(file.path); if (!selected) continue
    if (selected.source.sourceHash !== file.sha256) fail()
    let count = 0
    for (const occurrence of file.occurrences ?? []) {
      const binding = selected.positions.get(occurrence.start + ':' + occurrence.end)
      if (!binding || !/^requires-/.test(occurrence.binding)) continue
      if (occurrence.textHash !== binding.textHash) fail()
      occurrence.binding = 'bound-native-prompt-projection'
      occurrence.references = binding.references
      occurrence.canonicalProjection = { manifest: manifestFile, manifestHash, assetId: binding.assetId, property: binding.property }
      count++; bindings++
    }
    if (count) files++
  }
  return { manifest: manifestFile, manifestHash, generatorHash: manifest.generatorHash, locales,
    canonicalFiles: files, canonicalBindings: bindings, assets: manifest.assets.length,
    validation: { script: 'scripts/i18n/project-novel-prompt-projection.mjs', args: ['--check'] },
    scope: { compiledNovelPromptDefinitions: true, unrelatedSourcesAccepted: false, wholeProjectAccepted: false } }
}

export function reconcileNovelPromptSourceBindings(root, indexed) {
  execFileSync(process.execPath, [path.join(root, 'scripts/i18n/project-novel-prompt-projection.mjs'), '--check'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 * 1024 * 1024,
  })
  const raw = fs.readFileSync(path.join(root, manifestFile)), manifest = JSON.parse(raw)
  bindCheckedNovelPromptSources([], manifest, sha(raw))
  if (manifest.generatorHash !== sha(fs.readFileSync(path.join(root, 'scripts/i18n/project-novel-prompt-projection.mjs')))) fail()
  if (!Array.isArray(manifest.evidence) || !manifest.evidence.length) fail()
  for (const entry of manifest.evidence) {
    const target = path.resolve(root, entry.path)
    if (!target.startsWith(path.resolve(root) + path.sep) || !isHash(entry.sha256) || sha(fs.readFileSync(target)) !== entry.sha256) fail()
  }
  return bindCheckedNovelPromptSources(indexed, manifest, sha(raw))
}
