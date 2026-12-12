import { createContext } from 'react'
import type { LocalSaveIdentityV1 } from '../authoring/local-save-evidence'
import type { WorkspaceScope } from '../types'

export const MarkdownProjectScope = createContext<WorkspaceScope | null>(null)
export type MarkdownSourceMode = 'reading' | 'source'

interface MountedMarkdownSource {
  id: string
  scope: WorkspaceScope
  element: HTMLElement
  label: string
  field?: LocalSaveIdentityV1
  value: string
  mode: MarkdownSourceMode
  setMode: (mode: MarkdownSourceMode) => void
}

const sources = new Set<MountedMarkdownSource>()

export function registerMountedMarkdownSource(source: MountedMarkdownSource) {
  sources.add(source)
  return () => { sources.delete(source) }
}

export function listMountedMarkdownSources(scope: WorkspaceScope) {
  return [...sources].filter(({ scope: owner, element }) => (
    owner.projectId === scope.projectId && owner.worldId === scope.worldId && owner.workId === scope.workId
    && element.isConnected && !element.closest('details:not([open]), dialog:not([open]), [hidden], [aria-hidden="true"], [inert]')
    && element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible'
  ))
}
