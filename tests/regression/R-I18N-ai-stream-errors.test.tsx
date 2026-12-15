import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { getAIConfigRequiredCopy, getAIConfigRequiredError } from '../../src/lib/ai/config-readiness'
import { useAIStream, type UseAIStreamReturn } from '../../src/hooks/useAIStream'
import { useAIGenerationSessionStore } from '../../src/stores/ai-generation-session'

const mocks = vi.hoisted(() => ({
  stream: vi.fn(),
  config: { provider: 'deepseek' as 'deepseek' | 'ollama', apiKey: '', model: 'test', baseUrl: 'http://localhost:1234/v1', temperature: 0.7, maxTokens: 0 },
}))
vi.mock('../../src/lib/agent/formal-ai-entry', () => ({ streamRegisteredAIEntryV1: mocks.stream }))
vi.mock('../../src/stores/ai-config', () => ({ useAIConfigStore: { getState: () => ({ config: mocks.config }) } }))
vi.mock('../../src/lib/ai/client', () => ({ resolveRequestConfig: (config: unknown) => ({ config }) }))

const locales = ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const
const oldLocation = location.href, oldAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
const meta = { formalEntryId: 'outline.detail.scene', category: 'detail.scene', projectId: 1 } as const
let current: UseAIStreamReturn, host: HTMLDivElement, root: ReturnType<typeof createRoot>
function View({ shared }: { shared: boolean }) {
  current = useAIStream(shared ? 'i18n-error-test' : undefined)
  return createElement('section', null, createElement('p', { 'data-testid': 'error' }, current.error), createElement('output', null, current.output))
}
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
beforeEach(async () => {
  vi.clearAllMocks(); mocks.config.provider = 'deepseek'; mocks.config.apiKey = ''
  useAIGenerationSessionStore.setState({ sessions: {} })
  await changeLanguage('en'); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); useAIGenerationSessionStore.setState({ sessions: {} }); await changeLanguage('zh-CN') })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldLocation); if (oldAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', oldAct) })

it.each([true, false])('renders a %s shared/local missing-configuration warning in six languages after one start', async shared => {
  await act(async () => root.render(createElement(View, { shared })))
  let result: string | undefined
  await act(async () => { result = await current.start([], undefined, meta) })
  expect(result).toBe(''); expect(current.isStreaming).toBe(false)
  const warning = host.querySelector('[data-testid="error"]')!
  for (const locale of locales) {
    await act(async () => changeLanguage(locale))
    expect(current.error).toBe(getProjectCopy().text('/source_b82c52ac0afe60b359b6532b'))
    expect(warning.textContent).toBe(current.error)
    expect(host.querySelector('[data-testid="error"]')).toBe(warning)
  }
  if (shared) {
    expect(String(useAIGenerationSessionStore.getState().sessions['i18n-error-test'].error)).toBe(String(getAIConfigRequiredCopy(mocks.config)))
    await act(async () => { root.render(null) })
    await act(async () => { root.render(createElement(View, { shared })) })
    expect(current.error).toBe(getProjectCopy().text('/source_b82c52ac0afe60b359b6532b'))
  }
  expect(mocks.stream).not.toHaveBeenCalled()
})

it.each([true, false])('retains a known native error and every output character in a %s shared/local stream', async shared => {
  mocks.config.provider = 'ollama'
  const output = 'Auteur 原文 français English 😀'
  mocks.stream.mockImplementation(async function* () { yield output; throw getAIConfigRequiredError({ provider: 'codex' }) })
  await act(async () => root.render(createElement(View, { shared })))
  await act(async () => { expect(await current.start([], undefined, meta)).toBe(output) })
  for (const locale of locales) {
    await act(async () => changeLanguage(locale))
    expect(current.error).toBe(getProjectCopy().text('/source_7c918602cc3beef9dee6be72'))
    expect(current.output).toBe(output)
    expect(host.querySelector('output')!.textContent).toBe(output)
  }
  expect(mocks.stream).toHaveBeenCalledOnce()
})

it('restores an unknown diagnostic verbatim and resets only its own memory session', async () => {
  await act(async () => root.render(createElement(View, { shared: true })))
  const unknown = 'User supplied 中文 diagnostic libre', output = '原文 Auteur'
  useAIGenerationSessionStore.getState().patchSession('other-session', { output: 'Other 原文' })
  await act(async () => current.restore({ output, operation: 'continue', error: unknown }))
  for (const locale of locales) {
    await act(async () => changeLanguage(locale))
    expect(current.error).toBe(unknown); expect(current.output).toBe(output); expect(current.operation).toBe('continue')
  }
  await act(async () => current.reset())
  expect(current.error).toBeNull(); expect(current.output).toBe('')
  expect(useAIGenerationSessionStore.getState().sessions['other-session'].output).toBe('Other 原文')
  expect(mocks.stream).not.toHaveBeenCalled()
})
