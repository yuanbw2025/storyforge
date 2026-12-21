import { actionReceiptText } from '../../i18n/ttrpg-intent-receipt'
import { getLang } from '../../i18n'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import {ProjectCopyText as SfMappedCopyText, type ProjectCopyFragment as SfMappedCopyFragment} from "../../i18n/project-copy-value"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {projectUiMessageParameter as nativeSfFeedbackParameter} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useTtrpgOpenPreviewEnabledV1 } from '../../lib/ttrpg/open-preview-preferences'
import TtrpgOpenPlayTable, { type TtrpgPlayTablePropsV1 } from './TtrpgOpenPlayTable'
import { ttrpgCampaignNavigationV1 } from '../../lib/ttrpg/campaign-navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, Compass, Dices, Flag, LockKeyhole, Pause, Play, Save, Send, Sparkles, Users, X } from 'lucide-react'
import type { TtrpgSessionParticipantRecordV2 } from '../../lib/types'
import { useAIConfigStore } from '../../stores/ai-config'
import { loadTtrpgRuntimeContentV1 } from '../../lib/ttrpg/runtime-content'
import { createTtrpgViewerProjectionV1 } from '../../lib/ttrpg/viewer-projection'
import { configureTtrpgSessionParticipantV2, readTtrpgSessionParticipantsV2 } from '../../lib/ttrpg/participants'
import { changeTtrpgSafetyStatus, completeTtrpgCampaignEnding, completeTtrpgSessionZero, openTtrpgCampaignScene,
  recordTtrpgHumanResponseV2, resolveTtrpgEffectChoiceV2, readProductRuntimeStateVersion, submitTtrpgActionIntentV2 } from '../../lib/ttrpg/runtime-api'
import { runTtrpgKpCycleV1, type TtrpgKpPhaseV1 } from '../../lib/ttrpg/kp-coordinator'
import { useTtrpgMediaUrls } from './useTtrpgMediaUrls'
import { localTtrpgTablePath, useMountedTtrpgTable } from '../../lib/ttrpg/local-table-navigation'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import './ttrpg-play.css'

const phaseLabels: Record<TtrpgKpPhaseV1, SfMappedCopyFragment> = { opening: new SfMappedCopyText("/source_6fc8209988e88b32543f8e99", '灯亮了，故事即将开始'), directing: new SfMappedCopyText("/source_75052048b403049a5858f1d6", 'KP 正在回应你的行动'), narrating: new SfMappedCopyText("/source_31a9e7e9d871ec512a8d873e", '故事正在发生'), npc: new SfMappedCopyText("/source_aaf4be932ce91320e75de1ee", '场景中的人物正在行动'), companion: new SfMappedCopyText("/source_3ddacd7f1cde14241f7a5185", '你的 AI 同伴正在行动') }


export default function TtrpgPlayTable(props: TtrpgPlayTablePropsV1) {
  const openPreview = useTtrpgOpenPreviewEnabledV1()
  if (props.state.ttrpg && 'runFormat' in props.state.ttrpg && props.state.ttrpg.runFormat === 'open') return openPreview
    ? <TtrpgOpenPlayTable key={props.session.id} {...props} />
    : <section role="status"><h2><SfProjectMessage id="/source_3d1f17fb5ed44e41f6932e47" /></h2><p><SfProjectMessage id="/source_be1a8d5aa8eb53786b1edf72" /></p></section>
  return <ScriptedTtrpgPlayTable {...props} />
}
function ScriptedTtrpgPlayTable(props: TtrpgPlayTablePropsV1) {
 const sfDisplayCopy=useSfDisplayCopy()
const outcomeLabels: Record<string, string> = { automatic: sfDisplayCopy.text("/source_b7247f87c7028a40fabc065e"), success: sfDisplayCopy.text("/source_053461ce86d265729d98285c"), 'partial-success': sfDisplayCopy.text("/source_d162894ab02a4428b1aed810"), failure: sfDisplayCopy.text("/source_699a31461c99136223ccfab3"),
  'critical-success': sfDisplayCopy.text("/source_e77baa59efdd48548a77a018"), 'critical-failure': sfDisplayCopy.text("/source_9b3bc71c7bc4ce89d7d36d09"), 'hard-success': sfDisplayCopy.text("/source_3839f4e647558410772bfde9"), 'extreme-success': sfDisplayCopy.text("/source_a64be1a090d67b5365fbe8b9"), hidden: sfDisplayCopy.text("/source_d5665287002fc9d36bd525ee") }

  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(store => store.config)
  const [content, setContent] = useState<Awaited<ReturnType<typeof loadTtrpgRuntimeContentV1>> | null>(null)
  const [seats, setSeats] = useState<TtrpgSessionParticipantRecordV2[]>([])
  const [heroKey, setHeroKey] = useState('')
  const [mode, setMode] = useState<'solo' | 'local'>('solo')
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [phase, setPhase] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const [notice, setNotice] = useSfProjectMessageState('')
  const [draft, setDraft] = useState('')
  const [actionKey, setActionKey] = useState('')
  const [targetKey, setTargetKey] = useState('')
  const [privateOpen, setPrivateOpen] = useState(false)
  const [viewerConfirmed, setViewerConfirmed] = useState(false)
  const [privacyLocked, setPrivacyLocked] = useState(false)
  const [privateQuestion, setPrivateQuestion] = useState('')
  const [responseText, setResponseText] = useState('')
  const [actionAdvice, setActionAdvice] = useState<{ actorKey: string; draft: string; advice: string; suggestedActionKey: string | null } | null>(null)
  const controller = useRef<AbortController | null>(null)
  const transcriptEnd = useRef<HTMLDivElement>(null)
  const sessionId = props.session.id!
  const tableTitle = props.session.title.split(' · ')[0] || props.session.title
  const product = props.state.ttrpg!.product!
  useEffect(() => {
    let stale = false
    void loadTtrpgRuntimeContentV1({ scope: props.scope, productRuntimeSessionId: sessionId }).then(result => {
      if (!stale) setContent(result)
    }).catch(cause => { if (!stale) setError(String(cause instanceof Error ? cause.message : cause)) })
    return () => { stale = true; controller.current?.abort() }
  }, [sessionId, props.scope.projectId, props.scope.worldId, props.scope.workId, setError]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let stale = false
    void readTtrpgSessionParticipantsV2(sessionId).then(rows => {
      if (stale) return
      setSeats(rows)
      setHeroKey(current => rows.some(seat => seat.actorKey === current && seat.role === 'player' && (!product.sessionZero.completed || seat.controller === 'human'))
        ? current : rows.find(seat => seat.role === 'player' && seat.controller === 'human')?.actorKey || rows.find(seat => seat.role === 'player')?.actorKey || '')
    }).catch(cause => { if (!stale) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { stale = true }
  }, [sessionId, props.state.lastSequence, product.sessionZero.completed, setError])
  useEffect(() => { transcriptEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [props.state.lastSequence])
  const hasHumanSeat = seats.some(seat => seat.actorKey === heroKey && seat.role === 'player' && seat.controller === 'human')
  const projection = useMemo(() => !content || !heroKey ? null : createTtrpgViewerProjectionV1({
    state: props.state, campaign: content.campaign, rulePack: content.rulePack, role: product.sessionZero.completed && hasHumanSeat ? 'player' : 'spectator', actorKey: product.sessionZero.completed && hasHumanSeat ? heroKey : null,
    participantControllers: Object.fromEntries(seats.filter(seat => seat.actorKey).map(seat => [seat.actorKey!, seat.controller])),
  }), [content, props.state, heroKey, seats, product.sessionZero.completed, hasHumanSeat])
  useMountedTtrpgTable(props.scope, props.session, content && projection ? props.state.lastSequence : null)
  useBeforeUnload(Boolean(draft.trim() || privateQuestion.trim() || responseText.trim()))
  const actions = projection?.availableActions.filter(action => action.phase !== 'reaction') ?? []
  const action = actions.find(item => item.actionKey === actionKey) ?? actions[0]
  const hero = projection?.actors.find(actor => actor.actorKey === heroKey)
  const scene = projection?.scenes.find(item => item.status === 'current')
  const mediaUrls = useTtrpgMediaUrls({ scope: props.scope, sessionId, source: content?.source ?? null,
    viewerKey: seats.find(seat => seat.actorKey === heroKey)?.viewerKey ?? null, media: projection?.media ?? null })
  const portrait = (actorKey: string) => projection?.media?.slots.find(slot => slot.kind === 'character-portrait' && slot.targetRef === actorKey && mediaUrls[slot.slotKey])
  const sceneArt = projection?.media?.slots.find(slot => slot.kind === 'scene' && slot.targetRef === scene?.sceneKey && mediaUrls[slot.slotKey])
  const active = projection?.actors.find(actor => actor.actorKey === projection.turn.activeActorKey)
  const myTurn = active?.actorKey === heroKey && seats.some(seat => seat.actorKey === heroKey && seat.controller === 'human')
  const targets = !action || !projection ? [] : projection.actors.filter(actor => action.target === 'self' ? actor.actorKey === heroKey
    : actor.actorKey !== heroKey && actor.role === (action.target === 'single-ally' ? 'player' : 'npc'))
  const navigation = content ? ttrpgCampaignNavigationV1(props.state, content.campaign) : { nextScenes: [], endings: [] }
  const pendingResponse = projection?.pendingHumanResponses[0]
  const pendingChoice = projection?.pendingEffectChoices[0]
  const responseOwnerKey = product.actionHistory.flatMap(action => action.receipt?.context.observers.filter(observer =>
    observer.responsePolicy === 'prompt-human' && action.receipt!.context.reactionWindows.some(window => window.status !== 'closed'
      && window.layer === 'immediate-character' && window.humanConfirmationRequiredActorKeys.includes(observer.actorKey))
      && !product.humanResponses?.some(response => response.actionSequence === action.eventSequence && response.actorKey === observer.actorKey))
    .map(observer => observer.actorKey) ?? []).find(key => seats.some(seat => seat.actorKey === key && seat.controller === 'human'))
  const effectOwnerKey = product.effectLedger?.pendingChoices.find(choice => seats.some(seat => seat.actorKey === choice.ownerActorKey && seat.controller === 'human'))?.ownerActorKey
  const waitingKey = effectOwnerKey ?? responseOwnerKey
  const handoffActor = waitingKey && waitingKey !== heroKey ? projection?.actors.find(actor => actor.actorKey === waitingKey) : null
  const multipleHumans = seats.filter(seat => seat.role === 'player' && seat.controller === 'human').length > 1
  const recipient = waitingKey ? projection?.actors.find(actor => actor.actorKey === waitingKey)
    : active?.controller === 'human' ? active : hero
  const privacyGate = product.sessionZero.completed && (privacyLocked || (multipleHumans && (!viewerConfirmed || recipient?.actorKey !== heroKey)))
  const handoff = (actorKey: string) => {
    setHeroKey(actorKey); setPrivateOpen(false); setPrivateQuestion(''); setResponseText(''); setDraft(''); setActionAdvice(null)
    setActionKey(''); setTargetKey(''); setError(''); setNotice(''); setViewerConfirmed(true); setPrivacyLocked(false)
  }

  const ending = content?.campaign.endings.find(ending => ending.endingKey === product.ending?.endingKey)
  const envelope = async (label: string) => {
    const version = await readProductRuntimeStateVersion(sessionId)
    return { sessionId, commandId: `table.${label}.${crypto.randomUUID()}`, baseSequence: version.sequence, baseStateHash: version.stateHash }
  }
  const coordinate = async (signal: AbortSignal, stay = false) => {
    if (!config.apiKey && config.provider !== 'ollama') throw new SfProjectCopyError("/source_1f76a055545f58077de16183", '请在 API 设置中填入可用配置，再邀请 AI KP 开始主持。')
    const result = await runTtrpgKpCycleV1({ locale: getLang(), scope: props.scope, productRuntimeSessionId: sessionId, aiConfig: config, signal,
      stayInScene: stay, onPhase: phase => setPhase(phaseLabels[phase]), onChanged: props.onChanged })
    setNotice(result.status === 'budget-limit' ? new SfFeedbackText("/source_b9e3a86dd324a7c6417507a4", '这一轮 AI 回合已完成。可以继续邀请 KP 主持。')
      : result.status === 'confirmation' ? new SfFeedbackText("/source_d46a7f4bc943cecf0a3b251a", '混合主持模式有一个待确认候选，请在主持工具中审阅。')
        : result.status === 'busy' ? new SfFeedbackText("/source_a2e253d46d72f14273116b17", '另一个窗口正在主持，稍后会同步进度。') : '')
  }
  const perform = async (job: (signal: AbortSignal) => Promise<void>) => {
    if (controller.current) return
    const abort = new AbortController(); controller.current = abort
    setBusy(true); props.onBusyChange?.(true); setError(''); setNotice('')
    try { await job(abort.signal) }
    catch (cause) { if (!abort.signal.aborted) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))); else setNotice(new SfProjectCopyText("/source_43c149664934fe0498624e54", '已停止。完成的行动已经保存，可以从这里继续。')) }
    finally {
      try { await props.onChanged() }
      catch (cause) { setError(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_f2275da5e596a244bebe6162", `进度暂时无法读取：${sfFeedbackP0}`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter((cause instanceof Error ? nativeSfFeedbackParameter(cause, `${(cause.message)}`) : String(cause))))) }
      setBusy(false); props.onBusyChange?.(false); setPhase(''); controller.current = null
    }
  }
  const begin = () => perform(async signal => {
    if (!accepted || !content) return
    setViewerConfirmed(true)
    setPhase(new SfMappedCopyText("/source_1c7ff93f536b00e622ad77f5", '正在确认角色与开团约定'))
    const rows = await readTtrpgSessionParticipantsV2(sessionId)
    for (const seat of rows) {
      if (seat.role === 'spectator') continue
      await configureTtrpgSessionParticipantV2({ sessionId, seatKey: seat.seatKey, expectedRevision: seat.revision,
        commandId: `table.setup.${seat.seatKey}.${seat.revision}`, requestedByViewerKey: 'viewer.gm',
        controller: seat.role === 'gm' ? 'ai' : mode === 'local' || seat.actorKey === heroKey ? 'human' : 'ai',
        activation: seat.role === 'gm' ? 'manual' : mode === 'local' || seat.actorKey === heroKey ? 'manual' : 'initiative',
        consent: { aiIdentityDisclosed: true, aiAdviceAllowed: true },
      })
    }
    await completeTtrpgSessionZero({ ...await envelope('zero'), acceptedItemKeys: product.sessionZero.requiredItemKeys,
      selectedCharacterKeys: content.campaign.characterTemplates.filter(actor => actor.role === 'player').map(actor => actor.characterKey), completedBy: 'local-owner' })
    await props.onChanged(); await coordinate(signal)
  })
  const submit = () => perform(async signal => {
    if (!draft.trim() || !myTurn || !action) return
    const seat = seats.find(seat => seat.actorKey === heroKey)!
    setPhase(new SfMappedCopyText("/source_6f2888f5be86972e7541bed0", '正在结算你的行动'))
    await submitTtrpgActionIntentV2({ ...await envelope('action'), locale: getLang(), intentKey: `intent.${crypto.randomUUID()}`, actorKey: heroKey,
      rawInput: draft.trim(), actionKey: action.actionKey,
      targetKey: action.target === 'scene' ? null : action.target === 'self' ? heroKey : targets.find(actor => actor.actorKey === targetKey)?.actorKey ?? targets[0]?.actorKey ?? null,
      goal: draft.trim(), difficulty: action.defaultDifficulty ?? undefined, submittedBy: { role: 'player', viewerKey: seat.viewerKey } })
    setDraft(''); setActionAdvice(null); await props.onChanged(); await coordinate(signal)
  })
  const askForRuling = () => perform(async signal => {
    if (!draft.trim() || !myTurn) return
    setPhase(new SfMappedCopyText("/source_be00c96fe12a96c7ef756040", 'KP 正在解释可行的方法与规则'))
    const { generateTtrpgPrivateGuidanceV1, adoptTtrpgPrivateGuidanceV1 } = await import('../../lib/ttrpg/private-guidance')
    const generated = await generateTtrpgPrivateGuidanceV1({ locale: getLang(), scope: props.scope, productRuntimeSessionId: sessionId,
      actorKey: heroKey, objective: ((sfRequestP0) => formatProjectCopyText(getLang(), "/source_a2e845fd3cbda7824888deed", `玩家在执行前询问这段想法如何处理：${sfRequestP0}\n请区分行动意图、规则问题和场外讨论。对行动意图，只从 availableActions 建议相符的方法，解释已登记的检定和资源代价；无法表达的行动先澄清，不强行套用。规则问题仅按 ruleReference 回答，场外讨论只回应约定。不要执行行动或宣告成功，非行动问题的 suggestedActionKey 必须为 null。`, { p0: sfRequestP0 }))(`${(draft.trim())}`), aiConfig: config, signal })
    await adoptTtrpgPrivateGuidanceV1({ scope: props.scope, runId: generated.candidate.runId, actorKey: heroKey })
    setActionAdvice({ actorKey: heroKey, draft, advice: generated.candidate.payload.advice, suggestedActionKey: generated.candidate.payload.suggestedActionKey })
  })
  const move = (sceneKey: string) => perform(async signal => {
    await props.onCheckpoint(getSfHelperCopy().text("/source_12208880564179c31e9b2819", {p0: `${(scene?.title ?? getSfHelperCopy().text("/source_f7031b9aa0db417bd1e4073d"))}`}))
    await openTtrpgCampaignScene({ ...await envelope('travel'), sceneKey })
    setPrivateOpen(false); setActionAdvice(null); await props.onChanged(); await coordinate(signal)
  })
  const pause = async () => {
    controller.current?.abort()
    try { await changeTtrpgSafetyStatus({ ...await envelope('pause'), status: product.safety.status === 'paused' ? 'active' : 'paused',
      reason: product.safety.status === 'paused' ? null : getSfHelperCopy().text("/source_30a7fab97ab72121ae5712fd"), changedBy: heroKey || 'local-owner' }); await props.onChanged() }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  }
  if (!content || !projection) return <div className="sf-ttrpg-loading">{error || <SfProjectMessage2 id="/source_bc1aeb75da7e2eeda6421359" />}</div>
  const players = content.campaign.characterTemplates.filter(actor => actor.role === 'player')
  const rows = [
    ...projection.recentActions.map(action => ({ sequence: action.eventSequence, kind: 'action' as const, action })),
    ...projection.recentNarrations.map(narration => ({ sequence: narration.eventSequence, kind: 'narration' as const, narration })),
    ...projection.humanResponses.filter(response => response.kind !== 'decline').map(response => ({ sequence: response.eventSequence, kind: 'response' as const, response })),
  ].sort((left, right) => left.sequence - right.sequence)

  return <section className="sf-ttrpg" data-testid="ttrpg-play-table">
    <header className="sf-ttrpg-banner">
      <div className="sf-ttrpg-beacon" aria-hidden="true" /><span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_9c8962510b9b517337107d43" /></span>
      <h2>{tableTitle}</h2><p>{content.campaign.pitch}</p>
      <div className="sf-ttrpg-meta"><span><Dices size={14} />{content.rulePack.title}</span><span><SfProjectMessage id="/source_ca351457faf65604fec870ae" params={{p0: (<Users size={14} />), p1: (players.length)}} /></span><span><SfProjectMessage id="/source_c0e00c05267df8da527cab5c" params={{p0: (<Compass size={14} />), p1: (content.campaign.estimatedMinutes)}} /></span></div>
      {props.session.title !== tableTitle && <small className="sf-ttrpg-save-label"><SfProjectMessage id="/source_82e662f4c8ea8a45eb1c4029" params={{p0: (props.session.title)}} /></small>}
    </header>
    {!product.sessionZero.completed ? <div className="sf-ttrpg-setup">
      <span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_7151eb3cd34cba7a416c6809" /></span><h3><SfProjectMessage id="/source_83a290f69ce28a57ea79ada3" /></h3>
      <div className="sf-ttrpg-character-grid">{players.map((actor, index) => <button key={actor.characterKey} disabled={busy} className={`sf-ttrpg-character ${heroKey === actor.characterKey ? 'selected' : ''}`} onClick={() => setHeroKey(actor.characterKey)}>
        <span className="sf-ttrpg-character-number">0{index + 1}</span><strong>{actor.name}</strong><p>{actor.description}</p><span>{heroKey === actor.characterKey ? <><SfProjectMessage id="/source_1d126c6d3b1c807ce548f853" params={{p0: (<Check size={14} />)}} /></> : <SfProjectMessage2 id="/source_48712c79752e942d9725ae3d" />}</span>
      </button>)}</div>
      <div className="sf-ttrpg-modes"><button disabled={busy} className={mode === 'solo' ? 'selected' : ''} onClick={() => setMode('solo')}><Sparkles size={17} /><strong><SfProjectMessage id="/source_9b3fa058310a28445bb25b2e" /></strong><span><SfProjectMessage id="/source_5e9e45579cc50fce7b25c367" /></span></button>
        <button disabled={busy} className={mode === 'local' ? 'selected' : ''} onClick={() => setMode('local')}><Users size={17} /><strong><SfProjectMessage id="/source_fb82887681e32685d48267ac" /></strong><span><SfProjectMessage id="/source_06926f8c61d7398af33b6515" /></span></button></div>
      <div className="sf-ttrpg-agreement"><h4><SfProjectMessage id="/source_6b59656c29143b7a1e56ece2" /></h4><p>{content.campaign.sessionZero.premise}</p>
        {content.campaign.contentWarnings.length > 0 && <p><SfProjectMessage id="/source_1aa1df195a8868284030192b" params={{p0: (content.campaign.contentWarnings.join('、'))}} /></p>}
        {content.campaign.sessionZero.lines.length > 0 && <p><SfProjectMessage id="/source_e0c469aded6f08b3497f50e3" params={{p0: (content.campaign.sessionZero.lines.join('、'))}} /></p>}
        {content.campaign.sessionZero.veils.length > 0 && <p><SfProjectMessage id="/source_efb5393c53ca8df871a95e75" params={{p0: (content.campaign.sessionZero.veils.join('、'))}} /></p>}
        <ul>{content.campaign.sessionZero.consentChecklist.map(item => <li key={item}>{item}</li>)}</ul>
        <label><SfProjectMessage id="/source_c438f3bab37cd9dfdb925270" params={{p0: (<input type="checkbox" disabled={busy} checked={accepted} onChange={event => setAccepted(event.target.checked)} />)}} /></label>
      </div>
      <button className="sf-ttrpg-primary" disabled={!accepted || busy} onClick={() => void begin()}><Play size={17} />{busy ? phase : <SfProjectMessage2 id="/source_f5d20fd6dcf74b99c27c94df" />}</button>
    </div> : <>
      <div className="sf-ttrpg-toolbar"><div><span className="sf-ttrpg-dot" />{product.safety.status === 'paused' ? <SfProjectMessage4 id="/source_403697b177162c200116c36c" /> : ending ? <SfProjectMessage2 id="/source_272ca240cecb244dd7f3bb15" /> : scene?.title ?? <SfProjectMessage2 id="/source_8b06352eb84da6018435a3ba" />}</div>
        <div>{!privacyGate && <button onClick={() => setPrivacyLocked(true)}><SfProjectMessage id="/source_fe95e713f151215ae082b44b" params={{p0: (<LockKeyhole size={15} />)}} /></button>}
          <button onClick={() => void perform(async () => props.onCheckpoint(getSfHelperCopy().text("/source_d170a290a7103b06910fbb8e", {p0: `${(scene?.title ?? getSfHelperCopy().text("/source_c79e8435b942cd5f0458ba78"))}`})))} disabled={busy || privacyGate}><SfProjectMessage id="/source_236c7940546a84c48a61e829" params={{p0: (<Save size={15} />)}} /></button>
          <button onClick={() => void pause()}><Pause size={15} />{product.safety.status === 'paused' ? <SfProjectMessage3 id="/source_ac8d89b53fd73a34e0791098" /> : <SfProjectMessage4 id="/source_61bda4d3799d091b6c3d4903" />}</button></div></div>
      {privacyGate ? <div className="sf-ttrpg-privacy-gate" role="region" aria-label={sfProjectCopy.text("/source_0391590135746d746940e52c")}><LockKeyhole size={30} />
        <span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_251db6e8616c4f6d5e86fb2f" /></span><h3>{recipient ? <SfProjectMessage2 id="/source_6ebbb7dde065133a916c5bbb" params={{p0: (`${(recipient.name)}`)}} /> : <SfProjectMessage2 id="/source_04e65700290800356ffe75fd" />}</h3>
        <p><SfProjectMessage id="/source_75a6cde787f8c959c224e4de" /></p>
        {recipient && <button className="sf-ttrpg-primary" disabled={busy} onClick={() => handoff(recipient.actorKey)}><SfProjectMessage id="/source_f003a40722d89c081a7dc4c5" params={{p0: (recipient.name)}} /></button>}
      </div> : <div className="sf-ttrpg-layout"><aside className="sf-ttrpg-party">
        <span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_3a66496b74b16636c9406f6e" /></span>{projection.actors.map(actor => <div key={actor.actorKey} className={`sf-ttrpg-seat ${actor.actorKey === active?.actorKey ? 'active' : ''}`}>
          <span className="sf-ttrpg-avatar">{portrait(actor.actorKey) ? <img src={mediaUrls[portrait(actor.actorKey)!.slotKey]} alt={portrait(actor.actorKey)!.altText} /> : actor.name.slice(0, 1)}</span><div><strong>{actor.name}</strong><small>{actor.actorKey === heroKey ? <SfProjectMessage4 id="/source_b759182aa16e08708bd19acb" /> : actor.role === 'npc' ? <SfProjectMessage2 id="/source_55733447d19d88054b485ad4" /> : actor.controller === 'ai' ? <SfProjectMessage2 id="/source_4e7b5a658389d1821860cc0b" /> : <SfProjectMessage2 id="/source_3c0e873ef0c2bfbac9dfc22b" />}</small>
            {actor.resources.map(resource => <span className="sf-ttrpg-resource" key={resource.key}>{resource.name} <b>{resource.current}/{resource.maximum}</b></span>)}</div>
        </div>)}
        <div className="sf-ttrpg-goals"><span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_70f259112c2c3e33e4eccd89" /></span>{projection.quests.map(quest => <div key={quest.questKey}><strong>{quest.status === 'completed' ? '✓ ' : '○ '}{quest.title}</strong><p>{quest.objective}</p></div>)}</div>
        {hero?.privateProfile && <div className="sf-ttrpg-private"><button onClick={() => setPrivateOpen(open => !open)}><SfProjectMessage id="/source_1c37bf417f0b34bca52ad506" params={{p0: (<LockKeyhole size={15} />), p1: (<span>{privateOpen ? <SfProjectMessage3 id="/source_7f524904aed1e1dcd37a819a" /> : <SfProjectMessage2 id="/source_db8db0530432bd1596cd1ef2" />}</span>)}} /></button>
          {privateOpen && <div><strong><SfProjectMessage id="/source_48cf46180bbb6478e76a52d0" /></strong><p>{hero.privateProfile.secret}</p><strong><SfProjectMessage id="/source_91708ac180b654083a20a36e" /></strong><p>{hero.privateProfile.privateGoal}</p>
            {(product.privateGuidance ?? []).filter(item => item.actorKey === heroKey).map(item => <article key={item.eventSequence} className="sf-ttrpg-whisper"><strong><SfProjectMessage id="/source_1b8d1ced831363f7b90a8ced" params={{p0: (item.question)}} /></strong><p>{item.advice}</p></article>)}
            <label className="sf-ttrpg-input-label" htmlFor={`private-${sessionId}`}><SfProjectMessage id="/source_de4361f03db02f5bd6328e18" /></label><textarea id={`private-${sessionId}`} value={privateQuestion} maxLength={1000} onChange={event => setPrivateQuestion(event.target.value)} placeholder={sfProjectCopy.text("/source_39d3ee5559568842bba65e99")} />
            <button className="sf-ttrpg-primary" disabled={busy || !privateQuestion.trim()} onClick={() => void perform(async signal => {
              setPhase(new SfMappedCopyText("/source_4ea5da533b4d78b6feed15b9", 'KP 正在为你准备私密指引'))
              const { generateTtrpgPrivateGuidanceV1, adoptTtrpgPrivateGuidanceV1 } = await import('../../lib/ttrpg/private-guidance')
              const generated = await generateTtrpgPrivateGuidanceV1({ locale: getLang(), scope: props.scope, productRuntimeSessionId: sessionId,
                actorKey: heroKey, objective: privateQuestion.trim(), aiConfig: config, signal })
              await adoptTtrpgPrivateGuidanceV1({ scope: props.scope, runId: generated.candidate.runId, actorKey: heroKey })
              setPrivateQuestion('')
            })}><SfProjectMessage id="/source_edc69bf02c4846adaf08403c" /></button>
          </div>}</div>}
      </aside><main className="sf-ttrpg-story">
        {sceneArt && <figure className="sf-ttrpg-scene-art"><img src={mediaUrls[sceneArt.slotKey]} alt={sceneArt.altText} /></figure>}
        <article className="sf-ttrpg-scene"><span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_60912cb15e307c53f6908a44" /></span><h3>{scene?.title ?? <SfProjectMessage2 id="/source_c6673a41ca807a5c55ff0008" />}</h3><p>{scene?.description ?? content.campaign.sessionZero.premise}</p></article>
        <div className="sf-ttrpg-transcript" role="log" aria-label={sfProjectCopy.text("/source_92b83e365aef5b0b8864a1f8")}>
          {rows.map(row => row.kind === 'action' ? <article key={row.sequence} className={`sf-ttrpg-action ${row.action.actorKey === heroKey ? 'own' : ''}`}>
            <div><strong>{projection.actors.find(actor => actor.actorKey === row.action.actorKey)?.name ?? <SfProjectMessage4 id="/source_652dfd4991d7042808ccbb66" />}</strong><span>{row.action.actionName}</span></div>
            {row.action.receipt?.declaredIntent && <p>{row.action.receipt.declaredIntent.rawInput}</p>}
            <details><summary><Dices size={14} />{outcomeLabels[row.action.outcome] ?? row.action.outcome}{row.action.total != null && <span>{row.action.total}{row.action.difficulty == null ? '' : ` / ${row.action.difficulty}`}</span>}</summary>
              <p>{actionReceiptText(getLang(), row.action)?.mechanicalSummary}</p>{row.action.dice.length > 0 && <p><SfProjectMessage id="/source_9c1a5547b10eede4b2068b4c" params={{p0: (row.action.dice.join(' + ')), p1: (row.action.modifier)}} /></p>}</details>
          </article> : row.kind === 'response' ? <article key={row.sequence} className="sf-ttrpg-action"><strong>{projection.actors.find(actor => actor.actorKey === row.response.actorKey)?.name ?? <SfProjectMessage4 id="/source_652dfd4991d7042808ccbb66" />}{row.response.audience === 'gm-only' ? <SfProjectMessage2 id="/source_9908321eb6b81f298c62025a" /> : ''}</strong><p>{row.response.text}</p></article> : <article key={row.sequence} className="sf-ttrpg-kp"><span className="sf-ttrpg-kp-label"><SfProjectMessage id="/source_134c72aa1733fdca5995725e" params={{p0: (<Sparkles size={14} />)}} /></span><p>{row.narration.text}</p></article>)}
          {ending && <article className="sf-ttrpg-ending"><Flag size={26} /><span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_561b1258a48b65d492229177" /></span><h3>{ending.title}</h3><p>{ending.epilogue}</p><small><SfProjectMessage id="/source_c809834c7b905a8d0df0bd0e" /></small></article>}
          <div ref={transcriptEnd} />
        </div>
        {!ending && product.safety.status === 'active' && <div className="sf-ttrpg-composer">
          {(navigation.nextScenes.length > 0 || navigation.endings.length > 0) && !pendingResponse && !pendingChoice && <div className="sf-ttrpg-routes"><span><SfProjectMessage id="/source_596f59d34245114d837c1e75" /></span>
            {navigation.nextScenes.map(next => <button disabled={busy} key={next.sceneKey} onClick={() => void move(next.sceneKey)}>{next.title}<ArrowRight size={14} /></button>)}
            {navigation.endings.map(next => <button disabled={busy} key={next.endingKey} onClick={() => void perform(async () => {
              await props.onCheckpoint(getSfHelperCopy().text("/source_5777b722dc1009e9fd15a675")); await completeTtrpgCampaignEnding({ ...await envelope('ending'), endingKey: next.endingKey, completedBy: heroKey })
            })}>{next.title}<Flag size={14} /></button>)}</div>}
          {handoffActor ? <div className="sf-ttrpg-handoff"><Users size={20} /><p><SfProjectMessage id="/source_caf0fa0540ac193a79425d60" params={{p0: (handoffActor.name)}} /></p><button className="sf-ttrpg-primary" disabled={busy} onClick={() => handoff(handoffActor.actorKey)}><SfProjectMessage id="/source_b77cc9457f30899be47959b3" params={{p0: (handoffActor.name)}} /></button></div> : pendingChoice ? <div className="sf-ttrpg-reaction"><h4><SfProjectMessage id="/source_66ca236bd9530c8399f4e74b" /></h4><p>{pendingChoice.reason}</p>{pendingChoice.options.map(option => <button disabled={busy} key={option.effectKey} onClick={() => void perform(async signal => {
            await resolveTtrpgEffectChoiceV2({ ...await envelope('consequence'), choiceKey: pendingChoice.choiceKey, selectedEffectKey: option.effectKey, requestedBy: { role: 'player', actorKey: heroKey } })
            await props.onChanged(); await coordinate(signal)
          })}>{option.detail}</button>)}</div> : pendingResponse ? <div className="sf-ttrpg-reaction"><h4><SfProjectMessage id="/source_d4e74409d054a4bcfe9c5777" /></h4>
            <textarea aria-label={sfProjectCopy.text("/source_b7c6339571f87463703dd49e")} value={responseText} maxLength={2000} disabled={busy} onChange={event => setResponseText(event.target.value)} placeholder={sfProjectCopy.text("/source_b56aee0fe0271fe6f3b4bbd4")} />
            {(['speak', 'decline'] as const).map(kind => <button disabled={busy || (kind === 'speak' && !responseText.trim())} key={kind} onClick={() => void perform(async signal => {
              await recordTtrpgHumanResponseV2({ ...await envelope('response'), ...pendingResponse, kind, text: responseText.trim(), audience: 'party', viewerKey: seats.find(seat => seat.actorKey === heroKey)!.viewerKey })
              setResponseText(''); await props.onChanged(); await coordinate(signal)
            })}>{kind === 'speak' ? <SfProjectMessage2 id="/source_2fae08487989d35a3f7b7414" /> : <SfProjectMessage2 id="/source_b36b3c7aefe9225cfdb92095" />}</button>)}</div> :
          myTurn ? <><label className="sf-ttrpg-input-label" htmlFor={`intent-${sessionId}`}><SfProjectMessage id="/source_30847db390fd7cf45f13314c" params={{p0: (hero?.name)}} /></label>
            <textarea id={`intent-${sessionId}`} value={draft} onChange={event => setDraft(event.target.value)} maxLength={2000} disabled={busy}
              placeholder={sfProjectCopy.text("/source_03f1048712d2da852daeb951")} onKeyDown={event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void submit() } }} />
            {actionAdvice?.actorKey === heroKey && actionAdvice.draft === draft && <aside className="sf-ttrpg-ruling" aria-label={sfProjectCopy.text("/source_1643dcad33e80407d722eb21")}><strong><SfProjectMessage id="/source_6cf3625526c60505101004e2" params={{p0: (<LockKeyhole size={14} />)}} /></strong><p>{actionAdvice.advice}</p>
              {actions.some(item => item.actionKey === actionAdvice.suggestedActionKey) && <button disabled={busy} onClick={() => { setActionKey(actionAdvice.suggestedActionKey!); setTargetKey('') }}><SfProjectMessage id="/source_2fae7ef3a10ba986a368b7e8" /></button>}
              <small><SfProjectMessage id="/source_86a3d51bf22014d0d9681c05" /></small></aside>}
            <div className="sf-ttrpg-compose-actions"><select aria-label={sfProjectCopy.text("/source_f2c5644f6ad84983237614c6")} value={action?.actionKey ?? ''} onChange={event => { setActionKey(event.target.value); setTargetKey('') }} disabled={busy}>
              {actions.map(action => <option key={action.actionKey} value={action.actionKey}>{action.name}</option>)}</select>
              {action && ['single-ally', 'single-enemy'].includes(action.target) && <select aria-label={sfProjectCopy.text("/source_3833eba0091a8d5b08d8443e")} value={targets.find(actor => actor.actorKey === targetKey)?.actorKey ?? targets[0]?.actorKey ?? ''} onChange={event => setTargetKey(event.target.value)} disabled={busy}>
                {targets.map(actor => <option key={actor.actorKey} value={actor.actorKey}>{actor.name}</option>)}</select>}
              <button disabled={busy || !draft.trim()} onClick={() => void askForRuling()}><SfProjectMessage id="/source_7d6208c5955049461f527452" params={{p0: (<Sparkles size={15} />)}} /></button>
              <button className="sf-ttrpg-primary" disabled={busy || !draft.trim() || !action} onClick={() => void submit()}><SfProjectMessage id="/source_467aacdda722e058379196b9" params={{p0: (<Send size={15} />)}} /></button></div>
            {action && <p className="sf-ttrpg-action-summary">{action.description}{action.costAmount > 0 && <SfProjectMessage2 id="/source_f4686e2f64f43132176ae9c9" params={{p0: (`${(action.costAmount)}`), p1: (`${(action.costResourceName ?? getSfHelperCopy().text("/source_daa6d02a55bc3de909f27179"))}`)}} />}{action.defaultDifficulty != null && <SfProjectMessage2 id="/source_b4a15f0bde6e3ec56b574ce2" params={{p0: (`${(action.defaultDifficulty)}`)}} />}</p>}
          </> : active?.controller === 'human' ? <div className="sf-ttrpg-handoff"><Users size={20} /><p><SfProjectMessage id="/source_4f3d89dbd05af6a9e0395670" params={{p0: (active.name)}} /></p>
            <button className="sf-ttrpg-primary" disabled={busy} onClick={() => handoff(active.actorKey)}><SfProjectMessage id="/source_b77cc9457f30899be47959b3" params={{p0: (active.name)}} /></button></div>
            : <button className="sf-ttrpg-primary" disabled={busy} onClick={() => void perform(signal => coordinate(signal, true))}><Play size={15} />{busy ? phase : <SfProjectMessage2 id="/source_23a14b550e1615addfba3de9" />}</button>}
        </div>}
      </main><aside className="sf-ttrpg-notebook"><span className="sf-ttrpg-eyebrow"><SfProjectMessage id="/source_63d1e62446d1cb29aa46d42a" params={{p0: (<BookOpen size={14} />)}} /></span>
        {projection.visibleClues.length === 0 ? <p className="sf-ttrpg-empty"><SfProjectMessage id="/source_ee1645ad5c2574e1b26a0318" /></p> : projection.visibleClues.map(clue => <article key={clue.clueKey}>
          <small>{clue.visibility === 'private' ? <SfProjectMessage2 id="/source_f82df2e0e43e984a63eb404f" /> : <SfProjectMessage2 id="/source_247d477945c53ac680f50292" />}</small><h4>{clue.title}</h4><p>{clue.description}</p></article>)}
        {projection.visibleHandouts.map(handout => <details key={handout.handoutKey}><summary>{handout.title}</summary><p>{handout.body}</p>
          {projection.media?.slots.filter(slot => slot.kind === 'handout' && slot.targetRef === handout.handoutKey && mediaUrls[slot.slotKey]).map(slot => <img className="sf-ttrpg-handout-art" key={slot.slotKey} src={mediaUrls[slot.slotKey]} alt={slot.altText} loading="lazy" />)}</details>)}
        <details className="sf-ttrpg-rules"><summary><SfProjectMessage id="/source_1c1ead382993398e9967417d" /></summary>{projection.ruleReference.map(rule => <div key={rule.key}><strong>{rule.title}</strong><p>{rule.body}</p></div>)}</details>
      </aside></div>}
    </>}
    {busy && <div className="sf-ttrpg-progress" role="status"><span className="sf-ttrpg-spinner" />{phase || <SfProjectMessage3 id="/source_c83727cc0cca66363484da53" />}<button onClick={() => controller.current?.abort()} aria-label={sfProjectCopy.text("/source_b8d57d308307be0e482c7a95")}><X size={16} /></button></div>}
    {notice && !privacyGate && <p className="sf-ttrpg-notice" role="status">{notice}</p>}
    {error && !privacyGate && <div className="sf-ttrpg-error" role="alert"><strong><SfProjectMessage id="/source_3eafe10ff3f5a7c902cd74d9" /></strong><p>{error}</p><span><SfProjectMessage id="/source_870b62903984eb4ae53d2f14" /></span><a href={`${import.meta.env.BASE_URL}settings?returnTo=${encodeURIComponent(localTtrpgTablePath(sessionId))}`}><SfProjectMessage id="/source_ebf3a62038fdcabc85eb68dc" /></a>{product.sessionZero.completed && product.safety.status === 'active' && <button disabled={busy} onClick={() => void perform(signal => coordinate(signal))}><SfProjectMessage id="/source_76a5390c289f794b7a4d5435" /></button>}</div>}
  </section>
}
