import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { appendAgentEvent, getOrCreateAgentConversation } from '../agent/conversation-channel'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { assertMasterCreativeArtifactAdoptableV1, createMasterAgentPlan } from '../agent/orchestrator'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1 } from '../agent/run/master-adoption'
import { findResumableMasterAgentRunV1, runDurableMasterAgentPlanV1 } from '../agent/run/master-durable'
import {
  parseStoryArcCandidateDraftForMutationV1, revalidateStoryArcCreativeDraftV1, storyArcCandidateMatchesRowV1,
  type StoryArcCopilotSnapshot, type StoryArcMutationRequestV1,
} from '../agent/story-arc-copilot'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { workPath } from '../home/catalog'
import { inspectStages, type StoryArc } from '../types/story-arc'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { MCP_MASTER_CONVERSATION, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource } from './master-authoring'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertStoryArcOwner, readMcpStoryArc } from './story-arcs'

const SKILL = 'outline.story-arcs' as const
export const STORY_ARC_MCP_MODEL = AGENT_ROLE_CATEGORIES.outline + '.story-arcs'
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_story_arc_generate']
type Read = McpToolArguments['storyforge_story_arc_candidate_read']
type Revise = McpToolArguments['storyforge_story_arc_candidate_revise']
type Decide = McpToolArguments['storyforge_story_arc_candidate_decide']

export function getMcpStoryArcSource(owner: Owner, worldGroupId?: number) {
  assertStoryArcOwner(owner)
  return readMcpMasterAuthoringSource(owner, SKILL, worldGroupId)
}

export async function previewMcpStoryArcGeneration(owner: Owner, input: Generate) {
  const source = await getMcpStoryArcSource(owner, input.worldGroupId)
  if (source.requiresGroup) throw new McpActionError('invalid_input', new ProjectCopyText('/source_08bc0e6295b39cc1495f0ed5', 'Select the World group for this story arc run.'))
  if (source.sourceHash !== input.sourceHash) throw new McpActionError('conflict', new ProjectCopyText('/source_371289f6ff1721c757939195', 'Read the current Work source revision.'))
  if (source.pendingRunId || source.pendingOtherCandidate) throw new McpActionError('conflict', new ProjectCopyText('/source_ad825c1c0c18b459ab19cb7d', 'Resolve the existing native authoring candidate first.'))
  const config = resolveRequestConfig(useAIConfigStore.getState().config, { category: STORY_ARC_MCP_MODEL }).config
  if (!isAIConfigReady(config)) throw new McpActionError('conflict', new ProjectCopyText('/source_747748d40da97358994ea31a', 'Set a model for story arcs in StoryForge.'))
  const action = input.action
  const mutation: StoryArcMutationRequestV1 = { operation: 'create' }
  if (action.operation === 'create') return { source, mutation, label: owner.work.title }
  const { arc } = await readMcpStoryArc(owner, { ...action, requestKey: input.requestKey })
  if (arc.worldGroupId != null && arc.worldGroupId !== input.worldGroupId) throw mcpUnavailable()
  mutation.targetArcId = arc.id
  if ('stageId' in action) {
    const stages = inspectStages(arc.stages)
    const stage = stages.valid && stages.stages.find(stage => stage.id === action.stageId)
    if (!stage) throw mcpUnavailable()
    if (action.operation === 'sort-events' && stage.keyEvents.length < 2) throw new McpActionError('invalid_input', new ProjectCopyText('/source_61c3023596fe9432b6a25ef4', 'Sorting needs at least two original events.'))
    mutation.operation = action.operation === 'append-events' ? 'expand' : 'replan'
    mutation.stageEvents = { version: 1, kind: action.operation === 'append-events' ? 'append' : 'sort', stageId: stage.id }
    return { source, mutation, label: arc.name, stage: stage.title }
  }
  mutation.operation = action.operation
  return { source, mutation, label: arc.name }
}

export async function generateMcpStoryArc(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  const before = await previewMcpStoryArcGeneration(owner, input)
  const { scope } = owner
  const worldGroupId = before.source.group?.id ?? null
  return withSavedMasterCopilotV1(scope, worldGroupId, async () => {
    const assertMayDispatch = async () => {
      await previewMcpStoryArcGeneration(await readAuthorizedWorkspace(auth), input)
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    }
    await assertMayDispatch()
    const request = input.authorInstruction
    const conversation = await getOrCreateAgentConversation({ scope, projectId: scope.projectId, worldGroupId, purpose: MCP_MASTER_CONVERSATION, title: getProjectCopy().text('/source_3aeb3b8cc9a4c82445a12fb4') })
    const conversationId = conversation.id!
    if (await findResumableMasterAgentRunV1({ scope, conversationId })) throw new McpActionError('conflict', new ProjectCopyText('/source_3e0dc4055e3a566b2307cf78', 'Resolve the original native authoring run first.'))
    const plan = await createMasterAgentPlan({ scope, projectId: scope.projectId, worldGroupId, request,
      pinnedTask: { agentId: 'outline', skillId: SKILL, instruction: request, storyArcMutationRequest: before.mutation } })
    await appendAgentEvent({ scope, projectId: scope.projectId, conversationId, kind: 'message', role: 'user', content: request })
    await appendAgentEvent({ scope, projectId: scope.projectId, conversationId, kind: 'plan', content: plan.summary, payload: plan })
    const config = resolveRequestConfig(useAIConfigStore.getState().config, { category: STORY_ARC_MCP_MODEL }).config
    if (model?.hash !== await hashMcpModelConfig(config)) throw new McpActionError('conflict', new ProjectCopyText('/source_b686ae11799c782448f41bc9', 'The approved story arc connection changed.'))
    await assertMayDispatch()
    const result = await runDurableMasterAgentPlanV1({ scope, worldGroupId, conversationId, plan, signal: auth.signal,
      storyArcModelAuthority: { config, assertMayDispatch },
      onDurableBoundary: async boundary => { if (boundary.type === 'step.scheduled') await onRun(boundary.runId) },
    })
    const native = await getMcpStoryArcRun(owner, result.runId)
    return { state: native.candidate && native.step.status === 'awaiting_confirmation' ? 'candidate_ready' as const : 'needs_verification' as const, result: native.summary }
  })
}

export function getMcpStoryArcRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertStoryArcOwner(owner)
  return readMcpMasterAuthoringRun(owner, SKILL, runId, expectedLastSequence)
}

export async function readMcpStoryArcCandidate(owner: Owner, input: Read) {
  const run = await getMcpStoryArcRun(owner, input.runId, input.expectedLastSequence)
  const candidate = run.candidate
  if (!candidate || candidate.event.id == null || run.summary.candidateHash !== input.candidateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_497046266e1b9ea83d23e727', 'Read the current native story arc candidate.'))
  }
  return { ...run, candidate, eventId: candidate.event.id }
}

export async function readMcpStoryArcResponse(owner: Owner, input: McpToolArguments['storyforge_story_arc_response_read']) {
  const run = await getMcpStoryArcRun(owner, input.runId, input.expectedLastSequence)
  const original = run.responses.find(response => response.responseHash === input.responseHash)
  if (!original) throw mcpUnavailable()
  return original
}

export async function previewMcpStoryArcCandidateChange(owner: Owner, input: Revise | Decide) {
  const current = await readMcpStoryArcCandidate(owner, input)
  const action = 'draft' in input ? 'revise' : input.decision
  if (current.step.status !== 'awaiting_confirmation' && !(action === 'reject' && current.step.status === 'stale')
    && !(action === 'adopt' && current.step.status === 'running' && current.step.confirmation === 'adopt')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_016509d42006c5741d7f9838', 'This native candidate does not accept that author decision.'))
  }
  const { payload, draft } = current.candidate
  const snapshot = payload.baseSnapshot as StoryArcCopilotSnapshot
  const mutation = payload.storyArcMutationRequest ?? { operation: 'create' }
  if (action === 'adopt') {
    assertMasterCreativeArtifactAdoptableV1(payload)
    parseStoryArcCandidateDraftForMutationV1(draft, snapshot, mutation)
  }
  if ('draft' in input && (input.draft === draft || !payload.storyArcKind || !payload.creativeArtifact)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_4a8b861dc40b1b5175bbed23', 'Submit a changed draft from a native CreativeArtifact.'))
  }
  return current
}

export async function recoverMcpStoryArcRevision(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const revised = proof?.receipt.storyArcCandidateRevision
  return revised && { ...revised, snapshotId: proof.snapshotId }
}

export async function reviseMcpStoryArcCandidate(owner: Owner, auth: McpAuthorization, input: Revise, operationId: string) {
  const before = await previewMcpStoryArcCandidateChange(owner, input)
  return withSavedMasterCopilotV1(owner.scope, before.snapshot.run.worldGroupId ?? null, async assertDraftSaved => {
    const current = await previewMcpStoryArcCandidateChange(await readAuthorizedWorkspace(auth), input)
    assertDraftSaved(current.snapshot.run.conversationId!, current.eventId)
    const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
    const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_b9a187d1bdc6d3aa0f0623b6'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
    const candidateHash = await updateAgentEventCandidate(current.eventId, owner.scope.projectId, input.draft, owner.scope, {
      revalidateCreativeArtifact: ({ creativeArtifact }) => revalidateStoryArcCreativeDraftV1({
        draft: input.draft, snapshot: current.candidate.payload.baseSnapshot as StoryArcCopilotSnapshot,
        kind: current.candidate.payload.storyArcKind!, mutation: current.candidate.payload.storyArcMutationRequest, previousArtifact: creativeArtifact,
      }),
      revisionProof: { assertCommitAuthority, recordRevision: candidateHash => writeMcpSnapshotEditReceipt(owner, auth, snapshotId,
        { operationId, changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
          storyArcCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash } }) },
    })
    const proof = await recoverMcpStoryArcRevision(owner, operationId)
    if (!proof || proof.snapshotId !== snapshotId || proof.candidateHash !== candidateHash) throw new ProjectCopyError('/source_7bcd93906acab2b55f16e0c1', 'The original revised story arc candidate could not be verified.')
    return proof
  })
}

async function adoptedStoryArcs(owner: Owner, run: Awaited<ReturnType<typeof getMcpStoryArcRun>>) {
  if (!run.candidate || !run.summary.adoptionHash) return undefined
  const { payload, draft } = run.candidate
  const mutation = payload.storyArcMutationRequest ?? { operation: 'create' }
  const expected = parseStoryArcCandidateDraftForMutationV1(draft, payload.baseSnapshot as StoryArcCopilotSnapshot, mutation)
  const rows = await readOwnedRows<StoryArc>(owner.scope, 'storyArcs', { owner: 'work' })
  const matches = expected.map(item => rows.find(row => row.id != null && storyArcCandidateMatchesRowV1(item, row)
    && (mutation.operation === 'create' ? row.producerRunId === run.summary.runId && row.producerCandidateHash === run.summary.candidateHash : row.id === mutation.targetArcId)))
  if (matches.some(row => !row)) return undefined
  return { ...run.summary, arcs: matches.map(row => ({ arcId: row!.id, name: row!.name })), path: workPath(owner, 'story-arc') }
}

export async function decideMcpStoryArcCandidate(owner: Owner, auth: McpAuthorization, input: Decide) {
  const before = await previewMcpStoryArcCandidateChange(owner, input)
  const worldGroupId = before.snapshot.run.worldGroupId ?? null
  return withSavedMasterCopilotV1(owner.scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpStoryArcCandidateChange(await readAuthorizedWorkspace(auth), input)
    assertDraftSaved(current.snapshot.run.conversationId!, current.eventId)
    const ref = { scope: owner.scope, worldGroupId, runId: input.runId, candidateEventId: current.eventId,
      assertStoryArcCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
    if (input.decision === 'reject') {
      await rejectMasterAgentCandidateV1(ref)
      const proof = await getMcpStoryArcRun(owner, input.runId)
      if (proof.summary.confirmation !== 'reject' && proof.summary.runState !== 'cancelled') throw new ProjectCopyError('/source_e9e6cf4d9309a1d0fbfb6900', 'The original story arc rejection could not be verified.')
      return { state: 'cancelled' as const, result: proof.summary }
    }
    const result = await commitMasterAgentCandidateAdoptionV1(ref)
    const proof = await adoptedStoryArcs(owner, await getMcpStoryArcRun(owner, input.runId))
    if (proof?.adoptionHash !== result.adoptionHash) throw new ProjectCopyError('/source_a9e26feb2646543589d2e6d8', 'The original story arc adoption could not be verified.')
    return { state: 'committed' as const, result: proof }
  })
}

export async function recoverMcpStoryArcRun(owner: Owner, runId: number, decision: boolean) {
  const run = await getMcpStoryArcRun(owner, runId).catch(() => undefined)
  if (!run) return undefined
  if (!decision && run.candidate && run.step.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  if (decision && run.summary.confirmation === 'reject') return { state: 'cancelled' as const, result: run.summary }
  if (decision) {
    const proof = await adoptedStoryArcs(owner, run)
    if (proof) return { state: 'committed' as const, result: proof }
  }
  return { state: 'needs_verification' as const, result: run.summary }
}
