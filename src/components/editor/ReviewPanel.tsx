import ConsistencyFindingText, { ConsistencyFindingNotice } from './ConsistencyFindingText'
import { getLang, useTranslation } from '../../i18n'
import { displayQualityReview, type QualityReviewKey, type QualityReviewFailureNotice } from '../../i18n/quality-review'
import { QualityReviewError } from '../../i18n/quality-review-error'
import type { MessageParams } from '../../i18n/types'
import QualityReviewFailure from './QualityReviewFailure'
/**
 * 质量审校面板 — Phase F
 *
 * 集成三套质量检测：审校(F1)、去AI味(F2)、追读力(F3)
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { liveQuery } from 'dexie'
import { X, ShieldCheck, Bot, TrendingUp, Loader2, ScanSearch } from 'lucide-react'
import { describeResolvedAIRequestSettingsV1, resolveRequestConfig, type ChatResult } from '../../lib/ai/client'
import { prepareModelCapacityV1 } from '../../lib/ai/model-capacity'
import { executeRegisteredAIEntryV1 } from '../../lib/agent/formal-ai-entry'
import { useReviewResultStore, selectChapterReview, type ReviewTab } from '../../stores/review-result'
import {
  type ConsistencyAuditMode,
  type ConsistencyAuditResult,
} from '../../lib/ai/adapters/consistency-audit-adapter'
import {
  toConsistencyAuditResult,
  type ConsistencyAgentRun,
} from '../../lib/agent/consistency-agent'
import { AgentTeamBudgetTracker } from '../../lib/agent/team-budget'
import { runDurableConsistencyAuditV1 } from '../../lib/agent/run/consistency-audit-durable'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { useAIConfigStore } from '../../stores/ai-config'
import { runWholeChapterQualityReviewV1, readLatestWholeChapterQualityReviewV1, type DurableQualityReviewV1 } from '../../lib/agent/run/quality-review-durable'
import type { QualityReviewModeV1 } from '../../lib/prose/quality-review'
import { captureWorkspaceContentRevisionV1 } from '../../lib/authoring/content-revision'
import { db } from '../../lib/db/schema'
import { createWholeChapterQualityCallV1, createQualityRevisionCallV1 } from '../../lib/prose/quality-transport'
import { WholeQualityReportView, QualityRevisionScopeControls, QualityRevisionComparisonView } from './QualityReviewViews'
import { runQualityRevisionV1, readLatestQualityRevisionV1, readLatestUnfinishedQualityRevisionV1, adoptQualityRevisionV1, rejectQualityRevisionV1, abandonQualityRevisionV1, type QualityRevisionViewV1, type QualityRevisionRecoveryV1 } from '../../lib/agent/run/quality-revision-durable'

interface Props {
  projectId: number
  /** 当前章节 id — 审校结果按章缓存到 store，收起/切标签不丢（bug G7 / B1） */
  chapterId: number
  /** NS-6：审计证据需用它做世界隔离 + 召回定位（多世界正确性） */
  outlineNodeId?: number | null
  worldGroupId?: number | null
  chapterContent: string
  chapterTitle: string
  worldContext: string
  characterContext: string
  prevChapterSummary: string
  nextChapterSummary: string
  foreshadowContext: string
  stateContext: string
  onClose: () => void
  consistencyRun?: ConsistencyAgentRun | null
  consistencyCurrent?: boolean
  onConsistencyRun?: (run: ConsistencyAgentRun) => void
  onBeforeConsistencyRun?: () => Promise<void>
  onQualityRevisionAdopted?: () => Promise<void>
  qualityConfigOverride?: import('../../lib/types').AIConfig
  qualityGenerationOverrides?: { temperature?: number; maxTokens?: number }
  qualityAuthorRequest?: string
}

type TabType = ReviewTab

const TABS: { key: TabType; label: QualityReviewKey; icon: typeof ShieldCheck }[] = [
  { key: 'consistency', label: 'tabConsistency', icon: ScanSearch },
  { key: 'review', label: 'tabReview', icon: ShieldCheck },
  { key: 'antiAI', label: 'tabStyle', icon: Bot },
  { key: 'readability', label: 'tabReadability', icon: TrendingUp },
]

interface TargetFailure extends QualityReviewFailureNotice { target: string }
const READ_KINDS = ['version', 'report', 'revision'] as const
type ReadKind = typeof READ_KINDS[number]

export default function ReviewPanel(props: Props) {
  const { lang } = useTranslation()
  const q = (key: QualityReviewKey, params?: MessageParams) => displayQualityReview(lang, key, params)
  const { projectId, chapterId, outlineNodeId, worldGroupId, chapterContent, chapterTitle,
    onClose } = props

  const targetKey = `${projectId}:${chapterId}:${worldGroupId ?? 'default'}`
  const targetSession = useRef({ key: targetKey, epoch: 0 })
  if (targetSession.current.key !== targetKey) targetSession.current = { key: targetKey, epoch: targetSession.current.epoch + 1 }
  const sessionTarget = `${targetKey}#${targetSession.current.epoch}`
  const [auditMode, setAuditMode] = useState<ConsistencyAuditMode>('fast')
  const [consistencyRunning, setConsistencyRunning] = useState(false)
  const [consistencyError, setConsistencyError] = useState<TargetFailure | null>(null)
  const incomingConsistency = props.consistencyRun?.candidate.projectId === projectId
    && props.consistencyRun.candidate.chapterId === chapterId
    && (props.consistencyRun.candidate.worldGroupId ?? null) === (worldGroupId ?? null) ? props.consistencyRun : null
  const [localConsistencyRead, setLocalConsistencyRead] = useState<{ target: string; run: ConsistencyAgentRun | null }>(() => ({ target: sessionTarget, run: incomingConsistency }))
  const localConsistencyRun = localConsistencyRead.target === sessionTarget ? localConsistencyRead.run : null

  // 结果与当前标签都存 store（按 chapterId），故收起再展开 / 切一级标签回来都还在
  const cached = useReviewResultStore(selectChapterReview(chapterId))
  const {
    consistency: consistencyResult,
    activeTab,
  } = cached
  const setConsistency = useReviewResultStore(s => s.setConsistency)
  const setActiveTab = (tab: TabType) => useReviewResultStore.getState().setActiveTab(chapterId, tab)

  useEffect(() => {
    setLocalConsistencyRead({ target: sessionTarget, run: incomingConsistency })
    if (incomingConsistency) setConsistency(chapterId, toConsistencyAuditResult(incomingConsistency.candidate))
  }, [chapterId, sessionTarget, incomingConsistency, setConsistency])

  const [qualityRead, setQualityRead] = useState<{ target: string; reports: Partial<Record<QualityReviewModeV1, DurableQualityReviewV1>> } | null>(null)
  const [qualityRunning, setQualityRunning] = useState(false)
  const [qualityError, setQualityError] = useState<TargetFailure | null>(null)
  const qualityGeneration = useRef(0)
  const qualityTarget = useRef('')
  const qualityAbort = useRef<AbortController | null>(null)
  const consistencyAbort = useRef<AbortController | null>(null)
  qualityTarget.current = sessionTarget
  const qualityReports = qualityRead?.target === qualityTarget.current ? qualityRead.reports : {}
  const [readFailures, setReadFailures] = useState<Partial<Record<ReadKind, TargetFailure>>>({})
  const [readAttempts, setReadAttempts] = useState({ version: 0, report: 0, revision: 0 })
  const visibleReadFailures = READ_KINDS.filter(kind => readFailures[kind]?.target === qualityTarget.current)
  const readBlocked = visibleReadFailures.length > 0
  const [revisionHash, setRevisionHash] = useState('')
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    const target = qualityTarget.current
    void (async () => {
      const scope = await resolveScopeLike(projectId)
      if (!active) return
      const subscription = liveQuery(() => Promise.all([
        db.works.get(scope.workId),
        captureWorkspaceContentRevisionV1({ scope, worldGroupId: worldGroupId ?? null }),
      ])).subscribe({
        next: ([work, revision]) => { if (active) {
          setRevisionHash(`${revision.vectorHash}:${JSON.stringify(work)}`)
          setReadFailures(value => { if (value.version?.target !== target) return value; const next = { ...value }; delete next.version; return next })
        } },
        error: error => { if (active) setReadFailures(value => ({ ...value, version: { target, key: 'failureVersionRead', cause: error } })) },
      })
      unsubscribe = () => subscription.unsubscribe()
    })().catch(error => { if (active) setReadFailures(value => ({ ...value, version: { target, key: 'failureVersionRead', cause: error } })) })
    return () => { active = false; unsubscribe?.() }
  }, [projectId, chapterId, worldGroupId, readAttempts.version])
  const mode: QualityReviewModeV1 = activeTab === 'antiAI' ? 'style' : activeTab === 'readability' ? 'readability' : 'quality'
  const reviewRequestKey = `${projectId}:${chapterId}:${mode}`
  const reviewRequestSource = props.qualityAuthorRequest ?? ''
  const [reviewRequests, setReviewRequests] = useState<Record<string, { source: string; text: string }>>({})
  const reviewRequestDraft = reviewRequests[reviewRequestKey]
  const reviewAuthorRequest = reviewRequestDraft?.source === reviewRequestSource ? reviewRequestDraft.text : reviewRequestSource
  const [selectedIssues, setSelectedIssues] = useState<string[]>([])
  const [extraParagraphs, setExtraParagraphs] = useState<number[]>([])
  const [protectedText, setProtectedText] = useState('')
  const [revisionRead, setRevisionRead] = useState<{ target: string; view: QualityRevisionViewV1 | null; recovery: QualityRevisionRecoveryV1 | null } | null>(null)
  // A pending read for another chapter must never expose the previous target's actions.
  const revisionView = revisionRead?.target === qualityTarget.current ? revisionRead.view : null
  const revisionRecovery = revisionRead?.target === qualityTarget.current ? revisionRead.recovery : null
  const [revisionBusy, setRevisionBusy] = useState(false)
  const [revisionError, setRevisionError] = useState<TargetFailure | null>(null)
  useLayoutEffect(() => {
    qualityAbort.current = null; consistencyAbort.current = null
    setQualityRunning(false); setConsistencyRunning(false); setRevisionBusy(false)
    return () => { qualityAbort.current?.abort(); consistencyAbort.current?.abort() }
  }, [sessionTarget])
  const selectedReportHash = qualityReports[mode]?.report.artifactHash
  const revisionRequestKey = `${reviewRequestKey}:${selectedReportHash ?? ''}`
  const [revisionRequests, setRevisionRequests] = useState<Record<string, string>>({})
  const revisionAuthorRequest = revisionRequests[revisionRequestKey] ?? ''
  useEffect(() => { setSelectedIssues([]); setExtraParagraphs([]); setProtectedText('') }, [chapterId, selectedReportHash])
  useEffect(() => {
    if (revisionBusy) return
    let active = true
    const target = qualityTarget.current
    void resolveScopeLike(projectId).then(scope => Promise.all([readLatestQualityRevisionV1({ scope, chapterId }), readLatestUnfinishedQualityRevisionV1({ scope, chapterId })]))
      .then(([view, recovery]) => { if (active) {
        setRevisionRead({ target, view, recovery })
        setReadFailures(value => { if (value.revision?.target !== target) return value; const next = { ...value }; delete next.revision; return next })
      } })
      .catch(error => { if (active) setReadFailures(value => ({ ...value, revision: { target, key: 'failureRevisionRead', cause: error } })) })
    return () => { active = false }
  }, [projectId, chapterId, worldGroupId, chapterContent, revisionHash, revisionBusy, readAttempts.revision])
  useEffect(() => {
    if (qualityRunning) return
    let active = true
    const generation = ++qualityGeneration.current
    const target = qualityTarget.current
    void (async () => {
      const scope = await resolveScopeLike(projectId)
      const reports = await Promise.all((['quality', 'style', 'readability'] as const).map(async reviewMode => [reviewMode, await readLatestWholeChapterQualityReviewV1({ scope, chapterId, mode: reviewMode })] as const))
      if (active && generation === qualityGeneration.current && qualityTarget.current === target) {
        setQualityRead({ target, reports: Object.fromEntries(reports.filter(([, report]) => report)) })
        setReadFailures(value => { if (value.report?.target !== target) return value; const next = { ...value }; delete next.report; return next })
      }
    })().catch(error => { if (active) setReadFailures(value => ({ ...value, report: { target, key: 'failureReportRead', cause: error } })) })
    return () => { active = false }
  }, [projectId, chapterId, worldGroupId, chapterContent, qualityRunning, revisionHash, readAttempts.report])

  const handleRunQuality = async () => {
    const locale = getLang()
    if (qualityAbort.current || readBlocked) return
    const controller = new AbortController()
    qualityAbort.current = controller
    const generation = ++qualityGeneration.current
    const target = qualityTarget.current
    setQualityError(null); setQualityRunning(true)
    try {
      if (outlineNodeId == null) throw new QualityReviewError('errorOutline')
      await props.onBeforeConsistencyRun?.()
      if (qualityTarget.current !== target || controller.signal.aborted) return
      const scope = await resolveScopeLike(projectId)
      const result = await runWholeChapterQualityReviewV1({ locale, scope, chapterId, outlineNodeId, worldGroupId: worldGroupId ?? null, mode,
        configOverride: props.qualityConfigOverride, generationOverrides: props.qualityGenerationOverrides, authorRequest: reviewAuthorRequest, signal: controller.signal,
        call: createWholeChapterQualityCallV1(projectId, mode, controller.signal),
      })
      if (generation === qualityGeneration.current && qualityTarget.current === target) setQualityRead(value => ({ target, reports: { ...(value?.target === target ? value.reports : {}), [mode]: result } }))
    } catch (error) { if (generation === qualityGeneration.current && qualityTarget.current === target) setQualityError({ target, key: controller.signal.aborted ? 'failureQualityStopped' : 'failureQuality', cause: error }) }
    finally { if (qualityAbort.current === controller) { qualityAbort.current = null; setQualityRunning(false) } }
  }

  const handleRunConsistency = async () => {
    const locale = getLang()
    if (consistencyAbort.current || readBlocked) return
    const target = qualityTarget.current
    setConsistencyError(null)
    setConsistencyRunning(true)
    const controller = new AbortController()
    consistencyAbort.current = controller
    try {
      await props.onBeforeConsistencyRun?.()
      if (controller.signal.aborted || qualityTarget.current !== target) return
      const config = useAIConfigStore.getState().config
      const meta = {
        category: auditMode === 'fast' ? 'review.consistency.fast' : 'review.consistency.deep',
        projectId,
        contextOverflowPolicy: 'reject' as const,
        transportRetryPolicy: 'none' as const,
      }
      const resolved = resolveRequestConfig(config, meta)
      const resolution = { ...resolved, config: await prepareModelCapacityV1(resolved.config) }
      const savedChapter = await db.chapters.get(chapterId)
      if (!savedChapter) throw new QualityReviewError('errorConsistencyChapter')
      const budget = new AgentTeamBudgetTracker(
        useAIConfigStore.getState().agentTeamBudgetProfile,
      )
      const result = await runDurableConsistencyAuditV1({
        locale,
        scope: await resolveScopeLike(projectId),
        chapterId,
        outlineNodeId,
        worldGroupId: worldGroupId ?? null,
        chapterTitle,
        chapterContent: savedChapter.content ?? '',
        mode: auditMode,
        provider: resolution.config.provider,
        model: resolution.config.model,
        modelConfig: resolution.config,
        requestSettings: describeResolvedAIRequestSettingsV1(resolution, false, { responseFormat: 'json_object' }),
        budget,
        call: async messages => {
          const delivery: ChatResult = {}
          const raw = await executeRegisteredAIEntryV1('prose.review.consistency', messages, resolution.config, {
            ...meta, category: auditMode === 'fast' ? 'review.consistency.fast' : 'review.consistency.deep',
          },
            controller.signal, delivery, { responseFormat: 'json_object' }, resolution)
          return { raw, completion: delivery.finishReason === 'stop' ? 'complete' : 'incomplete', finishReason: delivery.finishReason }
        },
      })
      if (controller.signal.aborted || qualityTarget.current !== target) return
      const { run, candidate } = result
      setLocalConsistencyRead({ target, run })
      setConsistency(chapterId, toConsistencyAuditResult(candidate))
      props.onConsistencyRun?.(run)
    } catch (error) {
      if (!controller.signal.aborted && qualityTarget.current === target) setConsistencyError({ target, key: 'failureConsistency', cause: error })
    } finally {
      if (consistencyAbort.current === controller) {
        consistencyAbort.current = null
        setConsistencyRunning(false)
      }
    }
  }

  const handleRun = () => {
    if (activeTab === 'consistency') void handleRunConsistency()
    else void handleRunQuality()
  }
  const qualityResult = qualityReports[mode]
  const currentResult = activeTab === 'consistency' ? consistencyResult : qualityResult
  const consistencyMeta = localConsistencyRun?.candidate

  const handleRevision = async () => {
    const locale = getLang()
    if (readBlocked || qualityAbort.current || !qualityResult?.current || outlineNodeId == null) return
    const controller = new AbortController(); qualityAbort.current = controller
    const target = qualityTarget.current
    setRevisionBusy(true); setRevisionError(null)
    try {
      await props.onBeforeConsistencyRun?.()
      if (qualityTarget.current !== target || controller.signal.aborted) return
      const scope = await resolveScopeLike(projectId)
      const view = await runQualityRevisionV1({ locale, scope, chapterId, outlineNodeId, worldGroupId: worldGroupId ?? null, mode, reportRunId: qualityResult.runId, reportHash: qualityResult.report.artifactHash, selectedIssueIds: selectedIssues, additionalParagraphs: extraParagraphs, protectedQuotes: protectedText.split('\n').filter(line => line.trim()), authorRequest: revisionAuthorRequest, signal: controller.signal, configOverride: props.qualityConfigOverride, generationOverrides: props.qualityGenerationOverrides,
        revise: createQualityRevisionCallV1(projectId, 'revision', controller.signal),
        recheck: createQualityRevisionCallV1(projectId, 'recheck', controller.signal),
      })
      if (qualityTarget.current === target) setRevisionRead({ target, view, recovery: null })
    } catch (error) { if (qualityTarget.current === target) setRevisionError({ target, key: 'failureRevision', cause: error }) }
    finally { if (qualityAbort.current === controller) { qualityAbort.current = null; setRevisionBusy(false) } }
  }

  const decideRevision = async (adopt: boolean) => {
    const candidate = revisionView?.candidate
    if (!candidate || revisionBusy || readBlocked) return
    const target = qualityTarget.current
    setRevisionBusy(true); setRevisionError(null)
    try {
      await props.onBeforeConsistencyRun?.()
      if (qualityTarget.current !== target) return
      const scope = await resolveScopeLike(projectId)
      if (qualityTarget.current !== target) return
      if (adopt) {
        await adoptQualityRevisionV1({ scope, candidate })
        if (qualityTarget.current === target) await props.onQualityRevisionAdopted?.()
      } else await rejectQualityRevisionV1({ scope, candidate })
      const view = await readLatestQualityRevisionV1({ scope, chapterId })
      if (qualityTarget.current === target) setRevisionRead({ target, view, recovery: null })
    } catch (error) { if (qualityTarget.current === target) setRevisionError({ target, key: 'failureDecision', cause: error }) }
    finally { if (qualityTarget.current === target) setRevisionBusy(false) }
  }

  const endRevisionRun = async (runId: number) => {
    if (revisionBusy || readBlocked) return
    const target = qualityTarget.current
    setRevisionBusy(true); setRevisionError(null)
    try {
      const scope = await resolveScopeLike(projectId)
      if (qualityTarget.current !== target) return
      await abandonQualityRevisionV1({ scope, chapterId, runId })
      const [view, recovery] = await Promise.all([readLatestQualityRevisionV1({ scope, chapterId }), readLatestUnfinishedQualityRevisionV1({ scope, chapterId })])
      if (qualityTarget.current === target) setRevisionRead({ target, view, recovery })
    } catch (error) { if (qualityTarget.current === target) setRevisionError({ target, key: 'failureEnd', cause: error }) }
    finally { if (qualityTarget.current === target) setRevisionBusy(false) }
  }

  return (
    <div data-testid="quality-review-panel" className="min-w-0 max-w-full bg-bg-surface border border-border rounded-xl overflow-hidden shadow-lg">
      {/* 头部 */}
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-2 bg-bg-elevated border-b border-border">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {TABS.map(tab => (
            <button type="button"
              key={tab.key}
              data-review-tab={tab.key}
              aria-pressed={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md transition-colors ${
                activeTab === tab.key
                  ? 'bg-accent/10 text-accent'
                  : 'text-text-muted hover:text-text-primary'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {q(tab.label)}
            </button>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button"
            onClick={handleRun}
            disabled={readBlocked || consistencyRunning || qualityRunning || revisionBusy || !chapterContent}
            className="flex items-center gap-1 px-3 py-1.5 text-xs bg-accent text-white rounded-md hover:bg-accent-hover disabled:opacity-50 transition-colors"
          >
            {consistencyRunning || qualityRunning ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
            {q(consistencyRunning || qualityRunning ? 'checking' : 'startCheck')}
          </button>
          <button type="button" aria-label={q('closePanel')} onClick={() => { qualityAbort.current?.abort(); consistencyAbort.current?.abort(); onClose() }} className="p-1 text-text-muted hover:text-text-primary rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 内容区 */}
      <div data-review-scroll className="min-w-0 break-words p-4 max-h-[50vh] overflow-y-auto">
        {activeTab !== 'consistency' && <label className="mb-3 block text-xs">{q('reviewRequestLabel')}
          <textarea data-i18n-original-input="review-author-request" aria-label={q('reviewRequestAria')} rows={3} className="mt-1 w-full min-w-0 max-w-full rounded border border-border bg-bg-base p-2" value={reviewAuthorRequest} disabled={qualityRunning || revisionBusy} placeholder={q('reviewRequestPlaceholder')} onChange={event => setReviewRequests(value => ({ ...value, [reviewRequestKey]: { source: reviewRequestSource, text: event.target.value } }))} />
        </label>}
        {activeTab === 'consistency' && (
          <div className="mb-3 flex flex-wrap gap-2">
            {([
              ['fast', 'fastOption'],
              ['deep', 'deepOption'],
            ] as const).map(([value, label]) => (
              <button type="button"
                key={value}
                data-audit-mode={value}
                aria-pressed={auditMode === value}
                onClick={() => setAuditMode(value)}
                className={`px-2 py-1 text-xs rounded ${auditMode === value ? 'bg-accent/10 text-accent' : 'bg-bg-elevated text-text-muted'}`}
              >
                {q(label)}
              </button>
            ))}
          </div>
        )}
        {activeTab === 'consistency' && consistencyMeta && (
          <div className={`mb-3 rounded-lg border px-3 py-2 text-[11px] ${
            props.consistencyCurrent === false
              ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              : 'border-border bg-bg-base text-text-muted'
          }`}>
            <p>
              {q(props.consistencyCurrent === false ? 'consistencyStale' : 'reportCurrent')}
              {' · '}{q(consistencyMeta.mode === 'background' ? 'auditBackground' : consistencyMeta.mode === 'fast' ? 'auditFast' : 'auditDeep')}
              {' · '}{consistencyMeta.budget.profile === 'service-capacity' && consistencyMeta.budget.maxCalls === 0 ? q('modelCallsUnlimited', { calls: consistencyMeta.budget.calls }) : q('modelCalls', { calls: consistencyMeta.budget.calls, max: consistencyMeta.budget.maxCalls })}
              {' · '}{consistencyMeta.budget.profile === 'service-capacity' && consistencyMeta.budget.maxTokens === 0 ? q('tokenBudgetUnlimited', { used: consistencyMeta.budget.usedTokens }) : q('tokenBudget', { used: consistencyMeta.budget.usedTokens, max: consistencyMeta.budget.maxTokens })}
            </p>
            {consistencyMeta.context.included.length > 0 && (
              <p className="mt-1">
                {q('inputEvidence', { used: consistencyMeta.context.inputTokens, max: consistencyMeta.context.inputBudget })}
                {' · '}{q('includedSources', { count: consistencyMeta.context.included.length })}
                {' · '}{q('omittedSources', { count: consistencyMeta.context.omitted.length })}
                {' · '}{q('trimmedSources', { count: consistencyMeta.context.trimmed.length })}
                {' · '}{q('truncatedSources', { count: consistencyMeta.context.truncated?.length ?? q('notRecorded') })}
              </p>
            )}
            {(consistencyMeta.context.trimmed.length > 0 || (consistencyMeta.context.truncated?.length ?? 0) > 0) && (
              <p className="mt-1 text-warning">{q('partialSources')}</p>
            )}
            {!consistencyMeta.context.contentRevisionHash && consistencyMeta.mode !== 'background' && (
              <p className="mt-1 text-warning">{q('missingSourceVersion')}</p>
            )}
          </div>
        )}
        {visibleReadFailures.map(kind => <QualityReviewFailure key={kind} notice={readFailures[kind]!} disabled={consistencyRunning || qualityRunning || revisionBusy} onRetry={() => setReadAttempts(value => ({ ...value, [kind]: value[kind] + 1 }))} />)}
        {qualityError?.target === qualityTarget.current && <QualityReviewFailure notice={qualityError} />}
        {consistencyError?.target === qualityTarget.current && <QualityReviewFailure notice={consistencyError} />}

        {!currentResult && !consistencyRunning && !qualityRunning && (
          <div className="text-center py-8 text-text-muted text-sm">
            {q('emptyCheck', { action: q('startCheck'), task: q(activeTab === 'consistency' ? auditMode === 'fast' ? 'auditFast' : 'auditDeep' : activeTab === 'review' ? 'emptyReview' : activeTab === 'antiAI' ? 'emptyStyle' : 'emptyReadability') })}
          </div>
        )}

        {(consistencyRunning || qualityRunning) && (
          <div className="flex items-center justify-center py-8 gap-2 text-text-muted text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            {q('analysing')}
          </div>
        )}

        {activeTab === 'consistency' && consistencyResult && !consistencyRunning && (
          <ConsistencyResultView result={consistencyResult} />
        )}

        {activeTab !== 'consistency' && qualityResult && !qualityRunning && <>
          <WholeQualityReportView verificationUnavailable={readBlocked} result={qualityResult} selected={selectedIssues} disabled={readBlocked || revisionBusy || !qualityResult.current} toggle={id => setSelectedIssues(value => value.includes(id) ? value.filter(item => item !== id) : [...value, id])} />
          {qualityResult.current && qualityResult.report.issues.length > 0 && <div className="mt-4 space-y-3 rounded border border-border p-3">
            <p className="text-sm font-medium">{q('revisionSection')}</p>
            <p className="text-xs text-text-muted">{q('revisionPolicy')}</p>
            <QualityRevisionScopeControls chapterText={chapterContent} extraParagraphs={extraParagraphs} protectedText={protectedText} disabled={readBlocked || revisionBusy} setExtraParagraphs={setExtraParagraphs} setProtectedText={setProtectedText} />
            <label className="block text-xs">{q('revisionRequestLabel')}
              <textarea data-i18n-original-input="revision-author-request" aria-label={q('revisionRequestAria')} rows={3} className="mt-1 w-full min-w-0 max-w-full rounded border border-border bg-bg-base p-2" value={revisionAuthorRequest} disabled={readBlocked || revisionBusy || qualityRunning} placeholder={q('revisionRequestPlaceholder')} onChange={event => setRevisionRequests(value => ({ ...value, [revisionRequestKey]: event.target.value }))} />
            </label>
            <button type="button" className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-50" disabled={readBlocked || revisionBusy || qualityRunning || !selectedIssues.length} onClick={() => void handleRevision()}>{q(revisionBusy ? 'revisionBusy' : 'revise')}</button>
          </div>}
        </>}
        {revisionError?.target === qualityTarget.current && <QualityReviewFailure notice={revisionError} />}
        {revisionRecovery && !revisionView && <div data-testid="quality-revision-incomplete-run" role="status" className="mt-3 space-y-2 rounded border border-border p-3 text-xs">
          <p>{q('recoveryNotice')}</p>
          <button type="button" disabled={readBlocked || revisionBusy} className="rounded border border-border px-3 py-2 disabled:opacity-50" onClick={() => void endRevisionRun(revisionRecovery.runId)}>{q('endRun')}</button>
        </div>}
        {revisionView && <QualityRevisionComparisonView verificationUnavailable={readBlocked} view={revisionView}>
          {revisionView.current && revisionView.candidate && revisionView.state === 'awaiting_confirmation' && <div className="flex flex-wrap gap-2"><button type="button" disabled={readBlocked || revisionBusy} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-50" onClick={() => void decideRevision(true)}>{q('adoptRevision')}</button><button type="button" disabled={readBlocked || revisionBusy} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-50" onClick={() => void decideRevision(false)}>{q('discardRevision')}</button></div>}
          {(['running', 'paused', 'recovery_required'].includes(revisionView.state) || revisionView.state === 'awaiting_confirmation' && Boolean(revisionView.protectionError)) && !revisionBusy && <button type="button" className="rounded border border-border px-3 py-2 text-xs" onClick={() => void endRevisionRun(revisionView.runId)}>{q('endRun')}</button>}
        </QualityRevisionComparisonView>}
      </div>
    </div>
  )
}

const CONSISTENCY_SOURCE_LABELS: Partial<Record<string, QualityReviewKey>> = {
  canon: 'sourceCanon', observation: 'sourceObservation', chapter: 'sourceChapter', summary: 'sourceSummary',
}

function ConsistencyOriginal({ children }: { children: import('react').ReactNode }) {
  return <span data-i18n-original-content="consistency-review">{children}</span>
}

function ConsistencyResultView({ result }: { result: ConsistencyAuditResult }) {
  const { lang } = useTranslation()
  const q = (key: QualityReviewKey, params?: MessageParams) => displayQualityReview(lang, key, params)
  if (!result.findings.length) return <p className="text-sm text-text-muted">{q('consistencyEmpty')}</p>
  return <div className="min-w-0 space-y-3">
    {result.findings.map((finding, index) => <div key={index} data-testid="consistency-finding" className="min-w-0 rounded-lg border border-border bg-bg-base p-3">
      <ConsistencyFindingNotice finding={finding} />
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={finding.severity === 'hard' ? 'text-error' : finding.severity === 'risk' ? 'text-warning' : 'text-text-muted'}>{q(finding.severity === 'hard' ? 'severityHard' : finding.severity === 'risk' ? 'severityRisk' : 'severityUnknown')}</span>
        <div className="text-text-muted"><ConsistencyFindingText finding={finding} field="category" /></div>
      </div>
      <div className="mt-1 text-xs text-text-primary"><ConsistencyFindingText finding={finding} field="reason" /></div>
      {finding.citationWarning && <p className="mt-1 text-[11px] text-warning">{q('citationWarning')}</p>}
      <p className="mt-1 border-l-2 border-border pl-2 text-[11px] text-text-muted">{q('prosePrefix')}{q('quoteOpen')}<ConsistencyOriginal>{finding.quote}</ConsistencyOriginal>{q('quoteClose')}</p>
      {finding.evidence.map((evidence, evidenceIndex) => <div key={evidenceIndex} className="mt-1 text-[11px] text-accent/80">
        {evidence.position ? <>
          {q('evidencePrefix')}{q(CONSISTENCY_SOURCE_LABELS[evidence.sourceType] ?? 'sourceUnknown')}<code data-i18n-original-identifier="consistency-source">#{evidence.sourceId}</code>
          {' · '}{evidence.anchorId ? <code data-i18n-original-identifier="consistency-anchor">{evidence.anchorId}</code> : q('characterRange', { start: evidence.position.start + 1, end: evidence.position.end })}
          {' · '}<span title={evidence.position.versionHash}>{q('versionLabel')} <code data-i18n-original-identifier="consistency-version">{evidence.position.versionHash.slice(0, 12)}</code></span>
        </> : q('unverifiedQuote')}{q('outcomeJoin')}{q('quoteOpen')}<ConsistencyFindingText finding={finding} field={evidenceIndex} />{q('quoteClose')}
      </div>)}
      {finding.suggestion && <div className="mt-1 text-xs text-accent">{q('suggestionPrefix')}<ConsistencyFindingText finding={finding} field="suggestion" /></div>}
    </div>)}
  </div>
}
