import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import StoryForgeMcpProvider, { StoryForgeMcpSettings } from '../../src/components/settings/StoryForgeMcp'
import { changeLanguage } from '../../src/i18n'
import { McpApplication } from '../../src/lib/storyforge-mcp/application'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import * as channel from '../../src/lib/storyforge-mcp/channel'
import { McpContext, type McpSettingsContext } from '../../src/lib/storyforge-mcp/connection-context'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

it('updates pairing and disconnect notices without replaying an authorization request', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const actor = new McpAuthorWindow()
  const pairing = { url: 'https://mcp.invalid/test', code: 'b'.repeat(43) }
  const open = vi.spyOn(channel, 'openMcpWindow')
    .mockRejectedValueOnce(new Error('pairing rejected'))
    .mockResolvedValue({ remoteUrl: pairing.url, browserToken: 'fixture', expiresAt: null })
  const receive = vi.spyOn(channel, 'receiveMcpDelivery').mockRejectedValue(new Error('disconnected'))
  const revoke = vi.spyOn(channel, 'revokeMcpWindow').mockResolvedValue(undefined)
  const publish = vi.fn<(context: McpSettingsContext) => void>()
  const current = () => publish.mock.calls.at(-1)![0]
  const status = () => host.querySelector('[role="status"]')?.textContent
  try {
    await act(async () => {
      await changeLanguage('zh-CN')
      root.render(<MemoryRouter>
        <StoryForgeMcpProvider mountedAuthorWindow={actor} publishRemoteContext={publish}>
          <StoryForgeMcpSettings />
        </StoryForgeMcpProvider>
      </MemoryRouter>)
    })
    const authorize = () => current().open('library', undefined, undefined, undefined, pairing)
    await act(authorize)
    for (const [locale, prefix] of [
      ['zh-CN', '远程配对失败'], ['en', 'Remote pairing failed'], ['fr', 'Échec de l’association à distance'],
      ['de', 'Remote-Kopplung fehlgeschlagen'], ['it', 'Associazione remota non riuscita'], ['es', 'No se pudo vincular a distancia'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(status()?.startsWith(prefix)).toBe(true)
      expect(current().notice).toBe(status())
      expect(current().connection).toBeNull()
      expect(open).toHaveBeenCalledOnce()
    }
    await act(authorize)
    expect(status()).toMatch(/^Conexión finalizada/)
    await act(async () => { await changeLanguage('fr') })
    expect(status()).toMatch(/^La connexion a pris fin/)
    expect(current().connection).toBeNull()
    expect(open).toHaveBeenCalledTimes(2)
    expect(receive).toHaveBeenCalledOnce()
    expect(revoke).toHaveBeenCalledOnce()
  } finally {
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    actor.close()
    host.remove()
    open.mockRestore()
    receive.mockRestore()
    revoke.mockRestore()
  }
})

it('switches the remote authorization and copy status language without changing pairing inputs or access', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const originalUrl = location.href
  const url = 'https://test-mcp.invalid/mcp/fixture'
  const clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const writeText = vi.fn(async (_text: string) => {})
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const disconnect = vi.fn()
  const context: McpSettingsContext = { connection: null, notice: '', busy: false, remote: true, open: vi.fn(async () => {}), disconnect }
  const lifetime = new AbortController()
  const app = new McpApplication({
    accountSession: 'local-author', capability: 'library', scopeKey: 'localized-library-fixture',
    expiresAt: null, signal: lifetime.signal,
  }, new McpAuthorWindow(), vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
  const remote: McpSettingsContext = {
    ...context,
    connection: {
      app, controller: lifetime, workshopCatalogSequence: 0, workshopCatalogKey: '',
      window: { remoteUrl: url, browserToken: 'fixture-token', expiresAt: null },
    },
  }
  const show = (value: McpSettingsContext) => root.render(
    <McpContext.Provider value={value}><StoryForgeMcpSettings /></McpContext.Provider>,
  )
  const button = (text: string) => [...host.querySelectorAll('button')].find(candidate => candidate.textContent?.trim() === text)
  const fill = (field: HTMLInputElement, value: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
  history.replaceState(null, '', '/')
  try {
    await act(async () => { await changeLanguage('zh-CN'); show(context) })
    const address = host.querySelector<HTMLInputElement>('input[type="url"]')!
    const code = host.querySelector<HTMLInputElement>('input[type="password"]')!
    const fixtureCode = 'a'.repeat(43)
    await act(async () => { fill(address, url); fill(code, fixtureCode) })
    for (const [locale, name] of [
      ['zh-CN', '授权浏览本机作品列表'], ['en', 'Authorize local library access'],
      ['fr', 'Autoriser l’accès à la bibliothèque locale'], ['de', 'Zugriff auf die lokale Bibliothek erlauben'],
      ['it', 'Autorizza l’accesso alla biblioteca locale'], ['es', 'Autorizar el acceso a la biblioteca local'],
    ] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(button(name)?.disabled).toBe(false)
      expect(host.querySelector('input[type="url"]')).toBe(address)
      expect(host.querySelector('input[type="password"]')).toBe(code)
      expect(address.value).toBe(url)
      expect(code.value).toBe(fixtureCode)
    }
    expect(context.open).not.toHaveBeenCalled()
    await act(async () => button('Autorizar el acceso a la biblioteca local')?.click())
    expect(context.open).toHaveBeenCalledExactlyOnceWith('library', undefined, undefined, undefined, { url, code: fixtureCode })
    expect(code.value).toBe('')

    await act(async () => show(remote))
    expect(host.querySelector('code')?.textContent).toBe(url)
    await act(async () => button('Copiar la dirección MCP remota')?.click())
    expect(writeText).toHaveBeenCalledExactlyOnceWith(url)
    expect(host.querySelector('[role="status"]')?.textContent).toMatch(/^Dirección copiada/)
    await act(async () => { await changeLanguage('fr') })
    expect(host.querySelector('[role="status"]')?.textContent).toMatch(/^Lien copié/)
    expect(host.querySelector('code')?.textContent).toBe(url)
    expect(disconnect).not.toHaveBeenCalled()
    expect(writeText).toHaveBeenCalledTimes(1)
  } finally {
    app.dispose()
    await act(async () => { root.unmount(); await changeLanguage('zh-CN') })
    host.remove()
    if (clipboard) Object.defineProperty(navigator, 'clipboard', clipboard)
    else Reflect.deleteProperty(navigator, 'clipboard')
    history.replaceState(null, '', originalUrl)
  }
})
