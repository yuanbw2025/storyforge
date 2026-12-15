import { nativeClientText } from './language.mjs'
/** @type {(key:string,params?:Record<string,string|number>)=>string} */
const sourceText = (key, params) => nativeClientText('zh-CN', key, params)

import { validUpdateOperationId, validUpdateVersion } from './update-receipts.mjs'

/** @typedef {{browserToken:string,operationId:string,expected:{currentVersion:string,status:string,version?:string}}} ClientUpdateRequest */
/** @typedef {import('./update-receipts.mjs').UpdateAction} ClientUpdateAction */
/** @typedef {import('./update-receipts.mjs').UpdatePhase} ClientUpdatePhase */
/** @typedef {ReturnType<typeof import('./update-receipts.mjs').createDesktopUpdateReceipts>} UpdateReceipts */

/** @param {{app:any,window:any,ipcMain:any,dialog:any,origin:string,
 * prepareExit:(installOperationId:string|undefined)=>Promise<import('./restart-readiness.mjs').RestartReadiness|undefined>,
 * approveExit:()=>void|(()=>void),autoUpdater:any,text?:typeof sourceText,platform?:NodeJS.Platform,receipts?:UpdateReceipts,assertUpdateGrant?:(token:string)=>void}} options */
export function installUpdater({ app, window, ipcMain, dialog, origin, prepareExit, approveExit, autoUpdater, platform = process.platform,
  receipts, assertUpdateGrant, text = sourceText }) {
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.allowDowngrade = false
  autoUpdater.allowPrerelease = false
  const supported = app.isPackaged && ['win32', 'darwin', 'linux'].includes(platform)
  const mcpUpdateReceipts = Boolean(supported && receipts && assertUpdateGrant)
  const platformName = platform === 'darwin' ? 'macos' : platform === 'linux' ? 'linux' : 'windows'
  /** @type {{platform:typeof platformName,currentVersion:string,status:string,supported:boolean,mcpUpdateReceipts:boolean,version?:string,progress?:number,error?:string,errorKey?:string}} */
  let state = { platform: platformName, currentVersion: app.getVersion(), status: 'idle',
    supported, mcpUpdateReceipts }
  const visibleState = () => ({ ...state, ...(state.errorKey ? { error: text(state.errorKey) } : {}) })
  let acting = false
  /** @type {(() => void) | undefined} */
  let failInstallerHandoff
  /** @param {Partial<typeof state>} patch */
  const set = patch => {
    state = { ...state, error: undefined, errorKey: undefined, ...patch }
    if (!window.isDestroyed()) window.webContents.send('client-update:changed', visibleState())
  }
  autoUpdater.on('checking-for-update', () => set({ status: 'checking', progress: undefined }))
  autoUpdater.on('update-available', (/** @type {{version:string}} */ info) => set({ status: 'available', version: info.version, progress: undefined }))
  autoUpdater.on('update-not-available', () => set({ status: 'current', version: undefined, progress: undefined }))
  autoUpdater.on('download-progress', (/** @type {{percent:number}} */ progress) => set({ status: 'downloading', progress: Math.floor(progress.percent) }))
  autoUpdater.on('update-downloaded', () => set({ status: 'downloaded', progress: 100 }))
  autoUpdater.on('error', () => {
    set({ status: 'error', errorKey: 'updateNetwork' })
    failInstallerHandoff?.()
  })
  /** @param {import('electron').IpcMainInvokeEvent} event */
  function trusted(event) {
    if (!event.senderFrame || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame
      || !event.senderFrame.url.startsWith(origin + '/storyforge/')) throw new Error(text('/source_513a27ef7935345da9476315'))
  }
  /** @param {ClientUpdateRequest | undefined} raw */
  function readRequest(raw) {
    if (raw === undefined) return undefined
    if (!mcpUpdateReceipts || !assertUpdateGrant || !raw || typeof raw.browserToken !== 'string'
      || Object.keys(raw).sort().join(',') !== 'browserToken,expected,operationId' || !validUpdateOperationId(raw.operationId)
      || !raw.expected || !validUpdateVersion(raw.expected.currentVersion)
      || (raw.expected.version !== undefined && !validUpdateVersion(raw.expected.version))
      || !['idle', 'current', 'available', 'downloaded', 'error'].includes(raw.expected.status)) throw Error('Invalid update request')
    assertUpdateGrant(raw.browserToken)
    return raw
  }
  /** @param {ClientUpdateRequest | undefined} request @param {ClientUpdateAction} action @param {ClientUpdatePhase} phase @param {string} [version] */
  function result(request, action, phase, version = state.version) {
    if (request) receipts?.put({ operationId: request.operationId, action, phase, platform: platformName, startedFrom: state.currentVersion,
      targetVersion: version && validUpdateVersion(version) ? version : null, recordedAt: Date.now() })
    return { ...visibleState(), updateOutcome: phase }
  }
  /** @param {ClientUpdateAction} action @param {(request:ClientUpdateRequest | undefined)=>Promise<object>} run */
  function register(action, run) {
    ipcMain.handle('client-update:' + action, async (/** @type {import('electron').IpcMainInvokeEvent} */ event, /** @type {ClientUpdateRequest | undefined} */ raw) => {
      trusted(event)
      const request = readRequest(raw)
      if (!supported) return { ...state, status: 'error', errorKey: 'desktopOnly', error: text('desktopOnly') }
      if (request) {
        const prior = receipts?.get(request.operationId)
        if (prior) {
          if (prior.action !== action || prior.startedFrom !== request.expected.currentVersion
            || (action !== 'check' && prior.targetVersion !== request.expected.version)) throw Error('Update request already recorded')
          return { ...visibleState(), updateOutcome: prior.phase }
        }
        const { expected } = request
        if (expected.currentVersion !== state.currentVersion || expected.version !== state.version || expected.status !== state.status) {
          return { ...visibleState(), updateOutcome: 'changed' }
        }
      }
      if (acting || failInstallerHandoff) return { ...visibleState(), updateOutcome: 'busy' }
      acting = true
      try { return await run(request) }
      finally { acting = false }
    })
  }
  ipcMain.handle('client-update:state', (/** @type {import('electron').IpcMainInvokeEvent} */ event) => { trusted(event); return visibleState() })
  ipcMain.handle('client-update:receipt', (/** @type {import('electron').IpcMainInvokeEvent} */ event, /** @type {string} */ operationId, /** @type {string} */ browserToken) => {
    trusted(event)
    if (!mcpUpdateReceipts || !receipts || !assertUpdateGrant || !validUpdateOperationId(operationId)) throw Error('Invalid update receipt request')
    assertUpdateGrant(browserToken)
    return receipts.get(operationId) ?? null
  })
  register('check', async request => {
    if (['checking', 'downloading', 'downloaded'].includes(state.status)) return { ...visibleState(), updateOutcome: 'busy' }
    result(request, 'check', 'accepted')
    try { await autoUpdater.checkForUpdates() }
    catch { return result(request, 'check', 'failed') }
    return result(request, 'check', ['available', 'current'].includes(state.status) ? 'checked' : state.status === 'error' ? 'failed' : 'accepted')
  })
  register('download', async request => {
    if (state.status !== 'available') return { ...visibleState(), updateOutcome: 'changed' }
    const offer = state
    const { response } = await dialog.showMessageBox(window, {
      type: 'question', buttons: [text('cancel'), text('downloadUpdate')], defaultId: 0, cancelId: 0,
      message: text('downloadTitle', { version: state.version ?? '' }), detail: text('downloadDetail'),
    })
    if (response !== 1) return result(request, 'download', 'cancelled', offer.version)
    if (state !== offer) return { ...visibleState(), updateOutcome: 'changed' }
    if (request) assertUpdateGrant?.(request.browserToken)
    result(request, 'download', 'accepted', offer.version)
    set({ status: 'downloading', progress: 0 })
    try { await autoUpdater.downloadUpdate() }
    catch { return result(request, 'download', 'failed', offer.version) }
    const finalStatus = { ...state }.status
    return result(request, 'download', finalStatus === 'downloaded' ? 'downloaded' : finalStatus === 'error' ? 'failed' : 'accepted', offer.version)
  })
  register('install', async request => {
    if (state.status !== 'downloaded') return { ...visibleState(), updateOutcome: 'changed' }
    const offer = state
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', buttons: [text('installLater'), text(platform === 'linux' ? 'exitInstallerFolder' : 'exitInstall')], defaultId: 0, cancelId: 0,
      message: text('installTitle'), detail: platform === 'darwin'
        ? text('installMac')
        : platform === 'linux'
          ? text('installArch', { version: state.version ?? '' })
          : text('installWindows'),
    })
    if (response !== 1) return result(request, 'install', 'cancelled', offer.version)
    if (state !== offer) return { ...visibleState(), updateOutcome: 'changed' }
    if (request) assertUpdateGrant?.(request.browserToken)
    const prepared = await prepareExit(request?.operationId)
    if (!prepared?.isCurrent()) {
      prepared?.resume()
      return { ...visibleState(), updateOutcome: 'busy' }
    }
    let beganHandoff = false
    let handoffBlocked = false
    function beforeInstall() {
      try {
        if (!prepared?.isCurrent() || state !== offer || beganHandoff) throw Error('Update offer or restart readiness changed')
        if (request) assertUpdateGrant?.(request.browserToken)
      } catch (error) { handoffBlocked = true; throw error }
      result(request, 'install', 'accepted', offer.version)
      const resume = approveExit()
      failInstallerHandoff = () => {
        failInstallerHandoff = undefined
        if (typeof resume === 'function') resume()
        prepared.resume()
        try { result(request, 'install', 'failed', offer.version) }
        catch { /* The accepted receipt remains available for verification. */ }
      }
      beganHandoff = true
    }
    const opensInstaller = platform === 'darwin' || platform === 'linux'
    try {
      if (opensInstaller) await autoUpdater.openInstaller(beforeInstall)
      else { beforeInstall(); autoUpdater.quitAndInstall(false, true) }
      if (!beganHandoff || !failInstallerHandoff) throw Error('Native installer did not open')
    } catch {
      failInstallerHandoff?.()
      prepared.resume()
      if (handoffBlocked) return { ...visibleState(), updateOutcome: 'changed' }
      set({ status: 'error', errorKey: 'openInstallerFailed' })
      return result(request, 'install', 'failed', offer.version)
    }
    let handedOff
    try { handedOff = result(request, 'install', 'handed-off', offer.version) }
    catch { handedOff = { ...state, updateOutcome: 'accepted' } }
    if (opensInstaller) app.quit()
    return handedOff
  })
}
