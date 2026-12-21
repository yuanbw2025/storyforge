import { useTranslation } from '../../i18n'
import { preserveProjectUiMessage, projectUiMessageText, useProjectMessageState } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import ChatMedia, {ChatImage, ChatMediaGallery} from './ChatMedia'
import {useChatMedia} from './useChatMedia'
import {useChatVoice} from './useChatVoice'
import ChatVoiceControls from './ChatVoiceControls'
import ConversationScope, {chatAudienceLabel} from './ConversationScope'
import ReleaseStartCard from './ReleaseStartCard'
import ExperiencePackages from './ExperiencePackages'
import ReleaseUpgrade from './ReleaseUpgrade'
import MemoryPanel from './MemoryPanel'
import {projectChatPlayerMessages} from '../../lib/character-interaction/player-messages'
import {registerMountedChatVoice, type MountedChatVoice} from '../../lib/character-interaction/mounted-voice'
import CommitmentPanel from './CommitmentPanel'
import RelationshipPanel from './RelationshipPanel'
import type {ChatSchedulingModeV1} from '../../lib/character-interaction/narrative-scheduling'
import { useEffect, useLayoutEffect, useMemo, useState, useRef, useId } from 'react'
import {
  Bot,
  GitBranch,
  MapPin,
  MessageCircle,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  UserRound,
} from 'lucide-react'
import NarrativeMessageRetrieval from './NarrativeMessageRetrieval'
import {readChatMessageRetrievalPlanV1, type ChatMessageRetrievalPlanV1} from '../../lib/character-interaction/narrative-retrieval-service'
import NarrativeControls from './NarrativeControls'
import RunProgress from './RunProgress'
import NarrativeOptions from './NarrativeOptions'
import NarrativeHistoryOptions from './NarrativeHistoryOptions'
import NarrativeContextInspector from './NarrativeContextInspector'
import {readChatHistoricalOptionsPlanV1, type ChatHistoricalOptionsPlanV1} from '../../lib/character-interaction/narrative-options-history'
import {MessageEditPreview, PendingMessageEdit} from './NarrativeMessageEdit'
import {readChatMessageContinuationPlanV1, readChatMessageEditPlanV1, type ChatMessageEditPlanV1} from '../../lib/character-interaction/narrative-edit'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { resolveRequestConfig } from '../../lib/ai/client'
import type { Project, WorkspaceScope } from '../../lib/types'
import { useAIConfigStore } from '../../stores/ai-config'
import { useCharacterInteractionPlayerStore } from '../../stores/character-interaction-player'
import {useChatComposerDraft} from './useChatComposerDraft'
import {useChatSessionNavigation} from './useChatSessionNavigation'
import {CHAT_COMPOSER_MAX_CHARACTERS, ChatComposerConflictError} from '../../lib/character-interaction/composer-draft-contract'
import {chatNextActionLimitV1} from '../../lib/character-interaction/narrative-pacing'

export default function CharacterInteractionPanel(props: {
  project: Project
  worldGroupId: number | null
  workspaceScope?: WorkspaceScope
  view?: "chat" | "memory" | "history"
  onSessionSelected?: (id:number|null)=>void
  initialSessionId?: number | null
}) {
  const { lang } = useTranslation()
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const store = useCharacterInteractionPlayerStore()
  const { config } = useAIConfigStore()
  const composer = useChatComposerDraft(props.workspaceScope, store.selectedSessionId)
  const [sessionsOpen, setSessionsOpen] = useState(false)
  const [mediaOpen, setMediaOpen] = useState(false)
  const mediaPanelId = useId()
  const messageList = useRef<HTMLDivElement>(null)
  const playerRoot = useRef<HTMLDivElement>(null)
  const voicePanel = useRef<Omit<MountedChatVoice, 'target'> | undefined>(undefined)
  const readingSession = useRef<number | null>(null)
  const followsLatest = useRef(true)
  const [unseenMessages, setUnseenMessages] = useState(false)
  const message = composer.text
  const [checkpointName, setCheckpointName] = useState('')
  const [branchTitle, setBranchTitle] = useState('')
  const [localError, setLocalError] = useProjectMessageState('')
  const [participantKey, setParticipantKey] = useState('')
  const [pacingChoice, setPacingChoice] = useState<{sessionId: number; limit: number} | null>(null)
  const [schedulingMode, setSchedulingMode] = useState<ChatSchedulingModeV1>('manual')
  const [editPlan, setEditPlan] = useState<ChatMessageEditPlanV1 | null>(null)
  const [retrievalPlan, setRetrievalPlan] = useState<ChatMessageRetrievalPlanV1 | null>(null)
  const [historyPlan, setHistoryPlan] = useState<ChatHistoricalOptionsPlanV1 | null>(null)
  useEffect(() => { setSessionsOpen(false); setParticipantKey(''); setPacingChoice(null); setSchedulingMode('manual'); setEditPlan(null); setRetrievalPlan(null); setHistoryPlan(null) }, [store.selectedSessionId])

  useChatSessionNavigation(props, store)

  const selected = store.sessions.find(item => item.id === store.selectedSessionId) ?? null
  useEffect(() => {setMediaOpen(false)}, [selected?.id])
  const interaction = store.runtimeState.interaction
  const scene = interaction?.activeScene ?? null
  const media = useChatMedia({scope: props.workspaceScope, session: selected, interaction: interaction ?? null, busy: store.busy, enabled: !store.loading && props.view !== 'memory' && props.view !== 'history'})
  const visibleMessages = useMemo(() => interaction ? projectChatPlayerMessages(interaction) : [], [interaction])
  const lastVisibleSequence = visibleMessages[visibleMessages.length - 1]?.eventSequence
  const jumpToLatest = () => {
    if (messageList.current) messageList.current.scrollTop = messageList.current.scrollHeight
    followsLatest.current = true
    setUnseenMessages(false)
  }
  useEffect(() => {
    if (!messageList.current) return
    if (readingSession.current !== store.selectedSessionId || followsLatest.current) jumpToLatest()
    else setUnseenMessages(true)
    readingSession.current = store.selectedSessionId
  }, [store.selectedSessionId, lastVisibleSequence])
  const story = interaction?.chatNarrative
  const actionLimit = pacingChoice?.sessionId === store.selectedSessionId
    ? Math.min(story?.permissions.maxActionsPerTrigger ?? 1, pacingChoice.limit)
    : chatNextActionLimitV1(story?.permissions, story?.triggers)
  const setActionLimit = (limit: number) => {
    if (store.selectedSessionId != null) setPacingChoice({sessionId: store.selectedSessionId, limit})
  }
  const conversationActors = (scene?.activeParticipantKeys ?? []).filter(key => composer.audienceKeys == null || composer.audienceKeys.includes(key))
  const audienceUnavailable = !conversationActors.length || !!composer.audienceKeys?.some(key => !scene?.activeParticipantKeys.includes(key))
  const narrativeActor = conversationActors.length === 1 ? conversationActors[0] : conversationActors.includes(participantKey) ? participantKey : ''
  const resolved = resolveRequestConfig(config, { category: story ? 'runtime.character.chat-narrative-action' : 'runtime.character.interaction-reply' })
  const aiReady = isAIConfigReady(resolved.config)
  const situationConfig = resolveRequestConfig(config, {category: 'runtime.character.chat-situation-construction'}).config
  const situationReady = isAIConfigReady(situationConfig)
  const optionsConfig = resolveRequestConfig(config, {category: 'runtime.character.chat-narrative-options'}).config
  const optionsReady = isAIConfigReady(optionsConfig)
  const memoryConfig = resolveRequestConfig(config, {category: 'runtime.character.interaction-memory-curator'}).config
  const reviewConfig = (id: number) => store.pendingMemoryReviewRunIds.includes(id) ? memoryConfig : store.narrativeOptionRunIds.includes(id) ? optionsConfig : store.pendingActionReviewRunIds.includes(id) ? resolved.config : situationConfig
  const generationActive = store.generatingRunId != null
  const [boundProject, boundWorld, boundWork] = [props.workspaceScope?.projectId, props.workspaceScope?.worldId, props.workspaceScope?.workId]
  const selectedId = selected?.id
  const sourceHash = selected?.runtimeSourceHash
  const voiceEnabled = !!selected && boundProject != null && selected.projectId === boundProject && selected.workId === boundWork
    && selected.worldId === boundWorld && !store.loading && props.view !== 'memory' && props.view !== 'history'
  const canAddTranscript = Boolean(scene) && !audienceUnavailable && !composer.loading && !composer.sending && !composer.reviewedWrite && !composer.error
  const appendTranscript = (text: string, transcript: string) => {
    const combined = text ? `${text}\n${transcript}` : transcript
    return combined.length <= CHAT_COMPOSER_MAX_CHARACTERS ? combined : undefined
  }
  const voice = useChatVoice({
    ownerKey: JSON.stringify({scope: props.workspaceScope, sessionId: selected?.id, sourceHash: selected?.runtimeSourceHash, audience: composer.audienceKeys ?? null,
      sceneId: scene?.sceneId, location: scene?.location, participants: scene?.activeParticipantKeys}),
    voiceScopeKey: selected?.runtimeSourceHash ?? '', playerKey: interaction?.playerKey ?? 'player', messages: visibleMessages,
    enabled: voiceEnabled,
    busy: store.busy || composer.loading || composer.sending,
    onConfirmTranscript: text => {
      if (!canAddTranscript) return false
      const combined = appendTranscript(message, text)
      if (combined === undefined) return false
      composer.change(combined)
      return true
    },
  })
  useLayoutEffect(() => {
    voicePanel.current = voiceEnabled ? {
      controls: () => voice.native,
      runtimeSequence: () => store.runtimeState.lastSequence,
      readDraft: () => canAddTranscript ? composer.inspectReviewedDraft() : undefined,
      async confirmDraft(text, expectedRevision, host) {
        const base = canAddTranscript ? composer.inspectReviewedDraft() : undefined
        if (!base || base.revision !== expectedRevision || voice.native.capture()?.transcript !== text) throw new ChatComposerConflictError(null)
        const combined = appendTranscript(base.text, text)
        if (combined === undefined) throw new SfProjectCopyError('/source_d601f8ba781e6001efb885fc', '转写加入后超过输入框的文字上限。')
        const saved = await composer.saveReviewedDraft(combined, expectedRevision, host)
        voice.native.discard(text)
        return saved
      },
    } : undefined
  })
  useLayoutEffect(() => {
    if (selectedId == null || !sourceHash || boundProject == null || boundWorld == null || boundWork == null) return
    return registerMountedChatVoice({
      target: {scope: {projectId: boundProject, worldId: boundWorld, workId: boundWork}, sessionId: selectedId, runtimeSourceHash: sourceHash},
      controls() {
        const root = playerRoot.current
        return root && !document.hidden && root.getClientRects().length && getComputedStyle(root).visibility === 'visible'
          ? voicePanel.current?.controls() : undefined
      },
      runtimeSequence: () => voicePanel.current?.runtimeSequence(),
      readDraft: () => voicePanel.current?.readDraft(),
      async confirmDraft(text, expectedRevision, host) {
        if (!voicePanel.current) throw new ChatComposerConflictError(null)
        return voicePanel.current.confirmDraft(text, expectedRevision, host)
      },
    })
  }, [boundProject, boundWorld, boundWork, selectedId, sourceHash])
  const error = localError || projectUiMessageText(store.error, lang)

  const run = async (action: () => Promise<void>) => {
    setLocalError('')
    try { await action() } catch (reason) { setLocalError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason))) }
  }

  const send = async () => {
    const text = message.trim()
    if (!text || !scene) return
    if (story && audienceUnavailable) throw new SfProjectCopyError("/source_5647b432a5e68bef1a0563bf", '请等待收件人回归，或明确更换对话范围。')
    const interrupting = !!story && generationActive
    if (story && aiReady && !interrupting && schedulingMode === 'manual' && !narrativeActor) throw new SfProjectCopyError("/source_03fabafa297a23e71f526810", '请选择本轮行动的角色。')
    voice.stop()
    const draft = await composer.prepareSend()
    let sequence: number
    try {sequence = await store.sendPlayerMessage(draft.binding.text.trim(), draft.binding.audienceKeys, draft)}
    catch (cause) {if (!draft.onFailed(cause)) throw cause; return}
    finally {draft.finish()}
    if (interrupting) return
    if (!aiReady) return
    if (useCharacterInteractionPlayerStore.getState().busy) return
    await store.generateReplies({ aiConfig: resolved.config, replyToSequence: sequence, preferredParticipantKey: story ? narrativeActor : undefined, actionLimit: story ? actionLimit : undefined, schedulingMode: story ? schedulingMode : undefined, audienceKeys: draft.binding.audienceKeys })
  }

  if (!props.workspaceScope) {
    return <div className="product-runtime-empty"><ShieldCheck className="h-8 w-8" /><h2><SfProjectMessage id="/source_6114c88fc1072e67a1932e84" /></h2><p><SfProjectMessage id="/source_b01afc916174b1be1bb1e37b" /></p></div>
  }

  return <div ref={playerRoot} data-view={props.view ?? "all"} className="chat-player flex min-w-0 flex-col bg-bg-base">
    {props.view !== 'memory' && <div className="chat-session-picker border-b border-border bg-bg-surface">
      {selected && props.view !== 'history' && <button type="button" aria-expanded={sessionsOpen} aria-controls="chat-session-list" onClick={() => setSessionsOpen(open => !open)} className="w-full px-4 py-3 text-left text-sm"><SfProjectMessage id="/source_ed55faf80970da90e6eac1c9" params={{p0: (<span aria-hidden="true">{sessionsOpen ? '−' : '+'}</span>)}} /></button>}
      {(!selected || sessionsOpen || props.view === 'history') && <aside id="chat-session-list" className="w-full p-4">
      <div className="mb-3 flex items-center gap-2"><MessageCircle className="h-4 w-4 text-accent" /><strong className="text-sm"><SfProjectMessage id="/source_54f0491b14c6ecb9b82c4c2b" /></strong></div>
      <p className="mb-4 text-xs leading-relaxed text-text-muted"><SfProjectMessage id="/source_f7f8b7fe53583ecca0ec3f91" /></p>
      <ExperiencePackages key={`${props.workspaceScope.projectId}:${props.workspaceScope.workId}`} scope={props.workspaceScope} disabled={store.busy || store.loading}
        releases={store.releases.filter(item => !item.error && item.manifest && item.release.id != null).map(item => ({id: item.release.id!, title: item.manifest!.definition.title, version: item.release.version}))}
        onInstalled={async () => {await store.load(props.workspaceScope!, props.worldGroupId, store.selectedSessionId)}}/>
      <div className="space-y-2">{store.releases.map(item => <ReleaseStartCard key={item.release.id} item={item} disabled={store.busy || store.loading} onStart={(sceneKey, participantKey) => void run(async () => {
        await store.start(item.release.id!, undefined, {sceneKey})
        const current = useCharacterInteractionPlayerStore.getState().runtimeState.interaction
        if (participantKey && current?.chatNarrative?.permissions.triggers.includes('scene-start')) {
          const actionConfig = resolveRequestConfig(config, {category: 'runtime.character.chat-narrative-action'}).config
          if (isAIConfigReady(actionConfig)) await store.advanceNarrative({kind: 'scene-start', aiConfig: actionConfig, participantKey,
            actionLimit: chatNextActionLimitV1(current.chatNarrative.permissions, current.chatNarrative.triggers)})
        }
      })} />)}</div>
      {!store.releases.length && !store.loading && <div className="rounded border border-dashed border-border p-4 text-center text-xs text-text-muted"><SfProjectMessage id="/source_d2aae2b77bc61ad3b909a7ad" /></div>}
      <div className="mb-2 mt-6 text-xs font-semibold"><SfProjectMessage id="/source_355a7b59791f5792b4e6d783" /></div>
      {selected?.productReleaseId && <ReleaseUpgrade key={`${props.workspaceScope.projectId}:${props.workspaceScope.workId}:${selected.id}`} scope={props.workspaceScope}
        sessionId={selected.id!} disabled={store.busy || store.loading}
        releases={store.releases.filter(item => !item.error && item.manifest && item.release.id != null && item.release.id !== selected.productReleaseId)
          .map(item => ({id: item.release.id!, title: item.manifest!.definition.title, version: item.release.version}))}
        rollback={(() => {const parent = store.sessions.find(item => item.id === selected.parentSessionId && item.productReleaseId !== selected.productReleaseId); return parent ? {id: parent.id!, title: parent.title} : undefined})()}
        onCopied={async id => {await store.load(props.workspaceScope!, props.worldGroupId, id)}} onRollback={async id => {await store.select(id)}}/>}
      <div className="space-y-1">{store.sessions.map(session => <div key={session.id} className={`flex rounded ${session.id === selected?.id ? 'bg-accent/10' : ''}`}><button disabled={store.busy || store.loading} className="min-w-0 flex-1 px-2 py-2 text-left text-xs" onClick={() => void store.select(session.id!)}><strong className="block truncate">{session.title}</strong>{session.productReleaseId && store.releases.some(item => item.release.id === session.productReleaseId) && <span className="block text-[10px] text-text-muted"><SfProjectMessage id="/source_6d678fed32d805bd6bee72fd" params={{p0: (store.releases.find(item => item.release.id === session.productReleaseId)!.release.version)}} /></span>}<span className="text-[9px] text-text-muted">{session.id === selected?.id ? <SfProjectMessage2 id="/source_dc7648eb2c0d03787412b867" params={{p0: (`${(store.runtimeState.lastSequence)}`)}} /> : <SfProjectMessage3 id="/source_b03a8d7e677964d3c0e28dcf" />}</span></button><button aria-label={sfProjectCopy.text("/source_9e6d9acc0f25eaaf0c07d07e")} disabled={store.busy || store.loading} className="px-2 text-text-muted hover:text-danger" onClick={() => void run(async () => { await store.remove(session.id!) })}><Trash2 className="h-3 w-3" /></button></div>)}</div>
    </aside>}</div>}

    <main className="min-w-0 flex-1 p-4 sm:p-6"><div className="mx-auto max-w-5xl space-y-4">
      {error && <div role="alert" className="rounded border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
      {!selected && <div className="product-runtime-empty"><MessageCircle className="h-8 w-8" /><h2><SfProjectMessage id="/source_228d7d4f9c7a16b03a9044fe" /></h2><p><SfProjectMessage id="/source_e0597aa3bacc8aa2b85d5313" /></p></div>}
      {selected && interaction && <>
        <header className="flex flex-wrap items-start justify-between gap-3"><div><span className="text-[10px] text-accent">{selected.productBuildId != null ? <SfProjectMessage2 id="/source_fb75079b6c4fd38a949b62ff" /> : <SfProjectMessage2 id="/source_4a7206a7baba823f1822fea4" />}</span><h1 className="mt-1 text-xl font-semibold">{selected.title}</h1><p className="mt-1 text-xs text-text-muted">{scene ? `${scene.title} · ${scene.location} · ${scene.timeLabel}` : <SfProjectMessage2 id="/source_3a39471d201f510ac4d63597" />}</p></div>{scene && <button disabled={store.busy || store.loading} onClick={() => void run(async () => { await store.finishScene(undefined, isAIConfigReady(memoryConfig) ? memoryConfig : undefined) })} className="rounded border border-border px-3 py-1.5 text-xs hover:bg-bg-hover"><SfProjectMessage id="/source_c93367e063f60e6d332dbcc6" /></button>}{scene && isAIConfigReady(memoryConfig) && <button disabled={store.busy || store.loading} onClick={() => void run(async () => {await store.finishScene(sfProjectCopy.text('/source_249bc2853b9591a5c2772aab'))})} className="rounded border border-border px-3 py-1.5 text-xs hover:bg-bg-hover"><SfProjectMessage id="/source_74bed5642b5c73c3af8970ad" /></button>}</header>

        {!scene && <section className="rounded border border-border bg-bg-surface p-4"><h2 className="mb-3 text-sm font-semibold"><SfProjectMessage id="/source_24f709bd936d06719f75a0e2" /></h2><div className="flex flex-wrap gap-2">{interaction.sceneTemplates.map(template => <button key={template.sceneKey} onClick={() => void run(async () => { await store.startScene(template.sceneKey) })} className="rounded border border-border px-3 py-2 text-xs hover:border-accent">{template.title}</button>)}</div></section>}

        {!!store.pendingNarrativeRunIds.filter(id => !store.recoverableRunIds.includes(id) && !store.pendingNarrativeReviewRunIds.includes(id) && !store.pendingNarrativeActionRunIds.includes(id) && !store.narrativeOptions.some(c => c.runId === id)).length && <section className="rounded border border-warning/30 bg-warning/5 p-4"><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_2137a95708897201eb818cfd" /></h2><p className="my-2 text-xs text-text-muted"><SfProjectMessage id="/source_78830d62203090658b014496" /></p>{store.pendingNarrativeRunIds.filter(id => !store.recoverableRunIds.includes(id) && !store.pendingNarrativeReviewRunIds.includes(id) && !store.pendingNarrativeActionRunIds.includes(id) && !store.narrativeOptions.some(c => c.runId === id)).map(id => <div key={id} className="mt-2 space-y-2">{!generationActive && store.scope && <RunProgress scope={store.scope} sessionId={selected.id!} runId={id} active={false} />}<button disabled={store.busy} onClick={() => void run(async () => { await store.cancelPendingRun(id) })} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_2d7a6d587bfb3b737bedfebd" params={{p0: (id)}} /></button></div>)}</section>}
        {store.actionRevisionRunId != null && <section className="rounded border border-warning/30 bg-warning/5 p-4" data-testid="chat-action-revision">
          <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_46a430bc9ee6420185bbba11" /></h2>
          <p className="my-2 text-xs text-text-muted"><SfProjectMessage id="/source_1dc2b5e201cc3c0b9134814c" /></p>
          <button disabled={store.busy || store.loading || !aiReady} onClick={() => void run(async () => {await store.reviseNarrativeAction(store.actionRevisionRunId!, resolved.config)})} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_0afd95afc3aa75a91ed45537" /></button>
        </section>}
        {!!store.pendingNarrativeActionRunIds.length && <section className="rounded border border-warning/30 bg-warning/5 p-4" data-testid="chat-action-resume">
          <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_4730c9b6c286c8e25b5c2027" /></h2>
          <p className="my-2 text-xs text-text-muted"><SfProjectMessage id="/source_f3c0b343f3bc8f05e643c53f" /></p>
          {store.pendingNarrativeActionRunIds.map(id => <div key={id} className="mt-2 space-y-2">
            {!generationActive && store.scope && <RunProgress scope={store.scope} sessionId={selected.id!} runId={id} active={false} />}
            <div className="flex gap-2"><button disabled={store.busy || store.loading || !aiReady} onClick={() => void run(async () => {await store.resumeNarrativeAction(id, resolved.config)})} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_5c5c3bab9bedd074c04cc10d" params={{p0: (id)}} /></button>
              <button disabled={store.busy} onClick={() => void run(async () => {await store.cancelPendingRun(id)})} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_8dd5e9509be440af760fde25" params={{p0: (id)}} /></button></div>
          </div>)}
        </section>}
        {!!store.pendingNarrativeReviewRunIds.length && <section className="rounded border border-warning/30 bg-warning/5 p-4"><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_e93cdbfb2c84e1c1b725be6d" /></h2><p className="my-2 text-xs text-text-muted"><SfProjectMessage id="/source_6b85482488df5971c8dbd4a5" /></p><div className="flex flex-wrap gap-2">{store.pendingNarrativeReviewRunIds.map(id => <div key={id} className="space-y-2">{!generationActive && store.scope && <RunProgress scope={store.scope} sessionId={selected.id!} runId={id} active={false} />}<div className="flex gap-2"><button disabled={store.busy || !isAIConfigReady(reviewConfig(id))} onClick={() => void run(async () => {await store.resumeNarrativeReview(id, reviewConfig(id))})} className="rounded border border-border px-3 py-2 text-xs">{store.pendingMemoryReviewRunIds.includes(id) ? <SfProjectMessage2 id="/source_97c2613ad6de589cffed57a0" /> : store.narrativeOptionRunIds.includes(id) ? <SfProjectMessage2 id="/source_d443900220f310c6926cd736" /> : <SfProjectMessage2 id="/source_befe42bf7e936c88389f8412" />} #{id}</button><button disabled={store.busy} onClick={() => void run(async () => {await store.cancelPendingRun(id)})} className="rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_b583912054c836fd21ab0d38" params={{p0: (id)}} /></button></div></div>)}</div></section>}
        {!!store.recoverableRunIds.filter(id => !store.pendingNarrativeReviewRunIds.includes(id)).length && <section className="rounded border border-warning/30 bg-warning/5 p-4"><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_e46f2d7c710987e76ca5b9d0" /></h2><p className="my-2 text-xs text-text-muted"><SfProjectMessage id="/source_fa7993041088bddcce082bb3" /></p><div className="flex flex-wrap gap-2">{store.recoverableRunIds.filter(id => !store.pendingNarrativeReviewRunIds.includes(id)).map(runId => <button key={runId} disabled={store.busy || store.loading} onClick={() => void run(async () => { await store.resumeRun(runId) })} className="rounded border border-border px-3 py-1.5 text-xs"><SfProjectMessage id="/source_ff4fc1f0436f3fd659e9ef06" params={{p0: (runId)}} /></button>)}</div></section>}

        {retrievalPlan && story && retrievalPlan.sessionId === selected.id && <NarrativeMessageRetrieval plan={retrievalPlan} disabled={store.busy || store.loading} onCancel={() => setRetrievalPlan(null)} onConfirm={() => void run(async () => {await store.applyMessageRetrieval(retrievalPlan); setRetrievalPlan(null)})} onEdit={() => void run(async () => {const plan = await readChatMessageEditPlanV1(store.scope!, selected.id!, retrievalPlan.messageId); if (useCharacterInteractionPlayerStore.getState().selectedSessionId === selected.id) {setEditPlan(plan); setRetrievalPlan(null); setHistoryPlan(null)}})} />}
        {editPlan && story && editPlan.sessionId === selected.id && <MessageEditPreview key={`${editPlan.messageId}:${editPlan.mode ?? 'edit'}`} plan={editPlan} disabled={store.busy || store.loading} maxCharacters={editPlan.role === 'player' ? 12000 : story.permissions.maxActionCharacters} onCancel={() => setEditPlan(null)} onConfirm={text => void run(async () => {await store.forkMessageEdit(editPlan, text); setEditPlan(null)})} />}
        {story?.pendingEdit && <PendingMessageEdit key={`${selected.id}:${story.pendingEdit.sourceMessageId}:${story.pendingEdit.requestedSequence}`} draft={story.pendingEdit} disabled={store.busy || store.loading} canApply={!store.pendingNarrativeRunIds.length && (story.pendingEdit.role === 'player' || aiReady)} maxCharacters={story.pendingEdit.role === 'player' ? 12000 : story.permissions.maxActionCharacters} onApply={text => void run(async () => {await store.applyMessageEdit(text, resolved.config)})} onCancel={() => void run(async () => {await store.cancelMessageEdit()})} />}

        {historyPlan && story && historyPlan.edit.sessionId === selected.id && <NarrativeHistoryOptions plan={historyPlan} names={Object.fromEntries([[interaction.playerKey, sfProjectCopy.text('/source_b759182aa16e08708bd19acb')], ...interaction.profiles.map(profile => [profile.participantKey, profile.name])])} disabled={store.busy || store.loading} onCancel={() => setHistoryPlan(null)} onChoose={key => void run(async () => {await store.forkHistoricalOption(historyPlan, key); setHistoryPlan(null)})} />}
        {store.narrativeOptions.map(candidate => <NarrativeOptions key={candidate.runId} candidate={candidate} disabled={store.busy || store.loading} onChoose={key => void run(async () => {await store.selectNarrativeOption(candidate.runId, key)})} onCancel={() => void run(async () => {await store.cancelPendingRun(candidate.runId)})} />)}

        {<section data-section="chat" className="rounded-lg border border-border bg-bg-surface"><div className="chat-conversation-header flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3"><div className="flex items-center gap-2 text-sm font-semibold"><MapPin className="h-4 w-4 text-accent" />{scene?.title ?? <SfProjectMessage2 id="/source_b53654e6b37c7c8f592a93c6" />}<span className="text-xs font-normal text-text-muted">· {scene?.activeParticipantKeys.map(key => interaction.profiles.find(item => item.participantKey === key)?.name ?? key).join('、')}</span></div><div className="flex items-center gap-4"><ChatMedia media={media} open={mediaOpen} panelId={mediaPanelId} onToggle={() => setMediaOpen(current => !current)} /><ChatVoiceControls voice={voice} profiles={interaction.profiles}/><details className="text-[10px] text-text-muted"><summary className="cursor-pointer"><SfProjectMessage id="/source_d7a3eee5b90316d12eae7d4f" /></summary><span><SfProjectMessage id="/source_be8a4d271d6c6a9aecaaa0fe" params={{p0: (interaction.remainingDirectorBudget), p1: (scene?.playerTurns ?? 0), p2: (scene?.maxTurns ?? '—')}} /></span></details></div></div>
          {mediaOpen && <ChatMediaGallery media={media} id={mediaPanelId} />}
          <div ref={messageList} role="region" aria-label={sfProjectCopy.text("/source_b53654e6b37c7c8f592a93c6")} tabIndex={0} onScroll={() => {const list = messageList.current; if (!list) return; followsLatest.current = list.scrollHeight - list.clientHeight - list.scrollTop < 48; if (followsLatest.current) setUnseenMessages(false)}} className="chat-message-list max-h-[31rem] space-y-3 overflow-y-auto p-4" style={media.background ? {backgroundImage: `linear-gradient(rgba(249,248,241,.88),rgba(249,248,241,.88)),url("${media.background.url}")`, backgroundSize: 'cover', backgroundPosition: 'center'} : undefined}>{visibleMessages.map(item => <div key={item.eventSequence} className={`flex ${item.role === 'player' ? 'justify-end' : 'justify-start'}`}><article className={`max-w-[84%] rounded-lg px-3 py-2 text-sm ${item.role === 'player' ? 'bg-accent/15' : 'bg-bg-base'}`}><div className="mb-1 flex items-center gap-1 text-[10px] text-text-muted">{item.role === 'player' ? <UserRound className="h-3 w-3" /> : <ChatImage image={media.avatars[item.speakerKey]} className="chat-avatar" fallback={<Bot className="h-3 w-3" />} />}{item.role === 'player' ? <SfProjectMessage2 id="/source_991e63fe292063b64ae00e6a" /> : interaction.profiles.find(profile => profile.participantKey === item.speakerKey)?.name ?? item.speakerKey}{story && item.audienceKeys && <span className="ml-1"><SfProjectMessage id="/source_8f683c8c687d1c74d8158f8c" params={{p0: (chatAudienceLabel(item.audienceKeys, interaction))}} /></span>}{story?.excludedMessageIds?.includes(item.messageId) && <span className="ml-1" data-testid="chat-message-excluded"><SfProjectMessage id="/source_4487625392926aaedc257fd7" /></span>}</div><p className="whitespace-pre-wrap">{item.text}</p>{item.role === 'character' && <button type="button" className="mt-1 text-xs text-text-muted" disabled={!voice.available && voice.speakingId !== item.messageId} onClick={() => voice.speakingId === item.messageId ? voice.stop() : voice.speak(item.messageId)}>{voice.speakingId === item.messageId ? <SfProjectMessage3 id="/source_7bc083b57d3012281a47ecc5" /> : <SfProjectMessage3 id="/source_81bf0a88930ccac8b48d249b" />}</button>}{item.inquiryReply && <p className="mt-1 text-xs text-text-muted" data-testid="chat-inquiry-reply"><SfProjectMessage id="/source_93cfab3d07d8677c7d59c51e" /></p>}{story && !item.inquiryReply && <details className="mt-2 text-xs" data-testid="chat-message-tools"><summary aria-label={sfProjectCopy2.text("/source_e0dbdbe938fb4b0c54a0d140", {p0: (`${(item.eventSequence)}`)})} className="cursor-pointer text-text-muted"><SfProjectMessage id="/source_e2c7b4cfd9e816bb0c1c9921" /></summary><div className="flex flex-wrap gap-x-3">{story && <button aria-label={sfProjectCopy2.text("/source_226c7381625debbf307f746d", {p0: (`${(item.eventSequence)}`)})} disabled={store.busy || store.loading} onClick={() => void run(async () => {const plan = await readChatMessageRetrievalPlanV1(store.scope!, selected.id!, item.messageId); if (useCharacterInteractionPlayerStore.getState().selectedSessionId === selected.id) {setRetrievalPlan(plan); setEditPlan(null); setHistoryPlan(null)}})} className="mt-2 block text-xs text-accent disabled:opacity-40">{story.excludedMessageIds?.includes(item.messageId) ? <SfProjectMessage2 id="/source_926dfea06c28b00182c8bdc0" /> : <SfProjectMessage2 id="/source_646e6d1c15438e99702cbe5e" />}</button>}{story && <button aria-label={sfProjectCopy2.text("/source_d99d099adf2a86db697f0a85", {p0: (`${(item.eventSequence)}`)})} disabled={store.busy || store.loading} onClick={() => void run(async () => {const plan = await readChatMessageEditPlanV1(store.scope!, selected.id!, item.messageId); if (useCharacterInteractionPlayerStore.getState().selectedSessionId === selected.id) {setEditPlan(plan); setRetrievalPlan(null); setHistoryPlan(null)}})} className="mt-2 block text-xs text-accent disabled:opacity-40"><SfProjectMessage id="/source_7a01249181d737b726da0d28" /></button>}{story && store.historicalOptionMessageIds.includes(item.messageId) && <button aria-label={sfProjectCopy2.text("/source_f18e586a2b8bb479026f3273", {p0: (`${(item.eventSequence)}`)})} disabled={store.busy || store.loading} onClick={() => void run(async () => {const plan = await readChatHistoricalOptionsPlanV1(store.scope!, selected.id!, item.messageId); if (useCharacterInteractionPlayerStore.getState().selectedSessionId === selected.id) {setHistoryPlan(plan); setEditPlan(null); setRetrievalPlan(null)}})} className="mt-2 block text-xs text-accent disabled:opacity-40"><SfProjectMessage id="/source_dd8b0b799883acc360412699" /></button>}{story && item.role === 'character' && item.messageId === visibleMessages[visibleMessages.length - 1]?.messageId && <button aria-label={sfProjectCopy2.text("/source_dca1ded9a82edadf64a1a1f6", {p0: (`${(item.eventSequence)}`)})} disabled={store.busy || store.loading} onClick={() => void run(async () => {const plan = await readChatMessageContinuationPlanV1(store.scope!, selected.id!, item.messageId); if (useCharacterInteractionPlayerStore.getState().selectedSessionId === selected.id) {setEditPlan(plan); setRetrievalPlan(null); setHistoryPlan(null)}})} className="mt-2 block text-xs text-accent disabled:opacity-40"><SfProjectMessage id="/source_edd3a0878b66127815efe3b2" /></button>}</div></details>}{item.role === 'player' && item.eventSequence === [...visibleMessages].reverse().find(m=>m.role==='player')?.eventSequence && (!story || !story.triggers.some(trigger => trigger.kind === 'player-response' && trigger.sourceEventSequence === item.eventSequence)) && <button disabled={!scene||!aiReady||store.busy||store.loading||generationActive||!!story?.excludedMessageIds?.includes(item.messageId)} onClick={()=>void run(async()=>{await store.generateReplies({aiConfig:resolved.config,replyToSequence:item.eventSequence,preferredParticipantKey:story?narrativeActor:undefined,actionLimit:story?actionLimit:undefined,schedulingMode:story?schedulingMode:undefined,audienceKeys:composer.audienceKeys})})} className="mt-2 text-xs text-accent disabled:opacity-40">{story ? <SfProjectMessage2 id="/source_a82ea11caa265245adc1ffb5" /> : <SfProjectMessage2 id="/source_8880c23a79955a8371dedd87" />}</button>}{item.role === 'character' && !story && <button disabled={!scene || !aiReady || store.busy || store.loading || generationActive} onClick={() => void run(async () => { await store.retryReply({ aiConfig: resolved.config, replySequence: item.eventSequence }) })} className="mt-2 flex items-center gap-1 text-[10px] text-text-muted hover:text-accent disabled:opacity-40"><SfProjectMessage id="/source_6147c9322f8bf464dd18f992" params={{p0: (<RefreshCw className="h-3 w-3" />)}} /></button>}</article></div>)}{generationActive && store.scope && <RunProgress key={`${selected.id}:${store.generatingRunId}`} scope={store.scope} sessionId={selected.id!} runId={store.generatingRunId!} active />}{!visibleMessages.length && <p className="py-8 text-center text-xs text-text-muted">{story ? <SfProjectMessage2 id="/source_f9c5617008cca024bb5f2217" /> : <SfProjectMessage2 id="/source_1784bb5f54016d0d6cb7dc0a" />}</p>}</div>
          {unseenMessages && <button onClick={jumpToLatest} className="mx-4 mb-2 rounded border border-border px-3 py-2 text-xs"><SfProjectMessage id="/source_d04f0fb42e42f540e6df2a32" /></button>}
          {!story && !!scene?.relationshipRules.length && <div className="flex flex-wrap gap-2 border-t border-border px-4 py-3">{scene.relationshipRules.map(rule => <button key={rule.ruleKey} disabled={store.busy || store.loading} title={rule.reason} onClick={() => void run(async () => { await store.applyFixedAction(rule.ruleKey) })} className="rounded border border-accent/30 bg-accent/5 px-3 py-1.5 text-xs text-accent disabled:opacity-40">{rule.playerText}</button>)}</div>}
          <div className="chat-composer border-t border-border p-3">
            {story && scene && <ConversationScope interaction={interaction} audienceKeys={composer.audienceKeys} disabled={composer.loading || composer.sending || composer.reviewedWrite || store.loading || (store.busy && !generationActive)} presenceDisabled={store.busy || store.loading || store.pendingNarrativeRunIds.length > 0 || !!story.pendingEdit} onAudienceChange={composer.changeAudience} onPresenceChange={(key, present) => void run(async () => {await store.setParticipantPresence(key, present)})} />}
            {composer.error && <div role="alert" className="mb-2 space-y-2 text-xs text-danger"><p>{composer.error}</p>
              {composer.conflict !== undefined ? <><details><summary><SfProjectMessage id="/source_0fea81afa7b52863b4f5ba39" /></summary><p className="whitespace-pre-wrap break-words">{composer.conflict?.text || <SfProjectMessage2 id="/source_5e91af1146e77351bba07921" />}</p><p><SfProjectMessage id="/source_bde54c970fa7aa833c7b3a4b" params={{p0: (chatAudienceLabel(composer.conflict?.audienceKeys, interaction))}} /></p></details>
                <button type="button" onClick={() => composer.resolve(true)}><SfProjectMessage id="/source_a2519e7fdcac54c2e80a1079" /></button><button type="button" onClick={() => composer.resolve(false)}><SfProjectMessage id="/source_c8a749a542cb9fe690d946f6" /></button></>
                : <button type="button" onClick={() => void composer.retry()}><SfProjectMessage id="/source_6ce279e137e3e74919978663" /></button>}
            </div>}
            {(composer.loading || composer.saving || (composer.saved && !!message)) && <span role="status" className="block text-[10px] text-text-muted">{composer.loading ? <SfProjectMessage3 id="/source_1408afa6400a54bca9f89ff6" /> : composer.saving ? <SfProjectMessage3 id="/source_fa424965c10d028848846d5f" /> : <SfProjectMessage2 id="/source_f7fa31b4761098d266a1e630" />}</span>}
            <textarea aria-label={sfProjectCopy.text("/source_e13988250ab9ff7e5daa3e04")} value={message} onChange={event => composer.change(event.target.value)} maxLength={CHAT_COMPOSER_MAX_CHARACTERS} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void run(send) } }} disabled={!scene || composer.loading || composer.sending || composer.reviewedWrite || store.loading || (store.busy && !(story && generationActive))} placeholder={sfProjectCopy.text("/source_8e07656ed5c1366a7e9ce75d")} rows={2} className="w-full resize-y rounded border border-border bg-bg-base px-3 py-2 text-sm disabled:opacity-50" /><div className="mt-2 flex items-center justify-between gap-2"><span className="text-[10px] text-text-muted">{story && store.busy && !generationActive ? <SfProjectMessage2 id="/source_3e8a4ccde8c760c54d2b8952" /> : aiReady ? <SfProjectMessage2 id="/source_ef8331b75b52456f391eb228" /> : <SfProjectMessage2 id="/source_253721dc05f19eb93a8b4b3b" />}</span><div className="flex gap-2">{generationActive && <button onClick={() => void store.cancelGeneration()} className="flex items-center gap-1 rounded border border-border px-3 py-1.5 text-xs"><SfProjectMessage id="/source_6ca323c058497231b4d39cc1" params={{p0: (<Square className="h-3 w-3" />)}} /></button>}<button disabled={!scene || !!story && audienceUnavailable || !message.trim() || composer.loading || composer.sending || composer.reviewedWrite || !!composer.error || store.loading || (store.busy && !(story && generationActive))} onClick={() => void run(send)} className="flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"><Send className="h-3 w-3" />{story && generationActive ? <SfProjectMessage2 id="/source_2941c2556358b2d34aaabc05" /> : aiReady ? <SfProjectMessage2 id="/source_ca7c15c7cba41ffb44b58096" /> : <SfProjectMessage2 id="/source_2fc9a433eadfcbe80ba71ac6" />}</button></div></div></div>
        </section>}

        {story && <NarrativeControls interaction={interaction} actionProvider={resolved.config.provider} runtimeSequence={store.runtimeState!.lastSequence} audienceKeys={composer.audienceKeys} turnResume={store.narrativeTurnResume} onResume={() => void run(async () => {await store.resumeNarrativeTurn({aiConfig: resolved.config, situationAiConfig: situationConfig, participantKey: store.narrativeTurnResume?.actorKey || narrativeActor})})} actionLimit={actionLimit} onActionLimitChange={setActionLimit} schedulingMode={schedulingMode} onSchedulingModeChange={setSchedulingMode} participantKey={narrativeActor} onParticipantChange={setParticipantKey} actionDisabled={!aiReady || audienceUnavailable || composer.loading || composer.saving || !!composer.error} disabled={store.busy || store.loading || store.pendingNarrativeRunIds.length > 0 || !!story.pendingEdit} onAdvance={kind => void run(async () => { await store.advanceNarrative({kind, aiConfig: resolved.config, participantKey: narrativeActor, actionLimit, schedulingMode, audienceKeys: composer.audienceKeys}) })} comparisonDisabled={!optionsReady || audienceUnavailable || composer.loading || composer.saving || !!composer.error} onCompare={kind => void run(async () => {await store.advanceNarrative({kind, compare: true, aiConfig: optionsConfig, participantKey: narrativeActor, actionLimit, schedulingMode, audienceKeys: composer.audienceKeys})})} situationDisabled={!situationReady || !aiReady || audienceUnavailable || composer.loading || composer.saving || !!composer.error} onCreateSituation={seed => void run(async () => { await store.createSituation({seed, aiConfig: situationConfig, actionAiConfig: resolved.config, participantKey: narrativeActor, actionLimit, schedulingMode, audienceKeys: composer.audienceKeys}) })} />}

        {story && store.scope && <NarrativeContextInspector key={selected.id} scope={store.scope} sessionId={selected.id!} disabled={store.busy || store.loading} sequence={store.runtimeState.lastSequence} />}

        <section data-section="memory" className="grid gap-3 lg:grid-cols-2"><RelationshipPanel key={selected.id} interaction={interaction} />
          {store.scope && <MemoryPanel key={selected.id} scope={store.scope} sessionId={selected.id!} interaction={interaction} sequence={store.runtimeState.lastSequence} disabled={store.busy || store.loading || selected.status !== 'active'} onApply={store.manageMemory} />}
          {story && <CommitmentPanel interaction={interaction} />}</section>

        {!story && store.runtimeState.narrative?.version === 2 && !store.runtimeState.narrative.completed && <section className="rounded border border-border bg-bg-surface p-4"><h2 className="mb-3 text-sm font-semibold"><SfProjectMessage id="/source_00913f13f20d1904986adfd9" /></h2><div className="flex flex-wrap gap-2">{(store.runtimeState.narrative.choices ?? []).filter(choice => store.runtimeState.narrative?.visibleChoiceKeys?.includes(choice.choiceKey)).map(choice => <button key={choice.choiceKey} disabled={!store.runtimeState.narrative?.availableChoiceKeys?.includes(choice.choiceKey) || store.busy} onClick={() => void run(async () => { await store.chooseNarrative(choice.choiceKey) })} className="rounded border border-border px-3 py-2 text-xs disabled:opacity-40">{choice.text}</button>)}</div></section>}

        <section data-section="history" className="grid gap-3 md:grid-cols-2"><p className="text-xs text-text-muted md:col-span-2"><SfProjectMessage id="/source_dac9dd08ec1f0cbc096fb29c" params={{p0: (selected.id), p1: (selected.parentSessionId ? getSfHelperCopy().text("/source_738579d741fcc1331a17a136",{p0:(`${(selected.parentSessionId)}`)}) : getSfHelperCopy().text("/source_65817ea354c97d01dd7a6267")), p2: (selected.productReleaseId ? getSfHelperCopy().text("/source_a529ecb0d9962cba2ec68100",{p0:(`${(selected.productReleaseId)}`)}) : getSfHelperCopy().text("/source_9b96e4b829a4e9232117eaa6",{p0:(`${(selected.productBuildId)}`)})), p3: (new Date(selected.updatedAt).toLocaleString(lang))}} /></p><div className="rounded border border-border bg-bg-surface p-4"><div className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_bb9c8647b070eba8d2a1591b" params={{p0: (<Save className="h-4 w-4 text-accent" />)}} /></div><div className="flex gap-2"><input disabled={store.busy || store.loading} value={checkpointName} onChange={event => setCheckpointName(event.target.value)} placeholder={sfProjectCopy.text("/source_a9ba27e74ab5a0b7374806b4")} className="min-w-0 flex-1 rounded border border-border bg-bg-base px-2 py-1.5 text-xs" /><button disabled={store.busy || store.loading || !checkpointName.trim()} onClick={() => void run(async () => { await store.saveCheckpoint(checkpointName); setCheckpointName('') })} className="rounded border border-border px-3 text-xs"><SfProjectMessage3 id="/source_ea7a13a92d8a6e484225ca53" /></button></div><div className="mt-2 space-y-1">{store.checkpoints.map(item => <button key={item.id} disabled={store.busy || store.loading} onClick={() => void run(async () => { await store.forkCheckpoint(item.id!) })} className="block w-full rounded bg-bg-base px-2 py-1 text-left text-[10px] text-text-muted"><SfProjectMessage id="/source_9752f114e8974e669d6b04f9" params={{p0: (item.name), p1: (item.throughSequence)}} /></button>)}</div></div><div className="rounded border border-border bg-bg-surface p-4"><div className="mb-3 flex items-center gap-2 text-sm font-semibold"><SfProjectMessage id="/source_24f2328c769be74ccedb0e33" params={{p0: (<GitBranch className="h-4 w-4 text-accent" />)}} /></div><div className="flex gap-2"><input disabled={store.busy || store.loading} value={branchTitle} onChange={event => setBranchTitle(event.target.value)} placeholder={sfProjectCopy3.text("/source_3145419fc75893a392a6e592")} className="min-w-0 flex-1 rounded border border-border bg-bg-base px-2 py-1.5 text-xs" /><button disabled={store.busy || store.loading || !branchTitle.trim()} onClick={() => void run(async () => { await store.forkCurrent(branchTitle); setBranchTitle('') })} className="rounded border border-border px-3 text-xs"><SfProjectMessage id="/source_3b1a92e606d864c7c6a053e8" /></button></div></div></section>

      </>}
    </div></main>
  </div>
}
