import { expect, test, type Page } from '@playwright/test'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { createHash } from 'node:crypto'
import { installBrowserServiceCapacityFixtureV1 } from './helpers/browser-ai-config'

interface ToolResponse {
  state: string
  operationId?: string
  result?: Record<string, unknown>
}

async function openHome(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('storyforge_guide_completed', 'e2e')
    localStorage.setItem('sf_lang', 'zh-CN')
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: async (text: string) => { (window as Window & { suiteClipboard?: string }).suiteClipboard = text },
    })
  })
  await page.goto('./home/settings')
  await expect(page.getByRole('region', { name: 'StoryForge MCP' })).toBeVisible({ timeout: 30_000 })
}

async function connect(page: Page, authorization: string) {
  await page.getByRole('button', { name: authorization, exact: true }).click()
  await page.getByRole('button', { name: '复制 MCP JSON', exact: true }).click()
  const config = await page.evaluate(() => {
    const text = (window as Window & { suiteClipboard?: string }).suiteClipboard!
    return JSON.parse(text).mcpServers.storyforge as { command: string; args: string[]; env: Record<string, string> }
  })
  const client = new Client({ name: 'storyforge-e2e', version: '1.0.0' })
  await client.connect(new StdioClientTransport({ ...config, stderr: 'pipe' }))
  return client
}

async function invoke(client: Client, name: string, args: Record<string, unknown> = {}): Promise<ToolResponse> {
  const response = await client.callTool({ name: 'storyforge_' + name, arguments: args })
  return response.structuredContent as unknown as ToolResponse
}

async function waitForOperation(client: Client, operationId: string, state: string) {
  let result: ToolResponse | undefined
  await expect.poll(async () => {
    result = await invoke(client, 'operation_get', { operationId })
    return result.state
  }, { timeout: 30_000 }).toBe(state)
  return result!
}

async function createFixture(page: Page, purpose: 'independent-work' | 'world-engine', title: string) {
  return page.evaluate(async ({ purpose, title }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { useWorldNodeStore } = await load<typeof import('../../src/stores/world-node')>('/storyforge/src/stores/world-node.ts')
    const { exportProjectJSON } = await load<typeof import('../../src/lib/export/json-export')>('/storyforge/src/lib/export/json-export.ts')
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { scope } = await createWorkspace({
      name: title, description: '', genres: ['fantasy'], status: 'drafting', targetWordCount: 10_000,
    }, { purpose, kind: 'novel', novelProfile: 'long' })
    await useWorldNodeStore.getState().ensureRootWorld(scope)
    const root = await db.worldNodes.where('projectId').equals(scope.projectId).first()
    if (root?.id == null) throw Error('Native world map fixture did not create its root.')
    return { projectId: scope.projectId, worldNodeId: root.id, nodeName: root.name, backup: await exportProjectJSON(scope.projectId) }
  }, { purpose, title })
}

test('MCP imports a user-selected native backup once and recovers its real workspace after reload', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const source = await createFixture(page, 'independent-work', '保留的原始手稿')
  const backup = Buffer.from(JSON.stringify(source.backup))
  let client = await connect(page, '授权导入新工作区')
  try {
    const { tools } = await client.listTools()
    expect(tools.map(tool => tool.name)).toEqual([
      'storyforge_project_import_backup', 'storyforge_operation_get', 'storyforge_operation_cancel',
    ])
    const requestKey = 'mcp-import-fixture-1'
    const started = await invoke(client, 'project_import_backup', { requestKey })
    expect(started.state).toBe('awaiting_author')
    const operationId = started.operationId!
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const input = dialog.getByLabel('选择 MCP 导入备份')
    await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"project":{}}') })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(dialog.getByRole('button', { name: '确认导入', exact: true })).toBeDisabled()
    await input.setInputFiles({ name: 'storyforge-backup.json', mimeType: 'application/json', buffer: backup })
    await expect(dialog.getByText('storyforge-backup.json', { exact: true })).toBeVisible()
    const preview = await invoke(client, 'operation_get', { operationId })
    expect(preview.result?.sha256).toBe(createHash('sha256').update(backup).digest('hex'))
    expect(await invoke(client, 'project_import_backup', { requestKey })).toMatchObject({ state: 'awaiting_author', operationId })
    await dialog.getByRole('button', { name: '确认导入', exact: true }).click()
    const finalized = await waitForOperation(client, operationId, 'committed')
    const imported = finalized.result?.workspace as { projectId: number; work: { title: string } }
    expect(imported.projectId).not.toBe(source.projectId)
    expect(imported.work.title).toBe('保留的原始手稿')
    expect(await invoke(client, 'project_import_backup', { requestKey })).toMatchObject({ state: 'committed', operationId })
    const count = () => page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.projects.count()
    })
    expect(await count()).toBe(2)
    await client.close()
    await page.reload()
    client = await connect(page, '授权导入新工作区')
    expect(await invoke(client, 'operation_get', { operationId })).toMatchObject({ state: 'committed', result: { workspace: imported } })
    expect(await count()).toBe(2)
    await page.getByRole('button', { name: '撤销连接', exact: true }).click()
    await expect.poll(async () => (await invoke(client, 'operation_get', { operationId })).state).toBe('application_unavailable')
  } finally {
    await client.close()
  }
})

for (const purpose of ['independent-work', 'world-engine'] as const) {
  test('MCP uses native map candidate, adoption and PNG for ' + purpose, async ({ page }) => {
    test.setTimeout(150_000)
    await page.addInitScript(() => {
      localStorage.setItem('storyforge-ai-config', JSON.stringify({
        provider: 'ollama', apiKey: '', model: 'storyforge-mcp-map-e2e',
        baseUrl: 'http://localhost:1234/v1', temperature: 0, maxTokens: 0,
      }))
    })
    await installBrowserServiceCapacityFixtureV1(page, {
      provider: 'ollama', baseUrl: 'http://localhost:1234/v1', model: 'storyforge-mcp-map-e2e',
    }, 64000)
    let modelCalls = 0
    let nodeName = ''
    await page.route('http://localhost:1234/v1/chat/completions', async route => {
      modelCalls++
      const content = JSON.stringify({
        seed: 'storyforge-mcp-native-map', mapName: nodeName, pointCount: 5000,
        landRatio: 0.68, continentCount: 1, stateCount: 2, burgDensity: 0.2,
        temperatureShift: 0, precipitationFactor: 1, heightmapTemplate: 'pangea', namingStyle: 'chinese',
        stateNames: ['起风之陆', '冷潮之陆'], burgNames: ['灯塔港', '听海城'], riverNames: ['溯湾河'],
        spatialEntities: [], spatialRelations: [],
      })
      await route.fulfill({ json: {
        choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 },
      } })
    })
    await openHome(page)
    const source = await createFixture(page, purpose, '原生地图 ' + purpose)
    nodeName = source.nodeName
    const other = await createFixture(page, purpose, '不得读取的世界')
    await page.goto('./home/settings?project=' + source.projectId)
    const client = await connect(page, '授权操作当前工作区')
    try {
      const tools = await client.listTools()
      expect(tools.tools.some(tool => tool.name === 'storyforge_attachment_read')).toBe(true)
      const workspace = await invoke(client, 'workspace_get')
      expect(workspace.result).toMatchObject({ projectId: source.projectId, purpose })
      const nodes = await invoke(client, 'world_map_get')
      const [{ id: worldNodeId }] = nodes.result?.nodes as { id: number }[]
      expect(other.worldNodeId).not.toBe(worldNodeId)
      expect((await invoke(client, 'world_map_get', { worldNodeId: other.worldNodeId })).state).toBe('not_available')
      const view = await invoke(client, 'world_map_get', { worldNodeId })
      const args = { worldNodeId, mode: 'voronoi', expectedRevision: view.result?.revision, requestKey: 'generate-native-map' }
      const generation = await invoke(client, 'world_map_generate', args)
      expect(generation.state).toBe('awaiting_author')
      expect(modelCalls).toBe(0)
      const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
      await expect(dialog.getByText(/storyforge-mcp-map-e2e/)).toBeVisible()
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const candidate = await waitForOperation(client, generation.operationId!, 'candidate_ready')
      expect(candidate.result?.contextManifestHash).toMatch(/^[0-9a-f]{64}$/)
      expect((await invoke(client, 'world_map_generate', args)).operationId).toBe(generation.operationId)
      expect((await invoke(client, 'world_map_generate', { ...args, mode: 'atlas' })).state).toBe('conflict')
      expect(modelCalls).toBe(1)
      const persisted = await invoke(client, 'world_map_get', { worldNodeId })
      expect(persisted.result).toMatchObject({ hasSavedMap: false, candidate: { candidateHash: candidate.result?.candidateHash } })
      const adopt = await invoke(client, 'world_map_adopt', {
        worldNodeId, runId: candidate.result?.runId, candidateHash: candidate.result?.candidateHash, requestKey: 'confirm-native-map',
      })
      await dialog.getByRole('button', { name: '打开地图查看', exact: true }).click()
      await expect(page.getByText('地图候选尚未写入', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: '查看 MCP 请求', exact: true }).click()
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const adopted = await waitForOperation(client, adopt.operationId!, 'committed')
      expect(adopted.result?.receiptHash).toMatch(/^[0-9a-f]{64}$/)
      const saved = await invoke(client, 'world_map_get', { worldNodeId })
      expect(saved.result).toMatchObject({ hasSavedMap: true, candidate: null })
      await expect(page.getByRole('button', { name: 'AI 重新生成', exact: true })).toBeVisible()
      const request = await invoke(client, 'world_map_export_native', {
        worldNodeId, expectedRevision: saved.result?.revision, requestKey: 'export-native-map', format: 'png',
      })
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const exported = await waitForOperation(client, request.operationId!, 'completed')
      const attachment = exported.result?.attachment as { id: string; sha256: string; mimeType: string; size: number }
      expect(attachment.mimeType).toBe('image/png')
      const chunks: Buffer[] = []
      let offset: number | null = 0
      while (offset != null) {
        const part = await invoke(client, 'attachment_read', { attachmentId: attachment.id, offset, length: 49_152 })
        chunks.push(Buffer.from(part.result?.data as string, 'base64'))
        offset = part.result?.nextOffset as number | null
      }
      const png = Buffer.concat(chunks)
      expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
      expect(png.length).toBe(attachment.size)
      expect(createHash('sha256').update(png).digest('hex')).toBe(attachment.sha256)
    } finally {
      await client.close()
    }
  })
}
