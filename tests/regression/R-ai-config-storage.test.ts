import { afterEach, describe, expect, it, vi } from 'vitest'
import { getModelPreset, MODEL_CONTEXT_PRESETS } from '../../src/lib/ai/context-budget'
import { normalizeProviderModel, PROVIDER_MODELS, PROVIDER_PRESETS } from '../../src/lib/types'

const CONFIG_KEY = 'storyforge-ai-config'
const SESSION_KEY = 'storyforge-ai-api-key-session'
const PRESET_SESSION_KEYS = 'storyforge-ai-preset-api-keys-session'
const REMEMBER_KEY = 'storyforge-ai-api-key-remember'

async function freshStore() {
  vi.resetModules()
  const mod = await import('../../src/stores/ai-config')
  return mod.useAIConfigStore
}

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('R-AI-CONFIG · API Key 存储策略', () => {
  it('MCP only changes confirmed native model preferences and returns a redacted view', async () => {
    const store = await freshStore()
    const { prepareMcpGrant } = await import('../../src/lib/storyforge-mcp/authorization')
    const { changeMcpModelSettings, describeMcpModelSettings, previewMcpModelSettings } =
      await import('../../src/lib/storyforge-mcp/model-settings')
    const key = 'fixture-key-only-in-this-browser'
    const endpoint = 'https://fixture-private-model.example.invalid/v1'
    store.getState().setConfig({ provider: 'custom', model: 'test-model', apiKey: key, baseUrl: endpoint })
    const presetId = store.getState().saveAsPreset('沙盒连接')
    store.getState().setTaskRoute('creation', presetId)
    store.getState().setWorkCoverPresetId(presetId)
    const controller = new AbortController()
    const auth = { ...await prepareMcpGrant('device-model-config'), signal: controller.signal, expiresAt: Date.now() + 20_000 }
    const view = await describeMcpModelSettings(auth)
    expect(view.presets).toEqual([{ id: presetId, name: '沙盒连接', provider: 'custom', model: 'test-model', credentialConfigured: true }])
    const { revision, ...publicView } = view
    expect(JSON.stringify(publicView)).not.toContain(key)
    expect(JSON.stringify(publicView)).not.toContain(endpoint)
    expect(revision).toMatch(/^[a-f0-9]{64}$/)
    await expect(describeMcpModelSettings({ ...auth, capability: 'library' })).rejects.toMatchObject({ state: 'not_available' })
    const change = { kind: 'preset-delete', presetId } as const
    expect(await previewMcpModelSettings(auth, { requestKey: 'model-fixture', expectedRevision: revision, change }))
      .toMatchObject({ affectedRoutes: ['creation'], affectsCover: true })
    store.getState().setConfig({ apiKey: 'rotated-fixture-key' })
    await expect(changeMcpModelSettings(auth, { requestKey: 'stale-model', expectedRevision: revision, change }))
      .rejects.toMatchObject({ state: 'conflict' })
    const latest = await describeMcpModelSettings(auth)
    const committed = await changeMcpModelSettings(auth, { requestKey: 'model-fixture', expectedRevision: latest.revision, change })
    expect(committed).toMatchObject({ presets: [], coverPresetId: null, taskRoutes: expect.arrayContaining([{ taskKind: 'creation', presetId: null }]) })
    expect(store.getState().config.apiKey).toBe('rotated-fixture-key')
    expect(localStorage.getItem('storyforge-work-cover-preset-v1')).toBeNull()
  })

  it('MCP reads the native retirement plan only for the configured official model', async () => {
    const store = await freshStore()
    const { prepareMcpGrant } = await import('../../src/lib/storyforge-mcp/authorization')
    const { describeMcpModelSettings } = await import('../../src/lib/storyforge-mcp/model-settings')
    const { getModelRetirementPlan } = await import('../../src/lib/ai/provider-model-lifecycle')
    const auth = { ...await prepareMcpGrant('device-model-config'), signal: new AbortController().signal, expiresAt: Date.now() + 20_000 }
    const apiKey = 'synthetic-not-a-provider-credential'
    store.getState().setConfig({ ...PROVIDER_PRESETS.qwen, provider: 'qwen', model: 'qwen-max', apiKey })
    const official = store.getState().config
    const plan = getModelRetirementPlan(official)
    expect(plan).toBeDefined()
    expect((await describeMcpModelSettings(auth)).modelLifecycle).toEqual({ retirement: null, retirementPlan: plan })
    expect(store.getState().config).toEqual(official)

    store.getState().setConfig({ ...PROVIDER_PRESETS.openai, provider: 'openai', model: 'gpt-4o', apiKey })
    const openai = store.getState().config
    const openaiView = await describeMcpModelSettings(auth)
    expect(openaiView.modelLifecycle).toEqual({ retirement: null, retirementPlan: getModelRetirementPlan(openai) })
    expect(openaiView.modelLifecycle.retirementPlan?.retiresOn).toBe('2027-01-14')
    expect(JSON.stringify(openaiView)).not.toContain(apiKey)
    expect(store.getState().config).toEqual(openai)
    store.getState().setConfig(official)

    const privateEndpoint = 'https://private-fixture.invalid/compatible-mode/v1'
    store.getState().setConfig({ baseUrl: privateEndpoint })
    const privateConfig = store.getState().config
    const view = await describeMcpModelSettings(auth)
    expect(view.modelLifecycle).toEqual({ retirement: null, retirementPlan: null })
    expect(JSON.stringify(view)).not.toContain(apiKey)
    expect(JSON.stringify(view)).not.toContain(privateEndpoint)
    expect(store.getState().config).toEqual(privateConfig)
  })

  it('MCP uses the native fixed connection probe and reports an unknown dispatched result without replay', async () => {
    const store = await freshStore()
    const { prepareMcpGrant } = await import('../../src/lib/storyforge-mcp/authorization')
    const { describeMcpModelSettings, previewMcpModelConnection, testMcpModelConnection } =
      await import('../../src/lib/storyforge-mcp/model-settings')
    const { getLogs } = await import('../../src/lib/ai/logger')
    const origin = 'https://native-probe.example.invalid'
    const privateKey = 'fixture-private-test-key'
    store.getState().setConfig({ provider: 'custom', model: 'fixture-model', baseUrl: origin + '/v1', apiKey: privateKey })
    const auth = { ...await prepareMcpGrant('device-model-config'), signal: new AbortController().signal, expiresAt: Date.now() + 20_000 }
    const { revision } = await describeMcpModelSettings(auth)
    const input = { requestKey: 'fixture-short-probe', expectedRevision: revision }
    const preview = await previewMcpModelConnection(auth, input)
    expect(preview).toMatchObject({ destination: origin, prompt: '请回复"连接成功"' })
    const fetcher = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: '连接成功' } }] }))
      .mockRejectedValueOnce(new TypeError('NetworkError after dispatch'))
    vi.stubGlobal('fetch', fetcher)
    expect(fetcher).toHaveBeenCalledTimes(0)
    const successful = await testMcpModelConnection(auth, input)
    expect(successful).toMatchObject({ state: 'completed', result: { outcome: 'short-response-confirmed', statusCode: 200 } })
    expect(getLogs().find(log => log.id === successful.result.logId)).toMatchObject({ type: 'test', status: 'success' })
    const [url, request] = fetcher.mock.calls[0]!
    expect(url).toBe(origin + '/v1/chat/completions')
    expect(request?.redirect).toBe('error')
    expect(JSON.parse(String(request?.body))).toMatchObject({ model: 'fixture-model', messages: [{ role: 'user', content: preview.prompt }] })
    const unknown = await testMcpModelConnection(auth, { ...input, requestKey: 'fixture-dispatched-probe' })
    expect(unknown).toMatchObject({ state: 'needs_verification', result: { outcome: 'unknown' } })
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(JSON.stringify([successful, unknown])).not.toContain(privateKey)
    expect(JSON.stringify([successful, unknown])).not.toContain(origin)
  })

  it('MCP reads real native provider metadata and local usage with only scoped disclosures', async () => {
    const store = await freshStore()
    const { prepareMcpGrant } = await import('../../src/lib/storyforge-mcp/authorization')
    const { describeMcpModelSettings, readMcpModelUsage, refreshMcpModelMetadata } =
      await import('../../src/lib/storyforge-mcp/model-settings')
    const { db } = await import('../../src/lib/db/schema')
    const origin = 'https://native-metadata.example.invalid'
    const privateKey = 'fixture-metadata-key'
    store.getState().setConfig({ provider: 'custom', model: 'one-model', baseUrl: origin + '/v1', apiKey: privateKey })
    const fixture = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: [{ id: 'one-model' }, { id: 'two-model' }, { id: privateKey }] }))
      .mockResolvedValueOnce(Response.json({ models: [{
        key: 'one-model', type: 'llm', loaded_instances: [{ config: { context_length: 16384 } }],
      }] }))
    vi.stubGlobal('fetch', fixture)
    const auth = { ...await prepareMcpGrant('device-model-config'), signal: new AbortController().signal, expiresAt: Date.now() + 20_000 }
    const { revision } = await describeMcpModelSettings(auth)
    const list = await refreshMcpModelMetadata(auth, { requestKey: 'fixture-native-list', expectedRevision: revision, metadata: { kind: 'models' } })
    expect(list).toEqual({ state: 'completed', result: { models: ['one-model', 'two-model'], nextOffset: null, total: 2 } })
    const capacity = await refreshMcpModelMetadata(auth, { requestKey: 'fixture-native-capacity', expectedRevision: revision, metadata: { kind: 'capacity' } })
    expect(capacity).toMatchObject({ state: 'completed', result: { capacity: { totalWindow: 16384, confidence: 'service', outputLimitSource: 'policy' } } })
    expect(fixture.mock.calls.map(([url, request]) => [url, request?.redirect]))
      .toEqual([[origin + '/v1/models', 'error'], [origin + '/api/v1/models', 'error']])
    expect(JSON.stringify([list, capacity])).not.toContain(origin)

    await db.open()
    const now = Date.now()
    const usage = { provider: 'custom' as const, model: 'one-model', inputTokens: 10, outputTokens: 4, taskKind: null, category: 'test' }
    const rows = await db.aiUsageLog.bulkAdd([
      { ...usage, timestamp: now - 3000, costUsd: 1 },
      { ...usage, timestamp: now, costUsd: 0.2 },
      { ...usage, timestamp: now + 1, costUsd: null },
    ], { allKeys: true })
    try {
      expect(await readMcpModelUsage(auth, { since: now })).toMatchObject({ calls: 2, inputTokens: 20, outputTokens: 8, estimatedUsd: 0.2, unpricedCalls: 1 })
    } finally {
      await db.aiUsageLog.bulkDelete(rows)
      db.close()
    }
  })

  it('MCP keeps author-entered connection credentials inside the existing browser store', async () => {
    const store = await freshStore()
    const { prepareMcpGrant } = await import('../../src/lib/storyforge-mcp/authorization')
    const { describeMcpModelSettings, editMcpModelConnection, previewMcpModelConnectionEdit } =
      await import('../../src/lib/storyforge-mcp/model-settings')
    const { parseMcpTool } = await import('../../scripts/storyforge-mcp/catalog.mjs')
    const auth = { ...await prepareMcpGrant('device-model-config'), signal: new AbortController().signal, expiresAt: Date.now() + 20_000 }
    const { revision } = await describeMcpModelSettings(auth)
    const request = { requestKey: 'fixture-native-connection', expectedRevision: revision, connection: 'chat' as const }
    const secret = 'fixture-author-only-secret'
    const baseUrl = 'https://author-only.example.invalid/v1'
    const draft = { provider: 'custom' as const, model: 'author-model', baseUrl, credential: 'replace' as const, apiKey: secret }
    expect(parseMcpTool('device-model-config', 'storyforge_device_model_connection_edit', { ...request, apiKey: secret }).ok).toBe(false)
    const preview = await previewMcpModelConnectionEdit(auth, request)
    expect(preview.providers).toContain('custom')
    expect(preview.initial).not.toHaveProperty('apiKey')
    const confirmed = await editMcpModelConnection(auth, request, draft)
    expect(confirmed).toMatchObject({ connection: 'chat', model: { model: 'author-model', credentialConfigured: true } })
    expect(JSON.stringify(confirmed)).not.toContain(secret)
    expect(JSON.stringify(confirmed)).not.toContain(baseUrl)
    expect(store.getState().config.apiKey).toBe(secret)
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}').apiKey).toBe('')
    await editMcpModelConnection(auth, { ...request, expectedRevision: confirmed.revision, requestKey: 'fixture-other-origin' },
      { ...draft, baseUrl: 'https://other-origin.example.invalid/v1', credential: 'keep', apiKey: '' })
    expect(store.getState().config.apiKey).toBe('')
  })

  it('MCP exposes a Codex connection state while keeping the author login URL local', async () => {
    const store = await freshStore()
    const { prepareMcpGrant } = await import('../../src/lib/storyforge-mcp/authorization')
    const { controlMcpCodexConnection, describeMcpModelSettings, readMcpCodexStatus, refreshMcpModelMetadata } =
      await import('../../src/lib/storyforge-mcp/model-settings')
    const { readLocalCodexHandoff } = await import('../../src/lib/ai/codex-connection')
    store.getState().switchProvider('codex')
    vi.stubGlobal('location', new URL('http://localhost:1111/storyforge/'))
    const url = 'https://auth.openai.com/authorize?state=fixture-secret'
    const head = 'a'.repeat(64)
    const fixture = vi.fn<typeof fetch>(async path => {
      if (String(path).endsWith('/status')) return Response.json({ state: 'login-required', label: 'fixture-account' })
      if (String(path).endsWith('/connection')) return Response.json({ activeRequestCount: 0, revision: head })
      if (String(path).endsWith('/login')) return Response.json({ url })
      if (String(path).endsWith('/models')) return Response.json({ models: [{ id: 'fixture-codex' }] })
      if (String(path).endsWith('/disconnect')) return Response.json({ disconnected: true })
      throw new Error('unexpected path')
    })
    vi.stubGlobal('fetch', fixture)
    const auth = { ...await prepareMcpGrant('device-model-config'), signal: new AbortController().signal, expiresAt: Date.now() + 20_000 }
    const { revision } = await describeMcpModelSettings(auth)
    const expectedRevision = revision
    expect(await readMcpCodexStatus(auth)).toEqual({ state: 'login-required', activeRequestCount: 0, connectionRevision: head })
    const login = await controlMcpCodexConnection(auth, { requestKey: 'fixture-login', expectedRevision, action: { kind: 'login' } })
    expect(login).toEqual({ state: 'completed', result: { action: 'login', nativeAuthorLinkReady: true } })
    expect(readLocalCodexHandoff()).toEqual({ kind: 'login-ready', url })
    const models = await refreshMcpModelMetadata(auth, { requestKey: 'fixture-codex-models', expectedRevision, metadata: { kind: 'models' } })
    expect(models).toEqual({ state: 'completed', result: { models: ['fixture-codex'], total: 1, nextOffset: null } })
    const disconnected = await controlMcpCodexConnection(auth, { requestKey: 'fixture-disconnect', expectedRevision,
      action: { kind: 'disconnect', connectionRevision: head } })
    expect(disconnected).toEqual({ state: 'committed', result: { action: 'disconnect', disconnected: true } })
    expect(readLocalCodexHandoff()).toEqual({ kind: 'disconnected' })
    expect(fixture.mock.calls.filter(([path]) => String(path).endsWith('/disconnect'))).toHaveLength(1)
  })

  it('默认只把 API Key 存入 sessionStorage,localStorage 配置不落 key', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ apiKey: 'sk-session' })

    expect(useAIConfigStore.getState().rememberApiKey).toBe(false)
    const persisted = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}')
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) || '{}')).toEqual({
      version: 1, referenceId: persisted._sessionCredentialId,
      provider: useAIConfigStore.getState().config.provider,
      baseUrl: useAIConfigStore.getState().config.baseUrl, apiKey: 'sk-session',
    })
    expect(persisted.apiKey).toBe('')
    expect(localStorage.getItem(REMEMBER_KEY)).toBe('false')
    expect((await freshStore()).getState().config.apiKey).toBe('sk-session')
  })

  it('显式记住本机时才把 API Key 写入 localStorage', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setRememberApiKey(true)
    useAIConfigStore.getState().setConfig({ apiKey: 'sk-local' })

    expect(useAIConfigStore.getState().rememberApiKey).toBe(true)
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull()
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}').apiKey).toBe('sk-local')
    expect(localStorage.getItem(REMEMBER_KEY)).toBe('true')
  })

  it('没有当前显式记住标记时拒绝读取 localStorage 中的残留 API Key', async () => {
    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      provider: 'deepseek',
      apiKey: 'sk-residual',
      model: 'deepseek-chat',
      baseUrl: 'https://api.deepseek.com/v1',
      temperature: 0.7,
      maxTokens: 0,
    }))

    const useAIConfigStore = await freshStore()

    expect(useAIConfigStore.getState().rememberApiKey).toBe(false)
    expect(useAIConfigStore.getState().config.apiKey).toBe('')
  })

  it('session-only 模式保存预设时不把当前 API Key 写进预设 localStorage', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ apiKey: 'sk-session' })
    useAIConfigStore.getState().saveAsPreset('会话预设')

    const presets = JSON.parse(localStorage.getItem('storyforge-ai-presets') || '[]')
    expect(presets[0].config.apiKey).toBe('')
  })

  it('session-only 模式按预设隔离 API Key，跨 provider 切换和刷新都不串用', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({
      provider: 'agnes',
      model: 'agnes-2.5-flash',
      baseUrl: 'https://apihub.agnes-ai.com/v1',
      apiKey: 'agnes-session-key',
    })
    const agnesId = useAIConfigStore.getState().saveAsPreset('Agnes')
    useAIConfigStore.getState().setConfig({
      provider: 'doubao',
      model: 'doubao-1-5-pro-32k-250115',
      baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
      apiKey: 'doubao-session-key',
    })
    const doubaoId = useAIConfigStore.getState().saveAsPreset('豆包文本')

    const persistedPresets = JSON.parse(localStorage.getItem('storyforge-ai-presets') || '[]')
    expect(persistedPresets.map((preset: { config: { apiKey: string } }) => preset.config.apiKey)).toEqual(['', ''])
    const sessionKeys = JSON.parse(sessionStorage.getItem(PRESET_SESSION_KEYS) || '{}')
    expect(sessionKeys).toEqual({
      [agnesId]: {
        version: 1, referenceId: persistedPresets[0].sessionCredentialId,
        provider: 'agnes', baseUrl: 'https://apihub.agnes-ai.com/v1', apiKey: 'agnes-session-key',
      },
      [doubaoId]: {
        version: 1, referenceId: persistedPresets[1].sessionCredentialId,
        provider: 'doubao', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', apiKey: 'doubao-session-key',
      },
    })

    useAIConfigStore.getState().applyPreset(agnesId)
    expect(useAIConfigStore.getState().config.apiKey).toBe('agnes-session-key')
    useAIConfigStore.getState().applyPreset(doubaoId)
    expect(useAIConfigStore.getState().config.apiKey).toBe('doubao-session-key')

    const reloadedStore = await freshStore()
    reloadedStore.getState().applyPreset(agnesId)
    expect(reloadedStore.getState().config.apiKey).toBe('agnes-session-key')
    reloadedStore.getState().applyPreset(doubaoId)
    expect(reloadedStore.getState().config.apiKey).toBe('doubao-session-key')
    reloadedStore.getState().deletePreset(doubaoId)
    expect(JSON.parse(sessionStorage.getItem(PRESET_SESSION_KEYS) || '{}')).toEqual({
      [agnesId]: sessionKeys[agnesId],
    })
  })

  it('缺少预设会话 Key 时不跨 provider 继承当前 Key', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({
      provider: 'doubao',
      model: 'doubao-1-5-pro-32k-250115',
      apiKey: '',
    })
    const doubaoId = useAIConfigStore.getState().saveAsPreset('无 Key 豆包')
    useAIConfigStore.getState().setConfig({
      provider: 'agnes',
      model: 'agnes-2.5-flash',
      apiKey: 'agnes-only-key',
    })

    useAIConfigStore.getState().applyPreset(doubaoId)

    expect(useAIConfigStore.getState().config.provider).toBe('doubao')
    expect(useAIConfigStore.getState().config.apiKey).toBe('')
  })

  it('应用预设后修改配置保留来源预设及作者明确输入的模型', async () => {
    const useAIConfigStore = await freshStore()
    const id = useAIConfigStore.getState().saveAsPreset('主力配置')
    useAIConfigStore.getState().applyPreset(id)
    useAIConfigStore.getState().setConfig({ baseUrl: 'https://example.com/v1', model: 'new-model' })

    expect(useAIConfigStore.getState().activePresetId).toBeNull()
    expect(useAIConfigStore.getState().editingPresetId).toBe(id)

    useAIConfigStore.getState().updatePresetFromCurrent(id)
    const preset = useAIConfigStore.getState().presets.find(p => p.id === id)
    expect(preset?.config.baseUrl).toBe('https://example.com/v1')
    expect(preset?.config.model).toBe('new-model')
    expect(useAIConfigStore.getState().activePresetId).toBe(id)
  })

  it('旧手填窗口不再持久化，修改模型和切换 provider 保持自动容量', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ contextWindow: 2_100_000 })
    useAIConfigStore.getState().setConfig({ model: 'custom-model' })
    useAIConfigStore.getState().switchProvider('ollama')

    expect(useAIConfigStore.getState().config.contextWindow).toBeUndefined()
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}').contextWindow).toBeUndefined()

    const reloadedStore = await freshStore()
    expect(reloadedStore.getState().config.contextWindow).toBeUndefined()
  })

  it('保存和应用预设时移除旧手填窗口', async () => {
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ contextWindow: 131_072 })
    const id = useAIConfigStore.getState().saveAsPreset('128K 本地模型')
    useAIConfigStore.getState().setConfig({ contextWindow: 2_100_000 })
    useAIConfigStore.getState().applyPreset(id)

    expect(useAIConfigStore.getState().config.contextWindow).toBeUndefined()
    expect(useAIConfigStore.getState().presets.find(preset => preset.id === id)?.config.contextWindow).toBeUndefined()
  })

  it('LongCat provider 使用官方 OpenAI 兼容端点和 1M 上下文预设', async () => {
    expect(PROVIDER_PRESETS.longcat?.baseUrl).toBe('https://api.longcat.chat/openai/v1')
    expect(PROVIDER_PRESETS.longcat?.model).toBe('LongCat-2.0')
    expect(PROVIDER_MODELS.longcat?.[0]?.value).toBe('LongCat-2.0')

    const preset = getModelPreset('longcat', 'LongCat-2.0')
    expect(preset.maxContext).toBe(1_000_000)
    expect(preset.maxOutput).toBe(128_000)

    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().switchProvider('longcat')
    expect(useAIConfigStore.getState().config.baseUrl).toBe('https://api.longcat.chat/openai/v1')
    expect(useAIConfigStore.getState().config.model).toBe('LongCat-2.0')
  })

  it('Agnes provider 使用当前官方模型 ID 和上下文预设', async () => {
    expect(PROVIDER_PRESETS.agnes?.baseUrl).toBe('https://apihub.agnes-ai.com/v1')
    expect(PROVIDER_PRESETS.agnes?.model).toBe('agnes-2.5-flash')
    expect(PROVIDER_MODELS.agnes?.map(model => model.value)).toEqual([
      'agnes-3.0-flash',
      'agnes-3.0-pro',
      'agnes-2.5-flash',
      'agnes-2.5-pro',
      'agnes-2.5-pro-alpha',
      'agnes-2.5-pro-beta',
      'agnes-3.0-flash',
      'agnes-3.0-pro',
      'agnes-2.0-flash',
    ])

    expect(getModelPreset('agnes', 'agnes-2.5-flash')).toMatchObject({
      maxContext: 524_288,
      maxOutput: 65_536,
    })
    expect(getModelPreset('agnes', 'agnes-2.5-pro').maxContext).toBe(524_288)
    expect(getModelPreset('agnes', 'agnes-3.0-flash')).toMatchObject({
      maxContext: 524_288, maxOutput: 65_536,
    })
    expect(getModelPreset('agnes', 'agnes-2.5-pro-beta')).toMatchObject({
      maxContext: 1_000_000, maxOutput: 65_536,
    })
    expect(getModelPreset('agnes', 'agnes-2.0-flash').maxContext).toBe(262_144)

    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().switchProvider('agnes')
    expect(useAIConfigStore.getState().config.baseUrl).toBe('https://apihub.agnes-ai.com/v1')
    expect(useAIConfigStore.getState().config.model).toBe('agnes-2.5-flash')
  })

  it.each(['agnes-3.0-flash', 'agnes-3.0-pro'])('加载、应用预设及刷新保留已选 %s，不静默降回 2.5', async model => {
    const config = {provider: 'agnes', model, baseUrl: 'https://apihub.agnes-ai.com/v1', apiKey: '', temperature: 0.2, maxTokens: 8000}
    const savedConfig = JSON.stringify(config)
    const savedPresets = JSON.stringify([{id: 'agnes-current', name: '当前 Agnes', config, createdAt: 1}])
    localStorage.setItem(CONFIG_KEY, savedConfig)
    localStorage.setItem('storyforge-ai-presets', savedPresets)
    localStorage.setItem(REMEMBER_KEY, 'false')
    sessionStorage.setItem(SESSION_KEY, 'test-only-session-key')

    const store = await freshStore()
    expect(store.getState().config.model).toBe(model)
    expect(store.getState().presets[0].config.model).toBe(model)
    expect(localStorage.getItem(CONFIG_KEY)).toBe(savedConfig)
    expect(localStorage.getItem('storyforge-ai-presets')).toBe(savedPresets)
    store.getState().setConfig({temperature: 0.3})
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY)!).model).toBe(model)
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY)!).apiKey).toBe('')
    store.getState().switchProvider('deepseek')
    store.getState().applyPreset('agnes-current')
    expect(store.getState().config.model).toBe(model)
    expect((await freshStore()).getState().config.model).toBe(model)
  })

  it.each(['agnes-3.0-flash', 'agnes-2.5-pro-beta', 'agnes-3.0-pro'])('%s 经过配置保存、重载和预设应用仍保留真实模型，Key 仅在会话内', async (model) => {
    const store = await freshStore()
    store.getState().switchProvider('agnes')
    store.getState().setConfig({ model, apiKey: 'agnes-session-only' })
    const presetId = store.getState().saveAsPreset(model)
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}')).toMatchObject({
      model, apiKey: '',
    })
    const reloaded = await freshStore()
    expect(reloaded.getState().config).toMatchObject({
      model, apiKey: 'agnes-session-only',
    })
    reloaded.getState().setConfig({ model: 'agnes-2.5-flash' })
    reloaded.getState().applyPreset(presetId)
    expect(reloaded.getState().config.model).toBe(model)
    expect(reloaded.getState().rememberApiKey).toBe(false)
    expect(localStorage.getItem(CONFIG_KEY)).not.toContain('agnes-session-only')
  })

  it.each([
    ['agnes-2.5-pro-beta', 1_000_000],
    ['agnes-3.0-flash', 524_288],
    ['agnes-3.0-pro', MODEL_CONTEXT_PRESETS.agnes.maxContext],
  ] as const)('%s 在保存和刷新后保持原型号，列表外型号也由作者决定', async (model, maxContext) => {
    expect(normalizeProviderModel('agnes', model)).toBe(model)
    expect(normalizeProviderModel('agnes', 'not-a-registered-model')).toBe('not-a-registered-model')
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().switchProvider('agnes')
    useAIConfigStore.getState().setConfig({ model })
    expect(useAIConfigStore.getState().config.model).toBe(model)
    expect((await freshStore()).getState().config.model).toBe(model)
    expect(getModelPreset('agnes', model)).toMatchObject({
      maxContext, maxOutput: MODEL_CONTEXT_PRESETS.agnes.maxOutput,
    })
  })

  it('DeepSeek、Gemini 与 NVIDIA 使用 2026-08 官方端点、模型 ID 和窗口', async () => {
    expect(PROVIDER_PRESETS.deepseek).toMatchObject({
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-v4-flash',
    })
    expect(PROVIDER_MODELS.deepseek?.map(model => model.value)).toEqual([
      'deepseek-v4-flash',
      'deepseek-v4-pro',
    ])
    expect(getModelPreset('deepseek', 'deepseek-v4-pro')).toMatchObject({
      maxContext: 1_000_000,
      maxOutput: 384_000,
    })

    expect(PROVIDER_PRESETS.gemini).toMatchObject({
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      model: 'gemini-3.5-flash',
    })
    expect(PROVIDER_MODELS.gemini?.map(model => model.value)).toContain('gemini-3.5-flash')
    expect(getModelPreset('gemini', 'gemini-3.5-flash')).toMatchObject({
      maxContext: 1_048_576,
      maxOutput: 65_536,
    })

    expect(PROVIDER_PRESETS.nvidia).toMatchObject({
      baseUrl: 'https://integrate.api.nvidia.com/v1',
      model: 'mistralai/mistral-nemotron',
    })
    expect(PROVIDER_MODELS.nvidia?.map(model => model.value)).toEqual(expect.arrayContaining([
      'deepseek-ai/deepseek-v4-flash-0731',
      'minimaxai/minimax-m3',
    ]))
    expect(getModelPreset('nvidia', 'deepseek-ai/deepseek-v4-flash-0731')).toMatchObject({
      maxContext: 1_000_000,
      maxOutput: 384_000,
    })
  })

  it('加载时保留列表外的作者模型 ID，不静默换回当前预设', async () => {
    localStorage.setItem(REMEMBER_KEY, 'true')
    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      provider: 'deepseek',
      apiKey: 'deepseek-key',
      model: 'retired-model-id',
      baseUrl: 'https://api.deepseek.com/v1',
      temperature: 0.7,
      maxTokens: 0,
    }))
    const useAIConfigStore = await freshStore()
    expect(useAIConfigStore.getState().config.model).toBe('retired-model-id')
    expect(useAIConfigStore.getState().config.apiKey).toBe('deepseek-key')
  })

  it('Agnes 列表外模型保持作者输入的大小写，不猜测其他型号', async () => {
    localStorage.setItem(REMEMBER_KEY, 'true')
    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      provider: 'agnes',
      apiKey: 'agnes-key',
      model: 'AGNES-NOT-REGISTERED',
      baseUrl: 'https://apihub.agnes-ai.com/v1',
      temperature: 0.7,
      maxTokens: 0,
    }))

    const useAIConfigStore = await freshStore()

    expect(useAIConfigStore.getState().config.model).toBe('AGNES-NOT-REGISTERED')
    expect(useAIConfigStore.getState().config.apiKey).toBe('agnes-key')
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}')).toMatchObject({
      provider: 'agnes',
      apiKey: 'agnes-key',
      model: 'AGNES-NOT-REGISTERED',
    })
    expect(getModelPreset('agnes', 'AGNES-NOT-REGISTERED').maxContext).toBe(524_288)
  })

  it('豆包推荐列表保留已登记方舟型号，列表外的作者 ID 不被替换', async () => {
    expect(PROVIDER_PRESETS.doubao?.baseUrl).toBe('https://ark.cn-beijing.volces.com/api/v3')
    expect(PROVIDER_PRESETS.doubao?.model).toBe('doubao-seed-2-0-lite-260428')
    expect(PROVIDER_MODELS.doubao?.map(model => model.value)).toEqual([
      'doubao-seed-2-0-lite-260428',
      'doubao-1-5-pro-32k-250115',
      'deepseek-v4-flash-ga-260731',
      'deepseek-v4-pro-260425',
      'deepseek-v4-flash-260425',
    ])
    expect(getModelPreset('doubao', 'doubao-1-5-pro-32k-250115')).toMatchObject({
      maxContext: 32_000,
      maxOutput: 4_096,
    })
    expect(getModelPreset('doubao', 'deepseek-v4-flash-ga-260731')).toMatchObject({
      maxContext: 128_000,
      maxOutput: 8_192,
    })
    expect(getModelPreset('doubao', 'deepseek-v4-pro-260425')).toMatchObject({
      maxContext: 128_000,
      maxOutput: 16_384,
    })

    localStorage.setItem(CONFIG_KEY, JSON.stringify({
      provider: 'doubao',
      apiKey: '',
      model: 'retired-model-id',
      baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
      temperature: 0.7,
      maxTokens: 0,
    }))
    const useAIConfigStore = await freshStore()
    expect(useAIConfigStore.getState().config.model).toBe('retired-model-id')
    expect(JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}').model).toBe('retired-model-id')
  })
})

describe('R-AI-CONFIG · 连接测试错误分类', () => {
  it('成功时明确说明只是最小连接，不把短请求冒充任务级可用', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ choices: [{ message: { content: '连接成功' } }] }),
    })
    vi.stubGlobal('fetch', fetchMock)
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ apiKey: 'provider-test' })

    const result = await useAIConfigStore.getState().testConnection()

    expect(result.ok).toBe(true)
    expect(result.message).toContain('最小连接成功')
    expect(result.message).toContain('不代表长输出或批量评测额度')
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toMatchObject({ max_tokens: 32 })
  })

  it('解析 Gemini 数组错误并明确区分地区限制与模型或 Key 错误', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => JSON.stringify([{
        error: {
          code: 400,
          message: 'User location is not supported for the API use.',
          status: 'FAILED_PRECONDITION',
        },
      }]),
    }))
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ provider: 'gemini', apiKey: 'gemini-test' })

    const result = await useAIConfigStore.getState().testConnection()

    expect(result.ok).toBe(false)
    expect(result.message).toContain('请求所在地不在该平台 API 支持范围内')
    expect(result.message).not.toContain('API Key 无效')
  })
  it('把方舟 403 AccountOverdueError 识别为账户欠费而不是 Key 权限不足', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => JSON.stringify({
        error: {
          code: 'AccountOverdueError',
          message: 'The request failed because your account has an overdue balance.',
        },
      }),
    }))
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ apiKey: 'ark-test' })

    const result = await useAIConfigStore.getState().testConnection()

    expect(result.ok).toBe(false)
    expect(result.statusCode).toBe(403)
    expect(result.message).toContain('账户存在逾期欠费')
    expect(result.message).not.toContain('API Key 权限不足')
  })

  it('不把 HTTP 402 余额不足误报为连接成功', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 402,
      text: async () => JSON.stringify({ error: { message: 'insufficient balance' } }),
    }))
    const useAIConfigStore = await freshStore()
    useAIConfigStore.getState().setConfig({ apiKey: 'ark-test' })

    const result = await useAIConfigStore.getState().testConnection()

    expect(result.ok).toBe(false)
    expect(result.statusCode).toBe(402)
    expect(result.message).toContain('账户余额不足')
    expect(result.message).not.toContain('连接成功')
  })
})
