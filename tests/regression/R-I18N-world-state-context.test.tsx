import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import fs from 'node:fs'
import ts from 'typescript'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { db } from '../../src/lib/db/schema'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { buildHistoricalContext, buildLocationContext, formatPowerSystemBlock } from '../../src/lib/ai/context-builder'
import { buildCultivationContext } from '../../src/lib/ai/cultivation-context'
import { readCultivationProgressContext } from '../../src/lib/cultivation/progress'
import { buildOutlineWorkshopMessages, formatWorkshopCanonCatalog, OUTLINE_WORKSHOP_STAGES } from '../../src/lib/outline/workshop'
import { captureOutlineWorkshopInstructionsV1 } from '../../src/i18n/outline-workshop'
import { outlineWorkshopTranslatorV1 } from '../../src/i18n/outline-workshop-source'
import { readCanonAssertions } from '../../src/lib/fact-ledger/setting-assertions'
import { formatCognitionCatalog, readCognitionAuditSnapshot } from '../../src/lib/knowledge-ledger/knowledge-ledger'
import { workshopUiTranslatorV1 } from '../../src/i18n/outline-workshop-ui-source'
import { seedWorldStateContextFixture, WORKSHOP_ACTUAL_SOURCE_KEYS } from '../fixtures/i18n/world-state-context-fixture'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import legacy from '../fixtures/i18n/world-state-context-legacy-v1.json'
import ChapterOutlineWorkshop from '../../src/components/outline/ChapterOutlineWorkshop'

prepareLanguageSwitches()

const stream = vi.hoisted(() => ({ start: vi.fn(async (_messages: unknown) => 'ORIGINAL_SCAN_RESULT'), reset: vi.fn(), stop: vi.fn(), setOperation: vi.fn() }))
vi.mock('../../src/hooks/useAIStream', () => ({ useAIStream: () => ({ output: '', isStreaming: false, error: null, tokenUsage: null, operation: null, ...stream }) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const mounts: { root: Root; host: HTMLDivElement }[] = []
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); stream.start.mockClear()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_EXTERNAL_NETWORK_OR_REAL_MODEL') }))
  await db.delete(); await db.open()
})
afterEach(async () => {
  while (mounts.length) { const m = mounts.pop()!; await act(async () => m.root.unmount()); m.host.remove() }
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
const snapshot = async () => JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()])))
function input(f: Awaited<ReturnType<typeof seedWorldStateContextFixture>>) { return { projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, outlineNodeId: f.targetNodeId, chapterId: f.targetChapterId } }

it('retains actual captured Chinese output for all eighteen sources, the full assembly and every direct legacy reader', async () => {
  const f = await seedWorldStateContextFixture(), args = input(f), before = await snapshot()
  const sources: Record<string, string> = {}
  for (const key of WORKSHOP_ACTUAL_SOURCE_KEYS) sources[key] = await CONTEXT_SOURCE_BY_KEY.get(key)!.read(args)
  expect(sources).toEqual(legacy.sources)
  expect(JSON.parse(JSON.stringify(await assembleContext({ ...args, sourceKeys: [...WORKSHOP_ACTUAL_SOURCE_KEYS] })))).toEqual(legacy.assembled)
  const direct = { power: formatPowerSystemBlock((await db.powerSystems.get(f.powerId))!), cultivation: await buildCultivationContext(args.projectId, null, args.scope), progress: await readCultivationProgressContext(args.projectId, null, f.targetChapterId, f.targetNodeId, args.scope), historical: await buildHistoricalContext(args.projectId, null, args.scope), locations: await buildLocationContext(args.projectId, args.scope) }
  expect(direct).toEqual(legacy.direct)
  expect(await snapshot()).toBe(before)
})

it.each(SUPPORTED_LOCALES)('%s reads eighteen populated real sources and preserves the click language through the actual component', async locale => {
  const f = await seedWorldStateContextFixture(), args = input(f)
  await prepareRegisteredContextLocale(locale)
  const before = await snapshot(), source = CONTEXT_SOURCE_BY_KEY.get('activeNarrativeBlueprint')!, originalRead = source.read
  const spy = vi.spyOn(source, 'read').mockImplementation(async captured => {
    setLang(locale === 'es' ? 'fr' : 'es'); await Promise.resolve(); expect(captured.locale).toBe(locale)
    return originalRead(captured)
  })
  const assembled = await assembleContext({ ...args, locale, sourceKeys: [...WORKSHOP_ACTUAL_SOURCE_KEYS] })
  spy.mockRestore()
  expect(assembled.included).toEqual([...WORKSHOP_ACTUAL_SOURCE_KEYS]); expect(assembled.omitted).toEqual([]); expect(assembled.trimmed).toEqual([])
  if (locale !== 'zh-CN') expect(JSON.stringify(assembled.segments)).not.toMatch(/\p{Script=Han}/u)
  const progress = assembled.segments[assembled.included.indexOf('cultivationProgress')].content
  expect(progress).toContain('Listen → Return'); expect(progress).toContain('An echo'); expect(progress).not.toContain('The arrival')
  const instructions = await captureOutlineWorkshopInstructionsV1(locale), t = outlineWorkshopTranslatorV1(instructions)
  const cognition = await readCognitionAuditSnapshot(args.projectId, null, null, f.targetChapterId), facts = await readCanonAssertions(args.projectId, null, args.scope)
  for (const stage of OUTLINE_WORKSHOP_STAGES) {
    const messages = buildOutlineWorkshopMessages(stage, { chapterTitle: 'Original chapter', chapterSummary: 'Original chapter summary', assembled,
      artifacts: { scan: 'CONFIRMED_SCAN', motivation: 'CONFIRMED_MOTIVATION', collision: 'CONFIRMED_COLLISION', quality: 'CONFIRMED_QUALITY' },
      cognitionCatalog: formatCognitionCatalog(cognition.catalog, { heading: t('cognitionHeading') }), canonCatalog: formatWorkshopCanonCatalog(facts, t('canonHeading')) }, instructions)
    if (locale !== 'zh-CN') expect(messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  }
  expect(await snapshot()).toBe(before)
  setLang(locale)
  const host = document.createElement('div'), root = createRoot(host); document.body.append(host); mounts.push({ host, root })
  const chapter = (await db.outlineNodes.get(f.targetNodeId))!, nodes = await db.outlineNodes.toArray(), characters = await db.characters.toArray(), onAdopt = vi.fn(async () => true)
  await act(async () => root.render(createElement(ChapterOutlineWorkshop, { project: f.project, chapter, nodes, characters, onAdopt, onClose: vi.fn() })))
  await vi.waitFor(() => expect(host.textContent).toContain(workshopUiTranslatorV1(locale)('transparent')))
  const generate = Array.from(host.querySelectorAll('button')).find(button => button.textContent?.includes(workshopUiTranslatorV1(locale)('generate')))!
  const beforeClick = await snapshot()
  await act(async () => { generate.click(); setLang(locale === 'es' ? 'en' : 'es') })
  await vi.waitFor(() => expect(stream.start).toHaveBeenCalledOnce())
  const sent = stream.start.mock.calls[0][0] as { content: string }[]
  expect(sent[0].content).toBe(t('system_scan'))
  if (locale !== 'zh-CN') expect(sent.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  expect(onAdopt).not.toHaveBeenCalled(); expect(await snapshot()).toBe(beforeClick)
})

it.each(SUPPORTED_LOCALES)('%s preserves exact author text, raw JSON and stable IDs without rewriting records', async locale => {
  const f = await seedWorldStateContextFixture(), args = input(f), raw = '作者原文 {text} <tag> 😀'
  await db.powerSystems.update(f.powerId, { rules: raw }); await db.narrativeModules.update(f.moduleId, { title: raw })
  await db.importantLocations.update(f.locationId, { name: raw })
  await prepareRegisteredContextLocale(locale)
  const before = await snapshot(), t = registeredContextTranslator(locale)
  expect(formatPowerSystemBlock((await db.powerSystems.get(f.powerId))!, t)).toContain(raw)
  expect(await CONTEXT_SOURCE_BY_KEY.get('activeNarrativeBlueprint')!.read({ ...args, locale })).toContain(raw)
  expect(await buildLocationContext(args.projectId, args.scope, t)).toContain(raw)
  const native = await buildCultivationContext(args.projectId, null, args.scope, t)
  expect(native).toContain('Listen'); expect(native).toContain('Return'); expect(native).toContain('Original branch')
  expect((await db.narrativeNodes.where('moduleId').equals(f.moduleId).toArray()).map(node => node.key)).toEqual(['entry-original', 'scene-original'])
  expect(await snapshot()).toBe(before)
})

it.each(SUPPORTED_LOCALES)('%s keeps world/work ownership and prior-chapter boundaries in the real readers', async locale => {
  const f = await seedWorldStateContextFixture(), args = input(f)
  await prepareRegisteredContextLocale(locale)
  const t = registeredContextTranslator(locale), foreign = await seedCurrentWorkspace('FOREIGN_WORK')
  await db.works.update(foreign.scope.workId, { activeNarrativeModuleId: f.moduleId, includeCultivationProgressInAI: true })
  const before = await snapshot()
  expect(await CONTEXT_SOURCE_BY_KEY.get('activeNarrativeBlueprint')!.read({ ...args, scope: foreign.scope, projectId: foreign.scope.projectId, locale })).toBe('')
  expect(await buildHistoricalContext(foreign.scope.projectId, null, foreign.scope, t)).toBe('')
  expect(await buildLocationContext(foreign.scope.projectId, foreign.scope, t)).toBe('')
  expect(await buildCultivationContext(foreign.scope.projectId, null, foreign.scope, t)).toBe('')
  expect(await readCultivationProgressContext(args.projectId, null, f.chapterIds[0], f.nodeIds[0], args.scope, t)).toBe('')
  expect(await readCultivationProgressContext(args.projectId, 99999, f.targetChapterId, f.targetNodeId, args.scope, t)).toBe('')
  expect(await snapshot()).toBe(before)
})

it('requires native resource use without reintroducing character cuts in registered context', () => {
  const targets: Record<string, string[]> = { 'src/lib/ai/context-builder.ts': ['formatPowerSystemBlock', 'buildHistoricalContext', 'buildLocationContext'], 'src/lib/ai/cultivation-context.ts': ['formatSystem', 'buildCultivationContext'], 'src/lib/cultivation/progress.ts': ['readCultivationProgressContext'], 'src/lib/registry/context-sources.ts': ['readActiveNarrativeBlueprint'] }
  for (const [file, names] of Object.entries(targets)) {
    const text = fs.readFileSync(file, 'utf8'), source = ts.createSourceFile(file, text, ts.ScriptTarget.ES2020, true)
    for (const name of names) {
      const declaration = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name)!
      expect(declaration, name).toBeDefined()
      const fragments: string[] = []; function visit(node: ts.Node) { if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) if (/\p{Script=Han}/u.test(node.text)) fragments.push(node.text); ts.forEachChild(node, visit) }
      visit(declaration); expect(fragments, name).toEqual([]); expect(declaration.getText(source)).not.toContain('getLang')
      if (file.endsWith('/context-builder.ts')) expect(declaration.getText(source)).not.toMatch(/MAX_CHARS|\.slice\(0,\s*[\d_]+\)/)
    }
  }
})
