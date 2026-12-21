import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { mergeAuthorWorldviewObjects, useWorldviewStore } from '../../stores/worldview'
import { resolveAuthorLengthIntentV1 } from '../ai/author-length-intent'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { appendAgentEvent, getOrCreateAgentConversation, readActiveAgentConversationV1, readAgentEvents } from '../agent/conversation-channel'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { createMasterAgentPlan } from '../agent/orchestrator'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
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
import { parseAgentEventPayload, type WorldGroup, type Worldview } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkContentRevisionRowInTransactionV1, readOwnedRows, readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import {
  assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { applyMcpWorkEditWithReceipt } from './work-edit-receipts'

const CONVERSATION = 'master-authoring'

type Owner = WorkspaceOwnershipResolution
type FieldRequest = McpToolArguments['storyforge_worldview_field_read']
type FieldSave = McpToolArguments['storyforge_worldview_field_save']
type Generate = McpToolArguments['storyforge_worldview_field_generate']
type CandidateRef = Pick<McpToolArguments['storyforge_worldview_candidate_read'], 'runId' | 'candidateHash'>
type RunRef = Pick<McpToolArguments['storyforge_worldview_run_received_read'], 'runId' | 'expectedLastSequence'>

async function selectGroup(owner: Owner, requestedId?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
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

async function readWorldviewRecord(owner: Owner, worldGroupId: number | null, transaction?: Transaction) {
  const rows = transaction
    ? await readWorkContentRevisionRowsInTransactionV1<Worldview>(transaction, owner.scope, 'worldviews', { owner: 'world' })
    : await readOwnedRows<Worldview>(owner.scope, 'worldviews', { owner: 'world' })
  const records = rows.filter(row => (row.worldGroupId ?? null) === worldGroupId)
  if (records.length > 1) throw new McpActionError('conflict', new ProjectCopyText('/source_9de92ac8c21dda5b97385695', 'Resolve the duplicate native worldview records before editing this World.'))
  return records[0]
}

function worldviewRecordRevision(owner: Owner, worldGroupId: number | null, record: Worldview | undefined) {
  return hashCanonicalValueInTransactionV1({ worldId: owner.scope.worldId, worldGroupId, record: record ?? null })
}

export async function listMcpWorldviewFields(owner: Owner, args: McpToolArguments['storyforge_worldview_fields']) {
  const { groups, selected, needsGroup } = await selectGroup(owner, args.worldGroupId)
  const source = needsGroup ? null : await readSources(owner, args.worldGroupId ?? null)
  const worldGroupId = selected?.id ?? null
  const recordRevision = needsGroup ? null : worldviewRecordRevision(owner, worldGroupId, await readWorldviewRecord(owner, worldGroupId))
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
    owner: owner.scope, groups, worldGroupId, requiresGroup: needsGroup, recordRevision,
    sourceHash: source?.sourceHash ?? null, activeRunId: activeRun?.runId ?? null, pendingCandidate,
    fields: WORLDVIEW_GENERATABLE_FIELD_SPECS.map(({ field, aiGeneration }) => ({
      field, ...aiGeneration, hasValue: source ? Boolean(worldviewTargetTextV2(source.baseline.values[field]).trim()) : null,
    })),
  }
}

export async function readMcpWorldviewField(owner: Owner, input: FieldRequest) {
  const { selected, needsGroup } = await selectGroup(owner, input.worldGroupId)
  if (needsGroup) throw new McpActionError('invalid_input', new ProjectCopyText('/source_a98ce95bc15e99b62ff4e46f', 'Choose a group from the authorized World before continuing.'))
  const spec = WORLDVIEW_GENERATABLE_FIELD_SPECS.find(item => item.field === input.field)
  if (!spec) throw new McpActionError('invalid_input', new ProjectCopyText('/source_9dbb60655d1dad4cdeaff41f', 'Choose a registered worldview field.'))
  const worldGroupId = selected?.id ?? null
  const { baseline, sourceHash } = await readSources(owner, worldGroupId)
  if (sourceHash !== input.sourceHash) throw new McpActionError('conflict', new ProjectCopyText('/source_d1cb35e9ce12b8b7646a1e75', 'The worldview sources changed. Read them again.'))
  return { spec, sourceHash, worldGroupId, worldGroupName: selected?.name, value: baseline.values[spec.field] }
}

export async function previewMcpWorldviewSave(owner: Owner, input: FieldSave) {
  const { selected, needsGroup } = await selectGroup(owner, input.worldGroupId)
  if (needsGroup) throw new McpActionError('invalid_input', new ProjectCopyText('/source_f4420a5f0a7d8250f53c654e', 'Choose a group from the authorized World before editing.'))
  const spec = WORLDVIEW_GENERATABLE_FIELD_SPECS.find(item => item.field === input.field)
  if (!spec || (spec.aiGeneration.kind === 'text') !== (typeof input.value === 'string')) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_7d684c1da60a478aa8aef3d8', 'Supply the author value for the registered worldview field.'))
  }
  const worldGroupId = selected?.id ?? null
  const row = await readWorldviewRecord(owner, worldGroupId)
  if (input.expectedRevision !== worldviewRecordRevision(owner, worldGroupId, row)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_1ebeb575eca189cb66598895', 'The saved World record changed. Read its current record revision.'))
  }
  const { field } = spec
  const before = row?.[field]
  let after: NonNullable<Worldview[typeof field]>
  try {
    after = mergeAuthorWorldviewObjects(row, { [field]: input.value })[field] as typeof after
  } catch (error) {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_feef1ce7f0291c6f9690a17b', 'The worldview field value is invalid.'))
  }
  const valueHash = hashCanonicalValueInTransactionV1(after)
  return { field, label: spec.aiGeneration.label, worldGroupId, worldGroupName: selected?.name, row, valueHash,
    beforeText: typeof before === 'string' ? before : JSON.stringify(before, null, 2) ?? '',
    afterText: typeof after === 'string' ? after : JSON.stringify(after, null, 2),
    changed: valueHash !== hashCanonicalValueInTransactionV1(before ?? '') }
}

export async function recoverMcpWorldviewSave(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.worldviewFieldChange) return undefined
  return { ...proof.receipt.worldviewFieldChange, snapshotId: proof.snapshotId,
    recordRevision: proof.receipt.postStateHash, changed: true }
}

export async function saveMcpWorldviewField(owner: Owner, auth: McpAuthorization, input: FieldSave, operationId: string) {
  const { field, label, row, worldGroupId, valueHash, changed } = await previewMcpWorldviewSave(owner, input)
  if (!changed) return { changed, field, worldGroupId, recordId: row?.id ?? null, recordRevision: input.expectedRevision, valueHash }
  const { scope, project } = owner
  return applyMcpWorkEditWithReceipt(() => recoverMcpWorldviewSave(owner, operationId), async () => {
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_5b5820414a4caf82b4ae1ca5', { p0: label }), 'manual', project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await useWorldviewStore.getState().saveWorldview({ id: row?.id, projectId: scope.projectId, worldGroupId, [field]: input.value }, scope, undefined, {
      async assertCurrent(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        const currentProject = await transaction.table('projects').get(scope.projectId)
        if (Boolean(currentProject?.enableMultiWorld) !== (worldGroupId !== null)) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_1e7bc460d0375f609a485923', 'The World’s group settings changed during author review.'))
        }
        if (worldGroupId !== null) {
          const group = await transaction.table('worldGroups').get(worldGroupId)
          if (!group || !await assertWorkContentRevisionRowInTransactionV1(transaction, scope, 'worldGroups', group, { owner: 'world' })) {
            throw mcpUnavailable()
          }
        }
        const actual = await readWorldviewRecord(owner, worldGroupId, transaction)
        if (worldviewRecordRevision(owner, worldGroupId, actual) !== input.expectedRevision) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_c57c946dc12f74e2bcf408e9', 'The saved World record changed during author review.'))
        }
      },
      async record(recordId, transaction) {
        const saved = await readWorldviewRecord(owner, worldGroupId, transaction)
        if (saved?.id !== recordId || hashCanonicalValueInTransactionV1(saved[field]) !== valueHash) {
          throw new ProjectCopyError('/source_e2a2d40e8227c04b6e37f150', 'The exact saved worldview field could not be verified.')
        }
        await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
          operationId, changedRecords: 1, changeCount: 1, postStateHash: worldviewRecordRevision(owner, worldGroupId, saved),
          worldviewFieldChange: { field, worldGroupId, recordId, valueHash },
        }, transaction)
      },
    })
  })
}

export async function prepareMcpWorldviewGeneration(owner: Owner, input: Generate) {
  const current = await readMcpWorldviewField(owner, input)
  const { field, aiGeneration } = current.spec
  if (!aiGeneration.modes.includes(input.mode)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_46114efe0d28a751e8de309d', 'The registered field does not support this mode.'))
  const request = formatWorldviewFieldGenerationRequestV2({ field, mode: input.mode, hint: input.authorInstruction })
  let authorLengthIntent
  try {
    authorLengthIntent = resolveAuthorLengthIntentV1({
      basis: input.mode === 'expand' ? 'additional-text' : 'final-text', instruction: input.authorInstruction,
    })
  } catch {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_0a3ba4f57f7848d02317b35c', 'The author’s length requirement could not be interpreted.'))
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
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId, purpose: CONVERSATION, title: getProjectCopy().text('/source_3aeb3b8cc9a4c82445a12fb4') })
    const conversationId = conversation.id!
    if (await findEndableWorldviewRunV2({ scope, conversationId })) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_0e48ab7eb49bec9d619aae27', 'Resolve the current worldview run before starting another.'))
    }
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'message', role: 'user', content: prepared.request })
    await appendAgentEvent({ projectId: scope.projectId, conversationId, scope, kind: 'plan', content: prepared.plan.summary, payload: prepared.plan })
    const { runId, candidates } = await runWorldviewFieldMasterV2({
      scope, worldGroupId, conversationId, plan: prepared.plan, signal: auth.signal,
      authority: { onRunPrepared, assertMayDispatch },
    })
    if (!candidates.length) throw new ProjectCopyError('/source_89157e412570efb3927d8183', 'The original run has no candidate. Read its native status before taking another action.')
    return (await getMcpWorldviewCandidate(owner, runId)).status
  })
}

export async function getMcpWorldviewCandidate(owner: Owner, runId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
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
  if (current.status.lastSequence !== ref.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_27477dc2e08b6ae1072ee33e', 'The native run advanced. Read the current status.'))
  const { selected, needsGroup } = await selectGroup(owner, current.status.worldGroupId ?? undefined)
  if (needsGroup) throw mcpUnavailable()
  if (requireEndable && !['planned', 'running', 'paused', 'recovering'].includes(current.status.runState)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f2821aa643232534b19ebe7a', 'This run is no longer eligible for ending.'))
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
        locale: getLang(),
      ...ref, scope: owner.scope, conversationId: current.run.root.conversationId, worldGroupId: current.status.worldGroupId,
      authority: { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) },
    })
    const result = await recoverMcpWorldviewEnd(owner, ref.runId, operationId)
    if (!result) throw new ProjectCopyError('/source_0d431f825cbd615449bf27de', 'The exact native end receipt could not be read.')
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
  if (status.candidateHash !== ref.candidateHash) throw new McpActionError('conflict', new ProjectCopyText('/source_4e7a8971df3dd2263692906c', 'Read the current native candidate again.'))
  const { selected, needsGroup } = await selectGroup(owner, status.worldGroupId ?? undefined)
  if (needsGroup) throw mcpUnavailable()
  return { run, candidate, eventId: candidate.event.id, status, worldGroupName: selected?.name }
}

export function checkMcpWorldviewRevision(current: Awaited<ReturnType<typeof checkMcpWorldviewCandidate>>, draft: string) {
  try {
    if (current.candidate.draft === draft) throw new ProjectCopyError('/source_d6122b917cb635eb90e311d2', 'Draft is unchanged.')
    const proposed = readWorldviewCandidateV2(current.run.root, draft)
    if (proposed.field !== current.status.field) throw new ProjectCopyError('/source_fb073579eed9da4fdd045469', 'The native target field changed.')
    return proposed
  } catch {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_d93cfdecc0f68ee069096b06', 'Supply a changed native JSON draft for this exact worldview field.'))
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
    if (current.status.runState !== 'awaiting_confirmation') throw new McpActionError('conflict', new ProjectCopyText('/source_5c715e96e744c9cf14db6cf4', 'This candidate is no longer awaiting author review.'))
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
        throw new McpActionError('conflict', new ProjectCopyText('/source_20a431c4d97c0ebca4773697', 'Edit or reject this incomplete candidate before adopting it.'))
      }
      await adoptWorldviewMasterCandidateV2(nativeRef)
    } else {
      await rejectWorldviewMasterCandidateV2(nativeRef)
    }
    const receipt = await recoverMcpWorldviewDecision(owner, input.runId, operationId, action)
    if (!receipt) throw new ProjectCopyError('/source_df444b55599f7f80d1f98ea7', 'The original candidate result could not be verified.')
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
