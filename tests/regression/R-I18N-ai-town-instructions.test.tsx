import { aiTownMoodLabel, productMediaKindLabel } from '../../src/i18n/product-production'
import { PRODUCT_MEDIA_KINDS } from '../../src/lib/types/product-media'
import { captureMediaFailure, MediaFailureList } from '../../src/i18n/product-media-failure'
import * as runtimeSource from '../../src/lib/product-production/preview-source'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { consultAiTownV1 } from '../../src/lib/ai-town/consultation'
import { generateAiTownDirectorCandidateV1 } from '../../src/lib/ai-town/director-harness'
import { aiTownMajorChangeEligibilityV1, availableAiTownEventSeedsV1, createInitialAiTownStateV1 } from '../../src/lib/ai-town/runtime'
import { db } from '../../src/lib/db/schema'
import { readProductRuntimeStateVersion } from '../../src/lib/product/runtime-api'
import { createAiTownDraft, readAiTownDraft } from '../../src/lib/ai-town/authoring-service'
import { defaultAiTownSettings } from '../../src/lib/ai-town/authoring-contract'
import * as gateway from '../../src/lib/registry/assemble-context'
import * as authoring from '../../src/lib/ai-town/authoring-service'
import AiTownPanel from '../../src/components/ai-town/AiTownPanel'
import { useAiTownPlayerStore } from '../../src/stores/ai-town-player'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { aiTownRuntimeContent, seedAiTownRuntimeFixture } from '../helpers/ai-town-runtime'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const author = 'Author 原文 {keep} 😀', originalStore = useAiTownPlayerStore.getState(), originalAI = useAIConfigStore.getState()
beforeEach(async () => {
  await db.delete(); await db.open(); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close()
  useAiTownPlayerStore.setState(originalStore, true); useAIConfigStore.setState(originalAI, true)
  setLang('zh-CN')
})

it('presents six-language eligibility reasons without changing event availability, participant identity or source content', async () => {
  const content = aiTownRuntimeContent(), state = createInitialAiTownStateV1(content, 'a'.repeat(64))
  state.content.eventSeeds[0].minimumDay = 9
  const before = structuredClone(state), original = availableAiTownEventSeedsV1(state.content, state)
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const native = availableAiTownEventSeedsV1(state.content, state, locale)
    expect(native.map(({ reason: _reason, ...entry }) => entry)).toEqual(original.map(({ reason: _reason, ...entry }) => entry))
    expect(native[0].reason).toContain('9'); expect(aiTownMajorChangeEligibilityV1(state, locale).eligible).toBe(false)
    if (locale === 'zh-CN') expect(native).toEqual(original)
    else expect(native.map(e => e.reason ?? '').join('') + aiTownMajorChangeEligibilityV1(state, locale).reason).not.toMatch(/\p{Script=Han}/u)
  }
  expect(state).toEqual(before)
})

it('captures the authoring request language before asynchronous reads and only records the original author question and candidate', async () => {
  const owned = await createAiTownDraft(author), settings = defaultAiTownSettings(), before = await readAiTownDraft(owned.scope)
  const read = authoring.readAiTownDraft
  vi.spyOn(authoring, 'readAiTownDraft').mockImplementation(async scope => { await changeLanguage('fr'); return read(scope) })
  const assemble = vi.spyOn(gateway, 'assembleContext'), runAI = vi.fn(async (messages: { content: string }[]) => {
    expect(messages[0].content).not.toMatch(/\p{Script=Han}/u); expect(messages[1].content).toContain(author)
    expect(messages[1].content).not.toContain('登记上下文：')
    return JSON.stringify({ answer: author, settings })
  })
  const result = await consultAiTownV1({ scope: owned.scope, question: author, runAI })
  expect(runAI).toHaveBeenCalledOnce(); expect(assemble.mock.calls[0][0].locale).toBe('en')
  const after = await read(owned.scope)
  expect(after.settingsJson).toBe(before.settingsJson); expect(result.answer).toBe(author); expect(result.question).toBe(author)
  expect(JSON.parse(after.conversationJson)[0]).toMatchObject({ question: author, answer: author, settings })
})

it('keeps one English director request and native context after the interface changes while retaining frozen source text and the original candidate authority', async () => {
  const seeded = await seedAiTownRuntimeFixture(), before = await readProductRuntimeStateVersion(seeded.session.id!)
  const source = vi.spyOn(gateway, 'assembleContext'), runAI = vi.fn(async (messages: { content: string }[]) => {
    expect(messages[0].content).not.toMatch(/\p{Script=Han}/u)
    expect(messages[1].content).toContain('town.event.1'); expect(messages[1].content).toContain('林舟')
    expect(messages[1].content).not.toContain('【居民公开运行状态】')
    expect(messages[1].content).not.toContain('只有居民 1 知道的旧事')
    return JSON.stringify({ kind: 'ai-town-director', decision: 'event', seedKey: 'town.event.1', majorChange: null, summary: author, rationale: author })
  })
  const generated = await generateAiTownDirectorCandidateV1({ scope: seeded.scope, productRuntimeSessionId: seeded.session.id!,
    runAI, onRunCreated: async () => { await changeLanguage('fr') } })
  expect(runAI).toHaveBeenCalledOnce(); expect(source.mock.calls[0][0].locale).toBe('en')
  expect(generated.snapshot.contract.executionBindings?.[0].instructionLocale).toBe('en')
  expect(generated.snapshot.contract.objective).not.toMatch(/\p{Script=Han}/u)
  expect(generated.snapshot.projection.state).toBe('running');
  expect(generated.snapshot.events.find(e => e.type === 'candidate.persisted')?.payload).toMatchObject({ requiresConfirmation: false }); expect(generated.candidate.summary).toBe(author)
  expect(await readProductRuntimeStateVersion(seeded.session.id!)).toEqual(before)
})

it('updates live event reasons on a language switch while retaining the event buttons, input and runtime state without reloading', async () => {
  const seeded = await seedAiTownRuntimeFixture()
  await useAiTownPlayerStore.getState().load(seeded.scope, null, seeded.session.id!)
  const source = await runtimeSource.productRuntimeSourceForSessionV1(seeded.session)
  const resolved = await runtimeSource.resolveProductRuntimeSource({ scope: seeded.scope, source })
  const catalog = await resolved.mediaResolver.preload({ assetKeys: ['fixture.missing'], maximumBytes: 0 })
  const failure = catalog.failures[0]
  expect(failure).toEqual({ assetKey: 'fixture.missing', reason: 'RuntimePackage 未声明此媒资' })
  const readError = await resolved.mediaResolver.read(author).catch((cause: unknown) => cause)
  catalog.failures.push(captureMediaFailure('fixture.read', readError))
  const original = JSON.stringify(catalog.failures)
  const list = new MediaFailureList(catalog.failures)
  const preload = vi.spyOn(resolved.mediaResolver, 'preload').mockResolvedValue(catalog)
  vi.spyOn(runtimeSource, 'productRuntimeSourceForSessionV1').mockResolvedValue(source)
  vi.spyOn(runtimeSource, 'resolveProductRuntimeSource').mockResolvedValue(resolved)
  const displayed = structuredClone(useAiTownPlayerStore.getState().runtimeState)
  displayed.town!.content.eventSeeds[0].minimumDay = 9
  useAiTownPlayerStore.setState({ runtimeState: displayed })
  const state = useAiTownPlayerStore.getState().runtimeState, town = state.town!, before = await readProductRuntimeStateVersion(seeded.session.id!)
  const load = vi.spyOn(useAiTownPlayerStore.getState(), 'load').mockResolvedValue(undefined), host = document.createElement('div'); document.body.append(host)
  const root = createRoot(host)
  try {
    await act(async () => { root.render(createElement(AiTownPanel, { project: seeded.project, workspaceScope: seeded.scope, initialSessionId: seeded.session.id!, worldGroupId: null })) })
    expect(load).toHaveBeenCalledOnce(); load.mockClear()
    await act(async () => { await expect(useAiTownPlayerStore.getState().start(-1)).rejects.toThrow() })
    expect(host.textContent).toContain(projectCopyTranslator('en').text('/source_b642cabaae3778421ade1bc6'))
    const unavailable = availableAiTownEventSeedsV1(town.content, town, 'en').find(e => e.reason)!
    const button = [...host.querySelectorAll('button')].find(b => b.title === unavailable.reason)!
    expect(button).toBeTruthy(); expect(button.disabled).toBe(true)
    const input = host.querySelector<HTMLInputElement>('input')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, author)
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: author }))
    })
    await act(async () => { await changeLanguage('fr') })
    expect(host.textContent).toContain(projectCopyTranslator('fr').text('/source_b642cabaae3778421ade1bc6'))
    const native = availableAiTownEventSeedsV1(town.content, town, 'fr').find(e => e.seed.key === unavailable.seed.key)!
    expect(button.title).toBe(native.reason); expect(button.isConnected).toBe(true); expect(button.disabled).toBe(true)
    for (const locale of ['fr', 'de', 'it', 'es', 'zh-CN', 'en'] as const) {
      if (locale !== 'fr') await act(async () => { await changeLanguage(locale) })
      const copy = projectCopyTranslator(locale)
      const mood = aiTownMoodLabel(locale, 'calm')
      expect(host.textContent).toContain(mood)
      const moodLabels = (['calm', 'bright', 'tired', 'uneasy', 'upset'] as const).map(m => aiTownMoodLabel(locale, m))
      const mediaLabels = PRODUCT_MEDIA_KINDS.map(kind => productMediaKindLabel(locale, kind))
      expect(new Set(moodLabels).size).toBe(5)
      expect(new Set(mediaLabels).size).toBe(PRODUCT_MEDIA_KINDS.length)
      if (locale !== 'zh-CN') expect([...moodLabels, ...mediaLabels].join('')).not.toMatch(/\p{Script=Han}|\/source_/u)
      const message = copy.text('/source_fa52959066980ad6ccadb96b')
      const nested = copy.text('/source_2f97ef414839bf2d40af555f', { p0: author })
      expect(host.textContent).toContain('fixture.missing(' + message + ')')
      expect(host.textContent).toContain(nested)
      expect(list.formatNative(locale)).toContain(message)
      expect(list.formatNative(locale)).toContain(nested)
      expect(new MediaFailureList([structuredClone(failure)]).formatNative(locale)).toContain(failure.reason)
    }
    expect(JSON.stringify(catalog.failures)).toBe(original)
    expect(preload).toHaveBeenCalledOnce()
    expect(input.value).toBe(author); expect(load).not.toHaveBeenCalled()
    expect(useAiTownPlayerStore.getState().runtimeState).toBe(state); expect(await readProductRuntimeStateVersion(seeded.session.id!)).toEqual(before)
  } finally { await act(async () => root.unmount()); host.remove() }
})
