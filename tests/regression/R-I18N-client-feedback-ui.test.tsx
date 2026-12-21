import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import FailureFeedbackPanel from '../../src/components/shared/FailureFeedbackPanel'
import { ClientLegalDocuments } from '../../src/components/settings/ClientAgreement'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import { CLIENT_FEEDBACK_MESSAGES as messages } from '../../src/i18n/client-feedback'
import { CLIENT_LEGAL_VERSION, clientLegalSections, clientAgreementAccepted } from '../../src/lib/feedback/client-legal'
import { FEEDBACK_FOLLOWUP_KEY } from '../../src/lib/feedback/followup-storage'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
beforeEach(async () => {
  history.replaceState(null, '', '/')
  localStorage.clear(); await changeLanguage('en')
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  localStorage.clear(); setLang('zh-CN'); history.replaceState(null, '', '/')
  vi.restoreAllMocks()
})
async function click(label: string) {
  await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === label)!.click())
}
async function fill(label: string, value: string) {
  const input = [...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')].find(node => node.getAttribute('aria-label') === label)!
  await act(async () => {
    const prototype = input.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function submit() {
  await act(async () => host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
}

it('uses one English report flow and keeps the exact draft and receipt through an unknown result and language changes', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => {
    if (String(url).endsWith('/capabilities')) return new Response(JSON.stringify({ feedbackForm: 2, feedbackImages: 1 }))
    throw new TypeError('network interrupted')
  })
  await act(async () => root.render(<FailureFeedbackPanel />))
  await click(messages.en.reportBug)
  await fill(messages.en.title, 'Export button failed')
  await fill(messages.en.module, 'World Engine')
  await fill(messages.en.description, 'Clicking export produces no result')
  await fill(messages.en.steps, 'Open the world and click export')
  await fill(messages.en.actual, 'Nothing happens')
  await fill(messages.en.expected, 'Download a backup')
  const input = host.querySelector<HTMLInputElement>('input[required]')!
  await submit()
  const posts = () => fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')
  expect(posts()).toHaveLength(1)
  const originalBody = String(posts()[0][1]?.body)
  expect(JSON.parse(originalBody)).toMatchObject({ kind: 'bug', title: 'Export button failed', details: { module: 'World Engine', requestType: '' } })
  const count = fetcher.mock.calls.length
  for (const locale of ['fr', 'de', 'it', 'es'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(getLang()).toBe(locale)
    expect(host.querySelector('p[role=status]')?.textContent).toBe(messages[locale].networkUnknown)
    expect(host.querySelector('input[required]')).toBe(input)
    expect(input.value).toBe('Export button failed')
    expect(fetcher.mock.calls).toHaveLength(count)
  }
  await act(async () => { await changeLanguage('en') })
  fetcher.mockImplementation(async (_url, init) => new Response(JSON.stringify({ accepted: true, id: JSON.parse(String(init?.body)).id })))
  await submit()
  expect(posts()).toHaveLength(2)
  expect(String(posts()[1][1]?.body)).toBe(originalBody)
  expect(host.querySelector('form')).toBeNull()
  expect(host.querySelector('p[role=status]')?.textContent).toContain(JSON.parse(originalBody).id)
})

it('switches the same form, error, inbox and complete offline agreement without sending or changing acceptance', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected network request'))
  await act(async () => root.render(<><FailureFeedbackPanel /><ClientLegalDocuments /></>))
  await click(messages.en.suggestFeature)
  await fill(messages.en.title, '作者原文 remains unchanged')
  await click(messages.en.myFeedback)
  const legal = host.querySelector('details')!; legal.open = true
  const select = host.querySelector('select')!
  const originalVersion = CLIENT_LEGAL_VERSION
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('select')).toBe(select)
    expect(select.value).toBe('功能改进')
    expect(select.options[0].textContent).toBe(messages[locale].improvement)
    expect(host.querySelector('[role=dialog]')?.getAttribute('aria-label')).toBe(messages[locale].myFeedback)
    expect(host.textContent).toContain(messages[locale].offline)
    expect(host.querySelector('details')).toBe(legal); expect(legal.open).toBe(true)
    const sections = host.querySelectorAll('[role=region] section')
    expect(sections).toHaveLength(15)
    expect(sections[0].textContent).toContain(messages[locale].legal0Text)
    expect(sections[14].textContent).toContain(messages[locale].legal14Text)
    expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
    expect(host.querySelector<HTMLInputElement>('input[required]')?.value).toBe('作者原文 remains unchanged')
    expect(clientAgreementAccepted()).toBe(false)
  }
  expect(CLIENT_LEGAL_VERSION).toBe(originalVersion)
  expect(fetcher).not.toHaveBeenCalled()
})

it('shows corrupt local follow-up recovery in the selected language without overwriting original bytes', async () => {
  const bytes = '{original broken record'
  localStorage.setItem(FEEDBACK_FOLLOWUP_KEY, bytes)
  await act(async () => root.render(<FailureFeedbackPanel />))
  await click(messages.en.myFeedback)
  expect(host.querySelector('[role=alert]')?.textContent).toBe(messages.en.storageReadFailed)
  await act(async () => { await changeLanguage('es') })
  expect(host.querySelector('[role=alert]')?.textContent).toBe(messages.es.storageReadFailed)
  expect(localStorage.getItem(FEEDBACK_FOLLOWUP_KEY)).toBe(bytes)
  expect(clientLegalSections('zh-CN')[8].text).toBe(messages['zh-CN'].legal8Text)
})

it.each([
  [400, 'REMOVE_CREDENTIALS', 'removeCredentials'],
  [429, 'TOO_MANY_REQUESTS', 'rateLimited'],
  [409, 'CONFLICT', 'receiptConflict'],
] as const)('renders the %s rejection again on language changes without resending the draft', async (status, error, key) => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => {
    if (String(url).endsWith('/capabilities')) return new Response(JSON.stringify({ feedbackForm: 2, feedbackImages: 1 }))
    return new Response(JSON.stringify({ error }), { status })
  })
  await act(async () => root.render(<FailureFeedbackPanel />))
  await click(messages.en.reportBug)
  await fill(messages.en.title, 'Export button failed')
  await fill(messages.en.module, 'World Engine')
  await fill(messages.en.description, 'Clicking export produces no result')
  await fill(messages.en.steps, 'Open the world and click export')
  await fill(messages.en.actual, 'Nothing happens')
  await fill(messages.en.expected, 'Download a backup')
  await submit()
  expect(host.querySelector('p[role=status]')?.textContent).toBe(messages.en[key])
  for (const locale of ['fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('p[role=status]')?.textContent).toBe(messages[locale][key])
    expect(host.querySelector<HTMLInputElement>('input[required]')?.value).toBe('Export button failed')
  }
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
})
