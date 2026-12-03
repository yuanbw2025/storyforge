import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { resolveAuthorLengthIntentV1 } from '../ai/author-length-intent'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { appendAgentEvent, getOrCreateAgentConversation, readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan } from '../agent/orchestrator'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  adoptWorldviewMasterCandidateV2, endWorldviewMasterRunV2, findEndableWorldviewRunV2, readWorldviewReceivedContentV2,
  rejectWorldviewMasterCandidateV2, restoreWorldviewFieldMasterV2,
  reviseWorldviewMasterCandidateV2, runWorldviewFieldMasterV2, verifyWorldviewMasterV2, WORLDVIEW_FIELD_MODEL_CATEGORY_V2,
} from '../agent/run/worldview-field-v2-durable'
import { formatWorldviewFieldGenerationRequestV2, type WorldviewFieldCopilotSnapshot } from '../agent/worldview-field-copilot'
import { WORLDVIEW_FIELD_SKILL_V2, WORLDVIEW_FULL_SOURCE_KEYS_V2, worldviewTargetTextV2 } from '../agent/worldview-field-v2-contract'
import { readWorldviewCandidateV2 } from '../agent/worldview-expansion-runtime'
import { captureRegisteredContextSourceV2 } from '../registry/assemble-context'
import { WORLDVIEW_GENERATABLE_FIELD_SPECS } from '../registry/field-registry'
import { parseAgentEventPayload, type WorldGroup } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import {
  assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'

const CONVERSATION = 'master-authoring'

type Owner = WorkspaceOwnershipResolution
type FieldRequest = McpToolArguments['storyforge_worldview_field_read']
type Generate = McpToolArguments['storyforge_worldview_field_generate']
type CandidateRef = Pick<McpToolArguments['storyforge_worldview_candidate_read'], 'runId' | 'candidateHash'>
type RunRef = Pick<McpToolArguments['storyforge_worldview_run_received_read'], 'runId' | 'expectedLastSequence'>

function assertLongform({ project, work }: Owner) {
  if (project.workspacePurpose !== 'independent-work' || work.kind !== 'novel' || work.novelProfile === 'short') throw mcpUnavailable()
}

async function selectGroup(owner: Owner, requestedId?: number) {
  assertLongform(owner)
  const groups = owner.project.enableMultiWorld
    ? (await readOwnedRows<WorldGroup>(owner.scope, 'worldGroups', { owner: 'world' }))
      .map(({ id, name }) => ({ id, name }))
    : []
  const selected = groups.find(group => group.id === requestedId)
  if (requestedId !== undefined && !selected) throw mcpUnavailable()
  return { groups, selected, needsGroup: !!owner.project.enableMultiWorld && !selected }
}

async function readSources(owner: Owner, worldGroupId: number | null) {
  const captures = await Promise.all(WORLDVIEW_FULL_SOURCE_KEYS_V2.slice(1).map(sourceKey => captureRegisteredContextSourceV2({
    sourceKey, context: { projectId: owner.scope.projectId, scope: owner.scope, worldGroupId },
  })))
  return {
    sourceHash: await hashCanonicalValue(captures.map(source => source.sourceAuthorityHash)),
    baseline: JSON.parse(captures[0].rawText) as Omit<WorldviewFieldCopilotSnapshot, 'serialized'>,
  }
}

export async function listMcpWorldviewFields(owner: Owner, args: McpToolArguments['storyforge_worldview_fields']) {
  const { groups, selected, needsGroup } = await selectGroup(owner, args.worldGroupId)
  const source = needsGroup ? null : await readSources(owner, args.worldGroupId ?? null)
  const conversation = needsGroup ? null : await readActiveAgentConversationV1(owner.scope, CONVERSATION, args.worldGroupId ?? null)
  const activeRun = conversation?.id == null ? null : await findEndableWorldviewRunV2({ scope: owner.scope, conversationId: conversation.id })
  const activity = conversation?.id == null ? [] : await readAgentEvents(conversation.id, owner.scope)
  const decisions = new Set(activity.filter(event => event.kind === 'confirmation')
    .map(event => parseAgentEventPayload<{ candidateEventId?: number }>(event, {}).candidateEventId))
  const pendingEvent = [...activity].reverse().find(event => event.kind === 'candidate' && event.durableRunId != null
    && !decisions.has(event.id) && parseAgentEventPayload<{ skillId?: string }>(event, {}).skillId === WORLDVIEW_FIELD_SKILL_V2)
  const pendingCandidate = pendingEvent?.durableRunId == null ? null
    : (await getMcpWorldviewCandidate(owner, pendingEvent.durableRunId)).status
  return {
    owner: owner.scope, groups, worldGroupId: selected?.id ?? null, requiresGroup: needsGroup,
    sourceHash: source?.sourceHash ?? null, activeRunId: activeRun?.runId ?? null, pendingCandidate,
    fields: WORLDVIEW_GENERATABLE_FIELD_SPECS.map(({ field, aiGeneration }) => ({
      field, ...aiGeneration, hasValue: source ? Boolean(worldviewTargetTextV2(source.baseline.values[field]).trim()) : null,
    })),
  }
}

export async function readMcpWorldviewField(owner: Owner, input: FieldRequest) {
  const { selected, needsGroup } = await selectGroup(owner, input.worldGroupId)
  if (needsGroup) throw new McpActionError('invalid_input', 'Choose a group from the authorized World before continuing.')
  const spec = WORLDVIEW_GENERATABLE_FIELD_SPECS.find(item => item.field === input.field)
  if (!spec) throw new McpActionError('invalid_input', 'Choose a registered worldview field.')
  const worldGroupId = selected?.id ?? null
  const { baseline, sourceHash } = await readSources(owner, worldGroupId)
  if (sourceHash !== input.sourceHash) throw new McpActionError('conflict', 'The worldview sources changed. Read them again.')
  return { spec, sourceHash, worldGroupId, worldGroupName: selected?.name, value: baseline.values[spec.field] }
}

export async function prepareMcpWorldviewGeneration(owner: Owner, input: Generate) {
  const current = await readMcpWorldviewField(owner, input)
  const { field, aiGeneration } = current.spec
  if (!aiGeneration.modes.includes(input.mode)) throw new McpActionError('invalid_input', 'The registered field does not support this mode.')
  const request = formatWorldviewFieldGenerationRequestV2({ field, mode: input.mode, hint: input.authorInstruction })
  let authorLengthIntent
  try {
    authorLengthIntent = resolveAuthorLengthIntentV1({
      basis: input.mode === 'expand' ? 'additional-text' : 'final-text', instruction: input.authorInstruction,
    })
  } catch {
    throw new McpActionError('invalid_input', 'The author’s length requirement could not be interpreted.')
  }
  const plan = await createMasterAgentPlan({
    projectId: owner.scope.projectId, scope: owner.scope, worldGroupId: current.worldGroupId, request,
    pinnedTask: { agentId: 'world-origin', skillId: WORLDVIEW_FIELD_SKILL_V2, targetField: field, instruction: request, authorLengthIntent },
  })
  return { current, request, plan, category: WORLDVIEW_FIELD_MODEL_CATEGORY_V2 }
}

export async function generateMcpWorldviewCandidate(
  owner: Owner, auth: McpAuthorization, input: Generate, prepared: Awaited<ReturnType<typeof prepareMcpWorldviewGeneration>>,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>,
) {
  const { worldGroupId } = prepared.current
  return withSavedMasterCopilotV1(owner.scope, worldGroupId, async () => {
    const assertMayDispatch = async () => {
      await flushPendingEditsV1()
      await readMcpWorldviewField(await readAuthorizedWorkspace(auth), input)
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    }
    await assertMayDispatch()
    const scope = owner.scope
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId, purpose: CONVERSATION, title: '创作总控' })
    const conversationId = conversation.id!
    if (await findEndableWorldviewRunV2({ scope, conversationId })) {
      throw new McpActionError('conflict', 'Resolve the current worldview run before starting another.')
    }
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'message', role: 'user', content: prepared.request })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'plan', content: prepared.plan.summary, payload: prepared.plan })
    const { runId, candidates } = await runWorldviewFieldMasterV2({
      scope, worldGroupId, conversationId, plan: prepared.plan, signal: auth.signal,
      authority: { onRunPrepared, assertMayDispatch },
    })
    if (!candidates.length) throw new Error('The original run has no candidate. Read its native status before taking another action.')
    return (await getMcpWorldviewCandidate(owner, runId)).status
  })
}

export async function getMcpWorldviewCandidate(owner: Owner, runId: number) {
  assertLongform(owner)
  const run = await restoreWorldviewFieldMasterV2(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const [candidate] = run.candidates
  const candidateEvidence = candidate?.payload.worldviewFieldV2
  return {
    run, candidate,
    status: {
      runId, field: run.root.task.targetField, worldGroupId: run.root.worldGroupId, operation: run.root.operation,
      runState: run.snapshot.projection.state, lastSequence: run.snapshot.projection.lastSequence, lengthPlan: run.root.lengthPlan,
      candidateHash: candidate?.payload.candidateHash ?? null, disposition: candidateEvidence?.disposition ?? null,
      lengthObservation: candidateEvidence?.lengthObservation ?? null,
      contextManifestHash: candidate?.payload.contextManifestHash ?? null,
    },
  }
}

export async function checkMcpWorldviewRun(owner: Owner, ref: RunRef, requireEndable: boolean) {
  const current = await getMcpWorldviewCandidate(owner, ref.runId)
  if (current.status.lastSequence !== ref.expectedLastSequence) throw new McpActionError('conflict', 'The native run advanced. Read the current status.')
  const { selected, needsGroup } = await selectGroup(owner, current.status.worldGroupId ?? undefined)
  if (needsGroup) throw mcpUnavailable()
  if (requireEndable && !['planned', 'running', 'paused', 'recovering'].includes(current.status.runState)) {
    throw new McpActionError('conflict', 'This run is no longer eligible for ending.')
  }
  return { ...current, worldGroupName: selected?.name }
}

export async function readMcpWorldviewResponse(owner: Owner, ref: RunRef) {
  const current = await checkMcpWorldviewRun(owner, ref, false)
  const received = await readWorldviewReceivedContentV2({
    scope: owner.scope, ...ref, conversationId: current.run.root.conversationId,
    worldGroupId: current.status.worldGroupId, field: current.status.field,
  })
  if (!received) throw mcpUnavailable()
  await checkMcpWorldviewRun(owner, ref, false)
  return received
}

export async function endMcpWorldviewRun(owner: Owner, auth: McpAuthorization, ref: RunRef, operationId: string) {
  const before = await checkMcpWorldviewRun(owner, ref, true)
  return withSavedMasterCopilotV1(owner.scope, before.status.worldGroupId, async () => {
    const current = await checkMcpWorldviewRun(await readAuthorizedWorkspace(auth), ref, true)
    await endWorldviewMasterRunV2({
      ...ref, scope: owner.scope, conversationId: current.run.root.conversationId, worldGroupId: current.status.worldGroupId,
      authority: { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) },
    })
    const result = await recoverMcpWorldviewEnd(owner, ref.runId, operationId)
    if (!result) throw new Error('The exact native end receipt could not be read.')
    return result
  })
}

export async function recoverMcpWorldviewEnd(owner: Owner, runId: number, operationId: string) {
  const current = await getMcpWorldviewCandidate(owner, runId)
  if (current.status.runState !== 'cancelled') return undefined
  const events = await readAgentEvents(current.run.root.conversationId, owner.scope)
  const recorded = events.some(event => {
    if (event.durableRunId !== runId || event.kind !== 'message') return false
    const payload = parseAgentEventPayload<{ type?: string; operationId?: string }>(event, {})
    return payload.type === 'worldview-field-author-ended-v2' && payload.operationId === operationId
  })
  return recorded ? { state: 'cancelled' as const, result: current.status } : undefined
}

export async function checkMcpWorldviewCandidate(owner: Owner, ref: CandidateRef) {
  const { run, candidate, status } = await getMcpWorldviewCandidate(owner, ref.runId)
  if (!candidate || candidate.event.id == null) throw mcpUnavailable()
  if (status.candidateHash !== ref.candidateHash) throw new McpActionError('conflict', 'Read the current native candidate again.')
  const { selected, needsGroup } = await selectGroup(owner, status.worldGroupId ?? undefined)
  if (needsGroup) throw mcpUnavailable()
  return { run, candidate, eventId: candidate.event.id, status, worldGroupName: selected?.name }
}

export function checkMcpWorldviewRevision(current: Awaited<ReturnType<typeof checkMcpWorldviewCandidate>>, draft: string) {
  try {
    if (current.candidate.draft === draft) throw new Error('Draft is unchanged.')
    const proposed = readWorldviewCandidateV2(current.run.root, draft)
    if (proposed.field !== current.status.field) throw new Error('The native target field changed.')
    return proposed
  } catch {
    throw new McpActionError('invalid_input', 'Supply a changed native JSON draft for this exact worldview field.')
  }
}

export async function decideMcpWorldviewCandidate(
  owner: Owner, auth: McpAuthorization, input: CandidateRef, action: 'revise' | 'adopt' | 'reject', operationId: string, draft?: string,
) {
  const original = await checkMcpWorldviewCandidate(owner, input)
  return withSavedMasterCopilotV1(owner.scope, original.status.worldGroupId, async assertDraftSaved => {
    const current = await checkMcpWorldviewCandidate(await readAuthorizedWorkspace(auth), input)
    const assertSaved = () => assertDraftSaved(current.run.root.conversationId, current.eventId)
    assertSaved()
    if (current.status.runState !== 'awaiting_confirmation') throw new McpActionError('conflict', 'This candidate is no longer awaiting author review.')
    const authority = {
      candidateHash: input.candidateHash, operationId,
      assertMayCommit: async () => { await assertWorkspaceCommitAuthority(auth); assertSaved() },
    }
    const nativeRef = { scope: owner.scope, runId: input.runId, candidateEventId: current.eventId, authority }
    if (action === 'revise' && draft !== undefined) {
      checkMcpWorldviewRevision(current, draft)
      await reviseWorldviewMasterCandidateV2({ scope: owner.scope, eventId: current.eventId, draft, authority })
    } else if (action === 'adopt') {
      if (current.status.disposition === 'needs-attention') {
        throw new McpActionError('conflict', 'Edit or reject this incomplete candidate before adopting it.')
      }
      await adoptWorldviewMasterCandidateV2(nativeRef)
    } else {
      await rejectWorldviewMasterCandidateV2(nativeRef)
    }
    const receipt = await recoverMcpWorldviewDecision(owner, input.runId, operationId, action)
    if (!receipt) throw new Error('The original candidate result could not be verified.')
    return receipt
  })
}

export async function recoverMcpWorldviewDecision(owner: Owner, runId: number, operationId: string, action: 'revise' | 'adopt' | 'reject') {
  const actual = await getMcpWorldviewCandidate(owner, runId)
  const events = await readAgentEvents(actual.run.root.conversationId, owner.scope)
  const recorded = events.find(event => {
    if (event.durableRunId !== runId || event.kind !== (action === 'revise' ? 'task' : 'confirmation')) return false
    const record = parseAgentEventPayload<{ operationId?: string; candidateEventId?: number; decision?: string }>(event, {})
    return record.operationId === operationId && record.candidateEventId === actual.candidate?.event.id
      && record.decision === ({ adopt: 'adopted', reject: 'rejected', revise: 'revised' } as const)[action]
  })
  if (!recorded) return undefined
  if (action === 'revise') {
    const { candidateHash } = parseAgentEventPayload<{ candidateHash?: string }>(recorded, {})
    if (!candidateHash) return undefined
    return { state: 'candidate_ready' as const, result: { ...actual.status, revisedCandidateHash: candidateHash } }
  }
  if (action === 'reject') return { state: 'cancelled' as const, result: actual.status }
  const verified = await verifyWorldviewMasterV2({ scope: owner.scope, runId })
  if (!verified.accepted) return undefined
  const checked = await getMcpWorldviewCandidate(owner, runId)
  const adoptionHash = checked.candidate?.payload.runStepId
    ? verified.snapshot.projection.steps[checked.candidate.payload.runStepId]?.adoptionHash : undefined
  const receiptHash = verified.snapshot.events.find(event => event.type === 'verification.accepted')?.payload.receiptHash
  if (!adoptionHash || !receiptHash) return undefined
  return { state: 'committed' as const, result: { ...checked.status, adoptionHash, receiptHash } }
}
