import { beforeEach, expect, it, vi } from 'vitest'
import emergency from '../../src/i18n/emergency.json'

const { prepare, mount, boundary, events } = vi.hoisted(() => ({
  prepare: vi.fn<(locale: string) => Promise<void>>(), mount: vi.fn<() => Promise<void>>(),
  boundary: vi.fn(), events: [] as string[],
}))
vi.mock('../../src/i18n/project-copy', () => ({ prepareProjectCopyLocale: prepare }))
vi.mock('../../src/i18n/browser-locale', () => ({ prepareStartupLocale: async () => 'en' }))
vi.mock('../../src/lib/showcase/bootstrap', () => ({ installShowcaseBoundary: boundary }))
vi.mock('../../src/lib/adventure/web-player-policy', () => ({
  adventureWebPlayerIdentity: () => 'isolated-player', adventureWebPlayerStorageName: () => 'isolated-player-storage',
  isAdventureWebPlayerAssetRequest: () => true, ADVENTURE_WEB_PLAYER_NOTICE: 'test notice',
}))
vi.mock('../../src/adventure-web-player', () => ({ mountAdventureWebPlayer: mount }))

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  events.length = 0
  document.body.innerHTML = '<div id="root"></div>'
  boundary.mockImplementation(() => { events.push('boundary') })
  mount.mockImplementation(async () => { events.push('mount') })
  localStorage.setItem('isolated-author-marker', 'Auteur / 原始内容')
})

it('prepares the selected player resources inside its storage boundary before importing and mounting the player', async () => {
  let release!: () => void
  prepare.mockImplementation(() => {
    events.push('prepare')
    return new Promise<void>(resolve => { release = resolve })
  })
  await import('../../src/adventure-web-entry')
  await vi.waitFor(() => expect(prepare).toHaveBeenCalledWith('en'))
  expect(events).toEqual(['boundary', 'prepare'])
  expect(mount).not.toHaveBeenCalled()
  release()
  await vi.waitFor(() => expect(mount).toHaveBeenCalledOnce())
  expect(events).toEqual(['boundary', 'prepare', 'mount'])
  expect(localStorage.getItem('isolated-author-marker')).toBe('Auteur / 原始内容')
})

it('does not mount or change stored author values after a player resource failure', async () => {
  prepare.mockRejectedValue(new Error('RESOURCE_UNAVAILABLE'))
  await import('../../src/adventure-web-entry')
  await vi.waitFor(() => expect(document.getElementById('root')?.getAttribute('role')).toBe('alert'))
  expect(mount).not.toHaveBeenCalled()
  expect(document.getElementById('root')?.textContent).toBe(emergency.en.unavailable)
  expect(localStorage.getItem('isolated-author-marker')).toBe('Auteur / 原始内容')
})
