import { create } from 'zustand'
import type { CultivationProgress, WorkspaceScope } from '../lib/types'
import { deleteCultivationProgressEvent } from '../lib/cultivation/progress'
import { readOwnedRows, resolveReadScopeLike, type WorkspaceScopeLike } from '../lib/workspace/scope'

interface CultivationProgressStore {
  events: CultivationProgress[]
  loading: boolean
  loadedScope: WorkspaceScope | null
  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  deleteEvent: (id: number) => Promise<void>
}

let loadRequest = 0

function sameScope(left: WorkspaceScope | null, right: WorkspaceScope) {
  return left?.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
}

export async function refreshCultivationProgressForScopeV1(scope: WorkspaceScope) {
  const state = useCultivationProgressStore.getState()
  if (!state.loading && sameScope(state.loadedScope, scope)) await state.loadAll(scope)
}

export const useCultivationProgressStore = create<CultivationProgressStore>((set, get) => ({
  events: [],
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput) => {
    const request = ++loadRequest
    set({ loading: true })
    try {
      const scope = await resolveReadScopeLike(scopeInput)
      const events = await readOwnedRows<CultivationProgress>(scope, 'cultivationProgress', { owner: 'work' })
      if (request === loadRequest) set({ events, loadedScope: scope })
    } finally {
      if (request === loadRequest) set({ loading: false })
    }
  },

  deleteEvent: async (id) => {
    const { events, loadedScope } = get()
    if (!loadedScope || !events.some(event => event.id === id)) return
    await deleteCultivationProgressEvent(loadedScope, id)
    await refreshCultivationProgressForScopeV1(loadedScope)
  },
}))
