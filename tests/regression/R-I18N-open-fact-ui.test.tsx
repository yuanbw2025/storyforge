import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { ProjectCopyError, ProjectCopyText } from '../../src/i18n/project-copy-value'
import { attachTtrpgFactDeskPresentation, ttrpgFactAudienceCopy, ttrpgFactKindCopy, ttrpgFactPredicateCopy, ttrpgFactScalarCopy, ttrpgFactReferenceCopy } from '../../src/i18n/ttrpg-fact-copy'
import { displayTtrpgFactText, getTtrpgFactLabels } from '../../src/i18n/ttrpg-fact-labels'
import { TTRPG_FACT_AUDIENCE_LABELS_V1 as audiences, TTRPG_FACT_KIND_LABELS_V1 as kinds, TTRPG_FACT_PREDICATE_LABELS_V1 as predicates, ttrpgOpenFactScalarLabelV1 } from '../../src/lib/ttrpg/open-fact-desk-contract'
import TtrpgOpenSemanticModelPanel from '../../src/components/ttrpg/TtrpgOpenSemanticModelPanel'
import TtrpgOpenEntityModelPanel from '../../src/components/ttrpg/TtrpgOpenEntityModelPanel'
import type { readTtrpgOpenOracleModelDeskV1 } from '../../src/lib/ttrpg/open-oracle-model-desk'
import type { readTtrpgOpenEntityModelDeskV1 } from '../../src/lib/ttrpg/open-entity-model-desk'
const producerKeys = {"entityEmpty":"/source_94b2324bfe5d7dd64c6bdad0","inventoryPlacement":"/source_75a71dcaff3d8d0800288268"} as const

const { oracleRead, normalizationRead, entityRead, oracleRepair, normalizationRepair, entityRepair } = vi.hoisted(() => ({ oracleRead: vi.fn(), normalizationRead: vi.fn(), entityRead: vi.fn(), oracleRepair: vi.fn(), normalizationRepair: vi.fn(), entityRepair: vi.fn() }))
vi.mock('../../src/lib/ttrpg/open-oracle-model-desk', async original => ({ ...await original<typeof import('../../src/lib/ttrpg/open-oracle-model-desk')>(), readTtrpgOpenOracleModelDeskV1: oracleRead, repairTtrpgOpenOracleModelDeskV1: oracleRepair }))
vi.mock('../../src/lib/ttrpg/open-normalization-model-desk', async original => ({ ...await original<typeof import('../../src/lib/ttrpg/open-normalization-model-desk')>(), readTtrpgOpenNormalizationModelDeskV1: normalizationRead, repairTtrpgOpenNormalizationModelDeskV1: normalizationRepair }))
vi.mock('../../src/lib/ttrpg/open-entity-model-desk', async original => ({ ...await original<typeof import('../../src/lib/ttrpg/open-entity-model-desk')>(), readTtrpgOpenEntityModelDeskV1: entityRead, repairTtrpgOpenEntityModelDeskV1: entityRepair }))
const oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
const input = { scope: { projectId: 1, worldId: 1, workId: 1 }, sessionId: 1, viewerKey: 'human.gm' }
const author = '作者原文 {keep} e\u0301 😀', reference = { sessionKey: 'session.original', sequence: 3 }
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
beforeEach(async () => {
  for (const mock of [oracleRead, normalizationRead, entityRead, oracleRepair, normalizationRepair, entityRepair]) mock.mockReset()
  await changeLanguage('en'); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN') })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })
const native = (key: `/source_${string}`, original: string) => displayTtrpgFactText(new ProjectCopyText(key, original))
const button = (text: string) => [...host.querySelectorAll('button')].find(node => node.textContent === text)!
const select = async (node: HTMLSelectElement, value: string) => act(async () => { node.value = value; node.dispatchEvent(new Event('change', { bubbles: true })) })
const type = async (node: HTMLInputElement | HTMLTextAreaElement, value: string) => act(async () => { Object.getOwnPropertyDescriptor(node instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) })

function semanticPage() {
  const view = { sequence: 7, catalog: [{ oracleSourceRef: reference, reviewSourceRef: reference, reviewHash: 'review.original', question: author, audience: 'gm-only' as const, snapshotHash: 'snapshot.original', recipients: [author], entities: [] }],
    canRequest: true, unavailable: '', maximumCostUsd: 1, closeWindowEpochKey: null,
    requests: [{ requestKey: 'request.original', status: 'succeeded' as const, audience: 'gm-only' as const }],
    request: { requestKey: 'request.original', status: 'succeeded' as const, local: true, modelIdentity: null, currentWindow: true, observed: true, committed: false, committedHash: null,
      oracle: author, canResume: false, canReview: true, canRepairResponse: true, canRepairReview: false, canRepairStop: false, canFinish: false,
      candidate: { candidateHash: 'candidate.original', status: 'ready' as const, interpretation: author,
        facts: [{ index: 0, subject: author, predicate: predicates.exists, object: null, value: ttrpgOpenFactScalarLabelV1(true), detail: author, audience: 'gm-only' as const, recipients: [], sources: [author], supersedes: null, supersedeReason: null }] }, review: null } }
  return attachTtrpgFactDeskPresentation(view, { unavailable: null, request: { oracle: author, facts: [{ predicate: ttrpgFactPredicateCopy('exists'), value: ttrpgFactScalarCopy(true), sources: [author], supersedes: null }] } }) satisfies NonNullable<Awaited<ReturnType<typeof readTtrpgOpenOracleModelDeskV1>>>
}

for (const purpose of ['oracle', 'normalization'] as const) it(`switches ${purpose} labels and retained feedback without re-reading, resetting consent, or changing authored decisions`, async () => {
  const page = semanticPage(), raw = JSON.stringify(page), read = purpose === 'oracle' ? oracleRead : normalizationRead, repair = purpose === 'oracle' ? oracleRepair : normalizationRepair
  read.mockResolvedValue(page); repair.mockResolvedValue(undefined)
  const perform = vi.fn(async (job: () => Promise<void>) => job())
  await act(async () => root.render(<TtrpgOpenSemanticModelPanel input={input} sequence={7} busy={false} purpose={purpose} perform={perform}/>))
  const scope = host.querySelectorAll('select')[0]!, cost = host.querySelector<HTMLInputElement>('input[type="number"]')!
  await select(scope, `${reference.sessionKey}:${reference.sequence}`)
  await type(cost, '0.17')
  const checkboxes = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')], consent = checkboxes[0]!
  await act(async () => consent.click())
  const choice = [...host.querySelectorAll<HTMLSelectElement>('select')].find(node => [...node.options].some(option => option.value === 'discard'))!
  await select(choice, 'discard')
  const reason = host.querySelector<HTMLTextAreaElement>('article textarea')!; await type(reason, author)
  const repairLabel = purpose === 'oracle' ? '/source_93d2fdbebf4e5c489b20bd58' : '/source_8cfc40d1ce0d0717ad1be4ee'
  await act(async () => button(native(repairLabel, '')).click())
  expect(repair).toHaveBeenCalledOnce(); expect(perform).toHaveBeenCalledOnce()
  const status = host.querySelector('[role="status"]')!, english = status.textContent, reads = read.mock.calls.length
  expect(status.textContent).toBe(native('/source_d8f6e2e5ca64c61173e0c16e', '原回执已核对补齐；没有重新发送。'))
  const paragraph = host.querySelector('article')!.querySelectorAll('p')[1]!
  expect(paragraph.textContent).toContain(displayTtrpgFactText(ttrpgFactPredicateCopy('exists'))); expect(paragraph.textContent).toContain(displayTtrpgFactText(ttrpgFactScalarCopy(true)))
  await act(async () => { await changeLanguage('de') })
  expect(host.querySelector('[role="status"]')).toBe(status); expect(status.textContent).not.toBe(english); expect(status.textContent).not.toMatch(/\p{Script=Han}/u)
  expect(host.querySelector('input[type="number"]')).toBe(cost); expect(cost.value).toBe('0.17'); expect(consent.checked).toBe(true)
  expect(reason.isConnected).toBe(true); expect(reason.value).toBe(author); expect(choice.value).toBe('discard')
  expect(paragraph.textContent).toContain(displayTtrpgFactText(ttrpgFactPredicateCopy('exists'))); expect(paragraph.textContent).toContain(displayTtrpgFactText(ttrpgFactScalarCopy(true)))
  expect(host.textContent).toContain(author); expect(read).toHaveBeenCalledTimes(reads); expect(repair).toHaveBeenCalledOnce(); expect(JSON.stringify(page)).toBe(raw)
  expect(Object.keys(page)).not.toContain('presentation')
})

it('renders entity placement and known failure in the selected language while keeping the original view and exact review intact', async () => {
  const legacy = { sequence: 7, requests: [], catalog: [], canRequest: false, unavailable: '原咨询目前没有可用的实体模板或创建名额。', closeWindowEpochKey: null, budget: null,
    request: { requestKey: 'entity.original', status: 'succeeded' as const, local: true, modelIdentity: null, currentWindow: true, observed: true, adopted: false, canResume: false, canRepairResponse: true, canAdopt: true, canFinish: false, canRepairStop: false, canRepairAdoption: false,
      candidate: { candidateHash: 'entity.hash', status: 'ready' as const, items: [{ kind: 'item' as const, name: author, description: author, parameterValues: [], placement: `加入${author}的库存` }], audience: 'gm-only' as const, recipients: [author] } } }
  const raw = JSON.stringify(legacy), page = attachTtrpgFactDeskPresentation(legacy, { unavailable: new ProjectCopyText(producerKeys.entityEmpty, legacy.unavailable), placements: [] as ProjectCopyText[] })
  // Use the exact registered producer keys, not text matching on authored names.
  page.presentation.placements.push(new ProjectCopyText(producerKeys.inventoryPlacement, `加入${author}的库存`, { p0: author }))
  page satisfies NonNullable<Awaited<ReturnType<typeof readTtrpgOpenEntityModelDeskV1>>>
  entityRead.mockResolvedValue(page)
  const failure = new ProjectCopyError('/source_b6ef8d88580bd9c1682532cc', '当前没有新模型起草授权。'), diagnostic = failure.message
  entityRepair.mockRejectedValue(failure)
  await act(async () => root.render(<TtrpgOpenEntityModelPanel input={input} sequence={7} busy={false} perform={async job => job()}/>))
  const checkbox = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  await act(async () => checkbox.click()); expect(checkbox.checked).toBe(true)
  const article = host.querySelector('article')!, placement = article.querySelector('p:last-child')!, english = placement.textContent
  expect(placement.textContent).toContain(author); expect(placement.textContent).not.toContain('加入')
  await act(async () => button(native('/source_1d52966086f56ef725cedc6f', '')).click())
  const error = host.querySelector('[role="alert"]')!, reads = entityRead.mock.calls.length
  expect(error.textContent).toBe(failure.formatNative('en'))
  expect(checkbox.checked).toBe(true)
  await act(async () => { await changeLanguage('fr') })
  expect(placement.textContent).not.toBe(english); expect(placement.textContent).toContain(author); expect(checkbox.checked).toBe(true)
  expect(error.textContent).toBe(failure.formatNative('fr')); expect(error.textContent).not.toMatch(/\p{Script=Han}/u); expect(failure.message).toBe(diagnostic)
  expect(entityRead).toHaveBeenCalledTimes(reads); expect(entityRepair).toHaveBeenCalledOnce(); expect(JSON.stringify(page)).toBe(raw)
})

it('reads every closed fact caption in all six locales and preserves arbitrary string and numeric content verbatim', async () => {
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale); const labels = getTtrpgFactLabels()
    for (const id of Object.keys(audiences) as Array<keyof typeof audiences>) { expect(labels.audiences[id]).toBe(ttrpgFactAudienceCopy(id).formatNative(locale)); if (locale === 'zh-CN') expect(labels.audiences[id]).toBe(audiences[id]); else expect(labels.audiences[id]).not.toMatch(/\p{Script=Han}/u) }
    for (const id of Object.keys(kinds) as Array<keyof typeof kinds>) { expect(labels.kinds[id]).toBe(ttrpgFactKindCopy(id).formatNative(locale)); if (locale === 'zh-CN') expect(labels.kinds[id]).toBe(kinds[id]); else expect(labels.kinds[id]).not.toMatch(/\p{Script=Han}/u) }
    for (const id of Object.keys(predicates) as Array<keyof typeof predicates>) { expect(labels.predicates[id]).toBe(ttrpgFactPredicateCopy(id).formatNative(locale)); if (locale === 'zh-CN') expect(labels.predicates[id]).toBe(predicates[id]); else expect(labels.predicates[id]).not.toMatch(/\p{Script=Han}/u) }
    for (const value of [true, false]) { const text = displayTtrpgFactText(ttrpgFactScalarCopy(value)); if (locale === 'zh-CN') expect(text).toBe(ttrpgOpenFactScalarLabelV1(value)); else expect(text).not.toMatch(/\p{Script=Han}/u) }
    for (const value of [author, '', '成立', 0, -12.5]) expect(displayTtrpgFactText(ttrpgFactScalarCopy(value))).toBe(String(value))
    const reference = ttrpgFactReferenceCopy(author, 'exists', true)
    expect(reference.original).toBe(`${author} · 存在：成立`); expect(displayTtrpgFactText(reference)).toContain(author)
    expect(displayTtrpgFactText(reference)).toContain(labels.predicates.exists)
    const hostCaption = new ProjectCopyText('/source_1561e3b8c8fd136785b0c1a3', '主持')
    const withHost = ttrpgFactReferenceCopy(hostCaption, 'exists', true)
    expect(withHost.original).toBe('主持 · 存在：成立')
    expect(displayTtrpgFactText(withHost)).toContain(hostCaption.formatNative(locale))
    if (locale !== 'zh-CN') expect(displayTtrpgFactText(withHost)).not.toMatch(/\p{Script=Han}/u)
  }
})
