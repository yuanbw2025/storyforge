import { getProjectCopy as getSfDialogCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfFeedbackText2 } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, LoaderCircle, Pause, Play, RotateCcw, Save, Upload } from 'lucide-react'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { hashCanonicalValue } from '../../lib/agent/run/hash'
import {
  cleanupStrandedCreativeReliabilityWorkspacesV1,
  createCreativeReliabilityBrowserDependenciesV1,
} from '../../lib/evals/creative-reliability/browser'
import {
  claimCreativeReliabilityHeldoutRunV1,
} from '../../lib/evals/creative-reliability/evidence'
import {
  CREATIVE_RELIABILITY_FIXTURE_SET_VERSION_V1,
  getCreativeReliabilityFixturesV1,
} from '../../lib/evals/creative-reliability/fixtures'
import {
  CREATIVE_RELIABILITY_VERIFIER_PROMPT_VERSION_V1,
} from '../../lib/evals/creative-reliability/protocol'
import {
  applyCreativeReliabilityReviewsToCheckpointV1,
  archiveCreativeReliabilityEvalCheckpointV1,
  clearCreativeReliabilityEvalCheckpointV1,
  exportCreativeReliabilityEvalCheckpointV1,
  importCreativeReliabilityEvalCheckpointV1,
  loadCreativeReliabilityEvalCheckpointArchivesV1,
  loadCreativeReliabilityEvalCheckpointV1,
  persistCreativeReliabilityEvalCheckpointV1,
  runCreativeReliabilityEvalV1,
  verifyCreativeReliabilityEvalCheckpointV1,
  type CreativeReliabilityEvalCheckpointV1,
} from '../../lib/evals/creative-reliability/runner'
import type {
  CreativeReliabilityBlindVerdictV1,
  CreativeReliabilityEvalSplitV1,
  CreativeReliabilityEvalVariantV1,
  CreativeReliabilityHumanReviewV1,
} from '../../lib/evals/creative-reliability/types'
import type { AIConfigPreset } from '../../lib/types'
import { APP_BUILD_ID } from '../../lib/version'
import {
  resolveAIConfigPresetV1,
  useAIConfigStore,
} from '../../stores/ai-config'
import { useDialog } from '../shared/Dialog'

const GENERATOR_PAIR_VERSION = 'crel-story-arc-paired-v1'


function defaultPresetId(presets: AIConfigPreset[], pattern: RegExp, exclude?: string): string {
  return presets.find(item => item.id !== exclude && pattern.test(`${item.name} ${item.config.model}`))?.id
    ?? presets.find(item => item.id !== exclude)?.id
    ?? ''
}

function attemptedSteps(checkpoint: CreativeReliabilityEvalCheckpointV1 | null): number {
  if (!checkpoint) return 0
  return checkpoint.cases.reduce((sum, item) => (
    sum + Object.keys(item.generations).length + Object.keys(item.verifications).length
  ), 0)
}

function downloadJson(raw: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function blindOrder(
  checkpoint: CreativeReliabilityEvalCheckpointV1,
  fixtureId: string,
): [CreativeReliabilityEvalVariantV1, CreativeReliabilityEvalVariantV1] {
  const nibble = Number.parseInt(checkpoint.checkpointHash.slice(-1), 16)
  const index = checkpoint.cases.findIndex(item => item.fixtureId === fixtureId)
  return (nibble + index) % 2 === 0
    ? ['baseline-direct', 'creative-reliability']
    : ['creative-reliability', 'baseline-direct']
}

function initialVerdict(output: string, label: 'A' | 'B'): CreativeReliabilityBlindVerdictV1 {
  return {
    label,
    willingToEdit: Boolean(output.trim()),
    estimatedEditMinutes: output.trim() ? 15 : 0,
    retainedRatio: output.trim() ? 0.7 : 0,
  }
}

function CandidateReview(props: {
  label: 'A' | 'B'
  output: string
  verdict: CreativeReliabilityBlindVerdictV1
  onChange: (value: CreativeReliabilityBlindVerdictV1) => void
}) {
  const sfProjectCopy = useSfProjectCopy()

  return (
    <div className="rounded-md border border-border bg-bg-base p-2">
      <h6 className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_7dc081a3f9bd8883d591d6e1" params={{p0: (props.label)}} /></h6>
      <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded bg-bg-elevated p-2 text-[10px] text-text-secondary">
        {props.output || <SfProjectMessage2 id="/source_fd1e035a954140e950a1cdeb" />}
      </pre>
      <label className="mt-2 flex items-center gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_ffe6152364c94f1c57124c22" params={{p0: (<input
          type="checkbox"
          aria-label={sfProjectCopy.text("/source_bef9f289994317d03e0d4106", {p0: (`${(props.label)}`)})}
          checked={props.verdict.willingToEdit}
          onChange={event => props.onChange({ ...props.verdict, willingToEdit: event.target.checked })}
        />)}} /></label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_227a9be18c3e7c487c3d16dd" params={{p0: (<input
            type="number"
            min={0}
            max={9_999}
            value={props.verdict.estimatedEditMinutes}
            onChange={event => props.onChange({
              ...props.verdict,
              estimatedEditMinutes: Math.max(0, Number(event.target.value) || 0),
            })}
            className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1 text-xs text-text-primary"
          />)}} /></label>
        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_cf9991fb621646ec2ace573c" params={{p0: (<input
            type="number"
            min={0}
            max={100}
            value={Math.round(props.verdict.retainedRatio * 100)}
            onChange={event => props.onChange({
              ...props.verdict,
              retainedRatio: Math.max(0, Math.min(1, (Number(event.target.value) || 0) / 100)),
            })}
            className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1 text-xs text-text-primary"
          />)}} /></label>
      </div>
    </div>
  )
}

export default function CreativeReliabilityEvalPanel() {
  useSfHelperLocale()

  const currentConfig = useAIConfigStore(state => state.config)
  const presets = useAIConfigStore(state => state.presets)
  const dialog = useDialog()
  const [generatorPresetId, setGeneratorPresetId] = useState('')
  const [verifierPresetId, setVerifierPresetId] = useState('')
  const [split, setSplit] = useState<CreativeReliabilityEvalSplitV1>('development')
  const [checkpoint, setCheckpoint] = useState<CreativeReliabilityEvalCheckpointV1 | null>(null)
  const [archives, setArchives] = useState<CreativeReliabilityEvalCheckpointV1[]>(() => (
    loadCreativeReliabilityEvalCheckpointArchivesV1()
  ))
  const [running, setRunning] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [reviewer, setReviewer] = useState('')
  const [verdictA, setVerdictA] = useState(() => initialVerdict('', 'A'))
  const [verdictB, setVerdictB] = useState(() => initialVerdict('', 'B'))
  const [preferred, setPreferred] = useState<'A' | 'B' | 'tie'>('tie')
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const stopRequested = useRef(false)

  useEffect(() => {
    setGeneratorPresetId(current => current || defaultPresetId(presets, /agnes-2\.5-flash|agnes.*2\.5/i))
    setVerifierPresetId(current => current || defaultPresetId(
      presets,
      /deepseek-v4-pro-260425|deepseek.*v4.*pro/i,
      generatorPresetId,
    ))
  }, [generatorPresetId, presets])

  useEffect(() => {
    const stored = loadCreativeReliabilityEvalCheckpointV1()
    if (!stored) return
    const fixtures = getCreativeReliabilityFixturesV1(stored.split)
    void verifyCreativeReliabilityEvalCheckpointV1(stored, fixtures).then(valid => {
      if (!valid) {
        setError(new SfProjectCopyText("/source_fc09e56d526ffe0754f643e8", '本机 CREL checkpoint 验签失败；请导出排查后清除。'))
        return
      }
      setCheckpoint(stored)
      setSplit(stored.split)
    })
  }, [setError])

  const generatorPreset = presets.find(item => item.id === generatorPresetId) ?? null
  const verifierPreset = presets.find(item => item.id === verifierPresetId) ?? null
  const generatorConfig = useMemo(() => (
    generatorPreset ? resolveAIConfigPresetV1(generatorPreset, currentConfig) : null
  ), [currentConfig, generatorPreset])
  const verifierConfig = useMemo(() => (
    verifierPreset ? resolveAIConfigPresetV1(verifierPreset, currentConfig) : null
  ), [currentConfig, verifierPreset])
  const fixtures = getCreativeReliabilityFixturesV1(checkpoint?.split ?? split)
  const record = checkpoint?.record ?? null
  const currentReviewCase = record?.cases.find(item => item.humanReview == null) ?? null
  const currentFixture = currentReviewCase
    ? fixtures.find(item => item.id === currentReviewCase.fixtureId) ?? null
    : null
  const currentBlindOrder = checkpoint && currentReviewCase
    ? blindOrder(checkpoint, currentReviewCase.fixtureId)
    : null
  const outputFor = (label: 'A' | 'B') => {
    if (!currentReviewCase || !currentBlindOrder) return ''
    const variant = currentBlindOrder[label === 'A' ? 0 : 1]
    return currentReviewCase.generations[variant].presentedText
  }

  useEffect(() => {
    setVerdictA(initialVerdict(outputFor('A'), 'A'))
    setVerdictB(initialVerdict(outputFor('B'), 'B'))
    setPreferred('tie')
    // outputFor intentionally derives from the newly selected case.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentReviewCase?.fixtureId, checkpoint?.checkpointHash])

  const run = async () => {
    setRunning(true)
    setError('')
    stopRequested.current = false
    try {
      const completedDevelopment = checkpoint?.status === 'completed' && checkpoint.split === 'development'
      if (checkpoint?.status === 'completed' && checkpoint.split === 'held-out') {
        throw new SfProjectCopyError("/source_7989a392f0febdc0fec79df3", 'sealed held-out 已完成，禁止创建第二次运行')
      }
      const resumeCheckpoint = completedDevelopment ? null : checkpoint
      if (completedDevelopment) {
        setArchives(await archiveCreativeReliabilityEvalCheckpointV1(
          checkpoint,
          getCreativeReliabilityFixturesV1(checkpoint.split),
        ))
      }
      if (!generatorConfig || !verifierConfig) throw new SfProjectCopyError("/source_53f6d2eaaa7912473efd4db1", '请先选择 generator 与独立 verifier 预设')
      if (!isAIConfigReady(generatorConfig) || !isAIConfigReady(verifierConfig)) {
        throw new SfProjectCopyError("/source_fe4c983d8c91f0284a2c554e", '所选预设缺少可用 API Key、Base URL 或模型')
      }
      if (generatorConfig.provider === verifierConfig.provider && generatorConfig.model === verifierConfig.model) {
        throw new SfProjectCopyError("/source_20eab1274d715b0f925b23ab", 'generator 与 verifier 必须使用不同 provider/model 身份')
      }
      const selectedFixtures = getCreativeReliabilityFixturesV1(resumeCheckpoint?.split ?? split)
      if (!resumeCheckpoint && split === 'held-out') {
        const confirmed = await dialog.confirm({
          title: renderSfFeedback(new SfFeedbackText2("/source_efd7b5bb6bbd031e068b7b70",'运行一次性封存集？')),
          message: renderSfFeedback(new SfFeedbackText2("/source_26118c8a60b81f5b759c89c0",'这 6 例结果只允许保留原样并运行一次，失败也不能清除后调参重跑。上限 30 次 API 调用。')),
          confirmText: renderSfFeedback(new SfFeedbackText2("/source_4eae0ee8610bfa5c28a0d167",'确认运行一次')),
          cancelText: renderSfFeedback(new SfFeedbackText2("/source_73573a6e4e01dbdc3366a418",'先不运行')),
          tone: 'danger',
        })
        if (!confirmed) return
      }
      const runId = resumeCheckpoint?.runId ?? `crel-${split}-${crypto.randomUUID()}`
      if ((resumeCheckpoint?.split ?? split) === 'held-out') {
        claimCreativeReliabilityHeldoutRunV1({
          runId,
          fixtureSetHash: await hashCanonicalValue(selectedFixtures),
        })
      }
      if (resumeCheckpoint && (
        resumeCheckpoint.generator.provider !== generatorConfig.provider
        || resumeCheckpoint.generator.model !== generatorConfig.model
        || resumeCheckpoint.verifier.provider !== verifierConfig.provider
        || resumeCheckpoint.verifier.model !== verifierConfig.model
      )) throw new SfProjectCopyError("/source_e9b2ff59ea3de56b4cba2dd9", '当前预设与 checkpoint 冻结模型身份不一致')
      await cleanupStrandedCreativeReliabilityWorkspacesV1(runId)
      const next = await runCreativeReliabilityEvalV1({
        suiteVersion: CREATIVE_RELIABILITY_FIXTURE_SET_VERSION_V1,
        runId,
        codeRevision: resumeCheckpoint?.codeRevision ?? APP_BUILD_ID,
        fixtures: selectedFixtures,
        generator: resumeCheckpoint?.generator ?? {
          provider: generatorConfig.provider,
          model: generatorConfig.model,
          promptVersion: GENERATOR_PAIR_VERSION,
        },
        verifier: resumeCheckpoint?.verifier ?? {
          provider: verifierConfig.provider,
          model: verifierConfig.model,
          promptVersion: CREATIVE_RELIABILITY_VERIFIER_PROMPT_VERSION_V1,
        },
        parameters: { temperature: 0.55, maxOutputTokens: 6_000 },
        dependencies: createCreativeReliabilityBrowserDependenciesV1({
          generatorConfig,
          verifierConfig,
        }),
        ...(resumeCheckpoint ? { resumeFrom: resumeCheckpoint } : {}),
        onCheckpoint: async value => {
          await persistCreativeReliabilityEvalCheckpointV1(value)
          setCheckpoint(value)
          if (stopRequested.current) throw new Error('CREL_RUN_STOPPED')
        },
      })
      setCheckpoint(next)
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      setError(message === 'CREL_RUN_STOPPED'
        ? new SfFeedbackText("/source_7a35390f71a7813b931f0914", '已在当前 API 调用完成并保存证据后停止；可以继续。')
        : message)
    } finally {
      setRunning(false)
    }
  }

  const reset = async () => {
    if (!checkpoint) return
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText2("/source_40b708713d403969071309fc",`清除 ${sfFeedbackP0} checkpoint？`,{p0:sfFeedbackP0}))(`${(checkpoint.split)}`)),
      message: checkpoint.split === 'held-out' ? renderSfFeedback(new SfFeedbackText2("/source_5fda9726c46533bbe4e09152",'封存集运行声明不会被清除；删除 checkpoint 后不能重新运行，请务必先下载。')) : renderSfFeedback(new SfFeedbackText2("/source_1a86d5eeb512273a808ffb97",'请先下载需要保留的证据。development 可重新运行。')),
      confirmText: renderSfFeedback(new SfFeedbackText2("/source_944b10b781ef0f7711ec4ef0",'清除 checkpoint')),
      cancelText: getSfDialogCopy().text('/source_7bc9a1cfca9100cb8ca36374'),
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      await clearCreativeReliabilityEvalCheckpointV1(checkpoint.runId)
      setCheckpoint(null)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const exportCheckpoint = async () => {
    if (!checkpoint) return
    try {
      downloadJson(
        await exportCreativeReliabilityEvalCheckpointV1(checkpoint, fixtures),
        `storyforge-crel-${checkpoint.split}-${checkpoint.status}-${Date.now()}.json`,
      )
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const exportLatestArchive = async () => {
    const archived = archives[0]
    if (!archived) return
    try {
      downloadJson(
        await exportCreativeReliabilityEvalCheckpointV1(
          archived,
          getCreativeReliabilityFixturesV1(archived.split),
        ),
        `storyforge-crel-${archived.split}-archived-${archived.runId}.json`,
      )
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const importFile = async (file: File) => {
    try {
      const raw = await file.text()
      const parsed = JSON.parse(raw) as { split?: CreativeReliabilityEvalSplitV1 }
      if (parsed.split !== 'development' && parsed.split !== 'held-out') throw new SfProjectCopyError("/source_d43a9fac00c0900a1adc026f", 'CREL split 无效')
      const imported = await importCreativeReliabilityEvalCheckpointV1(
        raw,
        getCreativeReliabilityFixturesV1(parsed.split),
      )
      await persistCreativeReliabilityEvalCheckpointV1(imported)
      setCheckpoint(imported)
      setSplit(imported.split)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const saveReview = async () => {
    if (!checkpoint || !record || !currentReviewCase || !currentBlindOrder || !reviewer.trim()) return
    try {
      const reviewerIdHash = await hashCanonicalValue(reviewer.trim())
      const existingReviewer = record.cases.find(item => item.humanReview)?.humanReview?.reviewerIdHash
      if (existingReviewer && existingReviewer !== reviewerIdHash) {
        throw new SfProjectCopyError("/source_01a49ac9a751fd1799e790a2", '请使用与已有盲评相同的复核者标识')
      }
      const reviews = Object.fromEntries(record.cases.flatMap(item => (
        item.humanReview ? [[item.fixtureId, item.humanReview] as const] : []
      )))
      reviews[currentReviewCase.fixtureId] = {
        reviewerIdHash,
        completedAt: Date.now(),
        blindOrder: currentBlindOrder,
        verdicts: [verdictA, verdictB],
        preferred,
      } satisfies CreativeReliabilityHumanReviewV1
      const next = await applyCreativeReliabilityReviewsToCheckpointV1({
        checkpoint,
        fixtures,
        reviews,
      })
      await persistCreativeReliabilityEvalCheckpointV1(next)
      setCheckpoint(next)
      setError('')
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }
  }

  const aggregate = record?.aggregate
  const reviewedCount = record?.cases.filter(item => item.humanReview != null).length ?? 0

  return (
    <section data-testid="crel-eval-panel" className="border-t border-border pt-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_b69932fc02fd6aa5dca19a01" /></h4>
          <p className="mt-1 text-[10px] text-text-muted">
            <SfProjectMessage id="/source_826a8467e61fc9762173d55f" /></p>
          <p className="mt-1 text-[10px] text-text-muted">
            <SfProjectMessage id="/source_5ed334da7560389add258462" /></p>
        </div>
        <div className="flex gap-2">
          {running && (
            <button
              type="button"
              data-testid="crel-stop"
              onClick={() => { stopRequested.current = true }}
              className="inline-flex items-center gap-1 rounded-md bg-warning/10 px-2.5 py-1.5 text-xs text-warning"
            ><SfProjectMessage id="/source_bb4507f7c171c952d6e97a55" params={{p0: (<Pause className="h-3.5 w-3.5" />)}} /></button>
          )}
          <button
            type="button"
            data-testid="crel-run"
            onClick={() => { void run() }}
            disabled={running || checkpoint?.split === 'held-out' && checkpoint.status === 'completed'}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-400 disabled:opacity-40"
          >
            {running ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {running
              ? `${attemptedSteps(checkpoint)}/24`
              : checkpoint?.status === 'completed' && checkpoint.split === 'development'
                ? <SfProjectMessage2 id="/source_e11cc5b7cf87688aa08f6a37" />
                : checkpoint && checkpoint.status !== 'completed' ? <SfProjectMessage5 id="/source_8e906f4df5a94351333b7896" /> : <SfProjectMessage3 id="/source_7e53d4a24dc50b6e1c85001f" />}
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_2415e5219c0c628f03d2369d" params={{p0: (<select
            data-testid="crel-split"
            value={checkpoint?.split ?? split}
            disabled={running || checkpoint != null}
            onChange={event => setSplit(event.target.value as CreativeReliabilityEvalSplitV1)}
            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
          >
            <option value="development"><SfProjectMessage id="/source_94b0ad3b3caac96ef8d78c3d" /></option>
            <option value="held-out"><SfProjectMessage id="/source_83f67854516510bc602d0817" /></option>
          </select>)}} /></label>
        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_85cbc4731992835aeeb20833" params={{p0: (<select
            data-testid="crel-generator"
            value={generatorPresetId}
            disabled={running || checkpoint != null}
            onChange={event => setGeneratorPresetId(event.target.value)}
            className="mt-1 w-full rounded border border-border bg-bg-base px-2 py-1.5 text-xs text-text-primary"
          >
            <option value=""><SfProjectMessage4 id="/source_fee1e44469747a3414d3adcc" /></option>
            {presets.map(item => <option key={item.id} value={item.id}>{item.name} · {item.config.model}</option>)}
          </select>)}} /></label>
        <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_20cf48f3dcab0c51e958a603" params={{p0: (<select
            data-testid="crel-verifier"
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
            <span><SfProjectMessage id="/source_1a257b73bf0b373dc5d2dc9f" params={{p0: (attemptedSteps(checkpoint))}} /></span>
            <span>{checkpoint.split}</span>
            <span>{checkpoint.generator.model} → {checkpoint.verifier.model}</span>
          </div>
          {aggregate && (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-[10px]">
                <thead className="text-text-muted"><tr><th><SfProjectMessage id="/source_6f949ac3522d3ba50b67045b" /></th><th><SfProjectMessage id="/source_f558463f1f3f85af631fa5bb" /></th><th><SfProjectMessage id="/source_62dfd6ee4d877cbe4dfb673f" /></th><th><SfProjectMessage id="/source_9d7e9f6f2f2bbc2e5f3319ec" /></th><th><SfProjectMessage id="/source_87dc6046b48e100b39943e44" /></th><th><SfProjectMessage id="/source_becb5df9dbcbfe121f736487" /></th><th><SfProjectMessage3 id="/source_613bad0b175bfec467d58d0e" /></th></tr></thead>
                <tbody>
                  <tr className="border-t border-border/50">
                    <td><SfProjectMessage id="/source_5232efda5d85f50a08958db7" /></td>
                    <td>{(aggregate.baselineDirect.editableArtifactRate * 100).toFixed(0)}%</td>
                    <td>{(aggregate.baselineDirect.adoptableRate * 100).toFixed(0)}%</td>
                    <td>{aggregate.baselineDirect.averageArtifactModelCalls.toFixed(2)}</td>
                    <td>{aggregate.baselineDirect.tokensPerAdoptableArtifact?.toFixed(0) ?? '—'}</td>
                    <td>{(aggregate.baselineDirect.semanticScore * 100).toFixed(0)}%</td>
                    <td>{(aggregate.baselineDirect.narrativeProgressRate * 100).toFixed(0)}%</td>
                  </tr>
                  <tr className="border-t border-border/50">
                    <td><SfProjectMessage id="/source_6f4185278bb92c92284e4efa" /></td>
                    <td>{(aggregate.creativeReliability.editableArtifactRate * 100).toFixed(0)}%</td>
                    <td>{(aggregate.creativeReliability.adoptableRate * 100).toFixed(0)}%</td>
                    <td>{aggregate.creativeReliability.averageArtifactModelCalls.toFixed(2)}</td>
                    <td>{aggregate.creativeReliability.tokensPerAdoptableArtifact?.toFixed(0) ?? '—'}</td>
                    <td>{(aggregate.creativeReliability.semanticScore * 100).toFixed(0)}%</td>
                    <td>{(aggregate.creativeReliability.narrativeProgressRate * 100).toFixed(0)}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {record && (
            <div className="mt-2 space-y-1">
              <p data-testid="crel-machine-gate" className={record.machineGate.passed ? 'text-success' : 'text-error'}><SfProjectMessage id="/source_79960a8536a037d67ba87c59" params={{p0: (record.machineGate.passed ? 'PASS' : `FAIL · ${record.machineGate.failures.join(', ')}`)}} /></p>
              <p data-testid="crel-community-gate" className={record.communityGate.passed ? 'text-success' : 'text-warning'}><SfProjectMessage id="/source_4a9fcf89882957e784a24dca" params={{p0: (record.communityGate.passed ? 'PASS' : getSfHelperCopy().text("/source_568e207410e9119703e4fd8e",{p0:(`${(record.communityGate.failures.join(', '))}`)}))}} /></p>
            </div>
          )}
          <p className="mt-2 break-all font-mono text-[10px] text-text-muted"><SfProjectMessage id="/source_4dd6271a76fa23ce373b6b04" params={{p0: (checkpoint.checkpointHash)}} /></p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button type="button" onClick={() => { void exportCheckpoint() }} className="inline-flex items-center gap-1 text-accent"><SfProjectMessage id="/source_e6944bcee88a7b72857a2247" params={{p0: (<Download className="h-3 w-3" />)}} /></button>
            <button type="button" onClick={() => { void reset() }} className="inline-flex items-center gap-1 text-error"><SfProjectMessage id="/source_866907d5073e7907fd485aa3" params={{p0: (<RotateCcw className="h-3 w-3" />)}} /></button>
            {archives.length > 0 && (
              <button type="button" onClick={() => { void exportLatestArchive() }} className="inline-flex items-center gap-1 text-text-muted"><SfProjectMessage id="/source_45ec4d62f33b45322aa85268" params={{p0: (<Download className="h-3 w-3" />), p1: (archives.length)}} /></button>
            )}
          </div>
        </div>
      )}

      {checkpoint?.status === 'completed' && record && currentReviewCase && currentFixture && (
        <div data-testid="crel-human-review" className="mt-3 rounded-md border border-border bg-bg-base p-3">
          <h5 className="text-xs font-medium text-text-primary"><SfProjectMessage id="/source_b49553de26d471ce7d4cec12" params={{p0: (reviewedCount)}} /></h5>
          <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_ae595119e6c6e7ade1b18017" /></p>
          <div className="mt-2 rounded bg-bg-elevated p-2 text-[10px] text-text-secondary">
            <p>{currentFixture.projectName} · {currentFixture.authorRequest}</p>
            <p className="mt-1"><SfProjectMessage id="/source_165d275b2540c9b2ef3be253" params={{p0: (currentFixture.worldRules || getSfHelperCopy().text("/source_756762e293f2aaffb9590f45"))}} /></p>
            <p className="mt-1"><SfProjectMessage id="/source_16eb37427f1ef9e784863564" params={{p0: (currentFixture.requiredFacts.map(item => item.description).join('；'))}} /></p>
          </div>
          <label className="mt-2 block text-[10px] text-text-muted"><SfProjectMessage id="/source_d9caa7ad7fcaedbdcc0589ad" params={{p0: (<input
              data-testid="crel-reviewer"
              value={reviewer}
              onChange={event => setReviewer(event.target.value)}
              className="mt-1 w-full rounded border border-border bg-bg-elevated px-2 py-1.5 text-xs text-text-primary"
            />)}} /></label>
          <div className="mt-2 grid gap-2 lg:grid-cols-2">
            <CandidateReview label="A" output={outputFor('A')} verdict={verdictA} onChange={setVerdictA} />
            <CandidateReview label="B" output={outputFor('B')} verdict={verdictB} onChange={setVerdictB} />
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_5c99823d92c8295ada134e1d" params={{p0: (<select
                value={preferred}
                onChange={event => setPreferred(event.target.value as 'A' | 'B' | 'tie')}
                className="ml-2 rounded border border-border bg-bg-elevated px-2 py-1 text-xs text-text-primary"
              >
                <option value="A"><SfProjectMessage id="/source_dfadfd4ac9b1c6026dfd48d4" /></option>
                <option value="B"><SfProjectMessage id="/source_c758d4fa2c6b9cac5ddf1c7b" /></option>
                <option value="tie"><SfProjectMessage id="/source_eff519ae471f0f2c1be2eb14" /></option>
              </select>)}} /></label>
            <button
              type="button"
              data-testid="crel-save-review"
              disabled={!reviewer.trim()}
              onClick={() => { void saveReview() }}
              className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-400 disabled:opacity-40"
            ><SfProjectMessage id="/source_eadbf5bab9e77bd0ee1f2bcc" params={{p0: (<Save className="h-3.5 w-3.5" />)}} /></button>
          </div>
        </div>
      )}

      {checkpoint?.status === 'completed' && record && !currentReviewCase && (
        <p data-testid="crel-human-complete" className="mt-3 text-[11px] text-success">
          <SfProjectMessage id="/source_307e827a09328c1a1d71bbe2" /></p>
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
        disabled={running}
        onClick={() => fileInputRef.current?.click()}
        className="mt-2 inline-flex items-center gap-1 text-[10px] text-text-muted disabled:opacity-40"
      ><SfProjectMessage id="/source_30cea7323a138ef7a4b72da8" params={{p0: (<Upload className="h-3 w-3" />)}} /></button>
      {error && <p data-testid="crel-error" className="mt-2 text-[11px] text-error">{error}</p>}
    </section>
  )
}
