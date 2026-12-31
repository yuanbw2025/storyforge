import currentChinese from '../../src/i18n/domains/outline-workshop/zh-CN.json'
import { useCapturedLongformInstructions } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { WorkshopUiErrorV1, workshopUiTranslatorV1, type WorkshopUiKeyV1 } from '../../src/i18n/outline-workshop-ui-source'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssembleContextResult } from '../../src/lib/registry/types'

prepareLanguageSwitches()

const mocks = vi.hoisted(() => {
  const outputs: Record<string, string> = {
    'outline.workshop.scan': 'SCAN_RAW',
    'outline.workshop.motivation': 'MOTIVATION_RAW',
    'outline.workshop.collision': 'COLLISION_RAW',
    'review.outline-workshop': JSON.stringify({
      advisories: [],
      cognitionReferences: [],
      canonClaims: [],
    }),
    'outline.workshop.scenes': JSON.stringify({
      openingHook: 'Opening transition',
      endingCliffhanger: 'Footsteps behind the door',
      sceneLocation: 'Room',
      emotionArc: 'rising',
      appearingCharacterIds: [],
      foreshadowIds: [],
      prohibitions: ['No premature knowledge'],
      scenes: [{
        title: 'Entry',
        summary: 'Author scene summary',
        location: 'Room',
        conflict: 'Avoid the guard',
        pace: 'fast',
        characterIds: [],
        estimatedWords: 1200,
      }],
      cognitionReferences: [],
      canonClaims: [],
    }),
  }
  return {
    start: vi.fn(async (_messages: unknown, _config: unknown, meta?: { category?: string }) => (
      outputs[meta?.category ?? ''] ?? ''
    )),
  }
})

vi.mock('../../src/hooks/useAIStream', () => ({
  useAIStream: () => ({
    output: '',
    isStreaming: false,
    error: null,
    tokenUsage: null,
    operation: null,
    start: mocks.start,
    stop: vi.fn(),
    reset: vi.fn(),
    setOperation: vi.fn(),
  }),
}))

vi.mock('../../src/lib/registry/assemble-context', () => ({
  assembleContext: vi.fn(async (): Promise<AssembleContextResult> => ({
    text: 'SOURCE_FULL',
    included: ['chapterOutline'],
    segments: [{
      label: '章纲',
      layer: 'L1',
      content: 'OUTLINE_RAW',
      tokens: 5,
      trimmable: false,
    }],
    omitted: [],
    trimmed: [],
    totalInputTokens: 5,
    inputBudget: 48_000,
    overBudgetBeforeTrim: false,
    overBudgetAfterTrim: false,
  })),
}))

vi.mock('../../src/lib/consistency/held-items', async importOriginal => {
  const original = await importOriginal<typeof import('../../src/lib/consistency/held-items')>()
  return { ...original, readProjectHeldItems: vi.fn(async () => []) }
})

vi.mock('../../src/lib/knowledge-ledger/knowledge-ledger', async importOriginal => {
  const original = await importOriginal<typeof import('../../src/lib/knowledge-ledger/knowledge-ledger')>()
  return {
    ...original,
    readCognitionAuditSnapshot: vi.fn(async () => ({ catalog: [], projected: [] })),
  }
})

vi.mock('../../src/lib/fact-ledger/setting-assertions', async importOriginal => {
  const original = await importOriginal<typeof import('../../src/lib/fact-ledger/setting-assertions')>()
  return { ...original, readCanonAssertions: vi.fn(async () => []) }
})

import { getLang, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { captureOutlineWorkshopInstructionsV1 } from '../../src/i18n/outline-workshop'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { prepareGenerationNode, runGenerationNode } from '../../src/lib/generation/generation-node'
import { OUTLINE_WORKSHOP_CATALOGS } from '../../src/i18n/outline-workshop-catalogs'
import { outlineWorkshopTranslatorV1 } from '../../src/i18n/outline-workshop-source'
import { buildOutlineWorkshopMessages, createOutlineWorkshopNode, OUTLINE_WORKSHOP_STAGES, type OutlineWorkshopNodeInput } from '../../src/lib/outline/workshop'
import legacy from '../fixtures/i18n/outline-workshop-legacy-v1.json'
import ChapterOutlineWorkshop from '../../src/components/outline/ChapterOutlineWorkshop'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const mounted: Array<{ host: HTMLDivElement; root: ReturnType<typeof createRoot> }> = []

afterEach(async () => {
  mocks.start.mockClear()
  setLang('zh-CN')
  vi.unstubAllEnvs()
  while (mounted.length > 0) {
    const item = mounted.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
})

async function mount() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounted.push({ host, root })
  const onAdopt = vi.fn(async () => true)
  const onClose = vi.fn()
  await act(async () => {
    root.render(createElement(ChapterOutlineWorkshop, {
      project: {
        id: 1,
        name: 'Workshop fixture',
        workspaceUid: 'workshop-native-fixture', workspacePurpose: 'independent-work',
        activeWorldId: 1, activeWorkId: 1,
        enableMultiWorld: false,
        createdAt: 1,
        updatedAt: 1,
      },
      chapter: {
        id: 2,
        projectId: 1,
        parentId: null,
        type: 'chapter',
        title: 'Author chapter',
        summary: 'Author scene summary',
        order: 0,
        createdAt: 1,
        updatedAt: 1,
      },
      nodes: [{
        id: 2,
        projectId: 1,
        parentId: null,
        type: 'chapter',
        title: 'Author chapter',
        summary: 'Author scene summary',
        order: 0,
        createdAt: 1,
        updatedAt: 1,
      }],
      characters: [],
      onAdopt,
      onClose,
    }))
    await Promise.resolve()
    await Promise.resolve()
  })
  return { host, onAdopt, onClose }
}

function button(host: HTMLElement, key: WorkshopUiKeyV1): HTMLButtonElement {
  const text = workshopUiTranslatorV1(getLang())(key)
  return Array.from(host.querySelectorAll('button'))
    .find(item => item.textContent?.includes(text)) as HTMLButtonElement
}


beforeEach(() => { vi.clearAllMocks(); vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN') })

function jsonExample(text: string): unknown {
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
}
function protocolShape(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return value.map(item => protocolShape(item, key))
  if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, protocolShape(v, k)]))
  return typeof value === 'string' && !['emotionArc', 'pace'].includes(key) ? '<narrative>' : value
}

describe('I18N · full five-stage chapter workshop requests', () => {
  it('retains all ten independently captured original requests byte for byte', async () => {
    useCapturedLongformInstructions('outline-workshop', currentChinese)
    const instructions = await captureOutlineWorkshopInstructionsV1('zh-CN')
    for (const row of legacy.messages) {
      const stage = row.stage as typeof OUTLINE_WORKSHOP_STAGES[number]
      for (const variant of ['full', 'empty'] as const) {
        const input = (variant === 'full' ? legacy.input : legacy.empty) as OutlineWorkshopNodeInput
        expect(buildOutlineWorkshopMessages(stage, input)).toEqual(row[variant])
        expect(buildOutlineWorkshopMessages(stage, input, instructions)).toEqual(row[variant])
      }
    }
  })

  it.each(SUPPORTED_LOCALES)('%s supplies complete native messages with identical JSON keys, codes and numeric constraints', async locale => {
    const instructions = await captureOutlineWorkshopInstructionsV1(locale)
    for (const row of legacy.messages) {
      const stage = row.stage as typeof OUTLINE_WORKSHOP_STAGES[number]
      const messages = buildOutlineWorkshopMessages(stage, legacy.input as OutlineWorkshopNodeInput, instructions)
      expect(messages.map(message => message.role)).toEqual(['system', 'user'])
      if (locale !== 'zh-CN') expect(messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
      expect(messages[0].content.match(/\d+/g)).toEqual(row.full[0].content.match(/\d+/g))
      if (stage === 'quality' || stage === 'scenes') expect(protocolShape(jsonExample(messages[0].content))).toEqual(protocolShape(jsonExample(row.full[0].content)))
      // Source-owned author text is never substituted or translated.
      const author = { ...legacy.input, chapterTitle: '作者标题 Ω', chapterSummary: '作者原文 <b>kept</b>' } as OutlineWorkshopNodeInput
      const original = buildOutlineWorkshopMessages(stage, author, instructions)[1].content
      expect(original).toContain(author.chapterTitle)
      expect(original).toContain(author.chapterSummary)
    }
  })

  it.each(SUPPORTED_LOCALES)('%s reuses the actual frozen node through all five UI confirmations', async locale => {
    await setLang(locale)
    const { host, onAdopt } = await mount()
    for (const stage of OUTLINE_WORKSHOP_STAGES) {
      const visible = host.cloneNode(true) as HTMLElement
      visible.querySelectorAll('[data-i18n-original-content], [data-i18n-original-diagnostic]').forEach(node => node.remove())
      if (locale !== 'zh-CN') expect(visible.textContent).not.toMatch(/\p{Script=Han}/u)
      await act(async () => { button(host, 'generate').click() })
      await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledTimes(OUTLINE_WORKSHOP_STAGES.indexOf(stage) + 1))
      await act(async () => { await Promise.resolve() })
      expect(onAdopt).not.toHaveBeenCalled()
      const call = mocks.start.mock.calls[mocks.start.mock.calls.length - 1]
      const messages = call[0] as Array<{ role: string; content: string }>
      expect(messages[0].content).toBe(outlineWorkshopTranslatorV1(await captureOutlineWorkshopInstructionsV1(locale))(`system_${stage}`))
      if (locale !== 'zh-CN') expect(messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
      if (stage !== 'scenes') await act(async () => { button(host, 'confirm').click() })
    }
    await act(async () => { button(host, 'adopt').click() })
    expect(onAdopt).toHaveBeenCalledOnce()
    expect(mocks.start.mock.calls.map(call => call[2]?.category)).toEqual(['outline.workshop.scan', 'outline.workshop.motivation', 'outline.workshop.collision', 'review.outline-workshop', 'outline.workshop.scenes'])
  })
})

it.each(SUPPORTED_LOCALES)('%s refuses an actually changed instruction resource at node dispatch', async locale => {
  const instructions = await captureOutlineWorkshopInstructionsV1(locale)
  const start = vi.fn(async () => 'MODEL_OUTPUT')
  const node = createOutlineWorkshopNode({ stage: 'scan', projectId: 1, chapterIdentity: 2, ai: { start }, instructions })
  const prepared = prepareGenerationNode(node, legacy.input as OutlineWorkshopNodeInput)
  const resource = OUTLINE_WORKSHOP_CATALOGS[locale], original = resource.system_scan
  try {
    resource.system_scan = original + ' CHANGED'
    await expect(runGenerationNode(node, prepared)).rejects.toThrow()
    expect(start).not.toHaveBeenCalled()
  } finally { resource.system_scan = original }
})

it.each(SUPPORTED_LOCALES)('%s guards each of the five formal entries after transport preparation', async locale => {
  for (const stage of OUTLINE_WORKSHOP_STAGES) {
    const instructions = await captureOutlineWorkshopInstructionsV1(locale)
    const resource = OUTLINE_WORKSHOP_CATALOGS[locale], original = resource.system_scan
    let dispatched = false
    const start = vi.fn(async (_messages: unknown, _config: unknown, _meta: unknown, _resolution?: unknown, result?: { beforeModelDispatch?: () => Promise<void> }) => {
      resource.system_scan = original + ' LATE_CHANGE'
      await result?.beforeModelDispatch?.()
      dispatched = true
      return 'MODEL_OUTPUT'
    })
    const node = createOutlineWorkshopNode({ stage, projectId: 1, chapterIdentity: 2, ai: { start }, instructions })
    try {
      await expect(runGenerationNode(node, prepareGenerationNode(node, legacy.input as OutlineWorkshopNodeInput))).rejects.toThrow()
      expect(start).toHaveBeenCalledOnce()
      expect(dispatched).toBe(false)
    } finally { resource.system_scan = original }
  }
})

it.each(SUPPORTED_LOCALES)('%s keeps the real preview message and author edits after a later UI language change', async locale => {
  setLang(locale)
  const { host, onAdopt } = await mount()
  await act(async () => { (host.querySelector('input[type=checkbox]') as HTMLInputElement).click() })
  await act(async () => { button(host, 'generate').click() })
  await vi.waitFor(() => expect(host.querySelector('[data-testid=prompt-preview-gate]')).not.toBeNull())
  const textarea = host.querySelector('textarea') as HTMLTextAreaElement, original = textarea.value
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, original + '\nAUTHOR_PREVIEW_EDIT')
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => setLang(locale === 'es' ? 'en' : 'es'))
  expect((host.querySelector('textarea') as HTMLTextAreaElement).value).toBe(original + '\nAUTHOR_PREVIEW_EDIT')
  await act(async () => { button(host, 'previewSend').click() })
  await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledOnce())
  expect((mocks.start.mock.calls[0][0] as Array<{ content: string }>)[0].content).toBe(original + '\nAUTHOR_PREVIEW_EDIT')
  expect(onAdopt).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN'))('%s passes the click language through the actual pending evidence read', async locale => {
  const { host, onAdopt } = await mount()
  await captureOutlineWorkshopInstructionsV1(locale)
  const assembled = (await vi.mocked(assembleContext).mock.results[0].value)!
  let release!: (value: typeof assembled) => void
  vi.mocked(assembleContext).mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
  await act(async () => setLang(locale))
  await act(async () => { button(host, 'generate').click() })
  await vi.waitFor(() => expect(release).toBeTypeOf('function'))
  expect(vi.mocked(assembleContext).mock.calls[1][0].locale).toBe(locale)
  await act(async () => setLang(locale === 'es' ? 'fr' : 'es'))
  await act(async () => release(assembled))
  await vi.waitFor(() => expect(mocks.start).toHaveBeenCalledOnce())
  expect((mocks.start.mock.calls[0][0] as Array<{ content: string }>)[0].content).toBe(outlineWorkshopTranslatorV1(await captureOutlineWorkshopInstructionsV1(locale))('system_scan'))
  expect(onAdopt).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s keeps an owned node failure as the same transient cause when the UI language changes', async locale => {
  setLang(locale)
  const { host } = await mount(), failure = new WorkshopUiErrorV1('errorPrerequisite', { stage: 'collision' })
  mocks.start.mockRejectedValueOnce(failure)
  await act(async () => { button(host, 'generate').click() })
  await vi.waitFor(() => expect(host.querySelector('[role=alert]')?.textContent).toContain(failure.formatNative(locale)))
  const next = locale === 'es' ? 'fr' : 'es'
  await act(async () => setLang(next))
  expect(host.querySelector('[role=alert]')?.textContent).toContain(failure.formatNative(next))
  expect(mocks.start).toHaveBeenCalledOnce()
  expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
})

it.each(SUPPORTED_LOCALES)('%s folds an unknown read diagnostic, switches labels without rereading, and retries only explicitly', async locale => {
  setLang(locale)
  vi.mocked(assembleContext).mockRejectedValueOnce(new Error('原始存储故障 <img src=x>'))
  const { host } = await mount()
  await vi.waitFor(() => expect(host.querySelector('[role=alert]')).not.toBeNull())
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toBe('原始存储故障 <img src=x>')
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('img')).toBeNull()
  const next = locale === 'es' ? 'en' : 'es'
  await act(async () => setLang(next))
  expect(assembleContext).toHaveBeenCalledOnce()
  expect(host.querySelector('[role=alert] > p')?.textContent).toBe(workshopUiTranslatorV1(next)('failedLoad'))
  expect(mocks.start).not.toHaveBeenCalled()
  await act(async () => { button(host, 'retry').click() })
  await vi.waitFor(() => expect(host.querySelector('[role=alert]')).toBeNull())
  expect(assembleContext).toHaveBeenCalledTimes(2)
})
