import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setLang } from '../../src/i18n'
import { PRODUCT_PRODUCTION_MESSAGES as messages } from '../../src/i18n/product-production'
import TextAdventureContentRevisionPanel from '../../src/components/product/TextAdventureContentRevisionPanel'
import { DeleteTextAdventureDraftButton } from '../../src/components/product/ProductDeleteButton'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { downloadTextFile } from '../../src/lib/export/text-export'
import { deleteTextAdventureDraftV1 } from '../../src/lib/product-production/delete-draft'
import type { ProductProductionRecordV1 } from '../../src/lib/types'

prepareLanguageSwitches()

vi.mock('../../src/lib/export/text-export', async original => ({
  ...await original<typeof import('../../src/lib/export/text-export')>(), downloadTextFile: vi.fn(async () => {}),
}))
vi.mock('../../src/lib/product-production/delete-draft', async original => ({
  ...await original<typeof import('../../src/lib/product-production/delete-draft')>(), deleteTextAdventureDraftV1: vi.fn(async () => {}),
}))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root, host: HTMLDivElement
beforeEach(() => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1')
  setLang('en'); vi.clearAllMocks()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); setLang('zh-CN'); history.replaceState(null, '', '/'); vi.unstubAllEnvs(); vi.restoreAllMocks()
})
function button(label: string, parent: ParentNode = host) {
  const node = [...parent.querySelectorAll('button')].find(node => node.textContent?.trim() === label)
  expect(node, label).toBeDefined(); return node!
}

it('downloads one English revision, retains the imported candidate across display switches and requires explicit visual-retention confirmation', async () => {
  const payload = { title: '作者原稿 {raw} e\u0301', note: 'Keep this source' }, onSubmit = vi.fn()
  const artifact = { artifactKey: 'content.narrative-arc-scenes', kind: 'narrative' as const, version: 1,
    status: 'accepted' as const, contentHash: 'a'.repeat(64), byteSize: 200, producerRunId: null, quality: {}, payload }
  const before = JSON.stringify(artifact)
  await act(async () => root.render(<TextAdventureContentRevisionPanel buildNumber={4} artifacts={[artifact]}
    imageCount={12} busy={false} onSubmit={onSubmit} />))
  await act(async () => button(messages.en.panels40).click())
  expect(downloadTextFile).toHaveBeenCalledTimes(1)
  const [text, filename] = vi.mocked(downloadTextFile).mock.calls[0]
  const revision = JSON.parse(text)
  expect(filename).toBe('text-revision-Build4.json')
  expect(JSON.parse(revision.revisions[0].authorDraftJson)).toEqual(payload)
  revision.revisions[0].note = 'Author change {unparsed} e\u0301'
  revision.revisions[0].authorDraftJson = JSON.stringify({ ...payload, note: 'New authored text' })
  const expected = { ...revision.revisions[0], note: 'Author change {unparsed} é',
    authorDraftJson: JSON.stringify({ title: '作者原稿 {raw} é', note: 'New authored text' }) }
  const file = new File([JSON.stringify(revision)], 'author-revision.json', { type: 'application/json' })
  const input = host.querySelector<HTMLInputElement>('input[type=file]')!
  const wrongBuild = new File([JSON.stringify({ ...revision, buildNumber: 5 })], 'wrong-build.json', { type: 'application/json' })
  Object.defineProperty(input, 'files', { configurable: true, value: [wrongBuild] })
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })))
  await vi.waitFor(() => expect(host.querySelector('[role=alert]')?.textContent).toContain(messages.en.panels32))
  expect(onSubmit).not.toHaveBeenCalled()
  Object.defineProperty(input, 'files', { configurable: true, value: [file] })
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })))
  await vi.waitFor(() => expect(host.textContent).toContain(expected.note))
  expect(button(messages.en.panels47).disabled).toBe(true); expect(onSubmit).not.toHaveBeenCalled()
  const consent = host.querySelector<HTMLInputElement>('input[type=checkbox]')!
  await act(async () => consent.click())
  for (const locale of ['fr', 'de', 'it', 'es'] as const) {
    await act(async () => setLang(locale))
    expect(host.querySelector('input[type=checkbox]')).toBe(consent); expect(consent.checked).toBe(true)
    expect(host.textContent).toContain(expected.note)
    expect(button(messages[locale].panels47).disabled).toBe(false)
  }
  await act(async () => setLang('en'))
  await act(async () => button(messages.en.panels47).click())
  expect(onSubmit).toHaveBeenCalledTimes(1); expect(onSubmit).toHaveBeenCalledWith([expected])
  expect(downloadTextFile).toHaveBeenCalledTimes(1); expect(JSON.stringify(artifact)).toBe(before)
})

it('retranslates the same destructive question without granting consent and preserves one pending failure diagnostic', async () => {
  const raw = '作者原名 {raw} e\u0301', scope = { projectId: 1, worldId: 2, workId: 3 }, onDeleted = vi.fn()
  const production: ProductProductionRecordV1 = { ...scope, id: 8, productionKey: 'author.draft', productType: 'text-adventure',
    title: raw, status: 'brief-ready', stateRevision: 2, controlEpoch: 0, currentBriefRevision: 1,
    currentBuildNumber: null, currentProductReleaseId: null, lastErrorJson: '{}', createdAt: 1, updatedAt: 1 }
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  const diagnostic = '底层原始故障 {raw} e\u0301'
  vi.mocked(deleteTextAdventureDraftV1).mockImplementationOnce(async () => { await pending; throw new Error(diagnostic) })
  await act(async () => root.render(<DialogProvider><DeleteTextAdventureDraftButton scope={scope}
    production={production} onDeleted={onDeleted} /></DialogProvider>))
  await act(async () => button(messages.en.panels155).click())
  const dialog = host.querySelector('[role=dialog]')!
  for (const locale of ['fr', 'de', 'it', 'es'] as const) {
    await act(async () => setLang(locale))
    expect(host.querySelector('[role=dialog]')).toBe(dialog)
    expect(dialog.textContent).toContain(messages[locale].panels154.replace('{p0}', raw))
    expect(deleteTextAdventureDraftV1).not.toHaveBeenCalled()
  }
  await act(async () => setLang('en'))
  await act(async () => button(messages.en.panels155, dialog).click())
  await vi.waitFor(() => expect(deleteTextAdventureDraftV1).toHaveBeenCalledTimes(1))
  expect(deleteTextAdventureDraftV1).toHaveBeenCalledWith(scope, production)
  await act(async () => setLang('fr'))
  await act(async () => { release(); await pending })
  await vi.waitFor(() => expect(host.querySelector('[role=alert]')).not.toBeNull())
  const alert = host.querySelector('[role=alert]')!
  expect(alert.textContent).toContain(messages.fr.operationFailed)
  expect(alert.querySelector('details')?.open).toBe(false)
  expect(alert.querySelector('pre')?.textContent).toBe(diagnostic)
  expect(onDeleted).not.toHaveBeenCalled(); expect(deleteTextAdventureDraftV1).toHaveBeenCalledTimes(1)
})
