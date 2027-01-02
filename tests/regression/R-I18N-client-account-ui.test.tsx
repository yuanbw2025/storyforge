import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ClientAccountGate, { ClientAccountPanel } from '../../src/components/account/ClientAccountGate'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import { CLIENT_ACCOUNT_MESSAGES as messages } from '../../src/i18n/client-account'
import { readClientAccount } from '../../src/lib/account/client-account'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'

vi.mock('../../src/lib/feedback/client-support', () => ({ clientMetadata: () => ({ build: 'fixture', platform: 'Linux', distribution: 'desktop' }) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const session = { token: 'a'.repeat(43), userId: '36c67826-fcbb-43c7-9ad1-3b52ab709aa3', email: 'reader@example.test' }
beforeEach(async () => {
  vi.stubEnv('VITE_STORYFORGE_ACCOUNT_TEST_BYPASS', '0')
  vi.stubEnv('VITE_STORYFORGE_ACCOUNTS_URL', 'https://accounts.example.test')
  history.replaceState(null, '', '/')
  localStorage.clear(); sessionStorage.clear()
  await changeLanguage('en')
  await db.delete(); await db.open()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove(); await db.delete(); localStorage.clear(); sessionStorage.clear(); setLang('zh-CN')
  history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function fill(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function choose(locale: string) {
  await act(async () => {
    const select = host.querySelector('select')!
    select.value = locale; select.dispatchEvent(new Event('change', { bubbles: true }))
    await vi.waitFor(() => expect(getLang()).toBe(locale), { timeout: 5000 })
  })
}
async function submit(index: number) {
  await act(async () => host.querySelectorAll('form')[index].dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
}
function rootView() {
  return <ClientAccountGate><ClientAccountPanel /><textarea data-author-original="true" defaultValue="作者原稿 {untouched}" /></ClientAccountGate>
}

it('uses one English email-code flow and preserves email, proof, code and the live editor through language changes and account dialogs', async () => {
  let finish!: (response: Response) => void
  const pending = new Promise<Response>(resolve => { finish = resolve })
  const fetcher = vi.fn(async (input: string, _init?: RequestInit) => input.endsWith('/start') ? pending
    : new Response(JSON.stringify(input.endsWith('/verify') ? session : { accepted: true })))
  vi.stubGlobal('fetch', fetcher)
  await act(async () => root.render(rootView()))
  expect(host.querySelector('h1')?.textContent).toBe(messages.en.title)
  expect(host.querySelectorAll('[data-i18n-locale-name]')).toHaveLength(6)
  const email = host.querySelector<HTMLInputElement>('input[type=email]')!
  const code = host.querySelectorAll<HTMLInputElement>('input')[1]
  await fill(email, session.email); await fill(code, '12345678'); await submit(0)
  expect(fetcher).toHaveBeenCalledTimes(1)
  const started = JSON.parse(String(fetcher.mock.calls[0][1]?.body))
  expect(started).toEqual({ email: session.email, nonce: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) })
  await choose('fr')
  expect(host.querySelector('input[type=email]')).toBe(email)
  expect(email.value).toBe(session.email); expect(code.value).toBe('12345678')
  expect(fetcher).toHaveBeenCalledTimes(1)
  await act(async () => finish(new Response(JSON.stringify({ accepted: true, cooldownSeconds: 60 }))))
  expect(host.querySelector('p[role=status]')?.textContent).toBe(messages.fr.codeRequested)
  expect(host.querySelectorAll<HTMLButtonElement>('form button')[0].disabled).toBe(true)
  expect(code.value).toBe('') // A newly accepted request clears the old request's code.
  await fill(code, '12345678')
  await choose('en'); await submit(1)
  expect(readClientAccount()?.email).toBe(session.email)
  const verified = JSON.parse(String(fetcher.mock.calls.find(call => call[0].endsWith('/verify'))?.[1]?.body))
  expect(verified.nonce).toBe(started.nonce)
  expect(Object.keys(verified).sort()).toEqual(['code', 'deviceId', 'nonce'])
  const editor = host.querySelector<HTMLTextAreaElement>('textarea')!
  expect(editor.value).toBe('作者原稿 {untouched}')
  const requestCount = fetcher.mock.calls.length
  await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === messages.en.switchAccount)!.click())
  expect(host.querySelector('[role=dialog]')?.getAttribute('aria-label')).toBe(messages.en.loginDialog)
  await choose('de')
  await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === messages.de.backToWriting)!.click())
  expect(host.querySelector('textarea')).toBe(editor)
  expect(editor.value).toBe('作者原稿 {untouched}')
  expect(readClientAccount()?.email).toBe(session.email)
  expect(fetcher).toHaveBeenCalledTimes(requestCount)
})

it('reprojects the same failed verification in every foreign column without another request or clearing the form', async () => {
  const fetcher = vi.fn(async () => new Response('{}', { status: 400 }))
  vi.stubGlobal('fetch', fetcher)
  await act(async () => root.render(rootView()))
  const email = host.querySelector<HTMLInputElement>('input[type=email]')!
  const code = host.querySelectorAll<HTMLInputElement>('input')[1]
  await fill(email, session.email); await fill(code, '12345678'); await submit(1)
  expect(host.querySelector('p[role=status]')?.textContent).toBe(messages.en.invalidCode)
  for (const locale of ['fr', 'de', 'it', 'es'] as const) {
    await choose(locale)
    expect(host.querySelector('p[role=status]')?.textContent).toBe(messages[locale].invalidCode)
    expect(host.querySelector('h1')?.textContent).toBe(messages[locale].title)
    expect(email.value).toBe(session.email); expect(code.value).toBe('12345678')
    const own = host.cloneNode(true) as HTMLElement
    own.querySelector('select')?.remove()
    expect(own.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(readClientAccount()).toBeNull()
})

it('keeps existing local work accessible after a failed service request and preserves its owner and content', async () => {
  const item = await createWorkspace({ name: 'Existing work', description: '', genres: [], status: 'drafting', targetWordCount: 5000 }, { kind: 'novel', novelProfile: 'short', locale: 'en' })
  const before = await db.works.get(item.scope.workId)
  const fetcher = vi.fn(async () => { throw new Error('isolated service failure') })
  vi.stubGlobal('fetch', fetcher)
  await act(async () => root.render(rootView()))
  await vi.waitFor(() => expect([...host.querySelectorAll('button')].some(button => button.textContent === messages.en.openExisting)).toBe(true))
  await fill(host.querySelector<HTMLInputElement>('input[type=email]')!, session.email)
  await submit(0)
  expect(host.querySelector('p[role=status]')?.textContent).toBe(messages.en.unavailable)
  await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === messages.en.openExisting)!.click())
  expect(host.querySelector('textarea')?.value).toBe('作者原稿 {untouched}')
  expect(readClientAccount()).toBeNull()
  expect(await db.works.get(item.scope.workId)).toEqual(before)
  expect(fetcher).toHaveBeenCalledTimes(1)
})

it('blocks invalid domains on send, preserves input and sends only the manually edited address', async () => {
  const fetcher = vi.fn(async (_url: string, _init?: RequestInit) =>
    new Response(JSON.stringify({ accepted: true, cooldownSeconds: 60 })))
  vi.stubGlobal('fetch', fetcher)
  await act(async () => root.render(rootView()))
  const email = host.querySelector<HTMLInputElement>('input[type=email]')!
  for (const bad of ['a@qq.ocm', 'a@QQ.COMN', 'a@oulook.com', 'a@gmial.com', 'a@-', 'a@b', 'a@@qq.com', 'a@foo-.com']) {
    await fill(email, bad)
    expect(host.querySelector('[role=alert]')).toBeNull()
    await submit(0)
    expect(email.value).toBe(bad)
    expect(email.getAttribute('aria-invalid')).toBe('true')
    expect(host.querySelector('[role=alert]')?.textContent).toBeTruthy()
    expect(fetcher).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('storyforge-client-email-attempt-v1:https://accounts.example.test')).toBeNull()
  }
  await fill(email, 'Reader+tag@qq.comn')
  await submit(0)
  await choose('zh-CN')
  expect(host.querySelector('[role=alert]')?.textContent).toContain('@qq.com')
  expect(email.value).toBe('Reader+tag@qq.comn')
  await fill(email, 'Reader+tag@qq.com')
  expect(fetcher).not.toHaveBeenCalled()
  await submit(0)
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body)).email).toEqual('Reader+tag@qq.com')
})
