import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { useCharacterStore } from '../../stores/character'
import { CharacterLifecycleStaleError, parseCharacterLifecycleCandidateV1, readCharacterLifecycleSnapshotV1,
  serializeCharacterLifecycleCandidateV1, type CharacterLifecycleSnapshotV1 } from '../agent/character-lifecycle-copilot'
import { appendAgentEvent, getOrCreateAgentConversation } from '../agent/conversation-channel'
import { updateAgentEventCandidate } from '../agent/conversations'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan } from '../agent/orchestrator'
import { hashCanonicalValue } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1 } from '../agent/run/master-adoption'
import { findResumableMasterAgentRunV1, runDurableMasterAgentPlanV1 } from '../agent/run/master-durable'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { db } from '../db/schema'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { MCP_MASTER_CONVERSATION, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource } from './master-authoring'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

const skill = 'character.lifecycle' as const
export const CHARACTER_LIFECYCLE_MCP_MODEL = 'agent.character.lifecycle'
type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_character_lifecycle_source']
type Generate = McpToolArguments['storyforge_character_lifecycle_generate']
type Candidate = McpToolArguments['storyforge_character_lifecycle_candidate_read']
type Revise = McpToolArguments['storyforge_character_lifecycle_revise']
type Decide = McpToolArguments['storyforge_character_lifecycle_decide']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0678190b2d72ebfb33dec088', 'Read the current native character status, evidence or candidate revision.'))

export async function getMcpCharacterLifecycleSource(owner: Owner, input: Source) {
  assertMcpNarrativeWorkbenchOwner(owner)
  if (input.evidenceChapterId == null && input.evidenceStoryArcId == null) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_4707a2f180b3b305e26a57fa', 'Select a native chapter or story arc as evidence.'))
  }
  const source = await readMcpMasterAuthoringSource(owner, skill, input.worldGroupId)
  if (source.requiresGroup) return { ...source, review: null }
  const worldGroupId = source.group?.id ?? null
  const request = { characterId: input.characterId, targetStatus: input.targetStatus,
    evidenceChapterId: input.evidenceChapterId, evidenceStoryArcId: input.evidenceStoryArcId }
  const { character, snapshot } = await readCharacterLifecycleSnapshotV1(owner.scope, worldGroupId, request).catch(() => { throw mcpUnavailable() })
  const evidence = []
  for (const existing of snapshot.evidence) {
    if (existing.table === 'chapters') {
      const chapter = await db.chapters.get(existing.id)
      const outline = chapter && await db.outlineNodes.get(chapter.outlineNodeId)
      if (!chapter || !outline || (outline.worldGroupId ?? null) !== worldGroupId ||
        !await assertRecordInScope(owner.scope, 'outlineNodes', outline, { owner: 'work' })) throw mcpUnavailable()
      evidence.push({ ...existing, title: chapter.title })
    } else {
      const arc = await db.storyArcs.get(existing.id)
      if (!arc || (arc.worldGroupId ?? null) !== worldGroupId) throw mcpUnavailable()
      evidence.push({ ...existing, title: arc.name })
    }
  }
  return { ...source, sourceHash: await hashCanonicalValue([source.sourceHash, snapshot.serialized]),
    review: { title: character.name, currentStatus: snapshot.character.narrativeStatus, targetStatus: request.targetStatus, evidence,
      characterId: request.characterId, request } }
}

export async function previewMcpCharacterLifecycle(owner: Owner, input: Generate) {
  const native = await getMcpCharacterLifecycleSource(owner, input)
  if (!native.review || native.sourceHash !== input.sourceHash || native.pendingRunId || native.pendingOtherCandidate) throw changed()
  const model = resolveRequestConfig(useAIConfigStore.getState().config, { category: CHARACTER_LIFECYCLE_MCP_MODEL })
  if (!isAIConfigReady(model.config)) throw new McpActionError('conflict', new ProjectCopyText('/source_eff76fdcafa8d49d45b87fcd', 'Set the native character lifecycle model in StoryForge.'))
  return { ...native, review: native.review }
}

export async function startMcpCharacterLifecycle(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  const native = await previewMcpCharacterLifecycle(owner, input)
  const { scope } = owner
  const worldGroupId = native.group?.id ?? null
  return withSavedMasterCopilotV1(scope, worldGroupId, async () => {
    const assertMayDispatch = async () => {
      await previewMcpCharacterLifecycle(await readAuthorizedWorkspace(auth), input)
      await assertMcpModelUnchanged(model)
    }
    await assertMayDispatch()
    const instruction = input.authorInstruction || getProjectCopy().text('/source_3a8557c7abaf7704da7ad2e8', { p0: native.review.title, p1: input.targetStatus })
    const request = getProjectCopy().text('/source_39baf23c4afb2dbffceea2be', { p0: native.review.title })
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId,
      purpose: MCP_MASTER_CONVERSATION, title: getProjectCopy().text('/source_3aeb3b8cc9a4c82445a12fb4') })
    const conversationId = conversation.id!
    if (await findResumableMasterAgentRunV1({ scope, conversationId })) throw changed()
    const plan = await createMasterAgentPlan({ projectId: scope.projectId, scope, worldGroupId, request,
      pinnedTask: { agentId: 'character', skillId: skill, instruction, characterLifecycleRequest: native.review.request } })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'message', role: 'user', content: request })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'plan', content: plan.summary, payload: plan })
    const { config } = resolveRequestConfig(useAIConfigStore.getState().config, { category: CHARACTER_LIFECYCLE_MCP_MODEL })
    if (model?.hash !== await hashMcpModelConfig(config)) throw changed()
    const generated = await runDurableMasterAgentPlanV1({ scope, worldGroupId, conversationId, plan, signal: auth.signal,
      characterLifecycleModelAuthority: { config, assertMayDispatch },
      onDurableBoundary: async boundary => { if (boundary.type === 'step.scheduled') await onRun(boundary.runId) } })
    const current = await readMcpCharacterLifecycleRun(await readAuthorizedWorkspace(auth), generated.runId)
    if (current.summary.stepState !== 'awaiting_confirmation' || !current.candidate) throw new ProjectCopyError('/source_8a8b00ad018ee79bf509e721', 'The native lifecycle candidate could not be read back.')
    return current.summary
  })
}

export async function readMcpCharacterLifecycleRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const native = await readMcpMasterAuthoringRun(owner, skill, runId, expectedLastSequence)
  if (!native.task.characterLifecycleRequest) throw mcpUnavailable()
  return { ...native, summary: { ...native.summary, target: native.task.characterLifecycleRequest } }
}

export async function readMcpCharacterLifecycleCandidate(owner: Owner, input: Candidate) {
  const run = await readMcpCharacterLifecycleRun(owner, input.runId, input.expectedLastSequence)
  const candidate = run.candidate
  if (!candidate || candidate.event.id == null || run.summary.candidateHash !== input.candidateHash) throw changed()
  const base = candidate.payload.baseSnapshot as CharacterLifecycleSnapshotV1
  return { ...run, eventId: candidate.event.id, candidate, base, draft: parseCharacterLifecycleCandidateV1(candidate.draft, base) }
}

export async function previewMcpCharacterLifecycleDecision(owner: Owner, input: Revise | Decide) {
  const current = await readMcpCharacterLifecycleCandidate(owner, input)
  if (current.step.status !== 'awaiting_confirmation' &&
    !('decision' in input && ((input.decision === 'reject' && current.step.status === 'stale') ||
      (input.decision === 'adopt' && current.step.status === 'running' && current.step.confirmation === 'adopt')))) throw changed()
  if ('fields' in input) {
    const proposed = { ...current.draft, ...input.fields }
    let serialized
    try { serialized = serializeCharacterLifecycleCandidateV1(proposed, current.base) }
    catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_7264167c6f6fcf936c2e4c0f', 'The proposed text does not satisfy the native lifecycle candidate contract.')) }
    if (serialized === serializeCharacterLifecycleCandidateV1(current.draft, current.base)) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_f6a06eff7ca4c7e0dbb445d1', 'Provide a change to the saved candidate text.'))
    }
    return { ...current, proposed: parseCharacterLifecycleCandidateV1(serialized, current.base), serialized }
  }
  return { ...current, proposed: undefined, serialized: undefined }
}

export async function reviseMcpCharacterLifecycle(owner: Owner, auth: McpAuthorization, input: Revise, operationId: string) {
  const candidate = await previewMcpCharacterLifecycleDecision(owner, input)
  return withSavedMasterCopilotV1(owner.scope, candidate.snapshot.run.worldGroupId ?? null, async assertDraftSaved => {
    const current = await previewMcpCharacterLifecycleDecision(await readAuthorizedWorkspace(auth), input)
    assertDraftSaved(current.snapshot.run.conversationId!, current.eventId)
    const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
    const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_cd435768b91027798a40e824'), 'manual',
      owner.project.workspaceUid, { assertCommitAuthority })
    const candidateHash = await updateAgentEventCandidate(current.eventId, owner.scope.projectId, current.serialized!, owner.scope, {
      revisionProof: { assertCommitAuthority, recordRevision: hash => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, postStateHash: hash, changedRecords: 1, changeCount: 1,
      }) },
    })
    const proof = await recoverMcpCharacterLifecycleRevision(owner, operationId)
    if (!proof || proof.snapshotId !== snapshotId || proof.candidateHash !== candidateHash) throw new ProjectCopyError('/source_9872e4dfc78cd8aebad1fcc5', 'The original lifecycle revision could not be verified.')
    return proof
  })
}

export async function recoverMcpCharacterLifecycleRevision(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (proof) return { snapshotId: proof.snapshotId, candidateHash: proof.receipt.postStateHash }
}

export async function decideMcpCharacterLifecycle(owner: Owner, auth: McpAuthorization, input: Decide) {
  const candidate = await previewMcpCharacterLifecycleDecision(owner, input)
  const worldGroupId = candidate.snapshot.run.worldGroupId ?? null
  return withSavedMasterCopilotV1(owner.scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpCharacterLifecycleDecision(await readAuthorizedWorkspace(auth), input)
    assertDraftSaved(current.snapshot.run.conversationId!, current.eventId)
    const ref = { scope: owner.scope, worldGroupId, runId: input.runId, candidateEventId: current.eventId,
      assertCharacterLifecycleCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
    try {
      if (input.decision === 'adopt') await commitMasterAgentCandidateAdoptionV1(ref)
      else await rejectMasterAgentCandidateV1(ref)
    } catch (error) {
      if (error instanceof CharacterLifecycleStaleError) throw changed()
      throw error
    }
    const result = await recoverMcpCharacterLifecycleRun(await readAuthorizedWorkspace(auth), input.runId, input.decision)
    if (result?.state === 'committed') await useCharacterStore.getState().loadAll(owner.scope).catch(() => undefined)
    if (result?.state === 'committed' || result?.state === 'cancelled') return result
    throw new ProjectCopyError('/source_e6eb9616c99fbd41d51e290f', 'The native lifecycle decision could not be verified.')
  })
}

export async function recoverMcpCharacterLifecycleRun(owner: Owner, runId: number, decision?: 'adopt' | 'reject') {
  const run = await readMcpCharacterLifecycleRun(owner, runId).catch(() => undefined)
  if (!run) return undefined
  if (!decision && run.summary.stepState === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result: run.summary }
  if (decision === 'reject' && run.summary.confirmation === 'reject') return { state: 'cancelled' as const, result: run.summary }
  if (decision === 'adopt' && run.summary.adoptionHash && run.candidate) {
    const target = run.summary.target
    const actual = await db.characters.get(target.characterId)
    if (actual && await assertRecordInScope(owner.scope, 'characters', actual, { owner: 'world' }) &&
      actual.narrativeStatus === target.targetStatus && actual.statusProducerCandidateHash === run.summary.candidateHash &&
      actual.statusProducerContractHash === run.snapshot.run.contractHash &&
      (actual.statusEvidenceChapterId ?? null) === target.evidenceChapterId &&
      (actual.statusEvidenceStoryArcId ?? null) === target.evidenceStoryArcId) {
      return { state: 'committed' as const, result: { ...run.summary, characterId: actual.id, status: actual.narrativeStatus } }
    }
  }
  return { state: 'needs_verification' as const, result: run.summary }
}
