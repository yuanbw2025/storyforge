import { createStoryForgeMcpBroker } from './broker.mjs'
import { createStoryForgeMcpHttpHandler, SOURCE_MCP_PATH } from './http.mjs'
export { readStoryForgeGalleryOrigin } from './community-gallery.mjs'

/** @param {import('node:events').EventEmitter | null | undefined} server @param {import('./http.mjs').BrowserLaunch} launch @param {string | null} [galleryOrigin] */
export function installStoryForgeBrowserMcp(server, launch, galleryOrigin) {
  const broker = createStoryForgeMcpBroker()
  server?.once('close', () => broker.close())
  return createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH, browserLaunch: launch, galleryOrigin })
}
