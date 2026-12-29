import { nativeClientText } from './language.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { installUpdater } from './updater.mjs'
import { installDesktopRestartReadiness } from './restart-readiness.mjs'
import { createDesktopUpdateReceipts } from './update-receipts.mjs'
import { createStoryForgeMcpBroker } from '../storyforge-mcp/broker.mjs'

/** @param {NodeJS.Platform} [platform] @param {{directory?:string,version?:string,failTerminalReceipt?:boolean,locale?:string}} [options] */
function fixture(platform = 'win32', { directory, version = '4.0.0', failTerminalReceipt = false, locale = 'zh-CN' } = {}) {
  /** @type {Map<string,(sender:unknown,...args:unknown[])=>any>} */
  const handlers = new Map()
  /** @type {string[]} */
  const calls = []
  /** @type {Array<{message:string, buttons:string[]}>} */
  const prompts = []
  const autoUpdater = Object.assign(new EventEmitter(), {
    checkForUpdates: async () => { calls.push('check'); autoUpdater.emit('update-available', { version: '4.0.1' }) },
    downloadUpdate: async () => { calls.push('download'); autoUpdater.emit('update-downloaded') },
    quitAndInstall: () => calls.push('install'),
    openInstaller: async (/** @type {()=>void} */ beforeOpen) => { beforeLaunch(); beforeOpen(); calls.push('open-installer') },
    autoDownload: true, autoInstallOnAppQuit: true, allowDowngrade: true, allowPrerelease: true,
  })
  const mainFrame = { url: 'http://localhost:17831/storyforge/' }
  const renderer = { crashed: false, loading: false }
  const webContents = Object.assign(new EventEmitter(), { mainFrame,
    isCrashed: () => renderer.crashed, isLoadingMainFrame: () => renderer.loading,
    send(/** @type {string} */ channel, /** @type {string | {id:string, installOperationId?:string}} */ message) {
      if (channel === 'client-restart:prepare' && typeof message === 'object') onPrepare(message)
    },
  })
  const window = Object.assign(new EventEmitter(), { isDestroyed: () => false, close: () => { calls.push('close') }, webContents })
  const ipcMain = Object.assign(new EventEmitter(), {
    handle: (/** @type {string} */ key, /** @type {(sender:unknown,...args:unknown[])=>any} */ callback) => handlers.set(key, callback),
  })
  const event = { sender: webContents, senderFrame: mainFrame }
  const replyReadiness = (/** @type {string} */ id, /** @type {boolean} */ ready, sender = event) =>
    ipcMain.emit('client-restart:ready', sender, id, ready)
  let onPrepare = (/** @type {{id:string, installOperationId?:string}} */ request) => {
    queueMicrotask(() => replyReadiness(request.id, true))
  }
  const broker = createStoryForgeMcpBroker()
  const grant = broker.open(window, 'device-client-update')
  const store = directory ? createDesktopUpdateReceipts(directory) : undefined
  const readiness = installDesktopRestartReadiness({ window, ipcMain, origin: 'http://localhost:17831',
    setInvocationsPaused: broker.setInvocationsPaused })
  let response = 0
  let onDialog = () => {}
  let beforeLaunch = () => {}
  installUpdater({
    app: { isPackaged: true, getVersion: () => version, quit: () => calls.push('quit') }, window, origin: 'http://localhost:17831',
    ipcMain,
    dialog: { showMessageBox: async (/** @type {unknown} */ _window, /** @type {{message:string,buttons:string[]}} */ options) => { prompts.push(options); onDialog(); return { response } } },
    text: (key, params) => nativeClientText(locale, key, params),
    prepareExit: readiness.prepare,
    approveExit: () => {
      calls.push('approve-exit')
    }, autoUpdater, platform,
    receipts: store && failTerminalReceipt ? { ...store, put: row => {
      if (row.phase === 'handed-off') throw new Error('Fixture terminal receipt write failure')
      store.put(row)
    } } : store,
    assertUpdateGrant: token => broker.assertBrowserScope(token, window, 'device-client-update'),
  })
  return { readiness, renderer, autoUpdater, calls, prompts, setLocale: (/** @type {string} */ next) => { locale = next }, event, broker, grant, owner: window, allow: () => { response = 1 },
    replyReadiness, setPrepareHook: (/** @type {typeof onPrepare} */ callback) => { onPrepare = callback },
    setDialogHook: (/** @type {()=>void} */ callback) => { onDialog = callback },
    setBeforeLaunch: (/** @type {()=>void} */ callback) => { beforeLaunch = callback },
    invoke: (/** @type {string} */ method, /** @type {unknown} */ sender = event, /** @type {unknown[]} */ ...args) => {
      const handler = handlers.get('client-update:' + method)
      assert.ok(handler)
      return handler(sender, ...args)
    } }
}
test('confirmed manual close after a renderer exit is single-use and cannot authorize an update', async () => {
  const { owner, readiness, renderer, calls } = fixture()
  renderer.crashed = true
  assert.equal(readiness.closeAfterRendererExit(), false)
  owner.webContents.emit('render-process-gone')
  assert.equal(readiness.consumeCrashedClose(), false)
  assert.equal(await readiness.prepare(installId), undefined)
  assert.deepEqual(calls, [])
  assert.equal(readiness.closeAfterRendererExit(), true)
  assert.equal(readiness.consumeCrashedClose(), true)
  assert.equal(readiness.consumeCrashedClose(), false)
  assert.deepEqual(calls, ['close'])
})

test('a responsive or unresponsive renderer still needs its ordinary save acknowledgement', async () => {
  const { owner, readiness, calls, replyReadiness, setPrepareHook } = fixture()
  owner.emit('unresponsive')
  assert.equal(readiness.closeAfterRendererExit(), false)
  setPrepareHook(request => replyReadiness(request.id, false))
  assert.equal(await readiness.prepare(undefined), undefined)
  assert.equal(readiness.consumeCrashedClose(), false)
  assert.deepEqual(calls, [])
})

test('recovery, navigation, or another exit invalidates an outstanding manual close', () => {
  for (const change of ['recovery', 'loading', 'navigate', 'exit', 'closed']) {
    const { owner, readiness, renderer } = fixture()
    const wc = owner.webContents
    renderer.crashed = true
    wc.emit('render-process-gone')
    assert.equal(readiness.closeAfterRendererExit(), true)
    if (change === 'recovery') renderer.crashed = false
    if (change === 'loading') renderer.loading = true
    if (change === 'navigate') wc.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false })
    if (change === 'exit') wc.emit('render-process-gone')
    if (change === 'closed') owner.emit('closed')
    assert.equal(readiness.consumeCrashedClose(), false, change)
    assert.equal(readiness.consumeCrashedClose(), false, change)
  }
})

test('a failed native close leaves no approval for the next close request', () => {
  const { owner, readiness, renderer } = fixture()
  renderer.crashed = true
  owner.webContents.emit('render-process-gone')
  owner.close = () => { throw new Error('native close failed') }
  assert.throws(() => readiness.closeAfterRendererExit(), /native close failed/)
  assert.equal(readiness.consumeCrashedClose(), false)
})

test('no automatic download, exit installation, downgrade or prerelease', () => {
  const { autoUpdater } = fixture()
  for (const key of /** @type {const} */ (['autoDownload', 'autoInstallOnAppQuit', 'allowDowngrade', 'allowPrerelease'])) assert.equal(autoUpdater[key], false)
})
test('OS confirmation gates download and install; unavailable installs have no effect', async () => {
  const f = fixture()
  await f.invoke('install'); assert.deepEqual(f.calls, [])
  assert.equal((await f.invoke('check')).status, 'available')
  await f.invoke('download'); assert.deepEqual(f.calls, ['check'])
  f.allow(); assert.equal((await f.invoke('download')).status, 'downloaded')
  await f.invoke('install'); assert.deepEqual(f.calls, ['check', 'download', 'approve-exit', 'install'])
})
test('foreign frames cannot invoke privileged updater', async () => {
  const f = fixture('win32', { locale: 'en' })
  assert.throws(() => f.invoke('state', { ...f.event, senderFrame: { url: 'http://localhost:17831/storyforge/' } }), { message: nativeClientText('en', '/source_513a27ef7935345da9476315') })
  f.setLocale('fr')
  await assert.rejects(() => f.invoke('check', { ...f.event, sender: {} }), { message: nativeClientText('fr', '/source_513a27ef7935345da9476315') })
  assert.deepEqual(f.calls, [])
})
test('network errors leave the old installation usable and expose no provider secrets', async () => {
  const f = fixture()
  f.autoUpdater.emit('error', new Error('secret upstream details'))
  const state = await f.invoke('state')
  assert.equal(state.status, 'error'); assert.doesNotMatch(state.error, /secret/)
  assert.equal((await f.invoke('check')).status, 'available')
})

test('Arch confirms a verified package handoff without invoking the Windows installer', async () => {
  const f = fixture('linux')
  assert.equal((await f.invoke('state')).platform, 'linux')
  await f.invoke('check')
  f.allow()
  await f.invoke('download')
  await f.invoke('install')
  assert.deepEqual(f.calls, ['check', 'download', 'approve-exit', 'open-installer', 'quit'])
})

const installId = 'op_11111111-1111-4111-8111-111111111111'
const downloadId = 'op_22222222-2222-4222-8222-222222222222'

/** @param {import('node:test').TestContext} t */
function receiptDirectory(t) {
  const directory = mkdtempSync(join(tmpdir(), 'storyforge-update-receipts-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  return directory
}

test('desktop update confirms a current offer, records the handoff, and pauses new MCP claims until restart', async t => {
  const directory = receiptDirectory(t)
  const f = fixture('darwin', { directory })
  const browserToken = f.grant.browserToken
  const receipt = (/** @type {string} */ id) => f.invoke('receipt', f.event, id, browserToken)
  await f.invoke('check')
  const expected = { currentVersion: '4.0.0', version: '4.0.1', status: 'available' }
  assert.equal((await f.invoke('download', f.event, { browserToken, operationId: downloadId, expected: { ...expected, version: '4.0.9' } })).updateOutcome, 'changed')
  assert.deepEqual(f.calls, ['check'])
  assert.equal((await f.invoke('download', f.event, { browserToken, operationId: downloadId, expected })).updateOutcome, 'cancelled')
  assert.equal(receipt(downloadId).phase, 'cancelled')
  assert.throws(() => f.invoke('receipt', f.event, downloadId, f.grant.accessToken), /authorization/)
  f.allow()
  await f.invoke('download')
  const receiving = f.broker.receive(browserToken, f.owner)
  const claimed = f.broker.invoke(f.grant.accessToken, 'storyforge_device_update_status', {})
  const delivery = await receiving
  const queued = f.broker.invoke(f.grant.accessToken, 'storyforge_device_update_status', {})
  const request = { browserToken, operationId: installId, expected: { ...expected, status: 'downloaded' } }
  assert.equal((await f.invoke('install', f.event, request)).updateOutcome, 'handed-off')
  assert.equal((await queued).state, 'application_unavailable')
  assert.equal((await f.broker.invoke(f.grant.accessToken, 'storyforge_device_update_status', {})).state, 'application_unavailable')
  assert.throws(() => f.broker.open(f.owner, 'library'), /preparing to restart/)
  assert.ok(delivery)
  f.broker.reply(browserToken, f.owner, { deliveryId: delivery.deliveryId, result: { state: 'available' } })
  assert.deepEqual(await claimed, { state: 'available' })
  assert.equal((await f.invoke('install', f.event, request)).updateOutcome, 'handed-off')
  assert.deepEqual(f.calls, ['check', 'download', 'approve-exit', 'open-installer', 'quit'])

  const restarted = fixture('darwin', { directory, version: '4.0.1' })
  const proof = restarted.invoke('receipt', restarted.event, installId, restarted.grant.browserToken)
  assert.deepEqual(proof, receipt(installId))
  assert.equal(proof.startedFrom, '4.0.0')
  assert.equal((await restarted.invoke('state')).currentVersion, proof.targetVersion)
})

test('desktop update rejects a grant revoked during confirmation or while verifying the installer', async t => {
  const directory = receiptDirectory(t)
  const f = fixture('darwin', { directory })
  const browserToken = f.grant.browserToken
  f.allow()
  await f.invoke('check')
  const expected = { currentVersion: '4.0.0', version: '4.0.1', status: 'available' }
  f.setDialogHook(() => f.broker.revoke(browserToken, f.owner))
  await assert.rejects(() => f.invoke('download', f.event, { browserToken, operationId: downloadId, expected }), /authorization/)
  assert.deepEqual(f.calls, ['check'])
  f.setDialogHook(() => {})
  await f.invoke('download')
  const fresh = f.broker.open(f.owner, 'device-client-update').browserToken
  f.setBeforeLaunch(() => f.broker.revoke(fresh, f.owner))
  assert.equal((await f.invoke('install', f.event, { browserToken: fresh, operationId: installId, expected: { ...expected, status: 'downloaded' } })).updateOutcome, 'changed')
  assert.equal(createDesktopUpdateReceipts(directory).get(installId), undefined)
  assert.deepEqual(f.calls, ['check', 'download'])
})

test('desktop updater pauses intake while waiting for the original author window before any installer handoff', async t => {
  const directory = receiptDirectory(t)
  const f = fixture('darwin', { directory })
  const { browserToken, accessToken } = f.grant
  f.allow()
  await f.invoke('check')
  await f.invoke('download')
  const receiving = f.broker.receive(browserToken, f.owner)
  const claimed = f.broker.invoke(accessToken, 'storyforge_device_update_status', {})
  const delivery = await receiving
  assert.ok(delivery)
  const started = new Promise(resolve => f.setPrepareHook(resolve))
  const install = f.invoke('install', f.event, { browserToken, operationId: installId,
    expected: { currentVersion: '4.0.0', version: '4.0.1', status: 'downloaded' } })
  const attempt = await started
  assert.equal(attempt.installOperationId, installId)
  assert.equal((await f.broker.invoke(accessToken, 'storyforge_device_update_status', {})).state, 'application_unavailable')
  assert.equal(f.invoke('receipt', f.event, installId, browserToken), null)
  f.replyReadiness(attempt.id, true, { ...f.event, senderFrame: { ...f.event.senderFrame } })
  f.replyReadiness('old-readiness-acknowledgement', true)
  assert.deepEqual(f.calls, ['check', 'download'])
  f.broker.reply(browserToken, f.owner, { deliveryId: delivery.deliveryId, result: { state: 'available' } })
  assert.deepEqual(await claimed, { state: 'available' })
  f.replyReadiness(attempt.id, true)
  assert.equal((await install).updateOutcome, 'handed-off')
  assert.deepEqual(f.calls, ['check', 'download', 'approve-exit', 'open-installer', 'quit'])
})

test('a blocked author readiness keeps the downloaded update and creates no native handoff receipt', async t => {
  const directory = receiptDirectory(t)
  const f = fixture('win32', { directory })
  f.allow()
  await f.invoke('check')
  await f.invoke('download')
  f.setPrepareHook(request => f.replyReadiness(request.id, false))
  const request = { browserToken: f.grant.browserToken, operationId: installId,
    expected: { currentVersion: '4.0.0', version: '4.0.1', status: 'downloaded' } }
  const result = await f.invoke('install', f.event, request)
  assert.equal(result.updateOutcome, 'busy')
  assert.equal(result.status, 'downloaded')
  assert.equal(f.invoke('receipt', f.event, installId, request.browserToken), null)
  assert.deepEqual(f.calls, ['check', 'download'])
  assert.ok(f.broker.open(f.owner, 'library'))
})

test('navigating away invalidates the original author window readiness', async t => {
  const directory = receiptDirectory(t)
  const f = fixture('darwin', { directory })
  f.allow()
  await f.invoke('check')
  await f.invoke('download')
  const started = new Promise(resolve => f.setPrepareHook(resolve))
  const install = f.invoke('install', f.event, { browserToken: f.grant.browserToken, operationId: installId,
    expected: { currentVersion: '4.0.0', version: '4.0.1', status: 'downloaded' } })
  const attempt = await started
  f.owner.webContents.emit('did-start-navigation', { isMainFrame: false, isSameDocument: false })
  assert.throws(() => f.broker.open(f.owner, 'library'), /preparing to restart/)
  f.owner.webContents.emit('did-start-navigation', { isMainFrame: true, isSameDocument: true })
  assert.throws(() => f.broker.open(f.owner, 'library'), /preparing to restart/)
  f.owner.webContents.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false })
  f.replyReadiness(attempt.id, true)
  assert.equal((await install).updateOutcome, 'busy')
  assert.equal(createDesktopUpdateReceipts(directory).get(installId), undefined)
  assert.deepEqual(f.calls, ['check', 'download'])
  assert.ok(f.broker.open(f.owner, 'library'))
})

test('a native Windows installer error restores the MCP broker and supersedes its handoff receipt', async t => {
  const directory = receiptDirectory(t)
  const f = fixture('win32', { directory })
  f.allow()
  await f.invoke('check')
  await f.invoke('download')
  const request = { browserToken: f.grant.browserToken, operationId: installId,
    expected: { currentVersion: '4.0.0', version: '4.0.1', status: 'downloaded' } }
  assert.equal((await f.invoke('install', f.event, request)).updateOutcome, 'handed-off')
  f.autoUpdater.emit('error', new Error('native process could not start'))
  const restored = f.broker.open(f.owner, 'device-client-update')
  assert.equal(f.invoke('receipt', f.event, installId, restored.browserToken).phase, 'failed')
  assert.equal((await f.invoke('state')).currentVersion, '4.0.0')
})

test('an already opened installer continues if only the terminal receipt write fails', async t => {
  const directory = receiptDirectory(t)
  const f = fixture('darwin', { directory, failTerminalReceipt: true })
  f.allow()
  await f.invoke('check')
  await f.invoke('download')
  const request = { browserToken: f.grant.browserToken, operationId: installId,
    expected: { currentVersion: '4.0.0', version: '4.0.1', status: 'downloaded' } }
  assert.equal((await f.invoke('install', f.event, request)).updateOutcome, 'accepted')
  assert.equal(createDesktopUpdateReceipts(directory).get(installId)?.phase, 'accepted')
  assert.deepEqual(f.calls, ['check', 'download', 'approve-exit', 'open-installer', 'quit'])
})

test('English download and installation keep their confirmations and a stored failure reprojects without another update call', async () => {
  const f = fixture('win32', { locale: 'en' })
  await f.invoke('check')
  f.allow()
  await f.invoke('download')
  assert.equal(f.prompts[0].message, 'Download StoryForge 4.0.1?')
  assert.deepEqual(f.prompts[0].buttons, ['Cancel', 'Download update'])
  await f.invoke('install')
  assert.equal(f.prompts[1].message, 'Install the update after saving?')
  assert.deepEqual(f.calls, ['check', 'download', 'approve-exit', 'install'])
  f.autoUpdater.emit('error', new Error('private upstream cause'))
  const before = [...f.calls]
  assert.equal((await f.invoke('state')).errorKey, 'updateNetwork')
  f.setLocale('fr')
  assert.equal((await f.invoke('state')).error, nativeClientText('fr', 'updateNetwork'))
  assert.deepEqual(f.calls, before)
})
