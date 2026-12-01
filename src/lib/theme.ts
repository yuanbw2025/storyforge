/** Device appearance only: never rewrite manuscripts or saved editor formatting. */
export const DEFAULT_THEME = 'ember' as const
export const THEME_OPTIONS = [
  {
    "id": "ember",
    "name": "熔炉余烬",
    "description": "深褐、余烬橙、暗金",
    "group": "深色"
  },
  {
    "id": "storyforge",
    "name": "青绿山水",
    "description": "旭日云海与青绿山峦，补全原画全景。",
    "group": "浅色"
  },
  {
    "id": "storyforge-copy",
    "name": "青绿山水 · 副本",
    "description": "青绿山水的独立设计副本。",
    "group": "浅色"
  },
  {
    "id": "river-mountains",
    "name": "碧水群山",
    "description": "写实群山与碧水长河，可调纸面底板。",
    "group": "浅色"
  },
  {
    "id": "inkwash",
    "name": "水墨远山",
    "description": "补全淡墨层山与湖岸，保留暖宣纸感。",
    "group": "浅色"
  },
  {
    "id": "rain-study",
    "name": "雨夜书斋",
    "description": "窗外雨夜、室内暖灯与深色木桌。",
    "group": "深色"
  },
  {
    "id": "forest-dawn",
    "name": "林间晨雾",
    "description": "林间溪流与清晨金光，可调纸面底板。",
    "group": "混合"
  },
  {
    "id": "warm-xuan-wenkai",
    "name": "暖宣文楷",
    "description": "霞鹜文楷 TC、暖白宣纸与淡墨山影。",
    "group": "浅色"
  },
  {
    "id": "celadon-ink",
    "name": "青瓷墨韵",
    "description": "青瓷纸色、松烟青墨与水色晕染。",
    "group": "浅色"
  },
  {
    "id": "fountain-blue",
    "name": "蓝黑钢笔",
    "description": "象牙纸、蓝黑墨水与笔洗墨晕。",
    "group": "浅色"
  },
  {
    "id": "sepia-paper",
    "name": "棕墨旧笺",
    "description": "浅麦色纸、胡桃棕墨与羽化墨痕。",
    "group": "浅色"
  },
  {
    "id": "jade-stones",
    "name": "青墨石径",
    "description": "青绿石径、水痕与轻盈泼墨。",
    "group": "浅色"
  },
  {
    "id": "cinnabar-ink",
    "name": "朱砂墨境",
    "description": "纸白墨山、朱砂花枝与湖面倒影。",
    "group": "浅色"
  },
  {
    "id": "qinglan-lake",
    "name": "青岚烟水",
    "description": "淡彩青山、浅碧湖水与薄雾。",
    "group": "浅色"
  },
  {
    "id": "mist",
    "name": "雾青桃陶",
    "description": "浅雾青与桃陶按钮",
    "group": "浅色"
  },
  {
    "id": "paper-ink",
    "name": "纸与墨",
    "description": "暖灰与素纸",
    "group": "浅色"
  },
  {
    "id": "apricot",
    "name": "暖杏书笺",
    "description": "奶油杏纸 / 淡陶粉 / 赤陶按钮",
    "group": "浅色"
  },
  {
    "id": "vellum",
    "name": "羊皮古卷",
    "description": "蜂蜜色羊皮纹理 / 棕墨正文 / 旧铜点缀",
    "group": "浅色"
  },
  {
    "id": "gilded",
    "name": "古卷鎏金",
    "description": "泛黄纸面与铁胆墨",
    "group": "浅色"
  },
  {
    "id": "verdant",
    "name": "青绿金笺",
    "description": "金色绢底 / 石青石绿山峦 / 深青按钮",
    "group": "浅色"
  },
  {
    "id": "silver-blue",
    "name": "银蓝书房",
    "description": "冷灰、银蓝与淡白纸面",
    "group": "浅色"
  },
  {
    "id": "dusk",
    "name": "暮紫星灯",
    "description": "淡紫暮色、暖白纸面与星灯金点缀。",
    "group": "浅色"
  },
  {
    "id": "starlight",
    "name": "星夜萤黄",
    "description": "深蓝黑外框 / 象牙白纸面 / 萤黄点睛",
    "group": "混合"
  },
  {
    "id": "starlight-dark",
    "name": "星夜萤黄 · 全暗版",
    "description": "深蓝灰正文 / 柔灰文字 / 低亮萤黄",
    "group": "深色"
  },
  {
    "id": "cosmic-glass",
    "name": "星穹 · 透光版",
    "description": "整体星空 / 透光导航与辅助面板 / 稳定深色正文",
    "group": "深色"
  }
] as const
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
