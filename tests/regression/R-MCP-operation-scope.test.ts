import { describe, expect, it, vi } from 'vitest'
import { McpApplication } from '../../src/lib/storyforge-mcp/application'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import { assertMcpAuthorization, onMcpAuthorizationEnd, prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { readMcpReceipt, updateMcpReceipt } from '../../src/lib/storyforge-mcp/receipts'
import { workspaceReceiptOutsideScope } from '../../src/lib/storyforge-mcp/workspace-receipt-scope'
import { BUILTIN_WORKSPACE_UIDS } from '../../src/lib/workspace/builtin-identity'

const reserved = BUILTIN_WORKSPACE_UIDS.mistHarbor
const name = 'storyforge_workspace_create'

describe('MCP project receipt ownership', () => {
  it('uses native identities and leaves titles, author tools and plugin payloads alone', () => {
    const workspace = { work: { kind: 'avg', title: reserved }, workspaceUid: 'WS-' + crypto.randomUUID() }
    expect(workspaceReceiptOutsideScope({ name, result: { workspace } })).toBe(false)
    expect(workspaceReceiptOutsideScope({ name: 'storyforge_extension_tool_start', result: { workspaceUid: reserved } })).toBe(false)
    expect(workspaceReceiptOutsideScope({ name: 'storyforge_work_world_derive', nativeWorkspaceUid: reserved })).toBe(true)
    expect(workspaceReceiptOutsideScope({ name: 'storyforge_library_open', result: { item: { workspaceUid: reserved } } })).toBe(true)
    expect(workspaceReceiptOutsideScope({ name: 'storyforge_device_usage_clear', result: { target: { kind: 'project', workspaceUid: reserved } } })).toBe(true)
    const folder = { name: 'storyforge_project_import_backup_folder' }
    expect(workspaceReceiptOutsideScope({ ...folder, result: { imported: [{ workspace }], remaining: [] } })).toBe(false)
    expect(workspaceReceiptOutsideScope({ ...folder, result: { imported: [{ workspace }], remaining: [{ workspaceUid: reserved }] } })).toBe(true)
    expect(workspaceReceiptOutsideScope({ ...folder, nativeBackupFolder: {
      originalOperationId: 'original', entries: [], committedWorkspaceUids: [reserved],
    } })).toBe(true)
  })

  it('keeps an active window authorized until revocation, while honoring legacy deadlines and account changes', async () => {
    const controller = new AbortController()
    const auth = { ...await prepareMcpGrant('library'), expiresAt: null, signal: controller.signal }
    const stop = vi.fn()
    vi.useFakeTimers()
    const release = onMcpAuthorizationEnd(auth, stop)
    try {
      vi.advanceTimersByTime(24 * 60 * 60_000)
      expect(stop).not.toHaveBeenCalled()
      expect(() => assertMcpAuthorization(auth)).not.toThrow()
      expect(() => assertMcpAuthorization({ ...auth, accountSession: 'different-account' })).toThrow()
      expect(() => assertMcpAuthorization({ ...auth, expiresAt: Date.now() })).toThrow()
      controller.abort()
      expect(stop).toHaveBeenCalledTimes(1)
      expect(() => assertMcpAuthorization(auth)).toThrow()
    } finally {
      release()
      vi.useRealTimers()
    }
  })

  it('checks the workspace identity of old grants before using a lifecycle or author action', async () => {
    const auth = { ...await prepareMcpGrant('library'), expiresAt: Date.now() + 30_000, signal: new AbortController().signal }
    const workspace = { projectId: 1, worldId: 2, workId: 3, title: '自建作品', workspaceUid: reserved }
    for (const capability of ['workspace-lifecycle', 'workspace-author'] as const) {
      expect(() => assertMcpAuthorization({ ...auth, capability, workspace })).toThrow()
    }
  })

  // The test exercises the first real project-create dispatch with cold native routes.
  it('refuses reuse, lookup, cancellation and stale approval of an out-of-scope pending receipt without changing it', async () => {
    const auth = { ...await prepareMcpGrant('project-create'), expiresAt: Date.now() + 30_000, signal: new AbortController().signal }
    const actor = new McpAuthorWindow()
    const app = new McpApplication(auth, actor, vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
    try {
      const args = { title: '作者项目', product: 'avg', requestKey: crypto.randomUUID() }
      const pending = await app.dispatch(name, args)
      expect(pending.state).toBe('awaiting_author')
      const operationId = pending.operationId!
      const row = await updateMcpReceipt({ id: operationId, scopeKey: auth.scopeKey, expectedState: 'awaiting_author',
        patch: { result: { workspace: { workspaceUid: reserved, work: { kind: 'avg' } } } } })
      expect(row).toBeDefined()
      for (const result of [
        await app.dispatch('storyforge_operation_get', { operationId }),
        await app.dispatch('storyforge_operation_find', { toolName: name, originalRequestKey: args.requestKey }),
        await app.dispatch(name, args),
        await app.dispatch('storyforge_operation_cancel', { operationId }),
      ]) {
        expect(result.state).toBe('not_available')
        expect(result.result).toBeUndefined()
      }
      await app.approve(operationId)
      expect(await readMcpReceipt(auth.scopeKey, operationId)).toEqual(row)
    } finally {
      app.dispose()
      actor.close()
    }
  }, 20_000)
})
