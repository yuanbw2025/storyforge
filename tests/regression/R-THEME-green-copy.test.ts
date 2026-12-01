import { afterEach, describe, expect, it } from 'vitest'
import { applyStoryForgeTheme, getThemeWorkspaceOpacity, resolveStoryForgeTheme, setThemeWorkspaceOpacity } from '../../src/lib/theme'

afterEach(() => {
  localStorage.removeItem('storyforge-theme')
  localStorage.removeItem('storyforge-workspace-opacity-v1')
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-workspace-opacity')
  document.documentElement.removeAttribute('data-workspace-ink')
  document.documentElement.style.removeProperty('--workspace-panel-opacity')
})

describe('independent green design copy', () => {
  it('restores and persists as a separate theme identity', () => {
    expect(resolveStoryForgeTheme('storyforge-copy')).toBe('storyforge-copy')
    applyStoryForgeTheme('storyforge-copy')
    expect(localStorage.getItem('storyforge-theme')).toBe('storyforge-copy')
    expect(document.documentElement.dataset.theme).toBe('storyforge-copy')
  })

  it('keeps both opacity preferences independent across switching and reset', () => {
    applyStoryForgeTheme('storyforge')
    setThemeWorkspaceOpacity(35)
    applyStoryForgeTheme('storyforge-copy')
    expect(getThemeWorkspaceOpacity()).toBe(100)
    setThemeWorkspaceOpacity(0)
    expect(document.documentElement.dataset.workspaceInk).toBe('light')
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(35)
    applyStoryForgeTheme('storyforge-copy')
    expect(getThemeWorkspaceOpacity()).toBe(0)
    setThemeWorkspaceOpacity(null)
    expect(getThemeWorkspaceOpacity()).toBe(100)
    expect(document.documentElement.dataset.workspaceInk).toBeUndefined()
    applyStoryForgeTheme('storyforge')
    expect(getThemeWorkspaceOpacity()).toBe(35)
  })
})
