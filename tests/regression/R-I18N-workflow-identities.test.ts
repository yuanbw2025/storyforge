import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SYSTEM_WORKFLOW_SEEDS } from '../../src/lib/ai/workflow-seeds'
import { builtinWorkflowContentSignature } from '../../src/lib/ai/builtin-workflow-signature'
import { builtinWorkflowContentHash } from '../../src/lib/ai/builtin-workflow-content'
import { useWorkflowStore } from '../../src/stores/workflow'
import { changeLanguage, setLang, translate } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { createBuiltinWorkflowLocalizer, prepareBuiltinWorkflowLocale, resolveBuiltinWorkflow, WorkflowTranslationError } from '../../src/i18n/builtin-workflows'
import { parseImportedWorkflows, serializeWorkflows } from '../../src/lib/workflow/import-export'
import { assertWorkflowTranslation, parseWorkflowResource } from '../../src/i18n/workflow-contract.mjs'
import catalog from '../../src/i18n/workflows/catalog.json'
import en from '../../src/i18n/workflows/en.json'
import fr from '../../src/i18n/workflows/fr.json'
import type { PromptWorkflow } from '../../src/lib/types/workflow'

function legacy(index = 0): PromptWorkflow {
  const { assetId: _drop, ...seed } = structuredClone(SYSTEM_WORKFLOW_SEEDS[index]!)
  void _drop
  const ids = new Map(seed.steps.map((step, index) => [step.stepId, `old-random-${index}`]))
  seed.steps = seed.steps.map(step => ({ ...step, stepId: ids.get(step.stepId)! }))
  seed.graph.nodes = seed.graph.nodes.map((node, index) => ({ ...node, stepId: ids.get(node.stepId)!, x: index * 313 + 17, y: 81 }))
  seed.graph.edges = seed.graph.edges.map((edge, index) => ({ ...edge, edgeId: `old-edge-${index}`, sourceStepId: ids.get(edge.sourceStepId)!, targetStepId: ids.get(edge.targetStepId)! }))
  seed.graph.viewport = { x: 42, y: 35, zoom: 1.2 }
  return { ...seed, createdAt: 7, updatedAt: 11 }
}

beforeEach(async () => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1')
  setLang('zh-CN')
  await db.delete(); await db.open()
  useWorkflowStore.setState({ workflows: [], loaded: false, initializationIssue: null })
})
afterEach(async () => {
  db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it('allocates three explicit built-ins with stable step IDs and shares concurrent initialization', async () => {
  const first = useWorkflowStore.getState().init(), second = useWorkflowStore.getState().init()
  expect(first).toBe(second)
  await Promise.all([first, second])
  expect(await db.promptWorkflows.count()).toBe(3)
  expect(useWorkflowStore.getState().workflows.map(row => row.assetId)).toEqual(['WF-QUICKSTART', 'WF-CHAPTER', 'WF-FORESHADOW'])
  expect(new Set(SYSTEM_WORKFLOW_SEEDS.flatMap(seed => seed.steps.map(step => step.stepId))).size).toBe(11)
  const before = await db.promptWorkflows.toArray()
  useWorkflowStore.setState({ loaded: false })
  await useWorkflowStore.getState().init()
  expect(await db.promptWorkflows.toArray()).toEqual(before)
})

it('backfills identity only while preserving random IDs, edges, author layout and original timestamps', async () => {
  const original = legacy(); original.id = await db.promptWorkflows.add(original) as number
  await useWorkflowStore.getState().init()
  expect(await db.promptWorkflows.get(original.id)).toEqual({ ...original, assetId: 'WF-QUICKSTART' })
  expect(builtinWorkflowContentSignature(original)).toBe(builtinWorkflowContentSignature(SYSTEM_WORKFLOW_SEEDS[0]!))
  expect(await db.promptWorkflows.count()).toBe(3)
})

it('preserves edited system bodies, unknown rows and user identity provenance without refreshing them', async () => {
  const edited = legacy(); edited.description = '作者原说明'; edited.steps[0]!.userHint = '作者原指令 {{custom}}'
  const unknown = { ...legacy(1), name: '历史独立流程', description: '未知历史原文' }
  const user = { ...legacy(2), scope: 'user' as const, assetId: 'WF-FORESHADOW' }
  for (const row of [edited, unknown, user]) row.id = await db.promptWorkflows.add(row) as number
  await useWorkflowStore.getState().init()
  expect(await db.promptWorkflows.get(edited.id!)).toEqual({ ...edited, assetId: 'WF-QUICKSTART' })
  expect(await db.promptWorkflows.get(unknown.id!)).toEqual(unknown)
  expect(await db.promptWorkflows.get(user.id!)).toEqual(user)
  await prepareBuiltinWorkflowLocale('en')
  for (const row of [edited, unknown, user]) expect(resolveBuiltinWorkflow(row, 'en')).toBe(row)
})

it('materializes only a proven pre-graph stock topology using the original step IDs', async () => {
  const original = legacy()
  Reflect.deleteProperty(original, 'graph')
  original.id = await db.promptWorkflows.add(original) as number
  const authored = legacy(1)
  Reflect.deleteProperty(authored, 'graph')
  authored.steps[0]!.userHint = '不可推断的作者旧指令'
  authored.id = await db.promptWorkflows.add(authored) as number
  await useWorkflowStore.getState().init()
  const stored = (await db.promptWorkflows.get(original.id))!
  expect(stored.steps).toEqual(original.steps)
  expect(stored).toMatchObject({ id: original.id, createdAt: 7, updatedAt: 11, assetId: 'WF-QUICKSTART' })
  expect(stored.graph.nodes.map(node => node.stepId)).toEqual(original.steps.map(step => step.stepId))
  expect(stored.graph.edges.map(edge => edge.targetVariable)).toEqual(['storyCore', 'worldContext', 'characters', 'chapterSummary'])
  expect(await db.promptWorkflows.get(authored.id)).toEqual({ ...authored, assetId: 'WF-CHAPTER' })
  await prepareBuiltinWorkflowLocale('en')
  expect(resolveBuiltinWorkflow(stored, 'en').name).toBe(en.entries['WF-QUICKSTART'].name)
  expect(resolveBuiltinWorkflow(authored, 'en')).toBe(authored)
})

it('rejects ambiguous old or explicit identities before any write and supports retry after explicit recovery', async () => {
  const first = legacy(), duplicate = { ...legacy(), description: '另一份不能覆盖的原稿' }
  first.id = await db.promptWorkflows.add(first) as number; duplicate.id = await db.promptWorkflows.add(duplicate) as number
  const before = await db.promptWorkflows.toArray()
  await expect(useWorkflowStore.getState().init()).rejects.toThrow(translate('zh-CN', 'workflowLibrary.identityConflict'))
  expect(await db.promptWorkflows.toArray()).toEqual(before)
  expect(useWorkflowStore.getState()).toMatchObject({ loaded: false, initializationIssue: 'identityConflict', workflows: before })
  await db.promptWorkflows.delete(duplicate.id)
  await useWorkflowStore.getState().init()
  expect(useWorkflowStore.getState()).toMatchObject({ loaded: true, initializationIssue: null })
  expect(await db.promptWorkflows.get(first.id)).toEqual({ ...first, assetId: 'WF-QUICKSTART' })
})

it('rolls back native seeding failures as a whole and retries without duplicate allocations', async () => {
  const fail = (_key: unknown, row: PromptWorkflow) => { if (row.assetId === 'WF-CHAPTER') throw new Error('synthetic native workflow failure') }
  db.promptWorkflows.hook('creating', fail)
  try {
    await expect(useWorkflowStore.getState().init()).rejects.toThrow(translate('zh-CN', 'workflowLibrary.initializationFailed'))
    expect(await db.promptWorkflows.count()).toBe(0)
    expect(useWorkflowStore.getState().loaded).toBe(false)
  } finally { db.promptWorkflows.hook('creating').unsubscribe(fail) }
  await useWorkflowStore.getState().init()
  expect(await db.promptWorkflows.count()).toBe(3)
})

it('indexes the latest native write transaction after an earlier connection operation', async () => {
  const original = legacy()
  const earlier = db.transaction('rw', db.promptWorkflows, async () => { original.id = await db.promptWorkflows.add(original) as number })
  const init = useWorkflowStore.getState().init()
  await Promise.all([earlier, init])
  expect(await db.promptWorkflows.count()).toBe(3)
  expect(await db.promptWorkflows.get(original.id!)).toEqual({ ...original, assetId: 'WF-QUICKSTART' })
})

it.each(SUPPORTED_LOCALES)('resolves %s built-in text without modifying source rows or execution controls', async locale => {
  await changeLanguage(locale)
  for (const [index, seed] of SYSTEM_WORKFLOW_SEEDS.entries()) {
    const original = legacy(index)
    const before = structuredClone(original)
    const view = resolveBuiltinWorkflow(original, locale)
    expect(original).toEqual(before)
    expect(view.graph).toEqual(original.graph)
    expect(view.steps.map(({ label: _label, userHint: _hint, ...step }) => { void _label; void _hint; return step })).toEqual(original.steps.map(({ label: _label, userHint: _hint, ...step }) => { void _label; void _hint; return step }))
    if (locale === 'zh-CN') expect(view).toBe(original)
    else {
      expect([view.name, view.description, ...view.steps.flatMap(step => [step.label, step.userHint ?? ''])].join('\n')).not.toMatch(/\p{Script=Han}/u)
      expect(view.name).not.toBe(seed.name)
      view.graph.nodes[0]!.x = -9; view.steps[0]!.label = 'MUTATED_VIEW'
      expect(original).toEqual(before)
      expect(resolveBuiltinWorkflow(original, locale).steps[0]!.label).not.toBe('MUTATED_VIEW')
    }
  }
  expect(await db.promptWorkflows.count()).toBe(0)
})

it('captures clone language once and retains source identity only as user provenance through exchange', async () => {
  await useWorkflowStore.getState().init(); await changeLanguage('en')
  const original = useWorkflowStore.getState().workflows[0]!
  const cloning = useWorkflowStore.getState().clone(original.id!)
  await changeLanguage('fr')
  const copy = (await db.promptWorkflows.get(await cloning))!
  expect(copy).toMatchObject({ scope: 'user', assetId: original.assetId, isDefault: false })
  expect(copy.name).toBe(translate('en', 'promptLibrary.copyName', { name: en.entries['WF-QUICKSTART'].name }))
  expect(copy.steps[0]!.userHint).toBe(en.entries['WF-QUICKSTART'].steps[0]!.userHint)
  expect(copy.graph).toEqual(original.graph)
  expect(await db.promptWorkflows.get(original.id!)).toEqual(original)
  const [imported] = parseImportedWorkflows(JSON.parse(serializeWorkflows([copy])), 123)
  expect(imported).toMatchObject({ scope: 'user', assetId: original.assetId, createdAt: 123, isDefault: false })
  expect(imported!.id).toBeUndefined(); expect(imported!.graph).toEqual(copy.graph)
  expect(resolveBuiltinWorkflow(imported!, 'fr')).toBe(imported)
  expect(() => parseImportedWorkflows({ ...copy, assetId: 1 })).toThrow(expect.objectContaining({ key: 'exchange_assetId' }))
})

it('binds all workflow resources to actual source controls and hashes without WebCrypto', () => {
  vi.stubGlobal('crypto', {})
  for (const seed of SYSTEM_WORKFLOW_SEEDS) {
    const id = seed.assetId as keyof typeof catalog.entries
    const hash = builtinWorkflowContentHash(seed)
    expect(hash).toBe(catalog.entries[id].sourceHash)
    const resource = parseWorkflowResource(en, catalog, 'en')
    assertWorkflowTranslation(seed, resource.entries[id]!, hash)
    expect(() => assertWorkflowTranslation({ ...seed, steps: seed.steps.slice(1) }, resource.entries[id]!, hash)).toThrow('STEPS_CHANGED')
    expect(() => assertWorkflowTranslation(seed, resource.entries[id]!, '0'.repeat(64))).toThrow('SOURCE_STALE')
  }
})

it('deduplicates preparation and preserves ready languages across a failed load and retry', async () => {
  let failFrench = true
  const loadLocale = vi.fn(async (locale: string) => {
    if (locale === 'fr' && failFrench) throw new Error('synthetic resource failure')
    return structuredClone(locale === 'en' ? en : fr)
  })
  const localizer = createBuiltinWorkflowLocalizer({ loadSources: async () => SYSTEM_WORKFLOW_SEEDS.map(seed => ({ seed, hash: builtinWorkflowContentHash(seed) })), loadLocale })
  const raw = legacy()
  expect(() => localizer.resolve(raw, 'en')).toThrow(WorkflowTranslationError)
  await Promise.all([localizer.prepare('en'), localizer.prepare('en')])
  expect(loadLocale).toHaveBeenCalledTimes(1)
  await expect(localizer.prepare('fr')).rejects.toThrow(WorkflowTranslationError)
  expect(localizer.resolve(raw, 'en').name).toBe(en.entries['WF-QUICKSTART'].name)
  expect(() => localizer.resolve(raw, 'fr')).toThrow(WorkflowTranslationError)
  failFrench = false; await localizer.prepare('fr')
  expect(localizer.resolve(raw, 'fr').name).toBe(fr.entries['WF-QUICKSTART'].name)
})

it.each(SUPPORTED_LOCALES)('clones and exchanges %s text while preserving source graphs and user-only provenance', async locale => {
  const original = legacy()
  original.id = await db.promptWorkflows.add(original) as number
  await useWorkflowStore.getState().init()
  const stored = (await db.promptWorkflows.get(original.id))!
  await changeLanguage(locale)
  const expected = resolveBuiltinWorkflow(stored, locale)
  const id = await useWorkflowStore.getState().clone(original.id)
  const copy = (await db.promptWorkflows.get(id))!
  expect(copy).toMatchObject({ scope: 'user', assetId: 'WF-QUICKSTART', graph: original.graph, steps: expected.steps, isDefault: false })
  expect(copy.name).toBe(translate(locale, 'promptLibrary.copyName', { name: expected.name }))
  expect(await db.promptWorkflows.get(original.id)).toEqual(stored)
  const [imported] = parseImportedWorkflows(JSON.parse(serializeWorkflows([copy])), 123)
  expect(imported).toMatchObject({ scope: 'user', assetId: 'WF-QUICKSTART', graph: original.graph, steps: expected.steps, createdAt: 123 })
  expect(imported!.id).toBeUndefined()
  expect(resolveBuiltinWorkflow(imported!, locale === 'fr' ? 'en' : 'fr')).toBe(imported)
  expect(Object.prototype.hasOwnProperty.call(copy.steps[0], 'sourceStepId')).toBe(false)
})

it('rejects malformed provenance and never aliases translated resources or the original graph', async () => {
  expect(() => parseImportedWorkflows({ ...legacy(), assetId: 42 })).toThrow(expect.objectContaining({ key: 'exchange_assetId' }))
  const raw = legacy()
  await prepareBuiltinWorkflowLocale('en')
  const view = resolveBuiltinWorkflow(raw, 'en')
  view.steps[0]!.label = 'MUTATED_VIEW'
  view.graph.nodes[0]!.x = 91234
  expect(resolveBuiltinWorkflow(raw, 'en').steps[0]!.label).toBe(en.entries['WF-QUICKSTART'].steps[0]!.label)
  expect(raw.graph.nodes[0]!.x).toBe(17)
})
