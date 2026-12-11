import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {bindCheckedCanonicalSources,assertReviewedCanonicalConsumers} from './project-canonical-source-bindings.mjs'

const hash='a'.repeat(64),proofHash='b'.repeat(64),textHash='c'.repeat(64),key='/source_'+ 'd'.repeat(24)
const profiles={
 preview:['storyforge.i18n.preview-catalog.v1','ui-preview/src/catalog.ts','ui-preview/src/catalog.generated.ts'],
 sourceLabels:['storyforge.i18n.registered-source-labels.v1','src/lib/registry/context-sources.ts','src/i18n/registered-source-labels.generated.ts'],
 artifactCaptions:['storyforge.i18n.artifact-captions.v1','src/lib/open-world/creator-artifact-governance.ts','src/i18n/creator-artifact-captions.generated.ts'],
}
function fixture(name){
 const[schema,source,runtime]=profiles[name],origin={start:4,end:12,textHash},entry={origin,key,reference:['domain:example','/label']}
 const manifest={schema,locales:['zh-CN','en','fr','de','it','es'],runtime:{path:runtime,sha256:hash}}
 if(name==='preview'){manifest.source={path:source,sha256:hash};manifest.sources=[{...origin,key,reference:entry.reference}]}
 else if(name==='sourceLabels'){manifest.sources=[{path:source,sha256:hash}];manifest.entries=[{...entry,key:undefined,resourceKey:key,existingReader:true}]}
 else{manifest.source={path:source,sha256:hash};manifest.entries=[entry]}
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
 for(const alter of[
  f=>{f.files[0].sha256='e'.repeat(64)},
  f=>{f.files[0].occurrences[0].textHash='f'.repeat(64)},
  f=>{f.manifest.entries.push({...f.manifest.entries[0]})},
  f=>{f.manifest.locales.pop()},
  f=>{f.manifest.runtime.path='src/unrelated.ts'},
  f=>{f.manifest.entries[0].reference=[]},
  f=>{f.manifest.entries[0].key='/unregistered'},
 ]){const f=fixture('artifactCaptions');alter(f);assert.throws(()=>bindCheckedCanonicalSources(f.files,'artifactCaptions',f.manifest,proofHash),/SOURCE_BINDING_INVALID/)}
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
