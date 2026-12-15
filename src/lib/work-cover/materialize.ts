import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../db/schema'
import type { AnyAgentRunEventV1, WorkspaceScope } from '../types'
import type { AgentRunSnapshotV1 } from '../agent/run/event-store'
import { appendAgentRunEventWithSettlementInTransactionV1, appendPrivilegedAgentRunEventInTransactionV1,
  readAgentRunV1, readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1 } from '../agent/run/event-store'
import { beginAgentRunRecoveryV1, completeAgentRunRecoveryV1, createAgentRunCheckpointInTransactionV1 } from '../agent/run/checkpoint'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { recordAgentRunArtifactV1 } from '../memory/artifact-store'
import { prepareMediaBlobV1, readVerifiedMediaBlobV1, sha256BinaryV1 } from '../media/blob-store'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import { assertLongformCoverWorkV1, coverRecordInScopeV1 } from './drafts'
import { assertWorkCoverCandidateHashV1, parseWorkCoverImageCandidateV1 } from './contracts'
import { failCoverRunV1, WORK_COVER_STEP_V1 as STEP } from './run-evidence'
import type { WorkCoverAssetV1, WorkCoverImageCandidateV1 } from './types'
import { storeWorkCoverOriginalAssetInTransactionV1 } from './assets'

export function readWorkCoverImageBytesV1(payload: ArrayBuffer): ArrayBuffer {
  let value: unknown
  try { value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(payload)) } catch { throw new SfProjectCopyError("/source_c7f96641eb6e7f79f4043f00", '图片服务未返回完整 JSON；原答已保留，不会重发。') }
  const isRecord = (entry: unknown): entry is Record<string, unknown> => entry !== null && typeof entry === 'object' && !Array.isArray(entry)
  const has = (entry: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(entry, key)
  const successStatus = (entry: Record<string, unknown>) => !has(entry, 'status')
    || (typeof entry.status === 'string' && ['success', 'succeeded', 'completed'].includes(entry.status))
  const asyncKeys = ['task', 'taskId', 'job_id', 'jobId', 'polling_url', 'status_url', 'result_url']
  if (!isRecord(value) || !Array.isArray(value.data) || value.data.length !== 1 || !isRecord(value.data[0])) {
    throw new SfProjectCopyError("/source_ba36ad89341f50847ca45529", '此配方只接收同步单张 base64 图片；原答已保留，不下载或重发。')
  }
  const item = value.data[0]
  // A bounded top-level receipt is ignored, never a polling locator. Only
  // complete canonical image bytes below can establish a synchronous result.
  const receipt = !has(value, 'task_id') || (typeof value.task_id === 'string'
    && value.task_id.length >= 1 && value.task_id.length <= 128 && !/[^\x21-\x7e]/.test(value.task_id))
  const noImageUrl = !has(item, 'url') || item.url === null || item.url === ''
  if (!receipt || !noImageUrl || has(value, 'url') || has(item, 'task_id')
    || asyncKeys.some(key => has(value, key) || has(item, key)) || !successStatus(value) || !successStatus(item)
    || typeof item.b64_json !== 'string') throw new SfProjectCopyError("/source_ba36ad89341f50847ca45529", '此配方只接收同步单张 base64 图片；原答已保留，不下载或重发。')
  const base64 = item.b64_json
  if (!base64 || base64.length > 35_000_000 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new SfProjectCopyError("/source_fc29b67d906f29d28b683139", '图片 base64 非法或超过原图上限；不会重发。')
  let binary: string
  try { binary = atob(base64) } catch { throw new SfProjectCopyError("/source_ce85e8f47bd713448257d28f", '图片 base64 无法解码；不会重发。') }
  if (binary.length > 25 * 1024 * 1024 || btoa(binary) !== base64) throw new SfProjectCopyError("/source_d3bbfb82e25fe617fee62908", '图片编码或原图大小不符合协议；不会重发。')
  return Uint8Array.from(binary, char => char.charCodeAt(0)).buffer
}

function event<T extends AnyAgentRunEventV1['type']>(snapshot: AgentRunSnapshotV1, type: T,
  payload: import('../types').AgentRunEventPayloadByTypeV1[T]): AnyAgentRunEventV1 {
  return { version: 1, type, payload, runId: snapshot.run.id, projectId: snapshot.run.projectId,
    worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.run.contractHash,
    generation: snapshot.run.generation, sequence: snapshot.projection.lastSequence + 1, createdAt: Date.now() } as AnyAgentRunEventV1
}

/** This recovery reads only the original local Buffer. It has no connection,
 * credential or fetch argument, and cannot reacquire a dispatch permission. */
export async function materializeCoverCandidateV1(input: {
  scope: WorkspaceScope; runId: number; assertCommitAuthority?: import('./types').WorkCoverCommitAuthorityV1
}): Promise<WorkCoverAssetV1 & { id: number }> {
  await input.assertCommitAuthority?.()
  const scope = await resolveScope({ scope: input.scope })
  const buffer = await db.workCoverResponseBuffers.where('runId').equals(input.runId).first()
  if (!buffer || !coverRecordInScopeV1(scope, buffer)) throw new SfProjectCopyError("/source_7fe6b7c4db41da60a474689b", '没有本机原答；导入历史或未知请求不能重新发送。')
  if (buffer.state === 'candidate-ready' && buffer.assetId != null) {
    const asset = await db.workCoverAssets.get(buffer.assetId)
    if (!asset?.id || !coverRecordInScopeV1(scope, asset) || !asset.candidateJson) throw new SfProjectCopyError("/source_32d482cffa7822ae4f6302d8", '已保存的图片候选证据不完整。')
    const candidate = parseWorkCoverImageCandidateV1(asset.candidateJson)
    await assertWorkCoverCandidateHashV1(candidate)
    const blob = await readVerifiedMediaBlobV1({ scope, blobObjectId: asset.blobObjectId })
    if (blob.contentHash !== candidate.blobHash || asset.sourceRunId !== input.runId) throw new SfProjectCopyError("/source_aa612a7970732274821bb08c", '图片候选与原请求不匹配。')
    return asset as WorkCoverAssetV1 & { id: number }
  }
  if (!['response-observed', 'materializing'].includes(buffer.state) || !buffer.payload || buffer.httpStatus == null
    || buffer.httpStatus < 200 || buffer.httpStatus >= 300 || !buffer.rawResponseHash) throw new SfProjectCopyError("/source_e43e67146e39e4de2fb0b9e4", '图片结果尚未确认或不能物化；不会自动重发。')
  if (await sha256BinaryV1(buffer.payload) !== buffer.rawResponseHash) throw new SfProjectCopyError("/source_39a70128d8f5528124fad762", '已保存原答损坏；旧封面已保留。')
  let prepared: Awaited<ReturnType<typeof prepareMediaBlobV1>>
  try { prepared = await prepareMediaBlobV1(readWorkCoverImageBytesV1(buffer.payload)) } catch (error) {
    await input.assertCommitAuthority?.()
    await db.workCoverResponseBuffers.update(buffer.id!, { state: 'failed', errorCode: 'image-response-rejected', updatedAt: Date.now() })
    await failCoverRunV1(scope, input.runId, 'image-response-rejected')
    throw error
  }
  const responseReceipt = { schema: 'storyforge.work-cover.image-response@1', dispatchKey: buffer.dispatchKey,
    httpStatus: buffer.httpStatus, requestId: buffer.requestId, rawResponseHash: buffer.rawResponseHash,
    routeHash: buffer.routeHash, blobHash: prepared.contentHash }
  const providerReceiptHash = await hashCanonicalValue(responseReceipt)
  const preimage: Omit<WorkCoverImageCandidateV1, 'candidateHash'> = {
    schema: 'storyforge.work-cover.image-candidate@1', workCode: buffer.workCode,
    dispatchKey: buffer.dispatchKey, attempt: 1, ordinal: 0, briefHash: buffer.briefHash, routeHash: buffer.routeHash,
    assetKey: buffer.assetKey, blobHash: prepared.contentHash, responseHash: buffer.rawResponseHash,
    providerReceiptHash, rights: 'provider-terms-unverified',
  }
  const candidate: WorkCoverImageCandidateV1 = { ...preimage, candidateHash: await hashCanonicalValue(preimage) }
  let snapshot = await readAgentRunV1(scope, input.runId)
  if (snapshot.projection.state === 'paused' || snapshot.projection.state === 'recovering') {
    const recovery = await beginAgentRunRecoveryV1({ scope, runId: input.runId })
    snapshot = await completeAgentRunRecoveryV1({ scope, runId: input.runId, checkpointHash: recovery.checkpointHash })
  }
  if (snapshot.projection.state !== 'running') throw new SfProjectCopyError("/source_b8fed9b9f8b8d7a4db9a021e", '原运行不在可物化状态；原答已保留。')
  for (const [artifactKind, content] of [
    ['raw-response', canonicalStringify(responseReceipt)], ['tool-result', canonicalStringify(candidate)],
  ] as const) await recordAgentRunArtifactV1({ scope, runId: input.runId, artifactKind, content, stepId: STEP, attempt: 1 })

  return withAgentRunMutationLockV1(input.runId, () => db.transaction('rw', scopeTransactionTables(
    db.workCoverResponseBuffers, db.workCoverDrafts, db.workCoverAssets, db.mediaBlobObjects,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints,
  ), async transaction => {
    await resolveScope({ scope })
    const current = await db.workCoverResponseBuffers.get(buffer.id!)
    if (!current || !coverRecordInScopeV1(scope, current) || current.rawResponseHash !== buffer.rawResponseHash || current.dispatchKey !== buffer.dispatchKey) throw new SfProjectCopyError("/source_7719801ed56aab070076390b", '原答绑定已变化。')
    if (current.state === 'candidate-ready' && current.assetId != null) {
      const existing = await db.workCoverAssets.get(current.assetId)
      if (!existing?.id || existing.candidateJson !== canonicalStringify(candidate)) throw new SfProjectCopyError("/source_0d7566998ecfb66c14fc9585", '图片候选重复物化证据冲突。')
      return existing as WorkCoverAssetV1 & { id: number }
    }
    if (!['response-observed', 'materializing'].includes(current.state) || !current.payload
      || await Dexie.waitFor(sha256BinaryV1(current.payload)) !== buffer.rawResponseHash) throw new SfProjectCopyError("/source_34c7d752f9cafc429b17b52b", '原答内容已变化。')
    const work = await db.works.get(scope.workId)
    assertLongformCoverWorkV1(work, scope)
    if (work.code !== buffer.workCode) throw new SfProjectCopyError("/source_ba64867c57bb91f108a401d7", '原请求不属于此作品身份。')
    let live = await readVerifiedAgentRunInTransactionV1(scope, input.runId)
    if (live.contract.runtimeBindingHash !== buffer.routeHash || !live.events.some(item => item.type === 'model.requested')) throw new SfProjectCopyError("/source_b72301116c00d9f4164f9916", '图片候选缺少实际原运行派发证据。')
    const asset = await storeWorkCoverOriginalAssetInTransactionV1(scope, prepared, { kind: 'model', runId: input.runId, candidate })
    const id = asset.id
    const row = asset
    live = await appendPrivilegedAgentRunEventInTransactionV1(live, event(live, 'model.responded', { stepId: STEP, attempt: 1, outputHash: providerReceiptHash }))
    live = await appendPrivilegedAgentRunEventInTransactionV1(live, event(live, 'candidate.persisted', { stepId: STEP, attempt: 1, candidateHash: candidate.candidateHash, requiresConfirmation: false }))
    live = await appendPrivilegedAgentRunEventInTransactionV1(live, event(live, 'step.succeeded', { stepId: STEP, attempt: 1, outputHash: candidate.candidateHash }))
    live = await appendPrivilegedAgentRunEventInTransactionV1(live, event(live, 'verification.started', { verifierSetVersion: 'work-cover-image-v1' }))
    const receipt = await Dexie.waitFor(createVerificationReceiptV1({ version: 1, runId: input.runId,
      generation: live.run.generation, contractHash: live.run.contractHash, contextManifestHashes: [buffer.contextManifestHash],
      candidateHashes: [candidate.candidateHash], adoptionEventIds: [], postStateHash: await Dexie.waitFor(hashCanonicalValue({ assetKey: row.assetKey, blobHash: row.blobHash })),
      verifierSetVersion: 'work-cover-image-v1', criteria: [
        { id: 'cover.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
        { id: 'cover.bytes', status: 'passed', evidenceRefs: [`blob:${row.blobHash}`] },
      ], acceptedAt: Date.now() }))
    live = (await createAgentRunCheckpointInTransactionV1({ snapshot: live, resumePayload: {
      version: 1, kind: 'work-cover.candidate-ready', portable: false, candidate, receipt,
    } })).snapshot
    await appendAgentRunEventWithSettlementInTransactionV1({ snapshot: live,
      event: event(live, 'verification.accepted', { receiptHash: receipt.receiptHash }), scope })
    const draft = await db.workCoverDrafts.get(buffer.draftId)
    if (draft && coverRecordInScopeV1(scope, draft) && draft.revision === buffer.draftRevision
      && draft.briefHash === buffer.briefHash && draft.lastRunId === input.runId && draft.expectedWorkUpdatedAt === work.updatedAt) {
      await db.workCoverDrafts.update(draft.id!, { selectedAssetId: id, revision: draft.revision + 1,
        pendingAdoptionJson: null, renderManifestHash: null, updatedAt: Date.now() })
    }
    // Clearing the only raw Buffer is last, in the same transaction as the
    // image, typed candidate, checkpoint and terminal receipt. Quota rolls back all.
    await db.workCoverResponseBuffers.update(buffer.id!, { state: 'candidate-ready', assetId: id, payload: null, updatedAt: Date.now() })
    await input.assertCommitAuthority?.(transaction)
    return { ...row, id }
  }))
}
