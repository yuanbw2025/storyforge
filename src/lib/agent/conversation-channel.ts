import Dexie from 'dexie'
import { db } from '../db/schema'
import type { AgentConversation, AgentEvent, AgentEventKind, WorkspaceScope, WorldOwnerScope } from '../types'
import { assertRecordInScope, readOwnedRows, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { resolveWorldAuthoringOwnershipV1 } from '../workspace/ownership'

export type AgentAuthorChannelScopeV1 = WorldOwnerScope & { workId?: number }
export const HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1 = 'history-keyword-author-drafts-v1'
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
async function assertWorldChannel(scope: AgentAuthorChannelScopeV1, purpose: string, worldGroupId: number | null) {
  if (isWorkAuthorChannelScopeV1(scope)) return
  if (purpose !== HISTORY_KEYWORD_DRAFT_CHANNEL_PURPOSE_V1) throw new Error('World 对话目前只开放历史关键词作者草稿。')
  await resolveWorldAuthoringOwnershipV1(scope, Dexie.currentTransaction ?? undefined)
  if (worldGroupId != null) {
    const group = await db.worldGroups.get(worldGroupId)
    if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) throw new Error('World 草稿对话分区越界。')
  }
}

// Original conversation owner/append writer, kept free of Master/registry
// initialization so domain draft channels can reuse it without a module cycle.
export async function getOrCreateAgentConversation(input: {
  projectId: number
  worldGroupId: number | null
  purpose: string
  title?: string
  scope?: AgentAuthorChannelScopeV1
}): Promise<AgentConversation> {
  const scope = input.scope ?? await resolveScope({ projectId: input.projectId })
  const purpose = input.purpose.trim()
  if (!purpose) throw new Error('Agent 对话必须声明稳定 purpose。')
  return db.transaction('rw', scopeTransactionTables(db.agentConversations, ...(isWorkAuthorChannelScopeV1(scope) ? [] : [db.worldGroups])), async () => {
    if (input.projectId !== scope.projectId) throw new Error('Agent 对话项目与 scope 不一致。')
    // Work adoption may own a Dexie.waitFor transaction. Preserve its original
    // await sequence; even an empty async World check can stall that caller.
    if (!isWorkAuthorChannelScopeV1(scope)) await assertWorldChannel(scope, purpose, input.worldGroupId)
    // React StrictMode and fast repeated clicks may request the same durable
    // conversation concurrently. Serialize the lookup/create pair so one
    // purpose cannot split into parallel ledgers.
    const rows = await channelOwned<AgentConversation>(scope, 'agentConversations')
    const current = rows
      .filter(row => (
        row.status === 'active'
        && (row.worldGroupId ?? null) === input.worldGroupId
        && row.purpose === purpose
      ))
      .sort((left, right) => right.updatedAt - left.updatedAt)[0]
    if (current) return current

    const now = Date.now()
    const row = stampChannel(scope, 'agentConversations', {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      purpose,
      title: input.title?.trim() || '创作对话',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }) as AgentConversation
    const id = await db.agentConversations.add(row) as number
    return { ...row, id }
  })
}

export async function readAgentEvents(conversationId: number, scope?: AgentAuthorChannelScopeV1): Promise<AgentEvent[]> {
  const conversation = await db.agentConversations.get(conversationId)
  if (!conversation) return []
  const resolved = scope ?? await resolveScope({ projectId: conversation.projectId })
  if (!isWorkAuthorChannelScopeV1(resolved)) await assertWorldChannel(resolved, conversation.purpose, conversation.worldGroupId ?? null)
  if (!await channelMatches(resolved, 'agentConversations', conversation)) return []
  const events = await db.agentEvents
    .where('conversationId')
    .equals(conversationId)
    .sortBy('sequence')
  const ownership = await Promise.all(events.map(event => (
    channelMatches(resolved, 'agentEvents', event)
  )))
  return events.filter((_, index) => ownership[index])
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
}): Promise<AgentEvent> {
  const scope = input.scope ?? await resolveScope({ projectId: input.projectId })
  const tables = isWorkAuthorChannelScopeV1(scope) ? [db.agentConversations, db.agentEvents] : scopeTransactionTables(db.agentConversations, db.agentEvents, db.worldGroups)
  return db.transaction('rw', tables, async () => {
    const conversation = await db.agentConversations.get(input.conversationId)
    if (!conversation || input.projectId !== scope.projectId || !await channelMatches(scope, 'agentConversations', conversation)) {
      throw new Error('Agent 对话不存在或不属于当前 scope。')
    }
    if (!isWorkAuthorChannelScopeV1(scope)) await assertWorldChannel(scope, conversation.purpose, conversation.worldGroupId ?? null)
    if (!isWorkAuthorChannelScopeV1(scope) && (input.kind !== 'message' || input.role !== 'user' || input.durableRunId != null)) {
      throw new Error('World 历史草稿仅保存作者消息，不接受模型候选或借用作品 Run。')
    }
    const candidates = await db.agentEvents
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
    const id = await db.agentEvents.add(event) as number
    await db.agentConversations.update(input.conversationId, {
      updatedAt: createdAt,
      ...(conversation.title === '创作对话' && input.role === 'user'
        ? { title: input.content.trim().slice(0, 40) || conversation.title }
        : {}),
    })
    return { ...event, id }
  })
}
