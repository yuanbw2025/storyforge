import { ProjectCopyError } from '../../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { AgentRunEventPayloadByTypeV1, AgentRunEventTypeV1, WorkspaceScope } from '../../types'
import { appendAgentRunEventV1, type AgentRunSnapshotV1 } from './event-store'

export interface ImpactRegenerationAuthorityV1 {
  assertCommitAuthority(transaction?: Transaction): Promise<void>
  assertMayDispatch?(): Promise<void>
  onRunPrepared?(snapshot: AgentRunSnapshotV1): Promise<void>
  signal?: AbortSignal
  sourceRevision?: string
  reviewed?: { candidateHash: string; expectedLastSequence: number }
}

export function bindImpactRegenerationAppenderV1(scope: WorkspaceScope, authority?: ImpactRegenerationAuthorityV1) {
  return <T extends AgentRunEventTypeV1>(snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) =>
    appendAgentRunEventV1({ scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence,
      assertCommitAuthority: authority?.assertCommitAuthority })
}

export function assertReviewedImpactRegenerationV1(snapshot: AgentRunSnapshotV1, candidateHash: string, authority?: ImpactRegenerationAuthorityV1) {
  if (authority?.reviewed && (authority.reviewed.candidateHash !== candidateHash
    || authority.reviewed.expectedLastSequence !== snapshot.projection.lastSequence)) throw new ProjectCopyError('/source_4f32ad5bb7cd662aba00bcf1', '原影响重建候选或运行修订已变化。')
}
