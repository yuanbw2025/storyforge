import { basename, isAbsolute } from 'node:path'
import { nativeClientText } from './language.mjs'

/** Install the desktop permission policy for the trusted app window: author-facing
 * directory permissions needed by the desktop workspace picker, and clipboard
 * writes requested by the same trusted main document. Chromium still selects the
 * directory and owns its grants; this does not create a filesystem IPC bridge or
 * override permission checks.
 * @param {{session:import('electron').Session,window:import('electron').BrowserWindow,dialog:Pick<import('electron').Dialog,'showMessageBox'>,origin:string,text?:(key:string,params?:Record<string,string|number>)=>string}} options
 */
export function installFileSystemPermissions({ session, window, dialog, origin, text = (key, params) => nativeClientText('zh-CN', key, params) }) {
  const contents = window.webContents
  let navigation = 0
  contents.on('did-start-navigation', (_event, _url, _inPlace, isMainFrame) => { if (isMainFrame) navigation++ })
  /** @param {{requestingUrl?:unknown}} details */
  const trusted = details => {
    try {
      const frame = contents.mainFrame
      if (typeof details?.requestingUrl !== 'string') return false
      const url = new URL(details.requestingUrl)
      // fileSystem.isMainFrame is not reliable across Chromium versions. Do not
      // grant requests while a child frame could be the requesting document.
      return !window.isDestroyed() && !contents.isDestroyed() && frame.frames.length === 0
        && details.requestingUrl === frame.url && url.origin === origin
        && url.pathname.startsWith('/storyforge/') && !url.username && !url.password
    } catch { return false }
  }
  session.setPermissionRequestHandler((requester, permission, callback, details) => {
    if (permission === 'persistent-storage') { callback(true); return }
    if (permission === 'clipboard-sanitized-write' && requester === contents && trusted(details)) { callback(true); return }
    if (permission !== 'fileSystem' || requester !== contents || !trusted(details)
        || !('isDirectory' in details) || details.isDirectory !== true
        || !('fileAccessType' in details) || typeof details.fileAccessType !== 'string' || !['readable', 'writable'].includes(details.fileAccessType)
        || !('filePath' in details) || typeof details.filePath !== 'string' || !isAbsolute(details.filePath)) {
      callback(false); return
    }
    const documentUrl = contents.mainFrame.url
    const documentFrame = contents.mainFrame
    const startedAtNavigation = navigation
    void dialog.showMessageBox(window, {
      type: 'question', title: text('folderTitle'),
      message: text(details.fileAccessType === 'writable' ? 'folderWrite' : 'folderRead', { folder: basename(details.filePath) }),
      detail: text('folderDetail'),
      buttons: [text('cancel'), text('allow')], defaultId: 0, cancelId: 0, noLink: true,
    }).then(({ response }) => callback(response === 1 && navigation === startedAtNavigation && trusted(details)
      && contents.mainFrame === documentFrame && contents.mainFrame.url === documentUrl),
      () => callback(false))
  })
  session.on('file-system-access-restricted', (_event, details, callback) => {
    // Never override Chromium's sensitive-directory blocklist. Missing a reply
    // here leaves its directory-picker promise pending indefinitely.
    if (!trusted({ requestingUrl: details.frame?.url }) || details.webContents !== contents
        || details.frame !== contents.mainFrame
        || (details.origin !== origin + '/' && details.origin !== origin)) { callback('deny'); return }
    const documentUrl = contents.mainFrame.url
    const documentFrame = contents.mainFrame
    const startedAtNavigation = navigation
    void dialog.showMessageBox(window, {
      type: 'warning', title: text('restrictedTitle'),
      message: text('restrictedMessage'),
      detail: text('restrictedDetail'),
      buttons: [text('chooseAgain'), text('cancel')], defaultId: 1, cancelId: 1, noLink: true,
    }).then(({ response }) => callback(response === 0 && navigation === startedAtNavigation && trusted({ requestingUrl: documentUrl })
      && contents.mainFrame === documentFrame ? 'tryAgain' : 'deny'),
      () => callback('deny'))
  })
}
