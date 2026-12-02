import { resolve } from 'node:path'
import { createStoryForgeMcpBroker } from './broker.mjs'
import { createStoryForgeMcpHttpHandler, SOURCE_MCP_PATH } from './http.mjs'

export function storyForgeMcpPlugin() {
  return {
    name: 'storyforge-external-mcp',
    apply: 'serve',
    configureServer(server) {
      const broker = createStoryForgeMcpBroker()
      server.httpServer?.once('close', () => broker.close())
      server.middlewares.use(createStoryForgeMcpHttpHandler({
        broker,
        path: SOURCE_MCP_PATH,
        browserLaunch: {
          command: process.execPath,
          args: [resolve(server.config.root, 'scripts/storyforge-mcp/stdio.mjs')],
          env: {},
        },
      }))
    },
  }
}
