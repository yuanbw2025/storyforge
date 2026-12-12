import { expect, test, type Page } from '@playwright/test'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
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

test('a native account switch revokes the project grant and isolates author receipts', async ({ page, context }) => {
  const secondAuthor = { token: 'b'.repeat(43), userId: 'd6a7d291-66b4-4b2d-9690-ecc9770bb45a', email: 'other-author@example.test' }
  const authors = new Map([session, secondAuthor].map(owner => [owner.email, owner]))
  const loginAttempts = new Map<string, string>()
  const clients: Client[] = []
  await context.addInitScript(() => {
    localStorage.setItem('sf_lang', 'zh-CN')
    localStorage.setItem('storyforge_guide_completed', 'project-account-test')
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: async (text: string) => { (window as Window & { projectMcpClipboard?: string }).projectMcpClipboard = text },
    })
  })
  await context.route('https://accounts.storyforge-lab.com/account/client/**', async route => {
    const action = new URL(route.request().url()).pathname.split('/').at(-1)
    let json: Record<string, string | number | boolean> = { accepted: true }
    if (action === 'start') {
      const { email, nonce } = route.request().postDataJSON() as { email: string; nonce: string }
      expect(authors.has(email)).toBe(true)
      loginAttempts.set(nonce, email)
      json = { accepted: true, cooldownSeconds: 60 }
    } else if (action === 'verify') {
      const { nonce } = route.request().postDataJSON() as { nonce: string }
      const owner = authors.get(loginAttempts.get(nonce) ?? '')
      expect(owner).toBeDefined()
      json = owner!
    }
    await route.fulfill({ json, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  const enterAccount = async (window: Page, email: string) => {
    await window.getByLabel('邮箱', { exact: true }).fill(email)
    await window.getByRole('button', { name: '发送验证码', exact: true }).click()
    await expect(window.getByText(/验证码已申请/)).toBeVisible()
    await window.getByLabel('邮件中的验证码').fill('12345678')
    await window.getByRole('button', { name: '验证并进入', exact: true }).click()
    await expect(window.getByLabel('邮件中的验证码')).toHaveCount(0)
  }
  const authorize = async () => {
    const section = page.getByRole('region', { name: 'StoryForge MCP' })
    await section.getByRole('button', { name: '授权操作当前工作区', exact: true }).click()
    await section.getByRole('button', { name: '复制 MCP JSON', exact: true }).click()
    const configuration = await page.evaluate(() => JSON.parse(
      (window as Window & { projectMcpClipboard?: string }).projectMcpClipboard!,
    ).mcpServers.storyforge as { command: string; args: string[]; env: Record<string, string> })
    const client = new Client({ name: 'storyforge-project-account', version: '1.0.0' })
    clients.push(client)
    await client.connect(new StdioClientTransport({ ...configuration, stderr: 'pipe' }))
    return client
  }
  const invoke = async (client: Client, tool: string, args: Record<string, unknown> = {}) => {
    const reply = await client.callTool({ name: 'storyforge_' + tool, arguments: args })
    return reply.structuredContent as { state: string; operationId?: string; result?: { work: { id: number; title: string; updatedAt: number } } }
  }

  await page.goto('/storyforge/')
  await enterAccount(page, session.email)
  const scope = await page.evaluate(async () => {
    const module = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(module) as typeof import('../../src/lib/workspace/create-workspace')
    return (await createWorkspace({ name: '账号流转的本机稿', description: '', genres: [], status: 'drafting', targetWordCount: 1000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long' })).scope
  })
  const settings = '/storyforge/home/settings?project=' + scope.projectId
  await page.goto(settings)
  try {
    const original = await authorize()
    const initial = await invoke(original, 'workspace_get')
    const revision = initial.result!.work.updatedAt
    const savedTitle = '已确认的本机稿'
    const edit = await invoke(original, 'workspace_update_metadata', { requestKey: 'account-original-confirmed', expectedUpdatedAt: revision, title: savedTitle })
    expect(edit.state).toBe('awaiting_author')
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const savedKey = { operationId: edit.operationId }
    await expect.poll(() => invoke(original, 'operation_get', savedKey)).toMatchObject({ state: 'committed' })
    const savedReceipt = await invoke(original, 'operation_get', savedKey)
    const saved = await invoke(original, 'workspace_get')
    expect(saved.result?.work).toMatchObject({ id: scope.workId, title: savedTitle })
    const pendingEdit = { requestKey: 'account-pending-change', expectedUpdatedAt: saved.result!.work.updatedAt, title: '原确认已失效的名称' }
    const pending = await invoke(original, 'workspace_update_metadata', pendingEdit)
    expect(pending.state).toBe('awaiting_author')
    await expect(dialog).toBeVisible()

    const accountWindow = await context.newPage()
    await accountWindow.goto('/storyforge/home/settings')
    const useAccount = async (email: string) => {
      await accountWindow.getByRole('button', { name: '切换账号', exact: true }).click()
      await enterAccount(accountWindow, email)
    }
    await useAccount(secondAuthor.email)
    await expect(dialog).toHaveCount(0)
    await expect.poll(async () => (await invoke(original, 'operation_get', savedKey)).state).toBe('application_unavailable')
    const other = await authorize()
    await expect(dialog).toHaveCount(0)
    expect((await invoke(other, 'operation_get', savedKey)).state).toBe('not_available')
    expect((await invoke(other, 'operation_get', { operationId: pending.operationId })).state).toBe('not_available')
    expect((await invoke(other, 'workspace_get')).result).toEqual(saved.result)

    await useAccount(session.email)
    await expect.poll(async () => (await invoke(other, 'workspace_get')).state).toBe('application_unavailable')
    const reauthorized = await authorize()
    expect(await invoke(reauthorized, 'operation_get', savedKey)).toEqual(savedReceipt)
    expect(await invoke(reauthorized, 'workspace_update_metadata', pendingEdit)).toMatchObject({
      state: 'awaiting_author', operationId: pending.operationId,
    })
    await expect(dialog).toBeVisible()
    expect((await invoke(reauthorized, 'operation_cancel', { operationId: pending.operationId })).state).toBe('cancelled')
    expect((await invoke(reauthorized, 'workspace_get')).result).toEqual(saved.result)
    await test.info().attach('project-account-boundaries', { contentType: 'application/json', body: JSON.stringify({
      product: 'independent.longform', transport: 'stdio', nativeAccountSwitchInSecondTab: true,
      originalConnectionRevoked: true, otherAccountCannotReadEitherReceipt: true, savedLocalWorkPreserved: true,
      originalAccountCanRecoverConfirmedReceipt: true, pendingRequiresNewAuthorConfirmation: true,
    }) })
  } finally {
    await Promise.allSettled(clients.map(client => client.close()))
  }
})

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

test('email request survives refresh and shows a prominent send action in ember theme', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('sf_lang', 'zh-CN') })
  let startNonce = '', starts = 0
  await page.route('https://accounts.storyforge-lab.com/account/client/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/start')) {
      startNonce = route.request().postDataJSON().nonce; starts++
      return route.fulfill({ json: { accepted: true, cooldownSeconds: 60, expiresInSeconds: 86400 }, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    if (path.endsWith('/verify')) expect(route.request().postDataJSON().nonce).toBe(startNonce)
    return route.fulfill({ json: path.endsWith('/verify') ? session : { accepted: true }, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await page.goto('/storyforge/')
  const send = page.getByRole('button', { name: '发送验证码', exact: true })
  await expect(send).toBeVisible()
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'ember'))
  const style = await send.evaluate(node => ({ background: getComputedStyle(node).backgroundColor, height: node.getBoundingClientRect().height }))
  expect(style.background).not.toBe('rgba(0, 0, 0, 0)'); expect(style.height).toBeGreaterThanOrEqual(44)
  await expect(send.locator('svg')).toHaveCount(1)
  await page.screenshot({ path: test.info().outputPath('email-login-ember-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: test.info().outputPath('email-login-ember-mobile.png'), fullPage: true })
  await page.getByLabel('邮箱', { exact: true }).fill(session.email)
  await send.click()
  await expect(page.getByText('本次验证码有效至：', { exact: false })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('邮箱', { exact: true })).toHaveValue(session.email)
  await expect(page.getByRole('button', { name: /秒后可重发/ })).toBeDisabled()
  await page.getByLabel('邮件中的验证码').fill('12345678')
  await page.getByRole('button', { name: '验证并进入' }).click()
  await expect(page.getByRole('heading', { name: '邮箱登录，开始创作' })).toHaveCount(0)
  expect(starts).toBe(1)
})
