import { expect, test } from '@playwright/test'
import copy from '../../public/demo-assets/last-letter/locales.json' with { type: 'json' }
const locales=['zh-CN','en','fr','de','it','es'] as const
const path='./demo-assets/last-letter/index.html'

test('all six movie editions render every subtitle and fit desktop and phone without changing playback state',async({page,context})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    const original=CanvasRenderingContext2D.prototype.fillText
    ;(window as any).nativeFrames=[]
    CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){
      if(this.canvas.id==='film'){
        const width=this.measureText(text).width,left=this.textAlign==='center'?x-width/2:this.textAlign==='right'?x-width:x
        ;(window as any).nativeFrames.push({text,left,right:left+width,y})
      }
      if(maxWidth===undefined)original.call(this,text,x,y);else original.call(this,text,x,y,maxWidth)
    }
  })
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}])for(const locale of locales){
    await page.setViewportSize(viewport);await page.goto(path+'?lang='+locale)
    await expect(page.locator('#start')).toBeEnabled();await expect(page.locator('html')).toHaveAttribute('lang',locale)
    await expect(page.locator('.cover h1')).toHaveText(copy.locales[locale].title)
    const report=await page.evaluate(()=>{
      const movie=(window as any).movie,frames=[] as any[]
      for(const seconds of [3,6,10,14,18,22,29,35,40,46,49]){(window as any).nativeFrames=[];movie.renderAt(seconds);frames.push(...(window as any).nativeFrames)}
      const screen=document.querySelector('.screen')!.getBoundingClientRect()
      const overflow=[...document.querySelectorAll('.cover h1,.cover .kicker,.cover .tagline,#start,#loadStatus')].map(node=>({name:node.id||node.className,box:node.getBoundingClientRect()})).filter(({box})=>box.left<screen.left-1||box.right>screen.right+1||box.top<screen.top-1||box.bottom>screen.bottom+1)
      return{frames,overflow:overflow.map(r=>r.name),width:document.documentElement.scrollWidth,credit:document.querySelector('.footnote')!.textContent}
    })
    expect(report.overflow,locale+JSON.stringify(viewport)).toEqual([])
    expect(report.width).toBeLessThanOrEqual(viewport.width)
    expect(report.credit).toContain('2026')
    for(let i=0;i<9;i++)expect(report.frames.map(f=>f.text)).toContain(copy.locales[locale][`caption${i}` as 'caption0'])
    expect(report.frames.filter(f=>f.left<0||f.right>1920||f.y>1080),locale).toEqual([])
    if(locale!=='zh-CN')expect(report.frames.map(f=>f.text).join('')).not.toMatch(/\p{Script=Han}/u)
  }
  await page.goto(path+'?lang=en');await expect(page.locator('#start')).toBeEnabled()
  await page.evaluate(()=>(window as any).movie.renderAt(35));await page.locator('#compare').click()
  const writer=await context.newPage();await writer.route('**/__i18n-writer',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Storage fixture</title>'}));await writer.goto('./__i18n-writer')
  await writer.evaluate(()=>localStorage.setItem('sf_lang','fr'))
  await expect(page.locator('html')).toHaveAttribute('lang','fr');await expect(page.locator('#compare')).toHaveText(copy.locales.fr.resumeMotion)
  expect(await page.evaluate(()=>(window as any).movie.time)).toBe(35)
  await expect(page.locator('#compare')).toHaveAttribute('aria-pressed','true')
  await writer.close();expect(errors).toEqual([])
})

test('each movie edition has independent native startup recovery when its language resource cannot load',async({page})=>{
  await page.route('**/last-letter/locales.json',route=>route.abort())
  for(const locale of locales){await page.goto(path+'?lang='+locale);await expect(page.locator('#startup-failure')).toBeVisible();await expect(page.locator('main')).toBeHidden();await expect(page.locator('html')).toHaveAttribute('lang',locale);await expect(page.locator('#startup-reload')).not.toBeEmpty();if(locale!=='zh-CN')expect(await page.locator('#startup-failure').innerText()).not.toMatch(/\p{Script=Han}/u)}
})

test('an open comic gallery follows the app language with real browser font metrics',async({page,context})=>{
  await page.goto('./home/examples?type=comic&i18nPreview=1')
  await page.locator('.comic-showcase-poster').first().click()
  const modal=page.locator('.comic-showcase-modal')
  const writer=await context.newPage();await writer.route('**/__i18n-writer',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Storage fixture</title>'}));await writer.goto('./__i18n-writer')
  for(const locale of locales){
    await writer.evaluate(language=>localStorage.setItem('sf_lang',language),locale)
    await expect(page.locator('.comic-motion-poster')).toHaveAttribute('href','/storyforge/demo-assets/last-letter/index.html?lang='+locale)
    for(let book=0;book<4;book++){
      if(await modal.isVisible())await modal.locator('header button').click()
      await page.locator('.comic-showcase-poster').nth(book).click()
      await expect(modal.locator('figure')).toHaveCount(book===0?6:5)
    if(locale!=='zh-CN'){
      await expect(modal.locator('svg[data-native-comic-page]')).toHaveCount(book===0?6:5)
      expect(await page.locator('.comic-showcase').innerText()).not.toMatch(/\p{Script=Han}/u)
      const overflow=await page.locator('.comic-showcase').evaluate(section=>{
        const box=(rect:DOMRect)=>({x:rect.x,y:rect.y,width:rect.width,height:rect.height})
        return [...section.querySelectorAll('[data-native-comic-copy]')].flatMap(group=>{
          const rect=(group.querySelector('rect') as SVGGraphicsElement).getBBox(),text=(group.querySelector('text') as SVGGraphicsElement).getBBox()
          return text.x<rect.x-1||text.y<rect.y-1||text.x+text.width>rect.x+rect.width+1||text.y+text.height>rect.y+rect.height+1?[{key:group.getAttribute('data-native-comic-copy'),rect:box(rect),text:box(text),font:getComputedStyle(group.querySelector('text')!).font}]:[]
        })
      })
      expect(overflow,locale+':'+book).toEqual([])
    }
    }
  }
  await writer.close()
})
