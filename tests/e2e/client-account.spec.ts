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

test('MCP account actions follow native login, switching, sign-out and local work entry', async ({ page }) => {
  test.setTimeout(90_000)
  const second = { token: 'b'.repeat(43), userId: '2e819dfd-2314-483e-8c4f-a9d62e1867d2', email: 'second-author@example.test' }
  let selected = session, starts = 0, verifies = 0, signOutRequests = 0
  const clients: Client[] = []
  await page.addInitScript(() => {
    localStorage.setItem('sf_lang', 'zh-CN')
    localStorage.setItem('storyforge_guide_completed', 'account-mcp')
    Object.defineProperty(navigator.clipboard, 'writeText', { value: async (text: string) => {
      (window as Window & { accountTestClipboard?: string }).accountTestClipboard = text
    } })
  })
  await page.route('https://accounts.storyforge-lab.com/account/client/**', async route => {
    const path = new URL(route.request().url()).pathname.split('/').at(-1)
    const headers = { 'Access-Control-Allow-Origin': '*' }
    if (path === 'start') {
      starts++
      selected = route.request().postDataJSON().email === second.email ? second : session
      return route.fulfill({ json: { accepted: true, cooldownSeconds: 60 }, headers })
    }
    if (path === 'verify') {
      verifies++
      return route.fulfill({ json: selected, headers })
    }
    if (path === 'logout') {
      signOutRequests++
      return route.fulfill({ status: 503, json: { error: 'fixture-unavailable' }, headers })
    }
    return route.fulfill({ json: { accepted: true }, headers })
  })
  async function connectAccount() {
    await page.getByRole('button', { name: '授权管理本机登录', exact: true }).click()
    await page.getByRole('button', { name: '复制 MCP JSON', exact: true }).click()
    const config = await page.evaluate(() => JSON.parse((window as Window & { accountTestClipboard: string }).accountTestClipboard).mcpServers.storyforge)
    const client = new Client({ name: 'storyforge-account-e2e', version: '1.0.0' })
    clients.push(client)
    await client.connect(new StdioClientTransport({ ...config, stderr: 'pipe' }))
    return client
  }
  async function invoke(client: Client, name: string, args: Record<string, unknown> = {}) {
    const response = await client.callTool({ name: 'storyforge_' + name, arguments: args })
    return response.structuredContent as { state: string; operationId?: string; result?: Record<string, unknown> }
  }
  const status = (client: Client) => invoke(client, 'device_account_status')
  async function request(client: Client, action: string, requestKey: string) {
    return invoke(client, 'device_account_control', { action, requestKey, expectedRevision: (await status(client)).result?.revision })
  }
  async function waitForReceipt(client: Client, operationId: string, state: string) {
    let receipt: Awaited<ReturnType<typeof invoke>> | undefined
    await expect.poll(async () => {
      receipt = await invoke(client, 'operation_get', { operationId })
      return receipt.state
    }).toBe(state)
    return receipt!
  }
  const approval = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const nativeLogin = page.getByRole('heading', { name: '邮箱登录，开始创作' })
  const accountPanel = page.getByRole('region', { name: 'StoryForge 账号' })
  async function verifyInApp(email: string) {
    await page.getByLabel('邮箱', { exact: true }).fill(email)
    await page.getByRole('button', { name: '发送验证码', exact: true }).click()
    await expect(page.getByText(/验证码已申请/)).toBeVisible()
    await page.getByLabel('邮件中的验证码').fill('12345678')
    await page.getByRole('button', { name: '验证并进入' }).click()
    await expect(nativeLogin).toHaveCount(0)
    await expect(accountPanel.getByText(email, { exact: true })).toBeVisible()
  }
  try {
    await page.goto('/storyforge/home/settings')
    await expect(nativeLogin).toBeVisible({ timeout: 20_000 })
    expect(await page.getByRole('button', { name: '授权浏览本机作品列表', exact: true }).count()).toBe(0)
    const guest = await connectAccount()
    const initial = await status(guest)
    expect(initial.result).toMatchObject({ phase: 'sign-in-required', loginVisible: true, canOpenExistingWork: false })
    const privacy = await invoke(guest, 'device_account_privacy')
    expect(privacy.result).toMatchObject({
      links: { privacy: await page.getByRole('link', { name: '隐私说明' }).getAttribute('href'),
        terms: await page.getByRole('link', { name: '使用条款' }).getAttribute('href') },
      agreement: { accepted: false, requiredForTelemetry: false },
      telemetry: { runtimeAvailable: false, preferences: { analytics: false, errors: false, decided: false } },
      localDiagnostics: { contextCollectionEnabled: true },
    })
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/diagnostics/operation-trail.ts'
      const { setDiagnosticContextEnabled } = await import(path) as typeof import('../../src/lib/diagnostics/operation-trail')
      setDiagnosticContextEnabled(false)
    })
    expect((await invoke(guest, 'device_account_privacy')).result?.localDiagnostics).toEqual({ contextCollectionEnabled: false })
    expect((await invoke(guest, 'library_list')).state).toBe('not_available')
    expect((await request(guest, 'open-existing-work', 'empty-offline')).state).toBe('not_available')
    expect((await invoke(guest, 'device_account_control', { action: 'open-login', requestKey: 'reject-code', code: '12345678',
      expectedRevision: initial.result?.revision })).state).toBe('invalid_input')
    await verifyInApp(session.email)
    expect((await status(guest)).state).toBe('application_unavailable')

    const first = await connectAccount()
    expect((await status(first)).result).toMatchObject({ phase: 'signed-in', loginVisible: false })
    await page.locator('summary').filter({ hasText: '用户协议' }).click()
    const agreement = page.getByRole('region', { name: '用户协议正文' })
    const sections = await agreement.locator('section').evaluateAll(rows => rows.map(row => ({
      title: row.querySelector('h3')?.textContent, text: row.querySelector('p')?.textContent,
    })))
    expect(sections.length).toBeGreaterThan(10)
    const legalResult = privacy.result?.agreement as { version: string; sections: unknown[] }
    expect(legalResult.sections).toEqual(sections)
    await expect(agreement.getByText(`版本：${legalResult.version} · 可离线阅读`, { exact: true })).toBeVisible()
    const originalWork = await page.evaluate(async () => {
      const path = '/storyforge/src/lib/workspace/create-workspace.ts'
      const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
      const { work } = await createWorkspace({ name: '账号切换保留的作品', description: '不经过账号服务', genres: [], status: 'drafting', targetWordCount: 1_000 },
        { kind: 'novel', novelProfile: 'long', importedNovelText: '# 第一章\n\n原稿还在本机。' })
      return { id: work.id, title: work.title }
    })
    const switchRequest = await request(first, 'open-login', 'switch-account')
    expect(switchRequest.state).toBe('awaiting_author')
    await expect(nativeLogin).toHaveCount(0)
    await approval.getByRole('button', { name: '确认执行', exact: true }).click()
    const opened = await waitForReceipt(first, switchRequest.operationId!, 'completed')
    expect(opened.result).toMatchObject({ action: 'open-login', loginVisible: true })
    await expect(nativeLogin).toBeVisible()
    expect(starts).toBe(1)
    await verifyInApp(second.email)
    expect((await status(first)).state).toBe('application_unavailable')

    const active = await connectAccount()
    const signedIn = await status(active)
    expect(signedIn.result).toMatchObject({ phase: 'signed-in' })
    expect(JSON.stringify(signedIn)).not.toContain(second.email)
    expect(JSON.stringify(signedIn)).not.toContain(second.token)
    expect((await invoke(active, 'operation_get', { operationId: switchRequest.operationId })).state).toBe('not_available')
    const signOut = await request(active, 'sign-out', 'native-sign-out')
    await approval.getByRole('button', { name: '确认退出', exact: true }).click()
    await expect(nativeLogin).toBeVisible()
    expect((await status(active)).state).toBe('application_unavailable')
    await expect.poll(() => signOutRequests).toBe(1)

    const locked = await connectAccount()
    expect((await invoke(locked, 'operation_get', { operationId: signOut.operationId })).state).toBe('not_available')
    await expect.poll(async () => (await status(locked)).result?.canOpenExistingWork).toBe(true)
    const offline = await request(locked, 'open-existing-work', 'open-existing-local-work')
    await approval.getByRole('button', { name: '确认执行', exact: true }).click()
    await expect(nativeLogin).toHaveCount(0)
    await expect(accountPanel).toBeVisible()
    expect((await status(locked)).state).toBe('application_unavailable')
    const local = await connectAccount()
    const offlineReceipt = await waitForReceipt(local, offline.operationId!, 'committed')
    expect(offlineReceipt.result).toMatchObject({ phase: 'local-work', reconnectRequired: true })
    const existing = await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const work = await db.works.get(id!)
      return { id: work?.id, title: work?.title }
    }, originalWork.id)
    expect(existing).toEqual(originalWork)

    await page.getByRole('button', { name: '邮箱登录', exact: true }).click()
    await verifyInApp(second.email)
    const recovered = await connectAccount()
    expect((await waitForReceipt(recovered, signOut.operationId!, 'committed')).result).toEqual({
      action: 'sign-out', signedOutLocally: true, reconnectRequired: true,
    })
    expect(verifies).toBe(3)
    expect(signOutRequests).toBe(1)
  } finally { await Promise.allSettled(clients.map(client => client.close())) }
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
