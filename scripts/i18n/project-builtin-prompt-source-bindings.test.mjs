import fs from 'node:fs'
import { METHOD_SITES, methodProperty, methodStarts } from './project-builtin-method-sites.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { bindCheckedBuiltinPromptSources } from './project-builtin-prompt-source-bindings.mjs'

const files = ['core', 'tools', 'genre-packs', 'genre-packs-extended', 'preparation'].map(name => `src/lib/ai/prompt-seeds-${name}.ts`).concat('src/lib/ai/prompt-seeds-craft.ts')
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'], hash = 'a'.repeat(64), textHash = 'b'.repeat(64), proofHash = 'c'.repeat(64)
/** @typedef {import('./project-builtin-prompt-source-bindings.mjs').PromptManifest} PromptManifest */
/** @returns {PromptManifest} */
function fixture() {
  return { schema: 'storyforge.i18n.builtin-prompt-origins.v1', locales, assets: ['SF.TEST'], generatorHash: 'd'.repeat(64), verifiedTemplates: 1,
    sources: files.map(source => ({ source, sourceHash: hash, ...(source.endsWith('craft.ts') ? {compilerTrace:{templates:1,origins:1,nativeUses:1,fullCompiledContentRestoredExactly:true,staticFactoryOnly:true}} : {}), bindings: [{ start: 4, end: 9, textHash,
      references: [['prompts', '/SF.TEST']], projections: [{ assetId: 'SF.TEST', property: '/name', valueRole: source.endsWith('craft.ts') ? 'compiled-native-field' : 'native-field',
        localeValueHashes: Object.fromEntries(locales.map(locale => [locale, hash])) }] }] })) }
}
/** @returns {{path: string; sha256: string; occurrences: import('./project-builtin-prompt-source-bindings.mjs').PromptOccurrence[]}[]} */
function input() {
  return [{ path: files[0], sha256: hash, occurrences: [
    { start: 4, end: 9, textHash, lookupKey: 'source_existing', binding: 'requires-owner-review', references: [['old', '/old']] },
    { start: 12, end: 20, textHash, binding: 'requires-owner-review', references: [] },
  ] }]
}

test('binds only hashed origins while retaining unrelated source and existing availability key', () => {
  const indexed = input(), result = bindCheckedBuiltinPromptSources(indexed, fixture(), proofHash)
  assert.equal(result.canonicalBindings, 1)
  assert.equal(indexed[0].occurrences[0].binding, 'bound-native-prompt-projection')
  assert.equal(indexed[0].occurrences[0].lookupKey, 'source_existing')
  assert.equal(indexed[0].occurrences[1].binding, 'requires-owner-review')
  assert.equal(result.scope.wholeProjectAccepted, false)
})

test('rejects stale source, spans, missing languages, wrong references and unsupported value roles', () => {
  /** @type {((manifest: PromptManifest) => void)[]} */
  const corruptions = [
    m => { m.sources[0].sourceHash = 'e'.repeat(64) },
    m => { m.sources[0].bindings.push({ ...m.sources[0].bindings[0] }) },
    m => { delete m.sources[0].bindings[0].projections[0].localeValueHashes.es },
    m => { m.sources[0].bindings[0].references = [['prompts', '/UNREVIEWED']] },
    m => { m.sources[0].bindings[0].projections[0].property = '/invalid~escape' },
    m => { m.sources[0].bindings[0].projections[0].valueRole = 'stable-select-identity' },
    m => { m.sources[1].source = 'src/unrelated.ts' },
    m => { m.sources[0].bindings[0].projections[0].valueRole = 'compiled-native-field' },
    m => {
      const trace = m.sources.at(-1)?.compilerTrace
      assert.ok(trace)
      trace.fullCompiledContentRestoredExactly = false
    },
  ]
  for (const change of corruptions) {
    const manifest = fixture(); change(manifest)
    assert.throws(() => bindCheckedBuiltinPromptSources(input(), manifest, proofHash), /PROOF_INVALID/)
  }
  const changed = input(); changed[0].occurrences[0].textHash = 'f'.repeat(64)
  assert.throws(() => bindCheckedBuiltinPromptSources(changed, fixture(), proofHash), /PROOF_INVALID/)
})

test('existing readers and origins outside reviewed definitions are not reclassified', () => {
  const indexed = input(); indexed[0].occurrences[0].binding = 'bound-table-lookup'
  assert.equal(bindCheckedBuiltinPromptSources(indexed, fixture(), proofHash).canonicalBindings, 0)
  const unrelated = input(); unrelated[0].path = 'src/unrelated.ts'
  assert.equal(bindCheckedBuiltinPromptSources(unrelated, fixture(), proofHash).canonicalBindings, 0)
})

function assemblyFixture(){
 const manifest=fixture(),trace={kind:'reviewed-builtin-assembly.v1',templates:1,tracedOrigins:3,compiledOrigins:1,supersededOrigins:1,captionOrigins:1,fullCompiledContentRestoredExactly:true,closedSourceReadsOnly:true}
 manifest.assemblyTrace=trace;manifest.sources[0].assemblyTrace=trace;manifest.sources[2].assemblyTrace=trace
 manifest.sources[0].bindings[0].projections[0].valueRole='compiled-native-field'
 manifest.sources[0].superseded=[{start:12,end:20,textHash,references:[['prompts','/SF.TEST']],replacement:{assetId:'SF.TEST',property:'/systemPrompt',localeValueHashes:Object.fromEntries(locales.map(l=>[l,hash]))}}]
 manifest.sources[2].captions=[{start:24,end:30,textHash,references:[['domain:prompt-library','/genre_general']],caption:{id:'general',catalog:'domain:prompt-library',key:'/genre_general',localeValueHashes:Object.fromEntries(locales.map(l=>[l,hash]))}}]
 for (const [source, site] of Object.entries(METHOD_SITES)) {
  const bindings = methodStarts(source).map(start => {
   const property = methodProperty(source, start)
   assert.ok(property)
   const binding = structuredClone(manifest.sources[0].bindings[0])
   binding.start = start
   binding.end = start + 1
   binding.projections[0].property = property
   return binding
  })
  trace.tracedOrigins += bindings.length
  trace.compiledOrigins += bindings.length
  manifest.sources.push({source, sourceHash: site.hash, assemblyTrace: trace, bindings})
 }
 return manifest
}
test('assembled bodies, superseded definitions and finite captions keep distinct witnessed roles',()=>{
 const indexed=input();indexed.push({path:files[2],sha256:hash,occurrences:[{start:24,end:30,textHash,binding:'requires-review',references:[]}]})
 const result=bindCheckedBuiltinPromptSources(indexed,assemblyFixture(),proofHash)
 assert.equal(indexed[0].occurrences[0].binding,'bound-native-prompt-projection')
 assert.equal(indexed[0].occurrences[1].binding,'retained-protocol-template')
 assert.equal(indexed[1].occurrences[0].binding,'bound-native-metadata-projection')
 assert.equal(result.supersededDefinitions,1);assert.equal(result.metadataCaptions,1)
})
test('incomplete compilation, changed roles, missing locale hashes and forged counts fail closed',()=>{
 /** @type {((manifest: PromptManifest) => void)[]} */
 const corruptions=[
  m=>{assert.ok(m.assemblyTrace);m.assemblyTrace.fullCompiledContentRestoredExactly=false},
  m=>{assert.ok(m.assemblyTrace);m.assemblyTrace.compiledOrigins=2},
  m=>{assert.ok(m.sources[0].superseded);m.sources[0].superseded[0].replacement.property='/assetId'},
  m=>{assert.ok(m.sources[2].captions);delete m.sources[2].captions[0].caption.localeValueHashes.fr},
  m=>{assert.ok(m.sources[2].captions);m.sources[2].captions[0].caption.catalog='author-data'},
  m=>{delete m.sources[0].assemblyTrace},
 ]
 for(const change of corruptions){
  const manifest=assemblyFixture();change(manifest);assert.throws(()=>bindCheckedBuiltinPromptSources(input(),manifest,proofHash),/PROOF_INVALID/)
 }
})

test('new proof roles preserve prior flat resource availability without claiming a direct lookup',()=>{
 const indexed=input(),key='/source_000000000000000000000000'
 delete indexed[0].occurrences[0].lookupKey;indexed[0].occurrences[0].references=[['domain:project-source',key]]
 bindCheckedBuiltinPromptSources(indexed,assemblyFixture(),proofHash)
 assert.equal(indexed[0].occurrences[0].lookupKey,key)
 assert.equal(indexed[0].occurrences[0].binding,'bound-native-prompt-projection')
})

test('compiled method sites require the exact module, position, prompt field and all six locales', () => {
  /** @type {PromptManifest} */
  const proof = JSON.parse(fs.readFileSync(new URL('../../docs/roadmap/internationalization-builtin-prompt-manifest.json', import.meta.url), 'utf8'))
  const methods = proof.sources.filter(s => Object.hasOwn(METHOD_SITES, s.source))
  assert.equal(methods.length, 5)
  assert.equal(methods.flatMap(s => s.bindings).length, 80)
  assert.doesNotThrow(() => bindCheckedBuiltinPromptSources([], proof, proofHash))
  for (const source of methods) {
    /** @type {((s: typeof source) => void)[]} */
    const corruptions = [
      s => { s.sourceHash = hash },
      s => { s.bindings[0].start++ },
      s => { s.bindings[0].projections[0].property = '/moduleKey' },
      s => { delete s.bindings[0].projections[0].localeValueHashes.it },
      s => { delete s.assemblyTrace },
    ]
    for (const change of corruptions) {
      const edited = structuredClone(source)
      change(edited)
      const sources = proof.sources.map(s => s === source ? edited : s)
      assert.throws(() => bindCheckedBuiltinPromptSources([], {...proof, sources}, proofHash), /PROOF_INVALID/)
    }
    const sources = proof.sources.filter(s => s !== source)
    assert.throws(() => bindCheckedBuiltinPromptSources([], {...proof, sources}, proofHash), /PROOF_INVALID/)
  }
})
