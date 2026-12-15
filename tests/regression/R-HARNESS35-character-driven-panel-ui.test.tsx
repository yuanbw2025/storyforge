import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { OutlineRulesCopilotErrorV1 } from '../../src/lib/agent/outline-rules-errors'
import { authorSaveFailureText } from '../../src/i18n/author-save'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLang, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { outlineRulesUiTranslator } from '../../src/i18n/outline-rules-ui'
import { outlineRulesGenerationTranslator } from '../../src/i18n/outline-rules-generation'
import runtime from '../fixtures/i18n/outline-rules-runtime-legacy-v1.json'
import type { Project } from '../../src/lib/types'
import { OutlineRulesGuardErrorV1 } from '../../src/lib/authoring/outline-rules-errors'
import { outlineRulesGuardFailureTextV1 } from '../../src/i18n/outline-rules-errors'
import * as outlineAdoption from '../../src/lib/story-planning/character-driven-adoption'
import { OutlineRulesVolumeAdoptionErrorV1 } from '../../src/i18n/outline-rules-content-source'

prepareLanguageSwitches()

const mocks = vi.hoisted(() => ({
  planStore: {} as any,
  copilot: {} as any,
  saveInputs: vi.fn(async () => undefined),
  loadChars: vi.fn(async () => undefined),
  loadOutline: vi.fn(async () => undefined),
  loadPlans: vi.fn(async () => undefined),
  submitTargetedRequest: vi.fn(async () => undefined),
  updateCandidate: vi.fn(async () => undefined),
  adoptCandidate: vi.fn(async () => undefined),
  rejectCandidate: vi.fn(async () => undefined),
}))

vi.mock('../../src/stores/character', () => ({
  useCharacterStore: () => ({
    characters: [{
      id: 7,
      name: '林舟',
      roleWeight: 'main',
      moralAxis: 'good',
      orderAxis: 'neutral',
      background: '逃避故乡',
      arc: '承担责任',
    }],
    loadAll: mocks.loadChars,
  }),
}))

vi.mock('../../src/stores/outline', () => ({
  useOutlineStore: () => ({ loadAll: mocks.loadOutline }),
}))

vi.mock('../../src/stores/character-driven-plan', () => ({
  useCharacterDrivenPlanStore: () => mocks.planStore,
}))

vi.mock('../../src/components/agent/useMasterCopilot', () => ({
  useMasterCopilot: () => mocks.copilot,
}))

vi.mock('../../src/components/shared/Dialog', () => ({
  useDialog: () => ({
    prompt: vi.fn(async () => null),
    confirm: vi.fn(async () => false),
  }),
}))

import CharacterDrivenPlotPanel from '../../src/components/outline/CharacterDrivenPlotPanel'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const project = {
  id: 1,
  workspaceUid: 'WS-00000000-0000-4000-8000-000000000001',
  workspacePurpose: 'independent-work',
  name: '归途项目',
  activeWorldId: 11,
  activeWorkId: 12,
  enableMultiWorld: false,
  createdAt: 1,
  updatedAt: 1,
} as Project

const plan = {
  id: 42,
  projectId: 1,
  name: '归乡弧光',
  arcs: JSON.stringify([{
    characterId: 7,
    name: '林舟',
    role: '主角',
    initialState: '逃避故乡与旧案',
    targetState: '主动承担守护故乡的责任',
  }]),
  userHint: '必须服务既有主线',
  generatedVolumes: '[]',
  status: 'draft',
  version: 1,
  parentPlanId: null,
  createdAt: 1,
  updatedAt: 1,
}

const mounted: Array<{ host: HTMLDivElement; root: ReturnType<typeof createRoot> }> = []

async function renderPanel() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounted.push({ host, root })
  await act(async () => root.render(createElement(CharacterDrivenPlotPanel, {
    project,
    worldGroupId: null,
  })))
  return { host, root }
}

function resetState() {
  mocks.planStore = {
    plans: [plan],
    currentPlanId: plan.id,
    activePlanId: null,
    loading: false,
    loadAll: mocks.loadPlans,
    selectPlan: vi.fn(),
    createPlan: vi.fn(async () => undefined),
    copyAsNewVersion: vi.fn(async () => undefined),
    renamePlan: vi.fn(async () => undefined),
    saveInputs: mocks.saveInputs,
    markAdopted: vi.fn(async () => undefined),
    setActivePlan: vi.fn(async () => undefined),
    deletePlan: vi.fn(async () => undefined),
  }
  mocks.copilot = {
    pendingCandidates: [],
    loading: false,
    busy: false,
    recoveryAvailable: false,
    error: null,
    submitTargetedRequest: mocks.submitTargetedRequest,
    updateCandidate: mocks.updateCandidate,
    adoptCandidate: mocks.adoptCandidate,
    rejectCandidate: mocks.rejectCandidate,
    resume: vi.fn(async () => undefined),
    stop: vi.fn(),
  }
}

beforeEach(() => resetState())

afterEach(async () => {
  vi.clearAllMocks()
  while (mounted.length) {
    const item = mounted.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
})

describe('R-HARNESS35 · 角色驱动面板接入 outline.character-driven Skill', () => {
  it('生成按钮保存作者输入后只提交固定方案的受治理任务', async () => {
    const { host } = await renderPanel()
    const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button'))
      .find(item => item.textContent?.includes('生成剧情大纲'))!
    expect(button.disabled).toBe(false)
    await act(async () => button.click())
    expect(mocks.saveInputs).toHaveBeenCalledWith(42, {
      arcs: [expect.objectContaining({
        characterId: 7,
        initialState: '逃避故乡与旧案',
        targetState: '主动承担守护故乡的责任',
      })],
      userHint: '必须服务既有主线',
    })
    expect(mocks.submitTargetedRequest).toHaveBeenCalledWith(
      expect.stringContaining('编排与既有主线一致的卷章方案'),
      expect.objectContaining({
        agentId: 'outline',
        skillId: 'outline.character-driven',
        characterDrivenPlanId: 42,
      }),
      'zh-CN',
    )
  })

  it('刷新恢复的同方案候选可编辑、拒绝和保存，异方案候选不混入', async () => {
    const candidate = {
      event: {
        id: 77,
        content: JSON.stringify([{
          volumeTitle: '第一卷 归途',
          volumeSummary: '林舟回乡追查旧案。',
          characterArcs: '林舟从逃避转向承担。',
          chapters: [{
            title: '第一章 城门',
            summary: '林舟得知新证据。',
            keyCharacters: ['林舟'],
            arcProgress: '林舟决定调查。',
          }],
        }]),
      },
      payload: {
        skillId: 'outline.character-driven',
        characterDrivenPlanId: 42,
        label: '角色驱动卷章方案',
        contextSources: ['characterDrivenPlan', 'storyCore'],
        contextEvidence: {
          profile: 'balanced',
          included: ['characterDrivenPlan', 'storyCore'],
          trimmed: [],
          estimatedInputTokens: 420,
        },
      },
    }
    mocks.copilot.pendingCandidates = [candidate, {
      ...candidate,
      event: { ...candidate.event, id: 78 },
      payload: { ...candidate.payload, characterDrivenPlanId: 99 },
    }]
    const { host } = await renderPanel()

    const editor = host.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="角色驱动卷章候选内容"]',
    )!
    expect(editor).not.toBeNull()
    expect(host.querySelectorAll('textarea[aria-label="角色驱动卷章候选内容"]')).toHaveLength(1)
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
        editor,
        editor.value.replace('归途', '返乡'),
      )
      editor.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(mocks.updateCandidate).toHaveBeenCalledWith(77, expect.stringContaining('返乡'))

    const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>('button'))
    await act(async () => buttons.find(item => item.textContent?.includes('拒绝'))!.click())
    expect(mocks.rejectCandidate).toHaveBeenCalledWith(candidate)
    await act(async () => buttons.find(item => item.textContent?.includes('保存到当前方案'))!.click())
    expect(mocks.adoptCandidate).toHaveBeenCalledWith(candidate)
    expect(mocks.loadPlans).toHaveBeenCalled()
    expect(host.textContent).toContain('其它待确认候选')
  })
})
const nextLanguage = (locale: LangCode) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
function preview(locale: LangCode) {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang(locale)
}
afterEach(() => { setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs() })
it.each(SUPPORTED_LOCALES)('%s updates the entire planning form without rereading, saving or replacing an active draft, then submits the click language', async locale => {
  preview(locale)
  const { host } = await renderPanel(), u = outlineRulesUiTranslator(locale)
  expect(host.textContent).toContain(u('title'))
  const textarea = Array.from(host.querySelectorAll<HTMLTextAreaElement>('textarea')).find(el=>el.placeholder === u('startPlaceholder'))!
  const raw = 'AUTHOR 原文 {value} $& $$ é 😀\r\nOriginal ending  '
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(textarea,raw)
    textarea.dispatchEvent(new Event('input',{bubbles:true}))
    textarea.dispatchEvent(new Event('change',{bubbles:true}))
  })
  textarea.focus(); textarea.setSelectionRange(3,7)
  const reads = [mocks.loadChars.mock.calls.length,mocks.loadOutline.mock.calls.length,mocks.loadPlans.mock.calls.length]
  const next = nextLanguage(locale)
  await act(async () => setLang(next))
  expect(host.contains(textarea)).toBe(true); expect(document.activeElement).toBe(textarea)
  expect(textarea.value).toBe(raw); expect(textarea.selectionStart).toBe(3); expect(textarea.selectionEnd).toBe(7)
  expect(textarea.placeholder).toBe(outlineRulesUiTranslator(next)('startPlaceholder'))
  expect([mocks.loadChars.mock.calls.length,mocks.loadOutline.mock.calls.length,mocks.loadPlans.mock.calls.length]).toEqual(reads)
  expect(mocks.saveInputs).not.toHaveBeenCalled(); expect(mocks.submitTargetedRequest).not.toHaveBeenCalled()
  const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(el=>el.textContent?.trim()===outlineRulesUiTranslator(next)('generatePlot'))!
  mocks.saveInputs.mockImplementationOnce(async () => { setLang(nextLanguage(next)) })
  await act(async () => button.click())
  const instruction = outlineRulesGenerationTranslator(next)('defaultDriven')
  expect(mocks.submitTargetedRequest).toHaveBeenCalledOnce()
  expect(mocks.submitTargetedRequest).toHaveBeenCalledWith(instruction,expect.objectContaining({skillId:'outline.character-driven',instruction,characterDrivenPlanId:42}),next)
})
it.each(SUPPORTED_LOCALES)('%s translates restored candidate metadata while retaining the raw candidate and blocking actions during IME', async locale => {
  preview(locale)
  const source = runtime.captures.find(row=>row.kind==='driven')!.candidate
  const candidate = structuredClone(source)
  candidate.event.id=77;candidate.payload.characterDrivenPlanId=42
  mocks.copilot.pendingCandidates=[candidate]
  const {host}=await renderPanel(),u=outlineRulesUiTranslator(locale)
  const editor=host.querySelector<HTMLTextAreaElement>('textarea[aria-label="'+u('drivenCandidate')+'"]')!
  expect(editor.value).toBe(candidate.event.content)
  editor.focus();editor.setSelectionRange(2,9)
  await act(async()=>editor.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})))
  const next=nextLanguage(locale);await act(async()=>setLang(next))
  expect(document.activeElement).toBe(editor);expect(editor.selectionStart).toBe(2);expect(editor.value).toBe(candidate.event.content)
  for(const key of ['reject','saveToPlan'] as const) {
    const button=Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(el=>el.textContent?.trim()===outlineRulesUiTranslator(next)(key))!
    expect(button.disabled).toBe(true);await act(async()=>button.click())
  }
  expect(mocks.rejectCandidate).not.toHaveBeenCalled();expect(mocks.adoptCandidate).not.toHaveBeenCalled()
  expect(mocks.updateCandidate).not.toHaveBeenCalled()
  await act(async()=>editor.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})))
  const apply=Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(el=>el.textContent?.trim()===outlineRulesUiTranslator(next)('saveToPlan'))!
  await act(async()=>apply.click());expect(mocks.adoptCandidate).toHaveBeenCalledWith(candidate)
  const text=host.textContent ?? ''
  if(next!=='zh-CN') {
    let own=text
    for(const raw of [plan.name,'林舟','主角','逃避故乡与旧案','主动承担守护故乡的责任','必须服务既有主线'])own=own.split(raw).join('')
    expect(own).not.toMatch(/\p{Script=Han}/u)
  }
})

it.each(SUPPORTED_LOCALES)('%s re-renders a concrete input-save conflict without retrying or replacing the dirty draft', async locale => {
  preview(locale); const { host } = await renderPanel(), u = outlineRulesUiTranslator(locale)
  const editor = Array.from(host.querySelectorAll<HTMLTextAreaElement>('textarea')).find(node => node.placeholder === u('startPlaceholder'))!
  const raw = 'AUTHOR 原文 {arc} $& é 😀'
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(editor, raw)
    editor.dispatchEvent(new Event('input', { bubbles: true })); editor.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const error = new OutlineRulesGuardErrorV1('planChanged')
  mocks.saveInputs.mockRejectedValueOnce(error)
  const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(node => node.textContent?.trim() === u('generatePlot'))!
  await act(async () => button.click())
  expect(host.textContent).toContain(outlineRulesGuardFailureTextV1(locale, error))
  expect(mocks.submitTargetedRequest).not.toHaveBeenCalled()
  editor.focus(); editor.setSelectionRange(2, 5)
  const calls = mocks.saveInputs.mock.calls.length, next = nextLanguage(locale)
  await act(async () => setLang(next))
  expect(host.textContent).toContain(outlineRulesGuardFailureTextV1(next, error))
  expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
  expect(document.activeElement).toBe(editor); expect(editor.selectionStart).toBe(2); expect(editor.value).toBe(raw)
  expect(mocks.saveInputs).toHaveBeenCalledTimes(calls); expect(mocks.submitTargetedRequest).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s preserves an invalid saved candidate and translates its exact read failure instead of crashing or repairing the record', async locale => {
  preview(locale); const raw = '{AUTHOR 原文 é 😀 $&'
  mocks.planStore.plans = [{ ...plan, generatedVolumes: raw }]
  const { host, root } = await renderPanel()
  const error = new OutlineRulesGuardErrorV1('invalidJsonArray', { label: { key: 'drivenPlan', path: ' generatedVolumes' } })
  expect(host.querySelector('[role="alert"] p')?.textContent).toBe(outlineRulesGuardFailureTextV1(locale, error))
  const original = host.querySelector<HTMLTextAreaElement>('textarea[readonly]')!
  expect(original.value).toBe(raw)
  const next = nextLanguage(locale); await act(async () => setLang(next))
  expect(host.querySelector('[role="alert"] p')?.textContent).toBe(outlineRulesGuardFailureTextV1(next, error))
  expect(host.querySelector('textarea[readonly]')).toBe(original); expect(original.value).toBe(raw)
  expect(mocks.planStore.plans[0].generatedVolumes).toBe(raw)
  expect(mocks.saveInputs).not.toHaveBeenCalled(); expect(mocks.submitTargetedRequest).not.toHaveBeenCalled()
  mocks.planStore.plans = [{ ...plan, generatedVolumes: '[]' }]
  await act(async () => root.render(createElement(CharacterDrivenPlotPanel, { project, worldGroupId: null })))
  expect(host.querySelector('[role="alert"]')).toBeNull(); expect(host.querySelector('textarea[readonly]')).toBeNull()
  expect(mocks.saveInputs).not.toHaveBeenCalled(); expect(mocks.submitTargetedRequest).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s re-renders the actual owned Copilot failure without replaying work or replacing the active editor', async locale => {
  preview(locale)
  const error = new OutlineRulesCopilotErrorV1('drivenStale')
  mocks.copilot.error = error.message; mocks.copilot.errorCause = error
  const { host } = await renderPanel()
  const editor = host.querySelector<HTMLTextAreaElement>('textarea')!
  expect(host.textContent).toContain(authorSaveFailureText(locale, error))
  editor.focus(); editor.setSelectionRange(0, 0)
  const value = editor.value
  const calls = [mocks.saveInputs.mock.calls.length, mocks.submitTargetedRequest.mock.calls.length]
  const next = nextLanguage(locale); await act(async () => setLang(next))
  expect(host.textContent).toContain(authorSaveFailureText(next, error))
  expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
  expect(document.activeElement).toBe(editor); expect(editor.value).toBe(value)
  expect([mocks.saveInputs.mock.calls.length, mocks.submitTargetedRequest.mock.calls.length]).toEqual(calls)
})

it.each(SUPPORTED_LOCALES)('%s keeps the click language for outline import even when the pending input save switches the UI language', async locale => {
  preview(locale)
  const volumes = runtime.captures.find(row => row.kind === 'driven')!.output
  const selection = { id: plan.id, original: JSON.stringify(volumes), indexes: [0] }
  const scope = { projectId: 1, worldId: 11, workId: 12 }
  mocks.planStore.plans = [{ ...plan, generatedVolumes: selection.original, status: 'generated' }]
  let release: (() => void) | undefined
  const write = vi.spyOn(outlineAdoption, 'adoptCharacterDrivenVolumes').mockImplementationOnce(() => new Promise(resolve => {
    release = () => resolve({ volumeIds: [100], chapterIds: [101] })
  }))
  try {
    const { host } = await renderPanel(), u = outlineRulesUiTranslator(locale)
    mocks.loadPlans.mockClear()
    mocks.loadOutline.mockClear()
    const editor = Array.from(host.querySelectorAll<HTMLTextAreaElement>('textarea')).find(node => node.placeholder === u('startPlaceholder'))!
    const raw = 'AUTHOR original input 原文'
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(editor, raw)
      editor.dispatchEvent(new Event('input', { bubbles: true })); editor.dispatchEvent(new Event('change', { bubbles: true }))
    })
    mocks.saveInputs.mockImplementationOnce(async () => { setLang(nextLanguage(locale)) })
    const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(node => node.textContent?.trim() === u('importSelected', { count: 1 }))!
    await act(async () => button.click())
    expect(mocks.saveInputs).toHaveBeenCalledOnce()
    expect(getLang()).toBe(nextLanguage(locale))
    expect(write.mock.calls).toEqual([[{ projectId: 1, scope, selection, locale }]])
    expect(mocks.loadPlans).not.toHaveBeenCalled()
    expect(mocks.loadOutline).not.toHaveBeenCalled()
    expect(mocks.planStore.markAdopted).not.toHaveBeenCalled(); expect(editor.value).toBe(raw)
    await act(async () => release!())
    // Import commits the plan status and outline together. The UI only reloads both.
    expect(mocks.planStore.markAdopted).not.toHaveBeenCalled()
    expect(mocks.loadPlans.mock.calls).toEqual([[scope]])
    expect(mocks.loadOutline.mock.calls).toEqual([[scope]])
    expect(host.textContent).toContain(outlineRulesUiTranslator(nextLanguage(locale))('imported'))
    expect(mocks.submitTargetedRequest).not.toHaveBeenCalled()
  } finally { release?.(); write.mockRestore() }
})
it.each(SUPPORTED_LOCALES)('%s shows a native outline-import failure, retains the selected output and succeeds only after an explicit retry', async locale => {
  preview(locale)
  const volumes = runtime.captures.find(row => row.kind === 'driven')!.output
  const selection = { id: plan.id, original: JSON.stringify(volumes), indexes: [0] }
  const scope = { projectId: 1, worldId: 11, workId: 12 }
  mocks.planStore.plans = [{ ...plan, generatedVolumes: selection.original, status: 'generated' }]
  const error = new OutlineRulesVolumeAdoptionErrorV1('Original volume')
  const write = vi.spyOn(outlineAdoption, 'adoptCharacterDrivenVolumes').mockRejectedValueOnce(error).mockResolvedValueOnce({ volumeIds: [100], chapterIds: [101] })
  try {
    const { host } = await renderPanel(), u = outlineRulesUiTranslator(locale)
    mocks.loadPlans.mockClear()
    mocks.loadOutline.mockClear()
    const button = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(node => node.textContent?.trim() === u('importSelected', { count: 1 }))!
    await act(async () => button.click())
    expect(write.mock.calls).toEqual([[{ projectId: 1, scope, selection, locale }]])
    expect(host.textContent).toContain(authorSaveFailureText(locale, error))
    expect(mocks.planStore.markAdopted).not.toHaveBeenCalled()
    expect(mocks.loadPlans).not.toHaveBeenCalled()
    expect(mocks.loadOutline).not.toHaveBeenCalled()
    const next = nextLanguage(locale); await act(async () => setLang(next))
    expect(host.textContent).toContain(authorSaveFailureText(next, error)); expect(write).toHaveBeenCalledOnce()
    expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
    expect(mocks.planStore.plans[0].generatedVolumes).toBe(JSON.stringify(volumes))
    const retry = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(node => node.textContent?.trim() === outlineRulesUiTranslator(next)('importSelected', { count: 1 }))!
    await act(async () => retry.click())
    expect(write.mock.calls).toEqual([
      [{ projectId: 1, scope, selection, locale }],
      [{ projectId: 1, scope, selection, locale: next }],
    ])
    // Import commits the plan status and outline together. The UI only reloads both.
    expect(mocks.planStore.markAdopted).not.toHaveBeenCalled()
    expect(mocks.loadPlans.mock.calls).toEqual([[scope]])
    expect(mocks.loadOutline.mock.calls).toEqual([[scope]])
    expect(host.textContent).toContain(outlineRulesUiTranslator(next)('imported'))
    expect(mocks.submitTargetedRequest).not.toHaveBeenCalled()
  } finally { write.mockRestore() }
})
