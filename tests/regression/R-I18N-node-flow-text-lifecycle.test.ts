import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { newOverviewNodeFlowTextV1, nodeFlowTextFieldV1, editNodeFlowTextV1 } from '../../src/i18n/node-flow-text'
import { nodeWorkspaceTranslator } from '../../src/i18n/node-workspace-source'
import { useNodeFlowStore } from '../../src/stores/node-flow'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { resolveReadScopeLike, assertRecordInScope } from '../../src/lib/workspace/scope'
import * as scopeApi from '../../src/lib/workspace/scope'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { legacyOverviewFlowText } from '../helpers/node-flow-legacy-text'
import { emptyAuthoringGraph } from '../../src/lib/node-authoring/contracts'

prepareLanguageSwitches(['en', 'fr'])

beforeEach(async () => {
  await db.delete(); await db.open()
  history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('UNEXPECTED_FLOW_TEXT_NETWORK') }))
})
afterEach(async () => { vi.restoreAllMocks(); vi.unstubAllGlobals(); setLang('zh-CN'); history.replaceState(null, '', '/'); await db.delete() })

it.each(SUPPORTED_LOCALES)('%s retains exact header origins, authored edits and owner remapping through real full-project export/import', async locale => {
  const workspace = await seedCurrentWorkspace('Isolated flow header roundtrip'), text = newOverviewNodeFlowTextV1(locale, 1905)
  const id = await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, { ...text, graph: emptyAuthoringGraph() })
  const before = (await db.nodeFlows.get(id))!, encoded = await exportProjectJSON(workspace.scope.projectId)
  const imported = await importProjectJSON(encoded), restored = (await db.nodeFlows.where('projectId').equals(imported).first())!
  const scope = await resolveReadScopeLike(imported)
  expect(await assertRecordInScope(scope, 'nodeFlows', restored, { owner: 'work' })).toBe(true)
  expect(await assertRecordInScope(workspace.scope, 'nodeFlows', restored, { owner: 'work' })).toBe(false)
  expect(restored.systemTextV1).toEqual(before.systemTextV1)
  for (const target of SUPPORTED_LOCALES) for (const field of ['name', 'description'] as const) expect(nodeFlowTextFieldV1(restored, field, target)).toBe(nodeFlowTextFieldV1(before, field, target))
  const author = '作者 {{count}} <b>原文</b> é 😀'
  const edited = editNodeFlowTextV1(before, 'name', author)
  await useNodeFlowStore.getState().saveFlow(edited)
  const raw = (await db.nodeFlows.get(id))!; expect(raw.name).toBe(author); expect(raw.systemTextV1).toEqual(before.systemTextV1)
  expect(fetch).not.toHaveBeenCalled()
})
it('captures default creation language before an owner-read wait and stores external author edits verbatim', async () => {
  const workspace = await seedCurrentWorkspace('Default header capture'), original = scopeApi.resolveScopeLike
  let release!: () => void; const barrier = new Promise<void>(resolve => { release = resolve })
  vi.spyOn(scopeApi, 'resolveScopeLike').mockImplementation(async (...args) => { await barrier; return original(...args) })
  setLang('en'); const creating = useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null)
  setLang('fr'); release()
  const id = await creating, stored = (await db.nodeFlows.get(id))!
  expect(stored.name).toBe(nodeWorkspaceTranslator('en')('untitledFlow'))
  expect(stored.systemTextV1).toBeUndefined()
  expect(nodeFlowTextFieldV1(stored, 'name', 'fr')).toBe(stored.name)
  const author = '作者直接改写'; await useNodeFlowStore.getState().saveFlow({ ...stored, name: author })
  const saved = (await db.nodeFlows.get(id))!; expect(saved.systemTextV1).toBeUndefined()
  expect(nodeFlowTextFieldV1(saved, 'name', 'es')).toBe(author)
})
it('rejects malformed portable origins before leaving any imported project or flow rows', async () => {
  const workspace = await seedCurrentWorkspace('Invalid portable header')
  await useNodeFlowStore.getState().createFlow(workspace.scope.projectId, null, legacyOverviewFlowText('en', 0))
  const data = await exportProjectJSON(workspace.scope.projectId)
  const projects = await db.projects.toArray(), flows = await db.nodeFlows.toArray()
  const invalid = data.nodeFlows[0].systemTextV1!.name as unknown as { locale: string }; invalid.locale = 'unsupported'
  await expect(importProjectJSON(data)).rejects.toThrow('I18N_NODE_FLOW_TEXT_INVALID')
  expect(await db.projects.toArray()).toEqual(projects); expect(await db.nodeFlows.toArray()).toEqual(flows)
})
