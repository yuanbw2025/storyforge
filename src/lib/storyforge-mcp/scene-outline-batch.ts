import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { readAgentEvents } from '../agent/conversations'
import { buildDetailedOutlineCopilotPatchV1, detailedOutlinePostStateMatchesPatchV1 } from '../agent/detailed-outline-copilot'
import {
  commitDetailedOutlineBatchCandidateV1, DETAILED_OUTLINE_BATCH_ADOPTED_V1, DETAILED_OUTLINE_BATCH_FORMAL_ENTRY_ID_V1,
  DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1, DETAILED_OUTLINE_BATCH_STARTED_V1, detailedOutlineBatchStepIdV1,
  pauseDetailedOutlineBatchRunV1, readLatestDetailedOutlineBatchCandidatesV1, rejectDetailedOutlineBatchCandidateV1,
  verifyDetailedOutlineBatchRunV1, type DetailedOutlineBatchCandidateV1, type DetailedOutlineBatchDecisionProofV1,
} from '../agent/run/detailed-outline-batch-durable'
import { hashDetailedOutlineSourceSummaryV1 } from '../agent/run/detailed-outline-generation-durable'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { batchGenerateDetails, type ReviewedBatchDetailDecision } from '../ai/batch-detail-runner'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { readContextGatewayManifestV3ForAttemptV1 } from '../context-gateway/attempt-evidence'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { adopt } from '../registry/adopt'
import { parseAgentEventPayload, type AgentConversation, type AgentEvent, type DetailedOutline, type OutlineNode } from '../types'
import { normalizeDetailedScenes } from '../types/detailed-outline'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { outlineMcpAuthority, readMcpOutlineTree } from './outline'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_work_scene_outline_batch_start']
type Read = McpToolArguments['storyforge_work_scene_outline_batch_read']
type Change = McpToolArguments['storyforge_work_scene_outline_batch_change']
type Marker = { type?: string; runId?: number; operationFingerprint?: string; targetRevisions?: Record<number, string>;
  outlineNodeId?: number; candidateHash?: string; postStateHash?: string; requestedNodeIds?: number[] }

export type McpSceneOutlineBatchReview = {
  action: 'start' | 'candidate' | 'response' | Change['decision']['kind']
  chapters: { nodeId: number; title: string; hasOutline?: boolean }[]
  candidate?: string
}

type Active = {
  runId?: number
  controller: AbortController
  finished: Promise<void>
  stopAuthority?: ReturnType<typeof outlineMcpAuthority>
  waiting?: { candidate: DetailedOutlineBatchCandidateV1; choose: (decision: ReviewedBatchDetailDecision) => void }
}

const active = new Map<number, Active>()
const category = 'detail.enhance'
const conflict = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_5a3be396a103a1691fcd2121', 'Read the current native scene-outline batch and review its exact chapter.')) => new McpActionError('conflict', message)
const fingerprint = (operationId: string) => hashCanonicalValue({ sceneOutlineBatchOperation: operationId })
const sceneRevision = ({ node, detail }: { node: OutlineNode; detail?: DetailedOutline }) => ({ node, detail: detail ?? null })

async function chapterState(owner: Owner, nodeId: number, transaction?: Transaction) {
  const outlineTable = transaction?.table<OutlineNode, number>(db.outlineNodes.name) ?? db.outlineNodes
  const detailTable = transaction?.table<DetailedOutline, number>(db.detailedOutlines.name) ?? db.detailedOutlines
  const [node, rows] = await Dexie.Promise.all([outlineTable.get(nodeId), detailTable.where('outlineNodeId').equals(nodeId).toArray()])
  const owns = (table: string, row: unknown) => transaction
    ? assertWorkContentRevisionRowInTransactionV1(transaction, owner.scope, table, row, { owner: 'work' })
    : assertRecordInScope(owner.scope, table, row, { owner: 'work' })
  if (node?.type !== 'chapter' || !await owns('outlineNodes', node)) throw mcpUnavailable()
  if (rows.length > 1) throw conflict(new ProjectCopyText('/source_5105330a2e529db6e8503654', 'Verify the duplicate native scene outlines in StoryForge.'))
  const detail = rows[0]
  if (detail && !await owns('detailedOutlines', detail)) throw mcpUnavailable()
  if (detail) normalizeDetailedScenes(detail.scenes)
  return { node, detail }
}

function marker(event: AgentEvent) {
  return parseAgentEventPayload<Marker | null>(event, null) ?? {}
}

async function listNativeRuns(owner: Owner) {
  const channels = (await readOwnedRows<AgentConversation>(owner.scope, 'agentConversations', { owner: 'work' }))
    .filter(row => row.purpose === DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1 && row.id != null)
  if (!channels.length) return { channels, ids: [], pending: [] }
  const rows = await db.agentRuns.where('conversationId').anyOf(channels.map(row => row.id!))
    .filter(row => row.workId === owner.scope.workId && row.projectId === owner.scope.projectId && row.id != null).toArray()
  return { channels, ids: rows.sort((a, b) => b.id! - a.id!).map(row => row.id!),
    pending: rows.filter(row => ['awaiting_confirmation', 'paused', 'recovering'].includes(row.status)).map(row => row.id!) }
}

async function requireRun(owner: Owner, runId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const nodeIds = snapshot.contract.scope.outlineNodeIds ?? []
  const conversation = await db.agentConversations.get(snapshot.run.conversationId ?? 0)
  if (conversation?.purpose !== DETAILED_OUTLINE_BATCH_GENERATION_CONVERSATION_PURPOSE_V1
    || !await assertRecordInScope(owner.scope, 'agentConversations', conversation, { owner: 'work' }) || !nodeIds.length) throw mcpUnavailable()
  if (snapshot.contract.version === 3 && !nodeIds.every(nodeId => snapshot.contract.executionBindings?.some(binding =>
    binding.stepId === detailedOutlineBatchStepIdV1(nodeId) && binding.skillId === 'outline.details'
    && binding.formalEntry?.entryId === DETAILED_OUTLINE_BATCH_FORMAL_ENTRY_ID_V1))) throw mcpUnavailable()
  const events = (await readAgentEvents(conversation.id!, owner.scope)).filter(event => event.durableRunId === runId)
  const start = events.find(event => event.kind === 'task' && marker(event).type === DETAILED_OUTLINE_BATCH_STARTED_V1)
  return { snapshot, nodeIds, events, start: start ? marker(start) : undefined }
}

async function describe(owner: Owner, original: Awaited<ReturnType<typeof requireRun>>) {
  const { snapshot, nodeIds, start } = original
  const [chapters, details] = await Promise.all([
    readOwnedRows<OutlineNode>(owner.scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<DetailedOutline>(owner.scope, 'detailedOutlines', { owner: 'work' }),
  ])
  return { runId: snapshot.run.id, worldGroupId: snapshot.run.worldGroupId ?? null,
    lastSequence: snapshot.projection.lastSequence, state: snapshot.projection.state,
    receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    active: active.get(owner.scope.workId)?.runId === snapshot.run.id,
    originalSelection: start?.requestedNodeIds ?? nodeIds,
    chapters: nodeIds.map(nodeId => {
      const step = snapshot.projection.steps[detailedOutlineBatchStepIdV1(nodeId)]
      const matches = details.filter(row => row.outlineNodeId === nodeId)
      const detail = matches.length === 1 ? matches[0] : undefined
      return { nodeId, title: chapters.find(row => row.id === nodeId)?.title ?? null,
        state: step?.status ?? 'queued', candidateHash: step?.candidateHash ?? null, decision: step?.confirmation ?? null,
        detailId: detail?.id ?? null, sceneCount: detail?.scenes.length ?? 0, detailConflict: matches.length > 1 }
    }) }
}

export async function getMcpSceneOutlineBatch(owner: Owner, runId?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const current = runId ?? active.get(owner.scope.workId)?.runId ?? (await listNativeRuns(owner)).ids[0]
  return current === undefined ? { run: null } : describe(owner, await requireRun(owner, current))
}

async function assertNoPendingChapter(owner: Owner, eligible: readonly number[]) {
  const { pending } = await listNativeRuns(owner)
  for (const id of pending) {
    const { snapshot } = await requireRun(owner, id)
    if (eligible.some(nodeId => snapshot.projection.steps[detailedOutlineBatchStepIdV1(nodeId)]?.status === 'awaiting_confirmation')) {
      throw conflict(new ProjectCopyText('/source_0c26aa4186f8d843ddb337aa', 'Resolve the original pending scene-outline candidate before starting another batch for that chapter.'))
    }
  }
}

export async function prepareMcpSceneOutlineBatchStart(owner: Owner, input: Start) {
  await flushPendingEditsV1()
  if (active.has(owner.scope.workId)) throw conflict(new ProjectCopyText('/source_4cb58b62b003a6eeaaa95784', 'A native scene-outline batch is already active in this work.'))
  const { rows, expectedRevision } = await readMcpOutlineTree(owner)
  if (expectedRevision !== input.expectedRevision) throw conflict(new ProjectCopyText('/source_a36f2cb98eeb8eeb41c63bb6', 'Read the current saved outline revision.'))
  const requested = input.nodeIds == null ? undefined : new Set(input.nodeIds)
  if (input.nodeIds && requested!.size !== input.nodeIds.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_d5d428e459973a7f6784d85c', 'Select each native chapter once.'))
  const selection = rows.filter(row => row.type === 'chapter' && (!requested || requested.has(row.id!))).sort((a, b) => a.order - b.order)
  if (!selection.length || requested && requested.size !== selection.length) throw mcpUnavailable()
  const states = await db.transaction('r', scopeTransactionTables(db.outlineNodes, db.detailedOutlines), () =>
    Dexie.Promise.all(selection.map(chapter => chapterState(owner, chapter.id!))))
  const targetRevisions = Object.fromEntries(await Promise.all(states.map(async state =>
    [state.node.id!, await hashCanonicalValue(sceneRevision(state))])))
  const review: McpSceneOutlineBatchReview = { action: 'start', chapters: states.map(({ node, detail }) =>
    ({ nodeId: node.id!, title: node.title, hasOutline: !!detail?.scenes.length })) }
  const eligible = states.filter(state => !state.detail?.scenes.length).map(state => state.node.id!)
  if (eligible.length) {
    await assertNoPendingChapter(owner, eligible)
    const resolution = resolveRequestConfig(useAIConfigStore.getState().config, { category, projectId: owner.scope.projectId })
    if (!isAIConfigReady(resolution.config)) throw conflict(new ProjectCopyText('/source_6ee6a8143d2db26f4f279440', 'Select a model for scene outlines in StoryForge.'))
  }
  return { review, targetRevisions, eligible, hash: await hashCanonicalValue(targetRevisions),
    chapters: states.map(state => state.node), details: states.flatMap(state => state.detail ? [state.detail] : []) }
}

async function writePatch(owner: Owner, nodeId: number, patch: Partial<DetailedOutline>, transaction?: Transaction) {
  const result = await adopt({ projectId: owner.scope.projectId, scope: owner.scope, target: 'detailedOutlines', mode: 'add',
    data: { outlineNodeId: nodeId, ...patch } }, transaction && { transaction, bindOutlineTransaction: true })
  if (result.written.length !== 1 || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length) {
    throw new ProjectCopyError('/source_337ff090e331fe664fc182fe', 'The exact batch candidate could not be saved through StoryForge’s field registry.')
  }
}

export async function startMcpSceneOutlineBatch(owner: Owner, auth: McpAuthorization, input: Start, operationId: string,
  approvedHash: string, model: Awaited<ReturnType<typeof captureMcpModel>> | undefined): Promise<McpResult> {
  const plan = await prepareMcpSceneOutlineBatchStart(owner, input)
  if (plan.hash !== approvedHash) throw conflict()
  if (!plan.eligible.length) return { state: 'completed', result: { runIds: [], skipped: plan.chapters.map(row => row.id) } }
  const controller = new AbortController()
  const signal = AbortSignal.any([controller.signal, auth.signal])
  const authority = outlineMcpAuthority(auth, await fingerprint(operationId))
  let notify!: (runId: number | undefined) => void
  const ready = new Promise<number | undefined>(resolve => { notify = resolve })
  let finish!: () => void
  const task: Active = { controller, finished: new Promise<void>(resolve => { finish = resolve }) }
  if (active.has(owner.scope.workId)) throw conflict()
  active.set(owner.scope.workId, task)
  let result: Awaited<ReturnType<typeof batchGenerateDetails>> | undefined
  let failure: unknown
  void batchGenerateDetails({
    scope: owner.scope, chapters: plan.chapters, existingDetails: plan.details, signal, authority, targetRevisions: plan.targetRevisions,
    onSave: (nodeId, patch, transaction) => writePatch(owner, nodeId, patch, transaction),
    onPostState: async (nodeId, transaction) => (await chapterState(owner, nodeId, transaction)).detail ?? null,
    onRunCreated: runId => { task.runId = runId },
    assertMayStart: () => assertNoPendingChapter(owner, plan.eligible),
    cancellationAuthority: () => task.stopAuthority,
    assertMayDispatch: async chapter => {
      await authority.assertCommitAuthority()
      await assertMcpModelUnchanged(model)
      if (await hashCanonicalValue(sceneRevision(await chapterState(owner, chapter.id!))) !== plan.targetRevisions[chapter.id!]) throw conflict()
    },
    onCandidate: ({ candidate }) => new Promise(resolve => {
      const choose = (decision: ReviewedBatchDetailDecision | 'pause') => {
        signal.removeEventListener('abort', pause)
        task.waiting = undefined
        resolve(decision)
      }
      const pause = () => choose('pause')
      if (signal.aborted) { pause(); return }
      signal.addEventListener('abort', pause, { once: true })
      task.waiting = { candidate, choose }
      notify(candidate.runId)
    }),
  }).then(value => { result = value }, error => { failure = error }).finally(() => {
    active.delete(owner.scope.workId)
    finish()
    notify(undefined)
  })
  const runId = await ready
  await assertWorkspaceCommitAuthority(auth)
  if (runId != null) return { state: 'candidate_ready', result: await getMcpSceneOutlineBatch(owner, runId) }
  if (failure) throw failure
  const last = result?.runIds[result.runIds.length - 1]
  return { state: result?.cancelled ? 'cancelled' : result?.failed ? 'needs_verification' : 'completed',
    result: last == null ? result : { ...result, run: await getMcpSceneOutlineBatch(owner, last) } }
}

async function originalCandidate(owner: Owner, runId: number, nodeId: number, hash: string) {
  const candidates = await readLatestDetailedOutlineBatchCandidatesV1({ scope: owner.scope, runId, recover: false, includeSucceeded: true, includeRejected: true })
  const original = candidates.find(candidate => candidate.outlineNodeId === nodeId && candidate.durable.candidateHash === hash)
  if (!original || await hashCanonicalValue(original.output) !== original.outputHash) throw mcpUnavailable()
  return original
}

export async function readMcpSceneOutlineBatchPart(owner: Owner, input: Read) {
  const original = await requireRun(owner, input.runId)
  if (!original.nodeIds.includes(input.nodeId)) throw mcpUnavailable()
  if (original.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict()
  const { node } = await chapterState(owner, input.nodeId)
  const review: McpSceneOutlineBatchReview = { action: input.part.kind, chapters: [{ nodeId: input.nodeId, title: node.title }] }
  if (input.part.kind === 'candidate') {
    const candidate = await originalCandidate(owner, input.runId, input.nodeId, input.part.candidateHash)
    return { review, content: candidate.output }
  }
  const stepId = detailedOutlineBatchStepIdV1(input.nodeId)
  const attempt = original.snapshot.projection.steps[stepId]?.attempt
  if (!attempt) throw mcpUnavailable()
  const { snapshot, manifest } = await readContextGatewayManifestV3ForAttemptV1({ scope: owner.scope, runId: input.runId, stepId, attempt })
    .catch(() => { throw mcpUnavailable() })
  if (snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict()
  const response = manifest.artifacts.find(item => item.role === 'raw-response')
  if (!response) throw mcpUnavailable()
  const content = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: response.contentHash })
  const outputHash = await hashCanonicalValue(content)
  if (!snapshot.events.some(event => event.type === 'model.responded' && event.payload.stepId === stepId
    && event.payload.attempt === attempt && event.payload.outputHash === outputHash)) throw mcpUnavailable()
  return { review, content }
}

export async function prepareMcpSceneOutlineBatchChange(owner: Owner, input: Change) {
  const original = await requireRun(owner, input.runId)
  if (original.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict()
  const { decision } = input
  if (decision.kind === 'stop') {
    if (active.get(owner.scope.workId)?.runId !== input.runId) throw conflict(new ProjectCopyText('/source_eec59ccb629859480e68b681', 'This window is not executing that native scene-outline batch.'))
    const view = await describe(owner, original)
    const review: McpSceneOutlineBatchReview = { action: 'stop', chapters: view.chapters.map(({ nodeId, title }) => ({ nodeId, title: title ?? '' })) }
    return { original, review }
  }
  const candidate = await originalCandidate(owner, input.runId, decision.nodeId, decision.candidateHash)
  if (original.snapshot.projection.steps[candidate.stepId]?.status !== 'awaiting_confirmation') throw conflict()
  const { node } = await chapterState(owner, decision.nodeId)
  const review: McpSceneOutlineBatchReview = { action: decision.kind, chapters: [{ nodeId: decision.nodeId, title: node.title }], candidate: candidate.output }
  return { original, candidate, review }
}

export async function recoverMcpSceneOutlineBatch(owner: Owner, operationId: string, runId?: number): Promise<McpResult | undefined> {
  const expected = await fingerprint(operationId)
  if (runId == null) {
    const { channels } = await listNativeRuns(owner)
    const runIds: number[] = []
    for (const channel of channels) {
      const starts = (await readAgentEvents(channel.id!, owner.scope)).filter(event => event.kind === 'task' && event.durableRunId
        && marker(event).type === DETAILED_OUTLINE_BATCH_STARTED_V1 && marker(event).operationFingerprint === expected)
      runIds.push(...starts.map(event => event.durableRunId!))
    }
    let latest: Awaited<ReturnType<typeof describe>> | undefined
    for (const id of runIds.sort((first, second) => first - second)) {
      latest = await describe(owner, await requireRun(owner, id))
      if (latest.chapters.some(chapter => chapter.candidateHash)) return { state: 'candidate_ready', result: latest }
    }
    return latest && { state: latest.state === 'cancelled' ? 'cancelled' : latest.state === 'completed' ? 'completed' : 'needs_verification', result: latest }
  }
  const original = await requireRun(owner, runId)
  const adopted = original.events.map(marker).find(payload => payload.type === DETAILED_OUTLINE_BATCH_ADOPTED_V1
    && payload.operationFingerprint === expected)
  const result = { ...await describe(owner, original), path: workPath(owner, 'detailed-outline') }
  if (adopted?.outlineNodeId && adopted.candidateHash && adopted.postStateHash) {
    const stepId = detailedOutlineBatchStepIdV1(adopted.outlineNodeId)
    const adoptionHash = await hashCanonicalValue({ candidateHash: adopted.candidateHash, postStateHash: adopted.postStateHash })
    if (original.snapshot.events.some(event => event.type === 'adoption.committed' && event.payload.stepId === stepId
      && event.payload.candidateHash === adopted.candidateHash && event.payload.adoptionHash === adoptionHash)) {
      return { state: 'committed', result: { ...result, adoptedNodeId: adopted.outlineNodeId, postStateHash: adopted.postStateHash } }
    }
  }
  if (original.snapshot.events.some(event => (event.type === 'run.cancelled' || event.type === 'run.paused') && event.payload.operationFingerprint === expected)) {
    return { state: 'completed', result }
  }
  return undefined
}

async function finishRecoveredCandidate(owner: Owner, auth: McpAuthorization, candidate: DetailedOutlineBatchCandidateV1,
  proof: DetailedOutlineBatchDecisionProofV1,
) {
  const { node, detail } = await chapterState(owner, candidate.outlineNodeId)
  const [characters, foreshadows] = await Promise.all(['characters', 'foreshadows'].map(table =>
    readOwnedRows<{ id: number }>(owner.scope, table, { owner: 'work' })))
  const patch = buildDetailedOutlineCopilotPatchV1({ raw: candidate.output, operation: candidate.operation,
    currentScenes: detail?.scenes ?? [], chapterSummary: node.summary ?? '',
    validCharacterIds: new Set(characters.map(row => row.id)), validForeshadowIds: new Set(foreshadows.map(row => row.id)) })
  let snapshot = await commitDetailedOutlineBatchCandidateV1({ scope: owner.scope, runId: candidate.runId, candidate,
    output: candidate.output, proof, currentSourceSummaryHash: () => hashDetailedOutlineSourceSummaryV1(node.summary ?? ''),
    adopt: transaction => writePatch(owner, node.id!, patch, transaction),
    postState: async transaction => (await chapterState(owner, node.id!, transaction)).detail,
    postStateMatches: row => detailedOutlinePostStateMatchesPatchV1(row, node.id!, patch),
  })
  const ids = snapshot.contract.scope.outlineNodeIds ?? []
  if (ids.every(id => snapshot.projection.steps[detailedOutlineBatchStepIdV1(id)]?.status === 'succeeded')) {
    const candidates = await readLatestDetailedOutlineBatchCandidatesV1({ scope: owner.scope, runId: snapshot.run.id, includeSucceeded: true, recover: false })
    const postStates = await Promise.all(ids.map(async id => (await chapterState(owner, id)).detail))
    await assertWorkspaceCommitAuthority(auth)
    snapshot = (await verifyDetailedOutlineBatchRunV1({ scope: owner.scope, runId: snapshot.run.id, candidates, postStates })).snapshot
  } else {
    await pauseDetailedOutlineBatchRunV1({ scope: owner.scope, snapshot, reason: getProjectCopy().text('/source_3d1a6f3e28c7d1ba39df8e60') })
  }
}

export async function changeMcpSceneOutlineBatch(owner: Owner, auth: McpAuthorization, input: Change, operationId: string): Promise<McpResult> {
  const { original, candidate } = await prepareMcpSceneOutlineBatchChange(owner, input)
  const authority = outlineMcpAuthority(auth, await fingerprint(operationId))
  const gate = candidate ? original.start?.targetRevisions?.[candidate.outlineNodeId] : undefined
  const approved = candidate && input.decision.kind === 'adopt'
    ? await chapterState(owner, candidate.outlineNodeId) : undefined
  if (approved?.detail?.scenes.length) throw conflict(new ProjectCopyText('/source_503f6035f1836e6acc01e11a', 'The chapter already has saved scenes. Review them in StoryForge before generating again.'))
  const expected = approved ? await hashCanonicalValue(sceneRevision(approved)) : undefined
  if (gate && expected && gate !== expected) throw conflict(new ProjectCopyText('/source_7d09681d631959d9f27103d8', 'The exact chapter or its scene outline changed after generation began.'))
  const proof: DetailedOutlineBatchDecisionProofV1 = { ...authority, expectedLastSequence: input.expectedLastSequence,
    assertBeforeAdoption: approved && candidate ? async transaction => {
      const current = await chapterState(owner, candidate.outlineNodeId, transaction)
      if (hashCanonicalValueInTransactionV1(sceneRevision(current)) !== expected) throw conflict()
    } : undefined }
  await authority.assertCommitAuthority()
  const running = active.get(owner.scope.workId)
  if (running?.runId === input.runId) {
    const pending = running.waiting
    if (input.decision.kind === 'stop' && !pending) {
      running.stopAuthority = authority
      running.controller.abort()
      await running.finished
    } else {
      if (!pending || candidate && pending.candidate.durable.candidateHash !== candidate.durable.candidateHash) throw conflict()
      const kind = input.decision.kind === 'stop' ? 'pause' : input.decision.kind
      await new Promise<void>((resolve, reject) => pending.choose({ kind, proof, settle: (_snapshot, error) =>
        error === undefined ? resolve() : reject(error) }))
    }
  } else if (candidate && input.decision.kind === 'adopt') {
    await finishRecoveredCandidate(owner, auth, candidate, proof)
  } else if (candidate && input.decision.kind === 'reject') {
    await rejectDetailedOutlineBatchCandidateV1({ scope: owner.scope, runId: input.runId, candidate, proof })
  } else {
    throw conflict()
  }
  await authority.assertCommitAuthority()
  const result = await recoverMcpSceneOutlineBatch(owner, operationId, input.runId)
  if (!result) throw new ProjectCopyError('/source_29ccaabece4a92e834be05a5', 'The native batch decision could not be recovered.')
  if (input.decision.kind === 'adopt') await useDetailedOutlineStore.getState().loadAll(owner.scope)
  return result
}
