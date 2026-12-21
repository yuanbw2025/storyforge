import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertAvgPrototypeBuildWriteEnabledV1 } from '../avg/prototype-write-guard'
import { avgRuntimeStage } from '../avg/executable-module'
import { classifyAvgAuthorPrototypeBriefV1, assertAvgSoundPrototypeWriteEnabledV1, assertAvgVoicePrototypeWriteEnabledV3, assertAvgVisualPrototypeWriteEnabledV5, avgPrototypeTechnicalQualitySatisfiedV1 } from '../avg/prototype-contract'
import { parseProductBuildQualityReportV1 } from './quality-contract'
export { parseProductBuildQualityReportV1 } from './quality-contract'
import { db } from '../db/schema'
import { assertWorldSourcePurposeCasV1, prepareWorldSourcePurposeCasV1, worldSourcePurposeTransactionTablesV1 } from '../world-engine/source-purpose-cas'
import { assertTextOpenWorldProductionNewWorkV1 } from '../open-world/source-admission'
import { readProductProductionBuildWorldScopeV1 } from './world-binding'
import type {
  ConfirmedProductBriefV1,
  ProductMediaAsset,
  ProductMediaBlob,
  MediaBlobObjectRecordV1,
  ProductBuildArtifactRecordV1,
  ProductBuildManifestV1,
  ProductBuildPreviewManifestV1,
  ProductProductionCommandRecordV1,
  ProductProductionCommandV1,
  ProductRelease,
  ProductReleaseManifestV1,
  ProductRuntimePackageV1,
  AnyProductRuntimePackage,
  ProductReleaseManifestV2,
  ProductReleaseLineageV1,
  ProductSourceManifest,
  ProductSourcePlan,
  TextOpenWorldCreatorBriefV1,
  TextOpenWorldCreatorProductionSourcePlanV1,
  TextOpenWorldCreatorProductionStartV1,
  TextOpenWorldCreatorReleaseAuthorizationV1,
  TextOpenWorldCreatorReleaseSourceContractsV1,
  TextOpenWorldIntegrationReportV1,
  TextOpenWorldSourceManifestV1,
  TextOpenWorldSourcePinV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { parseProductProductionBriefV3, parseProductProductionCommandV1 } from './contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from './hash'
import { readVerifiedMediaBlobObjectData } from './media-blob-store'
import { parseProductProductionPlanV3 } from './plan'
import { verifyProductBuildPreviewManifestV1, verifyProductBuildPreviewManifest } from './preview-manifest'
import {
  requirePassedProductBrowserPerformanceGateV1,
  requirePassedProductBuildMainRouteGateV1,
  requirePassedProductMediaRuntimeGateV1,
} from './quality-receipts'
import {
  createProductReleaseManifestV1,
  createProductReleaseManifestV2,
  productProductionTerminalArtifactKeysV1,
  productReleaseIdentityHashV1,
  productReleaseIdentityHashV2,
  verifyProductReleaseManifest,
  verifyProductReleaseManifestV1,
  parseProductRuntimePackageV1,
} from './runtime-package'
import { verifyProductBuildRootTerminalReceiptV1 } from './receipts'
import { verifyStoredProductBuildRootBudgetEvidenceV1 } from './root-budget-evidence-store'
import { readAgentRunV1 } from '../agent/run/event-store'
import type { VerifiedProductBuildTerminalArtifactSetV1 } from './artifact-store'
import { parseProductProductionPortableTaskLedgerV1 } from './task-evidence'
import {
  aggregateProductSourceManifestFromExactRuns,
  createProductReleaseLineageV1,
  portableProductSourcePlan,
  productReleaseUidV1,
  resolveProductSourceReadBoundary,
  validateProductSourceManifest,
} from '../product/source-contracts'
import {
  productProductionTaskUsesWorldGatewayV1,
  parseConfirmedProductBriefV1,
  parseProductProductionSourcePlanV1,
} from './source-contracts'
import type {
  TextOpenWorldCreatorQualityReceiptV1,
  TextOpenWorldCreatorReleaseQualityEvidenceV1,
} from '../open-world/creator-quality-contract'

type PublishCommandV1 = Extract<ProductProductionCommandV1, { type: 'publish' }>

export interface ProductProductionAdoptionIntentV1 {
  schema: 'storyforge.product-production-adoption-intent'
  version: 1
  productionId: number
  productionKey: string
  expectedStateRevision: number
  buildId: number
  buildNumber: number
  controlEpoch: number
  briefHash: string
  planHash: string
  manifestHash: string
  packageHash: string
  previewHash: string
  qualityReportHash: string
  rootTerminalReceiptHash: string
  browserPerformanceReceiptHash: string | null
  mainRoutePlaythroughReceiptHash: string | null
  mediaRuntimeReceiptHash: string | null
  worldReleaseId: number | null
  worldContentHash: string
}

export interface PreparedTextOpenWorldCreatorReleaseV1 {
  sourceKind: 'world-release' | 'novel'
  sourceVersionHash: string
  sourceBoundaryHash: string
  sourcePlanHash: string
  sourcePinHash: string
  sourceManifestHash: string
  artifactSetHash: string
  integrationReportHash: string
  governanceSnapshotHash: string
  releaseQualityReceiptHash: string
}

export interface PreparedProductProductionAdoptionV1 {
  intent: ProductProductionAdoptionIntentV1
  adoptionIntentHash: string
  productType: ProductRuntimePackageV1['productType']
  title: string
  releaseVersion: number
  mediaAssetKeys: string[]
  creatorRelease: PreparedTextOpenWorldCreatorReleaseV1 | null
}

export interface ProductProductionPublishReceiptV1 {
  productionId: number
  buildId: number
  buildNumber: number
  productReleaseId: number
  releaseVersion: number
  releaseContentHash: string
  packageHash: string
  adoptionIntentHash: string
  stateRevision: number
  replayed: boolean
}

interface VerifiedAdoption extends PreparedProductProductionAdoptionV1 {
  scope: WorkspaceScope
  runtimePackage: AnyProductRuntimePackage
  nativePrototype: boolean
  prototypeKind: ReturnType<typeof classifyAvgAuthorPrototypeBriefV1>
  usesOriginalSound: boolean
  usesOriginalVoice: boolean
  artifacts: ProductBuildArtifactRecordV1[]
  mediaArtifacts: Map<string, ProductBuildArtifactRecordV1>
  /** In-memory physical-byte witnesses. They are never serialized into a
   * Release; publish refreshes them immediately before the write transaction
   * and IndexedDB bytes are compared again inside that transaction. */
  terminalBlobProofRows: Map<number, MediaBlobObjectRecordV1 & { id: number }>
  terminalVerification: VerifiedProductBuildTerminalArtifactSetV1
  sourcePlan: ProductSourcePlan | null
  confirmedBrief: ConfirmedProductBriefV1 | null
  sourceManifest: ProductSourceManifest | null
  creatorReleaseAuthority: null | {
    creatorBrief: TextOpenWorldCreatorBriefV1
    sourcePlan: TextOpenWorldCreatorProductionSourcePlanV1
    creatorStart: TextOpenWorldCreatorProductionStartV1
    sourcePin: TextOpenWorldSourcePinV1
    sourceManifest: TextOpenWorldSourceManifestV1
    integrationReport: TextOpenWorldIntegrationReportV1
    governanceSnapshotHash: string
    releaseQuality: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorReleaseQualityEvidenceV1>
  }
  releaseVersion: number
  parentRelease: ProductReleaseLineageV1['parentRelease']
  compatibilityHash: string
  compatibilityStatus: ProductReleaseLineageV1['compatibility']['status']
  qualityReceiptHashes: string[]
  authoritySnapshot: {
    productionRowJson: string
    buildRowJson: string
    briefRowJson: string
    activeArtifactRowsJson: string
    qualityReceiptRowsJson: string
    mediaBlobRowsJson: string
  }
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP02) => new SfProjectCopyError("/source_54a37430cd7ba653911db479", `[product-production-adoption] ${sfErrorP02}`, {p0: sfErrorP02}))(sfCopyParameter(message))
}

function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function canonicalRowsByIdV1<T extends { id?: number }>(rows: T[]): string {
  return canonicalProductProductionJsonV2([...rows]
    .sort((left, right) => (left.id ?? -1) - (right.id ?? -1))
    .map(row => ({ ...row, id: row.id ?? null })))
}

function mediaBlobAuthorityRowV1(row: MediaBlobObjectRecordV1 & { id?: number }): unknown {
  return {
    id: row.id ?? null,
    projectId: row.projectId,
    worldId: row.worldId,
    workId: row.workId,
    contentHash: row.contentHash,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    backend: row.backend,
    storageState: row.storageState,
    opfsPath: row.opfsPath,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function cloneMediaBlobProofRowV1(
  row: MediaBlobObjectRecordV1 & { id: number },
): MediaBlobObjectRecordV1 & { id: number } {
  return { ...row, data: row.data?.slice(0) ?? null }
}

function sameArrayBufferV1(left: ArrayBuffer | null, right: ArrayBuffer | null): boolean {
  if (left === right) return true
  if (!left || !right || left.byteLength !== right.byteLength) return false
  const leftBytes = new Uint8Array(left)
  const rightBytes = new Uint8Array(right)
  for (let index = 0; index < leftBytes.length; index += 1) {
    if (leftBytes[index] !== rightBytes[index]) return false
  }
  return true
}

export function parseProductBuildManifestV1(value: string): ProductBuildManifestV1 {
  let raw: unknown
  try { raw = JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_8b36e7457ac5b3154fcd4e1a",'Build manifest 不是合法 JSON')) }
  const row = object(raw, new SfProjectCopyText("/source_147380a1306e0113c1933066",'Build manifest'))
  exactKeys(row, [
    'schema', 'version', 'productionKey', 'buildNumber', 'briefRevision', 'briefHash', 'planHash',
    'controlEpoch', 'runtimePackageHash', 'artifactReceipts', 'completedGateIds', 'fallbackSummary',
  ], new SfProjectCopyText("/source_147380a1306e0113c1933066",'Build manifest'))
  if (row.schema !== 'storyforge.product-build-manifest' || row.version !== 1
    || !Number.isInteger(row.buildNumber) || !Number.isInteger(row.briefRevision)
    || !Number.isInteger(row.controlEpoch) || !isSha256Hash(row.briefHash)
    || !isSha256Hash(row.planHash) || !isSha256Hash(row.runtimePackageHash)
    || typeof row.productionKey !== 'string' || !row.productionKey.trim()
    || !Array.isArray(row.artifactReceipts) || !Array.isArray(row.completedGateIds)
    || !Array.isArray(row.fallbackSummary)) fail(new SfProjectCopyText("/source_ab22cf10018f16f17b261dc1",'Build manifest 基础字段无效'))
  const artifactReceipts = row.artifactReceipts.map((value, index) => {
    const receipt = object(value, `artifactReceipts[${index}]`)
    exactKeys(receipt, ['artifactKey', 'version', 'contentHash', 'producerReceiptHash'], `artifactReceipts[${index}]`)
    if (typeof receipt.artifactKey !== 'string' || !receipt.artifactKey
      || !Number.isInteger(receipt.version) || Number(receipt.version) < 1
      || !isSha256Hash(receipt.contentHash)
      || (receipt.producerReceiptHash != null && !isSha256Hash(receipt.producerReceiptHash))) {
      fail(((sfDetailP03)=>new SfProjectCopyText("/source_bba24d969b87e2dfd375ff59",`artifactReceipts[${sfDetailP03}] 无效`,{p0:sfDetailP03}))(sfCopyParameter(index)))
    }
    return {
      artifactKey: receipt.artifactKey,
      version: Number(receipt.version),
      contentHash: receipt.contentHash,
      producerReceiptHash: receipt.producerReceiptHash as string | null,
    }
  })
  const completedGateIds = row.completedGateIds.map(value => String(value).trim())
  const fallbackSummary = row.fallbackSummary.map(value => String(value).trim())
  if (completedGateIds.some(value => !value) || fallbackSummary.some(value => !value)
    || new Set(completedGateIds).size !== completedGateIds.length
    || new Set(fallbackSummary).size !== fallbackSummary.length) fail(new SfProjectCopyText("/source_39a66a81ab4f202e22e36196",'Build manifest 数组无效'))
  return {
    schema: 'storyforge.product-build-manifest', version: 1,
    productionKey: row.productionKey.trim(), buildNumber: Number(row.buildNumber),
    briefRevision: Number(row.briefRevision), briefHash: row.briefHash,
    planHash: row.planHash, controlEpoch: Number(row.controlEpoch),
    runtimePackageHash: row.runtimePackageHash, artifactReceipts,
    completedGateIds, fallbackSummary,
  }
}


async function worldContextManifestPointersV1(input: {
  scope: WorkspaceScope
  buildId: number
  worldSourceTaskKeys: string[]
}) {
  const wanted = new Set(input.worldSourceTaskKeys)
  const rows = await db.agentRuns.where('productBuildId').equals(input.buildId).toArray()
  const pointers: Array<{ runId: number; stepId: string; attempt: number; manifestHash: string }> = []
  for (const row of rows) {
    if (!row.id || !row.parentRelation?.startsWith('task:')) continue
    const taskKey = row.parentRelation.slice('task:'.length)
    if (!wanted.has(taskKey)) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    for (const event of snapshot.events) {
      if (event.type !== 'context.assembled') continue
      const isExactAttempt = taskKey === 'p1.source-curation'
        ? event.payload.stepId.startsWith(`${taskKey}.world.source-curation.batch.`)
          && snapshot.projection.steps[event.payload.stepId]?.status === 'succeeded'
          && snapshot.projection.steps[event.payload.stepId]?.attempt === event.payload.attempt
        : event.payload.stepId === taskKey
      if (!isExactAttempt) continue
      pointers.push({
        runId: row.id,
        stepId: event.payload.stepId,
        attempt: event.payload.attempt,
        manifestHash: event.payload.manifestHash,
      })
    }
  }
  return pointers.sort((left, right) => left.runId - right.runId
    || left.stepId.localeCompare(right.stepId) || left.attempt - right.attempt)
}

async function priorReleaseLineageV1(input: {
  workId: number
  productionKey: string
}): Promise<{
  version: number
  parentRelease: ProductReleaseLineageV1['parentRelease']
  sourceManifest: ProductSourceManifest | null
}> {
  const rows = (await db.productReleases.where('workId').equals(input.workId).toArray())
    .filter(row => row.productionKey === input.productionKey)
    .sort((left, right) => right.version - left.version)
  const latest = rows[0]
  if (!latest) return { version: 1, parentRelease: null, sourceManifest: null }
  const manifest = await verifyProductReleaseManifest(latest.manifestJson, { ttrpgProtocol: 2 })
  const creatorSource = 'schema' in manifest.sourceContracts
    && manifest.sourceContracts.schema === 'storyforge.text-open-world-creator-release-source-contracts'
  return {
    version: latest.version + 1,
    parentRelease: {
      releaseUid: manifest.lineage.releaseUid,
      releaseHash: manifest.lineage.releaseHash,
    },
    sourceManifest: creatorSource ? null : manifest.sourceContracts.sourceManifest as ProductSourceManifest,
  }
}

async function inspectAdoption(scope: WorkspaceScope, productionId: number): Promise<VerifiedAdoption> {
  const production = await db.productProductions.get(productionId)
  if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
    fail(new SfProjectCopyText("/source_31ae0054cc907674aa9fc54f",'Production 不存在或跨 Work'))
  }
  if (production.status !== 'preview-ready' || production.currentBuildNumber == null
    || production.currentBriefRevision == null) fail(new SfProjectCopyText("/source_118d571c7caf05b47220b0e4",'Production 尚未达到可发布状态'))
  const [build, briefRow] = await Promise.all([
    db.productBuilds.where('[productionId+buildNumber]').equals([production.id!, production.currentBuildNumber]).first(),
    db.productProductionBriefs.where('[productionId+revision]').equals([production.id!, production.currentBriefRevision]).first(),
  ])
  if (!build || !briefRow || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
    || !['preview-ready', 'release-ready'].includes(build.status) || briefRow.status !== 'authorized'
    || build.briefRevision !== briefRow.revision || build.briefHash !== briefRow.briefHash
    || build.controlEpoch !== production.controlEpoch || !build.rootTerminalReceiptHash) {
    fail(new SfProjectCopyText("/source_455162ef4294ba276cef962d",'Build/Brief/status/epoch 绑定不满足发布条件'))
  }
  const creatorDerived = briefRow.briefKind === 'text-open-world-creator-v1'
    ? await (async () => {
        const { readTextOpenWorldCreatorDerivedBuildAuthorityV1 } = await import(
          '../open-world/creator-derived-authority'
        )
        const authority = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
          scope, buildId: build.id!,
        })
        if (authority.production.id !== production.id || authority.build.id !== build.id
          || authority.briefRow.id !== briefRow.id
          || authority.contracts.creatorBrief.briefHash !== briefRow.briefHash) {
          fail(new SfProjectCopyText("/source_37b6efdf4787026751735685",'Creator派生授权与当前Production/Build/Brief不闭合'))
        }
        return authority
      })()
    : null
  const brief = creatorDerived?.contracts.executionBrief
    ?? parseProductProductionBriefV3(briefRow.briefJson)
  if (creatorDerived == null && await hashProductProductionValueV2(brief) !== briefRow.briefHash) {
    fail(new SfProjectCopyText("/source_7311f6462c7e69eb0b249f3a",'Brief hash 校验失败'))
  }
  const preview = await verifyProductBuildPreviewManifest(build.previewManifestJson, { ttrpgProtocol: 2 })
  if (preview.previewHash !== build.previewHash || preview.buildManifestHash !== build.manifestHash
    || preview.packageHash !== build.packageHash || preview.productionKey !== production.productionKey
    || preview.buildNumber !== build.buildNumber || preview.runtimePackage.sourceWorld.contentHash !== brief.source.worldContentHash) {
    fail(new SfProjectCopyText("/source_62efad3f3ecd1771b793b67c",'Preview 与 Build/Brief 不闭合'))
  }
  const { prototypeKind, usesOriginalSound, usesOriginalVoice } = await assertAvgPrototypeBuildWriteEnabledV1(scope,build.id!,brief)
  const nativePrototype=prototypeKind!==null&&preview.version===2
  if(preview.version===2&&!nativePrototype)fail(new SfProjectCopyText("/source_29ed4592eb8986fa57ab8e13",'V2 当前只支持已登记的 AVG 作者本地原型发布'))
  const mediaRuntimeRequired = (avgRuntimeStage(preview.runtimePackage)?.assets.length??0)>0 || brief.media.requiredMediaKinds.length > 0
  const [browserPerformance, mainRoutePlaythrough, mediaRuntime] = brief.qualityProfile === 'commercial-candidate' || nativePrototype
    ? await Promise.all([
      nativePrototype?Promise.resolve(null):requirePassedProductBrowserPerformanceGateV1({ scope, productBuildId: build.id! }),
      requirePassedProductBuildMainRouteGateV1({ scope, productBuildId: build.id! }),
      mediaRuntimeRequired
        ? requirePassedProductMediaRuntimeGateV1({ scope, productBuildId: build.id! })
        : Promise.resolve(null),
    ])
    : [null, null, null]
  if (build.status !== 'release-ready') fail(new SfProjectCopyText("/source_08f13f39b576073f93a33274",'Build 尚未通过全部发布硬门'))
  const plan = parseProductProductionPlanV3(build.planJson, brief, briefRow.briefHash)
  if (await hashProductProductionValueV2(plan) !== build.planHash
    || plan.buildNumber !== build.buildNumber || plan.controlEpoch !== build.controlEpoch) fail(new SfProjectCopyText("/source_17cdf836769a44f05253ae34",'Plan hash/Build 绑定失败'))
  const manifest = parseProductBuildManifestV1(build.manifestJson)
  if (await hashProductProductionValueV2(manifest) !== build.manifestHash
    || manifest.productionKey !== production.productionKey || manifest.buildNumber !== build.buildNumber
    || manifest.briefRevision !== briefRow.revision || manifest.briefHash !== briefRow.briefHash
    || manifest.planHash !== build.planHash || manifest.controlEpoch !== build.controlEpoch
    || manifest.runtimePackageHash !== build.packageHash) fail(new SfProjectCopyText("/source_581bc1ffd95eb1db10b2d963",'Build manifest hash/指针校验失败'))
  const quality = parseProductBuildQualityReportV1(build.qualityReportJson)
  if (await hashProductProductionValueV2(quality) !== build.qualityReportHash
    || quality.buildNumber !== build.buildNumber || quality.packageHash !== build.packageHash
    || !quality.playable || (!quality.releaseReady && !nativePrototype) || quality.hardGateResults.some(gate => !gate.passed)
    || nativePrototype && !avgPrototypeTechnicalQualitySatisfiedV1({brief,runtimePackage:preview.runtimePackage,quality,buildNumber:build.buildNumber,packageHash:build.packageHash})) {
    fail(new SfProjectCopyText("/source_0d4fff1cfbab14dc41491ce5",'Quality report 未通过发布硬门'))
  }
  const hardGates = new Set(quality.hardGateResults.filter(gate => gate.passed).map(gate => gate.gateId))
  if (brief.completionContract.requiredGateIds.some(gate => !hardGates.has(gate))
    || brief.completionContract.requiredGateIds.some(gate => !manifest.completedGateIds.includes(gate))) {
    fail(new SfProjectCopyText("/source_e1a725096c31426045d1acd5",'Brief 要求的完成门未全部进入质量报告和 Build manifest'))
  }

  const artifacts = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
    .filter(row => row.status === 'accepted' || row.status === 'carried-forward')
    .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey) || left.version - right.version)
  if (!artifacts.length || new Set(artifacts.map(row => row.artifactKey)).size !== artifacts.length
    || artifacts.some(row => row.controlEpoch !== build.controlEpoch)) fail(new SfProjectCopyText("/source_1714a17b65054d455529beaa",'Artifact 集合存在重复 key 或旧 epoch'))
  const receipts = artifacts.map(row => ({
    artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash,
    producerReceiptHash: row.producerReceiptHash,
  }))
  if (canonicalProductProductionJsonV2(receipts) !== canonicalProductProductionJsonV2(manifest.artifactReceipts)) {
    fail(new SfProjectCopyText("/source_dd0d3f845157c58ea6e16c1a",'Build manifest 未完整且唯一地覆盖 accepted Artifacts'))
  }
  const terminalArtifactKeys = productProductionTerminalArtifactKeysV1(brief.intent.productType)
  const packageArtifact = artifacts.find(row => row.artifactKey === terminalArtifactKeys.runtimePackage)
  const qualityArtifact = artifacts.find(row => row.artifactKey === terminalArtifactKeys.qualityReport)
  if (!packageArtifact || packageArtifact.contentHash !== build.packageHash
    || !qualityArtifact || qualityArtifact.contentHash !== build.qualityReportHash) fail(new SfProjectCopyText("/source_a9d0c2ba49225cb17453db6c",'Runtime/Quality Artifact 缺失'))
  let rootReceiptVerification = await verifyProductBuildRootTerminalReceiptV1({
    planHash: build.planHash, manifestHash: build.manifestHash, packageHash: build.packageHash,
    qualityReportHash: build.qualityReportHash, controlEpoch: build.controlEpoch,
    budgetLedgerJson: build.budgetLedgerJson, artifacts,
    expectedReceiptHash: build.rootTerminalReceiptHash ?? '',
  })
  if (!rootReceiptVerification.valid && build.rootBudgetEvidenceJson) {
    await verifyStoredProductBuildRootBudgetEvidenceV1({ scope, build, artifacts })
    rootReceiptVerification = { valid: true, version: 2 }
  }
  if (!rootReceiptVerification.valid) fail(new SfProjectCopyText("/source_6ee560078452b90c3f8995e8",'root terminal receipt 校验失败'))
  if (rootReceiptVerification.version !== 2) {
    fail(new SfProjectCopyText("/source_c8812847c27260160d76472b",'legacy root terminal receipt 仅供只读兼容；正式发布前必须重新生产 v2 Build'))
  }
  // A v2 row seal alone is not sufficient publication authority: every
  // producer/synthetic Run, event stream, checkpoint and carried lineage must
  // still make that seal true. Use the same complete terminal verifier as the
  // scheduler, then bind its raw read set into the publish transaction below.
  // Dynamic import avoids a static adoption <-> artifact-store module cycle.
  const { verifyProductBuildTerminalArtifactSetV1 } = await import('./artifact-store')
  const terminalVerification = await verifyProductBuildTerminalArtifactSetV1({
    scope,
    productionId: production.id!,
    buildId: build.id!,
    expectedControlEpoch: build.controlEpoch,
    expectedPlanHash: build.planHash,
  })
  const activeArtifactRowsJson = canonicalProductProductionJsonV2(
    artifacts.map(row => ({ ...row, id: row.id ?? null })),
  )
  if (terminalVerification.artifactReadSetJson !== activeArtifactRowsJson) {
    fail(new SfProjectCopyText("/source_b9c3f95c6f429aee5145ab7e",'terminal verifier 与发布 Artifact 集合不一致'))
  }
  const terminalBlobProofRows = new Map<number, MediaBlobObjectRecordV1 & { id: number }>(
    [...terminalVerification.physicalBlobProofRows].map(([blobId, row]) => [
      blobId,
      cloneMediaBlobProofRowV1(row),
    ]),
  )
  const root = await readAgentRunV1(scope, terminalVerification.casReadSet.targetRootRunId)
  const rootBoundary = root.contract.scope.productProduction
  const rootStep = root.projection.steps['$join']
  const portableTaskLedger = parseProductProductionPortableTaskLedgerV1({
    budgetLedgerJson: build.budgetLedgerJson,
    plan,
  })
  const expectedRootOutputHash = await hashProductProductionValueV2({
    manifestHash: build.manifestHash,
    taskReceipts: plan.tasks.map(task => ({
      taskKey: task.taskKey,
      receiptHash: portableTaskLedger.find(row => row.taskKey === task.taskKey)!.terminalReceiptHash,
    })),
  })
  if (root.run.projectId !== scope.projectId || root.run.workId !== scope.workId
    || root.run.productBuildId !== build.id || root.run.parentRunId != null
    || root.run.parentRelation != null || root.run.status !== 'completed'
    || root.projection.state !== 'completed'
    || root.run.terminalReceiptHash !== build.rootTerminalReceiptHash
    || root.projection.terminalReceiptHash !== build.rootTerminalReceiptHash
    || !rootBoundary || rootBoundary.productBuildId !== build.id
    || rootBoundary.buildNumber !== build.buildNumber
    || rootBoundary.controlEpoch !== build.controlEpoch
    || rootBoundary.planHash !== build.planHash || rootBoundary.taskKey !== '$root'
    || rootStep?.status !== 'succeeded' || rootStep.attempt !== 1
    || rootStep.outputHash !== expectedRootOutputHash) {
    fail(new SfProjectCopyText("/source_03c21ca3e2f30bde47272865",'root Run/terminal receipt 不是当前 Build 的完整发布证明'))
  }

  const prior = await priorReleaseLineageV1({
    workId: scope.workId,
    productionKey: production.productionKey,
  })
  let sourcePlan: ProductSourcePlan | null = null
  let confirmedBrief: ConfirmedProductBriefV1 | null = null
  let sourceManifest: ProductSourceManifest | null = null
  let creatorReleaseAuthority: VerifiedAdoption['creatorReleaseAuthority'] = null
  let creatorRelease: PreparedTextOpenWorldCreatorReleaseV1 | null = null
  let worldReleaseId: number | null
  let worldContentHash: string
  if (creatorDerived) {
    const [{
      readAcceptedTextOpenWorldSourcePinBundleV1,
      validateTextOpenWorldSourcePinV1,
      verifyTextOpenWorldSourcePinAvailabilityV1,
    }, {
      validateTextOpenWorldSourceManifestForReleaseV1,
      creatorReleaseArtifactReceiptsFromRowsV1,
    }, {
      validateTextOpenWorldIntegrationReportV1,
    }, {
      readTextOpenWorldCreatorQualityWorkspaceV1,
    }] = await Promise.all([
      import('../open-world/source-pin'),
      import('../open-world/creator-release-contract'),
      import('../open-world/runtime-package-production'),
      import('../open-world/creator-quality'),
    ])
    const pinRows = await readAcceptedTextOpenWorldSourcePinBundleV1({ scope, buildId: build.id! })
    let pinValue: unknown
    try { pinValue = JSON.parse(pinRows.pinArtifact.payloadJson) }
    catch { fail(new SfProjectCopyText("/source_9c906373c6de35ae055df4c5",'Creator SourcePin Artifact JSON损坏')) }
    const sourcePin = await validateTextOpenWorldSourcePinV1(pinValue)
    const sourceManifestArtifact = artifacts.find(row => row.artifactKey === 'text-open-world.source-manifest')
    const integrationArtifact = artifacts.find(row => row.artifactKey === 'text-open-world.integration-report')
    if (!sourceManifestArtifact || !integrationArtifact) {
      fail(new SfProjectCopyText("/source_f0c08311700dc1e9f68dbacf",'Creator Release缺少SourceManifest或V3 IntegrationReport'))
    }
    let sourceManifestValue: unknown
    let integrationValue: unknown
    try {
      sourceManifestValue = JSON.parse(sourceManifestArtifact.payloadJson)
      integrationValue = JSON.parse(integrationArtifact.payloadJson)
    } catch { fail(new SfProjectCopyText("/source_7a326d354246c4f328b38997",'Creator Release来源或装配Artifact JSON损坏')) }
    const creatorSourceManifest = await validateTextOpenWorldSourceManifestForReleaseV1(
      sourcePin,
      sourceManifestValue as TextOpenWorldSourceManifestV1,
    )
    if (preview.runtimePackage.version !== 1) fail(new SfProjectCopyText("/source_b378a29db67920bdac516503",'Creator Release 必须使用 V1 RuntimePackage'))
    const integrationReport = await validateTextOpenWorldIntegrationReportV1({
      runtimePackage: parseProductRuntimePackageV1(preview.runtimePackage),
      report: integrationValue as TextOpenWorldIntegrationReportV1,
      expectedPlanHash: build.planHash,
    })
    if (sourceManifestArtifact.contentHash !== await hashProductProductionValueV2(creatorSourceManifest)
      || integrationArtifact.contentHash !== await hashProductProductionValueV2(integrationReport)) {
      fail(new SfProjectCopyText("/source_249600d306e5b73aa5b3bbd3",'Creator来源或装配Artifact行Hash不匹配'))
    }
    const qualityWorkspace = await readTextOpenWorldCreatorQualityWorkspaceV1({
      scope, productionId: production.id!, expectedBuildId: build.id!,
    })
    if (!qualityWorkspace.releaseQualityReady || !qualityWorkspace.releaseQualityReceipt) {
      fail(((sfDetailP04)=>new SfProjectCopyText("/source_b9740ade8fb780dfcd4b9f9a",`Creator Build未通过G5-09发布质量门:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(qualityWorkspace.blockers.join('；') || 'unknown')))
    }
    const creatorSourcePlan = creatorDerived.contracts.sourcePlan
    const availability = await verifyTextOpenWorldSourcePinAvailabilityV1({ scope, pin: sourcePin })
    if (creatorSourcePlan.productInstanceKey !== production.productionKey
      || creatorSourcePlan.sourceKind !== sourcePin.sourceKind
      || creatorSourcePlan.sourceVersionHash !== sourcePin.sourceVersionHash
      || creatorSourcePlan.expectedSourceBoundaryHash !== sourcePin.sourceBoundaryHash
      || creatorSourceManifest.sourcePinHash !== sourcePin.pinHash
      || integrationReport.sourcePinHash !== sourcePin.pinHash) {
      fail(new SfProjectCopyText("/source_922c52a5dd0faae3573ab4c0",'Creator SourcePlan/SourcePin/P1/V3来源链不闭合'))
    }
    if (availability.kind === 'world-release') {
      worldReleaseId = availability.worldReference.localReleaseRecordId
      if (briefRow.sourceWorldReleaseId !== worldReleaseId
        || availability.worldReference.releaseHash !== creatorSourcePlan.sourceVersionHash) {
        fail(new SfProjectCopyText("/source_b574c3d5293e55a60cb4c53e",'Creator WorldRelease本地locator与冻结来源不闭合'))
      }
    } else {
      worldReleaseId = null
      if (briefRow.sourceWorldReleaseId !== null) fail(new SfProjectCopyText("/source_35b9034764571876a93d0c54",'Creator小说来源不得携带WorldRelease locator'))
    }
    worldContentHash = creatorSourcePlan.sourceVersionHash
    const artifactReceipts = creatorReleaseArtifactReceiptsFromRowsV1(artifacts)
    const artifactSetHash = await hashProductProductionValueV2(artifactReceipts)
    creatorReleaseAuthority = {
      creatorBrief: creatorDerived.contracts.creatorBrief,
      sourcePlan: creatorSourcePlan,
      creatorStart: creatorDerived.contracts.start,
      sourcePin,
      sourceManifest: creatorSourceManifest,
      integrationReport,
      governanceSnapshotHash: qualityWorkspace.governanceSnapshotHash,
      releaseQuality: qualityWorkspace.releaseQualityReceipt,
    }
    creatorRelease = {
      sourceKind: creatorSourcePlan.sourceKind,
      sourceVersionHash: creatorSourcePlan.sourceVersionHash,
      sourceBoundaryHash: creatorSourcePlan.expectedSourceBoundaryHash,
      sourcePlanHash: creatorSourcePlan.planHash,
      sourcePinHash: sourcePin.pinHash,
      sourceManifestHash: creatorSourceManifest.manifestHash,
      artifactSetHash,
      integrationReportHash: integrationReport.integrationReportHash,
      governanceSnapshotHash: qualityWorkspace.governanceSnapshotHash,
      releaseQualityReceiptHash: qualityWorkspace.releaseQualityReceipt.receiptHash,
    }
  } else {
    await readProductProductionBuildWorldScopeV1({scope, productionId: production.id!, buildId: build.id!, brief})
    sourcePlan = await parseProductProductionSourcePlanV1(briefRow)
    confirmedBrief = await parseConfirmedProductBriefV1({ row: briefRow, sourcePlan })
    if (sourcePlan.productType !== brief.intent.productType
      || sourcePlan.productInstanceKey !== production.productionKey
      || sourcePlan.worldReference.releaseHash !== brief.source.worldContentHash) {
      fail(new SfProjectCopyText("/source_fa899d3305722e67e7ea969a",'SourcePlan/ConfirmedBrief 与 Production/Brief/WorldRelease 不闭合'))
    }
    await resolveProductSourceReadBoundary(sourcePlan)
    const pointers = await worldContextManifestPointersV1({
      scope,
      buildId: build.id!,
      worldSourceTaskKeys: plan.tasks.filter(productProductionTaskUsesWorldGatewayV1).map(task => task.taskKey),
    })
    sourceManifest = pointers.length > 0
      ? await aggregateProductSourceManifestFromExactRuns({
        scope,
        sourcePlan,
        runContextManifests: pointers,
      })
      : prior.sourceManifest && prior.sourceManifest.sourcePlanHash === sourcePlan.planHash
        ? await validateProductSourceManifest({ sourceManifest: prior.sourceManifest, sourcePlan })
        : fail(new SfProjectCopyText("/source_b4423790bbb50d95637f8084",'当前 Build 没有真实世界读取 ContextManifestV3，且不存在可继承的同 SourcePlan 来源清单'))
    worldReleaseId = sourcePlan.worldReference.localReleaseRecordId
    worldContentHash = sourcePlan.worldReference.releaseHash
  }
  let compatibilityBody: unknown
  try { compatibilityBody = JSON.parse(build.compatibilityJson) }
  catch { fail(new SfProjectCopyText("/source_55a729ff4fb6292a12d1667d",'Build compatibility JSON 损坏')) }
  const compatibilityHash = await hashProductProductionValueV2(compatibilityBody)
  const compatibilityLevel = object(compatibilityBody, new SfProjectCopyText("/source_5de819068e82f2eb3d268bb5",'Build compatibility')).level
  const compatibilityStatus: ProductReleaseLineageV1['compatibility']['status'] = prior.parentRelease == null
    ? 'initial'
    : compatibilityLevel === 'compatible'
      ? 'compatible'
      : compatibilityLevel === 'restart-recommended'
        ? 'requires-migration'
        : 'incompatible'
  const qualityReceiptHashes = [
    build.rootTerminalReceiptHash,
    build.manifestHash,
    build.qualityReportHash,
    browserPerformance?.gateReceipt.receiptHash ?? null,
    mainRoutePlaythrough?.gateReceipt.receiptHash ?? null,
    mediaRuntime?.gateReceipt.receiptHash ?? null,
    creatorReleaseAuthority?.releaseQuality.receiptHash ?? null,
    creatorReleaseAuthority?.releaseQuality.evidence.hardGateReceiptHash ?? null,
    creatorReleaseAuthority?.releaseQuality.evidence.semanticDecisionReceiptHash ?? null,
    creatorReleaseAuthority?.releaseQuality.evidence.grayboxReceiptHash ?? null,
    creatorReleaseAuthority?.releaseQuality.evidence.calibrationReceiptHash ?? null,
    creatorReleaseAuthority?.releaseQuality.evidence.visualReviewReceiptHash ?? null,
    ...(creatorReleaseAuthority?.releaseQuality.evidence.issueReceiptHashes ?? []),
    ...(creatorReleaseAuthority?.releaseQuality.evidence.issueWaiverReceiptHashes ?? []),
  ].filter((value): value is string => value != null)

  const mediaArtifacts = new Map<string, ProductBuildArtifactRecordV1>()
  const runtimeAssets = avgRuntimeStage(preview.runtimePackage)?.assets ?? []
  const avgMediaRights = nativePrototype
    ? await (await import('../avg/assembly-media-rights')).readAvgPrototypeMediaRightsV1({ scope, buildId: build.id!,
      expectedBuildRevision: build.stateRevision, controlEpoch: build.controlEpoch })
    : null
  if (preview.mediaBindings.length !== runtimeAssets.length) fail(new SfProjectCopyText("/source_96d295749da4cad3c3c00cc9",'Release-ready Preview 必须绑定全部 RuntimePackage 媒资'))
  for (const asset of runtimeAssets) {
    const binding = preview.mediaBindings.find(row => row.assetKey === asset.assetKey)
    const artifact = binding ? artifacts.find(row => row.artifactKey === binding.artifactKey) : null
    if (!binding || !artifact || artifact.blobObjectId == null || artifact.contentHash !== asset.blobContentHash
      || artifact.mimeType !== asset.mimeType || artifact.byteSize !== asset.byteSize) fail(((sfDetailP05)=>new SfProjectCopyText("/source_a848ea49d7ce8aeb4e0e339b",`媒资 Artifact 绑定无效:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(asset.assetKey)))
    const rights = object(JSON.parse(artifact.rightsJson), `rights:${artifact.artifactKey}`)
    if(nativePrototype){
      if(avgMediaRights?.get(asset.assetKey)!==canonicalProductProductionJsonV2(rights)
        ||canonicalProductProductionJsonV2(JSON.parse(artifact.metadataJson))!==canonicalProductProductionJsonV2(asset))fail(((sfDetailP06)=>new SfProjectCopyText("/source_bdd1207704fa63eab0d254ab",`AVG 本地原型媒资缺少准确作者采用及授权声明:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(artifact.artifactKey)))
    }else if (rights.commercialUse !== true || typeof rights.license !== 'string' || !rights.license.trim()) {
      fail(((sfDetailP07)=>new SfProjectCopyText("/source_9ca9c1d09c8fd79fb917764d",`媒资商业权利不完整:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(artifact.artifactKey)))
    }
    const blob = await db.mediaBlobObjects.get(artifact.blobObjectId)
    if (!blob || blob.id == null
      || !await assertRecordInScope(scope, 'mediaBlobObjects', blob, { owner: 'work' })
      || blob.contentHash !== asset.blobContentHash || blob.mimeType !== asset.mimeType
      || blob.byteSize !== asset.byteSize) fail(((sfDetailP08)=>new SfProjectCopyText("/source_420787c881391c817a983eb1",`媒资物理对象不匹配:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(asset.assetKey)))
    await readVerifiedMediaBlobObjectData(blob)
    const terminalProof = terminalBlobProofRows.get(blob.id)
    if (!terminalProof
      || canonicalProductProductionJsonV2(mediaBlobAuthorityRowV1(terminalProof))
        !== canonicalProductProductionJsonV2(mediaBlobAuthorityRowV1(blob))) {
      fail(((sfDetailP09)=>new SfProjectCopyText("/source_b6897331b19092b1926d9353",`Runtime 媒资未进入完整 terminal 物理证明:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(asset.assetKey)))
    }
    mediaArtifacts.set(asset.assetKey, artifact)
  }
  if (preview.runtimePackage.sourceWorld.contentHash !== worldContentHash) {
    fail(new SfProjectCopyText("/source_8386bb61075b6c37eb5bb39f",'RuntimePackage来源Hash与正式来源合同不一致'))
  }
  if (!creatorReleaseAuthority && sourcePlan && (
    // The frozen Brief is historical input. Its original local locator is
    // never rewritten under the Brief hash during a complete project import.
    sourcePlan.worldReference.localReleaseRecordId !== briefRow.sourceWorldReleaseId
    || sourcePlan.worldReference.releaseHash !== brief.source.worldContentHash
    || sourcePlan.worldReference.releaseHash !== briefRow.sourceWorldContentHash
  )) {
    fail(new SfProjectCopyText("/source_14ff534141c8631b6e0bd424",'WorldReference 来源绑定失败'))
  }

  const intent: ProductProductionAdoptionIntentV1 = {
    schema: 'storyforge.product-production-adoption-intent', version: 1,
    productionId: production.id!, productionKey: production.productionKey,
    expectedStateRevision: production.stateRevision, buildId: build.id!, buildNumber: build.buildNumber,
    controlEpoch: build.controlEpoch, briefHash: build.briefHash, planHash: build.planHash,
    manifestHash: build.manifestHash, packageHash: build.packageHash, previewHash: build.previewHash,
    qualityReportHash: build.qualityReportHash, rootTerminalReceiptHash: build.rootTerminalReceiptHash,
    browserPerformanceReceiptHash: browserPerformance?.gateReceipt.receiptHash ?? null,
    mainRoutePlaythroughReceiptHash: mainRoutePlaythrough?.gateReceipt.receiptHash ?? null,
    mediaRuntimeReceiptHash: mediaRuntime?.gateReceipt.receiptHash ?? null,
    worldReleaseId,
    worldContentHash,
  }
  const qualityReceiptRows = await db.productQualityGateReceipts
    .where('buildId').equals(build.id!).toArray()
  for (const required of [
    browserPerformance?.gateReceipt ?? null,
    mainRoutePlaythrough?.gateReceipt ?? null,
    mediaRuntime?.gateReceipt ?? null,
  ].filter((value): value is NonNullable<typeof browserPerformance>['gateReceipt'] => value != null)) {
    const latest = qualityReceiptRows
      .filter(row => row.gateId === required.gateId)
      .sort((left, right) => right.createdAt - left.createdAt || (right.id ?? -1) - (left.id ?? -1))[0]
    if (!latest || latest.status !== 'passed' || latest.receiptHash !== required.receiptHash) {
      fail(((sfDetailP010)=>new SfProjectCopyText("/source_2c29a7c94b82e8830fb4bb10",`商业质量门在发布快照冻结前已被更新:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(required.gateId)))
    }
  }
  return {
    nativePrototype,prototypeKind,usesOriginalSound,usesOriginalVoice,scope, intent, adoptionIntentHash: await hashProductProductionValueV2(intent),
    productType: preview.runtimePackage.productType, title: preview.runtimePackage.definition.title,
    mediaAssetKeys: runtimeAssets.map(asset => asset.assetKey).sort(),
    creatorRelease,
    runtimePackage: preview.runtimePackage, artifacts, mediaArtifacts, terminalBlobProofRows,
    terminalVerification,
    sourcePlan,
    confirmedBrief,
    sourceManifest,
    creatorReleaseAuthority,
    releaseVersion: prior.version,
    parentRelease: prior.parentRelease,
    compatibilityHash,
    compatibilityStatus,
    qualityReceiptHashes,
    authoritySnapshot: {
      productionRowJson: canonicalProductProductionJsonV2({ ...production, id: production.id ?? null }),
      buildRowJson: canonicalProductProductionJsonV2({ ...build, id: build.id ?? null }),
      briefRowJson: canonicalProductProductionJsonV2({ ...briefRow, id: briefRow.id ?? null }),
      activeArtifactRowsJson: canonicalRowsByIdV1(artifacts),
      qualityReceiptRowsJson: canonicalRowsByIdV1(qualityReceiptRows),
      mediaBlobRowsJson: canonicalProductProductionJsonV2([...terminalBlobProofRows.values()]
        .map(mediaBlobAuthorityRowV1)
        .sort((left, right) => Number((left as { id: number }).id) - Number((right as { id: number }).id))),
    },
  }
}

export async function prepareProductProductionAdoption(input: {
  scope: WorkspaceScope
  productionId: number
}): Promise<PreparedProductProductionAdoptionV1> {
  input = structuredClone({
    scope: { projectId: input.scope.projectId, worldId: input.scope.worldId, workId: input.scope.workId },
    productionId: input.productionId,
  })
  const scope = await resolveScope({ scope: input.scope })
  const verified = await inspectAdoption(scope, input.productionId)
  return {
    intent: verified.intent, adoptionIntentHash: verified.adoptionIntentHash,
    productType: verified.productType, title: verified.title, releaseVersion: verified.releaseVersion,
    mediaAssetKeys: verified.mediaAssetKeys,
    creatorRelease: verified.creatorRelease,
  }
}

/** Read-only packaging boundary used by the community exporter. It composes
 * the same immutable Release contract as publish without writing a Release. */
export async function prepareCommunityPrototypeProductReleaseV1(input: {
  scope: WorkspaceScope
  productionId: number
}): Promise<{
  productBuildId: number
  preview: ProductBuildPreviewManifestV1
  productRelease: { contentHash: string; manifest: ProductReleaseManifestV1 }
}> {
  const scope = await resolveScope({ scope: input.scope })
  const verified = await inspectAdoption(scope, input.productionId)
  if(verified.runtimePackage.version!==1)fail(new SfProjectCopyText("/source_948a2402ad5498bfba2c6d1b",'AVG 本地原型尚未取得社区分发验收'))
  if (verified.creatorReleaseAuthority || !verified.sourcePlan
    || !verified.confirmedBrief || !verified.sourceManifest) {
    fail(new SfProjectCopyText("/source_789add4ec6fb4f40b025034e",'社区候选包当前只支持共享WorldRelease来源产品'))
  }
  // Preserve this legacy community format's protocol-1 boundary. Normal
  // author publication below explicitly reads the current versioned package.
  const runtimePackage = parseProductRuntimePackageV1(verified.runtimePackage)
  const productionProvenance: NonNullable<ProductReleaseManifestV1['productionProvenance']> = {
    productionKey: verified.intent.productionKey,
    buildNumber: verified.intent.buildNumber,
    buildManifestHash: verified.intent.manifestHash,
    rootTerminalReceiptHash: verified.intent.rootTerminalReceiptHash,
  }
  const portableSourcePlan = await portableProductSourcePlan(verified.sourcePlan)
  const sourceContracts = {
    sourcePlan: portableSourcePlan,
    confirmedBrief: verified.confirmedBrief,
    sourceManifest: verified.sourceManifest,
  }
  const identityBody: Omit<ProductReleaseManifestV1, 'releaseIdentityHash' | 'lineage'> = {
    schema: 'storyforge.product-release', version: 1,
    productType: runtimePackage.productType,
    sourceWorldRelease: { contentHash: runtimePackage.sourceWorld.contentHash },
    runtimePackage,
    packageHash: await hashProductProductionValueV2(runtimePackage),
    productionProvenance,
    sourceContracts,
  }
  const releaseIdentityHash = await productReleaseIdentityHashV1(identityBody)
  const releaseCreatedAt = Date.now()
  const releaseUid = productReleaseUidV1({
    productType: verified.productType,
    productInstanceKey: verified.intent.productionKey,
    releaseVersion: verified.releaseVersion,
    releaseHash: releaseIdentityHash,
  })
  const lineage = await createProductReleaseLineageV1({
    productType: verified.productType,
    productInstanceKey: verified.intent.productionKey,
    releaseUid,
    releaseVersion: verified.releaseVersion,
    releaseHash: releaseIdentityHash,
    parentRelease: verified.parentRelease,
    worldReference: verified.sourcePlan.worldReference,
    sourcePlan: portableSourcePlan,
    sourceManifest: verified.sourceManifest,
    confirmedBrief: verified.confirmedBrief,
    build: {
      buildUid: `GB-${encodeURIComponent(verified.intent.productionKey)}-b${verified.intent.buildNumber}-${verified.intent.manifestHash.slice(0, 24)}`,
      buildHash: verified.intent.manifestHash,
    },
    quality: { passed: true, receiptHashes: verified.qualityReceiptHashes },
    compatibility: {
      status: verified.compatibilityStatus,
      protocolVersion: 1,
      evidenceHashes: [verified.compatibilityHash],
    },
    createdAt: releaseCreatedAt,
  })
  const manifest = await createProductReleaseManifestV1({
    runtimePackage,
    productionProvenance,
    sourceContracts,
    lineage,
  })
  return {
    productBuildId: verified.intent.buildId,
    preview: await verifyProductBuildPreviewManifestV1(
      (await db.productBuilds.get(verified.intent.buildId))!.previewManifestJson,
    ),
    productRelease: {
      manifest,
      contentHash: await hashProductProductionValueV2(manifest),
    },
  }
}

async function materializeReleaseMedia(
  verified: VerifiedAdoption,
  productReleaseId: number,
  now: number,
): Promise<void> {
  for (const asset of avgRuntimeStage(verified.runtimePackage)?.assets ?? []) {
    const artifact = verified.mediaArtifacts.get(asset.assetKey)!
    const existing = await db.productMediaAssets
      .where('[productReleaseId+assetKey+version]')
      .equals([productReleaseId, asset.assetKey, asset.version]).first()
    if (existing) {
      if (existing.contentHash !== asset.contentHash || existing.mimeType !== asset.mimeType
        || existing.byteSize !== asset.byteSize || existing.kind !== asset.kind
        || existing.ownerKind !== 'release' || existing.productRuntimeSessionId !== null
        || existing.productType !== verified.productType) fail(((sfDetailP011)=>new SfProjectCopyText("/source_ccd57732ae56aeac3a2b6511",`正式媒资版本冲突:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(asset.assetKey)))
      const blob = await db.productMediaBlobs.where('mediaAssetId').equals(existing.id!).first()
      if (!blob || blob.blobObjectId !== artifact.blobObjectId) fail(((sfDetailP012)=>new SfProjectCopyText("/source_62dca4fc0e17f9d8353ae885",`正式媒资二进制绑定冲突:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(asset.assetKey)))
      continue
    }
    const row = stampNewRecord(verified.scope, 'productMediaAssets', {
      projectId: verified.scope.projectId, worldId: verified.scope.worldId, workId: verified.scope.workId,
      ownerKind: 'release', productType: verified.productType,
      productReleaseId, productRuntimeSessionId: null,
      assetKey: asset.assetKey, version: asset.version, kind: asset.kind, name: asset.name,
      mimeType: asset.mimeType, byteSize: asset.byteSize, width: asset.width, height: asset.height,
      durationMs: asset.durationMs, contentHash: asset.contentHash, source: asset.source,
      license: asset.license, altText: asset.altText, characterTag: asset.characterTag,
      sceneTag: asset.sceneTag, createdAt: now, updatedAt: now,
    } satisfies ProductMediaAsset, { owner: 'work' })
    const mediaAssetId = await db.productMediaAssets.add(row) as number
    await db.productMediaBlobs.add(stampNewRecord(verified.scope, 'productMediaBlobs', {
      projectId: verified.scope.projectId, worldId: verified.scope.worldId, workId: verified.scope.workId,
      mediaAssetId, blobObjectId: artifact.blobObjectId!, data: null, createdAt: now,
    } satisfies ProductMediaBlob, { owner: 'work' }))
  }
}

async function refreshPreparedAdoptionMediaBlobProofsV1(
  verified: VerifiedAdoption,
): Promise<Map<number, MediaBlobObjectRecordV1 & { id: number }>> {
  const refreshed = new Map<number, MediaBlobObjectRecordV1 & { id: number }>()
  for (const [blobId, prior] of verified.terminalBlobProofRows) {
    const current = await db.mediaBlobObjects.get(blobId)
    if (!current || current.id == null
      || !await assertRecordInScope(verified.scope, 'mediaBlobObjects', current, { owner: 'work' })
      || canonicalProductProductionJsonV2(mediaBlobAuthorityRowV1(current))
        !== canonicalProductProductionJsonV2(mediaBlobAuthorityRowV1(prior))) {
      fail(((sfDetailP013)=>new SfProjectCopyText("/source_1b7fce14f0f05e33f5a3edb3",`媒资 Blob 在发布物理复验前已变化:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(blobId)))
    }
    // OPFS I/O cannot be held inside an IndexedDB transaction. Its only writer
    // is the content-addressed object creation path, so verify immediately
    // before opening the transaction and CAS the immutable path/hash/size row
    // inside it. IndexedDB-backed bytes receive an additional byte-for-byte
    // comparison inside the transaction below.
    await readVerifiedMediaBlobObjectData(current)
    refreshed.set(blobId, cloneMediaBlobProofRowV1(
      current as MediaBlobObjectRecordV1 & { id: number },
    ))
  }
  return refreshed
}

async function assertPreparedAdoptionUnchangedInTransaction(
  verified: VerifiedAdoption,
  commitBlobProofRows: ReadonlyMap<number, MediaBlobObjectRecordV1 & { id: number }>,
): Promise<void> {
  const [production, build, artifacts, qualityReceipts] = await Promise.all([
    db.productProductions.get(verified.intent.productionId),
    db.productBuilds.get(verified.intent.buildId),
    db.productBuildArtifacts.where('buildId').equals(verified.intent.buildId).toArray(),
    db.productQualityGateReceipts.where('buildId').equals(verified.intent.buildId).toArray(),
  ])
  const brief = build
    ? await db.productProductionBriefs
      .where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
    : null
  if (!production || production.status !== 'preview-ready'
    || production.stateRevision !== verified.intent.expectedStateRevision
    || production.currentBuildNumber !== verified.intent.buildNumber
    || production.controlEpoch !== verified.intent.controlEpoch
    || !build || build.status !== 'release-ready' || build.buildNumber !== verified.intent.buildNumber
    || build.controlEpoch !== verified.intent.controlEpoch || build.briefHash !== verified.intent.briefHash
    || build.planHash !== verified.intent.planHash || build.manifestHash !== verified.intent.manifestHash
    || build.packageHash !== verified.intent.packageHash || build.previewHash !== verified.intent.previewHash
    || build.qualityReportHash !== verified.intent.qualityReportHash
    || build.rootTerminalReceiptHash !== verified.intent.rootTerminalReceiptHash
    || !brief || brief.briefHash !== verified.intent.briefHash || brief.status !== 'authorized') {
    fail(new SfProjectCopyText("/source_e72d6640863ff9ce158297a8",'adoption intent 在提交前发生变化'))
  }
  assertTextOpenWorldProductionNewWorkV1(production, brief, '发布新产品版本')
  if (canonicalProductProductionJsonV2({ ...production, id: production.id ?? null })
      !== verified.authoritySnapshot.productionRowJson
    || canonicalProductProductionJsonV2({ ...build, id: build.id ?? null })
      !== verified.authoritySnapshot.buildRowJson
    || canonicalProductProductionJsonV2({ ...brief, id: brief.id ?? null })
      !== verified.authoritySnapshot.briefRowJson) {
    fail(new SfProjectCopyText("/source_a24a152753c39e2599ebc259",'Production/Build/Brief 权威行在提交前发生变化'))
  }
  const accepted = artifacts
    .filter(row => row.status === 'accepted' || row.status === 'carried-forward')
    .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey) || left.version - right.version)
  if (canonicalRowsByIdV1(accepted) !== verified.authoritySnapshot.activeArtifactRowsJson) {
    fail(new SfProjectCopyText("/source_4dda1a8c6d8e56fa7f578a37",'Artifact 集合在提交前发生变化'))
  }
  const requiredGateHashes = [
    verified.intent.browserPerformanceReceiptHash,
    verified.intent.mainRoutePlaythroughReceiptHash,
    verified.intent.mediaRuntimeReceiptHash,
  ].filter((value): value is string => value != null)
  const currentGateHashes = new Set(qualityReceipts.map(row => row.receiptHash))
  if (requiredGateHashes.some(hash => !currentGateHashes.has(hash))) fail(new SfProjectCopyText("/source_48febc79aa620b6087b0d5a8",'商业质量回执在提交前发生变化'))
  if (canonicalRowsByIdV1(qualityReceipts) !== verified.authoritySnapshot.qualityReceiptRowsJson) {
    fail(new SfProjectCopyText("/source_3ca2f4a1e8d75223173adb5b",'商业质量回执权威行在提交前发生变化'))
  }
  const currentBlobAuthorityRows: unknown[] = []
  for (const artifact of verified.mediaArtifacts.values()) {
    if (artifact.blobObjectId == null) fail(((sfDetailP014)=>new SfProjectCopyText("/source_a89fe47674408075768549a1",`媒资 Artifact 缺少 Blob:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(artifact.artifactKey)))
    if (!commitBlobProofRows.has(artifact.blobObjectId)) {
      fail(((sfDetailP015)=>new SfProjectCopyText("/source_4c7afdce6ec5eb049e877d83",`Runtime 媒资未进入提交期 terminal 证明:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(artifact.artifactKey)))
    }
  }
  for (const [blobId, expectedProof] of commitBlobProofRows) {
    const blob = await db.mediaBlobObjects.get(blobId)
    if (!blob || blob.id == null || blob.storageState !== 'ready'
      || canonicalProductProductionJsonV2(mediaBlobAuthorityRowV1(blob))
        !== canonicalProductProductionJsonV2(mediaBlobAuthorityRowV1(expectedProof))
      || (expectedProof.backend === 'indexeddb'
        && !sameArrayBufferV1(expectedProof.data, blob.data))) {
      fail(((sfDetailP016)=>new SfProjectCopyText("/source_c1194c585c7543dfba72342f",`terminal 物理字节在发布事务前发生变化:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(blobId)))
    }
    currentBlobAuthorityRows.push(mediaBlobAuthorityRowV1(blob))
  }
  if (canonicalProductProductionJsonV2(currentBlobAuthorityRows
    .sort((left, right) => Number((left as { id: number }).id) - Number((right as { id: number }).id)))
      !== verified.authoritySnapshot.mediaBlobRowsJson) {
    fail(new SfProjectCopyText("/source_0331a50089243a34fa1597bc",'媒资 Blob 权威行在提交前发生变化'))
  }
}

export async function publishProductProductionBuild(input: {
  scope: WorkspaceScope
  productionId: number
  command: PublishCommandV1
  label?: string
  creatorReleaseAuthorization?: TextOpenWorldCreatorReleaseAuthorizationV1
  assertCommitAuthority?: () => Promise<void>
}): Promise<ProductProductionPublishReceiptV1> {
  const assertCommitAuthority = input.assertCommitAuthority
  input = structuredClone({
    scope: { projectId: input.scope.projectId, worldId: input.scope.worldId, workId: input.scope.workId },
    productionId: input.productionId,
    command: input.command,
    label: input.label,
    creatorReleaseAuthorization: input.creatorReleaseAuthorization,
  })
  const scope = await resolveScope({ scope: input.scope })
  const command = parseProductProductionCommandV1(input.command)
  if (command.type !== 'publish') fail(new SfProjectCopyText("/source_fff1762c10e6dfec3c527fef",'命令类型必须是 publish'))
  const payloadHash = await hashProductProductionValueV2(command)
  const production = await db.productProductions.get(input.productionId)
  if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) fail(new SfProjectCopyText("/source_31ae0054cc907674aa9fc54f",'Production 不存在或跨 Work'))
  const replay = await db.productProductionCommands
    .where('[productionId+commandId]').equals([production.id!, command.commandId]).first()
  if (replay) {
    if (replay.payloadHash !== payloadHash) fail(new SfProjectCopyText("/source_c1047debce50da00938dbe17",'相同 commandId 的 payload 不同'))
    if (replay.status !== 'succeeded') fail(new SfProjectCopyText("/source_96bff866adfb84b0724d5984",'publish command 尚未成功'))
    return { ...(JSON.parse(replay.resultJson) as ProductProductionPublishReceiptV1), replayed: true }
  }
  const currentBrief = production.currentBriefRevision == null ? null : await db.productProductionBriefs
    .where('[productionId+revision]').equals([production.id!, production.currentBriefRevision]).first()
  assertTextOpenWorldProductionNewWorkV1(production, currentBrief, '发布新产品版本')
  const prepared = await inspectAdoption(scope, input.productionId)
  if (command.expectedStateRevision !== prepared.intent.expectedStateRevision
    || command.buildNumber !== prepared.intent.buildNumber
    || command.expectedManifestHash !== prepared.intent.manifestHash
    || command.adoptionIntentHash !== prepared.adoptionIntentHash) fail(new SfProjectCopyText("/source_7e8715f69de3dc8559f4de8d",'publish command 与 adoption intent 不一致或已过期'))

  const creatorBinding = prepared.creatorReleaseAuthority?.sourcePlan.sourceBinding
  const purpose = creatorBinding?.kind === 'world-release' ? 'text-open-world' : prepared.sourcePlan?.productType
  const purposeProof = creatorBinding?.kind === 'world-release' ? creatorBinding.sourcePurpose : prepared.sourcePlan?.sourcePurpose
  const sourceReleaseId = prepared.intent.worldReleaseId
  if (purpose && sourceReleaseId == null) fail(new SfProjectCopyText("/source_fe584075c4553ec4315ac458",'发布缺少已验证的世界版本定位'))
  const sourcePurposeWitness = purpose && sourceReleaseId != null ? await prepareWorldSourcePurposeCasV1({
    worldReleaseId: sourceReleaseId, expectedProjectId: scope.projectId, expectedWorldId: scope.worldId,
    purpose, proof: purposeProof,
  }) : null

  let creatorAuthorization: TextOpenWorldCreatorReleaseAuthorizationV1 | null = null
  if (prepared.creatorReleaseAuthority) {
    if (!input.creatorReleaseAuthorization || !command.creatorReleaseAuthorizationHash) {
      fail(new SfProjectCopyText("/source_cc443f749e5cf74acda0f8f3",'Creator双来源发布缺少作者最终发布授权'))
    }
    const { validateTextOpenWorldCreatorReleaseAuthorizationV1 } = await import(
      '../open-world/creator-release-contract'
    )
    creatorAuthorization = await validateTextOpenWorldCreatorReleaseAuthorizationV1(
      input.creatorReleaseAuthorization,
    )
    if (creatorAuthorization.authorizationHash !== command.creatorReleaseAuthorizationHash
      || creatorAuthorization.productInstanceKey !== prepared.intent.productionKey
      || creatorAuthorization.buildNumber !== prepared.intent.buildNumber
      || creatorAuthorization.adoptionIntentHash !== prepared.adoptionIntentHash
      || creatorAuthorization.buildManifestHash !== prepared.intent.manifestHash
      || creatorAuthorization.runtimePackageHash !== prepared.intent.packageHash
      || creatorAuthorization.releaseQualityReceiptHash
        !== prepared.creatorReleaseAuthority.releaseQuality.receiptHash
      || input.label?.trim() !== creatorAuthorization.releaseLabel) {
      fail(new SfProjectCopyText("/source_ec3ad19c82f28e0f746eb7f6",'Creator发布授权与当前adoption intent、质量回执或发布名称不一致'))
    }
  } else if (input.creatorReleaseAuthorization || command.creatorReleaseAuthorizationHash) {
    fail(new SfProjectCopyText("/source_83cbac9a6109bf556a08f6c0",'非Creator发布不得携带Creator发布授权'))
  }

  // All expensive canonical hashing, browser-receipt replay and physical blob
  // verification happen before acquiring the write transaction. The
  // transaction repeats a bounded field-level CAS over every locked authority
  // row, so it stays atomic without holding IndexedDB open across WebCrypto or
  // multi-megabyte byte verification.
  const productionProvenance: NonNullable<ProductReleaseManifestV1['productionProvenance']> = {
    productionKey: prepared.intent.productionKey,
    buildNumber: prepared.intent.buildNumber,
    buildManifestHash: prepared.intent.manifestHash,
    rootTerminalReceiptHash: prepared.intent.rootTerminalReceiptHash,
  }
  let portableSourcePlan: ProductSourcePlan | null = null
  let sourceContracts: ProductReleaseManifestV1['sourceContracts']
  if (prepared.creatorReleaseAuthority && creatorAuthorization) {
    if (prepared.runtimePackage.version !== 1) fail(new SfProjectCopyText("/source_b378a29db67920bdac516503",'Creator Release 必须使用 V1 RuntimePackage'))
    const { createTextOpenWorldCreatorReleaseSourceContractsV1 } = await import(
      '../open-world/creator-release-contract'
    )
    sourceContracts = await createTextOpenWorldCreatorReleaseSourceContractsV1({
      ...prepared.creatorReleaseAuthority,
      artifactReceipts: prepared.artifacts.map(row => ({
        artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash,
        producerReceiptHash: row.producerReceiptHash,
      })),
      releaseAuthorization: creatorAuthorization,
      runtimePackage: parseProductRuntimePackageV1(prepared.runtimePackage),
    })
  } else {
    if (!prepared.sourcePlan || !prepared.confirmedBrief || !prepared.sourceManifest) {
      fail(new SfProjectCopyText("/source_1d11e49491a707504b73c1f8",'共享WorldRelease发布缺少正式来源合同'))
    }
    portableSourcePlan = await portableProductSourcePlan(prepared.sourcePlan)
    sourceContracts = {
      sourcePlan: portableSourcePlan,
      confirmedBrief: prepared.confirmedBrief,
      sourceManifest: prepared.sourceManifest,
    }
  }
  if(prepared.runtimePackage.version===2&&prepared.creatorReleaseAuthority)fail(new SfProjectCopyText("/source_a8b8ac3bcf44566fc0f4207b",'AVG V2 不能使用 Creator 来源'))
  const identityShared={schema:'storyforge.product-release' as const,sourceWorldRelease:{contentHash:prepared.runtimePackage.sourceWorld.contentHash},
    packageHash:await hashProductProductionValueV2(prepared.runtimePackage),productionProvenance,sourceContracts}
  const identityBody=prepared.runtimePackage.version===1
    ? {...identityShared,version:1 as const,productType:prepared.runtimePackage.productType,runtimePackage:prepared.runtimePackage}
    : {...identityShared,version:2 as const,productType:'avg' as const,runtimePackage:prepared.runtimePackage}
  const releaseIdentityHash = identityBody.version===1
    ? await productReleaseIdentityHashV1(identityBody)
    : await productReleaseIdentityHashV2({...identityBody,sourceContracts:sourceContracts as ProductReleaseManifestV2['sourceContracts']})
  const releaseCreatedAt = Date.now()
  const releaseUid = productReleaseUidV1({
    productType: prepared.productType,
    productInstanceKey: prepared.intent.productionKey,
    releaseVersion: prepared.releaseVersion,
    releaseHash: releaseIdentityHash,
  })
  const buildLineage = {
    buildUid: `GB-${encodeURIComponent(prepared.intent.productionKey)}-b${prepared.intent.buildNumber}-${prepared.intent.manifestHash.slice(0, 24)}`,
    buildHash: prepared.intent.manifestHash,
  }
  const compatibility = {
    status: prepared.compatibilityStatus,
    protocolVersion: prepared.runtimePackage.productType === 'ttrpg' && prepared.runtimePackage.ttrpg?.campaign.version === 2 ? 2 : 1,
    evidenceHashes: [prepared.compatibilityHash],
  }
  const lineage = prepared.creatorReleaseAuthority
    ? await (async () => {
        const { createTextOpenWorldCreatorReleaseLineageV1 } = await import(
          '../open-world/creator-release-contract'
        )
        return createTextOpenWorldCreatorReleaseLineageV1({
          sourceContracts: sourceContracts as TextOpenWorldCreatorReleaseSourceContractsV1,
          releaseUid, releaseVersion: prepared.releaseVersion, releaseHash: releaseIdentityHash,
          parentRelease: prepared.parentRelease, build: buildLineage,
          qualityReceiptHashes: prepared.qualityReceiptHashes,
          compatibility, createdAt: releaseCreatedAt,
        })
      })()
    : await createProductReleaseLineageV1({
        productType: prepared.productType,
        productInstanceKey: prepared.intent.productionKey,
        releaseUid,
        releaseVersion: prepared.releaseVersion,
        releaseHash: releaseIdentityHash,
        parentRelease: prepared.parentRelease,
        worldReference: prepared.sourcePlan!.worldReference,
        sourcePlan: portableSourcePlan!,
        sourceManifest: prepared.sourceManifest!,
        confirmedBrief: prepared.confirmedBrief!,
        build: buildLineage,
        quality: { passed: true, receiptHashes: prepared.qualityReceiptHashes },
        compatibility,
        createdAt: releaseCreatedAt,
      })
  const releaseManifest = prepared.creatorReleaseAuthority
    ? await verifyProductReleaseManifestV1({ ...identityBody, releaseIdentityHash, lineage })
    : prepared.runtimePackage.version===2 ? await createProductReleaseManifestV2({runtimePackage:prepared.runtimePackage,productionProvenance,
        sourceContracts:sourceContracts as ProductReleaseManifestV2['sourceContracts'],lineage:lineage as ProductReleaseLineageV1})
    : await createProductReleaseManifestV1({
        runtimePackage: prepared.runtimePackage,
        productionProvenance,
        sourceContracts: sourceContracts as {
          sourcePlan: ProductSourcePlan
          confirmedBrief: ConfirmedProductBriefV1
          sourceManifest: ProductSourceManifest
        },
        lineage: lineage as ProductReleaseLineageV1,
      }, { ttrpgProtocol: 2 })
  const manifestJson = canonicalProductProductionJsonV2(releaseManifest)
  const contentHash = await hashProductProductionValueV2(releaseManifest)
  const { assertProductBuildTerminalReadSetUnchangedV1 } = await import('./artifact-store')
  const commitBlobProofRows = await refreshPreparedAdoptionMediaBlobProofsV1(prepared)

  let transactionStage = 'open'
  try {
    return await db.transaction('rw', scopeTransactionTables(
      db.productProductions, db.productProductionBriefs, db.productProductionCommands, db.productBuilds,
      db.productBuildArtifacts, db.mediaBlobObjects, db.productReleases,
      db.productMediaAssets, db.productMediaBlobs, db.productQualityGateReceipts,
      db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, ...worldSourcePurposeTransactionTablesV1(),
    ), async () => {
      const verified = prepared
      transactionStage = 'cas-authorities'
      if (assertCommitAuthority) await assertCommitAuthority()
      await assertProductBuildTerminalReadSetUnchangedV1({
        readSet: verified.terminalVerification.casReadSet,
      })
      await assertPreparedAdoptionUnchangedInTransaction(verified, commitBlobProofRows)
      if (sourcePurposeWitness) await assertWorldSourcePurposeCasV1(sourcePurposeWitness)
      transactionStage = 'claim-command'
      const duplicateCommand = await db.productProductionCommands
        .where('[productionId+commandId]').equals([input.productionId, command.commandId]).first()
      if (duplicateCommand) fail(new SfProjectCopyText("/source_b35f405a913147a0cdb18530",'publish command 已被并发 claim'))
      if (verified.usesOriginalSound) assertAvgSoundPrototypeWriteEnabledV1()
      if (verified.usesOriginalVoice) assertAvgVoicePrototypeWriteEnabledV3()
      if (verified.prototypeKind === 'visual-v5') assertAvgVisualPrototypeWriteEnabledV5()
      const now = releaseCreatedAt
      const claim = stampNewRecord(scope, 'productProductionCommands', {
        projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
        productionId: input.productionId, commandId: command.commandId, type: 'publish' as const,
        payloadHash, expectedStateRevision: command.expectedStateRevision, status: 'claimed' as const,
        resultJson: '{}', errorCode: null, createdAt: now, completedAt: null,
      } satisfies ProductProductionCommandRecordV1, { owner: 'work' })
      const claimId = await db.productProductionCommands.add(claim) as number
      transactionStage = 'verify-release-version'
      const priorReleases = await db.productReleases.where('workId').equals(scope.workId).toArray()
      const productionReleases = priorReleases.filter(release => {
        try {
          const raw = JSON.parse(release.manifestJson) as { productionProvenance?: { productionKey?: string } | null }
          return raw.productionProvenance?.productionKey === verified.intent.productionKey
        } catch { return false }
      })
      const expectedReleaseVersion = Math.max(0, ...productionReleases.map(release => release.version)) + 1
      if (expectedReleaseVersion !== verified.releaseVersion) fail(new SfProjectCopyText("/source_7280623535bccc4238f503be",'发布版本在准备与提交之间发生变化'))
      const releaseRow: ProductRelease = {
        projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
        productionKey: verified.intent.productionKey,
        productType: verified.productType,
        worldReleaseId: verified.intent.worldReleaseId,
        version: verified.releaseVersion,
        label: input.label?.trim() || `${verified.title}${verified.nativePrototype ? getProjectCopy().text('/source_7590cf050fd17bbf877f6961') : ''} v${verified.releaseVersion}`,
        manifestJson, contentHash, createdAt: now,
      }
      transactionStage = 'insert-release'
      const productReleaseId = await db.productReleases.add(releaseRow) as number
      transactionStage = 'materialize-media'
      await materializeReleaseMedia(verified, productReleaseId, now)
      transactionStage = 'advance-build'
      const stateRevision = verified.intent.expectedStateRevision + 1
      await db.productBuilds.update(verified.intent.buildId, {
        status: 'released', stateRevision: (await db.productBuilds.get(verified.intent.buildId))!.stateRevision + 1,
        adoptionIntentHash: verified.adoptionIntentHash, releasedProductReleaseId: productReleaseId,
        completedAt: now, updatedAt: now,
      })
      transactionStage = 'advance-production'
      await db.productProductions.update(input.productionId, {
        status: 'released', stateRevision, currentProductReleaseId: productReleaseId, updatedAt: now,
      })
      const receipt: ProductProductionPublishReceiptV1 = {
        productionId: input.productionId, buildId: verified.intent.buildId,
        buildNumber: verified.intent.buildNumber, productReleaseId, releaseVersion: releaseRow.version,
        releaseContentHash: contentHash, packageHash: verified.intent.packageHash,
        adoptionIntentHash: verified.adoptionIntentHash, stateRevision, replayed: false,
      }
      transactionStage = 'commit-command'
      await db.productProductionCommands.update(claimId, {
        status: 'succeeded', resultJson: canonicalProductProductionJsonV2(receipt), completedAt: now,
      })
      if (assertCommitAuthority) await assertCommitAuthority()
      return receipt
    })
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_3c8773912aa08673f01c1808", `[product-production-adoption:${sfErrorP0}] ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(transactionStage)}`, `${(message)}`)
  }
}
