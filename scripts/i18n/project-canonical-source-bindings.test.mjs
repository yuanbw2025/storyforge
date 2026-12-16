import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {bindCheckedCanonicalSources,assertReviewedCanonicalConsumers,canonicalIndexSummary,serializeCanonicalSourceArea} from './project-canonical-source-bindings.mjs'

const hash='a'.repeat(64),proofHash='b'.repeat(64),textHash='c'.repeat(64),key='/source_'+ 'd'.repeat(24)
/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalManifest} CanonicalManifest */
/** @typedef {import('./project-canonical-source-bindings.mjs').ManifestOrigin} ManifestOrigin */
/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalOccurrence} CanonicalOccurrence */
/** @type {Record<string, [string, string, string]>} */
const profiles={
 factPredicates:['storyforge.i18n.fact-predicate-native-copy.v1','src/lib/registry/fact-predicate-registry.ts','src/i18n/fact-predicate-copy.ts'],
 registryCaptions:['storyforge.i18n.registry-field-captions.v1','src/lib/registry/field-registry.ts','src/i18n/registered-field-captions.ts'],
 providerModels:['storyforge.i18n.provider-model-copy.v1','src/lib/types/ai.ts','src/i18n/provider-model-copy.ts'],
codexMetadata:["storyforge.i18n.shared-captions.v1", "src/lib/types/codex.ts", "src/i18n/codex-fields.ts"],
workLabels:["storyforge.i18n.shared-captions.v1", "src/lib/types/project.ts", "src/i18n/work-info.ts"],

genrePresets:["storyforge.i18n.preset-copy.v1", "src/lib/ai/genre-metadata.ts", "src/i18n/preset-copy.generated.ts"],
stylePresets:["storyforge.i18n.preset-copy.v1", "src/lib/ai/writing-styles.ts", "src/i18n/preset-copy.generated.ts"],
nodeCatalog:["storyforge.i18n.node-catalog-copy.v1", "src/lib/node-authoring/catalog.ts", "src/i18n/node-catalog.ts"],

 skillCopy:['storyforge.i18n.skill-copy.v1','src/lib/agent/skill-registry.ts','src/i18n/registered-skill-copy.generated.ts'],
 worldRules:['storyforge.i18n.world-rule-native-source.v1','src/lib/types/world-rules.ts','src/i18n/world-rules-ui.ts'],
 preview:['storyforge.i18n.preview-catalog.v1','ui-preview/src/catalog.ts','ui-preview/src/catalog.generated.ts'],
 sourceLabels:['storyforge.i18n.registered-source-labels.v1','src/lib/registry/context-sources.ts','src/i18n/registered-source-labels.generated.ts'],
 artifactCaptions:['storyforge.i18n.artifact-captions.v1','src/lib/open-world/creator-artifact-governance.ts','src/i18n/creator-artifact-captions.generated.ts'],
}
/** @param {string} name */
function fixture(name){
 const[schema,source,runtime]=profiles[name],origin={start:4,end:12,textHash},entry={origin,key,reference:['domain:example','/label']}
 /** @type {CanonicalManifest & {runtime: {path: string; sha256: string}}} */
 const manifest={schema,locales:['zh-CN','en','fr','de','it','es'],runtime:{path:runtime,sha256:hash}}
 if(name==='preview'){manifest.source={path:source,sha256:hash};manifest.sources=[{...origin,key,reference:entry.reference}]}
 else if(name==='sourceLabels'){manifest.sources=[{path:source,sha256:hash}];manifest.entries=[{...entry,key:undefined,resourceKey:key,existingReader:true}]}
 else{manifest.source={path:source,sha256:hash};manifest.entries=[entry]}
 /** @type {{path: string; sha256: string; occurrences: CanonicalOccurrence[]}[]} */
 const files=[{path:source,sha256:hash,occurrences:[{...origin,binding:'requires-owner-review'},{start:20,end:26,textHash,binding:'requires-other-review'}]}]
 return{manifest,files}
}
for(const name of Object.keys(profiles))test(name+' binds only the exact checked original, including existing native reader aliases',()=>{
 const{manifest,files}=fixture(name),result=bindCheckedCanonicalSources(files,name,manifest,proofHash)
 assert.equal(result.canonicalBindings,1)
 assert.equal(result.scope.wholeProjectAccepted,false)
 assert.equal(files[0].occurrences[0].binding,'bound-native-metadata-projection')
 assert.deepEqual(files[0].occurrences[0].references,[['domain:example','/label']])
 assert.equal(files[0].occurrences[1].binding,'requires-other-review')
})
test('rejects stale sources, changed literal content, duplicate spans, missing locales and wrong runtime identities',()=>{
 /** @type {((input: ReturnType<typeof fixture>, entries: ManifestOrigin[]) => void)[]} */
 const mutations=[
  f=>{f.files[0].sha256='e'.repeat(64)},
  f=>{f.files[0].occurrences[0].textHash='f'.repeat(64)},
  (_f,entries)=>{entries.push({...entries[0]})},
  f=>{f.manifest.locales.pop()},
  f=>{f.manifest.runtime.path='src/unrelated.ts'},
  (_f,entries)=>{entries[0].reference=[]},
  (_f,entries)=>{entries[0].key='/unregistered'},
 ]
 for(const alter of mutations){
  const f=fixture('artifactCaptions'),entries=f.manifest.entries
  assert.ok(entries)
  alter(f,entries)
  assert.throws(()=>bindCheckedCanonicalSources(f.files,'artifactCaptions',f.manifest,proofHash),/SOURCE_BINDING_INVALID/)
 }
})

test('player error profiles bind only their own exact fields from a shared native manifest',()=>{
 const paths=['src/lib/open-world/player-resilience.ts','src/lib/open-world/runtime-ai-resilience.ts']
 const manifest={schema:'storyforge.i18n.player-error-native-source.v1',locales:['zh-CN','en','fr','de','it','es'],
  runtime:{path:'src/i18n/open-world-player-errors.generated.ts',sha256:hash},
  sources:paths.map(path=>({path,sha256:hash})),
  entries:paths.map(path=>({path,resourceKey:key,reference:['domain:example','/message'],origin:{start:4,end:12,textHash}}))}
 const files=paths.map(path=>({path,sha256:hash,occurrences:[{start:4,end:12,textHash,binding:'requires-review'}]}))
 assert.equal(bindCheckedCanonicalSources(files,'playerIssues',manifest,proofHash).canonicalBindings,1)
 assert.equal(files[1].occurrences[0].binding,'requires-review')
 assert.equal(bindCheckedCanonicalSources(files,'runtimeAIFailures',manifest,proofHash).canonicalBindings,1)
 const escaped=structuredClone(manifest)
 escaped.entries[1].path='unreviewed-source.ts'
 assert.throws(()=>bindCheckedCanonicalSources(files,'playerIssues',escaped,proofHash),/I18N_CANONICAL_SOURCE_BINDING_INVALID/)
})
test('does not reclassify unrelated files or already-bound readers',()=>{
 const f=fixture('preview');f.files[0].path='src/Other.ts'
 assert.equal(bindCheckedCanonicalSources(f.files,'preview',f.manifest,proofHash).canonicalBindings,0)
 const b=fixture('sourceLabels');b.files[0].occurrences[0].binding='bound-table-lookup'
 assert.equal(bindCheckedCanonicalSources(b.files,'sourceLabels',b.manifest,proofHash).canonicalBindings,0)
})
test('requires renewed i18n review if an active native consumer changes',()=>{
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
 for(const name of Object.keys(profiles))assert.doesNotThrow(()=>assertReviewedCanonicalConsumers(root,name))
 assert.throws(()=>assertReviewedCanonicalConsumers(root,'preview',file=>Buffer.concat([fs.readFileSync(file),Buffer.from('\n// changed') ])),/CONSUMER_REVIEW_REQUIRED/)
})

test('revalidates the same exact native source proof without changing unrelated binding roles',()=>{
 const f=fixture('worldRules')
 bindCheckedCanonicalSources(f.files,'worldRules',f.manifest,proofHash)
 const before=structuredClone(f.files)
 const again=bindCheckedCanonicalSources(f.files,'worldRules',f.manifest,proofHash)
 assert.equal(again.canonicalBindings,1)
 assert.deepEqual(f.files,before)
 const projection=f.files[0].occurrences[0].canonicalProjection
 assert.ok(projection)
 projection.runtime='src/unreviewed.ts'
 assert.throws(()=>bindCheckedCanonicalSources(f.files,'worldRules',f.manifest,proofHash),/SOURCE_BINDING_INVALID/)
})

test('canonical reconciliation updates actual role counts without dropping source spans or accepting whole-project completion',()=>{
 const previous={occurrences:3,bindingReviewOccurrences:2,boundCanonicalPresentationOccurrences:0,sourceRowsNotInMaster:7}
 const files=[{occurrences:[{binding:'bound-native-metadata-projection'},{binding:'requires-owner-review'},{binding:'bound-table-lookup'}]}]
 assert.deepEqual(canonicalIndexSummary(previous,files),{...previous,bindingReviewOccurrences:1,boundCanonicalPresentationOccurrences:1})
 assert.equal(previous.bindingReviewOccurrences,2)
 assert.throws(()=>canonicalIndexSummary(previous,[{occurrences:files[0].occurrences.slice(1)}]),/INDEX_SCOPE_CHANGED/)
})

test('canonical index reconciliation keeps the existing compact area format and refuses unknown header data loss',()=>{
 const original='{"schema":"storyforge-i18n-source-area.v1","area":"example","files":[\n{"path":"src/one.ts","occurrences":[]},\n{"path":"src/two.ts","sha256":"retained"}\n]}\n'
 assert.equal(serializeCanonicalSourceArea(JSON.parse(original)),original)
 assert.throws(()=>serializeCanonicalSourceArea({...JSON.parse(original),newHeader:'must not be silently dropped'}),/SOURCE_BINDING_INVALID/)
})

function chatFixture(){
 const paths=['src/lib/character-interaction/action-instructions.ts','src/lib/character-interaction/narrative-action-prompt.ts']
 const sources=paths.map(path=>({path,sha256:hash}))
 /** @type {CanonicalManifest & {sources: {path: string; sha256: string}[];
  * dependencies: {path: string; sha256: string}[]; entries: ManifestOrigin[]}} */
 const manifest={schema:'storyforge.i18n.chat-action-instructions.v1',locales:['zh-CN','en','fr','de','it','es'],
  runtime:{path:'src/i18n/chat-action-instructions.generated.ts',sha256:hash},sources,dependencies:structuredClone(sources),
  entries:paths.map((path,index)=>({path,key,reference:['domain:example','/policy'+index],policyHash:'e'.repeat(64),origin:{start:4,end:12,textHash}}))}
 /** @type {{path: string; sha256: string; occurrences: CanonicalOccurrence[]}[]} */
 const files=paths.map(path=>({path,sha256:hash,occurrences:[{start:4,end:12,textHash,binding:'requires-review'}]}))
 files.push({path:'src/unrelated.ts',sha256:hash,occurrences:[{start:4,end:12,textHash,binding:'requires-review'}]})
 return {manifest,files}
}

test('chat policies bind exact literals in multiple checked files without confusing equal source offsets',()=>{
 const f=chatFixture(),result=bindCheckedCanonicalSources(f.files,'chatInstructions',f.manifest,proofHash)
 assert.equal(result.canonicalFiles,2);assert.equal(result.canonicalBindings,2);assert.equal(result.verifiedOrigins,2)
 assert.deepEqual(f.files[0].occurrences[0].references,[['domain:example','/policy0']])
 assert.deepEqual(f.files[1].occurrences[0].references,[['domain:example','/policy1']])
 assert.equal(f.files[2].occurrences[0].binding,'requires-review')
 const before=structuredClone(f.files)
 assert.equal(bindCheckedCanonicalSources(f.files,'chatInstructions',f.manifest,proofHash).canonicalBindings,2)
 assert.deepEqual(f.files,before)
})

test('chat policy binding refuses uncompiled sources, escaped paths, duplicate spans and incomplete identities',()=>{
 /** @type {((input: ReturnType<typeof chatFixture>) => void)[]} */
 const mutations=[
  f=>{f.manifest.sources[0].path='src/unrelated.ts'},
  f=>{f.manifest.dependencies[0].sha256='f'.repeat(64)},
  f=>{f.manifest.sources.push({...f.manifest.sources[0]})},
  f=>{f.manifest.entries[0].path='src/lib/character-interaction/unreviewed.ts'},
  f=>{f.manifest.entries.push({...f.manifest.entries[0]})},
  f=>{delete f.manifest.entries[0].policyHash},
  f=>{f.files[1].sha256='f'.repeat(64)},
  f=>{f.files[1].occurrences[0].textHash='f'.repeat(64)},
 ]
 for(const alter of mutations){const f=chatFixture();alter(f);assert.throws(()=>bindCheckedCanonicalSources(f.files,'chatInstructions',f.manifest,proofHash),/SOURCE_BINDING_INVALID/)}
})
