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

async function until(read, label) {
  const timeout = Date.now() + 40_000
  while (Date.now() < timeout) {
    const value = await read()
    if (value !== undefined) return value
    await delay(250)
  }
  throw new Error('VS Code did not observe ' + label)
}

const normalized = value => value.toLowerCase().replace(/[^a-z0-9]/g, '')

async function toolsFor(marker) {
  const suffix = normalized(marker)
  const selected = await until(() => vscode.lm.tools.find(item => normalized(item.name).endsWith(suffix)), marker)
  const prefix = normalized(selected.name).slice(0, -suffix.length)
  const named = () => new Map(vscode.lm.tools.flatMap(tool => {
    const name = normalized(tool.name)
    return name.startsWith(prefix) ? [[name.slice(prefix.length), tool.name]] : []
  }))
  return { named, async invoke(name, input) {
    const actualName = await until(() => named().get(normalized(name)), name)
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

async function readProjectBackup(project, attachment) {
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
  return JSON.parse(content.toString('utf8'))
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
    await until(() => project.named().has(normalized(expected.at(-1))) || undefined, 'the last authorized project tool')
    const actual = project.named()
    const names = new Set(expected.map(normalized))
    const missing = expected.filter(name => !actual.has(normalized(name)))
    const extra = [...actual.keys()].filter(name => !names.has(name))
    assert.equal(missing.length + extra.length, 0,
      'Unexpected IDE catalogue (missing ' + missing.length + ', extra ' + extra.length + '): '
        + missing.slice(0, 8).join(', ') + ' / ' + extra.slice(0, 8).join(', '))
    await writeEvidence('project-catalogue', { count: expected.length, last: expected.at(-1), serverId: projectServerId })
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
    const backup = await readProjectBackup(project, exported)
    const released = await project.invoke('storyforge_attachment_release', { attachmentId: exported.id })
    assert.equal(released.state, 'completed')
    assert.equal(released.result.released, true)
    await writeEvidence('project-backup', {
      workspaceUid: backup.project.workspaceUid,
      worldCode: backup.worlds.find(item => item._exportId === backup.ownership.worldExportId).code,
      workTitle: backup.works.find(item => item._exportId === backup.ownership.workExportId).title,
      matchedSha256: true, released: true,
    })
  } catch (error) {
    await writeEvidence('error', { message: error instanceof Error ? error.message : String(error),
      tools: vscode.lm.tools.filter(tool => /storyforge/i.test(tool.name)).map(tool => tool.name) })
    throw error
  }
}
