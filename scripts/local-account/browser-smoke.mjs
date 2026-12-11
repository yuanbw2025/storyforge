import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { createPortableServer } from '../distribution/server.mjs'
import { createServer as createViteServer } from 'vite'
import { localAccountPlugin } from './bridge.mjs'

/* global window, localStorage */
function flushLocalAccount() {
  const runtime = /** @type {import('./browser.mjs').LocalAccountWindow} */ (window).__storyforgeLocalAccount
  if (!runtime) throw new Error('Local account bootstrap did not run')
  return runtime.flush()
}
// Fresh automated browser profiles and a disposable private store. Never uses
// the author's Edge profile, account service, email delivery or manuscript DB.
const key = 'storyforge-client-account-v1:https://accounts.storyforge-lab.com'
const account = { token: 'a'.repeat(43), userId: '36c67826-fcbb-43c7-9ad1-3b52ab709aa3', email: 'reader@example.test', verifiedAt: 1 }
test('source/portable origins, fresh windows and restarted browser reuse login; logout cannot be undone by a stale branch', async t => {
  const root = mkdtempSync(join(tmpdir(), 'sf-account-browser-')), web = join(root, 'web'), directory = join(root, 'identity')
  mkdirSync(join(web, 'assets'), { recursive: true })
  writeFileSync(join(web, 'index.html'), '<div id="root"></div><script type="module" src="/storyforge/assets/app.js"></script>')
  writeFileSync(join(web, 'assets/app.js'), `const key=${JSON.stringify(key)};const show=()=>document.getElementById('root').textContent=localStorage.getItem(key)?'signed-in':'login';window.addEventListener('storyforge-client-account-changed',show);show();`)
  /** @type {Array<() => Promise<void>>} */
  const servers = []
  async function server() {
    const instance = createPortableServer({ webRoot: web, accountOptions: { directory } })
    await new Promise(resolve => instance.listen(0, '127.0.0.1', () => resolve(undefined))); servers.push(() => new Promise(r => { instance.close(() => r()); instance.closeAllConnections() }))
    const address = instance.address()
    assert.ok(address && typeof address !== 'string')
    return `http://127.0.0.1:${address.port}/storyforge/`
  }
  /** @type {import('@playwright/test').Browser|undefined} */
  let browser
  t.after(async () => { await browser?.close(); await Promise.all(servers.map(close => close())); rmSync(root, { recursive: true, force: true }) })
  const source = join(root, 'checkout'); mkdirSync(join(source, 'src'), { recursive: true })
  writeFileSync(join(source, 'index.html'), '<div id="root"></div><script type="module" src="/src/entry.ts"></script>')
  writeFileSync(join(source, 'src/entry.ts'), `const key=${JSON.stringify(key)};const show=()=>document.getElementById('root').textContent=localStorage.getItem(key)?'signed-in':'login';window.addEventListener('storyforge-client-account-changed',show);show();`)
  const config = /** @satisfies {import('vite').InlineConfig} */ ({ root: source, configFile: false, base: '/storyforge/', server: { host: '127.0.0.1', port: 0, preTransformRequests: false }, plugins: [localAccountPlugin({ directory })] })
  const dev = await createViteServer(config)
  await dev.listen(); servers.push(() => dev.close())
  const address = dev.httpServer?.address()
  assert.ok(address && typeof address !== 'string')
  const a = `http://127.0.0.1:${address.port}/storyforge/`, b = await server()
  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext(), first = await context.newPage()
  await context.route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => route.abort())
  await first.goto(a); await first.getByText('login', { exact: true }).waitFor()
  await first.evaluate(({ key, account }) => { localStorage.setItem('author-work-sentinel', 'only-first-branch'); localStorage.setItem(key, JSON.stringify(account)); window.dispatchEvent(new Event('storyforge-client-account-changed')) }, { key, account })
  await first.evaluate(flushLocalAccount)
  await first.reload(); await first.getByText('signed-in', { exact: true }).waitFor()
  const second = await context.newPage(); await second.goto(b); await second.getByText('signed-in', { exact: true }).waitFor()
  assert.equal(await second.evaluate(() => localStorage.getItem('author-work-sentinel')), null)
  assert.equal(await first.evaluate(() => localStorage.getItem('author-work-sentinel')), 'only-first-branch')
  assert.equal(await second.evaluate(() => localStorage.getItem('storyforge-client-account-installation-v1')), await first.evaluate(() => localStorage.getItem('storyforge-client-account-installation-v1')))
  await browser.close(); browser = await chromium.launch({ headless: true })
  const fresh = await browser.newContext(), reopened = await fresh.newPage()
  await fresh.route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => route.abort())
  await reopened.goto(await server()); await reopened.getByText('signed-in', { exact: true }).waitFor()
  await reopened.evaluate(key => { localStorage.removeItem(key); window.dispatchEvent(new Event('storyforge-client-account-changed')) }, key)
  await reopened.evaluate(flushLocalAccount)
  const stale = await fresh.newPage()
  await stale.addInitScript(({ key, account }) => localStorage.setItem(key, JSON.stringify(account)), { key, account })
  await stale.goto(b); await stale.getByText('login', { exact: true }).waitFor()
  assert.equal(await stale.evaluate(key => localStorage.getItem(key), key), null)
  // Login and immediate logout are serialized; the first write cannot restore it.
  await reopened.evaluate(({ key, account }) => { localStorage.setItem(key, JSON.stringify(account)); window.dispatchEvent(new Event('storyforge-client-account-changed')); localStorage.removeItem(key); window.dispatchEvent(new Event('storyforge-client-account-changed')) }, { key, account })
  await reopened.evaluate(flushLocalAccount)
  await reopened.reload(); await reopened.getByText('login', { exact: true }).waitFor()
})
