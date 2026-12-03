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
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_story_core_field_read']
type Save = McpToolArguments['storyforge_story_core_field_save']

function fieldRevision({ identity, recordId, resourceUid, present, valueHash }: LocalSaveWitnessV1) {
  return hashCanonicalValue({ identity, recordId, resourceUid, present, valueHash })
}

export async function listMcpStoryCoreFields(owner: Owner) {
  assertMcpOriginalAppendOwner(owner)
  const fields = await Promise.all(STORY_CORE_GENERATABLE_FIELD_SPECS.map(async ({ field, aiGeneration }) => {
    const witness = await readStoryCoreTextWitnessV1(owner.scope, field)
    return { field, label: aiGeneration.label, dependencies: [...aiGeneration.directDependencies], hasValue: Boolean(witness.value),
      recordId: witness.recordId, expectedRevision: await fieldRevision(witness) }
  }))
  return { fields, path: workPath(owner, 'story-design') }
}

export async function readMcpStoryCoreField(owner: Owner, input: Read) {
  assertMcpOriginalAppendOwner(owner)
  const spec = STORY_CORE_GENERATABLE_FIELD_SPECS.find(spec => spec.field === input.field)
  if (!spec) throw new McpActionError('invalid_input', 'Select a registered story core field.')
  const witness = await readStoryCoreTextWitnessV1(owner.scope, spec.field)
  if (input.expectedRevision !== await fieldRevision(witness)) throw new McpActionError('conflict', 'Read the current saved story core field revision.')
  return { witness, field: spec.field, label: spec.aiGeneration.label, path: workPath(owner, 'story-design') }
}

export async function previewMcpStoryCoreSave(owner: Owner, input: Save) {
  const current = await readMcpStoryCoreField(owner, input)
  if (current.witness.recordId === null && input.value === '') throw new McpActionError('invalid_input', 'Enter a value to create the story core.')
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
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '修改「' + label + '」前', 'manual', owner.project.workspaceUid,
    { assertCommitAuthority })
  const saved = await useWorldviewStore.getState().saveStoryCore({ projectId: owner.scope.projectId, [field]: input.value }, owner.scope,
    { kind: 'natural-field-local-save-v1', expected: witness, session: operationId, generation: 0 }, {
      assertCommitAuthority,
      record: async (checked) => {
        if (checked.recordId === null || checked.value !== input.value) throw Error('The exact saved field could not be verified.')
        const revision = await Dexie.waitFor(fieldRevision(checked))
        await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
          postStateHash: revision, storyCoreChange: { field, recordId: checked.recordId, valueHash: checked.valueHash } })
      },
    })
  const result = await recoverMcpStoryCoreSave(owner, operationId)
  if (!result || result.snapshotId !== snapshotId || result.recordId !== saved.witness.recordId || saved.witness.value !== input.value) {
    throw Error('The exact StoryForge story core write could not be verified.')
  }
  return result
}
