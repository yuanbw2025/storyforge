import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useForeshadowStore, type ForeshadowWriteAuthority } from '../../stores/foreshadow'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { Foreshadow } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { describeMcpRegisteredCascade, readMcpRegisteredCascade, verifyMcpRegisteredCascade, type McpCascadeReview } from './registered-cascade'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_work_foreshadow_list']
type Read = McpToolArguments['storyforge_work_foreshadow_read']
type Write = McpToolArguments['storyforge_work_foreshadow_write']
type Saved = Foreshadow & { id: number }

export type ForeshadowReview = { name: string; action: Write['change']['action'] | 'read'; before?: object; after?: object;
  chapters?: Array<{ id: number; title: string }>; affected?: McpCascadeReview }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_f95315511ca4c72e08b88596', 'The native foreshadowing record or its chapter references changed. Read the latest revision.'))
const newForeshadow = { get name() { return getProjectCopy().text('/source_3cec08681dc8697f525cf770') }, type: 'chekhov', status: 'planned', description: '', notes: '',
  plantChapterId: null, resolveChapterId: null, echoChapterIds: '[]' } satisfies Omit<Foreshadow, 'projectId' | 'id' | 'createdAt' | 'updatedAt'>

async function foreshadowRows(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return (await readOwnedRows<Foreshadow>(owner.scope, 'foreshadows', { owner: 'work' }))
    .filter((row): row is Saved => row.id !== undefined).sort((left, right) => left.id - right.id)
}

async function requireForeshadow(owner: Owner, id: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const row = await db.foreshadows.get(id)
  if (!row || !await assertRecordInScope(owner.scope, 'foreshadows', row, { owner: 'work' })) throw mcpUnavailable()
  return { ...row, id }
}

export async function listMcpForeshadows(owner: Owner, input: List) {
  const rows = await foreshadowRows(owner)
  if (input.afterForeshadowId !== undefined && !rows.some(row => row.id === input.afterForeshadowId)) throw mcpUnavailable()
  const matching = rows.filter(row => (!input.status || row.status === input.status) && (input.afterForeshadowId === undefined || row.id > input.afterForeshadowId))
  const page = matching.slice(0, 40)
  return { expectedRevision: await hashCanonicalValue(rows), nextAfterForeshadowId: matching.length > page.length ? page[page.length - 1].id : null,
    foreshadows: await Promise.all(page.map(async row => ({ foreshadowId: row.id, name: row.name, type: row.type, status: row.status,
      expectedRevision: await hashCanonicalValue(row) }))) }
}

export async function readMcpForeshadow(owner: Owner, input: Pick<Read, 'foreshadowId' | 'expectedRevision'>) {
  const row = await requireForeshadow(owner, input.foreshadowId)
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw changed()
  const review: ForeshadowReview = { name: row.name, action: 'read' }
  return { row, review }
}

async function linkedChapters(owner: Owner, ids: number[]) {
  if (!ids.length) return []
  const rows = await db.chapters.bulkGet(ids)
  const result: NonNullable<ForeshadowReview['chapters']> = []
  for (const [index, row] of rows.entries()) {
    if (!row || !await assertRecordInScope(owner.scope, 'chapters', row, { owner: 'work' })) throw mcpUnavailable()
    result.push({ id: ids[index], title: row.title })
  }
  return result
}

export async function previewMcpForeshadowWrite(owner: Owner, input: Write) {
  const { change, expectedRevision } = input
  const baseline = change.action === 'create' ? await foreshadowRows(owner) : await requireForeshadow(owner, change.foreshadowId)
  if (await hashCanonicalValue(baseline) !== expectedRevision) throw changed()
  const old = Array.isArray(baseline) ? undefined : baseline
  const fields = change.action === 'remove' ? undefined : change.fields
  const { echoChapterIds, ...scalarFields } = fields ?? {}
  const patch = change.action === 'remove' ? undefined : {
    ...(change.action === 'create' && newForeshadow),
    ...scalarFields, ...(echoChapterIds !== undefined && { echoChapterIds: JSON.stringify(echoChapterIds) }),
  }
  const ids = [...new Set([scalarFields.plantChapterId, scalarFields.resolveChapterId, scalarFields.expectedResolveChapterId, ...(echoChapterIds ?? [])]
    .filter((id): id is number => typeof id === 'number'))]
  const chapters = await linkedChapters(owner, ids)
  const cascade = change.action === 'remove' ? await readMcpRegisteredCascade(owner.scope, 'foreshadows', change.foreshadowId) : []
  const review: ForeshadowReview = { action: change.action, name: patch?.name ?? old?.name ?? getProjectCopy().text('/source_3cec08681dc8697f525cf770'), chapters,
    before: old && (patch ? Object.fromEntries(Object.keys(patch).map(key => [key, Reflect.get(old, key)])) : { description: old.description, status: old.status }),
    after: patch, ...(change.action === 'remove' && { affected: describeMcpRegisteredCascade(cascade) }) }
  return { old, patch, ids, cascade, review, approvalHash: await hashCanonicalValue({ expectedRevision, chapters, cascade }) }
}

export async function recoverMcpForeshadowWrite(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.foreshadowChange
  return saved && proof ? { changed: true, ...saved, expectedRevision: proof.receipt.postStateHash,
    snapshotId: proof.snapshotId, path: workPath(owner, 'foreshadow') } : undefined
}

export async function writeMcpForeshadow(owner: Owner, auth: McpAuthorization, input: Write, operationId: string, approvalHash: string) {
  const plan = await previewMcpForeshadowWrite(owner, input)
  if (plan.approvalHash !== approvalHash) throw changed()
  const { change } = input
  if (plan.old && plan.patch && Object.entries(plan.patch).every(([key, value]) => Reflect.get(plan.old!, key) === value)) {
    return { changed: false, foreshadowId: plan.old.id, expectedRevision: input.expectedRevision, path: workPath(owner, 'foreshadow') }
  }
  const { scope } = owner
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_d34898f974fe3b953f979c46'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: ForeshadowWriteAuthority = {
    scope,
    assertCurrent: async () => {
      await assertCommitAuthority()
      const baseline = change.action === 'create' ? await foreshadowRows(owner) : await requireForeshadow(owner, change.foreshadowId)
      const expectedRevision = await Dexie.waitFor(hashCanonicalValue(baseline))
      const chapters = await linkedChapters(owner, plan.ids)
      const cascade = change.action === 'remove' ? await readMcpRegisteredCascade(scope, 'foreshadows', change.foreshadowId) : []
      if (await Dexie.waitFor(hashCanonicalValue({ expectedRevision, chapters, cascade })) !== approvalHash) throw changed()
    },
    record: async row => {
      const actual = await db.foreshadows.get(row.id)
      if (change.action === 'remove' ? actual !== undefined : !actual || canonicalStringify({ ...actual, id: row.id }) !== canonicalStringify(row) ||
        Object.entries(plan.patch ?? {}).some(([key, value]) => Reflect.get(actual, key) !== value))
        throw new ProjectCopyError('/source_d192600eb88964a071d585b9', 'The original foreshadowing result could not be verified.')
      const affected = await verifyMcpRegisteredCascade(plan.cascade)
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(actual ?? { removedForeshadowId: row.id, affected }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + affected.length, changeCount: 1, postStateHash,
        foreshadowChange: { action: change.action, foreshadowId: row.id,
          ...(change.action === 'remove' && { affected: affected.map(({ table, id, action }) => ({ table, id, action })) }) } })
    },
  }
  const store = useForeshadowStore.getState()
  if (change.action === 'create') {
    await store.addForeshadow({ ...newForeshadow, ...plan.patch, projectId: scope.projectId }, scope, authority)
  } else if (change.action === 'edit') await store.updateForeshadow(change.foreshadowId, plan.patch!, { scope, expected: plan.old, authority })
  else await store.deleteForeshadow(change.foreshadowId, authority)
  const result = await recoverMcpForeshadowWrite(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_79be490f496bc48c5fefacc8', 'The original foreshadowing receipt could not be verified.')
  return result
}
