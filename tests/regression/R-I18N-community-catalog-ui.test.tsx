import { createCommercialOperationsFetchHandlerV1 } from '../../src/lib/commercial/operations-fetch-service'
import CommercialOperationsPanel from '../../src/components/community/CommercialOperationsPanel'
import { CommercialOperationsHttpClientV1 } from '../../src/lib/commercial/operations-http-client'
import { communityStateLabel, CommunityStateCaption } from '../../src/i18n/community-status'
import { displayCommunitySharing } from '../../src/i18n/community-sharing'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { changeLanguage, getLang } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import TtrpgCommunityPage from '../../src/pages/TtrpgCommunityPage'

it('switches incident, listing, application and support captions without another service call', async () => {
  const original = getLang(), host = document.createElement('div')
  const root = createRoot(host)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const client = new CommercialOperationsHttpClientV1({ baseUrl: 'https://fixture.invalid' })
  const publicMessage = 'Raw 原文 {name} …'
  const request = vi.spyOn(client, 'status').mockResolvedValue([{
    incidentId: 'fixture', title: 'Example', severity: 'minor', status: 'investigating',
    publicMessage, affectedServices: [], openedAt: 0, updatedAt: 0, resolvedAt: null,
  }])
  const caption = new CommunityStateCaption('waitlisted')
  try {
    await changeLanguage('en')
    await act(async () => root.render(<CommercialOperationsPanel client={client} accessToken="" />))
    const notice = host.querySelector('article')!
    for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
      if (locale !== 'en') await act(async () => { await changeLanguage(locale) })
      expect(host.querySelector('article')).toBe(notice)
      expect(notice.textContent).toContain(publicMessage)
      expect(notice.textContent).toContain(displayCommunitySharing(locale, 'state_investigating'))
      expect(notice.textContent).not.toContain('investigating')
      expect(caption.formatNative(locale)).toBe(displayCommunitySharing(locale, 'state_waitlisted'))
      for (const state of ['changes-requested', 'submitted', 'suspended', 'waiting-requester', 'accepted', 'dismissed', 'no-show'] as const) {
        const label = communityStateLabel(locale, state)
        expect(label).not.toBe(state)
        if (locale !== 'zh-CN') expect(label).not.toMatch(/\p{Script=Han}|\/source_/u)
      }
    }
    expect(request).toHaveBeenCalledOnce()
  } finally {
    await act(async () => root.unmount())
    request.mockRestore()
    vi.unstubAllGlobals()
    await changeLanguage(original)
  }
})

it('keeps a local operations service outage translated while the same notice is open', async () => {
  const original = getLang(), host = document.createElement('div'), root = createRoot(host)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const gateway = vi.fn(async () => { throw Error('DISCONNECTED') })
  const handler = createCommercialOperationsFetchHandlerV1({ allowedOrigins: ['https://app.fixture.invalid'], gateway })
  const client = new CommercialOperationsHttpClientV1({ baseUrl: 'https://service.fixture.invalid',
    fetch: (url, init) => handler(new Request(url, init)) })
  try {
    await changeLanguage('en')
    await act(async () => root.render(<CommercialOperationsPanel client={client} accessToken="" />))
    for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
      if (locale !== 'en') await act(async () => { await changeLanguage(locale) })
      expect(host.textContent).toContain(projectCopyTranslator(locale).text('/source_32817129e9db97963a58c36e'))
      expect(host.textContent).not.toContain('DISCONNECTED')
    }
    expect(gateway).toHaveBeenCalledOnce()
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
    await changeLanguage(original)
  }
})

it('keeps an unavailable catalog localized without refetching until the reader retries', async () => {
  const original = getLang()
  const request = vi.fn()
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockResolvedValueOnce(Response.json({ schema: 'storyforge.community-ttrpg-catalog', version: 1, games: [] }))
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', request)
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    await changeLanguage('en')
    await act(async () => root.render(<MemoryRouter><TtrpgCommunityPage embedded /></MemoryRouter>))
    const alert = host.querySelector('[role="alert"]')
    expect(alert?.querySelector('small')?.textContent).toBe(projectCopyTranslator('en').text('/source_42e03ba7239a614987d0dfd7'))
    await act(async () => { await changeLanguage('fr') })
    expect(host.querySelector('[role="alert"]')).toBe(alert)
    expect(alert?.querySelector('small')?.textContent).toBe(projectCopyTranslator('fr').text('/source_42e03ba7239a614987d0dfd7'))
    expect(request).toHaveBeenCalledOnce()
    await act(async () => alert!.querySelector('button')!.click())
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(host.textContent).toContain(projectCopyTranslator('fr').text('/source_79665354e84510bd4a4c979f'))
    expect(request).toHaveBeenCalledTimes(2)
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
    await changeLanguage(original)
  }
}, 15000)
