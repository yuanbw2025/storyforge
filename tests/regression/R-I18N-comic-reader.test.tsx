import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import ComicShowcase, { COMIC_SHOWCASES } from '../../src/components/comic/ComicShowcase'
import { comicUiTextV1 } from '../../src/i18n/comic-ui'
import originals from '../../src/components/examples/originals.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
beforeEach(async () => {
  await changeLanguage('en')
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  setLang('zh-CN')
  vi.restoreAllMocks()
})

it('switches reader controls while keeping the original art, downloads and separate movie', async () => {
  await act(async () => root.render(<ComicShowcase />))
  const trigger = host.querySelector<HTMLButtonElement>('.comic-showcase-poster')!
  const movie = host.querySelector<HTMLAnchorElement>('.comic-motion-poster')!
  expect(movie.href).toMatch(/demo-assets\/last-letter\/index\.html$/)
  expect(movie.getAttribute('aria-label')).toContain(originals.motionComic.title)
  expect(trigger.getAttribute('aria-label')).toContain(COMIC_SHOWCASES[0].title)
  await act(async () => trigger.click())
  const links = () => [...host.querySelectorAll<HTMLAnchorElement>('nav a[download]')].map(a => a.href)
  const pages = () => [...host.querySelectorAll<HTMLImageElement>('figure img')].map(img => img.src)
  const initialLinks = links(), initialPages = pages()
  expect(initialPages).toHaveLength(6)
  expect(initialLinks).toHaveLength(2)
  expect(initialLinks[0]).toContain('before-rain-stops.pdf')
  expect(initialLinks[1]).toContain('before-rain-stops.cbz')
  expect(host.querySelector('nav a')?.textContent).toBe('Download PDF')
  await act(async () => { await changeLanguage('de') })
  expect(host.querySelector('nav a')?.textContent).toBe(comicUiTextV1('de', 'msg_6eef973edd', { p0: 'PDF' }))
  expect(host.querySelector('#comic-reader-title')?.textContent).toContain(COMIC_SHOWCASES[0].title)
  expect(links()).toEqual(initialLinks)
  expect(pages()).toEqual(initialPages)
  expect(movie.getAttribute('aria-label')).toBe(comicUiTextV1('de', 'msg_877a8f4f38', { p0: originals.motionComic.title }))
})
