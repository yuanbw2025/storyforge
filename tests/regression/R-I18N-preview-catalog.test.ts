import { expect, it } from 'vitest'
import * as canonical from '../../ui-preview/src/catalog'
import { getPreviewCatalog } from '../../ui-preview/src/catalog-localized'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'

it('all six bundled catalog editions preserve navigation, widget types and grouping without mutating source fixtures', async()=>{
 const original=JSON.stringify(canonical)
 for(const locale of SUPPORTED_LOCALES){
  await prepareProjectCopyLocale(locale)
  const native=getPreviewCatalog(locale)
  expect(getPreviewCatalog(locale)).toBe(native)
  expect(native.products.map(p=>p.id)).toEqual(canonical.products.map(p=>p.id))
  for(const [index,source] of canonical.products.entries()){
   const product=native.products[index]
   expect({id:product.id,image:product.image,upper:product.upper}).toEqual({id:source.id,image:source.image,upper:source.upper})
   expect(product.pages.map(p=>({id:p.id,kind:p.kind,cover:p.cover,stage:p.stage}))).toEqual(source.pages.map(p=>({id:p.id,kind:p.kind,cover:p.cover,stage:p.stage})))
   for(const [i,page] of source.pages.entries()){
    const translated=product.pages[i]
    expect(native.groups.builder.includes(translated.group)).toBe(page.group.includes('制作台'))
    expect(translated.group===native.groups.play).toBe(page.group==='游玩')
    expect(translated.fields?.map(f=>f.split('|').length)).toEqual(page.fields?.map(f=>f.split('|').length))
    expect(translated.fields?.map(f=>f.split('|')[2])).toEqual(page.fields?.map(f=>f.split('|')[2]))
   }
  }
  expect(native.people.map(p=>p.image)).toEqual(canonical.people.map(p=>p.image))
  expect(native.stages.map(s=>s.match(/S[123]/)?.[0])).toEqual(['S1','S2','S3'])
  if(locale!=='zh-CN')expect(JSON.stringify(native)).not.toMatch(/\p{Script=Han}/u)
 }
 expect(JSON.stringify(canonical)).toBe(original)
})
