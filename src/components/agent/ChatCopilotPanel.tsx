import { creativeIssueText } from '../../i18n/creative-issues'
import { useTranslation } from '../../i18n'
import { masterUITranslator, masterDomainLabels } from '../../i18n/master-ui'
import { formatNumber } from '../../i18n/format'
import { masterMessageViewV1 } from '../../i18n/master-message-presentation'
import { masterCandidateLabelV1 } from '../../i18n/master-candidate-label'
import MasterMessageText from './MasterMessageText'
import './agent-workspace.css'
import CodexPanel from '../codex/CodexPanel'
import LongformAgentProgress from '../longform/LongformAgentProgress'
import type { MasterAgentPlan } from '../../lib/agent/orchestrator'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Mic,
  RotateCcw,
  Send,
  Square,
  Settings2,
  Volume2,
  Trash2,
  X,
} from 'lucide-react'
import type { Project } from '../../lib/types'
import { parseAgentEventPayload } from '../../lib/types'
import { creativeArtifactCanAdoptV1 } from '../../lib/agent/creative-reliability'
import { estimateCreativeRunPreviewV1 } from '../../lib/agent/creative-run-preview'
import { useAIConfigStore } from '../../stores/ai-config'
import { useMasterCopilot } from './useMasterCopilot'
import MasterFailure from './MasterFailure'
import CandidateDraftEditor from './CandidateDraftEditor'
import CandidateSaveFeedback from './CandidateSaveFeedback'
import CreativeArtifactSummary from './CreativeArtifactSummary'
import HarnessEvidencePanel from './HarnessEvidencePanel'
import type { HarnessLifecycleEvidenceV1 } from '../../lib/agent/harness-evidence'
import { useActiveWork } from '../../hooks/useActiveWork'
import { useCompanionStore } from '../../stores/companion'
import CompanionPortrait, { companionPose, companionPoseLabel } from './CompanionPortrait'
import CompanionSettings from './CompanionSettings'
import { useCompanionVoice } from './useCompanionVoice'
import { isLongformVoiceReply, registerMountedLongformVoice, type LongformVoiceSource } from '../../lib/longform-voice/mounted-voice'
import LongformDraftPanel from './LongformDraftPanel'

interface Props {
  project: Project
  worldGroupId: number | null
  worldName: string
  unsent?: { current: { scope: string; text: string } | null }
  embedded?: boolean
  initialDiscussionMode?: 'plan' | 'free'
  onClose: () => void
  onOpenModule?: (module: string, chapter?: number) => void
}

const CONTEXT_PROFILE_KEYS = {
  lean: 'profileLean',
  balanced: 'profileBalanced',
  full: 'profileFull',
} as const

export default function ChatCopilotPanel({
  project,
  worldGroupId,
  worldName,
  onClose,
  unsent,
  embedded = false,
  initialDiscussionMode = 'plan',
  onOpenModule,
}: Props) {
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const activeWork = useActiveWork(project)
  const copilot = useMasterCopilot({ project, worldGroupId, unsent })
  const creativeQualityMode = useAIConfigStore((state) => state.creativeQualityMode)
  const [showDetails, setShowDetails] = useState(false)
  const [discussionMode, setDiscussionMode] = useState<'plan' | 'free'>(initialDiscussionMode)
  const [discussionSource, setDiscussionSource] = useState<'none' | 'worldview' | 'characters' | 'story-core'>('none')
  const [extractSource, setExtractSource] = useState<string | null>(null)
  const [planningSummary, setPlanningSummary] = useState('')
  const [mobilePane, setMobilePane] = useState<'dialogue' | 'draft'>('dialogue')
  const [elapsed, setElapsed] = useState(0)
  const [showCompanionSettings, setShowCompanionSettings] = useState(false)
  const companionVisible = useCompanionStore((state) => state.preferences.visible)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const panelRef = useRef<HTMLElement>(null)
  const microphoneRef = useRef<HTMLButtonElement>(null)
  const followLatest = useRef(true)
  const messages = copilot.events.filter((event) => event.kind === 'message')
  const conversationId = copilot.authorConversationId
  const copilotTarget = useMemo(() => {
    const narrativeWork = activeWork?.kind === 'novel' && (project.workspacePurpose === 'world-engine'
      || project.workspacePurpose === 'independent-work' && activeWork.novelProfile === 'long')
    if (!narrativeWork
      || project.id == null || project.activeWorldId == null || project.activeWorkId == null || conversationId == null
      || activeWork.id !== project.activeWorkId || Boolean(project.enableMultiWorld) !== (worldGroupId != null)) return null
    return { scope: { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId }, worldGroupId, conversationId }
  }, [activeWork?.id, activeWork?.kind, activeWork?.novelProfile, conversationId,
    project.id, project.activeWorldId, project.activeWorkId, project.enableMultiWorld, project.workspacePurpose, worldGroupId])
  const longformDraftTarget = project.workspacePurpose === 'independent-work' ? copilotTarget : null
  const latestReply = [...messages].reverse().find((event) => event.role === 'assistant')
  const voice = useCompanionVoice(
    `${project.id}:${activeWork?.id}:${worldGroupId}:${conversationId}`,
    copilot.loading, copilot.busy, latestReply,
    (text) => copilot.setAuthorRequest(current => [current.trim(), text].filter(Boolean).join('\n')),
  )
  const voiceSource = useRef<(eventId: number) => LongformVoiceSource | undefined>(() => undefined)
  const voiceSettingsOpen = useRef(false)
  const { currentSession } = voice
  const showVoiceSettings = useCallback((open: boolean) => {
    if (open) currentSession()?.cancel()
    setShowCompanionSettings(open)
  }, [currentSession])
  useLayoutEffect(() => {
    voiceSettingsOpen.current = showCompanionSettings
    voiceSource.current = (eventId) => {
      const reply = messages.find(message => message.id === eventId && isLongformVoiceReply(message))
      if (reply) return { kind: 'reply', event: reply }
      const prose = copilot.pendingCandidates.find(candidate => candidate.event.id === eventId && candidate.payload.agentId === 'prose')
      if (prose) return { kind: 'prose-candidate', event: prose.event }
    }
  })
  useEffect(() => {
    if (!copilotTarget) return
    const visible = () => {
      const panel = panelRef.current
      return Boolean(panel && !document.hidden && panel.getClientRects().length && getComputedStyle(panel).visibility === 'visible')
    }
    return registerMountedLongformVoice({
      target: copilotTarget,
      session: () => visible() ? currentSession() : null,
      canDictate: () => !voiceSettingsOpen.current && Boolean(microphoneRef.current?.getClientRects().length)
        && microphoneRef.current?.disabled === false,
      canPlay: () => !voiceSettingsOpen.current,
      settingsOpen: () => voiceSettingsOpen.current,
      showSettings: showVoiceSettings,
      source: eventId => voiceSource.current(eventId),
    })
  }, [currentSession, copilotTarget, showVoiceSettings])
  const pose = companionPose(voice.state.phase, copilot.busy, copilot.pendingCandidates.length > 0, !!(copilot.error || voice.state.error))
  const recording = ['requesting', 'listening', 'transcribing'].includes(voice.state.phase)
  useEffect(() => { setExtractSource(null) }, [project.id, activeWork?.id, worldGroupId])
  const latestTasks = useMemo(() => {
    const result = new Map<string, { taskId: string; instruction: string; status: string; error?: string }>()
    const latestPlan = [...copilot.events]
      .reverse()
      .find(
        (event) =>
          event.kind === 'plan' &&
          Array.isArray(parseAgentEventPayload<Partial<MasterAgentPlan>>(event, {}).tasks),
      )
    const plan = latestPlan ? parseAgentEventPayload<Partial<MasterAgentPlan>>(latestPlan, {}) : null
    for (const task of plan?.tasks ?? [])
      result.set(task.id, { taskId: task.id, instruction: task.instruction, status: 'pending' })
    for (const event of copilot.events.filter(
      (event) => event.kind === 'task' && (!latestPlan || event.sequence > latestPlan.sequence),
    )) {
      const value = parseAgentEventPayload<{ taskId?: string; status?: string; error?: string }>(event, {})
      if (value.taskId)
        result.set(value.taskId, {
          taskId: value.taskId,
          instruction: result.get(value.taskId)?.instruction ?? event.content,
          status: value.status ?? 'running',
          error: value.error,
        })
    }
    return [...result.values()]
  }, [copilot.events])
  const previewRequest = copilot.activeRequest ?? copilot.authorRequest
  const runPreview = useMemo(
    () =>
      previewRequest.trim().length >= 2
        ? estimateCreativeRunPreviewV1({
            request: previewRequest,
            qualityMode: creativeQualityMode,
            teamBudgetProfile: 'service-capacity',
          }, masterDomainLabels(lang))
        : null,
    [creativeQualityMode, previewRequest, lang],
  )

  useEffect(() => {
    if (followLatest.current && scrollRef.current)
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [copilot.events.length, copilot.busy])
  useEffect(() => {
    if (!copilot.busy) return
    setElapsed(0)
    const started = Date.now()
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [copilot.busy])
  const busyLabel = latestTasks.some((task) => task.status === 'running')
    ? t('busyGenerating')
    : copilot.pendingCandidates.length
      ? t('busyHandling')
      : t('busyUnderstanding')

  return (
    <aside
      ref={panelRef}
      aria-label={t('panelAria')}
      className={`agent-workspace ${embedded ? 'lf-agent-page agent-workspace-embedded' : 'agent-workspace-side'}`}
    >
      <header className="agent-header">
        <div className="flex min-w-0 items-center gap-2">
          <CompanionPortrait pose={pose} compact />
          <div className="min-w-0">
          <div className="flex items-center gap-2 font-semibold">
            {!companionVisible && <Bot className="h-4 w-4 text-accent" />}{t('leadAgent')}{' '}
            <span className="text-[10px] font-normal text-text-muted">{companionVisible ? companionPoseLabel(lang, pose) : t('creativePartner')}</span>
          </div>
          <p className="truncate text-xs text-text-muted" title={worldName}>
            {activeWork?.title ?? t('currentWork')} · {worldName}
          </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center">
          <button type="button" aria-label={t('companionSettings')} title={t('companionSettings')} className="rounded p-2 hover:bg-bg-hover" onClick={() => showVoiceSettings(true)}><Settings2 className="h-4 w-4" /></button>
        <button
          type="button"
          aria-label={t('closeLeadAgent')}
          onClick={onClose}
          className="rounded p-2 hover:bg-bg-hover"
        >
          <X className="h-4 w-4" />
        </button>
        </div>
      </header>
      {showCompanionSettings && <CompanionSettings onClose={() => showVoiceSettings(false)} />}
      {embedded && (
        <LongformAgentProgress
          project={project}
          worldGroupId={worldGroupId}
          busy={copilot.busy}
          onRequest={copilot.setAuthorRequest}
        />
      )}
      <nav className="agent-mobile-tabs" aria-label={t('workspaceViews')}>
        <button
          type="button"
          aria-pressed={mobilePane === 'dialogue'}
          onClick={() => setMobilePane('dialogue')}
        >
          {t('dialogueAndPlan')}</button>
        <button type="button" aria-pressed={mobilePane === 'draft'} onClick={() => setMobilePane('draft')}>
          {t('draftWorkspace')}{copilot.pendingCandidates.length ? t('pendingCount', { count: copilot.pendingCandidates.length }) : ''}
        </button>
      </nav>
      <div className="agent-panes" data-pane={mobilePane}>
        <section className="agent-dialogue" aria-label={t('dialogueAndPlan')}>
          <div
            className="agent-messages"
            ref={scrollRef}
            onScroll={(event) => {
              const el = event.currentTarget
              followLatest.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64
            }}
          >
            {copilot.loading && (
              <p role="status" className="text-xs text-text-muted">
                {t('restoringConversation')}</p>
            )}
            {messages.map((message) => {
              const messageView = masterMessageViewV1(lang, message)
              const payload = parseAgentEventPayload<{
                kind?: string
                lifecycle?: HarnessLifecycleEvidenceV1
              }>(message, {})
              return (
                <div
                  key={message.id}
                  className={`agent-message ${message.role === 'user' ? 'agent-message-user' : ''}`}
                >
                  <MasterMessageText view={messageView} />
                  {isLongformVoiceReply(message) && (
                    <button type="button" className="mt-2 flex items-center gap-1 text-[11px] text-text-muted hover:text-accent" onClick={() => voice.speak(messageView.body)} aria-label={t('speakReply')} title={t('speakLimit')}><Volume2 size={13} />{t('speak')}</button>
                  )}
                  {message.role === 'assistant' && payload.kind === 'free-discussion' && <button type="button" disabled={copilot.busy} onClick={() => { setExtractSource(message.content); setMobilePane('draft') }} className="mt-2 text-xs text-accent">{t('extractSettings')}</button>}
                  {payload.kind === 'harness-lifecycle' && payload.lifecycle && (
                    <HarnessEvidencePanel lifecycle={payload.lifecycle} />
                  )}
                </div>
              )
            })}
            {latestTasks.length > 0 && (
              <section className="rounded border border-border p-2 text-xs">
                <button
                  type="button"
                  aria-expanded={showDetails}
                  onClick={() => setShowDetails((value) => !value)}
                  className="flex w-full items-center justify-between"
                >
                  {t('progressSummary', { complete: formatNumber(lang, latestTasks.filter(task => task.status === 'completed').length), total: formatNumber(lang, latestTasks.length) })}
                  {showDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </button>
                {showDetails && (
                  <ol className="mt-2 space-y-2">
                    {latestTasks.map((task) => (
                      <li key={task.taskId}>
                        <p>{task.instruction}</p>
                        <span className={task.status === 'failed' ? 'text-error' : 'text-text-muted'}>
                          {task.status === 'completed'
                            ? t('statusCompleted')
                            : task.status === 'failed'
                              ? task.error || t('statusFailed')
                              : task.status === 'pending'
                                ? t('statusWaiting')
                                : t('statusRunning')}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
            {copilot.recoveryAvailable && !copilot.pendingCandidates.length && (
              <section className="rounded border border-warning/40 p-3 text-xs">
                <p>{t('unfinishedRunHelp')}</p>
                <button
                  type="button"
                  disabled={copilot.busy}
                  onClick={() => {
                    void copilot.resume()
                  }}
                  className="mt-2 flex items-center gap-1 text-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('resumeRun')}</button>
              </section>
            )}
            {copilot.pendingPlan && !copilot.pendingCandidates.length && (
              <section className="agent-plan" aria-label={t('pendingPlanAria')}>
                <h3 className="font-semibold">{t('writingPlan')}</h3>
                <p>{copilot.pendingPlan.summary}</p>
                <ol className="list-decimal space-y-2 pl-4">
                  {copilot.pendingPlan.tasks.map((task) => (
                    <li key={task.id}>{task.instruction}</li>
                  ))}
                </ol>
                <button
                  type="button"
                  className="mt-3 rounded bg-accent px-3 py-2 text-white disabled:opacity-50"
                  disabled={copilot.busy || !!copilot.authorRequest.trim()}
                  onClick={() => {
                    void copilot.confirmPlan()
                  }}
                >
                  {t('confirmPlan')}</button>
                <p className="mt-2 text-xs text-text-muted">
                  {t('planHelp')}{copilot.authorRequest.trim() && t('unsentRequestHelp')}
                </p>
              </section>
            )}
            <details className="text-xs text-text-muted">
              <summary className="cursor-pointer">{t('planningSummary')}</summary>
              <p className="my-2">
                {t('summaryHelp')}</p>
              <textarea
                aria-label={t('confirmedSummary')}
                value={planningSummary}
                onChange={(event) => setPlanningSummary(event.target.value)}
                maxLength={8000}
                rows={4}
                className="w-full rounded border border-border p-2"
                disabled={copilot.busy || copilot.loading || copilot.pendingCandidates.length > 0}
              />
              <button
                type="button"
                className="mt-2 rounded border border-border px-3 py-2"
                disabled={
                  !planningSummary.trim() ||
                  copilot.busy ||
                  copilot.loading ||
                  copilot.pendingCandidates.length > 0
                }
                onClick={() => {
                  void copilot.savePlanningSummary(planningSummary).then((saved) => {
                    if (saved) setPlanningSummary('')
                  })
                }}
              >
                {t('saveSummary')}</button>
            </details>
            {runPreview && copilot.pendingCandidates.length === 0 && (
              <details aria-label={t('runEstimateAria')} className="text-xs text-text-muted">
                <summary className="cursor-pointer">{t('runEstimate')}</summary>
                <p>{t('artifactEstimate', { count: runPreview.artifactCount, labels: runPreview.artifactLabels.join(t('listSeparator')) || t('discussGoalFirst') })}</p>
                <p>{t('usualCalls', { count: runPreview.usualModelCalls })}</p>
                <p>{t('repairPolicy')}</p>
                {runPreview.deferredArtifactLabels.length > 0 && (
                  <p>{t('deferredArtifacts', { labels: runPreview.deferredArtifactLabels.join(t('listSeparator')) })}</p>
                )}
                <p>{t('estimateHelp')}</p>
              </details>
            )}
            {longformDraftTarget && (
              <LongformDraftPanel
                androidCompact={Boolean(unsent)}
                key={longformDraftTarget.conversationId}
                target={longformDraftTarget}
                instruction={copilot.authorRequest}
                hasAuthorMessages={messages.some(message => message.role === 'user' && message.content.trim().length > 0)}
                discussionBusy={copilot.busy}
                onStart={voice.cancel}
                onOpenChapters={onOpenModule && (() => onOpenModule('chapters-list'))}
              />
            )}
          </div>
          <form
            className="agent-composer"
            onSubmit={(event) => {
              event.preventDefault()
              voice.cancel()
              setElapsed(0)
              void copilot.discuss(discussionMode === 'free', discussionSource)
            }}
          >
            {copilot.error && (
              <MasterFailure error={copilot.error} cause={copilot.errorCause}>
                {onOpenModule && (
                  <div className="mt-1 flex flex-wrap gap-3">
                    {activeWork?.kind === 'novel' && activeWork.novelProfile === 'long' && (
                      <button type="button" onClick={() => onOpenModule('outline')}>
                        {t('openOutline')}</button>
                    )}
                    {activeWork?.kind === 'novel' && activeWork.novelProfile === 'long' && (
                      <button type="button" onClick={() => onOpenModule('chapters-list')}>
                        {t('openProse')}</button>
                    )}
                    {(
                      <button type="button" onClick={() => onOpenModule('settings')}>
                        {t('openModelSettings')}</button>
                    )}
                  </div>
                )}
              </MasterFailure>
            )}
            {copilot.busy && (
              <p role="status" className="mb-2 flex items-center gap-2 text-xs text-text-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {busyLabel} · {t('elapsedSeconds', { count: elapsed })}{elapsed >= 20 && t('waitingHelp')}
              </p>
            )}
            {(voice.state.phase !== 'idle' || voice.state.error) && (
              <div className="companion-voice-status" role={voice.state.error ? undefined : 'status'}>
                {voice.state.error ? <MasterFailure error={voice.state.error} cause={voice.state.errorCause} /> : <span>{({
                  requesting: t('voiceRequesting'), listening: t('voiceListening'),
                  transcribing: t('voiceTranscribing'), preparing: t('voicePreparing'), speaking: t('voiceSpeaking'),
                  idle: '',
                }[voice.state.phase])}</span>}
                {voice.state.preview && <p className="line-clamp-2">{voice.state.preview}</p>}
                {voice.state.phase !== 'idle' && <button type="button" onClick={voice.cancel}>{recording ? t('voiceDiscard') : t('voiceStop')}</button>}
              </div>
            )}
            <div className="mb-2 flex flex-wrap gap-2 text-xs">
              <label>{t('discussionMode')}{' '}<select aria-label={t('discussionMode')} value={discussionMode} disabled={copilot.busy} onChange={event => setDiscussionMode(event.target.value as 'plan' | 'free')} className="rounded border border-border bg-bg-base p-1"><option value="plan">{t('modePlan')}</option><option value="free">{t('modeFree')}</option></select></label>
              {discussionMode === 'free' && <label>{t('referenceMaterial')}{' '}<select aria-label={t('discussionReferenceAria')} value={discussionSource} disabled={copilot.busy} onChange={event => setDiscussionSource(event.target.value as typeof discussionSource)} className="rounded border border-border bg-bg-base p-1"><option value="none">{t('referenceOverview')}</option><option value="worldview">{t('referenceWorld')}</option><option value="characters">{t('referenceCharacters')}</option><option value="story-core">{t('referenceStoryCore')}</option></select></label>}
            </div>
            {discussionMode === 'free' && <p className="mb-2 text-xs text-text-muted">{t('freeDiscussionHelp')}</p>}
            <textarea
              aria-label={t('requestAria')}
              value={copilot.authorRequest}
              disabled={copilot.loading || copilot.busy}
              rows={2}
              onChange={(event) => copilot.setAuthorRequest(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' && (!unsent || event.ctrlKey || event.metaKey) &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing &&
                  event.nativeEvent.keyCode !== 229
                ) {
                  event.preventDefault()
                  voice.cancel()
                  setElapsed(0)
                  void copilot.discuss(discussionMode === 'free', discussionSource)
                }
              }}
              placeholder={
                copilot.pendingCandidates.length
                  ? t('requestWithCandidates')
                  : t('requestPlaceholder')
              }
              className="w-full resize-none rounded border border-border bg-bg-base px-3 py-2 text-sm leading-6 outline-none focus:border-accent disabled:opacity-60"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button ref={microphoneRef} type="button" className="companion-mic" disabled={copilot.loading || copilot.busy || (recording && voice.state.phase !== 'listening')} onClick={voice.state.phase === 'listening' ? voice.finish : voice.listen} aria-label={voice.state.phase === 'listening' ? t('voiceFinishAria') : t('voiceInputAria')}><Mic size={15} />{voice.state.phase === 'listening' ? t('voiceDone') : t('voiceStart')}</button>
                {!unsent && <span className="agent-keyboard-hint text-[10px] text-text-muted">{t('enterSend')}</span>}
              </div>
              {copilot.busy ? (
                <button
                  type="button"
                  onClick={copilot.stop}
                  className="flex items-center gap-1 rounded border border-border px-3 py-2 text-xs"
                >
                  <Square className="h-3.5 w-3.5" />
                  {t('stop')}</button>
              ) : (
                <button
                  type="submit"
                  disabled={copilot.loading || copilot.authorRequest.trim().length < 2}
                  className="flex items-center gap-1 rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  {discussionMode === 'free' ? t('sendFree') : copilot.pendingCandidates.length ? t('sendCandidateDiscussion') : t('sendPlanning')}
                </button>
              )}
            </div>
          </form>
        </section>
        <section className="agent-drafts" aria-label={t('draftWorkspace')}>
          {extractSource !== null && <div className="mb-3 rounded border border-border p-2"><div className="flex items-center justify-between text-sm"><p>{t('extractionTitle')}</p><button type="button" onClick={() => setExtractSource(null)}>{t('closeExtraction')}</button></div><p className="my-2 text-xs text-text-muted">{t('extractionHelp')}</p><CodexPanel project={project} embedded compact androidReview={Boolean(unsent)} extractionSourceText={extractSource} /></div>}
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">
              {t('draftWorkspace')}{copilot.pendingCandidates.length > 0 && t('pendingCount', { count: copilot.pendingCandidates.length })}
            </h2>
            {onOpenModule && (
              <button
                type="button"
                className="text-xs text-accent"
                onClick={() => onOpenModule('chapters-list')}
              >
                {t('openWorkProse')}</button>
            )}
          </div>
          {!copilot.pendingCandidates.length && (
            <div className="agent-empty">
              <CompanionPortrait pose={pose} />
              <h3>{t('startAnywhere')}</h3>
              <p>{t('startAnywhereHelp')}</p>
              <p>{t('candidateWorkspaceHelp')}</p>
              <div className="flex flex-wrap gap-2">
                {[t('quickScene'), t('quickCharacter'), t('quickChapterDiscussion')].map((label, index) => (
                  <button
                    key={index}
                    type="button"
                    disabled={copilot.busy || copilot.loading}
                    className="rounded border border-border px-3 py-2 text-xs"
                    onClick={() => {
                      copilot.setAuthorRequest(
                        [
                          t('quickSceneRequest'),
                          t('quickCharacterRequest'),
                          t('quickChapterRequest'),
                        ][index],
                      )
                      setMobilePane('dialogue')
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {copilot.pendingCandidates.map((candidate) => (
            <section
              key={candidate.event.id}
              className="agent-candidate rounded-lg border border-accent/30 bg-bg-base p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-text-primary">
                  {t('candidatePending', { label: masterCandidateLabelV1(lang, candidate.payload) })}
                </span>
                <span
                  className="max-w-[45%] truncate text-[10px] text-text-muted"
                  title={candidate.payload.contextSources.join(t('listSeparator'))}
                >
                  {candidate.payload.contextEvidence
                    ? t('contextEstimate', { profile: t(CONTEXT_PROFILE_KEYS[candidate.payload.contextEvidence.profile]), tokens: formatNumber(lang, candidate.payload.contextEvidence.estimatedInputTokens) })
                    : t('sourceCount', { count: candidate.payload.contextSources.length })}
                </span>
              </div>
              <p className="mb-2 text-xs text-text-secondary">
                {t('writeLocation', { label: masterCandidateLabelV1(lang, candidate.payload), append: candidate.payload.proseOperation === 'continue' ? t('appendToOriginal') : '' })}
              </p>
              {candidate.payload.agentId === 'prose' && <button type="button" className="mb-2 flex items-center gap-1 text-xs text-accent" onClick={() => voice.speak(candidate.event.content)}><Volume2 size={14} />{t('speakProseLimit')}</button>}
              <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
                draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
                onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
                <CandidateDraftEditor
                  payload={candidate.payload}
                  value={candidate.event.content}
                  disabled={copilot.busy}
                  onCommit={() => copilot.flushCandidateDraft(candidate.event.id!)}
                  onChange={(draft) => {
                    void copilot.updateCandidate(candidate.event.id!, draft)
                  }}
                />
              </CandidateSaveFeedback>
              <details className="mt-2 text-xs text-text-muted">
                <summary className="cursor-pointer">{t('qualityAndRunDetails')}</summary>
                {candidate.payload.creativeArtifact && (
                  <CreativeArtifactSummary
                    artifact={candidate.payload.creativeArtifact}
                    narrativeBrief={candidate.payload.narrativeBrief}
                  />
                )}
                <HarnessEvidencePanel
                  contextEvidence={candidate.payload.contextEvidence}
                  lifecycle={candidate.lifecycle}
                  promptExecutionEvidence={candidate.payload.promptExecutionEvidence}
                />
                {candidate.payload.teamBudgetEvidence && (
                  <p className="mt-2 rounded border border-border/60 bg-bg-surface px-2 py-1.5 text-[10px] text-text-muted">
                    {t('teamBudget', { used: formatNumber(lang, candidate.payload.teamBudgetEvidence.usedTokens), limit: candidate.payload.teamBudgetEvidence.profile === 'service-capacity' ? t('serviceCapacity') : formatNumber(lang, candidate.payload.teamBudgetEvidence.maxTokens), calls: formatNumber(lang, candidate.payload.teamBudgetEvidence.calls), callLimit: candidate.payload.teamBudgetEvidence.profile === 'service-capacity' ? t('noCallLimit') : formatNumber(lang, candidate.payload.teamBudgetEvidence.maxCalls), retries: formatNumber(lang, candidate.payload.teamBudgetEvidence.canonRetries), retryLimit: formatNumber(lang, candidate.payload.teamBudgetEvidence.maxCanonRetries) })}
                  </p>
                )}
                {(candidate.payload.dependsOnTaskIds?.length ?? 0) > 0 && (
                  <p className="mt-1 text-[10px] text-warning">
                    {t('upstreamAdoptionRequired', { tasks: candidate.payload.dependsOnTaskIds!.join(t('listSeparator')) })}
                  </p>
                )}
              </details>
              {candidate.payload.creativeArtifact &&
                !creativeArtifactCanAdoptV1(candidate.payload.creativeArtifact) && (
                  <p role="status" className="mt-2 text-xs text-warning">
                    {t('candidateNeedsChanges', { reasons: candidate.payload.creativeArtifact.issues.map(issue => creativeIssueText(lang, issue)).join(t('listSeparator')) || t('seeQualityReasons') })}
                  </p>
                )}
              <div className="agent-candidate-actions mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={copilot.busy}
                  onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
                  onClick={() => {
                    void copilot.rejectCandidate(candidate)
                  }}
                  className="flex items-center gap-1 rounded px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t('reject')}</button>
                <button
                  type="button"
                  disabled={
                    copilot.busy ||
                    (candidate.payload.creativeArtifact != null &&
                      !creativeArtifactCanAdoptV1(candidate.payload.creativeArtifact))
                  }
                  onMouseDown={event => { if (event.button === 0) event.preventDefault() }}
                  onClick={() => {
                    void copilot.adoptCandidate(candidate)
                  }}
                  className="flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-xs text-white hover:opacity-90 disabled:opacity-50"
                >
                  {copilot.busy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  {candidate.payload.creativeArtifact?.status === 'usable-with-warnings'
                    ? t('acceptWithNotes')
                    : t('adopt')}
                </button>
              </div>
            </section>
          ))}
        </section>
      </div>
    </aside>
  )
}
