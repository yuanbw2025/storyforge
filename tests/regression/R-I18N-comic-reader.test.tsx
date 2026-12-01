import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { validateMessageCatalogs } from '../../src/i18n/core'
import { COMIC_SHOWCASE_MESSAGES } from '../../src/i18n/comic-showcase'
import { COMIC_SHOWCASES } from '../../src/components/comic/ComicShowcase'
import layout from '../../src/lib/comic/showcase-native-layout.json'
import { renderNativeComicShowcaseSvgV1, exportNativeComicShowcaseV1 } from '../../src/lib/comic/showcase-native'
import { splitDocumentChapters } from '../../src/lib/import/chunker'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { db } from '../../src/lib/db/schema'
import { readOwnedRows } from '../../src/lib/workspace/scope'
import type { Chapter } from '../../src/lib/types'

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
let host:HTMLDivElement,root:Root
beforeEach(async()=>{vi.stubEnv('DEV',true);history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN');await db.delete();await db.open();host=document.createElement('div');document.body.append(host);root=createRoot(host)})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();db.close();setLang('zh-CN');history.replaceState(null,'','/');vi.unstubAllEnvs();vi.restoreAllMocks()})
it('all original artwork bytes and complete six-language lettering geometry remain accounted for',()=>{
  expect(validateMessageCatalogs(COMIC_SHOWCASE_MESSAGES,SUPPORTED_LOCALES)).toEqual([])
  expect(layout.pages).toHaveLength(25)
  const keys=new Set<string>()
  for(const page of layout.pages){
    expect(createHash('sha256').update(readFileSync(page.sourceFile)).digest('hex')).toBe(page.sourceArtworkSha256)
    expect(page.width).toBe(1024);expect(page.height).toBe(1536)
    for(const unit of page.units){keys.add(unit.key);expect(COMIC_SHOWCASE_MESSAGES['zh-CN']).toHaveProperty(unit.key);for(const box of [unit.box,unit.nativeBox]){expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(1.001);expect(box.y+box.height).toBeLessThanOrEqual(1.001)}}
  }
  expect([...keys].sort()).toEqual(Object.keys(COMIC_SHOWCASE_MESSAGES['zh-CN']).sort())
})
it.each(SUPPORTED_LOCALES)('%s: complete source novels retain every paragraph and import through the existing manuscript path',async locale=>{
  for(const item of COMIC_SHOWCASES){
    const dir=`showcase/comic/${item.slug}`,original=readFileSync(dir+'/source-novel.md','utf8')
    const source=locale==='zh-CN'?original:readFileSync(`${dir}/locales/${locale}/source-novel.md`,'utf8')
    expect(source.trim().split(/\n\s*\n/)).toHaveLength(original.trim().split(/\n\s*\n/).length)
    expect(source.match(/^#{1,6} .+$/gm)).toHaveLength(original.match(/^#{1,6} .+$/gm)!.length)
    if(locale!=='zh-CN')expect(source).not.toMatch(/\p{Script=Han}/u)
    const parts=splitDocumentChapters(source,{recognizeLatinHeadings:true,fullTextLabel:'Full manuscript',prefaceLabel:'Preface'})
    expect(parts.map(p=>p.text).join('')).toBe(source)
    if(locale!=='zh-CN')expect(parts).toHaveLength(4)
  }
  const item=COMIC_SHOWCASES[0],dir=`showcase/comic/${item.slug}`,source=readFileSync(locale==='zh-CN'?dir+'/source-novel.md':`${dir}/locales/${locale}/source-novel.md`,'utf8')
  const created=await createWorkspace({name:source.match(/^# (.+)/)![1],genres:[],description:'Example',status:'drafting',targetWordCount:300000},{kind:'novel',novelProfile:'long',locale,importedNovelText:source})
  const chapters=(await readOwnedRows<Chapter>(created.scope,'chapters',{owner:'work'})).sort((a,b)=>a.order-b.order)
  expect(chapters).toHaveLength(locale==='zh-CN'?1:4)
  expect((await db.works.get(created.scope.workId))?.title).toBe(source.match(/^# (.+)/)![1])
  if(locale!=='zh-CN')expect(chapters.map(c=>c.title+c.content).join('')).not.toMatch(/\p{Script=Han}/u)
},30000)
it('native SVG titles escape markup and incomplete exports fail before reading any asset',async()=>{
  const svg=renderNativeComicShowcaseSvgV1({id:layout.pages[0].id,imageUrl:'/original.png',locale:'en',title:'<script> & "'})
  expect(svg).toContain('&lt;script&gt; &amp; &quot;');expect(svg).not.toContain('<script>')
  const network=vi.spyOn(globalThis,'fetch')
  await expect(exportNativeComicShowcaseV1({title:'Book',locale:'en',format:'pdf',pages:[{id:layout.pages[0].id,imageUrl:'/original.png'}]})).rejects.toThrow('INCOMPLETE_OWNED_COMIC_EDITION')
  expect(network).not.toHaveBeenCalled()
})
