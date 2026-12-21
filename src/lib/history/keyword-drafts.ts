import { getProjectCopy } from '../../i18n/project-copy-browser'
import { HistoryGuardErrorV1 } from './guard-errors'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { AgentConversation, AgentEvent } from '../types'
import { historyAuthorRecordV1, copyHistoryAuthorOriginV1, copyHistoryAuthorSelectionV1, KEYWORD_CATEGORY_LABELS, type HistoricalKeywordCategory } from '../types/history'
import { createPortableResourceUidV1, isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { scopeTransactionTables, readOwnedRows } from '../workspace/scope'
import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents, isWorkAuthorChannelScopeV1, HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1, type AgentAuthorChannelScopeV1 } from '../agent/conversation-channel'
import { assertHistoryDraftScopeV1 } from './authoring-scope'

const PURPOSE = HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1
const resourceKind = () => REGISTRY_BY_NAME.get('historicalKeywords')!.resourceIdentity!.resourceKind
export interface HistoryKeywordDraftV1 {
  draftId: string
  keyword: string
  category: HistoricalKeywordCategory
  era: string
  customTimeRange: string
  location: string
  description: string
  conceptNote: string
  aiBrainstorm?: string
  selected: boolean
  deleted: boolean
}
export interface HistoryKeywordDraftSetV1 { version: 1; drafts: HistoryKeywordDraftV1[] }
export interface HistoryKeywordDraftScopeV1 { scope: AgentAuthorChannelScopeV1; worldGroupId: number | null }
export interface HistoryKeywordDraftReadV1 { revision: number | null; value: HistoryKeywordDraftSetV1 }
export interface HistoryKeywordDraftAuthorityV1 {
  assertCommitAuthority(transaction: Transaction): Promise<void>
  operationFingerprint: string
}

type HistoryDraftConflict =
  | [reason: 'revision', kind: 'draftConcurrentUpdate' | 'draftCreationChanged']
  | [reason: 'same-name', kind: 'draftCreationDuplicateName']
  | [reason: 'identity', kind: 'draftCreationOwner']
  | [reason: 'formal-edit', kind: 'draftCreationAlreadySaved']

export class HistoryKeywordDraftConflictV1 extends HistoryGuardErrorV1 {
  readonly reason: HistoryDraftConflict[0]
  constructor(...[reason, kind]: HistoryDraftConflict) {
    super(kind)
    this.reason = reason
  }
}

export function createHistoryKeywordDraftV1(keyword = ''): HistoryKeywordDraftV1 {
  return { draftId: createPortableResourceUidV1(resourceKind()), keyword, category: 'technology', era: 'custom', customTimeRange: '', location: '', description: '', conceptNote: '', aiBrainstorm: '', selected: false, deleted: false }
}
export function copyHistoryKeywordDraftSetV1(value: unknown): HistoryKeywordDraftSetV1 {
  const root = historyAuthorRecordV1(value, ['version', 'drafts'], { key: 'keywordDraftSet' })
  if (root.version !== 1 || !Array.isArray(root.drafts)) throw new HistoryGuardErrorV1('draftSetVersion')
  const seen = new Set<string>()
  const drafts = root.drafts.map(value => {
    const row = historyAuthorRecordV1(value, ['draftId', 'keyword', 'category', 'era', 'customTimeRange', 'location', 'description', 'conceptNote', 'aiBrainstorm', 'selected', 'deleted'], { key: 'keywordDraft' })
    if (!isPortableResourceUidV1(row.draftId, resourceKind()) || seen.has(row.draftId) || row.draftId !== row.draftId.trim()) throw new HistoryGuardErrorV1('draftIdentity')
    if (typeof row.category !== 'string' || !Object.prototype.hasOwnProperty.call(KEYWORD_CATEGORY_LABELS, row.category)) throw new HistoryGuardErrorV1('draftCategory')
    if (['keyword', 'era', 'customTimeRange', 'location', 'description', 'conceptNote'].some(key => typeof row[key] !== 'string')
      || row.aiBrainstorm !== undefined && typeof row.aiBrainstorm !== 'string'
      || typeof row.selected !== 'boolean' || typeof row.deleted !== 'boolean' || row.deleted && row.selected) throw new HistoryGuardErrorV1('draftTextState')
    seen.add(row.draftId)
    return { ...row } as unknown as HistoryKeywordDraftV1
  })
  return { version: 1, drafts }
}
/** Cancellation changes membership, never another draft's text or a formal row. */
export function selectHistoryKeywordDraftV1(value: HistoryKeywordDraftSetV1, draftId: string, selected: boolean): HistoryKeywordDraftSetV1 {
  const set = copyHistoryKeywordDraftSetV1(value), draft = set.drafts.find(row => row.draftId === draftId)
  if (!draft || draft.deleted) throw new HistoryGuardErrorV1('draftSelectMissing')
  draft.selected = selected
  return set
}
export function deleteHistoryKeywordDraftV1(value: HistoryKeywordDraftSetV1, draftId: string, deleted: boolean): HistoryKeywordDraftSetV1 {
  const set = copyHistoryKeywordDraftSetV1(value), draft = set.drafts.find(row => row.draftId === draftId)
  if (!draft) throw new HistoryGuardErrorV1('draftDeleteMissing')
  draft.deleted = deleted; draft.selected = false
  return set
}
function copyOrigin(input: HistoryKeywordDraftScopeV1): HistoryKeywordDraftScopeV1 {
  const origin = copyHistoryAuthorOriginV1({ version: 1, kind: isWorkAuthorChannelScopeV1(input.scope) ? 'work' : 'world', scope: input.scope })
  const selection = copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  if (selection.kind !== 'partition') throw new HistoryGuardErrorV1('draftPartitionRequired')
  return { scope: origin.scope, worldGroupId: selection.worldGroupId }
}
async function channel(input: HistoryKeywordDraftScopeV1) {
  await assertHistoryDraftScopeV1(input.scope, input.worldGroupId, Dexie.currentTransaction!)
  if (input.worldGroupId !== null) {
    const group = await db.worldGroups.get(input.worldGroupId)
    if (group?.projectId !== input.scope.projectId || group.worldId !== input.scope.worldId) throw new HistoryGuardErrorV1('draftPartitionForeign')
  }
  const rows = (await (isWorkAuthorChannelScopeV1(input.scope)
    ? readOwnedRows<AgentConversation>(input.scope, 'agentConversations', { owner: 'work' })
    : readOwnedRows<AgentConversation>(input.scope, 'agentConversations', { owner: 'world' })))
    .filter(row => row.status === 'active' && row.purpose === PURPOSE && (row.worldGroupId ?? null) === input.worldGroupId)
  if (rows.length > 1) throw new HistoryGuardErrorV1('draftRecordsNotUnique')
  return rows[0]
}
function lastState(events: AgentEvent[]): HistoryKeywordDraftReadV1 {
  const last = events[events.length - 1]
  if (!last) return { revision: null, value: { version: 1, drafts: [] } }
  const payload = JSON.parse(last.payload)
  if (last.kind !== 'message' || last.role !== 'user' || last.durableRunId != null || payload.type !== PURPOSE || payload.version !== 1) throw new HistoryGuardErrorV1('draftRecordMalformed')
  return { revision: last.id!, value: copyHistoryKeywordDraftSetV1(JSON.parse(last.content)) }
}
export const historyKeywordDraftTransactionTablesV1 = () => scopeTransactionTables(db.worldGroups, db.agentConversations, db.agentEvents)
/** Author-only messages in the existing registered container. No new table,
 * formal keyword, candidate adoption, model call or automatic Canon source. */
export async function readHistoryKeywordDraftsV1(input: HistoryKeywordDraftScopeV1): Promise<HistoryKeywordDraftReadV1> {
  input = copyOrigin(input)
  return db.transaction('r', historyKeywordDraftTransactionTablesV1(), async () => {
    const conversation = await channel(input)
    return lastState(conversation ? await readAgentEvents(conversation.id!, input.scope) : [])
  })
}

export async function readHistoryKeywordDraftOperationV1(input: HistoryKeywordDraftScopeV1, operationFingerprint: string) {
  const origin = copyOrigin(input)
  return db.transaction('r', historyKeywordDraftTransactionTablesV1(), async () => {
    const conversation = await channel(origin)
    if (!conversation?.id) return
    const matches = (await readAgentEvents(conversation.id, origin.scope)).flatMap(event => {
      const payload = JSON.parse(event.payload)
      return payload.operationFingerprint === operationFingerprint ? [{ event, payload }] : []
    })
    if (matches.length !== 1) return
    const { event, payload } = matches[0]
    const created = payload.created ?? []
    if (!Array.isArray(created) || created.some(id => !Number.isSafeInteger(id) || id < 1)) return
    return { ...lastState([event]), created: created as number[] }
  })
}

export async function saveHistoryKeywordDraftsV1(input: HistoryKeywordDraftScopeV1 & { expectedRevision: number | null; value: HistoryKeywordDraftSetV1;
  authority?: HistoryKeywordDraftAuthorityV1; createdKeywordIds?: number[] }): Promise<HistoryKeywordDraftReadV1> {
  const origin = copyOrigin(input), value = copyHistoryKeywordDraftSetV1(input.value), expected = input.expectedRevision
  if (expected !== null && (!Number.isSafeInteger(expected) || expected < 1)) throw new HistoryGuardErrorV1('draftSaveRevision')
  return db.transaction('rw', historyKeywordDraftTransactionTablesV1(), async transaction => {
    await input.authority?.assertCommitAuthority(transaction)
    let conversation = await channel(origin)
    const previous = lastState(conversation ? await readAgentEvents(conversation.id!, origin.scope) : [])
    if (previous.revision !== expected) throw new HistoryKeywordDraftConflictV1('revision', 'draftConcurrentUpdate')
    if (JSON.stringify(previous.value) === JSON.stringify(value)) return previous
    conversation ??= await getOrCreateAgentConversation({ projectId: origin.scope.projectId, scope: origin.scope, worldGroupId: origin.worldGroupId, purpose: PURPOSE, title: getProjectCopy().text('/source_b90096e1e807fdbb57aa690e') })
    const event = await appendAgentEvent({ projectId: origin.scope.projectId, scope: origin.scope, conversationId: conversation.id!, kind: 'message', role: 'user',
      content: JSON.stringify(value), payload: { type: PURPOSE, version: 1,
        ...(input.authority ? { operationFingerprint: input.authority.operationFingerprint, created: input.createdKeywordIds ?? [] } : {}) } })
    await input.authority?.assertCommitAuthority(transaction)
    return { revision: event.id!, value }
  })
}
