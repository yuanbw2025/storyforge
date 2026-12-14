import { changeLanguage, getLang } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { clearLogs, getLogs, updateLog } from '../../src/lib/ai/logger'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { act, createElement, type ComponentType } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AIConfigPresetSection from '../../src/components/settings/AIConfigPresetSection'
import AITaskRoutingSection from '../../src/components/settings/AITaskRoutingSection'
import AIConnectionLogPanel from '../../src/components/settings/AIConnectionLogPanel'
import AIConnectionTestSection from '../../src/components/settings/AIConnectionTestSection'
import ThemeSelector from '../../src/components/settings/ThemeSelector'
import { applyStoryForgeTheme, THEME_OPTIONS } from '../../src/lib/theme'
import { DEFAULT_AGENT_CONTEXT_PROFILES } from '../../src/lib/agent/context-policy'
import type { AIConfig, AIConfigPreset } from '../../src/lib/types'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const config: AIConfig = {
  provider: 'deepseek',
  apiKey: 'test-key',
  model: 'deepseek-chat',
  baseUrl: 'https://api.deepseek.com/v1',
  temperature: 0.7,
  maxTokens: 0,
}
const preset: AIConfigPreset = { id: 'writer', name: '写作模型', config }
const mounted: Array<{ host: HTMLDivElement; root: ReturnType<typeof createRoot> }> = []

async function mount(Component: ComponentType<never>, props: Record<string, unknown>) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounted.push({ host, root })
  await act(async () => root.render(createElement(Component, props as never)))
  return host
}

afterEach(async () => {
  while (mounted.length > 0) {
    const item = mounted.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
})

describe('AUDIT-6 / HEALTH-4 · AI 设置分区', () => {
  it('预设区转发应用、更新、重命名和删除命令', async () => {
    const props = {
      presets: [preset],
      activePresetId: 'writer',
      editingPreset: preset,
      savingPreset: false,
      presetName: '',
      onPresetNameChange: vi.fn(),
      onStartSaving: vi.fn(),
      onCancelSaving: vi.fn(),
      onSavePreset: vi.fn(),
      onApplyPreset: vi.fn(),
      onUpdatePreset: vi.fn(),
      onRenamePreset: vi.fn(),
      onDeletePreset: vi.fn(),
    }
    const host = await mount(AIConfigPresetSection as ComponentType<never>, props)
    const buttons = Array.from(host.querySelectorAll('button'))
    await act(async () => buttons.find(button => button.textContent === '写作模型')!.click())
    await act(async () => buttons.find(button => button.textContent === '保存')!.click())
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="重命名预设 写作模型"]')!.click())
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="删除预设 写作模型"]')!.click())
    expect(props.onApplyPreset).toHaveBeenCalledWith('writer')
    expect(props.onUpdatePreset).toHaveBeenCalledWith('writer')
    expect(props.onRenamePreset).toHaveBeenCalledWith('writer', '写作模型')
    expect(props.onDeletePreset).toHaveBeenCalledWith('writer', '写作模型')
  })

  it('任务路由分开展示四类通用任务与六个主 Agent 团队角色，并转发专用预设', async () => {
    const onSetRoute = vi.fn()
    const onSetContextProfile = vi.fn()
    const onSetTeamBudgetProfile = vi.fn()
    const onSetCreativeQualityMode = vi.fn()
    const host = await mount(AITaskRoutingSection as ComponentType<never>, {
      presets: [preset],
      routes: { creation: 'writer' },
      contextProfiles: DEFAULT_AGENT_CONTEXT_PROFILES,
      teamBudgetProfile: 'balanced',
      creativeQualityMode: 'balanced',
      onSetRoute,
      onSetContextProfile,
      onSetTeamBudgetProfile,
      onSetCreativeQualityMode,
    })
    expect(host.querySelectorAll('select')).toHaveLength(17)
    expect(host.textContent).toContain('结构提取')
    expect(host.textContent).toContain('主 Agent 团队角色')
    expect(host.textContent).toContain('正文领域 Agent')
    const review = host.querySelector<HTMLSelectElement>('select[aria-label="审查校验模型预设"]')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
      setter.call(review, 'writer')
      review.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onSetRoute).toHaveBeenCalledWith('review', 'writer')
    const prose = host.querySelector<HTMLSelectElement>('select[aria-label="正文领域 Agent模型预设"]')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
      setter.call(prose, 'writer')
      prose.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onSetRoute).toHaveBeenCalledWith('agent-prose', 'writer')
    const proseContext = host.querySelector<HTMLSelectElement>('select[aria-label="正文领域 Agent上下文输入档位"]')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
      setter.call(proseContext, 'lean')
      proseContext.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onSetContextProfile).toHaveBeenCalledWith('agent-prose', 'lean')
    expect(host.textContent).toContain('用于编辑器、独立审校、修订和采纳后处理等任务的流程额度')
    expect(host.textContent).toContain('不代表模型的上下文窗口')
    expect(host.textContent).toContain('新主 Agent 的规划与生成按服务实际容量执行')
    expect(host.textContent).toContain('历史运行沿用各自冻结的预算')
    expect(host.textContent).not.toContain('覆盖编排、生成与一次 Canon 打回')
    const teamBudget = host.querySelector<HTMLSelectElement>('select[aria-label="主 Agent 团队总预算"]')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
      setter.call(teamBudget, 'economy')
      teamBudget.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onSetTeamBudgetProfile).toHaveBeenCalledWith('economy')
    expect(host.querySelector('input[aria-label="启用创作可靠性工程"]')).toBeNull()
    const qualityMode = host.querySelector<HTMLSelectElement>('select[aria-label="创作结果模式"]')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
      setter.call(qualityMode, 'economy')
      qualityMode.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onSetCreativeQualityMode).toHaveBeenCalledWith('economy')
  })

  it('redisplays a single connection failure with redacted parameters in all six languages', async () => {
    const original = getLang()
    const previous = useAIConfigStore.getState().config
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify({
      error: { message: 'server {p0} café / 保留 test-key' },
    }), { status: 401 }))
    vi.stubGlobal('fetch', fetch)
    clearLogs()
    try {
      useAIConfigStore.setState({ config: { ...config, provider: 'custom', baseUrl: 'https://example.test/v1' } })
      await changeLanguage('en')
      expect((await useAIConfigStore.getState().testConnection()).statusCode).toBe(401)
      expect(JSON.parse(fetch.mock.calls[0][1].body as string).messages[0].content).toBe('Please reply "Connection successful"')
      const log = getLogs()[0]
      updateLog(log.id, { responseSummary: 'choices=0' })
      const logs = getLogs()
      const snapshot = JSON.stringify(logs)
      const host = await mount(AIConnectionLogPanel as ComponentType<never>, { logs, onClear: vi.fn() })
      for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
        await act(async () => { await changeLanguage(locale) })
        const copy = getProjectCopy(locale)
        const visible = host.querySelector('pre')!.textContent!
        expect(visible).toContain(new Date(log.timestamp).toLocaleTimeString(locale))
        expect(visible).toContain(copy.text('/source_3f01b140771d07aa7bfdbe9f', { p0: 'choices=0' }))
        expect(visible).toContain(copy.text('/source_0fbfc2e8883669be25bf307c', { p0: 'server {p0} café / 保留 [REDACTED]' }))
        expect(visible).toContain(copy.text('/source_bc839e3b8d2387485f9bf141'))
        expect(visible).toContain(copy.text('/source_cf2d8364b5b3873a62305ef0').split('LM Studio')[0].trim())
        expect(visible).not.toContain('test-key')
        expect(visible).not.toContain('/source_')
      }
      expect(fetch).toHaveBeenCalledTimes(1)
      expect(JSON.stringify(getLogs())).toBe(snapshot)
      expect(snapshot).not.toContain('test-key')
    } finally {
      vi.unstubAllGlobals()
      clearLogs()
      useAIConfigStore.setState({ config: previous })
      await act(async () => { await changeLanguage(original) })
    }
  }, 30000)

  it('连接日志保留可读格式并转发清空命令', async () => {
    const onClear = vi.fn()
    const host = await mount(AIConnectionLogPanel as ComponentType<never>, {
      logs: [{ id: '1', timestamp: 1, type: 'test', provider: 'deepseek', url: '/v1', model: 'deepseek-chat', status: 'success', duration: 42 }],
      onClear,
    })
    expect(host.textContent).toContain('deepseek')
    expect(host.textContent).toContain('42ms')
    await act(async () => Array.from(host.querySelectorAll('button')).find(button => button.textContent?.includes('清空'))!.click())
    expect(onClear).toHaveBeenCalledOnce()
  })

  it('外观区切换当前 UI 皮肤并保存偏好，不能恢复旧主题', async () => {
    applyStoryForgeTheme('storyforge')
    const host = await mount(ThemeSelector as ComponentType<never>, {})
    expect(host.textContent).toContain('青绿山水')
    expect(host.querySelectorAll('.theme-option')).toHaveLength(THEME_OPTIONS.length)
    const inkwash = host.querySelector<HTMLButtonElement>('[aria-label=水墨远山]')!
    await act(async () => inkwash.click())
    expect(inkwash.getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.getAttribute('data-theme')).toBe('inkwash')
    expect(localStorage.getItem('storyforge-theme')).toBe('inkwash')
    await act(async () => applyStoryForgeTheme('storyforge'))
    expect(inkwash.getAttribute('aria-pressed')).toBe('false')
    expect(host.querySelector('[role=status]')?.textContent).toContain('青绿山水')
    expect(host.textContent).not.toContain('暖白编辑室')
  })
  it('普通连接测试区保留结果和代理提示，不展示开发日志入口', async () => {
    const onTest = vi.fn()
    const host = await mount(AIConnectionTestSection as ComponentType<never>, {
      testing: false,
      result: { ok: false, message: 'CORS 网络错误', duration: 88 },
      configReady: true,
      provider: 'deepseek',
      isDevelopment: true,
      onTest,
    })
    expect(host.textContent).toContain('CORS 网络错误')
    expect(host.textContent).toContain('耗时 88ms')
    expect(host.textContent).not.toContain('日志')
    expect(host.textContent).toContain('可尝试已有的本地代理')
    expect(host.textContent).toContain('仅转发到该服务商官方地址')
    const buttons = host.querySelectorAll('button')
    await act(async () => buttons[0].click())
    expect(onTest).toHaveBeenCalledOnce()
  })
})
