import themeMessages from '../i18n/domains/theme-ui/zh-CN.json'

/** Device appearance only: never rewrite manuscripts or saved editor formatting. */
export const DEFAULT_THEME = 'ember' as const
const THEME_DEFINITIONS = [
  { id: 'ember', textKey: 'ember', group: 'dark' },
  { id: 'storyforge', textKey: 'storyforge', group: 'light' },
  { id: 'storyforge-copy', textKey: 'storyforge_copy', group: 'light' },
  { id: 'river-mountains', textKey: 'river_mountains', group: 'light' },
  { id: 'inkwash', textKey: 'inkwash', group: 'light' },
  { id: 'rain-study', textKey: 'rain_study', group: 'dark' },
  { id: 'forest-dawn', textKey: 'forest_dawn', group: 'mixed' },
  { id: 'warm-xuan-wenkai', textKey: 'warm_xuan_wenkai', group: 'light' },
  { id: 'celadon-ink', textKey: 'celadon_ink', group: 'light' },
  { id: 'fountain-blue', textKey: 'fountain_blue', group: 'light' },
  { id: 'sepia-paper', textKey: 'sepia_paper', group: 'light' },
  { id: 'jade-stones', textKey: 'jade_stones', group: 'light' },
  { id: 'cinnabar-ink', textKey: 'cinnabar_ink', group: 'light' },
  { id: 'qinglan-lake', textKey: 'qinglan_lake', group: 'light' },
  { id: 'mist', textKey: 'mist', group: 'light' },
  { id: 'paper-ink', textKey: 'paper_ink', group: 'light' },
  { id: 'apricot', textKey: 'apricot', group: 'light' },
  { id: 'vellum', textKey: 'vellum', group: 'light' },
  { id: 'gilded', textKey: 'gilded', group: 'light' },
  { id: 'verdant', textKey: 'verdant', group: 'light' },
  { id: 'silver-blue', textKey: 'silver_blue', group: 'light' },
  { id: 'dusk', textKey: 'dusk', group: 'light' },
  { id: 'starlight', textKey: 'starlight', group: 'mixed' },
  { id: 'starlight-dark', textKey: 'starlight_dark', group: 'dark' },
  { id: 'cosmic-glass', textKey: 'cosmic_glass', group: 'dark' },
] as const
// Canonical display text lives in the source-language catalog; IDs remain device keys.
export const THEME_OPTIONS = THEME_DEFINITIONS.map(theme => ({
  id: theme.id,
  nameKey: `theme_${theme.textKey}_name` as const,
  descriptionKey: `theme_${theme.textKey}_description` as const,
  name: themeMessages[`theme_${theme.textKey}_name`],
  description: themeMessages[`theme_${theme.textKey}_description`],
  group: themeMessages[`group_${theme.group}`],
}))
export type StoryForgeTheme = typeof THEME_OPTIONS[number]['id']

/** Device-only surface preferences; they never enter Work/World backups. */
const WORKSPACE_OPACITY_KEY = 'storyforge-workspace-opacity-v1'
const WORKSPACE_OPACITY_DEFAULTS: Partial<Record<StoryForgeTheme, number>> = {
  storyforge: 100, 'storyforge-copy': 100, 'river-mountains': 100, inkwash: 100, 'rain-study': 100, 'forest-dawn': 100, ember: 100,
  'warm-xuan-wenkai': 100, 'celadon-ink': 100, 'fountain-blue': 100, 'sepia-paper': 100,
  'jade-stones': 100, 'cinnabar-ink': 100, 'qinglan-lake': 100,
}
export const MIN_WORKSPACE_OPACITY = 0

export function supportsThemeWorkspaceOpacity(theme: StoryForgeTheme) {
  return WORKSPACE_OPACITY_DEFAULTS[theme] !== undefined
}

function readWorkspaceOpacityPreferences(): Partial<Record<StoryForgeTheme, number>> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(WORKSPACE_OPACITY_KEY) ?? '{}')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
    const values: Partial<Record<StoryForgeTheme, number>> = {}
    for (const theme of THEME_OPTIONS) {
      const value = (saved as Record<string, unknown>)[theme.id]
      if (supportsThemeWorkspaceOpacity(theme.id) && typeof value === 'number' && Number.isFinite(value)) {
        values[theme.id] = Math.max(MIN_WORKSPACE_OPACITY, Math.min(100, Math.round(value)))
      }
    }
    return values
  } catch { return {} }
}

function restoreWorkspaceOpacity(theme: StoryForgeTheme) {
  if (!supportsThemeWorkspaceOpacity(theme)) {
    document.documentElement.removeAttribute('data-workspace-opacity')
    document.documentElement.removeAttribute('data-workspace-ink')
    document.documentElement.style.removeProperty('--workspace-panel-opacity')
    return
  }
  const value = readWorkspaceOpacityPreferences()[theme] ?? WORKSPACE_OPACITY_DEFAULTS[theme]!
  applyWorkspaceOpacityStyles(theme, value)
}

function applyWorkspaceOpacityStyles(theme: StoryForgeTheme, value: number) {
  document.documentElement.setAttribute('data-workspace-opacity', String(value))
  document.documentElement.style.setProperty('--workspace-panel-opacity', `${value}%`)
  if ((theme === 'storyforge' || theme === 'storyforge-copy' || theme === 'river-mountains' || theme === 'forest-dawn') && value < 50) document.documentElement.setAttribute('data-workspace-ink', 'light')
  else document.documentElement.removeAttribute('data-workspace-ink')
}

export function getThemeWorkspaceOpacity(): number {
  const current = getStoryForgeTheme()
  const value = document.documentElement.getAttribute('data-workspace-opacity')
  return value === null ? WORKSPACE_OPACITY_DEFAULTS[current] ?? 100 : Number(value)
}

export function setThemeWorkspaceOpacity(value: number | null) {
  const theme = getStoryForgeTheme()
  if (!supportsThemeWorkspaceOpacity(theme) || (value !== null && !Number.isFinite(value))) return
  const preferences = readWorkspaceOpacityPreferences()
  const next = value === null ? WORKSPACE_OPACITY_DEFAULTS[theme]! : Math.max(MIN_WORKSPACE_OPACITY, Math.min(100, Math.round(value)))
  if (value === null) delete preferences[theme]
  else preferences[theme] = next
  try {
    if (Object.keys(preferences).length) localStorage.setItem(WORKSPACE_OPACITY_KEY, JSON.stringify(preferences))
    else localStorage.removeItem(WORKSPACE_OPACITY_KEY)
  } catch { /* Keep the live control usable when device storage is unavailable. */ }
  applyWorkspaceOpacityStyles(theme, next)
  window.dispatchEvent(new Event('workspaceopacitychange'))
}

export function subscribeThemeWorkspaceOpacity(onChange: () => void) {
  window.addEventListener('themechange', onChange)
  window.addEventListener('workspaceopacitychange', onChange)
  return () => {
    window.removeEventListener('themechange', onChange)
    window.removeEventListener('workspaceopacitychange', onChange)
  }
}

export function resolveStoryForgeTheme(savedTheme: string | null): StoryForgeTheme {
  // Retired brush theme: keep existing devices on the requested standard green theme.
  if (savedTheme === 'warm-xuan') return 'storyforge'
  return THEME_OPTIONS.find(theme => theme.id === savedTheme)?.id ?? DEFAULT_THEME
}
export function applyStoryForgeTheme(theme: StoryForgeTheme) {
  try { localStorage.setItem('storyforge-theme', theme) } catch { /* Appearance still works for this session. */ }
  document.documentElement.setAttribute('data-theme', theme)
  restoreWorkspaceOpacity(theme)
  window.dispatchEvent(new Event('themechange'))
}

export function getStoryForgeTheme(): StoryForgeTheme {
  return resolveStoryForgeTheme(document.documentElement.getAttribute('data-theme'))
}

export function subscribeStoryForgeTheme(onChange: () => void) {
  window.addEventListener('themechange', onChange)
  return () => window.removeEventListener('themechange', onChange)
}
