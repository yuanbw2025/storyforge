import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { listMcpSnapshots } from '../../src/lib/storyforge-mcp/snapshots'
import type { Snapshot } from '../../src/lib/types'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
import { useBackupStore } from '../../src/stores/backup'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => {
  await db.delete()
  await db.open()
  useBackupStore.setState(useBackupStore.getInitialState(), true)
})

afterEach(() => {
  vi.restoreAllMocks()
  db.close()
})

async function history() {
  const { project } = await seedCurrentWorkspace('History')
  const other = await seedCurrentWorkspace('Another workspace')
  const projectId = project.id!
  const data = JSON.stringify({ project: { workspaceUid: project.workspaceUid }, content: 'sample' })
  const records: Snapshot[] = Array.from({ length: 27 }, (_, i) => ({
    projectId, data, size: data.length, label: 'Version ' + i, type: 'auto',
    // Many equal timestamps and a backdated last insert. A primary key alone cannot decide retention.
    createdAt: i === 26 ? 1 : 10,
  }))
  records.push({ ...records[0], type: 'manual', label: 'Manual', createdAt: 0 })
  records.push({ ...records[0], projectId: other.project.id!, data: '{}', size: 2 })
  const ids = await db.snapshots.bulkAdd(records, { allKeys: true })
  return { projectId, uid: project.workspaceUid, ids, original: await db.snapshots.toArray() }
}

it('keeps metadata only in version history, including after deleting a single snapshot', async () => {
  const { projectId, ids, original } = await history()
  const store = useBackupStore.getState()
  await store.loadSnapshots(projectId)
  const rows = useBackupStore.getState().snapshots
  expect(rows.map(row => row.id)).toEqual([...ids.slice(0, 26).reverse(), ids[26], ids[27]])
  expect(rows.some(row => 'data' in row)).toBe(false)
  expect(rows.at(-1)).toMatchObject({ label: 'Manual', type: 'manual', size: original[27].size })
  expect(await db.snapshots.toArray()).toEqual(original)
  await store.deleteSnapshot(ids[3])
  expect(useBackupStore.getState().snapshots.some(row => 'data' in row || row.id === ids[3])).toBe(false)
  expect(await db.snapshots.toArray()).toEqual(original.filter(row => row.id !== ids[3]))
})

it('prunes by key without fetching backup values and preserves manual and other project rows', async () => {
  const { projectId, uid, ids, original } = await history()
  const loaded: number[] = []
  const track = (row: Snapshot) => { loaded.push(row.id!); return row }
  db.snapshots.hook('reading', track)
  try {
    await useBackupStore.getState().pruneSnapshots(projectId, uid)
  } finally { db.snapshots.hook('reading').unsubscribe(track) }
  const expired = [...ids.slice(0, 6), ids[26]]
  expect(await db.snapshots.toArray()).toEqual(original.filter(row => !expired.includes(row.id!)))
  expect(loaded).toEqual([])
})

it('rejects a stale owner and rolls back a partial maintenance failure', async () => {
  const { projectId, uid, original } = await history()
  const { pruneSnapshots } = useBackupStore.getState()
  await expect(pruneSnapshots(projectId, 'stale')).rejects.toThrow()
  expect(await db.snapshots.toArray()).toEqual(original)
  vi.spyOn(db.snapshots, 'bulkDelete').mockImplementationOnce(keys =>
    db.snapshots.delete(keys[0]).then(() => { throw new Error('maintenance failed') }),
  )
  await expect(pruneSnapshots(projectId, uid)).rejects.toThrow('maintenance failed')
  expect(await db.snapshots.toArray()).toEqual(original)
})

it('projects each MCP row before reading the next and preserves the 25-row cursor and owner guard', async () => {
  const { projectId, ids } = await history()
  const owner = await resolveWorkspaceOwnership(projectId)
  let pending = 0
  let peak = 0
  const track = (row: Snapshot) => {
    peak = Math.max(peak, ++pending)
    return { ...row, get label() { pending--; return row.label } }
  }
  db.snapshots.hook('reading', track)
  const first = await listMcpSnapshots(owner).finally(() => db.snapshots.hook('reading').unsubscribe(track))
  expect(first.snapshots.map(row => row.snapshotId)).toEqual(ids.slice(3, 28).reverse())
  expect(first.nextBeforeSnapshotId).toBe(ids[3])
  expect(first.snapshots.some(row => 'data' in row)).toBe(false)
  const second = await listMcpSnapshots(owner, first.nextBeforeSnapshotId!)
  expect(second.snapshots.map(row => row.snapshotId)).toEqual(ids.slice(0, 3).reverse())
  expect(second.nextBeforeSnapshotId).toBeNull()
  await expect(listMcpSnapshots({ ...owner, project: { ...owner.project, workspaceUid: 'stale' } })).rejects.toThrow()
  expect(peak).toBe(1)
})
