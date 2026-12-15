import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { listMcpTools, MCP_GRANT_SCOPES, type McpGrantScope } from '../../scripts/storyforge-mcp/catalog.mjs'
import AuthorApproval from '../../src/components/settings/mcp-approval/AuthorApproval'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { PRODUCT_CATALOG_V1 } from '../../src/lib/product/product-catalog'
import { McpApplication, type McpApproval } from '../../src/lib/storyforge-mcp/application'
import { createRouteIndex } from '../../src/lib/storyforge-mcp/application/registry'
import { McpAuthorWindow } from '../../src/lib/storyforge-mcp/author-window'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

// The approval form lists document file types. JSON backups never load a PDF worker.
vi.mock('pdfjs-dist/build/pdf.worker.mjs?url', () => ({ default: 'data:application/javascript,' }))

it('binds every public tool exactly once, keeping requests out of the immediate query path', () => {
  const { queries, actions, live } = createRouteIndex()
  const available = new Set<string>()
  const reviewed = new Set<string>()
  for (const scope of MCP_GRANT_SCOPES) {
    for (const product of [undefined, ...PRODUCT_CATALOG_V1.map(entry => entry.id)]) {
      for (const tool of listMcpTools(scope, product, true)) {
        available.add(tool.name)
        if (Array.isArray(tool.inputSchema.required) && tool.inputSchema.required.includes('requestKey')) {
          reviewed.add(tool.name)
        }
      }
    }
  }
  // Operation lookup re-enters dispatch with a scoped operation_get. The dynamic
  // Workshop copy command is internal and must never be listed as a fixed tool.
  const publicRoutes = [...queries.keys(), ...actions.keys(), ...live.keys(), 'storyforge_operation_find']
  expect(publicRoutes.filter(name => name !== 'storyforge_extension_workflow_copy').sort()).toEqual([...available].sort())
  expect([...actions.keys(), ...live.keys()].sort()).toEqual([...reviewed, 'storyforge_extension_workflow_copy'].sort())
})

describe('MCP command routing in isolated author projects', () => {
  const cleanups: (() => void)[] = []
  afterEach(async () => {
    for (const close of cleanups.splice(0)) close()
    vi.restoreAllMocks()
    await db.delete()
  })

  async function connect(capability: McpGrantScope, projectId?: number) {
    const controller = new AbortController()
    const actor = new McpAuthorWindow()
    // No browser Web Locks in this environment. Keep the native database,
    // authority checks, approval and receipt lifecycle active.
    vi.spyOn(actor, 'withSavedAuthorState').mockImplementation(run => run())
    const approvals: McpApproval[] = []
    const failures: string[] = []
    const app = new McpApplication({
      ...await prepareMcpGrant(capability, projectId), expiresAt: null, signal: controller.signal,
    }, actor, rows => approvals.splice(0, approvals.length, ...rows), message => failures.push(message), vi.fn(), { start: vi.fn() })
    cleanups.push(() => { controller.abort(); app.dispose(); actor.close() })
    return { app, approvals, failures, controller }
  }

  it('restores a reviewed backup once and reads its committed operation from a new connection', async () => {
    await db.open()
    const { scope } = await seedCurrentWorkspace('原稿的归属')
    const data = await exportProjectJSON(scope.projectId)
    const { app, approvals, failures } = await connect('project-import')
    const requestKey = crypto.randomUUID()
    const name = 'storyforge_project_import_backup'
    const { operationId, state } = await app.dispatch(name, { requestKey })
    expect(state).toBe('awaiting_author')
    expect(approvals).toHaveLength(1)
    await app.approve(operationId!)
    expect(await db.projects.count()).toBe(1)
    await app.selectImportFile(operationId!, new File([JSON.stringify(data)], 'author.json', { type: 'application/json' }))
    const html = renderToStaticMarkup(createElement(MemoryRouter, null,
      createElement(AuthorApproval, { approval: approvals[0], app, onReview: vi.fn() })))
    expect(html).toContain('author.json')
    expect(await db.projects.count()).toBe(1)
    await app.approve(operationId!)
    expect(failures).toEqual([])
    expect(approvals).toHaveLength(0)
    const copy = (await db.projects.toArray()).find(project => project.id !== scope.projectId)
    expect(copy?.workspaceUid).toBeTruthy()
    const fresh = await connect('project-import')
    const receipt = await fresh.app.dispatch('storyforge_operation_find', { toolName: name, originalRequestKey: requestKey })
    expect(receipt).toMatchObject({ operationId, state: 'committed',
      result: { workspace: { projectId: copy!.id, workspaceUid: copy!.workspaceUid } } })
    expect(await fresh.app.dispatch(name, { requestKey })).toMatchObject({ state: 'committed', operationId })
    expect(await db.projects.count()).toBe(2)
    expect((await fresh.app.dispatch('storyforge_world_map_get', {})).state).toBe('not_available')
  }, 20_000)

  it.each(['independent-work', 'world-engine'] as const)('scopes the native map to %s, rejects stale writes and honors revocation', async purpose => {
    await db.open()
    const { scope } = await seedCurrentWorkspace('地图项目', { purpose })
    const now = Date.now()
    const mapConfigJSON = JSON.stringify({ seed: 'native-map', landRatio: 0.7 })
    const node = { projectId: scope.projectId, worldId: scope.worldId, parentId: null, name: '北港',
      description: '', mapConfigJSON, sortOrder: 0, createdAt: now, updatedAt: now }
    const worldNodeId = await db.worldNodes.add(node)
    const reader = await connect('workspace-read', scope.projectId)
    const read = await reader.app.dispatch('storyforge_world_map_get', { worldNodeId })
    expect(read).toMatchObject({ state: 'available', result: { nodeId: worldNodeId, name: node.name, hasSavedMap: true,
      path: expect.stringMatching(purpose === 'world-engine' ? /^\/world\// : /^\/workspace\//) } })
    const { revision } = read.result as { revision: string }
    const task = await reader.app.dispatch('storyforge_world_map_export_native', {
      worldNodeId, expectedRevision: revision, format: 'json', requestKey: crypto.randomUUID(),
    })
    expect(task.state).toBe('awaiting_author')
    await reader.app.approve(task.operationId!)
    expect(reader.failures).toEqual([])
    const saved = await reader.app.dispatch('storyforge_operation_get', { operationId: task.operationId })
    expect(saved).toMatchObject({ state: 'completed', result: { revision, attachment: { mimeType: 'application/json' } } })
    const { attachment } = saved.result as { attachment: { id: string; size: number } }
    const payload = await reader.app.dispatch('storyforge_attachment_read', {
      attachmentId: attachment.id, offset: 0, length: attachment.size,
    })
    expect(payload).toMatchObject({ state: 'available', result: { data: btoa(mapConfigJSON) } })
    const input = { worldNodeId, mode: 'atlas', expectedRevision: '0'.repeat(64), requestKey: crypto.randomUUID() }
    expect((await reader.app.dispatch('storyforge_world_map_generate', input)).state).toBe('not_available')
    const writer = await connect('workspace-author', scope.projectId)
    expect((await writer.app.dispatch('storyforge_world_map_generate', input)).state).toBe('conflict')
    expect(writer.approvals).toEqual([])
    writer.controller.abort()
    expect((await writer.app.dispatch('storyforge_world_map_get', { worldNodeId })).state).not.toBe('available')
    expect((await db.worldNodes.get(worldNodeId))?.mapConfigJSON).toBe(mapConfigJSON)
  })
})
