/* global Buffer, exports, process, require */
/* eslint-disable @typescript-eslint/no-require-imports -- VS Code loads its extension test runner as CommonJS. */
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const vscode = require('vscode')

async function writeEvidence(name, value) {
  const filename = path.join(process.env.STORYFORGE_VSCODE_PROBE_DIR, name + '.json')
  await fs.writeFile(filename + '.tmp', JSON.stringify(value))
  await fs.rename(filename + '.tmp', filename)
}

async function readEvidence(name) {
  const filename = path.join(process.env.STORYFORGE_VSCODE_PROBE_DIR, name + '.json')
  try { return JSON.parse(await fs.readFile(filename, 'utf8')) }
  catch (error) { if (error.code !== 'ENOENT') throw error }
}

async function until(read, label) {
  const timeout = Date.now() + 40_000
  while (Date.now() < timeout) {
    const value = await read()
    if (value !== undefined) return value
    await delay(250)
  }
  throw new Error('VS Code did not observe ' + label)
}

async function toolsFor(marker) {
  const selected = await until(() => vscode.lm.tools.find(item => item.name.endsWith(marker)), marker)
  const prefix = selected.name.slice(0, -marker.length)
  // The pinned VS Code tool host caps the server-qualified identifier at 64 characters.
  const qualifiedName = name => (prefix + name).slice(0, 64)
  const listed = () => new Set(vscode.lm.tools.map(tool => tool.name).filter(name => name.startsWith(prefix)))
  return { qualifiedName, listed, async invoke(name, input) {
    const actualName = qualifiedName(name)
    await until(() => listed().has(actualName) || undefined, name)
    const invocation = await vscode.lm.invokeTool(actualName, { input, toolInvocationToken: undefined })
    for (const part of invocation.content) {
      if (!(part instanceof vscode.LanguageModelTextPart)) continue
      try {
        const value = JSON.parse(part.value)
        if (value.state) return value
      } catch { /* Additional IDE presentation text is not the native receipt. */ }
    }
    throw new Error('No structured StoryForge receipt for ' + name)
  } }
}

async function readAndReleaseAttachment(project, attachment) {
  const parts = []
  let offset = 0
  do {
    const chunk = await project.invoke('storyforge_attachment_read', { attachmentId: attachment.id, offset, length: 49_152 })
    assert.equal(chunk.state, 'available')
    const bytes = Buffer.from(chunk.result.data, 'base64')
    parts.push(bytes)
    assert.equal(chunk.result.nextOffset, offset + bytes.length < attachment.size ? offset + bytes.length : null)
    offset = chunk.result.nextOffset
  } while (offset !== null)
  const content = Buffer.concat(parts)
  assert.equal(content.length, attachment.size)
  assert.equal(createHash('sha256').update(content).digest('hex'), attachment.sha256)
  const released = await project.invoke('storyforge_attachment_release', { attachmentId: attachment.id })
  assert.equal(released.state, 'completed')
  assert.equal(released.result.released, true)
  return content
}

async function confirm(project, evidence, tool, args, expected) {
  const pending = await project.invoke(tool, args)
  assert.equal(pending.state, 'awaiting_author', pending.message)
  assert.match(pending.operationId, /^op_/)
  await writeEvidence(evidence + '-request', pending)
  const settled = await until(async () => {
    const receipt = await project.invoke('storyforge_operation_get', { operationId: pending.operationId })
    if (receipt.state === 'awaiting_author' || receipt.state === 'running') return undefined
    assert.equal(receipt.state, expected, evidence + ': ' + (receipt.message ?? ''))
    assert.equal(receipt.operationId, pending.operationId)
    return receipt
  }, evidence)
  await writeEvidence(evidence + '-settled', settled)
  return settled
}

async function verifyMap(project, name, fixture) {
  const { worldNodeId, otherWorldNodeId } = fixture
  const identity = await project.invoke('storyforge_workspace_get', {})
  assert.equal(identity.state, 'available')
  assert.equal(identity.result.projectId, fixture.projectId)
  assert.equal(identity.result.workspaceUid, fixture.workspaceUid)
  assert.equal(identity.result.purpose, fixture.purpose)
  assert.equal(identity.result.world.code, fixture.worldCode)
  assert.equal((await project.invoke('storyforge_world_map_get', { worldNodeId: otherWorldNodeId })).state, 'not_available')
  const geography = await project.invoke('storyforge_geography_get', {})
  assert.equal(geography.state, 'available')
  const geographyInput = {
    expectedRevision: geography.result.expectedRevision,
    change: { action: 'overview', overview: fixture.overview },
  }
  if (name === 'world') {
    const overlap = { requestKey: 'world-map-geography-with-another-open-window', ...geographyInput }
    const refused = await confirm(project, 'world-overlap', 'storyforge_geography_change', overlap, 'conflict')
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
  assert.equal(before.result.nodeId, worldNodeId)
  assert.equal(before.result.hasSavedMap, false)
  assert.equal(before.result.candidate, null)
  const generate = { worldNodeId, mode: 'voronoi', expectedRevision: before.result.revision }
  const refusedRequest = { ...generate, requestKey: name + '-refuse-map-generation' }
  const refused = await confirm(project, name + '-refuse', 'storyforge_world_map_generate', refusedRequest, 'cancelled')
  assert.deepEqual(await project.invoke('storyforge_world_map_generate', refusedRequest), refused)
  assert.deepEqual(await currentMap(), before)

  const generated = await confirm(project, name + '-generate', 'storyforge_world_map_generate', {
    ...generate, requestKey: name + '-generate-map',
  }, 'candidate_ready')
  const { runId, candidateHash, contextManifestHash } = generated.result
  assert.ok(Number.isSafeInteger(runId) && runId > 0)
  assert.match(contextManifestHash, /^[a-f0-9]{64}$/)
  assert.match(candidateHash, /^[a-f0-9]{64}$/)
  const pending = await currentMap()
  assert.equal(pending.result.hasSavedMap, false)
  assert.equal(pending.result.candidate.candidateHash, candidateHash)
  assert.equal(pending.result.candidate.runId, runId)
  assert.equal(pending.result.revision, before.result.revision)
  const candidateTarget = { worldNodeId, runId, candidateHash }
  const candidate = await confirm(project, name + '-candidate', 'storyforge_world_map_candidate_read', {
    requestKey: name + '-read-map-candidate', ...candidateTarget, format: 'json',
  }, 'completed')
  const candidateConfig = await readAndReleaseAttachment(project, candidate.result.attachment)
  assert.equal(candidate.result.mapConfigHash, candidate.result.attachment.sha256)
  assert.equal(candidate.result.contextManifestHash, contextManifestHash)
  assert.equal(JSON.parse(candidateConfig.toString('utf8')).seed, fixture.seed)

  const adopt = { requestKey: name + '-adopt-map', ...candidateTarget }
  const adopted = await confirm(project, name + '-adopt', 'storyforge_world_map_adopt', adopt, 'committed')
  assert.match(adopted.result.receiptHash, /^[a-f0-9]{64}$/)
  assert.deepEqual(await project.invoke('storyforge_world_map_adopt', adopt), adopted)
  const saved = await currentMap()
  assert.equal(saved.result.hasSavedMap, true)
  assert.equal(saved.result.candidate, null)
  assert.notEqual(saved.result.revision, before.result.revision)
  const visible = await until(async () => {
    const result = await project.invoke('storyforge_world_map_view_status', {})
    if (result.state !== 'available' || result.result?.render?.ready !== true) return undefined
    assert.equal(result.result.worldNodeId, worldNodeId)
    assert.equal(result.result.mapRevision, saved.result.revision)
    return result.result
  }, name + ' native map render')
  const png = await confirm(project, name + '-png', 'storyforge_world_map_view_export_png', {
    requestKey: name + '-export-map', worldNodeId, expectedExportRevision: visible.exportRevision,
  }, 'completed')
  assert.equal(png.result.attachment.mimeType, 'image/png')
  assert.equal(png.result.view.mapRevision, saved.result.revision)
  const image = await readAndReleaseAttachment(project, png.result.attachment)
  assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  const pngFile = name + '-map.png'
  await fs.writeFile(path.join(process.env.STORYFORGE_VSCODE_PROBE_DIR, pngFile), image)
  await writeEvidence(name + '-map', {
    identity: { projectId: identity.result.projectId, workspaceUid: identity.result.workspaceUid,
      worldCode: identity.result.world.code, purpose: identity.result.purpose },
    worldNodeId, otherWorldNodeId, rejectedOtherWorld: true, rejectedGeneration: refused.operationId,
    runId, candidateHash, contextManifestHash, candidateConfigSha256: candidate.result.attachment.sha256,
    adoptionOperationId: adopted.operationId, adoptionReceiptHash: adopted.result.receiptHash,
    mapRevision: saved.result.revision, pngFile, pngSha256: png.result.attachment.sha256,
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
    await until(() => fs.access(path.join(process.env.STORYFORGE_VSCODE_PROBE_DIR, 'project-configured.json'))
      .then(() => true, error => { if (error.code !== 'ENOENT') throw error }), 'the authorized project configuration')
    await vscode.commands.executeCommand('workbench.mcp.listServer')
    await vscode.commands.executeCommand('workbench.mcp.startServer', projectServerId, { waitForLiveTools: true })
    const project = await toolsFor('storyforge_workspace_get')
    const expected = JSON.parse(await fs.readFile(path.join(process.env.STORYFORGE_VSCODE_PROBE_DIR, 'project-expected-tools.json'), 'utf8'))
    assert.equal(expected.at(-1), 'storyforge_attachment_release')
    const lastQualified = project.qualifiedName(expected.at(-1))
    await until(() => project.listed().has(lastQualified) || undefined, 'the last authorized project tool')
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
    await writeEvidence('project-catalogue', { count: expected.length, last: expected.at(-1), serverId: projectServerId,
      shortened, deniedMissingCultivationRuns: readCultivation.map(([tool]) => tool) })
    const identity = await project.invoke('storyforge_workspace_get', {})
    await writeEvidence('project-identity', identity)
    const requested = await project.invoke('storyforge_project_export_backup', { requestKey: 'vscode-native-project-backup' })
    assert.equal(requested.state, 'awaiting_author')
    assert.equal(requested.result, undefined)
    await writeEvidence('project-request', requested)
    const exported = await until(async () => {
      const receipt = await project.invoke('storyforge_operation_get', { operationId: requested.operationId })
      if (receipt.state === 'completed') return receipt.result.attachment
      if (receipt.state === 'awaiting_author' || receipt.state === 'running') return undefined
      throw new Error('Native IDE backup finished as ' + receipt.state)
    }, 'the approved workspace backup')
    const backup = JSON.parse((await readAndReleaseAttachment(project, exported)).toString('utf8'))
    await writeEvidence('project-backup', {
      workspaceUid: backup.project.workspaceUid,
      worldCode: backup.worlds.find(item => item._exportId === backup.ownership.worldExportId).code,
      workTitle: backup.works.find(item => item._exportId === backup.ownership.workExportId).title,
      matchedSha256: true, released: true,
    })
    const longform = await readEvidence('project-configured')
    await verifyMap(project, 'longform', longform)

    const world = await until(() => readEvidence('world-configured'), 'the independently authorized world configuration')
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
