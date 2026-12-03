import { readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import { readAgentRunV1 } from '../agent/run/event-store'
import { restoreMasterAgentCandidatesV1 } from '../agent/run/master-durable'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { parseAgentEventPayload, type WorldGroup } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { McpActionError, mcpUnavailable } from './authorization'

export const MCP_MASTER_CONVERSATION = 'master-authoring'

export async function readMcpMasterAuthoringSource(owner: WorkspaceOwnershipResolution, skill: string, requested?: number) {
  const groups = owner.project.enableMultiWorld
    ? (await readOwnedRows<WorldGroup>(owner.scope, 'worldGroups', { owner: 'world' })).map(({ id, name }) => ({ id, name })) : []
  const group = requested === undefined ? undefined : groups.find(group => group.id === requested)
  if (requested !== undefined && !group) throw mcpUnavailable()
  if (owner.project.enableMultiWorld && !group) return { groups, requiresGroup: true, sourceHash: null, pendingRunId: null }
  const worldGroupId = group?.id ?? null
  const revision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
  const conversation = await readActiveAgentConversationV1(owner.scope, MCP_MASTER_CONVERSATION, worldGroupId)
  const events = conversation?.id == null ? [] : await readAgentEvents(conversation.id, owner.scope)
  const decisions = new Set(events.flatMap(event => {
    if (event.kind !== 'confirmation') return []
    const { candidateEventId } = parseAgentEventPayload<{ candidateEventId?: number }>(event, {})
    return candidateEventId === undefined ? [] : [candidateEventId]
  }))
  const pending = [...events].reverse().find(event => event.kind === 'candidate' && event.id != null
    && event.durableRunId != null && !decisions.has(event.id))
  const pendingSkill = pending && parseAgentEventPayload<{ skillId?: string }>(pending, {}).skillId === skill
  return { groups, group, requiresGroup: false, sourceHash: revision.vectorHash,
    pendingRunId: pendingSkill ? pending.durableRunId ?? null : null, pendingOtherCandidate: !!pending && !pendingSkill }
}

async function readMcpOriginalResponses(projectId: number, snapshot: Awaited<ReturnType<typeof readAgentRunV1>>, stepId: string) {
  const responses: { responseHash: string; attempt: number; raw: string }[] = []
  for (const event of snapshot.events) {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'raw-response' || event.payload.stepId !== stepId) continue
    const original = await readAgentRunArtifactExactV1({ projectId, artifactKind: 'raw-response', contentHash: event.payload.contentHash }).catch(() => undefined)
    if (original === undefined) continue
    let envelope: { version?: string; raw?: string } | null
    try { envelope = JSON.parse(original) } catch { continue }
    if (envelope?.version === 'creation-model-response-v1' && typeof envelope.raw === 'string') {
      responses.push({ responseHash: event.payload.contentHash, attempt: event.payload.attempt!, raw: envelope.raw })
    }
  }
  return responses
}

export async function readMcpMasterAuthoringRun(owner: WorkspaceOwnershipResolution, skill: string, runId: number, expectedLastSequence?: number) {
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.contract.executionBindings?.length !== 1 || snapshot.contract.executionBindings[0].skillId !== skill
    || snapshot.run.conversationId == null) throw mcpUnavailable()
  const stale = () => new McpActionError('conflict', 'Read the current native authoring run sequence.')
  if (expectedLastSequence !== undefined && snapshot.projection.lastSequence !== expectedLastSequence) throw stale()
  const master = await restoreMasterAgentCandidatesV1({ scope: owner.scope, runId })
  const task = master.plan.tasks[0]
  if (master.plan.tasks.length !== 1 || task?.skillId !== skill) throw mcpUnavailable()
  const stepId = 'master:' + task.id
  const step = snapshot.projection.steps[stepId]
  if (!step || master.snapshot.projection.lastSequence !== snapshot.projection.lastSequence) throw stale()
  const candidate = master.candidates.find(candidate => candidate.payload.runStepId === stepId)
  const responses = await readMcpOriginalResponses(owner.scope.projectId, snapshot, stepId)
  const summary = { runId, runState: snapshot.projection.state, stepState: step.status, lastSequence: snapshot.projection.lastSequence,
    candidateHash: step.candidateHash ?? null, adoptionHash: step.adoptionHash ?? null, confirmation: step.confirmation ?? null,
    originalResponses: responses.map(({ responseHash, attempt }) => ({ responseHash, attempt })) }
  return { snapshot, task, summary, step, candidate, responses }
}
