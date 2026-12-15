import { nativeClientText } from './language.mjs'

/** Keep the platform's default Electron roles, shortcuts and separators.
 * Electron 44 creates these groups in lib/browser/default-menu.ts and
 * lib/browser/api/menu-item-roles.ts. Only the displayed titles come from us.
 * @param {string} locale
 * @param {NodeJS.Platform} platform
 * @returns {Electron.MenuItemConstructorOptions[]}
 */
export function desktopMenuTemplate(locale, platform) {
  const mac = platform === 'darwin'
  /** @param {string} key */
  const label = key => nativeClientText(locale, key)
  /** @param {NonNullable<Electron.MenuItemConstructorOptions['role']>} role
   * @param {string} [key]
   * @returns {Electron.MenuItemConstructorOptions} */
  const item = (role, key = 'menu' + role[0].toUpperCase() + role.slice(1)) => ({ role, label: label(key) })
  /** @returns {Electron.MenuItemConstructorOptions} */
  const divider = () => ({ type: 'separator' })
  /** @type {Electron.MenuItemConstructorOptions[]} */
  const groups = []
  if (mac) {
    groups.push({ role: 'appMenu', submenu: [
      item('about'), divider(), item('services'), divider(),
      item('hide'), item('hideOthers'), item('unhide', 'menuShowAll'), divider(), item('quit', 'menuQuitApp'),
    ] })
  }
  /** @type {Electron.MenuItemConstructorOptions[]} */
  const edit = [item('undo'), item('redo'), divider(), item('cut'), item('copy'), item('paste')]
  if (mac) {
    edit.push(item('pasteAndMatchStyle'), item('delete'), item('selectAll'), divider(), {
      label: label('menuSubstitutions'), submenu: [
        item('showSubstitutions'), divider(), item('toggleSmartQuotes'), item('toggleSmartDashes'), item('toggleTextReplacement'),
      ],
    }, { label: label('menuSpeech'), submenu: [item('startSpeaking'), item('stopSpeaking')] })
  } else {
    edit.push(item('delete'), divider(), item('selectAll'))
  }
  groups.push(
    { ...item('fileMenu', 'menuFile'), submenu: [
      mac ? item('close', 'menuCloseWindow') : item('quit', platform === 'win32' ? 'menuExit' : 'exit'),
    ] },
    { ...item('editMenu', 'menuEdit'), submenu: edit },
    { ...item('viewMenu', 'menuView'), submenu: [
      item('reload'), item('forceReload'), item('toggleDevTools'), divider(),
      item('resetZoom'), item('zoomIn'), item('zoomOut'), divider(), item('togglefullscreen', 'menuFullScreen'),
    ] },
    { ...item('windowMenu', 'menuWindow'), submenu: [
      item('minimize'), item('zoom'), ...(mac ? [divider(), item('front')] : [item('close')]),
    ] },
  )
  return groups
}
