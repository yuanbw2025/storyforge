import { ADVENTURE_PAGE } from '../components/text-game/author-navigation'
import { getProjectCopy } from './project-copy-browser'

export function adventurePages(): typeof ADVENTURE_PAGE {
  const copy = getProjectCopy()
  const labels: Record<string, string> = {
    library: copy.text("/source_6ab5652fbfff81843dc2bf57"),
    vision: copy.text("/source_d7bd687377a48355dbbb6926"),
    systems: copy.text("/source_1fa2d34fd604e87f8c0f14da"),
    production: copy.text("/source_ec4f5ed75dbb4999ee011c6c"),
    map: copy.text("/source_91aaf06885b8006009139da3"),
    actions: copy.text("/source_3abd7d43e08ff0fcde313c8a"),
    quests: copy.text("/source_71afec48f7eb4638c402b6bd"),
    review: copy.text("/source_2ee6b1b555b6058bff91bfdc"),
    'media-all': copy.text("/source_510ec32a3e89dce4aeef37a1"),
    release: copy.text("/source_644617290bd69c33dff723e5"),
    play: copy.text("/source_63659616a8117949d9b35659"),
    playmap: copy.text("/source_e0b21549b37a930e90df16de"),
    history: copy.text("/source_b99bfe596bb3b285467e94b5"),
    runtime: copy.text("/source_7cab2814af6027be3e6ad9ba"),
  }
  return Object.fromEntries(Object.entries(ADVENTURE_PAGE).map(([id, page]) => [id, { ...page, label: labels[id] }]))
}
