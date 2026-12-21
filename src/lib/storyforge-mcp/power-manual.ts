import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useCultivationStore } from '../../stores/cultivation'
import { useWorldviewStore } from '../../stores/worldview'
import { canonicalStringify, hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { addCultivationStageV1, editCultivationStageV1, removeCultivationStageV1, type PowerRecordWriteAuthorityV1 } from '../cultivation/manual-authoring'
import { decodePowerStagesStrictV1 } from '../cultivation/power-authoring-contract'
import { cultivationProgressStageSourceChangeV1 } from '../cultivation/progress-lifecycle'
import { previewSettingAssertionSourceStatusV1 } from '../fact-ledger/setting-assertions'
import type { CultivationProgress, CultivationSystem, WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { previewRegisteredReferenceCascade } from '../workspace/lifecycle'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, type McpAuthorization } from './authorization'
import { mcpPowerPath, mcpPowerRecordName, readMcpPowerRecordSet, readPowerRecord, stalePowerSource, type McpPowerRecordRow } from './power-authoring'
import { readMcpRegisteredCascade, verifyMcpRegisteredCascade } from './registered-cascade'

type Owner = WorkspaceOwnershipResolution
type Input = McpToolArguments['storyforge_world_power_change'] | McpToolArguments['storyforge_world_power_remove']
type Change = Input['change']
type Row = Record<string, unknown>
type Patch = Record<string, string>
type Cascade = Awaited<ReturnType<typeof previewRegisteredReferenceCascade>>[number]
type Impact = { table: string; id: number; before: Row; patch: Row }
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const outsideAuthority = () => new McpActionError('conflict', new ProjectCopyText('/source_14f105091f322675e0bf29b1', 'This change affects another Work or World. Review its references in the native StoryForge editor.'))

export interface McpPowerManualReview {
  action: Change['action']
  title: string
  group?: string
  recordId?: number
  stageId?: string
  before?: object
  after?: object
  affected: { table: string; id: number; title: string; fields: string[] }[]
}

function makePatch(scope: WorkspaceScope, change: Change, old: McpPowerRecordRow | undefined, stageId?: string): { patch: Patch; stageId?: string } {
  try {
    switch (change.action) {
      case 'save-overview':
        if (!old && !change.value.length) throw invalid(new ProjectCopyText('/source_1d4c8196445a7c4a8d811bdd', 'Enter the power overview before creating a record.'))
        return { patch: { powerHierarchy: change.value } }
      case 'save-rules':
        return { patch: change.fields }
      case 'create-path': {
        const name = change.name.trim()
        if (!name) throw invalid(new ProjectCopyText('/source_e07afecda317b76a579276f2', 'Enter a cultivation path name.'))
        return { patch: { name, description: '', stages: '[]' } }
      }
      case 'edit-path':
        if (change.fields.name !== undefined && !change.fields.name.trim()) throw invalid(new ProjectCopyText('/source_e07afecda317b76a579276f2', 'Enter a cultivation path name.'))
        return { patch: change.fields }
      case 'add-stage': {
        const next = addCultivationStageV1(old!.stages as string, stageId)
        return { patch: { stages: next.stages }, stageId: next.stageId }
      }
      case 'edit-stage':
        return { patch: { stages: editCultivationStageV1(scope, old as unknown as CultivationSystem, change.stageId, change.fields) }, stageId: change.stageId }
      case 'remove-stage':
        return { patch: { stages: removeCultivationStageV1(old!.stages as string, change.stageId) }, stageId: change.stageId }
      case 'remove-path': return { patch: {} }
    }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw invalid(error instanceof Error ? error.message : new ProjectCopyText('/source_4a94ffe620f218c7e4d1962d', 'Review the original cultivation graph.'))
  }
}

function stageImpacts(before: string, after: string, registered: Cascade[]): Impact[] {
  const previous = new Map(decodePowerStagesStrictV1(before).map(stage => [stage.id, stage]))
  const next = new Map(decodePowerStagesStrictV1(after).map(stage => [stage.id, stage]))
  return registered.flatMap(({ table, key, row }) => {
    let patch: Row | undefined
    if (table === 'cultivationProgress' && typeof row.stageId === 'string') {
      patch = cultivationProgressStageSourceChangeV1(row.status as CultivationProgress['status'], previous.get(row.stageId), next.get(row.stageId))
    } else if ((table === 'characters' || table === 'codexEntries') && typeof row.cultivationStageId === 'string'
      && previous.has(row.cultivationStageId) && !next.has(row.cultivationStageId)) patch = { cultivationStageId: null }
    return patch ? [{ table, id: key, before: row, patch }] : []
  })
}

function pathRemovalExtras(recordId: number, registered: Cascade[]): Impact[] {
  return registered.flatMap(({ table, key, row }) => {
    let patch: Row | undefined
    if ((table === 'characters' || table === 'codexEntries') && row.cultivationSystemId === recordId) patch = { cultivationStageId: null }
    if (table === 'cultivationProgress' && row.cultivationSystemId === recordId) patch = { stageId: null, status: 'source-missing' }
    if (table === 'temporalFacts' && row.sourceCultivationSystemId === recordId && row.status !== 'rejected' && row.status !== 'superseded') patch = { status: 'source-missing' }
    return patch ? [{ table, id: key, before: row, patch }] : []
  })
}

function summarizeImpacts(cascade: Cascade[], impacts: Impact[]) {
  const merged = new Map<string, McpPowerManualReview['affected'][number]>()
  const add = (table: string, id: number, row: Row, fields: string[]) => {
    const key = `${table}:${id}`, existing = merged.get(key)
    merged.set(key, { table, id, title: String(row.name ?? row.keyword ?? row.characterName ?? row.title ?? ''),
      fields: [...new Set([...(existing?.fields ?? []), ...fields])].sort() })
  }
  for (const entry of cascade) add(entry.table, entry.key, entry.row, entry.fields)
  for (const entry of impacts) add(entry.table, entry.id, entry.before, Object.keys(entry.patch))
  return [...merged.values()]
}

function powerValuesForReview(fields: Row) {
  if (typeof fields.stages !== 'string') return fields
  try { return { ...fields, stages: decodePowerStagesStrictV1(fields.stages) } }
  catch { return fields }
}

export async function previewMcpPowerManual(owner: Owner, input: Input, allocatedStageId?: string, transaction?: Transaction) {
  const { change } = input
  const { action } = change
  const worldGroupId = input.worldGroupId ?? null
  const table: McpToolArguments['storyforge_world_power_list']['table'] = action === 'save-overview'
    ? 'worldviews' : action === 'save-rules' ? 'powerSystems' : 'cultivationSystems'
  const recordId = 'recordId' in change ? change.recordId : undefined
  const current = recordId === undefined ? undefined : await readPowerRecord(owner, table, recordId, worldGroupId, transaction)
  const roster = current ? undefined : await readMcpPowerRecordSet(owner, table, worldGroupId, transaction)
  const partition = current?.partition ?? roster!.partition
  const old = current?.row
  if ((old ? hash(old) : roster!.collectionRevision) !== input.expectedRevision) throw stalePowerSource()
  if (!old && table !== 'cultivationSystems' && roster!.rows.length) throw invalid(new ProjectCopyText('/source_5cd20a0a585f02eb014d0e4f', 'Select the exact existing record before saving.'))
  const { patch, stageId } = makePatch(partition.scope, change, old, allocatedStageId)
  const changed = action === 'remove-path' || !old || Object.entries(patch).some(([key, value]) => old[key] !== value)
  const cascade = action === 'remove-path' ? await readMcpRegisteredCascade(owner.scope, table, change.recordId, transaction) : []
  const impacts: Impact[] = action === 'remove-path' ? pathRemovalExtras(change.recordId, cascade) : []
  if (changed && old && recordId !== undefined && action !== 'remove-path') {
    if (patch.stages !== undefined) impacts.push(...stageImpacts(old.stages as string, patch.stages, await previewRegisteredReferenceCascade(table, recordId, transaction)))
    const facts = await previewSettingAssertionSourceStatusV1({ projectId: owner.scope.projectId, table, recordId, changedFields: Object.keys(patch) },
      { ...old, ...patch }, transaction)
    for (const { fact, status } of facts) impacts.push({ table: 'temporalFacts', id: fact.id, before: { ...fact }, patch: { status } })
  }
  for (const entry of impacts) if (!await assertRecordInScope(owner.scope, entry.table, entry.before)) throw outsideAuthority()
  const review: McpPowerManualReview = { action, title: old ? mcpPowerRecordName(old, table) : patch.name || (table === 'worldviews' ? getProjectCopy().text('/source_a6c8ace3cfe47ce3acc67936') : getProjectCopy().text('/source_a7965b1ddefc2d0a928e0083')),
    group: partition.groupName, recordId, stageId,
    before: old && powerValuesForReview(action === 'remove-path' ? old : Object.fromEntries(Object.keys(patch).map(key => [key, old[key]]))),
    after: action === 'remove-path' ? undefined : powerValuesForReview(patch), affected: summarizeImpacts(cascade, impacts) }
  const approvalHash = hash({ revision: input.expectedRevision, group: partition.groupRevision, table, stageId, patch, cascade, impacts })
  return { review, approvalHash, table, worldGroupId, recordId, stageId, changed, old, patch, impacts, cascade }
}

export async function recoverMcpPowerManual(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.powerRecordChange
  if (!proof || !change) return undefined
  return { ...change, changed: true, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash, path: mcpPowerPath(owner) }
}

export async function applyMcpPowerManual(owner: Owner, auth: McpAuthorization, input: Input, operationId: string,
  approvedHash: string, allocatedStageId?: string) {
  const plan = await previewMcpPowerManual(owner, input, allocatedStageId)
  if (plan.approvalHash !== approvedHash) throw stalePowerSource()
  const { action } = input.change
  const { scope } = owner
  if (!plan.changed) return { action, changed: false, recordId: plan.recordId, expectedRevision: input.expectedRevision, path: mcpPowerPath(owner) }
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_b6b28447bdea44b2c84efa16'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: PowerRecordWriteAuthorityV1 = {
    async assertCurrent(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await previewMcpPowerManual(owner, input, allocatedStageId, transaction)).approvalHash !== approvedHash) throw stalePowerSource()
    },
    async record(recordId, transaction) {
      const actual = await transaction.table<McpPowerRecordRow, number>(plan.table).get(recordId)
      if (action === 'remove-path' ? actual !== undefined : !actual || (actual.worldGroupId ?? null) !== plan.worldGroupId
        || !await assertRecordInScope(scope, plan.table, actual, { owner: 'world' })
        || plan.old && actual.ragDocumentId !== plan.old.ragDocumentId
        || Object.entries(plan.patch).some(([field, value]) => actual[field] !== value)) throw new ProjectCopyError('/source_3d49a56e03e91b25db6bf7f0', 'The original native power record could not be verified.')
      const cascade = await verifyMcpRegisteredCascade(plan.cascade, transaction)
      const modifications = await Promise.all(plan.impacts.map(async entry => {
        const row = await transaction.table<Row, number>(entry.table).get(entry.id)
        if (!row || Object.entries(entry.patch).some(([field, value]) => canonicalStringify(row[field]) !== canonicalStringify(value))) {
          throw new ProjectCopyError('/source_344e135682d03caa5f11c519', 'The original native cultivation reference could not be verified.')
        }
        if (!cascade.some(change => change.table === entry.table && change.id === entry.id)
          && hash(row) !== hash({ ...entry.before, ...entry.patch, updatedAt: row.updatedAt })) throw new ProjectCopyError('/source_e2ac4bd2450f554b6fe9391e', 'The native reference changed outside the reviewed fields.')
        return { table: entry.table, id: entry.id, row }
      }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changeCount: 1, changedRecords: 1 + plan.review.affected.length,
        postStateHash: hash({ actual, cascade, modifications }), powerRecordChange: { action, table: plan.table, worldGroupId: plan.worldGroupId,
          recordId, stageId: plan.stageId, expectedRevision: actual ? hash(actual) : null,
          affected: plan.review.affected.map(({ table, id, fields }) => ({ table, id, fields })) } }, transaction)
    },
  }
  const data = { projectId: scope.projectId, worldGroupId: plan.worldGroupId, id: plan.recordId, ...plan.patch }
  const systems = useCultivationStore.getState()
  switch (input.change.action) {
    case 'save-overview': await useWorldviewStore.getState().saveWorldview(data, scope, undefined, authority); break
    case 'save-rules': await useWorldviewStore.getState().savePowerSystem(data, scope, undefined, authority); break
    case 'create-path': await systems.addSystem({ ...data, name: plan.patch.name, description: plan.patch.description, stages: plan.patch.stages }, scope, authority); break
    case 'edit-path': await systems.updateSystem(input.change.recordId, plan.patch, { scope }, authority); break
    case 'add-stage': case 'remove-stage':
      await systems.updateSystem(input.change.recordId, plan.patch, { scope, expectedStages: plan.old!.stages as string }, authority); break
    case 'edit-stage': await systems.updateSystem(input.change.recordId, {}, { scope, expectedStages: plan.old!.stages as string,
      stageEdit: { stageId: input.change.stageId, patch: input.change.fields } }, authority); break
    case 'remove-path': await systems.deleteSystem(input.change.recordId, scope, authority); break
  }
  const result = await recoverMcpPowerManual(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_47d8a62134542e223d8b25ae', 'The original native power receipt could not be verified.')
  return result
}
