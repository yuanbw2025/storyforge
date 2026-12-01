import {expect,test} from '@playwright/test'
import {readFileSync} from 'node:fs'

test('the shared English motion reader opens, fits desktop and phone, and downloads its full edition',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>{errors.push(error.message);test.info().annotations.push({type:'browser-error',description:error.message})})
  await page.addInitScript(()=>localStorage.setItem('sf_lang','en'))
  page.on('console',message=>{if(message.type()==='error')test.info().annotations.push({type:'console-error',description:message.text()})})
  const body=readFileSync('showcase/motion-drama/last-train-echo/locales/en.md','utf8')
  for(const entry of ['./motion/library?i18nPreview=1','./home/examples?type=motion&i18nPreview=1']){
    await page.goto(entry)
    const sample=page.locator('[data-testid="motion-drama-showcase"]')
    await expect(sample).toContainText('Echoes of the Last Train')
    expect(await sample.innerText()).not.toMatch(/\p{Script=Han}/u)
    await sample.locator('.motion-showcase-copy button').click()
    const modal=page.locator('.motion-showcase-modal')
    await expect(modal.locator('pre')).toHaveText(body)
    expect(await modal.innerText()).not.toMatch(/\p{Script=Han}/u)
    for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
      await page.setViewportSize(viewport);await page.evaluate(()=>document.fonts.ready)
      const bounds=await modal.evaluate(node=>{
        const box=node.getBoundingClientRect()
        return [...node.querySelectorAll('header h2,header button,pre')].map(element=>{
          const rect=element.getBoundingClientRect();return {tag:element.tagName,left:rect.left,right:rect.right,width:element.clientWidth,scrollWidth:element.scrollWidth,outside:rect.left<box.left-1||rect.right>box.right+1}
        })
      })
      expect(bounds.filter(row=>row.outside || row.scrollWidth>row.width+1)).toEqual([])
      await modal.screenshot({path:test.info().outputPath(`motion-reader-${viewport.width}.png`)})
    }
    const downloaded=page.waitForEvent('download')
    await modal.locator('header button').first().click()
    const file=await downloaded;expect(file.suggestedFilename()).toContain('Echoes of the Last Train')
    const target=await file.path();expect(readFileSync(target!,'utf8')).toBe(body)
    await page.keyboard.press('Escape');await expect(modal).toBeHidden()
  }
  expect(errors).toEqual([])
})
