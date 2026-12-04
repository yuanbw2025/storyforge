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

exports.run = async () => {
  try {
    // The pinned editor derives this ID from the server key in its native user profile.
    const serverId = 'mcp.config.usrlocal.storyforge'
    await writeEvidence('host', { version: vscode.version, serverId, configuration: 'User/mcp.json' })
    // Playwright closes the picker only after the editor has discovered that profile entry.
    await vscode.commands.executeCommand('workbench.mcp.listServer')
    await vscode.commands.executeCommand('workbench.mcp.startServer', serverId, { waitForLiveTools: true })
    const normalized = value => value.toLowerCase().replace(/[^a-z0-9]/g, '')
    const tool = suffix => until(() => vscode.lm.tools.find(item => normalized(item.name).endsWith(normalized(suffix))), suffix)
    const invoke = async (suffix, input) => {
      const selected = await tool(suffix)
      const invocation = await vscode.lm.invokeTool(selected.name, { input, toolInvocationToken: undefined })
      for (const part of invocation.content) {
        if (!(part instanceof vscode.LanguageModelTextPart)) continue
        try {
          const value = JSON.parse(part.value)
          if (value.state) return value
        } catch { /* Additional IDE presentation text is not the native receipt. */ }
      }
      throw new Error('No structured StoryForge receipt for ' + suffix)
    }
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
  } catch (error) {
    await writeEvidence('error', { message: error instanceof Error ? error.message : String(error),
      tools: vscode.lm.tools.filter(tool => /storyforge/i.test(tool.name)).map(tool => tool.name) })
    throw error
  }
}
