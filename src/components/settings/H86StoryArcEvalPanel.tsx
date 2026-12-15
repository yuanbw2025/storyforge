import { getProjectCopy as getSfDialogCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardCopy, Download, FileJson, LoaderCircle, Play, RotateCcw, Upload } from 'lucide-react'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import {
  H86_GENERATOR_PAIR_VERSION_V1,
  H86_VERIFIER_PROMPT_VERSION_V1,
  clearH86CheckpointV1,
  exportH86CheckpointV1,
  importH86CheckpointV1,
  loadH86CheckpointV1,
  persistH86CheckpointV1,
  runH86StoryArcMainPathEvalV1,
  type H86CheckpointV1,
} from '../../lib/evals/agent-harness/story-arc-main-path'
import {
  cleanupStrandedH86WorkspacesV1,
  createH86BrowserRunDependenciesV1,
} from '../../lib/evals/agent-harness/story-arc-main-path-browser'
import { clearH86HumanReviewV1 } from '../../lib/evals/agent-harness/story-arc-human-review'
import type { AIConfigPreset } from '../../lib/types'
import { APP_BUILD_ID } from '../../lib/version'
import {
  resolveAIConfigPresetV1,
  useAIConfigStore,
} from '../../stores/ai-config'
import { useDialog } from '../shared/Dialog'
import H86HumanReviewPanel from './H86HumanReviewPanel'

function downloadJson(raw: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function attemptedSteps(checkpoint: H86CheckpointV1 | null): number {
  if (!checkpoint) return 0
  return checkpoint.cases.reduce((sum, item) => sum + Object.values(item.variants).reduce(
    (caseSum, state) => caseSum
      + Number(state.generationAttempts.length > 0)
      + Number(state.verificationAttempts.length > 0),
    0,
  ), 0)
}

function successfulSteps(checkpoint: H86CheckpointV1 | null): number {
  if (!checkpoint) return 0
  return checkpoint.cases.reduce((sum, item) => sum + Object.values(item.variants).reduce(
    (caseSum, state) => {
      const generation = state.generationAttempts[state.generationAttempts.length - 1]
      const verification = state.verificationAttempts[state.verificationAttempts.length - 1]
      return caseSum + Number(generation?.status === 'succeeded') + Number(verification?.status === 'succeeded')
    },
    0,
  ), 0)
}

function defaultPresetId(presets: AIConfigPreset[], pattern: RegExp, exclude?: string): string {
  return presets.find(item => item.id !== exclude && pattern.test(`${item.name} ${item.config.model}`))?.id
    ?? presets.find(item => item.id !== exclude)?.id
    ?? ''
}

export default function H86StoryArcEvalPanel() {
  const sfProjectCopy = useSfProjectCopy()

  const currentConfig = useAIConfigStore(state => state.config)
  const presets = useAIConfigStore(state => state.presets)
  const dialog = useDialog()
  const [generatorPresetId, setGeneratorPresetId] = useState('')
  const [verifierPresetId, setVerifierPresetId] = useState('')
  const [checkpoint, setCheckpoint] = useState<H86CheckpointV1 | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [copied, setCopied] = useState(false)
  const [exportDraft, setExportDraft] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setGeneratorPresetId(current => current || defaultPresetId(presets, /agnes-2\.5-flash|agnes.*2\.5/i))
    setVerifierPresetId(current => current || defaultPresetId(presets, /deepseek-v4-pro-260425|deepseek.*v4.*pro/i))
  }, [presets])

  useEffect(() => {
    let active = true
    void loadH86CheckpointV1().then(value => {
      if (active) setCheckpoint(value)
    }).catch(cause => {
      if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    })
    return () => { active = false }
  }, [setError])

  const generatorPreset = presets.find(item => item.id === generatorPresetId) ?? null
  const verifierPreset = presets.find(item => item.id === verifierPresetId) ?? null
  const generatorConfig = useMemo(() => (
    generatorPreset ? resolveAIConfigPresetV1(generatorPreset, currentConfig) : null
  ), [currentConfig, generatorPreset])
  const verifierConfig = useMemo(() => (
    verifierPreset ? resolveAIConfigPresetV1(verifierPreset, currentConfig) : null
  ), [currentConfig, verifierPreset])
  const frozenIdentity = checkpoint
    ? `${checkpoint.generator.provider}/${checkpoint.generator.model} → ${checkpoint.verifier.provider}/${checkpoint.verifier.model}`
    : null

  const run = async () => {
    setRunning(true)
    setError('')
    setCopied(false)
    try {
      if (!generatorConfig || !verifierConfig) throw new SfProjectCopyError("/source_53f6d2eaaa7912473efd4db1", '请先选择 generator 与独立 verifier 预设')
      if (!isAIConfigReady(generatorConfig) || !isAIConfigReady(verifierConfig)) {
        throw new SfProjectCopyError("/source_fe4c983d8c91f0284a2c554e", '所选预设缺少可用 API Key、Base URL 或模型')
      }
      if (generatorConfig.provider === verifierConfig.provider && generatorConfig.model === verifierConfig.model) {
        throw new SfProjectCopyError("/source_20eab1274d715b0f925b23ab", 'generator 与 verifier 必须使用不同 provider/model 身份')
      }
      if (checkpoint && (
        checkpoint.generator.provider !== generatorConfig.provider
        || checkpoint.generator.model !== generatorConfig.model
        || checkpoint.verifier.provider !== verifierConfig.provider
        || checkpoint.verifier.model !== verifierConfig.model
      )) throw ((sfErrorP0) => new SfProjectCopyError("/source_166f88613cc54ea19eb323d3", `请切回 checkpoint 冻结身份再继续：${sfErrorP0}`, {p0: sfErrorP0}))(`${(frozenIdentity)}`)
      const runId = checkpoint?.runId ?? `h86-story-arc-${crypto.randomUUID()}`
      await cleanupStrandedH86WorkspacesV1(runId)
      const next = await runH86StoryArcMainPathEvalV1({
        runId,
        codeRevision: checkpoint?.codeRevision ?? APP_BUILD_ID,
        generator: checkpoint?.generator ?? {
          provider: generatorConfig.provider,
          model: generatorConfig.model,
          promptVersion: H86_GENERATOR_PAIR_VERSION_V1,
        },
        verifier: checkpoint?.verifier ?? {
          provider: verifierConfig.provider,
          model: verifierConfig.model,
          promptVersion: H86_VERIFIER_PROMPT_VERSION_V1,
        },
        dependencies: createH86BrowserRunDependenciesV1({ generatorConfig, verifierConfig }),
        ...(checkpoint ? { resumeFrom: checkpoint, retryFailed: true } : {}),
        onCheckpoint: async value => {
          await persistH86CheckpointV1(value)
          setCheckpoint(value)
        },
      })
      setCheckpoint(next)
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setRunning(false)
    }
  }

  const reset = async () => {
    if (!checkpoint) return
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_4a88f724b39a596c89ec0bfc",'清除 H86 checkpoint？')),
      message: renderSfFeedback(new SfFeedbackText("/source_46ef4ab054e0bbfb10466e5a",'请先导出需要保留的真实调用证据。清除后不能恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_f3de6398b1c81c67417e9b78",'清除')),
      cancelText: getSfDialogCopy().text('/source_7bc9a1cfca9100cb8ca36374'),
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      await clearH86CheckpointV1(checkpoint.runId)
      clearH86HumanReviewV1(checkpoint.checkpointHash)
      setCheckpoint(null)
      setExportDraft('')
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const exportCheckpoint = async (mode: 'download' | 'copy' | 'readonly') => {
    if (!checkpoint) return
    try {
      const raw = await exportH86CheckpointV1(checkpoint)
      if (mode === 'download') {
        downloadJson(raw, `storyforge-h86-story-arc-${checkpoint.status}-${Date.now()}.json`)
      } else if (mode === 'copy') {
        await navigator.clipboard.writeText(raw)
        setCopied(true)
      } else {
        setExportDraft(raw)
      }
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const importFile = async (file: File) => {
    try {
      const imported = await importH86CheckpointV1(await file.text())
      await persistH86CheckpointV1(imported)
      setCheckpoint(imported)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const aggregate = checkpoint?.aggregate
  const gate = checkpoint?.machineGate
  const canRun = !running && generatorConfig != null && verifierConfig != null

  return (
    <section data-testid="h86-story-arc-eval" className="border-t border-border pt-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_50221ed698eb125a135ba12d" /></h4>
          <p className="mt-1 text-[10px] text-text-muted">
            <SfProjectMessage id="/source_263ad087a4391ad082c44718" /></p>
        </div>
        <button
          type="button"
          data-testid="h86-run"
          onClick={() => { void run() }}
          disabled={!canRun}
          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-40"
        >
          {running ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          {running ? <SfProjectMessage2 id="/source_6ac8ee9a7f56b341799dc39a" params={{p0: (`${(attemptedSteps(checkpoint))}`)}} /> : checkpoint && checkpoint.status !== 'completed' ? <SfProjectMessage5 id="/source_8e906f4df5a94351333b7896" /> : <SfProjectMessage3 id="/source_7e53d4a24dc50b6e1c85001f" />}
        </button>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_85cbc4731992835aeeb20833" params={{p0: (<select
            data-testid="h86-generator-preset"
            value={generatorPresetId}
            disabled={running || checkpoint != null}
            onChange={event => setGeneratorPresetId(event.target.value)}
            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
          >
            <option value=""><SfProjectMessage4 id="/source_fee1e44469747a3414d3adcc" /></option>
            {presets.map(item => <option key={item.id} value={item.id}>{item.name} · {item.config.model}</option>)}
          </select>)}} /></label>
        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_20cf48f3dcab0c51e958a603" params={{p0: (<select
            data-testid="h86-verifier-preset"
            value={verifierPresetId}
            disabled={running || checkpoint != null}
            onChange={event => setVerifierPresetId(event.target.value)}
            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
          >
            <option value=""><SfProjectMessage4 id="/source_fee1e44469747a3414d3adcc" /></option>
            {presets.map(item => <option key={item.id} value={item.id}>{item.name} · {item.config.model}</option>)}
          </select>)}} /></label>
      </div>

      {checkpoint && (
        <div className="mt-3 rounded-md border border-border bg-bg-base p-2 text-[11px] text-text-secondary">
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <span><SfProjectMessage id="/source_65424fa3a7734e99be3cf822" params={{p0: (checkpoint.status)}} /></span>
            <span><SfProjectMessage id="/source_6ac8ee9a7f56b341799dc39a" params={{p0: (attemptedSteps(checkpoint))}} /></span>
            <span><SfProjectMessage id="/source_7c744e8c4427e164e08ed607" params={{p0: (successfulSteps(checkpoint))}} /></span>
            <span>{frozenIdentity}</span>
          </div>
          {aggregate && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-text-muted">
                  <tr><th><SfProjectMessage id="/source_6f949ac3522d3ba50b67045b" /></th><th><SfProjectMessage3 id="/source_9a9fe1df2ddbe9fc886114cc" /></th><th><SfProjectMessage3 id="/source_932ec54e1387791214fa40a8" /></th><th><SfProjectMessage id="/source_becb5df9dbcbfe121f736487" /></th><th><SfProjectMessage id="/source_f771f4d32eee4ed24b0532b7" /></th><th><SfProjectMessage4 id="/source_2105a3f232c9d1c6552af305" /></th><th><SfProjectMessage id="/source_639de58eb608d490b08f1e7e" /></th></tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border/50">
                    <td><SfProjectMessage id="/source_5232efda5d85f50a08958db7" /></td>
                    <td>{(aggregate.baselineDirect.completionRate * 100).toFixed(0)}%</td>
                    <td>{(aggregate.baselineDirect.requiredFactCoverage * 100).toFixed(1)}%</td>
                    <td>{(aggregate.baselineDirect.semanticScore * 100).toFixed(1)}%</td>
                    <td><SfProjectMessage id="/source_4ac6f84c7be8cfb65dc92849" params={{p0: ((aggregate.baselineDirect.p95LatencyMs / 1_000).toFixed(1))}} /></td>
                    <td>{aggregate.baselineDirect.inputTokens + aggregate.baselineDirect.outputTokens}</td>
                    <td>${aggregate.baselineDirect.costUsd.toFixed(4)}</td>
                  </tr>
                  <tr className="border-t border-border/50">
                    <td>Agent/Harness</td>
                    <td>{(aggregate.agentHarness.completionRate * 100).toFixed(0)}%</td>
                    <td>{(aggregate.agentHarness.requiredFactCoverage * 100).toFixed(1)}%</td>
                    <td>{(aggregate.agentHarness.semanticScore * 100).toFixed(1)}%</td>
                    <td><SfProjectMessage id="/source_4ac6f84c7be8cfb65dc92849" params={{p0: ((aggregate.agentHarness.p95LatencyMs / 1_000).toFixed(1))}} /></td>
                    <td>{aggregate.agentHarness.inputTokens + aggregate.agentHarness.outputTokens}</td>
                    <td>${aggregate.agentHarness.costUsd.toFixed(4)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {gate && (
            <p data-testid="h86-machine-gate" className={`mt-2 ${gate.passed ? 'text-success' : 'text-error'}`}><SfProjectMessage id="/source_d0cb8ef4a0ca6d99eaf9636b" params={{p0: (gate.passed ? 'PASS' : `FAIL · ${gate.failures.join(', ')}`), p1: (' ')}} /></p>
          )}
          <p className="mt-2 break-all font-mono text-[10px] text-text-muted"><SfProjectMessage id="/source_4dd6271a76fa23ce373b6b04" params={{p0: (checkpoint.checkpointHash)}} /></p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => { void exportCheckpoint('download') }} className="inline-flex items-center gap-1 text-accent"><SfProjectMessage id="/source_9bb0d87ee5d8d6e2cb199f1c" params={{p0: (<Download className="h-3 w-3" />)}} /></button>
            <button type="button" onClick={() => { void exportCheckpoint('copy') }} className="inline-flex items-center gap-1 text-accent">
              <ClipboardCopy className="h-3 w-3" />{copied ? <SfProjectMessage3 id="/source_b3d68863cc36e070e42401b1" /> : <SfProjectMessage3 id="/source_783560463001bd59d6919e97" />}
            </button>
            <button type="button" onClick={() => { void exportCheckpoint('readonly') }} className="inline-flex items-center gap-1 text-accent"><SfProjectMessage id="/source_24d1e7c0d88cf6921746f564" params={{p0: (<FileJson className="h-3 w-3" />)}} /></button>
            <button type="button" onClick={() => { void reset() }} className="inline-flex items-center gap-1 text-error"><SfProjectMessage id="/source_866907d5073e7907fd485aa3" params={{p0: (<RotateCcw className="h-3 w-3" />)}} /></button>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={event => {
          const file = event.target.files?.[0]
          if (file) void importFile(file)
          event.currentTarget.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={running}
        className="mt-2 inline-flex items-center gap-1 text-[10px] text-text-muted hover:text-accent disabled:opacity-40"
      ><SfProjectMessage id="/source_3542456364b7fa374a64ee67" params={{p0: (<Upload className="h-3 w-3" />)}} /></button>
      {exportDraft && (
        <textarea
          readOnly
          aria-label={sfProjectCopy.text("/source_b1aba4b26aaa49df96c31d70")}
          value={exportDraft}
          className="mt-2 h-28 w-full resize-y rounded border border-border bg-bg-base p-2 font-mono text-[10px] text-text-secondary"
        />
      )}
      <H86HumanReviewPanel checkpoint={checkpoint} />
      {error && <p data-testid="h86-error" className="mt-2 text-[11px] text-error">{error}</p>}
    </section>
  )
}
