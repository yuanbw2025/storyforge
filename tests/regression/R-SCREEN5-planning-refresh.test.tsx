import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act, createElement } from 'react'
import { setLang } from '../../src/i18n'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { AdaptationProject, WorkspaceScope } from '../../src/lib/types'

prepareLanguageSwitches(['en', 'fr', 'de', 'es'])

const mocks = vi.hoisted(() => ({ read: vi.fn(async (): Promise<string | null> => null), queue: vi.fn() }))
vi.mock('../../src/lib/adaptation/analysis', () => ({ listAdaptationAnalysisV1: async () => ({ facts: [], edges: [], decisions: [] }), adoptAdaptationSourceFactsV1: vi.fn(), adoptAdaptationCausalEdgesV1: vi.fn(), adoptAdaptationDecisionsV1: vi.fn() }))
vi.mock('../../src/lib/screenplay/production', () => ({ listScreenplayProductionV1: async () => ({ beats: [], sceneCards: [] }), adoptScreenplayBeatsV1: vi.fn(), adoptScreenplaySceneCardsV1: vi.fn() }))
vi.mock('../../src/lib/screenplay/author-drafts', () => ({ readScreenplayAuthorDraft: mocks.read, saveScreenplayAuthorDraft: vi.fn() }))
vi.mock('../../src/lib/agent/candidate-draft-coordinator', () => ({ queueCandidateDraftV1: mocks.queue, flushCandidateDraftsV1: vi.fn() }))
vi.mock('../../src/components/shared/Dialog', () => ({ useDialog: () => ({ confirm: vi.fn() }) }))
vi.mock('../../src/components/screenplay/ScreenplayFields', () => ({ default: ({ value, onChange }: { value: { coreTheme: string; audience:string; costLimit:string }; onChange: (next: unknown) => void }) => createElement('button', { 'data-audience':value.audience,'data-cost':value.costLimit,onClick: () => onChange({ ...value, coreTheme: '作者刚输入的新内容' }) }, value.coreTheme) }))
import ScreenplayPlanning, { emptyScreenplayBrief } from '../../src/components/screenplay/ScreenplayPlanning'

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
const host = document.createElement('div')
let mounted: ReturnType<typeof createRoot> | undefined
const scope: WorkspaceScope = { projectId: 1, worldId: 2, workId: 3 }
const adaptation = { id: 4, revision: 1, status: 'draft', brief: { ...emptyScreenplayBrief(), coreTheme: '原始内容' } } as unknown as AdaptationProject
const draw = (root = adaptation) => createElement(ScreenplayPlanning, { scope, root, units: [], stage: 'brief', onChanged: async () => undefined })
afterEach(async () => { await act(async () => mounted?.unmount()); host.remove(); setLang('zh-CN');history.replaceState(null,'','/');vi.unstubAllEnvs();vi.clearAllMocks() })

it('a same-revision background refresh keeps the form editable and never replaces newer author text with a late draft', async () => {
  document.body.append(host); mounted = createRoot(host)
  await act(async () => mounted!.render(draw()))
  expect(host.querySelector('button')?.textContent).toBe('原始内容')
  let resolve!: (value: string) => void
  mocks.read.mockImplementationOnce(() => new Promise<string>(done => { resolve = done }))
  await act(async () => mounted!.render(draw({ ...adaptation })))
  expect(host.textContent).not.toContain('读取内容…')
  await act(async () => host.querySelector('button')!.click())
  await act(async () => resolve(JSON.stringify({ ...emptyScreenplayBrief(), coreTheme: '迟到的旧草稿' })))
  expect(host.querySelector('button')?.textContent).toBe('作者刚输入的新内容')
  expect(host.textContent).not.toContain('读取内容…')
  expect(mocks.queue).toHaveBeenCalledWith(expect.objectContaining({ draft: expect.stringContaining('作者刚输入的新内容') }))
})

it('initializes a new brief in the selected language and leaves form values and saved text intact on later switches', async()=>{
  vi.stubEnv('DEV',true);history.replaceState(null,'','/?i18nPreview=1');setLang('en')
  document.body.append(host);mounted=createRoot(host)
  await act(async()=>mounted!.render(draw({...adaptation,brief:null})))
  expect(host.querySelector('button')?.getAttribute('data-audience')).toBe('General audience')
  await act(async()=>{setLang('fr')})
  expect(host.querySelector('button')?.getAttribute('data-audience')).toBe('General audience')
  await act(async()=>mounted!.render(draw({...adaptation,revision:2,brief:null})))
  expect(host.querySelector('button')?.getAttribute('data-audience')).toBe('Tout public')
  await act(async()=>host.querySelector('button')!.click())
  await act(async()=>{setLang('de')})
  expect(host.querySelector('button')?.textContent).toBe('作者刚输入的新内容')
  expect(host.querySelector('button')?.getAttribute('data-audience')).toBe('Tout public')
  mocks.read.mockResolvedValueOnce(JSON.stringify({...emptyScreenplayBrief(),audience:'中文观众',coreTheme:'作者保存的原文'}))
  await act(async()=>mounted!.render(draw({...adaptation,revision:3,brief:null})))
  await act(async()=>{setLang('es')})
  expect(host.querySelector('button')?.getAttribute('data-audience')).toBe('中文观众')
  expect(host.querySelector('button')?.textContent).toBe('作者保存的原文')
})
