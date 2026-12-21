import { atlasExampleMessages } from '../../src/i18n/atlas-example'
import { afterEach, expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { localizeShowcaseStartup } from '../../src/lib/showcase/startup'

const original = document.title
afterEach(() => { document.body.replaceChildren(); document.title = original })

it.each(SUPPORTED_LOCALES)('renders only the startup title and status in %s', async locale => {
  await prepareProjectCopyLocale(locale)
  const messages = atlasExampleMessages(locale)
  expect(Object.values(messages).every(message => message.length > 0)).toBe(true)
  expect(new Set(Object.values(messages)).size).toBe(3)
  const copy = projectCopyTranslator(locale)
  const template = document.createElement('template')
  template.innerHTML = copy.text('/source_cb9c6cb1596e7ee4bdee486e') + copy.text('/source_836e2b9b7400447d72093a79')
  const title = template.content.querySelector('title')!.textContent
  const status = template.content.querySelector('#root p')!.textContent
  expect(title).toBeTruthy()
  expect(status).toBeTruthy()
  document.body.innerHTML = '<div id="root"><p>…</p></div><footer id="showcase-fallback-filing"><a href="/">Original</a></footer>'
  const footer = document.querySelector('footer')!
  const stored = footer.outerHTML
  localizeShowcaseStartup(locale)
  expect(document.title).toBe(title)
  expect(document.querySelector('#root p')!.textContent).toBe(status)
  expect(document.querySelector('#root p')!.childElementCount).toBe(0)
  expect(footer.outerHTML).toBe(stored)
  expect(footer.isConnected).toBe(true)
})
