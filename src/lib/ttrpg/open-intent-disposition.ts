import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import { rejectTtrpgOpenIntentCandidateCommandV1, type FormalTtrpgCommandEnvelope } from './runtime-commands'
import { readProductRuntimeStateVersion } from '../product/runtime-core'
/** Explicit human rejection keeps raw evidence and counted provider cost; it never re-sends. */
import { readProductRuntimeState } from '../product/runtime-core'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { readTtrpgOpenIntentCandidateV1 } from './open-intent-candidate'
import { verifyTtrpgOpenRuntimeCandidateEvidenceV1, type TtrpgOpenCandidateReadV1 } from './open-runtime-candidate'
import { appendAgentRunEventV1, readInstanceAgentRunV1, AgentRunStoreError } from '../agent/run/event-store'
import { TtrpgOpenReadConflictV1 } from './open-read-conflict'

type IntentRejectionInput = TtrpgOpenCandidateReadV1 & { candidateHash: string }
type IntentRejectionAuthority = {
  expectedHead: { sequence: number; stateHash: string }
  assertCurrent: NonNullable<FormalTtrpgCommandEnvelope['assertCurrentCommit']>
  assertRunCommit: (transaction?: Transaction) => Promise<void>
}

export async function readTtrpgOpenIntentRejectionV1(input: IntentRejectionInput) {
  const runtime = parseTtrpgRuntimeStateV2((await readProductRuntimeState(input.sessionId)).ttrpg)
  const call = runtime?.openRun?.coordination.calls.find(row => row.requestKey === input.requestKey)
  const rejected = call?.intentRejection
  if (!call || !rejected || rejected.candidateHash !== input.candidateHash || rejected.sourceRef.sessionKey !== runtime?.sessionKey) return undefined
  const event = await db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, rejected.sourceRef.sequence]).first()
  if (event?.type !== 'ttrpg.open.intent.rejected' || event.baseSequence == null || event.baseStateHash == null) return undefined
  const payload = JSON.parse(event.payloadJson)
  if (payload.viewerKey !== input.viewerKey || payload.requestKey !== input.requestKey || payload.candidateHash !== input.candidateHash) return undefined
  const candidate = await readTtrpgOpenIntentCandidateV1(input)
  if (!candidate || candidate.candidateHash !== input.candidateHash) return undefined
  const snapshot = await readInstanceAgentRunV1(input.scope, input.runId)
  const step = snapshot.projection.steps[call.stepId]
  if (!step || step.candidateHash !== input.candidateHash || step.confirmation === 'adopt') return undefined
  return { sessionId: input.sessionId, runId: input.runId, nativeRequestKey: call.requestKey, candidateHash: input.candidateHash,
    rawResponseHash: candidate.rawResponseHash, eventSequence: event.sequence, rejectionBaseSequence: event.baseSequence,
    rejectionBaseStateHash: event.baseStateHash, usage: call.usage,
    reconciled: step.confirmation === 'reject' && snapshot.projection.state === 'failed' }
}

export async function rejectTtrpgOpenIntentCandidateV1(input: IntentRejectionInput, authority?: IntentRejectionAuthority) {
  const candidate = await readTtrpgOpenIntentCandidateV1(input)
  if (!candidate || candidate.candidateHash !== input.candidateHash) throw new SfProjectCopyError("/source_ccd6438ca1a17f5cba081c4a", '不能拒绝不存在或已被替换的行动候选')
  const runtime = parseTtrpgRuntimeStateV2((await readProductRuntimeState(input.sessionId)).ttrpg), call = runtime?.openRun?.coordination.calls.find(c => c.requestKey === input.requestKey)
  if (!call || runtime!.openRun!.operations.some(o => o.intentEvidence?.runContractHash === call.runContractHash)) throw new SfProjectCopyError("/source_aea6f73e70a512acfbcbb909", '已进入规则确认的行动，请通过当前行动进行拒绝或撤销')
  const version = await readProductRuntimeStateVersion(input.sessionId)
  if (authority && (version.sequence !== authority.expectedHead.sequence || version.stateHash !== authority.expectedHead.stateHash))
    throw new TtrpgOpenReadConflictV1(new ProjectCopyText('/source_1f06174e1ac1795cbc0282a0', '确认后进度已变化，请重新读取'))
  await rejectTtrpgOpenIntentCandidateCommandV1({ ...input, commandId: 'intent-rejection', baseSequence: version.sequence,
    baseStateHash: version.stateHash, assertCurrentCommit: authority?.assertCurrent })
  await verifyTtrpgOpenRuntimeCandidateEvidenceV1(input)
  for (let attempt = 0; attempt < 12; attempt++) {
    const snapshot = await readInstanceAgentRunV1(input.scope, input.runId), step = snapshot.projection.steps[call.stepId]
    if (!step || step.candidateHash !== input.candidateHash || step.confirmation === 'adopt') throw new SfProjectCopyError("/source_9f624427e6b8d90c8c5e7c56", '候选已被确认或运行证据不一致')
    if (step.confirmation === 'reject' && snapshot.projection.state === 'failed') return
    try {
      if (!step.confirmation) await appendAgentRunEventV1({ scope: input.scope, productRuntimeSessionId: input.sessionId, runId: input.runId, type: 'confirmation.recorded',
        payload: { stepId: call.stepId, candidateHash: input.candidateHash, decision: 'reject' }, expectedLastSequence: snapshot.projection.lastSequence,
        assertCommitAuthority: authority?.assertRunCommit })
      else await appendAgentRunEventV1({ scope: input.scope, productRuntimeSessionId: input.sessionId, runId: input.runId, type: 'run.failed',
        payload: { code: 'human-rejected-open-intent', retryable: false }, expectedLastSequence: snapshot.projection.lastSequence,
        assertCommitAuthority: authority?.assertRunCommit })
    } catch (error) { if (!(error instanceof AgentRunStoreError && error.code === 'sequence_conflict')) throw error }
  }
  throw new SfProjectCopyError("/source_1320e966fe16b9418029e6be", '拒绝回执遇到持续竞争，请重新读取原候选')
}
