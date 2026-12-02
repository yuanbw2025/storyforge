import { parseInspirationPromptConfigV1, verifyInspirationPromptConfigV1 } from '../inspiration/prompt-config'
import { assertFrozenRuntimePackageSessionV1, parseProductRuntimeState } from '../product/runtime-core'
import type { AnyProductBuildPreviewManifest } from '../types'
import { avgExecutableModule } from '../avg/executable-module'
import { verifyAvgBranchOriginV1 } from '../avg/branch-origin'
import {validateImportedChatNarrativeEvidenceStateV1, validateImportedChatNarrativeEvidenceEventV1} from '../character-interaction/narrative-evidence-import'
import { isTtrpgRuntimeContentV2 } from '../ttrpg/content-version'
import { validateExtensionBackup } from '../extensions/portable'
import {parseChatComposerDraftV1} from '../character-interaction/composer-draft-contract'
/**
 * 注册表派生的项目导入引擎(AUDIT-1)
 *
 * 取代 json-export.ts 中手写的逐表导入:按表依赖拓扑排序(被引用表先于引用方)遍历
 * exportable 表。树父链先完整校验,再按原便携行顺序分配新 id,前向父键在事务内回填。
 * 加新表只需在注册表登记一行,自动进出导入。
 *
 * 必填外键(onUnmapped: 'require')缺失映射 → 抛错整体回滚(完整性保护);孤儿(onUnmapped:
 * 'drop')跳过该行;portals 等 JSON 自引用走两阶段(先建全表映射,再回填重映射)。
 */
import Dexie from 'dexie'
import { db } from '../db/schema'
import { PROJECT_TABLES } from '../registry/project-tables'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { assertProductRuntimeSourceSnapshotV3 } from '../product/runtime-source-branch'
import { remapWorldPortalTargets } from '../utils/world-portals'
import { transactionTablesFor } from '../registry/lifecycle'
import { inspectPortableTableStructure, readPortableOwnerShadowV1 } from './portable-table-structure'
import type { ExportRefRemap, TableSpec } from '../registry/types'
import type { ProjectExportData, ProjectImportOptionsV1 } from './json-export'
import { stampNewRecord } from '../workspace/scope'
import { type BackupReferenceIssue, BACKUP_REFERENCE_REVIEW_TITLE, CURRENT_BACKUP_VERSION, normalizeProjectBackup, reviewPortableLocalReferencesV1 } from './backup-trust'
import { assertTtrpgNarrativeMemoryBackupV1 } from '../ttrpg/narrative-memory-backup'
import { remapNarrativeDomainFieldV1 } from '../narrative-domain/references'
import { assertNarrativeLineageRowsV1 } from '../world-engine/narrative-lineage-lifecycle'
import { rebindPortableAgentRunContractV1 } from '../agent/run/contract-portability'
import {
  finalizeImportedAgentRunLedgersV1,
  verifyPortableCompletedAgentRunEvidenceV1,
} from '../agent/run/ledger-portability'
import {
  generateWorkspaceUid,
  isWorkspaceUid,
  isWorkCode,
} from '../memory/identity'
import { assertAgentRunArtifactRecordIntegrityV1 } from '../memory/artifact-record'
import { assertStoredWorkClassification } from '../workspace/work-kind'
import { isCompleteCharacterAxes } from '../character/character-axes'
import { isCurrentWorldCode } from '../workspace/identity'
import {
  assertAdaptationCausalEdgeV1,
  assertAdaptationDecisionV1,
  assertAdaptationProjectInvariant,
  assertAdaptationSourceFactV1,
} from '../adaptation/contracts'
import {
  assertScreenplayBeatCandidateV1,
  assertScreenplayReviewIssueCandidateV1,
  assertScreenplaySceneCardCandidateV1,
} from '../screenplay/production-contracts'
import { assertScreenplayReleaseManifestV1 } from '../screenplay/release-contracts'
import { assertComicReleaseManifestV1 } from '../comic/release-contracts'
import { validateScreenplayBlocksV1 } from '../screenplay/contracts'
import { assertComicLetteringV1, assertComicMediaAssetV1, assertNormalizedFrameV1, framesOverlap } from '../comic/contracts'
import { assertComicPagePlanCandidateV1, assertComicReviewIssueCandidateV1, assertComicScriptBeatCandidateV1 } from '../comic/production-contracts'
import type {
  AdaptationProject,
  ComicLetteringItemV1,
  ComicMediaAsset,
  CreationReleaseV1,
  ProductQualityGateReceiptRecordV1,
  ProductBuildRecordV1,
  AnyProductReleaseManifest,
  ProductRuntimeEvent,
  ScreenplayBlock,
  Work,
} from '../types'
import { PRODUCT_RUNTIME_CHECKPOINT_PURPOSES_V1, PRODUCTION_PRODUCT_KINDS_V1 } from '../types'
import { verifyStoredProductBuildPreview } from '../product-production/preview-manifest'
import { parseAndVerifyCreationReleaseManifestV1 } from '../creation-release/contracts'
import { assertMotionDramaReleaseManifestV1 } from '../motion-drama/release-contracts'
import {
  assertMotionDramaAssetSubjectCandidateV1,
  assertMotionDramaEpisodeCandidateV1,
  assertMotionDramaReviewIssueCandidateV1,
  assertMotionDramaScriptSceneCandidateV1,
  assertMotionDramaSeriesBibleV1,
  assertMotionDramaShotCandidateV1,
} from '../motion-drama/contracts'
import { hashCanonicalValue } from '../agent/run/hash'
import { assertMediaRightsV1 } from '../media/rights'
import { assertMotionDramaPromptPackManifest } from '../motion-drama/prompt-pack-contracts'
import { parseAgentRunContract } from '../agent/run/contract'
import {
  parseTextOpenWorldCreatorSourceBindingV1,
  TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
  verifyTextOpenWorldCreatorBriefV1,
} from '../open-world/creator-brief-persistence'
import {
  validateTextOpenWorldSourcePinBundleV1,
  validateTextOpenWorldSourcePinUnitV1,
  validateTextOpenWorldSourcePinV1,
} from '../open-world/source-pin'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { verifyProductQualityGateReceiptRecordV1 } from '../product-production/quality-receipts'
import { verifyProductReleaseManifest, parseProductReleaseManifestV1 } from '../product-production/runtime-package'
import {
  replayTextOpenWorldMigrationSourceStateHashV1,
  verifyTextOpenWorldSaveMigrationBranchV1,
} from '../open-world/player-save-migration-contract'

type JsonIdPathsExportRefRemapV1 = Extract<ExportRefRemap, { kind: 'json-id-paths' }>

function portableRows(value: Record<string, any>, name: string): Record<string, any>[] {
  const rows = value[name]
  if (!Array.isArray(rows)) throw new Error(`[deriveImport] v12 备份缺少 ${name}`)
  const ids = new Set<number>()
  for (const row of rows) {
    if (!row || typeof row !== 'object' || !Number.isInteger(row._exportId) || ids.has(row._exportId)) {
      throw new Error(`[deriveImport] v12 ${name} 便携 ID 重复或无效`)
    }
    ids.add(row._exportId)
  }
  return rows
}

async function sha256PortableText(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

function maximumRuntimeSequence(
  sequences: ReadonlySet<number> | undefined,
): number {
  let maximum = 0
  for (const sequence of sequences ?? []) maximum = Math.max(maximum, sequence)
  return maximum
}

const TEXT_OPEN_WORLD_SOURCE_PIN_KEY = 'text-open-world.source-pin'
const TEXT_OPEN_WORLD_SOURCE_PIN_UNIT_KEY = /^text-open-world\.source-pin-unit(?:\.\d{5})?$/
const PRODUCT_BUILD_ARTIFACT_STATUSES_V1 = new Set([
  'pending', 'candidate', 'accepted', 'carried-forward', 'rejected', 'orphaned', 'invalid',
])

/**
 * SourcePin is a multi-row closure rather than an opaque Artifact payload.
 * Validate every claimed row before the import transaction starts, then prove
 * each accepted/carried-forward index closes over exactly the active unit rows
 * in the same Build epoch. Unit-only groups remain valid crash-recovery state:
 * P0 deliberately writes units before its closure index.
 */
async function validateTextOpenWorldSourcePinArtifactsV10(input: {
  artifacts: Record<string, any>[]
  builds: Map<number, Record<string, any>>
  productions: Map<number, Record<string, any>>
}): Promise<void> {
  type ParsedPin = Awaited<ReturnType<typeof validateTextOpenWorldSourcePinV1>>
  type ParsedUnit = Awaited<ReturnType<typeof validateTextOpenWorldSourcePinUnitV1>>
  type ActiveGroup = {
    production: Record<string, any>
    pins: Array<{ row: Record<string, any>; payload: ParsedPin }>
    units: Array<{ row: Record<string, any>; payload: ParsedUnit }>
  }
  const activeGroups = new Map<string, ActiveGroup>()
  for (const artifact of input.artifacts) {
    const claimsPin = artifact.artifactKey === TEXT_OPEN_WORLD_SOURCE_PIN_KEY
      || artifact.kind === TEXT_OPEN_WORLD_SOURCE_PIN_KEY
    const claimsUnit = TEXT_OPEN_WORLD_SOURCE_PIN_UNIT_KEY.test(String(artifact.artifactKey ?? ''))
      || artifact.kind === 'text-open-world.source-pin-unit'
    const claimsRequirement = artifact.requirementKey === TEXT_OPEN_WORLD_SOURCE_PIN_KEY
    if (!claimsPin && !claimsUnit && !claimsRequirement) continue
    if ((claimsPin ? 1 : 0) + (claimsUnit ? 1 : 0) !== 1) {
      throw new Error('[deriveImport] v10 TextOpenWorld SourcePin Artifact key/kind 冲突')
    }
    const build = input.builds.get(artifact._buildExportId)
    const production = build ? input.productions.get(build._productionExportId) : null
    if (!build || !production || production.productType !== 'text-open-world') {
      throw new Error('[deriveImport] v10 TextOpenWorld SourcePin Artifact 不属于文字开放世界 Build')
    }
    if (!Number.isSafeInteger(artifact.controlEpoch) || artifact.controlEpoch < 0
      || artifact.controlEpoch > build.controlEpoch
      || !Number.isSafeInteger(artifact.version) || artifact.version < 1
      || !PRODUCT_BUILD_ARTIFACT_STATUSES_V1.has(artifact.status)) {
      throw new Error('[deriveImport] v10 TextOpenWorld SourcePin Artifact epoch/version 无效')
    }
    let payload: unknown
    try {
      if (typeof artifact.payloadJson !== 'string') throw new Error('not-json-text')
      payload = JSON.parse(artifact.payloadJson)
    } catch {
      throw new Error('[deriveImport] v10 TextOpenWorld SourcePin Artifact payloadJson 无效')
    }
    let parsedPin: ParsedPin | null = null
    let parsedUnit: ParsedUnit | null = null
    try {
      if (claimsPin) {
        if (artifact.artifactKey !== TEXT_OPEN_WORLD_SOURCE_PIN_KEY
          || artifact.kind !== TEXT_OPEN_WORLD_SOURCE_PIN_KEY) throw new Error('pin-key-kind')
        parsedPin = await validateTextOpenWorldSourcePinV1(payload)
        if (artifact.contentHash !== parsedPin.pinHash
          || parsedPin.productInstanceKey !== production.productionKey) throw new Error('pin-row-hash-owner')
      } else {
        if (!TEXT_OPEN_WORLD_SOURCE_PIN_UNIT_KEY.test(String(artifact.artifactKey ?? ''))
          || artifact.kind !== 'text-open-world.source-pin-unit') throw new Error('unit-key-kind')
        parsedUnit = await validateTextOpenWorldSourcePinUnitV1(payload)
        if (artifact.artifactKey !== parsedUnit.artifactKey
          || artifact.contentHash !== await hashProductProductionValueV2(parsedUnit)
          || parsedUnit.productInstanceKey !== production.productionKey) throw new Error('unit-row-hash-owner')
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new Error(`[deriveImport] v10 TextOpenWorld SourcePin Artifact payload/hash 无效:${detail}`)
    }
    if (artifact.status !== 'accepted' && artifact.status !== 'carried-forward') continue
    const groupKey = `${artifact._buildExportId}:${artifact.controlEpoch}`
    const group = activeGroups.get(groupKey) ?? { production, pins: [], units: [] }
    if (parsedPin) group.pins.push({ row: artifact, payload: parsedPin })
    if (parsedUnit) group.units.push({ row: artifact, payload: parsedUnit })
    activeGroups.set(groupKey, group)
  }
  for (const group of activeGroups.values()) {
    // Units are intentionally durable before the index and may represent an
    // interrupted P0 attempt. Once an active index exists, the closure must be
    // exact and unique.
    if (group.pins.length === 0) continue
    if (group.pins.length !== 1) {
      throw new Error('[deriveImport] v10 TextOpenWorld SourcePin active index 不唯一')
    }
    const pin = group.pins[0]!
    try {
      await validateTextOpenWorldSourcePinBundleV1({
        pin: pin.payload,
        units: group.units.map(unit => ({
          payload: unit.payload,
          artifactContentHash: unit.row.contentHash,
        })),
      })
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new Error(`[deriveImport] v10 TextOpenWorld SourcePin Artifact 闭包无效:${detail}`)
    }
  }
}

async function validateProductArchitectureBackup(value: Record<string, any>): Promise<void> {
  const productKinds = new Set<string>(PRODUCTION_PRODUCT_KINDS_V1)
  const productions = new Map(portableRows(value, 'productProductions').map(row => [row._exportId, row]))
  const briefs = portableRows(value, 'productProductionBriefs')
  const commands = portableRows(value, 'productProductionCommands')
  const builds = new Map(portableRows(value, 'productBuilds').map(row => [row._exportId, row]))
  const artifacts = portableRows(value, 'productBuildArtifacts')
  const receipts = portableRows(value, 'productQualityGateReceipts')
  const releases = new Map(portableRows(value, 'productReleases').map(row => [row._exportId, row]))
  const runtimeSessions = portableRows(value, 'productRuntimeSessions')
  const runtimeSessionById = new Map(runtimeSessions.map(row => [row._exportId, row]))
  const mediaAssets = portableRows(value, 'productMediaAssets')
  const runtimeEvents = portableRows(value, 'productRuntimeEvents')
  const runtimeCheckpoints = portableRows(value, 'productRuntimeCheckpoints')
  const worldReleases = new Map(portableRows(value, 'worldReleases').map(row => [row._exportId, row]))
  const works = new Map(portableRows(value, 'works').map(row => [row._exportId, row]))
  const outlineNodes = new Map(portableRows(value, 'outlineNodes').map(row => [row._exportId, row]))
  const chapters = new Map((Array.isArray(value.chapters) ? value.chapters : [])
    .map((row: Record<string, any>, index: number) => [index, row] as const))
  const agentRuns = new Map(portableRows(value, 'agentRuns').map(row => [row._exportId, row]))
  const agentRunEvents = Array.isArray(value.agentRunEvents)
    ? value.agentRunEvents.filter((row): row is Record<string, any> => !!row && typeof row === 'object')
    : []

  const validHash = (candidate: unknown) => typeof candidate === 'string' && /^[a-f0-9]{64}$/.test(candidate)
  const requirePortableRef = (
    map: Map<number, Record<string, any>>,
    candidate: unknown,
    label: string,
  ): Record<string, any> => {
    if (!Number.isInteger(candidate) || !map.has(candidate as number)) {
      throw new Error(`[deriveImport] v10 ${label} 引用越界`)
    }
    return map.get(candidate as number)!
  }
  const validateCreatorLocator = (
    row: Record<string, any>,
    prefix: 'creatorSource' | 'source',
    ownerWorkExportId: number,
  ) => {
    const field = (name: string) => row[`${prefix}${name}`]
    const shadow = (name: string) => row[`_${prefix}${name}ExportId`]
    const shadowList = (name: string) => row[`_${prefix}${name}ExportIds`]
    const kind = field('Kind')
    if (!validHash(field('VersionHash')) || !validHash(field('BoundaryHash'))
      || !validHash(field('BindingHash')) || typeof field('BindingJson') !== 'string') {
      throw new Error('[deriveImport] v10 Creator 来源 Hash/Binding 无效')
    }
    let binding: ReturnType<typeof parseTextOpenWorldCreatorSourceBindingV1>
    try { binding = parseTextOpenWorldCreatorSourceBindingV1(JSON.parse(field('BindingJson')) as unknown) }
    catch { throw new Error('[deriveImport] v10 Creator SourceBinding JSON 或协议无效') }
    if (kind === 'world-release') {
      const release = requirePortableRef(worldReleases, shadow('WorldRelease'), 'Creator WorldRelease')
      if (shadow('Work') != null || field('SelectionMode') != null
        || shadow('OutlineRoot') != null || shadow('StartChapter') != null
        || shadow('EndChapter') != null || (shadowList('Chapter')?.length ?? 0) !== 0) {
        throw new Error('[deriveImport] v10 WorldRelease Creator locator 混入小说字段')
      }
      if (binding.kind !== 'world-release'
        || binding.releaseHash !== field('VersionHash')
        || binding.referenceHash !== field('BoundaryHash')
        || binding.releaseHash !== release.contentHash
        || binding.releaseUid !== release.releaseUid
        || binding.releaseVersion !== release.version
        || binding.worldCode !== release.sourceWorldCode
        || row._worldExportId !== release._worldExportId) {
        throw new Error('[deriveImport] v10 WorldRelease Creator binding、locator 或 owner 不一致')
      }
    } else if (kind === 'novel') {
      const work = requirePortableRef(works, shadow('Work'), 'Creator source Work')
      if (shadow('Work') !== ownerWorkExportId || shadow('WorldRelease') != null) {
        throw new Error('[deriveImport] v10 小说 Creator locator owner 或种类冲突')
      }
      const mode = field('SelectionMode')
      const outline = shadow('OutlineRoot')
      const start = shadow('StartChapter')
      const end = shadow('EndChapter')
      const selected = shadowList('Chapter')
      if (!Array.isArray(selected) || new Set(selected).size !== selected.length
        || (mode === 'entire-work' && (outline != null || start != null || end != null || selected.length))
        || (mode === 'outline-subtree' && (!Number.isInteger(outline) || start != null || end != null || selected.length))
        || (mode === 'chapter-range' && (!Number.isInteger(start) || !Number.isInteger(end) || outline != null || selected.length))
        || (mode === 'chapters' && (!selected.length || outline != null || start != null || end != null))
        || !['entire-work', 'outline-subtree', 'chapter-range', 'chapters'].includes(mode)) {
        throw new Error('[deriveImport] v10 小说 Creator selection locator 非法')
      }
      if (outline != null) requirePortableRef(outlineNodes, outline, 'Creator outline')
      if (start != null) requirePortableRef(chapters, start, 'Creator start chapter')
      if (end != null) requirePortableRef(chapters, end, 'Creator end chapter')
      for (const chapter of selected) requirePortableRef(chapters, chapter, 'Creator selected chapter')
      const referencedOutlines = outline == null ? [] : [requirePortableRef(outlineNodes, outline, 'Creator outline')]
      const referencedChapters = [start, end, ...selected]
        .filter((value): value is number => Number.isInteger(value))
        .map(value => requirePortableRef(chapters, value, 'Creator chapter'))
      if (binding.kind !== 'novel'
        || binding.workCode !== work.code
        || binding.selectionMode !== mode
        || binding.sourceVersionHash !== field('VersionHash')
        || binding.sourceBoundaryHash !== field('BoundaryHash')
        || (mode === 'chapters' && binding.selectedChapterCount !== selected.length)
        || referencedOutlines.some(candidate => candidate._workOwnerExportId !== ownerWorkExportId)
        || referencedChapters.some(candidate => candidate._workOwnerExportId !== ownerWorkExportId)) {
        throw new Error('[deriveImport] v10 小说 Creator binding、locator 或 owner 不一致')
      }
    } else {
      throw new Error('[deriveImport] v10 Creator sourceKind 无效')
    }
    return binding
  }

  for (const production of productions.values()) {
    if (!productKinds.has(production.productType) || typeof production.productionKey !== 'string' || !production.productionKey.trim()) {
      throw new Error('[deriveImport] v12 ProductProduction 身份无效')
    }
    if (production.creatorSourceKind != null) {
      const binding = validateCreatorLocator(production, 'creatorSource', production._workExportId)
      if (await hashCanonicalValue(binding) !== production.creatorSourceBindingHash) {
        throw new Error('[deriveImport] v10 ProductProduction Creator SourceBinding Hash 不匹配')
      }
    }
  }
  const sameOwner = (child: Record<string, any>, parent: Record<string, any>, label: string) => {
    if (child._worldExportId !== parent._worldExportId || child._workExportId !== parent._workExportId) {
      throw new Error(`[deriveImport] v12 ${label} owner 与父记录不一致`)
    }
  }
  for (const brief of briefs) {
    const production = productions.get(brief._productionExportId)
    if (!production) throw new Error('[deriveImport] v10 ProductBrief 生产引用越界')
    sameOwner(brief, production, 'ProductBrief')
    if (brief.briefKind === 'text-open-world-creator-v1') {
      if (production.productType !== 'text-open-world'
        || brief.sourceKind !== production.creatorSourceKind
        || brief.sourceBindingHash !== production.creatorSourceBindingHash) {
        throw new Error('[deriveImport] v10 Creator Brief 与 Production 来源不一致')
      }
      const binding = validateCreatorLocator(brief, 'source', brief._workExportId)
      if (await hashCanonicalValue(binding) !== brief.sourceBindingHash) {
        throw new Error('[deriveImport] v10 Creator Brief SourceBinding Hash 不匹配')
      }
      const run = requirePortableRef(agentRuns, brief._candidateRunExportId, 'Creator candidate Run')
      const creatorBrief = await verifyTextOpenWorldCreatorBriefV1(brief.briefJson)
      if (run._workOwnerExportId !== brief._workExportId
        || run._instanceOwnerExportId != null
        || creatorBrief.productInstanceKey !== production.productionKey
        || creatorBrief.revision !== brief.revision
        || creatorBrief.briefHash !== brief.briefHash) {
        throw new Error('[deriveImport] v10 Creator Brief 行、Production 或候选 Run owner 不一致')
      }
      let runContract: ReturnType<typeof parseAgentRunContract>
      try {
        runContract = parseAgentRunContract(JSON.parse(run.contractJson))
      } catch {
        throw new Error('[deriveImport] v10 Creator candidate RunContract 无效')
      }
      if (await hashCanonicalValue(runContract) !== run.contractHash) {
        throw new Error('[deriveImport] v10 Creator candidate RunContract Hash 不匹配')
      }
      const runBindingHash = runContract.runtimeBindingHash
      if (!validHash(runBindingHash)) {
        throw new Error('[deriveImport] v10 Creator candidate RunContract 缺少 runtime binding')
      }
      const candidateRunEvents = agentRunEvents
        .filter(event => event._agentRunExportId === brief._candidateRunExportId)
        .sort((left, right) => left.sequence - right.sequence)
      if (candidateRunEvents.some(event => event._worldGroupExportId !== run._worldGroupExportId)) {
        throw new Error('[deriveImport] v10 Creator candidate Run event 世界组与运行不一致')
      }
      let completedProof
      try {
        completedProof = await verifyPortableCompletedAgentRunEvidenceV1(
          run,
          candidateRunEvents,
        )
      } catch {
        throw new Error('[deriveImport] v10 Creator Brief 缺少完整且匹配的候选 Run 终态证据')
      }
      const step = completedProof.projection.steps[TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1]
      const contextManifestHashes = completedProof.events.flatMap(event => (
        event.type === 'context.assembled'
          && event.payload.stepId === TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1
          ? [event.payload.manifestHash]
          : []
      ))
      if (step?.status !== 'succeeded'
        || step.confirmation !== 'adopt'
        || step.candidateHash !== creatorBrief.candidateEvidence.candidateHash
        || step.outputHash !== creatorBrief.briefHash
        || contextManifestHashes.length !== creatorBrief.candidateEvidence.contextManifestHashes.length
        || contextManifestHashes.some((hash, index) => (
          hash !== creatorBrief.candidateEvidence.contextManifestHashes[index]
        ))) {
        throw new Error('[deriveImport] v10 Creator Brief 缺少完整且匹配的候选 Run 终态证据')
      }
      if (creatorBrief.sourceBindingHash !== brief.sourceBindingHash
        || creatorBrief.candidateEvidence.runBindingHash !== runBindingHash) {
        throw new Error('[deriveImport] v10 Creator Brief 与 portable Run 证据不一致')
      }
    } else {
      const worldRelease = worldReleases.get(brief._sourceWorldReleaseExportId)
      if (!worldRelease) throw new Error('[deriveImport] v10 ProductBrief 来源引用越界')
      if (brief._worldExportId !== worldRelease._worldExportId) {
        throw new Error('[deriveImport] v10 ProductBrief 与 WorldRelease 世界不一致')
      }
      if (typeof brief._sourcePlanPortableJson === 'string') {
        const { validateEnhancedProductSourcePlanRecordV2 } = await import('../product/exact-source-contracts')
        await validateEnhancedProductSourcePlanRecordV2({
          sourcePlanJson: brief._sourcePlanPortableJson, sourcePlanHash: brief.sourcePlanHash,
          briefJson: brief.briefJson, briefHash: brief.briefHash,
          sourceWorldReleaseId: brief._sourceWorldReleaseExportId, sourceWorldContentHash: brief.sourceWorldContentHash,
        })
      }
    }
  }
  for (const command of commands) {
    const production = productions.get(command._productionExportId)
    if (!production) throw new Error('[deriveImport] v12 ProductCommand 生产引用越界')
    sameOwner(command, production, 'ProductCommand')
  }
  const buildPreviewVersions = new Map<number, 1 | 2>()
  const executableAvgBuilds = new Set<number>()
  const executableAvgPreviews = new Map<number, AnyProductBuildPreviewManifest>()
  for (const build of builds.values()) {
    const production = productions.get(build._productionExportId)
    if (!production) throw new Error('[deriveImport] v12 ProductBuild 生产引用越界')
    sameOwner(build, production, 'ProductBuild')
    try {
      const preview = await verifyStoredProductBuildPreview(build as ProductBuildRecordV1, { ttrpgProtocol: 2 })
      if (preview) {
        if (preview.productionKey !== production.productionKey
          || preview.runtimePackage.productType !== production.productType) throw new Error('production-mismatch')
        buildPreviewVersions.set(build._exportId, preview.version)
        if (avgExecutableModule(preview.runtimePackage)) { executableAvgBuilds.add(build._exportId); executableAvgPreviews.set(build._exportId, preview) }
      }
    } catch (error) {
      throw new Error(`[deriveImport] ProductBuild Preview 无效:${error instanceof Error ? error.message : String(error)}`)
    }
  }
  for (const row of [...artifacts, ...receipts]) {
    const build = builds.get(row._buildExportId)
    if (!build) throw new Error('[deriveImport] v12 Build 子记录引用越界')
    sameOwner(row, build, 'Build 子记录')
  }
  for (const receipt of receipts) {
    try {
      await verifyProductQualityGateReceiptRecordV1(
        receipt as unknown as ProductQualityGateReceiptRecordV1,
      )
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new Error(`[deriveImport] v10 ProductQualityGateReceipt 内容或Hash无效:${detail}`)
    }
  }
  await validateTextOpenWorldSourcePinArtifactsV10({ artifacts, builds, productions })
  const releaseManifests = new Map<number, AnyProductReleaseManifest>()
  for (const release of releases.values()) {
    if (!productKinds.has(release.productType) || !/^[a-f0-9]{64}$/.test(String(release.contentHash ?? ''))) {
      throw new Error('[deriveImport] v12 ProductRelease 身份或 hash 无效')
    }
    try {
      const manifest = await verifyProductReleaseManifest(String(release.manifestJson ?? ''), { ttrpgProtocol: 2 })
      if (await hashProductProductionValueV2(manifest) !== release.contentHash
        || manifest.productType !== release.productType
        || manifest.productionProvenance.productionKey !== release.productionKey
        || manifest.lineage.releaseVersion !== release.version) {
        throw new Error('release-root-mismatch')
      }
      releaseManifests.set(release._exportId, manifest)
    } catch {
      throw new Error('[deriveImport] v10 ProductRelease 内容、身份或Hash无效')
    }
  }
  const runtimeSourceContract = await import('../product/runtime-source-manifest')
  const sourceBriefsByRevision = new Map(briefs.map(brief => [`${brief._productionExportId}:${brief.revision}`, brief]))
  for (const session of runtimeSessions) {
    validateImportedChatNarrativeEvidenceStateV1(session.initialStateJson, session.kind)
    validateImportedChatNarrativeEvidenceStateV1(session.runtimeHeadStateJson, session.kind)
    if (session.chatComposerDraft !== undefined) {
      if (session.kind !== 'character-interaction') throw new Error('[deriveImport] 聊天输入草稿不能归入其他产品存档')
      parseChatComposerDraftV1(session.chatComposerDraft, parseProductRuntimeState(session.initialStateJson).interaction?.profiles.map(p => p.participantKey) ?? [])
    }
    const releaseId = session._productReleaseExportId
    const buildId = session._productBuildExportId
    if (!productKinds.has(session.kind) || (releaseId == null) === (buildId == null)
      || !/^[a-f0-9]{64}$/.test(String(session.runtimeSourceHash ?? ''))) {
      throw new Error('[deriveImport] v12 ProductRuntime 必须具有唯一、有效的产品来源')
    }
    if ((releaseId != null && releaseManifests.get(releaseId)?.version === 2
      && !avgExecutableModule(releaseManifests.get(releaseId)!.runtimePackage))
      || (buildId != null && buildPreviewVersions.get(buildId) === 2 && !executableAvgBuilds.has(buildId))) {
      throw new Error('[deriveImport] V2 未登记可玩模块，不能导入运行会话')
    }
    const avgSource = (releaseId != null ? releaseManifests.get(releaseId) : executableAvgPreviews.get(buildId))
    if (avgSource && avgExecutableModule(avgSource.runtimePackage)) {
      const sourceRow = releaseId != null ? releases.get(releaseId) : builds.get(buildId)
      if (!sourceRow) throw new Error('[deriveImport] AVG 会话来源缺失')
      sameOwner(session, sourceRow, 'AVG runtime')
      if (session.runtimeSourceHash !== avgSource.packageHash) throw new Error('[avg] 备份会话来源 hash 不一致')
      const branchOrigin = await verifyAvgBranchOriginV1({ canonSnapshotJson: session.canonSnapshotJson,
        initialState: JSON.parse(session.initialStateJson), runtimeSourceHash: avgSource.packageHash })
      assertFrozenRuntimePackageSessionV1({ session: { kind: session.kind, initialState: parseProductRuntimeState(session.initialStateJson) },
        runtimePackage: avgSource.runtimePackage, runtimeSourceHash: avgSource.packageHash,
        origin: session._parentSessionExportId != null || branchOrigin ? 'branch' : releaseId != null ? 'release' : 'preview' })
    }
    const sourceProductType = releaseId != null
      ? releases.get(releaseId)?.productType
      : productions.get(builds.get(buildId)?._productionExportId)?.productType
    if (sourceProductType !== session.kind) {
      throw new Error('[deriveImport] v12 ProductRuntime 身份与来源产品不一致')
    }
    let runtimeSourceManifest = null
    if (releaseId != null) {
      const manifest = releaseManifests.get(releaseId)
      if (!manifest) throw new Error('[deriveImport] ProductRuntime 产品来源缺失')
      runtimeSourceManifest = await runtimeSourceContract.runtimeSourceManifestFromReleaseV1(manifest)
    } else {
      const build = builds.get(buildId)
      const brief = build && sourceBriefsByRevision.get(`${build._productionExportId}:${build.briefRevision}`)
      if (!build || !brief) throw new Error('[deriveImport] ProductRuntime 预览来源缺失')
      runtimeSourceManifest = await runtimeSourceContract.runtimeSourceManifestFromBuildRecordsV1({
        build: build as unknown as import('../types').ProductBuildRecordV1,
        brief: { ...brief, sourcePlanJson: brief._sourcePlanPortableJson } as unknown as import('../types').ProductProductionBriefRecordV1,
      })
    }
    if (runtimeSourceManifest && session.runtimeSourceHash !== runtimeSourceManifest.packageHash) {
      throw new Error('[deriveImport] ProductRuntime 来源包身份不一致')
    }
    await assertProductRuntimeSourceSnapshotV3({ session: {
      kind: session.kind, canonSnapshotJson: session.canonSnapshotJson,
      initialStateJson: session.initialStateJson, runtimeSourceHash: session.runtimeSourceHash,
    }, manifest: runtimeSourceManifest })
  }
  const runtimeSequences = new Map<number, Set<number>>()
  const runtimeEventsBySession = new Map<number, ProductRuntimeEvent[]>()
  for (const event of runtimeEvents) {
    const session = runtimeSessionById.get(event._productRuntimeSessionExportId)
    if (!session || event._worldGroupExportId !== session._worldGroupExportId
      || !Number.isSafeInteger(event.sequence) || event.sequence < 1) {
      throw new Error('[deriveImport] v10 ProductRuntimeEvent lineage 或序号无效')
    }
    const sequences = runtimeSequences.get(session._exportId) ?? new Set<number>()
    if (sequences.has(event.sequence)) {
      throw new Error('[deriveImport] v10 ProductRuntimeEvent 序号重复')
    }
    sequences.add(event.sequence)
    runtimeSequences.set(session._exportId, sequences)
    const ownedEvents = runtimeEventsBySession.get(session._exportId) ?? []
    const replaySessionId = session._exportId + 1
    const portablePayload = event._portablePayloadJson ?? event.payloadJson
    validateImportedChatNarrativeEvidenceEventV1(portablePayload, session.kind, event.type)
    let replayPayload = portablePayload
    try {
      const parsed = JSON.parse(portablePayload)
      if (parsed?.envelope && typeof parsed.envelope === 'object'
        && parsed.envelope.sessionId === session._exportId) {
        parsed.envelope.sessionId = replaySessionId
        replayPayload = JSON.stringify(parsed)
      }
    } catch {
      // The product event parser below owns the fail-closed error. Preserve the
      // original payload here so this normalization never hides bad JSON.
    }
    ownedEvents.push({
      projectId: 0,
      worldGroupId: event._worldGroupExportId ?? null,
      sessionId: replaySessionId,
      sequence: event.sequence,
      type: event.type,
      actorKey: event.actorKey ?? null,
      targetKey: event.targetKey ?? null,
      commandId: event.commandId ?? null,
      baseSequence: event.baseSequence ?? null,
      baseStateHash: event.baseStateHash ?? null,
      payloadJson: replayPayload,
      createdAt: event.createdAt,
    } as ProductRuntimeEvent)
    runtimeEventsBySession.set(session._exportId, ownedEvents)
  }
  for (const [sessionId, sequences] of runtimeSequences) {
    const ordered = [...sequences].sort((left, right) => left - right)
    if (ordered.some((sequence, index) => sequence !== index + 1)) {
      throw new Error(`[deriveImport] v10 ProductRuntimeEvent 序号不连续:${sessionId}`)
    }
  }
  for (const session of runtimeSessions) {
    const parentExportId = session._parentSessionExportId
    const parentThroughSequence = session.parentThroughSequence
    const hasParent = parentExportId != null
    const hasParentSequence = parentThroughSequence != null
    if (hasParent !== hasParentSequence) {
      throw new Error('[deriveImport] v10 ProductRuntime 分支 lineage 配对无效')
    }
    const upgradeReceipts = (runtimeEventsBySession.get(session._exportId) ?? []).filter(event => event.type === 'interaction.release.upgraded')
    if (upgradeReceipts.length > 1) throw new Error('[deriveImport] 升级回执不能重复')
    const upgradeReceipt = upgradeReceipts[0]
    if (upgradeReceipt) {
      const childManifest = releaseManifests.get(session._productReleaseExportId)
      if (!childManifest) throw new Error('[deriveImport] 角色聊天升级副本缺少冻结版本')
      if (childManifest.version !== 1 || childManifest.productType !== 'character-interaction') {
        throw new Error('[deriveImport] 角色聊天升级副本的发布协议或产品类型不匹配')
      }
      const contract = await import('../character-interaction/release-upgrade-branch')
      const {parseProductReleaseManifestV1} = await import('../product-production/runtime-package')

      await contract.verifyChatReleaseUpgradeReceiptV1({childSession: session as unknown as import('../types').ProductRuntimeSession, childManifest: parseProductReleaseManifestV1(childManifest), receipt: upgradeReceipt})
    }
    if (!hasParent) continue
    const parent = runtimeSessionById.get(parentExportId)
    const parentMaximumSequence = maximumRuntimeSequence(runtimeSequences.get(parentExportId))
    if (!parent || parent === session || !Number.isSafeInteger(parentThroughSequence)
      || parentThroughSequence < 0 || parentThroughSequence > parentMaximumSequence
      || parent.kind !== session.kind
      || parent._worldGroupExportId !== session._worldGroupExportId
      || parent._worldExportId !== session._worldExportId
      || parent._workExportId !== session._workExportId) {
      throw new Error('[deriveImport] v10 ProductRuntime 分支 lineage 或序号无效')
    }
    const sameSource = parent.runtimeSourceHash === session.runtimeSourceHash
      && parent._productReleaseExportId === session._productReleaseExportId
      && parent._productBuildExportId === session._productBuildExportId
    if (sameSource && !upgradeReceipt) continue
    if (parent._productReleaseExportId == null || session._productReleaseExportId == null
      || parent._productBuildExportId != null || session._productBuildExportId != null) {
      throw new Error('[deriveImport] v10 ProductRuntime 分支 lineage 或序号无效')
    }
    const parentRelease = releases.get(parent._productReleaseExportId)
    const childRelease = releases.get(session._productReleaseExportId)
    const parentManifest = releaseManifests.get(parent._productReleaseExportId)
    const childManifest = releaseManifests.get(session._productReleaseExportId)
    if (!parentRelease || !childRelease || !parentManifest || !childManifest
      || parentManifest.version !== 1 || childManifest.version !== 1) {
      throw new Error('[deriveImport] v10 ProductRuntime 迁移Release缺失')
    }
    if (parent.kind === 'ttrpg' && JSON.parse(session.initialStateJson).ttrpg?.openRun?.releaseContinuation) {
      const { assertTtrpgOpenContinuationParentV1 } = await import('../ttrpg/open-release-continuation-backup')
      const parentContent = parentManifest.runtimePackage.ttrpg, targetContent = childManifest.runtimePackage.ttrpg
      if (!parentContent || !targetContent || !isTtrpgRuntimeContentV2(parentContent) || !isTtrpgRuntimeContentV2(targetContent)
        || parent.runtimeSourceHash !== parentManifest.packageHash || session.runtimeSourceHash !== childManifest.packageHash) {
        throw new Error('[deriveImport] open 续团发布或冻结来源不一致')
      }
      await assertTtrpgOpenContinuationParentV1({ parent: parent as unknown as import('../types').ProductRuntimeSession,
        child: session as unknown as import('../types').ProductRuntimeSession,
        parentEvents: runtimeEventsBySession.get(parent._exportId) ?? [], throughSequence: parentThroughSequence, parentContent, targetContent, targetRuntimePackage: childManifest.runtimePackage })
      continue
    }
    try {
      if (session.kind === 'character-interaction') {
        if (parentManifest.version !== 1 || childManifest.version !== 1
          || parentManifest.productType !== 'character-interaction' || childManifest.productType !== 'character-interaction') {
          throw new Error('[deriveImport] 角色聊天升级分支的发布协议或产品类型不匹配')
        }
        const contract = await import('../character-interaction/release-upgrade-branch')
        const {parseProductReleaseManifestV1} = await import('../product-production/runtime-package')

        await contract.verifyChatReleaseUpgradeBranchV1({parentSession: parent as unknown as import('../types').ProductRuntimeSession,
          childSession: session as unknown as import('../types').ProductRuntimeSession, parentManifest: parseProductReleaseManifestV1(parentManifest), childManifest: parseProductReleaseManifestV1(childManifest),
          parentEvents: runtimeEventsBySession.get(parent._exportId) ?? [], childEvents: runtimeEventsBySession.get(session._exportId) ?? []})
        continue
      }
      const sourceStateHash = await replayTextOpenWorldMigrationSourceStateHashV1({
        session: parent as unknown as Pick<import('../types').ProductRuntimeSession, 'initialStateJson'>,
        events: runtimeEventsBySession.get(parent._exportId) ?? [],
        throughSequence: parentThroughSequence,
      })
      await verifyTextOpenWorldSaveMigrationBranchV1({
        parentSession: parent as unknown as import('../types').ProductRuntimeSession,
        childSession: session as unknown as import('../types').ProductRuntimeSession,
        parentRelease: parentRelease as unknown as import('../types').ProductRelease,
        childRelease: childRelease as unknown as import('../types').ProductRelease,
        parentManifest: parseProductReleaseManifestV1(parentManifest),
        childManifest: parseProductReleaseManifestV1(childManifest),
        sourceStateHash,
      })
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      throw new Error(`[deriveImport] v10 ProductRuntime 迁移lineage无效:${detail}`)
    }
  }
  for (const session of runtimeSessions) {
    const seen = new Set<number>([session._exportId])
    let parentExportId = session._parentSessionExportId
    while (parentExportId != null) {
      if (seen.has(parentExportId)) {
        throw new Error('[deriveImport] v10 ProductRuntime 分支 lineage 形成循环')
      }
      seen.add(parentExportId)
      parentExportId = runtimeSessionById.get(parentExportId)?._parentSessionExportId ?? null
    }
  }
  const checkpointPurposes = new Set<string>(PRODUCT_RUNTIME_CHECKPOINT_PURPOSES_V1)
  for (const checkpoint of runtimeCheckpoints) {
    const session = runtimeSessionById.get(checkpoint._productRuntimeSessionExportId)
    const throughSequence = checkpoint.throughSequence
    const maximumSequence = session
      ? maximumRuntimeSequence(runtimeSequences.get(session._exportId))
      : -1
    const purpose = checkpoint.purpose === undefined ? 'manual' : checkpoint.purpose
    const subjectKey = checkpoint.subjectKey == null ? null : checkpoint.subjectKey
    const requiresSubject = purpose === 'combat-retry' || purpose === 'milestone'
    if (!session || checkpoint._worldGroupExportId !== session._worldGroupExportId
      || !Number.isSafeInteger(throughSequence) || throughSequence < 0 || throughSequence > maximumSequence) {
      throw new Error('[deriveImport] v10 ProductRuntimeCheckpoint lineage 或序号无效')
    }
    if (!checkpointPurposes.has(purpose)
      || (subjectKey != null && (typeof subjectKey !== 'string' || !subjectKey.trim()
        || subjectKey !== subjectKey.trim() || subjectKey.length > 200))
      || requiresSubject !== (subjectKey != null)) {
      throw new Error('[deriveImport] v10 ProductRuntimeCheckpoint purpose 与对象配对无效')
    }
    if (typeof checkpoint.name !== 'string' || !checkpoint.name.trim()
      || checkpoint.name !== checkpoint.name.trim() || checkpoint.name.length > 200
      || typeof checkpoint.stateJson !== 'string'
      || typeof checkpoint.stateHash !== 'string' || !/^[a-f0-9]{64}$/.test(checkpoint.stateHash)
      || !Number.isSafeInteger(checkpoint.createdAt) || checkpoint.createdAt < 0) {
      throw new Error('[deriveImport] v10 ProductRuntimeCheckpoint 内容或 Hash 无效')
    }
    let state: Record<string, unknown>
    try {
      const parsed = JSON.parse(checkpoint.stateJson)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not-object')
      state = parsed
    } catch {
      throw new Error('[deriveImport] v10 ProductRuntimeCheckpoint stateJson 无效')
    }
    validateImportedChatNarrativeEvidenceStateV1(checkpoint.stateJson, session.kind)
    if (state.lastSequence !== throughSequence) {
      throw new Error('[deriveImport] v10 ProductRuntimeCheckpoint 状态序号不一致')
    }
    if (await sha256PortableText(checkpoint.stateJson) !== checkpoint.stateHash) {
      throw new Error('[deriveImport] v10 ProductRuntimeCheckpoint Hash 不匹配')
    }
  }
  for (const asset of mediaAssets) {
    const releaseId = asset._productReleaseExportId
    const runtimeSessionId = asset._productRuntimeSessionExportId
    if (!productKinds.has(asset.productType) || (releaseId == null) === (runtimeSessionId == null)
      || (asset.ownerKind === 'release') !== (releaseId != null)
      || (asset.ownerKind === 'runtime') !== (runtimeSessionId != null)) {
      throw new Error('[deriveImport] v12 ProductMedia 必须具有唯一、有效的产品所有者')
    }
    const owner = releaseId != null ? releases.get(releaseId) : runtimeSessionById.get(runtimeSessionId)
    if (!owner || owner.productType !== asset.productType && owner.kind !== asset.productType) {
      throw new Error('[deriveImport] v12 ProductMedia 身份与所属产品不一致')
    }
    sameOwner(asset, owner, 'ProductMedia')
  }
}

async function validateIndependentCreationBackup(value: Record<string, any>): Promise<void> {
  const works = new Map(portableRows(value, 'works').map(row => [row._exportId, row]))
  const productions = new Map(portableRows(value, 'shortNovelProductions').map(row => [row._exportId, row]))
  const releases = new Map(portableRows(value, 'creationReleases').map(row => [row._exportId, row]))
  const releaseAssets = portableRows(value, 'creationReleaseAssets')
  const releaseVersions = new Set<string>()

  const validConversion = (production: Record<string, any> | undefined, work: Record<string, any>) => {
    const source = production?.expandedFromShort
    return work.novelProfile === 'long' && source && Number.isFinite(source.convertedAt) && source.convertedAt > 0
      && Number.isInteger(source.productionRevision) && source.productionRevision === production.revision
      && Number.isInteger(source.targetWordCount) && source.targetWordCount >= 5000 && source.targetWordCount <= 25000
      && production._workExportId === work._exportId && production._worldExportId === work._worldExportId
  }
  for (const production of productions.values()) {
    const work = works.get(production._workExportId)
    if (!work || work.kind !== 'novel' || (work.novelProfile !== 'short' && !validConversion(production, work))
      || production._worldExportId !== work._worldExportId
      || !Number.isInteger(production.revision) || production.revision < 1) {
      throw new Error('[deriveImport] v12 ShortNovelProduction 身份、owner 或 revision 无效')
    }
    if (production._currentReleaseExportId != null) {
      const current = releases.get(production._currentReleaseExportId)
      if (!current || current.productKind !== 'short-novel' || current._workExportId !== production._workExportId) {
        throw new Error('[deriveImport] v12 ShortNovelProduction 当前发布引用越界')
      }
    }
  }

  for (const release of releases.values()) {
    const work = works.get(release._workExportId)
    const expectedKind = release.productKind === 'short-novel' ? 'novel' : release.productKind
    if (!work || !['short-novel', 'screenplay', 'comic', 'motion-drama'].includes(release.productKind)
      || work.kind !== expectedKind
      || (release.productKind === 'short-novel' && work.novelProfile !== 'short' && ![...productions.values()].some(production => validConversion(production, work)))
      || release._worldExportId !== work._worldExportId
      || !Number.isInteger(release.version) || release.version < 1
      || !Number.isInteger(release.sourceRevision) || release.sourceRevision < 1
      || !/^[a-f0-9]{64}$/.test(String(release.contentHash ?? ''))) {
      throw new Error('[deriveImport] v12 CreationRelease 身份、owner、版本或 hash 无效')
    }
    const versionKey = `${release._workExportId}:${release.productKind}:${release.version}`
    if (releaseVersions.has(versionKey)) throw new Error('[deriveImport] v12 CreationRelease 版本重复')
    releaseVersions.add(versionKey)
    if (release._parentExportId != null) {
      const parent = releases.get(release._parentExportId)
      if (!parent || parent.productKind !== release.productKind || parent._workExportId !== release._workExportId || parent.version >= release.version) {
        throw new Error('[deriveImport] v12 CreationRelease 父版本引用无效')
      }
    }
    let manifest: Record<string, any>
    try {
      manifest = await parseAndVerifyCreationReleaseManifestV1({
        id: release._exportId + 1,
        projectId: 1,
        worldId: release._worldExportId + 1,
        workId: release._workExportId + 1,
        productKind: release.productKind,
        version: release.version,
        label: release.label,
        parentReleaseId: release._parentExportId == null ? null : release._parentExportId + 1,
        sourceRevision: release.sourceRevision,
        manifestJson: release.manifestJson,
        contentHash: release.contentHash,
        createdAt: release.createdAt,
      } as CreationReleaseV1, work.code)
    } catch (error) {
      throw new Error(`[deriveImport] v12 CreationRelease 校验失败：${error instanceof Error ? error.message : String(error)}`)
    }
    if (release.productKind === 'screenplay') {
      assertScreenplayReleaseManifestV1(manifest, work.code, release.sourceRevision)
      continue
    }
    if (release.productKind === 'comic') {
      assertComicReleaseManifestV1(manifest, work.code, release.sourceRevision)
      continue
    }
    if (release.productKind === 'motion-drama') {
      assertMotionDramaReleaseManifestV1(manifest, work.code)
      continue
    }
    if (release.productKind !== 'short-novel') {
      throw new Error(`[deriveImport] ${release.productKind} Release codec 尚未随对应产品启用`)
    }
    if (manifest.production?.revision !== release.sourceRevision) {
      throw new Error('[deriveImport] v12 CreationRelease manifest 身份或 hash 校验失败')
    }
  }
  const blobs = new Map(portableRows(value, 'mediaBlobObjects').map(row => [row._exportId, row]))
  const releaseAssetIdentity = new Set<string>()
  for (const asset of releaseAssets) {
    const release = releases.get(asset._releaseExportId); const blob = blobs.get(asset._blobObjectExportId)
    const identity = `${asset._releaseExportId}:${asset.assetKey}`
    if (!release || (release.productKind !== 'comic' && release.productKind !== 'motion-drama') || !blob || release._workExportId !== asset._workExportId || release._worldExportId !== asset._worldExportId || releaseAssetIdentity.has(identity)
      || asset.contentHash !== blob.contentHash || !/^[a-f0-9]{64}$/i.test(asset.contentHash) || typeof asset.assetKey !== 'string' || !asset.assetKey.trim()) {
      throw new Error('[deriveImport] v14 CreationReleaseAsset owner、Release 或 Blob 引用非法')
    }
    releaseAssetIdentity.add(identity)
  }
}

async function validateCurrentBackup(data: Record<string, unknown>): Promise<void> {
  if (data.version !== CURRENT_BACKUP_VERSION) {
    throw new Error(`[deriveImport] 只接受当前备份版本 v${CURRENT_BACKUP_VERSION}`)
  }
  const value = data as unknown as Record<string, any>
  for (const spec of PROJECT_TABLES) {
    if (!spec.exportable || !Array.isArray(value[spec.name])) continue
    const errors = inspectPortableTableStructure(spec, value[spec.name])
    if (errors.length) throw new Error(`[deriveImport] ${errors.join('；')}`)
  }
  if (!Array.isArray(value.worlds) || !value.worlds.length || !Array.isArray(value.works) || !value.works.length) {
    throw new Error('[deriveImport] 当前备份缺少 World/Work 根')
  }
  const worldIds = new Set(value.worlds.map((row: any) => row?._exportId))
  const workIds = new Set(value.works.map((row: any) => row?._exportId))
  const instanceIds = new Set((value.productRuntimeSessions ?? []).map((row: any) => row?._exportId))
  if (worldIds.size !== value.worlds.length || workIds.size !== value.works.length
    || [...worldIds].some(id => !Number.isInteger(id)) || [...workIds].some(id => !Number.isInteger(id))) {
    throw new Error('[deriveImport] World/Work 便携 ID 重复或无效')
  }
  const worldCodes = new Set<string>()
  for (const row of value.worlds as Array<Record<string, unknown>>) {
    if ((row.identityKind !== 'workspace-scope' && row.identityKind !== 'world-draft')
      || !isCurrentWorldCode(row.identityKind, row.code)
      || worldCodes.has(row.code)) {
      throw new Error('[deriveImport] World 身份或稳定编号无效')
    }
    worldCodes.add(row.code)
  }
  const ownership = value.ownership
  if (!ownership || !worldIds.has(ownership.worldExportId) || !workIds.has(ownership.workExportId)) {
    throw new Error('[deriveImport] active owner 指针缺失或越界')
  }
  const resourceUids = new Set<string>()
  for (const spec of PROJECT_TABLES) {
    if (!spec.exportable || !spec.resourceIdentity) continue
    const rows = value[spec.name]
    if (!Array.isArray(rows)) throw new Error(`[deriveImport] 当前备份缺少 ${spec.name}`)
    for (const row of rows) {
      const uid = row?.[spec.resourceIdentity.field]
      if (!isPortableResourceUidV1(uid, spec.resourceIdentity.resourceKind)) {
        throw new Error(`[deriveImport] ${spec.name}.${spec.resourceIdentity.field} 缺少当前资源身份`)
      }
      if (resourceUids.has(uid)) throw new Error(`[deriveImport] resource UID 重复：${uid}`)
      resourceUids.add(uid)
    }
  }
  const workCodes = new Set<string>()
  for (const row of value.works as Array<Record<string, unknown>>) {
    if (!isWorkCode(row.code) || workCodes.has(row.code)) throw new Error('[deriveImport] Work code 无效或重复')
    workCodes.add(row.code)
    try {
      assertStoredWorkClassification(row as any)
    } catch (error) {
      throw new Error(`[deriveImport] Work 分类非法：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  validateExtensionBackup(value)
  validateAdaptationBackup(value)
  validateScreenplayBackup(value)
  validateComicStoryboardBackup(value)
  validateComicMediaBackup(value)
  await validateMotionDramaBackup(value)
  await validateProductArchitectureBackup(value)
  await assertTtrpgNarrativeMemoryBackupV1(value)
  await (await import('../ttrpg/stage-opening-backup')).assertTtrpgStageOpeningBackupV1(value)
  await (await import('../ttrpg/open-release-continuation-backup')).assertTtrpgOpenContinuationBackupV1(value)
  if (PROJECT_TABLES.some(spec => spec.portableData?.kind === 'product-build-root-budget')) {
    const { verifyPortableProductBuildRootBudgetEvidenceV1 } = await import('../product-production/root-budget-evidence-portability')
    await verifyPortableProductBuildRootBudgetEvidenceV1(value as unknown as ProjectExportData)
  }
  await validateIndependentCreationBackup(value)
  await (await import('../work-cover/backup')).assertWorkCoverBackupV1(value)
  for (const spec of PROJECT_TABLES) {
    if (!spec.exportable || spec.name === 'projects' || spec.name === 'worlds' || spec.name === 'works') continue
    const rows = value[spec.name]
    if (!Array.isArray(rows)) continue
    for (const row of rows) {
      if (!row || typeof row !== 'object') throw new Error(`[deriveImport] ${spec.name} 包含非法记录`)
      spec.validateImportRow?.(row)
      if (spec.name === 'inspirationWorkspaces') {
        const config = parseInspirationPromptConfigV1(row.promptConfig)
        if (config) await verifyInspirationPromptConfigV1(config)
      }
      if ('worldId' in row || 'workId' in row) throw new Error(`[deriveImport] ${spec.name} 泄露本地主键 owner`)
      const shadow = readPortableOwnerShadowV1(spec, row)
      if (!shadow) continue
      const validIds = shadow.kind === 'world' ? worldIds : shadow.kind === 'work' ? workIds : instanceIds
      if (!validIds.has(shadow.exportId)) throw new Error(`[deriveImport] owner 越界:${spec.name}`)
    }
  }
}

async function validateMotionDramaBackup(value: Record<string, any>): Promise<void> {
  const tableNames = [
    'motionDramaProductions', 'motionDramaSeriesBibles', 'motionDramaEpisodes', 'motionDramaScriptScenes',
    'motionDramaAssetSubjects', 'motionDramaAssetVersions', 'motionDramaAssetBindings', 'motionDramaShots',
    'motionDramaShotReferences', 'motionDramaPromptOverrides', 'motionDramaPromptPacks', 'motionDramaReviewIssues',
  ] as const
  const rows = Object.fromEntries(tableNames.map(name => [name, portableRows(value, name)])) as Record<typeof tableNames[number], Record<string, any>[]>
  const adaptations = new Map<number, Record<string, any>>((value.adaptationProjects ?? []).filter((row: Record<string, any>) => row.medium === 'motion-drama').map((row: Record<string, any>) => [row._exportId, row]))
  const works = new Map<number, Record<string, any>>((value.works ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const releases = new Map<number, Record<string, any>>((value.creationReleases ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const blobs = new Map<number, Record<string, any>>((value.mediaBlobObjects ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const sourceKeys = new Map<string, Set<string>>()
  for (const row of value.adaptationSourceUnits as Record<string, any>[]) {
    const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    sourceKeys.set(group, new Set([...(sourceKeys.get(group) ?? []), row.sourceUnitKey]))
  }
  const assertOwner = (row: Record<string, any>, label: string) => {
    const root = adaptations.get(row._adaptationProjectExportId)
    if (!root || root._workExportId !== row._workExportId) throw new Error(`[deriveImport] v15 ${label} owner 或漫剧改编引用越界`)
    return root
  }
  const assertSources = (row: Record<string, any>, keys: string[], label: string) => {
    const valid = sourceKeys.get(`${row._adaptationProjectExportId}:${row.manifestVersion}`)
    if (!valid || !Array.isArray(keys) || !keys.length || keys.some(key => !valid.has(key))) throw new Error(`[deriveImport] v15 ${label} 冻结来源引用越界`)
  }
  const candidate = (row: Record<string, any>, fields: readonly string[]) => Object.fromEntries(fields.map(field => [field, row[field]]))
  const assetFields = ['stableKey', 'kind', 'label', 'identity', 'appearance', 'palette', 'materials', 'continuityLocks', 'prohibitedChanges', 'basePrompt', 'negativePrompt', 'referenceBrief', 'sourceUnitKeys'] as const
  const episodeFields = ['stableKey', 'episodeNumber', 'title', 'logline', 'synopsis', 'openingHook', 'beats', 'endHook', 'continuityIn', 'continuityOut', 'sourceUnitKeys'] as const
  const sceneFields = ['stableKey', 'episodeNumber', 'sceneNumber', 'order', 'heading', 'location', 'timeOfDay', 'dramaticPurpose', 'entryState', 'exitState', 'visibleAction', 'dialogue', 'narration', 'soundCues', 'emotionalTurn', 'estimatedSeconds', 'characterKeys', 'sourceUnitKeys'] as const
  const shotFields = ['stableKey', 'episodeNumber', 'sceneKey', 'shotNumber', 'order', 'narrativeFunction', 'targetSeconds', 'shotSize', 'cameraAngle', 'cameraMovement', 'composition', 'visibleAction', 'performance', 'lighting', 'transitionIn', 'transitionOut', 'dialogue', 'narration', 'soundPlan', 'subjectKeys', 'sourceUnitKeys', 'imagePrompt', 'negativeImagePrompt', 'firstFramePrompt', 'keyFramePrompt', 'lastFramePrompt', 'videoPrompt', 'negativeVideoPrompt'] as const
  const issueFields = ['stableKey', 'episodeNumber', 'sceneKey', 'shotKey', 'subjectKey', 'category', 'severity', 'evidence', 'problem', 'suggestion'] as const

  const productionByRoot = new Map<number, Record<string, any>>()
  for (const row of rows.motionDramaProductions) {
    const root = assertOwner(row, 'MotionDramaProduction')
    if (productionByRoot.has(row._adaptationProjectExportId) || row._worldExportId !== root._worldExportId || !Number.isInteger(row.revision) || row.revision < 1 || !Number.isInteger(row.currentEpisodeNumber) || row.currentEpisodeNumber < 1 || !['source', 'series-bible', 'asset-bible', 'episode-outline', 'script', 'storyboard', 'prompt-pack', 'review', 'release-ready', 'complete'].includes(row.phase)) throw new Error('[deriveImport] v15 MotionDramaProduction 身份或状态非法')
    if (row._currentReleaseExportId != null) {
      const release = releases.get(row._currentReleaseExportId)
      if (!release || release.productKind !== 'motion-drama' || release._workExportId !== row._workExportId) throw new Error('[deriveImport] v15 MotionDramaProduction 当前发布引用越界')
    }
    productionByRoot.set(row._adaptationProjectExportId, row)
  }
  for (const rootId of adaptations.keys()) if (!productionByRoot.has(rootId)) throw new Error('[deriveImport] v15 漫剧改编缺少唯一生产根')

  const bibleVersions = new Set<string>()
  for (const row of rows.motionDramaSeriesBibles) {
    const root = assertOwner(row, 'MotionDramaSeriesBible')
    assertMotionDramaSeriesBibleV1(row.bible)
    const identity = `${row._adaptationProjectExportId}:${row.version}`
    if (!Number.isInteger(row.version) || row.version < 1 || bibleVersions.has(identity) || row.sourceManifestVersion > root.activeSourceManifestVersion || await hashCanonicalValue(row.bible) !== row.contentHash) throw new Error('[deriveImport] v15 MotionDramaSeriesBible 版本、来源或 hash 非法')
    bibleVersions.add(identity)
  }
  for (const [rootId, production] of productionByRoot) if (production.activeSeriesBibleVersion != null && !bibleVersions.has(`${rootId}:${production.activeSeriesBibleVersion}`)) throw new Error('[deriveImport] v15 活动系列圣经版本不存在')

  const episodeKeys = new Set<string>(); const episodeNumbers = new Set<string>()
  for (const row of rows.motionDramaEpisodes) {
    const root = assertOwner(row, 'MotionDramaEpisode'); assertMotionDramaEpisodeCandidateV1(candidate(row, episodeFields))
    assertSources(row, [...row.sourceUnitKeys, ...row.beats.flatMap((beat: any) => beat.sourceUnitKeys)], 'MotionDramaEpisode')
    const stable = `${row._adaptationProjectExportId}:${row.stableKey}`; const numbered = `${row._adaptationProjectExportId}:${row.episodeNumber}`
    if (row.manifestVersion > root.activeSourceManifestVersion || row.authorStatus !== 'confirmed' || episodeKeys.has(stable) || episodeNumbers.has(numbered)) throw new Error('[deriveImport] v15 MotionDramaEpisode 身份、状态或版本非法')
    episodeKeys.add(stable); episodeNumbers.add(numbered)
  }

  const sceneKeys = new Set<string>(); const sceneNumbers = new Set<string>()
  for (const row of rows.motionDramaScriptScenes) {
    const root = assertOwner(row, 'MotionDramaScriptScene'); assertMotionDramaScriptSceneCandidateV1(candidate(row, sceneFields)); assertSources(row, row.sourceUnitKeys, 'MotionDramaScriptScene')
    const stable = `${row._adaptationProjectExportId}:${row.stableKey}`; const numbered = `${row._adaptationProjectExportId}:${row.episodeNumber}:${row.sceneNumber}`
    if (!episodeNumbers.has(`${row._adaptationProjectExportId}:${row.episodeNumber}`) || row.manifestVersion > root.activeSourceManifestVersion || row.authorStatus !== 'confirmed' || sceneKeys.has(stable) || sceneNumbers.has(numbered)) throw new Error('[deriveImport] v15 MotionDramaScriptScene 身份、状态或分集引用非法')
    sceneKeys.add(stable); sceneNumbers.add(numbered)
  }

  const subjectKeys = new Set<string>(); const subjectKinds = new Map<string, string>()
  for (const row of rows.motionDramaAssetSubjects) {
    const root = assertOwner(row, 'MotionDramaAssetSubject'); assertMotionDramaAssetSubjectCandidateV1(candidate(row, assetFields)); assertSources(row, row.sourceUnitKeys, 'MotionDramaAssetSubject')
    const identity = `${row._adaptationProjectExportId}:${row.stableKey}`
    if (row.manifestVersion > root.activeSourceManifestVersion || row.authorStatus !== 'confirmed' || subjectKeys.has(identity)) throw new Error('[deriveImport] v15 MotionDramaAssetSubject 身份、状态或版本非法')
    subjectKeys.add(identity); subjectKinds.set(identity, row.kind)
  }

  const versionIds = new Set<number>(); const versionKeys = new Set<string>(); const versionSubjects = new Map<string, string>()
  for (const row of rows.motionDramaAssetVersions) {
    assertOwner(row, 'MotionDramaAssetVersion')
    const identity = `${row._adaptationProjectExportId}:${row.stableKey}`
    if (!subjectKeys.has(`${row._adaptationProjectExportId}:${row.subjectKey}`) || versionKeys.has(identity) || !Number.isInteger(row.version) || row.version < 1 || !/^[a-f0-9]{64}$/i.test(row.contentHash) || !['prompt-only', 'author-upload', 'provider-generated'].includes(row.origin)) throw new Error('[deriveImport] v15 MotionDramaAssetVersion 身份或主体引用非法')
    if (row._blobObjectExportId == null) {
      if (row.origin !== 'prompt-only' || row.rights !== null) throw new Error('[deriveImport] v15 prompt-only 物料不得伪装真实参考素材')
    } else {
      const blob = blobs.get(row._blobObjectExportId)
      const kind = subjectKinds.get(`${row._adaptationProjectExportId}:${row.subjectKey}`)
      const expectedFamily = kind === 'voice' || kind === 'sound' ? 'audio/' : 'image/'
      if (!blob || blob.contentHash !== row.contentHash || !String(blob.mimeType).startsWith(expectedFamily)) throw new Error('[deriveImport] v15 MotionDramaAssetVersion Blob 引用或媒资类型非法')
      assertMediaRightsV1(row.rights)
    }
    versionIds.add(row._exportId); versionKeys.add(identity); versionSubjects.set(identity, row.subjectKey)
  }
  for (const subject of rows.motionDramaAssetSubjects) if (subject.selectedVersionKey != null) {
    const versionIdentity = `${subject._adaptationProjectExportId}:${subject.selectedVersionKey}`
    if (!versionKeys.has(versionIdentity) || versionSubjects.get(versionIdentity) !== subject.stableKey) throw new Error('[deriveImport] v15 物料所选版本不存在或属于其他主体')
  }

  const shotKeys = new Set<string>(); const shotOrders = new Set<string>()
  for (const row of rows.motionDramaShots) {
    const root = assertOwner(row, 'MotionDramaShot'); assertMotionDramaShotCandidateV1(candidate(row, shotFields)); assertSources(row, row.sourceUnitKeys, 'MotionDramaShot')
    const identity = `${row._adaptationProjectExportId}:${row.stableKey}`; const order = `${row._adaptationProjectExportId}:${row.episodeNumber}:${row.order}`
    if (!episodeNumbers.has(`${row._adaptationProjectExportId}:${row.episodeNumber}`) || !sceneKeys.has(`${row._adaptationProjectExportId}:${row.sceneKey}`) || row.subjectKeys.some((key: string) => !subjectKeys.has(`${row._adaptationProjectExportId}:${key}`)) || row.manifestVersion > root.activeSourceManifestVersion || row.authorStatus !== 'confirmed' || shotKeys.has(identity) || shotOrders.has(order)) throw new Error('[deriveImport] v15 MotionDramaShot 身份、场景、物料或顺序非法')
    shotKeys.add(identity); shotOrders.add(order)
  }

  const selectedReferenceRoles = new Set<string>()
  for (const row of rows.motionDramaShotReferences) {
    assertOwner(row, 'MotionDramaShotReference')
    if (!shotKeys.has(`${row._adaptationProjectExportId}:${row.shotKey}`) || !['character', 'costume', 'location', 'prop', 'style', 'voice', 'start-frame', 'key-frame', 'end-frame'].includes(row.role) || row._assetVersionExportId != null && !versionIds.has(row._assetVersionExportId) || row._blobObjectExportId != null && !blobs.has(row._blobObjectExportId)) throw new Error('[deriveImport] v15 MotionDramaShotReference 镜头、版本或 Blob 引用非法')
    if (row._blobObjectExportId != null) assertMediaRightsV1(row.rights)
    if (row.selected) {
      const identity = `${row._adaptationProjectExportId}:${row.shotKey}:${row.role}`
      if (selectedReferenceRoles.has(identity)) throw new Error('[deriveImport] v15 同一镜头角色存在多个已选参考')
      selectedReferenceRoles.add(identity)
    }
  }

  const overrideKeys = new Set<string>()
  for (const row of rows.motionDramaPromptOverrides) {
    const work = works.get(row._workExportId); const identity = `${row._workExportId}:${row.stage}:${row.scope}:${row.episodeNumber ?? 'all'}`
    if (!work || work.kind !== 'motion-drama' || !['series-bible', 'asset-bible', 'episode-outline', 'episode-script', 'shot-design', 'image-prompts', 'video-prompts', 'quality-review'].includes(row.stage) || !['work', 'episode'].includes(row.scope) || (row.scope === 'work') !== (row.episodeNumber == null) || typeof row.instruction !== 'string' || !row.instruction.trim() || overrideKeys.has(identity)) throw new Error('[deriveImport] v15 MotionDramaPromptOverride 作用域或身份非法')
    overrideKeys.add(identity)
  }

  const packIdentity = new Set<string>()
  for (const row of rows.motionDramaPromptPacks) {
    assertOwner(row, 'MotionDramaPromptPack')
    let manifest: Record<string, any>; try { manifest = JSON.parse(row.manifestJson) } catch { throw new Error('[deriveImport] v15 MotionDramaPromptPack manifest 不是 JSON') }
    assertMotionDramaPromptPackManifest(manifest)
    const identity = `${row._adaptationProjectExportId}:${row.episodeNumber}:${row.provider}:${row.version}`
    if (packIdentity.has(identity) || !episodeNumbers.has(`${row._adaptationProjectExportId}:${row.episodeNumber}`) || !['seedance', 'runway', 'ltx', 'generic'].includes(row.provider) || manifest.schema !== 'storyforge.motion-drama-prompt-pack' || ![1, 2].includes(manifest.version) || manifest.provider !== row.provider || manifest.episodeNumber !== row.episodeNumber || manifest.maturity !== row.maturity || await hashCanonicalValue(manifest) !== row.contentHash) throw new Error('[deriveImport] v15 MotionDramaPromptPack 身份、覆盖或 hash 非法')
    packIdentity.add(identity)
  }

  const issueKeys = new Set<string>()
  for (const row of rows.motionDramaReviewIssues) {
    const root = assertOwner(row, 'MotionDramaReviewIssue'); assertMotionDramaReviewIssueCandidateV1(candidate(row, issueFields))
    const identity = `${row._adaptationProjectExportId}:${row.manifestVersion}:${row.stableKey}`
    if (!episodeNumbers.has(`${row._adaptationProjectExportId}:${row.episodeNumber}`) || row.manifestVersion > root.activeSourceManifestVersion || !['open', 'resolved', 'dismissed'].includes(row.status) || row.sceneKey != null && !sceneKeys.has(`${row._adaptationProjectExportId}:${row.sceneKey}`) || row.shotKey != null && !shotKeys.has(`${row._adaptationProjectExportId}:${row.shotKey}`) || row.subjectKey != null && !subjectKeys.has(`${row._adaptationProjectExportId}:${row.subjectKey}`) || issueKeys.has(identity)) throw new Error('[deriveImport] v15 MotionDramaReviewIssue 身份、状态或定位引用非法')
    issueKeys.add(identity)
  }

  for (const row of rows.motionDramaAssetBindings) {
    assertOwner(row, 'MotionDramaAssetBinding')
    if (!episodeNumbers.has(`${row._adaptationProjectExportId}:${row.episodeNumber}`) || !subjectKeys.has(`${row._adaptationProjectExportId}:${row.subjectKey}`) || row.shotKey != null && !shotKeys.has(`${row._adaptationProjectExportId}:${row.shotKey}`) || row.assetVersionKey != null && !versionKeys.has(`${row._adaptationProjectExportId}:${row.assetVersionKey}`)) throw new Error('[deriveImport] v15 MotionDramaAssetBinding 语义引用越界')
  }
}

function validateAdaptationBackup(value: Record<string, any>): void {
  if (!Array.isArray(value.adaptationProjects) || !Array.isArray(value.adaptationSourceUnits)
    || !Array.isArray(value.adaptationSourceFacts) || !Array.isArray(value.adaptationCausalEdges)
    || !Array.isArray(value.adaptationDecisions)) {
    throw new Error('[deriveImport] v6 备份缺少改编必需表')
  }
  const works = new Map<number, Record<string, any>>((value.works ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const roots = new Map<number, Record<string, any>>()
  for (const row of value.adaptationProjects as Record<string, any>[]) {
    if (!Number.isInteger(row._exportId) || roots.has(row._exportId)) throw new Error('[deriveImport] v6 adaptationProject 便携 ID 重复或无效')
    const target = works.get(row._workExportId)
    const source = row._sourceWorkExportId == null ? null : works.get(row._sourceWorkExportId)
    if (!target || (row._sourceWorkExportId != null && !source)) throw new Error('[deriveImport] v6 改编 Work 引用越界')
    const root = {
      ...row,
      id: row._exportId,
      projectId: 1,
      worldId: row._worldExportId,
      workId: row._workExportId,
      sourceWorkId: row._sourceWorkExportId ?? null,
      sourceOutlineRootId: row._sourceOutlineRootExportId ?? null,
      sourceStartChapterId: row._sourceStartChapterExportId ?? null,
      sourceEndChapterId: row._sourceEndChapterExportId ?? null,
    } as AdaptationProject
    const targetWork = { ...target, id: row._workExportId, projectId: 1, worldId: row._worldExportId } as Work
    const sourceWork = source ? { ...source, id: row._sourceWorkExportId, projectId: 1, worldId: row._worldExportId } as Work : null
    try {
      assertAdaptationProjectInvariant(root, targetWork, sourceWork)
    } catch (error) {
      throw new Error(`[deriveImport] v6 改编根非法：${error instanceof Error ? error.message : String(error)}`)
    }
    roots.set(row._exportId, row)
  }
  const unique = new Set<string>()
  for (const row of value.adaptationSourceUnits as Record<string, any>[]) {
    if (!roots.has(row._adaptationProjectExportId)) throw new Error('[deriveImport] v6 来源单元 adaptation 引用越界')
    if (!Number.isInteger(row.manifestVersion) || row.manifestVersion <= 0 || !Number.isInteger(row.order) || row.order < 0) throw new Error('[deriveImport] v6 来源单元版本或顺序非法')
    if (!/^[a-f0-9]{64}$/i.test(row.contentHash) || typeof row.sourceUnitKey !== 'string' || !row.sourceUnitKey) throw new Error('[deriveImport] v6 来源单元 key/hash 非法')
    const identity = `${row._adaptationProjectExportId}:${row.manifestVersion}:${row.sourceUnitKey}`
    if (unique.has(identity)) throw new Error('[deriveImport] v6 来源单元 stable key 重复')
    unique.add(identity)
    if (row.sourceKind === 'work') {
      if (row._sourceOutlineExportId != null || row._sourceChapterExportId != null) throw new Error('[deriveImport] v6 work 来源单元引用组合非法')
    } else if (row.sourceKind === 'outline-node') {
      if (row._sourceChapterExportId != null) throw new Error('[deriveImport] v6 outline 来源单元引用组合非法')
    } else if (row.sourceKind === 'chapter') {
      if (row._sourceOutlineExportId != null) throw new Error('[deriveImport] v6 chapter 来源单元引用组合非法')
    } else {
      throw new Error('[deriveImport] v6 来源单元 kind 非法')
    }
  }
  for (const [rootId, root] of roots) {
    const activeUnits = (value.adaptationSourceUnits as Record<string, any>[]).filter(row => row._adaptationProjectExportId === rootId && row.manifestVersion === root.activeSourceManifestVersion)
    if (activeUnits.filter(row => row.sourceKind === 'work').length !== 1) throw new Error('[deriveImport] v6 活动 manifest 必须恰有一个 work 单元')
  }

  const unitsByRootVersion = new Map<string, Set<string>>()
  for (const unit of value.adaptationSourceUnits as Record<string, any>[]) {
    const groupKey = `${unit._adaptationProjectExportId}:${unit.manifestVersion}`
    const keys = unitsByRootVersion.get(groupKey) ?? new Set<string>()
    keys.add(unit.sourceUnitKey)
    unitsByRootVersion.set(groupKey, keys)
  }
  const factsByRootVersion = new Map<string, Map<string, Record<string, any>>>()
  const analysisIdentity = new Set<string>()
  for (const row of value.adaptationSourceFacts as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId)
    if (!root || row._workExportId !== root._workExportId) throw new Error('[deriveImport] v12 来源事实 owner 或 adaptation 引用越界')
    const groupKey = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    const identity = `${groupKey}:${row.stableKey}`
    if (analysisIdentity.has(`fact:${identity}`)) throw new Error('[deriveImport] v12 来源事实 stableKey 重复')
    const units = unitsByRootVersion.get(groupKey)
    if (!units || !Array.isArray(row.sourceUnitKeys) || row.sourceUnitKeys.some((key: string) => !units.has(key))) throw new Error('[deriveImport] v12 来源事实 sourceUnitKeys 越界')
    try {
      assertAdaptationSourceFactV1({
        id: row._exportId + 1, projectId: 1, workId: row._workExportId + 1, adaptationProjectId: row._adaptationProjectExportId + 1,
        manifestVersion: row.manifestVersion, stableKey: row.stableKey, kind: row.kind,
        statement: row.statement, subjectKeys: row.subjectKeys, sourceUnitKeys: row.sourceUnitKeys,
        confidence: row.confidence, authorStatus: row.authorStatus, createdAt: row.createdAt, updatedAt: row.updatedAt,
      })
    } catch (error) {
      throw new Error(`[deriveImport] v12 来源事实非法：${error instanceof Error ? error.message : String(error)}`)
    }
    analysisIdentity.add(`fact:${identity}`)
    const facts = factsByRootVersion.get(groupKey) ?? new Map<string, Record<string, any>>()
    facts.set(row.stableKey, row)
    factsByRootVersion.set(groupKey, facts)
  }
  for (const row of value.adaptationCausalEdges as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId)
    const groupKey = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    const facts = factsByRootVersion.get(groupKey)
    const units = unitsByRootVersion.get(groupKey)
    if (!root || row._workExportId !== root._workExportId || !facts
      || facts.get(row.fromFactKey)?.authorStatus !== 'confirmed'
      || facts.get(row.toFactKey)?.authorStatus !== 'confirmed') throw new Error('[deriveImport] v12 因果边 owner 或事实引用越界')
    if (!units || !Array.isArray(row.sourceUnitKeys) || row.sourceUnitKeys.some((key: string) => !units.has(key))) throw new Error('[deriveImport] v12 因果边 sourceUnitKeys 越界')
    const identity = `${groupKey}:${row.stableKey}`
    if (analysisIdentity.has(`edge:${identity}`)) throw new Error('[deriveImport] v12 因果边 stableKey 重复')
    try {
      assertAdaptationCausalEdgeV1({
        id: row._exportId + 1, projectId: 1, workId: row._workExportId + 1, adaptationProjectId: row._adaptationProjectExportId + 1,
        manifestVersion: row.manifestVersion, stableKey: row.stableKey, fromFactKey: row.fromFactKey,
        toFactKey: row.toFactKey, relation: row.relation, rationale: row.rationale,
        sourceUnitKeys: row.sourceUnitKeys, authorStatus: row.authorStatus, createdAt: row.createdAt, updatedAt: row.updatedAt,
      })
    } catch (error) {
      throw new Error(`[deriveImport] v12 因果边非法：${error instanceof Error ? error.message : String(error)}`)
    }
    analysisIdentity.add(`edge:${identity}`)
  }
  for (const row of value.adaptationDecisions as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId)
    const groupKey = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    const facts = factsByRootVersion.get(groupKey)
    if (!root || row._workExportId !== root._workExportId || !facts) throw new Error('[deriveImport] v12 改编决策 owner 或 adaptation 引用越界')
    if (!Array.isArray(row.sourceFactKeys) || row.sourceFactKeys.some((key: string) => facts.get(key)?.authorStatus !== 'confirmed')) throw new Error('[deriveImport] v12 改编决策来源事实越界')
    const identity = `${groupKey}:${row.stableKey}`
    if (analysisIdentity.has(`decision:${identity}`)) throw new Error('[deriveImport] v12 改编决策 stableKey 重复')
    try {
      assertAdaptationDecisionV1({
        id: row._exportId + 1, projectId: 1, workId: row._workExportId + 1, adaptationProjectId: row._adaptationProjectExportId + 1,
        manifestVersion: row.manifestVersion, stableKey: row.stableKey, action: row.action,
        sourceFactKeys: row.sourceFactKeys, targetKeys: row.targetKeys, rationale: row.rationale,
        authorStatus: row.authorStatus, createdAt: row.createdAt, updatedAt: row.updatedAt,
      })
    } catch (error) {
      throw new Error(`[deriveImport] v12 改编决策非法：${error instanceof Error ? error.message : String(error)}`)
    }
    analysisIdentity.add(`decision:${identity}`)
  }
}

function validateScreenplayBackup(value: Record<string, any>): void {
  if (!Array.isArray(value.screenplayScenes) || !Array.isArray(value.screenplayBeats)
    || !Array.isArray(value.screenplaySceneCards) || !Array.isArray(value.screenplayReviewIssues)) {
    throw new Error('[deriveImport] v13 备份缺少剧本生产表')
  }
  const roots = new Map<number, Record<string, any>>((value.adaptationProjects ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const units = new Map<number, Record<string, any>>((value.adaptationSourceUnits ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const unitKeysByRootVersion = new Map<string, Set<string>>()
  for (const unit of value.adaptationSourceUnits as Record<string, any>[]) {
    const group = `${unit._adaptationProjectExportId}:${unit.manifestVersion}`
    unitKeysByRootVersion.set(group, new Set([...(unitKeysByRootVersion.get(group) ?? []), unit.sourceUnitKey]))
  }
  const factKeysByRootVersion = new Map<string, Set<string>>()
  for (const fact of value.adaptationSourceFacts as Record<string, any>[]) if (fact.authorStatus === 'confirmed') {
    const group = `${fact._adaptationProjectExportId}:${fact.manifestVersion}`
    factKeysByRootVersion.set(group, new Set([...(factKeysByRootVersion.get(group) ?? []), fact.stableKey]))
  }
  const decisionKeysByRootVersion = new Map<string, Set<string>>()
  for (const decision of value.adaptationDecisions as Record<string, any>[]) if (decision.authorStatus === 'confirmed') {
    const group = `${decision._adaptationProjectExportId}:${decision.manifestVersion}`
    decisionKeysByRootVersion.set(group, new Set([...(decisionKeysByRootVersion.get(group) ?? []), decision.stableKey]))
  }
  const beatKeysByRootVersion = new Map<string, Set<string>>()
  const beatEpisode = new Map<string, number>()
  const beatIdentity = new Set<string>()
  for (const row of value.screenplayBeats as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId); const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    if (!root || root.medium !== 'screenplay' || row._workExportId !== root._workExportId || row.manifestVersion > root.activeSourceManifestVersion) throw new Error('[deriveImport] v13 Beat owner、媒介或版本越界')
    assertScreenplayBeatCandidateV1({ stableKey: row.stableKey, sectionKey: row.sectionKey, sectionTitle: row.sectionTitle, scope: row.scope, episodeNumber: row.episodeNumber, order: row.order, objective: row.objective, conflict: row.conflict, turn: row.turn, outcome: row.outcome, causalFactKeys: row.causalFactKeys, decisionKeys: row.decisionKeys, sourceUnitKeys: row.sourceUnitKeys, estimatedSeconds: row.estimatedSeconds })
    const identity = `${group}:${row.stableKey}`
    if (beatIdentity.has(identity) || row.sourceUnitKeys.some((key: string) => !unitKeysByRootVersion.get(group)?.has(key)) || row.causalFactKeys.some((key: string) => !factKeysByRootVersion.get(group)?.has(key)) || row.decisionKeys.some((key: string) => !decisionKeysByRootVersion.get(group)?.has(key))) throw new Error('[deriveImport] v13 Beat stableKey 或证据引用非法')
    beatIdentity.add(identity); beatKeysByRootVersion.set(group, new Set([...(beatKeysByRootVersion.get(group) ?? []), row.stableKey])); beatEpisode.set(identity, row.episodeNumber)
  }
  const cardIdentity = new Set<string>(); const cardNumbers = new Set<string>()
  for (const row of value.screenplaySceneCards as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId); const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    if (!root || root.medium !== 'screenplay' || row._workExportId !== root._workExportId) throw new Error('[deriveImport] v13 Scene Card owner 或媒介越界')
    assertScreenplaySceneCardCandidateV1({ stableKey: row.stableKey, beatKey: row.beatKey, episodeNumber: row.episodeNumber, sceneNumber: row.sceneNumber, order: row.order, purpose: row.purpose, conflict: row.conflict, entryState: row.entryState, exitState: row.exitState, visibleAction: row.visibleAction, informationReveal: row.informationReveal, sourceUnitKeys: row.sourceUnitKeys, estimatedSeconds: row.estimatedSeconds })
    const identity = `${group}:${row.stableKey}`; const number = `${row._adaptationProjectExportId}:${row.episodeNumber}:${row.sceneNumber}`
    if (cardIdentity.has(identity) || cardNumbers.has(number) || !beatKeysByRootVersion.get(group)?.has(row.beatKey) || beatEpisode.get(`${group}:${row.beatKey}`) !== row.episodeNumber || row.sourceUnitKeys.some((key: string) => !unitKeysByRootVersion.get(group)?.has(key))) throw new Error('[deriveImport] v13 Scene Card 身份、Beat 或来源引用非法')
    cardIdentity.add(identity); cardNumbers.add(number)
  }
  const characterCount = Array.isArray(value.characters) ? value.characters.length : 0
  const ids = new Set<number>()
  const stable = new Set<string>()
  const episodeNumbers = new Set<string>()
  const orders = new Set<string>()
  for (const row of value.screenplayScenes as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId)
    if (!root || root.medium !== 'screenplay' || row._workExportId !== root._workExportId) throw new Error('[deriveImport] v7 剧本场景 owner 或媒介越界')
    if (!Number.isInteger(row._exportId) || ids.has(row._exportId)) throw new Error('[deriveImport] v7 剧本场景便携 ID 重复或无效')
    ids.add(row._exportId)
    const stableIdentity = `${row._adaptationProjectExportId}:${row.stableKey}`
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(row.stableKey) || stable.has(stableIdentity)) throw new Error('[deriveImport] v7 剧本场景 stableKey 非法或重复')
    stable.add(stableIdentity)
    if (!Number.isInteger(row.episodeNumber) || row.episodeNumber < 1 || !Number.isInteger(row.sceneNumber) || row.sceneNumber < 1 || !Number.isInteger(row.order) || row.order < 0) throw new Error('[deriveImport] v7 剧本场景编号非法')
    const numberIdentity = `${row._adaptationProjectExportId}:${row.episodeNumber}:${row.sceneNumber}`
    const orderIdentity = `${row._adaptationProjectExportId}:${row.order}`
    if (episodeNumbers.has(numberIdentity) || orders.has(orderIdentity)) throw new Error('[deriveImport] v7 剧本场景编号或顺序重复')
    episodeNumbers.add(numberIdentity); orders.add(orderIdentity)
    const spec = root.targetSpec as AdaptationProject['targetSpec']
    if (spec.format === 'film' && row.episodeNumber !== 1) throw new Error('[deriveImport] v7 电影场景集号必须为 1')
    if ('episodeCount' in spec && spec.episodeCount != null && row.episodeNumber > spec.episodeCount) throw new Error('[deriveImport] v7 剧本场景集号越界')
    if (!['INT', 'EXT', 'INT_EXT'].includes(row.intExt) || typeof row.location !== 'string' || !row.location.trim() || typeof row.timeOfDay !== 'string' || !row.timeOfDay.trim()) throw new Error('[deriveImport] v7 剧本场景标题非法')
    if (!Number.isFinite(row.estimatedSeconds) || row.estimatedSeconds <= 0 || !Number.isInteger(row.sourceReviewManifestVersion) || row.sourceReviewManifestVersion < 1) throw new Error('[deriveImport] v7 剧本时长或来源版本非法')
    if (!Array.isArray(row._sourceUnitExportIds) || !row._sourceUnitExportIds.length || new Set(row._sourceUnitExportIds).size !== row._sourceUnitExportIds.length) throw new Error('[deriveImport] v7 剧本来源证据非法')
    for (const unitId of row._sourceUnitExportIds) {
      const unit = units.get(unitId)
      if (!unit || unit._adaptationProjectExportId !== row._adaptationProjectExportId || unit.manifestVersion !== row.sourceReviewManifestVersion) throw new Error('[deriveImport] v7 剧本来源单元越界')
    }
    if (!Array.isArray(row.blocks) || !validateScreenplayBlocksV1(row.blocks as ScreenplayBlock[]).valid) throw new Error('[deriveImport] v7 剧本块非法')
    if (!Array.isArray(row._blockCharacterExportIds) || row._blockCharacterExportIds.length !== row.blocks.length) throw new Error('[deriveImport] v7 剧本角色影子映射非法')
    row._blockCharacterExportIds.forEach((id: unknown, index: number) => {
      if (id != null && (!Number.isInteger(id) || (id as number) < 0 || (id as number) >= characterCount)) throw new Error('[deriveImport] v7 剧本角色引用越界')
      const block = row.blocks[index]
      if (block?.characterId != null) throw new Error('[deriveImport] v7 剧本块泄露本地角色 ID')
    })
    const section = root.plan?.sections?.find((item: Record<string, unknown>) => item.stableKey === row.planSectionKey)
    if (!section || root.planSourceManifestVersion !== root.activeSourceManifestVersion) throw new Error('[deriveImport] v7 剧本场景计划引用无效')
  }
  const reviewIdentity = new Set<string>()
  for (const row of value.screenplayReviewIssues as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId); const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    const scene = (value.screenplayScenes as Record<string, any>[]).find(item => item._adaptationProjectExportId === row._adaptationProjectExportId && item.stableKey === row.sceneKey)
    if (!root || root.medium !== 'screenplay' || row._workExportId !== root._workExportId || !scene) throw new Error('[deriveImport] v13 Review Issue owner 或场景越界')
    assertScreenplayReviewIssueCandidateV1({ stableKey: row.stableKey, category: row.category, severity: row.severity, sceneKey: row.sceneKey, blockId: row.blockId, evidence: row.evidence, problem: row.problem, suggestion: row.suggestion, sourceUnitKeys: row.sourceUnitKeys })
    const identity = `${group}:${row.stableKey}`
    if (reviewIdentity.has(identity) || !['open', 'resolved', 'dismissed'].includes(row.status) || !Number.isInteger(row.reviewedSceneRevision) || row.reviewedSceneRevision < 1 || row.sourceUnitKeys.some((key: string) => !unitKeysByRootVersion.get(group)?.has(key)) || (row.blockId && !scene.blocks.some((block: Record<string, unknown>) => block.id === row.blockId))) throw new Error('[deriveImport] v13 Review Issue 身份、版本或证据非法')
    reviewIdentity.add(identity)
  }
}

function validateComicStoryboardBackup(value: Record<string, any>): void {
  if (!Array.isArray(value.comicPages) || !Array.isArray(value.comicPanels) || !Array.isArray(value.comicVisualSubjects)
    || !Array.isArray(value.comicScriptBeats) || !Array.isArray(value.comicPagePlans) || !Array.isArray(value.comicReviewIssues)) throw new Error('[deriveImport] v14 备份缺少漫画专业生产表')
  const roots = new Map<number, Record<string, any>>((value.adaptationProjects ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const units = new Map<number, Record<string, any>>((value.adaptationSourceUnits ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const unitKeysByRootVersion = new Map<string, Set<string>>(); for (const unit of value.adaptationSourceUnits as Record<string, any>[]) { const group = `${unit._adaptationProjectExportId}:${unit.manifestVersion}`; unitKeysByRootVersion.set(group, new Set([...(unitKeysByRootVersion.get(group) ?? []), unit.sourceUnitKey])) }
  const factKeysByRootVersion = new Map<string, Set<string>>(); for (const row of value.adaptationSourceFacts as Record<string, any>[]) if (row.authorStatus === 'confirmed') { const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`; factKeysByRootVersion.set(group, new Set([...(factKeysByRootVersion.get(group) ?? []), row.stableKey])) }
  const decisionKeysByRootVersion = new Map<string, Set<string>>(); for (const row of value.adaptationDecisions as Record<string, any>[]) if (row.authorStatus === 'confirmed') { const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`; decisionKeysByRootVersion.set(group, new Set([...(decisionKeysByRootVersion.get(group) ?? []), row.stableKey])) }
  const beatKeysByRootVersion = new Map<string, Set<string>>(); const beatIdentity = new Set<string>()
  for (const row of value.comicScriptBeats as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId); const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    if (!root || root.medium !== 'comic' || row._workExportId !== root._workExportId) throw new Error('[deriveImport] v14 ComicScriptBeat owner 或媒介越界')
    assertComicScriptBeatCandidateV1({ stableKey: row.stableKey, sectionKey: row.sectionKey, chapterNumber: row.chapterNumber, order: row.order, narrativeFunction: row.narrativeFunction, visualAction: row.visualAction, dialogueIntent: row.dialogueIntent, emotion: row.emotion, causalFactKeys: row.causalFactKeys, decisionKeys: row.decisionKeys, sourceUnitKeys: row.sourceUnitKeys, estimatedPanels: row.estimatedPanels })
    const identity = `${group}:${row.stableKey}`; if (beatIdentity.has(identity) || row.sourceUnitKeys.some((key: string) => !unitKeysByRootVersion.get(group)?.has(key)) || row.causalFactKeys.some((key: string) => !factKeysByRootVersion.get(group)?.has(key)) || row.decisionKeys.some((key: string) => !decisionKeysByRootVersion.get(group)?.has(key))) throw new Error('[deriveImport] v14 ComicScriptBeat 身份或引用非法')
    beatIdentity.add(identity); beatKeysByRootVersion.set(group, new Set([...(beatKeysByRootVersion.get(group) ?? []), row.stableKey]))
  }
  const pagePlanKeys = new Set<string>()
  for (const row of value.comicPagePlans as Record<string, any>[]) {
    const root = roots.get(row._adaptationProjectExportId); const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`
    if (!root || root.medium !== 'comic' || row._workExportId !== root._workExportId) throw new Error('[deriveImport] v14 ComicPagePlan owner 或媒介越界')
    assertComicPagePlanCandidateV1({ stableKey: row.stableKey, chapterNumber: row.chapterNumber, pageNumber: row.pageNumber, order: row.order, goal: row.goal, beatKeys: row.beatKeys, endReveal: row.endReveal, pageTurn: row.pageTurn, expectedPanelCount: row.expectedPanelCount, textBudget: row.textBudget })
    const identity = `${group}:${row.stableKey}`; if (pagePlanKeys.has(identity) || row.beatKeys.some((key: string) => !beatKeysByRootVersion.get(group)?.has(key))) throw new Error('[deriveImport] v14 ComicPagePlan 身份或 Beat 引用非法'); pagePlanKeys.add(identity)
  }
  const pages = new Map<number, Record<string, any>>()
  const stablePages = new Set<string>(); const pageOrders = new Set<string>()
  for (const page of value.comicPages as Record<string, any>[]) {
    const root = roots.get(page._adaptationProjectExportId)
    if (!root || root.medium !== 'comic' || page._workExportId !== root._workExportId || !Number.isInteger(page._exportId) || pages.has(page._exportId)) throw new Error('[deriveImport] v8 漫画页面 owner 或便携 ID 非法')
    if (!/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(page.stableKey) || stablePages.has(`${page._workExportId}:${page.stableKey}`) || !Number.isInteger(page.order) || page.order < 0 || pageOrders.has(`${page._adaptationProjectExportId}:${page.order}`)) throw new Error('[deriveImport] v8 漫画页面 stableKey 或顺序非法')
    if (!Number.isInteger(page.chapterNumber) || page.chapterNumber < 1 || page.chapterNumber > root.targetSpec.chapterCount || typeof page.allowPanelOverlap !== 'boolean' || typeof page.summary !== 'string' || (page.pagePlanKey != null && !pagePlanKeys.has(`${page._adaptationProjectExportId}:${root.activeSourceManifestVersion}:${page.pagePlanKey}`))) throw new Error('[deriveImport] v14 漫画页面内容或 PagePlan 引用非法')
    pages.set(page._exportId, page); stablePages.add(`${page._workExportId}:${page.stableKey}`); pageOrders.add(`${page._adaptationProjectExportId}:${page.order}`)
  }
  const stablePanels = new Set<string>(); const panelsByPage = new Map<number, Record<string, any>[]>()
  for (const panel of value.comicPanels as Record<string, any>[]) {
    const page = pages.get(panel._pageExportId); const root = page ? roots.get(page._adaptationProjectExportId) : null
    if (!page || !root || panel._workExportId !== page._workExportId || !/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(panel.stableKey) || stablePanels.has(`${panel._workExportId}:${panel.stableKey}`)) throw new Error('[deriveImport] v8 漫画格 owner 或 stableKey 非法')
    assertNormalizedFrameV1(panel.frame, `导入格 ${panel.stableKey}`, 0.04)
    if (!Number.isInteger(panel.order) || panel.order < 0 || !Number.isInteger(panel.sourceReviewManifestVersion) || panel.sourceReviewManifestVersion !== root.activeSourceManifestVersion || !Array.isArray(panel._sourceUnitExportIds) || !panel._sourceUnitExportIds.length || new Set(panel._sourceUnitExportIds).size !== panel._sourceUnitExportIds.length) throw new Error('[deriveImport] v8 漫画格顺序或来源版本非法')
    for (const unitId of panel._sourceUnitExportIds) {
      const unit = units.get(unitId)
      if (!unit || unit._adaptationProjectExportId !== page._adaptationProjectExportId || unit.manifestVersion !== panel.sourceReviewManifestVersion) throw new Error('[deriveImport] v8 漫画格来源单元越界')
    }
    assertComicLetteringV1(panel.lettering as ComicLetteringItemV1[])
    if (!Array.isArray(panel.continuityRefs) || typeof panel.action !== 'string' || !panel.action.trim() || typeof panel.visualPrompt !== 'string' || typeof panel.negativePrompt !== 'string') throw new Error('[deriveImport] v8 漫画格内容非法')
    stablePanels.add(`${panel._workExportId}:${panel.stableKey}`)
    const siblings = panelsByPage.get(panel._pageExportId) ?? []; siblings.push(panel); panelsByPage.set(panel._pageExportId, siblings)
  }
  for (const [pageId, panels] of panelsByPage) {
    const page = pages.get(pageId)!
    const sorted = [...panels].sort((left, right) => left.order - right.order)
    if (sorted.some((panel, index) => panel.order !== index)) throw new Error('[deriveImport] v8 漫画格顺序必须连续')
    if (!page.allowPanelOverlap) for (let left = 0; left < sorted.length; left++) for (let right = left + 1; right < sorted.length; right++) if (framesOverlap(sorted[left].frame, sorted[right].frame)) throw new Error('[deriveImport] v8 漫画格非法重叠')
  }
  const characterCount = Array.isArray(value.characters) ? value.characters.length : 0
  const subjectKeys = new Set<string>()
  for (const subject of value.comicVisualSubjects as Record<string, any>[]) {
    const root = roots.get(subject._adaptationProjectExportId)
    if (!root || root.medium !== 'comic' || subject._workExportId !== root._workExportId || !/^[a-z0-9][a-z0-9._-]{0,95}$/i.test(subject.stableKey) || subjectKeys.has(`${subject._workExportId}:${subject.stableKey}`)) throw new Error('[deriveImport] v8 视觉条目 owner 或 stableKey 非法')
    if (subject._characterExportId != null && (!Number.isInteger(subject._characterExportId) || subject._characterExportId < 0 || subject._characterExportId >= characterCount)) throw new Error('[deriveImport] v8 视觉条目角色引用越界')
    if (subject.characterId != null || !Array.isArray(subject._sourceUnitExportIds) || !subject._sourceUnitExportIds.length) throw new Error('[deriveImport] v8 视觉条目泄露本地 ID 或缺来源')
    if (subject.kind === 'character' ? subject.locationRefKey != null : subject.kind === 'location' ? subject._characterExportId != null : (subject._characterExportId != null || subject.locationRefKey != null)) throw new Error('[deriveImport] v8 视觉条目 kind/ref 组合非法')
    subjectKeys.add(`${subject._workExportId}:${subject.stableKey}`)
  }
  for (const panel of value.comicPanels as Record<string, any>[]) for (const ref of panel.continuityRefs) if (!subjectKeys.has(`${panel._workExportId}:${ref.subjectKey}`)) throw new Error('[deriveImport] v8 漫画格连续性引用不存在')
  const reviewKeys = new Set<string>(); for (const row of value.comicReviewIssues as Record<string, any>[]) { const root = roots.get(row._adaptationProjectExportId); const group = `${row._adaptationProjectExportId}:${row.manifestVersion}`; const identity = `${group}:${row.stableKey}`; if (!root || root.medium !== 'comic' || row._workExportId !== root._workExportId || reviewKeys.has(identity)) throw new Error('[deriveImport] v14 ComicReviewIssue owner 或身份非法'); assertComicReviewIssueCandidateV1({ stableKey: row.stableKey, category: row.category, severity: row.severity, pageKey: row.pageKey, panelKey: row.panelKey, subjectKey: row.subjectKey, assetKey: row.assetKey, evidence: row.evidence, problem: row.problem, suggestion: row.suggestion, sourceUnitKeys: row.sourceUnitKeys }); if (!['open', 'resolved', 'dismissed'].includes(row.status) || row.sourceUnitKeys.some((key: string) => !unitKeysByRootVersion.get(group)?.has(key))) throw new Error('[deriveImport] v14 ComicReviewIssue 状态或来源非法'); reviewKeys.add(identity) }
}

function validateComicMediaBackup(value: Record<string, any>): void {
  if (!Array.isArray(value.comicMediaAssets) || !Array.isArray(value.mediaBlobObjects)) throw new Error('[deriveImport] v9 备份缺少漫画媒体或共享 Blob 表')
  const blobs = new Map<number, Record<string, any>>()
  for (const blob of value.mediaBlobObjects as Record<string, any>[]) {
    // mediaBlobObjects is product-neutral. Comic validation may constrain the
    // subset it references to image media, but must not reject valid audio,
    // fonts or other upper-product objects stored in the same shared table.
    if (!Number.isInteger(blob._exportId) || blobs.has(blob._exportId)
      || !/^[a-f0-9]{64}$/.test(blob.contentHash)
      || typeof blob.mimeType !== 'string' || !blob.mimeType.trim()
      || !Number.isInteger(blob.byteSize) || blob.byteSize < 1
      || typeof blob.data !== 'string') {
      throw new Error('[deriveImport] v9 Blob 元数据或便携内容非法')
    }
    blobs.set(blob._exportId, blob)
  }
  const panels = new Map<number, Record<string, any>>((value.comicPanels ?? []).map((row: Record<string, any>) => [row._exportId, row]))
  const subjects = new Map<string, Record<string, any>>((value.comicVisualSubjects ?? []).map((row: Record<string, any>) => [`${row._workExportId}:${row.stableKey}`, row]))
  const assets = new Map<string, Record<string, any>>()
  for (const row of value.comicMediaAssets as Record<string, any>[]) {
    const key = `${row._workExportId}:${row.stableKey}`
    const blob = blobs.get(row._blobObjectExportId)
    if (assets.has(key) || !blob) throw new Error('[deriveImport] v9 asset stableKey 重复或 Blob 引用越界')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.mimeType)
      || !Number.isInteger(blob.width) || blob.width < 1
      || !Number.isInteger(blob.height) || blob.height < 1) {
      throw new Error('[deriveImport] v9 漫画 asset 必须引用带尺寸的图片 Blob')
    }
    assertComicMediaAssetV1({ ...row, projectId: 1, workId: row._workExportId, adaptationProjectId: row._adaptationProjectExportId, panelId: row._panelExportId ?? null, blobObjectId: row._blobObjectExportId } as ComicMediaAsset)
    if (row.role === 'panel-render' && (!panels.has(row._panelExportId) || panels.get(row._panelExportId)!._workExportId !== row._workExportId)) throw new Error('[deriveImport] v9 panel-render owner 越界')
    if (row.role !== 'panel-render' && !subjects.has(`${row._workExportId}:${row.subjectKey}`)) throw new Error('[deriveImport] v9 subject asset owner 越界')
    assets.set(key, row)
  }
  for (const panel of value.comicPanels as Record<string, any>[]) if (panel.selectedMediaAssetKey) {
    const asset = assets.get(`${panel._workExportId}:${panel.selectedMediaAssetKey}`)
    if (!asset || asset.role !== 'panel-render' || asset._panelExportId !== panel._exportId) throw new Error('[deriveImport] v9 格所选 asset 不匹配')
  }
  for (const subject of value.comicVisualSubjects as Record<string, any>[]) if (subject.selectedMediaAssetKey) {
    const asset = assets.get(`${subject._workExportId}:${subject.selectedMediaAssetKey}`)
    if (!asset || asset.subjectKey !== subject.stableKey) throw new Error('[deriveImport] v9 视觉条目所选 asset 不匹配')
  }
  for (const [key, asset] of assets) for (const reference of asset.referenceAssetKeys ?? []) if (reference === asset.stableKey || !assets.has(`${asset._workExportId}:${reference}`)) throw new Error(`[deriveImport] v9 asset 参考引用非法：${key}`)
  const visiting = new Set<string>(); const visited = new Set<string>()
  const visit = (key: string) => {
    if (visiting.has(key)) throw new Error(`[deriveImport] v9 asset 参考引用形成环：${key}`)
    if (visited.has(key)) return
    const asset = assets.get(key)
    if (!asset) throw new Error(`[deriveImport] v9 asset 参考引用缺失：${key}`)
    visiting.add(key)
    for (const reference of asset.referenceAssetKeys ?? []) visit(`${asset._workExportId}:${reference}`)
    visiting.delete(key); visited.add(key)
  }
  assets.forEach((_asset, key) => visit(key))
}

function restoreCurrentOwner(
  spec: TableSpec,
  obj: Record<string, any>,
  newIdMaps: Map<string, Map<number, number>>,
): void {
  const shadow = readPortableOwnerShadowV1(spec, obj)
  delete obj._worldOwnerExportId
  delete obj._workOwnerExportId
  delete obj._instanceOwnerExportId
  if (!shadow) return
  const ownerMap = newIdMaps.get(shadow.kind === 'world' ? 'worlds' : shadow.kind === 'work' ? 'works' : 'productRuntimeSessions')
  const mapped = ownerMap?.get(shadow.exportId)
  if (mapped == null) throw new Error(`[deriveImport] owner 无法重映射:${spec.name}`)
  if (obj[shadow.field] != null && obj[shadow.field] !== mapped) {
    throw new Error(`[deriveImport] owner 与外键冲突:${spec.name}.${shadow.field}`)
  }
  obj[shadow.field] = mapped
  const locator = spec.domainOwner?.locator
  if (locator?.kind === 'exclusive-fields') {
    obj[shadow.kind === 'world' ? locator.workField : locator.worldField] = null
  } else if (locator?.kind === 'exclusive-work-instance') {
    for (const field of [locator.workField, locator.instanceField, locator.worldField]) {
      if (field && field !== shadow.field && (field !== locator.worldField || Object.prototype.hasOwnProperty.call(obj, field))) obj[field] = null
    }
  }
}

/**
 * 表级拓扑排序：被 remapVia 指向的表通常必须先导入。注册表显式标记
 * deferred 的可空反向外键可先落 null，再由 deferredForeignKeys 在所有
 * 映射可用后回填，用于表达 Character ↔ Chapter 等合法双向可空引用。
 */
function deriveImportOrder(specs: TableSpec[]): TableSpec[] {
  const done = new Set<string>()
  const order: TableSpec[] = []
  // World/Work are ownership roots and must materialize before any
  // domain-owned row. Optional reverse references (for example Work -> active
  // character plan) are patched after all tables have been imported.
  for (const rootName of ['worlds', 'works']) {
    const root = specs.find(spec => spec.name === rootName)
    if (root) {
      order.push(root)
      done.add(root.name)
    }
  }
  let guard = 0
  while (order.length < specs.length) {
    if (guard++ > specs.length + 2) throw new Error('[deriveImport] 表依赖存在环,无法拓扑排序')
    for (const spec of specs) {
      if (done.has(spec.name)) continue
      const fieldDeps = (spec.exportRemap ?? [])
        .filter(rm => !rm.selfTree
          && rm.remapVia !== spec.name
          && rm.deferred !== true
          && rm.deferImport !== true)
        .map(rm => rm.remapVia)
      const refDeps = (spec.exportRefRemap ?? [])
        // JSON locators are restored in a second pass when their target table
        // is a forward reference. This is required for legitimate proof cycles
        // such as ProductBuild ledger -> AgentRun -> ProductBuild.
        .flatMap(ref => ref.kind === 'json-id-paths' || ref.kind === 'narrative-source-refs-v1' || ref.remapVia === spec.name
          ? [] : [ref.remapVia])
      const ownerDeps = spec.domainOwner?.locator?.kind === 'field'
        ? [spec.domainOwner.locator.owner === 'world' ? 'worlds' : spec.domainOwner.locator.owner === 'work' ? 'works' : null]
        : spec.domainOwner?.locator?.kind === 'exclusive-fields' ? ['worlds', 'works']
          : spec.domainOwner?.locator?.kind === 'exclusive-work-instance' ? ['works', 'productRuntimeSessions', ...(spec.domainOwner.locator.worldField ? ['worlds'] : [])] : []
      const portableDeps = spec.portableData?.kind === 'agent-run-root'
        ? spec.portableData.dependencies
        : []
      const deps = [...new Set([...fieldDeps, ...refDeps, ...ownerDeps, ...portableDeps].filter((d): d is string => !!d && d !== spec.name))]
      if (deps.every(d => done.has(d))) {
        order.push(spec)
        done.add(spec.name)
      }
    }
  }
  return order
}

function patchSelfIdPaths(obj: Record<string, any>, paths: string[], newId: number): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  for (const path of paths) {
    const [root, ...rest] = path.split('.')
    if (!root || rest.length === 0 || obj[root] == null || typeof obj[root] !== 'object') continue
    // 导入输入本就是 JSON 契约，按 JSON 语义深拷贝可避免修改原始备份对象。
    const rootCopy = JSON.parse(JSON.stringify(obj[root]))
    let cursor: Record<string, any> = rootCopy
    for (const part of rest.slice(0, -1)) {
      if (cursor[part] == null || typeof cursor[part] !== 'object') cursor[part] = {}
      cursor = cursor[part]
    }
    cursor[rest[rest.length - 1]] = newId
    patch[root] = rootCopy
  }
  return patch
}

function restorePortableBinaryBlob(value: unknown, label: string): ArrayBuffer {
  if (value instanceof ArrayBuffer) return value
  if (typeof value !== 'string') throw new Error(`[deriveImport] ${label} 缺少便携二进制`)
  const match = /^data:([^;,]+)?;base64,([A-Za-z0-9+/=]*)$/.exec(value)
  if (!match) throw new Error(`[deriveImport] ${label} 不是合法 data URL`)
  let binary: string
  try { binary = atob(match[2]) } catch { throw new Error(`[deriveImport] ${label} base64 无效`) }
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes.buffer
}

async function restorePortableSharedMediaObject(
  spec: TableSpec,
  row: Record<string, any>,
): Promise<void> {
  const portable = spec.portableData
  if (portable?.kind !== 'shared-media-object') return
  if (row[portable.stateField] !== 'ready') {
    throw new Error(`[deriveImport] ${spec.name} 只接受 ready 共享媒资`)
  }
  const data = restorePortableBinaryBlob(row[portable.dataField], `${spec.name}.${portable.dataField}`)
  if (row[portable.sizeField] !== data.byteLength) {
    throw new Error(`[deriveImport] ${spec.name} 二进制大小与记录不一致`)
  }
  const mimeType = row[portable.mimeField]
  if (typeof mimeType !== 'string' || !mimeType.trim()) {
    throw new Error(`[deriveImport] ${spec.name} 缺少 MIME 类型`)
  }
  const digest = await Dexie.waitFor(crypto.subtle.digest('SHA-256', data))
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  if (row[portable.hashField] !== hash) {
    throw new Error(`[deriveImport] ${spec.name} 二进制哈希与记录不一致`)
  }
  row[portable.dataField] = data
  row[portable.backendField] = 'indexeddb'
  row[portable.stateField] = 'ready'
  row[portable.pathField] = null
  row[portable.leaseOwnerField] = null
  row[portable.leaseExpiresAtField] = null
  row[portable.lastVerifiedAtField] = Date.now()
}

/**
 * 派生导入:把 ProjectExportData 写成一个新项目,返回新项目 id。
 * 与手写 importProjectJSON 行为一致(往返完整性由 R-export-fullcoverage 锁死)。
 */
export async function deriveImportProjectJSON(input: unknown, options: ProjectImportOptionsV1 = {}): Promise<number> {
  // Direct callers receive the same immutable input boundary as the facade.
  input = structuredClone(input)
  const destinationWorkspaceUid = options.destinationWorkspaceUid
  if (destinationWorkspaceUid !== undefined && !isWorkspaceUid(destinationWorkspaceUid)) {
    throw new Error('[deriveImport] 目标 workspaceUid 无效')
  }
  const finalizeInTransaction = options.finalizeInTransaction
  const detachedChapters: BackupReferenceIssue[] = []
  const normalized = normalizeProjectBackup(input, detachedChapters)
  if (!normalized.project) throw new Error('无效的导出文件格式')
  await validateCurrentBackup(normalized)
  const revisionOrigins = PROJECT_TABLES.some(spec => spec.portableData?.kind === 'world-revision-origin')
    ? await (await import('../world-engine/publication-origin')).preparePortableWorldRevisionOriginsV1(normalized)
    : new Map()
  if (PROJECT_TABLES.some(spec => spec.portableData?.kind === 'world-source-receipt')) {
    const { assertWorldSourceReceiptRowsV1 } = await import('../world-engine/source-receipt')
    const portable = normalized
    await assertWorldSourceReceiptRowsV1(new Map(PROJECT_TABLES.filter(spec => spec.exportable)
      .map(spec => [spec.name, (Array.isArray(portable[spec.name]) ? portable[spec.name] : []) as Record<string, unknown>[]])), 'portable')
  }
  await assertNarrativeLineageRowsV1(new Map([
    ['worlds', normalized.worlds as Record<string, unknown>[]],
    ['worldDerivations', normalized.worldDerivations as Record<string, unknown>[]],
  ]), 'portable')
  // Only after all current-contract, raw-wire and lineage validation does the
  // detached normalized structure become the current import DTO.
  const data = normalized as unknown as ProjectExportData
  const sourceVersion = (input as { version: number }).version
  const referenceReview = reviewPortableLocalReferencesV1(data as unknown as Record<string, unknown>)
  referenceReview.issues.push(...detachedChapters)
  const sourceDigest = referenceReview.issues.length > 0 ? await sha256PortableText(JSON.stringify(input)) : null
  const now = Date.now()
  const specs = PROJECT_TABLES.filter(s => s.exportable && s.name !== 'projects')
  const order = deriveImportOrder(specs)
  const projectSpec = PROJECT_TABLES.find(spec => spec.name === 'projects')
  if (!projectSpec) throw new Error('[deriveImport] PROJECT_TABLES 缺少 projects 根表')
  const { retireKnownHistoryDataV1 } = await import('../../stores/retired-history-cleanup')

  const importedProjectId = await db.transaction('rw', transactionTablesFor('importProject'), async () => {
    const projectData = data.project as unknown as Record<string, unknown>
    const pendingProjectRefs = new Map<string, number | null>()
    for (const rm of projectSpec.exportRemap ?? []) {
      const exportValue = projectData[rm.exportAs]
      pendingProjectRefs.set(rm.field, typeof exportValue === 'number' ? exportValue : null)
    }
    const requestedWorkspaceUid = projectData.workspaceUid
    const workspaceUidCollision = isWorkspaceUid(requestedWorkspaceUid)
      ? await db.projects.where('workspaceUid').equals(requestedWorkspaceUid).first()
      : null
    if (!isWorkspaceUid(requestedWorkspaceUid)) throw new Error('[deriveImport] workspaceUid 无效')
    if (destinationWorkspaceUid && (destinationWorkspaceUid === requestedWorkspaceUid
      || await db.projects.where('workspaceUid').equals(destinationWorkspaceUid).first())) {
      throw new Error('[deriveImport] 目标 workspaceUid 已被使用')
    }
    const newProjectId = await db.projects.add({
      workspaceUid: destinationWorkspaceUid ?? (workspaceUidCollision ? generateWorkspaceUid() : requestedWorkspaceUid),
      workspacePurpose: projectData.workspacePurpose,
      name: `${data.project.name}（导入）`,
      enableMultiWorld: projectData.enableMultiWorld,
      productPlatformOptIns: projectData.productPlatformOptIns,
      activeWorldId: null,
      activeWorkId: null,
      createdAt: now,
      updatedAt: now,
    } as any) as number

    const newIdMaps = new Map<string, Map<number, number>>()
    const deferredForeignKeys: Array<{ table: any; id: number; field: string; target: string; exportId: number; mustResolve?: true }> = []
    const deferredNarrativeRefs: Array<{
      table: TableSpec['table']; id: number
      remap: Extract<ExportRefRemap, { kind: 'narrative-source-refs-v1' }>
      value: unknown
    }> = []
    const deferredJsonIdPaths: Array<{
      table: any
      tableName: string
      id: number
      remap: JsonIdPathsExportRefRemapV1
      portableRefs: unknown
    }> = []

    for (const spec of order) {
      const rows: any[] = (data as any)[spec.name]
      if (!Array.isArray(rows)) throw new Error(`[deriveImport] 当前备份缺少 ${spec.name}`)
      // Preflight validated every parent chain. Retain the portable row order when
      // allocating local IDs. Reordering several valid roots changes the next
      // export's coordinates and every registered reference to those rows.
      const newIdMap = new Map<number, number>()
      const pendingRefRemap: Array<{ newId: number; stashed: Record<string, any> }> = []
      const pendingRunContracts: Array<{ id: number; contractJson: unknown; contractHash: unknown }> = []

      let exportIndex = -1
      for (const row of rows) {
        exportIndex++
        const obj: any = { ...row, ...referenceReview.patches.get(spec.name)?.get(exportIndex) }
        const exportId = obj._exportId
        delete obj._exportId

        // 外键:_exportAs → 真实 db id
        let dropRow = false
        let hasUnmappedKnowledgeRef = false
        let hasUnmappedTemporalSourceRef = false
        let hasUnmappedCultivationProgressRef = false
        const rowDeferredForeignKeys: Array<{ field: string; target: string; exportId: number; mustResolve?: true }> = []
        for (const rm of spec.exportRemap ?? []) {
          const exportVal = obj[rm.exportAs]
          delete obj[rm.exportAs]
          if (rm.when && obj[rm.when.field] !== rm.when.equals) {
            obj[rm.field] = null
            continue
          }
          let mappedId: number | null = null
          if (exportVal == null && rm.requiredOnImport)
            throw new Error(`[deriveImport] 缺失必填外键:${spec.name}.${rm.exportAs}`)
          if (exportVal != null) {
            const m = rm.selfTree ? newIdMap : newIdMaps.get(rm.remapVia)
            const got = m?.get(exportVal)
            if (got == null) {
              const forwardTreeParent = rm.selfTree && spec.tree?.parentField === rm.field
              if (forwardTreeParent) {
                // The complete tree was validated above. Resolve a later
                // parent in the same native transaction, never as a null root.
                rowDeferredForeignKeys.push({ field: rm.field, target: spec.name, exportId: exportVal, mustResolve: true })
              } else {
                if (spec.name === 'knowledgeLedger') hasUnmappedKnowledgeRef = true
                if (spec.name === 'cultivationProgress') hasUnmappedCultivationProgressRef = true
                if (spec.name === 'temporalFacts' && rm.field.startsWith('source')) {
                  hasUnmappedTemporalSourceRef = true
                }
                if (rm.onUnmapped === 'drop') { dropRow = true; break }
                if (rm.onUnmapped === 'require' || rm.requiredOnImport) {
                  throw new Error(`[deriveImport] 缺失必填外键映射:${spec.name}.${rm.field}=${exportVal}`)
                }
                if (!rm.selfTree) {
                  rowDeferredForeignKeys.push({ field: rm.field, target: rm.remapVia, exportId: exportVal })
                }
              }
            }
            mappedId = got ?? null
          }
          obj[rm.field] = mappedId
        }
        if (dropRow) continue
        restoreCurrentOwner(spec, obj, newIdMaps)
        if (spec.name === 'extensionProfiles') obj.enabled = false
        if (spec.name.startsWith('extension')) {
          const extensionOwner = obj.worldId != null ? await db.worlds.get(obj.worldId) : await db.works.get(obj.workId)
          if (!extensionOwner) throw new Error('插件数据缺少作用域根')
          obj.ownerKey = `${obj.worldId != null ? 'world' : 'work'}:${extensionOwner.code}`
          if (spec.name === 'extensionRecords') {
            if (obj.chapterId != null) {
              const referenced = await db.chapters.get(obj.chapterId) as unknown as { workId: number } | undefined
              if (!referenced || referenced.workId !== obj.workId) throw new Error('插件章节引用跨作品')
            }
            if (obj.historyEventId != null) {
              const referenced = await db.historicalTimelineEvents.get(obj.historyEventId) as unknown as { worldId: number } | undefined
              if (!referenced || referenced.worldId !== obj.worldId) throw new Error('插件历史引用跨世界')
            }
          }
        }
        if (spec.name === 'knowledgeLedger' && hasUnmappedKnowledgeRef && obj.status !== 'rejected') {
          obj.status = 'source-missing'
        }
        if (spec.name === 'cultivationProgress' && hasUnmappedCultivationProgressRef) {
          obj.status = 'source-missing'
        }
        if (spec.name === 'temporalFacts' && hasUnmappedTemporalSourceRef
          && obj.status !== 'rejected' && obj.status !== 'superseded') {
          obj.status = 'source-missing'
        }
        if (spec.name === 'temporalFacts' && obj.sourceType === 'setting' && obj.sourceFingerprint
          && obj.sourceWorldviewId == null && obj.sourcePowerSystemId == null
          && obj.sourceCultivationSystemId == null
          && obj.sourceStoryCoreId == null && obj.sourceCharacterId == null
          && obj.status !== 'rejected' && obj.status !== 'superseded') {
          obj.status = 'source-missing'
        }
        if (spec.name === 'productRuntimeCheckpoints') {
          // The only supported legacy checkpoint form omitted purpose entirely.
          // Persist its explicit current equivalent after strict backup validation.
          if (obj.purpose === undefined) obj.purpose = 'manual'
          if (obj.subjectKey === undefined) obj.subjectKey = null
        }

        if (spec.owner === 'project') obj.projectId = newProjectId
        if (spec.portableData?.kind === 'work-cover-draft') obj.pendingAdoptionJson = null
        if (spec.portableData?.kind === 'world-revision-origin') {
          const origin = revisionOrigins.get(exportId)
          if (origin) obj.publicationOrigin = origin
        }
        if (spec.portableData?.kind === 'exact-run-artifact') {
          await Dexie.waitFor(assertAgentRunArtifactRecordIntegrityV1(obj))
        }
        if (spec.portableData?.kind === 'shared-media-object') {
          await restorePortableSharedMediaObject(spec, obj)
        }
        if (spec.name === 'characters' && !isCompleteCharacterAxes(obj)) {
          throw new Error(`[deriveImport] 角色「${String(obj.name ?? '')}」缺少当前三轴分类`)
        }

        // JSON 引用字段(portals)先剥离,待全表映射建好后两阶段回填
        let stashed: Record<string, any> | null = null
        if ((spec.exportRefRemap ?? []).length > 0) {
          stashed = {}
          for (const rr of spec.exportRefRemap!) {
            if (rr.kind === 'portals') {
              stashed[rr.field] = obj[rr.field]
              delete obj[rr.field]
            } else {
              stashed[rr.exportAs] = obj[rr.exportAs]
              delete obj[rr.exportAs]
            }
          }
        }

        const newId = await (db as any)[spec.name].add(obj) as number
        if (spec.portableData?.kind === 'agent-run-root') {
          pendingRunContracts.push({ id: newId, contractJson: obj[spec.portableData.contractField],
            contractHash: obj[spec.portableData.contractHashField] })
        }
        for (const deferred of rowDeferredForeignKeys) {
          deferredForeignKeys.push({ table: (db as any)[spec.name], id: newId, ...deferred })
        }
        if (spec.selfIdPaths?.length) {
          const selfPatch = patchSelfIdPaths(obj, spec.selfIdPaths, newId)
          if (Object.keys(selfPatch).length > 0) {
            await (db as any)[spec.name].update(newId, selfPatch)
          }
        }
        const key = spec.exportIdField ? exportId : exportIndex
        if (key != null) newIdMap.set(key, newId)
        if (stashed) pendingRefRemap.push({ newId, stashed })
      }

      if (spec.portableData?.kind === 'agent-run-root') {
        // Rebind only after this table's complete ID map exists, including a
        // parent appearing later in the portable array. Nothing commits until
        // the original contract/hash verifier and ledger finalizer succeed.
        const contractIdMaps = new Map(newIdMaps)
        contractIdMaps.set(spec.name, newIdMap)
        for (const pending of pendingRunContracts) {
          const rebound = await Dexie.waitFor(rebindPortableAgentRunContractV1({
            contractJson: pending.contractJson, contractHash: pending.contractHash,
            projectId: newProjectId, idMaps: contractIdMaps,
          }))
          await (db as any)[spec.name].update(pending.id, {
            [spec.portableData.contractField]: rebound.contractJson,
            [spec.portableData.contractHashField]: rebound.contractHash,
          })
        }
      }

      // 两阶段:JSON 引用重映射(portals 自引用,需本表 newIdMap 已全)
      for (const rr of spec.exportRefRemap ?? []) {
        if (rr.kind === 'narrative-source-refs-v1') {
          // Always wait for every table. An event may reference several target
          // kinds, including a forward event or a chapter referring back to it.
          for (const pending of pendingRefRemap) {
            const value = pending.stashed[rr.exportAs]
            if (value !== undefined) deferredNarrativeRefs.push({ table: spec.table, id: pending.newId, remap: rr, value })
          }
        } else if (rr.kind === 'portals') {
          const refMap = rr.remapVia === spec.name ? newIdMap : (newIdMaps.get(rr.remapVia) ?? newIdMap)
          for (const p of pendingRefRemap) {
            const remapped = remapWorldPortalTargets(p.stashed[rr.field], (exportId: number) => refMap.get(exportId))
            // Import reconstructs the same formal record under new local IDs;
            // reference remapping must not manufacture a new author edit time.
            if (remapped) await (db as any)[spec.name].update(p.newId, { [rr.field]: remapped })
          }
        } else {
          const refMap = newIdMaps.get(rr.remapVia)
          if (!refMap) {
            if (rr.kind === 'json-id-paths') {
              for (const pending of pendingRefRemap) {
                const portableRefs = pending.stashed[rr.exportAs]
                if (portableRefs == null) continue
                deferredJsonIdPaths.push({
                  table: (db as any)[spec.name],
                  tableName: spec.name,
                  id: pending.newId,
                  remap: rr,
                  portableRefs,
                })
              }
            }
            continue
          }
          for (const pending of pendingRefRemap) {
            const portableRefs = pending.stashed[rr.exportAs]
            if (portableRefs == null) continue
            const patch = rr.kind === 'id-array'
              ? remapPortableIdArray(
                  portableRefs,
                  refMap,
                  rr.storage === 'json-string',
                  rr.onUnmapped === 'require',
                  `${spec.name}.${rr.field}`,
                )
              : rr.kind === 'scene-character-ids'
                ? await remapSceneCharacterIndexes((db as any)[spec.name], pending.newId, rr.field, portableRefs, refMap)
                : rr.kind === 'object-array-id'
                  ? await remapObjectArrayIdIndexes(
                    (db as any)[spec.name],
                    pending.newId,
                    rr.field,
                    portableRefs,
                    refMap,
                    rr.itemField,
                    rr.storage === 'json-string',
                  )
                  : remapPortableJsonIdPaths(
                    portableRefs,
                    rr.paths,
                    refMap,
                    rr.onUnmapped ?? 'null',
                    `${spec.name}.${rr.field}`,
                    rr.keyedMaps,
                  )
            if (patch !== undefined) {
              await (db as any)[spec.name].update(pending.newId, { [rr.field]: patch })
            }
          }
        }
      }

      newIdMaps.set(spec.name, newIdMap)
    }

    for (const deferred of deferredNarrativeRefs) {
      const value = remapNarrativeDomainFieldV1(deferred.remap.field, deferred.value, 'import', newIdMaps)
      await deferred.table.update(deferred.id, { [deferred.remap.field]: value })
    }
    for (const deferred of deferredForeignKeys) {
      const mapped = newIdMaps.get(deferred.target)?.get(deferred.exportId)
      if (mapped == null && deferred.mustResolve) {
        throw new Error(`[deriveImport] 缺失树父引用映射:${deferred.target}.${deferred.field}=${deferred.exportId}`)
      }
      if (mapped != null) await deferred.table.update(deferred.id, { [deferred.field]: mapped })
    }
    for (const deferred of deferredJsonIdPaths) {
      const refMap = newIdMaps.get(deferred.remap.remapVia)
      if (!refMap) {
        throw new Error(`[deriveImport] ${deferred.tableName}.${deferred.remap.field} 缺少引用表映射`)
      }
      const patch = remapPortableJsonIdPaths(
        deferred.portableRefs,
        deferred.remap.paths,
        refMap,
        deferred.remap.onUnmapped ?? 'null',
        `${deferred.tableName}.${deferred.remap.field}`,
        deferred.remap.keyedMaps,
      )
      if (patch !== undefined) {
        await deferred.table.update(deferred.id, { [deferred.remap.field]: patch })
      }
    }

    const projectPatch: Record<string, number | null> = {}
    for (const rm of projectSpec.exportRemap ?? []) {
      const exportValue = pendingProjectRefs.get(rm.field)
      projectPatch[rm.field] = exportValue == null
        ? null
        : (newIdMaps.get(rm.remapVia)?.get(exportValue) ?? null)
    }
    const activeWorld = projectPatch.activeWorldId == null ? null : await db.worlds.get(projectPatch.activeWorldId)
    const activeWork = projectPatch.activeWorkId == null ? null : await db.works.get(projectPatch.activeWorkId)
    if (!activeWorld || !activeWork || activeWorld.projectId !== newProjectId ||
      activeWork.projectId !== newProjectId || activeWork.worldId !== activeWorld.id)
      throw new Error('[deriveImport] 恢复后的 active Work / World 根不一致。')
    await db.projects.update(newProjectId, projectPatch as any)

    if (sourceDigest != null) {
      const content = [
        BACKUP_REFERENCE_REVIEW_TITLE,
        `已通过备份校验 · 来源 v${sourceVersion} · 解析后 JSON SHA-256：${sourceDigest}`,
        '以下原值仅供人工核对。新库位置是恢复时的定位记录。',
        ...referenceReview.issues.map(issue => {
          const restoredId = newIdMaps.get(issue.table)?.get(issue.rowKey)
          const { table, rowIndex, rowKey, resourceUid, path, value, reason, sampleId } = issue
          return JSON.stringify({ 来源表: table, 原行序号: rowIndex, 便携行键: rowKey, 资源UID: resourceUid,
            字段: path, 原值: value, 样本ID: sampleId, 原因: reason,
            恢复时新库位置: restoredId == null ? null : `${table}#${restoredId}` })
        }),
      ].join('\n')
      await db.notes.add(stampNewRecord({ projectId: newProjectId, worldId: activeWorld.id!, workId: activeWork.id! },
        'notes', { projectId: newProjectId, content, color: 'yellow', pinned: true, createdAt: now, updatedAt: now },
        { owner: 'work' }))
    }

    const agentRunIds = [...(newIdMaps.get('agentRuns')?.values() ?? [])]
    if (agentRunIds.length > 0) {
      await finalizeImportedAgentRunLedgersV1({
        projectId: newProjectId,
        runIds: agentRunIds,
        idMaps: newIdMaps,
      })
    }

    await retireKnownHistoryDataV1(newProjectId)
    for (const spec of PROJECT_TABLES.filter(spec => spec.portableData?.kind === 'work-cover-draft')) {
      for (const row of await spec.table.where('projectId').equals(newProjectId).toArray()) {
        await spec.table.update(row.id, { briefHash: await Dexie.waitFor(hashCanonicalValue(JSON.parse(row.briefJson))) })
      }
    }
    if (finalizeInTransaction) await Dexie.Promise.resolve(finalizeInTransaction(newProjectId))
    return newProjectId
  })
  return importedProjectId
}

function remapPortableJsonIdPaths(
  value: unknown,
  paths: readonly string[],
  idMap: Map<number, number>,
  onUnmapped: 'require' | 'require-if-present' | 'null',
  label: string,
  keyedMaps?: readonly { path: string; keyFields: readonly string[]; separator: string }[],
): string | null | undefined {
  if (value == null) return value === null ? null : undefined
  let parsed: unknown
  try { parsed = typeof value === 'string' ? JSON.parse(value) : structuredClone(value) } catch {
    throw new Error(`[deriveImport] ${label} 不是合法便携 JSON`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`[deriveImport] ${label} 必须是 JSON 对象`)
  }
  for (const path of paths) {
    const parts = path.split('.').filter(Boolean)
    const field = parts[parts.length - 1]
    if (!field) continue
    const owners: Array<Record<string, unknown>> = []
    const visit = (value: unknown, index: number): void => {
      if (!value || typeof value !== 'object') {
        if (onUnmapped === 'require') throw new Error(`[deriveImport] ${label}.${path} 缺失`)
        return
      }
      const part = parts[index]
      if (Array.isArray(value)) {
        if (part === '*') {
          for (const child of value) visit(child, index + 1)
          return
        }
        if (onUnmapped === 'require') throw new Error(`[deriveImport] ${label}.${path} 缺失`)
        return
      }
      const owner = value as Record<string, unknown>
      if (index >= parts.length - 1) {
        owners.push(owner)
        return
      }
      if (part === '*') {
        for (const child of Object.values(owner)) visit(child, index + 1)
        return
      }
      if (!(part in owner)) {
        if (onUnmapped === 'require') throw new Error(`[deriveImport] ${label}.${path} 缺失`)
        return
      }
      visit(owner[part], index + 1)
    }
    visit(parsed, 0)
    for (const owner of owners) {
      if (!(field in owner)) {
        if (onUnmapped === 'require') throw new Error(`[deriveImport] ${label}.${path} 缺失`)
        if (onUnmapped === 'require-if-present') continue
      }
      const portableId = owner[field]
      if (portableId == null) {
        if (onUnmapped !== 'null') {
          throw new Error(`[deriveImport] ${label}.${path} 缺少本地映射`)
        }
        owner[field] = null
        continue
      }
      const localId = typeof portableId === 'number' ? idMap.get(portableId) : undefined
      if (localId == null && onUnmapped !== 'null') {
        throw new Error(`[deriveImport] ${label}.${path} 缺少本地映射`)
      }
      owner[field] = localId ?? null
    }
  }
  for (const keyed of keyedMaps ?? []) {
    const parts = keyed.path.split('.').filter(Boolean)
    let owner = parsed as Record<string, unknown>
    let missing = false
    for (const part of parts.slice(0, -1)) {
      const child = owner[part]
      if (!child || typeof child !== 'object' || Array.isArray(child)) {
        if (onUnmapped === 'require-if-present') {
          missing = true
          break
        }
        throw new Error(`[deriveImport] ${label}.${keyed.path} keyed map 缺失`)
      }
      owner = child as Record<string, unknown>
    }
    if (missing) continue
    const field = parts[parts.length - 1]
    if (field && !(field in owner) && onUnmapped === 'require-if-present') continue
    const current = field ? owner[field] : undefined
    if (!field || !current || typeof current !== 'object' || Array.isArray(current)) {
      throw new Error(`[deriveImport] ${label}.${keyed.path} keyed map 无效`)
    }
    const rebuilt: Record<string, unknown> = {}
    for (const value of Object.values(current as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(`[deriveImport] ${label}.${keyed.path} keyed map value 无效`)
      }
      const row = value as Record<string, unknown>
      const values = keyed.keyFields.map(key => row[key])
      if (values.some(candidate => typeof candidate !== 'string' && typeof candidate !== 'number')) {
        throw new Error(`[deriveImport] ${label}.${keyed.path} keyed map identity 无效`)
      }
      const key = values.map(String).join(keyed.separator)
      if (!key || key in rebuilt) {
        throw new Error(`[deriveImport] ${label}.${keyed.path} keyed map identity 重复`)
      }
      rebuilt[key] = value
    }
    owner[field] = rebuilt
  }
  return JSON.stringify(parsed)
}

function remapPortableIdArray(
  value: unknown,
  idMap: Map<number, number>,
  stringify: boolean,
  required = false,
  label = 'id-array',
): number[] | string {
  if (!Array.isArray(value)) {
    if (required) throw new Error(`[deriveImport] ${label} 必须是便携 ID 数组`)
    return stringify ? '[]' : []
  }
  const candidates = value.map(index => typeof index === 'number' ? idMap.get(index) : undefined)
  if (required && candidates.some(id => id == null)) {
    throw new Error(`[deriveImport] ${label} 缺少必填本地映射`)
  }
  const mapped = candidates.filter((id): id is number => id != null)
  return stringify ? JSON.stringify(mapped) : mapped
}

async function remapSceneCharacterIndexes(
  table: any,
  rowId: number,
  field: string,
  portableRefs: unknown,
  idMap: Map<number, number>,
): Promise<unknown[] | undefined> {
  if (!Array.isArray(portableRefs)) return undefined
  const row = await table.get(rowId)
  const scenes = row?.[field]
  if (!Array.isArray(scenes)) return undefined
  return scenes.map((scene: unknown, sceneIndex: number) => {
    if (!scene || typeof scene !== 'object') return scene
    const indexes = portableRefs[sceneIndex]
    const characterIds = Array.isArray(indexes)
      ? indexes.map(index => typeof index === 'number' ? idMap.get(index) : undefined).filter((id): id is number => id != null)
      : []
    return { ...(scene as Record<string, unknown>), characterIds }
  })
}

async function remapObjectArrayIdIndexes(
  table: any,
  rowId: number,
  field: string,
  portableRefs: unknown,
  idMap: Map<number, number>,
  itemField: string,
  stringify: boolean,
): Promise<Array<Record<string, unknown>> | string | undefined> {
  if (!Array.isArray(portableRefs)) return undefined
  const row = await table.get(rowId)
  let parsed: unknown = row?.[field]
  if (typeof parsed === 'string') {
    try { parsed = JSON.parse(parsed) } catch { return undefined }
  }
  if (!Array.isArray(parsed)) return undefined
  const items = parsed.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item
    const exportIndex = portableRefs[index]
    if (!(itemField in item) && exportIndex == null) return item
    return {
      ...(item as Record<string, unknown>),
      [itemField]: typeof exportIndex === 'number' ? (idMap.get(exportIndex) ?? null) : null,
    }
  })
  return stringify ? JSON.stringify(items) : items as Array<Record<string, unknown>>
}
