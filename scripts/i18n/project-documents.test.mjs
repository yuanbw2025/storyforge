import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createMarkdownRenderer } from 'vitepress'
import { DOCUMENT_LOCALES, localizeDocumentLink, resolveDocumentMessage, stabilizeDocument, writeProjectedDocuments } from './project-documents.mjs'
import { projectDocText, createProjectDocCopy } from '../../website-docs/.vitepress/project-doc-copy.mjs'
import { installProjectDocMarkdown } from '../../website-docs/.vitepress/project-doc-markdown.mjs'
import { projectDocThemeLabels } from '../../website-docs/.vitepress/project-doc-theme.mjs'
const key = '/source_0123456789abcdef01234567'
/** @param {string} s */
const sha = s => createHash('sha256').update(s).digest('hex')

test('upstream theme label adapter is limited to the three exact Vue components and rejects changed slots', () => {
 const {transform} = projectDocThemeLabels()
 assert.ok(typeof transform === 'function')
 /** @param {string} code @param {string} id */
 const render = (code, id) => Reflect.apply(transform, undefined, [code, id])
 for (const name of ['VPNavBarMenu', 'VPNavBarExtra', 'VPNavBarHamburger']) {
  const file = fs.realpathSync('node_modules/vitepress/dist/client/theme-default/components/' + name + '.vue')
  const source = fs.readFileSync(file, 'utf8')
  const result = render(source, file)
  assert.ok(typeof result === 'string' && result.includes('theme.projectDocsNative.'))
  assert.equal(render(source,file+'?vue&type=script'),undefined)
  assert.equal(render(source,'src/'+name+'.vue'),undefined)
  assert.throws(()=>render('<template/>',file),/DOC_THEME_LABEL_SLOT_CHANGED/)
 }
})

test('selected locale reads one bundle; author parameters stay exact, missing/mismatched bundles fail', () => {
  const value = '外语 author {literal}'
  for (const locale of DOCUMENT_LOCALES) {
    const bundle = {locale, messages:{[key]:locale + ': {p0} {{{{fixed}}}}'}}
    const reader = createProjectDocCopy(()=>locale,()=>bundle)
    assert.equal(reader.text(key,{p0:value}), locale + ': ' + value + ' {{fixed}}')
    assert.throws(()=>projectDocText(locale,{...bundle,locale:'xx'},key,{p0:value}),/DOC_RESOURCES_NOT_PREPARED/)
    assert.throws(()=>projectDocText(locale,{locale,messages:{}},key), /message|MESSAGE|Invalid/i)
  }
  assert.equal(projectDocText('en',{locale:'en',messages:{[key]:'File {p0}'}},key,{p0:'原名'},{p0:'original'}),'File original')
})

test('exact paragraph binding supports English originals and corresponding structured fields; ambiguity fails', () => {
  /** @type {[string, string]} */
  const reference=['domain:project-source',key]
  /** @type {{text: string | null}} */
  const french = {text:'fr paragraph'}
  /** @type {import('./translation-table.mjs').TranslationRow} */
  const row = [...reference, {text:'原文'}, {text:'en paragraph'}, french,
    ...['de','it','es'].map(lang=>({text:lang+' paragraph'}))]
  const rows=new Map([[reference.join('\0'),row]])
  const o={references:[reference],binding:'requires-owner-review'}
  assert.equal(resolveDocumentMessage(rows,o,'原文','fr').text,'fr paragraph')
  assert.equal(resolveDocumentMessage(rows,{...o,sourceLanguage:'en'},'en paragraph','de').text,'de paragraph')
  assert.throws(()=>resolveDocumentMessage(rows,o,'原','fr'),/DOC_RESOURCE/)
  french.text=null
  assert.throws(()=>resolveDocumentMessage(rows,o,'原文','en'),/DOC_TRANSLATION_MISSING/)
})

test('only existing document routes are localized; external, asset and explicit foreign links stay exact', () => {
  const routes=new Set(['/guides/a','/guide/'])
  for(const locale of DOCUMENT_LOCALES) {
    const prefix=locale==='zh-CN'?'':'/'+locale
    assert.equal(localizeDocumentLink('../guides/a.md?q=1#旧锚点','website-docs/start/index.md',locale,routes),prefix+'/guides/a?q=1#旧锚点')
    assert.equal(localizeDocumentLink('/downloads/workshop/developer-prompt.txt','website-docs/workshop/ai.md',locale,routes),'/downloads/workshop/'+locale+'/developer-prompt.txt')
    for(const href of ['https://example.invalid/guide/','/brand/a.svg','#旧锚点','/en/guide/','/missing']) assert.equal(localizeDocumentLink(href,'website-docs/index.md',locale,routes),href)
  }
})

test('registered screenshot references in Markdown and HTML follow document language while code examples retain original addresses',async()=>{
  const md=await createMarkdownRenderer(path.resolve('website-docs'))
  const a='# 首页\n\n![首页](/assets/current/home-current.png)\n\n<img src="/assets/current/data-current.png" alt="备份" />\n\n```html\n<img src="/assets/current/home-current.png" />\n```\n'
  const b=a.replaceAll('首页','Home').replace('备份','Backups')
  const text=stabilizeDocument(a,b,'website-docs/getting-started/test.md','de',new Set(),md)
  assert.match(text,/\]\(\/assets\/current\/de\/home-current\.png\)/)
  assert.match(text,/src="\/assets\/current\/de\/data-current\.png"/)
  assert.match(text,/```html\n<img src="\/assets\/current\/home-current\.png" \/>\n```/)
})

test('translated headings preserve canonical and old English section identities, code and machine metadata', async () => {
  const md=await createMarkdownRenderer(path.resolve('website-docs'))
  const source='---\nproductId: stable\nstatus: available\n---\n# 标题\n\n## 小节\n\n[指南](/guide/)\n\n```json\n{"url":"/guide/"}\n```\n'
  const translated=source.replace('标题','Title').replace('小节','Section').replace('指南','Guide')
  const compatibility={sources:[{source:'website-docs/test.md',headings:[{anchor:'小节',aliases:['old-section']}]}]}
  const result=stabilizeDocument(source,translated,'website-docs/test.md','de',new Set(['/guide/']),md,compatibility.sources[0].headings)
  assert.match(result,/\{#小节\}/);assert.match(result,/id="old-section"/);assert.match(result,/id="section"/)
  assert.match(result,/\]\(\/de\/guide\/\)/);assert.match(result,/"url":"\/guide\/"/)
  assert.throws(()=>stabilizeDocument(source,translated.replace('stable','other'),'a','de',new Set(),md),/DOC_FRONTMATTER_CONTROL_CHANGED/)
  assert.throws(()=>stabilizeDocument(source.replace('小节','新节'),translated,'a','de',new Set(),md,compatibility.sources[0].headings),/DOC_ANCHOR_MIGRATION_REQUIRED/)
  assert.throws(()=>stabilizeDocument(source,translated.replace('## Section','### Section'),'a','de',new Set(),md),/DOC_HEADING_STRUCTURE_CHANGED/)
  installProjectDocMarkdown(md,()=> 'Kopieren',compatibility)
  const root=md.render(source,{relativePath:'test.md'})
  assert.match(root,/id="old-section"/);assert.match(root,/title="Kopieren"/)
  const html=md.render(result,{relativePath:'de/test.md'})
  assert.equal([...html.matchAll(/id="old-section"/g)].length,1)
  assert.match(html,/aria-label="Section"/)
  assert.match(md.render('[download](/downloads/workshop/developer-prompt.txt)',{relativePath:'workshop/ai.md'}),/href="\/downloads\/workshop\/zh-CN\/developer-prompt.txt"/)
})

test('official generation checks receipts and source changes before any write; never overwrites an edited target', () => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'storyforge-docs-receipt-'))
 try {
  fs.mkdirSync(path.join(root,'website-docs/.vitepress'),{recursive:true})
  const result={inputs:new Map(),outputs:[{path:'website-docs/fr/test.md',text:'first'}],manifest:{schema:'storyforge.i18n.documents.v1',targets:[{target:'website-docs/fr/test.md',targetHash:sha('first')}],ui:{targets:[]}}}
  assert.throws(()=>writeProjectedDocuments(result,root),/OUTDATED/)
  writeProjectedDocuments(result,root,true);writeProjectedDocuments(result,root)
  const next={...result,outputs:[{path:'website-docs/fr/test.md',text:'second'}]}
  fs.writeFileSync(path.join(root,'website-docs/fr/test.md'),'author change')
  assert.throws(()=>writeProjectedDocuments(next,root,true),/DOC_EDITED_GENERATED_FILE/)
  assert.equal(fs.readFileSync(path.join(root,'website-docs/fr/test.md'),'utf8'),'author change')
  next.inputs=new Map([['website-docs/fr/test.md',sha('first')]])
  assert.throws(()=>writeProjectedDocuments(next,root,true),/DOC_CONCURRENT_SOURCE_CHANGE/)
 } finally {fs.rmSync(root,{recursive:true,force:true})}
})
