import { getProjectCopy } from '../../i18n/project-copy-browser'
import { isLangCode, type LangCode } from '../../i18n/catalog'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { MessageContractError } from '../../i18n/message-contract.mjs'
import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseChapterOutlineOutput } from '../ai/parse-outline-output'
import Dexie, { type Transaction } from 'dexie'
import {
  appendAgentRunEventV1,
  createVerificationReceiptV1,
  hashCanonicalValue,
  readAgentRunV1,
  type AgentRunSnapshotV1,
  type GenerationNodeDurableTraceV1,
} from '../agent/run'
import { appendAgentRunEventWithSettlementInTransactionV1, appendPrivilegedAgentRunEventInTransactionV1, readVerifiedAgentRunInTransactionV1 } from '../agent/run/event-store'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
import {
  appendAgentEvent,
  readAgentEvents,
} from '../agent/conversations'
import { db } from '../db/schema'
import { adoptionTransactionTablesV1 } from '../registry/adopt'
import {
  parseAgentEventPayload,
  type AgentConversation,
  type AgentEvent,
  type AgentRunRecord,
  type WorkspaceScope,
} from '../types'
import {
  assertRecordInScope,
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
  resolveScope,
  resolveScopeLike,
  type WorkspaceScopeLike,
  scopeTransactionTables,
} from '../workspace/scope'
import type { OutlineNode } from '../types'
import {
  assertWorkspaceContentRevisionFreshV1,
  assertOutlineBatchContentRevisionFreshV1,
  contentRevisionTableSpecsV1,
  proveOutlineBatchAppendV1,
  OUTLINE_BATCH_APPEND_PAYLOAD_TYPE_V1,
  parseWorkspaceContentRevisionV1,
  verifyWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../authoring/content-revision'
import {
  adoptGeneratedOutlineItems,
  adoptGeneratedOutlineSummary,
  type GeneratedOutlineItem,
} from './adopt-generation'
import {
  decodeGenerationOperation,
  encodeGenerationOperation,
  type OutlineGenerationRequest,
} from './generation-request'
import { assertOutlineRequestTargetsUnwrittenFutureV1 } from './future-boundary'

export const OUTLINE_GENERATION_CONVERSATION_PURPOSE = 'outline-generation-v1'
export const OUTLINE_GENERATION_CANDIDATE_PAYLOAD_TYPE = 'outline-generation-candidate'
export const OUTLINE_GENERATION_STARTED_PAYLOAD_TYPE_V1 = 'outline-generation-started'
export const OUTLINE_BATCH_MEMBER_PAYLOAD_TYPE_V1 = 'outline-batch-member'

export interface OutlineGenerationBatchRefV1 {
  batchGroupId: string
  batchIndex: number
  batchTotal: number
  predecessorCandidateHash?: string
}

export interface OutlineGenerationAuthorityV1 {
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
  operationFingerprint?: string
}

export interface ChunkedOutlineCandidateRefV1 {
  sessionId: string
  blockIndex: number
  blockTotal: number
  predecessorRunId?: number
  rawOutput: string
}

export interface OutlineGenerationCandidatePayloadV1 {
  version: 1
  type: typeof OUTLINE_GENERATION_CANDIDATE_PAYLOAD_TYPE
  runId: number
  stepId: string
  operation: string
  candidateHash: string
  /** Captured request locale for new Markdown interpretation; absent keeps legacy bytes. */
  parserLocale?: LangCode
  batch?: OutlineGenerationBatchRefV1
  chunked?: ChunkedOutlineCandidateRefV1
  /** Absent on candidates created before WEH-0C. */
  contentRevision?: WorkspaceContentRevisionVectorV1
}

export interface OutlineGenerationCandidateV1 extends OutlineGenerationCandidatePayloadV1 {
  projectId: number
  worldGroupId: number | null
  conversationId: number
  candidateEventId: number
  output: string
}

export const OUTLINE_GENERATION_ADOPTION_INTENT_PAYLOAD_TYPE = 'outline-generation-adoption-intent'
export const OUTLINE_GENERATION_TERMINAL_VERIFIER_V1 = 'outline-generation-terminal-v1'

interface OutlineGenerationAdoptionIntentBaseV1 {
  version: 1
}

export type OutlineGenerationAdoptionIntentV1 =
  | (OutlineGenerationAdoptionIntentBaseV1 & {
      kind: 'single-volume' | 'single-chapter'
      targetId: number
      summary: string
      /** Optional only for historical pending intents; new formal adoption requires it. */
      baseSummary?: string
    })
  | (OutlineGenerationAdoptionIntentBaseV1 & {
      kind: 'volumes'
      items: GeneratedOutlineItem[]
      startingOrder: number
      baseExistingTitles: string[]
    })
  | (OutlineGenerationAdoptionIntentBaseV1 & {
      kind: 'chapters'
      destinationVolumeId: number
      items: GeneratedOutlineItem[]
      startingOrder: number
      baseExistingTitles: string[]
    })

interface OutlineGenerationAdoptionIntentPayloadV1 {
  version: 1
  type: typeof OUTLINE_GENERATION_ADOPTION_INTENT_PAYLOAD_TYPE
  runId: number
  candidateHash: string
  intentHash: string
  intent: OutlineGenerationAdoptionIntentV1
}

export interface OutlineGenerationAdoptionRecoveryResultV1 {
  recoveredRunIds: number[]
  failed: Array<{ runId: number; reason: string }>
}

export type OutlineGenerationAdoptionFaultBoundaryV1 =
  | 'before-confirmation'
  | 'after-intent'
  | 'before-cas'
  | 'after-cas'
  | 'business-write-in-progress'
  | 'after-business-write'
  | 'after-adoption-event'
  | 'verification-in-progress'
  | 'after-terminal-receipt'

export interface OutlineGenerationAdoptionResultV1 {
  evidence: unknown
  receiptHash: string
  postStateHash: string
}

export interface RestoredOutlineGenerationBatchV1 {
  batchGroupId: string
  batchTotal: number
  candidates: OutlineGenerationCandidateV1[]
  adoptionIntents?: Map<number, OutlineGenerationAdoptionIntentV1>
}

export async function persistOutlineGenerationCandidateV1(input: {
  scope: WorkspaceScope
  conversationId: number
  request: OutlineGenerationRequest
  durable: GenerationNodeDurableTraceV1
  output: string
  parserLocale?: LangCode
  batch?: OutlineGenerationBatchRefV1
  chunked?: ChunkedOutlineCandidateRefV1
  contentRevision?: WorkspaceContentRevisionVectorV1
}): Promise<OutlineGenerationCandidateV1 | null> {
  if (!input.output.trim()) return null
  if (input.parserLocale !== undefined && !isLangCode(input.parserLocale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(input.parserLocale), '')
  if (input.parserLocale) await prepareProjectCopyLocale(input.parserLocale)
  const batch = input.batch == null ? null : parseOutlineGenerationBatchRef(input.batch)
  if (input.batch != null && !batch) throw new SfProjectCopyError("/source_fec638b1b673a09df441751c", '批量章纲候选引用不符合受控结构')
  if (input.chunked) {
    const ref = input.chunked
    if (!validChunkedRef(ref)) throw new SfProjectCopyError("/source_f1be32b4c680bb3c2e62adf1", '精细章纲候选来源不合法')
    let prefix: ReturnType<typeof parseChapterOutlineOutput> = []
    if (ref.predecessorRunId != null) {
      const previous = await readOutlineGenerationCandidateV1(input.scope, ref.predecessorRunId)
      if (!previous?.chunked || previous.chunked.sessionId !== ref.sessionId
        || previous.chunked.blockIndex + 1 !== ref.blockIndex
        || previous.operation !== encodeGenerationOperation(input.request)
        || previous.worldGroupId !== input.durable.projection().worldGroupId) throw new SfProjectCopyError("/source_5860b8308300a51763cc6aae", '精细章纲前序候选不匹配')
      prefix = parseChapterOutlineOutput(previous.output, previous.parserLocale)
    }
    if (input.output !== JSON.stringify([...prefix, ...parseChapterOutlineOutput(ref.rawOutput, input.parserLocale)])) throw new SfProjectCopyError("/source_58d964e3ea8eacd950031439", '精细章纲合并结果与原始响应不一致')
  }
  const candidateHash = await hashCanonicalValue(input.output)
  const operation = encodeGenerationOperation(input.request)
  const payload: OutlineGenerationCandidatePayloadV1 = {
    version: 1,
    type: OUTLINE_GENERATION_CANDIDATE_PAYLOAD_TYPE,
    runId: input.durable.runId,
    stepId: input.durable.stepId,
    operation,
    candidateHash,
    ...(input.parserLocale ? { parserLocale: input.parserLocale } : {}),
    ...(batch ? { batch } : {}),
    ...(input.chunked ? { chunked: input.chunked } : {}),
    ...(input.contentRevision ? { contentRevision: input.contentRevision } : {}),
  }
  const candidateEvent = await input.durable.commitCandidate({
    output: input.chunked?.rawOutput ?? input.output,
    candidateHash,
    requiresConfirmation: true,
    persistCandidate: () => appendAgentEvent({
        projectId: input.scope.projectId,
        conversationId: input.conversationId,
        durableRunId: input.durable.runId,
        kind: 'candidate',
        role: 'assistant',
        content: input.output,
        payload,
        scope: input.scope,
      }),
  })
  if (!candidateEvent.id) throw new SfProjectCopyError("/source_fd93ea10d67c3dd6921ad9c3", '大纲候选持久化后缺少事件 ID')
  return {
    ...payload,
    projectId: input.scope.projectId,
    worldGroupId: input.durable.projection().worldGroupId,
    conversationId: input.conversationId,
    candidateEventId: candidateEvent.id,
    output: input.output,
  }
}

function validChunkedRef(ref: ChunkedOutlineCandidateRefV1): boolean {
  return typeof ref.sessionId === 'string' && /^[a-zA-Z0-9_-]{8,120}$/.test(ref.sessionId)
    && Number.isInteger(ref.blockTotal) && ref.blockTotal >= 1 && ref.blockTotal <= 7
    && Number.isInteger(ref.blockIndex) && ref.blockIndex >= 0 && ref.blockIndex < ref.blockTotal
    && typeof ref.rawOutput === 'string' && ref.rawOutput.trim().length > 0
    && (ref.blockIndex === 0 ? ref.predecessorRunId == null : Number.isInteger(ref.predecessorRunId) && ref.predecessorRunId! > 0)
}

export async function readOutlineGenerationCandidateV1(scope: WorkspaceScope, runId: number): Promise<OutlineGenerationCandidateV1 | null> {
  return candidateForSnapshot(scope, await readAgentRunV1(scope, runId))
}

export async function readOutlineGenerationRunStateV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const candidate = await candidateForSnapshot(scope, snapshot)
  const step = candidate ? snapshot.projection.steps[candidate.stepId] : undefined
  const intent = candidate && step?.confirmation === 'adopt' ? (await adoptionIntentForSnapshot(scope, snapshot, candidate))?.intent : undefined
  const result = candidate && intent && step?.adoptionHash
    ? await readOutlineAdoptionPostState(candidate, scope, intent).catch(() => null) : undefined
  return { snapshot, candidate, step, intent, result }
}

export async function listOutlineBatchMembersV1(scope: WorkspaceScope, batchGroupId?: string) {
  const channels = (await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' }))
    .filter(channel => channel.purpose === OUTLINE_GENERATION_CONVERSATION_PURPOSE && channel.id != null)
  const members = new Map<number, { runId: number; volumeId: number; batch: OutlineGenerationBatchRefV1; createdAt: number }>()
  for (const channel of channels) {
    for (const event of await readAgentEvents(channel.id!, scope)) {
      if (event.kind !== 'task' && event.kind !== 'candidate') continue
      const payload = parseAgentEventPayload<{ type?: string; runId?: number; operation?: string; batch?: unknown }>(event, {})
      const batch = parseOutlineGenerationBatchRef(payload.batch)
      const request = decodeGenerationOperation(payload.operation ?? null)
      if (!Number.isSafeInteger(payload.runId) || request?.kind !== 'chapters' || !batch || batchGroupId && batch.batchGroupId !== batchGroupId) continue
      if (event.kind === 'task' ? payload.type !== OUTLINE_BATCH_MEMBER_PAYLOAD_TYPE_V1 || event.durableRunId !== payload.runId
        : payload.type !== OUTLINE_GENERATION_CANDIDATE_PAYLOAD_TYPE) continue
      const runId = payload.runId!
      if (!members.has(runId)) members.set(runId, { runId, volumeId: request.volumeId, batch, createdAt: event.createdAt })
    }
  }
  return [...members.values()].sort((a, b) => b.createdAt - a.createdAt || b.runId - a.runId)
}

function parseOutlineCandidatePayload(event: AgentEvent): OutlineGenerationCandidatePayloadV1 | null {
  const payload = parseAgentEventPayload<Partial<OutlineGenerationCandidatePayloadV1>>(event, {})
  const batch = parseOutlineGenerationBatchRef(payload.batch)
  let contentRevision: WorkspaceContentRevisionVectorV1 | undefined
  try {
    contentRevision = payload.contentRevision === undefined
      ? undefined
      : parseWorkspaceContentRevisionV1(payload.contentRevision)
  } catch {
    return null
  }
  if (
    payload.version !== 1
    || payload.type !== OUTLINE_GENERATION_CANDIDATE_PAYLOAD_TYPE
    || !Number.isInteger(payload.runId)
    || typeof payload.stepId !== 'string'
    || typeof payload.operation !== 'string'
    || !decodeGenerationOperation(payload.operation)
    || payload.stepId !== payload.operation
    || typeof payload.candidateHash !== 'string'
    || !/^[a-f0-9]{64}$/.test(payload.candidateHash)
    || (payload.parserLocale !== undefined && !isLangCode(payload.parserLocale))
    || (payload.chunked != null && !validChunkedRef(payload.chunked))
    || (payload.batch != null && !batch)
  ) return null
  return {
    ...payload,
    ...(batch ? { batch } : {}),
    ...(contentRevision ? { contentRevision } : {}),
  } as OutlineGenerationCandidatePayloadV1
}

function parseOutlineGenerationBatchRef(value: unknown): OutlineGenerationBatchRefV1 | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const batch = value as Partial<OutlineGenerationBatchRefV1>
  if (
    typeof batch.batchGroupId !== 'string'
    || !/^[a-zA-Z0-9_-]{8,120}$/.test(batch.batchGroupId)
    || !Number.isInteger(batch.batchIndex)
    || !Number.isInteger(batch.batchTotal)
    || (batch.batchIndex as number) < 0
    || (batch.batchTotal as number) < 1
    || (batch.batchIndex as number) >= (batch.batchTotal as number)
    || (batch.predecessorCandidateHash != null
      && (typeof batch.predecessorCandidateHash !== 'string'
        || !/^[a-f0-9]{64}$/.test(batch.predecessorCandidateHash)))
  ) return null
  return batch as OutlineGenerationBatchRefV1
}

function validId(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0
}

function validOutlineItems(value: unknown): value is GeneratedOutlineItem[] {
  return Array.isArray(value) && value.length > 0 && value.every(item => (
    item != null
    && typeof item === 'object'
    && typeof (item as GeneratedOutlineItem).title === 'string'
    && (item as GeneratedOutlineItem).title.trim().length > 0
    && typeof (item as GeneratedOutlineItem).summary === 'string'
  ))
}

function parseOutlineAdoptionIntent(value: unknown): OutlineGenerationAdoptionIntentV1 | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const intent = value as Partial<OutlineGenerationAdoptionIntentV1>
  if (intent.version !== 1 || typeof intent.kind !== 'string') return null
  if (intent.kind === 'single-volume' || intent.kind === 'single-chapter') {
    if (!validId(intent.targetId) || typeof intent.summary !== 'string') return null
    if (intent.baseSummary !== undefined && typeof intent.baseSummary !== 'string') return null
    return intent as OutlineGenerationAdoptionIntentV1
  }
  if (intent.kind === 'volumes' || intent.kind === 'chapters') {
    if (
      !validOutlineItems(intent.items)
      || !Number.isInteger(intent.startingOrder)
      || (intent.startingOrder as number) < 0
      || !Array.isArray(intent.baseExistingTitles)
      || !intent.baseExistingTitles.every(title => typeof title === 'string')
    ) return null
    if (intent.kind === 'chapters' && !validId(intent.destinationVolumeId)) return null
    return intent as OutlineGenerationAdoptionIntentV1
  }
  return null
}

function adoptionIntentMatchesCandidate(
  candidate: Pick<OutlineGenerationCandidateV1, 'operation'>,
  intent: OutlineGenerationAdoptionIntentV1,
): boolean {
  const request = decodeGenerationOperation(candidate.operation)
  if (!request) return false
  switch (intent.kind) {
    case 'single-volume':
      return request.kind === 'single-volume' && request.volumeId === intent.targetId
    case 'single-chapter':
      return request.kind === 'single-chapter' && request.chapterId === intent.targetId
    case 'chapters':
      return request.kind === 'chapters' && request.volumeId === intent.destinationVolumeId
    case 'volumes':
      return request.kind === 'volumes'
  }
}

function parseOutlineAdoptionIntentPayload(event: AgentEvent): OutlineGenerationAdoptionIntentPayloadV1 | null {
  const payload = parseAgentEventPayload<Partial<OutlineGenerationAdoptionIntentPayloadV1>>(event, {})
  const intent = parseOutlineAdoptionIntent(payload.intent)
  if (
    payload.version !== 1
    || payload.type !== OUTLINE_GENERATION_ADOPTION_INTENT_PAYLOAD_TYPE
    || !Number.isInteger(payload.runId)
    || typeof payload.candidateHash !== 'string'
    || !/^[a-f0-9]{64}$/.test(payload.candidateHash)
    || typeof payload.intentHash !== 'string'
    || !/^[a-f0-9]{64}$/.test(payload.intentHash)
    || !intent
  ) return null
  return { ...payload, intent } as OutlineGenerationAdoptionIntentPayloadV1
}

async function resolveOutlineCandidate(input: OutlineGenerationCandidateV1): Promise<{
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  event: AgentEvent
}> {
  const scope = await resolveScope({ projectId: input.projectId })
  const snapshot = Dexie.currentTransaction
    ? await readVerifiedAgentRunInTransactionV1(scope, input.runId) : await readAgentRunV1(scope, input.runId)
  if (
    snapshot.run.conversationId !== input.conversationId
    || (snapshot.run.worldGroupId ?? null) !== input.worldGroupId
  ) throw new SfProjectCopyError("/source_7bf357988b357267c93db2d2", '大纲候选与运行 scope 不匹配')
  const event = (await readAgentEvents(input.conversationId, scope))
    .find(row => row.id === input.candidateEventId)
  const payload = event ? parseOutlineCandidatePayload(event) : null
  if (
    !event
    || !payload
    || payload.runId !== input.runId
    || payload.stepId !== input.stepId
    || payload.candidateHash !== input.candidateHash
    || payload.parserLocale !== input.parserLocale
    || await Dexie.waitFor(hashCanonicalValue(event.content)) !== input.candidateHash
    || await Dexie.waitFor(hashCanonicalValue(payload.batch ?? null)) !== await Dexie.waitFor(hashCanonicalValue(input.batch ?? null))
    || await Dexie.waitFor(hashCanonicalValue(payload.contentRevision ?? null)) !== await Dexie.waitFor(hashCanonicalValue(input.contentRevision ?? null))
  ) throw new SfProjectCopyError("/source_406708fa13b83fda930042bf", '大纲候选正文或来源证据已损坏')
  if (payload.chunked && !(await candidateForSnapshot(scope, snapshot))) throw new SfProjectCopyError("/source_42147fde48991e1cc806b5e0", '精细章纲的原始响应或前序证据已损坏')
  return { scope, snapshot, event }
}

async function assertOutlineCandidateSnapshotInTransaction(
  transaction: Transaction,
  original: Awaited<ReturnType<typeof resolveOutlineCandidate>>,
) {
  const [run, event] = await Dexie.Promise.all([
    transaction.table<AgentRunRecord, number>(db.agentRuns.name).get(original.snapshot.run.id),
    transaction.table<AgentEvent, number>(db.agentEvents.name).get(original.event.id!),
  ])
  const expected = original.snapshot.run
  if (!run || run.lastSequence !== expected.lastSequence || run.projectionHash !== expected.projectionHash
    || run.contractHash !== expected.contractHash || run.projectId !== expected.projectId || run.workId !== expected.workId
    || run.conversationId !== expected.conversationId || run.worldGroupId !== expected.worldGroupId
    || !event || event.payload !== original.event.payload || event.content !== original.event.content
    || event.conversationId !== original.event.conversationId || event.projectId !== original.event.projectId
    || event.workId !== original.event.workId) {
    throw new SfProjectCopyError('/source_ce22f65b8579ea6f583294e1', '大纲候选或原运行已变化，请重新核对。')
  }
}

async function candidateForSnapshot(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  seen = new Set<number>(),
): Promise<OutlineGenerationCandidateV1 | null> {
  if (seen.has(snapshot.run.id)) return null
  seen.add(snapshot.run.id)
  const conversationId = snapshot.run.conversationId
  if (conversationId == null) return null
  const step = Object.values(snapshot.projection.steps).find(item => item.candidateHash)
  if (!step?.candidateHash) return null
  const events = await readAgentEvents(conversationId, scope)
  for (const event of [...events].reverse()) {
    if (event.kind !== 'candidate' || event.id == null) continue
    const payload = parseOutlineCandidatePayload(event)
    if (
      !payload
      || payload.runId !== snapshot.run.id
      || payload.stepId !== step.stepId
      || payload.candidateHash !== step.candidateHash
      || await hashCanonicalValue(event.content) !== payload.candidateHash
    ) continue
    if (payload.parserLocale) await prepareProjectCopyLocale(payload.parserLocale)
    if (payload.chunked) {
      const ref = payload.chunked
      const rawHash = await hashCanonicalValue(ref.rawOutput)
      if (!snapshot.events.some(row => row.type === 'model.responded' && row.payload.stepId === payload.stepId && row.payload.outputHash === rawHash)) continue
      let prefix: ReturnType<typeof parseChapterOutlineOutput> = []
      if (ref.predecessorRunId != null) {
        const previous = await candidateForSnapshot(scope, await readAgentRunV1(scope, ref.predecessorRunId), seen)
        if (!previous?.chunked || previous.chunked.sessionId !== ref.sessionId || previous.chunked.blockTotal !== ref.blockTotal
          || previous.chunked.blockIndex + 1 !== ref.blockIndex || previous.operation !== payload.operation
          || previous.worldGroupId !== (snapshot.run.worldGroupId ?? null)) continue
        prefix = parseChapterOutlineOutput(previous.output, previous.parserLocale)
      }
      if (event.content !== JSON.stringify([...prefix, ...parseChapterOutlineOutput(ref.rawOutput, payload.parserLocale)])) continue
    }
    return {
      ...payload,
      projectId: snapshot.run.projectId,
      worldGroupId: snapshot.run.worldGroupId ?? null,
      conversationId,
      candidateEventId: event.id,
      output: event.content,
    }
  }
  return null
}

export async function restoreLatestOutlineGenerationCandidateV1(
  scopeInput: WorkspaceScopeLike,
): Promise<OutlineGenerationCandidateV1 | null> {
  const scope = await resolveScopeLike(scopeInput)
  const runs = (await readOwnedRows<AgentRunRecord>(scope, 'agentRuns', { owner: 'work' }))
    .filter(run => run.id != null && run.status === 'awaiting_confirmation' && run.conversationId != null)
    .sort((left, right) => right.updatedAt - left.updatedAt)
  for (const run of runs) {
    try {
      const snapshot = await readAgentRunV1(scope, run.id!)
      if (snapshot.projection.state !== 'awaiting_confirmation') continue
      const candidate = await candidateForSnapshot(scope, snapshot)
      if (candidate && !candidate.batch && !candidate.chunked) return candidate
    } catch {
      // A corrupt or cross-scope ledger must not become a recoverable candidate.
    }
  }
  return null
}

export async function restoreLatestOutlineGenerationBatchV1(
  scopeInput: WorkspaceScopeLike,
): Promise<RestoredOutlineGenerationBatchV1 | null> {
  const scope = await resolveScopeLike(scopeInput)
  const runs = (await readOwnedRows<AgentRunRecord>(scope, 'agentRuns', { owner: 'work' }))
    .filter(run => run.id != null && ['awaiting_confirmation', 'running', 'verifying'].includes(run.status) && run.conversationId != null)
    .sort((left, right) => right.updatedAt - left.updatedAt)
  const groups = new Map<string, {
    batchTotal: number
    latestUpdatedAt: number
    candidatesByIndex: Map<number, OutlineGenerationCandidateV1>
    adoptionIntents: Map<number, OutlineGenerationAdoptionIntentV1>
  }>()
  for (const run of runs) {
    try {
      const snapshot = await readAgentRunV1(scope, run.id!)
      const candidate = await candidateForSnapshot(scope, snapshot)
      const batch = candidate?.batch
      if (!candidate || !batch) continue
      const step = snapshot.projection.steps[candidate.stepId]
      const frozen = step?.confirmation === 'adopt' ? await adoptionIntentForSnapshot(scope, snapshot, candidate) : null
      if (snapshot.projection.state !== 'awaiting_confirmation' && !frozen) continue
      const group = groups.get(batch.batchGroupId) ?? {
        batchTotal: batch.batchTotal,
        latestUpdatedAt: run.updatedAt,
        candidatesByIndex: new Map<number, OutlineGenerationCandidateV1>(),
        adoptionIntents: new Map<number, OutlineGenerationAdoptionIntentV1>(),
      }
      if (group.batchTotal !== batch.batchTotal) continue
      group.latestUpdatedAt = Math.max(group.latestUpdatedAt, run.updatedAt)
      if (!group.candidatesByIndex.has(batch.batchIndex)) {
        group.candidatesByIndex.set(batch.batchIndex, candidate)
        if (frozen) group.adoptionIntents.set(candidate.runId, frozen.intent)
      }
      groups.set(batch.batchGroupId, group)
    } catch {
      // Invalid run/event evidence cannot be projected into a recoverable batch.
    }
  }
  const latest = [...groups.entries()]
    .sort((left, right) => right[1].latestUpdatedAt - left[1].latestUpdatedAt)[0]
  if (!latest) return null
  return {
    batchGroupId: latest[0],
    batchTotal: latest[1].batchTotal,
    ...(latest[1].adoptionIntents.size ? { adoptionIntents: latest[1].adoptionIntents } : {}),
    candidates: [...latest[1].candidatesByIndex.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(([, candidate]) => candidate),
  }
}

export async function beginOutlineGenerationAdoptionV1(
  candidate: OutlineGenerationCandidateV1,
  intent?: OutlineGenerationAdoptionIntentV1,
  authority?: OutlineGenerationAuthorityV1,
): Promise<void> {
  const tables = scopeTransactionTables(db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents)
  const original = await resolveOutlineCandidate(candidate)
  if (!authority && !candidate.chunked) {
    const step = original.snapshot.projection.steps[candidate.stepId]
    if (step?.status === 'running' && step.confirmation === 'adopt') {
      await freezeOutlineAdoption(candidate, intent, original)
      return
    }
    await db.transaction('rw', tables, async () => {
      await freezeOutlineAdoption(candidate, intent, await resolveOutlineCandidate(candidate))
    })
    return
  }
  const parsed = intent == null ? null : parseOutlineAdoptionIntent(intent)
  const intentHash = parsed == null ? undefined : await hashCanonicalValue(parsed)
  await db.transaction('rw', tables, async transaction => {
    if (authority) await Dexie.waitFor(authority.assertCommitAuthority(transaction))
    await Dexie.Promise.resolve(assertOutlineCandidateSnapshotInTransaction(transaction, original))
    await Dexie.Promise.resolve(freezeOutlineAdoption(candidate, intent, original, { transaction, authority, intentHash }))
  })
}

function appendOutlineEvent(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1,
  type: 'confirmation.recorded' | 'adoption.started' | 'adoption.committed' | 'step.succeeded' | 'adoption.rejected' | 'run.failed',
  payload: unknown, transaction?: Transaction,
) {
  const event = parseAgentRunEventV1({ version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
    generation: snapshot.projection.generation, projectId: scope.projectId, worldGroupId: snapshot.run.worldGroupId ?? null,
    contractHash: snapshot.projection.contractHash, type, payload, createdAt: Date.now() })
  return Dexie.Promise.resolve(transaction && type !== 'run.failed'
    ? appendPrivilegedAgentRunEventInTransactionV1(snapshot, event, undefined, transaction)
    : appendAgentRunEventWithSettlementInTransactionV1({ scope, snapshot, workspaceDirty: true, event }))
}

async function freezeOutlineAdoption(candidate: OutlineGenerationCandidateV1, intent: OutlineGenerationAdoptionIntentV1 | undefined,
  { scope, snapshot }: Awaited<ReturnType<typeof resolveOutlineCandidate>>, options?: {
    transaction: Transaction; authority?: OutlineGenerationAuthorityV1; intentHash?: string
  },
) {
  const step = snapshot.projection.steps[candidate.stepId]
  if (!step) throw new SfProjectCopyError("/source_7029485244a4d8ca65459778", '大纲候选对应步骤不存在')
  const parsedIntent = intent == null ? null : parseOutlineAdoptionIntent(intent)
  if (intent != null && !parsedIntent) throw new SfProjectCopyError("/source_d404834e983ae042706c4d67", '大纲采纳计划不符合受控结构')
  if (parsedIntent && !adoptionIntentMatchesCandidate(candidate, parsedIntent)) {
    throw new SfProjectCopyError("/source_66cc3638771497a8d50a17b3", '大纲采纳计划与候选生成目标不匹配')
  }
  const intentHash = parsedIntent == null ? undefined : options?.intentHash ?? await Dexie.waitFor(hashCanonicalValue(parsedIntent))
  const adoptionStarted = snapshot.events.find(event => (
    event.type === 'adoption.started'
    && event.payload.stepId === candidate.stepId
    && event.payload.candidateHash === candidate.candidateHash
  ))
  const operationFingerprint = options?.authority?.operationFingerprint
  const recordConfirmation = () => Dexie.Promise.resolve(appendAgentEvent({
    projectId: candidate.projectId, conversationId: candidate.conversationId, kind: 'confirmation',
    content: getProjectCopy().text('/source_36acdc131fb142c230532a73'), scope, payload: { version: 1, runId: candidate.runId,
      candidateEventId: candidate.candidateEventId, decision: 'adopted', ...(operationFingerprint && { operationFingerprint }) },
  }, options?.transaction))
  if (
    (step.status === 'running' || options?.authority && step.status === 'succeeded' && step.adoptionHash)
    && step.confirmation === 'adopt'
    && adoptionStarted?.type === 'adoption.started'
  ) {
    if (intentHash != null && adoptionStarted.payload.intentHash !== intentHash) {
      throw new SfProjectCopyError("/source_9288498fc468016a6b0db780", '已确认候选的采纳计划与当前计划不一致')
    }
    if (operationFingerprint) await recordConfirmation()
    return
  }
  if (step.status !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_ac1939750ed8616a33e210b1", '大纲候选当前不等待作者确认')

  if (parsedIntent && intentHash) {
    const payload: OutlineGenerationAdoptionIntentPayloadV1 = { version: 1, type: OUTLINE_GENERATION_ADOPTION_INTENT_PAYLOAD_TYPE,
      runId: candidate.runId, candidateHash: candidate.candidateHash, intentHash, intent: parsedIntent }
    await Dexie.Promise.resolve(appendAgentEvent({ projectId: candidate.projectId, conversationId: candidate.conversationId, kind: 'plan',
      content: getProjectCopy().text('/source_2dff3fd8160e26c9baa87870'), payload, scope }, options?.transaction))
  }
  if (options?.transaction) await recordConfirmation()
  const confirmed = await appendOutlineEvent(scope, snapshot, 'confirmation.recorded', {
    stepId: candidate.stepId, candidateHash: candidate.candidateHash, decision: 'adopt',
  })
  await appendOutlineEvent(scope, confirmed, 'adoption.started', {
    stepId: candidate.stepId, candidateHash: candidate.candidateHash, ...(intentHash ? { intentHash } : {}),
  })
  if (!options?.transaction) await recordConfirmation()
}

async function recordOutlineGenerationAdoptionV1(
  candidate: OutlineGenerationCandidateV1,
  adoptionEvidence: unknown,
  original?: { resolved: Awaited<ReturnType<typeof resolveOutlineCandidate>>; transaction: Transaction },
): Promise<void> {
  const resolved = original?.resolved ?? await resolveOutlineCandidate(candidate)
  const frozen = candidate.batch && candidate.contentRevision
    ? await adoptionIntentForSnapshot(resolved.scope, resolved.snapshot, candidate) : null
  let evidence = adoptionEvidence
  let appendProof = false
  if (candidate.batch && candidate.contentRevision && frozen?.intent.kind === 'chapters') {
    const postState = await readOutlineAdoptionPostState(candidate, resolved.scope, frozen.intent)
    if (!Array.isArray(postState)) throw new SfProjectCopyError("/source_0dacaa3fac54d5bb7f9aea77", '批次追加没有完整业务目标')
    const targetIds = postState.map(row => {
      if (typeof row?.id !== 'number') throw new SfProjectCopyError("/source_bd04181d764983cd5fbc1e09", '批次追加业务目标缺少实际ID')
      return row.id
    })
    evidence = await proveOutlineBatchAppendV1({ scope: resolved.scope,
      worldGroupId: candidate.worldGroupId, runId: candidate.runId,
      intent: frozen.intent, targetIds, adoptionEvidence })
    appendProof = true
  }
  const evidenceBody = { candidateHash: candidate.candidateHash, evidence }
  const adoptionHash = original ? hashCanonicalValueInTransactionV1(evidenceBody) : await Dexie.waitFor(hashCanonicalValue(evidenceBody))
  const record = async (transaction?: Transaction) => {
    if (appendProof) await Dexie.Promise.resolve(appendAgentEvent({ projectId: candidate.projectId, scope: resolved.scope,
      conversationId: candidate.conversationId, durableRunId: candidate.runId, kind: 'plan',
      content: getProjectCopy().text('/source_4ec9bb72c5035ad5748c605f'),
      payload: { version: 1, type: OUTLINE_BATCH_APPEND_PAYLOAD_TYPE_V1, evidence } }, transaction))
    const current = original?.resolved.snapshot ?? await readVerifiedAgentRunInTransactionV1(resolved.scope, candidate.runId)
    const committed = await appendOutlineEvent(resolved.scope, current, 'adoption.committed', {
      stepId: candidate.stepId, candidateHash: candidate.candidateHash, adoptionHash,
    }, transaction)
    await appendOutlineEvent(resolved.scope, committed, 'step.succeeded', {
      stepId: candidate.stepId, attempt: 1, outputHash: candidate.candidateHash,
    }, transaction)
  }
  if (original) {
    if (!original.transaction.active) throw new SfProjectCopyError('/source_2deab4c65d1ee1c1ebeee160', '大纲的正式写入与回执必须处于同一事务。')
    await Dexie.Promise.resolve(record(original.transaction))
  }
  else await db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents, ...(appendProof ? [db.agentConversations, db.agentEvents] : [])), async () => record())
}

export async function commitOutlineGenerationAdoptionV1(
  candidate: OutlineGenerationCandidateV1,
  adoptionEvidence: unknown,
  intent?: OutlineGenerationAdoptionIntentV1,
  options: {
    faultInjector?: (boundary: OutlineGenerationAdoptionFaultBoundaryV1) => void | Promise<void>
  } = {},
): Promise<{ receiptHash: string; postStateHash: string } | null> {
  let resolved = await resolveOutlineCandidate(candidate)
  let step = resolved.snapshot.projection.steps[candidate.stepId]
  if (step?.status === 'succeeded' && step.adoptionHash) {
    const frozen = await adoptionIntentForSnapshot(resolved.scope, resolved.snapshot, candidate)
    if (frozen) return verifyOutlineGenerationAdoptionV1(candidate, frozen.intent)
    return null
  }
  if (step?.status === 'awaiting_confirmation') {
    await beginOutlineGenerationAdoptionV1(candidate, intent)
    resolved = await resolveOutlineCandidate(candidate)
    step = resolved.snapshot.projection.steps[candidate.stepId]
  }
  if (!step || step.status !== 'running' || step.confirmation !== 'adopt') {
    throw new SfProjectCopyError("/source_b53e57980f61ccb0922a6a4d", '大纲候选尚未进入可提交采纳状态')
  }
  await recordOutlineGenerationAdoptionV1(candidate, adoptionEvidence)
  await options.faultInjector?.('after-adoption-event')
  resolved = await resolveOutlineCandidate(candidate)
  const frozen = await adoptionIntentForSnapshot(resolved.scope, resolved.snapshot, candidate)
  if (!frozen) return null
  await options.faultInjector?.('verification-in-progress')
  const receipt = await verifyOutlineGenerationAdoptionV1(candidate, frozen.intent)
  await options.faultInjector?.('after-terminal-receipt')
  return receipt
}

async function adoptionIntentForSnapshot(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: OutlineGenerationCandidateV1,
): Promise<{ intent: OutlineGenerationAdoptionIntentV1; intentHash: string } | null> {
  const started = [...snapshot.events].reverse().find(event => (
    event.type === 'adoption.started'
    && event.payload.stepId === candidate.stepId
    && event.payload.candidateHash === candidate.candidateHash
  ))
  if (started?.type !== 'adoption.started' || !started.payload.intentHash) return null
  const events = await readAgentEvents(candidate.conversationId, scope)
  for (const event of [...events].reverse()) {
    if (event.kind !== 'plan') continue
    const payload = parseOutlineAdoptionIntentPayload(event)
    if (
      !payload
      || payload.runId !== candidate.runId
      || payload.candidateHash !== candidate.candidateHash
      || payload.intentHash !== started.payload.intentHash
      || await Dexie.waitFor(hashCanonicalValue(payload.intent)) !== payload.intentHash
      || !adoptionIntentMatchesCandidate(candidate, payload.intent)
    ) continue
    return { intent: payload.intent, intentHash: payload.intentHash }
  }
  return null
}

function normalizedTitle(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')
}

async function executeOutlineAdoptionIntent(
  candidate: OutlineGenerationCandidateV1,
  scope: WorkspaceScope,
  intent: OutlineGenerationAdoptionIntentV1,
  faultInjector?: (boundary: OutlineGenerationAdoptionFaultBoundaryV1) => void | Promise<void>,
  transaction?: Transaction,
): Promise<unknown> {
  const request = decodeGenerationOperation(candidate.operation)
  if (!request) throw new SfProjectCopyError("/source_9ef61fe6cdee23f8d5923e31", '大纲候选操作无法解析，已阻止采纳。')
  const future = assertOutlineRequestTargetsUnwrittenFutureV1({
    scope,
    worldGroupId: candidate.worldGroupId,
    request,
    transaction,
  })
  if (transaction) await Dexie.waitFor(future)
  else await future
  if (transaction && !transaction.active) throw new SfProjectCopyError('/source_a59ab060c868117dac1f7561', '原事务在正式大纲写入前已结束。')
  if (intent.kind === 'single-volume' || intent.kind === 'single-chapter') {
    const result = await adoptGeneratedOutlineSummary(
      candidate.projectId,
      intent.targetId,
      intent.summary,
      scope,
      transaction,
    )
    if (!result.written) throw new ProjectCopyDiagnosticError(result.reason ?? new ProjectCopyText('/source_3300b4043d7b39c73960e31f', '定点大纲采纳没有写入'))
    await faultInjector?.('business-write-in-progress')
    return { recovered: true, kind: intent.kind, targetIds: [intent.targetId], result }
  }
  if (!('items' in intent)) throw new SfProjectCopyError("/source_74111b3f14d9024207478431", '不支持的大纲采纳计划')

  const parentId = intent.kind === 'chapters' ? intent.destinationVolumeId : null
  const type = intent.kind === 'chapters' ? 'chapter' as const : 'volume' as const
  let writtenCount = 0
  let firstId: number | null = null
  const skippedReasons = new Set<string>()
  for (let index = 0; index < intent.items.length; index++) {
    const itemResult = await adoptGeneratedOutlineItems({
      projectId: candidate.projectId,
      workspaceScope: scope,
      worldGroupId: candidate.worldGroupId,
      parentId,
      type,
      items: [intent.items[index]],
      startingOrder: intent.startingOrder + index,
    }, transaction)
    writtenCount += itemResult.writtenCount
    if (firstId == null) firstId = itemResult.firstId
    itemResult.skippedReasons.forEach(reason => skippedReasons.add(reason))
    if (index === 0) await faultInjector?.('business-write-in-progress')
  }
  const result = { writtenCount, firstId, skippedReasons: [...skippedReasons] }
  const seenTitles = new Set(intent.baseExistingTitles.map(normalizedTitle))
  const expected = intent.items
    .map((item, index) => ({ item, order: intent.startingOrder + index }))
    .filter(({ item }) => {
      const title = normalizedTitle(item.title)
      if (seenTitles.has(title)) return false
      seenTitles.add(title)
      return true
    })
  if (expected.length === 0) throw new SfProjectCopyError("/source_abaca8fb1c53b594907f8478", '冻结的采纳计划在确认时没有可写入条目')
  const rows = await (transaction
    ? readWorkContentRevisionRowsInTransactionV1<OutlineNode>(transaction, scope, 'outlineNodes', { owner: 'work' })
    : readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }))
  const targetIds = expected.map(({ item, order }) => rows.find(row => (
    row.type === type
    && (row.parentId ?? null) === parentId
    && row.order === order
    && normalizedTitle(row.title) === normalizedTitle(item.title)
    && row.summary === item.summary
  ))?.id)
  if (targetIds.some(id => id == null)) {
    throw new SfProjectCopyError("/source_fba6d441cfb743a1a0bc7f70", '恢复采纳后业务表与作者确认计划仍不一致')
  }
  return { recovered: true, kind: intent.kind, targetIds, result }
}

async function assertOutlineAdoptionPreWriteCas(
  scope: WorkspaceScope,
  intent: OutlineGenerationAdoptionIntentV1,
  transaction?: Transaction,
): Promise<void> {
  if (intent.kind === 'single-volume' || intent.kind === 'single-chapter') {
    if (typeof intent.baseSummary !== 'string') {
      throw new SfProjectCopyError("/source_84892d5f890d797560dac2f1", '正式定点大纲采纳缺少确认时基线摘要')
    }
    const row = await (transaction?.table<OutlineNode, number>(db.outlineNodes.name) ?? db.outlineNodes).get(intent.targetId)
    if (
      !row
      || !await assertRecordInScope(scope, 'outlineNodes', row, { owner: 'work' })
      || row.summary !== intent.baseSummary
    ) throw new SfProjectCopyError("/source_2ec1483da4ac41de32cc3638", '大纲目标在作者确认后已变化，采纳 CAS 已阻断')
    return
  }
  const parentId = intent.kind === 'chapters' ? intent.destinationVolumeId : null
  const type = intent.kind === 'chapters' ? 'chapter' : 'volume'
  const rows = (await (transaction
    ? readWorkContentRevisionRowsInTransactionV1<OutlineNode>(transaction, scope, 'outlineNodes', { owner: 'work' })
    : readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })))
    .filter(row => row.type === type && (row.parentId ?? null) === parentId)
    .sort((left, right) => left.order - right.order)
  const currentTitles = rows.map(row => normalizedTitle(row.title))
  if (!('baseExistingTitles' in intent)) throw new SfProjectCopyError("/source_06e0e62b893ebbf6b1973f80", '大纲列表采纳缺少确认时基线标题')
  const frozenTitles = intent.baseExistingTitles.map(normalizedTitle)
  if (JSON.stringify(currentTitles) !== JSON.stringify(frozenTitles)) {
    throw new SfProjectCopyError("/source_63320765302f4040019341f1", '大纲列表在作者确认后已变化，采纳 CAS 已阻断')
  }
}

async function assertOutlineAdoptionRecoveryState(
  candidate: OutlineGenerationCandidateV1,
  scope: WorkspaceScope,
  intent: OutlineGenerationAdoptionIntentV1,
): Promise<void> {
  if (intent.kind === 'single-volume' || intent.kind === 'single-chapter') {
    const row = await db.outlineNodes.get(intent.targetId)
    if (!row || !await assertRecordInScope(scope, 'outlineNodes', row, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_f8bd5c3b42f0b8e7c8a79dd3", '恢复采纳时大纲目标已不存在或越出作用域')
    }
    if (typeof intent.baseSummary === 'string'
      && row.summary !== intent.baseSummary
      && row.summary !== intent.summary) {
      throw new SfProjectCopyError("/source_fb39417acc9cff1a3af01958", '恢复采纳时目标摘要包含确认后的并发修改')
    }
    return
  }
  if (!('baseExistingTitles' in intent) || !('items' in intent)) {
    throw new SfProjectCopyError("/source_8b9a6d505a21ed8bd58fa0d1", '恢复采纳缺少冻结列表基线')
  }
  const parentId = intent.kind === 'chapters' ? intent.destinationVolumeId : null
  const type = intent.kind === 'chapters' ? 'chapter' : 'volume'
  const rows = (await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }))
    .filter(row => row.type === type && (row.parentId ?? null) === parentId)
  const baseTitles = new Set(intent.baseExistingTitles.map(normalizedTitle))
  const expected = intent.items.map((item, index) => ({
    title: normalizedTitle(item.title),
    summary: item.summary,
    order: intent.startingOrder + index,
  }))
  for (const row of rows) {
    if (baseTitles.has(normalizedTitle(row.title))) continue
    const matchesFrozenWrite = expected.some(item => (
      item.title === normalizedTitle(row.title)
      && item.summary === row.summary
      && item.order === row.order
      && (row.worldGroupId ?? null) === candidate.worldGroupId
    ))
    if (!matchesFrozenWrite) {
      throw new SfProjectCopyError("/source_d7579aa92581c9465663bbea", '恢复采纳时列表包含确认后的并发修改')
    }
  }
}

/** Single formal adoption command: freeze intent → CAS → idempotent write → receipt. */
async function assertOutlineCandidateContentFresh(candidate: OutlineGenerationCandidateV1, scope: WorkspaceScope, transaction?: Transaction) {
  if (!candidate.contentRevision) return
  if (candidate.batch) await assertOutlineBatchContentRevisionFreshV1(candidate.contentRevision, {
    scope, worldGroupId: candidate.worldGroupId, runId: candidate.runId,
  })
  else await assertWorkspaceContentRevisionFreshV1(candidate.contentRevision, { scope, worldGroupId: candidate.worldGroupId, transaction })
}

/** The author's one batch confirmation freezes every per-volume intent in one
 * transaction before any formal row is written. Existing run plans own it. */
export async function beginOutlineGenerationBatchAdoptionV1(entries: ReadonlyArray<{
  candidate: OutlineGenerationCandidateV1; intent: OutlineGenerationAdoptionIntentV1
}>, authority?: OutlineGenerationAuthorityV1): Promise<void> {
  if (!entries.length) throw new SfProjectCopyError("/source_ec69fc9a69262456d680bc15", '批量确认没有候选')
  const first = entries[0].candidate
  if (!first.batch) throw new SfProjectCopyError("/source_49cbc5b5744275d01dc05fbf", '批量确认缺少原始批次')
  const ids = new Set(entries.map(item => item.candidate.runId))
  const indices = new Set(entries.map(item => item.candidate.batch?.batchIndex))
  if (ids.size !== entries.length || indices.size !== entries.length || entries.some(item =>
    item.candidate.projectId !== first.projectId || !item.candidate.batch || item.candidate.batch.batchGroupId !== first.batch?.batchGroupId
    || item.candidate.batch.batchTotal !== first.batch?.batchTotal || item.intent.kind !== 'chapters')) {
    throw new SfProjectCopyError("/source_3363b756ec1cd5a8bbf268b8", '批量确认候选混入其它批次或重复卷')
  }
  await db.transaction('rw', scopeTransactionTables(...contentRevisionTableSpecsV1().map(spec => spec.table),
    db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents), async transaction => {
    // The same write transaction locks the workspace pointers, and the author
    // boundary aborts that transaction if authorization is revoked before commit.
    if (authority) await Dexie.waitFor(authority.assertCommitAuthority(transaction))
    let firstScope: WorkspaceScope | undefined
    for (const { candidate, intent } of entries) {
      const resolved = await resolveOutlineCandidate(candidate)
      firstScope ??= resolved.scope
      const frozen = await adoptionIntentForSnapshot(resolved.scope, resolved.snapshot, candidate)
      if (frozen) {
        if (await Dexie.waitFor(hashCanonicalValue(frozen.intent)) !== await Dexie.waitFor(hashCanonicalValue(intent))) throw new SfProjectCopyError("/source_393dd0171ed3f8646ae15fe9", '本卷已确认，必须沿原采纳计划恢复')
        continue
      }
      await assertOutlineCandidateContentFresh(candidate, resolved.scope)
      await freezeOutlineAdoption(candidate, intent, resolved)
    }
    if (authority?.operationFingerprint) {
      await appendAgentEvent({ projectId: first.projectId, conversationId: first.conversationId, durableRunId: first.runId, scope: firstScope,
        kind: 'confirmation', content: getProjectCopy().text('/source_f5546a37d1040d153f081172'), payload: {
          version: 1, type: 'outline-batch-adoption-review', batchGroupId: first.batch!.batchGroupId,
          operationFingerprint: authority.operationFingerprint,
          runs: entries.map(({ candidate }) => ({ runId: candidate.runId, candidateHash: candidate.candidateHash })),
        } })
    }
  })
}

export async function adoptOutlineGenerationCandidateV1(input: {
  candidate: OutlineGenerationCandidateV1
  intent: OutlineGenerationAdoptionIntentV1
  authority?: OutlineGenerationAuthorityV1
  /** Development/test-only deterministic interruption hook. */
  faultInjector?: (boundary: OutlineGenerationAdoptionFaultBoundaryV1) => void | Promise<void>
}): Promise<OutlineGenerationAdoptionResultV1> {
  const inject = async (boundary: OutlineGenerationAdoptionFaultBoundaryV1) => {
    if (input.faultInjector && !import.meta.env.PROD) await input.faultInjector(boundary)
  }
  await inject('before-confirmation')
  await input.authority?.assertCommitAuthority()
  const resolved = await resolveOutlineCandidate(input.candidate)
  const existing = resolved.snapshot.projection.steps[input.candidate.stepId]
  const atomicAdoption = !input.candidate.batch && Boolean(input.authority || input.candidate.chunked)
  if ((input.candidate.batch || atomicAdoption) && existing?.adoptionHash && existing.status === 'succeeded') {
    const frozen = await adoptionIntentForSnapshot(resolved.scope, resolved.snapshot, input.candidate)
    if (!frozen) throw new SfProjectCopyError("/source_9fb7ec2e0436bdb6b29f147a", '待恢复采纳缺少原确认计划')
    if (input.candidate.batch) await assertOutlineCandidateContentFresh(input.candidate, resolved.scope)
    if (await hashCanonicalValue(frozen.intent) !== await hashCanonicalValue(input.intent)) throw new SfProjectCopyError('/source_7044b395706ad54a84230af9', '必须沿用原确认计划恢复大纲采纳')
    if (!input.candidate.batch && input.authority) await beginOutlineGenerationAdoptionV1(input.candidate, input.intent, input.authority)
    const receipt = await verifyOutlineGenerationAdoptionV1(input.candidate, frozen.intent, input.authority)
    return { evidence: { recovered: true }, ...receipt }
  }
  if (input.candidate.contentRevision) {
    try {
      await assertOutlineCandidateContentFresh(input.candidate, resolved.scope)
    } catch (error) {
      await staleOutlineGenerationCandidateV1(
        input.candidate,
        error instanceof Error ? error.message : 'content_revision_changed',
        input.authority,
      )
      throw ((sfErrorP04) => new SfProjectCopyError("/source_ddb5e78f7bc043ea32359f67", `大纲候选已过期：${sfErrorP04}`, {p0: sfErrorP04}))(`${(error instanceof Error ? error.message : String(error))}`)
    }
  }
  const request = decodeGenerationOperation(input.candidate.operation)
  if (!request) throw new SfProjectCopyError("/source_9ef61fe6cdee23f8d5923e31", '大纲候选操作无法解析，已阻止采纳。')
  await assertOutlineRequestTargetsUnwrittenFutureV1({
    scope: resolved.scope,
    worldGroupId: input.candidate.worldGroupId,
    request,
  })
  try {
    await beginOutlineGenerationAdoptionV1(input.candidate, input.intent, input.candidate.batch ? undefined : input.authority)
  } catch (error) {
    if (!input.candidate.batch && error instanceof Error && error.name === 'PrematureCommitError') throw new SfProjectCopyError('/source_d4d4d6f57dad1a62d5ecd9a7', '大纲确认事务提前结束。')
    throw error
  }
  await inject('after-intent')
  const { scope } = resolved
  await inject('before-cas')
  if (atomicAdoption) {
    // Canon reads, formal outline writes and their adoption evidence commit together.
    // A failed row/proof write rolls back this operation; receipt retry never
    // replays an already evidenced formal write.
    const original = await resolveOutlineCandidate(input.candidate)
    let phase = new ProjectCopyText('/source_912603b87a38b03a50baba64', '作者授权')
    const evidence = await db.transaction('rw', scopeTransactionTables(
      ...contentRevisionTableSpecsV1().map(spec => spec.table), db.agentConversations,
      db.agentEvents, db.agentRuns, db.agentRunEvents, db.worldGroups, ...adoptionTransactionTablesV1('outlineNodes', undefined, { callerOwned: true }),
    ), transaction => {
      const authorize = Dexie.Promise.resolve(input.authority?.assertCommitAuthority(transaction))
      return authorize.then(() => {
        phase = new ProjectCopyText('/source_76349f468108629e07644faa', '原运行与候选核对')
        return assertOutlineCandidateSnapshotInTransaction(transaction, original)
      }).then(() => {
        phase = new ProjectCopyText('/source_7f162434c1d2e77bb5950885', '项目内容修订核对')
        return Dexie.waitFor(assertOutlineCandidateContentFresh(input.candidate, scope, transaction))
      }).then(() => {
        phase = new ProjectCopyText('/source_7a69363a41ee93fae56e9604', '正式大纲当前值核对')
        return Dexie.waitFor(assertOutlineAdoptionPreWriteCas(scope, input.intent, transaction))
      })
        .then(() => input.faultInjector ? inject('after-cas') : undefined)
        .then(() => {
          phase = new ProjectCopyText('/source_428cd16f1c65b37de3ef8d5d', '原生大纲写入')
          return executeOutlineAdoptionIntent(input.candidate, scope, input.intent,
            input.faultInjector && !import.meta.env.PROD ? input.faultInjector : undefined, transaction)
        }).then(written => {
          phase = new ProjectCopyText('/source_57be80970708a90d00a946c5', '原运行回执')
          return Dexie.Promise.resolve(recordOutlineGenerationAdoptionV1(input.candidate, written, { resolved: original, transaction }))
            .then(() => written)
        })
    }).catch(error => {
      if (error instanceof Error && ['PrematureCommitError', 'TransactionInactiveError', 'InvalidStateError'].includes(error.name)) {
        throw new SfProjectCopyError('/source_e52aac21d5ce7b454455f949', `大纲采纳事务在${phase}阶段提前结束（${error.name}）。`, { p0: phase, p1: error.name })
      }
      throw error
    })
    await inject('after-business-write')
    await inject('after-adoption-event')
    await inject('verification-in-progress')
    const receipt = await verifyOutlineGenerationAdoptionV1(input.candidate, input.intent, input.authority)
    await inject('after-terminal-receipt')
    return { evidence, ...receipt }
  }
  if (input.candidate.batch && input.intent.kind === 'chapters' && (input.candidate.contentRevision || input.authority)) {
    const evidence = await db.transaction('rw', scopeTransactionTables(
      ...contentRevisionTableSpecsV1().map(spec => spec.table), db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents,
    ), async transaction => {
      if (input.authority) await Dexie.waitFor(input.authority.assertCommitAuthority(transaction))
      await assertOutlineCandidateContentFresh(input.candidate, scope)
      await assertOutlineAdoptionPreWriteCas(scope, input.intent)
      await inject('after-cas')
      const written = await executeOutlineAdoptionIntent(input.candidate, scope, input.intent,
        input.faultInjector && !import.meta.env.PROD ? input.faultInjector : undefined)
      await recordOutlineGenerationAdoptionV1(input.candidate, written)
      return written
    })
    await inject('after-business-write')
    await inject('after-adoption-event')
    await inject('verification-in-progress')
    const receipt = await verifyOutlineGenerationAdoptionV1(input.candidate, input.intent)
    await inject('after-terminal-receipt')
    return { evidence, ...receipt }
  }
  await assertOutlineAdoptionPreWriteCas(scope, input.intent)
  await inject('after-cas')
  const evidence = await executeOutlineAdoptionIntent(
    input.candidate,
    scope,
    input.intent,
    input.faultInjector && !import.meta.env.PROD ? input.faultInjector : undefined,
  )
  await inject('after-business-write')
  const receipt = await commitOutlineGenerationAdoptionV1(
    input.candidate,
    evidence,
    input.intent,
    { faultInjector: input.faultInjector && !import.meta.env.PROD ? input.faultInjector : undefined },
  )
  if (!receipt) throw new SfProjectCopyError("/source_feb018d3b8c9376d59c0c172", '正式大纲采纳没有生成终态凭证')
  return { evidence, ...receipt }
}

async function readOutlineAdoptionPostState(
  candidate: OutlineGenerationCandidateV1,
  scope: WorkspaceScope,
  intent: OutlineGenerationAdoptionIntentV1,
): Promise<unknown> {
  if (!adoptionIntentMatchesCandidate(candidate, intent)) {
    throw new SfProjectCopyError("/source_8a9d8c938095823f0156062d", '终态验证的大纲采纳计划与候选不匹配')
  }
  if (intent.kind === 'single-volume' || intent.kind === 'single-chapter') {
    const row = await db.outlineNodes.get(intent.targetId)
    if (
      !row
      || !await assertRecordInScope(scope, 'outlineNodes', row, { owner: 'work' })
      || row.summary !== intent.summary
    ) throw new SfProjectCopyError("/source_fc694dd6bc61ee54689dbcb2", '大纲采纳后的目标摘要与作者确认计划不一致')
    return {
      id: row.id,
      type: row.type,
      parentId: row.parentId ?? null,
      title: row.title,
      summary: row.summary,
      order: row.order,
      worldGroupId: row.worldGroupId ?? null,
    }
  }
  if (!('items' in intent)) throw new SfProjectCopyError("/source_8f1a00c01f2e0bf36c6d8ab3", '终态验证遇到不支持的大纲采纳计划')

  const parentId = intent.kind === 'chapters' ? intent.destinationVolumeId : null
  const type = intent.kind === 'chapters' ? 'chapter' as const : 'volume' as const
  const seenTitles = new Set(intent.baseExistingTitles.map(normalizedTitle))
  const expected = intent.items
    .map((item, index) => ({ item, order: intent.startingOrder + index }))
    .filter(({ item }) => {
      const title = normalizedTitle(item.title)
      if (seenTitles.has(title)) return false
      seenTitles.add(title)
      return true
    })
  if (expected.length === 0) throw new SfProjectCopyError("/source_9b57f8d34d06c4042fd486b5", '作者确认计划没有可验证的大纲写入条目')
  const rows = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
  return expected.map(({ item, order }) => {
    const row = rows.find(candidateRow => (
      candidateRow.type === type
      && (candidateRow.parentId ?? null) === parentId
      && candidateRow.order === order
      && normalizedTitle(candidateRow.title) === normalizedTitle(item.title)
      && candidateRow.summary === item.summary
      && (candidateRow.worldGroupId ?? null) === candidate.worldGroupId
    ))
    if (!row) throw ((sfErrorP03) => new SfProjectCopyError("/source_c16fe5e8eac3860184cd912a", `大纲采纳后缺少已确认条目：${sfErrorP03}`, {p0: sfErrorP03}))(`${(item.title)}`)
    return {
      id: row.id,
      type: row.type,
      parentId: row.parentId ?? null,
      title: row.title,
      summary: row.summary,
      order: row.order,
      worldGroupId: row.worldGroupId ?? null,
    }
  })
}

export async function verifyOutlineGenerationAdoptionV1(
  candidate: OutlineGenerationCandidateV1,
  intent: OutlineGenerationAdoptionIntentV1,
  authority?: OutlineGenerationAuthorityV1,
): Promise<{ receiptHash: string; postStateHash: string }> {
  await authority?.assertCommitAuthority()
  const resolved = await resolveOutlineCandidate(candidate)
  let snapshot = resolved.snapshot
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) {
    return {
      receiptHash: snapshot.projection.terminalReceiptHash,
      postStateHash: await hashCanonicalValue(await readOutlineAdoptionPostState(candidate, resolved.scope, intent)),
    }
  }
  const step = snapshot.projection.steps[candidate.stepId]
  if (!step || step.status !== 'succeeded' || !step.adoptionHash) {
    throw new SfProjectCopyError("/source_4d02d982888fae5cd0cf51eb", '大纲运行尚未完成采纳，不能签发终态凭证')
  }
  let recordingReceipt = false
  try {
    const postStateHash = await hashCanonicalValue(
      await readOutlineAdoptionPostState(candidate, resolved.scope, intent),
    )
    const contextManifestHashes = [...new Set(snapshot.events
      .filter(event => event.type === 'context.assembled')
      .map(event => event.type === 'context.assembled' ? event.payload.manifestHash : ''))]
      .filter(Boolean)
    if (contextManifestHashes.length === 0) throw new SfProjectCopyError("/source_427216757718dc2756570e2a", '大纲运行缺少 Context Manifest 证据')
    if (snapshot.projection.state === 'running') {
      recordingReceipt = true
      snapshot = await appendAgentRunEventV1({
        scope: resolved.scope,
        runId: candidate.runId,
        type: 'verification.started',
        payload: { verifierSetVersion: OUTLINE_GENERATION_TERMINAL_VERIFIER_V1 },
        expectedLastSequence: snapshot.projection.lastSequence,
        assertCommitAuthority: authority?.assertCommitAuthority,
      })
      recordingReceipt = false
    }
    if (snapshot.projection.state !== 'verifying') {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_95f5aa280b7581f9154e5fd0", `大纲运行状态 ${sfErrorP02} 不能签发终态凭证`, {p0: sfErrorP02}))(`${(snapshot.projection.state)}`)
    }
    const adoptionEventIds = (await db.agentRunEvents.where('runId').equals(candidate.runId).toArray())
      .filter(event => event.type === 'adoption.committed' && event.id != null)
      .map(event => event.id!)
    if (adoptionEventIds.length !== 1) throw new SfProjectCopyError("/source_0fd35229859a5b71a4b7b450", '大纲运行缺少唯一采纳提交事件')
    const receipt = await createVerificationReceiptV1({
      version: 1,
      runId: candidate.runId,
      generation: snapshot.projection.generation,
      contractHash: snapshot.projection.contractHash,
      contextManifestHashes,
      candidateHashes: [candidate.candidateHash],
      adoptionEventIds,
      postStateHash,
      verifierSetVersion: OUTLINE_GENERATION_TERMINAL_VERIFIER_V1,
      criteria: [
        { id: 'outline.output', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
        { id: 'outline.confirmed', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
        { id: 'outline.adopted', status: 'passed', evidenceRefs: adoptionEventIds.map(id => `event:${id}`) },
        { id: 'outline.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
      ],
      acceptedAt: Date.now(),
    })
    recordingReceipt = true
    await appendAgentRunEventV1({
      scope: resolved.scope,
      runId: candidate.runId,
      type: 'verification.accepted',
      payload: { receiptHash: receipt.receiptHash },
      expectedLastSequence: snapshot.projection.lastSequence,
      assertCommitAuthority: authority?.assertCommitAuthority,
    })
    recordingReceipt = false
    return { receiptHash: receipt.receiptHash, postStateHash }
  } catch (error) {
    // The volume and its exact adoption evidence already committed together.
    // An event-storage failure is not a failed content verification. Keep the
    // batch run recoverable so an explicit retry only records its receipt.
    if (recordingReceipt && (authority || candidate.batch && candidate.contentRevision)) throw error
    const current = await readAgentRunV1(resolved.scope, candidate.runId)
    let rejected = current
    if (rejected.projection.state === 'running') {
      rejected = await appendAgentRunEventV1({
        scope: resolved.scope,
        runId: candidate.runId,
        type: 'verification.started',
        payload: { verifierSetVersion: OUTLINE_GENERATION_TERMINAL_VERIFIER_V1 },
        expectedLastSequence: rejected.projection.lastSequence,
      })
    }
    if (rejected.projection.state === 'verifying') {
      await appendAgentRunEventV1({
        scope: resolved.scope,
        runId: candidate.runId,
        type: 'verification.rejected',
        payload: {
          codes: [(error instanceof Error ? error.message : String(error)).slice(0, 160)],
          retryable: false,
        },
        expectedLastSequence: rejected.projection.lastSequence,
      })
    }
    throw error
  }
}

export async function recoverPendingOutlineGenerationAdoptionsV1(
  scopeInput: WorkspaceScopeLike,
): Promise<OutlineGenerationAdoptionRecoveryResultV1> {
  const scope = await resolveScopeLike(scopeInput)
  const result: OutlineGenerationAdoptionRecoveryResultV1 = { recoveredRunIds: [], failed: [] }
  const runs = (await readOwnedRows<AgentRunRecord>(scope, 'agentRuns', { owner: 'work' }))
    .filter(run => run.id != null && (run.status === 'running' || run.status === 'verifying') && run.conversationId != null)
    .sort((left, right) => left.updatedAt - right.updatedAt)
  for (const run of runs) {
    try {
      const snapshot = await readAgentRunV1(scope, run.id!)
      const step = Object.values(snapshot.projection.steps).find(item => (
        item.candidateHash
        && item.confirmation === 'adopt'
        && (item.status === 'running' || item.status === 'succeeded')
      ))
      if (!step?.candidateHash) continue
      const candidate = await candidateForSnapshot(scope, snapshot)
      if (!candidate) throw new SfProjectCopyError("/source_1319ae93c4c89974f34c5822", '已确认运行缺少可校验的持久化候选')
      if (candidate.batch && candidate.contentRevision) {
        const frozen = await adoptionIntentForSnapshot(scope, snapshot, candidate)
        if (!frozen) throw new SfProjectCopyError("/source_ff569c603c11bbb0f092b46a", '批次恢复缺少原确认计划')
        // The batch controller restores the original confirmed plans and owns
        // their explicit retry. A second writer here races that controller's
        // Canon check and can invalidate an otherwise unchanged batch.
        continue
      }
      if (step.status === 'succeeded' && step.adoptionHash) {
        const frozen = await adoptionIntentForSnapshot(scope, snapshot, candidate)
        if (!frozen) throw new SfProjectCopyError("/source_2625aade715e2e36ec42bdbf", '已采纳运行缺少哈希匹配的采纳计划')
        await verifyOutlineGenerationAdoptionV1(candidate, frozen.intent)
      } else if (step.adoptionHash) {
        await appendAgentRunEventV1({
          scope,
          runId: candidate.runId,
          type: 'step.succeeded',
          payload: {
            stepId: candidate.stepId,
            attempt: step.attempt,
            outputHash: candidate.candidateHash,
          },
        })
        const refreshed = await readAgentRunV1(scope, candidate.runId)
        const frozen = await adoptionIntentForSnapshot(scope, refreshed, candidate)
        if (!frozen) throw new SfProjectCopyError("/source_2625aade715e2e36ec42bdbf", '已采纳运行缺少哈希匹配的采纳计划')
        await verifyOutlineGenerationAdoptionV1(candidate, frozen.intent)
      } else {
        const intent = await adoptionIntentForSnapshot(scope, snapshot, candidate)
        if (!intent) throw new SfProjectCopyError("/source_fefdc3345a529ff99db92496", '已确认运行缺少哈希匹配的采纳计划')
        if (candidate.contentRevision) {
          const revision = await verifyWorkspaceContentRevisionV1(candidate.contentRevision, {
            scope,
            worldGroupId: candidate.worldGroupId,
          })
          const unsafeChanges = revision.changedTables.filter(table => table !== 'outlineNodes')
          if (unsafeChanges.length) {
            throw ((sfErrorP0) => new SfProjectCopyError("/source_98df9961bdfadfcabe589775", `恢复采纳时其它 Canon 已变化：${sfErrorP0}`, {p0: sfErrorP0}))(`${(unsafeChanges.join('、'))}`)
          }
        }
        await assertOutlineAdoptionRecoveryState(candidate, scope, intent.intent)
        const evidence = await executeOutlineAdoptionIntent(candidate, scope, intent.intent)
        await commitOutlineGenerationAdoptionV1(candidate, {
          ...evidence as Record<string, unknown>,
          intentHash: intent.intentHash,
        })
      }
      result.recoveredRunIds.push(candidate.runId)
    } catch (error) {
      result.failed.push({
        runId: run.id!,
        reason: error instanceof Error ? error.message : String(error),
      })
    }
  }
  return result
}

export async function rejectOutlineGenerationCandidateV1(
  candidate: OutlineGenerationCandidateV1,
  reason: string,
  authority?: OutlineGenerationAuthorityV1,
): Promise<void> {
  const content = reason.trim() || getProjectCopy().text('/source_6c11e613e29dcbf720a96d81')
  // Resolve the full predecessor and original-response evidence before the write transaction.
  const chunk = candidate.chunked ? await resolveOutlineCandidate(candidate) : undefined
  await db.transaction(
    'rw',
    scopeTransactionTables(
      db.agentConversations,
      db.agentEvents,
      db.agentRuns,
      db.agentRunEvents,
    ),
    async transaction => {
      if (authority) await Dexie.waitFor(authority.assertCommitAuthority(transaction))
      if (chunk) await Dexie.Promise.resolve(assertOutlineCandidateSnapshotInTransaction(transaction, chunk))
      const { scope, snapshot } = chunk ?? await resolveOutlineCandidate(candidate)
      const step = snapshot.projection.steps[candidate.stepId]
      if (!step || step.status === 'failed' || step.status === 'stale') return
      if (candidate.batch && step.adoptionHash && snapshot.projection.state !== 'completed') {
        throw new SfProjectCopyError("/source_51bb64824c89fc7f0f9cf34b", '此卷已写入，不能撤销为拒绝。请点击“全部写入”完成原回执。')
      }
      let decided = snapshot
      if (step.status === 'awaiting_confirmation') {
        decided = await appendOutlineEvent(scope, snapshot, 'confirmation.recorded', {
          stepId: candidate.stepId,
          candidateHash: candidate.candidateHash,
          decision: 'reject',
        })
      } else if (step.status === 'running' && step.confirmation === 'adopt') {
        decided = await appendOutlineEvent(scope, snapshot, 'adoption.rejected', {
          stepId: candidate.stepId,
          candidateHash: candidate.candidateHash,
          code: content.slice(0, 120),
        })
      }
      await appendAgentEvent({
        projectId: candidate.projectId,
        conversationId: candidate.conversationId,
        kind: 'confirmation',
        content,
        payload: {
          version: 1,
          runId: candidate.runId,
          candidateEventId: candidate.candidateEventId,
          decision: 'rejected',
          ...(authority?.operationFingerprint && { operationFingerprint: authority.operationFingerprint }),
        },
        scope,
      })
      await appendOutlineEvent(scope, decided, 'run.failed', {
        code: step.status === 'awaiting_confirmation' ? 'author_rejected' : 'adoption_rejected',
        retryable: false,
      })
    },
  )
}

export async function staleOutlineGenerationCandidateV1(
  candidate: OutlineGenerationCandidateV1,
  reason = getProjectCopy().text('/source_2c1d14b2c96fa41dbba05650'),
  authority?: OutlineGenerationAuthorityV1,
): Promise<void> {
  const { scope, snapshot } = await resolveOutlineCandidate(candidate)
  const step = snapshot.projection.steps[candidate.stepId]
  if (!step || step.status === 'stale' || step.status === 'failed') return
  if (step.status !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_13a7badab69423d2443450b8", '只能标旧等待确认的大纲候选')
  await appendAgentRunEventV1({
    scope,
    runId: candidate.runId,
    type: 'candidate.staled',
    payload: {
      stepId: candidate.stepId,
      candidateHash: candidate.candidateHash,
      reason: reason.trim().slice(0, 200) || 'superseded',
    },
    assertCommitAuthority: authority?.assertCommitAuthority,
  })
}
