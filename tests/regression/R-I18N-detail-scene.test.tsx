import currentChinese from '../../src/i18n/domains/detail-generation/zh-CN.json'
import { useCapturedLongformInstructions, installCapturedLongformTemplates } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/detail-scene-legacy-v1.json'
import configGold from '../fixtures/i18n/outline-copilot-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { DETAIL_GENERATION_CATALOGS, detailGenerationTranslatorV1 } from '../../src/i18n/detail-generation-source'
import { captureDetailSceneInstructionsV1, assertDetailSceneInstructionsCurrentV1 } from '../../src/i18n/detail-generation'
import { buildDetailSceneGeneratePrompt, buildEnhancedDetailPrompt, normalizeParsedScenes } from '../../src/lib/ai/adapters/detail-scene-adapter'
import { buildDetailedOutlineSceneMergeGuidanceV1 } from '../../src/lib/agent/detailed-outline-copilot'
import { buildDetailedOutlineAuthoringPromptV1 } from '../../src/lib/agent/detailed-outline-authoring'
import { prepareDetailedOutlineGatewayAssemblyV1 } from '../../src/lib/outline/detail-gateway-context'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { buildDetailedOutlineGenerationRunContractV1, createDetailedOutlineGenerationDurableRunV1, readLatestDetailedOutlineGenerationCandidateV1 } from '../../src/lib/agent/run/detailed-outline-generation-durable'
import { buildDetailedOutlineBatchRunContractV1 } from '../../src/lib/agent/run/detailed-outline-batch-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { useDetailedOutlineGenerationController } from '../../src/components/outline/useDetailedOutlineGenerationController'
import { batchGenerateDetails } from '../../src/lib/ai/batch-detail-runner'
import { adopt } from '../../src/lib/registry/adopt'
import { parseAgentRunContractV3 } from '../../src/lib/agent/run/contract'
import * as pendingEdits from '../../src/lib/authoring/pending-edit-coordinator'
import type { AIConfig, ChatMessage, DetailedScene, WorkspaceScope } from '../../src/lib/types'

prepareLanguageSwitches()

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const config = configGold.fixture.config as AIConfig
const emptyIds = new Set<number>()
const reload = async () => {}
const roots: { root: Root; host: HTMLDivElement }[] = []
async function seed() {
  const { scope } = await seedCurrentWorkspace('The tide')
  await db.worlds.update(scope.worldId, { name: 'The tide world' })
  const id = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId,
    parentId: null, worldGroupId: null, type: 'chapter', title: 'The tide', summary: 'A keeper chooses to open the gate.', order: 0, createdAt: gold.sourceCommit.length, updatedAt: gold.sourceCommit.length,
  }, { owner: 'work' })) as number
  return { scope, id }
}
async function assembly(scope: WorkspaceScope, id: number, locale: LangCode) {
  return prepareDetailedOutlineGatewayAssemblyV1({ projectId: scope.projectId, scope, worldGroupId: null, outlineNodeId: id, operation: 'enhanced', authorRequest: 'Develop the chapter.', config, locale })
}
function fullRequest() {
  return [buildDetailSceneGeneratePrompt('The tide', 'An outline.', '', '', ''),
    buildDetailSceneGeneratePrompt('Author 标题', 'Author 原文', 'World 原文', 'Character 原文', 'Previous 原文', 'Keep all 原文'),
    buildEnhancedDetailPrompt('The tide', '', '', '', '', '', ''),
    buildEnhancedDetailPrompt('Author 标题', 'Author 原文', 'Previous 原文', 'Next 原文', 'World 原文', 'Character 原文', 'Foreshadow 原文', 'Keep all 原文')]
}
async function mount(scope: WorkspaceScope, id: number) {
  let current!: ReturnType<typeof useDetailedOutlineGenerationController>
  function Harness() {
    current = useDetailedOutlineGenerationController({ projectId: scope.projectId, outlineNodeId: id, worldGroupId: null,
      chapterTitle: 'The tide', chapterSummary: 'A keeper chooses to open the gate.', validCharacterIds: emptyIds, validForeshadowIds: emptyIds, reloadDetailed: reload })
    return null
  }
  const host = document.createElement('div'), root = createRoot(host)
  document.body.append(host); roots.push({ host, root })
  await act(async () => root.render(createElement(Harness)))
  for (let i = 0; current.isRecovering && i < 100; i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
  expect(current.isRecovering).toBe(false)
  return () => current
}
async function unmount() {
  const entry = roots.pop()
  if (entry) { await act(async () => entry.root.unmount()); entry.host.remove() }
}
const output = JSON.stringify({ scenePlanMode: 'replace', openingHook: 'The tide returns.', endingCliffhanger: 'A bell answers.', sceneLocation: 'The pier', emotionArc: 'rising', appearingCharacterIds: [], foreshadowIds: [],
  scenes: [{ action: 'add', title: 'An original new scene', summary: 'A keeper opens the gate.', location: 'The pier', conflict: '', pace: 'medium', estimatedWords: 900, characterIds: [] }] })

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(configGold.clock)
  await db.delete(); await db.open()
  usePromptStore.setState({ templates: [], loaded: true })
  useAIConfigStore.setState({ config: structuredClone(config), presets: [], taskRoutes: {}, creativeQualityMode: 'balanced' })
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('DETAIL_SCENE_REAL_NETWORK_FORBIDDEN') }))
})
afterEach(async () => {
  while (roots.length) await unmount()
  setLang('zh-CN'); db.close(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it('preserves all original request bytes, merge protocols and omitted-language defaults', () => {
  useCapturedLongformInstructions('detail-generation', currentChinese)
  installCapturedLongformTemplates('detail.scene')
  expect(fullRequest()).toEqual(gold.captures)
  expect(buildDetailedOutlineSceneMergeGuidanceV1([])).toBe(gold.merge[0])
  expect(buildDetailedOutlineSceneMergeGuidanceV1([gold.scene as DetailedScene])).toBe(gold.merge[1])
  expect(normalizeParsedScenes(gold.normalized).map(({ sceneId: _id, ...row }) => row)).toEqual(gold.normalized)
  const input = { projectId: 1, worldGroupId: null, outlineNodeId: 2, operation: 'scenes' as const }
  expect(buildDetailedOutlineGenerationRunContractV1(input).executionBindings[0]).not.toHaveProperty('instructionLocale')
  expect(buildDetailedOutlineBatchRunContractV1({ projectId: 1, worldGroupId: null, outlineNodeIds: [2] }).executionBindings[0]).not.toHaveProperty('instructionLocale')
})

it.each(SUPPORTED_LOCALES)('%s sends both complete native request forms from actual Gateway sources', async locale => {
  const { scope, id } = await seed(), preparing = captureDetailSceneInstructionsV1(locale)
  setLang(locale === 'fr' ? 'de' : 'fr')
  const instructions = await preparing, assembled = await assembly(scope, id, locale)
  for (const operation of ['scenes', 'enhanced'] as const) {
    const built = buildDetailedOutlineAuthoringPromptV1({ operation, chapterTitle: 'The tide', chapterSummary: 'A keeper chooses to open the gate.', assembled, instructions })
    const text = built.messages.map(message => message.content).join('\n')
    expect(text).toContain(assembled.text)
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    const merge = buildDetailedOutlineSceneMergeGuidanceV1([gold.scene as DetailedScene], instructions)
    expect(merge).toContain(JSON.stringify(gold.scene))
    expect(merge).toContain('retain'); expect(merge).toContain('modify'); expect(merge).toContain('delete'); expect(merge).toContain('add')
    await expect(assertDetailSceneInstructionsCurrentV1(instructions, operation)).resolves.toBeUndefined()
  }
  const normalized = normalizeParsedScenes(gold.normalized.map(scene => ({ ...scene, title: '' })), undefined, locale)
  expect(normalized[0].title).toBe(detailGenerationTranslatorV1(locale)('unnamedScene'))
})

it.each(SUPPORTED_LOCALES)('%s preserves author templates, text and scene IDs without translating them', async locale => {
  const template = { ...usePromptStore.getState().getActive('detail.scene', 'zh-CN'), id: 797, scope: 'user' as const, isActive: true,
    name: '作者模板', systemPrompt: '作者系统指令 {{chapterTitle}}', userPromptTemplate: '作者输入 {{chapterSummary}}' }
  usePromptStore.setState({ templates: [template] })
  const instructions = await captureDetailSceneInstructionsV1(locale)
  const messages = buildDetailSceneGeneratePrompt('作者标题', '作者原文', '', '', '', undefined, instructions)
  expect(messages[0].content).toBe('作者系统指令 作者标题')
  expect(messages[1].content).toBe('作者输入 作者原文')
  expect(instructions.template.name).toBe(template.name)
  expect(buildDetailedOutlineSceneMergeGuidanceV1([gold.scene as DetailedScene], instructions)).toContain(JSON.stringify(gold.scene))
})

it.each(SUPPORTED_LOCALES)('%s preserves the original enhanced JSON shape, enum codes and every numeric constraint', locale => {
  const source = gold.captures[2][0].content, native = detailGenerationTranslatorV1(locale)('enhancedSystem')
  const schema = (text: string): unknown => JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  const shape = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(shape)
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, shape(child)]))
    return typeof value === 'string' && !value.includes('|') ? 'translated text' : value
  }
  expect(shape(schema(native))).toEqual(shape(schema(source)))
  expect((native.match(/\d+(?:-\d+)?/g) ?? []).sort()).toEqual((source.match(/\d+(?:-\d+)?/g) ?? []).sort())
})

it.each(SUPPORTED_LOCALES)('%s rejects changed resources and captured bodies before dispatch', async locale => {
  const instructions = await captureDetailSceneInstructionsV1(locale), dictionary = DETAIL_GENERATION_CATALOGS[locale], original = dictionary.generateEnhanced
  try {
    dictionary.generateEnhanced += ' UPDATED'
    await expect(assertDetailSceneInstructionsCurrentV1(instructions, 'enhanced')).rejects.toThrow()
  } finally { dictionary.generateEnhanced = original }
  const tampered = { ...instructions, messages: { ...instructions.messages, generateEnhanced: instructions.messages.generateEnhanced + ' ALTERED' } }
  await expect(assertDetailSceneInstructionsCurrentV1(tampered, 'enhanced')).rejects.toThrow()
  const changed = { ...instructions, template: { ...instructions.template, systemPrompt: instructions.template.systemPrompt + ' ALTERED' } }
  await expect(assertDetailSceneInstructionsCurrentV1(changed, 'scenes')).rejects.toThrow()
})

it.each(SUPPORTED_LOCALES)('%s freezes native run metadata without altering original skill authority', locale => {
  const input = { projectId: 1, worldGroupId: null, outlineNodeId: 2, operation: 'enhanced' as const }, prior = buildDetailedOutlineGenerationRunContractV1(input)
  const native = buildDetailedOutlineGenerationRunContractV1({ ...input, instructionLocale: locale })
  expect(native.permissions).toEqual(prior.permissions)
  expect(native.executionBindings[0]).toEqual({ ...prior.executionBindings[0], instructionLocale: locale })
  if (locale !== 'zh-CN') expect(native.objective).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s strictly round-trips optional V2 binding locale without changing Skill authority', async locale => {
  const { scope, id } = await seed()
  const prior = await createDetailedOutlineGenerationDurableRunV1({ scope, worldGroupId: null, outlineNodeId: id, operation: 'scenes' })
  const native = await createDetailedOutlineGenerationDurableRunV1({ scope, worldGroupId: null, outlineNodeId: id, operation: 'scenes', instructionLocale: locale })
  expect(parseAgentRunContractV3(JSON.parse(JSON.stringify(native.contract)))).toEqual(native.contract)
  expect(prior.contract.executionBindings?.[0]).not.toHaveProperty('instructionLocale')
  const binding = native.contract.executionBindings![0]
  expect(binding).toEqual({ ...prior.contract.executionBindings![0], instructionLocale: locale })
  for (const invalid of ['EN', 'en-US', 'ja', '', null, 123, {}, []]) {
    const contract = structuredClone(native.contract) as unknown as { executionBindings: Record<string, unknown>[] }
    contract.executionBindings[0].instructionLocale = invalid
    expect(() => parseAgentRunContractV3(contract)).toThrow()
  }
  const unknown = structuredClone(native.contract) as unknown as { executionBindings: Record<string, unknown>[] }
  unknown.executionBindings[0].language = locale
  expect(() => parseAgentRunContractV3(unknown)).toThrow()
})

it.each(SUPPORTED_LOCALES)('%s completes both actual manual HTTP streams, cold recovery and author adoption', async locale => {
  for (const operation of ['scenes', 'enhanced'] as const) {
    const { scope, id } = await seed(); setLang(locale)
    const raw = operation === 'scenes' ? JSON.stringify({ scenePlanMode: 'replace', scenes: JSON.parse(output).scenes }) : output
    let messages: ChatMessage[] = []
    const transport = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      messages = JSON.parse(String(init?.body)).messages
      return new Response('data: ' + JSON.stringify({ choices: [{ delta: { content: raw } }] }) + '\n\ndata: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
    })
    vi.stubGlobal('fetch', transport)
    let controller = await mount(scope, id)
    await act(async () => { if (operation === 'scenes') await controller().generateScenes(); else await controller().generateEnhanced() })
    expect(transport).toHaveBeenCalledOnce()
    if (locale !== 'zh-CN') expect(messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
    expect(await db.detailedOutlines.count()).toBe(operation === 'scenes' ? 0 : 1)
    const pending = await readLatestDetailedOutlineGenerationCandidateV1({ scope, outlineNodeId: id })
    expect(pending?.candidate.output).toBe(raw)
    expect(pending?.snapshot.contract.executionBindings?.[0]?.instructionLocale).toBe(locale)
    await unmount(); db.close(); await db.open(); setLang(locale === 'fr' ? 'de' : 'fr')
    controller = await mount(scope, id)
    expect(controller().pendingCandidate?.candidate.output).toBe(raw)
    await act(async () => { expect(await controller().acceptCandidate(operation, raw)).toBe(true) })
    expect((await db.detailedOutlines.where('outlineNodeId').equals(id).first())?.scenes[0].title).toBe('An original new scene')
    expect((await readAgentRunV1(scope, pending!.candidate.durable.runId)).projection.state).toBe('completed')
    expect(transport).toHaveBeenCalledOnce(); await unmount()
  }
})

it.each(SUPPORTED_LOCALES)('%s blocks a late resource change at the actual manual entry without HTTP or business writes', async locale => {
  const { scope, id } = await seed(); setLang(locale)
  const controller = await mount(scope, id), dictionary = DETAIL_GENERATION_CATALOGS[locale], original = dictionary.generateEnhanced
  const transport = vi.fn(); vi.stubGlobal('fetch', transport)
  const originalFlush = pendingEdits.flushPendingEditsV1
  vi.spyOn(pendingEdits, 'flushPendingEditsV1').mockImplementation(async () => {
    const receipt = await originalFlush()
    dictionary.generateEnhanced += ' UPDATED_AFTER_CAPTURE'
    setLang(locale === 'fr' ? 'de' : 'fr')
    return receipt
  })
  try {
    let failure: unknown
    await act(async () => { try { await controller().generateEnhanced() } catch (error) { failure = error } })
    expect(failure).toBeInstanceOf(Error)
    expect(transport).not.toHaveBeenCalled()
    expect(await db.agentRuns.count()).toBe(0)
    expect(await db.detailedOutlines.count()).toBe(0)
  } finally { dictionary.generateEnhanced = original }
})

it.each(SUPPORTED_LOCALES)('%s completes an actual batch request with native progress and explicit adoption', async locale => {
  const { scope, id } = await seed(), chapter = (await db.outlineNodes.get(id))!, progress: string[] = []
  let messages: ChatMessage[] = []
  const transport = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    messages = JSON.parse(String(init?.body)).messages
    setLang(locale === 'fr' ? 'de' : 'fr')
    return Response.json({ choices: [{ message: { content: output }, finish_reason: 'stop' }] })
  })
  vi.stubGlobal('fetch', transport)
  const result = await batchGenerateDetails({ locale, chapters: [chapter], existingDetails: [], scope,
    onProgress: item => progress.push(item.stage), onCandidate: async () => { expect(await db.detailedOutlines.count()).toBe(0); return 'adopt' },
    onSave: async (outlineNodeId, data) => { await adopt({ projectId: scope.projectId, scope, target: 'detailedOutlines', mode: 'add', data: { outlineNodeId, ...data } }) },
    onPostState: async outlineNodeId => (await db.detailedOutlines.where('outlineNodeId').equals(outlineNodeId).first())!,
  })
  expect(result.generated).toBe(1); expect(result.failed).toBe(0); expect(transport).toHaveBeenCalledOnce()
  if (locale !== 'zh-CN') { expect(messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u); expect(progress.join('\n')).not.toMatch(/\p{Script=Han}/u) }
  expect((await readAgentRunV1(scope, result.runIds[0])).contract.executionBindings?.[0]?.instructionLocale).toBe(locale)
})
