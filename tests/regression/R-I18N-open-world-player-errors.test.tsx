import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage, prepareLocale } from '../../src/i18n'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { textOpenWorldPlayerIssueFieldTextV1, textOpenWorldRuntimeFailureFieldTextV1 } from '../../src/i18n/open-world-player-errors.generated'
import { classifyTextOpenWorldPlayerIssueV1, textOpenWorldProjectionUnavailableIssueV1, textOpenWorldUnsupportedRuntimeIssueV1 } from '../../src/lib/open-world/player-resilience'
import { classifyTextOpenWorldRuntimeAIFailureV1 } from '../../src/lib/open-world/runtime-ai-resilience'
import { TextOpenWorldRuntimeAIExecutionErrorV1 } from '../../src/lib/open-world/runtime-ai-error'
import { AIError } from '../../src/lib/types'
import TextOpenWorldPlayerStateNotice from '../../src/components/text-game/TextOpenWorldPlayerStateNotice'
import TextOpenWorldRuntimeAIFailureNotice from '../../src/components/text-game/TextOpenWorldRuntimeAIFailureNotice'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
beforeAll(async () => {
  for (const locale of locales) await prepareProjectCopyLocale(locale)
  for (const locale of ['zh-CN', 'en', 'fr'] as const) await prepareLocale(locale)
}, 20_000)

it('reads native software issue fields while keeping all decisions, raw messages and unknown fields unchanged', () => {
  const issues = [
    ...['Database is closed', 'state hash mismatch', 'unknown result', 'stale', 'api key', 'unrecognized failure'].map(message => classifyTextOpenWorldPlayerIssueV1({ error: new Error(message), surface: 'runtime-operation' })!),
    classifyTextOpenWorldPlayerIssueV1({ error: new Error('load'), surface: 'library-load' })!,
    classifyTextOpenWorldPlayerIssueV1({ error: new Error('load'), surface: 'runtime-load' })!,
    textOpenWorldProjectionUnavailableIssueV1(), textOpenWorldUnsupportedRuntimeIssueV1(),
  ]
  const original = JSON.stringify(issues)
  for (const locale of locales) for (const issue of issues) for (const field of ['title', 'message', 'guidance'] as const) {
    const text = textOpenWorldPlayerIssueFieldTextV1(locale, issue, field)
    expect(text).toBeTruthy()
    if (locale === 'zh-CN') expect(text).toBe(issue[field])
    else expect(text).not.toMatch(/\p{Script=Han}/u)
  }
  const custom = { ...issues[0], message: 'External diagnostic / 原始记录 {p0}' }
  expect(textOpenWorldPlayerIssueFieldTextV1('en', custom, 'message')).toBe(custom.message)
  expect(JSON.stringify(issues)).toBe(original)
})

it('presents HTTP parameters and unknown-result instructions without changing fingerprints, charge flags or retry authority', async () => {
  const failures = await Promise.all([
    ...[401, 402, 429, 413].map(status => classifyTextOpenWorldRuntimeAIFailureV1({ error: new AIError(status, status === 402 ? 'insufficient balance' : 'rejected') })),
    classifyTextOpenWorldRuntimeAIFailureV1({ error: new TextOpenWorldRuntimeAIExecutionErrorV1(new TypeError('Failed to fetch'), {
      version: 1, provider: 'fixture', model: 'fixture', routeCategory: 'runtime.text-open-world.intent', startedAt: 1, finishedAt: 2,
      timedOut: false, requestLifecycle: { phase: 'request-dispatched', responseStatus: null }, usage: null,
    }) }),
  ])
  const original = JSON.stringify(failures)
  for (const locale of locales) for (const failure of failures) for (const field of ['message', 'recovery'] as const) {
    const text = textOpenWorldRuntimeFailureFieldTextV1(locale, failure, field)
    expect(text).toBeTruthy()
    if (locale === 'zh-CN') expect(text).toBe(failure[field])
    else expect(text).not.toMatch(/\p{Script=Han}/u)
    if (failure.code === 'provider_request_rejected' && field === 'message') expect(text).toContain('413')
  }
  expect(failures[failures.length - 1]).toMatchObject({ unknownResult: true, possibleCharge: true, retryable: false })
  const custom = { ...failures[0], message: 'Original caller message 原字' }
  expect(textOpenWorldRuntimeFailureFieldTextV1('fr', custom, 'message')).toBe(custom.message)
  const customHttp = { ...failures[3], message: 'Original HTTP 413 diagnostic / 原始记录' }
  expect(textOpenWorldRuntimeFailureFieldTextV1('en', customHttp, 'message')).toBe(customHttp.message)
  expect(JSON.stringify(failures)).toBe(original)
})

it('switches existing issue and AI notices through one software setting with the original callbacks and raw props', async () => {
  const oldUrl = location.href
  history.replaceState(null, '', '/?i18nPreview=1')
  const host = document.createElement('div'), root = createRoot(host), retry = vi.fn(), recover = vi.fn()
  document.body.append(host)
  const issue = classifyTextOpenWorldPlayerIssueV1({ error: new Error('Database is closed'), surface: 'runtime-operation' })!
  const failure = await classifyTextOpenWorldRuntimeAIFailureV1({ error: new AIError(429, 'rate limited') })
  const original = JSON.stringify({ issue, failure })
  try {
    await act(async () => {
      await changeLanguage('en')
      root.render(<><TextOpenWorldPlayerStateNotice issue={issue} onPrimary={recover} /><TextOpenWorldRuntimeAIFailureNotice failure={failure} onRetry={retry} /></>)
    })
    expect(host.querySelector('[data-testid="text-open-world-player-state-notice"]')?.textContent)
      .toContain(textOpenWorldPlayerIssueFieldTextV1('en', issue, 'message'))
    await act(async () => { await changeLanguage('fr') })
    expect(host.querySelector('[data-testid="text-open-world-runtime-ai-failure"]')?.textContent)
      .toContain(textOpenWorldRuntimeFailureFieldTextV1('fr', failure, 'recovery'))
    expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
    await act(async () => host.querySelector<HTMLButtonElement>('[data-testid="text-open-world-runtime-ai-failure"] button')!.click())
    expect(retry).toHaveBeenCalledTimes(1)
    expect(recover).not.toHaveBeenCalled()
    expect(JSON.stringify({ issue, failure })).toBe(original)
  } finally {
    await act(async () => root.unmount())
    host.remove()
    await changeLanguage('zh-CN')
    history.replaceState(null, '', oldUrl)
  }
})
