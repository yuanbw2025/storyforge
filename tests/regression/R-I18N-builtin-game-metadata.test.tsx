import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { useAphelionPlayer } from '../../src/lib/aphelion/use-player'
import { useBuiltinGameCopy } from '../../src/i18n/builtin-game-copy-react'
import { aphelionChoices } from '../../src/lib/aphelion/compiler'
import { APHELION_ID } from '../../src/lib/aphelion/definition'

const state = vi.hoisted(() => ({ current: {} as Record<string, unknown>, choose: vi.fn(async () => {}), findInstalled: vi.fn(async () => null) }))
vi.mock('../../src/stores/adventure-game-player', () => ({ useAdventureGamePlayerStore: Object.assign(() => state.current, { getState: () => state.current }) }))
vi.mock('../../src/lib/aphelion/production', () => ({ findInstalledAphelion: state.findInstalled, installAphelion: vi.fn(() => { throw Error('NO_INSTALLATION') }) }))

it('the existing player hook changes display labels and choices without changing action IDs, save state, inputs or selected scene', async () => {
  const previousUrl = location.href, previousAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  const network = vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK') }); vi.stubGlobal('fetch', network)
  const choices = aphelionChoices(), snapshot = {
    selectedSessionId: 77, selectedManifest: { definition: { productKey: APHELION_ID }, narrative: { choices, beats: [] } },
    runtimeState: { narrative: { currentNodeKey: 's01', completed: false, availableChoiceKeys: ['s01.choice0'] }, adventure: { currentLocationKey: 'dock', inventory: [] } },
  }
  const original = JSON.stringify(snapshot)
  state.current = { ...snapshot, busy: false, loading: false, choose: state.choose }
  state.choose.mockClear(); state.findInstalled.mockClear()
  function Reader() {
    const g = useAphelionPlayer(), fixed = useBuiltinGameCopy('aphelion'), choice = g.choices[0]
    return <><p data-scene={g.scene.key}>{g.place.title} · {g.scene.title} · {g.cast.player.name}</p>
      <select defaultValue="dock">{fixed.PLACES.map(p => <option key={p.key} value={p.key}>{p.title}</option>)}</select>
      <input defaultValue="作者自由 / Mon texte / English" />
      <button data-choice={choice?.choiceKey} onClick={() => g.choose(choice!.choiceKey)}>{choice?.text}<small>{choice?.description}</small></button></>
  }
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host)
  try {
    await changeLanguage('en'); await act(async () => root.render(<Reader />))
    const title = host.querySelector('p')!, select = host.querySelector('select')!, button = host.querySelector('button')!, input = host.querySelector('input')!
    const english = title.textContent, options = [...select.options].map(o => o.value)
    input.value = 'user text 原样 / français'; input.focus()
    await act(async () => button.click())
    expect(state.choose).toHaveBeenCalledExactlyOnceWith('s01.choice0')
    for (const locale of ['fr', 'de', 'it', 'es', 'zh-CN', 'en'] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.querySelector('p')).toBe(title); expect(title.dataset.scene).toBe('s01')
      expect(host.querySelector('select')).toBe(select); expect(select.value).toBe('dock')
      expect([...select.options].map(o => o.value)).toEqual(options)
      expect(host.querySelector('button')).toBe(button); expect(button.dataset.choice).toBe('s01.choice0')
      expect(input.value).toBe('user text 原样 / français'); expect(document.activeElement).toBe(input)
      if (locale !== 'zh-CN') expect(title.textContent + select.textContent + button.textContent).not.toMatch(/\p{Script=Han}/u)
      if (locale === 'en') expect(title.textContent).toBe(english)
    }
    expect(JSON.stringify(snapshot)).toBe(original)
    expect(state.choose).toHaveBeenCalledOnce(); expect(state.findInstalled).toHaveBeenCalledOnce(); expect(network).not.toHaveBeenCalled()
  } finally {
    await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN')
    history.replaceState(null, '', previousUrl); vi.unstubAllGlobals()
    if (previousAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousAct)
  }
})
