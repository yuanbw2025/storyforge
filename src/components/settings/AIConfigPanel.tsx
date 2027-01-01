import { getProjectCopy as getSfSettingsCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfModelListMessageState, preserveProjectUiMessage as preserveSfModelListMessage } from '../../i18n/project-message-state'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { invalidateModelCapacityV1 } from '../../lib/ai/model-capacity'
import './ai-connection-settings.css'
import { IS_SHOWCASE } from '../../lib/showcase/policy'
import ShowcaseNotice from '../showcase/ShowcaseNotice'
import CodexConnectionCard from './CodexConnectionCard'
import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { Eye, EyeOff, RefreshCw } from 'lucide-react'
import { hasUnmatchedSessionCredentialV1, useAIConfigStore, type TestResult } from '../../stores/ai-config'
import EmbeddingConfigCard from './EmbeddingConfigCard'
import type { AIConfig, AIProvider } from '../../lib/types'
import { PROVIDER_MODELS } from '../../lib/types'
import { getProviderModelCopy } from '../../i18n/provider-model-copy'
import { allowsSamplingTemperature, getModelRetirement, getModelRetirementPlan, targetsOfficialProvider } from '../../lib/ai/provider-model-lifecycle'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { useDialog } from '../shared/Dialog'
import { fetchOpenAIModels } from '../../lib/ai/model-list'
import { normalizeOpenAIBaseUrl } from '../../lib/ai/openai-endpoint'
import { AI_PROXY_ENDPOINTS, hasLocalProviderProxy } from '../../lib/ai/proxy-endpoints'
import AIConfigPresetSection from './AIConfigPresetSection'
import AITaskRoutingSection from './AITaskRoutingSection'
import AIConnectionTestSection from './AIConnectionTestSection'
import ThemeSelector from './ThemeSelector'
import WorkCoverConnection from './WorkCoverConnection'

export const PROVIDER_OPTIONS: { value: AIProvider; label: string; cors: boolean; hint: string }[] = [
  { value: 'codex', get label() { return getSfSettingsCopy().text("/source_b0d972e1018e01717362d4e4") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_a8a3fe2556a4bc2426ff6d33") } },
  { value: 'deepseek', get label() { return getSfSettingsCopy().text("/source_0648d2111ec0ca3d37d68ea0") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_02af65bfcb16c150efd1ec75") } },
  { value: 'qwen', get label() { return getSfSettingsCopy().text("/source_800ee6802e567789a2491f8c") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_e461d703b66f57e044af9669") } },
  { value: 'doubao', get label() { return getSfSettingsCopy().text("/source_2ded373c7a8ffdfb3e3f35c8") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_d9d819cee1d5c572209b85c0") } },
  { value: 'minimax', get label() { return getSfSettingsCopy().text("/source_b248f2e01881f536176ab4f5") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_130651de6e743c85b1bc9161") } },
  { value: 'glm', get label() { return getSfSettingsCopy().text("/source_3777d3667de2368a491184dc") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_a3c92703aa49ffafd652d450") } },
  { value: 'wenxin', get label() { return getSfSettingsCopy().text("/source_88f70e4ac297bbd7c0dc7c4d") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_f97c0dcb2729b06e4568b2d1") } },
  { value: 'gemini', get label() { return getSfSettingsCopy().text("/source_f6ece80b88d6dfbd2f65dad5") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_d7186280be9553d4883be7c1") } },
  { value: 'poe', get label() { return getSfSettingsCopy().text("/source_6d29958b70b05d738bba4872") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_91ebff43086356e587c5c1f8") } },
  { value: 'openai', label: 'OpenAI', cors: false, get hint() { return getSfSettingsCopy().text("/source_3a5bce1a0499a611ba0bf5c4") } },
  { value: 'kimi', get label() { return getSfSettingsCopy().text("/source_83f10a44727fc9299e50b28c") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_f203427e79ffe207e9a5dd29") } },
  { value: 'claude', get label() { return getSfSettingsCopy().text("/source_0615570f9ea136946c5dc08a") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_f50aee12e8fa585b6a656bfa") } },
  { value: 'nvidia', get label() { return getSfSettingsCopy().text("/source_b839c7d6a5e2269835d90cab") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_ebd4a7a175d3039a9d2485be") } },
  { value: 'modelscope', get label() { return getSfSettingsCopy().text("/source_f947611ab7bda6f3911289b0") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_2132b66406481a331ff69bc2") } },
  { value: 'agnes', get label() { return getSfSettingsCopy().text("/source_048945ffdd45700393876a38") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_8abfef571b9c4596bf1698ee") } },
  { value: 'longcat', get label() { return getSfSettingsCopy().text("/source_dd438e88d4fe4727084cc01c") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_783e4f73652776b26a251150") } },
  { value: 'opencode', get label() { return getSfSettingsCopy().text("/source_4f2a2aab07bed43e6bd51a35") }, cors: false, get hint() { return getSfSettingsCopy().text("/source_0f3287ff8cebc5dc5f639386") } },
  { value: 'xindu', label: 'Xindu', cors: false, get hint() { return getSfSettingsCopy().text('/source_70d2a37c57b154a095d65fd7') } },
  { value: 'ollama', get label() { return getSfSettingsCopy().text("/source_dd4fd9100e18d92fc6f82c80") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_59e3c18441309563006ed10f") } },
  { value: 'custom', get label() { return getSfSettingsCopy().text("/source_a76fea1004d9bf5d92ceba67") }, cors: true, get hint() { return getSfSettingsCopy().text("/source_dd86748bf78fc7f4a4d1f132") } },
]

// Use fixed destinations from the setup hints, never a user-supplied base URL.
const apiKeySites: Partial<Record<AIProvider, string>> = {
  deepseek: 'https://platform.deepseek.com',
  qwen: 'https://dashscope.console.aliyun.com',
  doubao: 'https://console.volcengine.com',
  minimax: 'https://platform.minimaxi.com',
  glm: 'https://open.bigmodel.cn',
  wenxin: 'https://console.bce.baidu.com',
  poe: 'https://poe.com',
  openai: 'https://platform.openai.com',
  kimi: 'https://platform.moonshot.cn',
  claude: 'https://console.anthropic.com',
  modelscope: 'https://modelscope.cn',
  longcat: 'https://longcat.chat',
  xindu: 'https://xindu.xyz',
}

// Explicit internal entry only; do not subscribe to connection logs in normal settings.
const AIConnectionDeveloperTools = import.meta.env.DEV
  ? lazy(() => import('./AIConnectionDeveloperTools'))
  : null

export default function AIConfigPanel({ showDeveloperTools = false }: { showDeveloperTools?: boolean }) {
  return IS_SHOWCASE ? <ShowcaseNotice /> : <AIConfigPanelFull showDeveloperTools={import.meta.env.DEV && showDeveloperTools} />
}

interface ModelListOwner {
  provider: AIProvider
  baseUrl: string
  /** Private component memory only, never a rendered or persisted identity. */
  apiKey: string
}
interface ModelListRequest extends ModelListOwner { generation: number }

function modelListOwner(config: AIConfig): ModelListOwner {
  return { provider: config.provider, baseUrl: normalizeOpenAIBaseUrl(config.baseUrl).baseUrl, apiKey: config.apiKey }
}
function sameModelListOwner(left: ModelListOwner, right: ModelListOwner): boolean {
  return left.provider === right.provider && left.baseUrl === right.baseUrl && left.apiKey === right.apiKey
}

function AIConfigPanelFull({ showDeveloperTools }: { showDeveloperTools: boolean }) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
const sfDisplayProviderOptions = PROVIDER_OPTIONS


  const { config, setConfig, switchProvider, testConnection,
    rememberApiKey, setRememberApiKey,
    presets, taskRoutes, agentContextProfiles, agentTeamBudgetProfile, creativeQualityMode,
    setTaskRoute, setAgentContextProfile, setAgentTeamBudgetProfile, setCreativeQualityMode,
    activePresetId, editingPresetId, saveAsPreset, applyPreset, updatePresetFromCurrent,
    renamePreset, deletePreset } = useAIConfigStore()
  const dialog = useDialog()
  const [showKey, setShowKey] = useState(false)
  const probeGeneration = useRef(0)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<TestResult | null>(null)
  const [savingPreset, setSavingPreset] = useState(false)
  const [presetName, setPresetName] = useState('')
  const [fetchedModels, setFetchedModels] = useState<string[]>([])
  const [refreshingModels, setRefreshingModels] = useState(false)
  const [modelListError, setModelListError] = useSfModelListMessageState('')
  const modelListSession = useRef<{ active: boolean; generation: number; resultOwner: ModelListRequest | null }>({
    active: true, generation: 0, resultOwner: null,
  }).current
  const shownModelListOwner = modelListSession.resultOwner
  const visibleModels = shownModelListOwner && sameModelListOwner(shownModelListOwner, modelListOwner(config))
    ? fetchedModels : []

  const handleSavePreset = () => {
    if (!presetName.trim()) return
    saveAsPreset(presetName.trim())
    setPresetName('')
    setSavingPreset(false)
  }

  const currentProviderInfo = sfDisplayProviderOptions.find((p) => p.value === config.provider)
  const keySite = targetsOfficialProvider(config) ? apiKeySites[config.provider] : undefined
  const canRefreshModels = ['custom', 'ollama', 'nvidia', 'deepseek', 'gemini', 'agnes', 'xindu'].includes(config.provider)
  const modelRetirement = getModelRetirement(config)
  const modelRetirementPlan = getModelRetirementPlan(config)
  const retirementPlanLink = modelRetirementPlan && (
    <a href={modelRetirementPlan.sourceUrl} target="_blank" rel="noreferrer" className="text-text-primary underline">
      <SfProjectMessage3 id="/source_00908f074bddf66ad83829a1" />
    </a>
  )
  const supportsTemperature = allowsSamplingTemperature(config)
  const editingPreset = editingPresetId ? presets.find(p => p.id === editingPresetId) : null

  const handleRefreshModels = async () => {
    if (!modelListSession.active) return
    const current = useAIConfigStore.getState().config
    const request: ModelListRequest = { ...modelListOwner(current), generation: ++modelListSession.generation }
    const isCurrent = () => modelListSession.active && modelListSession.generation === request.generation
      && sameModelListOwner(request, modelListOwner(useAIConfigStore.getState().config))
    setRefreshingModels(true)
    setModelListError('')
    try {
      const normalized = normalizeOpenAIBaseUrl(current.baseUrl)
      if (normalized.changed) setConfig({ baseUrl: normalized.baseUrl })
      invalidateModelCapacityV1(current)
      const models = await fetchOpenAIModels({
        provider: request.provider,
        baseUrl: request.baseUrl,
        apiKey: request.apiKey,
      })
      if (!isCurrent()) return
      modelListSession.resultOwner = request
      setFetchedModels(models)
      if (models.length === 0) setModelListError(new SfFeedbackText("/source_38dfc4d8f6f59f8e1c585f76",'服务返回了空模型列表；仍可手动填写模型名'))
    } catch (error) {
      if (!isCurrent()) return
      modelListSession.resultOwner = null
      setFetchedModels([])
      setModelListError(error instanceof Error ? preserveSfModelListMessage(error,error.message) : new SfFeedbackText("/source_9864fb3ad381f807822ffabc",'刷新模型列表失败'))
    } finally {
      if (isCurrent()) setRefreshingModels(false)
    }
  }

  const handleTest = async () => {
    const generation = ++probeGeneration.current
    setTesting(true)
    setTestResult(null)
    try {
      const result = await testConnection()
      if (probeGeneration.current === generation) setTestResult(result)
    } finally {
      if (probeGeneration.current === generation) setTesting(false)
    }
  }


  const handleRenamePreset = async (id: string, currentName: string) => {
    const name = await dialog.prompt({
      title: renderSfFeedback(new SfFeedbackText("/source_1a9d953472f0167c399b0777",'重命名预设')),
      defaultValue: currentName,
      placeholder: renderSfFeedback(new SfFeedbackText("/source_701f9c5adbabe30b00ac6f9f",'输入新的预设名称')),
    })
    if (name?.trim()) renamePreset(id, name.trim())
  }

  const handleDeletePreset = async (id: string, name: string) => {
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_12e47d532013d64e98504943",`删除预设「${sfFeedbackP0}」？`,{p0:sfFeedbackP0}))(`${(name)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_278c3b3d3804e7898cbbbac8",'此操作不可恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_8b419ccfd7946b7829bd38fb",'删除')),
      tone: 'danger',
    })
    if (ok) deletePreset(id)
  }

  useEffect(() => {
    modelListSession.active = true
    // Observe even A → B → A in one render. A probe also tests a specific
    // model, while the list remains valid when only the selection changes.
    const unsubscribe = useAIConfigStore.subscribe(({ config: next }, { config: previous }) => {
      if (next === previous) return
      const sameService = sameModelListOwner(modelListOwner(previous), modelListOwner(next))
      if (!sameService || next.model !== previous.model) {
        probeGeneration.current += 1
        setTesting(false)
        setTestResult(null)
      }
      if (sameService) return
      modelListSession.generation += 1
      modelListSession.resultOwner = null
      setFetchedModels([])
      setModelListError('')
      setRefreshingModels(false)
    })
    return () => {
      probeGeneration.current += 1
      modelListSession.active = false
      modelListSession.generation += 1
      modelListSession.resultOwner = null
      unsubscribe()
    }
  }, [modelListSession, setModelListError])

  return (
    <div className="ai-config-panel w-full min-w-0">
      <div className="mb-4"><ThemeSelector /></div>

      {/* AI 配置 */}
      <div className="bg-bg-surface border border-border rounded-xl p-5 mb-6">
        <h3 className="text-base font-semibold text-text-primary mb-4"><SfProjectMessage id="/source_97c69065a5dbe6f2ab2b6390" /></h3>
        <p className="text-xs text-text-muted mb-4 rounded-lg border border-border bg-bg-base px-3 py-2">
          <SfProjectMessage id="/source_640789cc59ced8837fe95e25" /></p>

        <AIConfigPresetSection
          presets={presets}
          activePresetId={activePresetId}
          editingPreset={editingPreset ?? null}
          savingPreset={savingPreset}
          presetName={presetName}
          onPresetNameChange={setPresetName}
          onStartSaving={() => setSavingPreset(true)}
          onCancelSaving={() => setSavingPreset(false)}
          onSavePreset={handleSavePreset}
          onApplyPreset={applyPreset}
          onUpdatePreset={updatePresetFromCurrent}
          onRenamePreset={(id, name) => { void handleRenamePreset(id, name) }}
          onDeletePreset={(id, name) => { void handleDeletePreset(id, name) }}
        />

        <WorkCoverConnection />

        <AITaskRoutingSection
          presets={presets}
          routes={taskRoutes}
          contextProfiles={agentContextProfiles}
          teamBudgetProfile={agentTeamBudgetProfile}
          creativeQualityMode={creativeQualityMode}
          onSetRoute={setTaskRoute}
          onSetContextProfile={setAgentContextProfile}
          onSetTeamBudgetProfile={setAgentTeamBudgetProfile}
          onSetCreativeQualityMode={setCreativeQualityMode}
        />

        <div className="ai-connection-settings">
          <div className={`ai-provider-field ${config.provider === 'codex' ? 'ai-connection-wide' : ''}`}>
            <label className="ai-connection-heading block text-sm text-text-secondary mb-1.5"><SfProjectMessage id="/source_663ddbdbe9e4ce68f6c4b34c" /></label>
            <select
              aria-label={sfProjectCopy.text("/source_663ddbdbe9e4ce68f6c4b34c")}
              value={config.provider}
              onChange={(e) => switchProvider(e.target.value as AIProvider)}
              className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent transition-colors"
            >
              {sfDisplayProviderOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}{!opt.cors ? ' ⚠️' : ''}
                </option>
              ))}
            </select>
            {/* 配置提示 */}
            {currentProviderInfo && (
              <p className={`mt-1.5 text-xs ${currentProviderInfo.cors ? 'text-text-muted' : 'text-amber-500'}`}>
                {currentProviderInfo.hint}
              </p>
            )}
          </div>

          {config.provider === 'codex' ? <CodexConnectionCard /> : <>
          <div className="ai-key-field">
            <div className="ai-connection-heading flex-wrap justify-between gap-x-2">
              <label htmlFor="chat-api-key" className="text-sm text-text-secondary"><SfProjectMessage id="/source_23189d55f6973f2ce5325707" /></label>
              {keySite && (
                <a href={keySite} target="_blank" rel="noreferrer" className="text-xs text-accent underline underline-offset-2">
                  <SfProjectMessage id="/source_e9c83a4e8c3851bf0d502581" />
                </a>
              )}
            </div>
            <div className="relative">
              <input
                id="chat-api-key"
                type={showKey ? 'text' : 'password'}
                value={config.apiKey}
                onChange={(e) => setConfig({ apiKey: e.target.value })}
                placeholder={config.provider === 'ollama' ? sfProjectCopy3.text("/source_63b3ef47596ebd04196d562b") : sfProjectCopy3.text("/source_4367c8592899a537f15b8c4c")}
                className="w-full px-3 py-2 pr-10 bg-bg-base border border-border rounded-lg text-text-primary placeholder-text-muted focus:outline-none focus:border-accent transition-colors"
              />
              <button
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-secondary"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {hasUnmatchedSessionCredentialV1('chat') && (
              <p className="mt-2 text-xs text-text-secondary" role="status"><SfProjectMessage id="/source_268d6e03786eee3a46e70798" /></p>
            )}
            <label className="mt-2 flex items-start gap-2 text-xs text-text-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={rememberApiKey}
                onChange={e => setRememberApiKey(e.target.checked)}
                className="mt-0.5 accent-accent"
              />
              <span>
                <SfProjectMessage id="/source_c3fbf92a8f07623a68321433" /></span>
            </label>
          </div>

          <div className="ai-connection-grid">
            <div>
              <label className="ai-connection-heading block text-sm text-text-secondary mb-1.5"><SfProjectMessage id="/source_70589413a3c9793339fcf764" /></label>
              <input
                type="text"
                value={config.baseUrl}
                title={config.baseUrl}
                aria-label={sfProjectCopy.text("/source_70589413a3c9793339fcf764")}
                onChange={(e) => setConfig({ baseUrl: e.target.value })}
                className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-accent transition-colors"
              />
              {['custom', 'ollama'].includes(config.provider) && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setConfig({ provider: 'custom', baseUrl: 'http://localhost:1234/v1', model: 'qwen3-14b' })}
                    className="text-xs px-2 py-1 rounded bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors"
                  >
                    <SfProjectMessage id="/source_6b9727908e373676862e2de6" /></button>
                  <button
                    onClick={() => setConfig({ provider: 'ollama', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b' })}
                    className="text-xs px-2 py-1 rounded bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors"
                  >
                    <SfProjectMessage id="/source_60fa74e27d07b2defbf3848f" /></button>
                </div>
              )}
              {['custom', 'ollama'].includes(config.provider) && (
                <p className="mt-1 text-xs text-text-muted">
                  <SfProjectMessage id="/source_04f262f050418fac666134c5" /></p>
              )}
              {(() => {
                const pm = AI_PROXY_ENDPOINTS[config.provider]
                if (!pm) return null
                const isProxy = config.baseUrl.startsWith('/' + config.provider)
                return (
                  <div className="mt-1.5 flex gap-2">
                    {!isProxy && hasLocalProviderProxy() ? (
                      <button
                        onClick={() => setConfig({ baseUrl: pm.proxy })}
                        className="text-xs px-2 py-1 rounded bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors"
                      >
                        <SfProjectMessage id="/source_9cb2b64d47639c4da6965f0c" /></button>
                    ) : isProxy ? (
                      <button
                        onClick={() => setConfig({ baseUrl: pm.direct })}
                        className="text-xs px-2 py-1 rounded bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-colors"
                      >
                        <SfProjectMessage id="/source_c798b3e0563174aad9d5dd58" /></button>
                    ) : null}
                    {!hasLocalProviderProxy() && (
                      <p className="text-xs text-text-muted">
                        <SfProjectMessage id="/source_a9e0cad3413c4bf0885b2c75" /></p>
                    )}
                  </div>
                )
              })()}
            </div>
            <div>
              <div className="ai-connection-heading mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-sm text-text-secondary"><SfProjectMessage id="/source_c98e118e0a43f078bac8043a" /></label>
                {canRefreshModels && (
                  <button
                    type="button"
                    onClick={() => { void handleRefreshModels() }}
                    disabled={refreshingModels || !config.baseUrl.trim() || (config.provider === 'xindu' && !config.apiKey.trim())}
                    title={sfProjectCopy.text("/source_cbfe3a65c4b8d42ed5512a15")}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-accent hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingModels ? 'animate-spin' : ''}`} />
                    {refreshingModels ? <SfProjectMessage2 id="/source_3af7e5489e61ea512400c4a3" /> : <SfProjectMessage2 id="/source_a76952e53abfc0d97bdf4e59" />}
                  </button>
                )}
              </div>
              {canRefreshModels && visibleModels.length > 0 && (
                <select
                  value={visibleModels.includes(config.model) ? config.model : ''}
                  onChange={(e) => {
                    const model = e.target.value
                    if (model && visibleModels.includes(model) && shownModelListOwner
                      && modelListSession.active && modelListSession.resultOwner === shownModelListOwner
                      && sameModelListOwner(shownModelListOwner, modelListOwner(useAIConfigStore.getState().config))) {
                      setConfig({ model })
                    }
                  }}
                  aria-label={sfProjectCopy.text("/source_46bb784fd1006be5347d2068")}
                  className="mb-1.5 w-full rounded-lg border border-border bg-bg-base px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none"
                >
                  <option value=""><SfProjectMessage id="/source_420db333c0184b05745d40eb" params={{p0: (visibleModels.length)}} /></option>
                  {visibleModels.map(model => <option key={model} value={model} disabled={!!getModelRetirement({ ...config, model })}>{model}</option>)}
                </select>
              )}
              {PROVIDER_MODELS[config.provider] ? (
                <>
                  <select
                    value={config.model}
                    aria-label={sfProjectCopy.text("/source_c98e118e0a43f078bac8043a")}
                    title={config.model}
                    onChange={(e) => setConfig({ model: e.target.value })}
                    className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-accent transition-colors"
                  >
                    <option value=""><SfProjectMessage id="/source_153987833bbf463fa1ed810b" /></option>
                    {config.model && !PROVIDER_MODELS[config.provider].some(model => model.value === config.model) && (
                      <option value={config.model}><SfProjectMessage id="/source_c7f583c856053631e10ba2df" params={{p0: (config.model)}} /></option>
                    )}
                    {PROVIDER_MODELS[config.provider].map((m) => (
                      <option key={m.value} value={m.value} disabled={!!getModelRetirement({ ...config, model: m.value })}>
                        {m.value}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const selected = getProviderModelCopy(config.provider, config.model)
                    return selected?.desc ? (
                      <p className="mt-1 text-xs text-text-muted">{selected.desc}</p>
                    ) : null
                  })()}
                  {/* 自定义模型名：列表里没有的模型可手动输入 */}
                  <input
                    type="text"
                    value={config.model}
                    onChange={(e) => setConfig({ model: e.target.value })}
                    aria-label={sfProjectCopy.text("/source_8643b7f0327f1385a08022ce")}
                    title={config.model}
                    placeholder={sfProjectCopy.text("/source_25a712bd87a1768c84b92dbc")}
                    className="mt-1.5 w-full px-3 py-1.5 bg-bg-base border border-border rounded-lg text-text-primary text-xs focus:outline-none focus:border-accent transition-colors"
                  />
                </>
              ) : (
                <input
                  type="text"
                  value={config.model}
                  onChange={(e) => setConfig({ model: e.target.value })}
                  aria-label={sfProjectCopy.text("/source_8643b7f0327f1385a08022ce")}
                  title={config.model}
                  placeholder={sfProjectCopy.text("/source_8643b7f0327f1385a08022ce")}
                  className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary text-sm focus:outline-none focus:border-accent transition-colors"
                />
              )}
              {modelListError && <p className="mt-1 text-xs text-amber-400">{modelListError}</p>}
              {modelRetirement && (
                <p role="alert" className="mt-2 rounded border border-border bg-bg-elevated p-2 text-xs text-text-secondary"><SfProjectMessage id="/source_40967f51714d6eaeb34b3263" params={{p0: (modelRetirement.retiredOn), p1: (' '), p2: (<a href={modelRetirement.sourceUrl} target="_blank" rel="noreferrer" className="text-text-primary underline"><SfProjectMessage id="/source_00908f074bddf66ad83829a1" /></a>)}} /></p>
              )}
              {modelRetirementPlan && (
                <p role="alert" className="mt-2 rounded border border-border bg-bg-elevated p-2 text-xs text-text-secondary">
                  {modelRetirementPlan.provider === 'openai'
                    ? <SfProjectMessage3 id="/source_4d2708d66b609e19282965cd" params={{
                      p0: modelRetirementPlan.retiresOn,
                      p1: retirementPlanLink,
                    }} />
                    : <SfProjectMessage3 id="/source_d7291c7ceafa89fb9802483b" params={{
                      p0: modelRetirementPlan.stopsNewPurchasesOn,
                      p1: modelRetirementPlan.retiresOn,
                      p2: ' ',
                      p3: retirementPlanLink,
                    }} />}
                </p>
              )}
              {config.provider === 'ollama' && (
                <p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_9069f3c884f2173448a0881c" /></p>
              )}
            </div>
          </div>

          <div className="ai-connection-grid">
            <div>
              <label className="block text-sm text-text-secondary mb-1.5"><SfProjectMessage id="/source_4abeb545a4b047eaf5affb9c" params={{p0: (config.temperature)}} /></label>
              <input
                type="range"
                aria-label={sfProjectCopy2.text("/source_0dc8a3dbb0f1fc3804fa284e")}
                min={0}
                max={2}
                step={0.1}
                disabled={!supportsTemperature}
                value={config.temperature}
                onChange={(e) => setConfig({ temperature: Number(e.target.value) })}
                className="w-full accent-accent"
              />
              {!supportsTemperature && <p className="mt-1 text-xs text-text-secondary"><SfProjectMessage id="/source_df78f27d03dc47959e5368b5" /></p>}
            </div>
            <div>
              <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_373a573a77995065ca29c4f3" /></p>
              <p className="mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_a81edd1ea043987f8e961c2f" /></p>
            </div>
          </div>

          </>}

          {/* 最小连接探活；不代表长输出或批量评测额度。 */}
          <AIConnectionTestSection
            testing={testing}
            result={testResult}
            configReady={isAIConfigReady(config)}
            provider={config.provider}
            isDevelopment={hasLocalProviderProxy()}
            onTest={() => { void handleTest() }}
          />
        </div>
      </div>

      {/* NS-5 · 语义检索(embedding) 配置卡 */}
      <EmbeddingConfigCard />

      {showDeveloperTools && AIConnectionDeveloperTools && (
        <Suspense fallback={null}><AIConnectionDeveloperTools /></Suspense>
      )}

    </div>
  )
}
