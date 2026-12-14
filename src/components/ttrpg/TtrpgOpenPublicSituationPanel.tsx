import { ProjectCopyText as SfOpenMessageText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfOpenMessageState, type ProjectUiMessage as SfOpenMessageValue } from "../../i18n/project-message-state"
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import type { TtrpgOpenSituationDeskInputV1 } from '../../lib/ttrpg/open-situation-desk-service'
import { readTtrpgOpenPublicSituationDeskV1, requestTtrpgOpenPublicSituationDeskV1, resumeTtrpgOpenPublicSituationDeskV1,
  finalizeTtrpgOpenPublicSituationDeskV1, finishTtrpgOpenPublicSituationDeskV1, enableTtrpgOpenPublicSituationDeskV1,
  repairTtrpgOpenPublicSituationDeskResponseV1, abandonTtrpgOpenPublicSituationDeskWaitV1 } from '../../lib/ttrpg/open-public-situation-desk'
import { reconcileTtrpgOpenStoppedPublicSituationV1 } from '../../lib/ttrpg/open-public-situation-stop'

type Desk = Awaited<ReturnType<typeof readTtrpgOpenPublicSituationDeskV1>>
/** Common request does not grant the player-host access to unrevealed GM material. */
export default function TtrpgOpenPublicSituationPanel(props: { input: TtrpgOpenSituationDeskInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void> }) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(s => s.config), [page, setPage] = useState<Desk>(null)
  const [error, setError] = useSfProjectMessageState(''), [readError, setReadError] = useSfOpenMessageState(''), [notice, setNotice] = useSfProjectMessageState(''), [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState(() => getSfInitialCopy().text("/source_bd4c4fa4a877b8538ab82608")), [cost, setCost] = useState('0.10')
  const [shared, setShared] = useState(false), [delegated, setDelegated] = useState(false), [sending, setSending] = useState(false)
  const [includeRuntimeEntities, setIncludeRuntimeEntities] = useState(false)
  const live = useRef(true), revision = useRef(0), controller = useRef<AbortController | null>(null), stopRequested = useRef(false)
  const { sessionId, viewerKey, scope: { projectId, worldId, workId } } = props.input
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const load = useCallback(async () => {
    const token = ++revision.current
    try { const next = await readTtrpgOpenPublicSituationDeskV1(input()); if (live.current && token === revision.current) { setPage(next); setReadError('') } }
    catch { if (live.current && token === revision.current) { setPage(null); setReadError(new SfOpenMessageText("/source_9a10c8d648859555441c4580",'当前无法读取共同局势进度，请重新读取。')) } }
  }, [input, setReadError])
  useEffect(() => { live.current = true; return () => { live.current = false; revision.current += 1; controller.current?.abort() } }, [input])
  useEffect(() => { void load(); return () => { revision.current += 1 } }, [load, props.sequence])
  useEffect(() => { setShared(false); setDelegated(false) }, [input, draft, cost, config, includeRuntimeEntities])
  useEffect(() => { setIncludeRuntimeEntities(false) }, [input])
  const act = (job: () => Promise<SfOpenMessageValue | void>, success?: SfOpenMessageValue) => props.perform(async () => {
    setError(''); setNotice('')
    try { const result = await job(); if (live.current) setNotice(result ?? success ?? new SfFeedbackText("/source_d79c115284fb0dc061668511", '进度已更新。')) }
    catch (cause) { if (live.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_f58560e4c9c3dd077ba3a718", '本次操作尚未完成，请保留原记录。'))) }
    finally { if (live.current) await load() }
  })
  const send = (resume = false) => act(async () => {
    const abort = new AbortController(); controller.current = abort; stopRequested.current = false; setSending(true)
    try {
      if (resume) await resumeTtrpgOpenPublicSituationDeskV1({ ...input(), aiConfig: config, signal: abort.signal })
      else {
        if (!shared || !delegated) throw new SfProjectCopyError("/source_2376aafa662d3b909a35d5c2", '请先确认本次共享与一次委托。')
        await requestTtrpgOpenPublicSituationDeskV1({ ...input(), aiConfig: config, signal: abort.signal, submissionKey: crypto.randomUUID(), rawInput: draft,
          maximumCostUsd: Number(cost), sharingDecision: 'share-this-request-with-current-party', delegationDecision: 'adopt-this-one-candidate',
          ...(includeRuntimeEntities ? { includeRuntimeEntities: true } : {}) })
      }
    } catch (cause) { if (!stopRequested.current) throw cause }
    finally {
      try { if (stopRequested.current) await finishTtrpgOpenPublicSituationDeskV1(input()) }
      finally { controller.current = null; if (live.current) { setSending(false); setShared(false); setDelegated(false) } }
    }
    return stopRequested.current
      ? new SfOpenMessageText('/source_1a0b9530e12e5432399edd6e', '本次共同请求已结束，原回答及费用记录保留。')
      : new SfOpenMessageText('/source_f4efd4fe87774c4af2b900ab', '本次请求已处理，请查看保存状态；局势需要单独启用。')
  })
  if (!page && !readError) return null
  return <details className="sf-open-table-card" data-testid="ttrpg-open-public-situation-desk" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary><SfProjectMessage id="/source_cc0839ca607aff389a036fa1" /></summary>
    <p><SfProjectMessage id="/source_ec7d992f6eb68729d8adf9b1" /></p>
    {error && <p role="alert">{error}</p>}{readError && <p role="alert">{readError}</p>}{notice && <p role="status">{notice}</p>}
    <button disabled={props.busy} onClick={() => { setError(''); void load() }}><SfProjectMessage id="/source_a60f3bfebd8b892aea153d95" /></button>
    {page?.canRequest && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_5e82fed5fdb08198e3914c20" /></legend>
      <label><SfProjectMessage id="/source_3768c3323b28c40baf00490a" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_b3e3e703b3462d4b625fbcf4")} maxLength={20000} value={draft} onChange={e => setDraft(e.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_7e39fd1b9fcfe310f739b4ff" params={{p0: (<input aria-label={sfProjectCopy.text("/source_c3f44bf73d823a3aba34487f")} type="number" min="0" max="1000" step="0.01" value={cost} onChange={e => setCost(e.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_88bd9e66157a73932d9670fc" params={{p0: (<input type="checkbox" checked={includeRuntimeEntities} disabled={!page.runtimeInstanceCount} onChange={e => setIncludeRuntimeEntities(e.target.checked)} />), p1: (page.runtimeInstanceCount)}} /></label>
      <p><SfProjectMessage id="/source_4f407a25152b0430f96ff885" /></p>
      <label><SfProjectMessage id="/source_3a7fa506722ea2dd12e3daf3" params={{p0: (<input type="checkbox" checked={shared} onChange={e => setShared(e.target.checked)} />)}} /></label>
      <label><SfProjectMessage id="/source_695a5acade7b8a980066338a" params={{p0: (<input type="checkbox" checked={delegated} onChange={e => setDelegated(e.target.checked)} />)}} /></label>
      <button disabled={!shared || !delegated || !draft.trim() || !cost.trim()} onClick={() => void send()}><SfProjectMessage id="/source_40e657b2eced4bba082cd564" /></button>
    </fieldset>}
    {page && !page.canRequest && <p>{page.unavailable}</p>}
    {sending && <button onClick={() => { stopRequested.current = true; controller.current?.abort() }}><SfProjectMessage id="/source_4736f7174b66caa3ef42ac5e" /></button>}
    {page?.request && !page.request.local && <p><SfProjectMessage id="/source_bdacee6bcd5961ee2a564e2f" /></p>}
    {page?.request?.local && page.currentWindow && ['authorized', 'prepared'].includes(page.request.status) && <aside><p><SfProjectMessage id="/source_e61129c7be59c74d6c0ce1c7" /></p>
      <button disabled={props.busy} onClick={() => void send(true)}><SfProjectMessage id="/source_d7c0e6e5fbcfa7456e072a75" /></button></aside>}
    {page?.request?.status === 'dispatched' && <p role="status"><SfProjectMessage id="/source_9a71b49f789b313b5e5c7eec" /></p>}
    {!sending && page?.request?.responseRecovery === 'saved-response' && <button disabled={props.busy} onClick={() => void act(async () => { await repairTtrpgOpenPublicSituationDeskResponseV1(input()) }, new SfOpenMessageText("/source_603c68c9f36bea79f2a7e0ab",'已恢复原回答回执，未再次请求模型。'))}><SfProjectMessage id="/source_9d37465ece0a41ae48e7d221" /></button>}
    {!sending && page?.request?.responseRecovery === 'unobserved' && <aside><p><SfProjectMessage id="/source_5568a44fb3a6176cb14623fa" /></p>
      <button disabled={props.busy} onClick={() => void act(async () => { await abandonTtrpgOpenPublicSituationDeskWaitV1({ ...input(), decision: 'abandon-wait-as-unknown' }) }, new SfOpenMessageText("/source_e7fc07637c1e9421dc652d6f",'已结束等待，原结果与费用仍按未知保留。'))}><SfProjectMessage id="/source_c938df0686584be78b019a0e" /></button></aside>}
    {page?.request?.status === 'unknown' && <p><SfProjectMessage id="/source_10b8753e7840b6613b9f2b41" /></p>}
    {page?.request?.status === 'failed' && <p><SfProjectMessage id="/source_a06904290dfc66d68d0863c0" /></p>}
    {page?.summary && !page.adopted && <p role="status"><SfProjectMessage id="/source_414adaf8d225e01560485b27" params={{p0: (['ready', 'usable-with-warnings'].includes(page.summary.status) ? getSfHelperCopy().text("/source_daa521c6db474877ef55c2af") : getSfHelperCopy().text("/source_65ac5d599747062d708cbe86"))}} /></p>}
    {page?.request?.local && page.request.status === 'succeeded' && page.currentWindow && !page.summary && <button disabled={props.busy} onClick={() => void act(async () => { await finalizeTtrpgOpenPublicSituationDeskV1(input()) })}><SfProjectMessage id="/source_a0c5e5f9679e43ee7433a696" /></button>}
    {(page?.canFinalize || page?.receiptPending) && <button disabled={props.busy} onClick={() => void act(async () => { await finalizeTtrpgOpenPublicSituationDeskV1(input()) }, new SfOpenMessageText("/source_3f098156caee7bcdcb931fc9",'已完成原候选采用与回执，未再次请求模型。'))}>{page.receiptPending ? <SfProjectMessage2 id="/source_1d7cf6baa1ebfd43f4ba843c" /> : <SfProjectMessage2 id="/source_ce14f856f04d4a2c4415b823" />}</button>}
    {page?.adopted && <p role="status"><SfProjectMessage id="/source_764f4690aef27da151c8c66a" /></p>}
    {page?.currentWindow && <button disabled={props.busy || page.request?.status === 'dispatched'} onClick={() => void act(async () => { await finishTtrpgOpenPublicSituationDeskV1(input()) }, new SfOpenMessageText("/source_82bb488a0806359c194325fa",'本次共同请求已结束，已保存定义和原记录保留。'))}>{page.adopted ? <SfProjectMessage2 id="/source_f4fd67de7cfdf3866e56fea0" /> : <SfProjectMessage2 id="/source_475e1801a7ffe0c20ce09711" />}</button>}
    {page?.stopRepairs.map(epochKey => <button key={epochKey} disabled={props.busy} onClick={() => void act(async () => { await reconcileTtrpgOpenStoppedPublicSituationV1({ ...input(), epochKey }) }, new SfOpenMessageText("/source_f34b82762b65c2f109580d70",'原共同请求结束记录已补齐。'))}><SfProjectMessage id="/source_fd3a070744f21833e1a01ca0" /></button>)}
    {Boolean(page?.accepted.length) && <section aria-label={sfProjectCopy.text("/source_2908e871f2f5058d538cc602")}><h3><SfProjectMessage id="/source_2908e871f2f5058d538cc602" /></h3>{page!.accepted.map(r => <article key={r.templateKey}><p>{r.title} · {{ active: sfDisplayCopy.text("/source_e2c6c51d09a9d2b4fa9e0414"), queued: sfDisplayCopy.text("/source_a855fd34bbcc0e58ce8a29a0"), saved: sfDisplayCopy.text("/source_db03f2bc1ce17ae63655189b") }[r.status]}</p>
      <button disabled={props.busy || !page!.canEnable || r.status !== 'saved'} onClick={() => void act(async () => {
        const event = await enableTtrpgOpenPublicSituationDeskV1({ ...input(), templateKey: r.templateKey, submissionKey: crypto.randomUUID() })
        const result = JSON.parse(event.payloadJson).result as { transition: 'activated' | 'queued' | 'existing' | 'rejected' }
        return {
          activated: new SfOpenMessageText('/source_41638ba08cb274525f4dc78c', '该局势已启用。'),
          queued: new SfOpenMessageText('/source_583cd3f4a8245a4f140b3106', '局势已进入等待队列。'),
          existing: new SfOpenMessageText('/source_0f072a0d86d54712190c06a8', '该局势已在运行或等待。'),
          rejected: new SfOpenMessageText('/source_489a7cc766afdd865e9e7a75', '未满足启用条件，已保存定义仍保留。'),
        }[result.transition]
      })}><SfProjectMessage id="/source_2b01d227895b3bd4c005fc9a" params={{p0: (r.title)}} /></button></article>)}</section>}
  </details>
}
