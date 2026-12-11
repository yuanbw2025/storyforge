import { nativeClientText } from './language.mjs'
/** @type {(key:string,params?:Record<string,string|number>)=>string} */
const sourceText = (key, params) => nativeClientText('zh-CN', key, params)

export function installUpdater({ app, window, ipcMain, dialog, origin, approveExit, autoUpdater, platform = process.platform, text = sourceText }) {
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.allowDowngrade = false
  autoUpdater.allowPrerelease = false
  /** @type {{platform:string,currentVersion:string,status:string,version?:string,progress?:number,error?:string,errorKey?:string}} */
  let state = { platform: platform === 'darwin' ? 'macos' : platform === 'linux' ? 'linux' : 'windows', currentVersion: app.getVersion(), status: 'idle' }
  const visibleState = () => ({ ...state, ...(state.errorKey ? { error: text(state.errorKey) } : {}) })
  const set = patch => {
    state = { ...state, error: undefined, errorKey: undefined, ...patch }
    if (!window.isDestroyed()) window.webContents.send('client-update:changed', visibleState())
  }
  autoUpdater.on('checking-for-update', () => set({ status: 'checking' }))
  autoUpdater.on('update-available', info => set({ status: 'available', version: info.version }))
  autoUpdater.on('update-not-available', () => set({ status: 'current', version: undefined }))
  autoUpdater.on('download-progress', progress => set({ status: 'downloading', progress: Math.floor(progress.percent) }))
  autoUpdater.on('update-downloaded', () => set({ status: 'downloaded', progress: 100 }))
  autoUpdater.on('error', () => set({ status: 'error', errorKey: 'updateNetwork' }))
  function trusted(event) {
    if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame
      || !event.senderFrame.url.startsWith(origin + '/storyforge/')) throw new Error(text('/source_513a27ef7935345da9476315'))
  }
  ipcMain.handle('client-update:state', event => { trusted(event); return visibleState() })
  ipcMain.handle('client-update:check', async event => {
    trusted(event)
    if (!app.isPackaged || !['win32', 'darwin', 'linux'].includes(platform)) return { ...state, status: 'error', errorKey: 'desktopOnly', error: text('desktopOnly') }
    if (['checking', 'downloading', 'downloaded'].includes(state.status)) return visibleState()
    try { await autoUpdater.checkForUpdates() } catch { /* The error event reports a sanitized message. */ }
    return visibleState()
  })
  ipcMain.handle('client-update:download', async event => {
    trusted(event)
    if (state.status !== 'available') return visibleState()
    const { response } = await dialog.showMessageBox(window, {
      type: 'question', buttons: [text('cancel'), text('downloadUpdate')], defaultId: 0, cancelId: 0,
      message: text('downloadTitle', { version: state.version ?? '' }), detail: text('downloadDetail'),
    })
    if (response !== 1 || state.status !== 'available') return visibleState()
    set({ status: 'downloading', progress: 0 })
    try { await autoUpdater.downloadUpdate() } catch { /* Reported by the error event. */ }
    return visibleState()
  })
  ipcMain.handle('client-update:install', async event => {
    trusted(event)
    if (state.status !== 'downloaded') return visibleState()
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', buttons: [text('installLater'), text(platform === 'linux' ? 'exitInstallerFolder' : 'exitInstall')], defaultId: 0, cancelId: 0,
      message: text('installTitle'), detail: platform === 'darwin'
        ? text('installMac')
        : platform === 'linux'
          ? text('installArch', { version: state.version ?? '' })
          : text('installWindows'),
    })
    if (response === 1 && state.status === 'downloaded') {
      if (platform === 'darwin' || platform === 'linux') {
        try { await autoUpdater.openInstaller(); approveExit(); app.quit() }
        catch { set({ status: 'error', errorKey: 'openInstallerFailed' }) }
      } else { approveExit(); autoUpdater.quitAndInstall(false, true) }
    }
    return visibleState()
  })
}
