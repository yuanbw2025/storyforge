import { tableDisplay } from '../../i18n/ttrpg-table-view'
import { useTranslation } from '../../i18n'
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {projectUiMessageParameter as nativeSfFeedbackParameter} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import TtrpgOpenContinuationPanel from './TtrpgOpenContinuationPanel'
import TtrpgOpenStageOpeningPanel from './TtrpgOpenStageOpeningPanel'
import TtrpgOpenBriefPanel from './TtrpgOpenBriefPanel'
import TtrpgOpenEntityPanel from './TtrpgOpenEntityPanel'
import TtrpgOpenFactPanel from './TtrpgOpenFactPanel'
import TtrpgOpenConsultationPanel from './TtrpgOpenConsultationPanel'
import TtrpgOpenOracleModelPanel from './TtrpgOpenOracleModelPanel'
import TtrpgOpenNormalizationModelPanel from './TtrpgOpenNormalizationModelPanel'
import TtrpgOpenSituationPanel from './TtrpgOpenSituationPanel'
import TtrpgOpenWorldPatchPanel from './TtrpgOpenWorldPatchPanel'
import TtrpgOpenHistoricalResponses from './TtrpgOpenHistoricalResponses'
import TtrpgOpenMemoryPanel from './TtrpgOpenMemoryPanel'
import TtrpgOpenAudioPanel from './TtrpgOpenAudioPanel'
import TtrpgNarrationListeningSettings from './TtrpgNarrationListeningSettings'
import TtrpgOpenIdentityKnowledgePanel from './TtrpgOpenIdentityKnowledgePanel'
import TtrpgOpenTableConversation from './TtrpgOpenTableConversation'
import TtrpgOpenPrivateChoicePanel from './TtrpgOpenPrivateChoicePanel'
import { useCallback,useEffect,useLayoutEffect,useRef,useState } from 'react'
import type { TtrpgPlayTablePropsV1 } from './TtrpgOpenPlayTable'
import { readTtrpgOpenHostTableV1,startTtrpgOpenTableV1,changeTtrpgOpenTableSafetyV1,
  recordTtrpgOpenTableHumanNarrationV1,repairTtrpgOpenTableHumanNarrationV1,resumeTtrpgOpenTableV1,
  confirmTtrpgOpenHostRiskV1,chooseTtrpgOpenTableConsequenceV1,recoverTtrpgOpenTableGatesV1,finishTtrpgOpenTableWindowV1,
  type TtrpgOpenHostTableViewV1 } from '../../lib/ttrpg/open-table-service'
import TtrpgOpenConsequencePanel from './TtrpgOpenConsequencePanel'
import { readTtrpgOpenSettledViewV1 } from '../../lib/ttrpg/open-read-conflict'
import { useMountedTtrpgTable } from '../../lib/ttrpg/local-table-navigation'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'


export default function TtrpgOpenHostTable(props: TtrpgPlayTablePropsV1 & { viewerKey: string; onExit: () => void }) {
 const sfDisplayCopy2=useSfDisplayCopy2()
const steps: Record<string,string> = { rule: sfDisplayCopy2.text("/source_3fa090cfa7a3d014a6f81e23"),mechanics: sfDisplayCopy2.text("/source_551b38b016712aa4ec0d195f"),effect: getSfHelperCopy().text("/source_1a6e1096b495b50d4e45157e"),time: sfDisplayCopy2.text("/source_0b4a4274c354d8b61cb1fea4"),knowledge: sfDisplayCopy2.text("/source_93c99bf321a7594351eb9816"),pressure: sfDisplayCopy2.text("/source_4b2f82ec19fa8db0d05e0da6"),situations: sfDisplayCopy2.text("/source_698a7dcb2ccb075749eaffe0"),terminal: sfDisplayCopy2.text("/source_8dad88612d1e7d9748438e41"),gates: sfDisplayCopy2.text("/source_bff9778eb05318bdd2f63e85"),narration: sfDisplayCopy2.text("/source_cfb642e274ef036087695376"),handoff: sfDisplayCopy2.text("/source_ffff432dd0cad504e609714f") }

 const sfDisplayCopy=useSfDisplayCopy()


  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [view,setView] = useState<TtrpgOpenHostTableViewV1 | null>(null),[error,setError] = useSfProjectMessageState(''),[notice,setNotice] = useSfProjectMessageState(''),[busy,setBusy] = useState(false)
  const [accepted,setAccepted] = useState(false),[draft,setDraft] = useState('')
  useMountedTtrpgTable(props.scope, props.session, view?.sequence ?? null)
  useBeforeUnload(Boolean(draft.trim()))
  const live = useRef(true),generation = useRef(0),locked = useRef(false)
  const { projectId,worldId,workId } = props.scope,sessionId = props.session.id!,viewerKey = props.viewerKey
  const authorityKey = JSON.stringify([props.session.runtimeSourceHash, props.state.ttrpg && 'authorization' in props.state.ttrpg ? props.state.ttrpg.authorization : null])
  const input = useCallback(() => ({ scope: { projectId,worldId,workId },sessionId,viewerKey }),[projectId,worldId,workId,sessionId,viewerKey])
  const refresh = useCallback(async () => {
    const token = ++generation.current
    try { const next = await readTtrpgOpenSettledViewV1(() => readTtrpgOpenHostTableV1(input()), () => live.current && token === generation.current);if (next && live.current && token === generation.current) setView(next) }
    catch (e) { if (live.current && token === generation.current) { setView(null);setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) } }
  },[input, setError])
  useLayoutEffect(() => { live.current = true;setView(null);return () => { live.current = false;generation.current += 1 } },[refresh,authorityKey])
  useEffect(() => { void refresh() },[refresh,authorityKey,props.state.lastSequence])
  const perform = async (job: () => Promise<void>) => {
    if (locked.current) return
    locked.current = true;setBusy(true);setError('');setNotice('');props.onBusyChange?.(true)
    try { await job() } catch (e) { if (live.current) setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) }
    finally {
      locked.current = false
      if (live.current) {
        setBusy(false);props.onBusyChange?.(false)
        try { await props.onChanged();await refresh() } catch (e) { setView(null);setError(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_f2275da5e596a244bebe6162", `进度暂时无法读取：${sfFeedbackP0}`, {p0: sfFeedbackP0}))(nativeSfFeedbackParameter(e, `${(String(e))}`, "string"))) }
      }
    }
  }
  const host = view?.host, op = host?.operation && tableDisplay(host.operation, lang)
  return <section className="sf-open-table" data-testid="ttrpg-open-host-table">
    <header><p className="sf-open-table-preview"><SfProjectMessage id="/source_d7eb2e89bcfaee93be220bcc" /></p><h1><SfProjectMessage id="/source_d7448feab06fb79aef7aa84d" /></h1><p>{view?.title ?? props.session.title}</p>
      <p><SfProjectMessage id="/source_d2396967af3849159893d3d3" /></p>
      <button disabled={busy} onClick={props.onExit}><SfProjectMessage id="/source_60b3d75808c078096cb702c5" /></button></header>
    <TtrpgNarrationListeningSettings key={`listening:${sessionId}:${viewerKey}`} paused={props.state.ttrpg?.product.safety.status !== 'active'}/>
    {error && <div role="alert">{error}</div>}{notice && <p role="status">{notice}</p>}
    <button disabled={busy} onClick={() => { setError('');void refresh() }}><SfProjectMessage id="/source_7c4badaa3c7ab4e0306cf1b3" /></button>
    {!view && !error && <p role="status"><SfProjectMessage id="/source_287b8bc90dfdac20f3902ba6" /></p>}
    {view && !view.started && <fieldset className="sf-open-table-card" disabled={busy}><legend>{view.continuationOpening ? <SfProjectMessage2 id="/source_b8b752588bdb335a0d78ca69" /> : <SfProjectMessage2 id="/source_4c3b9ec046082070ba1ddeb0" />}</legend>
      <p>{view.agreement.premise}</p>{view.continuationOpening && <p><SfProjectMessage id="/source_ac951290289cf91e2c9e562c" params={{p0: (view.continuationOpening.worldTurn), p1: (view.continuationOpening.interruptedCount), p2: (view.continuationOpening.unknownCount)}} /></p>}<ul>{view.agreement.consentChecklist.map(s => <li key={s}>{s}</li>)}</ul>
      <p><SfProjectMessage id="/source_cf6b5081c5b21c9c8f3d5095" params={{p0: (view.agreement.lines.join('、') || getSfHelperCopy().text("/source_dd3a4a993806c5e0b453d00e")), p1: (view.agreement.veils.join('、') || getSfHelperCopy().text("/source_dd3a4a993806c5e0b453d00e")), p2: (view.agreement.pauseSignal)}} /></p>
      <p><SfProjectMessage id="/source_780590e7bd028d5f283118bc" /></p><label><SfProjectMessage id="/source_9ff18fcbe75e48404b6eeea9" params={{p0: (<input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />)}} /></label>
      <button disabled={!accepted} onClick={() => void perform(async () => { await startTtrpgOpenTableV1({ ...input(),acceptedItemKeys: view.requiredItemKeys }) })}>{view.continuationOpening ? <SfProjectMessage2 id="/source_988f00115227aa20dc01e895" /> : <SfProjectMessage2 id="/source_bfff54c8cbb92f21b72a14a2" />}</button>
    </fieldset>}
    {host && <TtrpgOpenHistoricalResponses key={`history:${sessionId}:${viewerKey}:${props.state.lastSequence}`} input={input()} entries={host.historicalResponses ?? []} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenMemoryPanel key={`memory:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {/* Audio validates its own current owner/authorization. A table reread must not discard the original voice task or candidate. */}
    {props.state.ttrpg?.product.sessionZero.completed && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenAudioPanel key={`audio:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} paused={props.state.ttrpg.product.safety.status !== 'active'} busy={busy || !view?.sessionZeroComplete} onChanged={async () => { await props.onChanged(); await refresh() }} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenConsultationPanel key={`consultation:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenIdentityKnowledgePanel key={`identity:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} onChanged={async () => { await props.onChanged(); await refresh() }} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenBriefPanel key={`brief:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenSituationPanel key={`situation:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenEntityPanel key={`entity:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenFactPanel key={`fact:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenOracleModelPanel key={`oracle-fact:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenNormalizationModelPanel key={`normalize-fact:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenWorldPatchPanel key={`patch:${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={perform} />}
    {view?.sessionZeroComplete && props.state.ttrpg && 'openRun' in props.state.ttrpg && Boolean(props.state.ttrpg.openRun) && <TtrpgOpenTableConversation key={`${sessionId}:${viewerKey}`} input={input()} sequence={props.state.lastSequence} busy={busy} perform={job => perform(async () => { await job() })} />}
    {host && <>
      <div className="sf-open-table-toolbar"><span><SfProjectMessage id="/source_fbe669e171ddd1bf01b0382b" params={{p0: (host.worldTurn), p1: (host.stageStatus === 'closed' ? getSfHelperCopy().text("/source_3094558ac8170e4fca810c51") : getSfHelperCopy().text("/source_60011d378d5838cde8e2bf9f"))}} /></span>
        <button disabled={busy} onClick={() => void perform(async () => { await changeTtrpgOpenTableSafetyV1({ ...input(),status: view.safetyStatus === 'paused' ? 'active' : 'paused',reason: view.safetyStatus === 'paused' ? getSfHelperCopy().text("/source_07fa43b46d4397861ea13f5a") : getSfHelperCopy().text("/source_9572d23bb62bb7fe38e805ee") }) })}>{view.safetyStatus === 'paused' ? <SfProjectMessage2 id="/source_a62f55f1b6814627d8b0b61d" /> : <SfProjectMessage2 id="/source_985a0708870f849cfb0ac76d" />}</button>
        <button disabled={busy} onClick={() => void perform(async () => { await props.onCheckpoint(getSfHelperCopy().text("/source_8b982f64d0bb89906f2f02b3", {p0: `${(host.worldTurn)}`})) })}><SfProjectMessage id="/source_c6dcc93c7ff3dbaef79995f9" /></button>
      </div>
      {props.session.productReleaseId != null && <TtrpgOpenContinuationPanel input={input()} sequence={view.sequence} busy={busy} perform={perform} />}
      {host.stageStatus === 'closed' && <TtrpgOpenStageOpeningPanel input={input()} sequence={view.sequence} busy={busy} perform={perform} />}
      {view.safetyStatus === 'paused' && <p role="status"><SfProjectMessage id="/source_8ccdbf78dbd5e96f09d357b7" /></p>}
      <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_42b89a009b30193b4bee781f")}><h2><SfProjectMessage id="/source_23e1f7f6be967b7ffaaa5489" /></h2>{host.narrations.map(n => <article key={n.key}>{n.paragraphs.map((text,i) => <p key={i}>{text}</p>)}</article>)}</section>
      <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_b0f3d6c3c59b14fa9ac6c870")}><h2><SfProjectMessage id="/source_b6017511b7c2dcc4f3b27191" /></h2>{host.situations.map(s => <p key={s.key}>{tableDisplay(s, lang).title}</p>)}</section>
      {host.humanNarrationRepairs.map(operationKey => <aside className="sf-open-table-card" key={operationKey}><p><SfProjectMessage id="/source_7e4b33bc14401541c28e7c0f" /></p><button disabled={busy} onClick={() => void perform(async () => { await repairTtrpgOpenTableHumanNarrationV1({ ...input(),operationKey }) })}><SfProjectMessage id="/source_55858704d86b7a930e4ca846" /></button></aside>)}
      {op && <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_2632ec1de100f45e55779204")}><h2>{op.ruleLabel}</h2><p><SfProjectMessage id="/source_c2e785690a32189f41100038" params={{p0: (op.actorName), p1: (op.timeCostWorldTurns)}} /></p><p><SfProjectMessage id="/source_297d3e65ba2b96e679c3949f" params={{p0: (steps[op.nextStepKey ?? ''] ?? getSfHelperCopy().text("/source_8ff78e2a1a89a439c713892a"))}} /></p>
        {op.risk.privateRoll && <p><SfProjectMessage id="/source_329ef40dd6dc9ad9d9ac1507" /></p>}
        {op.ruleResult && <div aria-label={sfProjectCopy.text("/source_f4374970a6ca46cd65ae4e93")}><h3><SfProjectMessage id="/source_23532f04e1bd79b8ac518bc0" /></h3><p>{({ automatic: sfDisplayCopy.text("/source_bc17c4740c2bff2a14665433"),'critical-success': sfDisplayCopy.text("/source_e77baa59efdd48548a77a018"),'extreme-success': sfDisplayCopy.text("/source_a64be1a090d67b5365fbe8b9"),'hard-success': sfDisplayCopy.text("/source_3839f4e647558410772bfde9"),success: sfDisplayCopy.text("/source_053461ce86d265729d98285c"),'partial-success': sfDisplayCopy.text("/source_553dc98d899f39dd3c1c6153"),failure: getSfHelperCopy().text("/source_f6d42bb982b81577676a7092"),'critical-failure': sfDisplayCopy.text("/source_9b3bc71c7bc4ce89d7d36d09") } as Record<string,string>)[op.ruleResult.outcome] ?? op.ruleResult.outcome}</p>{op.ruleResult.check && <p><SfProjectMessage id="/source_af8631ec2ac557340bfa398b" params={{p0: (op.ruleResult.check.expression), p1: (op.ruleResult.check.dice.join('、')), p2: (op.ruleResult.check.modifier), p3: (op.ruleResult.check.total), p4: (op.ruleResult.check.dc)}} /></p>}</div>}
        {tableDisplay(op.risk.lines, lang).map((line,i) => <p key={i}>{line}</p>)}{op.risk.templates.map((t,i) => <div key={`${t.templateKey}:${i}`}><p><SfProjectMessage id="/source_558bc0969d0d42e3f6bcde6c" params={{p0: (tableDisplay(t, lang).when)}} /></p>{tableDisplay(t.lines, lang).map((text,n) => <p key={n}>{text}</p>)}{t.alternatives.map(a => <p key={a.alternativeKey}><SfProjectMessage id="/source_6860724f9856f33a91ab8e78" params={{p0: (a.title), p1: (tableDisplay(a.lines, lang).join(lang === 'zh-CN' ? '；' : ' · ') || getSfHelperCopy().text("/source_45a23cbc5111fa9d942e8516"))}} /></p>)}</div>)}
        {tableDisplay(op.risk.blockers, lang).map(s => <p key={s}>{s}</p>)}
        {op.status === 'awaiting-approval' && op.approvals.map(a => <div key={a.actorKey}><p><SfProjectMessage id="/source_98c2283dfafc0c2017f27f29" params={{p0: (tableDisplay(a, lang).name)}} /></p>
          <button disabled={busy || !op.risk.reviewable} onClick={() => void perform(async () => { await confirmTtrpgOpenHostRiskV1({ ...input(),operationKey: op.operationKey,actorKey: a.actorKey,riskHash: op.riskHash,decision: 'approve' }) })}><SfProjectMessage id="/source_774302e1bb82cafaba71b4da" /></button>
          <button disabled={busy} onClick={() => void perform(async () => { await confirmTtrpgOpenHostRiskV1({ ...input(),operationKey: op.operationKey,actorKey: a.actorKey,riskHash: op.riskHash,decision: 'reject' }) })}><SfProjectMessage id="/source_8f803ff84a45f3ca8a7fce8b" /></button></div>)}
        {host.privateChoiceReviews.some(r => r.disclosed) && <p role="status"><SfProjectMessage id="/source_405f8014233bff0fbc8cc4b1" /></p>}
        {op.risk.privateRoll && ['effect','knowledge'].includes(op.nextStepKey ?? '') && <TtrpgOpenPrivateChoicePanel input={input()} operationKey={op.operationKey} sequence={view.sequence} busy={busy} perform={perform} />}
        <TtrpgOpenConsequencePanel input={input()} player={host} sequence={view.sequence} busy={busy} perform={perform} />
        {op.risk.choices.map(c => <fieldset key={`${c.kind}:${c.templateKey}`} disabled={busy || !c.canChoose}><legend><SfProjectMessage id="/source_b0ae9473ea2a585102a6699d" /></legend>
          {!c.canChoose && <p><SfProjectMessage id="/source_17d836ccb1000192ddbbbeae" /></p>}{c.alternatives.map(a => <div key={a.alternativeKey}><p>{a.title}：{tableDisplay(a.lines, lang).join(lang === 'zh-CN' ? '；' : ' · ') || <SfProjectMessage2 id="/source_45a23cbc5111fa9d942e8516" />}</p><button onClick={() => void perform(async () => { await chooseTtrpgOpenTableConsequenceV1({ ...input(),operationKey: op.operationKey,kind: c.kind,templateKey: c.templateKey,alternativeKey: a.alternativeKey,riskHash: op.riskHash,...(c.disclosureHash ? { disclosureHash: c.disclosureHash } : {}) }) })}><SfProjectMessage id="/source_6dbb9760b950f10995f007de" params={{p0: (a.title)}} /></button></div>)}</fieldset>)}
        {op.isStarter && op.status === 'executing' && <button disabled={busy} onClick={() => void perform(async () => { await resumeTtrpgOpenTableV1({ ...input(),operationKey: op.operationKey }) })}><SfProjectMessage id="/source_87a075c22f38a655d65f0602" /></button>}
        {!op.isStarter && <p><SfProjectMessage id="/source_0fc798e03a78ed98557df61a" /></p>}
        {host.gateRecovery?.canAttempt && host.gateRecovery.proof && <button disabled={busy} onClick={() => void perform(async () => { await recoverTtrpgOpenTableGatesV1({ ...input(),operationKey: op.operationKey,proof: host.gateRecovery!.proof }) })}><SfProjectMessage id="/source_63b562e19998aa4e5e9a760a" /></button>}
        {op.nextStepKey === 'narration' && !op.narrationRecorded && <fieldset disabled={busy || view.safetyStatus === 'paused'}><legend><SfProjectMessage id="/source_4924f7504428b7c949de6236" /></legend><p><SfProjectMessage id="/source_a21fff8330d77d56b00e84c1" /></p>
          <label><SfProjectMessage id="/source_459e9495db4cc2bf2244e9b2" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_cfb642e274ef036087695376")} maxLength={16000} value={draft} onChange={e => setDraft(e.target.value)} />)}} /></label>
          <button disabled={!draft.trim()} onClick={() => void perform(async () => { await recordTtrpgOpenTableHumanNarrationV1({ ...input(),operationKey: op.operationKey,text: draft,reason: 'host-authored' });setDraft('');setNotice(new SfProjectCopyText("/source_43654f367d10859b255dc33d", '主持叙述已保存。')) })}><SfProjectMessage id="/source_6231a05a6b0e715806a1ef1d" /></button>
        </fieldset>}
      </section>}
      {!op && <p>{host.blockedByEntity ? <SfProjectMessage2 id="/source_f042b40c1c92baa9781b6ca4" /> : <SfProjectMessage2 id="/source_9f2a88656ec5ff55146a52cf" />}</p>}
      {!op && !host.blockedByEntity && host.epochKey && host.isEpochStarter && <button disabled={busy} onClick={() => void perform(async () => { await finishTtrpgOpenTableWindowV1(input()) })}><SfProjectMessage id="/source_602b95c16681f784ee44626c" /></button>}
    </>}
  </section>
}
