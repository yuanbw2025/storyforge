import { ADVENTURE_PAGE } from '../components/text-game/author-navigation'

/** Snapshot the translated labels when this page list is requested. */
export function adventurePages(): typeof ADVENTURE_PAGE {
  return Object.fromEntries(Object.entries(ADVENTURE_PAGE).map(([id, page]) => [id, { ...page }]))
}
