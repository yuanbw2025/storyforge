import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../../db/schema'
import type { ChapterMemoryInstructionsV1 } from '../../ai/chapter-memory/instructions'
import { chapterOrganizationPromptBindingV1, type ChapterOrganizationInstructionLanguageV1 } from '../../../i18n/chapter-organization-instructions'
import {
  getChapterDerivedMemoryStatus,
  hashChapterText,
} from '../../ai/chapter-memory/text-normalization'
import type { ContextManifestV1, VerificationReceiptV1 } from '../../types/agent-run'
import { parseAgentEventPayload, type AgentEvent, type WorkspaceScope } from '../../types'
import type { ChapterOrganizationCandidate } from '../chapter-organization'
import {
  hashConsistencyAgentCandidateV1,
  isConsistencyAgentCandidateV1,
  type ConsistencyAgentCandidate,
} from '../consistency-agent'
import {
  getAgentSkillV1,
  resolveAgentSkillContextSourceKeysV1,
} from '../skill-registry'
import {
  assertAgentSkillExecutionBindingV1,
  createAgentSkillExecutionBindingV1,
} from '../execution-binding'
import {
  AgentRunStoreError,
  agentRunScopeTransactionTablesV1,
  appendAgentRunEventV1,
  appendAgentRunEventWithSettlementInTransactionV1,
  createAgentRunV1,
  readAgentRunChildV1,
  readCurrentAgentRunParentV1,
  readAgentRunV1,
  readVerifiedAgentRunInTransactionV1,
  staleAgentRunVerificationV1,
  withAgentRunMutationLockV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { parseAgentRunEventV1 } from './event-schema'
import { PROSE_GENERATION_VERIFIER_SET_V2, PROSE_GENERATION_VERIFIER_SET_V3, PROSE_GENERATION_VERIFIER_SET_V4,
  isProseGenerationRunV4, readLatestProseGenerationCandidateV1, verifyProseGenerationRunV1 } from './prose-generation-durable'
import { createVerificationReceiptV1 } from './verification-receipt'
import { hashCanonicalValue } from './hash'
import { CHAPTER_ORGANIZATION_WRITE_TARGETS_CURRENT_V1 } from './chapter-organization-authority'
import type { AgentRunFailureActionV1, AgentRunFailureCategoryV1 } from '../../types/agent-run'
import { verifyContextManifestIntegrityV1 } from './context-manifest'
import {
  assertRecordInScope,
  readOwnedRows,
} from '../../workspace/scope'
import {
  preflightPostAdoptionAutoV1,
  type PostAdoptionAuthorizationSnapshotV1,
} from '../../prose/post-adoption-policy'

/**
 * HARNESS-20: one durable barrier for the work that follows prose adoption.
 * The organization step reuses ChapterOrganization's parser and adoption
 * implementation; this module only owns orchestration evidence and the
 * terminal receipt for the whole downstream chain.
 */
export const CHAPTER_POST_ADOPTION_STEP_IDS_V1 = {
  authorization: 'chapter-post-adoption:authorization',
  retrieval: 'chapter-post-adoption:retrieval',
  organization: 'chapter-post-adoption:organization',
  memory: 'chapter-post-adoption:memory',
  consistency: 'chapter-post-adoption:consistency',
} as const

export type ChapterPostAdoptionStepIdV1 = typeof CHAPTER_POST_ADOPTION_STEP_IDS_V1[keyof typeof CHAPTER_POST_ADOPTION_STEP_IDS_V1]

// New runs bind the capacity-managed V2 skills; historical V1 contracts keep
// their original skill identity through the version-tolerant binding assert.
const ORGANIZATION_SKILL_V1 = getAgentSkillV1('prose.organize.v2', 'prose')
const ORGANIZATION_SKILL_V1_LEGACY = getAgentSkillV1('prose.organize', 'prose')
const MEMORY_SKILL_V1 = getAgentSkillV1('prose.memory.v2', 'prose')
const MEMORY_SKILL_V1_LEGACY = getAgentSkillV1('prose.memory', 'prose')
const CONSISTENCY_SKILL_V1 = getAgentSkillV1('prose.consistency', 'prose')
const PROSE_TERMINAL_VERIFIERS_V1 = new Set<string>([
  PROSE_GENERATION_VERIFIER_SET_V2,
  PROSE_GENERATION_VERIFIER_SET_V3,
  PROSE_GENERATION_VERIFIER_SET_V4,
])

export const CHAPTER_POST_ADOPTION_SOURCE_KEYS_V1 = Object.freeze([...new Set([
  ...resolveAgentSkillContextSourceKeysV1(ORGANIZATION_SKILL_V1),
  ...resolveAgentSkillContextSourceKeysV1(MEMORY_SKILL_V1),
  ...resolveAgentSkillContextSourceKeysV1(CONSISTENCY_SKILL_V1),
])])

const ORGANIZATION_WRITE_TARGETS_V1 = CHAPTER_ORGANIZATION_WRITE_TARGETS_CURRENT_V1

const MEMORY_WRITE_TARGET_V1 = Object.freeze({
  table: 'chapters',
  fields: [
    'summary',
    'summarySourceTextHash',
    'summaryTextNormalizationVersion',
    'continuityHandoff',
    'planReconciliation',
  ],
  mode: 'candidate-only' as const,
})

/** Context authorization is declared per executable step, not as one union
 * manifest reused by unrelated readers. */
export const CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1 = Object.freeze({
  retrieval: Object.freeze(['chapterContent', 'characters']),
  organization: Object.freeze(resolveAgentSkillContextSourceKeysV1(ORGANIZATION_SKILL_V1)),
  memory: Object.freeze(resolveAgentSkillContextSourceKeysV1(MEMORY_SKILL_V1)),
  consistency: Object.freeze(resolveAgentSkillContextSourceKeysV1(CONSISTENCY_SKILL_V1)),
})

function sourceKeysForStep(stepId: ChapterPostAdoptionStepIdV1): readonly string[] {
  if (stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization) return CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.organization
  if (stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory) return CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.memory
  if (stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency) return CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.consistency
  return CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.retrieval
}

function authorizedContextSourceKeys(
  taskTypes: readonly ReturnType<typeof taskTypeForStep>[],
): string[] {
  const stepIdsByTask = {
    organization: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    memory: CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
    retrieval: CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval,
    consistency: CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
  } as const
  return [...new Set(taskTypes.flatMap(taskType => sourceKeysForStep(stepIdsByTask[taskType])))]
}

export const CHAPTER_POST_ADOPTION_VERIFIER_SET_V1 = 'chapter-post-adoption-terminal-v1'
export const CHAPTER_POST_ADOPTION_VERIFIER_SET_V2 = 'chapter-post-adoption-terminal-v2'
export const CHAPTER_POST_ADOPTION_PARENT_RELATION_V1 = 'prose-post-adoption'

export type ChapterPostAdoptionChainStateV1 =
  | 'prose-completed'
  | 'downstream-suggested'
  | 'downstream-skipped'
  | 'downstream-processing'
  | 'downstream-awaiting-confirmation'
  | 'downstream-failed'
  | 'downstream-completed'
  | 'upstream-invalid'
  | 'unlinked'

export interface ChapterPostAdoptionDurableEvidenceV1 {
  runId: number
  stepId: typeof CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization
  attempt: number
  contextManifestHash: string
  candidateHash: string
}

function stepIds(snapshot?: AgentRunSnapshotV1): ChapterPostAdoptionStepIdV1[] {
  const base = [
    CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval,
    CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
  ] as ChapterPostAdoptionStepIdV1[]
  const hasConsistency = snapshot?.contract.executionBindings?.some(binding => (
    binding.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency
  ))
  const available = hasConsistency ? [...base, CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency] : base
  const allowed = snapshot?.contract.automationAuthorization?.taskTypes
  return allowed ? available.filter(stepId => allowed.includes(taskTypeForStep(stepId))) : available
}

function taskTypeForStep(
  stepId: ChapterPostAdoptionStepIdV1,
): 'organization' | 'memory' | 'retrieval' | 'consistency' {
  if (stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization) {
    throw new SfProjectCopyError("/source_5f6e019a2da5bff9c260c62e", '授权步骤不是章后任务类型。')
  }
  if (stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization) return 'organization'
  if (stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory) return 'memory'
  if (stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency) return 'consistency'
  return 'retrieval'
}

function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority,
  } as any)
}

function assertChapterPostAdoptionExecutionBindingsV1(snapshot: AgentRunSnapshotV1): void {
  const bindings = new Map((snapshot.contract.executionBindings ?? []).map(binding => [binding.stepId, binding]))
  const selected = new Set(snapshot.contract.automationAuthorization?.taskTypes
    ?? ['organization', 'memory', 'retrieval', 'consistency'])
  const organization = bindings.get(CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization)
  const memory = bindings.get(CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory)
  if (selected.has('organization')) {
    if (!organization) throw new SfProjectCopyError("/source_01a19305e6f09dab9ae6b6cf", '正文后处理缺少七域整理 Skill/Prompt 执行绑定。')
    if (organization.version !== 1) throw new SfProjectCopyError("/source_0f4e7dc5270c437f48cabf96", '正文后处理当前只接受历史 V1 Skill 执行绑定。')
    const { stepId: _organizationStepId, instructionLocale: _organizationLocale, promptExecution: _organizationPrompt, ...organizationBinding } = organization
    // Frozen historical runs keep their original V1 skill identity; only
    // runs created after the V2 registration bind the capacity-managed skills.
    const organizationSkill = organizationBinding.skillId === ORGANIZATION_SKILL_V1_LEGACY.id
      ? (organizationBinding.promptVersion === 'chapter-organization-v1'
        ? { ...ORGANIZATION_SKILL_V1_LEGACY, label: '章节六域证据整理', promptVersion: 'chapter-organization-v1' }
        : ORGANIZATION_SKILL_V1_LEGACY)
      : ORGANIZATION_SKILL_V1
    assertAgentSkillExecutionBindingV1(organizationBinding, organizationSkill, new ProjectCopyText('/source_a6b4fbfbf1aa4c39411c8cab', '章节七域整理执行绑定'))
  }
  if (selected.has('memory')) {
    if (!memory) throw new SfProjectCopyError("/source_93620c8ef10ec2e5416e8a9c", '正文后处理缺少章节记忆 Skill/Prompt 执行绑定。')
    if (memory.version !== 1) throw new SfProjectCopyError("/source_0f4e7dc5270c437f48cabf96", '正文后处理当前只接受历史 V1 Skill 执行绑定。')
    const { stepId: _memoryStepId, instructionLocale: _memoryLocale, promptExecution: _memoryPrompt, ...memoryBinding } = memory
    const memorySkill = memoryBinding.skillId === MEMORY_SKILL_V1_LEGACY.id
      ? MEMORY_SKILL_V1_LEGACY : MEMORY_SKILL_V1
    assertAgentSkillExecutionBindingV1(memoryBinding, memorySkill, new ProjectCopyText('/source_c44b380fc087e5071876e20f', '章节记忆执行绑定'))
  }
  const consistency = bindings.get(CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency)
  const requiresConsistency = selected.has('consistency')
  if (requiresConsistency && !consistency) throw new SfProjectCopyError("/source_c2c8418a6367c20d280fcfd3", '正文后处理缺少一致性守卫执行绑定。')
  if (consistency) {
    const { stepId: _consistencyStepId, ...consistencyBinding } = consistency
    if (consistencyBinding.version !== 1) throw new SfProjectCopyError("/source_f95c0940bbc540d268291bdc", '正文一致性守卫当前只接受 V1 Skill 执行绑定。')
    assertAgentSkillExecutionBindingV1(consistencyBinding, CONSISTENCY_SKILL_V1, new ProjectCopyText('/source_abf91addf5a77e0909db03df', '正文一致性守卫执行绑定'))
  }
}

export function buildChapterPostAdoptionRunContractV1(input: {
  projectId: number
  worldGroupId: number | null
  chapterId: number
  parent?: {
    runId: number
    receiptHash: string
    artifactHash: string
  }
  authorization?: PostAdoptionAuthorizationSnapshotV1
  parentRelation?: string
  memoryInstructions?: Pick<ChapterMemoryInstructionsV1, 'locale' | 'binding'>
  organizationInstructions?: ChapterOrganizationInstructionLanguageV1
}) {
  const taskTypes = input.authorization?.taskTypes ?? ['organization', 'memory', 'retrieval', 'consistency']
  const contextSourceKeys = authorizedContextSourceKeys(taskTypes)
  const writeTargets = [
    ...(taskTypes.includes('memory') ? [MEMORY_WRITE_TARGET_V1] : []),
    ...(taskTypes.includes('organization') ? ORGANIZATION_WRITE_TARGETS_V1 : []),
  ]
  const criteria = [
    ...(taskTypes.includes('retrieval') ? [{ id: 'chapter-post-adoption.retrieval', kind: 'deterministic-check' as const, required: true }] : []),
    ...(taskTypes.includes('organization') ? [{ id: 'chapter-post-adoption.organization', kind: 'author-confirmed' as const, required: true }] : []),
    ...(taskTypes.includes('memory') ? [{ id: 'chapter-post-adoption.memory', kind: 'adoption-committed' as const, required: true }] : []),
    ...(taskTypes.includes('consistency') ? [{ id: 'chapter-post-adoption.consistency', kind: 'deterministic-check' as const, required: true }] : []),
    { id: 'chapter-post-adoption.post-state', kind: 'post-state-matches' as const, required: true },
  ]
  return {
    version: 1 as const,
    objective: `完成章节 #${input.chapterId} 正文采纳后的七域交接、章节记忆、检索与确定性一致性守卫`,
    workflowKind: 'multi-domain-sequential' as const,
    ...(input.parent ? { lineage: {
      parent: {
        runId: input.parent.runId,
        receiptHash: input.parent.receiptHash,
        relation: input.parentRelation ?? CHAPTER_POST_ADOPTION_PARENT_RELATION_V1,
        artifactHash: input.parent.artifactHash,
      },
    } } : {}),
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      chapterIds: [input.chapterId],
    },
    permissions: {
      contextSourceKeys,
      writeTargets,
    },
    ...(input.authorization ? {
      automationAuthorization: {
        version: 1 as const,
        mode: input.authorization.policy === 'auto-with-budget' ? 'preauthorized' as const : 'author-confirmed' as const,
        policy: input.authorization.policy,
        taskKey: input.authorization.taskKey,
        settingsHash: input.authorization.settingsHash,
        sourceTextHash: input.authorization.sourceTextHash,
        taskTypes: [...input.authorization.taskTypes],
        modelRoutes: input.authorization.modelRoutes.map(route => ({ ...route })),
        maxCostUsd: input.authorization.budget.maxCostUsd,
        allowUnknownCost: input.authorization.budget.allowUnknownCost,
        estimate: {
          modelCalls: input.authorization.estimate.modelCalls,
          inputTokensMin: input.authorization.estimate.inputTokens.min,
          inputTokensMax: input.authorization.estimate.inputTokens.max,
          outputTokensMin: input.authorization.estimate.outputTokens.min,
          outputTokensMax: input.authorization.estimate.outputTokens.max,
          costUsdMin: input.authorization.estimate.costUsd?.min ?? null,
          costUsdMax: input.authorization.estimate.costUsd?.max ?? null,
        },
      },
    } : {}),
    executionBindings: [
      ...(taskTypes.includes('organization') ? [{
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
        ...createAgentSkillExecutionBindingV1(ORGANIZATION_SKILL_V1),
        ...(input.organizationInstructions ? { instructionLocale: input.organizationInstructions.locale, promptExecution: chapterOrganizationPromptBindingV1(input.organizationInstructions) } : {}),
      }] : []),
      ...(taskTypes.includes('memory') ? [{
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
        ...createAgentSkillExecutionBindingV1(MEMORY_SKILL_V1),
        ...(input.memoryInstructions ? { instructionLocale: input.memoryInstructions.locale, promptExecution: input.memoryInstructions.binding } : {}),
      }] : []),
      ...(taskTypes.includes('consistency') ? [{
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
        ...createAgentSkillExecutionBindingV1(CONSISTENCY_SKILL_V1),
      }] : []),
    ],
    budget: {
      maxModelCalls: input.authorization?.budget.maxModelCalls ?? 2,
      maxToolCalls: 0,
      maxInputTokens: input.authorization?.budget.maxInputTokens ?? 48_000,
      maxOutputTokens: input.authorization?.budget.maxOutputTokens ?? 16_000,
      maxAttemptsPerStep: 2,
      maxProtocolErrors: 1,
    },
    acceptance: criteria,
    verificationPlan: [{
      id: 'chapter-post-adoption.terminal',
      kind: 'terminal' as const,
      verifier: CHAPTER_POST_ADOPTION_VERIFIER_SET_V2,
      criterionIds: criteria.map(criterion => criterion.id),
    }],
    failurePolicy: {
      onProtocolError: 'retry' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

/** A completed master phase may own several adopted chapters. Verify the exact adopted candidate. */
async function verifiedPostAdoptionParentRelation(input: {
  scope: WorkspaceScope; chapterId: number;
  parent: { runId: number; receiptHash: string; artifactHash: string }
}): Promise<string> {
  const parent = await readAgentRunV1(input.scope, input.parent.runId)
  if (parent.projection.state !== 'completed' || parent.projection.terminalReceiptHash !== input.parent.receiptHash) {
    throw new SfProjectCopyError("/source_aa57e30933b643ac31011724", '章后处理父 Run 必须是已完成且回执匹配的创作运行。')
  }
  if (parent.contract.scope.chapterIds?.length === 1 && parent.contract.scope.chapterIds[0] === input.chapterId
    && parent.contract.verificationPlan.some(step => step.kind === 'terminal' && PROSE_TERMINAL_VERIFIERS_V1.has(step.verifier))) {
    if (isProseGenerationRunV4(parent)) {
      const candidate = await readLatestProseGenerationCandidateV1({ scope: input.scope, chapterId: input.chapterId, runId: input.parent.runId })
      if (!candidate?.taskLengthV2 || candidate.expectedContentHash !== input.parent.artifactHash) throw new SfProjectCopyError("/source_5f071c76637d2e750c44a2f0", '正文 V4 父证明与本章真实采纳产物不一致。')
      const verified = await verifyProseGenerationRunV1({ scope: input.scope, runId: input.parent.runId, candidate, snapshot: parent })
      if (verified.receiptHash !== input.parent.receiptHash) throw new SfProjectCopyError("/source_4f64bc24ef4341d8222fcca8", '正文 V4 父回执不一致。')
    }
    return CHAPTER_POST_ADOPTION_PARENT_RELATION_V1
  }
  const { restoreMasterAgentCandidatesV1 } = await import('./master-durable')
  const { isMasterAgentCandidateBusinessStateMatchingV1 } = await import('./master-adoption')
  const restored = await restoreMasterAgentCandidatesV1({ scope: input.scope, runId: input.parent.runId })
  const chapter = await db.chapters.get(input.chapterId)
  for (const candidate of restored.candidates) {
    if (candidate.payload.agentId !== 'prose' || candidate.payload.proseOutlineNodeId !== chapter?.outlineNodeId
      || !candidate.payload.runStepId || !candidate.event.id
      || parent.projection.steps[candidate.payload.runStepId]?.status !== 'succeeded') continue
    if (await isMasterAgentCandidateBusinessStateMatchingV1({ scope: input.scope, runId: input.parent.runId, candidateEventId: candidate.event.id }, candidate)) {
      return `${CHAPTER_POST_ADOPTION_PARENT_RELATION_V1}:${input.chapterId}`
    }
  }
  throw new SfProjectCopyError("/source_cec7c81cedbfa1a2b2ceacd4", '主 Agent 运行没有该章节已经采纳且与正文一致的候选。')
}

export async function createChapterPostAdoptionDurableRunV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  chapterId: number
  parent?: {
    runId: number
    receiptHash: string
    artifactHash: string
  }
  authorization?: PostAdoptionAuthorizationSnapshotV1
  memoryInstructions?: Pick<ChapterMemoryInstructionsV1, 'locale' | 'binding'>
  organizationInstructions?: ChapterOrganizationInstructionLanguageV1
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}): Promise<AgentRunSnapshotV1> {
  const assertCommitAuthority = input.assertCommitAuthority
  const guarded = assertCommitAuthority && (async (transaction?: Transaction) => {
    if (!transaction) throw new SfProjectCopyError('/source_e188f8e4e7791a9d5525a74e', '章后准备缺少原生写入事务。')
    await assertCommitAuthority(transaction)
  })
  const chapter = await db.chapters.get(input.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_17e321d097656ad1de9bd485", '正文后处理创建前找不到来源章节。')
  }
  if (input.parent && await hashChapterText(chapter.content ?? '') !== input.parent.artifactHash) {
    throw new SfProjectCopyError("/source_59245e686576fc6928440e4f", '正文后处理创建前发现正文已脱离父 Run 的采纳产物。')
  }
  const parentRelation = input.parent ? await verifiedPostAdoptionParentRelation({ scope: input.scope, chapterId: input.chapterId, parent: input.parent }) : undefined
  if (input.authorization) {
    const currentSourceTextHash = await hashChapterText(chapter.content ?? '')
    if (
      input.authorization.chapterId !== input.chapterId
      || input.authorization.sourceTextHash !== currentSourceTextHash
    ) throw new SfProjectCopyError("/source_b7f6d63858d10887babb3c44", '正文后处理授权快照与来源章节不匹配。')
    if (input.authorization.policy === 'auto-with-budget') {
      const preflight = preflightPostAdoptionAutoV1(input.authorization)
      if (!preflight.allowed) throw ((sfErrorP09) => new SfProjectCopyError("/source_aeb00aa132dd7aaa66ce4f58", `章后自动任务未通过预授权：${sfErrorP09}`, {p0: sfErrorP09}))(`${(preflight.reason)}`)
    }
    const runs = await readOwnedRows<Record<string, unknown>>(input.scope, 'agentRuns', { owner: 'work' })
    for (const row of runs.sort((a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0))) {
      if (typeof row.id !== 'number') continue
      let existing: AgentRunSnapshotV1
      try {
        existing = await readAgentRunV1(input.scope, row.id)
      } catch {
        // Corrupt or foreign evidence never hides a valid matching run.
        continue
      }
      if (existing.contract.automationAuthorization?.taskKey === input.authorization.taskKey
        && (!input.parent || (existing.contract.lineage?.parent.runId === input.parent.runId
          && existing.contract.lineage.parent.receiptHash === input.parent.receiptHash
          && existing.contract.lineage.parent.artifactHash === input.parent.artifactHash))) {
        return recoverChapterPostAdoptionAuthorizationV1(input.scope, existing, guarded)
      }
    }
  }
  if (input.parent) {
    const existing = await readAgentRunChildV1({
      scope: input.scope,
      parentRunId: input.parent.runId,
      relation: parentRelation!,
    })
    if (existing) {
      const existingParent = existing.contract.lineage?.parent
      if (existingParent?.receiptHash !== input.parent.receiptHash
        || existingParent.artifactHash !== input.parent.artifactHash) {
        throw new SfProjectCopyError("/source_856e455ee6f9cc4898852e8e", '正文后处理已有子 Run，但父回执或产物 hash 不一致。')
      }
      if (
        input.authorization
        && existing.contract.automationAuthorization?.taskKey !== input.authorization.taskKey
      ) throw new SfProjectCopyError("/source_7004cf9691267b174244d3b9", '正文后处理已有子 Run，但冻结的策略或预算已经变化。')
      return recoverChapterPostAdoptionAuthorizationV1(input.scope, existing, guarded)
    }
  }
  try {
    const created = await createAgentRunV1({
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      contract: buildChapterPostAdoptionRunContractV1({
        projectId: input.scope.projectId,
        worldGroupId: input.worldGroupId,
        chapterId: input.chapterId,
        parent: input.parent,
        parentRelation,
        authorization: input.authorization,
        memoryInstructions: input.memoryInstructions,
        organizationInstructions: input.organizationInstructions,
      }),
      initialize: guarded && {
        tables: [],
        async record(snapshot, transaction) {
          await Dexie.Promise.resolve(guarded(transaction))
          await Dexie.Promise.resolve(assertChapterPostAdoptionLineageCurrentV1(input.scope, snapshot, transaction))
          return snapshot
        },
      },
    })
    return recoverChapterPostAdoptionAuthorizationV1(input.scope, created, guarded)
  } catch (error) {
    // A second tab may win the unique lineage race after the read above.
    if (input.parent && error instanceof Error && error.name === 'ConstraintError') {
      const raced = await readAgentRunChildV1({
        scope: input.scope,
        parentRunId: input.parent.runId,
        relation: parentRelation!,
      })
      if (raced && (!input.authorization || raced.contract.automationAuthorization?.taskKey === input.authorization.taskKey)) {
        return recoverChapterPostAdoptionAuthorizationV1(input.scope, raced, guarded)
      }
    }
    throw error
  }
}

async function assertChapterPostAdoptionLineageCurrentV1(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  transaction?: Transaction,
): Promise<void> {
  const lineage = snapshot.contract.lineage?.parent
  if (!lineage) return
  await readCurrentAgentRunParentV1(scope, snapshot)
  const chapterId = snapshot.contract.scope.chapterIds?.[0]
  const chapter = chapterId == null ? null : await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_8810ebeea822788d08b2973a", '正文后处理父子链找不到来源章节。')
  }
  const sourceHash = hashChapterText(chapter.content ?? '')
  if ((transaction ? await Dexie.waitFor(sourceHash) : await sourceHash) !== lineage.artifactHash) {
    throw new SfProjectCopyError("/source_0f566345d88823659a6ac84b", '正文后处理父子链的正文产物已经变化。')
  }
}

export function chapterPostAdoptionChainStateV1(
  snapshot: AgentRunSnapshotV1 | null,
): ChapterPostAdoptionChainStateV1 {
  if (!snapshot) return 'unlinked'
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) return 'downstream-completed'
  const authorization = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization]
  if (authorization?.confirmation === 'reject') return 'downstream-skipped'
  if (authorization?.status === 'awaiting_confirmation') return 'downstream-suggested'
  if (!snapshot.contract.lineage?.parent) return 'unlinked'
  const steps = Object.values(snapshot.projection.steps)
  if (snapshot.projection.state === 'awaiting_confirmation' || steps.some(step => step.status === 'awaiting_confirmation')) {
    return 'downstream-awaiting-confirmation'
  }
  if (
    snapshot.projection.state === 'failed'
    || snapshot.projection.state === 'paused'
    || snapshot.projection.state === 'recovery_required'
    || steps.some(step => step.status === 'failed' || step.status === 'stale')
  ) {
    return 'downstream-failed'
  }
  return 'downstream-processing'
}

export async function readChapterPostAdoptionChainStatusV1(input: {
  scope: WorkspaceScope
  parentRunId: number
  chapterId?: number
}): Promise<{
  state: ChapterPostAdoptionChainStateV1
  parent: AgentRunSnapshotV1
  child: AgentRunSnapshotV1 | null
}> {
  const parent = await readAgentRunV1(input.scope, input.parentRunId)
  const child = await readAgentRunChildV1({
    scope: input.scope, parentRunId: input.parentRunId, relation: CHAPTER_POST_ADOPTION_PARENT_RELATION_V1,
  }) ?? (input.chapterId == null ? null : await readAgentRunChildV1({
    scope: input.scope, parentRunId: input.parentRunId, relation: `${CHAPTER_POST_ADOPTION_PARENT_RELATION_V1}:${input.chapterId}`,
  }))
  if (parent.projection.state !== 'completed' || !parent.projection.terminalReceiptHash) {
    return { state: 'upstream-invalid', parent, child }
  }
  if (!child) return { state: 'prose-completed', parent, child: null }
  try {
    const currentParent = await readCurrentAgentRunParentV1(input.scope, child)
    const chapterId = child.contract.scope.chapterIds?.[0]
    const chapter = chapterId == null ? null : await db.chapters.get(chapterId)
    if (!currentParent || !chapter || await hashChapterText(chapter.content ?? '') !== child.contract.lineage?.parent.artifactHash) {
      return { state: 'upstream-invalid', parent, child }
    }
  } catch {
    return { state: 'upstream-invalid', parent, child }
  }
  return { state: chapterPostAdoptionChainStateV1(child), parent, child }
}

/** Find the newest linked post-adoption child for a chapter after refresh. */
export async function readLatestChapterPostAdoptionRunV1(input: {
  scope: WorkspaceScope
  chapterId: number
}): Promise<AgentRunSnapshotV1 | null> {
  const rows = (await readOwnedRows<Record<string, unknown>>(input.scope, 'agentRuns', { owner: 'work' }))
    .sort((left, right) => Number(right.updatedAt ?? 0) - Number(left.updatedAt ?? 0))
  for (const row of rows) {
    if ((row.parentRelation !== CHAPTER_POST_ADOPTION_PARENT_RELATION_V1
      && row.parentRelation !== `${CHAPTER_POST_ADOPTION_PARENT_RELATION_V1}:${input.chapterId}`) || typeof row.id !== 'number') continue
    let snapshot: AgentRunSnapshotV1
    try {
      snapshot = await readAgentRunV1(input.scope, row.id)
    } catch {
      // A corrupt/foreign row must not hide a later valid child run.
      continue
    }
    if (snapshot.contract.scope.chapterIds?.includes(input.chapterId)) {
      return recoverChapterPostAdoptionAuthorizationV1(input.scope, snapshot)
    }
  }
  return null
}

export async function scheduleChapterPostAdoptionStepsV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
}): Promise<AgentRunSnapshotV1> {
  let snapshot = input.snapshot
  const authorization = snapshot.contract.automationAuthorization
  if (authorization) {
    const authorizationStep = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization]
    if (authorizationStep?.status !== 'succeeded') {
      throw new SfProjectCopyError("/source_65093b2a62175f06bb38a26b", '章后任务尚未获得作者确认或有效预授权。')
    }
  }
  for (const stepId of stepIds(snapshot)) {
    if (!snapshot.projection.steps[stepId]) {
      snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId })
    }
  }
  return snapshot
}

/** Recover only deterministic authorization preparation. Refresh never starts
 * model work or supplies a new author decision. Each missing event is CAS-bound
 * so two tabs converge on the same candidate rather than preparing two runs. */
export async function recoverChapterPostAdoptionAuthorizationV1(
  scope: WorkspaceScope,
  input: AgentRunSnapshotV1,
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>,
): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(scope, input.run.id)
  const stepId = CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization
  for (let advance = 0; advance < 8; advance++) {
    const authorization = snapshot.contract.automationAuthorization
    const step = snapshot.projection.steps[stepId]
    if (!authorization || ['completed', 'failed', 'cancelled', 'stale', 'recovery_required'].includes(snapshot.projection.state)
      || step?.status === 'succeeded') return snapshot
    if (step && !['scheduled', 'running', 'awaiting_confirmation'].includes(step.status) && step.confirmation !== 'reject') return snapshot
    assertChapterPostAdoptionExecutionBindingsV1(snapshot)
    const chapterId = snapshot.contract.scope.chapterIds?.[0]
    const chapter = chapterId == null ? null : await db.chapters.get(chapterId)
    if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })
      || await hashChapterText(chapter.content ?? '') !== authorization.sourceTextHash) return snapshot
    try {
      await assertChapterPostAdoptionLineageCurrentV1(scope, snapshot)
    } catch {
      // Keep stale/unverifiable evidence visible; it cannot gain a candidate.
      return snapshot
    }
    try {
      if (step?.confirmation === 'reject') {
        return await rejectChapterPostAdoptionAuthorizationV1({ scope, snapshot, assertCommitAuthority })
      } else if (step?.confirmation === 'adopt') {
        return await authorizeChapterPostAdoptionV1({ scope, snapshot, source: 'author-click', assertCommitAuthority })
      } else if (!step) {
        snapshot = await append(scope, snapshot, 'step.scheduled', { stepId }, assertCommitAuthority)
      } else if (step.status === 'scheduled') {
        snapshot = await append(scope, snapshot, 'step.started', { stepId, attempt: 1 }, assertCommitAuthority)
      } else if (step.status === 'running') {
        snapshot = await append(scope, snapshot, 'candidate.persisted', {
          stepId, attempt: step.attempt, candidateHash: authorization.taskKey, requiresConfirmation: true,
        }, assertCommitAuthority)
      } else if (authorization.mode === 'preauthorized') {
        return await authorizeChapterPostAdoptionV1({ scope, snapshot, source: 'work-preauthorization', assertCommitAuthority })
      } else {
        return snapshot
      }
    } catch (error) {
      if (!(error instanceof AgentRunStoreError) || error.code !== 'sequence_conflict') throw error
      snapshot = await readAgentRunV1(scope, snapshot.run.id)
    }
  }
  throw new SfProjectCopyError("/source_5e07348c0a42f9ad9d1f3360", '章后授权准备已被其它执行者推进，请刷新后继续。')
}

/** Durable and idempotent authorization boundary; it never calls a model. */
export async function authorizeChapterPostAdoptionV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  source?: 'author-click' | 'work-preauthorization'
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>
}): Promise<AgentRunSnapshotV1> {
  const authorization = input.snapshot.contract.automationAuthorization
  if (!authorization) return input.snapshot
  const chapterId = input.snapshot.contract.scope.chapterIds?.[0]
  const chapter = chapterId == null ? null : await db.chapters.get(chapterId)
  if (
    !chapter
    || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })
    || await hashChapterText(chapter.content ?? '') !== authorization.sourceTextHash
  ) throw new SfProjectCopyError("/source_fce19291b5c50971fb02e70b", '正文已变化，旧章后授权候选已过期。')
  const stepId = CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization
  const step = input.snapshot.projection.steps[stepId]
  if (step?.status === 'succeeded') return input.snapshot
  if (!step || (step.status !== 'awaiting_confirmation' && !(step.status === 'running' && step.confirmation === 'adopt'))
    || step.candidateHash !== authorization.taskKey) {
    throw new SfProjectCopyError("/source_8e4e629c1c76a49f4fdd86b5", '章后授权候选与 durable Run 不一致。')
  }
  if (step.confirmation === 'reject') throw new SfProjectCopyError("/source_c5961c6537fb6c9dd3826c5a", '章后授权已记录跳过，不能改为开始。')
  let snapshot = step.confirmation === 'adopt' ? input.snapshot
    : await append(input.scope, input.snapshot, 'confirmation.recorded', {
      stepId,
      candidateHash: authorization.taskKey,
      decision: 'adopt',
    }, input.assertCommitAuthority)
  snapshot = await append(input.scope, snapshot, 'step.succeeded', {
    stepId,
    attempt: step.attempt,
    outputHash: authorization.settingsHash,
  }, input.assertCommitAuthority)
  return snapshot
}

export async function rejectChapterPostAdoptionAuthorizationV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  operationFingerprint?: string
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}): Promise<AgentRunSnapshotV1> {
  const { scope, snapshot, operationFingerprint, assertCommitAuthority } = input
  const authorization = snapshot.contract.automationAuthorization
  const stepId = CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization
  const step = snapshot.projection.steps[stepId]
  if (!authorization || !step || snapshot.projection.state === 'cancelled'
    || (step.status !== 'awaiting_confirmation' && !(step.status === 'failed' && step.confirmation === 'reject'))) return snapshot
  if (step.confirmation === 'adopt') throw new SfProjectCopyError("/source_d4c530224f45ceb209ef7170", '章后授权已记录开始，不能改为跳过。')
  const runId = snapshot.run.id
  return withAgentRunMutationLockV1(runId, () => db.transaction('rw',
    agentRunScopeTransactionTablesV1(runId, db.agentRuns, db.agentRunEvents, db.chapters), async transaction => {
      const current = await readVerifiedAgentRunInTransactionV1(scope, runId)
      if (current.projection.lastSequence !== snapshot.projection.lastSequence || current.run.contractHash !== snapshot.run.contractHash) {
        throw new AgentRunStoreError('sequence_conflict', new ProjectCopyText('/source_6b98bfb873b8010ae6fe8b2a', '章后建议已变化，请重新读取。'))
      }
      if (assertCommitAuthority) {
        await Dexie.Promise.resolve(assertCommitAuthority(transaction))
        try {
          await Dexie.Promise.resolve(assertChapterPostAdoptionLineageCurrentV1(scope, current, transaction))
        } catch {
          throw new AgentRunStoreError('post_adoption_stale', new ProjectCopyText('/source_e64d01534e20afbf6590a9ea', '已采纳的正文或其运行回执已变化。'))
        }
      }
      const appendDecision = (previous: AgentRunSnapshotV1, type: 'confirmation.recorded' | 'run.cancelled', payload: object) =>
        appendAgentRunEventWithSettlementInTransactionV1({ scope, snapshot: previous, event: parseAgentRunEventV1({
          version: 1, runId, sequence: previous.projection.lastSequence + 1, generation: previous.projection.generation,
          projectId: previous.run.projectId, worldGroupId: previous.run.worldGroupId ?? null, contractHash: previous.run.contractHash,
          type, createdAt: Date.now(), payload,
        }) })
      const rejected = step.confirmation === 'reject' ? current
        : await Dexie.Promise.resolve(appendDecision(current, 'confirmation.recorded', {
          stepId, candidateHash: authorization.taskKey, decision: 'reject',
        }))
      const cancelled = await Dexie.Promise.resolve(appendDecision(rejected, 'run.cancelled', {
        reason: 'author-skipped-post-adoption', ...(operationFingerprint === undefined ? {} : { operationFingerprint }),
      }))
      if (assertCommitAuthority) await Dexie.Promise.resolve(assertCommitAuthority(transaction))
      return cancelled
    }))
}

export function nextChapterPostAdoptionAttemptV1(snapshot: AgentRunSnapshotV1, stepId: ChapterPostAdoptionStepIdV1): number {
  const step = snapshot.projection.steps[stepId]
  if (!step || !['scheduled', 'failed'].includes(step.status)) throw ((sfErrorP08) => new SfProjectCopyError("/source_975adea4c8d59b44601f9a0e", `正文后处理 step ${sfErrorP08} 当前不可启动。`, {p0: sfErrorP08}))(`${(stepId)}`)
  return step.status === 'scheduled' ? 1 : step.attempt + 1
}

export async function beginChapterPostAdoptionStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ChapterPostAdoptionStepIdV1
  contextManifest: ContextManifestV1
  binding?: unknown
  model?: boolean
  modelIdentity?: { provider: string; model: string }
}): Promise<AgentRunSnapshotV1> {
  await assertChapterPostAdoptionLineageCurrentV1(input.scope, input.snapshot)
  if (input.contextManifest.runId !== input.snapshot.run.id || input.contextManifest.stepId !== input.stepId) {
    throw new SfProjectCopyError("/source_6409d099d7da4407f79a5e13", '正文后处理 Context Manifest 与 durable step 不匹配。')
  }
  if (
    input.contextManifest.scope.projectId !== input.snapshot.contract.scope.projectId
    || input.contextManifest.scope.worldGroupId !== input.snapshot.contract.scope.worldGroupId
  ) throw new SfProjectCopyError("/source_f0468e5e3dd922df1c171692", '正文后处理 Context Manifest 与运行作用域不匹配。')
  const expectedSourceKeys = sourceKeysForStep(input.stepId)
  const actualSourceKeys = input.contextManifest.sources.map(source => source.key)
  if (
    actualSourceKeys.length !== expectedSourceKeys.length
    || expectedSourceKeys.some((key, index) => actualSourceKeys[index] !== key)
  ) throw ((sfErrorP07) => new SfProjectCopyError("/source_3d54c61fd5a7be3ebf92e527", `正文后处理 step ${sfErrorP07} Context Manifest 来源不匹配。`, {p0: sfErrorP07}))(`${(input.stepId)}`)
  if (!await verifyContextManifestIntegrityV1(input.contextManifest)) {
    throw ((sfErrorP06) => new SfProjectCopyError("/source_928bff8c3f23331413bdd692", `正文后处理 step ${sfErrorP06} Context Manifest 完整性校验失败。`, {p0: sfErrorP06}))(`${(input.stepId)}`)
  }
  const attempt = nextChapterPostAdoptionAttemptV1(input.snapshot, input.stepId)
  if (input.contextManifest.attempt !== attempt) {
    throw ((sfErrorP05) => new SfProjectCopyError("/source_8958ba83981beb4661a58a79", `正文后处理 step ${sfErrorP05} Context Manifest attempt 不匹配。`, {p0: sfErrorP05}))(`${(input.stepId)}`)
  }
  if (input.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory) {
    const organization = input.snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
    const organizationRequired = input.snapshot.contract.automationAuthorization?.taskTypes.includes('organization') ?? true
    if (organizationRequired && (!organization || organization.status === 'scheduled')) {
      throw new SfProjectCopyError("/source_47c7284304dee6805be19982", '正文后处理章节记忆必须在七域整理尝试之后启动。')
    }
  }
  if (input.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval) {
    const memory = input.snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory]
    if (!memory || memory.status !== 'succeeded') {
      throw new SfProjectCopyError("/source_e5fc705ab9873338871381a6", '正文后处理检索重建必须在章节记忆成功之后启动。')
    }
  }
  if (input.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency) {
    const retrieval = input.snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval]
    if (!retrieval || retrieval.status !== 'succeeded') {
      throw new SfProjectCopyError("/source_7b3c7eff8ed10eeb1557fee6", '正文一致性守卫必须在检索与摘要重建成功之后启动。')
    }
  }
  if (input.model !== false) {
    const expectedRoute = input.snapshot.contract.automationAuthorization?.modelRoutes?.find(route => (
      route.taskType === taskTypeForStep(input.stepId)
    ))
    if (expectedRoute && (
      !input.modelIdentity
      || input.modelIdentity.provider !== expectedRoute.provider
      || input.modelIdentity.model !== expectedRoute.model
    )) {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_5fb0ec597d740a4ec5110cb7", `正文后处理 step ${sfErrorP04} 的模型路由已变化，旧预算授权不可继续。`, {p0: sfErrorP04}))(`${(input.stepId)}`)
    }
  }
  let snapshot = await append(input.scope, input.snapshot, 'step.started', { stepId: input.stepId, attempt })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: input.stepId,
    attempt,
    manifestHash: input.contextManifest.manifestHash,
  })
  if (input.model !== false) {
    snapshot = await append(input.scope, snapshot, 'model.requested', {
      stepId: input.stepId,
      attempt,
      bindingHash: await hashCanonicalValue({ stepId: input.stepId, binding: input.binding ?? null }),
    })
  }
  return snapshot
}

export async function recordChapterPostAdoptionOutputV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ChapterPostAdoptionStepIdV1
  output: unknown
  candidateHash?: string
  requiresConfirmation?: boolean
  modelResponded?: boolean
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[input.stepId]
  if (!step || step.status !== 'running' || step.attempt < 1) {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_deb7e0cd2a09c4794c998a30", `正文后处理 step ${sfErrorP03} 不在运行状态。`, {p0: sfErrorP03}))(`${(input.stepId)}`)
  }
  let snapshot = input.snapshot
  if (input.modelResponded !== false) {
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: input.stepId,
      attempt: step.attempt,
      outputHash: await hashCanonicalValue(input.output),
    })
  }
  if (input.candidateHash) {
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: input.stepId,
      attempt: step.attempt,
      candidateHash: input.candidateHash,
      requiresConfirmation: input.requiresConfirmation ?? false,
    })
  }
  return snapshot
}

/** Recover the candidate-event/ledger crash window without another model call. */
export async function recoverChapterPostAdoptionOrganizationV1(input: {
  scope: WorkspaceScope
  candidate: ChapterOrganizationCandidate & { durable: ChapterPostAdoptionDurableEvidenceV1 }
}): Promise<AgentRunSnapshotV1 | null> {
  const chapter = await db.chapters.get(input.candidate.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) return null
  if (await hashChapterText(chapter.content ?? '') !== input.candidate.sourceTextHash) return null
  let snapshot = await readAgentRunV1(input.scope, input.candidate.durable.runId)
  assertChapterPostAdoptionExecutionBindingsV1(snapshot)
  await assertChapterPostAdoptionLineageCurrentV1(input.scope, snapshot)
  const step = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  if (!step) return null
  if (step.status === 'running' && !step.candidateHash) {
    snapshot = await recordChapterPostAdoptionOutputV1({
      scope: input.scope,
      snapshot,
      stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
      output: input.candidate,
      candidateHash: input.candidate.durable.candidateHash,
      requiresConfirmation: true,
    })
  }
  const recovered = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  return (recovered?.status === 'awaiting_confirmation' || recovered?.status === 'running' || recovered?.status === 'failed')
    && recovered.candidateHash === input.candidate.durable.candidateHash
    ? snapshot
    : null
}

/** Recover the deterministic guard after its candidate event was stored but
 * before the post-adoption ledger recorded candidate.persisted/step.succeeded. */
export async function recoverChapterPostAdoptionConsistencyV1(input: {
  scope: WorkspaceScope
  candidate: ConsistencyAgentCandidate
}): Promise<AgentRunSnapshotV1 | null> {
  const durable = input.candidate.durable
  if (!durable || durable.stepId !== CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency) return null
  if (await hashConsistencyAgentCandidateV1(input.candidate) !== durable.candidateHash) return null
  const chapter = await db.chapters.get(input.candidate.chapterId)
  if (
    !chapter
    || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })
    || await hashChapterText(chapter.content ?? '') !== input.candidate.sourceTextHash
  ) return null
  let snapshot = await readAgentRunV1(input.scope, durable.runId)
  assertChapterPostAdoptionExecutionBindingsV1(snapshot)
  await assertChapterPostAdoptionLineageCurrentV1(input.scope, snapshot)
  let step = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency]
  const manifestCurrent = snapshot.events.some(event => (
    event.type === 'context.assembled'
    && event.payload.stepId === durable.stepId
    && event.payload.attempt === durable.attempt
    && event.payload.manifestHash === durable.contextManifestHash
  ))
  if (
    !step
    || step.attempt !== durable.attempt
    || !manifestCurrent
    || !['running', 'succeeded'].includes(step.status)
  ) return null
  if (step.status === 'running' && !step.candidateHash) {
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: durable.stepId,
      attempt: durable.attempt,
      candidateHash: durable.candidateHash,
      requiresConfirmation: false,
    })
    step = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency]
  }
  if (step?.status === 'running' && step.candidateHash === durable.candidateHash) {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: durable.stepId,
      attempt: durable.attempt,
      outputHash: await hashCanonicalValue(input.candidate),
    })
  }
  const recovered = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency]
  return recovered?.status === 'succeeded' && recovered.candidateHash === durable.candidateHash
    ? snapshot
    : null
}

export async function succeedChapterPostAdoptionStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ChapterPostAdoptionStepIdV1
  output: unknown
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[input.stepId]
  if (!step || step.status !== 'running') throw ((sfErrorP02) => new SfProjectCopyError("/source_deb7e0cd2a09c4794c998a30", `正文后处理 step ${sfErrorP02} 不在运行状态。`, {p0: sfErrorP02}))(`${(input.stepId)}`)
  return append(input.scope, input.snapshot, 'step.succeeded', {
    stepId: input.stepId,
    attempt: step.attempt,
    outputHash: await hashCanonicalValue(input.output),
  })
}

export async function failChapterPostAdoptionStepV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: ChapterPostAdoptionStepIdV1
  code: string
  retryable?: boolean
  category?: AgentRunFailureCategoryV1
  action?: AgentRunFailureActionV1
  fingerprint?: string
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[input.stepId]
  if (!step || !['running', 'scheduled'].includes(step.status)) return input.snapshot
  let snapshot = input.snapshot
  if (step.status === 'scheduled') {
    snapshot = await append(input.scope, snapshot, 'step.started', { stepId: input.stepId, attempt: 1 })
  }
  return append(input.scope, snapshot, 'step.failed', {
    stepId: input.stepId,
    attempt: step.status === 'scheduled' ? 1 : step.attempt,
    code: input.code.slice(0, 160),
    retryable: input.retryable ?? true,
    ...(input.category ? { category: input.category } : {}),
    ...(input.action ? { action: input.action } : {}),
    ...(input.fingerprint ? { fingerprint: input.fingerprint } : {}),
  })
}

export async function markChapterPostAdoptionOrganizationStaleV1(input: {
  scope: WorkspaceScope
  runId: number
  candidateHash: string
  reason: string
}): Promise<AgentRunSnapshotV1> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  const step = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  if (!step || step.status === 'stale' || ['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) return snapshot
  return append(input.scope, snapshot, 'candidate.staled', {
    stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    candidateHash: input.candidateHash,
    reason: input.reason.slice(0, 1_000),
  })
}

/** Open the author-confirmed adoption boundary before business writes start.
 * This makes a crash or partial-domain failure observable in the run ledger. */
export async function beginChapterPostAdoptionOrganizationAdoptionV1(input: {
  scope: WorkspaceScope
  runId: number
  candidateHash: string
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const step = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  if (!step || step.candidateHash !== input.candidateHash) {
    throw new SfProjectCopyError("/source_c30cf1dd6974b3c62e5eb739", '正文后处理七域交接候选与运行账本不一致。')
  }
  const wasFailed = step.status === 'failed'
  if (step.status === 'awaiting_confirmation') {
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
      candidateHash: input.candidateHash,
      decision: 'adopt',
    })
  } else if (step.status === 'failed') {
    if (step.failureCode !== 'chapter_organization_partial_adoption') {
      throw new SfProjectCopyError("/source_887e2f2645b27c2ad99c20d3", '正文后处理七域交接步骤不是可恢复的部分采纳失败。')
    }
    snapshot = await append(input.scope, snapshot, 'step.started', {
      stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
      attempt: step.attempt + 1,
    })
  } else if (step.status !== 'running') {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_fbc2c017b368d80e10e64f35", `正文后处理七域交接当前状态 ${sfErrorP0} 不可开始采纳。`, {p0: sfErrorP0}))(`${(step.status)}`)
  }
  const started = !wasFailed && snapshot.events.some(event => (
    event.type === 'adoption.started'
      && event.payload.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization
      && event.payload.candidateHash === input.candidateHash
  ))
  if (!started) {
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
      candidateHash: input.candidateHash,
      intentHash: await hashCanonicalValue({
        kind: 'chapter-organization-adoption',
        candidateHash: input.candidateHash,
      }),
    })
  }
  return snapshot
}

export async function rejectChapterPostAdoptionOrganizationAdoptionV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidateHash: string
  code?: string
}): Promise<AgentRunSnapshotV1> {
  const step = input.snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  if (!step || step.status !== 'running' || step.candidateHash !== input.candidateHash) {
    throw new SfProjectCopyError("/source_38a570dc274a9ec26c3da080", '正文后处理七域交接不在可记录失败的运行状态。')
  }
  return append(input.scope, input.snapshot, 'adoption.rejected', {
    stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    candidateHash: input.candidateHash,
    code: (input.code ?? 'chapter_organization_partial_adoption').slice(0, 160),
  })
}

export async function commitChapterPostAdoptionOrganizationV1(input: {
  scope: WorkspaceScope
  runId: number
  candidate: ChapterOrganizationCandidate & { durable: ChapterPostAdoptionDurableEvidenceV1 }
  written: Record<string, number>
}): Promise<AgentRunSnapshotV1> {
  const chapter = await db.chapters.get(input.candidate.chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_a040cdb174c8141d58e1f4a4", '正文后处理采纳的章节不存在或越界。')
  }
  if (await hashChapterText(chapter.content ?? '') !== input.candidate.sourceTextHash) {
    await markChapterPostAdoptionOrganizationStaleV1({
      scope: input.scope,
      runId: input.runId,
      candidateHash: input.candidate.durable.candidateHash,
      reason: getProjectCopy().text('/source_a4e4822d43f5c21177ebdd97'),
    })
    throw new SfProjectCopyError("/source_e3658dbe6fb2a1fdffb985d9", '章节正文已变化，这批七域交接候选已过期；请重新运行。')
  }
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  assertChapterPostAdoptionExecutionBindingsV1(snapshot)
  const step = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  if (!step || !['awaiting_confirmation', 'running'].includes(step.status) || step.candidateHash !== input.candidate.durable.candidateHash) {
    throw new SfProjectCopyError("/source_5bda359cf4a195c3fbbb73d7", '正文后处理七域交接候选不在等待确认状态。')
  }
  if (step.status === 'awaiting_confirmation') {
    snapshot = await beginChapterPostAdoptionOrganizationAdoptionV1({
      scope: input.scope,
      runId: input.runId,
      candidateHash: input.candidate.durable.candidateHash,
    })
  }
  if (!snapshot.events.some(event => (
    event.type === 'adoption.started'
      && event.payload.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization
      && event.payload.candidateHash === input.candidate.durable.candidateHash
  ))) {
    throw new SfProjectCopyError("/source_ab806bb37fe7af25395aa600", '正文后处理缺少七域交接 adoption.started 证据。')
  }
  snapshot = await append(input.scope, snapshot, 'adoption.committed', {
    stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    candidateHash: input.candidate.durable.candidateHash,
    adoptionHash: await hashCanonicalValue({
      version: 1,
      candidateHash: input.candidate.durable.candidateHash,
      chapterId: input.candidate.chapterId,
      sourceTextHash: input.candidate.sourceTextHash,
      written: input.written,
    }),
  })
  return succeedChapterPostAdoptionStepV1({
    scope: input.scope,
    snapshot,
    stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    output: { candidateHash: input.candidate.durable.candidateHash, written: input.written },
  })
}

async function postStateHash(input: { scope: WorkspaceScope; chapterId: number }): Promise<string> {
  const chapter = await db.chapters.get(input.chapterId)
  const [chunks, summaries, stateCards, facts, inventory, timeline, relations, foreshadows, storylineProgress, storylineCrossings, storyArcs] = await Promise.all([
    readOwnedRows<Record<string, unknown>>(input.scope, 'retrievalChunks', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'narrativeSummaryNodes', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'stateCards', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'temporalFacts', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'itemLedger', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'storyTimelineEvents', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'characterRelations', { owner: 'world' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'foreshadows', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'storylineProgress', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'storylineCrossings', { owner: 'work' }),
    readOwnedRows<Record<string, unknown>>(input.scope, 'storyArcs', { owner: 'work' }),
  ])
  const sortRows = (rows: Record<string, unknown>[]) => rows.sort((a, b) => Number(a.id ?? 0) - Number(b.id ?? 0))
  return hashCanonicalValue({
    version: 1,
    chapterId: input.chapterId,
    chapter: chapter ? {
      content: chapter.content,
      summary: chapter.summary,
      summarySourceTextHash: chapter.summarySourceTextHash,
      continuityHandoff: chapter.continuityHandoff,
      planReconciliation: chapter.planReconciliation,
    } : null,
    retrievalChunks: sortRows(chunks.filter(row => row.sourceChapterId === input.chapterId)),
    narrativeSummaries: sortRows(summaries.filter(row => row.level === 'chapter' && row.sourceChapterId === input.chapterId)),
    stateCards: sortRows(stateCards),
    facts: sortRows(facts.filter(row => row.sourceChapterId === input.chapterId)),
    inventory: sortRows(inventory.filter(row => row.chapterId === input.chapterId)),
    timeline: sortRows(timeline.filter(row => row.chapterId === input.chapterId)),
    relations: sortRows(relations),
    foreshadows: sortRows(foreshadows),
    storylineProgress: sortRows(storylineProgress),
    storylineCrossings: sortRows(storylineCrossings.filter(row => row.chapterId === input.chapterId)),
    storyArcs: sortRows(storyArcs),
  })
}

async function verifyPostAdoptionConsistencyEvidenceV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  chapterId: number
  sourceTextHash: string
}): Promise<string | null> {
  const consistencyStep = input.snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency]
  if (!consistencyStep) return null
  if (consistencyStep.status !== 'succeeded' || !consistencyStep.candidateHash) {
    throw new SfProjectCopyError("/source_df5f8b89ef37694e6be0fffc", '正文后处理缺少已完成的一致性守卫候选。')
  }
  const events = await readOwnedRows<AgentEvent>(input.scope, 'agentEvents', { owner: 'work' })
  const candidate = events
    .filter(event => event.durableRunId === input.snapshot.run.id && event.kind === 'candidate')
    .map(event => parseAgentEventPayload<unknown>(event, null))
    .filter(isConsistencyAgentCandidateV1)
    .find(value => (
      value.chapterId === input.chapterId
      && value.mode === 'background'
      && value.sourceTextHash === input.sourceTextHash
      && value.durable?.runId === input.snapshot.run.id
      && value.durable.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency
      && value.durable.candidateHash === consistencyStep.candidateHash
    ))
  if (!candidate || await hashConsistencyAgentCandidateV1(candidate) !== consistencyStep.candidateHash) {
    throw new SfProjectCopyError("/source_5cb20f77a9654b8789efaa90", '正文后处理一致性守卫候选缺失、过期或与运行账本不一致。')
  }
  return consistencyStep.candidateHash
}

export async function verifyChapterPostAdoptionRunV1(input: {
  scope: WorkspaceScope
  runId: number
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; receipt?: VerificationReceiptV1 }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  assertChapterPostAdoptionExecutionBindingsV1(snapshot)
  try {
    await assertChapterPostAdoptionLineageCurrentV1(input.scope, snapshot)
  } catch (error) {
    if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope,
        runId: input.runId,
        reason: 'parent-run-or-source-artifact-stale',
      })
    }
    throw error
  }
  if (snapshot.projection.state === 'completed' && snapshot.run.terminalReceiptHash) {
    return { snapshot, receiptHash: snapshot.run.terminalReceiptHash }
  }
  const steps = stepIds(snapshot).map(stepId => snapshot.projection.steps[stepId])
  if (steps.some(step => !step || step.status !== 'succeeded')) {
    throw new SfProjectCopyError("/source_5afff7e5e34ad03cb528ba57", '正文后处理尚未完成全部必需步骤。')
  }
  const chapterId = snapshot.contract.scope.chapterIds?.[0]
  if (chapterId == null) throw new SfProjectCopyError("/source_50a7c7d05daa5e104effe74c", '正文后处理运行缺少章节作用域。')
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_9997bf5426db9ae28c37dd48", '正文后处理终态校验找不到来源章节。')
  }
  const selectedTasks = new Set(snapshot.contract.automationAuthorization?.taskTypes
    ?? ['organization', 'memory', 'retrieval', 'consistency'])
  const memory = await getChapterDerivedMemoryStatus(chapter)
  if (selectedTasks.has('memory') && (memory.summary !== 'verified' || memory.handoff !== 'verified')) {
    throw new SfProjectCopyError("/source_6f93ee26db3d45ca2c92069d", '正文后处理终态校验发现 summary/handoff 缺失或已过期。')
  }
  const [chapterChunks, chapterSummaryNodes] = await Promise.all([
    readOwnedRows<Record<string, unknown>>(input.scope, 'retrievalChunks', { owner: 'work' })
      .then(rows => rows.filter(row => row.sourceChapterId === chapterId)),
    readOwnedRows<Record<string, unknown>>(input.scope, 'narrativeSummaryNodes', { owner: 'work' })
      .then(rows => rows.filter(row => row.level === 'chapter' && row.sourceChapterId === chapterId)),
  ])
  if (selectedTasks.has('retrieval') && (
    chapterChunks.length === 0
    || chapterChunks.some(row => row.sourceTextHash !== memory.currentSourceTextHash)
    || chapterSummaryNodes.length === 0
    || chapterSummaryNodes.some(row => row.sourceHash !== memory.currentSourceTextHash)
    || chapterSummaryNodes.some(row => row.status !== 'verified')
  )) {
    throw new SfProjectCopyError("/source_c01fe9c6dcebc39ef866af6e", '正文后处理终态校验发现检索块或叙事摘要未匹配当前正文。')
  }
  const consistencyCandidateHash = selectedTasks.has('consistency')
    ? await verifyPostAdoptionConsistencyEvidenceV1({
        scope: input.scope,
        snapshot,
        chapterId,
        sourceTextHash: memory.currentSourceTextHash,
      })
    : null
  const verifierSetVersion = snapshot.contract.verificationPlan.find(step => step.id === 'chapter-post-adoption.terminal')?.verifier
  if (![CHAPTER_POST_ADOPTION_VERIFIER_SET_V1, CHAPTER_POST_ADOPTION_VERIFIER_SET_V2].includes(verifierSetVersion ?? '')) {
    throw new SfProjectCopyError("/source_aa0f2703fe182b1f537480f7", '正文后处理终态 verifier 版本不受支持。')
  }
  const organizationStep = snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  const organizationCandidateHash = organizationStep?.candidateHash ?? null
  if (selectedTasks.has('organization')) {
    if (!organizationCandidateHash) throw new SfProjectCopyError("/source_0fa66cfe452f78a7b401b9b7", '正文后处理缺少七域交接候选 hash。')
    const organizationAdoption = snapshot.events.find(event => (
      event.type === 'adoption.committed'
        && event.payload.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization
        && event.payload.candidateHash === organizationCandidateHash
    ))
    if (!organizationAdoption) throw new SfProjectCopyError("/source_7b5e6262b825e9dea893a31f", '正文后处理缺少七域交接采纳证据。')
  }
  const contextManifestHashes = stepIds(snapshot).map(stepId => (
    [...snapshot.events].reverse().find((event): event is Extract<typeof event, { type: 'context.assembled' }> => (
      event.type === 'context.assembled' && event.payload.stepId === stepId
    ))
  )?.payload.manifestHash ?? '')
  if (contextManifestHashes.some(hash => !hash)) throw new SfProjectCopyError("/source_dfca99675314ffe1cfdeec4f", '正文后处理缺少 Context Manifest 证据。')
  const candidateHashes = steps.map(step => step?.candidateHash ?? step?.outputHash ?? '').filter(Boolean)
  const adoptionEventIds = (await db.agentRunEvents.where('runId').equals(input.runId).toArray())
    .filter(row => row.id != null && row.type === 'adoption.committed')
    .map(row => row.id!)
  const postState = await postStateHash({ scope: input.scope, chapterId })
  snapshot = await append(input.scope, snapshot, 'verification.started', {
    verifierSetVersion: verifierSetVersion!,
  })
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: input.runId,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes,
    candidateHashes,
    adoptionEventIds,
    postStateHash: postState,
    verifierSetVersion: verifierSetVersion!,
    ...(snapshot.contract.lineage?.parent ? { lineage: snapshot.contract.lineage.parent } : {}),
    criteria: [
      ...(selectedTasks.has('retrieval') ? [{ id: 'chapter-post-adoption.retrieval', status: 'passed' as const, evidenceRefs: [`step:${CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval}`] }] : []),
      ...(selectedTasks.has('organization') && organizationCandidateHash ? [{ id: 'chapter-post-adoption.organization', status: 'passed' as const, evidenceRefs: [`event:${organizationCandidateHash}`] }] : []),
      ...(selectedTasks.has('memory') ? [{ id: 'chapter-post-adoption.memory', status: 'passed' as const, evidenceRefs: [`step:${CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory}`] }] : []),
      ...(consistencyCandidateHash ? [{
        id: 'chapter-post-adoption.consistency',
        status: 'passed' as const,
        evidenceRefs: [`candidate:${consistencyCandidateHash}`],
      }] : []),
      { id: 'chapter-post-adoption.post-state', status: 'passed', evidenceRefs: [`post-state:${postState}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  return { snapshot, receiptHash: receipt.receiptHash, receipt }
}
