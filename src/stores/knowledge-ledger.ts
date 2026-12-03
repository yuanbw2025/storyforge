import { create } from 'zustand'
import type { Chapter, Character, KnowledgeLedgerEntry } from '../lib/types'
import {
  confirmKnowledgeCandidate,
  createManualKnowledgeCandidate,
  listKnowledgeEvents,
  rejectKnowledgeCandidate,
  type ManualKnowledgeCandidateInput,
} from '../lib/knowledge-ledger/knowledge-ledger'
import {
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  type WorkspaceScopeLike,
} from '../lib/workspace/scope'

interface KnowledgeLedgerStore {
  events: KnowledgeLedgerEntry[]
  characters: Character[]
  chapters: Chapter[]
  loading: boolean
  load: (scope: WorkspaceScopeLike) => Promise<void>
  createManual: (scope: WorkspaceScopeLike, candidate: ManualKnowledgeCandidateInput) => Promise<boolean>
  confirmEvent: (scope: WorkspaceScopeLike, eventId: number) => Promise<boolean>
  rejectEvent: (scope: WorkspaceScopeLike, eventId: number) => Promise<boolean>
}

export const useKnowledgeLedgerStore = create<KnowledgeLedgerStore>((set, get) => ({
  events: [],
  characters: [],
  chapters: [],
  loading: false,
  load: async scopeInput => {
    set({ loading: true })
    try {
      const scope = await resolveReadScopeLike(scopeInput)
      const [events, characters, chapters] = await Promise.all([
        listKnowledgeEvents(scope),
        readOwnedRows<Character>(scope, 'characters', { owner: 'world' }),
        readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
      ])
      set({
        events,
        characters: characters.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN')),
        chapters: chapters.sort((a, b) => a.order - b.order || (a.id ?? 0) - (b.id ?? 0)),
      })
    } finally {
      set({ loading: false })
    }
  },
  createManual: async (scopeInput, input) => {
    const scope = await resolveScopeLike(scopeInput)
    const newEvent = await createManualKnowledgeCandidate(scope, input)
    await get().load(scope)
    return Boolean(newEvent)
  },
  confirmEvent: async (scopeInput, eventId) => {
    const scope = await resolveScopeLike(scopeInput)
    const confirmed = await confirmKnowledgeCandidate(eventId, scope)
    await get().load(scope)
    return confirmed
  },
  rejectEvent: async (scopeInput, eventId) => {
    const scope = await resolveScopeLike(scopeInput)
    const rejected = await rejectKnowledgeCandidate(eventId, scope)
    await get().load(scope)
    return rejected
  },
}))
