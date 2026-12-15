import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { changeLanguage, setLang } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { readOwnedRows, stampNewRecord } from '../../src/lib/workspace/scope'
import type { Chapter, Worldview } from '../../src/lib/types'
import { searchHome } from '../../src/lib/home/search'
import { readHomeData } from '../../src/components/home/useHomeData'
import { HomeSearch } from '../../src/components/home/HomeTools'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const originalUrl = location.href
const authorName = 'Custom 原作 {keep}'
const authorValue = 'WORLD_MATCH 原文 / texte français / Deutsch / español 😀'
const savedRows = () => Promise.all([db.works.toArray(), db.worlds.toArray(), db.worldviews.toArray(), db.chapters.toArray()])
beforeEach(async () => {
  history.replaceState(null, '', '/')
  await changeLanguage('en')
  await db.delete(); await db.open()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  db.close()
  await act(async () => setLang('zh-CN'))
  history.replaceState(null, '', originalUrl)
})
async function fixture() {
  const space = await createWorkspace({ name: authorName, description: 'Author description 原文', genres: [], status: 'drafting', targetWordCount: 10000 },
    { purpose: 'independent-work', kind: 'novel', novelProfile: 'long' })
  const [worldview] = await readOwnedRows<Worldview>(space.scope, 'worldviews', { owner: 'world' })
  if (worldview?.id) await db.worldviews.update(worldview.id, { worldOrigin: authorValue })
  else await db.worldviews.add(stampNewRecord(space.scope, 'worldviews', { worldOrigin: authorValue, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as Worldview)
  await db.chapters.add(stampNewRecord(space.scope, 'chapters', {
    outlineNodeId: 987654, title: 'Saved 作者章节', content: '<p>CHAPTER_MATCH 原文</p>', wordCount: 10,
    status: 'draft', order: 0, notes: '', createdAt: 1, updatedAt: 1,
  }, { owner: 'work' }) as Chapter)
  return space
}

it('uses the selected language for search captions and indexed field labels without rewriting author data or routes', async () => {
  const space = await fixture()
  await db.chapters.add(stampNewRecord(space.scope, 'chapters', {
    outlineNodeId: 987655, title: '', content: '<p>NO_TITLE_MATCH</p>', wordCount: 1,
    status: 'draft', order: 1, notes: '', createdAt: 1, updatedAt: 1,
  }, { owner: 'work' }) as Chapter)
  const before = await savedRows()
  expect((await searchHome('NO_TITLE_MATCH', 'chapters', space.work.id)).items[0].title).toBe('Prose')
  const settings = await searchHome('World origin', 'settings', space.work.id)
  expect(settings.items).toHaveLength(1)
  expect(settings.items[0].title).toBe(`${space.world.name} · World setting`)
  expect(settings.items[0].excerpt).toContain('World origin: ' + authorValue)
  expect(settings.items[0].path).toContain('module=world-rules')
  expect((await searchHome('World origin', 'settings', space.work.id, 'zh-CN')).items).toHaveLength(0)
  const chapters = await searchHome('CHAPTER_MATCH', 'chapters', space.work.id)
  expect(chapters.items).toHaveLength(1)
  expect(chapters.items[0].title).toBe('Saved 作者章节')
  expect(chapters.items[0].excerpt).toContain('CHAPTER_MATCH 原文')
  expect(await savedRows()).toEqual(before)
})

async function until(check: () => boolean) {
  for (let attempt = 0; attempt < 40; attempt++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 25)) })
    if (check()) return
  }
  expect(check()).toBe(true)
}
const heading = (text: string) => [...host.querySelectorAll('h4')].some(node => node.textContent === text)
it('updates the actual search results after a language switch while preserving the query and stored author content', async () => {
  const space = await fixture(), before = await savedRows(), data = await readHomeData()
  await act(async () => root.render(<HomeSearch data={data} open={vi.fn(async () => {})} />))
  const input = host.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'WORLD_MATCH')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => { input.closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
  await until(() => heading(`${space.world.name} · World setting`))
  expect(host.textContent).toContain('World origin: ' + authorValue)
  await act(async () => { await changeLanguage('fr') })
  await until(() => heading(`${space.world.name} · Cadre de l’univers`))
  expect(host.textContent).toContain('Origine du monde: ' + authorValue)
  expect(input.value).toBe('WORLD_MATCH')
  expect(await savedRows()).toEqual(before)
})
