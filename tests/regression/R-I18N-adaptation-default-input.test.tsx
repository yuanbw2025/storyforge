import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ComicPlanning from '../../src/components/comic/ComicPlanning'
import ScreenplayPlanning from '../../src/components/screenplay/ScreenplayPlanning'
import { comicUiTextV1 } from '../../src/i18n/comic-ui'
import { screenplayUiTextV1 } from '../../src/i18n/screenplay-ui'
import { setLang } from '../../src/i18n'
import type { AdaptationProject, AdaptationSourceUnit } from '../../src/lib/types'
import { listAdaptationAnalysisV1 } from '../../src/lib/adaptation/analysis'
import { defaultComicTargetSpec, defaultScreenplayTargetSpec } from '../../src/lib/adaptation/target-defaults'
import { saveAdaptationBriefDraft } from '../../src/lib/adaptation/source-manifest'

prepareLanguageSwitches(['en', 'fr'])

vi.mock('../../src/lib/adaptation/analysis', () => ({
  listAdaptationAnalysisV1: vi.fn(async () => ({ facts: [], edges: [], decisions: [] })),
  adoptAdaptationSourceFactsV1: vi.fn(), adoptAdaptationCausalEdgesV1: vi.fn(), adoptAdaptationDecisionsV1: vi.fn(),
}))
vi.mock('../../src/lib/adaptation/source-manifest', () => ({
  saveAdaptationBriefDraft: vi.fn(async () => ({ revision: 2 })), confirmAdaptationBrief: vi.fn(), updateScreenplayTargetSpecV1: vi.fn(),
}))
vi.mock('../../src/lib/comic/production', () => ({
  listComicProductionV1: vi.fn(async () => ({ scriptBeats: [], pagePlans: [] })),
  adoptComicScriptBeatsV1: vi.fn(), adoptComicPagePlansV1: vi.fn(), adoptComicVisualBibleV1: vi.fn(),
}))
vi.mock('../../src/lib/comic/service', () => ({ listComicVisualSubjects: vi.fn(async () => []) }))
vi.mock('../../src/lib/comic/authoring', () => ({ readComicAuthorDraft: vi.fn(async () => null), saveComicAuthorDraft: vi.fn() }))
vi.mock('../../src/lib/screenplay/production', () => ({
  listScreenplayProductionV1: vi.fn(async () => ({ beats: [], sceneCards: [] })),
  adoptScreenplayBeatsV1: vi.fn(), adoptScreenplaySceneCardsV1: vi.fn(),
}))
vi.mock('../../src/lib/screenplay/author-drafts', () => ({ readScreenplayAuthorDraft: vi.fn(async () => null), saveScreenplayAuthorDraft: vi.fn() }))
vi.mock('../../src/lib/agent/candidate-draft-coordinator', () => ({ queueCandidateDraftV1: vi.fn(), flushCandidateDraftsV1: vi.fn() }))
vi.mock('../../src/lib/authoring/pending-edit-coordinator', () => ({
  registerPendingDraftFlusherV1: vi.fn(() => () => undefined), flushPendingEditsV1: vi.fn(async () => undefined),
}))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('en')
  vi.stubGlobal('fetch', vi.fn(async () => { throw Error('UNEXPECTED_ADAPTATION_NETWORK') }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function fill(field: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    const prototype = field.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

it.each(['comic', 'screenplay'] as const)('%s keeps English initialization and submits actual authored or cleared fields after a display switch', async medium => {
  const scope = { projectId: 11, worldId: 12, workId: 13 }, units: AdaptationSourceUnit[] = [], changed = vi.fn(async () => undefined)
  const source = { ...scope, id: 14, sourceWorkId: 15, lineageMode: 'linked', status: 'source-frozen',
    sourceSelectionMode: 'entire-work', sourceOutlineRootId: null, sourceStartChapterId: null, sourceEndChapterId: null,
    sourceCoverage: 'full-text', brief: null, plan: null, visualBible: null, activeSourceManifestVersion: 1,
    activeSourceManifestHash: 'a'.repeat(64), briefSourceManifestVersion: null, planSourceManifestVersion: null,
    visualBibleSourceManifestVersion: null, revision: 1, createdAt: 1, updatedAt: 1 } as const
  const adaptation: AdaptationProject = medium === 'comic'
    ? { ...source, medium, targetSpec: defaultComicTargetSpec('en') }
    : { ...source, medium, targetSpec: defaultScreenplayTargetSpec('en') }
  await act(async () => root.render(medium === 'comic'
    ? <ComicPlanning scope={scope} root={adaptation} units={units} stage="brief" onChanged={changed}/>
    : <ScreenplayPlanning scope={scope} root={adaptation} units={units} stage="brief" onChanged={changed}/>))
  const text = medium === 'comic' ? comicUiTextV1 : screenplayUiTextV1
  const field = (key: 'msg_4dce8cc9e8' | 'msg_0d534707c3' | 'msg_49d70e0c85', locale: 'en' | 'fr') => {
    const label = text(locale, key)
    return [...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[aria-label]')].find(node => node.getAttribute('aria-label') === label)!
  }
  await vi.waitFor(() => expect(field('msg_4dce8cc9e8', 'en')).toBeDefined())
  const audience = field('msg_4dce8cc9e8', 'en'), scale = field('msg_0d534707c3', 'en'), perspective = field('msg_49d70e0c85', 'en')
  const initial = [audience.value, scale.value, perspective.value]
  expect(initial[0]).toBe(text('en', 'defaultAudience'))
  await act(async () => setLang('fr'))
  expect(field('msg_4dce8cc9e8', 'fr')).toBe(audience)
  expect([audience.value, scale.value, perspective.value]).toEqual(initial)
  expect(listAdaptationAnalysisV1).toHaveBeenCalledTimes(1)
  const authored = '作者读者 e\u0301 {literal}'
  await fill(audience, authored); await fill(scale, '')
  await act(async () => host.querySelector<HTMLButtonElement>('button.primary')!.click())
  await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1))
  expect(saveAdaptationBriefDraft).toHaveBeenCalledWith(expect.objectContaining({
    brief: expect.objectContaining({ audience: authored, targetScale: '', narrativePerspective: initial[2] }),
  }))
  expect(audience.value).toBe(authored); expect(scale.value).toBe('')
})
