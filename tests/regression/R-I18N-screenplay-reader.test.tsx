import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import ScreenplayShowcase, { SCREENPLAY_SHOWCASES } from '../../src/components/screenplay/ScreenplayShowcase'
import { parseStoryForgeFountainV1, parseStoryForgeFdxV1 } from '../../src/lib/screenplay/renderers'

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
let host:HTMLDivElement,root:Root
beforeEach(()=>{vi.stubEnv('DEV',true);history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN');host=document.createElement('div');document.body.append(host);root=createRoot(host)})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();setLang('zh-CN');history.replaceState(null,'','/');vi.unstubAllEnvs()})
it.each(SUPPORTED_LOCALES)('%s: every full edition preserves scene headings and paragraph structure',locale=>{
  for(const item of SCREENPLAY_SHOWCASES){
    const dir=`showcase/screenplay/${item.slug}`,original=readFileSync(`${dir}/${item.slug}-final.fountain`,'utf8'),originalFdx=readFileSync(`${dir}/${item.slug}-final.fdx`,'utf8')
    const fountain=locale==='zh-CN'?original:readFileSync(`${dir}/locales/${locale}/screenplay.fountain`,'utf8')
    const fdx=locale==='zh-CN'?originalFdx:readFileSync(`${dir}/locales/${locale}/screenplay.fdx`,'utf8')
    const source=readFileSync(locale==='zh-CN'?`${dir}/source-novel.md`:`${dir}/locales/${locale}/source-novel.md`,'utf8')
    if(locale!=='zh-CN')expect(fountain+fdx+source).not.toMatch(/\p{Script=Han}/u)
    expect(fountain.split('\n')).toHaveLength(original.split('\n').length)
    expect(parseStoryForgeFountainV1(fountain).headings).toHaveLength(parseStoryForgeFountainV1(original).headings.length)
    expect(parseStoryForgeFdxV1(fdx).headings).toEqual(parseStoryForgeFountainV1(fountain).headings)
    expect([...fdx.matchAll(/<Paragraph Type="([^"]+)"/g)].map(m=>m[1])).toEqual([...originalFdx.matchAll(/<Paragraph Type="([^"]+)"/g)].map(m=>m[1]))
    expect(source.split('\n')).toHaveLength(readFileSync(`${dir}/source-novel.md`,'utf8').split('\n').length)
  }
})
it('an open reader follows the single app language without showing a stale Chinese body',async()=>{
  await act(async()=>root.render(<ScreenplayShowcase/>))
  await act(async()=>host.querySelector<HTMLButtonElement>('.screenplay-showcase-card button')!.click())
  expect(host.querySelector('pre')?.textContent).toBe(SCREENPLAY_SHOWCASES[0].fountain)
  for(const locale of SUPPORTED_LOCALES.filter(l=>l!=='zh-CN')){
    await act(async()=>{setLang(locale)})
    expect(host.querySelector('pre')?.textContent??'').not.toMatch(/\p{Script=Han}/u)
    await vi.waitFor(async()=>{await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});expect(host.querySelector('pre'),host.textContent).not.toBeNull()})
    expect(host.querySelector('pre')?.textContent).toBe(readFileSync(`showcase/screenplay/${SCREENPLAY_SHOWCASES[0].slug}/locales/${locale}/screenplay.fountain`,'utf8'))
    expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  }
},30000)
