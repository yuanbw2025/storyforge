import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { projectCapabilityIssueCopyV1, projectCapabilityIssueTextV1 } from '../../src/i18n/capability-readiness-copy'
import { inspectConfiguredTextCapabilityV1 } from '../../src/lib/product-production/capabilities'
import { inspectConfiguredAgnesImageCapabilityV1, inspectTrustedRelayMediaConfigurationV1 } from '../../src/lib/product-production/media-transport'
import type { AIConfig } from '../../src/lib/types'
import type { TextOpenWorldPlayerIssueV1 } from '../../src/lib/open-world/player-resilience'
import TextOpenWorldPlayerStateNotice from '../../src/components/text-game/TextOpenWorldPlayerStateNotice'
import identities from '../fixtures/i18n/capability-readiness-identities-20261213.json'

const locales = ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const
const oldUrl = location.href, oldAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
afterAll(async () => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); await changeLanguage('zh-CN'); history.replaceState(null, '', oldUrl); if (oldAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', oldAct) })
const config = (extra: Partial<AIConfig> = {}): AIConfig => ({ provider: 'agnes', apiKey: 'test-token', model: 'test-model', baseUrl: 'https://capability.example.invalid/v1', temperature: 0.7, maxTokens: 0, ...extra })

it('reads every exact project diagnostic from the sole master while preserving its canonical text and unknown values', async () => {
  for (const locale of locales) {
    await changeLanguage(locale)
    for (const identity of identities.cases) {
      const item = identity as typeof identity & { prefix?: string; nestedKey?: string }
      const params = item.nestedKey ? { p0: getProjectCopy().text(item.nestedKey as `/source_${string}`) } : undefined
      const expected = (item.prefix ?? '') + getProjectCopy().text(item.sourceKey as `/source_${string}`, params)
      const copy = projectCapabilityIssueCopyV1(item.original)
      expect(String(copy)).toBe(item.original)
      expect(projectCapabilityIssueTextV1(locale, item.original)).toBe(expected)
    }
    for (const original of ['', 'Auteur 原文 libre', 'External diagnostic: 未知错误', '请先在「设置」中配置 AI API Key。 extra']) {
      expect(projectCapabilityIssueCopyV1(original)).toBe(original)
      expect(projectCapabilityIssueTextV1(locale, original)).toBe(original)
    }
  }
})

it('presents actual text, Agnes and Relay preflight failures without changing any readiness or serialized evidence', async () => {
  const text = (extra: Partial<AIConfig>) => inspectConfiguredTextCapabilityV1({ projectId: 1, category: 'product-production.content' }, { resolveConfig: () => config(extra) })
  const snapshots = [
    text({ provider: 'deepseek', apiKey: '' }), text({ model: '' }), text({ provider: 'custom', apiKey: '' }),
    ...[{ provider: 'custom' as const }, { apiKey: '' }, { baseUrl: 'not a URL' }, { baseUrl: 'https://user:pass@capability.example.invalid' }, { baseUrl: 'http://remote.example.invalid' }, {}].map(extra => inspectConfiguredAgnesImageCapabilityV1({ projectId: 1, config: config(extra) })),
    ...[null, 'not a URL', 'https://relay.example.invalid?secret=bad', 'http://remote.example.invalid', 'https://relay.example.invalid'].map(relayUrl => inspectTrustedRelayMediaConfigurationV1({ relayUrl, environment: 'production' })),
  ]
  const canonical = snapshots.map(item => JSON.stringify(item))
  expect(snapshots.filter(item => item.ready)).toHaveLength(3)
  for (const locale of locales) {
    await changeLanguage(locale)
    snapshots.forEach((item, index) => {
      if (item.issue) {
        expect(typeof projectCapabilityIssueCopyV1(item.issue)).toBe('object')
        const display = projectCapabilityIssueTextV1(locale, item.issue)
        if (locale !== 'zh-CN') expect(display).not.toMatch(/\p{Script=Han}/u)
      }
      expect(JSON.stringify(item)).toBe(canonical[index])
      expect(JSON.stringify(item)).not.toContain('test-token')
    })
  }
})

it('switches all three optional-AI guidance variants in the actual notice while preserving diagnostic identity and recovery actions', async () => {
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host), action = vi.fn()
  try {
    for (const item of identities.cases.filter(item => 'nestedKey' in item)) {
      const issue: TextOpenWorldPlayerIssueV1 = { state: 'degraded', code: 'TOW-PLAYER-OPTIONAL-AI', title: '可选 AI 表现尚未配置', message: '当前没有可用的模型配置；系统行动、地图、任务和存档仍可继续。', guidance: item.original, retryAllowed: false, gameplayAvailability: 'enabled', recoveryActions: ['dismiss'] }
      const canonical = JSON.stringify(issue)
      await act(async () => { await changeLanguage('en'); root.render(createElement(TextOpenWorldPlayerStateNotice, { issue, onPrimary: action })) })
      const notice = host.querySelector('[data-testid="text-open-world-player-state-notice"]')!, button = host.querySelector('button')!
      for (const locale of locales) {
        await act(async () => changeLanguage(locale))
        expect(notice.textContent).toContain(projectCapabilityIssueTextV1(locale, item.original))
        expect(notice.getAttribute('data-diagnostic-code')).toBe(issue.code)
        expect(host.querySelector('button')).toBe(button)
        expect(JSON.stringify(issue)).toBe(canonical)
      }
    }
    expect(action).not.toHaveBeenCalled()
  } finally { await act(async () => root.unmount()); host.remove() }
})
