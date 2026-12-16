import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
import {bindCheckedReferenceSources,assertReviewedReferenceConsumers} from './project-reference-source-bindings.mjs'

const hash='a'.repeat(64),proofHash='b'.repeat(64),text='Reference caption'
const textHash=createHash('sha256').update(text).digest('hex'),key='/source_'+textHash.slice(0,24)
const file='examples/plugins/example/manifest.json'
function fixture(){
  /** @type {import('./project-reference-source-bindings.mjs').ReferenceManifest} */
  const manifest={schema:'storyforge.i18n.reference-plugin-origins.v1',generator:'scripts/i18n/project-reference-plugins.mjs',
    generatorSha256:hash,resourceHash:hash,allLocalesValidated:true,authorContentInspected:false,
    sources:[{path:file,sha256:hash}],origins:[{path:file,pointer:'/name',textHash,key}],ruleOrigins:[],keys:[key],bundleResourceKeys:[]}
  /** @type {{path:string;sha256:string;occurrences:import('./project-reference-source-bindings.mjs').ReferenceOccurrence[]}[]} */
  const indexed=[{path:file,sha256:hash,occurrences:[
    {pointer:'/name',textHash,binding:'requires-owner-review'},
    {pointer:'/custom',textHash,binding:'requires-owner-review'},
  ]}]
  /** @type {import('./registered-project-copy.mjs').ProjectResourceRow} */
  const resource={key,source:text,sourceHash:textHash,sourceLocale:'en',row:['domain:project-source',key,text,text,text,text,text,text]}
  const resources=new Map([[key,resource]])
  manifest.resourceHash=messageCatalogSourceHash([resource.row])
  return {manifest,indexed,resources,resource}
}
test('binds only an exact witnessed JSON leaf and keeps unrelated equal text unresolved',()=>{
  const f=fixture(),before=structuredClone(f.indexed),result=bindCheckedReferenceSources(f.indexed,f.manifest,proofHash,f.resources)
  assert.equal(result.canonicalBindings,1)
  assert.equal(result.scope.wholeProjectAccepted,false)
  assert.deepEqual(f.indexed[0].occurrences[1],before[0].occurrences[1])
  assert.deepEqual(f.indexed[0].occurrences[0].references,[['domain:project-source',key]])
  const first=structuredClone(f.indexed)
  assert.equal(bindCheckedReferenceSources(f.indexed,f.manifest,proofHash,f.resources).canonicalBindings,1)
  assert.deepEqual(f.indexed,first)
})
test('requires matching archive-member bytes as well as the exact property pointer',()=>{
  const f=fixture(),archive='public/workshop/packages/example.sfplugin',member='manifest.json'
  f.manifest.sources=[{path:archive,sha256:proofHash,member,memberSha256:hash}]
  f.manifest.origins[0].path=archive+'!/'+member
  f.indexed[0].path=archive+'!/'+member
  assert.equal(bindCheckedReferenceSources(f.indexed,f.manifest,proofHash,f.resources).canonicalBindings,1)
  f.indexed[0].sha256=proofHash
  assert.throws(()=>bindCheckedReferenceSources(f.indexed,f.manifest,proofHash,f.resources),/SOURCE_BINDING_INVALID/)
})
test('rejects stale or ambiguous evidence, missing languages, changed source text and escaped source paths',()=>{
  /** @type {((candidate: ReturnType<typeof fixture>) => void)[]} */
  const corruptions=[
    f=>{f.indexed[0].sha256=proofHash},
    f=>{f.indexed[0].occurrences[0].textHash=proofHash},
    f=>{f.manifest.origins.push({...f.manifest.origins[0]})},
    f=>{f.manifest.sources.push({...f.manifest.sources[0]})},
    f=>{f.manifest.allLocalesValidated=false},
    f=>{f.manifest.authorContentInspected=true},
    f=>{f.resource.row[4]=null},
    f=>{f.resource.row[4]='A changed translated caption'},
    f=>{f.resource.source='Different caption'},
    f=>{f.manifest.sources[0].path='../outside.json'},
    f=>{f.manifest.origins[0].pointer='/bad~escape'},
  ]
  for(const change of corruptions){const f=fixture();change(f);assert.throws(()=>bindCheckedReferenceSources(f.indexed,f.manifest,proofHash,f.resources),/SOURCE_BINDING_INVALID/)}
})
test('does not supersede another binding or an unrelated source with equal text',()=>{
  const f=fixture();f.indexed[0].occurrences[0].binding='bound-table-lookup'
  assert.equal(bindCheckedReferenceSources(f.indexed,f.manifest,proofHash,f.resources).canonicalBindings,0)
  const g=fixture();g.indexed[0].path='examples/plugins/author/manifest.json'
  assert.equal(bindCheckedReferenceSources(g.indexed,g.manifest,proofHash,g.resources).canonicalBindings,0)
})
test('reuses the twelve unchanged checked consumers and rejects a changed consumer or prior proof',()=>{
  const root=fileURLToPath(new URL('../..',import.meta.url))
  assert.equal(assertReviewedReferenceConsumers(root).length,12)
  assert.throws(()=>assertReviewedReferenceConsumers(root,file=>{
    const bytes=fs.readFileSync(file)
    return file.endsWith('/reference-copy.ts')?Buffer.concat([bytes,Buffer.from('\n')]):bytes
  }),/CONSUMER_REVIEW_REQUIRED/)
  assert.throws(()=>assertReviewedReferenceConsumers(root,file=>{
    const bytes=fs.readFileSync(file)
    return file.endsWith('/reference-plugin-rules-20261211.json')?Buffer.concat([bytes,Buffer.from('\n')]):bytes
  }),/CONSUMER_PROOF_CHANGED/)
})
