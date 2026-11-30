import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThemeSelector from '../../src/components/settings/ThemeSelector'
import { applyStoryForgeTheme, getThemeWorkspaceOpacity, setThemeWorkspaceOpacity, supportsThemeWorkspaceOpacity, THEME_OPTIONS } from '../../src/lib/theme'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const key = 'storyforge-workspace-opacity-v1'
let root: ReturnType<typeof createRoot> | undefined
let host: HTMLDivElement | undefined

beforeEach(() => {
  localStorage.removeItem(key)
  applyStoryForgeTheme('ember')
})

afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  host?.remove()
  root = undefined
  host = undefined
  vi.restoreAllMocks()
  localStorage.removeItem(key)
  applyStoryForgeTheme('storyforge')
})

describe('device workspace surface opacity', () => {
  it('restores independent theme values and resets only the active preference', () => {
    expect(getThemeWorkspaceOpacity()).toBe(100)
    setThemeWorkspaceOpacity(64)
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(100)
    setThemeWorkspaceOpacity(83)
    applyStoryForgeTheme('ember')
    expect(getThemeWorkspaceOpacity()).toBe(64)
    expect(document.documentElement.style.getPropertyValue('--workspace-panel-opacity')).toBe('64%')
    setThemeWorkspaceOpacity(null)
    expect(getThemeWorkspaceOpacity()).toBe(100)
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(83)
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ storyforge: 83 })
  })

  it('rejects malformed stored shapes and clamps finite numeric preferences', () => {
    for (const saved of ['broken', 'null', '[]', '{"ember":"20%"}', '{"ember":null}']) {
      localStorage.setItem(key, saved)
      applyStoryForgeTheme('ember')
      expect(getThemeWorkspaceOpacity()).toBe(100)
    }
    localStorage.setItem(key, '{"ember":120,"storyforge":-4}')
    applyStoryForgeTheme('ember')
    expect(getThemeWorkspaceOpacity()).toBe(100)
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(0)
    setThemeWorkspaceOpacity(Number.NaN)
    expect(getThemeWorkspaceOpacity()).toBe(0)
  })

  it('restores true zero opacity and switches only scene ink, not stored content', () => {
    applyStoryForgeTheme('storyforge')
    setThemeWorkspaceOpacity(0)
    applyStoryForgeTheme('ember')
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(0)
    expect(document.documentElement.style.getPropertyValue('--workspace-panel-opacity')).toBe('0%')
    expect(document.documentElement.getAttribute('data-workspace-ink')).toBe('light')
    setThemeWorkspaceOpacity(100)
    expect(document.documentElement.hasAttribute('data-workspace-ink')).toBe(false)
    setThemeWorkspaceOpacity(0)
    applyStoryForgeTheme('paper-ink')
    expect(document.documentElement.hasAttribute('data-workspace-ink')).toBe(false)
  })

  it('keeps the original and natural landscapes independently selectable and adjustable', () => {
    applyStoryForgeTheme('storyforge')
    setThemeWorkspaceOpacity(75)
    applyStoryForgeTheme('river-mountains')
    expect(getThemeWorkspaceOpacity()).toBe(100)
    setThemeWorkspaceOpacity(0)
    expect(document.documentElement.getAttribute('data-workspace-ink')).toBe('light')
    setThemeWorkspaceOpacity(30)
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(75)
    applyStoryForgeTheme('river-mountains')
    expect(getThemeWorkspaceOpacity()).toBe(30)
    setThemeWorkspaceOpacity(null)
    expect(getThemeWorkspaceOpacity()).toBe(100)
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ storyforge: 75 })
  })

  it('clears opt-in styles when leaving scene themes', () => {
    setThemeWorkspaceOpacity(85)
    applyStoryForgeTheme('paper-ink')
    expect(document.documentElement.hasAttribute('data-workspace-opacity')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--workspace-panel-opacity')).toBe('')
    setThemeWorkspaceOpacity(100)
    applyStoryForgeTheme('ember')
    expect(getThemeWorkspaceOpacity()).toBe(85)
  })

  it.each(['inkwash', 'rain-study', 'forest-dawn'] as const)('preserves %s opacity independently across theme switches', theme => {
    applyStoryForgeTheme(theme)
    const initial = getThemeWorkspaceOpacity()
    setThemeWorkspaceOpacity(17)
    applyStoryForgeTheme('storyforge')
    setThemeWorkspaceOpacity(92)
    applyStoryForgeTheme(theme)
    expect(getThemeWorkspaceOpacity()).toBe(17)
    setThemeWorkspaceOpacity(null)
    expect(getThemeWorkspaceOpacity()).toBe(initial)
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(92)
  })

  it('starts and resets every adjustable theme at 100% while preserving explicit zero preferences', () => {
    for (const theme of THEME_OPTIONS.filter(theme => supportsThemeWorkspaceOpacity(theme.id))) {
      applyStoryForgeTheme(theme.id)
      expect(getThemeWorkspaceOpacity(), theme.name).toBe(100)
      setThemeWorkspaceOpacity(0)
      applyStoryForgeTheme('paper-ink')
      applyStoryForgeTheme(theme.id)
      expect(getThemeWorkspaceOpacity(), theme.name).toBe(0)
      setThemeWorkspaceOpacity(null)
      expect(getThemeWorkspaceOpacity(), theme.name).toBe(100)
    }
  })

  it('continues working live if device storage refuses writes', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage unavailable') })
    expect(() => applyStoryForgeTheme('ember')).not.toThrow()
    expect(() => setThemeWorkspaceOpacity(90)).not.toThrow()
    expect(getThemeWorkspaceOpacity()).toBe(90)
  })

  it('updates the slider output immediately and restores the selected theme default', async () => {
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    await act(async () => root!.render(createElement(ThemeSelector)))
    const slider = host.querySelector<HTMLInputElement>('input[type=range]')!
    expect(slider.value).toBe('100')
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(slider, '73')
      slider.dispatchEvent(new Event('input', { bubbles: true }))
      slider.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(host.querySelector('output')!.textContent).toBe('73%')
    expect(document.documentElement.getAttribute('data-workspace-opacity')).toBe('73')
    await act(async () => host!.querySelector<HTMLButtonElement>('.theme-opacity-reset')!.click())
    expect(slider.value).toBe('100')
    await act(async () => host!.querySelector<HTMLButtonElement>('[aria-label="青绿山水"]')!.click())
    expect(slider.value).toBe('100')
  })
})
