import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useHistoricalStore, type HistoryWriteAuthority } from '../../stores/historical'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { HistoricalKeyword, HistoricalTimelineEvent } from '../types'
import type { HistoryAuthorScopeV1 } from '../types/history'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'
import { describeMcpRegisteredCascade, readMcpRegisteredCascade, verifyMcpRegisteredCascade, type McpCascadeReview } from './registered-cascade'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_history_read']
type Create = McpToolArguments['storyforge_history_create']
type Edit = McpToolArguments['storyforge_history_edit']
type HistoryKind = Read['kind']
type HistoryResultClear = { aiConsult?: null; aiBrainstorm?: null }
type Row = HistoricalKeyword | HistoricalTimelineEvent
type Saved = Row & { id: number }
const tables = { event: 'historicalTimelineEvents', keyword: 'historicalKeywords' } as const

export type HistoryReview = { label: string; kind: HistoryKind; action: 'read' | 'create' | 'edit' | 'remove'; group?: string;
  before?: object; after?: object; chapters?: { id: number; title: string }[]; affected?: McpCascadeReview }

const historyName = (row: Row) => 'title' in row ? row.title : row.keyword
function nativeHistoryPatch<T extends HistoryResultClear>(fields: T) {
  const { aiConsult, aiBrainstorm, ...authorFields } = fields
  return { ...authorFields, ...(aiConsult === null ? { aiConsult: undefined } : {}),
    ...(aiBrainstorm === null ? { aiBrainstorm: undefined } : {}) }
}
const assertHistoryOwner = (owner: Owner) => {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

export function getMcpHistoryAuthorScope(owner: Owner): HistoryAuthorScopeV1 {
  assertHistoryOwner(owner)
  const { projectId, worldId } = owner.scope
  return owner.project.workspacePurpose === 'world-engine' ? { projectId, worldId } : owner.scope
}

async function historyRows(owner: Owner, kind: HistoryKind) {
  assertHistoryOwner(owner)
  return (await readOwnedRows<Row>(owner.scope, tables[kind], { owner: 'world' }))
    .filter((row): row is Saved => row.id !== undefined).sort((left, right) => left.id - right.id)
}

async function requireHistoryItem(owner: Owner, kind: HistoryKind, itemId: number) {
  assertHistoryOwner(owner)
  const table = REGISTRY_BY_NAME.get(tables[kind])!
  const row = await table.table.get(itemId) as Saved | undefined
  if (!row || !await assertRecordInScope(owner.scope, table.name, row, { owner: 'world' })) throw mcpUnavailable()
  return row
}

export async function listMcpHistory(owner: Owner, kind: HistoryKind, afterItemId?: number) {
  const rows = await historyRows(owner, kind)
  if (afterItemId !== undefined && !rows.some(row => row.id === afterItemId)) throw mcpUnavailable()
  const matching = rows.filter(row => afterItemId === undefined || row.id > afterItemId)
  const page = matching.slice(0, 40)
  return { kind, expectedRevision: await hashCanonicalValue(rows), nextAfterItemId: matching.length > page.length ? page[page.length - 1].id : null,
    items: await Promise.all(page.map(async row => ({ itemId: row.id, name: historyName(row), era: row.era, worldGroupId: row.worldGroupId ?? null,
      ...('title' in row ? { year: row.year, date: row.date, isHistorical: row.isHistorical } : { category: row.category }), expectedRevision: await hashCanonicalValue(row) }))) }
}

export async function readMcpHistory(owner: Owner, input: Pick<Read, 'kind' | 'itemId' | 'expectedRevision'>) {
  const row = await requireHistoryItem(owner, input.kind, input.itemId)
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_3a9de57770597e56786c805a', 'Read the original history record revision.'))
  return row
}

async function historyGroup(owner: Owner, id?: number | null) {
  if (id == null) return null
  const row = await db.worldGroups.get(id)
  if (!row || !await assertRecordInScope(owner.scope, 'worldGroups', row, { owner: 'world' })) throw mcpUnavailable()
  return { id, name: row.name }
}

export async function getMcpHistoryPartition(owner: Owner, worldGroupId: number | null) {
  const scope = getMcpHistoryAuthorScope(owner)
  const project = await db.projects.get(scope.projectId)
  if (!project || Boolean(project.enableMultiWorld) !== (worldGroupId !== null)) throw mcpUnavailable()
  const group = await historyGroup(owner, worldGroupId)
  return { scope, worldGroupId, groupName: group?.name }
}

async function historyChapters(owner: Owner, ids?: number[]) {
  if (ids === undefined) return undefined
  const rows = await db.chapters.bulkGet(ids)
  const chapters: NonNullable<HistoryReview['chapters']> = []
  for (const [index, row] of rows.entries()) {
    if (!row || !await assertRecordInScope(owner.scope, 'chapters', row, { owner: 'work' })) throw mcpUnavailable()
    chapters.push({ id: ids[index], title: row.title })
  }
  return chapters
}

export async function previewMcpHistoryChange(owner: Owner, input: Create | Edit | Read) {
  const entry = 'entry' in input ? input.entry : undefined
  const kind = 'kind' in input ? input.kind : input.entry.kind
  const action: 'edit' | 'remove' | 'create' = 'itemId' in input ? (entry ? 'edit' : 'remove') : 'create'
  const old = 'itemId' in input ? await readMcpHistory(owner, { ...input, kind }) : undefined
  if (!old && await hashCanonicalValue(await historyRows(owner, kind)) !== input.expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_2cfba4a6e71dc33c3c33b7e0', 'Read the current native history roster revision.'))
  }
  const group = await historyGroup(owner, old?.worldGroupId ?? ('worldGroupId' in input ? input.worldGroupId : null))
  const fields = entry?.fields
  const name = fields && ('title' in fields ? fields.title : 'keyword' in fields ? fields.keyword : undefined)
  if (typeof name === 'string' && !name.trim()) throw new McpActionError('invalid_input', new ProjectCopyText('/source_dbd07bd27e874bdd17c54a38', 'Enter a history event or keyword name.'))
  const chapters = await historyChapters(owner, fields?.relatedChapterIds)
  const changes = action === 'remove' && old ? await readMcpRegisteredCascade(owner.scope, tables[kind], old.id) : []
  const review: HistoryReview = { kind, action, label: name ?? (old ? historyName(old) : ''), group: group?.name, chapters,
    before: old && (fields ? Object.fromEntries(Object.keys(fields).map(field => [field, Reflect.get(old, field)]))
      : { era: old.era, description: old.description, ...('title' in old ? { year: old.year, date: old.date } : { category: old.category }) }),
    after: fields, ...(action === 'remove' && { affected: describeMcpRegisteredCascade(changes) }) }
  const patch = 'itemId' in input && 'entry' in input ? nativeHistoryPatch(input.entry.fields) : fields
  const changed = !old || !patch || Object.entries(patch).some(([field, value]) => canonicalStringify(Reflect.get(old, field)) !== canonicalStringify(value))
  return { kind, action, old, group, changed, changes, review, approvalHash: await hashCanonicalValue({ revision: input.expectedRevision, group, chapters, changes }) }
}

export async function recoverMcpHistoryChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.historyChange
  if (!proof || !change) return undefined
  return { ...change, changed: true, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId, path: workPath(owner, 'history') }
}

export async function applyMcpHistoryChange(owner: Owner, auth: McpAuthorization, input: Create | Edit | Read, operationId: string, approvalHash: string) {
  const plan = await previewMcpHistoryChange(owner, input)
  const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_f2558d1620ea0c80d04e25ac', 'The native history record or references changed after review.'))
  if (plan.approvalHash !== approvalHash) throw conflict()
  if (!plan.changed) return { changed: false, itemId: plan.old?.id, expectedRevision: input.expectedRevision }
  const { scope } = owner
  const { kind, action } = plan
  const fields = 'itemId' in input && 'entry' in input
    ? nativeHistoryPatch(input.entry.fields) : 'entry' in input ? input.entry.fields : undefined
  const table = REGISTRY_BY_NAME.get(tables[kind])!.table
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_9429d4a1e008816b42855f0f'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: HistoryWriteAuthority<Row> = {
    scope,
    assertCurrent: async () => {
      await assertCommitAuthority()
      const baseline = plan.old ? await requireHistoryItem(owner, kind, plan.old.id) : await historyRows(owner, kind)
      const revision = await Dexie.waitFor(hashCanonicalValue(baseline))
      const group = await historyGroup(owner, plan.group?.id)
      const chapters = await historyChapters(owner, fields?.relatedChapterIds)
      const changes = action === 'remove' && plan.old ? await readMcpRegisteredCascade(scope, tables[kind], plan.old.id) : []
      if (await Dexie.waitFor(hashCanonicalValue({ revision, group, chapters, changes })) !== approvalHash) throw conflict()
    },
    record: async saved => {
      const itemId = saved.id
      if (itemId === undefined) throw new ProjectCopyError('/source_cbca965293bf935858c96cf6', 'The native history identity could not be verified.')
      const actual = await table.get(itemId)
      if (action === 'remove' ? actual !== undefined : !actual || !await assertRecordInScope(scope, tables[kind], actual, { owner: 'world' })
        || (actual.worldGroupId ?? null) !== (plan.group?.id ?? null)
        || Object.entries(fields ?? {}).some(([field, value]) => canonicalStringify(actual[field]) !== canonicalStringify(value))) {
        throw new ProjectCopyError('/source_ed763b092e0e9af32f430db8', 'The original history result could not be verified.')
      }
      const affected = await verifyMcpRegisteredCascade(plan.changes)
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(actual ?? { removedItemId: itemId, affected }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + affected.length, changeCount: 1, postStateHash,
        historyChange: { kind, itemId, action, ...(action === 'remove' && { affected: affected.map(({ table, id, action }) => ({ table, id, action })) }) } })
    },
  }
  const store = useHistoricalStore.getState()
  if (!('itemId' in input)) {
    const common = { projectId: scope.projectId, worldGroupId: plan.group?.id ?? null }
    if (input.entry.kind === 'event') await store.addEvent({ ...input.entry.fields, ...common }, scope, authority)
    else await store.addKeyword({ ...input.entry.fields, ...common }, scope, authority)
  } else if ('entry' in input) {
    if (input.entry.kind === 'event') await store.updateEvent(input.itemId, nativeHistoryPatch(input.entry.fields), scope, undefined, authority)
    else await store.updateKeyword(input.itemId, nativeHistoryPatch(input.entry.fields), scope, undefined, authority)
  } else if (input.kind === 'event') await store.deleteEvent(input.itemId, authority)
  else await store.deleteKeyword(input.itemId, authority)
  const result = await recoverMcpHistoryChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c2721bc8ff709015aac97714', 'The original history receipt could not be verified.')
  return result
}
