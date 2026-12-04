const fs = require('node:fs/promises')
const path = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const vscode = require('vscode')

async function until(read, label) {
  const timeout = Date.now() + 75_000
  while (Date.now() < timeout) {
    const value = await read()
    if (value !== undefined) return value
    await delay(250)
  }
  throw new Error('VS Code did not observe ' + label)
}

exports.run = async () => {
  const evidence = process.env.STORYFORGE_VSCODE_PROBE_DIR
  const write = async (name, value) => {
    const filename = path.join(evidence, name + '.json')
    await fs.writeFile(filename + '.tmp', JSON.stringify(value))
    await fs.rename(filename + '.tmp', filename)
  }
  try {
    await write('host', { version: vscode.version })
    // Let the isolated editor start this single server from its normal picker.
    const selection = vscode.commands.executeCommand('workbench.mcp.listServer')
    void Promise.resolve(selection).catch(() => undefined)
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
    const request = await invoke('storyforge_project_import_backup', { requestKey: 'vscode-native-import-01' })
    await write('request', request)
    if (request.state !== 'awaiting_author') throw new Error('The original import did not request StoryForge author confirmation.')
    const saved = await until(async () => {
      const receipt = await invoke('storyforge_operation_get', { operationId: request.operationId })
      if (receipt.state === 'committed') return receipt
      if (receipt.state === 'awaiting_author' || receipt.state === 'running') return undefined
      throw new Error('Native IDE import finished as ' + receipt.state)
    }, 'the committed StoryForge import')
    await write('committed', saved)
  } catch (error) {
    await write('error', { message: error instanceof Error ? error.message : String(error),
      tools: vscode.lm.tools.filter(tool => /storyforge/i.test(tool.name)).map(tool => tool.name) })
    throw error
  }
}
