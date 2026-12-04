import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import {
  readTextOpenWorldCreatorArtifactEditRunV1, type TextOpenWorldCreatorArtifactEditGenerationInputV1,
} from '../open-world/creator-artifact-edit'
import { generateTextOpenWorldCreatorArtifactEditCandidateV1, prepareTextOpenWorldCreatorArtifactEditV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { requireOwnedCreatorBuild } from './open-world-creator-build'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_open_world_creator_edit_target']
type Generate = McpToolArguments['storyforge_open_world_creator_edit_generate']
type Run = McpToolArguments['storyforge_open_world_creator_edit_state']
type Evidence = McpToolArguments['storyforge_open_world_creator_edit_evidence']

const changed = () => new McpActionError('conflict', 'Select the verified Creator edit target and its exact current hashes.')

async function prepareTarget(owner: Owner, input: Target & { baseDraftHash?: string }) {
  await requireOwnedCreatorBuild(owner, input)
  const selection = { scope: owner.scope, productionId: input.productionId, buildId: input.buildId,
    expectedSnapshotHash: input.snapshotHash, artifactKey: input.artifactKey, entityIdentity: input.entityIdentity }
  const context = await prepareTextOpenWorldCreatorArtifactEditV1(selection).catch(() => { throw changed() })
  if (input.baseDraftHash !== undefined && context.baseDraftHash !== input.baseDraftHash) throw changed()
  const summary = { productionId: input.productionId, buildId: input.buildId, buildNumber: context.build.buildNumber,
    snapshotHash: context.governanceSnapshotHash, target: context.target, baseDraftHash: context.baseDraftHash,
    baseGroupHash: context.ownerSiblingGroup.baseGroupHash, semanticDraftHash: context.semanticDraftHash,
    editableFields: context.editableFields.map(({ fieldId, label, valueKind, baseValueHash, maximumUtf8Bytes }) =>
      ({ fieldId, label, valueKind, baseValueHash, maximumUtf8Bytes })) }
  return { selection, context, summary }
}

export async function readMcpCreatorEditTarget(owner: Owner, input: Target) {
  return (await prepareTarget(owner, input)).summary
}

export async function readMcpCreatorEditBasis(owner: Owner, input: McpToolArguments['storyforge_open_world_creator_edit_basis_read']) {
  const { context, summary } = await prepareTarget(owner, input)
  return { summary, basis: context.semanticDraft }
}

export async function checkMcpCreatorEditGeneration(owner: Owner, input: Generate) {
  const target = await prepareTarget(owner, input)
  if (input.edit.mode === 'direct') {
    const fields = new Map(target.summary.editableFields.map(field => [field.fieldId, field.baseValueHash]))
    const seen = new Set(input.edit.operations.map(operation => operation.fieldId))
    if (seen.size !== input.edit.operations.length
      || input.edit.operations.some(operation => fields.get(operation.fieldId) !== operation.baseValueHash)) throw changed()
  }
  return { ...target, review: { target: target.summary.target, baseDraftHash: target.summary.baseDraftHash, edit: input.edit } }
}

async function readEditRun(owner: Owner, input: Run) {
  await requireOwnedCreatorBuild(owner, input)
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
    validationHash: candidate?.validation.validationHash ?? null,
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
