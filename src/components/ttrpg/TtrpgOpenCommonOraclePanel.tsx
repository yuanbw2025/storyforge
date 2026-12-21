import { useTranslation as useDeskLanguage } from '../../i18n'
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import type {ProjectUiMessage as SfFeedbackMessage} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import type { TtrpgOpenFactDeskInputV1 } from '../../lib/ttrpg/open-fact-desk'
import { readTtrpgOpenSettledViewV1 } from '../../lib/ttrpg/open-read-conflict'
import { readTtrpgOpenCommonOracleDeskV1 as read, requestTtrpgOpenCommonOracleDeskV1 as requestCandidate,
  resumeTtrpgOpenCommonOracleDeskV1 as resume, reviewTtrpgOpenCommonOracleDeskV1 as review, repairTtrpgOpenCommonOracleDeskV1 as repair,
  finishTtrpgOpenCommonOracleDeskV1 as finish, closeTtrpgOpenCommonOracleDeskV1 as close, archiveTtrpgOpenCommonOracleDeskV1 as archive } from '../../lib/ttrpg/open-common-oracle-desk'
import { getTtrpgFactLabels } from '../../i18n/ttrpg-fact-labels'

type Page = Awaited<ReturnType<typeof read>>
type Review = Parameters<typeof review>[0]
type Choice = { decision: '' | 'adopt' | 'discard'; reason: string }

export default function TtrpgOpenCommonOraclePanel(props: { input: TtrpgOpenFactDeskInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void> }) {
 const sfDisplayCopy=useSfDisplayCopy()
const statuses = { authorized: sfDisplayCopy.text("/source_e4423e7b75968f3c218d4520"), prepared: sfDisplayCopy.text("/source_4cd0cefbaa10fe53773790c5"), dispatched: sfDisplayCopy.text("/source_56f084320093cbde7c674361"), succeeded: sfDisplayCopy.text("/source_c7b5e2083e303aa494eb6ea0"), failed: sfDisplayCopy.text("/source_436f26735531720e74d87ff0"), unknown: sfDisplayCopy.text("/source_58380883d7b050e82699de4e") }

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
  const { lang: deskLocale } = useDeskLanguage()
  const { audiences } = getTtrpgFactLabels()

  const { sessionId, viewerKey, scope: { projectId, worldId, workId } } = props.input
  const config = useAIConfigStore(state => state.config), owner = `${projectId}:${worldId}:${workId}:${sessionId}:${viewerKey}`
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const currentOwner = useRef(owner), pageOwner = useRef(owner), live = useRef(true), revision = useRef(0), lock = useRef(false), stopLock = useRef(false), stopped = useRef(false)
  const controller = useRef<AbortController | null>(null), activeRequest = useRef<string | null>(null), previousCandidate = useRef<string | null>(null)
  currentOwner.current = owner
  const [stored, setPage] = useState<Page>(null), [requestKey, setRequestKey] = useState(''), [selectedKey, setSelected] = useState(''), [cost, setCost] = useState('0.10')
  const [allowed, setAllowed] = useState(false), [reviewed, setReviewed] = useState(false), [interpretation, setInterpretation] = useState<'' | 'accept' | 'reject'>('')
  const [reason, setReason] = useState(''), [choices, setChoices] = useState<Record<number, Choice>>({}), [retry, setRetry] = useState<{ owner: string; value: Review } | null>(null)
  const [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState(''), [working, setWorking] = useState(false), [sending, setSending] = useState(false), [stopping, setStopping] = useState(false)
  const page = pageOwner.current === owner ? stored : null, request = page?.request, candidate = request?.candidate
  const originalReview = retry?.owner === owner ? retry.value : null, owns = () => live.current && currentOwner.current === owner
  const load = useCallback(async () => {
    const token = ++revision.current
    try {
      const next = await readTtrpgOpenSettledViewV1(() => read({ ...input(), ...(requestKey ? { requestKey } : {}) }, deskLocale), () => live.current && currentOwner.current === owner && token === revision.current)
      if (next !== undefined && live.current && currentOwner.current === owner && token === revision.current) { pageOwner.current = owner; setPage(next) }
    } catch (cause) {
      if (live.current && currentOwner.current === owner && token === revision.current) { pageOwner.current = owner; setPage(null); setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_8f2f61d6c228062aacc3d62c", '读取共同事实进度失败，请保留原记录。'))) }
    }
  }, [input, owner, requestKey, setError, deskLocale])
  useEffect(() => {
    live.current = true; lock.current = false; stopLock.current = false; stopped.current = false
    setPage(null); setRequestKey(''); setSelected(''); setCost('0.10'); setAllowed(false); setReviewed(false); setRetry(null); setError(''); setNotice(''); setSending(false); setStopping(false); setWorking(false)
    return () => { live.current = false; revision.current += 1; controller.current?.abort(); activeRequest.current = null }
  }, [input, setError, setNotice])
  useEffect(() => { void load(); return () => { revision.current += 1 } }, [load, props.sequence])
  useEffect(() => { setAllowed(false); setReviewed(false) }, [input, config, cost, selectedKey, props.sequence])
  useEffect(() => { previousCandidate.current = null; setChoices({}); setInterpretation(''); setReason(''); setReviewed(false); setRetry(null) }, [input, requestKey])
  useEffect(() => {
    if (!candidate?.candidateHash || previousCandidate.current === candidate.candidateHash) return
    previousCandidate.current = candidate.candidateHash; setChoices({}); setInterpretation(''); setReason(''); setReviewed(false); setRetry(null)
  }, [candidate?.candidateHash])
  const act = (job: () => Promise<unknown>, success: SfFeedbackMessage) => props.perform(async () => {
    if (lock.current || !owns()) return
    lock.current = true; stopped.current = false; setWorking(true); setError(''); setNotice('')
    try { await job(); if (owns() && !stopped.current) { setNotice(success); setReviewed(false) } }
    catch (cause) { if (owns() && !stopped.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_c0584ef61d9ed201bb178ae9", '原操作尚未完成，请读取进度。'))) }
    finally { if (owns()) { await load(); lock.current = false; setWorking(false) } }
  })
  const selected = page?.catalog.find(row => `${row.oracleSourceRef.sessionKey}:${row.oracleSourceRef.sequence}` === selectedKey)
  const disabled = props.busy || working || stopping || Boolean(page && page.sequence !== props.sequence)
  const send = (continueOriginal = false) => act(async () => {
    const abort = new AbortController(); controller.current = abort; activeRequest.current = continueOriginal && request ? request.requestKey : null; setSending(true)
    try {
      if (continueOriginal && request) await resume({ ...input(), requestKey: request.requestKey, aiConfig: config, signal: abort.signal })
      else {
        if (!page || !selected || !allowed) throw new SfProjectCopyError("/source_3d4d999d1a2599f4341734f5", '请明确核对本次共同资料、原咨询与一次预留上限。')
        await requestCandidate({ ...input(), ...selected, expectedSequence: page.sequence, submissionKey: crypto.randomUUID(), maximumCostUsd: Number(cost),
          decision: 'request-this-one-common-oracle-candidate', aiConfig: config, signal: abort.signal, onAuthorized: key => {
            if (!owns()) throw new SfProjectCopyError("/source_6e75b1d5f3875120ca38adef", '身份已变化，原授权已保留；不会继续发送。')
            activeRequest.current = key; setPage(null); setRequestKey(key); setReviewed(false)
          } })
      }
    } finally {
      if (controller.current === abort) controller.current = null
      if (owns()) { activeRequest.current = null; setSending(false); setAllowed(false) }
    }
  }, new SfFeedbackText("/source_f6716caffa7454d4ef8a5bfa", '原共同回答已保存为候选；请逐项审阅，事实尚未自动确认。'))
  const stop = async () => {
    if (stopLock.current || !activeRequest.current || !owns()) return
    const abort = controller.current; stopLock.current = true; setStopping(true); setError('')
    let saved = false
    try {
      await finish({ ...input(), requestKey: activeRequest.current, decision: 'discard-this-common-oracle-request-and-close-window' }); saved = true
      if (owns()) { stopped.current = true; setNotice(new SfProjectCopyText("/source_14c73c08eba48616ab164128", '原共同请求已明确停止，窗口已结束；回答及可能费用保留。')) }
    } catch (cause) { if (owns()) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_d4d0bebdb321cb2faad00aa3", '停止决定尚未保存，请读取后重试。'))) }
    finally { if (saved) abort?.abort(); if (owns()) { stopLock.current = false; setStopping(false); await load() } }
  }
  const facts = candidate?.facts, choicesReady = Boolean(facts && interpretation && (interpretation !== 'reject' || reason.trim())
    && facts.every(row => choices[row.index]?.decision && (choices[row.index].decision !== 'discard' || choices[row.index].reason.trim())
      && (interpretation !== 'reject' || choices[row.index].decision === 'discard')))
  const submit = () => {
    if (!candidate || !request || !choicesReady || !reviewed || !interpretation || lock.current) return
    const value: Review = { ...input(), requestKey: request.requestKey, candidateHash: candidate.candidateHash, interpretationDecision: interpretation,
      interpretationReason: interpretation === 'reject' ? reason.trim() : null, decision: 'reviewed-this-original-common-oracle-candidate',
      choices: facts!.map(row => ({ proposalIndex: row.index, decision: choices[row.index].decision as 'adopt' | 'discard', reason: choices[row.index].decision === 'discard' ? choices[row.index].reason.trim() : null })) }
    setRetry({ owner, value })
    return act(async () => { await review(value); if (owns()) setRetry(null) }, new SfFeedbackText("/source_afc23ca315e009c2b4a8e25e", '共同解释及逐项决定已保存；只有明确采用的事实进入本局。'))
  }
  if (!page && !(pageOwner.current === owner && error) && !sending && !originalReview) return null
  const displayedFacts = candidate?.facts ?? request?.review?.facts
  return <details className="sf-open-table-card sf-open-fact-desk" data-testid="ttrpg-open-common-oracle-desk"><summary><SfProjectMessage id="/source_b4df75d01819f713fb1c535c" /></summary>
    <p><SfProjectMessage id="/source_9629a6beea0c61bd9bc31bb0" /></p>
    {pageOwner.current === owner && error && <p role="alert">{error}</p>}{pageOwner.current === owner && notice && <p role="status">{notice}</p>}
    <button disabled={props.busy || working || sending} onClick={() => { setError(''); setReviewed(false); void load() }}><SfProjectMessage id="/source_1dda90c0c723d5f4d2531e9e" /></button>
    {page?.canRequest && <fieldset disabled={disabled}><legend><SfProjectMessage id="/source_268fde777154fa85408fcf00" /></legend>
      <label><SfProjectMessage id="/source_48d8043aec2064a1ece6c80f" params={{p0: (<select aria-label={sfProjectCopy.text("/source_6aef805aa6e37d76967dac04")} value={selectedKey} onChange={event => { setSelected(event.target.value); setAllowed(false) }}>
        <option value=""><SfProjectMessage id="/source_9df4436e915fea62beb0d16e" /></option>{page.catalog.map(row => <option key={`${row.oracleSourceRef.sessionKey}:${row.oracleSourceRef.sequence}`} value={`${row.oracleSourceRef.sessionKey}:${row.oracleSourceRef.sequence}`}>{row.question}（{audiences[row.audience]}）</option>)}</select>)}} /></label>
      {selected && <section aria-label={sfProjectCopy.text("/source_bce70cd008ae259545a56a07")}><p><SfProjectMessage id="/source_1e867387e8f0bc06b897a2f4" params={{p0: (selected.result)}} /></p><p><SfProjectMessage id="/source_7d43353f3f1d806b06141db2" params={{p0: (audiences[selected.audience]), p1: (selected.recipients.join('、'))}} /></p>
        {selected.entities.map((row, index) => <p key={index}><SfProjectMessage id="/source_fdd4ff2dd00cb524c3d25372" params={{p0: (row.name)}} /></p>)}
        {selected.facts.map((text, index) => <p key={index}><SfProjectMessage id="/source_84bc58da5d588827a6caf0a1" params={{p0: (text)}} /></p>)}
        <p><SfProjectMessage id="/source_d3715b732ba5c915e109d373" /></p></section>}
      <label><SfProjectMessage id="/source_e39112cc89c2b18de98ad370" params={{p0: (<input aria-label={sfProjectCopy.text("/source_7e5ddaf65e66d9f1d3f6a852")} type="number" min="0" max={page.maximumCostUsd} step="0.01" value={cost} onChange={event => setCost(event.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_48dad21abd792216501eed17" params={{p0: (<input type="checkbox" checked={allowed} onChange={event => setAllowed(event.target.checked)} />)}} /></label>
      <button disabled={!selected || !allowed || !cost.trim() || !Number.isFinite(Number(cost)) || Number(cost) < 0 || Number(cost) > page.maximumCostUsd} onClick={() => void send()}><SfProjectMessage id="/source_098b8c1a4ca36aecab87eea6" /></button>
    </fieldset>}
    {page && !page.canRequest && <p>{page.unavailable}</p>}
    {sending && <p role="status">{activeRequest.current ? <SfProjectMessage2 id="/source_3120ce779e21492d0fcde481" /> : <SfProjectMessage2 id="/source_25c64fe66324cdb91659c26c" />}</p>}
    {sending && activeRequest.current && <aside><p><SfProjectMessage id="/source_edeaea405ecb9595ad7b6683" /></p><button disabled={stopping} onClick={() => void stop()}><SfProjectMessage id="/source_f1d1c37ca4da37b2a7d4954a" /></button></aside>}
    {Boolean(page?.requests.length) && <label><SfProjectMessage id="/source_c5f13e55482aca8fc8163a2a" params={{p0: (<select aria-label={sfProjectCopy.text("/source_57cf5c22739373e6632f0e3d")} disabled={props.busy || working || sending || stopping} value={requestKey || request?.requestKey || ''}
      onChange={event => { revision.current += 1; setPage(null); setRequestKey(event.target.value); setReviewed(false); setRetry(null) }}>{page!.requests.map((row, index) => <option key={row.requestKey} value={row.requestKey}><SfProjectMessage id="/source_57a6b00f5cd86d968aa6e7fa" params={{p0: (index + 1), p1: (audiences[row.audience]), p2: (statuses[row.status]), p3: (row.closed ? getSfHelperCopy().text("/source_2368554a8eb7e5c80aeccebb") : '')}} /></option>)}</select>)}} /></label>}
    {request && <section aria-label={sfProjectCopy.text("/source_935946f8d27f66fc42d99f83")}><p>{statuses[request.status]} · {request.oracle}</p><p><SfProjectMessage id="/source_4f1b16e907770da30643932e" params={{p0: (request.modelIdentity.provider), p1: (request.modelIdentity.model)}} /></p>
      <p><SfProjectMessage id="/source_e49c7e78162355b2a5b6fc42" params={{p0: (audiences[request.audience]), p1: (request.recipients.join('、'))}} /></p>
      {request.failure && <p>{request.failure}</p>}
      {request.source && <section aria-label={sfProjectCopy.text("/source_a2ec2aa8b8d2fe82ce9a0c87")}><h4><SfProjectMessage id="/source_4492c1e289bb81d8a733e401" /></h4>
        {request.source.entities.map((row, index) => <p key={index}><SfProjectMessage id="/source_588919731df35d1b641b97e4" params={{p0: (row.name)}} /></p>)}
        {request.source.facts.map((text, index) => <p key={index}><SfProjectMessage id="/source_89a3858e18a4c5e3d14045c1" params={{p0: (text)}} /></p>)}
      </section>}
      {!request.source && request.status !== 'authorized' && <p><SfProjectMessage id="/source_f327be6f76c82004cbea4375" /></p>}
      {request.usage && <p><SfProjectMessage id="/source_6caf09935f0fc8a9e2c24e4b" params={{p0: (request.usage.actualCostUsd === null ? getSfHelperCopy().text("/source_caa726d17fc064b96d2f64f7") : getSfHelperCopy().text("/source_f514f4de1a5a86c22fa41e00",{p0:(`${(request.usage.actualCostUsd)}`)}))}} /></p>}
      {!request.local && <p><SfProjectMessage id="/source_dcdc2aec2371967073b6b90b" /></p>}
      {request.historicalResponse && <details aria-label={sfProjectCopy.text("/source_aa04d992e4e1f68aa38bf599")}><summary><SfProjectMessage id="/source_50b9272c36625bb6037029d2" /></summary><pre>{request.historicalResponse.text}</pre><p><SfProjectMessage id="/source_239c1c862fa758564f72cbbf" /></p></details>}
      {request.archived && <p><SfProjectMessage id="/source_5ac42959fd7e5d23b4bb7ba9" /></p>}
      {request.canResume && <button disabled={disabled} onClick={() => void send(true)}><SfProjectMessage id="/source_477fbcaf4933f3ce551afcb6" /></button>}
      {(request.canRepairResponse || request.canRepairReview || request.canRepairStop) && <button disabled={disabled} onClick={() => void act(() => repair({ ...input(), requestKey: request.requestKey }), new SfFeedbackText("/source_36ee51aa74ec19b711538e82", '原共同回执已核对补齐，没有重新发送。'))}><SfProjectMessage id="/source_55ca562a88ce33e55ceac466" /></button>}
      {(candidate || request.review) && <section aria-label={sfProjectCopy.text("/source_3f86e710ce985d54aec14405")}><h4><SfProjectMessage id="/source_569593ac6924386a1a031248" /></h4><p>{candidate?.interpretation ?? request.review?.interpretation ?? <SfProjectMessage2 id="/source_d904365a9862776e55e9d7bb" />}</p>
        {displayedFacts?.map(row => <article key={row.index}><h4><SfProjectMessage id="/source_6d1c55ded08764ccc99e8d85" params={{p0: (row.index + 1)}} /></h4><p>{row.detail}</p><p>{row.subject} · {row.predicate}{row.object ? ` · ${row.object}` : ''}：{row.value}</p>
          <p><SfProjectMessage id="/source_ff510e2ce871389353158906" params={{p0: (audiences[row.audience]), p1: (row.recipients.length ? `（${row.recipients.join('、')}）` : ''), p2: (row.sources.join('；') || getSfHelperCopy().text("/source_dd5f35b784528072afcfd1d9"))}} /></p>
          {row.supersedes && <p><SfProjectMessage id="/source_11be5852bc02dd1c4eda3fe5" params={{p0: (row.supersedes), p1: (row.supersedeReason)}} /></p>}
          {request.canReview && <fieldset disabled={disabled || Boolean(originalReview)}><legend><SfProjectMessage id="/source_68aac12d274baf77c70b648d" params={{p0: (row.index + 1)}} /></legend>
            <select aria-label={sfProjectCopy2.text("/source_8019487ba79d28d5086799c2", {p0: (`${(row.index + 1)}`)})} value={choices[row.index]?.decision ?? ''} onChange={event => { setChoices(value => ({ ...value, [row.index]: { decision: event.target.value as Choice['decision'], reason: value[row.index]?.reason ?? '' } })); setReviewed(false) }}>
              <option value=""><SfProjectMessage id="/source_61b08fed02dffb0b54928d42" /></option><option value="adopt" disabled={interpretation === 'reject'}><SfProjectMessage id="/source_747a6d48254bdd5327d1ab75" /></option><option value="discard"><SfProjectMessage id="/source_a5f568e251e1cecb19a67a11" /></option></select>
            {choices[row.index]?.decision === 'discard' && <textarea aria-label={sfProjectCopy2.text("/source_268a9222fcfac27ceae3817d", {p0: (`${(row.index + 1)}`)})} maxLength={2000} value={choices[row.index].reason} onChange={event => { setChoices(value => ({ ...value, [row.index]: { ...value[row.index], reason: event.target.value } })); setReviewed(false) }} />}
          </fieldset>}
          {request.review?.choices.find(choice => choice.proposalIndex === row.index) && <p><SfProjectMessage id="/source_800e6ce0d13b0ef76062019d" params={{p0: (request.review.choices.find(choice => choice.proposalIndex === row.index)!.decision === 'adopt' ? getSfHelperCopy().text("/source_6f6004072ae719c784673f59") : getSfHelperCopy().text("/source_84050303b1022b755c07f3c0")), p1: (request.review.choices.find(choice => choice.proposalIndex === row.index)!.reason)}} /></p>}
        </article>)}
        {displayedFacts?.length === 0 && <p><SfProjectMessage id="/source_849b33ac31e95a836ad23ec5" /></p>}
        {request.canReview && <fieldset disabled={disabled || Boolean(originalReview)}><legend><SfProjectMessage id="/source_54de355900d401124406ffc4" /></legend>
          <label><SfProjectMessage id="/source_1e1bf666385c58189f526b19" params={{p0: (<select aria-label={sfProjectCopy.text("/source_53687d39f7dd2097b7a98c0e")} value={interpretation} onChange={event => { const value = event.target.value as typeof interpretation; setInterpretation(value); setReviewed(false)
            if (value === 'reject') setChoices(rows => Object.fromEntries(Object.entries(rows).map(([key, row]) => [key, row.decision === 'adopt' ? { ...row, decision: '' } : row]))) }}>
            <option value=""><SfProjectMessage id="/source_61b08fed02dffb0b54928d42" /></option><option value="accept"><SfProjectMessage id="/source_fec01340fa4a4d1b5531891e" /></option><option value="reject"><SfProjectMessage id="/source_27c22006d01382c280a555b9" /></option></select>)}} /></label>
          {interpretation === 'reject' && <label><SfProjectMessage id="/source_00f6ea9af14b831321f70f49" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_36d8e80a26c099a0f12cb54f")} maxLength={2000} value={reason} onChange={event => { setReason(event.target.value); setReviewed(false) }} />)}} /></label>}
          <label><SfProjectMessage id="/source_96fdf0896cc4faffac45c43f" params={{p0: (<input type="checkbox" disabled={!choicesReady} checked={reviewed} onChange={event => setReviewed(event.target.checked)} />)}} /></label>
          <button disabled={!choicesReady || !reviewed} onClick={() => void submit()}><SfProjectMessage id="/source_5b7d3683387fe271809b3c7a" /></button>
        </fieldset>}
        {!request.committed && candidate?.status === 'blocked' && <p><SfProjectMessage id="/source_a2f5f1b6ca87aaea758a4bfa" /></p>}
      </section>}
      {request.review && <p><SfProjectMessage id="/source_f9c6d9555a6ed41143010de0" params={{p0: (request.review.interpretationDecision === 'accept' ? getSfHelperCopy().text("/source_4a1be00a50b7bae8f03e96c8") : getSfHelperCopy().text("/source_1623d1c8727acd2c96607a08")), p1: (request.review.adoptedCount), p2: (request.review.interpretationReason)}} /></p>}
      {!request.review && request.confirmedFactDetails.map((detail, index) => <p key={index}><SfProjectMessage id="/source_d2b6dc8d4161b1193a777560" params={{p0: (detail)}} /></p>)}
      {request.canFinish && !sending && <button disabled={disabled || Boolean(originalReview)} onClick={() => void act(() => finish({ ...input(), requestKey: request.requestKey, decision: 'discard-this-common-oracle-request-and-close-window' }), new SfFeedbackText("/source_b8c2742391754eec325c541e", '原共同候选已明确放弃，窗口已结束；回答和费用保留。'))}><SfProjectMessage id="/source_072296a895e3f10b29b7d019" /></button>}
      {request.canCloseReviewed && !sending && <button disabled={disabled} onClick={() => void act(() => close({ ...input(), requestKey: request.requestKey, decision: 'close-this-reviewed-common-oracle-window' }), new SfFeedbackText("/source_822befbdce84de78507ed130", '原共同事实窗口已结束，已确认事实保持。'))}><SfProjectMessage id="/source_8a7941ec776087e95356502f" /></button>}
      {request.canArchive && !sending && <button disabled={disabled} onClick={() => void act(() => archive({ ...input(), requestKey: request.requestKey, decision: 'archive-this-unresumable-common-oracle-window' }), new SfFeedbackText("/source_802633ed9eb4ed7a44298f34", '原共同请求已明确归档，窗口已结束；历史与费用保持。'))}><SfProjectMessage id="/source_23d322839a784e410446a3fc" /></button>}
    </section>}
    {originalReview && <aside><p><SfProjectMessage id="/source_17ad923f593a8a48b975f86f" /></p><button disabled={disabled} onClick={() => void act(async () => { await review(originalReview); if (owns()) setRetry(null) }, new SfFeedbackText("/source_54cc5f7ee1c402a9e839b6be", '原共同审阅已核对完成。'))}><SfProjectMessage id="/source_eb2bf2d8ef968e4e202f4a24" /></button>
      {request?.canReview && <button disabled={disabled} onClick={() => { setRetry(null); setReviewed(false); setNotice(new SfProjectCopyText("/source_2bf139e3b2d521df3cd06c2f", '原候选尚未确认，请重新核对全部决定。')) }}><SfProjectMessage id="/source_0c57b23697e07fd88cec1b72" /></button>}
    </aside>}
  </details>
}
