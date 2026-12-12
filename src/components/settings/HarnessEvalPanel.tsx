import { getProjectCopy as getSfSettingsCopy } from "../../i18n/project-copy-browser"
import { getProjectCopy as getSfDialogCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage5, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardCopy, Download, FileJson, LoaderCircle, Play, RotateCcw, ShieldCheck, Upload } from 'lucide-react'
import { classifyEvalTransportErrorV1, H4CheckpointWriteErrorV1 } from '../../lib/evals/long-consistency/h4-runner'
import { type ChatResult } from '../../lib/ai/client'
import { executeRegisteredAIEntryV1 } from '../../lib/agent/formal-ai-entry'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import {
  evaluateContextCompressionNonInferiorityV1,
  H17_CONTEXT_COMPRESSION_RESULTS_STORAGE_KEY,
  runContextCompressionEvalMatrixV1,
  verifyContextCompressionEvalRecordV1,
} from '../../lib/evals/context-compression/runner'
import type { ContextCompressionEvalRecordV1 } from '../../lib/evals/context-compression/types'
import {
  clearH4LongConsistencyBrowserCheckpointV1,
  clearH4SubtypeAdjudicationBrowserCheckpointV1,
  exportH4LongConsistencyRunCheckpointV1,
  exportH4SubtypeAdjudicationCheckpointV1,
  H4_LONG_CONSISTENCY_FIXTURE_VERSION_V1,
  H4_SUBTYPE_ADJUDICATION_PROMPT_VERSION_V1,
  importH4LongConsistencyRunCheckpointV1,
  loadH4LongConsistencyBrowserStateV1,
  loadH4SubtypeAdjudicationBrowserStateV1,
  LONG_CONSISTENCY_CURRENT_JUDGE_PROMPT_VERSION_V1,
  persistH4LongConsistencyBrowserCheckpointV1,
  persistH4SubtypeAdjudicationBrowserCheckpointV1,
  runH4SubtypeAdjudicationV1,
  runH4LongConsistencyVerifierV1,
  scoreH4SubtypeAdjudicationCheckpointV1,
  scoreH4LongConsistencyCheckpointV1,
  type H4LongConsistencyRunCheckpointV1,
  type H4LongConsistencySealedScoreV1,
  type H4LongConsistencyVerifierCallInputV1,
  type H4SubtypeAdjudicationCallInputV1,
  type H4SubtypeAdjudicationCheckpointV1,
  type H4SubtypeAdjudicationSealedScoreV1,
} from '../../lib/evals/long-consistency'
import { measureLongConsistencyProviderUsageV1, PROVIDER_USAGE_POLICY_V1 } from '../../lib/evals/long-consistency/model-usage'
import { getFixtures } from '../../lib/evals/long-consistency/fixtures'
import type { EvalSplit } from '../../lib/evals/long-consistency/types'
import type { AIConfig, ChatMessage } from '../../lib/types'
import { APP_BUILD_ID } from '../../lib/version'
import { useAIConfigStore } from '../../stores/ai-config'
import { useDialog } from '../shared/Dialog'
import H86StoryArcEvalPanel from './H86StoryArcEvalPanel'
import CreativeReliabilityEvalPanel from './CreativeReliabilityEvalPanel'

const RacesGatewayEvalPanel = lazy(() => import('./RacesGatewayEvalPanel'))

interface SplitViewState {
  checkpoint: H4LongConsistencyRunCheckpointV1 | null
  score: H4LongConsistencySealedScoreV1 | null
}

interface AdjudicationSplitViewState {
  checkpoint: H4SubtypeAdjudicationCheckpointV1 | null
  score: H4SubtypeAdjudicationSealedScoreV1 | null
}

const EMPTY_SPLIT_STATE: Record<EvalSplit, SplitViewState> = {
  development: { checkpoint: null, score: null },
  'held-out': { checkpoint: null, score: null },
}

const EMPTY_ADJUDICATION_SPLIT_STATE: Record<EvalSplit, AdjudicationSplitViewState> = {
  development: { checkpoint: null, score: null },
  'held-out': { checkpoint: null, score: null },
}







function isAdjudicationResumable(
  checkpoint: H4SubtypeAdjudicationCheckpointV1 | null | undefined,
): checkpoint is H4SubtypeAdjudicationCheckpointV1 {
  if (!checkpoint) return false
  if (checkpoint.status === 'running' || checkpoint.status === 'provider-blocked') return true
  const latestFailure = checkpoint.failures[checkpoint.failures.length - 1]
  return checkpoint.status === 'failed'
    && latestFailure?.code === 'adjudicator_error'
    && latestFailure.message.includes('AI API Error (429)')
}

function readContextCompressionRecords(): ContextCompressionEvalRecordV1[] {
  try {
    const raw = localStorage.getItem(H17_CONTEXT_COMPRESSION_RESULTS_STORAGE_KEY)
    return raw ? JSON.parse(raw) as ContextCompressionEvalRecordV1[] : []
  } catch {
    return []
  }
}

type H17AttemptEvidence = {
  phase: 'compression' | 'generation'
  attempt: number
  state: 'prepared' | 'returned' | 'unknown' | 'rejected' | 'retryable' | 'not-sent'
  httpStatus: number | null
  raw?: string
  usage?: ChatResult['usage']
}

const H17_LAST_ATTEMPT_KEY = 'storyforge.h17.last-attempt-run'

function readLastH17Attempt(): H17AttemptEvidence['state'] | null {
  try {
    const key = localStorage.getItem(H17_LAST_ATTEMPT_KEY)
    if (!key?.startsWith('storyforge.h17.attempts.')) return null
    const record = JSON.parse(localStorage.getItem(key) ?? 'null') as { attempts?: H17AttemptEvidence[] } | null
    return record?.attempts?.[record.attempts.length - 1]?.state ?? null
  } catch { return null }
}

function saveH17Evidence(key: string, text: string) {
  localStorage.setItem(key, text)
  localStorage.setItem(H17_LAST_ATTEMPT_KEY, key)
}

async function evalChatWithRetry(
  messages: ChatMessage[],
  config: AIConfig,
  category: 'eval.h17.compression' | 'eval.h17.generation',
  save: (observation: H17AttemptEvidence) => void,
) {
  const phase = category === 'eval.h17.compression' ? 'compression' : 'generation'
  const maxAttempts = 2
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const base = { phase, attempt } as const
    save({ ...base, state: 'prepared', httpStatus: null })
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 180_000)
    let output: string
    const result: ChatResult = {}
    try {
      output = await executeRegisteredAIEntryV1(
        'eval.context-compression', messages, config, { category: category === 'eval.h17.compression'
          ? 'eval.h17.compression' : 'eval.h17.generation' }, controller.signal, result,
      )
    } catch (error) {
      const failure = classifyEvalTransportErrorV1(error, result)
      save({ ...base, state: failure.outcome, httpStatus: failure.status,
        ...(result.usage ? { usage: result.usage } : {}) })
      if (failure.outcome !== 'retryable' || attempt === maxAttempts) throw failure
      await new Promise(resolve => setTimeout(resolve, 1500))
      continue
    } finally {
      clearTimeout(timeout)
    }
    // Persist the returned text before scoring. A write failure never enters
    // the dispatch retry branch.
    save({ ...base, state: 'returned', httpStatus: result.requestLifecycle?.responseStatus ?? null,
      raw: output, ...(result.usage ? { usage: result.usage } : {}) })
    return { output, usage: result.usage }
  }
  throw new SfProjectCopyError("/source_82e72721f27c60e06c656a9d", 'H17 已用尽明确限流重试额度')
}

async function callH4Verifier(
  input: H4LongConsistencyVerifierCallInputV1,
  config: AIConfig,
) {
  if (input.verifier.provider !== config.provider || input.verifier.model !== config.model) {
    throw new SfProjectCopyError("/source_bee44dcde6727d4bc86eaabf", '当前模型与 H4 checkpoint 冻结的 verifier 身份不一致')
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 180_000)
  const startedAt = performance.now()
  const result: ChatResult = { captureProviderTokenUsage: true }
  try {
    const output = await executeRegisteredAIEntryV1(
      'eval.long-consistency.verifier',
      input.messages,
      { ...config, temperature: 0, maxTokens: 4_000 },
      { category: 'eval.h4.verifier', contextOverflowPolicy: 'reject' },
      controller.signal,
      result,
      input.verifier.promptVersion === LONG_CONSISTENCY_CURRENT_JUDGE_PROMPT_VERSION_V1
        ? { responseFormat: 'json_object' }
        : undefined,
    )
    return { output, usage: measureLongConsistencyProviderUsageV1({
      tokens: result.providerTokenUsage, config, messages: input.messages,
      output, durationMs: Math.round(performance.now() - startedAt),
    }) }
  } catch (cause) {
    throw classifyEvalTransportErrorV1(cause, result)
  } finally {
    clearTimeout(timeout)
  }
}

async function callH4SubtypeAdjudicator(
  input: H4SubtypeAdjudicationCallInputV1,
  config: AIConfig,
) {
  if (input.adjudicator.provider !== config.provider || input.adjudicator.model !== config.model) {
    throw new SfProjectCopyError("/source_1976d7ea7dd6c424bf5c342f", '当前模型与 H85 checkpoint 冻结的 adjudicator 身份不一致')
  }
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 180_000)
  const startedAt = performance.now()
  try {
    const result: ChatResult = { captureProviderTokenUsage: true }
    const output = await executeRegisteredAIEntryV1(
      'eval.long-consistency.adjudicator',
      input.messages,
      { ...config, temperature: 0, maxTokens: 2_000 },
      { category: 'eval.h4.verifier', contextOverflowPolicy: 'reject' },
      controller.signal,
      result,
      { responseFormat: 'json_object' },
    )
    return { output, usage: measureLongConsistencyProviderUsageV1({
      tokens: result.providerTokenUsage, config, messages: input.messages,
      output, durationMs: Math.round(performance.now() - startedAt),
    }) }
  } finally {
    clearTimeout(timeout)
  }
}

function formatRate(value: number | null): string {
  return value == null ? getSfHelperCopy().text("/source_63ef182b7603b4e93790907b") : `${(value * 100).toFixed(1)}%`
}

function downloadJson(raw: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function HarnessEvalPanel() {
  const sfProjectCopy3 = useSfProjectCopy3()

 const sfDisplayCopy2=useSfDisplayCopy2()
const STATUS_LABELS: Record<H4LongConsistencyRunCheckpointV1['status'], string> = {
  running: sfDisplayCopy2.text("/source_fa30b78ca54961d4ada282cd"),
  completed: getSfSettingsCopy().text("/source_33d8af75535e9295398dd96d"),
  failed: getSfSettingsCopy().text("/source_772d834db49ccda1adb7a8b4"),
  'budget-exhausted': sfDisplayCopy2.text("/source_d9e9de843f64581d05b11bbf"),
}
const H85_STATUS_LABELS: Record<H4SubtypeAdjudicationCheckpointV1['status'], string> = {
  running: sfDisplayCopy2.text("/source_fa30b78ca54961d4ada282cd"),
  completed: getSfSettingsCopy().text("/source_33d8af75535e9295398dd96d"),
  failed: getSfSettingsCopy().text("/source_772d834db49ccda1adb7a8b4"),
  'budget-exhausted': sfDisplayCopy2.text("/source_d9e9de843f64581d05b11bbf"),
  'provider-blocked': sfDisplayCopy2.text("/source_18c9c18c22cc221d28534413"),
}

 const sfDisplayCopy=useSfDisplayCopy()
const CONTEXT_VARIANT_LABELS: Record<ContextCompressionEvalRecordV1['variant'], string> = {
  'full-source': sfDisplayCopy.text("/source_51bdd25b42435be09a4ba19c"),
  'deterministic-truncation': sfDisplayCopy.text("/source_e42415a26687adb953be2f8f"),
  'semantic-compression': sfDisplayCopy.text("/source_c4a0126631ff1a40bf365fc0"),
}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(state => state.config)
  const dialog = useDialog()
  const [splits, setSplits] = useState<Record<EvalSplit, SplitViewState>>(EMPTY_SPLIT_STATE)
  const [adjudicationSplits, setAdjudicationSplits] = useState<Record<EvalSplit, AdjudicationSplitViewState>>(
    EMPTY_ADJUDICATION_SPLIT_STATE,
  )
  const [compressionRecords, setCompressionRecords] = useState<ContextCompressionEvalRecordV1[]>([])
  const [runningSplit, setRunningSplit] = useState<EvalSplit | null>(null)
  const [runningAdjudicationSplit, setRunningAdjudicationSplit] = useState<EvalSplit | null>(null)
  const [compressionRunning, setCompressionRunning] = useState(false)
  const [copiedSplit, setCopiedSplit] = useState<EvalSplit | null>(null)
  const [copiedAdjudicationSplit, setCopiedAdjudicationSplit] = useState<EvalSplit | null>(null)
  const [adjudicationExportJson, setAdjudicationExportJson] = useState<Partial<Record<EvalSplit, string>>>({})
  const [importingSplit, setImportingSplit] = useState<EvalSplit | null>(null)
  const [importDrafts, setImportDrafts] = useState<Record<EvalSplit, string>>({
    development: '',
    'held-out': '',
  })
  const [progress, setProgress] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const importInputRefs = useRef<Record<EvalSplit, HTMLInputElement | null>>({
    development: null,
    'held-out': null,
  })

  useEffect(() => {
    let active = true
    void Promise.all((['development', 'held-out'] as const).map(async split => (
      [split, await loadH4LongConsistencyBrowserStateV1(split)] as const
    ))).then(entries => {
      if (!active) return
      setSplits(Object.fromEntries(entries.map(([split, state]) => [
        split,
        state ?? { checkpoint: null, score: null },
      ])) as Record<EvalSplit, SplitViewState>)
    }).catch(cause => {
      if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    })

    void Promise.all((['development', 'held-out'] as const).map(async split => (
      [split, await loadH4SubtypeAdjudicationBrowserStateV1(split)] as const
    ))).then(entries => {
      if (!active) return
      setAdjudicationSplits(Object.fromEntries(entries.map(([split, state]) => [
        split,
        state ?? { checkpoint: null, score: null },
      ])) as Record<EvalSplit, AdjudicationSplitViewState>)
    }).catch(cause => {
      if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    })

    const stored = readContextCompressionRecords()
    void Promise.all(stored.map(async item => (
      await verifyContextCompressionEvalRecordV1(item) ? item : null
    ))).then(records => {
      if (!active) return
      setCompressionRecords(records.filter((item): item is ContextCompressionEvalRecordV1 => item !== null))
    })
    return () => { active = false }
  }, [setError])

  const updateSplit = (
    split: EvalSplit,
    checkpoint: H4LongConsistencyRunCheckpointV1 | null,
    score: H4LongConsistencySealedScoreV1 | null = null,
  ) => {
    setSplits(current => ({ ...current, [split]: { checkpoint, score } }))
  }

  const updateAdjudicationSplit = (
    split: EvalSplit,
    checkpoint: H4SubtypeAdjudicationCheckpointV1 | null,
    score: H4SubtypeAdjudicationSealedScoreV1 | null = null,
  ) => {
    setAdjudicationSplits(current => ({ ...current, [split]: { checkpoint, score } }))
  }

  const runH4 = async (split: EvalSplit) => {
    setRunningSplit(split)
    setError('')
    const existing = splits[split].checkpoint
    const total = split === 'development' ? 40 : 20
    setProgress(`${existing?.completed.length ?? 0}/${total}`)
    try {
      if (
        existing?.status === 'running'
        && (existing.execution.verifier.provider !== config.provider
          || existing.execution.verifier.model !== config.model)
      ) {
        throw ((sfErrorP03, sfErrorP13) => new SfProjectCopyError("/source_7322f77b18dd28202116a498", `请先切回 ${sfErrorP03}/${sfErrorP13} 再继续该 checkpoint`, {p0: sfErrorP03, p1: sfErrorP13}))(`${(existing.execution.verifier.provider)}`, `${(existing.execution.verifier.model)}`)
      }
      const checkpoint = await runH4LongConsistencyVerifierV1({
        runId: existing?.runId ?? `h4-${split}-${crypto.randomUUID()}`,
        split,
        codeRevision: existing?.codeRevision ?? APP_BUILD_ID,
        execution: existing?.execution ?? {
          generator: {
            provider: 'fixture',
            model: 'h4-synthetic-corpus',
            promptVersion: H4_LONG_CONSISTENCY_FIXTURE_VERSION_V1,
          },
          verifier: {
            provider: config.provider,
            model: config.model,
            promptVersion: LONG_CONSISTENCY_CURRENT_JUDGE_PROMPT_VERSION_V1,
          },
        },
        call: input => callH4Verifier(input, config),
        maxAttemptsPerFixture: existing?.maxAttemptsPerFixture ?? 3,
        resumeFrom: existing?.status === 'running' ? existing : undefined,
        onCheckpoint: async next => {
          await persistH4LongConsistencyBrowserCheckpointV1(next)
          updateSplit(split, next)
          setProgress(`${next.completed.length}/${next.fixtureIds.length}`)
        },
      })
      const score = await scoreH4LongConsistencyCheckpointV1({ checkpoint })
      updateSplit(split, checkpoint, score)
    } catch (cause) {
      if (cause instanceof H4CheckpointWriteErrorV1) updateSplit(split, cause.checkpoint)
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setRunningSplit(null)
    }
  }

  const resetSplit = async (split: EvalSplit) => {
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_4fd4f3916584d5467e9380b7",'清除 H4 checkpoint？')),
      message: renderSfFeedback(new SfFeedbackText("/source_d5b5d90badc486d6069a9a61",'未导出的评测证据将无法恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_f3de6398b1c81c67417e9b78",'清除')),
      cancelText: getSfDialogCopy().text('/source_7bc9a1cfca9100cb8ca36374'),
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      clearH4LongConsistencyBrowserCheckpointV1(split)
      updateSplit(split, null)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const exportSplit = async (split: EvalSplit) => {
    const checkpoint = splits[split].checkpoint
    if (!checkpoint) return
    try {
      const raw = await exportH4LongConsistencyRunCheckpointV1(checkpoint)
      downloadJson(raw, `storyforge-h4-${split}-${checkpoint.runId}.json`)
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const copySplit = async (split: EvalSplit) => {
    const checkpoint = splits[split].checkpoint
    if (!checkpoint) return
    try {
      const raw = await exportH4LongConsistencyRunCheckpointV1(checkpoint)
      await navigator.clipboard.writeText(raw)
      setCopiedSplit(split)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const importSplitRaw = async (split: EvalSplit, raw: string) => {
    try {
      const checkpoint = await importH4LongConsistencyRunCheckpointV1(raw)
      if (checkpoint.split !== split) throw ((sfErrorP02, sfErrorP12) => new SfProjectCopyError("/source_a08da6873c3db44aa0b67458", `导入文件属于 ${sfErrorP02}，不能写入 ${sfErrorP12} 槽`, {p0: sfErrorP02, p1: sfErrorP12}))(`${(checkpoint.split)}`, `${(split)}`)
      if (splits[split].checkpoint) {
        const confirmed = await dialog.confirm({
          title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_eb716d8198b62e7531937787",`替换 ${sfFeedbackP0} checkpoint？`,{p0:sfFeedbackP0}))(`${(split)}`)),
          message: renderSfFeedback(new SfFeedbackText("/source_f58f6b6a76a9ef6f77738861",'导入文件已通过完整性验证；继续会替换浏览器中的当前槽，原 checkpoint 不会自动导出。')),
          confirmText: renderSfFeedback(new SfFeedbackText("/source_50bd6d7e7e64274feecd1986",'替换')),
          cancelText: getSfDialogCopy().text('/source_7bc9a1cfca9100cb8ca36374'),
          tone: 'danger',
        })
        if (!confirmed) return
      }
      await persistH4LongConsistencyBrowserCheckpointV1(checkpoint)
      updateSplit(split, checkpoint, await scoreH4LongConsistencyCheckpointV1({ checkpoint }))
      setImportDrafts(current => ({ ...current, [split]: '' }))
      setImportingSplit(null)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const importSplitFile = async (split: EvalSplit, file: File) => {
    try {
      await importSplitRaw(split, await file.text())
    } finally {
      const input = importInputRefs.current[split]
      if (input) input.value = ''
    }
  }

  const runAdjudication = async (split: EvalSplit) => {
    setRunningAdjudicationSplit(split)
    setError('')
    const baseCheckpoint = splits[split].checkpoint
    const existing = adjudicationSplits[split].checkpoint
    const frozenBaseCheckpoint = existing?.baseCheckpoint ?? baseCheckpoint
    const resumable = isAdjudicationResumable(existing)
    setProgress(`${existing?.completed.length ?? 0}/${frozenBaseCheckpoint?.fixtureIds.length ?? 0}`)
    try {
      if (!frozenBaseCheckpoint || frozenBaseCheckpoint.status !== 'completed') {
        throw new SfProjectCopyError("/source_389eec1e0a194529259abcbd", 'H85 需要同 split 已完成并验签的 H4 judge v7 checkpoint')
      }
      if (
        resumable
        && (
          existing.execution.adjudicator.provider !== config.provider
          || existing.execution.adjudicator.model !== config.model
        )
      ) {
        throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_f9d6840bca1b05d8aa290a2a", `请先切回 ${sfErrorP0}/${sfErrorP1} 再继续该 H85 checkpoint`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(existing.execution.adjudicator.provider)}`, `${(existing.execution.adjudicator.model)}`)
      }
      const checkpoint = await runH4SubtypeAdjudicationV1({
        runId: existing?.runId ?? `h85-${split}-${crypto.randomUUID()}`,
        codeRevision: existing?.codeRevision ?? APP_BUILD_ID,
        baseCheckpoint: frozenBaseCheckpoint,
        adjudicator: existing?.execution.adjudicator ?? {
          provider: config.provider,
          model: config.model,
          promptVersion: H4_SUBTYPE_ADJUDICATION_PROMPT_VERSION_V1,
        },
        call: input => callH4SubtypeAdjudicator(input, config),
        maxAttemptsPerFixture: existing?.maxAttemptsPerFixture ?? 2,
        resumeFrom: resumable ? existing : undefined,
        onCheckpoint: async next => {
          await persistH4SubtypeAdjudicationBrowserCheckpointV1(next)
          updateAdjudicationSplit(split, next)
          setProgress(`${next.completed.length}/${next.fixtureIds.length}`)
        },
      })
      const score = await scoreH4SubtypeAdjudicationCheckpointV1({ checkpoint })
      updateAdjudicationSplit(split, checkpoint, score)
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setRunningAdjudicationSplit(null)
    }
  }

  const resetAdjudication = async (split: EvalSplit) => {
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_c24c65107e9e154f53ba7c18",'清除 H85 checkpoint？')),
      message: renderSfFeedback(new SfFeedbackText("/source_5362ae5023f8c2e63932a885",'未导出的两阶段判类证据将无法恢复；H4 父 checkpoint 不受影响。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_f3de6398b1c81c67417e9b78",'清除')),
      cancelText: getSfDialogCopy().text('/source_7bc9a1cfca9100cb8ca36374'),
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      clearH4SubtypeAdjudicationBrowserCheckpointV1(split)
      updateAdjudicationSplit(split, null)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const exportAdjudication = async (split: EvalSplit) => {
    const checkpoint = adjudicationSplits[split].checkpoint
    if (!checkpoint) return
    try {
      const raw = await exportH4SubtypeAdjudicationCheckpointV1(checkpoint)
      downloadJson(raw, `storyforge-h85-${split}-${checkpoint.runId}.json`)
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const copyAdjudication = async (split: EvalSplit) => {
    const checkpoint = adjudicationSplits[split].checkpoint
    if (!checkpoint) return
    try {
      const raw = await exportH4SubtypeAdjudicationCheckpointV1(checkpoint)
      await navigator.clipboard.writeText(raw)
      setCopiedAdjudicationSplit(split)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const toggleAdjudicationJson = async (split: EvalSplit) => {
    if (adjudicationExportJson[split] != null) {
      setAdjudicationExportJson(current => ({ ...current, [split]: undefined }))
      return
    }
    const checkpoint = adjudicationSplits[split].checkpoint
    if (!checkpoint) return
    try {
      const raw = await exportH4SubtypeAdjudicationCheckpointV1(checkpoint)
      setAdjudicationExportJson(current => ({ ...current, [split]: raw }))
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const unsavedCompressionEvidence = useRef<{ key: string; text: string } | null>(null)
  const [compressionSaveBlocked, setCompressionSaveBlocked] = useState(false)
  const [lastCompressionAttempt, setLastCompressionAttempt] = useState(readLastH17Attempt)
  const retryCompressionEvidenceSave = () => {
    const pending = unsavedCompressionEvidence.current
    if (!pending) return
    try {
      saveH17Evidence(pending.key, pending.text)
      setLastCompressionAttempt(readLastH17Attempt())
      unsavedCompressionEvidence.current = null
      setCompressionSaveBlocked(false)
      setError(new SfProjectCopyText("/source_b012c4d2a75d188918c2241c", '评测证据已保存。原请求没有重新发送。'))
    } catch {
      setError(new SfProjectCopyText("/source_97d80452cc1b08a81038802f", '仍无法保存评测证据，请在此页重试保存。'))
    }
  }
  const runCompressionMatrix = async () => {
    if (unsavedCompressionEvidence.current) return
    setCompressionRunning(true)
    setError('')
    setProgress(new SfProjectCopyText("/source_7250f855d285e020f2f7f1df", "0/3 组"))
    const key = `storyforge.h17.attempts.${crypto.randomUUID()}`
    const evidence: H17AttemptEvidence[] = []
    const save = (entry: H17AttemptEvidence) => {
      evidence.push(entry)
      const text = JSON.stringify({ version: 1, provider: config.provider, model: config.model, attempts: evidence })
      try { saveH17Evidence(key, text); setLastCompressionAttempt(entry.state) }
      catch {
        unsavedCompressionEvidence.current = { key, text }
        setCompressionSaveBlocked(true)
        throw new SfProjectCopyError("/source_894068f158eee1b7565a17dc", '评测证据保存失败。请先重存证据，系统不会重新发送原请求。')
      }
      if (entry.state === 'retryable') setProgress(new SfProjectCopyText("/source_9485ee80516977c631e5dcf0", "服务限流，按上限等待一次重试"))
    }
    try {
      const records = await runContextCompressionEvalMatrixV1({
        fixtures: getFixtures('development').slice(0, 3),
        split: 'development',
        contextTargetTokens: 900,
        generationMaxTokens: 1_200,
        config,
        call: async (messages, runConfig, phase) => evalChatWithRetry(
          messages, runConfig, phase === 'compression' ? 'eval.h17.compression' : 'eval.h17.generation', save,
        ),
        onVariantComplete: (_record, completed, total) => setProgress(((sfSettingsP0, sfSettingsP1) => new SfProjectCopyText("/source_329747323c024bb78749c1f1", `${sfSettingsP0}/${sfSettingsP1} 组`, {p0: sfSettingsP0, p1: sfSettingsP1}))(completed, total)),
        onCaseProgress: (variantIndex, variantTotal, completed, total) => {
          setProgress(((sfSettingsP0, sfSettingsP1, sfSettingsP2, sfSettingsP3) => new SfProjectCopyText("/source_509319c255436a6c14b17168", `${sfSettingsP0}/${sfSettingsP1} 组 · ${sfSettingsP2}/${sfSettingsP3} 例`, {p0: sfSettingsP0, p1: sfSettingsP1, p2: sfSettingsP2, p3: sfSettingsP3}))(variantIndex + 1, variantTotal, completed, total))
        },
      })
      setCompressionRecords(records)
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setCompressionRunning(false)
    }
  }

  const fullCompressionRecord = compressionRecords.find(item => item.variant === 'full-source')
  const semanticCompressionRecord = compressionRecords.find(item => item.variant === 'semantic-compression')
  const compressionGate = useMemo(() => (
    fullCompressionRecord && semanticCompressionRecord
      ? evaluateContextCompressionNonInferiorityV1({
          full: fullCompressionRecord,
          semantic: semanticCompressionRecord,
        })
      : null
  ), [fullCompressionRecord, semanticCompressionRecord])
  const adjudicationDevelopmentPassed = adjudicationSplits.development.score?.usagePolicy === PROVIDER_USAGE_POLICY_V1
    && adjudicationSplits.development.score.gate.passed
  const developmentPassed = (splits.development.score?.usagePolicy === PROVIDER_USAGE_POLICY_V1
    && splits.development.score.gate.passed) || adjudicationDevelopmentPassed
  const busy = runningSplit != null || runningAdjudicationSplit != null || compressionRunning

  const renderSplit = (split: EvalSplit, label: string) => {
    const state = splits[split]
    const checkpoint = state.checkpoint
    const score = state.score
    const latestFailure = checkpoint?.failures[checkpoint.failures.length - 1] ?? null
    const isRunning = runningSplit === split
    const isResumable = checkpoint?.status === 'running'
    const locked = checkpoint != null && checkpoint.status !== 'running'
    const heldOutBlocked = split === 'held-out' && !isResumable && !developmentPassed
    return (
      <section className="border-t border-border/60 py-3 first:border-t-0" data-testid={`h4-${split}-section`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-medium text-text-primary">{label}</h4>
            <p className="mt-0.5 text-[11px] text-text-muted">
              {checkpoint
                ? <SfProjectMessage2 id="/source_73d11856261596d4be5a149a" params={{p0: (`${(checkpoint.execution.generator.provider)}`), p1: (`${(checkpoint.execution.generator.model)}`), p2: (`${(checkpoint.execution.verifier.provider)}`), p3: (`${(checkpoint.execution.verifier.model)}`), p4: (`${(STATUS_LABELS[checkpoint.status])}`), p5: (`${(checkpoint.completed.length)}`), p6: (`${(checkpoint.fixtureIds.length)}`)}} />
                : split === 'development' ? <SfProjectMessage2 id="/source_bd5c54be212ef93d67496f7d" /> : <SfProjectMessage2 id="/source_b5c5666936fa319f28fe6ff1" />}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { void runH4(split) }}
              disabled={busy || !isAIConfigReady(config) || locked || heldOutBlocked}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent/10 px-2.5 py-1.5 text-xs text-accent hover:bg-accent/20 disabled:opacity-40"
            >
              {isRunning
                ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                : <Play className="h-3.5 w-3.5" />}
              {isRunning ? progress : isResumable ? <SfProjectMessage5 id="/source_8e906f4df5a94351333b7896" /> : <SfProjectMessage3 id="/source_7e53d4a24dc50b6e1c85001f" />}
            </button>
            <input
              ref={node => { importInputRefs.current[split] = node }}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label={sfProjectCopy2.text("/source_4dbca5025866c3f010b0ab68", {p0: (`${(label)}`)})}
              onChange={event => {
                const file = event.currentTarget.files?.[0]
                if (file) void importSplitFile(split, file)
              }}
            />
            <button
              type="button"
              onClick={() => setImportingSplit(current => current === split ? null : split)}
              disabled={busy}
              title={sfProjectCopy.text("/source_d7c03296221865ac2f152ff4")}
              aria-label={sfProjectCopy2.text("/source_ba896be9e50b640fb4946115", {p0: (`${(label)}`)})}
              className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-40"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            {checkpoint && (
              <button
                type="button"
                onClick={() => { void copySplit(split) }}
                disabled={busy}
                title={copiedSplit === split ? sfProjectCopy3.text("/source_3d442895646ab008f4ee443a") : sfProjectCopy3.text("/source_16374fb0a40a981eb6a8bfe9")}
                aria-label={sfProjectCopy2.text("/source_5047afcfa702107a7b3654a1", {p0: (`${(label)}`)})}
                className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-40"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
              </button>
            )}
            {checkpoint && (
              <button
                type="button"
                onClick={() => { void exportSplit(split) }}
                disabled={busy}
                title={sfProjectCopy.text("/source_3646a6b449cb33557fc89648")}
                aria-label={sfProjectCopy2.text("/source_961d7cfd48552ed48cec6e50", {p0: (`${(label)}`)})}
                className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            {checkpoint && !busy
              && (split === 'development' || checkpoint.status !== 'completed') && (
              <button
                type="button"
                onClick={() => { void resetSplit(split) }}
                title={split === 'development' ? sfProjectCopy3.text("/source_fa93223a125c7ae90323df67") : sfProjectCopy3.text("/source_2863fecdd227d4d17271284c")}
                aria-label={sfProjectCopy2.text("/source_e67d26f98194689c88a92d4b", {p0: (`${(label)}`)})}
                className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        {importingSplit === split && (
          <div className="mt-3 rounded-md border border-border/70 bg-bg-primary/40 p-2" data-testid={`h4-${split}-import-panel`}>
            <textarea
              value={importDrafts[split]}
              onChange={event => setImportDrafts(current => ({ ...current, [split]: event.target.value }))}
              placeholder={sfProjectCopy.text("/source_a0f268927497644991eaefeb")}
              aria-label={sfProjectCopy2.text("/source_7f2fbb98601b7bfbb47fd670", {p0: (`${(label)}`)})}
              className="h-24 w-full resize-y rounded-md border border-border bg-bg-primary px-2 py-1.5 font-mono text-[10px] text-text-secondary outline-none focus:border-accent"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => { void importSplitRaw(split, importDrafts[split]) }}
                disabled={!importDrafts[split].trim()}
                className="rounded-md bg-accent/10 px-2.5 py-1.5 text-xs text-accent hover:bg-accent/20 disabled:opacity-40"
              >
                <SfProjectMessage id="/source_8a19af99e6794e7ac2a1fdb8" /></button>
              <button
                type="button"
                onClick={() => importInputRefs.current[split]?.click()}
                className="rounded-md px-2.5 py-1.5 text-xs text-text-secondary hover:bg-bg-hover"
              >
                <SfProjectMessage id="/source_405a583fb01990d07bb0c9ee" /></button>
              <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_0d0c32aa4f9742cb31357206" /></span>
            </div>
          </div>
        )}
        {score && (
          <div data-testid={`h4-${split}-score`} className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-text-secondary sm:grid-cols-4">
            <span><SfProjectMessage id="/source_e93bea4c6994ad4d521b7fd6" params={{p0: (formatRate(score.highSeverityHard.precision.estimate))}} /></span>
            <span><SfProjectMessage id="/source_d8d27adddca6afeea87296c9" params={{p0: (formatRate(score.highSeverityHard.recall.estimate))}} /></span>
            <span><SfProjectMessage id="/source_beb050bec37bce8dc95988fd" params={{p0: (formatRate(score.evidence.verificationRate.estimate))}} /></span>
            <span className={score.usagePolicy !== PROVIDER_USAGE_POLICY_V1 ? 'text-text-muted' : score.gate.passed ? 'text-success' : 'text-error'}>
              {score.usagePolicy !== PROVIDER_USAGE_POLICY_V1 ? <SfProjectMessage2 id="/source_d5f1a0981383d5914bb23b98" />
                : score.gate.passed ? <SfProjectMessage2 id="/source_4d80bee15797fb15f0e60db7" /> : <SfProjectMessage2 id="/source_7f0144d2de12ffc11833f246" params={{p0: (`${(score.gate.failures.join(', '))}`)}} />}
            </span>
            <span><SfProjectMessage id="/source_4049f57de0313127eefd4644" params={{p0: (score.usage.modelCalls)}} /></span>
            {score.usagePolicy === PROVIDER_USAGE_POLICY_V1 && (
              <span><SfProjectMessage id="/source_0e012e17d068861938500dab" params={{p0: (score.usage.meteredModelCalls), p1: (score.usage.unmeteredModelCalls)}} /></span>
            )}
            <span><SfProjectMessage id="/source_329c1c4d5b04cf0af254b802" params={{p0: (score.usage.inputTokens)}} /></span>
            <span><SfProjectMessage id="/source_d26a41e8a4cf8054ceb96a9c" params={{p0: (score.usage.outputTokens)}} /></span>
            <span><SfProjectMessage id="/source_ac25fd8f4ef5caee7160309c" params={{p0: (score.usage.costUsd.toFixed(4))}} /></span>
            <span><SfProjectMessage id="/source_f30712638aae9869762a2190" params={{p0: ((score.usage.durationMs / 1_000).toFixed(1))}} /></span>
          </div>
        )}
        {checkpoint && (
          <p
            data-testid={`h4-${split}-checkpoint-hash`}
            className="mt-2 break-all font-mono text-[10px] text-text-muted"
          ><SfProjectMessage id="/source_4dd6271a76fa23ce373b6b04" params={{p0: (checkpoint.checkpointHash)}} /></p>
        )}
        {latestFailure && (
          <p
            data-testid={`h4-${split}-failure`}
            className="mt-2 break-words text-[11px] text-error"
          ><SfProjectMessage id="/source_3c2f191b0638791435ab52be" params={{p0: (latestFailure.code), p1: (latestFailure.message), p2: (latestFailure.usage == null ? getSfHelperCopy2().text("/source_59c633b2c60e417971bb0e13") : '')}} /></p>
        )}
      </section>
    )
  }

  const renderAdjudicationSplit = (split: EvalSplit, label: string) => {
    const baseCheckpoint = splits[split].checkpoint
    const state = adjudicationSplits[split]
    const checkpoint = state.checkpoint
    const score = state.score
    const latestFailure = checkpoint?.failures[checkpoint.failures.length - 1] ?? null
    const isRunning = runningAdjudicationSplit === split
    const isResumable = isAdjudicationResumable(checkpoint)
    const locked = checkpoint != null && !isResumable
    const baseReady = isResumable || (
      baseCheckpoint?.status === 'completed'
      && baseCheckpoint.execution.verifier.promptVersion === LONG_CONSISTENCY_CURRENT_JUDGE_PROMPT_VERSION_V1
    )
    const heldOutBlocked = split === 'held-out' && !isResumable && !adjudicationDevelopmentPassed
    return (
      <section
        className="border-t border-border/60 py-3"
        data-testid={`h85-${split}-section`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-medium text-text-primary">{label}</h4>
            <p className="mt-0.5 text-[11px] text-text-muted">
              {checkpoint
                ? <SfProjectMessage2 id="/source_65df06e8b2bf4bceed7cf9b0" params={{p0: (`${(checkpoint.execution.discoveryVerifier.provider)}`), p1: (`${(checkpoint.execution.discoveryVerifier.model)}`), p2: (`${(checkpoint.execution.adjudicator.provider)}`), p3: (`${(checkpoint.execution.adjudicator.model)}`), p4: (`${(H85_STATUS_LABELS[checkpoint.status])}`), p5: (`${(checkpoint.completed.length)}`), p6: (`${(checkpoint.fixtureIds.length)}`)}} />
                : !baseReady
                  ? <SfProjectMessage2 id="/source_504b59486486e300673f6ddc" />
                  : split === 'development'
                    ? <SfProjectMessage2 id="/source_d46304494183422d57e300ea" />
                    : <SfProjectMessage2 id="/source_5ffb3b281cb535224007ce8b" />}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { void runAdjudication(split) }}
              disabled={busy || !isAIConfigReady(config) || !baseReady || locked || heldOutBlocked}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-500 hover:bg-emerald-500/20 disabled:opacity-40"
            >
              {isRunning
                ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                : <Play className="h-3.5 w-3.5" />}
              {isRunning ? progress : isResumable ? <SfProjectMessage2 id="/source_dad1ce85276e701664657c28" /> : <SfProjectMessage2 id="/source_91abb316449d5f74b4fb7464" />}
            </button>
            {checkpoint && (
              <button
                type="button"
                onClick={() => { void copyAdjudication(split) }}
                disabled={busy}
                title={copiedAdjudicationSplit === split ? sfProjectCopy3.text("/source_75883330bd3cee5e28a6b9b3") : sfProjectCopy3.text("/source_00c59139e5639ce0f51c3640")}
                aria-label={sfProjectCopy2.text("/source_5047afcfa702107a7b3654a1", {p0: (`${(label)}`)})}
                className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-40"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
              </button>
            )}
            {checkpoint && (
              <button
                type="button"
                onClick={() => { void exportAdjudication(split) }}
                disabled={busy}
                title={sfProjectCopy.text("/source_f555ef717335afb73b0b214d")}
                aria-label={sfProjectCopy2.text("/source_961d7cfd48552ed48cec6e50", {p0: (`${(label)}`)})}
                className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            {checkpoint && (
              <button
                type="button"
                onClick={() => { void toggleAdjudicationJson(split) }}
                disabled={busy}
                title={adjudicationExportJson[split] == null ? sfProjectCopy3.text("/source_1a5d11492364bd299bab52fd") : sfProjectCopy3.text("/source_9de4ae7d7ec480156a09a72f")}
                aria-label={`${adjudicationExportJson[split] == null ? getSfHelperCopy2().text("/source_4e1449e7d5e505938ac1d0b7") : getSfHelperCopy2().text("/source_7f524904aed1e1dcd37a819a")} ${label} JSON`}
                className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-40"
              >
                <FileJson className="h-3.5 w-3.5" />
              </button>
            )}
            {checkpoint && !busy
              && (split === 'development' || checkpoint.status !== 'completed') && (
              <button
                type="button"
                onClick={() => { void resetAdjudication(split) }}
                title={sfProjectCopy.text("/source_c464b72312459e93c67917cf")}
                aria-label={sfProjectCopy2.text("/source_e67d26f98194689c88a92d4b", {p0: (`${(label)}`)})}
                className="grid h-8 w-8 place-items-center rounded-md text-text-muted hover:bg-bg-hover hover:text-text-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        {score && (
          <div data-testid={`h85-${split}-score`} className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-text-secondary sm:grid-cols-4">
            <span><SfProjectMessage id="/source_e93bea4c6994ad4d521b7fd6" params={{p0: (formatRate(score.highSeverityHard.precision.estimate))}} /></span>
            <span><SfProjectMessage id="/source_d8d27adddca6afeea87296c9" params={{p0: (formatRate(score.highSeverityHard.recall.estimate))}} /></span>
            <span><SfProjectMessage id="/source_beb050bec37bce8dc95988fd" params={{p0: (formatRate(score.evidence.verificationRate.estimate))}} /></span>
            <span className={score.usagePolicy !== PROVIDER_USAGE_POLICY_V1 ? 'text-text-muted' : score.gate.passed ? 'text-success' : 'text-error'}>
              {score.usagePolicy !== PROVIDER_USAGE_POLICY_V1 ? <SfProjectMessage2 id="/source_d5f1a0981383d5914bb23b98" />
                : score.gate.passed ? <SfProjectMessage2 id="/source_4d80bee15797fb15f0e60db7" /> : <SfProjectMessage2 id="/source_7f0144d2de12ffc11833f246" params={{p0: (`${(score.gate.failures.join(', '))}`)}} />}
            </span>
            <span><SfProjectMessage id="/source_518a3e74966d9412804105c1" params={{p0: (score.usage.discovery.modelCalls)}} /></span>
            <span><SfProjectMessage id="/source_11e5c6791a7bc37fdf6d81f8" params={{p0: (score.usage.adjudication.modelCalls)}} /></span>
            {score.usagePolicy === PROVIDER_USAGE_POLICY_V1 && (
              <span><SfProjectMessage id="/source_0e012e17d068861938500dab" params={{p0: (score.usage.total.meteredModelCalls), p1: (score.usage.total.unmeteredModelCalls)}} /></span>
            )}
            <span><SfProjectMessage id="/source_e1a1c3a075d1655d8dc4c80b" params={{p0: (score.usage.total.inputTokens)}} /></span>
            <span><SfProjectMessage id="/source_233ba4e760e6ada411db10a0" params={{p0: (score.usage.total.outputTokens)}} /></span>
            <span><SfProjectMessage id="/source_a6586c8a491da10ffad44871" params={{p0: (score.usage.total.costUsd.toFixed(4))}} /></span>
            <span><SfProjectMessage id="/source_f30712638aae9869762a2190" params={{p0: ((score.usage.total.durationMs / 1_000).toFixed(1))}} /></span>
          </div>
        )}
        {checkpoint && (
          <p
            data-testid={`h85-${split}-checkpoint-hash`}
            className="mt-2 break-all font-mono text-[10px] text-text-muted"
          ><SfProjectMessage id="/source_abc54814037041b81052625c" params={{p0: (checkpoint.checkpointHash), p1: (checkpoint.baseCheckpointHash)}} /></p>
        )}
        {adjudicationExportJson[split] != null && (
          <textarea
            data-testid={`h85-${split}-export-json`}
            readOnly
            aria-label={sfProjectCopy2.text("/source_7f2fbb98601b7bfbb47fd670", {p0: (`${(label)}`)})}
            value={adjudicationExportJson[split]}
            className="mt-2 h-28 w-full resize-y rounded-md border border-border bg-bg-base p-2 font-mono text-[10px] text-text-secondary"
          />
        )}
        {latestFailure && (
          <p data-testid={`h85-${split}-failure`} className="mt-2 break-words text-[11px] text-error"><SfProjectMessage id="/source_3c2f191b0638791435ab52be" params={{p0: (latestFailure.code), p1: (latestFailure.message), p2: (latestFailure.usage == null ? getSfHelperCopy2().text("/source_59c633b2c60e417971bb0e13") : '')}} /></p>
        )}
      </section>
    )
  }

  return (
    <div data-testid="harness-eval-panel" className="mt-6 w-full min-w-0 rounded-lg border border-border bg-bg-surface p-4">
      <div className="mb-2 flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-accent" />
        <h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_12942b5644eeb2395f376a05" /></h3>
        <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_e61f6fbc73f16ebdf8297e01" /></span>
      </div>
      {renderSplit('development', 'H4 Development')}
      {renderSplit('held-out', 'H4 Held-out')}
      {renderAdjudicationSplit('development', getSfSettingsCopy().text("/source_088bdc642cdfc20976fee0c3"))}
      {renderAdjudicationSplit('held-out', getSfSettingsCopy().text("/source_67abce4539ddca77e601c771"))}
      <H86StoryArcEvalPanel />
      <CreativeReliabilityEvalPanel />
      <Suspense fallback={null}>
        <RacesGatewayEvalPanel />
      </Suspense>

      <section className="border-t border-border pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_04543ab727f7b9b42ad9be92" /></h4>
          <button
            type="button"
            onClick={() => { void runCompressionMatrix() }}
            disabled={busy || compressionSaveBlocked || !isAIConfigReady(config)}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-500/10 px-2.5 py-1.5 text-xs text-sky-400 hover:bg-sky-500/20 disabled:opacity-40"
          >
            {compressionRunning
              ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
              : <Play className="h-3.5 w-3.5" />}
            {compressionRunning ? progress : <SfProjectMessage3 id="/source_7e53d4a24dc50b6e1c85001f" />}
          </button>
        </div>
        {!compressionRunning && (lastCompressionAttempt === 'unknown' || lastCompressionAttempt === 'prepared') &&
          <p role="status"><SfProjectMessage id="/source_11793e624a5ab7e8b332276d" /></p>}
        {compressionSaveBlocked && <button type="button" onClick={retryCompressionEvidenceSave}><SfProjectMessage id="/source_e11f0bf0c45b1946e6214342" /></button>}
        {compressionRecords.length > 0 && (
          <div data-testid="h17-context-compression-result" className="mt-3 overflow-x-auto">
            <table className="w-full text-[11px] text-text-secondary">
              <thead>
                <tr className="text-left text-text-muted">
                  <th><SfProjectMessage id="/source_6f949ac3522d3ba50b67045b" /></th><th><SfProjectMessage3 id="/source_932ec54e1387791214fa40a8" /></th><th><SfProjectMessage4 id="/source_a2d73771327b54683d0cd5c4" /></th><th><SfProjectMessage id="/source_7b82f5704fe3f26ead8ee99e" /></th><th><SfProjectMessage id="/source_c9b8004efa346f8a3bd04281" /></th><th><SfProjectMessage id="/source_5afe809ebb00a9e36acc66db" /></th><th><SfProjectMessage id="/source_653b123c956d3bcbafa7e5ec" /></th>
                </tr>
              </thead>
              <tbody>
                {compressionRecords.map(item => (
                  <tr key={item.variant} className="border-t border-border/50">
                    <td>{CONTEXT_VARIANT_LABELS[item.variant]}</td>
                    <td>{(item.aggregate.requiredFactRecall * 100).toFixed(1)}%</td>
                    <td>{(item.aggregate.constraintRecall * 100).toFixed(1)}%</td>
                    <td>{((item.aggregate.futureLeakageRate + item.aggregate.wrongWorldLeakageRate) * 100).toFixed(1)}%</td>
                    <td>{item.aggregate.generationInputTokens}</td>
                    <td>{item.aggregate.totalInputTokens}</td>
                    <td>{item.aggregate.modelCalls}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {compressionGate && (
              <p className={`mt-2 text-[11px] ${compressionGate.passed ? 'text-success' : 'text-error'}`}><SfProjectMessage id="/source_9cd3b913bc50bf4faeec9836" params={{p0: (compressionGate.passed ? 'PASS' : `FAIL · ${compressionGate.failures.join(', ')}`), p1: (' '), p2: ((compressionGate.generationInputReduction * 100).toFixed(1)), p3: (' '), p4: (compressionGate.totalInputMultiplier.toFixed(2))}} /></p>
            )}
          </div>
        )}
      </section>
      {error && <p className="mt-2 text-xs text-error">{error}</p>}
    </div>
  )
}
