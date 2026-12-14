import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { changeLanguage, getLang } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import TtrpgCommunityPage from '../../src/pages/TtrpgCommunityPage'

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
