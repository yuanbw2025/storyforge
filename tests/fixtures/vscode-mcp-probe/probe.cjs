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
  const timeout = Date.now() + 75_000
  while (Date.now() < timeout) {
    const value = await read()
    if (value !== undefined) return value
    await delay(250)
  }
  throw new Error('VS Code did not observe ' + label)
}

exports.activate = context => {
  context.subscriptions.push(vscode.lm.registerMcpServerDefinitionProvider('storyforge-verification.mcp', {
    async provideMcpServerDefinitions() {
      const configuration = JSON.parse(await fs.readFile(process.env.STORYFORGE_VSCODE_PROBE_CONFIG, 'utf8'))
      const { command, args, env } = configuration.servers.storyforge
      await writeEvidence('discovery', { supplied: true })
      return [new vscode.McpStdioServerDefinition('StoryForge', command, args, env, '1')]
    },
    async resolveMcpServerDefinition(server) {
      await writeEvidence('server', { selected: true })
      return server
    },
  }))
}

exports.run = async () => {
  try {
    const extension = vscode.extensions.getExtension('storyforge-verification.storyforge-mcp-probe')
    await extension.activate()
    await writeEvidence('host', { version: vscode.version, mcpAccess: vscode.workspace.getConfiguration('chat').get('mcp.access'),
      nativePickerAvailable: (await vscode.commands.getCommands()).includes('workbench.mcp.listServer') })
    // The native picker requests providers asynchronously. Wait until the
    // editor has requested this definition before starting the sole server.
    const selection = vscode.commands.executeCommand('workbench.mcp.listServer')
    void Promise.resolve(selection).catch(() => undefined)
    await until(() => fs.stat(path.join(process.env.STORYFORGE_VSCODE_PROBE_DIR, 'discovery.json'))
      .then(() => true, error => { if (error.code !== 'ENOENT') throw error }), 'native server discovery')
    await delay(1000)
    const start = vscode.commands.executeCommand('workbench.mcp.startServer', '*', { waitForLiveTools: true })
    void Promise.resolve(start).catch(error => writeEvidence('start-error', { message: String(error) }))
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
    await writeEvidence('request', request)
    if (request.state !== 'awaiting_author') throw new Error('The original import did not request StoryForge author confirmation.')
    const saved = await until(async () => {
      const receipt = await invoke('storyforge_operation_get', { operationId: request.operationId })
      if (receipt.state === 'committed') return receipt
      if (receipt.state === 'awaiting_author' || receipt.state === 'running') return undefined
      throw new Error('Native IDE import finished as ' + receipt.state)
    }, 'the committed StoryForge import')
    await writeEvidence('committed', saved)
  } catch (error) {
    await writeEvidence('error', { message: error instanceof Error ? error.message : String(error),
      tools: vscode.lm.tools.filter(tool => /storyforge/i.test(tool.name)).map(tool => tool.name) })
    throw error
  }
}
