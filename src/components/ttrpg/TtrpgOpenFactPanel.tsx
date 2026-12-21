import { useTranslation as useDeskLanguage } from '../../i18n'
import { ProjectCopyText as SfFactMessageText } from '../../i18n/project-copy-value'
import { preserveProjectUiMessage as preserveSfFactMessage, renderProjectUiMessage as renderSfFactMessage, type ProjectUiMessage as SfFactMessage } from '../../i18n/project-message-state'
import { getTtrpgFactLabels, displayTtrpgFactScalar } from '../../i18n/ttrpg-fact-labels'
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { factReviewRows, readTtrpgOpenFactDeskV1, prepareTtrpgOpenFactDeskAssertionV1, prepareTtrpgOpenFactDeskRetirementV1, confirmTtrpgOpenFactDeskV1,
  startTtrpgOpenFactDeskConsultationV1, consultTtrpgOpenFactDeskV1, closeTtrpgOpenFactDeskV1, type TtrpgOpenFactDeskInputV1 } from '../../lib/ttrpg/open-fact-desk'
import type { TtrpgOpenFactDeskReviewV1 } from '../../lib/ttrpg/open-fact-desk-contract'
import type { TtrpgOpenAudience, TtrpgOpenFactKind } from '../../lib/ttrpg/open-contract'

type Desk = Awaited<ReturnType<typeof readTtrpgOpenFactDeskV1>>
const empty = () => ({ oracle: '', subject: '', predicate: '', object: '', kind: '' as TtrpgOpenFactKind | '', value: 'true', detail: '',
  audience: 'gm-only' as TtrpgOpenAudience, recipients: [] as string[], sources: [] as string[], runtime: false, supersedes: '', supersedeReason: '' })
export default function TtrpgOpenFactPanel(props: { input: TtrpgOpenFactDeskInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void> }) {
  const sfProjectCopy = useSfProjectCopy()
  const { lang: deskLocale } = useDeskLanguage()
  const { audiences, kinds, predicates } = getTtrpgFactLabels()

  const { sessionId, viewerKey, scope: { projectId, worldId, workId } } = props.input, owner = `${projectId}:${worldId}:${workId}:${sessionId}:${viewerKey}`
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const identity = useRef(owner); identity.current = owner
  const live = useRef(true), revision = useRef(0)
  const [loaded, setLoaded] = useState<{ owner: string; page: Desk }>({ owner, page: null })
  const [message, setMessage] = useState<{ owner: string; error: SfFactMessage; notice: SfFactMessage }>({ owner, error: '', notice: '' }), [form, setForm] = useState(empty)
  const [reviewed, setReviewed] = useState<{ owner: string; value: TtrpgOpenFactDeskReviewV1 } | null>(null), [accepted, setAccepted] = useState(false), [retry, setRetry] = useState(false)
  const [question, setQuestion] = useState(''), [tableKey, setTableKey] = useState(''), [tier, setTier] = useState('')
  const [retireKey, setRetireKey] = useState(''), [retireReason, setRetireReason] = useState('')
  const page = loaded.owner === owner ? loaded.page : null, review = reviewed?.owner === owner ? reviewed.value : null
  const current = message.owner === owner ? { ...message, error: renderSfFactMessage(message.error)(), notice: renderSfFactMessage(message.notice)() } : { error: '', notice: '' }
  const load = useCallback(async () => {
    const token = ++revision.current, own = owner
    try {
      const next = await readTtrpgOpenFactDeskV1(input(), deskLocale)
      if (live.current && identity.current === own && token === revision.current) { setLoaded({ owner: own, page: next }); if (!next) { setReviewed(null); setAccepted(false) } }
    } catch (cause) {
      if (live.current && identity.current === own && token === revision.current) {
        setLoaded({ owner: own, page: null }); setMessage({ owner: own, error: cause instanceof Error ? preserveSfFactMessage(cause,cause.message) : new SfFactMessageText("/source_d3cc16fb8a4a98644cd1c31d",'事实进度暂时不可读取，请保留原记录。'), notice: '' })
      }
    }
  }, [input, owner, deskLocale])
  useEffect(() => {
    live.current = true; setForm(empty()); setReviewed(null); setAccepted(false); setRetry(false); setQuestion(''); setTableKey(''); setTier(''); setRetireKey(''); setRetireReason('')
    setMessage({ owner, error: '', notice: '' })
    return () => { live.current = false; revision.current += 1 }
  }, [owner])
  useEffect(() => { void load(); return () => { revision.current += 1 } }, [load, props.sequence])
  const edit = (patch: Partial<ReturnType<typeof empty>>) => { setForm(value => ({ ...value, ...patch })); setReviewed(null); setAccepted(false); setRetry(false) }
  const act = (job: () => Promise<SfFactMessage | void>) => props.perform(async () => {
    const own = owner
    setMessage({ owner: own, error: '', notice: '' })
    try { const notice = await job(); if (live.current && identity.current === own) setMessage({ owner: own, error: '', notice: notice ?? '' }) }
    catch (cause) { if (live.current && identity.current === own) setMessage({ owner: own, error: cause instanceof Error ? preserveSfFactMessage(cause,cause.message) : new SfFactMessageText("/source_18b5583d1146d48115429dc1",'本次操作尚未完成，请保留原版本。'), notice: '' }) }
    finally { if (live.current && identity.current === own) await load() }
  })
  const remember = (value: TtrpgOpenFactDeskReviewV1, own: string) => {
    if (live.current && identity.current === own) { setReviewed({ owner: own, value }); setAccepted(false); setRetry(false) }
  }
  if (!page && !current.error) return null
  const refs = page?.entities.filter(row => form.runtime || !row.dynamic) ?? [], predicate = page?.predicates.find(row => row.predicateKey === form.predicate) ?? page?.predicates[0]
  const oracle = page?.oracles.find(row => `${row.sourceRef.sessionKey}:${row.sourceRef.sequence}` === form.oracle) ?? page?.oracles[0]
  const kind = predicate?.allowedKinds.includes(form.kind as TtrpgOpenFactKind) ? form.kind as TtrpgOpenFactKind : predicate?.allowedKinds[0]
  const table = page?.tables.find(row => row.key === tableKey) ?? page?.tables[0]
  const sourceKeys = [...new Set([...form.sources, ...(form.supersedes ? [form.supersedes] : [])])]
  const prepare = () => act(async () => {
    if (!oracle || !predicate || !kind) throw new SfProjectCopyError("/source_ffb6df69ed7268b973854b2e", '请先保存原咨询结果，并选择完整事实内容。')
    const canonicalValue = predicate.valueType === 'boolean' ? form.value === 'true' : predicate.valueType === 'number' ? Number(form.value) : form.value
    const own = owner, value = await prepareTtrpgOpenFactDeskAssertionV1({ ...input(), submissionKey: crypto.randomUUID(), oracleSourceRef: oracle.sourceRef,
      includeRuntimeEntities: form.runtime, proposal: { kind, subjectRef: form.subject, predicateKey: predicate.predicateKey,
        objectRef: predicate.cardinality === 'many' ? form.object || null : null, canonicalValue, detail: form.detail, sourceFactRefs: sourceKeys,
        audience: form.audience, knownByActorKeys: form.audience === 'party' ? page!.recipients.map(row => row.key) : form.audience === 'private' ? form.recipients : [],
        supersedes: form.supersedes || null, supersedeReason: form.supersedes ? form.supersedeReason : null } })
    remember(value, own); return new SfFactMessageText("/source_4aedf4e51d3ab845b53e8372",'本版本已通过原事实预检，请完整审阅后再明确确认。')
  })
  return <details className="sf-open-table-card sf-open-fact-desk" data-testid="ttrpg-open-fact-desk">
    <summary><SfProjectMessage id="/source_e713e37655bfec1b5da2662c" /></summary>
    <p><SfProjectMessage id="/source_6a2cf1c08ada45773e24d5b7" /></p>
    {current.error && <p role="alert">{current.error}</p>}{current.notice && <p role="status">{current.notice}</p>}
    <button disabled={props.busy} onClick={() => void load()}><SfProjectMessage id="/source_85443e05806ae71ae4ae729a" /></button>
    {page && <>
      {page.canStart && <button disabled={props.busy} onClick={() => void act(async () => {
        await startTtrpgOpenFactDeskConsultationV1({ ...input(), submissionKey: crypto.randomUUID(), decision: 'start-this-fact-consultation' }, undefined, deskLocale); return new SfFactMessageText("/source_105c3996fab0b371698fa2bf",'本次咨询已开始。')
      })}><SfProjectMessage id="/source_b8a92da26e596f4c36123e06" /></button>}
      {!page.canPrepare && <p>{page.unavailable}</p>}
      {page.canConsult && table && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_3bd08b3797862c7d486e1d45" /></legend>
        <label><SfProjectMessage id="/source_16758d586a74039417fcb644" params={{p0: (<select aria-label={sfProjectCopy.text("/source_40c91143cd24bc7048d4ded3")} value={table.key} onChange={e => { setTableKey(e.target.value); setTier('') }}>{page.tables.map(row => <option key={row.key} value={row.key}>{row.title}</option>)}</select>)}} /></label>
        {table.tiers.length > 0 && <label><SfProjectMessage id="/source_c65a432f44d39b7bd7eebd47" params={{p0: (<select aria-label={sfProjectCopy.text("/source_f7f2eb103958565e4a30544c")} value={tier} onChange={e => setTier(e.target.value)}><option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{table.tiers.map(row => <option key={row.key} value={row.key}>{row.label}</option>)}</select>)}} /></label>}
        <label><SfProjectMessage id="/source_ddd84bc27907abb5d1dfc420" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_063597256f4bd1c289907519")} value={question} maxLength={2000} onChange={e => setQuestion(e.target.value)} />)}} /></label>
        <button disabled={!question.trim() || table.tiers.length > 0 && !tier} onClick={() => void act(async () => {
          await consultTtrpgOpenFactDeskV1({ ...input(), submissionKey: crypto.randomUUID(), decision: 'consult-this-once', oracleKey: table.key, question, likelihoodTierKey: tier || null }); return new SfFactMessageText("/source_6aef14c59d6d8e6aee5dc0b6",'原咨询结果已保存，尚未确认任何新事实。')
        })}><SfProjectMessage id="/source_d70049be2806bf84afb08d84" /></button>
      </fieldset>}
      {page.canPrepare && oracle && predicate && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_29a5bdcc090bdef13083e862" /></legend>
        <label><SfProjectMessage id="/source_b18fe868c13f9da660a7205f" params={{p0: (<select aria-label={sfProjectCopy.text("/source_ec9638ef2022fde4b6186995")} value={`${oracle.sourceRef.sessionKey}:${oracle.sourceRef.sequence}`} onChange={e => edit({ oracle: e.target.value })}>{page.oracles.map(row => <option key={`${row.sourceRef.sessionKey}:${row.sourceRef.sequence}`} value={`${row.sourceRef.sessionKey}:${row.sourceRef.sequence}`}><SfProjectMessage id="/source_5c6bcd79ab9fe427bfaa777a" params={{p0: (row.worldTurn), p1: (row.question), p2: (row.result)}} /></option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_f4fb158989ee41f30574c872" params={{p0: (<input type="checkbox" checked={form.runtime} onChange={e => edit({ runtime: e.target.checked, subject: '', object: '' })} />)}} /></label>
        <label><SfProjectMessage id="/source_290bfcf73d00b03670ccf45b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_b07273d21727a432f590b887")} value={form.subject} onChange={e => edit({ subject: e.target.value })}><option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{refs.map(row => <option key={row.key} value={row.key}>{row.name}{row.dynamic ? <SfProjectMessage2 id="/source_cf363bd1b75fac6b9a7b6edb" /> : ''}</option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_e7bcc37ca4d82f0dd3574afa" params={{p0: (<select aria-label={sfProjectCopy.text("/source_87f8dce301bc38f8ce6f8d1a")} value={predicate.predicateKey} onChange={e => { const next = page.predicates.find(row => row.predicateKey === e.target.value)!; edit({ predicate: next.predicateKey, value: next.valueType === 'boolean' ? 'true' : '', kind: '', object: '' }) }}>{page.predicates.map(row => <option key={row.predicateKey} value={row.predicateKey}>{predicates[row.predicateKey]}</option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_61d8a9f9a88fc06fa5322efc" params={{p0: (<select aria-label={sfProjectCopy.text("/source_ee18f056db9d98a12c27e985")} value={kind} onChange={e => edit({ kind: e.target.value as TtrpgOpenFactKind })}>{predicate.allowedKinds.map(key => <option key={key} value={key}>{kinds[key]}</option>)}</select>)}} /></label>
        {predicate.cardinality === 'many' && <label><SfProjectMessage id="/source_308d86ac0677b2883ec73928" params={{p0: (<select aria-label={sfProjectCopy.text("/source_8c889ef0ddeb0c1de39ab5c0")} value={form.object} onChange={e => edit({ object: e.target.value })}><option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{refs.map(row => <option key={row.key} value={row.key}>{row.name}</option>)}</select>)}} /></label>}
        <label><SfProjectMessage id="/source_75cf2f8e82eb42f2a49faacc" params={{p0: (predicate.valueType === 'boolean' ? <select aria-label={sfProjectCopy.text("/source_927f0730a68d07f3b34839bf")} value={form.value} onChange={e => edit({ value: e.target.value })}><option value="true"><SfProjectMessage id="/source_a5642d7f87e51dedba2f9bfc" /></option><option value="false"><SfProjectMessage id="/source_38e361538a014f538e539bb7" /></option></select>
          : predicate.valueType === 'entity-ref' ? <select aria-label={sfProjectCopy.text("/source_927f0730a68d07f3b34839bf")} value={form.value} onChange={e => edit({ value: e.target.value })}><option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{refs.map(row => <option key={row.key} value={row.key}>{row.name}</option>)}</select>
            : <input aria-label={sfProjectCopy.text("/source_927f0730a68d07f3b34839bf")} type={predicate.valueType === 'number' ? 'number' : 'text'} value={form.value} maxLength={20000} onChange={e => edit({ value: e.target.value })} />)}} /></label>
        <label><SfProjectMessage id="/source_9f971d5603a710109e30845d" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_3d177530c50320f618cdc155")} value={form.detail} maxLength={20000} onChange={e => edit({ detail: e.target.value })} />)}} /></label>
        <fieldset><legend><SfProjectMessage id="/source_fd0fe96f2d0f22207af3e2c4" /></legend>{page.sources.map(row => <label key={row.key}><input type="checkbox" checked={sourceKeys.includes(row.key)} disabled={row.key === form.supersedes || sourceKeys.length >= 100 && !sourceKeys.includes(row.key)} onChange={() => edit({ sources: form.sources.includes(row.key) ? form.sources.filter(key => key !== row.key) : [...form.sources, row.key] })} />{row.label}</label>)}</fieldset>
        <label><SfProjectMessage id="/source_3cc7fd165b44746933bc6987" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a3fa18cba0c171f20c0b5dbe")} value={form.audience} onChange={e => edit({ audience: e.target.value as TtrpgOpenAudience, recipients: [] })}>{Object.entries(audiences).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}} /></label>
        {form.audience === 'private' && <fieldset><legend><SfProjectMessage id="/source_83a43fd1df128bea4db59e5c" /></legend>{page.recipients.map(row => <label key={row.key}><input type="checkbox" checked={form.recipients.includes(row.key)} onChange={() => edit({ recipients: form.recipients.includes(row.key) ? form.recipients.filter(key => key !== row.key) : [...form.recipients, row.key] })} />{row.name}</label>)}</fieldset>}
        <label><SfProjectMessage id="/source_7722e7c6ed25571a04ee6a1b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_cca6704877c700a9e2d3c13e")} value={form.supersedes} onChange={e => edit({ supersedes: e.target.value })}><option value=""><SfProjectMessage id="/source_316e52c3da3f0a2073dc84fb" /></option>{page.facts.filter(row => !row.fact.retired).map(row => <option key={row.fact.factKey} value={row.fact.factKey}>{row.fact.detail}</option>)}</select>)}} /></label>
        {form.supersedes && <label><SfProjectMessage id="/source_2c6d93e8605a982bc44209d1" params={{p0: (<input aria-label={sfProjectCopy.text("/source_c7aadf96053724fcbdd77c22")} value={form.supersedeReason} maxLength={1000} onChange={e => edit({ supersedeReason: e.target.value })} />)}} /></label>}
        <button disabled={!form.subject || !form.detail.trim() || !form.value.trim() || predicate.cardinality === 'many' && !form.object || Boolean(form.supersedes && !form.supersedeReason.trim())} onClick={() => void prepare()}><SfProjectMessage id="/source_5e9d39fa4d4dedbd3d45ce55" /></button>
      </fieldset>}
      {review && <section aria-label={sfProjectCopy.text("/source_acd0af4327f69eec81b1f1c3")}><h3><SfProjectMessage id="/source_acd0af4327f69eec81b1f1c3" /></h3><dl>{factReviewRows(review, deskLocale).map(row => <div key={row.label}><dt>{row.label}</dt><dd style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.value}</dd></div>)}</dl>
        {!retry && review.envelope.baseSequence !== page.sequence && <p><SfProjectMessage id="/source_731c70f3afd8b0fe0a05a8e5" /></p>}
        {retry && <p><SfProjectMessage id="/source_6c75323abefb859dbd9fc2eb" /></p>}
        <label><SfProjectMessage id="/source_6ecb7905a5f597255bcd4cb3" params={{p0: (<input type="checkbox" checked={accepted} disabled={props.busy} onChange={e => setAccepted(e.target.checked)} />)}} /></label>
        <button disabled={props.busy || !accepted || !retry && review.envelope.baseSequence !== page.sequence} onClick={() => void act(async () => {
          const own = owner
          try { await confirmTtrpgOpenFactDeskV1({ ...input(), review, decision: 'confirm-this-exact-fact-change' }) }
          catch (cause) { if (live.current && identity.current === own) setRetry(true); throw cause }
          if (live.current && identity.current === own) { setReviewed(null); setAccepted(false); setRetry(false); setForm(empty()); setRetireKey(''); setRetireReason('') }
          return new SfFactMessageText("/source_7551e2e17a065688290deaab",'本条事实变更已确认保存，原历史与来源保留。')
        })}>{retry ? <SfProjectMessage2 id="/source_8e43bb8f20ab25510059d899" /> : <SfProjectMessage2 id="/source_8dd8fddc211853133bb58709" />}</button>
        <button disabled={props.busy} onClick={() => { setReviewed(null); setAccepted(false); setRetry(false) }}><SfProjectMessage id="/source_547347c6c39b684ece15a1af" /></button>
      </section>}
      <section aria-label={sfProjectCopy.text("/source_ee9ef09964aa6e5783384a6b")}><h3><SfProjectMessage id="/source_ee9ef09964aa6e5783384a6b" /></h3>{page.facts.map(row => <article key={row.fact.factKey}><p>{row.fact.detail}</p>
        <p>{row.subjectName} · {predicates[row.fact.predicateKey]}{row.objectName ? ' · ' + row.objectName : ''}：{displayTtrpgFactScalar(row.fact.canonicalValue)}；{row.fact.retired ? <SfProjectMessage2 id="/source_7e4c1daa7ff2af7634b3d106" /> : <SfProjectMessage2 id="/source_9e9bead81498b8980af6092c" />}；{audiences[row.fact.audience]}；{row.origin === 'human' ? <SfProjectMessage2 id="/source_7b6b5c8c5b848c49e1dd6587" /> : <SfProjectMessage2 id="/source_0e58f65c20eef420eead78cc" />}。</p>
        <details><summary><SfProjectMessage id="/source_10b76723ce6dd1a3323f75c5" /></summary><p>{row.question}</p>{row.retirementReason && <p><SfProjectMessage id="/source_b78ea8c227aab9545fc80579" params={{p0: (row.retirementReason)}} /></p>}</details>
        {!row.fact.retired && <button disabled={props.busy || !page.canPrepare} onClick={() => { setRetireKey(row.fact.factKey); setRetireReason(''); setReviewed(null); setAccepted(false); setRetry(false) }}><SfProjectMessage id="/source_17e2314edf81b4a376e376fa" /></button>}
      </article>)}{!page.facts.length && <p><SfProjectMessage id="/source_6c2f80e18e4270c7c7aa38e5" /></p>}</section>
      {retireKey && page.canPrepare && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_bc9441c86492252182ac0710" /></legend><p>{page.facts.find(row => row.fact.factKey === retireKey)?.fact.detail}</p>
        <label><SfProjectMessage id="/source_93c62b51906ea234ff81b95a" params={{p0: (<input aria-label={sfProjectCopy.text("/source_03f6034760a86b04256da1bc")} value={retireReason} maxLength={1000} onChange={e => { setRetireReason(e.target.value); setReviewed(null); setAccepted(false); setRetry(false) }} />)}} /></label>
        <button disabled={!retireReason.trim()} onClick={() => void act(async () => { const own = owner, value = await prepareTtrpgOpenFactDeskRetirementV1({ ...input(), factKey: retireKey, reason: retireReason, submissionKey: crypto.randomUUID() }); remember(value, own); return new SfFactMessageText("/source_f7c0897638156ac1b161ff4b",'退休版本已准备，请审阅并另行确认。') })}><SfProjectMessage id="/source_f6b5dc64ba280a51cd1d78b2" /></button>
      </fieldset>}
      {page.canClose && <button disabled={props.busy} onClick={() => void act(async () => { await closeTtrpgOpenFactDeskV1({ ...input(), submissionKey: crypto.randomUUID(), decision: 'close-this-fact-consultation' }, undefined, deskLocale); return new SfFactMessageText("/source_021c451c7e584c03c1389664",'本次咨询已结束，已确认的事实和原结果保留。') })}><SfProjectMessage id="/source_f267fbaf8a3d007bc8f2a78a" /></button>}
    </>}
  </details>
}
