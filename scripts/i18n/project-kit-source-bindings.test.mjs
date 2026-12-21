import assert from 'node:assert/strict'
import test from 'node:test'
import {bindCheckedKitSources} from './project-kit-source-bindings.mjs'

const hash='a'.repeat(64),proofHash='b'.repeat(64)
const prefix='public/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/'
/** @type {[string, string]} */
const reference=['domain:project-source','/source_'+'c'.repeat(24)]
function fixture(){
  /** @type {import('./project-kit-source-bindings.mjs').KitSourcePlan[]} */
  const plans=[{path:prefix+'SKILL.md',sha256:hash,bindings:[{start:4,end:20,references:[reference]}],retained:[],
    localeHashes:Object.fromEntries(['zh-CN','en','fr','de','it','es'].map(locale=>[locale,proofHash]))}]
  /** @type {{path: string; sha256: string; occurrences: import('./project-kit-source-bindings.mjs').KitOccurrence[]}[]} */
  const files=[{path:plans[0].path,sha256:hash,occurrences:[
    {start:4,end:20,references:[reference],binding:'requires-review'},
    {start:30,end:42,references:[reference],binding:'requires-review'},
  ]}]
  return{plans,files}
}
test('links an exact packaged source span to all six editions without exempting equal text elsewhere',()=>{
  const f=fixture(),other=globalThis.structuredClone(f.files[0].occurrences[1])
  const result=bindCheckedKitSources(f.files,f.plans,proofHash)
  assert.equal(result.verifiedOrigins,1);assert.equal(result.canonicalBindings,1)
  assert.equal(result.scope.wholeProjectAccepted,false)
  assert.deepEqual(f.files[0].occurrences[1],other)
  const checked=globalThis.structuredClone(f.files)
  assert.equal(bindCheckedKitSources(f.files,f.plans,proofHash).canonicalBindings,1)
  assert.deepEqual(f.files,checked)
  const projection=f.files[0].occurrences[0].canonicalProjection
  assert.ok(projection)
  projection.role='unreviewed'
  assert.throws(()=>bindCheckedKitSources(f.files,f.plans,proofHash),/KIT_SOURCE_BINDING_INVALID/)
})
test('uses exact JSON pointers and preserves the original reference identity',()=>{
  const f=fixture();f.plans[0].bindings=[{pointer:'/name',references:[reference]}]
  f.files[0].occurrences[0]={pointer:'/name',references:[reference],binding:'requires-owner-review'}
  assert.equal(bindCheckedKitSources(f.files,f.plans,proofHash).canonicalBindings,1)
  assert.deepEqual(f.files[0].occurrences[0].references,[reference])
})
test('retains only an explicitly witnessed protocol URL template, never a whole file',()=>{
  const f=fixture(),source='`https://example.test/${query}`';f.plans[0].bindings=[]
  f.files[0].occurrences[0].end=4+source.length
  f.files[0].occurrences[1].start=60;f.files[0].occurrences[1].end=74
  f.plans[0].retained=[{start:4,end:4+source.length,reason:'protocol-url-template',source}]
  const result=bindCheckedKitSources(f.files,f.plans,proofHash)
  assert.equal(result.canonicalBindings,0);assert.equal(result.retainedBindings,1)
  assert.equal(f.files[0].occurrences[0].binding,'retained-protocol-template')
  assert.equal(f.files[0].occurrences[1].binding,'requires-review')
  const g=fixture();g.plans[0].bindings=[];g.plans[0].retained=[{start:4,end:20,reason:'protocol-url-template',source:'`Ordinary instructions`'}]
  assert.throws(()=>bindCheckedKitSources(g.files,g.plans,proofHash),/KIT_SOURCE_BINDING_INVALID/)
})
test('rejects stale sources, changed references, duplicate locators, missing locale bytes and escaping paths',()=>{
  /** @type {((input: ReturnType<typeof fixture>) => void)[]} */
  const changes=[
    f=>{f.files[0].sha256=proofHash},
    f=>{f.files[0].occurrences[0].references=[['domain:other','/caption']]},
    f=>{f.plans.push(globalThis.structuredClone(f.plans[0]))},
    f=>{f.plans[0].bindings.push(globalThis.structuredClone(f.plans[0].bindings[0]))},
    f=>{delete f.plans[0].localeHashes.fr},
    f=>{f.plans[0].localeHashes.fr='invalid'},
    f=>{f.plans[0].path=prefix+'../outside.md'},
    f=>{f.plans[0].bindings[0].end=3},
  ]
  for(const change of changes){const f=fixture();change(f);assert.throws(()=>bindCheckedKitSources(f.files,f.plans,proofHash),/KIT_SOURCE_BINDING_INVALID/)}
})
test('keeps unrelated archives and existing readers outside its claimed origins',()=>{
  const f=fixture();f.files[0].path='public/other.zip!/SKILL.md'
  assert.equal(bindCheckedKitSources(f.files,f.plans,proofHash).canonicalBindings,0)
  const g=fixture();g.files[0].occurrences[0].binding='bound-table-lookup'
  assert.equal(bindCheckedKitSources(g.files,g.plans,proofHash).canonicalBindings,0)
})

test('recognizes the checked website download mirror with the same exact source requirement',()=>{
  const f=fixture(),mirror='website-docs/public/downloads/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/SKILL.md'
  f.plans[0].path=mirror;f.files[0].path=mirror
  assert.equal(bindCheckedKitSources(f.files,f.plans,proofHash).canonicalBindings,1)
  f.files[0].sha256=proofHash
  assert.throws(()=>bindCheckedKitSources(f.files,f.plans,proofHash),/KIT_SOURCE_BINDING_INVALID/)
})

test('the source document needs both matching archives, the same reference and all six witnesses',()=>{
  const f=fixture(),source='tools/plugin-sdk/authoring/SKILL.md'
  const mirror='website-docs/public/downloads/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/SKILL.md'
  f.files[0].path=source
  f.plans.push({...globalThis.structuredClone(f.plans[0]),path:mirror},{...globalThis.structuredClone(f.plans[0]),path:source})
  const valid=bindCheckedKitSources(f.files,f.plans,proofHash)
  assert.equal(valid.canonicalBindings,1)
  assert.equal(f.files[0].occurrences[1].binding,'requires-review')
  assert.throws(()=>bindCheckedKitSources(f.files,f.plans.slice(1),proofHash),/KIT_SOURCE_BINDING_INVALID/)
  const wrong=globalThis.structuredClone(f.plans)
  wrong[1].localeHashes.fr=hash
  assert.throws(()=>bindCheckedKitSources(f.files,wrong,proofHash),/KIT_SOURCE_BINDING_INVALID/)
  const changed=globalThis.structuredClone(f.plans)
  changed[2].bindings[0].end=21
  assert.throws(()=>bindCheckedKitSources(f.files,changed,proofHash),/KIT_SOURCE_BINDING_INVALID/)
  f.plans[2].path='tools/unrelated/SKILL.md'
  assert.throws(()=>bindCheckedKitSources(f.files,f.plans,proofHash),/KIT_SOURCE_BINDING_INVALID/)
})

test('both standalone prompts require the exact source and archive witnesses for all languages',()=>{
  const f=fixture(),name='developer-prompt.txt'
  const paths=[prefix+name,'website-docs/public/downloads/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/'+name,
    'tools/plugin-sdk/authoring/'+name,'public/workshop/'+name,'website-docs/public/downloads/workshop/'+name]
  const plans=paths.map(path=>({...globalThis.structuredClone(f.plans[0]),path}))
  const files=paths.slice(3).map(path=>({...globalThis.structuredClone(f.files[0]),path}))
  const result=bindCheckedKitSources(files,plans,proofHash)
  assert.equal(result.canonicalBindings,2)
  assert.ok(files.every(f=>f.occurrences[1].binding==='requires-review'))
  for(const index of [0,1,2]){
    assert.throws(()=>bindCheckedKitSources(files,plans.filter((_,i)=>i!==index),proofHash),/KIT_SOURCE_BINDING_INVALID/)
  }
  for(const index of [3,4]){
    const changed=globalThis.structuredClone(plans)
    changed[index].localeHashes.fr=hash
    assert.throws(()=>bindCheckedKitSources(files,changed,proofHash),/KIT_SOURCE_BINDING_INVALID/)
    const copy=globalThis.structuredClone(files)
    copy[index-3].sha256=proofHash
    assert.throws(()=>bindCheckedKitSources(copy,plans,proofHash),/KIT_SOURCE_BINDING_INVALID/)
  }
})
