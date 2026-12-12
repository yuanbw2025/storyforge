import { readClientAccount } from '../account/client-account'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AtlasPaintPreview } from '../world-map/atlas/paint-preview'
import type { AtlasSymbolStyle } from '../world-map/atlas/symbols'
import type { AtlasViewStyle } from '../world-map/atlas/view-style'

export interface AtlasPaintTarget {
  worldNodeId: number
  expectedRevision: string
  style: AtlasViewStyle
  symbols: AtlasSymbolStyle
  geometry?: 'automatic' | 'saved-reference'
}

export interface AtlasPaintNode {
  ownerKey: string
  worldNodeId: number
  expectedRevision: string
}

type DraftSession = { channel: 'author' | 'mcp' }
interface DraftInput {
  candidateId: string
  ownerKey: string
  target: AtlasPaintTarget
  session: DraftSession
  art: AtlasPaintPreview
  oldArtHash: string | null
  expiresAt?: number
  sourceSha256?: string
  staleAtReceipt?: boolean
}
export interface AtlasPaintDraft extends DraftInput {
  candidateHash: string
  actor: string
}

export class AtlasPaintDraftConflict extends Error {
  constructor() { super('底图候选已变化或正在处理，请重新核对。') }
}

// The open author window owns these previews. Only adopted artwork enters the
// author view cache, and neither kind is part of the World or its backups.
const drafts = new Map<string, AtlasPaintDraft>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const consuming = new Set<string>()
const listeners = new Set<() => void>()
let revision = 0
const currentActor = () => readClientAccount()?.userId ?? 'local-author'

export const atlasPaintDraftRevision = () => revision
export function subscribeAtlasPaintDrafts(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function changed() {
  revision++
  for (const listener of listeners) listener()
}

export async function prepareAtlasPaintDraft(input: DraftInput): Promise<AtlasPaintDraft> {
  const { target, art, oldArtHash, sourceSha256 } = input
  const actor = currentActor()
  const candidateHash = await hashCanonicalValue({ target, art, oldArtHash, sourceSha256 })
  return { ...input, candidateHash, actor }
}

export function publishAtlasPaintDraft(draft: AtlasPaintDraft) {
  if (draft.actor !== currentActor() || drafts.has(draft.candidateId)) throw new AtlasPaintDraftConflict()
  drafts.set(draft.candidateId, draft)
  if (draft.expiresAt !== undefined) timers.set(draft.candidateId,
    setTimeout(() => discardAtlasPaintDraft(draft), Math.max(0, draft.expiresAt - Date.now())))
  changed()
}

export function readAtlasPaintDraft(candidateId: string) {
  const draft = drafts.get(candidateId)
  if (draft?.actor === currentActor() && (draft.expiresAt === undefined || draft.expiresAt > Date.now())) return draft
}

export function listAtlasPaintDrafts(ownerKey: string, target: AtlasPaintTarget) {
  return [...drafts.values()].filter(draft => draft.ownerKey === ownerKey && readAtlasPaintDraft(draft.candidateId)
    && draft.target.worldNodeId === target.worldNodeId && draft.target.expectedRevision === target.expectedRevision
    && draft.target.style === target.style && draft.target.symbols === target.symbols
    && (draft.target.geometry ?? 'automatic') === (target.geometry ?? 'automatic'))
}

export function countAtlasPaintDrafts(session: DraftSession) {
  return [...drafts.values()].filter(draft => draft.session === session && readAtlasPaintDraft(draft.candidateId)).length
}

function discardAtlasPaintDraft(draft: AtlasPaintDraft) {
  if (drafts.get(draft.candidateId) !== draft) return
  drafts.delete(draft.candidateId)
  clearTimeout(timers.get(draft.candidateId))
  timers.delete(draft.candidateId)
  changed()
}

export function clearAtlasPaintDrafts(session: DraftSession) {
  for (const draft of drafts.values()) if (draft.session === session) discardAtlasPaintDraft(draft)
}

export async function consumeAtlasPaintDraft<T>(draft: AtlasPaintDraft, commit: () => Promise<T>): Promise<T> {
  if (readAtlasPaintDraft(draft.candidateId) !== draft || consuming.has(draft.candidateId)) throw new AtlasPaintDraftConflict()
  consuming.add(draft.candidateId)
  try {
    const result = await commit()
    discardAtlasPaintDraft(draft)
    return result
  } finally {
    consuming.delete(draft.candidateId)
  }
}
