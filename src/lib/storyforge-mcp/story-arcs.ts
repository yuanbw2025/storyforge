import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { assertStoryArcAuthorFieldsV1, previewStoryStageEditV1, useStoryArcStore, type StoryArcWriteAuthority, type StoryStageEditV1 } from '../../stores/story-arc'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { inspectStages, parseAuthorStoryStagesV1, stringifyStages, validateAuthorStoryStagesV1, type StoryArc, type StoryStage } from '../types/story-arc'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { previewRegisteredReferenceCascade } from '../workspace/lifecycle'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_story_arc_read']
type Create = McpToolArguments['storyforge_story_arc_create']
type Update = McpToolArguments['storyforge_story_arc_update']
type Edit = McpToolArguments['storyforge_story_arc_stage_edit']
type Saved = StoryArc & { id: number }

export type StoryArcReview = {
  label: string
  worldGroup?: string
  before?: object
  after?: object
  malformedStageJson?: string
  removeProgressStage?: string
  generation?: { operation: string; stage?: string; instruction: string }
  draft?: string
  revisedDraft?: string
  decision?: 'adopt' | 'reject'
  affected?: { table: string; id: number; action: 'delete' | 'detach'; title: string }[]
}

export function assertStoryArcOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

async function roster(owner: Owner) {
  assertStoryArcOwner(owner)
  return (await readOwnedRows<StoryArc>(owner.scope, 'storyArcs', { owner: 'work' }))
    .filter((row): row is Saved => row.id !== undefined).sort((a, b) => a.id - b.id)
}

async function readStoryArcState(owner: Owner, arcId: number) {
  assertStoryArcOwner(owner)
  const arc = await db.storyArcs.get(arcId) as Saved | undefined
  if (!arc || !await assertRecordInScope(owner.scope, 'storyArcs', arc, { owner: 'work' })) throw mcpUnavailable()
  const [progress, left, right] = await Promise.all([
    db.storylineProgress.where('arcId').equals(arcId).first(),
    db.storylineCrossings.where('arcIdA').equals(arcId).toArray(),
    db.storylineCrossings.where('arcIdB').equals(arcId).toArray(),
  ])
  const crossings = [...new Map([...left, ...right].map(row => [row.id, row])).values()].sort((a, b) => a.id! - b.id!)
  if ((progress && !await assertRecordInScope(owner.scope, 'storylineProgress', progress, { owner: 'work' }))
    || (await Promise.all(crossings.map(row => assertRecordInScope(owner.scope, 'storylineCrossings', row, { owner: 'work' })))).includes(false)) {
    throw new McpActionError('conflict', 'The original progress or crossings contain an inconsistent Work reference.')
  }
  return { arc, progress: progress ?? null, crossings }
}

export async function listMcpStoryArcs(owner: Owner, afterArcId?: number) {
  const rows = await roster(owner)
  if (afterArcId !== undefined && !rows.some(row => row.id === afterArcId)) throw mcpUnavailable()
  const matching = rows.filter(row => afterArcId === undefined || row.id > afterArcId)
  const page = matching.slice(0, 40)
  const arcs = await Promise.all(page.map(async ({ id }) => {
    const state = await readStoryArcState(owner, id)
    const { arc, progress } = state
    const inspected = inspectStages(arc.stages)
    return { arcId: id, name: arc.name, type: arc.type, origin: arc.origin, status: arc.status, worldGroupId: arc.worldGroupId,
      stages: inspected.valid ? inspected.stages.map(({ id, title }) => ({ id, title })) : null,
      stageError: inspected.valid ? undefined : inspected.error, progress: progress && { status: progress.status, currentStageId: progress.currentStageId },
      expectedRevision: await hashCanonicalValue(state) }
  }))
  return { expectedRevision: await hashCanonicalValue(rows), arcs, nextAfterArcId: matching.length > page.length ? page[page.length - 1].id : null }
}

export async function readMcpStoryArc(owner: Owner, input: Read) {
  const state = await readStoryArcState(owner, input.arcId)
  if (await hashCanonicalValue(state) !== input.expectedRevision) throw new McpActionError('conflict', 'Read the current native story arc and progress revision.')
  return state
}

async function readSelectedWorldGroup(owner: Owner, worldGroupId?: number) {
  if (worldGroupId === undefined) return undefined
  if (!owner.project.enableMultiWorld) throw new McpActionError('invalid_input', 'This Work uses a single World group.')
  const group = await db.worldGroups.get(worldGroupId)
  if (!group || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' })) throw mcpUnavailable()
  return { id: worldGroupId, name: group.name }
}

export async function previewMcpStoryArcChange(owner: Owner, input: Create | Update | Edit, operationId: string) {
  const state = 'arcId' in input ? await readMcpStoryArc(owner, input) : undefined
  const baseline = state ? state : await roster(owner)
  if (!state && await hashCanonicalValue(baseline) !== input.expectedRevision) throw new McpActionError('conflict', 'Read the current native story arc roster revision.')
  const group = 'worldGroupId' in input ? await readSelectedWorldGroup(owner, input.worldGroupId) : undefined
  const approvalHash = await hashCanonicalValue({ revision: input.expectedRevision, group })
  const old = state?.arc
  if ('edit' in input) {
    if (!old) throw mcpUnavailable()
    const inspected = inspectStages(old.stages)
    const progressStage = state?.progress?.currentStageId
    if (input.edit.kind === 'repair') {
      if (inspected.valid) throw new McpActionError('invalid_input', 'The saved stage JSON is readable. Select a normal stage edit.')
      let stages: StoryStage[]
      try { stages = parseAuthorStoryStagesV1(input.edit.stageJson) }
      catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : 'Invalid story stage repair.') }
      const review: StoryArcReview = { label: old.name, malformedStageJson: old.stages, after: stages,
        removeProgressStage: progressStage && !stages.some(stage => stage.id === progressStage) ? progressStage : undefined }
      return { review, approvalHash, changed: true, repairRaw: old.stages, stages, group }
    }
    if (!inspected.valid) throw new McpActionError('conflict', 'Stage JSON is unreadable. Open the saved story arc and review the original repair in StoryForge.')
    let edit: StoryStageEditV1
    if (input.edit.kind === 'add') edit = { kind: 'add', stage: { ...input.edit.stage, id: operationId.slice(3) } }
    else if (input.edit.kind === 'patch') {
      const { startVolume, endVolume, turningPoint, ...authorFields } = input.edit.patch
      edit = { kind: 'patch', stageId: input.edit.stageId, patch: authorFields }
      if ('startVolume' in input.edit.patch) edit.patch.startVolume = startVolume ?? undefined
      if ('endVolume' in input.edit.patch) edit.patch.endVolume = endVolume ?? undefined
      if ('turningPoint' in input.edit.patch) edit.patch.turningPoint = turningPoint ?? undefined
    } else edit = input.edit
    const stageId = edit.kind === 'add' ? edit.stage.id : edit.stageId
    let stages: StoryStage[]
    try {
      stages = previewStoryStageEditV1(old, edit)
      validateAuthorStoryStagesV1(stages)
    } catch (error) {
      throw new McpActionError('invalid_input', error instanceof Error ? error.message : 'Invalid story stage edit.')
    }
    const review: StoryArcReview = { label: old.name, before: inspected.stages.find(stage => stage.id === stageId),
      after: stages.find(stage => stage.id === stageId),
      removeProgressStage: edit.kind === 'remove' && progressStage === stageId ? stageId : undefined }
    return { review, approvalHash, changed: canonicalStringify(stages) !== canonicalStringify(inspected.stages), edit, stages, stageId, group }
  }
  assertStoryArcAuthorFieldsV1(input.fields)
  const priorValues = old && Object.fromEntries(Object.keys(input.fields).map(key => [key, Reflect.get(old, key)]))
  const review: StoryArcReview = { label: input.fields.name ?? old?.name ?? '', before: priorValues, after: input.fields, worldGroup: group?.name }
  return { review, approvalHash, changed: !old || canonicalStringify(priorValues) !== canonicalStringify(input.fields), group }
}

export async function recoverMcpStoryArcChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.storyArcChange
  if (!proof || !change) return undefined
  return { ...change, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId, changed: true, path: workPath(owner, 'story-arc') }
}

export async function writeMcpStoryArc(owner: Owner, auth: McpAuthorization, input: Create | Update | Edit, operationId: string, approvalHash: string) {
  const preview = await previewMcpStoryArcChange(owner, input, operationId)
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const conflict = () => new McpActionError('conflict', 'The original story arc, progress or World group changed after review.')
  if (preview.approvalHash !== approvalHash) throw conflict()
  if (!preview.changed) return { changed: false, arcId: 'arcId' in input ? input.arcId : undefined, expectedRevision: input.expectedRevision }
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '修改故事线前', 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: StoryArcWriteAuthority = {
    assertCurrent: async () => {
      await assertCommitAuthority()
      const baseline = 'arcId' in input ? await readStoryArcState(owner, input.arcId) : await roster(owner)
      const revision = await Dexie.waitFor(hashCanonicalValue(baseline))
      const group = 'worldGroupId' in input ? await readSelectedWorldGroup(owner, input.worldGroupId) : undefined
      if (await Dexie.waitFor(hashCanonicalValue({ revision, group })) !== approvalHash) throw conflict()
    },
    record: async saved => {
      if (saved.id === undefined) throw Error('The native story arc has no identity.')
      const actual = await readStoryArcState(owner, saved.id)
      if (('fields' in input && Object.entries(input.fields).some(([field, value]) => Reflect.get(actual.arc, field) !== value))
        || (preview.stages && actual.arc.stages !== stringifyStages(preview.stages))
        || (preview.review.removeProgressStage && actual.progress?.currentStageId !== null)) {
        throw Error('The native story arc write could not be verified.')
      }
      const action = 'edit' in input ? `stage-${input.edit.kind}` as const : 'arcId' in input ? 'update' : 'create'
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: preview.review.removeProgressStage ? 2 : 1, changeCount: 1,
        postStateHash: await Dexie.waitFor(hashCanonicalValue(actual)), storyArcChange: { arcId: saved.id, action, stageId: preview.stageId },
      })
    },
  }
  const store = useStoryArcStore.getState()
  if (!('arcId' in input)) await store.addArc({ ...input.fields, projectId: owner.scope.projectId, worldGroupId: preview.group?.id ?? null, stages: '[]' }, owner.scope, authority)
  else if ('fields' in input) await store.updateArc(input.arcId, input.fields, owner.scope, undefined, undefined, authority)
  else if (preview.repairRaw !== undefined) await store.updateStages(input.arcId, preview.stages, owner.scope, preview.repairRaw, authority)
  else if (preview.edit) await store.editStage(input.arcId, preview.edit, owner.scope, undefined, authority)
  const saved = await recoverMcpStoryArcChange(owner, operationId)
  if (!saved || saved.snapshotId !== snapshotId) throw Error('The original story arc result could not be verified.')
  return saved
}

async function storyArcRemovalChanges(owner: Owner, arcId: number) {
  const changes = await previewRegisteredReferenceCascade('storyArcs', arcId)
  for (const change of changes) {
    if (!await assertRecordInScope(owner.scope, change.table, change.row)) {
      throw new McpActionError('conflict', 'A registered dependency is outside this authorized Work or World.')
    }
  }
  return changes
}

export async function previewMcpStoryArcRemoval(owner: Owner, input: Read) {
  const { arc } = await readMcpStoryArc(owner, input)
  const changes = await storyArcRemovalChanges(owner, arc.id)
  const affected = changes.map(change => ({ table: change.table, id: change.key, action: change.action,
    title: String(change.row.name ?? change.row.label ?? change.row.title ?? '') }))
  const review: StoryArcReview = { label: arc.name, before: { type: arc.type, description: arc.description, stages: arc.stages }, affected }
  return { review, changes, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, changes }) }
}

export async function removeMcpStoryArc(owner: Owner, auth: McpAuthorization, input: Read, operationId: string, approvalHash: string) {
  const preview = await previewMcpStoryArcRemoval(owner, input)
  const conflict = () => new McpActionError('conflict', 'The approved story arc or its registered references changed.')
  if (preview.approvalHash !== approvalHash) throw conflict()
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '删除故事线前', 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: StoryArcWriteAuthority = {
    assertCurrent: async () => {
      await assertCommitAuthority()
      const state = await readStoryArcState(owner, input.arcId)
      const revision = await Dexie.waitFor(hashCanonicalValue(state))
      const changes = await storyArcRemovalChanges(owner, input.arcId)
      if (await Dexie.waitFor(hashCanonicalValue({ revision, changes })) !== approvalHash) throw conflict()
    },
    record: async () => {
      const observed = []
      for (const change of preview.changes) {
        const actual = await REGISTRY_BY_NAME.get(change.table)!.table.get(change.key)
        if (change.action === 'delete' ? actual !== undefined : !actual
          || change.fieldsSetNull.some(field => actual[field] !== null)
          || change.fields.some(field => canonicalStringify(actual[field]) === canonicalStringify(change.row[field]))) {
          throw Error('The original story arc cascade could not be verified.')
        }
        observed.push({ table: change.table, id: change.key, action: change.action, row: actual ?? null })
      }
      const postStateHash = await Dexie.waitFor(hashCanonicalValue({ removedArcId: input.arcId, observed }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + observed.length, changeCount: 1, postStateHash,
        storyArcChange: { arcId: input.arcId, action: 'remove', affected: observed.map(({ table, id, action }) => ({ table, id, action })) } })
    },
  }
  await useStoryArcStore.getState().deleteArc(input.arcId, owner.scope, authority)
  const result = await recoverMcpStoryArcChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw Error('The original story arc removal could not be verified.')
  return result
}
