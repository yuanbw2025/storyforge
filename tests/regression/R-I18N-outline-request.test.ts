import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/outline-request-legacy-v1.json'
import legacySeeds from '../fixtures/i18n/longform-legacy-seeds-9710b6eba.json'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import memoryFixture from '../fixtures/i18n/chapter-memory-runtime-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { OUTLINE_REQUEST_CATALOGS, outlineRequestTranslatorV1 } from '../../src/i18n/outline-request-source'
import { registeredContextTranslator } from '../../src/i18n/registered-context'
import { captureOutlineRequestInstructionsV1, assertOutlineRequestInstructionsCurrentV1, type OutlineRequestInstructionsV1 } from '../../src/lib/outline/prompt-instructions'
import { buildVolumeOutlinePrompt, buildChapterOutlinePrompt, buildSingleChapterOutlinePrompt } from '../../src/lib/ai/adapters/outline-adapter'
import { SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT } from '../../src/lib/ai/adapters/prompt-guards'
import { buildOutlineGenerationPlan } from '../../src/lib/outline/generation-plan'
import { createOutlineGenerationNode } from '../../src/lib/outline/generation-node'
import { prepareGenerationNode, runGenerationNode } from '../../src/lib/generation/generation-node'
import { usePromptStore } from '../../src/stores/prompt'
import type { AssembleContextResult } from '../../src/lib/registry/types'
import type { OutlineNode, Project, Work } from '../../src/lib/types'
import type { UseAIStreamReturn } from '../../src/hooks/useAIStream'
import { streamRegisteredAIEntryV1 } from '../../src/lib/agent/formal-ai-entry'
import { finiteServiceConfigFixtureV1 } from '../helpers/model-capacity-fixture'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import { prepareOutlineGatewayAssemblyV1 } from '../../src/lib/outline/gateway-context'
import { createOutlineGenerationTraceV1, restoreLatestOutlineGenerationCandidateV1, adoptOutlineGenerationCandidateV1 } from '../../src/lib/outline/harness'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'

prepareLanguageSwitches(['de', 'fr'])

type Capture = typeof gold.captures[number]
function build(row: Capture, instructions?: OutlineRequestInstructionsV1) {
  const args = structuredClone(row.args) as unknown[]
  const optionsIndex = row.kind === 'volumes' ? 6 : row.kind === 'chapters' ? 5 : 7
  if (instructions) {
    args[optionsIndex] = { ...(args[optionsIndex] as object ?? {}), instructions }
    const worldIndex = row.kind === 'volumes' ? 2 : row.kind === 'chapters' ? 2 : 4
    if (typeof args[worldIndex] === 'string') args[worldIndex] = (args[worldIndex] as string).replace('【本卷已写正文进度 · Harbour】', registeredContextTranslator(instructions.locale)('progressHeading', { title: 'Harbour' }))
    const options = args[optionsIndex] as { parameterValues?: Record<string, unknown> }
    // The old arbitrary author value remains in the legacy capture. Native
    // option coverage uses the actual built-in stable value, not a translation.
    if (options.parameterValues?.pace === '中等') options.parameterValues.pace = '中'
  }
  if (row.kind === 'volumes') return buildVolumeOutlinePrompt(...args as Parameters<typeof buildVolumeOutlinePrompt>)
  if (row.kind === 'chapters') return buildChapterOutlinePrompt(...args as Parameters<typeof buildChapterOutlinePrompt>)
  return buildSingleChapterOutlinePrompt(...args as Parameters<typeof buildSingleChapterOutlinePrompt>)
}
const context = (): AssembleContextResult => ({ text: 'Original world', included: ['writtenChapterProgress'], segments: [], omitted: [], trimmed: [], totalInputTokens: 1, inputBudget: 10000, overBudgetBeforeTrim: false, overBudgetAfterTrim: false })
const project = memoryFixture.tables.projects[0] as Project
const work = { ...memoryFixture.tables.works[0], title: 'Original book', genres: ['Original genre'] } as Work
const volume: OutlineNode = { ...memoryFixture.tables.outlineNodes[0], id: 900, parentId: null, type: 'volume', title: 'Original volume', summary: 'Original main plot', order: 0 }
const nodes: OutlineNode[] = [volume, ...memoryFixture.tables.outlineNodes.map(node => ({ ...node, type: 'chapter' as const, parentId: volume.id! }))]
const volumes = [volume]

beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  usePromptStore.setState(usePromptStore.getInitialState())
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('OUTLINE_REQUEST_REAL_NETWORK_FORBIDDEN') }))
})
afterEach(() => { setLang('zh-CN'); window.history.replaceState(null, '', '/'); usePromptStore.setState(usePromptStore.getInitialState()); useAIConfigStore.setState(useAIConfigStore.getInitialState()); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it('retains all twelve independently captured original requests byte for byte without a language channel', () => {
  const templates = legacySeeds.filter(row => row.moduleKey.startsWith('outline.')).map(seed => ({
    ...structuredClone(seed), createdAt: gold.clock, updatedAt: gold.clock,
  })) as PromptTemplate[]
  usePromptStore.setState({ templates, loaded: true })
  for (const row of gold.captures) expect(build(row)).toEqual(row.messages)
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s renders every old request branch with complete native template and fixed instructions', async locale => {
  const volume = await captureOutlineRequestInstructionsV1('outline.volume', locale)
  const chapter = await captureOutlineRequestInstructionsV1('outline.chapter', locale)
  const before = structuredClone(gold.captures)
  setLang(locale === 'fr' ? 'de' : 'fr')
  for (const row of gold.captures) {
    const instructions = row.kind === 'volumes' ? volume : chapter
    const messages = build(row, instructions), text = messages.map(message => message.content).join('\n')
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    const t = outlineRequestTranslatorV1(locale)
    expect(text).toContain(instructions.languageConstraint)
    expect(text).toContain(t(row.kind === 'volumes' ? 'volumeHeader' : 'chapterMainline'))
    if (row.kind === 'single') { expect(text).toContain('Original target'); expect(text).toContain('1-3') }
  }
  expect(gold.captures).toEqual(before)
  await assertOutlineRequestInstructionsCurrentV1(volume); await assertOutlineRequestInstructionsCurrentV1(chapter)
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s displays all stable pace choices in the appended volume constraint without changing their stored values', async locale => {
  const instructions = await captureOutlineRequestInstructionsV1('outline.volume', locale)
  const parameter = instructions.template.parameters!.find(item => item.key === 'pace')!
  for (const value of parameter.options!) {
    const options = { instructions, parameterValues: { volumeCount: 5.8, pace: value } }, before = structuredClone(options)
    const messages = buildVolumeOutlinePrompt('Original book', 'fantasy', 'Original world', 'Original main plot', 500000, '', options, '', '', { existingVolumeCount: 2 })
    const text = messages.map(message => message.content).join('\n'), t = outlineRequestTranslatorV1(locale)
    expect(text).toContain(t('pace', { pace: parameter.optionLabels?.[value] ?? value }))
    expect(text).toContain(t('remainingVolumes', { existing: 2, remaining: 3, total: 5 }))
    expect(options).toEqual(before)
  }
})

it.each(SUPPORTED_LOCALES)('%s sends the prepared node through its existing formal entry with a late resource guard', async locale => {
  const instructions = await captureOutlineRequestInstructionsV1('outline.volume', locale)
  const start = vi.fn(async () => '[{"title":"Original result","summary":"Original summary"}]')
  const node = createOutlineGenerationNode({ request: { kind: 'volumes' }, project, work, nodes, volumes, hint: 'Original hint', runOptions: { instructions }, ai: { start } })
  const prepared = prepareGenerationNode(node, context())
  expect(prepared.messages.map(message => message.content).join('\n')).toContain(outlineRequestTranslatorV1(locale)('writtenVolume'))
  setLang(locale === 'fr' ? 'de' : 'fr')
  await node.run(prepared.messages)
  expect(start).toHaveBeenCalledWith(prepared.messages, undefined, { formalEntryId: 'outline.volume.generate', category: 'outline.volume', projectId: project.id }, undefined, { beforeModelDispatch: expect.any(Function) })
  expect(await node.gate?.('')).toEqual({ status: 'blocked', issues: [{ code: 'outline_output_missing', message: outlineRequestTranslatorV1(locale)('outputMissing') }] })
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s rejects resource changes at the actual node boundary and preserves the captured request', async locale => {
  const instructions = await captureOutlineRequestInstructionsV1('outline.chapter', locale), before = structuredClone(instructions)
  const start = vi.fn(async () => '[]'), catalog = OUTLINE_REQUEST_CATALOGS[locale], original = catalog.chapterMainline
  const node = createOutlineGenerationNode({ request: { kind: 'chapters', volumeId: volumes[0].id! }, project, work, nodes, volumes, hint: '', runOptions: { instructions }, ai: { start } })
  const prepared = prepareGenerationNode(node, context())
  try {
    catalog.chapterMainline += ' CHANGED'
    await expect(node.run(prepared.messages)).rejects.toThrow()
    expect(start).not.toHaveBeenCalled(); expect(instructions).toEqual(before)
  } finally { catalog.chapterMainline = original }
})

it.each(SUPPORTED_LOCALES)('%s retains author template, exact target titles and sibling text while translating only system wrappers', async locale => {
  const template = { ...usePromptStore.getState().getActive('outline.chapter', 'zh-CN'), scope: 'user' as const, assetId: undefined, isActive: true, id: 100, name: '作者模板', systemPrompt: '作者 system {{volumeTitle}}', userPromptTemplate: '作者 user {{userHint}}' }
  usePromptStore.setState({ templates: [template], loaded: true })
  const instructions = await captureOutlineRequestInstructionsV1('outline.chapter', locale), saved = structuredClone(template)
  const text = buildSingleChapterOutlinePrompt('原卷名', '原简介', '原章名', '原同级章节', '', '', '原要求', { instructions }).map(message => message.content).join('\n')
  for (const value of ['作者 system 原卷名','作者 user 原要求','原章名','原同级章节']) expect(text).toContain(value)
  expect(usePromptStore.getState().templates).toEqual([saved])
  const original = usePromptStore.getState().templates[0]
  usePromptStore.setState({ templates: [{ ...original, systemPrompt: '作者新版本' }] })
  await expect(assertOutlineRequestInstructionsCurrentV1(instructions)).rejects.toThrow()
})

it.each(SUPPORTED_LOCALES)('%s keeps deterministic skips and rejects a wrong-module snapshot before prompt generation', async locale => {
  const instructions = await captureOutlineRequestInstructionsV1('outline.volume', locale)
  const plan = buildOutlineGenerationPlan({ request: { kind: 'volumes' }, work, nodes, volumes, assembled: context(), hint: '', options: { instructions, parameterValues: { volumeCount: volumes.length } } })
  expect(plan).toEqual({ status: 'skip', reasonCode: 'volume-count-satisfied', reason: outlineRequestTranslatorV1(locale)('countSatisfied', { existing: volumes.length, total: volumes.length }) })
  expect(() => buildChapterOutlinePrompt('Original volume', 'Original summary', '', '', '', { instructions })).toThrow()
  if (locale !== 'zh-CN') expect(instructions.languageConstraint).not.toBe(SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT)
})

it.each(SUPPORTED_LOCALES)('%s sends its exact native request through the real registered HTTP stream', async locale => {
  const config = await finiteServiceConfigFixtureV1(128000)
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  const instructions = await captureOutlineRequestInstructionsV1('outline.volume', locale)
  const body = '[{"title":"Original result","summary":"Original result summary"}]'
  let wire: unknown
  vi.stubGlobal('fetch', vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    wire = JSON.parse(String(init?.body))
    return new Response('data: ' + JSON.stringify({ choices: [{ delta: { content: body }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
  }))
  const start: UseAIStreamReturn['start'] = async (messages, _override, meta, resolution, result) => {
    let text = ''
    for await (const delta of streamRegisteredAIEntryV1(messages, config, meta, undefined, result, resolution)) text += delta
    return text
  }
  const node = createOutlineGenerationNode({ request: { kind: 'volumes' }, project, work, nodes, volumes, hint: 'Original hint', runOptions: { instructions }, ai: { start } })
  const prepared = prepareGenerationNode(node, context())
  setLang(locale === 'fr' ? 'de' : 'fr')
  expect(await node.run(prepared.messages)).toBe(body)
  expect(wire).toMatchObject({ messages: prepared.messages, stream: true })
  expect(fetch).toHaveBeenCalledOnce()
})

it.each(SUPPORTED_LOCALES)('%s rejects a resource changed after the node check at the real HTTP dispatch boundary', async locale => {
  const config = await finiteServiceConfigFixtureV1(128000)
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  const instructions = await captureOutlineRequestInstructionsV1('outline.volume', locale), catalog = OUTLINE_REQUEST_CATALOGS[locale], original = catalog.volumeHeader
  const start: UseAIStreamReturn['start'] = async (messages, _override, meta, resolution, result) => {
    const guard = result!.beforeModelDispatch!
    result!.beforeModelDispatch = async () => { catalog.volumeHeader += ' CHANGED'; await guard() }
    let text = ''
    for await (const delta of streamRegisteredAIEntryV1(messages, config, meta, undefined, result, resolution)) text += delta
    return text
  }
  const node = createOutlineGenerationNode({ request: { kind: 'volumes' }, project, work, nodes, volumes, hint: '', runOptions: { instructions }, ai: { start } })
  try {
    await expect(node.run(prepareGenerationNode(node, context()).messages)).rejects.toThrow()
    expect(fetch).not.toHaveBeenCalled()
  } finally { catalog.volumeHeader = original }
})

it.each(SUPPORTED_LOCALES)('%s retains its actual native Gateway request through durable cold recovery and explicit author adoption', async locale => {
  await db.delete(); await db.open()
  const fixture = await seedCurrentWorkspace('Original harbour work', { enableMultiWorld: true }), now = Date.now()
  const worldGroupId = await db.worldGroups.add(stampNewRecord(fixture.scope, 'worldGroups', { projectId: fixture.scope.projectId, name: 'Original world', description: 'Original world description', type: 'primary', order: 0, createdAt: now, updatedAt: now }, { owner: 'world' })) as number
  const volumeId = await db.outlineNodes.add(stampNewRecord(fixture.scope, 'outlineNodes', { projectId: fixture.scope.projectId, worldGroupId, parentId: null, type: 'volume', title: 'Original volume', summary: 'Original main plot', order: 0, createdAt: now, updatedAt: now }, { owner: 'work' })) as number
  await stampCurrentFixtureResourceUidsV1(fixture.scope.projectId)
  const config = await finiteServiceConfigFixtureV1(128000)
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  const request = { kind: 'chapters' as const, volumeId }
  const assembled = await prepareOutlineGatewayAssemblyV1({ locale, projectId: fixture.scope.projectId, scope: fixture.scope, worldGroupId, request, authorRequest: 'Plan the unwritten future chapters.', config })
  const instructions = await captureOutlineRequestInstructionsV1('outline.chapter', locale)
  const targetProject = (await db.projects.get(fixture.scope.projectId))!, targetWork = (await db.works.get(fixture.scope.workId))!, targetNodes = await db.outlineNodes.toArray()
  const items = [{ title: 'Original returned chapter', summary: 'Original returned conflict and outcome.' }], output = JSON.stringify(items)
  let actualRequest: unknown
  vi.stubGlobal('fetch', vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
    actualRequest = JSON.parse(String(init?.body))
    return new Response('data: ' + JSON.stringify({ choices: [{ delta: { content: output }, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
  }))
  const start: UseAIStreamReturn['start'] = async (messages, _override, meta, resolution, result) => {
    let text = ''
    for await (const delta of streamRegisteredAIEntryV1(messages, config, meta, undefined, result, resolution)) text += delta
    return text
  }
  const node = createOutlineGenerationNode({ request, project: targetProject, work: targetWork, nodes: targetNodes, volumes: targetNodes, hint: 'Original author request', runOptions: { instructions }, ai: { start } })
  const prepared = prepareGenerationNode(node, assembled)
  if (locale !== 'zh-CN') expect(prepared.messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  const trace = await createOutlineGenerationTraceV1({ projectId: fixture.scope.projectId, worldGroupId, request, assembled, executionBoundary: 'formal' })
  const generated = await runGenerationNode(node, prepared, { shadowTrace: trace, traceFailureMode: 'throw' })
  expect(actualRequest).toMatchObject({ messages: prepared.messages, stream: true })
  const candidate = await trace.persistCandidate(generated.output)
  expect(candidate).not.toBeNull()
  expect((await db.outlineNodes.toArray()).filter(row => row.type === 'chapter')).toHaveLength(0)
  db.close(); await db.open(); setLang(locale === 'fr' ? 'de' : 'fr')
  const restored = await restoreLatestOutlineGenerationCandidateV1(fixture.scope.projectId)
  expect(restored).toEqual(candidate)
  await adoptOutlineGenerationCandidateV1({ candidate: restored!, intent: { version: 1, kind: 'chapters', destinationVolumeId: volumeId, items, startingOrder: 0, baseExistingTitles: [] } })
  const written = (await db.outlineNodes.toArray()).filter(row => row.type === 'chapter')
  expect(written).toEqual([expect.objectContaining({ title: items[0].title, summary: items[0].summary, parentId: volumeId, workId: fixture.scope.workId })])
  expect((await readAgentRunV1(fixture.scope, trace.durable!.runId)).projection.state).toBe('completed')
  expect(fetch).toHaveBeenCalledOnce()
  db.close()
})
