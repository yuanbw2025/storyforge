import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { readStoryCoreTextWitnessV1 } from '../../stores/worldview'
import { appendAgentEvent, getOrCreateAgentConversation } from '../agent/conversation-channel'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan } from '../agent/orchestrator'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1 } from '../agent/run/master-adoption'
import { findResumableMasterAgentRunV1, runDurableMasterAgentPlanV1 } from '../agent/run/master-durable'
import { formatStoryCoreGenerationRequestV1, parseStoryCoreCandidateDraft, resolveStoryCoreFieldV1 } from '../agent/story-core-copilot'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { MCP_MASTER_CONVERSATION, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource } from './master-authoring'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { readMcpStoryCoreField } from './story-core'

const SKILL = 'world-origin.story-core' as const
export const STORY_CORE_MCP_MODEL = AGENT_ROLE_CATEGORIES['world-origin'] + '.story-core'
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_story_core_generate']
type Read = McpToolArguments['storyforge_story_core_candidate_read']
type Revise = McpToolArguments['storyforge_story_core_candidate_revise']
type Decide = McpToolArguments['storyforge_story_core_candidate_decide']

export async function getMcpStoryCoreSource(owner: Owner, requested?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return readMcpMasterAuthoringSource(owner, SKILL, requested)
}

export async function previewMcpStoryCoreGeneration(owner: Owner, input: Generate) {
  const current = await readMcpStoryCoreField(owner, input)
  const source = await getMcpStoryCoreSource(owner, input.worldGroupId)
  if (source.requiresGroup) throw new McpActionError('invalid_input', new ProjectCopyText('/source_31362e3d9de0cab8226ef46b', 'Choose the World group for this native story generation.'))
  if (source.sourceHash !== input.sourceHash) throw new McpActionError('conflict', new ProjectCopyText('/source_2609836a843b303cb62f7e9a', 'Read the saved native story source revision.'))
  if (source.pendingRunId || source.pendingOtherCandidate) throw new McpActionError('conflict', new ProjectCopyText('/source_5f089a90bdc0645b0133680a', 'Resolve the existing native author candidate first.'))
  const resolution = resolveRequestConfig(useAIConfigStore.getState().config, { category: STORY_CORE_MCP_MODEL })
  if (!isAIConfigReady(resolution.config)) throw new McpActionError('conflict', new ProjectCopyText('/source_bd53ce4a0b4a68be63d20826', 'Set a model for story core in StoryForge.'))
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
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId, purpose: MCP_MASTER_CONVERSATION, title: getProjectCopy().text('/source_3aeb3b8cc9a4c82445a12fb4') })
    const conversationId = conversation.id!
    if (await findResumableMasterAgentRunV1({ scope, conversationId })) throw new McpActionError('conflict', new ProjectCopyText('/source_3e0dc4055e3a566b2307cf78', 'Resolve the original native authoring run first.'))
    const plan = await createMasterAgentPlan({ projectId: scope.projectId, scope, worldGroupId, request,
      pinnedTask: { agentId: 'world-origin', skillId: SKILL, instruction: request, promptExecution: { version: 1, moduleKey: 'story.generate' } } })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'message', role: 'user', content: request })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'plan', content: plan.summary, payload: plan })
    const resolution = resolveRequestConfig(useAIConfigStore.getState().config, { category: STORY_CORE_MCP_MODEL })
    if (model?.hash !== await hashMcpModelConfig(resolution.config)) throw new McpActionError('conflict', new ProjectCopyText('/source_bf8eb632d4cd39bd8baee50d', 'The approved story core model changed.'))
    await assertMayDispatch()
    const generated = await runDurableMasterAgentPlanV1({ scope, worldGroupId, conversationId, plan, signal: auth.signal,
      storyCoreModelAuthority: { resolution, assertMayDispatch },
      onDurableBoundary: async boundary => { if (boundary.type === 'step.scheduled') await onRun(boundary.runId) },
    })
    const native = await getMcpStoryCoreRun(owner, generated.runId)
    if (!native.candidate || native.summary.stepState !== 'awaiting_confirmation') throw new ProjectCopyError('/source_9bcebffc9ba030b64e18a401', 'The native story core generation has no reviewable candidate.')
    return native.summary
  })
}

export async function getMcpStoryCoreRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const run = await readMcpMasterAuthoringRun(owner, SKILL, runId, expectedLastSequence)
  return { ...run, summary: { ...run.summary, field: resolveStoryCoreFieldV1(run.task.instruction) } }
}

export async function readMcpStoryCoreCandidate(owner: Owner, input: Read) {
  const run = await getMcpStoryCoreRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.candidate.event.id == null || run.summary.candidateHash !== input.candidateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_1b35cf9b1e89b79cab0fe7a1', 'Read the current native story core candidate.'))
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
    throw new McpActionError('conflict', new ProjectCopyText('/source_016509d42006c5741d7f9838', 'This native candidate does not accept that author decision.'))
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
    if (current.draft.value === input.value) throw new McpActionError('invalid_input', new ProjectCopyText('/source_9b10c1c6e54438aaccf618ec', 'The proposed value matches the saved candidate.'))
    const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
    const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_4b144f09173f2b3acdf1aad0'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority })
    const candidateHash = await updateAgentEventCandidate(current.eventId, owner.scope.projectId, draft, owner.scope, {
      revisionProof: { assertCommitAuthority, recordRevision: candidateHash => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
        storyCoreCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
      }) },
    })
    const result = await recoverMcpStoryCoreRevision(owner, operationId)
    if (!result || result.candidateHash !== candidateHash || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_4ee74f015bae10bb693927c5', 'The original revised candidate could not be verified.')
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
      if (actual.recordId == null || actual.value !== current.draft.value) throw new ProjectCopyError('/source_368ccaee481fe2627e605234', 'The adopted native story field could not be verified.')
      const proof = await getMcpStoryCoreRun(owner, input.runId)
      if (proof.summary.adoptionHash !== result.adoptionHash) throw new ProjectCopyError('/source_a42ad6e895ee3c798c1fb517', 'The original story core adoption receipt could not be verified.')
      return { state: 'committed' as const, result: { ...proof.summary, recordId: actual.recordId, valueHash: actual.valueHash } }
    }
    await rejectMasterAgentCandidateV1(ref)
    const proof = await getMcpStoryCoreRun(owner, input.runId)
    if (proof.summary.confirmation !== 'reject' && proof.summary.runState !== 'cancelled') throw new ProjectCopyError('/source_3802f515ad881959d03ad301', 'The original story core rejection could not be verified.')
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
