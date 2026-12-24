import { readPreparedProjectCopy, ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { getAIConfigPresetApiKeyV1, MODEL_CONNECTION_PROBE_PROMPTS, useAIConfigStore } from '../../stores/ai-config'
import { defaultAtlasImageConnection, readAtlasImageConnection, saveAtlasImageConnection,
  resolveAtlasImagePresetV1, type AtlasImageConnection } from '../world-map/atlas/image-connection'
import { IS_MODEL_DISABLED_BUILD } from '../showcase/policy'
import { AI_TASK_KINDS } from '../ai/task-routing'
import { isAIConfigReady } from '../ai/config-readiness'
import { buildOpenAIEndpoint, normalizeOpenAIBaseUrl } from '../ai/openai-endpoint'
import { discoverModelCapacityV1, getModelCapacityV1, type ModelCapacityV1 } from '../ai/model-capacity'
import { fetchOpenAIModels } from '../ai/model-list'
import { getModelRetirement, getModelRetirementPlan } from '../ai/provider-model-lifecycle'
import { categoryMeta, getUsdCnyRate, readAIUsageEntries, setUsdCnyRate, summarizeAIUsage } from '../ai/usage-log'
import { CodexConnectionResponseError, codexRequest, isLocalCodexHost, type CodexModel, type CodexStatus } from '../ai/codex-transport'
import { disconnectLocalCodex, readLocalCodexConnectionHead, startLocalCodexLogin } from '../ai/codex-connection'
import { resolveAgentTeamBudgetPolicy } from '../agent/team-budget'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { db } from '../db/schema'
import { PROVIDER_PRESETS, type AIConfig, type AIProvider } from '../types'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Request = McpToolArguments['storyforge_device_model_config_change']
type Probe = McpToolArguments['storyforge_device_model_connection_test']
type Metadata = McpToolArguments['storyforge_device_model_metadata_refresh']
type ConnectionEdit = McpToolArguments['storyforge_device_model_connection_edit']
type CodexControl = McpToolArguments['storyforge_device_codex_control']
type State = ReturnType<typeof useAIConfigStore.getState>

// A revision binds the private configuration without publishing a reusable
// digest of a key or endpoint. Pending local author requests expire on reload.
let revisionKey: Promise<CryptoKey> | undefined

function modelSettingState() {
  if (IS_MODEL_DISABLED_BUILD) throw mcpUnavailable()
  const state = useAIConfigStore.getState()
  const stamp = JSON.stringify([state.config, state.embedding, state.rememberApiKey,
    state.presets.map(preset => [preset, getAIConfigPresetApiKeyV1(preset)]),
    state.activePresetId, state.workCoverPresetId, state.taskRoutes, state.agentTeamBudgetProfile,
    state.agentContextProfiles, state.creativeQualityMode, getUsdCnyRate(), readAtlasImageConnection()])
  return { state, stamp }
}

async function revision(stamp: string): Promise<string> {
  revisionKey ??= crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', await revisionKey, new TextEncoder().encode(stamp))
  return Array.from(new Uint8Array(signature), value => value.toString(16).padStart(2, '0')).join('')
}

const safeLabel = (value: string, secret?: string) => secret && value.includes(secret)
  ? '[private value]' : value.replace(/\bhttps?:\/\/\S+/gi, '[local endpoint]')
const modelIdentity = (config: Pick<AIConfig, 'provider' | 'model' | 'apiKey'>, hasKey = Boolean(config.apiKey)) => ({
  provider: config.provider, model: safeLabel(config.model, config.apiKey), credentialConfigured: hasKey,
})

function discloseCapacity(capacity: ModelCapacityV1) {
  const { totalWindow, inputLimit, outputLimit, outputLimitSource, confidence, source, verifiedAt, expiresAt } = capacity
  return { totalWindow, inputLimit, outputLimit, outputLimitSource, confidence, source, verifiedAt, expiresAt }
}

function describeAtlasConnection(state: State) {
  const connection = readAtlasImageConnection()
  const { presetId, model, capability, protocol } = connection
  if (!presetId) return null
  const preset = resolveAtlasImagePresetV1(connection, state.presets, state.config)
  return { presetId, protocol, capability, model: safeLabel(model, preset?.apiKey) }
}

function describeSettings(state: State) {
  return {
    model: { ...modelIdentity(state.config), temperature: state.config.temperature },
    modelCapacity: discloseCapacity(getModelCapacityV1(state.config)),
    modelLifecycle: { retirement: getModelRetirement(state.config) ?? null, retirementPlan: getModelRetirementPlan(state.config) ?? null },
    activePresetId: state.activePresetId,
    presets: state.presets.map(preset => ({ id: preset.id, name: safeLabel(preset.name),
      ...modelIdentity(preset.config, Boolean(getAIConfigPresetApiKeyV1(preset))) })),
    taskRoutes: AI_TASK_KINDS.map(taskKind => ({ taskKind, presetId: state.taskRoutes[taskKind] ?? null })),
    atlasImageConnection: describeAtlasConnection(state),
    coverPresetId: state.workCoverPresetId,
    rememberCredential: state.rememberApiKey,
    embedding: { ...modelIdentity(state.embedding), enabled: state.embedding.enabled },
    teamBudget: resolveAgentTeamBudgetPolicy(state.agentTeamBudgetProfile),
    creativeQualityMode: state.creativeQualityMode,
    configuredUsdToCnyRate: getUsdCnyRate(),
  }
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_a94b660ee49c9922216dd850', 'The local model configuration changed. Inspect it before requesting a change.'))

function assertModelSettingsAuthority(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-model-config') throw mcpUnavailable()
}

export async function describeMcpModelSettings(auth: McpAuthorization) {
  assertModelSettingsAuthority(auth)
  const current = modelSettingState()
  const currentRevision = await revision(current.stamp)
  assertMcpAuthorization(auth)
  if (modelSettingState().stamp !== current.stamp) throw changed()
  return { ...describeSettings(current.state), revision: currentRevision }
}

export async function readMcpModelUsage(auth: McpAuthorization, input: McpToolArguments['storyforge_device_model_usage']) {
  assertModelSettingsAuthority(auth)
  const { projectId, since, detail } = input
  const entries = projectId === undefined ? await readAIUsageEntries({ since })
    : await db.transaction('r', [db.projects, db.aiUsageLog], async () => {
      const project = await db.projects.get(projectId)
      if (!project || isBuiltinWorkspace(project.workspaceUid)) throw mcpUnavailable()
      return readAIUsageEntries({ projectId, since })
    })
  assertModelSettingsAuthority(auth)
  const { input: inputTokens, output: outputTokens, usd, count, unpricedCount } = summarizeAIUsage(entries)
  const summary = { ...(projectId === undefined ? { scope: 'local-device' } : { scope: 'local-project', projectId }),
    since: since ?? null, calls: count, inputTokens, outputTokens, unpricedCalls: unpricedCount,
    estimatedUsd: count > unpricedCount ? usd : null, configuredUsdToCnyRate: getUsdCnyRate() }
  if (!detail) return summary

  const { offset = 0, limit = 50, revision: expectedRevision } = detail
  if (offset > 0 && !expectedRevision) throw new McpActionError('invalid_input', new ProjectCopyText('/source_6b373ca60de3a6150fb04c57', 'Continue with the revision from the first usage page.'))
  const currentRevision = await revision(JSON.stringify({ projectId, since, entries }))
  assertModelSettingsAuthority(auth)
  if (expectedRevision && currentRevision !== expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a99785496fb10f072213e19d', 'The selected usage records changed. Read the first page again.'))
  }
  const config = useAIConfigStore.getState()
  const credentials = [config.config.apiKey, config.embedding.apiKey, ...config.presets.map(getAIConfigPresetApiKeyV1)].filter(Boolean)
  const records = entries.slice(offset, offset + limit).map(entry => {
    const model = entry.model || ''
    return { timestamp: entry.timestamp, categoryLabel: categoryMeta(entry.category, readPreparedProjectCopy(getLang())).label,
      provider: entry.provider ?? null, taskKind: entry.taskKind ?? null,
      model: credentials.some(credential => model.includes(credential)) ? '[private value]'
        : safeLabel(model).replace(/\b(?:sk[-_]|sb_secret_|ghp_|github_pat_)[\w-]{4,}/gi, '[private value]').slice(0, 160),
      inputTokens: entry.inputTokens, outputTokens: entry.outputTokens, estimatedUsd: entry.costUsd ?? null }
  })
  return { ...summary, records, revision: currentRevision, nextOffset: offset + records.length < count ? offset + records.length : null }
}

async function checkedCurrent(auth: McpAuthorization, expectedRevision: string) {
  assertModelSettingsAuthority(auth)
  const current = modelSettingState()
  if (await revision(current.stamp) !== expectedRevision || modelSettingState().stamp !== current.stamp) throw changed()
  assertMcpAuthorization(auth)
  return current
}

function planChange(state: State, change: Request['change']) {
  const presetId = 'presetId' in change ? change.presetId : null
  const preset = presetId === null ? undefined : state.presets.find(entry => entry.id === presetId)
  if (presetId !== null && !preset) throw mcpUnavailable()
  const presetLabel = (id: string | null | undefined) => state.presets.find(entry => entry.id === id)?.name ?? null
  const name = preset?.name ?? ''
  const currentModel = [state.config.provider, state.config.model].join(' / ')
  switch (change.kind) {
    case 'preset-create': return {
      target: change.name, current: currentModel, next: change.name, affectedRoutes: [],
      apply: () => {
        const newId = state.saveAsPreset(change.name)
        return (after: State) => after.activePresetId === newId && after.presets.some(entry => entry.id === newId)
      },
    }
    case 'preset-apply': return {
      target: name, current: currentModel, next: [preset?.config.provider, preset?.config.model].join(' / '), affectedRoutes: [],
      apply: () => {
        state.applyPreset(change.presetId)
        return (after: State) => after.activePresetId === change.presetId
      },
    }
    case 'preset-update': return {
      target: name, current: [preset?.config.provider, preset?.config.model].join(' / '), next: currentModel,
      affectedRoutes: AI_TASK_KINDS.filter(kind => state.taskRoutes[kind] === presetId),
      apply: () => {
        state.updatePresetFromCurrent(change.presetId)
        return (after: State) => after.activePresetId === change.presetId &&
          after.presets.find(entry => entry.id === presetId)?.sessionCredentialId !== preset?.sessionCredentialId
      },
    }
    case 'preset-rename': return {
      target: name, current: name, next: change.name, affectedRoutes: [],
      apply: () => {
        state.renamePreset(change.presetId, change.name)
        return (after: State) => after.presets.some(entry => entry.id === presetId && entry.name === change.name)
      },
    }
    case 'preset-delete': return {
      target: name, current: name, next: null, affectedRoutes: AI_TASK_KINDS.filter(kind => state.taskRoutes[kind] === presetId),
      apply: () => {
        state.deletePreset(change.presetId)
        return (after: State) => !after.presets.some(entry => entry.id === presetId) &&
          !Object.values(after.taskRoutes).includes(change.presetId) && after.workCoverPresetId !== change.presetId
      },
    }
    case 'task-route': {
      const taskKind = AI_TASK_KINDS.find(kind => kind === change.taskKind)
      if (!taskKind) throw new McpActionError('invalid_input', new ProjectCopyText('/source_813f446fa651e2790569ce55', 'Choose a task kind listed by StoryForge.'))
      return {
        target: taskKind, current: presetLabel(state.taskRoutes[taskKind]), next: preset?.name ?? null, affectedRoutes: [],
        apply: () => {
          state.setTaskRoute(taskKind, change.presetId)
          return (after: State) => (after.taskRoutes[taskKind] ?? null) === change.presetId
        },
      }
    }
    case 'atlas-image': {
      const next = change.connection ?? defaultAtlasImageConnection()
      if (change.connection && !resolveAtlasImagePresetV1(next, state.presets, state.config)) throw mcpUnavailable()
      const describe = (row: AtlasImageConnection) => row.presetId
        ? [row.presetId === '$current' ? currentModel : presetLabel(row.presetId) ?? row.presetId,
          row.protocol, row.model, row.capability].join(' / ') : '—'
      return {
        target: 'Atlas', current: describe(readAtlasImageConnection()), next: describe(next), affectedRoutes: [],
        apply: () => {
          saveAtlasImageConnection(next)
          return () => {
            const saved = readAtlasImageConnection()
            return saved.presetId === next.presetId && saved.protocol === next.protocol &&
              saved.model === next.model && saved.capability === next.capability
          }
        },
      }
    }
    case 'cover-preset': return {
      target: 'cover', current: presetLabel(state.workCoverPresetId), next: preset?.name ?? null, affectedRoutes: [],
      apply: () => {
        state.setWorkCoverPresetId(change.presetId)
        return (after: State) => after.workCoverPresetId === change.presetId
      },
    }
    case 'temperature': return {
      target: currentModel, current: String(state.config.temperature), next: String(change.value), affectedRoutes: [],
      apply: () => {
        state.setConfig({ temperature: change.value })
        return (after: State) => after.config.temperature === change.value
      },
    }
    case 'team-budget': return {
      target: 'agent-team', current: state.agentTeamBudgetProfile, next: change.profile, affectedRoutes: [],
      apply: () => {
        state.setAgentTeamBudgetProfile(change.profile)
        return (after: State) => after.agentTeamBudgetProfile === change.profile
      },
    }
    case 'embedding-enabled': return {
      target: [state.embedding.provider, state.embedding.model].join(' / '),
      current: state.embedding.enabled ? 'on' : 'off', next: change.enabled ? 'on' : 'off', affectedRoutes: [],
      apply: () => {
        state.setEmbeddingConfig({ enabled: change.enabled })
        return (after: State) => after.embedding.enabled === change.enabled
      },
    }
    case 'remember-credential': return {
      target: 'device', current: state.rememberApiKey ? 'on-device' : 'session', next: change.enabled ? 'on-device' : 'session',
      affectedRoutes: [],
      apply: () => {
        state.setRememberApiKey(change.enabled)
        return (after: State) => after.rememberApiKey === change.enabled
      },
    }
    case 'usage-rate': return {
      target: 'USD → CNY', current: String(getUsdCnyRate()), next: String(change.value), affectedRoutes: [],
      apply: () => {
        setUsdCnyRate(change.value)
        return () => getUsdCnyRate() === change.value
      },
    }
  }
}

export async function previewMcpModelSettings(auth: McpAuthorization, input: Request) {
  const { state } = await checkedCurrent(auth, input.expectedRevision)
  const { change } = input
  const { target, current, next, affectedRoutes } = planChange(state, change)
  const config = change.kind === 'atlas-image' && change.connection
    ? resolveAtlasImagePresetV1(change.connection, state.presets, state.config)
    : change.kind === 'embedding-enabled' && change.enabled ? state.embedding : change.kind === 'preset-update' ? state.config
    : 'presetId' in change && (change.kind === 'preset-apply' || change.kind === 'task-route' || change.kind === 'cover-preset')
      ? state.presets.find(entry => entry.id === change.presetId)?.config : undefined
  let destination: string | undefined = config?.provider
  if (config) {
    try { destination = new URL(config.baseUrl).origin } catch { /* Local native providers need no URL. */ }
  }
  return { kind: change.kind, target, current, next, affectedRoutes, destination,
    affectsCover: (change.kind === 'preset-delete' || change.kind === 'preset-update') && change.presetId === state.workCoverPresetId }
}

export async function changeMcpModelSettings(auth: McpAuthorization, input: Request) {
  const { state, stamp } = await checkedCurrent(auth, input.expectedRevision)
  const choice = planChange(state, input.change)
  assertMcpAuthorization(auth)
  if (modelSettingState().stamp !== stamp) throw changed()
  const verify = choice.apply()
  if (!verify(useAIConfigStore.getState())) throw new ProjectCopyError('/source_0dde06f5e0dc0d0f062961fa', 'The approved StoryForge model preference could not be read back.')
  return { ...await describeMcpModelSettings(auth), change: input.change.kind }
}

function modelDestination(config: AIConfig, route: 'models' | 'chat/completions') {
  if (!isAIConfigReady(config) || (route === 'chat/completions' && !config.model.trim())) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_388b7290c66218bad6ca9541', 'Configure the model in StoryForge first.'))
  }
  if (config.provider === 'codex') return { destination: 'Local Codex', baseUrl: null }
  const base = normalizeOpenAIBaseUrl(config.baseUrl)
  let destination: URL
  try { destination = new URL(buildOpenAIEndpoint(base.baseUrl, route), location.href) } catch {
    throw new McpActionError('not_available', new ProjectCopyText('/source_64eff2cc95f407806c3d80ba', 'Configure a usable model connection in StoryForge first.'))
  }
  if (!base.baseUrl || !['https:', 'http:'].includes(destination.protocol)) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_64eff2cc95f407806c3d80ba', 'Configure a usable model connection in StoryForge first.'))
  }
  return { destination: destination.origin, baseUrl: base.baseUrl }
}

function connectionProbe(state: State) {
  const { destination } = modelDestination(state.config, 'chat/completions')
  return { destination, prompt: state.config.provider === 'codex' ? MODEL_CONNECTION_PROBE_PROMPTS.codex : MODEL_CONNECTION_PROBE_PROMPTS.compatible }
}

export async function previewMcpModelConnection(auth: McpAuthorization, input: Probe) {
  const { state } = await checkedCurrent(auth, input.expectedRevision)
  return { kind: 'connection-test' as const, target: state.config.model, current: state.config.provider,
    next: null, affectedRoutes: [], affectsCover: false, ...connectionProbe(state) }
}

export async function testMcpModelConnection(auth: McpAuthorization, input: Probe) {
  const { state, stamp } = await checkedCurrent(auth, input.expectedRevision)
  connectionProbe(state)
  if (modelSettingState().stamp !== stamp) throw changed()
  assertModelSettingsAuthority(auth)
  const native = await state.testConnection(auth.signal)
  const { provider, model } = modelIdentity(state.config)
  const received = native.statusCode !== undefined
  const outcome = native.ok ? 'short-response-confirmed' : received ? 'provider-response-unusable' : 'unknown'
  return {
    state: outcome === 'unknown' ? 'needs_verification' as const : 'completed' as const,
    result: { provider, model, outcome, logId: native.logId, statusCode: native.statusCode, durationMs: native.duration },
  }
}

export async function previewMcpModelMetadata(auth: McpAuthorization, input: Metadata) {
  const { state } = await checkedCurrent(auth, input.expectedRevision)
  const { destination, baseUrl } = modelDestination(state.config, 'models')
  if (input.metadata.kind === 'models' ? (!baseUrl && !isLocalCodexHost()) : !state.config.model.trim()) throw mcpUnavailable()
  return { kind: 'metadata-refresh' as const, target: state.config.model, current: state.config.provider, next: null,
    affectedRoutes: [], affectsCover: false, destination, metadata: input.metadata.kind }
}

export async function refreshMcpModelMetadata(auth: McpAuthorization, input: Metadata) {
  const { state, stamp } = await checkedCurrent(auth, input.expectedRevision)
  const { config } = state
  const { destination, baseUrl } = modelDestination(config, 'models')
  if (input.metadata.kind === 'models' ? (!baseUrl && !isLocalCodexHost()) : !config.model.trim()) throw mcpUnavailable()
  const nativeFetch: typeof fetch = (url, init) => {
    assertModelSettingsAuthority(auth)
    if (modelSettingState().stamp !== stamp || typeof url !== 'string' || new URL(url, location.href).origin !== destination) throw changed()
    return fetch(url, { ...init, redirect: 'error', signal: init?.signal ? AbortSignal.any([init.signal, auth.signal]) : auth.signal })
  }
  if (input.metadata.kind === 'capacity') {
    const capacity = await discoverModelCapacityV1(config, nativeFetch)
    assertModelSettingsAuthority(auth)
    if (modelSettingState().stamp !== stamp) throw changed()
    return { state: 'completed' as const, result: { capacity: discloseCapacity(capacity) } }
  }
  let names: string[]
  try {
    names = baseUrl ? await fetchOpenAIModels({ provider: config.provider, baseUrl, apiKey: config.apiKey, fetchImpl: nativeFetch })
      : (await codexRequest<{ models: CodexModel[] }>('/models', undefined, auth.signal)).models.map(item => item.id)
  } catch (error) {
    assertModelSettingsAuthority(auth)
    if (error instanceof McpActionError) throw error
    return { state: 'failed' as const, message: 'StoryForge could not read a model list from the approved connection.' }
  }
  assertModelSettingsAuthority(auth)
  if (modelSettingState().stamp !== stamp) throw changed()
  const offset = input.metadata.offset ?? 0
  const models = names.filter(name => name.length <= 256 && (!config.apiKey || !name.includes(config.apiKey))
    && !name.includes(destination) && safeLabel(name) === name)
  return { state: 'completed' as const, result: { models: models.slice(offset, offset + 200), total: models.length,
    nextOffset: offset + 200 < models.length ? offset + 200 : null } }
}

export interface McpModelConnectionDraft {
  provider: AIProvider
  baseUrl: string
  model: string
  credential: 'keep' | 'replace' | 'clear'
  apiKey: string
}

const connectionProviders = [...Object.keys(PROVIDER_PRESETS), 'custom'] as AIProvider[]

function modelConnectionSource(state: State, input: ConnectionEdit) {
  return input.connection === 'chat' ? state.config : state.embedding
}

export async function previewMcpModelConnectionEdit(auth: McpAuthorization, input: ConnectionEdit) {
  const { state } = await checkedCurrent(auth, input.expectedRevision)
  const { provider, baseUrl, model, apiKey } = modelConnectionSource(state, input)
  return { kind: 'connection-edit' as const, connection: input.connection, target: input.connection, current: provider,
    next: null, affectedRoutes: [], affectsCover: false, destination: undefined,
    initial: { provider, baseUrl, model }, hasKey: Boolean(apiKey),
    providers: connectionProviders.filter(option => input.connection === 'chat' || option !== 'codex'),
  }
}

function parseAuthorModelConnection(input: ConnectionEdit, draft: McpModelConnectionDraft) {
  if (!connectionProviders.includes(draft.provider) || (input.connection === 'embedding' && draft.provider === 'codex')) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_8273ae0d4ba93fa0a08f61b5', 'The selected connection provider is unavailable in StoryForge.'))
  }
  const model = draft.model.trim()
  if (model.length > 256 || (draft.provider !== 'codex' && !model)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_962d400b69c0c8547cbe74b6', 'Enter the model identifier in StoryForge.'))
  }
  if (draft.provider === 'codex') return { provider: draft.provider,
    baseUrl: PROVIDER_PRESETS.codex.baseUrl!, model, apiKey: '' }
  const { baseUrl } = normalizeOpenAIBaseUrl(draft.baseUrl)
  try {
    const endpoint = new URL(baseUrl, location.href)
    if (!/^(?:https?:\/\/|\/(?!\/))/i.test(baseUrl) || baseUrl.length > 4096 || !['https:', 'http:'].includes(endpoint.protocol) ||
      endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new ProjectCopyError('/source_194dcb5a972ac38d6030f3a6', 'Invalid credential-free endpoint')
  } catch {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_71fa903cad7990704e384409', 'Enter a valid service root without credentials in its address.'))
  }
  const secret = draft.credential === 'replace' ? draft.apiKey.trim() : ''
  if ((draft.credential === 'replace' && !secret) || secret.length > 16_384 || /[\r\n]/.test(secret)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_e8b1dba095a20ac9df3d9fd2', 'Enter a valid connection credential in StoryForge.'))
  }
  return { provider: draft.provider, baseUrl, model, ...(draft.credential !== 'keep' && { apiKey: secret }) }
}

export async function editMcpModelConnection(auth: McpAuthorization, input: ConnectionEdit, draft: McpModelConnectionDraft) {
  const { state, stamp } = await checkedCurrent(auth, input.expectedRevision)
  const patch = parseAuthorModelConnection(input, draft)
  assertModelSettingsAuthority(auth)
  if (modelSettingState().stamp !== stamp) throw changed()
  if (input.connection === 'chat') state.setConfig(patch)
  else state.setEmbeddingConfig(patch)
  const actual = modelConnectionSource(useAIConfigStore.getState(), input)
  if (actual.provider !== patch.provider || actual.model !== patch.model || actual.baseUrl !== patch.baseUrl ||
    (patch.apiKey !== undefined && actual.apiKey !== patch.apiKey)) {
    throw new ProjectCopyError('/source_a0f9976a07c03cb3d11b4777', 'The approved StoryForge model connection could not be read back.')
  }
  return { ...await describeMcpModelSettings(auth), connection: input.connection }
}

async function currentCodexConnection(auth: McpAuthorization) {
  assertModelSettingsAuthority(auth)
  if (!isLocalCodexHost() || IS_MODEL_DISABLED_BUILD) throw mcpUnavailable()
  const [account, head] = await Promise.all([
    codexRequest<CodexStatus>('/status', undefined, auth.signal),
    readLocalCodexConnectionHead(auth.signal),
  ]).catch(() => { throw mcpUnavailable() })
  assertModelSettingsAuthority(auth)
  return { state: account.state, activeRequestCount: head.activeRequestCount, connectionRevision: head.revision }
}

export function readMcpCodexStatus(auth: McpAuthorization) {
  return currentCodexConnection(auth)
}

export async function previewMcpCodexControl(auth: McpAuthorization, input: CodexControl) {
  const { state, stamp } = await checkedCurrent(auth, input.expectedRevision)
  if (state.config.provider !== 'codex') throw mcpUnavailable()
  const current = await currentCodexConnection(auth)
  if (modelSettingState().stamp !== stamp) throw changed()
  if (input.action.kind === 'disconnect' && input.action.connectionRevision !== current.connectionRevision) throw changed()
  if (input.action.kind === 'login' && (current.state === 'ready' || current.activeRequestCount > 0)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_c5391fd16a730b921540055a', 'Check the active Codex connection in StoryForge before requesting a login.'))
  }
  return { kind: 'codex-control' as const, action: input.action.kind, target: 'Codex',
    current: current.state, next: null, affectedRoutes: [], affectsCover: false, destination: undefined,
    activeRequestCount: current.activeRequestCount }
}

export async function controlMcpCodexConnection(auth: McpAuthorization, input: CodexControl) {
  await previewMcpCodexControl(auth, input)
  try {
    if (input.action.kind === 'login') {
      await startLocalCodexLogin(auth.signal)
      return { state: 'completed' as const, result: { action: 'login', nativeAuthorLinkReady: true } }
    }
    const result = await disconnectLocalCodex(input.action.connectionRevision, auth.signal)
    return { state: 'committed' as const, result: { action: 'disconnect', disconnected: result.disconnected } }
  } catch (error) {
    if (error instanceof CodexConnectionResponseError) {
      if (error.status === 409) throw changed()
      return { state: 'failed' as const, message: 'The local Codex connection rejected this action.' }
    }
    return { state: 'needs_verification' as const, message: 'Verify the local Codex action in StoryForge before requesting it again.' }
  }
}

export type McpModelSettingsReview = Awaited<ReturnType<typeof previewMcpModelSettings> |
  ReturnType<typeof previewMcpModelConnection> | ReturnType<typeof previewMcpModelMetadata> |
  ReturnType<typeof previewMcpModelConnectionEdit> | ReturnType<typeof previewMcpCodexControl>>
