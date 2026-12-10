import { renderProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyText as SfOpenMessageText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfOpenMessageState, preserveProjectUiMessage as preserveSfOpenMessage, type ProjectUiMessage as SfOpenMessageValue } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import type { TtrpgOpenFactDeskInputV1 } from '../../lib/ttrpg/open-fact-desk'
import { readTtrpgOpenSettledViewV1 } from '../../lib/ttrpg/open-read-conflict'
import { readTtrpgOpenOracleModelDeskV1, requestTtrpgOpenOracleModelDeskV1, resumeTtrpgOpenOracleModelDeskV1,
  reviewTtrpgOpenOracleModelDeskV1, repairTtrpgOpenOracleModelDeskV1, finishTtrpgOpenOracleModelDeskV1,
  closeTtrpgOpenOracleModelWindowDeskV1 } from '../../lib/ttrpg/open-oracle-model-desk'
import { readTtrpgOpenNormalizationModelDeskV1, requestTtrpgOpenNormalizationModelDeskV1, resumeTtrpgOpenNormalizationModelDeskV1,
  reviewTtrpgOpenNormalizationModelDeskV1, repairTtrpgOpenNormalizationModelDeskV1, finishTtrpgOpenNormalizationModelDeskV1,
  closeTtrpgOpenNormalizationModelWindowDeskV1 } from '../../lib/ttrpg/open-normalization-model-desk'
import { getTtrpgFactLabels, displayTtrpgFactText } from '../../i18n/ttrpg-fact-labels'

type Desk = Awaited<ReturnType<typeof readTtrpgOpenOracleModelDeskV1>>
type Review = Parameters<typeof reviewTtrpgOpenOracleModelDeskV1>[0] | Parameters<typeof reviewTtrpgOpenNormalizationModelDeskV1>[0]
type Choice = { decision: '' | 'adopt' | 'discard'; reason: string }


export interface TtrpgOpenSemanticModelPanelProps { input: TtrpgOpenFactDeskInputV1; sequence: number; busy: boolean; purpose: 'oracle' | 'normalization';
  perform: (job: () => Promise<void>) => Promise<void> }
const reviewOriginal = (value: Review) => value.decision === 'reviewed-this-original-oracle-candidate' ? reviewTtrpgOpenOracleModelDeskV1(value) : reviewTtrpgOpenNormalizationModelDeskV1(value)
export default function TtrpgOpenSemanticModelPanel(props: TtrpgOpenSemanticModelPanelProps) {
 const sfDisplayCopy2=useSfDisplayCopy2()
const kinds = { actor: 'NPC', location: sfDisplayCopy2.text("/source_55b8aaed71d132f626a13a11"), item: sfDisplayCopy2.text("/source_64c7ae4a491326c7da0d5fc0") }

 const sfDisplayCopy=useSfDisplayCopy()
const statuses = { prepared: sfDisplayCopy.text("/source_4cd0cefbaa10fe53773790c5"), dispatched: sfDisplayCopy.text("/source_56f084320093cbde7c674361"), succeeded: sfDisplayCopy.text("/source_c7b5e2083e303aa494eb6ea0"), failed: sfDisplayCopy.text("/source_436f26735531720e74d87ff0"), unknown: sfDisplayCopy.text("/source_d821525024e07a531bbdeff3") }

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
  const { audiences } = getTtrpgFactLabels()

  const normalization = props.purpose === 'normalization', text = <T,>(oracle: T,normalized: T) => normalization ? normalized : oracle
  const resumeDesk = normalization ? resumeTtrpgOpenNormalizationModelDeskV1 : resumeTtrpgOpenOracleModelDeskV1
  const repairDesk = normalization ? repairTtrpgOpenNormalizationModelDeskV1 : repairTtrpgOpenOracleModelDeskV1
  const config = useAIConfigStore(state => state.config), { sessionId, viewerKey, scope: { projectId, worldId, workId } } = props.input
  const owner = `${props.purpose}:${projectId}:${worldId}:${workId}:${sessionId}:${viewerKey}`, currentOwner = useRef(owner), pageOwner = useRef(owner)
  currentOwner.current = owner
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const finishDesk = (requestKey: string) => normalization ? finishTtrpgOpenNormalizationModelDeskV1({ ...input(), requestKey, decision: 'discard-this-normalization-instance-request-and-close-window' })
    : finishTtrpgOpenOracleModelDeskV1({ ...input(), requestKey, decision: 'discard-this-oracle-instance-request-and-close-window' })
  const closeDesk = (epochKey: string) => normalization ? closeTtrpgOpenNormalizationModelWindowDeskV1({ ...input(), epochKey, decision: 'close-this-original-normalization-window' })
    : closeTtrpgOpenOracleModelWindowDeskV1({ ...input(), epochKey, decision: 'close-this-original-oracle-window' })
  const live = useRef(true), revision = useRef(0), locked = useRef(false), stopLock = useRef(false), stopCommitted = useRef(false)
  const controller = useRef<AbortController | null>(null), activeRequest = useRef<string | null>(null)
  const previousCandidate = useRef<string | null>(null)
  const [storedPage, setPage] = useState<Desk>(null), [requestKey, setRequestKey] = useState(''), [selectionKey, setSelectionKey] = useState('')
  const [cost, setCost] = useState('0.10'), [allowed, setAllowed] = useState(false), [reviewed, setReviewed] = useState(false)
  const [interpretation, setInterpretation] = useState<'' | 'accept' | 'reject'>(''), [interpretationReason, setInterpretationReason] = useState('')
  const [choices, setChoices] = useState<Record<number, Choice>>({}), [retry, setRetry] = useState<{ owner: string; value: Review } | null>(null)
  const [error, setError] = useSfOpenMessageState(''), [notice, setNotice] = useSfOpenMessageState(''), [sending, setSending] = useState(false), [stopping, setStopping] = useState(false)
  const [working, setWorking] = useState(false)
  const page = pageOwner.current === owner ? storedPage : null, request = page?.request, candidate = request?.candidate
  const factDisplay = page?.presentation.request?.facts
  const displayError = pageOwner.current === owner ? error : '', displayNotice = pageOwner.current === owner ? notice : ''
  const originalReview = retry?.owner === owner ? retry.value : null
  const stillOwned = () => live.current && currentOwner.current === owner
  const load = useCallback(async () => {
    const token = ++revision.current
    try {
      const next = await readTtrpgOpenSettledViewV1(() => normalization
        ? readTtrpgOpenNormalizationModelDeskV1({ ...input(), ...(requestKey ? { requestKey } : {}) })
        : readTtrpgOpenOracleModelDeskV1({ ...input(), ...(requestKey ? { requestKey } : {}) }),
        () => live.current && currentOwner.current === owner && token === revision.current)
      if (next !== undefined && live.current && currentOwner.current === owner && token === revision.current) { pageOwner.current = owner; setPage(next) }
    } catch (cause) {
      if (live.current && currentOwner.current === owner && token === revision.current) { pageOwner.current = owner; setPage(null); setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : new SfOpenMessageText("/source_eff35f73f6310a4830cc70fa",'读取原模型事实进度失败，请保留记录。')) }
    }
  }, [input, owner, requestKey, normalization, setError])
  useEffect(() => {
    live.current = true; locked.current = false; stopLock.current = false; stopCommitted.current = false
    setPage(null); setRequestKey(''); setSelectionKey(''); setCost('0.10'); setError(''); setNotice(''); setRetry(null); setSending(false); setStopping(false); setWorking(false)
    return () => { live.current = false; revision.current += 1; controller.current?.abort(); activeRequest.current = null }
  }, [input, props.purpose, setError, setNotice])
  useEffect(() => { void load(); return () => { revision.current += 1 } }, [load, props.sequence])
  useEffect(() => { setAllowed(false); setReviewed(false) }, [input, config, cost, selectionKey, props.sequence, props.purpose])
  useEffect(() => { previousCandidate.current = null; setChoices({}); setInterpretation(''); setInterpretationReason(''); setReviewed(false); setRetry(null) }, [input, requestKey, props.purpose])
  useEffect(() => {
    if (!candidate?.candidateHash || previousCandidate.current === candidate.candidateHash) return
    previousCandidate.current = candidate.candidateHash
    setChoices({}); setInterpretation(''); setInterpretationReason(''); setReviewed(false); setRetry(null)
  }, [candidate?.candidateHash])
  const act = (job: () => Promise<unknown>, success: SfOpenMessageValue) => props.perform(async () => {
    if (locked.current || !stillOwned()) return
    locked.current = true; stopCommitted.current = false; setWorking(true); setError(''); setNotice('')
    try { await job(); if (stillOwned() && !stopCommitted.current) { setNotice(success); setReviewed(false) } }
    catch (cause) { if (stillOwned() && !stopCommitted.current) setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : new SfOpenMessageText("/source_c0584ef61d9ed201bb178ae9",'原操作尚未完成，请读取进度。')) }
    finally { if (stillOwned()) { await load(); locked.current = false; setWorking(false) } }
  })
  const selectionId = (row: NonNullable<Desk>['catalog'][number]) => { const ref = normalization ? row.reviewSourceRef : row.oracleSourceRef; return ref ? `${ref.sessionKey}:${ref.sequence}` : '' }
  const selected = page?.catalog.find(row => selectionId(row) === selectionKey)
  const disabled = props.busy || working || stopping || Boolean(page && page.sequence !== props.sequence)
  const send = (resume = false) => act(async () => {
    const abort = new AbortController(); controller.current = abort; activeRequest.current = resume && request ? request.requestKey : null; setSending(true)
    try {
      if (resume && request) await resumeDesk({ ...input(), requestKey: request.requestKey, aiConfig: config, signal: abort.signal })
      else {
        if (!page || !selected || !allowed) throw new SfProjectCopyError("/source_0a5784793735d97360385312", '请明确选择原咨询、资料范围与一次请求的预留上限。')
        const onPrepared = (key: string) => {
            if (!stillOwned()) throw new SfProjectCopyError("/source_f9d17065f9fbed0f65a9c54b", '当前身份已变化；保留原已准备请求，不继续发送。')
            activeRequest.current = key; setPage(null); setRequestKey(key); setReviewed(false)
          }
        const common = { ...input(), aiConfig: config, signal: abort.signal, expectedSequence: page.sequence, submissionKey: crypto.randomUUID(),
          snapshotHash: selected.snapshotHash, maximumCostUsd: Number(cost), onPrepared }
        if (normalization) {
          if (!selected.reviewSourceRef || !selected.reviewHash) throw new SfProjectCopyError("/source_c7daf5e7c32f578f884eb9d3", '请重新读取准确原已接受解释。')
          await requestTtrpgOpenNormalizationModelDeskV1({ ...common, reviewSourceRef: selected.reviewSourceRef, reviewHash: selected.reviewHash, decision: 'request-this-normalization-instance-candidate' })
        } else await requestTtrpgOpenOracleModelDeskV1({ ...common, oracleSourceRef: selected.oracleSourceRef, decision: 'request-this-oracle-instance-candidate' })
      }
    } finally {
      if (controller.current === abort) controller.current = null
      if (stillOwned()) { activeRequest.current = null; setSending(false); setAllowed(false) }
    }
  }, text(new SfOpenMessageText("/source_fa6b60a76dc9202f7c265a98",'原回答已保存为候选；请审阅完整解释和每条事实。'),new SfOpenMessageText("/source_64addba53b32dd52afbc57e0",'原解释保留，整理回答已保存为候选；请逐项决定本次事实。')))
  const stop = async () => {
    if (stopLock.current || !activeRequest.current || !stillOwned()) return
    const abort = controller.current; stopLock.current = true; setStopping(true); setError('')
    let saved = false
    try {
      await finishDesk(activeRequest.current)
      saved = true
      if (stillOwned()) { stopCommitted.current = true; setNotice(new SfOpenMessageText("/source_3d4a8423938a1d6de5afe42d",'原请求已停止并结束窗口；回答和费用记录保留，没有确认事实。')) }
    } catch (cause) { if (stillOwned()) setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : new SfOpenMessageText("/source_8ccaa5e0faae8444b32dd50a",'原停止决定尚未保存，请读取后重试。')) }
    finally { if (saved) abort?.abort(); if (stillOwned()) { stopLock.current = false; setStopping(false); await load() } }
  }
  const facts = candidate?.facts
  const choicesReady = Boolean(candidate && facts && interpretation && (interpretation !== 'reject' || interpretationReason.trim())
    && facts.every(row => choices[row.index]?.decision && (choices[row.index].decision !== 'discard' || choices[row.index].reason.trim())
      && (interpretation !== 'reject' || choices[row.index].decision === 'discard')))
  const submitOriginalReview = () => {
    if (locked.current || !request || !candidate || !reviewed || !choicesReady || !interpretation) return
    const value: Review = { ...input(), requestKey: request.requestKey, candidateHash: candidate.candidateHash, interpretationDecision: interpretation,
      interpretationReason: interpretation === 'reject' ? interpretationReason.trim() : null, decision: normalization ? 'reviewed-this-original-normalization-candidate' : 'reviewed-this-original-oracle-candidate',
      choices: facts!.map(row => ({ proposalIndex: row.index, decision: choices[row.index].decision as 'adopt' | 'discard',
        reason: choices[row.index].decision === 'discard' ? choices[row.index].reason.trim() : null })) }
    setRetry({ owner, value })
    return act(async () => { await reviewOriginal(value); if (stillOwned()) setRetry(null) }, text(new SfOpenMessageText("/source_861f3d248b66e6b983a48053",'本版本解释与逐项决定已保存；只有明确采用的事实进入本局。'),new SfOpenMessageText("/source_b896b71aaf97d721c523dcdb",'原解释保持，本次逐项决定已保存；只有明确采用的事实进入本局。')))
  }
  if (!page && !displayError && !sending && !originalReview) return null
  return <details className="sf-open-table-card sf-open-fact-desk" data-testid={normalization ? 'ttrpg-open-normalization-model-desk' : 'ttrpg-open-oracle-model-desk'}><summary>{text(sfDisplayCopy2.text("/source_5af2bb52def517d9e95fea53"),sfDisplayCopy2.text("/source_485a3e929d14d906df9fc9aa"))}</summary>
    <p>{text(sfDisplayCopy2.text("/source_dd1d45049538119a4c045423"),sfDisplayCopy2.text("/source_28d522ddce72eaf377058aae"))}</p>
    {displayError && <p role="alert">{displayError}</p>}{displayNotice && <p role="status">{displayNotice}</p>}
    <button disabled={props.busy || working || sending} onClick={() => { setError(''); setReviewed(false); void load() }}>{text(sfDisplayCopy2.text("/source_9f7c6d8ede6e9a5802437d5e"),sfDisplayCopy2.text("/source_c83d2a74f6356a7cab8c91e7"))}</button>
    {page?.unavailableSources ? <p><SfProjectMessage id="/source_9bb3bed055e040a1fcf33abb" params={{p0: (page.unavailableSources)}} /></p> : null}
    {page?.canRequest && <fieldset disabled={disabled}><legend>{text(sfDisplayCopy2.text("/source_757eed78ba70bee08f6f6341"),sfDisplayCopy2.text("/source_1529066054a525dbacd436e9"))}</legend>
      <label>{text(sfDisplayCopy2.text("/source_1974e52489cd32577d2b7d4e"),sfDisplayCopy2.text("/source_05c3425353d39f79e2684bc1"))}<select aria-label={text(sfDisplayCopy2.text("/source_1974e52489cd32577d2b7d4e"),sfDisplayCopy2.text("/source_05c3425353d39f79e2684bc1"))} value={selectionKey} onChange={event => { setSelectionKey(event.target.value); setAllowed(false) }}>
        <option value="">{text(sfDisplayCopy2.text("/source_283d2a6c02f317942482fc6b"),sfDisplayCopy2.text("/source_22bee4be4962a20f4ed396e8"))}</option>{page.catalog.map(row => <option key={selectionId(row)} value={selectionId(row)}>{row.question}（{audiences[row.audience]}）</option>)}</select></label>
      {selected && <section aria-label={text(sfDisplayCopy2.text("/source_39b108e9d2042645b842a6a3"),sfDisplayCopy2.text("/source_9eceac1cbfc171f0cf6bca7c"))}><p><SfProjectMessage id="/source_75ae00583d2e68579f893e8e" params={{p0: (audiences[selected.audience]), p1: (selected.audience === 'party' ? getSfHelperCopy().text("/source_989aa32af99da0670bf3c166") : getSfHelperCopy().text("/source_92e7a25a6ebbb388e9408247")), p2: (selected.recipients.join('、'))}} /></p>
        {selected.audience === 'gm-only' && <p><SfProjectMessage id="/source_677e62f1ed4a5d9e11bef0e8" /></p>}
        {normalization && <section aria-label={sfProjectCopy.text("/source_0af0324a8682f87596706922")}><h4><SfProjectMessage id="/source_1b790aa9e0c327c69dbd6431" /></h4><p>{selected.interpretation}</p>
          {selected.discarded?.map((row, index) => <p key={index}><SfProjectMessage id="/source_3fc8a3c4a367a46b87d36010" params={{p0: (index + 1), p1: (row.detail), p2: (row.reason)}} /></p>)}
          <p><SfProjectMessage id="/source_bfa6fed2b6471caf234da23e" /></p></section>}
        {selected.entities.map((row, index) => <p key={index}><SfProjectMessage id="/source_2e53c6c62096e81526653aad" params={{p0: (kinds[row.kind]), p1: (row.name), p2: (audiences[row.audience]), p3: (row.recipients.length ? `（${row.recipients.join('、')}）` : '')}} /></p>)}
        <p><SfProjectMessage id="/source_59afc126982c2b3de8c2e1d8" /></p></section>}
      <label>{text(sfDisplayCopy2.text("/source_3ab9eeb592823db9fb5dbcc1"),sfDisplayCopy2.text("/source_9a755ae7b14d0742213c4f2a"))}<input aria-label={text(sfDisplayCopy2.text("/source_4b96aa8bec151a693b3ba41c"),sfDisplayCopy2.text("/source_e1c27aa7aecbb84c70ac4fb2"))} type="number" min="0" max={page.maximumCostUsd} step="0.01" value={cost} onChange={event => setCost(event.target.value)} /></label>
      <label><input type="checkbox" checked={allowed} onChange={event => setAllowed(event.target.checked)} />{text(sfDisplayCopy2.text("/source_03a12ebca0446ef1e9d99ceb"),sfDisplayCopy2.text("/source_87294cbb75695c6b62df8635"))}</label>
      <button disabled={!selected || !allowed || !cost.trim() || !Number.isFinite(Number(cost)) || Number(cost) < 0 || Number(cost) > page.maximumCostUsd} onClick={() => void send()}>{text(sfDisplayCopy2.text("/source_1fdc729002d89809f1542c35"),sfDisplayCopy2.text("/source_16724bff96d91e06db34641d"))}</button>
    </fieldset>}
    {page && !page.canRequest && <p>{renderProjectUiMessage(preserveSfOpenMessage(page.presentation.unavailable, page.unavailable))()}</p>}
    {sending && <p role="status">{activeRequest.current ? <SfProjectMessage2 id="/source_d0369da3c254ec1c77908f33" /> : <SfProjectMessage2 id="/source_fcaf7e86f5bbdfc14ada13cb" />}</p>}
    {sending && activeRequest.current && <aside><p><SfProjectMessage id="/source_6c5e1483148495e7c3d90fc3" /></p><button disabled={stopping} onClick={() => void stop()}>{text(sfDisplayCopy2.text("/source_b36489efd49077b000b6efae"),sfDisplayCopy2.text("/source_e5c1f68359328978d695c44b"))}</button></aside>}
    {Boolean(page?.requests.length) && <label>{text(sfDisplayCopy2.text("/source_e54d14149ce53248b6d9b18d"),sfDisplayCopy2.text("/source_2d27109324964a6c8610d38e"))}<select aria-label={text(sfDisplayCopy2.text("/source_e54d14149ce53248b6d9b18d"),sfDisplayCopy2.text("/source_2d27109324964a6c8610d38e"))} disabled={props.busy || working || sending || stopping} value={requestKey || request?.requestKey || ''}
      onChange={event => { revision.current++; setPage(null); setRequestKey(event.target.value); setReviewed(false); setRetry(null) }}>{page!.requests.map((row, index) => <option key={row.requestKey} value={row.requestKey}><SfProjectMessage id="/source_37744792a70e7233eabf985a" params={{p0: (index + 1), p1: (audiences[row.audience]), p2: (statuses[row.status])}} /></option>)}</select></label>}
    {request && <section aria-label={text(sfDisplayCopy2.text("/source_9ffc104091d2628f6450efd0"),sfDisplayCopy2.text("/source_7a168c7af17500a8688cf673"))}><p>{statuses[request.status]} · {displayTtrpgFactText(page!.presentation.request!.oracle)}</p>
      {normalization && request.source && <section aria-label={sfProjectCopy.text("/source_0a645c775de7a38924882227")}><p>{request.source.interpretation}</p>
        <p><SfProjectMessage id="/source_7ed19ddcca17f5e0a3f7f840" params={{p0: (audiences[request.source.audience]), p1: (request.source.audience === 'party' ? getSfHelperCopy().text("/source_ca5abbeb853fb771e6eae39d") : getSfHelperCopy().text("/source_ff9544728e8fdd4689c0469c")), p2: (request.source.recipients.join('、'))}} /></p>
        {request.source.audience === 'gm-only' && <p><SfProjectMessage id="/source_70f3d207619a1339e5bccb52" /></p>}
        {request.source.discarded.map((row, index) => <p key={index}><SfProjectMessage id="/source_3fc8a3c4a367a46b87d36010" params={{p0: (index + 1), p1: (row.detail), p2: (row.reason)}} /></p>)}</section>}
      {request.modelIdentity && <p><SfProjectMessage id="/source_491553489bb6d17eddf09222" params={{p0: (request.modelIdentity.provider), p1: (request.modelIdentity.model)}} /></p>}
      {!request.local && <p><SfProjectMessage id="/source_e7e7c80638274145bf5a0a54" /></p>}
      {request.canResume && <button disabled={disabled} onClick={() => void send(true)}>{text(sfDisplayCopy2.text("/source_8f31d4ef4467c035ca06db4b"),sfDisplayCopy2.text("/source_b30603e074d14784f26d5de9"))}</button>}
      {(request.canRepairResponse || request.canRepairReview || request.canRepairStop) && <button disabled={disabled} onClick={() => void act(() => repairDesk({ ...input(), requestKey: request.requestKey }), new SfOpenMessageText("/source_d8f6e2e5ca64c61173e0c16e",'原回执已核对补齐；没有重新发送。'))}>{text(sfDisplayCopy2.text("/source_93d2fdbebf4e5c489b20bd58"),sfDisplayCopy2.text("/source_8cfc40d1ce0d0717ad1be4ee"))}</button>}
      {request.review && <p><SfProjectMessage id="/source_9ff5486d8a78b3313cffb211" params={{p0: (normalization ? getSfHelperCopy().text("/source_007abf30a96d0a0380914102") : getSfHelperCopy().text("/source_e2ae2b23a59aa606551aea84")), p1: (request.review.interpretationDecision === 'accept' ? getSfHelperCopy().text("/source_4a1be00a50b7bae8f03e96c8") : getSfHelperCopy().text("/source_1623d1c8727acd2c96607a08")), p2: (request.review.adoptedCount), p3: (normalization ? getSfHelperCopy().text("/source_59482c6483f52f32a373edb7") : getSfHelperCopy().text("/source_bf242c4420ff131e10b1f95b")), p4: (request.review.interpretationReason)}} /></p>}
      {candidate && <section aria-label={text(sfDisplayCopy2.text("/source_b243be60eeaa45a69fe35ae4"),sfDisplayCopy2.text("/source_09786180f7a5833e88813d28"))}><h4>{text(sfDisplayCopy2.text("/source_47c2a43c1747c677e5f9dd03"),sfDisplayCopy2.text("/source_6c9adaff241792a745ffad19"))}</h4><p>{candidate.interpretation ?? <SfProjectMessage2 id="/source_677539ed1727e2ab741e132b" />}</p>
        {facts?.map(row => <article key={row.index}><h4><SfProjectMessage id="/source_b36590c3ebfb91f9a8d46ed0" params={{p0: (row.index + 1)}} /></h4><p>{row.detail}</p><p>{row.subject} · {displayTtrpgFactText(factDisplay![row.index].predicate)}{row.object ? ` · ${row.object}` : ''}：{displayTtrpgFactText(factDisplay![row.index].value)}</p>
          <p><SfProjectMessage id="/source_ff510e2ce871389353158906" params={{p0: (audiences[row.audience]), p1: (row.recipients.length ? `（${row.recipients.join('、')}）` : ''), p2: (factDisplay![row.index].sources.map(displayTtrpgFactText).join('；') || getSfHelperCopy().text("/source_85b1b2ec0cf33abd22d9e37a"))}} /></p>
          {row.supersedes && <p><SfProjectMessage id="/source_11be5852bc02dd1c4eda3fe5" params={{p0: (displayTtrpgFactText(factDisplay![row.index].supersedes!)), p1: (row.supersedeReason)}} /></p>}
          {request.canReview && <fieldset disabled={disabled || Boolean(originalReview)}><legend><SfProjectMessage id="/source_07beb9f7497acb742e07402a" params={{p0: (row.index + 1)}} /></legend>
            <select aria-label={sfProjectCopy2.text("/source_19e525537b26e35cebfff54e", {p0: (`${(row.index + 1)}`)})} value={choices[row.index]?.decision ?? ''} onChange={event => { setChoices(value => ({ ...value, [row.index]: { decision: event.target.value as Choice['decision'], reason: value[row.index]?.reason ?? '' } })); setReviewed(false) }}>
              <option value=""><SfProjectMessage id="/source_61b08fed02dffb0b54928d42" /></option><option value="adopt" disabled={interpretation === 'reject'}><SfProjectMessage id="/source_747a6d48254bdd5327d1ab75" /></option><option value="discard"><SfProjectMessage id="/source_a5f568e251e1cecb19a67a11" /></option></select>
            {choices[row.index]?.decision === 'discard' && <textarea aria-label={sfProjectCopy2.text("/source_2872754ec300178e2cdc0308", {p0: (`${(row.index + 1)}`)})} maxLength={2000} value={choices[row.index].reason}
              onChange={event => { setChoices(value => ({ ...value, [row.index]: { ...value[row.index], reason: event.target.value } })); setReviewed(false) }} />}
          </fieldset>}
          {request.review?.choices.find(choice => choice.proposalIndex === row.index) && <p><SfProjectMessage id="/source_800e6ce0d13b0ef76062019d" params={{p0: (request.review.choices.find(choice => choice.proposalIndex === row.index)!.decision === 'adopt' ? getSfHelperCopy().text("/source_6f6004072ae719c784673f59") : getSfHelperCopy().text("/source_84050303b1022b755c07f3c0")), p1: (request.review.choices.find(choice => choice.proposalIndex === row.index)!.reason)}} /></p>}
        </article>)}
        {facts?.length === 0 && <p>{text(sfDisplayCopy2.text("/source_43e4f29b5205613b0d23a4b7"),sfDisplayCopy2.text("/source_c5ba7582b8ece6fa697fdcbe"))}</p>}
        {request.canReview && <fieldset disabled={disabled || Boolean(originalReview)}><legend><SfProjectMessage id="/source_7ff41f03e0b04df9f3211648" /></legend>
          <label>{text(sfDisplayCopy2.text("/source_7ded173734d2802a9f0d4d84"),sfDisplayCopy2.text("/source_2fa58f1367a9bb527e893e4a"))}<select aria-label={text(sfDisplayCopy2.text("/source_7ded173734d2802a9f0d4d84"),sfDisplayCopy2.text("/source_2fa58f1367a9bb527e893e4a"))} value={interpretation} onChange={event => { const value = event.target.value as typeof interpretation; setInterpretation(value); setReviewed(false)
            if (value === 'reject') setChoices(rows => Object.fromEntries(Object.entries(rows).map(([key, row]) => [key, row.decision === 'adopt' ? { ...row, decision: '' } : row]))) }}>
            <option value=""><SfProjectMessage id="/source_61b08fed02dffb0b54928d42" /></option><option value="accept">{text(sfDisplayCopy2.text("/source_efb965d162dc0c4a15e9d695"),sfDisplayCopy2.text("/source_26575338711eb90d99bf118b"))}</option><option value="reject">{text(sfDisplayCopy2.text("/source_497d12a90e869a67989bd06c"),sfDisplayCopy2.text("/source_eeae6143c80180e4c3e53457"))}</option></select></label>
          {interpretation === 'reject' && <label>{text(sfDisplayCopy2.text("/source_21b69db9b5bc8f9e7264ac56"),sfDisplayCopy2.text("/source_85fff45e4b5bf6a646dbc305"))}<textarea aria-label={text(sfDisplayCopy2.text("/source_21b69db9b5bc8f9e7264ac56"),sfDisplayCopy2.text("/source_85fff45e4b5bf6a646dbc305"))} maxLength={2000} value={interpretationReason} onChange={event => { setInterpretationReason(event.target.value); setReviewed(false) }} /></label>}
          <label><SfProjectMessage id="/source_bc704f466aaf62f37895c061" params={{p0: (<input type="checkbox" disabled={!choicesReady} checked={reviewed} onChange={event => setReviewed(event.target.checked)} />)}} /></label>
          <button disabled={!choicesReady || !reviewed} onClick={() => void submitOriginalReview()}>{text(sfDisplayCopy2.text("/source_afebac3aedec72243e55cd71"),sfDisplayCopy2.text("/source_820b27ec7ff1706fd8839722"))}</button>
        </fieldset>}
        {!request.committed && candidate.status === 'blocked' && <p><SfProjectMessage id="/source_9753798e83ee0fc6aae4d48d" /></p>}
      </section>}
      {request.canFinish && !sending && <button disabled={disabled || Boolean(originalReview)} onClick={() => void act(() => finishDesk(request.requestKey), new SfOpenMessageText("/source_467affca4784ad95ef4dd86c",'原候选已明确放弃，本次窗口已结束；原回答和费用保留。'))}>{text(sfDisplayCopy2.text("/source_cdf447b00df771ae1d7c4a07"),sfDisplayCopy2.text("/source_96a1bc89f07c339c8d49eae8"))}</button>}
    </section>}
    {originalReview && <aside><p><SfProjectMessage id="/source_e9bada448987638861d4633e" /></p><button disabled={disabled} onClick={() => void act(async () => { await reviewOriginal(originalReview); if (stillOwned()) setRetry(null) }, new SfOpenMessageText("/source_f8f5e093277bb72f77cc154a",'原审阅确认已核对完成。'))}>{text(sfDisplayCopy2.text("/source_74631b50114e3f5f35057459"),sfDisplayCopy2.text("/source_f4c1e6994acaacb1d4fffc49"))}</button>
      {request?.canReview && <button disabled={disabled} onClick={() => { setRetry(null); setReviewed(false); setNotice(new SfOpenMessageText("/source_c9fed538112f2ad5398d1c6b",'尚未确认的候选可重新审阅；请重新核对全部决定。')) }}><SfProjectMessage id="/source_d1a5b726500648682feb6e4a" /></button>}
    </aside>}
    {page?.closeWindowEpochKey && !sending && <button disabled={disabled} onClick={() => void act(() => closeDesk(page.closeWindowEpochKey!), new SfOpenMessageText("/source_af7a3b9aad809faf7fed6ea3",'本次事实窗口已结束，原记录和确认事实保留。'))}>{text(sfDisplayCopy2.text("/source_c0356919123e1e3068e9f952"),sfDisplayCopy2.text("/source_e1449a4dc54b024c4dd43498"))}</button>}
  </details>
}
