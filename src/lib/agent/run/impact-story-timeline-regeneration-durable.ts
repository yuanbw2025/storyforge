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
import {
  buildImpactStoryTimelineRegenerationMessagesV1,
  parseImpactStoryTimelineRegenerationResultStrictV1,
  readImpactStoryTimelineRegenerationPromptTemplateSnapshotV1,
  readImpactStoryTimelineRegenerationPromptTemplateV1,
  type ImpactStoryTimelineRegenerationResultV1,
  type ImpactStoryTimelineTargetV1,
} from '../../consistency/impact-story-timeline-regeneration'
import type { ImpactRemediationItemV1 } from '../../consistency/impact-remediation-plan'
import { db } from '../../db/schema'
import { assembleContext } from '../../registry/assemble-context'
import { adopt } from '../../registry/adopt'
import type { AIConfig, Chapter, ChatMessage, StoryTimelineEvent, WorkspaceScope } from '../../types'
import type { AgentRunRecord } from '../../types/agent-run'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { getAgentSkillV1 } from '../skill-registry'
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
  assertExpectedImpactReplanCurrentV1,
  assertImpactDependencyProofV1,
  resolveImpactDependencyReadinessV1,
  type ImpactDependencyProofV1,
  type ImpactTargetReadinessV1,
} from './impact-dependency-readiness'
import {
  readCurrentImpactPostCorrectionReplanV1,
  type ImpactPostCorrectionReplanResultV1,
} from './impact-post-correction-replan-durable'
import { nextImpactGenerativeSlotRelationV1 } from './impact-generative-slot'
import { assertReviewedImpactRegenerationV1, bindImpactRegenerationAppenderV1, type ImpactRegenerationAuthorityV1 } from './impact-regeneration-authority'
import { createVerificationReceiptV1 } from './verification-receipt'
import {
  recordCreationModelRequestV1,
  recordCreationModelResponseV1,
  recordUnavailableCreationResponseV1,
} from './creation-response-evidence'

export const IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1 = 'impact-remediation:story-timeline-regenerate' as const
export const IMPACT_STORY_TIMELINE_REGENERATION_SKILL_ID_V1 = 'prose.story-timeline-extraction' as const
export const IMPACT_STORY_TIMELINE_REGENERATION_VERIFIER_SET_V1 = 'impact-story-timeline-regeneration-terminal-v1' as const
export const IMPACT_STORY_TIMELINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1 = [
  'chapterContent',
  'storyTimelineTarget',
] as const

type RunAI = (messages: ChatMessage[]) => Promise<string>

interface TargetTimelineBaselineV1 extends ImpactStoryTimelineTargetV1 {
  createdAt: number
}

interface ImpactStoryTimelineLineageV1 {
  replanRunId: number
  replanReceiptHash: string
  replanOutputHash: string
  planHash: string
  graphHash: string
  itemId: string
}

export interface ImpactStoryTimelineRegenerationCandidateV1 {
  version: 1
  kind: 'impact-story-timeline-regeneration-candidate'
  instructionLocale?: LangCode
  portable: false
  projectId: number
  worldId: number
  workId: number
  worldGroupId: number | null
  sourceChapterId: number
  targetChapterId: number
  targetEventId: number
  durableRunId: number
  item: ImpactRemediationItemV1
  lineage: ImpactStoryTimelineLineageV1
  dependencyProofs: ImpactDependencyProofV1[]
  dependencyProofHash: string
  targetBaseline: TargetTimelineBaselineV1
  targetBaselineHash: string
  sourceTextHash: string
  targetChapterTextHash: string
  contextManifestHash: string
  contextInputHash: string
  sourceContextHash: string
  promptTemplateHash: string
  promptHash: string
  modelOutputHash: string
  allowedEvidenceRefs: string[]
  result: ImpactStoryTimelineRegenerationResultV1
  resultHash: string
  candidateHash: string
}

interface ImpactStoryTimelineAdoptionIntentV1 {
  version: 1
  kind: 'impact-story-timeline-regeneration-adoption-intent'
  portable: false
  candidate: ImpactStoryTimelineRegenerationCandidateV1
  formal: Pick<ImpactStoryTimelineRegenerationResultV1, 'storyTime' | 'importance' | 'description'>
  formalHash: string
  intentHash: string
}

export interface ImpactStoryTimelineRegenerationCompletionV1 {
  snapshot: AgentRunSnapshotV1
  candidate: ImpactStoryTimelineRegenerationCandidateV1
  receiptHash: string
}

export type ImpactStoryTimelineRegenerationBoundaryV1 =
  | 'model.requested'
  | 'model.responded'
  | 'candidate.checkpoint'
  | 'candidate.persisted'

export type ImpactStoryTimelineRegenerationAdoptionBoundaryV1 =
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

interface PreparedInputV1 {
  worldGroupId: number | null
  sourceTextHash: string
  targetChapterTextHash: string
  targetBaseline: TargetTimelineBaselineV1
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

function targetBaseline(row: Record<string, any>): TargetTimelineBaselineV1 {
  return {
    id: Number(row.id),
    title: String(row.title ?? ''),
    storyTime: String(row.storyTime ?? ''),
    importance: Number(row.importance),
    description: String(row.description ?? ''),
    chapterId: Number(row.chapterId),
    chapterTitle: String(row.chapterTitle ?? ''),
    order: Number(row.order),
    createdAt: Number(row.createdAt ?? 0),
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
  return (assembled.sourceEvidence ?? [])
    .filter(item => item.key === 'chapterContent')
    .map(item => ({ ...item }))
}

function assertEligibleItem(
  replan: ImpactPostCorrectionReplanResultV1,
  itemId: string,
): ImpactRemediationItemV1 {
  const item = replan.output.plan.items.find(candidate => candidate.id === itemId)
  const activeIds = new Set([...replan.output.remainingItemIds, ...replan.output.newItemIds])
  if (!item || !activeIds.has(item.id) || item.mode !== 'author-confirmed'
    || item.action !== 'review-derived-state' || item.kind !== 'timeline-event'
    || item.table !== 'storyTimelineEvents' || !Number.isInteger(item.recordId)
    || item.nodeId !== `timeline-event:${item.recordId}`) {
    throw new SfProjectCopyError("/source_8f88b6b5d2fec38fd5041005", '当前 H57 plan 中不存在可重建的故事年表事件项。')
  }
  return item
}

export async function readImpactStoryTimelineRegenerationReadinessV1(input: {
  scope: WorkspaceScope
  expectedReplan: ImpactPostCorrectionReplanResultV1
  itemId: string
}): Promise<ImpactTargetReadinessV1> {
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
    throw new SfProjectCopyError("/source_9cafaf5716a9fde02cd729e1", '年表重建的影响来源章节不存在或越界。')
  }
  const target = await db.storyTimelineEvents.get(input.item.recordId!)
  if (!target || !await assertRecordInScope(input.scope, 'storyTimelineEvents', target, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_0bb5c2960622bd668e8fb567", '年表重建的目标事件不存在或越界。')
  }
  if (!Number.isInteger(target.chapterId) || (target.chapterId ?? 0) < 1) {
    throw new SfProjectCopyError("/source_ea307a4571ebd0282ba0c28f", '年表重建目标没有有效章节绑定。')
  }
  const targetChapterId = target.chapterId as number
  const chapter = await db.chapters.get(targetChapterId)
  if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_7b6d5ed4943992b2b9f15ad8", '年表重建目标章节不存在或越界。')
  }
  const outline = await db.outlineNodes.get(chapter.outlineNodeId)
  if (!outline || !await assertRecordInScope(input.scope, 'outlineNodes', outline, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_f5559d33fcd364c57f742c5b", '年表重建目标章纲不存在或越界。')
  }
  const baseline = targetBaseline(target as Record<string, any>)
  const assembled = await assembleContext({
    locale: input.locale,
    projectId: input.scope.projectId,
    scope: input.scope,
    chapterId: baseline.chapterId,
    storyTimelineEventId: baseline.id,
    sourceKeys: [...IMPACT_STORY_TIMELINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1],
    inputBudgetMaxTokens: 16_000,
  })
  for (const key of IMPACT_STORY_TIMELINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1) {
    const evidence = assembled.sourceEvidence?.find(item => item.key === key)
    if (evidence?.status !== 'included' || evidence.delivery !== 'full') {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_39e9982c4811ac0c83a975bd", `年表重建关键 Context “${sfErrorP04}”未无损进入模型。`, {p0: sfErrorP04}))(`${(key)}`)
    }
  }
  const allowedEvidenceRefs = [...new Set(assembled.segments.map(segment => segment.label))]
  const template = readImpactStoryTimelineRegenerationPromptTemplateV1(input.locale)
  const messages = buildImpactStoryTimelineRegenerationMessagesV1({
    locale: input.locale,
    registeredContext: assembled.text,
    item: input.item,
    target: baseline,
    allowedEvidenceRefs,
    template,
  })
  const modelInput = messages.map(message => message.content).join('\n')
  const missing = assembled.segments.find(segment => !modelInput.includes(segment.content))
  if (missing) throw ((sfErrorP03) => new SfProjectCopyError("/source_64c6d4f7e154e73fd95c5937", `年表重建登记来源“${sfErrorP03}”未实际进入模型 Prompt。`, {p0: sfErrorP03}))(`${(missing.label)}`)
  return {
    worldGroupId: outline.worldGroupId ?? null,
    sourceTextHash: await hashChapterText(source.content ?? ''),
    targetChapterTextHash: await hashChapterText(chapter.content ?? ''),
    targetBaseline: baseline,
    targetBaselineHash: await hashCanonicalValue(baseline),
    assembled,
    contextInputHash: await hashCanonicalValue(contextInput(assembled)),
    sourceContextHash: await hashCanonicalValue(sourceContextInput(assembled)),
    promptTemplateHash: await hashCanonicalValue(readImpactStoryTimelineRegenerationPromptTemplateSnapshotV1(template)),
    promptHash: await hashCanonicalValue(messages),
    allowedEvidenceRefs,
    messages,
  }
}

function contract(input: {
  locale: LangCode
  scope: WorkspaceScope
  sourceChapterId: number
  targetChapterId: number
  targetEventId: number
  worldGroupId: number | null
  parent: ImpactPostCorrectionReplanResultV1
  relation: string
  dependencyProofHash: string
}) {
  const skill = getAgentSkillV1(IMPACT_STORY_TIMELINE_REGENERATION_SKILL_ID_V1, 'prose')
  return {
    version: 1 as const,
    objective: getProjectCopy(input.locale).text('/source_f40ce91ec266d13b2ce19981', { p0: input.targetEventId, p1: input.dependencyProofHash }),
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
      chapterIds: [...new Set([input.sourceChapterId, input.targetChapterId])],
    },
    permissions: {
      contextSourceKeys: [...IMPACT_STORY_TIMELINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1],
      writeTargets: [{
        table: 'storyTimelineEvents',
        fields: ['storyTime', 'importance', 'description'],
        mode: 'author-confirmed' as const,
      }],
    },
    executionBindings: [{
      stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
      ...createAgentSkillExecutionBindingV1(skill),
    }],
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: 16_000,
      maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'impact-story-timeline.candidate', kind: 'output-present' as const, required: true },
      { id: 'impact-story-timeline.dependencies', kind: 'deterministic-check' as const, required: true },
      { id: 'impact-story-timeline.author', kind: 'author-confirmed' as const, required: true },
      { id: 'impact-story-timeline.adoption', kind: 'adoption-committed' as const, required: true },
      { id: 'impact-story-timeline.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'impact-story-timeline.terminal',
      kind: 'terminal' as const,
      verifier: IMPACT_STORY_TIMELINE_REGENERATION_VERIFIER_SET_V1,
      criterionIds: [
        'impact-story-timeline.candidate',
        'impact-story-timeline.dependencies',
        'impact-story-timeline.author',
        'impact-story-timeline.adoption',
        'impact-story-timeline.post-state',
      ],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function assertItem(value: unknown): asserts value is ImpactRemediationItemV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_d8e0a264708f8deaf8d9bb50", '年表重建影响项无效。')
  const row = value as Record<string, unknown>
  exactKeys(row, ['id', 'nodeId', 'kind', 'table', 'recordId', 'action', 'mode', 'reason', 'dependencyNodeIds'], new SfProjectCopyText("/source_8853a8267bf1dd26385652ac",'年表重建影响项 '))
  if (typeof row.id !== 'string' || typeof row.nodeId !== 'string' || row.kind !== 'timeline-event'
    || row.table !== 'storyTimelineEvents' || !Number.isInteger(row.recordId)
    || row.action !== 'review-derived-state' || row.mode !== 'author-confirmed'
    || typeof row.reason !== 'string' || !Array.isArray(row.dependencyNodeIds)
    || row.nodeId !== `timeline-event:${row.recordId}`) {
    throw new SfProjectCopyError("/source_96132febe164ec0d792579c5", '年表重建影响项不完整。')
  }
}

function assertTargetBaseline(value: unknown): asserts value is TargetTimelineBaselineV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_bbda810acc3557d499b869b2", '年表目标 baseline 无效。')
  const row = value as Record<string, unknown>
  exactKeys(row, [
    'id', 'title', 'storyTime', 'importance', 'description',
    'chapterId', 'chapterTitle', 'order', 'createdAt',
  ], new SfProjectCopyText("/source_493eff9e3468ff363b57f2e5",'年表目标 baseline '))
  if (!Number.isInteger(row.id) || (row.id as number) < 1
    || typeof row.title !== 'string' || !row.title.trim()
    || typeof row.storyTime !== 'string'
    || !Number.isInteger(row.importance) || (row.importance as number) < 1 || (row.importance as number) > 3
    || typeof row.description !== 'string'
    || !Number.isInteger(row.chapterId) || (row.chapterId as number) < 1
    || typeof row.chapterTitle !== 'string'
    || !Number.isInteger(row.order) || !Number.isFinite(row.createdAt)) {
    throw new SfProjectCopyError("/source_e6d848a9329c8e23014b7f9c", '年表目标 baseline 不完整。')
  }
}

async function parseCandidate(value: unknown): Promise<ImpactStoryTimelineRegenerationCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_aa172715a9a6c1b01a005ff5", '年表重建候选检查点无效。')
  const row = value as Record<string, any>
  exactKeys(row, [
    ...(isLangCode(row.instructionLocale) ? ['instructionLocale'] : []),
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'worldGroupId',
    'sourceChapterId', 'targetChapterId', 'targetEventId', 'durableRunId',
    'item', 'lineage', 'dependencyProofs', 'dependencyProofHash',
    'targetBaseline', 'targetBaselineHash', 'sourceTextHash', 'targetChapterTextHash',
    'contextManifestHash', 'contextInputHash', 'sourceContextHash',
    'promptTemplateHash', 'promptHash', 'modelOutputHash', 'allowedEvidenceRefs',
    'result', 'resultHash', 'candidateHash',
  ], new SfProjectCopyText("/source_a321feb7e830f563742e947e",'年表重建候选 '))
  if (row.version !== 1 || row.kind !== 'impact-story-timeline-regeneration-candidate' || row.portable !== false
    || ![
      row.projectId, row.worldId, row.workId, row.sourceChapterId,
      row.targetChapterId, row.targetEventId, row.durableRunId,
    ].every((id: unknown) => Number.isInteger(id) && (id as number) > 0)
    || !(row.worldGroupId == null || Number.isInteger(row.worldGroupId))
    || ![
      row.dependencyProofHash, row.targetBaselineHash, row.sourceTextHash, row.targetChapterTextHash,
      row.contextManifestHash, row.contextInputHash, row.sourceContextHash,
      row.promptTemplateHash, row.promptHash, row.modelOutputHash, row.resultHash, row.candidateHash,
    ].every(isHash)
    || !Array.isArray(row.dependencyProofs) || !Array.isArray(row.allowedEvidenceRefs)) {
    throw new SfProjectCopyError("/source_e22b1fa4a9efa57c37467d5a", '年表重建候选检查点不完整。')
  }
  assertItem(row.item)
  assertTargetBaseline(row.targetBaseline)
  row.dependencyProofs.forEach(assertImpactDependencyProofV1)
  if (await hashCanonicalValue(row.dependencyProofs) !== row.dependencyProofHash) {
    throw new SfProjectCopyError("/source_50f069a963cf50701916b0c0", '年表重建依赖证明 hash 不匹配。')
  }
  if (!row.lineage || typeof row.lineage !== 'object' || Array.isArray(row.lineage)) throw new SfProjectCopyError("/source_e7d14c6a436f6ede04635eff", '年表重建 lineage 无效。')
  exactKeys(row.lineage, ['replanRunId', 'replanReceiptHash', 'replanOutputHash', 'planHash', 'graphHash', 'itemId'], new SfProjectCopyText("/source_0bf84a9ac5315af9e8918a3b",'年表重建 lineage '))
  if (!Number.isInteger(row.lineage.replanRunId)
    || ![row.lineage.replanReceiptHash, row.lineage.replanOutputHash, row.lineage.planHash, row.lineage.graphHash].every(isHash)
    || row.lineage.itemId !== row.item.id || row.targetEventId !== row.item.recordId
    || row.targetBaseline.id !== row.targetEventId || row.targetBaseline.chapterId !== row.targetChapterId
    || await hashCanonicalValue(row.targetBaseline) !== row.targetBaselineHash) {
    throw new SfProjectCopyError("/source_d905c40fd6acc3a6530dcf15", '年表重建 lineage 或目标 baseline 不匹配。')
  }
  const result = parseImpactStoryTimelineRegenerationResultStrictV1(JSON.stringify(row.result), row.allowedEvidenceRefs)
  if (!sameValue(result, row.result) || await hashCanonicalValue(result) !== row.resultHash) {
    throw new SfProjectCopyError("/source_d46c345307cc0aafc434c601", '年表重建结果或 hash 不匹配。')
  }
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_ee642521f063fd333fe63d2a", '年表重建候选 hash 不匹配。')
  return row as ImpactStoryTimelineRegenerationCandidateV1
}

async function parseState(value: unknown): Promise<{
  candidate: ImpactStoryTimelineRegenerationCandidateV1
  intent: ImpactStoryTimelineAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'impact-story-timeline-regeneration-adoption-intent') {
    const row = value as Record<string, any>
    exactKeys(row, ['version', 'kind', 'portable', 'candidate', 'formal', 'formalHash', 'intentHash'], new SfProjectCopyText("/source_5a687941cd734ba75b545048",'年表重建采纳意图 '))
    if (row.version !== 1 || row.portable !== false || !row.formal || !isHash(row.formalHash) || !isHash(row.intentHash)) {
      throw new SfProjectCopyError("/source_7d442a684f27e466d5328917", '年表重建采纳意图不完整。')
    }
    const candidate = await parseCandidate(row.candidate)
    const formal = {
      storyTime: candidate.result.storyTime,
      importance: candidate.result.importance,
      description: candidate.result.description,
    }
    if (!sameValue(formal, row.formal) || await hashCanonicalValue(formal) !== row.formalHash) {
      throw new SfProjectCopyError("/source_cfe8d8f2fa70bee8d732620b", '年表重建冻结正式值与候选不匹配。')
    }
    const { intentHash, ...body } = row
    if (await hashCanonicalValue(body) !== intentHash) throw new SfProjectCopyError("/source_34fa430ef9da0040182ef0b1", '年表重建采纳意图 hash 不匹配。')
    return { candidate, intent: row as ImpactStoryTimelineAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_8fe6ccf048c9ca4d131fc1c5", '年表重建运行缺少可信检查点。')
  return parseState(checkpoint.resumePayload)
}

async function repairCandidateEventIfNeeded(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: ImpactStoryTimelineRegenerationCandidateV1,
): Promise<AgentRunSnapshotV1> {
  const step = snapshot.projection.steps[IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1]
  if (step?.candidateHash) return snapshot
  if (step?.status !== 'running') throw new SfProjectCopyError("/source_ec972a4d39012cba29d97c6c", '年表重建候选事件无法安全恢复。')
  return append(scope, snapshot, 'candidate.persisted', {
    stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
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
  candidate: ImpactStoryTimelineRegenerationCandidateV1,
): void {
  if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId || candidate.workId !== scope.workId
    || snapshot.run.projectId !== scope.projectId || snapshot.run.id !== candidate.durableRunId
    || (snapshot.run.worldGroupId ?? null) !== candidate.worldGroupId
    || snapshot.contract.lineage?.parent.runId !== candidate.lineage.replanRunId
    || snapshot.contract.lineage.parent.receiptHash !== candidate.lineage.replanReceiptHash
    || snapshot.contract.lineage.parent.artifactHash !== candidate.lineage.replanOutputHash
    || snapshot.contract.executionBindings?.[0]?.stepId !== IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1) {
    throw new SfProjectCopyError("/source_7a3ed9d232fa7fc3e1e3f9c6", '年表重建候选与当前 Work 或 H57 lineage 不匹配。')
  }
  const target = snapshot.contract.permissions.writeTargets[0]
  if (snapshot.contract.permissions.writeTargets.length !== 1 || target.table !== 'storyTimelineEvents'
    || !sameValue(target.fields, ['storyTime', 'importance', 'description']) || target.mode !== 'author-confirmed') {
    throw new SfProjectCopyError("/source_f624cfaaf07ea3e20aa98241", '年表重建 Run 写权限已损坏。')
  }
}

async function currentEvidence(
  scope: WorkspaceScope,
  candidate: ImpactStoryTimelineRegenerationCandidateV1,
  intent?: ImpactStoryTimelineAdoptionIntentV1 | null,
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
  const currentTarget = await db.storyTimelineEvents.get(candidate.targetEventId)
  const target = currentTarget && await assertRecordInScope(scope, 'storyTimelineEvents', currentTarget, { owner: 'work' })
    ? targetBaseline(currentTarget as Record<string, any>)
    : null
  const targetOriginalFresh = !!target && sameValue(target, candidate.targetBaseline)
  const targetPostMatches = !!target && !!intent
    && target.id === candidate.targetBaseline.id
    && target.title === candidate.targetBaseline.title
    && target.chapterId === candidate.targetBaseline.chapterId
    && target.chapterTitle === candidate.targetBaseline.chapterTitle
    && target.order === candidate.targetBaseline.order
    && target.createdAt === candidate.targetBaseline.createdAt
    && target.storyTime === intent.formal.storyTime
    && target.importance === intent.formal.importance
    && target.description === intent.formal.description
  return {
    lineageFresh,
    itemFresh,
    dependencyFresh,
    prepared,
    sourceFresh: prepared?.sourceTextHash === candidate.sourceTextHash
      && prepared?.targetChapterTextHash === candidate.targetChapterTextHash
      && prepared?.sourceContextHash === candidate.sourceContextHash,
    contextFresh: prepared?.contextInputHash === candidate.contextInputHash,
    promptFresh: prepared?.promptHash === candidate.promptHash,
    templateFresh: prepared?.promptTemplateHash === candidate.promptTemplateHash,
    targetOriginalFresh,
    targetPostMatches,
    target,
  }
}

export async function readImpactStoryTimelineRegenerationSourceV1(input: { scope: WorkspaceScope; expectedReplan: ImpactPostCorrectionReplanResultV1; itemId: string }) {
  const replan = await assertExpectedImpactReplanCurrentV1({ scope: input.scope, expectedReplan: input.expectedReplan })
  const item = assertEligibleItem(replan, input.itemId)
  const readiness = await resolveImpactDependencyReadinessV1({ scope: input.scope, replan, item })
  if (!readiness.ready) throw ((sfErrorP02) => new SfProjectCopyError("/source_e5dccceace0f2385a4c6748c", `年表重建依赖未就绪：${sfErrorP02}`, {p0: sfErrorP02}))(`${(readiness.blockers.join('；'))}`)
  const prepared = await prepareInput({ scope: input.scope, replan, item, locale: getLang() })
  const sourceRevision = await hashCanonicalValue({ replanHash: replan.output.outputHash, item, dependencyHash: readiness.proofHash,
    sourceTextHash: prepared.sourceTextHash, targetChapterTextHash: prepared.targetChapterTextHash, targetBaselineHash: prepared.targetBaselineHash,
    contextInputHash: prepared.contextInputHash, promptHash: prepared.promptHash })
  return { replan, item, readiness, prepared, sourceRevision }
}

export async function generateImpactStoryTimelineRegenerationCandidateV1(input: {
  scope: WorkspaceScope
  authority?: ImpactRegenerationAuthorityV1
  expectedReplan: ImpactPostCorrectionReplanResultV1
  itemId: string
  aiConfig?: AIConfig
  runAI?: RunAI
  onDurableBoundary?: (
    boundary: ImpactStoryTimelineRegenerationBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ImpactStoryTimelineRegenerationCandidateV1 }> {
  const callbackReceiver = input
  const runAI = input.runAI
  const locale = getLang()
  const onDurableBoundary = input.onDurableBoundary
  input = { ...input, scope: { ...input.scope }, expectedReplan: structuredClone(input.expectedReplan),
    aiConfig: input.aiConfig ? { ...input.aiConfig } : undefined }
  const appendAuthorized = bindImpactRegenerationAppenderV1(input.scope, input.authority)
  await input.authority?.assertCommitAuthority()
  const notify = (boundary: ImpactStoryTimelineRegenerationBoundaryV1, current: AgentRunSnapshotV1) =>
    onDurableBoundary?.call(callbackReceiver, boundary, current)
  if (!input.runAI && !input.aiConfig) throw new SfProjectCopyError("/source_cd80e9836f7c468b6e98bb6f", '年表重建缺少 AI 配置。')
  // B50：输出上限取登记 Skill 值（4_000），不再叠加应用自设的 2_000 额度。
  const requestMeta = {
    category: 'story.timeline' as const,
    projectId: input.scope.projectId,
    configOverrides: { maxTokens: 0 },
    contextOverflowPolicy: 'reject' as const,
  }
  if (!input.runAI) {
    const effective = resolveRequestConfig(input.aiConfig!, requestMeta).config
    if (!isAIConfigReady(effective)) throw getAIConfigRequiredError(effective)
  }
  const { replan, item, readiness, prepared, sourceRevision } = await readImpactStoryTimelineRegenerationSourceV1(input)
  if (input.authority?.sourceRevision !== undefined && input.authority.sourceRevision !== sourceRevision) throw new SfProjectCopyError('/source_3f51db2139cec87115cfa643', '影响重建所用的原始资料或提示词已变化。')
  const relation = await nextImpactGenerativeSlotRelationV1({ scope: input.scope, replan })
  const authority = input.authority
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    ...(authority && { initialize: { tables: [db.projects], async record(created, transaction) {
      await authority.assertCommitAuthority(transaction)
      return created
    } } }),
    worldGroupId: prepared.worldGroupId,
    contract: contract({
      locale,
      scope: input.scope,
      sourceChapterId: replan.output.sourceChapterId,
      targetChapterId: prepared.targetBaseline.chapterId,
      targetEventId: prepared.targetBaseline.id,
      worldGroupId: prepared.worldGroupId,
      parent: replan,
      relation,
      dependencyProofHash: readiness.proofHash,
    }),
  })
  await authority?.onRunPrepared?.(snapshot)
  snapshot = await appendAuthorized(snapshot, 'step.scheduled', { stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1 })
  snapshot = await appendAuthorized(snapshot, 'step.started', { stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1, attempt: 1 })
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: prepared.worldGroupId,
    declaredSourceKeys: [...IMPACT_STORY_TIMELINE_REGENERATION_CONTEXT_SOURCE_KEYS_V1],
    assembled: prepared.assembled,
    boundary: { chapterId: prepared.targetBaseline.chapterId },
    readerVersion: 'impact-story-timeline-regeneration-context-v1',
  })
  snapshot = await appendAuthorized(snapshot, 'context.assembled', {
    stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  const requestEvidence = await recordCreationModelRequestV1({
    scope: input.scope, snapshot, stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
    attempt: 1, contextManifestHash: manifest.manifestHash, messages: prepared.messages,
  })
  snapshot = requestEvidence.snapshot
  snapshot = await appendAuthorized(snapshot, 'model.requested', {
    stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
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
          category: 'story.timeline',
          projectId: input.scope.projectId,
          configOverrides: { maxTokens: 0 },
          contextOverflowPolicy: 'reject',
        }, authority?.signal, resultMeta))
  } catch (error) {
    const failed = await recordUnavailableCreationResponseV1({ snapshot, request: requestEvidence.request, result: resultMeta, error })
    try { snapshot = await pauseUnsafeRun(input.scope, failed.snapshot, 'impact-story-timeline-model-outcome-unknown') }
    catch (persistenceFailure) {
      throw Object.assign(new SfProjectCopyError("/source_61b5168ef731228e5bef6bfc", '年表重建请求结果未知，暂停证据未能完整保存。'), {
        cause: failed.report, persistenceFailures: [persistenceFailure],
      })
    }
    throw failed.report
  }
  snapshot = await recordCreationModelResponseV1({ snapshot, request: requestEvidence.request, raw, result: resultMeta })
  snapshot = await appendAuthorized(snapshot, 'model.responded', {
    stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue({ raw }),
  })
  try {
    await notify('model.responded', snapshot)
  } catch (error) {
    try { snapshot = await pauseUnsafeRun(input.scope, snapshot, 'impact-story-timeline-model-result-uncheckpointed') }
    catch (persistenceFailure) {
      throw Object.assign(new SfProjectCopyError("/source_5367ac584cb4bd504620c611", '年表重建结果已留存，暂停证据未能完整保存。'), {
        cause: error, persistenceFailures: [persistenceFailure],
      })
    }
    throw error
  }
  let result: ImpactStoryTimelineRegenerationResultV1
  try {
    result = parseImpactStoryTimelineRegenerationResultStrictV1(raw, prepared.allowedEvidenceRefs)
  } catch (error) {
    snapshot = await appendAuthorized(snapshot, 'step.failed', {
      stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
      attempt: 1,
      code: 'impact-story-timeline-protocol-failed',
      retryable: false,
      category: 'protocol',
      action: 'fail',
    })
    await appendAuthorized(snapshot, 'run.failed', { code: 'impact-story-timeline-protocol-failed', retryable: false })
    throw error
  }
  const lineage: ImpactStoryTimelineLineageV1 = {
    replanRunId: replan.snapshot.run.id,
    replanReceiptHash: replan.receiptHash,
    replanOutputHash: replan.output.outputHash,
    planHash: replan.output.plan.planHash,
    graphHash: replan.output.graph.graphHash,
    itemId: item.id,
  }
  const body = {
    version: 1 as const,
    kind: 'impact-story-timeline-regeneration-candidate' as const,
    instructionLocale: locale,
    portable: false as const,
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    worldGroupId: prepared.worldGroupId,
    sourceChapterId: replan.output.sourceChapterId,
    targetChapterId: prepared.targetBaseline.chapterId,
    targetEventId: prepared.targetBaseline.id,
    durableRunId: snapshot.run.id,
    item,
    lineage,
    dependencyProofs: readiness.proofs,
    dependencyProofHash: readiness.proofHash,
    targetBaseline: prepared.targetBaseline,
    targetBaselineHash: prepared.targetBaselineHash,
    sourceTextHash: prepared.sourceTextHash,
    targetChapterTextHash: prepared.targetChapterTextHash,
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
  const candidate: ImpactStoryTimelineRegenerationCandidateV1 = { ...body, candidateHash: await hashCanonicalValue(body) }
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
    stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
  await notify('candidate.persisted', snapshot)
  return { snapshot, candidate }
}

function isImpactStoryTimelineRun(row: AgentRunRecord): boolean {
  return row.contractJson.includes(IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1)
}

export async function readImpactStoryTimelineRegenerationRunV1(input: { scope: WorkspaceScope; sourceChapterId: number; runId: number }) {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (!isImpactStoryTimelineRun(snapshot.run) || snapshot.contract.scope.chapterIds?.[0] !== input.sourceChapterId) {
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

export async function readPendingImpactStoryTimelineRegenerationCandidateV1(input: {
  scope: WorkspaceScope
  sourceChapterId: number
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ImpactStoryTimelineRegenerationCandidateV1; recovering: boolean } | null> {
  const replan = await readCurrentImpactPostCorrectionReplanV1({ scope: input.scope, chapterId: input.sourceChapterId })
  if (!replan) return null
  const rows = (await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => row.parentRunId === replan.snapshot.run.id
      && ['running', 'awaiting_confirmation', 'verifying'].includes(row.status)
      && isImpactStoryTimelineRun(row))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      assertCandidateScope(input.scope, snapshot, state.candidate)
      snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, state.candidate)
      const evidence = await currentEvidence(input.scope, state.candidate, state.intent)
      if (snapshot.projection.steps[IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1]?.candidateHash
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

async function writeFormalAtomic(
  scope: WorkspaceScope,
  candidate: ImpactStoryTimelineRegenerationCandidateV1,
  intent: ImpactStoryTimelineAdoptionIntentV1,
  authority?: ImpactRegenerationAuthorityV1,
): Promise<void> {
  await db.transaction('rw', scopeTransactionTables(db.chapters, db.storyTimelineEvents), async transaction => {
    const hashText = (content: string) => authority ? hashChapterText(content) : Dexie.waitFor(hashChapterText(content))
    const save = async () => {
      if (authority) await authority.assertCommitAuthority(transaction)
      const chapters = authority ? transaction.table<Chapter, number>('chapters') : db.chapters
      const source = await chapters.get(candidate.sourceChapterId)
      const targetChapter = await chapters.get(candidate.targetChapterId)
      const targets = authority ? transaction.table<StoryTimelineEvent, number>('storyTimelineEvents') : db.storyTimelineEvents
      const target = await targets.get(candidate.targetEventId)
      if (!source || !await assertRecordInScope(scope, 'chapters', source, { owner: 'work' })
        || await hashText(source.content ?? '') !== candidate.sourceTextHash) {
        throw new SfProjectCopyError("/source_b9daef355059119e5f39b75a", '年表重建 CAS 失败：影响来源正文已变化。')
      }
      if (!targetChapter || !await assertRecordInScope(scope, 'chapters', targetChapter, { owner: 'work' })
        || await hashText(targetChapter.content ?? '') !== candidate.targetChapterTextHash) {
        throw new SfProjectCopyError("/source_dd387b6ff7e47a87ac4a0587", '年表重建 CAS 失败：目标章节正文已变化。')
      }
      if (!target || !await assertRecordInScope(scope, 'storyTimelineEvents', target, { owner: 'work' })
        || !sameValue(targetBaseline(target as Record<string, any>), candidate.targetBaseline)) {
        throw new SfProjectCopyError("/source_6fd08e495531a1bb5d0d8cd8", '年表重建 CAS 失败：目标事件已变化。')
      }
      const result = await adopt({
        projectId: scope.projectId,
        scope,
        recordId: candidate.targetEventId,
        target: 'storyTimelineEvents',
        mode: 'merge-diffs',
        data: intent.formal,
      }, authority ? { transaction, bindImpactTimelineTransaction: true } : undefined)
      if (result.written.length !== 1 || result.unknown.length || result.typeErrors.length
        || result.fkErrors.length || result.skipped.length) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_29931db3c45b967c1f5fc6d8", `年表重建未完整通过注册表：${sfErrorP0}。`, {p0: sfErrorP0}))(`${(result.skipped[0]?.reason ?? getProjectCopy().text('/source_c828a5b6e19d78017fb94724'))}`)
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

export async function adoptImpactStoryTimelineRegenerationCandidateV1(input: {
  scope: WorkspaceScope
  authority?: ImpactRegenerationAuthorityV1
  runId: number
  onDurableBoundary?: (
    boundary: ImpactStoryTimelineRegenerationAdoptionBoundaryV1,
    snapshot: AgentRunSnapshotV1,
  ) => void | Promise<void>
}): Promise<ImpactStoryTimelineRegenerationCompletionV1> {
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
        scope: input.scope,
        runId: snapshot.run.id,
        reason: 'impact-story-timeline-terminal-evidence-stale',
      })
      throw new SfProjectCopyError("/source_e9fa527c5808bc18738bf7c8", '年表重建完成回执已过期。')
    }
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  }
  if (snapshot.projection.state === 'awaiting_confirmation' && !intent) {
    if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh
      || !evidence.contextFresh || !evidence.promptFresh || !evidence.templateFresh || !evidence.targetOriginalFresh) {
      snapshot = await appendAuthorized(snapshot, 'candidate.staled', {
        stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'impact-story-timeline-source-target-context-or-parent-changed',
      })
      throw new SfProjectCopyError("/source_438fae9608b5bc981d806959", '来源、目标、登记 Context、Prompt 或 H57 plan 已变化，请重新生成。')
    }
    const formal = {
      storyTime: candidate.result.storyTime,
      importance: candidate.result.importance,
      description: candidate.result.description,
    }
    const body = {
      version: 1 as const,
      kind: 'impact-story-timeline-regeneration-adoption-intent' as const,
      portable: false as const,
      candidate,
      formal,
      formalHash: await hashCanonicalValue(formal),
    }
    intent = { ...body, intentHash: await hashCanonicalValue(body) }
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent,
      expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: input.authority?.assertCommitAuthority })
    snapshot = saved.snapshot
    await input.onDurableBoundary?.('intent.checkpoint', snapshot)
  }
  if (!intent) throw new SfProjectCopyError("/source_07f24d2a6a36305701bb8759", '年表重建缺少冻结采纳意图。')
  if (snapshot.projection.steps[IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1]?.confirmation !== 'adopt') {
    snapshot = await appendAuthorized(snapshot, 'confirmation.recorded', {
      stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    })
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
  }
  if (!hasEvent(snapshot, 'adoption.started')) {
    snapshot = await appendAuthorized(snapshot, 'adoption.started', {
      stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate, intent)
  if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh || !evidence.templateFresh
    || (!evidence.targetPostMatches && (!evidence.contextFresh || !evidence.promptFresh))) {
    await pauseUnsafeRun(input.scope, snapshot, 'impact-story-timeline-source-or-parent-changed-after-confirmation')
    throw new SfProjectCopyError("/source_f7b6db94b44dcd41997dc47e", '确认后来源 Context、Prompt 模板或 H57 plan 已变化，正式写入已停止。')
  }
  if (!evidence.targetPostMatches) {
    if (!evidence.targetOriginalFresh) {
      await pauseUnsafeRun(input.scope, snapshot, 'impact-story-timeline-target-diverged')
      throw new SfProjectCopyError("/source_cc60c0e05809063f4e560113", '确认后目标事件已变化，正式写入已停止。')
    }
    await writeFormalAtomic(input.scope, candidate, intent, input.authority)
    await input.onDurableBoundary?.('formal.written', snapshot)
  }
  if (!hasEvent(snapshot, 'adoption.committed')) {
    snapshot = await appendAuthorized(snapshot, 'adoption.committed', {
      stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash: await hashCanonicalValue({
        intentHash: intent.intentHash,
        table: 'storyTimelineEvents',
        recordId: candidate.targetEventId,
        formal: intent.formal,
      }),
    })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  if (snapshot.projection.steps[IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1]?.status !== 'succeeded') {
    snapshot = await appendAuthorized(snapshot, 'step.succeeded', {
      stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
      attempt: 1,
      outputHash: candidate.resultHash,
    })
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state !== 'verifying' && !snapshot.projection.terminalReceiptHash) {
    snapshot = await appendAuthorized(snapshot, 'verification.started', {
      verifierSetVersion: IMPACT_STORY_TIMELINE_REGENERATION_VERIFIER_SET_V1,
    })
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  evidence = await currentEvidence(input.scope, candidate, intent)
  if (!evidence.lineageFresh || !evidence.itemFresh || !evidence.dependencyFresh || !evidence.sourceFresh
    || !evidence.templateFresh || !evidence.targetPostMatches) {
    await pauseUnsafeRun(input.scope, snapshot, 'impact-story-timeline-terminal-evidence-stale')
    throw new SfProjectCopyError("/source_e7a66236a87ded6ba0177ea0", '年表重建终验时父计划、来源或正式事件已变化。')
  }
  const postStateHash = await hashCanonicalValue({
    table: 'storyTimelineEvents',
    recordId: candidate.targetEventId,
    formal: intent.formal,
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
    verifierSetVersion: IMPACT_STORY_TIMELINE_REGENERATION_VERIFIER_SET_V1,
    lineage: {
      runId: candidate.lineage.replanRunId,
      receiptHash: candidate.lineage.replanReceiptHash,
      relation: snapshot.run.parentRelation!,
      artifactHash: candidate.lineage.replanOutputHash,
    },
    criteria: [
      { id: 'impact-story-timeline.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'impact-story-timeline.dependencies', status: 'passed', evidenceRefs: [`dependencies:${candidate.dependencyProofHash}`] },
      { id: 'impact-story-timeline.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'impact-story-timeline.adoption', status: 'passed', evidenceRefs: [`formal:${intent.formalHash}`] },
      { id: 'impact-story-timeline.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await appendAuthorized(snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function rejectImpactStoryTimelineRegenerationCandidateV1(input: {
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
    throw new SfProjectCopyError("/source_0692e4331d50157d6c44fcf5", '年表重建候选不在可拒绝状态。')
  }
  if (!rejected) snapshot = await appendAuthorized(snapshot, 'confirmation.recorded', {
    stepId: IMPACT_STORY_TIMELINE_REGENERATION_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    decision: 'reject',
  })
  return appendAuthorized(snapshot, 'run.cancelled', { reason: 'author-rejected-impact-story-timeline-regeneration' })
}

export async function readCompletedImpactStoryTimelineRegenerationsV1(input: {
  scope: WorkspaceScope
  sourceChapterId: number
}): Promise<ImpactStoryTimelineRegenerationCompletionV1[]> {
  const replan = await readCurrentImpactPostCorrectionReplanV1({ scope: input.scope, chapterId: input.sourceChapterId })
  if (!replan) return []
  const rows = (await readOwnedRows<AgentRunRecord>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => row.parentRunId === replan.snapshot.run.id && row.status === 'completed' && isImpactStoryTimelineRun(row))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  const completed: ImpactStoryTimelineRegenerationCompletionV1[] = []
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
          scope: input.scope,
          runId: row.id,
          reason: 'impact-story-timeline-completion-stale',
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
