import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import {
  describeTextOpenWorldCreatorEditTargetV1,
  readTextOpenWorldCreatorArtifactEditRunV1, readTextOpenWorldCreatorIntakeClosureV1, type TextOpenWorldCreatorArtifactEditGenerationInputV1,
} from '../open-world/creator-artifact-edit'
import type { TextOpenWorldCreatorEditFieldV1, TextOpenWorldCreatorEditPatchOperationV1 } from '../open-world/creator-artifact-edit-contract'
import {
  abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeV1, cancelTextOpenWorldCreatorArtifactEditIntakeV1,
  confirmTextOpenWorldCreatorArtifactEditIntentV1, generateTextOpenWorldCreatorArtifactEditCandidateV1,
  prepareTextOpenWorldCreatorArtifactEditV1, rejectTextOpenWorldCreatorArtifactEditCandidateV1,
  resumeTextOpenWorldCreatorArtifactEditIntakeV1, reviseTextOpenWorldCreatorArtifactEditCandidateV1,
} from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { requireOwnedCreatorBuild, requireReadableCreatorBuild } from './open-world-creator-build'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_open_world_creator_edit_target']
type Generate = McpToolArguments['storyforge_open_world_creator_edit_generate']
type Run = McpToolArguments['storyforge_open_world_creator_edit_state']
type Evidence = McpToolArguments['storyforge_open_world_creator_edit_evidence']
type Control = McpToolArguments['storyforge_open_world_creator_edit_control']
export type McpCreatorEditAcknowledgement = { warningCodes?: string[]; possibleCharge?: boolean }
type IntakeClosureKind = 'cancel-intake' | 'abandon-unknown'
export interface McpCreatorEditIntakeClosure {
  kind: IntakeClosureKind
  expectedSequence: number
  intakeHash: string
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_2765a128beca572457ea6bab', 'Select the verified Creator edit target and its exact current hashes.'))

async function selectTarget(owner: Owner, input: Target & { baseDraftHash?: string }) {
  await requireReadableCreatorBuild(owner, input)
  const selection = { scope: owner.scope, productionId: input.productionId, buildId: input.buildId,
    expectedSnapshotHash: input.snapshotHash, artifactKey: input.artifactKey, entityIdentity: input.entityIdentity }
  return selection
}

function summarizeTarget(input: Target & { baseDraftHash?: string }, context: Awaited<ReturnType<typeof prepareTextOpenWorldCreatorArtifactEditV1>>) {
  if (input.baseDraftHash !== undefined && context.baseDraftHash !== input.baseDraftHash) throw changed()
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: context.build.buildNumber,
    snapshotHash: context.governanceSnapshotHash, target: context.target, baseDraftHash: context.baseDraftHash,
    baseGroupHash: context.ownerSiblingGroup.baseGroupHash, semanticDraftHash: context.semanticDraftHash,
    editableFields: context.editableFields.map(({ fieldId, label, valueKind, baseValueHash, maximumUtf8Bytes }) =>
      ({ fieldId, label, valueKind, baseValueHash, maximumUtf8Bytes })) }
}

async function prepareTarget(owner: Owner, input: Target & { baseDraftHash?: string }) {
  const selection = await selectTarget(owner, input)
  const context = await prepareTextOpenWorldCreatorArtifactEditV1(selection).catch(() => { throw changed() })
  return { selection, context, summary: summarizeTarget(input, context) }
}

export async function readMcpCreatorEditTarget(owner: Owner, input: Target) {
  const selection = await selectTarget(owner, input)
  const { context, relatedRuns } = await describeTextOpenWorldCreatorEditTargetV1(selection).catch(() => { throw changed() })
  return { ...summarizeTarget(input, context), relatedRuns }
}

export async function readMcpCreatorEditBasis(owner: Owner, input: McpToolArguments['storyforge_open_world_creator_edit_basis_read']) {
  const { context, summary } = await prepareTarget(owner, input)
  return { summary, basis: context.semanticDraft }
}

type EditContext = Awaited<ReturnType<typeof prepareTextOpenWorldCreatorArtifactEditV1>>
export type McpCreatorFieldReview = {
  fieldId: string; label: string; pointer: string; base: unknown; value: unknown
}

// The application displays these values only in the local author dialog. Clients
// still need a separate approved basis read to disclose any original fields.
function compareFields(context: EditContext, operations: TextOpenWorldCreatorEditPatchOperationV1[]): McpCreatorFieldReview[] {
  assertEditFields(context.editableFields, operations)
  const current = new Map(context.semanticDraft.fields.map(field => [field.fieldId, field.value]))
  const descriptors = new Map(context.editableFields.map(field => [field.fieldId, field]))
  return operations.map(({ fieldId, value }) => {
    const descriptor = descriptors.get(fieldId)
    if (!descriptor || !current.has(fieldId)) throw changed()
    return { fieldId, label: descriptor.label, pointer: descriptor.jsonPointer, base: current.get(fieldId), value }
  })
}

export async function checkMcpCreatorEditGeneration(owner: Owner, input: Generate) {
  await requireOwnedCreatorBuild(owner, input)
  const target = await prepareTarget(owner, input)
  const fields = input.edit.mode === 'direct' ? compareFields(target.context, input.edit.operations) : undefined
  return { ...target, review: { target: target.summary.target, baseDraftHash: target.summary.baseDraftHash, edit: input.edit, fields } }
}

function assertEditFields(known: Array<Pick<TextOpenWorldCreatorEditFieldV1, 'fieldId' | 'baseValueHash'>>, operations: TextOpenWorldCreatorEditPatchOperationV1[]) {
  const fields = new Map(known.map(field => [field.fieldId, field.baseValueHash]))
  const seen = new Set(operations.map(operation => operation.fieldId))
  if (seen.size !== operations.length || operations.some(operation => fields.get(operation.fieldId) !== operation.baseValueHash)) throw changed()
}

async function readEditRun(owner: Owner, input: Run) {
  await requireReadableCreatorBuild(owner, input)
  const native = await readTextOpenWorldCreatorArtifactEditRunV1(owner.scope, input.runId).catch(() => { throw changed() })
  if (!native || native.snapshot.run.productBuildId !== input.buildId || native.snapshot.run.id !== input.runId) throw changed()
  const candidate = native.state?.candidate
  const intake = native.intake?.checkpoint.intake
  if ((candidate?.production.productionId ?? intake?.selection.productionId) !== input.productionId) throw changed()
  return { native, summary: { productionId: input.productionId, buildId: input.buildId, runId: input.runId,
    runState: native.snapshot.projection.state, sequence: native.snapshot.projection.lastSequence,
    mode: candidate?.mode ?? intake?.mode, target: candidate?.target ?? (intake && { artifactKey: intake.selection.artifactKey,
      entityIdentity: intake.selection.entityIdentity }), candidateHash: candidate?.candidateHash ?? null,
    candidateStatus: candidate?.status ?? null, rawResponseHash: native.rawResponseHash, intentHash: native.state?.intent?.intentHash ?? null,
    validationHash: candidate?.validation.validationHash ?? null, intakeHash: intake?.intakeHash ?? null,
    terminalReceiptHash: native.state?.terminalReceipt?.receiptHash ?? null, verificationReceiptHash: native.state?.verificationReceipt?.receiptHash ?? null,
    modelDispatch: native.modelRequested ? (native.modelResultRecorded ? 'result-recorded' : 'outcome-unknown') : 'undispatched',
  } }
}

export async function readMcpCreatorEditState(owner: Owner, input: Run) {
  return (await readEditRun(owner, input)).summary
}

export async function checkMcpCreatorEditEvidence(owner: Owner, input: Evidence) {
  const { summary, native } = await readEditRun(owner, input)
  if ((input.kind === 'candidate' ? summary.candidateHash : summary.rawResponseHash) !== input.evidenceHash) throw changed()
  return { summary, native }
}

export async function readMcpCreatorEditEvidence(owner: Owner, input: Evidence) {
  const { summary, native } = await checkMcpCreatorEditEvidence(owner, input)
  const candidate = input.kind === 'candidate'
  const content = candidate ? JSON.stringify(native.state!.candidate) : await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId,
    artifactKind: 'raw-response', contentHash: input.evidenceHash })
  return { summary, content, mimeType: candidate ? 'application/json' : 'text/plain', filename: candidate
    ? 'storyforge-open-world-edit-candidate.json' : 'storyforge-open-world-edit-original-response.txt' }
}

export async function generateMcpCreatorEdit(owner: Owner, auth: McpAuthorization, input: Generate,
  recordRun: (runId: number) => Promise<void>, model?: Awaited<ReturnType<typeof captureMcpModel>>) {
  const { selection } = await checkMcpCreatorEditGeneration(owner, input)
  const onDurableBoundary: NonNullable<TextOpenWorldCreatorArtifactEditGenerationInputV1['onDurableBoundary']> = async (boundary, snapshot) => {
    await readAuthorizedWorkspace(auth)
    if (boundary === 'intake.checkpoint') await recordRun(snapshot.run.id)
    if (input.edit.mode === 'agent' && boundary === 'request.recorded') await assertMcpModelUnchanged(model)
  }
  if (input.edit.mode === 'agent') await assertMcpModelUnchanged(model)
  const result = await generateTextOpenWorldCreatorArtifactEditCandidateV1({ ...input.edit, selection, signal: auth.signal, onDurableBoundary })
  const runId = result.snapshot.run.id
  await recordRun(runId)
  const actual = await readMcpCreatorEditState(await readAuthorizedWorkspace(auth), { ...input, runId })
  if (actual.candidateHash !== result.candidate.candidateHash) throw changed()
  return actual
}

export async function checkMcpCreatorEditControl(owner: Owner, input: Control) {
  await requireOwnedCreatorBuild(owner, input)
  const { native, summary } = await readEditRun(owner, input)
  if (summary.sequence !== input.expectedSequence) throw changed()
  const { decision } = input
  if ('candidateHash' in decision) {
    const candidate = native.state?.candidate
    if (!candidate || candidate.candidateHash !== decision.candidateHash) throw changed()
    const warningIssues = decision.kind === 'confirm' ? candidate.validation.issues.filter(issue => issue.severity === 'warning') : []
    const warnings = [...new Set(warningIssues.map(issue => issue.code))].map(code => ({ code,
      messages: [...new Set(warningIssues.filter(issue => issue.code === code).map(issue => issue.message))] }))
    const selection = { scope: owner.scope, productionId: input.productionId, buildId: input.buildId,
      expectedSnapshotHash: candidate.governanceSnapshotHash, artifactKey: candidate.target.artifactKey, entityIdentity: candidate.target.entityIdentity }
    // A superseded candidate can still be rejected without reopening the original.
    const context = await prepareTextOpenWorldCreatorArtifactEditV1(selection).catch(() => undefined)
    const sameDraft = context && context.baseDraftHash === candidate.baseDraftHash
    if (!sameDraft && decision.kind !== 'reject') throw changed()
    const proposedFields = sameDraft ? compareFields(context, candidate.patch.operations)
      : candidate.patch.operations.map(({ fieldId, value }) => {
        const field = candidate.editableFields.find(item => item.fieldId === fieldId)
        return { fieldId, label: field?.label ?? fieldId, pointer: field?.jsonPointer ?? '', base: undefined, value }
      })
    const revisedFields = sameDraft && decision.kind === 'revise' ? compareFields(context, decision.operations) : undefined
    return { selection, review: { decision, mode: candidate.mode, target: summary.target, warnings,
      proposedFields, revisedFields, unavailableBase: !sameDraft, sendsModel: false } }
  }
  const intake = native.intake?.checkpoint.intake
  if (!intake || intake.intakeHash !== decision.intakeHash || ['cancelled', 'failed', 'completed'].includes(summary.runState)) throw changed()
  if (decision.kind === 'cancel-intake' && native.modelRequested) throw changed()
  if (decision.kind === 'abandon-unknown' && (!native.modelRequested || native.modelResultRecorded)) throw changed()
  if (decision.kind === 'resume' && native.modelRequested && !native.modelResultRecorded) throw changed()
  return { selection: intake.selection, review: { decision, mode: intake.mode, target: summary.target, warnings: [],
    proposedFields: undefined, revisedFields: undefined, unavailableBase: false, sendsModel: decision.kind === 'resume' && intake.mode === 'agent' && !native.modelRequested } }
}

export function creatorEditAcknowledged(review: Awaited<ReturnType<typeof checkMcpCreatorEditControl>>['review'], input?: McpCreatorEditAcknowledgement) {
  if (review.decision.kind === 'abandon-unknown') return input?.possibleCharge === true
  const codes = new Set(input?.warningCodes ?? [])
  return codes.size === review.warnings.length && review.warnings.every(warning => codes.has(warning.code))
}

export async function recoverMcpCreatorEditIntakeClosure(owner: Owner, input: Run, witness: McpCreatorEditIntakeClosure) {
  const { native, summary } = await readEditRun(owner, input)
  if (summary.intakeHash !== witness.intakeHash) return undefined
  const closure = await readTextOpenWorldCreatorIntakeClosureV1({ scope: owner.scope, snapshot: native.snapshot,
    expectedSequence: witness.expectedSequence, kind: witness.kind })
  if (!closure) return undefined
  return { state: 'committed' as const, result: { ...summary, closure } }
}

export async function applyMcpCreatorEditControl(owner: Owner, auth: McpAuthorization, input: Control,
  acknowledgement?: McpCreatorEditAcknowledgement, model?: Awaited<ReturnType<typeof captureMcpModel>>) {
  const { selection, review } = await checkMcpCreatorEditControl(owner, input)
  if (!creatorEditAcknowledged(review, acknowledgement)) throw mcpUnavailable()
  const request = { selection, runId: input.runId }
  const onDurableBoundary: NonNullable<TextOpenWorldCreatorArtifactEditGenerationInputV1['onDurableBoundary']> = async boundary => {
    await readAuthorizedWorkspace(auth)
    if (review.sendsModel && boundary === 'request.recorded') await assertMcpModelUnchanged(model)
  }
  if (review.sendsModel) await assertMcpModelUnchanged(model)
  await readAuthorizedWorkspace(auth)
  const { decision } = input
  if (decision.kind === 'cancel-intake' || decision.kind === 'abandon-unknown') {
    const assertCommitAuthority = (transaction: Transaction) => {
      guardMcpTransaction(auth, transaction)
      return assertWorkspaceCommitAuthority(auth, transaction)
    }
    const terminal = { ...request, expectedSequence: input.expectedSequence, assertCommitAuthority }
    if (decision.kind === 'cancel-intake') await cancelTextOpenWorldCreatorArtifactEditIntakeV1(terminal)
    else await abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeV1({ ...terminal, acknowledgePossibleCharge: true })
    const result = await recoverMcpCreatorEditIntakeClosure(await readAuthorizedWorkspace(auth), input,
      { kind: decision.kind, intakeHash: decision.intakeHash, expectedSequence: input.expectedSequence })
    if (!result) throw changed()
    return result
  }
  switch (decision.kind) {
    case 'revise':
      await reviseTextOpenWorldCreatorArtifactEditCandidateV1({ ...request, expectedCandidateHash: decision.candidateHash,
        operations: decision.operations, onDurableBoundary })
      break
    case 'confirm':
      await confirmTextOpenWorldCreatorArtifactEditIntentV1({ ...request, expectedCandidateHash: decision.candidateHash,
        warningAcknowledgementCodes: acknowledgement?.warningCodes ?? [], onDurableBoundary,
        assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
      break
    case 'reject':
      await rejectTextOpenWorldCreatorArtifactEditCandidateV1({ ...request, expectedCandidateHash: decision.candidateHash })
      break
    case 'resume':
      await resumeTextOpenWorldCreatorArtifactEditIntakeV1({ ...request, signal: auth.signal, onDurableBoundary })
      break
  }
  const result = await readMcpCreatorEditState(await readAuthorizedWorkspace(auth), input)
  return { state: decision.kind === 'revise' || decision.kind === 'resume' ? 'candidate_ready' as const : 'committed' as const, result }
}
