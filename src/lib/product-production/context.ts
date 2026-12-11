import { ProjectCopyText as SfContextCopy, ProjectCopyDiagnosticError as SfContextDiagnosticError, captureProjectCopyParameter as sfContextParameter, formatProjectCopyText as sfContextText, type ProjectCopyFragment as SfContextFragment } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {chatSettingsForAIContextV1} from '../character-interaction/experience-info'
import {readChatOpeningAutomaticRepairFeedbackV1} from '../character-interaction/opening-repair-evidence'
import { db } from '../db/schema'
import type { ProductBuildRecordV1, TtrpgProductionBriefV2, WorkspaceScope } from '../types'
import type { AssembleContextInput, ContextSourceTransformer } from '../registry/types'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { assertRecordInScope } from '../workspace/scope'
import { readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'

import { TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1 } from '../adventure/production-artifacts'
import { textAdventureDecisionEchoPresentationV1 } from '../adventure/production-compiler'
import { isSha256Hash, canonicalProductProductionJsonV2, hashProductProductionValueV2 } from './hash'
import { parseProductProductionCommandV1, parseProductProductionBriefV3 } from './contracts'
import { textAdventureQualityReviewScopeFromTaskKeyV1, parseProductProductionPlanV3 } from './plan'
import { isTtrpgOpenProductionTaskV3 } from '../ttrpg/open-production-bindings'
import { resolveProductProductionTaskRecoveryPolicyV1 } from './recovery-policy'
import { projectTtrpgOpenProductionTaskBriefV1 } from '../ttrpg/open-production-task-brief'
import { ttrpgOpenProductionMediaContextV1 } from '../ttrpg/open-production-media'
import { readVerifiedOrphanRecoveryProvenanceV1 } from './orphan-recovery-evidence'
import {
  textAdventureQualityArcRepairTaskKeysV1,
  textAdventureQualityChoiceCopyOnlyRepairV1,
  textAdventureQualityExecutableRecommendationV1,
  textAdventureQualityIssueOwnerArtifactKeyV1,
  textAdventureQualityIssueSupersededByCompiledEchoV1,
  textAdventureQualityIssueFrozenBeatContradictionV1,
  normalizeTextAdventureQualityStableReferenceV1,
  textAdventureQualityReviewAuthorityViolationsV1,
  textAdventureQualityReviewScopeViolationsV1,
  textAdventurePlayerPerspectiveIssuesV1,
  textAdventureUnauthorizedKinshipIssuesV1,
  textAdventureDialogueAttributionIssuesV1,
  textAdventureSceneSpeakerAuthorityIssuesV1,
  textAdventureQuestLocationAuthorityIssuesV1,
  isTextAdventureRecomputedQualityIssueV1,
} from './text-adventure-quality'

export class ProductProductionContextBudgetErrorV1 extends SfContextDiagnosticError {
  constructor(message: string | SfContextFragment = '') { super(message) }
}
export class ProductProductionRecoveryDirectiveErrorV1 extends SfContextDiagnosticError {
  constructor(message: string | SfContextFragment = '') { super(message) }
}

type ProductProductionRecoveryActionV1 = 'retry' | 'author-edit' | 'change-capability'

export interface ValidatedProductProductionRecoveryDirectiveV1 {
  resolvedDirective: boolean
  resolution: Record<string, unknown> | null
  previousFailure: Record<string, unknown> | null
  snapshot: AgentRunSnapshotV1 | null
  failedAttempt: number | null
  recoveredFailureProvenance?: boolean
}

/** Structured production contracts must remain exact JSON, including secrets
 * and late fields. Their registered cap is soft; the task budget is hard. */
export const preserveProductProductionContextV1: ContextSourceTransformer = async input => {
  // Text-open-world task readers emit schema-validated, hash-bound JSON
  // projections just like the shared production sources. Compressing or
  // deterministically truncating those projections can silently remove one
  // quest/location requirement while leaving syntactically plausible JSON.
  if (!input.source.key.startsWith('product-production.')
    && !input.source.key.startsWith('text-open-world.')) return undefined

  return {
    content: input.content, delivery: 'full', allowSourceBudgetOverflow: true,
    compression: {
      version: 1, promptVersion: 'agent-context-compression-v1', outcome: 'fallback',
      fallback: 'full-source', sourceHash: await sha256Text(input.content), attempts: 0,
      targetTokens: input.sourceBudgetTokens, requiredAnchorCount: 1, coveredAnchorCount: 0,
      failureCode: 'structured-production-contract-requires-exact-json',
    },
  }
}

function requiredScope(input: AssembleContextInput): WorkspaceScope {
  if (!input.scope) throw new SfProjectCopyError("/source_8ff22a2f8235b0ce8448ba23", '[product-production-context] 缺少已解析 WorkspaceScope')
  return input.scope
}

function requiredId(value: number | undefined, label: string): number {
  if (!Number.isInteger(value) || (value ?? 0) <= 0) throw ((sfErrorP07) => new SfProjectCopyError("/source_890920b26fbd642f7a0050e8", `[product-production-context] 缺少 ${sfErrorP07}`, {p0: sfErrorP07}))(`${(label)}`)
  return value!
}

async function productionAndBuild(input: AssembleContextInput) {
  const scope = requiredScope(input)
  const productionId = requiredId(input.productProductionId, 'productProductionId')
  const production = await db.productProductions.get(productionId)
  if (!production || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_7bb56fcde55df6d51ef0e4d9", '[product-production-context] Production 不存在或跨 Work')
  }
  const buildId = input.productBuildId
  const build = buildId == null ? null : await db.productBuilds.get(buildId)
  if (build && (build.productionId !== productionId
    || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' }))) {
    throw new SfProjectCopyError("/source_9d969fbcd9bfd7ce15679f3c", '[product-production-context] Build 不属于当前 Production/Work')
  }
  return { scope, production, build }
}

/** A failure can cross only complete, durable pause/resume pairs which restore
 * the same blocked Build. No retry, content revision, foreign Build or missing
 * receipt may make an older failed Run current again. */
export async function assertProductProductionRecoveryControlChainV1(input: {
  scope: WorkspaceScope
  build: ProductBuildRecordV1
  failedControlEpoch: number
  targetControlEpoch: number
  /** Only the formal Resume command may validate its final, still-paused epoch. */
  allowTrailingPause?: boolean
}): Promise<void> {
  const { scope, build, failedControlEpoch, targetControlEpoch } = input
  if (failedControlEpoch === targetControlEpoch) return
  const invalid = () => new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_2f8fcca40479536d7779c9d6", '[product-production-context] 修复来源暂停/恢复命令链不闭合'))
  if (targetControlEpoch < failedControlEpoch
    || (targetControlEpoch - failedControlEpoch) % 2 !== (input.allowTrailingPause ? 1 : 0)) throw invalid()
  const receipts = await db.productProductionCommands.where('productionId').equals(build.productionId).toArray()
  const byEpoch = new Map<number, typeof receipts>()
  for (const receipt of receipts) {
    if (receipt.status !== 'succeeded') continue
    let result: Record<string, unknown>
    try { result = JSON.parse(receipt.resultJson) } catch { throw invalid() }
    const epoch = result?.controlEpoch
    if (typeof epoch !== 'number' || epoch <= failedControlEpoch || epoch > targetControlEpoch) continue
    if (result.buildNumber !== build.buildNumber
      || !await assertRecordInScope(scope, 'productProductionCommands', receipt, { owner: 'work' })) throw invalid()
    byEpoch.set(epoch, [...(byEpoch.get(epoch) ?? []), receipt])
  }
  if (byEpoch.size !== targetControlEpoch - failedControlEpoch) throw invalid()
  let pausedRevision: number | null = null
  for (let epoch = failedControlEpoch + 1; epoch <= targetControlEpoch; epoch += 1) {
    const rows = byEpoch.get(epoch)
    if (rows?.length !== 1) throw invalid()
    const receipt = rows[0]
    const result = JSON.parse(receipt.resultJson) as Record<string, unknown>
    const pause = (epoch - failedControlEpoch) % 2 === 1
    if (receipt.type !== (pause ? 'pause' : 'resume')
      || result[pause ? 'resumeState' : 'restored'] !== 'recovery-required'
      || result.revisionAuthorization != null
      || !Number.isSafeInteger(receipt.expectedStateRevision)
      || (!pause && receipt.expectedStateRevision !== pausedRevision! + 1)) throw invalid()
    if (pause) pausedRevision = receipt.expectedStateRevision
  }
}

/**
 * Validate one recovery directive against the exact failed task Run. Callers
 * use `blocked` before accepting a command and `resolved` immediately before
 * execution, so a persisted directive cannot bypass either boundary.
 *
 * Legacy failures retain ordinary retry compatibility. A complete author JSON
 * requires native provenance or an exact orphan Run/ledger witness; an
 * unverified legacy failure can never authorize it or a capability change.
 */
export async function validateProductProductionRecoveryDirectiveV1(input: {
  scope: WorkspaceScope
  productProductionId: number
  productBuildId: number
  productProductionTaskKey: string
  expectedState: 'blocked' | 'resolved' | 'either'
  requestedAction?: ProductProductionRecoveryActionV1
  allowLegacyRetry?: boolean
}): Promise<ValidatedProductProductionRecoveryDirectiveV1> {
  const { scope, production, build } = await productionAndBuild({
    projectId: input.scope.projectId,
    scope: input.scope,
    productProductionId: input.productProductionId,
    productBuildId: input.productBuildId,
  })
  if (!build) throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_ee482480f0377ab9aa2a80b3", '[product-production-context] 修复指令需要 Build'))
  let failureState: Record<string, unknown>
  try {
    const parsed = JSON.parse(build.failureJson)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new SfProjectCopyError("/source_f1234d75178d892a133a4103", 'invalid')
    failureState = parsed as Record<string, unknown>
  } catch {
    throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_1834c846fb28990be86a1393", '[product-production-context] 修复指令不是合法对象'))
  }
  const resolvedDirective = typeof failureState.blockerKey === 'string'
  if ((input.expectedState === 'blocked' && resolvedDirective)
    || (input.expectedState === 'resolved' && !resolvedDirective)) {
    throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_d01d8f7162d83e5d7e63836e", '[product-production-context] 修复指令状态与执行阶段不一致'))
  }
  const failureTaskKey = resolvedDirective ? failureState.blockerKey : failureState.taskKey
  if (failureTaskKey !== input.productProductionTaskKey) {
    throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_822295605cf7caa861aeb4a2", '[product-production-context] 修复指令与当前 task 不一致'))
  }
  const resolution = failureState.resolution && typeof failureState.resolution === 'object'
    && !Array.isArray(failureState.resolution)
    ? failureState.resolution as Record<string, unknown>
    : null
  const resolvedAction = resolvedDirective && typeof resolution?.action === 'string'
    && ['retry', 'author-edit', 'change-capability'].includes(resolution.action)
    ? resolution.action as ProductProductionRecoveryActionV1
    : null
  if (resolvedDirective && resolvedAction == null) {
    throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_9cc98f75f97916c2db0a1d0c", '[product-production-context] 已解决 blocker 缺少合法恢复动作'))
  }
  const action = resolvedDirective ? resolvedAction : input.requestedAction ?? null
  if (failureState.code === 'author-revised-content' && production.productType === 'text-open-world') {
    if (input.expectedState === 'blocked' || action !== 'author-edit') {
      throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_7fa02bfd99baa020586c17c9", '开放世界内容修订必须来自已签收的恢复命令'))
    }
    const { validateTextOpenWorldContentRevisionAuthorityV1 } = await import('../open-world/production-content-revision')
    await validateTextOpenWorldContentRevisionAuthorityV1({ scope, production, build, failure: failureState, taskKey: input.productProductionTaskKey })
    return { resolvedDirective: true, resolution, previousFailure: null, snapshot: null, failedAttempt: null }
  }
  if (failureState.code === 'author-revised-content') {
    const command = parseProductProductionCommandV1(failureState.revisionCommand)
    const ttrpgRevision = command.type === 'resume' && command.ttrpgContentRevision
    const revision = command.type === 'resume' ? command.ttrpgContentRevision ?? command.contentRevision : undefined
    const isTtrpgRevision = production.productType === 'ttrpg' && ttrpgRevision != null
    if ((production.productType !== 'text-adventure' && !isTtrpgRevision) || input.expectedState === 'blocked'
      || action !== 'author-edit' || (!isTtrpgRevision && !['content.product-module', 'content.story-bible', 'content.cast-bible', 'content.adventure-architecture', 'content.narrative-arc-scenes', 'content.narrative-decision-plan', 'content.ending-route-plan', 'content.main-quest-plan', 'content.adventure-side-quests', 'content.adventure-ambient-events', 'content.scene-script.act-1.part-1', 'content.scene-script.act-1.part-2', 'content.scene-script.act-2.part-1', 'content.scene-script.act-2.part-2', 'content.scene-script.act-3.part-1', 'content.scene-script.act-3.part-2', 'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2', 'content.dialogue-pass.act-3', 'content.quest-script.main.act-1.single', 'content.quest-script.main.act-1.multi', 'content.quest-script.main.act-2.single', 'content.quest-script.main.act-2.multi', 'content.quest-script.main.act-3.single', 'content.quest-script.main.act-3.multi', 'content.quest-script.supplemental'].includes(input.productProductionTaskKey))
      || command.type !== 'resume' || !revision || revision.artifactKey !== input.productProductionTaskKey
      || (ttrpgRevision != null && !isTtrpgRevision)
      || command.commandId !== failureState.commandId) {
      throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_7db517c020decae0e309e020", '[product-production-context] 内容修订缺少准确的恢复命令'))
    }
    const receipt = await db.productProductionCommands.where('[productionId+commandId]')
      .equals([production.id!, command.commandId]).first()
    const result = receipt ? JSON.parse(receipt.resultJson) : null
    const expectedResolution = { action: 'author-edit', note: revision.note, authorDraftJson: revision.authorDraftJson }
    const expectedSource = { artifactKey: revision.artifactKey, version: revision.expectedArtifactVersion, contentHash: revision.expectedArtifactHash }
    if (!receipt || !await assertRecordInScope(scope, 'productProductionCommands', receipt, { owner: 'work' })
      || receipt.type !== 'resume' || receipt.status !== 'succeeded'
      || receipt.payloadHash !== await hashProductProductionValueV2(command)
      || canonicalProductProductionJsonV2(result?.revisionAuthorization) !== canonicalProductProductionJsonV2(command)
      || result?.buildNumber !== build.buildNumber || result?.controlEpoch !== build.controlEpoch
      || canonicalProductProductionJsonV2(resolution) !== canonicalProductProductionJsonV2(expectedResolution)
      || canonicalProductProductionJsonV2(failureState.revisionSource) !== canonicalProductProductionJsonV2(expectedSource)) {
      throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_815b678a4496a5a22d09f1b9", '[product-production-context] 内容修订命令回执或候选已变化'))
    }
    const baseline = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
      .find(row => row.artifactKey === revision.artifactKey && row.version === revision.expectedArtifactVersion
        && row.contentHash === revision.expectedArtifactHash && row.controlEpoch < build.controlEpoch)
    if (!baseline || !await assertRecordInScope(scope, 'productBuildArtifacts', baseline, { owner: 'work' })
      || await hashProductProductionValueV2(JSON.parse(baseline.payloadJson)) !== baseline.contentHash) {
      throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_fd1ae92df248a3a56335dda4", '[product-production-context] 内容修订原稿证据已变化'))
    }
    if (isTtrpgRevision) {
      const plan = parseProductProductionPlanV3(build.planJson)
      const task = plan.tasks.find(task => task.taskKey === revision.artifactKey)
      if (!task || !resolveProductProductionTaskRecoveryPolicyV1({ productType: 'ttrpg', task }).authorDraftAllowed
        || !ttrpgRevision || ttrpgRevision.expectedControlEpoch + 1 !== build.controlEpoch
        || failureState.resumedFromControlEpoch !== ttrpgRevision.expectedControlEpoch
        || result.revisionSourceProofHash !== failureState.revisionSourceProofHash) {
        throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_9b6a3e20d89cd5bea545435b", '[product-production-context] 跑团修订岗位或原稿证明不一致'))
      }
      const source = await (await import('./artifact-store')).prepareTtrpgOpenContentRevisionSourceV1({
        scope, build: { ...build, id: build.id! }, artifactKey: revision.artifactKey,
        version: revision.expectedArtifactVersion, contentHash: revision.expectedArtifactHash, historical: true,
      })
      if (source.proofHash !== result.revisionSourceProofHash) {
        throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_bea544b45bdd469cddd894fb", '[product-production-context] 跑团修订原稿生产者证明已变化'))
      }
    }
    return { resolvedDirective: true, resolution, previousFailure: null, snapshot: null, failedAttempt: null }
  }
  const previousFailureValue = resolvedDirective ? failureState.previousFailure : failureState
  let previousFailure = previousFailureValue && typeof previousFailureValue === 'object'
    && !Array.isArray(previousFailureValue)
    ? previousFailureValue as Record<string, unknown>
    : null
  let provenance = previousFailure?.failureProvenance
    && typeof previousFailure.failureProvenance === 'object'
    && !Array.isArray(previousFailure.failureProvenance)
    ? previousFailure.failureProvenance as Record<string, unknown>
    : null
  let recoveredFailureProvenance = false
  if (!provenance && previousFailure && !('failureProvenance' in previousFailure)
    && !resolvedDirective && input.expectedState === 'blocked' && action === 'author-edit') {
    provenance = await readVerifiedOrphanRecoveryProvenanceV1({
      scope, build: build as typeof build & { id: number },
      taskKey: input.productProductionTaskKey, failure: previousFailure,
    })
    if (provenance) {
      previousFailure = { ...previousFailure, failureProvenance: provenance }
      recoveredFailureProvenance = true
    }
  }
  if (!provenance) {
    const legacyInspection = input.expectedState === 'either' && !resolvedDirective && action == null
    if (legacyInspection || (input.allowLegacyRetry === true && action === 'retry')) {
      return {
        resolvedDirective,
        resolution,
        previousFailure,
        snapshot: null,
        failedAttempt: null,
      }
    }
    throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_13795757c6243a87e5f2ec53", '[product-production-context] 修复来源缺少可验证 failureProvenance'))
  }
  const runId = provenance.runId
  const rootRunId = provenance.rootRunId
  const failedControlEpoch = provenance.controlEpoch
  const failedPlanHash = provenance.planHash
  const failedAttempt = provenance.attempt
  if (previousFailure?.taskKey !== input.productProductionTaskKey
    || typeof runId !== 'number' || !Number.isInteger(runId) || runId < 1
    || typeof rootRunId !== 'number' || !Number.isInteger(rootRunId) || rootRunId < 1
    || typeof failedControlEpoch !== 'number' || !Number.isInteger(failedControlEpoch) || failedControlEpoch < 0
    || typeof failedPlanHash !== 'string' || !/^[a-f0-9]{64}$/.test(failedPlanHash)
    || typeof failedAttempt !== 'number' || !Number.isInteger(failedAttempt) || failedAttempt < 1) {
    throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_bf2dd16b8f8f0dbb66013497", '[product-production-context] 修复来源谱系无效'))
  }
  await assertProductProductionRecoveryControlChainV1({ scope, build, failedControlEpoch,
    targetControlEpoch: build.controlEpoch - (resolvedDirective ? 1 : 0) })
  const run = await db.agentRuns.get(runId)
  if (!run || run.productBuildId !== build.id || run.status !== 'failed'
    || run.parentRunId !== rootRunId
    || run.parentRelation !== `task:${input.productProductionTaskKey}`) {
    const reason = !run ? new SfContextCopy("/source_48358f003c8d89d29054e74b", 'Run缺失') : run.productBuildId !== build.id ? new SfContextCopy("/source_d64ce90ec1a6837b08514ab0", 'Build不匹配')
      : run.status !== 'failed' ? ((sfContextP0) => new SfContextCopy("/source_9b4b8ce35305ad5571d49687", `Run状态为${sfContextP0}`, {p0:sfContextP0}))(sfContextParameter(run.status)) : run.parentRunId !== rootRunId
        ? new SfContextCopy("/source_90a968b34e456dd9453cb6e0", '根Run不匹配') : new SfContextCopy("/source_d6d373fff9a125c2c80a1f56", '任务关系不匹配')
    throw new ProductProductionRecoveryDirectiveErrorV1(((sfContextP0) => new SfContextCopy("/source_daeb088627c8d819d8f2b692", `[product-production-context] 修复来源 Run 不存在或越过 Build/task：${sfContextP0}`, {p0:sfContextP0}))(sfContextParameter(reason)))
  }
  const snapshot = await readAgentRunV1(scope, runId)
  const boundary = snapshot.contract.scope.productProduction
  const failedStep = snapshot.projection.steps[input.productProductionTaskKey]
  if (!boundary || boundary.productBuildId !== build.id
    || boundary.controlEpoch !== failedControlEpoch
    || boundary.planHash !== failedPlanHash
    || boundary.taskKey !== input.productProductionTaskKey
    || snapshot.run.parentRunId !== rootRunId
    || failedStep?.status !== 'failed'
    || failedStep.attempt !== failedAttempt) {
    throw new ProductProductionRecoveryDirectiveErrorV1(new SfContextCopy("/source_06ac715b6689f3af88c52daa", '[product-production-context] 修复草稿与失败 Run/epoch/attempt 不一致'))
  }
  return {
    resolvedDirective,
    resolution,
    previousFailure,
    snapshot,
    failedAttempt,
    ...(recoveredFailureProvenance ? { recoveredFailureProvenance: true } : {}),
  }
}

export async function readProductProductionBriefContext(input: AssembleContextInput): Promise<string> {
  const { production, scope } = await productionAndBuild(input)
  if (production.currentBriefRevision == null) throw new SfProjectCopyError("/source_4c6897d7d695adf6ac07c33d", '[product-production-context] Production 尚无当前 Brief')
  const brief = await db.productProductionBriefs
    .where('[productionId+revision]').equals([production.id!, production.currentBriefRevision]).first()
  if (!brief || brief.status !== 'authorized') throw new SfProjectCopyError("/source_bef033e56879c40ef549fcb1", '[product-production-context] 当前 Brief 未授权')
  const content = JSON.parse(brief.briefJson)
  if (content.intent?.productType === 'character-interaction' && content.characterChat) {
    content.characterChat = chatSettingsForAIContextV1(content.characterChat)
  }
  const ttrpgRules = content.intent?.productType === 'ttrpg' && content.ttrpg
    ? await (await import('../ttrpg/production-brief')).resolveTtrpgProductionRulePackV2({ scope, brief: content.ttrpg as TtrpgProductionBriefV2 })
    : null
  return JSON.stringify({
    ...(ttrpgRules ? { ttrpgRules: { contentHash: content.ttrpg.rules.effectiveContentHash,
      attributes: ttrpgRules.attributes, actions: ttrpgRules.actions.map(action => ({ key: action.key, name: action.name, description: action.description, target: action.target })) } } : {}),
    schema: 'storyforge.product-production.brief-context', version: 1,
    productionKey: production.productionKey, briefRevision: brief.revision, briefHash: brief.briefHash,
    sourceWorldContentHash: brief.sourceWorldContentHash, userIntentSummary: brief.userIntentSummary,
    estimate: JSON.parse(brief.estimateJson), brief: content,
  })
}

async function ttrpgOpenTaskProjectionInputV3(input: AssembleContextInput) {
  const { production, scope, build } = await productionAndBuild(input)
  if (input.projectId !== scope.projectId) throw new SfProjectCopyError("/source_0d3b4f8db0d59c95606ce884", '[ttrpg-task-brief] projectId 与原作用域不一致')
  if (!build || !production.currentBriefRevision || !input.productProductionTaskKey) throw new SfProjectCopyError("/source_fc1793b80a822f9ac9d355d0", '[ttrpg-task-brief] 缺少原 Build/任务')
  const row = await db.productProductionBriefs.where('[productionId+revision]')
    .equals([production.id!, production.currentBriefRevision]).first()
  if (!row || row.status !== 'authorized' || row.briefHash !== build.briefHash) throw new SfProjectCopyError("/source_fd32d74e509c2228eeb7079e", '[ttrpg-task-brief] 原 Brief 未授权或已变更')
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (await hashProductProductionValueV2(brief) !== row.briefHash) throw new SfProjectCopyError("/source_12f8b8f47c3bebbda51a06d9", '[ttrpg-task-brief] 原 Brief hash 不一致')
  if (!brief.ttrpgOpen || production.productType !== 'ttrpg') throw new SfProjectCopyError("/source_b9a3b46cb6536169e71f12ac", '[ttrpg-task-brief] 不是原开放跑团')
  const plan = parseProductProductionPlanV3(build.planJson, brief, row.briefHash)
  const task = plan.tasks.find(task => task.taskKey === input.productProductionTaskKey)
  if (!task || !isTtrpgOpenProductionTaskV3(task) || plan.controlEpoch !== build.controlEpoch
    || await hashProductProductionValueV2(plan) !== build.planHash) throw new SfProjectCopyError("/source_32bcb2162e72a7efc2221973", '[ttrpg-task-brief] 只接受原 V3 闭合计划的准确任务')
  return { scope, production, build, row, brief, task }
}

/** Disabled for unrelated products and retained generations, even when an
 * old caller asks for the default source set. Direct reads remain strict. */
export async function canReadTtrpgOpenProductionTaskProjectionV3(input: AssembleContextInput): Promise<boolean> {
  if (!Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)
    || !input.productProductionTaskKey?.startsWith('ttrpg.open.')) return false
  try { await ttrpgOpenTaskProjectionInputV3(input); return true } catch { return false }
}

export async function readTtrpgOpenProductionTaskBriefContextV3(input: AssembleContextInput): Promise<string> {
  const { production, row, brief, task } = await ttrpgOpenTaskProjectionInputV3(input)
  return JSON.stringify(await projectTtrpgOpenProductionTaskBriefV1({ brief, briefHash: row.briefHash,
    briefRevision: row.revision, productionKey: production.productionKey, taskKey: task.taskKey }))
}

export async function readTtrpgOpenProductionMediaInputsV3(input: AssembleContextInput): Promise<string> {
  const { brief, task } = await ttrpgOpenTaskProjectionInputV3(input)
  if (task.taskKey !== 'ttrpg.open.media-plan' || JSON.stringify([...(input.productArtifactKeys ?? [])].sort())
    !== JSON.stringify([...task.inputArtifactKeys].sort())) throw new SfProjectCopyError("/source_32d7ec63a2f5d8faeb68a90e", '[ttrpg-media-inputs] 任务依赖未闭合')
  const original = JSON.parse(await readProductProductionArtifactInputs(input)) as {
    buildNumber: number; artifacts: Array<{ artifactKey: string; version: number; contentHash: string; producerReceiptHash: string; payload: unknown }>
  }
  const payload = (key: string) => original.artifacts.find(row => row.artifactKey === key)?.payload
  const media = ttrpgOpenProductionMediaContextV1({ ruleSystem: payload('ttrpg.open.rule-system'),
    situationLayer: payload('ttrpg.open.situation-layer'), rulePack: brief.ttrpgOpen!.rulePack })
  return JSON.stringify({ schema: 'storyforge.ttrpg-open-production-media-inputs', version: 1,
    buildNumber: original.buildNumber,
    sources: original.artifacts.map(({ artifactKey, version, contentHash, producerReceiptHash }) => ({ artifactKey, version, contentHash, producerReceiptHash })),
    visualBible: media.visualBible, mediaManifest: media.mediaManifest, characterAnchors: media.characterAnchors })
}

export async function readProductProductionArtifactInputs(input: AssembleContextInput): Promise<string> {
  const { build } = await productionAndBuild(input)
  if (!build) throw new SfProjectCopyError("/source_3ce62ee98fbe117f6a778fce", '[product-production-context] artifact inputs 需要 productBuildId')
  const requested = new Set(input.productArtifactKeys ?? [])
  if (requested.size === 0) throw new SfProjectCopyError("/source_26bca1595711f4846d590e8d", '[product-production-context] artifact inputs 必须显式选择 artifact keys')
  const artifacts = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
    .filter(row => requested.has(row.artifactKey) && (row.status === 'accepted' || row.status === 'carried-forward'))
    .map(row => ({
      artifactKey: row.artifactKey, version: row.version, kind: row.kind, contentHash: row.contentHash,
      producerReceiptHash: row.producerReceiptHash, payload: JSON.parse(row.payloadJson),
      metadata: JSON.parse(row.metadataJson),
    }))
  if (artifacts.length !== requested.size) throw new SfProjectCopyError("/source_5273cec536b935a60e5df968", '[product-production-context] 选择的 Artifact 缺失或未验收')
  return JSON.stringify({ schema: 'storyforge.product-production.artifact-inputs', version: 1, buildNumber: build.buildNumber, artifacts })
}

function contextRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {}
}

function contextRows(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.map(contextRecord) : []
}

function contextText(value: unknown, maximum: number): string {
  if (typeof value !== 'string') return ''
  const normalized = value.trim().normalize('NFC')
  return normalized.length <= maximum ? normalized : `${normalized.slice(0, maximum)}…`
}

function contextFailureDetail(value: unknown, maximum = 800): string {
  if (typeof value !== 'string') return ''
  const normalized = value.trim().normalize('NFC')
  if (normalized.length <= maximum) return normalized
  const headLength = Math.floor((maximum - 1) / 2)
  const tailLength = maximum - 1 - headLength
  return `${normalized.slice(0, headLength)}…${normalized.slice(-tailLength)}`
}

async function requiredContextArtifactsV1(input: AssembleContextInput, options: {
  label: string | SfContextFragment
  requiredKeys: readonly string[]
}) {
  const { build } = await productionAndBuild(input)
  if (!build) throw ((sfErrorP06) => new SfProjectCopyError("/source_e94c751f8327a68981ab6b1e", `[product-production-context] ${sfErrorP06} 需要 productBuildId`, {p0: sfErrorP06}))(sfContextParameter(options.label))
  const requested = new Set(input.productArtifactKeys ?? [])
  if (options.requiredKeys.some(key => !requested.has(key))) {
    throw ((sfErrorP05) => new SfProjectCopyError("/source_8400363bf08d69dac97588b9", `[product-production-context] ${sfErrorP05} Artifact 选择不完整`, {p0: sfErrorP05}))(sfContextParameter(options.label))
  }
  const candidateRows = (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
    .filter(row => options.requiredKeys.includes(row.artifactKey)
      && (row.status === 'accepted' || row.status === 'carried-forward'))
    .sort((left, right) => left.version - right.version)
  const rowByKey = new Map(candidateRows.map(row => [row.artifactKey, row]))
  const rows = options.requiredKeys.flatMap(key => {
    const row = rowByKey.get(key)
    return row ? [row] : []
  })
  if (rows.length !== options.requiredKeys.length) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_aab7fec7189064a0f1f273cd", `[product-production-context] ${sfErrorP04} Artifact 缺失或未验收`, {p0: sfErrorP04}))(sfContextParameter(options.label))
  }
  return {
    build,
    rows,
    payloadByKey: new Map(rows.map(row => [row.artifactKey, contextRecord(JSON.parse(row.payloadJson))])),
  }
}

/**
 * One-act work packet for the Scene Writer. It intentionally projects the
 * accepted source closure instead of dumping every upstream Artifact into all
 * three Runs. Exact task identity is supplied by the durable scheduler.
 */
export async function readTextAdventureSceneScriptInputsV1(input: AssembleContextInput): Promise<string> {
  const match = /^content\.scene-script\.act-([123])\.part-([12])$/.exec(input.productProductionTaskKey ?? '')
  if (!match) throw new SfProjectCopyError("/source_720ef8906f371f42902ddb7b", '[product-production-context] 分场投影缺少精确 act/part taskKey')
  const actIndex = Number(match[1]) - 1
  const partIndex = Number(match[2]) - 1
  const requiredKeys = [
    'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
    'content.product-module', 'content.narrative-arc-plan', 'content.main-quest-plan',
    'content.adventure-side-quests', 'content.adventure-ambient-events', 'content.quest-script',
  ]
  const { build, payloadByKey } = await requiredContextArtifactsV1(input, {
    label: ((sfContextP0) => new SfContextCopy("/source_16bf8f716dc42dce79902c27", `第 ${sfContextP0} 幕分场投影`, {p0:sfContextP0}))(sfContextParameter(actIndex + 1)), requiredKeys,
  })
  const story = payloadByKey.get('content.story-bible') ?? {}
  const cast = payloadByKey.get('content.cast-bible') ?? {}
  const architecture = payloadByKey.get('content.adventure-architecture') ?? {}
  const systems = payloadByKey.get('content.product-module') ?? {}
  const arc = payloadByKey.get('content.narrative-arc-plan') ?? {}
  const mainPlan = payloadByKey.get('content.main-quest-plan') ?? {}
  const questScript = payloadByKey.get('content.quest-script') ?? {}
  const acts = contextRows(arc.acts)
  const currentAct = acts[actIndex]
  if (!currentAct) throw ((sfErrorP03) => new SfProjectCopyError("/source_21858a9fecd9a9b8cac31a7c", `[product-production-context] 第 ${sfErrorP03} 幕叙事弧缺失`, {p0: sfErrorP03}))(`${(actIndex + 1)}`)
  const fullActSceneCards = contextRows(currentAct.sceneCards)
  const firstPartCount = Math.ceil(fullActSceneCards.length / 2)
  const sceneParts = fullActSceneCards.length <= 1
    ? [fullActSceneCards]
    : [fullActSceneCards.slice(0, firstPartCount), fullActSceneCards.slice(firstPartCount)]
  const sceneCards = sceneParts[partIndex]
  if (!sceneCards?.length) {
    throw ((sfErrorP02, sfErrorP1) => new SfProjectCopyError("/source_65a5dfc53e7781c965d3021f", `[product-production-context] 第 ${sfErrorP02} 幕不存在正文分包 ${sfErrorP1}`, {p0: sfErrorP02, p1: sfErrorP1}))(`${(actIndex + 1)}`, `${(partIndex + 1)}`)
  }
  const sceneKeys = new Set(sceneCards.map(scene => contextText(scene.key, 200)).filter(Boolean))
  const castKeys = new Set(sceneCards.flatMap(scene => (
    Array.isArray(scene.castKeys) ? scene.castKeys.filter((value): value is string => typeof value === 'string') : []
  )))
  const locationOrdinals = new Set(sceneCards.flatMap(scene => (
    Number.isSafeInteger(scene.locationOrdinal) ? [Number(scene.locationOrdinal)] : []
  )))
  const locationCatalog = contextRows(architecture.regions).flatMap((region, regionIndex) => (
    contextRows(region.areas).flatMap((area, areaIndex) => (
      contextRows(area.locations).map(location => ({
        regionIndex, areaIndex,
        regionTitle: contextText(region.title, 120),
        areaTitle: contextText(area.title, 120),
        title: contextText(location.title, 120),
        description: contextText(location.description, 500),
        tags: Array.isArray(location.tags) ? location.tags : [],
      }))
    ))
  )).map((location, index) => ({ ordinal: index + 1, ...location }))
  const relevantLocations = locationCatalog.filter(location => locationOrdinals.has(location.ordinal))
  const mainQuest = contextRows(mainPlan.quests)[0] ?? {}
  const objectives = contextRows(mainQuest.objectives).filter(objective => (
    Array.isArray(objective.sceneKeys)
      && objective.sceneKeys.some(sceneKey => typeof sceneKey === 'string' && sceneKeys.has(sceneKey))
  ))
  const objectiveKeys = new Set(objectives.map(objective => contextText(objective.key, 200)).filter(Boolean))
  const supplemental = (artifactKey: string) => contextRows(payloadByKey.get(artifactKey)?.entries)
    .filter(entry => contextRows(entry.stages).some(stage => (
      Number.isSafeInteger(stage.locationOrdinal) && locationOrdinals.has(Number(stage.locationOrdinal))
    )))
  const sideEntries = supplemental('content.adventure-side-quests')
  const ambientEntries = supplemental('content.adventure-ambient-events')
  const sideKeys = new Set(sideEntries.map(entry => contextText(entry.key, 200)).filter(Boolean))
  const ambientKeys = new Set(ambientEntries.map(entry => contextText(entry.key, 200)).filter(Boolean))
  const relevantStageKeysByEntry = (entries: Record<string, unknown>[]) => new Map(
    entries.map(entry => {
      const entryKey = contextText(entry.key, 200)
      const stageKeys = new Set(contextRows(entry.stages).flatMap(stage => (
        Number.isSafeInteger(stage.locationOrdinal)
          && locationOrdinals.has(Number(stage.locationOrdinal))
          && typeof stage.key === 'string'
          ? [stage.key] : []
      )))
      return [entryKey, stageKeys] as const
    }),
  )
  const sideStageKeysByEntry = relevantStageKeysByEntry(sideEntries)
  const ambientStageKeysByEntry = relevantStageKeysByEntry(ambientEntries)
  const mainScripts = contextRows(questScript.mainObjectiveScripts)
    .filter(script => objectiveKeys.has(contextText(script.objectiveKey, 200)))
  const sideScripts = contextRows(questScript.sideQuestScripts)
    .filter(script => sideKeys.has(contextText(script.entryKey, 200)))
  const ambientScripts = contextRows(questScript.ambientEventScripts)
    .filter(script => ambientKeys.has(contextText(script.entryKey, 200)))
  const usedAbilityKeys = new Set([
    ...mainScripts.flatMap(script => contextRows(script.alternatives).flatMap(alternative => {
      const resolution = alternative.resolution && typeof alternative.resolution === 'object'
        && !Array.isArray(alternative.resolution)
        ? alternative.resolution as Record<string, unknown> : {}
      return typeof resolution.abilityKey === 'string' ? [resolution.abilityKey] : []
    })),
    ...sideScripts.flatMap(script => contextRows(script.stages)
      .flatMap(stage => typeof stage.abilityKey === 'string' ? [stage.abilityKey] : [])),
    ...ambientScripts.flatMap(script => contextRows(script.stages)
      .flatMap(stage => typeof stage.abilityKey === 'string' ? [stage.abilityKey] : [])),
  ])
  const currentDecisions = contextRows(arc.decisions).filter(decision => sceneKeys.has(contextText(decision.sceneKey, 200)))
  const previousCards = partIndex > 0
    ? sceneParts[partIndex - 1]
    : contextRows(acts[actIndex - 1]?.sceneCards)
  const nextCards = partIndex + 1 < sceneParts.length
    ? sceneParts[partIndex + 1]
    : contextRows(acts[actIndex + 1]?.sceneCards)
  const projectCharacter = (character: Record<string, unknown>) => ({
    key: character.key,
    role: character.role,
    name: character.name,
    publicIdentity: contextText(character.publicIdentity, 200),
    desire: contextText(character.desire, 240),
    fear: contextText(character.fear, 240),
    secret: contextText(character.secret, 240),
    motivation: contextText(character.motivation, 240),
    voice: contextText(character.voice, 300),
    initialKnowledge: Array.isArray(character.initialKnowledge)
      ? character.initialKnowledge.map(value => contextText(value, 180)) : [],
    forbiddenKnowledge: Array.isArray(character.forbiddenKnowledge)
      ? character.forbiddenKnowledge.map(value => contextText(value, 180)) : [],
    relationshipArc: Array.isArray(character.relationshipArc)
      ? character.relationshipArc.map(value => contextText(value, 200)) : [],
  })
  const projectSceneCard = (scene: Record<string, unknown>) => ({
    key: scene.key,
    title: scene.title,
    locationOrdinal: scene.locationOrdinal,
    purpose: contextText(scene.purpose, 450),
    conflict: contextText(scene.conflict, 450),
    entryState: contextText(scene.entryState, 360),
    exitState: contextText(scene.exitState, 360),
    castKeys: scene.castKeys,
    setupKeys: scene.setupKeys,
    payoffKeys: scene.payoffKeys,
  })
  const projectObjective = (objective: Record<string, unknown>) => ({
    key: objective.key,
    stageKey: objective.stageKey,
    title: objective.title,
    narrativePurpose: contextText(objective.narrativePurpose, 420),
    sceneKeys: objective.sceneKeys,
    locationOrdinal: objective.locationOrdinal,
  })
  const projectSupplemental = (
    entry: Record<string, unknown>,
    stageKeysByEntry: ReadonlyMap<string, ReadonlySet<string>>,
  ) => ({
    key: entry.key,
    title: entry.title,
    description: contextText(entry.description, 350),
    hook: contextText(entry.hook, 350),
    stages: contextRows(entry.stages).filter(stage => (
      typeof stage.key === 'string'
        && stageKeysByEntry.get(contextText(entry.key, 200))?.has(stage.key)
    )).map(stage => ({
      key: stage.key,
      title: contextText(stage.title, 160),
      objective: contextText(stage.objective, 350),
      locationOrdinal: stage.locationOrdinal,
      actionKind: stage.actionKind,
    })),
  })
  const projectMainScript = (script: Record<string, unknown>) => ({
    objectiveKey: script.objectiveKey,
    sceneKey: script.sceneKey,
    ...('itemBinding' in script ? { itemBinding: script.itemBinding } : {}),
    alternatives: contextRows(script.alternatives).map(alternative => ({
      alternativeKey: alternative.alternativeKey,
      resolution: alternative.resolution,
      timeCostMinutes: alternative.timeCostMinutes,
      ...('resourceCosts' in alternative ? {
        resourceCosts: alternative.resourceCosts,
        recipientCharacterKey: alternative.recipientCharacterKey,
      } : {}),
      successText: contextText(alternative.successText, 360),
      costlySuccessText: contextText(alternative.costlySuccessText, 360),
      failureForwardText: contextText(alternative.failureForwardText, 360),
    })),
  })
  const projectSupplementalScript = (
    script: Record<string, unknown>,
    stageKeysByEntry: ReadonlyMap<string, ReadonlySet<string>>,
  ) => ({
    entryKey: script.entryKey,
    stages: contextRows(script.stages).filter(stage => (
      typeof stage.stageKey === 'string'
        && stageKeysByEntry.get(contextText(script.entryKey, 200))?.has(stage.stageKey)
    )).map(stage => ({
      stageKey: stage.stageKey,
      actionKind: stage.actionKind,
      abilityKey: stage.abilityKey,
      difficulty: stage.difficulty,
      costlySuccessFloor: stage.costlySuccessFloor,
      timeCostMinutes: stage.timeCostMinutes,
      // Scene writers need the outcome semantics, not the complete runtime
      // settlement copy already frozen in the Quest Script artifact. Keep the
      // three branches distinct while preventing a multi-stage regional side
      // quest from consuming the entire bounded prose packet.
      successText: contextText(stage.successText, 220),
      costlySuccessText: contextText(stage.costlySuccessText, 220),
      failureForwardText: contextText(stage.failureForwardText, 220),
    })),
  })
  const packet = {
    schema: 'storyforge.text-adventure-scene-script-inputs', version: 1,
    buildNumber: build.buildNumber,
    taskKey: input.productProductionTaskKey,
    story: {
      title: story.title,
      premise: contextText(story.premise, 450),
      playerFantasy: contextText(story.playerFantasy, 320),
      thematicQuestion: contextText(story.thematicQuestion, 320),
      emotionalPromise: contextText(story.emotionalPromise, 320),
      centralConflict: contextText(story.centralConflict, 450),
      canonFacts: Array.isArray(story.canonFacts) ? story.canonFacts.map(value => contextText(value, 200)) : [],
      productPrivateFacts: Array.isArray(story.productPrivateFacts)
        ? story.productPrivateFacts.map(value => contextText(value, 200)) : [],
      prohibitions: Array.isArray(story.prohibitions) ? story.prohibitions.map(value => contextText(value, 200)) : [],
      setupPayoffs: contextRows(story.setupPayoffs).filter(item => (
        item.introducedAct === actIndex + 1 || item.resolvedAct === actIndex + 1
      )).map(item => ({
        key: item.key,
        setup: contextText(item.setup, 260),
        payoff: contextText(item.payoff, 260),
        introducedAct: item.introducedAct,
        resolvedAct: item.resolvedAct,
      })),
      endings: actIndex === 2 && partIndex === sceneParts.length - 1
        ? contextRows(story.endings).map(ending => ({
            key: ending.key,
            title: ending.title,
            dramaticAnswer: contextText(ending.dramaticAnswer, 450),
            requiredConsequences: Array.isArray(ending.requiredConsequences)
              ? ending.requiredConsequences.map(value => contextText(value, 250)) : [],
          }))
        : [],
    },
    act: {
      key: currentAct.key,
      title: currentAct.title,
      targetMinutes: currentAct.targetMinutes,
      goal: contextText(currentAct.goal, 500),
      irreversibleTurn: contextText(currentAct.irreversibleTurn, 500),
      sceneCards: sceneCards.map(projectSceneCard),
    },
    handoff: {
      previousExit: previousCards.length ? previousCards[previousCards.length - 1].exitState : null,
      nextEntry: nextCards.length ? nextCards[0].entryState : null,
    },
    decisions: currentDecisions.map(decision => ({
      key: decision.key,
      sceneKey: decision.sceneKey,
      prompt: contextText(decision.prompt, 450),
      options: contextRows(decision.options).map(option => ({
        key: option.key,
        label: contextText(option.label, 300),
        cost: contextText(option.cost, 300),
        persistentEffectKey: option.persistentEffectKey,
        echoSceneKeys: option.echoSceneKeys,
      })),
    })),
    cast: contextRows(cast.characters)
      .filter(character => castKeys.has(contextText(character.key, 200)))
      .map(projectCharacter),
    locations: relevantLocations,
    systems: {
      abilities: contextRows(systems.abilities)
        .filter(ability => usedAbilityKeys.size === 0 || usedAbilityKeys.has(contextText(ability.key, 200)))
        .map(ability => ({
        key: ability.key, title: ability.title, description: contextText(ability.description, 260), role: ability.role,
        })),
      resources: contextRows(systems.resources).map(resource => ({
        key: resource.key, title: resource.title, description: contextText(resource.description, 260), role: resource.role,
      })),
      starterEquipment: contextRows(systems.starterEquipment).map(item => ({
        key: item.key, title: item.title, description: contextText(item.description, 260),
        modifierAbilityKey: item.modifierAbilityKey, modifierDelta: item.modifierDelta,
      })),
    },
    mainQuest: {
      key: mainQuest.key, title: mainQuest.title,
      objectives: objectives.map(projectObjective),
      scripts: mainScripts.map(projectMainScript),
    },
    sideContent: sideEntries.map(entry => projectSupplemental(entry, sideStageKeysByEntry)),
    sideScripts: sideScripts.map(script => projectSupplementalScript(script, sideStageKeysByEntry)),
    ambientContent: ambientEntries.map(entry => projectSupplemental(entry, ambientStageKeysByEntry)),
    ambientScripts: ambientScripts.map(script => projectSupplementalScript(script, ambientStageKeysByEntry)),
  }
  const serialized = JSON.stringify(packet)

  return serialized
}

/** Full-text but role-specific packet for the independent Dialogue Editor. */
export async function readTextAdventureDialogueInputsV1(input: AssembleContextInput): Promise<string> {
  const match = /^content\.dialogue-pass\.act-([123])$/.exec(input.productProductionTaskKey ?? '')
  if (!match) throw new SfProjectCopyError("/source_dc16a66fa628ee33a54d6ef6", '[product-production-context] 对白投影缺少精确 act taskKey')
  const act = Number(match[1])
  const requiredKeys = [
    'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
    'content.narrative-arc-plan',
    `content.scene-script.act-${act}`,
  ]
  const { build, rows, payloadByKey } = await requiredContextArtifactsV1(input, {
    label: new SfContextCopy("/source_d86cf0fac3d48077776ae383", '对白审校投影'), requiredKeys,
  })
  const story = payloadByKey.get('content.story-bible') ?? {}
  const cast = payloadByKey.get('content.cast-bible') ?? {}
  const arc = payloadByKey.get('content.narrative-arc-plan') ?? {}
  const sceneScript = payloadByKey.get(`content.scene-script.act-${act}`) ?? {}
  const scenes = contextRows(sceneScript.scenes)
  const endings = contextRows(sceneScript.endings)
  const dialogueBeats = [
    ...scenes.flatMap(scene => contextRows(scene.beats)
      .filter(beat => beat.kind === 'dialogue')
      .map(beat => ({
        beatKey: beat.beatKey, speakerKey: beat.speakerKey, text: beat.text, order: beat.order,
        sceneKey: scene.sceneKey, endingKey: null,
      }))),
    ...endings.flatMap(ending => contextRows(ending.beats)
      .filter(beat => beat.kind === 'dialogue')
      .map(beat => ({
        beatKey: beat.beatKey, speakerKey: beat.speakerKey, text: beat.text, order: beat.order,
        sceneKey: null, endingKey: ending.endingKey,
      }))),
  ]
  const usedSpeakerKeys = [...new Set(dialogueBeats.map(beat => String(beat.speakerKey)))].sort()
  const speakerOrdinalByKey = new Map(usedSpeakerKeys.map((characterKey, index) => [characterKey, index + 1]))
  const packet = {
    schema: 'storyforge.text-adventure-dialogue-inputs', version: 1,
    buildNumber: build.buildNumber,
    taskKey: input.productProductionTaskKey,
    reviewContract: {
      reviewedCharacterCount: usedSpeakerKeys.length,
      reviewedBeatCount: dialogueBeats.length,
      reviewedChoiceCount: contextRows(sceneScript.choices).length,
      rule: sfContextText(input.locale, "/source_d1d43f28cbf3bb0357e300d2", '输出必须逐字复制这三个冻结计数；不得使用样例数值或自行计数。'),
    },
    sources: rows.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash }))
      .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)),
    storyBoundary: {
      title: story.title, thematicQuestion: story.thematicQuestion,
      centralConflict: story.centralConflict, prohibitions: story.prohibitions,
    },
    speakingCharacters: contextRows(cast.characters)
      .filter(character => usedSpeakerKeys.includes(String(character.key)))
      .sort((left, right) => String(left.key).localeCompare(String(right.key)))
      .map(character => ({
      characterOrdinal: speakerOrdinalByKey.get(String(character.key)),
      key: character.key, role: character.role, name: character.name,
      publicIdentity: character.publicIdentity, desire: character.desire,
      fear: character.fear, secret: character.secret, motivation: character.motivation,
      voice: character.voice, initialKnowledge: character.initialKnowledge,
      forbiddenKnowledge: character.forbiddenKnowledge, relationshipArc: character.relationshipArc,
    })),
    sceneKnowledgeBoundaries: contextRows(contextRows(arc.acts)[act - 1]?.sceneCards).map(scene => ({
      sceneKey: scene.key, title: scene.title, entryState: scene.entryState, exitState: scene.exitState,
      castKeys: scene.castKeys, setupKeys: scene.setupKeys, payoffKeys: scene.payoffKeys,
    })),
    act: {
      actKey: sceneScript.actKey, moduleTitle: sceneScript.moduleTitle,
      scenes: scenes.map(scene => ({
        sceneKey: scene.sceneKey, title: scene.title, summary: contextText(scene.summary, 320),
      })),
      dialogueBeats: dialogueBeats.map((beat, index) => ({
        beatOrdinal: index + 1, beatKey: beat.beatKey,
        sceneKey: beat.sceneKey, endingKey: beat.endingKey,
        speakerOrdinal: speakerOrdinalByKey.get(String(beat.speakerKey)),
        speakerKey: beat.speakerKey, text: beat.text, order: beat.order,
      })),
      choices: contextRows(sceneScript.choices).map((choice, index) => ({
        ...choice, choiceOrdinal: index + 1,
      })),
      endings: endings.map(ending => ({
        endingKey: ending.endingKey, title: ending.title, summary: ending.summary,
      })),
    },
  }
  const serialized = JSON.stringify(packet)
  // The current Plan reserves 26,400 input tokens for each independent
  // Dialogue Editor. Keep the registered source packet below 20k so the
  // system contract, schema and provider framing retain about 6.4k tokens of
  // explicit headroom. A live complete 60-minute third act measured 17,425
  // tokens here; keeping the act whole preserves voice and knowledge
  // continuity and remains far below the configured 512K model context.

  return serialized
}

/**
 * Text-only companion packet for the independent visual QA request. Actual
 * image bytes are attached by the governed vision capability after this
 * registered projection and the Build Artifact hashes have been frozen.
 */
/** Art direction consumes the accepted prose once, not its draft/script/review
 * copies or runtime settlements. Beat identities and complete text stay exact
 * so every illustration can still bind to the deterministic narrative owner. */
export async function readTextAdventureVisualDirectionInputsV1(input: AssembleContextInput): Promise<string> {
  if (input.productProductionTaskKey !== 'media.requirements') {
    throw new SfProjectCopyError("/source_0a25062c891682fdc733f2f1", '[product-production-context] 美术定向投影需要 media.requirements taskKey')
  }
  const { production } = await productionAndBuild(input)
  if (production.productType !== 'text-adventure') {
    throw new SfProjectCopyError("/source_6f7fb3ca2a7e5046e9c1605c", '[product-production-context] 美术定向投影只适用于文字冒险')
  }
  const { build, rows, payloadByKey } = await requiredContextArtifactsV1(input, {
    label: new SfContextCopy("/source_a667ff0cd786e7b6306cbac1", '文字冒险美术定向投影'),
    requiredKeys: [
      'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
      'content.narrative', 'quality.adventure-review',
    ],
  })
  const quality = payloadByKey.get('quality.adventure-review')!
  if (quality.passed !== true) throw new SfProjectCopyError("/source_1735c26d22d352deb460cdea", '[product-production-context] 美术定向需要已通过的叙事审查')
  const cast = payloadByKey.get('content.cast-bible')!
  const narrative = payloadByKey.get('content.narrative')!
  const packet = {
    schema: 'storyforge.text-adventure-visual-direction-inputs', version: 1,
    buildNumber: build.buildNumber, taskKey: input.productProductionTaskKey,
    sources: rows.map(row => ({
      artifactKey: row.artifactKey, version: row.version,
      contentHash: row.contentHash, producerReceiptHash: row.producerReceiptHash,
    })),
    story: payloadByKey.get('content.story-bible'),
    cast: contextRows(cast.characters).map(character => ({
      key: character.key, sourceResourceKey: character.sourceResourceKey,
      name: character.name, role: character.role,
      publicIdentity: character.publicIdentity, visualAnchor: character.visualAnchor,
    })),
    architecture: payloadByKey.get('content.adventure-architecture'),
    narrative: {
      moduleTitle: narrative.moduleTitle, entryNodeKey: narrative.entryNodeKey,
      nodes: narrative.nodes, beats: narrative.beats,
    },
    authorityBoundary: {
      narrativeText: sfContextText(input.locale, "/source_a01de51aa97cffea348fa425", 'Complete accepted beat text; do not invent events or character presence.'),
      omitted: [sfContextText(input.locale, "/source_6e7a44b9fea4f47a88e902a9", 'duplicate draft scripts'), sfContextText(input.locale, "/source_092dc6dd4b0f9bbb7c4461de", 'dialogue review copies'), sfContextText(input.locale, "/source_61b92e7bb6f67ed95f4f9ad2", 'runtime quest settlement variants'), sfContextText(input.locale, "/source_eb9de8a583dea074dd38dce7", 'choice execution effects')],
      modelMay: [sfContextText(input.locale, "/source_e758af3ec57ffbbd41ddf000", 'select existing beat keys'), sfContextText(input.locale, "/source_94c353b555ed5acff3678df1", 'describe composition and visual treatment')],
      modelMayNot: [sfContextText(input.locale, "/source_cc327346ad3772a008d8080c", 'rewrite prose'), sfContextText(input.locale, "/source_df69d10c444156b883649b77", 'change frozen character identity'), sfContextText(input.locale, "/source_e65e3ec8c1d9d0193d904856", 'change image count or editorial roles'), sfContextText(input.locale, "/source_064d9086f56201896d6e5c86", 'approve images')],
    },
  }
  const serialized = JSON.stringify(packet)

  return serialized
}

export async function readTextAdventureVisualQualityInputsV1(input: AssembleContextInput): Promise<string> {
  if (!/^media\.visual-quality-review\.batch-[1-9]\d*$/.test(input.productProductionTaskKey ?? '')) {
    throw new SfProjectCopyError("/source_bf6287cd46e8c5b4f9f6726d", '[product-production-context] 视觉审查投影缺少有界批次 taskKey')
  }
  const requested = [...new Set(input.productArtifactKeys ?? [])]
  const visualKeys = requested.filter(key => /^media\.visual\.\d{3}$/.test(key)).sort()
  if (!visualKeys.length) throw new SfProjectCopyError("/source_a7cf3618dbfd2d83ce6e2c59", '[product-production-context] 视觉审查缺少图片 Artifact')
  const requiredKeys = [
    'content.cast-bible', 'media.requirements', 'media.visual-bible', 'media.audit', ...visualKeys,
  ]
  const { build, rows, payloadByKey } = await requiredContextArtifactsV1(input, {
    label: new SfContextCopy("/source_8643552031eb455b7359af93", '文字冒险视觉质量审查投影'), requiredKeys,
  })
  const rowByKey = new Map(rows.map(row => [row.artifactKey, row]))
  const mediaRequirements = payloadByKey.get('media.requirements') ?? {}
  const visualBible = payloadByKey.get('media.visual-bible') ?? {}
  const cast = payloadByKey.get('content.cast-bible') ?? {}
  const audit = payloadByKey.get('media.audit') ?? {}
  const visualKeySet = new Set(visualKeys)
  const requirements = contextRows(mediaRequirements.visual)
    .filter(requirement => visualKeySet.has(String(requirement.artifactKey)))
  const auditAssets = contextRows(audit.assets)
    .filter(asset => visualKeySet.has(String(asset.artifactKey)))
  if (visualKeys.some(key => requirements.filter(row => row.artifactKey === key).length !== 1
    || auditAssets.filter(row => row.artifactKey === key).length !== 1)) {
    throw new SfProjectCopyError("/source_40c161fcb124694b266349d9", '[product-production-context] 视觉审查批次的需求或审计证据缺失或重复')
  }
  const packet = {
    schema: 'storyforge.text-adventure-visual-quality-inputs', version: 1,
    buildNumber: build.buildNumber,
    sources: rows.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash }))
      .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)),
    visualBible: {
      style: visualBible.style, palette: visualBible.palette,
      compositionRules: visualBible.compositionRules, continuityRules: visualBible.continuityRules,
      characterAnchors: visualBible.characterAnchors,
    },
    cast: contextRows(cast.characters).map(character => ({
      key: character.key, name: character.name, role: character.role,
      publicIdentity: character.publicIdentity, visualAnchor: character.visualAnchor,
    })),
    requirements,
    audit: {
      requirementsHash: audit.requirementsHash, visualBibleHash: audit.visualBibleHash,
      assets: auditAssets,
    },
    images: visualKeys.map(artifactKey => {
      const row = rowByKey.get(artifactKey)!
      const metadata = contextRecord(JSON.parse(row.metadataJson))
      return {
        artifactKey, contentHash: row.contentHash, kind: row.kind, mediaKind: row.mediaKind,
        mimeType: row.mimeType, byteSize: row.byteSize, width: metadata.width, height: metadata.height,
        source: metadata.source, license: metadata.license, altText: metadata.altText,
      }
    }),
    authorityBoundary: {
      modelMay: [sfContextText(input.locale, "/source_1080e4dc50d72928d3500dfa", 'identify visual issues'), sfContextText(input.locale, "/source_6a10c2dc73f73d019d9423e5", 'recommend accept revise replace or human review')],
      modelMayNot: [sfContextText(input.locale, "/source_b57bdf4aad74a118e202e80e", 'change blob bytes'), sfContextText(input.locale, "/source_f9bb5c174d42d10ca885833f", 'change world facts'), sfContextText(input.locale, "/source_b9c3adb7c410d9a3d5d22b4b", 'change visual bible'), sfContextText(input.locale, "/source_512ec11699475a963c0f8a2f", 'approve rights'), sfContextText(input.locale, "/source_86f041a9817f3199dba83af4", 'publish build')],
    },
  }
  const serialized = JSON.stringify(packet)

  return serialized
}

/**
 * Registered deterministic projection for one of four independent narrative
 * review Runs. Every packet carries the same global story spine and
 * setup/payoff map. The structure Run owns cross-act architecture, while an
 * act Run owns the player-visible prose, dialogue and choices for one act.
 * Full accepted Artifacts remain authoritative in IndexedDB and are supplied
 * again to the deterministic aggregate for reference/language validation.
 */
export async function readTextAdventureQualityInputsV1(input: AssembleContextInput): Promise<string> {
  const scope = textAdventureQualityReviewScopeFromTaskKeyV1(input.productProductionTaskKey ?? '')
  if (!scope) {
    throw new SfProjectCopyError("/source_36e90ce77c971b1bbc8882b8", '[product-production-context] 旧版整包文字冒险质量审查不可继续执行；必须升级冻结生产计划后按 structure/act scope 重跑')
  }
  const requiredKeys = [
    'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
    'content.narrative-arc-plan', 'content.ending-route-plan',
    'content.main-quest-plan', 'content.quest-script',
    'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2',
    'content.dialogue-pass.act-3', 'content.narrative', 'content.product-module',
    'content.adventure-side-quests', 'content.adventure-ambient-events',
  ]
  const { build, rows, payloadByKey } = await requiredContextArtifactsV1(input, {
    label: ((sfContextP0) => new SfContextCopy("/source_17b66edd21a7ae355c271682", `文字冒险叙事质量审查 ${sfContextP0}`, {p0:sfContextP0}))(sfContextParameter(scope)), requiredKeys,
  })
  const architecture = payloadByKey.get('content.adventure-architecture') ?? {}
  const storyBible = payloadByKey.get('content.story-bible') ?? {}
  const castBible = payloadByKey.get('content.cast-bible') ?? {}
  const arcPlan = payloadByKey.get('content.narrative-arc-plan') ?? {}
  const endingRoutePlan = payloadByKey.get('content.ending-route-plan') ?? {}
  const mainQuestPlan = payloadByKey.get('content.main-quest-plan') ?? {}
  const questScript = payloadByKey.get('content.quest-script') ?? {}
  const narrative = payloadByKey.get('content.narrative') ?? {}
  const productModule = payloadByKey.get('content.product-module') ?? {}
  const acts = contextRows(arcPlan.acts)
  const actIndex = scope === 'structure' ? null : Number(scope.slice('act-'.length)) - 1
  const activeAct = actIndex == null ? null : acts[actIndex]
  if (actIndex != null && !activeAct) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_35e1e460ac1ce2333b0f1b3e", `[product-production-context] 文字冒险质量审查缺少第 ${sfErrorP0} 幕`, {p0: sfErrorP0}))(`${(actIndex + 1)}`)
  }
  const activeSceneKeys = new Set(contextRows(activeAct?.sceneCards).map(scene => (
    contextText(scene.key, 200)
  )).filter(Boolean))
  const endingNodeKeys = new Set(contextRows(arcPlan.endings).map(ending => (
    contextText(ending.endingKey, 200)
  )).filter(Boolean))
  const ownedEndingNodeKeys = scope === 'structure' || actIndex === 2
    ? endingNodeKeys : new Set<string>()
  const locations = contextRows(architecture.regions).flatMap(region => (
    contextRows(region.areas).flatMap(area => contextRows(area.locations).map(location => ({
      title: contextText(location.title, 80),
      description: contextText(location.description, 100),
    })))
  )).filter(location => location.title)
  const projectSceneCard = (scene: Record<string, unknown>) => ({
    key: scene.key,
    title: contextText(scene.title, 80),
    locationOrdinal: scene.locationOrdinal,
    purpose: contextText(scene.purpose, 100),
    conflict: contextText(scene.conflict, scope === 'structure' ? 80 : 100),
    entryState: contextText(scene.entryState, scope === 'structure' ? 60 : 80),
    exitState: contextText(scene.exitState, scope === 'structure' ? 60 : 80),
    castKeys: Array.isArray(scene.castKeys) ? scene.castKeys : [],
    setupKeys: Array.isArray(scene.setupKeys) ? scene.setupKeys : [],
    payoffKeys: Array.isArray(scene.payoffKeys) ? scene.payoffKeys : [],
  })
  const projectDecision = (decision: Record<string, unknown>) => ({
    key: decision.key,
    sceneKey: decision.sceneKey,
    prompt: contextText(decision.prompt, 100),
    options: contextRows(decision.options).map(option => ({
      key: option.key,
      label: contextText(option.label, 90),
      cost: contextText(option.cost, 90),
      persistentEffectKey: option.persistentEffectKey,
      echoSceneKeys: Array.isArray(option.echoSceneKeys) ? option.echoSceneKeys : [],
    })),
  })
  const projectedActs = (scope === 'structure' ? acts : activeAct ? [activeAct] : []).map(act => ({
    key: act.key,
    title: contextText(act.title, 80),
    targetMinutes: act.targetMinutes,
    goal: contextText(act.goal, 160),
    irreversibleTurn: contextText(act.irreversibleTurn, 160),
    sceneCards: contextRows(act.sceneCards).map(projectSceneCard),
  }))
  // Keep authored prose in graphFacts only; do not duplicate it in arcPlan.
  const authoredEchoTexts = new Map(contextRows(arcPlan.decisions).flatMap(decision =>
    contextRows(decision.options).map(option => [option.key,
      option.echoTextByScene && typeof option.echoTextByScene === 'object'
        ? option.echoTextByScene as Record<string, string> : undefined] as const)))
  const decisions = contextRows(arcPlan.decisions)
    .filter(decision => scope === 'structure' || activeSceneKeys.has(contextText(decision.sceneKey, 200)))
    .map(projectDecision)
  const beatsByNode = new Map<string, Record<string, unknown>[]>()
  contextRows(narrative.beats).forEach(beat => {
    const nodeKey = contextText(beat.nodeKey, 200)
    if (!nodeKey) return
    beatsByNode.set(nodeKey, [...(beatsByNode.get(nodeKey) ?? []), beat])
  })
  const allChoices = contextRows(narrative.choices)
  const graphChoiceEdges = allChoices.flatMap(choice => {
    const choiceKey = contextText(choice.choiceKey, 200)
    const sourceNodeKey = contextText(choice.sourceNodeKey, 200)
    const targetNodeKey = contextText(choice.targetNodeKey, 200)
    return choiceKey && sourceNodeKey && targetNodeKey
      ? [{ choiceKey, sourceNodeKey, targetNodeKey }] : []
  })
  const outgoingChoiceKeysByNodeKey: Record<string, string[]> = {}
  const incomingChoiceKeysByNodeKey: Record<string, string[]> = {}
  graphChoiceEdges.forEach(edge => {
    ;(outgoingChoiceKeysByNodeKey[edge.sourceNodeKey] ??= []).push(edge.choiceKey)
    ;(incomingChoiceKeysByNodeKey[edge.targetNodeKey] ??= []).push(edge.choiceKey)
  })
  const graphTargetByChoiceKey = new Map(graphChoiceEdges.map(edge => [edge.choiceKey, edge.targetNodeKey]))
  const entryNodeKey = contextText(narrative.entryNodeKey, 200)
  const reachableNodeKeys = new Set<string>()
  const pendingNodeKeys = entryNodeKey ? [entryNodeKey] : []
  while (pendingNodeKeys.length > 0) {
    const current = pendingNodeKeys.shift()!
    if (reachableNodeKeys.has(current)) continue
    reachableNodeKeys.add(current)
    for (const choiceKey of outgoingChoiceKeysByNodeKey[current] ?? []) {
      const targetNodeKey = graphTargetByChoiceKey.get(choiceKey)
      if (targetNodeKey && !reachableNodeKeys.has(targetNodeKey)) pendingNodeKeys.push(targetNodeKey)
    }
  }
  const sceneCardByKey = new Map(acts.flatMap(act => contextRows(act.sceneCards)).flatMap(scene => {
    const sceneKey = contextText(scene.key, 200)
    return sceneKey ? [[sceneKey, scene] as const] : []
  }))
  // Structure review visits every route echo. Intern repeated text segments so
  // it retains the complete compiled prose without multiplying identical
  // decision/cost sentences by every downstream scene. Joining the referenced
  // strings in order is lossless, including author-supplied delimiter text.
  const echoTextDictionary: string[] = []
  const echoTextReferences = new Map<string, number>()
  const internEchoText = (value: string): number => {
    const existing = echoTextReferences.get(value)
    if (existing != null) return existing
    const index = echoTextDictionary.length
    echoTextDictionary.push(value)
    echoTextReferences.set(value, index)
    return index
  }
  const decisionChoiceBindings = decisions.map(decision => {
    const choiceKeys = outgoingChoiceKeysByNodeKey[contextText(decision.sceneKey, 200)] ?? []
    return {
      decisionKey: decision.key,
      sceneKey: decision.sceneKey,
      options: decision.options.map((option, optionIndex) => ({
        optionKey: option.key,
        choiceKey: choiceKeys[optionIndex] ?? null,
        persistentEffectKey: option.persistentEffectKey,
        cost: option.cost,
        echoes: (Array.isArray(option.echoSceneKeys) ? option.echoSceneKeys : []).flatMap(value => {
          if (typeof value !== 'string') return []
          const sceneCard = sceneCardByKey.get(value)
          if (!sceneCard) return []
          const presentation = textAdventureDecisionEchoPresentationV1({
            locale: input.locale,
            decisionPrompt: contextText(decision.prompt, 100),
            optionLabel: contextText(option.label, 90),
            optionCost: contextText(option.cost, 90),
            sceneTitle: contextText(sceneCard.title, 80),
            sceneConflict: contextText(sceneCard.conflict, 100),
            authoredText: authoredEchoTexts.get(option.key)?.[value],
          })
          return [{
            sceneKey: value,
            actionKey: `action.echo.${decision.key}.${option.key}.${value}`,
            requiredConditionKey: option.persistentEffectKey,
            ...(scope === 'structure' ? {
              labelTextRef: internEchoText(presentation.label),
              successTextRefs: presentation.successText
                .split(/(?=你先前面对|眼前的冲突)/u).map(internEchoText),
            } : {
              label: presentation.label,
              successText: authoredEchoTexts.get(option.key)?.[value] ?? contextText(presentation.successText, 260),
            }),
          }]
        }),
      })),
    }
  })
  const endingRouteRequirements = contextRows(endingRoutePlan.routes).map(route => ({
    endingKey: contextText(route.endingKey, 200),
    requiredEffectKeys: Array.isArray(route.requiredEffectKeys)
      ? route.requiredEffectKeys.filter((value): value is string => typeof value === 'string') : [],
    rationale: contextText(route.rationale, 280),
  }))
  const activeChoices = allChoices.filter(choice => (
    activeSceneKeys.has(contextText(choice.sourceNodeKey, 200))
  ))
  const projectedChoiceKeys = new Set((scope === 'structure' ? allChoices : activeChoices)
    .map(choice => contextText(choice.choiceKey, 200)).filter(Boolean))
  const boundaryNodeKeys = new Set(activeChoices.map(choice => contextText(choice.targetNodeKey, 200)).filter(Boolean))
  decisions.flatMap(decision => decision.options).forEach(option => {
    ;(Array.isArray(option.echoSceneKeys) ? option.echoSceneKeys : []).forEach(sceneKey => {
      if (typeof sceneKey === 'string' && sceneKey) boundaryNodeKeys.add(sceneKey)
    })
  })
  contextRows(arcPlan.endings).forEach(ending => {
    const sceneKey = contextText(ending.sceneKey, 200)
    if (sceneKey && activeSceneKeys.has(sceneKey)) boundaryNodeKeys.add(sceneKey)
  })
  const projectNarrativeNode = (node: Record<string, unknown>, mode: 'structure' | 'full' | 'boundary') => {
    const nodeKey = contextText(node.key, 200)
    const beats = [...(beatsByNode.get(nodeKey) ?? [])].sort((left, right) => (
      Number(left.order ?? 0) - Number(right.order ?? 0)
    ))
    const selectedBeats = mode === 'full' ? beats : beats.slice(0, 1)
    return {
      key: nodeKey,
      kind: contextText(node.kind, 40),
      title: contextText(node.title, 100),
      // In an act review every accepted beat is present below. Repeating the
      // generated node summary spends scarce review context without adding
      // player-visible evidence; structure/boundary nodes still need it.
      // The structure packet already carries the authoritative scene-card
      // purpose/conflict/states plus one identified beat. Keep the runtime
      // node summary as a short corroborating label instead of duplicating a
      // second synopsis for every scene.
      summary: mode === 'full' ? '' : contextText(node.summary, mode === 'structure' ? 40 : 140),
      // Repeated JSON field names cost more than a thousand tokens in a long
      // act. The columns are declared once beside narrative.nodes below; the
      // stable beat identity and complete reviewed text remain present.
      beats: selectedBeats.map(beat => ([
        beat.beatKey,
        beat.order,
        beat.kind,
        beat.speakerKey,
        // Structure review needs one representative beat per node to audit
        // setup/payoff and route causality, not the full local prose. A 180
        // character sample keeps a commercial 60-minute graph inside the
        // registered 31.5k-token source envelope while preserving stable beat
        // identity, order, kind and speaker for every node.
        contextText(beat.text, mode === 'full' ? 1_200 : mode === 'structure' ? 80 : 180),
      ])),
      ...(mode === 'full' ? {} : {
        beatCount: beats.length,
        beatCharacters: beats.reduce((sum, beat) => (
          sum + (typeof beat.text === 'string' ? beat.text.length : 0)
        ), 0),
      }),
      projection: mode,
    }
  }
  const narrativeNodes = contextRows(narrative.nodes).flatMap(node => {
    const nodeKey = contextText(node.key, 200)
    if (scope === 'structure') return [projectNarrativeNode(node, 'structure')]
    if (activeSceneKeys.has(nodeKey) || ownedEndingNodeKeys.has(nodeKey)) {
      return [projectNarrativeNode(node, 'full')]
    }
    if (boundaryNodeKeys.has(nodeKey)) return [projectNarrativeNode(node, 'boundary')]
    return []
  })
  const activeCastKeys = new Set([
    ...contextRows(activeAct?.sceneCards).flatMap(scene => (
      Array.isArray(scene.castKeys)
        ? scene.castKeys.filter((key): key is string => typeof key === 'string') : []
    )),
    ...contextRows(narrative.beats).flatMap(beat => (
      (activeSceneKeys.has(contextText(beat.nodeKey, 200))
        || ownedEndingNodeKeys.has(contextText(beat.nodeKey, 200)))
        && typeof beat.speakerKey === 'string'
        ? [beat.speakerKey] : []
    )),
  ])
  const projectChoice = (choice: Record<string, unknown>) => {
    const edge = {
      key: contextText(choice.choiceKey, 120),
      sourceNodeKey: contextText(choice.sourceNodeKey, 120),
      targetNodeKey: contextText(choice.targetNodeKey, 120),
    }
    if (scope === 'structure') return edge
    return {
      ...edge,
      label: contextText(choice.text ?? choice.label, 140),
      description: contextText(choice.description, 140),
      unavailableReason: contextText(choice.unavailableReason, 120),
      // These are the deterministic runtime authority for whether a choice is
      // shown, can be selected and what it changes. unavailableReason is only
      // fallback copy and cannot establish current availability by itself.
      displayConditionJson: contextText(choice.displayConditionJson, 64_000),
      availableConditionJson: contextText(choice.availableConditionJson, 64_000),
      effectsJson: contextText(choice.effectsJson, 64_000),
    }
  }
  const questRows = contextRows(mainQuestPlan.quests)
  const activeObjectives = questRows.flatMap(quest => contextRows(quest.objectives)).filter(objective => (
    scope === 'structure'
      || (Array.isArray(objective.sceneKeys)
        && objective.sceneKeys.some(sceneKey => typeof sceneKey === 'string' && activeSceneKeys.has(sceneKey)))
  ))
  const activeObjectiveKeys = new Set(activeObjectives.map(objective => contextText(objective.key, 200)))
  const projectObjective = (objective: Record<string, unknown>) => ({
    key: objective.key,
    stageKey: objective.stageKey,
    title: contextText(objective.title, 100),
    narrativePurpose: contextText(objective.narrativePurpose, 130),
    sceneKeys: Array.isArray(objective.sceneKeys) ? objective.sceneKeys : [],
    locationOrdinal: objective.locationOrdinal,
    alternatives: contextRows(objective.alternatives).map(alternative => ({
      key: alternative.key,
      actionKind: alternative.actionKind,
      targetCharacterKey: alternative.targetCharacterKey,
      cost: contextText(alternative.cost, 80),
      success: contextText(alternative.successConsequence, 110),
      failureForward: contextText(alternative.failureForwardConsequence, 110),
      persistentEffectKeys: Array.isArray(alternative.persistentEffectKeys)
        ? alternative.persistentEffectKeys : [],
    })),
  })
  const projectMainQuest = (quest: Record<string, unknown>) => {
    const objectives = contextRows(quest.objectives).filter(objective => (
      activeObjectiveKeys.has(contextText(objective.key, 200))
    ))
    const objectiveKeys = new Set(objectives.map(objective => contextText(objective.key, 200)))
    return {
      key: quest.key,
      title: contextText(quest.title, 100),
      ...(scope === 'structure' ? { description: contextText(quest.description, 160) } : {}),
      stages: contextRows(quest.stages).flatMap(stage => {
        const stageObjectiveKeys = (Array.isArray(stage.objectiveKeys) ? stage.objectiveKeys : [])
          .filter(objectiveKey => typeof objectiveKey === 'string' && objectiveKeys.has(objectiveKey))
        return stageObjectiveKeys.length ? [{
          key: stage.key,
          title: contextText(stage.title, 100),
          objectiveKeys: stageObjectiveKeys,
        }] : []
      }),
      objectives: objectives.map(objective => scope === 'structure'
        ? projectObjective(objective)
        : {
            key: objective.key,
            stageKey: objective.stageKey,
            title: contextText(objective.title, 80),
            sceneKeys: Array.isArray(objective.sceneKeys) ? objective.sceneKeys : [],
            locationOrdinal: objective.locationOrdinal,
            alternatives: contextRows(objective.alternatives).map(alternative => ({
              key: alternative.key,
              actionKind: alternative.actionKind,
              targetCharacterKey: alternative.targetCharacterKey,
              persistentEffectKeys: Array.isArray(alternative.persistentEffectKeys)
                ? alternative.persistentEffectKeys : [],
            })),
          }),
    }
  }
  const projectMainScript = (script: Record<string, unknown>) => ({
    objectiveKey: script.objectiveKey,
    sceneKey: script.sceneKey,
    ...('itemBinding' in script ? { itemBinding: script.itemBinding } : {}),
    alternatives: contextRows(script.alternatives).map(alternative => ({
      alternativeKey: alternative.alternativeKey,
      resolution: alternative.resolution,
      timeCostMinutes: alternative.timeCostMinutes,
      ...('resourceCosts' in alternative ? {
        resourceCosts: alternative.resourceCosts,
        recipientCharacterKey: alternative.recipientCharacterKey,
      } : {}),
    })),
  })
  const supplementalEntries = (artifactKey: string) => contextRows(payloadByKey.get(artifactKey)?.entries)
  const allSideEntries = supplementalEntries('content.adventure-side-quests')
  const allAmbientEntries = supplementalEntries('content.adventure-ambient-events')
  const assignedSupplementalEntries = (entries: readonly Record<string, unknown>[]) => entries
    .filter((_, index) => actIndex != null && index % 3 === actIndex)
  const projectSupplementalEntry = (entry: Record<string, unknown>) => ({
    key: contextText(entry.key, 120),
    title: contextText(entry.title, 100),
    hook: contextText(entry.hook, 120),
    stages: contextRows(entry.stages).map(stage => ({
      key: contextText(stage.key, 120),
      title: contextText(stage.title, 100),
      locationOrdinal: stage.locationOrdinal,
      actionKind: stage.actionKind,
      abilityKey: stage.abilityKey,
      difficulty: stage.difficulty,
      timeCostMinutes: stage.timeCostMinutes,
    })),
    rewardExperience: entry.rewardExperience,
    rewardCurrency: entry.rewardCurrency,
  })
  const sideEntries = assignedSupplementalEntries(allSideEntries)
  const ambientEntries = assignedSupplementalEntries(allAmbientEntries)
  const sideEntryKeys = new Set(sideEntries.map(entry => contextText(entry.key, 200)))
  const ambientEntryKeys = new Set(ambientEntries.map(entry => contextText(entry.key, 200)))
  const supplementalStageKeys = [...sideEntries, ...ambientEntries].flatMap(entry => (
    contextRows(entry.stages).map(stage => contextText(stage.key, 200)).filter(Boolean)
  ))
  const structureSideEntryKeys = allSideEntries
    .map(entry => contextText(entry.key, 200)).filter(Boolean)
  const structureAmbientEntryKeys = allAmbientEntries
    .map(entry => contextText(entry.key, 200)).filter(Boolean)
  const structureSupplementalStageKeys = [...allSideEntries, ...allAmbientEntries]
    .flatMap(entry => contextRows(entry.stages))
    .map(stage => contextText(stage.key, 200)).filter(Boolean)
  const projectSupplementalScript = (script: Record<string, unknown>) => ({
    entryKey: script.entryKey,
    stages: contextRows(script.stages).map(stage => ({
      stageKey: stage.stageKey,
      actionKind: stage.actionKind,
      abilityKey: stage.abilityKey,
      difficulty: stage.difficulty,
      timeCostMinutes: stage.timeCostMinutes,
      success: contextText(stage.successText, 100),
      costlySuccess: contextText(stage.costlySuccessText, 100),
      failureForward: contextText(stage.failureForwardText, 100),
    })),
  })
  const dialoguePass = actIndex == null
    ? null
    : payloadByKey.get(`content.dialogue-pass.act-${actIndex + 1}`) ?? {}
  const dialogueBeatReviews = contextRows(dialoguePass?.beatReviews)
  const dialogueChoiceReviews = contextRows(dialoguePass?.choiceReviews).filter(review => (
    projectedChoiceKeys.has(contextText(review.choiceKey, 200))
  ))
  const revisedDialogueBeatReviews = dialogueBeatReviews.filter(review => review.verdict === 'revise')
  const revisedDialogueChoiceReviews = dialogueChoiceReviews.filter(review => review.verdict === 'revise')
  const packet = {
    schema: 'storyforge.text-adventure-quality-inputs',
    version: 3,
    buildNumber: build.buildNumber,
    reviewScope: {
      scope,
      applicableScoreKeys: [...TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1[scope]],
      sceneKeys: scope === 'structure'
        ? acts.flatMap(act => contextRows(act.sceneCards).map(scene => contextText(scene.key, 200))).filter(Boolean)
        : [...activeSceneKeys],
      endingKeys: [...ownedEndingNodeKeys],
      boundaryNodeKeys: scope === 'structure'
        ? [] : [...boundaryNodeKeys].filter(key => !activeSceneKeys.has(key) && !ownedEndingNodeKeys.has(key)),
      objectiveKeys: [...activeObjectiveKeys],
      choiceKeys: (scope === 'structure' ? allChoices : activeChoices)
        .map(choice => contextText(choice.choiceKey, 200)).filter(Boolean),
      decisionKeys: decisions.map(decision => contextText(decision.key, 200)).filter(Boolean),
      optionKeys: decisions.flatMap(decision => decision.options)
        .map(option => contextText(option.key, 200)).filter(Boolean),
      alternativeKeys: activeObjectives.flatMap(objective => contextRows(objective.alternatives))
        .map(alternative => contextText(alternative.key, 200)).filter(Boolean),
      sideQuestKeys: scope === 'structure' ? structureSideEntryKeys : [...sideEntryKeys],
      ambientEventKeys: scope === 'structure' ? structureAmbientEntryKeys : [...ambientEntryKeys],
      supplementalStageKeys: scope === 'structure'
        ? structureSupplementalStageKeys : supplementalStageKeys,
      supplementalAssignmentRule: 'bundle-entry-index-modulo-three',
      coverageRule: scope === 'structure'
        ? sfContextText(input.locale, "/source_471e39ab7c1b2f78965f4696", '全局故事脊柱、三幕因果、路线差异、人物动机与铺垫回收；不审逐句文风。')
        : sfContextText(input.locale, "/source_82b6f3372ccd954b7af0f875", '本幕玩家可见正文、对白、选择、主线脚本与按稳定序号分配的补充内容；跨幕判断以全局故事脊柱为锚。'),
    },
    sources: rows.map(row => ({
      artifactKey: row.artifactKey,
      contentHash: row.contentHash,
    })).sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)),
    globalStorySpine: {
      title: contextText(storyBible.title, 120),
      premise: contextText(storyBible.premise, 280),
      thematicQuestion: contextText(storyBible.thematicQuestion, 180),
      emotionalPromise: contextText(storyBible.emotionalPromise, 200),
      centralConflict: contextText(storyBible.centralConflict, 280),
      setupPayoffs: contextRows(storyBible.setupPayoffs).map(item => scope === 'structure'
        ? {
            key: item.key,
            setup: contextText(item.setup, 150),
            payoff: contextText(item.payoff, 150),
            introducedAct: item.introducedAct,
            resolvedAct: item.resolvedAct,
          }
        : {
            key: item.key,
            introducedAct: item.introducedAct,
            resolvedAct: item.resolvedAct,
          }),
      endings: contextRows(storyBible.endings).map(item => scope === 'structure' || scope === 'act-3'
        ? {
            key: item.key,
            title: contextText(item.title, 100),
            dramaticAnswer: contextText(item.dramaticAnswer, 170),
            requiredConsequences: (Array.isArray(item.requiredConsequences) ? item.requiredConsequences : [])
              .map(value => contextText(value, 130)),
          }
        : {
            title: contextText(item.title, 100),
            dramaticAnswer: contextText(item.dramaticAnswer, 140),
          }),
    },
    architecture: {
      title: contextText(architecture.title, 120),
      premise: scope === 'structure' ? contextText(architecture.premise, 220) : '',
      emotionalPromise: scope === 'structure' ? contextText(architecture.emotionalPromise, 180) : '',
      themes: Array.isArray(architecture.themes) ? architecture.themes : [],
      locations: scope === 'structure' ? locations : locations.map(location => ({ title: location.title })),
    },
    locationAuthority: {
      ownerArtifactKey: 'content.narrative-arc-plan',
      sceneBindingPath: 'arcPlan.acts[].sceneCards[].locationOrdinal',
      runtimeJoinKey: 'sceneKey',
      narrativeNodeOwnsLocationOrdinal: false,
      repeatedLocationOrdinalAllowed: true,
      maximumLocationOrdinal: locations.length,
      rule: sfContextText(input.locale, "/source_be0df62da05766e5cd0efd50", '同一登记地点允许承载多个连续场景；locationOrdinal 是地点引用，不是场景唯一编号。content.narrative.nodes 不复制该字段。'),
    },
    graphFacts: {
      authority: 'accepted-content.narrative-deterministic-projection',
      entryNodeKey,
      reachableNodeKeys: [...reachableNodeKeys],
      incomingChoiceKeysByNodeKey,
      outgoingChoiceKeysByNodeKey,
      decisionChoiceBindings,
      ...(scope === 'structure' ? {
        echoTextDictionary,
        echoTextEncoding: sfContextText(input.locale, "/source_12db77b0b0a56869a23a3476", 'labelTextRef indexes echoTextDictionary; successTextRefs indexes the same dictionary and concatenates in order with no separator to recover the complete exact successText. No echo text is omitted.'),
      } : {}),
      endingRouteRequirements,
      rule: sfContextText(input.locale, "/source_a257dff1ca259ad68cd5b0fa", '此处是冻结图事实。不得把已列出的入边、出边或 reachable node 误报为缺失；decisionChoiceBindings 是运行编译器按冻结顺序应用的 option→choice 精确绑定，options[].echoes 是将进入运行包的条件化玩家可见回响精确投影，不得自行猜测、交换、解绑或声称已列回响不存在。endingRouteRequirements 是已经过互斥、完备与可达性穷举验证的结局运行条件，最终场景 choice.availableConditionJson 不是结局资格 owner；不得要求用最终菜单覆盖或重复这些条件。只可评价实际玩家可见措辞、代价、差异和回响质量。'),
    },
    cast: contextRows(castBible.characters)
      .filter(character => scope === 'structure'
        || activeCastKeys.has(contextText(character.key, 200)))
      .map(character => ({
        key: character.key,
        role: character.role,
        name: contextText(character.name, 80),
        ...(scope === 'structure' ? {
          desire: contextText(character.desire, 120),
          fear: contextText(character.fear, 120),
          initialKnowledge: (Array.isArray(character.initialKnowledge) ? character.initialKnowledge : [])
            .map(value => contextText(value, 90)),
        } : {}),
        motivation: contextText(character.motivation, scope === 'structure' ? 120 : 80),
        voice: contextText(character.voice, scope === 'structure' ? 100 : 70),
        relationshipArc: (Array.isArray(character.relationshipArc) ? character.relationshipArc : [])
          .map(value => contextText(value, scope === 'structure' ? 100 : 60)),
      })),
    arcPlan: {
      acts: projectedActs,
      decisions,
      endings: scope === 'structure' || scope === 'act-3'
        ? contextRows(arcPlan.endings) : [],
    },
    mainQuestPlan: questRows.map(projectMainQuest).filter(quest => quest.objectives.length > 0),
    questScript: {
      mainObjectives: contextRows(questScript.mainObjectiveScripts)
        .filter(script => activeObjectiveKeys.has(contextText(script.objectiveKey, 200)))
        .map(projectMainScript),
      side: contextRows(questScript.sideQuestScripts)
        .filter(script => sideEntryKeys.has(contextText(script.entryKey, 200)))
        .map(projectSupplementalScript),
      ambient: contextRows(questScript.ambientEventScripts)
        .filter(script => ambientEntryKeys.has(contextText(script.entryKey, 200)))
        .map(projectSupplementalScript),
    },
    dialoguePass: dialoguePass == null ? null : {
      actKey: dialoguePass.actKey,
      summary: contextText(dialoguePass.summary, 240),
      reviewCoverage: {
        reviewedBeatCount: dialogueBeatReviews.length,
        revisedBeatCount: revisedDialogueBeatReviews.length,
        reviewedChoiceCount: dialogueChoiceReviews.length,
        revisedChoiceCount: revisedDialogueChoiceReviews.length,
      },
      characterAssessments: contextRows(dialoguePass.characterAssessments).map(assessment => ({
        characterKey: assessment.characterKey,
        voiceDistinctness: assessment.voiceDistinctness,
        knowledgeBoundary: assessment.knowledgeBoundary,
        notes: contextText(assessment.notes, 120),
      })),
      // The accepted narrative already contains every keep/revise result. Repeating
      // one synthetic "keep" receipt per beat can consume thousands of tokens in
      // a commercial-length act without adding review evidence. Preserve exact
      // coverage counts and only project the independently evidenced revisions.
      flaggedBeatReviews: revisedDialogueBeatReviews.map(review => ({
        beatKey: review.beatKey,
        speakerKey: review.speakerKey,
        issueTags: review.issueTags,
        rationale: contextText(review.rationale, 120),
      })),
      flaggedChoiceReviews: revisedDialogueChoiceReviews.map(review => ({
        choiceKey: review.choiceKey,
        issueTags: review.issueTags,
        rationale: contextText(review.rationale, 120),
      })),
    },
    projectionPolicy: {
      referenceDetail: 'bounded-contract-projection',
      playerVisibleBeatText: scope === 'structure'
        ? 'one-beat-sample-per-node'
        : 'all-accepted-beats-without-node-summary-duplication',
      routeEchoProjection: scope === 'structure'
        ? 'lossless-text-dictionary-plus-every-echo-binding'
        : 'edge-authority-plus-primary-compiled-success-echo',
      castProjection: scope === 'structure'
        ? 'all-cast'
        : 'active-scene-ending-speakers',
      runtimeChoiceAuthority: 'displayConditionJson+availableConditionJson+effectsJson',
    },
    narrative: {
      entryNodeKey,
      beatColumns: ['beatKey', 'order', 'kind', 'speakerKey', 'text'],
      nodes: narrativeNodes,
      choices: (scope === 'structure' ? allChoices : activeChoices).map(projectChoice),
    },
    systems: {
      abilities: contextRows(productModule.abilities).map(item => ({
        key: item.key, title: item.title, role: item.role,
        initial: item.initial, minimum: item.minimum, maximum: item.maximum,
      })),
      resources: contextRows(productModule.resources).map(item => ({
        key: item.key, title: item.title, role: item.role,
        initial: item.initial, minimum: item.minimum, maximum: item.maximum,
      })),
    },
    supplementalContent: scope === 'structure' ? {
      sideQuestCount: allSideEntries.length,
      ambientEventCount: allAmbientEntries.length,
      sideQuestKeys: structureSideEntryKeys,
      ambientEventKeys: structureAmbientEntryKeys,
      stageKeys: structureSupplementalStageKeys,
    } : {
      sideQuests: sideEntries.map(projectSupplementalEntry),
      ambientEvents: ambientEntries.map(projectSupplementalEntry),
    },
    authorityBoundary: {
      modelMay: [sfContextText(input.locale, "/source_28de732f31038a55b9b9fdd5", 'score only the fixed applicable dimensions'), sfContextText(input.locale, "/source_73d345c3fba539907dccca1e", 'identify evidenced issues'), sfContextText(input.locale, "/source_eaa05e2f03f4586244246086", 'recommend repairs')],
      modelMayNot: [
        sfContextText(input.locale, "/source_1070733ddf07a9293a9cfaa3", 'change story or runtime state'), sfContextText(input.locale, "/source_2d4cb468513695399b59d810", 'invent stable keys or field ownership'),
        sfContextText(input.locale, "/source_85cf6b43112f63a05b6d013f", 'perform prompt-security classification'), sfContextText(input.locale, "/source_a4a249ff6bc370e4675e35d8", 'approve or publish the Build'),
      ],
    },
  }
  const serialized = JSON.stringify(packet)
  // The registered review source has a 40k envelope. The actual frozen Run
  // input budget is still enforced by context assembly/Harness, so this does
  // not enlarge a production's authorization or an individual task contract.

  return serialized
}

/**
 * Evidence packet for the independent Playtest Director. Runtime content is
 * projected to measurable surfaces; the full package remains authoritative in
 * the accepted Artifact and is never copied into the model prompt wholesale.
 */
export async function readTextAdventurePlaytestInputsV1(input: AssembleContextInput): Promise<string> {
  if (input.productProductionTaskKey !== 'qa.playtest-strategy') {
    throw new SfProjectCopyError("/source_3079ef5e2e0c877a1d507752", '[product-production-context] 试玩策略投影缺少精确 taskKey')
  }
  const requiredKeys = ['runtime.package', 'quality.autoplay', 'quality.report']
  const { build, rows, payloadByKey } = await requiredContextArtifactsV1(input, {
    label: new SfContextCopy("/source_25bf71009bafc5cd04fab6d0", '文字冒险试玩策略投影'), requiredKeys,
  })
  const runtimePackage = payloadByKey.get('runtime.package') ?? {}
  const narrative = contextRecord(runtimePackage.narrative)
  const adventure = contextRecord(runtimePackage.adventure)
  const interaction = contextRecord(runtimePackage.interaction)
  const presentation = contextRecord(runtimePackage.presentation)
  const autoplay = payloadByKey.get('quality.autoplay') ?? {}
  const quality = payloadByKey.get('quality.report') ?? {}
  const packet = {
    schema: 'storyforge.text-adventure-playtest-inputs', version: 1,
    buildNumber: build.buildNumber,
    sources: rows.map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash }))
      .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)),
    package: {
      productType: runtimePackage.productType,
      title: contextRecord(runtimePackage.definition).title,
      nodeCount: contextRows(narrative.nodes).length,
      beatCount: contextRows(narrative.beats).length,
      dialogueTurnCount: contextRows(narrative.beats).filter(beat => beat.kind === 'dialogue').length,
      choiceCount: contextRows(narrative.choices).length,
      locationCount: contextRows(adventure.locations).length,
      actionCount: contextRows(adventure.actions).length,
      questCount: contextRows(adventure.quests).length,
      endingCount: contextRows(adventure.endings).length,
      npcCount: contextRows(interaction.profiles).filter(profile => profile.participantKey !== 'player').length,
      mediaAssetCount: contextRows(presentation.assets).length,
      textFallback: contextRecord(adventure.media).fallback,
    },
    autoplay,
    quality,
    authorityBoundary: {
      deterministicEvidence: ['quality.autoplay', 'quality.report'],
      stillRequired: [
        sfContextText(input.locale, "/source_9c22805b74ac92441819191a", 'real browser performance receipt'), sfContextText(input.locale, "/source_47e1e53a59b74396a8eb8bea", 'author-confirmed main route playthrough receipt'),
        sfContextText(input.locale, "/source_9a90d6384d3f5503f21605fb", 'media runtime receipt when media exists'), sfContextText(input.locale, "/source_4922efbff018dc65986a5d89", 'independent player timed playthrough'),
        sfContextText(input.locale, "/source_464db1db054999e82c85a14f", 'export/import/delete lifecycle E2E'),
      ],
      prohibition: sfContextText(input.locale, "/source_6f85cf5829d563405e61eb0b", 'Playtest Director 不得把模型意见写成 release-ready，也不得伪造尚未执行的回执。'),
    },
  }
  const serialized = JSON.stringify(packet)

  return serialized
}

/**
 * Exact, bounded feedback from the previous failed quality gate. It is exposed
 * only while resolving that blocker and remains a read-only historical input;
 * the repaired Artifact must still pass its normal parser and quality gate.
 */
export async function readTextAdventureRepairFeedbackV1(input: AssembleContextInput): Promise<string> {
  const { production, build } = await productionAndBuild(input)
  if (!build) throw new SfProjectCopyError("/source_b2f3288dd0002ffcf5df0421", '[product-production-context] 文字冒险修复反馈需要 productBuildId')
  const failureState = contextRecord(JSON.parse(build.failureJson))
  const resolution = contextRecord(failureState.resolution)
  // Notes are bound to this exact resolved blocker. The executor receives the
  // full authored JSON separately; duplicating drafts here exhausts the world
  // gateway's protected context budget before a local revision can validate.
  const authorRepairNote = failureState.blockerKey === input.productProductionTaskKey
    && ['retry', 'author-edit'].includes(String(resolution.action))
    && typeof resolution.note === 'string'
    ? contextText(resolution.note, 4_000) : null
  const pending = [failureState]
  const visitedFailures = new Set<Record<string, unknown>>()
  let failure: Record<string, unknown> | null = null
  const taskFailures = new Map<string, {
    taskKey: string
    code: string
    attempt: number | null
    detail: string
    controlEpoch?: number
  }>()
  // `taskFailures` can contain one entry per professional task. Count visited
  // nodes, not tree depth, and prioritize the causal chain so a large sibling
  // map cannot starve the quality-review failure that authorized this repair.
  for (let visited = 0; visited < 128 && pending.length > 0; visited += 1) {
    const current = pending.shift()!
    if (visitedFailures.has(current)) continue
    visitedFailures.add(current)
    if (typeof current.taskKey === 'string'
      && (current.taskKey.startsWith('content.') || current.taskKey === 'integration.narrative')
      && typeof current.detail === 'string' && current.detail.trim()
      && !taskFailures.has(current.taskKey)) {
      // The queue visits the direct/current causal chain before the older
      // sibling history. Keep the first failure for a task so a deeper epoch
      // cannot overwrite the blocker that actually authorized this repair.
      taskFailures.set(current.taskKey, {
        taskKey: contextText(current.taskKey, 120), code: contextText(current.code, 80),
        attempt: Number.isInteger(current.attempt) ? Number(current.attempt) : null,
        detail: contextFailureDetail(current.detail),
      })
    }
    if (current.taskKey === 'integration.package'
      && typeof current.detail === 'string'
      && current.detail.includes('文字冒险叙事质量审查未通过')) {
      if (!failure) failure = current
    }
    for (const key of ['repairCause', 'previousFailure']) {
      const nested = contextRecord(current[key])
      if (Object.keys(nested).length > 0) pending.unshift(nested)
    }
    const recordedFailures = contextRecord(current.taskFailures)
    for (const nested of Object.values(recordedFailures)) {
      const row = contextRecord(nested)
      if (Object.keys(row).length > 0) pending.push(row)
    }
  }
  const buildArtifacts = await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray()
  const reviews = (failure || ['producing', 'paused'].includes(production.status))
    ? buildArtifacts
    .filter(row => row.artifactKey === 'quality.adventure-review'
      && row.controlEpoch < build.controlEpoch)
    .sort((left, right) => right.controlEpoch - left.controlEpoch || right.version - left.version)
    : []
  // Pause/resume intentionally wraps build.failureJson in a durable
  // user-paused/user-resumed receipt. The latest signed aggregate review in
  // the same Build remains the
  // durable cause for already-invalidated repair tasks; recover it instead of
  // silently reverting to an unscoped full rewrite. Only the newest review is
  // eligible, so an older failure can never override a later passing review.
  const latestReview = reviews[0]
  const review = latestReview
    && contextRecord(JSON.parse(latestReview.payloadJson)).passed === false
    ? latestReview : undefined
  if (!failure && taskFailures.size === 0 && !review && !authorRepairNote) return ''
  const payload = review ? contextRecord(JSON.parse(review.payloadJson)) : {}
  const reviewEvidenceInvalid = textAdventureQualityReviewAuthorityViolationsV1(payload.issues).length > 0
    || textAdventureQualityReviewScopeViolationsV1(payload.issues).length > 0
  const latestArtifacts = new Map<string, {
    artifactKey: string
    version: number
    controlEpoch: number
    contentHash: string
    payload: unknown
  }>()
  const reviewedControlEpoch = review?.controlEpoch ?? Math.max(0, build.controlEpoch - 1)
  for (const row of buildArtifacts
    .filter(row => row.controlEpoch <= reviewedControlEpoch
      // `ensurePlan` invalidates stale descendants before the first repair
      // Agent assembles context. Historical status therefore cannot tell us
      // whether the signed review actually consumed this row; the frozen
      // epoch + hashes are the durable provenance boundary.
      && (row.status === 'accepted' || row.status === 'carried-forward' || row.status === 'invalid')
      && isSha256Hash(row.contentHash) && isSha256Hash(row.producerReceiptHash))
    .sort((left, right) => left.controlEpoch - right.controlEpoch || left.version - right.version)) {
    latestArtifacts.set(row.artifactKey, {
      artifactKey: row.artifactKey,
      version: row.version,
      controlEpoch: row.controlEpoch,
      contentHash: row.contentHash,
      payload: JSON.parse(row.payloadJson),
    })
  }
  if (taskFailures.size > 0) {
    const runEvidence = (await db.agentRuns.where('productBuildId').equals(build.id!).toArray())
      .flatMap(row => {
        if (!row.id || !row.parentRelation?.startsWith('task:')) return []
        let controlEpoch: number | null = null
        let contractTaskKey: string | null = null
        let attempt: number | null = null
        let errors: string[] = []
        try {
          const contract = contextRecord(JSON.parse(row.contractJson))
          const scope = contextRecord(contextRecord(contract.scope).productProduction)
          controlEpoch = Number.isInteger(scope.controlEpoch) ? Number(scope.controlEpoch) : null
          contractTaskKey = typeof scope.taskKey === 'string' ? scope.taskKey : null
          const projection = contextRecord(JSON.parse(row.projectionJson))
          errors = Array.isArray(projection.errors)
            ? projection.errors.filter((value): value is string => typeof value === 'string')
            : []
          const step = contextRecord(contextRecord(projection.steps)[contractTaskKey ?? ''])
          attempt = Number.isInteger(step.attempt) ? Number(step.attempt) : null
        } catch {
          return []
        }
        const taskKey = row.parentRelation.slice('task:'.length)
        if (contractTaskKey !== taskKey || controlEpoch == null) return []
        return [{ runId: row.id, taskKey, controlEpoch, attempt, errors, updatedAt: row.updatedAt }]
      })
    const runById = new Map(runEvidence.map(row => [row.runId, row]))
    const failedAttempts = (() => {
      try {
        const ledger = contextRecord(JSON.parse(build.budgetLedgerJson))
        return contextRows(ledger.attempts).flatMap(row => (
          row.outcome === 'failed'
          && typeof row.taskKey === 'string'
          && Number.isInteger(row.controlEpoch)
          && Number.isInteger(row.attempt)
          && Number.isInteger(row.runId)
            ? [{
                taskKey: row.taskKey,
                controlEpoch: Number(row.controlEpoch),
                attempt: Number(row.attempt),
                runId: Number(row.runId),
                errorCode: typeof row.errorCode === 'string' ? row.errorCode : null,
              }]
            : []
        ))
      } catch {
        return []
      }
    })()
    for (const failure of taskFailures.values()) {
      const attempts = failedAttempts.filter(attempt => (
        attempt.taskKey === failure.taskKey
        && (failure.attempt == null || attempt.attempt === failure.attempt)
        && (!failure.code || attempt.errorCode === failure.code)
      ))
      const exactAttempts = attempts.map(attempt => {
        const run = runById.get(attempt.runId)
        const detailMatch = run?.errors.some(error => (
            error.includes(failure.detail) || failure.detail.includes(error)
        )) ?? false
        return { ...attempt, detailMatch }
      }).sort((left, right) => Number(right.detailMatch) - Number(left.detailMatch)
        || right.controlEpoch - left.controlEpoch)
      const matchedAttempt = exactAttempts.find(candidate => candidate.detailMatch)
        ?? (exactAttempts.length === 1 ? exactAttempts[0] : undefined)
      if (matchedAttempt) {
        failure.controlEpoch = matchedAttempt.controlEpoch
        continue
      }
      const runCandidates = runEvidence.filter(run => run.taskKey === failure.taskKey)
        .map(run => ({
          ...run,
          detailMatch: run.errors.some(error => (
            error.includes(failure.detail) || failure.detail.includes(error)
          )),
          attemptMatch: failure.attempt != null && run.attempt === failure.attempt,
        }))
        .sort((left, right) => Number(right.detailMatch) - Number(left.detailMatch)
          || Number(right.attemptMatch) - Number(left.attemptMatch)
          || right.updatedAt - left.updatedAt)
      const matchedRun = runCandidates.find(candidate => candidate.detailMatch)
      if (matchedRun) failure.controlEpoch = matchedRun.controlEpoch
    }
  }
  const scenePartArtifacts = [...latestArtifacts.values()].filter(row => (
    /^content\.scene-script\.act-[1-3]\.part-\d+$/.test(row.artifactKey)
  ))
  const scenePartTaskKeys = scenePartArtifacts.map(row => row.artifactKey)
  const dialoguePassTaskKeys = [
    'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2', 'content.dialogue-pass.act-3',
  ]
  const questScriptPartTaskKeys = [...latestArtifacts.keys()].filter(key => (
    /^content\.quest-script\.(?:main\.act-[1-3]\.(?:single|multi)|supplemental)$/.test(key)
  ))
  const knownScenePartChoiceKeys = new Set(scenePartArtifacts.flatMap(row => (
    contextRows(contextRecord(row.payload).choices)
      .flatMap(choice => typeof choice.choiceKey === 'string' ? [choice.choiceKey] : [])
  )))
  const knownScenePartSceneKeys = new Set(scenePartArtifacts.flatMap(row => (
    contextRows(contextRecord(row.payload).scenes)
      .flatMap(scene => typeof scene.sceneKey === 'string' ? [scene.sceneKey] : [])
  )))
  const knownScenePartEndingKeys = new Set(scenePartArtifacts.flatMap(row => (
    contextRows(contextRecord(row.payload).endings)
      .flatMap(ending => typeof ending.endingKey === 'string' ? [ending.endingKey] : [])
  )))
  const knownQuestScriptStableKeys = new Set(questScriptPartTaskKeys.flatMap(taskKey => {
    const row = latestArtifacts.get(taskKey)
    return row ? [...JSON.stringify(row.payload).matchAll(
      /"(?:objectiveKey|alternativeKey|entryKey|stageKey)":"((?:objective|alternative|entry|stage)\.[A-Za-z0-9._:-]+)"/g,
    )].map(match => match[1]) : []
  }))
  const narrativeRepairTaskKeys = (issue: Record<string, unknown>): string[] => {
    const detail = contextText(issue.detail, 1_000)
    const recommendation = contextText(issue.recommendation, 1_000)
    const evidence = `${detail}\n${recommendation}`
    const choiceKeys = new Set((evidence.match(/choice\.[A-Za-z0-9._:-]+/g) ?? [])
      .map(key => normalizeTextAdventureQualityStableReferenceV1(key, knownScenePartChoiceKeys)))
    const sourceSceneKeys = new Set([...evidence.matchAll(
      /sourceNodeKey\s*(?:=|:)?\s*["']?(scene\.[A-Za-z0-9._:-]+)/g,
    )].map(match => normalizeTextAdventureQualityStableReferenceV1(match[1], knownScenePartSceneKeys)))
    const sceneKeys = new Set((evidence.match(/scene\.[A-Za-z0-9._:-]+/g) ?? [])
      .map(key => normalizeTextAdventureQualityStableReferenceV1(key, knownScenePartSceneKeys)))
    const endingKeys = new Set((evidence.match(/ending\.[A-Za-z0-9._:-]+/g) ?? [])
      .map(key => normalizeTextAdventureQualityStableReferenceV1(key, knownScenePartEndingKeys)))
    const hasChoiceOrEndingIdentity = choiceKeys.size > 0
      || sourceSceneKeys.size > 0 || endingKeys.size > 0
    const matchedParts = scenePartArtifacts.flatMap(row => {
      const part = contextRecord(row.payload)
      const ownsChoice = contextRows(part.choices).some(choice => (
        (typeof choice.choiceKey === 'string' && choiceKeys.has(choice.choiceKey))
        || (typeof choice.sourceNodeKey === 'string' && sourceSceneKeys.has(choice.sourceNodeKey))
      ))
      const ownsScene = contextRows(part.scenes).some(scene => (
        typeof scene.sceneKey === 'string' && sceneKeys.has(scene.sceneKey)
      ))
      const ownsEnding = contextRows(part.endings).some(ending => (
        typeof ending.endingKey === 'string' && endingKeys.has(ending.endingKey)
      ))
      return (hasChoiceOrEndingIdentity ? (ownsChoice || ownsEnding) : ownsScene)
        ? [row.artifactKey] : []
    })
    if (matchedParts.length === 0) {
      if (hasChoiceOrEndingIdentity || sceneKeys.size > 0) return []
      return textAdventureQualityChoiceCopyOnlyRepairV1(issue)
        ? dialoguePassTaskKeys
        : scenePartTaskKeys
    }
    if (!textAdventureQualityChoiceCopyOnlyRepairV1(issue)) return matchedParts
    return [...new Set(matchedParts.flatMap(taskKey => {
      const match = /^content\.scene-script\.act-([1-3])\.part-\d+$/.exec(taskKey)
      return match ? [`content.dialogue-pass.act-${match[1]}`] : []
    }))]
  }
  const repairTaskKeysForIssue = (issue: Record<string, unknown>): string[] => {
    const ownerArtifactKey = textAdventureQualityIssueOwnerArtifactKeyV1(issue)
    if (ownerArtifactKey === 'content.narrative-arc-plan') {
      return textAdventureQualityArcRepairTaskKeysV1(issue)
    }
    if (ownerArtifactKey === 'content.narrative') return narrativeRepairTaskKeys(issue)
    const actMatch = /^content\.scene-script\.act-([1-3])$/.exec(ownerArtifactKey)
    if (actMatch) {
      const exact = narrativeRepairTaskKeys(issue).filter(key => key.startsWith(`${ownerArtifactKey}.part-`))
      return exact.length > 0 ? exact : scenePartTaskKeys.filter(key => key.startsWith(`${ownerArtifactKey}.part-`))
    }
    if (ownerArtifactKey === 'content.quest-script') {
      const evidence = `${contextText(issue.detail, 1_000)}\n${contextText(issue.recommendation, 1_000)}`
      const stableKeys = new Set((evidence.match(
        /(?:objective|alternative|entry|stage)\.[A-Za-z0-9._:-]+/g,
      ) ?? []).map(key => normalizeTextAdventureQualityStableReferenceV1(
        key, knownQuestScriptStableKeys,
      )))
      const exact = stableKeys.size === 0 ? [] : [...latestArtifacts.values()].flatMap(row => {
        if (!questScriptPartTaskKeys.includes(row.artifactKey)) return []
        const serialized = JSON.stringify(row.payload)
        return [...stableKeys].some(key => serialized.includes(`"${key}"`)) ? [row.artifactKey] : []
      })
      return exact.length > 0 ? exact : questScriptPartTaskKeys
    }
    return ownerArtifactKey ? [ownerArtifactKey] : []
  }
  const targetTaskKey = input.productProductionTaskKey ?? null
  const reviewScores = contextRecord(payload.scores)
  const failedByScore = Object.values(reviewScores).some(score => (
    typeof score === 'number' && Number.isFinite(score) && score < 3
  ))
  // A batch can fail deterministically because a score is below three even
  // when the reviewer classified its concrete evidence as warning. In that
  // case, forwarding only blocking issues creates an impossible repair loop:
  // the owning Agent never sees the evidence that explains the failing score.
  // Preserve the existing `blockingIssues` wire name for compatibility, but
  // include all actionable review evidence whenever the aggregate failed by
  // score.
  const reviewedArcPlan = latestArtifacts.get('content.narrative-arc-plan')?.payload
  const reviewedNarrative = latestArtifacts.get('content.narrative')?.payload
  const providerReviewBlockingIssues = (reviewEvidenceInvalid ? [] : contextRows(payload.issues))
    .filter(issue => issue.severity === 'blocking' || failedByScore)
    .filter(issue => !isTextAdventureRecomputedQualityIssueV1(issue))
    // Older reviews could see authored echoSceneKeys but not the exact
    // condition-gated action text because RuntimePackage is assembled later.
    // The compiler and v3 quality projection now share one pure echo builder;
    // when both routes are provably gated into the complained-of scene, rerun
    // the reviewer against that new evidence instead of rewriting the story or
    // decision plan from a stale “echo absent” claim.
    .filter(issue => !textAdventureQualityIssueSupersededByCompiledEchoV1(issue, reviewedArcPlan))
    .filter(issue => textAdventureQualityIssueFrozenBeatContradictionV1(issue, reviewedNarrative) == null)
    .slice(0, 40)
    .map(issue => {
      const ownerArtifactKey = contextText(textAdventureQualityIssueOwnerArtifactKeyV1(issue), 120)
      return {
        artifactKey: ownerArtifactKey,
        ownerArtifactKey,
        severity: contextText(issue.severity, 16),
        repairTaskKeys: repairTaskKeysForIssue(issue),
        detail: contextText(issue.detail, 240),
        recommendation: contextText(textAdventureQualityExecutableRecommendationV1(issue), 360),
      }
    })
    .filter(issue => targetTaskKey == null || issue.repairTaskKeys.includes(targetTaskKey))
  const perspectiveBlockingIssues = textAdventurePlayerPerspectiveIssuesV1(
    reviewedNarrative,
    latestArtifacts.get('content.cast-bible')?.payload,
    latestArtifacts.get('content.adventure-architecture')?.payload,
  ).map(issue => {
    const ownerArtifactKey = contextText(textAdventureQualityIssueOwnerArtifactKeyV1(issue), 120)
    return {
      artifactKey: ownerArtifactKey,
      ownerArtifactKey,
      severity: issue.severity,
      repairTaskKeys: repairTaskKeysForIssue(issue),
      detail: contextText(issue.detail, 2_000),
      recommendation: contextText(issue.recommendation, 500),
    }
  }).filter(issue => targetTaskKey == null || issue.repairTaskKeys.includes(targetTaskKey))
  const kinshipBlockingIssues = textAdventureUnauthorizedKinshipIssuesV1(
    reviewedNarrative,
    latestArtifacts.get('content.cast-bible')?.payload,
  ).map(issue => {
    const ownerArtifactKey = contextText(textAdventureQualityIssueOwnerArtifactKeyV1(issue), 120)
    return {
      artifactKey: ownerArtifactKey,
      ownerArtifactKey,
      severity: issue.severity,
      repairTaskKeys: repairTaskKeysForIssue(issue),
      detail: contextText(issue.detail, 2_000),
      recommendation: contextText(issue.recommendation, 500),
    }
  }).filter(issue => targetTaskKey == null || issue.repairTaskKeys.includes(targetTaskKey))
  const dialogueAttributionBlockingIssues = textAdventureDialogueAttributionIssuesV1(
    reviewedNarrative,
    latestArtifacts.get('content.cast-bible')?.payload,
  ).map(issue => {
    const ownerArtifactKey = contextText(textAdventureQualityIssueOwnerArtifactKeyV1(issue), 120)
    return {
      artifactKey: ownerArtifactKey,
      ownerArtifactKey,
      severity: issue.severity,
      repairTaskKeys: repairTaskKeysForIssue(issue),
      detail: contextText(issue.detail, 2_000),
      recommendation: contextText(issue.recommendation, 800),
    }
  }).filter(issue => targetTaskKey == null || issue.repairTaskKeys.includes(targetTaskKey))
  const sceneSpeakerAuthorityBlockingIssues = textAdventureSceneSpeakerAuthorityIssuesV1(
    reviewedNarrative,
    reviewedArcPlan,
    latestArtifacts.get('content.cast-bible')?.payload,
  ).map(issue => {
    const ownerArtifactKey = contextText(textAdventureQualityIssueOwnerArtifactKeyV1(issue), 120)
    return {
      artifactKey: ownerArtifactKey,
      ownerArtifactKey,
      severity: issue.severity,
      repairTaskKeys: repairTaskKeysForIssue(issue),
      detail: contextText(issue.detail, 2_000),
      recommendation: contextText(issue.recommendation, 1_000),
    }
  }).filter(issue => targetTaskKey == null || issue.repairTaskKeys.includes(targetTaskKey))
  const reviewedArchitecture = contextRecord(
    latestArtifacts.get('content.adventure-architecture')?.payload,
  )
  const reviewedLocationTitles = contextRows(reviewedArchitecture.regions).flatMap(region => (
    contextRows(region.areas).flatMap(area => contextRows(area.locations).flatMap(location => (
      typeof location.title === 'string' ? [location.title] : []
    )))
  ))
  const questLocationAuthorityBlockingIssues = textAdventureQuestLocationAuthorityIssuesV1(
    latestArtifacts.get('content.main-quest-plan')?.payload,
    reviewedLocationTitles,
  ).map(issue => {
    const ownerArtifactKey = contextText(textAdventureQualityIssueOwnerArtifactKeyV1(issue), 120)
    return {
      artifactKey: ownerArtifactKey,
      ownerArtifactKey,
      severity: issue.severity,
      repairTaskKeys: repairTaskKeysForIssue(issue),
      detail: contextText(issue.detail, 2_000),
      recommendation: contextText(issue.recommendation, 1_000),
    }
  }).filter(issue => targetTaskKey == null || issue.repairTaskKeys.includes(targetTaskKey))

  const blockingIssues = [...new Map([
    ...providerReviewBlockingIssues,
    ...perspectiveBlockingIssues,
    ...kinshipBlockingIssues,
    ...dialogueAttributionBlockingIssues,
    ...sceneSpeakerAuthorityBlockingIssues,
    ...questLocationAuthorityBlockingIssues,

  ].map(issue => [
    `${issue.ownerArtifactKey}\n${issue.detail}\n${issue.recommendation}`, issue,
  ] as const)).values()].slice(0, 40)
  if (blockingIssues.length === 0 && taskFailures.size === 0 && !authorRepairNote) return ''
  let baselineArtifact = targetTaskKey == null ? null : latestArtifacts.get(targetTaskKey) ?? null
  // A historical draft is only a local-repair baseline while its upstream
  // content is unchanged. Otherwise the strict copy-baseline instruction can
  // silently undo an authored story/cast revision or restore an old scene map.
  const changedBaselineInputs = baselineArtifact == null ? [] : (input.productArtifactKeys ?? []).flatMap(artifactKey => {
    const signedRows = buildArtifacts.filter(row => row.artifactKey === artifactKey
      && isSha256Hash(row.contentHash) && isSha256Hash(row.producerReceiptHash))
      .sort((a, b) => b.controlEpoch - a.controlEpoch || b.version - a.version)
    const previous = signedRows.find(row => row.controlEpoch <= baselineArtifact!.controlEpoch)
    const current = signedRows.find(row => row.controlEpoch === build.controlEpoch
      && (row.status === 'accepted' || row.status === 'carried-forward'))
    return previous && current && previous.contentHash !== current.contentHash
      ? [{ artifactKey, previousHash: previous.contentHash, currentHash: current.contentHash }] : []
  })
  if (changedBaselineInputs.length > 0) baselineArtifact = null
  return JSON.stringify({
    schema: 'storyforge.text-adventure-repair-feedback', version: 1,
    targetTaskKey, authorRepairNote,
    source: review && changedBaselineInputs.length === 0 ? {
      artifactKey: review.artifactKey, artifactVersion: review.version,
      contentHash: review.contentHash, producerReceiptHash: review.producerReceiptHash,
      controlEpoch: review.controlEpoch,
    } : null,
    instruction: changedBaselineInputs.length > 0
      ? sfContextText(input.locale, "/source_323abe7961067ffe7f07d72f", '当前上游工件已改变，旧正文及基于旧正文的审查不能作为本次底稿。按当前冻结输入重新生成完整工件，并修复 lastTaskFailures 中本任务的协议错误；不得从历史版本恢复过期故事、角色或地点顺序。')
      : sfContextText(input.locale, "/source_24b9cbd328346201cf4511aa", 'blockingIssues 已按 repairTaskKeys 精确投影给 targetTaskKey；只修复当前任务实际拥有的字段和 lastTaskFailures 中同 taskKey 的协议错误。ownerArtifactKey 是对外聚合工件，repairTaskKeys 才是专业返修职责。baselineArtifact 是上一轮已验收的完整本任务工件。分场质量返修使用执行器声明的精确字段补丁协议，由规则层合并底稿；补丁协议错误仍继续提交补丁，只有正文体量、图结构、身份或结局覆盖等底稿结构错误才提交完整工件。两种模式都必须保持冻结 Brief、架构、稳定 key 与未受影响内容。'),
    ...(changedBaselineInputs.length > 0 ? { changedBaselineInputs } : {}),
    baselineArtifact: baselineArtifact == null ? null : {
      artifactKey: baselineArtifact.artifactKey,
      artifactVersion: baselineArtifact.version,
      controlEpoch: baselineArtifact.controlEpoch,
      contentHash: baselineArtifact.contentHash,
      payload: baselineArtifact.payload,
    },
    scores: changedBaselineInputs.length > 0 ? undefined : payload.scores,
    blockingIssues: changedBaselineInputs.length > 0 ? [] : blockingIssues,
    lastTaskFailures: [...taskFailures.values()].sort((left, right) => left.taskKey.localeCompare(right.taskKey)),
  })
}

export async function readProductProductionQualityFeedback(input: AssembleContextInput): Promise<string> {
  const { build } = await productionAndBuild(input)
  if (!build) throw new SfProjectCopyError("/source_ed1ddf7f2181fc907db71aa8", '[product-production-context] quality feedback 需要 productBuildId')
  const requested = new Set(input.productArtifactKeys ?? [])
  const artifacts = requested.size === 0 ? [] : (await db.productBuildArtifacts.where('buildId').equals(build.id!).toArray())
    .filter(row => requested.has(row.artifactKey))
    .map(row => ({ artifactKey: row.artifactKey, contentHash: row.contentHash, quality: JSON.parse(row.qualityJson) }))
  return JSON.stringify({
    schema: 'storyforge.product-production.quality-feedback', version: 1,
    buildNumber: build.buildNumber, qualityReportHash: build.qualityReportHash,
    qualityReport: JSON.parse(build.qualityReportJson), artifacts,
  })
}

/** Last rejected draft for this exact Build/task, never another product or a live world read. */
export async function readProductProductionRepairFeedback(input: AssembleContextInput): Promise<string> {
  const { scope, production, build } = await productionAndBuild(input)
  if (!build || !input.productProductionTaskKey) throw new SfProjectCopyError("/source_498d4b67818f3f1659f05b5d", '[product-production-context] 修复反馈需要 Build 与 task key')
  if (production.productType === 'character-interaction') {
    const automatic = await readChatOpeningAutomaticRepairFeedbackV1({scope, build, taskKey: input.productProductionTaskKey})
    if (automatic) return JSON.stringify(automatic)
  }
  if (production.productType !== 'text-open-world') {
    const failure = JSON.parse(build.failureJson)
    // A resolved sibling blocker is history, not this task's author input.
    // Keep its complete record without sending private drafts to another lane.
    const target = typeof failure.blockerKey === 'string' ? failure.blockerKey : failure.taskKey
    const resolution = target === input.productProductionTaskKey ? failure.resolution : null
    const authorRepairNote = typeof resolution?.note === 'string' ? resolution.note : null
    const authorDraftJson = resolution?.action === 'author-edit'
      && typeof resolution.authorDraftJson === 'string' ? resolution.authorDraftJson : null
    const runs = (await db.agentRuns.where('productBuildId').equals(build.id!).toArray())
      .filter(run => run.status === 'failed' && run.parentRelation === `task:${input.productProductionTaskKey}`)
      .sort((left, right) => right.updatedAt - left.updatedAt)
    if (!runs.length) return JSON.stringify({
      schema: 'storyforge.product-production.repair-feedback', version: 1,
      authorRepairNote, authorDraftJson, previous: null,
    })
    const snapshot = await readAgentRunV1(scope, runs[0].id!)
    const boundary = snapshot.contract.scope.productProduction
    if (!boundary || boundary.productBuildId !== build.id
      || boundary.taskKey !== input.productProductionTaskKey) {
      throw new SfProjectCopyError("/source_472bd939ca78279e2fa5b99b", '[product-production-context] 修复草稿与 Build/task 不一致')
    }
    const events = snapshot.events.filter(event => event.type === 'evidence.artifact.recorded'
      && event.payload.stepId === input.productProductionTaskKey
      && ['raw-response', 'tool-result'].includes(event.payload.artifactKind))
    const latestAttempt = Math.max(0, ...events.map(event => (
      event.type === 'evidence.artifact.recorded' ? event.payload.attempt ?? 0 : 0
    )))
    const evidence = []
    for (const event of events) {
      if (event.type !== 'evidence.artifact.recorded' || event.payload.attempt !== latestAttempt) continue
      evidence.push({
        kind: event.payload.artifactKind,
        contentHash: event.payload.contentHash,
        content: await readAgentRunArtifactExactV1({
          projectId: scope.projectId,
          artifactKind: event.payload.artifactKind,
          contentHash: event.payload.contentHash,
        }),
      })
    }
    return JSON.stringify({
      schema: 'storyforge.product-production.repair-feedback', version: 1,
      taskKey: input.productProductionTaskKey, authorRepairNote, authorDraftJson,
      previous: {
        runId: snapshot.run.id, contractHash: snapshot.run.contractHash,
        controlEpoch: boundary.controlEpoch, attempt: latestAttempt, evidence,
      },
    })
  }
  const failureState = (() => {
    try {
      const parsed: unknown = JSON.parse(build.failureJson)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, unknown> : {}
    } catch { return {} }
  })()
  // A normal first-pass task has no repair authority. Its registered optional
  // source must resolve to an empty packet instead of turning every fresh
  // production into a recovery-provenance failure.
  const failureTaskKey = typeof failureState.blockerKey === 'string'
    ? failureState.blockerKey
    : typeof failureState.taskKey === 'string' ? failureState.taskKey : null
  if (failureTaskKey == null || failureTaskKey !== input.productProductionTaskKey) {
    return JSON.stringify({
      schema: 'storyforge.product-production.repair-feedback', version: 1,
      authorRepairNote: null, authorDraftJson: null, previous: null,
    })
  }
  const validated = await validateProductProductionRecoveryDirectiveV1({
    scope,
    productProductionId: requiredId(input.productProductionId, 'productProductionId'),
    productBuildId: build.id!,
    productProductionTaskKey: input.productProductionTaskKey,
    expectedState: 'either',
    allowLegacyRetry: true,
  })
  const resolution = validated.resolution
  const authorRepairNote = typeof resolution?.note === 'string' ? resolution.note : null
  const authorDraftJson = resolution?.action === 'author-edit' && typeof resolution.authorDraftJson === 'string' ? resolution.authorDraftJson : null
  const empty = () => JSON.stringify({
    schema: 'storyforge.product-production.repair-feedback', version: 1,
    authorRepairNote, authorDraftJson, previous: null,
  })
  // Historical blockers created before provenance existed may still carry an
  // author note, but must never guess a prior Run by updatedAt.
  if (!validated.snapshot || validated.failedAttempt == null) return empty()
  const snapshot = validated.snapshot
  const boundary = snapshot.contract.scope.productProduction!
  const failedAttempt = validated.failedAttempt
  const events = snapshot.events.filter(event => event.type === 'evidence.artifact.recorded'
    && event.payload.stepId === input.productProductionTaskKey
    && event.payload.attempt === failedAttempt
    // source-snapshot includes the exact repair packet delivered to this Run.
    // Feeding it back would recursively nest feedback on every author retry.
    && ['raw-response', 'tool-result'].includes(event.payload.artifactKind))
  const evidence = []
  for (const event of events) {
    if (event.type !== 'evidence.artifact.recorded') continue
    evidence.push({ kind: event.payload.artifactKind, contentHash: event.payload.contentHash,
      content: await readAgentRunArtifactExactV1({ projectId: scope.projectId,
        artifactKind: event.payload.artifactKind, contentHash: event.payload.contentHash }) })
  }
  return JSON.stringify({ schema: 'storyforge.product-production.repair-feedback', version: 1,
    taskKey: input.productProductionTaskKey, authorRepairNote, authorDraftJson, previous: { runId: snapshot.run.id,
      contractHash: snapshot.run.contractHash, controlEpoch: boundary.controlEpoch, attempt: failedAttempt, evidence } })
}

export async function readProductProductionEvolutionBase(input: AssembleContextInput): Promise<string> {
  const { production, build } = await productionAndBuild(input)
  if (!build) throw new SfProjectCopyError("/source_a9bf668ac54793a11e98adc9", '[product-production-context] evolution base 需要 productBuildId')
  if (!['preview-ready', 'release-ready', 'released'].includes(build.status)) {
    throw new SfProjectCopyError("/source_f4247bb4829cd450bc67da38", '[product-production-context] evolution base 必须是冻结可玩 Build')
  }
  return JSON.stringify({
    schema: 'storyforge.product-production.evolution-base', version: 1,
    productionKey: production.productionKey, buildNumber: build.buildNumber,
    manifestHash: build.manifestHash, packageHash: build.packageHash, previewHash: build.previewHash,
    manifest: JSON.parse(build.manifestJson), compatibility: JSON.parse(build.compatibilityJson),
  })
}
