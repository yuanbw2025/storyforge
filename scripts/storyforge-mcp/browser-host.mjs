import { createStoryForgeMcpBroker } from './broker.mjs'
import { createStoryForgeMcpHttpHandler, SOURCE_MCP_PATH } from './http.mjs'

export function installStoryForgeBrowserMcp(server, launch) {
  const broker = createStoryForgeMcpBroker()
  server?.once('close', () => broker.close())
  return createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH, browserLaunch: launch })
}
