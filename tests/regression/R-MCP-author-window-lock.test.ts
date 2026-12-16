import { expect, test, vi } from 'vitest'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'

test('releases a shared grant when an author window closes before its lock callback runs', async () => {
  let grant: (() => Promise<void>) | undefined
  const request = vi.fn((name: string, _options: LockOptions, callback: (lock: Lock) => Promise<void>) =>
    new Promise<void>((resolve, reject) => {
      grant = async () => {
        await callback({ name, mode: 'shared' }).then(resolve, reject)
      }
    }))
  vi.stubGlobal('navigator', { locks: { request } })
  const authorWindow = new McpAuthorWindow()
  try {
    const started = authorWindow.start()
    expect(request).toHaveBeenCalledOnce()
    authorWindow.close()
    if (!grant) throw Error('Expected a pending shared lock callback')
    await grant()
    await started
  } finally {
    authorWindow.close()
    vi.unstubAllGlobals()
  }
}, 1_000)
