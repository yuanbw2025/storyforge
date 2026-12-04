import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProductQualityGateReceiptStatusV1 } from '../types'
import { isSha256Hash } from '../product-production/hash'

export const TEXT_OPEN_WORLD_CREATOR_HARD_GATE_ID_V1 = 'text-open-world.creator.hard-gates'
export const TEXT_OPEN_WORLD_CREATOR_SEMANTIC_GATE_ID_V1 = 'text-open-world.creator.semantic-release'
export const TEXT_OPEN_WORLD_CREATOR_GRAYBOX_GATE_ID_V1 = 'text-open-world.creator.graybox'
export const TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_GATE_ID_V1 = 'text-open-world.creator.full-playtest'
export const TEXT_OPEN_WORLD_CREATOR_UPDATE_VERIFICATION_GATE_ID_V1 = 'text-open-world.creator.update-verification'
export const TEXT_OPEN_WORLD_CREATOR_CALIBRATION_GATE_ID_V1 = 'text-open-world.creator.release-calibration'
export const TEXT_OPEN_WORLD_CREATOR_RELEASE_QUALITY_GATE_ID_V1 = 'text-open-world.creator.release-quality'
export const TEXT_OPEN_WORLD_CREATOR_ISSUE_GATE_PREFIX_V1 = 'text-open-world.creator.issue.'
export const TEXT_OPEN_WORLD_CREATOR_ISSUE_WAIVER_GATE_PREFIX_V1 = 'text-open-world.creator.issue-waiver.'

export const TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1 = [
  'narrative', 'quest', 'gameplay', 'balance', 'ui-accessibility', 'media',
  'performance', 'cost-wait', 'save-recovery', 'data-integrity', 'other',
] as const
export type TextOpenWorldCreatorIssueCategoryV1 = typeof TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1[number]
export type TextOpenWorldCreatorIssueSeverityV1 = 'advisory' | 'blocking'

export const TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1 = [
  'mainline-ending', 'governed-action', 'world-exploration', 'combat',
  'growth-or-economy', 'checkpoint-replay',
] as const
export type TextOpenWorldCreatorGrayboxCoverageKeyV1 = typeof TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1[number]

export const TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1 = [
  'action-clarity', 'narrative-rhythm', 'growth-feedback', 'combat-experience',
  'quest-variety', 'map-and-journal-usability', 'free-input-quality',
  'world-evolution-visibility', 'content-duration', 'cost-and-wait',
] as const
export type TextOpenWorldCreatorFullPlaytestCriterionV1 = typeof TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1[number]

export interface TextOpenWorldCreatorBuildBindingV1 {
  productionKey: string
  buildNumber: number
  packageHash: string
  previewHash: string
  manifestHash: string
  qualityReportHash: string
  rootTerminalReceiptHash: string
}

export interface TextOpenWorldCreatorHardGateCheckV1 {
  gateKey: string
  label: string
  passed: boolean
  evidenceHashes: string[]
}

export interface TextOpenWorldCreatorHardGateEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-hard-gate-evidence'
  version: 1
  build: TextOpenWorldCreatorBuildBindingV1
  governanceSnapshotHash: string
  checks: TextOpenWorldCreatorHardGateCheckV1[]
  evaluatedAt: number
}

export interface TextOpenWorldCreatorReviewScoreV1 {
  metricKey: string
  score: number
  rationale: string
}

export interface TextOpenWorldCreatorReviewFindingV1 {
  findingKey: string
  reviewKind: 'balance' | 'semantic'
  severity: 'advisory' | 'blocking'
  metricKey: string
  score: number
  summary: string
  evidence: string
  targetArtifactKey: string
  targetEntityKeys: string[]
  repairTaskKey: string
}

export interface TextOpenWorldCreatorReviewSummaryV1 {
  reviewKind: 'balance' | 'semantic'
  artifactHash: string
  reviewHash: string
  minimumScore: number
  threshold: number
  verdict: 'pass' | 'repair-required'
  scores: TextOpenWorldCreatorReviewScoreV1[]
  findings: TextOpenWorldCreatorReviewFindingV1[]
}

export interface TextOpenWorldCreatorSemanticWaiverV1 {
  findingKey: string
  reason: string
}

export interface TextOpenWorldCreatorHumanQualityChecksV1 {
  narrativeAndGuidanceReviewed: true
  regionalAndQuestVarietyReviewed: true
  dialogueAndKnowledgeReviewed: true
  mediaAndAccessibilityReviewed: true
  issueListComplete: true
}

export interface TextOpenWorldCreatorSemanticDecisionEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-semantic-decision-evidence'
  version: 1
  build: TextOpenWorldCreatorBuildBindingV1
  reviews: Array<{
    reviewKind: 'balance' | 'semantic'
    artifactHash: string
    reviewHash: string
    minimumScore: number
    verdict: 'pass'
    findingKeys: string[]
  }>
  waivers: TextOpenWorldCreatorSemanticWaiverV1[]
  humanChecks: TextOpenWorldCreatorHumanQualityChecksV1
  authorNote: string
  decision: 'passed' | 'passed-with-soft-waivers'
  confirmedAt: number
}

export interface TextOpenWorldCreatorGrayboxEnvironmentV1 {
  browserName: string
  browserVersion: string
  platform: string
  viewport: { width: number; height: number }
}

export interface TextOpenWorldCreatorGrayboxSessionEvidenceV1 {
  sessionWitnessKey: string
  runtimeSourceHash: string
  seedHash: string
  titleHash: string
  status: 'active' | 'paused' | 'completed' | 'archived'
  initialStateHash: string
  currentStateHash: string
  eventStreamHash: string
  eventCount: number
  throughSequence: number
  endingKey: string | null
  actionKeys: string[]
  checkpointStateHashes: string[]
  coverageKeys: TextOpenWorldCreatorGrayboxCoverageKeyV1[]
  startedAt: number
  updatedAt: number
}

export interface TextOpenWorldCreatorGrayboxHumanChecksV1 {
  refreshedAndRecovered: true
  guidanceWasUnderstandable: true
  narrativeExperienceReviewed: true
  mediaAndFallbacksReviewed: true
  allObservedProblemsReported: true
}

export interface TextOpenWorldCreatorGrayboxEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-graybox-evidence'
  version: 1
  build: TextOpenWorldCreatorBuildBindingV1
  sessions: TextOpenWorldCreatorGrayboxSessionEvidenceV1[]
  combinedCoverageKeys: TextOpenWorldCreatorGrayboxCoverageKeyV1[]
  environment: TextOpenWorldCreatorGrayboxEnvironmentV1
  humanChecks: TextOpenWorldCreatorGrayboxHumanChecksV1
  authorNote: string
  confirmedAt: number
}

export interface TextOpenWorldCreatorFullPlaytestRouteV1 {
  session: TextOpenWorldCreatorGrayboxSessionEvidenceV1
  reportedActiveMinutes: number
}

export interface TextOpenWorldCreatorFullPlaytestRuntimeAIEvidenceV1 {
  runCount: number
  modelRequestCount: number
  modelResponseCount: number
  freeInputResponseCount: number
  failedRunCount: number
  totalObservedWaitMs: number
  maximumObservedWaitMs: number
  evidenceHash: string
}

export interface TextOpenWorldCreatorFullPlaytestAssessmentV1 {
  criterionKey: TextOpenWorldCreatorFullPlaytestCriterionV1
  rating: 1 | 2 | 3 | 4 | 5
  note: string
}

export interface TextOpenWorldCreatorFullPlaytestHumanChecksV1 {
  personallyPlayedAllRoutes: true
  noAutomationOrModelProxy: true
  freeInputActuallyTested: true
  allObservedProblemsReported: true
}

export interface TextOpenWorldCreatorFullPlaytestEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-full-playtest-evidence'
  version: 1
  build: TextOpenWorldCreatorBuildBindingV1
  routes: TextOpenWorldCreatorFullPlaytestRouteV1[]
  endingKeys: string[]
  combinedCoverageKeys: TextOpenWorldCreatorGrayboxCoverageKeyV1[]
  runtimeAi: TextOpenWorldCreatorFullPlaytestRuntimeAIEvidenceV1
  calibrationReceiptHash: string
  costObservation: {
    source: 'provider-dashboard' | 'not-available'
    runtimeCostUsd: number | null
    note: string
  }
  assessments: TextOpenWorldCreatorFullPlaytestAssessmentV1[]
  environment: TextOpenWorldCreatorGrayboxEnvironmentV1
  humanChecks: TextOpenWorldCreatorFullPlaytestHumanChecksV1
  issueReceiptHashes: string[]
  issueSetHash: string
  authorNote: string
  outcome: 'accepted' | 'repair-required'
  confirmedAt: number
}

export interface TextOpenWorldCreatorUpdateReleaseBindingV1 {
  releaseUid: string
  releaseVersion: number
  releaseHash: string
  packageHash: string
}

export interface TextOpenWorldCreatorUpdateIssueResolutionV1 {
  sourceIssueReceiptHash: string
  issueKey: string
  category: TextOpenWorldCreatorIssueCategoryV1
  severity: TextOpenWorldCreatorIssueSeverityV1
  affectedStableKeys: string[]
  targetRouteWitnessKeys: string[]
  verificationNote: string
}

export interface TextOpenWorldCreatorUpdateLowScoreResolutionV1 {
  criterionKey: TextOpenWorldCreatorFullPlaytestCriterionV1
  sourceRating: 1 | 2
  targetRating: 3 | 4 | 5
  targetRouteWitnessKeys: string[]
  verificationNote: string
}

export interface TextOpenWorldCreatorUpdateSaveWitnessV1 {
  mode: 'continued-on-source-release' | 'explicit-migration-child'
  sourceSessionWitnessKey: string
  sourceStateHash: string
  sourceThroughSequence: number
  targetSessionWitnessKey: string | null
  targetStateHash: string | null
  migrationPreviewHash: string | null
}

export interface TextOpenWorldCreatorUpdateVerificationHumanChecksV1 {
  repairedBehaviorRetested: true
  oldVersionStillAvailable: true
  savePolicyActuallyVerified: true
  noAutomationOrModelProxy: true
}

export interface TextOpenWorldCreatorUpdateVerificationEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-update-verification-evidence'
  version: 1
  sourceBuild: TextOpenWorldCreatorBuildBindingV1
  targetBuild: TextOpenWorldCreatorBuildBindingV1
  sourceRelease: TextOpenWorldCreatorUpdateReleaseBindingV1
  targetRelease: TextOpenWorldCreatorUpdateReleaseBindingV1
  sourceFullPlaytestReceiptHash: string
  targetFullPlaytestReceiptHash: string
  repairAuthorizationHash: string
  impactPlanHash: string
  derivedCommandHashes: string[]
  targetTaskKeys: string[]
  staleTaskKeys: string[]
  issueResolutions: TextOpenWorldCreatorUpdateIssueResolutionV1[]
  lowScoreResolutions: TextOpenWorldCreatorUpdateLowScoreResolutionV1[]
  compatibility: {
    level: 'compatible' | 'restart-recommended' | 'breaking'
    migrationPolicy: 'identity' | 'additive' | 'pin-old-save'
    reportHash: string
  }
  saveWitness: TextOpenWorldCreatorUpdateSaveWitnessV1
  humanChecks: TextOpenWorldCreatorUpdateVerificationHumanChecksV1
  authorNote: string
  verifiedAt: number
}

export const TEXT_OPEN_WORLD_CREATOR_CALIBRATION_METRICS_V1 = [
  'mainline-quality', 'significant-stories', 'template-differentiation',
] as const
export type TextOpenWorldCreatorCalibrationMetricV1 = typeof TEXT_OPEN_WORLD_CREATOR_CALIBRATION_METRICS_V1[number]

export interface TextOpenWorldCreatorCalibrationEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-calibration-evidence'
  version: 1
  build: TextOpenWorldCreatorBuildBindingV1
  generator: {
    provider: string
    model: string
    bindingHash: string
  }
  independentReview: {
    provider: string
    model: string
    promptVersion: string
    inputHash: string
    outputHash: string
    inputTokens: number | null
    outputTokens: number | null
    finishReason: string | null
    durationMs: number
    scores: Array<{
      metricKey: TextOpenWorldCreatorCalibrationMetricV1
      score: number
      rationale: string
    }>
    findings: string[]
  }
  productionSemanticReview: {
    reviewHash: string
    scores: Array<{ metricKey: string; score: number; rationale: string }>
  }
  templateDifferentiation: {
    templateCount: number
    variantCount: number
    minimumVariantsPerTemplate: number
    exactDuplicateTitleCount: number
    exactDuplicateDescriptionCount: number
    maximumPairSimilarityBasisPoints: number
  }
  contentDuration: {
    mainlineMinutes: number
    optionalInventoryMinutes: number
    totalAuthoredMinutes: number
    typicalPlaythroughMinutes: number
    requestedMainlineMinimum: number
    requestedMainlineMaximum: number
    requestedOptionalMinimum: number
    requestedOptionalMaximum: number
  }
  productionUsage: {
    ledgerHash: string
    modelCalls: number
    inputTokens: number
    outputTokens: number
    totalDurationMs: number
    averageCallDurationMs: number
    p95CallDurationMs: number
    maximumCallDurationMs: number
    estimatedTextCostUsd: number
    priceQuoteHash: string
    priceQuoteSource: string
    priceQuoteAsOf: string
    budgetMaximumCalls: number
    budgetMaximumInputTokens: number
    budgetMaximumOutputTokens: number
    budgetMaximumDurationMs: number
    budgetMaximumCostUsd: number
  }
  checks: Array<{ key: string; passed: boolean; summary: string }>
  passed: boolean
  evaluatedAt: number
}

export interface TextOpenWorldCreatorCalibrationUsageSourceV1 {
  buildNumber: number
  briefHash: string
  planHash: string
  origin: 'creator-start-v1' | 'creator-repair-v1' | 'creator-media-v1' | 'creator-budget-recovery-v1'
  proofHash: string
  usage: TextOpenWorldCreatorCalibrationEvidenceV1['productionUsage']
  observedModelCalls: number
  observedInputTokens: number
  observedOutputTokens: number
  unknownAttemptCount: number
  chargedUpperBoundAttemptCount: number
}

/** V1 receipts remain immutable. V2 additionally binds the actual, verified
 * production ancestors; a media-only child still reports zero new calls. */
export interface TextOpenWorldCreatorCalibrationEvidenceV2
  extends Omit<TextOpenWorldCreatorCalibrationEvidenceV1, 'version'> {
  version: 2
  productionLineage: TextOpenWorldCreatorCalibrationUsageSourceV1[]
  reusedReviewReceiptHash: string | null
}

export type TextOpenWorldCreatorCalibrationEvidence =
  | TextOpenWorldCreatorCalibrationEvidenceV1
  | TextOpenWorldCreatorCalibrationEvidenceV2

export interface TextOpenWorldCreatorCalibrationReadinessV1 {
  generator: { provider: string; model: string }
  grader: { provider: string; model: string }
  credentialReady: boolean
  independentIdentity: boolean
  ready: boolean
  issue: string | null
}

export interface TextOpenWorldCreatorIssueRuntimeWitnessV1 {
  sessionWitnessKey: string
  runtimeSourceHash: string
  currentStateHash: string
  eventStreamHash: string
  throughSequence: number
}

export interface TextOpenWorldCreatorIssueEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-issue-evidence'
  version: 1
  build: TextOpenWorldCreatorBuildBindingV1
  issueKey: string
  issueFingerprint: string
  severity: TextOpenWorldCreatorIssueSeverityV1
  category: TextOpenWorldCreatorIssueCategoryV1
  summary: string
  preconditions: string[]
  reproductionSteps: string[]
  expected: string
  actual: string
  affectedStableKeys: string[]
  runtimeWitness: TextOpenWorldCreatorIssueRuntimeWitnessV1 | null
  sourceTextExcluded: true
  reportedAt: number
}

export interface TextOpenWorldCreatorIssueWaiverEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-issue-waiver-evidence'
  version: 1
  build: TextOpenWorldCreatorBuildBindingV1
  issueKey: string
  issueReceiptHash: string
  reason: string
  confirmation: 'author-accepts-advisory-risk'
  confirmedAt: number
}

export interface TextOpenWorldCreatorReleaseQualityEvidenceV1 {
  schema: 'storyforge.text-open-world-creator-release-quality-evidence'
  version: 1 | 2
  /** Version 2 freezes the calibration and optional visual join for portable verification. */
  calibrationReceiptHash?: string
  visualReviewReceiptHash?: string | null
  build: TextOpenWorldCreatorBuildBindingV1
  hardGateReceiptHash: string
  semanticDecisionReceiptHash: string
  grayboxReceiptHash: string
  issueReceiptHashes: string[]
  issueWaiverReceiptHashes: string[]
  issueSetHash: string
  status: 'passed'
  completedAt: number
}

export interface TextOpenWorldCreatorQualityReceiptV1<T> {
  rowId: number
  gateId: string
  status: ProductQualityGateReceiptStatusV1
  receiptHash: string
  evidence: T
  createdAt: number
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_b745742d3f035d7a8447fa75", `[text-open-world-creator-quality-contract] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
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

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number, minimum = 1): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_fe9255bef01b796d0c62e1bb",`${sfDetailP03} 必须是文本`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (normalized.length < minimum || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_1e9d5332a1b4f78522fe43b3",`${sfDetailP04} 长度无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (!Number.isInteger(value) || Number(value) < minimum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return Number(value)
}

function finiteNumber(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP06} 无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}

function hash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !isSha256Hash(value)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_8959fa700601c09ef45c0938",`${sfDetailP07} 不是SHA-256`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return value
}

function hashList(value: unknown, label: string | SfProjectCopyFragment, maximum = 10_000): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP08)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP08} 无效`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  const rows = value.map((item, index) => hash(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(rows).size !== rows.length || [...rows].sort().some((item, index) => item !== rows[index])) {
    fail(((sfDetailP09)=>new SfProjectCopyText("/source_40b3f1823e730e196222a55d",`${sfDetailP09} 必须唯一排序`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  }
  return rows
}

function textList(value: unknown, label: string | SfProjectCopyFragment, maximumItems: number, maximumLength: number, minimumItems = 0): string[] {
  if (!Array.isArray(value) || value.length < minimumItems || value.length > maximumItems) fail(((sfDetailP010)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP010} 数量无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  const rows = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), maximumLength))
  if (new Set(rows).size !== rows.length) fail(((sfDetailP011)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP011} 不能重复`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return rows
}

export function parseTextOpenWorldCreatorBuildBindingV1(value: unknown): TextOpenWorldCreatorBuildBindingV1 {
  const row = record(value, 'build')
  exactKeys(row, [
    'productionKey', 'buildNumber', 'packageHash', 'previewHash', 'manifestHash',
    'qualityReportHash', 'rootTerminalReceiptHash',
  ], 'build')
  return {
    productionKey: text(row.productionKey, 'productionKey', 200),
    buildNumber: integer(row.buildNumber, 'buildNumber', 1),
    packageHash: hash(row.packageHash, 'packageHash'),
    previewHash: hash(row.previewHash, 'previewHash'),
    manifestHash: hash(row.manifestHash, 'manifestHash'),
    qualityReportHash: hash(row.qualityReportHash, 'qualityReportHash'),
    rootTerminalReceiptHash: hash(row.rootTerminalReceiptHash, 'rootTerminalReceiptHash'),
  }
}

function parseEnvironment(value: unknown): TextOpenWorldCreatorGrayboxEnvironmentV1 {
  const row = record(value, 'environment')
  exactKeys(row, ['browserName', 'browserVersion', 'platform', 'viewport'], 'environment')
  const viewport = record(row.viewport, 'environment.viewport')
  exactKeys(viewport, ['width', 'height'], 'environment.viewport')
  return {
    browserName: text(row.browserName, 'browserName', 200),
    browserVersion: text(row.browserVersion, 'browserVersion', 500),
    platform: text(row.platform, 'platform', 200),
    viewport: {
      width: integer(viewport.width, 'viewport.width', 1),
      height: integer(viewport.height, 'viewport.height', 1),
    },
  }
}

export function parseTextOpenWorldCreatorHardGateEvidenceV1(value: unknown): TextOpenWorldCreatorHardGateEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_3709db487f77d17ea82750d6",'hard gate evidence'))
  exactKeys(row, ['schema', 'version', 'build', 'governanceSnapshotHash', 'checks', 'evaluatedAt'], new SfProjectCopyText("/source_3709db487f77d17ea82750d6",'hard gate evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-hard-gate-evidence' || row.version !== 1
    || !Array.isArray(row.checks) || row.checks.length < 1 || row.checks.length > 200) fail(new SfProjectCopyText("/source_1aa4f7425ce5035ea7b8a522",'hard gate evidence 身份或数量无效'))
  const checks = row.checks.map((value, index) => {
    const check = record(value, `checks[${index}]`)
    exactKeys(check, ['gateKey', 'label', 'passed', 'evidenceHashes'], `checks[${index}]`)
    if (typeof check.passed !== 'boolean') fail(((sfDetailP012)=>new SfProjectCopyText("/source_ae9a681efeeb3ef19f705fa0",`checks[${sfDetailP012}].passed 无效`,{p0:sfDetailP012}))(sfCopyParameter(index)))
    return {
      gateKey: text(check.gateKey, `checks[${index}].gateKey`, 200),
      label: text(check.label, `checks[${index}].label`, 500),
      passed: check.passed,
      evidenceHashes: hashList(check.evidenceHashes, `checks[${index}].evidenceHashes`, 50),
    }
  })
  if (new Set(checks.map(check => check.gateKey)).size !== checks.length
    || checks.some(check => !check.passed)) fail(new SfProjectCopyText("/source_5edf221f2087aca748d3f17e",'hard gate evidence 不能包含重复或未通过硬门'))
  return {
    schema: 'storyforge.text-open-world-creator-hard-gate-evidence', version: 1,
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build),
    governanceSnapshotHash: hash(row.governanceSnapshotHash, 'governanceSnapshotHash'),
    checks, evaluatedAt: integer(row.evaluatedAt, 'evaluatedAt', 1),
  }
}

function parseHumanQualityChecks(value: unknown): TextOpenWorldCreatorHumanQualityChecksV1 {
  const row = record(value, 'humanChecks')
  const keys = [
    'narrativeAndGuidanceReviewed', 'regionalAndQuestVarietyReviewed',
    'dialogueAndKnowledgeReviewed', 'mediaAndAccessibilityReviewed', 'issueListComplete',
  ] as const
  exactKeys(row, keys, 'humanChecks')
  if (keys.some(key => row[key] !== true)) fail(new SfProjectCopyText("/source_851203111c1e28504fff9ec3",'所有人工质量检查必须明确确认'))
  return row as unknown as TextOpenWorldCreatorHumanQualityChecksV1
}

export function parseTextOpenWorldCreatorSemanticDecisionEvidenceV1(value: unknown): TextOpenWorldCreatorSemanticDecisionEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_5e94a1d8196b085778d82acf",'semantic decision evidence'))
  exactKeys(row, [
    'schema', 'version', 'build', 'reviews', 'waivers', 'humanChecks', 'authorNote',
    'decision', 'confirmedAt',
  ], new SfProjectCopyText("/source_5e94a1d8196b085778d82acf",'semantic decision evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-semantic-decision-evidence' || row.version !== 1
    || !Array.isArray(row.reviews) || row.reviews.length !== 2
    || !Array.isArray(row.waivers)
    || !['passed', 'passed-with-soft-waivers'].includes(String(row.decision))) fail(new SfProjectCopyText("/source_619971439d68749f4110635a",'semantic decision 身份或基础字段无效'))
  const reviews = row.reviews.map((value, index) => {
    const review = record(value, `reviews[${index}]`)
    exactKeys(review, [
      'reviewKind', 'artifactHash', 'reviewHash', 'minimumScore', 'verdict', 'findingKeys',
    ], `reviews[${index}]`)
    if (!['balance', 'semantic'].includes(String(review.reviewKind)) || review.verdict !== 'pass'
      || !Number.isInteger(review.minimumScore) || Number(review.minimumScore) < 0 || Number(review.minimumScore) > 100) {
      fail(((sfDetailP013)=>new SfProjectCopyText("/source_0331168d7718763797569671",`reviews[${sfDetailP013}] 无效`,{p0:sfDetailP013}))(sfCopyParameter(index)))
    }
    return {
      reviewKind: review.reviewKind as 'balance' | 'semantic',
      artifactHash: hash(review.artifactHash, `reviews[${index}].artifactHash`),
      reviewHash: hash(review.reviewHash, `reviews[${index}].reviewHash`),
      minimumScore: Number(review.minimumScore), verdict: 'pass' as const,
      findingKeys: textList(review.findingKeys, `reviews[${index}].findingKeys`, 100, 200).sort(),
    }
  }).sort((left, right) => left.reviewKind.localeCompare(right.reviewKind))
  if (reviews[0]?.reviewKind !== 'balance' || reviews[1]?.reviewKind !== 'semantic') fail(new SfProjectCopyText("/source_6e8ec621502adb849c3ceed7",'reviews 必须完整覆盖双评审'))
  const waivers = row.waivers.map((value, index) => {
    const waiver = record(value, `waivers[${index}]`)
    exactKeys(waiver, ['findingKey', 'reason'], `waivers[${index}]`)
    return {
      findingKey: text(waiver.findingKey, `waivers[${index}].findingKey`, 200),
      reason: text(waiver.reason, `waivers[${index}].reason`, 2_000, 20),
    }
  }).sort((left, right) => left.findingKey.localeCompare(right.findingKey))
  if (new Set(waivers.map(item => item.findingKey)).size !== waivers.length
    || (row.decision === 'passed') !== (waivers.length === 0)) fail(new SfProjectCopyText("/source_bc20ff93b5d6b3d00886adbc",'waiver 与 decision 不一致'))
  return {
    schema: 'storyforge.text-open-world-creator-semantic-decision-evidence', version: 1,
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build), reviews, waivers,
    humanChecks: parseHumanQualityChecks(row.humanChecks),
    authorNote: typeof row.authorNote === 'string' && row.authorNote.trim()
      ? text(row.authorNote, 'authorNote', 4_000) : '',
    decision: row.decision as TextOpenWorldCreatorSemanticDecisionEvidenceV1['decision'],
    confirmedAt: integer(row.confirmedAt, 'confirmedAt', 1),
  }
}

function parseGrayboxHumanChecks(value: unknown): TextOpenWorldCreatorGrayboxHumanChecksV1 {
  const row = record(value, 'graybox.humanChecks')
  const keys = [
    'refreshedAndRecovered', 'guidanceWasUnderstandable', 'narrativeExperienceReviewed',
    'mediaAndFallbacksReviewed', 'allObservedProblemsReported',
  ] as const
  exactKeys(row, keys, 'graybox.humanChecks')
  if (keys.some(key => row[key] !== true)) fail(new SfProjectCopyText("/source_1cdaf89d1ededecba7834ee4",'灰盒人工检查必须全部明确确认'))
  return row as unknown as TextOpenWorldCreatorGrayboxHumanChecksV1
}

function parseCoverageKeys(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldCreatorGrayboxCoverageKeyV1[] {
  const values = textList(value, label, TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.length, 100)
  if (values.some(item => !TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.includes(item as TextOpenWorldCreatorGrayboxCoverageKeyV1))) {
    fail(((sfDetailP014)=>new SfProjectCopyText("/source_24e03b16e4107be994f2d913",`${sfDetailP014} 含未知覆盖项`,{p0:sfDetailP014}))(sfCopyParameter(label)))
  }
  return values as TextOpenWorldCreatorGrayboxCoverageKeyV1[]
}

function parseGrayboxSession(value: unknown, index: number): TextOpenWorldCreatorGrayboxSessionEvidenceV1 {
  const row = record(value, `sessions[${index}]`)
  exactKeys(row, [
    'sessionWitnessKey', 'runtimeSourceHash', 'seedHash', 'titleHash', 'status',
    'initialStateHash', 'currentStateHash', 'eventStreamHash', 'eventCount', 'throughSequence',
    'endingKey', 'actionKeys', 'checkpointStateHashes', 'coverageKeys', 'startedAt', 'updatedAt',
  ], `sessions[${index}]`)
  if (!['active', 'paused', 'completed', 'archived'].includes(String(row.status))) fail(((sfDetailP015)=>new SfProjectCopyText("/source_5217b630ecce5cce4aa97a43",`sessions[${sfDetailP015}].status 无效`,{p0:sfDetailP015}))(sfCopyParameter(index)))
  return {
    sessionWitnessKey: text(row.sessionWitnessKey, `sessions[${index}].sessionWitnessKey`, 200),
    runtimeSourceHash: hash(row.runtimeSourceHash, `sessions[${index}].runtimeSourceHash`),
    seedHash: hash(row.seedHash, `sessions[${index}].seedHash`),
    titleHash: hash(row.titleHash, `sessions[${index}].titleHash`),
    status: row.status as TextOpenWorldCreatorGrayboxSessionEvidenceV1['status'],
    initialStateHash: hash(row.initialStateHash, `sessions[${index}].initialStateHash`),
    currentStateHash: hash(row.currentStateHash, `sessions[${index}].currentStateHash`),
    eventStreamHash: hash(row.eventStreamHash, `sessions[${index}].eventStreamHash`),
    eventCount: integer(row.eventCount, `sessions[${index}].eventCount`, 1),
    throughSequence: integer(row.throughSequence, `sessions[${index}].throughSequence`, 1),
    endingKey: row.endingKey == null ? null : text(row.endingKey, `sessions[${index}].endingKey`, 200),
    actionKeys: textList(row.actionKeys, `sessions[${index}].actionKeys`, 10_000, 200).sort(),
    checkpointStateHashes: hashList(row.checkpointStateHashes, `sessions[${index}].checkpointStateHashes`, 1_000),
    coverageKeys: parseCoverageKeys(row.coverageKeys, `sessions[${index}].coverageKeys`).sort(),
    startedAt: integer(row.startedAt, `sessions[${index}].startedAt`, 1),
    updatedAt: integer(row.updatedAt, `sessions[${index}].updatedAt`, 1),
  }
}

export function parseTextOpenWorldCreatorGrayboxEvidenceV1(value: unknown): TextOpenWorldCreatorGrayboxEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_76631d423578a49135ecfe34",'graybox evidence'))
  exactKeys(row, [
    'schema', 'version', 'build', 'sessions', 'combinedCoverageKeys', 'environment',
    'humanChecks', 'authorNote', 'confirmedAt',
  ], new SfProjectCopyText("/source_76631d423578a49135ecfe34",'graybox evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-graybox-evidence' || row.version !== 1
    || !Array.isArray(row.sessions) || row.sessions.length < 1 || row.sessions.length > 6) fail(new SfProjectCopyText("/source_e61f63775c544a4dfd12ef97",'graybox evidence 身份或Session数量无效'))
  const sessions = row.sessions.map(parseGrayboxSession)
    .sort((left, right) => left.sessionWitnessKey.localeCompare(right.sessionWitnessKey))
  if (new Set(sessions.map(item => item.sessionWitnessKey)).size !== sessions.length) fail(new SfProjectCopyText("/source_2df5d4dafc246cd5630eb6eb",'graybox Session重复'))
  const combinedCoverageKeys = parseCoverageKeys(row.combinedCoverageKeys, 'combinedCoverageKeys').sort()
  if (TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.some(key => !combinedCoverageKeys.includes(key))) {
    fail(new SfProjectCopyText("/source_a5ab4f9355cc786b8bb2e0bd",'graybox 未覆盖完整首版标准路径'))
  }
  const actualCombined = [...new Set(sessions.flatMap(session => session.coverageKeys))].sort()
  if (actualCombined.length !== combinedCoverageKeys.length
    || actualCombined.some((key, index) => key !== combinedCoverageKeys[index])) fail(new SfProjectCopyText("/source_960dda7614408507079ed3eb",'graybox combinedCoverageKeys 与Session不一致'))
  if (!sessions.some(session => session.status === 'completed' && session.endingKey)) fail(new SfProjectCopyText("/source_edb36add8f156e81b582c723",'graybox 缺少完成主线的Session'))
  return {
    schema: 'storyforge.text-open-world-creator-graybox-evidence', version: 1,
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build), sessions, combinedCoverageKeys,
    environment: parseEnvironment(row.environment), humanChecks: parseGrayboxHumanChecks(row.humanChecks),
    authorNote: typeof row.authorNote === 'string' && row.authorNote.trim()
      ? text(row.authorNote, 'authorNote', 4_000) : '',
    confirmedAt: integer(row.confirmedAt, 'confirmedAt', 1),
  }
}

function parseFullPlaytestHumanChecks(value: unknown): TextOpenWorldCreatorFullPlaytestHumanChecksV1 {
  const row = record(value, 'fullPlaytest.humanChecks')
  const keys = [
    'personallyPlayedAllRoutes', 'noAutomationOrModelProxy',
    'freeInputActuallyTested', 'allObservedProblemsReported',
  ] as const
  exactKeys(row, keys, 'fullPlaytest.humanChecks')
  if (keys.some(key => row[key] !== true)) fail(new SfProjectCopyText("/source_c0a54e5673be7dd4decdcef7",'完整试玩人工声明必须全部明确确认'))
  return row as unknown as TextOpenWorldCreatorFullPlaytestHumanChecksV1
}

export function parseTextOpenWorldCreatorFullPlaytestEvidenceV1(value: unknown): TextOpenWorldCreatorFullPlaytestEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_6f578dcb61a8f8df73adbf15",'full playtest evidence'))
  exactKeys(row, [
    'schema', 'version', 'build', 'routes', 'endingKeys', 'combinedCoverageKeys',
    'runtimeAi', 'calibrationReceiptHash', 'costObservation', 'assessments',
    'environment', 'humanChecks', 'issueReceiptHashes', 'issueSetHash',
    'authorNote', 'outcome', 'confirmedAt',
  ], new SfProjectCopyText("/source_6f578dcb61a8f8df73adbf15",'full playtest evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-full-playtest-evidence' || row.version !== 1
    || !Array.isArray(row.routes) || row.routes.length < 2 || row.routes.length > 6
    || !Array.isArray(row.assessments) || row.assessments.length !== TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1.length
    || !['accepted', 'repair-required'].includes(String(row.outcome))) {
    fail(new SfProjectCopyText("/source_2698b720a98d7cf1b86f9958",'full playtest evidence 身份或数量无效'))
  }
  const routes = row.routes.map((value, index) => {
    const route = record(value, `routes[${index}]`)
    exactKeys(route, ['session', 'reportedActiveMinutes'], `routes[${index}]`)
    const reportedActiveMinutes = integer(route.reportedActiveMinutes, `routes[${index}].reportedActiveMinutes`, 1)
    if (reportedActiveMinutes > 100_000) fail(((sfDetailP016)=>new SfProjectCopyText("/source_64c76ef7419dbbc6dd4710db",`routes[${sfDetailP016}].reportedActiveMinutes 超出合理范围`,{p0:sfDetailP016}))(sfCopyParameter(index)))
    return { session: parseGrayboxSession(route.session, index), reportedActiveMinutes }
  }).sort((left, right) => left.session.sessionWitnessKey.localeCompare(right.session.sessionWitnessKey))
  if (new Set(routes.map(route => route.session.sessionWitnessKey)).size !== routes.length
    || routes.some(route => route.session.status !== 'completed' || !route.session.endingKey)) {
    fail(new SfProjectCopyText("/source_c8cc1c021b3e327dba1ded85",'完整试玩路线必须唯一且全部真正到达结局'))
  }
  const endingKeys = textList(row.endingKeys, 'endingKeys', 20, 200, 2).sort()
  if (new Set(endingKeys).size !== endingKeys.length) fail(new SfProjectCopyText("/source_3962b1060844a8c1a4a48d19",'endingKeys 不能重复'))
  const actualEndings = [...new Set(routes.map(route => route.session.endingKey!))].sort()
  if (actualEndings.length < 2 || actualEndings.length !== endingKeys.length
    || actualEndings.some((key, index) => key !== endingKeys[index])) fail(new SfProjectCopyText("/source_259b262f00a88264bd2b2972",'完整试玩没有覆盖两个不同结局'))
  const combinedCoverageKeys = parseCoverageKeys(row.combinedCoverageKeys, 'combinedCoverageKeys').sort()
  if (TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.some(key => !combinedCoverageKeys.includes(key))) {
    fail(new SfProjectCopyText("/source_136668b107f15a439085a33b",'完整试玩未覆盖完整首版标准路径'))
  }
  const actualCombined = [...new Set(routes.flatMap(route => route.session.coverageKeys))].sort()
  if (actualCombined.length !== combinedCoverageKeys.length
    || actualCombined.some((key, index) => key !== combinedCoverageKeys[index])) fail(new SfProjectCopyText("/source_fc4e4d5ce1842393d748abd0",'完整试玩覆盖项与路线不一致'))
  const runtimeAiRow = record(row.runtimeAi, 'runtimeAi')
  exactKeys(runtimeAiRow, [
    'runCount', 'modelRequestCount', 'modelResponseCount', 'freeInputResponseCount', 'failedRunCount',
    'totalObservedWaitMs', 'maximumObservedWaitMs', 'evidenceHash',
  ], 'runtimeAi')
  const runtimeAi: TextOpenWorldCreatorFullPlaytestRuntimeAIEvidenceV1 = {
    runCount: integer(runtimeAiRow.runCount, 'runtimeAi.runCount', 1),
    modelRequestCount: integer(runtimeAiRow.modelRequestCount, 'runtimeAi.modelRequestCount', 1),
    modelResponseCount: integer(runtimeAiRow.modelResponseCount, 'runtimeAi.modelResponseCount', 1),
    freeInputResponseCount: integer(runtimeAiRow.freeInputResponseCount, 'runtimeAi.freeInputResponseCount', 1),
    failedRunCount: integer(runtimeAiRow.failedRunCount, 'runtimeAi.failedRunCount'),
    totalObservedWaitMs: integer(runtimeAiRow.totalObservedWaitMs, 'runtimeAi.totalObservedWaitMs'),
    maximumObservedWaitMs: integer(runtimeAiRow.maximumObservedWaitMs, 'runtimeAi.maximumObservedWaitMs'),
    evidenceHash: hash(runtimeAiRow.evidenceHash, 'runtimeAi.evidenceHash'),
  }
  if (runtimeAi.failedRunCount > runtimeAi.runCount
    || runtimeAi.freeInputResponseCount > runtimeAi.modelResponseCount
    || runtimeAi.modelResponseCount > runtimeAi.modelRequestCount
    || runtimeAi.maximumObservedWaitMs > runtimeAi.totalObservedWaitMs) fail(new SfProjectCopyText("/source_d82d1ebaf207f3ea39f13e60",'runtimeAi 统计不一致'))
  const costRow = record(row.costObservation, 'costObservation')
  exactKeys(costRow, ['source', 'runtimeCostUsd', 'note'], 'costObservation')
  if (!['provider-dashboard', 'not-available'].includes(String(costRow.source))) fail(new SfProjectCopyText("/source_785a5a20d532f2eba6bdf85b",'costObservation.source 无效'))
  const runtimeCostUsd = costRow.runtimeCostUsd == null ? null
    : finiteNumber(costRow.runtimeCostUsd, 'costObservation.runtimeCostUsd')
  if ((costRow.source === 'provider-dashboard') !== (runtimeCostUsd != null)) {
    fail(new SfProjectCopyText("/source_4303ffad85bc579310666570",'服务商后台费用来源与费用值不一致'))
  }
  const assessments = row.assessments.map((value, index) => {
    const assessment = record(value, `assessments[${index}]`)
    exactKeys(assessment, ['criterionKey', 'rating', 'note'], `assessments[${index}]`)
    if (!TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1.includes(assessment.criterionKey as TextOpenWorldCreatorFullPlaytestCriterionV1)
      || !Number.isInteger(assessment.rating) || Number(assessment.rating) < 1 || Number(assessment.rating) > 5) {
      fail(((sfDetailP017)=>new SfProjectCopyText("/source_a44d7d7ccd649d24cfc770f4",`assessments[${sfDetailP017}] 无效`,{p0:sfDetailP017}))(sfCopyParameter(index)))
    }
    return {
      criterionKey: assessment.criterionKey as TextOpenWorldCreatorFullPlaytestCriterionV1,
      rating: Number(assessment.rating) as 1 | 2 | 3 | 4 | 5,
      note: text(assessment.note, `assessments[${index}].note`, 2_000, 10),
    }
  }).sort((left, right) => left.criterionKey.localeCompare(right.criterionKey))
  const expectedCriteria = [...TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1].sort()
  if (assessments.some((assessment, index) => assessment.criterionKey !== expectedCriteria[index])) {
    fail(new SfProjectCopyText("/source_cc88ce64a9d5c9191ad1ca00",'完整试玩评估没有覆盖全部十项标准'))
  }
  if (assessments.some(assessment => assessment.rating < 3) && row.outcome !== 'repair-required') {
    fail(new SfProjectCopyText("/source_855e866b6a1db6925b4ac43a",'存在低分项时完整试玩必须进入修复'))
  }
  return {
    schema: 'storyforge.text-open-world-creator-full-playtest-evidence', version: 1,
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build), routes, endingKeys,
    combinedCoverageKeys, runtimeAi,
    calibrationReceiptHash: hash(row.calibrationReceiptHash, 'calibrationReceiptHash'),
    costObservation: {
      source: costRow.source as 'provider-dashboard' | 'not-available', runtimeCostUsd,
      note: text(costRow.note, 'costObservation.note', 2_000, 10),
    },
    assessments,
    environment: parseEnvironment(row.environment),
    humanChecks: parseFullPlaytestHumanChecks(row.humanChecks),
    issueReceiptHashes: hashList(row.issueReceiptHashes, 'issueReceiptHashes'),
    issueSetHash: hash(row.issueSetHash, 'issueSetHash'),
    authorNote: typeof row.authorNote === 'string' && row.authorNote.trim()
      ? text(row.authorNote, 'authorNote', 4_000) : '',
    outcome: row.outcome as 'accepted' | 'repair-required',
    confirmedAt: integer(row.confirmedAt, 'confirmedAt', 1),
  }
}

function parseUpdateReleaseBinding(value: unknown, label: string | SfProjectCopyFragment): TextOpenWorldCreatorUpdateReleaseBindingV1 {
  const row = record(value, label)
  exactKeys(row, ['releaseUid', 'releaseVersion', 'releaseHash', 'packageHash'], label)
  return {
    releaseUid: text(row.releaseUid, sfCopyPath(["",".releaseUid"],[sfCopyParameter(label)]), 1_000),
    releaseVersion: integer(row.releaseVersion, sfCopyPath(["",".releaseVersion"],[sfCopyParameter(label)]), 1),
    releaseHash: hash(row.releaseHash, sfCopyPath(["",".releaseHash"],[sfCopyParameter(label)])),
    packageHash: hash(row.packageHash, sfCopyPath(["",".packageHash"],[sfCopyParameter(label)])),
  }
}

export function parseTextOpenWorldCreatorUpdateVerificationEvidenceV1(
  value: unknown,
): TextOpenWorldCreatorUpdateVerificationEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_e8180c4a4034d864ab4ce869",'update verification evidence'))
  exactKeys(row, [
    'schema', 'version', 'sourceBuild', 'targetBuild', 'sourceRelease', 'targetRelease',
    'sourceFullPlaytestReceiptHash', 'targetFullPlaytestReceiptHash',
    'repairAuthorizationHash', 'impactPlanHash', 'derivedCommandHashes', 'targetTaskKeys', 'staleTaskKeys',
    'issueResolutions', 'lowScoreResolutions', 'compatibility', 'saveWitness',
    'humanChecks', 'authorNote', 'verifiedAt',
  ], new SfProjectCopyText("/source_e8180c4a4034d864ab4ce869",'update verification evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-update-verification-evidence'
    || row.version !== 1 || !Array.isArray(row.issueResolutions)
    || !Array.isArray(row.lowScoreResolutions)) fail(new SfProjectCopyText("/source_8a05e5d36e591ff82777f4f8",'update verification evidence 身份无效'))
  const sourceBuild = parseTextOpenWorldCreatorBuildBindingV1(row.sourceBuild)
  const targetBuild = parseTextOpenWorldCreatorBuildBindingV1(row.targetBuild)
  if (targetBuild.productionKey !== sourceBuild.productionKey
    || targetBuild.buildNumber <= sourceBuild.buildNumber) fail(new SfProjectCopyText("/source_2b2bee5e4cf94b017ac8eeb9",'更新Build必须是同产品后继'))
  const sourceRelease = parseUpdateReleaseBinding(row.sourceRelease, 'sourceRelease')
  const targetRelease = parseUpdateReleaseBinding(row.targetRelease, 'targetRelease')
  if (targetRelease.releaseVersion <= sourceRelease.releaseVersion
    || targetRelease.packageHash !== targetBuild.packageHash
    || sourceRelease.packageHash !== sourceBuild.packageHash) fail(new SfProjectCopyText("/source_38863a0340b07530b5cbd252",'更新Release版本或Build绑定无效'))
  const targetTaskKeys = textList(row.targetTaskKeys, 'targetTaskKeys', 200, 200, 1)
  const staleTaskKeys = textList(row.staleTaskKeys, 'staleTaskKeys', 200, 200, 1)
  const derivedCommandHashes = hashList(row.derivedCommandHashes, 'derivedCommandHashes', 128)
  if (!derivedCommandHashes.length) fail(new SfProjectCopyText("/source_32ccdb466b65c56ac6b27e07",'更新验证缺少派生命令证据'))
  if (new Set(targetTaskKeys).size !== targetTaskKeys.length
    || new Set(staleTaskKeys).size !== staleTaskKeys.length
    || targetTaskKeys.some(key => !staleTaskKeys.includes(key))) fail(new SfProjectCopyText("/source_3e93145f8051ff0e55c6195b",'修复任务闭包无效'))
  const issueResolutions = row.issueResolutions.map((value, index) => {
    const item = record(value, `issueResolutions[${index}]`)
    exactKeys(item, [
      'sourceIssueReceiptHash', 'issueKey', 'category', 'severity', 'affectedStableKeys',
      'targetRouteWitnessKeys', 'verificationNote',
    ], `issueResolutions[${index}]`)
    if (!TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1.includes(item.category as TextOpenWorldCreatorIssueCategoryV1)
      || !['advisory', 'blocking'].includes(String(item.severity))) fail(((sfDetailP018)=>new SfProjectCopyText("/source_b9afd8f3d63fbab0f54eef21",`issueResolutions[${sfDetailP018}] 分类无效`,{p0:sfDetailP018}))(sfCopyParameter(index)))
    return {
      sourceIssueReceiptHash: hash(item.sourceIssueReceiptHash, `issueResolutions[${index}].sourceIssueReceiptHash`),
      issueKey: text(item.issueKey, `issueResolutions[${index}].issueKey`, 200),
      category: item.category as TextOpenWorldCreatorIssueCategoryV1,
      severity: item.severity as TextOpenWorldCreatorIssueSeverityV1,
      affectedStableKeys: textList(item.affectedStableKeys, `issueResolutions[${index}].affectedStableKeys`, 200, 200),
      targetRouteWitnessKeys: textList(item.targetRouteWitnessKeys, `issueResolutions[${index}].targetRouteWitnessKeys`, 6, 200, 1).sort(),
      verificationNote: text(item.verificationNote, `issueResolutions[${index}].verificationNote`, 2_000, 10),
    }
  }).sort((left, right) => left.sourceIssueReceiptHash.localeCompare(right.sourceIssueReceiptHash))
  if (new Set(issueResolutions.map(item => item.sourceIssueReceiptHash)).size !== issueResolutions.length) {
    fail(new SfProjectCopyText("/source_d162642c44e34f05ee58b5d9",'问题修复验证不能重复'))
  }
  const lowScoreResolutions = row.lowScoreResolutions.map((value, index) => {
    const item = record(value, `lowScoreResolutions[${index}]`)
    exactKeys(item, [
      'criterionKey', 'sourceRating', 'targetRating', 'targetRouteWitnessKeys', 'verificationNote',
    ], `lowScoreResolutions[${index}]`)
    if (!TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1.includes(item.criterionKey as TextOpenWorldCreatorFullPlaytestCriterionV1)
      || !Number.isInteger(item.sourceRating) || Number(item.sourceRating) < 1 || Number(item.sourceRating) > 2
      || !Number.isInteger(item.targetRating) || Number(item.targetRating) < 3 || Number(item.targetRating) > 5) {
      fail(((sfDetailP019)=>new SfProjectCopyText("/source_e9f54cef7fa5b65868a690d3",`lowScoreResolutions[${sfDetailP019}] 无效`,{p0:sfDetailP019}))(sfCopyParameter(index)))
    }
    return {
      criterionKey: item.criterionKey as TextOpenWorldCreatorFullPlaytestCriterionV1,
      sourceRating: Number(item.sourceRating) as 1 | 2,
      targetRating: Number(item.targetRating) as 3 | 4 | 5,
      targetRouteWitnessKeys: textList(item.targetRouteWitnessKeys, `lowScoreResolutions[${index}].targetRouteWitnessKeys`, 6, 200, 1).sort(),
      verificationNote: text(item.verificationNote, `lowScoreResolutions[${index}].verificationNote`, 2_000, 10),
    }
  }).sort((left, right) => left.criterionKey.localeCompare(right.criterionKey))
  if (new Set(lowScoreResolutions.map(item => item.criterionKey)).size !== lowScoreResolutions.length
    || issueResolutions.length + lowScoreResolutions.length < 1) fail(new SfProjectCopyText("/source_7eab612863d30a348befd693",'更新验证必须闭合至少一项原问题或低分'))
  const compatibility = record(row.compatibility, 'compatibility')
  exactKeys(compatibility, ['level', 'migrationPolicy', 'reportHash'], 'compatibility')
  if (!['compatible', 'restart-recommended', 'breaking'].includes(String(compatibility.level))
    || !['identity', 'additive', 'pin-old-save'].includes(String(compatibility.migrationPolicy))
    || (compatibility.level !== 'compatible') !== (compatibility.migrationPolicy === 'pin-old-save')) {
    fail(new SfProjectCopyText("/source_06b31cfd5f6a8dab47a8e88a",'更新兼容结论无效'))
  }
  const save = record(row.saveWitness, 'saveWitness')
  exactKeys(save, [
    'mode', 'sourceSessionWitnessKey', 'sourceStateHash', 'sourceThroughSequence',
    'targetSessionWitnessKey', 'targetStateHash', 'migrationPreviewHash',
  ], 'saveWitness')
  if (!['continued-on-source-release', 'explicit-migration-child'].includes(String(save.mode))) {
    fail(new SfProjectCopyText("/source_26a08e13cdb6dc089f9183cf",'存档验证模式无效'))
  }
  const migrated = save.mode === 'explicit-migration-child'
  if (migrated && compatibility.level !== 'compatible') fail(new SfProjectCopyText("/source_a9e76fd5f296f4659d4a44fc",'破坏性更新不能声明存档迁移'))
  const nullableHash = (candidate: unknown, label: string) => candidate == null ? null : hash(candidate, label)
  const targetSessionWitnessKey = save.targetSessionWitnessKey == null ? null
    : text(save.targetSessionWitnessKey, 'saveWitness.targetSessionWitnessKey', 200)
  if (migrated !== (targetSessionWitnessKey != null)
    || migrated !== (save.targetStateHash != null)
    || migrated !== (save.migrationPreviewHash != null)) fail(new SfProjectCopyText("/source_d807260177778e99078d4b05",'迁移存档证据不完整'))
  const checks = record(row.humanChecks, 'humanChecks')
  const checkKeys = [
    'repairedBehaviorRetested', 'oldVersionStillAvailable',
    'savePolicyActuallyVerified', 'noAutomationOrModelProxy',
  ] as const
  exactKeys(checks, checkKeys, 'humanChecks')
  if (checkKeys.some(key => checks[key] !== true)) fail(new SfProjectCopyText("/source_ec98d00947837b227b1f5f03",'更新验证人工声明必须全部确认'))
  return {
    schema: 'storyforge.text-open-world-creator-update-verification-evidence', version: 1,
    sourceBuild, targetBuild, sourceRelease, targetRelease,
    sourceFullPlaytestReceiptHash: hash(row.sourceFullPlaytestReceiptHash, 'sourceFullPlaytestReceiptHash'),
    targetFullPlaytestReceiptHash: hash(row.targetFullPlaytestReceiptHash, 'targetFullPlaytestReceiptHash'),
    repairAuthorizationHash: hash(row.repairAuthorizationHash, 'repairAuthorizationHash'),
    impactPlanHash: hash(row.impactPlanHash, 'impactPlanHash'),
    derivedCommandHashes,
    targetTaskKeys, staleTaskKeys, issueResolutions, lowScoreResolutions,
    compatibility: {
      level: compatibility.level as 'compatible' | 'restart-recommended' | 'breaking',
      migrationPolicy: compatibility.migrationPolicy as 'identity' | 'additive' | 'pin-old-save',
      reportHash: hash(compatibility.reportHash, 'compatibility.reportHash'),
    },
    saveWitness: {
      mode: save.mode as TextOpenWorldCreatorUpdateSaveWitnessV1['mode'],
      sourceSessionWitnessKey: text(save.sourceSessionWitnessKey, 'saveWitness.sourceSessionWitnessKey', 200),
      sourceStateHash: hash(save.sourceStateHash, 'saveWitness.sourceStateHash'),
      sourceThroughSequence: integer(save.sourceThroughSequence, 'saveWitness.sourceThroughSequence'),
      targetSessionWitnessKey,
      targetStateHash: nullableHash(save.targetStateHash, 'saveWitness.targetStateHash'),
      migrationPreviewHash: nullableHash(save.migrationPreviewHash, 'saveWitness.migrationPreviewHash'),
    },
    humanChecks: checks as unknown as TextOpenWorldCreatorUpdateVerificationHumanChecksV1,
    authorNote: typeof row.authorNote === 'string' && row.authorNote.trim()
      ? text(row.authorNote, 'authorNote', 4_000) : '',
    verifiedAt: integer(row.verifiedAt, 'verifiedAt', 1),
  }
}

export function parseTextOpenWorldCreatorCalibrationEvidenceV1(value: unknown): TextOpenWorldCreatorCalibrationEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_b94762f219bb9558ada6bbdf",'calibration evidence'))
  exactKeys(row, [
    'schema', 'version', 'build', 'generator', 'independentReview', 'productionSemanticReview',
    'templateDifferentiation', 'contentDuration', 'productionUsage', 'checks', 'passed', 'evaluatedAt',
  ], new SfProjectCopyText("/source_b94762f219bb9558ada6bbdf",'calibration evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-calibration-evidence' || row.version !== 1
    || typeof row.passed !== 'boolean' || !Array.isArray(row.checks)) fail(new SfProjectCopyText("/source_3dad0c01b0ff730cf9ef7aba",'calibration evidence 身份无效'))
  const generator = record(row.generator, 'generator')
  exactKeys(generator, ['provider', 'model', 'bindingHash'], 'generator')
  const review = record(row.independentReview, 'independentReview')
  exactKeys(review, [
    'provider', 'model', 'promptVersion', 'inputHash', 'outputHash', 'inputTokens', 'outputTokens',
    'finishReason', 'durationMs', 'scores', 'findings',
  ], 'independentReview')
  if (!Array.isArray(review.scores) || review.scores.length !== TEXT_OPEN_WORLD_CREATOR_CALIBRATION_METRICS_V1.length) {
    fail(new SfProjectCopyText("/source_06ed0cf23ebd87a8d0746290",'independentReview.scores 数量无效'))
  }
  const scores = review.scores.map((value, index) => {
    const score = record(value, `independentReview.scores[${index}]`)
    exactKeys(score, ['metricKey', 'score', 'rationale'], `independentReview.scores[${index}]`)
    if (score.metricKey !== TEXT_OPEN_WORLD_CREATOR_CALIBRATION_METRICS_V1[index]
      || !Number.isInteger(score.score) || Number(score.score) < 0 || Number(score.score) > 100) {
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_2e1f717bfa1ce18e807b3104",`independentReview.scores[${sfDetailP020}] 无效`,{p0:sfDetailP020}))(sfCopyParameter(index)))
    }
    return {
      metricKey: score.metricKey as TextOpenWorldCreatorCalibrationMetricV1,
      score: Number(score.score), rationale: text(score.rationale, `independentReview.scores[${index}].rationale`, 1_000),
    }
  })
  const semantic = record(row.productionSemanticReview, 'productionSemanticReview')
  exactKeys(semantic, ['reviewHash', 'scores'], 'productionSemanticReview')
  if (!Array.isArray(semantic.scores) || semantic.scores.length < 3 || semantic.scores.length > 20) {
    fail(new SfProjectCopyText("/source_a9159737e5848c692843cbe8",'productionSemanticReview.scores 数量无效'))
  }
  const semanticScores = semantic.scores.map((value, index) => {
    const score = record(value, `productionSemanticReview.scores[${index}]`)
    exactKeys(score, ['metricKey', 'score', 'rationale'], `productionSemanticReview.scores[${index}]`)
    if (!Number.isInteger(score.score) || Number(score.score) < 0 || Number(score.score) > 100) {
      fail(((sfDetailP021)=>new SfProjectCopyText("/source_76d48cce3321630caf5fa1f4",`productionSemanticReview.scores[${sfDetailP021}].score 无效`,{p0:sfDetailP021}))(sfCopyParameter(index)))
    }
    return {
      metricKey: text(score.metricKey, `productionSemanticReview.scores[${index}].metricKey`, 100),
      score: Number(score.score), rationale: text(score.rationale, `productionSemanticReview.scores[${index}].rationale`, 1_000),
    }
  })
  const variants = record(row.templateDifferentiation, 'templateDifferentiation')
  exactKeys(variants, [
    'templateCount', 'variantCount', 'minimumVariantsPerTemplate', 'exactDuplicateTitleCount',
    'exactDuplicateDescriptionCount', 'maximumPairSimilarityBasisPoints',
  ], 'templateDifferentiation')
  const duration = record(row.contentDuration, 'contentDuration')
  exactKeys(duration, [
    'mainlineMinutes', 'optionalInventoryMinutes', 'totalAuthoredMinutes', 'typicalPlaythroughMinutes',
    'requestedMainlineMinimum', 'requestedMainlineMaximum', 'requestedOptionalMinimum', 'requestedOptionalMaximum',
  ], 'contentDuration')
  const usage = record(row.productionUsage, 'productionUsage')
  exactKeys(usage, [
    'ledgerHash', 'modelCalls', 'inputTokens', 'outputTokens', 'totalDurationMs', 'averageCallDurationMs',
    'p95CallDurationMs', 'maximumCallDurationMs', 'estimatedTextCostUsd', 'priceQuoteHash',
    'priceQuoteSource', 'priceQuoteAsOf', 'budgetMaximumCalls', 'budgetMaximumInputTokens',
    'budgetMaximumOutputTokens', 'budgetMaximumDurationMs', 'budgetMaximumCostUsd',
  ], 'productionUsage')
  const checks = row.checks.map((value, index) => {
    const check = record(value, `checks[${index}]`)
    exactKeys(check, ['key', 'passed', 'summary'], `checks[${index}]`)
    if (typeof check.passed !== 'boolean') fail(((sfDetailP022)=>new SfProjectCopyText("/source_ae9a681efeeb3ef19f705fa0",`checks[${sfDetailP022}].passed 无效`,{p0:sfDetailP022}))(sfCopyParameter(index)))
    return {
      key: text(check.key, `checks[${index}].key`, 200), passed: check.passed,
      summary: text(check.summary, `checks[${index}].summary`, 1_000),
    }
  })
  if (checks.length < 5 || checks.length > 30 || new Set(checks.map(check => check.key)).size !== checks.length
    || row.passed !== checks.every(check => check.passed)) fail(new SfProjectCopyText("/source_01e44f2fcf41d1d2ce87425b",'checks 与 passed 不一致'))
  const inputTokens = review.inputTokens == null ? null : integer(review.inputTokens, 'independentReview.inputTokens')
  const outputTokens = review.outputTokens == null ? null : integer(review.outputTokens, 'independentReview.outputTokens')
  return {
    schema: 'storyforge.text-open-world-creator-calibration-evidence', version: 1,
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build),
    generator: {
      provider: text(generator.provider, 'generator.provider', 100), model: text(generator.model, 'generator.model', 500),
      bindingHash: hash(generator.bindingHash, 'generator.bindingHash'),
    },
    independentReview: {
      provider: text(review.provider, 'independentReview.provider', 100),
      model: text(review.model, 'independentReview.model', 500),
      promptVersion: text(review.promptVersion, 'independentReview.promptVersion', 200),
      inputHash: hash(review.inputHash, 'independentReview.inputHash'),
      outputHash: hash(review.outputHash, 'independentReview.outputHash'), inputTokens, outputTokens,
      finishReason: review.finishReason == null ? null : text(review.finishReason, 'independentReview.finishReason', 100),
      durationMs: integer(review.durationMs, 'independentReview.durationMs', 1), scores,
      findings: textList(review.findings, 'independentReview.findings', 30, 1_000),
    },
    productionSemanticReview: { reviewHash: hash(semantic.reviewHash, 'productionSemanticReview.reviewHash'), scores: semanticScores },
    templateDifferentiation: {
      templateCount: integer(variants.templateCount, 'templateCount'), variantCount: integer(variants.variantCount, 'variantCount'),
      minimumVariantsPerTemplate: integer(variants.minimumVariantsPerTemplate, 'minimumVariantsPerTemplate'),
      exactDuplicateTitleCount: integer(variants.exactDuplicateTitleCount, 'exactDuplicateTitleCount'),
      exactDuplicateDescriptionCount: integer(variants.exactDuplicateDescriptionCount, 'exactDuplicateDescriptionCount'),
      maximumPairSimilarityBasisPoints: integer(variants.maximumPairSimilarityBasisPoints, 'maximumPairSimilarityBasisPoints'),
    },
    contentDuration: {
      mainlineMinutes: integer(duration.mainlineMinutes, 'mainlineMinutes'),
      optionalInventoryMinutes: integer(duration.optionalInventoryMinutes, 'optionalInventoryMinutes'),
      totalAuthoredMinutes: integer(duration.totalAuthoredMinutes, 'totalAuthoredMinutes'),
      typicalPlaythroughMinutes: integer(duration.typicalPlaythroughMinutes, 'typicalPlaythroughMinutes'),
      requestedMainlineMinimum: integer(duration.requestedMainlineMinimum, 'requestedMainlineMinimum'),
      requestedMainlineMaximum: integer(duration.requestedMainlineMaximum, 'requestedMainlineMaximum'),
      requestedOptionalMinimum: integer(duration.requestedOptionalMinimum, 'requestedOptionalMinimum'),
      requestedOptionalMaximum: integer(duration.requestedOptionalMaximum, 'requestedOptionalMaximum'),
    },
    productionUsage: {
      ledgerHash: hash(usage.ledgerHash, 'productionUsage.ledgerHash'),
      modelCalls: integer(usage.modelCalls, 'productionUsage.modelCalls'),
      inputTokens: integer(usage.inputTokens, 'productionUsage.inputTokens'),
      outputTokens: integer(usage.outputTokens, 'productionUsage.outputTokens'),
      totalDurationMs: integer(usage.totalDurationMs, 'productionUsage.totalDurationMs'),
      averageCallDurationMs: integer(usage.averageCallDurationMs, 'productionUsage.averageCallDurationMs'),
      p95CallDurationMs: integer(usage.p95CallDurationMs, 'productionUsage.p95CallDurationMs'),
      maximumCallDurationMs: integer(usage.maximumCallDurationMs, 'productionUsage.maximumCallDurationMs'),
      estimatedTextCostUsd: finiteNumber(usage.estimatedTextCostUsd, 'productionUsage.estimatedTextCostUsd'),
      priceQuoteHash: hash(usage.priceQuoteHash, 'productionUsage.priceQuoteHash'),
      priceQuoteSource: text(usage.priceQuoteSource, 'productionUsage.priceQuoteSource', 100),
      priceQuoteAsOf: text(usage.priceQuoteAsOf, 'productionUsage.priceQuoteAsOf', 100),
      budgetMaximumCalls: integer(usage.budgetMaximumCalls, 'productionUsage.budgetMaximumCalls'),
      budgetMaximumInputTokens: integer(usage.budgetMaximumInputTokens, 'productionUsage.budgetMaximumInputTokens'),
      budgetMaximumOutputTokens: integer(usage.budgetMaximumOutputTokens, 'productionUsage.budgetMaximumOutputTokens'),
      budgetMaximumDurationMs: integer(usage.budgetMaximumDurationMs, 'productionUsage.budgetMaximumDurationMs'),
      budgetMaximumCostUsd: finiteNumber(usage.budgetMaximumCostUsd, 'productionUsage.budgetMaximumCostUsd'),
    },
    checks, passed: row.passed, evaluatedAt: integer(row.evaluatedAt, 'evaluatedAt', 1),
  }
}

export function parseTextOpenWorldCreatorCalibrationEvidence(value: unknown): TextOpenWorldCreatorCalibrationEvidence {
  const row = record(value, new SfProjectCopyText("/source_b94762f219bb9558ada6bbdf",'calibration evidence'))
  if (row.version === 1) return parseTextOpenWorldCreatorCalibrationEvidenceV1(value)
  if (row.version !== 2 || !Array.isArray(row.productionLineage)
    || row.productionLineage.length < 1 || row.productionLineage.length > 128) {
    fail(new SfProjectCopyText("/source_bd1d5bf80a8878accc4249b9",'calibration v2 制作来源无效'))
  }
  const { productionLineage, reusedReviewReceiptHash, ...legacy } = row
  const base = parseTextOpenWorldCreatorCalibrationEvidenceV1({ ...legacy, version: 1 })
  const sources = productionLineage.map((value, index): TextOpenWorldCreatorCalibrationUsageSourceV1 => {
    const source = record(value, `productionLineage[${index}]`)
    exactKeys(source, [
      'buildNumber', 'briefHash', 'planHash', 'origin', 'proofHash', 'usage',
      'observedModelCalls', 'observedInputTokens', 'observedOutputTokens',
      'unknownAttemptCount', 'chargedUpperBoundAttemptCount',
    ], `productionLineage[${index}]`)
    if (!['creator-start-v1', 'creator-repair-v1', 'creator-media-v1', 'creator-budget-recovery-v1']
      .includes(String(source.origin))) fail(new SfProjectCopyText("/source_b800fe792e2fa133f6d68dee",'calibration v2 来源类型无效'))
    const usage = parseTextOpenWorldCreatorCalibrationEvidenceV1({
      ...legacy, version: 1, productionUsage: source.usage,
    }).productionUsage
    const observedModelCalls = integer(source.observedModelCalls, 'observedModelCalls')
    const observedInputTokens = integer(source.observedInputTokens, 'observedInputTokens')
    const observedOutputTokens = integer(source.observedOutputTokens, 'observedOutputTokens')
    if (observedModelCalls > usage.modelCalls || observedInputTokens > usage.inputTokens
      || observedOutputTokens > usage.outputTokens) fail(new SfProjectCopyText("/source_aa31468240cba3d12cc3275a",'实测用量不能大于完整账本用量'))
    return {
      buildNumber: integer(source.buildNumber, 'source.buildNumber', 1),
      briefHash: hash(source.briefHash, 'source.briefHash'),
      planHash: hash(source.planHash, 'source.planHash'),
      origin: source.origin as TextOpenWorldCreatorCalibrationUsageSourceV1['origin'],
      proofHash: hash(source.proofHash, 'source.proofHash'), usage,
      observedModelCalls, observedInputTokens, observedOutputTokens,
      unknownAttemptCount: integer(source.unknownAttemptCount, 'unknownAttemptCount'),
      chargedUpperBoundAttemptCount: integer(source.chargedUpperBoundAttemptCount, 'chargedUpperBoundAttemptCount'),
    }
  })
  if (sources[0].origin !== 'creator-start-v1'
    || sources.some((source, index) => source.briefHash !== sources[0].briefHash
      || index > 0 && (source.origin === 'creator-start-v1' || source.buildNumber <= sources[index - 1].buildNumber))
    || sources[sources.length - 1].buildNumber !== base.build.buildNumber
    || JSON.stringify(sources[sources.length - 1].usage) !== JSON.stringify(base.productionUsage)) {
    fail(new SfProjectCopyText("/source_132e47f731aed096dfd137ff",'calibration v2 来源顺序、Brief或当前用量不闭合'))
  }
  return {
    ...base, version: 2, productionLineage: sources,
    reusedReviewReceiptHash: reusedReviewReceiptHash === null
      ? null : hash(reusedReviewReceiptHash, 'reusedReviewReceiptHash'),
  }
}

function parseRuntimeWitness(value: unknown): TextOpenWorldCreatorIssueRuntimeWitnessV1 | null {
  if (value == null) return null
  const row = record(value, 'runtimeWitness')
  exactKeys(row, ['sessionWitnessKey', 'runtimeSourceHash', 'currentStateHash', 'eventStreamHash', 'throughSequence'], 'runtimeWitness')
  return {
    sessionWitnessKey: text(row.sessionWitnessKey, 'sessionWitnessKey', 200),
    runtimeSourceHash: hash(row.runtimeSourceHash, 'runtimeSourceHash'),
    currentStateHash: hash(row.currentStateHash, 'currentStateHash'),
    eventStreamHash: hash(row.eventStreamHash, 'eventStreamHash'),
    throughSequence: integer(row.throughSequence, 'throughSequence', 1),
  }
}

export function parseTextOpenWorldCreatorIssueEvidenceV1(value: unknown): TextOpenWorldCreatorIssueEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_836a565c4015dc881f8dbc02",'issue evidence'))
  exactKeys(row, [
    'schema', 'version', 'build', 'issueKey', 'issueFingerprint', 'severity', 'category',
    'summary', 'preconditions', 'reproductionSteps', 'expected', 'actual', 'affectedStableKeys',
    'runtimeWitness', 'sourceTextExcluded', 'reportedAt',
  ], new SfProjectCopyText("/source_836a565c4015dc881f8dbc02",'issue evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-issue-evidence' || row.version !== 1
    || !['advisory', 'blocking'].includes(String(row.severity))
    || !TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1.includes(row.category as TextOpenWorldCreatorIssueCategoryV1)
    || row.sourceTextExcluded !== true) fail(new SfProjectCopyText("/source_fe70b44486e6a8c52e5f1982",'issue evidence 身份或枚举无效'))
  const issueFingerprint = hash(row.issueFingerprint, 'issueFingerprint')
  const issueKey = text(row.issueKey, 'issueKey', 100)
  if (issueKey !== `issue.${issueFingerprint.slice(0, 24)}`) fail(new SfProjectCopyText("/source_7c74fca4b59100ae68fe67bf",'issueKey 与 fingerprint 不一致'))
  return {
    schema: 'storyforge.text-open-world-creator-issue-evidence', version: 1,
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build), issueKey, issueFingerprint,
    severity: row.severity as TextOpenWorldCreatorIssueSeverityV1,
    category: row.category as TextOpenWorldCreatorIssueCategoryV1,
    summary: text(row.summary, 'summary', 300, 5),
    preconditions: textList(row.preconditions, 'preconditions', 20, 500),
    reproductionSteps: textList(row.reproductionSteps, 'reproductionSteps', 30, 1_000, 1),
    expected: text(row.expected, 'expected', 2_000, 3), actual: text(row.actual, 'actual', 2_000, 3),
    affectedStableKeys: textList(row.affectedStableKeys, 'affectedStableKeys', 100, 200).sort(),
    runtimeWitness: parseRuntimeWitness(row.runtimeWitness), sourceTextExcluded: true,
    reportedAt: integer(row.reportedAt, 'reportedAt', 1),
  }
}

export function parseTextOpenWorldCreatorIssueWaiverEvidenceV1(value: unknown): TextOpenWorldCreatorIssueWaiverEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_efd242dc1f12bd0962015046",'issue waiver evidence'))
  exactKeys(row, [
    'schema', 'version', 'build', 'issueKey', 'issueReceiptHash', 'reason', 'confirmation', 'confirmedAt',
  ], new SfProjectCopyText("/source_efd242dc1f12bd0962015046",'issue waiver evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-issue-waiver-evidence' || row.version !== 1
    || row.confirmation !== 'author-accepts-advisory-risk') fail(new SfProjectCopyText("/source_d4e8f42ea61a3f30f0354760",'issue waiver evidence 身份或确认无效'))
  return {
    schema: 'storyforge.text-open-world-creator-issue-waiver-evidence', version: 1,
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build),
    issueKey: text(row.issueKey, 'issueKey', 100),
    issueReceiptHash: hash(row.issueReceiptHash, 'issueReceiptHash'),
    reason: text(row.reason, 'reason', 2_000, 20),
    confirmation: 'author-accepts-advisory-risk',
    confirmedAt: integer(row.confirmedAt, 'confirmedAt', 1),
  }
}

export function parseTextOpenWorldCreatorReleaseQualityEvidenceV1(value: unknown): TextOpenWorldCreatorReleaseQualityEvidenceV1 {
  const row = record(value, new SfProjectCopyText("/source_fc446a0c21801da811f916ac",'release quality evidence'))
  exactKeys(row, [
    'schema', 'version', 'build', 'hardGateReceiptHash', 'semanticDecisionReceiptHash',
    'grayboxReceiptHash', 'issueReceiptHashes', 'issueWaiverReceiptHashes', 'issueSetHash',
    'status', 'completedAt',
    ...(row.version === 2 ? ['calibrationReceiptHash', 'visualReviewReceiptHash'] : []),
  ], new SfProjectCopyText("/source_fc446a0c21801da811f916ac",'release quality evidence'))
  if (row.schema !== 'storyforge.text-open-world-creator-release-quality-evidence' || (row.version !== 1 && row.version !== 2)
    || row.status !== 'passed') fail(new SfProjectCopyText("/source_f30e151aba44d14b60e9fc3d",'release quality evidence 身份或状态无效'))
  return {
    schema: 'storyforge.text-open-world-creator-release-quality-evidence', version: row.version as 1 | 2,
    ...(row.version === 2 ? {
      calibrationReceiptHash: hash(row.calibrationReceiptHash, 'calibrationReceiptHash'),
      visualReviewReceiptHash: row.visualReviewReceiptHash === null ? null : hash(row.visualReviewReceiptHash, 'visualReviewReceiptHash'),
    } : {}),
    build: parseTextOpenWorldCreatorBuildBindingV1(row.build),
    hardGateReceiptHash: hash(row.hardGateReceiptHash, 'hardGateReceiptHash'),
    semanticDecisionReceiptHash: hash(row.semanticDecisionReceiptHash, 'semanticDecisionReceiptHash'),
    grayboxReceiptHash: hash(row.grayboxReceiptHash, 'grayboxReceiptHash'),
    issueReceiptHashes: hashList(row.issueReceiptHashes, 'issueReceiptHashes'),
    issueWaiverReceiptHashes: hashList(row.issueWaiverReceiptHashes, 'issueWaiverReceiptHashes'),
    issueSetHash: hash(row.issueSetHash, 'issueSetHash'), status: 'passed',
    completedAt: integer(row.completedAt, 'completedAt', 1),
  }
}
