import { projectCapabilityIssueTextV1 } from '../../i18n/capability-readiness-copy'
import { getLang as getCapabilityLocale } from '../../i18n'
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import type {ProjectUiMessage as SfFeedbackMessage} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { projectUiMessageText, useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createLatestSnapshotReadQueue } from './latest-snapshot-read'
import { AlertTriangle, CheckCircle2, Download, Play, RefreshCw, ShieldCheck } from 'lucide-react'
import type { WorkspaceScope } from '../../lib/types'
import {
  calibrationDisplayChecks,
  updateReadinessCopy,
  finalizeTextOpenWorldCreatorQualityV1,
  portableTextOpenWorldCreatorIssueJsonV1,
  readTextOpenWorldCreatorQualityWorkspaceV1,
  recordTextOpenWorldCreatorCalibrationV1,
  recordTextOpenWorldCreatorFullPlaytestV1,
  recordTextOpenWorldCreatorGrayboxV1,
  recordTextOpenWorldCreatorIssueV1,
  recordTextOpenWorldCreatorUpdateVerificationV1,
  waiveTextOpenWorldCreatorAdvisoryIssueV1,
  type TextOpenWorldCreatorQualityWorkspaceV1,
} from '../../lib/open-world/creator-quality'
import {
  TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1,
  TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1,
  TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1,
  type TextOpenWorldCreatorGrayboxHumanChecksV1,
  type TextOpenWorldCreatorFullPlaytestAssessmentV1,
  type TextOpenWorldCreatorFullPlaytestCriterionV1,
  type TextOpenWorldCreatorFullPlaytestHumanChecksV1,
  type TextOpenWorldCreatorHumanQualityChecksV1,
  type TextOpenWorldCreatorIssueCategoryV1,
  type TextOpenWorldCreatorIssueSeverityV1,
  type TextOpenWorldCreatorUpdateVerificationHumanChecksV1,
} from '../../lib/open-world/creator-quality-contract'
import { downloadTextFile } from '../../lib/export/text-export'
import {
  TextOpenWorldCreatorCalibrationOutputErrorV1,
  type TextOpenWorldCreatorCalibrationOutputFailureV1,
} from '../../lib/open-world/creator-quality-calibration'







const EMPTY_GRAYBOX_CHECKS = {
  refreshedAndRecovered: false,
  guidanceWasUnderstandable: false,
  narrativeExperienceReviewed: false,
  mediaAndFallbacksReviewed: false,
  allObservedProblemsReported: false,
}

const EMPTY_QUALITY_CHECKS = {
  narrativeAndGuidanceReviewed: false,
  regionalAndQuestVarietyReviewed: false,
  dialogueAndKnowledgeReviewed: false,
  mediaAndAccessibilityReviewed: false,
  issueListComplete: false,
}

const EMPTY_PLAYTEST_CHECKS = {
  personallyPlayedAllRoutes: false,
  noAutomationOrModelProxy: false,
  freeInputActuallyTested: false,
  allObservedProblemsReported: false,
}

const EMPTY_UPDATE_CHECKS = {
  repairedBehaviorRetested: false,
  oldVersionStillAvailable: false,
  savePolicyActuallyVerified: false,
  noAutomationOrModelProxy: false,
}

const EMPTY_PLAYTEST_ASSESSMENTS = Object.fromEntries(
  TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1.map(key => [key, { rating: 3, note: '' }]),
) as Record<TextOpenWorldCreatorFullPlaytestCriterionV1, { rating: number; note: string }>

function compactHash(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-6)}`
}

function lines(value: string): string[] {
  return [...new Set(value.split(/\r?\n/).map(line => line.trim()).filter(Boolean))]
}

function browserEnvironment() {
  const clientHints = (navigator as Navigator & {
    userAgentData?: { brands?: Array<{ brand: string }>; platform?: string }
  }).userAgentData
  return {
    browserName: clientHints?.brands?.map(brand => brand.brand).join(', ') || 'browser',
    browserVersion: navigator.userAgent,
    platform: clientHints?.platform || navigator.platform || 'unknown',
    viewport: { width: window.innerWidth, height: window.innerHeight },
  }
}

export default function TextOpenWorldCreatorQualityStudio(props: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  refreshToken: string
  disabled?: boolean
  onPreview: () => void
  onChanged: () => void | Promise<void>
}) {
 const sfDisplayCopy2=useSfDisplayCopy2()
const COVERAGE_LABELS: Record<typeof TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1[number], string> = {
  'mainline-ending': sfDisplayCopy2.text("/source_57dfd6b89667e24cd2966483"),
  'governed-action': sfDisplayCopy2.text("/source_1ce5aba32434e7a7b7b5f1a0"),
  'world-exploration': sfDisplayCopy2.text("/source_f80df9701aa84b9b05ba5f75"),
  combat: sfDisplayCopy2.text("/source_f9616bb8e160655ee5aabd3e"),
  'growth-or-economy': sfDisplayCopy2.text("/source_cf8a6d3a4c1e11dfd2801336"),
  'checkpoint-replay': sfDisplayCopy2.text("/source_feed473ef80176509603c780"),
}

 const sfDisplayCopy=useSfDisplayCopy()
const CATEGORY_LABELS: Record<TextOpenWorldCreatorIssueCategoryV1, string> = {
  narrative: sfDisplayCopy.text("/source_b6f6de54af8c87e25574f405"), quest: sfDisplayCopy.text('/source_f63fecd6a525b4704b917704'), gameplay: sfDisplayCopy.text("/source_082b252db9b1f4680bac0133"), balance: sfDisplayCopy.text("/source_df544e46aa4d5c1744534304"),
  'ui-accessibility': sfDisplayCopy.text("/source_61b22dee5170d50de16dbff5"), media: sfDisplayCopy.text("/source_9d777fa46b1f24f9d930bd04"), performance: sfDisplayCopy.text("/source_3b1ef565e60927b80c2c997d"),
  'cost-wait': sfDisplayCopy.text("/source_9513857af7953e0da4b34973"), 'save-recovery': sfDisplayCopy.text("/source_ed1d47df2ff9b58279ffede5"),
  'data-integrity': sfDisplayCopy.text("/source_ea8820f18a7f64c7ed7185b6"), other: sfDisplayCopy.text('/source_2092027f2285e7b62e6a6d31'),
}
const PLAYTEST_CRITERION_LABELS: Record<TextOpenWorldCreatorFullPlaytestCriterionV1, string> = {
  'action-clarity': sfDisplayCopy.text("/source_66aef430234cc02cecbbfed9"),
  'narrative-rhythm': sfDisplayCopy.text("/source_3aa6bf6e0127f8df9982eae7"),
  'growth-feedback': sfDisplayCopy.text("/source_cbc02f4a552cd72e89ac218a"),
  'combat-experience': sfDisplayCopy.text("/source_3e7f1691bef1229b51ecf680"),
  'quest-variety': sfDisplayCopy.text("/source_6dd99e2ffc0b8d427fa02393"),
  'map-and-journal-usability': sfDisplayCopy.text("/source_5692df594f84eb20a61da9a0"),
  'free-input-quality': sfDisplayCopy.text("/source_6f1e64d5f119170fbad79d7d"),
  'world-evolution-visibility': sfDisplayCopy.text("/source_8b81bfdeacad4814851838d3"),
  'content-duration': sfDisplayCopy.text("/source_1d34c04c76710646cbeb61a0"),
  'cost-and-wait': sfDisplayCopy.text("/source_5a4381778d2589b4b5e23935"),
}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
  const locale = getCapabilityLocale()

  const [workspace, setWorkspace] = useState<TextOpenWorldCreatorQualityWorkspaceV1 | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [calibrationFailures, setCalibrationFailures] = useState<TextOpenWorldCreatorCalibrationOutputFailureV1[]>([])
  const [notice, setNotice] = useSfProjectMessageState('')
  const [selectedSessionIds, setSelectedSessionIds] = useState<number[]>([])
  const [playtestSessionIds, setPlaytestSessionIds] = useState<number[]>([])
  const [playtestMinutes, setPlaytestMinutes] = useState<Record<number, string>>({})
  const [playtestChecks, setPlaytestChecks] = useState(EMPTY_PLAYTEST_CHECKS)
  const [playtestAssessments, setPlaytestAssessments] = useState(EMPTY_PLAYTEST_ASSESSMENTS)
  const [playtestCostSource, setPlaytestCostSource] = useState<'provider-dashboard' | 'not-available'>('not-available')
  const [playtestRuntimeCost, setPlaytestRuntimeCost] = useState('')
  const [playtestCostNote, setPlaytestCostNote] = useState('')
  const [playtestNote, setPlaytestNote] = useState('')
  const [reopenFullPlaytest, setReopenFullPlaytest] = useState(false)
  const [grayboxChecks, setGrayboxChecks] = useState(EMPTY_GRAYBOX_CHECKS)
  const [grayboxNote, setGrayboxNote] = useState('')
  const [qualityChecks, setQualityChecks] = useState(EMPTY_QUALITY_CHECKS)
  const [qualityNote, setQualityNote] = useState('')
  const [findingWaivers, setFindingWaivers] = useState<Record<string, string>>({})
  const [issueSeverity, setIssueSeverity] = useState<TextOpenWorldCreatorIssueSeverityV1>('blocking')
  const [issueCategory, setIssueCategory] = useState<TextOpenWorldCreatorIssueCategoryV1>('narrative')
  const [issueSummary, setIssueSummary] = useState('')
  const [issuePreconditions, setIssuePreconditions] = useState('')
  const [issueSteps, setIssueSteps] = useState('')
  const [issueExpected, setIssueExpected] = useState('')
  const [issueActual, setIssueActual] = useState('')
  const [issueStableKeys, setIssueStableKeys] = useState('')
  const [issueSessionId, setIssueSessionId] = useState<number | null>(null)
  const [issueSourceExcluded, setIssueSourceExcluded] = useState(false)
  const [issueWaivers, setIssueWaivers] = useState<Record<string, string>>({})
  const [updateSourceSessionId, setUpdateSourceSessionId] = useState<number | null>(null)
  const [updateSaveMode, setUpdateSaveMode] = useState<'continued-on-source-release' | 'explicit-migration-child'>('continued-on-source-release')
  const [updateMigratedSessionId, setUpdateMigratedSessionId] = useState<number | null>(null)
  const [updateIssueNotes, setUpdateIssueNotes] = useState<Record<string, string>>({})
  const [updateLowScoreNotes, setUpdateLowScoreNotes] = useState<Record<string, string>>({})
  const [updateChecks, setUpdateChecks] = useState(EMPTY_UPDATE_CHECKS)
  const [updateNote, setUpdateNote] = useState('')

  const readQueue = useRef(createLatestSnapshotReadQueue())
  const load = useCallback(() => {
    setLoading(true)
    setError('')
    return readQueue.current.enqueue(async isCurrent => {
      try {
        const next = await readTextOpenWorldCreatorQualityWorkspaceV1({
          scope: props.scope, productionId: props.productionId, expectedBuildId: props.buildId,
        })
        if (!isCurrent()) return
        setWorkspace(next)
        setSelectedSessionIds(current => {
          const available = new Set(next.grayboxCandidates.map(candidate => candidate.sessionId))
          const retained = current.filter(id => available.has(id))
          if (retained.length) return retained
          const completed = next.grayboxCandidates.find(candidate => candidate.completed)
          return completed ? [completed.sessionId] : next.grayboxCandidates[0] ? [next.grayboxCandidates[0].sessionId] : []
        })
        setPlaytestSessionIds(current => {
          const available = new Set(next.grayboxCandidates.map(candidate => candidate.sessionId))
          const retained = current.filter(id => available.has(id))
          if (retained.length) return retained
          const byEnding = new Map<string, number>()
          next.grayboxCandidates.filter(candidate => candidate.completed && candidate.endingKey)
            .forEach(candidate => {
              if (!byEnding.has(candidate.endingKey!)) byEnding.set(candidate.endingKey!, candidate.sessionId)
            })
          return [...byEnding.values()].slice(0, 2)
        })
        setPlaytestMinutes(current => Object.fromEntries(next.grayboxCandidates.map(candidate => [
          candidate.sessionId, current[candidate.sessionId] ?? '',
        ])))
        setIssueSessionId(current => next.grayboxCandidates.some(candidate => candidate.sessionId === current)
          ? current : next.grayboxCandidates[0]?.sessionId ?? null)
        setUpdateSourceSessionId(current => next.updateVerificationReadiness.sourceSessionCandidates
          .some(candidate => candidate.sessionId === current)
          ? current : next.updateVerificationReadiness.sourceSessionCandidates[0]?.sessionId ?? null)
        setUpdateMigratedSessionId(current => next.updateVerificationReadiness.migratedSessionCandidates
          .some(candidate => candidate.sessionId === current)
          ? current : null)
        if (next.updateVerificationReadiness.compatibility?.level !== 'compatible') {
          setUpdateSaveMode('continued-on-source-release')
          setUpdateMigratedSessionId(null)
        }
      } catch (cause) {
        if (isCurrent()) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
      } finally {
        if (isCurrent()) setLoading(false)
      }
    })
  }, [props.scope, props.productionId, props.buildId, setError])

  useEffect(() => {
    const queue = readQueue.current
    void load()
    return () => { queue.invalidate() }
  }, [load, props.refreshToken])

  const selectedCoverage = useMemo(() => {
    const selected = new Set(selectedSessionIds)
    return new Set(workspace?.grayboxCandidates
      .filter(candidate => selected.has(candidate.sessionId))
      .flatMap(candidate => candidate.coverageKeys) ?? [])
  }, [selectedSessionIds, workspace])
  const allGrayboxChecks = Object.values(grayboxChecks).every(Boolean)
  const allQualityChecks = Object.values(qualityChecks).every(Boolean)
  const allCoverage = TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.every(key => selectedCoverage.has(key))
  const allFindingWaiversComplete = workspace?.modelFindings.every(finding => (
    (findingWaivers[finding.findingKey] ?? '').trim().length >= 20
  )) ?? false
  const selectedPlaytestCandidates = workspace?.grayboxCandidates
    .filter(candidate => playtestSessionIds.includes(candidate.sessionId)) ?? []
  const selectedEndingCount = new Set(selectedPlaytestCandidates.flatMap(candidate => (
    candidate.completed && candidate.endingKey ? [candidate.endingKey] : []
  ))).size
  const allPlaytestChecks = Object.values(playtestChecks).every(Boolean)
  const allPlaytestAssessments = TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1.every(key => (
    playtestAssessments[key].rating >= 1 && playtestAssessments[key].rating <= 5
      && playtestAssessments[key].note.trim().length >= 10
  ))
  const allPlaytestMinutes = selectedPlaytestCandidates.length >= 2
    && selectedPlaytestCandidates.every(candidate => {
      const value = Number(playtestMinutes[candidate.sessionId])
      return Number.isInteger(value) && value >= 1 && value <= 100_000
    })
  const playtestCostValid = playtestCostNote.trim().length >= 10
    && (playtestCostSource === 'not-available'
      ? playtestRuntimeCost.trim() === ''
      : Number.isFinite(Number(playtestRuntimeCost)) && Number(playtestRuntimeCost) >= 0)
  const updateSourceMigrations = workspace?.updateVerificationReadiness.migratedSessionCandidates
    .filter(candidate => candidate.parentSessionId === updateSourceSessionId) ?? []
  const allUpdateChecks = Object.values(updateChecks).every(Boolean)
  const allUpdateNotes = (workspace?.updateVerificationReadiness.sourceIssues.every(issue => (
    (updateIssueNotes[issue.sourceIssueReceiptHash] ?? '').trim().length >= 10
  )) ?? false) && (workspace?.updateVerificationReadiness.sourceLowScores.every(score => (
    (updateLowScoreNotes[score.criterionKey] ?? '').trim().length >= 10
  )) ?? false)
  const updateSaveSelectionReady = updateSourceSessionId != null
    && (updateSaveMode === 'continued-on-source-release' || updateMigratedSessionId != null)

  const run = async (action: () => Promise<unknown>, success: SfFeedbackMessage) => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(success)
      await load()
      await props.onChanged()
    } catch (cause) {
      if (cause instanceof TextOpenWorldCreatorCalibrationOutputErrorV1) {
        setCalibrationFailures(previous => [...previous, cause.diagnostic])
      }
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusy(false)
    }
  }

  const confirmGraybox = () => run(async () => {
    await recordTextOpenWorldCreatorGrayboxV1({
      scope: props.scope, productionId: props.productionId, buildId: props.buildId,
      sessionIds: selectedSessionIds, environment: browserEnvironment(),
      humanChecks: grayboxChecks as TextOpenWorldCreatorGrayboxHumanChecksV1,
      authorNote: grayboxNote,
    })
  }, new SfFeedbackText("/source_ec3bcb9f8701ad5fdae51a78", '隔离灰盒试玩回执已冻结。'))

  const confirmFullPlaytest = () => run(async () => {
    await recordTextOpenWorldCreatorFullPlaytestV1({
      scope: props.scope, productionId: props.productionId, buildId: props.buildId,
      routes: playtestSessionIds.map(sessionId => ({
        sessionId, reportedActiveMinutes: Number(playtestMinutes[sessionId]),
      })),
      environment: browserEnvironment(),
      humanChecks: playtestChecks as TextOpenWorldCreatorFullPlaytestHumanChecksV1,
      assessments: TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1.map(criterionKey => ({
        criterionKey, rating: playtestAssessments[criterionKey].rating,
        note: playtestAssessments[criterionKey].note,
      })) as TextOpenWorldCreatorFullPlaytestAssessmentV1[],
      costObservation: {
        source: playtestCostSource,
        runtimeCostUsd: playtestCostSource === 'provider-dashboard' ? Number(playtestRuntimeCost) : null,
        note: playtestCostNote,
      },
      authorNote: playtestNote,
    })
    setReopenFullPlaytest(false)
  }, new SfFeedbackText("/source_998ec0ddd336be91d8d9fbe2", '真人双结局完整试玩回执已冻结。'))

  const submitIssue = () => run(async () => {
    const created = await recordTextOpenWorldCreatorIssueV1({
      scope: props.scope, productionId: props.productionId, buildId: props.buildId,
      severity: issueSeverity, category: issueCategory, summary: issueSummary,
      preconditions: lines(issuePreconditions), reproductionSteps: lines(issueSteps),
      expected: issueExpected, actual: issueActual, affectedStableKeys: lines(issueStableKeys),
      sessionId: issueSessionId, sourceTextExcluded: issueSourceExcluded as true,
    })
    await downloadTextFile(
      portableTextOpenWorldCreatorIssueJsonV1(created),
      `text-open-world-${created.receipt.evidence.issueKey}.json`,
      'application/json',
    )
    setIssueSummary('')
    setIssuePreconditions('')
    setIssueSteps('')
    setIssueExpected('')
    setIssueActual('')
    setIssueStableKeys('')
    setIssueSourceExcluded(false)
  }, new SfFeedbackText("/source_5c5eaafd9f82eb25b8640991", '问题回执已保存并导出；当前Build的质量结论会重新计算。'))

  const waiveIssue = (receiptHash: string) => run(async () => {
    await waiveTextOpenWorldCreatorAdvisoryIssueV1({
      scope: props.scope, productionId: props.productionId, buildId: props.buildId,
      issueReceiptHash: receiptHash, reason: issueWaivers[receiptHash] ?? '',
      confirmation: 'author-accepts-advisory-risk',
    })
  }, new SfFeedbackText("/source_1486777e5047af3ba9275196", '非阻断问题的软豁免已绑定原问题回执。'))

  const finalizeQuality = () => run(async () => {
    await finalizeTextOpenWorldCreatorQualityV1({
      scope: props.scope, productionId: props.productionId, buildId: props.buildId,
      semanticWaivers: (workspace?.modelFindings ?? []).map(finding => ({
        findingKey: finding.findingKey, reason: findingWaivers[finding.findingKey] ?? '',
      })),
      humanChecks: qualityChecks as TextOpenWorldCreatorHumanQualityChecksV1,
      authorNote: qualityNote,
    })
  }, new SfFeedbackText("/source_fd9d8e87dd24857104457a7f", '当前Build的发布质量结论已冻结。'))

  const runCalibration = () => run(async () => {
    await recordTextOpenWorldCreatorCalibrationV1({
      scope: props.scope, productionId: props.productionId, buildId: props.buildId,
    })
  }, new SfFeedbackText("/source_1ece5b3388c100dcb35a23bd", '独立叙事、重复度、时长与成本校准回执已冻结。'))

  const recheckCalibration = () => run(async () => {
    if (!workspace?.calibrationReceipt) throw new SfProjectCopyError("/source_015857555f2498b63722342a", '当前没有可复核的独立评分')
    await recordTextOpenWorldCreatorCalibrationV1({
      scope: props.scope, productionId: props.productionId, buildId: props.buildId,
      reuseReceiptHash: workspace.calibrationReceipt.receiptHash,
    })
  }, new SfFeedbackText("/source_78fde1e96e536539f35b1994", '已保留原模型评分并复核制作来源账本；没有新增模型请求。'))

  const confirmUpdateVerification = () => run(async () => {
    if (!workspace || updateSourceSessionId == null) return
    const routeKeys = workspace.updateVerificationReadiness.targetRouteWitnessKeys
    await recordTextOpenWorldCreatorUpdateVerificationV1({
      scope: props.scope,
      productionId: props.productionId,
      buildId: props.buildId,
      sourceSessionId: updateSourceSessionId,
      saveMode: updateSaveMode,
      migratedSessionId: updateSaveMode === 'explicit-migration-child' ? updateMigratedSessionId : null,
      issueResolutions: workspace.updateVerificationReadiness.sourceIssues.map(issue => ({
        sourceIssueReceiptHash: issue.sourceIssueReceiptHash,
        targetRouteWitnessKeys: routeKeys,
        verificationNote: updateIssueNotes[issue.sourceIssueReceiptHash] ?? '',
      })),
      lowScoreResolutions: workspace.updateVerificationReadiness.sourceLowScores.map(score => ({
        criterionKey: score.criterionKey,
        targetRouteWitnessKeys: routeKeys,
        verificationNote: updateLowScoreNotes[score.criterionKey] ?? '',
      })),
      humanChecks: updateChecks as TextOpenWorldCreatorUpdateVerificationHumanChecksV1,
      authorNote: updateNote,
    })
  }, new SfFeedbackText("/source_f338f8b97dbd8dc0ed9a5c05", '修复版真人更新验证回执已冻结。'))

  const disabled = props.disabled || busy

  return <section className="mt-5 rounded border border-border bg-bg-elevated p-5" data-testid="text-open-world-creator-quality-studio">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent" /><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_cf9c078086435515e15b1c0b" /></h2></div>
        <p className="mt-2 max-w-4xl text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_7de46c7530d64f9714422dd8" /></p>
      </div>
      <button type="button" disabled={loading || disabled} onClick={() => void load()} className="flex items-center gap-1 rounded border border-border px-3 py-2 text-xs disabled:opacity-40"><SfProjectMessage id="/source_a28f4805faac7e24caf0f4a6" params={{p0: (<RefreshCw className="h-3.5 w-3.5" />)}} /></button>
    </div>

    {loading && <p className="mt-4 text-xs text-text-muted"><SfProjectMessage id="/source_d27354e0d58ae0b8dc7fc024" /></p>}
    {error && <p role="alert" className="mt-4 rounded border border-error/30 bg-error/5 p-3 text-xs text-error">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded border border-success/30 bg-success/5 p-3 text-xs text-success">{notice}</p>}

    {workspace && <>
      <div className={`mt-4 rounded border p-4 ${workspace.releaseQualityReady ? 'border-success/40 bg-success/5' : 'border-accent/30 bg-accent/5'}`} data-testid="text-open-world-creator-quality-status">
        <strong className={workspace.releaseQualityReady ? 'text-success' : 'text-accent'}>{workspace.releaseQualityReady ? <SfProjectMessage2 id="/source_4bf5d729a98079c3dad8a9d3" /> : <SfProjectMessage2 id="/source_1debdeccca35ed2db0159789" />}</strong>
        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_b0793bf82c966cb90ec1ca49" params={{p0: (workspace.build.buildNumber), p1: (compactHash(workspace.build.packageHash)), p2: (compactHash(workspace.governanceSnapshotHash))}} /></p>
        {!workspace.releaseQualityReady && <ul className="mt-2 grid gap-1 text-[10px] text-text-muted">{workspace.blockers.map(blocker => <li key={blocker}>· {blocker}</li>)}</ul>}
        {workspace.releaseQualityReceipt && <code className="mt-2 block text-[10px] text-success"><SfProjectMessage id="/source_2333728673ad9a10add20f4f" params={{p0: (compactHash(workspace.releaseQualityReceipt.receiptHash))}} /></code>}
      </div>

      <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-hard-gates-title">
        <h3 id="creator-hard-gates-title" className="text-xs font-semibold"><SfProjectMessage id="/source_bd114f56c3c2fed3e7e14ce2" /></h3>
        <div className="mt-3 grid gap-2 md:grid-cols-2">{workspace.hardChecks.map(check => <article key={check.gateKey} className={`rounded border p-3 text-[10px] ${check.passed ? 'border-success/30' : 'border-error/40 bg-error/5'}`}>
          <span className="flex items-center gap-2">{check.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <AlertTriangle className="h-3.5 w-3.5 text-error" />}<strong>{check.label}</strong></span>
          <code className="mt-2 block text-text-muted">{check.gateKey}</code>
        </article>)}</div>
      </section>

      <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-model-review-title">
        <h3 id="creator-model-review-title" className="text-xs font-semibold"><SfProjectMessage id="/source_1e7baa1b48b8da48a01c25c7" /></h3>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">{workspace.reviews.map(review => <article key={review.reviewKind} className="rounded border border-border p-3 text-[10px]">
          <span className="flex items-center justify-between gap-2"><strong><SfProjectMessage id="/source_fc45c31de08b0c90c50bb8df" params={{p0: (review.reviewKind === 'semantic' ? getSfHelperCopy().text("/source_dc79dbc04d71a226409b0a83") : getSfHelperCopy().text("/source_54d1228e52203d41a1f881ef"))}} /></strong><em className="not-italic text-success"><SfProjectMessage id="/source_8fb1084c61a53cf6e1c43184" params={{p0: (review.minimumScore), p1: (review.threshold)}} /></em></span>
          <div className="mt-2 grid gap-1">{review.scores.map(score => <div key={score.metricKey} className="flex justify-between gap-3"><span title={score.rationale}>{score.metricKey}</span><strong>{score.score}</strong></div>)}</div>
        </article>)}</div>
        {workspace.modelFindings.length > 0 ? <div className="mt-3 grid gap-3">{workspace.modelFindings.map(finding => <label key={finding.findingKey} className="rounded border border-accent/30 bg-accent/5 p-3 text-[10px]">
          <strong className="block"><SfProjectMessage id="/source_c30ae0bdf537df31b00ddc5d" params={{p0: (finding.reviewKind), p1: (finding.metricKey), p2: (finding.score)}} /></strong>
          <span className="mt-1 block text-text-muted"><SfProjectMessage id="/source_681648e1ec9204e943f52e1a" params={{p0: (finding.summary), p1: (finding.targetArtifactKey), p2: (finding.repairTaskKey)}} /></span>
          <textarea aria-label={sfProjectCopy2.text("/source_6612ef35a9f893570cf6ffe7", {p0: (`${(finding.findingKey)}`)})} value={findingWaivers[finding.findingKey] ?? ''} onChange={event => setFindingWaivers(current => ({ ...current, [finding.findingKey]: event.target.value }))} maxLength={2000} className="mt-2 min-h-20 w-full rounded border border-border bg-bg-elevated p-2 text-text-main" placeholder={sfProjectCopy.text("/source_215743f497221d27a86c757b")} />
        </label>)}</div> : <p className="mt-3 text-[10px] text-success"><SfProjectMessage id="/source_7b54efc4de8256077a72b99c" /></p>}
      </section>

      <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-calibration-title">
        <h3 id="creator-calibration-title" className="text-xs font-semibold"><SfProjectMessage id="/source_27752f6a952b4dfdd433d935" /></h3>
        {calibrationFailures.length > 0 && <div className="mt-3 rounded border border-error/30 p-3 text-xs">
          <p><SfProjectMessage id="/source_f7c575d909b6287a490f89bd" params={{p0: (calibrationFailures.length)}} /></p>
          <button type="button" disabled={disabled} className="mt-2 rounded border border-border px-3 py-2" onClick={() => void run(async () => {
            await downloadTextFile(JSON.stringify(calibrationFailures, null, 2), 'text-open-world-calibration-failures.json', 'application/json')
          }, new SfFeedbackText("/source_2a0b2a5844d0b3f1054138ed", '校准失败响应已导出。'))}><SfProjectMessage id="/source_3413bd2dcc64e770e32cc9e2" /></button>
          {calibrationFailures.map((failure, index) => <details key={`${index}:${failure.outputHash}`} className="mt-2">
            <summary><SfProjectMessage id="/source_c8c9866e53bc1f270d525b82" params={{p0: (index + 1), p1: (failure.provider), p2: (failure.model), p3: (failure.inputTokens ?? getSfHelperCopy().text("/source_f1632d9b47563ba85c183880")), p4: (failure.outputTokens ?? getSfHelperCopy().text("/source_f1632d9b47563ba85c183880"))}} /></summary>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words">{failure.rawOutput}</pre>
          </details>)}
        </div>}
        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_06acc7f73c0762cd6b8f00a1" /></p>
        <div className="mt-3 grid gap-2 md:grid-cols-2 text-[10px]">
          <span className="rounded border border-border p-2"><SfProjectMessage id="/source_265ec6549262059d5cf8f393" params={{p0: (workspace.calibrationReadiness.generator.provider), p1: (workspace.calibrationReadiness.generator.model)}} /></span>
          <span className="rounded border border-border p-2"><SfProjectMessage id="/source_29ecfaaa28cd6dddd0d9c0a7" params={{p0: (workspace.calibrationReadiness.grader.provider), p1: (workspace.calibrationReadiness.grader.model)}} /></span>
        </div>
        {!workspace.calibrationReceipt && <>
          {workspace.calibrationReadiness.issue && <p className="mt-3 rounded border border-error/30 bg-error/5 p-3 text-[10px] text-error">{projectCapabilityIssueTextV1(getCapabilityLocale(), workspace.calibrationReadiness.issue)}</p>}
          <button type="button" disabled={disabled || !workspace.calibrationReadiness.ready} onClick={() => void runCalibration()} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_182419df39c5a0d7a5d85b60" /></button>
        </>}
        {workspace.calibrationReceipt && <div className={`mt-3 rounded border p-3 text-[10px] ${workspace.calibrationReceipt.status === 'passed' ? 'border-success/30 bg-success/5 text-success' : 'border-error/30 bg-error/5 text-error'}`} data-testid="text-open-world-creator-calibration-result">
          <strong>{workspace.calibrationReceipt.status === 'passed' ? <SfProjectMessage2 id="/source_6a0653bd3bf0f7bf16eeaf4f" /> : <SfProjectMessage2 id="/source_3af1e27b4a694d77bd8dda0d" />}</strong>
          <span className="ml-2">{compactHash(workspace.calibrationReceipt.receiptHash)}</span>
          <div className="mt-2 grid gap-1 md:grid-cols-3">{workspace.calibrationReceipt.evidence.independentReview.scores.map(score => <span key={score.metricKey}>{score.metricKey}：{score.score}</span>)}</div>
          <p className="mt-2"><SfProjectMessage id="/source_138c5574fd06af4a28a86615" params={{p0: (workspace.calibrationReceipt.evidence.templateDifferentiation.templateCount), p1: (workspace.calibrationReceipt.evidence.templateDifferentiation.variantCount), p2: (workspace.calibrationReceipt.evidence.contentDuration.mainlineMinutes), p3: (workspace.calibrationReceipt.evidence.contentDuration.optionalInventoryMinutes)}} /></p>
          <p className="mt-1"><SfProjectMessage id="/source_4c0e0001a383dc614685f911" params={{p0: (workspace.calibrationReceipt.evidence.productionUsage.modelCalls), p1: (workspace.calibrationReceipt.evidence.productionUsage.averageCallDurationMs), p2: (workspace.calibrationReceipt.evidence.productionUsage.p95CallDurationMs), p3: (workspace.calibrationReceipt.evidence.productionUsage.estimatedTextCostUsd.toFixed(4))}} /></p>
          {workspace.calibrationReceipt.evidence.version === 2 && <ul aria-label={sfProjectCopy.text("/source_048a3bcdb4eac79655a4a6ac")} className="mt-2 grid gap-1">
            {workspace.calibrationReceipt.evidence.productionLineage.map(source => <li key={source.buildNumber}><SfProjectMessage id="/source_1400186f2593aa45715371fb" params={{p0: (source.buildNumber), p1: (source.observedModelCalls), p2: (source.observedInputTokens), p3: (source.observedOutputTokens), p4: (source.unknownAttemptCount), p5: (source.chargedUpperBoundAttemptCount)}} /></li>)}
          </ul>}
          <ul aria-label={sfProjectCopy.text("/source_4f6613cbc4f799570580b679")} className="mt-2 grid gap-1">{calibrationDisplayChecks(workspace.calibrationReceipt.evidence, locale).map(check => <li key={check.key} className={check.passed ? 'text-success' : 'text-error'}>
            {check.passed ? <SfProjectMessage3 id="/source_636e01e0493f5a9244c19d01" /> : <SfProjectMessage3 id="/source_18c9e97fd010fbaf74c504c2" />} · {check.summary}
          </li>)}</ul>
          {workspace.calibrationReceipt.evidence.version === 1
            && workspace.calibrationReceipt.status === 'failed' && <button type="button"
              disabled={disabled} onClick={() => void recheckCalibration()}
              className="mt-3 rounded border border-border px-4 py-2 text-xs disabled:opacity-40">
              <SfProjectMessage id="/source_6c626736efe09414b9bdf0ac" /></button>}
          {workspace.calibrationReceipt.evidence.version === 2
            && workspace.calibrationReceipt.evidence.reusedReviewReceiptHash && <p className="mt-2"><SfProjectMessage id="/source_6fb0ef7dc5d6b3a98c7e11dd" params={{p0: (compactHash(workspace.calibrationReceipt.evidence.reusedReviewReceiptHash))}} /></p>}
          {workspace.calibrationReceipt.evidence.independentReview.findings.length > 0 && <ul className="mt-2 grid gap-1">{workspace.calibrationReceipt.evidence.independentReview.findings.map(finding => <li key={finding}>· {finding}</li>)}</ul>}
        </div>}
      </section>

      <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-graybox-title">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 id="creator-graybox-title" className="text-xs font-semibold"><SfProjectMessage id="/source_e6a07884a5d0d90050d78f21" /></h3><p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_98b3d571a457fd260d9734b8" /></p></div><button type="button" disabled={disabled} onClick={props.onPreview} className="flex items-center gap-1 rounded border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent disabled:opacity-40"><SfProjectMessage id="/source_c95fe976e7bb9176392ea1ee" params={{p0: (<Play className="h-3.5 w-3.5" />)}} /></button></div>
        <div className="mt-3 grid gap-2">{workspace.grayboxCandidates.map(candidate => <label key={candidate.sessionId} className="flex items-start gap-2 rounded border border-border p-3 text-[10px]">
          <input type="checkbox" checked={selectedSessionIds.includes(candidate.sessionId)} onChange={event => setSelectedSessionIds(current => event.target.checked ? [...new Set([...current, candidate.sessionId])] : current.filter(id => id !== candidate.sessionId))} />
          <span className="min-w-0"><strong className="block">{candidate.title} {candidate.completed ? <SfProjectMessage2 id="/source_9e23e842cf85fdb85361bd71" /> : <SfProjectMessage2 id="/source_7719a0073e5be53e01d9e037" />}</strong><span className="mt-1 block text-text-muted"><SfProjectMessage id="/source_f3db19a68dddca9d8dc63f62" params={{p0: (candidate.source === 'product-release' ? getSfHelperCopy().text("/source_99e6abf4c8d141906dbf73d3") : getSfHelperCopy().text("/source_849e51ea8cfaad312a034012")), p1: (candidate.eventCount), p2: (candidate.checkpointCount), p3: (candidate.coverageKeys.map(key => COVERAGE_LABELS[key]).join('、') || getSfHelperCopy().text("/source_0ba9585c89b857063274a9c6"))}} /></span></span>
        </label>)}{workspace.grayboxCandidates.length === 0 && <p className="rounded border border-dashed border-border p-3 text-[10px] text-text-muted"><SfProjectMessage id="/source_fc6b57486dd88fd871a97a8c" /></p>}</div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{TEXT_OPEN_WORLD_CREATOR_GRAYBOX_COVERAGE_KEYS_V1.map(key => <span key={key} className={`rounded border p-2 text-[10px] ${selectedCoverage.has(key) ? 'border-success/30 text-success' : 'border-border text-text-muted'}`}>{selectedCoverage.has(key) ? <SfProjectMessage2 id="/source_0a1b6f1b57f5198eac45f94f" /> : <SfProjectMessage2 id="/source_597b1d654d9c2371ec5cadf1" />} · {COVERAGE_LABELS[key]}</span>)}</div>
        {!workspace.grayboxReceipt && <>
          <fieldset className="mt-3 grid gap-2 text-[10px] text-text-muted"><legend className="font-semibold text-text-main"><SfProjectMessage id="/source_f08058e6b94ed03ad1b3e387" /></legend>{([
            ['refreshedAndRecovered', sfDisplayCopy2.text("/source_4c86a5175b7ffe927968b1b6")],
            ['guidanceWasUnderstandable', sfDisplayCopy2.text("/source_8138b584f1dbee834f783bde")],
            ['narrativeExperienceReviewed', sfDisplayCopy2.text("/source_e3effb8c2d64088b1371d3ae")],
            ['mediaAndFallbacksReviewed', sfDisplayCopy2.text("/source_8cca2e65ccd5a85d064c12a7")],
            ['allObservedProblemsReported', sfDisplayCopy2.text("/source_4fc6ece1747bb1067eba3307")],
          ] as const).map(([key, label]) => <label key={key} className="flex gap-2"><input type="checkbox" checked={grayboxChecks[key]} onChange={event => setGrayboxChecks(current => ({ ...current, [key]: event.target.checked }))} />{label}</label>)}</fieldset>
          <textarea aria-label={sfProjectCopy.text("/source_9866cf679dcfffa545ab3bf6")} value={grayboxNote} onChange={event => setGrayboxNote(event.target.value)} maxLength={4000} className="mt-3 min-h-20 w-full rounded border border-border bg-bg-elevated p-3 text-xs" placeholder={sfProjectCopy.text("/source_992a9b64bcc9d1751872190e")} />
          <button type="button" disabled={disabled || !allCoverage || !allGrayboxChecks || selectedSessionIds.length === 0} onClick={() => void confirmGraybox()} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_07305b61192844f2308561b0" /></button>
        </>}
        {workspace.grayboxReceipt && <p className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-[10px] text-success"><SfProjectMessage id="/source_1a290ef324b5b5d36cc77215" params={{p0: (compactHash(workspace.grayboxReceipt.receiptHash)), p1: (workspace.grayboxReceipt.evidence.sessions.length)}} /></p>}
      </section>

      <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-issue-title">
        <h3 id="creator-issue-title" className="text-xs font-semibold"><SfProjectMessage id="/source_ee14a343caa042bc76633c6c" /></h3>
        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_12bea8689d3fbd6b181161d5" /></p>
        <div className="mt-3 grid gap-2 md:grid-cols-2">{workspace.issues.map(issue => <article key={issue.receipt.receiptHash} className={`rounded border p-3 text-[10px] ${issue.blocksRelease ? 'border-error/30 bg-error/5' : 'border-success/30 bg-success/5'}`}>
          <span className="flex flex-wrap items-center justify-between gap-2"><strong>{issue.receipt.evidence.severity === 'blocking' ? <SfProjectMessage2 id="/source_6d363f5a1d8c52262ae57fdd" /> : <SfProjectMessage2 id="/source_d723643fbef88748656754db" />} · {CATEGORY_LABELS[issue.receipt.evidence.category]}</strong><code>{compactHash(issue.receipt.receiptHash)}</code></span>
          <p className="mt-2">{issue.receipt.evidence.summary}</p>
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => void run(() => downloadTextFile(portableTextOpenWorldCreatorIssueJsonV1(issue), `text-open-world-${issue.receipt.evidence.issueKey}.json`, 'application/json'), new SfFeedbackText("/source_12d8dec5f22b61690506d95d", '复现回执已导出。'))} className="flex items-center gap-1 text-accent underline"><SfProjectMessage id="/source_dc7b7528860aa056ed6c23ff" params={{p0: (<Download className="h-3 w-3" />)}} /></button></div>
          {issue.receipt.evidence.severity === 'blocking' && <p className="mt-2 text-error"><SfProjectMessage id="/source_5bc4903880fd2f06c4827479" /></p>}
          {issue.receipt.evidence.severity === 'advisory' && !issue.waiver && <><textarea aria-label={sfProjectCopy2.text("/source_410c342e291477d0bd0f5e2e", {p0: (`${(issue.receipt.evidence.issueKey)}`)})} value={issueWaivers[issue.receipt.receiptHash] ?? ''} onChange={event => setIssueWaivers(current => ({ ...current, [issue.receipt.receiptHash]: event.target.value }))} maxLength={2000} className="mt-2 min-h-16 w-full rounded border border-border bg-bg-elevated p-2" placeholder={sfProjectCopy.text("/source_3902cc0280f7ddbb98d1c10b")} /><button type="button" disabled={disabled || (issueWaivers[issue.receipt.receiptHash] ?? '').trim().length < 20} onClick={() => void waiveIssue(issue.receipt.receiptHash)} className="mt-2 rounded border border-accent/40 px-3 py-1.5 text-accent disabled:opacity-40"><SfProjectMessage id="/source_66529fb9c3f2fea7cc54bac7" /></button></>}
          {issue.waiver && <p className="mt-2 text-success"><SfProjectMessage id="/source_72797d8bbccb0db3ade6f7a5" params={{p0: (issue.waiver.evidence.reason)}} /></p>}
        </article>)}</div>
        <details className="mt-3 rounded border border-border p-3"><summary className="cursor-pointer text-xs font-semibold"><SfProjectMessage id="/source_c21fb77f10bfb1eb6e6940e8" /></summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_534cb43ab1fc7b006a93b388" params={{p0: (<select aria-label={sfProjectCopy.text("/source_43f777c5388fd7fa6ffea918")} value={issueSeverity} onChange={event => setIssueSeverity(event.target.value as TextOpenWorldCreatorIssueSeverityV1)} className="mt-1 block w-full rounded border border-border bg-bg-elevated p-2 text-text-main"><option value="blocking"><SfProjectMessage id="/source_1857d9bc43ad5aadec99175b" /></option><option value="advisory"><SfProjectMessage id="/source_5e3e61db2ccf8b681a99f850" /></option></select>)}} /></label>
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_e43ab760692c4f93c8588610" params={{p0: (<select aria-label={sfProjectCopy.text("/source_03310837c03e97aa38dde52c")} value={issueCategory} onChange={event => setIssueCategory(event.target.value as TextOpenWorldCreatorIssueCategoryV1)} className="mt-1 block w-full rounded border border-border bg-bg-elevated p-2 text-text-main">{TEXT_OPEN_WORLD_CREATOR_ISSUE_CATEGORIES_V1.map(category => <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>)}</select>)}} /></label>
            <label className="md:col-span-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_248fdca23aaf23c08c437135" params={{p0: (<input aria-label={sfProjectCopy.text("/source_004ef61c576c49b2ca7ec05b")} value={issueSummary} onChange={event => setIssueSummary(event.target.value)} maxLength={300} className="mt-1 block w-full rounded border border-border bg-bg-elevated p-2 text-text-main" />)}} /></label>
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_b67ef599934b5f9ee9edcb59" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_c42ecb2545df09e3a9ef4b92")} value={issuePreconditions} onChange={event => setIssuePreconditions(event.target.value)} maxLength={10000} className="mt-1 min-h-24 w-full rounded border border-border bg-bg-elevated p-2 text-text-main" />)}} /></label>
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_338ef300afe622e6b9af1bc3" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_6c8212ba5b68bedd919cc54a")} value={issueSteps} onChange={event => setIssueSteps(event.target.value)} maxLength={30000} className="mt-1 min-h-24 w-full rounded border border-border bg-bg-elevated p-2 text-text-main" />)}} /></label>
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_a7c10607dae73120da949378" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_1934334a67d6d65d3f7f1e93")} value={issueExpected} onChange={event => setIssueExpected(event.target.value)} maxLength={2000} className="mt-1 min-h-20 w-full rounded border border-border bg-bg-elevated p-2 text-text-main" />)}} /></label>
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_52c2d2f30e6595ab6e9c4364" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_5b0932d2a30856b43d7f9711")} value={issueActual} onChange={event => setIssueActual(event.target.value)} maxLength={2000} className="mt-1 min-h-20 w-full rounded border border-border bg-bg-elevated p-2 text-text-main" />)}} /></label>
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_1ae3c44f46d93d1f1f204cb4" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_49836135e489f7ab78c8c3b4")} value={issueStableKeys} onChange={event => setIssueStableKeys(event.target.value)} maxLength={10000} className="mt-1 min-h-20 w-full rounded border border-border bg-bg-elevated p-2 font-mono text-text-main" />)}} /></label>
            <label className="text-[10px] text-text-muted"><SfProjectMessage id="/source_8fdf141700e5d70c9eecd7c6" params={{p0: (<select aria-label={sfProjectCopy.text("/source_063b9870d3312f146a9c4e7e")} value={issueSessionId ?? ''} onChange={event => setIssueSessionId(event.target.value ? Number(event.target.value) : null)} className="mt-1 block w-full rounded border border-border bg-bg-elevated p-2 text-text-main"><option value=""><SfProjectMessage id="/source_f2d5f8ca66e68af5e608671d" /></option>{workspace.grayboxCandidates.map(candidate => <option key={candidate.sessionId} value={candidate.sessionId}>{candidate.title}</option>)}</select>)}} /></label>
          </div>
          <label className="mt-3 flex gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_ff2dddc2f3ae68d8309ab907" params={{p0: (<input type="checkbox" checked={issueSourceExcluded} onChange={event => setIssueSourceExcluded(event.target.checked)} />)}} /></label>
          <button type="button" disabled={disabled || !issueSourceExcluded || issueSummary.trim().length < 5 || lines(issueSteps).length < 1 || issueExpected.trim().length < 3 || issueActual.trim().length < 3} onClick={() => void submitIssue()} className="mt-3 rounded bg-error px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_03e843cb4b666ab5e8765377" /></button>
        </details>
      </section>

      <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-full-playtest-title" data-testid="text-open-world-creator-full-playtest">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 id="creator-full-playtest-title" className="text-xs font-semibold"><SfProjectMessage id="/source_bb10bd7ab18ecd3b6d904107" /></h3>
            <p className="mt-1 max-w-4xl text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_9319e48f983714341494dce0" /></p>
          </div>
          <button type="button" disabled={disabled} onClick={props.onPreview} className="flex items-center gap-1 rounded border border-accent/40 bg-accent/10 px-3 py-2 text-xs text-accent disabled:opacity-40"><SfProjectMessage id="/source_45634ee6c417f66e94ba097a" params={{p0: (<Play className="h-3.5 w-3.5" />)}} /></button>
        </div>
        {(!workspace.fullPlaytestReceipt || reopenFullPlaytest) && <>
          {workspace.calibrationReceipt?.status !== 'passed' && <p className="mt-3 rounded border border-warning/30 bg-warning/5 p-3 text-[10px] text-warning"><SfProjectMessage id="/source_52e7f7d97a414afd052749ac" /></p>}
          <div className="mt-3 grid gap-2">{workspace.grayboxCandidates.map(candidate => {
            const selected = playtestSessionIds.includes(candidate.sessionId)
            return <div key={candidate.sessionId} className="rounded border border-border p-3 text-[10px]">
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={selected} disabled={!candidate.completed} onChange={event => setPlaytestSessionIds(current => event.target.checked ? [...new Set([...current, candidate.sessionId])].slice(0, 6) : current.filter(id => id !== candidate.sessionId))} />
                <span className="min-w-0 flex-1"><strong className="block">{candidate.title}</strong><span className="mt-1 block text-text-muted"><SfProjectMessage id="/source_33dbc55657ced8453a9c8b07" params={{p0: (candidate.source === 'product-release' ? getSfHelperCopy().text("/source_99e6abf4c8d141906dbf73d3") : getSfHelperCopy().text("/source_849e51ea8cfaad312a034012")), p1: (candidate.completed ? getSfHelperCopy().text("/source_4814c0c5080de31af57e005c",{p0:(`${(candidate.endingKey)}`)}) : getSfHelperCopy().text("/source_a2581797229868d8348a3346")), p2: (candidate.eventCount), p3: (candidate.checkpointCount)}} /></span></span>
              </label>
              {selected && <label className="mt-2 block text-text-muted"><SfProjectMessage id="/source_2650df0347b13bf09cb3add1" params={{p0: (<input aria-label={sfProjectCopy2.text("/source_9ceee7e87c8015f7cf841429", {p0: (`${(candidate.title)}`)})} inputMode="numeric" value={playtestMinutes[candidate.sessionId] ?? ''} onChange={event => setPlaytestMinutes(current => ({ ...current, [candidate.sessionId]: event.target.value }))} className="mt-1 block w-full rounded border border-border bg-bg-elevated p-2 text-text-main" placeholder={sfProjectCopy.text("/source_eed036500990a3f306a6bf1c")} />)}} /></label>}
            </div>
          })}</div>
          <p className={`mt-3 text-[10px] ${selectedEndingCount >= 2 ? 'text-success' : 'text-text-muted'}`}><SfProjectMessage id="/source_c38703d19270f93335efbb29" params={{p0: (selectedPlaytestCandidates.length), p1: (selectedEndingCount)}} /></p>
          <div className="mt-4 grid gap-3">{TEXT_OPEN_WORLD_CREATOR_FULL_PLAYTEST_CRITERIA_V1.map(key => <div key={key} className="rounded border border-border p-3">
            <label className="text-[10px] font-medium text-text-main">{PLAYTEST_CRITERION_LABELS[key]}<select aria-label={sfProjectCopy2.text("/source_f8556654efc4022ea39ebbe2", {p0: (`${(key)}`)})} value={playtestAssessments[key].rating} onChange={event => setPlaytestAssessments(current => ({ ...current, [key]: { ...current[key], rating: Number(event.target.value) } }))} className="ml-2 rounded border border-border bg-bg-elevated px-2 py-1"><option value={1}><SfProjectMessage id="/source_e8388daeb39e450e8fac2645" /></option><option value={2}><SfProjectMessage id="/source_b0c4cbad30ae8b07662e4344" /></option><option value={3}><SfProjectMessage id="/source_4eedda78ce866cf72700230e" /></option><option value={4}><SfProjectMessage id="/source_3f3c1a695df743879f4bcdb5" /></option><option value={5}><SfProjectMessage id="/source_02346331b151723b5f376229" /></option></select></label>
            <textarea aria-label={sfProjectCopy2.text("/source_977d846daac4a353ecf5eaf5", {p0: (`${(key)}`)})} value={playtestAssessments[key].note} onChange={event => setPlaytestAssessments(current => ({ ...current, [key]: { ...current[key], note: event.target.value } }))} maxLength={2000} className="mt-2 min-h-16 w-full rounded border border-border bg-bg-elevated p-2 text-[10px]" placeholder={sfProjectCopy.text("/source_2237ee9189908c6d840a281b")} />
          </div>)}</div>
          <fieldset className="mt-4 grid gap-3 rounded border border-border p-3 text-[10px]"><legend className="font-semibold text-text-main"><SfProjectMessage id="/source_a76fc341abf3760cb0c69442" /></legend>
            <label className="text-text-muted"><SfProjectMessage id="/source_424b10263298d76652b49a28" params={{p0: (<select aria-label={sfProjectCopy.text("/source_84773f9d54024e913ec2ed55")} value={playtestCostSource} onChange={event => { const source = event.target.value as 'provider-dashboard' | 'not-available'; setPlaytestCostSource(source); if (source === 'not-available') setPlaytestRuntimeCost('') }} className="ml-2 rounded border border-border bg-bg-elevated px-2 py-1 text-text-main"><option value="not-available"><SfProjectMessage id="/source_b4dbac457bb7f8f9a6eeb006" /></option><option value="provider-dashboard"><SfProjectMessage id="/source_8cc995a925e904b192557897" /></option></select>)}} /></label>
            {playtestCostSource === 'provider-dashboard' && <label className="text-text-muted"><SfProjectMessage id="/source_f398d025444b0d7f253eee2e" params={{p0: (<input aria-label={sfProjectCopy.text("/source_b8c9d6003ad3c08e98f9af3e")} inputMode="decimal" value={playtestRuntimeCost} onChange={event => setPlaytestRuntimeCost(event.target.value)} className="ml-2 rounded border border-border bg-bg-elevated px-2 py-1 text-text-main" placeholder="0.00" />)}} /></label>}
            <textarea aria-label={sfProjectCopy.text("/source_f08daa1c05fe1c0a47115f67")} value={playtestCostNote} onChange={event => setPlaytestCostNote(event.target.value)} maxLength={2000} className="min-h-16 w-full rounded border border-border bg-bg-elevated p-2" placeholder={sfProjectCopy.text("/source_adb50a45790892c9298ab03b")} />
          </fieldset>
          <fieldset className="mt-4 grid gap-2 text-[10px] text-text-muted"><legend className="font-semibold text-text-main"><SfProjectMessage id="/source_0bc83dc8a26906d15d50e2ca" /></legend>{([
            ['personallyPlayedAllRoutes', sfDisplayCopy2.text("/source_a4f5b597a4d043ea5f8e3c12")],
            ['noAutomationOrModelProxy', sfDisplayCopy2.text("/source_2877584a2fbb63af0ee6a4be")],
            ['freeInputActuallyTested', sfDisplayCopy2.text("/source_4c2771eeca2682dc857dbacb")],
            ['allObservedProblemsReported', sfDisplayCopy2.text("/source_24a02f2b7d74d3fb2e8224fa")],
          ] as const).map(([key, label]) => <label key={key} className="flex gap-2"><input type="checkbox" checked={playtestChecks[key]} onChange={event => setPlaytestChecks(current => ({ ...current, [key]: event.target.checked }))} />{label}</label>)}</fieldset>
          <textarea aria-label={sfProjectCopy.text("/source_720defb2d75c8ae7185ac4f3")} value={playtestNote} onChange={event => setPlaytestNote(event.target.value)} maxLength={4000} className="mt-3 min-h-20 w-full rounded border border-border bg-bg-elevated p-3 text-xs" placeholder={sfProjectCopy.text("/source_513bed854f0a3f5edde4aff8")} />
          <button type="button" disabled={disabled || workspace.calibrationReceipt?.status !== 'passed' || selectedEndingCount < 2 || !allPlaytestMinutes || !allPlaytestChecks || !allPlaytestAssessments || !playtestCostValid} onClick={() => void confirmFullPlaytest()} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_2ea5cec7fa9cb95a171a1f76" /></button>
        </>}
        {workspace.fullPlaytestReceipt && <div className={`mt-3 rounded border p-3 text-[10px] ${workspace.fullPlaytestReceipt.status === 'passed' ? 'border-success/30 bg-success/5 text-success' : 'border-warning/30 bg-warning/5 text-warning'}`}>
          <strong>{workspace.fullPlaytestReceipt.status === 'passed' ? <SfProjectMessage2 id="/source_9606030dcf44706deea82a1f" /> : <SfProjectMessage2 id="/source_6a55c2a7131baabf54b9c82e" />}</strong><span className="ml-2">{compactHash(workspace.fullPlaytestReceipt.receiptHash)}</span>
          <p className="mt-2"><SfProjectMessage id="/source_a123de6a4ca016a64394bb32" params={{p0: (workspace.fullPlaytestReceipt.evidence.routes.length), p1: (workspace.fullPlaytestReceipt.evidence.endingKeys.length), p2: (workspace.fullPlaytestReceipt.evidence.routes.reduce((sum, route) => sum + route.reportedActiveMinutes, 0))}} /></p>
          <p className="mt-1"><SfProjectMessage id="/source_dc98e9711a14668647fb1cf3" params={{p0: (workspace.fullPlaytestReceipt.evidence.runtimeAi.modelResponseCount), p1: (workspace.fullPlaytestReceipt.evidence.runtimeAi.freeInputResponseCount), p2: (Math.round(workspace.fullPlaytestReceipt.evidence.runtimeAi.totalObservedWaitMs / 100) / 10), p3: (Math.round(workspace.fullPlaytestReceipt.evidence.runtimeAi.maximumObservedWaitMs / 100) / 10)}} /></p>
          {workspace.fullPlaytestReceipt.status !== 'passed' && !reopenFullPlaytest && <button type="button" onClick={() => setReopenFullPlaytest(true)} className="mt-2 rounded border border-warning/40 px-3 py-1.5 text-warning"><SfProjectMessage id="/source_e31a510cee02f6949cf4c372" /></button>}
        </div>}
      </section>

      {workspace.updateVerificationReadiness.required && <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-update-verification-title" data-testid="text-open-world-creator-update-verification">
        <h3 id="creator-update-verification-title" className="text-xs font-semibold"><SfProjectMessage id="/source_556c24db72a89b15a478a327" /></h3>
        <p className="mt-1 text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_d15efb1b5935b2a064ac962e" /></p>
        <div className="mt-3 grid gap-2 text-[10px] sm:grid-cols-3">
          <span className="rounded border border-border p-2"><SfProjectMessage id="/source_d05194e6fb73570a3c0ab790" params={{p0: (workspace.updateVerificationReadiness.sourceReleaseVersion ?? '—')}} /></span>
          <span className="rounded border border-border p-2"><SfProjectMessage id="/source_cc84eca303493e45d7c539b2" params={{p0: (workspace.updateVerificationReadiness.targetReleaseVersion ?? getSfHelperCopy().text("/source_98277bcf9c7660e86ab995d5"))}} /></span>
          <span className="rounded border border-border p-2"><SfProjectMessage id="/source_67b81f65c87a5e1066f784ab" params={{p0: (workspace.updateVerificationReadiness.compatibility ? `${workspace.updateVerificationReadiness.compatibility.level} / ${workspace.updateVerificationReadiness.compatibility.migrationPolicy}` : '—')}} /></span>
        </div>
        {workspace.updateVerificationReadiness.issue && !workspace.updateVerificationReceipt && <p className="mt-3 rounded border border-warning/30 bg-warning/5 p-3 text-[10px] text-warning">{projectUiMessageText(updateReadinessCopy(workspace.updateVerificationReadiness.issue), locale)}</p>}
        {!workspace.updateVerificationReceipt && <>
          <div className="mt-3 grid gap-3">{workspace.updateVerificationReadiness.sourceIssues.map(issue => <label key={issue.sourceIssueReceiptHash} className="rounded border border-border p-3 text-[10px] text-text-muted">
            <strong className="block text-text-main"><SfProjectMessage id="/source_e1496b1494525bbcc069849c" params={{p0: (issue.severity === 'blocking' ? getSfHelperCopy().text("/source_6d363f5a1d8c52262ae57fdd") : getSfHelperCopy().text("/source_3c48e67f2c02cde053075de1")), p1: (CATEGORY_LABELS[issue.category])}} /></strong>
            <code className="mt-1 block">{issue.issueKey} · {compactHash(issue.sourceIssueReceiptHash)}</code>
            <textarea aria-label={sfProjectCopy2.text("/source_4959548e1d09fbfe22b275c5", {p0: (`${(issue.issueKey)}`)})} value={updateIssueNotes[issue.sourceIssueReceiptHash] ?? ''} onChange={event => setUpdateIssueNotes(current => ({ ...current, [issue.sourceIssueReceiptHash]: event.target.value }))} maxLength={2000} className="mt-2 min-h-16 w-full rounded border border-border bg-bg-elevated p-2 text-text-main" placeholder={sfProjectCopy.text("/source_5f41d935af8a78b3e8ab8316")} />
          </label>)}{workspace.updateVerificationReadiness.sourceLowScores.map(score => <label key={score.criterionKey} className="rounded border border-border p-3 text-[10px] text-text-muted">
            <strong className="block text-text-main"><SfProjectMessage id="/source_f578dda8807ecb5520e504b2" params={{p0: (PLAYTEST_CRITERION_LABELS[score.criterionKey])}} /></strong>
            <span className="mt-1 block"><SfProjectMessage id="/source_b5926e9c9e73126913b11a27" params={{p0: (score.sourceRating), p1: (score.targetRating)}} /></span>
            <textarea aria-label={sfProjectCopy2.text("/source_4ae2f0f0fc88c1c9c9608536", {p0: (`${(score.criterionKey)}`)})} value={updateLowScoreNotes[score.criterionKey] ?? ''} onChange={event => setUpdateLowScoreNotes(current => ({ ...current, [score.criterionKey]: event.target.value }))} maxLength={2000} className="mt-2 min-h-16 w-full rounded border border-border bg-bg-elevated p-2 text-text-main" placeholder={sfProjectCopy.text("/source_f24f150287c11e598983c915")} />
          </label>)}</div>
          <fieldset className="mt-4 grid gap-3 rounded border border-border p-3 text-[10px]"><legend className="font-semibold text-text-main"><SfProjectMessage id="/source_1e695a7249de9a23da34a7bc" /></legend>
            <label className="text-text-muted"><SfProjectMessage id="/source_786dd15e0e8e6d4019ac60cd" params={{p0: (<select aria-label={sfProjectCopy.text("/source_60b14f24e874bf013d643c62")} value={updateSourceSessionId ?? ''} onChange={event => { setUpdateSourceSessionId(event.target.value ? Number(event.target.value) : null); setUpdateMigratedSessionId(null) }} className="mt-1 block w-full rounded border border-border bg-bg-elevated p-2 text-text-main"><option value=""><SfProjectMessage4 id="/source_fee1e44469747a3414d3adcc" /></option>{workspace.updateVerificationReadiness.sourceSessionCandidates.map(candidate => <option key={candidate.sessionId} value={candidate.sessionId}>{candidate.title} · {candidate.status}</option>)}</select>)}} /></label>
            <label className="flex gap-2 text-text-muted"><SfProjectMessage id="/source_5f3a1f3b1e60fc3fdd3d690d" params={{p0: (<input type="radio" name="update-save-mode" checked={updateSaveMode === 'continued-on-source-release'} onChange={() => { setUpdateSaveMode('continued-on-source-release'); setUpdateMigratedSessionId(null) }} />)}} /></label>
            {workspace.updateVerificationReadiness.compatibility?.level === 'compatible' && <label className="flex gap-2 text-text-muted"><SfProjectMessage id="/source_76d961a24c6cab41658e4e1c" params={{p0: (<input type="radio" name="update-save-mode" checked={updateSaveMode === 'explicit-migration-child'} onChange={() => setUpdateSaveMode('explicit-migration-child')} />)}} /></label>}
            {updateSaveMode === 'explicit-migration-child' && <label className="text-text-muted"><SfProjectMessage id="/source_ca38891c1e4eb1cc115466c0" params={{p0: (<select aria-label={sfProjectCopy.text("/source_49aa18d33b0dff6763acc15e")} value={updateMigratedSessionId ?? ''} onChange={event => setUpdateMigratedSessionId(event.target.value ? Number(event.target.value) : null)} className="mt-1 block w-full rounded border border-border bg-bg-elevated p-2 text-text-main"><option value=""><SfProjectMessage4 id="/source_fee1e44469747a3414d3adcc" /></option>{updateSourceMigrations.map(candidate => <option key={candidate.sessionId} value={candidate.sessionId}>{candidate.title}</option>)}</select>)}} /></label>}
          </fieldset>
          <fieldset className="mt-4 grid gap-2 text-[10px] text-text-muted"><legend className="font-semibold text-text-main"><SfProjectMessage id="/source_0bc83dc8a26906d15d50e2ca" /></legend>{([
            ['repairedBehaviorRetested', sfDisplayCopy2.text("/source_0f3e8a356322837f339bbc1d")],
            ['oldVersionStillAvailable', sfDisplayCopy2.text("/source_56664afeb3e933e40b5ac9e8")],
            ['savePolicyActuallyVerified', sfDisplayCopy2.text("/source_4ae769f917223661ca3c74ae")],
            ['noAutomationOrModelProxy', sfDisplayCopy2.text("/source_9ac056a792710ee66466f4bb")],
          ] as const).map(([key, label]) => <label key={key} className="flex gap-2"><input type="checkbox" checked={updateChecks[key]} onChange={event => setUpdateChecks(current => ({ ...current, [key]: event.target.checked }))} />{label}</label>)}</fieldset>
          <textarea aria-label={sfProjectCopy.text("/source_959347321b5d25af5c8bc09d")} value={updateNote} onChange={event => setUpdateNote(event.target.value)} maxLength={4000} className="mt-3 min-h-20 w-full rounded border border-border bg-bg-elevated p-3 text-xs" placeholder={sfProjectCopy.text("/source_0e742dfbf825ac0aa68c37a9")} />
          <button type="button" disabled={disabled || !workspace.updateVerificationReadiness.ready || !allUpdateNotes || !allUpdateChecks || !updateSaveSelectionReady || (updateSaveMode === 'explicit-migration-child' && !updateSourceMigrations.some(candidate => candidate.sessionId === updateMigratedSessionId))} onClick={() => void confirmUpdateVerification()} className="mt-3 rounded bg-success px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_97878a2915a434005cd4c8c7" /></button>
        </>}
        {workspace.updateVerificationReceipt && <div className="mt-3 rounded border border-success/30 bg-success/5 p-3 text-[10px] text-success"><strong><SfProjectMessage id="/source_1c2b121b47c35f728d9e9300" /></strong><span className="ml-2">{compactHash(workspace.updateVerificationReceipt.receiptHash)}</span><p className="mt-1"><SfProjectMessage id="/source_bd757a542b3d2938556a0be7" params={{p0: (workspace.updateVerificationReceipt.evidence.issueResolutions.length), p1: (workspace.updateVerificationReceipt.evidence.lowScoreResolutions.length), p2: (workspace.updateVerificationReceipt.evidence.saveWitness.mode === 'explicit-migration-child' ? getSfHelperCopy().text("/source_ac096cfb2b943cbe79f70e5c") : getSfHelperCopy().text("/source_5fa62caffc0eb4e56d6c0f49"))}} /></p></div>}
      </section>}

      {!workspace.releaseQualityReady && workspace.buildStatus !== 'released' && <section className="mt-4 rounded border border-border bg-bg-base p-4" aria-labelledby="creator-final-quality-title">
        <h3 id="creator-final-quality-title" className="text-xs font-semibold"><SfProjectMessage id="/source_d34ad3d943ee243f55daa793" params={{p0: (workspace.updateVerificationReadiness.required ? '8' : '7')}} /></h3>
        <fieldset className="mt-3 grid gap-2 text-[10px] text-text-muted"><legend className="font-semibold text-text-main"><SfProjectMessage id="/source_a2d8ea6756f8154bb8f9370e" /></legend>{([
          ['narrativeAndGuidanceReviewed', sfDisplayCopy2.text("/source_e1a6b5b084a6901e605ed3a5")],
          ['regionalAndQuestVarietyReviewed', sfDisplayCopy2.text("/source_43025d054a08aa130bfb7381")],
          ['dialogueAndKnowledgeReviewed', sfDisplayCopy2.text("/source_6739edfa0ddf3bde4096ad4e")],
          ['mediaAndAccessibilityReviewed', sfDisplayCopy2.text("/source_339e716ee8ee524981a005bf")],
          ['issueListComplete', sfDisplayCopy2.text("/source_44ec21b43a585bf55f4f5839")],
        ] as const).map(([key, label]) => <label key={key} className="flex gap-2"><input type="checkbox" checked={qualityChecks[key]} onChange={event => setQualityChecks(current => ({ ...current, [key]: event.target.checked }))} />{label}</label>)}</fieldset>
        <textarea aria-label={sfProjectCopy.text("/source_e7f0680b40a8f5832d0aa08c")} value={qualityNote} onChange={event => setQualityNote(event.target.value)} maxLength={4000} className="mt-3 min-h-20 w-full rounded border border-border bg-bg-elevated p-3 text-xs" placeholder={sfProjectCopy.text("/source_daaf86497a80ffee39b2696f")} />
        <button type="button" disabled={disabled || !workspace.hardGatesPassed || workspace.calibrationReceipt?.status !== 'passed' || !workspace.grayboxReceipt || !allQualityChecks || !allFindingWaiversComplete || workspace.issues.some(issue => issue.blocksRelease)} onClick={() => void finalizeQuality()} className="mt-3 rounded bg-success px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_8f6f1583bf7633db20d7a26e" /></button>
      </section>}
    </>}
  </section>
}
