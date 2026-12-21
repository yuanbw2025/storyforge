import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { useCultivationStore } from '../../stores/cultivation'
import { useWorldviewStore } from '../../stores/worldview'
import type { PinnedMasterAgentTaskV1 } from '../agent/orchestrator'
import {
  assertPowerAuthoringCandidateReadyV1, parsePowerAuthoringCandidateV1, parsePowerAuthoringRequestV1,
  parsePowerAuthoringSnapshotV1, powerAuthoringCandidateMatchesBusinessV1, powerAuthoringCurrentValueV1,
  powerAuthoringLabelV1, preparePowerCandidateV1, type PowerAuthoringCopilotSnapshotV1,
} from '../agent/power-authoring-copilot'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { powerRemovalImpactHashV1, readPowerAuthoringBaselineV1 } from '../cultivation/power-authoring-adoption'
import { decodePowerStagesStrictV1 } from '../cultivation/power-authoring-contract'
import { cultivationStageDefinitionChangedV1 } from '../cultivation/progress-lifecycle'
import { db } from '../db/schema'
import { previewSettingAssertionSourceStatusV1 } from '../fact-ledger/setting-assertions'
import { workPath } from '../home/catalog'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { Project, WorldGroup, WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1, readOwnedRows, readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import { McpActionError, mcpUnavailable } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_world_power_list']
type Read = McpToolArguments['storyforge_world_power_record_read']
type Source = McpToolArguments['storyforge_world_power_run_source']
type Start = McpToolArguments['storyforge_world_power_run_start']
export type McpPowerRecordRow = Record<string, unknown> & { id?: number; name?: string; worldGroupId?: number | null }
export const POWER_AUTHORING_SKILL = 'world-origin.power-authoring'
export const POWER_AUTHORING_CATEGORY = 'agent.world-foundation.power-authoring'
export const stalePowerSource = () => new McpActionError('conflict', new ProjectCopyText('/source_fd666c2f9f99f75cb42f9bd6', 'The saved power record or its native references changed. Read its current revision.'))

export function assertMcpPowerRunOwner(owner: Owner) {
  const purpose = owner.project.workspacePurpose
  if ((purpose !== 'independent-work' && purpose !== 'world-engine') ||
    owner.work.kind !== 'novel' || owner.work.novelProfile !== 'long') throw mcpUnavailable()
}

export async function readMcpPowerPartition(owner: Owner, worldGroupId: number | null, transaction?: Transaction) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
  const { scope } = owner
  const project = transaction ? await transaction.table<Project, number>(db.projects.name).get(scope.projectId) : owner.project
  if (!project) throw mcpUnavailable()
  if (worldGroupId === null) {
    if (project.enableMultiWorld) throw mcpUnavailable()
    return { scope, worldGroupId, groupName: undefined }
  }
  const group = await (transaction ? transaction.table<WorldGroup, number>(db.worldGroups.name) : db.worldGroups).get(worldGroupId)
  if (!group || !await ownsPowerRow(scope, 'worldGroups', group, transaction)
    || !project.enableMultiWorld && group.type !== 'primary') throw mcpUnavailable()
  return { scope, worldGroupId, groupName: group.name, groupRevision: hashCanonicalValueInTransactionV1(group) }
}

function ownsPowerRow(scope: WorkspaceScope, table: string, row: unknown, transaction?: Transaction) {
  return transaction ? assertWorkContentRevisionRowInTransactionV1(transaction, scope, table, row, { owner: 'world' })
    : assertRecordInScope(scope, table, row, { owner: 'world' })
}

export const mcpPowerRecordName = (row: Pick<McpPowerRecordRow, 'id' | 'name'>, table: List['table']) =>
  row.name || (table === 'worldviews' ? getProjectCopy().text('/source_a6c8ace3cfe47ce3acc67936') : String(row.id))
export const mcpPowerPath = (owner: Owner) => workPath(owner, 'worldview-origin') + '&originField=power'

function sortedPowerRows(rows: McpPowerRecordRow[], worldGroupId: number | null) {
  return rows.filter((row): row is McpPowerRecordRow & { id: number } => row.id != null && (row.worldGroupId ?? null) === worldGroupId)
    .sort((a, b) => a.id - b.id)
}

function powerCollectionRevision(table: List['table'], worldGroupId: number | null, rows: McpPowerRecordRow[]) {
  return hashCanonicalValueInTransactionV1({ table, worldGroupId, rows })
}

export async function readMcpPowerRecordSet(owner: Owner, table: List['table'], worldGroupId: number | null, transaction?: Transaction) {
  const partition = await readMcpPowerPartition(owner, worldGroupId, transaction)
  const rows = sortedPowerRows(await (transaction
    ? readWorkContentRevisionRowsInTransactionV1<McpPowerRecordRow>(transaction, partition.scope, table, { owner: 'world' })
    : readOwnedRows<McpPowerRecordRow>(partition.scope, table, { owner: 'world' })), worldGroupId)
  return { rows, partition, collectionRevision: powerCollectionRevision(table, worldGroupId, rows) }
}

export async function listMcpPowerRecords(owner: Owner, input: List) {
  const partition = await readMcpPowerPartition(owner, input.worldGroupId ?? null)
  const rows = await readOwnedRows<McpPowerRecordRow>(partition.scope, input.table, { owner: 'world' })
  let groupId = partition.worldGroupId
  // The native overview and rules editors can still display primary records
  // from a previously grouped project, while the path editor stays on null.
  if (groupId === null && input.table !== 'cultivationSystems' && !rows.some(row => row.worldGroupId == null)) {
    const groups = await readOwnedRows<{ id?: number; type: string }>(partition.scope, 'worldGroups', { owner: 'world' })
    groupId = groups.find(group => group.type === 'primary')?.id ?? null
  }
  const roster = sortedPowerRows(rows, groupId)
  const page = roster.filter(row => row.id > (input.afterRecordId ?? 0)).slice(0, 26)
  const records = await Promise.all(page.slice(0, 25).map(async row => {
    let stages: { id: string; name: string }[] | undefined
    if (input.table === 'cultivationSystems') {
      try { stages = decodePowerStagesStrictV1(row.stages).map(({ id, name }) => ({ id, name })) }
      catch { /* Keep the original record available for author inspection. */ }
    }
    return { recordId: row.id, name: mcpPowerRecordName(row, input.table), worldGroupId: row.worldGroupId ?? null,
      expectedRevision: await hashCanonicalValue(row), ...(stages && { stages }) }
  }))
  return { table: input.table, worldGroupId: groupId, collectionRevision: powerCollectionRevision(input.table, groupId, roster),
    records, nextAfterRecordId: page.length > 25 ? page[24].id : null, path: mcpPowerPath(owner) }
}

export async function readPowerRecord(owner: Owner, table: List['table'], recordId: number, worldGroupId: number | null, transaction?: Transaction) {
  const partition = await readMcpPowerPartition(owner, worldGroupId, transaction)
  const records = transaction ? transaction.table<McpPowerRecordRow, number>(table) : REGISTRY_BY_NAME.get(table)!.table
  const row = await records.get(recordId) as McpPowerRecordRow | undefined
  if (!row || (row.worldGroupId ?? null) !== worldGroupId || !await ownsPowerRow(partition.scope, table, row, transaction)) {
    throw mcpUnavailable()
  }
  return { row, partition }
}

export interface McpPowerReview {
  table: List['table']
  recordId: number
  name: string
  original: unknown
  stageId?: string
  facts?: { id: number; label: string; status: 'stale' | 'source-missing' }[]
  removal?: {
    hash: string
    stages: { id: string; name: string }[]
    references: { table: string; id: number; workId: number | null; stageId: string | null; label: string }[]
  }
}

export async function readMcpPowerRecord(owner: Owner, input: Read) {
  const { row, partition } = await readPowerRecord(owner, input.table, input.recordId, input.worldGroupId ?? null)
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw stalePowerSource()
  const review: McpPowerReview = { table: input.table, recordId: input.recordId, name: mcpPowerRecordName(row, input.table), original: row }
  return { review, group: partition.groupName, content: JSON.stringify(row) }
}

export async function readMcpPowerRunSource(owner: Owner, input: Source) {
  assertMcpPowerRunOwner(owner)
  const { powerTarget } = input
  const { partition } = await readPowerRecord(owner, powerTarget.table, powerTarget.recordId, input.worldGroupId ?? null)
  const scope = { ...partition.scope, worldGroupId: partition.worldGroupId }
  const request = parsePowerAuthoringRequestV1({ target: powerTarget, allocatedStageIds: [] })
  try {
    const baseline = await readPowerAuthoringBaselineV1(scope, powerTarget)
    const snapshot = parsePowerAuthoringSnapshotV1({ version: 1, scope, request, baseline })
    const revision = await hashCanonicalValue({ scope, target: request.target, recordHash: baseline.recordHash, referenceHash: baseline.referenceHash })
    return { partition, snapshot, revision }
  } catch (error) {
    throw new McpActionError('conflict', error instanceof Error ? error.message : new ProjectCopyText('/source_f81907cef12ed55432a6526e', 'Review the original power record in StoryForge.'))
  }
}

export async function describeMcpPowerRunSource(owner: Owner, input: Source) {
  const { partition, snapshot, revision } = await readMcpPowerRunSource(owner, input)
  return { target: snapshot.request.target, label: powerAuthoringLabelV1(snapshot.request.target),
    name: mcpPowerRecordName(snapshot.baseline.snapshot.record, snapshot.request.target.table),
    worldGroupId: partition.worldGroupId, group: partition.groupName ?? null, expectedRevision: revision, path: mcpPowerPath(owner) }
}

function reviewPowerSource(snapshot: PowerAuthoringCopilotSnapshotV1): McpPowerReview {
  const { target } = snapshot.request
  const { record } = snapshot.baseline.snapshot
  const wholePath = target.table === 'cultivationSystems' && target.field === 'stages' && !target.stageId
  return { table: target.table, recordId: target.recordId, name: mcpPowerRecordName(record, target.table),
    original: wholePath ? decodePowerStagesStrictV1(Reflect.get(record, 'stages')) : powerAuthoringCurrentValueV1(snapshot),
    ...(target.table === 'cultivationSystems' && target.field === 'stages' && target.stageId && { stageId: target.stageId }) }
}

export function prepareMcpPowerTask(input: Start, source: Awaited<ReturnType<typeof readMcpPowerRunSource>>) {
  const target = source.snapshot.request.target
  const request = parsePowerAuthoringRequestV1({ target,
    allocatedStageIds: Array.from({ length: input.newStageCount ?? 0 }, () => 'stage-' + crypto.randomUUID()) })
  const label = powerAuthoringLabelV1(target), hint = input.instruction?.trim() || getProjectCopy().text('/source_55cfb23e5e81bd03b1646845')
  const task: PinnedMasterAgentTaskV1 = { id: 'power-' + crypto.randomUUID(), agentId: 'world-origin', skillId: POWER_AUTHORING_SKILL,
    instruction: getProjectCopy().text('/source_954e49707d7a4348fd823330', { p0: label, p1: hint }), powerAuthoringRequest: request }
  return { task, authorRequest: getProjectCopy().text('/source_368b47afe7644fe623f0f816', { p0: label, p1: hint }), text: hint, label,
    mode: 'power' as const, modelCategory: POWER_AUTHORING_CATEGORY, power: reviewPowerSource(source.snapshot), count: request.allocatedStageIds.length || undefined }
}

export async function reviewMcpPowerCandidate(snapshotValue: unknown, draft?: string, validateRemovalConfirmation = false) {
  const snapshot = parsePowerAuthoringSnapshotV1(snapshotValue)
  const review = reviewPowerSource(snapshot)
  if (draft === undefined) return review
  const candidate = parsePowerAuthoringCandidateV1(draft, snapshot)
  const { removedStageIds } = preparePowerCandidateV1(snapshot, candidate)
  if (removedStageIds.length) {
    const stages = decodePowerStagesStrictV1(Reflect.get(snapshot.baseline.snapshot.record, 'stages'))
    review.removal = { hash: await powerRemovalImpactHashV1(snapshot.baseline, removedStageIds),
      stages: stages.filter(stage => removedStageIds.includes(stage.id)).map(({ id, name }) => ({ id, name })),
      references: snapshot.baseline.references.filter(ref => ref.stageId !== null && removedStageIds.includes(ref.stageId))
        .map(({ table, id, workId, stageId, label }) => ({ table, id, workId, stageId, label })) }
  }
  if (validateRemovalConfirmation && candidate.confirmedRemovalHash !== undefined && candidate.confirmedRemovalHash !== review.removal?.hash) {
    throw new ProjectCopyError('/source_c6ddcd5b0486befdec81ca35', '先核对删除阶段及原引用，再确认当前删除影响。')
  }
  return review
}

export async function assertMcpPowerCandidateReady(owner: Owner, worldGroupId: number | null, snapshot: unknown, draft: string) {
  const original = parsePowerAuthoringSnapshotV1(snapshot)
  const { patch } = preparePowerCandidateV1(original, parsePowerAuthoringCandidateV1(draft, original))
  if (patch.stages !== undefined) {
    const next = new Map(decodePowerStagesStrictV1(patch.stages).map(stage => [stage.id, stage]))
    const affected = new Set(decodePowerStagesStrictV1(Reflect.get(original.baseline.snapshot.record, 'stages')).filter(stage => {
      const after = next.get(stage.id)
      return !after || cultivationStageDefinitionChangedV1(stage, after)
    }).map(stage => stage.id))
    if (original.baseline.references.some(ref => ref.stageId !== null && affected.has(ref.stageId)
      && ref.workId !== null && ref.workId !== owner.scope.workId)) {
      throw new ProjectCopyError('/source_eac11eea71f5ff6adddb83cd', '调整阶段会修改其他作品的修炼引用，请在 StoryForge 的原生力量面板核对受影响作品。')
    }
  }
  await assertPowerAuthoringCandidateReadyV1({ scope: owner.scope, worldGroupId, snapshot: original, draft })
  return previewMcpPowerFactEffects(owner, original, draft)
}

export async function previewMcpPowerFactEffects(owner: Owner, snapshotValue: unknown, draft: string, transaction?: Transaction) {
  const snapshot = parsePowerAuthoringSnapshotV1(snapshotValue)
  const { patch } = preparePowerCandidateV1(snapshot, parsePowerAuthoringCandidateV1(draft, snapshot))
  const { table, recordId } = snapshot.request.target
  const record = snapshot.baseline.snapshot.record
  const changes = await previewSettingAssertionSourceStatusV1({ projectId: owner.scope.projectId, table, recordId, changedFields: Object.keys(patch) },
    { ...record, ...patch }, transaction)
  for (const { fact } of changes) {
    if (!await assertRecordInScope(owner.scope, 'temporalFacts', fact)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_856e241299f90ba514694113', '采纳将修改其他作品的设定事实，请在 StoryForge 核对受影响作品。'))
    }
  }
  changes.sort((left, right) => left.fact.id - right.fact.id)
  return { hash: hashCanonicalValueInTransactionV1(changes), facts: changes.map(({ fact, status }) => ({ id: fact.id, label: fact.subjectName, status })) }
}

export async function readMcpPowerRunResult(owner: Owner, worldGroupId: number | null, snapshotValue: unknown, draft: string) {
  const snapshot = parsePowerAuthoringSnapshotV1(snapshotValue)
  const target = snapshot.request.target
  const { removedStageIds } = preparePowerCandidateV1(snapshot, parsePowerAuthoringCandidateV1(draft, snapshot))
  let liveStateMatches = await powerAuthoringCandidateMatchesBusinessV1({ scope: owner.scope, worldGroupId, snapshot, draft }).catch(() => false)
  if (liveStateMatches && removedStageIds.length) {
    const actual = await readPowerAuthoringBaselineV1(snapshot.scope, target).catch(() => null)
    liveStateMatches = actual !== null && !actual.references.some(ref => ref.stageId !== null && removedStageIds.includes(ref.stageId))
  }
  return { liveStateMatches, target, removedStageIds }
}

export async function refreshMcpPowerStores(scope: WorkspaceScope, worldGroupId: number | null, table: List['table']) {
  const matches = (loaded?: WorkspaceScope | null) => loaded?.projectId === scope.projectId
    && loaded.worldId === scope.worldId && loaded.workId === scope.workId
  if (table === 'cultivationSystems') {
    const store = useCultivationStore.getState()
    if (matches(store.loadedScope)) await store.loadAll(scope)
  } else {
    const store = useWorldviewStore.getState()
    if (matches(store.loadedScope) && (store.activeWorldGroupId === worldGroupId || store.activeWorldGroupId === null)) {
      await store.loadAll(scope, store.activeWorldGroupId)
    }
  }
}
