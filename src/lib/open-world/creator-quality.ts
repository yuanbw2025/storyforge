import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { getLang, type LangCode } from '../../i18n'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertTextOpenWorldProductionNewWorkV1 } from './source-admission'
import { db } from '../db/schema'
import { readMediaBlobObjectData } from '../product-production/media-blob-store'
import {
  inspectTextOpenWorldVisualConsistencyV1,
  parseTextOpenWorldVisualReviewEvidenceV1,
  TEXT_OPEN_WORLD_VISUAL_REVIEW_GATE_V1,
  TEXT_OPEN_WORLD_VISUAL_REVIEW_POLICY_V1,
  type TextOpenWorldVisualDecisionV1,
  type TextOpenWorldVisualReviewAssetV1,
  type TextOpenWorldVisualReviewEvidenceV1,
} from './creator-visual-review-contract'
import { resolveRequestConfig } from '../ai/client'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../ai/config-readiness'
import { useAIConfigStore } from '../../stores/ai-config'
import type {
  ProductBuildArtifactRecordV1,
  ProductBuildCompatibilityReportV1,
  ProductBuildQualityReportV1,
  ProductBuildRecordV1,
  ProductProductionBriefRecordV1,
  ProductProductionCommandRecordV1,
  ProductProductionRecordV1,
  ProductQualityGateReceiptRecordV1,
  ProductQualityGateReceiptStatusV1,
  ProductRuntimeEvent,
  ProductRuntimePackageV1,
  ProductRuntimeSession,
  TextOpenWorldContentBudgetV1,
  TextOpenWorldDirectorDecksV1,
  TextOpenWorldMainlineThreadV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldRegionNarrativePacksV1,
  TextOpenWorldSceneScriptsV1,
  TextOpenWorldSemanticReviewV1,
  TextOpenWorldSignificantThreadsV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { readAcceptedBuildArtifacts } from '../product-production/artifact-store'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { parseProductBuildQualityReportV1 } from '../product-production/adoption'
import { createProductBuildCompatibilityReportV1 } from '../product-production/compatibility'
import { parseProductRuntimePackageV1 } from '../product-production/runtime-package'
import {
  canonicalProductProductionJsonV2,
  hashProductProductionValueV2,
  isSha256Hash,
} from '../product-production/hash'
import {
  parseProductQualityGateReceiptV1,
  type ProductQualityGateCommitAuthorityV1,
  type ProductQualityGateReceiptV1,
} from '../product-production/quality-receipts'
import {
  readProductRuntimeState,
  readProductRuntimeStateVersion,
  verifyProductRuntimeCheckpoint,
} from './runtime-api'
import {
  inspectTextOpenWorldCheckpointV1,
  inspectTextOpenWorldRuntimeHeadV1,
} from './checkpoints'
import { readTextOpenWorldArtifactGovernanceV1 } from './creator-artifact-governance'
import { assertTextOpenWorldCreatorDraftForNewWorkV1, readTextOpenWorldCreatorDerivedBuildAuthorityV1 } from './creator-derived-authority'
import {
  assertTextOpenWorldCalibrationLineageUnchangedV1,
  readTextOpenWorldCalibrationLineageV1,
  textOpenWorldCalibrationLineageChecksV1,
  textOpenWorldCalibrationProofTablesV1,
} from './creator-calibration-usage'
import {
  buildTextOpenWorldCreatorCalibrationContextV1,
  hashTextOpenWorldCreatorCalibrationReviewInputV1,
  calibrationPromptLocaleV1,
  projectTextOpenWorldContentDurationV1,
  projectTextOpenWorldTemplateDifferentiationV1,
  runTextOpenWorldCreatorIndependentCalibrationReviewV1,
  TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1,
  type TextOpenWorldCreatorCalibrationReviewContextV1,
} from './creator-quality-calibration'
import {
  TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1,
  TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_HARD_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1,
  TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1,
  TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1,
  TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_SEMANTIC_GATE_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_UPDATE_VERIFICATION_GATE_ID_V1,
  parseTextOpenWorldCreatorCalibrationEvidence,
  parseTextOpenWorldCreatorGrayboxEvidenceV1,
  parseTextOpenWorldCreatorFullPlaytestEvidenceV1,
  parseTextOpenWorldCreatorHardGateEvidenceV1,
  parseTextOpenWorldCreatorIssueEvidenceV1,
  parseTextOpenWorldCreatorIssueWaiverEvidenceV1,
  parseTextOpenWorldCreatorReleaseQualityEvidenceV1,
  parseTextOpenWorldCreatorSemanticDecisionEvidenceV1,
  parseTextOpenWorldCreatorUpdateVerificationEvidenceV1,
  type TextOpenWorldCreatorBuildBindingV1,
  type TextOpenWorldCreatorCalibrationEvidence,
  type TextOpenWorldCreatorCalibrationReadinessV1,
  type TextOpenWorldCreatorGrayboxEnvironmentV1,
  type TextOpenWorldCreatorGrayboxEvidenceV1,
  type TextOpenWorldCreatorGrayboxHumanChecksV1,
  type TextOpenWorldCreatorGrayboxSessionEvidenceV1,
  type TextOpenWorldCreatorFullPlaytestAssessmentV1,
  type TextOpenWorldCreatorFullPlaytestEvidenceV1,
  type TextOpenWorldCreatorFullPlaytestHumanChecksV1,
  type TextOpenWorldCreatorFullPlaytestRuntimeAIEvidenceV1,
  type TextOpenWorldCreatorHardGateCheckV1,
  type TextOpenWorldCreatorHardGateEvidenceV1,
  type TextOpenWorldCreatorHumanQualityChecksV1,
  type TextOpenWorldCreatorIssueCategoryV1,
  type TextOpenWorldCreatorIssueEvidenceV1,
  type TextOpenWorldCreatorIssueRuntimeWitnessV1,
  type TextOpenWorldCreatorIssueSeverityV1,
  type TextOpenWorldCreatorIssueWaiverEvidenceV1,
  type TextOpenWorldCreatorQualityReceiptV1,
  type TextOpenWorldCreatorReleaseQualityEvidenceV1,
  type TextOpenWorldCreatorReviewFindingV1,
  type TextOpenWorldCreatorReviewSummaryV1,
  type TextOpenWorldCreatorSemanticDecisionEvidenceV1,
  type TextOpenWorldCreatorSemanticWaiverV1,
  type TextOpenWorldCreatorUpdateIssueResolutionV1,
  type TextOpenWorldCreatorUpdateLowScoreResolutionV1,
  type TextOpenWorldCreatorUpdateVerificationEvidenceV1,
  type TextOpenWorldCreatorUpdateVerificationHumanChecksV1,
} from './creator-quality-contract'
import { parseTextOpenWorldCreatorRepairAuthorizationV1 } from './creator-artifact-repair-contract'
import { verifyOwnedTextOpenWorldPlayerReleaseV1 } from './player-version-compatibility'
import {
  replayTextOpenWorldMigrationSourceStateHashV1,
  verifyTextOpenWorldSaveMigrationBranchV1,
} from './player-save-migration-contract'
import { readVerifiedProductRuntimeHeadV1 } from '../product/runtime-core'

const HARD_GATE_POLICY_ID = 'storyforge.text-open-world-creator-hard-gates.v1'
const SEMANTIC_POLICY_ID = 'storyforge.text-open-world-creator-semantic-release.v1'
const GRAYBOX_POLICY_ID = 'storyforge.text-open-world-creator-graybox.v1'
const FULL_PLAYTEST_POLICY_ID = 'storyforge.text-open-world-creator-full-playtest.v1'
const CALIBRATION_POLICY_ID = 'storyforge.text-open-world-creator-release-calibration.v1'
const CALIBRATION_LINEAGE_POLICY_ID = 'storyforge.text-open-world-creator-release-calibration.v2'
const ISSUE_POLICY_ID = 'storyforge.text-open-world-creator-issue.v1'
const ISSUE_WAIVER_POLICY_ID = 'storyforge.text-open-world-creator-issue-waiver.v1'
const RELEASE_QUALITY_POLICY_ID = 'storyforge.text-open-world-creator-release-quality.v1'
const UPDATE_VERIFICATION_POLICY_ID = 'storyforge.text-open-world-creator-update-verification.v1'
const STABLE_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

interface BuildAuthorityV1 {
  scope: WorkspaceScope
  production: ProductProductionRecordV1 & { id: number }
  build: ProductBuildRecordV1 & { id: number }
  briefRow: ProductProductionBriefRecordV1 & { id: number }
  artifacts: ProductBuildArtifactRecordV1[]
  quality: ProductBuildQualityReportV1
  buildBinding: TextOpenWorldCreatorBuildBindingV1
  governanceSnapshotHash: string
  hardChecks: TextOpenWorldCreatorHardGateCheckV1[]
  reviews: TextOpenWorldCreatorReviewSummaryV1[]
  derivedCommandChain: Array<ProductProductionCommandRecordV1 & { id: number }>
  authorityRowsJson: {
    production: string
    build: string
    brief: string
    artifacts: string
  }
}

type ReceiptAuthorityV1 = Pick<BuildAuthorityV1, 'scope' | 'build' | 'buildBinding'>

interface VerifiedReceiptV1<T> extends TextOpenWorldCreatorQualityReceiptV1<T> {
  row: ProductQualityGateReceiptRecordV1 & { id: number }
  gateReceipt: ProductQualityGateReceiptV1
}

export interface TextOpenWorldCreatorGrayboxCandidateV1 {
  sessionId: number
  title: string
  createdAt: number
  updatedAt: number
  completed: boolean
  endingKey: string | null
  coverageKeys: TextOpenWorldCreatorGrayboxSessionEvidenceV1['coverageKeys']
  missingCoverageKeys: TextOpenWorldCreatorGrayboxSessionEvidenceV1['coverageKeys']
  eventCount: number
  checkpointCount: number
  source: 'build-preview' | 'product-release'
  witness: TextOpenWorldCreatorGrayboxSessionEvidenceV1
}

export interface TextOpenWorldCreatorUpdateVerificationReadinessV1 {
  required: boolean
  ready: boolean
  issue: string | null
  sourceReleaseVersion: number | null
  targetReleaseVersion: number | null
  compatibility: TextOpenWorldCreatorUpdateVerificationEvidenceV1['compatibility'] | null
  sourceIssues: Array<Pick<TextOpenWorldCreatorUpdateIssueResolutionV1,
    'sourceIssueReceiptHash' | 'issueKey' | 'category' | 'severity' | 'affectedStableKeys'>>
  sourceLowScores: Array<Pick<TextOpenWorldCreatorUpdateLowScoreResolutionV1,
    'criterionKey' | 'sourceRating' | 'targetRating'>>
  sourceSessionCandidates: Array<{ sessionId: number; title: string; status: ProductRuntimeSession['status'] }>
  migratedSessionCandidates: Array<{ sessionId: number; title: string; parentSessionId: number }>
  targetRouteWitnessKeys: string[]
}

export interface TextOpenWorldCreatorIssueRecordV1 {
  receipt: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorIssueEvidenceV1>
  waiver: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorIssueWaiverEvidenceV1> | null
  blocksRelease: boolean
  portableJson: string
}

export interface TextOpenWorldCreatorQualityWorkspaceV1 {
  schema: 'storyforge.text-open-world-creator-quality-workspace'
  version: 1
  productionId: number
  buildId: number
  build: TextOpenWorldCreatorBuildBindingV1
  buildStatus: ProductBuildRecordV1['status']
  governanceSnapshotHash: string
  hardChecks: TextOpenWorldCreatorHardGateCheckV1[]
  hardGatesPassed: boolean
  reviews: TextOpenWorldCreatorReviewSummaryV1[]
  modelFindings: TextOpenWorldCreatorReviewFindingV1[]
  calibrationReadiness: TextOpenWorldCreatorCalibrationReadinessV1
  calibrationReceipt: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorCalibrationEvidence> | null
  grayboxCandidates: TextOpenWorldCreatorGrayboxCandidateV1[]
  grayboxReceipt: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorGrayboxEvidenceV1> | null
  fullPlaytestReceipt: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorFullPlaytestEvidenceV1> | null
  updateVerificationReadiness: TextOpenWorldCreatorUpdateVerificationReadinessV1
  updateVerificationReceipt: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorUpdateVerificationEvidenceV1> | null
  issues: TextOpenWorldCreatorIssueRecordV1[]
  semanticDecisionReceipt: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorSemanticDecisionEvidenceV1> | null
  releaseQualityReceipt: TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorReleaseQualityEvidenceV1> | null
  releaseQualityReady: boolean
  blockers: string[]
}

const updatePending = {
  playtest: new SfProjectCopyText('/source_f8238a0b6b6b3b783f7b66a0', '修复Build尚未完成通过线的真人双结局完整试玩'),
  release: new SfProjectCopyText('/source_60fb525a3fbd4671b2095b47', '修复Build尚未正式发布为新的不可变Release'),
  session: new SfProjectCopyText('/source_72287e6e355a9fae74b716ae', '源Release没有可用于验证旧档继续或显式迁移的正式存档'),
}

export function updateReadinessCopy(original: string) {
  return Object.values(updatePending).find(message => message.original === original) ?? original
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_a832c3517908ae1a9d76ca58", `[text-open-world-creator-quality] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function boundedText(value: unknown, label: string | SfProjectCopyFragment, maximum: number, minimum = 1): string {
  if (typeof value !== 'string') fail(((sfDetailP02)=>new SfProjectCopyText("/source_fe9255bef01b796d0c62e1bb",`${sfDetailP02} 必须是文本`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (normalized.length < minimum || normalized.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_1e9d5332a1b4f78522fe43b3",`${sfDetailP03} 长度无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return normalized
}

function boundedLines(value: unknown, label: string | SfProjectCopyFragment, maximumItems: number, maximumLength: number, minimumItems = 0): string[] {
  if (!Array.isArray(value) || value.length < minimumItems || value.length > maximumItems) fail(((sfDetailP04)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP04} 数量无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  const rows = value.map((item, index) => boundedText(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), maximumLength))
  if (new Set(rows).size !== rows.length) fail(((sfDetailP05)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP05} 不能重复`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return rows
}

function bindingEquals(left: TextOpenWorldCreatorBuildBindingV1, right: TextOpenWorldCreatorBuildBindingV1): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}

function buildBindingFromRow(
  productionKey: string,
  build: ProductBuildRecordV1,
): TextOpenWorldCreatorBuildBindingV1 {
  if (![build.packageHash, build.previewHash, build.manifestHash, build.qualityReportHash, build.rootTerminalReceiptHash]
    .every(value => typeof value === 'string' && isSha256Hash(value))) fail(new SfProjectCopyText("/source_fa9741f77554bd4d9847cfbc",'历史Build缺少终态Hash'))
  return {
    productionKey, buildNumber: build.buildNumber, packageHash: build.packageHash,
    previewHash: build.previewHash, manifestHash: build.manifestHash,
    qualityReportHash: build.qualityReportHash, rootTerminalReceiptHash: build.rootTerminalReceiptHash!,
  }
}

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values)]
}

function stringListsEqual(left: string[], right: string[]): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(uniqueStrings(right))
}

function acceptedArtifactPayload<T>(authority: BuildAuthorityV1, artifactKey: string): T {
  const rows = authority.artifacts.filter(row => row.artifactKey === artifactKey)
    .sort((left, right) => right.version - left.version || right.updatedAt - left.updatedAt)
  const row = rows[0]
  if (!row) fail(((sfDetailP06)=>new SfProjectCopyText("/source_158ba4a5f63e3f7efc8b38b6",`校准缺少受治理Artifact:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(artifactKey)))
  try { return JSON.parse(row.payloadJson) as T } catch { fail(((sfDetailP07)=>new SfProjectCopyText("/source_2418c90955d5ea4e5a0f89ae",`校准Artifact不是合法JSON:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(artifactKey))) }
}

function acceptedArtifactHash(authority: BuildAuthorityV1, artifactKey: string): string {
  const rows = authority.artifacts.filter(row => row.artifactKey === artifactKey)
    .sort((left, right) => right.version - left.version || right.updatedAt - left.updatedAt)
  return rows[0]?.contentHash ?? fail(((sfDetailP08)=>new SfProjectCopyText("/source_da739dbe51e59af7ececb094",`校准缺少Artifact Hash:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(artifactKey)))
}

function calibrationArtifacts(authority: BuildAuthorityV1) {
  return {
    mainline: acceptedArtifactPayload<TextOpenWorldMainlineThreadV1>(authority, 'text-open-world.mainline-thread'),
    significant: acceptedArtifactPayload<TextOpenWorldSignificantThreadsV1>(authority, 'text-open-world.significant-threads'),
    regions: acceptedArtifactPayload<TextOpenWorldRegionNarrativePacksV1>(authority, 'text-open-world.region-narrative-packs'),
    quests: acceptedArtifactPayload<TextOpenWorldQuestSkeletonsV1>(authority, 'text-open-world.quest-skeletons'),
    director: acceptedArtifactPayload<TextOpenWorldDirectorDecksV1>(authority, 'text-open-world.director-decks'),
    scenes: acceptedArtifactPayload<TextOpenWorldSceneScriptsV1>(authority, 'text-open-world.scene-scripts'),
    contentBudget: acceptedArtifactPayload<TextOpenWorldContentBudgetV1>(authority, 'text-open-world.content-budget'),
    semanticReview: acceptedArtifactPayload<TextOpenWorldSemanticReviewV1>(authority, 'text-open-world.semantic-review'),
  }
}

async function verifyReusedCalibrationReview(
  authority: BuildAuthorityV1,
  previous: VerifiedReceiptV1<TextOpenWorldCreatorCalibrationEvidence>,
  context: TextOpenWorldCreatorCalibrationReviewContextV1,
  generator: TextOpenWorldCreatorCalibrationEvidence['generator'],
): Promise<void> {
  const evidence = previous.evidence
  const locale = calibrationPromptLocaleV1(evidence.independentReview.promptVersion)
  if (evidence.version !== 1 || !bindingEquals(evidence.build, authority.buildBinding)
    || canonicalProductProductionJsonV2(evidence.generator) !== canonicalProductProductionJsonV2(generator)
    || !locale
    || evidence.independentReview.inputHash !== await hashTextOpenWorldCreatorCalibrationReviewInputV1(context, locale)
    || previous.gateReceipt.verifierKind !== 'provider-review'
    || previous.gateReceipt.environmentHash !== null
    || previous.gateReceipt.createdAt !== evidence.evaluatedAt
    || previous.status !== (evidence.passed ? 'passed' : 'failed')
    || !stringListsEqual(previous.gateReceipt.inputHashes, [
      authority.build.packageHash,
      acceptedArtifactHash(authority, 'text-open-world.mainline-thread'),
      acceptedArtifactHash(authority, 'text-open-world.significant-threads'),
      acceptedArtifactHash(authority, 'text-open-world.region-narrative-packs'),
      acceptedArtifactHash(authority, 'text-open-world.scene-scripts'),
      acceptedArtifactHash(authority, 'text-open-world.content-budget'),
      acceptedArtifactHash(authority, 'text-open-world.semantic-review'),
      evidence.generator.bindingHash, evidence.productionUsage.priceQuoteHash,
      evidence.productionUsage.ledgerHash, evidence.independentReview.inputHash, evidence.independentReview.outputHash,
    ])
    || !stringListsEqual(previous.gateReceipt.evidenceRefs, [
      evidence.productionSemanticReview.reviewHash, evidence.independentReview.inputHash,
      evidence.independentReview.outputHash, evidence.productionUsage.ledgerHash,
    ])) fail(new SfProjectCopyText("/source_1d62c796b3c332928ec9fb78",'复核必须引用当前Build完全相同输入的原始v1评分'))
  // Only the provider review is reused. The old receipt's raw local Run IDs
  // and usage remain historical; V2 independently verifies current lineage.
}

function plausibleRealProviderIdentity(provider: string, model: string): boolean {
  return !/(fixture|mock|simulat|fake|test-provider|test-model)/i.test(`${provider}/${model}`)
}

async function calibrationReadiness(authority: BuildAuthorityV1, requiresNewReview = false): Promise<{
  readiness: TextOpenWorldCreatorCalibrationReadinessV1
  graderConfig: ReturnType<typeof resolveRequestConfig>['config']
  graderResolution: ReturnType<typeof resolveRequestConfig>
  generator: Awaited<ReturnType<typeof readTextOpenWorldCreatorDerivedBuildAuthorityV1>>['contracts']['start']['preflight']['providerBinding']
}> {
  const derived = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
    scope: authority.scope, buildId: authority.build.id,
  })
  if (requiresNewReview) assertTextOpenWorldCreatorDraftForNewWorkV1(derived.contracts.creatorBrief.draft)
  const generator = derived.contracts.start.preflight.providerBinding
  const aiState = useAIConfigStore.getState()
  const resolved = resolveRequestConfig(aiState.config, {
    category: TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1,
    projectId: authority.scope.projectId,
  })
  const grader = resolved.config
  const credentialReady = isAIConfigReady(grader) && Boolean(grader.model.trim() && grader.baseUrl.trim())
  const independentIdentity = grader.provider !== generator.provider || grader.model.trim() !== generator.model.trim()
  const realIdentities = plausibleRealProviderIdentity(generator.provider, generator.model)
    && plausibleRealProviderIdentity(grader.provider, grader.model)
  const issue = !credentialReady
    ? getAIConfigRequiredMessage(grader)
    : !independentIdentity
      ? '审查路由必须选择与生产生成器不同的 provider/model；请在AI设置中给“审查校验”绑定独立预设。'
      : !realIdentities
        ? 'fixture/mock/simulated 身份只能验证协议，不能冻结真实质量校准回执。'
        : null
  return {
    readiness: {
      generator: { provider: generator.provider, model: generator.model },
      grader: { provider: grader.provider, model: grader.model },
      credentialReady, independentIdentity, ready: issue == null, issue,
    },
    graderConfig: grader, graderResolution: resolved,
    generator,
  }
}

function canonicalRows<T extends { id?: number }>(rows: T[]): string {
  return canonicalProductProductionJsonV2([...rows]
    .sort((left, right) => (left.id ?? -1) - (right.id ?? -1))
    .map(row => ({ ...row, id: row.id ?? null })))
}

async function verifyOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<string> {
  const claimed = value[hashKey]
  if (typeof claimed !== 'string' || !isSha256Hash(claimed)) fail(((sfDetailP09,sfDetailP1)=>new SfProjectCopyText("/source_d89b2075b403ff0017fd6558",`${sfDetailP09}.${sfDetailP1} 无效`,{p0:sfDetailP09,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(hashKey)))
  const body = { ...value }
  delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== claimed) fail(((sfDetailP010,sfDetailP12)=>new SfProjectCopyText("/source_400f72b33ff3ed2dc07f6bc6",`${sfDetailP010}.${sfDetailP12} 校验失败`,{p0:sfDetailP010,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(hashKey)))
  return claimed
}

async function parseReviewArtifact(
  artifact: ProductBuildArtifactRecordV1,
  kind: 'balance' | 'semantic',
): Promise<TextOpenWorldCreatorReviewSummaryV1> {
  let raw: unknown
  try { raw = JSON.parse(artifact.payloadJson) } catch { fail(((sfDetailP011)=>new SfProjectCopyText("/source_d806d54e50020962ed622cea",`${sfDetailP011}评审 Artifact 不是合法JSON`,{p0:sfDetailP011}))(sfCopyParameter(kind))) }
  const row = object(raw, ((sfDetailP012)=>new SfProjectCopyText("/source_fc45c31de08b0c90c50bb8df",`${sfDetailP012}评审`,{p0:sfDetailP012}))(sfCopyParameter(kind)))
  const expectedSchema = `storyforge.text-open-world-${kind}-review`
  const hashKey = kind === 'balance' ? 'balanceReviewHash' : 'semanticReviewHash'
  if (row.schema !== expectedSchema || row.version !== 1 || row.productType !== 'text-open-world'
    || !Array.isArray(row.scores) || !Array.isArray(row.findings)
    || !['pass', 'repair-required'].includes(String(row.verdict))
    || !Number.isInteger(row.minimumScore) || !Number.isInteger(row.threshold)) {
    fail(((sfDetailP013)=>new SfProjectCopyText("/source_00918485ae4df82e54005728",`${sfDetailP013}评审身份或基础字段无效`,{p0:sfDetailP013}))(sfCopyParameter(kind)))
  }
  if (await hashProductProductionValueV2(raw) !== artifact.contentHash) fail(((sfDetailP014)=>new SfProjectCopyText("/source_d5be59fd8c68cf29e7413cae",`${sfDetailP014}评审 Artifact contentHash 无效`,{p0:sfDetailP014}))(sfCopyParameter(kind)))
  const reviewHash = await verifyOwnHash(row, hashKey, ((sfDetailP015)=>new SfProjectCopyText("/source_fc45c31de08b0c90c50bb8df",`${sfDetailP015}评审`,{p0:sfDetailP015}))(sfCopyParameter(kind)))
  const scores = row.scores.map((value, index) => {
    const score = object(value, sfCopyPath(["",".scores[","]"],[sfCopyParameter(kind),sfCopyParameter(index)]))
    const number = Number(score.score)
    if (!Number.isInteger(number) || number < 0 || number > 100) fail(((sfDetailP016,sfDetailP13)=>new SfProjectCopyText("/source_252ea504a99053a24ccc37d7",`${sfDetailP016}.scores[${sfDetailP13}].score 无效`,{p0:sfDetailP016,p1:sfDetailP13}))(sfCopyParameter(kind),sfCopyParameter(index)))
    return {
      metricKey: boundedText(score.metricKey, sfCopyPath(["",".scores[","].metricKey"],[sfCopyParameter(kind),sfCopyParameter(index)]), 100),
      score: number,
      rationale: boundedText(score.rationale, sfCopyPath(["",".scores[","].rationale"],[sfCopyParameter(kind),sfCopyParameter(index)]), 4_000),
    }
  })
  const findings = row.findings.map((value, index) => {
    const finding = object(value, sfCopyPath(["",".findings[","]"],[sfCopyParameter(kind),sfCopyParameter(index)]))
    const repair = object(finding.repair, sfCopyPath(["",".findings[","].repair"],[sfCopyParameter(kind),sfCopyParameter(index)]))
    const findingScore = Number(finding.score)
    if (!['advisory', 'blocking'].includes(String(finding.severity))
      || !Number.isInteger(findingScore) || findingScore < 0 || findingScore > 100) {
      fail(((sfDetailP017,sfDetailP14)=>new SfProjectCopyText("/source_a0d911e7864e59375de02fa8",`${sfDetailP017}.findings[${sfDetailP14}].severity/score 无效`,{p0:sfDetailP017,p1:sfDetailP14}))(sfCopyParameter(kind),sfCopyParameter(index)))
    }
    const targetEntityKeys = boundedLines(finding.targetEntityKeys, sfCopyPath(["",".findings[","].targetEntityKeys"],[sfCopyParameter(kind),sfCopyParameter(index)]), 1_000, 200)
    const rawKey = boundedText(finding.key, sfCopyPath(["",".findings[","].key"],[sfCopyParameter(kind),sfCopyParameter(index)]), 150)
    return {
      findingKey: `${kind}:${rawKey}`,
      reviewKind: kind,
      severity: finding.severity as 'advisory' | 'blocking',
      metricKey: boundedText(finding.metricKey, sfCopyPath(["",".findings[","].metricKey"],[sfCopyParameter(kind),sfCopyParameter(index)]), 100),
      score: findingScore,
      summary: boundedText(finding.summary, sfCopyPath(["",".findings[","].summary"],[sfCopyParameter(kind),sfCopyParameter(index)]), 1_000),
      evidence: boundedText(finding.evidence, sfCopyPath(["",".findings[","].evidence"],[sfCopyParameter(kind),sfCopyParameter(index)]), 4_000),
      targetArtifactKey: boundedText(finding.targetArtifactKey, sfCopyPath(["",".findings[","].targetArtifactKey"],[sfCopyParameter(kind),sfCopyParameter(index)]), 200),
      targetEntityKeys,
      repairTaskKey: boundedText(repair.targetTaskKey, sfCopyPath(["",".findings[","].repair.targetTaskKey"],[sfCopyParameter(kind),sfCopyParameter(index)]), 200),
    } satisfies TextOpenWorldCreatorReviewFindingV1
  })
  if (new Set(scores.map(score => score.metricKey)).size !== scores.length
    || new Set(findings.map(finding => finding.findingKey)).size !== findings.length) fail(((sfDetailP018)=>new SfProjectCopyText("/source_3754d6afca2ba38c0c6d097c",`${sfDetailP018}评审指标或finding重复`,{p0:sfDetailP018}))(sfCopyParameter(kind)))
  const minimumScore = Math.min(...scores.map(score => score.score))
  if (scores.length < 1 || minimumScore !== row.minimumScore
    || row.verdict === 'pass' && (minimumScore < Number(row.threshold) || findings.some(item => item.severity === 'blocking'))
    || row.verdict === 'repair-required' && minimumScore >= Number(row.threshold)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_4a6b6a6fa6694ee91b810843",`${sfDetailP019}评审结论不闭合`,{p0:sfDetailP019}))(sfCopyParameter(kind)))
  return {
    reviewKind: kind,
    artifactHash: artifact.contentHash,
    reviewHash,
    minimumScore,
    threshold: Number(row.threshold),
    verdict: row.verdict as 'pass' | 'repair-required',
    scores,
    findings: findings.sort((left, right) => left.findingKey.localeCompare(right.findingKey)),
  }
}

function hardCheckLabel(key: string, locale?: LangCode) {
  if (key === 'creator-build.current-sealed') return formatProjectCopyText(locale, '/source_ee88e876533c11e602328c07', '当前Creator Build与已授权Brief已封账')
  if (key === 'creator-artifacts.production-validated') return formatProjectCopyText(locale, '/source_514acdb6e3c4eea7c3fb06c1', '全部当前Artifact通过正式生产与物理证据验证')
  if (key === 'runtime-package.playable') return formatProjectCopyText(locale, '/source_eaba8fc26944488574921d9c', 'V3运行包与QA报告可玩且发布覆盖闭合')
  if (key.startsWith('qa.')) {
    const p0 = key.slice(3)
    return formatProjectCopyText(locale, '/source_3a089ae316a13a10a576e523', `生产QA：${p0}`, { p0 })
  }
  if (key === 'model-reviews.no-blocker') return formatProjectCopyText(locale, '/source_aa96aaa334b003784b01d65e', '平衡与叙事双评审没有阻断项')
  return undefined
}

/** Keep the verified evidence intact, including older label revisions. */
export function displayCreatorHardCheck(check: TextOpenWorldCreatorHardGateCheckV1, locale: LangCode) {
  return hardCheckLabel(check.gateKey) === check.label ? hardCheckLabel(check.gateKey, locale) ?? check.label : check.label
}

async function loadBuildAuthority(input: {
  scope: WorkspaceScope
  productionId: number
  expectedBuildId?: number
}): Promise<BuildAuthorityV1> {
  input = structuredClone(input)
  const scope = await resolveScope({ scope: input.scope })
  const production = await db.productProductions.get(input.productionId)
  if (!production || production.id == null
    || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })
    || production.productType !== 'text-open-world' || production.currentBuildNumber == null) {
    fail(new SfProjectCopyText("/source_287b2a32d952494cf1f5ad43",'Production不存在、跨Work、产品错误或没有当前Build'))
  }
  const build = await db.productBuilds
    .where('[productionId+buildNumber]').equals([production.id, production.currentBuildNumber]).first()
  const previewAuthority = build != null
    && ['preview-ready', 'release-ready'].includes(build.status)
    && production.status === 'preview-ready'
  const releasedAuthority = build != null
    && build.status === 'released'
    && production.status === 'released'
    && production.currentProductReleaseId != null
    && build.releasedProductReleaseId === production.currentProductReleaseId
  if (!build || build.id == null || input.expectedBuildId != null && build.id !== input.expectedBuildId
    || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })
    || (!previewAuthority && !releasedAuthority)) fail(new SfProjectCopyText("/source_de6fb0bcbf1e110717d310c9",'当前Creator Build尚未封账、已发布绑定损坏或已经变化'))
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([production.id, build.briefRevision]).first()
  if (!briefRow || briefRow.id == null
    || !await assertRecordInScope(scope, 'productProductionBriefs', briefRow, { owner: 'work' })
    || briefRow.briefKind !== 'text-open-world-creator-v1' || briefRow.status !== 'authorized'
    || briefRow.briefHash !== build.briefHash) fail(new SfProjectCopyText("/source_62aa42ec823e5406d24e8d49",'当前Build没有已授权Creator Brief'))
  const derivedAuthority = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
    scope, buildId: build.id,
  })
  if (derivedAuthority.production.id !== production.id
    || derivedAuthority.build.id !== build.id
    || derivedAuthority.contracts.creatorBrief.briefHash !== briefRow.briefHash) {
    fail(new SfProjectCopyText("/source_937bfbbd762f659530083828",'Creator派生Build授权与当前Brief不闭合'))
  }
  if (![build.packageHash, build.previewHash, build.manifestHash, build.qualityReportHash, build.rootTerminalReceiptHash]
    .every(value => typeof value === 'string' && isSha256Hash(value))) fail(new SfProjectCopyText("/source_2dcf4499db6d13011ff5f841",'当前Build缺少终态Hash'))
  const governance = await readTextOpenWorldArtifactGovernanceV1({ scope, productionId: production.id })
  if (governance.production.id !== production.id || governance.production.stateRevision !== production.stateRevision
    || governance.build.id !== build.id || governance.build.buildNumber !== build.buildNumber
    || governance.build.planHash !== build.planHash) fail(new SfProjectCopyText("/source_492e3670167c8b91d9dcb8ab",'Artifact治理快照与当前Build不一致'))
  const artifacts = await readAcceptedBuildArtifacts({ scope, buildId: build.id })
  const currentArtifacts = governance.artifacts.filter(row => row.currentEpoch)
  const quality = parseProductBuildQualityReportV1(build.qualityReportJson)
  if (await hashProductProductionValueV2(quality) !== build.qualityReportHash
    || quality.buildNumber !== build.buildNumber || quality.packageHash !== build.packageHash) fail(new SfProjectCopyText("/source_99996f7d69e0731a85283134",'Build QualityReport绑定无效'))
  const artifact = (key: string) => artifacts.find(row => row.artifactKey === key) ?? fail(((sfDetailP020)=>new SfProjectCopyText("/source_4b539f52d58177854f5df610",`缺少质量Artifact:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(key)))
  const reviews = await Promise.all([
    parseReviewArtifact(artifact('text-open-world.balance-review'), 'balance'),
    parseReviewArtifact(artifact('text-open-world.semantic-review'), 'semantic'),
  ])
  const buildBinding: TextOpenWorldCreatorBuildBindingV1 = {
    productionKey: production.productionKey,
    buildNumber: build.buildNumber,
    packageHash: build.packageHash,
    previewHash: build.previewHash,
    manifestHash: build.manifestHash,
    qualityReportHash: build.qualityReportHash,
    rootTerminalReceiptHash: build.rootTerminalReceiptHash!,
  }
  const hardChecks: TextOpenWorldCreatorHardGateCheckV1[] = [
    {
      gateKey: 'creator-build.current-sealed', label: hardCheckLabel('creator-build.current-sealed')!,
      passed: true, evidenceHashes: [build.briefHash, build.planHash, build.manifestHash].sort(),
    },
    {
      gateKey: 'creator-artifacts.production-validated', label: hardCheckLabel('creator-artifacts.production-validated')!,
      passed: governance.summary.currentProblemArtifactCount === 0
        && governance.summary.currentIntegrityOnlyArtifactCount === 0
        && governance.summary.currentProductionValidatedArtifactCount === artifacts.length
        && currentArtifacts.length === artifacts.length,
      evidenceHashes: [governance.snapshotHash],
    },
    {
      gateKey: 'runtime-package.playable', label: hardCheckLabel('runtime-package.playable')!,
      passed: quality.playable && quality.releaseReady,
      evidenceHashes: [build.packageHash, build.previewHash, build.qualityReportHash].sort(),
    },
    ...quality.hardGateResults.map(gate => ({
      gateKey: `qa.${gate.gateId}`,
      label: hardCheckLabel(`qa.${gate.gateId}`)!,
      passed: gate.passed,
      evidenceHashes: gate.evidence.filter(isSha256Hash).sort(),
    })),
    {
      gateKey: 'model-reviews.no-blocker', label: hardCheckLabel('model-reviews.no-blocker')!,
      passed: reviews.every(review => review.verdict === 'pass'
        && review.minimumScore >= review.threshold
        && review.findings.every(finding => finding.severity === 'advisory')),
      evidenceHashes: reviews.flatMap(review => [review.artifactHash, review.reviewHash]).sort(),
    },
  ]
  return {
    scope,
    production: production as ProductProductionRecordV1 & { id: number },
    build: build as ProductBuildRecordV1 & { id: number },
    briefRow: briefRow as ProductProductionBriefRecordV1 & { id: number },
    artifacts,
    quality,
    buildBinding,
    governanceSnapshotHash: governance.snapshotHash,
    hardChecks,
    reviews: reviews.sort((left, right) => left.reviewKind.localeCompare(right.reviewKind)),
    derivedCommandChain: derivedAuthority.commandChain,
    authorityRowsJson: {
      production: canonicalRows([production]),
      build: canonicalRows([build]),
      brief: canonicalRows([briefRow]),
      artifacts: canonicalRows(artifacts),
    },
  }
}

async function assertAuthorityRowsUnchangedInTransaction(authority: BuildAuthorityV1): Promise<void> {
  const [production, build, brief, artifacts] = await Promise.all([
    db.productProductions.get(authority.production.id),
    db.productBuilds.get(authority.build.id),
    db.productProductionBriefs.get(authority.briefRow.id),
    db.productBuildArtifacts.where('buildId').equals(authority.build.id).toArray(),
  ])
  const activeArtifacts = artifacts.filter(row => row.status === 'accepted' || row.status === 'carried-forward')
  if (!production || !build || !brief
    || canonicalRows([production]) !== authority.authorityRowsJson.production
    || canonicalRows([build]) !== authority.authorityRowsJson.build
    || canonicalRows([brief]) !== authority.authorityRowsJson.brief
    || canonicalRows(activeArtifacts) !== authority.authorityRowsJson.artifacts) {
    fail(new SfProjectCopyText("/source_d66d4561859fff752cec3749",'Creator质量写入前Production/Build/Brief/Artifact已变化'))
  }
}

async function createGateReceipt<T>(input: {
  gateId: string
  verifierId: string
  verifierKind: ProductQualityGateReceiptV1['verifierKind']
  inputHashes: string[]
  environmentHash: string | null
  evidence: T
  status: ProductQualityGateReceiptStatusV1
  policyId: string
  evidenceRefs: string[]
  createdAt: number
}): Promise<ProductQualityGateReceiptV1> {
  const body = {
    schema: 'storyforge.product-quality-gate-receipt' as const,
    version: 1 as const,
    gateId: input.gateId,
    gateVersion: '1',
    verifierId: input.verifierId,
    verifierVersion: '1',
    verifierKind: input.verifierKind,
    inputHashes: [...new Set(input.inputHashes)],
    environmentHash: input.environmentHash,
    measuredJson: canonicalProductProductionJsonV2(input.evidence),
    status: input.status,
    thresholdProfileId: input.policyId,
    thresholdProfileVersion: '1',
    evidenceRefs: [...new Set(input.evidenceRefs)],
    createdAt: input.createdAt,
  }
  return { ...body, receiptHash: await hashProductProductionValueV2(body) }
}

function pendingReceiptRow(
  authority: BuildAuthorityV1,
  receipt: ProductQualityGateReceiptV1,
  commit?: ProductQualityGateCommitAuthorityV1,
): ProductQualityGateReceiptRecordV1 {
  return stampNewRecord(authority.scope, 'productQualityGateReceipts', {
    projectId: authority.scope.projectId,
    worldId: authority.scope.worldId,
    workId: authority.scope.workId,
    buildId: authority.build.id,
    gateId: receipt.gateId,
    gateVersion: receipt.gateVersion,
    verifierId: receipt.verifierId,
    verifierVersion: receipt.verifierVersion,
    status: receipt.status,
    receiptJson: canonicalProductProductionJsonV2(receipt),
    receiptHash: receipt.receiptHash,
    createdAt: receipt.createdAt,
    ...(commit && { authorOperationId: commit.operationId }),
  } satisfies ProductQualityGateReceiptRecordV1, { owner: 'work' })
}

async function verifyGenericReceiptRow<T>(input: {
  row: ProductQualityGateReceiptRecordV1 & { id: number }
  authority: ReceiptAuthorityV1
  gateId: string
  verifierId: string
  policyId: string
  statuses: ProductQualityGateReceiptStatusV1[]
  parseEvidence: (value: unknown) => T
}): Promise<VerifiedReceiptV1<T>> {
  const receipt = parseProductQualityGateReceiptV1(input.row.receiptJson)
  const { receiptHash, ...body } = receipt
  if (await hashProductProductionValueV2(body) !== receiptHash
    || input.row.buildId !== input.authority.build.id
    || input.row.gateId !== input.gateId || receipt.gateId !== input.gateId
    || input.row.gateVersion !== '1' || receipt.gateVersion !== '1'
    || input.row.verifierId !== input.verifierId || receipt.verifierId !== input.verifierId
    || input.row.verifierVersion !== '1' || receipt.verifierVersion !== '1'
    || input.row.status !== receipt.status || !input.statuses.includes(receipt.status)
    || input.row.receiptHash !== receipt.receiptHash
    || receipt.thresholdProfileId !== input.policyId || receipt.thresholdProfileVersion !== '1') {
    fail(((sfDetailP021)=>new SfProjectCopyText("/source_613ebd412a5a33bcfc1ef3c5",`质量回执索引或Hash无效:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(input.gateId)))
  }
  let raw: unknown
  try { raw = JSON.parse(receipt.measuredJson) } catch { fail(((sfDetailP022)=>new SfProjectCopyText("/source_7ee3b4c9b466c3589cfb28e5",`质量回执证据不是合法JSON:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(input.gateId))) }
  const evidence = input.parseEvidence(raw)
  return {
    row: input.row,
    gateReceipt: receipt,
    rowId: input.row.id,
    gateId: receipt.gateId,
    status: receipt.status,
    receiptHash: receipt.receiptHash,
    evidence,
    createdAt: receipt.createdAt,
  }
}

async function latestFixedReceipt<T>(input: {
  authority: ReceiptAuthorityV1
  gateId: string
  verifierId: string
  policyId: string
  statuses: ProductQualityGateReceiptStatusV1[]
  parseEvidence: (value: unknown) => T
}): Promise<VerifiedReceiptV1<T> | null> {
  const rows = await db.productQualityGateReceipts
    .where('[buildId+gateId]').equals([input.authority.build.id, input.gateId]).toArray()
  rows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? -1) - (left.id ?? -1))
  const row = rows[0]
  if (!row || row.id == null) return null
  if (!await assertRecordInScope(input.authority.scope, 'productQualityGateReceipts', row, { owner: 'work' })) {
    fail(((sfDetailP023)=>new SfProjectCopyText("/source_7570b37cb0e1e8894e43b0e6",`质量回执跨Work:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(input.gateId)))
  }
  return verifyGenericReceiptRow({ ...input, row: row as ProductQualityGateReceiptRecordV1 & { id: number } })
}

async function latestCalibrationReceipt(
  authority: ReceiptAuthorityV1,
  sourceRow?: ProductQualityGateReceiptRecordV1 & { id: number },
): Promise<VerifiedReceiptV1<TextOpenWorldCreatorCalibrationEvidence> | null> {
  const rows = sourceRow ? [sourceRow] : await db.productQualityGateReceipts
    .where('[buildId+gateId]').equals([authority.build.id, TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1]).toArray()
  rows.sort((left, right) => right.createdAt - left.createdAt || (right.id ?? -1) - (left.id ?? -1))
  const row = rows[0]
  if (row?.id == null) return null
  if (!await assertRecordInScope(authority.scope, 'productQualityGateReceipts', row, { owner: 'work' })) {
    fail(new SfProjectCopyText("/source_4ec7f202e5b342ecb5e1a533",'独立校准回执跨Work'))
  }
  const gate = parseProductQualityGateReceiptV1(row.receiptJson)
  const evidence = parseTextOpenWorldCreatorCalibrationEvidence(JSON.parse(gate.measuredJson))
  return verifyGenericReceiptRow({
    authority, row: row as ProductQualityGateReceiptRecordV1 & { id: number },
    gateId: TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1,
    verifierId: 'storyforge.creator-independent-release-calibration',
    policyId: evidence.version === 1 ? CALIBRATION_POLICY_ID : CALIBRATION_LINEAGE_POLICY_ID,
    statuses: ['passed', 'failed'], parseEvidence: parseTextOpenWorldCreatorCalibrationEvidence,
  })
}

async function hashTextOpenWorldCreatorEventStreamV1(events: readonly ProductRuntimeEvent[]): Promise<string> {
  return hashProductProductionValueV2(await Promise.all(events.map(async event => ({
    sequence: event.sequence,
    type: event.type,
    actorKeyHash: event.actorKey ? await hashProductProductionValueV2(event.actorKey) : null,
    targetKeyHash: event.targetKey ? await hashProductProductionValueV2(event.targetKey) : null,
    commandIdHash: event.commandId ? await hashProductProductionValueV2(event.commandId) : null,
    payloadHash: await hashProductProductionValueV2(JSON.parse(event.payloadJson)),
    createdAt: event.createdAt,
  }))))
}

function parseCommandActionKey(event: ProductRuntimeEvent): string | null {
  if (event.type !== 'text-open-world.command.committed') return null
  try {
    const raw = object(JSON.parse(event.payloadJson), new SfProjectCopyText("/source_fb14fe27b8fb837363e94b73",'command event'))
    const envelope = object(raw.envelope, new SfProjectCopyText("/source_418400aef7cac7c46f62e328",'command envelope'))
    return typeof envelope.actionKey === 'string' && STABLE_KEY.test(envelope.actionKey) ? envelope.actionKey : null
  } catch { return null }
}

function changedGrowthOrEconomy(initial: ReturnType<typeof JSON.parse>, current: Awaited<ReturnType<typeof readProductRuntimeState>>): boolean {
  const before = initial?.textOpenWorld?.state
  const after = current.textOpenWorld?.state
  if (!before || !after) return false
  return before.player?.level !== after.player?.level
    || before.player?.experience !== after.player?.experience
    || before.inventory?.currency !== after.inventory?.currency
    || canonicalProductProductionJsonV2(before.inventory?.stackQuantities ?? {})
      !== canonicalProductProductionJsonV2(after.inventory?.stackQuantities ?? {})
    || canonicalProductProductionJsonV2(before.inventory?.itemInstances ?? {})
      !== canonicalProductProductionJsonV2(after.inventory?.itemInstances ?? {})
}

async function createSessionWitness(input: {
  authority: BuildAuthorityV1
  session: ProductRuntimeSession & { id: number }
}): Promise<{ candidate: TextOpenWorldCreatorGrayboxCandidateV1; eventRowsJson: string; checkpointRowsJson: string; sessionRowJson: string }> {
  const { authority, session } = input
  const buildPreview = session.productBuildId === authority.build.id && session.productReleaseId == null
  const formalRelease = authority.build.releasedProductReleaseId != null
    && session.productBuildId == null
    && session.productReleaseId === authority.build.releasedProductReleaseId
  if (session.projectId !== authority.scope.projectId || session.worldId !== authority.scope.worldId
    || session.workId !== authority.scope.workId || (!buildPreview && !formalRelease)
    || session.kind !== 'text-open-world'
    || session.runtimeSourceHash !== authority.build.packageHash) fail(new SfProjectCopyText("/source_a74a0becd175b98436b4a5b9",'灰盒Session未绑定当前Creator Build'))
  const [state, version, headInspection, events, checkpoints] = await Promise.all([
    readProductRuntimeState(session.id),
    readProductRuntimeStateVersion(session.id),
    inspectTextOpenWorldRuntimeHeadV1(session.id),
    db.productRuntimeEvents.where('sessionId').equals(session.id).sortBy('sequence'),
    db.productRuntimeCheckpoints.where('sessionId').equals(session.id).toArray(),
  ])
  if (headInspection.code !== 'valid' || headInspection.canonicalStateHash !== version.stateHash
    || version.sequence !== state.lastSequence || version.stateHash !== session.runtimeHeadStateHash
    || events.length < 1 || events[events.length - 1]?.sequence !== state.lastSequence
    || events.some((event, index) => event.projectId !== authority.scope.projectId
      || event.sessionId !== session.id || event.sequence !== index + 1
      || (event.worldGroupId ?? null) !== (session.worldGroupId ?? null))) fail(new SfProjectCopyText("/source_fbbc9142f1dabb0651249869",'灰盒Session事件重放或缓存头无效'))
  const validCheckpointHashes: string[] = []
  for (const checkpoint of checkpoints.sort((left, right) => left.throughSequence - right.throughSequence || (left.id ?? 0) - (right.id ?? 0))) {
    if (checkpoint.id == null || checkpoint.projectId !== authority.scope.projectId
      || checkpoint.sessionId !== session.id || (checkpoint.worldGroupId ?? null) !== (session.worldGroupId ?? null)) {
      fail(new SfProjectCopyText("/source_88851b93935dc7b0220d4783",'灰盒Checkpoint作用域无效'))
    }
    const inspection = await inspectTextOpenWorldCheckpointV1(checkpoint.id)
    const valid = inspection.valid || await verifyProductRuntimeCheckpoint(checkpoint.id)
    if (!valid) fail(new SfProjectCopyText("/source_9ba0200efa183fcf8345d383",'灰盒Checkpoint不能重放'))
    validCheckpointHashes.push(checkpoint.stateHash)
  }
  validCheckpointHashes.sort()
  const actionKeys = [...new Set(events.map(parseCommandActionKey).filter((value): value is string => value != null))].sort()
  const initial = JSON.parse(session.initialStateJson)
  const endingKey = state.textOpenWorld?.state.endings.reachedKey ?? state.narrative?.endingKey ?? null
  const coverage = new Set<TextOpenWorldCreatorGrayboxSessionEvidenceV1['coverageKeys'][number]>()
  if (session.status === 'completed' && endingKey) coverage.add('mainline-ending')
  if (actionKeys.length > 0 && events.some(event => event.type === 'text-open-world.effects.applied')) coverage.add('governed-action')
  if (events.some(event => ['world.travel.completed', 'world.region.discovered'].includes(event.type))
    || actionKeys.some(key => /travel|move|location|map/i.test(key))) coverage.add('world-exploration')
  if (actionKeys.some(key => /combat|attack|skill|escape|flee/i.test(key))
    || events.some(event => event.type === 'text-open-world.effects.applied' && /combat/i.test(event.payloadJson))) coverage.add('combat')
  if (changedGrowthOrEconomy(initial, state)
    || actionKeys.some(key => /craft|buy|sell|equip|item|shop|vendor/i.test(key))) coverage.add('growth-or-economy')
  if (validCheckpointHashes.length > 0 && headInspection.code === 'valid') coverage.add('checkpoint-replay')
  const portable = {
    runtimeSourceHash: session.runtimeSourceHash,
    seedHash: await hashProductProductionValueV2(session.seed),
    titleHash: await hashProductProductionValueV2(session.title),
    status: session.status,
    initialStateHash: await hashProductProductionValueV2(initial),
    currentStateHash: version.stateHash,
    eventStreamHash: '0'.repeat(64),
    eventCount: events.length,
    throughSequence: state.lastSequence,
    endingKey,
    actionKeys,
    checkpointStateHashes: validCheckpointHashes,
    coverageKeys: [...coverage].sort(),
    startedAt: session.createdAt,
    updatedAt: session.updatedAt,
  }
  // Replace the temporary redacted placeholders with deterministic hashes. No
  // command id or player/world prose enters the portable graybox receipt.
  const eventStreamHash = await hashTextOpenWorldCreatorEventStreamV1(events)
  portable.eventStreamHash = eventStreamHash
  const witnessWithoutKey = portable
  const sessionWitnessKey = `session.${(await hashProductProductionValueV2(witnessWithoutKey)).slice(0, 24)}`
  const witness: TextOpenWorldCreatorGrayboxSessionEvidenceV1 = { sessionWitnessKey, ...portable }
  return {
    candidate: {
      sessionId: session.id,
      title: session.title,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
      completed: session.status === 'completed' && endingKey != null,
      endingKey,
      coverageKeys: witness.coverageKeys,
      missingCoverageKeys: TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1
        .filter(key => !coverage.has(key)),
      eventCount: events.length,
      checkpointCount: validCheckpointHashes.length,
      source: buildPreview ? 'build-preview' : 'product-release',
      witness,
    },
    eventRowsJson: canonicalRows(events),
    checkpointRowsJson: canonicalRows(checkpoints),
    sessionRowJson: canonicalRows([session]),
  }
}

async function listGrayboxCandidates(authority: BuildAuthorityV1): Promise<TextOpenWorldCreatorGrayboxCandidateV1[]> {
  const sessionGroups = await Promise.all([
    db.productRuntimeSessions.where('productBuildId').equals(authority.build.id).toArray(),
    authority.build.releasedProductReleaseId == null ? Promise.resolve([])
      : db.productRuntimeSessions.where('productReleaseId').equals(authority.build.releasedProductReleaseId).toArray(),
  ])
  const sessions = sessionGroups.flat()
    .filter((session, index, rows) => rows.findIndex(item => item.id === session.id) === index)
    .filter(session => session.id != null && session.projectId === authority.scope.projectId
      && session.worldId === authority.scope.worldId && session.workId === authority.scope.workId
      && session.runtimeSourceHash === authority.build.packageHash
      && session.kind === 'text-open-world') as Array<ProductRuntimeSession & { id: number }>
  const candidates: TextOpenWorldCreatorGrayboxCandidateV1[] = []
  for (const session of sessions) {
    try { candidates.push((await createSessionWitness({ authority, session })).candidate) }
    catch { /* A corrupt preview is not offered as evidence; the player recovery UI still owns repair. */ }
  }
  return candidates.sort((left, right) => right.updatedAt - left.updatedAt || right.sessionId - left.sessionId)
}

interface FullPlaytestRuntimeAICaptureV1 {
  evidence: TextOpenWorldCreatorFullPlaytestRuntimeAIEvidenceV1
  runRowsJson: string
  eventRowsJson: string
}

async function captureFullPlaytestRuntimeAIV1(
  authority: BuildAuthorityV1,
  sessionIds: number[],
): Promise<FullPlaytestRuntimeAICaptureV1> {
  const runRows = (await Promise.all(sessionIds.map(sessionId => (
    db.agentRuns.where('productRuntimeSessionId').equals(sessionId).toArray()
  )))).flat().sort((left, right) => (left.id ?? -1) - (right.id ?? -1))
  if (runRows.some(run => run.id == null || run.projectId !== authority.scope.projectId
    || !sessionIds.includes(run.productRuntimeSessionId ?? -1) || run.workId != null
    || run.productBuildId != null)) fail(new SfProjectCopyText("/source_ae1b464f43aa2a6ff15ba720",'完整试玩运行时AI Run作用域无效'))
  const rawEventRows = (await Promise.all(runRows.map(run => (
    db.agentRunEvents.where('runId').equals(run.id!).sortBy('sequence')
  )))).flat().sort((left, right) => left.runId - right.runId || left.sequence - right.sequence)
  const snapshots = await Promise.all(runRows.map(run => readInstanceAgentRunV1(authority.scope, run.id!)))
  const waits: number[] = []
  let modelRequestCount = 0
  let modelResponseCount = 0
  let freeInputResponseCount = 0
  const portableRuns: Array<Record<string, unknown>> = []
  for (const snapshot of snapshots) {
    const freeInputRun = (snapshot.contract.executionBindings ?? []).some(binding => (
      binding.skillId === 'prose.text-open-world-runtime-intent'
    ))
    const pending = new Map<string, number[]>()
    for (const event of snapshot.events) {
      if (event.type === 'model.requested') {
        modelRequestCount += 1
        const key = `${event.generation}:${event.payload.stepId}:${event.payload.attempt}`
        pending.set(key, [...(pending.get(key) ?? []), event.createdAt])
      } else if (event.type === 'model.responded') {
        modelResponseCount += 1
        if (freeInputRun) freeInputResponseCount += 1
        const key = `${event.generation}:${event.payload.stepId}:${event.payload.attempt}`
        const starts = pending.get(key) ?? []
        const startedAt = starts.shift()
        if (startedAt == null || event.createdAt < startedAt) fail(new SfProjectCopyText("/source_f3972820175eb0dcbdbb7089",'完整试玩运行时AI请求/响应顺序无效'))
        waits.push(event.createdAt - startedAt)
        if (starts.length) pending.set(key, starts)
        else pending.delete(key)
      }
    }
    const eventHash = await hashProductProductionValueV2(snapshot.events.map(event => ({
      sequence: event.sequence, generation: event.generation, contractHash: event.contractHash,
      type: event.type, payload: event.payload, createdAt: event.createdAt,
    })))
    portableRuns.push({
      contractHash: snapshot.run.contractHash, generation: snapshot.run.generation,
      status: snapshot.run.status, lastSequence: snapshot.run.lastSequence,
      terminalReceiptHash: snapshot.run.terminalReceiptHash ?? null, eventHash,
    })
  }
  if (freeInputResponseCount < 1) fail(new SfProjectCopyText("/source_eb0175283753430cd159b3c9",'完整试玩必须至少真实完成一次玩家自由输入runtime-intent响应'))
  const evidenceHash = await hashProductProductionValueV2(portableRuns)
  return {
    evidence: {
      runCount: runRows.length, modelRequestCount, modelResponseCount,
      freeInputResponseCount,
      failedRunCount: runRows.filter(run => run.status === 'failed').length,
      totalObservedWaitMs: waits.reduce((sum, value) => sum + value, 0),
      maximumObservedWaitMs: waits.length ? Math.max(...waits) : 0,
      evidenceHash,
    },
    runRowsJson: canonicalRows(runRows),
    eventRowsJson: canonicalRows(rawEventRows),
  }
}

async function parseIssueReceipt(
  authority: ReceiptAuthorityV1,
  row: ProductQualityGateReceiptRecordV1 & { id: number },
): Promise<VerifiedReceiptV1<TextOpenWorldCreatorIssueEvidenceV1>> {
  const receipt = await verifyGenericReceiptRow({
    row, authority, gateId: row.gateId, verifierId: 'storyforge.author-issue-report',
    policyId: ISSUE_POLICY_ID, statuses: ['failed', 'needs-human'],
    parseEvidence: parseTextOpenWorldCreatorIssueEvidenceV1,
  })
  const expectedGateId = `${TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1}${receipt.evidence.issueFingerprint.slice(0, 24)}`
  const expectedStatus = receipt.evidence.severity === 'blocking' ? 'failed' : 'needs-human'
  if (row.gateId !== expectedGateId || receipt.status !== expectedStatus
    || !bindingEquals(receipt.evidence.build, authority.buildBinding)
    || receipt.gateReceipt.verifierKind !== 'human-evidence'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [
      authority.build.packageHash, authority.build.previewHash, receipt.evidence.issueFingerprint,
    ])
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, [
      receipt.evidence.issueFingerprint,
      ...(receipt.evidence.runtimeWitness ? [
        receipt.evidence.runtimeWitness.eventStreamHash,
        receipt.evidence.runtimeWitness.currentStateHash,
      ] : []),
    ])
    || receipt.gateReceipt.environmentHash !== null
    || receipt.gateReceipt.createdAt !== receipt.evidence.reportedAt) fail(new SfProjectCopyText("/source_a1f98215c3a3a4dd093fb553",'问题回执与当前Build或索引不闭合'))
  return receipt
}

async function parseIssueWaiverReceipt(
  authority: ReceiptAuthorityV1,
  issue: VerifiedReceiptV1<TextOpenWorldCreatorIssueEvidenceV1>,
  row: ProductQualityGateReceiptRecordV1 & { id: number },
): Promise<VerifiedReceiptV1<TextOpenWorldCreatorIssueWaiverEvidenceV1>> {
  const receipt = await verifyGenericReceiptRow({
    row, authority, gateId: row.gateId, verifierId: 'storyforge.author-advisory-waiver',
    policyId: ISSUE_WAIVER_POLICY_ID, statuses: ['waived'],
    parseEvidence: parseTextOpenWorldCreatorIssueWaiverEvidenceV1,
  })
  if (issue.evidence.severity !== 'advisory'
    || row.gateId !== `${TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1}${issue.evidence.issueFingerprint.slice(0, 24)}`
    || receipt.evidence.issueKey !== issue.evidence.issueKey
    || receipt.evidence.issueReceiptHash !== issue.receiptHash
    || !bindingEquals(receipt.evidence.build, authority.buildBinding)
    || receipt.gateReceipt.verifierKind !== 'human-evidence'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [authority.build.packageHash, issue.receiptHash])
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, [issue.receiptHash])
    || receipt.gateReceipt.environmentHash !== null
    || receipt.gateReceipt.createdAt !== receipt.evidence.confirmedAt) fail(new SfProjectCopyText("/source_26f6622bcd14a9acdb136632",'问题软豁免与原问题或Build不闭合'))
  return receipt
}

async function readIssues(authority: ReceiptAuthorityV1): Promise<Array<{
  issue: VerifiedReceiptV1<TextOpenWorldCreatorIssueEvidenceV1>
  waiver: VerifiedReceiptV1<TextOpenWorldCreatorIssueWaiverEvidenceV1> | null
}>> {
  const rows = await db.productQualityGateReceipts.where('buildId').equals(authority.build.id).toArray()
  const issueRows = rows.filter(row => row.id != null && row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1))
  const waiverRows = rows.filter(row => row.id != null && row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1))
  const issues: Array<{
    issue: VerifiedReceiptV1<TextOpenWorldCreatorIssueEvidenceV1>
    waiver: VerifiedReceiptV1<TextOpenWorldCreatorIssueWaiverEvidenceV1> | null
  }> = []
  for (const raw of issueRows) {
    if (!await assertRecordInScope(authority.scope, 'productQualityGateReceipts', raw, { owner: 'work' })) fail(new SfProjectCopyText("/source_67c7161d8121e72713788dab",'问题回执跨Work'))
    const issue = await parseIssueReceipt(authority, raw as ProductQualityGateReceiptRecordV1 & { id: number })
    const matching = waiverRows.filter(row => row.gateId === `${TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1}${issue.evidence.issueFingerprint.slice(0, 24)}`)
      .sort((left, right) => right.createdAt - left.createdAt || (right.id ?? -1) - (left.id ?? -1))
    const waiver = matching[0]?.id == null ? null
      : await parseIssueWaiverReceipt(authority, issue, matching[0] as ProductQualityGateReceiptRecordV1 & { id: number })
    issues.push({ issue, waiver })
  }
  return issues.sort((left, right) => right.issue.createdAt - left.issue.createdAt || left.issue.evidence.issueKey.localeCompare(right.issue.evidence.issueKey))
}

function publicReceipt<T>(value: VerifiedReceiptV1<T> | null): TextOpenWorldCreatorQualityReceiptV1<T> | null {
  if (!value) return null
  return {
    rowId: value.rowId, gateId: value.gateId, status: value.status,
    receiptHash: value.receiptHash, evidence: structuredClone(value.evidence), createdAt: value.createdAt,
  }
}

async function currentIssueSet(input: Awaited<ReturnType<typeof readIssues>>): Promise<{
  issueReceiptHashes: string[]
  issueWaiverReceiptHashes: string[]
  issueSetHash: string
}> {
  const issueReceiptHashes = input.map(row => row.issue.receiptHash).sort()
  const issueWaiverReceiptHashes = input.flatMap(row => row.waiver ? [row.waiver.receiptHash] : []).sort()
  return {
    issueReceiptHashes,
    issueWaiverReceiptHashes,
    issueSetHash: await hashProductProductionValueV2({ issueReceiptHashes, issueWaiverReceiptHashes }),
  }
}

async function readGrayboxReceipt(authority: BuildAuthorityV1): Promise<VerifiedReceiptV1<TextOpenWorldCreatorGrayboxEvidenceV1> | null> {
  const receipt = await latestFixedReceipt({
    authority, gateId: TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1,
    verifierId: 'storyforge.creator-graybox-playtest', policyId: GRAYBOX_POLICY_ID,
    statuses: ['passed'], parseEvidence: parseTextOpenWorldCreatorGrayboxEvidenceV1,
  })
  if (!receipt) return null
  if (!bindingEquals(receipt.evidence.build, authority.buildBinding)
    || receipt.evidence.sessions.some(session => session.runtimeSourceHash !== authority.build.packageHash)
    || receipt.gateReceipt.verifierKind !== 'human-evidence'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [
      authority.build.packageHash, authority.build.previewHash,
      ...receipt.evidence.sessions.map(session => session.eventStreamHash),
    ])
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, receipt.evidence.sessions.flatMap(session => [
      session.currentStateHash, session.eventStreamHash, ...session.checkpointStateHashes,
    ]))
    || receipt.gateReceipt.environmentHash !== await hashProductProductionValueV2(receipt.evidence.environment)
    || receipt.gateReceipt.createdAt !== receipt.evidence.confirmedAt) fail(new SfProjectCopyText("/source_b0d03c537a012aaca784106a",'灰盒回执与当前Build/环境不闭合'))
  return receipt
}

async function readFullPlaytestReceipt(input: {
  authority: ReceiptAuthorityV1
  calibrationReceipt: VerifiedReceiptV1<TextOpenWorldCreatorCalibrationEvidence> | null
  issueSet: Awaited<ReturnType<typeof currentIssueSet>>
}): Promise<VerifiedReceiptV1<TextOpenWorldCreatorFullPlaytestEvidenceV1> | null> {
  const receipt = await latestFixedReceipt({
    authority: input.authority, gateId: TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_GATE_ID_V1,
    verifierId: 'storyforge.creator-full-human-playtest', policyId: FULL_PLAYTEST_POLICY_ID,
    statuses: ['passed', 'needs-human'], parseEvidence: parseTextOpenWorldCreatorFullPlaytestEvidenceV1,
  })
  if (!receipt || !input.calibrationReceipt || input.calibrationReceipt.status !== 'passed') return null
  const evidence = receipt.evidence
  if (evidence.calibrationReceiptHash !== input.calibrationReceipt.receiptHash
    || evidence.issueSetHash !== input.issueSet.issueSetHash
    || canonicalProductProductionJsonV2(evidence.issueReceiptHashes)
      !== canonicalProductProductionJsonV2(input.issueSet.issueReceiptHashes)) return null
  const status = evidence.outcome === 'accepted' ? 'passed' : 'needs-human'
  if (!bindingEquals(evidence.build, input.authority.buildBinding)
    || receipt.status !== status
    || receipt.gateReceipt.verifierKind !== 'human-evidence'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [
      input.authority.build.packageHash, input.authority.build.previewHash,
      input.calibrationReceipt.receiptHash, input.issueSet.issueSetHash,
      evidence.runtimeAi.evidenceHash,
      ...evidence.routes.map(route => route.session.eventStreamHash),
    ])
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, [
      input.calibrationReceipt.receiptHash, evidence.runtimeAi.evidenceHash,
      ...evidence.issueReceiptHashes,
      ...evidence.routes.flatMap(route => [
        route.session.currentStateHash, route.session.eventStreamHash,
        ...route.session.checkpointStateHashes,
      ]),
    ])
    || receipt.gateReceipt.environmentHash !== await hashProductProductionValueV2(evidence.environment)
    || receipt.gateReceipt.createdAt !== evidence.confirmedAt) fail(new SfProjectCopyText("/source_855c313bfbdbfe4ebc3cdf9e",'完整真人试玩回执与当前Build、校准或问题集不闭合'))
  return receipt
}

interface UpdateVerificationContextV1 {
  sourceBuild: ProductBuildRecordV1 & { id: number }
  repairAuthorizations: Array<Awaited<ReturnType<typeof parseTextOpenWorldCreatorRepairAuthorizationV1>>>
  derivedCommandHashes: string[]
  targetTaskKeys: string[]
  staleTaskKeys: string[]
  sourceRelease: Awaited<ReturnType<typeof verifyOwnedTextOpenWorldPlayerReleaseV1>>
  targetRelease: Awaited<ReturnType<typeof verifyOwnedTextOpenWorldPlayerReleaseV1>> | null
  sourceCalibration: VerifiedReceiptV1<TextOpenWorldCreatorCalibrationEvidence>
  sourceFullPlaytest: VerifiedReceiptV1<TextOpenWorldCreatorFullPlaytestEvidenceV1>
  targetFullPlaytest: VerifiedReceiptV1<TextOpenWorldCreatorFullPlaytestEvidenceV1> | null
  sourceIssues: Awaited<ReturnType<typeof readIssues>>
  repairIssues: Awaited<ReturnType<typeof readIssues>>
  sourceLowScores: TextOpenWorldCreatorFullPlaytestAssessmentV1[]
  compatibility: ProductBuildCompatibilityReportV1
  sourceSessions: Array<ProductRuntimeSession & { id: number }>
  migratedSessions: Array<ProductRuntimeSession & { id: number }>
}

function updateReleaseBindingV1(
  release: Awaited<ReturnType<typeof verifyOwnedTextOpenWorldPlayerReleaseV1>>,
): TextOpenWorldCreatorUpdateVerificationEvidenceV1['sourceRelease'] {
  return {
    releaseUid: release.manifest.lineage.releaseUid,
    releaseVersion: release.release.version,
    releaseHash: release.manifest.releaseIdentityHash,
    packageHash: release.manifest.packageHash,
  }
}

interface ReleaseSaveCaptureV1 {
  session: ProductRuntimeSession & { id: number }
  sessionWitnessKey: string
  stateHash: string
  throughSequence: number
  sessionRowJson: string
  eventRowsJson: string
}

async function captureReleaseSaveV1(input: {
  scope: WorkspaceScope
  release: Awaited<ReturnType<typeof verifyOwnedTextOpenWorldPlayerReleaseV1>>
  session: ProductRuntimeSession & { id: number }
  throughSequence?: number
}): Promise<ReleaseSaveCaptureV1> {
  const { scope, release, session } = input
  if (session.projectId !== scope.projectId || session.worldId !== scope.worldId
    || session.workId !== scope.workId || session.kind !== 'text-open-world'
    || session.productBuildId != null || session.productReleaseId !== release.release.id
    || session.runtimeSourceHash !== release.manifest.packageHash) {
    fail(new SfProjectCopyText("/source_b414f73102c422c1722ef257",'更新验证存档没有固定在指定正式Release'))
  }
  const allEvents = await db.productRuntimeEvents.where('sessionId').equals(session.id).sortBy('sequence')
  const throughSequence = input.throughSequence ?? allEvents.length
  if (!Number.isSafeInteger(throughSequence) || throughSequence < 0
    || throughSequence > allEvents.length
    || allEvents.some((event, index) => event.projectId !== scope.projectId
      || event.sessionId !== session.id || event.sequence !== index + 1
      || (event.worldGroupId ?? null) !== (session.worldGroupId ?? null))) {
    fail(new SfProjectCopyText("/source_75f3793fcef16a13d059adab",'更新验证存档事件前缀不完整或越界'))
  }
  const events = allEvents.slice(0, throughSequence)
  const stateHash = throughSequence === allEvents.length
    ? (await readVerifiedProductRuntimeHeadV1(session)).stateHash
    : await replayTextOpenWorldMigrationSourceStateHashV1({ session, events, throughSequence })
  const eventStreamHash = await hashTextOpenWorldCreatorEventStreamV1(events)
  const portable = {
    releaseUid: release.manifest.lineage.releaseUid,
    releaseHash: release.manifest.releaseIdentityHash,
    runtimeSourceHash: session.runtimeSourceHash,
    seedHash: await hashProductProductionValueV2(session.seed),
    titleHash: await hashProductProductionValueV2(session.title),
    status: session.status,
    stateHash,
    eventStreamHash,
    throughSequence,
    startedAt: session.createdAt,
    updatedAt: session.updatedAt,
  }
  return {
    session,
    sessionWitnessKey: `save.${(await hashProductProductionValueV2(portable)).slice(0, 24)}`,
    stateHash,
    throughSequence,
    sessionRowJson: canonicalRows([session]),
    eventRowsJson: canonicalRows(allEvents),
  }
}

const EMPTY_UPDATE_READINESS: TextOpenWorldCreatorUpdateVerificationReadinessV1 = {
  required: false, ready: false, issue: null,
  sourceReleaseVersion: null, targetReleaseVersion: null, compatibility: null,
  sourceIssues: [], sourceLowScores: [], sourceSessionCandidates: [],
  migratedSessionCandidates: [], targetRouteWitnessKeys: [],
}

async function updateVerificationContextV1(input: {
  authority: BuildAuthorityV1
  targetFullPlaytest: VerifiedReceiptV1<TextOpenWorldCreatorFullPlaytestEvidenceV1> | null
}): Promise<{ context: UpdateVerificationContextV1 | null; readiness: TextOpenWorldCreatorUpdateVerificationReadinessV1 }> {
  const { authority } = input
  if (authority.build.sourceProductReleaseId == null) {
    return { context: null, readiness: structuredClone(EMPTY_UPDATE_READINESS) }
  }
  const sourceBuildRows = await db.productBuilds.where('productionId').equals(authority.production.id)
    .filter(row => row.releasedProductReleaseId === authority.build.sourceProductReleaseId).toArray()
  if (sourceBuildRows.length !== 1 || sourceBuildRows[0]?.id == null
    || sourceBuildRows[0].buildNumber >= authority.build.buildNumber) {
    fail(new SfProjectCopyText("/source_cecb3f3c8e8418cddbeac15c",'更新修复Build没有绑定唯一已发布源版本'))
  }
  const sourceBuild = sourceBuildRows[0] as ProductBuildRecordV1 & { id: number }
  const repairAuthorizations = []
  for (const command of authority.derivedCommandChain) {
    if (command.type !== 'authorize-text-open-world-creator-repair') continue
    repairAuthorizations.push(await parseTextOpenWorldCreatorRepairAuthorizationV1(command.resultJson))
  }
  if (!repairAuthorizations.length) fail(new SfProjectCopyText("/source_87aedb58ee2c996712a84935",'更新Build派生链缺少局部修复授权'))
  const derivedCommandHashes = [...new Set(await Promise.all(authority.derivedCommandChain.map(async command => (
    hashProductProductionValueV2({
      type: command.type,
      payloadHash: command.payloadHash,
      resultHash: await hashProductProductionValueV2(JSON.parse(command.resultJson)),
    })
  ))))].sort()
  const targetTaskKeys = [...new Set(repairAuthorizations.flatMap(row => row.impactPlan.targetTaskKeys))].sort()
  const staleTaskKeys = [...new Set(repairAuthorizations.flatMap(row => row.impactPlan.staleTaskKeys))].sort()
  const sourceReleaseRoot = await db.productReleases.get(authority.build.sourceProductReleaseId)
  if (!sourceReleaseRoot) fail(new SfProjectCopyText("/source_803207e79dc355d8f728bda0",'更新源Release不存在'))
  const sourceRelease = await verifyOwnedTextOpenWorldPlayerReleaseV1(authority.scope, sourceReleaseRoot)
  if (sourceRelease.manifest.productionProvenance.buildNumber !== sourceBuild.buildNumber
    || sourceRelease.manifest.packageHash !== sourceBuild.packageHash) {
    fail(new SfProjectCopyText("/source_7d1e6e44acbf90903bfaa735",'更新源Release与修复基线Build不闭合'))
  }
  const sourceAuthority: ReceiptAuthorityV1 = {
    scope: authority.scope,
    build: sourceBuild,
    buildBinding: buildBindingFromRow(authority.production.productionKey, sourceBuild),
  }
  const sourceCalibration = await latestCalibrationReceipt(sourceAuthority)
  if (sourceCalibration && sourceCalibration.status !== 'passed') fail(new SfProjectCopyText("/source_d6a0b2ed2cdf6137fbbe5544",'更新源版本独立校准尚未通过'))
  const sourceIssues = await readIssues(sourceAuthority)
  const sourceIssueSet = await currentIssueSet(sourceIssues)
  const sourceFullPlaytest = await readFullPlaytestReceipt({
    authority: sourceAuthority, calibrationReceipt: sourceCalibration, issueSet: sourceIssueSet,
  })
  if (!sourceCalibration || !sourceFullPlaytest || sourceFullPlaytest.status !== 'needs-human'
    || sourceFullPlaytest.evidence.outcome !== 'repair-required'
    || !bindingEquals(sourceFullPlaytest.evidence.build, sourceAuthority.buildBinding)) {
    fail(new SfProjectCopyText("/source_543dbcae6821bb424de97540",'已发布源版本缺少真人发现问题的完整试玩回执'))
  }
  const repairIssues = sourceIssues.filter(row => row.issue.evidence.severity === 'blocking'
    || (row.issue.evidence.severity === 'advisory' && !row.waiver))
  const sourceLowScores = sourceFullPlaytest.evidence.assessments.filter(row => row.rating < 3)
  if (repairIssues.length + sourceLowScores.length < 1) fail(new SfProjectCopyText("/source_fe90af1107efc9368b4f89d6",'源版本完整试玩没有需要修复的问题或低分项'))
  const runtimePackage = parseProductRuntimePackageV1(
    acceptedArtifactPayload<ProductRuntimePackageV1>(authority, 'text-open-world.runtime-package'),
  )
  const compatibility = await createProductBuildCompatibilityReportV1({
    previous: {
      buildNumber: sourceBuild.buildNumber,
      packageHash: sourceRelease.manifest.packageHash,
      runtimePackage: sourceRelease.manifest.runtimePackage,
    },
    current: {
      buildNumber: authority.build.buildNumber,
      packageHash: authority.build.packageHash,
      runtimePackage,
    },
  })
  let storedCompatibility: unknown
  try { storedCompatibility = JSON.parse(authority.build.compatibilityJson) }
  catch { fail(new SfProjectCopyText("/source_3fff766393bc52040eb25791",'更新Build兼容报告不是合法JSON')) }
  if (canonicalProductProductionJsonV2(storedCompatibility)
    !== canonicalProductProductionJsonV2(compatibility)) fail(new SfProjectCopyText("/source_5002d44d66f84390c862169b",'更新Build兼容报告与当前RuntimePackage复算不一致'))
  if (compatibility.migrationPolicy === 'initial-session') fail(new SfProjectCopyText("/source_f51d92678d63064e40aeada5",'修复Build不能使用首版存档策略'))
  let targetRelease: Awaited<ReturnType<typeof verifyOwnedTextOpenWorldPlayerReleaseV1>> | null = null
  if (authority.build.status === 'released' && authority.build.releasedProductReleaseId != null) {
    const targetReleaseRoot = await db.productReleases.get(authority.build.releasedProductReleaseId)
    if (!targetReleaseRoot) fail(new SfProjectCopyText("/source_6031108f8f1159f61d2b9dee",'修复版Release不存在'))
    targetRelease = await verifyOwnedTextOpenWorldPlayerReleaseV1(authority.scope, targetReleaseRoot)
    const parent = targetRelease.manifest.lineage.parentRelease
    if (targetRelease.manifest.productionProvenance.buildNumber !== authority.build.buildNumber
      || targetRelease.manifest.packageHash !== authority.build.packageHash
      || parent?.releaseUid !== sourceRelease.manifest.lineage.releaseUid
      || parent.releaseHash !== sourceRelease.manifest.releaseIdentityHash) {
      fail(new SfProjectCopyText("/source_e1919dfb30bbcedeb7865bd9",'修复版Release没有形成源版本的直接不可变后继'))
    }
  }
  const sourceSessions = (await db.productRuntimeSessions
    .where('productReleaseId').equals(sourceRelease.release.id!).toArray())
    .filter(row => row.id != null && row.projectId === authority.scope.projectId
      && row.worldId === authority.scope.worldId && row.workId === authority.scope.workId
      && row.productBuildId == null && row.runtimeSourceHash === sourceRelease.manifest.packageHash
      && row.kind === 'text-open-world') as Array<ProductRuntimeSession & { id: number }>
  const migratedSessions = targetRelease == null ? [] : (await db.productRuntimeSessions
    .where('productReleaseId').equals(targetRelease.release.id!).toArray())
    .filter(row => row.id != null && row.projectId === authority.scope.projectId
      && row.worldId === authority.scope.worldId && row.workId === authority.scope.workId
      && row.parentSessionId != null && sourceSessions.some(source => source.id === row.parentSessionId)
      && row.productBuildId == null && row.runtimeSourceHash === targetRelease!.manifest.packageHash
      && row.kind === 'text-open-world') as Array<ProductRuntimeSession & { id: number }>
  const issue = !input.targetFullPlaytest || input.targetFullPlaytest.status !== 'passed'
    || input.targetFullPlaytest.evidence.outcome !== 'accepted'
    ? updatePending.playtest.original
    : !targetRelease
      ? updatePending.release.original
      : sourceSessions.length < 1
        ? updatePending.session.original
        : null
  const sourceLowScoreReadiness = sourceLowScores.map(row => {
    const targetRating = input.targetFullPlaytest?.evidence.assessments
      .find(item => item.criterionKey === row.criterionKey)?.rating
    if (input.targetFullPlaytest?.status === 'passed'
      && (targetRating == null || targetRating < 3)) {
      fail(((sfDetailP024)=>new SfProjectCopyText("/source_578abfff765e8298769d1b5e",`修复版完整试玩没有把低分项提升到通过线:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(row.criterionKey)))
    }
    return {
      criterionKey: row.criterionKey,
      sourceRating: row.rating as 1 | 2,
      targetRating: (targetRating ?? 3) as 3 | 4 | 5,
    }
  })
  const readiness: TextOpenWorldCreatorUpdateVerificationReadinessV1 = {
    required: true, ready: issue == null, issue,
    sourceReleaseVersion: sourceRelease.release.version,
    targetReleaseVersion: targetRelease?.release.version ?? null,
    compatibility: {
      level: compatibility.level,
      migrationPolicy: compatibility.migrationPolicy,
      reportHash: compatibility.reportHash,
    },
    sourceIssues: repairIssues.map(row => ({
      sourceIssueReceiptHash: row.issue.receiptHash,
      issueKey: row.issue.evidence.issueKey,
      category: row.issue.evidence.category,
      severity: row.issue.evidence.severity,
      affectedStableKeys: [...row.issue.evidence.affectedStableKeys],
    })),
    sourceLowScores: sourceLowScoreReadiness,
    sourceSessionCandidates: sourceSessions.map(row => ({
      sessionId: row.id, title: row.title, status: row.status,
    })),
    migratedSessionCandidates: migratedSessions.map(row => ({
      sessionId: row.id, title: row.title, parentSessionId: row.parentSessionId!,
    })),
    targetRouteWitnessKeys: input.targetFullPlaytest?.evidence.routes
      .map(row => row.session.sessionWitnessKey) ?? [],
  }
  return {
    context: {
      sourceBuild, repairAuthorizations, derivedCommandHashes, targetTaskKeys, staleTaskKeys,
      sourceRelease, targetRelease, sourceCalibration, sourceFullPlaytest,
      targetFullPlaytest: input.targetFullPlaytest, sourceIssues, repairIssues,
      sourceLowScores, compatibility, sourceSessions, migratedSessions,
    },
    readiness,
  }
}

async function readUpdateVerificationReceipt(input: {
  authority: BuildAuthorityV1
  context: UpdateVerificationContextV1 | null
}): Promise<VerifiedReceiptV1<TextOpenWorldCreatorUpdateVerificationEvidenceV1> | null> {
  const receipt = await latestFixedReceipt({
    authority: input.authority, gateId: TEXT_OPEN_WORLD_CREATOR_UPDATE_VERIFICATION_GATE_ID_V1,
    verifierId: 'storyforge.creator-release-update-verification',
    policyId: UPDATE_VERIFICATION_POLICY_ID, statuses: ['passed'],
    parseEvidence: parseTextOpenWorldCreatorUpdateVerificationEvidenceV1,
  })
  const context = input.context
  if (!receipt || !context) return null
  const targetRelease = context.targetRelease
  const targetFullPlaytest = context.targetFullPlaytest
  if (!targetRelease || !targetFullPlaytest) return null
  const evidence = receipt.evidence
  const repairAuthorization = context.repairAuthorizations[context.repairAuthorizations.length - 1]!
  const expectedIssueHashes = context.repairIssues.map(row => row.issue.receiptHash).sort()
  const expectedLow = context.sourceLowScores.map(row => row.criterionKey).sort()
  const targetRouteKeys = targetFullPlaytest.evidence.routes
    .map(row => row.session.sessionWitnessKey).sort()
  const expectedIssueFacts = context.repairIssues.map(row => ({
    sourceIssueReceiptHash: row.issue.receiptHash,
    issueKey: row.issue.evidence.issueKey,
    category: row.issue.evidence.category,
    severity: row.issue.evidence.severity,
    affectedStableKeys: [...row.issue.evidence.affectedStableKeys],
  })).sort((left, right) => left.sourceIssueReceiptHash.localeCompare(right.sourceIssueReceiptHash))
  const actualIssueFacts = evidence.issueResolutions.map(row => ({
    sourceIssueReceiptHash: row.sourceIssueReceiptHash,
    issueKey: row.issueKey,
    category: row.category,
    severity: row.severity,
    affectedStableKeys: [...row.affectedStableKeys],
  }))
  const expectedLowFacts = context.sourceLowScores.map(row => ({
    criterionKey: row.criterionKey,
    sourceRating: row.rating,
    targetRating: targetFullPlaytest.evidence.assessments
      .find(item => item.criterionKey === row.criterionKey)?.rating,
  })).sort((left, right) => left.criterionKey.localeCompare(right.criterionKey))
  const actualLowFacts = evidence.lowScoreResolutions.map(row => ({
    criterionKey: row.criterionKey,
    sourceRating: row.sourceRating,
    targetRating: row.targetRating,
  }))
  const inputHashes = [
    context.sourceRelease.manifest.packageHash,
    input.authority.build.packageHash,
    context.sourceFullPlaytest.receiptHash,
    targetFullPlaytest.receiptHash,
    repairAuthorization.authorizationHash,
    repairAuthorization.impactPlanHash,
    ...context.derivedCommandHashes,
    context.compatibility.reportHash,
    evidence.saveWitness.sourceStateHash,
    ...(evidence.saveWitness.targetStateHash ? [evidence.saveWitness.targetStateHash] : []),
    ...(evidence.saveWitness.migrationPreviewHash ? [evidence.saveWitness.migrationPreviewHash] : []),
  ]
  const evidenceRefs = [
    context.sourceFullPlaytest.receiptHash,
    targetFullPlaytest.receiptHash,
    repairAuthorization.authorizationHash,
    repairAuthorization.impactPlanHash,
    ...context.derivedCommandHashes,
    context.compatibility.reportHash,
    ...expectedIssueHashes,
    ...targetRouteKeys,
    evidence.saveWitness.sourceSessionWitnessKey,
    evidence.saveWitness.sourceStateHash,
    ...(evidence.saveWitness.targetSessionWitnessKey ? [evidence.saveWitness.targetSessionWitnessKey] : []),
    ...(evidence.saveWitness.targetStateHash ? [evidence.saveWitness.targetStateHash] : []),
    ...(evidence.saveWitness.migrationPreviewHash ? [evidence.saveWitness.migrationPreviewHash] : []),
  ]
  if (!bindingEquals(evidence.targetBuild, input.authority.buildBinding)
    || !bindingEquals(evidence.sourceBuild,
      buildBindingFromRow(input.authority.production.productionKey, context.sourceBuild))
    || evidence.sourceFullPlaytestReceiptHash !== context.sourceFullPlaytest.receiptHash
    || evidence.targetFullPlaytestReceiptHash !== targetFullPlaytest.receiptHash
    || evidence.repairAuthorizationHash !== repairAuthorization.authorizationHash
    || evidence.impactPlanHash !== repairAuthorization.impactPlanHash
    || canonicalProductProductionJsonV2(evidence.derivedCommandHashes)
      !== canonicalProductProductionJsonV2(context.derivedCommandHashes)
    || canonicalProductProductionJsonV2(evidence.issueResolutions.map(row => row.sourceIssueReceiptHash).sort())
      !== canonicalProductProductionJsonV2(expectedIssueHashes)
    || canonicalProductProductionJsonV2(evidence.lowScoreResolutions.map(row => row.criterionKey).sort())
      !== canonicalProductProductionJsonV2(expectedLow)
    || canonicalProductProductionJsonV2(evidence.sourceRelease)
      !== canonicalProductProductionJsonV2(updateReleaseBindingV1(context.sourceRelease))
    || canonicalProductProductionJsonV2(evidence.targetRelease)
      !== canonicalProductProductionJsonV2(updateReleaseBindingV1(targetRelease))
    || canonicalProductProductionJsonV2(evidence.targetTaskKeys)
      !== canonicalProductProductionJsonV2(context.targetTaskKeys)
    || canonicalProductProductionJsonV2(evidence.staleTaskKeys)
      !== canonicalProductProductionJsonV2(context.staleTaskKeys)
    || canonicalProductProductionJsonV2(actualIssueFacts) !== canonicalProductProductionJsonV2(expectedIssueFacts)
    || canonicalProductProductionJsonV2(actualLowFacts) !== canonicalProductProductionJsonV2(expectedLowFacts)
    || evidence.issueResolutions.some(row => row.targetRouteWitnessKeys.some(key => !targetRouteKeys.includes(key)))
    || evidence.lowScoreResolutions.some(row => row.targetRouteWitnessKeys.some(key => !targetRouteKeys.includes(key)))
    || evidence.compatibility.reportHash !== context.compatibility.reportHash
    || evidence.compatibility.level !== context.compatibility.level
    || evidence.compatibility.migrationPolicy !== context.compatibility.migrationPolicy
    || receipt.gateReceipt.verifierKind !== 'human-evidence'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, inputHashes)
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, evidenceRefs)
    || receipt.gateReceipt.environmentHash !== null
    || receipt.gateReceipt.createdAt !== evidence.verifiedAt) fail(new SfProjectCopyText("/source_2379070d8700614307dd1492",'修复版更新验证回执与当前Release链不闭合'))
  return receipt
}

async function readCalibrationReceipt(
  authority: BuildAuthorityV1,
): Promise<VerifiedReceiptV1<TextOpenWorldCreatorCalibrationEvidence> | null> {
  const receipt = await latestCalibrationReceipt(authority)
  if (!receipt) return null
  const evidence = receipt.evidence
  const derived = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({
    scope: authority.scope, buildId: authority.build.id,
  })
  const generator = derived.contracts.start.preflight.providerBinding
  const quote = derived.contracts.start.preflight.priceQuote ?? fail(new SfProjectCopyText("/source_1fe57017b08efcc20ea91d0b",'校准Build缺少冻结价格快照'))
  const lineage = evidence.version === 2 ? await readTextOpenWorldCalibrationLineageV1({
    scope: authority.scope, productionId: authority.production.id, buildId: authority.build.id,
  }) : null
  const currentLedgerHash = lineage
    ? lineage.sources[lineage.sources.length - 1].usage.ledgerHash
    : await hashProductProductionValueV2(JSON.parse(authority.build.budgetLedgerJson))
  const additionalHashes = evidence.version === 2
    ? [await hashProductProductionValueV2(evidence.productionLineage),
      ...(evidence.reusedReviewReceiptHash ? [evidence.reusedReviewReceiptHash] : [])] : []
  if (evidence.version === 2 && lineage) {
    if (canonicalProductProductionJsonV2(evidence.productionLineage) !== canonicalProductProductionJsonV2(lineage.sources)
      || canonicalProductProductionJsonV2(evidence.productionUsage)
        !== canonicalProductProductionJsonV2(lineage.sources[lineage.sources.length - 1].usage)
      || canonicalProductProductionJsonV2(evidence.checks.filter(check =>
        ['production-call-usage-observed', 'production-budget-and-cost'].includes(check.key)))
        !== canonicalProductProductionJsonV2(textOpenWorldCalibrationLineageChecksV1(lineage.sources))) {
      fail(new SfProjectCopyText("/source_9cc05e682e720f971e12a365",'独立校准制作来源、用量或预算检查已变化'))
    }
    if (evidence.reusedReviewReceiptHash) {
      const row = await db.productQualityGateReceipts.where('[buildId+gateId+receiptHash]').equals([
        authority.build.id, TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1, evidence.reusedReviewReceiptHash,
      ]).first()
      if (row?.id == null) fail(new SfProjectCopyText("/source_a763d62d0d3c7ff73917ec8a",'复核缺少原始独立评分回执'))
      const previous = await latestCalibrationReceipt(authority, row as ProductQualityGateReceiptRecordV1 & { id: number })
      if (previous?.evidence.version !== 1) fail(new SfProjectCopyText("/source_cad3db34c93010c035844d60",'复核只能引用原始v1评分，不能形成回执循环'))
      await verifyReusedCalibrationReview(authority, previous, buildTextOpenWorldCreatorCalibrationContextV1({
        ...calibrationArtifacts(authority), buildPackageHash: authority.build.packageHash,
      }), { provider: generator.provider, model: generator.model, bindingHash: generator.bindingHash })
      if (canonicalProductProductionJsonV2(previous.evidence.independentReview)
        !== canonicalProductProductionJsonV2(evidence.independentReview)) fail(new SfProjectCopyText("/source_1c11843aea291c96965016fc",'复核改写了原始模型评分'))
    }
  }
  const semanticReview = acceptedArtifactPayload<TextOpenWorldSemanticReviewV1>(authority, 'text-open-world.semantic-review')
  if (!bindingEquals(evidence.build, authority.buildBinding)
    || evidence.generator.provider !== generator.provider || evidence.generator.model !== generator.model
    || evidence.generator.bindingHash !== generator.bindingHash
    || evidence.productionUsage.priceQuoteHash !== quote.quoteHash
    || evidence.productionUsage.priceQuoteSource !== quote.source
    || evidence.productionUsage.priceQuoteAsOf !== quote.asOf
    || evidence.productionUsage.ledgerHash !== currentLedgerHash
    || evidence.productionSemanticReview.reviewHash !== semanticReview.semanticReviewHash
    || canonicalProductProductionJsonV2(evidence.productionSemanticReview.scores)
      !== canonicalProductProductionJsonV2(semanticReview.scores.filter(score => (
        ['mainline-arc', 'significant-stories', 'repetition', 'duration-and-guidance'].includes(score.metricKey)
      )))
    || (evidence.independentReview.provider === evidence.generator.provider
      && evidence.independentReview.model === evidence.generator.model)
    || !plausibleRealProviderIdentity(evidence.generator.provider, evidence.generator.model)
    || !plausibleRealProviderIdentity(evidence.independentReview.provider, evidence.independentReview.model)
    || receipt.status !== (evidence.passed ? 'passed' : 'failed')
    || receipt.gateReceipt.verifierKind !== (evidence.version === 2 && evidence.reusedReviewReceiptHash
      ? 'deterministic' : 'provider-review')
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [
      authority.build.packageHash,
      acceptedArtifactHash(authority, 'text-open-world.mainline-thread'),
      acceptedArtifactHash(authority, 'text-open-world.significant-threads'),
      acceptedArtifactHash(authority, 'text-open-world.region-narrative-packs'),
      acceptedArtifactHash(authority, 'text-open-world.scene-scripts'),
      acceptedArtifactHash(authority, 'text-open-world.content-budget'),
      acceptedArtifactHash(authority, 'text-open-world.semantic-review'),
      evidence.generator.bindingHash, evidence.productionUsage.priceQuoteHash,
      evidence.productionUsage.ledgerHash, evidence.independentReview.inputHash,
      evidence.independentReview.outputHash,
      ...additionalHashes,
    ])
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, [
      evidence.productionSemanticReview.reviewHash,
      evidence.independentReview.inputHash, evidence.independentReview.outputHash,
      evidence.productionUsage.ledgerHash,
      ...additionalHashes,
    ])
    || receipt.gateReceipt.environmentHash !== null
    || receipt.gateReceipt.createdAt !== evidence.evaluatedAt) fail(new SfProjectCopyText("/source_0686147887d48a881c1b3b03",'发布校准回执与当前Build/模型/账本不闭合'))
  return receipt
}

async function readSemanticDecisionReceipt(authority: BuildAuthorityV1): Promise<VerifiedReceiptV1<TextOpenWorldCreatorSemanticDecisionEvidenceV1> | null> {
  const receipt = await latestFixedReceipt({
    authority, gateId: TEXT_OPEN_WORLD_CREATOR_SEMANTIC_GATE_ID_V1,
    verifierId: 'storyforge.creator-human-quality-review', policyId: SEMANTIC_POLICY_ID,
    statuses: ['passed', 'waived'], parseEvidence: parseTextOpenWorldCreatorSemanticDecisionEvidenceV1,
  })
  if (!receipt) return null
  const expectedReviews = authority.reviews.map(review => ({
    reviewKind: review.reviewKind,
    artifactHash: review.artifactHash,
    reviewHash: review.reviewHash,
    minimumScore: review.minimumScore,
    verdict: 'pass' as const,
    findingKeys: review.findings.map(finding => finding.findingKey).sort(),
  }))
  if (!bindingEquals(receipt.evidence.build, authority.buildBinding)
    || canonicalProductProductionJsonV2(receipt.evidence.reviews) !== canonicalProductProductionJsonV2(expectedReviews)
    || receipt.status !== (receipt.evidence.decision === 'passed' ? 'passed' : 'waived')
    || receipt.gateReceipt.verifierKind !== 'human-evidence'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [
      authority.build.packageHash,
      ...authority.reviews.flatMap(review => [review.artifactHash, review.reviewHash]),
    ])
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, authority.reviews.flatMap(review => [
      review.reviewHash, ...review.findings.map(finding => finding.findingKey),
    ]))
    || receipt.gateReceipt.environmentHash !== null
    || receipt.gateReceipt.createdAt !== receipt.evidence.confirmedAt) fail(new SfProjectCopyText("/source_c7392d407cb5379e8cc6b6b5",'语义发布决定与当前双评审不闭合'))
  const findingKeys = authority.reviews.flatMap(review => review.findings.map(finding => finding.findingKey)).sort()
  const waiverKeys = receipt.evidence.waivers.map(waiver => waiver.findingKey).sort()
  if (findingKeys.length !== waiverKeys.length || findingKeys.some((key, index) => key !== waiverKeys[index])) {
    fail(new SfProjectCopyText("/source_600a1821998621856c38329f",'语义发布决定未逐项覆盖当前建议finding'))
  }
  return receipt
}

async function readReleaseQualityReceipt(input: {
  authority: BuildAuthorityV1
  hardReceipt: VerifiedReceiptV1<TextOpenWorldCreatorHardGateEvidenceV1> | null
  calibrationReceipt: VerifiedReceiptV1<TextOpenWorldCreatorCalibrationEvidence> | null
  semanticReceipt: VerifiedReceiptV1<TextOpenWorldCreatorSemanticDecisionEvidenceV1> | null
  grayboxReceipt: VerifiedReceiptV1<TextOpenWorldCreatorGrayboxEvidenceV1> | null
  issueSet: Awaited<ReturnType<typeof currentIssueSet>>
  visual: Awaited<ReturnType<typeof visualReviewGate>>
}): Promise<VerifiedReceiptV1<TextOpenWorldCreatorReleaseQualityEvidenceV1> | null> {
  const receipt = await latestFixedReceipt({
    authority: input.authority, gateId: TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1,
    verifierId: 'storyforge.creator-release-quality-join', policyId: RELEASE_QUALITY_POLICY_ID,
    statuses: ['passed'], parseEvidence: parseTextOpenWorldCreatorReleaseQualityEvidenceV1,
  })
  if (!receipt || !input.hardReceipt || !input.calibrationReceipt
    || input.calibrationReceipt.status !== 'passed' || !input.semanticReceipt || !input.grayboxReceipt
    || (input.visual.required && input.visual.receipt?.status !== 'passed')) return null
  const evidence = receipt.evidence
  if (!bindingEquals(evidence.build, input.authority.buildBinding)
    || (input.visual.required && evidence.version !== 2)
    || (evidence.version === 2 && (evidence.calibrationReceiptHash !== input.calibrationReceipt.receiptHash
      || evidence.visualReviewReceiptHash !== (input.visual.receipt?.receiptHash ?? null)))
    || evidence.hardGateReceiptHash !== input.hardReceipt.receiptHash
    || evidence.semanticDecisionReceiptHash !== input.semanticReceipt.receiptHash
    || evidence.grayboxReceiptHash !== input.grayboxReceipt.receiptHash
    || canonicalProductProductionJsonV2(evidence.issueReceiptHashes) !== canonicalProductProductionJsonV2(input.issueSet.issueReceiptHashes)
    || canonicalProductProductionJsonV2(evidence.issueWaiverReceiptHashes) !== canonicalProductProductionJsonV2(input.issueSet.issueWaiverReceiptHashes)
    || evidence.issueSetHash !== input.issueSet.issueSetHash
    || receipt.gateReceipt.verifierKind !== 'deterministic'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [
      input.authority.build.packageHash, input.authority.build.previewHash,
      input.hardReceipt.receiptHash, input.calibrationReceipt.receiptHash, input.semanticReceipt.receiptHash,
      input.grayboxReceipt.receiptHash, input.issueSet.issueSetHash,
      ...(input.visual.receipt ? [input.visual.receipt.receiptHash] : []),
    ])
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, [
      input.hardReceipt.receiptHash, input.calibrationReceipt.receiptHash, input.semanticReceipt.receiptHash,
      input.grayboxReceipt.receiptHash, ...input.issueSet.issueReceiptHashes,
      ...input.issueSet.issueWaiverReceiptHashes,
      ...(input.visual.receipt ? [input.visual.receipt.receiptHash] : []),
    ])
    || receipt.gateReceipt.environmentHash !== null
    || receipt.gateReceipt.createdAt !== evidence.completedAt) return null
  return receipt
}

async function readQualityWorkspaceWithAuthority(authority: BuildAuthorityV1): Promise<{
  workspace: TextOpenWorldCreatorQualityWorkspaceV1
  internal: {
    visual: Awaited<ReturnType<typeof visualReviewGate>>
    issues: Awaited<ReturnType<typeof readIssues>>
    hardReceipt: VerifiedReceiptV1<TextOpenWorldCreatorHardGateEvidenceV1> | null
    calibrationReceipt: VerifiedReceiptV1<TextOpenWorldCreatorCalibrationEvidence> | null
    semanticReceipt: VerifiedReceiptV1<TextOpenWorldCreatorSemanticDecisionEvidenceV1> | null
    grayboxReceipt: VerifiedReceiptV1<TextOpenWorldCreatorGrayboxEvidenceV1> | null
    fullPlaytestReceipt: VerifiedReceiptV1<TextOpenWorldCreatorFullPlaytestEvidenceV1> | null
    updateContext: UpdateVerificationContextV1 | null
    updateVerificationReceipt: VerifiedReceiptV1<TextOpenWorldCreatorUpdateVerificationEvidenceV1> | null
    releaseReceipt: VerifiedReceiptV1<TextOpenWorldCreatorReleaseQualityEvidenceV1> | null
    issueSet: Awaited<ReturnType<typeof currentIssueSet>>
  }
}> {
  const [grayboxCandidates, issues, calibrationState] = await Promise.all([
    listGrayboxCandidates(authority), readIssues(authority), calibrationReadiness(authority),
  ])
  const hardReceipt = await latestFixedReceipt({
    authority, gateId: TEXT_OPEN_WORLD_CREATOR_HARD_GATE_ID_V1,
    verifierId: 'storyforge.creator-deterministic-hard-gates', policyId: HARD_GATE_POLICY_ID,
    statuses: ['passed'], parseEvidence: parseTextOpenWorldCreatorHardGateEvidenceV1,
  })
  if (hardReceipt && (!bindingEquals(hardReceipt.evidence.build, authority.buildBinding)
    || hardReceipt.evidence.governanceSnapshotHash !== authority.governanceSnapshotHash
    || canonicalProductProductionJsonV2(hardReceipt.evidence.checks) !== canonicalProductProductionJsonV2(authority.hardChecks)
    || hardReceipt.gateReceipt.verifierKind !== 'deterministic'
    || !stringListsEqual(hardReceipt.gateReceipt.inputHashes, [
      authority.build.packageHash, authority.build.previewHash, authority.build.manifestHash,
      authority.build.qualityReportHash, authority.buildBinding.rootTerminalReceiptHash,
      authority.governanceSnapshotHash,
    ])
    || !stringListsEqual(hardReceipt.gateReceipt.evidenceRefs,
      authority.hardChecks.flatMap(check => check.evidenceHashes))
    || hardReceipt.gateReceipt.environmentHash !== null
    || hardReceipt.gateReceipt.createdAt !== hardReceipt.evidence.evaluatedAt)) {
    fail(new SfProjectCopyText("/source_e0cb8717ba5742dccb4a92ea",'硬门回执与当前治理快照不闭合'))
  }
  const [calibrationReceipt, semanticReceipt, grayboxReceipt] = await Promise.all([
    readCalibrationReceipt(authority), readSemanticDecisionReceipt(authority), readGrayboxReceipt(authority),
  ])
  const issueSet = await currentIssueSet(issues)
  const visual = await visualReviewGate(authority)
  const fullPlaytestReceipt = await readFullPlaytestReceipt({ authority, calibrationReceipt, issueSet })
  const updateState = await updateVerificationContextV1({
    authority, targetFullPlaytest: fullPlaytestReceipt,
  })
  const updateVerificationReceipt = await readUpdateVerificationReceipt({
    authority, context: updateState.context,
  })
  const releaseReceipt = await readReleaseQualityReceipt({
    authority, hardReceipt, calibrationReceipt, semanticReceipt, grayboxReceipt, issueSet, visual,
  })
  const modelFindings = authority.reviews.flatMap(review => review.findings)
  const blockers: string[] = []
  if (visual.required && visual.receipt?.status !== 'passed') blockers.push(getProjectCopy().text('/source_bafcc74e8b1e225a9fe27f39'))
  if (authority.hardChecks.some(check => !check.passed)) blockers.push(getProjectCopy().text('/source_f34d497d1a1fdaf0607f5627'))
  if (authority.reviews.some(review => review.verdict !== 'pass')) blockers.push(getProjectCopy().text('/source_2b8e7ad613d712313d004126'))
  if (!calibrationReceipt) blockers.push(calibrationState.readiness.ready
    ? getProjectCopy().text('/source_5ebbe47f76d73f455578ca0b')
    : getProjectCopy().text('/source_9c7116ae84962383ccfaa843', { p0: `${(calibrationState.readiness.issue)}` }))
  else if (calibrationReceipt.status !== 'passed') blockers.push(
    getProjectCopy().text('/source_9cfbea04dc940dabce950c5c', { p0: `${(calibrationReceipt.evidence.checks.filter(check => !check.passed).map(check => check.summary).join('；'))}` }),
  )
  if (!grayboxReceipt) blockers.push(getProjectCopy().text('/source_1a0d4e477b987bf9b1e3978c'))
  if (!semanticReceipt) blockers.push(modelFindings.length
    ? getProjectCopy().text('/source_8eae0996b0bf63961e539714')
    : getProjectCopy().text('/source_48cf74448d2e37bf22cb5543'))
  const blockingIssues = issues.filter(row => row.issue.evidence.severity === 'blocking')
  const unwaivedAdvisories = issues.filter(row => row.issue.evidence.severity === 'advisory' && !row.waiver)
  if (blockingIssues.length) blockers.push(getProjectCopy().text('/source_b602f142532e684e4cb54509', { p0: blockingIssues.length }))
  if (unwaivedAdvisories.length) blockers.push(getProjectCopy().text('/source_7b48da65a572ba72e2830ec5', { p0: unwaivedAdvisories.length }))
  if (!releaseReceipt && blockers.length === 0) blockers.push(getProjectCopy().text('/source_21c0e4cc5039327ba78e8a81'))
  return {
    workspace: {
      schema: 'storyforge.text-open-world-creator-quality-workspace', version: 1,
      productionId: authority.production.id, buildId: authority.build.id,
      build: authority.buildBinding, buildStatus: authority.build.status,
      governanceSnapshotHash: authority.governanceSnapshotHash,
      hardChecks: structuredClone(authority.hardChecks),
      hardGatesPassed: authority.hardChecks.every(check => check.passed),
      reviews: structuredClone(authority.reviews), modelFindings: structuredClone(modelFindings),
      calibrationReadiness: structuredClone(calibrationState.readiness),
      calibrationReceipt: publicReceipt(calibrationReceipt),
      grayboxCandidates, grayboxReceipt: publicReceipt(grayboxReceipt),
      fullPlaytestReceipt: publicReceipt(fullPlaytestReceipt),
      updateVerificationReadiness: structuredClone(updateState.readiness),
      updateVerificationReceipt: publicReceipt(updateVerificationReceipt),
      issues: issues.map(row => ({
        receipt: publicReceipt(row.issue)!, waiver: publicReceipt(row.waiver),
        blocksRelease: row.issue.evidence.severity === 'blocking' || !row.waiver,
        portableJson: row.issue.gateReceipt.measuredJson,
      })),
      semanticDecisionReceipt: publicReceipt(semanticReceipt),
      releaseQualityReceipt: publicReceipt(releaseReceipt),
      releaseQualityReady: releaseReceipt != null,
      blockers,
    },
    internal: {
      issues, hardReceipt, calibrationReceipt, semanticReceipt, grayboxReceipt, visual,
      fullPlaytestReceipt, updateContext: updateState.context, updateVerificationReceipt,
      releaseReceipt, issueSet,
    },
  }
}

export async function readTextOpenWorldCreatorQualityWorkspaceV1(input: {
  scope: WorkspaceScope
  productionId: number
  expectedBuildId?: number
}): Promise<TextOpenWorldCreatorQualityWorkspaceV1> {
  const authority = await loadBuildAuthority(input)
  return (await readQualityWorkspaceWithAuthority(authority)).workspace
}

type CalibrationFacts = Pick<TextOpenWorldCreatorCalibrationEvidence, 'generator' | 'independentReview' |
  'productionSemanticReview' | 'templateDifferentiation' | 'contentDuration'>

function calibrationDescriptions(
  generator: Pick<CalibrationFacts['generator'], 'model' | 'provider'>,
  independentReview: CalibrationFacts['independentReview'],
  productionSemanticScores: CalibrationFacts['productionSemanticReview']['scores'],
  templateDifferentiation: CalibrationFacts['templateDifferentiation'],
  contentDuration: CalibrationFacts['contentDuration'],
) {
  return {
    'real-independent-provider-identities': new SfProjectCopyText('/source_22198ff41828b418df96da1f',
      `生成器 ${generator.provider}/${generator.model}；独立评审 ${independentReview.provider}/${independentReview.model}。`,
      { p0: generator.provider, p1: generator.model, p2: independentReview.provider, p3: independentReview.model }),
    'production-semantic-release-line': new SfProjectCopyText('/source_d155abfcd7222dcda71a67ab',
      `正式语义评审四项最低 ${Math.min(...productionSemanticScores.map(score => score.score))} 分。`,
      { p0: Math.min(...productionSemanticScores.map(score => score.score)) }),
    'independent-narrative-release-line': new SfProjectCopyText('/source_99ca1787aa715bbe088be55e',
      `独立复评三项最低 ${Math.min(...independentReview.scores.map(score => score.score))} 分。`,
      { p0: Math.min(...independentReview.scores.map(score => score.score)) }),
    'three-distinct-variants-per-template': new SfProjectCopyText('/source_12b641b65b3e268523d96f81',
      `${templateDifferentiation.templateCount}个模板/${templateDifferentiation.variantCount}个变体；最少${templateDifferentiation.minimumVariantsPerTemplate}份，最大文本相似度${(templateDifferentiation.maximumPairSimilarityBasisPoints / 100).toFixed(1)}%。`,
      { p0: templateDifferentiation.templateCount, p1: templateDifferentiation.variantCount, p2: templateDifferentiation.minimumVariantsPerTemplate, p3: (templateDifferentiation.maximumPairSimilarityBasisPoints / 100).toFixed(1) }),
    'authored-duration-inventory': new SfProjectCopyText('/source_8aef283fd9d2bfecc04c3d2f',
      `主线${contentDuration.mainlineMinutes}分钟、可选库存${contentDuration.optionalInventoryMinutes}分钟、总创作库存${contentDuration.totalAuthoredMinutes}分钟；均为结构估算，不冒充真人时长。`,
      { p0: contentDuration.mainlineMinutes, p1: contentDuration.optionalInventoryMinutes, p2: contentDuration.totalAuthoredMinutes }),
  }
}

// Verified summaries can be reconstructed without changing the original receipt.
// A historical or unknown description must remain as recorded.
export function calibrationDisplayChecks(evidence: TextOpenWorldCreatorCalibrationEvidence, locale: LangCode) {
  if (locale === 'zh-CN') return evidence.checks
  const descriptions: Record<string, SfProjectCopyText> = evidence.generator && evidence.productionSemanticReview
    ? calibrationDescriptions(evidence.generator, evidence.independentReview, evidence.productionSemanticReview.scores,
      evidence.templateDifferentiation, evidence.contentDuration) : {}
  const lineage = evidence.version === 2 ? textOpenWorldCalibrationLineageChecksV1(evidence.productionLineage) : []
  const displayed = evidence.version === 2 ? textOpenWorldCalibrationLineageChecksV1(evidence.productionLineage, locale) : []
  return evidence.checks.map(check => {
    const copy = Object.prototype.hasOwnProperty.call(descriptions, check.key) && descriptions[check.key]
    if (copy && copy.original === check.summary) return { ...check, summary: copy.formatNative(locale) }
    const index = lineage.findIndex(row => row.key === check.key && row.summary === check.summary && row.passed === check.passed)
    return index < 0 ? check : { ...check, summary: displayed[index].summary }
  })
}

export async function previewTextOpenWorldCreatorCalibrationV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
}) {
  const authority = await loadBuildAuthority({ ...input, expectedBuildId: input.buildId })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  const [{ readiness }, previous] = await Promise.all([calibrationReadiness(authority), latestCalibrationReceipt(authority)])
  return {
    productionId: authority.production.id, buildId: authority.build.id, buildNumber: authority.build.buildNumber,
    packageHash: authority.build.packageHash, governanceSnapshotHash: authority.governanceSnapshotHash,
    stateRevision: authority.build.stateRevision, ledgerHash: await hashProductProductionValueV2(JSON.parse(authority.build.budgetLedgerJson)),
    ready: readiness.ready, generator: readiness.generator, grader: readiness.grader,
    latest: previous ? { receiptHash: previous.receiptHash, status: previous.status, version: previous.evidence.version } : null,
  }
}

export async function recordTextOpenWorldCreatorCalibrationV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  signal?: AbortSignal
  reuseReceiptHash?: string
}, dependencies: {
  runReview?: typeof runTextOpenWorldCreatorIndependentCalibrationReviewV1
  now?: () => number
  assertMayUseReviewConfig?: (config: Awaited<ReturnType<typeof calibrationReadiness>>['graderConfig']) => Promise<void>
  commit?: ProductQualityGateCommitAuthorityV1
} = {}): Promise<TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorCalibrationEvidence>> {
  const instructionLocale = getLang()
  input = { ...input, scope: structuredClone(input.scope) }
  dependencies = { ...dependencies }
  const authority = await loadBuildAuthority({
    scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId,
  })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  const state = await calibrationReadiness(authority, !input.reuseReceiptHash)
  if (!input.reuseReceiptHash && !state.readiness.ready) fail(state.readiness.issue ?? new SfForwardedCopy("/source_c337cfa1b11c65717b30a462",'独立校准尚未就绪'))
  const { mainline, significant, regions, quests, director, scenes, contentBudget, semanticReview } = calibrationArtifacts(authority)
  const context: TextOpenWorldCreatorCalibrationReviewContextV1 = buildTextOpenWorldCreatorCalibrationContextV1({
    buildPackageHash: authority.build.packageHash, mainline, significant, regions, quests, director, scenes, contentBudget,
  })
  const templateDifferentiation = projectTextOpenWorldTemplateDifferentiationV1({ regions, quests, director, scenes })
  const contentDuration = projectTextOpenWorldContentDurationV1(contentBudget)
  const lineage = await readTextOpenWorldCalibrationLineageV1({
    scope: authority.scope, productionId: authority.production.id, buildId: authority.build.id,
  })
  const productionUsage = lineage.sources[lineage.sources.length - 1].usage
  const previous = input.reuseReceiptHash ? await latestCalibrationReceipt(authority) : null
  if (input.reuseReceiptHash && previous?.receiptHash !== input.reuseReceiptHash) {
    fail(new SfProjectCopyText("/source_a28a18734e8aaecac3a74c4f",'复核必须引用当前Build最新的原始v1评分'))
  }
  if (previous) await verifyReusedCalibrationReview(authority, previous, context, {
    provider: state.generator.provider, model: state.generator.model, bindingHash: state.generator.bindingHash,
  })
  const semanticMetrics = new Set(['mainline-arc', 'significant-stories', 'repetition', 'duration-and-guidance'])
  const productionSemanticScores = semanticReview.scores.filter(score => semanticMetrics.has(score.metricKey))
  if (productionSemanticScores.length !== semanticMetrics.size) fail(new SfProjectCopyText("/source_5dd7e42ad3fc32f9b1f20026",'正式语义评审缺少G7-11所需指标'))
  // Resolve all deterministic evidence before spending a provider call. A
  // ledger/schema failure must not discard an otherwise valid model review.
  if (!previous) await dependencies.assertMayUseReviewConfig?.(state.graderConfig)
  const independentReview = previous?.evidence.independentReview ?? await (dependencies.runReview ?? runTextOpenWorldCreatorIndependentCalibrationReviewV1)({
    projectId: authority.scope.projectId, config: state.graderConfig,
    frozenResolution: state.graderResolution, context, signal: input.signal, instructionLocale,
  })
  if (!previous && (independentReview.provider !== state.readiness.grader.provider
    || independentReview.model !== state.readiness.grader.model)) fail(new SfProjectCopyText("/source_2a03aa3c3a21dd163b64ad9f",'独立grader返回身份与冻结路由不一致'))
  const descriptions = calibrationDescriptions(state.readiness.generator, independentReview,
    productionSemanticScores, templateDifferentiation, contentDuration)
  const checks: TextOpenWorldCreatorCalibrationEvidence['checks'] = [
    {
      key: 'real-independent-provider-identities',
      passed: plausibleRealProviderIdentity(state.generator.provider, state.generator.model)
        && plausibleRealProviderIdentity(independentReview.provider, independentReview.model)
        && (independentReview.provider !== state.generator.provider || independentReview.model !== state.generator.model),
      summary: descriptions['real-independent-provider-identities'].original,
    },
    {
      key: 'production-semantic-release-line',
      passed: productionSemanticScores.every(score => score.score >= 70),
      summary: descriptions['production-semantic-release-line'].original,
    },
    {
      key: 'independent-narrative-release-line',
      passed: independentReview.scores.every(score => score.score >= 70),
      summary: descriptions['independent-narrative-release-line'].original,
    },
    {
      key: 'three-distinct-variants-per-template',
      passed: templateDifferentiation.templateCount > 0
        && templateDifferentiation.minimumVariantsPerTemplate >= 3
        && templateDifferentiation.exactDuplicateTitleCount === 0
        && templateDifferentiation.exactDuplicateDescriptionCount === 0
        && templateDifferentiation.maximumPairSimilarityBasisPoints <= 8_500,
      summary: descriptions['three-distinct-variants-per-template'].original,
    },
    {
      key: 'authored-duration-inventory',
      passed: contentDuration.mainlineMinutes >= contentDuration.requestedMainlineMinimum
        && contentDuration.mainlineMinutes <= contentDuration.requestedMainlineMaximum
        && contentDuration.optionalInventoryMinutes >= contentDuration.requestedOptionalMinimum
        && contentDuration.optionalInventoryMinutes <= contentDuration.requestedOptionalMaximum
        && contentDuration.totalAuthoredMinutes >= contentDuration.typicalPlaythroughMinutes,
      summary: descriptions['authored-duration-inventory'].original,
    },
    ...textOpenWorldCalibrationLineageChecksV1(lineage.sources),
  ]
  const evaluatedAt = Math.max(1, Math.round((dependencies.now ?? Date.now)()))
  const evidence = parseTextOpenWorldCreatorCalibrationEvidence({
    schema: 'storyforge.text-open-world-creator-calibration-evidence', version: 2,
    build: authority.buildBinding,
    generator: {
      provider: state.generator.provider, model: state.generator.model,
      bindingHash: state.generator.bindingHash,
    },
    independentReview,
    productionSemanticReview: {
      reviewHash: semanticReview.semanticReviewHash,
      scores: productionSemanticScores.map(score => ({ ...score })),
    },
    templateDifferentiation, contentDuration, productionUsage, checks,
    productionLineage: lineage.sources, reusedReviewReceiptHash: previous?.receiptHash ?? null,
    passed: checks.every(check => check.passed), evaluatedAt,
  })
  const additionalHashes = [await hashProductProductionValueV2(lineage.sources),
    ...(previous ? [previous.receiptHash] : [])]
  const receipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1,
    verifierId: 'storyforge.creator-independent-release-calibration',
    verifierKind: previous ? 'deterministic' : 'provider-review',
    inputHashes: [
      authority.build.packageHash,
      acceptedArtifactHash(authority, 'text-open-world.mainline-thread'),
      acceptedArtifactHash(authority, 'text-open-world.significant-threads'),
      acceptedArtifactHash(authority, 'text-open-world.region-narrative-packs'),
      acceptedArtifactHash(authority, 'text-open-world.scene-scripts'),
      acceptedArtifactHash(authority, 'text-open-world.content-budget'),
      acceptedArtifactHash(authority, 'text-open-world.semantic-review'),
      evidence.generator.bindingHash, evidence.productionUsage.priceQuoteHash,
      evidence.productionUsage.ledgerHash, evidence.independentReview.inputHash,
      evidence.independentReview.outputHash,
      ...additionalHashes,
    ],
    environmentHash: null, evidence, status: evidence.passed ? 'passed' : 'failed',
    policyId: CALIBRATION_LINEAGE_POLICY_ID,
    evidenceRefs: [
      evidence.productionSemanticReview.reviewHash,
      evidence.independentReview.inputHash, evidence.independentReview.outputHash,
      evidence.productionUsage.ledgerHash,
      ...additionalHashes,
    ],
    createdAt: evaluatedAt,
  })
  const pending = pendingReceiptRow(authority, receipt, dependencies.commit)
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productBuilds,
    db.productBuildArtifacts, db.productQualityGateReceipts, ...textOpenWorldCalibrationProofTablesV1(),
  ), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    await assertTextOpenWorldCalibrationLineageUnchangedV1(lineage)
    await dependencies.commit?.assertMayCommit()
    if (previous && canonicalProductProductionJsonV2(await db.productQualityGateReceipts.get(previous.rowId))
      !== canonicalProductProductionJsonV2(previous.row)) fail(new SfProjectCopyText("/source_77c6c72eea4f0a9322babc22",'原始独立评分在复核期间已变化'))
    const existing = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([authority.build.id, receipt.gateId, receipt.receiptHash]).first()
    if (existing?.id != null) return existing as ProductQualityGateReceiptRecordV1 & { id: number }
    const id = await db.productQualityGateReceipts.add(pending) as number
    await dependencies.commit?.assertMayCommit()
    return { ...pending, id }
  })
  const verified = await verifyGenericReceiptRow({
    row: stored, authority, gateId: TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1,
    verifierId: 'storyforge.creator-independent-release-calibration', policyId: CALIBRATION_LINEAGE_POLICY_ID,
    statuses: ['passed', 'failed'], parseEvidence: parseTextOpenWorldCreatorCalibrationEvidence,
  })
  return publicReceipt(verified)!
}

type CreatorRouteWitness = Pick<TextOpenWorldCreatorGrayboxSessionEvidenceV1, 'eventStreamHash' | 'currentStateHash'> & { sessionId: number }

function assertCreatorRouteWitnesses(candidates: TextOpenWorldCreatorGrayboxCandidateV1[], expected: CreatorRouteWitness[] | undefined) {
  if (!expected) return
  const bySession = new Map(expected.map(item => [item.sessionId, item]))
  if (bySession.size !== candidates.length || expected.length !== candidates.length || candidates.some(({ sessionId, witness }) => {
    const reviewed = bySession.get(sessionId)
    return reviewed?.eventStreamHash !== witness.eventStreamHash || reviewed?.currentStateHash !== witness.currentStateHash
  })) fail(new SfProjectCopyText('/source_c653793a4deb8ea0fa84bc36', '已复核的试玩路线事件或存档状态已变化'))
}

export async function recordTextOpenWorldCreatorGrayboxV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  sessionIds: number[]
  expectedRouteWitnesses?: CreatorRouteWitness[]
  environment: TextOpenWorldCreatorGrayboxEnvironmentV1
  humanChecks: TextOpenWorldCreatorGrayboxHumanChecksV1
  authorNote: string
}, commit?: ProductQualityGateCommitAuthorityV1): Promise<TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorGrayboxEvidenceV1>> {
  input = structuredClone(input)
  const authority = await loadBuildAuthority({ scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  const sessionIds = [...new Set(input.sessionIds)]
  if (sessionIds.length !== input.sessionIds.length || sessionIds.length < 1 || sessionIds.length > 6
    || sessionIds.some(id => !Number.isInteger(id) || id < 1)) fail(new SfProjectCopyText("/source_80f9fbc23f6c97d2c26dd534",'灰盒Session选择无效'))
  const sessionRows = await db.productRuntimeSessions.bulkGet(sessionIds)
  if (sessionRows.some(row => !row || row.id == null)) fail(new SfProjectCopyText("/source_a01cbc9afdb9727abcf532e5",'灰盒Session不存在'))
  const witnesses = await Promise.all(sessionRows.map(row => createSessionWitness({
    authority, session: row as ProductRuntimeSession & { id: number },
  })))
  assertCreatorRouteWitnesses(witnesses.map(row => row.candidate), input.expectedRouteWitnesses)
  const combinedCoverageKeys = [...new Set(witnesses.flatMap(row => row.candidate.coverageKeys))].sort()
  const missing = TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.filter(key => !combinedCoverageKeys.includes(key))
  if (missing.length) fail(((sfDetailP025)=>new SfProjectCopyText("/source_2cbd58eeb202588d6b6f0056",`灰盒试玩未覆盖首版标准路径:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(missing.join(','))))
  if (!witnesses.some(row => row.candidate.completed)) fail(new SfProjectCopyText("/source_cf6ee8cb5299e3dfbd7432a8",'灰盒试玩至少需要一个已完成主线的Session'))
  const confirmedAt = Math.max(Date.now(), ...witnesses.map(row => row.candidate.updatedAt))
  const evidence = parseTextOpenWorldCreatorGrayboxEvidenceV1({
    schema: 'storyforge.text-open-world-creator-graybox-evidence', version: 1,
    build: authority.buildBinding,
    sessions: witnesses.map(row => row.candidate.witness).sort((left, right) => left.sessionWitnessKey.localeCompare(right.sessionWitnessKey)),
    combinedCoverageKeys,
    environment: input.environment,
    humanChecks: input.humanChecks,
    authorNote: input.authorNote.trim(),
    confirmedAt,
  })
  const receipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1,
    verifierId: 'storyforge.creator-graybox-playtest', verifierKind: 'human-evidence',
    inputHashes: [authority.build.packageHash, authority.build.previewHash,
      ...evidence.sessions.map(session => session.eventStreamHash)],
    environmentHash: await hashProductProductionValueV2(evidence.environment),
    evidence, status: 'passed', policyId: GRAYBOX_POLICY_ID,
    evidenceRefs: evidence.sessions.flatMap(session => [session.currentStateHash, session.eventStreamHash, ...session.checkpointStateHashes]),
    createdAt: confirmedAt,
  })
  const pending = pendingReceiptRow(authority, receipt, commit)
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productBuilds, db.productBuildArtifacts,
    db.productRuntimeSessions, db.productRuntimeEvents, db.productRuntimeCheckpoints,
    db.productQualityGateReceipts,
  ), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    await commit?.assertMayCommit()
    for (const [index, witness] of witnesses.entries()) {
      const session = await db.productRuntimeSessions.get(sessionIds[index]!)
      const events = await db.productRuntimeEvents.where('sessionId').equals(sessionIds[index]!).toArray()
      const checkpoints = await db.productRuntimeCheckpoints.where('sessionId').equals(sessionIds[index]!).toArray()
      if (!session || canonicalRows([session]) !== witness.sessionRowJson
        || canonicalRows(events) !== witness.eventRowsJson
        || canonicalRows(checkpoints) !== witness.checkpointRowsJson) fail(new SfProjectCopyText("/source_49aae8960e833ea913e58108",'灰盒Session证据在写入前变化'))
    }
    const existing = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([authority.build.id, receipt.gateId, receipt.receiptHash]).first()
    if (existing?.id != null) return existing as ProductQualityGateReceiptRecordV1 & { id: number }
    const id = await db.productQualityGateReceipts.add(pending) as number
    await commit?.assertMayCommit()
    return { ...pending, id }
  })
  return publicReceipt(await verifyGenericReceiptRow({
    row: stored, authority, gateId: TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1,
    verifierId: 'storyforge.creator-graybox-playtest', policyId: GRAYBOX_POLICY_ID,
    statuses: ['passed'], parseEvidence: parseTextOpenWorldCreatorGrayboxEvidenceV1,
  }))!
}

export async function recordTextOpenWorldCreatorFullPlaytestV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  routes: Array<{ sessionId: number; reportedActiveMinutes: number }>
  expectedRouteWitnesses?: CreatorRouteWitness[]
  environment: TextOpenWorldCreatorGrayboxEnvironmentV1
  humanChecks: TextOpenWorldCreatorFullPlaytestHumanChecksV1
  assessments: TextOpenWorldCreatorFullPlaytestAssessmentV1[]
  costObservation: {
    source: 'provider-dashboard' | 'not-available'
    runtimeCostUsd: number | null
    note: string
  }
  authorNote: string
}, commit?: ProductQualityGateCommitAuthorityV1): Promise<TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorFullPlaytestEvidenceV1>> {
  input = structuredClone(input)
  const authority = await loadBuildAuthority({
    scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId,
  })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  const sessionIds = input.routes.map(route => route.sessionId)
  if (new Set(sessionIds).size !== sessionIds.length || sessionIds.length < 2 || sessionIds.length > 6
    || sessionIds.some(id => !Number.isInteger(id) || id < 1)) fail(new SfProjectCopyText("/source_cca9aec4d6976d14b445deea",'完整试玩路线选择无效'))
  const sessionRows = await db.productRuntimeSessions.bulkGet(sessionIds)
  if (sessionRows.some(row => !row || row.id == null)) fail(new SfProjectCopyText("/source_9ce0fe32f8581c34821d1be6",'完整试玩Session不存在'))
  const witnesses = await Promise.all(sessionRows.map(row => createSessionWitness({
    authority, session: row as ProductRuntimeSession & { id: number },
  })))
  assertCreatorRouteWitnesses(witnesses.map(row => row.candidate), input.expectedRouteWitnesses)
  if (witnesses.some(row => !row.candidate.completed || !row.candidate.endingKey)) {
    fail(new SfProjectCopyText("/source_335a3f727009a1edaca534a1",'完整试玩的每条路线都必须真正完成主线'))
  }
  const endingKeys = [...new Set(witnesses.map(row => row.candidate.endingKey!))].sort()
  if (endingKeys.length < 2) fail(new SfProjectCopyText("/source_4be34bb0578a25c44ae9fde2",'完整试玩必须覆盖至少两个不同结局'))
  const combinedCoverageKeys = [...new Set(witnesses.flatMap(row => row.candidate.coverageKeys))].sort()
  const missing = TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.filter(key => !combinedCoverageKeys.includes(key))
  if (missing.length) fail(((sfDetailP026)=>new SfProjectCopyText("/source_4e1e57b7bfb570a187e31179",`完整试玩未覆盖首版标准路径:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(missing.join(','))))
  const runtimeAiCapture = await captureFullPlaytestRuntimeAIV1(authority, sessionIds)
  const quality = await readQualityWorkspaceWithAuthority(authority)
  const qualityReceiptRowsJson = canonicalRows(
    await db.productQualityGateReceipts.where('buildId').equals(authority.build.id).toArray(),
  )
  const calibrationReceipt = quality.internal.calibrationReceipt
  if (!calibrationReceipt || calibrationReceipt.status !== 'passed') {
    fail(new SfProjectCopyText("/source_27f03c1d524a7b360ded4989",'完整试玩必须绑定当前Build已通过的真实独立模型校准回执'))
  }
  const blocksRepair = quality.internal.issues.some(row => (
    row.issue.evidence.severity === 'blocking'
      || (row.issue.evidence.severity === 'advisory' && !row.waiver)
  ))
  const routeMinutes = new Map(input.routes.map(route => [route.sessionId, route.reportedActiveMinutes]))
  const confirmedAt = Math.max(Date.now(), ...witnesses.map(row => row.candidate.updatedAt))
  const issueReceiptHashes = quality.internal.issueSet.issueReceiptHashes
  const provisionalOutcome = blocksRepair || input.assessments.some(assessment => assessment.rating < 3)
    ? 'repair-required' : 'accepted'
  const evidence = parseTextOpenWorldCreatorFullPlaytestEvidenceV1({
    schema: 'storyforge.text-open-world-creator-full-playtest-evidence', version: 1,
    build: authority.buildBinding,
    routes: witnesses.map(row => ({
      session: row.candidate.witness,
      reportedActiveMinutes: routeMinutes.get(row.candidate.sessionId),
    })).sort((left, right) => left.session.sessionWitnessKey.localeCompare(right.session.sessionWitnessKey)),
    endingKeys, combinedCoverageKeys, runtimeAi: runtimeAiCapture.evidence,
    calibrationReceiptHash: calibrationReceipt.receiptHash,
    costObservation: input.costObservation, assessments: input.assessments,
    environment: input.environment, humanChecks: input.humanChecks,
    issueReceiptHashes, issueSetHash: quality.internal.issueSet.issueSetHash,
    authorNote: input.authorNote.trim(), outcome: provisionalOutcome, confirmedAt,
  })
  const status: ProductQualityGateReceiptStatusV1 = evidence.outcome === 'accepted' ? 'passed' : 'needs-human'
  const receipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_GATE_ID_V1,
    verifierId: 'storyforge.creator-full-human-playtest', verifierKind: 'human-evidence',
    inputHashes: [
      authority.build.packageHash, authority.build.previewHash, calibrationReceipt.receiptHash,
      evidence.issueSetHash, evidence.runtimeAi.evidenceHash,
      ...evidence.routes.map(route => route.session.eventStreamHash),
    ],
    environmentHash: await hashProductProductionValueV2(evidence.environment),
    evidence, status, policyId: FULL_PLAYTEST_POLICY_ID,
    evidenceRefs: [
      calibrationReceipt.receiptHash, evidence.runtimeAi.evidenceHash, ...evidence.issueReceiptHashes,
      ...evidence.routes.flatMap(route => [
        route.session.currentStateHash, route.session.eventStreamHash,
        ...route.session.checkpointStateHashes,
      ]),
    ],
    createdAt: confirmedAt,
  })
  const pending = pendingReceiptRow(authority, receipt, commit)
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productBuilds, db.productBuildArtifacts,
    db.productRuntimeSessions, db.productRuntimeEvents, db.productRuntimeCheckpoints,
    db.agentRuns, db.agentRunEvents, db.productQualityGateReceipts,
  ), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    await commit?.assertMayCommit()
    const currentQualityReceiptRows = await db.productQualityGateReceipts
      .where('buildId').equals(authority.build.id).toArray()
    if (canonicalRows(currentQualityReceiptRows) !== qualityReceiptRowsJson) {
      fail(new SfProjectCopyText("/source_db114d7943c2b1cbf54a79b3",'完整试玩写入前校准或问题回执集合已经变化'))
    }
    for (const [index, witness] of witnesses.entries()) {
      const session = await db.productRuntimeSessions.get(sessionIds[index]!)
      const events = await db.productRuntimeEvents.where('sessionId').equals(sessionIds[index]!).toArray()
      const checkpoints = await db.productRuntimeCheckpoints.where('sessionId').equals(sessionIds[index]!).toArray()
      if (!session || canonicalRows([session]) !== witness.sessionRowJson
        || canonicalRows(events) !== witness.eventRowsJson
        || canonicalRows(checkpoints) !== witness.checkpointRowsJson) fail(new SfProjectCopyText("/source_4dcead74e89b4cbb25e90b90",'完整试玩Session证据在写入前变化'))
    }
    const runRows = (await Promise.all(sessionIds.map(sessionId => (
      db.agentRuns.where('productRuntimeSessionId').equals(sessionId).toArray()
    )))).flat()
    const eventRows = (await Promise.all(runRows.map(run => (
      db.agentRunEvents.where('runId').equals(run.id!).toArray()
    )))).flat()
    if (canonicalRows(runRows) !== runtimeAiCapture.runRowsJson
      || canonicalRows(eventRows) !== runtimeAiCapture.eventRowsJson) fail(new SfProjectCopyText("/source_e1f81b3a7818cc70378c0a43",'完整试玩运行时AI证据在写入前变化'))
    const existing = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([authority.build.id, receipt.gateId, receipt.receiptHash]).first()
    if (existing?.id != null) return existing as ProductQualityGateReceiptRecordV1 & { id: number }
    const id = await db.productQualityGateReceipts.add(pending) as number
    await commit?.assertMayCommit()
    return { ...pending, id }
  })
  return publicReceipt(await verifyGenericReceiptRow({
    row: stored, authority, gateId: TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_GATE_ID_V1,
    verifierId: 'storyforge.creator-full-human-playtest', policyId: FULL_PLAYTEST_POLICY_ID,
    statuses: ['passed', 'needs-human'], parseEvidence: parseTextOpenWorldCreatorFullPlaytestEvidenceV1,
  }))!
}

export async function recordTextOpenWorldCreatorUpdateVerificationV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  sourceSessionId: number
  saveMode: TextOpenWorldCreatorUpdateVerificationEvidenceV1['saveWitness']['mode']
  migratedSessionId?: number | null
  expectedSaveStateHashes?: { source: string; migrated: string | null }
  issueResolutions: Array<{
    sourceIssueReceiptHash: string
    targetRouteWitnessKeys: string[]
    verificationNote: string
  }>
  lowScoreResolutions: Array<{
    criterionKey: TextOpenWorldCreatorUpdateLowScoreResolutionV1['criterionKey']
    targetRouteWitnessKeys: string[]
    verificationNote: string
  }>
  humanChecks: TextOpenWorldCreatorUpdateVerificationHumanChecksV1
  authorNote: string
}, commit?: ProductQualityGateCommitAuthorityV1): Promise<TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorUpdateVerificationEvidenceV1>> {
  input = structuredClone(input)
  const authority = await loadBuildAuthority({
    scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId,
  })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  if (authority.build.sourceProductReleaseId == null || authority.build.status !== 'released') {
    fail(new SfProjectCopyText("/source_5204f076ca4c9c97f021a754",'只有已正式发布的Creator修复Build可以记录更新验证'))
  }
  const quality = await readQualityWorkspaceWithAuthority(authority)
  if (quality.internal.updateVerificationReceipt) {
    if (commit) fail(new SfProjectCopyText('/source_ea066037bb588a6a3fb64204', '当前 Creator 修复版的更新验证已经冻结'))
    return publicReceipt(quality.internal.updateVerificationReceipt)!
  }
  const context = quality.internal.updateContext
  if (!context?.targetRelease || !context.targetFullPlaytest
    || !quality.workspace.updateVerificationReadiness.ready) {
    const issue = quality.workspace.updateVerificationReadiness.issue
    const reason = issue ? updateReadinessCopy(issue) : new SfProjectCopyText('/source_ce462fd710a36bb07a576411', '证据不完整')
    fail(new SfProjectCopyText('/source_bae8764f2b7052965267bf17', `修复版更新验证尚未就绪:${reason}`, { p0: reason }))
  }
  const targetRouteKeys = context.targetFullPlaytest.evidence.routes
    .map(row => row.session.sessionWitnessKey).sort()
  const routeSet = new Set(targetRouteKeys)
  const requestedIssues = new Map(input.issueResolutions.map(row => [row.sourceIssueReceiptHash, row]))
  const expectedIssueHashes = context.repairIssues.map(row => row.issue.receiptHash).sort()
  if (requestedIssues.size !== input.issueResolutions.length
    || requestedIssues.size !== expectedIssueHashes.length
    || expectedIssueHashes.some(hash => !requestedIssues.has(hash))) {
    fail(new SfProjectCopyText("/source_60a1f2f519e2b43c286c6b7b",'更新验证必须逐项覆盖源版本全部未闭合问题'))
  }
  const requestedLowScores = new Map(input.lowScoreResolutions.map(row => [row.criterionKey, row]))
  const expectedLowKeys = context.sourceLowScores.map(row => row.criterionKey).sort()
  if (requestedLowScores.size !== input.lowScoreResolutions.length
    || requestedLowScores.size !== expectedLowKeys.length
    || expectedLowKeys.some(key => !requestedLowScores.has(key))) {
    fail(new SfProjectCopyText("/source_7c9c20e0a5e2fbdbc06ddbef",'更新验证必须逐项覆盖源版本全部低分项'))
  }
  for (const row of [...input.issueResolutions, ...input.lowScoreResolutions]) {
    if (!row.targetRouteWitnessKeys.length
      || row.targetRouteWitnessKeys.some(key => !routeSet.has(key))) {
      fail(new SfProjectCopyText("/source_5d5f0916a4e17815e5768859",'每项修复结论必须绑定修复版完整试玩中的真实路线'))
    }
  }
  const sourceSession = context.sourceSessions.find(row => row.id === input.sourceSessionId)
    ?? fail(new SfProjectCopyText("/source_ef0e7435da3bee52f70097d2",'选择的旧存档不属于源Release'))
  let sourceSave: ReleaseSaveCaptureV1
  let targetSave: ReleaseSaveCaptureV1 | null = null
  let migrationPreviewHash: string | null = null
  if (input.saveMode === 'continued-on-source-release') {
    if (input.migratedSessionId != null) fail(new SfProjectCopyText("/source_a16a729187278acd67ec1284",'继续固定旧版本时不能同时选择迁移子存档'))
    sourceSave = await captureReleaseSaveV1({
      scope: authority.scope, release: context.sourceRelease, session: sourceSession,
    })
  } else if (input.saveMode === 'explicit-migration-child') {
    if (context.compatibility.level !== 'compatible' || input.migratedSessionId == null) {
      fail(new SfProjectCopyText("/source_4b8b234ed33844d30d97e28b",'只有兼容更新和已创建的显式迁移子存档可以验证迁移'))
    }
    const child = context.migratedSessions.find(row => row.id === input.migratedSessionId
      && row.parentSessionId === sourceSession.id) ?? fail(new SfProjectCopyText("/source_d28bd4b933f7a35bda95fd8b",'迁移子存档与所选源存档不闭合'))
    const throughSequence = child.parentThroughSequence ?? fail(new SfProjectCopyText("/source_67bcbbac3e4bd267a7910523",'迁移子存档缺少源分支序号'))
    sourceSave = await captureReleaseSaveV1({
      scope: authority.scope, release: context.sourceRelease, session: sourceSession, throughSequence,
    })
    const migration = await verifyTextOpenWorldSaveMigrationBranchV1({
      parentSession: sourceSession,
      childSession: child,
      parentRelease: context.sourceRelease.release,
      childRelease: context.targetRelease.release,
      parentManifest: context.sourceRelease.manifest,
      childManifest: context.targetRelease.manifest,
      sourceStateHash: sourceSave.stateHash,
    })
    targetSave = await captureReleaseSaveV1({
      scope: authority.scope, release: context.targetRelease, session: child,
    })
    migrationPreviewHash = migration.previewHash
  } else {
    fail(new SfProjectCopyText("/source_26a08e13cdb6dc089f9183cf",'存档验证模式无效'))
  }
  if (input.expectedSaveStateHashes && (input.expectedSaveStateHashes.source !== sourceSave.stateHash
    || input.expectedSaveStateHashes.migrated !== (targetSave?.stateHash ?? null))) fail(new SfProjectCopyText('/source_5f399d98d69aa55ca65c96b3', '已复核的更新验证存档状态已变化'))
  const verifiedAt = Date.now()
  const repairAuthorization = context.repairAuthorizations[context.repairAuthorizations.length - 1]!
  const evidence = parseTextOpenWorldCreatorUpdateVerificationEvidenceV1({
    schema: 'storyforge.text-open-world-creator-update-verification-evidence', version: 1,
    sourceBuild: buildBindingFromRow(authority.production.productionKey, context.sourceBuild),
    targetBuild: authority.buildBinding,
    sourceRelease: updateReleaseBindingV1(context.sourceRelease),
    targetRelease: updateReleaseBindingV1(context.targetRelease),
    sourceFullPlaytestReceiptHash: context.sourceFullPlaytest.receiptHash,
    targetFullPlaytestReceiptHash: context.targetFullPlaytest.receiptHash,
    repairAuthorizationHash: repairAuthorization.authorizationHash,
    impactPlanHash: repairAuthorization.impactPlanHash,
    derivedCommandHashes: context.derivedCommandHashes,
    targetTaskKeys: context.targetTaskKeys,
    staleTaskKeys: context.staleTaskKeys,
    issueResolutions: context.repairIssues.map(row => {
      const resolution = requestedIssues.get(row.issue.receiptHash)!
      return {
        sourceIssueReceiptHash: row.issue.receiptHash,
        issueKey: row.issue.evidence.issueKey,
        category: row.issue.evidence.category,
        severity: row.issue.evidence.severity,
        affectedStableKeys: row.issue.evidence.affectedStableKeys,
        targetRouteWitnessKeys: resolution.targetRouteWitnessKeys,
        verificationNote: resolution.verificationNote,
      }
    }),
    lowScoreResolutions: context.sourceLowScores.map(row => {
      const resolution = requestedLowScores.get(row.criterionKey)!
      const targetRating = context.targetFullPlaytest!.evidence.assessments
        .find(item => item.criterionKey === row.criterionKey)?.rating
      return {
        criterionKey: row.criterionKey,
        sourceRating: row.rating,
        targetRating,
        targetRouteWitnessKeys: resolution.targetRouteWitnessKeys,
        verificationNote: resolution.verificationNote,
      }
    }),
    compatibility: {
      level: context.compatibility.level,
      migrationPolicy: context.compatibility.migrationPolicy,
      reportHash: context.compatibility.reportHash,
    },
    saveWitness: {
      mode: input.saveMode,
      sourceSessionWitnessKey: sourceSave.sessionWitnessKey,
      sourceStateHash: sourceSave.stateHash,
      sourceThroughSequence: sourceSave.throughSequence,
      targetSessionWitnessKey: targetSave?.sessionWitnessKey ?? null,
      targetStateHash: targetSave?.stateHash ?? null,
      migrationPreviewHash,
    },
    humanChecks: input.humanChecks,
    authorNote: input.authorNote.trim(),
    verifiedAt,
  })
  const receipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_CREATOR_UPDATE_VERIFICATION_GATE_ID_V1,
    verifierId: 'storyforge.creator-release-update-verification', verifierKind: 'human-evidence',
    inputHashes: [
      context.sourceRelease.manifest.packageHash,
      authority.build.packageHash,
      context.sourceFullPlaytest.receiptHash,
      context.targetFullPlaytest.receiptHash,
      repairAuthorization.authorizationHash,
      repairAuthorization.impactPlanHash,
      ...context.derivedCommandHashes,
      context.compatibility.reportHash,
      evidence.saveWitness.sourceStateHash,
      ...(evidence.saveWitness.targetStateHash ? [evidence.saveWitness.targetStateHash] : []),
      ...(evidence.saveWitness.migrationPreviewHash ? [evidence.saveWitness.migrationPreviewHash] : []),
    ],
    environmentHash: null,
    evidence,
    status: 'passed',
    policyId: UPDATE_VERIFICATION_POLICY_ID,
    evidenceRefs: [
      context.sourceFullPlaytest.receiptHash,
      context.targetFullPlaytest.receiptHash,
      repairAuthorization.authorizationHash,
      repairAuthorization.impactPlanHash,
      ...context.derivedCommandHashes,
      context.compatibility.reportHash,
      ...expectedIssueHashes,
      ...targetRouteKeys,
      evidence.saveWitness.sourceSessionWitnessKey,
      evidence.saveWitness.sourceStateHash,
      ...(evidence.saveWitness.targetSessionWitnessKey ? [evidence.saveWitness.targetSessionWitnessKey] : []),
      ...(evidence.saveWitness.targetStateHash ? [evidence.saveWitness.targetStateHash] : []),
      ...(evidence.saveWitness.migrationPreviewHash ? [evidence.saveWitness.migrationPreviewHash] : []),
    ],
    createdAt: verifiedAt,
  })
  const pending = pendingReceiptRow(authority, receipt, commit)
  const sourceBuildJson = canonicalRows([context.sourceBuild])
  const derivedCommandsJson = canonicalRows(authority.derivedCommandChain)
  const sourceReleaseJson = canonicalRows([context.sourceRelease.release])
  const targetReleaseJson = canonicalRows([context.targetRelease.release])
  const qualityRows = [
    context.sourceCalibration.row,
    ...(quality.internal.calibrationReceipt ? [quality.internal.calibrationReceipt.row] : []),
    context.sourceFullPlaytest.row,
    context.targetFullPlaytest.row,
    ...context.sourceIssues.flatMap(row => [row.issue.row, ...(row.waiver ? [row.waiver.row] : [])]),
    ...quality.internal.issues.flatMap(row => [row.issue.row, ...(row.waiver ? [row.waiver.row] : [])]),
  ]
  const qualityRowsJson = canonicalRows(qualityRows)
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productProductionCommands,
    db.productBuilds, db.productBuildArtifacts, db.productReleases,
    db.productRuntimeSessions, db.productRuntimeEvents, db.productQualityGateReceipts,
  ), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    await commit?.assertMayCommit()
    const [sourceBuild, derivedCommands, sourceRelease, targetRelease, sourceSessionCurrent] = await Promise.all([
      db.productBuilds.get(context.sourceBuild.id),
      db.productProductionCommands.bulkGet(authority.derivedCommandChain.map(row => row.id)),
      db.productReleases.get(context.sourceRelease.release.id!),
      db.productReleases.get(context.targetRelease!.release.id!),
      db.productRuntimeSessions.get(sourceSave.session.id),
    ])
    if (!sourceBuild || canonicalRows([sourceBuild]) !== sourceBuildJson
      || derivedCommands.some(row => !row)
      || canonicalRows(derivedCommands.filter((row): row is ProductProductionCommandRecordV1 => row != null))
        !== derivedCommandsJson
      || !sourceRelease || canonicalRows([sourceRelease]) !== sourceReleaseJson
      || !targetRelease || canonicalRows([targetRelease]) !== targetReleaseJson
      || !sourceSessionCurrent || canonicalRows([sourceSessionCurrent]) !== sourceSave.sessionRowJson
      || canonicalRows(await db.productRuntimeEvents.where('sessionId').equals(sourceSave.session.id).toArray())
        !== sourceSave.eventRowsJson) fail(new SfProjectCopyText("/source_9829a3c225f30d888979d435",'更新验证依赖证据在写入前变化'))
    if (targetSave) {
      const [targetSessionCurrent, targetEvents] = await Promise.all([
        db.productRuntimeSessions.get(targetSave.session.id),
        db.productRuntimeEvents.where('sessionId').equals(targetSave.session.id).toArray(),
      ])
      if (!targetSessionCurrent || canonicalRows([targetSessionCurrent]) !== targetSave.sessionRowJson
        || canonicalRows(targetEvents) !== targetSave.eventRowsJson) fail(new SfProjectCopyText("/source_9c39dab19712a348130a899f",'迁移子存档在写入前变化'))
    }
    const currentQualityRows = await db.productQualityGateReceipts.bulkGet(qualityRows.map(row => row.id))
    if (currentQualityRows.some(row => !row)
      || canonicalRows(currentQualityRows.filter((row): row is ProductQualityGateReceiptRecordV1 => row != null))
        !== qualityRowsJson) fail(new SfProjectCopyText("/source_01747908a5cba650cf4a243d",'更新验证质量证据在写入前变化'))
    const existing = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([authority.build.id, receipt.gateId, receipt.receiptHash]).first()
    if (existing?.id != null) return existing as ProductQualityGateReceiptRecordV1 & { id: number }
    const id = await db.productQualityGateReceipts.add(pending) as number
    await commit?.assertMayCommit()
    return { ...pending, id }
  })
  const verified = await readUpdateVerificationReceipt({ authority, context })
  if (!verified || verified.row.id !== stored.id || verified.receiptHash !== receipt.receiptHash) {
    fail(new SfProjectCopyText("/source_2bb1d2c251c281d3d1dbf053",'修复版更新验证回执写入后复验失败'))
  }
  return publicReceipt(verified)!
}

export async function recordTextOpenWorldCreatorIssueV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  severity: TextOpenWorldCreatorIssueSeverityV1
  category: TextOpenWorldCreatorIssueCategoryV1
  summary: string
  preconditions: string[]
  reproductionSteps: string[]
  expected: string
  actual: string
  affectedStableKeys: string[]
  sessionId?: number | null
  expectedRuntimeWitness?: Pick<TextOpenWorldCreatorIssueRuntimeWitnessV1, 'eventStreamHash' | 'currentStateHash'>
  sourceTextExcluded: true
}, commit?: ProductQualityGateCommitAuthorityV1): Promise<TextOpenWorldCreatorIssueRecordV1> {
  input = structuredClone(input)
  const authority = await loadBuildAuthority({ scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId })
  if (!['advisory', 'blocking'].includes(input.severity)
    || !TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1.includes(input.category)
    || input.sourceTextExcluded !== true) fail(new SfProjectCopyText("/source_ccddd7f8919e95d03e8be633",'问题级别、类别或来源原文声明无效'))
  const summary = boundedText(input.summary, 'summary', 300, 5)
  const preconditions = boundedLines(input.preconditions, 'preconditions', 20, 500)
  const reproductionSteps = boundedLines(input.reproductionSteps, 'reproductionSteps', 30, 1_000, 1)
  const expected = boundedText(input.expected, 'expected', 2_000, 3)
  const actual = boundedText(input.actual, 'actual', 2_000, 3)
  const affectedStableKeys = boundedLines(input.affectedStableKeys, 'affectedStableKeys', 100, 200)
    .map(key => STABLE_KEY.test(key) ? key : fail(((sfDetailP028)=>new SfProjectCopyText("/source_5a73dcebc3dde05581569139",`受影响稳定键无效:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(key)))).sort()
  let runtimeWitness: TextOpenWorldCreatorIssueRuntimeWitnessV1 | null = null
  let runtimeCas: Awaited<ReturnType<typeof createSessionWitness>> | null = null
  if (input.sessionId != null) {
    const session = await db.productRuntimeSessions.get(input.sessionId)
    if (!session || session.id == null) fail(new SfProjectCopyText("/source_42323b108be01ffc2ca0eb00",'问题关联灰盒Session不存在'))
    runtimeCas = await createSessionWitness({ authority, session: session as ProductRuntimeSession & { id: number } })
    runtimeWitness = {
      sessionWitnessKey: runtimeCas.candidate.witness.sessionWitnessKey,
      runtimeSourceHash: runtimeCas.candidate.witness.runtimeSourceHash,
      currentStateHash: runtimeCas.candidate.witness.currentStateHash,
      eventStreamHash: runtimeCas.candidate.witness.eventStreamHash,
      throughSequence: runtimeCas.candidate.witness.throughSequence,
    }
    if (input.expectedRuntimeWitness && (runtimeWitness.eventStreamHash !== input.expectedRuntimeWitness.eventStreamHash
      || runtimeWitness.currentStateHash !== input.expectedRuntimeWitness.currentStateHash)) fail(new SfProjectCopyText('/source_e914c49074287bf6ad83d20d', '问题关联灰盒Session已变化'))
  }
  const issueFingerprint = await hashProductProductionValueV2({
    build: authority.buildBinding,
    severity: input.severity, category: input.category, summary, preconditions,
    reproductionSteps, expected, actual, affectedStableKeys, runtimeWitness,
  })
  const issueKey = `issue.${issueFingerprint.slice(0, 24)}`
  const gateId = `${TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1}${issueFingerprint.slice(0, 24)}`
  const priorRows = await db.productQualityGateReceipts.where('[buildId+gateId]').equals([authority.build.id, gateId]).toArray()
  for (const prior of priorRows) {
    if (prior.id == null) continue
    const parsed = await parseIssueReceipt(authority, prior as ProductQualityGateReceiptRecordV1 & { id: number })
    if (parsed.evidence.issueFingerprint === issueFingerprint) {
      await commit?.assertMayCommit()
      return {
        receipt: publicReceipt(parsed)!, waiver: null,
        blocksRelease: true,
        portableJson: parsed.gateReceipt.measuredJson,
      }
    }
  }
  const reportedAt = Date.now()
  const evidence = parseTextOpenWorldCreatorIssueEvidenceV1({
    schema: 'storyforge.text-open-world-creator-issue-evidence', version: 1,
    build: authority.buildBinding, issueKey, issueFingerprint,
    severity: input.severity, category: input.category, summary, preconditions,
    reproductionSteps, expected, actual, affectedStableKeys, runtimeWitness,
    sourceTextExcluded: true, reportedAt,
  })
  const receipt = await createGateReceipt({
    gateId, verifierId: 'storyforge.author-issue-report', verifierKind: 'human-evidence',
    inputHashes: [authority.build.packageHash, authority.build.previewHash, issueFingerprint],
    environmentHash: null, evidence,
    status: input.severity === 'blocking' ? 'failed' : 'needs-human',
    policyId: ISSUE_POLICY_ID,
    evidenceRefs: [issueFingerprint, ...(runtimeWitness ? [runtimeWitness.eventStreamHash, runtimeWitness.currentStateHash] : [])],
    createdAt: reportedAt,
  })
  const pending = pendingReceiptRow(authority, receipt, commit)
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productBuilds, db.productBuildArtifacts,
    db.productRuntimeSessions, db.productRuntimeEvents, db.productRuntimeCheckpoints,
    db.productQualityGateReceipts,
  ), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    await commit?.assertMayCommit()
    if (runtimeCas && input.sessionId != null) {
      const [session, events, checkpoints] = await Promise.all([
        db.productRuntimeSessions.get(input.sessionId),
        db.productRuntimeEvents.where('sessionId').equals(input.sessionId).toArray(),
        db.productRuntimeCheckpoints.where('sessionId').equals(input.sessionId).toArray(),
      ])
      if (!session || canonicalRows([session]) !== runtimeCas.sessionRowJson
        || canonicalRows(events) !== runtimeCas.eventRowsJson
        || canonicalRows(checkpoints) !== runtimeCas.checkpointRowsJson) fail(new SfProjectCopyText("/source_0480ddff94b47e7a41745094",'问题关联Session在写入前变化'))
    }
    const collision = await db.productQualityGateReceipts.where('[buildId+gateId]').equals([authority.build.id, gateId]).first()
    if (collision) fail(new SfProjectCopyText("/source_b24ad5d7370b7eab163d451d",'问题键碰撞或并发重复，请刷新'))
    const id = await db.productQualityGateReceipts.add(pending) as number
    await commit?.assertMayCommit()
    return { ...pending, id }
  })
  const verified = await parseIssueReceipt(authority, stored)
  return {
    receipt: publicReceipt(verified)!, waiver: null, blocksRelease: true,
    portableJson: verified.gateReceipt.measuredJson,
  }
}

export async function waiveTextOpenWorldCreatorAdvisoryIssueV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  issueReceiptHash: string
  reason: string
  confirmation: 'author-accepts-advisory-risk'
}, commit?: ProductQualityGateCommitAuthorityV1): Promise<TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorIssueWaiverEvidenceV1>> {
  input = structuredClone(input)
  const authority = await loadBuildAuthority({ scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  const reason = boundedText(input.reason, 'reason', 2_000, 20)
  if (!isSha256Hash(input.issueReceiptHash) || input.confirmation !== 'author-accepts-advisory-risk') fail(new SfProjectCopyText("/source_73e782060f5c4915b19c44cd",'问题回执Hash或确认无效'))
  const issues = await readIssues(authority)
  const target = issues.find(row => row.issue.receiptHash === input.issueReceiptHash) ?? fail(new SfProjectCopyText("/source_ad9437234368cd1b422b160a",'当前Build没有指定问题回执'))
  if (target.issue.evidence.severity !== 'advisory') fail(new SfProjectCopyText("/source_ad68a2e4e2d2e053c05baa8a",'阻断问题不可豁免，必须通过新Build修复'))
  if (target.waiver?.evidence.reason === reason) {
    await commit?.assertMayCommit()
    return publicReceipt(target.waiver)!
  }
  const confirmedAt = Date.now()
  const evidence = parseTextOpenWorldCreatorIssueWaiverEvidenceV1({
    schema: 'storyforge.text-open-world-creator-issue-waiver-evidence', version: 1,
    build: authority.buildBinding, issueKey: target.issue.evidence.issueKey,
    issueReceiptHash: target.issue.receiptHash, reason,
    confirmation: input.confirmation, confirmedAt,
  })
  const receipt = await createGateReceipt({
    gateId: `${TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1}${target.issue.evidence.issueFingerprint.slice(0, 24)}`,
    verifierId: 'storyforge.author-advisory-waiver', verifierKind: 'human-evidence',
    inputHashes: [authority.build.packageHash, target.issue.receiptHash], environmentHash: null,
    evidence, status: 'waived', policyId: ISSUE_WAIVER_POLICY_ID,
    evidenceRefs: [target.issue.receiptHash], createdAt: confirmedAt,
  })
  const pending = pendingReceiptRow(authority, receipt, commit)
  const stored = await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productBuilds,
    db.productBuildArtifacts, db.productQualityGateReceipts,
  ), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    await commit?.assertMayCommit()
    const issueRow = await db.productQualityGateReceipts.get(target.issue.rowId)
    if (!issueRow || canonicalRows([issueRow]) !== canonicalRows([target.issue.row])) fail(new SfProjectCopyText("/source_f06bf06834ba2a98330be3e7",'原问题回执在豁免前变化'))
    const existing = await db.productQualityGateReceipts
      .where('[buildId+gateId+receiptHash]').equals([authority.build.id, receipt.gateId, receipt.receiptHash]).first()
    if (existing?.id != null) return existing as ProductQualityGateReceiptRecordV1 & { id: number }
    const id = await db.productQualityGateReceipts.add(pending) as number
    await commit?.assertMayCommit()
    return { ...pending, id }
  })
  return publicReceipt(await parseIssueWaiverReceipt(authority, target.issue, stored))!
}

export async function finalizeTextOpenWorldCreatorQualityV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  semanticWaivers: TextOpenWorldCreatorSemanticWaiverV1[]
  humanChecks: TextOpenWorldCreatorHumanQualityChecksV1
  authorNote: string
}, commit?: ProductQualityGateCommitAuthorityV1): Promise<TextOpenWorldCreatorQualityWorkspaceV1> {
  input = structuredClone(input)
  const authority = await loadBuildAuthority({ scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  if (authority.hardChecks.some(check => !check.passed)) fail(new SfProjectCopyText("/source_5c1071ad6af412d03efdf46d",'代码硬门未全部通过，不能豁免'))
  if (authority.reviews.some(review => review.verdict !== 'pass'
    || review.findings.some(finding => finding.severity === 'blocking'))) fail(new SfProjectCopyText("/source_ecadb3a71f4e6fb3a72dafcf",'模型评审仍有阻断项，必须创建新Build修复'))
  const before = await readQualityWorkspaceWithAuthority(authority)
  if (before.internal.visual.required && before.internal.visual.receipt?.status !== 'passed') {
    fail(new SfProjectCopyText("/source_b43451788fb05f417da3b8cf",'必须先完成当前 Build 全部图片的人工确认'))
  }
  if (!before.internal.calibrationReceipt || before.internal.calibrationReceipt.status !== 'passed') {
    fail(new SfProjectCopyText("/source_4875cf906a8ba8df73bb6db3",'必须先通过当前Build的独立叙事、重复度、时长与成本校准'))
  }
  if (!before.internal.grayboxReceipt) fail(new SfProjectCopyText("/source_8256af2ae43b420de5eb7081",'必须先冻结当前Build的完整隔离灰盒试玩回执'))
  const blockingIssues = before.internal.issues.filter(row => row.issue.evidence.severity === 'blocking')
  const unwaivedAdvisories = before.internal.issues.filter(row => row.issue.evidence.severity === 'advisory' && !row.waiver)
  if (blockingIssues.length) fail(new SfProjectCopyText("/source_aca56e918162503d185e66c5",'当前Build有不可豁免的阻断问题，必须创建新Build修复'))
  if (unwaivedAdvisories.length) fail(new SfProjectCopyText("/source_4b6c74aa9b87b4b1cb04d710",'当前Build仍有未说明软豁免的非阻断问题'))
  const findings = authority.reviews.flatMap(review => review.findings).sort((left, right) => left.findingKey.localeCompare(right.findingKey))
  const semanticWaivers = input.semanticWaivers.map((waiver, index) => ({
    findingKey: boundedText(waiver.findingKey, `semanticWaivers[${index}].findingKey`, 200),
    reason: boundedText(waiver.reason, `semanticWaivers[${index}].reason`, 2_000, 20),
  })).sort((left, right) => left.findingKey.localeCompare(right.findingKey))
  if (new Set(semanticWaivers.map(waiver => waiver.findingKey)).size !== semanticWaivers.length
    || semanticWaivers.length !== findings.length
    || findings.some((finding, index) => finding.findingKey !== semanticWaivers[index]?.findingKey)) {
    fail(new SfProjectCopyText("/source_78c6b9b017f58b7c442f0398",'所有当前模型建议项都必须逐项说明软豁免，且不能提交多余项'))
  }
  const confirmedAt = Date.now()
  const hardEvidence = parseTextOpenWorldCreatorHardGateEvidenceV1({
    schema: 'storyforge.text-open-world-creator-hard-gate-evidence', version: 1,
    build: authority.buildBinding, governanceSnapshotHash: authority.governanceSnapshotHash,
    checks: authority.hardChecks, evaluatedAt: confirmedAt,
  })
  const hardReceipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_CREATOR_HARD_GATE_ID_V1,
    verifierId: 'storyforge.creator-deterministic-hard-gates', verifierKind: 'deterministic',
    inputHashes: [authority.build.packageHash, authority.build.previewHash, authority.build.manifestHash,
      authority.build.qualityReportHash, authority.buildBinding.rootTerminalReceiptHash, authority.governanceSnapshotHash],
    environmentHash: null, evidence: hardEvidence, status: 'passed', policyId: HARD_GATE_POLICY_ID,
    evidenceRefs: authority.hardChecks.flatMap(check => check.evidenceHashes), createdAt: confirmedAt,
  })
  const semanticEvidence = parseTextOpenWorldCreatorSemanticDecisionEvidenceV1({
    schema: 'storyforge.text-open-world-creator-semantic-decision-evidence', version: 1,
    build: authority.buildBinding,
    reviews: authority.reviews.map(review => ({
      reviewKind: review.reviewKind, artifactHash: review.artifactHash, reviewHash: review.reviewHash,
      minimumScore: review.minimumScore, verdict: 'pass',
      findingKeys: review.findings.map(finding => finding.findingKey).sort(),
    })),
    waivers: semanticWaivers,
    humanChecks: input.humanChecks,
    authorNote: input.authorNote.trim(),
    decision: semanticWaivers.length ? 'passed-with-soft-waivers' : 'passed',
    confirmedAt,
  })
  const semanticReceipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_CREATOR_SEMANTIC_GATE_ID_V1,
    verifierId: 'storyforge.creator-human-quality-review', verifierKind: 'human-evidence',
    inputHashes: [authority.build.packageHash, ...authority.reviews.flatMap(review => [review.artifactHash, review.reviewHash])],
    environmentHash: null, evidence: semanticEvidence,
    status: semanticWaivers.length ? 'waived' : 'passed', policyId: SEMANTIC_POLICY_ID,
    evidenceRefs: authority.reviews.flatMap(review => [review.reviewHash, ...review.findings.map(finding => finding.findingKey)]),
    createdAt: confirmedAt,
  })
  const releaseEvidence = parseTextOpenWorldCreatorReleaseQualityEvidenceV1({
    schema: 'storyforge.text-open-world-creator-release-quality-evidence', version: 2,
    calibrationReceiptHash: before.internal.calibrationReceipt.receiptHash,
    visualReviewReceiptHash: before.internal.visual.receipt?.receiptHash ?? null,
    build: authority.buildBinding,
    hardGateReceiptHash: hardReceipt.receiptHash,
    semanticDecisionReceiptHash: semanticReceipt.receiptHash,
    grayboxReceiptHash: before.internal.grayboxReceipt.receiptHash,
    issueReceiptHashes: before.internal.issueSet.issueReceiptHashes,
    issueWaiverReceiptHashes: before.internal.issueSet.issueWaiverReceiptHashes,
    issueSetHash: before.internal.issueSet.issueSetHash,
    status: 'passed', completedAt: confirmedAt,
  })
  const releaseReceipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1,
    verifierId: 'storyforge.creator-release-quality-join', verifierKind: 'deterministic',
    inputHashes: [authority.build.packageHash, authority.build.previewHash, hardReceipt.receiptHash,
      before.internal.calibrationReceipt.receiptHash, semanticReceipt.receiptHash,
      before.internal.grayboxReceipt.receiptHash, before.internal.issueSet.issueSetHash,
      ...(before.internal.visual.receipt ? [before.internal.visual.receipt.receiptHash] : [])],
    environmentHash: null, evidence: releaseEvidence, status: 'passed', policyId: RELEASE_QUALITY_POLICY_ID,
    evidenceRefs: [hardReceipt.receiptHash, before.internal.calibrationReceipt.receiptHash, semanticReceipt.receiptHash,
      before.internal.grayboxReceipt.receiptHash, ...before.internal.issueSet.issueReceiptHashes,
      ...before.internal.issueSet.issueWaiverReceiptHashes,
      ...(before.internal.visual.receipt ? [before.internal.visual.receipt.receiptHash] : [])],
    createdAt: confirmedAt,
  })
  const pendingRows = [pendingReceiptRow(authority, hardReceipt), pendingReceiptRow(authority, semanticReceipt),
    pendingReceiptRow(authority, releaseReceipt, commit)]
  const issueRowsBefore = (await db.productQualityGateReceipts.where('buildId').equals(authority.build.id).toArray())
    .filter(row => row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1)
      || row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1))
  const issueRowsSnapshot = canonicalRows(issueRowsBefore)
  await db.transaction('rw', scopeTransactionTables(
    db.productProductions, db.productProductionBriefs, db.productBuilds,
    db.productBuildArtifacts, db.productQualityGateReceipts,
  ), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    const currentAll = await db.productQualityGateReceipts.where('buildId').equals(authority.build.id).toArray()
    await commit?.assertMayCommit()
    if (before.internal.visual.required) {
      const latestVisual = currentAll.filter(row => row.gateId === TEXT_OPEN_WORLD_VISUAL_REVIEW_GATE_V1)
        .sort((a, b) => b.createdAt - a.createdAt || (b.id ?? -1) - (a.id ?? -1))[0]
      if (!latestVisual || latestVisual.status !== 'passed'
        || latestVisual.receiptHash !== before.internal.visual.receipt?.receiptHash) fail(new SfProjectCopyText("/source_10a99daee48f91f007dc48dc",'逐图确认在冻结发布质量前变化'))
    }
    const currentIssues = currentAll.filter(row => row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1)
      || row.gateId.startsWith(TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1))
    if (canonicalRows(currentIssues) !== issueRowsSnapshot) fail(new SfProjectCopyText("/source_b151c369dd51d9455594c1d4",'问题/豁免集合在冻结发布质量前变化'))
    const latestGraybox = currentAll.filter(row => row.gateId === TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1)
      .sort((left, right) => right.createdAt - left.createdAt || (right.id ?? -1) - (left.id ?? -1))[0]
    if (!latestGraybox || latestGraybox.receiptHash !== before.internal.grayboxReceipt!.receiptHash) {
      fail(new SfProjectCopyText("/source_95590f0a4875df8a64ab89c0",'灰盒回执在冻结发布质量前变化'))
    }
    const latestCalibration = currentAll.filter(row => row.gateId === TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1)
      .sort((left, right) => right.createdAt - left.createdAt || (right.id ?? -1) - (left.id ?? -1))[0]
    if (!latestCalibration || latestCalibration.receiptHash !== before.internal.calibrationReceipt!.receiptHash
      || latestCalibration.status !== 'passed') fail(new SfProjectCopyText("/source_a20c22b2400a339c90f2bb8b",'独立校准回执在冻结发布质量前变化'))
    for (const [index, receipt] of [hardReceipt, semanticReceipt, releaseReceipt].entries()) {
      const existing = await db.productQualityGateReceipts
        .where('[buildId+gateId+receiptHash]').equals([authority.build.id, receipt.gateId, receipt.receiptHash]).first()
      if (!existing) await db.productQualityGateReceipts.add(pendingRows[index]!)
    }
    await commit?.assertMayCommit()
  })
  const after = await readTextOpenWorldCreatorQualityWorkspaceV1({
    scope: authority.scope, productionId: authority.production.id, expectedBuildId: authority.build.id,
  })
  if (!after.releaseQualityReady) fail(new SfProjectCopyText("/source_b4f73fb56b5e079a43be9041",'发布质量回执写入后复验失败'))
  return after
}

export async function requirePassedTextOpenWorldCreatorQualityGateV1(input: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
}): Promise<TextOpenWorldCreatorQualityReceiptV1<TextOpenWorldCreatorReleaseQualityEvidenceV1>> {
  const workspace = await readTextOpenWorldCreatorQualityWorkspaceV1({
    scope: input.scope, productionId: input.productionId, expectedBuildId: input.buildId,
  })
  if (!workspace.releaseQualityReady || !workspace.releaseQualityReceipt) {
    fail(((sfDetailP029)=>new SfProjectCopyText("/source_bbc2fc39b053aaa82f942e72",`当前Creator Build未通过发布质量门:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(workspace.blockers.join('；') || 'unknown')))
  }
  return workspace.releaseQualityReceipt
}

export function portableTextOpenWorldCreatorIssueJsonV1(issue: TextOpenWorldCreatorIssueRecordV1): string {
  const evidence = parseTextOpenWorldCreatorIssueEvidenceV1(issue.receipt.evidence)
  return canonicalProductProductionJsonV2({
    schema: 'storyforge.text-open-world-creator-portable-issue', version: 1,
    issue: evidence,
    issueReceiptHash: issue.receipt.receiptHash,
    waiver: issue.waiver ? parseTextOpenWorldCreatorIssueWaiverEvidenceV1(issue.waiver.evidence) : null,
    waiverReceiptHash: issue.waiver?.receiptHash ?? null,
  })
}

async function visualReviewInputs(authority: BuildAuthorityV1) {
  if (!authority.hardChecks.find(check => check.gateKey === 'creator-artifacts.production-validated')?.passed) {
    fail(new SfProjectCopyText("/source_54ff2b3d369da661f08ccbe2",'图片审查需要当前 Build 的完整产物验证'))
  }
  const requirementRow = authority.artifacts.find(row => row.artifactKey === 'text-open-world.media-requirements')
    ?? fail(new SfProjectCopyText("/source_67c1c0f01d1e03fb50e8ca72",'图片审查缺少冻结媒资需求'))
  const requirements = JSON.parse(requirementRow.payloadJson) as import('../types').TextOpenWorldMediaRequirementsV1
  const rows = authority.artifacts.filter(row => row.controlEpoch === authority.build.controlEpoch
    && /^text-open-world\.media\.visual\.\d{3}$/.test(row.artifactKey))
    .sort((a, b) => a.artifactKey.localeCompare(b.artifactKey))
  const assets = rows.map(row => {
    const metadata = object(JSON.parse(row.metadataJson), new SfProjectCopyText("/source_887646c1442da7d22f3d3dee",'media metadata'))
    const slot = requirements.slots.find(item => item.subjectKey === metadata.sceneTag
      && ['character-portrait', 'scene-background', 'ui-skin'].includes(item.kind))
      ?? fail(((sfDetailP030)=>new SfProjectCopyText("/source_6feb5082eec8ed002cbc90a2",`图片没有内容主体绑定:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(row.artifactKey)))
    if (row.blobObjectId == null || !row.mimeType) fail(new SfProjectCopyText("/source_38e37f0475e40e69491e4dbb",'图片缺少物理媒资'))
    if (slot.subjectKind === 'actor' && metadata.characterTag && metadata.characterTag !== slot.subjectKey) {
      fail(((sfDetailP031)=>new SfProjectCopyText("/source_6cabf3461ae1b287049c78e6",`角色图片身份与消费绑定不一致:${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(row.artifactKey)))
    }
    const characterKey = slot.subjectKind === 'actor' ? slot.subjectKey
      : requirements.coverage.requiredActorKeys.includes(String(metadata.characterTag)) ? String(metadata.characterTag) : null
    const evidence: TextOpenWorldVisualReviewAssetV1 = {
      artifactKey: row.artifactKey, contentHash: row.contentHash, subjectKey: slot.subjectKey,
      characterKey, alt: String(metadata.altText ?? ''), width: Number(metadata.width),
      height: Number(metadata.height), mimeType: row.mimeType, source: String(metadata.source ?? ''),
      license: String(metadata.license ?? ''),
    }
    return { ...evidence, blobObjectId: row.blobObjectId, byteSize: row.byteSize }
  })
  const consistency = await inspectTextOpenWorldVisualConsistencyV1(assets.map(({ blobObjectId: _blob, byteSize: _bytes, ...asset }) => asset))
  return { assets, consistency }
}

async function readVisualReview(authority: BuildAuthorityV1, visual: Awaited<ReturnType<typeof visualReviewInputs>>) {
  const assetsHash = visual.consistency.assetsHash
  const receipt = await latestFixedReceipt({
    authority, gateId: TEXT_OPEN_WORLD_VISUAL_REVIEW_GATE_V1,
    verifierId: 'storyforge.author-visual-review', policyId: TEXT_OPEN_WORLD_VISUAL_REVIEW_POLICY_V1,
    statuses: ['passed', 'failed'], parseEvidence: parseTextOpenWorldVisualReviewEvidenceV1,
  })
  if (receipt && (!bindingEquals(receipt.evidence.build, authority.buildBinding)
    || receipt.evidence.assetsHash !== assetsHash || receipt.gateReceipt.verifierKind !== 'human-evidence'
    || !stringListsEqual(receipt.gateReceipt.inputHashes, [authority.build.packageHash, assetsHash])
    || receipt.status !== (receipt.evidence.passed ? 'passed' : 'failed')
    || receipt.createdAt !== receipt.evidence.confirmedAt || receipt.row.createdAt !== receipt.createdAt
    || receipt.gateReceipt.environmentHash !== null
    || !stringListsEqual(receipt.evidence.decisions.map(item => item.artifactKey), visual.assets.map(item => item.artifactKey))
    || !stringListsEqual(receipt.gateReceipt.evidenceRefs, [...new Set(visual.assets.map(item => item.contentHash))]))) fail(new SfProjectCopyText("/source_d4d449c172b88ae23fbb6a71",'逐图回执已失效或绑定错误'))
  return receipt
}

async function visualReviewGate(authority: BuildAuthorityV1) {
  const integration = authority.artifacts.find(row => row.artifactKey === 'text-open-world.integration-report')
  const required = !!integration && JSON.parse(integration.payloadJson).version === 2
    && authority.artifacts.some(row => row.artifactKey.startsWith('text-open-world.media.visual.'))
  if (!required) return { required: false, receipt: null }
  const visual = await visualReviewInputs(authority)
  const receipt = await readVisualReview(authority, visual)
  return { required: true, receipt: visual.consistency.issues.length ? null : receipt }
}

export async function readTextOpenWorldVisualReviewWorkspaceV1(input: {
  scope: WorkspaceScope; productionId: number; buildId: number
}) {
  const authority = await loadBuildAuthority({ ...input, expectedBuildId: input.buildId })
  const visual = await visualReviewInputs(authority)
  const receipt = await readVisualReview(authority, visual)
  return {
    build: authority.buildBinding, ...visual, receipt: publicReceipt(receipt),
    immutableRelease: authority.build.status === 'released',
  }
}

export async function recordTextOpenWorldVisualReviewV1(input: {
  scope: WorkspaceScope; productionId: number; buildId: number
  expectedAssetsHash: string
  decisions: TextOpenWorldVisualDecisionV1[]
  characterConsistencyConfirmed: true
  imagesActuallyViewed: true
  noAutomationProxy: true
}, commit?: ProductQualityGateCommitAuthorityV1) {
  input = structuredClone(input)
  const authority = await loadBuildAuthority({ ...input, expectedBuildId: input.buildId })
  assertTextOpenWorldProductionNewWorkV1(authority.production, authority.briefRow, '新增制作质量验收')
  if (authority.build.status === 'released') fail(new SfProjectCopyText("/source_02a13b8f892656aaf63b8de6",'已发布 Build 的视觉确认保留原回执；需要变更请创建子 Build'))
  const visual = await visualReviewInputs(authority)
  if (input.expectedAssetsHash !== visual.consistency.assetsHash || visual.consistency.issues.length > 0) {
    fail(new SfProjectCopyText("/source_6da4cb5c0613a0971c767a5e",'图片集合已变化或基础一致性检查未通过'))
  }
  const decisionKeys = input.decisions.map(item => item.artifactKey).sort((left, right) => left.localeCompare(right))
  if (!stringListsEqual(decisionKeys, visual.assets.map(item => item.artifactKey))) {
    fail(new SfProjectCopyText("/source_1462d695b7bbb455caaaabed",'必须对当前全部图片逐一确认，不能漏项或重复'))
  }
  const evidence = parseTextOpenWorldVisualReviewEvidenceV1({
    schema: 'storyforge.text-open-world-visual-review', version: 1, build: authority.buildBinding,
    assetsHash: visual.consistency.assetsHash,
    decisions: input.decisions.map(item => ({ ...item, note: item.note.trim() }))
      .sort((a, b) => a.artifactKey.localeCompare(b.artifactKey)),
    characterConsistencyConfirmed: input.characterConsistencyConfirmed,
    imagesActuallyViewed: input.imagesActuallyViewed, noAutomationProxy: input.noAutomationProxy,
    passed: input.decisions.every(item => item.decision === 'approved'), confirmedAt: Date.now(),
  } satisfies TextOpenWorldVisualReviewEvidenceV1)
  const blobs = await Promise.all(visual.assets.map(async asset => {
    const bytes = await readMediaBlobObjectData({ scope: authority.scope, blobObjectId: asset.blobObjectId,
      expected: { contentHash: asset.contentHash, mimeType: asset.mimeType, byteSize: asset.byteSize } })
    const row = await db.mediaBlobObjects.get(asset.blobObjectId) ?? fail(new SfProjectCopyText("/source_160268fa7d0fef606a315d58",'图片物理数据不存在'))
    return { row, bytes, expectedBytes: new Uint8Array(bytes) }
  }))
  const receipt = await createGateReceipt({
    gateId: TEXT_OPEN_WORLD_VISUAL_REVIEW_GATE_V1, verifierId: 'storyforge.author-visual-review',
    verifierKind: 'human-evidence', inputHashes: [authority.build.packageHash, evidence.assetsHash],
    environmentHash: null, evidence, status: evidence.passed ? 'passed' : 'failed',
    policyId: TEXT_OPEN_WORLD_VISUAL_REVIEW_POLICY_V1, evidenceRefs: visual.assets.map(asset => asset.contentHash),
    createdAt: evidence.confirmedAt,
  })
  const pending = pendingReceiptRow(authority, receipt, commit)
  await db.transaction('rw', scopeTransactionTables(db.productProductions, db.productProductionBriefs,
    db.productBuilds, db.productBuildArtifacts, db.mediaBlobObjects, db.productQualityGateReceipts), async () => {
    await assertAuthorityRowsUnchangedInTransaction(authority)
    await commit?.assertMayCommit()
    for (const witness of blobs) {
      const row = await db.mediaBlobObjects.get(witness.row.id!)
      const { data: _expectedData, ...expectedMetadata } = witness.row
      const { data: _currentData, ...currentMetadata } = row ?? {}
      if (!row || canonicalProductProductionJsonV2(currentMetadata) !== canonicalProductProductionJsonV2(expectedMetadata)
        || (row.backend === 'indexeddb' && (!row.data || row.data.byteLength !== witness.bytes.byteLength
          || new Uint8Array(row.data).some((value, index) => value !== witness.expectedBytes[index])))) {
        fail(new SfProjectCopyText("/source_3fb60200ae1529c562799433",'逐图确认前媒资已变化'))
      }
    }
    await db.productQualityGateReceipts.add(pending)
    await commit?.assertMayCommit()
  })
  return readTextOpenWorldVisualReviewWorkspaceV1(input)
}
