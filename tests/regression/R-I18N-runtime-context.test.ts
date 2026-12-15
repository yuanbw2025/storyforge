import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { availableOpenWorldEvolutionActions, createInitialOpenWorldEvolutionState } from '../../src/lib/open-world/evolution-runtime'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { readProductRuntimeStateVersion } from '../../src/lib/product/runtime-api'
import { seedAiTownRuntimeFixture } from '../helpers/ai-town-runtime'
import { createGovernedTextOpenWorldSessionFixtureV1, createLegacyTextOpenWorldProductRuntimePackageFixtureV1 } from '../helpers/text-open-world-product-session'
import { createTextOpenWorldVNextP9Fixture } from '../helpers/text-open-world-vnext-fixture'

const originalUrl = location.href, author = 'Author 原文 {keep} 😀'
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1'); await db.delete(); await db.open(); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close()
  setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})

it('localizes software action restrictions for requests while keeping original state and replay evidence unchanged', async () => {
  const content = createLegacyTextOpenWorldProductRuntimePackageFixtureV1().openWorldEvolution!
  const state = createInitialOpenWorldEvolutionState(content, 'a'.repeat(64))
  const key = content.actions[0].key
  state.cooldowns[key] = 7
  const before = structuredClone({ content, state })
  const replay = availableOpenWorldEvolutionActions(content, state)
  expect(replay[0]).toMatchObject({ available: false, reason: '冷却至第 7 回合' })
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    const choices = availableOpenWorldEvolutionActions(content, state, locale)
    expect(choices[0]).toEqual({ ...replay[0], reason: copy.text('/source_2e4d871c6e7448bd68a619dd', { p0: 7 }) })
    const inactive = availableOpenWorldEvolutionActions(content, { ...state, phase: 'resolving' }, locale)
    expect(inactive[0].reason).toBe(copy.text('/source_396f6cfb22c47dc3227fa917'))
    if (locale !== 'zh-CN') expect(choices[0].reason + inactive[0].reason).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
  }
  expect({ content, state }).toEqual(before)
  expect(availableOpenWorldEvolutionActions(content, state)).toEqual(replay)
}, 15_000)

it('retains the empty-source boundary for all ten registered readers without reading any runtime payload', async () => {
  const release = vi.spyOn(db.productReleases, 'get'), build = vi.spyOn(db.productBuilds, 'get'), events = vi.spyOn(db.productRuntimeEvents, 'where')
  for (const key of ['productRuntime', 'chatMemoryReview', 'chatSituationCandidate', 'chatActionRevision', 'chatActionCandidate',
    'interactionRuntime', 'aiTownRuntime', 'adventureRuntime', 'textOpenWorldEvolutionRuntime', 'openWorldRuntime']) {
    expect(await CONTEXT_SOURCE_BY_KEY.get(key)!.read({ projectId: 1, locale: 'en' })).toBe('')
  }
  expect(release).not.toHaveBeenCalled(); expect(build).not.toHaveBeenCalled(); expect(events).not.toHaveBeenCalled()
})

it('keeps English shared and resident source wrappers after a UI switch while retaining author text and the original private boundary', async () => {
  const seeded = await seedAiTownRuntimeFixture(), before = await readProductRuntimeStateVersion(seeded.session.id!)
  const work = await db.works.get(seeded.scope.workId), world = await db.worlds.get(seeded.scope.worldId)
  const input = { locale: 'en' as const, projectId: seeded.scope.projectId, scope: seeded.scope,
    productRuntimeSessionId: seeded.session.id!, interactionParticipantKey: 'participant.1', sourceKeys: ['productRuntime', 'aiTownRuntime'] }
  const saved = structuredClone(input), pending = assembleContext(input)
  await changeLanguage('fr')
  const result = await pending
  expect(result.included).toEqual(input.sourceKeys); expect(input).toEqual(saved)
  for (const text of ['【冻结运行时会话】', '【运行时实体（只读）】', '【小镇当下】', '【自己的日程与目标】', '【小镇行为边界】']) {
    expect(result.text).not.toContain(text)
  }
  expect(result.text).toContain('林舟'); expect(result.text).toContain('participant.1')
  expect(result.segments.find(s => s.label.includes('AI'))?.content ?? result.text).not.toContain('只有居民 2 知道的旧事')
  expect(await readProductRuntimeStateVersion(seeded.session.id!)).toEqual(before)
  expect(await db.works.get(seeded.scope.workId)).toEqual(work); expect(await db.worlds.get(seeded.scope.worldId)).toEqual(world)
})

it('renders the registered vNext source in English while preserving author identity, stable actions and exclusion of hidden knowledge', async () => {
  const runtimePackage = createTextOpenWorldVNextP9Fixture()
  const knowledge = runtimePackage.modules.knowledge.payload as { entries: Array<Record<string, unknown>> }
  knowledge.entries.push({ key: 'knowledge.native-hidden', kind: 'lore', title: 'Hidden source', content: author,
    sourceRefs: ['world-release:hidden'], initialPlayerVisibility: 'hidden', actorKeys: [] })
  const created = await createGovernedTextOpenWorldSessionFixtureV1({ name: author, title: author, textOpenWorldVNext: runtimePackage })
  const before = await readProductRuntimeStateVersion(created.session.id!)
  const result = await assembleContext({ locale: 'en', projectId: created.scope.projectId, scope: created.scope,
    productRuntimeSessionId: created.session.id!, sourceKeys: ['openWorldRuntime'] })
  expect(result.included).toEqual(['openWorldRuntime']); expect(result.text).toContain(author)
  for (const text of ['【文字开放世界vNext玩家视角】', '【当前位置】', '【主角身份】', '【已学技能】', '【玩家可知相邻道路】', '【当前可执行Action闭集】']) {
    expect(result.text).not.toContain(text)
  }
  expect(result.text).toContain('action.investigate-channel'); expect(result.text).toContain('岑阿婆')
  expect(result.text).not.toContain('knowledge.native-hidden'); expect(result.text).not.toContain('Hidden source')
  expect(await readProductRuntimeStateVersion(created.session.id!)).toEqual(before)
})
