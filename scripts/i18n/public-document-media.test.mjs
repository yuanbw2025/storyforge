import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import {PUBLIC_MEDIA_MANIFEST,PUBLIC_MEDIA_LOCALES,PUBLIC_MEDIA_NAMES,PUBLIC_TUTORIAL_MEDIA_NAMES,localizePublicDocumentMedia,checkPublicDocumentMedia} from './public-document-media.mjs'
import {reconcilePublicDocumentMedia} from './project-document-source-bindings.mjs'

test('the MCP guide uses the authorization capture matching the selected language',()=>{
  const href='/images/tutorials/mcp/authorization.png?v=1#screen'
  for(const locale of ['zh-CN',...PUBLIC_MEDIA_LOCALES]){
    const expected=locale==='zh-CN'?href:'/images/tutorials/'+locale+'/mcp/authorization.png?v=1#screen'
    assert.equal(localizePublicDocumentMedia(href,locale),expected)
    if(locale!=='zh-CN')assert.equal(localizePublicDocumentMedia(href.replace('.png','-en.png'),locale),expected)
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

test('the Qwen settings guide reads each locale edition and keeps unrelated screenshot links',()=>{
  const href='/images/tutorials/settings/qwen-retirement-plan.png?v=1#retirement'
  for(const locale of ['zh-CN',...PUBLIC_MEDIA_LOCALES]){
    const expected=locale==='zh-CN'?href:'/images/tutorials/'+locale+'/settings/qwen-retirement-plan.png?v=1#retirement'
    assert.equal(localizePublicDocumentMedia(href,locale),expected)
    assert.ok(fs.existsSync('website-docs/public'+expected.split('?')[0]))
  }
  assert.equal(localizePublicDocumentMedia('/images/tutorials/interactive/qwen-retirement-plan.webp','fr'),'/images/tutorials/interactive/qwen-retirement-plan.webp')
  assert.equal(localizePublicDocumentMedia('/images/tutorials/settings/other.png','fr'),'/images/tutorials/settings/other.png')
  assert.throws(()=>localizePublicDocumentMedia(href,'unknown'),/LOCALE_INVALID/)
})

test('settings tutorials route the selector to the active language without changing unrelated assets',()=>{
  const href='/images/tutorials/settings/language-settings.png?v=2#selector'
  for(const locale of ['zh-CN',...PUBLIC_MEDIA_LOCALES]){
    const expected=locale==='zh-CN'?href:'/images/tutorials/'+locale+'/settings/language-settings.png?v=2#selector'
    assert.equal(localizePublicDocumentMedia(href,locale),expected)
    assert.ok(fs.existsSync('website-docs/public'+expected.split('?')[0]))
  }
  for (const locale of PUBLIC_MEDIA_LOCALES) {
    const glm = '/images/tutorials/settings/glm-proxy.png#endpoint'
    const localized = '/images/tutorials/' + locale + '/settings/glm-proxy.png#endpoint'
    assert.equal(localizePublicDocumentMedia(glm, locale), localized)
    assert.ok(fs.existsSync('website-docs/public' + localized.split('#')[0]))
  }
  const wrong=href.replace('/settings/','/interactive/')
  assert.equal(localizePublicDocumentMedia(wrong,'it'),wrong)
  assert.throws(()=>localizePublicDocumentMedia(href,'unknown'),/LOCALE_INVALID/)
})

test('all reviewed original assets and native screenshots have exact witnessed bytes and dimensions',()=>{
  const result=checkPublicDocumentMedia(process.cwd())
  assert.equal(result.sources,40);assert.equal(result.editions,175);assert.equal(result.locales,5)
})

test('live collection uses the checked original and localized editions, leaving unrelated media pending',()=>{
  /** @type {import('./public-document-media.mjs').PublicMediaManifest} */
  const manifest=JSON.parse(fs.readFileSync(PUBLIC_MEDIA_MANIFEST,'utf8'))
  /** @type {import('./project-document-source-bindings.mjs').IndexedDocument[]} */
  const indexed=manifest.assets.flatMap(asset=>[...asset.sources,...Object.values(asset.editions)])
  const unrelated={path:'public/unchecked.png',mediaReview:{classification:'fixed-ui-screenshot-needs-localized-edition'}}
  indexed.push(unrelated)
  const result=reconcilePublicDocumentMedia(process.cwd(),indexed)
  assert.equal(result.files,indexed.length-1)
  assert.equal(unrelated.mediaReview.classification,'fixed-ui-screenshot-needs-localized-edition')
  assert.ok(indexed.slice(0,-1).every(file=>file.mediaReview?.publicEdition?.assetHash===file.sha256))
  assert.ok(indexed.some(file=>file.mediaReview?.publicEdition?.role==='source'))
  assert.ok(indexed.some(file=>file.mediaReview?.publicEdition?.role==='edition'))
  assert.throws(()=>reconcilePublicDocumentMedia(process.cwd(),indexed.slice(1)),/I18N_DOCUMENT_PROJECTION_PROOF_INVALID/)
  indexed[0].sha256='0'.repeat(64)
  assert.throws(()=>reconcilePublicDocumentMedia(process.cwd(),indexed),/I18N_DOCUMENT_PROJECTION_PROOF_INVALID/)
})

test('missing editions, altered evidence, traversal, source drift and substituted images fail before document generation',()=>{
  /** @type {import('./public-document-media.mjs').PublicMediaManifest} */
  const original=JSON.parse(fs.readFileSync(PUBLIC_MEDIA_MANIFEST,'utf8'))
  /** @type {Array<(manifest: import('./public-document-media.mjs').PublicMediaManifest) => void>} */
  const mutations=[
    m=>{delete m.assets[0].editions.fr},
    m=>{m.assets[0].editions.fr.path='../outside.png'},
    m=>{m.assets[0].editions.fr.sha256='0'.repeat(64)},
    m=>{m.assets[0].sources[0].sha256='0'.repeat(64)},
    m=>{m.captureProof.sha256='0'.repeat(64)},
    m=>{m.assets[0].id='unreviewed'},
    m=>{const capture=m.assets.at(-1)?.captureProof;assert.ok(capture);capture.sha256='0'.repeat(64)},
    m=>{const asset=m.assets.at(-1);assert.ok(asset);delete asset.editions.de},
    m=>{const asset=m.assets.at(-1);assert.ok(asset);asset.editions.de.height=1000},
  ]
  for(const mutate of mutations){
    const manifest=structuredClone(original)
    mutate(manifest)
    assert.throws(()=>checkPublicDocumentMedia(process.cwd(),manifest),/MANIFEST_INVALID/)
  }
})
