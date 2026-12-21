import { CANON_CONTEXT_CATALOGS } from '../../src/i18n/canon-context-catalogs'
import { canonContextError, localizeCanonContextError } from '../../src/i18n/canon-context-error'
import { canonContextTranslator, prepareCanonContextLocale } from '../../src/i18n/canon-context'
import { assertWorkspaceContentRevisionFreshV1 } from '../../src/lib/authoring/content-revision'
import { renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseAIStreamReturn } from '../../src/hooks/useAIStream'
import type { AssembleContextResult } from '../../src/lib/registry/types'
import type { OutlineNode, Project, Work } from '../../src/lib/types'
import { setLang, changeLanguage } from '../../src/i18n'
import { OUTLINE_REQUEST_CATALOGS, outlineRequestTranslatorV1 } from '../../src/i18n/outline-request-source'
import { useOutlineGenerationController } from '../../src/components/outline/useOutlineGenerationController'
import { resolveOutlineGenerationSourceKeysV2 } from '../../src/lib/outline/harness'

const revisionMocks = vi.hoisted(() => ({
  scope: { projectId: 1, worldId: 101, workId: 201 },
  revision: { version: 1 as const, entries: [], vectorHash: 'a'.repeat(64) },
}))

vi.mock('../../src/lib/workspace/scope', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/workspace/scope')>(),
  resolveScope: vi.fn(async () => revisionMocks.scope),
  resolveScopeLike: vi.fn(async () => revisionMocks.scope),
}))
vi.mock('../../src/lib/authoring/content-revision', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/authoring/content-revision')>(),
  captureWorkspaceContentRevisionV1: vi.fn(async () => revisionMocks.revision),
  assertWorkspaceContentRevisionFreshV1: vi.fn(async () => undefined),
}))

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function node(id: number, type: OutlineNode['type'], parentId: number | null, title: string): OutlineNode {
  return {
    id,
    projectId: 1,
    type,
    parentId,
    title,
    summary: `${title}摘要`,
    order: id,
    createdAt: 1,
    updatedAt: 1,
  }
}

function assembled(text: string): AssembleContextResult {
  const sourceKeys = resolveOutlineGenerationSourceKeysV2({
    request: { kind: 'chapters', volumeId: 1 },
  })
  return {
    text,
    included: ['ragSelection'],
    segments: [{ label: 'Gateway 资料', layer: 'L0', content: '守住主线', tokens: 1, trimmable: false }],
    omitted: [],
    trimmed: [],
    totalInputTokens: 1,
    inputBudget: 48_000,
    overBudgetBeforeTrim: false,
    overBudgetAfterTrim: false,
    sourceEvidence: sourceKeys.map(key => ({
      key,
      status: key === 'ragSelection' ? 'included' as const : 'omitted' as const,
      delivery: key === 'ragSelection' ? 'full' as const : 'none' as const,
      originalTokens: key === 'ragSelection' ? 1 : 0,
      inputTokens: key === 'ragSelection' ? 1 : 0,
    })),
  }
}

const project: Project = {
  id: 1,
  workspaceUid: 'WS-00000000-0000-4000-8000-000000000001',
  workspacePurpose: 'independent-work',
  name: '控制器测试',
  enableMultiWorld: true,
  activeWorldId: 101,
  activeWorkId: 201,
  createdAt: 1,
  updatedAt: 1,
}

const work: Work = {
  id: 201, projectId: 1, worldId: 101,
  code: 'WORK-00000000-0000-4000-8000-000000000201',
  kind: 'novel', novelProfile: 'long', title: '控制器测试',
  description: '', genres: ['玄幻'], status: 'drafting',
  targetWordCount: 500_000, currentWordCount: 0,
  includeCultivationProgressInAI: false,
  activeCharacterDrivenPlanId: null, activeNarrativeModuleId: null,
  postAdoptionPolicy: 'suggest',
  postAdoptionTaskTypes: ['organization', 'memory', 'retrieval', 'consistency'],
  postAdoptionBudget: {
    maxModelCalls: 2, maxInputTokens: 48_000, maxOutputTokens: 16_000,
    maxCostUsd: 0.25, allowUnknownCost: false,
  },
  createdAt: 1, updatedAt: 1,
}

const volumes = [
  { ...node(1, 'volume', null, '第一卷'), worldGroupId: 11 },
  { ...node(2, 'volume', null, '第二卷'), worldGroupId: 22 },
]

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const mounted: Array<{ host: HTMLDivElement; root: ReturnType<typeof createRoot> }> = []
let controller: ReturnType<typeof useOutlineGenerationController>

function createAI(operation: string | null = null) {
  return {
    output: '',
    isStreaming: false,
    operation,
    reset: vi.fn(),
    restore: vi.fn(),
    setOperation: vi.fn(),
    start: vi.fn<UseAIStreamReturn['start']>(async () => ''),
  } satisfies Pick<
    UseAIStreamReturn,
    'isStreaming' | 'operation' | 'output' | 'reset' | 'restore' | 'setOperation' | 'start'
  >
}

async function mount(patch: Partial<Parameters<typeof useOutlineGenerationController>[0]> = {}) {
  const ai = createAI()
  const options: Parameters<typeof useOutlineGenerationController>[0] = {
    project,
    work,
    nodes: volumes,
    volumes,
    hint: '',
    runOptions: {},
    ai,
    assembleContext: vi.fn(async () => assembled('GLOBAL')),
    openPromptPanel: vi.fn(),
    clearPreview: vi.fn(),
    onInfo: vi.fn(),
    onError: vi.fn(),
    executionBoundary: 'experimental',
    ...patch,
  }
  function Harness() {
    controller = useOutlineGenerationController(options)
    return createElement('div', null, controller.contextLoading ? 'loading' : 'idle')
  }
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounted.push({ host, root })
  await act(async () => root.render(createElement(Harness)))
  return { options, ai }
}

beforeEach(() => {
})

afterEach(async () => {
  while (mounted.length > 0) {
    const item = mounted.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
  setLang('zh-CN')
  window.history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
})

describe('AUDIT-6 · 大纲生成 controller', () => {
  it('快速切换请求时，旧上下文晚到也不能覆盖新请求', async () => {
    const first = deferred<AssembleContextResult>()
    const second = deferred<AssembleContextResult>()
    const assembleContext = vi.fn((_request: unknown, _worldGroupId: number | null, volumeId?: number | null) => (
      volumeId === 1 ? first.promise : second.promise
    ))
    await mount({ assembleContext })

    let firstPending!: Promise<void>
    let secondPending!: Promise<void>
    await act(async () => {
      firstPending = controller.prepare({ kind: 'chapters', volumeId: 1 })
      await Promise.resolve()
      secondPending = controller.prepare({ kind: 'chapters', volumeId: 2 })
      await Promise.resolve()
    })
    await act(async () => {
      second.resolve(assembled('SECOND'))
      await secondPending
    })
    expect(controller.pendingRequest).toEqual({ kind: 'chapters', volumeId: 2 })
    expect(controller.preparedContext?.operation).toBe('outline.chapter:batch:2')
    expect(controller.preparedContext?.assembled.text).toBe('SECOND')

    await act(async () => {
      first.resolve(assembled('FIRST'))
      await firstPending
    })
    expect(controller.pendingRequest).toEqual({ kind: 'chapters', volumeId: 2 })
    expect(controller.preparedContext?.assembled.text).toBe('SECOND')
  })

  it('确认使用预检快照执行，不重复装配上下文', async () => {
    const assembleContext = vi.fn(async () => assembled('SNAPSHOT'))
    const ai = createAI()
    await mount({ ai, assembleContext })

    await act(async () => { await controller.prepare({ kind: 'chapters', volumeId: 1 }) })
    await act(async () => { await controller.confirm() })

    expect(assembleContext).toHaveBeenCalledOnce()
    expect(ai.setOperation).toHaveBeenCalledWith('outline.chapter:batch:1')
    expect(ai.start).toHaveBeenCalledOnce()
    expect(ai.start.mock.calls[0][2]).toEqual({
      formalEntryId: 'outline.chapter.generate', category: 'outline.chapter', projectId: 1,
    })
    expect(controller.pendingRequest).toBeNull()
  })

  it('正式运行追踪初始化失败会在模型调用前 fail-closed', async () => {
    const malformedAssembly = {
      ...assembled('仍可发送'),
      included: ['unregistered-source'],
      sourceEvidence: [{
        key: 'unregistered-source',
        status: 'included' as const,
        delivery: 'full' as const,
        originalTokens: 1,
        inputTokens: 1,
      }],
    }
    const ai = createAI()
    const onError = vi.fn()
    await mount({
      ai,
      onError,
      assembleContext: vi.fn(async () => malformedAssembly),
      executionBoundary: 'formal',
    })

    await act(async () => { await controller.prepare({ kind: 'chapters', volumeId: 1 }) })
    await act(async () => { await controller.confirm() })

    expect(ai.start).not.toHaveBeenCalled()
    expect(onError.mock.calls.map(([message]) => renderProjectUiMessage(message)())).toContainEqual(expect.stringContaining('实际来源集合'))
  })

  it('透明模式先停在最终消息闸门，编辑后才把本次副本交给 AI', async () => {
    const ai = createAI()
    await mount({ ai })

    await act(async () => { await controller.prepare({ kind: 'chapters', volumeId: 1 }) })
    const originalMessages = controller.preparedNode!.messages.map(message => ({ ...message }))
    await act(async () => controller.setTransparentMode(true))
    await act(async () => { await controller.confirm() })

    expect(ai.start).not.toHaveBeenCalled()
    expect(controller.promptReviewOpen).toBe(true)
    expect(controller.pendingRequest).toEqual({ kind: 'chapters', volumeId: 1 })

    const editedMessages = originalMessages.map((message, index) => (
      index === originalMessages.length - 1
        ? { ...message, content: `${message.content}\n作者本次补充：避免巧合推进。` }
        : message
    ))
    await act(async () => { await controller.confirmMessages(editedMessages) })

    expect(ai.start).toHaveBeenCalledOnce()
    expect(ai.start.mock.calls[0][0]).toEqual(editedMessages)
    expect(originalMessages[originalMessages.length - 1]?.content).not.toContain('作者本次补充')
    expect(controller.pendingRequest).toBeNull()
  })

  it('取消或发起新请求会清掉透明模式与未发送草稿入口', async () => {
    await mount()
    await act(async () => { await controller.prepare({ kind: 'chapters', volumeId: 1 }) })
    await act(async () => controller.setTransparentMode(true))
    await act(async () => { await controller.confirm() })
    expect(controller.promptReviewOpen).toBe(true)

    await act(async () => controller.cancel())
    expect(controller.transparentMode).toBe(false)
    expect(controller.promptReviewOpen).toBe(false)

    await act(async () => { await controller.prepare({ kind: 'chapters', volumeId: 2 }) })
    expect(controller.transparentMode).toBe(false)
    expect(controller.promptReviewOpen).toBe(false)
  })

  it('重试时上下文装配失败会重置会话并反馈，不产生悬空异常', async () => {
    const ai = createAI('outline.volume:batch')
    const onError = vi.fn()
    const assembleContext = vi.fn(async () => { throw new Error('上下文损坏') })
    await mount({ ai, onError, assembleContext })

    await act(async () => { await controller.retry() })

    expect(ai.start).not.toHaveBeenCalled()
    expect(ai.reset).toHaveBeenCalledOnce()
    expect(onError.mock.calls.map(([message]) => renderProjectUiMessage(message)())).toContainEqual('准备大纲生成时出错：上下文损坏。')
  })

  it('取消预检会使在途结果失效并清空请求状态', async () => {
    const pending = deferred<AssembleContextResult>()
    await mount({ assembleContext: vi.fn(() => pending.promise) })

    let preparation!: Promise<void>
    await act(async () => {
      preparation = controller.prepare({ kind: 'single-volume', volumeId: 1 })
      await Promise.resolve()
    })
    await act(async () => controller.cancel())
    expect(controller.pendingRequest).toBeNull()
    expect(controller.contextLoading).toBe(false)

    await act(async () => {
      pending.resolve(assembled('LATE'))
      await preparation
    })
    expect(controller.preparedContext).toBeNull()
  })
})

// Shared controller paths run once in English; all six columns are checked by the resource gate.
it.each(['en'] as const)('%s freezes the actual controller request before asynchronous preparation and later UI switching', async locale => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage(locale)
  const pending = deferred<AssembleContextResult>(), ai = createAI()
  const assembleContext = vi.fn(async (_request: unknown, _world: unknown, _node: unknown, _prior: unknown, _language: unknown) => pending.promise)
  await mount({ ai, assembleContext })
  await act(async () => {
    const preparation = controller.prepare({ kind: 'chapters', volumeId: 1 })
    await vi.waitFor(() => expect(assembleContext).toHaveBeenCalledOnce())
    await changeLanguage('fr')
    pending.resolve(assembled('Original world'))
    await preparation
  })
  expect(assembleContext.mock.calls[0][4]).toBe(locale)
  expect(controller.preparedContext?.instructions?.locale).toBe(locale)
  await act(async () => controller.confirm())
  expect(ai.start).toHaveBeenCalledOnce()
  const text = ai.start.mock.calls[0][0].map(message => message.content).join('\n')
  expect(text).toContain(outlineRequestTranslatorV1(locale)('chapterMainline'))
  expect(ai.start.mock.calls[0][4]).toEqual({ beforeModelDispatch: expect.any(Function) })
})

it.each(['en'] as const)('%s stops a changed prepared instruction at confirmation and shows the current language', async locale => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage(locale)
  const ai = createAI(), onError = vi.fn(), diagnostic = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const catalog = OUTLINE_REQUEST_CATALOGS[locale], original = catalog.chapterMainline
  await mount({ ai, onError })
  await act(async () => controller.prepare({ kind: 'chapters', volumeId: 1 }))
  const current = 'fr' as const
  try {
    catalog.chapterMainline += ' CHANGED'
    await changeLanguage(current)
    await act(async () => controller.confirm())
    expect(ai.start).not.toHaveBeenCalled()
    expect(onError.mock.calls.map(([message]) => renderProjectUiMessage(message)())).toContainEqual(outlineRequestTranslatorV1(current)('changed'))
  } finally { catalog.chapterMainline = original; diagnostic.mockRestore() }
})

it.each(['en'] as const)('%s uses native final requests for all four actual manual outline targets', async locale => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage(locale)
  const ai = createAI(), target = { ...node(21, 'chapter', 1, 'Original target'), summary: '', worldGroupId: 11 }
  await mount({ ai, nodes: [...volumes, target] })
  const requests = [{ kind: 'volumes' }, { kind: 'single-volume', volumeId: 1 }, { kind: 'chapters', volumeId: 1 }, { kind: 'single-chapter', chapterId: 21 }] as const
  for (const request of requests) {
    await act(async () => controller.prepare(request))
    expect(controller.preparedContext?.instructions?.locale).toBe(locale)
    await act(async () => controller.confirm())
    const call = ai.start.mock.calls[ai.start.mock.calls.length - 1], text = call[0].map(message => message.content).join('\n')
    expect(text).toContain(outlineRequestTranslatorV1(locale)(request.kind === 'volumes' || request.kind === 'single-volume' ? 'volumeHeader' : 'chapterMainline'))
    if (request.kind === 'single-chapter') expect(text).toContain('Original target')
  }
  expect(ai.start).toHaveBeenCalledTimes(4)
})

describe('fine-grained outline confirmation', () => {
  const request = { kind: 'chapters', volumeId: 1 } as const

  it.each(['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const)('retains the request and localized catalog rejection in %s until a fresh read', async locale => {
    await prepareCanonContextLocale(locale)
    const failure = localizeCanonContextError(canonContextError('catalog-mutated', 'errorCatalogMutated'), canonContextTranslator(locale))
    const assembleContext = vi.fn(async () => assembled('confirmed'))
    const { ai } = await mount({ assembleContext })
    await act(async () => controller.prepare(request))
    assembleContext.mockRejectedValueOnce(failure)
    await act(async () => { expect(await controller.prepareChunkedStart(1)).toBeNull() })
    expect(controller.contextError).toContain(CANON_CONTEXT_CATALOGS[locale].errorCatalogMutated)
    expect(controller.contextLoading).toBe(false)
    expect(controller.pendingRequest).toBe(request)
    expect(controller.preparedContext).toBeNull()
    await act(async () => { expect(await controller.prepareChunkedStart(1)).toBeNull() })
    expect(assembleContext).toHaveBeenCalledTimes(2)
    await act(async () => controller.prepare(request))
    expect(controller.contextError).toBe('')
    expect(controller.pendingRequest).toBe(request)
    await act(async () => { expect(await controller.prepareChunkedStart(1)).toMatchObject({
      assembled: { text: 'confirmed' }, expectedContentRevision: revisionMocks.revision,
    }) })
    expect(controller.pendingRequest).toBeNull()
    expect(controller.contextLoading).toBe(false)
    expect(ai.start).not.toHaveBeenCalled()
  })

  it('ignores a different target and a late read after cancellation', async () => {
    const gate = deferred<AssembleContextResult>()
    const entered = deferred<void>()
    const assembleContext = vi.fn(async () => assembled('current'))
    await mount({ assembleContext })
    await act(async () => controller.prepare(request))
    await act(async () => { expect(await controller.prepareChunkedStart(2)).toBeNull() })
    expect(assembleContext).toHaveBeenCalledTimes(1)
    assembleContext.mockImplementationOnce(() => { entered.resolve(); return gate.promise })
    let pending!: ReturnType<typeof controller.prepareChunkedStart>
    await act(async () => { pending = controller.prepareChunkedStart(1); await entered.promise })
    expect(controller.contextLoading).toBe(true)
    await act(async () => { controller.cancel() })
    await act(async () => { await controller.prepare({ kind: 'chapters', volumeId: 2 }) })
    await act(async () => { gate.resolve(assembled('obsolete')); expect(await pending).toBeNull() })
    expect(controller.pendingRequest).toEqual({ kind: 'chapters', volumeId: 2 })
    expect(controller.preparedContext?.assembled.text).toBe('current')
    expect(controller.contextError).toBe('')
  })

  it('does not silently replace a prepared revision if the content changed before confirmation', async () => {
    await mount()
    await act(async () => controller.prepare(request))
    vi.mocked(assertWorkspaceContentRevisionFreshV1).mockRejectedValueOnce(new Error('STALE_PREVIEW'))
    await act(async () => { expect(await controller.prepareChunkedStart(1)).toBeNull() })
    expect(controller.pendingRequest).toBe(request)
    expect(controller.preparedContext).toBeNull()
    expect(controller.contextError).toBe('STALE_PREVIEW')
  })
})
