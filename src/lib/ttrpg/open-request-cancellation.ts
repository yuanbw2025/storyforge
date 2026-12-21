import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { readTtrpgOpenImportedCallOwnerV1 } from './open-run-portability'
/** A human can cancel a genuinely un-dispatched request; its counted slot is retained. */
import type { Transaction } from 'dexie'
import type { WorkspaceScope } from '../types'
import { assertInstanceBinding } from '../product/runtime-instances'
import { readProductRuntimeState, readProductRuntimeStateVersion } from '../product/runtime-core'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { finishTtrpgOpenModelCallV1 } from './runtime-commands'
import { appendAgentRunEventV1, readInstanceAgentRunV1, AgentRunStoreError } from '../agent/run/event-store'
import { TtrpgOpenReadConflictV1 } from './open-read-conflict'
export interface TtrpgOpenDeskAuthorityV1 {
  assertCurrentCommit?: import('./runtime-commands').FormalTtrpgCommandEnvelope['assertCurrentCommit']
  assertRunCommit?: (transaction?: Transaction) => Promise<void>
  assertDispatchAuthority?: () => Promise<void>
}
type PreparedCancellationInputV1 = TtrpgOpenDeskAuthorityV1 & {
  scope: WorkspaceScope; sessionId: number; viewerKey: string; runId: number; requestKey: string
  expectedHead?: { sequence: number; stateHash: string }
}
export async function cancelTtrpgOpenPreparedRequestV1(input: PreparedCancellationInputV1) {
  return cancelPrepared(input, false)
}
/** Common requests save the call receipt, then the window close, then the local Run terminal receipt. */
export async function cancelTtrpgOpenCommonOraclePreparedCallV1(input: PreparedCancellationInputV1) {
  return cancelPrepared(input, true)
}
async function cancelPrepared(input: PreparedCancellationInputV1, common: boolean) {
  await assertInstanceBinding(input.sessionId, input.scope)
  const runtime = parseTtrpgRuntimeStateV2((await readProductRuntimeState(input.sessionId)).ttrpg), call = runtime?.openRun?.coordination.calls.find(c => c.requestKey === input.requestKey)
  if (!call || call.status !== 'prepared' && !(call.status === 'failed' && call.terminalReason === 'cancelled-before-dispatch' && !call.dispatchRef)) throw new SfProjectCopyError("/source_da0d038ab7cf8d374f4800d6", '只能取消确实尚未发送的请求；已发送或未知结果必须核对原请求')
  if (Boolean(call.commonOracle) !== common) throw new SfProjectCopyError("/source_8e311dddb9f4a134c6f99b4d", '共同事实取消须按其原本地 Run 和窗口顺序结束，其他请求不能借用')
  const currentRun = await readInstanceAgentRunV1(input.scope, input.runId)
  if (common && currentRun.run.portableRuntimeOriginJson !== undefined) throw new SfProjectCopyError("/source_f3a45c9f477aaf8536dcda34", '导入的共同事实原请求不能恢复本地取消执行权')
  const imported = currentRun.run.portableRuntimeOriginJson !== undefined ? await readTtrpgOpenImportedCallOwnerV1(input) : null
  if (currentRun.run.contractHash !== call.runContractHash && !imported) throw new SfProjectCopyError("/source_5b9824cc36e8f2bb373eb57d", '取消需要原始请求的准确运行证明')
  const version = await readProductRuntimeStateVersion(input.sessionId)
  if (input.expectedHead && (version.sequence !== input.expectedHead.sequence || version.stateHash !== input.expectedHead.stateHash))
    throw new TtrpgOpenReadConflictV1(new ProjectCopyText('/source_1f06174e1ac1795cbc0282a0', '确认后进度已变化，请重新读取'))
  const event = await finishTtrpgOpenModelCallV1({ ...input, commandId: 'human-cancel-prepared', baseSequence: version.sequence, baseStateHash: version.stateHash,
    status: 'failed', responseArtifactHash: null, usage: { source: 'unknown', inputTokens: 0, outputTokens: 0, actualCostUsd: 0 }, terminalReason: 'cancelled-before-dispatch' })
  if (common) return event
  for (let attempt = 0; attempt < 12; attempt++) {
    const snapshot = await readInstanceAgentRunV1(input.scope, input.runId)
    if (snapshot.run.productRuntimeSessionId !== input.sessionId || (snapshot.run.contractHash !== call.runContractHash && snapshot.run.contractHash !== imported?.evidence.run.contractHash)) throw new SfProjectCopyError("/source_c11bd19735124d787f075c85", '取消回执不属于原运行实例')
    if (snapshot.projection.state === 'cancelled' || snapshot.projection.state === 'failed') return event
    if (snapshot.projection.state === 'completed') throw new SfProjectCopyError("/source_e889f49c99b379f995a5085a", '已完成的运行不能改写成未发送取消')
    try {
      await appendAgentRunEventV1({ scope: input.scope, productRuntimeSessionId: input.sessionId, runId: input.runId, type: 'run.cancelled',
        payload: { reason: `human-cancelled-before-dispatch:${runtime!.sessionKey}:${event.sequence}` },
        expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: input.assertRunCommit })
      return event
    } catch (error) { if (!(error instanceof AgentRunStoreError && error.code === 'sequence_conflict')) throw error }
  }
  throw new SfProjectCopyError("/source_983c2f76a357b4a68c45896c", '请求已取消，运行回执仍需补齐；不会重新发送')
}
