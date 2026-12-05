import type { WorkspaceScope } from '../types/world-ownership'
import type { InspirationPromptConfigModuleV1 } from './prompt-config'

export type InspirationPromptTextDraftV1 = { baseTemplateHash: string; system: string | null; user: string | null }

export function inspirationDraftStorageKeyV1(scope: WorkspaceScope) {
  return `sf-inspiration-draft-v2-${scope.projectId}-${scope.worldId}:${scope.workId}`
}

function readDraftEnvelope(key: string): Record<string, unknown> {
  const value: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('灵感草稿无法完整读取，原数据保留')
  return value as Record<string, unknown>
}

function draftMap(envelope: Record<string, unknown>): Record<string, unknown> {
  const value = envelope.promptDrafts ?? {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('灵感模板草稿无法完整读取，原数据保留')
  return value as Record<string, unknown>
}

export function readInspirationPromptTextDraftV1(key: string, module: InspirationPromptConfigModuleV1): InspirationPromptTextDraftV1 | null {
  const value = draftMap(readDraftEnvelope(key))[module]
  if (value === undefined) return null
  const draft = value as InspirationPromptTextDraftV1
  if (!draft || typeof draft.baseTemplateHash !== 'string'
    || (draft.system !== null && typeof draft.system !== 'string')
    || (draft.user !== null && typeof draft.user !== 'string')) throw new Error('灵感模板草稿无法完整读取，原数据保留')
  return draft
}

export function writeInspirationPromptTextDraftV1(key: string, module: InspirationPromptConfigModuleV1, draft: InspirationPromptTextDraftV1 | null) {
  const envelope = readDraftEnvelope(key), drafts = { ...draftMap(envelope) }
  if (draft) drafts[module] = draft
  else delete drafts[module]
  localStorage.setItem(key, JSON.stringify({ ...envelope, promptDrafts: drafts }))
}
