import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { verifyStoredProductBuildRootBudgetEvidenceV1 } from './root-budget-evidence-store'
import { db } from '../db/schema'
import { assertTextOpenWorldNewSourceV1, assertTextOpenWorldProductionNewWorkV1 } from '../open-world/source-admission'
import { readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { canonicalStringify as canonicalAgentRunJsonV1 } from '../agent/run/hash'
import { completedAgentRunEvidencePrefixV1 } from '../agent/run/projection'
import { replayAgentRunEventsV1 } from '../agent/run/projection'
import type {
  AgentRunCheckpointRecord,
  AgentRunEventRecord,
  AgentRunRecord,
  MediaBlobObjectRecordV1,
  ProductBuildArtifactKindV1,
  ProductBuildArtifactRecordV1,
  ProductBuildRecordV1,
  ProductProductionPlanTaskV3,
  ProductProductionPlanV3,
  ProductProductionBriefV3,
  ProductProductionBriefRecordV1,
  ProductProductionRecordV1,
  ProductProductionCommandRecordV1,
  ProductTaskBudgetReservationV1,
  TextOpenWorldSourcePinBundleV1,
  WorkspaceScope,
} from '../types'
import { isProductBuildArtifactKindV1 } from '../types/product-production'
import { assertRecordInScope, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from './hash'
import { parseProductBuildManifestV1, parseProductBuildQualityReportV1 } from './adoption'
import { parseProductProductionBriefV3, productProductionTaskUsageBudgetViolationsV1 } from './contracts'
import { ttrpgOpenEvolutionReuseEnvelopeV1, ttrpgOpenEvolutionTaskLaneV1 } from '../ttrpg/open-production-plan'
import { readTextOpenWorldCreatorDerivedBuildAuthorityV1 } from '../open-world/creator-derived-authority'
import { readTextOpenWorldCreatorMediaTaskBudgetV1 } from '../open-world/creator-media-authority'
import { readTextOpenWorldBudgetFailureV1 } from '../open-world/creator-budget-recovery-evidence'
import { readVerifiedMediaBlobObjectData } from './media-blob-store'
import { parseProductProductionPlanV3 } from './plan'
import { isTextOpenWorldEpochReusableDeterministicTaskV1 } from './recovery-policy'
import {
  createProductBuildRootTerminalReceiptV1,
  verifyProductBuildRootTerminalReceiptV1,
} from './receipts'
import { productProductionTerminalArtifactKeysV1 } from './runtime-package'
import { verifyImportedPublishedRootOriginV1 } from './published-root-origin'
import {
  hashProductProductionCarriedCandidateV1,
  hashProductProductionCarriedReceiptV1,
  hashProductProductionParentArtifactProofV1,
  hashProductProductionPortableRootSealV1,
  hashProductProductionSealedParentArtifactProofV1,
  parseProductProductionPortableTaskLedgerV1,
  hashProductProductionTaskCandidateV1,
  hashProductProductionTaskReceiptV1,
  type ProductProductionPortableTaskLedgerEntryV1,
  type ProductProductionParentRunWitnessV1,
} from './task-evidence'
import * as textAdventureArtifactStoreV1 from './text-adventure-artifact-store'

const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const PRODUCER_PROOF_CACHE_SIZE = 2
const TERMINAL_SAME_BUILD_LINEAGE_DEPTH_LIMIT = 64
const TERMINAL_SAME_BUILD_SIBLING_LIMIT = 20_001

type ProductBuildArtifactAcceptanceInputV1 = {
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
  /** Internal P0 bundle witness. Direct callers cannot write one unit without
   * presenting the complete author-authorized closure. */
  sourcePinBundleProof?: TextOpenWorldSourcePinBundleV1
}

interface PreparedArtifactAcceptanceV1 {
  artifactKey: string
  requirementKey: string | null
  kind: ProductBuildArtifactKindV1
  mediaKind: ProductBuildArtifactRecordV1['mediaKind']
  payloadJson: string
  metadataJson: string
  qualityJson: string
  rightsJson: string
  contentHash: string
  blobObjectId: number | null
  mimeType: string | null
  byteSize: number
}

interface DirectSourceAcceptanceProofV1 {
  productionId: number
  productionKey: string
  briefRowJson: string
  startCommandMatch: {
    buildNumber: number
    briefRevision: number
    briefHash: string
    sourcePlanHash: string
    startHash: string
    expectedStateRevision: number
  }
  matchingStartCommandsJson: string
  activePinRowsJson: string
}

interface ProducerCheckpointFingerprintV1 {
  runId: number
  projectId: number
  worldGroupId: number | null
  workId: number | null
  productBuildId: number | null
  parentRunId: number | null
  parentRelation: string | null
  status: string
  contractHash: string
  generation: number
  lastSequence: number
  projectionHash: string
  terminalReceiptHash: string | null
  updatedAt: number
  contractJsonHash: string
  projectionJsonHash: string
  eventStreamHash: string
  checkpointId: number
  checkpointProjectId: number
  checkpointWorldGroupId: number | null
  checkpointHash: string
  throughSequence: number
  checkpointGeneration: number
  checkpointContractHash: string
  checkpointProjectionHash: string
  checkpointProjectionJsonHash: string
  checkpointResumePayloadJsonHash: string | null
  resumePayloadHash: string | null
}

interface ProducerRootFingerprintV1 {
  runId: number
  projectId: number
  worldGroupId: number | null
  workId: number | null
  productBuildId: number | null
  parentRunId: number | null
  parentRelation: string | null
  status: string
  contractHash: string
  generation: number
  lastSequence: number
  projectionHash: string
  terminalReceiptHash: string | null
  updatedAt: number
  contractJsonHash: string
  projectionJsonHash: string
  eventStreamHash: string
}

interface ProducerBuildFingerprintV1 {
  buildId: number
  productionId: number
  projectId: number
  worldId: number
  workId: number
  buildNumber: number
  briefRevision: number
  briefHash: string
  controlEpoch: number
  planRevision: number
  planHash: string
  planJsonHash: string
  rootRunId: number
}

interface VerifiedProducerCandidateV1 {
  cacheKey: string
  buildFingerprint: ProducerBuildFingerprintV1
  fingerprint: ProducerCheckpointFingerprintV1
  rootFingerprint: ProducerRootFingerprintV1
  task: ProductProductionPlanTaskV3
  attempt: number
  inputHash: string
  candidateHash: string
  receiptHash: string
  passedGateIds: string[]
  usage: unknown
  importedScopeRebound: boolean
  artifacts: Map<string, PreparedArtifactAcceptanceV1>
  remainingArtifactKeys: Set<string>
}

function hasImportedScopeRevalidationV1(snapshot: AgentRunSnapshotV1): boolean {
  let staleIndex = -1
  for (let index = snapshot.events.length - 1; index >= 0; index -= 1) {
    if (snapshot.events[index].type === 'verification.staled') {
      staleIndex = index
      break
    }
  }
  if (staleIndex < 0) return false
  const stale = snapshot.events[staleIndex]
  if (stale.type !== 'verification.staled'
    || stale.payload.reason !== 'project-import-scope-rebound') return false
  const rebound = snapshot.events.slice(staleIndex + 1)
  const startedIndex = rebound.findIndex(event => event.type === 'verification.started'
    && event.payload.verifierSetVersion === 'product-production-task-import-rebind-v1')
  if (startedIndex < 0) return false
  return rebound.slice(startedIndex + 1).some(event => event.type === 'verification.accepted'
    && event.payload.receiptHash === snapshot.projection.terminalReceiptHash)
}

function samePreparedProducerArtifactV1(input: {
  expected: PreparedArtifactAcceptanceV1
  actual: PreparedArtifactAcceptanceV1 | undefined
  importedScopeRebound: boolean
}): boolean {
  if (!input.actual) return false
  if (canonicalProductProductionJsonV2(input.expected)
    === canonicalProductProductionJsonV2(input.actual)) return true
  // Candidate v1 historically included the local Blob row id. A strict
  // project import remaps that storage locator while preserving contentHash,
  // mime type, byte size and verified bytes. Only the exact import-revalidation
  // event tail may therefore compare the portable envelope without that id.
  if (!input.importedScopeRebound
    || input.expected.blobObjectId == null
    || input.actual.blobObjectId == null) return false
  return canonicalProductProductionJsonV2({ ...input.expected, blobObjectId: null })
    === canonicalProductProductionJsonV2({ ...input.actual, blobObjectId: null })
}

const producerProofCache = new Map<string, Promise<VerifiedProducerCandidateV1>>()

interface ReadonlyProducerSnapshotV1 {
  proofs: Map<string, Promise<VerifiedProducerCandidateV1>>
  eventHashes: Map<number, Promise<string>>
}
const readonlyProducerSnapshots = new WeakMap<IDBTransaction, ReadonlyProducerSnapshotV1>()

function readonlyProducerSnapshotV1(): ReadonlyProducerSnapshotV1 | undefined {
  const transaction = Dexie.currentTransaction
  // A Dexie readonly child can share a native readwrite transaction. Only the
  // native readonly snapshot prevents either this caller or another writer
  // from changing the IDB evidence during reuse. Physical Blob reads remain
  // independent: OPFS bytes are not protected by this snapshot.
  if (!transaction?.active || transaction.db !== db || transaction.idbtrans?.mode !== 'readonly'
    || ![db.productBuilds, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.agentRunArtifacts]
      .every(table => transaction.idbtrans.objectStoreNames.contains(table.name))) return undefined
  let snapshot = readonlyProducerSnapshots.get(transaction.idbtrans)
  if (!snapshot) {
    snapshot = { proofs: new Map(), eventHashes: new Map() }
    readonlyProducerSnapshots.set(transaction.idbtrans, snapshot)
  }
  return snapshot
}

async function readSnapshotEvidenceV1<K, V>(
  cache: Map<K, Promise<V>> | undefined, key: K, read: () => Promise<V>,
): Promise<V> {
  let pending = cache?.get(key)
  if (!pending) {
    pending = read()
    if (cache) {
      if (cache.size >= 32) cache.clear()
      cache.set(key, pending)
    }
  }
  try { return await pending } catch (error) {
    if (cache?.get(key) === pending) cache.delete(key)
    throw error
  }
}

function parentRunWitness(row: AgentRunRecord): ProductProductionParentRunWitnessV1 {
  let boundary: ProductProductionParentRunWitnessV1['boundary'] | null = null
  try {
    const contract = JSON.parse(row.contractJson) as {
      scope?: { productProduction?: ProductProductionParentRunWitnessV1['boundary'] & { productBuildId?: number } }
    }
    const candidate = contract.scope?.productProduction
    if (candidate && Number.isSafeInteger(candidate.buildNumber)
      && Number.isSafeInteger(candidate.controlEpoch)
      && isSha256Hash(candidate.planHash) && typeof candidate.taskKey === 'string') {
      boundary = {
        buildNumber: candidate.buildNumber,
        controlEpoch: candidate.controlEpoch,
        planHash: candidate.planHash,
        taskKey: candidate.taskKey,
      }
    }
  } catch { /* rejected below */ }
  if (!boundary) throw new SfProjectCopyError("/source_2645437736350035ca5a5615", '[product-production-artifact] carry-forward Run 缺少可移植生产边界')
  return {
    parentRelation: row.parentRelation ?? null,
    status: row.status,
    terminalReceiptHash: row.terminalReceiptHash ?? null,
    boundary,
  }
}

async function frozenParentProofHash(input: {
  source: ProductBuildArtifactRecordV1
  expectedBuildId: number
  scope: WorkspaceScope
}): Promise<string> {
  if (input.source.producerRunId == null) {
    throw ((sfErrorP072) => new SfProjectCopyError("/source_ee92ddb39bd9fc3ee216ff79", `[product-production-artifact] carry-forward 父证明不完整:${sfErrorP072}`, {p0: sfErrorP072}))(`${(input.source.artifactKey)}`)
  }
  const producer = await readAgentRunV1(input.scope, input.source.producerRunId)
  const producerBoundary = producer.contract.scope.productProduction
  const historicalOrigin = producerBoundary && producerBoundary.controlEpoch < input.source.controlEpoch
    && input.source.carriedFrom != null && await productTypeForBuildV1(input.expectedBuildId) === 'ttrpg'
  if (producer.run.parentRunId == null) {
    throw ((sfErrorP071) => new SfProjectCopyError("/source_ee92ddb39bd9fc3ee216ff79", `[product-production-artifact] carry-forward 父证明不完整:${sfErrorP071}`, {p0: sfErrorP071}))(`${(input.source.artifactKey)}`)
  }
  const root = await readAgentRunV1(input.scope, producer.run.parentRunId)
  const rootBoundary = root.contract.scope.productProduction
  if (producer.run.status !== 'completed' || producer.projection.state !== 'completed'
    || producer.run.projectId !== input.scope.projectId || producer.run.workId !== input.scope.workId
    || producer.run.productBuildId !== input.expectedBuildId
    || producer.run.terminalReceiptHash !== input.source.producerReceiptHash
    || producer.projection.terminalReceiptHash !== input.source.producerReceiptHash
    || producer.run.parentRelation == null
    || producerBoundary?.productBuildId !== input.expectedBuildId
    || producerBoundary.buildNumber !== rootBoundary?.buildNumber
    || producerBoundary.controlEpoch > input.source.controlEpoch
    || producerBoundary.controlEpoch !== input.source.controlEpoch && !historicalOrigin
    || producerBoundary.planHash !== rootBoundary?.planHash
    || producerBoundary.taskKey === '$root'
    || producer.run.parentRelation !== `task:${producerBoundary.taskKey}`
    || root.run.projectId !== input.scope.projectId || root.run.workId !== input.scope.workId
    || root.run.productBuildId !== input.expectedBuildId
    || root.run.id !== producer.run.parentRunId
    || root.run.parentRunId != null || root.run.parentRelation != null
    || rootBoundary?.productBuildId !== input.expectedBuildId
    || rootBoundary.taskKey !== '$root'
    || rootBoundary.controlEpoch !== producerBoundary.controlEpoch) {
    throw ((sfErrorP070) => new SfProjectCopyError("/source_ee92ddb39bd9fc3ee216ff79", `[product-production-artifact] carry-forward 父证明不完整:${sfErrorP070}`, {p0: sfErrorP070}))(`${(input.source.artifactKey)}`)
  }
  const producerWitness = parentRunWitness(producer.run)
  const rootWitness = parentRunWitness(root.run)
  return hashProductProductionParentArtifactProofV1({
    // Project explicitly: the helper's Pick type is erased at runtime and
    // passing a database row would accidentally bind mutable status/timestamps.
    artifact: {
      artifactKey: input.source.artifactKey,
      version: input.source.version,
      controlEpoch: input.source.controlEpoch,
      inputHash: input.source.inputHash,
      contentHash: input.source.contentHash,
      producerReceiptHash: input.source.producerReceiptHash,
      parentArtifactHash: input.source.parentArtifactHash,
      carriedFrom: input.source.carriedFrom,
    },
    producer: producerWitness,
    root: rootWitness,
  })
}

interface SameBuildCarryParentReadSetV1 {
  runRows: Array<AgentRunRecord & { id: number }>
  eventRows: Array<AgentRunEventRecord & { id: number }>
  checkpointRows: Array<AgentRunCheckpointRecord & { id: number }>
}

function sameBuildCarryParentReadSetJsonV1(readSet: SameBuildCarryParentReadSetV1): string {
  return canonicalProductProductionJsonV2({
    runRows: [...readSet.runRows].sort((left, right) => left.id - right.id),
    eventRows: [...readSet.eventRows].sort((left, right) => left.id - right.id),
    checkpointRows: [...readSet.checkpointRows].sort((left, right) => left.id - right.id),
  })
}

/** Freeze every raw row consumed by the producer/root proof. The proof hash is
 * intentionally portable and therefore projects only stable witnesses; this
 * local read set closes the stronger same-database CAS around event and
 * checkpoint evidence that must not change between verification and carry. */
async function collectSameBuildCarryParentReadSetV1(
  sourceRows: ProductBuildArtifactRecordV1[],
): Promise<SameBuildCarryParentReadSetV1> {
  const producerRunIds = [...new Set(sourceRows.map(row => row.producerRunId))]
  if (producerRunIds.some(id => id == null) || producerRunIds.length === 0) {
    throw new SfProjectCopyError("/source_e662fbb94bf2bca00f255897", '[product-production-artifact] carry-forward 父证明 Run 集合不完整')
  }
  const producers = await db.agentRuns.bulkGet(producerRunIds as number[])
  if (producers.some(row => row?.id == null || row.parentRunId == null)) {
    throw new SfProjectCopyError("/source_e662fbb94bf2bca00f255897", '[product-production-artifact] carry-forward 父证明 Run 集合不完整')
  }
  const runIds = [...new Set([
    ...(producerRunIds as number[]),
    ...producers.map(row => row!.parentRunId!),
  ])].sort((left, right) => left - right)
  const rows = await db.agentRuns.bulkGet(runIds)
  if (rows.length !== runIds.length || rows.some(row => row?.id == null)) {
    throw new SfProjectCopyError("/source_e662fbb94bf2bca00f255897", '[product-production-artifact] carry-forward 父证明 Run 集合不完整')
  }
  const runRows = rows as Array<AgentRunRecord & { id: number }>
  const eventRows: Array<AgentRunEventRecord & { id: number }> = []
  const checkpointRows: Array<AgentRunCheckpointRecord & { id: number }> = []
  for (const runId of runIds) {
    const [events, checkpoints] = await Promise.all([
      db.agentRunEvents.where('runId').equals(runId).toArray(),
      db.agentRunCheckpoints.where('runId').equals(runId).toArray(),
    ])
    if (events.some(row => row.id == null) || checkpoints.some(row => row.id == null)) {
      throw new SfProjectCopyError("/source_1c5f04dd7da4a46c8f7c9e00", '[product-production-artifact] carry-forward 父证明事件或 checkpoint 缺少 ID')
    }
    eventRows.push(...events as Array<AgentRunEventRecord & { id: number }>)
    checkpointRows.push(...checkpoints as Array<AgentRunCheckpointRecord & { id: number }>)
  }
  return {
    runRows: runRows.sort((left, right) => left.id - right.id),
    eventRows: eventRows.sort((left, right) => left.id - right.id),
    checkpointRows: checkpointRows.sort((left, right) => left.id - right.id),
  }
}

/** Must run inside the same rw transaction that writes carried Artifacts. */
async function assertSameBuildCarryParentReadSetUnchangedV1(
  expected: SameBuildCarryParentReadSetV1,
): Promise<void> {
  const runIds = expected.runRows.map(row => row.id)
  const rows = await db.agentRuns.bulkGet(runIds)
  if (rows.length !== runIds.length || rows.some(row => row?.id == null)) {
    throw new SfProjectCopyError("/source_20eb528dd0c96ad75e5665a1", '[product-production-artifact] carry-forward 父证明 Run 已变化')
  }
  const current: SameBuildCarryParentReadSetV1 = {
    runRows: rows as Array<AgentRunRecord & { id: number }>,
    eventRows: [],
    checkpointRows: [],
  }
  for (const runId of runIds) {
    const [events, checkpoints] = await Promise.all([
      db.agentRunEvents.where('runId').equals(runId).toArray(),
      db.agentRunCheckpoints.where('runId').equals(runId).toArray(),
    ])
    if (events.some(row => row.id == null) || checkpoints.some(row => row.id == null)) {
      throw new SfProjectCopyError("/source_ccbd281684f4801d851a73f8", '[product-production-artifact] carry-forward 父证明事件或 checkpoint 已变化')
    }
    current.eventRows.push(...events as Array<AgentRunEventRecord & { id: number }>)
    current.checkpointRows.push(...checkpoints as Array<AgentRunCheckpointRecord & { id: number }>)
  }
  if (sameBuildCarryParentReadSetJsonV1(current)
    !== sameBuildCarryParentReadSetJsonV1(expected)) {
    throw new SfProjectCopyError("/source_4573ad089484ed52950a028c", '[product-production-artifact] carry-forward 父证明读取后已变化')
  }
}

interface SealedBuildProofContextV1 {
  recoveryPrefixHash?: string
  recoveryCasReadSet?: ProductBuildTerminalCasReadSetV1
  production: ProductProductionRecordV1
  build: ProductBuildRecordV1 & { id: number }
  plan: ProductProductionPlanV3
  portableTaskLedger: ProductProductionPortableTaskLedgerEntryV1[]
  portableRootSealHash: string
  manifestReceipts: Map<string, {
    artifactKey: string
    version: number
    contentHash: string
    producerReceiptHash: string | null
  }>
  blobProofs: Map<number, MediaBlobObjectRecordV1 & { id: number }>
  originPreservingProof: VerifiedProductBuildTerminalArtifactSetV1 | null
}

async function sealedBuildProofContextV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1
  build: ProductBuildRecordV1 & { id: number }
  activeRows: ProductBuildArtifactRecordV1[]
  verificationAncestors?: readonly number[]
}): Promise<SealedBuildProofContextV1> {
  const { production, build } = input
  if (!['preview-ready', 'release-ready', 'released'].includes(build.status)
    || !isSha256Hash(build.rootTerminalReceiptHash)) {
    throw new SfProjectCopyError("/source_8e67d2942b0b113fea9ebd34", '[product-production-artifact] cross-build 来源 Build 尚未封存')
  }
  const plan = parseProductProductionPlanV3(build.planJson, undefined, build.briefHash)
  const manifest = parseProductBuildManifestV1(build.manifestJson)
  const quality = parseProductBuildQualityReportV1(build.qualityReportJson)
  if (canonicalProductProductionJsonV2(plan) !== build.planJson
    || canonicalProductProductionJsonV2(manifest) !== build.manifestJson
    || canonicalProductProductionJsonV2(quality) !== build.qualityReportJson
    || await hashProductProductionValueV2(plan) !== build.planHash
    || await hashProductProductionValueV2(manifest) !== build.manifestHash
    || await hashProductProductionValueV2(quality) !== build.qualityReportHash
    || plan.productType !== production.productType
    || plan.buildNumber !== build.buildNumber || plan.briefHash !== build.briefHash
    || plan.controlEpoch !== build.controlEpoch
    || manifest.productionKey !== production.productionKey
    || manifest.buildNumber !== build.buildNumber || manifest.briefRevision !== build.briefRevision
    || manifest.briefHash !== build.briefHash || manifest.planHash !== build.planHash
    || manifest.controlEpoch !== build.controlEpoch || manifest.runtimePackageHash !== build.packageHash
    || quality.buildNumber !== build.buildNumber || quality.packageHash !== build.packageHash) {
    throw new SfProjectCopyError("/source_b9707466cf5e360b24e8fa1f", '[product-production-artifact] cross-build 来源 Build Plan/Manifest/Quality 不闭合')
  }
  const activeRows = [...input.activeRows]
    .filter(row => row.controlEpoch === build.controlEpoch && ['accepted', 'carried-forward'].includes(row.status))
    .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey) || left.version - right.version)
  if (!activeRows.length || activeRows.some(row => row.buildId !== build.id
    || row.projectId !== build.projectId || row.worldId !== build.worldId || row.workId !== build.workId)
    || new Set(activeRows.map(row => row.artifactKey)).size !== activeRows.length) {
    throw new SfProjectCopyError("/source_567b4e71d992f866f72a8a3d", '[product-production-artifact] cross-build 来源 active Artifact 不完整或重复')
  }
  const planOutputKeys = plan.tasks.flatMap(task => task.outputArtifactKeys).sort()
  const activeKeys = activeRows.map(row => row.artifactKey).sort()
  if (planOutputKeys.length !== activeKeys.length
    || planOutputKeys.some((key, index) => key !== activeKeys[index])) {
    throw new SfProjectCopyError("/source_cdab9deb5d07bc266a66feaf", '[product-production-artifact] cross-build 来源 active Artifact 未精确覆盖 Plan 输出')
  }
  const receipts = activeRows.map(row => ({
    artifactKey: row.artifactKey,
    version: row.version,
    contentHash: row.contentHash,
    producerReceiptHash: row.producerReceiptHash,
  }))
  if (canonicalProductProductionJsonV2(receipts)
    !== canonicalProductProductionJsonV2(manifest.artifactReceipts)) {
    throw new SfProjectCopyError("/source_53fbe54dd673c0c177666163", '[product-production-artifact] cross-build 来源 Manifest 未精确封存 active Artifacts')
  }
  const terminalKeys = productProductionTerminalArtifactKeysV1(production.productType)
  const runtime = activeRows.filter(row => row.artifactKey === terminalKeys.runtimePackage)
  const qualityRows = activeRows.filter(row => row.artifactKey === terminalKeys.qualityReport)
  if (runtime.length !== 1 || qualityRows.length !== 1
    || runtime[0].contentHash !== build.packageHash
    || qualityRows[0].contentHash !== build.qualityReportHash) {
    throw new SfProjectCopyError("/source_645115547dd51580a6389074", '[product-production-artifact] cross-build 来源终端 Artifact 指针不闭合')
  }
  const rootReceiptInput = {
    planHash: build.planHash,
    manifestHash: build.manifestHash,
    packageHash: build.packageHash,
    qualityReportHash: build.qualityReportHash,
    controlEpoch: build.controlEpoch,
    budgetLedgerJson: build.budgetLedgerJson,
    artifacts: activeRows,
  }
  const rootReceipt = await createProductBuildRootTerminalReceiptV1(rootReceiptInput)
  let importedPublishedOrigin = false
  if (rootReceipt !== build.rootTerminalReceiptHash && production.productType === 'ttrpg' && build.status === 'released') {
    const rootRunId = Number(JSON.parse(build.budgetLedgerJson).rootRunId)
    const root = await readAgentRunV1(input.scope, rootRunId)
    importedPublishedOrigin = await verifyImportedPublishedRootOriginV1({ scope: input.scope, production, build, root, receiptInput: rootReceiptInput })
  }
  if (rootReceipt !== build.rootTerminalReceiptHash && build.rootBudgetEvidenceJson) {
    await verifyStoredProductBuildRootBudgetEvidenceV1({ scope: input.scope, build, artifacts: activeRows })
  } else if (rootReceipt !== build.rootTerminalReceiptHash && !importedPublishedOrigin) {
    const compatibility = await verifyProductBuildRootTerminalReceiptV1({
      ...rootReceiptInput,
      expectedReceiptHash: build.rootTerminalReceiptHash ?? '',
    })
    if (compatibility.valid && compatibility.version === 1) {
      throw new SfProjectCopyError("/source_ad43cf3649e53d6fc784c0d6", '[product-production-artifact] legacy v1 Build 必须重新生产为 v2 envelope seal 后才能跨 Build 复用')
    }
    throw new SfProjectCopyError("/source_8b3bdf27ba671d265a61956a", '[product-production-artifact] cross-build 来源 root terminal receipt 损坏')
  }
  const portableTaskLedger = parseProductProductionPortableTaskLedgerV1({
    budgetLedgerJson: build.budgetLedgerJson,
    plan,
  })
  // The root seal represents the complete active Build, so its physical media
  // closure must be readable as well. This keeps direct carry, terminal
  // revalidation and Creator governance from disagreeing when an unrelated
  // parent media sibling has gone missing or corrupt.
  const blobProofs = await verifiedBlobProofsV1({
    scope: input.scope,
    artifacts: activeRows,
    label: new SfProjectCopyText('/source_52b3ef76e8b152ea5caf29d3', 'cross-build sealed source'),
  })
  const portableRootSealHash = await hashProductProductionPortableRootSealV1({
    planHash: build.planHash,
    manifestHash: build.manifestHash,
    packageHash: build.packageHash,
    qualityReportHash: build.qualityReportHash,
    rootTerminalReceiptHash: build.rootTerminalReceiptHash,
    controlEpoch: build.controlEpoch,
    portableTaskLedger,
  })
  // Open copies retain their byte producer while their own ledger records a
  // separate synthetic receipt. Revalidate both layers before sealing reuse.
  const originPreservingProof = production.productType === 'ttrpg'
    ? await verifyProductBuildTerminalArtifactSetWithAncestorsV1({
      scope: input.scope, productionId: build.productionId, buildId: build.id,
      expectedControlEpoch: build.controlEpoch, expectedPlanHash: build.planHash,
    }, input.verificationAncestors ?? [])
    : null
  return {
    production,
    build,
    plan,
    portableTaskLedger,
    portableRootSealHash,
    manifestReceipts: new Map(manifest.artifactReceipts.map(row => [row.artifactKey, row])),
    blobProofs,
    originPreservingProof,
  }
}

async function sealedParentProofHashV1(input: {
  context: SealedBuildProofContextV1
  source: ProductBuildArtifactRecordV1
  blobContentHash: string | null
}): Promise<string> {
  const ownerTasks = input.context.plan.tasks
    .filter(task => task.outputArtifactKeys.includes(input.source.artifactKey))
  const ownerTask = ownerTasks[0]
  const ownerLedger = ownerTask == null ? null
    : input.context.portableTaskLedger.find(row => row.taskKey === ownerTask.taskKey)
  const manifestMember = input.context.manifestReceipts.get(input.source.artifactKey)
  if (ownerTasks.length !== 1 || !ownerTask || !ownerLedger || !manifestMember
    || (!(input.context.originPreservingProof && input.source.status === 'carried-forward')
      && (ownerLedger.idempotencyKey !== input.source.inputHash
        || ownerLedger.terminalReceiptHash !== input.source.producerReceiptHash))
    || ownerTask.acceptanceGateIds.some(gate => !ownerLedger.passedGateIds.includes(gate))
    || manifestMember.version !== input.source.version
    || manifestMember.contentHash !== input.source.contentHash
    || manifestMember.producerReceiptHash !== input.source.producerReceiptHash) {
    throw ((sfErrorP069) => new SfProjectCopyError("/source_97793d3c8a4151113971d2a9", `[product-production-artifact] cross-build 来源 owner/ledger/manifest 不闭合:${sfErrorP069}`, {p0: sfErrorP069}))(`${(input.source.artifactKey)}`)
  }
  if (input.context.recoveryPrefixHash) {
    return hashProductProductionValueV2({
      schema: 'storyforge.text-open-world-budget-recovery-parent-artifact', version: 1,
      productionKey: input.context.production.productionKey,
      buildNumber: input.context.build.buildNumber,
      prefixHash: input.context.recoveryPrefixHash,
      ownerTask, ownerLedger, member: manifestMember, blobContentHash: input.blobContentHash,
    })
  }
  return hashProductProductionSealedParentArtifactProofV1({
    productionKey: input.context.production.productionKey,
    productType: input.context.production.productType,
    build: input.context.build,
    portableTaskLedger: input.context.portableTaskLedger,
    portableRootSealHash: input.context.portableRootSealHash,
    ownerTask,
    manifestMember,
    artifact: input.source,
    blobContentHash: input.blobContentHash,
  })
}

interface CrossBuildCarryAuthorizationV1 {
  plan: ProductProductionPlanV3
  brief: ProductProductionBriefV3
  briefRowJson: string
  repairCommands: Array<{ id: number; rowJson: string }>
  reuseImpact: string[]
  budgetPrefixHash: string | null
}

async function crossBuildCarryAuthorizationV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1 & { id: number }
  sourceBuild: ProductBuildRecordV1 & { id: number }
  targetBuild: ProductBuildRecordV1 & { id: number }
  sources: ProductBuildArtifactRecordV1[]
  artifactKeys: string[]
  pendingPlan?: { plan: ProductProductionPlanV3; planHash: string }
}): Promise<CrossBuildCarryAuthorizationV1> {
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]')
    .equals([input.targetBuild.productionId, input.targetBuild.briefRevision])
    .first()
  if (!briefRow || briefRow.id == null
    || !await assertRecordInScope(input.scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.productionId !== input.production.id
    || briefRow.briefHash !== input.targetBuild.briefHash) {
    throw new SfProjectCopyError("/source_a47664be43ccce94c5215a19", '[product-production-artifact] cross-build 目标 Brief 不存在或未授权')
  }
  const creatorAuthority = briefRow.briefKind === 'text-open-world-creator-v1'
    ? await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
        scope: input.scope,
        buildId: input.targetBuild.id,
      })
    : null
  const brief = creatorAuthority?.contracts.executionBrief ?? parseProductProductionBriefV3(briefRow.briefJson)
  if (input.pendingPlan && (input.production.productType !== 'ttrpg' || !brief.ttrpgOpen
    || briefRow.status !== 'authorized' || input.targetBuild.planRevision !== 0)) {
    throw new SfProjectCopyError("/source_a34381492cb4c68148bec4b4", '[product-production-artifact] pending cross-build Plan 没有初始 open Build 授权')
  }
  const plan = creatorAuthority?.productionPlan ?? parseProductProductionPlanV3(
    input.pendingPlan?.plan ?? input.targetBuild.planJson,
    brief,
    input.targetBuild.briefHash,
  )
  const reuseImpact = creatorAuthority?.repair?.authorization.impactPlan.targetTaskKeys
    ?? creatorAuthority?.media?.authorization.plan.targetTaskKeys
    ?? (creatorAuthority?.origin === 'creator-budget-recovery-v1' ? ['production-budget'] : undefined)
    ?? brief.evolution?.affectedLanes
  if ((!input.pendingPlan && canonicalProductProductionJsonV2(plan) !== input.targetBuild.planJson)
    || await hashProductProductionValueV2(plan) !== (input.pendingPlan?.planHash ?? input.targetBuild.planHash)
    || plan.productType !== input.production.productType
    || plan.buildNumber !== input.targetBuild.buildNumber
    || plan.controlEpoch !== input.targetBuild.controlEpoch
    || input.targetBuild.parentBuildNumber !== input.sourceBuild.buildNumber
    || !reuseImpact) {
    throw new SfProjectCopyError("/source_e77ae0ce903eacccbf8bb075", '[product-production-artifact] cross-build 目标 Plan/Brief 未冻结复用授权')
  }
  if (brief.ttrpgOpen) {
    const sourceBriefRow = await db.productProductionBriefs.where('[productionId+revision]')
      .equals([input.sourceBuild.productionId, input.sourceBuild.briefRevision]).first()
    const sourceBrief = sourceBriefRow ? parseProductProductionBriefV3(sourceBriefRow.briefJson) : null
    if (!sourceBrief?.ttrpgOpen || sourceBriefRow!.briefHash !== input.sourceBuild.briefHash
      || await hashProductProductionValueV2(sourceBrief) !== input.sourceBuild.briefHash
      || input.sourceBuild.buildNumber >= input.targetBuild.buildNumber
      || canonicalProductProductionJsonV2(ttrpgOpenEvolutionReuseEnvelopeV1(sourceBrief))
        !== canonicalProductProductionJsonV2(ttrpgOpenEvolutionReuseEnvelopeV1(brief))) {
      throw new SfProjectCopyError("/source_1cef356f7373b068662734cf", '[product-production-artifact] cross-build open 输入或来源已变化')
    }
  }
  const sourceByKey = new Map(input.sources.map(row => [row.artifactKey, row]))
  const requested = new Set(input.artifactKeys)
  const ownerTasks = new Map<string, ProductProductionPlanTaskV3>()
  for (const artifactKey of requested) {
    const owners = plan.tasks.filter(task => task.outputArtifactKeys.includes(artifactKey))
    if (owners.length !== 1) {
      throw ((sfErrorP068) => new SfProjectCopyError("/source_37715aa6b4a7a47132ee0da6", `[product-production-artifact] cross-build Artifact owner 不唯一:${sfErrorP068}`, {p0: sfErrorP068}))(`${(artifactKey)}`)
    }
    ownerTasks.set(owners[0].taskKey, owners[0])
  }
  for (const task of ownerTasks.values()) {
    if (brief.ttrpgOpen) {
      const lane = ttrpgOpenEvolutionTaskLaneV1(task.taskKey)
      if (!lane || reuseImpact.includes(lane) || reuseImpact.includes('world-source')
        || task.taskKey === 'ttrpg.open.media-plan' && reuseImpact.includes('audio')) {
        throw ((sfErrorP067) => new SfProjectCopyError("/source_f7adf784dbab1d33bbb9e32c", `[product-production-artifact] cross-build open task 受本轮修订影响:${sfErrorP067}`, {p0: sfErrorP067}))(`${(task.taskKey)}`)
      }
    }
    const expectedKeys = [...task.outputArtifactKeys].sort()
    const requestedTaskKeys = expectedKeys.filter(key => requested.has(key))
    if (requestedTaskKeys.length !== expectedKeys.length
      || expectedKeys.some(key => !sourceByKey.has(key))) {
      throw ((sfErrorP066) => new SfProjectCopyError("/source_b7d80e014891c7d6dfea8ea3", `[product-production-artifact] cross-build 必须完整复用 task siblings:${sfErrorP066}`, {p0: sfErrorP066}))(`${(task.taskKey)}`)
    }
    const reuse = task.reuse
    const sources = task.outputArtifactKeys.map(key => sourceByKey.get(key)!)
    const representative = sources[0]
    if (!reuse || reuse.sourceBuildNumber !== input.sourceBuild.buildNumber
      || reuse.sourceArtifactKey !== representative.artifactKey
      || reuse.sourceContentHash !== representative.contentHash
      || reuse.requiresRevalidation !== true) {
      throw ((sfErrorP065) => new SfProjectCopyError("/source_a29005bd21e21dd90b59d5a3", `[product-production-artifact] cross-build task 缺少精确 reuse 授权:${sfErrorP065}`, {p0: sfErrorP065}))(`${(task.taskKey)}`)
    }
    const expectedReuseKey = await hashProductProductionValueV2({
      schema: 'storyforge.product-production-cross-build-reuse',
      version: 1,
      sourceBuildNumber: input.sourceBuild.buildNumber,
      targetBuildNumber: input.targetBuild.buildNumber,
      ...(brief.ttrpgOpen ? { sourceControlEpoch: input.sourceBuild.controlEpoch, invalidQualityReviewContentHash: null } : {}),
      taskKey: task.taskKey,
      userImpact: reuseImpact,
      artifacts: sources.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash })),
    })
    if (reuse.reuseKey !== expectedReuseKey) {
      throw ((sfErrorP064) => new SfProjectCopyError("/source_8c5f09bad432abf8d63b5380", `[product-production-artifact] cross-build reuseKey 不闭合:${sfErrorP064}`, {p0: sfErrorP064}))(`${(task.taskKey)}`)
    }
  }
  return {
    plan,
    brief,
    briefRowJson: canonicalProductProductionJsonV2(briefRow),
    repairCommands: creatorAuthority?.commandChain.map(command => ({
      id: command.id,
      rowJson: canonicalProductProductionJsonV2(command),
    })) ?? [],
    reuseImpact: [...reuseImpact],
    budgetPrefixHash: creatorAuthority?.origin === 'creator-budget-recovery-v1'
      ? creatorAuthority.budgetRecovery.authorization.prefixHash : null,
  }
}

async function crossBuildSourceProofContextV1(input: {
  scope: WorkspaceScope
  production: ProductProductionRecordV1 & { id: number }
  build: ProductBuildRecordV1 & { id: number }
  activeRows: ProductBuildArtifactRecordV1[]
  budgetPrefixHash: string | null
  verificationAncestors?: readonly number[]
}): Promise<SealedBuildProofContextV1> {
  if (input.budgetPrefixHash === null) return sealedBuildProofContextV1(input)
  const prefix = await verifyTextOpenWorldBudgetRecoveryPrefixV1({
    scope: input.scope, productionId: input.production.id, buildId: input.build.id,
    expectedControlEpoch: input.build.controlEpoch, expectedPlanHash: input.build.planHash,
  })
  if (prefix.prefixHash !== input.budgetPrefixHash) {
    throw new SfProjectCopyError("/source_52e21279b8d4ae65775192bf", '[product-production-artifact] budget recovery 父前缀已偏离作者授权')
  }
  return { production: input.production, build: input.build,
    plan: parseProductProductionPlanV3(input.build.planJson),
    portableTaskLedger: prefix.portableLedger,
    portableRootSealHash: '', // Deliberately no root seal for an incomplete Build.
    recoveryPrefixHash: prefix.prefixHash, recoveryCasReadSet: prefix.casReadSet,
    originPreservingProof: null,
    manifestReceipts: new Map(prefix.artifacts.map(row => [row.artifactKey, {
      artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash,
      producerReceiptHash: row.producerReceiptHash,
    }])),
    blobProofs: prefix.physicalBlobProofRows,
  }
}

/** Shared live proof reader for Creator governance. Pure DTO projection cannot
 * assert an incomplete-parent authority by supplying a precomputed hash. */
export async function readTextOpenWorldBudgetRecoveryCarryProofsV1(input: {
  scope: WorkspaceScope; targetBuildId: number
}): Promise<{
  proofs: Map<string, string>
  readSet: ProductBuildTerminalCasReadSetV1
  sourceBuildNumber: number
  sources: ProductBuildArtifactRecordV1[]
  physicalBlobProofRows: Map<number, MediaBlobObjectRecordV1 & { id: number }>
}> {
  const scope = await resolveScope({ scope: input.scope })
  const authority = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope, buildId: input.targetBuildId })
  if (authority.origin !== 'creator-budget-recovery-v1') {
    throw new SfProjectCopyError("/source_16eee5bba26d4a6cab9aa9d8", '[product-production-artifact] 目标没有预算续建授权')
  }
  const sourceBuild = authority.budgetRecovery.source.build
  const activeRows = (await db.productBuildArtifacts.where('buildId').equals(sourceBuild.id).toArray())
    .filter(row => row.controlEpoch === sourceBuild.controlEpoch && ['accepted', 'carried-forward'].includes(row.status))
  // Historical child artifacts retain the original cross-Build proof even
  // after an explicit recovery converts the current Plan to same-Build carry.
  const artifactKeys = authority.budgetRecovery.authorizedPlan.tasks.filter(task => task.reuse)
    .flatMap(task => task.outputArtifactKeys)
  const sources = activeRows.filter(row => artifactKeys.includes(row.artifactKey))
  if (sources.length !== artifactKeys.length || new Set(sources.map(row => row.artifactKey)).size !== artifactKeys.length) {
    throw new SfProjectCopyError("/source_1ea21fb3be05470b4010288a", '[product-production-artifact] 预算续建父任务的完整输出已变化')
  }
  const context = await crossBuildSourceProofContextV1({ scope, production: authority.production,
    build: sourceBuild, activeRows, budgetPrefixHash: authority.budgetRecovery.authorization.prefixHash })
  if (!context.recoveryCasReadSet) throw new SfProjectCopyError("/source_b1e1e79f25cbd9fea8662dd1", '缺少预算前缀读取证明')
  const proofs = new Map<string, string>()
  for (const source of sources) proofs.set(source.artifactKey, await sealedParentProofHashV1({
    context, source, blobContentHash: source.blobObjectId === null ? null : source.contentHash,
  }))
  return { proofs, readSet: context.recoveryCasReadSet,
    sourceBuildNumber: sourceBuild.buildNumber, sources,
    physicalBlobProofRows: context.blobProofs }
}

async function verifyHistoricalCreatorParentReferencesV1(input: {
  scope: WorkspaceScope
  buildId: number
  targets: readonly ProductBuildArtifactRecordV1[]
}, readParentProof?: () => ReturnType<typeof readTextOpenWorldBudgetRecoveryCarryProofsV1>) {
  const parentProof = await (readParentProof?.()
    ?? readTextOpenWorldCreatorParentCarryProofsV1({ scope: input.scope, targetBuildId: input.buildId }))
  for (const target of input.targets) {
    const source = parentProof.sources.find(row => row.artifactKey === target.artifactKey)
    if (!source || target.carriedFrom?.buildNumber !== parentProof.sourceBuildNumber
      || !sameCarriedArtifactEnvelopeV1(target, source)
      || target.carriedFrom.proofHash !== parentProof.proofs.get(target.artifactKey)) {
      throw ((sfErrorP063) => new SfProjectCopyError("/source_d4a7fe3859c475d05c848bd4", `[product-production-artifact] terminal historical Creator parent 不闭合:${sfErrorP063}`, {p0: sfErrorP063}))(`${(target.artifactKey)}`)
    }
  }
  return parentProof
}

async function readTextOpenWorldCreatorParentCarryProofsV1(input: {
  scope: WorkspaceScope; targetBuildId: number
}): ReturnType<typeof readTextOpenWorldBudgetRecoveryCarryProofsV1> {
  const scope = await resolveScope({ scope: input.scope })
  const authority = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope, buildId: input.targetBuildId })
  if (authority.origin === 'creator-budget-recovery-v1') return readTextOpenWorldBudgetRecoveryCarryProofsV1(input)
  const derived = authority.repair ?? authority.media
  if (!derived) throw new SfProjectCopyError("/source_971a07e2310792bc39126b5a", '[product-production-artifact] historical carry 缺少 Creator 派生授权')
  const sourceBuild = derived.sourceBuild
  const allBuildRows = await db.productBuildArtifacts.where('buildId').equals(sourceBuild.id).toArray()
  const readSet = await collectTerminalCasReadSetV1({ production: authority.production,
    build: sourceBuild, allBuildRows, rootRunId: ledgerRootRunIdV1(sourceBuild.budgetLedgerJson) })
  readSet.authorityCommands = authority.commandChain.map(row => ({ id: row.id, rowJson: canonicalProductProductionJsonV2(row) }))
  const activeRows = allBuildRows.filter(row => row.controlEpoch === sourceBuild.controlEpoch
    && ['accepted', 'carried-forward'].includes(row.status))
  const artifactKeys = derived.authorizedProductionPlan.tasks.filter(task => task.reuse !== null)
    .flatMap(task => task.outputArtifactKeys)
  const sources = activeRows.filter(row => artifactKeys.includes(row.artifactKey))
  if (sources.length !== artifactKeys.length || new Set(sources.map(row => row.artifactKey)).size !== artifactKeys.length) {
    throw new SfProjectCopyError("/source_2bd09fc052f9324f22186a19", '[product-production-artifact] historical carry 父任务完整输出已变化')
  }
  // Repair/media parents retain their original portable sealed proof. They
  // must never be treated as an incomplete budget-recovery prefix.
  const context = await sealedBuildProofContextV1({ scope, production: authority.production,
    build: sourceBuild, activeRows })
  const proofs = new Map<string, string>()
  for (const source of sources) proofs.set(source.artifactKey, await sealedParentProofHashV1({
    context, source, blobContentHash: source.blobObjectId === null ? null : source.contentHash,
  }))
  await assertProductBuildTerminalReadSetUnchangedV1({ readSet })
  return { proofs, readSet, sourceBuildNumber: sourceBuild.buildNumber, sources,
    physicalBlobProofRows: context.blobProofs }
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

function cloneBlobProofRowV1(
  row: MediaBlobObjectRecordV1 & { id: number },
): MediaBlobObjectRecordV1 & { id: number } {
  return { ...row, data: row.data?.slice(0) ?? null }
}

function sameCarriedArtifactEnvelopeV1(
  carried: ProductBuildArtifactRecordV1,
  source: ProductBuildArtifactRecordV1,
): boolean {
  return carried.artifactKey === source.artifactKey
    && carried.requirementKey === source.requirementKey
    && carried.kind === source.kind && carried.mediaKind === source.mediaKind
    && carried.contentHash === source.contentHash && carried.payloadJson === source.payloadJson
    && carried.metadataJson === source.metadataJson && carried.qualityJson === source.qualityJson
    && carried.rightsJson === source.rightsJson && carried.blobObjectId === source.blobObjectId
    && carried.mimeType === source.mimeType && carried.byteSize === source.byteSize
    && carried.parentArtifactHash === source.contentHash
    && carried.carriedFrom?.artifactKey === source.artifactKey
    && carried.carriedFrom.version === source.version
    && carried.carriedFrom.contentHash === source.contentHash
}

async function verifiedBlobProofsV1(input: {
  scope: WorkspaceScope
  artifacts: ProductBuildArtifactRecordV1[]
  label: string | SfProjectCopyFragment
}): Promise<Map<number, MediaBlobObjectRecordV1 & { id: number }>> {
  const proofs = new Map<number, MediaBlobObjectRecordV1 & { id: number }>()
  for (const artifact of input.artifacts) {
    if (artifact.blobObjectId == null) continue
    const prior = proofs.get(artifact.blobObjectId)
    if (prior) {
      if (prior.contentHash !== artifact.contentHash || prior.mimeType !== artifact.mimeType
        || prior.byteSize !== artifact.byteSize) {
        throw ((sfErrorP062, sfErrorP15) => new SfProjectCopyError("/source_35d20f138a20f7300cda778c", `[product-production-artifact] ${sfErrorP062} 媒资引用冲突:${sfErrorP15}`, {p0: sfErrorP062, p1: sfErrorP15}))(sfCopyParameter(input.label), `${(artifact.artifactKey)}`)
      }
      continue
    }
    const blob = await db.mediaBlobObjects.get(artifact.blobObjectId)
    if (!blob || blob.id == null
      || !await assertRecordInScope(input.scope, 'mediaBlobObjects', blob, { owner: 'work' })
      || blob.storageState !== 'ready' || blob.contentHash !== artifact.contentHash
      || blob.mimeType !== artifact.mimeType || blob.byteSize !== artifact.byteSize) {
      throw ((sfErrorP061, sfErrorP14) => new SfProjectCopyError("/source_00e466ec7ca6b7b77b5ef413", `[product-production-artifact] ${sfErrorP061} 媒资对象损坏:${sfErrorP14}`, {p0: sfErrorP061, p1: sfErrorP14}))(sfCopyParameter(input.label), `${(artifact.artifactKey)}`)
    }
    // OPFS reads use native filesystem promises. Keep the caller's transaction
    // alive while verifying only this already scope-checked physical object.
    const read = () => readVerifiedMediaBlobObjectData(blob)
    if (Dexie.currentTransaction) await Dexie.waitFor(Dexie.ignoreTransaction(read))
    else await read()
    proofs.set(blob.id, cloneBlobProofRowV1(
      blob as MediaBlobObjectRecordV1 & { id: number },
    ))
  }
  return proofs
}

async function refreshVerifiedBlobProofsV1(input: {
  scope: WorkspaceScope
  expected: Map<number, MediaBlobObjectRecordV1 & { id: number }>
  label: string | SfProjectCopyFragment
}): Promise<Map<number, MediaBlobObjectRecordV1 & { id: number }>> {
  const refreshed = new Map<number, MediaBlobObjectRecordV1 & { id: number }>()
  for (const [blobId, prior] of input.expected) {
    const current = await db.mediaBlobObjects.get(blobId)
    if (!current || current.id == null
      || !await assertRecordInScope(input.scope, 'mediaBlobObjects', current, { owner: 'work' })
      || !sameBlobProofMetadataV1(prior, current as MediaBlobObjectRecordV1 & { id: number })
      || prior.backend === 'indexeddb' && !sameArrayBufferV1(prior.data, current.data)) {
      throw ((sfErrorP060) => new SfProjectCopyError("/source_cb930b4e7d6c24a17a4479d3", `[product-production-artifact] ${sfErrorP060} 媒资证明读取后已变化`, {p0: sfErrorP060}))(sfCopyParameter(input.label))
    }
    await readVerifiedMediaBlobObjectData(current)
    refreshed.set(blobId, cloneBlobProofRowV1(
      current as MediaBlobObjectRecordV1 & { id: number },
    ))
  }
  return refreshed
}

function mergeBlobProofRowsV1(input: {
  target: Map<number, MediaBlobObjectRecordV1 & { id: number }>
  source: ReadonlyMap<number, MediaBlobObjectRecordV1 & { id: number }>
  label: string | SfProjectCopyFragment
}): void {
  for (const [blobId, source] of input.source) {
    const prior = input.target.get(blobId)
    if ((prior && !sameBlobProofMetadataV1(prior, source))
      || (prior?.backend === 'indexeddb' && !sameArrayBufferV1(prior.data, source.data))) {
      throw ((sfErrorP059, sfErrorP13) => new SfProjectCopyError("/source_38e37e7ff59c720126e497af", `[product-production-artifact] ${sfErrorP059} 媒资证明集合冲突:${sfErrorP13}`, {p0: sfErrorP059, p1: sfErrorP13}))(sfCopyParameter(input.label), `${(blobId)}`)
    }
    if (!prior) input.target.set(blobId, cloneBlobProofRowV1(source))
  }
}

function stableKey(value: string, label: string | SfProjectCopyFragment): string {
  const normalized = value.trim()
  if (!STABLE_KEY.test(normalized)) throw ((sfErrorP058) => new SfProjectCopyError("/source_2f99a8853f462ebeebb1d7b5", `[product-production-artifact] ${sfErrorP058} 无效`, {p0: sfErrorP058}))(sfCopyParameter(label))
  return normalized
}

function boundedJson(value: unknown, label: string | SfProjectCopyFragment, maximumChars = 2_000_000): string {
  const json = canonicalProductProductionJsonV2(value)
  if (json.length > maximumChars) {
    throw ((sfErrorP057, sfErrorP12) => new SfProjectCopyError("/source_4e60deea1d30977d879a25a6", `[product-production-artifact] ${sfErrorP057} 超出 ${sfErrorP12}MB 上限`, {p0: sfErrorP057, p1: sfErrorP12}))(sfCopyParameter(label), `${(Math.floor(maximumChars / 1_000_000))}`)
  }
  return json
}

function exactRecord(value: unknown, keys: readonly string[], label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP056) => new SfProjectCopyError("/source_cc09497952c6053d73c7d9dd", `[product-production-artifact] ${sfErrorP056} 必须是对象`, {p0: sfErrorP056}))(sfCopyParameter(label))
  }
  const row = value as Record<string, unknown>
  const actual = Object.keys(row).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw ((sfErrorP055) => new SfProjectCopyError("/source_d63d34a6e69a2400b5aab818", `[product-production-artifact] ${sfErrorP055} 字段不精确`, {p0: sfErrorP055}))(sfCopyParameter(label))
  }
  return row
}

function safeUsageWithinBudget(value: unknown, budget: ProductTaskBudgetReservationV1): void {
  const usage = exactRecord(value, [
    'modelCalls', 'inputTokens', 'outputTokens', 'mediaCalls', 'costUsd',
    'durationMs', 'storageBytes',
  ], new SfProjectCopyText("/source_efa2acb704e455ae17e78aad",'producer candidate usage'))
  const integerFields = [
    'modelCalls', 'inputTokens', 'outputTokens', 'mediaCalls', 'durationMs', 'storageBytes',
  ] as const
  for (const field of integerFields) {
    if (!Number.isSafeInteger(usage[field]) || Number(usage[field]) < 0) {
      throw ((sfErrorP054) => new SfProjectCopyError("/source_054b8d97c5f65267a8e0ed02", `[product-production-artifact] producer candidate usage.${sfErrorP054} 无效`, {p0: sfErrorP054}))(`${(field)}`)
    }
  }
  const cost = usage.costUsd
  if (cost !== null && (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0)) {
    throw new SfProjectCopyError("/source_7ce5982665223cec3863ab9b", '[product-production-artifact] producer candidate usage.costUsd 无效')
  }
  if (productProductionTaskUsageBudgetViolationsV1(
    usage as unknown as Omit<ProductTaskBudgetReservationV1, 'maximumCostUsd'> & { costUsd: number | null }, budget,
  ).length > 0) {
    throw new SfProjectCopyError("/source_976de9645cc81d38b7da0e86", '[product-production-artifact] producer candidate usage 超出 Plan 预算')
  }
}

function isAvgProcessedAudioArtifactKeyV1(value: unknown): boolean {
  return typeof value === 'string' && (value.startsWith('avg.voice.processed.') || value.startsWith('avg.sound.processed.'))
}

function prepareArtifactAcceptanceV1(
  input: Pick<ProductBuildArtifactAcceptanceInputV1,
    | 'artifactKey' | 'requirementKey' | 'kind' | 'mediaKind' | 'payload'
    | 'metadata' | 'quality' | 'rights' | 'contentHash' | 'blobObjectId'
    | 'mimeType' | 'byteSize'>,
): PreparedArtifactAcceptanceV1 {
  const artifactKey = stableKey(input.artifactKey, 'artifactKey')
  const requirementKey = input.requirementKey == null ? null : stableKey(input.requirementKey, 'requirementKey')
  if (!isProductBuildArtifactKindV1(input.kind)) {
    throw new SfProjectCopyError("/source_273d98b2568d37a2524b31b8", '[product-production-artifact] kind 未登记')
  }
  const payloadJson = boundedJson(
    input.payload,
    'payload',
    input.kind === 'text-open-world.source-pin' ? 16_000_000 : 2_000_000,
  )
  const metadataJson = boundedJson(input.metadata ?? {}, 'metadata')
  const qualityJson = boundedJson(input.quality ?? {}, 'quality')
  const rightsJson = boundedJson(input.rights ?? {}, 'rights')
  const contentHash = input.contentHash ?? ''
  const blobObjectId = input.blobObjectId ?? null
  const mimeType = input.mimeType ?? null
  const byteSize = input.byteSize ?? new TextEncoder().encode(payloadJson).byteLength
  if (contentHash && !isSha256Hash(contentHash)) {
    throw new SfProjectCopyError("/source_f5b91cfecf832b2059f5ce46", '[product-production-artifact] contentHash 无效')
  }
  if (!Number.isInteger(byteSize) || byteSize < 0 || byteSize > 100 * 1024 * 1024) {
    throw new SfProjectCopyError("/source_265eb2e321c85ba902408532", '[product-production-artifact] byteSize 无效')
  }
  if (blobObjectId == null && mimeType != null) {
    throw new SfProjectCopyError("/source_0519ffc11a8de3c053f4eee2", '[product-production-artifact] 非媒资 Artifact 不能声明 mimeType')
  }
  const binaryArtifact = input.kind === 'image' || input.kind === 'audio'
  if (binaryArtifact !== (blobObjectId != null)
    || binaryArtifact !== (input.mediaKind != null)
    || binaryArtifact !== (mimeType != null)) {
    throw new SfProjectCopyError("/source_b165ef724dc85f0cbc582958", '[product-production-artifact] image/audio 必须且只能绑定完整媒资包络')
  }
  return {
    artifactKey, requirementKey, kind: input.kind, mediaKind: input.mediaKind ?? null,
    payloadJson, metadataJson, qualityJson, rightsJson, contentHash,
    blobObjectId, mimeType, byteSize,
  }
}

async function finalizePreparedContentHashV1(
  prepared: PreparedArtifactAcceptanceV1,
): Promise<PreparedArtifactAcceptanceV1> {
  if (prepared.contentHash) return prepared
  return {
    ...prepared,
    contentHash: await hashProductProductionValueV2(JSON.parse(prepared.payloadJson)),
  }
}

export async function assertProductBuildArtifactContentHashV1(
  prepared: Pick<ProductBuildArtifactRecordV1, 'kind' | 'payloadJson' | 'contentHash' | 'blobObjectId'>,
): Promise<void> {
  if (prepared.blobObjectId != null) return
  const payload = JSON.parse(prepared.payloadJson) as unknown
  if (prepared.kind === 'text-open-world.source-pin') {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new SfProjectCopyError("/source_2a9295567164c460bb735caf", '[product-production-artifact] SourcePin payload 必须是对象')
    }
    const pin = payload as Record<string, unknown>
    if (pin.pinHash !== prepared.contentHash || !isSha256Hash(pin.pinHash)) {
      throw new SfProjectCopyError("/source_2c6593e59157a09bb4de8e45", '[product-production-artifact] SourcePin contentHash 与 pinHash 不一致')
    }
    const body = { ...pin }
    delete body.pinHash
    if (await hashProductProductionValueV2(body) !== prepared.contentHash) {
      throw new SfProjectCopyError("/source_7bafc5985612c4c5d0c2b19f", '[product-production-artifact] SourcePin contentHash 与 payload 不一致')
    }
    return
  }
  if (await hashProductProductionValueV2(payload) !== prepared.contentHash) {
    throw new SfProjectCopyError("/source_3e65279be10baf03f6ae464e", '[product-production-artifact] contentHash 与 payload 不一致')
  }
}

async function assertDirectTextOpenWorldSourceArtifactV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  prepared: PreparedArtifactAcceptanceV1
  bundle: TextOpenWorldSourcePinBundleV1 | undefined
  bundleAlreadyValidated?: boolean
}): Promise<DirectSourceAcceptanceProofV1> {
  const production = await db.productProductions.get(input.build.productionId)
  if (!production || !await assertRecordInScope(input.scope, 'productProductions', production, { owner: 'work' })
    || production.productType !== 'text-open-world') {
    throw new SfProjectCopyError("/source_594cd0a92bdf452a31110761", '[product-production-artifact] SourcePin Build 不属于文字开放世界生产')
  }
  const sourcePin = await import('../open-world/source-pin')
  if (!input.bundle) {
    throw new SfProjectCopyError("/source_f0ac93924dbf8a78dd2d70a1", '[product-production-artifact] SourcePin 直写缺少完整冻结 Bundle 证明')
  }
  const bundle = input.bundleAlreadyValidated
    ? input.bundle
    : await sourcePin.validateTextOpenWorldSourcePinBundleV1(input.bundle)
  const pin = bundle.pin
  if (pin.productInstanceKey !== production.productionKey) {
    throw new SfProjectCopyError("/source_1b124c7342d35fea173a846e", '[product-production-artifact] SourcePin Bundle 与 Production 不闭合')
  }
  const brief = await db.productProductionBriefs
    .where('[productionId+revision]')
    .equals([production.id!, input.build.briefRevision])
    .first()
  if (!brief || brief.id == null
    || !await assertRecordInScope(input.scope, 'productProductionBriefs', brief, { owner: 'work' })
    || brief.productionId !== production.id || brief.status !== 'authorized'
    || brief.briefKind !== 'text-open-world-creator-v1'
    || brief.briefHash !== input.build.briefHash) {
    throw new SfProjectCopyError("/source_9ef6c7fb9485e45c76bbe616", '[product-production-artifact] SourcePin 缺少当前 Build 的已授权 Creator Brief')
  }
  let sourcePlan: Record<string, unknown>
  let start: Record<string, unknown>
  try {
    sourcePlan = JSON.parse(brief.sourcePlanJson) as Record<string, unknown>
    start = JSON.parse(brief.confirmedBriefJson) as Record<string, unknown>
  } catch {
    throw new SfProjectCopyError("/source_41f4a92ca55dc27f324b0956", '[product-production-artifact] SourcePin 的 Creator 冻结合同损坏')
  }
  const { planHash: sourcePlanHash, ...sourcePlanBody } = sourcePlan
  const { startHash, ...startBody } = start
  const unitKeys = pin.units.map(item => item.artifactKey)
  const sourceSelection = sourcePlan.selection as Record<string, unknown> | undefined
  const selectionClosed = pin.source.kind === 'world-release'
    ? sourceSelection?.kind === 'world-release'
      && Array.isArray(sourceSelection.resourceKeys)
      && canonicalProductProductionJsonV2(sourceSelection.resourceKeys)
        === canonicalProductProductionJsonV2(pin.source.selection.selectedResourceKeys)
    : sourceSelection?.kind === 'novel'
      && sourceSelection.sourceUnitCount === unitKeys.length
  const expectedAuthorizationNonceHash = typeof start.authorizationNonceHash === 'string'
    ? await hashProductProductionValueV2({
        nonce: start.authorizationNonceHash,
        productInstanceKey: pin.productInstanceKey,
        sourceKind: pin.sourceKind,
        sourceVersionHash: pin.sourceVersionHash,
        sourceBoundaryHash: pin.sourceBoundaryHash,
        briefRevision: input.build.briefRevision,
        authorStartRevision: start.authorStartRevision,
      })
    : null
  if (sourcePlan.schema !== 'storyforge.text-open-world-creator-production-source-plan'
    || sourcePlan.productInstanceKey !== production.productionKey
    || sourcePlan.sourceKind !== pin.sourceKind
    || sourcePlan.sourceVersionHash !== pin.sourceVersionHash
    || sourcePlan.expectedSourceBoundaryHash !== pin.sourceBoundaryHash
    || !Array.isArray(sourcePlan.sourceUnitArtifactKeys)
    || canonicalProductProductionJsonV2(sourcePlan.sourceUnitArtifactKeys)
      !== canonicalProductProductionJsonV2(unitKeys)
    || !isSha256Hash(sourcePlanHash)
    || await hashProductProductionValueV2(sourcePlanBody) !== sourcePlanHash
    || brief.sourcePlanHash !== sourcePlanHash
    || !selectionClosed
    || start.schema !== 'storyforge.text-open-world-creator-production-start'
    || start.productInstanceKey !== production.productionKey
    || start.briefRevision !== input.build.briefRevision
    || start.briefHash !== input.build.briefHash
    || start.sourcePlanHash !== sourcePlanHash
    || !isSha256Hash(startHash)
    || await hashProductProductionValueV2(startBody) !== startHash
    || brief.confirmedBriefHash !== startHash
    || brief.authorizedAt !== start.authorizedAt
    || pin.authorization.briefRevision !== input.build.briefRevision
    || pin.authorization.briefHash !== input.build.briefHash
    || pin.authorization.authorStartRevision !== start.authorStartRevision
    || pin.authorization.authorizationNonceHash !== expectedAuthorizationNonceHash
    || pin.authorization.rightsBasis !== start.rightsBasis
    || pin.authorization.rightsNote !== start.rightsNote
    || pin.authorization.authorizedAt !== start.authorizedAt) {
    throw new SfProjectCopyError("/source_148f2abc49d3ae14db89032f", '[product-production-artifact] SourcePin 与 Creator Brief/SourcePlan/Start 授权不闭合；来源变化必须创建新 Build')
  }
  const commands = await db.productProductionCommands
    .where('[productionId+status]')
    .equals([production.id!, 'succeeded'])
    .filter(row => row.type === 'authorize-text-open-world-creator-start')
    .toArray()
  const matchingCommands = commands.filter(command => {
    try {
      const result = JSON.parse(command.resultJson) as Record<string, unknown>
      return result.buildNumber === input.build.buildNumber
        && result.briefRevision === input.build.briefRevision
        && result.briefHash === input.build.briefHash
        && result.sourcePlanHash === sourcePlanHash
        && result.startHash === startHash
        && command.expectedStateRevision === start.authorStartRevision
    } catch {
      return false
    }
  })
  if (matchingCommands.length !== 1 || matchingCommands[0].id == null
    || !await assertRecordInScope(
      input.scope, 'productProductionCommands', matchingCommands[0], { owner: 'work' },
    )) {
    throw new SfProjectCopyError("/source_a627f224c0e5ca8a8c7b7ad6", '[product-production-artifact] SourcePin 缺少唯一成功的 Creator Start 命令回执')
  }
  const activePinRows = (await db.productBuildArtifacts.where('buildId').equals(input.build.id).toArray())
    .filter(row => row.controlEpoch === input.build.controlEpoch
      && row.status === 'accepted' && row.kind === 'text-open-world.source-pin')
  if (activePinRows.length > 1
    || activePinRows.length === 1 && activePinRows[0].contentHash !== pin.pinHash) {
    throw new SfProjectCopyError("/source_02a0af9fa073e6246fde23ba", '[product-production-artifact] 同一 Build 的 SourcePin 已冻结；来源变化必须创建新 Build')
  }
  const payload = JSON.parse(input.prepared.payloadJson) as unknown
  const expectedCandidate = sourcePin.createTextOpenWorldSourcePinCandidateArtifactsV1(bundle)
    .find(artifact => artifact.artifactKey === input.prepared.artifactKey)
  if (!expectedCandidate) {
    throw new SfProjectCopyError("/source_8f19ff712518d34beaf38f8f", '[product-production-artifact] SourcePin Artifact 不属于冻结整包')
  }
  const expectedPrepared = await finalizePreparedContentHashV1(
    prepareArtifactAcceptanceV1(expectedCandidate),
  )
  if (canonicalProductProductionJsonV2(expectedPrepared)
    !== canonicalProductProductionJsonV2(input.prepared)) {
    throw new SfProjectCopyError("/source_3e8253bd1d9df1f58ae94d13", '[product-production-artifact] SourcePin 治理包络与唯一 P0 candidate 合同不一致')
  }
  if (input.prepared.kind === 'text-open-world.source-pin-unit') {
    const unit = await sourcePin.validateTextOpenWorldSourcePinUnitV1(payload)
    if (unit.productInstanceKey !== production.productionKey
      || unit.artifactKey !== input.prepared.artifactKey) {
      throw new SfProjectCopyError("/source_2e2565a62cf16b7115c4ec8d", '[product-production-artifact] SourcePinUnit 与 Production/Artifact key 不闭合')
    }
  } else if (input.prepared.kind === 'text-open-world.source-pin') {
    const preparedPin = await sourcePin.validateTextOpenWorldSourcePinV1(payload)
    if (preparedPin.pinHash !== pin.pinHash
      || canonicalProductProductionJsonV2(preparedPin) !== canonicalProductProductionJsonV2(pin)
      || pin.productInstanceKey !== production.productionKey) {
      throw new SfProjectCopyError("/source_229687f2f3ffa439dd9145ca", '[product-production-artifact] SourcePin 与 Production/Artifact key 不闭合')
    }
  } else {
    throw new SfProjectCopyError("/source_2a7c65cbdfb01ca54e11cbef", '[product-production-artifact] 非来源 Artifact 缺少 producer proof')
  }
  return {
    productionId: input.build.productionId,
    productionKey: production.productionKey,
    briefRowJson: canonicalProductProductionJsonV2(brief),
    startCommandMatch: {
      buildNumber: input.build.buildNumber,
      briefRevision: input.build.briefRevision,
      briefHash: input.build.briefHash,
      sourcePlanHash,
      startHash,
      expectedStateRevision: start.authorStartRevision,
    },
    matchingStartCommandsJson: canonicalProductProductionJsonV2(
      matchingCommands.sort((left, right) => (left.id ?? 0) - (right.id ?? 0)),
    ),
    activePinRowsJson: canonicalProductProductionJsonV2(activePinRows),
  }
}

function ledgerRootRunIdV1(budgetLedgerJson: string): number {
  let parsed: unknown
  try { parsed = JSON.parse(budgetLedgerJson) } catch {
    throw new SfProjectCopyError("/source_544436113432266af2a21ca4", '[product-production-artifact] budget ledger JSON 损坏')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_7aaa69a01e7de582441248dc", '[product-production-artifact] budget ledger 必须是对象')
  }
  const rootRunId = (parsed as Record<string, unknown>).rootRunId
  if (!Number.isSafeInteger(rootRunId) || Number(rootRunId) < 1) {
    throw new SfProjectCopyError("/source_b57597112fb5cfc34118e3c3", '[product-production-artifact] budget ledger 缺少 rootRunId')
  }
  return Number(rootRunId)
}

function eventStreamRowsFromSnapshotV1(snapshot: AgentRunSnapshotV1): unknown[] {
  return snapshot.events.map(event => ({
    projectId: event.projectId,
    worldGroupId: event.worldGroupId ?? null,
    runId: event.runId,
    sequence: event.sequence,
    generation: event.generation,
    contractHash: event.contractHash,
    type: event.type,
    payloadJson: canonicalAgentRunJsonV1(event.payload),
    createdAt: event.createdAt,
  }))
}

async function eventStreamHashV1(
  runId: number,
  expectedSnapshot?: AgentRunSnapshotV1,
): Promise<string> {
  const hash = await readSnapshotEvidenceV1(readonlyProducerSnapshotV1()?.eventHashes, runId,
    () => readEventStreamHashV1(runId))
  // Every supplied snapshot still has to match the original serialized event
  // rows, including payloadJson bytes. Reuse never validates a new argument.
  if (expectedSnapshot
    && hash !== await hashProductProductionValueV2(eventStreamRowsFromSnapshotV1(expectedSnapshot))) {
    throw new SfProjectCopyError("/source_0035aadbe68ab4a599e4536b", '[product-production-artifact] producer Run events 在验证期间发生变化')
  }
  return hash
}

async function readEventStreamHashV1(runId: number): Promise<string> {
  const rows = await db.agentRunEvents
    .where('[runId+sequence]')
    .between([runId, Dexie.minKey], [runId, Dexie.maxKey])
    .toArray()
  const materialized = rows.map(row => ({
    projectId: row.projectId,
    worldGroupId: row.worldGroupId ?? null,
    runId: row.runId,
    sequence: row.sequence,
    generation: row.generation,
    contractHash: row.contractHash,
    type: row.type,
    payloadJson: row.payloadJson,
    createdAt: row.createdAt,
  }))
  return hashProductProductionValueV2(materialized)
}

async function checkpointFingerprintV1(input: {
  run: AgentRunRecord & { id: number }
  checkpoint: AgentRunCheckpointRecord & { id: number }
  eventStreamHash: string
}): Promise<ProducerCheckpointFingerprintV1> {
  return {
    runId: input.run.id,
    projectId: input.run.projectId,
    worldGroupId: input.run.worldGroupId ?? null,
    workId: input.run.workId ?? null,
    productBuildId: input.run.productBuildId ?? null,
    parentRunId: input.run.parentRunId ?? null,
    parentRelation: input.run.parentRelation ?? null,
    status: input.run.status,
    contractHash: input.run.contractHash,
    generation: input.run.generation,
    lastSequence: input.run.lastSequence,
    projectionHash: input.run.projectionHash,
    terminalReceiptHash: input.run.terminalReceiptHash ?? null,
    updatedAt: input.run.updatedAt,
    contractJsonHash: await hashProductProductionValueV2(input.run.contractJson),
    projectionJsonHash: await hashProductProductionValueV2(input.run.projectionJson),
    eventStreamHash: input.eventStreamHash,
    checkpointId: input.checkpoint.id,
    checkpointProjectId: input.checkpoint.projectId,
    checkpointWorldGroupId: input.checkpoint.worldGroupId ?? null,
    checkpointHash: input.checkpoint.checkpointHash,
    throughSequence: input.checkpoint.throughSequence,
    checkpointGeneration: input.checkpoint.generation,
    checkpointContractHash: input.checkpoint.contractHash,
    checkpointProjectionHash: input.checkpoint.projectionHash,
    checkpointProjectionJsonHash: await hashProductProductionValueV2(input.checkpoint.projectionJson),
    checkpointResumePayloadJsonHash: input.checkpoint.resumePayloadJson == null
      ? null : await hashProductProductionValueV2(input.checkpoint.resumePayloadJson),
    resumePayloadHash: input.checkpoint.resumePayloadHash ?? null,
  }
}

async function rootFingerprintV1(input: {
  run: AgentRunRecord & { id: number }
  eventStreamHash: string
}): Promise<ProducerRootFingerprintV1> {
  return {
    runId: input.run.id,
    projectId: input.run.projectId,
    worldGroupId: input.run.worldGroupId ?? null,
    workId: input.run.workId ?? null,
    productBuildId: input.run.productBuildId ?? null,
    parentRunId: input.run.parentRunId ?? null,
    parentRelation: input.run.parentRelation ?? null,
    status: input.run.status,
    contractHash: input.run.contractHash,
    generation: input.run.generation,
    lastSequence: input.run.lastSequence,
    projectionHash: input.run.projectionHash,
    terminalReceiptHash: input.run.terminalReceiptHash ?? null,
    updatedAt: input.run.updatedAt,
    contractJsonHash: await hashProductProductionValueV2(input.run.contractJson),
    projectionJsonHash: await hashProductProductionValueV2(input.run.projectionJson),
    eventStreamHash: input.eventStreamHash,
  }
}

function sameProducerFingerprintV1(
  left: ProducerCheckpointFingerprintV1,
  right: ProducerCheckpointFingerprintV1,
): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}

function sameRootFingerprintV1(
  left: ProducerRootFingerprintV1,
  right: ProducerRootFingerprintV1,
): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}

async function producerBuildFingerprintV1(
  build: ProductBuildRecordV1 & { id: number },
): Promise<ProducerBuildFingerprintV1> {
  return {
    buildId: build.id,
    productionId: build.productionId,
    projectId: build.projectId,
    worldId: build.worldId,
    workId: build.workId,
    buildNumber: build.buildNumber,
    briefRevision: build.briefRevision,
    briefHash: build.briefHash,
    controlEpoch: build.controlEpoch,
    planRevision: build.planRevision,
    planHash: build.planHash,
    planJsonHash: await hashProductProductionValueV2(build.planJson),
    rootRunId: ledgerRootRunIdV1(build.budgetLedgerJson),
  }
}

function sameBuildFingerprintV1(
  left: ProducerBuildFingerprintV1,
  right: ProducerBuildFingerprintV1,
): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}

function producerProofCacheKeyV1(input: {
  scope: WorkspaceScope
  buildFingerprint: ProducerBuildFingerprintV1
  producerRunId: number
  producerReceiptHash: string
  inputHash: string
}): string {
  return [
    input.scope.projectId, input.scope.worldId, input.scope.workId,
    input.buildFingerprint.buildId, input.buildFingerprint.buildNumber,
    input.buildFingerprint.controlEpoch, input.buildFingerprint.planRevision,
    input.buildFingerprint.briefHash, input.buildFingerprint.planHash,
    input.buildFingerprint.planJsonHash, input.buildFingerprint.rootRunId,
    input.producerRunId,
    input.producerReceiptHash, input.inputHash,
  ].join(':')
}

type ProducerProofInputV1 = {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  producerRunId: number
  producerReceiptHash: string
  inputHash: string
  cacheKey: string
  buildFingerprint: ProducerBuildFingerprintV1
  /** Read-only recovery proof only; never used by accepted/carry writers. */
  retainedRoot?: true
  budgetRecoveryPrefix?: boolean
}

async function createVerifiedProducerCandidateV1(input: ProducerProofInputV1): Promise<VerifiedProducerCandidateV1> {
  const snapshot = readonlyProducerSnapshotV1()
  if (!snapshot) return computeVerifiedProducerCandidateV1(input)
  const key = canonicalProductProductionJsonV2({
    scope: { projectId: input.scope.projectId, worldId: input.scope.worldId, workId: input.scope.workId },
    build: input.buildFingerprint, producerRunId: input.producerRunId,
    producerReceiptHash: input.producerReceiptHash, inputHash: input.inputHash,
    retainedRoot: input.retainedRoot === true,
    budgetRecoveryPrefix: input.budgetRecoveryPrefix === true,
  })
  const proof = await readSnapshotEvidenceV1(snapshot.proofs, key, () => computeVerifiedProducerCandidateV1(input))
  // Admission consumes this set. Keep it private to each caller even though
  // only readonly consumers can reach the shared, fully verified evidence.
  return { ...proof, cacheKey: input.cacheKey, remainingArtifactKeys: new Set(proof.remainingArtifactKeys) }
}

async function computeVerifiedProducerCandidateV1(input: ProducerProofInputV1): Promise<VerifiedProducerCandidateV1> {
  const plan = parseProductProductionPlanV3(input.build.planJson, undefined, input.build.briefHash)
  if (canonicalProductProductionJsonV2(plan) !== input.build.planJson
    || await hashProductProductionValueV2(plan) !== input.build.planHash
    || plan.buildNumber !== input.build.buildNumber
    || plan.controlEpoch !== input.build.controlEpoch) {
    throw new SfProjectCopyError("/source_6d5f19f20ac7bb451f7e02ba", '[product-production-artifact] producer Plan 不闭合')
  }
  const verified = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.producerRunId)
  if (!verified || verified.resumePayload == null) {
    throw new SfProjectCopyError("/source_4dafba681d34d9c5985b1ccb", '[product-production-artifact] producer Run 缺少已验证 candidate checkpoint')
  }
  const snapshot = verified.snapshot
  // An import deliberately stales completed Runs. Retained AVG reads may
  // verify only the exact historical completed prefix, without mutating the
  // imported Run or sharing this authority with active producer admission.
  const lastEvent = snapshot.events[snapshot.events.length - 1]
  const importedPrefix = input.retainedRoot && snapshot.run.status === 'running'
    && lastEvent?.type === 'verification.staled' && lastEvent.payload.reason === 'project-import-scope-rebound'
    ? completedAgentRunEvidencePrefixV1(snapshot.events) : null
  const producerProjection = importedPrefix ?? snapshot.projection
  const boundary = snapshot.contract.scope.productProduction
  const task = boundary == null ? null : plan.tasks.find(row => row.taskKey === boundary.taskKey)
  if (!boundary || !task || (!importedPrefix && snapshot.run.status !== 'completed') || producerProjection.state !== 'completed'
    || snapshot.run.productBuildId !== input.build.id
    || snapshot.run.projectId !== input.scope.projectId || snapshot.run.workId !== input.scope.workId
    || boundary.productBuildId !== input.build.id
    || boundary.buildNumber !== input.build.buildNumber
    || boundary.controlEpoch !== input.build.controlEpoch
    || boundary.planHash !== input.build.planHash
    || snapshot.run.parentRunId == null
    || snapshot.run.parentRelation !== `task:${task.taskKey}`
    || producerProjection.terminalReceiptHash !== input.producerReceiptHash
    || (!importedPrefix && snapshot.run.terminalReceiptHash !== input.producerReceiptHash)) {
    throw new SfProjectCopyError("/source_e21dc54d95259e60d9efe91c", '[product-production-artifact] producer Run 与 Build/Plan/receipt 不闭合')
  }
  const rootRunId = ledgerRootRunIdV1(input.build.budgetLedgerJson)
  if (snapshot.run.parentRunId !== rootRunId) {
    throw new SfProjectCopyError("/source_b1d2411089d03a3eef533390", '[product-production-artifact] producer Run 未绑定 ledger root')
  }
  const rootSnapshot = await readAgentRunV1(input.scope, rootRunId)
  const rootBoundary = rootSnapshot.contract.scope.productProduction
  if (!rootBoundary || rootBoundary.taskKey !== '$root'
    || rootSnapshot.run.parentRunId != null || rootSnapshot.run.parentRelation != null
    || !(input.budgetRecoveryPrefix
      ? ['failed', 'cancelled']
      : input.retainedRoot
        ? ['running', 'verifying', 'completed', 'paused', 'failed', 'cancelled', 'recovery_required']
        : ['running', 'verifying', 'completed']).includes(rootSnapshot.run.status)
    || rootSnapshot.run.projectId !== input.scope.projectId
    || rootSnapshot.run.workId !== input.scope.workId
    || rootSnapshot.run.productBuildId !== input.build.id
    || rootBoundary.productBuildId !== input.build.id
    || rootBoundary.buildNumber !== input.build.buildNumber
    || rootBoundary.controlEpoch !== input.build.controlEpoch
    || rootBoundary.planHash !== input.build.planHash) {
    throw new SfProjectCopyError("/source_0d1a3f479528d4eccf659a15", '[product-production-artifact] ledger root Run 与 Build/Plan 不闭合')
  }
  // A downstream author decision can call this inside its write transaction.
  // Each hash keeps that transaction alive with Dexie.waitFor; overlapping
  // leases can wait behind one another. Preserve the same proof sequentially.
  const producerEventStreamHash = await eventStreamHashV1(snapshot.run.id, snapshot)
  const rootEventStreamHash = await eventStreamHashV1(rootSnapshot.run.id, rootSnapshot)
  const candidate = exactRecord(verified.resumePayload, [
    'schema', 'version', 'taskKey', 'attempt', 'controlEpoch',
    'inputHash', 'candidateHash', 'result',
  ], new SfProjectCopyText("/source_f6f4607d9547d71e308b6f9f",'producer candidate'))
  if (candidate.schema !== 'storyforge.product-production-task-candidate'
    || candidate.version !== 1 || candidate.taskKey !== task.taskKey
    || !Number.isSafeInteger(candidate.attempt) || Number(candidate.attempt) < 1
    || Number(candidate.attempt) > task.maxAttempts
    || candidate.controlEpoch !== input.build.controlEpoch
    || candidate.inputHash !== input.inputHash
    || !isSha256Hash(candidate.candidateHash)) {
    throw new SfProjectCopyError("/source_076d9ba93dad4aecc26e78d8", '[product-production-artifact] producer candidate 边界无效')
  }
  const result = exactRecord(candidate.result, ['artifacts', 'passedGateIds', 'usage'], new SfProjectCopyText("/source_2b82c546e4233011484d1c8f",'producer result'))
  if (!Array.isArray(result.artifacts) || !Array.isArray(result.passedGateIds)) {
    throw new SfProjectCopyError("/source_c30a8c43b3dc546a44d58c26", '[product-production-artifact] producer candidate artifacts/gates 无效')
  }
  const passedGateIds = result.passedGateIds as unknown[]
  if (passedGateIds.some(gate => typeof gate !== 'string' || !gate.trim())
    || new Set(passedGateIds).size !== passedGateIds.length
    || task.acceptanceGateIds.some(gate => !passedGateIds.includes(gate))) {
    throw new SfProjectCopyError("/source_8506ccb12be23e23e0b99b48", '[product-production-artifact] producer candidate acceptance gates 无效')
  }
  const normalizedGateIds = passedGateIds as string[]
  safeUsageWithinBudget(result.usage, await readTextOpenWorldCreatorMediaTaskBudgetV1({
    scope: input.scope, buildId: input.build.id, task,
  }))
  const candidateHash = await hashProductProductionTaskCandidateV1(result)
  if (candidateHash !== candidate.candidateHash) {
    throw new SfProjectCopyError("/source_53cb09925abc4f24f91e6722", '[product-production-artifact] producer candidate hash 不匹配')
  }
  const receiptHash = await hashProductProductionTaskReceiptV1({
    taskKey: task.taskKey,
    attempt: Number(candidate.attempt),
    inputHash: input.inputHash,
    candidateHash,
    passedGateIds: normalizedGateIds,
    usage: result.usage,
    controlEpoch: input.build.controlEpoch,
  })
  const checkpointStep = verified.projection.steps[task.taskKey]
  const terminalStep = producerProjection.steps[task.taskKey]
  if (receiptHash !== input.producerReceiptHash
    || checkpointStep?.attempt !== Number(candidate.attempt)
    || checkpointStep.candidateHash !== candidateHash
    || terminalStep?.status !== 'succeeded'
    || terminalStep.attempt !== Number(candidate.attempt)
    || terminalStep.candidateHash !== candidateHash
    || terminalStep.outputHash !== candidateHash) {
    throw new SfProjectCopyError("/source_045eb3dd1d6fbd756edd0d96", '[product-production-artifact] producer checkpoint/terminal proof 不闭合')
  }
  const artifacts = new Map<string, PreparedArtifactAcceptanceV1>()
  for (const rawArtifact of result.artifacts) {
    if (!rawArtifact || typeof rawArtifact !== 'object' || Array.isArray(rawArtifact)) {
      throw new SfProjectCopyError("/source_ac7cf8ee064d838ee5564bea", '[product-production-artifact] producer artifact 必须是对象')
    }
    const row = rawArtifact as Record<string, unknown>
    const allowedArtifactKeys = [
      'artifactKey', 'requirementKey', 'kind', 'mediaKind', 'payload', 'metadata',
      'quality', 'rights', 'contentHash', 'blobObjectId', 'mimeType', 'byteSize',
    ]
    if (!('artifactKey' in row) || !('kind' in row) || !('payload' in row)
      || Object.keys(row).some(key => !allowedArtifactKeys.includes(key))) {
      throw new SfProjectCopyError("/source_c0a2c4e1b393faa058fdf551", '[product-production-artifact] producer artifact 字段无效')
    }
    const prepared = await finalizePreparedContentHashV1(prepareArtifactAcceptanceV1({
      artifactKey: row.artifactKey as string,
      requirementKey: row.requirementKey as string | null | undefined,
      kind: row.kind as ProductBuildArtifactKindV1,
      mediaKind: row.mediaKind as ProductBuildArtifactRecordV1['mediaKind'] | undefined,
      payload: row.payload,
      metadata: row.metadata,
      quality: row.quality,
      rights: row.rights,
      contentHash: row.contentHash as string | undefined,
      blobObjectId: row.blobObjectId as number | null | undefined,
      mimeType: row.mimeType as string | null | undefined,
      byteSize: row.byteSize as number | undefined,
    }))
    await assertProductBuildArtifactContentHashV1(prepared)
    if (artifacts.has(prepared.artifactKey)) {
      throw new SfProjectCopyError("/source_b51878dc3304a7a7be4e5651", '[product-production-artifact] producer candidate Artifact key 重复')
    }
    artifacts.set(prepared.artifactKey, prepared)
  }
  const expectedKeys = [...task.outputArtifactKeys].sort()
  const actualKeys = [...artifacts.keys()].sort()
  if (expectedKeys.length !== actualKeys.length
    || expectedKeys.some((key, index) => key !== actualKeys[index])) {
    throw new SfProjectCopyError("/source_01aeaca7fd8b7573ea15e4ab", '[product-production-artifact] producer candidate 未精确覆盖 Plan 输出')
  }
  return {
    cacheKey: input.cacheKey,
    buildFingerprint: input.buildFingerprint,
    fingerprint: await checkpointFingerprintV1({
      run: snapshot.run,
      checkpoint: verified.checkpoint,
      eventStreamHash: producerEventStreamHash,
    }),
    rootFingerprint: await rootFingerprintV1({
      run: rootSnapshot.run,
      eventStreamHash: rootEventStreamHash,
    }),
    task,
    attempt: Number(candidate.attempt),
    inputHash: input.inputHash,
    candidateHash,
    receiptHash,
    passedGateIds: normalizedGateIds,
    usage: result.usage,
    importedScopeRebound: importedPrefix !== null || hasImportedScopeRevalidationV1(snapshot),
    artifacts,
    remainingArtifactKeys: new Set(actualKeys),
  }
}

async function verifiedProducerCandidateV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  producerRunId: number
  producerReceiptHash: string
  inputHash: string
  fresh?: boolean
  budgetRecoveryPrefix?: boolean
}): Promise<VerifiedProducerCandidateV1> {
  const buildFingerprint = await producerBuildFingerprintV1(input.build)
  const cacheKey = producerProofCacheKeyV1({ ...input, buildFingerprint })
    + (input.budgetRecoveryPrefix ? ':verified-budget-prefix' : '')
  let pending = input.fresh ? undefined : producerProofCache.get(cacheKey)
  if (!pending) {
    if (producerProofCache.size >= PRODUCER_PROOF_CACHE_SIZE) producerProofCache.clear()
    pending = createVerifiedProducerCandidateV1({ ...input, cacheKey, buildFingerprint })
    producerProofCache.set(cacheKey, pending)
  }
  try { return await pending } catch (error) {
    producerProofCache.delete(cacheKey)
    throw error
  }
}

async function latestCheckpointForFingerprintV1(
  runId: number,
): Promise<(AgentRunCheckpointRecord & { id: number }) | null> {
  const row = await db.agentRunCheckpoints
    .where('[runId+throughSequence]')
    .between([runId, Dexie.minKey], [runId, Dexie.maxKey])
    .last()
  return row == null ? null : row as AgentRunCheckpointRecord & { id: number }
}

async function assertVerifiedProducerCandidateFreshV1(input: {
  build: ProductBuildRecordV1 & { id: number }
  proof: VerifiedProducerCandidateV1
}): Promise<void> {
  const { build, proof } = input
  const currentRootRunId = ledgerRootRunIdV1(build.budgetLedgerJson)
  const run = await db.agentRuns.get(proof.fingerprint.runId)
  const rootRun = await db.agentRuns.get(proof.rootFingerprint.runId)
  const checkpoint = await latestCheckpointForFingerprintV1(proof.fingerprint.runId)
  const producerEventStreamHash = await eventStreamHashV1(proof.fingerprint.runId)
  const rootEventStreamHash = await eventStreamHashV1(proof.rootFingerprint.runId)
  if (!run || run.id == null || !rootRun || rootRun.id == null || !checkpoint
    || currentRootRunId !== proof.rootFingerprint.runId
    || !sameBuildFingerprintV1(proof.buildFingerprint, await producerBuildFingerprintV1(build))
    || !sameProducerFingerprintV1(proof.fingerprint, await checkpointFingerprintV1({
      run: run as AgentRunRecord & { id: number }, checkpoint, eventStreamHash: producerEventStreamHash,
    }))
    || !sameRootFingerprintV1(proof.rootFingerprint, await rootFingerprintV1({
      run: rootRun as AgentRunRecord & { id: number }, eventStreamHash: rootEventStreamHash,
    }))) {
    producerProofCache.delete(proof.cacheKey)
    throw new SfProjectCopyError("/source_48a523ffb38e106429dc9ddb", '[product-production-artifact] producer proof 在验收期间已变化')
  }
}

function parseCanonicalArtifactJsonV1(json: string, label: string | SfProjectCopyFragment): unknown {
  let value: unknown
  try { value = JSON.parse(json) } catch {
    throw ((sfErrorP053) => new SfProjectCopyError("/source_250a8847802cba4c540cc6b0", `[product-production-artifact] terminal ${sfErrorP053} 不是合法 JSON`, {p0: sfErrorP053}))(sfCopyParameter(label))
  }
  if (canonicalProductProductionJsonV2(value) !== json) {
    throw ((sfErrorP052) => new SfProjectCopyError("/source_18c83f346661809342172773", `[product-production-artifact] terminal ${sfErrorP052} 不是规范 JSON`, {p0: sfErrorP052}))(sfCopyParameter(label))
  }
  return value
}

async function preparedStoredArtifactV1(
  row: ProductBuildArtifactRecordV1,
): Promise<PreparedArtifactAcceptanceV1> {
  const prepared = prepareArtifactAcceptanceV1({
    artifactKey: row.artifactKey,
    requirementKey: row.requirementKey,
    kind: row.kind,
    mediaKind: row.mediaKind,
    payload: parseCanonicalArtifactJsonV1(row.payloadJson, sfCopyPath(["",".payloadJson"],[sfCopyParameter(row.artifactKey)])),
    metadata: parseCanonicalArtifactJsonV1(row.metadataJson, sfCopyPath(["",".metadataJson"],[sfCopyParameter(row.artifactKey)])),
    quality: parseCanonicalArtifactJsonV1(row.qualityJson, sfCopyPath(["",".qualityJson"],[sfCopyParameter(row.artifactKey)])),
    rights: parseCanonicalArtifactJsonV1(row.rightsJson, sfCopyPath(["",".rightsJson"],[sfCopyParameter(row.artifactKey)])),
    contentHash: row.contentHash,
    blobObjectId: row.blobObjectId,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
  })
  if (prepared.payloadJson !== row.payloadJson || prepared.metadataJson !== row.metadataJson
    || prepared.qualityJson !== row.qualityJson || prepared.rightsJson !== row.rightsJson) {
    throw ((sfErrorP051) => new SfProjectCopyError("/source_2b2042668b8d713c02c43cd8", `[product-production-artifact] terminal Artifact JSON 包络不规范:${sfErrorP051}`, {p0: sfErrorP051}))(`${(row.artifactKey)}`)
  }
  if (row.blobObjectId == null) {
    await assertProductBuildArtifactContentHashV1(prepared)
    if (new TextEncoder().encode(row.payloadJson).byteLength !== row.byteSize) {
      throw ((sfErrorP050) => new SfProjectCopyError("/source_8b85da876d922d15700436f8", `[product-production-artifact] terminal Artifact byteSize 与完整 payload 不一致:${sfErrorP050}`, {p0: sfErrorP050}))(`${(row.artifactKey)}`)
    }
  }
  return prepared
}

function historicalTaskSiblingsV1(input: {
  task: ProductProductionPlanTaskV3
  anchor: ProductBuildArtifactRecordV1
  allBuildRows: ProductBuildArtifactRecordV1[]
}): ProductBuildArtifactRecordV1[] {
  const rows = input.allBuildRows.filter(row => row.controlEpoch === input.anchor.controlEpoch
    && row.status === 'invalid'
    && row.producerRunId === input.anchor.producerRunId)
  const expected = [...input.task.outputArtifactKeys].sort()
  const actual = rows.map(row => row.artifactKey).sort()
  if (expected.length > TERMINAL_SAME_BUILD_SIBLING_LIMIT
    || rows.length !== expected.length || expected.some((key, index) => key !== actual[index])) {
    throw ((sfErrorP049) => new SfProjectCopyError("/source_e295a656d00d7f3835001535", `[product-production-artifact] terminal historical task siblings 不闭合:${sfErrorP049}`, {p0: sfErrorP049}))(`${(input.task.taskKey)}`)
  }
  return input.task.outputArtifactKeys.map(key => rows.find(row => row.artifactKey === key)!)
}

function historicalRunCompletionMatchesV1(
  snapshot: AgentRunSnapshotV1,
  receiptHash: string,
  allowImportedScopeRebound: boolean | undefined,
): boolean {
  if (snapshot.run.status === 'completed' && snapshot.projection.state === 'completed'
    && snapshot.run.terminalReceiptHash === receiptHash
    && snapshot.projection.terminalReceiptHash === receiptHash) return true
  const last = snapshot.events[snapshot.events.length - 1]
  return allowImportedScopeRebound === true && snapshot.projection.state === 'running'
    && last?.type === 'verification.staled' && last.payload.reason === 'project-import-scope-rebound'
    && last.payload.previousReceiptHash === receiptHash
    && Object.values(snapshot.projection.steps).every(step => step.status === 'succeeded')
}

async function verifyHistoricalAcceptedTaskV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  task: ProductProductionPlanTaskV3
  siblings: ProductBuildArtifactRecordV1[]
  restoreImportedScope?: boolean
  allowImportedScopeRebound?: boolean
}) {
  const anchor = input.siblings[0]
  if (anchor.producerRunId == null || anchor.producerReceiptHash == null
    || input.siblings.some(row => row.carriedFrom !== null || row.parentArtifactHash !== null
      || row.inputHash !== anchor.inputHash
      || row.producerReceiptHash !== anchor.producerReceiptHash)) {
    throw ((sfErrorP048) => new SfProjectCopyError("/source_70f8b647c21a8c9e84b541e9", `[product-production-artifact] terminal historical accepted identity 不闭合:${sfErrorP048}`, {p0: sfErrorP048}))(`${(input.task.taskKey)}`)
  }
  const verified = await readLatestVerifiedAgentRunCheckpointV1(input.scope, anchor.producerRunId)
  if (!verified?.resumePayload) {
    throw ((sfErrorP047) => new SfProjectCopyError("/source_c4d94d34eed1e62a753d87bb", `[product-production-artifact] terminal historical accepted checkpoint 缺失:${sfErrorP047}`, {p0: sfErrorP047}))(`${(input.task.taskKey)}`)
  }
  const snapshot = verified.snapshot
  const boundary = snapshot.contract.scope.productProduction
  const restoreImportedScope = input.restoreImportedScope === true
    || (input.allowImportedScopeRebound === true && snapshot.projection.state === 'running')
  let terminal = snapshot.projection
  let importedScopeRebound = hasImportedScopeRevalidationV1(snapshot)
  if (restoreImportedScope) {
    const last = snapshot.events[snapshot.events.length - 1]
    const completed = replayAgentRunEventsV1(snapshot.events.slice(0, -1))
    if (snapshot.run.status !== 'running' || snapshot.projection.state !== 'running'
      || last?.type !== 'verification.staled'
      || last.payload.reason !== 'project-import-scope-rebound'
      || completed.errors.length > 0 || completed.state !== 'completed'
      || completed.terminalReceiptHash !== last.payload.previousReceiptHash) {
      throw ((sfErrorP046) => new SfProjectCopyError("/source_61ea4687685df0d8f43e8a95", `[product-production-artifact] terminal historical import prefix 不闭合:${sfErrorP046}`, {p0: sfErrorP046}))(`${(input.task.taskKey)}`)
    }
    terminal = completed
    importedScopeRebound = true
  }
  if ((!restoreImportedScope && snapshot.run.status !== 'completed') || terminal.state !== 'completed'
    || snapshot.run.productBuildId !== input.build.id
    || snapshot.run.projectId !== input.scope.projectId || snapshot.run.workId !== input.scope.workId
    || snapshot.run.parentRunId == null || snapshot.run.parentRelation !== `task:${input.task.taskKey}`
    || (!restoreImportedScope && snapshot.run.terminalReceiptHash !== anchor.producerReceiptHash)
    || terminal.terminalReceiptHash !== anchor.producerReceiptHash
    || boundary?.productBuildId !== input.build.id || boundary.buildNumber !== input.build.buildNumber
    || boundary.controlEpoch !== anchor.controlEpoch || boundary.taskKey !== input.task.taskKey) {
    throw ((sfErrorP045) => new SfProjectCopyError("/source_5aed9590f659eb2022d4d696", `[product-production-artifact] terminal historical accepted Run 不闭合:${sfErrorP045}`, {p0: sfErrorP045}))(`${(input.task.taskKey)}`)
  }
  const root = await readAgentRunV1(input.scope, snapshot.run.parentRunId)
  const rootBoundary = root.contract.scope.productProduction
  if (root.run.projectId !== input.scope.projectId || root.run.workId !== input.scope.workId
    || root.run.productBuildId !== input.build.id || root.run.parentRunId != null
    || root.run.parentRelation != null || rootBoundary?.productBuildId !== input.build.id
    || rootBoundary.buildNumber !== input.build.buildNumber || rootBoundary.taskKey !== '$root'
    || rootBoundary.controlEpoch !== anchor.controlEpoch || rootBoundary.planHash !== boundary.planHash) {
    throw ((sfErrorP044) => new SfProjectCopyError("/source_81f3c46ac27ac4d86a4953e0", `[product-production-artifact] terminal historical accepted root 不闭合:${sfErrorP044}`, {p0: sfErrorP044}))(`${(input.task.taskKey)}`)
  }
  const candidate = exactRecord(verified.resumePayload, [
    'schema', 'version', 'taskKey', 'attempt', 'controlEpoch',
    'inputHash', 'candidateHash', 'result',
  ], new SfProjectCopyText("/source_effd337b49a305de5bee87f2",'historical producer candidate'))
  if (candidate.schema !== 'storyforge.product-production-task-candidate'
    || candidate.version !== 1 || candidate.taskKey !== input.task.taskKey
    || !Number.isSafeInteger(candidate.attempt) || Number(candidate.attempt) < 1
    || Number(candidate.attempt) > input.task.maxAttempts
    || candidate.controlEpoch !== anchor.controlEpoch || candidate.inputHash !== anchor.inputHash
    || !isSha256Hash(candidate.candidateHash)) {
    throw ((sfErrorP043) => new SfProjectCopyError("/source_4076d1f920a4730fb8df68f8", `[product-production-artifact] terminal historical accepted candidate 无效:${sfErrorP043}`, {p0: sfErrorP043}))(`${(input.task.taskKey)}`)
  }
  const result = exactRecord(candidate.result, ['artifacts', 'passedGateIds', 'usage'], new SfProjectCopyText("/source_aae330dd57bf3aab9f377fdf",'historical producer result'))
  if (!Array.isArray(result.artifacts) || !Array.isArray(result.passedGateIds)
    || result.passedGateIds.some(gate => typeof gate !== 'string' || !gate.trim())
    || new Set(result.passedGateIds).size !== result.passedGateIds.length
    || input.task.acceptanceGateIds.some(gate => !(result.passedGateIds as unknown[]).includes(gate))) {
    throw ((sfErrorP042) => new SfProjectCopyError("/source_4cf617589834468a0911c3a1", `[product-production-artifact] terminal historical accepted gates 无效:${sfErrorP042}`, {p0: sfErrorP042}))(`${(input.task.taskKey)}`)
  }
  safeUsageWithinBudget(result.usage, await readTextOpenWorldCreatorMediaTaskBudgetV1({
    scope: input.scope, buildId: input.build.id, task: input.task,
  }))
  const candidateHash = await hashProductProductionTaskCandidateV1(result)
  const receiptHash = await hashProductProductionTaskReceiptV1({
    taskKey: input.task.taskKey,
    attempt: Number(candidate.attempt),
    inputHash: anchor.inputHash,
    candidateHash,
    passedGateIds: result.passedGateIds as string[],
    usage: result.usage,
    controlEpoch: anchor.controlEpoch,
  })
  const checkpointStep = verified.projection.steps[input.task.taskKey]
  const terminalStep = terminal.steps[input.task.taskKey]
  if (candidateHash !== candidate.candidateHash || receiptHash !== anchor.producerReceiptHash
    || checkpointStep?.attempt !== Number(candidate.attempt)
    || checkpointStep.candidateHash !== candidateHash
    || terminalStep?.status !== 'succeeded' || terminalStep.attempt !== Number(candidate.attempt)
    || terminalStep.candidateHash !== candidateHash || terminalStep.outputHash !== candidateHash) {
    throw ((sfErrorP041) => new SfProjectCopyError("/source_b1f474bde2d56ecf8ce87167", `[product-production-artifact] terminal historical accepted receipt 不闭合:${sfErrorP041}`, {p0: sfErrorP041}))(`${(input.task.taskKey)}`)
  }
  const prepared = new Map<string, PreparedArtifactAcceptanceV1>()
  if (result.artifacts.length !== input.task.outputArtifactKeys.length
    || result.artifacts.length > TERMINAL_SAME_BUILD_SIBLING_LIMIT) {
    throw ((sfErrorP040) => new SfProjectCopyError("/source_16f50d54dddac1346684aef8", `[product-production-artifact] terminal historical candidate sibling 数量无效:${sfErrorP040}`, {p0: sfErrorP040}))(`${(input.task.taskKey)}`)
  }
  for (const rawArtifact of result.artifacts) {
    if (!rawArtifact || typeof rawArtifact !== 'object' || Array.isArray(rawArtifact)) {
      throw ((sfErrorP039) => new SfProjectCopyError("/source_3635aa92cac5d13f73c97b1f", `[product-production-artifact] terminal historical candidate Artifact 无效:${sfErrorP039}`, {p0: sfErrorP039}))(`${(input.task.taskKey)}`)
    }
    const row = rawArtifact as Record<string, unknown>
    const allowedArtifactKeys = [
      'artifactKey', 'requirementKey', 'kind', 'mediaKind', 'payload', 'metadata',
      'quality', 'rights', 'contentHash', 'blobObjectId', 'mimeType', 'byteSize',
    ]
    if (!('artifactKey' in row) || !('kind' in row) || !('payload' in row)
      || Object.keys(row).some(key => !allowedArtifactKeys.includes(key))) {
      throw ((sfErrorP038) => new SfProjectCopyError("/source_185638700379446839d308bb", `[product-production-artifact] terminal historical candidate Artifact 字段无效:${sfErrorP038}`, {p0: sfErrorP038}))(`${(input.task.taskKey)}`)
    }
    const next = await finalizePreparedContentHashV1(prepareArtifactAcceptanceV1({
      artifactKey: row.artifactKey as string,
      requirementKey: row.requirementKey as string | null | undefined,
      kind: row.kind as ProductBuildArtifactKindV1,
      mediaKind: row.mediaKind as ProductBuildArtifactRecordV1['mediaKind'] | undefined,
      payload: row.payload,
      metadata: row.metadata,
      quality: row.quality,
      rights: row.rights,
      contentHash: row.contentHash as string | undefined,
      blobObjectId: row.blobObjectId as number | null | undefined,
      mimeType: row.mimeType as string | null | undefined,
      byteSize: row.byteSize as number | undefined,
    }))
    if (prepared.has(next.artifactKey)) {
      throw ((sfErrorP037) => new SfProjectCopyError("/source_4697065e6851a39bd86d97cf", `[product-production-artifact] terminal historical candidate Artifact key 重复:${sfErrorP037}`, {p0: sfErrorP037}))(`${(input.task.taskKey)}`)
    }
    prepared.set(next.artifactKey, next)
  }
  if (prepared.size !== input.task.outputArtifactKeys.length
    || input.siblings.some(row => {
      const expected = prepared.get(row.artifactKey)
      return !expected || !samePreparedProducerArtifactV1({expected, importedScopeRebound,
        actual: {
          artifactKey: row.artifactKey,
          requirementKey: row.requirementKey,
          kind: row.kind,
          mediaKind: row.mediaKind,
          payloadJson: row.payloadJson,
          metadataJson: row.metadataJson,
          qualityJson: row.qualityJson,
          rightsJson: row.rightsJson,
          contentHash: row.contentHash,
          blobObjectId: row.blobObjectId,
          mimeType: row.mimeType,
          byteSize: row.byteSize,
        } satisfies PreparedArtifactAcceptanceV1})
    })) {
    throw ((sfErrorP036) => new SfProjectCopyError("/source_e7e4c3644a54caaf39a0a0d4", `[product-production-artifact] terminal historical accepted payload 不闭合:${sfErrorP036}`, {p0: sfErrorP036}))(`${(input.task.taskKey)}`)
  }
  await verifiedBlobProofsV1({ scope: input.scope, artifacts: input.siblings, label: new SfProjectCopyText('/source_da45e31aa32a994ef325aee0', 'terminal historical accepted') })
  return {runId: snapshot.run.id, attempt: Number(candidate.attempt), inputHash: anchor.inputHash,
    usage: result.usage, receiptHash}
}

/** Read-only proof of an original, superseded producer after project import.
 * The completed prefix and exact candidate remain authoritative; the caller
 * must also prove the immutable budget settlement before accepting the run. */
export async function verifyImportedHistoricalProductProductionTaskV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & {id: number}
  task: ProductProductionPlanTaskV3
  anchor: ProductBuildArtifactRecordV1
  allBuildRows: ProductBuildArtifactRecordV1[]
}) {
  const siblings = historicalTaskSiblingsV1(input)
  for (const row of siblings) {
    if (row.buildId !== input.build.id || row.controlEpoch >= input.build.controlEpoch
      || !await assertRecordInScope(input.scope, 'productBuildArtifacts', row, {owner: 'work'})) {
      throw new SfProjectCopyError("/source_75e26a63a8af9bad1a7c4341", '[product-production-artifact] historical import Artifact scope 不闭合')
    }
    await preparedStoredArtifactV1(row)
  }
  return verifyHistoricalAcceptedTaskV1({...input, siblings, restoreImportedScope: true})
}

async function verifyHistoricalCarriedTaskV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  plan: ProductProductionPlanV3
  task: ProductProductionPlanTaskV3
  siblings: ProductBuildArtifactRecordV1[]
  allowImportedScopeRebound?: boolean
  allBuildRows: ProductBuildArtifactRecordV1[]
}): Promise<void> {
  const anchor = input.siblings[0]
  if (anchor.producerRunId == null || anchor.producerReceiptHash == null
    || input.siblings.some(row => row.carriedFrom == null
      || row.inputHash !== anchor.inputHash
      || row.producerReceiptHash !== anchor.producerReceiptHash)) {
    throw ((sfErrorP035) => new SfProjectCopyError("/source_407cd23ac382fdf2cf96213e", `[product-production-artifact] terminal historical carried identity 不闭合:${sfErrorP035}`, {p0: sfErrorP035}))(`${(input.task.taskKey)}`)
  }
  const snapshot = await readAgentRunV1(input.scope, anchor.producerRunId)
  const boundary = snapshot.contract.scope.productProduction
  if (boundary && boundary.controlEpoch < anchor.controlEpoch && await productTypeForBuildV1(input.build.id) === 'ttrpg') {
    // Origin-preserving copies have no new byte producer. The caller follows
    // every immutable parent/proof until the actual accepted origin below.
    if (snapshot.run.status !== 'completed' || snapshot.projection.state !== 'completed'
      || snapshot.run.productBuildId !== input.build.id || boundary.taskKey !== input.task.taskKey
      || snapshot.run.terminalReceiptHash !== anchor.producerReceiptHash
      || snapshot.projection.terminalReceiptHash !== anchor.producerReceiptHash
      || input.siblings.some(row => row.producerRunId !== anchor.producerRunId)) {
      throw ((sfErrorP034) => new SfProjectCopyError("/source_d84cab6d7ca92c7b2db7f38f", `[product-production-artifact] terminal historical origin producer 不闭合:${sfErrorP034}`, {p0: sfErrorP034}))(`${(input.task.taskKey)}`)
    }
    return
  }
  const dependencies = input.task.dependsOn.map(taskKey => {
    const dependency = input.plan.tasks.find(task => task.taskKey === taskKey)!
    const rows = input.allBuildRows.filter(row => row.controlEpoch === anchor.controlEpoch
      && row.status === 'invalid' && dependency.outputArtifactKeys.includes(row.artifactKey))
    const receipts = new Set(rows.map(row => row.producerReceiptHash))
    if (rows.length !== dependency.outputArtifactKeys.length || receipts.size !== 1
      || receipts.has(null) || new Set(rows.map(row => row.artifactKey)).size !== rows.length) {
      throw ((sfErrorP033) => new SfProjectCopyError("/source_9954bcb47c61f1ba572597e4", `[product-production-artifact] terminal historical carried dependency 不闭合:${sfErrorP033}`, {p0: sfErrorP033}))(`${(taskKey)}`)
    }
    return { taskKey, receiptHash: rows[0].producerReceiptHash! }
  })
  const candidateHash = await hashProductProductionCarriedCandidateV1(input.siblings)
  const receiptHash = await hashProductProductionCarriedReceiptV1({
    taskKey: input.task.taskKey,
    inputHash: anchor.inputHash,
    candidateHash,
    dependencies,
    passedGateIds: input.task.acceptanceGateIds,
    controlEpoch: anchor.controlEpoch,
  })
  const terminalStep = snapshot.projection.steps[input.task.taskKey]
  const checkpoint = await latestCheckpointForFingerprintV1(anchor.producerRunId)
  if (receiptHash !== anchor.producerReceiptHash
    || !historicalRunCompletionMatchesV1(snapshot, receiptHash, input.allowImportedScopeRebound)
    || snapshot.run.productBuildId !== input.build.id
    || snapshot.run.parentRunId == null || snapshot.run.parentRelation !== `task:${input.task.taskKey}`
    || boundary?.productBuildId !== input.build.id || boundary.buildNumber !== input.build.buildNumber
    || boundary.controlEpoch !== anchor.controlEpoch || boundary.taskKey !== input.task.taskKey
    || terminalStep?.status !== 'succeeded' || terminalStep.attempt !== 1
    || terminalStep.candidateHash != null || terminalStep.outputHash !== candidateHash
    || checkpoint !== null) {
    throw ((sfErrorP032) => new SfProjectCopyError("/source_1a7350412537d59c55943ce4", `[product-production-artifact] terminal historical carried receipt 不闭合:${sfErrorP032}`, {p0: sfErrorP032}))(`${(input.task.taskKey)}`)
  }
  const root = await readAgentRunV1(input.scope, snapshot.run.parentRunId)
  const rootBoundary = root.contract.scope.productProduction
  if (root.run.productBuildId !== input.build.id || root.run.parentRunId != null
    || root.run.parentRelation != null || rootBoundary?.productBuildId !== input.build.id
    || rootBoundary.buildNumber !== input.build.buildNumber || rootBoundary.taskKey !== '$root'
    || rootBoundary.controlEpoch !== anchor.controlEpoch || rootBoundary.planHash !== boundary.planHash) {
    throw ((sfErrorP031) => new SfProjectCopyError("/source_1744e44ec318a046de749a8c", `[product-production-artifact] terminal historical carried root 不闭合:${sfErrorP031}`, {p0: sfErrorP031}))(`${(input.task.taskKey)}`)
  }
  await verifiedBlobProofsV1({ scope: input.scope, artifacts: input.siblings, label: new SfProjectCopyText('/source_8572465baed2b2a34f1a01bd', 'terminal historical carried') })
}

async function verifySameBuildCarriedLineageV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  plan: ProductProductionPlanV3
  target: ProductBuildArtifactRecordV1
  allBuildRows: ProductBuildArtifactRecordV1[]
  verifiedHistoricalTasks?: Set<string>
}): Promise<ProductBuildArtifactRecordV1 | null> {
  const preserveOrigin = await productTypeForBuildV1(input.build.id) === 'ttrpg'
  let current = input.target
  const visited = new Set<string>()
  for (let depth = 0; depth < TERMINAL_SAME_BUILD_LINEAGE_DEPTH_LIMIT; depth += 1) {
    const ref = current.carriedFrom
    const locator = `${current.artifactKey}:${current.version}:${current.controlEpoch}`
    if (!ref || ref.buildNumber !== input.build.buildNumber || visited.has(locator)) {
      throw ((sfErrorP030) => new SfProjectCopyError("/source_0b09883d46dc84266a219ee6", `[product-production-artifact] terminal same-build lineage cycle/boundary 无效:${sfErrorP030}`, {p0: sfErrorP030}))(`${(input.target.artifactKey)}`)
    }
    visited.add(locator)
    const parents = input.allBuildRows.filter(row => row.artifactKey === ref.artifactKey
      && row.version === ref.version && row.contentHash === ref.contentHash)
    if (parents.length !== 1) {
      throw ((sfErrorP029) => new SfProjectCopyError("/source_cbd6db94f0e1906025a2e9f3", `[product-production-artifact] terminal same-build source 缺失或不唯一:${sfErrorP029}`, {p0: sfErrorP029}))(`${(current.artifactKey)}`)
    }
    const parent = parents[0]
    if (parent.id == null || parent.buildId !== input.build.id
      || parent.projectId !== input.scope.projectId || parent.worldId !== input.scope.worldId
      || parent.workId !== input.scope.workId || parent.status !== 'invalid'
      || parent.version >= current.version || parent.controlEpoch >= current.controlEpoch
      || preserveOrigin && (current.producerRunId !== parent.producerRunId
        || current.producerReceiptHash !== parent.producerReceiptHash || current.inputHash !== parent.inputHash)
      || !sameCarriedArtifactEnvelopeV1(current, parent)) {
      throw ((sfErrorP028) => new SfProjectCopyError("/source_354bac9f5d10c02c3e4c78bf", `[product-production-artifact] terminal same-build envelope/status 不闭合:${sfErrorP028}`, {p0: sfErrorP028}))(`${(current.artifactKey)}`)
    }
    const ownerTasks = input.plan.tasks.filter(task => task.outputArtifactKeys.includes(parent.artifactKey))
    if (ownerTasks.length !== 1) {
      throw ((sfErrorP027) => new SfProjectCopyError("/source_702e3a6a6201d4c024194f59", `[product-production-artifact] terminal same-build owner 不唯一:${sfErrorP027}`, {p0: sfErrorP027}))(`${(parent.artifactKey)}`)
    }
    const task = ownerTasks[0]
    const siblings = historicalTaskSiblingsV1({ task, anchor: parent, allBuildRows: input.allBuildRows })
    const expectedProofHash = await frozenParentProofHash({
      source: parent,
      expectedBuildId: input.build.id,
      scope: input.scope,
    })
    if (ref.proofHash !== expectedProofHash) {
      throw ((sfErrorP026) => new SfProjectCopyError("/source_455bade045503192088eba49", `[product-production-artifact] terminal same-build proof 已变化:${sfErrorP026}`, {p0: sfErrorP026}))(`${(current.artifactKey)}`)
    }
    // Each historical task verifies its entire sibling group. Keep that work
    // local to one terminal read set instead of hashing the same checkpoint
    // once per output. Every Artifact still checks its own envelope/proof;
    // the terminal consumer retains the complete raw-row and Blob CAS.
    const taskIdentity = `${task.taskKey}:${parent.controlEpoch}:${parent.producerRunId}`
    const alreadyVerified = input.verifiedHistoricalTasks?.has(taskIdentity) === true
    if (parent.carriedFrom == null) {
      if (!alreadyVerified) await verifyHistoricalAcceptedTaskV1({
        scope: input.scope,
        build: input.build,
        task,
        siblings,
      })
      input.verifiedHistoricalTasks?.add(taskIdentity)
      return null
    }
    if (!alreadyVerified) await verifyHistoricalCarriedTaskV1({
      scope: input.scope,
      build: input.build,
      plan: input.plan,
      task,
      siblings,
      allBuildRows: input.allBuildRows,
    })
    input.verifiedHistoricalTasks?.add(taskIdentity)
    // A recovered Creator child has a same-Build hop followed by its original
    // cross-Build authorization. Return that verified historical boundary so
    // the caller can validate the actual parent and include its rows in CAS.
    if (parent.carriedFrom.buildNumber !== input.build.buildNumber) return parent
    current = parent
  }
  throw ((sfErrorP025) => new SfProjectCopyError("/source_346395a7488c68a961858b8a", `[product-production-artifact] terminal same-build lineage 超过 ${sfErrorP025} 层安全上限`, {p0: sfErrorP025}))(`${(TERMINAL_SAME_BUILD_LINEAGE_DEPTH_LIMIT)}`)
}

/** Character chat keeps the original producer on copied bytes. Prove both
 * that immutable origin and the separate current-epoch zero-provider carry.
 * Other products retain their existing terminal protocol. */
async function verifyChatPreservedProducerCarryV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  task: ProductProductionPlanTaskV3
  siblings: ProductBuildArtifactRecordV1[]
  allBuildRows: ProductBuildArtifactRecordV1[]
  ledger: ProductProductionPortableTaskLedgerEntryV1
  ledgerRunId: number
  rootRunId: number
  dependencies: Array<{ taskKey: string; receiptHash: string }>
}): Promise<void> {
  const { task, build, ledger } = input
  const explicitDecision = ['source.author-gate', 'media.anchor-author-gate', 'content.chat-author-gate', 'media.chat-author-gate'].includes(task.taskKey)
  if (task.reuse !== null || task.executionMode === 'human-import'
    || (task.executionMode === 'deterministic' && !explicitDecision)
    || ledger.attempt !== 1 || !isZeroPortableUsageV1(ledger.usage)
    || canonicalProductProductionJsonV2(ledger.passedGateIds) !== canonicalProductProductionJsonV2(task.acceptanceGateIds)) {
    throw ((sfErrorP024) => new SfProjectCopyError("/source_0db61067a7d1769f5053ec4f", `[product-production-artifact] chat carry task/ledger 不闭合:${sfErrorP024}`, {p0: sfErrorP024}))(`${(task.taskKey)}`)
  }
  const { productProductionTaskExecutionIdentityHashV1, frozenProductProductionTaskExecutionIdentityHashV1 } = await import('./scheduler')
  const executionIdentityHash = await productProductionTaskExecutionIdentityHashV1(task)
  const candidateHash = await hashProductProductionCarriedCandidateV1(input.siblings)
  const receiptHash = await hashProductProductionValueV2({
    schema: 'storyforge.product-production-carried-task-receipt', version: 1,
    taskKey: task.taskKey, inputHash: ledger.idempotencyKey, candidateHash,
    dependencies: input.dependencies, executionIdentityHash,
    passedGateIds: task.acceptanceGateIds, controlEpoch: build.controlEpoch,
  })
  const snapshot = await readAgentRunV1(input.scope, input.ledgerRunId)
  const boundary = snapshot.contract.scope.productProduction
  const step = snapshot.projection.steps[task.taskKey]
  const matchingChildren = await db.agentRuns.where('[parentRunId+parentRelation]')
    .equals([input.rootRunId, `task:${task.taskKey}`]).toArray()
  if (candidateHash !== ledger.candidateHash || receiptHash !== ledger.terminalReceiptHash
    || matchingChildren.length !== 1 || matchingChildren[0].id !== input.ledgerRunId
    || snapshot.run.parentRunId !== input.rootRunId || snapshot.run.parentRelation !== `task:${task.taskKey}`
    || snapshot.run.productBuildId !== build.id || snapshot.run.status !== 'completed'
    || snapshot.projection.state !== 'completed' || snapshot.run.terminalReceiptHash !== receiptHash
    || snapshot.projection.terminalReceiptHash !== receiptHash
    || step?.status !== 'succeeded' || step.attempt !== 1
    || step.candidateHash != null || step.outputHash !== candidateHash
    || await latestCheckpointForFingerprintV1(input.ledgerRunId) !== null
    || snapshot.events.some(event => event.type === 'model.requested')
    || !snapshot.events.some(event => event.type === 'verification.started'
      && event.payload.verifierSetVersion === 'product-production-carried-task-v1')
    || !boundary || boundary.productBuildId !== build.id || boundary.buildNumber !== build.buildNumber
    || boundary.controlEpoch !== build.controlEpoch || boundary.planHash !== build.planHash
    || boundary.taskKey !== task.taskKey
    || await frozenProductProductionTaskExecutionIdentityHashV1(task, snapshot) !== executionIdentityHash) {
    throw ((sfErrorP023) => new SfProjectCopyError("/source_8a205c610b517ce92fd30a8c", `[product-production-artifact] chat carry synthetic receipt 不闭合:${sfErrorP023}`, {p0: sfErrorP023}))(`${(task.taskKey)}`)
  }
  const origins: ProductBuildArtifactRecordV1[] = []
  for (const target of input.siblings) {
    let current = target
    for (let depth = 0; ; depth += 1) {
      if (depth >= TERMINAL_SAME_BUILD_LINEAGE_DEPTH_LIMIT) {
        throw new SfProjectCopyError("/source_0341e17076f55bae0a519a69", '[product-production-artifact] chat carry lineage 超过安全上限')
      }
      const ref = current.carriedFrom
      const parents = ref == null ? [] : input.allBuildRows.filter(row => row.artifactKey === ref.artifactKey
        && row.version === ref.version && row.contentHash === ref.contentHash)
      const parent = parents[0]
      if (!ref || ref.buildNumber !== build.buildNumber || parents.length !== 1
        || parent.id == null || parent.buildId !== build.id || parent.status !== 'invalid'
        || parent.projectId !== input.scope.projectId || parent.worldId !== input.scope.worldId
        || parent.workId !== input.scope.workId || parent.version >= current.version
        || parent.controlEpoch >= current.controlEpoch || !sameCarriedArtifactEnvelopeV1(current, parent)
        || parent.producerRunId == null || parent.producerReceiptHash == null
        || current.producerRunId !== parent.producerRunId
        || current.producerReceiptHash !== parent.producerReceiptHash || current.inputHash !== parent.inputHash) {
        throw ((sfErrorP022) => new SfProjectCopyError("/source_516d096aaf3b9c895766e1c9", `[product-production-artifact] chat carry origin lineage 不闭合:${sfErrorP022}`, {p0: sfErrorP022}))(`${(target.artifactKey)}`)
      }
      if (parent.carriedFrom == null) { origins.push(parent); break }
      current = parent
    }
  }
  if (new Set(origins.map(row => row.producerRunId)).size !== 1
    || new Set(origins.map(row => row.controlEpoch)).size !== 1) {
    throw ((sfErrorP021) => new SfProjectCopyError("/source_7c04dcf3bf9d9eef72daf85b", `[product-production-artifact] chat carry origin siblings 不闭合:${sfErrorP021}`, {p0: sfErrorP021}))(`${(task.taskKey)}`)
  }
  const historicalSiblings = historicalTaskSiblingsV1({ task, anchor: origins[0], allBuildRows: input.allBuildRows })
  if (historicalSiblings.some(row => !origins.some(origin => origin.id === row.id))) {
    throw ((sfErrorP020) => new SfProjectCopyError("/source_49ea4bb429a4135f25ac004f", `[product-production-artifact] chat carry origin sibling set 不闭合:${sfErrorP020}`, {p0: sfErrorP020}))(`${(task.taskKey)}`)
  }
  await verifyHistoricalAcceptedTaskV1({ scope: input.scope, build, task, siblings: origins })
  const origin = await readAgentRunV1(input.scope, origins[0].producerRunId!)
  if (await frozenProductProductionTaskExecutionIdentityHashV1(task, origin) !== executionIdentityHash) {
    throw ((sfErrorP019) => new SfProjectCopyError("/source_c6902d72701f05a507704591", `[product-production-artifact] chat carry origin Skill 已变化:${sfErrorP019}`, {p0: sfErrorP019}))(`${(task.taskKey)}`)
  }
}

/** Revalidate only a preserved, completed ancestor of a same-Build carry.
 * Import stales its local scope receipt too; restoring just the current epoch
 * leaves the actual producer chain unusable after an otherwise valid backup. */
async function verifyImportedTextOpenWorldHistoricalTaskV1(input: {
  scope: WorkspaceScope
  buildId: number
  runId: number
}, readParentProof: () => ReturnType<typeof readTextOpenWorldBudgetRecoveryCarryProofsV1>): Promise<{
  snapshot: AgentRunSnapshotV1; receiptHash: string; carried: boolean
} | null> {
  const scope = await resolveScope({ scope: input.scope })
  const buildRow = await db.productBuilds.get(input.buildId)
  if (!buildRow?.id || !await assertRecordInScope(scope, 'productBuilds', buildRow, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_dc9613d2dd4a9bbc91fa06ac", '[product-production-artifact] imported historical Build 跨 Work')
  }
  const build = buildRow as ProductBuildRecordV1 & { id: number }
  const production = await db.productProductions.get(build.productionId)
  const plan = parseProductProductionPlanV3(build.planJson, undefined, build.briefHash)
  const snapshot = await readAgentRunV1(scope, input.runId)
  const boundary = snapshot.contract.scope.productProduction
  if (production?.productType !== 'text-open-world' || plan.productType !== 'text-open-world'
    || !boundary || boundary.productBuildId !== build.id || boundary.buildNumber !== build.buildNumber
    || boundary.controlEpoch >= build.controlEpoch
    || await hashProductProductionValueV2(plan) !== build.planHash) {
    throw new SfProjectCopyError("/source_33dc3defb7a910c21f771793", '[product-production-artifact] imported historical Plan/Run 不闭合')
  }
  if (boundary.planHash !== await hashProductProductionValueV2({ ...plan, controlEpoch: boundary.controlEpoch })) {
    // A derived child's first epoch retained its explicit cross-Build reuse
    // plan. Later epochs remove that flag; only the original signed
    // authorization can prove this historical Plan, never a guessed rebind.
    const authority = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope, buildId: build.id })
    const authorizedPlan = authority.repair?.authorizedProductionPlan ?? authority.media?.authorizedProductionPlan
      ?? (authority.origin === 'creator-budget-recovery-v1' ? authority.budgetRecovery.authorizedPlan : null)
    if (!authorizedPlan || authorizedPlan.controlEpoch !== boundary.controlEpoch
      || boundary.planHash !== await hashProductProductionValueV2(authorizedPlan)) {
      throw new SfProjectCopyError("/source_33dc3defb7a910c21f771793", '[product-production-artifact] imported historical Plan/Run 不闭合')
    }
  }
  const task = plan.tasks.find(row => row.taskKey === boundary.taskKey)
  const allBuildRows = await db.productBuildArtifacts.where('buildId').equals(build.id).toArray()
  const anchor = allBuildRows.find(row => row.producerRunId === input.runId)
  if (!task || !anchor || anchor.controlEpoch !== boundary.controlEpoch || !anchor.producerReceiptHash) {
    throw new SfProjectCopyError("/source_ecc26cdfc18ec3bf7319b674", '[product-production-artifact] imported historical producer 缺失')
  }
  if (snapshot.projection.state === 'completed') return null
  if (!historicalRunCompletionMatchesV1(snapshot, anchor.producerReceiptHash, true)) {
    throw new SfProjectCopyError("/source_a461704254d1d936ae663f0b", '[product-production-artifact] imported historical Run 不是 scope rebind 完成态')
  }
  const siblings = historicalTaskSiblingsV1({ task, anchor, allBuildRows })
  if (siblings.some(row => row.projectId !== scope.projectId || row.worldId !== scope.worldId || row.workId !== scope.workId)) {
    throw new SfProjectCopyError("/source_706b9254bbbadf2d326ac97c", '[product-production-artifact] imported historical Artifact 跨 Work')
  }
  if (anchor.carriedFrom == null) {
    await verifyHistoricalAcceptedTaskV1({ scope, build, task, siblings, allowImportedScopeRebound: true })
  } else {
    await verifyHistoricalCarriedTaskV1({ scope, build, plan, task, siblings, allBuildRows, allowImportedScopeRebound: true })
    const budgetParents: ProductBuildArtifactRecordV1[] = []
    for (const target of siblings) {
      const boundary = target.carriedFrom?.buildNumber === build.buildNumber
        ? await verifySameBuildCarriedLineageV1({ scope, build, plan, target, allBuildRows })
        : target
      if (boundary) budgetParents.push(boundary)
    }
    if (budgetParents.length) await verifyHistoricalCreatorParentReferencesV1({ scope, buildId: build.id, targets: budgetParents }, readParentProof)
  }
  return { snapshot, receiptHash: anchor.producerReceiptHash, carried: anchor.carriedFrom != null }
}

/** One import operation may restore many epochs of the same parent prefix.
 * Reuse only this operation's verified proof, with exact row/Blob CAS on each
 * use. Nothing is cached across operations or accepted from the caller. */
export async function* verifyImportedTextOpenWorldHistoricalTasksV1(input: {
  scope: WorkspaceScope
  buildId: number
  runIds: readonly number[]
}) {
  let parentProof: Awaited<ReturnType<typeof readTextOpenWorldBudgetRecoveryCarryProofsV1>> | undefined
  let commandRowsJson: string | undefined
  const readParentProof = async () => {
    if (!parentProof) {
      const target = await db.productBuilds.get(input.buildId)
      if (!target) throw new SfProjectCopyError("/source_16a13c42138d098d0d5d4a7d", '[product-production-artifact] imported historical Build 缺失')
      commandRowsJson = recordRowsJsonV1(await db.productProductionCommands
        .where('productionId').equals(target.productionId).toArray())
      parentProof = await readTextOpenWorldCreatorParentCarryProofsV1({
        scope: input.scope, targetBuildId: input.buildId,
      })
    }
    await refreshVerifiedBlobProofsV1({ scope: input.scope,
      expected: parentProof.physicalBlobProofRows, label: new SfProjectCopyText('/source_3495902634e383fcd1f3e118', 'imported historical budget parent') })
    await db.transaction('r', scopeTransactionTables(
      db.productProductions, db.productProductionBriefs, db.productBuilds,
      db.productBuildArtifacts, db.mediaBlobObjects, db.productProductionCommands,
      db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints,
    ), async () => {
      if (recordRowsJsonV1(await db.productProductionCommands.where('productionId')
        .equals(parentProof!.readSet.productionRow.id).toArray()) !== commandRowsJson) {
        throw new SfProjectCopyError("/source_84cf697fdef060c2b6b36ef8", '[product-production-artifact] imported historical budget authority commands 已变化')
      }
      await assertProductBuildTerminalReadSetUnchangedV1({ readSet: parentProof!.readSet })
    })
    return parentProof
  }
  for (const runId of input.runIds) {
    yield await verifyImportedTextOpenWorldHistoricalTaskV1({ ...input, runId }, readParentProof)
  }
}

function terminalLedgerRunIdV1(budgetLedgerJson: string, taskKey: string): number {
  const parsed = JSON.parse(budgetLedgerJson) as { tasks?: Record<string, { runId?: unknown }> }
  const runId = parsed.tasks?.[taskKey]?.runId
  if (!Number.isSafeInteger(runId) || Number(runId) < 1) {
    throw ((sfErrorP018) => new SfProjectCopyError("/source_ffa932f4b964131bfd8679ed", `[product-production-artifact] terminal ledger 缺少 task Run:${sfErrorP018}`, {p0: sfErrorP018}))(`${(taskKey)}`)
  }
  return Number(runId)
}

interface TerminalRawLedgerTaskV1 {
  runId: number
  attempt: number
  status: 'settled'
  idempotencyKey: string
  candidateHash: string
  terminalReceiptHash: string
  passedGateIds: string[]
  usage: ProductProductionPortableTaskLedgerEntryV1['usage']
  errorCode: null
}

function terminalRawLedgerTaskV1(
  budgetLedgerJson: string,
  taskKey: string,
): TerminalRawLedgerTaskV1 {
  const parsed = JSON.parse(budgetLedgerJson) as { tasks?: Record<string, unknown> }
  const value = parsed.tasks?.[taskKey]
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw ((sfErrorP017) => new SfProjectCopyError("/source_6f3b0854be57ac0b660cf13e", `[product-production-artifact] terminal ledger task 缺失:${sfErrorP017}`, {p0: sfErrorP017}))(`${(taskKey)}`)
  }
  return value as TerminalRawLedgerTaskV1
}

function isZeroPortableUsageV1(value: ProductProductionPortableTaskLedgerEntryV1['usage']): boolean {
  return value.modelCalls === 0 && value.inputTokens === 0 && value.outputTokens === 0
    && value.mediaCalls === 0 && value.costUsd === 0
    && value.durationMs === 0 && value.storageBytes === 0
}

interface ProductBuildTerminalArtifactGroupV1 {
  buildId: number
  rows: ProductBuildArtifactRecordV1[]
}

/** Raw rows that make the terminal proof true. Hashing the verifier result is
 * not a CAS: the scheduler must re-read these exact rows in the same IndexedDB
 * transaction that takes/finalizes the terminal claim. */
export interface ProductBuildTerminalCasReadSetV1 {
  recoveryParents?: ProductBuildTerminalCasReadSetV1[]
  authorityCommands?: Array<{ id: number; rowJson: string }>
  targetBuildId: number
  targetRootRunId: number
  productionRow: ProductProductionRecordV1 & { id: number }
  buildRows: Array<ProductBuildRecordV1 & { id: number }>
  briefRows: Array<ProductProductionBriefRecordV1 & { id: number }>
  artifactGroups: ProductBuildTerminalArtifactGroupV1[]
  runRows: Array<AgentRunRecord & { id: number }>
  eventRows: Array<AgentRunEventRecord & { id: number }>
  checkpointRows: Array<AgentRunCheckpointRecord & { id: number }>
  blobRows: Array<MediaBlobObjectRecordV1 & { id: number }>
  /** Only native author-input publication consumes these command receipts. */
  authorCommandRows?: ProductProductionCommandRecordV1[]
  sealedParentReadSets?: ProductBuildTerminalCasReadSetV1[]
}

/** Read-only same-Build content proof. Preparation runs outside IndexedDB's
 * write transaction; assertCurrent closes the exact raw read set inside it.
 * This exposes the existing producer/lineage verifier, not a new acceptance path. */
export async function prepareTtrpgOpenContentRevisionSourceV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1 & { id: number }
  artifactKey: string
  version: number
  contentHash: string
  historical?: boolean
}) {
  const { scope, build } = input
  const plan = parseProductProductionPlanV3(build.planJson)
  const production = await db.productProductions.get(build.productionId)
  const brief = await db.productProductionBriefs.where('[productionId+revision]')
    .equals([build.productionId, build.briefRevision]).first()
  if (!production || production.productType !== 'ttrpg' || plan.productType !== 'ttrpg'
    || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })
    || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
    || await hashProductProductionValueV2(plan) !== build.planHash
    || plan.briefHash !== build.briefHash || plan.buildNumber !== build.buildNumber
    || !['ttrpg.open.source-facts', 'ttrpg.open.rule-system', 'ttrpg.open.situation-layer'].includes(input.artifactKey)) {
    throw new SfProjectCopyError("/source_f9e990a7557936ce0eedeb07", '[ttrpg-content-revision] 原稿不属于准确的跑团制作计划')
  }
  if (!brief || !await assertRecordInScope(scope, 'productProductionBriefs', brief, { owner: 'work' })
    || brief.briefHash !== build.briefHash || brief.status !== 'authorized') {
    throw new SfProjectCopyError("/source_e1654befd33ea1556c336405", '[ttrpg-content-revision] 原稿没有准确的已授权方案')
  }
  const parsedBrief = parseProductProductionBriefV3(brief.briefJson)
  if (!parsedBrief.ttrpgOpen || await hashProductProductionValueV2(parsedBrief) !== build.briefHash) {
    throw new SfProjectCopyError("/source_e7dbdb5c6099fa5ca9b4e090", '[ttrpg-content-revision] 原稿的冻结方案已变化')
  }
  parseProductProductionPlanV3(build.planJson, parsedBrief, build.briefHash)
  const tasks = plan.tasks.filter(task => task.outputArtifactKeys.includes(input.artifactKey))
  const task = tasks[0]
  if (tasks.length !== 1 || task.taskKey !== input.artifactKey || task.executionMode !== 'model'
    || task.reuse !== null || task.outputArtifactKeys.length !== 1) {
    throw new SfProjectCopyError("/source_2566f9ae10a0daea8fe2cb50", '[ttrpg-content-revision] 原稿没有唯一的本轮内容生产者')
  }
  const rows = await db.productBuildArtifacts.where('buildId').equals(build.id).toArray()
  const matches = rows.filter(row => row.artifactKey === input.artifactKey
    && row.version === input.version && row.contentHash === input.contentHash)
  const artifact = matches[0]
  if (matches.length !== 1 || artifact.id == null
    || !await assertRecordInScope(scope, 'productBuildArtifacts', artifact, { owner: 'work' })
    || artifact.blobObjectId != null
    || (input.historical ? !['accepted', 'carried-forward', 'invalid'].includes(artifact.status)
      || artifact.controlEpoch >= build.controlEpoch
      : artifact.controlEpoch !== plan.controlEpoch || !['accepted', 'carried-forward'].includes(artifact.status))
    || artifact.carriedFrom != null && artifact.carriedFrom.buildNumber !== build.buildNumber) {
    throw new SfProjectCopyError("/source_a6901625c84729ff125bfe9c", '[ttrpg-content-revision] 原稿版本、状态、来源或作用域已变化')
  }
  const readSet = await collectSameBuildCarryParentReadSetV1([artifact])
  await preparedStoredArtifactV1(artifact)
  if (artifact.carriedFrom) {
    await verifySameBuildCarriedLineageV1({ scope, build, plan, target: artifact, allBuildRows: rows })
  } else {
    await verifyHistoricalAcceptedTaskV1({ scope, build, task, siblings: [artifact] })
  }
  const proofHash = await frozenParentProofHash({ scope, source: artifact, expectedBuildId: build.id })
  const assertCurrent = async () => {
    const current = await db.productBuilds.get(build.id)
    const currentProduction = await db.productProductions.get(build.productionId)
    const currentRows = await db.productBuildArtifacts.where('buildId').equals(build.id).toArray()
    if (canonicalProductProductionJsonV2(current) !== canonicalProductProductionJsonV2(build)
      || canonicalProductProductionJsonV2(currentProduction) !== canonicalProductProductionJsonV2(production)
      || canonicalProductProductionJsonV2(await db.productProductionBriefs.get(brief.id!)) !== canonicalProductProductionJsonV2(brief)
      || !sameStoredArtifactRowsV1(rows, currentRows)) {
      throw new SfProjectCopyError("/source_10140f23d4c7c60c2418212a", '[ttrpg-content-revision] 原稿证明读取后制作状态已变化')
    }
    await assertSameBuildCarryParentReadSetUnchangedV1(readSet)
  }
  await assertCurrent()
  return { artifact, proofHash, assertCurrent }
}

function recordRowsJsonV1(rows: unknown[]): string {
  return canonicalProductProductionJsonV2([...rows].sort((left, right) => {
    const leftId = Number((left as { id?: unknown }).id ?? 0)
    const rightId = Number((right as { id?: unknown }).id ?? 0)
    return leftId - rightId
  }))
}

function blobMetadataForCasV1(row: MediaBlobObjectRecordV1 & { id: number }): unknown {
  return { ...row, data: null, indexeddbDataByteLength: row.data?.byteLength ?? null }
}

function sameExactBlobRowV1(
  expected: MediaBlobObjectRecordV1 & { id: number },
  actual: MediaBlobObjectRecordV1 & { id: number },
): boolean {
  return canonicalProductProductionJsonV2(blobMetadataForCasV1(expected))
      === canonicalProductProductionJsonV2(blobMetadataForCasV1(actual))
    && sameArrayBufferV1(expected.data, actual.data)
}

async function collectTerminalCasReadSetV1(input: {
  production: ProductProductionRecordV1 & { id: number }
  build: ProductBuildRecordV1 & { id: number }
  allBuildRows: ProductBuildArtifactRecordV1[]
  rootRunId: number
}): Promise<ProductBuildTerminalCasReadSetV1> {
  const buildRows = (await db.productBuilds.where('productionId').equals(input.production.id).toArray())
    .filter((row): row is ProductBuildRecordV1 & { id: number } => row.id != null)
    .sort((left, right) => left.id - right.id)
  const buildByNumber = new Map(buildRows.map(row => [row.buildNumber, row]))
  const relevantBuildIds = new Set<number>([input.build.id])
  if (input.build.parentBuildNumber != null) {
    const parent = buildByNumber.get(input.build.parentBuildNumber)
    if (parent) relevantBuildIds.add(parent.id)
  }
  for (const row of input.allBuildRows) {
    const sourceBuildNumber = row.carriedFrom?.buildNumber
    if (sourceBuildNumber == null || sourceBuildNumber === input.build.buildNumber) continue
    const source = buildByNumber.get(sourceBuildNumber)
    if (source) relevantBuildIds.add(source.id)
  }
  const artifactGroups: ProductBuildTerminalArtifactGroupV1[] = []
  for (const buildId of [...relevantBuildIds].sort((left, right) => left - right)) {
    const rows = buildId === input.build.id
      ? input.allBuildRows
      : await db.productBuildArtifacts.where('buildId').equals(buildId).toArray()
    artifactGroups.push({ buildId, rows: [...rows].sort((left, right) => (left.id ?? 0) - (right.id ?? 0)) })
  }
  const briefRows = (await db.productProductionBriefs.where('productionId').equals(input.production.id).toArray())
    .filter((row): row is ProductProductionBriefRecordV1 & { id: number } => row.id != null)
    .sort((left, right) => left.id - right.id)
  const runRows = (await db.agentRuns.where('productBuildId').equals(input.build.id).toArray())
    .filter((row): row is AgentRunRecord & { id: number } => row.id != null)
    .sort((left, right) => left.id - right.id)
  const eventRows: Array<AgentRunEventRecord & { id: number }> = []
  const checkpointRows: Array<AgentRunCheckpointRecord & { id: number }> = []
  for (const run of runRows) {
    const [events, checkpoints] = await Promise.all([
      db.agentRunEvents.where('runId').equals(run.id).toArray(),
      db.agentRunCheckpoints.where('runId').equals(run.id).toArray(),
    ])
    eventRows.push(...events.filter((row): row is AgentRunEventRecord & { id: number } => row.id != null))
    checkpointRows.push(...checkpoints.filter((row): row is AgentRunCheckpointRecord & { id: number } => row.id != null))
  }
  eventRows.sort((left, right) => left.id - right.id)
  checkpointRows.sort((left, right) => left.id - right.id)
  const blobIds = [...new Set(artifactGroups.flatMap(group => group.rows)
    .map(row => row.blobObjectId)
    .filter((id): id is number => id != null))].sort((left, right) => left - right)
  const blobRows: Array<MediaBlobObjectRecordV1 & { id: number }> = []
  for (const blobId of blobIds) {
    const row = await db.mediaBlobObjects.get(blobId)
    if (row?.id != null) blobRows.push(row as MediaBlobObjectRecordV1 & { id: number })
  }
  return {
    targetBuildId: input.build.id,
    targetRootRunId: input.rootRunId,
    productionRow: input.production,
    buildRows,
    briefRows,
    artifactGroups,
    runRows,
    eventRows,
    checkpointRows,
    blobRows,
  }
}

function terminalCasReadSetFingerprintJsonV1(readSet: ProductBuildTerminalCasReadSetV1): string {
  return canonicalProductProductionJsonV2({
    recoveryParents: readSet.recoveryParents?.map(parent => terminalCasReadSetFingerprintJsonV1(parent)) ?? [],
    authorityCommands: readSet.authorityCommands ?? [],
    targetBuildId: readSet.targetBuildId,
    targetRootRunId: readSet.targetRootRunId,
    productionRow: readSet.productionRow,
    buildRows: readSet.buildRows,
    briefRows: readSet.briefRows,
    artifactGroups: readSet.artifactGroups,
    runRows: readSet.runRows,
    eventRows: readSet.eventRows,
    checkpointRows: readSet.checkpointRows,
    blobRows: readSet.blobRows.map(blobMetadataForCasV1),
    ...(readSet.authorCommandRows ? { authorCommandRows: readSet.authorCommandRows } : {}),
    ...(readSet.sealedParentReadSets?.length ? {
      sealedParentReadSets: readSet.sealedParentReadSets.map(terminalCasReadSetFingerprintJsonV1),
    } : {}),
  })
}

/** Must be called from the terminal claim/commit transaction. It performs no
 * WebCrypto, OPFS access or nested verified-run reads; only exact raw-row CAS. */
export async function assertProductBuildTerminalReadSetUnchangedV1(input: {
  readSet: ProductBuildTerminalCasReadSetV1
  mutableTargetBuild?: boolean
  mutableRunIds?: number[]
  mutableBuildIds?: readonly number[]
}): Promise<void> {
  const mutableBuilds = new Set(input.mutableBuildIds ?? [])
  if (input.mutableTargetBuild) mutableBuilds.add(input.readSet.targetBuildId)
  for (const parent of input.readSet.recoveryParents ?? []) {
    await assertProductBuildTerminalReadSetUnchangedV1({ readSet: parent,
      mutableBuildIds: [...mutableBuilds], mutableRunIds: input.mutableRunIds })
  }
  for (const command of input.readSet.authorityCommands ?? []) {
    if (canonicalProductProductionJsonV2(await db.productProductionCommands.get(command.id)) !== command.rowJson) {
      throw new SfProjectCopyError("/source_05522fe5748b8db8aa484d37", '[product-production-artifact] terminal CAS Creator 派生授权已变化')
    }
  }
  const mutableRuns = new Set(input.mutableRunIds ?? [])
  const expectedProduction = input.readSet.productionRow
  if (input.readSet.authorCommandRows) {
    const commands = await db.productProductionCommands.where('productionId').equals(expectedProduction.id).toArray()
    if (recordRowsJsonV1(commands) !== recordRowsJsonV1(input.readSet.authorCommandRows)) {
      throw new SfProjectCopyError("/source_688e2aad908c00c749061144", '[product-production-artifact] terminal CAS 作者命令 proof set 已变化')
    }
  }
  const currentProduction = await db.productProductions.get(expectedProduction.id)
  if (!currentProduction
    || canonicalProductProductionJsonV2(currentProduction)
      !== canonicalProductProductionJsonV2(expectedProduction)) {
    throw new SfProjectCopyError("/source_3ee7428bc963fea21c0bb0cd", '[product-production-artifact] terminal CAS Production 已变化')
  }
  const currentBuildRows = (await db.productBuilds.where('productionId')
    .equals(expectedProduction.id).toArray())
    .filter(row => !mutableBuilds.has(row.id!))
  const expectedBuildRows = input.readSet.buildRows
    .filter(row => !mutableBuilds.has(row.id))
  if (recordRowsJsonV1(currentBuildRows) !== recordRowsJsonV1(expectedBuildRows)) {
    throw new SfProjectCopyError("/source_ba0db7f045578305cd771d0f", '[product-production-artifact] terminal CAS Build proof set 已变化')
  }
  const currentBriefRows = await db.productProductionBriefs.where('productionId')
    .equals(expectedProduction.id).toArray()
  if (recordRowsJsonV1(currentBriefRows) !== recordRowsJsonV1(input.readSet.briefRows)) {
    throw new SfProjectCopyError("/source_656601ad0aea5e3bbfdc2860", '[product-production-artifact] terminal CAS Brief proof set 已变化')
  }
  for (const group of input.readSet.artifactGroups) {
    const currentRows = await db.productBuildArtifacts.where('buildId').equals(group.buildId).toArray()
    if (recordRowsJsonV1(currentRows) !== recordRowsJsonV1(group.rows)) {
      throw ((sfErrorP016) => new SfProjectCopyError("/source_3d3337a61ca096a432c76882", `[product-production-artifact] terminal CAS Artifact proof set 已变化:${sfErrorP016}`, {p0: sfErrorP016}))(`${(group.buildId)}`)
    }
  }
  const currentRunRows = (await db.agentRuns.where('productBuildId')
    .equals(input.readSet.targetBuildId).toArray()).filter(row => !mutableRuns.has(row.id!))
  const expectedRunRows = input.readSet.runRows.filter(row => !mutableRuns.has(row.id))
  if (recordRowsJsonV1(currentRunRows) !== recordRowsJsonV1(expectedRunRows)) {
    throw new SfProjectCopyError("/source_79e8a5eab1a03407817f64a4", '[product-production-artifact] terminal CAS Run proof set 已变化')
  }
  for (const run of input.readSet.runRows) {
    if (mutableRuns.has(run.id)) continue
    const [currentEvents, currentCheckpoints] = await Promise.all([
      db.agentRunEvents.where('runId').equals(run.id).toArray(),
      db.agentRunCheckpoints.where('runId').equals(run.id).toArray(),
    ])
    const expectedEvents = input.readSet.eventRows.filter(row => row.runId === run.id)
    const expectedCheckpoints = input.readSet.checkpointRows.filter(row => row.runId === run.id)
    if (recordRowsJsonV1(currentEvents) !== recordRowsJsonV1(expectedEvents)
      || recordRowsJsonV1(currentCheckpoints) !== recordRowsJsonV1(expectedCheckpoints)) {
      throw ((sfErrorP015) => new SfProjectCopyError("/source_4abd77c5ab8a3fc9554c16a1", `[product-production-artifact] terminal CAS Run events/checkpoints 已变化:${sfErrorP015}`, {p0: sfErrorP015}))(`${(run.id)}`)
    }
  }
  for (const expectedBlob of input.readSet.blobRows) {
    const currentBlob = await db.mediaBlobObjects.get(expectedBlob.id)
    if (!currentBlob || currentBlob.id == null
      || !sameExactBlobRowV1(expectedBlob, currentBlob as MediaBlobObjectRecordV1 & { id: number })) {
      throw ((sfErrorP014) => new SfProjectCopyError("/source_6463d3ef1e73da80048a0d85", `[product-production-artifact] terminal CAS Blob proof 已变化:${sfErrorP014}`, {p0: sfErrorP014}))(`${(expectedBlob.id)}`)
    }
  }
  for (const readSet of input.readSet.sealedParentReadSets ?? []) {
    await assertProductBuildTerminalReadSetUnchangedV1({
      readSet, mutableBuildIds: [...mutableBuilds], mutableRunIds: input.mutableRunIds,
    })
  }
}

export interface VerifiedProductBuildTerminalArtifactSetV1 {
  artifacts: ProductBuildArtifactRecordV1[]
  /** Exact active rows consumed by the terminal verifier. The scheduler must
   * compare this at both claim and commit before publishing the v2 seal. */
  artifactReadSetJson: string
  verificationReadSetJson: string
  casReadSet: ProductBuildTerminalCasReadSetV1
  /** Physical-byte closure read while proving this terminal state. It covers
   * current active Artifacts plus every active Artifact in a sealed parent
   * Build used by cross-Build carry. Publication must refresh this whole map
   * immediately before its write transaction; runtime presentation assets are
   * only one consumer-facing subset. */
  physicalBlobProofRows: Map<number, MediaBlobObjectRecordV1 & { id: number }>
}

/**
 * Re-verifies the complete active Artifact closure immediately before the root
 * terminal seal is created. Acceptance-time proof is necessary but not
 * sufficient: IndexedDB rows remain mutable storage and therefore every active
 * sibling must still match its Plan owner, producer/synthetic receipt, ledger,
 * payload bytes and carry lineage at terminal join.
 */
type BuildArtifactVerificationInputV1 = {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  expectedControlEpoch: number
  expectedPlanHash: string
}

async function verifyProductBuildTerminalArtifactSetWithAncestorsV1(input: BuildArtifactVerificationInputV1, ancestors: readonly number[]): Promise<VerifiedProductBuildTerminalArtifactSetV1> {
  return verifyProductBuildArtifactSetV1(input, 'terminal', ancestors)
}

export function verifyProductBuildTerminalArtifactSetV1(input: BuildArtifactVerificationInputV1): Promise<VerifiedProductBuildTerminalArtifactSetV1> {
  return verifyProductBuildArtifactSetV1(input, 'terminal')
}

/** Does not seal a Build or grant release authority. No caller-supplied task
 * subset is accepted: the exact completed prefix is derived from durable proof. */
export async function verifyTextOpenWorldBudgetRecoveryPrefixV1(input: BuildArtifactVerificationInputV1) {
  const verified = await verifyProductBuildArtifactSetV1(input, 'budget-prefix')
  const build = verified.casReadSet.buildRows.find(row => row.id === input.buildId)!
  const plan = parseProductProductionPlanV3(build.planJson, undefined, build.briefHash)
  const failure = await readTextOpenWorldBudgetFailureV1({ scope: input.scope, build, plan })
  const portableLedger = parseProductProductionPortableTaskLedgerV1({
    plan: { ...plan, tasks: plan.tasks.filter(task => failure.completedTaskKeys.includes(task.taskKey)) },
    budgetLedgerJson: failure.completedLedgerJson,
  })
  const prefixHash = await hashProductProductionValueV2({
    schema: 'storyforge.text-open-world-budget-recovery-prefix', version: 1,
    productionKey: verified.casReadSet.productionRow.productionKey,
    buildNumber: build.buildNumber, briefHash: build.briefHash,
    controlEpoch: build.controlEpoch, planHash: build.planHash,
    portableLedger, budget: failure.portableBudget,
    artifacts: verified.artifacts.map(row => ({
      artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash,
      inputHash: row.inputHash, producerReceiptHash: row.producerReceiptHash,
      parentArtifactHash: row.parentArtifactHash, carriedFrom: row.carriedFrom,
      metadataJson: row.metadataJson, qualityJson: row.qualityJson, rightsJson: row.rightsJson,
      kind: row.kind, requirementKey: row.requirementKey, mediaKind: row.mediaKind,
      mimeType: row.mimeType, byteSize: row.byteSize,
    })),
  })
  return { ...verified, prefixHash, completedTaskKeys: failure.completedTaskKeys, portableLedger }
}

async function verifyProductBuildArtifactSetV1(
  input: BuildArtifactVerificationInputV1,
  mode: 'terminal' | 'budget-prefix',
  ancestors: readonly number[] = [],
): Promise<VerifiedProductBuildTerminalArtifactSetV1> {
  if (ancestors.includes(input.buildId) || ancestors.length >= 128) {
    throw new SfProjectCopyError("/source_6a19be7746641a665d9fda27", '[product-production-artifact] cross-build lineage 循环或超过安全上限')
  }
  const verificationAncestors = [...ancestors, input.buildId]
  const scope = await resolveScope({ scope: input.scope })
  const [productionRow, buildRow] = await Promise.all([
    db.productProductions.get(input.productionId),
    db.productBuilds.get(input.buildId),
  ])
  if (!productionRow || productionRow.id == null || !buildRow || buildRow.id == null
    || !await assertRecordInScope(scope, 'productProductions', productionRow, { owner: 'work' })
    || !await assertRecordInScope(scope, 'productBuilds', buildRow, { owner: 'work' })
    || buildRow.productionId !== productionRow.id
    || buildRow.controlEpoch !== input.expectedControlEpoch
    || buildRow.planHash !== input.expectedPlanHash
    || !(mode === 'budget-prefix' ? ['recovery-required']
      : ['building', 'validating', 'preview-ready', 'release-ready', 'released']).includes(buildRow.status)) {
    throw new SfProjectCopyError("/source_853a4b3b850c2d9849f1d337", '[product-production-artifact] terminal Build/Production authority 已过期')
  }
  const production = productionRow as ProductProductionRecordV1 & { id: number }
  const build = buildRow as ProductBuildRecordV1 & { id: number }
  const plan = parseProductProductionPlanV3(build.planJson, undefined, build.briefHash)
  if (canonicalProductProductionJsonV2(plan) !== build.planJson
    || await hashProductProductionValueV2(plan) !== build.planHash
    || plan.productType !== production.productType
    || plan.buildNumber !== build.buildNumber || plan.controlEpoch !== build.controlEpoch) {
    throw new SfProjectCopyError("/source_85740680ed3e12e9a02e1256", '[product-production-artifact] terminal Plan/Build 不闭合')
  }
  const budgetFailure = mode === 'budget-prefix'
    ? await readTextOpenWorldBudgetFailureV1({ scope, build, plan }) : null
  const verifiedTasks = budgetFailure
    ? plan.tasks.filter(task => budgetFailure.completedTaskKeys.includes(task.taskKey)) : plan.tasks
  const allBuildRows = await db.productBuildArtifacts.where('buildId').equals(build.id).toArray()
  const artifacts = allBuildRows
    .filter(row => row.controlEpoch === build.controlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
    .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey) || left.version - right.version)
  const expectedKeys = verifiedTasks.flatMap(task => task.outputArtifactKeys).sort()
  const actualKeys = artifacts.map(row => row.artifactKey).sort()
  if (expectedKeys.length !== actualKeys.length
    || expectedKeys.some((key, index) => key !== actualKeys[index])) {
    throw new SfProjectCopyError("/source_bc91bf1a9fe6c0f9d40d63f3", '[product-production-artifact] terminal active Artifact 未精确覆盖 Plan outputs')
  }
  if (artifacts.some(row => row.id == null || row.buildId !== build.id
    || row.projectId !== scope.projectId || row.worldId !== scope.worldId || row.workId !== scope.workId
    || row.controlEpoch !== build.controlEpoch || !Number.isSafeInteger(row.version) || row.version < 1)) {
    throw new SfProjectCopyError("/source_aa447302bdeaf9ea1164c065", '[product-production-artifact] terminal Artifact scope/build/epoch 包络无效')
  }
  const preparedByKey = new Map<string, PreparedArtifactAcceptanceV1>()
  for (const artifact of artifacts) {
    preparedByKey.set(artifact.artifactKey, await preparedStoredArtifactV1(artifact))
  }
  const portableLedger = parseProductProductionPortableTaskLedgerV1({
    budgetLedgerJson: budgetFailure?.completedLedgerJson ?? build.budgetLedgerJson,
    plan: { ...plan, tasks: verifiedTasks },
  })
  const ledgerByTask = new Map(portableLedger.map(row => [row.taskKey, row]))
  const rootRunId = ledgerRootRunIdV1(build.budgetLedgerJson)
  const casReadSet = await collectTerminalCasReadSetV1({
    production,
    build,
    allBuildRows,
    rootRunId,
  })
  const rootSnapshot = await readAgentRunV1(scope, rootRunId)
  const rootBoundary = rootSnapshot.contract.scope.productProduction
  if (rootSnapshot.run.productBuildId !== build.id
    || rootSnapshot.run.projectId !== scope.projectId || rootSnapshot.run.workId !== scope.workId
    || rootSnapshot.run.parentRunId != null || rootSnapshot.run.parentRelation != null
    || !rootBoundary || rootBoundary.productBuildId !== build.id
    || rootBoundary.buildNumber !== build.buildNumber
    || rootBoundary.controlEpoch !== build.controlEpoch
    || rootBoundary.planHash !== build.planHash || rootBoundary.taskKey !== '$root'
    || casReadSet.runRows.filter(row => row.id === rootRunId).length !== 1
    || casReadSet.checkpointRows.some(row => row.runId === rootRunId)) {
    throw new SfProjectCopyError("/source_6b7f6066ed8f296afc4d4fdd", '[product-production-artifact] terminal root Run 边界或 checkpoint 不合法')
  }
  const physicalBlobProofRows = await verifiedBlobProofsV1({ scope, artifacts, label: new SfProjectCopyText('/source_4e686af7bdcc5ae005a24762', 'terminal') })
  const briefRow = casReadSet.briefRows.find(row => row.revision === build.briefRevision && row.briefHash === build.briefHash)
  const nativeAuthorReceipts = new Map<string, string>()
  const avgNativeBrief=production.productType==='avg'&&briefRow?parseProductProductionBriefV3(briefRow.briefJson):null
  if (avgNativeBrief&&(avgNativeBrief.avgAssembly||avgNativeBrief.avgVisualPlanning||avgNativeBrief.avgSoundPlanning)) {
    casReadSet.authorCommandRows = (await db.productProductionCommands.where('productionId').equals(production.id).toArray())
      .sort((left,right) => (left.id ?? 0) - (right.id ?? 0))
    const { verifyFrozenAvgAuthorInputsV1 } = await import('../avg/author-artifacts')
    const author = await verifyFrozenAvgAuthorInputsV1({ scope, buildId:build.id, expectedBuildRevision:build.stateRevision, controlEpoch:build.controlEpoch })
    nativeAuthorReceipts.set(author.artifact.artifactKey, author.authorReceiptHash)
    for (const script of author.scripts) nativeAuthorReceipts.set(script.artifact.artifactKey, script.authorReceiptHash)
    for (const choice of author.mediaChoices ?? []) {
      nativeAuthorReceipts.set(choice.artifact.artifactKey, choice.authorReceiptHash)
      if (choice.review) nativeAuthorReceipts.set(choice.review.artifact.artifactKey, choice.review.authorReceiptHash)
    }
    for (const choice of author.voiceChoices ?? []) {
      nativeAuthorReceipts.set(choice.artifact.artifactKey, choice.authorReceiptHash)
      nativeAuthorReceipts.set(choice.review.artifact.artifactKey, choice.review.authorReceiptHash)
    }
    for (const choice of author.soundChoices ?? []) {
      nativeAuthorReceipts.set(choice.artifact.artifactKey, choice.authorReceiptHash)
      nativeAuthorReceipts.set(choice.review.artifact.artifactKey, choice.review.authorReceiptHash)
    }
    if (author.soundPlan) nativeAuthorReceipts.set(author.soundPlan.artifact.artifactKey, author.soundPlan.authorReceiptHash)
    if (author.authorStage) nativeAuthorReceipts.set(author.authorStage.artifact.artifactKey, author.authorStage.authorReceiptHash)
    if(avgNativeBrief.avgVisualPlanning){
      const {readAvgConfirmedVisualArtifactsV4,readAvgConfirmedVisualArtifactsV5}=await import('../avg/author-artifacts')
      const read=avgNativeBrief.avgVisualPlanning.version===5?readAvgConfirmedVisualArtifactsV5:readAvgConfirmedVisualArtifactsV4
      const visual=await read({scope,buildId:build.id,expectedBuildRevision:build.stateRevision,
        controlEpoch:build.controlEpoch,artifactKeys:plan.tasks.filter(t=>['avg-author-visual-bible','avg-author-media-brief'].includes(t.kind)).flatMap(t=>t.outputArtifactKeys)},true)
      for(const row of visual)nativeAuthorReceipts.set(row.artifact.artifactKey,row.authorReceiptHash)
    }
  }
  const proofMembers: unknown[] = []
  for (const task of verifiedTasks) {
    const siblings = task.outputArtifactKeys.map(key => artifacts.find(row => row.artifactKey === key)!)
    const statuses = new Set(siblings.map(row => row.status))
    const ledger = ledgerByTask.get(task.taskKey)!
    const rawLedger = terminalRawLedgerTaskV1(build.budgetLedgerJson, task.taskKey)
    const ledgerRunId = terminalLedgerRunIdV1(build.budgetLedgerJson, task.taskKey)
    if (statuses.size !== 1
      || task.acceptanceGateIds.some(gate => !ledger.passedGateIds.includes(gate))) {
      throw ((sfErrorP013) => new SfProjectCopyError("/source_6e350ccfb60db822caa14b92", `[product-production-artifact] terminal task siblings/ledger 不闭合:${sfErrorP013}`, {p0: sfErrorP013}))(`${(task.taskKey)}`)
    }
    if (siblings[0].status === 'accepted') {
      const authorReceiptHash = nativeAuthorReceipts.get(siblings[0].artifactKey)
      if (authorReceiptHash) {
        const { verifyAvgAuthorTaskTerminalV1 } = await import('../avg/author-terminal-proof')
        proofMembers.push(await verifyAvgAuthorTaskTerminalV1({ scope, build, rootRunId, task, siblings, ledger, ledgerRunId,
          dependencies:task.dependsOn.map(taskKey => ({ taskKey, receiptHash:ledgerByTask.get(taskKey)!.terminalReceiptHash })), authorReceiptHash }))
        continue
      }
      const producerRunIds = new Set(siblings.map(row => row.producerRunId))
      const receiptHashes = new Set(siblings.map(row => row.producerReceiptHash))
      const inputHashes = new Set(siblings.map(row => row.inputHash))
      const producerRunId = siblings[0].producerRunId
      const receiptHash = siblings[0].producerReceiptHash
      const inputHash = siblings[0].inputHash
      if (producerRunIds.size !== 1 || receiptHashes.size !== 1 || inputHashes.size !== 1
        || siblings.some(row => row.carriedFrom !== null || row.parentArtifactHash !== null)
        || producerRunId == null || receiptHash == null
        || producerRunId !== ledgerRunId || receiptHash !== ledger.terminalReceiptHash
        || inputHash !== ledger.idempotencyKey) {
        throw ((sfErrorP012) => new SfProjectCopyError("/source_4a067f1c7d36dc9bcd676b63", `[product-production-artifact] terminal accepted sibling producer/ledger 不闭合:${sfErrorP012}`, {p0: sfErrorP012}))(`${(task.taskKey)}`)
      }
      const matchingChildren = await db.agentRuns.where('[parentRunId+parentRelation]')
        .equals([rootRunId, `task:${task.taskKey}`]).toArray()
      if (matchingChildren.length !== 1 || matchingChildren[0].id !== producerRunId) {
        throw ((sfErrorP011) => new SfProjectCopyError("/source_81ff18871227596976dedc8a", `[product-production-artifact] terminal accepted task producer 不唯一:${sfErrorP011}`, {p0: sfErrorP011}))(`${(task.taskKey)}`)
      }
      const proof = await verifiedProducerCandidateV1({
        scope,
        build,
        producerRunId,
        producerReceiptHash: receiptHash,
        inputHash,
        fresh: true,
        budgetRecoveryPrefix: mode === 'budget-prefix',
      })
      const mismatchedArtifacts = siblings.filter(row => {
          const expected = proof.artifacts.get(row.artifactKey)
          return !expected || !samePreparedProducerArtifactV1({
            expected,
            actual: preparedByKey.get(row.artifactKey),
            importedScopeRebound: proof.importedScopeRebound,
          })
        })
      const mismatchCodes = [
        proof.task.taskKey !== task.taskKey ? 'task' : null,
        proof.attempt !== ledger.attempt ? 'attempt' : null,
        proof.candidateHash !== ledger.candidateHash ? 'candidate' : null,
        proof.receiptHash !== ledger.terminalReceiptHash ? 'receipt' : null,
        canonicalProductProductionJsonV2(proof.passedGateIds)
          !== canonicalProductProductionJsonV2(rawLedger.passedGateIds) ? 'gates' : null,
        canonicalProductProductionJsonV2(proof.usage)
          !== canonicalProductProductionJsonV2(ledger.usage) ? 'usage' : null,
        mismatchedArtifacts.length > 0 ? `artifacts(${mismatchedArtifacts.map(row => row.artifactKey).join(',')})` : null,
      ].filter((code): code is string => code != null)
      if (mismatchCodes.length > 0) {
        throw ((sfErrorP010, sfErrorP1) => new SfProjectCopyError("/source_988800a919cc53afee614393", `[product-production-artifact] terminal accepted candidate/receipt/ledger 不闭合:${sfErrorP010}:${sfErrorP1}`, {p0: sfErrorP010, p1: sfErrorP1}))(`${(task.taskKey)}`, `${(mismatchCodes.join('|'))}`)
      }
      if (avgNativeBrief?.avgSoundPlanning) {
        const { productProductionTaskUsesWorldGatewayV1 } = await import('./source-contracts')
        if (productProductionTaskUsesWorldGatewayV1(task)) {
          const { verifyContextGatewayCandidateEvidenceV1 } = await import('../context-gateway/attempt-evidence')
          await verifyContextGatewayCandidateEvidenceV1({
            scope, runId: producerRunId, stepId: task.taskKey,
            attempt: proof.attempt, candidateHash: proof.candidateHash,
          })
        }
      }
      proofMembers.push({
        taskKey: task.taskKey,
        status: 'accepted',
        producerRunId,
        inputHash,
        candidateHash: proof.candidateHash,
        receiptHash,
      })
      continue
    }

    if (production.productType === 'character-interaction'
      && siblings.every(row => row.carriedFrom?.buildNumber === build.buildNumber)) {
      await verifyChatPreservedProducerCarryV1({
        scope, build, task, siblings, allBuildRows, ledger, ledgerRunId, rootRunId,
        dependencies: task.dependsOn.map(taskKey => ({ taskKey, receiptHash: ledgerByTask.get(taskKey)!.terminalReceiptHash })),
      })
      proofMembers.push({ taskKey: task.taskKey, status: 'carried-forward',
        producerRunId: ledgerRunId, inputHash: ledger.idempotencyKey,
        candidateHash: ledger.candidateHash, receiptHash: ledger.terminalReceiptHash,
        lineage: siblings.map(row => row.carriedFrom) })
      continue
    }

    const producerRunIds = new Set(siblings.map(row => row.producerRunId))
    const receiptHashes = new Set(siblings.map(row => row.producerReceiptHash))
    const inputHashes = new Set(siblings.map(row => row.inputHash))
    // Immutable bytes retain their original producer. The current epoch's
    // independent synthetic Run proves reuse and is owned by its ledger.
    const producerRunId = ledgerRunId
    const receiptHash = ledger.terminalReceiptHash
    const inputHash = ledger.idempotencyKey
    const lineageBuildNumbers = new Set(siblings.map(row => row.carriedFrom?.buildNumber))
    if (producerRunIds.size !== 1 || receiptHashes.size !== 1 || inputHashes.size !== 1
      || siblings.some(row => row.carriedFrom == null || !isSha256Hash(row.producerReceiptHash ?? '') || !isSha256Hash(row.inputHash))
      || rawLedger.attempt !== 1
      || canonicalProductProductionJsonV2(rawLedger.passedGateIds)
        !== canonicalProductProductionJsonV2(task.acceptanceGateIds)
      || !isZeroPortableUsageV1(ledger.usage) || lineageBuildNumbers.size !== 1
      || lineageBuildNumbers.has(undefined)
      || (lineageBuildNumbers.has(build.buildNumber)
        ? task.executionMode === 'deterministic'
          && !isTextOpenWorldEpochReusableDeterministicTaskV1(task) || task.reuse !== null
        : task.reuse == null || task.reuse.requiresRevalidation !== true)) {
      throw ((sfErrorP09) => new SfProjectCopyError("/source_5a2b27998cf23cc9370a0b11", `[product-production-artifact] terminal carried sibling producer/ledger 不闭合:${sfErrorP09}`, {p0: sfErrorP09}))(`${(task.taskKey)}`)
    }
    const dependencies = task.dependsOn.map(taskKey => ({
      taskKey,
      receiptHash: ledgerByTask.get(taskKey)!.terminalReceiptHash,
    }))
    const candidateHash = await hashProductProductionCarriedCandidateV1(siblings)
    const { productProductionTaskExecutionIdentityHashV1 } = await import('./scheduler')
    const expectedReceiptHash = await hashProductProductionCarriedReceiptV1({
      taskKey: task.taskKey,
      inputHash,
      candidateHash,
      dependencies,
      passedGateIds: task.acceptanceGateIds,
      controlEpoch: build.controlEpoch,
      ...(production.productType === 'ttrpg' ? { executionIdentityHash: await productProductionTaskExecutionIdentityHashV1(task) } : {}),
    })
    const snapshot = await readAgentRunV1(scope, producerRunId)
    const boundary = snapshot.contract.scope.productProduction
    const matchingChildren = await db.agentRuns.where('[parentRunId+parentRelation]')
      .equals([rootRunId, `task:${task.taskKey}`]).toArray()
    const terminalStep = snapshot.projection.steps[task.taskKey]
    const carriedCheckpoint = await latestCheckpointForFingerprintV1(producerRunId)
    if (candidateHash !== ledger.candidateHash || expectedReceiptHash !== receiptHash
      || matchingChildren.length !== 1 || matchingChildren[0].id !== producerRunId
      || snapshot.run.parentRunId !== rootRunId || snapshot.run.parentRelation !== `task:${task.taskKey}`
      || snapshot.run.productBuildId !== build.id || snapshot.run.status !== 'completed'
      || snapshot.projection.state !== 'completed' || snapshot.projection.terminalReceiptHash !== receiptHash
      || snapshot.run.terminalReceiptHash !== receiptHash
      || terminalStep?.status !== 'succeeded' || terminalStep.attempt !== 1
      || terminalStep.candidateHash != null || terminalStep.outputHash !== candidateHash
      || carriedCheckpoint !== null
      || !boundary || boundary.productBuildId !== build.id || boundary.buildNumber !== build.buildNumber
      || boundary.controlEpoch !== build.controlEpoch || boundary.planHash !== build.planHash
      || boundary.taskKey !== task.taskKey) {
      throw ((sfErrorP08) => new SfProjectCopyError("/source_77bec063cf46249385603899", `[product-production-artifact] terminal carried synthetic receipt 不闭合:${sfErrorP08}`, {p0: sfErrorP08}))(`${(task.taskKey)}`)
    }
    proofMembers.push({
      taskKey: task.taskKey,
      status: 'carried-forward',
      producerRunId,
      inputHash,
      candidateHash,
      receiptHash,
      lineage: siblings.map(row => row.carriedFrom),
    })
  }

  const carried = artifacts.filter(row => row.status === 'carried-forward')
  const crossBuildNumbers = [...new Set(carried.map(row => row.carriedFrom?.buildNumber)
    .filter((value): value is number => value != null && value !== build.buildNumber))]
  for (const sourceBuildNumber of crossBuildNumbers) {
    const sourceBuildRow = await db.productBuilds.where('[productionId+buildNumber]')
      .equals([build.productionId, sourceBuildNumber]).first()
    if (!sourceBuildRow || sourceBuildRow.id == null
      || !await assertRecordInScope(scope, 'productBuilds', sourceBuildRow, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_0e1deb872ab868207b8f1925", '[product-production-artifact] terminal carried source Build 缺失')
    }
    const sourceBuild = sourceBuildRow as ProductBuildRecordV1 & { id: number }
    const sourceRows = await db.productBuildArtifacts.where('buildId').equals(sourceBuild.id).toArray()
    const activeSourceRows = sourceRows.filter(row => row.controlEpoch === sourceBuild.controlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
    const targetRows = carried.filter(row => row.carriedFrom?.buildNumber === sourceBuildNumber)
    const sources = targetRows.map(target => sourceRows.find(source => (
      source.artifactKey === target.carriedFrom?.artifactKey
        && source.version === target.carriedFrom.version
        && source.contentHash === target.carriedFrom.contentHash
        && source.controlEpoch === sourceBuild.controlEpoch
        && (source.status === 'accepted' || source.status === 'carried-forward')
    ))).filter((row): row is ProductBuildArtifactRecordV1 => row != null)
    if (sources.length !== targetRows.length) {
      throw new SfProjectCopyError("/source_6c1ee2c9e384e14db5a20c2c", '[product-production-artifact] terminal carried source Artifact 缺失')
    }
    const authorization = await crossBuildCarryAuthorizationV1({
      scope,
      production,
      sourceBuild,
      targetBuild: build,
      sources,
      artifactKeys: targetRows.map(row => row.artifactKey),
    })
    const context = await crossBuildSourceProofContextV1({
      scope,
      production,
      build: sourceBuild,
      activeRows: activeSourceRows,
      verificationAncestors,
      budgetPrefixHash: authorization.budgetPrefixHash,
    })
    if (context.originPreservingProof) {
      casReadSet.sealedParentReadSets ??= []
      casReadSet.sealedParentReadSets.push(context.originPreservingProof.casReadSet)
    }
    if (context.recoveryCasReadSet) (casReadSet.recoveryParents ??= []).push(context.recoveryCasReadSet)
    mergeBlobProofRowsV1({
      target: physicalBlobProofRows,
      source: context.blobProofs,
      label: ((p0) => new SfProjectCopyText('/source_9d61c565d2430167474083a1', `terminal parent Build #${p0}`, { p0 }))(String(sourceBuildNumber)),
    })
    for (let index = 0; index < targetRows.length; index += 1) {
      const target = targetRows[index]
      const source = sources[index]
      const expectedProofHash = await sealedParentProofHashV1({
        context,
        source,
        blobContentHash: source.blobObjectId == null
          ? null : context.blobProofs.get(source.blobObjectId)?.contentHash ?? null,
      })
      if (!sameCarriedArtifactEnvelopeV1(target, source)
        || (production.productType !== 'text-adventure'
          && target.carriedFrom?.proofHash !== expectedProofHash)) {
        throw ((sfErrorP07) => new SfProjectCopyError("/source_6d1490924a762e8b2e68004b", `[product-production-artifact] terminal cross-build lineage 不闭合:${sfErrorP07}`, {p0: sfErrorP07}))(`${(target.artifactKey)}`)
      }
    }
  }
  const historicalCrossBuildParents: ProductBuildArtifactRecordV1[] = []
  const verifiedHistoricalTasks = new Set<string>()
  for (const target of carried.filter(row => row.carriedFrom?.buildNumber === build.buildNumber
    && production.productType !== 'character-interaction')) {
    const crossBuildParent = await verifySameBuildCarriedLineageV1({
      scope,
      build,
      plan,
      target,
      allBuildRows,
      verifiedHistoricalTasks,
    })
    if (crossBuildParent) historicalCrossBuildParents.push(crossBuildParent)
  }
  if (historicalCrossBuildParents.length > 0) {
    const parentProof = await verifyHistoricalCreatorParentReferencesV1({ scope, buildId: build.id, targets: historicalCrossBuildParents })
    ;(casReadSet.recoveryParents ??= []).push(parentProof.readSet)
    mergeBlobProofRowsV1({ target: physicalBlobProofRows, source: parentProof.physicalBlobProofRows,
      label: ((p0) => new SfProjectCopyText('/source_fc1f66b06d8d9f4c458713ec', `terminal historical Creator parent #${p0}`, { p0 }))(String(parentProof.sourceBuildNumber)) })
  }
  if (carried.some(row => !row.carriedFrom
    || (production.productType !== 'text-adventure'
      && !(production.productType === 'character-interaction' && row.carriedFrom.buildNumber === build.buildNumber)
      && !isSha256Hash(row.carriedFrom.proofHash ?? ''))
    || row.carriedFrom.artifactKey !== row.artifactKey
    || row.carriedFrom.contentHash !== row.contentHash
    || row.parentArtifactHash !== row.contentHash)) {
    throw new SfProjectCopyError("/source_aab3e663efd78daef2d9faa5", '[product-production-artifact] terminal carried lineage 包络无效')
  }
  const artifactReadSetJson = canonicalProductProductionJsonV2(
    artifacts.map(row => ({ ...row, id: row.id ?? null })),
  )
  return {
    artifacts,
    artifactReadSetJson,
    verificationReadSetJson: canonicalProductProductionJsonV2({
      buildId: build.id,
      controlEpoch: build.controlEpoch,
      planHash: build.planHash,
      budgetLedgerJson: build.budgetLedgerJson,
      artifacts: JSON.parse(artifactReadSetJson),
      proofMembers,
      physicalBlobProofIds: [...physicalBlobProofRows.keys()].sort((left, right) => left - right),
      casReadSet: JSON.parse(terminalCasReadSetFingerprintJsonV1(casReadSet)),
    }),
    casReadSet,
    physicalBlobProofRows,
  }
}

/**
 * The only deterministic/candidate-to-Build adoption boundary. It verifies the
 * Build epoch and stores an immutable accepted version; formal tables remain
 * untouched until package adoption.
 */
async function acceptSealedProducerArtifactV1(
  input: ProductBuildArtifactAcceptanceInputV1,
  avgMediaRawAdmission = false,
  avgVisualPlanningAdmission = false,
  avgSoundPlanningAdmission = false,
): Promise<ProductBuildArtifactRecordV1> {
  if (isAvgProcessedAudioArtifactKeyV1(input.artifactKey) && !avgMediaRawAdmission) {
    throw new SfProjectCopyError("/source_0d6ace2e949269d036f5a0f5", '[avg-audio-process] 加工音频专用producer准入尚未就绪，不能回退通用工件写口')
  }
  const scope = await resolveScope({ scope: input.scope })
  if (!isSha256Hash(input.inputHash)) throw new SfProjectCopyError("/source_7fa51a72f1cb4d7db6d31d92", '[product-production-artifact] inputHash 无效')
  if (input.producerReceiptHash != null && !isSha256Hash(input.producerReceiptHash)) {
    throw new SfProjectCopyError("/source_355fb991a57033690c9e215a", '[product-production-artifact] producerReceiptHash 无效')
  }
  if ((input.producerRunId == null) !== (input.producerReceiptHash == null)) {
    throw new SfProjectCopyError("/source_58baacb547d110761223fd75", '[product-production-artifact] producer Run/receipt 必须同时存在或同时为空')
  }
  const prepared = await finalizePreparedContentHashV1(prepareArtifactAcceptanceV1(input))
  await assertProductBuildArtifactContentHashV1(prepared)
  const preliminaryBuild = await db.productBuilds.get(input.buildId)
  if (!preliminaryBuild || preliminaryBuild.id == null
    || !await assertRecordInScope(scope, 'productBuilds', preliminaryBuild, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_b4e51fef6afd502633e7b488", '[product-production-artifact] Build 不存在或跨 Work')
  }
  // After V4 author inputs are complete the shared scheduler revisits already
  // settled semantic/image checkpoints while integrating. This is an exact read,
  // never permission to admit a new proposal, compilation or processed image.
  let v4CheckpointRead=avgVisualPlanningAdmission||avgSoundPlanningAdmission
  if(avgMediaRawAdmission&&preliminaryBuild.status==='integrating'
    &&(input.artifactKey.startsWith('avg.media.raw.')||input.artifactKey.startsWith('avg.media.processed.'))){
    const briefRow=await db.productProductionBriefs.where('[productionId+revision]')
      .equals([preliminaryBuild.productionId,preliminaryBuild.briefRevision]).first()
    const stored=briefRow?JSON.parse(briefRow.briefJson) as {avgVisualPlanning?:unknown}:null
    if(stored?.avgVisualPlanning){
      if(!briefRow||!await assertRecordInScope(scope,'productProductionBriefs',briefRow,{owner:'work'})
        ||briefRow.briefHash!==preliminaryBuild.briefHash||briefRow.status!=='authorized'
        ||briefRow.authorizedAt!==preliminaryBuild.authorizedAt
        ||await hashProductProductionValueV2(parseProductProductionBriefV3(briefRow.briefJson))!==preliminaryBuild.briefHash)throw new SfProjectCopyError("/source_43c27ba3caad2417d7f4a8ea", '[avg-visual-plan] 组装复核缺少准确冻结 V4 Brief')
      v4CheckpointRead=true
    }
  }
  if(v4CheckpointRead&&preliminaryBuild.status==='integrating'&&preliminaryBuild.controlEpoch===input.controlEpoch){
    const rows=await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([input.buildId,input.artifactKey])
      .filter(row=>row.status==='accepted'&&row.controlEpoch===input.controlEpoch).toArray()
    const row=rows[0]
    if(rows.length!==1||!row||row.producerRunId!==input.producerRunId||row.producerReceiptHash!==input.producerReceiptHash
      ||row.inputHash!==input.inputHash||canonicalProductProductionJsonV2(await preparedStoredArtifactV1(row))!==canonicalProductProductionJsonV2(prepared))throw new SfProjectCopyError("/source_71e96ad39d5785cb5411f194", '[avg-visual-plan] 组装阶段只能复核原已接收的准确语义工件')
    return verifyAcceptedProductBuildArtifactV1({scope,buildId:input.buildId,artifactKey:row.artifactKey,version:row.version,contentHash:row.contentHash})
  }
  if (preliminaryBuild.controlEpoch !== input.controlEpoch
    || !['authorized', 'building'].includes(preliminaryBuild.status) && !(avgMediaRawAdmission && preliminaryBuild.status === 'integrating')) {
    throw new SfProjectCopyError("/source_6b8409ade088e642fc41ca01", '[product-production-artifact] Build epoch 已过期或不可写')
  }
  if (['text-open-world.source-pin', 'text-open-world.source-pin-unit'].includes(prepared.kind)) {
    throw new SfProjectCopyError("/source_00a84d83bda62021f768e588", '[product-production-artifact] SourcePin 必须通过整包原子验收入口写入')
  }
  let producerProof: VerifiedProducerCandidateV1 | null = null
  if (input.producerRunId != null && input.producerReceiptHash != null) {
    producerProof = await verifiedProducerCandidateV1({
      scope,
      build: preliminaryBuild as ProductBuildRecordV1 & { id: number },
      producerRunId: input.producerRunId,
      producerReceiptHash: input.producerReceiptHash,
      inputHash: input.inputHash,
    })
    const expected = producerProof.artifacts.get(prepared.artifactKey)
    if (!expected || canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(prepared)) {
      throw new SfProjectCopyError("/source_7a2e9fa4ca3bdea89a35375b", '[product-production-artifact] Artifact 与 producer checkpoint candidate 不一致')
    }
  } else {
    throw new SfProjectCopyError("/source_f76232d8974bac28f17f7803", '[product-production-artifact] 普通 Artifact 必须携带已验证 producer checkpoint')
  }
  const voiceAdmission = avgMediaRawAdmission && input.artifactKey.startsWith('avg.voice.raw.')
    ? await import('../avg/voice-production-admission') : null
  const audioProcessingAdmission = avgMediaRawAdmission && isAvgProcessedAudioArtifactKeyV1(input.artifactKey)
    ? await import('../avg/audio-processing-admission') : null
  const avgAdmission = avgMediaRawAdmission && !voiceAdmission && !audioProcessingAdmission ? await import('../avg/media-production-admission') : null
  const planningAdmission = avgVisualPlanningAdmission ? await import('../avg/visual-planning-admission') : null
  const soundPlanningAdmission = avgSoundPlanningAdmission ? await import('../avg/sound-planning-admission') : null
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productProductionCommands,
    db.productBuilds, db.productBuildArtifacts, db.mediaBlobObjects,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints,
    ...(avgMediaRawAdmission || avgVisualPlanningAdmission || avgSoundPlanningAdmission ? [db.avgDraftMedia, db.agentRunArtifacts] : []),
  ), async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_b4e51fef6afd502633e7b488", '[product-production-artifact] Build 不存在或跨 Work')
    }
    if (build.controlEpoch !== input.controlEpoch
      || !['authorized', 'building'].includes(build.status) && !(avgMediaRawAdmission && build.status === 'integrating')) {
      throw new SfProjectCopyError("/source_6b8409ade088e642fc41ca01", '[product-production-artifact] Build epoch 已过期或不可写')
    }
    if (build.buildNumber !== preliminaryBuild.buildNumber
      || build.briefHash !== preliminaryBuild.briefHash
      || build.planHash !== preliminaryBuild.planHash
      || build.planJson !== preliminaryBuild.planJson) {
      throw new SfProjectCopyError("/source_9419dcd109c0cc2ad5ca2fc4", '[product-production-artifact] Build/Plan 在验收期间发生变化')
    }
    if (producerProof) {
      await assertVerifiedProducerCandidateFreshV1({ build: build as ProductBuildRecordV1 & { id: number }, proof: producerProof })
    }
    if (avgMediaRawAdmission) {
      if (!producerProof || input.producerRunId == null) throw new SfProjectCopyError("/source_50efbcf2dc056a317d52c187", '[avg-media] 原图必须携带严格 producer 证明')
      const admission = { scope, build: build as ProductBuildRecordV1 & { id: number },
        task: producerProof.task, producerRunId: input.producerRunId, artifact: prepared }
      if (audioProcessingAdmission) await audioProcessingAdmission.assertAvgProcessedAudioProducerAdmissionV1(admission)
      else if (voiceAdmission) await voiceAdmission.assertAvgVoiceRawProducerAdmissionV3(admission)
      else await avgAdmission!.assertAvgMediaRawProducerAdmissionV2(admission)
    }
    if (planningAdmission) {
      if (!producerProof || input.producerRunId == null) throw new SfProjectCopyError("/source_4a7b79826f9b858421c8a999", '[avg-visual-plan] 原始方案必须携带严格 producer 证明')
      const admit=producerProof.task.kind.startsWith('avg-v5-')?planningAdmission.assertAvgVisualPlanningProducerAdmissionV5:planningAdmission.assertAvgVisualPlanningProducerAdmissionV4
      await admit({ scope, build: build as ProductBuildRecordV1 & { id: number },
        task: producerProof.task, producerRunId: input.producerRunId, artifact: prepared })
    }
    if (soundPlanningAdmission) {
      if (!producerProof || input.producerRunId == null) throw new SfProjectCopyError("/source_b51730ba77bf93f2dfcf01a5", '[avg-sound-plan] 声音方案必须携带严格producer证明')
      await soundPlanningAdmission.assertAvgSoundPlanningProducerAdmissionV1({ scope, build: build as ProductBuildRecordV1 & { id: number },
        task: producerProof.task, producerRunId: input.producerRunId, artifact: prepared })
    }
    if (prepared.blobObjectId != null) {
      const blob = await db.mediaBlobObjects.get(prepared.blobObjectId)
      if (!blob || !await assertRecordInScope(scope, 'mediaBlobObjects', blob, { owner: 'work' })
        || blob.storageState !== 'ready' || blob.contentHash !== prepared.contentHash
        || blob.byteSize !== prepared.byteSize || blob.mimeType !== prepared.mimeType) {
        throw new SfProjectCopyError("/source_7009b20477e2f988701ca5d0", '[product-production-artifact] 媒资对象与 Artifact 不一致')
      }
    }
    const rows = await db.productBuildArtifacts
      .where('[buildId+artifactKey+version]')
      .between(
        [build.id!, prepared.artifactKey, Dexie.minKey],
        [build.id!, prepared.artifactKey, Dexie.maxKey],
      )
      .toArray()
    const same = rows.find(row => row.artifactKey === prepared.artifactKey && row.contentHash === prepared.contentHash
      && row.status === 'accepted' && row.controlEpoch === input.controlEpoch)
    // Scheduler recovery re-verifies completed image tasks during the final
    // join. An integrating Build may only return its exact existing raw row.
    if (avgMediaRawAdmission && build.status === 'integrating' && !same) throw new SfProjectCopyError("/source_7de6f447d38aec1e8fe52a1d", '[avg-media] 已进入组装，不能新增原图')
    if (same) {
      if (same.requirementKey !== prepared.requirementKey
        || same.kind !== prepared.kind || same.mediaKind !== prepared.mediaKind
        || same.producerRunId !== (input.producerRunId ?? null)
        || same.producerReceiptHash !== (input.producerReceiptHash ?? null)
        || same.inputHash !== input.inputHash || same.payloadJson !== prepared.payloadJson
        || same.metadataJson !== prepared.metadataJson || same.qualityJson !== prepared.qualityJson
        || same.rightsJson !== prepared.rightsJson || same.blobObjectId !== prepared.blobObjectId
        || same.mimeType !== prepared.mimeType || same.byteSize !== prepared.byteSize
        || same.parentArtifactHash !== null || same.carriedFrom !== null) {
        throw new SfProjectCopyError("/source_43028a2f73002ae600813ccb", '[product-production-artifact] 幂等 Artifact 的治理字段发生冲突')
      }
      return same
    }
    await assertTextOpenWorldArtifactNewWorkInTransactionV1(build, '验收新制作工件')
    const priorAcceptedIds = rows
      .filter(row => row.artifactKey === prepared.artifactKey
        && (row.status === 'accepted' || row.status === 'carried-forward') && row.id != null)
      .map(row => row.id!)
    const version = Math.max(
      0,
      ...rows.filter(row => row.artifactKey === prepared.artifactKey).map(row => row.version),
    ) + 1
    const now = Date.now()
    const artifact = stampNewRecord(scope, 'productBuildArtifacts', {
      projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
      buildId: build.id!, artifactKey: prepared.artifactKey, requirementKey: prepared.requirementKey,
      version, kind: prepared.kind, mediaKind: prepared.mediaKind, status: 'accepted' as const,
      producerRunId: input.producerRunId ?? null, producerReceiptHash: input.producerReceiptHash ?? null,
      controlEpoch: input.controlEpoch, inputHash: input.inputHash, contentHash: prepared.contentHash,
      payloadJson: prepared.payloadJson, metadataJson: prepared.metadataJson,
      qualityJson: prepared.qualityJson, rightsJson: prepared.rightsJson,
      blobObjectId: prepared.blobObjectId, mimeType: prepared.mimeType, byteSize: prepared.byteSize,
      parentArtifactHash: null, carriedFrom: null, createdAt: now, updatedAt: now,
    } satisfies ProductBuildArtifactRecordV1, { owner: 'work' })
    const id = await db.productBuildArtifacts.add(artifact) as number
    if (priorAcceptedIds.length > 0) {
      await db.productBuildArtifacts.where('id').anyOf(priorAcceptedIds).modify({ status: 'invalid', updatedAt: now })
    }
    return { ...artifact, id }
  })
  if (producerProof) {
    producerProof.remainingArtifactKeys.delete(prepared.artifactKey)
    if (producerProof.remainingArtifactKeys.size === 0) producerProofCache.delete(producerProof.cacheKey)
  }
  return stored
}

function sourcePinPreparedMatchesStoredV1(
  row: ProductBuildArtifactRecordV1,
  prepared: PreparedArtifactAcceptanceV1,
  inputHash: string,
  controlEpoch: number,
  producerRunId: number | null,
  producerReceiptHash: string | null,
): boolean {
  return row.artifactKey === prepared.artifactKey
    && row.requirementKey === prepared.requirementKey
    && row.kind === prepared.kind && row.mediaKind === prepared.mediaKind
    && row.status === 'accepted' && row.producerRunId === producerRunId
    && row.producerReceiptHash === producerReceiptHash
    && row.controlEpoch === controlEpoch && row.inputHash === inputHash
    && row.contentHash === prepared.contentHash && row.payloadJson === prepared.payloadJson
    && row.metadataJson === prepared.metadataJson && row.qualityJson === prepared.qualityJson
    && row.rightsJson === prepared.rightsJson && row.blobObjectId === prepared.blobObjectId
    && row.mimeType === prepared.mimeType && row.byteSize === prepared.byteSize
    && row.parentArtifactHash == null && row.carriedFrom == null
}

/**
 * The sole direct P0 source persistence boundary. The complete author-bound
 * bundle is verified once, then every unit and the closure marker are written
 * in one transaction. Generic single-Artifact acceptance deliberately rejects
 * these kinds so a failure can never leave a newly-created partial SourcePin.
 */
export async function acceptTextOpenWorldSourcePinBundleArtifactsV1(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  bundle: TextOpenWorldSourcePinBundleV1
  producer?: {
    runId: number
    receiptHash: string
    inputHash: string
  }
}): Promise<{ pinArtifact: ProductBuildArtifactRecordV1; unitArtifacts: ProductBuildArtifactRecordV1[] }> {
  input = structuredClone(input)
  const scope = await resolveScope({ scope: input.scope })
  const sourcePin = await import('../open-world/source-pin')
  const bundle = await sourcePin.validateTextOpenWorldSourcePinBundleV1(input.bundle)
  const acceptanceInputs: ProductBuildArtifactAcceptanceInputV1[] =
    sourcePin.createTextOpenWorldSourcePinCandidateArtifactsV1(bundle).map(artifact => ({
      ...artifact,
      scope,
      buildId: input.buildId,
      controlEpoch: input.controlEpoch,
      inputHash: input.producer?.inputHash ?? bundle.pin.authorization.authorizationHash,
    }))
  const preparedRows: PreparedArtifactAcceptanceV1[] = []
  for (const acceptance of acceptanceInputs) {
    const prepared = await finalizePreparedContentHashV1(prepareArtifactAcceptanceV1(acceptance))
    await assertProductBuildArtifactContentHashV1(prepared)
    preparedRows.push(prepared)
  }
  const preliminaryBuild = await db.productBuilds.get(input.buildId)
  if (!preliminaryBuild || preliminaryBuild.id == null
    || !await assertRecordInScope(scope, 'productBuilds', preliminaryBuild, { owner: 'work' })
    || preliminaryBuild.controlEpoch !== input.controlEpoch
    || !['authorized', 'building'].includes(preliminaryBuild.status)) {
    throw new SfProjectCopyError("/source_0d21e4d0144ba229f890ed5e", '[product-production-artifact] SourcePin Build 不存在、过期或不可写')
  }
  if (input.producer && (!Number.isSafeInteger(input.producer.runId)
    || input.producer.runId < 1 || !isSha256Hash(input.producer.receiptHash)
    || !isSha256Hash(input.producer.inputHash))) {
    throw new SfProjectCopyError("/source_590cade7f10e0694ba664df9", '[product-production-artifact] SourcePin producer proof 输入无效')
  }
  const producerProof = input.producer
    ? await verifiedProducerCandidateV1({
        scope,
        build: preliminaryBuild as ProductBuildRecordV1 & { id: number },
        producerRunId: input.producer.runId,
        producerReceiptHash: input.producer.receiptHash,
        inputHash: input.producer.inputHash,
      })
    : null
  if (producerProof) {
    for (const prepared of preparedRows) {
      const expected = producerProof.artifacts.get(prepared.artifactKey)
      if (!expected || canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(prepared)) {
        producerProofCache.delete(producerProof.cacheKey)
        throw new SfProjectCopyError("/source_926f3287ff3a1ec4ae1ed252", '[product-production-artifact] SourcePin 整包与 producer checkpoint candidate 不一致')
      }
    }
  }
  const directProof = await assertDirectTextOpenWorldSourceArtifactV1({
    scope,
    build: preliminaryBuild as ProductBuildRecordV1 & { id: number },
    prepared: preparedRows[0],
    bundle,
    bundleAlreadyValidated: true,
  })
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productProductionCommands,
    db.productBuilds, db.productBuildArtifacts,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints,
  ), async () => {
    const build = await db.productBuilds.get(input.buildId)
    if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
      || build.controlEpoch !== input.controlEpoch
      || !['authorized', 'building'].includes(build.status)
      || build.buildNumber !== preliminaryBuild.buildNumber
      || build.briefRevision !== preliminaryBuild.briefRevision
      || build.briefHash !== preliminaryBuild.briefHash
      || build.planHash !== preliminaryBuild.planHash
      || build.planJson !== preliminaryBuild.planJson) {
      throw new SfProjectCopyError("/source_e115bd7e70149e7ec5640555", '[product-production-artifact] SourcePin Build/Plan 在整包验收期间变化')
    }
    if (producerProof) {
      const currentRootRunId = ledgerRootRunIdV1(build.budgetLedgerJson)
      const run = await db.agentRuns.get(producerProof.fingerprint.runId)
      const rootRun = await db.agentRuns.get(producerProof.rootFingerprint.runId)
      const checkpoint = await latestCheckpointForFingerprintV1(producerProof.fingerprint.runId)
      const producerEventStreamHash = await eventStreamHashV1(producerProof.fingerprint.runId)
      const rootEventStreamHash = await eventStreamHashV1(producerProof.rootFingerprint.runId)
      if (!run || run.id == null || !rootRun || rootRun.id == null || !checkpoint
        || currentRootRunId !== producerProof.rootFingerprint.runId
        || !sameBuildFingerprintV1(
          producerProof.buildFingerprint,
          await producerBuildFingerprintV1(build as ProductBuildRecordV1 & { id: number }),
        )
        || !sameProducerFingerprintV1(
          producerProof.fingerprint,
          await checkpointFingerprintV1({
            run: run as AgentRunRecord & { id: number }, checkpoint, eventStreamHash: producerEventStreamHash,
          }),
        )
        || !sameRootFingerprintV1(
          producerProof.rootFingerprint,
          await rootFingerprintV1({
            run: rootRun as AgentRunRecord & { id: number }, eventStreamHash: rootEventStreamHash,
          }),
        )) {
        producerProofCache.delete(producerProof.cacheKey)
        throw new SfProjectCopyError("/source_51540629bbf7b85372285894", '[product-production-artifact] SourcePin producer proof 在整包验收期间已变化')
      }
    }
    const [production, brief, commandRows, allRows] = await Promise.all([
      db.productProductions.get(build.productionId),
      db.productProductionBriefs.where('[productionId+revision]')
        .equals([build.productionId, build.briefRevision]).first(),
      db.productProductionCommands.where('[productionId+status]')
        .equals([build.productionId, 'succeeded'])
        .filter(row => row.type === 'authorize-text-open-world-creator-start').toArray(),
      db.productBuildArtifacts.where('buildId').equals(build.id!).toArray(),
    ])
    const activePinRows = allRows.filter(row => row.controlEpoch === build.controlEpoch
      && row.status === 'accepted' && row.kind === 'text-open-world.source-pin')
    const matchingStartCommands = commandRows.filter(command => {
      try {
        const result = JSON.parse(command.resultJson) as Record<string, unknown>
        return result.buildNumber === directProof.startCommandMatch.buildNumber
          && result.briefRevision === directProof.startCommandMatch.briefRevision
          && result.briefHash === directProof.startCommandMatch.briefHash
          && result.sourcePlanHash === directProof.startCommandMatch.sourcePlanHash
          && result.startHash === directProof.startCommandMatch.startHash
          && command.expectedStateRevision === directProof.startCommandMatch.expectedStateRevision
      } catch {
        return false
      }
    }).sort((left, right) => (left.id ?? 0) - (right.id ?? 0))
    const matchingStartCommandsInScope = await Promise.all(matchingStartCommands.map(row => (
      assertRecordInScope(scope, 'productProductionCommands', row, { owner: 'work' })
    )))
    if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })
      || production.productType !== 'text-open-world'
      || build.productionId !== directProof.productionId
      || production.productionKey !== directProof.productionKey
      || !brief || canonicalProductProductionJsonV2(brief) !== directProof.briefRowJson
      || matchingStartCommands.length !== 1
      || matchingStartCommandsInScope.some(inScope => !inScope)
      || canonicalProductProductionJsonV2(matchingStartCommands)
        !== directProof.matchingStartCommandsJson
      || canonicalProductProductionJsonV2(activePinRows) !== directProof.activePinRowsJson) {
      throw new SfProjectCopyError("/source_d5a700a8866a4da2e2c18b1e", '[product-production-artifact] SourcePin Production 在整包验收期间变化')
    }
    const activeSourceRows = allRows.filter(row => row.controlEpoch === build.controlEpoch
      && row.status === 'accepted'
      && ['text-open-world.source-pin', 'text-open-world.source-pin-unit'].includes(row.kind))
    if (activePinRows.length > 0) {
      const preparedByKey = new Map(preparedRows.map(row => [row.artifactKey, row]))
      if (activeSourceRows.length !== preparedRows.length
        || activeSourceRows.some(row => {
          const prepared = preparedByKey.get(row.artifactKey)
          return !prepared || !sourcePinPreparedMatchesStoredV1(
            row, prepared, input.producer?.inputHash ?? bundle.pin.authorization.authorizationHash,
            input.controlEpoch, input.producer?.runId ?? null, input.producer?.receiptHash ?? null,
          )
        })) {
        throw new SfProjectCopyError("/source_c51590bc39511dbc9ca53d1d", '[product-production-artifact] 已冻结 SourcePin 与重放整包不一致')
      }
      const pinArtifact = activeSourceRows.find(row => row.kind === 'text-open-world.source-pin')!
      return {
        pinArtifact,
        unitArtifacts: activeSourceRows.filter(row => row.kind === 'text-open-world.source-pin-unit')
          .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)),
      }
    }
    if (activeSourceRows.length > 0) {
      throw new SfProjectCopyError("/source_e18fd41336b94bc3fec02738", '[product-production-artifact] Build 存在无 closure marker 的历史半包 SourcePin')
    }
    assertTextOpenWorldProductionNewWorkV1(production, brief, '验收新来源工件')
    assertTextOpenWorldNewSourceV1(bundle.pin.sourceKind, '验收新来源工件')
    const now = Date.now()
    const inserted: ProductBuildArtifactRecordV1[] = []
    for (const prepared of preparedRows) {
      const priorRows = allRows.filter(row => row.artifactKey === prepared.artifactKey)
      const version = Math.max(0, ...priorRows.map(row => row.version)) + 1
      const artifact = stampNewRecord(scope, 'productBuildArtifacts', {
        projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
        buildId: build.id!, artifactKey: prepared.artifactKey,
        requirementKey: prepared.requirementKey, version, kind: prepared.kind,
        mediaKind: prepared.mediaKind, status: 'accepted' as const,
        producerRunId: input.producer?.runId ?? null,
        producerReceiptHash: input.producer?.receiptHash ?? null,
        controlEpoch: input.controlEpoch,
        inputHash: input.producer?.inputHash ?? bundle.pin.authorization.authorizationHash,
        contentHash: prepared.contentHash, payloadJson: prepared.payloadJson,
        metadataJson: prepared.metadataJson, qualityJson: prepared.qualityJson,
        rightsJson: prepared.rightsJson, blobObjectId: null, mimeType: null,
        byteSize: prepared.byteSize, parentArtifactHash: null, carriedFrom: null,
        createdAt: now, updatedAt: now,
      } satisfies ProductBuildArtifactRecordV1, { owner: 'work' })
      const id = await db.productBuildArtifacts.add(artifact) as number
      inserted.push({ ...artifact, id })
    }
    return {
      pinArtifact: inserted.find(row => row.kind === 'text-open-world.source-pin')!,
      unitArtifacts: inserted.filter(row => row.kind === 'text-open-world.source-pin-unit'),
    }
  })
  if (producerProof) {
    for (const prepared of preparedRows) producerProof.remainingArtifactKeys.delete(prepared.artifactKey)
    producerProofCache.delete(producerProof.cacheKey)
  }
  return stored
}

/** Read exact producer evidence before a downstream author decision. This does
 * not adopt anything, bypass author receipts or treat accepted status as proof.
 * Call again inside the decision's scoped transaction to fence a later write. */
export async function verifyAcceptedProductBuildArtifactV1(input: {
  scope: WorkspaceScope; buildId: number; artifactKey: string; version: number; contentHash: string
}): Promise<ProductBuildArtifactRecordV1> {
  const scope = await resolveScope({ scope: input.scope })
  stableKey(input.artifactKey, 'artifactKey')
  const build = await db.productBuilds.get(input.buildId)
  if (!build?.id || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) throw new SfProjectCopyError("/source_75fc84a025de26ac2b596731", '[product-production-artifact] 已采用输入 Build 跨 Work 或不存在')
  const rows = await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([build.id, input.artifactKey]).toArray()
  const matches = rows.filter(row => row.status === 'accepted' && row.controlEpoch === build.controlEpoch)
  const row = matches[0]
  if (matches.length !== 1 || !row?.id || !await assertRecordInScope(scope, 'productBuildArtifacts', row, { owner: 'work' })
    || row.version !== input.version || row.contentHash !== input.contentHash || row.producerRunId == null || row.producerReceiptHash == null
    || row.carriedFrom !== null || row.parentArtifactHash !== null) throw new SfProjectCopyError("/source_b26da68533697246bfc509d1", '[product-production-artifact] 输入不是准确的已采用 producer revision')
  const proof = await verifiedProducerCandidateV1({ scope, build: build as ProductBuildRecordV1 & { id: number },
    producerRunId: row.producerRunId, producerReceiptHash: row.producerReceiptHash, inputHash: row.inputHash, fresh: true })
  const ledger = terminalRawLedgerTaskV1(build.budgetLedgerJson, proof.task.taskKey)
  if (ledger.status !== 'settled' || ledger.runId !== row.producerRunId
    || ledger.candidateHash !== proof.candidateHash || ledger.terminalReceiptHash !== row.producerReceiptHash) {
    throw new SfProjectCopyError("/source_b567d7cfb0e4e65191d4486f", '[product-production-artifact] 输入 producer ledger 尚未准确结算')
  }
  const prepared = await preparedStoredArtifactV1(row)
  if (!samePreparedProducerArtifactV1({ expected: prepared, actual: proof.artifacts.get(row.artifactKey), importedScopeRebound: proof.importedScopeRebound })) {
    throw new SfProjectCopyError("/source_b65667571565d186980b9205", '[product-production-artifact] 已采用输入与真实 producer candidate 不一致')
  }
  await verifiedBlobProofsV1({ scope, artifacts: [row], label: new SfProjectCopyText('/source_ca18c55a7f6f654788cb3e6e', 'accepted input') })
  const currentBuild = await db.productBuilds.get(build.id), current = await db.productBuildArtifacts.get(row.id!)
  // Parallel siblings can settle their own entries without changing this
  // producer. Fence the complete input task settlement, not the unrelated
  // mutable aggregate. The original Build/epoch/Plan/root/Run fingerprint and
  // exact candidate/receipt/bytes remain mandatory below.
  if (!currentBuild?.id || !current || canonicalProductProductionJsonV2(current) !== canonicalProductProductionJsonV2(row)
    || canonicalProductProductionJsonV2(terminalRawLedgerTaskV1(currentBuild.budgetLedgerJson, proof.task.taskKey))
      !== canonicalProductProductionJsonV2(ledger)) throw new SfProjectCopyError("/source_78093056b98a6c3d7bdb1d1a", '[product-production-artifact] 已采用输入在读取期间已变化')
  await assertVerifiedProducerCandidateFreshV1({ build: currentBuild as ProductBuildRecordV1 & { id: number }, proof })
  return structuredClone(row)
}

/** Narrow AVG V2 read: verify a raw image retained by a stopped/failed Build. The
 * source Plan must still be the exact executed epoch. This read grants no
 * adoption, carry, retry or current-epoch authority; a child needs its own
 * explicit authorization and deterministic revalidation receipt. */
type AvgHistoricalMediaEvidenceInputV1 = {
  scope: WorkspaceScope; buildId: number; expectedBuildRevision: number
  expectedBriefHash: string; expectedPlanHash: string; sourceControlEpoch: number
  artifactKey: string; version: number; contentHash: string
}

/** Read-only V4 semantic history, including an imported completed prefix.
 * Kept separate from active producer admission: restoring a project cannot
 * grant author adoption, retry, carry or any new model/media dispatch. */
export async function verifyHistoricalAvgVisualPlanningArtifactV4(input: AvgHistoricalMediaEvidenceInputV1) {
  return (await readHistoricalAvgProducerEvidenceV1(input,'visual',4)).artifact
}

/** Explicit V5 history: same intrinsic Harness proof, original new Brief and
 * role/compiler identity. This grants no current author or dispatch authority. */
export async function verifyHistoricalAvgVisualPlanningArtifactV5(input: AvgHistoricalMediaEvidenceInputV1) {
  return (await readHistoricalAvgProducerEvidenceV1(input,'visual',5)).artifact
}

/** Intrinsic original-image evidence only. The AVG consumer must separately
 * prove its actual compiled definition, author choice and reference rights.
 * Reading a historical producer grants no current adoption, carry or retry. */
export async function verifyHistoricalAvgVisualImageProducerV4(input: AvgHistoricalMediaEvidenceInputV1) {
  const result=await readHistoricalAvgProducerEvidenceV1(input,'raw-image',4)
  const provenance={schema:'storyforge.avg.visual-image-producer-proof' as const,version:4 as const,
    ...result.producer,responseEvidenceHash:result.responseEvidenceHash!}
  return {artifact:result.artifact,provenance:{...provenance,proofHash:await hashProductProductionValueV2(provenance)}}
}

/** The portable version records the actual V5 origin. Raw/request2 semantics
 * still require the product's original compiled-definition and author proof. */
export async function verifyHistoricalAvgVisualImageProducerV5(input: AvgHistoricalMediaEvidenceInputV1) {
  const result=await readHistoricalAvgProducerEvidenceV1(input,'raw-image',5)
  const provenance={schema:'storyforge.avg.visual-image-producer-proof' as const,version:5 as const,
    ...result.producer,responseEvidenceHash:result.responseEvidenceHash!}
  return {artifact:result.artifact,provenance:{...provenance,proofHash:await hashProductProductionValueV2(provenance)}}
}

/** Intrinsic evidence of an actual zero-provider image revalidation producer.
 * Kept distinct from original HTTP evidence. Its AVG consumer must separately
 * prove the original image, compiled definition and current author decisions.
 * Legacy and V4 readers share the same checkpoint/ledger/Blob proof, never
 * current acceptance or permission to reopen an imported completed prefix. */
export async function verifyHistoricalAvgImageRevalidationProducerV1(input:AvgHistoricalMediaEvidenceInputV1){
  const result=await readHistoricalAvgProducerEvidenceV1(input,'image-revalidation')
  const provenance={schema:'storyforge.avg.image-revalidation-producer-proof' as const,version:1 as const,
    ...result.producer,noProviderRequest:true as const,
    revalidationEvidenceHash:await hashProductProductionValueV2(JSON.parse(result.artifact.qualityJson))}
  return {artifact:result.artifact,provenance:{...provenance,proofHash:await hashProductProductionValueV2(provenance)}}
}

/** Intrinsic bounded local processing evidence. The product must prove its
 * actual definition, raw producer, recipe and author decisions separately.
 * Legacy processed-image readers retain their complete original contract. */
export async function verifyHistoricalAvgImageProcessingProducerV1(input:AvgHistoricalMediaEvidenceInputV1){
  const result=await readHistoricalAvgProducerEvidenceV1(input,'image-processing')
  const provenance={schema:'storyforge.avg.image-processing-producer-proof' as const,version:1 as const,
    ...result.producer,noProviderRequest:true as const,
    processingEvidenceHash:await hashProductProductionValueV2(JSON.parse(result.artifact.qualityJson))}
  return {artifact:result.artifact,provenance:{...provenance,proofHash:await hashProductProductionValueV2(provenance)}}
}

/** Intrinsic exact local-audio proof, including an imported completed prefix.
 * This grants no current acceptance, author adoption or execution authority.
 * The product reader must prove original audio, recipe and physical samples. */
export async function verifyHistoricalAvgAudioProcessingProducerV1(input: AvgHistoricalMediaEvidenceInputV1) {
  const result = await readHistoricalAvgProducerEvidenceV1(input, 'audio-processing')
  const provenance = { schema: 'storyforge.avg.audio-processing-producer-proof' as const, version: 1 as const,
    ...result.producer, noProviderRequest: true as const,
    processingEvidenceHash: await hashProductProductionValueV2(JSON.parse(result.artifact.qualityJson)) }
  return { artifact: result.artifact, provenance: { ...provenance, proofHash: await hashProductProductionValueV2(provenance) } }
}

/** Frozen sound inputs only. Reuses intrinsic historical prefix, checkpoint,
 * ledger and Blob verification; it grants no current acceptance or adoption.
 * Product readers still prove the original HTTP/rights or local reuse chain. */
export async function verifyHistoricalAvgSoundArtifactV1(input: AvgHistoricalMediaEvidenceInputV1) {
  return (await readHistoricalAvgProducerEvidenceV1(input, 'sound')).artifact
}

async function readHistoricalAvgProducerEvidenceV1(input:AvgHistoricalMediaEvidenceInputV1,mode:'visual'|'raw-image'|'image-revalidation'|'image-processing'|'audio-processing'|'sound',visualVersion?:4|5) {
  const sound=mode==='sound',rawSound=sound&&input.artifactKey.startsWith('avg.sound.raw.'),soundProposal=sound&&input.artifactKey==='avg.proposal.sound-plan'
  const rawImage=mode!=='visual'&&!sound,revalidation=mode==='image-revalidation',audio=mode==='audio-processing',processing=mode==='image-processing'||audio
  const scope = await resolveScope({ scope: input.scope }), build = await db.productBuilds.get(input.buildId)
  if (!build?.id || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
    || build.stateRevision !== input.expectedBuildRevision || build.briefHash !== input.expectedBriefHash || build.planHash !== input.expectedPlanHash
    || !Number.isSafeInteger(input.sourceControlEpoch) || input.sourceControlEpoch < 0 || input.sourceControlEpoch > build.controlEpoch) throw new SfProjectCopyError("/source_df8cbae338b1f042af2edaad", '[avg-visual-plan] 历史方案 Build 不准确或跨 Work')
  const production = await db.productProductions.get(build.productionId)
  const briefRow = await db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!production || production.productType !== 'avg' || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })
    || !briefRow || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || !['authorized', 'superseded'].includes(briefRow.status) || briefRow.briefHash !== build.briefHash || briefRow.authorizedAt !== build.authorizedAt) throw new SfProjectCopyError("/source_fb65cc8f502a7b8d75ad51c1", '[avg-visual-plan] 历史方案没有准确授权 Brief')
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if(visualVersion!==undefined&&brief.avgVisualPlanning?.version!==visualVersion)throw new SfProjectCopyError("/source_b0f0ef93bbfc853a1a4ed45a", '[avg-visual-history] 历史 producer 必须保留准确原始视觉版本')
  const legacyLocal=(revalidation||processing)&&(brief.avgAssembly?.version===2||brief.avgAssembly?.version===3&&!!brief.avgAssembly.image)
  if ((sound ? !brief.avgSoundPlanning : audio ? !brief.avgAudioProcessing : !brief.avgVisualPlanning&&!legacyLocal) || await hashProductProductionValueV2(brief) !== build.briefHash
    || !(sound ? rawSound || input.artifactKey === 'avg.media.compiled-sound-requirements' || soundProposal && brief.avgSoundPlanning?.version === 1 : audio ? /^avg\.(voice|sound)\.processed\./.test(input.artifactKey) : rawImage?input.artifactKey.startsWith(processing?'avg.media.processed.':'avg.media.raw.'):
      input.artifactKey.startsWith('avg.proposal.') || input.artifactKey === 'avg.media.compiled-visual-requirements')) throw new SfProjectCopyError("/source_4b84b571e614096786097212", '[avg-visual-plan] 历史读取仅限准确 V4 直接 producer 工件')
  if (sound && (!['validating', 'preview-ready', 'release-ready', 'released'].includes(build.status)
    || !build.packageHash || !build.previewHash || !build.rootTerminalReceiptHash)) throw new SfProjectCopyError("/source_e23a20424adad7c58cb0e2ec", '[avg-sound-history] 只读声音证明须属于准确已封存预览')
  if(rawImage&&!['building','integrating','validating','preview-ready','release-ready','released','paused','cancelled','failed','recovery-required'].includes(build.status))throw new SfProjectCopyError("/source_4b0866306beb6db4994d7c45", '[avg-visual-image] 原图来源不属于已执行版本')
  const plan = parseProductProductionPlanV3(build.planJson, brief, build.briefHash)
  if (plan.controlEpoch !== input.sourceControlEpoch) throw new SfProjectCopyError("/source_5899764703d6fb6dd21be203", '[avg-visual-plan] 历史方案 epoch 不一致')
  const matches = await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([build.id, input.artifactKey])
    .filter(r => r.controlEpoch === input.sourceControlEpoch && r.version === input.version).toArray()
  const row = matches[0]
  if (matches.length !== 1 || !row?.id || !await assertRecordInScope(scope, 'productBuildArtifacts', row, { owner: 'work' })
    || row.status !== 'accepted' || row.contentHash !== input.contentHash || row.producerRunId == null || row.producerReceiptHash == null
    || (sound ? rawSound ? row.kind !== 'audio' || row.blobObjectId === null || !['audio/wav', 'audio/ogg'].includes(row.mimeType ?? '')
      || !['bgm', 'sfx', 'ambience'].includes(row.mediaKind ?? '') : row.kind !== (soundProposal ? 'narrative' : 'asset-manifest') || row.blobObjectId !== null || row.mediaKind !== null || row.mimeType !== null
      : audio ? row.blobObjectId==null||row.kind!=='audio'||row.mimeType!=='audio/wav'
      || !['voice','bgm','sfx','ambience'].includes(row.mediaKind??'') : rawImage?row.blobObjectId==null||!row.mediaKind||!row.mimeType?.startsWith('image/')||row.kind!=='image':
      row.blobObjectId !== null || row.mediaKind !== null || row.mimeType !== null
      || row.kind !== (input.artifactKey.startsWith('avg.proposal.') ? 'narrative' : 'asset-manifest'))
    || row.carriedFrom !== null || row.parentArtifactHash !== null) throw new SfProjectCopyError("/source_046f275794d65d31dae442e1", '[avg-visual-plan] 历史方案不是准确的直接 producer 工件')
  const sourceBuild = { ...build, id: build.id, controlEpoch: input.sourceControlEpoch }
  const proof = await createVerifiedProducerCandidateV1({ scope, build: sourceBuild, producerRunId: row.producerRunId,
    producerReceiptHash: row.producerReceiptHash, inputHash: row.inputHash, buildFingerprint: await producerBuildFingerprintV1(sourceBuild),
    cacheKey: `avg-visual-history:${build.id}:${row.id}`, retainedRoot: true })
  const ledger = terminalRawLedgerTaskV1(build.budgetLedgerJson, proof.task.taskKey)
  if (ledger.status !== 'settled' || ledger.runId !== row.producerRunId || ledger.attempt !== proof.attempt || ledger.errorCode !== null
    || canonicalProductProductionJsonV2(ledger.usage) !== canonicalProductProductionJsonV2(proof.usage)
    || ledger.candidateHash !== proof.candidateHash || ledger.terminalReceiptHash !== row.producerReceiptHash
    || !samePreparedProducerArtifactV1({ expected: await preparedStoredArtifactV1(row), actual: proof.artifacts.get(row.artifactKey), importedScopeRebound: proof.importedScopeRebound })) throw new SfProjectCopyError("/source_6294090ac8d4d2fadfda2aaf", '[avg-visual-plan] 历史方案 checkpoint/ledger 不闭合')
  const blobs=rawImage||rawSound?await verifiedBlobProofsV1({scope,artifacts:[row],label:sound?new SfProjectCopyText('/source_f9810f990c2e2799ffe8a50b', 'historical sound'):audio?new SfProjectCopyText('/source_bcd693fc723d80ccf14a9a87', 'historical local audio'):'historical V4 image'}):null
  let responseEvidenceHash:string|null=null
  if (sound) {
    const reuse = brief.avgSoundPlanning!.version === 2
    const kinds = soundProposal ? ['avg-sound-plan-propose'] : rawSound ? reuse ? ['avg-sound-raw-reuse'] : ['avg-sound-music-generate', 'avg-sound-library-import']
      : reuse ? ['avg-sound-requirements-reuse'] : ['avg-sound-requirements-compile']
    if (!kinds.includes(proof.task.kind) || proof.attempt !== 1 || proof.task.maxAttempts !== 1
      || proof.task.outputArtifactKeys.length !== 1 || proof.task.outputArtifactKeys[0] !== row.artifactKey) throw new SfProjectCopyError("/source_c7e6919a9ab3190b34df99c6", '[avg-sound-history] 声音历史必须保留准确原始或复验任务身份')
    if (soundProposal && (reuse || proof.task.executionMode !== 'model' || proof.task.skillId !== 'avg.sound-plan.v1'
      || proof.task.budgetReservation.modelCalls !== 1 || proof.task.budgetReservation.mediaCalls !== 0)) throw new SfProjectCopyError("/source_6ec91931aaa0f7fad4390fc0", '[avg-sound-history] 声音策划须保留原单次模型身份')
    if (reuse) {
      const usage = proof.usage as { modelCalls?: number; mediaCalls?: number; costUsd?: number | null }
      if (proof.task.executionMode !== 'deterministic' || proof.task.skillId !== null || proof.task.capabilityRequirementKeys.length
        || proof.task.budgetReservation.modelCalls !== 0 || proof.task.budgetReservation.mediaCalls !== 0 || proof.task.budgetReservation.maximumCostUsd !== 0
        || usage.modelCalls !== 0 || usage.mediaCalls !== 0 || usage.costUsd !== 0 || rawSound && row.mimeType !== 'audio/wav') {
        throw new SfProjectCopyError("/source_e2d7d6d88b17da390bb56fb0", '[avg-sound-history] 本地声音复验必须保留单次零供应商调用与实际零费用')
      }
      const run = await readAgentRunV1(scope, row.producerRunId)
      if (run.events.some(e => e.type === 'model.requested' || e.type === 'tool.called'
        || e.type === 'evidence.artifact.recorded' && e.payload.artifactKind === 'raw-response')) throw new SfProjectCopyError("/source_ce38c1a4db10cc1386b91aed", '[avg-sound-history] 本地复验不能冒充新的原始响应')
    }
  } else if(revalidation||processing){
    const usage=proof.usage as {modelCalls?:number;mediaCalls?:number;costUsd?:number|null}
    if(proof.task.kind!==(audio?'avg-audio-process':processing?'avg-media-image-process':'avg-media-image-reuse')||proof.task.executionMode!=='deterministic'||proof.task.skillId!==null
      ||proof.attempt!==1||proof.task.maxAttempts!==1||proof.task.outputArtifactKeys.length!==1||proof.task.outputArtifactKeys[0]!==row.artifactKey
      ||proof.task.budgetReservation.modelCalls!==0||proof.task.budgetReservation.mediaCalls!==0||proof.task.budgetReservation.maximumCostUsd!==0
      ||processing&&proof.task.capabilityRequirementKeys.length!==0
      ||usage.modelCalls!==0||usage.mediaCalls!==0||usage.costUsd!==0){
        throw processing
          ? new SfProjectCopyError('/source_b2821bd5dbd29740367f6bc1', '[avg-image-process] 需要实际单次零调用本地加工 producer，不能替代原始供应商证据')
          : new SfProjectCopyError('/source_e40962f7022d727b18ecbd26', '[avg-image-reuse] 需要实际单次零调用图片复验 producer，不能替代原始供应商证据')
      }
    const run=await readAgentRunV1(scope,row.producerRunId)
    if(run.events.some(event=>event.type==='model.requested'||event.type==='tool.called'
      ||event.type==='evidence.artifact.recorded'&&event.payload.artifactKind==='raw-response'))throw new SfProjectCopyError("/source_a85666bb879c4d4851ed60a9", '[avg-image-reuse] 本地复验 Run 不能保留供应商派发或新原始响应')
    if (audio) {
      const load = () => Promise.all([import('../avg/audio-production-topology'), import('../avg/audio-production-brief')])
      const [topology, declaration] = await (Dexie.currentTransaction ? Dexie.waitFor(Dexie.ignoreTransaction(load)) : load())
      declaration.assertAvgAudioProcessingBriefV1(brief)
      topology.assertAvgAudioProcessingTaskShapeV1(proof.task, plan.tasks, 'avg')
    }
  }else if(rawImage){
    if(proof.task.kind!=='avg-media-image-generate'||proof.task.executionMode!=='media-provider'
      ||proof.attempt!==1||proof.task.maxAttempts!==1||proof.task.outputArtifactKeys.length!==1||proof.task.outputArtifactKeys[0]!==row.artifactKey)throw new SfProjectCopyError("/source_6f273483547bf979f2377e5a", '[avg-visual-image] 需要原始单次图片 producer，不能把复用或作者工件改称原图')
    // Only module loading leaves the transaction. HTTP/Blob/producer reads
    // stay in the caller's original snapshot; no external write lease.
    const load=()=>import('../avg/media-response-proof')
    const {assertAvgOriginalImageResponseV1}=await(Dexie.currentTransaction?Dexie.waitFor(Dexie.ignoreTransaction(load)):load())
    const quality=JSON.parse(row.qualityJson) as Record<string,unknown>
    await assertAvgOriginalImageResponseV1(scope,row.producerRunId,proof.task.taskKey,quality)
    responseEvidenceHash=String(quality.responseEvidenceHash)
  }
  const same = (a: unknown, b: unknown) => canonicalProductProductionJsonV2(a) === canonicalProductProductionJsonV2(b)
  const current = await db.productBuilds.get(build.id)
  if (!current?.id || !same(current, build) || !same(await db.productBuildArtifacts.get(row.id), row)
    || !same(await db.productProductionBriefs.get(briefRow.id!), briefRow)
    || !same(await db.productProductions.get(production.id!), production)) throw new SfProjectCopyError("/source_9da3ffafeeca737c39205abe", '[avg-visual-plan] 历史方案在读取期间变化')
  if(blobs)for(const [id,prior] of blobs){
    const currentBlob=await db.mediaBlobObjects.get(id)
    if(!currentBlob?.id||!sameBlobProofMetadataV1(prior,currentBlob as MediaBlobObjectRecordV1&{id:number})
      ||prior.backend==='indexeddb'&&!sameArrayBufferV1(prior.data,currentBlob.data))throw new SfProjectCopyError("/source_447e14ae869fc26db1853c87", '[avg-visual-image] 历史原图字节证明在读取期间变化')
  }
  await assertVerifiedProducerCandidateFreshV1({ build: { ...current, id: current.id, controlEpoch: input.sourceControlEpoch }, proof })
  return {artifact:structuredClone(row),responseEvidenceHash,producer:{buildNumber:build.buildNumber,briefHash:build.briefHash,
    planHash:build.planHash,controlEpoch:input.sourceControlEpoch,taskKey:proof.task.taskKey,artifactKey:row.artifactKey,
    artifactVersion:row.version,contentHash:row.contentHash,inputHash:row.inputHash,producerReceiptHash:row.producerReceiptHash,candidateHash:proof.candidateHash}}
}

export function verifyRetainedAvgRawImageArtifactV1(input: AvgHistoricalMediaEvidenceInputV1) {
  return verifyAvgMediaEvidenceV1(input, false, 'raw-image')
}

/** Read-only producer proof for an explicitly adopted generated reference.
 * The AVG caller must separately verify the author choice and outbound rights.
 * This never grants active acceptance, carry or retry authority. */
export function verifyAvgReferenceRawImageArtifactV1(input: AvgHistoricalMediaEvidenceInputV1) {
  return verifyAvgMediaEvidenceV1(input, true, 'raw-image')
}

/** AVG-only read of a derived image, with the same historical producer/Blob
 * fences. The caller must additionally prove the exact raw input and author
 * selection; this grants no carry, retry or active writer authority. */
export function verifyAvgProcessedImageArtifactV1(input: AvgHistoricalMediaEvidenceInputV1) {
  return verifyAvgMediaEvidenceV1(input, true, 'processed-image')
}

/** Historical audition only. It verifies an exact original voice producer,
 * including an imported completed prefix, without granting author adoption,
 * active producer acceptance, reuse, retry or a new media request. */
export function verifyAvgHistoricalRawVoiceArtifactV1(input: AvgHistoricalMediaEvidenceInputV1) {
  return verifyAvgMediaEvidenceV1(input, true, 'raw-voice')
}

async function verifyAvgMediaEvidenceV1(input: AvgHistoricalMediaEvidenceInputV1, referenceSource: boolean,
  kind: 'raw-image' | 'processed-image' | 'raw-voice') {
  const processed = kind === 'processed-image', voice = kind === 'raw-voice'
  const scope = await resolveScope({ scope: input.scope })
  stableKey(input.artifactKey, 'artifactKey')
  const build = await db.productBuilds.get(input.buildId)
  if (!build?.id || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) throw new SfProjectCopyError("/source_ca7de96396bc78c5374c8691", '[product-production-artifact] 保留输入 Build 不存在或跨 Work')
  const readableStates = referenceSource
    ? ['authorized', 'building', 'integrating', 'validating', 'preview-ready', 'release-ready', 'released', 'cancelled', 'failed', 'recovery-required', 'paused']
    : ['cancelled', 'failed', 'recovery-required', 'paused']
  if (!readableStates.includes(build.status)
    || build.stateRevision !== input.expectedBuildRevision || build.briefHash !== input.expectedBriefHash
    || build.planHash !== input.expectedPlanHash || !Number.isSafeInteger(input.sourceControlEpoch)
    || input.sourceControlEpoch < 0 || input.sourceControlEpoch > build.controlEpoch) throw new SfProjectCopyError("/source_b26170587aeec65baeb1d3c0", '[product-production-artifact] 保留输入 Build 状态或冻结版本已变化')
  const production = await db.productProductions.get(build.productionId)
  if (!production || production.productType !== 'avg' || !input.artifactKey.startsWith(voice?'avg.voice.raw.':processed?'avg.media.processed.':'avg.media.raw.')
    || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
      throw voice
        ? new SfProjectCopyError('/source_de244b69379147aba26eab54', '[product-production-artifact] 历史配音核验仅用于 AVG 原始配音，不授予其他产品入口')
        : processed
          ? new SfProjectCopyError('/source_aed9b89f81eb3302bfaf9ce8', '[product-production-artifact] 加工图核验仅用于 AVG 加工图，不授予其他产品入口')
          : new SfProjectCopyError('/source_4cef1a4e77f7d278f3b375c3', '[product-production-artifact] 保留原图核验仅用于 AVG 原图，不授予其他产品入口')
    }
  const briefRow = await db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!briefRow?.id || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || !['authorized', 'superseded'].includes(briefRow.status) || briefRow.briefHash !== build.briefHash
    || briefRow.authorizedAt !== build.authorizedAt) throw new SfProjectCopyError("/source_c71e5d1e354bb9cb236187fe", '[product-production-artifact] 保留输入缺少准确授权 Brief')
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (!brief.avgAssembly || (voice ? brief.avgAssembly.version !== 3
    : brief.avgAssembly.version === 1 || brief.avgAssembly.version === 3 && !brief.avgAssembly.image)
    || await hashProductProductionValueV2(brief) !== build.briefHash) {
      throw voice
        ? new SfProjectCopyError('/source_e914ddea1c9bc2cf13f230c3', '[product-production-artifact] 历史配音缺少准确 AVG V3 Brief/hash')
        : new SfProjectCopyError('/source_3fe714d504f4018ab545c825', '[product-production-artifact] 保留原图缺少准确 AVG 图片 Brief/hash')
    }
  const plan = parseProductProductionPlanV3(build.planJson, brief, build.briefHash)
  if (plan.controlEpoch !== input.sourceControlEpoch) throw new SfProjectCopyError("/source_3095c61b64779fcbf06737a7", '[product-production-artifact] 保留输入不属于冻结 Plan epoch')
  const rows = await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([build.id, input.artifactKey]).toArray()
  const matches = rows.filter(row => row.version === input.version && row.controlEpoch === input.sourceControlEpoch)
  const row = matches[0]
  if (matches.length !== 1 || !row?.id || !await assertRecordInScope(scope, 'productBuildArtifacts', row, { owner: 'work' })
    || row.status !== 'accepted' || row.kind !== (voice?'audio':'image') || row.blobObjectId == null
    || (voice ? row.mediaKind !== 'voice' || row.mimeType !== 'audio/wav' : !row.mimeType?.startsWith('image/'))
    || row.contentHash !== input.contentHash || row.producerRunId == null || row.producerReceiptHash == null
    || row.carriedFrom !== null || row.parentArtifactHash !== null) throw new SfProjectCopyError("/source_291c89041779fe47774a81bc", '[product-production-artifact] 保留输入不是准确的直接 producer revision')
  // Stop/pause advances the control fence without rewriting the last Plan.
  // This local view verifies only that frozen Plan; the actual row is re-read
  // unchanged below, and never passed to a writer or the active-proof cache.
  const sourceBuild = { ...build, id: build.id, controlEpoch: input.sourceControlEpoch }
  const buildFingerprint = await producerBuildFingerprintV1(sourceBuild)
  const proof = await createVerifiedProducerCandidateV1({ scope, build: sourceBuild,
    producerRunId: row.producerRunId, producerReceiptHash: row.producerReceiptHash, inputHash: row.inputHash,
    buildFingerprint, cacheKey: `retained:${build.id}:${row.id}`, retainedRoot: true })
  const ledger = terminalRawLedgerTaskV1(build.budgetLedgerJson, proof.task.taskKey)
  if (ledger.status !== 'settled' || ledger.runId !== row.producerRunId
    || ledger.attempt !== proof.attempt || ledger.errorCode !== null || canonicalProductProductionJsonV2(ledger.usage) !== canonicalProductProductionJsonV2(proof.usage)
    || ledger.candidateHash !== proof.candidateHash || ledger.terminalReceiptHash !== row.producerReceiptHash) throw new SfProjectCopyError("/source_e51dd08631b361dca42a61ad", '[product-production-artifact] 保留输入 producer ledger 尚未准确结算')
  if (!samePreparedProducerArtifactV1({ expected: await preparedStoredArtifactV1(row), actual: proof.artifacts.get(row.artifactKey), importedScopeRebound: proof.importedScopeRebound })) throw new SfProjectCopyError("/source_e23c11da975fd1c7cf7ac11a", '[product-production-artifact] 保留输入与真实 producer candidate 不一致')
  // Reuse admission also calls this read inside its write transaction. Native
  // module loading can otherwise let IndexedDB commit before the next read.
  if (voice) {
    // Module loading and all hashes in this branch are DB-free. The producer,
    // ledger, current rows and physical Blob checks remain in the caller's
    // original transaction and are never moved behind an external lease.
    const validate = async () => {
      const [storage, rawContract, policy] = await Promise.all([
        import('../avg/voice-assembly-storage'), import('../avg/voice-raw-contract'), import('../avg/voice-production-policy'),
      ])
      const { assembly } = await storage.assertAvgStoredAssemblyBriefV3(brief.avgAssembly)
      policy.assertAvgVoiceProductionPolicyV3({ ...brief, avgAssembly: assembly })
      const capability = brief.capabilityRequirements.find(item => item.requirementKey === 'avg.media.voice')
      if (!capability) throw new SfProjectCopyError("/source_5c22934753f570f8fba3d761", '[product-production-artifact] 历史配音缺少准确能力')
      await rawContract.assertAvgRawVoiceArtifactV1({ assembly, capability, row })
    }
    if (Dexie.currentTransaction) await Dexie.waitFor(Dexie.ignoreTransaction(validate), 20_000)
    else await validate()
  } else if (processed) {
    const contract = import('../avg/image-processing-contract-v2')
    const { assertAvgProcessedImageArtifact } = Dexie.currentTransaction ? await Dexie.waitFor(contract) : await contract
    await assertAvgProcessedImageArtifact(brief, row)
  } else {
    const rawContract = import('../avg/media-raw-contract')
    const { assertAvgRawImageArtifactV1 } = Dexie.currentTransaction ? await Dexie.waitFor(rawContract) : await rawContract
    await assertAvgRawImageArtifactV1(brief, row)
  }
  const blobs = await verifiedBlobProofsV1({ scope, artifacts: [row], label: new SfProjectCopyText('/source_4ffb00b4c902b8503d4febd4', 'retained input') })
  const currentBuild = await db.productBuilds.get(build.id), current = await db.productBuildArtifacts.get(row.id), currentBrief = await db.productProductionBriefs.get(briefRow.id)
  const currentProduction = await db.productProductions.get(build.productionId)
  const same = (a: unknown, b: unknown) => canonicalProductProductionJsonV2(a) === canonicalProductProductionJsonV2(b)
  if (!currentBuild?.id || !current || !currentBrief || !currentProduction || !same(currentProduction, production)
    || !same(currentBuild, build) || !same(current, row) || !same(currentBrief, briefRow)) throw new SfProjectCopyError("/source_9732e87479904f1c0438d067", '[product-production-artifact] 保留输入在读取期间已变化')
  for (const [id, prior] of blobs) {
    const currentBlob = await db.mediaBlobObjects.get(id)
    if (!currentBlob?.id || !sameBlobProofMetadataV1(prior, currentBlob as MediaBlobObjectRecordV1 & { id: number })
      || prior.backend === 'indexeddb' && !sameArrayBufferV1(prior.data, currentBlob.data)) throw new SfProjectCopyError("/source_657ebee457495f7b5bfcce47", '[product-production-artifact] 保留输入字节证明在读取期间已变化')
  }
  await assertVerifiedProducerCandidateFreshV1({ build: { ...currentBuild, id: currentBuild.id, controlEpoch: input.sourceControlEpoch }, proof })
  const provenance = { schema: voice?'storyforge.avg.historical-raw-voice-proof':processed?'storyforge.avg.processed-image-proof':'storyforge.avg.retained-raw-image-proof', version: 1, buildNumber: build.buildNumber,
    briefHash: build.briefHash, planHash: build.planHash, controlEpoch: input.sourceControlEpoch, taskKey: proof.task.taskKey,
    artifactKey: row.artifactKey, artifactVersion: row.version, contentHash: row.contentHash, inputHash: row.inputHash,
    producerReceiptHash: row.producerReceiptHash, candidateHash: proof.candidateHash }
  return { artifact: structuredClone(row), provenance: { ...provenance, proofHash: await hashProductProductionValueV2(provenance) } }
}

export async function readAcceptedBuildArtifacts(input: {
  scope: WorkspaceScope
  buildId: number
}): Promise<ProductBuildArtifactRecordV1[]> {
  const scope = await resolveScope({ scope: input.scope })
  const build = await db.productBuilds.get(input.buildId)
  if (!build || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_b4e51fef6afd502633e7b488", '[product-production-artifact] Build 不存在或跨 Work')
  }
  const rows = await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray()
  return rows.filter(row => row.status === 'accepted' || row.status === 'carried-forward')
    .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey) || left.version - right.version)
}

/**
 * Rebinds already accepted, immutable outputs to a new control epoch after an
 * author pause/resume. Binary objects and payload bytes are reused; a new
 * carried-forward Artifact version preserves the old provenance until the new
 * scheduler root signs a current-epoch reuse receipt.
 */
export async function prepareTextOpenWorldProductBuildEpochCarryV1(input: {
  scope: WorkspaceScope
  buildId: number
  fromControlEpoch: number
  toControlEpoch: number
  artifactKeys: string[]
  allowInvalidSourceAtFromEpoch?: boolean
  allowHistoricalInvalidSourceBeforeEpoch?: boolean
  pendingPlan?: { plan: ProductProductionPlanV3; planHash: string }
  /** Only an exact epoch rebind of the persisted Plan is allowed. */
  targetPlan?: ProductProductionPlanV3
}): Promise<(commitPlan?: () => Promise<void>) => Promise<ProductBuildArtifactRecordV1[]>> {
  const scope = await resolveScope({ scope: input.scope })
  if (!Number.isInteger(input.fromControlEpoch) || !Number.isInteger(input.toControlEpoch)
    || input.fromControlEpoch < 0 || input.toControlEpoch <= input.fromControlEpoch) {
    throw new SfProjectCopyError("/source_7bbb842ff88fd0a202a5ff1a", '[product-production-artifact] carry-forward epoch 无效')
  }
  const keys = [...new Set(input.artifactKeys.map(value => stableKey(value, 'artifactKey')))]
  if (keys.length !== input.artifactKeys.length) throw new SfProjectCopyError("/source_b93237c88e1c92e0fca63cae", '[product-production-artifact] carry-forward keys 重复')
  if (keys.length === 0) throw new SfProjectCopyError("/source_e39bfc643fdae0f860701e5b", '[product-production-artifact] prepared epoch carry keys 为空')
  const buildRow = await db.productBuilds.get(input.buildId)
  const pendingAuthorRecovery = input.pendingPlan && await productTypeForBuildV1(input.buildId) === 'ttrpg'
    && buildRow && ['preview-ready','release-ready'].includes(buildRow.status)
  if (!buildRow || buildRow.id == null
    || !await assertRecordInScope(scope, 'productBuilds', buildRow, { owner: 'work' })
    || buildRow.controlEpoch !== input.toControlEpoch
    || !['authorized', 'building'].includes(buildRow.status) && !pendingAuthorRecovery) {
    throw new SfProjectCopyError("/source_551a6804a42fda163e10a451", '[product-production-artifact] carry-forward Build/epoch 不可写')
  }
  const build = buildRow as ProductBuildRecordV1 & { id: number }
  const preserveOrigin = await productTypeForBuildV1(build.id) === 'ttrpg'
  if (input.pendingPlan && input.targetPlan || preserveOrigin && input.targetPlan) {
    throw new SfProjectCopyError("/source_777225f947bb8ef80a18187d", '[product-production-artifact] 产品 Plan 修订模式不能混用')
  }
  const pendingBrief = input.pendingPlan ? await db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId,build.briefRevision]).first() : null
  if (input.pendingPlan && (!preserveOrigin || !pendingBrief || pendingBrief.status !== 'authorized' || pendingBrief.briefHash !== build.briefHash
    || !await assertRecordInScope(scope,'productProductionBriefs',pendingBrief,{ owner: 'work' }))) throw new SfProjectCopyError("/source_95a5276c1466e0efaabf814c", '[product-production-artifact] pending Plan 没有真实授权 Brief')
  const storedPlan = parseProductProductionPlanV3(build.planJson, undefined, build.briefHash)
  if (canonicalProductProductionJsonV2(storedPlan) !== build.planJson
    || await hashProductProductionValueV2(storedPlan) !== build.planHash
    || storedPlan.buildNumber !== build.buildNumber) {
    throw new SfProjectCopyError("/source_6f1da69921bac7767b2347a5", '[product-production-artifact] carry-forward 目标 Plan 未持久化或损坏')
  }
  const plan = input.pendingPlan ? parseProductProductionPlanV3(input.pendingPlan.plan,
    pendingBrief ? parseProductProductionBriefV3(pendingBrief.briefJson) : undefined, build.briefHash) : input.targetPlan ?? storedPlan
  let expectedReboundPlan = { ...storedPlan, controlEpoch: build.controlEpoch }
  let derivedCommands: Array<{ id: number; rowJson: string }> = []
  if (input.targetPlan) {
    const authority = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope, buildId: build.id })
    if (authority.origin !== 'creator-start-v1') {
      expectedReboundPlan = { ...expectedReboundPlan, tasks: storedPlan.tasks.map(task => ({ ...task, reuse: null })) }
      derivedCommands = authority.commandChain.map(row => ({ id: row.id, rowJson: canonicalProductProductionJsonV2(row) }))
    }
  }
  if (plan.controlEpoch !== build.controlEpoch || plan.buildNumber !== build.buildNumber
    || input.pendingPlan && await hashProductProductionValueV2(plan) !== input.pendingPlan.planHash
    || input.targetPlan && (storedPlan.controlEpoch !== input.fromControlEpoch
      || canonicalProductProductionJsonV2(plan) !== canonicalProductProductionJsonV2(expectedReboundPlan))) {
    throw new SfProjectCopyError("/source_f9f26032a228f0fa3cafb16f", '[product-production-artifact] carry-forward 目标 Plan 不是冻结 Plan 的精确 epoch 重绑')
  }
  const targetPlanJson = canonicalProductProductionJsonV2(plan)
  const targetPlanHash = await hashProductProductionValueV2(plan)
  const requested = new Set(keys)
  const ownerTasks = new Map<string, ProductProductionPlanTaskV3>()
  for (const key of keys) {
    const owners = plan.tasks.filter(task => task.outputArtifactKeys.includes(key))
    if (owners.length !== 1) throw ((sfErrorP06) => new SfProjectCopyError("/source_38b21f589e001d08fe518ea2", `[product-production-artifact] carry-forward owner 不唯一:${sfErrorP06}`, {p0: sfErrorP06}))(`${(key)}`)
    ownerTasks.set(owners[0].taskKey, owners[0])
  }
  for (const task of ownerTasks.values()) {
    const carriesAuthorDecision = task.taskKey === 'source.author-gate' || task.taskKey === 'media.anchor-author-gate'
    if (task.executionMode === 'deterministic' && !carriesAuthorDecision && !isTextOpenWorldEpochReusableDeterministicTaskV1(task) || task.reuse !== null
      || task.outputArtifactKeys.some(key => !requested.has(key))) {
      throw ((sfErrorP05) => new SfProjectCopyError("/source_1675e4fce0e586be1e90066c", `[product-production-artifact] carry-forward task 未授权完整 epoch reuse:${sfErrorP05}`, {p0: sfErrorP05}))(`${(task.taskKey)}`)
    }
  }
  const allRows = await db.productBuildArtifacts.where('buildId').equals(build.id).toArray()
  const sourceRows = keys.flatMap(artifactKey => {
    const exact = allRows.filter(row => {
      const alreadyCarried = allRows.some(c => c.controlEpoch === input.toControlEpoch && c.status === 'carried-forward'
        && c.carriedFrom?.buildNumber === build.buildNumber && c.carriedFrom.artifactKey === row.artifactKey
        && c.carriedFrom.version === row.version && c.carriedFrom.contentHash === row.contentHash)
      return row.artifactKey === artifactKey && row.controlEpoch === input.fromControlEpoch
        && (row.status === 'accepted' || row.status === 'carried-forward'
          || row.status === 'invalid' && (input.allowInvalidSourceAtFromEpoch === true || alreadyCarried))
    })
    if (exact.length > 1) {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_36697c4fc34460a4fc5a0e90", `[product-production-artifact] carry-forward 当前来源 key 不唯一:${sfErrorP04}`, {p0: sfErrorP04}))(`${(artifactKey)}`)
    }
    if (exact[0]) return exact
    if (input.allowHistoricalInvalidSourceBeforeEpoch !== true) return []
    const historical = allRows.filter(row => row.artifactKey === artifactKey
      && row.controlEpoch <= input.fromControlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward' || row.status === 'invalid'))
      .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
    const latestEpoch = historical[0]?.controlEpoch
    const latest = latestEpoch == null ? [] : historical.filter(row => row.controlEpoch === latestEpoch)
    if (latest.length > 1) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_b48120b901d2129799cd73f3", `[product-production-artifact] carry-forward 历史来源 key 不唯一:${sfErrorP03}`, {p0: sfErrorP03}))(`${(artifactKey)}`)
    }
    return latest
  })
  if (sourceRows.length !== keys.length || sourceRows.some(row => row.id == null || row.buildId !== build.id
    || row.projectId !== scope.projectId || row.worldId !== scope.worldId || row.workId !== scope.workId)
    || new Set(sourceRows.map(row => row.artifactKey)).size !== sourceRows.length) {
    throw new SfProjectCopyError("/source_d7cdc5fc81397a42dead8dd8", '[product-production-artifact] carry-forward 来源 key 不完整或不唯一')
  }
  const initialParentReadSet = await collectSameBuildCarryParentReadSetV1(sourceRows)
  if (preserveOrigin) for (const source of sourceRows) if (source.carriedFrom) {
    await verifySameBuildCarriedLineageV1({ scope,build,plan,target: source,allBuildRows: allRows })
  }
  const blobProofs = await verifiedBlobProofsV1({ scope, artifacts: sourceRows, label: 'carry-forward' })
  const proofHashes = new Map<string, string>()
  for (const source of sourceRows) proofHashes.set(source.artifactKey, await frozenParentProofHash({
    source,
    expectedBuildId: build.id,
    scope,
  }))
  for (const source of sourceRows) {
    if (proofHashes.get(source.artifactKey) !== await frozenParentProofHash({
      source,
      expectedBuildId: build.id,
      scope,
    })) throw new SfProjectCopyError("/source_44450d4deb1164cdefa7acb1", '[product-production-artifact] carry-forward producer proof 在提交前已变化')
  }
  const commitParentReadSet = await collectSameBuildCarryParentReadSetV1(sourceRows)
  if (sameBuildCarryParentReadSetJsonV1(initialParentReadSet)
    !== sameBuildCarryParentReadSetJsonV1(commitParentReadSet)) {
    throw new SfProjectCopyError("/source_eea3efa3ac9bfdc19e375c08", '[product-production-artifact] carry-forward 父证明读取期间已变化')
  }
  const commitBlobProofs = await refreshVerifiedBlobProofsV1({
    scope,
    expected: blobProofs,
    label: 'carry-forward',
  })
  const frozenBuildJson = canonicalProductProductionJsonV2(build)
  return async commitPlan => {
    if (input.targetPlan && !commitPlan) {
      throw new SfProjectCopyError("/source_013daf584e11ba0f5eaa2408", '[product-production-artifact] epoch carry 必须与 Plan 转换原子提交')
    }
    return db.transaction('rw', scopeTransactionTables(
      db.productProductions, db.productBuilds, db.productProductionBriefs, db.productBuildArtifacts, db.mediaBlobObjects,
      db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.productProductionCommands,
    ), async () => {
      for (const command of derivedCommands) {
        if (canonicalProductProductionJsonV2(await db.productProductionCommands.get(command.id)) !== command.rowJson) {
          throw new SfProjectCopyError("/source_2a7a5edb4f8ab88eed894e97", '[product-production-artifact] epoch carry 续建授权已变化')
        }
      }
      const [currentBuild, currentRows] = await Promise.all([
        db.productBuilds.get(build.id),
        db.productBuildArtifacts.where('buildId').equals(build.id).toArray(),
      ])
      if (!currentBuild || canonicalProductProductionJsonV2(currentBuild) !== frozenBuildJson
        || !sameStoredArtifactRowsV1(allRows, currentRows)) {
        throw new SfProjectCopyError("/source_2fb847248f6569470bbd535e", '[product-production-artifact] carry-forward 证明读取后 Build 或 Artifact 已变化')
      }
      if (pendingBrief && canonicalProductProductionJsonV2(await db.productProductionBriefs.get(pendingBrief.id!)) !== canonicalProductProductionJsonV2(pendingBrief)) throw new SfProjectCopyError("/source_13094e53ed682793a03eaa47", '[product-production-artifact] pending Plan 的 Brief 已变化')
      await assertSameBuildCarryParentReadSetUnchangedV1(commitParentReadSet)
      for (const [blobId, expectedBlob] of commitBlobProofs) {
        const currentBlob = await db.mediaBlobObjects.get(blobId)
        if (!currentBlob || currentBlob.id == null
          || !sameBlobProofMetadataV1(expectedBlob, currentBlob as MediaBlobObjectRecordV1 & { id: number })
          || expectedBlob.backend === 'indexeddb' && !sameArrayBufferV1(expectedBlob.data, currentBlob.data)) {
          throw new SfProjectCopyError("/source_55d18a2f48fbf1ae694e8b5d", '[product-production-artifact] carry-forward 媒资证明读取后已变化')
        }
      }
      const carried: ProductBuildArtifactRecordV1[] = []
      let newSourceAdmitted = false
      const now = Date.now()
      for (const source of sourceRows) {
        const current = currentRows.find(row => row.artifactKey === source.artifactKey
          && row.controlEpoch === input.toControlEpoch
          && (row.status === 'accepted' || row.status === 'carried-forward'))
        const version = Math.max(0, ...currentRows.filter(row => row.artifactKey === source.artifactKey)
          .map(row => row.version)) + 1
        const proofHash = proofHashes.get(source.artifactKey)!
        if (current) {
          const ref = current.carriedFrom
          const identityClosed = current.producerRunId == null
            ? current.producerReceiptHash === source.producerReceiptHash && current.inputHash === source.inputHash
            : isSha256Hash(current.producerReceiptHash) && isSha256Hash(current.inputHash)
          if (current.status !== 'carried-forward'
            || current.requirementKey !== source.requirementKey
            || current.kind !== source.kind || current.mediaKind !== source.mediaKind
            || !identityClosed || current.contentHash !== source.contentHash
            || current.payloadJson !== source.payloadJson || current.metadataJson !== source.metadataJson
            || current.qualityJson !== source.qualityJson || current.rightsJson !== source.rightsJson
            || current.blobObjectId !== source.blobObjectId || current.mimeType !== source.mimeType
            || current.byteSize !== source.byteSize || current.parentArtifactHash !== source.contentHash
            || ref?.buildNumber !== build.buildNumber || ref.artifactKey !== source.artifactKey
            || ref.version !== source.version || ref.contentHash !== source.contentHash
            || ref.proofHash !== proofHash) {
            throw ((sfErrorP02) => new SfProjectCopyError("/source_32a56810c1c504b036879fd0", `[product-production-artifact] carry-forward 当前 epoch 内容冲突:${sfErrorP02}`, {p0: sfErrorP02}))(`${(source.artifactKey)}`)
          }
          carried.push(current)
          continue
        }
        const next = stampNewRecord(scope, 'productBuildArtifacts', {
          projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
          buildId: build.id!, artifactKey: source.artifactKey, requirementKey: source.requirementKey,
          version, kind: source.kind, mediaKind: source.mediaKind, status: 'carried-forward' as const,
          producerRunId: preserveOrigin ? source.producerRunId : null, producerReceiptHash: source.producerReceiptHash,
          controlEpoch: input.toControlEpoch, inputHash: source.inputHash, contentHash: source.contentHash,
          payloadJson: source.payloadJson, metadataJson: source.metadataJson,
          qualityJson: source.qualityJson, rightsJson: source.rightsJson,
          blobObjectId: source.blobObjectId, mimeType: source.mimeType, byteSize: source.byteSize,
          parentArtifactHash: source.contentHash,
          carriedFrom: {
            buildNumber: build.buildNumber, artifactKey: source.artifactKey,
            version: source.version, contentHash: source.contentHash, proofHash,
          },
          createdAt: now, updatedAt: now,
        } satisfies ProductBuildArtifactRecordV1, { owner: 'work' })
        if (!newSourceAdmitted) {
          await assertTextOpenWorldArtifactNewWorkInTransactionV1(currentBuild, '续建工件到新执行轮次')
          newSourceAdmitted = true
        }
        const id = await db.productBuildArtifacts.add(next) as number
        await db.productBuildArtifacts.update(source.id!, { status: 'invalid', updatedAt: now })
        const stored = { ...next, id }
        currentRows.push(stored)
        carried.push(stored)
      }
      if (commitPlan) {
        if (!newSourceAdmitted) await assertTextOpenWorldArtifactNewWorkInTransactionV1(currentBuild, '更新制作执行计划')
        await commitPlan()
      }
      const committedBuild = await db.productBuilds.get(build.id)
      if ((commitPlan || !input.pendingPlan) && (!committedBuild || committedBuild.planJson !== targetPlanJson
        || committedBuild.planHash !== targetPlanHash || committedBuild.controlEpoch !== input.toControlEpoch)) {
        throw new SfProjectCopyError("/source_4267e4873cdd77554013d6d9", '[product-production-artifact] epoch carry 提交时目标 Plan 身份不闭合')
      }
      return carried.sort((left, right) => left.artifactKey.localeCompare(right.artifactKey))
    })
  }
}

async function carryForwardTextOpenWorldProductBuildArtifactsToEpochV1(input: {
  scope: WorkspaceScope
  buildId: number
  fromControlEpoch: number
  toControlEpoch: number
  artifactKeys: string[]
  allowInvalidSourceAtFromEpoch?: boolean
  allowHistoricalInvalidSourceBeforeEpoch?: boolean
  pendingPlan?: { plan: ProductProductionPlanV3; planHash: string }
}): Promise<ProductBuildArtifactRecordV1[]> {
  if (input.artifactKeys.length === 0) return []
  const commit = await prepareTextOpenWorldProductBuildEpochCarryV1(input)
  return commit()
}

/**
 * Copies proven-unaffected immutable outputs from the immediately preceding
 * Build into a newly authorized evolution Build. The source Build is never
 * mutated; deterministic integration and QA always run again in the target.
 */
function sameStoredArtifactRowV1(
  left: ProductBuildArtifactRecordV1,
  right: ProductBuildArtifactRecordV1,
): boolean {
  return left.id === right.id
    && left.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
    && left.buildId === right.buildId && left.artifactKey === right.artifactKey
    && left.requirementKey === right.requirementKey && left.version === right.version
    && left.kind === right.kind && left.mediaKind === right.mediaKind && left.status === right.status
    && left.producerRunId === right.producerRunId && left.producerReceiptHash === right.producerReceiptHash
    && left.controlEpoch === right.controlEpoch && left.inputHash === right.inputHash
    && left.contentHash === right.contentHash && left.payloadJson === right.payloadJson
    && left.metadataJson === right.metadataJson && left.qualityJson === right.qualityJson
    && left.rightsJson === right.rightsJson && left.blobObjectId === right.blobObjectId
    && left.mimeType === right.mimeType && left.byteSize === right.byteSize
    && left.parentArtifactHash === right.parentArtifactHash
    && canonicalProductProductionJsonV2(left.carriedFrom) === canonicalProductProductionJsonV2(right.carriedFrom)
    && left.createdAt === right.createdAt && left.updatedAt === right.updatedAt
}

function sameStoredArtifactRowsV1(
  expected: ProductBuildArtifactRecordV1[],
  actual: ProductBuildArtifactRecordV1[],
): boolean {
  if (expected.length !== actual.length) return false
  const actualById = new Map(actual.map(row => [row.id, row]))
  return expected.every(row => row.id != null
    && actualById.has(row.id)
    && sameStoredArtifactRowV1(row, actualById.get(row.id)!))
}

function sameBlobProofMetadataV1(
  left: MediaBlobObjectRecordV1 & { id: number },
  right: MediaBlobObjectRecordV1 & { id: number },
): boolean {
  return left.id === right.id
    && left.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
    && left.contentHash === right.contentHash && left.mimeType === right.mimeType
    && left.byteSize === right.byteSize && left.backend === right.backend
    && left.storageState === right.storageState && left.opfsPath === right.opfsPath
    && left.leaseOwner === right.leaseOwner && left.leaseExpiresAt === right.leaseExpiresAt
    && left.lastVerifiedAt === right.lastVerifiedAt && left.createdAt === right.createdAt
    && left.updatedAt === right.updatedAt
}

async function carryForwardTextOpenWorldProductBuildArtifactsAcrossBuildsV1(input: {
  scope: WorkspaceScope
  sourceBuildId: number
  targetBuildId: number
  targetControlEpoch: number
  artifactKeys: string[]
  pendingPlan?: { plan: ProductProductionPlanV3; planHash: string }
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
  const [sourceBuildRow, targetBuildRow] = await Promise.all([
    db.productBuilds.get(input.sourceBuildId), db.productBuilds.get(input.targetBuildId),
  ])
  if (!sourceBuildRow || sourceBuildRow.id == null || !targetBuildRow || targetBuildRow.id == null
    || !await assertRecordInScope(scope, 'productBuilds', sourceBuildRow, { owner: 'work' })
    || !await assertRecordInScope(scope, 'productBuilds', targetBuildRow, { owner: 'work' })
    || sourceBuildRow.productionId !== targetBuildRow.productionId
    || targetBuildRow.parentBuildNumber !== sourceBuildRow.buildNumber
    || targetBuildRow.controlEpoch !== input.targetControlEpoch
    || !['preview-ready', 'release-ready', 'released', 'recovery-required'].includes(sourceBuildRow.status)
    || !['authorized', 'building'].includes(targetBuildRow.status)) {
    throw new SfProjectCopyError("/source_a975fcc18d0eabe1d33f30a3", '[product-production-artifact] cross-build 来源/目标关系不可复用')
  }
  const sourceBuild = sourceBuildRow as ProductBuildRecordV1 & { id: number }
  const targetBuild = targetBuildRow as ProductBuildRecordV1 & { id: number }
  const [sourceRows, targetRows, productionRow] = await Promise.all([
    db.productBuildArtifacts.where('buildId').equals(sourceBuild.id).toArray(),
    db.productBuildArtifacts.where('buildId').equals(targetBuild.id).toArray(),
    db.productProductions.get(sourceBuild.productionId),
  ])
  if (!productionRow || productionRow.id == null
    || !await assertRecordInScope(scope, 'productProductions', productionRow, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_602db29599421cd786944414", '[product-production-artifact] cross-build Production 不存在或跨 Work')
  }
  const production = productionRow as ProductProductionRecordV1 & { id: number }
  const sources = sourceRows.filter(row => keys.includes(row.artifactKey)
    && row.controlEpoch === sourceBuild.controlEpoch
    && (row.status === 'accepted' || row.status === 'carried-forward'))
  if (sources.length !== keys.length || sources.some(row => row.id == null || row.buildId !== sourceBuild.id
    || row.projectId !== scope.projectId || row.worldId !== scope.worldId || row.workId !== scope.workId)
    || new Set(sources.map(row => row.artifactKey)).size !== keys.length) {
    throw new SfProjectCopyError("/source_ba29b67654422e4b3f7e87f9", '[product-production-artifact] cross-build 来源 Artifact 不完整或不唯一')
  }
  const authorization = await crossBuildCarryAuthorizationV1({
    scope,
    production,
    sourceBuild,
    targetBuild,
    sources,
    artifactKeys: keys,
    pendingPlan: input.pendingPlan,
  })
  // An incomplete parent requires the distinct author-authorized budget prefix
  // proof. Ordinary repair/media carry still requires the original full seal.
  const sealedContext = await crossBuildSourceProofContextV1({
    scope, production, build: sourceBuild, activeRows: sourceRows,
    budgetPrefixHash: authorization.budgetPrefixHash,
  })
  const blobProofs = sealedContext.blobProofs
  const proofHashes = new Map<string, string>()
  for (const source of sources) {
    proofHashes.set(source.artifactKey, await sealedParentProofHashV1({
      context: sealedContext,
      source,
      blobContentHash: source.blobObjectId == null
        ? null : blobProofs.get(source.blobObjectId)?.contentHash ?? null,
    }))
  }
  // Re-read and physically verify each object immediately before opening the
  // write transaction. OPFS I/O is deliberately kept outside IndexedDB; the
  // transaction below then CASes metadata and IndexedDB bytes synchronously.
  const commitBlobProofs = await refreshVerifiedBlobProofsV1({
    scope,
    expected: blobProofs,
    label: 'cross-build',
  })
  const frozenSourceBuildJson = canonicalProductProductionJsonV2(sourceBuild)
  const frozenTargetBuildJson = canonicalProductProductionJsonV2(targetBuild)
  const frozenProductionJson = canonicalProductProductionJsonV2(production)
  return db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productBuilds,
    db.productBuildArtifacts, db.mediaBlobObjects, db.productProductionCommands,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints,
  ), async () => {
    if (sealedContext.originPreservingProof) {
      await assertProductBuildTerminalReadSetUnchangedV1({ readSet: sealedContext.originPreservingProof.casReadSet })
    }
    if (sealedContext.recoveryCasReadSet) {
      await assertProductBuildTerminalReadSetUnchangedV1({ readSet: sealedContext.recoveryCasReadSet })
    }
    const [currentSourceBuild, currentTargetBuild, currentProduction, currentBrief, currentSourceRows, currentTargetRows, currentRepairCommands] = await Promise.all([
      db.productBuilds.get(sourceBuild.id),
      db.productBuilds.get(targetBuild.id),
      db.productProductions.get(production.id),
      db.productProductionBriefs.where('[productionId+revision]')
        .equals([targetBuild.productionId, targetBuild.briefRevision]).first(),
      db.productBuildArtifacts.where('buildId').equals(sourceBuild.id).toArray(),
      db.productBuildArtifacts.where('buildId').equals(targetBuild.id).toArray(),
      Promise.all(authorization.repairCommands.map(command => (
        db.productProductionCommands.get(command.id)
      ))),
    ])
    if (!currentSourceBuild || !currentTargetBuild || !currentProduction || !currentBrief
      || canonicalProductProductionJsonV2(currentSourceBuild) !== frozenSourceBuildJson
      || canonicalProductProductionJsonV2(currentTargetBuild) !== frozenTargetBuildJson
      || canonicalProductProductionJsonV2(currentProduction) !== frozenProductionJson
      || canonicalProductProductionJsonV2(currentBrief) !== authorization.briefRowJson
      || currentRepairCommands.length !== authorization.repairCommands.length
      || currentRepairCommands.some((row, index) => (
        canonicalProductProductionJsonV2(row) !== authorization.repairCommands[index]!.rowJson
      ))
      || !sameStoredArtifactRowsV1(sourceRows, currentSourceRows)
      || !sameStoredArtifactRowsV1(targetRows, currentTargetRows)) {
      throw new SfProjectCopyError("/source_15d67652f317d84f6b79967d", '[product-production-artifact] cross-build 证明读取后来源或目标已变化')
    }
    for (const [blobId, expectedBlob] of commitBlobProofs) {
      const currentBlob = await db.mediaBlobObjects.get(blobId)
      if (!currentBlob || currentBlob.id == null
        || !sameBlobProofMetadataV1(expectedBlob, currentBlob as MediaBlobObjectRecordV1 & { id: number })
        || expectedBlob.backend === 'indexeddb' && !sameArrayBufferV1(expectedBlob.data, currentBlob.data)) {
        throw new SfProjectCopyError("/source_dcbaaf91662897173f96a519", '[product-production-artifact] cross-build 媒资证明读取后已变化')
      }
    }
    const carried: ProductBuildArtifactRecordV1[] = []
    const now = Date.now()
    for (const source of sources) {
      const existing = currentTargetRows.find(row => row.artifactKey === source.artifactKey
        && row.controlEpoch === targetBuild.controlEpoch
        && (row.status === 'accepted' || row.status === 'carried-forward'))
      const version = Math.max(0, ...currentTargetRows.filter(row => row.artifactKey === source.artifactKey)
        .map(row => row.version)) + 1
      const proofHash = proofHashes.get(source.artifactKey)!
      if (existing) {
        const ref = existing.carriedFrom
        const identityClosed = existing.producerRunId == null
          ? existing.producerReceiptHash === source.producerReceiptHash && existing.inputHash === source.inputHash
          : isSha256Hash(existing.producerReceiptHash) && isSha256Hash(existing.inputHash)
        if (existing.status !== 'carried-forward'
          || existing.requirementKey !== source.requirementKey
          || existing.kind !== source.kind || existing.mediaKind !== source.mediaKind
          || !identityClosed || existing.contentHash !== source.contentHash
          || existing.payloadJson !== source.payloadJson || existing.metadataJson !== source.metadataJson
          || existing.qualityJson !== source.qualityJson || existing.rightsJson !== source.rightsJson
          || existing.blobObjectId !== source.blobObjectId || existing.mimeType !== source.mimeType
          || existing.byteSize !== source.byteSize || existing.parentArtifactHash !== source.contentHash
          || ref?.buildNumber !== sourceBuild.buildNumber || ref.artifactKey !== source.artifactKey
          || ref.version !== source.version || ref.contentHash !== source.contentHash
          || ref.proofHash !== proofHash) {
          throw ((sfErrorP0) => new SfProjectCopyError("/source_0f65c1569720432965b4c22b", `[product-production-artifact] cross-build 当前内容冲突:${sfErrorP0}`, {p0: sfErrorP0}))(`${(source.artifactKey)}`)
        }
        carried.push(existing)
        continue
      }
      assertTextOpenWorldProductionNewWorkV1(currentProduction, currentBrief, '续建工件到新 Build')
      const next = stampNewRecord(scope, 'productBuildArtifacts', {
        projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId,
        buildId: targetBuild.id!, artifactKey: source.artifactKey, requirementKey: source.requirementKey,
        version, kind: source.kind, mediaKind: source.mediaKind, status: 'carried-forward' as const,
        producerRunId: null, producerReceiptHash: source.producerReceiptHash,
        controlEpoch: targetBuild.controlEpoch, inputHash: source.inputHash, contentHash: source.contentHash,
        payloadJson: source.payloadJson, metadataJson: source.metadataJson,
        qualityJson: source.qualityJson, rightsJson: source.rightsJson,
        blobObjectId: source.blobObjectId, mimeType: source.mimeType, byteSize: source.byteSize,
        parentArtifactHash: source.contentHash,
        carriedFrom: {
          buildNumber: sourceBuild.buildNumber, artifactKey: source.artifactKey,
          version: source.version, contentHash: source.contentHash, proofHash,
        },
        createdAt: now, updatedAt: now,
      } satisfies ProductBuildArtifactRecordV1, { owner: 'work' })
      const id = await db.productBuildArtifacts.add(next) as number
      const stored = { ...next, id }
      currentTargetRows.push(stored)
      carried.push(stored)
    }
    return carried.sort((left, right) => left.artifactKey.localeCompare(right.artifactKey))
  })
}

async function productTypeForBuildV1(buildId: number): Promise<string> {
  const build = await db.productBuilds.get(buildId)
  if (!build) throw new SfProjectCopyError("/source_aa471bf13c56d7ebf7ff0de7", '[product-production-artifact] Build 不存在')
  const production = await db.productProductions.get(build.productionId)
  if (!production) throw new SfProjectCopyError("/source_ae240243772e417afc3a9220", '[product-production-artifact] Production 不存在')
  return production.productType
}

/** Called only inside an existing artifact write transaction, after an exact
 * existing-row return has been ruled out. Raw responses, checkpoints and
 * historical producer-proof readers deliberately do not use this boundary. */
async function assertTextOpenWorldArtifactNewWorkInTransactionV1(
  build: ProductBuildRecordV1,
  operation: string,
): Promise<void> {
  const production = await db.productProductions.get(build.productionId)
  if (!production) throw new SfProjectCopyError("/source_ae240243772e417afc3a9220", '[product-production-artifact] Production 不存在')
  if (production.productType !== 'text-open-world') return
  const brief = await db.productProductionBriefs.where('[productionId+revision]')
    .equals([build.productionId, build.briefRevision]).first()
  assertTextOpenWorldProductionNewWorkV1(production, brief, operation)
}

/**
 * Product-owned sealed proof boundary. Exported as a single capability object
 * so conformance tests can exercise the exact contract without changing the
 * persistence semantics of unrelated products.
 */
export const textOpenWorldProductArtifactStoreV1 = Object.freeze({
  acceptProductBuildArtifact: (input: ProductBuildArtifactAcceptanceInputV1) => acceptSealedProducerArtifactV1(input),
  carryForwardProductBuildArtifactsToEpochV1: carryForwardTextOpenWorldProductBuildArtifactsToEpochV1,
  carryForwardProductBuildArtifactsAcrossBuildsV1: carryForwardTextOpenWorldProductBuildArtifactsAcrossBuildsV1,
})

/**
 * Text-open-world and TTRPG use the stricter sealed-proof implementation
 * above. Existing products retain the current mainline store while that proof
 * contract is integrated product by product; a feature branch must not silently
 * replace the persistence semantics of unrelated products.
 */
export async function acceptProductBuildArtifact(
  input: ProductBuildArtifactAcceptanceInputV1,
): Promise<ProductBuildArtifactRecordV1> {
  input = structuredClone(input)
  const productType = await productTypeForBuildV1(input.buildId)
  if (isAvgProcessedAudioArtifactKeyV1(input.artifactKey)) {
    const { avgAudioProcessingExecutionReadyV1 } = await import('../avg/audio-production-brief')
    if (productType !== 'avg' || !avgAudioProcessingExecutionReadyV1()) {
      throw new SfProjectCopyError("/source_0d6ace2e949269d036f5a0f5", '[avg-audio-process] 加工音频专用producer准入尚未就绪，不能回退通用工件写口')
    }
    return acceptSealedProducerArtifactV1(input, true)
  }
  // AVG raw/processed image and raw voice candidates use sealed admission. Human choices,
  // V1 assembly and every other product keep their existing writer semantics.
  if (productType === 'avg' && (input.artifactKey === 'avg.proposal.sound-plan' || input.artifactKey === 'avg.media.compiled-sound-requirements' || input.artifactKey.startsWith('avg.sound.raw.'))) return acceptSealedProducerArtifactV1(input, false, false, true)
  if (productType === 'avg' && (input.artifactKey.startsWith('avg.media.raw.')||input.artifactKey.startsWith('avg.media.processed.')||input.artifactKey.startsWith('avg.voice.raw.'))) return acceptSealedProducerArtifactV1(input, true)
  if (productType === 'avg' && (input.artifactKey.startsWith('avg.proposal.') || input.artifactKey === 'avg.media.compiled-visual-requirements')) return acceptSealedProducerArtifactV1(input, false, true)
  return ['text-open-world', 'ttrpg'].includes(productType)
    ? textOpenWorldProductArtifactStoreV1.acceptProductBuildArtifact(input)
    : textAdventureArtifactStoreV1.acceptProductBuildArtifact(input)
}

export async function carryForwardProductBuildArtifactsToEpochV1(input: {
  scope: WorkspaceScope
  buildId: number
  fromControlEpoch: number
  toControlEpoch: number
  artifactKeys: string[]
  allowInvalidSourceAtFromEpoch?: boolean
  allowHistoricalInvalidSourceBeforeEpoch?: boolean
  pendingPlan?: { plan: ProductProductionPlanV3; planHash: string }
}): Promise<ProductBuildArtifactRecordV1[]> {
  input = structuredClone(input)
  return ['text-open-world','ttrpg'].includes(await productTypeForBuildV1(input.buildId))
    ? textOpenWorldProductArtifactStoreV1.carryForwardProductBuildArtifactsToEpochV1(input)
    : textAdventureArtifactStoreV1.carryForwardProductBuildArtifactsToEpochV1(input)
}

export async function carryForwardProductBuildArtifactsAcrossBuildsV1(input: {
  scope: WorkspaceScope
  sourceBuildId: number
  targetBuildId: number
  targetControlEpoch: number
  artifactKeys: string[]
  pendingPlan?: { plan: ProductProductionPlanV3; planHash: string }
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
  input = structuredClone(input)
  return ['text-open-world','ttrpg'].includes(await productTypeForBuildV1(input.targetBuildId))
    ? textOpenWorldProductArtifactStoreV1.carryForwardProductBuildArtifactsAcrossBuildsV1(input)
    : textAdventureArtifactStoreV1.carryForwardProductBuildArtifactsAcrossBuildsV1(input)
}
