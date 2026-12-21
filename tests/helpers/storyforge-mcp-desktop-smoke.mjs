/// <reference lib="es2024.promise" />

/* global localStorage, navigator, window */
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import console from 'node:console'
import process from 'node:process'
import { URL } from 'node:url'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, normalize, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { _electron as electron, expect } from '@playwright/test'
import { signInTestAccount } from '../../scripts/desktop/account-smoke.mjs'

const uncheckedExecutable = process.argv[2]
if (!uncheckedExecutable) throw Error('Supply the packaged StoryForge executable for smoke testing.')
const executablePath = resolve(uncheckedExecutable)
const model = 'storyforge-desktop-map-fixture'
const profile = await mkdtemp(join(tmpdir(), 'storyforge-mcp-installed-'))
let mapName = ''
let mapSeed = ''
let modelCalls = 0
/** @type {Promise<void> | undefined} */
let heldModelReply
const modelServer = createServer((request, response) => {
  /** @param {object} value */
  const send = value => response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(value))
  if (request.url === '/api/ps') return send({ models: [{ name: model, model, context_length: 64000 }] })
  if (request.url === '/v1/models') return send({ data: [{ id: model }] })
  if (request.url !== '/v1/chat/completions' || request.method !== 'POST') return response.writeHead(404).end()
  request.resume()
  request.on('end', async () => {
    modelCalls += 1
    const content = JSON.stringify({
      seed: mapSeed, mapName, pointCount: 5000, landRatio: 0.65,
      continentCount: 1, stateCount: 2, burgDensity: 0.2, temperatureShift: 0,
      precipitationFactor: 1, heightmapTemplate: 'pangea', namingStyle: 'chinese',
      stateNames: ['东岬', '西岬'], burgNames: ['回风港', '海云城'], riverNames: ['潮河'],
      spatialEntities: [], spatialRelations: [],
    })
    const reply = heldModelReply
    heldModelReply = undefined
    if (reply) await reply
    send({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 } })
  })
})
modelServer.listen(0, '127.0.0.1')
await once(modelServer, 'listening')

/** @type {import('@playwright/test').ElectronApplication | undefined} */
let application
/** @type {string | undefined} */
let backupFolder
/** @type {Client | undefined} */
let client
async function closeClient() { await client?.close() }
function activeClient() {
  if (!client) throw new Error('The packaged test client is not connected.')
  return client
}
try {
  const app = application = await electron.launch({
    executablePath, args: [], timeout: 60_000,
    env: { ...process.env, STORYFORGE_TEST_USER_DATA: profile, STORYFORGE_TEST_BACKGROUND: '1' },
  })
  const page = await app.firstWindow()
  assert.ok(await app.evaluate(({ app, BrowserWindow }) =>
    app.isPackaged && (app.dock?.isVisible() ?? false) === false
      && BrowserWindow.getAllWindows().every(window => !window.isVisible() && !window.isFocusable())))
  await page.waitForURL(url => url.protocol === 'http:' && url.hostname === 'localhost'
    && url.port !== '17831' && url.pathname.startsWith('/storyforge/'))
  const origin = new URL('/storyforge/', page.url()).href
  await signInTestAccount(page, origin)
  const modelAddress = modelServer.address()
  assert.ok(modelAddress && typeof modelAddress !== 'string')
  const baseUrl = 'http://127.0.0.1:' + modelAddress.port + '/v1'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('sf_lang', 'zh-CN')
    localStorage.setItem('storyforge_guide_completed', 'mcp-installed-smoke')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'ollama', apiKey: '', model, baseUrl, temperature: 0, maxTokens: 0 }))
    const documentWindow = /** @type {Window & {storyforgeMcpSmokeClipboard?: string}} */ (window)
    Object.defineProperty(navigator.clipboard, 'writeText', { value: async (/** @type {string} */ text) => { documentWindow.storyforgeMcpSmokeClipboard = text } })
  }, { baseUrl, model })
  /** @param {number} [id] */
  const settings = id => origin + 'home/settings' + (id == null ? '' : '?project=' + id)
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认', exact: true })
  /** @param {string} button @param {number} [projectId] @param {boolean} [reload] @param {string} [url] */
  async function chooseGrant(button, projectId, reload = true, url = settings(projectId)) {
    await closeClient()
    if (reload) await page.goto(url)
    else assert.equal(page.url(), url)
    await page.getByRole('button', { name: button, exact: true }).click({ timeout: 30_000 })
    await page.getByRole('button', { name: '复制 MCP JSON', exact: true }).click()
    const config = await page.evaluate(() => {
      const documentWindow = /** @type {Window & {storyforgeMcpSmokeClipboard?: string}} */ (window)
      return JSON.parse(documentWindow.storyforgeMcpSmokeClipboard ?? '').mcpServers.storyforge
    })
    const resources = await app.evaluate(() => process.resourcesPath)
    assert.equal(await realpath(config.command), await realpath(executablePath))
    assert.equal(normalize(config.args[0]), join(resources, 'app.asar', 'scripts', 'storyforge-mcp', 'stdio.mjs'))
    assert.equal(config.env.ELECTRON_RUN_AS_NODE, '1')
    const next = new Client({ name: 'storyforge-packaged-desktop-smoke', version: '1.0' })
    client = next
    await next.connect(new StdioClientTransport({ ...config, cwd: profile, stderr: 'pipe' }))
  }
  /** @param {Awaited<ReturnType<Client['callTool']>>} reply */
  function responseValue(reply) {
    if (!reply.structuredContent) {
      const [first] = reply.content
      if (first?.type !== 'text') throw new Error('The packaged tool did not return a result.')
      return JSON.parse(first.text)
    }
    return reply.structuredContent
  }
  /** @param {string} name @param {Record<string, unknown>} [args] */
  const invoke = async (name, args = {}) => responseValue(await activeClient().callTool({ name: 'storyforge_' + name, arguments: args }))
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  /** @param {number} worldNodeId @param {string} seed @param {'before-commit' | 'after-commit'} timing */
  async function revokeOnMapWrite(worldNodeId, seed, timing) {
    await page.evaluate(({ worldNodeId, seed, timing }) => {
      const revoke = [...window.document.querySelectorAll('button')].find(button => button.textContent?.trim() === '撤销连接')
      if (!revoke) throw Error('The packaged MCP revocation control is unavailable.')
      const marker = window.document.createElement('meta')
      marker.name = 'mcp-smoke-map-revocation-' + timing
      window.document.head.append(marker)
      // Observe the installed renderer's real IndexedDB request and transaction.
      const { prototype } = window.IDBObjectStore
      const put = prototype.put
      prototype.put = function (...args) {
        const request = put.apply(this, args)
        const row = args[0]
        if (this.name !== 'worldNodes' || row?.id !== worldNodeId || typeof row.mapConfigJSON !== 'string'
          || JSON.parse(row.mapConfigJSON).seed !== seed) return request
        prototype.put = put
        const revokeAtBoundary = () => {
          marker.content = timing
          revoke.click()
        }
        if (timing === 'before-commit') request.addEventListener('success', revokeAtBoundary, { once: true })
        else this.transaction.addEventListener('complete', revokeAtBoundary, { once: true })
        return request
      }
    }, { worldNodeId, seed, timing })
  }
  /** @param {string} id @param {string} expected */
  async function settled(id, expected) {
    const deadline = Date.now() + 35_000
    while (Date.now() < deadline) {
      const result = await invoke('operation_get', { operationId: id })
      if (result.state === expected) return result.result
      if (['failed', 'conflict', 'not_available', 'needs_verification'].includes(result.state)) {
        const notice = await page.getByRole('region', { name: 'StoryForge MCP', exact: true }).getByRole('status').last().textContent({ timeout: 1000 }).catch(() => '')
        throw Error('Packaged operation returned ' + result.state + ' ' + (notice || result.message || ''))
      }
      await delay(250)
    }
    throw Error('Packaged operation did not finish.')
  }
  /** @param {{id: string, size: number, sha256: string}} attachment */
  async function bytes(attachment) {
    const chunks = []
    let offset = 0
    while (offset !== null) {
      const { result } = await invoke('attachment_read', { attachmentId: attachment.id, offset, length: 49_152 })
      chunks.push(Buffer.from(result.data, 'base64'))
      offset = result.nextOffset
    }
    const body = Buffer.concat(chunks)
    assert.equal(body.length, attachment.size)
    assert.equal(createHash('sha256').update(body).digest('hex'), attachment.sha256)
    return body
  }
  await page.goto(settings())
  const mcpSettings = page.getByRole('region', { name: 'StoryForge MCP' })
  for (const name of ['授权浏览本机作品列表', '授权导入新工作区', '授权创建新工作区']) {
    await expect(mcpSettings.getByRole('button', { name, exact: true })).toBeVisible({ timeout: 30_000 })
  }
  await expect(mcpSettings.getByRole('button', { name: '授权游玩内置作品' })).toHaveCount(0)
  await chooseGrant('授权创建新工作区', undefined, false)
  assert.equal((await invoke('device_account_status')).state, 'not_available')
  assert.equal((await invoke('community_publications_list')).state, 'not_available')
  const cases = []
  for (const product of ['longform', 'world-engine']) {
    const title = product === 'longform' ? '安装版长篇地图' : '安装版独立世界地图'
    const start = await invoke('workspace_create', { requestKey: 'desktop-create-' + product, product, title })
    assert.equal(start.state, 'awaiting_author')
    await approve()
    const { workspace } = await settled(start.operationId, 'committed')
    cases.push({ product, workspace, title })
  }
  let backup
  let firstMap
  const nativeMapViewProducts = []
  for (const entry of cases) {
    const { product, workspace } = entry
    await chooseGrant('授权操作当前工作区', workspace.projectId)
    const { tools } = await activeClient().listTools()
    assert.ok(tools.some(tool => tool.name === 'storyforge_attachment_read'))
    assert.equal((await invoke('device_example_state')).state, 'not_available')
    const navigation = await invoke('workspace_open', { requestKey: 'desktop-open-map-' + product, page: 'map' })
    await approve()
    await settled(navigation.operationId, 'completed')
    await expect(page.getByRole('button', { name: 'AI 生成地图', exact: true })).toBeVisible({ timeout: 30_000 })
    await chooseGrant('授权操作当前工作区', workspace.projectId)
    const { result: { nodes } } = await invoke('world_map_get')
    const [root] = nodes
    if (firstMap) {
      assert.notEqual(root.id, firstMap.nodeId)
      assert.equal((await invoke('world_map_get', { worldNodeId: firstMap.nodeId })).state, 'not_available')
      assert.equal((await invoke('operation_get', { operationId: firstMap.operationId })).state, 'not_available')
    }
    mapName = root.name
    mapSeed = 'storyforge-installed-map-' + product
    const { result: current } = await invoke('world_map_get', { worldNodeId: root.id })
    const request = { requestKey: 'desktop-generate-' + product, worldNodeId: root.id, mode: 'voronoi', expectedRevision: current.revision }
    const generation = await invoke('world_map_generate', request)
    assert.equal(generation.state, 'awaiting_author')
    const startingCalls = modelCalls
    const release = /** @type {PromiseWithResolvers<void>} */ (Promise.withResolvers())
    heldModelReply = release.promise
    try {
      await approve()
      await expect.poll(() => modelCalls).toBe(startingCalls + 1)
      const overlapping = await invoke('world_map_generate', { ...request, requestKey: 'desktop-overlapping-map-' + product })
      assert.equal(overlapping.state, 'awaiting_author')
      await approve()
      await settled(overlapping.operationId, 'conflict')
      assert.equal(modelCalls, startingCalls + 1)
    } finally {
      heldModelReply = undefined
      release.resolve()
    }
    const candidate = await settled(generation.operationId, 'candidate_ready')
    const decision = { worldNodeId: root.id, runId: candidate.runId, candidateHash: candidate.candidateHash }
    const interruptedArgs = { ...decision, requestKey: 'desktop-adopt-revoked-' + product }
    const interrupted = await invoke('world_map_adopt', interruptedArgs)
    assert.equal(interrupted.state, 'awaiting_author')
    await revokeOnMapWrite(root.id, mapSeed, 'before-commit')
    await approve()
    await expect(page.locator('meta[name="mcp-smoke-map-revocation-before-commit"]')).toHaveAttribute('content', 'before-commit')
    await expect.poll(async () => (await invoke('operation_get', { operationId: interrupted.operationId })).state, { timeout: 12_000 })
      .toBe('application_unavailable')
    await chooseGrant('授权操作当前工作区', workspace.projectId, false)
    const { result: held } = await invoke('world_map_get', { worldNodeId: root.id })
    assert.equal(held.hasSavedMap, current.hasSavedMap)
    assert.equal(held.revision, current.revision)
    assert.equal(held.candidate.candidateHash, candidate.candidateHash)
    await expect.poll(async () => (await invoke('operation_get', { operationId: interrupted.operationId })).state, { timeout: 12_000 })
      .toBe('not_available')
    const refused = await invoke('operation_get', { operationId: interrupted.operationId })
    assert.equal(refused.operationId, interrupted.operationId)
    assert.equal(refused.result, undefined)
    assert.deepEqual(await invoke('world_map_adopt', interruptedArgs), refused)

    const selection = await invoke('world_map_adopt', { ...decision, requestKey: 'desktop-adopt-' + product })
    assert.equal(selection.state, 'awaiting_author')
    assert.notEqual(selection.operationId, interrupted.operationId)
    await revokeOnMapWrite(root.id, mapSeed, 'after-commit')
    await approve()
    await expect(page.locator('meta[name="mcp-smoke-map-revocation-after-commit"]')).toHaveAttribute('content', 'after-commit')
    await expect.poll(async () => (await invoke('operation_get', { operationId: selection.operationId })).state, { timeout: 12_000 })
      .toBe('application_unavailable')
    await chooseGrant('授权操作当前工作区', workspace.projectId, false)
    await expect.poll(async () => (await invoke('operation_get', { operationId: selection.operationId })).state, { timeout: 12_000 })
      .toBe('committed')
    const { operationId: recoveredId, result: adoption } = await invoke('operation_get', { operationId: selection.operationId })
    assert.equal(recoveredId, selection.operationId)
    assert.ok(adoption.receiptHash)
    assert.equal(adoption.candidateHash, candidate.candidateHash)
    assert.deepEqual(await invoke('operation_get', { operationId: interrupted.operationId }), refused)
    const { result: saved } = await invoke('world_map_get', { worldNodeId: root.id })
    if (product === 'longform') firstMap = { nodeId: root.id, operationId: selection.operationId }
    assert.equal(saved.hasSavedMap, true)
    assert.equal(saved.candidate, null)
    assert.notEqual(saved.revision, current.revision)
    const configExport = await invoke('world_map_export_native', {
      requestKey: 'desktop-export-adopted-config-' + product, worldNodeId: root.id, expectedRevision: saved.revision, format: 'json',
    })
    assert.equal(configExport.state, 'awaiting_author')
    await approve()
    const nativeConfig = await settled(configExport.operationId, 'completed')
    const configBytes = await bytes(nativeConfig.attachment)
    assert.equal(createHash('sha256').update(configBytes).digest('hex'), candidate.mapConfigHash)
    const beforeDeniedCalls = modelCalls
    assert.equal((await invoke('world_map_generate', { ...request, expectedRevision: saved.revision })).state, 'conflict')
    assert.equal((await invoke('world_map_generate', { ...request, requestKey: 'desktop-stale-map-' + product })).state, 'conflict')
    const withdrawn = await invoke('world_map_generate', {
      ...request, requestKey: 'desktop-withdraw-map-' + product, expectedRevision: saved.revision,
    })
    assert.equal(withdrawn.state, 'awaiting_author')
    assert.equal((await invoke('operation_cancel', { operationId: withdrawn.operationId })).state, 'cancelled')
    await expect(dialog).toBeHidden()
    assert.equal(modelCalls, beforeDeniedCalls)
    assert.equal((await invoke('world_map_get', { worldNodeId: root.id })).result.revision, saved.revision)
    const exported = await invoke('world_map_export_native', {
      requestKey: 'desktop-export-' + product, worldNodeId: root.id, expectedRevision: saved.revision, format: 'png',
    })
    await approve()
    const { attachment } = await settled(exported.operationId, 'completed')
    const image = await bytes(attachment)
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')

    const reopenedView = await invoke('workspace_open', { requestKey: 'desktop-open-saved-map-view-' + product, page: 'map' })
    assert.equal(reopenedView.state, 'awaiting_author', reopenedView.message)
    await approve()
    await settled(reopenedView.operationId, 'completed')
    const liveView = () => invoke('world_map_view_status')
    await expect.poll(async () => (await liveView()).result, { timeout: 30_000 }).toMatchObject({
      worldNodeId: root.id, mapRevision: saved.revision, render: { kind: 'voronoi', ready: true },
    })
    const viewChange = await invoke('world_map_view_change', {
      requestKey: 'desktop-style-current-map-' + product, worldNodeId: root.id,
      expectedViewRevision: (await liveView()).result.viewRevision, change: { action: 'style', style: 'parchment' },
    })
    assert.equal(viewChange.state, 'awaiting_author', viewChange.message)
    await approve()
    const styled = await settled(viewChange.operationId, 'completed')
    assert.equal(styled.render.style, 'parchment')
    assert.equal(styled.mapRevision, saved.revision)
    const styledExport = await invoke('world_map_view_export_png', {
      requestKey: 'desktop-export-current-map-view-' + product, worldNodeId: root.id, expectedExportRevision: styled.exportRevision,
    })
    assert.equal(styledExport.state, 'awaiting_author', styledExport.message)
    await approve()
    const { attachment: styledAttachment, view: exportedView } = await settled(styledExport.operationId, 'completed')
    assert.equal(exportedView.render.style, 'parchment')
    assert.equal(exportedView.mapRevision, saved.revision)
    assert.notEqual(styledAttachment.sha256, attachment.sha256)
    assert.equal((await bytes(styledAttachment)).subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal((await invoke('attachment_release', { attachmentId: styledAttachment.id })).state, 'completed')
    assert.equal((await invoke('attachment_release', { attachmentId: attachment.id })).state, 'completed')
    assert.equal((await invoke('world_map_get', { worldNodeId: root.id })).result.revision, saved.revision)
    nativeMapViewProducts.push(product)

    mapSeed = 'storyforge-installed-map-rejected-' + product
    const proposal = await invoke('world_map_generate', {
      requestKey: 'desktop-rejected-proposal-' + product, worldNodeId: root.id, mode: 'voronoi', expectedRevision: saved.revision,
    })
    assert.equal(proposal.state, 'awaiting_author')
    await approve()
    const rejectedCandidate = await settled(proposal.operationId, 'candidate_ready')
    const rejection = await invoke('world_map_reject', { requestKey: 'desktop-reject-' + product,
      worldNodeId: root.id, runId: rejectedCandidate.runId, candidateHash: rejectedCandidate.candidateHash })
    assert.equal(rejection.state, 'awaiting_author')
    await approve()
    const rejected = await settled(rejection.operationId, 'cancelled')
    assert.equal(rejected.candidateHash, rejectedCandidate.candidateHash)
    await chooseGrant('授权操作当前工作区', workspace.projectId)
    assert.deepEqual(await settled(rejection.operationId, 'cancelled'), rejected)
    const { result: afterRejection } = await invoke('world_map_get', { worldNodeId: root.id })
    assert.equal(afterRejection.candidate, null)
    assert.equal(afterRejection.revision, saved.revision)
    if (product === 'longform') {
      const request = await invoke('project_export_backup', { requestKey: 'desktop-full-project-backup' })
      await approve()
      const { attachment } = await settled(request.operationId, 'completed')
      backup = await bytes(attachment)
      await page.getByRole('button', { name: '撤销连接', exact: true }).click()
      await expect.poll(async () => (await invoke('attachment_read', { attachmentId: attachment.id, offset: 0, length: 32 })).state)
        .toBe('application_unavailable')
    }
  }
  assert.equal(modelCalls, 4)
  await chooseGrant('授权导入新工作区')
  const requestKey = 'desktop-import-native-full-backup'
  const imported = await invoke('project_import_backup', { requestKey })
  assert.equal(imported.state, 'awaiting_author')
  assert.ok(backup)
  const input = dialog.getByLabel('选择 MCP 导入备份', { exact: true })
  const confirmImport = dialog.getByRole('button', { name: '确认导入', exact: true })
  await input.setInputFiles({ name: 'invalid-backup.json', mimeType: 'application/json', buffer: Buffer.from('{"project":{}}') })
  await expect(dialog.getByRole('alert')).toBeVisible()
  await expect(confirmImport).toBeDisabled()
  await input.setInputFiles({ name: 'desktop-native-backup.json', mimeType: 'application/json', buffer: backup })
  await expect(dialog.getByText('desktop-native-backup.json', { exact: true })).toBeVisible()
  const approvedSha256 = createHash('sha256').update(backup).digest('hex')
  assert.equal((await invoke('operation_get', { operationId: imported.operationId })).result.sha256, approvedSha256)
  await confirmImport.click()
  const committed = await settled(imported.operationId, 'committed')
  assert.notEqual(committed.workspace.projectId, cases[0].workspace.projectId)
  assert.equal(committed.workspace.work.title, cases[0].title)
  assert.equal(committed.sourceSha256, approvedSha256)
  assert.equal((await invoke('project_import_backup', { requestKey })).operationId, imported.operationId)
  await chooseGrant('授权导入新工作区')
  assert.deepEqual(await settled(imported.operationId, 'committed'), committed)

  const backupBytes = backup
  // A Windows temp directory can live under AppData, where Chromium can
  // restrict external directory handles. The isolated checkout is an ordinary folder.
  const backupFolderParent = process.platform === 'win32' ? process.cwd() : tmpdir()
  const backupFolderPath = await mkdtemp(join(backupFolderParent, 'storyforge-mcp-installed-backups-'))
  backupFolder = backupFolderPath
  const folderFiles = ['storyforge-a.json', 'storyforge-b.json', 'storyforge-c.json']
  const [firstFile, changedFile, unselectedFile] = folderFiles
  const changedPath = join(backupFolderPath, changedFile)
  await Promise.all(folderFiles.map(file => writeFile(join(backupFolderPath, file), backupBytes)))
  await page.evaluate(() => {
    const dropHandlers = new window.AbortController()
    window.addEventListener('dragover', event => event.preventDefault(), { capture: true, signal: dropHandlers.signal })
    const selected = new Promise(resolve => {
      window.addEventListener('drop', event => {
        event.preventDefault()
        event.stopPropagation()
        const entry = /** @type {(DataTransferItem & {
          getAsFileSystemHandle(): Promise<FileSystemHandle | null>
        }) | undefined} */ (event.dataTransfer?.items[0])
        resolve(entry?.getAsFileSystemHandle())
        dropHandlers.abort()
      }, { capture: true, signal: dropHandlers.signal })
    })
    // Use real Chromium read permission from the external directory drop in
    // place of opening a native chooser from the hidden acceptance window.
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async (/** @type {{ mode?: string }} */ options) => {
        const handle = /** @type {(FileSystemDirectoryHandle & {
          queryPermission(options: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
        }) | undefined} */ (await Promise.race([selected, new Promise(resolve => window.setTimeout(resolve, 5000))]))
        if (handle?.kind !== 'directory') throw Error('Chromium did not deliver the selected external directory.')
        if (options.mode !== 'read') throw Error('The backup approval must request a read-only directory.')
        const readPermission = await handle.queryPermission({ mode: 'read' })
        const writePermission = await handle.queryPermission({ mode: 'readwrite' })
        if (readPermission !== 'granted' || writePermission === 'granted') {
          throw Error('External directory permissions were read=' + readPermission + ', readwrite=' + writePermission)
        }
        return handle
      },
    })
  })
  const drag = await page.context().newCDPSession(page)
  try {
    for (const type of /** @type {const} */ (['dragEnter', 'dragOver', 'drop'])) {
      await drag.send('Input.dispatchDragEvent', { type, x: 100, y: 100,
        data: { items: [], files: [backupFolderPath], dragOperationsMask: 1 } })
    }
  } finally {
    await drag.detach()
  }
  const folderArgs = { requestKey: 'desktop-import-selected-backup-folder' }
  const folderImport = await invoke('project_import_backup_folder', folderArgs)
  assert.equal(folderImport.state, 'awaiting_author')
  const chooseFolder = dialog.getByRole('button', { name: '选择备份文件夹', exact: true })
  const backupCheckbox = (/** @type {string} */ file) => dialog.getByRole('checkbox', { name: file })
  /** @param {number} files */
  async function reviewBackupFolder(files) {
    await chooseFolder.click()
    await expect.poll(async () => {
      const errors = await dialog.getByRole('alert').allTextContents()
      if (errors.length) throw Error('Packaged backup folder selection failed: ' + errors.join(' '))
      return dialog.getByRole('checkbox').count()
    }, { timeout: 12_000 }).toBe(files)
  }
  await reviewBackupFolder(3)
  await expect(confirmImport).toBeDisabled()
  assert.equal((await invoke('operation_get', { operationId: folderImport.operationId })).result, undefined)
  await backupCheckbox(firstFile).check()
  await backupCheckbox(changedFile).check()
  await expect(backupCheckbox(unselectedFile)).not.toBeChecked()
  await writeFile(changedPath, '{}')
  await confirmImport.click()
  await expect.poll(async () => {
    const progress = await invoke('operation_get', { operationId: folderImport.operationId })
    return [progress.state, progress.result?.imported?.length]
  }).toEqual(['conflict', 1])
  const partial = await settled(folderImport.operationId, 'conflict')
  assert.deepEqual(partial.imported.map((/** @type {{fileName:string}} */ entry) => entry.fileName), [firstFile])
  assert.deepEqual(partial.remaining.map((/** @type {{fileName:string}} */ entry) => entry.fileName), [changedFile])
  assert.equal(partial.recoverOperationId, folderImport.operationId)

  await writeFile(changedPath, backupBytes)
  const resumeArgs = { requestKey: 'desktop-resume-selected-backup-folder', recoverOperationId: folderImport.operationId }
  const folderResume = await invoke('project_import_backup_folder', resumeArgs)
  assert.equal(folderResume.state, 'awaiting_author')
  await reviewBackupFolder(1)
  await backupCheckbox(changedFile).check()
  await confirmImport.click()
  const finishedFolder = await settled(folderResume.operationId, 'committed')
  const restoredFiles = /** @type {{fileName:string,sourceSha256:string,workspace:{projectId:number,work:{title:string}}}[]} */ (finishedFolder.imported)
  assert.deepEqual(restoredFiles.map(entry => entry.fileName), [firstFile, changedFile])
  assert.deepEqual(restoredFiles.map(entry => entry.sourceSha256), [approvedSha256, approvedSha256])
  assert.deepEqual(restoredFiles.map(entry => entry.workspace.work.title), [cases[0].title, cases[0].title])
  assert.equal(new Set([cases[0].workspace.projectId, committed.workspace.projectId, ...restoredFiles.map(entry => entry.workspace.projectId)]).size, 4)
  assert.deepEqual(restoredFiles[0], partial.imported[0])
  assert.deepEqual(finishedFolder.remaining, [])
  await chooseGrant('授权导入新工作区')
  assert.deepEqual(await settled(folderImport.operationId, 'committed'), finishedFolder)
  assert.equal((await invoke('project_import_backup_folder', resumeArgs)).operationId, folderResume.operationId)
  assert.deepEqual((await readdir(backupFolderPath)).sort(), folderFiles)
  for (const file of folderFiles) assert.deepEqual(await readFile(join(backupFolderPath, file)), backupBytes)

  await chooseGrant('授权操作当前工作区', committed.workspace.projectId)
  const callsBeforeContext = modelCalls
  /** @param {string} name @param {Record<string, unknown>} args */
  async function approveChapterAction(name, args) {
    const request = await invoke(name, args)
    assert.equal(request.state, 'awaiting_author', name + ': ' + JSON.stringify(request))
    await approve()
    return settled(request.operationId, 'committed')
  }
  const outlineRevision = async () => (await invoke('work_outline_list')).result.expectedRevision
  const volume = await approveChapterAction('work_outline_write', {
    requestKey: 'desktop-context-volume', expectedRevision: await outlineRevision(),
    change: { type: 'add', kind: 'volume', parentId: null, title: '海闸卷', summary: '' },
  })
  const chapterOutline = await approveChapterAction('work_outline_write', {
    requestKey: 'desktop-context-outline', expectedRevision: await outlineRevision(),
    change: { type: 'add', kind: 'chapter', parentId: volume.outlineChange.changedNodeIds[0],
      title: '交还钥匙', summary: '水门值守的人在换班前交还钥匙。' },
  })
  const outlineNodeId = chapterOutline.outlineChange.changedNodeIds[0]
  const scene = await invoke('work_scene_outline_get', { nodeId: outlineNodeId })
  const sceneTitle = '记录水门的交接时间'
  await approveChapterAction('work_scene_outline_write', {
    requestKey: 'desktop-context-scene', nodeId: outlineNodeId, expectedRevision: scene.result.expectedRevision,
    change: { type: 'add', scene: { title: sceneTitle, summary: '下一班值守的人在北窗签字。', estimatedWords: 400 } },
  })
  const opened = await approveChapterAction('work_chapter_open', {
    requestKey: 'desktop-context-open-chapter', outlineNodeId, expectedRevision: await outlineRevision(), openEditor: true,
  })
  assert.equal(opened.created, true)
  assert.equal(opened.editorOpened, true)
  const body = '值守员核对交接时间，再把水门的钥匙挂回北窗。'
  const [chapter] = (await invoke('work_chapter_list')).result.chapters
  assert.equal(chapter.outlineNodeId, outlineNodeId)
  await approveChapterAction('work_chapter_save', {
    requestKey: 'desktop-context-save-chapter', chapterId: chapter.chapterId, expectedRevision: chapter.expectedRevision,
    body: { format: 'text', content: body },
  })
  await page.getByRole('button', { name: '上下文', exact: true }).click()
  const chapterPreview = page.getByRole('region', { name: '章节上下文预览' })
  await chapterPreview.getByLabel('上下文预览用途').selectOption('review')
  await expect(chapterPreview.getByTestId('context-preview-packet')).toContainText('操作：review')
  await chapterPreview.getByText('查看本次材料与来源', { exact: true }).click()
  await expect(chapterPreview.locator('pre')).toContainText(body)
  const exactContext = await chapterPreview.locator('pre').textContent()
  const packetHash = await chapterPreview.locator('code').textContent()
  assert.ok(exactContext && packetHash)
  assert.ok(exactContext.includes(sceneTitle))
  const mounted = await invoke('work_editor_status')
  assert.equal(mounted.state, 'available')
  assert.equal(mounted.result.chapterId, chapter.chapterId)
  const contextInput = { chapterId: chapter.chapterId, expectedEditorRevision: mounted.result.revision, operation: 'review' }
  const deniedContext = await invoke('work_editor_context_read', { ...contextInput, requestKey: 'desktop-context-deny' })
  assert.equal(deniedContext.state, 'awaiting_author')
  assert.equal(deniedContext.result?.attachment, undefined)
  await dialog.getByRole('button', { name: '拒绝请求', exact: true }).click()
  assert.equal((await settled(deniedContext.operationId, 'cancelled'))?.attachment, undefined)

  const disclosure = await invoke('work_editor_context_read', { ...contextInput, requestKey: 'desktop-context-share' })
  assert.equal(disclosure.state, 'awaiting_author')
  assert.equal(disclosure.result?.attachment, undefined)
  assert.equal(await dialog.getByLabel('将共享的上下文原文').textContent(), exactContext)
  await dialog.getByRole('button', { name: '共享预览材料', exact: true }).click()
  const approvedContext = await settled(disclosure.operationId, 'completed')
  const contentHash = createHash('sha256').update(exactContext).digest('hex')
  assert.equal(approvedContext.packetHash, packetHash)
  assert.equal(approvedContext.contentHash, contentHash)
  /** @type {unknown} */
  const packet = JSON.parse((await bytes(approvedContext.attachment)).toString('utf8'))
  assert.partialDeepStrictEqual(packet, { version: 'context-packet-v1', packetHash, content: exactContext })
  assert.ok(packet && typeof packet === 'object' && 'sourceRefs' in packet && Array.isArray(packet.sourceRefs))
  assert.ok(packet.sourceRefs.some((/** @type {unknown} */ ref) =>
    ref && typeof ref === 'object' && 'table' in ref && ref.table === 'detailedOutlines'))
  await invoke('attachment_release', { attachmentId: approvedContext.attachment.id })
  assert.equal((await invoke('operation_get', { operationId: disclosure.operationId })).state, 'not_available')
  assert.equal(modelCalls, callsBeforeContext)

  const originals = [
    { mode: 'text', title: '安装版剧本原作', page: 'script', excerpt: '白帆从北堤外驶过。',
      target: { medium: 'screenplay', format: 'series', episodeCount: 2, targetMinutesPerEpisode: 18 } },
    { mode: 'file', title: '安装版漫画原作', page: 'comic', excerpt: '一盏灯在海堤边亮起。',
      target: { medium: 'comic', readingDirection: 'rtl', chapterCount: 2 } },
  ]
  const made = []
  await chooseGrant('授权创建新工作区')
  for (const original of originals) {
    const requestKey = 'desktop-direct-adaptation-' + original.target.medium
    const text = '第一章 远岸\n' + original.excerpt
    const opened = await invoke('workspace_create_adaptation_from_original', { requestKey, creation: {
      source: original.mode, title: original.title, target: original.target, ...(original.mode === 'text' && { text }),
    } })
    assert.equal(opened.state, 'awaiting_author')
    const sourceDigest = createHash('sha256').update(text).digest('hex')
    if (original.mode === 'file') {
      const filename = '安装版改编原作.txt'
      await dialog.getByLabel('选择 MCP 改编原作文件', { exact: true })
        .setInputFiles({ name: filename, mimeType: 'text/plain', buffer: Buffer.from(text) })
      await expect(dialog.getByText(filename, { exact: true })).toBeVisible()
      const preview = await invoke('operation_get', { operationId: opened.operationId })
      assert.equal(preview.result.sha256, sourceDigest)
      assert.equal(JSON.stringify(preview.result).includes(original.excerpt), false)
      await dialog.getByRole('button', { name: '确认导入', exact: true }).click()
    } else await approve()
    const readback = await settled(opened.operationId, 'committed')
    const { source, adaptation } = readback
    assert.equal(source.digest, sourceDigest)
    assert.equal(source.projectId, adaptation.projectId)
    assert.equal(source.worldId, adaptation.worldId)
    assert.notEqual(source.workId, adaptation.workId)
    assert.equal(adaptation.medium, original.target.medium)
    assert.equal(adaptation.title, original.title)
    made.push({ original, text, operationId: opened.operationId, readback })
  }
  assert.equal(new Set(made.map(item => item.readback.source.projectId)).size, originals.length)
  await chooseGrant('授权创建新工作区')
  for (const item of made) assert.deepEqual(await settled(item.operationId, 'committed'), item.readback)
  for (const { original, text, readback: { adaptation, source } } of made) {
    await chooseGrant('授权读取当前工作区', undefined, true, origin + original.page + '/settings?work=' + adaptation.workId)
    const { result: frozen } = await invoke('adaptation_get')
    assert.equal(frozen.workId, adaptation.workId)
    assert.equal(frozen.sourceWorkId, source.workId)
    assert.equal(frozen.manifestHash, adaptation.manifestHash)
    assert.ok(Array.isArray(frozen.sourceUnits))
    const chapter = frozen.sourceUnits.find((/** @type {unknown} */ unit) =>
      unit && typeof unit === 'object' && 'sourceKind' in unit && unit.sourceKind === 'chapter')
    assert.ok(chapter && 'sourceUnitKey' in chapter && typeof chapter.sourceUnitKey === 'string'
      && 'label' in chapter && typeof chapter.label === 'string')
    const disclosure = await invoke('adaptation_source_read', { requestKey: 'desktop-direct-adaptation-source-' + original.target.medium,
      manifestVersion: frozen.manifestVersion, manifestHash: frozen.manifestHash, sourceUnitKeys: [chapter.sourceUnitKey] })
    assert.equal(disclosure.state, 'awaiting_author')
    assert.equal(disclosure.result, undefined)
    await approve()
    const { attachment } = await settled(disclosure.operationId, 'completed')
    const payload = JSON.parse((await bytes(attachment)).toString('utf8'))
    assert.equal(payload.sourceManifestHash, adaptation.manifestHash)
    assert.equal(payload.units[0].content, '章节：' + chapter.label + '\n正文：\n' + text)
  }
  assert.ok(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().every(window => !window.isVisible())))
  console.log(JSON.stringify({ packagedApp: true, platform: process.platform, hiddenWindow: true, isolatedOrigin: origin, modelCalls, mapProducts: cases.map(entry => entry.product),
    verifiedPng: cases.length, verifiedRejectedCandidates: cases.length, nativeBackupRoundtrip: true, readbackAfterReload: true,
    nativeBackupFolderImport: { selection: 'chromium-external-directory-drop', readOnly: true, awaitingAuthorPrivate: true,
      committedBeforeConflict: partial.imported.length, committedAfterRecovery: restoredFiles.length,
      unselectedFileExcluded: true, matchingBackupDigests: true, readbackAfterReload: true, sourceFilesUntouched: true },
    verifiedNativeMapViews: nativeMapViewProducts,
    nativeChapterContext: { operation: 'review', packetHash, contentHash, authorGrant: true, privateUntilApproved: true,
      refusedWithoutAttachment: true, matchesNativePreview: true, releasedAfterRead: true, modelCalls: 0 },
    directAdaptations: { created: originals.map(item => item.target.medium), originalFilePrivateBeforeApproval: true,
      exactFrozenSources: made.length, receiptsAfterReload: made.length },
    projectScope: { verifiedEntryGrants: 3, creationGrantIsolated: true, blockedBuiltinCalls: cases.length },
    authorBoundaries: { verifiedWrongWorkspaceReads: 2, verifiedStaleMapApprovals: cases.length,
      verifiedSameKeyConflicts: cases.length, verifiedWithdrawalsBeforeModelDispatch: cases.length,
      verifiedMapRevocationsBeforeCommit: cases.length, verifiedMapRevocationsAfterCommit: cases.length,
      verifiedConcurrentMapRejections: cases.length,
      verifiedAdoptedMapConfigBytes: cases.length,
      verifiedAttachmentRevocation: true, verifiedInvalidBackupRejection: true, verifiedApprovedBackupDigest: true } }))
} finally {
  await closeClient()
  if (application) {
    await application.evaluate(({ app }) => app.exit()).catch(() => {})
    await application.close().catch(() => {})
  }
  modelServer.closeAllConnections()
  modelServer.close()
  const cleanupPaths = backupFolder ? [profile, backupFolder] : [profile]
  await Promise.all(cleanupPaths.map(path => rm(path, { recursive: true, force: true, maxRetries: 3 })))
}
