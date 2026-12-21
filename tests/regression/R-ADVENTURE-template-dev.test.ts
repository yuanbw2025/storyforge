import { expect, it, vi } from 'vitest'
import type { Plugin, ViteDevServer } from 'vite'

const build = vi.hoisted(() => vi.fn())
vi.mock('../../scripts/adventure-player-template.mjs', () => ({ buildAdventurePlayerTemplate: build }))

it('keeps the internal build error on the server and allows retry after GET and HEAD failures', async () => {
  const use = vi.fn(), logger = { error: vi.fn() }, next = vi.fn()
  const { adventurePlayerTemplateDevPlugin } = await vi.importActual<{ adventurePlayerTemplateDevPlugin(): Plugin }>(
    '../../scripts/adventure-player-template-dev.mjs',
  )
  const plugin = adventurePlayerTemplateDevPlugin()
  if (typeof plugin.configureServer !== 'function') throw new Error('missing middleware')
  const server = { config: { base: '/storyforge/', root: '/', logger }, watcher: { on: vi.fn() }, middlewares: { use } }
  await plugin.configureServer.call({} as never, server as unknown as ViteDevServer)
  const route = use.mock.calls[0][0]
  route({ url: '/other', method: 'GET' }, {}, next)
  expect(next).toHaveBeenCalledOnce()
  const problem = new Error('/private/path')
  const zip = new Uint8Array([80, 75])
  build.mockRejectedValueOnce(problem).mockRejectedValueOnce(problem).mockResolvedValueOnce(zip)
  for (const [method, status, body] of [
    ['GET', 500, 'STORYFORGE_ADVENTURE_TEMPLATE_BUILD_FAILED'], ['HEAD', 500, undefined],
    ['GET', 200, zip], ['HEAD', 200, undefined],
  ] as const) {
    const writeHead = vi.fn()
    const actual = await new Promise(resolve => route(
      { method, url: '/storyforge/player/adventure-player-template.zip?v=12' }, { writeHead, end: resolve }, next,
    ))
    expect(writeHead).toHaveBeenCalledWith(status, expect.objectContaining({ 'Cache-Control': 'no-store' }))
    expect(actual).toBe(body)
  }
  expect(build).toHaveBeenCalledTimes(3)
  expect(logger.error).toHaveBeenCalledWith('STORYFORGE_ADVENTURE_TEMPLATE_BUILD_FAILED', { error: problem })
})
