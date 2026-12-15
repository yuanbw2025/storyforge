import { validUpdateOperationId, validUpdateVersion } from './update-receipts.mjs'

/** @typedef {{browserToken:string,operationId:string,expected:{currentVersion:string,status:string,version?:string}}} ClientUpdateRequest */
/** @typedef {import('./update-receipts.mjs').UpdateAction} ClientUpdateAction */
/** @typedef {import('./update-receipts.mjs').UpdatePhase} ClientUpdatePhase */
/** @typedef {ReturnType<typeof import('./update-receipts.mjs').createDesktopUpdateReceipts>} UpdateReceipts */

/** @param {{app:any,window:any,ipcMain:any,dialog:any,origin:string,
 * prepareExit:(installOperationId:string|undefined)=>Promise<import('./restart-readiness.mjs').RestartReadiness|undefined>,
 * approveExit:()=>void|(()=>void),autoUpdater:any,platform?:NodeJS.Platform,receipts?:UpdateReceipts,assertUpdateGrant?:(token:string)=>void}} options */
export function installUpdater({ app, window, ipcMain, dialog, origin, prepareExit, approveExit, autoUpdater, platform = process.platform,
  receipts, assertUpdateGrant }) {
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.allowDowngrade = false
  autoUpdater.allowPrerelease = false
  const supported = app.isPackaged && ['win32', 'darwin', 'linux'].includes(platform)
  const mcpUpdateReceipts = Boolean(supported && receipts && assertUpdateGrant)
  const platformName = platform === 'darwin' ? 'macos' : platform === 'linux' ? 'linux' : 'windows'
  /** @type {{platform:typeof platformName,currentVersion:string,status:string,supported:boolean,mcpUpdateReceipts:boolean,version?:string,progress?:number,error?:string}} */
  let state = { platform: platformName, currentVersion: app.getVersion(), status: 'idle',
    supported, mcpUpdateReceipts }
  let acting = false
  /** @type {(() => void) | undefined} */
  let failInstallerHandoff
  /** @param {Partial<typeof state>} patch */
  const set = patch => {
    state = { ...state, error: undefined, ...patch }
    if (!window.isDestroyed()) window.webContents.send('client-update:changed', state)
  }
  autoUpdater.on('checking-for-update', () => set({ status: 'checking', progress: undefined }))
  autoUpdater.on('update-available', (/** @type {{version:string}} */ info) => set({ status: 'available', version: info.version, progress: undefined }))
  autoUpdater.on('update-not-available', () => set({ status: 'current', version: undefined, progress: undefined }))
  autoUpdater.on('download-progress', (/** @type {{percent:number}} */ progress) => set({ status: 'downloading', progress: Math.floor(progress.percent) }))
  autoUpdater.on('update-downloaded', () => set({ status: 'downloaded', progress: 100 }))
  autoUpdater.on('error', () => {
    set({ status: 'error', error: '无法处理 GitHub 更新，当前版本仍可使用。' })
    failInstallerHandoff?.()
  })
  /** @param {import('electron').IpcMainInvokeEvent} event */
  function trusted(event) {
    if (!event.senderFrame || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame
      || !event.senderFrame.url.startsWith(origin + '/storyforge/')) throw new Error('Untrusted update request')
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
    return { ...state, updateOutcome: phase }
  }
  /** @param {ClientUpdateAction} action @param {(request:ClientUpdateRequest | undefined)=>Promise<object>} run */
  function register(action, run) {
    ipcMain.handle('client-update:' + action, async (/** @type {import('electron').IpcMainInvokeEvent} */ event, /** @type {ClientUpdateRequest | undefined} */ raw) => {
      trusted(event)
      const request = readRequest(raw)
      if (!supported) return { ...state, status: 'error', error: '更新检查只在已安装的桌面发行版中启用。' }
      if (request) {
        const prior = receipts?.get(request.operationId)
        if (prior) {
          if (prior.action !== action || prior.startedFrom !== request.expected.currentVersion
            || (action !== 'check' && prior.targetVersion !== request.expected.version)) throw Error('Update request already recorded')
          return { ...state, updateOutcome: prior.phase }
        }
        const { expected } = request
        if (expected.currentVersion !== state.currentVersion || expected.version !== state.version || expected.status !== state.status) {
          return { ...state, updateOutcome: 'changed' }
        }
      }
      if (acting || failInstallerHandoff) return { ...state, updateOutcome: 'busy' }
      acting = true
      try { return await run(request) }
      finally { acting = false }
    })
  }
  ipcMain.handle('client-update:state', (/** @type {import('electron').IpcMainInvokeEvent} */ event) => { trusted(event); return state })
  ipcMain.handle('client-update:receipt', (/** @type {import('electron').IpcMainInvokeEvent} */ event, /** @type {string} */ operationId, /** @type {string} */ browserToken) => {
    trusted(event)
    if (!mcpUpdateReceipts || !receipts || !assertUpdateGrant || !validUpdateOperationId(operationId)) throw Error('Invalid update receipt request')
    assertUpdateGrant(browserToken)
    return receipts.get(operationId) ?? null
  })
  register('check', async request => {
    if (['checking', 'downloading', 'downloaded'].includes(state.status)) return { ...state, updateOutcome: 'busy' }
    result(request, 'check', 'accepted')
    try { await autoUpdater.checkForUpdates() }
    catch { return result(request, 'check', 'failed') }
    return result(request, 'check', ['available', 'current'].includes(state.status) ? 'checked' : state.status === 'error' ? 'failed' : 'accepted')
  })
  register('download', async request => {
    if (state.status !== 'available') return { ...state, updateOutcome: 'changed' }
    const offer = state
    const { response } = await dialog.showMessageBox(window, {
      type: 'question', buttons: ['取消', '下载更新'], defaultId: 0, cancelId: 0,
      message: `下载 StoryForge ${state.version}？`, detail: '从项目 GitHub Release 下载。下载期间可以继续使用，安装需要另行确认。',
    })
    if (response !== 1) return result(request, 'download', 'cancelled', offer.version)
    if (state !== offer) return { ...state, updateOutcome: 'changed' }
    if (request) assertUpdateGrant?.(request.browserToken)
    result(request, 'download', 'accepted', offer.version)
    set({ status: 'downloading', progress: 0 })
    try { await autoUpdater.downloadUpdate() }
    catch { return result(request, 'download', 'failed', offer.version) }
    const finalStatus = { ...state }.status
    return result(request, 'download', finalStatus === 'downloaded' ? 'downloaded' : finalStatus === 'error' ? 'failed' : 'accepted', offer.version)
  })
  register('install', async request => {
    if (state.status !== 'downloaded') return { ...state, updateOutcome: 'changed' }
    const offer = state
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', buttons: ['稍后安装', platform === 'linux' ? '退出并打开安装包文件夹' : '退出并安装'], defaultId: 0, cancelId: 0,
      message: '保存完成后安装更新？', detail: platform === 'darwin'
        ? '请先结束生成任务并导出重要作品的完整备份。客户端将退出并打开安装镜像，请将 StoryForge 拖入“应用程序”替换旧版本；保留原有数据。'
        : platform === 'linux'
          ? `请先保存作品并结束生成任务。客户端将退出并打开安装包文件夹，请在该目录的终端运行 sudo pacman -U StoryForge-${state.version}-arch-x64.pkg.tar.zst，按系统提示确认安装。`
          : '请先结束生成任务并导出重要作品的完整备份。安装会退出客户端；不会清除客户端数据。',
    })
    if (response !== 1) return result(request, 'install', 'cancelled', offer.version)
    if (state !== offer) return { ...state, updateOutcome: 'changed' }
    if (request) assertUpdateGrant?.(request.browserToken)
    const prepared = await prepareExit(request?.operationId)
    if (!prepared?.isCurrent()) {
      prepared?.resume()
      return { ...state, updateOutcome: 'busy' }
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
      if (handoffBlocked) return { ...state, updateOutcome: 'changed' }
      set({ status: 'error', error: '无法打开已校验的安装包，请重新检查并下载更新。当前版本仍可使用。' })
      return result(request, 'install', 'failed', offer.version)
    }
    let handedOff
    try { handedOff = result(request, 'install', 'handed-off', offer.version) }
    catch { handedOff = { ...state, updateOutcome: 'accepted' } }
    if (opensInstaller) app.quit()
    return handedOff
  })
}
