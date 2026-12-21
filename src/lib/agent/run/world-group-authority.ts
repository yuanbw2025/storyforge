import { ProjectCopyError } from '../../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import { chat, resolveRequestConfig, type ChatResult } from '../../ai/client'
import { db } from '../../db/schema'
import type { AgentRunRecord, AIConfig, ChatMessage } from '../../types'
import type { AgentRunSnapshotV1 } from './event-store'

export interface WorldGroupDecisionAuthorityV1 {
  lastSequence: number
  candidateHash?: string
  operationFingerprint?: string
  assertCommitAuthority(transaction?: Transaction): Promise<void>
}

export async function assertWorldGroupDecisionV1(snapshot: AgentRunSnapshotV1, stepId: string, authority?: WorldGroupDecisionAuthorityV1) {
  if (!authority) return
  if (snapshot.projection.lastSequence !== authority.lastSequence
    || authority.candidateHash !== undefined && snapshot.projection.steps[stepId]?.candidateHash !== authority.candidateHash) {
    throw new ProjectCopyError('/source_cafc3d71872d5520d6e1a3d8', '世界候选或任务已变化，请重新核对。')
  }
  await authority.assertCommitAuthority()
}

export async function assertWorldGroupRunWritingV1(transaction: Transaction, snapshot: AgentRunSnapshotV1) {
  const run = await transaction.table<AgentRunRecord, number>(db.agentRuns.name).get(snapshot.run.id)
  if (!run || run.status !== 'running' || run.lastSequence !== snapshot.projection.lastSequence
    || run.projectionHash !== snapshot.run.projectionHash) throw new ProjectCopyError('/source_e8ec5da83543ffa9389ca94d', '原世界采纳任务已推进，请重新核对。')
}

export interface WorldGroupModelControlV1 {
  signal?: AbortSignal
  beforeModelDispatch?: (config: AIConfig) => Promise<void>
  onRunPrepared?: (runId: number) => Promise<void>
}

export function sendWorldGroupModelRequestV1(input: WorldGroupModelControlV1 & { aiConfig: AIConfig; projectId: number },
  category: 'world-group.suggest' | 'world-group.expand', messages: ChatMessage[], result: ChatResult) {
  const meta = { category, projectId: input.projectId, configOverrides: { maxTokens: 0 }, contextOverflowPolicy: 'reject' as const,
    ...(input.beforeModelDispatch && { transportRetryPolicy: 'none' as const }) }
  const resolution = resolveRequestConfig(input.aiConfig, meta)
  if (input.beforeModelDispatch) result.beforeModelDispatch = () => input.beforeModelDispatch!(resolution.config)
  const options = category === 'world-group.expand' ? { responseFormat: 'json_object' as const } : undefined
  return chat(messages, input.aiConfig, meta, input.signal, result, options, resolution)
}
