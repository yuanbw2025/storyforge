import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { saveClientAccount } from '../../src/lib/account/client-account'
import { recordUsage } from '../../src/lib/ai/usage-log'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { readMcpModelUsage } from '../../src/lib/storyforge-mcp/model-settings'
import { BUILTIN_WORKSPACE_UIDS } from '../../src/lib/workspace/builtin-identity'
import { commitMcpUsageClear, findMcpUsageClear, inspectMcpUsageClear } from '../../src/lib/storyforge-mcp/usage-clear'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => { await db.delete(); await db.open(); saveClientAccount(null) })
afterEach(() => { saveClientAccount(null); db.close() })

async function usage(projectId?: number) {
  await recordUsage({ projectId, timestamp: 1, category: 'chapter.content', provider: 'openai', model: 'fixture', taskKind: 'creation',
    inputTokens: 10, outputTokens: 1, costUsd: 0.002 })
}

async function grant(signal = new AbortController().signal) {
  return { ...await prepareMcpGrant('device-usage-maintenance'), expiresAt: Date.now() + 60_000, signal }
}

function operation() { return { id: 'op_' + crypto.randomUUID(), expiresAt: Date.now() + 60_000 } }

describe('MCP native usage clear', () => {
  it('checks the selected project identity both at review and when committing a clear', async () => {
    const { scope } = await seedCurrentWorkspace('用量归属变更')
    const { projectId } = scope
    await usage(projectId)
    const auth = await grant()
    const model = { ...auth, ...await prepareMcpGrant('device-model-config') }
    const target = { kind: 'project', projectId } as const
    const review = await inspectMcpUsageClear(auth, target)
    expect(await readMcpModelUsage(model, { projectId })).toMatchObject({ scope: 'local-project', calls: 1 })
    await db.projects.update(projectId, { workspaceUid: BUILTIN_WORKSPACE_UIDS.mistHarbor })
    await expect(readMcpModelUsage(model, { projectId })).rejects.toMatchObject({ state: 'not_available' })
    await expect(inspectMcpUsageClear(auth, target)).rejects.toMatchObject({ state: 'not_available' })
    await expect(commitMcpUsageClear(auth, review, operation())).rejects.toMatchObject({ state: 'not_available' })
    expect(await db.aiUsageLog.count()).toBe(1)
    expect(await db.usageClearReceipts.count()).toBe(0)
  })

  it.each(['write-failure', 'revoke'] as const)('preserves usage rows when receipt creation is interrupted by %s', async failure => {
    const { scope } = await seedCurrentWorkspace('保留用量日志')
    await usage(scope.projectId)
    await usage()
    const controller = new AbortController()
    const auth = await grant(controller.signal)
    const review = await inspectMcpUsageClear(auth, { kind: 'device' })
    const request = operation()
    function abortReceiptWrite() {
      if (failure === 'revoke') controller.abort()
      else throw Error('Receipt write interrupted')
    }
    db.usageClearReceipts.hook('creating', abortReceiptWrite)
    try { await expect(commitMcpUsageClear(auth, review, request)).rejects.toBeDefined() }
    finally { db.usageClearReceipts.hook('creating').unsubscribe(abortReceiptWrite) }
    expect(await db.aiUsageLog.count()).toBe(2)
    expect(await db.usageClearReceipts.get(request.id)).toBeUndefined()
  })

  it('recovers the exact result after reauthorizing the same account and keeps later rows and backups separate', async () => {
    const account = { userId: crypto.randomUUID(), token: 'a'.repeat(43), email: 'author@example.test', verifiedAt: Date.now() }
    saveClientAccount(account)
    const { scope, project } = await seedCurrentWorkspace('用量归属样例')
    const auth = await grant()
    await usage(scope.projectId)
    await usage()
    const target = { kind: 'project', projectId: scope.projectId } as const
    const review = await inspectMcpUsageClear(auth, target)
    expect(review).toMatchObject({ target: { ...target, workspaceUid: project.workspaceUid }, title: '用量归属样例', recordCount: 1 })
    const request = operation()
    const receipt = await commitMcpUsageClear(auth, review, request)
    expect(receipt).toMatchObject({ target: { ...target, workspaceUid: project.workspaceUid }, clearedEntries: 1, remainingAtCommit: 0 })
    await usage(scope.projectId)
    expect(await commitMcpUsageClear(auth, review, request)).toEqual(receipt)
    expect(await db.aiUsageLog.count()).toBe(2)
    const backup = await exportProjectJSON(scope.projectId)
    expect(JSON.stringify(backup)).not.toContain(request.id)
    saveClientAccount({ ...account, verifiedAt: account.verifiedAt + 1 })
    await expect(findMcpUsageClear(auth, request.id)).rejects.toMatchObject({ state: 'not_available' })
    expect(await findMcpUsageClear(await grant(), request.id)).toEqual(receipt)
    saveClientAccount({ ...account, userId: crypto.randomUUID() })
    expect(await findMcpUsageClear(await grant(), request.id)).toBeUndefined()
    saveClientAccount(account)
    await db.usageClearReceipts.update(request.id, { expiresAt: 1 })
    expect(await findMcpUsageClear(await grant(), request.id)).toBeUndefined()
  })
})
