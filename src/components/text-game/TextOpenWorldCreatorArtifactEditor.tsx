import { productionCommandError } from '../../i18n/production-command'
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../../i18n"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { preserveProjectUiMessage, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  PencilLine,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import {
  abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeV1,
  authorizeTextOpenWorldCreatorArtifactRepairV1,
  cancelTextOpenWorldCreatorArtifactEditIntakeV1,
  confirmTextOpenWorldCreatorArtifactEditIntentV1,
  generateTextOpenWorldCreatorArtifactEditCandidateV1,
  prepareTextOpenWorldCreatorArtifactEditV1,
  previewTextOpenWorldCreatorArtifactRepairV1,
  readLatestTextOpenWorldCreatorArtifactEditStateV1,
  rejectTextOpenWorldCreatorArtifactEditCandidateV1,
  resumeTextOpenWorldCreatorArtifactEditIntakeV1,
  reviseTextOpenWorldCreatorArtifactEditCandidateV1,
} from '../../lib/product-production/service'
import type {
  TextOpenWorldCreatorEditCandidateV1,
  TextOpenWorldCreatorEditFieldV1,
  TextOpenWorldCreatorEditIntentV1,
  TextOpenWorldCreatorEditPatchOperationV1,
} from '../../lib/open-world/creator-artifact-edit-contract'
import { TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_LIMITS_V1 } from '../../lib/open-world/creator-artifact-edit-contract'
import type { TextOpenWorldCreatorEditTargetContextV1 } from '../../lib/open-world/creator-artifact-edit-context'
import type {
  TextOpenWorldCreatorArtifactEditSelectionV1 as TextOpenWorldCreatorArtifactEditSelectionContractV1,
} from '../../lib/open-world/creator-artifact-edit'
import type { TextOpenWorldCreatorRepairImpactPlanV1 } from '../../lib/open-world/creator-artifact-repair-contract'

export type TextOpenWorldCreatorArtifactEditSelectionV1 =
  TextOpenWorldCreatorArtifactEditSelectionContractV1

export interface TextOpenWorldCreatorArtifactEditorProps {
  selection: TextOpenWorldCreatorArtifactEditSelectionV1
  eligible: boolean
  ineligibleReason?: string
  onRepairBuildCreated?: (result: {
    productionId: number
    baseBuildNumber: number
    targetBuildNumber: number
  }) => void | Promise<void>
}

interface CreatorRepairPreviewV1 {
  productionId: number
  productionStateRevision: number
  baseBuildId: number
  baseBuildNumber: number
  basePlanHash: string
  targetPlanHash: string
  impactPlan: TextOpenWorldCreatorRepairImpactPlanV1
}

interface EditableValueV1 {
  descriptor: TextOpenWorldCreatorEditFieldV1
  value: unknown
  baseValue: unknown
}

interface CreatorEditViewStateV1 {
  runId: number | null
  runState: string | null
  blockerKind: 'model-outcome-unknown' | 'intake-ready' | 'impact-analysis-pending' | null
  intakeMode: 'direct' | 'agent' | null
  blockedReason: string | null
  candidate: TextOpenWorldCreatorEditCandidateV1 | null
  intent: TextOpenWorldCreatorEditIntentV1 | null
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function preparedContext(value: unknown): TextOpenWorldCreatorEditTargetContextV1 {
  const outer = record(value)
  const candidate = record(outer?.targetContext) ?? record(outer?.context) ?? outer
  if (!candidate
    || candidate.schema !== 'storyforge.text-open-world-creator-edit-target-context'
    || !Array.isArray(candidate.editableFields)) {
    throw new SfProjectCopyError("/source_db6387bdcaeb864c832dabd3", '编辑准备没有返回可验证的目标上下文')
  }
  return candidate as unknown as TextOpenWorldCreatorEditTargetContextV1
}

function candidateFrom(value: unknown): TextOpenWorldCreatorEditCandidateV1 | null {
  const outer = record(value)
  const candidates = [
    outer?.candidate,
    record(outer?.state)?.candidate,
    record(outer?.checkpoint)?.candidate,
    record(record(outer?.snapshot)?.projection)?.candidate,
  ]
  for (const item of candidates) {
    const row = record(item)
    if (row?.schema === 'storyforge.text-open-world-creator-edit-candidate') {
      return row as unknown as TextOpenWorldCreatorEditCandidateV1
    }
  }
  return null
}

function intentFrom(value: unknown): TextOpenWorldCreatorEditIntentV1 | null {
  const outer = record(value)
  const candidates = [outer?.intent, record(outer?.state)?.intent, record(outer?.checkpoint)?.intent]
  for (const item of candidates) {
    const row = record(item)
    if (row?.schema === 'storyforge.text-open-world-creator-edit-intent') {
      return row as unknown as TextOpenWorldCreatorEditIntentV1
    }
  }
  return null
}

function viewState(value: unknown): CreatorEditViewStateV1 {
  const outer = record(value)
  if (!outer) {
    return {
      runId: null,
      runState: null,
      blockerKind: null,
      intakeMode: null,
      blockedReason: null,
      candidate: null,
      intent: null,
    }
  }
  const state = record(outer.state)
  const snapshot = record(outer.snapshot)
  const run = record(snapshot?.run) ?? record(outer.run)
  const runId = [outer.runId, state?.runId, run?.id].find(item => Number.isSafeInteger(item))
  const runState = [outer.runState, state?.runState, run?.status, run?.state]
    .find(item => typeof item === 'string')
  const blockerKind = outer.kind === 'model-outcome-unknown'
    || outer.kind === 'intake-ready'
    || outer.kind === 'impact-analysis-pending'
    ? outer.kind
    : null
  const blockedReason = blockerKind
    && typeof outer.message === 'string' ? outer.message : null
  return {
    runId: runId == null ? null : Number(runId),
    runState: typeof runState === 'string' ? runState : null,
    blockerKind,
    intakeMode: blockerKind === 'intake-ready'
      && (outer.mode === 'direct' || outer.mode === 'agent') ? outer.mode : null,
    blockedReason,
    candidate: candidateFrom(value),
    intent: intentFrom(value),
  }
}

function semanticFieldValues(context: TextOpenWorldCreatorEditTargetContextV1): EditableValueV1[] {
  const semanticFields = new Map(context.semanticDraft.fields.map(field => [field.fieldId, field.value]))
  return context.editableFields.map(descriptor => {
    if (!semanticFields.has(descriptor.fieldId)) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_1beb23e53534e31af35c99e2", `编辑目标字段缺少当前值：${sfErrorP0}`, {p0: sfErrorP0}))(`${(descriptor.fieldId)}`)
    }
    const value = semanticFields.get(descriptor.fieldId)
    return { descriptor, value, baseValue: value }
  })
}

function normalizedJson(value: unknown): string {
  return JSON.stringify(value)
}

function displayValue(field: EditableValueV1): string | number | boolean {
  if (field.descriptor.valueKind === 'string-array') {
    return Array.isArray(field.value) ? field.value.join('\n') : ''
  }
  if (field.descriptor.valueKind === 'number') {
    return typeof field.value === 'number' ? field.value : ''
  }
  if (field.descriptor.valueKind === 'boolean') return field.value === true
  return typeof field.value === 'string' ? field.value : ''
}

function warningCodes(candidate: TextOpenWorldCreatorEditCandidateV1 | null): string[] {
  if (!candidate) return []
  return [...new Set(candidate.validation.issues
    .filter(issue => issue.severity === 'warning')
    .map(issue => issue.code))].sort((left, right) => left.localeCompare(right))
}

function errorMessage(cause: unknown) {
  return preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause))
}

export default function TextOpenWorldCreatorArtifactEditor(
  props: TextOpenWorldCreatorArtifactEditorProps,
) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const selectionKey = [
    props.selection.scope.projectId,
    props.selection.scope.worldId,
    props.selection.scope.workId,
    props.selection.productionId,
    props.selection.buildId,
    props.selection.expectedSnapshotHash,
    props.selection.artifactKey,
    props.selection.entityIdentity ?? 'artifact',
  ].join(':')
  const generation = useRef(0)
  const [context, setContext] = useState<TextOpenWorldCreatorEditTargetContextV1 | null>(null)
  const [fields, setFields] = useState<EditableValueV1[]>([])
  const [mode, setMode] = useState<'direct' | 'agent'>('direct')
  const [authorInstruction, setAuthorInstruction] = useState('')
  const [state, setState] = useState<CreatorEditViewStateV1>({
    runId: null,
    runState: null,
    blockerKind: null,
    intakeMode: null,
    blockedReason: null,
    candidate: null,
    intent: null,
  })
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [repairPreview, setRepairPreview] = useState<CreatorRepairPreviewV1 | null>(null)
  const [repairPreviewLoading, setRepairPreviewLoading] = useState(false)
  const [repairPreviewAttempted, setRepairPreviewAttempted] = useState(false)
  const [repairAcknowledged, setRepairAcknowledged] = useState(false)
  const [repairCreated, setRepairCreated] = useState(false)
  const [abandonUnknownOutcomeArmed, setAbandonUnknownOutcomeArmed] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [notice, setNotice] = useSfProjectMessageState('')

  const restore = useCallback(async () => {
    if (!props.eligible) return
    const current = ++generation.current
    setLoading(true)
    setError('')
    try {
      const [prepared, latest] = await Promise.all([
        prepareTextOpenWorldCreatorArtifactEditV1(props.selection),
        readLatestTextOpenWorldCreatorArtifactEditStateV1({ selection: props.selection }),
      ])
      if (generation.current !== current) return
      const nextContext = preparedContext(prepared)
      const nextState = viewState(latest)
      const nextFields = semanticFieldValues(nextContext)
      if (nextState.candidate) {
        const operations = new Map(nextState.candidate.patch.operations
          .map(operation => [operation.fieldId, operation.value]))
        for (const field of nextFields) {
          if (operations.has(field.descriptor.fieldId)) field.value = operations.get(field.descriptor.fieldId)
        }
        // A formal Agent run is exactly one model call. Every later revision is
        // a deterministic author Patch over the persisted candidate.
        setMode('direct')
      }
      setContext(nextContext)
      setFields(nextFields)
      setState(nextState)
      setAbandonUnknownOutcomeArmed(false)
      setAcknowledgedWarnings(nextState.intent?.warningAcknowledgementCodes ?? [])
      if (nextState.intent) {
        setNotice(new SfProjectCopyText("/source_7ea6c073229f4f7c7117bf8b", '修改意图已确认，等待影响分析；当前 Build 未被改写。'))
      }
    } catch (cause) {
      if (generation.current === current) setError(errorMessage(cause))
    } finally {
      if (generation.current === current) setLoading(false)
    }
  }, [props.eligible, props.selection, setError, setNotice])

  useEffect(() => {
    setContext(null)
    setFields([])
    setMode('direct')
    setAuthorInstruction('')
    setState({
      runId: null,
      runState: null,
      blockerKind: null,
      intakeMode: null,
      blockedReason: null,
      candidate: null,
      intent: null,
    })
    setAbandonUnknownOutcomeArmed(false)
    setAcknowledgedWarnings([])
    setRepairPreview(null)
    setRepairPreviewLoading(false)
    setRepairPreviewAttempted(false)
    setRepairAcknowledged(false)
    setRepairCreated(false)
    setError('')
    setNotice('')
    void restore()
    return () => { generation.current += 1 }
  }, [restore, selectionKey, setError, setNotice])

  const loadRepairPreview = useCallback(async () => {
    if (!state.intent || repairCreated) return
    const current = ++generation.current
    setRepairPreviewLoading(true)
    setRepairPreviewAttempted(true)
    setRepairPreview(null)
    setRepairAcknowledged(false)
    setError('')
    try {
      const preview = await previewTextOpenWorldCreatorArtifactRepairV1({
        scope: props.selection.scope,
        productionId: props.selection.productionId,
        buildId: props.selection.buildId,
      })
      if (generation.current === current) setRepairPreview(preview)
    } catch (cause) {
      if (generation.current === current) setError(errorMessage(cause))
    } finally {
      if (generation.current === current) setRepairPreviewLoading(false)
    }
  }, [props.selection, repairCreated, state.intent, setError])

  useEffect(() => {
    if (state.intent && !repairPreview && !repairPreviewLoading
      && !repairPreviewAttempted && !repairCreated) {
      void loadRepairPreview()
    }
  }, [loadRepairPreview, repairCreated, repairPreview, repairPreviewAttempted,
    repairPreviewLoading, state.intent])

  const operations = useMemo<TextOpenWorldCreatorEditPatchOperationV1[]>(() => fields
    .filter(field => normalizedJson(field.value) !== normalizedJson(field.baseValue))
    .map(field => ({
      op: 'replace',
      fieldId: field.descriptor.fieldId,
      baseValueHash: field.descriptor.baseValueHash,
      value: field.value,
    })), [fields])
  const warnings = useMemo(() => warningCodes(state.candidate), [state.candidate])
  const allWarningsAcknowledged = warnings.every(code => acknowledgedWarnings.includes(code))
  const tooManyOperations = operations.length
    > TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_LIMITS_V1.maximumPatchOperations
  const candidateConfirmable = state.candidate != null
    && ['ready', 'usable-with-warnings'].includes(state.candidate.status)
    && allWarningsAcknowledged
    && state.intent == null

  const updateField = (fieldId: string, value: unknown) => {
    setFields(current => current.map(field => field.descriptor.fieldId === fieldId
      ? { ...field, value }
      : field))
  }

  const chooseMode = (next: 'direct' | 'agent', focus = false) => {
    if (next === 'agent' && state.candidate) return
    setMode(next)
    if (focus) {
      queueMicrotask(() => document
        .getElementById(`text-open-world-creator-edit-tab-${next}`)?.focus())
    }
  }

  const resetFields = () => {
    setFields(current => current.map(field => ({ ...field, value: field.baseValue })))
    setAuthorInstruction('')
    setError('')
    setNotice(new SfProjectCopyText("/source_7f26bf88c7bbe9404acebffc", '已恢复本次目标的基线字段；当前 Build 始终未被改写。'))
  }

  const acceptCandidateResult = (raw: unknown) => {
    const next = viewState(raw)
    if (!next.candidate) throw new SfProjectCopyError("/source_eca2aafac10878b7703a0a0f", '本次执行没有形成可复核的修改候选')
    setState(next)
    setMode('direct')
    setAcknowledgedWarnings([])
    const candidateOperations = new Map(next.candidate.patch.operations
      .map(operation => [operation.fieldId, operation.value]))
    setFields(current => current.map(field => candidateOperations.has(field.descriptor.fieldId)
      ? { ...field, value: candidateOperations.get(field.descriptor.fieldId) }
      : field))
    setNotice(next.candidate.mode === 'agent'
      ? new SfFeedbackText("/source_634496215d0e290ad577907a", 'Agent 修改候选已持久化；后续修订只改字段且不会再次调用模型。当前 Build 未被改写。')
      : new SfFeedbackText("/source_e61b861fc6943ce5e841a3ef", '修改候选已持久化；尚未改写当前 Build。'))
  }

  const submitCandidate = async () => {
    if (!context || state.intent) return
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      const raw = state.candidate && state.runId != null
        ? await reviseTextOpenWorldCreatorArtifactEditCandidateV1({
          selection: props.selection,
          runId: state.runId,
          operations,
        })
        : await generateTextOpenWorldCreatorArtifactEditCandidateV1(mode === 'direct'
          ? { selection: props.selection, mode, operations }
          : { selection: props.selection, mode, authorInstruction: authorInstruction.trim() })
      acceptCandidateResult(raw)
    } catch (cause) {
      const message = errorMessage(cause)
      try {
        await restore()
      } finally {
        setError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const reject = async () => {
    if (state.runId == null || !state.candidate || state.intent) return
    setSubmitting(true)
    setError('')
    try {
      await rejectTextOpenWorldCreatorArtifactEditCandidateV1({
        selection: props.selection,
        runId: state.runId,
      })
      setState({
        runId: null,
        runState: 'rejected',
        blockerKind: null,
        intakeMode: null,
        blockedReason: null,
        candidate: null,
        intent: null,
      })
      setFields(current => current.map(field => ({ ...field, value: field.baseValue })))
      setMode('direct')
      setAuthorInstruction('')
      setAcknowledgedWarnings([])
      setNotice(new SfProjectCopyText("/source_bee302d3a116b7110329218c", '修改方案已拒绝；当前 Build 未被改写。'))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  const confirmCandidate = async () => {
    if (!candidateConfirmable || state.runId == null) return
    setSubmitting(true)
    setError('')
    try {
      const raw = await confirmTextOpenWorldCreatorArtifactEditIntentV1({
        selection: props.selection,
        runId: state.runId,
        warningAcknowledgementCodes: warnings,
      })
      const next = viewState(raw)
      setState(current => ({
        runId: next.runId ?? current.runId,
        runState: next.runState ?? 'completed',
        blockerKind: next.blockerKind,
        intakeMode: next.intakeMode,
        blockedReason: next.blockedReason,
        candidate: next.candidate ?? current.candidate,
        intent: next.intent,
      }))
      setNotice(new SfProjectCopyText("/source_7ea6c073229f4f7c7117bf8b", '修改意图已确认，等待影响分析；当前 Build 未被改写。'))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  const resumeIntake = async () => {
    if (state.blockerKind !== 'intake-ready' || state.runId == null) return
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      const raw = await resumeTextOpenWorldCreatorArtifactEditIntakeV1({
        selection: props.selection,
        runId: state.runId,
      })
      acceptCandidateResult(raw)
    } catch (cause) {
      const message = errorMessage(cause)
      try {
        await restore()
      } finally {
        setError(message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const cancelIntake = async () => {
    if (state.blockerKind !== 'intake-ready' || state.runId == null) return
    setSubmitting(true)
    setError('')
    try {
      await cancelTextOpenWorldCreatorArtifactEditIntakeV1({
        selection: props.selection,
        runId: state.runId,
      })
      await restore()
      setNotice(new SfProjectCopyText("/source_38669e29ebc677f7ee790163", '尚未调用模型的修改请求已取消；没有产生模型费用，当前 Build 未被改写。'))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  const abandonUnknownOutcome = async () => {
    if (state.blockerKind !== 'model-outcome-unknown'
      || state.runId == null || !abandonUnknownOutcomeArmed) return
    setSubmitting(true)
    setError('')
    try {
      await abandonTextOpenWorldCreatorArtifactEditUnknownModelOutcomeV1({
        selection: props.selection,
        runId: state.runId,
        acknowledgePossibleCharge: true,
      })
      setAbandonUnknownOutcomeArmed(false)
      await restore()
      setNotice(new SfProjectCopyText("/source_5152a1b140bda7ad443e90b1", '结果未知的模型请求已由作者明确放弃；系统没有自动重发。当前 Build 未被改写。'))
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  const authorizeRepair = async () => {
    if (!repairPreview || !repairAcknowledged || repairCreated) return
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      const receipt = await authorizeTextOpenWorldCreatorArtifactRepairV1({
        scope: props.selection.scope,
        productionId: repairPreview.productionId,
        expectedStateRevision: repairPreview.productionStateRevision,
        baseBuildNumber: repairPreview.baseBuildNumber,
        expectedBasePlanHash: repairPreview.basePlanHash,
        expectedHandoffSetHash: repairPreview.impactPlan.handoffSetHash,
        expectedImpactPlanHash: repairPreview.impactPlan.impactPlanHash,
        expectedTargetPlanHash: repairPreview.targetPlanHash,
      })
      if (!receipt.ok) {
        if (typeof receipt.result.message === 'string') throw productionCommandError(receipt)
        const code = receipt.errorCode ?? 'unknown'
        throw new SfProjectCopyError('/source_553a5dd26ecee7dbb0f4657b', `修复 Build 创建失败：${code}`, {p0: code})
      }
      setRepairCreated(true)
      setNotice(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_0f0101252d07c7b512147d88", `修复 Build #${sfFeedbackP0} 已创建；原 Build 保持不变，等待执行受影响任务。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(repairPreview.impactPlan.targetBuildNumber)))
      await props.onRepairBuildCreated?.({
        productionId: repairPreview.productionId,
        baseBuildNumber: repairPreview.baseBuildNumber,
        targetBuildNumber: repairPreview.impactPlan.targetBuildNumber,
      })
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  if (!props.eligible) {
    return <section
      className="mt-5 rounded-lg border border-border bg-bg-base p-4"
      data-testid="text-open-world-creator-artifact-editor-unavailable"
    >
      <h4 className="text-xs font-semibold"><SfProjectMessage id="/source_60695f24a7e35a84e43cca47" /></h4>
      <p className="mt-2 text-xs leading-5 text-text-muted">
        {props.ineligibleReason ?? <SfProjectMessage2 id="/source_88271c962ee3e24ea27e3c46" />}
      </p>
    </section>
  }

  return <section
    className="mt-5 rounded-xl border border-accent/30 bg-bg-base p-4"
    data-testid="text-open-world-creator-artifact-editor"
    aria-busy={loading || submitting}
  >
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h4 className="flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_c38f7507f73988dd6773ee62" params={{p0: (<PencilLine className="h-4 w-4 text-accent" aria-hidden="true" />)}} /></h4>
        <p className="mt-1 max-w-2xl text-[11px] leading-5 text-text-muted">
          <SfProjectMessage id="/source_786cb31a043062b53a9e5ebb" /></p>
      </div>
      <button
        type="button"
        onClick={() => void restore()}
        disabled={loading || submitting}
        className="inline-flex items-center gap-1.5 rounded border border-border px-2.5 py-1.5 text-[11px] disabled:opacity-40"
      ><SfProjectMessage id="/source_d475b5f2535195a11f98be19" params={{p0: (loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />)}} /></button>
    </div>

    {error && <div role="alert" className="mt-3 rounded border border-danger/40 bg-danger/5 p-3 text-xs text-danger">
      <AlertTriangle className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />{error}
    </div>}
    {notice && <p role="status" className="mt-3 rounded border border-accent/30 bg-accent/5 p-3 text-xs leading-5">
      <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5 text-accent" aria-hidden="true" />{notice}
    </p>}

    {loading && !context ? <p className="py-6 text-center text-xs text-text-muted"><SfProjectMessage id="/source_d6367e6bc43ca0fddc770024" params={{p0: (<Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin" aria-hidden="true" />)}} /></p> : context && <>
      <dl className="mt-4 grid gap-2 text-[10px] sm:grid-cols-2">
        <div className="rounded border border-border p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_0ea59770d0ac30a7ee8c2d58" /></dt><dd className="mt-1 break-all font-mono">{context.target.artifactKey}{context.target.entityIdentity ? ` · ${context.target.entityIdentity}` : <SfProjectMessage2 id="/source_29369796a568f17818b9f10c" />}</dd></div>
        <div className="rounded border border-border p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_85346eba4f56207eafcb1141" /></dt><dd className="mt-1"><SfProjectMessage id="/source_055ff70cdd032943e227d700" params={{p0: (context.ownerSiblingGroup.outputArtifactKeys.length), p1: (context.ownerSiblingGroup.ownerTaskKey)}} /></dd></div>
      </dl>

      {state.blockerKind === 'intake-ready' && <div
        className="mt-4 rounded border border-accent/40 bg-accent/5 p-3 text-xs leading-5"
        data-testid="text-open-world-creator-edit-intake-ready"
      >
        <strong><SfProjectMessage id="/source_2eb827b6f2aad3dd5ba1dde8" /></strong>
        <p className="mt-1"><SfProjectMessage id="/source_f4e1f1314d7e0a158ace9f45" params={{p0: (state.blockedReason), p1: (state.runId ?? getSfHelperCopy().text("/source_f1632d9b47563ba85c183880")), p2: (state.intakeMode ?? getSfHelperCopy().text("/source_c60ccdec1427d4ed6f5399f0"))}} /></p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={submitting || state.runId == null}
            onClick={() => void cancelIntake()}
            className="rounded border border-border px-3 py-2 text-[11px] disabled:opacity-40"
          ><SfProjectMessage id="/source_6ab9402521b2d4d4234d4260" /></button>
          <button
            type="button"
            disabled={submitting || state.runId == null}
            onClick={() => void resumeIntake()}
            className="inline-flex items-center gap-2 rounded bg-accent px-3 py-2 text-[11px] font-medium text-white disabled:opacity-40"
          ><SfProjectMessage id="/source_f4da89e87a407f8ceb2208fb" params={{p0: (submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />)}} /></button>
        </div>
      </div>}

      {state.blockerKind === 'model-outcome-unknown' && <div
        className="mt-4 rounded border border-warning/40 bg-warning/5 p-3 text-xs leading-5"
        data-testid="text-open-world-creator-edit-model-outcome-blocker"
      >
        <strong><SfProjectMessage id="/source_e302c5283925bdc22e1bc096" /></strong>
        <p className="mt-1"><SfProjectMessage id="/source_02f89743e1833d23378dd18d" params={{p0: (state.blockedReason), p1: (state.runId ?? getSfHelperCopy().text("/source_f1632d9b47563ba85c183880"))}} /></p>
        {!abandonUnknownOutcomeArmed ? <button
          type="button"
          disabled={submitting || state.runId == null}
          onClick={() => setAbandonUnknownOutcomeArmed(true)}
          className="mt-3 rounded border border-warning/60 px-3 py-2 text-[11px] disabled:opacity-40"
        ><SfProjectMessage id="/source_cb57395b1e5255e4fcb55a54" /></button> : <div
          className="mt-3 rounded border border-danger/40 bg-danger/5 p-3"
          data-testid="text-open-world-creator-edit-abandon-confirmation"
        >
          <strong className="text-danger"><SfProjectMessage id="/source_c3d04fad32a14a751a131aba" /></strong>
          <p className="mt-1"><SfProjectMessage id="/source_220b98a37af6ee3cb8c0ace2" /></p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setAbandonUnknownOutcomeArmed(false)}
              className="rounded border border-border px-3 py-2 text-[11px] disabled:opacity-40"
            ><SfProjectMessage3 id="/source_6ac408937df50ca23dffe96c" /></button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void abandonUnknownOutcome()}
              className="rounded bg-danger px-3 py-2 text-[11px] font-medium text-white disabled:opacity-40"
            ><SfProjectMessage id="/source_21c55150786d544c6ecfd106" /></button>
          </div>
        </div>}
      </div>}

      {state.blockerKind === 'impact-analysis-pending' && <div
        className="mt-4 rounded border border-accent/40 bg-accent/5 p-3 text-xs leading-5"
        data-testid="text-open-world-creator-edit-impact-analysis-blocker"
      >
        <strong><SfProjectMessage id="/source_3434f084ed115b315b51284a" /></strong>
        <p className="mt-1"><SfProjectMessage id="/source_ea7cfb169ed8dea08bced49f" params={{p0: (state.blockedReason), p1: (state.runId ?? getSfHelperCopy().text("/source_f1632d9b47563ba85c183880"))}} /></p>
      </div>}

      {!state.intent && !state.blockedReason && <div className="mt-4">
        <div role="tablist" aria-label={sfProjectCopy.text("/source_d376c7916e1790f97621c442")} className="grid grid-cols-2 gap-1 rounded-lg bg-bg-surface p-1">
          <button
            id="text-open-world-creator-edit-tab-direct"
            type="button"
            role="tab"
            aria-selected={mode === 'direct'}
            aria-controls="text-open-world-creator-edit-panel-direct"
            tabIndex={mode === 'direct' ? 0 : -1}
            onClick={() => chooseMode('direct')}
            onKeyDown={event => {
              if (!state.candidate && ['ArrowLeft', 'ArrowRight', 'End'].includes(event.key)) {
                event.preventDefault()
                chooseMode('agent', true)
              }
            }}
            className={`rounded px-3 py-2 text-xs ${mode === 'direct' ? 'bg-accent text-white' : 'text-text-muted'}`}
          ><SfProjectMessage id="/source_3a6f90dc0756686ef180f987" params={{p0: (<PencilLine className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />)}} /></button>
          <button
            id="text-open-world-creator-edit-tab-agent"
            type="button"
            role="tab"
            aria-selected={mode === 'agent'}
            aria-controls="text-open-world-creator-edit-panel-agent"
            tabIndex={mode === 'agent' ? 0 : -1}
            onClick={() => chooseMode('agent')}
            onKeyDown={event => {
              if (['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) {
                event.preventDefault()
                chooseMode('direct', true)
              }
            }}
            disabled={state.candidate != null}
            title={state.candidate ? sfProjectCopy2.text("/source_c0126d7c601231516cb749e1") : undefined}
            className={`rounded px-3 py-2 text-xs disabled:opacity-40 ${mode === 'agent' ? 'bg-accent text-white' : 'text-text-muted'}`}
          ><SfProjectMessage id="/source_78dbcfebbc719c8e4225372c" params={{p0: (<Bot className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />)}} /></button>
        </div>

        {state.candidate && <p className="mt-2 text-[10px] leading-4 text-text-muted">
          <SfProjectMessage id="/source_114439a527aa09d276ec79bb" /></p>}

        {mode === 'direct' ? <div
          id="text-open-world-creator-edit-panel-direct"
          role="tabpanel"
          aria-labelledby="text-open-world-creator-edit-tab-direct"
          className="mt-3 max-h-[36rem] space-y-3 overflow-y-auto pr-1"
        >
          {fields.map(field => <label key={field.descriptor.fieldId} className="block rounded border border-border p-3 text-xs">
            <span className="font-medium">{field.descriptor.label}</span>
            <code className="ml-2 break-all text-[9px] text-text-muted">{field.descriptor.fieldId}</code>
            {field.descriptor.valueKind === 'boolean' ? <span className="mt-2 flex items-center gap-2"><SfProjectMessage id="/source_63957cb2f53c9454f3708603" params={{p0: (<input
                type="checkbox"
                checked={displayValue(field) === true}
                onChange={event => updateField(field.descriptor.fieldId, event.target.checked)}
              />)}} /></span> : field.descriptor.valueKind === 'number' ? <input
              type="number"
              aria-label={field.descriptor.label}
              value={displayValue(field) as string | number}
              onChange={event => updateField(field.descriptor.fieldId,
                event.target.value === '' ? '' : Number(event.target.value))}
              className="mt-2 w-full rounded border border-border bg-bg-elevated px-3 py-2 text-text-primary"
            /> : <textarea
              aria-label={field.descriptor.label}
              value={displayValue(field) as string}
              onChange={event => updateField(
                field.descriptor.fieldId,
                field.descriptor.valueKind === 'string-array'
                  ? event.target.value.split('\n').map(item => item.trim()).filter(Boolean)
                  : event.target.value,
              )}
              rows={field.descriptor.valueKind === 'string-array' ? 4 : 3}
              placeholder={field.descriptor.valueKind === 'string-array' ? sfProjectCopy2.text("/source_c1cf8a29541a84c6660bff31") : undefined}
              className="mt-2 w-full resize-y rounded border border-border bg-bg-elevated px-3 py-2 text-text-primary"
            />}
            <span className="mt-1 block text-[9px] text-text-muted"><SfProjectMessage id="/source_822afec27083919dbd8e1cee" params={{p0: (field.descriptor.valueKind)}} /></span>
          </label>)}
          {!fields.length && <p className="rounded border border-dashed border-border p-5 text-center text-xs text-text-muted"><SfProjectMessage id="/source_fcf5943b8bd3af0aeccbf1c7" /></p>}
        </div> : <div
          id="text-open-world-creator-edit-panel-agent"
          role="tabpanel"
          aria-labelledby="text-open-world-creator-edit-tab-agent"
          className="mt-3"
        >
          <label className="block text-xs font-medium"><SfProjectMessage id="/source_5e5c621232115917e991d039" params={{p0: (<textarea
              value={authorInstruction}
              onChange={event => setAuthorInstruction(event.target.value)}
              rows={5}
              maxLength={8_000}
              placeholder={sfProjectCopy.text("/source_27612c432681b18fab0fe94e")}
              className="mt-2 w-full resize-y rounded border border-border bg-bg-elevated px-3 py-2 text-text-primary"
            />)}} /></label>
          <p className="mt-2 text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_6224299e731f2638a2e0c6af" /></p>
        </div>}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <button type="button" onClick={resetFields} disabled={submitting} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-40"><SfProjectMessage id="/source_8dd7c823be2d28a99acabb50" /></button>
            {mode === 'direct' && <span className={`ml-2 text-[10px] ${tooManyOperations ? 'text-danger' : 'text-text-muted'}`}><SfProjectMessage id="/source_84b6145a60d9557afd351aa2" params={{p0: (operations.length), p1: (TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_LIMITS_V1.maximumPatchOperations)}} /></span>}
          </div>
          <button
            type="button"
            onClick={() => void submitCandidate()}
            disabled={submitting || tooManyOperations
              || (mode === 'direct' ? operations.length === 0 : !authorInstruction.trim())}
            className="inline-flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {state.candidate ? <SfProjectMessage2 id="/source_8c084a4db6cfe2ba680cf8a8" /> : <SfProjectMessage2 id="/source_1ce35359bd275ab7acf3461d" />}
          </button>
        </div>
      </div>}

      {state.candidate && <section className="mt-4 rounded-lg border border-border bg-bg-elevated p-4" aria-labelledby="text-open-world-edit-candidate-title">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h5 id="text-open-world-edit-candidate-title" className="text-xs font-semibold"><SfProjectMessage id="/source_a603ef6d10dbe08030508079" /></h5>
            <code className="mt-1 block break-all text-[9px] text-text-muted">{state.candidate.candidateHash}</code>
          </div>
          <span className="rounded-full border border-border px-2 py-1 text-[10px]">{state.candidate.status}</span>
        </div>

        <dl className="mt-3 grid gap-2 text-[10px] sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_aef43249b9f7d1758010bbbd" /></dt><dd className="mt-1">{state.candidate.patch.operations.length}</dd></div>
          <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_cbcc68b18bb9b8a34a054165" /></dt><dd className="mt-1">{state.candidate.rebuiltArtifacts.length}/{state.candidate.ownerSiblingGroup.outputArtifactKeys.length}</dd></div>
          <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_b32368daaec1bc087b3856e1" /></dt><dd className="mt-1">{state.candidate.mode} · {state.runState ?? <SfProjectMessage2 id="/source_93e474c68ed556478a63700b" />}</dd></div>
          <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_1aab53c2481cdacf7bd4a2da" /></dt><dd className="mt-1"><SfProjectMessage id="/source_a36059a6c68d6b2b261b74c8" params={{p0: (state.candidate.modelUsage.modelCalls), p1: (state.candidate.modelUsage.inputTokens + state.candidate.modelUsage.outputTokens), p2: (state.candidate.modelUsage.durationMs), p3: (state.candidate.modelUsage.costUsd == null ? '' : ` · $${state.candidate.modelUsage.costUsd.toFixed(4)}`)}} /></dd></div>
        </dl>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <section className="rounded border border-border bg-bg-base p-3">
            <h6 className="text-[11px] font-medium"><SfProjectMessage id="/source_d1df19d623e36f32fd6204eb" /></h6>
            <ul className="mt-2 space-y-1.5 text-[10px]">
              {state.candidate.rebuiltArtifacts.map(artifact => <li key={artifact.artifactKey} className="break-all font-mono"><SfProjectMessage id="/source_6f47fa6f45b2b0845ca92c0c" params={{p0: (artifact.artifactKey), p1: (artifact.nextVersion), p2: (artifact.contentHash.slice(0, 12))}} /></li>)}
            </ul>
          </section>
          <section className="rounded border border-border bg-bg-base p-3">
            <h6 className="text-[11px] font-medium"><SfProjectMessage id="/source_63e0d9085bdc1380d0b59106" /></h6>
            <p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_be9d7b13d6592e8dba14c1b6" params={{p0: (state.candidate.validation.passedGateIds.length), p1: (state.candidate.validation.requiredGateIds.length)}} /></p>
            <ul className="mt-2 space-y-1 text-[10px]">
              {state.candidate.validation.requiredGateIds.map(gate => <li key={gate}>
                {state.candidate!.validation.passedGateIds.includes(gate) ? '✓' : '○'} {gate}
              </li>)}
            </ul>
          </section>
        </div>

        {!!state.candidate.validation.issues.length && <section className="mt-3">
          <h6 className="text-[11px] font-medium"><SfProjectMessage id="/source_581a7d2843385db98623c961" /></h6>
          <ul className="mt-2 space-y-2">
            {state.candidate.validation.issues.map((issue, index) => <li
              key={`${issue.code}:${issue.fieldId ?? ''}:${index}`}
              className={`rounded border p-2 text-[10px] ${issue.severity === 'error' ? 'border-danger/40 bg-danger/5' : 'border-warning/40 bg-warning/5'}`}
            >
              <code>{issue.severity} · {issue.code}</code>
              <p className="mt-1 leading-4">{issue.message}</p>
            </li>)}
          </ul>
        </section>}

        {!!warnings.length && !state.intent && <fieldset className="mt-3 rounded border border-warning/40 bg-warning/5 p-3">
          <legend className="px-1 text-[11px] font-medium"><SfProjectMessage id="/source_9fc7fd1ce5318369dc0433c6" /></legend>
          <div className="space-y-2">
            {warnings.map(code => {
              const candidate = state.candidate!
              const issue = candidate.validation.issues.find(item => item.code === code)
              return <label key={code} className="flex items-start gap-2 text-[10px] leading-4">
                <input
                  type="checkbox"
                  checked={acknowledgedWarnings.includes(code)}
                  onChange={event => setAcknowledgedWarnings(current => event.target.checked
                    ? [...new Set([...current, code])]
                    : current.filter(item => item !== code))}
                />
                <span><code>{code}</code>{issue ? `：${issue.message}` : ''}</span>
              </label>
            })}
          </div>
        </fieldset>}

        {!state.intent && <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => void reject()}
            disabled={submitting || state.runId == null}
            className="inline-flex items-center justify-center gap-1.5 rounded border border-danger/50 px-3 py-2 text-xs text-danger disabled:opacity-40"
          ><SfProjectMessage id="/source_f5200c2990168dae4be2895f" params={{p0: (<XCircle className="h-3.5 w-3.5" aria-hidden="true" />)}} /></button>
          <button
            type="button"
            onClick={() => void confirmCandidate()}
            disabled={submitting || !candidateConfirmable || state.runId == null}
            className="inline-flex items-center justify-center gap-1.5 rounded bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
          ><SfProjectMessage id="/source_fc9a77c527094df7071c1e4e" params={{p0: (<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />)}} /></button>
        </div>}
      </section>}

      {state.intent && <section
        className="mt-4 rounded-lg border border-accent/40 bg-accent/5 p-4"
        aria-labelledby="text-open-world-repair-impact-title"
        data-testid="text-open-world-creator-repair-impact"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h5 id="text-open-world-repair-impact-title" className="text-xs font-semibold">
              <SfProjectMessage id="/source_d6c852395dd5cf81c5e763fe" /></h5>
            <p className="mt-1 max-w-2xl text-[10px] leading-5 text-text-muted">
              <SfProjectMessage id="/source_4a4fa09d3166fbf87342b8e8" /></p>
          </div>
          <button
            type="button"
            onClick={() => void loadRepairPreview()}
            disabled={repairPreviewLoading || submitting || repairCreated}
            className="inline-flex items-center gap-1.5 rounded border border-border px-2.5 py-1.5 text-[10px] disabled:opacity-40"
          ><SfProjectMessage id="/source_4053100aa9863f5fb01cbd88" params={{p0: (repairPreviewLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />)}} /></button>
        </div>

        {repairPreviewLoading && <p className="mt-4 text-xs text-text-muted"><SfProjectMessage id="/source_cab21450b24965c252bcc473" params={{p0: (<Loader2 className="mr-1.5 inline h-3.5 w-3.5 animate-spin" aria-hidden="true" />)}} /></p>}

        {repairPreview && <>
          <dl className="mt-4 grid gap-2 text-[10px] sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage3 id="/source_efdb5a3cd4d5216023e8bd86" /></dt><dd className="mt-1">#{repairPreview.baseBuildNumber} → #{repairPreview.impactPlan.targetBuildNumber}</dd></div>
            <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_8e3ca88620b8eb2c15473786" /></dt><dd className="mt-1">{repairPreview.impactPlan.targetTaskKeys.length}</dd></div>
            <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_9439041d7fcbce60c1cd1a61" /></dt><dd className="mt-1">{repairPreview.impactPlan.staleTaskKeys.length}</dd></div>
            <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_725f248a2c0b7560dbc5b4cf" /></dt><dd className="mt-1">{repairPreview.impactPlan.reuseTaskKeys.length}</dd></div>
            <div className="rounded border border-border bg-bg-base p-2"><dt className="text-text-muted"><SfProjectMessage id="/source_43fb2e31c651881e29210e36" /></dt><dd className="mt-1">{repairPreview.impactPlan.estimatedRerunBudget.modelCalls} / {repairPreview.impactPlan.estimatedRerunBudget.mediaCalls}</dd></div>
          </dl>

          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            <section className="rounded border border-border bg-bg-base p-3">
              <h6 className="text-[11px] font-medium"><SfProjectMessage id="/source_ae1bb109993c5a951023b4d6" /></h6>
              <ul className="mt-2 space-y-1 text-[10px]">
                {repairPreview.impactPlan.targetTaskKeys.map(key => <li key={key}><code>{key}</code></li>)}
              </ul>
            </section>
            <section className="rounded border border-border bg-bg-base p-3">
              <h6 className="text-[11px] font-medium"><SfProjectMessage id="/source_3145d0ea70be288f727c99ab" /></h6>
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-[10px]">
                {repairPreview.impactPlan.staleTaskKeys
                  .filter(key => !repairPreview.impactPlan.targetTaskKeys.includes(key))
                  .map(key => <li key={key}><code>{key}</code></li>)}
              </ul>
            </section>
            <section className="rounded border border-border bg-bg-base p-3">
              <h6 className="text-[11px] font-medium"><SfProjectMessage id="/source_9667c7bc0be822f24a08f8f6" /></h6>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-[10px]">
                <div><dt className="text-text-muted"><SfProjectMessage3 id="/source_f2e1225c89ad5140b36dab8d" /></dt><dd>{(repairPreview.impactPlan.estimatedRerunBudget.inputTokens + repairPreview.impactPlan.estimatedRerunBudget.outputTokens).toLocaleString(getSfDisplayLocale())}</dd></div>
                <div><dt className="text-text-muted"><SfProjectMessage id="/source_00c2db94e00e7146e9b08e64" /></dt><dd><SfProjectMessage id="/source_67d54f9c74b780b7c8b29102" params={{p0: (Math.ceil(repairPreview.impactPlan.estimatedRerunBudget.durationMs / 1000))}} /></dd></div>
                <div><dt className="text-text-muted"><SfProjectMessage id="/source_56da0c91e4af574d5fdde7ee" /></dt><dd><SfProjectMessage id="/source_bc6e9e8802708b892fef3341" params={{p0: (repairPreview.impactPlan.estimatedRerunBudget.storageBytes.toLocaleString(getSfDisplayLocale()))}} /></dd></div>
                <div><dt className="text-text-muted"><SfProjectMessage id="/source_0dfe4f48d9a95ca1b943b16f" /></dt><dd>{repairPreview.impactPlan.estimatedRerunBudget.maximumCostUsd == null ? <SfProjectMessage2 id="/source_b769180d023c4d197936da60" /> : `$${repairPreview.impactPlan.estimatedRerunBudget.maximumCostUsd.toFixed(4)}`}</dd></div>
              </dl>
            </section>
          </div>

          {!repairCreated && <div className="mt-4 rounded border border-warning/40 bg-warning/5 p-3">
            <label className="flex items-start gap-2 text-[10px] leading-5">
              <input
                type="checkbox"
                checked={repairAcknowledged}
                onChange={event => setRepairAcknowledged(event.target.checked)}
              />
              <span><SfProjectMessage id="/source_aec44c0b2ddb3f023bde3127" /></span>
            </label>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => void authorizeRepair()}
                disabled={submitting || !repairAcknowledged}
                className="inline-flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
              ><SfProjectMessage id="/source_4b08492bfacd8097f04a99a3" params={{p0: (submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />)}} /></button>
            </div>
          </div>}
        </>}
      </section>}
    </>}
  </section>
}
