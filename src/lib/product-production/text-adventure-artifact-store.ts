import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { readAgentRunV1 } from '../agent/run/event-store'
import Dexie from 'dexie'
import { db } from '../db/schema'
import type {
  ProductBuildArtifactKindV1,
  ProductBuildArtifactRecordV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from './hash'
import { parseProductProductionPlanV3 } from './plan'
import { assertAvgProfessionalArtifactAdmissionV1, isAvgProfessionalArtifactV1 } from '../avg/artifact-admission'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function stableKey(value: string, label: string): string {
  const normalized = value.trim()
  if (!STABLE_KEY.test(normalized)) throw ((sfErrorP010) => new SfProjectCopyError("/source_2f99a8853f462ebeebb1d7b5", `[product-production-artifact] ${sfErrorP010} 无效`, {p0: sfErrorP010}))(`${(label)}`)
  return normalized
}

function boundedJson(value: unknown, _label: string): string {
  const json = canonicalProductProductionJsonV2(value)

  return json
}

async function rebindBuildLocalTextAdventureMediaV1(input: {
  productionKey: string | null
  targetBuildNumber: number
  source: ProductBuildArtifactRecordV1
}): Promise<Pick<ProductBuildArtifactRecordV1, 'inputHash' | 'payloadJson' | 'metadataJson'>> {
  if (!input.productionKey || (input.source.kind !== 'image' && input.source.kind !== 'audio')) {
    return {
      inputHash: input.source.inputHash,
      payloadJson: input.source.payloadJson,
      metadataJson: input.source.metadataJson,
    }
  }
  let payload: Record<string, unknown>
  let metadata: Record<string, unknown>
  try {
    payload = JSON.parse(input.source.payloadJson) as Record<string, unknown>
    metadata = JSON.parse(input.source.metadataJson) as Record<string, unknown>
  } catch {
    throw ((sfErrorP09) => new SfProjectCopyError("/source_cd843ac90738d5e4499e24eb", `[product-production-artifact] 文字冒险媒资缺少可重绑定 JSON:${sfErrorP09}`, {p0: sfErrorP09}))(`${(input.source.artifactKey)}`)
  }
  if (!payload || Array.isArray(payload) || payload.schema !== 'storyforge.generated-media-artifact'
    || payload.version !== 1 || typeof payload.assetKey !== 'string' || !payload.assetKey.trim()
    || !metadata || Array.isArray(metadata)
    || typeof metadata.assetKey !== 'string' || !metadata.assetKey.trim()) {
    throw ((sfErrorP08) => new SfProjectCopyError("/source_3170be1c90242d71bb368e1c", `[product-production-artifact] 文字冒险媒资缺少可重绑定生成合同:${sfErrorP08}`, {p0: sfErrorP08}))(`${(input.source.artifactKey)}`)
  }
  const assetKey = `${input.productionKey}.build-${input.targetBuildNumber}.${input.source.artifactKey}`
  if (payload.assetKey === assetKey && metadata.assetKey === assetKey) {
    return {
      inputHash: input.source.inputHash,
      payloadJson: input.source.payloadJson,
      metadataJson: input.source.metadataJson,
    }
  }
  const inputHash = await Dexie.waitFor(hashProductProductionValueV2({
    schema: 'storyforge.text-adventure-carried-media-input', version: 1,
    targetBuildNumber: input.targetBuildNumber, artifactKey: input.source.artifactKey,
    assetKey, sourceInputHash: input.source.inputHash, contentHash: input.source.contentHash,
  }))
  return {
    inputHash,
    payloadJson: canonicalProductProductionJsonV2({ ...payload, assetKey }),
    metadataJson: canonicalProductProductionJsonV2({ ...metadata, assetKey }),
  }
}

/**
 * The only deterministic/candidate-to-Build adoption boundary. It verifies the
 * Build epoch and stores an immutable accepted version; formal tables remain
 * untouched until package adoption.
 */
export async function acceptProductBuildArtifact(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  artifactKey: string
  requirementKey?: string | null
  kind: ProductBuildArtifactKindV1
  mediaKind?: ProductBuildArtifactRecordV1['mediaKind']
  payload: unknown
  metadata?: unknown
  quality?: unknown
  rights?: unknown
  contentHash?: string
  blobObjectId?: number | null
  mimeType?: string | null
  byteSize?: number
  producerRunId?: number | null
  producerReceiptHash?: string | null
  inputHash: string
}): Promise<ProductBuildArtifactRecordV1> {
  const scope = await resolveScope({ scope: input.scope })
  const artifactKey = stableKey(input.artifactKey, 'artifactKey')
  const requirementKey = input.requirementKey == null ? null : stableKey(input.requirementKey, 'requirementKey')
  if (!isSha256Hash(input.inputHash)) throw new SfProjectCopyError("/source_7fa51a72f1cb4d7db6d31d92", '[product-production-artifact] inputHash 无效')
  if (input.producerReceiptHash != null && !isSha256Hash(input.producerReceiptHash)) {
    throw new SfProjectCopyError("/source_355fb991a57033690c9e215a", '[product-production-artifact] producerReceiptHash 无效')
  }
  const payloadJson = boundedJson(input.payload, 'payload')
  const metadataJson = boundedJson(input.metadata ?? {}, 'metadata')
  const qualityJson = boundedJson(input.quality ?? {}, 'quality')
  const rightsJson = boundedJson(input.rights ?? {}, 'rights')
  const contentHash = input.contentHash ?? await hashProductProductionValueV2(JSON.parse(payloadJson))
  if (!isSha256Hash(contentHash)) throw new SfProjectCopyError("/source_f5b91cfecf832b2059f5ce46", '[product-production-artifact] contentHash 无效')
  const byteSize = input.byteSize ?? new TextEncoder().encode(payloadJson).byteLength
  if (!Number.isInteger(byteSize) || byteSize < 0 || byteSize > 100 * 1024 * 1024) {
    throw new SfProjectCopyError("/source_265eb2e321c85ba902408532", '[product-production-artifact] byteSize 无效')
  }
  const professional = isAvgProfessionalArtifactV1({ artifactKey, payload: input.payload, metadata: input.metadata })
  return db.transaction('rw', scopeTransactionTables(
    db.productBuilds, db.productBuildArtifacts, db.mediaBlobObjects, db.agentRuns,
    ...(professional ? [db.productProductions] : []),
  ), async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_b4e51fef6afd502633e7b488", '[product-production-artifact] Build 不存在或跨 Work')
    }
    if (build.controlEpoch !== input.controlEpoch || ['paused', 'cancelled', 'failed', 'archived', 'released'].includes(build.status)) {
      throw new SfProjectCopyError("/source_6b8409ade088e642fc41ca01", '[product-production-artifact] Build epoch 已过期或不可写')
    }
    if (professional) {
      const production = await db.productProductions.get(build.productionId)
      if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
        throw new SfProjectCopyError("/source_defe52fe3fa0a5fa915ea418", '[product-production-artifact] Production 不存在或跨 Work')
      }
      assertAvgProfessionalArtifactAdmissionV1({ productType: production.productType, artifactKey,
        kind: input.kind, payload: input.payload, metadata: input.metadata ?? {} })
    }
    if (input.producerRunId != null) {
      const run = await db.agentRuns.get(input.producerRunId)
      let runControlEpoch: unknown = null
      try {
        const contract = run ? JSON.parse(run.contractJson) as {
          scope?: { productProduction?: { controlEpoch?: unknown } }
        } : null
        runControlEpoch = contract?.scope?.productProduction?.controlEpoch ?? null
      } catch { /* malformed contracts are rejected below */ }
      if (!run || run.productBuildId !== build.id || run.projectId !== scope.projectId
        || run.workId !== scope.workId || runControlEpoch !== input.controlEpoch) {
        throw new SfProjectCopyError("/source_6f996ff108ce5137990a805d", '[product-production-artifact] producer Run 不属于当前 Build/epoch')
      }
    }
    if (input.blobObjectId != null) {
      const blob = await db.mediaBlobObjects.get(input.blobObjectId)
      if (!blob || !await assertRecordInScope(scope, 'mediaBlobObjects', blob, { owner: 'work' })
        || blob.storageState !== 'ready' || blob.contentHash !== contentHash
        || blob.byteSize !== byteSize || blob.mimeType !== input.mimeType) {
        throw new SfProjectCopyError("/source_7009b20477e2f988701ca5d0", '[product-production-artifact] 媒资对象与 Artifact 不一致')
      }
    } else if (input.mimeType != null) {
      throw new SfProjectCopyError("/source_0519ffc11a8de3c053f4eee2", '[product-production-artifact] 非媒资 Artifact 不能声明 mimeType')
    }
    const rows = await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray()
    const same = rows.find(row => row.artifactKey === artifactKey && row.contentHash === contentHash
      && row.status === 'accepted' && row.controlEpoch === input.controlEpoch)
    if (same) return same
    const priorAcceptedIds = rows
      .filter(row => row.artifactKey === artifactKey && row.status === 'accepted' && row.id != null)
      .map(row => row.id!)
    const version = Math.max(0, ...rows.filter(row => row.artifactKey === artifactKey).map(row => row.version)) + 1
    const now = Date.now()
    const artifact = stampNewRecord(scope, 'productBuildArtifacts', {
      projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
      buildId: build.id!, artifactKey, requirementKey, version, kind: input.kind,
      mediaKind: input.mediaKind ?? null, status: 'accepted' as const,
      producerRunId: input.producerRunId ?? null, producerReceiptHash: input.producerReceiptHash ?? null,
      controlEpoch: input.controlEpoch, inputHash: input.inputHash, contentHash,
      payloadJson, metadataJson, qualityJson, rightsJson,
      blobObjectId: input.blobObjectId ?? null, mimeType: input.mimeType ?? null, byteSize,
      parentArtifactHash: null, carriedFrom: null, createdAt: now, updatedAt: now,
    } satisfies ProductBuildArtifactRecordV1, { owner: 'work' })
    const id = await db.productBuildArtifacts.add(artifact) as number
    if (priorAcceptedIds.length > 0) {
      await db.productBuildArtifacts.where('id').anyOf(priorAcceptedIds).modify({ status: 'invalid', updatedAt: now })
    }
    return { ...artifact, id }
  })
}

/**
 * Rebinds already accepted, immutable outputs to a new control epoch after an
 * author pause/resume. Binary objects and payload bytes are reused; a new
 * carried-forward Artifact version preserves the original producer provenance;
 * the new scheduler records its reuse receipt in the Build ledger rather than
 * pretending that a newer Run produced the immutable bytes.
 */
export async function verifiedHumanImportCarryProofsV1(input: { scope: WorkspaceScope; buildId: number; fromControlEpoch: number; artifactKeys: string[] }): Promise<Map<number, string>> {
  const scope = input.scope
  const keys = input.artifactKeys
  // Human imports deliberately retain null producer pointers. Their completed
  // zero-provider Run, rather than a fabricated producer, proves epoch reuse.
  const importProofs = new Map<number, string>()
  const rowsBeforeCarry = await db.productBuildArtifacts.where('buildId').equals(input.buildId).toArray()
  const importRows = rowsBeforeCarry.filter(row => row.id != null && keys.includes(row.artifactKey)
    && row.controlEpoch <= input.fromControlEpoch && row.producerRunId == null && row.producerReceiptHash == null)
  if (importRows.length > 0) {
    const runs = await db.agentRuns.where('productBuildId').equals(input.buildId).toArray()
    for (const row of importRows) {
      const expectedCandidate = await hashProductProductionValueV2([{
        artifactKey: row.artifactKey, contentHash: row.contentHash,
        carriedFrom: row.carriedFrom, parentArtifactHash: row.parentArtifactHash,
      }])
      for (const run of runs) {
        if (run.id == null || run.status !== 'completed' || !isSha256Hash(run.terminalReceiptHash ?? '')) continue
        const contract = JSON.parse(run.contractJson)
        if (contract.scope?.productProduction?.taskKey !== row.artifactKey
          || contract.scope?.productProduction?.controlEpoch !== row.controlEpoch) continue
        const snapshot = await readAgentRunV1(scope, run.id)
        if (snapshot.projection.state !== 'completed'
          || snapshot.events.some(event => event.type === 'model.requested')
          || !snapshot.events.some(event => event.type === 'verification.started'
            && event.payload.verifierSetVersion === 'product-production-carried-task-v1')
          || !snapshot.events.some(event => event.type === 'step.succeeded'
            && event.payload.outputHash === expectedCandidate)) continue
        importProofs.set(row.id!, canonicalProductProductionJsonV2(row))
      }
    }
  }
  return importProofs
}

export async function carryForwardProductBuildArtifactsToEpochV1(input: {
  scope: WorkspaceScope
  buildId: number
  fromControlEpoch: number
  toControlEpoch: number
  artifactKeys: string[]
  allowInvalidSourceAtFromEpoch?: boolean
  /**
   * Pause can interrupt synthetic carry settlement after older immutable rows
   * were fenced as invalid. For tasks already proven coherent by the scheduler,
   * recover the latest unique signed row at or before fromControlEpoch instead
   * of paying the provider again. Never enable this for an unclassified repair.
   */
  allowHistoricalInvalidSourceBeforeEpoch?: boolean
}): Promise<ProductBuildArtifactRecordV1[]> {
  const scope = await resolveScope({ scope: input.scope })
  if (!Number.isInteger(input.fromControlEpoch) || !Number.isInteger(input.toControlEpoch)
    || input.fromControlEpoch < 0 || input.toControlEpoch <= input.fromControlEpoch) {
    throw new SfProjectCopyError("/source_7bbb842ff88fd0a202a5ff1a", '[product-production-artifact] carry-forward epoch 无效')
  }
  const keys = [...new Set(input.artifactKeys.map(value => stableKey(value, 'artifactKey')))]
  if (keys.length !== input.artifactKeys.length) throw new SfProjectCopyError("/source_b93237c88e1c92e0fca63cae", '[product-production-artifact] carry-forward keys 重复')
  const importProofs = await verifiedHumanImportCarryProofsV1(input)
  const hasImportProof = (row: ProductBuildArtifactRecordV1) => row.id != null
    && importProofs.get(row.id) === canonicalProductProductionJsonV2(row)
  return db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productBuilds, db.productBuildArtifacts, db.mediaBlobObjects,
  ), async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
      || build.controlEpoch !== input.toControlEpoch
      || ['cancelled', 'failed', 'archived', 'released'].includes(build.status)) {
      throw new SfProjectCopyError("/source_551a6804a42fda163e10a451", '[product-production-artifact] carry-forward Build/epoch 不可写')
    }
    const production = await db.productProductions.get(build.productionId)
    if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_6b39acad345826d302663d08", '[product-production-artifact] carry-forward Production 缺失或跨 Work')
    }
    const productionKey = production.productType === 'text-adventure' ? production.productionKey : null
    const allRows = await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray()
    const sourceRows = keys.flatMap(artifactKey => {
      const immediate = allRows.filter(row => row.artifactKey === artifactKey
        && row.controlEpoch === input.fromControlEpoch
        && isSha256Hash(row.contentHash)
        && (isSha256Hash(row.producerReceiptHash ?? '') || hasImportProof(row))
        && (row.status === 'accepted' || row.status === 'carried-forward'
          || (input.allowInvalidSourceAtFromEpoch === true && row.status === 'invalid')))
      if (immediate.length > 1) {
        throw ((sfErrorP07) => new SfProjectCopyError("/source_36697c4fc34460a4fc5a0e90", `[product-production-artifact] carry-forward 当前来源 key 不唯一:${sfErrorP07}`, {p0: sfErrorP07}))(`${(artifactKey)}`)
      }
      let source = immediate[0]
      // A previous recovery may have skipped an import solely because its
      // producer pointers are intentionally null. Reuse only its verified
      // zero-provider receipt; never substitute historical generated content.
      if (!source) {
        const imports = allRows.filter(row => row.artifactKey === artifactKey
          && row.controlEpoch <= input.fromControlEpoch && hasImportProof(row))
          .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
        if (imports.filter(row => row.controlEpoch === imports[0]?.controlEpoch).length > 1) {
          throw ((sfErrorP06) => new SfProjectCopyError("/source_e24ae7cb3c56d8431c3b1e20", `[product-production-artifact] import 来源不唯一:${sfErrorP06}`, {p0: sfErrorP06}))(`${(artifactKey)}`)
        }
        source = imports[0]
      }
      if (!source && input.allowHistoricalInvalidSourceBeforeEpoch === true) {
        const historical = allRows.filter(row => row.artifactKey === artifactKey
          && row.controlEpoch <= input.fromControlEpoch
          && isSha256Hash(row.contentHash)
          && (isSha256Hash(row.producerReceiptHash ?? '') || hasImportProof(row))
          && (row.status === 'accepted' || row.status === 'carried-forward' || row.status === 'invalid'))
          .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
        const latestEpoch = historical[0]?.controlEpoch
        const latest = latestEpoch == null
          ? [] : historical.filter(row => row.controlEpoch === latestEpoch)
        if (latest.length > 1) {
          throw ((sfErrorP05) => new SfProjectCopyError("/source_b48120b901d2129799cd73f3", `[product-production-artifact] carry-forward 历史来源 key 不唯一:${sfErrorP05}`, {p0: sfErrorP05}))(`${(artifactKey)}`)
        }
        source = latest[0]
      }
      return source ? [source] : []
    })
    const carried: ProductBuildArtifactRecordV1[] = []
    const now = Date.now()
    for (const source of sourceRows) {
      const current = allRows.find(row => row.artifactKey === source.artifactKey
        && row.controlEpoch === input.toControlEpoch
        && (row.status === 'accepted' || row.status === 'carried-forward'))
      if (current) {
        if (current.contentHash !== source.contentHash) {
          throw ((sfErrorP04) => new SfProjectCopyError("/source_32a56810c1c504b036879fd0", `[product-production-artifact] carry-forward 当前 epoch 内容冲突:${sfErrorP04}`, {p0: sfErrorP04}))(`${(source.artifactKey)}`)
        }
        carried.push(current)
        continue
      }
      if (source.blobObjectId != null) {
        const blob = await db.mediaBlobObjects.get(source.blobObjectId)
        if (!blob || !await assertRecordInScope(scope, 'mediaBlobObjects', blob, { owner: 'work' })
          || blob.storageState !== 'ready' || blob.contentHash !== source.contentHash
          || blob.mimeType !== source.mimeType || blob.byteSize !== source.byteSize) {
          throw ((sfErrorP03) => new SfProjectCopyError("/source_c23b4fff3aab2b31aef23949", `[product-production-artifact] carry-forward 媒资对象损坏:${sfErrorP03}`, {p0: sfErrorP03}))(`${(source.artifactKey)}`)
        }
      }
      const version = Math.max(0, ...allRows.filter(row => row.artifactKey === source.artifactKey)
        .map(row => row.version)) + 1
      const rebound = await rebindBuildLocalTextAdventureMediaV1({
        productionKey, targetBuildNumber: build.buildNumber, source,
      })
      const next = stampNewRecord(scope, 'productBuildArtifacts', {
        projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
        buildId: build.id!, artifactKey: source.artifactKey, requirementKey: source.requirementKey,
        version, kind: source.kind, mediaKind: source.mediaKind, status: 'carried-forward' as const,
        producerRunId: source.producerRunId, producerReceiptHash: source.producerReceiptHash,
        controlEpoch: input.toControlEpoch, inputHash: source.inputHash, contentHash: source.contentHash,
        payloadJson: rebound.payloadJson, metadataJson: rebound.metadataJson,
        qualityJson: source.qualityJson, rightsJson: source.rightsJson,
        blobObjectId: source.blobObjectId, mimeType: source.mimeType, byteSize: source.byteSize,
        parentArtifactHash: source.contentHash,
        carriedFrom: {
          buildNumber: build.buildNumber, artifactKey: source.artifactKey,
          version: source.version, contentHash: source.contentHash,
        },
        createdAt: now, updatedAt: now,
      } satisfies ProductBuildArtifactRecordV1, { owner: 'work' })
      const id = await db.productBuildArtifacts.add(next) as number
      await db.productBuildArtifacts.update(source.id!, { status: 'invalid', updatedAt: now })
      carried.push({ ...next, id })
    }
    return carried.sort((left, right) => left.artifactKey.localeCompare(right.artifactKey))
  })
}

/**
 * Copies proven-unaffected immutable outputs from the immediately preceding
 * Build into a newly authorized evolution Build. The source Build is never
 * mutated; deterministic integration and QA always run again in the target.
 */
export async function carryForwardProductBuildArtifactsAcrossBuildsV1(input: {
  scope: WorkspaceScope
  sourceBuildId: number
  targetBuildId: number
  targetControlEpoch: number
  artifactKeys: string[]
  recoverySource?: {
    briefHash: string
    planHash: string
    controlEpoch: number
    qualityRollback?: {
      originControlEpoch: number
      invalidReviewContentHash: string
    }
  }
}): Promise<ProductBuildArtifactRecordV1[]> {
  const scope = await resolveScope({ scope: input.scope })
  if (input.sourceBuildId === input.targetBuildId || !Number.isInteger(input.targetControlEpoch)
    || input.targetControlEpoch < 0) {
    throw new SfProjectCopyError("/source_27475944fcba2c4f441bd2d4", '[product-production-artifact] cross-build carry-forward 参数无效')
  }
  const keys = [...new Set(input.artifactKeys.map(value => stableKey(value, 'artifactKey')))]
  if (!keys.length || keys.length !== input.artifactKeys.length) {
    throw new SfProjectCopyError("/source_e720bb470be57322b0109c3e", '[product-production-artifact] cross-build carry-forward keys 为空或重复')
  }
  return db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productBuilds, db.productBuildArtifacts, db.mediaBlobObjects,
  ), async () => {
    const [sourceBuild, targetBuild] = await Promise.all([
      db.productBuilds.get(input.sourceBuildId), db.productBuilds.get(input.targetBuildId),
    ])
    const activeRecoverySourceAllowed = sourceBuild?.status === 'recovery-required'
      && input.recoverySource != null
      && input.recoverySource.briefHash === sourceBuild.briefHash
      && input.recoverySource.planHash === sourceBuild.planHash
      && input.recoverySource.controlEpoch === sourceBuild.controlEpoch
    const rejectedAnchorRecoverySourceAllowed = (() => {
      if (sourceBuild?.status !== 'cancelled' || input.recoverySource == null
        || input.recoverySource.briefHash !== sourceBuild.briefHash
        || input.recoverySource.planHash !== sourceBuild.planHash) return false
      try {
        const failure = JSON.parse(sourceBuild.failureJson) as {
          blockerKey?: unknown
          resolution?: { action?: unknown }
          previousFailure?: { taskKey?: unknown }
        }
        return failure.blockerKey === 'media.anchor-author-gate'
          && failure.resolution?.action === 'cancel'
          && failure.previousFailure?.taskKey === 'media.anchor-author-gate'
          && input.recoverySource.controlEpoch === parseProductProductionPlanV3(sourceBuild.planJson).controlEpoch
      } catch { return false }
    })()
    const recoverySourceAllowed = activeRecoverySourceAllowed || rejectedAnchorRecoverySourceAllowed
    const requestedQualityRollback = input.recoverySource?.qualityRollback
    const qualityRollbackShapeValid = requestedQualityRollback == null || (
      activeRecoverySourceAllowed
      && Number.isInteger(requestedQualityRollback.originControlEpoch)
      && requestedQualityRollback.originControlEpoch >= 0
      && requestedQualityRollback.originControlEpoch <= input.recoverySource!.controlEpoch
      && isSha256Hash(requestedQualityRollback.invalidReviewContentHash)
    )
    const sourceControlEpoch = requestedQualityRollback?.originControlEpoch
      ?? input.recoverySource?.controlEpoch ?? sourceBuild?.controlEpoch
    if (!sourceBuild || !targetBuild
      || !await assertRecordInScope(scope, 'productBuilds', sourceBuild, { owner: 'work' })
      || !await assertRecordInScope(scope, 'productBuilds', targetBuild, { owner: 'work' })
      || sourceBuild.productionId !== targetBuild.productionId
      || targetBuild.parentBuildNumber !== sourceBuild.buildNumber
      || targetBuild.controlEpoch !== input.targetControlEpoch
      || !qualityRollbackShapeValid
      || (!['preview-ready', 'release-ready', 'released'].includes(sourceBuild.status)
        && !recoverySourceAllowed)
      || ['cancelled', 'failed', 'archived', 'released'].includes(targetBuild.status)) {
      throw new SfProjectCopyError("/source_a975fcc18d0eabe1d33f30a3", '[product-production-artifact] cross-build 来源/目标关系不可复用')
    }
    const production = await db.productProductions.get(targetBuild.productionId)
    if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_7d27808503aeac96c6350379", '[product-production-artifact] cross-build Production 缺失或跨 Work')
    }
    const productionKey = production.productType === 'text-adventure' ? production.productionKey : null
    const [sourceRows, targetRows] = await Promise.all([
      db.productBuildArtifacts.where('buildId').equals(sourceBuild.id!).toArray(),
      db.productBuildArtifacts.where('buildId').equals(targetBuild.id!).toArray(),
    ])
    let qualityRollbackVerified = requestedQualityRollback == null
    if (requestedQualityRollback) {
      const reviewRows = sourceRows.filter(row => (
        row.artifactKey === 'quality.adventure-review'
        && row.controlEpoch === requestedQualityRollback.originControlEpoch
        && row.contentHash === requestedQualityRollback.invalidReviewContentHash
        && isSha256Hash(row.producerReceiptHash ?? '')
      ))
      const verifiedReviews: ProductBuildArtifactRecordV1[] = []
      for (const row of reviewRows) {
        try {
          const payload = JSON.parse(row.payloadJson) as Record<string, unknown>
          if (payload && !Array.isArray(payload) && payload.passed === false
            && await Dexie.waitFor(hashProductProductionValueV2(payload)) === row.contentHash) {
            verifiedReviews.push(row)
          }
        } catch { /* malformed historical evidence stays unusable */ }
      }
      qualityRollbackVerified = verifiedReviews.length === 1
    }
    if (!qualityRollbackVerified) {
      throw new SfProjectCopyError("/source_762b08104681cbc589991ea0", '[product-production-artifact] cross-build 无效审查回滚证据不可验证')
    }
    const sources = sourceRows.filter(row => keys.includes(row.artifactKey)
      && row.controlEpoch === sourceControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'
        || (requestedQualityRollback != null && row.status === 'invalid')))
    if (sources.length !== keys.length || new Set(sources.map(row => row.artifactKey)).size !== keys.length) {
      throw new SfProjectCopyError("/source_ba29b67654422e4b3f7e87f9", '[product-production-artifact] cross-build 来源 Artifact 不完整或不唯一')
    }
    const carried: ProductBuildArtifactRecordV1[] = []
    const now = Date.now()
    for (const source of sources) {
      const existing = targetRows.find(row => row.artifactKey === source.artifactKey
        && row.controlEpoch === targetBuild.controlEpoch
        && (row.status === 'accepted' || row.status === 'carried-forward'))
      if (existing) {
        if (existing.contentHash !== source.contentHash || existing.parentArtifactHash !== source.contentHash) {
          throw ((sfErrorP02) => new SfProjectCopyError("/source_0f65c1569720432965b4c22b", `[product-production-artifact] cross-build 当前内容冲突:${sfErrorP02}`, {p0: sfErrorP02}))(`${(source.artifactKey)}`)
        }
        carried.push(existing)
        continue
      }
      if (source.blobObjectId != null) {
        const blob = await db.mediaBlobObjects.get(source.blobObjectId)
        if (!blob || !await assertRecordInScope(scope, 'mediaBlobObjects', blob, { owner: 'work' })
          || blob.storageState !== 'ready' || blob.contentHash !== source.contentHash
          || blob.mimeType !== source.mimeType || blob.byteSize !== source.byteSize) {
          throw ((sfErrorP0) => new SfProjectCopyError("/source_2aab985fd165f11272af1775", `[product-production-artifact] cross-build 媒资对象损坏:${sfErrorP0}`, {p0: sfErrorP0}))(`${(source.artifactKey)}`)
        }
      }
      const version = Math.max(0, ...targetRows.filter(row => row.artifactKey === source.artifactKey)
        .map(row => row.version)) + 1
      const rebound = await rebindBuildLocalTextAdventureMediaV1({
        productionKey, targetBuildNumber: targetBuild.buildNumber, source,
      })
      const next = stampNewRecord(scope, 'productBuildArtifacts', {
        projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
        buildId: targetBuild.id!, artifactKey: source.artifactKey, requirementKey: source.requirementKey,
        version, kind: source.kind, mediaKind: source.mediaKind, status: 'carried-forward' as const,
        producerRunId: null, producerReceiptHash: source.producerReceiptHash,
        controlEpoch: targetBuild.controlEpoch, inputHash: rebound.inputHash, contentHash: source.contentHash,
        payloadJson: rebound.payloadJson, metadataJson: rebound.metadataJson,
        qualityJson: source.qualityJson, rightsJson: source.rightsJson,
        blobObjectId: source.blobObjectId, mimeType: source.mimeType, byteSize: source.byteSize,
        parentArtifactHash: source.contentHash,
        carriedFrom: {
          buildNumber: sourceBuild.buildNumber, artifactKey: source.artifactKey,
          version: source.version, contentHash: source.contentHash,
        },
        createdAt: now, updatedAt: now,
      } satisfies ProductBuildArtifactRecordV1, { owner: 'work' })
      const id = await db.productBuildArtifacts.add(next) as number
      const stored = { ...next, id }
      targetRows.push(stored)
      carried.push(stored)
    }
    return carried.sort((left, right) => left.artifactKey.localeCompare(right.artifactKey))
  })
}
