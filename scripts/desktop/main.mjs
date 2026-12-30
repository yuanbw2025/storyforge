import { app, BrowserWindow, dialog, ipcMain, Menu, shell, session, net } from 'electron'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPortableServer } from '../distribution/server.mjs'
import { installUpdater } from './updater.mjs'
import { desktopMenuTemplate } from './application-menu.mjs'
import { createDesktopUpdateReceipts } from './update-receipts.mjs'
import updater from 'electron-updater'
import { desktopDiagnostics } from './diagnostics.mjs'
import { createMacUpdater, createArchUpdater } from './mac-updater.mjs'
import { installHttpTransport } from './http-transport.mjs'
import { installFileSystemPermissions } from './file-system-permissions.mjs'
import { createDesktopLanguage, installLanguageBridge, nativeClientText, readDesktopLocale } from './language.mjs'
import { installDesktopStoryForgeMcp } from './storyforge-mcp.mjs'
import { installDesktopRestartReadiness } from './restart-readiness.mjs'
import { readStoryForgeGalleryOrigin } from '../storyforge-mcp/community-gallery.mjs'

const root = dirname(fileURLToPath(import.meta.url))
// The installed user's profile and origin are part of the data contract.
const desktopPort = 17831
const testProfile = process.env.STORYFORGE_TEST_USER_DATA
const backgroundSmoke = Boolean(testProfile && process.env.STORYFORGE_TEST_BACKGROUND === '1')
app.setName('StoryForge')
app.setPath('userData', testProfile || join(app.getPath('appData'), 'StoryForge'))
app.setAppUserModelId('com.storyforge.client')
if (backgroundSmoke && process.platform === 'darwin') app.setActivationPolicy('accessory')
/** @type {import('electron').BrowserWindow | undefined} */
let window
/** @type {ReturnType<typeof createPortableServer> | undefined} */
let server
/** @type {ReturnType<typeof installDesktopStoryForgeMcp> | undefined} */
let desktopMcp
let exitApproved = false
/** @type {ReturnType<typeof createDesktopLanguage> | undefined} */
let language
if (!app.requestSingleInstanceLock()) app.quit()
else {
  const diagnostics = desktopDiagnostics(app.getPath('userData'), `v${app.getVersion()}+local`)
  diagnostics.start()
  process.on('uncaughtExceptionMonitor', () => diagnostics.record('NativeCrash', { process: 'browser', reason: 'uncaught' }))
  app.on('render-process-gone', (_event, _contents, details) => {
    diagnostics.recordExit({ process: 'renderer', reason: details.reason, exitCode: details.exitCode })
  })
  app.on('child-process-gone', (_event, details) => {
    diagnostics.recordExit({ process: details.type, reason: details.reason, exitCode: details.exitCode })
  })
  app.on('second-instance', () => {
    if (backgroundSmoke) return
    window?.restore()
    window?.focus()
  })
  app.whenReady().then(async () => {
    language = createDesktopLanguage({
      app,
      onLocaleChange: locale => Menu.setApplicationMenu(Menu.buildFromTemplate(desktopMenuTemplate(locale, process.platform))),
    })
    const text = language.text
    if (backgroundSmoke) app.dock?.hide()
    const webRoot = join(root, '../../dist')
    const desktopServer = createPortableServer({ webRoot,
      ...(app.isPackaged ? { localTtsRoot: join(process.resourcesPath, 'local-tts') } : {}) })
    server = desktopServer
    await new Promise((resolve, reject) => {
      desktopServer.once('error', reject)
      desktopServer.listen(backgroundSmoke ? 0 : desktopPort, '127.0.0.1', () => resolve(undefined))
    })
    const address = desktopServer.address()
    if (!address || typeof address === 'string') throw new Error('Unexpected desktop server address')
    const origin = 'http://localhost:' + address.port
    const mainWindow = new BrowserWindow({
      width: 1440, height: 960, minWidth: 800, minHeight: 600, show: false,
      focusable: !backgroundSmoke,
      autoHideMenuBar: true, title: 'StoryForge',
      webPreferences: {
        preload: join(root, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true,
        webSecurity: true, backgroundThrottling: !backgroundSmoke,
      },
    })
    window = mainWindow
    installLanguageBridge({ language, window: mainWindow, ipcMain, origin, app })
    installFileSystemPermissions({ session: session.defaultSession, window: mainWindow, dialog, origin, text })
    installHttpTransport({ window: mainWindow, ipcMain, origin, fetch: net.fetch, text })
    desktopMcp = installDesktopStoryForgeMcp({
      window: mainWindow, ipcMain, origin, stdio: join(root, '../storyforge-mcp/stdio.mjs'),
      galleryOrigin: await readStoryForgeGalleryOrigin(webRoot),
    })
    const restartReadiness = installDesktopRestartReadiness({ window: mainWindow, ipcMain, origin,
      setInvocationsPaused: desktopMcp.setInvocationsPaused })
    ipcMain.handle('client-diagnostics:read', event => {
      if (!event.senderFrame || event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || new URL(event.senderFrame.url).origin !== origin) throw new Error(text('/source_a1e406bc7e86b1522aa1d11e'))
      return diagnostics.read()
    })
    ipcMain.handle('client-diagnostics:context', (event, value) => {
      if (!event.senderFrame || event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || new URL(event.senderFrame.url).origin !== origin) throw new Error(text('/source_a1e406bc7e86b1522aa1d11e'))
      return diagnostics.setContext(value)
    })
    ipcMain.handle('client-diagnostics:allowed', event => {
      if (!event.senderFrame || event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame || new URL(event.senderFrame.url).origin !== origin) throw new Error(text('/source_a1e406bc7e86b1522aa1d11e'))
      return app.isPackaged && !process.env.STORYFORGE_TEST_USER_DATA
    })
    /** @param {string} url */
    function openExternal(url) {
      if (backgroundSmoke) return
      try {
        const target = new URL(url)
        if (['https:', 'http:'].includes(target.protocol) && !target.username && !target.password) void shell.openExternal(target.href)
      } catch { /* Invalid links have no OS effect. */ }
    }
    mainWindow.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' } })
    mainWindow.webContents.on('will-navigate', (event, url) => {
      if (!url.startsWith(origin + '/storyforge/')) { event.preventDefault(); openExternal(url) }
    })
    mainWindow.webContents.on('will-attach-webview', event => event.preventDefault())
    let confirmingExit = false
    /** @type {import('./restart-readiness.mjs').RestartReadiness | undefined} */
    let manualExit
    function cancelManualExit() {
      if (!manualExit) return
      manualExit.resume()
      manualExit = undefined
      exitApproved = false
    }
    mainWindow.webContents.on('will-prevent-unload', cancelManualExit)
    mainWindow.on('close', event => {
      if (exitApproved || backgroundSmoke || restartReadiness.consumeCrashedClose()) return
      event.preventDefault()
      if (confirmingExit) return
      confirmingExit = true
      void dialog.showMessageBox(mainWindow, {
        type: 'question', buttons: [text('keepUsing'), text('exit')], defaultId: 0, cancelId: 0,
        message: text('exitTitle'), detail: text('exitDetail'),
      }).then(async ({ response }) => {
        if (response !== 1 || restartReadiness.closeAfterRendererExit()) return
        const prepared = await restartReadiness.prepare(undefined)
        if (!prepared?.isCurrent()) {
          prepared?.resume()
          if (!mainWindow.isDestroyed()) await dialog.showMessageBox(mainWindow, {
            type: 'info', message: text('/source_096250a369c562ec8f345c3d'), detail: text('/source_9ba995716754ff1cf1b12725'),
          })
          return
        }
        manualExit = prepared
        exitApproved = true
        app.quit()
      }).catch(cancelManualExit).finally(() => { confirmingExit = false })
    })
    const packageUpdater = /** @type {Partial<Record<NodeJS.Platform, typeof createMacUpdater>>} */ ({ darwin: createMacUpdater, linux: createArchUpdater })[process.platform]
    const autoUpdater = packageUpdater ? packageUpdater({ app, shell }) : updater.autoUpdater
    installUpdater({ app, window: mainWindow, ipcMain, dialog, origin, autoUpdater, text,
      receipts: createDesktopUpdateReceipts(app.getPath('userData')), assertUpdateGrant: desktopMcp.assertUpdateGrant,
      prepareExit: restartReadiness.prepare,
      approveExit: () => {
        exitApproved = true
        return () => { exitApproved = false }
      },
    })
    mainWindow.on('unresponsive', () => diagnostics.record('NativeUnresponsive', { process: 'renderer', reason: 'unresponsive' }))
    if (!backgroundSmoke) mainWindow.once('ready-to-show', () => mainWindow.show())
    await mainWindow.loadURL(origin + '/storyforge/')
  }).catch(() => {
    if (backgroundSmoke) {
      process.stderr.write('Could not start the isolated StoryForge background test.\n')
      app.exit(1)
      return
    }
    const locale = language?.getLocale() ?? readDesktopLocale(app)
    dialog.showErrorBox(nativeClientText(locale, 'startupTitle'), nativeClientText(locale, 'startupDetail'))
    exitApproved = true
    app.quit()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => { diagnostics.cleanExit(); desktopMcp?.close(); server?.close(); server?.closeAllConnections() })
}
