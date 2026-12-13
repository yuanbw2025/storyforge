import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { useBuiltinStoryCopy } from '../../src/i18n/builtin-story-copy-react'
import { parseAphelionScript } from '../../src/lib/aphelion/compiler'
import script from '../../src/lib/aphelion/story/chapter1.txt?raw'

it('switches existing story and journal text while retaining the current beat, DOM and frozen original', async () => {
  const url = location.href, previousAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  const network = vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK') })
  vi.stubGlobal('fetch', network)
  const beats = parseAphelionScript(script).slice(0, 3).map(b => Object.freeze(b))
  const original = JSON.stringify(beats)
  const edited = Object.freeze({ ...beats[0], text: '作者原文 / Mon texte / English {keep}' })
  function Reader() {
    const text = useBuiltinStoryCopy('aphelion'), [reading, setReading] = useState(0)
    return <><button onClick={() => setReading(1)}>Next</button><p data-current={reading}>{text(beats[reading])}</p>
      <details open>{beats.map(b => <div key={b.beatKey}>{text(b)}</div>)}</details><pre>{text(edited)}</pre></>
  }
  const host = document.createElement('div'); document.body.append(host)
  const root = createRoot(host)
  try {
    await changeLanguage('en')
    await act(async () => root.render(<Reader />))
    await act(async () => host.querySelector('button')!.click())
    const paragraph = host.querySelector('p')!, journal = host.querySelector('details')!, english = paragraph.textContent
    expect(paragraph.dataset.current).toBe('1')
    expect(english).not.toMatch(/\p{Script=Han}/u)
    for (const locale of ['fr', 'de', 'it', 'es', 'zh-CN', 'en'] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.querySelector('p')).toBe(paragraph)
      expect(host.querySelector('details')).toBe(journal)
      expect(paragraph.dataset.current).toBe('1')
      expect(journal.open).toBe(true)
      expect(host.querySelector('pre')!.textContent).toBe(edited.text)
      if (locale === 'en') expect(paragraph.textContent).toBe(english)
      else expect(paragraph.textContent).not.toBe(english)
      if (locale !== 'zh-CN') expect(journal.textContent).not.toMatch(/\p{Script=Han}/u)
    }
    expect(JSON.stringify(beats)).toBe(original)
    expect(network).not.toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount()); host.remove()
    await changeLanguage('zh-CN')
    history.replaceState(null, '', url); vi.unstubAllGlobals()
    if (previousAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
    else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousAct)
  }
})
