import { randomUUID } from 'node:crypto'

/** @typedef {{isCurrent: () => boolean, resume: () => void}} RestartReadiness */

/** @typedef {Pick<import('electron').WebFrameMain, 'url'>} RestartFrame */
/** @typedef {{sender: unknown; senderFrame: RestartFrame | null}} RestartAcknowledgement */
/** @typedef {(event: RestartAcknowledgement, id: unknown, ready: unknown) => void} RestartListener */
/** @typedef {Pick<import('electron').WebContentsDidStartNavigationEventParams, 'isMainFrame' | 'isSameDocument'>} RestartNavigation */
/** @typedef {{mainFrame: RestartFrame | null;
 * isCrashed: () => boolean; isLoadingMainFrame: () => boolean;
 * send: (event: string, payload: string | {id: string, installOperationId: string | undefined}) => void;
 * on(event: 'did-start-navigation', listener: (details: RestartNavigation) => void): void;
 * on(event: 'render-process-gone', listener: () => void): void}} RestartContents */
/** @typedef {{webContents: RestartContents; close: () => void; isDestroyed: () => boolean;
 * once(event: 'closed', listener: () => void): void}} RestartWindow */
/** @typedef {{on(event: 'client-restart:ready', listener: RestartListener): void;
 * removeListener(event: 'client-restart:ready', listener: RestartListener): void}} RestartIpc */

/** @param {{window: RestartWindow, ipcMain: RestartIpc, origin: string,
 * setInvocationsPaused: (paused: boolean) => void, timeoutMs?: number}} options */
export function installDesktopRestartReadiness({ window, ipcMain, origin, setInvocationsPaused, timeoutMs = 5_000 }) {
  const owner = window.webContents
  /** @type {{id:string,frame:RestartFrame,resolve:(value:RestartReadiness|undefined)=>void,
   * timer: ReturnType<typeof setTimeout> | undefined} | undefined} */
  let active
  let closed = false
  /** @type {'live' | 'gone' | 'closing'} */
  let renderer = 'live'

  /** @param {RestartFrame | null} frame @returns {frame is RestartFrame} */
  function isAuthorFrame(frame) {
    return !closed && !window.isDestroyed() && frame != null && frame === owner.mainFrame && frame.url.startsWith(origin + '/storyforge/')
  }

  function resume() {
    const attempt = active
    if (!attempt) return
    active = undefined
    clearTimeout(attempt.timer)
    setInvocationsPaused(false)
    attempt.resolve(undefined)
    try { if (isAuthorFrame(attempt.frame)) owner.send('client-restart:resume', attempt.id) }
    catch { /* The previous renderer can no longer receive the resume message. */ }
  }

  /** @param {RestartAcknowledgement} event @param {unknown} id @param {unknown} ready */
  function acknowledge(event, id, ready) {
    const attempt = active
    if (!attempt?.timer || event.sender !== owner || event.senderFrame !== attempt.frame || !isAuthorFrame(attempt.frame)
      || id !== attempt.id || typeof ready !== 'boolean') return
    if (!ready) { resume(); return }
    clearTimeout(attempt.timer)
    attempt.timer = undefined
    attempt.resolve({
      isCurrent: () => active === attempt && Boolean(isAuthorFrame(attempt.frame)),
      resume: () => { if (active === attempt) resume() },
    })
  }

  ipcMain.on('client-restart:ready', acknowledge)
  owner.on('did-start-navigation', ({ isSameDocument, isMainFrame }) => {
    if (isMainFrame && !isSameDocument) {
      renderer = 'live'
      resume()
    }
  })
  owner.on('render-process-gone', () => {
    renderer = 'gone'
    resume()
  })
  window.once('closed', () => {
    closed = true
    ipcMain.removeListener('client-restart:ready', acknowledge)
    resume()
  })

  /** @param {string | undefined} installOperationId @returns {Promise<RestartReadiness|undefined>} */
  async function prepare(installOperationId) {
    if (active || closed || window.isDestroyed() || renderer !== 'live') return undefined
    const frame = owner.mainFrame
    if (!isAuthorFrame(frame)) return undefined
    const id = randomUUID()
    return new Promise(resolve => {
      active = { id, frame, resolve, timer: setTimeout(resume, timeoutMs) }
      setInvocationsPaused(true)
      try { owner.send('client-restart:prepare', { id, installOperationId }) }
      catch { resume() }
    })
  }

  // Only a confirmed manual close can use this path. An exited renderer
  // cannot acknowledge saving, and must never authorize an update.
  function stillCrashed() {
    return !closed && !active && !window.isDestroyed() && owner.isCrashed() && !owner.isLoadingMainFrame()
  }

  function closeAfterRendererExit() {
    if (renderer !== 'gone' || !stillCrashed()) return false
    renderer = 'closing'
    try { window.close() }
    catch (error) { renderer = 'gone'; throw error }
    return true
  }

  // Consume once when Electron delivers the second close event. Navigation
  // or another renderer exit has already invalidated the previous decision.
  function consumeCrashedClose() {
    if (renderer !== 'closing') return false
    renderer = 'gone'
    return stillCrashed()
  }

  return { prepare, closeAfterRendererExit, consumeCrashedClose }
}
