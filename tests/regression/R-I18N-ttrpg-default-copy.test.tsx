import { creativeIssueText } from '../../src/i18n/creative-issues'
import { actionReceiptText, intentReasonText, intentStatusText } from '../../src/i18n/ttrpg-intent-receipt'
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
beforeAll(() => { history.replaceState(null, '', '/'); Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
afterAll(async () => { await changeLanguage('zh-CN'); history.replaceState(null, '', oldUrl); expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })

it('uses only the visible action result, keeps custom names intact and never expands hidden information', async () => {
  const name = '作者 {p0}', actionName = '自定义 {p1}'
  const receipt = {
    mechanicalSummary: `${name}执行「${actionName}」：成功；检定 11 + 4 - 3 = 12，难度 10。`,
    actorConsequence: `${name}自身的资源或状态已按规则更新。`,
    sceneConsequence: `行动直接影响${name}；其他反应只可来自当前场景中的相关角色。`,
    worldConsequence: '本行动不会直接修改世界 Canon；任何长期事实、奖励、惩罚、关系或 Clock 变化必须另行提交 EffectPlan。',
  }
  const original = structuredClone(receipt)
  const results = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale)
    const text = actionReceiptText(locale, { outcome: 'success', actionName, receipt })!
    if (locale === 'zh-CN') expect(text).toEqual(original)
    expect(text.mechanicalSummary).toContain('11 + 4 - 3')
    expect(text.mechanicalSummary).toContain(actionName)
    expect(text.actorConsequence).toContain(name)
    expect(text.sceneConsequence).toContain(name)
    const fixed = Object.values(text).join('').split(name).join('').replace(actionName, '')
    if (locale !== 'zh-CN') expect(fixed).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
    results.add(fixed)
    const hidden = JSON.stringify(actionReceiptText(locale, { outcome: 'hidden', actionName, receipt }))
    expect(hidden).not.toContain(name)
    expect(hidden).not.toContain(actionName)
    expect(hidden).not.toContain('11 + 4')
    expect(actionReceiptText(locale, { outcome: 'success', actionName, receipt: { ...receipt, mechanicalSummary: name } })?.mechanicalSummary).toBe(name)
  }
  expect(results.size).toBe(6)
  expect(receipt).toEqual(original)
})

it('updates comparison, recap and voice diagnostics without rewriting the original response or external detail', async () => {
  const detail = '原始诊断 {p0}'
  const issues = [
    { code: 'ttrpg-open-brief-protocol', message: '复盘格式不完整，或引用了本次未实际交付的资料；原始回复已保留。' },
    { code: 'ttrpg-open-intent-cancelled', message: '请求已由真人取消，保留响应与用量，不采用候选。' },
    { code: 'ttrpg-local-voice-output-invalid', message: '原返回未通过准确输入、物理音频或片段证据校验。原文保留，不重发或采用。' },
    { code: 'ttrpg-situation-protocol', message: '局势私域验证未通过：格式或来源不完整；原始回答已保存。' },
    { code: 'ttrpg-situation-protocol', message: `局势私域验证未通过：${detail}；原始回答已保存。` },
  ]
  const before = structuredClone(issues)
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale)
    const values = issues.map(issue => creativeIssueText(locale, issue))
    expect(values[values.length - 1]).toContain(detail)
    if (locale === 'zh-CN') expect(values).toEqual(issues.map(issue => issue.message))
    else expect(values.join('').replace(detail, '')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
    expect(creativeIssueText(locale, {code:'external', message:issues[0].message})).toBe(issues[0].message)
  }
  expect(issues).toEqual(before)
})

it('localizes the same action receipt in local and online tables, keeping names, instructions and original reasons', async () => {
  const custom = '资源 {p0} / Night'
  const receipt = { terminalStatus: 'rejected-illegal' as const,
    reason: `行动前置条件未满足：${custom} 必须至少为 5，当前为 2。`, rawInput: '作者提交 / user text' }
  const original = structuredClone(receipt)
  const exhausted = { ...receipt, reason: '次数已耗尽；下一轮或短休恢复。本次没有掷骰、消耗或重复奖励。' }
  const clarification = { terminalStatus: 'needs-clarification' as const, reason: '请指定当前场景中的另一名合法目标。' }
  const results = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale)
    const status = intentStatusText(locale, receipt.terminalStatus)
    const text = intentReasonText(locale, receipt)
    expect(text).toContain(custom)
    expect(text).toContain('5')
    expect(text).toContain('2')
    expect(status).not.toBe(receipt.terminalStatus)
    const details = status + text.replace(custom, '') + intentReasonText(locale, exhausted) + intentReasonText(locale, clarification)
    if (locale !== 'zh-CN') expect(details).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
    results.add(details)
    expect(intentReasonText(locale, { ...receipt, reason: custom })).toBe(custom)
    expect(intentReasonText(locale, { ...receipt, terminalStatus: 'cancelled' })).toBe(receipt.reason)
  }
  expect(results.size).toBe(6)
  expect(receipt).toEqual(original)
})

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
