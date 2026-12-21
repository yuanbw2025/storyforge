import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { readStoryCoreTextWitnessV1, useWorldviewStore } from '../../stores/worldview'
import { hashCanonicalValue } from '../agent/run/hash'
import type { LocalSaveWitnessV1 } from '../authoring/local-save-evidence'
import { workPath } from '../home/catalog'
import { STORY_CORE_GENERATABLE_FIELD_SPECS } from '../registry/field-registry'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { applyMcpWorkEditWithReceipt } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_story_core_field_read']
type Save = McpToolArguments['storyforge_story_core_field_save']

function fieldRevision({ identity, recordId, resourceUid, present, valueHash }: LocalSaveWitnessV1) {
  return hashCanonicalValue({ identity, recordId, resourceUid, present, valueHash })
}

export async function listMcpStoryCoreFields(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const fields = await Promise.all(STORY_CORE_GENERATABLE_FIELD_SPECS.map(async ({ field, aiGeneration }) => {
    const witness = await readStoryCoreTextWitnessV1(owner.scope, field)
    return { field, label: aiGeneration.label, dependencies: [...aiGeneration.directDependencies], hasValue: Boolean(witness.value),
      recordId: witness.recordId, expectedRevision: await fieldRevision(witness) }
  }))
  return { fields, path: workPath(owner, 'story-design') }
}

export async function readMcpStoryCoreField(owner: Owner, input: Read) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const spec = STORY_CORE_GENERATABLE_FIELD_SPECS.find(spec => spec.field === input.field)
  if (!spec) throw new McpActionError('invalid_input', new ProjectCopyText('/source_b720ddf9c6513502d55a7267', 'Select a registered story core field.'))
  const witness = await readStoryCoreTextWitnessV1(owner.scope, spec.field)
  if (input.expectedRevision !== await fieldRevision(witness)) throw new McpActionError('conflict', new ProjectCopyText('/source_7ac666b5ebf69e4afe5af687', 'Read the current saved story core field revision.'))
  return { witness, field: spec.field, label: spec.aiGeneration.label, path: workPath(owner, 'story-design') }
}

export async function previewMcpStoryCoreSave(owner: Owner, input: Save) {
  const current = await readMcpStoryCoreField(owner, input)
  if (current.witness.recordId === null && input.value === '') throw new McpActionError('invalid_input', new ProjectCopyText('/source_daa8bb14055953c293db6b43', 'Enter a value to create the story core.'))
  return current
}

export async function recoverMcpStoryCoreSave(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.storyCoreChange) return undefined
  return { ...proof.receipt.storyCoreChange, snapshotId: proof.snapshotId, path: workPath(owner, 'story-design'),
    expectedRevision: proof.receipt.postStateHash, changed: true }
}

export async function saveMcpStoryCoreField(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const { witness, field, label, path } = await previewMcpStoryCoreSave(owner, input)
  if (witness.value === input.value) return { changed: false, field, recordId: witness.recordId, expectedRevision: input.expectedRevision, path }
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  return applyMcpWorkEditWithReceipt(() => recoverMcpStoryCoreSave(owner, operationId), async () => {
    const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_5b5820414a4caf82b4ae1ca5', { p0: label }), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority })
    await useWorldviewStore.getState().saveStoryCore({ projectId: owner.scope.projectId, [field]: input.value }, owner.scope,
      { kind: 'natural-field-local-save-v1', expected: witness, session: operationId, generation: 0 }, {
        assertCommitAuthority,
        record: async (checked) => {
          if (checked.recordId === null || checked.value !== input.value) throw new ProjectCopyError('/source_e8a531ab6c92a72a8237c1e9', 'The exact saved field could not be verified.')
          const revision = await Dexie.waitFor(fieldRevision(checked))
          await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
            postStateHash: revision, storyCoreChange: { field, recordId: checked.recordId, valueHash: checked.valueHash } })
        },
      })
  })
}
