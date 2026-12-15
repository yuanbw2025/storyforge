import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ProductProductionStudio from '../../src/components/product/ProductProductionStudio'
import { changeLanguage, getLang } from '../../src/i18n'
import {
  PRODUCT_PRODUCTION_MESSAGES as messages, productProductionLabels, productProductionSourceFacets,
  productProductionStatusLabel, productProductionLaneLabel, productProductionCommandLabel, productProductionArtifactLabel, productProductionTaskPresentation, productProductionText,
  productProductionMessage as notice, productProductionUiDisplay, ProductProductionUiError, productProductionFailureDisplay,
} from '../../src/i18n/product-production'
import legacy from '../fixtures/i18n/product-production-labels-20261202.json'
import { db } from '../../src/lib/db/schema'
import { seedCurrentProductWorld } from '../helpers/current-product-world'
import { seedTextAdventureMediaRevisionWorkbenchV1 } from '../helpers/text-adventure-media-revision-workbench'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import { listProductProductionWorkspaceV1, compileProductProductionBriefV3, runAuthorizedProductProductionV1, createProductProductionWithBriefV1, beginProductProductionEvolutionV1, consultProductProductionStartV1, productStartingPointContentV1 } from '../../src/lib/product-production/service'

vi.mock('../../src/lib/product-production/service', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/lib/product-production/service')>()
  return { ...actual, listProductProductionWorkspaceV1: vi.fn(actual.listProductProductionWorkspaceV1),
    compileProductProductionBriefV3: vi.fn(actual.compileProductProductionBriefV3),
    runAuthorizedProductProductionV1: vi.fn(actual.runAuthorizedProductProductionV1),
    createProductProductionWithBriefV1: vi.fn(actual.createProductProductionWithBriefV1),
    consultProductProductionStartV1: vi.fn(actual.consultProductProductionStartV1),
    beginProductProductionEvolutionV1: vi.fn(actual.beginProductProductionEvolutionV1) }
})
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement | undefined, root: Root | undefined
beforeEach(async () => {
  history.replaceState(null, '', '/')
  localStorage.clear(); await changeLanguage('en'); await db.delete(); await db.open()
  vi.mocked(listProductProductionWorkspaceV1).mockClear(); vi.mocked(compileProductProductionBriefV3).mockClear(); vi.mocked(runAuthorizedProductProductionV1).mockClear(); vi.mocked(createProductProductionWithBriefV1).mockClear(); vi.mocked(beginProductProductionEvolutionV1).mockClear(); vi.mocked(consultProductProductionStartV1).mockClear()
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount()); host?.remove(); host = undefined; root = undefined
  await db.delete(); localStorage.clear(); await changeLanguage('zh-CN'); history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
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
async function mount(skipReady = false) {
  const owned = await seedCurrentProductWorld('Original world sources')
  const release = (await db.worldReleases.toArray()).find(row => row.projectId === owned.scope.projectId && row.worldId === owned.scope.worldId)!
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => root!.render(<ProductProductionStudio scope={owned.scope}
    initialProduct="avg" allowedProducts={['text-adventure', 'avg', 'text-open-world']}
    initialSource={{ schema: 'storyforge.product-production-handoff', version: 1, productType: 'avg', worldReleaseId: release.id!, worldContentHash: release.contentHash }} />))
  if (!skipReady) await vi.waitFor(() => expect(button(messages.en.analyzePlayableStartingPoints456).disabled).toBe(false))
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
    expect(productProductionLaneLabel('toString', locale)).toBe('toString')
    expect(productProductionCommandLabel('unknown.command', locale)).toBe('unknown.command')
    expect(productProductionCommandLabel('toString', locale)).toBe('toString')
    expect(productProductionSourceFacets(locale).map(row => row.slice(0, 2))).toEqual(legacy.facets.map(row => row.slice(0, 2)))
  }
})

it('switches a missing character visual plan notice in place without starting a production', async () => {
  const owned = await seedCurrentProductWorld('Visual setup')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => root!.render(<ProductProductionStudio scope={owned.scope}
    initialProduct="character-interaction" allowedProducts={['character-interaction']} />))
  const key = '/source_f68bed524489cfe54666e929'
  await vi.waitFor(() => expect(host!.textContent).toContain(projectCopyTranslator('en').text(key)))
  const calls = vi.mocked(listProductProductionWorkspaceV1).mock.calls.length
  await act(async () => { await changeLanguage('fr') })
  expect(host!.textContent).toContain(projectCopyTranslator('fr').text(key))
  expect(vi.mocked(listProductProductionWorkspaceV1).mock.calls.length).toBe(calls)
  expect(createProductProductionWithBriefV1).not.toHaveBeenCalled()
  expect(runAuthorizedProductProductionV1).not.toHaveBeenCalled()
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
  const summary = host!.querySelector('[data-testid="product-production-brief-summary"]')!
  for (const locale of ['fr', 'de', 'it', 'es'] as const) {
    await act(async () => { expect(await changeLanguage(locale)).toBe(true) })
    expect(host!.querySelector('[data-testid="product-production-brief-summary"]')).toBe(summary)
    expect(summary.textContent).toContain(messages[locale].summaryExperience)
    expect(summary.textContent).toContain(messages[locale].summaryCompletion)
    expect(summary.textContent).toContain('Find the missing lighthouse keeper before dawn.')
    expect(summary.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  expect(compileProductProductionBriefV3).toHaveBeenCalledTimes(1)

  expect(await db.worldReleases.get(release.id!)).toEqual(sourcesBefore)
  expect(await db.productBuilds.where('workId').equals(owned.scope.workId).count()).toBe(0)
  expect(runAuthorizedProductProductionV1).not.toHaveBeenCalled()
})

it('updates the adventure instruction in place until it is edited, including an explicit clear', async () => {
  await mount()
  const types = control(messages.en.productType369)
  await act(async () => { types.value = 'text-adventure'; types.dispatchEvent(new Event('change', {bubbles: true})) })
  const target = () => host!.querySelector<HTMLTextAreaElement>('[data-testid="text-adventure-production-wizard"] textarea')!
  const field = target()
  const reads = vi.mocked(listProductProductionWorkspaceV1).mock.calls.length
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    await act(async () => { expect(await changeLanguage(locale)).toBe(true) })
    expect(target()).toBe(field)
    expect(field.value).toBe(getProjectCopy(locale).text('/source_cdd5d3fa915eca4f4d7e8665'))
  }
  await fill(field, 'A note · 作者原文 {p0}')
  await act(async () => { await changeLanguage('en') })
  expect(field.value).toBe('A note · 作者原文 {p0}')
  await fill(field, '')
  await act(async () => { await changeLanguage('de') })
  expect(field.value).toBe('')
  expect(listProductProductionWorkspaceV1).toHaveBeenCalledTimes(reads)
  expect(compileProductProductionBriefV3).not.toHaveBeenCalled()
})

it('switches untouched software defaults and keeps authored or empty input without rereading or writing', async () => {
  await mount()
  const input = control(messages.en.gameTitle382) as HTMLInputElement
  const boundary = control(messages.en.contentBoundaries455) as HTMLTextAreaElement
  await fill(input, '作者原稿 e\u0301 {untouched}')
  const initialBoundary = boundary.value
  expect(initialBoundary).toBe(messages.en.doNotGenerateUnauthorizedExplicitOrHateful161)
  const reads = vi.mocked(listProductProductionWorkspaceV1).mock.calls.length
  const tableCounts = await Promise.all([db.productBuilds.count(), db.productProductions.count()])
  await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
  expect(getLang()).toBe('fr')
  expect(control(messages.fr.gameTitle382)).toBe(input)
  expect(control(messages.fr.contentBoundaries455)).toBe(boundary)
  expect(input.value).toBe('作者原稿 e\u0301 {untouched}')
  expect(boundary.value).toBe(messages.fr.doNotGenerateUnauthorizedExplicitOrHateful161)
  const types = control(messages.fr.productType369) as HTMLSelectElement
  expect([...types.options].map(option => option.value)).toEqual(['text-adventure', 'avg', 'text-open-world'])
  expect([...types.options].map(option => option.textContent)).toEqual(['text-adventure', 'avg', 'text-open-world'].map(code => productProductionLabels('fr')[code as 'avg']))
  const authoredBoundary = '作者边界 e\u0301 {raw}'
  await fill(boundary, authoredBoundary)
  await act(async () => { expect(await changeLanguage('en')).toBe(true) })
  expect(boundary.value).toBe(authoredBoundary)
  await fill(boundary, '')
  await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
  expect(boundary.value).toBe('')
  expect(vi.mocked(listProductProductionWorkspaceV1).mock.calls.length).toBe(reads)
  expect(await Promise.all([db.productBuilds.count(), db.productProductions.count()])).toEqual(tableCounts)
  expect(compileProductProductionBriefV3).not.toHaveBeenCalled()
  expect(runAuthorizedProductProductionV1).not.toHaveBeenCalled()
})


it('formats nested transient notices without translating original reply text or losing known error identity', () => {
  const original = '原始回答 {p0} e\u0301'
  const value = [notice('readOnlyOriginalRequestLookup246', { p0: 'completed', p1: notice('originalLocalReceipt248') }),
    notice('requestModelActualUsage250', { p0: 'request-original', p1: 'model-original', p2: '42', p3: original })]
  const error = new ProductProductionUiError(notice('selectAWorldreleaseAndAGameStarting181'))
  expect(error.message).toBe(messages['zh-CN'].selectAWorldreleaseAndAGameStarting181)
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const output = productProductionUiDisplay(value, locale)
    expect(output).toContain(original)
    expect(output).toContain(messages[locale].originalLocalReceipt248)
    expect(output).toContain('request-original')
    expect(output.replace(original, '')).not.toMatch(/\p{Script=Han}/u)
    expect(output).toContain('\n')
    expect(output).not.toContain('\\n')
    expect(productProductionFailureDisplay(error, locale)).toBe(messages[locale].selectAWorldreleaseAndAGameStarting181)
    expect(productProductionText(locale, 'summaryOfflineDays', { count: 1 })).toContain('1')
    expect(productProductionText(locale, 'summaryOfflineDays', { count: 2 })).toContain('2')
  }
})

it('keeps generated defaults and a pending save stable across display changes without another call or changing the frozen brief', async () => {
  const { owned } = await mount()
  await act(async () => button(messages.en.analyzePlayableStartingPoints456).click())
  await vi.waitFor(() => expect(host!.textContent).toContain(messages.en.editTheFrozenMaterialsForThisGame462))
  const title = control(messages.en.gameTitle382) as HTMLInputElement
  const role = control(messages.en.playerRoleProtagonist392) as HTMLInputElement
  const originalTitle = title.value
  const { suggestions } = await vi.mocked(consultProductProductionStartV1).mock.results[0].value as Awaited<ReturnType<typeof consultProductProductionStartV1>>
  const selected = suggestions.find(item => item.recommendedProductTypes.includes('avg')) ?? suggestions[0]
  const sourceTitle = productProductionUiDisplay(productStartingPointContentV1(selected, 'title'), 'en')
  expect(originalTitle).toBe(messages.en.game175.replace('{p0}', sourceTitle))
  const opening = control(messages.en.yourOpeningActAndMainGoal400) as HTMLTextAreaElement
  expect(role.value).toMatch(/^Play /)
  const originalRole = role.value, originalOpening = opening.value
  const reads = vi.mocked(listProductProductionWorkspaceV1).mock.calls.length
  await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
  expect(control(messages.fr.gameTitle382)).toBe(title)
  expect(title.value).toBe(originalTitle)
  expect(role.value).toBe(originalRole)
  expect(opening.value).toBe(originalOpening)
  expect(host!.textContent).toContain(messages.fr.stateReverifiedAgainstThePersistedProjection172)
  expect(vi.mocked(listProductProductionWorkspaceV1).mock.calls.length).toBe(reads)
  expect(consultProductProductionStartV1).toHaveBeenCalledTimes(1)
  await act(async () => { expect(await changeLanguage('en')).toBe(true) })
  expect(role.value).toBe(originalRole)
  expect(opening.value).toBe(originalOpening)
  await act(async () => button(messages.en.generateStrictBrief457).click())
  await vi.waitFor(() => expect(host!.textContent).toContain(messages.en.briefV3ReviewSummary465))
  const actual = await vi.importActual<typeof import('../../src/lib/product-production/service')>('../../src/lib/product-production/service')
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  let saved: number | undefined
  vi.mocked(createProductProductionWithBriefV1).mockImplementationOnce(async input => {
    const id = await actual.createProductProductionWithBriefV1(input)
    saved = id; await gate; return id
  })
  await act(async () => button(messages.en.saveBriefRevision198).click())
  await vi.waitFor(() => expect(saved).toBeDefined())
  const stored = await db.productProductions.get(saved!)
  const briefBefore = await db.productProductionBriefs.toArray()
  await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
  expect(title.value).toBe(originalTitle)
  expect(host!.querySelector('[data-testid="product-production-command-activity"]')?.textContent).toContain(messages.fr.waitingForADurableReceipt169)
  release()
  await vi.waitFor(() => expect(host!.textContent).toContain(messages.fr.productionAndBriefRevisionSavedNoBuild197))
  expect(createProductProductionWithBriefV1).toHaveBeenCalledTimes(1)
  expect(compileProductProductionBriefV3).toHaveBeenCalledTimes(1)
  expect((await db.productProductions.get(saved!))?.title).toBe(stored?.title)
  expect(await db.productProductionBriefs.toArray()).toEqual(briefBefore)
  expect(await db.productBuilds.where('workId').equals(owned.scope.workId).count()).toBe(0)
  expect(runAuthorizedProductProductionV1).not.toHaveBeenCalled()
})

it('localizes an unknown workspace failure and retains the original diagnostic in a closed disclosure', async () => {
  const error = new Error('原始服务故障 {private-original}')
  vi.mocked(listProductProductionWorkspaceV1).mockRejectedValueOnce(error)
  await mount(true)
  await vi.waitFor(() => expect(host!.querySelector('[role=alert]')).not.toBeNull())
  const alert = host!.querySelector('[role=alert]')!
  expect(alert.textContent).toContain(messages.en.operationFailed)
  const diagnostic = alert.querySelector('details')!
  expect(diagnostic.open).toBe(false)
  expect(diagnostic.querySelector('pre')?.textContent).toBe(error.message)
  const reads = vi.mocked(listProductProductionWorkspaceV1).mock.calls.length
  await act(async () => { expect(await changeLanguage('de')).toBe(true) })
  expect(alert.textContent).toContain(messages.de.operationFailed)
  expect(diagnostic.open).toBe(false)
  expect(diagnostic.querySelector('pre')?.textContent).toBe(error.message)
  expect(vi.mocked(listProductProductionWorkspaceV1).mock.calls.length).toBe(reads)
})


it('sends one English visual-repair brief through the real service while foreign display and rights drafts keep the same operation', async () => {
  const NativeURL = URL
  vi.stubGlobal('URL', class extends NativeURL {
    static createObjectURL() { return 'blob:local-media-fixture' }
    static revokeObjectURL() {}
  })
  const f = await seedTextAdventureMediaRevisionWorkbenchV1('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X8WgWQAAAABJRU5ErkJggg==')
  await db.productBuilds.update(f.parentBuildId, { status: 'recovery-required', failureJson: JSON.stringify({ taskKey: 'media.requirements', code: 'task-executor-failed', detail: 'Visual contract fixture' }) })
  await db.productProductions.update(f.productionId, { status: 'producing' })
  const priorBrief = (await db.productProductionBriefs.where('productionId').equals(f.productionId).toArray()).slice(-1)[0]!
  const priorWorld = await db.worldReleases.toArray()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => root!.render(<ProductProductionStudio scope={f.scope} initialProductionId={f.productionId}
    initialProduct="text-adventure" allowedProducts={['text-adventure']} />))
  await vi.waitFor(() => expect(button(messages.en.rebuildMediaPlanningBrief637).disabled).toBe(false))
  await vi.waitFor(() => expect(host!.textContent).toContain(messages.en.authorImageLicense729))
  const license = control(messages.en.authorImageLicense729) as HTMLInputElement
  const declaration = control(messages.en.rightsDeclaration730) as HTMLInputElement
  const reads = vi.mocked(listProductProductionWorkspaceV1).mock.calls.length
  for (const locale of ['fr', 'de', 'it', 'es'] as const) {
    await act(async () => { expect(await changeLanguage(locale)).toBe(true) })
    expect(control(messages[locale].authorImageLicense729)).toBe(license)
    expect(control(messages[locale].rightsDeclaration730)).toBe(declaration)
    expect(host!.querySelector('[data-testid="text-adventure-media-authoring"]')?.textContent).toContain(messages[locale].production712)
    expect(host!.querySelector('[data-testid="product-production-version-history"]')?.textContent).toContain(messages[locale].production775)
    expect(license.value).toBe(messages[locale].originalWorkByTheAuthorLicensedFor163)
    expect(declaration.value).toBe(messages[locale].iConfirmThatIHoldTheNecessary164)
  }
  expect(vi.mocked(listProductProductionWorkspaceV1).mock.calls.length).toBe(reads)
  await fill(license, license.value)
  const explicit = license.value
  await fill(declaration, '')
  await act(async () => { expect(await changeLanguage('en')).toBe(true) })
  expect(license.value).toBe(explicit); expect(declaration.value).toBe('')
  const actual = await vi.importActual<typeof import('../../src/lib/product-production/service')>('../../src/lib/product-production/service')
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  vi.mocked(beginProductProductionEvolutionV1).mockImplementationOnce(async input => {
    await gate; return actual.beginProductProductionEvolutionV1(input)
  })
  await act(async () => button(messages.en.rebuildMediaPlanningBrief637).click())
  await vi.waitFor(() => expect(beginProductProductionEvolutionV1).toHaveBeenCalledTimes(1))
  const input = vi.mocked(beginProductProductionEvolutionV1).mock.calls[0][0]
  expect(input).toMatchObject({ productionId: f.productionId, affectedLanes: ['visual'], userText: messages.en.reviseTheCurrentTextAdventureArtRequirements291 })
  await act(async () => { expect(await changeLanguage('fr')).toBe(true) })
  release()
  const created = await vi.mocked(beginProductProductionEvolutionV1).mock.results[0].value
  expect(created.briefRevision).toBe(priorBrief.revision + 1)
  await vi.waitFor(() => expect(host!.textContent).toContain(messages.fr.visualContractRepairFormedAsBriefR292.replace('{p0}', String(created.briefRevision))))
  const rows = await db.productProductionBriefs.where('productionId').equals(f.productionId).toArray()
  const next = rows.find(row => row.revision === priorBrief.revision + 1)!
  expect(parseProductProductionBriefV3(next.briefJson).evolution).toMatchObject({ userGoal: input.userText, affectedLanes: ['visual'] })
  expect(rows.find(row => row.id === priorBrief.id)?.briefJson).toBe(priorBrief.briefJson)
  expect(rows.find(row => row.id === priorBrief.id)?.briefHash).toBe(priorBrief.briefHash)
  expect(await db.worldReleases.toArray()).toEqual(priorWorld)
  expect(await db.productBuilds.where('productionId').equals(f.productionId).count()).toBe(1)
  expect(runAuthorizedProductProductionV1).not.toHaveBeenCalled()
  expect(beginProductProductionEvolutionV1).toHaveBeenCalledTimes(1)
}, 15_000)
