import { describe, expect, it } from 'vitest'
import { DEFAULT_THEME, resolveStoryForgeTheme, THEME_OPTIONS } from '../../src/lib/theme'

describe('retired brush appearance', () => {
  it('restores devices using the retired appearance to the standard green theme', () => {
    expect(resolveStoryForgeTheme('warm-xuan')).toBe('storyforge')
    expect(THEME_OPTIONS.some(theme => String(theme.id) === 'warm-xuan')).toBe(false)
  })

  it('preserves every other registered appearance and existing unknown-value fallback', () => {
    for (const theme of THEME_OPTIONS) expect(resolveStoryForgeTheme(theme.id)).toBe(theme.id)
    expect(resolveStoryForgeTheme(null)).toBe(DEFAULT_THEME)
    expect(resolveStoryForgeTheme('unrecognized-theme')).toBe(DEFAULT_THEME)
    expect(resolveStoryForgeTheme('warm-xuan-wenkai')).toBe('warm-xuan-wenkai')
  })
})
