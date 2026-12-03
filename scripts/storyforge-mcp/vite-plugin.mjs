import { resolve } from 'node:path'
import { installStoryForgeBrowserMcp } from './browser-host.mjs'

/** @returns {import('vite').Plugin} */
export function storyForgeMcpPlugin() {
  return {
    name: 'storyforge-external-mcp',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(installStoryForgeBrowserMcp(server.httpServer, {
        command: process.execPath,
        args: [resolve(server.config.root, 'scripts/storyforge-mcp/stdio.mjs')],
        env: {},
      }))
    },
  }
}
