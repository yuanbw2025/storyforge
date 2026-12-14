import { resolve } from 'node:path'
import { installStoryForgeBrowserMcp } from './browser-host.mjs'
import { resolveCommunityClientConfig } from '../../src/lib/community-works/deployment-config.mjs'
import { GALLERY_CONFIG_NAME } from './community-gallery.mjs'

/** @returns {import('vite').Plugin} */
export function storyForgeMcpPlugin() {
  /** @type {string | null} */
  let galleryOrigin = null
  return {
    name: 'storyforge-external-mcp',
    configResolved(config) {
      galleryOrigin = resolveCommunityClientConfig(config.env)?.apiOrigin ?? null
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: GALLERY_CONFIG_NAME, source: JSON.stringify(galleryOrigin) })
    },
    configureServer(server) {
      server.middlewares.use(installStoryForgeBrowserMcp(server.httpServer, {
        command: process.execPath,
        args: [resolve(server.config.root, 'scripts/storyforge-mcp/stdio.mjs')],
        env: {},
      }, galleryOrigin))
    },
  }
}
