import { getProjectCopy } from '../../i18n/project-copy-browser'
import { displayMasterUI } from '../../i18n/master-ui'
import { LocalizedDomainError } from '../../i18n/domain-error'
import { LocalizedMessageError } from '../../i18n/message-error'
import { translate } from '../../i18n/core'
import { getLang } from '../../i18n'
import { masterResultPartV1, ownedMasterMessageV1, type MasterResultPartV1 } from '../../i18n/master-message-presentation'
import { masterBudgetMessagePartsV1 } from '../../i18n/master-budget-messages'
import { MasterUIErrorV1 } from '../../i18n/master-ui-errors'
import { isLangCode, type LangCode } from '../../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { usePromptStore } from '../../stores/prompt'
import { freezePromptExecutionOptionsV1 } from '../../lib/agent/prompt-execution'
import type { PromptTemplate } from '../../lib/types/prompt'
import { revalidateMasterConversationCandidateV1, settleMasterConversationPhaseV1 } from '../../lib/agent/master-conversation-candidates'
import {
  bindMasterCopilotStopV1, claimMasterCopilotScope, isMasterCopilotScopeBusy, masterCopilotAuthorScopeKeyV1, MASTER_COPILOT_SYNC_EVENT, notifyMasterCopilotSync,
  readVisibleCandidateDraft, releaseMasterCopilotScope, setVisibleCandidateDraft,
  type MasterCopilotSyncDetail, type VisibleMasterCandidateDraftV1,
} from '../../lib/agent/master-copilot-session'
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from '../../lib/agent/run/owner-scope'
import { ensureAgentWelcomeV1, MASTER_AUTHOR_CONVERSATION_PURPOSE, WORLD_HISTORY_MASTER_PURPOSE_V1 } from '../../lib/agent/conversation-channel'
import type { TaskLengthPlanV1 } from '../../lib/types/agent-run'
import { planMasterConversationTurnV1, prepareMasterConversationExecutionV1, readPendingMasterConversationPlanV1,
  recordMasterConversationRequestV1 } from '../../lib/agent/master-conversation-workflow'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  appendAgentEvent,
  getOrCreateAgentConversation,
  readAgentEvents,
  saveLongformPlanningSummaryV1,
  updateAgentEventCandidate,
} from '../../lib/agent/conversations'
import {
  type ExecutedMasterCandidate,
  type MasterAgentTask,
  type MasterAgentPlan,
  type PinnedMasterAgentTaskV1,
  type MasterCandidatePayload,
} from '../../lib/agent/orchestrator'
import {
  findResumableMasterAgentRunV1,
  projectWorldviewImportedHistoryV2,
  findEndableWorldviewRunV2,
  endWorldviewMasterRunV2,
  findWorldviewReceivedRunV2,
  readWorldviewReceivedContentV2,
  type EndableWorldviewRunV2,
  type WorldviewReceivedRunV2,
  recoverMasterPhaseHandoffWithWorldviewV2 as recoverLongformPhaseHandoffV1,
  runMasterWithWorldviewV2 as runDurableMasterAgentPlanV1,
  adoptMasterWithWorldviewV2 as commitMasterAgentCandidateAdoptionV1,
  rejectMasterWithWorldviewV2 as rejectMasterAgentCandidateV1,
  recoverMasterWithWorldviewV2 as recoverPendingMasterAgentAdoptionsV1,
  verifyMasterWithWorldviewV2 as verifyMasterAgentRunV1,
} from '../../lib/agent/run/master-worldview-v2'
import type { AgentEvent, Project } from '../../lib/types'
import { parseAgentEventPayload } from '../../lib/types'
import { AgentTeamBudgetTracker } from '../../lib/agent/team-budget'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import type { CandidateLocalDraftStateV1 } from '../../lib/authoring/candidate-local-save-evidence'
import {
  CandidateDraftSyncErrorV1,
  flushCandidateDraftV1,
  flushCandidateDraftsV1,
  hasPendingCandidateDraftsV1,
  queueCandidateDraftV1,
} from '../../lib/agent/candidate-draft-coordinator'
import {
  creativeArtifactCanAdoptV1,
} from '../../lib/agent/creative-reliability'
import {
  HARNESS_LIFECYCLE_DETAIL_TEXTS_V1 as lifecycleText,
  HARNESS_LIFECYCLE_CODE_SEPARATOR_V1,
  buildPendingHarnessLifecycleEvidenceV1,
  buildSettledHarnessLifecycleEvidenceV1,
  type HarnessLifecycleEvidenceV1,
} from '../../lib/agent/harness-evidence'
import {
  classifyHarnessFailureV1,
  type HarnessFailureClassV1,
} from '../../lib/agent/run/harness-failure'
import {
  StructuredOutputPipelineErrorV1,
  StructuredOutputRepairFailedErrorV1,
} from '../../lib/agent/structured-output-pipeline'

const failureLabels = {
  save: (locale: LangCode) => getProjectCopy(locale).text('/source_e4892fe2cdf12bbf8c624130'),
  scope: (locale: LangCode) => getProjectCopy(locale).text('/source_4be2433f9a485e65de94fbfe'),
  context: (locale: LangCode) => getProjectCopy(locale).text('/source_6e10d01e699206b505cd2b64'),
  budget: (locale: LangCode) => getProjectCopy(locale).text('/source_61647679a411b048536eb197'),
  provider: (locale: LangCode) => getProjectCopy(locale).text('/source_43de42b3b4b7260e666905ca'),
  parse: (locale: LangCode) => getProjectCopy(locale).text('/source_32c191fccda2b058b1e4440d'),
  schema: (locale: LangCode) => getProjectCopy(locale).text('/source_06491e90eb6bbe553678701f'),
  gate: (locale: LangCode) => getProjectCopy(locale).text('/source_08fcd9f0316e59b30d4ce198'),
  candidate: (locale: LangCode) => getProjectCopy(locale).text('/source_ddc21923aa8f96304fe2c123'),
  stale: (locale: LangCode) => getProjectCopy(locale).text('/source_68a320dbbe739cd4d9ccd9db'),
  adoption: (locale: LangCode) => getProjectCopy(locale).text('/source_ea662601be98ece3e8b2da75'),
  terminal: (locale: LangCode) => getProjectCopy(locale).text('/source_551962c53f26231ed02565b3'),
} satisfies Record<HarnessFailureClassV1, (locale: LangCode) => string>

function errorMessage(error: unknown, locale: LangCode = getLang()): string {
  if (error instanceof LocalizedDomainError) return error.formatNative(locale)
  if (error instanceof LocalizedMessageError) return translate(locale, error.key, error.params)
  if (error instanceof Error && error.message.trim()) return error.message
  return displayMasterUI(locale, 'operationFailed')
}

interface MasterCopilotErrorStateV1 { message: string; cause?: unknown }
type MasterCopilotErrorActionV1 = string | null | ((current: string | null) => string | null) | { message: string; cause: unknown }
/** Message compatibility and the original cause move atomically. Keeping a
 * cause here is transient UI state; conversation/run payloads remain unchanged. */
function reduceMasterCopilotErrorV1(previous: MasterCopilotErrorStateV1 | null, action: MasterCopilotErrorActionV1): MasterCopilotErrorStateV1 | null {
  if (action !== null && typeof action === 'object') return action
  const message = typeof action === 'function' ? action(previous?.message ?? null) : action
  if (message === null) return null
  if (typeof action === 'function' && message === previous?.message) return previous
  return { message }
}

function structuredOutputFailurePayload(error: unknown): unknown {
  if (error instanceof StructuredOutputRepairFailedErrorV1) {
    return {
      version: 1,
      errorClass: 'structured-output-repair-failed',
      status: error.runEvidence.status,
      adoptable: false,
      structuredOutputEvidence: error.runEvidence,
    }
  }
  if (error instanceof StructuredOutputPipelineErrorV1) {
    return {
      version: 1,
      errorClass: 'structured-output-blocked',
      status: error.evidence.status,
      adoptable: false,
      structuredOutputEvidence: {
        version: 1,
        schemaId: error.evidence.schemaId,
        target: error.evidence.target,
        status: error.evidence.status,
        attempts: [{ callIndex: 1, purpose: 'generate', evidence: error.evidence }],
        repair: null,
      },
    }
  }
  return undefined
}

async function classifiedFailurePayload(
  error: unknown,
  stage?: HarnessFailureClassV1,
): Promise<{ message: string; payload: Record<string, unknown> }> {
  const failure = await classifyHarnessFailureV1(error, { stage })
  const structured = structuredOutputFailurePayload(error)
  const locale = getLang()
  const label = failureLabels[failure.failureClass](locale)
  return {
    message: locale === 'zh-CN' ? `【${label}】${errorMessage(error, locale)}` : `[${label}] ${errorMessage(error, locale)}`,
    payload: {
      ...(structured && typeof structured === 'object' ? structured as Record<string, unknown> : { version: 1 }),
      harnessFailure: failure,
    },
  }
}

export type { VisibleMasterCandidateDraftV1 } from '../../lib/agent/master-copilot-session'

export interface PendingMasterCandidate {
  event: AgentEvent
  payload: MasterCandidatePayload
  lifecycle?: HarnessLifecycleEvidenceV1
}

export function useMasterCopilot(input: {
  project: Project
  worldGroupId: number | null
  historyAuthoring?: boolean
  discussionOnly?: boolean
  unsent?: { current: { scope: string; text: string } | null }
}) {
  const { project, worldGroupId, unsent, discussionOnly } = input
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [events, setEvents] = useState<AgentEvent[]>([])
  const requestOwner = useRef<string | null>(null)
  const [authorRequest, setAuthorRequest] = useState('')
  const [activeTaskLengthPlan, setActiveTaskLengthPlan] = useState<TaskLengthPlanV1 | null>(null)
  const [activeLengthProgress, setActiveLengthProgress] = useState<{rounds:number;words:number;status:string}|null>(null)
  const [activeRequest, setActiveRequest] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [recoveryAvailable, setRecoveryAvailable] = useState(false)
  const [endableWorldviewRun,setEndableWorldviewRun] = useState<EndableWorldviewRunV2|null>(null)
  const [receivedWorldviewRun, setReceivedWorldviewRun] = useState<WorldviewReceivedRunV2 | null>(null)
  const [errorState, setError] = useReducer(reduceMasterCopilotErrorV1, null)
  const error = errorState?.message ?? null
  const [, refreshVisibleCandidateDraft] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const runtimeCandidates = useRef(new Map<number, ExecutedMasterCandidate>())
  const localCandidateDrafts = useRef(new Map<number, string>())
  const candidateSaveStates = useRef(new Map<number, CandidateLocalDraftStateV1>())
  const reloadSequence = useRef(0)
  const activeCandidateScope = useRef('')
  const workspaceScope = useMemo<AgentRunOwnerScopeV1 | undefined>(() => (
    input.historyAuthoring && project.workspacePurpose === 'world-engine' && project.id != null && project.activeWorldId != null
      ? { projectId: project.id, worldId: project.activeWorldId }
      : project.id != null && project.activeWorldId != null && project.activeWorkId != null
      ? { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId }
      : undefined
  ), [project.activeWorkId, project.activeWorldId, project.id, project.workspacePurpose, input.historyAuthoring])
  const scopeKey = masterCopilotAuthorScopeKeyV1({ projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId },
    worldGroupId, input.historyAuthoring && project.workspacePurpose === 'world-engine')

  activeCandidateScope.current = scopeKey

  const overlayLocalCandidateDrafts = useCallback((rows: AgentEvent[]): AgentEvent[] => (
    rows.map(event => {
      if (event.id == null) return event
      const draft = localCandidateDrafts.current.get(event.id)
      return draft == null ? event : { ...event, content: draft }
    })
  ), [])

  const reload = useCallback(async (id: number) => {
    const request = ++reloadSequence.current
    try {
      const rows = await projectWorldviewImportedHistoryV2(workspaceScope && isWorkAgentRunScopeV1(workspaceScope) ? workspaceScope : undefined,await readAgentEvents(id, workspaceScope))
      const endable = workspaceScope && isWorkAgentRunScopeV1(workspaceScope) ? await findEndableWorldviewRunV2({scope:workspaceScope,conversationId:id}) : null
      const received = workspaceScope && isWorkAgentRunScopeV1(workspaceScope) ? await findWorldviewReceivedRunV2({ scope: workspaceScope, conversationId: id, worldGroupId }) : null
      if (activeCandidateScope.current === scopeKey && request === reloadSequence.current) {
        setEvents(overlayLocalCandidateDrafts(rows))
        setEndableWorldviewRun(endable)
        setReceivedWorldviewRun(received)
      }
    } catch (cause) {
      if (activeCandidateScope.current === scopeKey && request === reloadSequence.current) throw cause
    }
  }, [overlayLocalCandidateDrafts, scopeKey, workspaceScope, worldGroupId])

  useEffect(() => {
    if (conversationId == null || typeof window === 'undefined') return
    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<MasterCopilotSyncDetail>).detail
      if (detail?.scopeKey !== scopeKey) return
      setBusy(detail.busy)
      void reload(conversationId).catch(cause => {
        if (activeCandidateScope.current === scopeKey) setError({ message: errorMessage(cause), cause })
      })
    }
    window.addEventListener(MASTER_COPILOT_SYNC_EVENT, handleSync)
    return () => window.removeEventListener(MASTER_COPILOT_SYNC_EVENT, handleSync)
  }, [conversationId, reload, scopeKey])

  const recordTask = useCallback(async (
    task: MasterAgentTask,
    status: 'running' | 'completed' | 'failed',
    error?: string,
  ) => {
    if (conversationId == null) return
    await appendAgentEvent({
      projectId: project.id!,
      conversationId,
      kind: 'task',
      content: error || task.instruction,
      payload: { taskId: task.id, agentId: task.agentId, status, error },
      scope: workspaceScope,
    })
    notifyMasterCopilotSync(scopeKey)
  }, [conversationId, project.id, scopeKey, workspaceScope])

  useEffect(() => {
    let active = true
    abortRef.current?.abort()
    runtimeCandidates.current.clear()
    localCandidateDrafts.current.clear()
    candidateSaveStates.current.clear()
    reloadSequence.current++
    requestOwner.current = null
    setConversationId(null)
    setEvents([])
    setAuthorRequest('')
    setActiveRequest(null)
    setActiveTaskLengthPlan(null)
    setActiveLengthProgress(null)
    setEndableWorldviewRun(null)
    setReceivedWorldviewRun(null)
    setBusy(isMasterCopilotScopeBusy(scopeKey))
    setRecoveryAvailable(false)
    setError(null)
    setLoading(true)
    void (async () => {
      const conversation = await getOrCreateAgentConversation({
        projectId: project.id!,
        worldGroupId,
        purpose: workspaceScope && !isWorkAgentRunScopeV1(workspaceScope) ? WORLD_HISTORY_MASTER_PURPOSE_V1 : MASTER_AUTHOR_CONVERSATION_PURPOSE,
        scope: workspaceScope,
      })
      if (!active) return
      requestOwner.current = `${scopeKey}:${conversation.id}`
      setConversationId(conversation.id!)
      if (unsent?.current?.scope === `${scopeKey}:${conversation.id}`) setAuthorRequest(unsent.current.text)
      // Short fiction shares the registered conversation, without entering
      // planning, run recovery or adoption for a long-form work.
      if (discussionOnly) {
        const rows = await readAgentEvents(conversation.id!, workspaceScope)
        if (active) { setEvents(rows); setLoading(false) }
        return
      }
      if (workspaceScope) {
        const recovered = await recoverPendingMasterAgentAdoptionsV1(workspaceScope)
        for (const runId of recovered.recoveredRunIds) {
          await verifyMasterAgentRunV1({ scope: workspaceScope, runId })
        }
      }
      if (workspaceScope && isWorkAgentRunScopeV1(workspaceScope) && !isMasterCopilotScopeBusy(scopeKey)) await recoverLongformPhaseHandoffV1(workspaceScope, conversation.id!)
      const endable = workspaceScope && isWorkAgentRunScopeV1(workspaceScope) ? await findEndableWorldviewRunV2({scope:workspaceScope,conversationId:conversation.id!}) : null
      if(active && activeCandidateScope.current===scopeKey)setEndableWorldviewRun(endable)
      const received = workspaceScope && isWorkAgentRunScopeV1(workspaceScope) ? await findWorldviewReceivedRunV2({ scope: workspaceScope, conversationId: conversation.id!, worldGroupId }) : null
      if (active && activeCandidateScope.current === scopeKey) setReceivedWorldviewRun(received)
      let rows = await projectWorldviewImportedHistoryV2(workspaceScope && isWorkAgentRunScopeV1(workspaceScope) ? workspaceScope : undefined,await readAgentEvents(conversation.id!, workspaceScope))
      if (!rows.length) {
        await ensureAgentWelcomeV1({
          projectId: project.id!,
          conversationId: conversation.id!,
          ...ownedMasterMessageV1(getLang(), [{ key: 'systemWelcome', params: {} }]),
          scope: workspaceScope,
        })
        rows = await projectWorldviewImportedHistoryV2(workspaceScope && isWorkAgentRunScopeV1(workspaceScope) ? workspaceScope : undefined,await readAgentEvents(conversation.id!, workspaceScope))
      }
      if (active) {
        setEvents(overlayLocalCandidateDrafts(rows))
        const resumable = workspaceScope
          ? await findResumableMasterAgentRunV1({ scope: workspaceScope, conversationId: conversation.id! })
          : null
        if (!active) return
        setRecoveryAvailable(resumable != null)
        setLoading(false)
      }
    })().catch(error => {
      if (active) {
        console.error('[master-copilot] load failed', error)
        setError({ message: errorMessage(error), cause: error })
        setLoading(false)
      }
    })
    return () => {
      active = false
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [overlayLocalCandidateDrafts, project.id, scopeKey, workspaceScope, worldGroupId, unsent, discussionOnly])

  // Retain an unsent instruction only for this mounted novel workspace and
  // conversation. Never read the previous conversation during a scope change.
  useEffect(() => {
    if (!unsent || loading || conversationId == null) return
    const scope = `${scopeKey}:${conversationId}`
    if (scope !== requestOwner.current) return
    if (authorRequest) unsent.current = { scope, text: authorRequest }
    else if (unsent.current?.scope === scope) unsent.current = null
  }, [authorRequest, conversationId, loading, unsent, scopeKey])

  const candidateDraftPrefix = conversationId == null
    ? null
    : `${scopeKey}:conversation:${conversationId}:candidate:`
  const candidateDraftKey = useCallback((eventId: number) => {
    if (conversationId == null) throw new MasterUIErrorV1('conversationNotReady')
    return `${scopeKey}:conversation:${conversationId}:candidate:${eventId}`
  }, [conversationId, scopeKey])

  useEffect(() => {
    if (!candidateDraftPrefix || typeof window === 'undefined') return
    const prefix = candidateDraftPrefix
    const flush = () => { void flushCandidateDraftsV1(prefix).catch(() => undefined) }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasPendingCandidateDraftsV1(prefix)) return
      flush()
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('pagehide', flush)
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      flush()
    }
  }, [candidateDraftPrefix])

  const pendingCandidates = useMemo(() => {
    const resolved = new Set<number>()
    events.filter(event => event.kind === 'confirmation').forEach(event => {
      const payload = parseAgentEventPayload<{ candidateEventId?: number }>(event, {})
      if (typeof payload.candidateEventId === 'number') resolved.add(payload.candidateEventId)
    })
    return events
      .filter(event => event.kind === 'candidate' && event.id != null && !resolved.has(event.id))
      .flatMap(event => {
        const payload = parseAgentEventPayload<MasterCandidatePayload>(event, {
          version: 1,
          taskId: '',
          agentId: 'character',
          skillId: 'character.create',
          label: getProjectCopy().text('/source_81a94c80a57b05213ab735d0'),
          contextSources: [],
          baseSnapshot: {},
        })
        if (
          event.durableRunId == null
          || payload.runId !== event.durableRunId
          || typeof payload.runStepId !== 'string'
          || typeof payload.candidateHash !== 'string'
        ) return []
        return [{
          event,
          payload,
          lifecycle: buildPendingHarnessLifecycleEvidenceV1({
            runId: payload.runId,
            candidateEventId: event.id,
            contentRevision: payload.contentRevision,
            contextManifestHash: payload.contextManifestHash,
            candidateHash: payload.candidateHash,
            contextEvidence: payload.contextEvidence,
            promptExecutionEvidence: payload.promptExecutionEvidence,
            ...(payload.creativeArtifact != null && !creativeArtifactCanAdoptV1(payload.creativeArtifact)
              ? { blockedReason: lifecycleText.stageReliabilityBlocked }
              : {}),
          }),
        }]
      })
  }, [events])

  const submitRequest = useCallback(async (
    requestOverride?: string,
    options?: { pinnedTask?: PinnedMasterAgentTaskV1; planningOnly?: boolean; freeDiscussion?: boolean; discussionSource?: 'none' | 'worldview' | 'characters' | 'story-core'; confirmedPlan?: MasterAgentPlan; instructionLocale?: LangCode },
  ) => {
    options = options ? structuredClone(options) : undefined
    const instructionLocale = options?.instructionLocale === undefined ? getLang() : options.instructionLocale
    const request = (requestOverride ?? authorRequest).trim()
    if (!request || busy || conversationId == null) return
    if (discussionOnly && (!options?.planningOnly || !options.freeDiscussion || options.discussionSource !== 'none'
      || options.pinnedTask || options.confirmedPlan)) return
    if (pendingCandidates.length && !options?.planningOnly) return
    const scopeOwner = claimMasterCopilotScope(scopeKey)
    if (!scopeOwner) return
    const controller = new AbortController()
    bindMasterCopilotStopV1(scopeKey, scopeOwner, controller)
    let planningTimedOut = false
    const planningTimer = options?.planningOnly ? setTimeout(() => {
      planningTimedOut = true
      controller.abort()
    }, 90000) : undefined
    abortRef.current?.abort()
    abortRef.current = controller
    setBusy(true)
    setActiveRequest(request)
    setActiveTaskLengthPlan(null)
    setActiveLengthProgress(null)
    setError(null)
    if (requestOverride === undefined) {
      setAuthorRequest('')
      if (unsent?.current?.scope === `${scopeKey}:${conversationId}`) unsent.current = null
    }
    try {
      await flushPendingEditsV1()
      if (candidateDraftPrefix) await flushCandidateDraftsV1(candidateDraftPrefix)
      const target = { projectId: project.id!, conversationId, scope: workspaceScope, worldGroupId }
      await recordMasterConversationRequestV1(target, request)
      await reload(conversationId)
      // New authoring starts use the actual provider capacity. Keep one tracker
      // from planning through execution so its accounting is never reset.
      const teamBudget = new AgentTeamBudgetTracker('service-capacity')
      let reviewedPlan = options?.confirmedPlan
      if (!reviewedPlan) {
        const drafted = await planMasterConversationTurnV1(target, { request, instructionLocale, budget: teamBudget, signal: controller.signal,
          pinnedTask: options?.pinnedTask, planningOnly: options?.planningOnly, freeDiscussion: options?.freeDiscussion,
          discussionSource: options?.discussionSource, readOnlyDiscussion: options?.planningOnly && pendingCandidates.length > 0 })
        if (drafted.published) return
        reviewedPlan = drafted.plan
      }
      if (controller.signal.aborted) throw new DOMException(getProjectCopy(instructionLocale).text('/source_6e2635c2cec9a202b43db317'), 'AbortError')
      const plan = await prepareMasterConversationExecutionV1(target, reviewedPlan, { confirmed: !!options?.confirmedPlan, instructionLocale,
        planStartMessage: getProjectCopy(instructionLocale).text('/source_34c1a6a760229148ad40bea3') })
      await reload(conversationId)

      if (!workspaceScope) {
        throw new MasterUIErrorV1('workspaceIdentityMissing')
      }
      const durable = await runDurableMasterAgentPlanV1({
        scope: workspaceScope,
        worldGroupId,
        conversationId,
        plan,
        budget: teamBudget,
        signal: controller.signal,
        onDurableBoundary: ({ runId }) => { bindMasterCopilotStopV1(scopeKey, scopeOwner, controller, runId) },
        onTask: recordTask,
        onLengthPlan: plan => { if (activeCandidateScope.current === scopeKey) setActiveTaskLengthPlan(plan) },
        onLengthProgress: progress => { if (activeCandidateScope.current === scopeKey) setActiveLengthProgress(progress) },
      })
      const candidates = durable.candidates.map(candidate => ({
        payload: candidate.payload,
        draft: candidate.draft,
        runtimeNode: candidate.runtime?.runtimeNode ?? ({} as any),
        runtimeOutput: candidate.runtime?.runtimeOutput ?? candidate.draft,
      }))
      for (const candidate of durable.candidates) {
        if (candidate.event.id != null && candidate.runtime) {
          runtimeCandidates.current.set(candidate.event.id, candidate.runtime)
        }
      }
      await appendAgentEvent({
        projectId: project.id!,
        conversationId,
        kind: 'message',
        role: 'assistant',
          ...ownedMasterMessageV1(instructionLocale, [
            { key: 'systemCandidatesReady', params: { count: candidates.length } },
            ...masterBudgetMessagePartsV1(durable.budgetEvidence),
          ]),
          scope: workspaceScope,
      })
    } catch (error) {
      if (controller.signal.aborted) {
        const message = ownedMasterMessageV1(instructionLocale, [{ key: planningTimedOut ? 'systemPlanningTimeout' : 'systemStopped', params: {} }])
        if (planningTimedOut && activeCandidateScope.current === scopeKey) {
          const cause = new MasterUIErrorV1('systemPlanningTimeout')
          setError({ message: cause.message, cause })
        }
        await appendAgentEvent({ projectId: project.id!, conversationId, kind: 'message', role: 'assistant', ...message, scope: workspaceScope })
      } else {
        const failure = await classifiedFailurePayload(error)
        if (activeCandidateScope.current === scopeKey) setError({ message: failure.message, cause: error })
        await appendAgentEvent({
          projectId: project.id!,
          conversationId,
          kind: 'error',
          content: failure.message,
          payload: failure.payload,
          scope: workspaceScope,
        })
        await appendAgentEvent({
          projectId: project.id!,
          conversationId,
          kind: 'message',
          role: 'assistant',
          ...ownedMasterMessageV1(instructionLocale, [{ key: 'systemRunIncomplete', params: { diagnostic: failure.message } }]),
          scope: workspaceScope,
        })
      }
    } finally {
      clearTimeout(planningTimer)
      if (abortRef.current === controller) abortRef.current = null
      releaseMasterCopilotScope(scopeKey, scopeOwner)
      if (activeCandidateScope.current === scopeKey) { setActiveRequest(null); setBusy(false) }
      try {
        await reload(conversationId)
        if (workspaceScope) {
          const resumable = await findResumableMasterAgentRunV1({ scope: workspaceScope, conversationId })
          if (activeCandidateScope.current === scopeKey) setRecoveryAvailable(resumable != null)
        }
      } catch (cause) {
        if (activeCandidateScope.current === scopeKey) setError({ message: errorMessage(cause), cause })
      }
      notifyMasterCopilotSync(scopeKey)
    }
  }, [
    candidateDraftPrefix,
    unsent,
    discussionOnly,
    authorRequest,
    busy,
    conversationId,
    pendingCandidates.length,
    project.id,
    recordTask,
    reload,
    scopeKey,
    worldGroupId,
    workspaceScope,
  ])

  const pendingPlan = useMemo(() => readPendingMasterConversationPlanV1(events)?.plan ?? null, [events])
  const discuss = useCallback((freeDiscussion = false, discussionSource: 'none' | 'worldview' | 'characters' | 'story-core' = 'none') => submitRequest(undefined, { planningOnly: true, freeDiscussion, discussionSource }), [submitRequest])
  const confirmPlan = useCallback(() => pendingPlan ? submitRequest(getProjectCopy().text('/source_7b05752ce0d9bbfd9fd9b148'), { confirmedPlan: pendingPlan }) : Promise.resolve(), [pendingPlan, submitRequest])
  const submit = useCallback(() => submitRequest(), [submitRequest])

  /** Freeze the actual click before an outer editor/save barrier yields. The
   * returned action stays local to this UI operation and performs no work until
   * the original guarded callback invokes it. */
  const prepareTargetedRequest = useCallback((
    request: string,
    pinnedTask: PinnedMasterAgentTaskV1,
    instructionLocale: LangCode = getLang(),
  ) => {
    if (!isLangCode(instructionLocale)) throw new Error('I18N_UNSUPPORTED_LOCALE')
    const frozenTask = structuredClone(pinnedTask)
    const prompt = frozenTask.promptExecution, historyPrompt = prompt?.moduleKey.startsWith('history.')
    let template: PromptTemplate | undefined, captureFailure: { cause: unknown } | undefined
    if (historyPrompt && prompt?.selection === undefined) {
      try { template = structuredClone(usePromptStore.getState().getActive(prompt!.moduleKey, 'zh-CN')) }
      catch (cause) { captureFailure = { cause } }
    }
    return async () => {
      let task = frozenTask
      if (historyPrompt && prompt) {
        if (captureFailure) throw captureFailure.cause
        await prepareBuiltinPromptLocale(instructionLocale)
        const options = await freezePromptExecutionOptionsV1({ request: prompt, instructionLocale,
          ...(template ? { template: resolveBuiltinPrompt(template, instructionLocale) } : {}) })
        task = { ...frozenTask, promptExecution: { ...prompt, selection: { template: options.template, templateHash: options.templateHash } } }
      }
      return submitRequest(request, { pinnedTask: task, instructionLocale })
    }
  }, [submitRequest])
  const submitTargetedRequest = useCallback((
    request: string,
    pinnedTask: PinnedMasterAgentTaskV1,
    instructionLocale?: LangCode,
  ) => prepareTargetedRequest(request, pinnedTask, instructionLocale)(), [prepareTargetedRequest])

  const resume = useCallback(async () => {
    if (busy || conversationId == null || !workspaceScope || activeCandidateScope.current !== scopeKey) return
    const messageLocale = getLang()
    // The lookup is part of the author's action. A late result must not start a
    // run after stop, unmount or a switch to another conversation.
    const scopeOwner = claimMasterCopilotScope(scopeKey)
    if (!scopeOwner) return
    const controller = new AbortController()
    abortRef.current = controller
    const ownsView = () => activeCandidateScope.current === scopeKey && abortRef.current === controller
    setBusy(true)
    setError(null)
    let phase: 'lookup' | 'running' | 'completed' = 'lookup'
    try {
      bindMasterCopilotStopV1(scopeKey, scopeOwner, controller)
      const runId = await findResumableMasterAgentRunV1({ scope: workspaceScope, conversationId })
      if (controller.signal.aborted || !ownsView()) return
      if (runId == null) {
        setRecoveryAvailable(false)
        return
      }
      bindMasterCopilotStopV1(scopeKey, scopeOwner, controller, runId)
      phase = 'running'
      const result = await runDurableMasterAgentPlanV1({
        scope: workspaceScope,
        worldGroupId,
        runId,
        signal: controller.signal,
        onTask: recordTask,
        onLengthPlan: plan => { if (ownsView()) setActiveTaskLengthPlan(plan) },
        onLengthProgress: progress => { if (ownsView()) setActiveLengthProgress(progress) },
      })
      phase = 'completed'
      if (ownsView()) {
        setRecoveryAvailable(false)
        for (const candidate of result.candidates) {
          if (candidate.event.id != null && candidate.runtime) {
            runtimeCandidates.current.set(candidate.event.id, candidate.runtime)
          }
        }
      }
      await appendAgentEvent({
        projectId: project.id!,
        conversationId,
        kind: 'message',
        role: 'assistant',
        ...ownedMasterMessageV1(messageLocale, [{ key: 'systemResumed', params: { count: result.candidates.length } }]),
        scope: workspaceScope,
      })
    } catch (error) {
      if (!ownsView() || controller.signal.aborted) return
      if (phase !== 'running') {
        setError({ message: errorMessage(error), cause: error })
        return
      }
      try {
        const failure = await classifiedFailurePayload(error)
        if (!ownsView() || controller.signal.aborted) return
        setError({ message: failure.message, cause: error })
        await appendAgentEvent({
          projectId: project.id!,
          conversationId,
          kind: 'message',
          role: 'assistant',
          ...ownedMasterMessageV1(messageLocale, [{ key: 'systemResumeFailed', params: { diagnostic: failure.message } }], failure.payload),
          scope: workspaceScope,
        })
      } catch (cause) {
        if (ownsView()) setError({ message: errorMessage(cause), cause })
      }
    } finally {
      try {
        if (phase !== 'lookup' && ownsView()) {
          const resumable = await findResumableMasterAgentRunV1({ scope: workspaceScope, conversationId })
          if (ownsView()) setRecoveryAvailable(resumable != null)
        }
      } catch (cause) {
        if (ownsView()) setError({ message: errorMessage(cause), cause })
      } finally {
        if (abortRef.current === controller) abortRef.current = null
        // Releasing broadcasts the busy state and refreshes events for all mounted panels.
        releaseMasterCopilotScope(scopeKey, scopeOwner)
      }
    }
  }, [busy, conversationId, project.id, recordTask, scopeKey, worldGroupId, workspaceScope])

  const updateCandidate = useCallback((eventId: number, draft: string, visible?: { rawValue: string; error?: string }): Promise<void> => {
    const key = candidateDraftKey(eventId)
    const editingScope = scopeKey
    if (!visible && readVisibleCandidateDraft(key)) {
      const cause = new MasterUIErrorV1('candidateEditsUnconfirmed')
      setError({ message: cause.message, cause })
      return Promise.resolve()
    }
    const revision = (candidateSaveStates.current.get(eventId)?.revision ?? 0) + 1
    candidateSaveStates.current.set(eventId, { revision, status: visible?.error ? 'blocked' : 'saving', error: visible?.error })
    refreshVisibleCandidateDraft(value => value + 1)
    const edit: VisibleMasterCandidateDraftV1 | undefined = visible && {
      ...visible,
      status: visible.error ? 'blocked' : 'saving',
    }
    if (edit) {
      setVisibleCandidateDraft(key, edit)
      refreshVisibleCandidateDraft(value => value + 1)
    }
    if (!visible?.error) {
      localCandidateDrafts.current.set(eventId, draft)
      setEvents(current => current.map(event => event.id === eventId
        ? { ...event, content: draft }
        : event))
    }
    setError(visible?.error ?? null)
    queueCandidateDraftV1({
      key,
      draft,
      persist: persistedDraft => visible?.error ? Promise.reject(new Error(visible.error)) : updateAgentEventCandidate(
        eventId,
        project.id!,
        persistedDraft,
        workspaceScope,
        {
          revalidateCreativeArtifact: ({ creativeArtifact, payload }) => (
            revalidateMasterConversationCandidateV1({
              draft: persistedDraft,
              creativeArtifact,
              payload,
            })
          ),
        },
      ),
      onSynced: (persistedDraft, result) => {
        if (result != null && typeof result !== 'string') return
        if (edit && !visible?.error && readVisibleCandidateDraft(key) === edit && persistedDraft === draft) {
          setVisibleCandidateDraft(key)
          if (activeCandidateScope.current === editingScope) refreshVisibleCandidateDraft(value => value + 1)
        }
        if (activeCandidateScope.current !== editingScope) return
        const currentDraft = localCandidateDrafts.current.get(eventId)
        if (currentDraft === persistedDraft) {
          localCandidateDrafts.current.delete(eventId)
          const previousSave = candidateSaveStates.current.get(eventId)
          if (persistedDraft === draft && previousSave?.revision === revision) {
            candidateSaveStates.current.set(eventId, { revision, status: 'idle' })
            if (previousSave.error) setError(current => current === previousSave.error ? null : current)
          }
        }
        const nextPayload = typeof result === 'string' ? result : null
        // An older read may finish after this committed revision. Its snapshot
        // cannot replace the acknowledged author draft or its durable payload.
        reloadSequence.current++
        setEvents(current => current.map(event => event.id === eventId
          ? {
              ...event,
              content: localCandidateDrafts.current.get(eventId) ?? persistedDraft,
              ...(nextPayload ? { payload: nextPayload } : {}),
            }
          : event))
        notifyMasterCopilotSync(editingScope)
      },
      onError: syncError => {
        if (edit && !visible?.error && readVisibleCandidateDraft(key) === edit) {
          edit.status = 'failed'
          edit.error = syncError.message
          if (activeCandidateScope.current === editingScope) refreshVisibleCandidateDraft(value => value + 1)
        }
        if (activeCandidateScope.current === editingScope) {
          candidateSaveStates.current.set(eventId, { revision, status: visible?.error ? 'blocked' : 'failed', error: syncError.message })
          refreshVisibleCandidateDraft(value => value + 1)
          setError({ message: syncError.message, cause: syncError })
        }
      },
    })
    return Promise.resolve()
  }, [candidateDraftKey, project.id, scopeKey, workspaceScope])

  const discardVisibleCandidateDraft = useCallback(async (eventId: number): Promise<void> => {
    if (conversationId == null || isMasterCopilotScopeBusy(scopeKey)) return
    const key = candidateDraftKey(eventId)
    const current = readVisibleCandidateDraft(key)
    if (!current || current.status === 'discarding') return
    const discarding: VisibleMasterCandidateDraftV1 = { rawValue: current.rawValue, status: 'discarding' }
    const revision = (candidateSaveStates.current.get(eventId)?.revision ?? 0) + 1
    candidateSaveStates.current.set(eventId, { revision, status: 'discarding' })
    setVisibleCandidateDraft(key, discarding)
    refreshVisibleCandidateDraft(value => value + 1)
    // Serialize the read behind any in-flight save of this candidate. Discard
    // does not write a revision or resurrect an older optimistic value.
    queueCandidateDraftV1({
      key,
      draft: current.rawValue,
      persist: async () => {
        const rows = await readAgentEvents(conversationId, workspaceScope)
        const saved = rows.find(event => event.id === eventId && event.kind === 'candidate')
        if (!saved) throw new MasterUIErrorV1('savedCandidateMissing')
        return saved
      },
      onSynced: (_draft, result) => {
        if (!result || typeof result !== 'object' || readVisibleCandidateDraft(key) !== discarding) return
        const saved = result as AgentEvent
        if (saved.id !== eventId || saved.kind !== 'candidate') return
        setVisibleCandidateDraft(key)
        if (activeCandidateScope.current !== scopeKey) return
        localCandidateDrafts.current.delete(eventId)
        candidateSaveStates.current.set(eventId, { revision, status: 'idle' })
        reloadSequence.current++
        setEvents(rows => rows.map(event => event.id === eventId ? saved : event))
        setError(null)
        refreshVisibleCandidateDraft(value => value + 1)
        notifyMasterCopilotSync(scopeKey)
      },
      onError: syncError => {
        if (readVisibleCandidateDraft(key) !== discarding) return
        discarding.status = 'failed'
        discarding.error = syncError.message
        if (activeCandidateScope.current === scopeKey) {
          candidateSaveStates.current.set(eventId, { revision, status: 'failed', error: syncError.message })
          setError({ message: syncError.message, cause: syncError })
          refreshVisibleCandidateDraft(value => value + 1)
        }
      },
    })
    await flushCandidateDraftV1(key).catch(() => undefined)
  }, [candidateDraftKey, conversationId, scopeKey, workspaceScope])

  const resolveCandidate = useCallback(async (
    candidate: PendingMasterCandidate,
    decision: 'adopted' | 'rejected',
  ) => {
    if (busy || conversationId == null || candidate.event.id == null) return
    const messageLocale = getLang()
    const scopeOwner = claimMasterCopilotScope(scopeKey)
    if (!scopeOwner) return
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setError(null)
    let shouldReload = false
    let failureStage: HarnessFailureClassV1 = 'candidate'
    try {
      const draftKey = candidateDraftKey(candidate.event.id)
      await flushPendingEditsV1()
      await flushCandidateDraftV1(candidateDraftKey(candidate.event.id))
      const persistedEvents = await readAgentEvents(conversationId, workspaceScope)
      const visible = readVisibleCandidateDraft(draftKey)
      if (visible) throw new CandidateDraftSyncErrorV1(draftKey, visible.error ?? getProjectCopy(messageLocale).text('/source_da431126b8fe89c63d3539eb'))
      const persistedEvent = persistedEvents.find(event => event.id === candidate.event.id && event.kind === 'candidate')
      if (!persistedEvent) throw new MasterUIErrorV1('candidateMissingAfterSync')
      const persistedCandidate: PendingMasterCandidate = {
        event: persistedEvent,
        payload: parseAgentEventPayload<MasterCandidatePayload>(persistedEvent, {
          version: 1,
          taskId: '',
          agentId: 'character',
          skillId: 'character.create',
          label: getProjectCopy().text('/source_81a94c80a57b05213ab735d0'),
          contextSources: [],
          baseSnapshot: {},
        }),
      }
      shouldReload = true
      const feedback: MasterResultPartV1[] = [{ key: '/source_099e87744d6043148ee68a95', params: {} }]
      const terminal: MasterResultPartV1[] = []
      let downstream: string[] = []
      let lifecycleEvidence: HarnessLifecycleEvidenceV1 | undefined
      const durableCandidate = persistedCandidate.event.durableRunId != null
        && persistedCandidate.payload.runId === persistedCandidate.event.durableRunId
        && typeof persistedCandidate.payload.runStepId === 'string'
        && typeof persistedCandidate.payload.candidateHash === 'string'
      if (!durableCandidate) {
        throw new MasterUIErrorV1('candidateHarnessMissing')
      }
      if (decision === 'adopted') {
        failureStage = 'adoption'
        const adoption = await commitMasterAgentCandidateAdoptionV1({
          scope: workspaceScope!,
          runId: persistedCandidate.payload.runId!,
          candidateEventId: persistedCandidate.event.id!,
          runtime: runtimeCandidates.current.get(persistedCandidate.event.id!),
          worldGroupId,
        })
        feedback[0] = adoption.resultText
          ? masterResultPartV1(adoption.resultText)
          : { key: '/source_69a2b6206b8e5192f3a0558c', params: {} }
        if (
          adoption.snapshot.projection.state === 'running'
          && Object.values(adoption.snapshot.projection.steps).some(step => step.status === 'scheduled')
        ) {
          try {
            const advanced = await runDurableMasterAgentPlanV1({
              scope: workspaceScope!,
              worldGroupId,
              runId: persistedCandidate.payload.runId!,
              signal: controller.signal,
              onTask: recordTask,
        onLengthPlan: plan => { if (activeCandidateScope.current === scopeKey) setActiveTaskLengthPlan(plan) },
        onLengthProgress: progress => { if (activeCandidateScope.current === scopeKey) setActiveLengthProgress(progress) },
            })
            const generated = advanced.candidates.filter(item => (
              item.event.id != null
              && item.event.id !== persistedCandidate.event.id
              && item.runtime != null
            ))
            for (const item of generated) {
              runtimeCandidates.current.set(item.event.id!, item.runtime!)
            }
            if (generated.length) {
              feedback.push({ key: '/source_92b8b222b55ee936e012aac4', params: { p0: '' } })
            }
          } catch (advanceError) {
            feedback.push({ key: '/source_dc8c2c59b10041b740b6144c', params: { p0: '', p1: errorMessage(advanceError, messageLocale) } })
            setRecoveryAvailable(true)
          }
        }
        const pendingLifecycle = buildPendingHarnessLifecycleEvidenceV1({
          runId: persistedCandidate.payload.runId,
          candidateEventId: persistedCandidate.event.id,
          contentRevision: persistedCandidate.payload.contentRevision,
          contextManifestHash: persistedCandidate.payload.contextManifestHash,
          candidateHash: persistedCandidate.payload.candidateHash,
          contextEvidence: persistedCandidate.payload.contextEvidence,
          promptExecutionEvidence: persistedCandidate.payload.promptExecutionEvidence,
        })
        failureStage = 'terminal'
        const { verification, continued, downstream: pendingMessages, downstreamError } = await settleMasterConversationPhaseV1({
          scope: workspaceScope!,
          runId: persistedCandidate.payload.runId!,
          signal: controller.signal,
        })
        if (verification.accepted) {
          // Keep the business-adoption message stable for existing callers and
          // surface terminal verification as a separate auditable event.
          terminal.push({ key: '/source_d47acb2d3b9794928324e13f', params: {} })
          if (continued) terminal.push({ key: '/source_2e1c724e9b21f849b58f76f8', params: {} })
          downstream = pendingMessages
          if (downstreamError) terminal.push({ key: '/source_5dfc329ea3e612f4f4ec6436', params: { p0: downstreamError } })
          lifecycleEvidence = buildSettledHarnessLifecycleEvidenceV1({
            pending: pendingLifecycle,
            adoptionHash: adoption.adoptionHash,
            terminal: 'passed',
            terminalReceiptHash: verification.receipt?.receiptHash
              ?? verification.snapshot.projection.terminalReceiptHash
              ?? undefined,
            terminalDetail: lifecycleText.stageReceiptIssued,
          })
        } else if (verification.codes.includes('run-not-ready')) {
          lifecycleEvidence = buildSettledHarnessLifecycleEvidenceV1({
            pending: pendingLifecycle,
            adoptionHash: adoption.adoptionHash,
            terminal: 'pending',
            terminalDetail: lifecycleText.stageWaitingCandidates,
          })
        } else if (!verification.codes.includes('run-not-ready')) {
          feedback.push({ key: '/source_4739c057a8e115002c91c580', params: {
            p0: '', p1: verification.codes.join(displayMasterUI(messageLocale, 'listSeparator')),
          } })
          lifecycleEvidence = buildSettledHarnessLifecycleEvidenceV1({
            pending: pendingLifecycle,
            adoptionHash: adoption.adoptionHash,
            terminal: 'blocked',
            terminalDetail: lifecycleText.stageBlockedCodes + verification.codes.join(HARNESS_LIFECYCLE_CODE_SEPARATOR_V1),
          })
        }
      } else {
        await rejectMasterAgentCandidateV1({
          scope: workspaceScope!,
          runId: persistedCandidate.payload.runId!,
          candidateEventId: persistedCandidate.event.id!,
          worldGroupId,
        })
      }
      await appendAgentEvent({
        projectId: project.id!,
        conversationId,
        kind: 'message',
        role: 'assistant',
        ...ownedMasterMessageV1(messageLocale, feedback, lifecycleEvidence
          ? { version: 1, kind: 'harness-lifecycle', lifecycle: lifecycleEvidence } : {}),
        scope: workspaceScope,
      })
      if (terminal.length) {
        const summary = ownedMasterMessageV1(messageLocale, terminal)
        await appendAgentEvent({
          projectId: project.id!,
          conversationId,
          kind: 'message',
          role: 'assistant',
          ...(downstream.length ? { content: [summary.content, ...downstream].join('\n') } : summary),
          scope: workspaceScope,
        })
      }
      runtimeCandidates.current.delete(persistedCandidate.event.id!)
      localCandidateDrafts.current.delete(persistedCandidate.event.id!)
      return true
    } catch (error) {
      const failure = await classifiedFailurePayload(error, failureStage)
      setError({ message: failure.message, cause: error })
      if (error instanceof CandidateDraftSyncErrorV1) return false
      shouldReload = true
      await appendAgentEvent({
        projectId: project.id!,
        conversationId,
        kind: 'message',
        role: 'assistant',
        ...ownedMasterMessageV1(messageLocale, [{ key: 'systemRunIncomplete', params: { diagnostic: error instanceof MasterUIErrorV1 ? error.message : failure.message } }], failure.payload),
        scope: workspaceScope,
      })
      return false
    } finally {
      releaseMasterCopilotScope(scopeKey, scopeOwner)
      if (abortRef.current === controller) abortRef.current = null
      if (shouldReload) await reload(conversationId)
      notifyMasterCopilotSync(scopeKey)
    }
  }, [busy, candidateDraftKey, conversationId, project.id, recordTask, reload, scopeKey, workspaceScope, worldGroupId])

  const savePlanningSummary = useCallback(async (summary: string): Promise<boolean> => {
    if (busy || loading || pendingCandidates.length || conversationId == null || !workspaceScope || !isWorkAgentRunScopeV1(workspaceScope)) return false
    const owner = claimMasterCopilotScope(scopeKey)
    if (!owner) return false
    try {
      await saveLongformPlanningSummaryV1({ projectId: project.id!, conversationId, scope: workspaceScope, summary })
      setError(null)
      await reload(conversationId)
      return true
    } catch (error) { setError({ message: errorMessage(error), cause: error }); return false }
    finally { releaseMasterCopilotScope(scopeKey, owner) }
  }, [busy, loading, pendingCandidates.length, conversationId, workspaceScope, scopeKey, project.id, reload])

  const endInterruptedWorldviewRun = useCallback(async () => {
    if(busy||conversationId==null||!workspaceScope||!isWorkAgentRunScopeV1(workspaceScope)||!endableWorldviewRun||pendingCandidates.length)return
    const expected={...endableWorldviewRun}
    const scopeOwner=claimMasterCopilotScope(scopeKey)
    if(!scopeOwner)return
    setBusy(true);setError(null)
    try {
      await endWorldviewMasterRunV2({scope:workspaceScope,conversationId,worldGroupId,...expected,locale:getLang()})
      if(activeCandidateScope.current===scopeKey){setRecoveryAvailable(false);setEndableWorldviewRun(null)}
    } catch(cause) {
      if(activeCandidateScope.current===scopeKey)setError({ message: errorMessage(cause), cause })
    } finally {
      releaseMasterCopilotScope(scopeKey,scopeOwner)
      if(activeCandidateScope.current===scopeKey)setBusy(false)
      try {await reload(conversationId)} catch(cause) {if(activeCandidateScope.current===scopeKey)setError({ message: errorMessage(cause), cause })}
      notifyMasterCopilotSync(scopeKey)
    }
  },[busy,conversationId,workspaceScope,endableWorldviewRun,pendingCandidates.length,scopeKey,worldGroupId,reload])
  const readReceivedWorldviewContent = useCallback(async () => {
    if (!workspaceScope || !isWorkAgentRunScopeV1(workspaceScope) || conversationId == null || !receivedWorldviewRun) return null
    const content = await readWorldviewReceivedContentV2({ scope: workspaceScope, conversationId, worldGroupId, ...receivedWorldviewRun })
    return activeCandidateScope.current === scopeKey ? content : null
  }, [workspaceScope, conversationId, worldGroupId, receivedWorldviewRun, scopeKey])
  const stop = useCallback(() => abortRef.current?.abort(), [])

  return {
    authorConversationId: loading ? null : conversationId,
    savePlanningSummary,
    authorRequest,
    activeRequest,
    activeTaskLengthPlan,
    activeLengthProgress,
    setAuthorRequest,
    events,
    pendingCandidates,
    busy,
    loading,
    recoveryAvailable,
    endableWorldviewRun,
    endInterruptedWorldviewRun,
    receivedWorldviewRun,
    readReceivedWorldviewContent,
    error,
    ...(errorState && Object.prototype.hasOwnProperty.call(errorState, 'cause') ? { errorCause: errorState.cause } : {}),
    submit,
    discuss,
    pendingPlan,
    confirmPlan,
    submitRequest,
    prepareTargetedRequest,
    submitTargetedRequest,
    resume,
    stop,
    updateCandidate,
    candidateLocalSaveScope: workspaceScope,
    readCandidateLocalDraftState: (eventId: number) => candidateSaveStates.current.get(eventId),
    flushCandidateDraft: (eventId: number) => flushCandidateDraftV1(candidateDraftKey(eventId)),
    readVisibleCandidateDraft: (eventId?: number) => eventId == null || conversationId == null
      ? undefined : readVisibleCandidateDraft(candidateDraftKey(eventId)),
    discardVisibleCandidateDraft,
    adoptCandidate: (candidate: PendingMasterCandidate) => resolveCandidate(candidate, 'adopted'),
    rejectCandidate: (candidate: PendingMasterCandidate) => resolveCandidate(candidate, 'rejected'),
  }
}

export type MasterCopilotController = ReturnType<typeof useMasterCopilot>
