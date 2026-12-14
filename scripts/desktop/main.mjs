import { app, BrowserWindow, dialog, ipcMain, Menu, shell, session, net } from 'electron'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPortableServer } from '../distribution/server.mjs'
import { installUpdater } from './updater.mjs'
import { desktopMenuTemplate } from './application-menu.mjs'
import updater from 'electron-updater'
import { desktopDiagnostics } from './diagnostics.mjs'
import { createMacUpdater, createArchUpdater } from './mac-updater.mjs'
import { installHttpTransport } from './http-transport.mjs'
import { installFileSystemPermissions } from './file-system-permissions.mjs'
import { createDesktopLanguage, installLanguageBridge, nativeClientText, readDesktopLocale } from './language.mjs'

const root = dirname(fileURLToPath(import.meta.url))
// This identity, profile and origin are part of the data contract. Never randomize them.
const origin = 'http://localhost:17831'
app.setName('StoryForge')
app.setPath('userData', process.env.STORYFORGE_TEST_USER_DATA || join(app.getPath('appData'), 'StoryForge'))
app.setAppUserModelId('com.storyforge.client')
/** @type {import('electron').BrowserWindow | undefined} */
let window
let server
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
  app.on('second-instance', () => { window?.restore(); window?.focus() })
  app.whenReady().then(async () => {
    language = createDesktopLanguage({
      app,
      onLocaleChange: locale => Menu.setApplicationMenu(Menu.buildFromTemplate(desktopMenuTemplate(locale, process.platform))),
    })
    const text = language.text
    server = createPortableServer({ webRoot: join(root, '../../dist'),
      ...(app.isPackaged ? { localTtsRoot: join(process.resourcesPath, 'local-tts') } : {}) })
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(17831, '127.0.0.1', resolve) })
    const mainWindow = new BrowserWindow({
      width: 1440, height: 960, minWidth: 800, minHeight: 600, show: false,
      autoHideMenuBar: true, title: 'StoryForge',
      webPreferences: { preload: join(root, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true },
    })
    window = mainWindow
    installLanguageBridge({ language, window: mainWindow, ipcMain, origin, app })
    installFileSystemPermissions({ session: session.defaultSession, window: mainWindow, dialog, origin, text })
    installHttpTransport({ window: mainWindow, ipcMain, origin, fetch: net.fetch, text })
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
    function openExternal(url) {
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
    mainWindow.on('close', event => {
      if (exitApproved) return
      event.preventDefault()
      void dialog.showMessageBox(mainWindow, {
        type: 'question', buttons: [text('keepUsing'), text('exit')], defaultId: 0, cancelId: 0,
        message: text('exitTitle'), detail: text('exitDetail'),
      }).then(({ response }) => { if (response === 1) { exitApproved = true; app.quit() } })
    })
    const packageUpdater = /** @type {Partial<Record<NodeJS.Platform, typeof createMacUpdater>>} */ ({ darwin: createMacUpdater, linux: createArchUpdater })[process.platform]
    const autoUpdater = packageUpdater ? packageUpdater({ app, shell }) : updater.autoUpdater
    installUpdater({ app, window: mainWindow, ipcMain, dialog, origin, autoUpdater, text, approveExit: () => { exitApproved = true } })
    mainWindow.on('unresponsive', () => diagnostics.record('NativeUnresponsive', { process: 'renderer', reason: 'unresponsive' }))
    mainWindow.once('ready-to-show', () => mainWindow.show())
    await mainWindow.loadURL(origin + '/storyforge/')
  }).catch(() => {
    const locale = language?.getLocale() ?? readDesktopLocale(app)
    dialog.showErrorBox(nativeClientText(locale, 'startupTitle'), nativeClientText(locale, 'startupDetail'))
    exitApproved = true
    app.quit()
  })
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => { diagnostics.cleanExit(); server?.close(); server?.closeAllConnections() })
}
