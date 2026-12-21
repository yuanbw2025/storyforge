import { getLang, type LangCode } from '../../../i18n'
import { isLangCode } from '../../../i18n/catalog'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../finite-budget'
import Dexie from 'dexie'
import { chat, resolveRequestConfig, type ChatResult } from '../../ai/client'
import { getAIConfigRequiredError, isAIConfigReady } from '../../ai/config-readiness'
import { hashChapterText } from '../../ai/chapter-memory/text-normalization'
import { db } from '../../db/schema'
import {
  buildImpactOutlineRegenerationMessagesV1,
  parseImpactOutlineRegenerationResultStrictV1,
  readImpactOutlineRegenerationPromptTemplateSnapshotV1,
  readImpactOutlineRegenerationPromptTemplateV1,
  type ImpactOutlineRegenerationResultV1,
} from '../../consistency/impact-outline-regeneration'
import type { ImpactRemediationItemV1 } from '../../consistency/impact-remediation-plan'
import { assembleContext } from '../../registry/assemble-context'
import { adopt } from '../../registry/adopt'
import type { AIConfig, Chapter, ChatMessage, OutlineNode, WorkspaceScope } from '../../types'
import type { AgentRunRecord } from '../../types/agent-run'
import {
  assertRecordInScope,
  readOwnedRows,
  scopeTransactionTables,
} from '../../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import {
  getAgentSkillV1,
  OUTLINE_IMPACT_REGENERATION_CONTEXT_SOURCE_KEYS,
} from '../skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { canonicalStringify, hashCanonicalValue } from './hash'
import {
  readCurrentImpactPostCorrectionReplanV1,
  type ImpactPostCorrectionReplanResultV1,
} from './impact-post-correction-replan-durable'
import {
  assertExpectedImpactReplanCurrentV1,
  assertImpactDependencyProofV1,
  resolveImpactDependencyReadinessV1,
  type ImpactDependencyProofV1,
  type ImpactTargetReadinessV1,
} from './impact-dependency-readiness'
import { nextImpactGenerativeSlotRelationV1 } from './impact-generative-slot'
import { assertReviewedImpactRegenerationV1, bindImpactRegenerationAppenderV1, type ImpactRegenerationAuthorityV1 } from './impact-regeneration-authority'
import { createVerificationReceiptV1 } from './verification-receipt'
import {
  recordCreationModelRequestV1,
  recordCreationModelResponseV1,
  recordUnavailableCreationResponseV1,
} from './creation-response-evidence'

export const IMPACT_OUTLINE_REGENERATION_STEP_ID_V1 = 'impact-remediation:outline-regenerate' as const
export const IMPACT_OUTLINE_REGENERATION_SKILL_ID_V1 = 'outline.impact-summary-regenerate' as const
export const IMPACT_OUTLINE_REGENERATION_VERIFIER_SET_V1 = 'impact-outline-regeneration-terminal-v1' as const
export const IMPACT_OUTLINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1 = OUTLINE_IMPACT_REGENERATION_CONTEXT_SOURCE_KEYS

type RunAI = (messages: ChatMessage[]) => Promise<string>

interface TargetOutlineBaselineV1 {
  id: number
  title: string
  summary: string
  type: string
  parentId: number | null
  worldGroupId: number | null
}

interface ImpactOutlineRegenerationLineageV1 {
  replanRunId: number
  replanReceiptHash: string
  replanOutputHash: string
  planHash: string
  graphHash: string
  itemId: string
}

export type ImpactOutlineDependencyProofV1 = ImpactDependencyProofV1
export type ImpactOutlineRegenerationReadinessV1 = ImpactTargetReadinessV1

export interface ImpactOutlineRegenerationCandidateV1 {
  version: 1
  kind: 'impact-outline-regeneration-candidate'
  instructionLocale?: LangCode
  portable: false
  projectId: number
  worldId: number
  workId: number
  worldGroupId: number | null
  sourceChapterId: number
  targetOutlineNodeId: number
  durableRunId: number
  item: ImpactRemediationItemV1
  lineage: ImpactOutlineRegenerationLineageV1
  dependencyProofs: ImpactOutlineDependencyProofV1[]
  dependencyProofHash: string
  targetBaseline: TargetOutlineBaselineV1
  targetBaselineHash: string
  sourceTextHash: string
  contextManifestHash: string
  contextInputHash: string
  sourceContextHash: string
  promptTemplateHash: string
  promptHash: string
  modelOutputHash: string
  allowedEvidenceRefs: string[]
  result: ImpactOutlineRegenerationResultV1
  resultHash: string
  candidateHash: string
}

interface ImpactOutlineRegenerationAdoptionIntentV1 {
  version: 1
  kind: 'impact-outline-regeneration-adoption-intent'
  portable: false
  candidate: ImpactOutlineRegenerationCandidateV1
  summary: string
  summaryHash: string
  intentHash: string
}

export interface ImpactOutlineRegenerationCompletionV1 {
  snapshot: AgentRunSnapshotV1
  candidate: ImpactOutlineRegenerationCandidateV1
  receiptHash: string
}

export type ImpactOutlineRegenerationBoundaryV1 =
  | 'model.requested'
  | 'model.responded'
  | 'candidate.checkpoint'
  | 'candidate.persisted'

export type ImpactOutlineRegenerationAdoptionBoundaryV1 =
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

interface PreparedInputV1 {
  sourceTextHash: string
  targetBaseline: TargetOutlineBaselineV1
  targetBaselineHash: string
  assembled: Awaited<ReturnType<typeof assembleContext>>
  contextInputHash: string
  sourceContextHash: string
  promptTemplateHash: string
  promptHash: string
  allowedEvidenceRefs: string[]
  messages: ChatMessage[]
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function sameValue(left: unknown, right: unknown): boolean {
  return canonicalStringify(left) === canonicalStringify(right)
}

function exactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw ((sfErrorP05) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP05}字段不在允许闭集。`, {p0: sfErrorP05}))(sfCopyParameter(label))
  }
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

function targetBaseline(row: Record<string, any>): TargetOutlineBaselineV1 {
  return {
    id: row.id,
    title: row.title ?? '',
    summary: row.summary ?? '',
    type: row.type ?? '',
    parentId: row.parentId ?? null,
    worldGroupId: row.worldGroupId ?? null,
  }
}

function contextInput(assembled: Awaited<ReturnType<typeof assembleContext>>) {
  return {
    included: assembled.included,
    omitted: assembled.omitted,
    trimmed: assembled.trimmed,
    segments: assembled.segments.map(segment => ({ label: segment.label, content: segment.content })),
    sourceEvidence: assembled.sourceEvidence,
  }
}

function sourceContextInput(assembled: Awaited<ReturnType<typeof assembleContext>>) {
  // `chapterOutline` and written progress project the target summary. After the
  // expected adoption those registered sources must change, so terminal
  // freshness is anchored to non-target upstream evidence while the target is
  // checked separately against the frozen post-state. Adjacent outlines exclude
  // the current target and therefore remain valid upstream evidence.
  const keys = new Set([
    'chapterContent',
    'adjacentChapterOutlines',
    'canonAssertions',
    'storyCore',
    'characters',
    'storyArcs',
    'consistencyReport',
  ])
  return (assembled.sourceEvidence ?? [])
    .filter(item => keys.has(item.key))
    .map(item => ({ ...item }))
}

function assertEligibleItem(
  replan: ImpactPostCorrectionReplanResultV1,
  itemId: string,
): ImpactRemediationItemV1 {
  const item = replan.output.plan.items.find(candidate => candidate.id === itemId)
  const activeIds = new Set([
    ...replan.output.remainingItemIds,
    ...replan.output.newItemIds,
  ])
  if (!item || !activeIds.has(item.id) || item.mode !== 'author-confirmed'
    || item.action !== 'review-outline' || item.kind !== 'outline'
    || item.table !== 'outlineNodes' || !Number.isInteger(item.recordId)) {
    throw new SfProjectCopyError("/source_2fd42f387be65272e24ab9ff", '当前 H57 plan 中不存在可生成式重建的后续章纲摘要项。')
  }
  return item
}

export async function readImpactOutlineRegenerationReadinessV1(input: {
  scope: WorkspaceScope
  expectedReplan: ImpactPostCorrectionReplanResultV1
  itemId: string
}): Promise<ImpactOutlineRegenerationReadinessV1> {
  const replan = await assertExpectedImpactReplanCurrentV1({
    scope: input.scope,
    expectedReplan: input.expectedReplan,
  })
  const item = assertEligibleItem(replan, input.itemId)
  return resolveImpactDependencyReadinessV1({ scope: input.scope, replan, item })
}

async function prepareInput(input: {
  locale: LangCode
  scope: WorkspaceScope
  replan: ImpactPostCorrectionReplanResultV1
  item: ImpactRemediationItemV1
}): Promise<PreparedInputV1> {
  const source = await db.chapters.get(input.replan.output.sourceChapterId)
  if (!source || !await assertRecordInScope(input.scope, 'chapters', source, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_0d5940128d2115b0abaad0df", '生成式重建的来源章节不存在或越界。')
  }
  const target = await db.outlineNodes.get(input.item.recordId!)
  if (!target || !await assertRecordInScope(input.scope, 'outlineNodes', target, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_eb40f1185472447746c8c534", '生成式重建的目标章纲不存在或越界。')
  }
  if (target.id === source.outlineNodeId || target.type !== 'chapter') {
    throw new SfProjectCopyError("/source_255f21be29ec62d35f46d212", '生成式重建当前只允许选择受影响的后续章纲摘要。')
  }
  const baseline = targetBaseline(target as Record<string, any>)
  const assembled = await assembleContext({
    locale: input.locale,
    projectId: input.scope.projectId,
    scope: input.scope,
    worldGroupId: baseline.worldGroupId,
    chapterId: source.id,
    outlineNodeId: target.id,
    sourceKeys: [...IMPACT_OUTLINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1],
    inputBudgetMaxTokens: 32_000,
  })
  for (const key of ['chapterContent', 'chapterOutline'] as const) {
    const evidence = assembled.sourceEvidence?.find(item => item.key === key)
    if (evidence?.status !== 'included' || evidence.delivery !== 'full') {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_012286ede87cdf3130448bb0", `生成式重建关键 Context “${sfErrorP04}”未无损进入模型。`, {p0: sfErrorP04}))(`${(key)}`)
    }
  }
  const allowedEvidenceRefs = [...new Set(assembled.segments.map(segment => segment.label))]
  const template = readImpactOutlineRegenerationPromptTemplateV1(input.locale)
  const messages = buildImpactOutlineRegenerationMessagesV1({
    locale: input.locale,
    registeredContext: assembled.text,
    item: input.item,
    targetTitle: baseline.title,
    allowedEvidenceRefs,
    template,
  })
  const modelInput = messages.map(message => message.content).join('\n')
  const missing = assembled.segments.find(segment => !modelInput.includes(segment.content))
  if (missing) throw ((sfErrorP03) => new SfProjectCopyError("/source_52bd7ef3eab1c4420b7b11c6", `生成式重建登记来源“${sfErrorP03}”未实际进入模型 Prompt。`, {p0: sfErrorP03}))(`${(missing.label)}`)
  return {
    sourceTextHash: await hashChapterText(source.content ?? ''),
    targetBaseline: baseline,
    targetBaselineHash: await hashCanonicalValue(baseline),
    assembled,
    contextInputHash: await hashCanonicalValue(contextInput(assembled)),
    sourceContextHash: await hashCanonicalValue(sourceContextInput(assembled)),
    promptTemplateHash: await hashCanonicalValue(readImpactOutlineRegenerationPromptTemplateSnapshotV1(template)),
    promptHash: await hashCanonicalValue(messages),
    allowedEvidenceRefs,
    messages,
  }
}

function contract(input: {
  locale: LangCode
  scope: WorkspaceScope
  worldGroupId: number | null
  sourceChapterId: number
  targetOutlineNodeId: number
  parent: ImpactPostCorrectionReplanResultV1
  relation: string
  dependencyProofHash: string
}) {
  const skill = getAgentSkillV1(IMPACT_OUTLINE_REGENERATION_SKILL_ID_V1, 'outline')
  return {
    version: 1 as const,
    objective: getProjectCopy(input.locale).text('/source_681d5cecfc9b53f40b3ac758', { p0: input.targetOutlineNodeId, p1: input.dependencyProofHash }),
    workflowKind: 'generate-verify-revise' as const,
    lineage: { parent: {
      runId: input.parent.snapshot.run.id,
      receiptHash: input.parent.receiptHash,
      relation: input.relation,
      artifactHash: input.parent.output.outputHash,
    } },
    scope: {
      projectId: input.scope.projectId,
      worldGroupId: input.worldGroupId,
      chapterIds: [input.sourceChapterId],
      outlineNodeIds: [input.targetOutlineNodeId],
    },
    permissions: {
      contextSourceKeys: [...IMPACT_OUTLINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1],
      writeTargets: [{ table: 'outlineNodes', fields: ['summary'], mode: 'author-confirmed' as const }],
    },
    executionBindings: [{
      stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
      ...createAgentSkillExecutionBindingV1(skill),
    }],
    budget: {
      maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: 32_000,
      maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens), maxAttemptsPerStep: 1, maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'impact-outline.candidate', kind: 'output-present' as const, required: true },
      { id: 'impact-outline.dependencies', kind: 'deterministic-check' as const, required: true },
      { id: 'impact-outline.author', kind: 'author-confirmed' as const, required: true },
      { id: 'impact-outline.adoption', kind: 'adoption-committed' as const, required: true },
      { id: 'impact-outline.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'impact-outline.terminal', kind: 'terminal' as const,
      verifier: IMPACT_OUTLINE_REGENERATION_VERIFIER_SET_V1,
      criterionIds: ['impact-outline.candidate', 'impact-outline.dependencies', 'impact-outline.author', 'impact-outline.adoption', 'impact-outline.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function isImpactOutlineRegenerationRun(row: AgentRunRecord): boolean {
  return row.contractJson.includes(IMPACT_OUTLINE_REGENERATION_SKILL_ID_V1)
}

function assertItem(value: unknown): asserts value is ImpactRemediationItemV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_d1b89fd6a4ff351b9a5c75d9", '生成式重建影响项无效。')
  const row = value as Record<string, unknown>
  exactKeys(row, ['id', 'nodeId', 'kind', 'table', 'recordId', 'action', 'mode', 'reason', 'dependencyNodeIds'], new SfProjectCopyText("/source_a75571abea8ddd8043df06b9",'生成式重建影响项 '))
  if (typeof row.id !== 'string' || typeof row.nodeId !== 'string' || row.kind !== 'outline'
    || row.table !== 'outlineNodes' || !Number.isInteger(row.recordId)
    || row.action !== 'review-outline' || row.mode !== 'author-confirmed'
    || typeof row.reason !== 'string' || !Array.isArray(row.dependencyNodeIds)) {
    throw new SfProjectCopyError("/source_d6849d3381d2f89635faf743", '生成式重建影响项不完整。')
  }
}

function assertTargetBaseline(value: unknown): asserts value is TargetOutlineBaselineV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_d8850de4381c87772416a148", '目标章纲 baseline 无效。')
  const row = value as Record<string, unknown>
  exactKeys(row, ['id', 'title', 'summary', 'type', 'parentId', 'worldGroupId'], new SfProjectCopyText("/source_05b5786802ad1180b69fcf7c",'目标章纲 baseline '))
  if (!Number.isInteger(row.id) || typeof row.title !== 'string' || typeof row.summary !== 'string'
    || row.type !== 'chapter' || !(row.parentId == null || Number.isInteger(row.parentId))
    || !(row.worldGroupId == null || Number.isInteger(row.worldGroupId))) {
    throw new SfProjectCopyError("/source_5573c0eded4dadecb1a65d69", '目标章纲 baseline 不完整。')
  }
}

async function parseCandidate(value: unknown): Promise<ImpactOutlineRegenerationCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_f24f5ba89a1b4b83b0be687e", '生成式重建候选检查点无效。')
  const row = value as Record<string, any>
  exactKeys(row, [
    ...(isLangCode(row.instructionLocale) ? ['instructionLocale'] : []),
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'worldGroupId',
    'sourceChapterId', 'targetOutlineNodeId', 'durableRunId', 'item', 'lineage',
    'dependencyProofs', 'dependencyProofHash', 'targetBaseline',
    'targetBaselineHash', 'sourceTextHash', 'contextManifestHash', 'contextInputHash',
    'sourceContextHash', 'promptTemplateHash', 'promptHash', 'modelOutputHash',
    'allowedEvidenceRefs', 'result', 'resultHash', 'candidateHash',
  ], new SfProjectCopyText("/source_ec5827b31c005c5eb67d312b",'生成式重建候选 '))
  if (row.version !== 1 || row.kind !== 'impact-outline-regeneration-candidate' || row.portable !== false
    || ![row.projectId, row.worldId, row.workId, row.sourceChapterId, row.targetOutlineNodeId, row.durableRunId]
      .every((id: unknown) => Number.isInteger(id) && (id as number) > 0)
    || !(row.worldGroupId == null || Number.isInteger(row.worldGroupId))
    || ![
      row.dependencyProofHash, row.targetBaselineHash, row.sourceTextHash, row.contextManifestHash, row.contextInputHash,
      row.sourceContextHash, row.promptTemplateHash, row.promptHash, row.modelOutputHash,
      row.resultHash, row.candidateHash,
    ].every(isHash)
    || !Array.isArray(row.allowedEvidenceRefs) || !Array.isArray(row.dependencyProofs)) {
    throw new SfProjectCopyError("/source_0cf7c6d65315d782f31cd1be", '生成式重建候选检查点不完整。')
  }
  assertItem(row.item)
  assertTargetBaseline(row.targetBaseline)
  row.dependencyProofs.forEach(assertImpactDependencyProofV1)
  if (await hashCanonicalValue(row.dependencyProofs) !== row.dependencyProofHash) {
    throw new SfProjectCopyError("/source_92e633d7cea851db01b9f7db", '生成式重建依赖证明 hash 不匹配。')
  }
  if (!row.lineage || typeof row.lineage !== 'object' || Array.isArray(row.lineage)) throw new SfProjectCopyError("/source_38b05724999047877ccfbb09", '生成式重建 lineage 无效。')
  exactKeys(row.lineage, ['replanRunId', 'replanReceiptHash', 'replanOutputHash', 'planHash', 'graphHash', 'itemId'], new SfProjectCopyText("/source_5d6b87dd402dd51b97ddbab4",'生成式重建 lineage '))
  if (!Number.isInteger(row.lineage.replanRunId)
    || ![row.lineage.replanReceiptHash, row.lineage.replanOutputHash, row.lineage.planHash, row.lineage.graphHash].every(isHash)
    || row.lineage.itemId !== row.item.id || row.targetOutlineNodeId !== row.item.recordId
    || row.targetBaseline.id !== row.targetOutlineNodeId
    || await hashCanonicalValue(row.targetBaseline) !== row.targetBaselineHash) {
    throw new SfProjectCopyError("/source_65b12fe5b0a306182c539189", '生成式重建 lineage 或目标 baseline 不匹配。')
  }
  const result = parseImpactOutlineRegenerationResultStrictV1(JSON.stringify(row.result), row.allowedEvidenceRefs)
  if (!sameValue(result, row.result) || await hashCanonicalValue(result) !== row.resultHash) {
    throw new SfProjectCopyError("/source_86e9ae9da3e33fb0a9460255", '生成式重建结果或 hash 不匹配。')
  }
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_ac7d9fd44eefe112fe9c0372", '生成式重建候选 hash 不匹配。')
  return row as ImpactOutlineRegenerationCandidateV1
}

async function parseState(value: unknown): Promise<{
  candidate: ImpactOutlineRegenerationCandidateV1
  intent: ImpactOutlineRegenerationAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'impact-outline-regeneration-adoption-intent') {
    const row = value as Record<string, any>
    exactKeys(row, ['version', 'kind', 'portable', 'candidate', 'summary', 'summaryHash', 'intentHash'], new SfProjectCopyText("/source_4f05c3601419004a74b3ca09",'生成式重建采纳意图 '))
    if (row.version !== 1 || row.portable !== false || typeof row.summary !== 'string'
      || !isHash(row.summaryHash) || !isHash(row.intentHash)) throw new SfProjectCopyError("/source_033247eb14fbb96778f45999", '生成式重建采纳意图不完整。')
    const candidate = await parseCandidate(row.candidate)
    if (row.summary !== candidate.result.summary || await hashCanonicalValue({ summary: row.summary }) !== row.summaryHash) {
      throw new SfProjectCopyError("/source_932949d256184716c405a7bd", '生成式重建冻结摘要与候选不匹配。')
    }
    const { intentHash, ...body } = row
    if (await hashCanonicalValue(body) !== intentHash) throw new SfProjectCopyError("/source_33932ea8f19f2e5c7c0ea122", '生成式重建采纳意图 hash 不匹配。')
    return { candidate, intent: row as ImpactOutlineRegenerationAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_f5c8367601a958ecd732b32f", '生成式重建运行缺少可信检查点。')
  return parseState(checkpoint.resumePayload)
}

async function repairCandidateEventIfNeeded(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ImpactOutlineRegenerationCandidateV1,
): Promise<AgentRunSnapshotV1> {
  const step = snapshot.projection.steps[IMPACT_OUTLINE_REGENERATION_STEP_ID_V1]
  if (step?.candidateHash) return snapshot
  if (step?.status !== 'running') throw new SfProjectCopyError("/source_f0ec4f214cfd10f2f26d4f08", '生成式重建候选事件无法安全恢复。')
  return append(scope, snapshot, 'candidate.persisted', {
    stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
}

async function pauseUnsafeRun(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, reason: string) {
  if (['running', 'awaiting_confirmation'].includes(snapshot.projection.state)) {
    return append(scope, snapshot, 'run.paused', { reason, recoverable: false })
  }
  return snapshot
}

function assertCandidateScope(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ImpactOutlineRegenerationCandidateV1,
): void {
  if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId || candidate.workId !== scope.workId
    || snapshot.run.projectId !== scope.projectId
    || snapshot.run.id !== candidate.durableRunId
    || snapshot.contract.lineage?.parent.runId !== candidate.lineage.replanRunId
    || snapshot.contract.lineage.parent.receiptHash !== candidate.lineage.replanReceiptHash
    || snapshot.contract.lineage.parent.artifactHash !== candidate.lineage.replanOutputHash
    || snapshot.contract.executionBindings?.[0]?.stepId !== IMPACT_OUTLINE_REGENERATION_STEP_ID_V1) {
    throw new SfProjectCopyError("/source_575050291c79ffc3690c49df", '生成式重建候选与当前 Work 或 H57 lineage 不匹配。')
  }
  const target = snapshot.contract.permissions.writeTargets[0]
  if (snapshot.contract.permissions.writeTargets.length !== 1 || target.table !== 'outlineNodes'
    || !sameValue(target.fields, ['summary']) || target.mode !== 'author-confirmed') {
    throw new SfProjectCopyError("/source_0e06257efb280f2c746e1330", '生成式重建 Run 写权限已损坏。')
  }
}

async function currentEvidence(
  scope: WorkspaceScope,
  candidate: ImpactOutlineRegenerationCandidateV1,
  intent?: ImpactOutlineRegenerationAdoptionIntentV1 | null,
) {
  const currentReplan = await readCurrentImpactPostCorrectionReplanV1({
    scope,
    chapterId: candidate.sourceChapterId,
  }).catch(() => null)
  const lineageFresh = !!currentReplan
    && currentReplan.snapshot.run.id === candidate.lineage.replanRunId
    && currentReplan.receiptHash === candidate.lineage.replanReceiptHash
    && currentReplan.output.outputHash === candidate.lineage.replanOutputHash
    && currentReplan.output.plan.planHash === candidate.lineage.planHash
    && currentReplan.output.graph.graphHash === candidate.lineage.graphHash
  const item = currentReplan?.output.plan.items.find(row => row.id === candidate.item.id)
  const itemFresh = lineageFresh && !!item && sameValue(item, candidate.item)
  let dependencyFresh = false
  if (currentReplan && itemFresh && item) {
    try {
      const readiness = await resolveImpactDependencyReadinessV1({ scope, replan: currentReplan, item })
      dependencyFresh = readiness.ready
        && readiness.proofHash === candidate.dependencyProofHash
        && sameValue(readiness.proofs, candidate.dependencyProofs)
    } catch {
      dependencyFresh = false
    }
  }
  let prepared: PreparedInputV1 | null = null
  if (currentReplan && item) {
    try { prepared = await prepareInput({ scope, replan: currentReplan, item, locale: candidate.instructionLocale ?? 'zh-CN' }) } catch { /* stale */ }
  }
  const currentTarget = await db.outlineNodes.get(candidate.targetOutlineNodeId)
  const target = currentTarget && await assertRecordInScope(scope, 'outlineNodes', currentTarget, { owner: 'work' })
    ? targetBaseline(currentTarget as Record<string, any>)
    : null
  const targetOriginalFresh = !!target && sameValue(target, candidate.targetBaseline)
  const targetPostMatches = !!target && !!intent
    && target.id === candidate.targetOutlineNodeId
    && target.title === candidate.targetBaseline.title
    && target.type === candidate.targetBaseline.type
    && target.parentId === candidate.targetBaseline.parentId
    && target.worldGroupId === candidate.targetBaseline.worldGroupId
    && target.summary === intent.summary
  return {
    lineageFresh,
    itemFresh,
    dependencyFresh,
    prepared,
    sourceFresh: prepared?.sourceTextHash === candidate.sourceTextHash
      && prepared?.sourceContextHash === candidate.sourceContextHash,
    contextFresh: prepared?.contextInputHash === candidate.contextInputHash,
    promptFresh: prepared?.promptTemplateHash === candidate.promptTemplateHash
      && prepared?.promptHash === candidate.promptHash,
    templateFresh: prepared?.promptTemplateHash === candidate.promptTemplateHash,
    targetOriginalFresh,
    targetPostMatches,
  }
}

export async function readImpactOutlineRegenerationSourceV1(input: { scope: WorkspaceScope; expectedReplan: ImpactPostCorrectionReplanResultV1; itemId: string }) {
  const replan = await assertExpectedImpactReplanCurrentV1({ scope: input.scope, expectedReplan: input.expectedReplan })
  const item = assertEligibleItem(replan, input.itemId)
  const readiness = await resolveImpactDependencyReadinessV1({ scope: input.scope, replan, item })
  if (!readiness.ready) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_7abd9711443e91effc90b16e", `生成式重建依赖未就绪：${sfErrorP02}`, {p0: sfErrorP02}))(`${(readiness.blockers.join('；'))}`)
  }
  const prepared = await prepareInput({ scope: input.scope, replan, item, locale: getLang() })
  const sourceRevision = await hashCanonicalValue({ replanHash: replan.output.outputHash, item, dependencyHash: readiness.proofHash,
    sourceTextHash: prepared.sourceTextHash, targetBaselineHash: prepared.targetBaselineHash,
    contextInputHash: prepared.contextInputHash, promptHash: prepared.promptHash })
  return { replan, item, readiness, prepared, sourceRevision }
}

export async function generateImpactOutlineRegenerationCandidateV1(input: {
  scope: WorkspaceScope
  authority?: ImpactRegenerationAuthorityV1
  expectedReplan: ImpactPostCorrectionReplanResultV1
  itemId: string
  aiConfig?: AIConfig
  runAI?: RunAI
  onDurableBoundary?: (
    boundary: ImpactOutlineRegenerationBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ImpactOutlineRegenerationCandidateV1 }> {
  const callbackReceiver = input
  const runAI = input.runAI
  const locale = getLang()
  const onDurableBoundary = input.onDurableBoundary
  input = { ...input, scope: { ...input.scope }, expectedReplan: structuredClone(input.expectedReplan),
    aiConfig: input.aiConfig ? { ...input.aiConfig } : undefined }
  const appendAuthorized = bindImpactRegenerationAppenderV1(input.scope, input.authority)
  await input.authority?.assertCommitAuthority()
  const notify = (boundary: ImpactOutlineRegenerationBoundaryV1, current: AgentRunSnapshotV1) =>
    onDurableBoundary?.call(callbackReceiver, boundary, current)
  if (!input.runAI && !input.aiConfig) throw new SfProjectCopyError("/source_2b829e25283e3796fabdac48", '生成式重建缺少 AI 配置。')
  const requestMeta = {
    category: 'outline.impact-regenerate' as const,
    projectId: input.scope.projectId,
    configOverrides: { maxTokens: 0 },
    contextOverflowPolicy: 'reject' as const,
  }
  if (!input.runAI) {
    const effective = resolveRequestConfig(input.aiConfig!, requestMeta).config
    if (!isAIConfigReady(effective)) throw getAIConfigRequiredError(effective)
  }
  const { replan, item, readiness, prepared, sourceRevision } = await readImpactOutlineRegenerationSourceV1(input)
  if (input.authority?.sourceRevision !== undefined && input.authority.sourceRevision !== sourceRevision) throw new SfProjectCopyError('/source_3f51db2139cec87115cfa643', '影响重建所用的原始资料或提示词已变化。')
  const relation = await nextImpactGenerativeSlotRelationV1({ scope: input.scope, replan })
  const authority = input.authority
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    ...(authority && { initialize: { tables: [db.projects], async record(created, transaction) {
      await authority.assertCommitAuthority(transaction)
      return created
    } } }),
    worldGroupId: prepared.targetBaseline.worldGroupId,
    contract: contract({
      locale,
      scope: input.scope,
      worldGroupId: prepared.targetBaseline.worldGroupId,
      sourceChapterId: replan.output.sourceChapterId,
      targetOutlineNodeId: item.recordId!,
      parent: replan,
      relation,
      dependencyProofHash: readiness.proofHash,
    }),
  })
  await authority?.onRunPrepared?.(snapshot)
  snapshot = await appendAuthorized(snapshot, 'step.scheduled', { stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1 })
  snapshot = await appendAuthorized(snapshot, 'step.started', { stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1, attempt: 1 })
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: prepared.targetBaseline.worldGroupId,
    declaredSourceKeys: [...IMPACT_OUTLINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1],
    assembled: prepared.assembled,
    boundary: { chapterId: replan.output.sourceChapterId, outlineNodeId: item.recordId! },
    readerVersion: 'impact-outline-regeneration-context-v1',
  })
  snapshot = await appendAuthorized(snapshot, 'context.assembled', {
    stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  const requestEvidence = await recordCreationModelRequestV1({
    scope: input.scope, snapshot, stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    attempt: 1, contextManifestHash: manifest.manifestHash, messages: prepared.messages,
  })
  snapshot = requestEvidence.snapshot
  snapshot = await appendAuthorized(snapshot, 'model.requested', {
    stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]),
  })
  let raw: string
  const resultMeta: ChatResult = {}
  try {
    await notify('model.requested', snapshot)
    await authority?.assertMayDispatch?.()
    authority?.signal?.throwIfAborted()
    raw = await (runAI
      ? runAI.call(callbackReceiver, prepared.messages)
      : chat(prepared.messages, input.aiConfig!, {
          category: 'outline.impact-regenerate',
          projectId: input.scope.projectId,
          configOverrides: { maxTokens: 0 },
          contextOverflowPolicy: 'reject',
        }, authority?.signal, resultMeta))
  } catch (error) {
    const failed = await recordUnavailableCreationResponseV1({ snapshot, request: requestEvidence.request, result: resultMeta, error })
    try { snapshot = await pauseUnsafeRun(input.scope, failed.snapshot, 'impact-outline-model-outcome-unknown') }
    catch (persistenceFailure) {
      throw Object.assign(new SfProjectCopyError("/source_9d38c4674795b21ae06c1b06", '生成式重建请求结果未知，暂停证据未能完整保存。'), {
        cause: failed.report, persistenceFailures: [persistenceFailure],
      })
    }
    throw failed.report
  }
  snapshot = await recordCreationModelResponseV1({ snapshot, request: requestEvidence.request, raw, result: resultMeta })
  snapshot = await appendAuthorized(snapshot, 'model.responded', {
    stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue({ raw }),
  })
  try {
    await notify('model.responded', snapshot)
  } catch (error) {
    try { snapshot = await pauseUnsafeRun(input.scope, snapshot, 'impact-outline-model-result-uncheckpointed') }
    catch (persistenceFailure) {
      throw Object.assign(new SfProjectCopyError("/source_3a8085b20c2b21e623adfbf2", '生成式重建结果已留存，暂停证据未能完整保存。'), {
        cause: error, persistenceFailures: [persistenceFailure],
      })
    }
    throw error
  }
  let result: ImpactOutlineRegenerationResultV1
  try {
    result = parseImpactOutlineRegenerationResultStrictV1(raw, prepared.allowedEvidenceRefs)
  } catch (error) {
    snapshot = await appendAuthorized(snapshot, 'step.failed', {
      stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
      attempt: 1,
      code: 'impact-outline-protocol-failed', retryable: false, category: 'protocol', action: 'fail',
    })
    await appendAuthorized(snapshot, 'run.failed', { code: 'impact-outline-protocol-failed', retryable: false })
    throw error
  }
  const lineage: ImpactOutlineRegenerationLineageV1 = {
    replanRunId: replan.snapshot.run.id,
    replanReceiptHash: replan.receiptHash,
    replanOutputHash: replan.output.outputHash,
    planHash: replan.output.plan.planHash,
    graphHash: replan.output.graph.graphHash,
    itemId: item.id,
  }
  const body = {
    version: 1 as const,
    kind: 'impact-outline-regeneration-candidate' as const,
    instructionLocale: locale,
    portable: false as const,
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    worldGroupId: prepared.targetBaseline.worldGroupId,
    sourceChapterId: replan.output.sourceChapterId,
    targetOutlineNodeId: item.recordId!,
    durableRunId: snapshot.run.id,
    item,
    lineage,
    dependencyProofs: readiness.proofs,
    dependencyProofHash: readiness.proofHash,
    targetBaseline: prepared.targetBaseline,
    targetBaselineHash: prepared.targetBaselineHash,
    sourceTextHash: prepared.sourceTextHash,
    contextManifestHash: manifest.manifestHash,
    contextInputHash: prepared.contextInputHash,
    sourceContextHash: prepared.sourceContextHash,
    promptTemplateHash: prepared.promptTemplateHash,
    promptHash: prepared.promptHash,
    modelOutputHash: await hashCanonicalValue({ raw }),
    allowedEvidenceRefs: prepared.allowedEvidenceRefs,
    result,
    resultHash: await hashCanonicalValue(result),
  }
  const candidate: ImpactOutlineRegenerationCandidateV1 = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({
    scope: input.scope,
    runId: snapshot.run.id,
    resumePayload: candidate,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority: authority?.assertCommitAuthority,
  })
  snapshot = saved.snapshot
  await notify('candidate.checkpoint', snapshot)
  snapshot = await appendAuthorized(snapshot, 'candidate.persisted', {
    stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
  await notify('candidate.persisted', snapshot)
  return { snapshot, candidate }
}

export async function readImpactOutlineRegenerationRunV1(input: { scope: WorkspaceScope; sourceChapterId: number; runId: number }) {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (!isImpactOutlineRegenerationRun(snapshot.run) || snapshot.contract.scope.chapterIds?.[0] !== input.sourceChapterId) {
    throw new SfProjectCopyError('/source_de91028cf3d918f146689544', '原影响重建任务不属于当前来源章节。')
  }
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!checkpoint) return { snapshot, candidate: undefined, recovering: false, liveStateMatches: undefined }
  const { candidate, intent } = await parseState(checkpoint.resumePayload)
  assertCandidateScope(input.scope, snapshot, candidate)
  const liveStateMatches = snapshot.projection.terminalReceiptHash && intent
    ? (await currentEvidence(input.scope, candidate, intent).catch(() => null))?.targetPostMatches === true : undefined
  return { snapshot, candidate, recovering: Boolean(intent && !snapshot.projection.terminalReceiptHash), liveStateMatches }
}

export async function readPendingImpactOutlineRegenerationCandidateV1(input: {
  scope: WorkspaceScope
  sourceChapterId: number
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ImpactOutlineRegenerationCandidateV1; recovering: boolean } | null> {
  const replan = await readCurrentImpactPostCorrectionReplanV1({ scope: input.scope, chapterId: input.sourceChapterId })
  if (!replan) return null
  const rows = (await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => row.parentRunId === replan.snapshot.run.id
      && ['running', 'awaiting_confirmation', 'verifying'].includes(row.status)
      && isImpactOutlineRegenerationRun(row))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      assertCandidateScope(input.scope, snapshot, state.candidate)
      snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, state.candidate)
      const evidence = await currentEvidence(input.scope, state.candidate, state.intent)
      if (snapshot.projection.steps[IMPACT_OUTLINE_REGENERATION_STEP_ID_V1]?.candidateHash
        !== state.candidate.candidateHash) continue
      const commonFresh = evidence.lineageFresh && evidence.itemFresh && evidence.dependencyFresh
        && evidence.sourceFresh && evidence.templateFresh
      if (!state.intent && snapshot.projection.state === 'awaiting_confirmation'
        && commonFresh && evidence.contextFresh && evidence.promptFresh && evidence.targetOriginalFresh) {
        return { snapshot, candidate: state.candidate, recovering: false }
      }
      // The verified checkpoint already fixes the author's choice. Offer that
      // same Run for continuation without replacing it with a fresh candidate.
      if (state.intent && commonFresh
        && ['awaiting_confirmation', 'running', 'verifying'].includes(snapshot.projection.state)
        && (evidence.targetPostMatches
          || (evidence.targetOriginalFresh && evidence.contextFresh && evidence.promptFresh))) {
        return { snapshot, candidate: state.candidate, recovering: true }
      }
    } catch {
      // Damaged or stale candidates remain auditable but are never offered.
    }
  }
  return null
}

async function writeSummaryAtomic(
  scope: WorkspaceScope,
  candidate: ImpactOutlineRegenerationCandidateV1,
  intent: ImpactOutlineRegenerationAdoptionIntentV1,
  authority?: ImpactRegenerationAuthorityV1,
): Promise<void> {
  await db.transaction('rw', scopeTransactionTables(db.chapters, db.outlineNodes), async transaction => {
    const hashText = (content: string) => authority ? hashChapterText(content) : Dexie.waitFor(hashChapterText(content))
    const save = async () => {
      if (authority) await authority.assertCommitAuthority(transaction)
      const chapters = authority ? transaction.table<Chapter, number>('chapters') : db.chapters
      const source = await chapters.get(candidate.sourceChapterId)
      const targets = authority ? transaction.table<OutlineNode, number>('outlineNodes') : db.outlineNodes
      const target = await targets.get(candidate.targetOutlineNodeId)
      if (!source || !await assertRecordInScope(scope, 'chapters', source, { owner: 'work' })
        || await hashText(source.content ?? '') !== candidate.sourceTextHash) {
        throw new SfProjectCopyError("/source_fe522201656e0b74860d35ee", '生成式重建 CAS 失败：来源正文已变化。')
      }
      if (!target || !await assertRecordInScope(scope, 'outlineNodes', target, { owner: 'work' })
        || !sameValue(targetBaseline(target as Record<string, any>), candidate.targetBaseline)) {
        throw new SfProjectCopyError("/source_b3765edea612490fd8fa4635", '生成式重建 CAS 失败：目标章纲已变化。')
      }
      const result = await adopt({
        projectId: scope.projectId,
        scope,
        recordId: candidate.targetOutlineNodeId,
        target: 'outlineNodes',
        mode: 'merge-diffs',
        data: { summary: intent.summary },
      }, authority ? { transaction, bindOutlineTransaction: true } : undefined)
      if (result.written.length !== 1 || result.unknown.length || result.typeErrors.length
        || result.fkErrors.length || result.skipped.length) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_b7d4305761e6335c950c0215", `生成式重建摘要未完整通过注册表：${sfErrorP0}。`, {p0: sfErrorP0}))(`${(result.skipped[0]?.reason ?? getProjectCopy().text('/source_c828a5b6e19d78017fb94724'))}`)
      }
      if (authority) await authority.assertCommitAuthority(transaction)
    }
    if (authority) await Dexie.waitFor(save())
    else await save()
  })
}

function hasEvent(snapshot: AgentRunSnapshotV1, type: string): boolean {
  return snapshot.events.some(event => event.type === type)
}

export async function adoptImpactOutlineRegenerationCandidateV1(input: {
  scope: WorkspaceScope
  authority?: ImpactRegenerationAuthorityV1
  runId: number
  onDurableBoundary?: (
    boundary: ImpactOutlineRegenerationAdoptionBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<ImpactOutlineRegenerationCompletionV1> {
  const appendAuthorized = bindImpactRegenerationAppenderV1(input.scope, input.authority)
  await input.authority?.assertCommitAuthority()
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate
  let intent = state.intent
  assertCandidateScope(input.scope, snapshot, candidate)
  assertReviewedImpactRegenerationV1(snapshot, candidate.candidateHash, input.authority)
  snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate)
  let evidence = await currentEvidence(input.scope, candidate, intent)
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh
      || !evidence.templateFresh || !evidence.targetPostMatches) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope, runId: snapshot.run.id, reason: 'impact-outline-terminal-evidence-stale',
      })
      throw new SfProjectCopyError("/source_e92e21685cc755f8ad066608", '生成式重建完成回执已过期。')
    }
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  }
  if (snapshot.projection.state === 'awaiting_confirmation' && !intent) {
    if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh
      || !evidence.contextFresh || !evidence.promptFresh || !evidence.targetOriginalFresh) {
      snapshot = await appendAuthorized(snapshot, 'candidate.staled', {
        stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'impact-outline-source-target-context-or-parent-changed',
      })
      throw new SfProjectCopyError("/source_438fae9608b5bc981d806959", '来源、目标、登记 Context、Prompt 或 H57 plan 已变化，请重新生成。')
    }
    const body = {
      version: 1 as const,
      kind: 'impact-outline-regeneration-adoption-intent' as const,
      portable: false as const,
      candidate,
      summary: candidate.result.summary,
      summaryHash: await hashCanonicalValue({ summary: candidate.result.summary }),
    }
    intent = { ...body, intentHash: await hashCanonicalValue(body) }
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent,
      expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: input.authority?.assertCommitAuthority })
    snapshot = saved.snapshot
    await input.onDurableBoundary?.('intent.checkpoint', snapshot)
  }
  if (!intent) throw new SfProjectCopyError("/source_a48e368f12dba14a5a3c7057", '生成式重建缺少冻结采纳意图。')
  if (snapshot.projection.steps[IMPACT_OUTLINE_REGENERATION_STEP_ID_V1]?.confirmation !== 'adopt') {
    snapshot = await appendAuthorized(snapshot, 'confirmation.recorded', {
      stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    })
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
  }
  if (!hasEvent(snapshot, 'adoption.started')) {
    snapshot = await appendAuthorized(snapshot, 'adoption.started', {
      stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate, intent)
  if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh || !evidence.templateFresh
    || (!evidence.targetPostMatches && (!evidence.contextFresh || !evidence.promptFresh))) {
    await pauseUnsafeRun(input.scope, snapshot, 'impact-outline-source-or-parent-changed-after-confirmation')
    throw new SfProjectCopyError("/source_f7b6db94b44dcd41997dc47e", '确认后来源 Context、Prompt 模板或 H57 plan 已变化，正式写入已停止。')
  }
  if (!evidence.targetPostMatches) {
    if (!evidence.targetOriginalFresh) {
      await pauseUnsafeRun(input.scope, snapshot, 'impact-outline-target-diverged')
      throw new SfProjectCopyError("/source_8e67b70fd565d3cf3c0659f4", '确认后目标章纲已变化，正式写入已停止。')
    }
    await writeSummaryAtomic(input.scope, candidate, intent, input.authority)
    await input.onDurableBoundary?.('formal.written', snapshot)
  }
  if (!hasEvent(snapshot, 'adoption.committed')) {
    snapshot = await appendAuthorized(snapshot, 'adoption.committed', {
      stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash: await hashCanonicalValue({
        intentHash: intent.intentHash,
        table: 'outlineNodes',
        recordId: candidate.targetOutlineNodeId,
        summary: intent.summary,
      }),
    })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  if (snapshot.projection.steps[IMPACT_OUTLINE_REGENERATION_STEP_ID_V1]?.status !== 'succeeded') {
    snapshot = await appendAuthorized(snapshot, 'step.succeeded', {
      stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
      attempt: 1,
      outputHash: candidate.resultHash,
    })
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state !== 'verifying' && !snapshot.projection.terminalReceiptHash) {
    snapshot = await appendAuthorized(snapshot, 'verification.started', {
      verifierSetVersion: IMPACT_OUTLINE_REGENERATION_VERIFIER_SET_V1,
    })
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate, intent)
  if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh
    || !evidence.templateFresh || !evidence.targetPostMatches) {
    await pauseUnsafeRun(input.scope, snapshot, 'impact-outline-terminal-evidence-stale')
    throw new SfProjectCopyError("/source_639cfb29b7c9539b4448546f", '生成式重建终验时父计划、来源或正式摘要已变化。')
  }
  const postStateHash = await hashCanonicalValue({
    table: 'outlineNodes',
    recordId: candidate.targetOutlineNodeId,
    summary: intent.summary,
    parentArtifactHash: candidate.lineage.replanOutputHash,
  })
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [],
    postStateHash,
    verifierSetVersion: IMPACT_OUTLINE_REGENERATION_VERIFIER_SET_V1,
    lineage: {
      runId: candidate.lineage.replanRunId,
      receiptHash: candidate.lineage.replanReceiptHash,
      relation: snapshot.run.parentRelation!,
      artifactHash: candidate.lineage.replanOutputHash,
    },
    criteria: [
      { id: 'impact-outline.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'impact-outline.dependencies', status: 'passed', evidenceRefs: [`dependencies:${candidate.dependencyProofHash}`] },
      { id: 'impact-outline.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'impact-outline.adoption', status: 'passed', evidenceRefs: [`summary:${intent.summaryHash}`] },
      { id: 'impact-outline.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await appendAuthorized(snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function rejectImpactOutlineRegenerationCandidateV1(input: {
  scope: WorkspaceScope
  authority?: ImpactRegenerationAuthorityV1
  runId: number
}): Promise<AgentRunSnapshotV1> {
  const appendAuthorized = bindImpactRegenerationAppenderV1(input.scope, input.authority)
  await input.authority?.assertCommitAuthority()
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const { candidate, intent } = await latestState(input.scope, input.runId)
  assertCandidateScope(input.scope, snapshot, candidate)
  assertReviewedImpactRegenerationV1(snapshot, candidate.candidateHash, input.authority)
  snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate)
  const rejected = snapshot.events.some(event => event.type === 'confirmation.recorded' && event.payload.decision === 'reject'
    && event.payload.candidateHash === candidate.candidateHash)
  if (intent || (snapshot.projection.state !== 'awaiting_confirmation' && !(snapshot.projection.state === 'running' && rejected))) {
    throw new SfProjectCopyError("/source_d540cec96d76ade4fc0509f3", '生成式重建候选不在可拒绝状态。')
  }
  if (!rejected) snapshot = await appendAuthorized(snapshot, 'confirmation.recorded', {
    stepId: IMPACT_OUTLINE_REGENERATION_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    decision: 'reject',
  })
  return appendAuthorized(snapshot, 'run.cancelled', { reason: 'author-rejected-impact-outline-regeneration' })
}

export async function readCompletedImpactOutlineRegenerationsV1(input: {
  scope: WorkspaceScope
  sourceChapterId: number
}): Promise<ImpactOutlineRegenerationCompletionV1[]> {
  const replan = await readCurrentImpactPostCorrectionReplanV1({ scope: input.scope, chapterId: input.sourceChapterId })
  if (!replan) return []
  const rows = (await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => row.parentRunId === replan.snapshot.run.id && row.status === 'completed'
      && isImpactOutlineRegenerationRun(row))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  const completed: ImpactOutlineRegenerationCompletionV1[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      assertCandidateScope(input.scope, snapshot, state.candidate)
      if (!state.intent || !snapshot.projection.terminalReceiptHash || seen.has(state.candidate.item.id)) continue
      const evidence = await currentEvidence(input.scope, state.candidate, state.intent)
      if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh
        || !evidence.templateFresh || !evidence.targetPostMatches) {
        snapshot = await staleAgentRunVerificationV1({
          scope: input.scope, runId: row.id, reason: 'impact-outline-completion-stale',
        })
        continue
      }
      seen.add(state.candidate.item.id)
      completed.push({ snapshot, candidate: state.candidate, receiptHash: snapshot.projection.terminalReceiptHash })
    } catch {
      // Damaged historical completions remain auditable but are not current evidence.
    }
  }
  return completed
}
