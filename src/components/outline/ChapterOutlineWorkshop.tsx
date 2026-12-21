import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { WorkshopUiErrorV1, workshopUiTranslatorV1 } from '../../i18n/outline-workshop-ui-source'
import { workshopUiPartsV1, workshopFailureTextV1, workshopStagePresentationV1, type WorkshopFailureV1 } from '../../i18n/outline-workshop-ui'
import { withWorkshopIssuePresentationV1 } from '../../lib/outline/workshop-presentation'
import { formatNumber } from '../../i18n/format'
import MasterFailure from '../agent/MasterFailure'
import WorkshopQualityFeedback from './WorkshopQualityFeedback'
import { getLang, useTranslation } from '../../i18n'
import { captureOutlineWorkshopInstructionsV1 } from '../../i18n/outline-workshop'
import { outlineWorkshopTranslatorV1, type OutlineWorkshopInstructionsV1 } from '../../i18n/outline-workshop-source'
import type { LangCode } from '../../i18n/catalog'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  AlertTriangle,
  Check,
  ChevronRight,
  GitCompareArrows,
  Loader2,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from 'lucide-react'
import { useAIStream } from '../../hooks/useAIStream'
import { useAIConfigStore } from '../../stores/ai-config'
import { assembleContext } from '../../lib/registry/assemble-context'
import {
  prepareGenerationNode,
  runGenerationNode,
  type PreparedGenerationNode,
} from '../../lib/generation/generation-node'
import {
  confirmWorkshopArtifact,
  createOutlineWorkshopNode,
  evaluateWorkshopQuality,
  extractWorkshopSceneNarrative,
  formatWorkshopCanonCatalog,
  OUTLINE_WORKSHOP_STAGES,
  outlineWorkshopModelCategory,
  rewindWorkshopArtifacts,
  type OutlineWorkshopArtifacts,
  type OutlineWorkshopStage,
  type WorkshopQualityEvaluation,
} from '../../lib/outline/workshop'
import { walkOutlineChaptersInCanonicalOrder } from '../../lib/outline/canonical-outline-walk'
import {
  formatCognitionCatalog,
  readCognitionAuditSnapshot,
  type CognitionAuditSnapshot,
} from '../../lib/knowledge-ledger/knowledge-ledger'
import {
  readProjectHeldItems,
  type HeldItemProjection,
} from '../../lib/consistency/held-items'
import {
  readCanonAssertions,
} from '../../lib/fact-ledger/setting-assertions'
import { estimateTokens } from '../../lib/ai/context-budget'
import { resolveRequestConfig, type StreamResult } from '../../lib/ai/client'
import { captureWorkspaceContentRevisionV1, type WorkspaceContentRevisionVectorV1 } from '../../lib/authoring/content-revision'
import { registerOutlineWorkshop, type MountedOutlineWorkshop, type OutlineWorkshopLocalEdit,
  type OutlineWorkshopModelControl } from '../../lib/outline/mounted-outline-workshop'
import { nanoid } from '../../lib/utils/id'
import type {
  Character,
  OutlineNode,
  Project,
  TemporalFact,
  WorkspaceScope,
} from '../../lib/types'
import type { AssembleContextResult } from '../../lib/registry/types'
import PromptPreviewGate from '../shared/PromptPreviewGate'

interface Props {
  project: Project
  scope?: WorkspaceScope
  chapter: OutlineNode
  nodes: OutlineNode[]
  characters: Character[]
  onAdopt: (raw: string) => Promise<boolean>
  onClose: () => void
}

type Attempts = Partial<Record<OutlineWorkshopStage, string[]>>

interface WorkshopEvidence {
  locale: LangCode
  instructions: OutlineWorkshopInstructionsV1
  assembled: AssembleContextResult
  heldItems: HeldItemProjection[]
  cognition: CognitionAuditSnapshot
  canonFacts: TemporalFact[]
  source: WorkspaceContentRevisionVectorV1 | null
}

interface PreparedWorkshop {
  prepared: PreparedGenerationNode
  node: ReturnType<typeof createOutlineWorkshopNode>
  stage: OutlineWorkshopStage
  evidence: WorkshopEvidence
  generatedDraft: string
}

export default function ChapterOutlineWorkshop({
  project,
  scope,
  chapter,
  nodes,
  characters,
  onAdopt,
  onClose,
}: Props) {
  const { lang } = useTranslation(), u = workshopUiTranslatorV1(lang), stageMeta = workshopStagePresentationV1(lang)
  const ai = useAIStream()
  const stopAIRef = useRef(ai.stop)
  stopAIRef.current = ai.stop
  const aiConfig = useAIConfigStore(state => state.config)
  const requestRef = useRef(0)
  const runRef = useRef(0)
  const [evidence, setEvidence] = useState<WorkshopEvidence | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [error, setError] = useState<WorkshopFailureV1 | null>(null)
  const [activeStage, setActiveStage] = useState<OutlineWorkshopStage>('scan')
  const [artifacts, setArtifacts] = useState<OutlineWorkshopArtifacts>({})
  const [draft, setDraft] = useState('')
  const [attempts, setAttempts] = useState<Attempts>({})
  const [running, setRunning] = useState(false)
  const [transparentMode, setTransparentMode] = useState(false)
  const [promptPreview, setPromptPreview] = useState<PreparedWorkshop | null>(null)
  const [lastInputTokens, setLastInputTokens] = useState(0)
  const [quality, setQuality] = useState<WorkshopQualityEvaluation | null>(null)
  const [adopting, setAdopting] = useState(false)
  const [editedPrompt, setEditedPrompt] = useState<{ prepared: PreparedWorkshop; messages: PreparedGenerationNode['messages'] } | null>(null)
  const adoptionLock = useRef(false)
  const session = useRef<Omit<MountedOutlineWorkshop, 'scope' | 'nodeId' | 'instanceId'> | null>(null)

  const worldGroupId = useMemo(() => (
    walkOutlineChaptersInCanonicalOrder(nodes).chapters
      .find(entry => entry.outlineNode.id === chapter.id)?.worldGroupId ?? null
  ), [chapter.id, nodes])

  const readEvidence = useCallback(async (locale: LangCode): Promise<WorkshopEvidence> => {
    if (chapter.id == null || project.id == null) throw new WorkshopUiErrorV1('errorIdentity')
    const captureSource = () => scope ? captureWorkspaceContentRevisionV1({ scope, worldGroupId }).catch(() => null) : null
    const source = await captureSource()
    const instructions = await captureOutlineWorkshopInstructionsV1(locale)
    const [assembled, heldItems, cognition, canonFacts] = await Promise.all([
      assembleContext({
        locale,
        projectId: project.id,
        scope,
        worldGroupId,
        outlineNodeId: chapter.id,
        modelConfig: aiConfig, provider: aiConfig.provider,
        model: aiConfig.model,
        sourceKeys: [
          'chapterOutline',
          'storyCore',
          'activeNarrativeBlueprint',
          'characterDrivenPlan',
          'characters',
          'foreshadows',
          'storyArcs',
          'storylineProgress',
          'worldview',
          'powerSystem',
          'cultivationProgress',
          'creativeRules',
          'worldRules',
          'historical',
          'locations',
          'canonAssertions',
          'characterKnowledge',
          'heldItems',
        ],
      }),
      readProjectHeldItems(project.id, null, worldGroupId, null, chapter.id, scope),
      readCognitionAuditSnapshot(project.id, null, worldGroupId, chapter.id, scope),
      readCanonAssertions(project.id, worldGroupId, scope),
    ])
    const stableSource = source && source.vectorHash === (await captureSource())?.vectorHash ? source : null
    return { assembled, heldItems, cognition, canonFacts, locale, instructions, source: stableSource }
  }, [aiConfig, chapter.id, project.id, scope, worldGroupId])

  const initialize = useCallback(async () => {
    if (chapter.id == null || project.id == null) return
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    setInitializing(true)
    setError(null)
    setEvidence(null)
    try {
      const loaded = await readEvidence(getLang())
      if (requestRef.current === requestId) setEvidence(loaded)
    } catch (reason) {
      if (requestRef.current !== requestId) return
      setError({ cause: reason, fallback: 'failedLoad' })
    } finally {
      if (requestRef.current === requestId) setInitializing(false)
    }
  }, [chapter.id, project.id, readEvidence])

  useEffect(() => {
    void initialize()
    return () => {
      requestRef.current += 1
      runRef.current += 1
      stopAIRef.current()
    }
  }, [initialize])

  // The mounted-session API prepares synchronously. Share its pending read
  // with a local click, keeping the click's language even if the UI changes.
  const pendingRead = useRef<{
    basis: WorkshopEvidence; locale: LangCode; result: Promise<WorkshopEvidence>
  } | null>(null)
  const refreshEvidence = useCallback((basis: WorkshopEvidence, locale: LangCode) => {
    const pending = pendingRead.current
    if (pending?.basis === basis && pending.locale === locale) return pending.result
    const result: Promise<WorkshopEvidence> = readEvidence(locale).then(loaded => {
      const unchanged = loaded.source?.vectorHash === basis.source?.vectorHash
      return unchanged ? loaded : { ...loaded, source: null }
    }).finally(() => {
      if (pendingRead.current?.result === result) pendingRead.current = null
    })
    pendingRead.current = { basis, locale, result }
    return result
  }, [readEvidence])
  useEffect(() => {
    if (!scope || !evidence || evidence.locale === lang || running || adopting || promptPreview) return
    let active = true
    void refreshEvidence(evidence, lang).then(loaded => {
      if (active) setEvidence(loaded)
    }).catch(reason => {
      if (active) {
        setEvidence(null)
        setError({ cause: reason, fallback: 'failedLoad' })
      }
    })
    return () => { active = false }
  }, [adopting, evidence, lang, promptPreview, refreshEvidence, running, scope])

  const generatedDraft = useMemo(() => (
    ['scan', 'motivation', 'collision']
      .flatMap(stage => artifacts[stage as OutlineWorkshopStage]?.trim() ?? [])
      .join('\n\n')
  ), [artifacts])

  const evaluate = useCallback((
    raw: string,
    draftText = generatedDraft,
    validationEvidence = evidence,
  ): WorkshopQualityEvaluation => {
    if (!validationEvidence) return {
      gate: {
        status: 'blocked',
        issues: [withWorkshopIssuePresentationV1({ code: 'evidence-missing', message: workshopUiTranslatorV1('zh-CN')('errorEvidence') }, { kind: 'evidence' })],
      },
      advisories: [],
    }
    return evaluateWorkshopQuality({
      raw,
      generatedDraft: draftText,
      heldItems: validationEvidence.heldItems,
      knownCharacterNames: characters.map(character => character.name),
      cognition: validationEvidence.cognition,
      canonFacts: validationEvidence.canonFacts,
    })
  }, [characters, evidence, generatedDraft])

  const buildNode = useCallback((stage: OutlineWorkshopStage, validationEvidence: WorkshopEvidence, prepareDispatch?: Parameters<typeof createOutlineWorkshopNode>[0]['prepareDispatch']) => {
    if (project.id == null || chapter.id == null) throw new WorkshopUiErrorV1('errorIdentity')
    return createOutlineWorkshopNode({
      stage,
      projectId: project.id,
      chapterIdentity: chapter.id,
      ai,
      instructions: validationEvidence.instructions,
      prepareDispatch,
      qualityGate: stage === 'quality'
        ? output => evaluate(output, generatedDraft, validationEvidence).gate
        : undefined,
    })
  }, [ai, chapter.id, evaluate, project.id, generatedDraft])

  const runPrepared = useCallback(async (
    snapshot: PreparedWorkshop,
    messages = snapshot.prepared.messages,
    control?: OutlineWorkshopModelControl,
  ) => {
    if (control?.signal.aborted) return 'cancelled' as const
    const runId = runRef.current + 1
    runRef.current = runId
    const runningStage = snapshot.stage
    setPromptPreview(null)
    setRunning(true)
    setDraft('')
    setQuality(null)
    setError(null)
    ai.reset()
    ai.setOperation(`outline.workshop.${runningStage}`)
    const stop = () => ai.stop()
    const writeView = (update: () => void) => { if (control) flushSync(update); else update() }
    const restoreView = () => writeView(() => { setDraft(draft); setPromptPreview(promptPreview) })
    let dispatchAllowed = false
    const transport: StreamResult = {}
    const prepareDispatch = control ? () => {
      const resolution = resolveRequestConfig(useAIConfigStore.getState().config, {
        projectId: project.id, category: outlineWorkshopModelCategory(runningStage), transportRetryPolicy: 'none',
      })
      transport.beforeModelDispatch = async () => {
        control.signal.throwIfAborted()
        if (runRef.current !== runId) throw new ProjectCopyAbortError(new ProjectCopyText('/source_b5f32f4a9a642d22e2e96f79', 'Workshop step stopped'))
        await control.beforeDispatch(resolution.config)
        control.signal.throwIfAborted()
        if (runRef.current !== runId) throw new ProjectCopyAbortError(new ProjectCopyText('/source_b5f32f4a9a642d22e2e96f79', 'Workshop step stopped'))
        dispatchAllowed = true
      }
      return [resolution, transport] as const
    } : undefined
    control?.signal.addEventListener('abort', stop, { once: true })
    try {
      const result = await runGenerationNode(
        control ? buildNode(runningStage, snapshot.evidence, prepareDispatch) : snapshot.node,
        snapshot.prepared,
        { messages },
      )
      if (runRef.current !== runId || control?.signal.aborted) return dispatchAllowed ? 'needs_verification' as const : 'cancelled' as const
      if (control && (transport.completion !== 'complete' || !result.output.trim())) {
        if (!dispatchAllowed) restoreView()
        return dispatchAllowed ? 'needs_verification' as const : 'failed' as const
      }
      writeView(() => {
        setDraft(result.output)
        setAttempts(current => ({
          ...current,
          [runningStage]: [...(current[runningStage] ?? []), result.output]
            .filter((value, index, values) => value.trim() && values.indexOf(value) === index),
        }))
        if (runningStage === 'quality') setQuality(evaluate(result.output, snapshot.generatedDraft, snapshot.evidence))
      })
      return 'candidate_ready' as const
    } catch (reason) {
      if (runRef.current !== runId || control?.signal.aborted) return dispatchAllowed ? 'needs_verification' as const : 'cancelled' as const
      if (control && !dispatchAllowed) restoreView()
      writeView(() => setError({ cause: reason, fallback: 'failedNode' }))
      return dispatchAllowed ? 'needs_verification' as const : 'failed' as const
    } finally {
      control?.signal.removeEventListener('abort', stop)
      if (runRef.current === runId) writeView(() => setRunning(false))
    }
  }, [ai, buildNode, draft, evaluate, promptPreview, project.id])

  const prepareCurrent = (loaded = evidence, locale = getLang()): PreparedWorkshop => {
    if (!loaded || chapter.id == null || loaded.locale !== locale) throw new WorkshopUiErrorV1('errorEvidence')
    const stage = activeStage, capturedArtifacts = { ...artifacts }
    const t = outlineWorkshopTranslatorV1(loaded.instructions)
    const node = buildNode(stage, loaded)
    const prepared = prepareGenerationNode(node, {
      chapterTitle: chapter.title,
      chapterSummary: chapter.summary || '',
      assembled: loaded.assembled,
      artifacts: capturedArtifacts,
      cognitionCatalog: formatCognitionCatalog(loaded.cognition.catalog, { heading: t('cognitionHeading') }),
      canonCatalog: formatWorkshopCanonCatalog(loaded.canonFacts, t('canonHeading')),
    })
    return { prepared, node, stage, evidence: loaded, generatedDraft }
  }

  const generateCurrent = async () => {
    if (!evidence || chapter.id == null || running || adopting) return
    const locale = getLang()
    const preparationId = ++runRef.current
    setRunning(true)
    setError(null)
    try {
      const loaded = evidence.locale === locale ? evidence : await refreshEvidence(evidence, locale)
      if (runRef.current !== preparationId) return
      setEvidence(loaded)
      const snapshot = prepareCurrent(loaded, locale)
      setLastInputTokens(snapshot.prepared.messages.reduce((sum, message) => sum + estimateTokens(message.content), 0))
      if (transparentMode) setPromptPreview(snapshot)
      else await runPrepared(snapshot)
    } catch (reason) {
      if (runRef.current === preparationId) setError({ cause: reason, fallback: 'failedPrepare' })
    } finally {
      if (runRef.current === preparationId) setRunning(false)
    }
  }

  const confirmCurrent = () => {
    if (!draft.trim()) return false
    if (activeStage === 'quality') {
      const latest = evaluate(draft)
      setQuality(latest)
      if (latest.gate.status === 'blocked') return false
    }
    try {
      const confirmed = confirmWorkshopArtifact(artifacts, activeStage, draft)
      setArtifacts(confirmed.artifacts)
      if (confirmed.nextStage) {
        setActiveStage(confirmed.nextStage)
        setDraft('')
        setQuality(null)
        ai.reset()
      }
      return true
    } catch (reason) {
      setError({ cause: reason, fallback: 'failedConfirm' })
      return false
    }
  }

  const rewindTo = (stage: OutlineWorkshopStage) => {
    runRef.current += 1
    ai.stop()
    setRunning(false)
    setArtifacts(current => rewindWorkshopArtifacts(current, stage))
    setActiveStage(stage)
    setDraft('')
    setQuality(null)
    setPromptPreview(null)
    ai.reset()
  }

  const editDraft = (value: string) => {
    setDraft(value)
    if (activeStage === 'quality') setQuality(evaluate(value))
    else if (activeStage === 'scenes') setQuality(null)
  }

  const stopCurrent = () => {
    runRef.current += 1
    ai.stop()
    setRunning(false)
  }

  const setTransparent = (enabled: boolean) => {
    setTransparentMode(enabled)
    setPromptPreview(null)
  }

  const adoptable = () => activeStage === 'scenes' && Boolean(draft.trim()) && !running && !adopting
    && evidence != null && evaluate(draft, extractWorkshopSceneNarrative(draft)).gate.status === 'pass'

  const beginAdoption = () => {
    if (activeStage !== 'scenes' || !draft.trim() || running || adoptionLock.current) return false
    const finalQuality = evaluate(draft, extractWorkshopSceneNarrative(draft))
    setQuality(finalQuality)
    if (finalQuality.gate.status === 'blocked') return false
    adoptionLock.current = true
    setAdopting(true)
    return true
  }
  const endAdoption = () => { adoptionLock.current = false; setAdopting(false) }

  const applyLocal = (edit: OutlineWorkshopLocalEdit) => {
    if (edit.kind === 'stop' && running) { stopCurrent(); return true }
    if (running || adopting) return false
    if (edit.kind === 'retry-source' && !evidence && !initializing) { void initialize(); return true }
    if (edit.kind === 'set-transparent' && edit.enabled !== transparentMode) { setTransparent(edit.enabled); return true }
    if (edit.kind === 'preview-prompt' && transparentMode && evidence?.locale === lang && !promptPreview) { void generateCurrent(); return true }
    if (edit.kind === 'dismiss-prompt' && promptPreview) { setPromptPreview(null); return true }
    if (edit.kind === 'rewind' && OUTLINE_WORKSHOP_STAGES.indexOf(edit.stage) < OUTLINE_WORKSHOP_STAGES.indexOf(activeStage)) {
      rewindTo(edit.stage)
      return true
    }
    if (!evidence || promptPreview) return false
    if (edit.kind === 'confirm-step' && activeStage !== 'scenes') return confirmCurrent()
    if (edit.kind === 'edit-draft' && draft) { editDraft(edit.text); return true }
    if (edit.kind === 'restore-attempt') {
      const previous = attempts[activeStage]?.[edit.index]
      if (previous !== undefined) { editDraft(previous); return true }
    }
    return false
  }

  useLayoutEffect(() => {
    const currentPrompt = promptPreview && editedPrompt?.prepared === promptPreview
      ? { ...promptPreview.prepared, messages: editedPrompt.messages } : promptPreview?.prepared ?? null
    session.current = {
      read: () => ({ stage: activeStage, artifacts, attempts, draft, prompt: currentPrompt, transparent: transparentMode,
        initializing, busy: running || adopting, ready: evidence != null && Boolean(promptPreview || evidence.locale === lang), quality: quality?.gate.status ?? null,
        failure: Boolean(error || ai.error), worldGroupId, source: evidence?.source ?? null }),
      apply: applyLocal, prepare: () => prepareCurrent().prepared,
      generate: (prepared, messages, control) => runPrepared({ ...(promptPreview ?? prepareCurrent()), prepared }, messages, control),
      canAdopt: adoptable, beginAdoption, endAdoption,
    }
  })
  useLayoutEffect(() => {
    if (!scope || chapter.id == null) return
    return registerOutlineWorkshop({ scope, nodeId: chapter.id, instanceId: nanoid(),
      read: () => session.current!.read(), apply: edit => session.current!.apply(edit), prepare: () => session.current!.prepare(),
      generate: (prepared, messages, control) => session.current!.generate(prepared, messages, control),
      canAdopt: () => session.current!.canAdopt(), beginAdoption: () => session.current!.beginAdoption(),
      endAdoption: () => session.current!.endAdoption() })
  }, [scope, chapter.id])

  const adoptScenes = async () => {
    if (!beginAdoption()) return
    try {
      const ok = await onAdopt(draft)
      if (ok) onClose()
    } catch (reason) {
      setError({ cause: reason, fallback: 'failedAdopt' })
    } finally {
      endAdoption()
    }
  }

  const activeIndex = OUTLINE_WORKSHOP_STAGES.indexOf(activeStage)
  const stageAttempts = attempts[activeStage] ?? []
  const displayedOutput = running ? ai.output : draft

  return (
    <div className="mb-4 rounded-xl border border-accent/30 bg-bg-surface p-4 shadow-theme-sm" data-testid="chapter-outline-workshop">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            <Sparkles className="h-4 w-4 text-accent" />
            {workshopUiPartsV1(lang, 'title', { title: chapter.title }).map((part, index) => part.original ? <span key={index} data-i18n-original-content="workshop-chapter-title">{part.text}</span> : part.text)}
          </h3>
          <p className="mt-1 text-[11px] text-text-muted">
            {u('intro')}
          </p>
        </div>
        <button onClick={onClose} className="p-1 text-text-muted hover:text-text-primary" aria-label={u('close')}>
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1" aria-label={u('steps')}>
        {OUTLINE_WORKSHOP_STAGES.map((stage, index) => {
          const confirmed = Boolean(artifacts[stage])
          const active = stage === activeStage
          return (
            <div key={stage} className="flex items-center gap-1">
              <button
                type="button"
                disabled={index > activeIndex}
                onClick={() => !adopting && index < activeIndex && rewindTo(stage)}
                className={`rounded px-2 py-1 text-[11px] ${
                  active
                    ? 'bg-accent text-white'
                    : confirmed
                      ? 'bg-success/10 text-success hover:bg-success/20'
                      : 'bg-bg-elevated text-text-muted'
                } disabled:cursor-not-allowed disabled:opacity-50`}
                title={index < activeIndex ? u('rewind') : undefined}
              >
                {confirmed && <Check className="mr-1 inline h-3 w-3" />}
                {formatNumber(lang, index + 1)}. {stageMeta[stage].title}
              </button>
              {index < OUTLINE_WORKSHOP_STAGES.length - 1 && (
                <ChevronRight className="h-3 w-3 text-text-muted" />
              )}
            </div>
          )
        })}
      </div>

      {initializing ? (
        <div className="mt-4 flex items-center gap-2 text-xs text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin" /> {u('loading')}
        </div>
      ) : error && !evidence ? (
        <div className="mt-4 flex items-start justify-between gap-3 rounded border border-error/30 bg-error/10 p-3 text-xs text-error">
          <MasterFailure className="min-w-0" cause={error.cause} message={workshopFailureTextV1(lang, error)} />
          <button onClick={() => { void initialize() }} className="shrink-0 underline">{u('retry')}</button>
        </div>
      ) : evidence ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-bg-elevated px-3 py-2 text-[11px]">
            <span className="text-text-secondary">
              {u('current')}<strong>{stageMeta[activeStage].title}</strong>
              <span className="ml-2 text-text-muted">{stageMeta[activeStage].description}</span>
            </span>
            <span className="text-text-muted">
              {u('contextTokens', { tokens: formatNumber(lang, evidence.assembled.totalInputTokens) })}
              {lastInputTokens > 0 && u('nodeTokens', { tokens: formatNumber(lang, lastInputTokens) })}
            </span>
          </div>

          <label className="flex cursor-pointer items-start gap-2 text-[11px] text-text-secondary">
            <input
              type="checkbox"
              checked={transparentMode}
              disabled={adopting}
              onChange={event => setTransparent(event.target.checked)}
              className="mt-0.5 accent-accent"
            />
            {u('transparent')}
          </label>

          {promptPreview ? (
            <PromptPreviewGate
              messages={promptPreview.prepared.messages}
              draftMessages={editedPrompt?.prepared === promptPreview ? editedPrompt.messages : promptPreview.prepared.messages}
              backAction="step"
              onBack={() => setPromptPreview(null)}
              onConfirm={messages => { void runPrepared(promptPreview, messages) }}
              onDraftChange={messages => setEditedPrompt({ prepared: promptPreview, messages })}
            />
          ) : (
            <>
              {(displayedOutput || running) ? (
                <div className="space-y-2">
                  <textarea
                    aria-label={u('outputAria', { stage: stageMeta[activeStage].title })}
                    data-i18n-original-content="workshop-candidate"
                    value={displayedOutput}
                    disabled={running || adopting}
                    onChange={event => editDraft(event.target.value)}
                    rows={activeStage === 'quality' || activeStage === 'scenes' ? 16 : 12}
                    className="w-full resize-y rounded border border-border bg-bg-base px-3 py-2 text-xs leading-6 text-text-primary focus:border-accent focus:outline-none disabled:opacity-80"
                  />
                  {running && (
                    <button
                      type="button"
                      onClick={stopCurrent}
                      className="flex items-center gap-1 text-xs text-error"
                    >
                      <Square className="h-3 w-3" /> {u('stop')}
                    </button>
                  )}
                </div>
              ) : (
                <p className="rounded border border-dashed border-border p-4 text-center text-xs text-text-muted">
                  {u('empty')}
                </p>
              )}

              {quality && <WorkshopQualityFeedback quality={quality} />}

              {stageAttempts.length > 1 && (
                <details className="rounded border border-border bg-bg-base p-2">
                  <summary className="cursor-pointer text-[11px] text-text-secondary">
                    <GitCompareArrows className="mr-1 inline h-3 w-3" />
                    {u('history', { count: formatNumber(lang, stageAttempts.length) })}
                  </summary>
                  <div className="mt-2 grid gap-2 lg:grid-cols-2">
                    {stageAttempts.slice(-2).map((attempt, index) => (
                      <div key={`${attempt.slice(0, 20)}-${index}`} className="min-w-0">
                        <pre data-i18n-original-content="workshop-attempt" className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-bg-elevated p-2 text-[10px] leading-5 text-text-secondary">
                          {attempt}
                        </pre>
                        <button
                          type="button"
                          disabled={adopting}
                          onClick={() => editDraft(attempt)}
                          className="mt-1 text-[10px] text-accent hover:underline"
                        >
                          {u('useVersion')}
                        </button>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {error && (
                <div className="flex items-start gap-2 text-xs text-error">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><MasterFailure className="min-w-0" cause={error.cause} message={workshopFailureTextV1(lang, error)} />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => { void generateCurrent() }}
                  disabled={running || adopting}
                  className="flex items-center gap-1 rounded border border-accent/30 px-2.5 py-1 text-xs text-accent hover:bg-accent/10 disabled:opacity-40"
                >
                  {draft ? <RotateCcw className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                  {u(draft ? 'regenerate' : 'generate')}
                </button>
                {activeStage === 'scenes' ? (
                  <button
                    type="button"
                    disabled={!draft.trim() || running || adopting}
                    onClick={() => { void adoptScenes() }}
                    className="rounded bg-success px-3 py-1 text-xs text-white hover:opacity-90 disabled:opacity-40"
                  >
                    {u(adopting ? 'adopting' : 'adopt')}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!draft.trim() || running || quality?.gate.status === 'blocked'}
                    onClick={confirmCurrent}
                    className="rounded bg-accent px-3 py-1 text-xs text-white hover:bg-accent-hover disabled:opacity-40"
                  >
                    {u('confirm')}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
