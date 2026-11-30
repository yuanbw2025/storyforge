import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { buildOfficialAuthoringTemplate } from '../../src/lib/node-authoring/templates'
import { parseAuthoringGraph } from '../../src/lib/node-authoring/graph-codec'
import { authoringNodeTitleV1, authoringNodeRequestV1 } from '../../src/i18n/node-defaults'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { resolveReadScopeLike, assertRecordInScope } from '../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

beforeEach(async () => {
  await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('UNEXPECTED_NETWORK_IN_DEFAULT_ROUNDTRIP') }))
})
afterEach(async () => { vi.unstubAllGlobals(); await db.delete() })
it.each(SUPPORTED_LOCALES)('%s preserves exact system provenance and author text through the real project export/import lifecycle with a new owner', async locale => {
  const workspace = await seedCurrentWorkspace('Isolated default-text roundtrip')
  const graph = buildOfficialAuthoringTemplate('long-novel', { locale }), author = '作者原文 {{x}} <b>原字</b> é 😀'
  graph.nodes[0].title = author; delete graph.nodes[0].systemTextV1?.title
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, { name: author, graph })
  const original = (await db.nodeFlows.get(id))!
  const imported = await importProjectJSON(await exportProjectJSON(workspace.scope.projectId))
  expect(imported).not.toBe(workspace.scope.projectId)
  const restored = (await db.nodeFlows.where('projectId').equals(imported).first())!
  const restoredScope = await resolveReadScopeLike(imported)
  expect(restoredScope.workId).not.toBe(workspace.scope.workId)
  expect(await assertRecordInScope(restoredScope, 'nodeFlows', restored, { owner: 'work' })).toBe(true)
  expect(await assertRecordInScope(workspace.scope, 'nodeFlows', restored, { owner: 'work' })).toBe(false)
  expect(restored.name).toBe(author)
  const decoded = parseAuthoringGraph(restored.graphJson)
  expect(decoded).toEqual(graph)
  for (const target of SUPPORTED_LOCALES) {
    expect(authoringNodeTitleV1(decoded.nodes[0], target)).toBe(author)
    for (const [index, node] of decoded.nodes.entries()) {
      expect(authoringNodeTitleV1(node, target)).toBe(authoringNodeTitleV1(graph.nodes[index], target))
      expect(authoringNodeRequestV1(node, target)).toBe(authoringNodeRequestV1(graph.nodes[index], target))
    }
  }
  expect(await db.nodeFlows.get(id)).toEqual(original)
  expect(fetch).not.toHaveBeenCalled()
})
