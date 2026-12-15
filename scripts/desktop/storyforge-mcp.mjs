import { createServer } from 'node:http'
import { createStoryForgeMcpBroker } from '../storyforge-mcp/broker.mjs'
import { browserOperation, createStoryForgeMcpHttpHandler, DESKTOP_MCP_PATH } from '../storyforge-mcp/http.mjs'

/** @param {{window: import('electron').BrowserWindow, ipcMain: import('electron').IpcMain, origin: string, stdio: string, galleryOrigin?: string | null}} config */
export function installDesktopStoryForgeMcp({ window, ipcMain, origin, stdio, galleryOrigin }) {
  const broker = createStoryForgeMcpBroker()
  const owner = window.webContents
  const launch = { command: process.execPath, args: [stdio], env: { ELECTRON_RUN_AS_NODE: '1' } }
  const handle = createStoryForgeMcpHttpHandler({ broker, path: DESKTOP_MCP_PATH })
  const server = createServer((request, response) => handle(request, response, () => {
    response.writeHead(404).end()
  }))
  /** @type {Promise<string> | undefined} */
  let listening
  let closed = false

  function endpoint() {
    if (closed) throw new Error('StoryForge window has closed.')
    return listening ??= new Promise(/** @param {(value: string) => void} resolve */ (resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => {
        server.removeListener('error', reject)
        const address = server.address()
        if (!address || typeof address === 'string') {
          reject(new Error('Expected the isolated MCP server address.'))
          return
        }
        resolve('http://127.0.0.1:' + address.port + DESKTOP_MCP_PATH)
      })
    }).catch(error => {
      listening = undefined
      throw error
    })
  }

  /** @param {import('electron').IpcMainInvokeEvent} event */
  function assertWindow(event) {
    const frame = event.senderFrame
    if (!frame || event.sender !== owner || frame !== owner.mainFrame
      || !frame.url.startsWith(origin + '/storyforge/')) throw new Error('Invalid StoryForge MCP caller.')
  }

  ipcMain.handle('storyforge-mcp:window', async (event, /** @type {unknown} */ message) => {
    assertWindow(event)
    if (!message || typeof message !== 'object' || !('operation' in message) || typeof message.operation !== 'string'
      || !('input' in message) || !message.input || typeof message.input !== 'object' || Array.isArray(message.input)) {
      throw new Error('Invalid StoryForge MCP message.')
    }
    const clientEndpoint = await endpoint()
    assertWindow(event)
    return browserOperation({
      broker, owner, operation: message.operation,
      browserToken: 'browserToken' in message && typeof message.browserToken === 'string' ? message.browserToken : undefined,
      input: /** @type {Record<string, unknown>} */ (message.input), endpoint: clientEndpoint, launch, galleryOrigin,
    })
  })
  owner.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
    if (mainFrame && !inPlace) broker.revokeOwner(owner)
  })
  owner.on('render-process-gone', () => broker.revokeOwner(owner))

  function close() {
    if (closed) return
    closed = true
    ipcMain.removeHandler('storyforge-mcp:window')
    broker.close()
    server.close()
    server.closeAllConnections()
  }
  window.once('closed', close)
  return {
    close,
    /** @param {string} token */
    assertUpdateGrant(token) { broker.assertBrowserScope(token, owner, 'device-client-update') },
    setInvocationsPaused: broker.setInvocationsPaused,
  }
}
