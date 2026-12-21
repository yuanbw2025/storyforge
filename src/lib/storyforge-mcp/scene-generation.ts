import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { updateAgentEventCandidate } from '../agent/conversations'
import { creativeArtifactCanAdoptV1 } from '../agent/creative-reliability'
import { buildDetailedOutlineCopilotPatchV1, detailedOutlinePostStateMatchesPatchV1, revalidateDetailedOutlineCreativeDraftV1 } from '../agent/detailed-outline-copilot'
import {
  assertDetailedOutlineGenerationExecutionBindingV1,
  commitDetailedOutlineGenerationAdoptionV1,
  DETAILED_OUTLINE_GENERATION_CONVERSATION_PURPOSE_V1,
  DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
  hashDetailedOutlineSourceSummaryV1,
  readLatestDetailedOutlineGenerationCandidateV1,
  rejectDetailedOutlineGenerationCandidateV1,
} from '../agent/run/detailed-outline-generation-durable'
import { readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { readContextGatewayManifestV3ForAttemptV1 } from '../context-gateway/attempt-evidence'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { runDetailedOutlineGenerationV1 } from '../outline/detail-generation'
import { assertDetailedOutlineTargetsUnwrittenFutureV1 } from '../outline/future-boundary'
import { adopt } from '../registry/adopt'
import type { AgentConversation, Character, Foreshadow } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { readMcpCommittedTextEdit, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { getMcpSceneOutline, readMcpSceneOutlineRevision } from './scene-outline'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_scene_outline_generate']
type CandidateRef = McpToolArguments['storyforge_work_scene_outline_candidate_read']
type Decide = McpToolArguments['storyforge_work_scene_outline_candidate_decide']
type Revise = McpToolArguments['storyforge_work_scene_outline_candidate_revise']
type Response = McpToolArguments['storyforge_work_scene_outline_response_read']

const ACTIVE_RUN_STATES = ['planned', 'running', 'awaiting_confirmation', 'verifying', 'paused', 'recovering', 'recovery_required']

async function latestCandidate(owner: Owner, nodeId: number) {
  const found = await readLatestDetailedOutlineGenerationCandidateV1({ scope: owner.scope, outlineNodeId: nodeId, recover: false })
  if (!found) return undefined
  const { candidate, event, snapshot } = found
  const step = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  return { candidate, event, snapshot, status: {
    nodeId, runId: snapshot.run.id, candidateHash: candidate.durable.candidateHash, outputHash: candidate.outputHash,
    operation: candidate.operation, state: step?.status, contextManifestHash: candidate.contextManifestHash,
    lastSequence: snapshot.projection.lastSequence,
    adoptable: step?.status === 'awaiting_confirmation' && (!candidate.creativeArtifact || creativeArtifactCanAdoptV1(candidate.creativeArtifact)),
  } }
}

export async function readMcpSceneResponse(owner: Owner, args: Response) {
  const outline = await getMcpSceneOutline(owner, args.nodeId)
  const snapshot = await readAgentRunV1(owner.scope, args.runId).catch(() => { throw mcpUnavailable() })
  assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
  if (snapshot.contract.scope.outlineNodeIds?.[0] !== args.nodeId) throw mcpUnavailable()
  const checkSequence = (lastSequence: number) => {
    if (lastSequence !== args.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_ab0b786afd7000136d43868c', 'Read the current native run sequence before requesting the response.'))
  }
  checkSequence(snapshot.projection.lastSequence)
  const stepId = DETAILED_OUTLINE_GENERATION_STEP_ID_V1
  const step = snapshot.projection.steps[stepId]
  if (!step?.attempt) throw mcpUnavailable()
  const restored = await readContextGatewayManifestV3ForAttemptV1({ scope: owner.scope, runId: args.runId, stepId, attempt: step.attempt })
    .catch(() => { throw mcpUnavailable() })
  checkSequence(restored.snapshot.projection.lastSequence)
  const ref = restored.manifest.artifacts.find(item => item.role === 'raw-response')
  if (!ref) throw mcpUnavailable()
  const content = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: ref.contentHash })
    .catch(() => { throw mcpUnavailable() })
  const evidence = snapshot.events.find(event => event.type === 'model.responded' && event.payload.stepId === stepId && event.payload.attempt === step.attempt)
  if (!evidence || evidence.type !== 'model.responded' || await hashCanonicalValue(content) !== evidence.payload.outputHash) throw mcpUnavailable()
  return { content, title: outline.chapterTitle, runId: args.runId, nodeId: args.nodeId,
    lastSequence: args.expectedLastSequence, outputHash: evidence.payload.outputHash, manifestHash: restored.manifest.manifestHash }
}

export async function getMcpSceneCandidate(owner: Owner, nodeId: number) {
  const outline = await getMcpSceneOutline(owner, nodeId)
  const found = await latestCandidate(owner, nodeId)
  return { ...outline, candidate: found?.status ?? null }
}

export async function requireMcpSceneCandidate(owner: Owner, args: CandidateRef) {
  const outline = await getMcpSceneOutline(owner, args.nodeId)
  const found = await latestCandidate(owner, args.nodeId)
  if (!found || found.snapshot.run.id !== args.runId) throw mcpUnavailable()
  if (found.status.candidateHash !== args.candidateHash || found.status.state !== 'awaiting_confirmation') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_ab77a4987ca00fd314e476f9', 'Review the current native scene outline candidate.'))
  }
  return { ...found, outline }
}

export async function previewMcpSceneRevision(owner: Owner, input: Revise) {
  const current = await requireMcpSceneCandidate(owner, input)
  const { candidate } = current
  if (!candidate.creativeArtifact || !candidate.narrativeBrief || input.draft === candidate.output) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_9ad01ad68b7f10d9cfcaac46', 'Provide a changed draft for a native candidate with structure evidence.'))
  }
  const creativeArtifact = revalidateDetailedOutlineCreativeDraftV1({ raw: input.draft, operation: candidate.operation,
    narrativeBrief: candidate.narrativeBrief, previousArtifact: candidate.creativeArtifact })
  if (!creativeArtifactCanAdoptV1(creativeArtifact)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_dfb7c7f51447899abbf3f4fb', 'Repair the scene outline structure before requesting a revision.'))
  return { ...current, creativeArtifact }
}

export async function recoverMcpSceneRevision(owner: Owner, operationId: string) {
  const stored = await readMcpCommittedTextEdit(owner, operationId)
  const revision = stored?.detailedOutlineRevision
  if (!stored || !revision) return undefined
  const run = await readAgentRunV1(owner.scope, revision.runId)
  assertDetailedOutlineGenerationExecutionBindingV1(run)
  if (run.contract.scope.outlineNodeIds?.[0] !== revision.outlineNodeId || !run.events.some(event => event.type === 'candidate.revised'
    && event.payload.stepId === DETAILED_OUTLINE_GENERATION_STEP_ID_V1 && event.payload.previousCandidateHash === revision.previousCandidateHash
    && event.payload.candidateHash === revision.candidateHash)) return undefined
  return { ...stored, nodeId: revision.outlineNodeId, runId: revision.runId, candidateHash: revision.candidateHash }
}

export async function reviseMcpSceneCandidate(owner: Owner, auth: McpAuthorization, input: Revise, operationId: string) {
  const { event, creativeArtifact } = await previewMcpSceneRevision(owner, input)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_23351bfaf5d80652c0d988db'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const draftHash = await hashCanonicalValue(input.draft)
  await updateAgentEventCandidate(event.id, owner.scope.projectId, input.draft, owner.scope, {
    creativeArtifact, refreshOutputHash: true,
    revisionProof: {
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
      recordRevision: candidateHash => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, postStateHash: draftHash, changedRecords: 1, changeCount: 1,
        detailedOutlineRevision: { outlineNodeId: input.nodeId, runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
      }),
    },
  })
  const stored = await recoverMcpSceneRevision(owner, operationId)
  const saved = await latestCandidate(owner, input.nodeId)
  if (!stored || saved?.status.candidateHash !== stored.candidateHash || saved.candidate.output !== input.draft) {
    throw new ProjectCopyError('/source_7626b663e9756972f688fe2c', 'The revised native candidate could not be read back.')
  }
  return stored
}

export async function previewMcpSceneGeneration(owner: Owner, input: Generate) {
  const current = await readMcpSceneOutlineRevision(owner, input.nodeId, input.expectedRevision)
  await assertDetailedOutlineTargetsUnwrittenFutureV1({
    scope: owner.scope, outlineNodeId: input.nodeId, worldGroupId: current.node.worldGroupId ?? null,
  }).catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_c5c8e5fe7c2c3405baf4f85d', 'StoryForge’s native scene generation requires an unwritten future chapter.')) })
  await assertNoOtherRun(owner, input.nodeId)
  return current
}

async function assertNoOtherRun(owner: Owner, nodeId: number) {
  const conversations = (await readOwnedRows<AgentConversation>(owner.scope, 'agentConversations', { owner: 'work' }))
    .filter(row => row.purpose === DETAILED_OUTLINE_GENERATION_CONVERSATION_PURPOSE_V1 && row.id != null)
  if (!conversations.length) return
  const active = await db.agentRuns.where('conversationId').anyOf(conversations.map(row => row.id!))
    .filter(run => run.workId === owner.scope.workId && ACTIVE_RUN_STATES.includes(run.status)).toArray()
  for (const row of active) {
    const snapshot = await readAgentRunV1(owner.scope, row.id!)
    if (snapshot.contract.scope.outlineNodeIds?.includes(nodeId)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_ce37ebd54f4db31f8530fb73', 'Resolve the existing native scene outline run before calling the model again.'))
    }
  }
}

export async function generateMcpSceneCandidate(
  owner: Owner, auth: McpAuthorization, input: Generate, model: Awaited<ReturnType<typeof captureMcpModel>> | undefined,
  onRunPrepared: (runId: number) => Promise<void>,
) {
  const current = await previewMcpSceneGeneration(owner, input)
  const { config, creativeQualityMode } = useAIConfigStore.getState()
  const result = await runDetailedOutlineGenerationV1({
    scope: owner.scope, worldGroupId: current.node.worldGroupId ?? null, outlineNodeId: input.nodeId,
    operation: input.mode, chapterTitle: current.node.title, chapterSummary: current.node.summary, currentDetailed: current.detail,
    config, qualityMode: creativeQualityMode, signal: auth.signal,
    authority: {
      onRunPrepared,
      assertMayDispatch: async () => {
        await readMcpSceneOutlineRevision(await readAuthorizedWorkspace(auth), input.nodeId, input.expectedRevision)
        await assertMcpModelUnchanged(model)
      },
    },
  })
  const currentCandidate = await latestCandidate(owner, input.nodeId)
  if (currentCandidate?.snapshot.run.id !== result.snapshot.run.id) throw new ProjectCopyError('/source_54e0579dacb84f1dfa3edeb6', 'The native scene outline candidate could not be read back.')
  return currentCandidate.status
}

export async function recoverMcpSceneGeneration(owner: Owner, runId: number) {
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
  const nodeId = snapshot.contract.scope.outlineNodeIds?.[0]
  if (!nodeId) throw mcpUnavailable()
  await getMcpSceneOutline(owner, nodeId)
  const current = await latestCandidate(owner, nodeId)
  if (current?.status.runId === runId && current.status.state === 'awaiting_confirmation') {
    return { state: 'candidate_ready' as const, result: current.status }
  }
  const step = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  if (step?.status === 'failed' || snapshot.projection.state === 'cancelled') return {
    state: snapshot.projection.state === 'cancelled' ? 'cancelled' as const : 'failed' as const,
    result: { runId, nodeId, runState: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence },
  }
  return undefined
}

export async function recoverMcpSceneDecision(owner: Owner, operationId: string) {
  const stored = await readMcpCommittedTextEdit(owner, operationId)
  const decision = stored?.detailedOutlineDecision
  if (!stored || !decision) return undefined
  const snapshot = await readAgentRunV1(owner.scope, decision.runId)
  assertDetailedOutlineGenerationExecutionBindingV1(snapshot)
  const step = snapshot.projection.steps[DETAILED_OUTLINE_GENERATION_STEP_ID_V1]
  if (step?.candidateHash !== decision.candidateHash || step.confirmation !== decision.action
    || (snapshot.projection.terminalReceiptHash ?? null) !== decision.receiptHash) return undefined
  return { state: decision.action === 'adopt' ? 'committed' as const : 'cancelled' as const,
    result: { ...stored, path: workPath(owner, 'detailed-outline') + '&chapter=' + decision.outlineNodeId } }
}

export async function decideMcpSceneCandidate(owner: Owner, auth: McpAuthorization, input: Decide, operationId: string) {
  const { candidate, outline, status } = await requireMcpSceneCandidate(owner, input)
  const scope = owner.scope
  if (input.decision === 'adopt' && !status.adoptable) throw new McpActionError('invalid_input', new ProjectCopyText('/source_4541de8f15f11155bf2a5601', 'Repair the native candidate before adopting it.'))
  const current = await readMcpSceneOutlineRevision(owner, input.nodeId, outline.expectedRevision)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_b54b2a255c9b99706964cd5e'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const proof = {
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    recordDecision: (snapshot: AgentRunSnapshotV1, postStateHash: string) => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, postStateHash, changedRecords: input.decision === 'adopt' ? 1 : 0, changeCount: 1,
      detailedOutlineDecision: { outlineNodeId: input.nodeId, runId: snapshot.run.id, candidateHash: input.candidateHash,
        action: input.decision, receiptHash: snapshot.projection.terminalReceiptHash ?? null },
    }),
  }
  if (input.decision === 'reject') {
    await rejectDetailedOutlineGenerationCandidateV1({ scope, runId: input.runId, candidate, proof })
  } else {
    const [characters, foreshadows] = await Promise.all([
      readOwnedRows<Character>(scope, 'characters'), readOwnedRows<Foreshadow>(scope, 'foreshadows'),
    ])
    const patch = buildDetailedOutlineCopilotPatchV1({
      raw: candidate.output, operation: candidate.operation, currentScenes: current.detail?.scenes ?? [],
      chapterSummary: current.node.summary, validCharacterIds: new Set(characters.map(row => row.id!)),
      validForeshadowIds: new Set(foreshadows.map(row => row.id!)),
    })
    await commitDetailedOutlineGenerationAdoptionV1({
      scope, runId: input.runId, candidate, output: candidate.output, proof,
      currentSourceSummaryHash: () => hashDetailedOutlineSourceSummaryV1(current.node.summary),
      adopt: async () => {
        const writes = await adopt({ projectId: scope.projectId, scope, target: 'detailedOutlines', mode: 'add', data: { outlineNodeId: input.nodeId, ...patch } })
        if (!writes.written.length || writes.unknown.length || writes.typeErrors.length || writes.fkErrors.length || writes.skipped.length) {
          throw new ProjectCopyError('/source_3db060580633a5c2afbf02dc', 'The exact scene outline patch could not be adopted through the field registry.')
        }
      },
      postState: () => db.detailedOutlines.where('outlineNodeId').equals(input.nodeId).first(),
      postStateMatches: row => detailedOutlinePostStateMatchesPatchV1(row, input.nodeId, patch),
    })
    await useDetailedOutlineStore.getState().loadAll(scope)
  }
  const stored = await recoverMcpSceneDecision(owner, operationId)
  if (!stored) throw new ProjectCopyError('/source_71b3cba18a2852d785b96767', 'The native scene outline decision could not be read back.')
  return stored
}
