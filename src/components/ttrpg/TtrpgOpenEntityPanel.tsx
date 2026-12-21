import { useTranslation as useDeskLanguage } from '../../i18n'
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import type {ProjectUiMessage as SfFeedbackMessage} from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TtrpgOpenEntityProposalV1 } from '../../lib/ttrpg/open-entity-contract'
import { readTtrpgOpenEntityDeskV1, startTtrpgOpenEntityDeskV1, consultTtrpgOpenEntityDeskV1, proposeTtrpgOpenEntityDeskV1,
  confirmTtrpgOpenEntityDeskV1, materializeTtrpgOpenEntityDeskV1, disposeTtrpgOpenEntityDeskV1, closeTtrpgOpenEntityDeskV1,
  type TtrpgOpenEntityDeskInputV1 } from '../../lib/ttrpg/open-entity-desk'
import TtrpgOpenEntityModelPanel from './TtrpgOpenEntityModelPanel'
type Desk = Awaited<ReturnType<typeof readTtrpgOpenEntityDeskV1>>


export default function TtrpgOpenEntityPanel(props: { input: TtrpgOpenEntityDeskInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void> }) {
 const sfDisplayCopy=useSfDisplayCopy()
const kinds = { actor: 'NPC', location: sfDisplayCopy.text("/source_55b8aaed71d132f626a13a11"), item: sfDisplayCopy.text("/source_64c7ae4a491326c7da0d5fc0") }

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
  const { lang: deskLocale } = useDeskLanguage()

  const [page, setPage] = useState<Desk>(null), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState(''), [expanded, setExpanded] = useState(false)
  const [tableKey, setTableKey] = useState(''), [question, setQuestion] = useState(''), [tier, setTier] = useState(''), [oracleSequence, setOracleSequence] = useState('')
  const [templateKey, setTemplateKey] = useState(''), [name, setName] = useState(''), [description, setDescription] = useState('')
  const [parameters, setParameters] = useState<Record<string, string>>({}), [placement, setPlacement] = useState('')
  const [basket, setBasket] = useState<TtrpgOpenEntityProposalV1[]>([]), [reviewed, setReviewed] = useState(false), [reason, setReason] = useState('')
  const live = useRef(true), revision = useRef(0), locked = useRef(false), proposalSubmission = useRef(crypto.randomUUID())
  const { scope: { projectId, worldId, workId }, sessionId, viewerKey } = props.input
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const refresh = useCallback(async () => {
    const token = ++revision.current
    try { const next = await readTtrpgOpenEntityDeskV1(input(), deskLocale); if (live.current && token === revision.current) { setPage(next); setError('') } }
    catch (cause) { if (live.current && token === revision.current) { setPage(null); setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) } }
  }, [input, setError, deskLocale])
  useEffect(() => { live.current = true; setReviewed(false); void refresh(); return () => { live.current = false; revision.current += 1 } }, [refresh, props.sequence])
  const act = (job: () => Promise<unknown>, message: SfFeedbackMessage) => props.perform(async () => {
    if (locked.current) return
    locked.current = true; setError(''); setNotice(''); let failure = ''
    try { await job(); if (live.current) { setNotice(message); setReviewed(false) } }
    catch (cause) { failure = cause instanceof Error ? cause.message : String(cause) }
    finally { locked.current = false; if (live.current) { await refresh(); if (failure) setError(failure) } }
  })
  const resetDraft = () => { setTemplateKey(''); setName(''); setDescription(''); setParameters({}); setPlacement('') }
  const changed = () => { proposalSubmission.current = crypto.randomUUID(); setReviewed(false) }
  const table = page?.tables.find(t => t.key === tableKey), template = page?.templates.find(t => t.key === templateKey)
  const oracle = page?.oracles.find(o => String(o.sourceRef.sequence) === oracleSequence), pending = page?.pending
  const cost = basket.reduce((n, p) => n + (page?.templates.find(t => t.key === p.templateKey)?.instanceCost ?? 0), 0)
  const ready = template && name.trim() && description.trim() && template.parameters.every(p => !p.required || parameters[p.key])
    && (template.kind === 'location' || placement) && basket.filter(p => p.templateKey === template.key).length < template.remaining
    && basket.length < 3 && oracle && cost + template.instanceCost <= oracle.remaining
  const disabled = props.busy || Boolean(page && page.sequence !== props.sequence)
  if (!page && !error && !notice) return null
  return <details className="sf-open-table-card" data-testid="ttrpg-open-entity-desk" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}><summary><SfProjectMessage id="/source_4133f1ce665381af94262ee3" /></summary>
    <p><SfProjectMessage id="/source_fd6568cfe33047ac787597c9" /></p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <button disabled={props.busy} onClick={() => { setReviewed(false); void refresh() }}><SfProjectMessage id="/source_589564ae960cb43c680b6a86" /></button>
    {page?.host && <>
      {page.canStart && <button disabled={disabled} onClick={() => void act(() => startTtrpgOpenEntityDeskV1({ ...input(), submissionKey: crypto.randomUUID(), decision: 'start-this-consultation' }, undefined, deskLocale), new SfFeedbackText("/source_dcdec799af2fbcbf32ea364d", '本次咨询已开始，请选择咨询表和问题。'))}><SfProjectMessage id="/source_9321dd9130f90118660746e4" /></button>}
      {!page.canStart && !page.ownWindow && <p><SfProjectMessage id="/source_5fce239217202a3c12a65bbc" /></p>}
      {page.ownWindow && !pending && <fieldset disabled={disabled || !page.canConsult}><legend><SfProjectMessage id="/source_09ca4e68a3e72b80cfd13d38" /></legend>
        <label><SfProjectMessage id="/source_3f5d4f19043b6ba49698df07" params={{p0: (<select aria-label={sfProjectCopy.text("/source_59a18a6bf8e8603b1dc9e68e")} value={tableKey} onChange={e => { setTableKey(e.target.value); setTier('') }}><option value=""><SfProjectMessage id="/source_efa125581fb3a081e5269aa6" /></option>{page.tables.map(t => <option key={t.key} value={t.key}>{t.title}</option>)}</select>)}} /></label>
        {Boolean(table?.tiers.length) && <label><SfProjectMessage id="/source_0349e730c41b32173ce2ba9f" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4612ac28f24ac69a2dcdfcfd")} value={tier} onChange={e => setTier(e.target.value)}><option value=""><SfProjectMessage id="/source_6a7caaeadbc68c0e0b9b643f" /></option>{table!.tiers.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}</select>)}} /></label>}
        <label><SfProjectMessage id="/source_0cc0e3f1e521b000ce2b1f89" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_93a4e12740c144e44ebb456b")} maxLength={2000} value={question} onChange={e => setQuestion(e.target.value)} />)}} /></label>
        <button disabled={!table || !question.trim() || Boolean(table.tiers.length) && !tier} onClick={() => void act(() => consultTtrpgOpenEntityDeskV1({ ...input(), submissionKey: crypto.randomUUID(), oracleKey: tableKey, question, likelihoodTierKey: tier || null }), new SfFeedbackText("/source_8d6ab4d75a6ea6905ab0da2e", '原咨询结果已保存；刷新不会重新咨询。'))}><SfProjectMessage id="/source_51dd0be041c3747f6f0e0f09" /></button>
      </fieldset>}
      {page.oracles.map(o => <article key={o.sourceRef.sequence}><p><SfProjectMessage id="/source_5c95cb6b9e7cb237742724fa" params={{p0: (o.question)}} /></p><p><SfProjectMessage id="/source_ccf36b9bfae874785e64b252" params={{p0: (o.result), p1: (o.remaining)}} /></p>{o.constraints.map((s, i) => <p key={i}>{s}</p>)}</article>)}
      {!pending && page.ownWindow && <fieldset disabled={disabled || !page.canPropose}><legend><SfProjectMessage id="/source_bcb06afeee1da95f8604a9be" /></legend>
        <label><SfProjectMessage id="/source_bb3c72e07b15474ce261ddfb" params={{p0: (<select aria-label={sfProjectCopy.text("/source_e9a08a850766ee9846f6c200")} value={oracleSequence} onChange={e => { setOracleSequence(e.target.value); setBasket([]); changed() }}><option value=""><SfProjectMessage id="/source_cf897b016c54b370522990c9" /></option>{page.oracles.filter(o => o.remaining > 0).map(o => <option key={o.sourceRef.sequence} value={o.sourceRef.sequence}><SfProjectMessage id="/source_c135bb7c78c5c8e5f1eb3575" params={{p0: (o.question), p1: (o.remaining)}} /></option>)}</select>)}} /></label>
      </fieldset>}
      <TtrpgOpenEntityModelPanel input={input()} oracleSourceRef={oracle?.sourceRef} sequence={props.sequence} busy={props.busy} perform={props.perform} />
      {!pending && page.ownWindow && <fieldset disabled={disabled || !page.canPropose}><legend><SfProjectMessage id="/source_38424548c97bd36544ca0a1f" /></legend>
        <label><SfProjectMessage id="/source_439c0d1e16aae6f316a2dbf7" params={{p0: (<select aria-label={sfProjectCopy.text("/source_99179609417459466f31873e")} value={templateKey} onChange={e => { resetDraft(); setTemplateKey(e.target.value); changed() }}><option value=""><SfProjectMessage id="/source_26f2a98e54259f877ba95b95" /></option>{page.templates.map(t => <option key={t.key} value={t.key} disabled={t.remaining <= basket.filter(p => p.templateKey === t.key).length}>{kinds[t.kind]}：{t.description}</option>)}</select>)}} /></label>
        {template && <>
          <p><SfProjectMessage id="/source_23975334c3cf6a595f64e439" params={{p0: (template.remaining), p1: (template.instanceCost)}} /></p>
          <label><SfProjectMessage id="/source_49485f7c354335bf2982c220" params={{p0: (<input aria-label={sfProjectCopy.text("/source_18721d9fcdec3d74731e87b5")} maxLength={template.maximumNameLength} value={name} onChange={e => { setName(e.target.value); changed() }} />)}} /></label>
          <label><SfProjectMessage id="/source_2b780bf5d3a333bf8c852399" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_48977b5aa7974039721114a5")} maxLength={4000} value={description} onChange={e => { setDescription(e.target.value); changed() }} />)}} /></label>
          {template.parameters.map((p, i) => <label key={p.key}><SfProjectMessage id="/source_4654fe3c05985143ecab277f" params={{p0: (i + 1), p1: (p.required ? getSfHelperCopy().text("/source_faf685fbad9dc6d5c738f09a") : getSfHelperCopy().text("/source_4fc4dac6913330aae4a9b36b")), p2: (<select aria-label={sfProjectCopy2.text("/source_773c669c4ae06a104e7d3887", {p0: (`${(i + 1)}`)})} value={parameters[p.key] ?? ''} onChange={e => { setParameters(v => ({ ...v, [p.key]: e.target.value })); changed() }}><option value=""><SfProjectMessage id="/source_0e1be3fc695e7b4645b11d49" /></option>{p.values.map(v => <option key={v} value={v}>{v}</option>)}</select>)}} /></label>)}
          {template.kind !== 'location' && <label><SfProjectMessage id="/source_8dd7b375f7ec2146d3ae39c9" params={{p0: (<select aria-label={sfProjectCopy.text("/source_fb5ad9cabf21114ed0dfa1bb")} value={placement} onChange={e => { setPlacement(e.target.value); changed() }}><option value=""><SfProjectMessage id="/source_a317b206fa41b1faaae81396" /></option>{page.placements.filter(p => template.kind === 'item' || p.kind === 'location').map(p => <option key={p.key} value={p.key}>{p.kind === 'actor' ? <SfProjectMessage2 id="/source_a4053e8c0dad95e133f402e4" /> : <SfProjectMessage2 id="/source_fd916ec5f43e98a0751e42d1" />}{p.name}</option>)}</select>)}} /></label>}
          <button disabled={!ready} onClick={() => {
            if (!template || !ready) return
            const place = page.placements.find(p => p.key === placement)
            setBasket(v => [...v, { templateKey: template.key, name, description,
              parameters: Object.fromEntries(Object.entries(parameters).filter(([, value]) => value)),
              locationRef: template.kind === 'location' || place?.kind !== 'location' ? null : placement,
              ownerRef: template.kind === 'item' && place?.kind === 'actor' ? placement : null }]); resetDraft(); changed()
          }}><SfProjectMessage id="/source_899eb5ad168d81b4ca4ffadb" /></button>
        </>}
        {basket.map((p, i) => <p key={i}>{p.name}<button onClick={() => { setBasket(v => v.filter((_, n) => n !== i)); changed() }}><SfProjectMessage id="/source_ee7b704800d55b79c2e5aa6e" params={{p0: (p.name)}} /></button></p>)}
        <p><SfProjectMessage id="/source_372a6f089f4f189d3aaa69a5" params={{p0: (cost)}} /></p>
        <button disabled={!basket.length || !oracle || cost > oracle.remaining} onClick={() => void act(async () => {
          if (!oracle) return
          await proposeTtrpgOpenEntityDeskV1({ ...input(), submissionKey: proposalSubmission.current, oracleSourceRef: oracle.sourceRef, proposals: basket })
          if (live.current) { setBasket([]); changed() }
        }, new SfFeedbackText("/source_4983d3560b3d1a8c4bf1dc16", '提案已保存，请审阅本版本并分别确认。尚未创建对象。'))}><SfProjectMessage id="/source_b8046dd868e04bde76780992" /></button>
      </fieldset>}
      {page.canClose && !page.hasUnadoptedEntityModelRequest && <button disabled={disabled} onClick={() => void act(() => closeTtrpgOpenEntityDeskV1({ ...input(), submissionKey: crypto.randomUUID() }, undefined, deskLocale), new SfFeedbackText("/source_a6f184a8ceb8273519beb1c0", '本次咨询窗口已结束，原结果与已创建对象保留。'))}><SfProjectMessage id="/source_db5243a2eaca70592f407e3f" /></button>}
      {page.canClose && page.hasUnadoptedEntityModelRequest && <p><SfProjectMessage id="/source_a90fbaed53533b0365affdfd" /></p>}
    </>}
    {pending && <section aria-label={sfProjectCopy.text("/source_d861efdd48833a1495eeedaa")}><h3>{pending.originalHost ? <SfProjectMessage2 id="/source_5f4d43aeb5c67af8952f8477" /> : <SfProjectMessage2 id="/source_a64b50adeb9f6a6893368bb9" />}</h3>
      <p>{pending.origin === 'model' ? <SfProjectMessage2 id="/source_6a40d19bc93ee0ec7c51dd4d" /> : <SfProjectMessage2 id="/source_96a11563993b0de63206fe0b" />}</p>
      {pending.items.map((item, i) => <article key={i}><h4>{kinds[item.kind]}：{item.name}</h4><p>{item.description}</p><p><SfProjectMessage id="/source_31badd0a7a72dd6d41b5aaa0" params={{p0: (item.placement), p1: (item.instanceCost)}} /></p>{item.parameters.map(p => <p key={p.name}><SfProjectMessage id="/source_b112aeca2605d0b003f2d522" params={{p0: (p.value)}} /></p>)}{item.impact.map((s, n) => <p key={n}>{s}</p>)}</article>)}
      <p><SfProjectMessage id="/source_d9329dfb48727992d52cf41a" params={{p0: (pending.approved), p1: (pending.required), p2: (pending.rejected ? getSfHelperCopy().text("/source_332cc0a8b172c20450843e6a") : getSfHelperCopy().text("/source_a644a25b8b0400af2f114f0a"))}} /></p>
      <label><SfProjectMessage id="/source_2846de53b4b339e57dd7055f" params={{p0: (<input type="checkbox" checked={reviewed} disabled={disabled || !pending.canConfirm} onChange={e => setReviewed(e.target.checked)} />)}} /></label>
      {pending.approvals.map(a => <div key={a.actorKey}><p>{a.name}：{a.decision === 'approve' ? <SfProjectMessage2 id="/source_5961a7938f9180c983166d6a" /> : a.decision === 'reject' ? <SfProjectMessage3 id="/source_690ca23caf06204ab313a9c1" /> : <SfProjectMessage2 id="/source_803aed43a6c2e9e63808a55e" />}</p>{!a.decision && <>
        <button disabled={disabled || !reviewed || !pending.canConfirm} onClick={() => void act(() => confirmTtrpgOpenEntityDeskV1({ ...input(), operationKey: pending.operationKey, planHash: pending.planHash, actorKey: a.actorKey, decision: 'approve', review: 'reviewed-this-plan' }), new SfFeedbackText("/source_4dd563a86f3eddedc9e214c8", '本人的同意已保存。'))}><SfProjectMessage id="/source_afcc66662692b51e82723954" params={{p0: (a.name)}} /></button>
        <button disabled={disabled || !reviewed || !pending.canConfirm} onClick={() => void act(() => confirmTtrpgOpenEntityDeskV1({ ...input(), operationKey: pending.operationKey, planHash: pending.planHash, actorKey: a.actorKey, decision: 'reject', review: 'reviewed-this-plan' }), new SfFeedbackText("/source_99c0b0098f88c72b8d669868", '本人的拒绝已保存，不会创建该计划。'))}><SfProjectMessage id="/source_77a22602ab00af838b528e97" params={{p0: (a.name)}} /></button>
      </>}</div>)}
      {pending.originalHost && <button disabled={disabled || !pending.canMaterialize} onClick={() => void act(() => materializeTtrpgOpenEntityDeskV1({ ...input(), operationKey: pending.operationKey, planHash: pending.planHash, decision: 'create-this-confirmed-plan' }), new SfFeedbackText("/source_6b954f2eeeec79ae87ea405d", '本次对象已创建并保存，可以在后续规则行动中使用。'))}><SfProjectMessage id="/source_4ea8f29a3a96ad86283fd54f" /></button>}
      {pending.canDispose && <><label><SfProjectMessage id="/source_0615d61dc3ee6621ee70c3c8" params={{p0: (<input aria-label={sfProjectCopy.text("/source_ee3f97493323016b88fb9ece")} maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />)}} /></label><button disabled={disabled || !reason.trim()} onClick={() => void act(() => disposeTtrpgOpenEntityDeskV1({ ...input(), operationKey: pending.operationKey, planHash: pending.planHash, reason }), new SfFeedbackText("/source_b75ae3325224fd9191a40e1e", '计划已放弃，没有创建对象。'))}><SfProjectMessage id="/source_9a2adc91a9d80f4d45ef99ca" /></button></>}
    </section>}
    {Boolean(page?.entities.length) && <section aria-label={sfProjectCopy.text("/source_06abe08e8d1df2ac1e94cb11")}><h3><SfProjectMessage id="/source_240d84e9a34c6bc151a0c84b" /></h3>{page!.entities.map(e => <p key={e.key}>{kinds[e.kind]}：{e.name}{e.active ? '' : <SfProjectMessage2 id="/source_ed66e05136912bd4b424aa2e" />}</p>)}</section>}
  </details>
}
