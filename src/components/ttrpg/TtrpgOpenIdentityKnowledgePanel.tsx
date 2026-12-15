import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { readTtrpgOpenIdentityKnowledgeDeskV1, prepareTtrpgOpenIdentityKnowledgeV1, confirmTtrpgOpenIdentityKnowledgeReviewV1,
  type TtrpgOpenIdentityKnowledgeDeskInputV1, type TtrpgOpenIdentityKnowledgeDeskV1, type TtrpgOpenIdentityKnowledgeReviewV1 } from '../../lib/ttrpg/open-identity-knowledge-service'

export default function TtrpgOpenIdentityKnowledgePanel(props: { input: TtrpgOpenIdentityKnowledgeDeskInputV1; sequence: number; busy: boolean; onChanged: () => Promise<void> }) {
  const sfProjectCopy = useSfProjectCopy()

  const { scope: { projectId, worldId, workId }, sessionId, viewerKey } = props.input
  const identity = `${projectId}:${worldId}:${workId}:${sessionId}:${viewerKey}`, current = useRef({ identity })
  if (current.current.identity !== identity) current.current = { identity }
  const [page, setPage] = useState<{ visit: object; value: TtrpgOpenIdentityKnowledgeDeskV1 } | null>(null)
  const [pending, setPending] = useState<{ visit: object; sequence: number; value: TtrpgOpenIdentityKnowledgeReviewV1 } | null>(null)
  const [mode, setMode] = useState<'observation' | 'share'>('observation'), [source, setSource] = useState(''), [refs, setRefs] = useState<string[]>([]), [recipients, setRecipients] = useState<string[]>([])
  const [agreed, setAgreed] = useState(false), [working, setWorking] = useState(false), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState('')
  const live = useRef(false), revision = useRef(0), locked = useRef(false), visit = current.current
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const refresh = useCallback(async () => {
    const owner = visit, token = ++revision.current
    if (current.current !== owner) return
    try { const value = await readTtrpgOpenIdentityKnowledgeDeskV1(input()); if (live.current && current.current === owner && revision.current === token) setPage({ visit: owner, value }) }
    catch { if (live.current && current.current === owner && revision.current === token) { setPage(null); setError(new SfProjectCopyText("/source_64ecc73bf51a2c0eed98ab4b", '知识暂不可读取，请重新读取或核对原存档。')) } }
  }, [input, visit, setError])
  useEffect(() => {
    live.current = true; locked.current = false; setPage(null); setPending(null); setMode('observation'); setSource(''); setRefs([]); setRecipients([]); setAgreed(false); setWorking(false); setError(''); setNotice('')
    return () => { live.current = false }
  }, [identity, setError, setNotice])
  useEffect(() => { void refresh() }, [refresh, props.sequence])
  const view = page?.visit === visit && page.value.sequence === props.sequence ? page.value : null, review = pending?.visit === visit && pending.sequence === props.sequence ? pending.value : null
  const root = view?.roots.find(row => row.knowledgeKey === source), shared = view?.shareSources.find(row => `${row.knowledgeKey}:${row.actorKey}` === source)
  const choices = mode === 'share' ? shared?.identities ?? [] : view?.instances ?? []
  const receivers = view?.players.filter(row => mode === 'share' || root?.observerActorKeys.includes(row.actorKey)) ?? []
  const disabled = props.busy || working, reset = () => { setPending(null); setAgreed(false); setError(''); setNotice('') }
  const toggle = (values: string[], key: string) => values.includes(key) ? values.filter(value => value !== key) : [...values, key]
  const act = async (job: () => Promise<void>) => {
    if (locked.current || current.current !== visit) return
    locked.current = true; setWorking(true); setError(''); setNotice('')
    try { await job() } catch (cause) { if (live.current && current.current === visit) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_bfe92153b23251074c34498b", '本次核对失败，请重新读取。'))) }
    finally { if (live.current && current.current === visit) { locked.current = false; setWorking(false) } }
  }
  return <section className="space-y-3 rounded border p-3" aria-label={sfProjectCopy.text("/source_e3e7d8482fc3406fd94af63b")} data-testid="ttrpg-open-identity-knowledge-panel">
    <h3 className="font-medium"><SfProjectMessage id="/source_e3e7d8482fc3406fd94af63b" /></h3>
    <p className="text-sm"><SfProjectMessage id="/source_1314a84985444eba48461ba8" /></p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <button disabled={disabled} onClick={() => { setError(''); void refresh() }}><SfProjectMessage id="/source_f8d059e757a01ee51cbd36b2" /></button>
    {view && <><ul>{view.learned.map((row, index) => <li key={index}>{row.name} · {row.reliability === 'observed' ? <SfProjectMessage2 id="/source_5092544eb8a5bdb671d6a0c1" /> : row.reliability === 'hearsay' ? <SfProjectMessage2 id="/source_e3df8b7e7b0af50e230ce0d4" /> : <SfProjectMessage4 id="/source_babc42f10899ba2983c282d2" />} · {row.evidence}</li>)}</ul>
      {!view.canReview && <p><SfProjectMessage id="/source_25b8dc47baffc3ec2efada6b" /></p>}
      {view.canReview && !review && <fieldset disabled={disabled} className="space-y-2">
        <label><SfProjectMessage id="/source_44835dd361340fc5e8665cc4" params={{p0: (<select aria-label={sfProjectCopy.text("/source_3f2fb99ed20177ef887758a3")} value={mode} onChange={event => { setMode(event.target.value as typeof mode); setSource(''); setRefs([]); setRecipients([]); reset() }}><option value="observation"><SfProjectMessage id="/source_99d385085ae6ade70bfed8eb" /></option><option value="share"><SfProjectMessage id="/source_911eeddc9c9e4a7e21b18e23" /></option></select>)}} /></label>
        <label><SfProjectMessage id="/source_9a2c7ca7709397ec08da5039" params={{p0: (<select aria-label={sfProjectCopy.text("/source_6eb61ff152fee6c848a03f8b")} value={source} onChange={event => { setSource(event.target.value); setRefs([]); setRecipients([]); reset() }}><option value=""><SfProjectMessage id="/source_50b2287a2c5a14c6388c55af" /></option>
          {mode === 'observation' ? view.roots.map(row => <option key={row.knowledgeKey} value={row.knowledgeKey}>{row.title}</option>) : view.shareSources.map(row => <option key={`${row.knowledgeKey}:${row.actorKey}`} value={`${row.knowledgeKey}:${row.actorKey}`}>{row.actorName}：{row.title} · {row.reliability === 'observed' ? <SfProjectMessage2 id="/source_50dcc839fd397e90e7f3711d" /> : <SfProjectMessage2 id="/source_e3df8b7e7b0af50e230ce0d4" />}</option>)}
        </select>)}} /></label>
        {(root || shared) && <p className="whitespace-pre-wrap">{(mode === 'observation' ? root : shared)?.description}</p>}
        <div><SfProjectMessage id="/source_98aefacb51f68b255b70aedd" params={{p0: (choices.map(row => <label key={row.entityRef} className="block"><input type="checkbox" checked={refs.includes(row.entityRef)} onChange={() => { setRefs(toggle(refs, row.entityRef)); reset() }} />{row.name}</label>))}} /></div>
        <div><SfProjectMessage id="/source_8ec63121c917088ca036b5a6" params={{p0: (receivers.map(row => <label key={row.actorKey} className="block"><input type="checkbox" checked={recipients.includes(row.actorKey)} onChange={() => { setRecipients(toggle(recipients, row.actorKey)); reset() }} />{row.name}</label>))}} /></div>
        <button disabled={!source || refs.length === 0 || recipients.length === 0} onClick={() => void act(async () => {
          const value = await prepareTtrpgOpenIdentityKnowledgeV1({ ...input(), submissionKey: crypto.randomUUID(), request: { mode, actorKey: mode === 'share' ? shared!.actorKey : view.humanGm ? null : view.actorKey,
            sourceKnowledgeKey: mode === 'share' ? shared!.knowledgeKey : source, entityRefs: refs, audience: 'private', recipientActorKeys: recipients } })
          if (live.current && current.current === visit) { setPending({ visit, sequence: props.sequence, value }); setAgreed(false) }
        })}><SfProjectMessage id="/source_dbc0bbcd42988985fd0e9489" /></button>
      </fieldset>}
    </>}
    {review && <div className="space-y-2" aria-label={sfProjectCopy.text("/source_3bc69c20850740ac40f5bc20")} data-testid="ttrpg-open-identity-knowledge-review">
      <p>{review.evidence.title}：{review.evidence.description}</p><p><SfProjectMessage3 id="/source_fcbb14fed34c1ddb436beaec" params={{p0: (review.identities.map(row => row.name).join('、'))}} /></p><p><SfProjectMessage id="/source_c81299c4c9e89711c58170f5" params={{p0: (review.recipients.join('、')), p1: (review.mode === 'share' ? getSfHelperCopy().text("/source_1574f7ed3fee83acd25b2b1e") : getSfHelperCopy().text("/source_9d4b816782008990d01c5a33"))}} /></p>
      <label><SfProjectMessage id="/source_2d4a13d5c4beb8c3211b8093" params={{p0: (<input type="checkbox" disabled={disabled} checked={agreed} onChange={event => setAgreed(event.target.checked)} />)}} /></label>
      <button disabled={disabled || !agreed} onClick={() => void act(async () => {
        await confirmTtrpgOpenIdentityKnowledgeReviewV1({ ...input(), review, decision: 'confirm-these-identities-and-recipients' })
        if (live.current && current.current === visit) { setPending(null); setAgreed(false); setNotice(new SfProjectCopyText("/source_c85820e82265cba9ccfc4383", '知识已保存，原实例范围与机械状态保持原记录。')); await props.onChanged(); await refresh() }
      })}><SfProjectMessage id="/source_71c57ece0c48d887f7bdb536" /></button>
      <button disabled={disabled} onClick={() => { setPending(null); setAgreed(false) }}><SfProjectMessage id="/source_557d4dcfec52a672e45b413d" /></button>
    </div>}
  </section>
}
