import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import AuthorSettings from '../../src/components/ai-town/AuthorSettings'
import { defaultAiTownSettings } from '../../src/lib/ai-town/authoring-contract'
import TtrpgProductionWizard, { createDefaultTtrpgProductionWizardValueV2 } from '../../src/components/ttrpg/TtrpgProductionWizard'

const oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
beforeEach(async () => { await changeLanguage('en'); host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN') })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })

it('renders town setting captions in English and French without replacing author values, input nodes or callback fields', async () => {
  const settings = defaultAiTownSettings(), onChange = vi.fn()
  Object.assign(settings.town, { playerName: '作者 nom {keep}', homeConcept: 'maison 作者', sharedProjectConcept: '作者 projet' })
  const original = JSON.stringify(settings)
  for (const page of ['vision', 'residents', 'rhythm', 'media-plan']) {
    await act(async () => { await changeLanguage('en'); root.render(<AuthorSettings page={page} settings={settings} onChange={onChange}/>) })
    const labels = [...host.querySelectorAll('label')], controls = [...host.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input,textarea,select')]
    // Textarea textContent includes authored content; inspect fixed label nodes.
    const captions = () => labels.map(label => [...label.childNodes].filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.textContent).join(''))
    expect(captions().join('')).not.toMatch(/\p{Script=Han}/u)
    const english = captions(), values = controls.map(n => [n.value, n instanceof HTMLInputElement ? n.checked : undefined])
    await act(async () => { await changeLanguage('fr') })
    expect(captions()).not.toEqual(english); expect(captions().join('')).not.toMatch(/\p{Script=Han}/u)
    expect([...host.querySelectorAll('input,textarea,select')]).toEqual(controls)
    expect(controls.map(n => [n.value, n instanceof HTMLInputElement ? n.checked : undefined])).toEqual(values)
  }
  expect(onChange).not.toHaveBeenCalled(); expect(JSON.stringify(settings)).toBe(original)
  await act(async () => { await changeLanguage('en'); root.render(<AuthorSettings page="rhythm" settings={settings} onChange={onChange}/>) })
  const check = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  const originalKey = settings.town.resourceKeys[0]
  await act(async () => check.click())
  expect(onChange).toHaveBeenCalledOnce()
  expect(onChange.mock.calls[0][0].town.resourceKeys).toEqual(settings.town.resourceKeys.filter(key => key !== originalKey))
  expect(JSON.stringify(settings)).toBe(original)
})

it('renders every wizard checkbox caption with live language while original boolean fields and settings remain stable', async () => {
  const value = createDefaultTtrpgProductionWizardValueV2(), original = JSON.stringify(value), onChange = vi.fn()
  for (const step of [4, 5, 6, 7]) {
    await act(async () => { await changeLanguage('en'); root.render(<TtrpgProductionWizard activeStep={step} scope={null} value={value} onChange={onChange} sourceOptions={null} sourceSelection={null}/>) })
    const controls = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')], labels = controls.map(control => control.closest('label')!)
    expect(controls.length).toBeGreaterThan(0)
    const english = labels.map(label => label.textContent), checked = controls.map(control => control.checked)
    expect(english.join('')).not.toMatch(/\p{Script=Han}/u)
    await act(async () => { await changeLanguage('de') })
    expect(labels.map(label => label.textContent)).not.toEqual(english)
    expect(labels.map(label => label.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
    expect([...host.querySelectorAll('input[type="checkbox"]')]).toEqual(controls); expect(controls.map(control => control.checked)).toEqual(checked)
  }
  expect(onChange).not.toHaveBeenCalled(); expect(JSON.stringify(value)).toBe(original)
  await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...value, sceneImages: !value.sceneImages })
  expect(JSON.stringify(value)).toBe(original)
})
