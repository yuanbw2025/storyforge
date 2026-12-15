import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { getAIConfigRequiredCopy, getAIConfigRequiredError, getAIConfigRequiredMessage, isAIConfigReady } from '../../src/lib/ai/config-readiness'
import { useOutlineStore } from '../../src/stores/outline'
import { useDetailedOutlineStore } from '../../src/stores/detailed-outline'
import { useCharacterStore } from '../../src/stores/character'
import { useForeshadowStore } from '../../src/stores/foreshadow'
import { useChapterStore } from '../../src/stores/chapter'
import OutlinePreview from '../../src/components/outline/OutlinePreview'
import TownInspector from '../../src/components/ai-town/AuthorInspector'
const { read, verify, resolver, evolve } = vi.hoisted(() => ({ read: vi.fn(), verify: vi.fn(), resolver: vi.fn(), evolve: vi.fn() }))
vi.mock('../../src/lib/product-production/service', async original => ({ ...await original<typeof import('../../src/lib/product-production/service')>(), beginProductProductionEvolutionV1: evolve }))
vi.mock('../../src/lib/product-production/read-details', async original => ({ ...await original<typeof import('../../src/lib/product-production/read-details')>(), readProductProductionDetailsV1: read }))
vi.mock('../../src/lib/product-production/preview-manifest', async original => ({ ...await original<typeof import('../../src/lib/product-production/preview-manifest')>(), verifyProductBuildPreviewManifestV1: verify }))
vi.mock('../../src/lib/product-production/media-resolver', async original => ({ ...await original<typeof import('../../src/lib/product-production/media-resolver')>(), createBuildProductMediaResolver: resolver }))
const oldUrl = location.href, oldAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT'), locales = ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const
const originalStates = { outline: useOutlineStore.getState(), detail: useDetailedOutlineStore.getState(), character: useCharacterStore.getState(), foreshadow: useForeshadowStore.getState(), chapter: useChapterStore.getState() }
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
beforeEach(async () => { vi.clearAllMocks(); await changeLanguage('en'); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); useOutlineStore.setState(originalStates.outline); useDetailedOutlineStore.setState(originalStates.detail); useCharacterStore.setState(originalStates.character); useForeshadowStore.setState(originalStates.foreshadow); useChapterStore.setState(originalStates.chapter); await changeLanguage('zh-CN') })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl); if (oldAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', oldAct) })

it('keeps the legacy readiness diagnostics and credential gates exact while native copy/error identities render all three cases', async () => {
  const cases = [{ provider: 'codex' as const, original: '请在「设置」中连接本机 Codex 并选择模型。' }, { provider: 'custom' as const, original: '请先在「设置」中配置模型服务地址和模型名称。' }, { provider: 'deepseek' as const, original: '请先在「设置」中配置 AI API Key。' }]
  for (const item of cases) {
    const copy = getAIConfigRequiredCopy(item), error = getAIConfigRequiredError(item)
    expect(getAIConfigRequiredMessage(item)).toBe(item.original); expect(String(copy)).toBe(item.original); expect(error.message).toBe(item.original)
    expect(error).toBeInstanceOf(Error)
    const readiness = isAIConfigReady({ provider: item.provider, apiKey: '' })
    expect(readiness).toBe(item.provider !== 'deepseek')
    for (const locale of locales) { await changeLanguage(locale); expect(error.formatNative(locale)).toBe(copy.formatNative(locale)); if (locale !== 'zh-CN') expect(copy.formatNative(locale)).not.toMatch(/\p{Script=Han}/u); expect(error.message).toBe(item.original) }
  }
})

it('switches existing town collections and field headings without re-reading a build, losing the request or rewriting author-owned content', async () => {
  const author = '作者 {keep} français e\u0301 😀', pkg = { productType: 'ai-town', town: { residents: [{ residentKey: 'resident.one', name: author, role: author, summary: author, goal: author, resources: author, schedule: [] }], relationships: [{ fromResidentKey: 'resident.one', toResidentKey: 'player', reason: author }] }, presentation: { assets: [] } }, original = JSON.stringify(pkg)
  const productionKey = 'town.4', buildNumber = 3, manifestHash = 'a'.repeat(64), previewHash = 'b'.repeat(64)
  read.mockResolvedValue({ production: { stateRevision: 1, productionKey }, build: { id: 7, previewManifestJson: 'fixture.preview', buildNumber, manifestHash, previewHash } })
  verify.mockResolvedValue({ runtimePackage: pkg, productionKey, buildNumber, buildManifestHash: manifestHash, previewHash })
  resolver.mockResolvedValue({ read: vi.fn(), dispose: vi.fn() })
  await act(async () => root.render(<TownInspector scope={{ projectId: 1, worldId: 2, workId: 3 }} productionId={4} page="characters" onProduction={vi.fn()} />))
  const headings = [...host.querySelectorAll('h4')]; expect(headings).toHaveLength(2)
  const details = host.querySelector('details')!
  details.open = true
  const input = host.querySelector('textarea')!, request = 'Demande libre 用户创作要求 {p0}'
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, request); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })) })
  input.focus()
  for (const locale of locales) {
    await act(async () => { await changeLanguage(locale) })
    expect([...host.querySelectorAll('h4')]).toEqual(headings); expect(headings[0].textContent).toBe(getProjectCopy().text('/source_22aed2fc142d29f07ccc9bf4'))
    expect(host.querySelector('details')).toBe(details); expect(details.open).toBe(true)
    expect(host.querySelector('textarea')).toBe(input); expect(input.value).toBe(request); expect(document.activeElement).toBe(input)
    expect(host.textContent).toContain(author); expect([...host.querySelectorAll('strong')].map(n => n.textContent)).toContain(getProjectCopy().text('/source_7bf7da0483e69212a3e9a6b8'))
  }
  expect(read).toHaveBeenCalledWith({ projectId: 1, worldId: 2, workId: 3 }, 4, ['ai-town'])
  expect(verify).toHaveBeenCalledWith('fixture.preview')
  expect(read).toHaveBeenCalledOnce(); expect(verify).toHaveBeenCalledOnce(); expect(resolver).toHaveBeenCalledOnce(); expect(evolve).not.toHaveBeenCalled(); expect(JSON.stringify(pkg)).toBe(original)
})

it('preserves original foreshadow color identities while their labels and pacing follow the selected language', async () => {
  const author = 'Author 原文 {keep} 😀', nodes = [{ id: 4, projectId: 1, parentId: null, type: 'chapter', title: author, summary: author, order: 0, createdAt: 1, updatedAt: 1 }], details = [{ id: 5, projectId: 1, outlineNodeId: 4, emotionArc: 'rising', appearingCharacterIds: [], foreshadowIds: [20, 21, 22], scenes: [{ sceneId: 's1', title: author, summary: author, pace: 'medium', estimatedWords: 500 }] }], foreshadows = [{ id: 20, name: author, description: author, plantChapterId: 9 }, { id: 21, name: author, description: author, plantChapterId: 2, resolveChapterId: 9 }, { id: 22, name: author, description: author, plantChapterId: 2, echoChapterIds: '[9]' }]
  useOutlineStore.setState({ nodes: nodes as never }); useDetailedOutlineStore.setState({ detailedOutlines: details as never }); useCharacterStore.setState({ characters: [] }); useForeshadowStore.setState({ foreshadows: foreshadows as never }); useChapterStore.setState({ chapters: [{ id: 9, outlineNodeId: 4, title: author }] as never })
  const original = JSON.stringify({ nodes, details, foreshadows })
  await act(async () => root.render(<OutlinePreview outlineNodeId={4} onClose={vi.fn()} />))
  const roleKeys = ['/source_1267498820d61344ec5cf762', '/source_52ebc60e96e66fe6e42980de', '/source_016deee9c1c2452f7f6fb1a8'] as const, colors = ['bg-info/15', 'bg-success/15', 'bg-warning/15']
  const badges = roleKeys.map(key => [...host.querySelectorAll('span')].find(node => node.textContent === getProjectCopy().text(key))!)
  for (const locale of locales) {
    await act(async () => { await changeLanguage(locale) })
    badges.forEach((badge, i) => { expect(badge.isConnected).toBe(true); expect(badge.textContent).toBe(getProjectCopy().text(roleKeys[i])); expect(badge.className).toContain(colors[i]) })
    expect(host.textContent).toContain(getProjectCopy().text('/source_ed420b1dd2740b8fff6c0139')); expect(host.textContent).toContain(author)
  }
  expect(JSON.stringify({ nodes, details, foreshadows })).toBe(original)
})
