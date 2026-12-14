import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import WorldDerivationActions from '../../src/components/world-engine/WorldDerivationActions'
import ShortformPage from '../../src/pages/ShortformPage'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ShortNovelShowcase, { SHORT_NOVEL_SHOWCASES, type ShowcaseStory } from '../../src/components/short-novel/ShortNovelShowcase'
import ShortNovelStudio from '../../src/components/short-novel/ShortNovelStudio'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { exampleTranslatorV1 } from '../../src/i18n/examples'
import ExampleLibrary, { ExampleShelf } from '../../src/components/examples/ExampleLibrary'
import * as workspace from '../../src/lib/workspace/create-workspace'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { flushPendingEditsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { readShortAuthorDraft } from '../../src/lib/short-novel/author-drafts'
import { shortNovelDefaultTitleV1 } from '../../src/lib/short-novel/defaults'
import { shortNovelTranslatorV1 } from '../../src/i18n/short-novel'
import { changeLanguage, setLang } from '../../src/i18n'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const oldUrl = location.href
beforeEach(async () => {
  history.replaceState(null, '', '/'); setLang('zh-CN')
  await db.delete(); await db.open(); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('UNEXPECTED_READER_NETWORK') }))
})
afterEach(async () => {
  await act(async () => { await flushPendingEditsV1(); root.unmount() }); host.remove(); db.close()
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks()
})
async function until(check: () => void) {
  const deadline = Date.now() + 3000
  do { try { check(); return } catch (error) { if (Date.now() > deadline) throw error }
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  } while (Date.now() <= deadline)
  check()
}
it('localizes the catalog, pending copy and failure in place without creating any workspace', async () => {
  let reject!: (error: Error) => void
  const create = vi.spyOn(workspace, 'createWorkspace').mockImplementation(() => new Promise<never>((_, fail) => { reject = fail }))
  await act(async () => {
    await changeLanguage('en')
    root.render(<MemoryRouter><ExampleShelf /><ExampleLibrary kind="short" showNavigation /></MemoryRouter>)
  })
  await until(() => expect(host.querySelector('.short-showcase-card button')).toBeTruthy())
  const tabs = host.querySelector('.example-tabs')!
  const links = [...tabs.querySelectorAll('a')].map(link => link.href)
  const names = () => [...host.querySelectorAll('.example-shelf h4')].map(node => node.textContent!.split(' · ').pop())
  const originals = names()
  expect(links).toHaveLength(8)
  await act(async () => host.querySelector<HTMLButtonElement>('.short-showcase-card button')!.click())
  const copy = host.querySelector<HTMLButtonElement>('.short-copy-button')!
  await act(async () => copy.click())
  await until(() => expect(create).toHaveBeenCalledTimes(1))
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const t = exampleTranslatorV1(locale), action = shortNovelTranslatorV1(locale)
    expect(tabs.getAttribute('aria-label')).toBe(t('categories'))
    expect(host.querySelector('.example-shelf')?.getAttribute('aria-label')).toBe(t('shelfAria'))
    expect(host.querySelector('.example-library')?.getAttribute('aria-label')).toBe(t('aria'))
    expect(tabs.querySelector('[aria-current="page"]')?.textContent).toBe(t('shortTitle').split(' · ')[0])
    expect([...tabs.querySelectorAll('a')].map(link => link.href)).toEqual(links)
    expect(names().slice(0, -1)).toEqual(originals.slice(0, -1))
    expect(copy.textContent).toBe(action('creating'))
    expect(copy.disabled).toBe(true)
    expect(host.querySelector('.short-showcase-modal button.icon')?.getAttribute('aria-label')).toBe(action('closeReader'))
    if (locale !== 'zh-CN') expect(tabs.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  await act(async () => reject(new Error('TEST_ONLY')))
  expect(copy.disabled).toBe(false)
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(exampleTranslatorV1('es')('failure'))
  await act(async () => { await changeLanguage('fr') })
  expect(host.querySelector('[role="alert"]')?.textContent).toBe(exampleTranslatorV1('fr')('failure'))
  expect(create).toHaveBeenCalledTimes(1)
  expect(await db.works.count()).toBe(0)
}, 30000)

it('translates controls but reads and copies the original story with its metadata', async () => {
  const copies: ShowcaseStory[] = []
  await act(async () => { await changeLanguage('en'); root.render(<ShortNovelShowcase onCopy={story => copies.push(story)} />) })
  await act(async () => host.querySelector<HTMLButtonElement>('.short-showcase-card button')!.click())
  const original = SHORT_NOVEL_SHOWCASES[0]
  const body = () => host.querySelector('.short-showcase-document')!.textContent!
  const before = body()
  expect(before.length).toBeGreaterThan(5000)
  const copy = host.querySelector<HTMLButtonElement>('.short-copy-button')!
  expect(copy.textContent).toBe(shortNovelTranslatorV1('en')('createSampleCopy'))
  await act(async () => { await changeLanguage('fr') })
  expect(copy.textContent).toBe(shortNovelTranslatorV1('fr')('createSampleCopy'))
  expect(host.querySelector('#short-showcase-reader-title')?.textContent).toBe(original.title)
  expect(body()).toBe(before)
  await act(async () => copy.click())
  expect(copies).toEqual([original])
})

it('renders the short-form label in world creation confirmations without starting either action', async () => {
  const { project } = await createWorkspace({ name: 'A title {p0}', genres: [], description: '', targetWordCount: 5000, status: 'drafting' },
    { kind: 'novel', novelProfile: 'short', locale: 'en' })
  const onDerived = vi.fn()
  await act(async () => {
    await changeLanguage('en')
    root.render(<DialogProvider><WorldDerivationActions project={project} onDerived={onDerived} /></DialogProvider>)
  })
  await until(() => expect(host.querySelectorAll('button')).toHaveLength(2))
  const actions = [...host.querySelectorAll('button')]
  const messages = ['/source_c0972f95904dec07f7ebc5ac', '/source_0850eeebeb409f0c33bd7f69'] as const
  for (const [index, key] of messages.entries()) {
    await act(async () => actions[index].click())
    const dialog = host.querySelector('[role="dialog"]')!
    for (const locale of SUPPORTED_LOCALES) {
      await act(async () => { await changeLanguage(locale) })
      const copy = projectCopyTranslator(locale)
      expect(dialog.textContent).toContain(copy.text(key, { p0: copy.text('/source_16538a4e468ca31b54422139') }))
      if (locale !== 'zh-CN') expect(dialog.textContent).not.toMatch(/\p{Script=Han}/u)
    }
    await act(async () => dialog.querySelector<HTMLButtonElement>('button[aria-label]')!.click())
  }
  expect(onDerived).not.toHaveBeenCalled()
  expect(await db.projects.count()).toBe(1)
}, 30000)

it('updates an open short-form dialog without applying its input or changing the work', async () => {
  const name = 'Original {author}'
  const item = await createWorkspace({ name, genres: [], description: '', targetWordCount: 5000, status: 'drafting' },
    { kind: 'novel', novelProfile: 'short', locale: 'en' })
  await act(async () => {
    await changeLanguage('en')
    root.render(<MemoryRouter><DialogProvider><ShortformPage /></DialogProvider></MemoryRouter>)
  })
  await until(() => expect(host.querySelector('.short-row-actions button')).toBeTruthy())
  await act(async () => host.querySelector<HTMLButtonElement>('.short-row-actions button')!.click())
  const dialog = host.querySelector('[role="dialog"]')!
  const input = dialog.querySelector('input')!
  expect(input.value).toBe(name)
  const entered = 'Mon texte · 标题 {p0}'
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, entered)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const t = shortNovelTranslatorV1(locale)
    expect(dialog.textContent).toContain(t('renameShort'))
    expect(dialog.textContent).toContain(t('saveName'))
    expect(dialog.querySelector('input')).toBe(input)
    expect(input.value).toBe(entered)
  }
  await act(async () => dialog.querySelector<HTMLButtonElement>('button[aria-label]')!.click())
  expect(host.querySelector('[role="dialog"]')).toBeNull()
  expect((await db.works.get(item.scope.workId))?.title).toBe(name)
}, 30000)

it('a new English form keeps initialized defaults and preserves authored or cleared input through a display switch and cold restore', async () => {
  const created = await createWorkspace({ name: 'Author work', genres: [], description: '', targetWordCount: 5000, status: 'drafting' }, { kind: 'novel', novelProfile: 'short', locale: 'en' })
  const draw = () => <MemoryRouter><ShortNovelStudio project={created.project} scope={created.scope} activeStage="brief" structured /></MemoryRouter>
  const audience = () => host.querySelector<HTMLInputElement>('[data-short-field="audience"] input')!
  await act(async () => { await changeLanguage('en'); root.render(draw()) })
  await until(() => expect(audience()?.value).toBe(shortNovelTranslatorV1('en')('defaultAudience')))
  const production = await db.shortNovelProductions.where('workId').equals(created.scope.workId).first()
  const storedWork = (await db.works.get(created.scope.workId))!
  const storedChapter = (await db.outlineNodes.where('projectId').equals(created.scope.projectId).toArray()).find(node => node.workId === created.scope.workId && node.type === 'chapter')!
  await act(async () => { await changeLanguage('fr') })
  expect(audience().value).toBe(shortNovelTranslatorV1('en')('defaultAudience'))
  expect(shortNovelDefaultTitleV1('fr', storedWork, storedChapter, 1, false)).toBe(storedChapter.title)
  const original = '作者指定的读者 e\u0301 {literal}'
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(audience(), original); audience().dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => { await flushPendingEditsV1(); await changeLanguage('en') })
  expect(audience().value).toBe(original)
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(audience(), ''); audience().dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => { await flushPendingEditsV1(); await changeLanguage('fr') })
  expect(audience().value).toBe('')
  const stored = await readShortAuthorDraft(created.scope, `brief:r${production!.revision}`)
  expect(JSON.parse(JSON.parse(stored!).text).audience).toBe('')
  await act(async () => root.render(null)); db.close(); await db.open()
  await act(async () => root.render(draw()))
  await until(() => expect(audience()?.value).toBe(''))
  expect(await db.outlineNodes.get(storedChapter.id!)).toEqual(storedChapter)
  expect((await db.shortNovelProductions.where('workId').equals(created.scope.workId).first())?.brief).toBeNull()
})
