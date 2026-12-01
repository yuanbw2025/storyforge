import { expect, test, type Page } from '@playwright/test'
async function localProjects(page: Page) {
  return page.evaluate(() => new Promise<string>((resolve, reject) => {
    const open = indexedDB.open('storyforge-core')
    open.onerror = () => reject(new Error('Local test database unavailable'))
    open.onsuccess = () => {
      const db = open.result, query = db.transaction('projects').objectStore('projects').getAll()
      query.onsuccess = () => { resolve(JSON.stringify(query.result)); db.close() }
      query.onerror = () => { db.close(); reject(new Error('Local projects unavailable')) }
    }
  }))
}
const session={token:'a'.repeat(43),userId:'36c67826-fcbb-43c7-9ad1-3b52ab709aa3',email:'reader@example.test'}
test('normal source build requires email, verifies, resumes offline and preserves local work across logout',async({page,context})=>{
  const activity:unknown[]=[], errors:string[]=[]
  let accountServiceAvailable = true
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{localStorage.setItem('sf_lang','zh-CN');localStorage.setItem('storyforge_guide_completed','account-test')})
  await page.route('https://accounts.storyforge-lab.com/account/client/**',async route=>{
    if (!accountServiceAvailable) { await route.abort('internetdisconnected'); return }
    const path=new URL(route.request().url()).pathname
    if(path.endsWith('/activity'))activity.push(route.request().postDataJSON())
    const body=path.endsWith('/start')?{accepted:true,cooldownSeconds:60}:path.endsWith('/verify')?session:{accepted:true}
    await route.fulfill({json:body,headers:{'Access-Control-Allow-Origin':'*'}})
  })
  await page.goto('/storyforge/')
  await expect(page.getByRole('heading',{name:'邮箱登录，开始创作'})).toBeVisible()
  // The code field exists even if delivery is delayed or the send request is limited.
  await expect(page.getByLabel('邮件中的验证码')).toBeVisible()
  await page.getByLabel('邮箱',{exact:true}).fill(session.email)
  await page.getByRole('button',{name:'发送验证码',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('验证码已申请')
  await page.getByLabel('邮件中的验证码').fill('12345678')
  await page.getByRole('button',{name:'验证并进入'}).click()
  await expect(page.getByRole('heading',{name:'邮箱登录，开始创作'})).toHaveCount(0)
  await page.goto('/storyforge/long?module=outline')
  await page.getByRole('button',{name:'新建长篇',exact:true}).click()
  await page.getByLabel('新长篇名称').fill('登录升级保留验证')
  await page.getByRole('button',{name:'创建并进入工作台',exact:true}).click()
  await page.locator('[data-workspace-ready=longform]').waitFor()
  const localBefore=await localProjects(page)
  // Local packaged assets remain available while the remote account service is
  // unreachable: a cold page reload must still enter the saved work immediately.
  accountServiceAvailable = false
  await page.reload();await page.locator('[data-workspace-ready=longform]').waitFor()
  await context.setOffline(true)
  // Offline operation does not replace an already mounted editor with a login wall.
  await expect(page.locator('[data-workspace-ready=longform]')).toBeVisible()
  await context.setOffline(false)
  accountServiceAvailable = true
  const workspaceUrl = page.url()
  await page.goto('/storyforge/home/settings')
  await page.getByRole('button', { name: '退出登录', exact: true }).click()
  await expect(page.getByRole('heading',{name:'邮箱登录，开始创作'})).toBeVisible()
  await page.getByRole('button',{name:'先打开本机已有作品'}).click()
  await page.goto(workspaceUrl)
  await page.getByRole('button',{name:'先打开本机已有作品'}).click()
  await page.locator('[data-workspace-ready=longform]').waitFor()
  const localAfter=await localProjects(page)
  expect(localAfter).toBe(localBefore)
  expect(activity.length).toBeGreaterThan(0)
  for(const event of activity)expect(Object.keys(event as object).sort()).toEqual(['build','distribution','platform'])
  expect(errors).toEqual([])
})
test('send limits leave code input usable; mobile login fits and regular launches have no skip button',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.addInitScript(()=>localStorage.setItem('sf_lang','zh-CN'))
  await page.route('https://accounts.storyforge-lab.com/account/client/start',route=>route.fulfill({status:429,json:{retryAfter:60},headers:{'Access-Control-Allow-Origin':'*'}}))
  await page.goto('/storyforge/')
  await expect(page.getByRole('button',{name:'先打开本机已有作品'})).toHaveCount(0)
  await page.getByLabel('邮箱',{exact:true}).fill(session.email);await page.getByRole('button',{name:'发送验证码',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('已收到的验证码仍可填写')
  await page.getByLabel('邮件中的验证码').fill('12345678')
  await expect(page.getByRole('button',{name:'验证并进入'})).toBeEnabled()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
})
