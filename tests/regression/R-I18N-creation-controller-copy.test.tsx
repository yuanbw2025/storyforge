import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { ProjectCopyError } from '../../src/i18n/project-copy-value'
import { renderProjectUiMessage, type ProjectUiMessage } from '../../src/i18n/project-message-state'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import type { AIConfig, Project, Work } from '../../src/lib/types'

const mocks = vi.hoisted(() => ({ referencePending: vi.fn(), stylePending: vi.fn(), restoreOutline: vi.fn(), restoreBatch: vi.fn(), generate: vi.fn() }))
vi.mock('../../src/lib/workspace/scope', async importOriginal => ({
  ...await importOriginal<object>(), resolveScopeLike: async () => ({ projectId: 1, worldId: 2, workId: 3 }),
}))
vi.mock('../../src/lib/agent/run/reference-derived-durable', () => ({
  readPendingReferenceDerivedCandidateV1: mocks.referencePending, readRecoverableReferenceDerivedRunV1: vi.fn(async () => null),
  generateReferenceDerivedCandidateV1: mocks.generate, adoptReferenceDerivedCandidateV1: vi.fn(),
  rejectReferenceDerivedCandidateV1: vi.fn(), abandonReferenceDerivedRunV1: vi.fn(),
}))
vi.mock('../../src/lib/agent/run/style-learning-durable', () => ({
  readPendingStyleLearningCandidateV1: mocks.stylePending, readRecoverableStyleLearningRunV1: vi.fn(async () => null),
  generateStyleLearningCandidateV1: mocks.generate, adoptStyleLearningCandidateV1: vi.fn(),
  rejectStyleLearningCandidateV1: vi.fn(), abandonStyleLearningRunV1: vi.fn(),
}))
vi.mock('../../src/lib/outline/harness', () => ({
  restoreLatestOutlineGenerationCandidateV1: mocks.restoreOutline, restoreLatestOutlineGenerationBatchV1: mocks.restoreBatch,
  recoverPendingOutlineGenerationAdoptionsV1: vi.fn(async () => ({ recoveredRunIds: [], failed: [] })),
  adoptOutlineGenerationCandidateV1: vi.fn(), beginOutlineGenerationBatchAdoptionV1: vi.fn(),
  rejectOutlineGenerationCandidateV1: vi.fn(), staleOutlineGenerationCandidateV1: vi.fn(), createOutlineGenerationTraceV1: vi.fn(),
}))
import { useReferenceDerivedAI } from '../../src/components/project/useReferenceDerivedAI'
import { useStyleLearningAI } from '../../src/components/style/useStyleLearningAI'
import { useOutlineGenerationController } from '../../src/components/outline/useOutlineGenerationController'
import { useOutlineBatchGeneration } from '../../src/components/outline/useOutlineBatchGeneration'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot> | undefined
let host: HTMLDivElement | undefined
const originalUrl = location.href
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  host?.remove()
  setLang('zh-CN')
  history.replaceState(null, '', originalUrl)
  vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks()
})

it('redisplays restored creator feedback in the selected language while retaining candidates, errors and operation counts', async () => {
  vi.stubEnv('DEV', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('UNEXPECTED_CONTROLLER_NETWORK') }))
  await changeLanguage('en')
  const project = { id: 1, activeWorldId: 2, activeWorkId: 3 } as Project
  const work = { id: 3, projectId: 1, worldId: 2, title: '作者 Original e\u0301 🌙' } as Work
  const aiConfig: AIConfig = { provider: 'custom', model: 'native-test', baseUrl: 'https://controller.invalid/v1', apiKey: 'SYNTHETIC_TEST_ONLY', temperature: 0.2, maxTokens: 4000 }
  const reference = { request: { mode: 'summary', runId: 9 }, resultJson: '{"author":"原文 stays"}' }
  const style = { request: { chapterIds: [4] }, profile: 'Author 原始文风 e\u0301' }
  const originals = JSON.stringify({ project, work, reference, style })
  mocks.referencePending.mockImplementation(async () => ({ snapshot: { run: { id: 41 } }, candidate: reference }))
  mocks.stylePending.mockResolvedValue({ snapshot: { run: { id: 42 } }, candidate: style })
  const cause = new ProjectCopyError('/source_528fcb3546d0fc0e463f771b', '当前作品尚未加载。')
  mocks.restoreOutline.mockRejectedValue(cause)
  mocks.restoreBatch.mockRejectedValue(cause)
  const errors: ProjectUiMessage[] = []
  const shared = {
    project, work, nodes: [], volumes: [], hint: '', runOptions: {}, assembleContext: vi.fn(),
    clearPreview: vi.fn(), onInfo: vi.fn(), onError: (message: ProjectUiMessage) => { errors.push(message) },
  }
  const ai = { isStreaming: false, operation: null, output: '', reset: vi.fn(), restore: vi.fn(), setOperation: vi.fn(), start: vi.fn() }
  let referenceView!: ReturnType<typeof useReferenceDerivedAI>
  let styleView!: ReturnType<typeof useStyleLearningAI>
  function Harness() {
    referenceView = useReferenceDerivedAI({ projectId: 1, analysisRunId: 9, aiConfig, onCommitted: vi.fn(), onError: shared.onError })
    styleView = useStyleLearningAI({ projectId: 1, aiConfig, onCommitted: vi.fn(), onError: shared.onError })
    useOutlineGenerationController({ ...shared, ai, openPromptPanel: vi.fn() })
    useOutlineBatchGeneration({ ...shared, multiWorldEnabled: false, reloadOutline: vi.fn() })
    return createElement('div', null, referenceView.summary.message, ' | ', styleView.lane.message)
  }
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => { root!.render(createElement(Harness)); await Promise.resolve() })
  await act(async () => vi.waitFor(() => expect(errors).toHaveLength(2)))
  expect(referenceView.summary.message).toBe(projectCopyTranslator('en').text('/source_b6e8f17ca0b3ba5d1eef0ea2'))
  expect(styleView.lane.message).toBe(projectCopyTranslator('en').text('/source_8383fdfe9379ceda4b805cef'))
  expect(errors.map(message => renderProjectUiMessage(message)()).join('\n')).not.toMatch(/\p{Script=Han}/u)
  const reads = [mocks.referencePending.mock.calls.length, mocks.stylePending.mock.calls.length, mocks.restoreOutline.mock.calls.length, mocks.restoreBatch.mock.calls.length]
  await act(async () => { await changeLanguage('de') })
  expect(referenceView.summary.message).toBe(projectCopyTranslator('de').text('/source_b6e8f17ca0b3ba5d1eef0ea2'))
  expect(styleView.lane.message).toBe(projectCopyTranslator('de').text('/source_8383fdfe9379ceda4b805cef'))
  const currentErrors = errors.map(message => renderProjectUiMessage(message)())
  expect(currentErrors.join('\n')).not.toMatch(/\p{Script=Han}/u)
  for (const error of currentErrors) expect(error).toContain(projectCopyTranslator('de').text('/source_528fcb3546d0fc0e463f771b'))
  expect([mocks.referencePending.mock.calls.length, mocks.stylePending.mock.calls.length, mocks.restoreOutline.mock.calls.length, mocks.restoreBatch.mock.calls.length]).toEqual(reads)
  expect(JSON.stringify({ project, work, reference, style })).toBe(originals)
  expect(referenceView.summary.candidate).toBe(reference)
  expect(styleView.lane.candidate).toBe(style)
  expect(mocks.generate).not.toHaveBeenCalled()
  expect(fetch).not.toHaveBeenCalled()
})
