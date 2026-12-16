/// <reference path="./vscode-host.d.cts" />

const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const vscode = require('vscode')

/** @typedef {Record<string, unknown>} JsonObject */
/** @typedef {{state: string; message?: string; operationId?: string; result?: JsonObject}} Receipt */
/** @typedef {{id: string; size: number; sha256: string; mimeType: string}} Attachment */
/** @typedef {{projectId: number; workspaceUid: string; purpose: string; worldCode: string;
 * worldNodeId: number; otherWorldNodeId: number; overview: string; seed: string}} MapFixture */
/** @typedef {Awaited<ReturnType<typeof toolsFor>>} ProjectTools */

/** @param {string} name */
function evidencePath(name) {
  const dir = process.env.STORYFORGE_VSCODE_PROBE_DIR
  assert.ok(dir, 'VS Code probe needs its isolated evidence directory')
  return path.join(dir, name)
}

/** @param {unknown} error */
function missingFile(error) {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

/** @param {unknown} value @returns {value is JsonObject} */
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** @param {unknown} value @returns {JsonObject} */
function object(value) {
  assert.ok(isObject(value))
  return value
}

/** @param {unknown} value @returns {value is Receipt} */
function isReceipt(value) {
  return isObject(value) && typeof value.state === 'string' && value.state.length > 0
    && (value.result === undefined || isObject(value.result))
    && (value.message === undefined || typeof value.message === 'string')
    && (value.operationId === undefined || typeof value.operationId === 'string')
}

/** @param {unknown} value @returns {Attachment} */
function attachmentReceipt(value) {
  const { id, size, sha256, mimeType } = object(value)
  assert.ok(typeof id === 'string' && typeof size === 'number' && typeof sha256 === 'string' && typeof mimeType === 'string')
  return { id, size, sha256, mimeType }
}

/** @param {unknown} value @returns {MapFixture} */
function mapFixture(value) {
  const { projectId, workspaceUid, purpose, worldCode, worldNodeId, otherWorldNodeId, overview, seed } = object(value)
  assert.ok(typeof projectId === 'number' && typeof worldNodeId === 'number' && typeof otherWorldNodeId === 'number')
  assert.ok(typeof workspaceUid === 'string' && typeof purpose === 'string' && typeof worldCode === 'string'
    && typeof overview === 'string' && typeof seed === 'string')
  return { projectId, workspaceUid, purpose, worldCode, worldNodeId, otherWorldNodeId, overview, seed }
}

/** @param {string} name @param {unknown} value */
async function writeEvidence(name, value) {
  const filename = evidencePath(name + '.json')
  await fs.writeFile(filename + '.tmp', JSON.stringify(value))
  await fs.rename(filename + '.tmp', filename)
}

/** @param {string} name @returns {Promise<unknown>} */
async function readEvidence(name) {
  try { return JSON.parse(await fs.readFile(evidencePath(name + '.json'), 'utf8')) }
  catch (error) { if (!missingFile(error)) throw error }
}

/** @template T @param {() => T | undefined | Promise<T | undefined>} read @param {string} label @returns {Promise<T>} */
async function until(read, label) {
  const timeout = Date.now() + 40_000
  while (Date.now() < timeout) {
    const value = await read()
    if (value !== undefined) return value
    await delay(250)
  }
  throw new Error('VS Code did not observe ' + label)
}

/** @param {string} marker */
async function toolsFor(marker) {
  const selected = await until(() => vscode.lm.tools.find(item => item.name.endsWith(marker)), marker)
  const prefix = selected.name.slice(0, -marker.length)
  // The pinned VS Code tool host caps the server-qualified identifier at 64 characters.
  const qualifiedName = (/** @type {string} */ name) => (prefix + name).slice(0, 64)
  const listed = () => new Set(vscode.lm.tools.map(tool => tool.name).filter(name => name.startsWith(prefix)))
  return { qualifiedName, listed, async invoke(/** @type {string} */ name, /** @type {object} */ input) {
    const actualName = qualifiedName(name)
    await until(() => listed().has(actualName) || undefined, name)
    const invocation = await vscode.lm.invokeTool(actualName, { input, toolInvocationToken: undefined })
    for (const part of invocation.content) {
      if (!(part instanceof vscode.LanguageModelTextPart)) continue
      try {
        const value = /** @type {unknown} */ (JSON.parse(part.value))
        if (isReceipt(value)) return value
      } catch { /* Additional IDE presentation text is not the native receipt. */ }
    }
    throw new Error('No structured StoryForge receipt for ' + name)
  } }
}

/** @param {ProjectTools} project @param {Attachment} attachment */
async function readAndReleaseAttachment(project, attachment) {
  const parts = []
  /** @type {number | null} */
  let offset = 0
  do {
    const chunk = await project.invoke('storyforge_attachment_read', { attachmentId: attachment.id, offset, length: 49_152 })
    assert.equal(chunk.state, 'available')
    const { data, nextOffset } = object(chunk.result)
    assert.ok(typeof data === 'string')
    const bytes = Buffer.from(data, 'base64')
    parts.push(bytes)
    /** @type {number | null} */
    const expectedOffset = offset + bytes.length < attachment.size ? offset + bytes.length : null
    assert.equal(nextOffset, expectedOffset)
    offset = expectedOffset
  } while (offset !== null)
  const content = Buffer.concat(parts)
  assert.equal(content.length, attachment.size)
  assert.equal(createHash('sha256').update(content).digest('hex'), attachment.sha256)
  const released = await project.invoke('storyforge_attachment_release', { attachmentId: attachment.id })
  assert.equal(released.state, 'completed')
  assert.equal(object(released.result).released, true)
  return content
}

/** @param {ProjectTools} project @param {string} evidence @param {string} tool @param {object} args @param {string} expected */
async function confirm(project, evidence, tool, args, expected) {
  const pending = await project.invoke(tool, args)
  assert.equal(pending.state, 'awaiting_author', pending.message ?? 'Expected an author approval request')
  const { operationId } = pending
  assert.ok(operationId)
  assert.match(operationId, /^op_/)
  await writeEvidence(evidence + '-request', pending)
  const settled = await until(async () => {
    const receipt = await project.invoke('storyforge_operation_get', { operationId })
    if (receipt.state === 'awaiting_author' || receipt.state === 'running') return undefined
    assert.equal(receipt.state, expected, evidence + ': ' + (receipt.message ?? ''))
    assert.equal(receipt.operationId, operationId)
    return receipt
  }, evidence)
  await writeEvidence(evidence + '-settled', settled)
  return settled
}

/** @param {ProjectTools} project @param {string} name @param {MapFixture} fixture */
async function verifyMap(project, name, fixture) {
  const { worldNodeId, otherWorldNodeId } = fixture
  const workspace = await project.invoke('storyforge_workspace_get', {})
  assert.equal(workspace.state, 'available')
  const identity = object(workspace.result)
  const world = object(identity.world)
  assert.equal(identity.projectId, fixture.projectId)
  assert.equal(identity.workspaceUid, fixture.workspaceUid)
  assert.equal(identity.purpose, fixture.purpose)
  assert.equal(world.code, fixture.worldCode)
  assert.equal((await project.invoke('storyforge_world_map_get', { worldNodeId: otherWorldNodeId })).state, 'not_available')
  const geography = await project.invoke('storyforge_geography_get', {})
  assert.equal(geography.state, 'available')
  const geographyInput = {
    expectedRevision: object(geography.result).expectedRevision,
    change: { action: 'overview', overview: fixture.overview },
  }
  if (name === 'world') {
    const overlap = { requestKey: 'world-map-geography-with-another-open-window', ...geographyInput }
    const refused = await confirm(project, 'world-overlap', 'storyforge_geography_change', overlap, 'conflict')
    assert.ok(typeof refused.message === 'string')
    assert.match(refused.message, /close other StoryForge tabs/)
    assert.deepEqual(await project.invoke('storyforge_geography_get', {}), geography)
    await until(() => readEvidence('world-single-author-window'), 'the closed longform authoring window')
    const replay = await project.invoke('storyforge_geography_change', overlap)
    assert.deepEqual(replay, refused)
    await writeEvidence('world-overlap-replay', replay)
  }
  await confirm(project, name + '-geography', 'storyforge_geography_change', {
    requestKey: name + '-map-geography', ...geographyInput,
  }, 'committed')
  const currentMap = () => project.invoke('storyforge_world_map_get', { worldNodeId })
  const before = await currentMap()
  assert.equal(before.state, 'available')
  const originalMap = object(before.result)
  assert.equal(originalMap.nodeId, worldNodeId)
  assert.equal(originalMap.hasSavedMap, false)
  assert.equal(originalMap.candidate, null)
  const generate = { worldNodeId, mode: 'voronoi', expectedRevision: originalMap.revision }
  const refusedRequest = { ...generate, requestKey: name + '-refuse-map-generation' }
  const refused = await confirm(project, name + '-refuse', 'storyforge_world_map_generate', refusedRequest, 'cancelled')
  assert.deepEqual(await project.invoke('storyforge_world_map_generate', refusedRequest), refused)
  assert.deepEqual(await currentMap(), before)

  const generated = await confirm(project, name + '-generate', 'storyforge_world_map_generate', {
    ...generate, requestKey: name + '-generate-map',
  }, 'candidate_ready')
  const { runId, candidateHash, contextManifestHash } = object(generated.result)
  assert.ok(typeof runId === 'number' && Number.isSafeInteger(runId) && runId > 0)
  assert.ok(typeof candidateHash === 'string' && typeof contextManifestHash === 'string')
  assert.match(contextManifestHash, /^[a-f0-9]{64}$/)
  assert.match(candidateHash, /^[a-f0-9]{64}$/)
  const pending = object((await currentMap()).result)
  const pendingCandidate = object(pending.candidate)
  assert.equal(pending.hasSavedMap, false)
  assert.equal(pendingCandidate.candidateHash, candidateHash)
  assert.equal(pendingCandidate.runId, runId)
  assert.equal(pending.revision, originalMap.revision)
  const candidateTarget = { worldNodeId, runId, candidateHash }
  const candidate = await confirm(project, name + '-candidate', 'storyforge_world_map_candidate_read', {
    requestKey: name + '-read-map-candidate', ...candidateTarget, format: 'json',
  }, 'completed')
  const candidateResult = object(candidate.result)
  const attachment = attachmentReceipt(candidateResult.attachment)
  const candidateConfig = await readAndReleaseAttachment(project, attachment)
  assert.equal(candidateResult.mapConfigHash, attachment.sha256)
  assert.equal(candidateResult.contextManifestHash, contextManifestHash)
  assert.equal(JSON.parse(candidateConfig.toString('utf8')).seed, fixture.seed)

  const adopt = { requestKey: name + '-adopt-map', ...candidateTarget }
  const adopted = await confirm(project, name + '-adopt', 'storyforge_world_map_adopt', adopt, 'committed')
  const { receiptHash } = object(adopted.result)
  assert.ok(typeof receiptHash === 'string')
  assert.match(receiptHash, /^[a-f0-9]{64}$/)
  assert.deepEqual(await project.invoke('storyforge_world_map_adopt', adopt), adopted)
  const saved = object((await currentMap()).result)
  assert.equal(saved.hasSavedMap, true)
  assert.equal(saved.candidate, null)
  assert.notEqual(saved.revision, originalMap.revision)
  const visible = await until(async () => {
    const result = await project.invoke('storyforge_world_map_view_status', {})
    const render = result.result?.render
    if (result.state !== 'available' || !result.result || !isObject(render) || render.ready !== true) return undefined
    assert.equal(result.result.worldNodeId, worldNodeId)
    assert.equal(result.result.mapRevision, saved.revision)
    return result.result
  }, name + ' native map render')
  const png = await confirm(project, name + '-png', 'storyforge_world_map_view_export_png', {
    requestKey: name + '-export-map', worldNodeId, expectedExportRevision: visible.exportRevision,
  }, 'completed')
  const pngResult = object(png.result)
  const pngAttachment = attachmentReceipt(pngResult.attachment)
  assert.equal(pngAttachment.mimeType, 'image/png')
  assert.equal(object(pngResult.view).mapRevision, saved.revision)
  const image = await readAndReleaseAttachment(project, pngAttachment)
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  const pngFile = name + '-map.png'
  await fs.writeFile(evidencePath(pngFile), image)
  await writeEvidence(name + '-map', {
    identity: { projectId: identity.projectId, workspaceUid: identity.workspaceUid,
      worldCode: world.code, purpose: identity.purpose },
    worldNodeId, otherWorldNodeId, rejectedOtherWorld: true, rejectedGeneration: refused.operationId,
    runId, candidateHash, contextManifestHash, candidateConfigSha256: attachment.sha256,
    adoptionOperationId: adopted.operationId, adoptionReceiptHash: receiptHash,
    mapRevision: saved.revision, pngFile, pngSha256: pngAttachment.sha256,
    width: image.readUInt32BE(16), height: image.readUInt32BE(20), attachmentsReleased: true,
  })
}

exports.run = async () => {
  try {
    // The pinned editor derives this ID from the server key in its native user profile.
    const serverId = 'mcp.config.usrlocal.storyforge'
    await writeEvidence('host', { version: vscode.version, serverId, configuration: 'User/mcp.json' })
    // Playwright closes the picker only after the editor has discovered that profile entry.
    await vscode.commands.executeCommand('workbench.mcp.listServer')
    await vscode.commands.executeCommand('workbench.mcp.startServer', serverId, { waitForLiveTools: true })
    const { invoke } = await toolsFor('storyforge_project_import_backup')
    const input = { requestKey: 'vscode-native-import-01' }
    const request = await invoke('storyforge_project_import_backup', input)
    await writeEvidence('request', request)
    if (request.state !== 'awaiting_author') throw new Error('The original import did not request StoryForge author confirmation.')
    const inspect = () => invoke('storyforge_operation_get', { operationId: request.operationId })
    const preview = await until(async () => {
      const receipt = await inspect()
      if (receipt.state !== 'awaiting_author') throw new Error('The IDE import advanced before author confirmation.')
      return receipt.result?.sha256 ? receipt : undefined
    }, 'the author-selected backup')
    await writeEvidence('preview', preview)
    const saved = await until(async () => {
      const receipt = await inspect()
      if (receipt.state === 'committed') return receipt
      if (receipt.state === 'awaiting_author' || receipt.state === 'running') return undefined
      throw new Error('Native IDE import finished as ' + receipt.state)
    }, 'the committed StoryForge import')
    await writeEvidence('committed', saved)
    const replay = await invoke('storyforge_project_import_backup', input)
    await writeEvidence('replay', replay)

    const projectServerId = 'mcp.config.usrlocal.storyforge-project'
    await until(() => fs.access(evidencePath('project-configured.json'))
      .then(() => true, error => { if (!missingFile(error)) throw error }), 'the authorized project configuration')
    await vscode.commands.executeCommand('workbench.mcp.listServer')
    await vscode.commands.executeCommand('workbench.mcp.startServer', projectServerId, { waitForLiveTools: true })
    const project = await toolsFor('storyforge_workspace_get')
    const expected = await readEvidence('project-expected-tools')
    assert.ok(Array.isArray(expected) && expected.every(value => typeof value === 'string'))
    const last = expected.at(-1)
    assert.equal(last, 'storyforge_attachment_release')
    assert.ok(typeof last === 'string')
    await until(() => project.listed().has(project.qualifiedName(last)) || undefined, 'the last authorized project tool')
    const actual = project.listed()
    const names = new Set(expected.map(project.qualifiedName))
    assert.equal(names.size, expected.length, 'Two project tools share one IDE identifier')
    const missing = expected.filter(name => !actual.has(project.qualifiedName(name)))
    const extra = [...actual].filter(name => !names.has(name))
    assert.equal(missing.length + extra.length, 0,
      'Unexpected IDE catalogue (missing ' + missing.length + ', extra ' + extra.length + '): '
        + missing.slice(0, 8).join(', ') + ' / ' + extra.slice(0, 8).join(', '))
    const shortened = expected.filter(name => !project.qualifiedName(name).endsWith(name))
    const readCultivation = [
      ['storyforge_work_cultivation_progress_candidate_read', 'candidateHash'],
      ['storyforge_work_cultivation_progress_response_read', 'responseHash'],
    ]
    for (const [tool, hashField] of readCultivation) {
      const result = await project.invoke(tool, {
        requestKey: 'verify-vscode-cultivation-' + hashField, runId: 999_999, expectedLastSequence: 1, [hashField]: 'a'.repeat(64),
      })
      assert.equal(result.state, 'not_available')
    }
    await writeEvidence('project-catalogue', { count: expected.length, last, serverId: projectServerId,
      shortened, deniedMissingCultivationRuns: readCultivation.map(([tool]) => tool) })
    const identity = await project.invoke('storyforge_workspace_get', {})
    await writeEvidence('project-identity', identity)
    const requested = await project.invoke('storyforge_project_export_backup', { requestKey: 'vscode-native-project-backup' })
    assert.equal(requested.state, 'awaiting_author')
    assert.equal(requested.result, undefined)
    await writeEvidence('project-request', requested)
    const exported = await until(async () => {
      const receipt = await project.invoke('storyforge_operation_get', { operationId: requested.operationId })
      if (receipt.state === 'completed') return attachmentReceipt(object(receipt.result).attachment)
      if (receipt.state === 'awaiting_author' || receipt.state === 'running') return undefined
      throw new Error('Native IDE backup finished as ' + receipt.state)
    }, 'the approved workspace backup')
    const backup = object(JSON.parse((await readAndReleaseAttachment(project, exported)).toString('utf8')))
    const { worldExportId, workExportId } = object(backup.ownership)
    const { worlds, works } = backup
    assert.ok(Array.isArray(worlds) && Array.isArray(works))
    await writeEvidence('project-backup', {
      workspaceUid: object(backup.project).workspaceUid,
      worldCode: object(worlds.find(item => object(item)._exportId === worldExportId)).code,
      workTitle: object(works.find(item => object(item)._exportId === workExportId)).title,
      matchedSha256: true, released: true,
    })
    const longform = mapFixture(await readEvidence('project-configured'))
    await verifyMap(project, 'longform', longform)

    const world = mapFixture(await until(() => readEvidence('world-configured'), 'the independently authorized world configuration'))
    await vscode.commands.executeCommand('workbench.mcp.listServer')
    const worldServerId = 'mcp.config.usrlocal.storyforge-world'
    await vscode.commands.executeCommand('workbench.mcp.startServer', worldServerId, { waitForLiveTools: true })
    // Only an independent World can publish tools for sealed world revisions.
    const worldTools = await toolsFor('storyforge_world_revision_list')
    await writeEvidence('world-host', { serverId: worldServerId, marker: 'storyforge_world_revision_list' })
    await verifyMap(worldTools, 'world', world)
  } catch (error) {
    await writeEvidence('error', { message: error instanceof Error ? error.message : String(error),
      tools: vscode.lm.tools.filter(tool => /storyforge/i.test(tool.name)).map(tool => tool.name) })
    throw error
  }
}
