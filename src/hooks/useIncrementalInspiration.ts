import { createPromptExecutionRequestV1, freezePromptExecutionOptionsV1, type PromptExecutionRequestV1 } from '../lib/agent/prompt-execution'
import { getLang } from '../i18n'
import { isLangCode, type LangCode } from '../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../i18n/builtin-prompts'
import { prepareMasterGenerationLocale } from '../i18n/master-generation'
import { formatInspirationGenerationRequestV1 } from '../i18n/inspiration-request'
import { INSPIRATION_PREPARATION_MODULES } from '../lib/inspiration/preparation-contract'
import { localizeInspirationPromptSelectionV1 } from '../lib/inspiration/prompt-selection-locale'
import { usePromptStore } from '../stores/prompt'
import type { PromptTemplate } from '../lib/types/prompt'
import { InspirationUIErrorV1 } from '../i18n/inspiration-errors'
import { legacyInspirationDirectionViewV1, parseInspirationDirectionChoiceV1, type InspirationDirectionChoiceV1 } from '../lib/inspiration/direction-choice'
import { isInspirationPreparationMode, parseInspirationPreparationDraft, type InspirationPreparationMode, type InspirationPreparationResult } from '../lib/inspiration/preparation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useInspirationWorkspaceStore } from '../stores/inspiration-workspace'
import {
  parseReverseMultiWorldOutput,
  parseReverseOutput,
  type ReverseMultiWorldResult,
  type ReverseResult,
} from '../lib/ai/inspiration-reverse'
import {
  diffInspirationResults,
  latestInspirationVersion,
  MAX_INSPIRATION_FRAGMENT_CHARS,
  type InspirationResultDiff,
} from '../lib/inspiration/workspace'
import { useMasterCopilot } from '../components/agent/useMasterCopilot'
import type { Project } from '../lib/types'
import type { WorkspaceScope } from '../lib/types/world-ownership'
import type {
  InspirationResultMode,
  InspirationSourceKind,
} from '../lib/types/inspiration-workspace'

export function useIncrementalInspiration(
  project: Project,
  onGenerationStarted: () => void,
) {
  const isMultiWorld = !!project.enableMultiWorld
  const [action, setActionState] = useState<'full' | InspirationPreparationMode>('full')
  const mode: InspirationResultMode = action === 'full' ? (isMultiWorld ? 'multiworld' : 'single') : action
  const workspaceScope = useMemo<WorkspaceScope | undefined>(() => (
    project.id != null && project.activeWorldId != null && project.activeWorkId != null
      ? { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId }
      : undefined
  ), [project.activeWorkId, project.activeWorldId, project.id])
  const scopeInput = workspaceScope ?? project.id!
  const scopeKey = `${project.activeWorldId ?? 'unresolved'}:${project.activeWorkId ?? 'unresolved'}`
  const viewKey = `${project.id}:${scopeKey}:${mode}`
  const currentView = useRef(viewKey)
  currentView.current = viewKey
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const isCurrentView = (key: string) => mounted.current && currentView.current === key
  const copilot = useMasterCopilot({ project, worldGroupId: null })
  const workspace = useInspirationWorkspaceStore()
  const draftKey = `sf-inspiration-draft-v2-${project.id}-${scopeKey}`
  const draftLoaded = useRef(false)
  // Persist the selected task before a fast confirmation/reload; the text draft
  // keeps its existing debounce and must not be replaced with empty state here.
  const setAction = useCallback((next: 'full' | InspirationPreparationMode) => {
    setActionState(next)
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) || '{}')
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        localStorage.setItem(draftKey, JSON.stringify({ ...saved, action: next }))
      }
    } catch { /* Preserve an unreadable draft; do not overwrite it to save a preference. */ }
  }, [draftKey])

  const [inspiration, setInspiration] = useState('')
  const [userHint, setUserHintState] = useState('')
  const [savedDirectionChoice, setDirectionChoice] = useState<InspirationDirectionChoiceV1 | null>(null)
  const [directionTouched, setDirectionTouched] = useState(false)
  const legacyDirection = useMemo(() => legacyInspirationDirectionViewV1(userHint), [userHint])
  const directionChoice = savedDirectionChoice ?? legacyDirection?.choice ?? null
  const authoredHint = legacyDirection?.hint ?? userHint
  const setUserHint = (text: string) => {
    if (legacyDirection) { setDirectionChoice(directionChoice); setDirectionTouched(true) }
    setUserHintState(text)
  }
  const persistDirectionChoice = (choice: InspirationDirectionChoiceV1 | null, nextAction = action) => {
    if (!isCurrentView(viewKey)) return false
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(draftKey) || '{}')
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new InspirationUIErrorV1('errorDirectionDraft')
      localStorage.setItem(draftKey, JSON.stringify({ ...saved, action: nextAction,
        userHint: authoredHint, inspirationDirectionChoiceV1: choice }))
      return true
    } catch (cause) { setFusionError(cause, 'saveFailed'); return false }
  }
  const selectDirectionChoice = (input: InspirationDirectionChoiceV1) => {
    const choice = parseInspirationDirectionChoiceV1(input)
    if (!choice) return
    const nextAction = choice.kind === 'position-open' ? 'position-defined' : 'deepen'
    if (!persistDirectionChoice(choice, nextAction)) return
    if (legacyDirection) setUserHintState(legacyDirection.hint)
    setDirectionChoice(choice)
    setDirectionTouched(true)
    setActionState(nextAction)
  }
  const clearDirectionChoice = () => {
    if (!persistDirectionChoice(null)) return
    if (legacyDirection) setUserHintState(legacyDirection.hint)
    setDirectionChoice(null)
    setDirectionTouched(true)
  }
  const [result, setResult] = useState<ReverseResult | null>(null)
  const [preparationResult, setPreparationResult] = useState<InspirationPreparationResult | null>(null)
  const [mwResult, setMwResult] = useState<ReverseMultiWorldResult | null>(null)
  const [mwAdopted, setMwAdopted] = useState(false)
  const [selectedChars, setSelectedChars] = useState<Set<number>>(new Set())
  const [fragmentLabel, setFragmentLabel] = useState('')
  const [sourceKind, setSourceKind] = useState<InspirationSourceKind>('author')
  const [selectedFragmentIds, setSelectedFragmentIds] = useState<Set<string>>(new Set())
  const [pendingDiff, setPendingDiff] = useState<InspirationResultDiff[] | null>(null)
  const [confirmingFusion, setConfirmingFusion] = useState(false)
  type FailureContext = 'loadFailed' | 'saveFailed' | 'generateFailed' | 'confirmFailed' | 'removeFailed'
  const [failure, setFailure] = useState<{ cause: unknown; context: FailureContext } | null>(null)
  const fusionFailure = failure?.cause
  const fusionFailureContext = failure?.context
  const fusionError = !failure ? '' : fusionFailure instanceof Error ? fusionFailure.message : String(fusionFailure)
  const setFusionError = (cause: unknown, context: FailureContext = 'generateFailed') => setFailure(cause === '' ? null : { cause, context })
  const [preparing, setPreparing] = useState(false)
  const generation = useRef<symbol | null>(null)

  const pendingCandidate = useMemo(() => copilot.pendingCandidates.find(candidate => (
    candidate.payload.agentId === 'inspiration'
      && candidate.payload.skillId === (isInspirationPreparationMode(mode) ? 'inspiration.prepare' : 'inspiration.reverse')
      && (candidate.payload.mode ?? mode) === mode
  )) ?? null, [copilot.pendingCandidates, mode])

  const activePending = useRef(pendingCandidate)
  activePending.current = pendingCandidate
  useEffect(() => {
    const restored = copilot.pendingCandidates.find(candidate => candidate.payload.skillId === 'inspiration.prepare')
    if (isInspirationPreparationMode(restored?.payload.mode)) setAction(restored.payload.mode)
  }, [copilot.pendingCandidates, setAction])

  const stopCopilot = copilot.stop
  const ai = useMemo(() => ({
    isStreaming: copilot.busy || preparing,
    output: '',
    error: copilot.error,
    errorCause: copilot.errorCause,
    tokenUsage: undefined,
    stop: () => { generation.current = null; setPreparing(false); stopCopilot() },
  }), [copilot.busy, copilot.error, copilot.errorCause, stopCopilot, preparing])

  const applyResult = (parsed: ReverseResult | ReverseMultiWorldResult | InspirationPreparationResult, targetMode = mode) => {
    if (isInspirationPreparationMode(targetMode)) {
      setPreparationResult(parseInspirationPreparationDraft(JSON.stringify(parsed), targetMode)); setResult(null); setMwResult(null); return
    }
    setPreparationResult(null)
    if (targetMode === 'multiworld') {
      setMwResult(parsed as ReverseMultiWorldResult)
      setResult(null)
      return
    }
    const single = parsed as ReverseResult
    setResult(single)
    setMwResult(null)
    setSelectedChars(new Set(single.characters.map((_, index) => index)))
  }

  useEffect(() => {
    let active = true
    setPreparationResult(null)
    setResult(null)
    setMwResult(null)
    setMwAdopted(false)
    setPendingDiff(null)
    setFusionError('')
    void workspace.load(scopeInput).then(() => {
      if (!active) return
      const state = useInspirationWorkspaceStore.getState()
      setSelectedFragmentIds(new Set(state.fragments.map(fragment => fragment.id)))
      if (activePending.current) { acceptGeneratedResult(activePending.current.event.content); return }
      const latest = latestInspirationVersion(state.versions, mode)
      if (!latest) return
      try { applyResult(JSON.parse(latest.resultJson), mode) } catch { setFusionError(new InspirationUIErrorV1('errorSavedStructure')) }
    }).catch(error => {
      if (active) setFusionError(error, 'loadFailed')
    })
    return () => { active = false }
  // Store methods are stable Zustand actions; mode changes reload the matching latest version.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, mode, scopeInput])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey)
      if (saved) {
        const draft = JSON.parse(saved)
        if ((draft.action === 'full' || isInspirationPreparationMode(draft.action)) && !copilot.pendingCandidates.some(candidate => candidate.payload.skillId === 'inspiration.prepare')) setAction(draft.action)
        setInspiration(draft.inspiration || '')
        setUserHintState(draft.userHint || '')
        setDirectionChoice(parseInspirationDirectionChoiceV1(draft.inspirationDirectionChoiceV1))
        setDirectionTouched(false)
        if (draft.result) applyResult(draft.result, 'single')
        if (draft.mwResult) {
          applyResult(draft.mwResult, 'multiworld')
          setMwAdopted(!!draft.mwAdopted)
        }
      }
    } catch { /* ignore */ }
    draftLoaded.current = true
  // applyResult is a state-only helper and intentionally not a hook dependency.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey])

  useEffect(() => {
    if (!draftLoaded.current) return
    const timer = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(draftKey) || '{}')
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return
        const serialized = JSON.stringify({
          ...saved,
          inspiration,
          action,
          userHint,
          ...(savedDirectionChoice || directionTouched ? { inspirationDirectionChoiceV1: savedDirectionChoice } : {}),
          result,
          mwResult,
          mwAdopted,
        })
        if (localStorage.getItem(draftKey) !== serialized) localStorage.setItem(draftKey, serialized)
      } catch { /* ignore */ }
    }, 500)
    return () => clearTimeout(timer)
  }, [draftKey, action, inspiration, userHint, savedDirectionChoice, directionTouched, result, mwResult, mwAdopted])

  const acceptGeneratedResult = (output: string) => {
    const latest = latestInspirationVersion(
      useInspirationWorkspaceStore.getState().versions,
      mode,
    )
    let previous: unknown = {}
    if (latest) {
      try { previous = JSON.parse(latest.resultJson) } catch { previous = {} }
    }
    const parsed = isInspirationPreparationMode(mode)
      ? parseInspirationPreparationDraft(output, mode)
      : isMultiWorld
      ? parseReverseMultiWorldOutput(output)
      : parseReverseOutput(output)
    if (!parsed) {
      throw new InspirationUIErrorV1('errorCandidateParse')
    }
    setFusionError('')
    applyResult(parsed)
    setPendingDiff(diffInspirationResults(previous, parsed))
  }

  useEffect(() => {
    if (!pendingCandidate || pendingCandidate.event.id == null) return
    try {
      acceptGeneratedResult(pendingCandidate.event.content)
      setFusionError('')
    } catch (error) {
      setPendingDiff(null)
      setFusionError(error)
    }
  // Candidate event content is the source of truth for generated and edited drafts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCandidate?.event.content, pendingCandidate?.event.id, mode])

  const addCurrentFragment = async () => {
    const operationView = viewKey
    if (inspiration.trim().length > MAX_INSPIRATION_FRAGMENT_CHARS) {
      setFusionError(new InspirationUIErrorV1('errorFragmentTooLong', { limit: MAX_INSPIRATION_FRAGMENT_CHARS }))
      return null
    }
    try {
      const fragment = await workspace.addFragment(scopeInput, {
        text: inspiration,
        label: fragmentLabel,
        sourceKind,
      })
      if (!fragment) return null
      if (isCurrentView(operationView)) {
        setFusionError('')
        setSelectedFragmentIds(current => new Set(current).add(fragment.id))
      }
      return fragment
    } catch (error) {
      if (isCurrentView(operationView)) setFusionError(error, 'saveFailed')
      return null
    }
  }

  const generate = async (promptExecution?: PromptExecutionRequestV1, locale: LangCode = getLang()) => {
    if (workspace.loading || copilot.busy || generation.current) return
    if (!isLangCode(locale)) throw new Error('I18N_UNSUPPORTED_LOCALE')
    const operationView = viewKey
    if (inspiration.trim().length > MAX_INSPIRATION_FRAGMENT_CHARS) {
      setFusionError(new InspirationUIErrorV1('errorFragmentTooLong', { limit: MAX_INSPIRATION_FRAGMENT_CHARS }))
      return
    }
    const moduleKey = isInspirationPreparationMode(mode) ? INSPIRATION_PREPARATION_MODULES[mode]
      : mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
    // Capture actual instructions before fragment persistence or catalog loading
    // can yield. Neither the active template nor language is read after this.
    const captured = createPromptExecutionRequestV1(structuredClone(promptExecution ?? { moduleKey }))
    const capturedDirection = directionChoice ? structuredClone(directionChoice) : null
    let template: PromptTemplate | undefined, captureFailure: { cause: unknown } | undefined
    if (!captured.selection) {
      try { template = structuredClone(usePromptStore.getState().getActive(moduleKey, 'zh-CN')) }
      catch (cause) { captureFailure = { cause } }
    }
    const selectedIds = new Set(selectedFragmentIds), operation = Symbol('inspiration-generation')
    generation.current = operation; setPreparing(true)
    const current = () => generation.current === operation && isCurrentView(operationView)
    try {
      if (inspiration.trim()) {
        const fragment = await addCurrentFragment()
        if (!fragment || !current()) return
        selectedIds.add(fragment.id)
      }
      const state = useInspirationWorkspaceStore.getState()
      if (!current() || selectedIds.size === 0 || state.fragments.length === 0) return
      if (captureFailure) throw captureFailure.cause
      await Promise.all([prepareBuiltinPromptLocale(locale), prepareMasterGenerationLocale(locale)])
      let selection = captured.selection
      if (selection && !isInspirationPreparationMode(mode)) selection = await localizeInspirationPromptSelectionV1(selection, locale)
      const options = await freezePromptExecutionOptionsV1({ request: { ...captured, ...(selection ? { selection } : {}) }, instructionLocale: locale,
        ...(template ? { template: resolveBuiltinPrompt(template, locale) } : {}) })
      if (!current()) return
      setPreparationResult(null); setResult(null); setMwResult(null); setMwAdopted(false)
      setPendingDiff(null); setFusionError(''); onGenerationStarted()
      const request = formatInspirationGenerationRequestV1({ mode, userHint: authoredHint, directionChoice: capturedDirection, locale })
      await copilot.submitTargetedRequest(request, {
        agentId: 'inspiration',
        skillId: isInspirationPreparationMode(mode) ? 'inspiration.prepare' : 'inspiration.reverse',
        instruction: request,
        inspirationFragmentIds: [...selectedIds],
        promptExecution: { ...captured, selection: { template: options.template, templateHash: options.templateHash } },
      }, locale)
    } catch (cause) {
      if (current()) setFusionError(cause)
    } finally {
      if (generation.current === operation) {
        generation.current = null
        if (mounted.current) setPreparing(false)
      }
    }
  }

  const confirmFusion = async () => {
    const pendingResult = isInspirationPreparationMode(mode) ? preparationResult : mode === 'multiworld' ? mwResult : result
    if (!pendingResult || pendingDiff === null || !pendingCandidate) return
    setConfirmingFusion(true)
    try {
      const before = latestInspirationVersion(
        useInspirationWorkspaceStore.getState().versions,
        mode,
      )?.id ?? null
      await copilot.adoptCandidate(pendingCandidate)
      const after = latestInspirationVersion(
        useInspirationWorkspaceStore.getState().versions,
        mode,
      )?.id ?? null
      if (after === before) {
        throw new InspirationUIErrorV1('errorVersionNotAdopted')
      }
      setPendingDiff(null)
      setFusionError('')
    } catch (error) {
      setFusionError(error, 'confirmFailed')
    } finally {
      setConfirmingFusion(false)
    }
  }

  const discardFusion = async () => {
    if (pendingCandidate) await copilot.rejectCandidate(pendingCandidate)
    const latest = latestInspirationVersion(useInspirationWorkspaceStore.getState().versions, mode)
    if (latest) {
      try { applyResult(JSON.parse(latest.resultJson)) } catch { setPreparationResult(null); setResult(null); setMwResult(null); setFusionError(new InspirationUIErrorV1('errorSavedVersion')) }
    } else { setPreparationResult(null); setResult(null); setMwResult(null) }
    setPendingDiff(null)
  }

  const removeFragment = async (fragmentId: string) => {
    const operationView = viewKey
    try {
      await workspace.removeFragment(scopeInput, fragmentId)
      if (!isCurrentView(operationView)) return
      setFusionError('')
      setSelectedFragmentIds(current => {
        const next = new Set(current)
        next.delete(fragmentId)
        return next
      })
    } catch (error) {
      if (isCurrentView(operationView)) setFusionError(error, 'removeFailed')
    }
  }

  return {
    ai,
    action, setAction, preparationResult,
    copilot,
    isMultiWorld,
    mode,
    workspace,
    inspiration,
    setInspiration,
    userHint: authoredHint,
    setUserHint,
    directionChoice, selectDirectionChoice, clearDirectionChoice,
    result,
    mwResult,
    mwAdopted,
    setMwAdopted,
    selectedChars,
    setSelectedChars,
    fragmentLabel,
    setFragmentLabel,
    sourceKind,
    setSourceKind,
    selectedFragmentIds,
    setSelectedFragmentIds,
    pendingDiff,
    confirmingFusion,
    fusionError,
    fusionFailure,
    fusionFailureContext,
    addCurrentFragment,
    generate,
    confirmFusion,
    discardFusion,
    removeFragment,
    pendingCandidate,
  }
}
