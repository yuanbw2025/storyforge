import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { installUpdater } from './updater.mjs'
import { createDesktopUpdateReceipts } from './update-receipts.mjs'
import { createStoryForgeMcpBroker } from '../storyforge-mcp/broker.mjs'

/** @param {NodeJS.Platform} [platform] @param {{directory?:string,version?:string,failTerminalReceipt?:boolean}} [options] */
function fixture(platform = 'win32', { directory, version = '4.0.0', failTerminalReceipt = false } = {}) {
  /** @type {Map<string,(sender:unknown,...args:unknown[])=>any>} */
  const handlers = new Map()
  /** @type {string[]} */
  const calls = []
  const autoUpdater = Object.assign(new EventEmitter(), {
    checkForUpdates: async () => { calls.push('check'); autoUpdater.emit('update-available', { version: '4.0.1' }) },
    downloadUpdate: async () => { calls.push('download'); autoUpdater.emit('update-downloaded') },
    quitAndInstall: () => calls.push('install'),
    openInstaller: async (/** @type {()=>void} */ beforeOpen) => { beforeLaunch(); beforeOpen(); calls.push('open-installer') },
    autoDownload: true, autoInstallOnAppQuit: true, allowDowngrade: true, allowPrerelease: true,
  })
  const mainFrame = { url: 'http://localhost:17831/storyforge/' }
  const window = { isDestroyed: () => false, webContents: { mainFrame, send() {} } }
  const broker = createStoryForgeMcpBroker()
  const grant = broker.open(window, 'device-client-update')
  const store = directory ? createDesktopUpdateReceipts(directory) : undefined
  let response = 0
  let onDialog = () => {}
  let beforeLaunch = () => {}
  installUpdater({
    app: { isPackaged: true, getVersion: () => version, quit: () => calls.push('quit') }, window, origin: 'http://localhost:17831',
    ipcMain: { handle: (/** @type {string} */ key, /** @type {(sender:unknown,...args:unknown[])=>any} */ callback) => handlers.set(key, callback) },
    dialog: { showMessageBox: async () => { onDialog(); return { response } } },
    approveExit: () => {
      calls.push('approve-exit')
      broker.setInvocationsPaused(true)
      return () => broker.setInvocationsPaused(false)
    }, autoUpdater, platform,
    receipts: store && failTerminalReceipt ? { ...store, put: row => {
      if (row.phase === 'handed-off') throw new Error('Fixture terminal receipt write failure')
      store.put(row)
    } } : store,
    assertUpdateGrant: token => broker.assertBrowserScope(token, window, 'device-client-update'),
  })
  const event = { sender: window.webContents, senderFrame: mainFrame }
  return { autoUpdater, calls, event, broker, grant, owner: window, allow: () => { response = 1 },
    setDialogHook: (/** @type {()=>void} */ callback) => { onDialog = callback },
    setBeforeLaunch: (/** @type {()=>void} */ callback) => { beforeLaunch = callback },
    invoke: (/** @type {string} */ method, /** @type {unknown} */ sender = event, /** @type {unknown[]} */ ...args) => {
      const handler = handlers.get('client-update:' + method)
      assert.ok(handler)
      return handler(sender, ...args)
    } }
}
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
  const f = fixture()
  assert.throws(() => f.invoke('state', { ...f.event, senderFrame: { url: 'http://localhost:17831/storyforge/' } }), /Untrusted/)
  await assert.rejects(() => f.invoke('check', { ...f.event, sender: {} }), /Untrusted/)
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
