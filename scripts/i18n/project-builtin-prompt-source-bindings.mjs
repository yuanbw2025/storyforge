import {METHOD_SITES,methodProperty,methodStarts} from './project-builtin-method-sites.mjs'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const manifestFile = 'docs/roadmap/internationalization-builtin-prompt-manifest.json'
const staticFiles = ['core', 'tools', 'genre-packs', 'genre-packs-extended', 'preparation'].map(name => `src/lib/ai/prompt-seeds-${name}.ts`).concat('src/lib/ai/prompt-seeds-craft.ts')
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
/** @typedef {{assetId: string; property: string; localeValueHashes: Record<string, string>}} PromptField */
/** @typedef {PromptField & {valueRole: string; displayProperty?: string; displayValueHashes?: Record<string, string>}} FieldProjection */
/** @typedef {{id: string; catalog: string; key: string; localeValueHashes: Record<string, string>}} CaptionProjection */
/** @typedef {{start: number; end: number; textHash: string; references: [string, string][];
 * projections?: FieldProjection[]; replacement?: PromptField; caption?: CaptionProjection}} BindingOrigin */
/** @typedef {{kind: string; templates: number; tracedOrigins: number; compiledOrigins: number;
 * supersededOrigins: number; captionOrigins: number; fullCompiledContentRestoredExactly: boolean;
 * closedSourceReadsOnly: boolean}} AssemblyTrace */
/** @typedef {{templates: number; origins: number; nativeUses: number; fullCompiledContentRestoredExactly: boolean;
 * staticFactoryOnly: boolean}} CompilerTrace */
/** @typedef {{source: string; sourceHash: string; assemblyTrace?: AssemblyTrace; compilerTrace?: CompilerTrace;
 * bindings: (BindingOrigin & {projections: FieldProjection[]})[];
 * superseded?: (BindingOrigin & {replacement: PromptField})[];
 * captions?: (BindingOrigin & {caption: CaptionProjection})[]}} PromptSource */
/** @typedef {{schema: string; locales: string[]; generatorHash: string; assets: string[]; sources: PromptSource[];
 * verifiedTemplates: number; assemblyTrace?: AssemblyTrace}} PromptManifest */
/** @typedef {{manifest: string; manifestHash: string; replacement?: PromptField; reason?: string; caption?: CaptionProjection;
 * projections?: FieldProjection[]}} BuiltinOriginProof */
/** @typedef {{start?: number; end?: number; textHash?: string; binding?: string; lookupKey?: string; references?: [string, string][];
 * canonicalProjection?: BuiltinOriginProof}} PromptOccurrence */
/** @typedef {{path: string; sha256?: string; occurrences?: PromptOccurrence[]}} IndexedPromptFile */
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
/** @param {unknown} value */
const isHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
/** @param {unknown} value */
const validPointer = value => typeof value === 'string' && /^\/(?:[^~]|~[01])+$/.test(value)
/** @returns {never} */
const fail = () => { throw Error('I18N_BUILTIN_PROMPT_PROJECTION_PROOF_INVALID') }
/** @param {Record<string, string> | undefined} value */
function hashes(value) {
  return Boolean(value && JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...locales].sort()) && Object.values(value).every(isHash))
}

/** Reclassify exact reviewed definitions, never an entire file or equal text.
 * @param {IndexedPromptFile[]} indexed @param {PromptManifest} manifest @param {string} manifestHash */
export function bindCheckedBuiltinPromptSources(indexed, manifest, manifestHash) {
  const sourceFiles = manifest.assemblyTrace ? staticFiles.concat(Object.keys(METHOD_SITES)) : staticFiles
  if (manifest.schema !== 'storyforge.i18n.builtin-prompt-origins.v1' || JSON.stringify(manifest.locales) !== JSON.stringify(locales)
    || !Array.isArray(manifest.sources) || manifest.sources.length !== sourceFiles.length || !isHash(manifestHash) || !isHash(manifest.generatorHash)
    || !Array.isArray(manifest.assets) || !manifest.assets.length || new Set(manifest.assets).size !== manifest.assets.length) fail()
  /** @type {Map<string, {source: PromptSource; positions: Map<string, BindingOrigin>}>} */
  const sources = new Map()
  let bindings = 0, files = 0, superseded = 0, captions = 0
  const assembly = manifest.assemblyTrace
  if (assembly && (assembly.kind !== 'reviewed-builtin-assembly.v1' || assembly.templates !== manifest.verifiedTemplates
    || !assembly.fullCompiledContentRestoredExactly || !assembly.closedSourceReadsOnly
    || ![assembly.tracedOrigins, assembly.compiledOrigins, assembly.supersededOrigins, assembly.captionOrigins]
      .every(count => Number.isInteger(count) && count >= 0))) fail()
  for (const source of manifest.sources) {
    if (!sourceFiles.includes(source.source) || sources.has(source.source) || !isHash(source.sourceHash) || !Array.isArray(source.bindings)) fail()
    const craft = source.source === 'src/lib/ai/prompt-seeds-craft.ts'
    const assembled = !!source.assemblyTrace && JSON.stringify(source.assemblyTrace) === JSON.stringify(assembly)
    if (source.assemblyTrace && !assembled) fail()
    const method = METHOD_SITES[source.source]
    if (method && (!assembled || method.hash !== source.sourceHash || source.superseded || source.captions
      || JSON.stringify(source.bindings.map(b => b.start)) !== JSON.stringify(methodStarts(source.source)))) fail()
    if (craft && (!source.compilerTrace?.fullCompiledContentRestoredExactly || !source.compilerTrace.staticFactoryOnly
      || !Number.isInteger(source.compilerTrace.templates) || source.compilerTrace.templates < 1
      || !Number.isInteger(source.compilerTrace.origins) || source.compilerTrace.origins < source.bindings.length
      || !Number.isInteger(source.compilerTrace.nativeUses) || source.compilerTrace.nativeUses < source.bindings.length)) fail()
    /** @type {Map<string, BindingOrigin>} */
    const positions = new Map()
    for (const binding of source.bindings) {
      if (!Number.isInteger(binding.start) || !Number.isInteger(binding.end) || binding.start < 0 || binding.end <= binding.start
        || !isHash(binding.textHash) || !Array.isArray(binding.projections) || !binding.projections.length) fail()
      for (const projection of binding.projections) {
        if (!manifest.assets.includes(projection.assetId) || !validPointer(projection.property) || !hashes(projection.localeValueHashes)
          || !['stable-select-identity', 'native-field', 'compiled-native-field'].includes(projection.valueRole)) fail()
        if (method && (projection.valueRole !== 'compiled-native-field' || projection.property !== methodProperty(source.source, binding.start))) fail()
        if (craft && projection.valueRole !== 'compiled-native-field' || projection.valueRole === 'compiled-native-field' && !craft && !assembled) fail()
        if (projection.valueRole === 'stable-select-identity' && (!validPointer(projection.displayProperty) || !hashes(projection.displayValueHashes))) fail()
      }
      const references = [...new Set(binding.projections.map(p => p.assetId))].sort().map(id => ['prompts', '/' + id])
      if (JSON.stringify(binding.references) !== JSON.stringify(references)) fail()
      const id = binding.start + ':' + binding.end; if (positions.has(id)) fail(); positions.set(id, binding)
    }
    for (const binding of source.superseded ?? []) {
      const replacement=binding.replacement
      if (!assembled || !Number.isInteger(binding.start) || !Number.isInteger(binding.end) || binding.start<0 || binding.end<=binding.start || !isHash(binding.textHash)
        || !replacement || !manifest.assets.includes(replacement.assetId) || !['/description','/systemPrompt','/userPromptTemplate'].includes(replacement.property)
        || !hashes(replacement.localeValueHashes) || JSON.stringify(binding.references)!==JSON.stringify([['prompts','/'+replacement.assetId]])) fail()
      const id=binding.start+':'+binding.end;if(positions.has(id))fail();positions.set(id,binding)
    }
    for (const binding of source.captions ?? []) {
      const caption=binding.caption
      if (!assembled || source.source!=='src/lib/ai/prompt-seeds-genre-packs.ts' || !Number.isInteger(binding.start) || !Number.isInteger(binding.end) || binding.start<0 || binding.end<=binding.start || !isHash(binding.textHash)
        || !caption || typeof caption.id!=='string' || caption.catalog!=='domain:prompt-library' || !validPointer(caption.key) || !hashes(caption.localeValueHashes)
        || JSON.stringify(binding.references)!==JSON.stringify([[caption.catalog,caption.key]]))fail()
      const id=binding.start+':'+binding.end;if(positions.has(id))fail();positions.set(id,binding)
    }
    sources.set(source.source, { source, positions })
  }
  if (assembly) {
    const traced=manifest.sources.filter(source=>source.assemblyTrace)
    const compiled=traced.filter(source=>source.source!=='src/lib/ai/prompt-seeds-craft.ts').reduce((n,source)=>n+source.bindings.filter(b=>b.projections.some(p=>p.valueRole==='compiled-native-field')).length,0)
    const old=traced.reduce((n,source)=>n+(source.superseded?.length??0),0),labels=traced.reduce((n,source)=>n+(source.captions?.length??0),0)
    if(compiled!==assembly.compiledOrigins||old!==assembly.supersededOrigins||labels!==assembly.captionOrigins||compiled+old+labels>assembly.tracedOrigins)fail()
  }
  for (const file of indexed) {
    const selected = sources.get(file.path); if (!selected) continue
    if (selected.source.sourceHash !== file.sha256) fail()
    let count = 0
    for (const occurrence of file.occurrences ?? []) {
      const binding = selected.positions.get(occurrence.start + ':' + occurrence.end)
      if (!binding || !/^requires-/.test(occurrence.binding ?? '')) continue
      if (occurrence.textHash !== binding.textHash) fail()
      // Resolving an origin changes its authority, not its prior flat-copy
      // availability. Keeping this key is not a direct-lookup claim.
      if (!occurrence.lookupKey && (binding.replacement || binding.caption || selected.source.assemblyTrace && binding.projections?.some(p=>p.valueRole==='compiled-native-field'))) {
        const available=occurrence.references?.find(([catalog])=>catalog==='domain:project-source')?.[1]
        if(available)occurrence.lookupKey=available
      }
      occurrence.binding = binding.replacement ? 'retained-protocol-template' : binding.caption ? 'bound-native-metadata-projection' : 'bound-native-prompt-projection'
      if (binding.replacement) superseded++
      if (binding.caption) captions++
      occurrence.references = binding.references
      occurrence.canonicalProjection = { manifest: manifestFile, manifestHash, ...(binding.replacement ? { replacement: binding.replacement, reason: 'Superseded by the reviewed canonical factory before all persisted/native templates' } : binding.caption ? { caption: binding.caption } : {projections: binding.projections}) }
      count++; bindings++
    }
    if (count) files++
  }
  return { manifest: manifestFile, manifestHash, generatorHash: manifest.generatorHash, locales,
    canonicalFiles: files, canonicalBindings: bindings, supersededDefinitions: superseded, metadataCaptions: captions, assets: manifest.assets.length, verifiedTemplates: manifest.verifiedTemplates,
    validation: { script: 'scripts/i18n/project-builtin-prompt-projection.mjs', args: ['--check'] },
    scope: { exactBuiltinPromptDefinitions: true, unrelatedSourcesAccepted: false, wholeProjectAccepted: false } }
}

/** @param {string} root @param {IndexedPromptFile[]} indexed */
export function reconcileBuiltinPromptSourceBindings(root, indexed) {
  execFileSync(process.execPath, [path.join(root, 'scripts/i18n/project-builtin-prompt-projection.mjs'), '--check'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 2 * 1024 * 1024,
  })
  const raw = fs.readFileSync(path.join(root, manifestFile))
  /** @type {PromptManifest} */
  const manifest = JSON.parse(raw.toString('utf8'))
  if (manifest.generatorHash !== sha(fs.readFileSync(path.join(root, 'scripts/i18n/project-builtin-prompt-projection.mjs')))) fail()
  return bindCheckedBuiltinPromptSources(indexed, manifest, sha(raw))
}
