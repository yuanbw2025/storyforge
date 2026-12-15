import { tableDisplay } from '../../i18n/ttrpg-table-view'
import { creativeIssueText } from '../../i18n/creative-issues'
import {ProjectCopyText as SfMappedCopyText, type ProjectCopyFragment as SfMappedCopyFragment} from "../../i18n/project-copy-value"
import { useProjectCopy as useSfDisplayCopy3 } from "../../i18n/project-copy-react"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {projectUiMessageParameter as nativeSfFeedbackParameter} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { displayTtrpgOpenContextInspectionV1 } from '../../lib/ttrpg/open-context-inspection'
import { productProductionText } from '../../i18n/product-production'
import { useTranslation } from '../../i18n'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import TtrpgOpenContinuationPanel from './TtrpgOpenContinuationPanel'
import TtrpgOpenStageOpeningPanel from './TtrpgOpenStageOpeningPanel'
import TtrpgOpenSituationPanel from './TtrpgOpenSituationPanel'
import TtrpgOpenPublicSituationPanel from './TtrpgOpenPublicSituationPanel'
import TtrpgOpenCommonOraclePanel from './TtrpgOpenCommonOraclePanel'
import TtrpgOpenConsultationPanel from './TtrpgOpenConsultationPanel'
import TtrpgOpenAudioPanel from './TtrpgOpenAudioPanel'
import TtrpgNarrationListeningSettings from './TtrpgNarrationListeningSettings'
import TtrpgOpenIdentityKnowledgePanel from './TtrpgOpenIdentityKnowledgePanel'
import TtrpgOpenEntityPanel from './TtrpgOpenEntityPanel'
import TtrpgOpenBriefPanel from './TtrpgOpenBriefPanel'
import TtrpgOpenWorldPatchPanel from './TtrpgOpenWorldPatchPanel'
import TtrpgOpenHistoricalResponses from './TtrpgOpenHistoricalResponses'
import TtrpgOpenMemoryPanel from './TtrpgOpenMemoryPanel'
import { readTtrpgOpenTableContextTraceV1, type TtrpgOpenTableContextTraceV1 } from '../../lib/ttrpg/open-table-service'
import { delegateTtrpgOpenTableHostingV1, resumeTtrpgOpenTableHostingV1, stopTtrpgOpenTableHostingV1 } from '../../lib/ttrpg/open-table-service'
import TtrpgOpenTableConversation from './TtrpgOpenTableConversation'
import TtrpgOpenManualAction from './TtrpgOpenManualAction'
import { recoverTtrpgOpenTableResponseV1, resumeTtrpgOpenManualActionV1 } from '../../lib/ttrpg/open-table-service'
import TtrpgOpenPrivateChoicePanel from './TtrpgOpenPrivateChoicePanel'
import TtrpgOpenIntentReview from './TtrpgOpenIntentReview'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ProductRuntimeSession, ProductRuntimeState, WorkspaceScope } from '../../lib/types'
import { useAIConfigStore } from '../../stores/ai-config'
import { readTtrpgOpenTableV1, consentTtrpgOpenTableSeatV1, startTtrpgOpenTableV1, requestTtrpgOpenTableCandidateV1,
  acceptTtrpgOpenTableCandidateV1, confirmTtrpgOpenTableRiskV1, chooseTtrpgOpenTableConsequenceV1, recoverTtrpgOpenTableGatesV1, preauthorizeTtrpgOpenTableCompanionV1, resumeTtrpgOpenTableV1,
  recordTtrpgOpenTableHumanNarrationV1, repairTtrpgOpenTableHumanNarrationV1, repairTtrpgOpenTableModelNarrationV1, repairTtrpgOpenTableIntentV1, cancelTtrpgOpenTablePreparedRequestV1, finishTtrpgOpenTableWindowV1, rejectTtrpgOpenTableIntentV1, changeTtrpgOpenTableSafetyV1, type TtrpgOpenTableViewV1 } from '../../lib/ttrpg/open-table-service'
import './ttrpg-open-play.css'
import TtrpgOpenConsequencePanel from './TtrpgOpenConsequencePanel'
import TtrpgOpenHostTable from './TtrpgOpenHostTable'
import { useMountedTtrpgTable } from '../../lib/ttrpg/local-table-navigation'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { consentTtrpgOpenHostSeatV1 } from '../../lib/ttrpg/open-table-service'
import { readTtrpgOpenSettledViewV1 } from '../../lib/ttrpg/open-read-conflict'
export interface TtrpgPlayTablePropsV1 {
  session: ProductRuntimeSession; state: ProductRuntimeState; scope: WorkspaceScope
  onChanged: () => Promise<void>; onCheckpoint: (name: string) => Promise<void>; onBusyChange?: (busy: boolean) => void
}

const waits: Record<string, SfFeedbackText> = { 'awaiting-choice': new SfFeedbackText('/source_742b88b357d3bd0bacfd6e95', '请先确认本次行动的后果选项。'), 'awaiting-consequence': new SfFeedbackText('/source_605170a6fd7ba0d624177bb8', '本次后果需要主持或受影响玩家确认。'), 'awaiting-stage-consequence': new SfFeedbackText('/source_80fdcb894741416e7acc589c', '阶段后果需要相关玩家确认。'), 'awaiting-stage-closure': new SfFeedbackText('/source_a031e824e3bbd7fb40346e28', '当前阶段可以收束，请先确认阶段总结。'), 'awaiting-gate-recovery': new SfFeedbackText('/source_863447d7b21df8b39eb7f11b', '当前仍有继续冒险的条件需要修复，已完成的行动已保存。'), 'awaiting-human-response': new SfFeedbackText('/source_2c0886cd40e622c74ee09532', '正在等待真人回应。'), completed: new SfFeedbackText('/source_d2436e8893b7a24a15024643', '本次行动与主持结果已保存。') }
export default function TtrpgOpenPlayTable(props: TtrpgPlayTablePropsV1) {
 const sfDisplayCopy3=useSfDisplayCopy3()


 const sfDisplayCopy2=useSfDisplayCopy2()
const labels: Record<string, string> = { rule: sfDisplayCopy2.text("/source_3fa090cfa7a3d014a6f81e23"), time: sfDisplayCopy2.text("/source_0b4a4274c354d8b61cb1fea4"), mechanics: sfDisplayCopy2.text("/source_551b38b016712aa4ec0d195f"), effect: sfDisplayCopy2.text('/source_6612384e8d72d02cfc541920'), knowledge: sfDisplayCopy2.text("/source_93c99bf321a7594351eb9816"), pressure: sfDisplayCopy2.text("/source_4b2f82ec19fa8db0d05e0da6"), situations: sfDisplayCopy2.text("/source_698a7dcb2ccb075749eaffe0"), terminal: sfDisplayCopy2.text("/source_8dad88612d1e7d9748438e41"), gates: sfDisplayCopy2.text("/source_bff9778eb05318bdd2f63e85"), narration: sfDisplayCopy2.text("/source_089f3552014f5a8d8becb39b"), handoff: sfDisplayCopy2.text("/source_ffff432dd0cad504e609714f") }

  const { lang } = useTranslation()


  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(s => s.config), [view, setView] = useState<TtrpgOpenTableViewV1 | null>(null)
  const [selected, setSelected] = useState(''), [viewerKey, setViewerKey] = useState(''), [accepted, setAccepted] = useState(false), [aiAllowed, setAiAllowed] = useState(false)
  const [hostViewer,setHostViewer] = useState(''),[selectedHost,setSelectedHost] = useState(''),[hostAccepted,setHostAccepted] = useState(false)
  const [manualDraft, setManualDraft] = useState(''), [manualReason, setManualReason] = useState<'host-authored' | 'budget-exhausted' | 'model-unavailable' | 'replace-candidate'>('host-authored')
  const [draft, setDraft] = useState(''), [costLimit, setCostLimit] = useState('0.10'), [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('')
  const [hostingAccepted, setHostingAccepted] = useState(false), [hostingStopping, setHostingStopping] = useState(false)
  const [contextTrace, setContextTrace] = useState<TtrpgOpenTableContextTraceV1>(null)
  const inspection = contextTrace?.generation === 'p7' ? displayTtrpgOpenContextInspectionV1(contextTrace.inspection, sfProjectCopy) : null
  useMountedTtrpgTable(props.scope, props.session, hostViewer ? null : view?.sequence ?? null)
  useBeforeUnload(Boolean(draft.trim() || manualDraft.trim()))
  useEffect(() => { setContextTrace(null) }, [viewerKey, props.session.id, props.state.lastSequence])
  const hostingSignal = useRef<AbortSignal | null>(null)
  const activeViewer = useRef(''), revision = useRef(0), controller = useRef<AbortController | null>(null), live = useRef(true)
  const sessionId = props.session.id!, { projectId, worldId, workId } = props.scope
  const authorityKey = JSON.stringify([props.session.runtimeSourceHash, props.state.ttrpg && 'authorization' in props.state.ttrpg ? props.state.ttrpg.authorization : null])
  const consultationOwner = JSON.stringify([projectId, worldId, workId, sessionId, viewerKey])
  const [consultationDisclosure, setConsultationDisclosure] = useState({ owner: '', open: false })
  useEffect(() => { setConsultationDisclosure({ owner: consultationOwner, open: false }) }, [consultationOwner])
  const refresh = useCallback(async () => {
    const current = ++revision.current
    try {
      const next = await readTtrpgOpenSettledViewV1(() => readTtrpgOpenTableV1({ scope: { projectId, worldId, workId }, sessionId,
        ...(activeViewer.current ? { viewerKey: activeViewer.current } : {}) }), () => live.current && revision.current === current)
      if (next && live.current && revision.current === current) { setView(next) }
    } catch (cause) { if (live.current && revision.current === current) { setView(null);setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) } }
  }, [projectId, worldId, workId, sessionId, setError])
  // Identity/source changes clear private views before paint. A new receipt in
  // the same identity only refreshes data; it must not unmount active editors.
  useLayoutEffect(() => { live.current = true;setView(null);return () => { live.current = false;revision.current += 1;controller.current?.abort() } }, [refresh, viewerKey, authorityKey])
  useEffect(() => { void refresh() }, [refresh, viewerKey, authorityKey, props.state.lastSequence])
  const perform = async (job: (signal: AbortSignal) => Promise<void>) => {
    if (controller.current) return
    const abort = new AbortController();controller.current = abort;setBusy(true);props.onBusyChange?.(true);setError('');setNotice('')
    try { await job(abort.signal) } catch (cause) { if (live.current) setError(abort.signal.aborted ? new SfFeedbackText("/source_1159308d5f23047009c0e1e6", '已停止。本次已保存的行动或未知请求会保留，请先读取进度。') : cause instanceof Error ? cause.message : String(cause)) }
    finally {
      controller.current = null
      if (live.current) { setBusy(false);props.onBusyChange?.(false);try { await props.onChanged();await refresh() } catch (cause) { setError(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_6dac52eae35e25ba02950ebc", `操作结果已保留，但进度暂时无法读取：${sfFeedbackP0}`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter((cause instanceof Error ? nativeSfFeedbackParameter(cause, `${(cause.message)}`) : String(cause))))) } }
    }
  }
  const input = () => ({ scope: props.scope, sessionId, viewerKey: activeViewer.current })
  const request = (purpose: 'intent' | 'companion' | 'kp', actorKey?: string) => perform(async signal => {
    const maximumCostUsd = Number(costLimit)
    if (!Number.isFinite(maximumCostUsd) || maximumCostUsd < 0 || maximumCostUsd > 1000) throw new SfProjectCopyError("/source_ad154b7596cdb708fdbe08dc", '请填写有效的本次调用预算预留')
    await requestTtrpgOpenTableCandidateV1({ ...input(), purpose, actorKey, rawInput: purpose === 'intent' ? draft.trim() : getSfHelperCopy().text("/source_f60d3dde5655ce726d252a1b"), aiConfig: config, maximumCostUsd, signal })
  })
  const p = view?.player, op = p?.operation && tableDisplay(p.operation, lang)
  const continueHosting = (grant: boolean) => perform(async signal => {
    hostingSignal.current = signal
    try {
      if (grant) {
        const maximumCostUsdPerCall = Number(costLimit)
        if (!Number.isFinite(maximumCostUsdPerCall) || maximumCostUsdPerCall < 0) throw new SfProjectCopyError("/source_95d0186749ddbe018dcb866a", '请填写有效的每次调用预留上限')
        await delegateTtrpgOpenTableHostingV1({ ...input(), maximumCostUsdPerCall, decision: 'delegate-this-epoch' })
        await refresh()
      }
      const result = await resumeTtrpgOpenTableHostingV1({ ...input(), aiConfig: config, signal })
      const messages: Record<typeof result.reason, SfMappedCopyFragment> = { stopped: new SfMappedCopyText("/source_ecab1f6b83eaa25805cb633d", '本轮自动主持已停止，已保存的进度会保留。'), paused: new SfMappedCopyText("/source_8cc430f4ce8f2f67a3115297", '冒险已暂停，请明确恢复后再继续主持。'),
        'awaiting-result': new SfMappedCopyText("/source_f8c10f28af954267eb5d0b72", '原请求已发送，请等待或核对结果。'), 'model-recovery': new SfMappedCopyText("/source_4ff819fc00a22e912d6ebe43", '原模型请求需要核对，请先处理请求记录。'), 'needs-human': new SfMappedCopyText("/source_292235e2b1c2c85da53322e2", '现在需要真人审查或选择，请按桌面提示处理。'),
        'candidate-review': new SfMappedCopyText("/source_6d354cd395ae755c4789b249", '原回复已保留，请检查需要修订的候选。'), budget: new SfMappedCopyText("/source_eeb3a6634ba7b0df9b5ef5f8", '本轮已到预算或队友行动上限，交回真人。'), 'stage-closed': new SfMappedCopyText("/source_ceae8ad2013107c0b7efdedd", '本阶段已收束，进度已保存。'), human: new SfMappedCopyText("/source_459aaa9b8e6848f72fd7e9c5", '本轮协作已交回真人，请决定下一步。'), yield: new SfMappedCopyText("/source_9367c18d0291440063720b05", '本次推进已保存，请明确继续本轮主持。') }
      setNotice(messages[result.reason])
    } finally { if (hostingSignal.current === signal) hostingSignal.current = null }
  })
  const stopHosting = async () => {
    const hosting = p?.hosting, running = controller.current
    if (hostingStopping || !hosting?.permission) return
    setHostingStopping(true);setError('')
    if (!running) { setBusy(true);props.onBusyChange?.(true) }
    try {
      await stopTtrpgOpenTableHostingV1({ ...input(), epochKey: hosting.epochKey, hostingDelegationRef: hosting.permission.sourceRef }, () => {
        if (running?.signal === hostingSignal.current) running?.abort()
      })
      setNotice(new SfProjectCopyText("/source_8224b3851a856ca0565515ca", '本轮自动主持已停止。已结算的行动和已发送的请求记录会保留。'))
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally {
      try { await props.onChanged();await refresh() } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
      setHostingStopping(false);if (!running) { setBusy(false);props.onBusyChange?.(false) }
    }
  }
  if (hostViewer) return <TtrpgOpenHostTable key={`${sessionId}:${hostViewer}`} {...props} viewerKey={hostViewer} onExit={() => {
    setHostViewer('');setSelectedHost('');setHostAccepted(false);activeViewer.current = '';setViewerKey('');setSelected('');setView(null);void refresh()
  }} />
  return <section className="sf-open-table" data-testid="ttrpg-open-player-table">
    <header><p className="sf-open-table-preview"><SfProjectMessage id="/source_d7eb2e89bcfaee93be220bcc" /></p><h1>{view?.title ?? props.session.title}</h1>{view && <p>{view.pitch}</p>}</header>
    <TtrpgNarrationListeningSettings key={`listening:${sessionId}:${viewerKey}`} paused={props.state.ttrpg?.product.safety.status !== 'active'}/>
    {error && <div role="alert"><p>{error}</p><button disabled={busy} onClick={() => { setError('');void refresh() }}><SfProjectMessage id="/source_e7a3f61239d11ddbc6f26854" /></button></div>}
    {notice && <p role="status">{notice}</p>}
    {view && viewerKey && !view.started && <button disabled={busy} onClick={() => { ++revision.current;activeViewer.current = '';setViewerKey('');setSelected('');setAccepted(false);setView(null);setError('');setNotice('') }}><SfProjectMessage id="/source_60b3d75808c078096cb702c5" /></button>}
    {!view && !error && <p role="status"><SfProjectMessage id="/source_b3f3665aea47fd990576ebdd" /></p>}
    {view && !viewerKey && <fieldset disabled={busy} className="sf-open-table-card"><legend><SfProjectMessage id="/source_53b781e2a6b8c2cc506bf333" /></legend>
      <p><SfProjectMessage id="/source_03a9c72c58c0c58e51e9f252" /></p>
      <label><SfProjectMessage id="/source_58137986e9ff99f62d059e22" params={{p0: (<select aria-label={sfProjectCopy.text("/source_299e349fd3fc8f710c043080")} value={selected} onChange={e => setSelected(e.target.value)}><option value=""><SfProjectMessage id="/source_48712c79752e942d9725ae3d" /></option>{view.seats.filter(s => s.controller === 'human' || s.controller === 'hybrid').map(s => <option key={s.viewerKey} value={s.viewerKey}>{tableDisplay(s, lang).name}</option>)}</select>)}} /></label>
      {!view.sessionZeroComplete && <><p>{view.agreement.premise}</p>{view.continuationOpening && <p><SfProjectMessage id="/source_ac951290289cf91e2c9e562c" params={{p0: (view.continuationOpening.worldTurn), p1: (view.continuationOpening.interruptedCount), p2: (view.continuationOpening.unknownCount)}} /></p>}<ul>{view.agreement.consentChecklist.map(item => <li key={item}>{item}</li>)}</ul><p><SfProjectMessage id="/source_cf6b5081c5b21c9c8f3d5095" params={{p0: (view.agreement.lines.join('、') || getSfHelperCopy().text("/source_dd3a4a993806c5e0b453d00e")), p1: (view.agreement.veils.join('、') || getSfHelperCopy().text("/source_dd3a4a993806c5e0b453d00e")), p2: (view.agreement.pauseSignal)}} /></p><label><SfProjectMessage id="/source_77e6816e486c5b49a5573aef" params={{p0: (<input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />)}} /></label>
        <label><SfProjectMessage id="/source_fc3c65a996b5e0962b45394b" params={{p0: (<input type="checkbox" checked={aiAllowed} onChange={e => setAiAllowed(e.target.checked)} />)}} /></label></>}
      <button disabled={!selected || (!view.sessionZeroComplete && !accepted)} onClick={() => void perform(async () => {
        if (!view.sessionZeroComplete) await consentTtrpgOpenTableSeatV1({ scope: props.scope, sessionId, viewerKey: selected, aiAdviceAllowed: aiAllowed })
        activeViewer.current = selected;setViewerKey(selected);setAccepted(false);setDraft('');setManualDraft('');setView(null)
      })}><SfProjectMessage id="/source_3ae22eeecbd0bb560e1f7745" /></button>
    </fieldset>}
    {view && !viewerKey && Boolean(view.hostSeats?.length) && <fieldset className="sf-open-table-card" disabled={busy} aria-label={sfProjectCopy.text("/source_4cc881fa08445045e077c50e")}><legend><SfProjectMessage id="/source_4cc881fa08445045e077c50e" /></legend>
      <p><SfProjectMessage id="/source_981b84a73e4347079723b391" /></p>
      <label><SfProjectMessage id="/source_b597ceea7477515c59dce827" params={{p0: (<select aria-label={sfProjectCopy.text("/source_570e88e38fb7bdd70e3c3d77")} value={selectedHost} onChange={e => setSelectedHost(e.target.value)}><option value=""><SfProjectMessage id="/source_3cd5e9baae3054568f7457c3" /></option>{view.hostSeats.map(s => <option key={s.viewerKey} value={s.viewerKey}><SfProjectMessage id="/source_33595e65fc5b14eb120cf5b8" /></option>)}</select>)}} /></label>
      <label><SfProjectMessage id="/source_76aa82d20353b2bb9d48f919" params={{p0: (<input type="checkbox" checked={hostAccepted} onChange={e => setHostAccepted(e.target.checked)} />)}} /></label>
      <button disabled={!selectedHost || !hostAccepted} onClick={() => void perform(async () => {
        if (!view.sessionZeroComplete) await consentTtrpgOpenHostSeatV1({ scope: props.scope,sessionId,viewerKey: selectedHost })
        setManualDraft('');setDraft('');setView(null);setHostViewer(selectedHost)
      })}><SfProjectMessage id="/source_8a809d1122a7d75a966df4a7" /></button>
    </fieldset>}
    {view && viewerKey && !view.started && <fieldset disabled={busy} className="sf-open-table-card"><legend>{view.continuationOpening ? <SfProjectMessage2 id="/source_988f00115227aa20dc01e895" /> : <SfProjectMessage2 id="/source_6b59656c29143b7a1e56ece2" />}</legend>
      <p>{view.agreement.premise}</p>{view.continuationOpening && <p><SfProjectMessage id="/source_ac951290289cf91e2c9e562c" params={{p0: (view.continuationOpening.worldTurn), p1: (view.continuationOpening.interruptedCount), p2: (view.continuationOpening.unknownCount)}} /></p>}<ul>{view.agreement.consentChecklist.map(item => <li key={item}>{item}</li>)}</ul>
      {view.agreement.lines.length > 0 && <p><SfProjectMessage id="/source_1c847f0dbd3fb6488601f29e" params={{p0: (view.agreement.lines.join('、'))}} /></p>}{view.agreement.veils.length > 0 && <p><SfProjectMessage id="/source_efb5393c53ca8df871a95e75" params={{p0: (view.agreement.veils.join('、'))}} /></p>}
      <p><SfProjectMessage id="/source_c6cfd0b3d73fb818c02771d9" params={{p0: (view.agreement.pauseSignal)}} /></p>
      <label><SfProjectMessage id="/source_7abb895feac0df1946950b21" params={{p0: (<input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />)}} /></label>
      <button disabled={!accepted} onClick={() => void perform(async () => { await startTtrpgOpenTableV1({ ...input(), acceptedItemKeys: view.requiredItemKeys });setNotice(new SfProjectCopyText("/source_462103d430af03db7de1c704", '冒险已经开始。')) })}>{view.continuationOpening ? <SfProjectMessage2 id="/source_988f00115227aa20dc01e895" /> : <SfProjectMessage2 id="/source_63659616a8117949d9b35659" />}</button>
    </fieldset>}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenTableConversation key={`${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(async () => { await job() })} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenMemoryPanel key={`memory:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(() => job())} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenBriefPanel key={`brief:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(signal => job(signal))} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenSituationPanel key={`situation:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(async () => job())} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenPublicSituationPanel key={`public-situation:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(async () => job())} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenConsultationPanel key={`consultation:${sessionId}:${viewerKey}`} open={consultationDisclosure.owner === consultationOwner && consultationDisclosure.open} onOpenChange={open => setConsultationDisclosure({ owner: consultationOwner, open })} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(async () => job())} />}
    {/* The common desk revalidates its own owner and authority; table rereads keep the original request and review. */}
    {props.state.ttrpg?.product.sessionZero.completed && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenCommonOraclePanel key={`common-oracle:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy || !view?.sessionZeroComplete} perform={job => perform(async () => job())} />}
    {/* Audio validates its own current owner/authorization. A table reread must not discard the original voice task or candidate. */}
    {props.state.ttrpg?.product.sessionZero.completed && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenAudioPanel key={`audio:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} paused={props.state.ttrpg.product.safety.status !== 'active'} busy={busy || !view?.sessionZeroComplete} onChanged={async () => { await props.onChanged(); await refresh() }} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenIdentityKnowledgePanel key={`identity:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} onChanged={async () => { await props.onChanged(); await refresh() }} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenEntityPanel key={`entity:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(async () => job())} />}
    {view?.sessionZeroComplete && viewerKey && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenWorldPatchPanel key={`patch:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(async () => job())} />}
    {p && <>
      {!p.passiveRecap && (p.hosting?.canDelegate || p.hosting?.permission) && <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_16d425257834daafca8bd33c")}>
        <h2><SfProjectMessage id="/source_16d425257834daafca8bd33c" /></h2>
        <p><SfProjectMessage id="/source_992746ca078df514dece51f6" /></p>
        {p.hosting.canDelegate && <>
          <label><SfProjectMessage id="/source_9c62eeff8b47c8acb7e6ff7d" params={{p0: (<input type="number" min="0" step="0.01" value={costLimit} disabled={busy} onChange={e => setCostLimit(e.target.value)} />)}} /></label>
          <label><SfProjectMessage id="/source_1d576955e91bc7c15f5fca0f" params={{p0: (<input type="checkbox" checked={hostingAccepted} disabled={busy} onChange={e => setHostingAccepted(e.target.checked)} />)}} /></label>
          <button disabled={busy || !hostingAccepted || view.safetyStatus === 'paused' || p.blockedByModel || p.remainingCalls <= 0} onClick={() => void continueHosting(true)}><SfProjectMessage id="/source_3be584ea74b8361c9b5e088f" /></button>
        </>}
        {p.hosting.canResume && <>
          <button disabled={busy || view.safetyStatus === 'paused'} onClick={() => void continueHosting(false)}><SfProjectMessage id="/source_8a0e69885c251bdf444c4045" /></button>
          <button disabled={hostingStopping} onClick={() => void stopHosting()}>{hostingStopping ? <SfProjectMessage2 id="/source_80617c99e969278c47d00698" /> : <SfProjectMessage2 id="/source_3948c34b530b32a8238d6b91" />}</button>
        </>}
        {p.hosting.permission?.stoppedRef && <p role="status"><SfProjectMessage id="/source_0988e4e9fa5b1e7342d9c3f3" /></p>}
      </section>}
      {p.blockedByEntity && <p role="status"><SfProjectMessage id="/source_f042b40c1c92baa9781b6ca4" /></p>}
      {p.canHumanHost && props.session.productReleaseId != null && <TtrpgOpenContinuationPanel input={input()} sequence={view.sequence} busy={busy} perform={job => perform(async () => { await job() })} />}
      {p.stageStatus === 'closed' && <TtrpgOpenStageOpeningPanel input={input()} sequence={view.sequence} busy={busy} perform={job => perform(async () => { await job() })} />}
      {p.stageStatus === 'closed' && <p role="status"><SfProjectMessage id="/source_6b9567405ce1ea0d1bed1b4b" /></p>}
      <div className="sf-open-table-toolbar"><span><SfProjectMessage id="/source_f25821b75797bc40d739b589" params={{p0: (p.view.self.name), p1: (p.view.authority.worldTurn)}} /></span><span>{p.passiveRecap ? p.passivePurpose === 'situation-generation' ? <SfProjectMessage2 id="/source_75ae2c1d5ce832127671e869" /> : <SfProjectMessage2 id="/source_4c7454b8bc542d3ea387f049" /> : <><SfProjectMessage id="/source_3afe855d3060639359a129d8" params={{p0: (p.remainingCalls)}} /></>}</span>
        <button disabled={busy} onClick={() => void perform(async () => {})}><SfProjectMessage id="/source_0f5ae0c34648f4461677d653" /></button>
        <button disabled={busy} onClick={() => void perform(async () => { await changeTtrpgOpenTableSafetyV1({ ...input(), status: view.safetyStatus === 'paused' ? 'active' : 'paused', reason: view.safetyStatus === 'paused' ? getSfHelperCopy().text("/source_7d654ab06ea49d32ab945fed") : getSfHelperCopy().text("/source_e0633c60d71550b4f440b40e") }) })}>{view.safetyStatus === 'paused' ? <SfProjectMessage2 id="/source_f3f22642098838161f38a077" /> : <SfProjectMessage2 id="/source_592d77c9c1c4892c15032513" />}</button>
        <button disabled={busy} onClick={() => { ++revision.current;activeViewer.current = '';setViewerKey('');setSelected('');setView(null);setDraft('');setManualDraft('');setError('');setNotice('') }}><SfProjectMessage id="/source_96a95960f94cac7977af7516" /></button>
        <button disabled={busy} onClick={() => void perform(async () => { await props.onCheckpoint(getSfHelperCopy().text("/source_7e8922cc0f6fc0aa4a6e9d7d", {p0: `${(p.view.authority.worldTurn)}`}));setNotice(new SfProjectCopyText("/source_badc6b96bd7993721f854021", '进度已保存。')) })}><SfProjectMessage id="/source_5ea11db9fc7fc4dcf809f06c" /></button>
      </div>
      <details className="sf-open-table-card"><summary><SfProjectMessage id="/source_6d1a8e5df2dac5b0a15c9bea" /></summary><p>{p.view.self.playerProfile?.privateGoal}</p><p>{p.view.self.playerProfile?.secret}</p><p>{p.view.self.playerProfile?.portrayal}</p></details>
      <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_48860f6e7b84049008e40009")}><h2><SfProjectMessage id="/source_48860f6e7b84049008e40009" /></h2>
        <p>{p.liveCharacter.resources.map(r => `${r.name}：${r.value ?? sfDisplayCopy3.text("/source_9a6dbcd5859149446567fd83")}`).join('；')}</p>
        <p><SfProjectMessage id="/source_d2448497a2c4b9a56c09cb5a" params={{p0: (p.liveCharacter.conditions.length ? p.liveCharacter.conditions.map(c => sfDisplayCopy3.text("/source_aec31f3df30bb82cc8a6b537", {p0: (`${(tableDisplay(c, lang).name)}`), p1: (`${(c.stacks)}`), p2: (`${(c.remainingRounds === null ? '' : sfDisplayCopy3.text("/source_77f8082952b8cff314e8c4c1", {p0: (`${(c.remainingRounds)}`)}))}`)})).join('；') : getSfHelperCopy().text("/source_49c1b3c62fcfa23355a21a41"))}} /></p>
        {p.liveCharacter.abilities.filter(a => a.remainingUses !== null || a.cooldownUntilRound !== null).map(a => <p key={a.key}>{tableDisplay(a, lang).name}{a.remainingUses !== null ? <SfProjectMessage2 id="/source_2895531d8f8c8350269a7cf4" params={{p0: (`${(a.remainingUses)}`)}} /> : ''}{a.cooldownUntilRound !== null ? <SfProjectMessage2 id="/source_18afb6061d8f01b9cd96706f" params={{p0: (`${(a.cooldownUntilRound)}`)}} /> : ''}</p>)}
        <p><SfProjectMessage id="/source_19e0a67a6abea90738f15328" params={{p0: (p.liveCharacter.inventory.length ? p.liveCharacter.inventory.map(i => `${tableDisplay(i, lang).name} ×${i.quantity}${i.charges === null ? '' : sfDisplayCopy3.text("/source_138b830b1409dc5000037ff0", {p0: (`${(i.charges)}`)})}${i.durability === null ? '' : sfDisplayCopy3.text("/source_3c18306d3addedc7a4cae0d9", {p0: (`${(i.durability)}`)})}`).join('；') : getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></p>
      </section>
      <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_6723157517d7f8f73adcb220")}><h2><SfProjectMessage id="/source_6723157517d7f8f73adcb220" /></h2>{p.narrations.length ? p.narrations.map(n => <article key={n.key}>{n.paragraphs.map((text, i) => <p key={i}>{text}</p>)}{n.sourceKind === 'human' && <small><SfProjectMessage id="/source_304bc9134e627dda1c96db99" params={{p0: (n.unresolvedModelResult ? getSfHelperCopy().text("/source_38142f447d59fee4c8f66bde") : '')}} /></small>}</article>) : <p><SfProjectMessage id="/source_6e8679ea1610528224d95fc9" /></p>}
        {p.view.pressureSignals.map((s, i) => <p key={i}><SfProjectMessage id="/source_b73212da65cd20667ead369c" params={{p0: (s.signalText)}} /></p>)}
      </section>
      <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_f9d382b1ca560d26a807f429")}><h2><SfProjectMessage id="/source_86afb32390ebd7a00491aa24" /></h2>
        {p.affordances.map(point => <article key={point.key}><p><strong>{tableDisplay(point, lang).label}</strong> · {point.hint}</p>{point.actions.length > 0 && <p><SfProjectMessage id="/source_56896b5f82edd4ab8b1b8112" params={{p0: (point.actions.join('、'))}} /></p>}</article>)}
        {p.view.knowledge.map((clue, i) => <article key={`${clue.evidenceRef}:${i}`}><h3>{clue.title}</h3><p>{clue.description}</p><p>{clue.reliability === 'observed' ? <SfProjectMessage2 id="/source_9735dad16920bc2144ea46c9" /> : clue.reliability === 'hearsay' ? <SfProjectMessage2 id="/source_c3a373378ea43306afc70af0" /> : <SfProjectMessage2 id="/source_0b9fbde30850d43f9d53d0df" />}</p></article>)}
        {!p.affordances.length && !p.view.knowledge.length && <p><SfProjectMessage id="/source_bd73347dbadf82df5dd10e81" /></p>}
      </section>
      {view.safetyStatus === 'paused' && <p role="status"><SfProjectMessage id="/source_c1a613a8e41237ff05ddbbf9" /></p>}
      {p.pendingRejections.map(receipt => <aside className="sf-open-table-card" key={receipt.requestKey}><p><SfProjectMessage id="/source_65db4e7b46ff1b490de434f4" /></p><button disabled={busy} onClick={() => void perform(async () => { await rejectTtrpgOpenTableIntentV1({ ...input(), ...receipt }) })}><SfProjectMessage id="/source_965aba1347242b5db4f0c344" /></button></aside>)}
      {p.pendingCancellations.map(requestKey => <aside className="sf-open-table-card" key={requestKey}><p><SfProjectMessage id="/source_50754030a32c1b10819b422e" /></p><button disabled={busy} onClick={() => void perform(async () => { await cancelTtrpgOpenTablePreparedRequestV1({ ...input(), requestKey }) })}><SfProjectMessage id="/source_b766d0b5b562e03b240b77e3" /></button></aside>)}
      {p.modelNarrationRepairs.map(receipt => <aside className="sf-open-table-card" key={receipt.requestKey}><p><SfProjectMessage id="/source_6be70b9419ff0fbf84fd15ff" /></p><button disabled={busy} onClick={() => void perform(async () => { await repairTtrpgOpenTableModelNarrationV1({ ...input(), ...receipt }) })}><SfProjectMessage id="/source_ff29a5439ff59f3042ad61b0" /></button></aside>)}
      {p.semanticIntentRepairs.map(receipt => <aside className="sf-open-table-card" key={receipt.requestKey}><p><SfProjectMessage id="/source_2fe8f531083ed0b2c7da613a" params={{p0: (tableDisplay(receipt, lang).actorName)}} /></p><button disabled={busy} onClick={() => void perform(async () => { await repairTtrpgOpenTableIntentV1({ ...input(), ...receipt }) })}><SfProjectMessage id="/source_d5f3c5d3d289795b7939aad8" /></button></aside>)}
      {p.humanNarrationRepairs.map(operationKey => <aside className="sf-open-table-card" key={operationKey}><p><SfProjectMessage id="/source_e2b04f8157ff700df8e6308b" /></p><button disabled={busy} onClick={() => void perform(async () => { await repairTtrpgOpenTableHumanNarrationV1({ ...input(), operationKey }) })}><SfProjectMessage id="/source_ecb7bf15bbe97c240491e620" /></button></aside>)}
      <fieldset className="sf-open-table-actions" disabled={view.safetyStatus === 'paused' || p.passiveRecap}>
      <section className="sf-open-table-card"><h2><SfProjectMessage id="/source_f2e7438d2cc2e974ac4b3c7d" /></h2>
        <button disabled={busy} onClick={() => void perform(async () => { const trace = await readTtrpgOpenTableContextTraceV1(input());setContextTrace(trace);if (!trace) setNotice(new SfProjectCopyText("/source_9fd1f9ed601855a389babdaf", '当前身份还没有模型请求记录。')) })}><SfProjectMessage id="/source_090bac33b0e8c306f01704e1" /></button>
        {contextTrace?.generation === 'legacy' && <p><SfProjectMessage id="/source_b9b52cb7e88f1dcadf758122" /></p>}
        {contextTrace?.generation === 'p7' && inspection && <div aria-label={sfProjectCopy.text("/source_30b9035b5b0ec48d9e0f2093")}>{contextTrace.historical && <p><SfProjectMessage id="/source_d60f10de3f903e45933df73c" /></p>}<p><SfProjectMessage id="/source_491e00a3526932bac7caa8f5" params={{p0: (contextTrace.worldTurn), p1: (contextTrace.resourceCount), p2: (contextTrace.contextTokens), p3: (contextTrace.budgetTokens), p4: (contextTrace.triggerCount)}} /></p>
          <ul>{contextTrace.tiers.filter(tier => tier.tokens > 0 || tier.omitted).map(tier => <li key={tier.tierKey}>{inspection.tiers[tier.tierKey]}{productProductionText(lang, 'labelSeparator')}{tier.omitted ? <SfProjectMessage2 id="/source_8f9df8aa8d7c0996d6825289" /> : <SfProjectMessage2 id="/source_90f4b548799ffe7d2f81b609" params={{p0: (`${(tier.tokens)}`)}} />}</li>)}</ul>
          <details><summary><SfProjectMessage id="/source_aad49dbc67146b7f8921f96e" /></summary>
            <ul aria-label={sfProjectCopy.text("/source_17a34f4d84745b1eb42b9bcd")}>{inspection.resources.map(row => <li key={row.label}><SfProjectMessage id="/source_7ebbf9682e2ecad25014cd36" params={{p0: (row.label), p1: (row.category), p2: (row.source), p3: (row.origin), p4: (row.tokens)}} /></li>)}</ul>
            {inspection.injections.length > 0 && <ul aria-label={sfProjectCopy.text("/source_97c19f11d15ac3aae8bae25d")}>{inspection.injections.map(row => <li key={row.label}>{row.label}{productProductionText(lang, 'labelSeparator')}{row.reason}</li>)}</ul>}
            {inspection.omissions.length > 0 && <ul aria-label={sfProjectCopy.text("/source_74e04df2ad896f46b96c55c6")}>{inspection.omissions.map(row => <li key={row.category}><SfProjectMessage id="/source_244899f4b5e984dba47ab624" params={{p0: (row.category), p1: (row.reason)}} /></li>)}</ul>}
          </details>
          <p><SfProjectMessage id="/source_46b818eebf35d86ffdd99118" /></p></div>}
      </section>
      {p.requests.length > 0 && <aside className="sf-open-table-card"><h2><SfProjectMessage id="/source_b034c08c9d29490795f580a8" /></h2>{p.requests.map(r => <p key={r.requestKey}>{tableDisplay(r, lang).purpose}{productProductionText(lang, 'labelSeparator')}{r.status === 'unknown' ? <SfProjectMessage2 id="/source_6b3ef460e8a0e0a5584d1d4d" /> : r.status === 'prepared' ? <SfProjectMessage2 id="/source_a242fa02ba601649dd0e9adc" /> : r.status === 'dispatched' ? <SfProjectMessage2 id="/source_0efc0ac15cee7e7b2627989d" /> : <SfProjectMessage2 id="/source_0fff5ff2425f9965e9523dba" />}{r.status === 'prepared' && <button disabled={busy} onClick={() => void perform(async () => { await cancelTtrpgOpenTablePreparedRequestV1({ ...input(), requestKey: r.requestKey }) })}><SfProjectMessage id="/source_042feb94c36a90d94fc2eb49" /></button>}</p>)}</aside>}
      <TtrpgOpenHistoricalResponses key={`history:${sessionId}:${viewerKey}:${view.sequence}`} input={input()} entries={p.historicalResponses ?? []} busy={busy} perform={job => perform(() => job())} />
      {(p.candidateRecoveries ?? []).map(saved => <section className="sf-open-table-card" key={saved.requestKey} aria-label={sfProjectCopy.text("/source_e3e6a1b41b9f1400857e2dfa")}>
        <p><SfProjectMessage id="/source_b397e4b5cf93d2ebb7902b76" params={{p0: (tableDisplay(saved, lang).purpose)}} /></p>
        <button disabled={busy} onClick={() => void perform(async () => {
          await recoverTtrpgOpenTableResponseV1({ ...input(), runId: saved.runId, requestKey: saved.requestKey })
          setNotice(new SfProjectCopyText("/source_02ed20043f5ed9860324f434", '已恢复保存的回复，请检查结果后再确认。'))
        })}><SfProjectMessage id="/source_6ba4eb58e426e609351906ad" /></button>
      </section>)}
      {p.candidates.map(candidate => <section className="sf-open-table-card" key={candidate.candidateHash} aria-label={sfProjectCopy2.text("/source_ead8cc295b25966255fc42b5")}><h2>{candidate.schema === 'storyforge.ttrpg-open-kp-candidate' ? <SfProjectMessage2 id="/source_f46de8e4f1d38eeb0199b867" /> : <SfProjectMessage2 id="/source_13b6d8a7eb8676031348ab21" />}</h2>
        {candidate.schema === 'storyforge.ttrpg-open-kp-candidate' ? candidate.narration?.paragraphs.map((paragraph, i) => <p key={i}>{paragraph.text}</p>) : <TtrpgOpenIntentReview input={input()} sequence={view.sequence} candidate={candidate} busy={busy} perform={job => perform(() => job())} />}
        {candidate.schema === 'storyforge.ttrpg-open-kp-candidate' && (['ready', 'usable-with-warnings'].includes(candidate.artifact.status) ? <button disabled={busy} onClick={() => void perform(async () => {
          await acceptTtrpgOpenTableCandidateV1({ ...input(), runId: candidate.runId, requestKey: candidate.requestKey, candidateHash: candidate.candidateHash, kind: candidate.schema === 'storyforge.ttrpg-open-kp-candidate' ? 'kp' : 'intent' })
        })}><SfProjectMessage id="/source_f245b3e1e05f9c4536fe67e5" params={{p0: (candidate.schema === 'storyforge.ttrpg-open-kp-candidate' ? getSfHelperCopy().text("/source_3b648ae6dfa5a7655d0693f0") : getSfHelperCopy().text("/source_2550d0a6da4161630191dae7"))}} /></button> : <><p><SfProjectMessage id="/source_e5a4e274ce9ecef409b22a9f" /></p>
          {candidate.artifact.issues.filter(issue => issue.disposition === 'blocking').map(issue => <p key={`${issue.code}:${issue.path}`} role="alert">{creativeIssueText(lang, issue)}</p>)}</>)}
      </section>)}
      {op && <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_ef26096871c7cc29adb767d1")}><h2>{op.ruleLabel}</h2><p><SfProjectMessage id="/source_8d4c43f676e3cf3197b8d4fe" params={{p0: (op.actorName), p1: (op.targetName ?? getSfHelperCopy().text("/source_fce8c1eb9110ad923360fee6"))}} /></p><p><SfProjectMessage id="/source_297d3e65ba2b96e679c3949f" params={{p0: (labels[op.nextStepKey?.split('.')[0] ?? ''] ?? getSfHelperCopy().text("/source_8de6164adcf8982209dbb01c"))}} /></p><p><SfProjectMessage id="/source_4b1d3aea748a64fe1d561ef7" params={{p0: (op.timeCostWorldTurns)}} /></p>
        {p.gateRecovery && <section aria-label={sfProjectCopy.text("/source_51917180410b0f13a1770e32")}><h3><SfProjectMessage id="/source_51917180410b0f13a1770e32" /></h3>
          {p.gateRecovery.status === 'stopped' ? <p role="status"><SfProjectMessage id="/source_2b29ba9ceb2c255afb47320d" params={{p0: (p.gateRecovery.needsAuthorReview ? getSfHelperCopy().text("/source_38b40034c56380491c76dc21") : getSfHelperCopy().text("/source_237846d8d31b6eb738ab3d91"))}} /></p> : <>
            <p><SfProjectMessage id="/source_9a604786a3ee87569471e6a7" /></p>
            {p.gateRecovery.canAttempt && <button disabled={busy || p.hasPendingModelRequest} onClick={() => void perform(async () => { const result = await recoverTtrpgOpenTableGatesV1({ ...input(),operationKey: op.operationKey,proof: p.gateRecovery!.proof });setNotice(result.status === 'gate-recovery-stopped' ? new SfFeedbackText("/source_be8f055746468f5a4d0e813d", '本轮主持已停止，已提交进度保留。') : result.status === 'awaiting-human-response' ? new SfFeedbackText("/source_50d7345e8f89149a6e77f5b3", '请求已保存，请交回本轮发起人继续检查。') : new SfFeedbackText("/source_36d5dacb6ab345eb7c21aa7c", '修复结果已保存，继续条件已重新检查。')) })}><SfProjectMessage id="/source_2c1f9bb425642e3a00618a46" /></button>}
            {p.gateRecovery.status === 'attempted' && <p><SfProjectMessage id="/source_4ab54b0b504a3071b09f9c70" /></p>}
            {!p.gateRecovery.canAttempt && p.gateRecovery.status === 'awaiting' && <p><SfProjectMessage id="/source_040a09d8cd798b35b3b7ba93" /></p>}
          </>}
        </section>}
        <section aria-label={sfProjectCopy.text("/source_9ef764bb354c27728debae6c")}><h3><SfProjectMessage id="/source_9ef764bb354c27728debae6c" /></h3>
          {tableDisplay(op.risk.lines, lang).map((line, i) => <p key={i}>{line}</p>)}
          {op.risk.templates.map((t, i) => <div key={`${t.templateKey}:${i}`}><p><SfProjectMessage id="/source_558bc0969d0d42e3f6bcde6c" params={{p0: (tableDisplay(t, lang).when)}} /></p>{tableDisplay(t.lines, lang).map((line, n) => <p key={n}>{line}</p>)}{t.alternatives.map(a => <p key={a.alternativeKey}><SfProjectMessage id="/source_6860724f9856f33a91ab8e78" params={{p0: (a.title), p1: (tableDisplay(a.lines, lang).join(lang === 'zh-CN' ? '；' : ' · ') || getSfHelperCopy().text("/source_45a23cbc5111fa9d942e8516"))}} /></p>)}</div>)}
          {!op.risk.lines.length && !op.risk.templates.length && <p><SfProjectMessage id="/source_202d85827e7581af6fda0405" /></p>}
          {tableDisplay(op.risk.blockers, lang).map(line => <p key={line}>{line}</p>)}
          {op.risk.privateRoll && <p><SfProjectMessage id="/source_0587d466fd6a7519f668e21c" /></p>}
        </section>
        {op.requiresDetailedReview && <p><SfProjectMessage id="/source_030151b74f1c0f6373cc159b" /></p>}
        {op.status === 'awaiting-approval' && op.approvals.map(a => <div key={a.actorKey}><p><SfProjectMessage id="/source_ccdfe9ac4a80574a5165dae0" params={{p0: (tableDisplay(a, lang).name)}} /></p><button disabled={busy || op.requiresDetailedReview} onClick={() => void perform(async () => { await confirmTtrpgOpenTableRiskV1({ ...input(), operationKey: op.operationKey, actorKey: a.actorKey, decision: 'approve', riskHash: op.riskHash }) })}><SfProjectMessage id="/source_b122fd1ca9592bbedff7ca04" /></button><button disabled={busy} onClick={() => void perform(async () => { await confirmTtrpgOpenTableRiskV1({ ...input(), operationKey: op.operationKey, actorKey: a.actorKey, decision: 'reject', riskHash: op.riskHash }) })}><SfProjectMessage id="/source_f67c4effbd354a42e582a383" /></button></div>)}
        {p.canHumanHost && op.risk.privateRoll && ['effect','knowledge'].includes(op.nextStepKey ?? '') && <TtrpgOpenPrivateChoicePanel input={input()} operationKey={op.operationKey} sequence={view.sequence} busy={busy} perform={job => perform(async () => { await job() })} />}
        <TtrpgOpenConsequencePanel key={`${viewerKey}:${op.operationKey}`} input={input()} player={p} sequence={view.sequence} busy={busy} perform={job => perform(async () => { await job() })} />
        {p.preauthorizationAvailable && <button disabled={busy} onClick={() => void perform(async () => { await preauthorizeTtrpgOpenTableCompanionV1({ ...input(), operationKey: op.operationKey }) })}><SfProjectMessage id="/source_32272e089ea4d2cf25aa1999" /></button>}
        {op.risk.choices.map(c => <fieldset key={`${c.kind}:${c.templateKey}`} disabled={busy || !c.canChoose}><legend>{c.kind === 'knowledge' ? <SfProjectMessage2 id="/source_459580e44c0180af210395db" /> : <SfProjectMessage2 id="/source_00de900353b22779731f519e" />}</legend>{c.alternatives.map(a => <div key={a.alternativeKey}><p>{a.title}：{tableDisplay(a.lines, lang).join(lang === 'zh-CN' ? '；' : ' · ') || <SfProjectMessage2 id="/source_45a23cbc5111fa9d942e8516" />}</p><button onClick={() => void perform(async () => { await chooseTtrpgOpenTableConsequenceV1({ ...input(), operationKey: op.operationKey, kind: c.kind, templateKey: c.templateKey, alternativeKey: a.alternativeKey, riskHash: op.riskHash, ...(c.disclosureHash ? { disclosureHash: c.disclosureHash } : {}) });setNotice(new SfProjectCopyText("/source_3018ed367ec2e987e27a3819", '选择已保存；继续结算后才会应用对应后果。')) })}><SfProjectMessage id="/source_6dbb9760b950f10995f007de" params={{p0: (a.title)}} /></button></div>)}</fieldset>)}
        {op.status === 'executing' && op.isStarter && <button disabled={busy} onClick={() => void perform(async () => { const result = await resumeTtrpgOpenTableV1({ ...input(), operationKey: op.operationKey });setNotice(waits[result.status] ?? (result.status === 'awaiting-narration' ? new SfFeedbackText("/source_36016bdf93ca589ff5711f28", '行动已结算，可以生成本次 KP 叙述。') : new SfFeedbackText("/source_badc6b96bd7993721f854021", '进度已保存。'))) })}><SfProjectMessage id="/source_f92c4ff6b8b3d90e2ff564e2" /></button>}
        {op.nextStepKey === 'narration' && !op.narrationRecorded && p.canHumanHost && <details className="sf-open-table-manual"><summary><SfProjectMessage id="/source_c6a0339ddf2022e3e32671ac" /></summary>
          <p><SfProjectMessage id="/source_d0ba2f4869e34371cb8f8928" /></p>
          <label><SfProjectMessage id="/source_18c2fbc104a413913eb66f3d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4b5cb564a5555ff46d1049cb")} value={manualReason} onChange={e => setManualReason(e.target.value as typeof manualReason)}><option value="host-authored"><SfProjectMessage id="/source_53a140581a903feddffb6bfc" /></option><option value="budget-exhausted"><SfProjectMessage id="/source_aca27ccbaf8ba1b6c0bc14e0" /></option><option value="model-unavailable"><SfProjectMessage id="/source_70197ce13f9dfd6187f05493" /></option><option value="replace-candidate"><SfProjectMessage id="/source_57ec11471191951b54f86d9b" /></option></select>)}} /></label>
          <label><SfProjectMessage id="/source_5b3a7e9753049716dff8bdd1" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_07045528538f023c01e6fb39")} maxLength={16000} value={manualDraft} onChange={e => setManualDraft(e.target.value)} />)}} /></label>
          {p.hasPendingModelRequest && <p><SfProjectMessage id="/source_e0de54fab9b68b8f57035182" /></p>}
          <button disabled={busy || p.hasPendingModelRequest || !manualDraft.trim()} onClick={() => void perform(async () => { await recordTtrpgOpenTableHumanNarrationV1({ ...input(), operationKey: op.operationKey, text: manualDraft, reason: manualReason });setManualDraft('');setNotice(new SfProjectCopyText("/source_62bafdca89acabb7cd6c24f1", '人工叙述已保存；原模型记录会继续保留。')) })}><SfProjectMessage id="/source_d9251c66a5f0fc1b0ed40ff0" /></button>
        </details>}
        {op.nextStepKey === 'narration' && !op.narrationRecorded && p.canRequestKp && p.hostingAllowed && <button disabled={busy || p.blockedByModel || p.remainingCalls <= 0 || p.candidates.length > 0} onClick={() => void request('kp')}><SfProjectMessage id="/source_e8795e72bc9608756a35783d" /></button>}
      </section>}
      {!op && !p.blockedByEntity && !p.manualEpoch && p.isEpochStarter && p.handoff?.kind === 'companion-ready' && <button disabled={busy || p.stageStatus === 'closed' || p.blockedByModel || p.remainingCalls <= 0 || p.candidates.length > 0} onClick={() => void request('companion', p.handoff!.actorKey!)}><SfProjectMessage id="/source_da56e24709e1d1f2f3342579" /></button>}
      {!op && !p.blockedByEntity && !p.passiveRecap && p.epochKey && p.isEpochStarter && <button disabled={busy || p.hasPendingModelRequest || p.candidates.length > 0 || (p.candidateRecoveries?.length ?? 0) > 0} onClick={() => void perform(async () => { await finishTtrpgOpenTableWindowV1(input());setDraft('');setNotice(new SfProjectCopyText("/source_ec70fd510a31c5fbf6b84ab7", '本轮主持已结束，可以输入下一次行动。')) })}>{p.hasUnknownModelResult ? <SfProjectMessage2 id="/source_a35d46b023abd1e5aee10afa" /> : <SfProjectMessage2 id="/source_45ace3722e89e36d0fd88247" />}</button>}
      {!op && p.manualActionPending && <aside className="sf-open-table-card"><p><SfProjectMessage id="/source_d148dfbe09c323810c9aaf3b" /></p><button disabled={busy} onClick={() => void perform(async () => { await resumeTtrpgOpenManualActionV1({ ...input(),epochKey: p.manualActionPending!.epochKey }) })}><SfProjectMessage id="/source_e5e654dbf70eb9a6ac58701f" /></button></aside>}
      {!op && !p.epochKey && p.stageStatus === 'open' && <TtrpgOpenManualAction key={`${sessionId}:${viewerKey}`} input={input()} sequence={view.sequence} busy={busy} perform={job => perform(async () => { await job() })} />}
      {!op && <fieldset disabled={busy || p.stageStatus === 'closed' || p.blockedByModel || p.candidates.length > 0 || p.remainingCalls <= 0 || !p.aiAllowed || Boolean(p.epochKey)} className="sf-open-table-card"><legend><SfProjectMessage id="/source_c9fe86c3dc568810463b1348" /></legend>
        <label><SfProjectMessage id="/source_d676a43c8d85431ad0ecfe8b" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_2550d0a6da4161630191dae7")} value={draft} onChange={e => setDraft(e.target.value)} placeholder={sfProjectCopy.text("/source_2194d2c395b987d97f195efb")} />)}} /></label>
        <button disabled={!draft.trim()} onClick={() => void request('intent')}><SfProjectMessage id="/source_7d2968b6ee2f8e79045f3b19" /></button>
      </fieldset>}
      <label><SfProjectMessage id="/source_b6f9a890b72679d90a8726af" params={{p0: (<input aria-label={sfProjectCopy.text("/source_bcf2b6362969509998a8b248")} type="number" min="0" max="1000" step="0.01" value={costLimit} disabled={busy} onChange={e => setCostLimit(e.target.value)} />)}} /></label>
      <p><SfProjectMessage id="/source_cd3adbd49368370fe7617340" /></p>
      {!p.aiAllowed && p.gateRecovery?.status !== 'stopped' && <p><SfProjectMessage id="/source_9ae9ca84c8ff7b5647d2cdb0" /></p>}
      </fieldset>
    </>}
    {busy && <div role="status"><p><SfProjectMessage id="/source_eb02112e45a7cec8ba72266a" /></p><button disabled={hostingStopping || Boolean(hostingSignal.current && !p?.hosting?.permission)} onClick={() => hostingSignal.current && hostingSignal.current === controller.current?.signal ? void stopHosting() : controller.current?.abort()}>{hostingSignal.current ? <SfProjectMessage2 id="/source_fd7122a2dfee597f9c1bf807" /> : <SfProjectMessage3 id="/source_a05d2ba20af6edb605b1b150" />}</button></div>}
  </section>
}
