import { afterEach, beforeEach, expect, it } from 'vitest'
import { saveClientAccount } from '../../src/lib/account/client-account'
import { db } from '../../src/lib/db/schema'
import { prepareMcpGrant, readAuthorizedWorkspace } from '../../src/lib/storyforge-mcp/authorization'
import { commitMcpWorldWorkSelection, listMcpWorldWorks, prepareMcpWorldWorkSelection,
  readMcpWorldWorkSelection } from '../../src/lib/storyforge-mcp/world-works'
import { createWorldWork } from '../../src/lib/workspace/works'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => { await db.delete(); await db.open(); saveClientAccount(null) })
afterEach(() => { saveClientAccount(null); db.close() })

it.each(['create', 'activate'] as const)('rolls back native %s when authority ends during the atomic receipt write', async kind => {
  const { scope } = await seedCurrentWorkspace('活动世界', { purpose: 'world-engine' })
  const sibling = await createWorldWork(scope.projectId, { title: '已有叙事' })
  const controller = new AbortController()
  const expiresAt = Date.now() + 60_000
  const auth = { ...await prepareMcpGrant('workspace-author', scope.projectId), signal: controller.signal, expiresAt }
  const initial = await listMcpWorldWorks(auth, 0)
  const selection = kind === 'create' ? { kind, title: '新叙事' } : { kind, workId: sibling.id! }
  const review = await prepareMcpWorldWorkSelection(auth, selection, initial.revision)
  const operation = { id: 'op_' + crypto.randomUUID(), expiresAt }
  const revoke = () => { controller.abort() }
  db.worldWorkSelectionReceipts.hook('creating', revoke)
  try {
    await expect(commitMcpWorldWorkSelection(auth, review, operation)).rejects.toBeDefined()
  } finally {
    db.worldWorkSelectionReceipts.hook('creating').unsubscribe(revoke)
  }
  expect(controller.signal.aborted).toBe(true)
  expect(await db.projects.get(scope.projectId)).toMatchObject({ activeWorldId: scope.worldId, activeWorkId: scope.workId })
  expect(await db.works.where('worldId').equals(scope.worldId).count()).toBe(2)
  expect(await db.worldWorkSelectionReceipts.where('operationId').equals(operation.id).first()).toBeUndefined()

  const allowed = { ...auth, signal: new AbortController().signal }
  const actual = await commitMcpWorldWorkSelection(allowed, review, operation)
  expect(actual).toMatchObject({ action: kind, previousWorkId: scope.workId,
    work: { title: kind === 'create' ? '新叙事' : '已有叙事' } })
  expect(await db.projects.get(scope.projectId)).toMatchObject({ activeWorkId: actual.work.id })
  await expect(readAuthorizedWorkspace(allowed)).rejects.toMatchObject({ state: 'not_available' })
  expect(await readMcpWorldWorkSelection(allowed, operation.id, true)).toEqual(actual)
})
