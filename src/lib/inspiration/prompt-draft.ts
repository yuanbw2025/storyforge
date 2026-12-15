import { PromptUiError } from '../../i18n/prompt-ui-error'
import type { WorkspaceScope } from '../types/world-ownership'
import type { InspirationPromptConfigModuleV1 } from './prompt-config'

export type InspirationPromptTextDraftV1 = { baseTemplateHash: string; system: string | null; user: string | null }
export type InspirationPromptTextDraftChangeV1 =
  | { kind: 'edit'; fields: Partial<Pick<InspirationPromptTextDraftV1, 'system' | 'user'>> }
  | { kind: 'reuse' }
  | { kind: 'clear' }

export type InspirationPromptTextDraftReceiptV1 = {
  operationId: string
  workspaceUid: string
  module: InspirationPromptConfigModuleV1
  kind: InspirationPromptTextDraftChangeV1['kind']
  expectedRevision: string
  templateHash: string
  draftHash: string
  hasLocalDraft: boolean
}

const draftChangedEvent = 'storyforge-inspiration-prompt-draft-changed'

export function inspirationDraftStorageKeyV1(scope: WorkspaceScope) {
  return `sf-inspiration-draft-v2-${scope.projectId}-${scope.worldId}:${scope.workId}`
}

function readDraftEnvelope(key: string): Record<string, unknown> {
  const value: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PromptUiError('draftEnvelopeInvalid')
  return value as Record<string, unknown>
}

function draftMap(envelope: Record<string, unknown>): Record<string, unknown> {
  const value = envelope.promptDrafts ?? {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PromptUiError('promptDraftInvalid')
  return value as Record<string, unknown>
}

export function readInspirationPromptTextDraftV1(key: string, module: InspirationPromptConfigModuleV1): InspirationPromptTextDraftV1 | null {
  const value = draftMap(readDraftEnvelope(key))[module]
  if (value === undefined) return null
  const draft = value as InspirationPromptTextDraftV1
  if (!draft || typeof draft.baseTemplateHash !== 'string'
    || (draft.system !== null && typeof draft.system !== 'string')
    || (draft.user !== null && typeof draft.user !== 'string')) throw new PromptUiError('promptDraftInvalid')
  return draft
}

export function planInspirationPromptTextDraftV1(current: InspirationPromptTextDraftV1 | null, baseTemplateHash: string,
  change: InspirationPromptTextDraftChangeV1): InspirationPromptTextDraftV1 | null {
  if (change.kind === 'clear') return null
  if (change.kind === 'reuse') return current ? { ...current, baseTemplateHash } : null
  if (current && current.baseTemplateHash !== baseTemplateHash) throw new PromptUiError('unappliedDraft')
  return { baseTemplateHash, system: null, user: null, ...current, ...change.fields }
}

function draftReceipts(envelope: Record<string, unknown>): InspirationPromptTextDraftReceiptV1[] {
  const value = envelope.promptDraftReceipts
  return Array.isArray(value) ? value : []
}

export function readInspirationPromptTextDraftReceiptV1(key: string, workspaceUid: string, operationId: string) {
  return draftReceipts(readDraftEnvelope(key)).find(row => row?.operationId === operationId && row.workspaceUid === workspaceUid)
}

export function watchInspirationPromptTextDraftV1(key: string, onChange: () => void) {
  const local = (event: Event) => { if ((event as CustomEvent<string>).detail === key) onChange() }
  const remote = (event: StorageEvent) => { if (event.key === key) onChange() }
  window.addEventListener(draftChangedEvent, local)
  window.addEventListener('storage', remote)
  return () => {
    window.removeEventListener(draftChangedEvent, local)
    window.removeEventListener('storage', remote)
  }
}

export function writeInspirationPromptTextDraftV1(key: string, module: InspirationPromptConfigModuleV1, draft: InspirationPromptTextDraftV1 | null,
  receipt?: InspirationPromptTextDraftReceiptV1) {
  const envelope = readDraftEnvelope(key), drafts = { ...draftMap(envelope) }
  if (draft) drafts[module] = draft
  else delete drafts[module]
  const next = { ...envelope, promptDrafts: drafts }
  if (receipt) Object.assign(next, { promptDraftReceipts: [...draftReceipts(envelope).slice(-63), receipt] })
  localStorage.setItem(key, JSON.stringify(next))
  if (receipt) window.dispatchEvent(new CustomEvent(draftChangedEvent, { detail: key }))
}
