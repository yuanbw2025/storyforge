import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { saveClientAccount } from '../../src/lib/account/client-account'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { findMcpWorkspaceDeletion, inspectMcpWorkspaceDeletion, runMcpWorkspaceDeletion } from '../../src/lib/storyforge-mcp/workspace-deletion'
import { BUILTIN_WORKSPACE_UIDS } from '../../src/lib/workspace/builtin-identity'
import { createWorldWork } from '../../src/lib/workspace/works'
import { useNoteStore } from '../../src/stores/note'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => { await db.delete(); await db.open(); saveClientAccount(null) })
afterEach(() => { saveClientAccount(null); db.close() })

describe('MCP native workspace deletion authority', () => {
  it.each(['workspace', 'work'] as const)('rolls back %s deletion when authorization ends during the receipt write', async kind => {
    const fixture = await seedCurrentWorkspace('撤权保留世界', { purpose: 'world-engine' })
    const { projectId, worldId, workId } = fixture.scope
    const sibling = await createWorldWork(projectId, { title: '仍可打开的作品' })
    const noteId = await useNoteStore.getState().addNote(projectId, '保留原作者记录', undefined, 'yellow', fixture.scope)
    const controller = new AbortController()
    const expiresAt = Date.now() + 60_000
    const auth = { ...await prepareMcpGrant('workspace-lifecycle', projectId), signal: controller.signal, expiresAt }
    const target = kind === 'workspace' ? { kind } : { kind, workId }
    const review = await inspectMcpWorkspaceDeletion(auth, target)
    const operation = { id: 'op_' + crypto.randomUUID(), expiresAt }
    const revoke = () => controller.abort()
    db.workspaceDeletionReceipts.hook('creating', revoke)
    try {
      await expect(runMcpWorkspaceDeletion(auth, review, operation)).rejects.toBeDefined()
    } finally { db.workspaceDeletionReceipts.hook('creating').unsubscribe(revoke) }
    expect(controller.signal.aborted).toBe(true)
    expect(await db.projects.get(projectId)).toMatchObject({ activeWorldId: worldId, activeWorkId: workId })
    expect(await db.worlds.get(worldId)).toBeDefined()
    expect(await db.works.get(workId)).toBeDefined()
    expect(await db.works.get(sibling.id!)).toBeDefined()
    expect(await db.notes.get(noteId)).toMatchObject({ content: '保留原作者记录' })
    expect(await db.workspaceDeletionReceipts.where('operationId').equals(operation.id).first()).toBeUndefined()
  })

  it('keeps the original receipt with its deleted project after restoring the backup and re-pairing', async () => {
    const account = { userId: crypto.randomUUID(), token: 'a'.repeat(43), email: 'author@example.test', verifiedAt: Date.now() }
    saveClientAccount(account)
    const fixture = await seedCurrentWorkspace('回执归属样例')
    const expiresAt = Date.now() + 60_000
    const signal = new AbortController().signal
    const author = { ...await prepareMcpGrant('workspace-lifecycle', fixture.scope.projectId), signal, expiresAt }
    const library = async () => ({ ...await prepareMcpGrant('library'), signal, expiresAt })
    await useNoteStore.getState().addNote(fixture.scope.projectId, '备份中的原作者记录', undefined, 'yellow', fixture.scope)
    const backup = await exportProjectJSON(fixture.scope.projectId)
    const target = { kind: 'work', workId: fixture.scope.workId } as const
    const review = await inspectMcpWorkspaceDeletion(author, target)
    expect(review).toMatchObject({ target, deleted: 'workspace', backupRequired: true })
    const operation = { id: 'op_' + crypto.randomUUID(), expiresAt }
    const original = await runMcpWorkspaceDeletion(author, review, operation)
    expect(original).toMatchObject({ workspaceUid: fixture.project.workspaceUid, target, deleted: 'workspace' })
    const restoredId = await importProjectJSON(backup)
    expect(restoredId).not.toBe(fixture.scope.projectId)
    expect(await db.projects.get(restoredId)).toMatchObject({ workspaceUid: fixture.project.workspaceUid })
    expect(await db.notes.where('projectId').equals(restoredId).first()).toMatchObject({ content: '备份中的原作者记录' })
    const restored = { ...await prepareMcpGrant('workspace-lifecycle', restoredId), signal, expiresAt }
    expect(restored.scopeKey).not.toBe(author.scopeKey)
    expect(await findMcpWorkspaceDeletion(restored, operation.id)).toBeUndefined()
    await expect(inspectMcpWorkspaceDeletion(author, { kind: 'workspace' })).rejects.toMatchObject({ state: 'not_available' })
    saveClientAccount({ ...account, verifiedAt: account.verifiedAt + 1 })
    expect(await findMcpWorkspaceDeletion(await library(), operation.id)).toEqual(original)
    const reservedId = 'op_' + crypto.randomUUID()
    const record = await db.workspaceDeletionReceipts.where('operationId').equals(operation.id).first()
    await db.workspaceDeletionReceipts.add({ ...record!, id: undefined, operationId: reservedId,
      workspaceUid: BUILTIN_WORKSPACE_UIDS.mistHarbor })
    expect(await findMcpWorkspaceDeletion(await library(), reservedId)).toBeUndefined()
    saveClientAccount({ ...account, userId: crypto.randomUUID() })
    expect(await findMcpWorkspaceDeletion(await library(), operation.id)).toBeUndefined()
    saveClientAccount(account)
    await db.workspaceDeletionReceipts.where('operationId').equals(operation.id).modify({ expiresAt: 1 })
    expect(await findMcpWorkspaceDeletion(await library(), operation.id)).toBeUndefined()
  })
})
