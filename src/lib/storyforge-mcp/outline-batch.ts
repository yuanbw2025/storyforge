import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { usePromptStore } from '../../stores/prompt'
import { useOutlineStore } from '../../stores/outline'
import { readAgentEvents } from '../agent/conversations'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { activeOutlineBatchV1, runBatchOutlineGeneration, stopOutlineBatchV1, withOutlineBatchWorkLockV1 } from '../ai/batch-outline-runner'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { parseChapterOutlineOutput } from '../ai/parse-outline-output'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import {
  adoptOutlineGenerationCandidateV1, beginOutlineGenerationBatchAdoptionV1, listOutlineBatchMembersV1,
  readOutlineGenerationRunStateV1, rejectOutlineGenerationCandidateV1, type OutlineGenerationAuthorityV1,
  type OutlineGenerationAdoptionIntentV1,
} from '../outline/candidate-lifecycle'
import { prepareOutlineGatewayAssemblyV1 } from '../outline/gateway-context'
import { encodeGenerationOperation } from '../outline/generation-request'
import { getTopLevelVolumes } from '../outline/selectors'
import { parseAgentEventPayload } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { outlineMcpAuthority, readMcpOutlineTree } from './outline'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_work_outline_batch_start']
type Read = McpToolArguments['storyforge_work_outline_batch_read']
type Change = McpToolArguments['storyforge_work_outline_batch_change']
type Model = Awaited<ReturnType<typeof captureMcpModel>>
const modelCategory = 'outline.chapter'
const outdated = () => new McpActionError('conflict', new ProjectCopyText('/source_f482a18da68f79c322bba9a5', 'The native outline or batch changed. Review its current state again.'))
export const mcpOutlineBatchId = (operationId: string) => 'outline-batch-' + operationId
const fingerprint = (operationId: string) => hashCanonicalValue({ outlineBatchOperation: operationId })

export type McpOutlineBatchReview = {
  action: 'start' | 'candidate' | 'response' | Change['decision']
  batchGroupId?: string
  volumes: { volumeId: number; title: string; chapterCount?: number; chapters?: { title: string; summary: string }[] }[]
  instruction?: string
  template?: string
  prompt?: Start['prompt']
}

async function readBatch(owner: Owner, batchGroupId?: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const active = activeOutlineBatchV1(owner.scope)
  const members = await listOutlineBatchMembersV1(owner.scope, batchGroupId)
  const group = batchGroupId ?? active ?? members[0]?.batch.batchGroupId
  if (!group) return undefined
  const selected = members.filter(member => member.batch.batchGroupId === group).sort((a, b) => a.batch.batchIndex - b.batch.batchIndex)
  if (!selected.length && active !== group) throw mcpUnavailable()
  if (new Set(selected.map(member => member.batch.batchIndex)).size !== selected.length) throw outdated()
  const runs = await Promise.all(selected.map(async member => {
    const original = await readOutlineGenerationRunStateV1(owner.scope, member.runId)
    const operation = encodeGenerationOperation({ kind: 'chapters', volumeId: member.volumeId })
    const boundRun = original.snapshot.contract.executionBindings?.some(binding => binding.stepId === operation && binding.skillId === 'outline.chapters')
    const provenCandidate = original.candidate?.operation === operation && original.candidate.batch?.batchGroupId === group
    if (original.candidate ? !provenCandidate : !boundRun) throw mcpUnavailable()
    const responses = original.snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
      ? [event.payload.contentHash] : [])
    return { ...member, ...original, responses }
  }))
  const expectedRevision = await hashCanonicalValue({ group, runs: runs.map(({ runId, snapshot }) => [runId, snapshot.projection.lastSequence]) })
  return { batchGroupId: group, totalVolumes: selected[0]?.batch.batchTotal, runs, active: active === group, expectedRevision }
}

type Batch = NonNullable<Awaited<ReturnType<typeof readBatch>>>
type BatchRun = Batch['runs'][number]
type AdoptionEntry = Pick<Parameters<typeof adoptOutlineGenerationCandidateV1>[0], 'candidate' | 'intent'>
function describe(batch: Batch) {
  return { batchGroupId: batch.batchGroupId, expectedRevision: batch.expectedRevision, totalVolumes: batch.totalVolumes, running: batch.active,
    volumes: batch.runs.map(({ runId, volumeId, batch, candidate, snapshot, step, responses, result }) => ({
      runId, volumeId, index: batch.batchIndex, state: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence,
      candidateHash: candidate?.candidateHash ?? null, decision: step?.confirmation ?? null, responses,
      receiptHash: snapshot.projection.terminalReceiptHash ?? null,
      saved: Array.isArray(result) ? result.map(({ id, title, parentId, order }) => ({ id, title, parentId, order })) : result === null ? null : undefined,
    })) }
}

export async function describeMcpOutlineBatch(owner: Owner, batchGroupId?: string) {
  const batch = await readBatch(owner, batchGroupId)
  return batch ? describe(batch) : { batch: null }
}

function mayReview(run: BatchRun, action: 'adopt' | 'reject') {
  if (!run.candidate || !run.step || ['completed', 'failed', 'cancelled', 'recovery_required'].includes(run.snapshot.projection.state)) return false
  return run.step.status === 'awaiting_confirmation' || (run.step.confirmation === 'adopt' && Boolean(run.intent)
    && (action === 'adopt' || !run.step.adoptionHash))
}

async function readStartOutline(owner: Owner, input: Start) {
  const tree = await readMcpOutlineTree(owner)
  if (input.expectedRevision !== tree.expectedRevision) throw outdated()
  const volumes = getTopLevelVolumes(tree.rows).filter(volume => !input.volumeIds || input.volumeIds.includes(volume.id!))
  if (input.volumeIds && volumes.length !== input.volumeIds.length) throw mcpUnavailable()
  if (!volumes.length) throw new McpActionError('conflict', new ProjectCopyText('/source_4f874363305bfce321503a67', 'Create a volume before starting a chapter outline.'))
  return { ...tree, volumes }
}

export async function prepareMcpOutlineBatchStart(owner: Owner, input: Start) {
  const { volumes } = await readStartOutline(owner, input)
  const previous = await readBatch(owner)
  if (previous?.active || previous?.runs.some(run => mayReview(run, 'adopt'))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_285a1bd4e0c3afbfc940712f', 'Finish or reject the original outline batch before starting another.'))
  }
  const { config } = resolveRequestConfig(useAIConfigStore.getState().config, { category: modelCategory, projectId: owner.scope.projectId })
  if (!isAIConfigReady(config)) throw new McpActionError('conflict', new ProjectCopyText('/source_6918b9e6fca5c202a9a97b2f', 'Set a model for chapter outlines in StoryForge.'))
  if (!usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const template = usePromptStore.getState().getActive(modelCategory)
  const review: McpOutlineBatchReview = { action: 'start', volumes: volumes.map(volume => ({ volumeId: volume.id!, title: volume.title })),
    instruction: input.instruction, template: template.name, prompt: input.prompt }
  return { review, modelCategory, promptHash: await hashCanonicalValue(template) }
}

export type OutlineBatchStartReview = Awaited<ReturnType<typeof prepareMcpOutlineBatchStart>>

export async function startMcpOutlineBatch(owner: Owner, auth: McpAuthorization, input: Start, prepared: OutlineBatchStartReview,
  model: Model | undefined, batchGroupId: string): Promise<McpResult> {
  const current = await prepareMcpOutlineBatchStart(owner, input)
  if (current.promptHash !== prepared.promptHash) throw outdated()
  const tree = await readStartOutline(owner, input)
  const runAuthority = outlineMcpAuthority(auth)
  const assertMayDispatch = async () => {
    await runAuthority.assertCommitAuthority()
    await assertMcpModelUnchanged(model)
    if (await hashCanonicalValue(usePromptStore.getState().getActive(modelCategory)) !== prepared.promptHash) throw outdated()
  }
  const hint = input.instruction?.trim()
  const original = await runBatchOutlineGeneration({ project: owner.project, work: owner.work, scope: owner.scope, batchGroupId,
    nodes: tree.rows, volumes: tree.volumes, userHint: hint, signal: auth.signal, authority: runAuthority, assertMayDispatch,
    runOptions: { parameterValues: input.prompt?.parameterValues,
      overrides: { systemPrompt: input.prompt?.systemOverride, userPromptTemplate: input.prompt?.userOverride } },
    assembleContext: async ({ volume, priorOutlineCandidateText, signal }) => prepareOutlineGatewayAssemblyV1({
      projectId: owner.scope.projectId, scope: owner.scope, worldGroupId: volume.worldGroupId ?? null,
      request: { kind: 'chapters', volumeId: volume.id! }, authorRequest: hint || getProjectCopy().text('/source_7b1d80550fff885ad355fc2b'),
      config: useAIConfigStore.getState().config, priorOutlineCandidateText, signal,
    }),
  })
  if (original.cancelled && !auth.signal.aborted) {
    for (const candidate of original.candidatesByVolume.values()) {
      await rejectOutlineGenerationCandidateV1(candidate, getProjectCopy().text('/source_0b25deb8113f92005682b465'), runAuthority)
    }
  }
  await runAuthority.assertCommitAuthority()
  const batch = await readBatch(owner, batchGroupId).catch(() => undefined)
  return { state: original.cancelled ? 'cancelled' : original.candidatesByVolume.size ? 'candidate_ready' : 'failed',
    result: { ...(batch ? describe(batch) : { batchGroupId }), failures: original.failures } }
}

async function requireBatch(owner: Owner, group: string) {
  const original = await readBatch(owner, group)
  if (!original) throw mcpUnavailable()
  return original
}

export async function readMcpOutlineBatchPart(owner: Owner, input: Read) {
  const batch = await requireBatch(owner, input.batchGroupId)
  const run = batch.runs.find(run => run.runId === input.runId)
  if (!run) throw mcpUnavailable()
  if (run.snapshot.projection.lastSequence !== input.expectedLastSequence) throw outdated()
  const { part } = input
  const volume = (await readMcpOutlineTree(owner)).rows.find(row => row.id === run.volumeId)
  const review: McpOutlineBatchReview = { action: part.kind, batchGroupId: input.batchGroupId,
    volumes: [{ volumeId: run.volumeId, title: volume?.title ?? '' }] }
  if (part.kind === 'candidate') {
    if (!run.candidate || run.candidate.candidateHash !== part.candidateHash) throw outdated()
    return { review, content: run.candidate.output }
  }
  if (!run.responses.includes(part.artifactHash)) throw mcpUnavailable()
  const content = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response',
    contentHash: part.artifactHash })
  return { review, content }
}

export async function prepareMcpOutlineBatchChange(owner: Owner, input: Change) {
  const batch = await requireBatch(owner, input.batchGroupId)
  if (input.expectedRevision !== batch.expectedRevision || batch.active !== (input.decision === 'stop')) throw outdated()
  const { rows, expectedRevision } = await readMcpOutlineTree(owner)
  const { decision } = input
  const selected = decision === 'stop' ? batch.runs : batch.runs.filter(run => mayReview(run, decision))
  if (!selected.length && decision !== 'stop') throw outdated()
  const volumes = selected.map(({ volumeId, candidate, intent }) => {
    const volume = rows.find(row => row.type === 'volume' && row.id === volumeId)
    if (!volume && input.decision === 'adopt') throw outdated()
    const chapters = input.decision === 'adopt' && candidate ? intent?.kind === 'chapters' ? intent.items : parseChapterOutlineOutput(candidate.output) : undefined
    return { volumeId, title: volume?.title ?? '', chapterCount: chapters?.length, chapters }
  })
  const review: McpOutlineBatchReview = { action: input.decision, batchGroupId: batch.batchGroupId, volumes }
  const reviewHash = await hashCanonicalValue({ group: batch.batchGroupId, revision: batch.expectedRevision, outlineRevision: expectedRevision, decision })
  return { batch, selected, rows, review, reviewHash }
}

export type OutlineBatchChangeReview = Awaited<ReturnType<typeof prepareMcpOutlineBatchChange>>
export type OutlineBatchRecovery = { batchGroupId: string; decision?: Change['decision']; runIds?: number[] }

export async function recoverMcpOutlineBatch(owner: Owner, operationId: string, recovery: OutlineBatchRecovery, executing: boolean): Promise<McpResult | undefined> {
  const batch = await readBatch(owner, recovery.batchGroupId).catch(() => undefined)
  if (!batch) return undefined
  const result = describe(batch)
  if (executing) return { state: 'running', result }
  if (!recovery.decision) {
    if (batch.active) return { state: 'running', result }
    const ready = batch.runs.some(run => Boolean(run.candidate))
    const cancelled = batch.runs.some(run => run.snapshot.projection.state === 'cancelled')
    const terminal = batch.runs.length === batch.totalVolumes && batch.runs.every(run =>
      ['completed', 'failed'].includes(run.snapshot.projection.state))
    return { state: cancelled ? 'cancelled' : ready ? 'candidate_ready' : terminal ? 'failed' : 'needs_verification', result }
  }
  if (recovery.decision === 'stop') {
    const expected = await fingerprint(operationId)
    return batch.runs.some(run => run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === expected))
      ? { state: 'completed', result: { batchGroupId: batch.batchGroupId, requested: 'stop' } } : undefined
  }
  if (!recovery.runIds?.length) return undefined
  const selected = batch.runs.filter(run => recovery.runIds!.includes(run.runId))
  if (selected.length !== recovery.runIds.length || selected.some(run => !run.candidate)) return undefined
  const expected = await fingerprint(operationId)
  const eventMatches = (events: Awaited<ReturnType<typeof readAgentEvents>>, predicate: (payload: Record<string, unknown>) => boolean) =>
    events.some(event => { const payload = parseAgentEventPayload<Record<string, unknown>>(event, {})
      return event.kind === 'confirmation' && payload.operationFingerprint === expected && predicate(payload) })
  if (recovery.decision === 'adopt') {
    const events = await readAgentEvents(selected[0].candidate!.conversationId, owner.scope)
    const runs = selected.map(({ runId, candidate }) => ({ runId, candidateHash: candidate!.candidateHash }))
    if (!eventMatches(events, payload => payload.type === 'outline-batch-adoption-review'
      && payload.batchGroupId === batch.batchGroupId && canonicalStringify(payload.runs) === canonicalStringify(runs))) return undefined
    return { state: selected.every(run => run.snapshot.projection.state === 'completed') ? 'committed' : 'needs_verification', result }
  }
  const matches = await Promise.all(selected.map(async ({ candidate, runId, snapshot }) =>
    snapshot.projection.state === 'failed'
    && snapshot.events.some(event => event.type === 'run.failed' && ['author_rejected', 'adoption_rejected'].includes(event.payload.code))
    && eventMatches(await readAgentEvents(candidate!.conversationId, owner.scope),
      payload => payload.decision === 'rejected' && payload.runId === runId && payload.candidateEventId === candidate!.candidateEventId)))
  return matches.some(Boolean) ? { state: matches.every(Boolean) ? 'completed' : 'needs_verification', result } : undefined
}

export async function changeMcpOutlineBatch(owner: Owner, auth: McpAuthorization, input: Change, operationId: string,
  prepared: OutlineBatchChangeReview): Promise<McpResult> {
  if (input.decision === 'stop') {
    await assertWorkspaceCommitAuthority(auth)
    const stopFingerprint = await fingerprint(operationId)
    await assertWorkspaceCommitAuthority(auth)
    if (!stopOutlineBatchV1(owner.scope, input.batchGroupId, stopFingerprint)) throw outdated()
    return { state: 'completed', result: { batchGroupId: input.batchGroupId, requested: 'stop' } }
  }
  return withOutlineBatchWorkLockV1(owner.scope, () => settleMcpOutlineBatch(owner, auth, input, operationId, prepared), outdated)
}

async function applyOutlineBatchEntry(owner: Owner, entry: AdoptionEntry, authority: OutlineGenerationAuthorityV1) {
  try { await adoptOutlineGenerationCandidateV1({ ...entry, authority }) }
  catch (error) {
    await authority.assertCommitAuthority()
    const current = await readOutlineGenerationRunStateV1(owner.scope, entry.candidate.runId)
    if (current.candidate?.candidateHash !== entry.candidate.candidateHash
      || current.step?.confirmation !== 'adopt' || canonicalStringify(current.intent) !== canonicalStringify(entry.intent)) throw error
    if (current.snapshot.projection.state === 'completed' && current.snapshot.projection.terminalReceiptHash && current.result != null) return
    // A browser transaction may report that it ended while closing the native
    // write. The original author intent and the native CAS own any local retry.
    if (!(error instanceof Error) || !['PrematureCommitError', 'TransactionInactiveError'].includes(error.name)) throw error
    await adoptOutlineGenerationCandidateV1({ ...entry, authority })
  }
}

async function settleMcpOutlineBatch(owner: Owner, auth: McpAuthorization, input: Change, operationId: string,
  prepared: OutlineBatchChangeReview): Promise<McpResult> {
  const current = await prepareMcpOutlineBatchChange(owner, input)
  if (current.reviewHash !== prepared.reviewHash) throw outdated()
  const runIds = current.selected.map(run => run.runId)
  if (runIds.some((id, index) => id !== prepared.selected[index]?.runId) || runIds.length !== prepared.selected.length) throw outdated()
  const runAuthority = outlineMcpAuthority(auth, await fingerprint(operationId))
  const recovery = { batchGroupId: input.batchGroupId, decision: input.decision, runIds }
  let message: string | undefined
  if (input.decision === 'adopt') {
    const entries = current.selected.map(run => {
      const existing = current.rows.filter(row => row.parentId === run.volumeId && row.type === 'chapter').sort((a, b) => a.order - b.order)
      const intent: OutlineGenerationAdoptionIntentV1 = run.intent ?? { version: 1, kind: 'chapters', destinationVolumeId: run.volumeId,
        items: parseChapterOutlineOutput(run.candidate!.output), startingOrder: existing.length, baseExistingTitles: existing.map(row => row.title) }
      return { candidate: run.candidate!, intent }
    })
    try { await beginOutlineGenerationBatchAdoptionV1(entries, runAuthority) }
    catch (error) {
      await runAuthority.assertCommitAuthority()
      const recorded = await recoverMcpOutlineBatch(owner, operationId, recovery, false)
      if (!recorded) throw new McpActionError('conflict', error instanceof Error ? error.message : outdated().message)
      if (recorded.state === 'committed') return recorded
    }
    for (const entry of entries) {
      try { await applyOutlineBatchEntry(owner, entry, runAuthority) }
      catch (error) { message = error instanceof Error ? error.message.slice(0, 300) : getProjectCopy().text('/source_8c84e62f4ce616827b4a71c8'); break }
    }
    await useOutlineStore.getState().loadAll(owner.scope)
  } else {
    for (const run of current.selected) {
      try { await rejectOutlineGenerationCandidateV1(run.candidate!, getProjectCopy().text('/source_ee3e80f68414ead21e00541c'), runAuthority) }
      catch (error) { message = error instanceof Error ? error.message.slice(0, 300) : getProjectCopy().text('/source_8695aea66b5ac8593a1b1b87'); break }
    }
  }
  const actual = await recoverMcpOutlineBatch(owner, operationId, recovery, false)
  return actual ? { ...actual, ...(actual.state === 'needs_verification' && message && { message }) }
    : { state: 'needs_verification', message, result: { batchGroupId: current.batch.batchGroupId, path: workPath(owner, 'outline') } }
}
