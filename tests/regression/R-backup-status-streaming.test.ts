import { afterEach, beforeEach, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import type { Snapshot } from '../../src/lib/types'
import { backupOwnerKey, useBackupStore } from '../../src/stores/backup'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => {
  await db.delete()
  await db.open()
  useBackupStore.setState(useBackupStore.getInitialState(), true)
})

afterEach(() => db.close())

async function fixture() {
  const { project } = await seedCurrentWorkspace('Backup status')
  const owner = { projectId: project.id!, workspaceUid: project.workspaceUid }
  const snapshot = (createdAt: number, data = JSON.stringify({ project: { workspaceUid: owner.workspaceUid } }), type: Snapshot['type'] = 'auto') =>
    ({ projectId: owner.projectId, type, data, createdAt, size: data.length, label: 'Backup' })
  const read = async () => {
    await useBackupStore.getState().readAutoBackupStatus(owner.projectId)
    return useBackupStore.getState().autoStatus[backupOwnerKey(owner)]
  }
  return { snapshot, read, owner }
}

it('checks a candidate before loading the entire automatic backup history and leaves every snapshot intact', async () => {
  const { snapshot, read, owner } = await fixture()
  const records = Array.from({ length: 20 }, (_, n) => snapshot(n + 1, JSON.stringify({
    project: { workspaceUid: owner.workspaceUid }, content: String(n).repeat(32_768),
  })))
  const ids = await db.snapshots.bulkAdd(records, { allKeys: true })
  let fetched = 0, firstCheck = 0, decoded = 0
  const trace = (row: Snapshot) => {
    fetched++
    return { ...row, get data() {
      if (!firstCheck) firstCheck = fetched
      decoded++
      return row.data
    } }
  }
  db.snapshots.hook('reading', trace)
  try {
    expect(await read()).toMatchObject({ lastSuccessAt: 20, snapshotId: ids[19], state: 'unverified' })
  } finally { db.snapshots.hook('reading').unsubscribe(trace) }
  expect(firstCheck).toBe(1)
  expect(decoded).toBe(1)
  expect(useBackupStore.getState().snapshots).toEqual([])
  expect(await db.snapshots.toArray()).toEqual(records.map((row, index) => ({ ...row, id: ids[index] })))
})

it('uses timestamp and then id, ignoring later manual, invalid and differently owned snapshots', async () => {
  const { snapshot, read } = await fixture()
  const ids = await db.snapshots.bulkAdd([
    snapshot(40), snapshot(40), snapshot(50, '{'), snapshot(51, JSON.stringify({ project: { workspaceUid: 'another' } })),
    snapshot(70, '{}', 'manual'), snapshot(12),
  ], { allKeys: true })
  expect(await read()).toMatchObject({ lastSuccessAt: 40, snapshotId: ids[1], state: 'unverified' })
  expect(await db.snapshots.count()).toBe(6)
})
