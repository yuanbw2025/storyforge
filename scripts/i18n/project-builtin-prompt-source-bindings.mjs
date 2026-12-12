import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const manifestFile = 'docs/roadmap/internationalization-builtin-prompt-manifest.json'
const sourceFiles = ['core', 'tools', 'genre-packs', 'genre-packs-extended', 'preparation'].map(name => `src/lib/ai/prompt-seeds-${name}.ts`).concat('src/lib/ai/prompt-seeds-craft.ts')
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const sha = value => createHash('sha256').update(value).digest('hex')
const isHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const validPointer = value => typeof value === 'string' && /^\/(?:[^~]|~[01])+$/.test(value)
const fail = () => { throw Error('I18N_BUILTIN_PROMPT_PROJECTION_PROOF_INVALID') }
function hashes(value) {
  return JSON.stringify(Object.keys(value ?? {}).sort()) === JSON.stringify([...locales].sort()) && Object.values(value).every(isHash)
}

/** Reclassify exact reviewed definitions, never an entire file or equal text. */
export function bindCheckedBuiltinPromptSources(indexed, manifest, manifestHash) {
  if (manifest.schema !== 'storyforge.i18n.builtin-prompt-origins.v1' || JSON.stringify(manifest.locales) !== JSON.stringify(locales)
    || !Array.isArray(manifest.sources) || manifest.sources.length !== sourceFiles.length || !isHash(manifestHash) || !isHash(manifest.generatorHash)
    || !Array.isArray(manifest.assets) || !manifest.assets.length || new Set(manifest.assets).size !== manifest.assets.length) fail()
  const sources = new Map(); let bindings = 0, files = 0
  for (const source of manifest.sources) {
    if (!sourceFiles.includes(source.source) || sources.has(source.source) || !isHash(source.sourceHash) || !Array.isArray(source.bindings)) fail()
    const craft = source.source === 'src/lib/ai/prompt-seeds-craft.ts'
    if (craft && (!source.compilerTrace?.fullCompiledContentRestoredExactly || !source.compilerTrace.staticFactoryOnly
      || !Number.isInteger(source.compilerTrace.templates) || source.compilerTrace.templates < 1
      || !Number.isInteger(source.compilerTrace.origins) || source.compilerTrace.origins < source.bindings.length
      || !Number.isInteger(source.compilerTrace.nativeUses) || source.compilerTrace.nativeUses < source.bindings.length)) fail()
    const positions = new Map()
    for (const binding of source.bindings) {
      if (!Number.isInteger(binding.start) || !Number.isInteger(binding.end) || binding.start < 0 || binding.end <= binding.start
        || !isHash(binding.textHash) || !Array.isArray(binding.projections) || !binding.projections.length) fail()
      for (const projection of binding.projections) {
        if (!manifest.assets.includes(projection.assetId) || !validPointer(projection.property) || !hashes(projection.localeValueHashes)
          || !['stable-select-identity', 'native-field', 'compiled-native-field'].includes(projection.valueRole)) fail()
        if ((projection.valueRole === 'compiled-native-field') !== craft) fail()
        if (projection.valueRole === 'stable-select-identity' && (!validPointer(projection.displayProperty) || !hashes(projection.displayValueHashes))) fail()
      }
      const references = [...new Set(binding.projections.map(p => p.assetId))].sort().map(id => ['prompts', '/' + id])
      if (JSON.stringify(binding.references) !== JSON.stringify(references)) fail()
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
      occurrence.canonicalProjection = { manifest: manifestFile, manifestHash, projections: binding.projections }
      count++; bindings++
    }
    if (count) files++
  }
  return { manifest: manifestFile, manifestHash, generatorHash: manifest.generatorHash, locales,
    canonicalFiles: files, canonicalBindings: bindings, assets: manifest.assets.length, verifiedTemplates: manifest.verifiedTemplates,
    validation: { script: 'scripts/i18n/project-builtin-prompt-projection.mjs', args: ['--check'] },
    scope: { exactBuiltinPromptDefinitions: true, unrelatedSourcesAccepted: false, wholeProjectAccepted: false } }
}

export function reconcileBuiltinPromptSourceBindings(root, indexed) {
  execFileSync(process.execPath, [path.join(root, 'scripts/i18n/project-builtin-prompt-projection.mjs'), '--check'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 * 1024 * 1024,
  })
  const raw = fs.readFileSync(path.join(root, manifestFile)), manifest = JSON.parse(raw)
  if (manifest.generatorHash !== sha(fs.readFileSync(path.join(root, 'scripts/i18n/project-builtin-prompt-projection.mjs')))) fail()
  return bindCheckedBuiltinPromptSources(indexed, manifest, sha(raw))
}
