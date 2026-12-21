import { getProjectCopy } from '../../i18n/project-copy-browser'

type StudioView = 'confirm' | 'production' | 'review' | 'release'
export type PageMode = 'play' | 'production'

export const ADVENTURE_PAGE: Record<string, { label: string; mode: PageMode; studioView?: StudioView }> = {
  library: { get label() { return getProjectCopy().text('/source_6ab5652fbfff81843dc2bf57') }, mode: 'play' },
  vision: { get label() { return getProjectCopy().text('/source_d7bd687377a48355dbbb6926') }, mode: 'production', studioView: 'confirm' },
  systems: { get label() { return getProjectCopy().text('/source_1fa2d34fd604e87f8c0f14da') }, mode: 'production', studioView: 'confirm' },
  production: { get label() { return getProjectCopy().text('/source_ec4f5ed75dbb4999ee011c6c') }, mode: 'production', studioView: 'production' },
  map: { get label() { return getProjectCopy().text('/source_91aaf06885b8006009139da3') }, mode: 'production', studioView: 'production' },
  actions: { get label() { return getProjectCopy().text('/source_3abd7d43e08ff0fcde313c8a') }, mode: 'production', studioView: 'production' },
  quests: { get label() { return getProjectCopy().text('/source_71afec48f7eb4638c402b6bd') }, mode: 'production', studioView: 'production' },
  review: { get label() { return getProjectCopy().text('/source_2ee6b1b555b6058bff91bfdc') }, mode: 'production', studioView: 'review' },
  'media-all': { get label() { return getProjectCopy().text('/source_510ec32a3e89dce4aeef37a1') }, mode: 'production', studioView: 'review' },
  release: { get label() { return getProjectCopy().text('/source_644617290bd69c33dff723e5') }, mode: 'production', studioView: 'release' },
  play: { get label() { return getProjectCopy().text('/source_63659616a8117949d9b35659') }, mode: 'play' },
  playmap: { get label() { return getProjectCopy().text('/source_e0b21549b37a930e90df16de') }, mode: 'play' },
  history: { get label() { return getProjectCopy().text('/source_b99bfe596bb3b285467e94b5') }, mode: 'play' },
  runtime: { get label() { return getProjectCopy().text('/source_7cab2814af6027be3e6ad9ba') }, mode: 'play' },
}

export const ADVENTURE_AUTHOR_PAGES = Object.entries(ADVENTURE_PAGE)
  .filter(([, entry]) => entry.mode === 'production')

export function textGameAuthorSectionId(openWorld: boolean, page: string) {
  if (openWorld) return 'openworld-creator'
  return ADVENTURE_PAGE[page]?.mode === 'production' ? 'adventure-' + page : null
}
