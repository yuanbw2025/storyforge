import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { defaultTtrpgSettings, parseTtrpgSettings } from '../../src/lib/ttrpg/authoring-contract'
import { defaultTtrpgSettingsV2 } from '../../src/lib/ttrpg/authoring-contract-v2'
import { createDefaultTtrpgProductionWizardValueV2, toTtrpgProductionBriefDraftInputV2, TTRPG_DEFAULT_STARTING_TIER } from '../../src/lib/ttrpg/authoring-settings'
import TtrpgProductionWizard from '../../src/components/ttrpg/TtrpgProductionWizard'

const oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
beforeAll(() => { history.replaceState(null, '', '/?i18nPreview=1'); Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
afterAll(async () => { await changeLanguage('zh-CN'); history.replaceState(null, '', oldUrl); expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })

it('reads all six default and brief resource columns while retaining compiler identities and legacy defaults', async () => {
  const legacy = defaultTtrpgSettings()
  expect(legacy.wizard.seats.map(s => s.label)).toEqual(['玩家 1', '玩家 2'])
  expect(legacy.wizard.startingLevelOrTier).toBe(TTRPG_DEFAULT_STARTING_TIER)
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale)
    const settings = defaultTtrpgSettings(locale), open = defaultTtrpgSettingsV2('open', locale), text = getProjectCopy().text
    expect(settings.wizard.seats.map(s => s.label)).toEqual([text('/source_6ac8f31732c6cf8754b59447'), text('/source_f10afab6bbe790460d007704')])
    expect(open.wizard.seats[2].label).toBe(text('/source_821748ff3a69ff46736b7463'))
    expect(settings.wizard.startingLevelOrTier).toBe(TTRPG_DEFAULT_STARTING_TIER)
    const value = settings.wizard
    value.seats[0].label = ''; value.actionsPerTurn = 2; value.reactionsPerRound = 1; value.initiativeDiceSides = 8
    const brief = toTtrpgProductionBriefDraftInputV2({ value, sourceOptions: null, sourceSelection: null, openingSituation: 'Author 开场 {literal}' }, locale)
    expect(brief.naturalLanguageInstruction).toBe(text('/source_d7e03be57b8782e2e0714476', { p0: 'Author 开场 {literal}' }))
    expect(brief.seats?.[0].label).toBe(text('/source_56bf69b86135e7c9b8b057e2', { p0: 1 }))
    expect(brief.rules?.houseRulePatches?.map(p => p.path)).toEqual(['diceModels.core-2d6.sides', 'turnStructure.actionsPerTurn', 'turnStructure.reactionsPerRound'])
    expect(brief.rules?.houseRulePatches?.map(p => p.reason)).toEqual([text('/source_55852ec140d532179ad5e0b6'), text('/source_f5e0566922229c95b80a95e9'), text('/source_a747355a6caca68fbf649e60')])
    const fixed = [value.linesText, value.pauseSignal, value.visualStyle, brief.campaign?.background, brief.rules?.overlayTitle].join('\n')
    if (locale !== 'zh-CN') expect(fixed).not.toMatch(/\p{Script=Han}/u)
    expect(parseTtrpgSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings)
  }
  expect(defaultTtrpgSettings()).toEqual(legacy)
}, 20000)

it('preserves author-provided language, custom reasons and old saved settings when the setting changes', async () => {
  await changeLanguage('en')
  const settings = defaultTtrpgSettings('en'), author = '作者 libre {keep} e\u0301 😀'
  Object.assign(settings.wizard, { instruction: author, background: author, visualStyle: author, linesText: author, pauseSignal: author, customHouseRulePatches: [{ path: 'turnStructure.actionsPerTurn', value: '3', reason: author }] })
  settings.wizard.seats[0].label = author
  const saved = JSON.stringify(settings)
  await changeLanguage('de')
  expect(parseTtrpgSettings(JSON.parse(saved))).toEqual(settings)
  const brief = toTtrpgProductionBriefDraftInputV2({ value: settings.wizard, sourceOptions: null, sourceSelection: null, openingSituation: author }, 'de')
  expect([brief.naturalLanguageInstruction, brief.campaign?.background, brief.seats?.[0].label, brief.rules?.houseRulePatches?.[0].reason]).toEqual([author, author, author, author])
  expect(JSON.stringify(settings)).toBe(saved)
})

it('localizes only the known rule sentinel display and keeps author tier values and callbacks intact', async () => {
  await changeLanguage('en')
  const host = document.createElement('div'); document.body.append(host)
  const root = createRoot(host), value = createDefaultTtrpgProductionWizardValueV2('en'), onChange = vi.fn()
  try {
    await act(async () => root.render(<TtrpgProductionWizard activeStep={4} scope={null} value={value} onChange={onChange} sourceOptions={null} sourceSelection={null}/>))
    const input = host.querySelector<HTMLInputElement>(`input[placeholder="${getProjectCopy().text('/source_396363381c7092757ccf783e')}"]`)!
    expect(input).not.toBeNull(); expect(input.value).toBe(''); expect(value.startingLevelOrTier).toBe(TTRPG_DEFAULT_STARTING_TIER)
    await act(async () => { await changeLanguage('de') })
    expect(input.placeholder).toBe(getProjectCopy().text('/source_396363381c7092757ccf783e'))
    expect(onChange).not.toHaveBeenCalled()
    const authored = { ...value, startingLevelOrTier: '规则默认 mais auteur A1' }
    await act(async () => root.render(<TtrpgProductionWizard activeStep={4} scope={null} value={authored} onChange={onChange} sourceOptions={null} sourceSelection={null}/>))
    expect(input.value).toBe(authored.startingLevelOrTier)
  } finally { await act(async () => root.unmount()); host.remove() }
})
