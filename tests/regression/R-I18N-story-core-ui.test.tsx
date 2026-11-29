import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { storyCoreFieldLabelV1 } from '../../src/i18n/story-core-presentation'
import { formatStoryCoreGenerationRequestV1, STORY_CORE_FIELDS } from '../../src/lib/agent/story-core-copilot'
import type { Project } from '../../src/lib/types'
import type { PendingMasterCandidate } from '../../src/components/agent/useMasterCopilot'
import type { ComponentProps } from 'react'
import type PromptRunPanel from '../../src/components/shared/PromptRunPanel'

const mocks = vi.hoisted(() => ({
  copilot: {
    authorRequest: '', events: [], pendingCandidates: [] as PendingMasterCandidate[],
    loading: false, busy: false, error: null as string | null,
    submitTargetedRequest: vi.fn(async () => undefined),
    updateCandidate: vi.fn(async () => undefined), flushCandidateDraft: vi.fn(async () => undefined),
    rejectCandidate: vi.fn(async () => undefined), adoptCandidate: vi.fn(async () => undefined),
    setAuthorRequest: vi.fn(), stop: vi.fn(), discuss: vi.fn(), submit: vi.fn(),
  },
  worldview: { storyCore: null, loading: false, loadError: null as string | null,
    saveStoryCore: vi.fn(async () => undefined), loadAll: vi.fn(async () => undefined) },
  voice: { state: { phase: 'idle', error: null }, listen: vi.fn(), finish: vi.fn(), cancel: vi.fn(), speak: vi.fn() },
}))
vi.mock('../../src/components/agent/useMasterCopilot', () => ({ useMasterCopilot: () => mocks.copilot }))
vi.mock('../../src/stores/worldview', () => ({ useWorldviewStore: () => mocks.worldview }))
vi.mock('../../src/stores/world-group', () => ({ useWorldGroupStore: (selector: (state: { activeGroupId: null }) => unknown) => selector({ activeGroupId: null }) }))
vi.mock('../../src/hooks/useActiveWork', () => ({ useActiveWork: () => null }))
vi.mock('../../src/components/agent/useCompanionVoice', () => ({ useCompanionVoice: () => mocks.voice }))
vi.mock('../../src/components/longform/LongformAgentProgress', () => ({ default: () => null }))
vi.mock('../../src/components/shared/PromptRunPanel', () => ({
  default: (props: ComponentProps<typeof PromptRunPanel>) => <div data-test-prompt-panel="">
    <button type="button" onClick={() => {
      props.onParamChange({ lens: 'Author parameter 原文' })
      props.onSystemOverrideChange('Author system 原文')
      props.onUserOverrideChange('Author user 原文')
    }}>Options</button>
    <output>{JSON.stringify({ params: props.parameterValues, system: props.systemOverride, user: props.userOverride })}</output>
  </div>,
}))
import StoryCorePanel from '../../src/components/worldview/StoryCorePanel'
import ChatCopilotPanel from '../../src/components/agent/ChatCopilotPanel'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const project = { id: 1, activeWorldId: 11, activeWorkId: 12, enableMultiWorld: false,
  workspaceUid: 'WS-00000000-0000-4000-8000-000000000001', workspacePurpose: 'independent-work', createdAt: 1, updatedAt: 1 } as Project
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  mocks.copilot.pendingCandidates = []; mocks.copilot.error = null; mocks.worldview.loadError = null
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.spyOn(indexedDB, 'open'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('STORY_PRESENTATION_NETWORK_FORBIDDEN') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(indexedDB.open).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled()
  expect(mocks.voice.listen).not.toHaveBeenCalled(); expect(mocks.voice.speak).not.toHaveBeenCalled()
  setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
function activeEditor() { return [...host.querySelectorAll<HTMLElement>('.flex-1.min-w-0 > div')].find(node => !node.classList.contains('hidden'))! }
function button(parent: ParentNode, text: string) { return [...parent.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent?.trim() === text)! }
function inputValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
function ownedText() {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node => node.remove())
  let text = clone.textContent ?? ''
  for (const raw of ['Author parameter 原文', 'Author system 原文', 'Author user 原文', 'Candidate 原文\r\n{field}']) text = text.split(raw).join('')
  return text + [...clone.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(node => ['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) ?? '')).join('\n')
}
function candidate(skillId = 'world-origin.story-core'): PendingMasterCandidate {
  return { event: { id: 41, content: JSON.stringify({ field: 'theme', value: 'Candidate 原文\r\n{field}' }), payload: '{}' },
    payload: { version: 1, taskId: 'story-1', skillId, agentId: skillId === 'character.create' ? 'character' : 'world-origin',
      storyCoreField: 'theme', label: '旧系统标题', contextSources: [], baseSnapshot: {} } } as unknown as PendingMasterCandidate
}

it.each(SUPPORTED_LOCALES)('%s preserves all seven editors, modes and overrides across switching and submits native defaults with unchanged pinned targets', async locale => {
  await act(async () => root.render(<StoryCorePanel project={project} />))
  for (const field of STORY_CORE_FIELDS) {
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="故事字段"] button')].find(node => node.querySelector('p')?.textContent?.trim() === storyCoreFieldLabelV1('zh-CN', field))!.click())
    const editor = activeEditor(), hint = editor.querySelector('input')!, raw = `Author hint 原文 {${field}}`
    await act(async () => { inputValue(hint, raw); button(editor, displayMasterUI('zh-CN', 'fieldMode_rewrite')).click(); button(editor, 'Options').click() })
    hint.focus(); hint.setSelectionRange(1, 5)
    const options = editor.querySelector('output')!.textContent, reads = mocks.worldview.loadAll.mock.calls.length
    await act(async () => { await changeLanguage(locale) })
    expect(activeEditor()).toBe(editor); expect(editor.querySelector('input')).toBe(hint)
    expect(document.activeElement).toBe(hint); expect(hint.selectionStart).toBe(1); expect(hint.selectionEnd).toBe(5); expect(hint.value).toBe(raw)
    expect(editor.querySelector('output')!.textContent).toBe(options)
    expect(button(editor, displayMasterUI(locale, 'fieldMode_rewrite')).getAttribute('aria-pressed')).toBe('true')
    expect(mocks.worldview.loadAll).toHaveBeenCalledTimes(reads)
    for (const mode of ['expand', 'rewrite', 'polish'] as const) {
      await act(async () => button(editor, displayMasterUI(locale, `fieldMode_${mode}`)).click())
      await act(async () => button(editor, displayMasterUI(locale, 'storyGenerate')).click())
      const calls = mocks.copilot.submitTargetedRequest.mock.calls
      const call = calls[calls.length - 1] as unknown as [string, { instruction: string; agentId: string; skillId: string; promptExecution: unknown }]
      expect(call).toEqual([formatStoryCoreGenerationRequestV1({ field, mode, hint: raw, locale }), {
        agentId: 'world-origin', skillId: 'world-origin.story-core', instruction: call[0],
        promptExecution: { version: 1, moduleKey: 'story.generate', parameterValues: { lens: 'Author parameter 原文' }, systemOverride: 'Author system 原文', userOverride: 'Author user 原文' },
      }])
      if (locale !== 'zh-CN') expect(call[0].replace(raw, '')).not.toMatch(/\p{Script=Han}/u)
    }
    if (locale !== 'zh-CN') expect(ownedText()).not.toMatch(/\p{Script=Han}/u)
    await act(async () => { await changeLanguage('zh-CN') })
  }
  expect(mocks.copilot.submitTargetedRequest).toHaveBeenCalledTimes(21)
  expect(mocks.worldview.saveStoryCore).not.toHaveBeenCalled()
  expect(mocks.copilot.updateCandidate).not.toHaveBeenCalled(); expect(mocks.copilot.adoptCandidate).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s switches restored story and character candidate headings without mutating their original payload or contents', async locale => {
  for (const kind of ['story', 'character'] as const) {
    mocks.copilot.pendingCandidates = [candidate(kind === 'story' ? 'world-origin.story-core' : 'character.create')]
    const original = JSON.stringify(mocks.copilot.pendingCandidates)
    await act(async () => root.render(<ChatCopilotPanel project={project} worldGroupId={null} worldName="World" onClose={() => undefined} />))
    const card = host.querySelector('.agent-candidate')!
    await act(async () => { await changeLanguage(locale) })
    expect(host.querySelector('.agent-candidate')).toBe(card)
    const label = displayMasterUI(locale, kind === 'story' ? 'storyLabel_theme' : 'characterCandidateLabel')
    expect(card.textContent).toContain(displayMasterUI(locale, 'candidatePending', { label }))
    expect(card.textContent).toContain(displayMasterUI(locale, 'writeLocation', { label, append: '' }))
    expect(card.textContent).not.toContain('旧系统标题')
    expect(JSON.stringify(mocks.copilot.pendingCandidates)).toBe(original)
    expect(mocks.copilot.updateCandidate).not.toHaveBeenCalled(); expect(mocks.copilot.adoptCandidate).not.toHaveBeenCalled()
  }
})

it.each(SUPPORTED_LOCALES)('%s localizes the read guard and keeps exact diagnostics closed while still blocking generation', async locale => {
  mocks.worldview.loadError = 'Original 读取异常\r\n{scope}'
  await act(async () => { await changeLanguage(locale); root.render(<StoryCorePanel project={project} />) })
  expect(host.querySelector('fieldset')?.disabled).toBe(true)
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toBe(mocks.worldview.loadError)
  if (locale !== 'zh-CN') expect(ownedText()).not.toMatch(/\p{Script=Han}/u)
  await act(async () => button(host, displayMasterUI(locale, 'settingsReadRetry')).click())
  expect(mocks.worldview.loadAll).toHaveBeenCalledTimes(2)
  expect(mocks.copilot.submitTargetedRequest).not.toHaveBeenCalled(); expect(mocks.worldview.saveStoryCore).not.toHaveBeenCalled()
})
