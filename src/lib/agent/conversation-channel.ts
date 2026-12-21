import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { AgentConversation, AgentEvent, AgentEventKind, WorkspaceScope, WorldOwnerScope } from '../types'
import { assertRecordInScope, readOwnedRows, readOwnedRowsInTransactionV1, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { resolveWorldAuthoringOwnershipV1 } from '../workspace/ownership'

export type AgentAuthorChannelScopeV1 = WorldOwnerScope & { workId?: number }
export const WORLD_HISTORY_MASTER_PURPOSE_V1 = 'world-history-master-v1'
export const HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1 = 'history-keyword-author-drafts-v1'
export const MASTER_AUTHOR_CONVERSATION_PURPOSE = 'master-authoring'

export interface AgentConversationWriteAuthorityV1 {
  expectedLastSequence?: number
  assertCommitAuthority(transaction: Transaction): Promise<void>
}
export function isWorkAuthorChannelScopeV1(scope: AgentAuthorChannelScopeV1): scope is WorkspaceScope {
  return scope.workId !== undefined
}
function channelOwned<T>(scope: AgentAuthorChannelScopeV1, table: string): Promise<T[]> {
  return isWorkAuthorChannelScopeV1(scope) ? readOwnedRows<T>(scope, table, { owner: 'work' }) : readOwnedRows<T>(scope, table, { owner: 'world' })
}
function channelMatches(scope: AgentAuthorChannelScopeV1, table: string, row: unknown) {
  return isWorkAuthorChannelScopeV1(scope) ? assertRecordInScope(scope, table, row, { owner: 'work' }) : assertRecordInScope(scope, table, row, { owner: 'world' })
}
function stampChannel<T>(scope: AgentAuthorChannelScopeV1, table: string, row: T): T {
  if (isWorkAuthorChannelScopeV1(scope)) {
    // Preserve the exact existing Work row shape; exclusive owner metadata is
    // additive and must not introduce a redundant worldId:null in old messages.
    const value = stampNewRecord(scope, table, row, { owner: 'work' })
    delete (value as Record<string, unknown>).worldId
    return value
  }
  return stampNewRecord(scope, table, row, { owner: 'world' })
}
function assertWorldChannel(scope: AgentAuthorChannelScopeV1, purpose: string, worldGroupId: number | null) {
  if (purpose !== HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1 && purpose !== WORLD_HISTORY_MASTER_PURPOSE_V1) throw new SfProjectCopyError("/source_8a01e3fba4c662e99deae8d5", 'World 对话只开放历史作者入口。')
  return resolveWorldAuthoringOwnershipV1({ projectId: scope.projectId, worldId: scope.worldId }, Dexie.currentTransaction ?? undefined).then(({ project }) => {
    if (project.enableMultiWorld && worldGroupId == null) throw new SfProjectCopyError("/source_81ad238a671f52255fa8c8e6", '请选择具体历史分区。')
    if (worldGroupId == null) return
    return db.worldGroups.get(worldGroupId).then(group => assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })).then(valid => {
      if (!valid) throw new SfProjectCopyError("/source_33be3b9a896d43299c41f3d5", 'World 历史对话分区越界。')
    })
  })
}

function findActiveConversation(rows: AgentConversation[], purpose: string, worldGroupId: number | null) {
  return rows.filter(row => row.status === 'active' && (row.worldGroupId ?? null) === worldGroupId && row.purpose === purpose)
    .sort((left, right) => right.updatedAt - left.updatedAt)[0]
}

function readChannelConversations(scope: AgentAuthorChannelScopeV1, transaction?: Transaction) {
  if (!transaction) return channelOwned<AgentConversation>(scope, 'agentConversations')
  if (!isWorkAuthorChannelScopeV1(scope)) throw new SfProjectCopyError('/source_3f55a79486ced5376953f60e', '原事务对话查询需要确定的作品作用域。')
  return readOwnedRowsInTransactionV1<AgentConversation>(transaction, scope, 'agentConversations', { owner: 'work' })
}

/** A read-only lookup uses the same active conversation and ownership as the writer. */
export async function readActiveAgentConversationV1(scope: AgentAuthorChannelScopeV1, purpose: string, worldGroupId: number | null, transaction?: Transaction) {
  if (!isWorkAuthorChannelScopeV1(scope)) await assertWorldChannel(scope, purpose, worldGroupId)
  const rows = await readChannelConversations(scope, transaction)
  return findActiveConversation(rows, purpose, worldGroupId)
}

// Original conversation owner/append writer, kept free of Master/registry
// initialization so domain draft channels can reuse it without a module cycle.
export async function getOrCreateAgentConversation(input: {
  projectId: number
  worldGroupId: number | null
  purpose: string
  title?: string
  scope?: AgentAuthorChannelScopeV1
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}, ownerTransaction?: Transaction): Promise<AgentConversation> {
  const scope = input.scope ?? await resolveScope({ projectId: input.projectId })
  const purpose = input.purpose.trim()
  if (!purpose) throw new SfProjectCopyError("/source_11c6be2e34803d06f690cf68", 'Agent 对话必须声明稳定 purpose。')
  const getOrCreate = async (transaction: Transaction) => {
    if (input.projectId !== scope.projectId) throw new SfProjectCopyError("/source_ad443cf88adc088193cc1e4a", 'Agent 对话项目与 scope 不一致。')
    // Work adoption may own a Dexie.waitFor transaction. Preserve its original
    // await sequence; even an empty async World check can stall that caller.
    if (!isWorkAuthorChannelScopeV1(scope)) await assertWorldChannel(scope, purpose, input.worldGroupId)
    // React StrictMode and fast repeated clicks may request the same durable
    // conversation concurrently. Serialize the lookup/create pair so one
    // purpose cannot split into parallel ledgers.
    const rows = await readChannelConversations(scope, ownerTransaction)
    const current = findActiveConversation(rows, purpose, input.worldGroupId)
    if (input.assertCommitAuthority) await input.assertCommitAuthority(transaction)
    if (current) return current

    const now = Date.now()
    const row = stampChannel(scope, 'agentConversations', {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      purpose,
      title: input.title?.trim() || getProjectCopy().text('/source_b814682299f027cf4a7fab74'),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }) as AgentConversation
    const conversations = ownerTransaction?.table<AgentConversation, number>(db.agentConversations.name) ?? db.agentConversations
    const id = await conversations.add(row) as number
    if (input.assertCommitAuthority) await input.assertCommitAuthority(transaction)
    return { ...row, id }
  }
  if (!ownerTransaction) return db.transaction('rw', scopeTransactionTables(db.agentConversations, ...(isWorkAuthorChannelScopeV1(scope) ? [] : [db.worldGroups])), getOrCreate)
  if (!input.scope || !isWorkAuthorChannelScopeV1(input.scope) || ownerTransaction.mode !== 'readwrite') {
    throw new SfProjectCopyError('/source_919d5613283f17ba14f609c2', '原事务建立对话需要作品作用域及读写权限。')
  }
  return getOrCreate(ownerTransaction)
}

export async function readAgentEvents(conversationId: number, scope?: AgentAuthorChannelScopeV1, transaction?: Transaction): Promise<AgentEvent[]> {
  if (transaction && (!scope || !isWorkAuthorChannelScopeV1(scope) || transaction.db !== db || !transaction.active)) {
    throw new SfProjectCopyError('/source_023819403cbe721ff479f46d', '原事务消息查询需要确定的作品作用域。')
  }
  const conversations = transaction?.table<AgentConversation, number>(db.agentConversations.name) ?? db.agentConversations
  const eventsTable = transaction?.table<AgentEvent, number>(db.agentEvents.name) ?? db.agentEvents
  const conversation = await conversations.get(conversationId)
  if (!conversation) return []
  const resolved = scope ?? await resolveScope({ projectId: conversation.projectId })
  if (!isWorkAuthorChannelScopeV1(resolved)) await assertWorldChannel(resolved, conversation.purpose, conversation.worldGroupId ?? null)
  if (!await channelMatches(resolved, 'agentConversations', conversation)) return []
  const events = await eventsTable
    .where('conversationId')
    .equals(conversationId)
    .sortBy('sequence')
  const ownership = await Promise.all(events.map(event => (
    channelMatches(resolved, 'agentEvents', event)
  )))
  return events.filter((_, index) => ownership[index])
}

/** Multiple authoring panels can open the same empty conversation together.
 * Recheck after acquiring its write transaction, including across tabs. */
export async function ensureAgentWelcomeV1(input: {
  projectId: number
  conversationId: number
  scope?: AgentAuthorChannelScopeV1
  content: string
  payload?: unknown
}): Promise<void> {
  const scope = input.scope ?? await resolveScope({ projectId: input.projectId })
  await db.transaction('rw', scopeTransactionTables(db.agentConversations, db.agentEvents, db.worldGroups), async () => {
    if ((await readAgentEvents(input.conversationId, scope)).length) return
    await appendAgentEvent({ ...input, scope, kind: 'message', role: 'assistant' })
  })
}

export async function appendAgentEvent(input: {
  projectId: number
  conversationId: number
  durableRunId?: number | null
  kind: AgentEventKind
  role?: AgentEvent['role']
  content: string
  payload?: unknown
  scope?: AgentAuthorChannelScopeV1
  authority?: AgentConversationWriteAuthorityV1
}, ownerTransaction?: Transaction): Promise<AgentEvent> {
  const scope = input.scope ?? await resolveScope({ projectId: input.projectId })
  const tables = isWorkAuthorChannelScopeV1(scope) && !input.authority ? [db.agentConversations, db.agentEvents]
    : scopeTransactionTables(db.agentConversations, db.agentEvents, db.worldGroups, ...((input.kind === 'candidate' || input.kind === 'confirmation' || input.durableRunId != null) ? [db.agentRuns] : []))
  const conversations = ownerTransaction?.table<AgentConversation, number>(db.agentConversations.name) ?? db.agentConversations
  const events = ownerTransaction?.table<AgentEvent, number>(db.agentEvents.name) ?? db.agentEvents
  const write = async (transaction: Transaction) => {
    if (input.authority) await input.authority.assertCommitAuthority(transaction)
    const conversation = await conversations.get(input.conversationId)
    if (!conversation || input.projectId !== scope.projectId || !await channelMatches(scope, 'agentConversations', conversation)) {
      throw new SfProjectCopyError("/source_519e23df3c7b3f015feafd5a", 'Agent 对话不存在或不属于当前 scope。')
    }
    if (!isWorkAuthorChannelScopeV1(scope)) await assertWorldChannel(scope, conversation.purpose, conversation.worldGroupId ?? null)
    if (!isWorkAuthorChannelScopeV1(scope) && conversation.purpose === HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1 && (input.kind !== 'message' || input.role !== 'user' || input.durableRunId != null)) {
      throw new SfProjectCopyError("/source_8bf3f38ca0ec72e695873fca", 'World 历史草稿仅保存作者消息，不接受模型候选或借用作品 Run。')
    }
    if (!isWorkAuthorChannelScopeV1(scope) && conversation.purpose === WORLD_HISTORY_MASTER_PURPOSE_V1) {
      const payloadRunId = input.payload && typeof input.payload === 'object' ? Reflect.get(input.payload, 'runId') : undefined
      const runId = input.durableRunId ?? (input.kind === 'confirmation' ? payloadRunId : undefined)
      if ((input.kind === 'candidate' || input.kind === 'confirmation') && runId == null) throw new SfProjectCopyError("/source_5571fe1707cf47241f48cc0c", 'World 历史候选及确认必须绑定原 Run。')
      if (runId != null) {
        const run = Number.isSafeInteger(runId) ? await db.agentRuns.get(runId) : undefined
        if (!run || !await channelMatches(scope, 'agentRuns', run) || run.conversationId !== input.conversationId
          || (run.worldGroupId ?? null) !== (conversation.worldGroupId ?? null)) throw new SfProjectCopyError("/source_e953afda9043242df471f553", 'World 历史消息与原 Run 身份不一致。')
      }
    }
    const candidates = await events
      .where('conversationId')
      .equals(input.conversationId)
      .toArray()
    // A long conversation can contain hundreds of direct-owner rows. Validate
    // them under one global Promise.all so the surrounding IndexedDB
    // transaction cannot auto-commit between synchronous ownership checks.
    const ownership = await Promise.all(candidates.map(event => (
      channelMatches(scope, 'agentEvents', event)
    )))
    const existing = candidates.filter((_, index) => ownership[index])
    const sequence = existing.reduce((max, event) => Math.max(max, event.sequence), 0) + 1
    if (input.authority?.expectedLastSequence !== undefined && input.authority.expectedLastSequence !== sequence - 1) {
      throw new SfProjectCopyError('/source_1be7f6fdf99f3a4c09b27b08', '创作会谈已变化，请重新核对。')
    }
    const createdAt = Date.now()
    const event = stampChannel(scope, 'agentEvents', {
      projectId: input.projectId,
      conversationId: input.conversationId,
      durableRunId: input.durableRunId ?? null,
      sequence,
      kind: input.kind,
      role: input.role,
      content: input.content,
      payload: JSON.stringify(input.payload ?? {}),
      createdAt,
    }) as AgentEvent
    const id = await events.add(event) as number
    await conversations.update(input.conversationId, {
      updatedAt: createdAt,
      ...(conversation.title === '创作对话' && input.role === 'user'
        ? { title: input.content.trim().slice(0, 40) || conversation.title }
        : {}),
    })
    if (input.authority) await input.authority.assertCommitAuthority(transaction)
    return { ...event, id }
  }
  if (!ownerTransaction) return db.transaction('rw', tables, write)
  if (!ownerTransaction.active) throw new SfProjectCopyError('/source_2fb15daa496a30406df2d8f2', '原会谈事务已提前结束。')
  if (!input.scope || !isWorkAuthorChannelScopeV1(input.scope) || input.authority
    || ownerTransaction.db !== db || ownerTransaction.mode !== 'readwrite'
    || tables.some(table => !ownerTransaction.storeNames.includes(table.name))) {
    throw new SfProjectCopyError('/source_e6e88b385e98e0019f0dd21a', '写入会谈需要包含原对话及消息的调用方事务。')
  }
  return await Dexie.Promise.resolve(write(ownerTransaction))
}
