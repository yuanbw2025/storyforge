import type { Table, Transaction } from 'dexie'
import type { WorkspaceScope } from '../../types'
import type { AgentRunEventTypeV1, AgentRunEventPayloadByTypeV1 } from '../../types/agent-run'
import type { CodexRunOperationEffectV1 } from '../../types/codex'
import { parseAgentRunEventV1 } from './event-schema'
import { appendAgentRunEventWithSettlementInTransactionV1, appendPrivilegedAgentRunEventInTransactionV1,
  type AgentRunEventCommitRecordV1, type AgentRunSnapshotV1 } from './event-store'

export interface CodexRunOperationAuthorityV1 {
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>
  operationReceipt?: {
    tables: readonly Table[]
    record(transaction: Transaction, snapshot: AgentRunSnapshotV1, eventSequence: number, effect: CodexRunOperationEffectV1): Promise<void>
  }
}

export function codexRunEventV1<T extends AgentRunEventTypeV1>(
  snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T],
) {
  return parseAgentRunEventV1({ version: 1, runId: snapshot.run.id, projectId: snapshot.run.projectId,
    worldGroupId: snapshot.run.worldGroupId ?? null, generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash, sequence: snapshot.projection.lastSequence + 1,
    type, payload, createdAt: Date.now() })
}

export function codexRunCommitRecordV1(
  receipt: CodexRunOperationAuthorityV1['operationReceipt'], effect: CodexRunOperationEffectV1,
): AgentRunEventCommitRecordV1 | undefined {
  if (!receipt) return undefined
  return { tables: receipt.tables, write: (transaction, snapshot, event) => receipt.record(transaction, snapshot, event.sequence, effect) }
}

export async function cancelCodexRunInTransactionV1(input: CodexRunOperationAuthorityV1 & {
  transaction: Transaction; snapshot: AgentRunSnapshotV1; scope: WorkspaceScope; stepId: string; reason: string; draftHash?: string | null
}) {
  let { snapshot } = input
  const candidateHash = snapshot.projection.steps[input.stepId]?.candidateHash ?? null
  await input.assertCommitAuthority?.(input.transaction)
  if (snapshot.projection.state === 'awaiting_confirmation' && candidateHash) {
    snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, codexRunEventV1(snapshot, 'confirmation.recorded', {
      stepId: input.stepId, candidateHash, decision: 'reject',
    }))
  }
  const event = codexRunEventV1(snapshot, 'run.cancelled', { reason: input.reason })
  const ended = await appendAgentRunEventWithSettlementInTransactionV1({ snapshot, scope: input.scope, event })
  await input.operationReceipt?.record(input.transaction, ended, event.sequence, {
    kind: 'cancelled', candidateHash, draftHash: input.draftHash ?? null,
  })
  await input.assertCommitAuthority?.(input.transaction)
  return ended
}
