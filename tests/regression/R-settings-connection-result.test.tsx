import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import AIConfigPanel from '../../src/components/settings/AIConfigPanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { clearLogs, getLogs } from '../../src/lib/ai/logger'
import { useAIConfigStore } from '../../src/stores/ai-config'

const initial = useAIConfigStore.getState()
const target = { ...initial.config, provider: 'custom' as const, baseUrl: 'https://probe.invalid/v1',
  model: 'first', apiKey: 'synthetic-probe' }
const setConfig = initial.setConfig
let host: HTMLDivElement, root: Root
let replies: Array<(response: Response) => void>

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  replies = []
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => replies.push(resolve))))
  useAIConfigStore.setState({ config: { ...target }, presets: [], rememberApiKey: false })
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<DialogProvider><AIConfigPanel /></DialogProvider>))
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
    for (const send of replies) send(Response.json({}))
  })
  host.remove()
  vi.unstubAllGlobals()
  useAIConfigStore.setState(initial, true)
  clearLogs()
  localStorage.clear()
  sessionStorage.clear()
})

function button() {
  const test = [...host.querySelectorAll('button')].find(b => b.textContent?.includes('测试最小连接'))
  if (!test) throw new Error('Expected a ready connection test button')
  return test
}

async function start() {
  await act(async () => button().click())
}

async function finish(index: number, ok = true) {
  const response = ok ? Response.json({ choices: [{ message: { content: 'ok' } }] })
    : Response.json({ error: { message: 'probe-failed' } }, { status: 403 })
  await act(async () => replies[index](response))
}

it.each([
  { model: 'second' },
  { baseUrl: 'https://other.invalid/v1' },
  { apiKey: 'synthetic-replacement' },
])('clears a completed result when its target changes (%#)', async patch => {
  await start()
  await finish(0)
  expect(host.textContent).toContain('最小连接成功')
  await act(async () => setConfig(patch))
  expect(host.textContent).not.toContain('最小连接成功')
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('discards late errors even after switching back in one render', async () => {
  await start()
  await act(async () => {
    setConfig({ provider: 'ollama' })
    setConfig(target)
  })
  await finish(0, false)
  expect(host.textContent).not.toContain('probe-failed')
  expect(getLogs().some(row => row.status === 'error')).toBe(true)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('keeps the new probe busy when the obsolete one finishes first', async () => {
  await start()
  await act(async () => setConfig({ model: 'second' }))
  await start()
  await finish(0)
  expect(host.textContent).not.toContain('最小连接成功')
  expect(host.textContent).not.toContain('测试最小连接')
  await finish(1, false)
  expect(host.textContent).toContain('probe-failed')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('does not replace the current result when the first request settles last', async () => {
  await start()
  await act(async () => setConfig({ model: 'second' }))
  await start()
  await finish(1)
  await finish(0, false)
  expect(host.textContent).toContain('最小连接成功')
  expect(host.textContent).not.toContain('probe-failed')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('keeps a valid result across endpoint normalization and unrelated settings edits', async () => {
  await act(async () => setConfig({ baseUrl: target.baseUrl + '/chat/completions', apiKey: target.apiKey }))
  await start()
  await act(async () => setConfig({ temperature: 0.8 }))
  await finish(0)
  expect(host.textContent).toContain('最小连接成功')
  expect(useAIConfigStore.getState().config.baseUrl).toBe(target.baseUrl)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('discards an in-flight result when a preset changes the model on the same service', async () => {
  await act(async () => {
    initial.saveAsPreset('First model')
    setConfig({ model: 'second' })
  })
  await start()
  await act(async () => initial.applyPreset(useAIConfigStore.getState().presets[0].id))
  await finish(0)
  expect(useAIConfigStore.getState().config.model).toBe('first')
  expect(host.textContent).not.toContain('最小连接成功')
  expect(button().disabled).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(1)
})
