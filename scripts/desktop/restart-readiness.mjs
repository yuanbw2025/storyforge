import { randomUUID } from 'node:crypto'

/** @typedef {{isCurrent: () => boolean, resume: () => void}} RestartReadiness */

/** @param {{window: import('electron').BrowserWindow, ipcMain: import('electron').IpcMain, origin: string,
 * setInvocationsPaused: (paused: boolean) => void, timeoutMs?: number}} options */
export function installDesktopRestartReadiness({ window, ipcMain, origin, setInvocationsPaused, timeoutMs = 5_000 }) {
  const owner = window.webContents
  /** @type {{id:string,frame:import('electron').WebFrameMain,resolve:(value:RestartReadiness|undefined)=>void,
   * timer: ReturnType<typeof setTimeout> | undefined} | undefined} */
  let active
  let closed = false

  /** @param {import('electron').WebFrameMain | null} frame */
  function isAuthorFrame(frame) {
    return !closed && !window.isDestroyed() && frame && frame === owner.mainFrame && frame.url.startsWith(origin + '/storyforge/')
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

  /** @param {import('electron').IpcMainEvent} event @param {unknown} id @param {unknown} ready */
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
  owner.on('did-start-navigation', ({ isInPlace, isMainFrame }) => {
    if (isMainFrame && !isInPlace) resume()
  })
  owner.on('render-process-gone', resume)
  window.once('closed', () => {
    closed = true
    ipcMain.removeListener('client-restart:ready', acknowledge)
    resume()
  })

  /** @param {string | undefined} installOperationId @returns {Promise<RestartReadiness|undefined>} */
  async function prepare(installOperationId) {
    if (active || closed || window.isDestroyed()) return undefined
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

  return { prepare }
}
