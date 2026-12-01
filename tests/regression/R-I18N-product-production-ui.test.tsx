import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ProductProductionStudio from '../../src/components/product/ProductProductionStudio'
import { getLang, setLang } from '../../src/i18n'
import type { LangCode } from '../../src/i18n/catalog'
import {
  PRODUCT_PRODUCTION_MESSAGES as messages, productProductionLabels, productProductionSourceFacets,
  productProductionStatusLabel, productProductionArtifactLabel, productProductionTaskPresentation,
} from '../../src/i18n/product-production'
import legacy from '../fixtures/i18n/product-production-labels-20261202.json'
import { db } from '../../src/lib/db/schema'
import { seedCurrentProductWorld } from '../helpers/current-product-world'
import { listProductProductionWorkspaceV1, compileProductProductionBriefV3, runAuthorizedProductProductionV1 } from '../../src/lib/product-production/service'

vi.mock('../../src/lib/product-production/service', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/lib/product-production/service')>()
  return { ...actual, listProductProductionWorkspaceV1: vi.fn(actual.listProductProductionWorkspaceV1),
    compileProductProductionBriefV3: vi.fn(actual.compileProductProductionBriefV3),
    runAuthorizedProductProductionV1: vi.fn(actual.runAuthorizedProductProductionV1) }
})
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement | undefined, root: Root | undefined
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1')
  localStorage.clear(); setLang('en'); await db.delete(); await db.open()
  vi.mocked(listProductProductionWorkspaceV1).mockClear(); vi.mocked(compileProductProductionBriefV3).mockClear(); vi.mocked(runAuthorizedProductProductionV1).mockClear()
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount()); host?.remove(); host = undefined; root = undefined
  await db.delete(); localStorage.clear(); setLang('zh-CN'); history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllEnvs()
})
function button(label: string) {
  const result = [...host!.querySelectorAll('button')].find(node => node.textContent?.trim() === label)
  expect(result, label).toBeDefined(); return result!
}
function control(label: string) {
  const wrapper = [...host!.querySelectorAll('label')].find(node => node.textContent?.startsWith(label))!
  expect(wrapper, label).toBeDefined(); return wrapper.querySelector('input,textarea,select') as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
}
async function fill(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    const prototype = input.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function mount() {
  const owned = await seedCurrentProductWorld('Original world sources')
  const release = (await db.worldReleases.toArray()).find(row => row.projectId === owned.scope.projectId && row.worldId === owned.scope.worldId)!
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => root!.render(<ProductProductionStudio scope={owned.scope}
    initialProduct="avg" allowedProducts={['text-adventure', 'avg', 'text-open-world']}
    initialSource={{ schema: 'storyforge.product-production-handoff', version: 1, productType: 'avg', worldReleaseId: release.id!, worldContentHash: release.contentHash }} />))
  await vi.waitFor(() => expect(button(messages.en.analyzePlayableStartingPoints456).disabled).toBe(false))
  return { owned, release }
}

it('preserves the independently captured Chinese labels and all original machine identities', () => {
  expect(productProductionLabels('zh-CN')).toEqual(legacy.products)
  expect(productProductionSourceFacets('zh-CN')).toEqual(legacy.facets)
  for (const [key, label] of Object.entries(legacy.statuses)) expect(productProductionStatusLabel(key, 'zh-CN')).toBe(label)
  for (const [key, label] of Object.entries(legacy.artifacts)) expect(productProductionArtifactLabel(key, 'zh-CN')).toBe(label)
  for (const [key, value] of Object.entries(legacy.tasks)) expect(productProductionTaskPresentation(key, 'zh-CN')).toEqual(value)
})

it('renders the same known labels, numbered tasks and unknown machine codes in each language', () => {
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    for (const code of Object.keys(legacy.statuses)) {
      const text = productProductionStatusLabel(code, locale)
      expect(text).not.toMatch(/\p{Script=Han}/u)
      if (code.startsWith('unknown.')) expect(text).toBe(code)
    }
    for (const key of Object.keys(legacy.tasks)) {
      const text = productProductionTaskPresentation(key, locale)
      expect(text.label + text.owner).not.toMatch(/\p{Script=Han}/u)
      expect(text.label + text.owner).not.toMatch(/\{p\d\}|undefined/)
      if (key.startsWith('unknown.')) expect(text.label).toBe(key)
    }
    expect(productProductionArtifactLabel('content.scene-script.act-3.part-2', locale)).toContain('3')
    expect(productProductionArtifactLabel('content.scene-script.act-3.part-2', locale)).toContain('2')
    expect(productProductionSourceFacets(locale).map(row => row.slice(0, 2))).toEqual(legacy.facets.map(row => row.slice(0, 2)))
  }
})

it('uses one English source-selection and brief compilation path without starting production', async () => {
  const { owned, release } = await mount()
  const sourcesBefore = await db.worldReleases.get(release.id!)
  const title = 'Author title {raw} e\u0301'
  await fill(control(messages.en.gameTitle382) as HTMLInputElement, title)
  await fill(control(messages.en.playerRoleProtagonist392) as HTMLInputElement, 'An investigator')
  await fill(control(messages.en.yourOpeningActAndMainGoal400) as HTMLTextAreaElement, 'Find the missing lighthouse keeper before dawn.')
  await act(async () => button(messages.en.analyzePlayableStartingPoints456).click())
  await vi.waitFor(() => expect(host!.textContent).toContain(messages.en.editTheFrozenMaterialsForThisGame462))
  await act(async () => button(messages.en.generateStrictBrief457).click())
  await vi.waitFor(() => expect(host!.textContent).toContain(messages.en.briefV3ReviewSummary465))
  expect(compileProductProductionBriefV3).toHaveBeenCalledTimes(1)
  expect(vi.mocked(compileProductProductionBriefV3).mock.calls[0][0]).toMatchObject({
    playerRole: 'An investigator', openingSituation: 'Find the missing lighthouse keeper before dawn.',
    contentBoundaries: [messages.en.doNotGenerateUnauthorizedExplicitOrHateful161],
  })
  expect(control(messages.en.gameTitle382).value).toBe(title)
  expect(host!.querySelector('[data-testid="product-production-source-selection-summary"]')?.textContent).toContain(messages.en.characters7)
  expect(await db.worldReleases.get(release.id!)).toEqual(sourcesBefore)
  expect(await db.productBuilds.where('workId').equals(owned.scope.workId).count()).toBe(0)
  expect(runAuthorizedProductProductionV1).not.toHaveBeenCalled()
})

it('switches the same creation form and untouched default without rereading or writing; explicit author edits stay verbatim', async () => {
  await mount()
  const input = control(messages.en.gameTitle382) as HTMLInputElement
  const boundary = control(messages.en.contentBoundaries455) as HTMLTextAreaElement
  await fill(input, '作者原稿 e\u0301 {untouched}')
  const reads = vi.mocked(listProductProductionWorkspaceV1).mock.calls.length
  const tableCounts = await Promise.all([db.productBuilds.count(), db.productProductions.count()])
  for (const locale of ['fr', 'de', 'it', 'es'] as LangCode[]) {
    const own = messages[locale]
    await act(async () => setLang(locale))
    expect(getLang()).toBe(locale)
    expect(control(own.gameTitle382)).toBe(input)
    expect(control(own.contentBoundaries455)).toBe(boundary)
    expect(input.value).toBe('作者原稿 e\u0301 {untouched}')
    expect(boundary.value).toBe(own.doNotGenerateUnauthorizedExplicitOrHateful161)
    const types = control(own.productType369) as HTMLSelectElement
    expect([...types.options].map(option => option.value)).toEqual(['text-adventure', 'avg', 'text-open-world'])
    expect([...types.options].map(option => option.textContent)).toEqual(['text-adventure', 'avg', 'text-open-world'].map(code => productProductionLabels(locale)[code as 'avg']))
  }
  await fill(boundary, messages.es.doNotGenerateUnauthorizedExplicitOrHateful161)
  await act(async () => setLang('en'))
  expect(boundary.value).toBe(messages.es.doNotGenerateUnauthorizedExplicitOrHateful161)
  await fill(boundary, '')
  await act(async () => setLang('fr'))
  expect(boundary.value).toBe('')
  expect(vi.mocked(listProductProductionWorkspaceV1).mock.calls.length).toBe(reads)
  expect(await Promise.all([db.productBuilds.count(), db.productProductions.count()])).toEqual(tableCounts)
  expect(compileProductProductionBriefV3).not.toHaveBeenCalled()
  expect(runAuthorizedProductProductionV1).not.toHaveBeenCalled()
})
