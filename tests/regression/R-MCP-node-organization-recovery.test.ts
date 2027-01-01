import { afterEach, expect, it, vi } from 'vitest'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import { McpSession } from '../../src/lib/storyforge-mcp/application/session'
import { getOrStartMcpReceipt, readMcpReceipt, updateMcpReceipt } from '../../src/lib/storyforge-mcp/receipts'

const storage = vi.hoisted(() => ({ authorize: vi.fn(), snapshot: vi.fn(), organization: vi.fn() }))
vi.mock('../../src/lib/storyforge-mcp/authorization', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/storyforge-mcp/authorization')>(),
  readAuthorizedWorkspace: storage.authorize,
}))
vi.mock('../../src/lib/storyforge-mcp/author-text', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/storyforge-mcp/author-text')>(),
  readMcpSnapshotAuthorProof: storage.snapshot,
}))
vi.mock('../../src/lib/agent/chapter-organization', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/agent/chapter-organization')>(),
  readChapterOrganizationNodeDecisionV1: storage.organization,
}))

async function start(name = 'storyforge_node_candidate_decide') {
  const scopeKey = crypto.randomUUID()
  const auth = { capability: 'workspace-author' as const, scopeKey, accountSession: 'local-author',
    expiresAt: null, signal: new AbortController().signal }
  const app = new McpSession(auth, new McpAuthorWindow(), vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
  const { id } = await getOrStartMcpReceipt({ name, scopeKey, requestKey: crypto.randomUUID(),
    inputHash: '4'.repeat(64), actionSchemaHash: '5'.repeat(64) })
  await updateMcpReceipt({ id, scopeKey, expectedState: 'awaiting_author', patch: { state: 'running' } })
  app.executing.add(id)
  const owner = { scope: { projectId: 13, workId: 34 } }
  storage.authorize.mockResolvedValue(owner)
  const interrupt = async () => {
    const stored = await updateMcpReceipt({ id, scopeKey, expectedState: 'running', patch: { state: 'needs_verification' } })
    expect(stored?.state).toBe('needs_verification')
    app.executing.delete(id)
  }
  return { app, owner, id, scopeKey, interrupt }
}

afterEach(() => { vi.resetAllMocks() })

it('keeps the active read coherent when organization ends during the final snapshot lookup', async () => {
  const { app, id, owner, scopeKey, interrupt } = await start()
  const written = { facts: 1, timeline: 1 }
  const domainStatus = { facts: 'adopted', timeline: 'adopted' }
  storage.snapshot.mockImplementationOnce(async () => { await interrupt() })
  storage.organization.mockImplementation(async (scope, matches) => {
    expect(scope).toBe(owner.scope)
    expect(matches({ operationId: 'unrelated' })).toBe(false)
    expect(matches({ operationId: id })).toBe(true)
    return { event: { id: 2 }, conversation: { id: 3 },
      candidate: { chapterId: 5, domainStatus, nodeDecision: { flowId: 7, runId: 8, nodeId: 'organize', written, inFlight: null } } }
  })
  expect(await app.getOperation(id)).toEqual({ state: 'running', operationId: id })
  expect(storage.organization).not.toHaveBeenCalled()
  const persisted = await readMcpReceipt(scopeKey, id)
  expect(persisted?.state).toBe('needs_verification')
  const progress = await app.getOperation(id)
  expect(progress).toMatchObject({ state: 'needs_verification', operationId: id,
    result: { chapterId: 5, organization: { written, domainStatus, originalOperationId: id, unresolvedDomain: null } } })
  expect(await app.getOperation(id)).toEqual(progress)
  expect(await readMcpReceipt(scopeKey, id)).toEqual(persisted)
})

it('prefers a verified completion during execution and never recovers a partial domain while active', async () => {
  const { app, id } = await start()
  expect((await app.getOperation(id)).state).toBe('running')
  storage.snapshot.mockResolvedValueOnce({ receipt: { nodeCandidateChange: { action: 'adopt' }, postStateHash: 'post' }, snapshotId: 42 })
  expect(await app.getOperation(id)).toMatchObject({ state: 'committed', operationId: id, result: { snapshotId: 42 } })
  expect(storage.organization).not.toHaveBeenCalled()
})

it('keeps a settled interruption with no matching native evidence unverified', async () => {
  const { app, id, interrupt } = await start()
  await interrupt()
  const result = await app.getOperation(id)
  expect(result.state).toBe('needs_verification')
  expect(result.result).toBeUndefined()
  expect(storage.organization).toHaveBeenCalledTimes(1)
})

it('requires current workspace authorization even during an active decision', async () => {
  const { app, id } = await start()
  storage.authorize.mockRejectedValueOnce(new Error('revoked'))
  await expect(app.getOperation(id)).rejects.toThrow('revoked')
  expect(storage.snapshot).not.toHaveBeenCalled()
  expect(storage.organization).not.toHaveBeenCalled()
})

it('does not use chapter organization recovery for a revision', async () => {
  const { app, id, interrupt } = await start('storyforge_node_candidate_revise')
  await interrupt()
  expect((await app.getOperation(id)).state).toBe('needs_verification')
  expect(storage.organization).not.toHaveBeenCalled()
})
