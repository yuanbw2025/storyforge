import assert from 'node:assert/strict'
import test from 'node:test'
import {bindCheckedDocumentSources,bindCheckedReadmeSources} from './project-document-source-bindings.mjs'

const source='website-docs/guide/example.md',hash='a'.repeat(64),proofHash='b'.repeat(64)
/** @typedef {import('./project-document-source-bindings.mjs').DocumentManifest} DocumentManifest */
/** @typedef {import('./project-document-source-bindings.mjs').ReadmeManifest} ReadmeManifest */

test('binds only exact README origins after all five native documents have been checked',()=>{
  const locales=['zh-CN','en','fr','de','it','es']
  /** @type {ReadmeManifest} */
  const manifest={schema:'storyforge.i18n.readme-native-source.v1',locales,source:{path:'README.md',sha256:hash},
    origins:[{start:1,end:5,textHash:hash,references:[['domain:project-source','/source_000000000000000000000000']],translations:Object.fromEntries(locales.map(l=>[l,hash]))}],
    targets:locales.slice(1).map(l=>({path:'README.'+l+'.md',sha256:hash}))}
  const files=[{path:'README.md',sha256:hash,occurrences:[{start:1,end:5,textHash:hash,binding:'requires-owner-review'}]},
    {path:'other.md',sha256:hash,occurrences:[{start:1,end:5,textHash:hash,binding:'requires-owner-review'}]}]
  assert.equal(bindCheckedReadmeSources(files,manifest,proofHash).canonicalBindings,1)
  assert.equal(files[0].occurrences[0].binding,'bound-document-projection')
  assert.equal(files[1].occurrences[0].binding,'requires-owner-review')
  assert.equal(bindCheckedReadmeSources(files,manifest,proofHash).canonicalBindings,1)
  /** @type {((manifest: ReadmeManifest) => void)[]} */
  const corruptions=[
    m=>{m.targets.pop()},
    m=>{m.targets[0].path='../README.en.md'},
    m=>{m.origins[0].textHash='f'.repeat(64)},
    m=>{m.source.sha256='f'.repeat(64)},
    m=>{m.origins.push(m.origins[0])},
  ]
  for(const change of corruptions){
    const altered=structuredClone(manifest);change(altered)
    assert.throws(()=>bindCheckedReadmeSources(structuredClone(files),altered,proofHash))
  }
})
/** @returns {DocumentManifest} */
function fixture(){
  return{schema:'storyforge.i18n.documents.v1',locales:['zh-CN','en','fr','de','it','es'],generatorHash:'c'.repeat(64),
    sources:[{source,sourceHash:hash,historicalOriginal:false,bindings:[{start:4,end:9,references:[['domain:project-source','/source_000000000000000000000000']]}]}],
    targets:['en','fr','de','it','es'].map(locale=>({source,locale,target:`website-docs/${locale}/guide/example.md`,targetHash:'d'.repeat(64)})),
  }
}
/** @returns {(import('./project-document-source-bindings.mjs').IndexedDocument & {occurrences: import('./project-document-source-bindings.mjs').DocumentOccurrence[]})[]} */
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
  /** @type {((manifest: DocumentManifest) => void)[]} */
  const corruptions=[
    m=>{m.sources[0].sourceHash='e'.repeat(64)},
    m=>{m.targets.pop()},
    m=>{m.targets[1]={...m.targets[0]}},
    m=>{m.targets[0].target='../../private'},
    m=>{m.sources[0].source='../outside.md'},
  ]
  for(const change of corruptions){
    const m=fixture();change(m)
    assert.throws(()=>bindCheckedDocumentSources(input(),m,proofHash),/I18N_DOCUMENT_PROJECTION_PROOF_INVALID/)
  }
})

test('only checked historical originals with all five localized notice targets retain their canonical source role',()=>{
  const m=fixture(),archived='website-docs/archive/legacy.md';m.sources[0]={...m.sources[0],source:archived,historicalOriginal:true,bindings:[]}
  for(const target of m.targets){target.source=archived;target.target=`website-docs/${target.locale}/archive/legacy.md`}
  const files=input();files[0].path=archived
  const result=bindCheckedDocumentSources(files,m,proofHash)
  assert.equal(result.canonicalBindings,0);assert.equal(result.retainedHistoricalOccurrences,2)
  assert.equal(files[0].occurrences[0].binding,'retained-historical-original')
  assert.equal(files[0].historicalOriginal?.localizedNotices?.length,5)
  const missing=structuredClone(m);missing.targets.pop()
  assert.throws(()=>bindCheckedDocumentSources(files,missing,proofHash),/PROOF_INVALID/)
  const active=fixture();active.sources[0].historicalOriginal=true
  assert.throws(()=>bindCheckedDocumentSources(input(),active,proofHash),/PROOF_INVALID/)
})

test('application files and already-bound readers are not reclassified',()=>{
  const app=input();app[0].path='src/components/Example.tsx'
  assert.equal(bindCheckedDocumentSources(app,fixture(),proofHash).canonicalBindings,0)
  const bound=input();bound[0].occurrences[0].binding='bound-table-lookup'
  assert.equal(bindCheckedDocumentSources(bound,fixture(),proofHash).canonicalBindings,0)
})
