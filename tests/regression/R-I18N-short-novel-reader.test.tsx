import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ShortNovelShowcase, { type ShowcaseStory } from '../../src/components/short-novel/ShortNovelShowcase'
import ShortNovelStudio from '../../src/components/short-novel/ShortNovelStudio'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { flushPendingEditsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { readShortAuthorDraft } from '../../src/lib/short-novel/author-drafts'
import { shortNovelDefaultTitleV1 } from '../../src/lib/short-novel/defaults'
import { shortNovelTranslatorV1 } from '../../src/i18n/short-novel'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import manifest from '../../showcase/short-novel/localization-manifest.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const oldUrl = location.href
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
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
const digest = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex')
it('all twenty complete editions match their manifest and retain every source chapter and paragraph', () => {
  for (const story of manifest.stories) {
    expect(digest(story.source.path)).toBe(story.source.sha256)
    const source = readFileSync(story.source.path, 'utf8')
    const sourceChapters = source.match(/^## /gm)?.length ?? 0
    for (const row of Object.values(story.editions)) {
      const text = readFileSync(row.path, 'utf8')
      expect(digest(row.path)).toBe(row.sha256); expect(text).not.toMatch(/\p{Script=Han}/u)
      expect(text.match(/^## /gm)?.length ?? 0).toBe(sourceChapters)
      expect(text.trim().split(/\n\s*\n/)).toHaveLength(row.paragraphs)
      expect(row.paragraphs).toBe(source.trim().split(/\n\s*\n/).length)
      expect(text.replace(/\s/g, '').length).toBe(row.characters)
      // Content coverage, rather than a card title standing in for a story.
      expect(text.length).toBeGreaterThan(10000)
    }
  }
})
it('the open reader follows all six languages and copies the complete selected edition with its captured locale', async () => {
  const copies: ShowcaseStory[] = []
  await act(async () => root.render(<ShortNovelShowcase onCopy={story => copies.push(story)} />))
  await act(async () => host.querySelector<HTMLButtonElement>('.short-showcase-card button')!.click())
  for (const locale of SUPPORTED_LOCALES) {
    const t = shortNovelTranslatorV1(locale)
    await act(async () => setLang(locale))
    await until(() => {
      expect(host.querySelectorAll('.short-showcase-card')).toHaveLength(4)
      expect(host.querySelector('#short-showcase-reader-title')?.textContent).toBe(t('sampleSaltTitle'))
    })
    const text = host.querySelector('.short-showcase-document')!.textContent!
    expect(text.length).toBeGreaterThan(5000)
    if (locale !== 'zh-CN') expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
    await act(async () => host.querySelector<HTMLButtonElement>('.short-copy-button')!.click())
    const copied = copies[copies.length - 1]
    expect(copied.locale).toBe(locale)
    expect(copied.source).toBe(readFileSync(locale === 'zh-CN' ? manifest.stories[0].source.path : manifest.stories[0].editions[locale].path, 'utf8'))
  }
  expect(copies).toHaveLength(6)
})
it('a new English form keeps initialized defaults and preserves authored or cleared input through a display switch and cold restore', async () => {
  const created = await createWorkspace({ name: 'Author work', genres: [], description: '', targetWordCount: 5000, status: 'drafting' }, { kind: 'novel', novelProfile: 'short', locale: 'en' })
  const draw = () => <MemoryRouter><ShortNovelStudio project={created.project} scope={created.scope} activeStage="brief" structured /></MemoryRouter>
  const audience = () => host.querySelector<HTMLInputElement>('[data-short-field="audience"] input')!
  await act(async () => { setLang('en'); root.render(draw()) })
  await until(() => expect(audience()?.value).toBe(shortNovelTranslatorV1('en')('defaultAudience')))
  const production = await db.shortNovelProductions.where('workId').equals(created.scope.workId).first()
  const storedWork = (await db.works.get(created.scope.workId))!
  const storedChapter = (await db.outlineNodes.where('projectId').equals(created.scope.projectId).toArray()).find(node => node.workId === created.scope.workId && node.type === 'chapter')!
  await act(async () => setLang('fr'))
  expect(audience().value).toBe(shortNovelTranslatorV1('en')('defaultAudience'))
  expect(shortNovelDefaultTitleV1('fr', storedWork, storedChapter, 1, false)).toBe(storedChapter.title)
  const original = '作者指定的读者 e\u0301 {literal}'
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(audience(), original); audience().dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => { await flushPendingEditsV1(); setLang('en') })
  expect(audience().value).toBe(original)
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(audience(), ''); audience().dispatchEvent(new Event('input', { bubbles: true })) })
  await act(async () => { await flushPendingEditsV1(); setLang('fr') })
  expect(audience().value).toBe('')
  const stored = await readShortAuthorDraft(created.scope, `brief:r${production!.revision}`)
  expect(JSON.parse(JSON.parse(stored!).text).audience).toBe('')
  await act(async () => root.render(null)); db.close(); await db.open()
  await act(async () => root.render(draw()))
  await until(() => expect(audience()?.value).toBe(''))
  expect(await db.outlineNodes.get(storedChapter.id!)).toEqual(storedChapter)
  expect((await db.shortNovelProductions.where('workId').equals(created.scope.workId).first())?.brief).toBeNull()
})
