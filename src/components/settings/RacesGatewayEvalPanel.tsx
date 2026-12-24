import { useTranslation } from '../../i18n'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { getProviderModelCopy } from '../../i18n/provider-model-copy'
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { Download, LoaderCircle, Play, RefreshCw, RotateCcw } from 'lucide-react'
import { type ChatResult } from '../../lib/ai/client'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { supportsVerifiedJsonObjectResponseV1 } from '../../lib/ai/provider-capabilities'
import { fetchOpenAIModels } from '../../lib/ai/model-list'
import { executeRegisteredAIEntryV1 } from '../../lib/agent/formal-ai-entry'
import { hashCanonicalValue } from '../../lib/agent/run/hash'
import {
  buildRacesGatewayBlindGraderMessagesV1,
  RACES_GATEWAY_BLIND_GRADE_JSON_SCHEMA_V21,
  RACES_GATEWAY_BLIND_GRADER_PROMPT_VERSION_V21,
  RACES_GATEWAY_GRADER_TIMEOUT_MS_V21,
  RacesGatewayBlindGraderFailureV1,
  RACES_GATEWAY_GRADER_PREFLIGHT_INPUT_V3,
} from '../../lib/evals/races-gateway/protocol'
import { parseRacesGatewayBlindGradeCompletionV2, racesGatewayFailureText } from '../../lib/evals/races-gateway/scoring'
import {
  clearRacesGatewayEvalCheckpointV1,
  exportRacesGatewayEvalCheckpointV1,
  loadRacesGatewayEvalCheckpointV1,
  runRacesGatewayEvalV1,
  verifyRacesGatewayEvalCheckpointV1,
} from '../../lib/evals/races-gateway/runner'
import { RACES_GATEWAY_EVAL_FIXTURES_V1 } from '../../lib/evals/races-gateway/fixtures'
import type { RacesGatewayEvalCheckpointV1 } from '../../lib/evals/races-gateway/types'
import { PROVIDER_MODELS, type AIConfigPreset } from '../../lib/types'
import { resolveAIConfigPresetV1, useAIConfigStore } from '../../stores/ai-config'
import { useDialog } from '../shared/Dialog'

function rate(value: number): string {
  return `${(value * 100).toFixed(1)}%`
}

function downloadJson(raw: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function defaultPresetId(presets: AIConfigPreset[], pattern: RegExp, exclude?: string): string {
  return presets.find(item => item.id !== exclude && pattern.test(`${item.name} ${item.config.model}`))?.id
    ?? presets.find(item => item.id !== exclude)?.id
    ?? ''
}

export default function RacesGatewayEvalPanel() {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const currentConfig = useAIConfigStore(state => state.config)
  const presets = useAIConfigStore(state => state.presets)
  const dialog = useDialog()
  const [checkpoint, setCheckpoint] = useState<RacesGatewayEvalCheckpointV1 | null>(null)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const [generatorPresetId, setGeneratorPresetId] = useState('')
  const [graderPresetId, setGraderPresetId] = useState('')
  const [graderModel, setGraderModel] = useState('')
  const [liveGraderModels, setLiveGraderModels] = useState<string[]>([])
  const [discoveringModels, setDiscoveringModels] = useState(false)

  useEffect(() => {
    if (checkpoint) return
    setGeneratorPresetId(current => current || defaultPresetId(
      presets,
      /agnes-2\.5-flash|agnes.*2\.5/i,
    ))
    setGraderPresetId(current => current || defaultPresetId(
      presets,
      /deepseek-v4(?:-flash)?|deepseek.*v4/i,
      generatorPresetId,
    ))
  }, [checkpoint, generatorPresetId, presets])

  useEffect(() => {
    if (!checkpoint) return
    setGeneratorPresetId(presets.find(item => (
      item.config.provider === checkpoint.modelIdentity.provider
      && item.config.model === checkpoint.modelIdentity.model
    ))?.id ?? '')
    setGraderPresetId(presets.find(item => (
      item.config.provider === checkpoint.graderIdentity.provider
      && item.config.model === checkpoint.graderIdentity.model
    ))?.id ?? '')
    setGraderModel(checkpoint.graderIdentity.model)
  }, [checkpoint, presets])

  const generatorPreset = presets.find(item => item.id === generatorPresetId) ?? null
  const graderPreset = presets.find(item => item.id === graderPresetId) ?? null
  const generatorConfig = useMemo(() => (
    generatorPreset ? resolveAIConfigPresetV1(generatorPreset, currentConfig) : null
  ), [currentConfig, generatorPreset])
  const graderPresetConfig = useMemo(() => (
    graderPreset ? resolveAIConfigPresetV1(graderPreset, currentConfig) : null
  ), [currentConfig, graderPreset])
  const graderOptions = useMemo(() => {
    if (!graderPresetConfig) return []
    const options = (PROVIDER_MODELS[graderPresetConfig.provider] ?? []).map((option, index) => ({
      ...option, ...getProviderModelCopy(graderPresetConfig.provider, option.value, index),
    }))
    const seen = new Set(options.map(option => option.value))
    for (const model of liveGraderModels) {
      if (!seen.has(model)) options.push({ value: model, label: model, desc: sfProjectCopy.text('/source_1cc6c6c8ff7224b3cb52dd0b') })
    }
    return options
  }, [graderPresetConfig, liveGraderModels, sfProjectCopy])
  const graderConfig = useMemo(() => graderPresetConfig ? ({
    ...graderPresetConfig,
    model: graderModel || graderPresetConfig.model,
  }) : null, [graderModel, graderPresetConfig])

  useEffect(() => {
    if (checkpoint) {
      setGraderModel(checkpoint.graderIdentity.model)
      return
    }
    setGraderModel(graderPresetConfig?.model ?? '')
    setLiveGraderModels([])
  }, [checkpoint, graderPresetConfig])

  useEffect(() => {
    const stored = loadRacesGatewayEvalCheckpointV1()
    if (!stored) return
    void verifyRacesGatewayEvalCheckpointV1(stored).then(valid => {
      if (!valid) {
        setError(new SfProjectCopyText("/source_2c74044428bfa07ead074192", 'RACE-6 checkpoint 验签失败；请先导出浏览器存储后清除。'))
        return
      }
      setCheckpoint(stored)
      setProgress(`${stored.nextIndex}/100`)
    })
  }, [setError, setProgress])

  const refreshGraderModels = async () => {
    setDiscoveringModels(true)
    setError('')
    try {
      if (!graderConfig || !isAIConfigReady(graderConfig)) throw new SfProjectCopyError("/source_8b89c1144f448b53dd733a7d", '请先选择包含可用 API Key 的 grader 预设')
      const models = await fetchOpenAIModels({
        provider: graderConfig.provider,
        baseUrl: graderConfig.baseUrl,
        apiKey: graderConfig.apiKey,
        timeoutMs: 30_000,
      })
      if (!models.length) throw new SfProjectCopyError("/source_835372c80d4ba78fedb37127", '模型服务返回了空目录')
      setLiveGraderModels(models)
    } catch (value) {
      setError(preserveSfProjectMessage(value, value instanceof Error ? value.message : String(value)))
    } finally {
      setDiscoveringModels(false)
    }
  }

  const run = async () => {
    setRunning(true)
    setError('')
    try {
      if (!generatorConfig || !graderConfig
        || !isAIConfigReady(generatorConfig) || !isAIConfigReady(graderConfig)) {
        throw new SfProjectCopyError("/source_ecd514db3edecf7df592746c", 'RACE-6 generator 或 grader 缺少可用 API Key、Base URL 或模型')
      }
      if (generatorConfig.provider === graderConfig.provider) {
        throw new SfProjectCopyError("/source_25e56cf9910306f3fd6e486b", 'RACE-6 V21 generator 与盲评 grader 必须使用不同提供商预设')
      }
      if (checkpoint?.status === 'completed') {
        throw new SfProjectCopyError("/source_4fb5c6e7c2e84439b2a3215f", '当前 RACE-6 冻结运行已经完成；如需新运行，请先导出后清除。')
      }
      const grade = async (input: { title: string; seedText: string; candidateText: string }) => {
          const messages = buildRacesGatewayBlindGraderMessagesV1(input)
          const result: ChatResult = {}
          const controller = new AbortController()
          const timeout = setTimeout(() => controller.abort(), RACES_GATEWAY_GRADER_TIMEOUT_MS_V21)
          const startedAt = performance.now()
          try {
            const output = await executeRegisteredAIEntryV1(
              'eval.races-gateway.grader',
              messages,
              { ...graderConfig, temperature: 0, maxTokens: 4_096 },
              { category: 'eval.race6.blind-grader', contextOverflowPolicy: 'reject' },
              controller.signal,
              result,
              graderConfig.provider === 'nvidia'
                ? {
                    jsonSchema: {
                      name: 'races_gateway_blind_grade_v21',
                      schema: RACES_GATEWAY_BLIND_GRADE_JSON_SCHEMA_V21,
                      strict: true,
                    },
                  }
                : supportsVerifiedJsonObjectResponseV1(graderConfig.provider)
                  ? { responseFormat: 'json_object' }
                  : undefined,
            )
            const evidence = {
                provider: graderConfig.provider,
                model: graderConfig.model,
                promptVersion: RACES_GATEWAY_BLIND_GRADER_PROMPT_VERSION_V21,
                inputHash: await hashCanonicalValue(messages),
                outputHash: await hashCanonicalValue(output),
                inputTokens: result.usage?.inputTokens ?? null,
                outputTokens: result.usage?.outputTokens ?? null,
                finishReason: result.finishReason ?? null,
                durationMs: Math.max(1, Math.round(performance.now() - startedAt)),
            }
            try {
              return { grade: parseRacesGatewayBlindGradeCompletionV2(output, result.finishReason), evidence }
            } catch (value) {
              throw new RacesGatewayBlindGraderFailureV1({
                ...evidence,
                rawOutput: output,
                parseError: value instanceof Error ? value.message : String(value),
              })
            }
          } catch (value) {
            if (controller.signal.aborted) {
              throw ((sfErrorP0) => new SfProjectCopyError("/source_59e48710b5c3d4370e8609aa", `RACE-6 grader 超过 ${sfErrorP0} 秒未完成严格 JSON`, {p0: sfErrorP0}))(`${(RACES_GATEWAY_GRADER_TIMEOUT_MS_V21 / 1_000)}`)
            }
            throw value
          } finally {
            clearTimeout(timeout)
          }
      }
      let graderPreflight = checkpoint?.graderPreflight
      if (!graderPreflight) {
        setProgress(new SfProjectCopyText('/source_f50fcb14b582bdcd75caf257', 'grader schema preflight'))
        graderPreflight = (await grade(RACES_GATEWAY_GRADER_PREFLIGHT_INPUT_V3)).evidence
      }
      const next = await runRacesGatewayEvalV1({
        modelIdentity: { provider: generatorConfig.provider, model: generatorConfig.model },
        generatorConfig,
        graderIdentity: {
          provider: graderConfig.provider,
          model: graderConfig.model,
          promptVersion: RACES_GATEWAY_BLIND_GRADER_PROMPT_VERSION_V21,
        },
        graderPreflight,
        resumeFrom: checkpoint,
        grade,
        onProgress: update => {
          setCheckpoint(update.checkpoint)
          setProgress(`${update.completed}/${update.total} · ${update.fixture.id}`)
        },
      })
      setCheckpoint(next)
      setProgress(`${next.nextIndex}/100`)
    } catch (value) {
      setError(preserveSfProjectMessage(value, value instanceof Error ? value.message : String(value)))
      const stored = loadRacesGatewayEvalCheckpointV1()
      if (stored && await verifyRacesGatewayEvalCheckpointV1(stored)) setCheckpoint(stored)
    } finally {
      setRunning(false)
    }
  }

  const clear = async () => {
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_e3957748c74aa5a151cbefa9",'清除 RACE-6 评测？')),
      message: renderSfFeedback(new SfFeedbackText("/source_8866f02ac4f898e1225a5fe7",'这会清除本次运行的本机 checkpoint 和隔离项目。请先导出需要保留的证据。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_06e9035c61992a2c174b6146",'清除评测')),
      cancelText: renderSfFeedback(new SfFeedbackText("/source_215e853d69bb5f2b982b1335",'取消')),
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      await clearRacesGatewayEvalCheckpointV1(checkpoint?.workspaceOwnerId)
      setCheckpoint(null)
      setProgress('')
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const score = checkpoint?.score
  const anchorMisses = checkpoint?.results.filter(result => (
    result.expectedAnchorInOutcome === false
  )) ?? []
  return (
    <section data-testid="race6-eval-panel" className="border-t border-border pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_e714987a8927c6412e8d2492" /></h4>
          <p className="mt-1 text-[10px] text-text-muted">
            <SfProjectMessage id="/source_87abe1905c5fa096834d395c" /></p>
        </div>
        <div className="flex items-center gap-1">
          {checkpoint && (
            <button
              type="button"
              title={sfProjectCopy.text("/source_d271d164665aebf4ddfb751b")}
              aria-label={sfProjectCopy.text("/source_85296a2dea28de8b650f36bc")}
              onClick={() => downloadJson(
                exportRacesGatewayEvalCheckpointV1(checkpoint),
                `race6-${checkpoint.checkpointHash.slice(0, 12)}.json`,
              )}
              className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
          {checkpoint && !running && (
            <button
              type="button"
              title={sfProjectCopy.text("/source_8cb354d707f20bfbb024960b")}
              aria-label={sfProjectCopy.text("/source_ceef6b5f10229aa51b944129")}
              onClick={() => { void clear() }}
              className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-error"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => { void run() }}
            disabled={running || checkpoint?.status === 'completed'
              || !generatorConfig || !graderConfig
              || !isAIConfigReady(generatorConfig) || !isAIConfigReady(graderConfig)}
            className="inline-flex items-center gap-1.5 rounded-md bg-violet-500/10 px-2.5 py-1.5 text-xs text-violet-400 hover:bg-violet-500/20 disabled:opacity-40"
          >
            {running ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {running ? progress || <SfProjectMessage2 id="/source_33439d263173fae0bfc5d54c" /> : checkpoint ? <SfProjectMessage2 id="/source_364217c37b7ac7ac1757e8bc" params={{p0: (`${(checkpoint.nextIndex)}`)}} /> : <SfProjectMessage2 id="/source_0df978895e85d2f1955d022a" />}
          </button>
        </div>
      </div>
      {checkpoint && (
        <div className="mt-3 text-[11px] text-text-secondary">
          <p><SfProjectMessage id="/source_d3eecee88ac6358122a2ceb8" params={{p0: (checkpoint.modelIdentity.provider), p1: (checkpoint.modelIdentity.model), p2: (' '), p3: (checkpoint.graderIdentity.provider), p4: (checkpoint.graderIdentity.model), p5: (' '), p6: (checkpoint.status), p7: (checkpoint.nextIndex), p8: (' '), p9: (checkpoint.attemptFailures.length)}} /></p>
          <p className="mt-1 break-all font-mono text-[10px] text-text-muted"><SfProjectMessage id="/source_4dd6271a76fa23ce373b6b04" params={{p0: (checkpoint.checkpointHash)}} /></p>
          {checkpoint.attemptFailures.length > 0 && (() => {
            const latest = checkpoint.attemptFailures[checkpoint.attemptFailures.length - 1]
            const structured = latest.result.structuredFailureEvidence
            const rawAttempts = structured?.attempts ?? []
            const graderRaw = latest.result.gradeFailureEvidence?.rawOutput ?? ''
            return (
              <div className="mt-1 text-[10px] text-text-muted">
                <p data-testid="race6-latest-failure"><SfProjectMessage id="/source_0ad5a4e91204826655187029" params={{p0: (latest.fixtureId), p1: (latest.result.failureStage ?? 'unknown'), p2: (' '), p3: (latest.result.failureEvidence?.failureClass ?? 'unclassified'), p4: (latest.result.gradeFailureEvidence?.parseError
                    ? ` · ${latest.result.gradeFailureEvidence.parseError}`
                    : '')}} /></p>
                {(rawAttempts.length > 0 || graderRaw) && (
                  <details data-testid="race6-latest-failure-evidence" className="mt-1">
                    <summary className="cursor-pointer text-violet-400"><SfProjectMessage id="/source_8470a220abeeb71d50501be8" /></summary>
                    <div className="mt-1 space-y-2 rounded border border-border bg-bg-elevated p-2">
                      {rawAttempts.map(attempt => (
                        <div key={attempt.callIndex}>
                          <p><SfProjectMessage id="/source_55362f1af8fc37264f223f59" params={{p0: (attempt.callIndex), p1: (attempt.purpose), p2: (attempt.evidence.status), p3: (' '), p4: (attempt.evidence.issues.map(issue => `${issue.code}: ${issue.message}`).join('；'))}} /></p>
                          <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all font-mono text-[9px]">
                            {attempt.evidence.originalText.slice(0, 4_000)}
                          </pre>
                        </div>
                      ))}
                      {graderRaw && (
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all font-mono text-[9px]">
                          {graderRaw.slice(0, 4_000)}
                        </pre>
                      )}
                    </div>
                  </details>
                )}
              </div>
            )
          })()}
        </div>
      )}
      {!checkpoint && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_85cbc4731992835aeeb20833" params={{p0: (<select
              data-testid="race6-generator-preset"
              aria-label={sfProjectCopy.text("/source_2e9202878c25429911d9466f")}
              value={generatorPresetId}
              onChange={event => setGeneratorPresetId(event.target.value)}
              disabled={running}
              className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary"
            >
              <option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>
              {presets.map(item => (
                <option key={item.id} value={item.id}>{item.name} · {item.config.model}</option>
              ))}
            </select>)}} /></label>
          <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_695d2244154f4e9588c6d044" params={{p0: (<select
              data-testid="race6-grader-preset"
              aria-label={sfProjectCopy.text("/source_299b8bf6bcb57bf803ba0f8c")}
              value={graderPresetId}
              onChange={event => setGraderPresetId(event.target.value)}
              disabled={running}
              className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary"
            >
              <option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>
              {presets.map(item => (
                <option key={item.id} value={item.id}>{item.name} · {item.config.model}</option>
              ))}
            </select>)}} /></label>
          {graderConfig && graderOptions.length > 0 && (
            <label className="text-[10px] text-text-muted sm:col-span-2">
              <span className="flex items-center justify-between gap-2"><SfProjectMessage id="/source_27cf775ad90c9773d9b8d2e9" params={{p0: (<button
                  type="button"
                  onClick={() => { void refreshGraderModels() }}
                  disabled={running || discoveringModels || !isAIConfigReady(graderConfig)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] text-violet-400 hover:bg-violet-500/10 disabled:opacity-40"
                >
                  <RefreshCw className={`h-3 w-3 ${discoveringModels ? 'animate-spin' : ''}`} />
                  {discoveringModels ? <SfProjectMessage2 id="/source_3af7e5489e61ea512400c4a3" /> : <SfProjectMessage2 id="/source_ad289e01debc7038545d0210" />}
                </button>)}} /></span>
              <select
                aria-label={sfProjectCopy.text("/source_a2f063773f3d713da7932b89")}
                value={graderModel || graderConfig.model}
                onChange={event => setGraderModel(event.target.value)}
                disabled={running}
                className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary"
              >
                {graderOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              {liveGraderModels.length > 0 && (
                <span className="mt-1 block text-[10px] text-text-muted"><SfProjectMessage id="/source_56cac59252596fe91ec50298" params={{p0: (liveGraderModels.length)}} /></span>
              )}
            </label>
          )}
        </div>
      )}
      {score && (
        <div data-testid="race6-eval-score" className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-text-secondary sm:grid-cols-3">
          <span><SfProjectMessage id="/source_b58cfbe295c105a4e915cd47" params={{p0: (rate(score.emptyPlaceholderRate))}} /></span>
          <span><SfProjectMessage id="/source_deeb4d83c86d7ed15cd55b1a" params={{p0: (rate(score.emptyTitleOveranchorRate))}} /></span>
          <span><SfProjectMessage id="/source_f3e662115b436cbc4be86d46" params={{p0: (rate(score.emptyConcreteRate))}} /></span>
          <span><SfProjectMessage id="/source_889d5d05655e35a39b37a4db" params={{p0: (rate(score.partialConstraintRate))}} /></span>
          <span><SfProjectMessage id="/source_db8cb53ff574f20455eda4ae" params={{p0: (rate(score.partialNewInformationRate))}} /></span>
          <span><SfProjectMessage id="/source_ff15de40757ea0c7541bccec" params={{p0: (rate(score.lateRecallAt20))}} /></span>
          <span><SfProjectMessage id="/source_54dd72eecdf40d6d82305aca" params={{p0: (rate(score.lateOutcomeUseRate))}} /></span>
          <span><SfProjectMessage id="/source_6b23410f25d5166e5ecddc21" params={{p0: (rate(score.pinnedDeliveryRate))}} /></span>
          <span><SfProjectMessage id="/source_1ac8b34b292a56169bc0ff97" params={{p0: (rate(score.pinnedOutcomeRetentionRate))}} /></span>
          <span><SfProjectMessage id="/source_cc682f57dca7d4641f730c5d" params={{p0: (rate(score.scopeLeakRate))}} /></span>
          <span><SfProjectMessage id="/source_ad6d79c64d7479504ecf1a7c" params={{p0: (rate(score.casBlockRate))}} /></span>
          <span><SfProjectMessage id="/source_93514f082a21e0ad04156d05" params={{p0: (score.providerAttemptFailureCount)}} /></span>
          <span><SfProjectMessage id="/source_9ddf4178e8a8c4accb4026e5" params={{p0: (score.graderAttemptFailureCount)}} /></span>
          <span><SfProjectMessage id="/source_85ad5a1ae70cf3c941b2c66c" params={{p0: (score.nonProviderAttemptFailureCount)}} /></span>
          <span className={score.passed ? 'text-success' : 'text-error'}>
            {score.passed ? <SfProjectMessage2 id="/source_4d80bee15797fb15f0e60db7" /> : <SfProjectMessage2 id="/source_7f0144d2de12ffc11833f246" params={{p0: (`${(score.failures.map(failure => racesGatewayFailureText(lang, failure)).join(lang === 'zh-CN' ? '、' : ', '))}`)}} />}
          </span>
        </div>
      )}
      {anchorMisses.length > 0 && (
        <details data-testid="race6-anchor-misses" className="mt-2 text-[10px] text-text-muted">
          <summary className="cursor-pointer text-violet-400"><SfProjectMessage id="/source_780591737065d73c7dee9b9d" params={{p0: (anchorMisses.length)}} /></summary>
          <div className="mt-1 space-y-2 rounded border border-border bg-bg-elevated p-2">
            {anchorMisses.slice(0, 10).map(result => {
              const fixture = RACES_GATEWAY_EVAL_FIXTURES_V1.find(item => item.id === result.fixtureId)
              return (
                <div key={result.fixtureId}>
                  <p><SfProjectMessage id="/source_bdb3b52c4761c4caa0f15197" params={{p0: (result.fixtureId), p1: (fixture?.expectedAnchor ?? getSfHelperCopy().text("/source_2a8699b2e007a15725fa5e64"))}} /></p>
                  <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-[9px]">
                    {result.candidateText.slice(0, 2_000)}
                  </pre>
                </div>
              )
            })}
          </div>
        </details>
      )}
      {error && <p data-testid="race6-eval-error" className="mt-2 break-words text-[11px] text-error">{error}</p>}
    </section>
  )
}
