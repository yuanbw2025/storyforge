import { createStoryForgeMcpBroker } from './broker.mjs'
import { createStoryForgeMcpHttpHandler, SOURCE_MCP_PATH } from './http.mjs'

/** @param {import('node:events').EventEmitter | null | undefined} server @param {import('./http.mjs').BrowserLaunch} launch */
export function installStoryForgeBrowserMcp(server, launch) {
  const broker = createStoryForgeMcpBroker()
  server?.once('close', () => broker.close())
  return createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH, browserLaunch: launch })
}
