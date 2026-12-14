import { creativeIssueText } from '../../i18n/creative-issues'
import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import type {ProjectUiMessage as SfFeedbackMessage} from "../../i18n/project-message-state"
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import { readTtrpgOpenBriefDeskV1, requestTtrpgOpenBriefDeskV1, resumeTtrpgOpenBriefDeskV1, recoverTtrpgOpenBriefDeskCandidateV1,
  confirmTtrpgOpenBriefDeskV1, repairTtrpgOpenBriefDeskReceiptV1, rejectTtrpgOpenBriefDeskV1, cancelTtrpgOpenBriefDeskPreparedV1,
  finishTtrpgOpenBriefDeskV1, type TtrpgOpenBriefDeskInputV1 } from '../../lib/ttrpg/open-brief-service'
import type { TtrpgOpenBriefAttributionV1 } from '../../lib/ttrpg/open-brief-contract'

type Desk = Awaited<ReturnType<typeof readTtrpgOpenBriefDeskV1>>
const labels = { get 'release-time'() { return getSfMappedCopy().text("/source_3900c2686029301e67c894f9") }, get confirmed() { return getSfMappedCopy().text("/source_46a373efcbf5fe61f72e62a9") }, get observed() { return getSfMappedCopy().text("/source_b264ecf2324ff92599c16884") }, get hearsay() { return getSfMappedCopy().text("/source_e3df8b7e7b0af50e230ce0d4") }, get belief() { return getSfMappedCopy().text("/source_a107c354fdcc4c222255efaa") }, get narrated() { return getSfMappedCopy().text("/source_cfb642e274ef036087695376") } }
function sourceLabel(source: TtrpgOpenBriefAttributionV1, actors: Array<{ key: string; name: string }>) {
  const observer = source.kind === 'known-identity' ? getSfHelperCopy().text("/source_7c17b99fd4364901159965f1") : source.observerKey === null ? getSfHelperCopy().text("/source_64a12c967803bbb5a3001a3d") : source.observerKey === 'gm' ? getSfHelperCopy().text("/source_1561e3b8c8fd136785b0c1a3") : actors.find(actor => actor.key === source.observerKey)?.name ?? getSfHelperCopy().text("/source_86ea65eaa42aa41fbdda3d14")
  return `${observer} · ${labels[source.reliability]}${source.origin === 'model-reviewed' ? getSfHelperCopy().text("/source_9342428b058ed54c5a5ef905") : ''}`
}

/** Identity-keyed human desk. Rendering and refresh never request a model. */
export default function TtrpgOpenBriefPanel(props: { input: TtrpgOpenBriefDeskInputV1; sequence: number; busy: boolean; perform: (job: (signal?: AbortSignal) => Promise<void>) => Promise<void> }) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(state => state.config)
  const [page, setPage] = useState<Desk>(null), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('')
  const [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState(() => getSfInitialCopy().text("/source_c96867ce2861e20aaf594e78")), [cost, setCost] = useState('0.10'), [sending, setSending] = useState(false)
  const live = useRef(true), revision = useRef(0), controller = useRef<AbortController | null>(null)
  const { sessionId, viewerKey, scope: { projectId, worldId, workId } } = props.input
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const load = useCallback(async () => {
    const current = ++revision.current
    try { const next = await readTtrpgOpenBriefDeskV1(input()); if (live.current && current === revision.current) { setPage(next); setError('') } }
    catch (cause) { if (live.current && current === revision.current) { setPage(null); setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) } }
  }, [input, setError])
  useEffect(() => { live.current = true; setPage(null); void load(); return () => { live.current = false; revision.current += 1; controller.current?.abort() } }, [load, props.sequence])
  const act = (job: (signal?: AbortSignal) => Promise<unknown>, success: SfFeedbackMessage) => props.perform(async signal => {
    setError(''); setNotice('')
    try { await job(signal); if (live.current) setNotice(success) }
    catch (cause) { if (live.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { if (live.current) await load() }
  })
  const send = (resume: boolean) => act(async parentSignal => {
    const abort = new AbortController(); controller.current = abort; setSending(true)
    const forward = () => abort.abort(parentSignal?.reason)
    if (parentSignal?.aborted) forward()
    else parentSignal?.addEventListener('abort', forward, { once: true })
    try {
      if (resume) await resumeTtrpgOpenBriefDeskV1({ ...input(), aiConfig: config, signal: abort.signal })
      else await requestTtrpgOpenBriefDeskV1({ ...input(), submissionKey: crypto.randomUUID(), rawInput: draft, maximumCostUsd: Number(cost), aiConfig: config, signal: abort.signal })
    } finally { parentSignal?.removeEventListener('abort', forward); controller.current = null; if (live.current) setSending(false) }
  }, new SfFeedbackText("/source_ca260386bd30d67a6f7899de", '复盘回复已保留，请查看依据后决定是否保存。'))
  if (!page && !error) return null
  const candidate = page?.candidate
  const finishEpochKey = page?.currentWindow ? page.epochKey : null
  return <details className="sf-open-table-card" data-testid="ttrpg-open-brief" open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}><summary><SfProjectMessage id="/source_23a3277bb6ed5769fb01a496" /></summary>
    <p><SfProjectMessage id="/source_3da4c350a375e5439329ba43" /></p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <button disabled={props.busy} onClick={() => void load()}><SfProjectMessage id="/source_80a13bceaca2d5558eec6ac3" /></button>
    {page?.canRequest && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_fbd93ed8abc57b4e1a2567dd" /></legend>
      <label><SfProjectMessage id="/source_fc8e63e2ae57f696df32ffa1" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_e56d771c46d14fe636e9fec2")} value={draft} maxLength={10000} onChange={event => setDraft(event.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_7e39fd1b9fcfe310f739b4ff" params={{p0: (<input aria-label={sfProjectCopy.text("/source_52005bac7d29e5f07c372cd0")} type="number" min="0" max="1000" step="0.01" value={cost} onChange={event => setCost(event.target.value)} />)}} /></label>
      <button disabled={!draft.trim() || !cost.trim()} onClick={() => void send(false)}><SfProjectMessage id="/source_2a298b4d73fd5df9f3bdc482" /></button>
    </fieldset>}
    {page && !page.canRequest && <p>{page.unavailable}</p>}
    {sending && <button onClick={() => controller.current?.abort()}><SfProjectMessage id="/source_4316489ec38e60a2f202a52d" /></button>}
    {page?.request?.status === 'prepared' && <aside><p><SfProjectMessage id="/source_f3a142d0b2f8628739f552ce" /></p>
      {page.request.local && <button disabled={props.busy} onClick={() => void send(true)}><SfProjectMessage id="/source_d33ba987ce3291d346dfa19d" /></button>}
      <button disabled={props.busy} onClick={() => void act(() => cancelTtrpgOpenBriefDeskPreparedV1(input()), new SfFeedbackText("/source_8a8e30ddaa43355936f9fb31", '原复盘请求已取消，调用记录保留。'))}><SfProjectMessage id="/source_f2b2e4930aae65e013318928" /></button>
    </aside>}
    {page?.request?.status === 'dispatched' && <p role="status"><SfProjectMessage id="/source_d4e4bb130a708450b321b358" /></p>}
    {page?.request?.status === 'unknown' && <p role="status"><SfProjectMessage id="/source_eb309e58bca963daf8ef85d8" /></p>}
    {page?.request?.status === 'failed' && <p><SfProjectMessage id="/source_00d05955a07129aee40fadd4" /></p>}
    {page?.request?.status === 'succeeded' && !candidate && page.request.local && <button disabled={props.busy} onClick={() => void act(() => recoverTtrpgOpenBriefDeskCandidateV1(input()), new SfFeedbackText("/source_6d6b9906a7af93c95d36dcc5", '已恢复原复盘回复，未再次请求模型。'))}><SfProjectMessage id="/source_d7f217ebc2413f3d12da3e44" /></button>}
    {page?.request && !page.request.local && <p><SfProjectMessage id="/source_62fcddfb216c4fb7ae0333f4" /></p>}
    {candidate && <section aria-label={sfProjectCopy.text("/source_c985e3e36446241f94cd12a1")}><h3>{page?.saved ? <SfProjectMessage2 id="/source_7b65127c6b9af6238544a6f8" /> : <SfProjectMessage2 id="/source_c01750525e01fa8d8aff8aec" />}</h3>
      {candidate.brief?.paragraphs.map((paragraph, index) => <article key={index}>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{paragraph.text}</p>
        <details><summary><SfProjectMessage id="/source_f1343d341b933b24eb5a4f01" /></summary><ul>{paragraph.sourceKeys.map(key => {
          const source = candidate.attributions.find(source => source.citationKey === key)
          return source && <li key={key}>{sourceLabel(source, page!.actors)}{source.originalSources && <ul>{source.originalSources.map(original => <li key={`${original.resourceKey}:${original.contentHash}`}>{sourceLabel(original, page!.actors)}</li>)}</ul>}</li>
        })}</ul></details>
      </article>)}
      {candidate.artifact.issues.filter(issue => issue.disposition === 'blocking' || issue.suggestedAction !== 'none').map(issue => <p key={`${issue.code}:${issue.path}`}>{creativeIssueText(lang, issue)}</p>)}
      {!candidate.brief && <p><SfProjectMessage id="/source_3718327a9b5149f9efd5ffc2" /></p>}
      <details><summary><SfProjectMessage id="/source_9fc05d1c6139a36d5b669600" /></summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{candidate.artifact.originalText}</pre></details>
      {page?.canConfirm && <button disabled={props.busy} onClick={() => void act(() => confirmTtrpgOpenBriefDeskV1({ ...input(), candidateHash: candidate.candidateHash }), new SfFeedbackText("/source_7831d2472376ddd9ed7f9fc1", '复盘已作为 AI 生成、主持确认的本局记忆保存。'))}><SfProjectMessage id="/source_b1a528cbd1ba0b8da89d0102" /></button>}
      {!page?.saved && !page?.rejected && <button disabled={props.busy} onClick={() => void act(() => rejectTtrpgOpenBriefDeskV1({ ...input(), candidateHash: candidate.candidateHash }), new SfFeedbackText("/source_4f00b55c37e92f2741da387f", '已放弃本次复盘，原回复保留。'))}><SfProjectMessage id="/source_2ab0ca398f0b90f47bcf7409" /></button>}
      {page?.rejected && <p><SfProjectMessage id="/source_5f80c9f06de583976d1d6c31" /></p>}
    </section>}
    {page?.receiptPending && candidate && <button disabled={props.busy} onClick={() => void act(() => repairTtrpgOpenBriefDeskReceiptV1({ ...input(), candidateHash: candidate.candidateHash }), new SfFeedbackText("/source_05b5cec12b7f3f2db31c6273", '已补齐原记忆的保存回执，未重复保存。'))}><SfProjectMessage id="/source_56bbb560938dcd711db2bc7a" /></button>}
    {page?.saved && <p role="status"><SfProjectMessage id="/source_5fbee66b2cb0cb9a00b1da32" /></p>}
    {finishEpochKey && <button disabled={props.busy || ['prepared', 'dispatched'].includes(page?.request?.status ?? '')} onClick={() => void act(() => finishTtrpgOpenBriefDeskV1({ ...input(), epochKey: finishEpochKey }), new SfFeedbackText("/source_9440da971e96bf4413ae2a13", '本次复盘已结束，冒险进度保留。'))}><SfProjectMessage id="/source_65f3972f1cb5ee1317991236" /></button>}
  </details>
}
