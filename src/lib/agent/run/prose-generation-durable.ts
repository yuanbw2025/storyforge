import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { captureProjectCopyParameter as copyArgument } from '../../../i18n/project-copy-value'
import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie, { type Table, type Transaction } from 'dexie'
import { parseProseInstructionLanguageV1, ProseInstructionErrorV1 } from '../../../i18n/prose-authoring-source'
import { MULTILINGUAL_PROSE_BOUNDARY_V1 } from '../information-boundary-language'
import { db } from '../../db/schema'
import { observeDuplicatedProseFrameV1 } from '../../prose/provider-frame-observation'
import { normalizeProseForEditorV1, plainTextToHtml } from '../../utils/html'
import { adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import type { AdoptResult } from '../../registry/types'
import { hashChapterText, normalizeChapterText, sha256Text, CHAPTER_TEXT_NORMALIZATION_VERSION } from '../../ai/chapter-memory/text-normalization'
import type { AgentConversation, AgentEvent, Chapter, ChatMessage, WorkspaceScope } from '../../types'
import type {
  AgentRunFormalAIEntryBindingV1,
  ContextManifestV1,
  ContextManifestV2,
  ContextManifestV3,
  VerificationReceiptV1,
} from '../../types/agent-run'
import type { AssembleContextResult } from '../../registry/types'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  readVerifiedAgentRunInTransactionV1,
  appendPrivilegedAgentRunEventInTransactionV1,
  appendAgentRunEventWithSettlementInTransactionV1,
  withAgentRunMutationLockV1,
  agentRunScopeTransactionTablesV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { parseAgentRunEventV1 } from './event-schema'
import { createVerificationReceiptV1 } from './verification-receipt'
import { canonicalStringify, hashCanonicalValue } from './hash'
import type { TokenUsage } from '../../ai/logger'
import { createContextManifestFromAssemblyV1, createContextManifestV2FromV1 } from './context-manifest'
import {
  assertRecordInScope,
  readOwnedRows,
  scopeTransactionTables,
  stampNewRecord,
} from '../../workspace/scope'
import {
  buildChapterInformationBoundaryV1,
  validateProseInformationBoundaryV1,
} from '../information-boundary'
import {
  verifyProseSemanticReviewArtifactV1,
  verifyProseSemanticRevisionArtifactV1,
  type ProseSemanticReviewArtifactV1,
  type ProseSemanticRevisionArtifactV1,
} from '../prose-semantic-review'
import { AgentTeamBudgetTracker, type AgentTeamBudgetEvidence } from '../team-budget'
import {
  assertAgentSkillExecutionBindingV1,
  assertAgentSkillExecutionBindingIntegrityV2,
  createAgentSkillExecutionBindingV1,
  createAgentSkillExecutionBindingV2,
} from '../execution-binding'
import { getAgentSkillV1, resolveAgentSkillContextSourceKeysV1 } from '../skill-registry'
import type {
  AgentRunContractV2,
  AgentRunContractV3,
  AgentRunStepExecutionBindingV2,
  AgentRunRecord,
  AgentSkillExecutionBindingV1,
  AgentSkillExecutionBindingV2,
} from '../../types/agent-run'
import {
  assertWorkspaceContentRevisionFreshV1,
  contentRevisionTableSpecsV1,
  parseWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../../authoring/content-revision'
import {
  assertFormalAIEntrySnapshotIntegrityV1,
  freezeFormalAIEntryBindingV1,
} from '../formal-ai-entry'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
  readContextGatewayManifestV3ForAttemptV1,
  verifyContextGatewayCandidateEvidenceV1,
  type ContextGatewayPreflightEvidenceV1,
} from '../../context-gateway/attempt-evidence'
import type { ContextGatewayExecutionV1 } from '../../context-gateway/execution'
import { assertContextGatewayCandidateAdoptableV1 } from '../../context-gateway/execution'
import { proseGatewayExecutionFromAssemblyV1 } from '../../prose/gateway-context'
import { proseRenderedRequestV1 } from '../../prose/request-evidence'
import type { AIRequestSettingsV1, AIRequestEvidenceV2, ChatResult, PublicAIResponseV2, readPreparedRequestFrameV2, readPreparedNativeRequestRefV2 } from '../../ai/client'
import type { ContextMaterialAllocationV2, TaskLengthPlanV1, ExplicitAuthorConsumptionConstraintsV2 } from '../../types/agent-run'
import { parseTaskLengthPlanV1 } from '../../ai/author-length-intent'
import { recordCreationModelRequestV1, recordCreationModelResponseV1 } from './creation-response-evidence'
import { parseProseLengthObservationV1, type ProseLengthObservationV1 } from '../../prose/length-observation'
import { recordAgentRunArtifactV1, readAgentRunArtifactExactV1 } from '../../memory/artifact-store'
import { QUALITY_RECHECK_STEP_V1, verifyQualityRevisionEvidenceV1, type QualityRevisionEvidenceV1 } from '../../prose/quality-revision-evidence'
import { qualityRevisionProtectionErrorV1 } from '../../prose/quality-revision'
import { parseQualityRecheckV1 } from '../../prose/quality-recheck'

export const PROSE_GENERATION_STEP_ID_V1 = 'prose-generation'
export const PROSE_SEMANTIC_REVIEW_STEP_ID_V1 = 'prose-semantic-review'
export const PROSE_SEMANTIC_REVISION_STEP_ID_V1 = 'prose-semantic-revision'
export const PROSE_SEMANTIC_REREVIEW_STEP_ID_V1 = 'prose-semantic-rereview'
export const PROSE_GENERATION_VERIFIER_SET_V2 = 'prose-generation-terminal-v2-information-boundary'
export const PROSE_GENERATION_VERIFIER_SET_V3 = 'prose-generation-terminal-v3-semantic-review'
export const PROSE_GENERATION_VERIFIER_SET_V4 = 'prose-generation-terminal-v4-task-length'
export const PROSE_GENERATION_CANDIDATE_TYPE_V1 = 'prose-generation-candidate'

export type ProseGenerationOperationV1 = 'generate' | 'continue' | 'quality-revise'

export function proseGenerationFormalEntryIdV1(operation: ProseGenerationOperationV1): string {
  return operation === 'quality-revise' ? 'prose.chapter.quality-revise' : operation === 'continue' ? 'prose.chapter.continue' : 'prose.chapter.generate'
}

export async function resolveProseGenerationExecutionBindingV2(input: {
  operation: ProseGenerationOperationV1
  perspectiveCharacterId?: number | null
}): Promise<AgentSkillExecutionBindingV2> {
  const skill = getAgentSkillV1(`prose.${input.operation}`, 'prose')
  return createAgentSkillExecutionBindingV2(skill, {
    // Perspective-scoped knowledge is selected inside the single ragSelection
    // Gateway packet; it is no longer a second optional CONTEXT_SOURCES read.
    optionalContextActivations: [],
    writeTargets: [{
      table: 'chapters',
      fields: ['content', 'wordCount'],
      mode: 'author-confirmed',
    }],
  })
}

export interface ProseGenerationDurableEvidenceV1 {
  runId: number
  stepId: typeof PROSE_GENERATION_STEP_ID_V1
  attempt: number
  contextManifestHash: string
  candidateHash: string
}

export interface ProseGenerationSemanticReviewEvidenceV1 {
  version: 1
  initial: ProseSemanticReviewArtifactV1
  final: ProseSemanticReviewArtifactV1
  revision?: ProseSemanticRevisionArtifactV1
  budget: AgentTeamBudgetEvidence
}

export interface ProseGenerationCandidateV1 {
  instructionLanguage?: import('../../../i18n/prose-authoring-source').ProseInstructionLanguageV1
  taskLengthV2?: import('./prose-length-task-v2').ProseTaskCandidateEvidenceV2
  lengthObservation?: ProseLengthObservationV1
  version: 1
  type: typeof PROSE_GENERATION_CANDIDATE_TYPE_V1
  projectId: number
  chapterId: number
  chapterTitle: string
  worldGroupId: number | null
  operation: ProseGenerationOperationV1
  /** Hash of the chapter content at the moment the model request started. */
  sourceTextHash: string
  contentRevision: WorkspaceContentRevisionVectorV1
  outputText: string
  outputTextHash: string
  gatewayEvidenceVersion: 3
  /** Expected normalized chapter hash after this candidate is adopted. */
  expectedContentHash: string
  /** Candidate-bound information boundary. */
  informationBoundaryHash: string
  perspectiveCharacterId?: number | null
  perspectiveFromChapter?: boolean
  /** Absent on candidates created before HARNESS-19. */
  semanticReview?: ProseGenerationSemanticReviewEvidenceV1
  qualityRevision?: QualityRevisionEvidenceV1
  createdAt: number
  durable: ProseGenerationDurableEvidenceV1
}

async function assertProseTaskCandidateV2(scope: WorkspaceScope, candidate: ProseGenerationCandidateV1, snapshot?: AgentRunSnapshotV1) {
  if (snapshot && isProseGenerationRunV4(snapshot) !== Boolean(candidate.taskLengthV2)) throw new SfProjectCopyError("/source_6489ffef52635743eaf9c101", '正文候选与新旧 Run 身份不一致。')
  if (!candidate.taskLengthV2) {
    if (candidate.instructionLanguage !== undefined) throw new ProseInstructionErrorV1('errorInvalid')
    return null
  }
  const { assertProseTaskCandidateEvidenceV2 } = await import('./prose-length-task-v2')
  const proof = await assertProseTaskCandidateEvidenceV2({ scope, runId: candidate.durable.runId, text: candidate.outputText, evidence: candidate.taskLengthV2 })
  if (candidate.projectId !== proof.root.scope.projectId || candidate.chapterId !== proof.root.chapterId
    || candidate.worldGroupId !== proof.root.worldGroupId || candidate.operation !== proof.root.operation
    || candidate.sourceTextHash !== proof.root.sourceTextHash || candidate.contentRevision.vectorHash !== proof.root.contentRevision.vectorHash
    || candidate.informationBoundaryHash !== proof.root.informationBoundary.manifestHash
    || JSON.stringify(candidate.instructionLanguage) !== JSON.stringify(proof.root.instructionLanguage)
    || (candidate.perspectiveCharacterId ?? null) !== proof.root.informationBoundary.perspectiveCharacterId
    || candidate.perspectiveFromChapter !== proof.root.perspectiveFromChapter || candidate.durable.contextManifestHash !== proof.round.manifestHash
    || candidate.outputTextHash !== await hashCanonicalValue(candidate.outputText) || candidate.durable.candidateHash !== candidate.outputTextHash) {
    throw new SfProjectCopyError("/source_ae3db36087204115dbe9e857", '正文候选与实际正文、目标或来源证明不一致。')
  }
  return proof
}

export function buildProseGenerationRunContractV1(input: {
  projectId: number
  worldGroupId: number | null
  chapterId: number
  operation: ProseGenerationOperationV1
  semanticReview?: boolean
  formalEntry?: AgentRunFormalAIEntryBindingV1
}) {
  const semanticReview = input.semanticReview === true
  const generationSkill = getAgentSkillV1(
    `prose.${input.operation}`,
    'prose',
  )
  const reviewSkill = getAgentSkillV1('prose.review', 'prose')
  const revisionSkill = getAgentSkillV1('prose.revise', 'prose')
  return {
    version: 1 as const,
    objective: `${input.operation === 'quality-revise' ? '定向修订' : input.operation === 'continue' ? '续写' : '生成'}章节 #${input.chapterId} 正文候选，并等待作者确认后写回`,
    workflowKind: semanticReview ? 'generate-verify-revise' as const : 'long-running-resumable' as const,
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      chapterIds: [input.chapterId],
    },
    permissions: {
      contextSourceKeys: resolveAgentSkillContextSourceKeysV1(generationSkill),
      writeTargets: [{
        table: 'chapters',
        fields: ['content', 'wordCount'],
        mode: 'author-confirmed' as const,
      }],
    },
    executionBindings: [
      { stepId: PROSE_GENERATION_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(generationSkill), ...(input.formalEntry ? { formalEntry: input.formalEntry } : {}) },
      ...(semanticReview ? [
        { stepId: PROSE_SEMANTIC_REVIEW_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(reviewSkill) },
        { stepId: PROSE_SEMANTIC_REVISION_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(revisionSkill) },
        { stepId: PROSE_SEMANTIC_REREVIEW_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(reviewSkill) },
      ] : []),
    ],
    budget: {
      maxModelCalls: semanticReview ? 4 : 1,
      maxToolCalls: 0,
      maxInputTokens: semanticReview ? 160_000 : 48_000,
      maxOutputTokens: semanticReview ? 38_000 : 16_000,
      maxAttemptsPerStep: 2,
      maxProtocolErrors: 1,
    },
    acceptance: [
      { id: 'prose-generation.candidate', kind: 'output-present' as const, required: true },
      { id: 'prose-generation.information-boundary', kind: 'deterministic-check' as const, required: true },
      ...(semanticReview
        ? [{ id: 'prose-generation.semantic-review', kind: 'semantic-review' as const, required: true }]
        : []),
      { id: 'prose-generation.confirmed', kind: 'author-confirmed' as const, required: true },
      { id: 'prose-generation.adopted', kind: 'adoption-committed' as const, required: true },
      { id: 'prose-generation.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [
      ...(semanticReview ? [{
        id: 'prose-generation.semantic',
        kind: 'semantic' as const,
        verifier: PROSE_GENERATION_VERIFIER_SET_V3,
        criterionIds: ['prose-generation.semantic-review'],
      }] : []),
      {
      id: 'prose-generation.terminal',
      kind: 'terminal' as const,
      verifier: semanticReview ? PROSE_GENERATION_VERIFIER_SET_V3 : PROSE_GENERATION_VERIFIER_SET_V2,
      criterionIds: [
        'prose-generation.candidate',
        'prose-generation.information-boundary',
        ...(semanticReview ? ['prose-generation.semantic-review'] : []),
        'prose-generation.confirmed',
        'prose-generation.adopted',
        'prose-generation.post-state',
      ],
      },
    ],
    failurePolicy: {
      onProtocolError: 'retry' as const,
      onVerificationFailure: semanticReview ? 'revise' as const : 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

export interface BuildProseGenerationRunContractV2Input {
  projectId: number
  worldGroupId: number | null
  chapterId: number
  operation: ProseGenerationOperationV1
  semanticReview?: boolean
  perspectiveCharacterId?: number | null
  generationBinding?: AgentSkillExecutionBindingV2
  formalEntry?: AgentRunFormalAIEntryBindingV1
}

export async function buildProseGenerationRunContractV2(
  input: BuildProseGenerationRunContractV2Input,
): Promise<AgentRunContractV2> {
  const baseContract = buildProseGenerationRunContractV1(input)
  const expectedGeneration = await resolveProseGenerationExecutionBindingV2(input)
  const generationBinding = input.generationBinding ?? expectedGeneration
  await assertAgentSkillExecutionBindingIntegrityV2(generationBinding, new ProjectCopyText('/source_90454747c64104541217f719', '正文生成 binding'))
  if (await hashCanonicalValue(generationBinding) !== await hashCanonicalValue(expectedGeneration)) {
    throw new SfProjectCopyError("/source_fbd55767847869fdf52ce09a", '正文生成 binding 与本轮 Skill/视角边界不一致。')
  }

  const stepBindings: AgentRunStepExecutionBindingV2[] = [{
    stepId: PROSE_GENERATION_STEP_ID_V1,
    ...generationBinding,
    ...(input.formalEntry ? { formalEntry: input.formalEntry } : {}),
  }]
  if (input.semanticReview === true) {
    const optionalContextActivations = generationBinding.optionalContextActivations
    for (const [stepId, skillId] of [
      [PROSE_SEMANTIC_REVIEW_STEP_ID_V1, 'prose.review'],
      [PROSE_SEMANTIC_REVISION_STEP_ID_V1, 'prose.revise'],
      [PROSE_SEMANTIC_REREVIEW_STEP_ID_V1, 'prose.review'],
    ] as const) {
      stepBindings.push({
        stepId,
        ...await createAgentSkillExecutionBindingV2(getAgentSkillV1(skillId, 'prose'), {
          optionalContextActivations,
          writeTargets: [],
        }),
      })
    }
  }
  const contextSourceKeys = [...new Set(stepBindings.flatMap(binding => binding.contextSourceKeys))]
  const writeTargets = generationBinding.writeTargets.map(target => ({ ...target, fields: [...target.fields] }))
  return {
    ...baseContract,
    version: 2,
    permissions: { contextSourceKeys, writeTargets },
    executionBindings: stepBindings,
  }
}

export async function buildProseGenerationRunContractV3(
  input: BuildProseGenerationRunContractV2Input,
): Promise<AgentRunContractV3> {
  const v2 = await buildProseGenerationRunContractV2(input)
  return { ...v2, version: 3, executionBoundary: 'formal' }
}

/** V4 is the chapter product protocol, still using the existing durable
 * Contract V3 storage. Every generation authorizes one exact prepared frontier;
 * it is not a task-wide call quota. A progressing revision freezes a successor. */
export async function buildProseGenerationRunContractV4(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  chapterId: number
  operation: 'generate' | 'continue'
  planHash: string
  material: ContextMaterialAllocationV2
  request: AIRequestEvidenceV2
  lengthPlan: TaskLengthPlanV1
  sourceTextHash: string
  contentRevisionHash: string
  informationBoundaryHash: string
  explicitConstraints: ExplicitAuthorConsumptionConstraintsV2 | null
}): Promise<AgentRunContractV3> {
  const lengthPlan = parseTaskLengthPlanV1(input.lengthPlan)
  const { allocationHash, ...materialBody } = input.material
  const expectedPolicyHash = await hashCanonicalValue({ profile: 'task-request-v2', materialAllocationHash: allocationHash,
    lengthPlan, explicitConstraints: input.explicitConstraints })
  if (lengthPlan.taskKind !== 'chapter' || lengthPlan.operation !== (input.operation === 'continue' ? 'continue' : 'create')
    || lengthPlan.basis !== (input.operation === 'continue' ? 'additional-text' : 'final-text')
    || [input.planHash, input.sourceTextHash, input.contentRevisionHash, input.informationBoundaryHash, input.request.requestHash]
      .some(hash => !/^[a-f0-9]{64}$/.test(hash))
    || await hashCanonicalValue(materialBody) !== allocationHash
    || input.request.version !== 'ai-request-evidence-v2' || input.request.profile !== 'task-request-v2'
    || input.request.materialAllocationHash !== allocationHash || input.request.policyHash !== expectedPolicyHash) {
    throw new SfProjectCopyError("/source_5a33173091191aefce2a0b3d", '正文 V4 合同与实际准备请求、来源或篇幅计划不一致。')
  }
  const skill = getAgentSkillV1(input.operation === 'continue' ? 'prose.continue.v2' : 'prose.generate.v2', 'prose')
  const binding = await createAgentSkillExecutionBindingV2(skill, {
    taskRequest: { version: 'task-request-binding-v2', planHash: input.planHash, materialAllocationHash: allocationHash },
    outputForecastTokens: input.request.forecastOutputTokens,
    writeTargets: [{ table: 'chapters', fields: ['content', 'wordCount'], mode: 'author-confirmed' }],
  })
  const formalEntry = await freezeFormalAIEntryBindingV1(input.operation === 'continue' ? 'prose.chapter.continue.v2' : 'prose.chapter.generate.v2')
  const base = buildProseGenerationRunContractV1({ projectId: input.scope.projectId, worldGroupId: input.worldGroupId,
    chapterId: input.chapterId, operation: input.operation, semanticReview: false })
  return {
    ...base, version: 3, executionBoundary: 'formal',
    runtimeBindingHash: await hashCanonicalValue({ version: 'prose-prepared-frontier-v4', scope: input.scope,
      chapterId: input.chapterId, worldGroupId: input.worldGroupId, planHash: input.planHash,
      requestHash: input.request.requestHash, materialAllocationHash: allocationHash, lengthPlan,
      sourceTextHash: input.sourceTextHash, contentRevisionHash: input.contentRevisionHash,
      informationBoundaryHash: input.informationBoundaryHash }),
    permissions: { contextSourceKeys: binding.contextSourceKeys, writeTargets: binding.writeTargets },
    executionBindings: [{ stepId: PROSE_GENERATION_STEP_ID_V1, ...binding, formalEntry }],
    budget: {
      allocation: { version: 'task-budget-allocation-v2', mode: 'adaptive-plan', planHash: input.planHash,
        inputBasis: 'prepared-complete-request-v2', outputBasis: 'source-token-estimate-v1',
        modelCallsBasis: 'remaining-exact-frontier-v2', hardConstraints: input.explicitConstraints },
      maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: Math.max(1, input.request.inputMeasurement.tokens),
      maxOutputTokens: Math.max(1, input.request.forecastOutputTokens), maxAttemptsPerStep: 1, maxProtocolErrors: 0,
    },
    acceptance: [...base.acceptance, { id: 'prose-generation.length-intent', kind: 'deterministic-check', required: true }],
    verificationPlan: base.verificationPlan.map(step => ({ ...step, verifier: PROSE_GENERATION_VERIFIER_SET_V4,
      criterionIds: [...step.criterionIds, 'prose-generation.length-intent'] })),
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  }
}

export function isProseGenerationRunV4(snapshot: AgentRunSnapshotV1): snapshot is AgentRunSnapshotV1 & { contract: AgentRunContractV3 } {
  return snapshot.contract.version === 3 && snapshot.contract.executionBindings.length === 1
    && ['prose.generate.v2', 'prose.continue.v2'].includes(snapshot.contract.executionBindings[0].skillId)
    && snapshot.contract.verificationPlan.some(step => step.verifier === PROSE_GENERATION_VERIFIER_SET_V4)
}

function requiresSemanticReview(snapshot: AgentRunSnapshotV1): boolean {
  return snapshot.contract.acceptance.some(criterion => (
    criterion.id === 'prose-generation.semantic-review'
      && criterion.kind === 'semantic-review'
      && criterion.required
  ))
}

export function assertProseGenerationExecutionBindingsV1(snapshot: AgentRunSnapshotV1): void {
  if (isProseGenerationRunV4(snapshot)) {
    const binding = snapshot.contract.executionBindings[0]
    if (binding.version !== 2 || binding.stepId !== PROSE_GENERATION_STEP_ID_V1
      || !binding.taskRequest || binding.taskRequest.planHash !== snapshot.contract.budget.allocation?.planHash
      || !snapshot.contract.runtimeBindingHash) throw new SfProjectCopyError("/source_f797762dda17f8714db11a29", '正文 V4 缺少同一准备计划的执行绑定。')
    return
  }
  const executionBindings = snapshot.contract.executionBindings
  if (!executionBindings) throw new SfProjectCopyError("/source_42d4d85b7145faf83347aa14", '正文生成 RunContract 缺少当前 execution bindings。')
  const operation = snapshot.contract.executionBindings?.find(binding => binding.stepId === PROSE_GENERATION_STEP_ID_V1)?.skillId === 'prose.quality-revise' ? 'quality-revise' : snapshot.contract.objective.startsWith('续写') ? 'continue' : 'generate'
  const expected = new Map<string, ReturnType<typeof getAgentSkillV1>>([
    [PROSE_GENERATION_STEP_ID_V1, getAgentSkillV1(`prose.${operation}`, 'prose')],
    ...(operation === 'quality-revise' ? [[QUALITY_RECHECK_STEP_V1, getAgentSkillV1('prose.quality-recheck', 'prose')]] as const : []),
    ...(requiresSemanticReview(snapshot) ? [
      [PROSE_SEMANTIC_REVIEW_STEP_ID_V1, getAgentSkillV1('prose.review', 'prose')],
      [PROSE_SEMANTIC_REVISION_STEP_ID_V1, getAgentSkillV1('prose.revise', 'prose')],
      [PROSE_SEMANTIC_REREVIEW_STEP_ID_V1, getAgentSkillV1('prose.review', 'prose')],
    ] as const : []),
  ])
  if (executionBindings.length !== expected.size) {
    throw new SfProjectCopyError("/source_e40e3a2e884a9235f32f4386", '正文生成 RunContract execution bindings 数量无效。')
  }
  for (const binding of executionBindings) {
    const skill = expected.get(binding.stepId)
    if (!skill) throw ((sfErrorP08) => new SfProjectCopyError("/source_8f0b1a4706adc7a00f726eea", `正文生成 RunContract 包含未知 execution binding：${sfErrorP08}`, {p0: sfErrorP08}))(`${(binding.stepId)}`)
    const { stepId: _stepId, formalEntry: _formalEntry, ...skillBinding } = binding
    if (skillBinding.version === 1) {
      assertAgentSkillExecutionBindingV1(skillBinding, skill, ((p0) => new ProjectCopyText('/source_302103d2b628b7ea7ad6e63b', `正文生成 ${p0}`, { p0 }))(copyArgument(binding.stepId)))
    } else if (skillBinding.skillId !== skill.id) {
      throw ((sfErrorP07) => new SfProjectCopyError("/source_ea8136c8aabec022570618a5", `正文生成 ${sfErrorP07} 与冻结 Skill 身份不一致`, {p0: sfErrorP07}))(`${(binding.stepId)}`)
    }
  }
}

async function verifySemanticReviewEvidence(
  candidate: ProseGenerationCandidateV1,
): Promise<boolean> {
  const evidence = candidate.semanticReview
  if (!evidence || evidence.version !== 1 || evidence.final.verdict !== 'pass') return false
  try {
    new AgentTeamBudgetTracker(evidence.budget.profile, evidence.budget)
    const verifyBinding = async (
      binding: AgentSkillExecutionBindingV1 | AgentSkillExecutionBindingV2,
      skillId: 'prose.review' | 'prose.revise',
      label: string,
    ) => {
      if (binding.version === 1) {
        assertAgentSkillExecutionBindingV1(binding, getAgentSkillV1(skillId, 'prose'), label)
      } else {
        await assertAgentSkillExecutionBindingIntegrityV2(binding, label)
        if (binding.skillId !== skillId) throw ((sfErrorP06) => new SfProjectCopyError("/source_99247578dd37823843ade6b5", `${sfErrorP06} Skill 身份不一致`, {p0: sfErrorP06}))(`${(label)}`)
      }
    }
    await verifyBinding(evidence.initial.reviewer.executionBinding, 'prose.review', '正文语义初审 execution binding')
    await verifyBinding(evidence.final.reviewer.executionBinding, 'prose.review', '正文语义复核 execution binding')
    if (evidence.revision) {
      await verifyBinding(evidence.revision.executionBinding, 'prose.revise', '正文语义修订 execution binding')
    }
  } catch {
    return false
  }
  if (!await verifyProseSemanticReviewArtifactV1({
    artifact: evidence.initial,
    ...(evidence.revision
      ? { candidateTextHash: evidence.revision.sourceCandidateTextHash }
      : { candidateText: candidate.outputText }),
  })) return false
  if (!await verifyProseSemanticReviewArtifactV1({
    artifact: evidence.final,
    candidateText: candidate.outputText,
  })) return false
  if (!evidence.revision) {
    return evidence.initial.artifactHash === evidence.final.artifactHash
      && evidence.initial.round === 1
      && evidence.initial.verdict === 'pass'
  }
  if (
    evidence.initial.round !== 1
    || evidence.initial.verdict !== 'revise'
    || evidence.final.round !== 2
    || evidence.revision.sourceReviewArtifactHash !== evidence.initial.artifactHash
    || evidence.revision.outputTextHash !== await hashCanonicalValue(candidate.outputText)
    || evidence.initial.candidateTextHash !== evidence.revision.sourceCandidateTextHash
  ) return false
  return verifyProseSemanticRevisionArtifactV1(evidence.revision)
}

function hasSemanticStepEvidence(
  snapshot: AgentRunSnapshotV1,
  input: {
    stepId: ProseSemanticStepIdV1
    artifactHash: string
    contextManifestHash?: string
  },
): boolean {
  const step = snapshot.projection.steps[input.stepId]
  if (step?.status !== 'succeeded' || step.outputHash !== input.artifactHash) return false
  if (!input.contextManifestHash) return true
  return snapshot.events.some(event => (
    event.type === 'context.assembled'
      && event.payload.stepId === input.stepId
      && event.payload.attempt === 1
      && event.payload.manifestHash === input.contextManifestHash
  ))
}

function verifySemanticReviewDurableEvidence(
  snapshot: AgentRunSnapshotV1,
  candidate: ProseGenerationCandidateV1,
): boolean {
  const evidence = candidate.semanticReview
  if (!evidence) return !requiresSemanticReview(snapshot)
  if (!hasSemanticStepEvidence(snapshot, {
    stepId: PROSE_SEMANTIC_REVIEW_STEP_ID_V1,
    artifactHash: evidence.initial.artifactHash,
    contextManifestHash: evidence.initial.contextManifestHash,
  })) return false
  if (!evidence.revision) {
    return evidence.initial.artifactHash === evidence.final.artifactHash
  }
  return hasSemanticStepEvidence(snapshot, {
    stepId: PROSE_SEMANTIC_REVISION_STEP_ID_V1,
    artifactHash: evidence.revision.artifactHash,
  }) && hasSemanticStepEvidence(snapshot, {
    stepId: PROSE_SEMANTIC_REREVIEW_STEP_ID_V1,
    artifactHash: evidence.final.artifactHash,
    contextManifestHash: evidence.final.contextManifestHash,
  })
}

function verifyQualityRevisionDurableEvidence(snapshot: AgentRunSnapshotV1, candidate: ProseGenerationCandidateV1): boolean {
  if (candidate.operation !== 'quality-revise') return candidate.qualityRevision === undefined
  const evidence = candidate.qualityRevision
  const step = snapshot.projection.steps[QUALITY_RECHECK_STEP_V1]
  return !!evidence && snapshot.contract.runtimeBindingHash === evidence.plan.planHash
    && step?.status === 'succeeded' && step.outputHash === evidence.recheck.artifactHash
    && snapshot.events.some(event => event.type === 'context.assembled' && event.payload.stepId === QUALITY_RECHECK_STEP_V1 && event.payload.manifestHash === evidence.recheckManifestHash)
}

// These integrity promises consume bytes already read from the caller's
// snapshot. Gateway and database reads must remain outside the keep-alive.
function keepProseIntegrityAlive<T>(pending: Promise<T>): Promise<T> {
  return Dexie.currentTransaction?.db === db ? Dexie.waitFor(pending) : pending
}

async function verifyQualityRevisionGatewayEvidence(scope: WorkspaceScope, candidate: ProseGenerationCandidateV1): Promise<boolean> {
  try {
    const metadata = candidate.qualityRevision!
    const verified = await verifyContextGatewayCandidateEvidenceV1({ scope, runId: candidate.durable.runId, stepId: QUALITY_RECHECK_STEP_V1, attempt: 1, candidateHash: metadata.recheck.artifactHash })
    if (verified.manifest.manifestHash !== metadata.recheckManifestHash) return false
    const rawRef = verified.manifest.artifacts.find(ref => ref.role === 'raw-response')!
    const requestRef = verified.manifest.artifacts.find(ref => ref.role === 'rendered-request')!
    const raw = JSON.parse(await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind: 'raw-response', contentHash: rawRef.contentHash }))
    const request = JSON.parse(await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind: 'rendered-request', contentHash: requestRef.contentHash }))
    if (raw.version !== 'quality-recheck-response-v1' || raw.recheck.artifactHash !== metadata.recheck.artifactHash
      || await keepProseIntegrityAlive(hashCanonicalValue(request.messages)) !== await keepProseIntegrityAlive(hashCanonicalValue(metadata.recheckMessages))) return false
    const parsed = await keepProseIntegrityAlive(parseQualityRecheckV1({ raw: raw.raw, plan: metadata.plan, candidateText: candidate.outputText, messages: request.messages, settings: request.settings, completion: 'complete', createdAt: metadata.recheck.review.createdAt }))
    return parsed.artifactHash === metadata.recheck.artifactHash
  } catch { return false }
}

export async function createProseGenerationDurableRunV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  chapterId: number
  operation: ProseGenerationOperationV1
  semanticReview?: boolean
  perspectiveCharacterId?: number | null
  generationBinding?: AgentSkillExecutionBindingV2
}): Promise<AgentRunSnapshotV1> {
  const formalEntry = await freezeFormalAIEntryBindingV1(proseGenerationFormalEntryIdV1(input.operation))
  return createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    contract: await buildProseGenerationRunContractV3({
      projectId: input.scope.projectId,
      worldGroupId: input.worldGroupId,
      chapterId: input.chapterId,
      operation: input.operation,
      semanticReview: input.semanticReview,
      perspectiveCharacterId: input.perspectiveCharacterId,
      generationBinding: input.generationBinding,
      formalEntry,
    }),
  })
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as any)
}

async function appendAdoptionInTransaction(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventWithSettlementInTransactionV1({
    scope, snapshot,
    event: parseAgentRunEventV1({
      version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
      generation: snapshot.projection.generation, projectId: snapshot.run.projectId,
      worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.projection.contractHash,
      type, payload, createdAt: Date.now(),
    }),
  })
}

export async function proseGenerationManifestV1(input: {
  runId: number
  scope: WorkspaceScope
  worldGroupId: number | null
  chapterId: number
  outlineNodeId: number
  operation: ProseGenerationOperationV1
  taskRequestV2?: true
  assembled: AssembleContextResult
}): Promise<ContextManifestV1> {
  return createContextManifestFromAssemblyV1({
    runId: input.runId,
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: resolveAgentSkillContextSourceKeysV1(getAgentSkillV1(`prose.${input.operation}${input.taskRequestV2 ? '.v2' : ''}`, 'prose')),
    assembled: input.assembled,
    boundary: { chapterId: input.chapterId, outlineNodeId: input.outlineNodeId },
    readerVersion: input.taskRequestV2 ? 'chapter-prose-gateway-context-v2' : 'chapter-prose-gateway-context-v1',
  })
}

export interface ProseGatewayAttemptV1 {
  execution: Omit<ContextGatewayExecutionV1, 'session'>
  baseManifest: ContextManifestV2
  preflight: ContextGatewayPreflightEvidenceV1
}

/** Required-Gateway prose path: exact packet and rendered request are durable
 * before the registered model entry is called. */
export async function beginProseGenerationGatewayStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  worldGroupId: number | null
  chapterId: number
  outlineNodeId: number
  assembled: AssembleContextResult
  messages: ChatMessage[]
  requestSettings?: AIRequestSettingsV1
  preparedRequestV2?: ReturnType<typeof readPreparedRequestFrameV2>
  frozenContextV2?: Omit<ContextGatewayExecutionV1, 'session'>
  binding: {
    operation: ProseGenerationOperationV1
    sourceTextHash: string
    promptHash: string
    informationBoundaryHash: string
  }
  budgetReservationTokens?: number
}): Promise<{ snapshot: AgentRunSnapshotV1; attempt: ProseGatewayAttemptV1 }> {
  assertProseGenerationExecutionBindingsV1(input.snapshot)
  const taskRequestV2 = isProseGenerationRunV4(input.snapshot)
  if (taskRequestV2 ? !input.preparedRequestV2 || !input.frozenContextV2 || input.requestSettings !== undefined
    : input.preparedRequestV2 !== undefined || input.frozenContextV2 !== undefined) {
    throw new SfProjectCopyError("/source_386b10f9020f5a91a3dc8782", '正文新旧请求证据不能混用。')
  }
  if (input.preparedRequestV2 && (canonicalStringify(input.preparedRequestV2.messages) !== canonicalStringify(input.messages)
    || await sha256Text(input.preparedRequestV2.wireBody) !== input.preparedRequestV2.wireBodyHash
    || await hashCanonicalValue(input.messages) !== input.binding.promptHash)) throw new SfProjectCopyError("/source_0782cf45d9fa3bd9fa3a84cc", '正文实际准备字节或提示词已变化。')
  const frozen = input.snapshot.contract.executionBindings?.find(item => item.stepId === PROSE_GENERATION_STEP_ID_V1)
  if (frozen?.version === 2) {
    const { stepId: _stepId, formalEntry: _formalEntry, ...skillBinding } = frozen
    await assertAgentSkillExecutionBindingIntegrityV2(skillBinding, new ProjectCopyText('/source_ab6e06a033c1d05872b6af09', '正文 required Gateway binding'))
  }
  const execution = taskRequestV2 ? input.frozenContextV2 : proseGatewayExecutionFromAssemblyV1(input.assembled)
  if (!execution) throw new SfProjectCopyError("/source_35abdc7cfde608a8b78717e2", '正式正文生成缺少 required Context Gateway 执行结果。')
  if (!input.messages.some(message => message.content.includes(execution.contextPacket.content))) {
    throw new SfProjectCopyError("/source_7f2e0e551497816e8b973ad5", '正文请求未完整包含已冻结的必读资料，已阻止模型调用。')
  }
  const formalEntry = frozen?.formalEntry
  if (!formalEntry) throw new SfProjectCopyError("/source_c1ad802b1c5358eaa49812f0", '正文生成 RunContract 缺少 FormalAIEntry snapshot。')
  const entry = await assertFormalAIEntrySnapshotIntegrityV1(formalEntry)
  if (entry.entryId !== `${proseGenerationFormalEntryIdV1(input.binding.operation)}${taskRequestV2 ? '.v2' : ''}`
    || entry.skillId !== `prose.${input.binding.operation}${taskRequestV2 ? '.v2' : ''}` || !entry.adoptAllowed
    || !entry.adoptionTargets.includes('chapters')) {
    throw new SfProjectCopyError("/source_365b4c198e336c4a773b878d", '正文生成 FormalAIEntry 与 operation/Skill/采纳目标不匹配。')
  }
  const manifestV1 = await proseGenerationManifestV1({
    runId: input.snapshot.run.id,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    chapterId: input.chapterId,
    outlineNodeId: input.outlineNodeId,
    operation: input.binding.operation,
    ...(taskRequestV2 ? { taskRequestV2: true as const } : {}),
    assembled: input.assembled,
  })
  const baseManifest = await createContextManifestV2FromV1({ manifest: manifestV1, scope: input.scope })
  let snapshot = await append(input.scope, input.snapshot, 'step.scheduled', { stepId: PROSE_GENERATION_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: PROSE_GENERATION_STEP_ID_V1, attempt: 1 })
  const recorded = await recordContextGatewayPreflightEvidenceV1({
    scope: input.scope,
    runId: snapshot.run.id,
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: 1,
    contextPacket: execution.contextPacket,
    selector: execution.selector,
    renderedRequest: input.preparedRequestV2 ?? (input.requestSettings ? proseRenderedRequestV1(input.messages, input.requestSettings) : input.messages),
    sourceSnapshots: execution.sourceSnapshots,
    toolTranscript: execution.toolTranscript,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  snapshot = await append(input.scope, recorded.snapshot, 'model.requested', {
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: 1,
    bindingHash: await hashCanonicalValue(input.binding),
  })
  if (input.budgetReservationTokens != null) {
    snapshot = await append(input.scope, snapshot, 'budget.reserved', {
      stepId: PROSE_GENERATION_STEP_ID_V1,
      modelCalls: 1,
      toolCalls: 0,
      tokens: Math.max(1, Math.floor(input.budgetReservationTokens)),
    })
  }
  return { snapshot, attempt: { execution, baseManifest, preflight: recorded.evidence } }
}

function parseObservedProseUsageV1(value: unknown): TokenUsage | null {
  if (value == null) return null
  if (typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_3b0e5d37a97f3815b65c933f", '正文供应商用量观测格式无效。')
  const row = value as Record<string, unknown>
  const { inputTokens, outputTokens, totalTokens } = row
  if (typeof inputTokens !== 'number' || !Number.isSafeInteger(inputTokens) || inputTokens < 0
    || typeof outputTokens !== 'number' || !Number.isSafeInteger(outputTokens) || outputTokens < 0
    || typeof totalTokens !== 'number' || !Number.isSafeInteger(totalTokens) || totalTokens < 0) throw new SfProjectCopyError("/source_0fdf21fe4852c4b5412d9592", '正文供应商用量必须是完整、非负的实际观测。')
  return { inputTokens, outputTokens, totalTokens }
}

/** Read only the original attempt's verified receipt; never infer from global
 * totals, a newer attempt or UI session state. Historical absent fields stay unknown. */
export async function readProseGenerationObservedUsageV1(input: {
  scope: WorkspaceScope; runId: number; attempt: number
}): Promise<TokenUsage | null> {
  if (!Number.isSafeInteger(input.attempt) || input.attempt < 1) throw new SfProjectCopyError("/source_f5205894a5ac1ba356b6866d", '正文用量读取缺少真实 attempt。')
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (isProseGenerationRunV4(snapshot)) {
    const requested = new Set(snapshot.events.filter(event => event.type === 'model.requested'
      && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1).map(event => event.generation))
    const observed = new Map<number, TokenUsage>()
    const seen = new Set<string>()
    for (const event of snapshot.events) {
      if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'raw-response' || seen.has(event.payload.contentHash)) continue
      seen.add(event.payload.contentHash)
      const row = JSON.parse(await readAgentRunArtifactExactV1({ projectId: input.scope.projectId, artifactKind: 'raw-response', contentHash: event.payload.contentHash })) as ProseTaskRawResponseV2
      if (row.version !== 'prose-task-response-v2' || row.runId !== input.runId || row.generation !== event.generation
        || !snapshot.events.some(item => item.type === 'model.responded' && item.generation === row.generation
          && item.payload.outputHash === event.payload.contentHash && item.payload.stepId === PROSE_GENERATION_STEP_ID_V1)) continue
      const usage = row.response.usage
      if (usage.inputTokens === undefined || usage.outputTokens === undefined || usage.totalTokens === undefined) return null
      observed.set(row.generation, parseObservedProseUsageV1(usage)!)
    }
    if (!requested.size || [...requested].some(generation => !observed.has(generation))) return null
    const total = { inputTokens: 0, outputTokens: 0, totalTokens: 0 }
    for (const usage of observed.values()) for (const key of ['inputTokens', 'outputTokens', 'totalTokens'] as const) {
      total[key] += usage[key]
      if (!Number.isSafeInteger(total[key])) throw new SfProjectCopyError("/source_4426753542fe3dd672b7ce75", '正文实际用量无法可靠求和；不以估算冒充服务计量。')
    }
    return total
  }
  if (!snapshot.events.some(event => event.type === 'model.requested'
    && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1 && event.payload.attempt === input.attempt)) return null
  const responded = snapshot.events.find(event => event.type === 'model.responded'
    && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1 && event.payload.attempt === input.attempt)
  for (const event of [...snapshot.events].reverse()) {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.stepId !== PROSE_GENERATION_STEP_ID_V1
      || event.payload.attempt !== input.attempt || event.payload.artifactKind !== 'raw-response') continue
    const content = await readAgentRunArtifactExactV1({ projectId: input.scope.projectId,
      artifactKind: 'raw-response', contentHash: event.payload.contentHash })
    let row: Record<string, unknown>
    try { row = JSON.parse(content) } catch { continue }
    if (!row || typeof row !== 'object' || Array.isArray(row)
      || !['prose-observed-response-v1', 'prose-interrupted-response-v1'].includes(String(row.version))
      || !Object.prototype.hasOwnProperty.call(row, 'observedUsage')) continue
    if (row.version === 'prose-observed-response-v1') {
      // An old unwrapped model JSON body cannot authorize its own metering.
      if (typeof row.text !== 'string' || responded?.type !== 'model.responded'
        || responded.payload.outputHash !== await hashCanonicalValue(row.text)) continue
    } else if (responded || !['failed', 'cancelled', 'unknown'].includes(String(row.completion))) continue
    const usage = parseObservedProseUsageV1(row.observedUsage)
    if (row.usageBasis !== (usage ? 'provider-observed' : 'unknown')) throw new SfProjectCopyError("/source_04b3fb1ecc9608f743f1287c", '正文用量观测来源不一致。')
    if (row.version === 'prose-interrupted-response-v1' ? row.budgetTokenBasis !== 'reserved'
      : usage ? row.budgetTokenBasis !== 'provider-observed' : !['estimated', 'not-settled'].includes(String(row.budgetTokenBasis))) throw new SfProjectCopyError("/source_8fede120e4eb48a9e6f3b835", '正文用量预算依据不一致。')
    if (usage) return usage
  }
  return null
}

/** Finalize exact response and ContextManifestV3 before candidate.persisted. */
export interface ProseTaskRawResponseV2 {
  version: 'prose-task-response-v2'
  runId: number
  generation: number
  contractHash: string
  planHash: string
  requestHash: string
  wireBodyHash: string
  nativeRequest: ReturnType<typeof readPreparedNativeRequestRefV2>
  response: PublicAIResponseV2
}

/** Save the true transport response separately from a derived whole draft.
 * Continuation can assemble several paid fragments; it must never relabel that
 * assembly as one original model answer. Candidate readiness is checked later. */
export async function finalizeProseGenerationGatewayStepV2(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  attempt: ProseGatewayAttemptV1
  raw: ProseTaskRawResponseV2
  candidateText: string
}): Promise<{ snapshot: AgentRunSnapshotV1; manifest: ContextManifestV3; rawRef: {
  artifactKind: 'raw-response'; contentHash: string; byteLength: number; stepId: string; attempt: 1
} }> {
  const { raw } = input
  if (!isProseGenerationRunV4(input.snapshot) || raw.version !== 'prose-task-response-v2'
    || raw.runId !== input.snapshot.run.id || raw.generation !== input.snapshot.projection.generation
    || raw.contractHash !== input.snapshot.projection.contractHash || raw.planHash !== input.snapshot.contract.budget.allocation?.planHash
    || ![raw.requestHash, raw.wireBodyHash].every(hash => /^[a-f0-9]{64}$/.test(hash))) throw new SfProjectCopyError("/source_f5a560120834cbd937c97f04", '正文原答不属于当前 V4 准备请求。')
  const recorded = await recordAgentRunArtifactV1({ scope: input.scope, runId: input.snapshot.run.id,
    expectedLastSequence: input.snapshot.projection.lastSequence, stepId: PROSE_GENERATION_STEP_ID_V1, attempt: 1,
    artifactKind: 'raw-response', content: canonicalStringify(raw) })
  // The paid original is durable before any later ledger/finalize write.
  // Explicit local recovery can finish an interrupted write; it never re-POSTs
  // or duplicates the original model boundary/usage settlement.
  let snapshot = recorded.snapshot
  const current = () => snapshot.events.filter(event => event.generation === snapshot.projection.generation)
  const responded = current().filter(event => event.type === 'model.responded' && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1)
  if (responded.length === 0) snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: PROSE_GENERATION_STEP_ID_V1, attempt: 1, outputHash: recorded.artifact.contentHash,
  })
  else if (responded.length !== 1 || responded[0].type !== 'model.responded'
    || responded[0].payload.outputHash !== recorded.artifact.contentHash) throw new SfProjectCopyError("/source_4eedcd23a5673d13ab4c95a0", '正文原答与已保存执行边界不一致。')
  const tokens = raw.response.usage.totalTokens
  if (tokens !== undefined && !current().some(event => event.type === 'budget.settled' && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1)) {
    if (!Number.isSafeInteger(tokens) || tokens < 0) throw new SfProjectCopyError("/source_510f97789cca79dca30de8d2", '正文服务用量无效；原答已经保留。')
    snapshot = await append(input.scope, snapshot, 'budget.settled', { stepId: PROSE_GENERATION_STEP_ID_V1,
      modelCalls: 1, toolCalls: 0, tokens })
  }
  const candidateHash = await hashCanonicalValue(input.candidateText)
  const assembled = current().some(event => event.type === 'context.assembled' && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1)
  const finalized = assembled ? await readContextGatewayManifestV3ForAttemptV1({ scope: input.scope, runId: snapshot.run.id,
    stepId: PROSE_GENERATION_STEP_ID_V1, attempt: 1 }) : await finalizeContextGatewayAttemptEvidenceV1({ scope: input.scope, runId: snapshot.run.id,
    stepId: PROSE_GENERATION_STEP_ID_V1, attempt: 1, baseManifest: input.attempt.baseManifest,
    preflight: input.attempt.preflight, selector: input.attempt.execution.selector,
    sufficiency: input.attempt.execution.sufficiency, retrievalTrace: input.attempt.execution.retrievalTrace,
    gatewayVersionHash: input.attempt.execution.contextPacket.gatewayVersionHash,
    policyHash: input.attempt.execution.contextPacket.policyHash, rawResponse: raw,
    candidateHash, expectedLastSequence: snapshot.projection.lastSequence })
  if (finalized.manifest.candidate.candidateHash !== candidateHash) throw new SfProjectCopyError("/source_a2c6e69a3f10d24d8a889326", '正文恢复的候选与原执行证据不一致。')
  return { snapshot: finalized.snapshot, manifest: finalized.manifest,
    rawRef: { artifactKind: 'raw-response', contentHash: recorded.artifact.contentHash, byteLength: recorded.artifact.byteLength,
      stepId: PROSE_GENERATION_STEP_ID_V1, attempt: 1 } }
}

export async function finalizeProseGenerationGatewayStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  attempt: ProseGatewayAttemptV1
  output: string
  lengthObservation?: ProseLengthObservationV1
  usedTokens?: number
  observedUsage?: TokenUsage | null
}): Promise<{ snapshot: AgentRunSnapshotV1; manifest: ContextManifestV3 }> {
  const declaresUsage = Object.prototype.hasOwnProperty.call(input, 'observedUsage')
  const observedUsage = parseObservedProseUsageV1(input.observedUsage)
  const metering = declaresUsage ? { observedUsage, usageBasis: observedUsage ? 'provider-observed' : 'unknown',
    budgetTokenBasis: observedUsage ? 'provider-observed' : input.usedTokens != null ? 'estimated' : 'not-settled' } : {}
  const rawResponse = input.lengthObservation || declaresUsage ? {
    version: 'prose-observed-response-v1', text: input.output,
    ...(input.lengthObservation ? { length: parseProseLengthObservationV1(input.lengthObservation) } : {}), ...metering,
  } : input.output
  const outputHash = await hashCanonicalValue(input.output)
  let snapshot = input.snapshot
  if (declaresUsage) {
    const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
    if (!step || step.status !== 'running' || step.attempt !== 1) throw new SfProjectCopyError("/source_dcf049ac2554882b254563e4", '正文用量观测不属于正在执行的原始 attempt。')
    // Retain paid text and metering before subsequent budget/manifest writes.
    // The gateway below reuses this exact canonical body and existing identity.
    snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id,
      stepId: PROSE_GENERATION_STEP_ID_V1, attempt: step.attempt, artifactKind: 'raw-response',
      content: typeof rawResponse === 'string' ? rawResponse : canonicalStringify(rawResponse),
      expectedLastSequence: snapshot.projection.lastSequence })).snapshot
  }
  snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: 1,
    outputHash,
  })
  if (observedUsage || input.usedTokens != null) {
    snapshot = await append(input.scope, snapshot, 'budget.settled', {
      stepId: PROSE_GENERATION_STEP_ID_V1,
      modelCalls: 1,
      toolCalls: 0,
      tokens: observedUsage?.totalTokens ?? Math.max(0, Math.floor(input.usedTokens!)),
    })
  }
  const finalized = await finalizeContextGatewayAttemptEvidenceV1({
    scope: input.scope,
    runId: snapshot.run.id,
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: 1,
    baseManifest: input.attempt.baseManifest,
    preflight: input.attempt.preflight,
    selector: input.attempt.execution.selector,
    sufficiency: input.attempt.execution.sufficiency,
    retrievalTrace: input.attempt.execution.retrievalTrace,
    gatewayVersionHash: input.attempt.execution.contextPacket.gatewayVersionHash,
    policyHash: input.attempt.execution.contextPacket.policyHash,
    rawResponse,
    candidateHash: outputHash,
    expectedLastSequence: snapshot.projection.lastSequence,
  })
  return { snapshot: finalized.snapshot, manifest: finalized.manifest }
}

export type ProseSemanticStepIdV1 =
  | typeof PROSE_SEMANTIC_REVIEW_STEP_ID_V1
  | typeof PROSE_SEMANTIC_REVISION_STEP_ID_V1
  | typeof PROSE_SEMANTIC_REREVIEW_STEP_ID_V1

export async function beginProseSemanticStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ProseSemanticStepIdV1
  contextManifest: ContextManifestV1
  executionBinding: AgentSkillExecutionBindingV1 | AgentSkillExecutionBindingV2
  requestBinding: unknown
  messages: readonly ChatMessage[]
  reservedTokens: number
}) {
  assertProseGenerationExecutionBindingsV1(input.snapshot)
  if (
    input.contextManifest.runId !== input.snapshot.run.id
    || input.contextManifest.stepId !== input.stepId
    || input.contextManifest.attempt !== 1
  ) throw ((sfErrorP05) => new SfProjectCopyError("/source_8c76247bfb0f0a158612e06d", `正文语义步骤 ${sfErrorP05} Context Manifest 不匹配。`, {p0: sfErrorP05}))(`${(input.stepId)}`)
  const contractBinding = input.snapshot.contract.executionBindings?.find(binding => binding.stepId === input.stepId)
  if (!contractBinding) throw ((sfErrorP04) => new SfProjectCopyError("/source_0119d2bc200b030a955f7769", `正文语义步骤 ${sfErrorP04} 缺少冻结 execution binding。`, {p0: sfErrorP04}))(`${(input.stepId)}`)
  const { stepId: _stepId, ...expectedBinding } = contractBinding
  if (JSON.stringify(expectedBinding) !== JSON.stringify(input.executionBinding)) {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_431e8aacedafad0b1dc96370", `正文语义步骤 ${sfErrorP03} execution binding 与 RunContract 不一致。`, {p0: sfErrorP03}))(`${(input.stepId)}`)
  }
  let snapshot = await append(input.scope, input.snapshot, 'step.scheduled', { stepId: input.stepId })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: input.stepId, attempt: 1 })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: input.stepId,
    attempt: 1,
    manifestHash: input.contextManifest.manifestHash,
  })
  const prepared = await recordCreationModelRequestV1({
    scope: input.scope, snapshot, stepId: input.stepId, attempt: 1,
    contextManifestHash: input.contextManifest.manifestHash, messages: input.messages,
  })
  snapshot = prepared.snapshot
  snapshot = await append(input.scope, snapshot, 'model.requested', {
    stepId: input.stepId,
    attempt: 1,
    bindingHash: await hashCanonicalValue({
      executionBinding: input.executionBinding,
      request: input.requestBinding,
      contextManifestHash: input.contextManifest.manifestHash,
    }),
  })
  snapshot = await append(input.scope, snapshot, 'budget.reserved', {
    stepId: input.stepId,
    modelCalls: 1,
    toolCalls: 0,
    tokens: Math.max(1, Math.floor(input.reservedTokens)),
  })
  return { snapshot, request: prepared.request }
}

export async function recordProseSemanticModelOutputV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ProseSemanticStepIdV1
  output: string
  request: Awaited<ReturnType<typeof beginProseSemanticStepV1>>['request']
  result?: ChatResult
  usedTokens: number
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[input.stepId]
  if (!step || step.status !== 'running' || step.attempt !== 1) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_de8e4ae17b437c5bcf597260", `正文语义步骤 ${sfErrorP02} 不在模型响应状态。`, {p0: sfErrorP02}))(`${(input.stepId)}`)
  }
  if (input.request.stepId !== input.stepId || input.request.attempt !== 1
    || input.request.scope.projectId !== input.scope.projectId
    || input.request.scope.worldId !== input.scope.worldId
    || input.request.scope.workId !== input.scope.workId) {
    throw new SfProjectCopyError("/source_55c16632a8f7e5ab7166f03b", '正文语义响应不属于原始请求的步骤或作用域。')
  }
  let snapshot = await recordCreationModelResponseV1({
    snapshot: input.snapshot, request: input.request, raw: input.output, result: input.result,
  })
  snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: input.stepId,
    attempt: 1,
    outputHash: await hashCanonicalValue(input.output),
  })
  snapshot = await append(input.scope, snapshot, 'budget.settled', {
    stepId: input.stepId,
    modelCalls: 1,
    toolCalls: 0,
    tokens: Math.max(0, Math.floor(input.usedTokens)),
  })
  return snapshot
}

export async function completeProseSemanticStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ProseSemanticStepIdV1
  artifactHash: string
}): Promise<AgentRunSnapshotV1> {
  return append(input.scope, input.snapshot, 'step.succeeded', {
    stepId: input.stepId,
    attempt: 1,
    outputHash: input.artifactHash,
  })
}

export async function failProseSemanticStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ProseSemanticStepIdV1
  code: string
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[input.stepId]
  if (!step || step.status !== 'running') return input.snapshot
  return append(input.scope, input.snapshot, 'step.failed', {
    stepId: input.stepId,
    attempt: step.attempt,
    code: input.code.trim().slice(0, 160) || 'prose_semantic_step_failed',
    retryable: false,
  })
}

function isProseGenerationCandidate(value: unknown): value is ProseGenerationCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Partial<ProseGenerationCandidateV1>
  const valid = candidate.version === 1
    && candidate.type === PROSE_GENERATION_CANDIDATE_TYPE_V1
    && typeof candidate.projectId === 'number'
    && typeof candidate.chapterId === 'number'
    && (candidate.operation === 'generate' || candidate.operation === 'continue' || (candidate.operation === 'quality-revise' && candidate.qualityRevision?.version === 1))
    && typeof candidate.sourceTextHash === 'string'
    && typeof candidate.outputText === 'string'
    && typeof candidate.outputTextHash === 'string'
    && candidate.gatewayEvidenceVersion === 3
    && typeof candidate.expectedContentHash === 'string'
    && typeof candidate.informationBoundaryHash === 'string'
    && (candidate.perspectiveCharacterId === undefined
      || candidate.perspectiveCharacterId === null
      || typeof candidate.perspectiveCharacterId === 'number')
    && (candidate.perspectiveFromChapter === undefined || typeof candidate.perspectiveFromChapter === 'boolean')
    && (candidate.semanticReview === undefined || (
      !!candidate.semanticReview
      && candidate.semanticReview.version === 1
      && candidate.semanticReview.initial?.type === 'prose-semantic-review'
      && candidate.semanticReview.final?.type === 'prose-semantic-review'
      && !!candidate.semanticReview.budget
    ))
    && !!candidate.durable
    && candidate.durable.stepId === PROSE_GENERATION_STEP_ID_V1
  if (!valid) return false
  try {
    candidate.contentRevision = parseWorkspaceContentRevisionV1(candidate.contentRevision)
    if (candidate.instructionLanguage !== undefined) candidate.instructionLanguage = parseProseInstructionLanguageV1(candidate.instructionLanguage)
    if (candidate.lengthObservation !== undefined) candidate.lengthObservation = parseProseLengthObservationV1(candidate.lengthObservation)
    if (candidate.taskLengthV2 !== undefined) {
      const evidence = candidate.taskLengthV2
      const keys = ['version', 'rootRef', 'selectedRoundRef', 'roundRefs', 'draftRef', 'lengthPlan', 'observation', 'disposition', 'reason']
      if (!evidence || Object.keys(evidence).sort().join('|') !== keys.sort().join('|') || evidence.version !== 'prose-task-candidate-v2'
        || !Array.isArray(evidence.roundRefs) || !evidence.roundRefs.length || !['ready', 'length-advisory', 'needs-attention', 'author-edited'].includes(evidence.disposition)
        || typeof evidence.reason !== 'string' || !Number.isSafeInteger(evidence.observation?.measuredWords) || evidence.observation.measuredWords < 0) return false
      parseTaskLengthPlanV1(evidence.lengthPlan)
    }
  } catch {
    return false
  }
  return true
}

export async function hashProseGenerationCandidateV1(
  candidate: Omit<ProseGenerationCandidateV1, 'durable'>,
): Promise<string> {
  if (candidate.operation === 'quality-revise') return hashCanonicalValue(candidate)
  // ContextManifestV3 already binds the exact response/candidate hash. Using
  // outputTextHash avoids a circular hash through durable.contextManifestHash.
  return candidate.outputTextHash
}

export async function persistProseGenerationCandidateV1(input: {
  scope: WorkspaceScope
  candidate: ProseGenerationCandidateV1
  recordRunCandidate?: true
}): Promise<{ conversation: AgentConversation & { id: number }; event: AgentEvent & { id: number } }> {
  const { durable, ...candidateBody } = input.candidate
  if (await hashProseGenerationCandidateV1(candidateBody) !== durable.candidateHash) {
    throw new SfProjectCopyError("/source_a2972f26698de50458d796c7", '正文生成候选 hash 不匹配。')
  }
  if (input.candidate.operation === 'quality-revise') {
    const snapshot = await readAgentRunV1(input.scope, durable.runId)
    if (!input.candidate.qualityRevision || !await verifyQualityRevisionEvidenceV1(input.candidate.qualityRevision, input.candidate.outputText)
      || !verifyQualityRevisionDurableEvidence(snapshot, input.candidate)
      || !await verifyQualityRevisionGatewayEvidence(input.scope, input.candidate)) throw new SfProjectCopyError("/source_3648c7d96d63a856d220a94d", '范围修订候选没有完整的保护与复核证据。')
  }
  if (input.candidate.semanticReview && !await verifySemanticReviewEvidence(input.candidate)) {
    throw new SfProjectCopyError("/source_fe36c271a26dece74c1fa5a1", '正文生成候选的语义评审证据无效。')
  }
  if (input.candidate.semanticReview) {
    const snapshot = await readAgentRunV1(input.scope, input.candidate.durable.runId)
    assertProseGenerationExecutionBindingsV1(snapshot)
    if (!verifySemanticReviewDurableEvidence(snapshot, input.candidate)) {
      throw new SfProjectCopyError("/source_ff2029446e837f10b42a4e0c", '正文生成候选的语义评审证据与 durable ledger 不一致。')
    }
  }
  const candidateRun = input.candidate.taskLengthV2 || input.recordRunCandidate ? await readAgentRunV1(input.scope, durable.runId) : null
  if (candidateRun && (!isProseGenerationRunV4(candidateRun) || !input.candidate.taskLengthV2 || !input.recordRunCandidate)) throw new SfProjectCopyError("/source_ed431c9a8193856f0cc0e475", '正文 V4 候选必须携带原篇幅证明并在同一事务发布。')
  await assertProseTaskCandidateV2(input.scope, input.candidate, candidateRun ?? undefined)
  const chapter = await db.chapters.get(input.candidate.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_4e4b45f291e4f7c2ac362795", '正文生成候选的章节不存在或越界。')
  }
  const now = Date.now()
  const conversation = stampNewRecord(input.scope, 'agentConversations', {
    projectId: input.scope.projectId,
    worldGroupId: input.candidate.worldGroupId,
    purpose: 'prose.candidate',
    title: `${input.candidate.operation === 'continue' ? '续写' : '生成正文'} · ${input.candidate.chapterTitle}`,
    status: 'archived',
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' }) as AgentConversation
  const write = () => db.transaction(
    'rw',
    input.recordRunCandidate ? agentRunScopeTransactionTablesV1(durable.runId, db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents)
      : scopeTransactionTables(db.agentConversations, db.agentEvents),
    async () => {
      const publication = input.recordRunCandidate ? await readVerifiedAgentRunInTransactionV1(input.scope, durable.runId) : null
      if (publication && (publication.projection.lastSequence !== candidateRun?.projection.lastSequence
        || publication.projection.steps[PROSE_GENERATION_STEP_ID_V1]?.status !== 'running')) throw new SfProjectCopyError("/source_b3fa20913a72bf6ec27d2952", '正文候选发布前 Run 已变化。')
      const conversationId = await db.agentConversations.add(conversation) as number
      const event = stampNewRecord(input.scope, 'agentEvents', {
        projectId: input.scope.projectId,
        conversationId,
        durableRunId: input.candidate.durable.runId,
        sequence: 1,
        kind: 'candidate',
        content: `正文生成候选 ${input.candidate.outputText.length} 字`,
        payload: JSON.stringify(input.candidate),
        createdAt: now,
      }, { owner: 'work' }) as AgentEvent
      const eventId = await db.agentEvents.add(event) as number
      if (publication) await appendPrivilegedAgentRunEventInTransactionV1(publication, parseAgentRunEventV1({
        version: 1, runId: durable.runId, sequence: publication.projection.lastSequence + 1,
        generation: publication.projection.generation, projectId: publication.run.projectId, worldGroupId: publication.run.worldGroupId ?? null,
        contractHash: publication.projection.contractHash, type: 'candidate.persisted', createdAt: now,
        payload: { stepId: PROSE_GENERATION_STEP_ID_V1, attempt: 1, candidateHash: durable.candidateHash, requiresConfirmation: true },
      }))
      return {
        conversation: { ...conversation, id: conversationId },
        event: { ...event, id: eventId },
      }
    },
  )
  return input.recordRunCandidate ? withAgentRunMutationLockV1(durable.runId, write) : write()
}

export async function recordProseGenerationCandidateV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: ProseGenerationCandidateV1
}): Promise<AgentRunSnapshotV1> {
  const durable = input.candidate.durable
  if (durable.runId !== input.snapshot.run.id) throw new SfProjectCopyError("/source_6592a40e1c69abdf77a56ab2", '正文生成候选 durable evidence 不匹配。')
  const { durable: _durable, ...candidateBody } = input.candidate
  if (await hashProseGenerationCandidateV1(candidateBody) !== durable.candidateHash) {
    throw new SfProjectCopyError("/source_a2972f26698de50458d796c7", '正文生成候选 hash 不匹配。')
  }
  assertProseGenerationExecutionBindingsV1(input.snapshot)
  if (requiresSemanticReview(input.snapshot) && !await verifySemanticReviewEvidence(input.candidate)) {
    throw new SfProjectCopyError("/source_ba081b6f6fe3101d5264db90", '正文生成候选缺少新鲜语义评审证据。')
  }
  if (requiresSemanticReview(input.snapshot)
    && !verifySemanticReviewDurableEvidence(input.snapshot, input.candidate)) {
    throw new SfProjectCopyError("/source_ff2029446e837f10b42a4e0c", '正文生成候选的语义评审证据与 durable ledger 不一致。')
  }
  const step = input.snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (!step || step.status !== 'running' || step.attempt !== durable.attempt) {
    throw new SfProjectCopyError("/source_d22023f338d40f7f9d28f00c", '正文生成 durable step 不在候选持久化状态。')
  }
  const alreadyResponded = input.snapshot.events.some(event => (
    event.type === 'model.responded'
      && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1
      && event.payload.attempt === durable.attempt
  ))
  let snapshot = input.snapshot
  if (!alreadyResponded) {
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: PROSE_GENERATION_STEP_ID_V1,
      attempt: durable.attempt,
      outputHash: durable.candidateHash,
    })
  }
  return append(input.scope, snapshot, 'candidate.persisted', {
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: durable.attempt,
    candidateHash: durable.candidateHash,
    requiresConfirmation: true,
  })
}

export async function readLatestProseGenerationCandidateV1(input: {
  scope: WorkspaceScope
  chapterId: number
  runId?: number
  operations?: ProseGenerationOperationV1[]
}): Promise<ProseGenerationCandidateV1 | null> {
  const events = await readOwnedRows<AgentEvent>(input.scope, 'agentEvents', { owner: 'work' })
  const matches = events
    .map(event => {
      try { return { event, value: JSON.parse(event.payload) as unknown } } catch { return null }
    })
    .filter((value): value is { event: AgentEvent; value: ProseGenerationCandidateV1 } => (
      !!value
      && isProseGenerationCandidate(value.value)
      && value.value.chapterId === input.chapterId
      && (input.runId === undefined || value.value.durable.runId === input.runId)
      && value.value.projectId === input.scope.projectId
      && (input.operations ?? ['generate', 'continue']).includes(value.value.operation)
    ))
    .sort((left, right) => right.event.createdAt - left.event.createdAt)
  return matches[0]?.value ?? null
}

export interface InterruptedProseGenerationV1 {
  version: 'prose-interrupted-response-v1'
  outputText: string
  completion: 'cancelled' | 'failed' | 'unknown'
  message: string
  /** Missing on historical payloads means not recorded, never zero. */
  observedUsage?: TokenUsage | null
  usageBasis?: 'provider-observed' | 'unknown'
  /** An interruption retains the original reservation, not a final invoice. */
  budgetTokenBasis?: 'reserved'
}

/** Keep the received bytes as run evidence. This is never a candidate or an adoption. */
export async function recordInterruptedProseGenerationV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  response: InterruptedProseGenerationV1
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (!step || step.status !== 'running') throw new SfProjectCopyError("/source_d2d7b9e0b3eaf882e4213523", '中断片段缺少正在执行的正文步骤。')
  const response = structuredClone(input.response)
  const declaresUsage = Object.prototype.hasOwnProperty.call(response, 'observedUsage')
  if (!declaresUsage && (response.usageBasis != null || response.budgetTokenBasis != null)) throw new SfProjectCopyError("/source_ef6ebd514f655cd0ea9fa3c2", '正文用量依据缺少原始观测字段。')
  if (declaresUsage) {
    response.observedUsage = parseObservedProseUsageV1(response.observedUsage)
    response.usageBasis = response.observedUsage ? 'provider-observed' : 'unknown'
    response.budgetTokenBasis = 'reserved'
  }
  const recorded = await recordAgentRunArtifactV1({
    scope: input.scope,
    runId: input.snapshot.run.id,
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: step.attempt,
    artifactKind: 'raw-response',
    content: declaresUsage ? canonicalStringify(response) : JSON.stringify(response),
    expectedLastSequence: input.snapshot.projection.lastSequence,
  })
  return recorded.snapshot
}

/** A historical fragment may be read after refresh, with no write authority. */
export async function readLatestInterruptedProseGenerationV1(input: {
  scope: WorkspaceScope
  chapterId: number
}): Promise<(InterruptedProseGenerationV1 & { operation: ProseGenerationOperationV1 }) | null> {
  const chapter = await db.chapters.get(input.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) return null
  const runs = await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' })
  const matching = runs.filter(run => {
    try {
      const contract = JSON.parse(run.contractJson)
      return contract.scope?.chapterIds?.length === 1 && contract.scope.chapterIds[0] === input.chapterId
        && contract.executionBindings?.some((binding: { stepId: string }) => binding.stepId === PROSE_GENERATION_STEP_ID_V1)
    } catch { return false }
  }).sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))
  const latest = matching[0]
  if (!latest?.id) return null
  const snapshot = await readAgentRunV1(input.scope, latest.id)
  if (snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]?.status !== 'failed') return null
  const evidence = [...snapshot.events].reverse().find(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'raw-response' && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1
    && event.payload.attempt === snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]?.attempt)
  if (!evidence || evidence.type !== 'evidence.artifact.recorded') return null
  const content = await readAgentRunArtifactExactV1({ projectId: input.scope.projectId, artifactKind: 'raw-response', contentHash: evidence.payload.contentHash })
  let row: InterruptedProseGenerationV1
  try { row = JSON.parse(content) } catch { return null }
  if (!row || row.version !== 'prose-interrupted-response-v1' || typeof row.outputText !== 'string'
    || !['cancelled', 'failed', 'unknown'].includes(row.completion) || typeof row.message !== 'string') return null
  if (Object.prototype.hasOwnProperty.call(row, 'observedUsage')) {
    if (snapshot.events.some(event => event.type === 'model.responded'
      && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1 && event.payload.attempt === evidence.payload.attempt)) return null
    row.observedUsage = parseObservedProseUsageV1(row.observedUsage)
    if (row.usageBasis !== (row.observedUsage ? 'provider-observed' : 'unknown') || row.budgetTokenBasis !== 'reserved') throw new SfProjectCopyError("/source_77f86698f6e0b3391d74a2b4", '中断正文用量观测的来源或预算依据不一致。')
  } else if (row.usageBasis != null || row.budgetTokenBasis != null) throw new SfProjectCopyError("/source_5dadd370405b887d821b43bb", '中断正文用量依据缺少原始观测字段。')
  return { ...row, operation: snapshot.contract.objective.startsWith('续写') ? 'continue' : 'generate' }
}

/** Preserve the generation receipt and append an explicit author revision before adoption. */
export async function reviseProseGenerationCandidateV1(input: {
  scope: WorkspaceScope
  candidate: ProseGenerationCandidateV1
  outputText: string
  authority?: { assertCommitAuthority: () => Promise<void>; recordRevision: (candidateHash: string) => Promise<void> }
}): Promise<ProseGenerationCandidateV1> {
  const previous = input.candidate
  if (previous.operation === 'quality-revise') throw new SfProjectCopyError("/source_e273556a5cdc6020a7e57e8e", '范围修订不能直接编辑整章候选；请在作者原稿中修改或重新选择修订范围。')
  const outputText = input.outputText
  if (!normalizeProseForEditorV1(outputText).trim()) throw new SfProjectCopyError("/source_28f23111d15c480b6676f913", '正文候选不能为空。')
  if (outputText === previous.outputText) return previous
  const chapter = await db.chapters.get(previous.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_ab72b62ff79723ced681cd3c", '正文候选的章节不存在或越界。')
  }
  await assertWorkspaceContentRevisionFreshV1(previous.contentRevision, {
    scope: input.scope, worldGroupId: previous.worldGroupId,
  })
  if (!await isProseGenerationCandidateCurrentV1(previous)) throw new SfProjectCopyError("/source_3226f501a15d2908e41a4643", '正文候选已过期，请重新生成。')
  const outputTextHash = await hashCanonicalValue(outputText)
  const taskLengthV2 = previous.taskLengthV2 ? await (await import('./prose-length-task-v2')).reviseProseTaskEvidenceV2({
    scope: input.scope, runId: previous.durable.runId, evidence: previous.taskLengthV2, previousText: previous.outputText, text: outputText,
  }) : undefined
  const revised: ProseGenerationCandidateV1 = {
    ...previous,
    ...(taskLengthV2 ? { taskLengthV2 } : {}),
    outputText,
    outputTextHash,
    expectedContentHash: await hashChapterText(plainTextToHtml(previous.operation === 'continue'
      ? [normalizeChapterText(chapter.content ?? ''), normalizeProseForEditorV1(outputText)].filter(Boolean).join('\n')
      : normalizeProseForEditorV1(outputText))),
    durable: { ...previous.durable, candidateHash: outputTextHash },
  }
  if (!await isProseGenerationCandidateCurrentV1(revised)) {
    throw new SfProjectCopyError("/source_99cd4200f4fab01c8f3607b0", '修订内容未通过信息边界校验，或旧候选需要重新评审。')
  }
  const events = await readOwnedRows<AgentEvent>(input.scope, 'agentEvents', { owner: 'work' })
  const event = events.find(row => {
    try {
      const value = JSON.parse(row.payload)
      return row.kind === 'candidate' && row.durableRunId === previous.durable.runId
        && isProseGenerationCandidate(value)
        && value.durable.candidateHash === previous.durable.candidateHash
        && value.chapterId === previous.chapterId
    } catch { return false }
  })
  if (!event?.id) throw new SfProjectCopyError("/source_5d2f3f4b89ac4ddf41bfe18d", '未找到可修订的正文候选。')
  if (await hashCanonicalValue(JSON.parse(event.payload)) !== await hashCanonicalValue(previous)) {
    throw new SfProjectCopyError("/source_b1bd726571da5e38dfbdb7b2", '正文候选与已保存的证据不一致。')
  }
  await db.transaction('rw', scopeTransactionTables(db.agentEvents, db.agentRuns, db.agentRunEvents,
    ...(input.authority ? [db.snapshots] : [])), async () => {
    await input.authority?.assertCommitAuthority()
    const snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, previous.durable.runId)
    assertProseGenerationExecutionBindingsV1(snapshot)
    if (requiresSemanticReview(snapshot)) throw new SfProjectCopyError("/source_d2088d91a8652290a811927b", '该候选需要重新语义评审，不能直接修订采纳。')
    const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
    const latestEvent = await db.agentEvents.get(event.id!)
    if (step?.status !== 'awaiting_confirmation'
      || step.candidateHash !== previous.durable.candidateHash
      || latestEvent?.payload !== event.payload) throw new SfProjectCopyError("/source_949eea01dd14ef3bc0075032", '正文候选已变化，请重新确认。')
    await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
      version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
      generation: snapshot.projection.generation, projectId: snapshot.run.projectId,
      worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.run.contractHash,
      type: 'candidate.revised', createdAt: Date.now(),
      payload: { stepId: PROSE_GENERATION_STEP_ID_V1, attempt: step.attempt,
        previousCandidateHash: previous.durable.candidateHash, candidateHash: outputTextHash },
    }))
    await db.agentEvents.update(event.id!, {
      content: `作者修订正文候选 ${outputText.length} 字`, payload: JSON.stringify(revised),
    })
    await input.authority?.recordRevision(outputTextHash)
    await input.authority?.assertCommitAuthority()
  })
  return revised
}

export async function isProseGenerationCandidateCurrentV1(
  candidate: ProseGenerationCandidateV1,
): Promise<boolean> {
  const chapter = await db.chapters.get(candidate.chapterId)
  if (!chapter || await keepProseIntegrityAlive(hashChapterText(chapter.content ?? '')) !== candidate.sourceTextHash) return false
  if (candidate.operation === 'quality-revise' && (!candidate.qualityRevision
    || candidate.qualityRevision.sourceHtmlHash !== await keepProseIntegrityAlive(sha256Text(chapter.content ?? ''))
    || !await keepProseIntegrityAlive(verifyQualityRevisionEvidenceV1(candidate.qualityRevision, candidate.outputText)))) return false
  const { durable, ...candidateBody } = candidate
  if (await keepProseIntegrityAlive(hashProseGenerationCandidateV1(candidateBody)) !== durable.candidateHash) return false
  if (candidate.semanticReview && !await verifySemanticReviewEvidence(candidate)) return false
  let scope: WorkspaceScope
  try {
    scope = await resolveScopeForCandidate(candidate)
    const taskRun = await readAgentRunV1(scope, candidate.durable.runId)
    if (isProseGenerationRunV4(taskRun) !== Boolean(candidate.taskLengthV2)) return false
    await assertProseTaskCandidateV2(scope, candidate, taskRun)
  } catch {
    return false
  }
  if (candidate.operation === 'quality-revise') {
    const snapshot = await readAgentRunV1(scope, candidate.durable.runId)
    if (!verifyQualityRevisionDurableEvidence(snapshot, candidate)
      || !await verifyQualityRevisionGatewayEvidence(scope, candidate)
      || candidate.qualityRevision!.plan.scope.workId !== scope.workId
      || candidate.qualityRevision!.plan.scope.worldId !== scope.worldId
      || candidate.qualityRevision!.plan.chapterId !== candidate.chapterId) return false
    try { await assertWorkspaceContentRevisionFreshV1(candidate.contentRevision, { scope, worldGroupId: candidate.worldGroupId }) } catch { return false }
  }
  if (candidate.semanticReview) {
    try {
      scope = await resolveScopeForCandidate(candidate)
      const snapshot = await readAgentRunV1(scope, candidate.durable.runId)
      assertProseGenerationExecutionBindingsV1(snapshot)
      if (!verifySemanticReviewDurableEvidence(snapshot, candidate)) return false
    } catch {
      return false
    }
  }
  if (
    candidate.perspectiveFromChapter
    && (chapter.perspectiveCharacterId ?? null) !== (candidate.perspectiveCharacterId ?? null)
  ) return false
  try {
    scope ??= await resolveScopeForCandidate(candidate)
    const boundary = await buildChapterInformationBoundaryV1({
      scope,
      chapterId: candidate.chapterId,
      outlineNodeId: chapter.outlineNodeId,
      worldGroupId: candidate.worldGroupId,
      perspectiveCharacterId: candidate.perspectiveCharacterId ?? null,
      ...(candidate.instructionLanguage === undefined ? {} : { analysisProtocol: MULTILINGUAL_PROSE_BOUNDARY_V1 }),
    })
    return boundary.manifestHash === candidate.informationBoundaryHash
      && validateProseInformationBoundaryV1(candidate.outputText, boundary, candidate.instructionLanguage?.locale).length === 0
  } catch {
    return false
  }
}

async function resolveScopeForCandidate(candidate: ProseGenerationCandidateV1): Promise<WorkspaceScope> {
  const chapter = await db.chapters.get(candidate.chapterId)
  const workId = (chapter as (Chapter & { workId?: number }) | undefined)?.workId
  if (workId != null) {
    const work = await db.works.get(workId)
    if (work?.id != null && work.projectId === candidate.projectId) {
      return { projectId: candidate.projectId, worldId: work.worldId, workId: work.id }
    }
  }
  throw new SfProjectCopyError("/source_28ee6e50ccc8c38139270661", '正文候选来源章节缺少当前 Work 身份。')
}

/** Recover an event-store crash window without calling the model again. */
export async function recoverProseGenerationCandidateV1(input: {
  scope: WorkspaceScope
  candidate: ProseGenerationCandidateV1
}): Promise<AgentRunSnapshotV1 | null> {
  if (!await isProseGenerationCandidateCurrentV1(input.candidate)) return null
  const snapshot = await readAgentRunV1(input.scope, input.candidate.durable.runId)
  assertProseGenerationExecutionBindingsV1(snapshot)
  if (['completed', 'failed', 'cancelled', 'recovery_required'].includes(snapshot.projection.state)) return null
  if (requiresSemanticReview(snapshot) && (
    !await verifySemanticReviewEvidence(input.candidate)
      || !verifySemanticReviewDurableEvidence(snapshot, input.candidate)
  )) return null
  const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (step?.candidateHash === input.candidate.durable.candidateHash) return snapshot
  if (step?.status !== 'running') return null
  return recordProseGenerationCandidateV1({
    scope: input.scope,
    snapshot,
    candidate: input.candidate,
  })
}

export async function failProseGenerationStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  code: string
  retryable?: boolean
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (!step || !['running', 'scheduled'].includes(step.status)) return input.snapshot
  let snapshot = input.snapshot
  if (step.status === 'scheduled') {
    snapshot = await append(input.scope, snapshot, 'step.started', {
      stepId: PROSE_GENERATION_STEP_ID_V1,
      attempt: 1,
    })
  }
  return append(input.scope, snapshot, 'step.failed', {
    stepId: PROSE_GENERATION_STEP_ID_V1,
    attempt: step.status === 'scheduled' ? 1 : step.attempt,
    code: input.code.slice(0, 160),
    retryable: input.retryable ?? true,
  })
}

export async function markProseGenerationStaleV1(input: {
  scope: WorkspaceScope
  runId: number
  reason: string
}): Promise<AgentRunSnapshotV1> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (!step?.candidateHash || step.status === 'stale' || ['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) {
    return snapshot
  }
  return append(input.scope, snapshot, 'candidate.staled', {
    stepId: PROSE_GENERATION_STEP_ID_V1,
    candidateHash: step.candidateHash,
    reason: input.reason.slice(0, 1_000),
  })
}

export async function rejectProseGenerationCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: ProseGenerationCandidateV1
  authority?: { assertCommitAuthority: (transaction?: Transaction) => Promise<void>;
    tables?: readonly Table[];
    recordDecision: (snapshot: AgentRunSnapshotV1, transaction: Transaction) => Promise<void> }
}): Promise<AgentRunSnapshotV1> {
  return withAgentRunMutationLockV1(input.runId, () => db.transaction('rw',
    scopeTransactionTables(db.agentRuns, db.agentRunEvents, ...(input.authority ? [db.snapshots, ...(input.authority.tables ?? [])] : [])), async transaction => {
    let snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
    await input.authority?.assertCommitAuthority(transaction)
    assertProseGenerationExecutionBindingsV1(snapshot)
    if (input.candidate.durable.runId !== snapshot.run.id) throw new SfProjectCopyError("/source_060e5a37d83632976dfeac44", '正文候选与运行不一致。')
    const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
    if (step?.candidateHash !== input.candidate.durable.candidateHash) return snapshot
    if (['completed', 'failed', 'cancelled', 'recovery_required'].includes(snapshot.projection.state)) return snapshot
    const record = appendAdoptionInTransaction
    if (step.status === 'stale' && snapshot.projection.state === 'paused') {
      snapshot = await record(input.scope, snapshot, 'run.cancelled', { reason: 'author-discarded-stale-prose-candidate' })
      await input.authority?.recordDecision(snapshot, transaction)
      await input.authority?.assertCommitAuthority(transaction)
      return snapshot
    }
    if (step.status === 'awaiting_confirmation') {
      snapshot = await record(input.scope, snapshot, 'confirmation.recorded', {
        stepId: PROSE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        decision: 'reject',
      })
    } else if (!(step.status === 'failed' && step.confirmation === 'reject')) return snapshot
    if (snapshot.contract.executionBindings?.some(binding => binding.stepId === PROSE_GENERATION_STEP_ID_V1 && binding.skillId === 'prose.quality-revise')) {
      snapshot = await record(input.scope, snapshot, 'run.cancelled', { reason: 'author-rejected-quality-revision' })
    } else {
      snapshot = await record(input.scope, snapshot, 'run.failed', { code: 'author_rejected', retryable: false })
    }
    await input.authority?.recordDecision(snapshot, transaction)
    await input.authority?.assertCommitAuthority(transaction)
    return snapshot
  }))
}

async function prosePostStateHash(input: { scope: WorkspaceScope; chapterId: number }): Promise<string> {
  const chapter = await db.chapters.get(input.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_9ca040f334e10cd9802f2f54", '正文生成终态校验找不到章节。')
  }
  return Dexie.waitFor(hashCanonicalValue({
    version: 1,
    chapterId: input.chapterId,
    content: chapter.content,
    wordCount: chapter.wordCount,
  }))
}

export async function commitProseGenerationAdoptionV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: ProseGenerationCandidateV1
  contentHtml: string
  wordCount: number
  authority?: { operationId: string; assertCommitAuthority: (transaction?: Transaction) => Promise<void>;
    tables?: readonly Table[];
    recordDecision: (verification: { snapshot: AgentRunSnapshotV1; receiptHash: string; adopted: AdoptResult }, transaction: Transaction) => Promise<void> }
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; receipt?: VerificationReceiptV1 }> {
  const { authority, ...prepared } = input
  input = structuredClone(prepared)
  if (input.runId !== input.candidate.durable.runId) throw new SfProjectCopyError("/source_ce525c5a156c9b6111cb2c4c", '正文候选与 Run 不一致。')
  const intentBody = {
    version: 1, ...(authority ? { operationId: authority.operationId } : {}), candidateHash: input.candidate.durable.candidateHash,
    chapterId: input.candidate.chapterId, operation: input.candidate.operation,
    sourceTextHash: input.candidate.sourceTextHash,
    contentHtml: input.contentHtml, wordCount: input.wordCount,
  }
  const intentHash = await hashCanonicalValue(intentBody)
  const previous = await readAgentRunV1(input.scope, input.runId)
  const taskProof = await assertProseTaskCandidateV2(input.scope, input.candidate, previous)
  const frame = observeDuplicatedProseFrameV1(input.candidate.outputText)
  if (frame) throw new Error(frame.message)
  if (input.candidate.taskLengthV2?.disposition === 'needs-attention') throw new SfProjectCopyError('/source_cfc6908098a5dbbfc57d49de', '该 AI 正文仍需核对。可保留、拒绝，或由作者编辑后明确采用，不会自动重发。')
  if (previous.projection.state === 'completed' && previous.projection.terminalReceiptHash) {
    const { durable, ...body } = input.candidate
    const chapter = await db.chapters.get(input.candidate.chapterId)
    const started = previous.events.find(event => event.type === 'adoption.started'
      && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1
      && event.payload.candidateHash === durable.candidateHash && event.payload.intentHash === intentHash)
    const committed = previous.events.find(event => event.type === 'adoption.committed'
      && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1
      && event.payload.candidateHash === durable.candidateHash)
    if (input.runId !== durable.runId || await hashProseGenerationCandidateV1(body) !== durable.candidateHash
      || !started || !committed || !chapter
      || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })
      || chapter.content !== input.contentHtml || chapter.wordCount !== input.wordCount) {
      throw new SfProjectCopyError("/source_abf2a21e551484ec870ec93e", '正文完成证明与原确认载荷或当前正式正文不一致，不能重放采纳。')
    }
    return { snapshot: previous, receiptHash: previous.projection.terminalReceiptHash }
  }
  if (input.candidate.operation === 'quality-revise' && input.candidate.qualityRevision) {
    const protectionError = qualityRevisionProtectionErrorV1(input.candidate.qualityRevision.plan, input.candidate.outputText)
    if (protectionError) throw new Error(protectionError)
  }
  if (input.candidate.operation === 'quality-revise' && input.contentHtml !== input.candidate.qualityRevision?.contentHtml) throw new SfProjectCopyError("/source_bf980eccb2317337dbe7911a", '范围修订待写回的富文本与冻结候选不一致。')
  try {
    await assertWorkspaceContentRevisionFreshV1(input.candidate.contentRevision, {
      scope: input.scope,
      worldGroupId: input.candidate.worldGroupId,
    })
  } catch (error) {
    await markProseGenerationStaleV1({
      scope: input.scope,
      runId: input.runId,
      reason: error instanceof Error ? error.message : 'content_revision_changed',
    })
    throw ((sfErrorP0) => new SfProjectCopyError("/source_2cad4f2860647c2c94f211d2", `正文候选已过期：${sfErrorP0}`, {p0: sfErrorP0}))(`${(error instanceof Error ? error.message : String(error))}`)
  }
  await assertContextGatewayCandidateAdoptableV1({
    skill: getAgentSkillV1(`prose.${input.candidate.operation}${taskProof ? '.v2' : ''}`, 'prose'),
    writeTarget: 'chapters.content',
    scope: input.scope,
    worldGroupId: input.candidate.worldGroupId,
    chapterId: input.candidate.chapterId,
    characterId: input.candidate.perspectiveCharacterId ?? null,
    runId: input.runId,
    stepId: input.candidate.durable.stepId,
    attempt: input.candidate.durable.attempt,
    candidateHash: input.candidate.durable.candidateHash,
    contextManifestHash: input.candidate.durable.contextManifestHash,
    ...(taskProof ? { sourceGeneration: taskProof.sourceGeneration } : {}),
  })
  if (!await isProseGenerationCandidateCurrentV1(input.candidate)) {
    await markProseGenerationStaleV1({
      scope: input.scope,
      runId: input.runId,
      reason: getProjectCopy().text('/source_dab9b5efe136256214831320'),
    })
    throw new SfProjectCopyError("/source_4546eb594ae37798b99f0794", '章节正文已变化，这批正文候选已过期；请重新生成。')
  }
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  assertProseGenerationExecutionBindingsV1(snapshot)
  if (requiresSemanticReview(snapshot) && (
    !await verifySemanticReviewEvidence(input.candidate)
      || !verifySemanticReviewDurableEvidence(snapshot, input.candidate)
  )) {
    throw new SfProjectCopyError("/source_b935edee305e3855b0975cc1", '正文候选没有通过当前合同要求的语义评审。')
  }
  const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (!step || step.status !== 'awaiting_confirmation' || step.candidateHash !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_a6f74b503e65dfacc2abec39", '正文生成候选不在等待作者确认状态。')
  }
  const outputContentHash = await hashChapterText(input.contentHtml)
  if (outputContentHash !== input.candidate.expectedContentHash) {
    if (authority) throw new SfProjectCopyError('/source_f59c648034206a52e7e7624e', '预览的正文与原候选确认不一致。')
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: PROSE_GENERATION_STEP_ID_V1,
      candidateHash: input.candidate.durable.candidateHash,
      decision: 'adopt',
    })
    snapshot = await append(input.scope, snapshot, 'adoption.rejected', {
      stepId: PROSE_GENERATION_STEP_ID_V1,
      candidateHash: input.candidate.durable.candidateHash,
      code: 'prose_adoption_output_mismatch',
    })
    throw new SfProjectCopyError("/source_ae1701982593a5d45982079a", '正文编辑器的待写入内容与作者确认的候选不一致。')
  }
  await assertProseTerminalCandidateEvidence(input, snapshot)
  const preflightSequence = snapshot.projection.lastSequence
  return withAgentRunMutationLockV1(input.runId, () => db.transaction(
    'rw',
    agentRunScopeTransactionTablesV1(input.runId,
      ...adoptionTransactionTablesV1('chapters', { content: input.contentHtml, wordCount: input.wordCount }),
      ...contentRevisionTableSpecsV1().map(spec => spec.table),
      db.characterDrivenPlans, db.agentRuns, db.agentRunEvents, ...(authority ? [db.snapshots, ...(authority.tables ?? [])] : []),
    ),
    async transaction => {
      await authority?.assertCommitAuthority(transaction)
      snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      if (snapshot.projection.lastSequence !== preflightSequence) {
        throw new SfProjectCopyError("/source_cb67971a9b773e4b317abbeb", '正文 Run 已推进，请重新读取原候选后确认。')
      }
      await assertWorkspaceContentRevisionFreshV1(input.candidate.contentRevision, {
        scope: input.scope, worldGroupId: input.candidate.worldGroupId, transaction,
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'confirmation.recorded', {
        stepId: PROSE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        decision: 'adopt',
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'adoption.started', {
        stepId: PROSE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        intentHash,
      })
      const result = await adopt({
        projectId: input.scope.projectId,
        scope: input.scope,
        target: 'chapters',
        recordId: input.candidate.chapterId,
        mode: 'replace',
        data: {
          content: input.contentHtml,
          wordCount: input.wordCount,
        },
        compareAndSet: {
          kind: 'chapter-source-text-hash',
          expectedHash: input.candidate.sourceTextHash,
          ...(input.candidate.qualityRevision ? { expectedContentHash: input.candidate.qualityRevision.sourceHtmlHash } : {}),
          textNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION,
        },
      }, { transaction, bindChapterContentTransaction: true })
      if (!result.written.some(item => item.id === input.candidate.chapterId && item.fields.includes('content'))
        || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length) {
        throw new ProjectCopyDiagnosticError(result.skipped[0]?.reason || new ProjectCopyText('/source_1d21fa39bbbc4f65448f8493', '正文候选没有完整写入章节。'))
      }
      const writtenChapter = await transaction.table<Chapter, number>(db.chapters.name).get(input.candidate.chapterId)
      if (!writtenChapter || writtenChapter.content !== input.contentHtml || writtenChapter.wordCount !== input.wordCount) {
        throw new SfProjectCopyError("/source_fc079c312c89d3aed0166ea5", '正文写入后的完整 HTML 或字数与冻结确认不一致。')
      }
      const adoptionHash = await Dexie.waitFor(hashCanonicalValue({
        version: 1,
        candidateHash: input.candidate.durable.candidateHash,
        chapterId: input.candidate.chapterId,
        sourceTextHash: input.candidate.sourceTextHash,
        outputContentHash,
        wordCount: input.wordCount,
      }))
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'adoption.committed', {
        stepId: PROSE_GENERATION_STEP_ID_V1,
        candidateHash: input.candidate.durable.candidateHash,
        adoptionHash,
      })
      snapshot = await appendAdoptionInTransaction(input.scope, snapshot, 'step.succeeded', {
        stepId: PROSE_GENERATION_STEP_ID_V1,
        attempt: input.candidate.durable.attempt,
        outputHash: input.candidate.durable.candidateHash,
      })
      const verification = await verifyProseGenerationRunState({
        scope: input.scope,
        runId: input.runId,
        candidate: input.candidate,
        snapshot,
      }, appendAdoptionInTransaction)
      await authority?.recordDecision({ ...verification, adopted: result }, transaction)
      await authority?.assertCommitAuthority(transaction)
      return verification
    },
  ))
}

async function assertProseTerminalCandidateEvidence(input: {
  scope: WorkspaceScope
  runId: number
  candidate: ProseGenerationCandidateV1
}, snapshot: AgentRunSnapshotV1): Promise<void> {
  await assertProseTaskCandidateV2(input.scope, input.candidate, snapshot)
  if (input.candidate.operation === 'quality-revise') {
    const state = snapshot
    if (!input.candidate.qualityRevision || !await verifyQualityRevisionEvidenceV1(input.candidate.qualityRevision, input.candidate.outputText)
      || !verifyQualityRevisionDurableEvidence(state, input.candidate)
      || !await verifyQualityRevisionGatewayEvidence(input.scope, input.candidate)) throw new SfProjectCopyError("/source_84ef465818f47ddaf5ad35f0", '范围修订保护与复核证据不一致，不能通过终验。')
  }
  assertProseGenerationExecutionBindingsV1(snapshot)
  const semanticRequired = requiresSemanticReview(snapshot)
  if (semanticRequired && (
    !await verifySemanticReviewEvidence(input.candidate)
      || !verifySemanticReviewDurableEvidence(snapshot, input.candidate)
  )) {
    throw new SfProjectCopyError("/source_e8a4c8ced9a998fa855e265e", '正文生成终态校验发现语义评审证据缺失、过期或被篡改。')
  }
}

export async function verifyProseGenerationRunV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: ProseGenerationCandidateV1
  snapshot?: AgentRunSnapshotV1
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; receipt?: VerificationReceiptV1 }> {
  const snapshot = input.snapshot ?? await readAgentRunV1(input.scope, input.runId)
  await assertProseTerminalCandidateEvidence(input, snapshot)
  return verifyProseGenerationRunState({ ...input, snapshot })
}

async function verifyProseGenerationRunState(input: {
  scope: WorkspaceScope
  runId: number
  candidate: ProseGenerationCandidateV1
  snapshot: AgentRunSnapshotV1
}, writeEvent: typeof append = append): Promise<{
  snapshot: AgentRunSnapshotV1; receiptHash: string; receipt?: VerificationReceiptV1
}> {
  let snapshot = input.snapshot
  if (snapshot.projection.state === 'completed' && snapshot.run.terminalReceiptHash) {
    return { snapshot, receiptHash: snapshot.run.terminalReceiptHash }
  }
  const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  assertProseGenerationExecutionBindingsV1(snapshot)
  const semanticRequired = requiresSemanticReview(snapshot)
  const adoption = snapshot.events.find(event => (
    event.type === 'adoption.committed'
      && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1
      && event.payload.candidateHash === input.candidate.durable.candidateHash
  ))
  const adoptionRecord = (await db.agentRunEvents.where('runId').equals(input.runId).toArray())
    .find(event => {
      if (event.type !== 'adoption.committed' || event.id == null) return false
      try {
        const payload = JSON.parse(event.payloadJson) as Record<string, unknown>
        return payload.stepId === PROSE_GENERATION_STEP_ID_V1
          && payload.candidateHash === input.candidate.durable.candidateHash
      } catch {
        return false
      }
    })
  if (!step || step.status !== 'succeeded' || !adoption || adoptionRecord?.id == null) {
    throw new SfProjectCopyError("/source_d3aa5eb4905aea90abe05b7a", '正文生成 durable 运行尚未满足终态验证条件。')
  }
  const chapter = await db.chapters.get(input.candidate.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_5c149c90c7dc760329b33cf3", '正文生成终态校验找不到来源章节。')
  }
  if (await Dexie.waitFor(hashChapterText(chapter.content ?? '')) !== input.candidate.expectedContentHash) {
    throw new SfProjectCopyError("/source_f685db4c616201bf388808e6", '正文生成终态校验发现章节正文与候选不一致。')
  }
  const currentBoundary = await buildChapterInformationBoundaryV1({
    scope: input.scope,
    chapterId: input.candidate.chapterId,
    outlineNodeId: chapter.outlineNodeId,
    worldGroupId: input.candidate.worldGroupId,
    perspectiveCharacterId: input.candidate.perspectiveCharacterId ?? null,
    ...(input.candidate.instructionLanguage === undefined ? {} : { analysisProtocol: MULTILINGUAL_PROSE_BOUNDARY_V1 }),
  })
  if (
    currentBoundary.manifestHash !== input.candidate.informationBoundaryHash
    || validateProseInformationBoundaryV1(input.candidate.outputText, currentBoundary, input.candidate.instructionLanguage?.locale).length > 0
  ) throw new SfProjectCopyError("/source_6a0d9e1f22508ffca025ffef", '正文生成终态校验发现信息边界已变化或候选包含提前泄漏。')
  const verifierSetVersion = isProseGenerationRunV4(snapshot) ? PROSE_GENERATION_VERIFIER_SET_V4 : semanticRequired
    ? PROSE_GENERATION_VERIFIER_SET_V3
    : PROSE_GENERATION_VERIFIER_SET_V2
  snapshot = await writeEvent(input.scope, snapshot, 'verification.started', {
    verifierSetVersion,
  })
  const postStateHash = await prosePostStateHash({
    scope: input.scope,
    chapterId: input.candidate.chapterId,
  })
  const receipt = await Dexie.waitFor(createVerificationReceiptV1({
    version: 1,
    runId: input.runId,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [...new Set([
      input.candidate.durable.contextManifestHash,
      ...(input.candidate.qualityRevision ? [input.candidate.qualityRevision.recheckManifestHash] : []),
      ...(input.candidate.semanticReview ? [
        input.candidate.semanticReview.initial.contextManifestHash,
        input.candidate.semanticReview.final.contextManifestHash,
      ] : []),
    ])],
    candidateHashes: [input.candidate.durable.candidateHash],
    adoptionEventIds: [adoptionRecord.id],
    postStateHash,
    verifierSetVersion,
    ...(input.candidate.semanticReview ? {
      semanticVerifier: {
        provider: input.candidate.semanticReview.final.reviewer.provider,
        model: input.candidate.semanticReview.final.reviewer.model,
        promptVersion: input.candidate.semanticReview.final.reviewer.promptVersion,
      },
    } : {}),
    criteria: [
      { id: 'prose-generation.candidate', status: 'passed', evidenceRefs: [`candidate:${input.candidate.durable.candidateHash}`] },
      {
        id: 'prose-generation.information-boundary',
        status: 'passed' as const,
        evidenceRefs: [`information-boundary:${input.candidate.informationBoundaryHash}`],
      },
      ...(semanticRequired ? [{
        id: 'prose-generation.semantic-review',
        status: 'passed' as const,
        evidenceRefs: [
          `semantic-review:${input.candidate.semanticReview!.final.artifactHash}`,
          ...(input.candidate.semanticReview!.revision
            ? [`semantic-revision:${input.candidate.semanticReview!.revision.artifactHash}`]
            : []),
        ],
      }] : []),
      ...(input.candidate.taskLengthV2 ? [{ id: 'prose-generation.length-intent', status: 'passed' as const,
        evidenceRefs: [`task-root:${input.candidate.taskLengthV2.rootRef.contentHash}`, `draft:${input.candidate.taskLengthV2.draftRef.contentHash}`,
          `length:${input.candidate.taskLengthV2.disposition}:${input.candidate.taskLengthV2.observation.measuredWords}`] }] : []),
      { id: 'prose-generation.confirmed', status: 'passed', evidenceRefs: [`run:${input.runId}:confirmation`] },
      ...(input.candidate.qualityRevision ? [
        { id: 'quality-revision.scope', status: 'passed' as const, evidenceRefs: [`plan:${input.candidate.qualityRevision.plan.planHash}`] },
        { id: 'quality-revision.recheck', status: 'passed' as const, evidenceRefs: [`recheck:${input.candidate.qualityRevision.recheck.artifactHash}`] },
      ] : []),
      { id: 'prose-generation.adopted', status: 'passed', evidenceRefs: [`event:${adoptionRecord.id}`] },
      { id: 'prose-generation.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  }))
  snapshot = await writeEvent(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  return { snapshot, receiptHash: receipt.receiptHash, receipt }
}
