import RacesGatewayEvalPanel from '../../src/components/settings/RacesGatewayEvalPanel'
import { PROVIDER_MODELS } from '../../src/lib/types/ai'
import { getProviderModelCopy } from '../../src/i18n/provider-model-copy'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { ProjectCopyText } from '../../src/i18n/project-copy-value'
import { registeredFieldFirstLabelText } from '../../src/i18n/registered-field-captions'
import AIConfigPanel, { PROVIDER_OPTIONS } from '../../src/components/settings/AIConfigPanel'
import AITaskRoutingSection from '../../src/components/settings/AITaskRoutingSection'
import TtrpgProductionWizard, { createDefaultTtrpgProductionWizardValueV2 } from '../../src/components/ttrpg/TtrpgProductionWizard'
import WorldResourceBrowser from '../../src/components/world-engine/WorldResourceBrowser'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { DEFAULT_AGENT_CONTEXT_PROFILES } from '../../src/lib/agent/context-policy'
import type { AIConfigPreset } from '../../src/lib/types'
import { db } from '../../src/lib/db/schema'

const { models, releases, scope, open, list, search, read, evidence } = vi.hoisted(() => ({ models: vi.fn(), releases: vi.fn(), scope: vi.fn(), open: vi.fn(), list: vi.fn(), search: vi.fn(), read: vi.fn(), evidence: vi.fn() }))
vi.mock('../../src/lib/ai/model-list', async original => ({ ...await original<typeof import('../../src/lib/ai/model-list')>(), fetchOpenAIModels: models }))
vi.mock('../../src/lib/world-engine/releases', async original => ({ ...await original<typeof import('../../src/lib/world-engine/releases')>(), listWorldReleases: releases }))
vi.mock('../../src/lib/workspace/scope', async original => ({ ...await original<typeof import('../../src/lib/workspace/scope')>(), resolveScopeLike: scope }))
vi.mock('../../src/lib/context-gateway/world-release-client', async original => ({ ...await original<typeof import('../../src/lib/context-gateway/world-release-client')>(), openWorldReleaseAuthorBrowserV1: open, listWorldReleaseV1: list, searchWorldReleaseV1: search, readWorldResourceV1: read, readWorldOriginalEvidenceV1: evidence }))
const oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT'), originalConfig = useAIConfigStore.getState()
const author = '作者原文 {keep} e\u0301 😀', preset: AIConfigPreset = { id: 'local.synthetic', name: author, config: { provider: 'custom', model: 'author-model', apiKey: '', baseUrl: 'https://i18n.invalid/v1', maxTokens: 1000, temperature: 0.4 } }
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
beforeEach(async () => {
  await db.delete(); await db.open(); await changeLanguage('en')
  for (const mock of [models, releases, scope, open, list, search, read, evidence]) mock.mockReset()
  useAIConfigStore.setState({ config: { ...preset.config }, presets: [preset], taskRoutes: {}, activePresetId: null, editingPresetId: null, rememberApiKey: false, embedding: { ...originalConfig.embedding, enabled: false } })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN'); useAIConfigStore.setState(originalConfig, true); db.close() })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })
const text = (key: `/source_${string}`) => getProjectCopy().text(key)
const select = async (node: HTMLSelectElement, value: string) => act(async () => { node.value = value; node.dispatchEvent(new Event('change', { bubbles: true })) })
const type = async (node: HTMLInputElement, value: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) })
const snapshot = () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))

it('keeps task routes and strategy IDs while all nested captions, descriptions and aria labels switch together', async () => {
  type Props = Parameters<typeof AITaskRoutingSection>[0]
  const route = vi.fn(), context = vi.fn(), budget = vi.fn(), quality = vi.fn()
  function Harness() {
    const [routes, setRoutes] = useState<Props['routes']>({ creation: preset.id }), [profiles, setProfiles] = useState({ ...DEFAULT_AGENT_CONTEXT_PROFILES })
    const [team, setTeam] = useState<Props['teamBudgetProfile']>('service-capacity'), [mode, setMode] = useState<Props['creativeQualityMode']>('balanced')
    return <AITaskRoutingSection presets={[preset]} routes={routes} contextProfiles={profiles} teamBudgetProfile={team} creativeQualityMode={mode}
      onSetRoute={(id, value) => { route(id, value); setRoutes(prior => ({ ...prior, [id]: value })) }}
      onSetContextProfile={(id, value) => { context(id, value); setProfiles(prior => ({ ...prior, [id]: value })) }}
      onSetTeamBudgetProfile={value => { budget(value); setTeam(value) }} onSetCreativeQualityMode={value => { quality(value); setMode(value) }}/>
  }
  await act(async () => root.render(<Harness/>))
  const inputs = [...host.querySelectorAll<HTMLSelectElement>('select')], creation = host.querySelector<HTMLSelectElement>('.ai-routing-general select')!
  expect(creation.value).toBe(preset.id); expect(creation.selectedOptions[0].textContent).toContain(author)
  await select(creation, '')
  const controls = host.querySelectorAll<HTMLSelectElement>('.ai-team-controls select'), profile = host.querySelector<HTMLSelectElement>('select[title]')!
  await select(controls[0], 'refine'); await select(controls[1], 'expanded'); await select(profile, 'lean')
  expect(route).toHaveBeenCalledExactlyOnceWith('creation', null); expect(quality).toHaveBeenCalledExactlyOnceWith('refine'); expect(budget).toHaveBeenCalledExactlyOnceWith('expanded')
  expect(context).toHaveBeenCalledOnce(); expect(context.mock.calls[0][1]).toBe('lean')
  const english = host.textContent, titles = inputs.map(node => node.getAttribute('aria-label'))
  expect(english?.split(author).join('')).not.toMatch(/\p{Script=Han}/u)
  await act(async () => { await changeLanguage('de') })
  expect([...host.querySelectorAll('select')]).toEqual(inputs); expect(creation.value).toBe(''); expect(controls[0].value).toBe('refine'); expect(controls[1].value).toBe('expanded'); expect(profile.value).toBe('lean')
  expect(host.textContent).not.toBe(english); expect(host.textContent?.split(author).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(inputs.map(node => node.getAttribute('aria-label'))).not.toEqual(titles)
  expect(route).toHaveBeenCalledOnce(); expect(context).toHaveBeenCalledOnce(); expect(quality).toHaveBeenCalledOnce(); expect(budget).toHaveBeenCalledOnce()
})

it('uses native provider hints and retained model-list feedback without changing connection fields or re-requesting', async () => {
  const canonical = JSON.stringify(PROVIDER_OPTIONS.map(({ value, cors }) => ({ value, cors }))), descriptors = PROVIDER_OPTIONS.map(option => Object.getOwnPropertyDescriptors(option))
  await act(async () => root.render(<DialogProvider><AIConfigPanel/></DialogProvider>))
  const provider = [...host.querySelectorAll<HTMLSelectElement>('select')].find(node => [...node.options].some(option => option.value === 'codex'))!
  expect([...provider.options].map(option => option.value)).toEqual(PROVIDER_OPTIONS.map(option => option.value))
  expect(provider.value).toBe('custom'); expect([...provider.options].map(option => option.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  const refresh = [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.title === text('/source_cbfe3a65c4b8d42ed5512a15'))
    ?? [...host.querySelectorAll<HTMLButtonElement>('button[title]')].find(node => node.querySelector('svg.lucide-refresh-cw'))!
  expect(refresh).toBeDefined(); models.mockResolvedValueOnce([])
  await act(async () => refresh.click())
  expect(models).toHaveBeenCalledOnce()
  const copy = new ProjectCopyText('/source_38dfc4d8f6f59f8e1c585f76', '服务返回了空模型列表；仍可手动填写模型名')
  const feedback = [...host.querySelectorAll('p')].find(node => node.textContent === copy.formatNative('en'))!
  expect(feedback).toBeDefined(); const english = feedback.textContent, before = { ...useAIConfigStore.getState().config }
  await act(async () => { await changeLanguage('fr') })
  expect(provider.isConnected).toBe(true); expect(provider.value).toBe('custom'); expect(feedback.textContent).toBe(copy.formatNative('fr')); expect(feedback.textContent).not.toBe(english)
  expect(models).toHaveBeenCalledOnce(); expect(useAIConfigStore.getState().config).toEqual(before); expect(JSON.stringify(PROVIDER_OPTIONS.map(({ value, cors }) => ({ value, cors })))).toBe(canonical); expect(PROVIDER_OPTIONS.map(option => Object.getOwnPropertyDescriptors(option))).toEqual(descriptors)
})

it('switches nine wizard step captions while preserving step indices, button identity and original form value', async () => {
  const value = createDefaultTtrpgProductionWizardValueV2(), before = JSON.stringify(value), onChange = vi.fn(), onStepChange = vi.fn()
  await act(async () => root.render(<TtrpgProductionWizard scope={null} value={value} onChange={onChange} onStepChange={onStepChange} sourceOptions={null} sourceSelection={null}/>))
  const nav = [...host.querySelectorAll<HTMLElement>('[aria-label]')].find(node => node.getAttribute('aria-label') === text('/source_d1d34095afbe62dd5d90cb56'))!
  const buttons = [...nav.querySelectorAll<HTMLButtonElement>('button')]
  expect(buttons).toHaveLength(9); expect(buttons.map(node => node.title).join('')).not.toMatch(/\p{Script=Han}/u)
  await act(async () => buttons[7].click()); expect(onStepChange).toHaveBeenCalledExactlyOnceWith(7)
  const english = buttons.map(node => node.title)
  await act(async () => { await changeLanguage('it') })
  expect([...nav.querySelectorAll('button')]).toEqual(buttons); expect(buttons.map(node => node.title)).not.toEqual(english)
  expect(buttons.map(node => node.title).join('')).not.toMatch(/\p{Script=Han}/u); expect(buttons[7].className).toContain('bg-accent'); expect(buttons[8].className).toContain('bg-border')
  expect(onStepChange).toHaveBeenCalledOnce(); expect(onChange).not.toHaveBeenCalled(); expect(JSON.stringify(value)).toBe(before)
})

it('switches world resource type and fixed JSON labels without re-reading or changing author content, query or original evidence', async () => {
  const owned = { projectId: 1, worldId: 1, workId: 1 }, content = JSON.stringify({ name: author, background: author, roleWeight: author, content: author, customAuthorKey: author })
  const descriptor = { resourceKey: 'character.original', kind: 'character', title: author, shortSummary: author, sourceRefs: [], contentRevision: 2, contentHash: 'original.hash', relations: [] }
  scope.mockResolvedValue(owned); releases.mockResolvedValue([{ id: 9, version: 1, label: author }])
  open.mockResolvedValue({ version: 3, opened: { scope: owned, description: { identity: { worldCode: 'original.world', releaseVersion: 1, workTitle: author, releaseHash: 'release.original', sourceManifestHash: 'source.original' }, capabilities: [] } } })
  let finishRead!: (value: { content: string; sourceRefs: never[] }) => void
  list.mockResolvedValue({ items: [descriptor], nextCursor: null }); read.mockImplementation(() => new Promise(resolve => { finishRead = resolve }))
  const before = await snapshot(), original = JSON.stringify(descriptor)
  await act(async () => root.render(<WorldResourceBrowser projectId={1} worldId={1} onVersions={vi.fn()}/>))
  const resource = host.querySelector<HTMLButtonElement>('.we-resource-list button')!
  expect(resource).not.toBeNull(); await act(async () => resource.click())
  const loading = host.querySelector('pre.we-evidence')!
  expect(loading.textContent).toBe(text('/source_346ff60e6c7c51814d92ae38'))
  await act(async () => { await changeLanguage('de') })
  expect(host.querySelector('pre.we-evidence')).toBe(loading); expect(loading.textContent).toBe(text('/source_346ff60e6c7c51814d92ae38'))
  expect(read).toHaveBeenCalledOnce()
  await act(async () => { await changeLanguage('en'); finishRead({ content, sourceRefs: [] }) })
  const rendered = host.querySelector('pre.we-evidence')!, nativeBefore = rendered.textContent, raw = [...host.querySelectorAll('pre.we-evidence')].find(node => node.textContent === content)!
  expect(rendered.textContent).toContain(author); expect(rendered.textContent).not.toContain('名称：'); expect(raw).toBeDefined()
  expect(rendered.textContent).toContain(registeredFieldFirstLabelText('en', 'characters', 'roleWeight'))
  expect(rendered.textContent).not.toContain('戏份：')
  const query = host.querySelector<HTMLInputElement>('input')!; await type(query, author)
  const selectors = [...host.querySelectorAll('select')], values = selectors.map(node => [...node.options].map(option => option.value)), reads = read.mock.calls.length, lists = list.mock.calls.length, opens = open.mock.calls.length
  await act(async () => { await changeLanguage('es') })
  expect(rendered.textContent).not.toBe(nativeBefore); expect(rendered.textContent).toContain(author); expect(raw.textContent).toBe(content)
  expect(rendered.textContent).toContain(registeredFieldFirstLabelText('es', 'characters', 'roleWeight'))
  expect(query.value).toBe(author); expect([...host.querySelectorAll('select')]).toEqual(selectors); expect(selectors.map(node => [...node.options].map(option => option.value))).toEqual(values)
  expect(read).toHaveBeenCalledTimes(reads); expect(list).toHaveBeenCalledTimes(lists); expect(open).toHaveBeenCalledTimes(opens); expect(search).not.toHaveBeenCalled(); expect(evidence).not.toHaveBeenCalled()
  expect(JSON.stringify(descriptor)).toBe(original); expect(await snapshot()).toEqual(before)
})


it('loads every canonical model label and description from all six columns without changing the metadata', async () => {
  const original = JSON.stringify(PROVIDER_MODELS)
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale)
    for (const [provider, options] of Object.entries(PROVIDER_MODELS)) for (const [index, option] of options.entries()) {
      const copy = getProviderModelCopy(provider, option.value, index)!
      expect(copy).toBeDefined()
      if (locale === 'zh-CN') expect(copy).toEqual({ label: option.label, ...(option.desc === undefined ? {} : { desc: option.desc }) })
      else expect([copy.label, copy.desc ?? ''].join('')).not.toMatch(/\p{Script=Han}/u)
    }
  }
  expect(JSON.stringify(PROVIDER_MODELS)).toBe(original)
  const duplicateIndices = PROVIDER_MODELS.agnes.flatMap((option, index) => option.value === 'agnes-3.0-flash' ? [index] : [])
  expect(duplicateIndices).toHaveLength(2)
  expect(getProviderModelCopy('agnes', 'agnes-3.0-flash')).toEqual(getProviderModelCopy('agnes', 'agnes-3.0-flash', duplicateIndices[0]))
  expect(getProviderModelCopy('agnes', 'agnes-3.0-flash', duplicateIndices[0])!.desc).not.toBe(getProviderModelCopy('agnes', 'agnes-3.0-flash', duplicateIndices[1])!.desc)
  expect(getProviderModelCopy('custom', author)).toBeUndefined()
  expect(getProviderModelCopy('deepseek', author)).toBeUndefined()
  expect(getProviderModelCopy('__proto__', author)).toBeUndefined()
}, 20000)

it('re-displays model help in the selected language while retaining model IDs and stored connection values', async () => {
  useAIConfigStore.setState({ config: { ...preset.config, provider: 'deepseek', model: 'deepseek-v4-flash' } })
  await act(async () => root.render(<DialogProvider><AIConfigPanel/></DialogProvider>))
  const description = getProviderModelCopy('deepseek', 'deepseek-v4-flash')!.desc!
  const paragraph = [...host.querySelectorAll('p')].find(p => p.textContent === description)!
  expect(paragraph).toBeDefined()
  const model = host.querySelector<HTMLSelectElement>('select[title="deepseek-v4-flash"]')!, values = [...model.options].map(o => o.value)
  const before = JSON.stringify(useAIConfigStore.getState().config)
  await act(async () => { await changeLanguage('de') })
  expect(paragraph.isConnected).toBe(true); expect(paragraph.textContent).toBe(getProviderModelCopy('deepseek', 'deepseek-v4-flash')!.desc)
  expect(paragraph.textContent).not.toBe(description); expect(model.value).toBe('deepseek-v4-flash')
  expect([...model.options].map(o => o.value)).toEqual(values); expect(JSON.stringify(useAIConfigStore.getState().config)).toBe(before)
  expect(models).not.toHaveBeenCalled()
})

it('refreshes only grader-option captions on language changes and preserves canonical model values and author preset names', async () => {
  const presets: AIConfigPreset[] = [
    { ...preset, id: 'generator.synthetic', name: author, config: { ...preset.config, provider: 'agnes', model: 'agnes-2.5-flash' } },
    { ...preset, id: 'grader.synthetic', name: 'deepseek-v4 ' + author, config: { ...preset.config, provider: 'doubao', model: 'doubao-seed-2-0-lite-260428' } },
  ]
  useAIConfigStore.setState({ presets })
  await act(async () => root.render(<DialogProvider><RacesGatewayEvalPanel/></DialogProvider>))
  const picker = [...host.querySelectorAll<HTMLSelectElement>('select')].find(s => [...s.options].some(o => o.value === 'doubao-seed-2-0-lite-260428'))!
  expect(picker).toBeDefined()
  const before = JSON.stringify(useAIConfigStore.getState().presets), values = [...picker.options].map(o => o.value), selected = picker.value
  expect(picker.options[0].textContent).toBe(getProviderModelCopy('doubao', values[0], 0)!.label)
  await act(async () => { await changeLanguage('de') })
  expect(picker.isConnected).toBe(true); expect([...picker.options].map(o => o.value)).toEqual(values); expect(picker.value).toBe(selected)
  for (const [index, option] of [...picker.options].entries()) expect(option.textContent).toBe(getProviderModelCopy('doubao', option.value, index)!.label)
  expect([...picker.options].map(o => o.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify(useAIConfigStore.getState().presets)).toBe(before); expect(models).not.toHaveBeenCalled()
})
