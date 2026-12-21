import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
/** Historical output belongs to its original human. Reading never restores an executable candidate. */
import { db } from '../db/schema'
import type { WorkspaceScope } from '../types'
import { assertInstanceBinding } from '../product/runtime-instances'
import { readProductRuntimeState, readProductRuntimeStateVersion } from '../product/runtime-core'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { parseTtrpgOpenModelCallV1, type TtrpgOpenModelCallV1 } from './open-model-calls'
import { readTtrpgSessionParticipantsV2 } from './participants'
import { assertTtrpgOpenAuthorizationCurrentV1, assertTtrpgOpenHumanHostV1, type TtrpgOpenAuthorizationV1 } from './open-authorization'
import { ttrpgOpenModelPurposeForSkillV1 } from './open-model-purpose'
import { readTtrpgOpenImportedCallOwnerV1, parseTtrpgOpenRunOriginV1 } from './open-run-portability'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { assertTtrpgOpenAgentEvidenceUnchangedV1, verifyTtrpgOpenModelCallEvidenceV1 } from './open-model-call-evidence'
import { TtrpgOpenReadConflictV1 } from './open-read-conflict'

/** Current human read authority is independent of permission to send another model request. */
function assertHistoricalReader(authorization: TtrpgOpenAuthorizationV1, call: TtrpgOpenModelCallV1, viewerKey: string) {
  if (call.skillId === 'prose.ttrpg-open-public-situation-propose' || call.skillId === 'prose.ttrpg-open-entity-propose') throw new SfProjectCopyError("/source_f0bea03b439480592ea6438b", '[ttrpg-imported-response] 共同局势历史需要独立定义审计，不能经旧回答入口转换或执行')
  const requester = authorization.seats.find(seat => seat.viewerKey === viewerKey)
  if (!requester || requester.controller === 'ai' || requester.assignmentState !== 'claimed') throw new SfProjectCopyError("/source_683f819d2d23979e64bc64c0", '[ttrpg-imported-response] 需要当前本人已认领的真人席位')
  if (ttrpgOpenModelPurposeForSkillV1(call.skillId).actorRole === 'gm') {
    assertTtrpgOpenHumanHostV1(authorization, viewerKey)
    if (call.skillId === 'prose.ttrpg-open-situation-propose' && requester.role !== 'gm') throw new SfProjectCopyError("/source_d5f870249d13f7d221a42e80", '局势私域历史只允许当前真人 GM 读取')
    if (call.actorKey !== 'gm') throw new SfProjectCopyError("/source_726aac1ee18f86a653266472", '[ttrpg-imported-response] 原回答的主持角色无效')
  } else {
    const actor = authorization.seats.find(seat => seat.actorKey === call.actorKey)
    if (!actor || !authorization.selectedActorKeys.includes(call.actorKey) || (requester.actorKey !== call.actorKey
      && (!['ai', 'hybrid'].includes(actor.controller) || !authorization.approvalBindings.some(binding => binding.companionActorKey === call.actorKey
        && binding.approverSeatKeys.includes(requester.seatKey))))) throw new SfProjectCopyError("/source_a46421d87726a5da6432391a", '[ttrpg-imported-response] 当前没有该角色的历史复核权限')
  }
}

type HistoricalInput = { scope: WorkspaceScope; sessionId: number; viewerKey: string }
export type TtrpgOpenHistoricalResponseV1 = Awaited<ReturnType<typeof readTtrpgOpenHistoricalResponseV1>>

/** Metadata only; the explicit open action performs full exact-byte verification. */
export async function listTtrpgOpenHistoricalResponsesV1(input: HistoricalInput) {
  await assertInstanceBinding(input.sessionId, input.scope)
  const runtime = parseTtrpgRuntimeStateV2((await readProductRuntimeState(input.sessionId)).ttrpg)
  if (!runtime?.authorization || !runtime.openRun) return []
  assertTtrpgOpenAuthorizationCurrentV1({ authorization: runtime.authorization,
    participants: await readTtrpgSessionParticipantsV2(input.sessionId), viewerKey: input.viewerKey })
  const origins = await Promise.all((await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).toArray())
    .filter(row => row.id != null && row.portableRuntimeOriginJson).map(async row => ({ runId: row.id!, origin: await parseTtrpgOpenRunOriginV1(row.portableRuntimeOriginJson!) })))
  const result: Array<{ runId: number; requestKey: string; purpose: string }> = []
  for (const call of runtime.openRun.coordination.calls) {
    const purpose = ttrpgOpenModelPurposeForSkillV1(call.skillId).purpose
    if (purpose === 'public-situation-proposal' || purpose === 'entity-proposal' || purpose === 'common-oracle-interpret') continue // Independent public-definition audit does not inherit the old raw-response desk.
    const epoch = runtime.openRun.coordination.epochs.find(row => row.epochKey === call.authorizationEpochKey)
    if (call.status !== 'succeeded' || !call.responseArtifactHash || (call.narrationBinding?.viewerKey ?? epoch?.viewerKey) !== input.viewerKey) continue
    try { assertHistoricalReader(runtime.authorization, call, input.viewerKey) } catch { continue }
    const owners = origins.filter(row => row.origin.sessionKey === runtime.sessionKey && row.origin.contractHash === call.runContractHash
      && row.origin.events.some(event => event.type === 'model.requested' && event.payload.stepId === call.stepId
        && event.payload.attempt === call.attempt && event.payload.bindingHash === call.requestHash))
    if (owners.length > 1) throw new SfProjectCopyError("/source_9343d95653d4b9398a9b0310", '[ttrpg-imported-response] 原回答不能唯一定位')
    if (owners.length) result.push({ runId: owners[0].runId, requestKey: call.requestKey,
      purpose: ({ intent: getProjectCopy().text('/source_95982c8cf479212a66da03f1'), companion: getProjectCopy().text('/source_fc13898e129721cacd000445'), 'kp-narration': getProjectCopy().text('/source_089f3552014f5a8d8becb39b'), 'stage-brief': getProjectCopy().text('/source_23a3277bb6ed5769fb01a496'), 'situation-proposal': getProjectCopy().text('/source_1f53df1d611bb030ec46fdc3'), 'oracle-interpret': getProjectCopy().text('/source_5025d9facdeef9528d130b74'), 'fact-normalize': getProjectCopy().text('/source_0d6ecb79dd90e00104b32303') })[purpose] })
  }
  return result
}

/** No AI/configuration access, new Run, candidate materialization, adoption or budget write. */
export async function readTtrpgOpenHistoricalResponseV1(input: HistoricalInput & { runId: number; requestKey: string;
  expectedNarration?: { operationKey: string; frozenPlanHash: string; rawResponseHash: string } }) {
  const session = await assertInstanceBinding(input.sessionId, input.scope)
  await verifyProductRuntimeSessionSourceV1({ scope: input.scope, session, ttrpgProtocol: 2 })
  const before = await readProductRuntimeStateVersion(input.sessionId)
  const runtime = parseTtrpgRuntimeStateV2((await readProductRuntimeState(input.sessionId)).ttrpg)
  const call = runtime?.openRun?.coordination.calls.find(row => row.requestKey === input.requestKey)
  const epoch = runtime?.openRun?.coordination.epochs.find(row => row.epochKey === call?.authorizationEpochKey)
  if (!runtime?.authorization || !call || call.status !== 'succeeded' || !call.responseArtifactHash || !call.terminalRef
    || !call.usage || call.usage.inputTokens === null || call.usage.outputTokens === null
    || (call.narrationBinding?.viewerKey ?? epoch?.viewerKey) !== input.viewerKey) throw new SfProjectCopyError("/source_ffdc65fbf9cb623ad88936d2", '[ttrpg-imported-response] 缺少本人原始成功回答及用量')
  const authorize = async () => {
    assertTtrpgOpenAuthorizationCurrentV1({ authorization: runtime.authorization!,
      participants: await readTtrpgSessionParticipantsV2(input.sessionId), viewerKey: input.viewerKey })
    assertHistoricalReader(runtime.authorization!, call, input.viewerKey)
  }
  await authorize()
  const narration = input.expectedNarration
  if (narration && (call.skillId !== 'prose.ttrpg-open-kp' || call.narrationBinding?.operationKey !== narration.operationKey
    || call.narrationBinding.frozenPlanHash !== narration.frozenPlanHash || call.responseArtifactHash !== narration.rawResponseHash)) {
    throw new TtrpgOpenReadConflictV1(new ProjectCopyText('/source_80008f5cf1e995fb6d0061b1', '原 KP 叙述回答与指定行动、结算方案或字节摘要不一致'))
  }
  const imported = await readTtrpgOpenImportedCallOwnerV1(input)
  const local = !imported && narration ? await verifyTtrpgOpenModelCallEvidenceV1({ ...input, call, mode: 'finish' }) : undefined
  const evidence = imported?.evidence ?? local
  if (!evidence || local?.run.portableRuntimeOriginJson) throw new SfProjectCopyError("/source_f7e9c81ac5f286d4d411d8d0", '[ttrpg-imported-response] 缺少可回读的原始运行证明')
  const terminal = await db.productRuntimeEvents.where('[sessionId+sequence]').equals([input.sessionId, call.terminalRef.sequence]).first()
  const originalTerminal = terminal?.type === 'ttrpg.open.call.finished' ? JSON.parse(terminal.payloadJson) : null
  // A later explicit rejection does not rewrite the original successful transport receipt.
  const transportIdentity = (value: TtrpgOpenModelCallV1) => { const copy = { ...value };delete copy.intentRejection;return copy }
  if (call.terminalRef.sessionKey !== runtime.sessionKey || originalTerminal?.viewerKey !== input.viewerKey
    || stable(transportIdentity(parseTtrpgOpenModelCallV1(originalTerminal.call))) !== stable(transportIdentity(call))) throw new SfProjectCopyError("/source_ea7d71463fb3288103ad55ba", '[ttrpg-imported-response] 成功状态与实际原始事件不一致')
  const events = imported?.origin.events ?? evidence.events.map(event => ({ type: event.type, payload: JSON.parse(event.payloadJson) as Record<string, unknown> }))
  const responded = events.filter(event => event.type === 'model.responded' && event.payload.stepId === call.stepId
    && event.payload.attempt === call.attempt && event.payload.outputHash === call.responseArtifactHash)
  const receipts = events.filter(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    && event.payload.stepId === call.stepId && event.payload.attempt === call.attempt && event.payload.contentHash === call.responseArtifactHash)
  if (responded.length !== 1 || receipts.length !== 1) throw new SfProjectCopyError("/source_cd525a26b0d3c1c9df210739", '[ttrpg-imported-response] 缺少同一次实际响应与工件回执')
  const text = await readAgentRunArtifactExactV1({ projectId: input.scope.projectId, artifactKind: 'raw-response', contentHash: call.responseArtifactHash })
  await assertTtrpgOpenAgentEvidenceUnchangedV1(evidence)
  await authorize()
  if (stable(before) !== stable(await readProductRuntimeStateVersion(input.sessionId))) throw new SfProjectCopyError("/source_2f129a7ce078fbb74eb4bd6c", '[ttrpg-imported-response] 读取期间团局已变化，请重新打开')
  return { requestKey: call.requestKey, rawResponseHash: call.responseArtifactHash, originHash: imported?.origin.originHash ?? null,
    ...(local && { runContractHash: local.run.contractHash }),
    text, usage: structuredClone(call.usage), executable: false as const }
}
