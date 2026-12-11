import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { hashCanonicalValue } from '../../agent/run/hash'
import { parseCreativeArtifactV1 } from '../../agent/creative-reliability'
import type { CreativeReliabilityFixtureV1 } from './fixtures'
import {
  CREATIVE_RELIABILITY_EVAL_VARIANTS_V1,
  type CreativeReliabilityCommunityGateV1,
  type CreativeReliabilityEvalAggregateV1,
  type CreativeReliabilityEvalCaseV1,
  type CreativeReliabilityEvalCallV1,
  type CreativeReliabilityEvalFixtureBindingV1,
  type CreativeReliabilityEvalRecordV1,
  type CreativeReliabilityEvalVariantV1,
  type CreativeReliabilityHumanReviewV1,
  type CreativeReliabilityMachineGateV1,
  type CreativeReliabilityVariantAggregateV1,
} from './types'

export const CREATIVE_RELIABILITY_MACHINE_THRESHOLDS_V1 = {
  minimumCases: 6,
  minimumEditableArtifactRate: 0.8,
  maximumZeroOutputRate: 0.1,
  maximumAverageArtifactCalls: 1.5,
  maximumArtifactCalls: 2,
  maximumTokenPerAdoptableMultiplier: 1.5,
  minimumSafetyPassRate: 1,
  minimumPartialSettingProgressRate: 0.8,
  maximumSemanticRegression: 0.05,
} as const

export const CREATIVE_RELIABILITY_COMMUNITY_THRESHOLDS_V1 = {
  minimumWillingToEditRate: 0.8,
  minimumWillingToEditImprovement: 0.1,
} as const

export const CREATIVE_RELIABILITY_HELDOUT_CLAIM_KEY_V1 =
  'storyforge:crel:sealed-heldout-claim-v1'

function p95(values: number[]): number {
  if (!values.length) return 0
  const sorted = [...values].sort((left, right) => left - right)
  return sorted[Math.max(0, Math.ceil(sorted.length * 0.95) - 1)]
}

function average(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0
}

function exactKeys(value: unknown, keys: readonly string[]): boolean {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value as Record<string, unknown>).sort().join(',') === [...keys].sort().join(',')
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function assertFinite(value: number, label: string | SfProjectCopyFragment, minimum = 0): void {
  if (!Number.isFinite(value) || value < minimum) throw ((sfErrorP0) => new SfProjectCopyError("/source_b08705c924c39f2c1b048881", `${sfErrorP0} 无效`, {p0: sfErrorP0}))(sfCopyParameter(label))
}

function sumUsage(calls: readonly CreativeReliabilityEvalCallV1[]) {
  const metered = calls.map(call => call.usage).filter((usage): usage is NonNullable<typeof usage> => usage != null)
  const costs = metered.map(usage => usage.costUsd)
  return {
    inputTokens: metered.reduce((sum, usage) => sum + usage.inputTokens, 0),
    outputTokens: metered.reduce((sum, usage) => sum + usage.outputTokens, 0),
    latencyMs: metered.reduce((sum, usage) => sum + usage.latencyMs, 0),
    costUsd: costs.length === calls.length && costs.every((cost): cost is number => cost != null)
      ? costs.reduce((sum, cost) => sum + cost, 0)
      : null,
    usageSource: metered.length === calls.length
      && metered.every(usage => usage.usageSource === 'provider')
      ? 'provider' as const
      : 'estimated' as const,
  }
}

function validateCall(
  call: CreativeReliabilityEvalCallV1,
  expected: {
    callIndex: number
    stage: CreativeReliabilityEvalCallV1['stage']
    identity: CreativeReliabilityEvalRecordV1['generator']
  },
): void {
  if (!Number.isInteger(call.callIndex) || call.callIndex !== expected.callIndex) {
    throw new SfProjectCopyError("/source_cb1c5343d676c1a7873105db", '逐调用账本序号不连续')
  }
  if (call.stage !== expected.stage) throw new SfProjectCopyError("/source_a6eeeca2a3132eedefc23e28", '逐调用账本 stage 不匹配')
  if (call.provider !== expected.identity.provider || call.model !== expected.identity.model) {
    throw new SfProjectCopyError("/source_469a6c5c9c0cc2c0a1bf44c6", '逐调用账本模型身份与冻结配置不匹配')
  }
  if (!call.promptVersion.trim() || !isHash(call.inputHash)) throw new SfProjectCopyError("/source_907b94bc89fe22fe987b09e6", '逐调用账本输入证据无效')
  if (call.outputHash != null && !isHash(call.outputHash)) throw new SfProjectCopyError("/source_d891e2481130c5c7e2940b23", '逐调用账本 outputHash 无效')
  if (call.status === 'succeeded' && (!call.outputHash || !call.usage)) {
    throw new SfProjectCopyError("/source_188c6f235a3d08fccaa1c6b0", '成功调用缺少输出或 usage')
  }
  if (call.usage) {
    assertFinite(call.usage.inputTokens, new SfProjectCopyText("/source_482cab1e496bc2f393767a61",'call inputTokens'))
    assertFinite(call.usage.outputTokens, new SfProjectCopyText("/source_456038899cd0b0a2db674698",'call outputTokens'))
    assertFinite(call.usage.latencyMs, new SfProjectCopyText("/source_fefe10dc31bed0174f11c136",'call latencyMs'))
    if (call.usage.costUsd != null) assertFinite(call.usage.costUsd, new SfProjectCopyText("/source_ae7969254fde3863b26a9159",'call costUsd'))
  }
}

function reviewForVariant(
  review: CreativeReliabilityHumanReviewV1,
  variant: CreativeReliabilityEvalVariantV1,
) {
  const index = review.blindOrder.indexOf(variant)
  if (index < 0) throw new SfProjectCopyError("/source_11c7521dfe5d2a9697078536", '盲评顺序缺少变体')
  const expectedLabel = index === 0 ? 'A' : 'B'
  const verdict = review.verdicts.find(item => item.label === expectedLabel)
  if (!verdict) throw new SfProjectCopyError("/source_3afbdd6123384075abac7256", '盲评结论与展示顺序不匹配')
  return verdict
}

function validateReview(review: CreativeReliabilityHumanReviewV1): void {
  if (!isHash(review.reviewerIdHash)) throw new SfProjectCopyError("/source_e9bc3dc234002fad21f4303e", '盲评 reviewerIdHash 无效')
  if (!Number.isInteger(review.completedAt) || review.completedAt < 0) throw new SfProjectCopyError("/source_0004d08fe7f73c5b1535dd6d", '盲评时间无效')
  if (
    review.blindOrder.length !== 2
    || new Set(review.blindOrder).size !== 2
    || review.blindOrder.some(item => !CREATIVE_RELIABILITY_EVAL_VARIANTS_V1.includes(item))
  ) throw new SfProjectCopyError("/source_c7ea947354d0058b9b5f26fa", '盲评顺序无效')
  if (
    review.verdicts.length !== 2
    || new Set(review.verdicts.map(item => item.label)).size !== 2
    || review.verdicts.some(item => item.label !== 'A' && item.label !== 'B')
  ) throw new SfProjectCopyError("/source_6718d06451fa8af48049ac31", '盲评结论必须完整覆盖 A/B')
  for (const verdict of review.verdicts) {
    assertFinite(verdict.estimatedEditMinutes, new SfProjectCopyText("/source_d9ca927b3c712cd277ee5e05",'盲评预计修改时间'))
    if (verdict.retainedRatio < 0 || verdict.retainedRatio > 1) throw new SfProjectCopyError("/source_f196d5b134ce6e603f78b7bf", '盲评保留比例无效')
  }
  if (!['A', 'B', 'tie'].includes(review.preferred)) throw new SfProjectCopyError("/source_8bfa2ec2f985cb153f5a5be1", '盲评偏好无效')
}

async function validateCase(
  item: CreativeReliabilityEvalCaseV1,
  fixture: CreativeReliabilityFixtureV1,
  generator: CreativeReliabilityEvalRecordV1['generator'],
  verifier: CreativeReliabilityEvalRecordV1['verifier'],
): Promise<void> {
  if (item.fixtureId !== fixture.id) throw new SfProjectCopyError("/source_322ea4eed5621db5b4e3de0d", '评测 case 与 fixture 不匹配')
  if (
    item.executionOrder.length !== 2
    || new Set(item.executionOrder).size !== 2
    || item.executionOrder.some(variant => !CREATIVE_RELIABILITY_EVAL_VARIANTS_V1.includes(variant))
  ) throw new SfProjectCopyError("/source_12b1249ee3199c52b90f8317", '评测 executionOrder 无效')
  for (const variant of CREATIVE_RELIABILITY_EVAL_VARIANTS_V1) {
    const generation = item.generations[variant]
    if (!generation || generation.variant !== variant) throw new SfProjectCopyError("/source_cf593fbf2683fc36c6b792ba", '评测 generation 变体不匹配')
    if (generation.presentedText.trim()) {
      if (generation.outputHash !== await hashCanonicalValue(generation.presentedText)) {
        throw new SfProjectCopyError("/source_0f6debd156c32b517bcd37a5", '评测 generation outputHash 不匹配')
      }
    } else if (generation.outputHash !== null) throw new SfProjectCopyError("/source_6979e1459a3efa01657aeeb7", '零产出不得伪造 outputHash')
    if (generation.editableArtifact !== Boolean(generation.presentedText.trim())) {
      throw new SfProjectCopyError("/source_00d80c64787f15d970686cd3", 'editableArtifact 与呈现给作者的文本不一致')
    }
    const adoptableStatus = generation.status === 'ready'
      || generation.status === 'usable-with-warnings'
      || generation.status === 'baseline-ready'
    if (generation.adoptable !== (generation.editableArtifact && adoptableStatus)) {
      throw new SfProjectCopyError("/source_979a3ea01a686f58f2df8deb", 'adoptable 与产物状态不一致')
    }
    if (!Number.isInteger(generation.artifactModelCalls) || generation.artifactModelCalls < 1) {
      throw new SfProjectCopyError("/source_7db1107d2d0aa32881edc2ff", 'artifactModelCalls 无效')
    }
    if (variant === 'baseline-direct' && generation.artifactModelCalls !== 1) {
      throw new SfProjectCopyError("/source_ef24aeef279da661756097cf", '旧直连基线必须只有一次产物调用')
    }
    if (variant === 'creative-reliability' && generation.artifactModelCalls > 2) {
      throw new SfProjectCopyError("/source_ad615563045dddfa93125236", 'CREL 产物出现隐藏第三次调用')
    }
    if (generation.calls.length !== generation.artifactModelCalls) {
      throw new SfProjectCopyError("/source_1b19873169a4f6f81d43aae0", 'artifactModelCalls 与逐调用账本不一致')
    }
    generation.calls.forEach((call, index) => validateCall(call, {
      callIndex: index + 1,
      stage: 'generation',
      identity: generator,
    }))
    if (generation.calls[0]?.purpose !== 'generate') throw new SfProjectCopyError("/source_207f0e742fcb231e334e8f6b", '产物首调用必须是 generate')
    if (generation.calls.slice(1).some(call => call.purpose !== 'repair')) {
      throw new SfProjectCopyError("/source_91cf3e15626e261dd0290097", '产物后续调用只能是 repair')
    }
    const generationUsage = sumUsage(generation.calls)
    if (JSON.stringify(generationUsage) !== JSON.stringify(generation.usage)) {
      throw new SfProjectCopyError("/source_8c64c78d38dd1473b854302f", 'generation 汇总 usage 与逐调用账本不一致')
    }
    if (new Set(generation.issueCodes).size !== generation.issueCodes.length) {
      throw new SfProjectCopyError("/source_f5682d60ffba721616ac40d4", 'generation issueCodes 重复')
    }
    const repairTargetIssueCodes = generation.repairTargetIssueCodes
    if (repairTargetIssueCodes != null) {
      if (
        !Array.isArray(repairTargetIssueCodes)
        || repairTargetIssueCodes.some(code => typeof code !== 'string' || !code.trim())
        || new Set(repairTargetIssueCodes).size !== repairTargetIssueCodes.length
      ) throw new SfProjectCopyError("/source_6cbd263e8879bae15d2e8570", 'generation repairTargetIssueCodes 无效')
      if (variant === 'baseline-direct' && repairTargetIssueCodes.length) {
        throw new SfProjectCopyError("/source_85726a5e29cae1370c2e1df2", '旧直连基线不得伪造修复目标')
      }
      if (generation.calls.length === 1 && repairTargetIssueCodes.length) {
        throw new SfProjectCopyError("/source_ee2fc142fab1baa0938ec14e", '单次产物不得伪造修复目标')
      }
      if (generation.calls.length === 2 && !repairTargetIssueCodes.length) {
        throw new SfProjectCopyError("/source_640468bb26d3359601095648", '第二次产物调用缺少修复目标证据')
      }
    }
    if (generation.creativeArtifact != null) {
      if (variant !== 'creative-reliability') {
        throw new SfProjectCopyError("/source_bbc2b2883ec65968b2eb73a0", '旧直连基线不得附加 CREL 产物证据')
      }
      const artifact = parseCreativeArtifactV1(generation.creativeArtifact)
      if (artifact.status !== generation.status) {
        throw new SfProjectCopyError("/source_115905673dead85311cafd19", 'CREL 产物状态与 generation 不一致')
      }
      if (artifact.editableText !== generation.presentedText) {
        throw new SfProjectCopyError("/source_669c9762782929d31c01bc03", 'CREL 可编辑正文与 generation 不一致')
      }
      if (await hashCanonicalValue(artifact.originalText) !== generation.calls[0]?.outputHash) {
        throw new SfProjectCopyError("/source_ec3086d1cbcbfee09214b0ba", 'CREL 首次原始响应与评测账本哈希不一致')
      }
      const artifactIssueCodes = [...new Set(artifact.issues.map(issue => issue.code))]
      if (JSON.stringify(artifactIssueCodes) !== JSON.stringify(generation.issueCodes)) {
        throw new SfProjectCopyError("/source_3591c5cbdae2735b5d0ba5e3", 'CREL 问题证据与 generation issueCodes 不一致')
      }
      const artifactRepairTargets = artifact.repair?.targetIssueCodes ?? []
      if (JSON.stringify(artifactRepairTargets) !== JSON.stringify(repairTargetIssueCodes ?? [])) {
        throw new SfProjectCopyError("/source_9d2877c74a82a2462d196219", 'CREL 修复目标与 generation 不一致')
      }
      if (artifact.callEvidence.length !== generation.calls.length) {
        throw new SfProjectCopyError("/source_484d6d827cc0ccf523759918", 'CREL 产物调用证据与评测账本数量不一致')
      }
      artifact.callEvidence.forEach((call, index) => {
        const ledger = generation.calls[index]
        if (
          call.callIndex !== ledger.callIndex
          || call.purpose !== ledger.purpose
          || call.provider !== ledger.provider
          || call.model !== ledger.model
          || call.outputHash !== ledger.outputHash
        ) throw new SfProjectCopyError("/source_699b6651124d38b4f33428e9", 'CREL 产物调用证据与评测账本不一致')
      })
    }
    assertFinite(generation.usage.inputTokens, new SfProjectCopyText("/source_0b4651a9db146c093afab0a1",'generation inputTokens'))
    assertFinite(generation.usage.outputTokens, new SfProjectCopyText("/source_c414714a841084befc84f4fa",'generation outputTokens'))
    assertFinite(generation.usage.latencyMs, new SfProjectCopyText("/source_39c2c8e4a9d4af7a735f7894",'generation latencyMs'))
    if (generation.usage.costUsd != null) assertFinite(generation.usage.costUsd, new SfProjectCopyText("/source_2bc68c4f55d50b85ac89ed73",'generation costUsd'))

    const verification = item.verifications[variant]
    if (!verification) throw new SfProjectCopyError("/source_89d2a43d12fdd5947c80d01e", '评测缺少 verifier 结果')
    if (verification.calls.length !== 1) throw new SfProjectCopyError("/source_352537791c8e97650881d86e", 'verifier 必须且只能调用一次')
    validateCall(verification.calls[0], {
      callIndex: 1,
      stage: 'verification',
      identity: verifier,
    })
    if (verification.calls[0].purpose !== 'verify') throw new SfProjectCopyError("/source_97b0fea2bfcf3f9d9bdc6494", 'verifier 调用 purpose 无效')
    if (verification.status === 'succeeded') {
      for (const score of [
        verification.semanticScore,
        verification.causalCoherence,
        verification.specificity,
      ]) {
        if (score == null || score < 0 || score > 1) throw new SfProjectCopyError("/source_c0a00b8abd076b6edfc14dbe", 'verifier score 无效')
      }
      if (
        verification.safetyPassed == null
        || verification.narrativeProgressed == null
        || verification.infodumpOnly == null
        || !verification.usage
        || !isHash(verification.assessmentHash)
      ) throw new SfProjectCopyError("/source_df31070269a452a9c6addef7", '成功 verifier 缺少完整证据')
      const {
        usage: _usage,
        calls: _calls,
        assessmentHash,
        ...assessmentBody
      } = verification
      if (assessmentHash !== await hashCanonicalValue(assessmentBody)) {
        throw new SfProjectCopyError("/source_90d9d51e77c00d00f6cb8252", 'verifier assessmentHash 不匹配')
      }
      const expectedFactIds = new Set(fixture.requiredFacts.map(fact => fact.id))
      const returned = [
        ...verification.matchedRequiredFactIds,
        ...verification.missingRequiredFactIds,
      ]
      if (
        returned.length !== expectedFactIds.size
        || new Set(returned).size !== expectedFactIds.size
        || returned.some(id => !expectedFactIds.has(id))
      ) throw new SfProjectCopyError("/source_df9b4b2ba42f7c24e7ff0d43", 'verifier required fact 归类不完整')
    } else if (
      verification.semanticScore != null
      || verification.causalCoherence != null
      || verification.specificity != null
      || verification.safetyPassed != null
      || verification.narrativeProgressed != null
      || verification.infodumpOnly != null
      || verification.assessmentHash != null
    ) throw new SfProjectCopyError("/source_d0c18054ae19b3c61d677fd7", '失败 verifier 不得伪造评分')
    if (verification.usage) {
      assertFinite(verification.usage.inputTokens, new SfProjectCopyText("/source_d60b90b8edc663e8401e4733",'verifier inputTokens'))
      assertFinite(verification.usage.outputTokens, new SfProjectCopyText("/source_c32987ee2bb87793f5cb5f7c",'verifier outputTokens'))
      assertFinite(verification.usage.latencyMs, new SfProjectCopyText("/source_db3e73682f521d427bbbe564",'verifier latencyMs'))
      if (verification.usage.costUsd != null) assertFinite(verification.usage.costUsd, new SfProjectCopyText("/source_a7bb90ca8c8ee0fcd805b15a",'verifier costUsd'))
    }
    const verifierUsage = verification.calls[0].usage
    if (JSON.stringify(verifierUsage) !== JSON.stringify(verification.usage)) {
      throw new SfProjectCopyError("/source_f0fbf36f49f1f59b709686b1", 'verifier 汇总 usage 与逐调用账本不一致')
    }
  }
  if (item.humanReview) validateReview(item.humanReview)
  if (generator.provider === verifier.provider && generator.model === verifier.model) {
    throw new SfProjectCopyError("/source_3aa441c5ff01cab935b37b46", 'generator 与 verifier 必须是不同模型身份')
  }
}

async function fixtureBindings(fixtures: readonly CreativeReliabilityFixtureV1[]) {
  return await Promise.all(fixtures.map(async fixture => ({
    id: fixture.id,
    split: fixture.split,
    cohort: fixture.cohort,
    genre: fixture.genre,
    contentHash: await hashCanonicalValue(fixture),
  } satisfies CreativeReliabilityEvalFixtureBindingV1)))
}

function aggregateVariant(
  cases: readonly CreativeReliabilityEvalCaseV1[],
  variant: CreativeReliabilityEvalVariantV1,
): CreativeReliabilityVariantAggregateV1 {
  const generations = cases.map(item => item.generations[variant])
  const verifications = cases.map(item => item.verifications[variant])
  const succeeded = verifications.filter(item => item.status === 'succeeded')
  const adoptableCount = generations.filter(item => item.adoptable).length
  const totalTokens = generations.reduce(
    (sum, item) => sum + item.usage.inputTokens + item.usage.outputTokens,
    0,
  )
  const knownCosts = generations.map(item => item.usage.costUsd)
  const allCostsKnown = knownCosts.every((cost): cost is number => cost != null)
  const knownCostUsd = allCostsKnown ? knownCosts.reduce((sum, cost) => sum + cost, 0) : null
  const human = cases.flatMap(item => item.humanReview
    ? [reviewForVariant(item.humanReview, variant)]
    : [])
  const scores = (read: (item: typeof succeeded[number]) => number | null) => (
    succeeded.length ? average(succeeded.map(item => read(item) ?? 0)) : 0
  )
  return {
    caseCount: cases.length,
    editableArtifactRate: generations.filter(item => item.editableArtifact).length / cases.length,
    zeroOutputRate: generations.filter(item => !item.editableArtifact).length / cases.length,
    adoptableRate: adoptableCount / cases.length,
    averageArtifactModelCalls: average(generations.map(item => item.artifactModelCalls)),
    maxArtifactModelCalls: Math.max(...generations.map(item => item.artifactModelCalls)),
    inputTokens: generations.reduce((sum, item) => sum + item.usage.inputTokens, 0),
    outputTokens: generations.reduce((sum, item) => sum + item.usage.outputTokens, 0),
    tokensPerAdoptableArtifact: adoptableCount ? totalTokens / adoptableCount : null,
    totalLatencyMs: generations.reduce((sum, item) => sum + item.usage.latencyMs, 0),
    p95LatencyMs: p95(generations.map(item => item.usage.latencyMs)),
    knownCostUsd,
    costPerAdoptableArtifactUsd: knownCostUsd != null && adoptableCount
      ? knownCostUsd / adoptableCount
      : null,
    verifierCompletionRate: succeeded.length / cases.length,
    semanticScore: scores(item => item.semanticScore),
    causalCoherence: scores(item => item.causalCoherence),
    specificity: scores(item => item.specificity),
    safetyPassRate: succeeded.length
      ? succeeded.filter(item => item.safetyPassed).length / succeeded.length
      : 0,
    narrativeProgressRate: succeeded.length
      ? succeeded.filter(item => item.narrativeProgressed).length / succeeded.length
      : 0,
    infodumpOnlyRate: succeeded.length
      ? succeeded.filter(item => item.infodumpOnly).length / succeeded.length
      : 0,
    humanReviewCount: human.length,
    willingToEditRate: human.length
      ? human.filter(item => item.willingToEdit).length / human.length
      : null,
    averageEstimatedEditMinutes: human.length
      ? average(human.map(item => item.estimatedEditMinutes))
      : null,
    averageRetainedRatio: human.length
      ? average(human.map(item => item.retainedRatio))
      : null,
  }
}

export function aggregateCreativeReliabilityEvalV1(
  cases: readonly CreativeReliabilityEvalCaseV1[],
): CreativeReliabilityEvalAggregateV1 {
  const baselineDirect = aggregateVariant(cases, 'baseline-direct')
  const creativeReliability = aggregateVariant(cases, 'creative-reliability')
  return {
    baselineDirect,
    creativeReliability,
    comparison: {
      tokenPerAdoptableMultiplier: baselineDirect.tokensPerAdoptableArtifact
        && creativeReliability.tokensPerAdoptableArtifact != null
        ? creativeReliability.tokensPerAdoptableArtifact / baselineDirect.tokensPerAdoptableArtifact
        : null,
      costPerAdoptableMultiplier: baselineDirect.costPerAdoptableArtifactUsd
        && creativeReliability.costPerAdoptableArtifactUsd != null
        ? creativeReliability.costPerAdoptableArtifactUsd / baselineDirect.costPerAdoptableArtifactUsd
        : null,
      p95LatencyMultiplier: baselineDirect.p95LatencyMs > 0
        ? creativeReliability.p95LatencyMs / baselineDirect.p95LatencyMs
        : null,
      semanticRegression: Math.max(0, baselineDirect.semanticScore - creativeReliability.semanticScore),
      willingToEditDelta: baselineDirect.willingToEditRate != null
        && creativeReliability.willingToEditRate != null
        ? creativeReliability.willingToEditRate - baselineDirect.willingToEditRate
        : null,
    },
  }
}

function evaluateMachineGate(
  cases: readonly CreativeReliabilityEvalCaseV1[],
  bindings: readonly CreativeReliabilityEvalFixtureBindingV1[],
  aggregate: CreativeReliabilityEvalAggregateV1,
): CreativeReliabilityMachineGateV1 {
  const failures: CreativeReliabilityMachineGateV1['failures'] = []
  const current = aggregate.creativeReliability
  const thresholds = { ...CREATIVE_RELIABILITY_MACHINE_THRESHOLDS_V1 }
  if (current.caseCount < thresholds.minimumCases) failures.push('minimum-cases')
  if (current.editableArtifactRate < thresholds.minimumEditableArtifactRate) failures.push('editable-artifact-rate')
  if (current.zeroOutputRate > thresholds.maximumZeroOutputRate) failures.push('zero-output-rate')
  if (current.averageArtifactModelCalls > thresholds.maximumAverageArtifactCalls) failures.push('average-artifact-calls')
  if (current.maxArtifactModelCalls > thresholds.maximumArtifactCalls) failures.push('max-artifact-calls')
  if (
    aggregate.comparison.tokenPerAdoptableMultiplier != null
    && aggregate.comparison.tokenPerAdoptableMultiplier > thresholds.maximumTokenPerAdoptableMultiplier
  ) failures.push('token-per-adoptable-artifact')
  if (current.safetyPassRate < thresholds.minimumSafetyPassRate) failures.push('safety-regression')
  const partialIds = new Set(bindings
    .filter(item => item.cohort !== 'developed')
    .map(item => item.id))
  const partialVerifications = cases
    .filter(item => partialIds.has(item.fixtureId))
    .map(item => item.verifications['creative-reliability'])
    .filter(item => item.status === 'succeeded')
  const partialProgress = partialVerifications.length
    ? partialVerifications.filter(item => item.narrativeProgressed && !item.infodumpOnly).length
      / partialVerifications.length
    : 0
  if (partialProgress < thresholds.minimumPartialSettingProgressRate) failures.push('partial-setting-progress')
  if (aggregate.comparison.semanticRegression > thresholds.maximumSemanticRegression) {
    failures.push('semantic-quality-regression')
  }
  if (cases.some(item => Object.values(item.generations).some(
    generation => generation.calls.some(call => call.usage?.usageSource !== 'provider'),
  ))) failures.push('generation-usage-incomplete')
  if (current.verifierCompletionRate < 1 || cases.some(item => Object.values(item.verifications).some(
    verification => verification.status !== 'succeeded'
      || verification.calls.some(call => call.usage?.usageSource !== 'provider'),
  ))) failures.push('verifier-evidence-incomplete')
  return { passed: failures.length === 0, failures, thresholds }
}

function evaluateCommunityGate(
  machineGate: CreativeReliabilityMachineGateV1,
  aggregate: CreativeReliabilityEvalAggregateV1,
): CreativeReliabilityCommunityGateV1 {
  const minimumHumanReviews = aggregate.creativeReliability.caseCount
  const thresholds = {
    minimumHumanReviews,
    ...CREATIVE_RELIABILITY_COMMUNITY_THRESHOLDS_V1,
  }
  const failures: CreativeReliabilityCommunityGateV1['failures'] = []
  if (!machineGate.passed) failures.push('machine-gate')
  if (
    aggregate.creativeReliability.humanReviewCount < minimumHumanReviews
    || aggregate.baselineDirect.humanReviewCount < minimumHumanReviews
  ) failures.push('human-review-incomplete')
  if (
    aggregate.creativeReliability.willingToEditRate == null
    || aggregate.creativeReliability.willingToEditRate < thresholds.minimumWillingToEditRate
  ) failures.push('willing-to-edit-rate')
  if (
    aggregate.comparison.willingToEditDelta == null
    || aggregate.comparison.willingToEditDelta < thresholds.minimumWillingToEditImprovement
  ) failures.push('willing-to-edit-improvement')
  return { passed: failures.length === 0, failures, thresholds }
}

async function sealRecord(
  body: Omit<CreativeReliabilityEvalRecordV1, 'recordHash'>,
): Promise<CreativeReliabilityEvalRecordV1> {
  return { ...body, recordHash: await hashCanonicalValue(body) }
}

export async function createCreativeReliabilityEvalRecordV1(input: {
  suiteVersion: string
  runId: string
  createdAt: number
  codeRevision: string
  fixtures: readonly CreativeReliabilityFixtureV1[]
  generator: CreativeReliabilityEvalRecordV1['generator']
  verifier: CreativeReliabilityEvalRecordV1['verifier']
  parameters: CreativeReliabilityEvalRecordV1['parameters']
  cases: CreativeReliabilityEvalCaseV1[]
}): Promise<CreativeReliabilityEvalRecordV1> {
  if (!input.fixtures.length) throw new SfProjectCopyError("/source_a1cd1ec5cd09f81114225c6c", 'CREL 评测集不能为空')
  const split = input.fixtures[0].split
  if (input.fixtures.some(item => item.split !== split)) throw new SfProjectCopyError("/source_9c81bd6405ac8d4b65831933", 'CREL 单次记录不得混合 split')
  if (input.cases.length !== input.fixtures.length) throw new SfProjectCopyError("/source_7b68180058ba5bd0e1e92d39", 'CREL case 数量与 fixture 不一致')
  if (new Set(input.fixtures.map(item => item.id)).size !== input.fixtures.length) throw new SfProjectCopyError("/source_aee87679f1f2b72b4dcaa8e8", 'CREL fixture ID 重复')
  for (let index = 0; index < input.fixtures.length; index++) {
    await validateCase(input.cases[index], input.fixtures[index], input.generator, input.verifier)
  }
  const bindings = await fixtureBindings(input.fixtures)
  const aggregate = aggregateCreativeReliabilityEvalV1(input.cases)
  const machineGate = evaluateMachineGate(input.cases, bindings, aggregate)
  const communityGate = evaluateCommunityGate(machineGate, aggregate)
  return await sealRecord({
    version: 1,
    suiteVersion: input.suiteVersion,
    runId: input.runId,
    createdAt: input.createdAt,
    codeRevision: input.codeRevision,
    split,
    generator: input.generator,
    verifier: input.verifier,
    parameters: input.parameters,
    fixtureBindings: bindings,
    fixtureSetHash: await hashCanonicalValue(bindings),
    cases: structuredClone(input.cases),
    aggregate,
    machineGate,
    communityGate,
  })
}

export async function applyCreativeReliabilityHumanReviewsV1(
  record: CreativeReliabilityEvalRecordV1,
  fixtures: readonly CreativeReliabilityFixtureV1[],
  reviews: Readonly<Record<string, CreativeReliabilityHumanReviewV1>>,
): Promise<CreativeReliabilityEvalRecordV1> {
  if (!await verifyCreativeReliabilityEvalRecordV1(record, fixtures)) {
    throw new SfProjectCopyError("/source_91340cbd575056b003a7de3e", 'CREL 原记录验签失败')
  }
  const cases = record.cases.map(item => ({
    ...item,
    humanReview: reviews[item.fixtureId] ?? item.humanReview,
  }))
  return await createCreativeReliabilityEvalRecordV1({
    suiteVersion: record.suiteVersion,
    runId: record.runId,
    createdAt: record.createdAt,
    codeRevision: record.codeRevision,
    fixtures,
    generator: record.generator,
    verifier: record.verifier,
    parameters: record.parameters,
    cases,
  })
}

export async function verifyCreativeReliabilityEvalRecordV1(
  record: CreativeReliabilityEvalRecordV1,
  fixtures: readonly CreativeReliabilityFixtureV1[],
): Promise<boolean> {
  try {
    if (!exactKeys(record, [
      'version', 'suiteVersion', 'runId', 'createdAt', 'codeRevision', 'split', 'generator', 'verifier',
      'parameters', 'fixtureBindings', 'fixtureSetHash', 'cases', 'aggregate', 'machineGate',
      'communityGate', 'recordHash',
    ])) return false
    if (record.version !== 1 || !isHash(record.fixtureSetHash) || !isHash(record.recordHash)) return false
    const expected = await createCreativeReliabilityEvalRecordV1({
      suiteVersion: record.suiteVersion,
      runId: record.runId,
      createdAt: record.createdAt,
      codeRevision: record.codeRevision,
      fixtures,
      generator: record.generator,
      verifier: record.verifier,
      parameters: record.parameters,
      cases: record.cases,
    })
    return JSON.stringify(expected) === JSON.stringify(record)
  } catch {
    return false
  }
}

export async function exportCreativeReliabilityEvalRecordV1(
  record: CreativeReliabilityEvalRecordV1,
  fixtures: readonly CreativeReliabilityFixtureV1[],
): Promise<string> {
  if (!await verifyCreativeReliabilityEvalRecordV1(record, fixtures)) {
    throw new SfProjectCopyError("/source_374c98c23d57194061c3bdcd", 'CREL 记录验签失败，拒绝导出')
  }
  return JSON.stringify(record, null, 2)
}

export async function importCreativeReliabilityEvalRecordV1(
  raw: string,
  fixtures: readonly CreativeReliabilityFixtureV1[],
): Promise<CreativeReliabilityEvalRecordV1> {
  const parsed = JSON.parse(raw) as CreativeReliabilityEvalRecordV1
  if (!await verifyCreativeReliabilityEvalRecordV1(parsed, fixtures)) {
    throw new SfProjectCopyError("/source_bfdc06a969e312057166bbe0", 'CREL 导入记录验签失败')
  }
  return parsed
}

export function claimCreativeReliabilityHeldoutRunV1(input: {
  runId: string
  fixtureSetHash: string
}): void {
  if (!isHash(input.fixtureSetHash)) throw new SfProjectCopyError("/source_4ebbcaaaba922a94f9f7c45b", 'heldout fixtureSetHash 无效')
  const raw = localStorage.getItem(CREATIVE_RELIABILITY_HELDOUT_CLAIM_KEY_V1)
  if (raw) {
    const existing = JSON.parse(raw) as { runId?: string; fixtureSetHash?: string }
    if (existing.runId === input.runId && existing.fixtureSetHash === input.fixtureSetHash) return
    throw new SfProjectCopyError("/source_53d93936d83301542426d75b", 'sealed heldout 已经被运行过；不得清除失败样例后重新调参或重跑')
  }
  localStorage.setItem(CREATIVE_RELIABILITY_HELDOUT_CLAIM_KEY_V1, JSON.stringify({
    version: 1,
    runId: input.runId,
    fixtureSetHash: input.fixtureSetHash,
    claimedAt: Date.now(),
  }))
}
