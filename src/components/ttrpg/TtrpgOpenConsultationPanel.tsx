import { getLang } from '../../i18n'
import { presentConsultationUnavailableV1 } from '../../lib/ttrpg/open-human-consultation'
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import type {ProjectUiMessage as SfFeedbackMessage} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { readTtrpgOpenConsultationDeskV1, startTtrpgOpenConsultationDeskV1, consultTtrpgOpenConsultationDeskV1,
  closeTtrpgOpenConsultationDeskV1, type TtrpgOpenConsultationDeskV1 } from '../../lib/ttrpg/open-consultation-desk'
import type { TtrpgOpenConsultationInputV1 } from '../../lib/ttrpg/open-human-consultation'
import { prepareTtrpgOpenClueShareV1, confirmTtrpgOpenClueShareV1, type TtrpgOpenClueShareReviewV1 } from '../../lib/ttrpg/open-knowledge-share-desk'
import { readTtrpgOpenSettledViewV1 } from '../../lib/ttrpg/open-read-conflict'

type Props = { input: TtrpgOpenConsultationInputV1; sequence: number; busy: boolean; open?: boolean; onOpenChange?: (open: boolean) => void; perform: (job: () => Promise<void>) => Promise<void> }
export default function TtrpgOpenConsultationPanel(props: Props) {
  return <Consultation key={JSON.stringify(props.input)} {...props} />
}
function Consultation(props: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const [expanded, setExpanded] = useState(false), [page, setPage] = useState<TtrpgOpenConsultationDeskV1 | null>(null)
  const [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState(''), [tableKey, setTableKey] = useState(''), [tier, setTier] = useState(''), [question, setQuestion] = useState('')
  const [sourceKey, setSourceKey] = useState(''), [audience, setAudience] = useState<'private' | 'party' | 'public'>('party'), [recipients, setRecipients] = useState<string[]>([])
  const [pending, setPending] = useState<{ sequence: number; review: TtrpgOpenClueShareReviewV1 } | null>(null), [agreed, setAgreed] = useState(false)
  const isExpanded = props.open ?? expanded
  const live = useRef(true), generation = useRef(0), locked = useRef(false)
  const { scope: { projectId, worldId, workId }, sessionId, viewerKey } = props.input
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const refresh = useCallback(async () => {
    const token = ++generation.current
    try {
      const value = await readTtrpgOpenSettledViewV1(() => readTtrpgOpenConsultationDeskV1(input()), () => live.current && token === generation.current)
      if (value && live.current && token === generation.current) { setPage(value); setError('') }
    } catch (cause) { if (live.current && token === generation.current) { setPage(null); setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_a74ebcb45e184ea574524368", '咨询暂时无法读取，请核对原进度。'))) } }
  }, [input, setError])
  useEffect(() => { live.current = true; generation.current += 1; return () => { live.current = false } }, [])
  useEffect(() => { setPending(null); setAgreed(false); if (isExpanded) void refresh() }, [isExpanded, props.sequence, refresh])
  const view = page?.sequence === props.sequence ? page : null, review = pending?.sequence === props.sequence ? pending.review : null
  const source = view?.sharing.sources.find(row => JSON.stringify([row.knowledgeKey, row.actorKey]) === sourceKey)
  const table = view?.tables.find(row => row.key === tableKey)
  const resetReview = () => { setPending(null); setAgreed(false); setError(''); setNotice('') }
  const act = (job: () => Promise<void>, message: SfFeedbackMessage) => props.perform(async () => {
    if (locked.current || !live.current) return
    locked.current = true; setError(''); setNotice('')
    try { await job(); if (live.current) setNotice(message) }
    catch (cause) { if (live.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_9468196449b6cd6eae9aab6a", '操作未完成，请先读取原进度。'))) }
    finally { locked.current = false; if (live.current) await refresh() }
  })
  return <details className="sf-open-table-card" data-testid="ttrpg-open-consultation-desk" open={isExpanded}
    onToggle={event => { setExpanded(event.currentTarget.open); props.onOpenChange?.(event.currentTarget.open) }}>
    <summary><SfProjectMessage id="/source_890f16bd83144624a9629cbf" /></summary>
    <p><SfProjectMessage id="/source_4d5197387e1d6d33e537a01b" /></p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {isExpanded && <>
      <button disabled={props.busy} onClick={() => { setError(''); void refresh() }}><SfProjectMessage id="/source_028b005aa7856601e8ebe919" /></button>
      {!view && !error && <p role="status"><SfProjectMessage id="/source_dfad07577733c923c7f39345" /></p>}
      {view && <>
        {view.unavailable && <p>{presentConsultationUnavailableV1(view.unavailable, getLang())}</p>}
        <button disabled={props.busy || !view.canStart} onClick={() => void act(async () => {
          await startTtrpgOpenConsultationDeskV1({ ...input(), submissionKey: crypto.randomUUID(), decision: 'start-this-consultation-and-sharing' })
        }, new SfFeedbackText("/source_a946ed5cf919a2f3b8fd5ba0", '本次咨询与交流已开始。'))}><SfProjectMessage id="/source_fb2da98752058948da634c97" /></button>
        <button disabled={props.busy || !view.canClose} onClick={() => void act(async () => {
          await closeTtrpgOpenConsultationDeskV1({ ...input(), submissionKey: crypto.randomUUID() })
        }, new SfFeedbackText("/source_0971906cda5757732d393c96", '本次咨询与交流已结束，原结果和分享记录已保留。'))}><SfProjectMessage id="/source_0731239e3d9800ecb178a427" /></button>
        <fieldset disabled={props.busy || !view.canConsult}><legend><SfProjectMessage id="/source_8bc0fdb17cce9f3ad71d21f4" /></legend>
          <p><SfProjectMessage id="/source_041bfe5a6404da827e908653" params={{p0: (view.remainingConsultations)}} /></p>
          <label><SfProjectMessage id="/source_07beeed380440be71f2d14c0" params={{p0: (<select aria-label={sfProjectCopy.text("/source_1d292cda7b547466f35a4981")} value={tableKey} onChange={event => { setTableKey(event.target.value); setTier('') }}>
            <option value=""><SfProjectMessage id="/source_0d6b33cff496e44e96e152c8" /></option>{view.tables.map(row => <option key={row.key} value={row.key}>{row.title}</option>)}
          </select>)}} /></label>
          {Boolean(table?.tiers.length) && <label><SfProjectMessage id="/source_ec41786e064dbf560540b88e" params={{p0: (<select aria-label={sfProjectCopy.text("/source_edfd8403fa1e8e5db3ec8e52")} value={tier} onChange={event => setTier(event.target.value)}>
            <option value=""><SfProjectMessage id="/source_6a7caaeadbc68c0e0b9b643f" /></option>{table!.tiers.map(row => <option key={row.key} value={row.key}>{row.label}</option>)}
          </select>)}} /></label>}
          <label><SfProjectMessage id="/source_239feed22e5e08e5aa634cc8" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_1da9c10bd3eb7c069e0fd401")} maxLength={2000} value={question} onChange={event => setQuestion(event.target.value)} />)}} /></label>
          <button disabled={!table || !question.trim() || Boolean(table.tiers.length) && !tier} onClick={() => void act(async () => {
            await consultTtrpgOpenConsultationDeskV1({ ...input(), submissionKey: crypto.randomUUID(), oracleKey: tableKey, question, likelihoodTierKey: tier || null })
            if (live.current) setQuestion('')
          }, new SfFeedbackText("/source_15ae4e81a37d25d7a88ae916", '本次原咨询结果已保存，刷新不会重新咨询。'))}><SfProjectMessage id="/source_a89dc922670534280160ee8d" /></button>
        </fieldset>
        <section aria-label={sfProjectCopy.text("/source_4921bf346d4a9a81fdac2477")}>{view.history.map(row => <article key={JSON.stringify(row.sourceRef)}>
          <p><SfProjectMessage id="/source_f965df1eb8ca02261ead6cab" params={{p0: (row.worldTurn), p1: (row.audience === 'gm-only' ? getSfHelperCopy().text("/source_9ab8b5dd3c9df866756d2b86") : row.audience === 'public' ? getSfHelperCopy().text("/source_7a73baf0ce9abe54e3b5011d") : getSfHelperCopy().text("/source_2fd058a25f89031c03558c16")), p2: (row.question)}} /></p><p><SfProjectMessage id="/source_b350316730587782b74bc609" params={{p0: (row.result)}} /></p>
        </article>)}</section>
        <section aria-label={sfProjectCopy.text("/source_179f116d27587eb301a1cda4")}>
          <h3><SfProjectMessage id="/source_179f116d27587eb301a1cda4" /></h3><p><SfProjectMessage id="/source_cbe8aeb8e2713b13772290be" /></p>
          {!review && <fieldset disabled={props.busy || !view.sharing.canShare}>
            <label><SfProjectMessage id="/source_967ed2e455383c4da4405eef" params={{p0: (<select aria-label={sfProjectCopy.text("/source_bb3ed714a0c6c6a6348d9eab")} value={sourceKey} onChange={event => { setSourceKey(event.target.value); resetReview() }}>
              <option value=""><SfProjectMessage id="/source_7749befd6c4f9010c3e3bda1" /></option>{view.sharing.sources.map(row => <option key={JSON.stringify([row.knowledgeKey, row.actorKey])} value={JSON.stringify([row.knowledgeKey, row.actorKey])}>{row.actorName}：{row.title} · {row.reliability === 'observed' ? <SfProjectMessage2 id="/source_50dcc839fd397e90e7f3711d" /> : row.reliability === 'hearsay' ? <SfProjectMessage2 id="/source_e3df8b7e7b0af50e230ce0d4" /> : <SfProjectMessage3 id="/source_babc42f10899ba2983c282d2" />}</option>)}
            </select>)}} /></label>
            {source && <p className="whitespace-pre-wrap">{source.description}</p>}
            <label><SfProjectMessage id="/source_a367f8a35bf028c0f6f9e12b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_0e279d3f42b25dfde7085d19")} value={audience} onChange={event => { setAudience(event.target.value as typeof audience); setRecipients([]); resetReview() }}>
              <option value="party"><SfProjectMessage id="/source_4c718ce772b7d5dc047154dc" /></option>{view.sharing.privateAllowed && <option value="private"><SfProjectMessage id="/source_f7b84e58719ec45932e4eb10" /></option>}<option value="public"><SfProjectMessage id="/source_7a73baf0ce9abe54e3b5011d" /></option>
            </select>)}} /></label>
            {audience === 'party' && <p><SfProjectMessage id="/source_d9b4c03c6ae2a53f13789985" params={{p0: (view.sharing.players.map(row => row.name).join('、'))}} /></p>}
            {audience === 'private' && view.sharing.players.map(row => <label key={row.actorKey}><SfProjectMessage id="/source_b6082a79001c22cc0ff7a9b1" params={{p0: (<input type="checkbox" checked={recipients.includes(row.actorKey)}
              onChange={() => { setRecipients(values => values.includes(row.actorKey) ? values.filter(value => value !== row.actorKey) : [...values, row.actorKey]); resetReview() }} />), p1: (row.name)}} /></label>)}
            {audience === 'public' && <p><SfProjectMessage id="/source_48a59a417ed53a43928431ec" /></p>}
            <button disabled={!source || audience === 'private' && !recipients.length} onClick={() => void act(async () => {
              const value = await prepareTtrpgOpenClueShareV1({ ...input(), submissionKey: crypto.randomUUID(), actorKey: source!.actorKey, sourceKnowledgeKey: source!.knowledgeKey, audience,
                recipientActorKeys: audience === 'public' ? [] : audience === 'party' ? view.sharing.players.map(row => row.actorKey) : recipients })
              if (live.current) { setPending({ sequence: props.sequence, review: value }); setAgreed(false) }
            }, new SfFeedbackText("/source_d99a592ee84895f340ecd520", '请核对准确文字、范围和接收者，再决定是否分享。'))}><SfProjectMessage id="/source_aa6e71bb18079f84683a49bc" /></button>
          </fieldset>}
          {review && <section aria-label={sfProjectCopy.text("/source_b1802acb45d89d5ee72baf31")}>
            <h4>{review.title}</h4><p className="whitespace-pre-wrap">{review.description}</p><p><SfProjectMessage id="/source_7ed951c8a8755f1119410b38" params={{p0: (review.actorName)}} /></p>
            <p><SfProjectMessage id="/source_3a5e87523e0e817f80702461" params={{p0: (review.audience === 'public' ? getSfHelperCopy().text("/source_7a73baf0ce9abe54e3b5011d") : review.audience === 'party' ? getSfHelperCopy().text("/source_4c718ce772b7d5dc047154dc") : getSfHelperCopy().text("/source_f7b84e58719ec45932e4eb10")), p1: (review.recipients.join('、') || getSfHelperCopy().text("/source_0e927fe00380e04ade026086")), p2: (review.reliability === 'belief' ? getSfHelperCopy().text("/source_babc42f10899ba2983c282d2") : getSfHelperCopy().text("/source_e3df8b7e7b0af50e230ce0d4"))}} /></p>
            <label><SfProjectMessage id="/source_1e5848968c75cab117d2ce00" params={{p0: (<input type="checkbox" disabled={props.busy} checked={agreed} onChange={event => setAgreed(event.target.checked)} />)}} /></label>
            <button disabled={props.busy || !agreed} onClick={() => void act(async () => {
              await confirmTtrpgOpenClueShareV1({ ...input(), review, decision: 'share-this-exact-clue-with-these-recipients' })
              if (live.current) { setPending(null); setAgreed(false); setSourceKey('') }
            }, new SfFeedbackText("/source_d04742152e0f301983293a7d", '这段线索已按指定范围分享，原观察和转述来源已保留。'))}><SfProjectMessage id="/source_ce340812db3131c84d802c11" /></button>
            <button disabled={props.busy} onClick={resetReview}><SfProjectMessage id="/source_3c8aa501acdfded2ae36ffc9" /></button>
          </section>}
        </section>
      </>}
    </>}
  </details>
}
