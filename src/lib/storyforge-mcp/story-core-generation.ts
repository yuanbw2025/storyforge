import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { readStoryCoreTextWitnessV1 } from '../../stores/worldview'
import { appendAgentEvent, getOrCreateAgentConversation, readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan } from '../agent/orchestrator'
import { readAgentRunV1 } from '../agent/run/event-store'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1 } from '../agent/run/master-adoption'
import { findResumableMasterAgentRunV1, restoreMasterAgentCandidatesV1, runDurableMasterAgentPlanV1 } from '../agent/run/master-durable'
import { formatStoryCoreGenerationRequestV1, parseStoryCoreCandidateDraft, resolveStoryCoreFieldV1 } from '../agent/story-core-copilot'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { parseAgentEventPayload, type WorldGroup } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpOriginalAppendOwner } from './original-import'
import { readMcpStoryCoreField } from './story-core'

const SKILL = 'world-origin.story-core' as const
const CONVERSATION = 'master-authoring'
export const STORY_CORE_MCP_MODEL = AGENT_ROLE_CATEGORIES['world-origin'] + '.story-core'
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_story_core_generate']
type Read = McpToolArguments['storyforge_story_core_candidate_read']
type Revise = McpToolArguments['storyforge_story_core_candidate_revise']
type Decide = McpToolArguments['storyforge_story_core_candidate_decide']

async function storyGroup(owner: Owner, requested?: number) {
  assertMcpOriginalAppendOwner(owner)
  const groups = owner.project.enableMultiWorld
    ? (await readOwnedRows<WorldGroup>(owner.scope, 'worldGroups', { owner: 'world' })).map(({ id, name }) => ({ id, name })) : []
  const group = requested === undefined ? undefined : groups.find(group => group.id === requested)
  if (requested !== undefined && !group) throw mcpUnavailable()
  return { groups, group, requiresGroup: !!owner.project.enableMultiWorld && !group }
}

export async function getMcpStoryCoreSource(owner: Owner, requested?: number) {
  const { groups, group, requiresGroup } = await storyGroup(owner, requested)
  if (requiresGroup) return { groups, requiresGroup, sourceHash: null, pendingRunId: null }
  const worldGroupId = group?.id ?? null
  const revision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
  const conversation = await readActiveAgentConversationV1(owner.scope, CONVERSATION, worldGroupId)
  const events = conversation?.id == null ? [] : await readAgentEvents(conversation.id, owner.scope)
  const decisions = new Set(events.flatMap(event => {
    if (event.kind !== 'confirmation') return []
    const { candidateEventId } = parseAgentEventPayload<{ candidateEventId?: number }>(event, {})
    return candidateEventId === undefined ? [] : [candidateEventId]
  }))
  const pending = [...events].reverse().find(event => event.kind === 'candidate' && event.id != null
    && event.durableRunId != null && !decisions.has(event.id))
  const pendingStory = pending && parseAgentEventPayload<{ skillId?: string }>(pending, {}).skillId === SKILL
  return { groups, group, requiresGroup, sourceHash: revision.vectorHash,
    pendingRunId: pendingStory ? pending.durableRunId ?? null : null, pendingOtherCandidate: !!pending && !pendingStory }
}

export async function previewMcpStoryCoreGeneration(owner: Owner, input: Generate) {
  const current = await readMcpStoryCoreField(owner, input)
  const source = await getMcpStoryCoreSource(owner, input.worldGroupId)
  if (source.requiresGroup) throw new McpActionError('invalid_input', 'Choose the World group for this native story generation.')
  if (source.sourceHash !== input.sourceHash) throw new McpActionError('conflict', 'Read the saved native story source revision.')
  if (source.pendingRunId || source.pendingOtherCandidate) throw new McpActionError('conflict', 'Resolve the existing native author candidate first.')
  const resolution = resolveRequestConfig(useAIConfigStore.getState().config, { category: STORY_CORE_MCP_MODEL })
  if (!isAIConfigReady(resolution.config)) throw new McpActionError('conflict', 'Set a model for story core in StoryForge.')
  return { ...current, source }
}

export async function generateMcpStoryCore(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  const before = await previewMcpStoryCoreGeneration(owner, input)
  const scope = owner.scope
  const worldGroupId = before.source.group?.id ?? null
  return withSavedMasterCopilotV1(scope, worldGroupId, async () => {
    const assertMayDispatch = async () => {
      await previewMcpStoryCoreGeneration(await readAuthorizedWorkspace(auth), input)
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    }
    await assertMayDispatch()
    const request = formatStoryCoreGenerationRequestV1({ field: before.field, mode: input.mode, hint: input.authorInstruction })
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId, purpose: CONVERSATION, title: '创作总控' })
    const conversationId = conversation.id!
    if (await findResumableMasterAgentRunV1({ scope, conversationId })) throw new McpActionError('conflict', 'Resolve the original native authoring run first.')
    const plan = await createMasterAgentPlan({ projectId: scope.projectId, scope, worldGroupId, request,
      pinnedTask: { agentId: 'world-origin', skillId: SKILL, instruction: request, promptExecution: { version: 1, moduleKey: 'story.generate' } } })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'message', role: 'user', content: request })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'plan', content: plan.summary, payload: plan })
    const resolution = resolveRequestConfig(useAIConfigStore.getState().config, { category: STORY_CORE_MCP_MODEL })
    if (model?.hash !== await hashMcpModelConfig(resolution.config)) throw new McpActionError('conflict', 'The approved story core model changed.')
    await assertMayDispatch()
    const generated = await runDurableMasterAgentPlanV1({ scope, worldGroupId, conversationId, plan, signal: auth.signal,
      storyCoreModelAuthority: { resolution, assertMayDispatch },
      onDurableBoundary: async boundary => { if (boundary.type === 'step.scheduled') await onRun(boundary.runId) },
    })
    const native = await getMcpStoryCoreRun(owner, generated.runId)
    if (!native.candidate || native.summary.stepState !== 'awaiting_confirmation') throw Error('The native story core generation has no reviewable candidate.')
    return native.summary
  })
}

async function exactStoryResponses(owner: Owner, snapshot: Awaited<ReturnType<typeof readAgentRunV1>>, stepId: string) {
  const responses: { responseHash: string; attempt: number; raw: string }[] = []
  for (const event of snapshot.events) {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'raw-response' || event.payload.stepId !== stepId) continue
    const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: event.payload.contentHash }).catch(() => undefined)
    if (original === undefined) continue
    const parsed = readStoryResponseBody(original)
    if (parsed?.version === 'creation-model-response-v1' && typeof parsed.raw === 'string') {
      responses.push({ responseHash: event.payload.contentHash, attempt: event.payload.attempt!, raw: parsed.raw })
    }
  }
  return responses
}

function readStoryResponseBody(original: string): { version?: string; raw?: string } | undefined {
  try { return JSON.parse(original) } catch { return undefined }
}

export async function getMcpStoryCoreRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpOriginalAppendOwner(owner)
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.contract.executionBindings?.length !== 1 || snapshot.contract.executionBindings[0].skillId !== SKILL
    || snapshot.run.conversationId == null) throw mcpUnavailable()
  if (expectedLastSequence !== undefined && snapshot.projection.lastSequence !== expectedLastSequence) {
    throw new McpActionError('conflict', 'Read the current native story core run sequence.')
  }
  const master = await restoreMasterAgentCandidatesV1({ scope: owner.scope, runId })
  const task = master.plan.tasks[0]
  if (master.plan.tasks.length !== 1 || task?.skillId !== SKILL) throw mcpUnavailable()
  const stepId = 'master:' + task.id
  const step = snapshot.projection.steps[stepId]
  if (!step || master.snapshot.projection.lastSequence !== snapshot.projection.lastSequence) throw new McpActionError('conflict', 'Read the current native story core run sequence.')
  const candidate = master.candidates.find(candidate => candidate.payload.runStepId === stepId)
  const field = resolveStoryCoreFieldV1(task.instruction)
  const responses = await exactStoryResponses(owner, snapshot, stepId)
  const summary = { runId, field, runState: snapshot.projection.state, stepState: step.status, lastSequence: snapshot.projection.lastSequence,
    candidateHash: step.candidateHash ?? null, adoptionHash: step.adoptionHash ?? null, confirmation: step.confirmation ?? null,
    originalResponses: responses.map(({ responseHash, attempt }) => ({ responseHash, attempt })) }
  return { snapshot, summary, step, candidate, responses }
}

export async function readMcpStoryCoreCandidate(owner: Owner, input: Read) {
  const run = await getMcpStoryCoreRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.candidate.event.id == null || run.summary.candidateHash !== input.candidateHash) {
    throw new McpActionError('conflict', 'Read the current native story core candidate.')
  }
  const draft = parseStoryCoreCandidateDraft(run.candidate.draft)
  return { ...run, draft, candidate: run.candidate, eventId: run.candidate.event.id }
}

export async function readMcpStoryCoreResponse(owner: Owner, input: McpToolArguments['storyforge_story_core_response_read']) {
  const run = await getMcpStoryCoreRun(owner, input.runId, input.expectedLastSequence)
  const original = run.responses.find(response => response.responseHash === input.responseHash)
  if (!original) throw mcpUnavailable()
  return { original, field: run.summary.field }
}

export async function previewMcpStoryCoreCandidateChange(owner: Owner, input: Revise | Decide) {
  const current = await readMcpStoryCoreCandidate(owner, input)
  const action = 'value' in input ? 'revise' : input.decision
  if (current.step.status !== 'awaiting_confirmation' && !(action === 'reject' && current.step.status === 'stale')
    && !(action === 'adopt' && current.step.status === 'running' && current.step.confirmation === 'adopt')) {
    throw new McpActionError('conflict', 'This native candidate does not accept that author decision.')
  }
  return current
}

export async function recoverMcpStoryCoreRevision(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const revised = proof?.receipt.storyCoreCandidateRevision
  if (!proof || !revised) return undefined
  return { ...revised, snapshotId: proof.snapshotId }
}

export async function reviseMcpStoryCoreCandidate(owner: Owner, auth: McpAuthorization, input: Revise, operationId: string) {
  const before = await previewMcpStoryCoreCandidateChange(owner, input)
  const worldGroupId = before.snapshot.run.worldGroupId ?? null
  return withSavedMasterCopilotV1(owner.scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpStoryCoreCandidateChange(await readAuthorizedWorkspace(auth), input)
    assertDraftSaved(current.snapshot.run.conversationId!, current.eventId)
    const draft = JSON.stringify({ field: current.draft.field, value: input.value }, null, 2)
    parseStoryCoreCandidateDraft(draft)
    if (current.draft.value === input.value) throw new McpActionError('invalid_input', 'The proposed value matches the saved candidate.')
    const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
    const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '修订故事核心候选前', 'manual', owner.project.workspaceUid,
      { assertCommitAuthority })
    const candidateHash = await updateAgentEventCandidate(current.eventId, owner.scope.projectId, draft, owner.scope, {
      revisionProof: { assertCommitAuthority, recordRevision: candidateHash => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
        storyCoreCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
      }) },
    })
    const result = await recoverMcpStoryCoreRevision(owner, operationId)
    if (!result || result.candidateHash !== candidateHash || result.snapshotId !== snapshotId) throw Error('The original revised candidate could not be verified.')
    return result
  })
}

export async function decideMcpStoryCoreCandidate(owner: Owner, auth: McpAuthorization, input: Decide) {
  const candidate = await previewMcpStoryCoreCandidateChange(owner, input)
  const worldGroupId = candidate.snapshot.run.worldGroupId ?? null
  return withSavedMasterCopilotV1(owner.scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpStoryCoreCandidateChange(await readAuthorizedWorkspace(auth), input)
    assertDraftSaved(current.snapshot.run.conversationId!, current.eventId)
    const ref = { scope: owner.scope, worldGroupId, runId: input.runId, candidateEventId: current.eventId,
      assertStoryCoreCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
    if (input.decision === 'adopt') {
      const result = await commitMasterAgentCandidateAdoptionV1(ref)
      const actual = await readStoryCoreTextWitnessV1(owner.scope, current.draft.field)
      if (actual.recordId == null || actual.value !== current.draft.value) throw Error('The adopted native story field could not be verified.')
      const proof = await getMcpStoryCoreRun(owner, input.runId)
      if (proof.summary.adoptionHash !== result.adoptionHash) throw Error('The original story core adoption receipt could not be verified.')
      return { state: 'committed' as const, result: { ...proof.summary, recordId: actual.recordId, valueHash: actual.valueHash } }
    }
    await rejectMasterAgentCandidateV1(ref)
    const proof = await getMcpStoryCoreRun(owner, input.runId)
    if (proof.summary.confirmation !== 'reject' && proof.summary.runState !== 'cancelled') throw Error('The original story core rejection could not be verified.')
    return { state: 'cancelled' as const, result: proof.summary }
  })
}

export async function recoverMcpStoryCoreRun(owner: Owner, runId: number, decision: boolean) {
  const run = await getMcpStoryCoreRun(owner, runId).catch(() => undefined)
  if (!run) return undefined
  if (!decision && run.summary.stepState === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  if (decision && run.summary.confirmation === 'reject') return { state: 'cancelled' as const, result: run.summary }
  if (decision && run.summary.adoptionHash && run.candidate) {
    const draft = parseStoryCoreCandidateDraft(run.candidate.draft)
    const actual = await readStoryCoreTextWitnessV1(owner.scope, draft.field)
    if (actual.recordId != null && actual.value === draft.value) return { state: 'committed' as const,
      result: { ...run.summary, recordId: actual.recordId, valueHash: actual.valueHash } }
  }
  return { state: 'needs_verification' as const, result: run.summary }
}
