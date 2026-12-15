type StudioView = 'confirm' | 'production' | 'review' | 'release'
export type PageMode = 'play' | 'production'

export const ADVENTURE_PAGE: Record<string, { label: string; mode: PageMode; studioView?: StudioView }> = {
  library: { label: '作品与试玩', mode: 'play' },
  vision: { label: '产品定向', mode: 'production', studioView: 'confirm' },
  systems: { label: '玩法与资源', mode: 'production', studioView: 'confirm' },
  production: { label: '自动制作', mode: 'production', studioView: 'production' },
  map: { label: '地点与地图', mode: 'production', studioView: 'production' },
  actions: { label: '物品、能力与行动', mode: 'production', studioView: 'production' },
  quests: { label: '任务与结局', mode: 'production', studioView: 'production' },
  review: { label: '质量验收', mode: 'production', studioView: 'review' },
  'media-all': { label: '素材总览', mode: 'production', studioView: 'review' },
  release: { label: '发布与导出', mode: 'production', studioView: 'release' },
  play: { label: '开始冒险', mode: 'play' },
  playmap: { label: '探索地图', mode: 'play' },
  history: { label: '冒险与存档', mode: 'play' },
  runtime: { label: '制作与试玩', mode: 'play' },
}

export const ADVENTURE_AUTHOR_PAGES = Object.entries(ADVENTURE_PAGE)
  .filter(([, entry]) => entry.mode === 'production')

export function textGameAuthorSectionId(openWorld: boolean, page: string) {
  if (openWorld) return 'openworld-creator'
  return ADVENTURE_PAGE[page]?.mode === 'production' ? 'adventure-' + page : null
}
