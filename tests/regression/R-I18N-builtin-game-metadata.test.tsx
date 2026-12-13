import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { useAphelionPlayer } from '../../src/lib/aphelion/use-player'
import { useBuiltinGameCopy } from '../../src/i18n/builtin-game-copy-react'
import { aphelionChoices } from '../../src/lib/aphelion/compiler'
import { APHELION_ID } from '../../src/lib/aphelion/definition'
import { ProjectCopyText } from '../../src/i18n/project-copy-value'
import { useProjectMessageState } from '../../src/i18n/project-message-state'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { builtinAdventureProgress, type BuiltinAdventureProgress } from '../../src/lib/builtin-adventure/progress'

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
  let player!: ReturnType<typeof useAphelionPlayer>
  let metadata!: ReturnType<typeof useBuiltinGameCopy<'aphelion'>>
  let onProgress!: BuiltinAdventureProgress
  const originalProgress: string[] = []
  function Reader() {
    const g = useAphelionPlayer(), fixed = useBuiltinGameCopy('aphelion'), choice = g.choices[0]
    const [progress, setProgress] = useProjectMessageState('')
    player = g; metadata = fixed; onProgress = (original, copy) => { originalProgress.push(original); setProgress(copy ?? original) }
    return <><p data-scene={g.scene.key}>{g.place.title} · {g.scene.title} · {g.cast.player.name}</p>
      <select defaultValue="dock">{fixed.PLACES.map(p => <option key={p.key} value={p.key}>{p.title}</option>)}</select>
      <input defaultValue="作者自由 / Mon texte / English" />
      <button data-choice={choice?.choiceKey} onClick={() => g.choose(choice!.choiceKey)}>{choice?.text}<small>{choice?.description}</small></button>
      <output data-toast>{g.toast}</output><output data-progress>{progress}</output><output data-error>{g.error}</output></>
  }
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host)
  try {
    await changeLanguage('en'); await act(async () => root.render(<Reader />))
    const title = host.querySelector('p')!, select = host.querySelector('select')!, button = host.querySelector('button')!, input = host.querySelector('input')!
    const english = title.textContent, options = [...select.options].map(o => o.value)
    input.value = 'user text 原样 / français'; input.focus()
    await act(async () => button.click())
    expect(state.choose).toHaveBeenCalledExactlyOnceWith('s01.choice0')
    vi.useFakeTimers()
    await act(async () => player.setDisplay({ ...player.display, fallback: false }))
    await act(async () => {
      player.go('core')
      builtinAdventureProgress(onProgress)(new ProjectCopyText('/source_f6806d3764bdf49337ed7e68', '准备远日点空间站的世界版本…', {
        p0: new ProjectCopyText('/source_fb82592eba91f2f7e1277019', '远日点空间站'),
      }))
      player.setError(new ProjectCopyText('/source_9029793f7639983a49409215', '地点保存失败'))
    })
    expect(originalProgress).toEqual(['准备远日点空间站的世界版本…'])
    const toast = host.querySelector('[data-toast]')!, progress = host.querySelector('[data-progress]')!, error = host.querySelector('[data-error]')!
    for (const locale of ['fr', 'de', 'it', 'es', 'zh-CN', 'en'] as const) {
      await act(async () => { await changeLanguage(locale) })
      expect(host.querySelector('p')).toBe(title); expect(title.dataset.scene).toBe('s01')
      expect(host.querySelector('select')).toBe(select); expect(select.value).toBe('dock')
      expect([...select.options].map(o => o.value)).toEqual(options)
      expect(host.querySelector('button')).toBe(button); expect(button.dataset.choice).toBe('s01.choice0')
      expect(input.value).toBe('user text 原样 / français'); expect(document.activeElement).toBe(input)
      if (locale !== 'zh-CN') expect(title.textContent + select.textContent + button.textContent).not.toMatch(/\p{Script=Han}/u)
      expect(progress.textContent).toBe(getProjectCopy().text('/source_f6806d3764bdf49337ed7e68', { p0: getProjectCopy().text('/source_fb82592eba91f2f7e1277019') }))
      expect(error.textContent).toBe(getProjectCopy().text('/source_9029793f7639983a49409215'))
      expect(toast.textContent).toBe(getProjectCopy().text('/source_8cdbd1aaae74cd16a2fc0091', { p0: metadata.PLACES.find(p => p.key === 'core')!.title }))
      if (locale !== 'zh-CN') expect(progress.textContent! + toast.textContent + error.textContent).not.toMatch(/\p{Script=Han}/u)
      if (locale === 'en') expect(title.textContent).toBe(english)
    }
    expect(JSON.stringify(snapshot)).toBe(original)
    expect(originalProgress).toHaveLength(1)
    await act(async () => player.failure('external diagnostic 原文 / français'))
    expect(error.textContent).toBe('external diagnostic 原文 / français')
    expect(state.choose).toHaveBeenCalledOnce(); expect(state.findInstalled).toHaveBeenCalledOnce(); expect(network).not.toHaveBeenCalled()
  } finally {
    vi.useRealTimers()
    await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN')
    history.replaceState(null, '', previousUrl); vi.unstubAllGlobals()
    if (previousAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousAct)
  }
})
