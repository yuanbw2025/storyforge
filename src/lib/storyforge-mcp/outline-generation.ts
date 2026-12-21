import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useOutlineStore } from '../../stores/outline'
import { usePromptStore } from '../../stores/prompt'
import { readAgentEvents } from '../agent/conversations'
import { hashCanonicalValue } from '../agent/run/hash'
import { withOutlineBatchWorkLockV1 } from '../ai/batch-outline-runner'
import { resolveRequestConfig, type ChatResult } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { assertWorkspaceContentRevisionFreshV1, captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { prepareGenerationNode, runGenerationNode } from '../generation/generation-node'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import {
  adoptOutlineGenerationCandidateV1, OUTLINE_BATCH_MEMBER_PAYLOAD_TYPE_V1, OUTLINE_GENERATION_CONVERSATION_PURPOSE, OUTLINE_GENERATION_STARTED_PAYLOAD_TYPE_V1,
  readOutlineGenerationRunStateV1, rejectOutlineGenerationCandidateV1, restoreLatestOutlineGenerationCandidateV1,
  type OutlineGenerationAdoptionIntentV1,
} from '../outline/candidate-lifecycle'
import { assertOutlineRequestTargetsUnwrittenFutureV1 } from '../outline/future-boundary'
import { prepareOutlineGatewayAssemblyV1 } from '../outline/gateway-context'
import { createOutlineGenerationNode, OutlineGenerationSkipError, parseOutlineCandidateItems } from '../outline/generation-node'
import { findGenerationTargetVolume } from '../outline/generation-plan'
import { decodeGenerationOperation, encodeGenerationOperation, outlineGenerationModuleKey } from '../outline/generation-request'
import { createOutlineGenerationTraceV1 } from '../outline/harness'
import { getTopLevelVolumes } from '../outline/selectors'
import { parseAgentEventPayload, type AgentConversation, type OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import { outlineMcpAuthority, readMcpOutlineTree } from './outline'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_work_outline_generation_start']
type Change = McpToolArguments['storyforge_work_outline_generation_change']
type Read = McpToolArguments['storyforge_work_outline_generation_read']
type ActiveRun = { runId: number; controller: AbortController; done: Promise<void> }
const activeRuns = new Map<number, ActiveRun>()
const outdated = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_01e418fb738e3cd2a46e459f', 'The original outline run or its target changed. Review the native result again.')) =>
  new McpActionError('conflict', message)
const fingerprint = (operationId: string) => hashCanonicalValue({ outlineGenerationOperation: operationId })

export type McpOutlineGenerationReview = {
  action: 'start' | Read['part']['kind'] | Change['decision']['kind']
  kind: Start['target']['kind']
  target?: string
  template?: string
  instruction?: string
  prompt?: Start['prompt']
  items?: { title: string; summary: string }[]
}

function targetNode(rows: OutlineNode[], target: Start['target']) {
  if (target.kind === 'volumes') return undefined
  const chapter = target.kind === 'single-chapter'
  const id = chapter ? target.chapterId : target.volumeId
  return rows.find(row => row.id === id && row.type === (chapter ? 'chapter' : 'volume'))
}

async function readStartTarget(owner: Owner, input: Start) {
  const { rows, expectedRevision } = await readMcpOutlineTree(owner)
  if (expectedRevision !== input.expectedRevision) throw outdated()
  const volumes = getTopLevelVolumes(rows)
  const volume = findGenerationTargetVolume(input.target, rows, volumes)
  const node = targetNode(rows, input.target)
  const worldGroupId = volume?.worldGroupId ?? null
  if (input.target.kind !== 'volumes' && (!node || !volume || (node.worldGroupId ?? null) !== worldGroupId)) throw mcpUnavailable()
  await assertOutlineRequestTargetsUnwrittenFutureV1({ scope: owner.scope, worldGroupId, request: input.target })
    .catch(error => { throw outdated(error instanceof Error ? error.message : undefined) })
  return { rows, volumes, node, worldGroupId }
}

export async function prepareMcpOutlineGenerationStart(owner: Owner, input: Start) {
  await flushPendingEditsV1()
  const { node, worldGroupId } = await readStartTarget(owner, input)
  const category = outlineGenerationModuleKey(input.target)
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category, projectId: owner.scope.projectId }).config)) {
    throw outdated(new ProjectCopyText('/source_eeec7cd59f0549aeb8199545', 'Set a model for volume or chapter outlines in StoryForge.'))
  }
  if (!usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const template = usePromptStore.getState().getActive(category)
  const revision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
  const review: McpOutlineGenerationReview = { action: 'start', kind: input.target.kind, target: node?.title,
    template: template?.name, instruction: input.instruction, prompt: input.prompt }
  return { review, revision, promptHash: await hashCanonicalValue(template), category }
}

export type OutlineGenerationStartReview = Awaited<ReturnType<typeof prepareMcpOutlineGenerationStart>>

export async function startMcpOutlineGeneration(owner: Owner, auth: McpAuthorization, input: Start, operationId: string,
  approved: OutlineGenerationStartReview, model: Awaited<ReturnType<typeof captureMcpModel>> | undefined): Promise<McpResult> {
  return withOutlineBatchWorkLockV1(owner.scope, async () => {
    await flushPendingEditsV1()
    const { rows, volumes, worldGroupId } = await readStartTarget(owner, input)
    const { scope } = owner
    const { category, revision } = approved
    const authority = outlineMcpAuthority(auth, await fingerprint(operationId))
    const assertMayDispatch = async () => {
      await authority.assertCommitAuthority()
      await assertMcpModelUnchanged(model)
      if (approved.promptHash !== await hashCanonicalValue(usePromptStore.getState().getActive(category))) throw outdated(new ProjectCopyText('/source_a7af8be2a79f442c5110dc4c', 'The selected outline prompt changed during author review.'))
      await assertWorkspaceContentRevisionFreshV1(revision, { scope, worldGroupId })
        .catch(() => { throw outdated(new ProjectCopyText('/source_da6ee78fd599861d4cacf1ad', 'The project content changed during author review.')) })
    }
    await assertMayDispatch()
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, auth.signal])
    const config = useAIConfigStore.getState().config
    const resolution = resolveRequestConfig(config, { category, projectId: scope.projectId })
    const hint = input.instruction?.trim() ?? ''
    const assembled = await prepareOutlineGatewayAssemblyV1({
      projectId: scope.projectId, scope, worldGroupId, request: input.target, config: resolution.config, signal,
      authorRequest: hint || (category === 'outline.volume' ? getProjectCopy().text('/source_76313b4d9e431306e398b444') : getProjectCopy().text('/source_7509390bf6634aa0d0b5945b')),
    })
    const transport: ChatResult = { beforeModelDispatch: assertMayDispatch }
    const node = createOutlineGenerationNode({
      project: owner.project, work: owner.work, nodes: rows, volumes, request: input.target, hint,
      runOptions: { parameterValues: input.prompt?.parameterValues,
        overrides: { systemPrompt: input.prompt?.systemOverride, userPromptTemplate: input.prompt?.userOverride } },
      transport: { config, result: transport, resolution, signal },
    })
    const prepared = (() => {
      try { return prepareGenerationNode(node, assembled) }
      catch (error) { if (error instanceof OutlineGenerationSkipError) throw outdated(error.message); throw error }
    })()
    const trace = await createOutlineGenerationTraceV1({ projectId: scope.projectId, scope, worldGroupId, request: input.target,
      assembled, contentRevision: revision, authority })
    const runId = trace.durable!.runId
    let finished!: () => void
    const done = new Promise<void>(resolve => { finished = resolve })
    activeRuns.set(scope.workId, { runId, controller, done })
    try {
      const result = await runGenerationNode(node, prepared, { shadowTrace: trace, traceFailureMode: 'throw' })
      signal.throwIfAborted()
      if (result.gate?.status === 'blocked') {
        await trace.terminateRun({ status: 'failed', code: result.gate.issues.map(issue => issue.code).join(',') })
      } else {
        await trace.persistCandidate(result.output)
      }
    } catch (error) {
      if (signal.aborted) {
        const reason = controller.signal.reason
        await trace.terminateRun({ status: 'cancelled', code: 'author_cancelled_outline', operationFingerprint: typeof reason === 'string' ? reason : undefined })
      } else {
        const unknown = transport.requestLifecycle?.phase === 'request-dispatched'
        await trace.terminateRun({ status: 'failed', code: unknown ? 'outline_model_result_unknown' : 'outline_generation_failed' })
        if (error instanceof McpActionError) throw error
      }
    } finally {
      activeRuns.delete(scope.workId)
      finished()
    }
    await assertWorkspaceCommitAuthority(auth)
    return originalStartResult(await requireRun(owner, runId))
  }, outdated)
}

async function requireRun(owner: Owner, runId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const original = await readOutlineGenerationRunStateV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const { snapshot, candidate } = original
  const [binding, ...other] = snapshot.contract.executionBindings ?? []
  const request = decodeGenerationOperation(binding?.stepId ?? null)
  if (!request || encodeGenerationOperation(request) !== binding.stepId || other.length
    || snapshot.contract.version === 3 && snapshot.contract.executionBoundary !== 'formal'
    || binding.skillId !== (outlineGenerationModuleKey(request) === 'outline.volume' ? 'outline.volumes' : 'outline.chapters')
    || candidate && (candidate.batch || candidate.chunked || candidate.operation !== binding.stepId)) throw mcpUnavailable()
  const conversationId = snapshot.run.conversationId
  const channel = (await readOwnedRows<AgentConversation>(owner.scope, 'agentConversations', { owner: 'work' }))
    .find(row => row.id === conversationId && row.purpose === OUTLINE_GENERATION_CONVERSATION_PURPOSE)
  if (!channel || channel.id == null) throw mcpUnavailable()
  const events = await readAgentEvents(channel.id, owner.scope)
  const markers = events.filter(event => event.durableRunId === runId || event.kind === 'confirmation')
    .map(event => ({ event, payload: parseAgentEventPayload<Record<string, unknown> | null>(event, null) }))
    .filter(({ event, payload }) => payload?.runId === runId
      && (event.durableRunId === runId || payload.candidateEventId === candidate?.candidateEventId))
  if (markers.some(({ payload }) => payload?.type === OUTLINE_BATCH_MEMBER_PAYLOAD_TYPE_V1 || payload?.batch || payload?.chunked)) throw mcpUnavailable()
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    ? [event.payload.contentHash] : [])
  return { ...original, request, markers, responses }
}

type Run = Awaited<ReturnType<typeof requireRun>>
function describe(run: Run) {
  const { snapshot, request, candidate, responses, result, step } = run
  const saved = (row: OutlineNode) => ({ id: row.id, title: row.title, kind: row.type, parentId: row.parentId, order: row.order })
  return { runId: snapshot.run.id, request, worldGroupId: snapshot.run.worldGroupId ?? null,
    state: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence, candidateHash: candidate?.candidateHash ?? null,
    decision: step?.confirmation ?? null, responses, receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    saved: Array.isArray(result) ? result.map(saved) : result && typeof result === 'object' ? [saved(result as OutlineNode)] : result }
}

function originalStartResult(run: Run): McpResult {
  const unknown = run.snapshot.events.some(event => event.type === 'run.failed' && event.payload.code === 'outline_model_result_unknown')
  const state = run.snapshot.projection.state
  return { state: state === 'cancelled' ? 'cancelled' : unknown ? 'needs_verification'
    : run.candidate ? 'candidate_ready' : state === 'failed' ? 'failed' : 'needs_verification', result: describe(run),
    ...(unknown && { message: 'The original model request was dispatched and its result is unknown.' }) }
}

export async function getMcpOutlineGeneration(owner: Owner, runId?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const id = runId ?? activeRuns.get(owner.scope.workId)?.runId ?? (await restoreLatestOutlineGenerationCandidateV1(owner.scope))?.runId
  return id == null ? { run: null } : describe(await requireRun(owner, id))
}

export async function readMcpOutlineGenerationPart(owner: Owner, input: Read) {
  const run = await requireRun(owner, input.runId)
  if (run.snapshot.projection.lastSequence !== input.expectedLastSequence) throw outdated()
  const { part } = input
  const target = targetNode((await readMcpOutlineTree(owner)).rows, run.request)?.title
  const review: McpOutlineGenerationReview = { action: part.kind, kind: run.request.kind, target }
  if (part.kind === 'candidate') {
    if (run.candidate?.candidateHash !== part.candidateHash) throw outdated()
    return { review, content: run.candidate.output }
  }
  if (!run.responses.includes(part.artifactHash)) throw mcpUnavailable()
  return { review, content: await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: part.artifactHash }) }
}

export async function prepareMcpOutlineGenerationChange(owner: Owner, input: Change) {
  await flushPendingEditsV1()
  const run = await requireRun(owner, input.runId)
  const { candidate, request, snapshot, step } = run
  const action = input.decision.kind
  if (snapshot.projection.lastSequence !== input.expectedLastSequence) throw outdated()
  const { rows } = await readMcpOutlineTree(owner)
  const target = targetNode(rows, request)
  const review: McpOutlineGenerationReview = { action, kind: request.kind, target: target?.title }
  if (input.decision.kind === 'stop') {
    const active = activeRuns.get(owner.scope.workId)
    if (active?.runId !== input.runId || active.controller.signal.aborted || snapshot.projection.state !== 'running') throw outdated()
    return { review, hash: await hashCanonicalValue(input), run }
  }
  if (!candidate || candidate.candidateHash !== input.decision.candidateHash
    || !['awaiting_confirmation', 'running', 'verifying'].includes(snapshot.projection.state)) throw outdated()
  if (action === 'reject') {
    if (step?.adoptionHash || (step?.status !== 'awaiting_confirmation' && step?.confirmation !== 'adopt')) throw outdated()
    return { review, hash: await hashCanonicalValue(input), run }
  }
  if (step?.status !== 'awaiting_confirmation' && step?.confirmation !== 'adopt') throw outdated()
  if (!step.adoptionHash && candidate.contentRevision) await assertWorkspaceContentRevisionFreshV1(candidate.contentRevision, {
    scope: owner.scope, worldGroupId: candidate.worldGroupId,
  }).catch(() => { throw outdated(new ProjectCopyText('/source_aa081c92fdcef929e435190c', 'The candidate’s original project content has changed.')) })
  const items = parseOutlineCandidateItems(request, candidate.output)
  const single = request.kind === 'single-volume' || request.kind === 'single-chapter'
  if (single && (!target || items.length !== 1)) throw outdated()
  review.items = single ? [{ title: target!.title, summary: items[0].summary }] : items
  let intent: OutlineGenerationAdoptionIntentV1
  if (run.intent) intent = run.intent
  else if (request.kind === 'single-volume' || request.kind === 'single-chapter') {
    intent = { version: 1, kind: request.kind, targetId: target!.id!, summary: items[0].summary, baseSummary: target!.summary }
  } else {
    const siblings = request.kind === 'volumes' ? getTopLevelVolumes(rows)
      : rows.filter(row => row.parentId === request.volumeId && row.type === 'chapter').sort((a, b) => a.order - b.order)
    const fields = { version: 1 as const, items, startingOrder: siblings.length, baseExistingTitles: siblings.map(row => row.title) }
    intent = request.kind === 'volumes' ? { ...fields, kind: 'volumes' }
      : { ...fields, kind: 'chapters', destinationVolumeId: request.volumeId }
  }
  return { review, hash: await hashCanonicalValue({ input, intent }), run, intent }
}

export async function recoverMcpOutlineGeneration(owner: Owner, operationId: string, runId?: number): Promise<McpResult | undefined> {
  const expected = await fingerprint(operationId)
  if (runId == null) {
    const channels = (await readOwnedRows<AgentConversation>(owner.scope, 'agentConversations', { owner: 'work' }))
      .filter(row => row.purpose === OUTLINE_GENERATION_CONVERSATION_PURPOSE && row.id != null)
    for (const channel of channels) {
      const events = await readAgentEvents(channel.id!, owner.scope)
      const marker = events.find(event => {
        const payload = parseAgentEventPayload<Record<string, unknown> | null>(event, null)
        return event.kind === 'task' && payload?.type === OUTLINE_GENERATION_STARTED_PAYLOAD_TYPE_V1
          && payload.operationFingerprint === expected && event.durableRunId === payload.runId
      })
      if (marker?.durableRunId != null) return originalStartResult(await requireRun(owner, marker.durableRunId))
    }
    return undefined
  }
  const run = await requireRun(owner, runId)
  if (run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === expected)) {
    return { state: 'completed', result: describe(run) }
  }
  const confirmation = run.markers.find(({ event, payload }) => event.kind === 'confirmation'
    && payload?.candidateEventId === run.candidate?.candidateEventId && payload?.operationFingerprint === expected)?.payload
  if (confirmation?.decision === 'adopted') {
    const committed = run.snapshot.projection.state === 'completed' && run.snapshot.projection.terminalReceiptHash
    return { state: committed ? 'committed' : 'needs_verification', result: describe(run) }
  }
  if (confirmation?.decision === 'rejected' && run.snapshot.projection.state === 'failed'
    && run.snapshot.events.some(event => event.type === 'run.failed' && ['author_rejected', 'adoption_rejected'].includes(event.payload.code))) {
    return { state: 'completed', result: describe(run) }
  }
  return undefined
}

export async function changeMcpOutlineGeneration(owner: Owner, auth: McpAuthorization, input: Change, operationId: string,
  approvedHash: string): Promise<McpResult> {
  const operationFingerprint = await fingerprint(operationId)
  const authority = outlineMcpAuthority(auth, operationFingerprint)
  const run = async (): Promise<McpResult> => {
    const current = await prepareMcpOutlineGenerationChange(owner, input)
    if (current.hash !== approvedHash) throw outdated()
    await authority.assertCommitAuthority()
    const { candidate } = current.run
    let message: string | undefined
    try {
      if (input.decision.kind === 'stop') {
        const active = activeRuns.get(owner.scope.workId)
        if (!active || active.runId !== input.runId || active.controller.signal.aborted) throw outdated()
        active.controller.abort(operationFingerprint)
        await active.done
      } else if (input.decision.kind === 'reject' && candidate) {
        await rejectOutlineGenerationCandidateV1(candidate, getProjectCopy().text('/source_28f1cb4ab2e8635476657150'), authority)
      } else if (candidate && current.intent) {
        await adoptOutlineGenerationCandidateV1({ candidate, intent: current.intent, authority })
        await useOutlineStore.getState().loadAll(owner.scope)
      }
    } catch (error) {
      if (error instanceof McpActionError) throw error
      message = error instanceof Error ? error.message.slice(0, 300) : undefined
    }
    await authority.assertCommitAuthority()
    const actual = await recoverMcpOutlineGeneration(owner, operationId, input.runId)
    return actual && actual.state !== 'needs_verification' ? actual
      : { state: 'needs_verification', result: actual?.result ?? { runId: input.runId }, message }
  }
  return input.decision.kind === 'stop' ? run() : withOutlineBatchWorkLockV1(owner.scope, run, outdated)
}
