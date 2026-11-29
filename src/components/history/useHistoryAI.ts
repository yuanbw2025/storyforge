import { resolveWorldAuthoringOwnershipV1 } from '../../lib/workspace/ownership'
import type { AgentRunOwnerScopeV1 } from '../../lib/agent/run/owner-scope'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AIConfig, PromptTemplate } from '../../lib/types'
import { readHistoryAgentPromptTemplateV1, type HistoryAIMode, type HistoryAITarget } from '../../lib/history/ai-plan'
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import {
  abandonHistoryAgentRunV1,
  adoptHistoryAgentCandidateV1,
  generateHistoryAgentCandidateV1,
  readPendingHistoryAgentCandidateV1,
  readRecoverableHistoryAgentRunV1,
  rejectHistoryAgentCandidateV1,
  type HistoryAgentCandidateV1,
} from '../../lib/agent/run/history-agent-durable'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { HistoryUIGuardErrorV1, historyLegacyAgentFailureV1, historyLegacyUIDiagnosticV1, type HistoryAgentLegacyFailureKindV1 } from '../../lib/history/ui-errors'
import { HISTORY_AGENT_FAILURE_KEYS, historyAgentNotice, type HistoryAgentNoticeKey } from '../../i18n/history-agent-ui'
import type { HistoryUIFailure } from '../../i18n/history-ui-failure'

export interface HistoryAgentLaneState {
  candidate: HistoryAgentCandidateV1 | null
  runId: number | null
  busy: boolean
  message: string | null
  notice?: HistoryAgentNoticeKey
  failure?: HistoryUIFailure | null
  unsafeRunId: number | null
  adoptionPending: boolean
}

interface Options {
  worldAuthoring?: boolean
  projectId: number
  activeWorldId?: number | null
  activeWorkId?: number | null
  worldGroupId: number | null
  aiConfig: AIConfig
  reloadEvents: () => Promise<unknown>
  reloadKeywords: () => Promise<unknown>
  onError: (message: string) => void
  onFailure?: (failure: HistoryUIFailure) => void
}

const emptyLane = (): HistoryAgentLaneState => ({
  candidate: null,
  runId: null,
  busy: false,
  message: null,
  unsafeRunId: null,
  adoptionPending: false,
})

type CapturedHistoryInstruction = { locale: LangCode; template: PromptTemplate }
const captureHistoryInstruction = (mode: HistoryAIMode): CapturedHistoryInstruction => ({
  locale: getLang(), template: structuredClone(readHistoryAgentPromptTemplateV1(mode)),
})

export function useHistoryAI(options: Options) {
  const {
    projectId,
    activeWorldId,
    activeWorkId,
    worldGroupId,
    aiConfig,
    reloadEvents,
    reloadKeywords,
    onError,
  } = options
  const [consult, setConsult] = useState<HistoryAgentLaneState>(emptyLane)
  const [storm, setStorm] = useState<HistoryAgentLaneState>(emptyLane)
  const [recoveryError, setRecoveryError] = useState<string | null>(null)
  const [recoveryFailure, setRecoveryFailure] = useState<HistoryUIFailure | null>(null)
  const [recoveryAttempt, setRecoveryAttempt] = useState(0)
  const consultRef = useRef(consult)
  const stormRef = useRef(storm)
  const generationRef = useRef({ consult: 0, storm: 0 })
  const reloadEventsRef = useRef(reloadEvents)
  const reloadKeywordsRef = useRef(reloadKeywords)
  const onFailureRef = useRef(options.onFailure)
  onFailureRef.current = options.onFailure
  const onErrorRef = useRef(onError)
  reloadEventsRef.current = reloadEvents
  reloadKeywordsRef.current = reloadKeywords
  onErrorRef.current = onError

  const report = useCallback((kind: HistoryAgentLegacyFailureKindV1, cause: unknown) => {
    if (onFailureRef.current) onFailureRef.current({ cause, fallback: HISTORY_AGENT_FAILURE_KEYS[kind] })
    else onErrorRef.current(historyLegacyAgentFailureV1(kind, cause))
  }, [])

  const lane = (mode: HistoryAIMode) => mode === 'consult' ? consultRef.current : stormRef.current
  const setLane = useCallback((mode: HistoryAIMode, next: HistoryAgentLaneState | ((current: HistoryAgentLaneState) => HistoryAgentLaneState)) => {
    const ref = mode === 'consult' ? consultRef : stormRef
    const value = typeof next === 'function' ? next(ref.current) : next
    // The next action can run before React renders (notably reject → retry).
    ref.current = value
    const setter = mode === 'consult' ? setConsult : setStorm
    setter(value)
  }, [])

  const resolveCurrentScope = useCallback(async () => {
    const scope: AgentRunOwnerScopeV1 = options.worldAuthoring && activeWorldId != null ? (await resolveWorldAuthoringOwnershipV1({ projectId, worldId: activeWorldId })).scope : await resolveScopeLike(projectId)
    if ((activeWorldId != null && scope.worldId !== activeWorldId)
      || (!options.worldAuthoring && activeWorkId != null && scope.workId !== activeWorkId)) {
      throw new HistoryUIGuardErrorV1('agentScopeChanged')
    }
    return scope
  }, [projectId, activeWorldId, activeWorkId, options.worldAuthoring])

  const recover = useCallback(async (mode: HistoryAIMode): Promise<HistoryAgentLaneState> => {
    const scope = await resolveCurrentScope()
    const pending = await readPendingHistoryAgentCandidateV1({ scope, worldGroupId, mode })
    if (pending) {
      return {
        candidate: pending.candidate,
        runId: pending.snapshot.run.id,
        busy: false,
        ...historyAgentNotice('laneRecovered'),
        unsafeRunId: null,
        adoptionPending: false,
      }
    }
    const recoverable = await readRecoverableHistoryAgentRunV1({ scope, worldGroupId, mode })
    if (recoverable?.safeToResume && recoverable.candidate) {
      return {
        candidate: recoverable.candidate,
        runId: recoverable.snapshot.run.id,
        busy: false,
        ...historyAgentNotice(recoverable.adoptionPending ? 'laneAdoptionFrozen' : 'laneRecovered'),
        unsafeRunId: null,
        adoptionPending: !!recoverable.adoptionPending,
      }
    }
    if (recoverable && !recoverable.safeToResume) {
      return {
        ...emptyLane(),
        ...historyAgentNotice('laneUnsafe'),
        unsafeRunId: recoverable.snapshot.run.id,
      }
    }
    return emptyLane()
  }, [resolveCurrentScope, worldGroupId])

  useEffect(() => {
    // This shared object is never replaced; cleanup increments its live counters.
    const generations = generationRef.current
    let cancelled = false
    generations.consult++
    generations.storm++
    setRecoveryError(null); setRecoveryFailure(null)
    const recovering = { ...emptyLane(), busy: true, ...historyAgentNotice('laneChecking') }
    setLane('consult', recovering)
    setLane('storm', recovering)
    void Promise.all([recover('consult'), recover('storm')])
      .then(([nextConsult, nextStorm]) => {
        if (cancelled) return
        setLane('consult', nextConsult)
        setLane('storm', nextStorm)
      })
      .catch(error => {
        if (cancelled) return
        const message = historyLegacyAgentFailureV1('recovery', error)
        setRecoveryFailure({ cause: error, fallback: 'agentRecoveryFailed' })
        setRecoveryError(message)
        report('recovery', error)
      })
    return () => {
      cancelled = true
      generations.consult++
      generations.storm++
    }
  }, [recover, setLane, recoveryAttempt, report])

  const retryRecovery = useCallback(() => {
    if (!recoveryError) return
    setRecoveryError(null); setRecoveryFailure(null)
    setRecoveryAttempt(attempt => attempt + 1)
  }, [recoveryError])

  const runRequest = useCallback(async (
    mode: HistoryAIMode,
    request: { targetKind: 'event' | 'keyword'; targetId: number },
    captured?: CapturedHistoryInstruction,
  ) => {
    const current = lane(mode)
    if (current.busy || current.candidate || current.unsafeRunId != null || current.adoptionPending) return
    const token = ++generationRef.current[mode]
    setLane(mode, {
      ...emptyLane(),
      busy: true,
      ...historyAgentNotice('laneGenerating'),
    })
    try {
      const instruction = captured ?? captureHistoryInstruction(mode)
      await flushPendingEditsV1()
      const scope = await resolveCurrentScope()
      if (generationRef.current[mode] !== token) return
      const generated = await generateHistoryAgentCandidateV1({
        scope,
        worldGroupId,
        mode,
        targetKind: request.targetKind,
        targetId: request.targetId,
        aiConfig,
        ...instruction,
      })
      if (generationRef.current[mode] !== token) return
      setLane(mode, {
        candidate: generated.candidate,
        runId: generated.snapshot.run.id,
        busy: false,
        ...historyAgentNotice('lanePersisted'),
        unsafeRunId: null,
        adoptionPending: false,
      })
    } catch (error) {
      if (generationRef.current[mode] !== token) return
      const recovered = await recover(mode).catch(() => emptyLane())
      if (generationRef.current[mode] !== token) return
      const message = historyLegacyUIDiagnosticV1(error)
      setLane(mode, { ...recovered, busy: false, message: recovered.message ?? message, failure: { cause: error, fallback: 'agentGenerationFailed' } })
      report('generation', error)
    }
  }, [aiConfig, resolveCurrentScope, recover, setLane, worldGroupId, report])

  const run = useCallback(async (mode: HistoryAIMode, target: HistoryAITarget) => {
    if (!target.item.id) {
      report('target', new HistoryUIGuardErrorV1('agentUnsavedTarget'))
      return
    }
    await runRequest(mode, { targetKind: target.kind, targetId: target.item.id })
  }, [runRequest, report])

  const accept = useCallback(async (mode: HistoryAIMode) => {
    const current = lane(mode)
    if (current.busy || current.runId == null || !current.candidate) return
    const token = ++generationRef.current[mode]
    setLane(mode, { ...current, busy: true, ...historyAgentNotice('laneAdopting') })
    try {
      const scope = await resolveCurrentScope()
      if (generationRef.current[mode] !== token) return
      await adoptHistoryAgentCandidateV1({ scope, runId: current.runId })
      if (generationRef.current[mode] !== token) return
      if (current.candidate.request.targetKind === 'event') await reloadEventsRef.current()
      else await reloadKeywordsRef.current()
      if (generationRef.current[mode] !== token) return
      setLane(mode, { ...emptyLane(), ...historyAgentNotice('laneAdopted') })
    } catch (error) {
      if (generationRef.current[mode] !== token) return
      const recovered = await recover(mode).catch(() => current)
      if (generationRef.current[mode] !== token) return
      const message = historyLegacyUIDiagnosticV1(error)
      setLane(mode, { ...recovered, busy: false, message, notice: undefined, failure: { cause: error, fallback: 'agentAdoptionFailed' } })
      report('adoption', error)
    }
  }, [resolveCurrentScope, recover, setLane, report])

  const reject = useCallback(async (mode: HistoryAIMode) => {
    const current = lane(mode)
    if (current.busy || current.runId == null || !current.candidate || current.adoptionPending) return
    const token = ++generationRef.current[mode]
    setLane(mode, { ...current, busy: true })
    try {
      const scope = await resolveCurrentScope()
      if (generationRef.current[mode] !== token) return
      await rejectHistoryAgentCandidateV1({ scope, runId: current.runId })
      if (generationRef.current[mode] !== token) return
      setLane(mode, { ...emptyLane(), ...historyAgentNotice('laneRejected') })
    } catch (error) {
      if (generationRef.current[mode] !== token) return
      const message = historyLegacyUIDiagnosticV1(error)
      setLane(mode, { ...current, busy: false, message, notice: undefined, failure: { cause: error, fallback: 'agentRejectionFailed' } })
      report('rejection', error)
    }
  }, [resolveCurrentScope, setLane, report])

  const retry = useCallback(async (mode: HistoryAIMode) => {
    const current = lane(mode)
    if (!current.candidate || current.runId == null || current.busy || current.adoptionPending || current.unsafeRunId != null) return
    const token = ++generationRef.current[mode]
    const request = {
      targetKind: current.candidate.request.targetKind,
      targetId: current.candidate.request.targetId,
    }
    setLane(mode, { ...current, busy: true, ...historyAgentNotice('laneRejecting') })
    try {
      const instruction = captureHistoryInstruction(mode)
      const scope = await resolveCurrentScope()
      if (generationRef.current[mode] !== token) return
      await rejectHistoryAgentCandidateV1({ scope, runId: current.runId })
      if (generationRef.current[mode] !== token) return
      setLane(mode, emptyLane())
      await runRequest(mode, request, instruction)
    } catch (error) {
      if (generationRef.current[mode] !== token) return
      const message = historyLegacyUIDiagnosticV1(error)
      setLane(mode, { ...current, busy: false, message, notice: undefined, failure: { cause: error, fallback: 'agentRetryFailed' } })
      report('retry', error)
    }
  }, [resolveCurrentScope, runRequest, setLane, report])

  const abandonUnsafe = useCallback(async (mode: HistoryAIMode) => {
    const current = lane(mode)
    if (current.busy || current.unsafeRunId == null) return
    const token = ++generationRef.current[mode]
    setLane(mode, { ...current, busy: true })
    try {
      const scope = await resolveCurrentScope()
      if (generationRef.current[mode] !== token) return
      await abandonHistoryAgentRunV1({
        scope,
        runId: current.unsafeRunId,
      })
      if (generationRef.current[mode] !== token) return
      setLane(mode, { ...emptyLane(), ...historyAgentNotice('laneAbandoned') })
    } catch (error) {
      if (generationRef.current[mode] !== token) return
      const message = historyLegacyUIDiagnosticV1(error)
      setLane(mode, { ...current, busy: false, message, notice: undefined, failure: { cause: error, fallback: 'agentAbandonFailed' } })
      report('abandon', error)
    }
  }, [resolveCurrentScope, setLane, report])

  const activeId = (state: HistoryAgentLaneState, kind: 'event' | 'keyword') => (
    state.candidate?.request.targetKind === kind ? state.candidate.request.targetId : null
  )

  return {
    consult,
    storm,
    recoveryError,
    recoveryFailure,
    retryRecovery,
    consultEventId: activeId(consult, 'event'),
    stormEventId: activeId(storm, 'event'),
    consultKeywordId: activeId(consult, 'keyword'),
    stormKeywordId: activeId(storm, 'keyword'),
    run,
    accept,
    reject,
    retry,
    abandonUnsafe,
  }
}
