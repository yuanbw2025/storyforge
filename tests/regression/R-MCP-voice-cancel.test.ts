import { afterEach, describe, expect, it, vi } from 'vitest'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import { approveCommand } from '../../src/lib/storyforge-mcp/application/approve'
import { McpSession } from '../../src/lib/storyforge-mcp/application/session'
import { getOrStartMcpReceipt, readMcpReceipt } from '../../src/lib/storyforge-mcp/receipts'

const device = vi.hoisted(() => ({ prepare: vi.fn(), start: vi.fn(), ownership: vi.fn() }))
vi.mock('../../src/lib/storyforge-mcp/authorization', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/storyforge-mcp/authorization')>(),
  readAuthorizedWorkspace: device.ownership,
}))
vi.mock('../../src/lib/storyforge-mcp/chat-live-voice', () => ({
  prepareMcpChatVoiceSession: device.prepare, startMcpChatVoiceSession: device.start,
}))
vi.mock('../../src/lib/storyforge-mcp/longform-voice', () => ({
  prepareMcpLongformVoice: device.prepare, startMcpLongformVoice: device.start,
}))

function gate() {
  let open!: () => void
  const wait = new Promise<void>(resolve => { open = resolve })
  return { wait, open }
}

async function prepare(mode: 'chat' | 'longform') {
  const scopeKey = crypto.randomUUID()
  const auth = { capability: 'workspace-author' as const, scopeKey, accountSession: 'local-author',
    expiresAt: null, signal: new AbortController().signal }
  const app = new McpSession(auth, new McpAuthorWindow(), vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
  const args = { requestKey: crypto.randomUUID(), expectedRevision: '1'.repeat(64) }
  const command = mode === 'chat'
    ? { name: 'storyforge_chat_player_voice_session_control', args: { ...args, sessionId: 1, baseSequence: 1,
      baseStateHash: '2'.repeat(64), action: { kind: 'listen' } } } as const
    : { name: 'storyforge_longform_voice_change', args: { ...args, action: {
      kind: 'speak', eventId: 1, sourceHash: '3'.repeat(64),
    } } } as const
  const receipt = await getOrStartMcpReceipt({ name: command.name, scopeKey, requestKey: args.requestKey,
    inputHash: '4'.repeat(64), actionSchemaHash: '5'.repeat(64) })
  app.pending.set(receipt.id, { command: { ok: true, ...command }, receipt, title: 'Voice' })
  return { app, scopeKey, id: receipt.id }
}

afterEach(() => { vi.resetAllMocks() })

describe('MCP voice cancellation across device startup', () => {
  it.each(['chat', 'longform'] as const)('does not start %s voice after cancelling during preparation', async mode => {
    const { app, id, scopeKey } = await prepare(mode)
    const preparing = gate(), resume = gate()
    device.prepare.mockImplementation(async () => { preparing.open(); await resume.wait; return {} })
    device.start.mockReturnValue({ identity: {}, done: Promise.resolve({ kind: 'played' }) })
    const approval = approveCommand(app, id, {})
    try {
      await preparing.wait
      expect((await readMcpReceipt(scopeKey, id))?.state).toBe('running')
      const cancelled = app.cancel(id)
      const observed = gate()
      const signal = app.cancellableRequests.get(id)?.controller.signal
      signal?.addEventListener('abort', observed.open, { once: true })
      await Promise.race([cancelled, observed.wait])
      resume.open()
      await approval
      expect(await cancelled).toMatchObject({ operationId: id, state: 'cancelled' })
      expect(device.start).not.toHaveBeenCalled()
      expect((await readMcpReceipt(scopeKey, id))?.state).toBe('cancelled')
      expect(app.cancellableRequests.has(id)).toBe(false)
    } finally { resume.open(); await approval; app.dispose() }
  })

  it('stops the actual recording if it starts during the cancellation permission check', async () => {
    const { app, id, scopeKey } = await prepare('chat')
    const preparing = gate(), resume = gate(), checking = gate(), authorized = gate(), recording = gate(), ended = gate()
    const stop = vi.fn(ended.open)
    device.ownership.mockResolvedValueOnce({}).mockImplementationOnce(async () => {
      checking.open()
      await authorized.wait
      return {}
    })
    device.prepare.mockImplementation(async () => { preparing.open(); await resume.wait; return {} })
    device.start.mockImplementation(() => {
      recording.open()
      return { identity: {}, read: () => ({ phase: 'listening' }), stop, done: ended.wait.then(() => ({ kind: 'cancelled' })) }
    })
    const approval = approveCommand(app, id, {})
    try {
      await preparing.wait
      const cancelled = app.cancel(id)
      await Promise.race([checking.wait, cancelled])
      resume.open()
      await recording.wait
      authorized.open()
      expect(await cancelled).toMatchObject({ operationId: id, state: 'cancelled' })
      expect(stop).toHaveBeenCalledTimes(1)
      expect((await readMcpReceipt(scopeKey, id))?.state).toBe('cancelled')
      expect(app.voiceActivities.has(id)).toBe(false)
      expect((await app.cancel(id)).state).toBe('cancelled')
      expect(stop).toHaveBeenCalledTimes(1)
    } finally { resume.open(); authorized.open(); ended.open(); await approval; app.dispose() }
  })

  it('leaves the original playback alone if the cancelling caller loses workspace access', async () => {
    const { app, id, scopeKey } = await prepare('longform')
    const preparing = gate(), resume = gate()
    device.ownership.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('permission lost'))
    device.prepare.mockImplementation(async () => { preparing.open(); await resume.wait; return {} })
    device.start.mockReturnValue({ identity: {}, done: Promise.resolve({ kind: 'played' }) })
    const approval = approveCommand(app, id, {})
    try {
      await preparing.wait
      await expect(app.cancel(id)).rejects.toThrow('permission lost')
      resume.open()
      await approval
      expect(device.start).toHaveBeenCalledTimes(1)
      expect((await readMcpReceipt(scopeKey, id))?.state).toBe('completed')
    } finally { resume.open(); await approval; app.dispose() }
  })
})
