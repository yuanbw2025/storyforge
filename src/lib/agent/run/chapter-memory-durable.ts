import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../../i18n/project-copy-value'
import Dexie from 'dexie'
import { parseChapterMemoryOutput, prepareChapterMemoryRequest, type ParsedChapterMemory } from '../../ai/adapters/chapter-memory-adapter'
import { loadChapterPlanSnapshot } from '../../ai/chapter-memory/plan-reconciliation'
import { chapterMemoryAdoptionFieldsV1 } from '../../ai/chapter-memory/run-chapter-memory'
import { describeResolvedAIRequestSettingsV1, resolveRequestConfig, type ChatResult } from '../../ai/client'
import { modelDispatchWasCancelledV1, ModelDispatchGuardRejectedV1 } from '../../ai/codex-transport'
import { db } from '../../db/schema'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import { resolveCanonicalOutlineAncestry } from '../../outline/canonical-outline-walk'
import { adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import { assembleContext } from '../../registry/assemble-context'
import type { AIConfig, AgentRunRecord, Chapter, OutlineNode, WorkspaceScope } from '../../types'
import type { AgentRunEventPayloadByTypeV1, AgentRunEventTypeV1 } from '../../types/agent-run'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { executeRegisteredAIEntryV1 } from '../formal-ai-entry'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentRunCheckpointInTransactionV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { appendAgentRunEventV1, appendAgentRunEventWithSettlementInTransactionV1, createAgentRunV1, readAgentRunV1,
  readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1, type AgentRunSnapshotV1 } from './event-store'
import { parseAgentRunEventV1 } from './event-schema'
import { ExtractionEvidenceStaleError, hashExtractionValueV1 as digest } from './extraction-adoption'
import { canonicalStringify } from './hash'
import { createVerificationReceiptV1 } from './verification-receipt'

const STEP = 'chapter-memory:extract'
const VERIFIER = 'chapter-memory-author-terminal-v1'
const SKILL = getAgentSkillV1('prose.memory.v2', 'prose')
const SOURCE_KEYS = ['chapterContent', 'chapterOutline', 'detailedOutline'] as const
export const CHAPTER_MEMORY_CATEGORY = 'chapter.memory'
const OPTIONS = { responseFormat: 'json_object' } as const

type Candidate = { version: 1; type: 'chapter-memory-candidate'; portable: false; chapterId: number; outlineNodeId: number; title: string;
  sourcesHash: string; memory: ParsedChapterMemory; manifestHash: string; originalResponseHash: string; candidateHash: string }
type DecisionAuthority = { lastSequence: number; candidateHash: string; assertCommitAuthority: () => Promise<void> }

function rememberFields(chapter: Chapter) {
  return { summary: chapter.summary, summarySourceTextHash: chapter.summarySourceTextHash,
    summaryTextNormalizationVersion: chapter.summaryTextNormalizationVersion, continuityHandoff: chapter.continuityHandoff,
    planReconciliation: chapter.planReconciliation }
}

async function memorySource(scope: WorkspaceScope, chapterId: number) {
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) throw new ProjectCopyError('/source_2ef923b5297afb0084ed035a', '章节记忆来源不属于当前作品。')
  const rows = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
  const byId = new Map(rows.flatMap(row => row.id == null ? [] : [[row.id, row] as const]))
  const outline = byId.get(chapter.outlineNodeId)
  if (!outline || outline.type !== 'chapter') throw new ProjectCopyError('/source_1e545dc5d09a117c7ec1615d', '章节记忆来源缺少原章纲。')
  const title = outline.title || chapter.title
  const project = await db.projects.get(scope.projectId)
  const worldGroupId = project?.enableMultiWorld ? resolveCanonicalOutlineAncestry(chapter.outlineNodeId, byId).worldGroupId : null
  if (worldGroupId !== null && !await assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(worldGroupId), { owner: 'world' }))
    throw new ProjectCopyError('/source_206df102eed94924e9a33aa8', '章节记忆的世界分组已变化。')
  const plan = await loadChapterPlanSnapshot(scope.projectId, chapterId, scope)
  const prepared = await Dexie.waitFor(prepareChapterMemoryRequest(title, chapter.content, plan.currentPlan, plan.nextChapterPlan))
  if (!prepared.normalizedText) throw new ProjectCopyError('/source_18fcdc317325c72b2e8bb18e', '请先保存有正文的章节。')
  const sourcesHash = await digest({ scope, chapterId, title, worldGroupId, plan: plan.planSourceHash,
    text: prepared.sourceTextHash, messages: prepared.messages, originalMemory: rememberFields(chapter) })
  return { chapter, outline, title, worldGroupId, plan, prepared, sourcesHash }
}

function namesThisChapter(contract: AgentRunSnapshotV1['contract'], chapterId: number) {
  return contract.scope.chapterIds?.length === 1 && contract.scope.chapterIds[0] === chapterId &&
    contract.verificationPlan?.some(gate => gate.verifier === VERIFIER)
}

export async function inspectChapterMemorySourceV1(scope: WorkspaceScope, chapterId: number) {
  const source = await memorySource(scope, chapterId)
  const runs = await readOwnedRows<AgentRunRecord>(scope, 'agentRuns', { owner: 'work' })
  const unfinishedRunIds: number[] = []
  for (const row of runs) {
    if (!row.id || !row.contractJson || !['running', 'awaiting_confirmation', 'paused', 'verifying'].includes(row.status)) continue
    try {
      if (namesThisChapter(JSON.parse(row.contractJson), chapterId)) unfinishedRunIds.push(row.id)
    } catch { /* Damaged unrelated run rows remain available to native diagnostics. */ }
  }
  return { ...source, unfinishedRunIds, sourceKeys: [...SOURCE_KEYS], nextOutlineRead: Boolean(source.plan.nextChapterPlan) }
}

function append<T extends AgentRunEventTypeV1>(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence })
}

function appendInTransaction(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: AgentRunEventTypeV1, payload: unknown) {
  const event = parseAgentRunEventV1({ version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
    generation: snapshot.projection.generation, projectId: scope.projectId, worldGroupId: snapshot.run.worldGroupId ?? null,
    contractHash: snapshot.projection.contractHash, createdAt: Date.now(), type, payload })
  return Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({ scope, snapshot, event }))
}

export async function generateChapterMemoryCandidateV1(input: {
  scope: WorkspaceScope; chapterId: number; aiConfig: AIConfig; sourcesHash: string; signal: AbortSignal;
  assertDispatch: (config: AIConfig) => Promise<void>; onRunPrepared: (runId: number) => Promise<void>;
}) {
  const { scope, chapterId } = input
  const source = await inspectChapterMemorySourceV1(scope, chapterId)
  if (source.sourcesHash !== input.sourcesHash || source.unfinishedRunIds.length) throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_a8b319af83c635a5da8ecfd9', '章节记忆输入或原运行已变化。'))
  const meta = { category: 'chapter.memory' as const, projectId: scope.projectId, contextOverflowPolicy: 'reject' as const, transportRetryPolicy: 'none' as const }
  const route = resolveRequestConfig(input.aiConfig, meta)
  const assembled = await assembleContext({ projectId: scope.projectId, scope, chapterId, outlineNodeId: source.chapter.outlineNodeId,
    worldGroupId: source.worldGroupId, sourceKeys: [...SOURCE_KEYS], modelConfig: route.config, provider: route.config.provider, model: route.config.model })
  const criteria = [
    { id: 'chapter-memory.author', kind: 'author-confirmed' as const, required: true },
    { id: 'chapter-memory.saved', kind: 'post-state-matches' as const, required: true },
  ]
  let snapshot = await createAgentRunV1({ scope, worldGroupId: source.worldGroupId, contract: {
    version: 1, objective: getProjectCopy().text('/source_afb0a85266d9f8a791d5877c', { p0: chapterId }), workflowKind: 'generate-verify-revise',
    scope: { projectId: scope.projectId, worldGroupId: source.worldGroupId, chapterIds: [chapterId], outlineNodeIds: [source.chapter.outlineNodeId] },
    permissions: { contextSourceKeys: [...SOURCE_KEYS], writeTargets: SKILL.writeTargets.map(target => ({
      table: target.table, fields: [...target.fields], mode: 'author-confirmed',
    })) }, executionBindings: [{ stepId: STEP, ...createAgentSkillExecutionBindingV1(SKILL) }],
    budget: { serviceCapacityOnly: true, maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: 0, maxOutputTokens: 0, maxAttemptsPerStep: 1, maxProtocolErrors: 0 },
    acceptance: criteria, verificationPlan: [{ id: 'chapter-memory.terminal', kind: 'terminal', verifier: VERIFIER, criterionIds: criteria.map(row => row.id) }],
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  } })
  const transport: ChatResult = { beforeModelDispatch: async () => {
    await input.assertDispatch(route.config)
    const current = await inspectChapterMemorySourceV1(scope, chapterId)
    if (current.sourcesHash !== input.sourcesHash || current.unfinishedRunIds.some(id => id < snapshot.run.id))
      throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_f3ee31a128bde1200ce4ffc4', '章节正文、章纲、模板或原记忆已变化。'))
    const live = await readAgentRunV1(scope, snapshot.run.id)
    if (live.projection.lastSequence !== snapshot.projection.lastSequence || live.projection.state !== 'running') throw new ProjectCopyError('/source_40d72356ff336f4d445984cb', '章节记忆运行已推进。')
    await input.assertDispatch(route.config)
  } }
  let savedOriginal = false
  try {
    await input.onRunPrepared(snapshot.run.id)
    snapshot = await append(scope, snapshot, 'step.scheduled', { stepId: STEP })
    snapshot = await append(scope, snapshot, 'step.started', { stepId: STEP, attempt: 1 })
    const manifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: STEP, attempt: 1,
      projectId: scope.projectId, worldGroupId: source.worldGroupId, declaredSourceKeys: [...SOURCE_KEYS], assembled,
      boundary: { chapterId, outlineNodeId: source.chapter.outlineNodeId }, readerVersion: 'chapter-memory-author-v1' })
    snapshot = await append(scope, snapshot, 'context.assembled', { stepId: STEP, attempt: 1, manifestHash: manifest.manifestHash })
    const request = await recordAgentRunArtifactV1({ scope, runId: snapshot.run.id, stepId: STEP, attempt: 1, expectedLastSequence: snapshot.projection.lastSequence,
      artifactKind: 'rendered-request', content: JSON.stringify({ messages: source.prepared.messages, requestSettings: describeResolvedAIRequestSettingsV1(route, false, OPTIONS) }) })
    snapshot = request.snapshot
    snapshot = await append(scope, snapshot, 'model.requested', { stepId: STEP, attempt: 1, bindingHash: await digest(snapshot.contract.executionBindings?.[0]) })
    const raw = await executeRegisteredAIEntryV1('prose.chapter.memory.manual.v2', source.prepared.messages, input.aiConfig,
      { category: 'chapter.memory', projectId: scope.projectId, contextOverflowPolicy: 'reject', transportRetryPolicy: 'none' }, input.signal, transport, OPTIONS, route)
    const original = await recordAgentRunArtifactV1({ scope, runId: snapshot.run.id, stepId: STEP, attempt: 1,
      expectedLastSequence: snapshot.projection.lastSequence, artifactKind: 'raw-response', content: raw })
    snapshot = original.snapshot
    savedOriginal = true
    input.signal.throwIfAborted()
    snapshot = await append(scope, snapshot, 'model.responded', { stepId: STEP, attempt: 1, outputHash: original.artifact.contentHash })
    const memory = parseChapterMemoryOutput({ raw, chapterId, normalizedText: source.prepared.normalizedText, sourceTextHash: source.prepared.sourceTextHash,
      planSourceHash: source.plan.currentPlan ? source.plan.planSourceHash : undefined })
    if (!memory) throw new ProjectCopyError('/source_ee23dd1e31b213a1b5a89722', '章节记忆原答不能解析为完整候选。')
    const draft = { version: 1 as const, type: 'chapter-memory-candidate' as const, portable: false as const, chapterId,
      outlineNodeId: source.chapter.outlineNodeId, title: source.title, sourcesHash: source.sourcesHash, memory,
      manifestHash: manifest.manifestHash, originalResponseHash: original.artifact.contentHash }
    const candidate: Candidate = { ...draft, candidateHash: await digest(draft) }
    return await withAgentRunMutationLockV1(snapshot.run.id, () => db.transaction('rw',
      scopeTransactionTables(db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints), async () => {
        const current = await readVerifiedAgentRunInTransactionV1(scope, snapshot.run.id)
        if (current.projection.lastSequence !== snapshot.projection.lastSequence) throw new ProjectCopyError('/source_40d72356ff336f4d445984cb', '章节记忆运行已推进。')
        const proposed = await appendInTransaction(scope, current, 'candidate.persisted', { stepId: STEP, attempt: 1, candidateHash: candidate.candidateHash, requiresConfirmation: true })
        return (await createAgentRunCheckpointInTransactionV1({ snapshot: proposed, resumePayload: candidate })).snapshot
      }))
  } catch (error) {
    const status = transport.requestLifecycle?.responseStatus ?? 0
    if (!savedOriginal && !(error instanceof ModelDispatchGuardRejectedV1) && !modelDispatchWasCancelledV1(transport) &&
      (transport.requestLifecycle?.phase === 'request-dispatched' || (status >= 200 && status < 300))) {
      await append(scope, snapshot, 'run.paused', { reason: 'chapter-memory-response-unknown', recoverable: false })
    } else {
      if (snapshot.projection.steps[STEP]?.status === 'running') snapshot = await append(scope, snapshot, 'step.failed', {
        stepId: STEP, attempt: 1, code: 'chapter-memory-candidate-failed', retryable: false, category: 'protocol', action: 'fail',
      })
      if (snapshot.projection.state !== 'failed') await append(scope, snapshot, 'run.failed', { code: 'chapter-memory-candidate-failed', retryable: false })
    }
    throw error
  }
}

export async function readChapterMemoryCandidateRunV1(scope: WorkspaceScope, chapterId: number, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  if (!namesThisChapter(snapshot.contract, chapterId)) throw new ProjectCopyError('/source_39946196cfc619aa9b607c30', '章节记忆运行不属于当前章节。')
  const step = snapshot.projection.steps[STEP]
  const checkpoint = step?.candidateHash ? await readLatestVerifiedAgentRunCheckpointV1(scope, runId) : null
  const candidate = checkpoint?.resumePayload as Candidate | undefined
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === STEP &&
    event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  if (candidate) {
    const { candidateHash, ...draft } = candidate
    if (candidate.type !== 'chapter-memory-candidate' || candidate.version !== 1 || candidate.chapterId !== chapterId ||
      snapshot.contract.scope.outlineNodeIds?.[0] !== candidate.outlineNodeId || candidateHash !== step?.candidateHash ||
      !responses.includes(candidate.originalResponseHash) || !snapshot.events.some(event => event.type === 'context.assembled' &&
        event.payload.stepId === STEP && event.payload.manifestHash === candidate.manifestHash) || await digest(draft) !== candidateHash) throw new ProjectCopyError('/source_851cdf568cc952e239d9da5f', '章节记忆原候选校验失败。')
  }
  return { snapshot, step, candidate, responses }
}

export async function adoptChapterMemoryCandidateV1(scope: WorkspaceScope, chapterId: number, runId: number, authority: DecisionAuthority) {
  const run = await readChapterMemoryCandidateRunV1(scope, chapterId, runId)
  if (!run.candidate || run.candidate.candidateHash !== authority.candidateHash || run.step?.status !== 'awaiting_confirmation')
    throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_f2fe629120d8b406deeee468', '章节记忆候选已变化。'))
  const { candidate } = run
  const data = chapterMemoryAdoptionFieldsV1(candidate.memory, true)
  return withAgentRunMutationLockV1(runId, () => db.transaction('rw', scopeTransactionTables(...adoptionTransactionTablesV1('chapters', data),
    db.chapters, db.outlineNodes, db.detailedOutlines, db.worldGroups, db.agentRuns, db.agentRunEvents), async () => {
    let snapshot = await readVerifiedAgentRunInTransactionV1(scope, runId)
    if (snapshot.projection.lastSequence !== authority.lastSequence || snapshot.projection.steps[STEP]?.candidateHash !== candidate.candidateHash)
      throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_513d81be1d753808b80f86ad', '章节记忆候选已推进。'))
    await Dexie.Promise.resolve(authority.assertCommitAuthority())
    if ((await memorySource(scope, chapterId)).sourcesHash !== candidate.sourcesHash)
      throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_400ef7a26e0d37cce143c1ca', '正式章节或来源方案已变化，请重新核对章节记忆。'))
    snapshot = await appendInTransaction(scope, snapshot, 'confirmation.recorded', { stepId: STEP, candidateHash: candidate.candidateHash, decision: 'adopt' })
    snapshot = await appendInTransaction(scope, snapshot, 'adoption.started', { stepId: STEP, candidateHash: candidate.candidateHash,
      intentHash: await digest({ candidateHash: candidate.candidateHash, data }) })
    const result = await Dexie.Promise.resolve(adopt({ projectId: scope.projectId, scope, target: 'chapters', recordId: chapterId, mode: 'replace', data }))
    const saved = await db.chapters.get(chapterId)
    if (!saved || result.written.length !== 1 || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length ||
      Object.entries(data).some(([field, value]) => canonicalStringify((saved as unknown as Record<string, unknown>)[field]) !== canonicalStringify(value)))
      throw new ProjectCopyError('/source_03ae43fe55cd79338d86bf26', '章节记忆正式数据未通过回读校验。')
    const postStateHash = await digest(rememberFields(saved))
    snapshot = await appendInTransaction(scope, snapshot, 'adoption.committed', { stepId: STEP, candidateHash: candidate.candidateHash,
      adoptionHash: await digest({ candidateHash: candidate.candidateHash, postStateHash }) })
    snapshot = await appendInTransaction(scope, snapshot, 'step.succeeded', { stepId: STEP, attempt: 1, outputHash: postStateHash })
    snapshot = await appendInTransaction(scope, snapshot, 'verification.started', { verifierSetVersion: VERIFIER })
    const adoptionEventIds = (await db.agentRunEvents.where('runId').equals(runId).toArray()).flatMap(row => row.type === 'adoption.committed' && row.id ? [row.id] : [])
    const receipt = await Dexie.waitFor(createVerificationReceiptV1({ version: 1, runId, generation: snapshot.projection.generation,
      contractHash: snapshot.projection.contractHash, contextManifestHashes: [candidate.manifestHash], candidateHashes: [candidate.candidateHash],
      adoptionEventIds, postStateHash, verifierSetVersion: VERIFIER, acceptedAt: Date.now(), criteria: [
        { id: 'chapter-memory.author', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
        { id: 'chapter-memory.saved', status: 'passed', evidenceRefs: [`chapter:${chapterId}`, `memory:${postStateHash}`] },
      ] }))
    const finished = await appendInTransaction(scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
    await Dexie.Promise.resolve(authority.assertCommitAuthority())
    return finished
  }))
}

export async function stopChapterMemoryCandidateV1(scope: WorkspaceScope, chapterId: number, runId: number, authority: {
  lastSequence: number; candidateHash?: string; assertCommitAuthority: () => Promise<void>;
}) {
  const run = await readChapterMemoryCandidateRunV1(scope, chapterId, runId)
  if (run.snapshot.projection.lastSequence !== authority.lastSequence) throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_40d72356ff336f4d445984cb', '章节记忆运行已推进。'))
  if (authority.candidateHash) {
    const candidateHash = authority.candidateHash
    if (run.candidate?.candidateHash !== candidateHash || run.step?.status !== 'awaiting_confirmation')
      throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_28e9ed8be96711bba343b844', '章节记忆原候选已变化。'))
    return withAgentRunMutationLockV1(runId, () => db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents), async () => {
      const snapshot = await readVerifiedAgentRunInTransactionV1(scope, runId)
      if (snapshot.projection.lastSequence !== authority.lastSequence) throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_40d72356ff336f4d445984cb', '章节记忆运行已推进。'))
      await Dexie.Promise.resolve(authority.assertCommitAuthority())
      const rejected = await appendInTransaction(scope, snapshot, 'confirmation.recorded', { stepId: STEP, candidateHash, decision: 'reject' })
      const cancelled = await appendInTransaction(scope, rejected, 'run.cancelled', { reason: 'chapter-memory-author-rejected' })
      await Dexie.Promise.resolve(authority.assertCommitAuthority())
      return cancelled
    }))
  }
  if (run.candidate || !['paused', 'running'].includes(run.snapshot.projection.state)) throw new ExtractionEvidenceStaleError(new ProjectCopyText('/source_354fe2abd321d426a215eb96', '这次章节记忆不可放弃。'))
  return appendAgentRunEventV1({ scope, runId, expectedLastSequence: authority.lastSequence, type: 'run.cancelled',
    payload: { reason: 'chapter-memory-author-ended-unresolved-run' }, assertCommitAuthority: authority.assertCommitAuthority })
}
