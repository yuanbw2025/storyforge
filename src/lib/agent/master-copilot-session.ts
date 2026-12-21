import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { WorkspaceScope } from '../types'
import { CandidateDraftSyncErrorV1, flushCandidateDraftV1, flushCandidateDraftsV1 } from './candidate-draft-coordinator'

export const MASTER_COPILOT_SYNC_EVENT = 'storyforge:master-copilot-sync-v1'
const MASTER_COPILOT_SCOPE_OWNERS = new Map<string, { owner: symbol; stop?: { token: string; controller: AbortController; runId?: number } }>()

/** Ephemeral view state only; the existing candidate queue owns all saves. */
export interface VisibleMasterCandidateDraftV1 {
  rawValue: string
  error?: string
  status: 'saving' | 'blocked' | 'failed' | 'discarding'
}
const visibleCandidateDrafts = new Map<string, VisibleMasterCandidateDraftV1>()

export const readVisibleCandidateDraft = (key: string) => visibleCandidateDrafts.get(key)
export const isMasterCopilotScopeBusy = (scopeKey: string) => MASTER_COPILOT_SCOPE_OWNERS.has(scopeKey)

function flushVisibleCandidateDrafts(): void {
  void Promise.allSettled([...visibleCandidateDrafts.keys()].map(key => flushCandidateDraftV1(key)))
}

function protectVisibleCandidateDrafts(event: BeforeUnloadEvent): void {
  if (!visibleCandidateDrafts.size) return
  flushVisibleCandidateDrafts()
  event.preventDefault()
  event.returnValue = ''
}

export function setVisibleCandidateDraft(key: string, draft?: VisibleMasterCandidateDraftV1): void {
  const hadDrafts = visibleCandidateDrafts.size > 0
  if (draft) visibleCandidateDrafts.set(key, draft)
  else visibleCandidateDrafts.delete(key)
  if (typeof window === 'undefined' || hadDrafts === (visibleCandidateDrafts.size > 0)) return
  // Keep protecting visible edits even after a candidate tab or panel unmounts.
  if (visibleCandidateDrafts.size) {
    window.addEventListener('beforeunload', protectVisibleCandidateDrafts)
    window.addEventListener('pagehide', flushVisibleCandidateDrafts)
  } else {
    window.removeEventListener('beforeunload', protectVisibleCandidateDrafts)
    window.removeEventListener('pagehide', flushVisibleCandidateDrafts)
  }
}

export interface MasterCopilotSyncDetail {
  scopeKey: string
  busy: boolean
}

export function notifyMasterCopilotSync(scopeKey: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<MasterCopilotSyncDetail>(MASTER_COPILOT_SYNC_EVENT, {
    detail: {
      scopeKey,
      busy: MASTER_COPILOT_SCOPE_OWNERS.has(scopeKey),
    },
  }))
}

export function claimMasterCopilotScope(scopeKey: string): symbol | null {
  if (MASTER_COPILOT_SCOPE_OWNERS.has(scopeKey)) return null
  const owner = Symbol(scopeKey)
  MASTER_COPILOT_SCOPE_OWNERS.set(scopeKey, { owner })
  notifyMasterCopilotSync(scopeKey)
  return owner
}

export function releaseMasterCopilotScope(scopeKey: string, owner: symbol): void {
  if (MASTER_COPILOT_SCOPE_OWNERS.get(scopeKey)?.owner !== owner) return
  MASTER_COPILOT_SCOPE_OWNERS.delete(scopeKey)
  notifyMasterCopilotSync(scopeKey)
}

export function bindMasterCopilotStopV1(scopeKey: string, owner: symbol, controller: AbortController, runId?: number): void {
  const active = MASTER_COPILOT_SCOPE_OWNERS.get(scopeKey)
  if (active?.owner !== owner) return
  if (active.stop?.controller === controller) active.stop.runId ??= runId
  else active.stop = { token: crypto.randomUUID(), controller, runId }
}

export function masterCopilotStopTokenV1(scopeKey: string, runId?: number) {
  const stop = MASTER_COPILOT_SCOPE_OWNERS.get(scopeKey)?.stop
  return stop && !stop.controller.signal.aborted && (runId === undefined || stop.runId === runId) ? stop.token : undefined
}

class AuthorRequestedMasterStop extends ProjectCopyAbortError {
  constructor(readonly operationFingerprint: string) {
    super(new ProjectCopyText('/source_29b43d1f3e450c45369e5e32', 'The author stopped the native task.'))
  }
}

export function readMasterCopilotStopFingerprintV1(signal?: AbortSignal) {
  return signal?.reason instanceof AuthorRequestedMasterStop ? signal.reason.operationFingerprint : undefined
}

export function stopMasterCopilotV1(scopeKey: string, token: string, operationFingerprint?: string): boolean {
  const stop = MASTER_COPILOT_SCOPE_OWNERS.get(scopeKey)?.stop
  if (!stop || stop.token !== token || stop.controller.signal.aborted) return false
  stop.controller.abort(operationFingerprint ? new AuthorRequestedMasterStop(operationFingerprint) : undefined)
  return true
}

export function masterCopilotAuthorScopeKeyV1(scope: { projectId?: number; worldId?: number | null; workId?: number | null },
  worldGroupId: number | null, worldHistory = false,
) {
  return `${worldHistory ? 'world-history' : 'work'}:${scope.projectId}:${scope.worldId ?? 'unresolved'}:${scope.workId ?? 'unresolved'}:${worldGroupId ?? 'global'}`
}

export function masterCopilotWorkScopeKeyV1(scope: WorkspaceScope, worldGroupId: number | null) {
  return masterCopilotAuthorScopeKeyV1(scope, worldGroupId)
}

export async function withSavedMasterCopilotV1<T>(scope: WorkspaceScope, worldGroupId: number | null, run: (
  assertDraftSaved: (conversationId: number, eventId: number) => void,
) => Promise<T>): Promise<T> {
  const scopeKey = masterCopilotWorkScopeKeyV1(scope, worldGroupId)
  const owner = claimMasterCopilotScope(scopeKey)
  if (!owner) throw new ProjectCopyError('/source_f864b7850406cd8de7c65a82', '当前创作对话正在执行，请先完成该操作。')
  try {
    await flushCandidateDraftsV1(scopeKey + ':conversation:')
    return await run((conversationId, eventId) => {
      const key = `${scopeKey}:conversation:${conversationId}:candidate:${eventId}`
      const visible = visibleCandidateDrafts.get(key)
      if (visible) throw new CandidateDraftSyncErrorV1(key, visible.error ?? getProjectCopy().text('/source_da431126b8fe89c63d3539eb'))
    })
  } finally {
    releaseMasterCopilotScope(scopeKey, owner)
  }
}
