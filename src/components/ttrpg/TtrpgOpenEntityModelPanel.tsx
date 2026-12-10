import { displayTtrpgFactText } from '../../i18n/ttrpg-fact-labels'
import { renderProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyText as SfOpenMessageText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfOpenMessageState, preserveProjectUiMessage as preserveSfOpenMessage, type ProjectUiMessage as SfOpenMessageValue } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import type { TtrpgOpenEntityDeskInputV1 } from '../../lib/ttrpg/open-entity-desk'
import type { TtrpgOpenSourceRefV1 } from '../../lib/ttrpg/open-coordination'
import { readTtrpgOpenSettledViewV1 } from '../../lib/ttrpg/open-read-conflict'
import { readTtrpgOpenEntityModelDeskV1, requestTtrpgOpenEntityModelDeskV1, resumeTtrpgOpenEntityModelDeskV1,
  acceptTtrpgOpenEntityModelDeskV1, repairTtrpgOpenEntityModelDeskV1, finishTtrpgOpenEntityModelDeskV1,
  closeTtrpgOpenEntityModelWindowDeskV1 } from '../../lib/ttrpg/open-entity-model-desk'

type Desk = Awaited<ReturnType<typeof readTtrpgOpenEntityModelDeskV1>>


export default function TtrpgOpenEntityModelPanel(props: { input: TtrpgOpenEntityDeskInputV1; oracleSourceRef?: TtrpgOpenSourceRefV1;
  sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void> }) {
 const sfDisplayCopy=useSfDisplayCopy()
const kinds = { actor: 'NPC', location: sfDisplayCopy.text('/source_55b8aaed71d132f626a13a11'), item: sfDisplayCopy.text('/source_ab42f07de8c8c114c5faf0ea') }
const audiences = { public: sfDisplayCopy.text("/source_7a73baf0ce9abe54e3b5011d"), party: sfDisplayCopy.text("/source_568d56ef9f4da44592f26d6f"), private: sfDisplayCopy.text("/source_167b561dd11f5f199d3ae869"), 'gm-only': sfDisplayCopy.text("/source_9ab8b5dd3c9df866756d2b86"), restricted: sfDisplayCopy.text("/source_ca802049276986670e307c6c") }
const statuses = { prepared: sfDisplayCopy.text("/source_4cd0cefbaa10fe53773790c5"), dispatched: sfDisplayCopy.text("/source_56f084320093cbde7c674361"), succeeded: sfDisplayCopy.text("/source_c7b5e2083e303aa494eb6ea0"), failed: sfDisplayCopy.text("/source_436f26735531720e74d87ff0"), unknown: sfDisplayCopy.text("/source_d821525024e07a531bbdeff3") }

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(s => s.config), [storedPage, setPage] = useState<Desk>(null)
  const [error, setError] = useSfOpenMessageState(''), [notice, setNotice] = useSfOpenMessageState(''), [requestKey, setRequestKey] = useState('')
  const [scopeKey, setScopeKey] = useState(''), [templates, setTemplates] = useState<string[]>([]), [placements, setPlacements] = useState<string[]>([])
  const [cost, setCost] = useState('0.10'), [allowed, setAllowed] = useState(false), [reviewed, setReviewed] = useState(false)
  const [sending, setSending] = useState(false), [stopping, setStopping] = useState(false)
  const live = useRef(true), revision = useRef(0), locked = useRef(false), stopLock = useRef(false)
  const controller = useRef<AbortController | null>(null), activeRequest = useRef<string | null>(null), stopCommitted = useRef(false)
  const { scope: { projectId, worldId, workId }, sessionId, viewerKey } = props.input
  const ownerKey = [projectId, worldId, workId, sessionId, viewerKey].join(':'), currentOwner = useRef(ownerKey), pageOwner = useRef(ownerKey)
  currentOwner.current = ownerKey
  const page = pageOwner.current === ownerKey ? storedPage : null
  const displayError = pageOwner.current === ownerKey ? error : '', displayNotice = pageOwner.current === ownerKey ? notice : ''
  const stillOwned = () => live.current && currentOwner.current === ownerKey
  const oracleSession = props.oracleSourceRef?.sessionKey, oracleSequence = props.oracleSourceRef?.sequence
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const load = useCallback(async () => {
    const token = ++revision.current
    try {
      const next = await readTtrpgOpenSettledViewV1(() => readTtrpgOpenEntityModelDeskV1({ ...input(), ...(requestKey ? { requestKey } : {}) }), () => live.current && currentOwner.current === ownerKey && token === revision.current)
      if (next !== undefined && live.current && currentOwner.current === ownerKey && token === revision.current) { pageOwner.current = ownerKey; setPage(next) }
    } catch (cause) { if (live.current && currentOwner.current === ownerKey && token === revision.current) { pageOwner.current = ownerKey; setPage(null); setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : new SfOpenMessageText("/source_0585538629863a753ce66532",'读取本次 AI 起草失败，请保留原记录。')) } }
  }, [input, requestKey, ownerKey, setError])
  useEffect(() => {
    live.current = true; locked.current = false; stopLock.current = false; stopCommitted.current = false
    setPage(null); setError(''); setNotice(''); setRequestKey(''); setSending(false); setStopping(false)
    return () => { live.current = false; revision.current += 1; controller.current?.abort(); activeRequest.current = null }
  }, [input, setError, setNotice])
  useEffect(() => { void load(); return () => { revision.current += 1 } }, [load, props.sequence])
  useEffect(() => { setScopeKey(''); setTemplates([]); setPlacements([]) }, [input, oracleSession, oracleSequence])
  useEffect(() => { setAllowed(false); setReviewed(false) }, [input, config, cost, scopeKey, templates, placements, oracleSession, oracleSequence, props.sequence])
  useEffect(() => { setReviewed(false) }, [requestKey, page?.request?.candidate?.candidateHash])
  const act = (job: () => Promise<unknown>, success: SfOpenMessageValue) => props.perform(async () => {
    if (locked.current) return
    locked.current = true; stopCommitted.current = false; setError(''); setNotice('')
    try { await job(); if (stillOwned() && !stopCommitted.current) { setNotice(success); setReviewed(false) } }
    catch (cause) { if (stillOwned() && !stopCommitted.current) setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : new SfOpenMessageText("/source_f58560e4c9c3dd077ba3a718",'本次操作尚未完成，请保留原记录。')) }
    finally { if (stillOwned()) { locked.current = false; await load() } }
  })
  const catalog = page?.catalog.filter(d => d.oracleSourceRef.sessionKey === oracleSession && d.oracleSourceRef.sequence === oracleSequence) ?? []
  const selected = catalog.find(d => d.scope.scopeKey === scopeKey), request = page?.request, candidate = request?.candidate
  const disabled = props.busy || stopping || Boolean(page && page.sequence !== props.sequence)
  const toggle = (key: string, values: string[], update: (v: string[]) => void) => update(values.includes(key) ? values.filter(v => v !== key) : [...values, key].sort())
  const send = (resume = false) => act(async () => {
    const abort = new AbortController(); controller.current = abort; stopCommitted.current = false
    activeRequest.current = resume && request ? request.requestKey : null; setSending(true)
    try {
      if (resume && request) await resumeTtrpgOpenEntityModelDeskV1({ ...input(), requestKey: request.requestKey, aiConfig: config, signal: abort.signal })
      else {
        if (!page || !selected || !allowed || !templates.length) throw new SfProjectCopyError("/source_782d996aa775e32d0aaf1e17", '请先选择本次原咨询、披露范围及模板，并确认预算。')
        await requestTtrpgOpenEntityModelDeskV1({ ...input(), aiConfig: config, signal: abort.signal,
          expectedSequence: page.sequence, submissionKey: crypto.randomUUID(), maximumCostUsd: Number(cost), decision: 'request-this-entity-draft',
          selection: { schema: 'storyforge.ttrpg-open-entity-model-selection', version: 1,
            oracleSourceRef: selected.oracleSourceRef, scope: selected.scope, epochInputRevision: selected.epochInputRevision,
            templateKeys: templates, placementRefs: placements },
          onPrepared: key => { if (stillOwned()) { activeRequest.current = key; setPage(null); setRequestKey(key); setReviewed(false) } } })
      }
    } finally { if (controller.current === abort) controller.current = null; if (stillOwned()) { activeRequest.current = null; setSending(false); setAllowed(false) } }
  }, new SfOpenMessageText("/source_24f2f0b6508e9c874795b7ac",'原回答已处理，请审阅保存的候选；尚未采用计划或创建对象。'))
  const stop = async () => {
    if (stopLock.current || !activeRequest.current) return
    const abort = controller.current
    stopLock.current = true; setStopping(true); setError('')
    try {
      await finishTtrpgOpenEntityModelDeskV1({ ...input(), requestKey: activeRequest.current, decision: 'discard-this-entity-request-and-close-window' })
      if (stillOwned()) { stopCommitted.current = true; setNotice(new SfOpenMessageText("/source_ae24e073ef9212e1ee0dfb8f",'本次 AI 起草已放弃，原咨询已结束；原回答及费用记录保留，没有创建对象。')) }
    } catch (cause) { if (stillOwned()) setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : new SfOpenMessageText("/source_fe4b7c733ee93791495a5b86",'原停止回执尚未保存，请读取进度。')) }
    finally { abort?.abort(); if (stillOwned()) { stopLock.current = false; setStopping(false); await load() } }
  }
  if (!page && !displayError && !sending) return null
  return <section data-testid="ttrpg-open-entity-model-desk" aria-label={sfProjectCopy.text("/source_e48417d9ab13aa8315a17c4b")}><h3><SfProjectMessage id="/source_b49813a31cb763a0b2c0a91e" /></h3>
    <p><SfProjectMessage id="/source_00ec3c48d581ad68013156cd" /></p>
    {displayError && <p role="alert">{displayError}</p>}{displayNotice && <p role="status">{displayNotice}</p>}
    <button disabled={props.busy} onClick={() => { setError(''); setReviewed(false); void load() }}><SfProjectMessage id="/source_82707e627b052a25e184dff7" /></button>
    {page?.budget && <p><SfProjectMessage id="/source_c6fd79d57bd55356136f6fb6" params={{p0: (page.budget.remainingCalls), p1: (page.budget.remainingCostUsd.toFixed(2))}} /></p>}
    {page?.canRequest && <fieldset disabled={disabled}><legend><SfProjectMessage id="/source_3aa61e2643f6cd877689b91f" /></legend>
      {!props.oracleSourceRef && <p><SfProjectMessage id="/source_bbc03fc62ffdc2599c184ffc" /></p>}
      <label><SfProjectMessage id="/source_560b3b04652fe34aa19584c7" params={{p0: (<select aria-label={sfProjectCopy.text("/source_7e68ec343dcba02d541bb9e5")} value={scopeKey} onChange={e => { setScopeKey(e.target.value); setTemplates([]); setPlacements([]) }}>
        <option value=""><SfProjectMessage id="/source_7b11fbe12bd18adc6ecdc429" /></option>{catalog.map(d => <option key={d.scope.scopeKey} value={d.scope.scopeKey}>{audiences[d.scope.audience]}{d.recipientNames.length ? `：${d.recipientNames.join('、')}` : ''}</option>)}</select>)}} /></label>
      {selected && <>
        <p><SfProjectMessage id="/source_10de922500ad720461f9f104" /></p>
        <fieldset><legend><SfProjectMessage id="/source_6060d36e04599229d2df858d" /></legend>{selected.templates.map((t, index) => <label key={t.key}><SfProjectMessage id="/source_745bc8b7ce08269f644c4d71" params={{p0: (<input type="checkbox" data-testid={`entity-ai-template-${t.key}`} aria-label={sfProjectCopy2.text("/source_612bc2efe42c69dfb30c1aca", {p0: (`${(index + 1)}`), p1: (`${(kinds[t.kind])}`)})} disabled={!templates.includes(t.key) && templates.length >= 32} checked={templates.includes(t.key)} onChange={() => toggle(t.key, templates, setTemplates)} />), p1: (kinds[t.kind]), p2: (t.description), p3: (t.remaining), p4: (t.instanceCost)}} /></label>)}</fieldset>
        <fieldset><legend><SfProjectMessage id="/source_b899337c0be81f7ac2b9f236" /></legend>{selected.placements.map(t => <label key={t.key}><input type="checkbox" data-testid={`entity-ai-placement-${t.key}`} aria-label={sfProjectCopy2.text("/source_63b63e405c9f030a5c79cffd", {p0: (`${(t.use === 'location' ? sfDisplayCopy.text('/source_55b8aaed71d132f626a13a11') : sfDisplayCopy.text('/source_7a458d60bf6094003a78a1e8'))}`), p1: (`${(t.name)}`)})} disabled={!placements.includes(t.key) && placements.length >= 64} checked={placements.includes(t.key)} onChange={() => toggle(t.key, placements, setPlacements)} />{t.use === 'location' ? <SfProjectMessage3 id="/source_55b8aaed71d132f626a13a11" /> : <SfProjectMessage2 id="/source_7a458d60bf6094003a78a1e8" />}：{t.name}</label>)}</fieldset>
      </>}
      <label><SfProjectMessage id="/source_cb48f7297300c9df7816977c" params={{p0: (<input aria-label={sfProjectCopy.text("/source_96541be1b2504d76439a4584")} type="number" min="0" max="1000" step="0.01" value={cost} onChange={e => setCost(e.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_3e599cedfbdb17604c2509d3" params={{p0: (<input type="checkbox" checked={allowed} onChange={e => setAllowed(e.target.checked)} />)}} /></label>
      <button disabled={!allowed || !selected || !templates.length || !cost.trim() || !Number.isFinite(Number(cost)) || Number(cost) < 0} onClick={() => void send()}><SfProjectMessage id="/source_abdb8cd0e99fae6ed41016a0" /></button>
    </fieldset>}
    {page && !page.canRequest && <p>{renderProjectUiMessage(preserveSfOpenMessage(page.presentation.unavailable, page.unavailable))()}</p>}
    {sending && <p role="status">{activeRequest.current ? <SfProjectMessage2 id="/source_3bd7740ec75fff1a5fd1f943" /> : <SfProjectMessage2 id="/source_a358d1167b0d9f7ea4b92a09" />}</p>}
    {sending && activeRequest.current && <aside><p><SfProjectMessage id="/source_b1a4f1e297e4524b04c652b0" /></p><button disabled={stopping} onClick={() => void stop()}><SfProjectMessage id="/source_4fb22e2de1241d60dedf3101" /></button></aside>}
    {Boolean(page?.requests.length) && <label><SfProjectMessage id="/source_81d4071835fd7daf35d3c863" params={{p0: (<select aria-label={sfProjectCopy.text("/source_55db8f5376b86edb8a34934f")} disabled={props.busy} value={requestKey || request?.requestKey || ''} onChange={e => { revision.current += 1; setPage(null); setReviewed(false); setRequestKey(e.target.value) }}>
      {page!.requests.map((r, index) => <option key={r.requestKey} value={r.requestKey}><SfProjectMessage id="/source_37744792a70e7233eabf985a" params={{p0: (index + 1), p1: (audiences[r.audience]), p2: (statuses[r.status])}} /></option>)}</select>)}} /></label>}
    {request && <section aria-label={sfProjectCopy.text("/source_65f36e10aebd8ea666696cbc")}><p>{statuses[request.status]}</p>
      {request.modelIdentity && <p><SfProjectMessage id="/source_495a4c8e64e53cc98d940ac9" params={{p0: (request.modelIdentity.provider), p1: (request.modelIdentity.model)}} /></p>}
      {!request.local && <p><SfProjectMessage id="/source_3736481ddd64ea7a162d5506" /></p>}
      {request.canResume && <button disabled={disabled} onClick={() => void send(true)}><SfProjectMessage id="/source_430e8ece4b08b0e6c4db4297" /></button>}
      {(request.canRepairResponse || request.canRepairAdoption || request.canRepairStop) && <button disabled={disabled} onClick={() => void act(() => repairTtrpgOpenEntityModelDeskV1({ ...input(), requestKey: request.requestKey }), new SfOpenMessageText("/source_bb8873f1ac2ba30dceedd793",'原请求回执已补齐；没有重新发送或创建对象。'))}><SfProjectMessage id="/source_1d52966086f56ef725cedc6f" /></button>}
      {request.adopted && <p><SfProjectMessage id="/source_2bf0a2ac60190183500fb070" /></p>}
      {candidate && <section aria-label={sfProjectCopy.text("/source_6e7aafa63d6d105b93e61cba")}><h4><SfProjectMessage id="/source_55f7f6dbd0921bfbe95a9175" /></h4><p><SfProjectMessage id="/source_57b51468eab13ea6811b3f80" params={{p0: (audiences[candidate.audience]), p1: (candidate.recipients.length ? `（${candidate.recipients.join('、')}）` : '')}} /></p>
        {candidate.items.map((proposal, index) => <article key={index}><h4>{kinds[proposal.kind]}：{proposal.name}</h4><p>{proposal.description}</p>
          {proposal.parameterValues.map((value, parameter) => <p key={parameter}><SfProjectMessage id="/source_15fc20aeefca1585ff850176" params={{p0: (parameter + 1), p1: (value)}} /></p>)}<p>{displayTtrpgFactText(page!.presentation.placements[index])}</p></article>)}
        {!candidate.items.length && <p><SfProjectMessage id="/source_cf5939cbef776b7c0c0fdf48" /></p>}
        {candidate.status === 'blocked' && <p><SfProjectMessage id="/source_c013b1bb7de66167d708cef4" /></p>}
        {request.canAdopt && <><label><SfProjectMessage id="/source_f8704af9e550045910e752f9" params={{p0: (<input type="checkbox" checked={reviewed} disabled={disabled} onChange={e => setReviewed(e.target.checked)} />)}} /></label>
          <button disabled={disabled || !reviewed} onClick={() => void act(() => acceptTtrpgOpenEntityModelDeskV1({ ...input(), requestKey: request.requestKey, candidateHash: candidate.candidateHash, decision: 'reviewed-this-model-entity-candidate' }), new SfOpenMessageText("/source_1cbbd84e1242f8898b8c07ab",'本候选已保存为待确认计划；尚未创建对象，请分别确认。'))}><SfProjectMessage id="/source_e5c589b2b4266a8dbc386bb8" /></button></>}
      </section>}
      {request.canFinish && !sending && <button disabled={disabled} onClick={() => void act(() => finishTtrpgOpenEntityModelDeskV1({ ...input(), requestKey: request.requestKey, decision: 'discard-this-entity-request-and-close-window' }), new SfOpenMessageText("/source_40b7092f40b9727cd2d22976",'原候选已放弃，本次咨询已结束，原回答与费用记录保留。'))}><SfProjectMessage id="/source_0eeff1786eda7dbbbe38a96a" /></button>}
    </section>}
    {page?.closeWindowEpochKey && !sending && <button disabled={disabled} onClick={() => void act(() => closeTtrpgOpenEntityModelWindowDeskV1({
      ...input(), epochKey: page.closeWindowEpochKey!, decision: 'close-this-consultation-and-discard-unused-ai-drafts',
    }), new SfOpenMessageText("/source_b9cb65778df6ca46504f02ed",'本次咨询已结束，未采用的 AI 草稿已放弃，原回答与费用记录保留。'))}><SfProjectMessage id="/source_972082c072d8f4d3611ea2f6" /></button>}
  </section>
}
