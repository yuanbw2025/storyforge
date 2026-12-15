import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import {PUBLIC_MEDIA_MANIFEST,PUBLIC_MEDIA_LOCALES,PUBLIC_MEDIA_NAMES,PUBLIC_TUTORIAL_MEDIA_NAMES,localizePublicDocumentMedia,checkPublicDocumentMedia} from './public-document-media.mjs'

test('the MCP guide follows the two shipped authorization screens without changing other assets',()=>{
  const href='/images/tutorials/mcp/authorization.png?v=1#screen'
  for(const locale of ['zh-CN',...PUBLIC_MEDIA_LOCALES]){
    const expected=locale==='zh-CN'?href:'/images/tutorials/mcp/authorization-en.png?v=1#screen'
    assert.equal(localizePublicDocumentMedia(href,locale),expected)
    assert.ok(fs.existsSync('website-docs/public'+expected.split('?')[0]))
  }
  assert.equal(localizePublicDocumentMedia('/images/tutorials/mcp/other.png','fr'),'/images/tutorials/mcp/other.png')
  assert.throws(()=>localizePublicDocumentMedia(href,'unknown'),/LOCALE_INVALID/)
})

test('only the five reviewed screenshots select complete locale editions and retain suffixes',()=>{
  for(const locale of ['zh-CN',...PUBLIC_MEDIA_LOCALES])for(const name of PUBLIC_MEDIA_NAMES){
    for(const prefix of ['./docs/assets/readme/','/assets/current/']){
      const href=prefix+name+'.png?v=1#preview'
      const expected=locale==='zh-CN'?href:(prefix.startsWith('.')?'./website-docs/public':'')+'/assets/current/'+locale+'/'+name+'.png?v=1#preview'
      assert.equal(localizePublicDocumentMedia(href,locale),expected)
    }
  }
  for(const href of ['/images/artwork.png','https://example.invalid/assets/current/home-current.png','/assets/current/unreviewed.png','/assets/current/en/home-current.png','#home-current.png'])assert.equal(localizePublicDocumentMedia(href,'fr'),href)
  assert.throws(()=>localizePublicDocumentMedia('/assets/current/home-current.png','unknown'),/LOCALE_INVALID/)
  for(const locale of ['zh-CN',...PUBLIC_MEDIA_LOCALES])for(const name of PUBLIC_TUTORIAL_MEDIA_NAMES){
    const href='/images/tutorials/interactive/'+name+'.webp?v=1#step'
    assert.equal(localizePublicDocumentMedia(href,locale),locale==='zh-CN'?href:'/images/tutorials/'+locale+'/interactive/'+name+'.png?v=1#step')
  }
})

test('all reviewed original assets and native screenshots have exact witnessed bytes and dimensions',()=>{
  const result=checkPublicDocumentMedia(process.cwd())
  assert.equal(result.sources,21);assert.equal(result.editions,85);assert.equal(result.locales,5)
})

test('missing editions, altered evidence, traversal, source drift and substituted images fail before document generation',()=>{
  const original=JSON.parse(fs.readFileSync(PUBLIC_MEDIA_MANIFEST))
  for(const mutate of [
    m=>{delete m.assets[0].editions.fr},
    m=>{m.assets[0].editions.fr.path='../outside.png'},
    m=>{m.assets[0].editions.fr.sha256='0'.repeat(64)},
    m=>{m.assets[0].sources[0].sha256='0'.repeat(64)},
    m=>{m.captureProof.sha256='0'.repeat(64)},
    m=>{m.assets[0].id='unreviewed'},
    m=>{m.assets.at(-1).captureProof.sha256='0'.repeat(64)},
    m=>{delete m.assets.at(-1).editions.de},
  ]){const manifest=structuredClone(original);mutate(manifest);assert.throws(()=>checkPublicDocumentMedia(process.cwd(),manifest),/MANIFEST_INVALID/)}
})
