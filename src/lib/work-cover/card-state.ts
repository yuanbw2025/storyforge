import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../db/schema'
import type { WorkspaceScope } from '../types'
import { readVerifiedMediaBlobV1 } from '../media/blob-store'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import { assertLongformCoverWorkV1, coverRecordInScopeV1 } from './drafts'
import { assertWorkCoverPortableRowV1, parseWorkCoverBriefV1 } from './contracts'
import type { WorkCoverAssetV1, WorkCoverLocalRepairIntentV1 } from './types'
import { assertLiveRepairedCoverAssetV1 } from './repair-proof'

/** Product view only. This read cannot acquire credentials or send a request. */
export async function readWorkCoverCardStateV1(scope: WorkspaceScope, includeRun: boolean) {
  return db.transaction('r', scopeTransactionTables(db.workCoverDrafts, db.workCoverAssets, db.workCoverResponseBuffers,
    db.agentRuns, db.agentRunEvents, db.agentRunArtifacts), async () => {
    await resolveScope({ scope })
    const work = await db.works.get(scope.workId)
    assertLongformCoverWorkV1(work, scope)
    const draft = await db.workCoverDrafts.where('workId').equals(scope.workId).first()
    if (draft && (!coverRecordInScopeV1(scope, draft) || draft.workCode !== work.code)) throw new SfProjectCopyError("/source_2c76be1f65ecef3e1555089c", '封面草稿不属于这部作品。')
    const asset = draft?.selectedAssetId == null ? null : await db.workCoverAssets.get(draft.selectedAssetId)
    if (asset && (!coverRecordInScopeV1(scope, asset) || asset.workCode !== work.code)) throw new SfProjectCopyError("/source_29943ac64dae4d4152f7aab0", '封面候选不属于这部作品。')
    if (asset) assertWorkCoverPortableRowV1('asset', asset as unknown as Record<string, unknown>)
    if (asset?.materializationRunId != null) await Dexie.Promise.resolve(assertLiveRepairedCoverAssetV1(scope, asset))
    const run = includeRun && draft?.lastRunId != null ? await db.workCoverResponseBuffers.where('runId').equals(draft.lastRunId).first() : null
    if (run && !coverRecordInScopeV1(scope, run)) throw new SfProjectCopyError("/source_8cb6ebfa0204620a56dd503b", '图片运行不属于这部作品。')
    const returnedAsset = run?.state === 'candidate-ready' && run.assetId != null && run.assetId !== draft?.selectedAssetId
      ? await db.workCoverAssets.get(run.assetId) : null
    if (returnedAsset && (!coverRecordInScopeV1(scope, returnedAsset) || returnedAsset.workCode !== work.code
      || returnedAsset.sourceRunId !== run?.runId)) throw new SfProjectCopyError("/source_172fb0c5f4e93de0452a8746", '已返回图片不属于原作品与请求。')
    if (returnedAsset) assertWorkCoverPortableRowV1('asset', returnedAsset as unknown as Record<string, unknown>)
    return { work, draft: draft ?? null, brief: draft ? parseWorkCoverBriefV1(draft.briefJson) : null,
      asset: asset ?? null, returnedAsset: returnedAsset ?? null, run: run ? { runId: run.runId, state: run.state, errorCode: run.errorCode,
        httpStatus: run.httpStatus, updatedAt: run.updatedAt,
        localRepair: run.localRepairJson ? JSON.parse(run.localRepairJson) as WorkCoverLocalRepairIntentV1 : null,
        canRepairLocally: run.state === 'failed' && run.errorCode === 'image-response-rejected' && run.httpStatus != null
          && run.httpStatus >= 200 && run.httpStatus < 300 && Boolean(run.payload && run.rawResponseHash) } : null }
  })
}

export function canAdoptWorkCoverImageV1(asset: Pick<WorkCoverAssetV1, 'byteSize' | 'width' | 'height' | 'mimeType'>) {
  return asset.byteSize <= 5 * 1024 * 1024 && asset.width * asset.height <= 20_000_000
    && `data:${asset.mimeType};base64,`.length + 4 * Math.ceil(asset.byteSize / 3) <= 7_000_000
}

export async function readWorkCoverPreviewBlobV1(scope: WorkspaceScope, asset: WorkCoverAssetV1) {
  if (!coverRecordInScopeV1(scope, asset)) throw new SfProjectCopyError("/source_3ee697914cf5cdffe0fd99e8", '封面预览不能跨作品。')
  if (asset.materializationRunId != null) await assertLiveRepairedCoverAssetV1(scope, asset)
  const blob = await readVerifiedMediaBlobV1({ scope, blobObjectId: asset.blobObjectId })
  if (blob.contentHash !== asset.blobHash || blob.byteSize !== asset.byteSize || blob.width !== asset.width
    || blob.height !== asset.height || blob.mimeType !== asset.mimeType) throw new SfProjectCopyError("/source_1599236aa5b2d8357736ba1b", '封面原图与候选证据不一致。')
  return new Blob([blob.data], { type: asset.mimeType })
}
