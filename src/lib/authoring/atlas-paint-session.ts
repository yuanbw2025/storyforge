import { ProjectCopyDiagnosticError, ProjectCopyText } from '../../i18n/project-copy-value'
import { readClientAccount } from '../account/client-account'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AtlasLegacyPaintPreview, AtlasPaintPreview } from '../world-map/atlas/paint-preview'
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

export class AtlasPaintDraftConflict extends ProjectCopyDiagnosticError {
  constructor() { super(new ProjectCopyText('/source_138b02fefd45ceaa33ad6312', '底图候选已变化或正在处理，请重新核对。')) }
}

interface TemporaryAtlasPaintView {
  ownerKey: string
  target: AtlasPaintTarget
  actor: string
  art: AtlasLegacyPaintPreview
  artHash: string
  enabled: boolean
  operationId?: string
}

// The author window owns previews and the selected legacy artwork. Only the
// current legacy image is retained, outside the world and its backups.
let temporaryPaint: TemporaryAtlasPaintView | undefined
const drafts = new Map<string, AtlasPaintDraft>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const consuming = new Set<string>()
const listeners = new Set<() => void>()
let revision = 0
const currentActor = () => readClientAccount()?.userId ?? 'local-author'

export const atlasPaintSessionRevision = () => revision
export function subscribeAtlasPaintSession(listener: () => void) {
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

function sameAtlasTarget(left: AtlasPaintTarget, right: AtlasPaintTarget) {
  return left.worldNodeId === right.worldNodeId && left.expectedRevision === right.expectedRevision
    && left.style === right.style && left.symbols === right.symbols
    && (left.geometry ?? 'automatic') === (right.geometry ?? 'automatic')
}

export function listAtlasPaintDrafts(ownerKey: string, target: AtlasPaintTarget) {
  return [...drafts.values()].filter(draft => draft.ownerKey === ownerKey
    && sameAtlasTarget(draft.target, target) && readAtlasPaintDraft(draft.candidateId))
}

export function readTemporaryAtlasPaint(ownerKey: string, target: AtlasPaintTarget) {
  if (temporaryPaint?.actor === currentActor() && temporaryPaint.ownerKey === ownerKey
    && sameAtlasTarget(temporaryPaint.target, target)) return temporaryPaint
}

export function describeTemporaryAtlasPaint(view?: TemporaryAtlasPaintView) {
  if (view) return { artHash: view.artHash, terrainHash: view.art.geometryHash, packageVersion: 1, lifetime: 'author-window' as const }
}

export async function showTemporaryAtlasPaint(draft: AtlasPaintDraft, art: AtlasLegacyPaintPreview,
  assertCurrent: () => void | Promise<void>, operationId?: string) {
  const artHash = await hashCanonicalValue(art)
  await assertCurrent()
  if (readAtlasPaintDraft(draft.candidateId) !== draft) throw new AtlasPaintDraftConflict()
  temporaryPaint = { ownerKey: draft.ownerKey, target: draft.target, actor: draft.actor, art, artHash, enabled: true, operationId }
  changed()
}

export function setTemporaryAtlasPaintMode(view: TemporaryAtlasPaintView, enabled: boolean) {
  if (temporaryPaint !== view || view.actor !== currentActor()) return false
  if (view.enabled !== enabled) {
    temporaryPaint = { ...view, enabled }
    changed()
  }
  return true
}

export function clearTemporaryAtlasPaint(view?: TemporaryAtlasPaintView) {
  if (!view || temporaryPaint !== view || view.actor !== currentActor()) return false
  temporaryPaint = undefined
  changed()
  return true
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
