import assert from 'node:assert/strict'
import test from 'node:test'
import {bindCheckedDocumentSources} from './project-document-source-bindings.mjs'

const source='website-docs/guide/example.md',hash='a'.repeat(64),proofHash='b'.repeat(64)
function fixture(){
  return{schema:'storyforge.i18n.documents.v1',locales:['zh-CN','en','fr','de','it','es'],generatorHash:'c'.repeat(64),
    sources:[{source,sourceHash:hash,historicalOriginal:false,bindings:[{start:4,end:9,references:[['domain:project-source','/source_000000000000000000000000']]}]}],
    targets:['en','fr','de','it','es'].map(locale=>({source,locale,target:`website-docs/${locale}/guide/example.md`,targetHash:'d'.repeat(64)})),
  }
}
function input(){return[{path:source,sha256:hash,occurrences:[
  {start:4,end:9,binding:'requires-owner-review',references:[['old','/ambiguous']]},
  {start:12,end:20,binding:'requires-review',references:[['other','/not-projected']]},
]}]}

test('reconciles only the exact checked canonical span and keeps unrelated document text pending',()=>{
  const files=input(),result=bindCheckedDocumentSources(files,fixture(),proofHash)
  assert.equal(result.canonicalBindings,1)
  assert.equal(result.canonicalFiles,1)
  assert.equal(files[0].occurrences[0].binding,'bound-document-projection')
  assert.deepEqual(files[0].occurrences[0].references,fixture().sources[0].bindings[0].references)
  assert.equal(files[0].occurrences[1].binding,'requires-review')
})

test('does not claim a stale source, missing language, duplicate locale or path outside the documentation host',()=>{
  for(const change of[
    m=>{m.sources[0].sourceHash='e'.repeat(64)},
    m=>{m.targets.pop()},
    m=>{m.targets[1]={...m.targets[0]}},
    m=>{m.targets[0].target='../../private'},
    m=>{m.sources[0].source='../outside.md'},
  ]){
    const m=fixture();change(m)
    assert.throws(()=>bindCheckedDocumentSources(input(),m,proofHash),/I18N_DOCUMENT_PROJECTION_PROOF_INVALID/)
  }
})

test('historical originals, application files and already-bound readers are not reclassified',()=>{
  const m=fixture();m.sources[0].historicalOriginal=true
  const files=input();assert.equal(bindCheckedDocumentSources(files,m,proofHash).canonicalBindings,0)
  assert.equal(files[0].occurrences[0].binding,'requires-owner-review')
  const app=input();app[0].path='src/components/Example.tsx'
  assert.equal(bindCheckedDocumentSources(app,fixture(),proofHash).canonicalBindings,0)
  const bound=input();bound[0].occurrences[0].binding='bound-table-lookup'
  assert.equal(bindCheckedDocumentSources(bound,fixture(),proofHash).canonicalBindings,0)
})
