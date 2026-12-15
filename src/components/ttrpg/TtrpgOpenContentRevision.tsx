import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import TtrpgOpenProductionReview from './TtrpgOpenProductionReview'
import type { TtrpgOpenContentRevisionViewV1, inspectTtrpgOpenContentRevisionV1,
  readTtrpgOpenContentRevisionDraftV1, prepareTtrpgOpenContentRevisionProposalV1,
  submitTtrpgOpenContentRevisionV1, prepareTtrpgOpenLocalNoDispatchProposalV1, submitTtrpgOpenLocalNoDispatchV1 } from '../../lib/ttrpg/open-production-content-revision-service'
type Inspection = Awaited<ReturnType<typeof inspectTtrpgOpenContentRevisionV1>>
type Source = Awaited<ReturnType<typeof readTtrpgOpenContentRevisionDraftV1>>
type LocalProposal = Awaited<ReturnType<typeof prepareTtrpgOpenLocalNoDispatchProposalV1>>
type Key = Source['artifactKey']
type Proposal = Awaited<ReturnType<typeof prepareTtrpgOpenContentRevisionProposalV1>> & {
  inputSnapshot: { selected: Key; draft: string; note: string }
}

const viewKey = (v: TtrpgOpenContentRevisionViewV1) => JSON.stringify([v.scope.projectId, v.scope.worldId, v.scope.workId,
  v.productionId, v.buildId, v.controlEpoch, v.expectedStateRevision, v.planHash])

export default function TtrpgOpenContentRevision(props: {
  view: TtrpgOpenContentRevisionViewV1; disabled: boolean; onBusy: (value: boolean) => void
  onAccounted: (result: Awaited<ReturnType<typeof submitTtrpgOpenLocalNoDispatchV1>>) => void
  onSubmitted: (result: Awaited<ReturnType<typeof submitTtrpgOpenContentRevisionV1>>) => void
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const LABELS: Record<string, string> = { 'ttrpg.open.source-facts': sfDisplayCopy.text("/source_ed77de191bd50c1f09b3a2b0"), 'ttrpg.open.rule-system': sfDisplayCopy.text("/source_e6e2f9c5bbd11a00005edaa3"),
  'ttrpg.open.situation-layer': sfDisplayCopy.text("/source_f52c655be9dd605b037d90c2"), 'ttrpg.open.media-plan': sfDisplayCopy.text("/source_5dd41fe49a472bd2f9729a0d"), 'ttrpg.open.integration': sfDisplayCopy.text("/source_ce6f7ffaaf46f81ae2497283"), 'ttrpg.open.quality': sfDisplayCopy.text("/source_07cfd01b80e74ae7a3689cde") }

  const sfProjectCopy = useSfProjectCopy()

  const [inspection, setInspection] = useState<Inspection | null>(null), [source, setSource] = useState<Source | null>(null)
  const [selected, setSelected] = useState<Key>('ttrpg.open.situation-layer'), [draft, setDraft] = useState(''), [note, setNote] = useState('')
  const [proposal, setProposal] = useState<Proposal | null>(null), [busy, setBusy] = useState(true), [error, setError] = useSfProjectMessageState('')
  const [localProposal, setLocalProposal] = useState<LocalProposal | null>(null)
  const current = useRef(props), active = useRef(true), serial = useRef(0), inFlight = useRef(false)
  const fields = useRef({ selected, draft, note }); fields.current = { selected, draft, note }; current.current = props
  const key = viewKey(props.view)
  const valid = useCallback((before: typeof props, token: number) => active.current && serial.current === token
    && viewKey(current.current.view) === viewKey(before.view), [])
  useEffect(() => {
    const before = current.current, counter = serial, token = ++counter.current
    active.current = true; setInspection(null); setSource(null); setProposal(null); setLocalProposal(null); setDraft(''); setNote(''); setError(''); setBusy(true)
    void import('../../lib/ttrpg/open-production-content-revision-service').then(async service => {
      const value = await service.inspectTtrpgOpenContentRevisionV1(before.view)
      if (!valid(before, token)) return
      if (viewKey(value.owner) !== viewKey(before.view)) throw new SfProjectCopyError("/source_7a6ac0693d0d99481c651283", '制作状态已变化，请刷新后读取。')
      setInspection(value); setSelected(value.choices.find(choice => choice.artifactKey === 'ttrpg.open.situation-layer')?.artifactKey
        ?? value.choices[value.choices.length - 1]?.artifactKey ?? 'ttrpg.open.source-facts')
    }).catch(cause => { if (valid(before, token)) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
      .finally(() => { if (valid(before, token)) setBusy(false) })
    return () => { active.current = false; counter.current++ }
  }, [key, valid, setError])
  const perform = async (action: (before: typeof props, token: number) => Promise<void>) => {
    if (inFlight.current || current.current.disabled || !inspection) return
    inFlight.current = true
    const before = current.current, token = ++serial.current
    setBusy(true); setError(''); before.onBusy(true)
    try { await action(before, token) }
    catch (cause) { if (valid(before, token)) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { inFlight.current = false; before.onBusy(false); if (valid(before, token)) setBusy(false) }
  }
  const changed = (next: string) => { fields.current.draft = next; setDraft(next); setProposal(null) }
  const load = () => perform(async (before, token) => {
    const selection = fields.current.selected
    setSource(null); setProposal(null); setLocalProposal(null); setDraft(''); setNote('')
    const value = await (await import('../../lib/ttrpg/open-production-content-revision-service'))
      .readTtrpgOpenContentRevisionDraftV1({ owner: inspection!.owner, artifactKey: selection })
    if (!valid(before, token) || fields.current.selected !== selection) return
    setSource(value); setDraft(value.authorDraftJson)
  })
  const preview = () => perform(async (before, token) => {
    if (!source) return
    const snapshot = { ...fields.current }; setProposal(null)
    const value = await (await import('../../lib/ttrpg/open-production-content-revision-service')).prepareTtrpgOpenContentRevisionProposalV1({
      source, authorDraftJson: snapshot.draft, note: snapshot.note, commandId: `ttrpg.content.${crypto.randomUUID()}` })
    if (!valid(before, token)) return
    if (JSON.stringify(fields.current) !== JSON.stringify(snapshot)) throw new SfProjectCopyError("/source_cfac45e13033d3fe9596022d", '核对期间稿件已变化，请重新核对。')
    setProposal({ ...value, inputSnapshot: snapshot })
  })
  const submit = () => perform(async (before, token) => {
    // Command parsing normalizes text; freshness belongs to the raw reviewed inputs.
    if (!proposal || proposal.blockedReason || proposal.inputSnapshot.selected !== fields.current.selected
      || proposal.inputSnapshot.draft !== fields.current.draft || proposal.inputSnapshot.note !== fields.current.note) return
    const result = await (await import('../../lib/ttrpg/open-production-content-revision-service')).submitTtrpgOpenContentRevisionV1(proposal)
    if (valid(before, token)) before.onSubmitted(result)
  })
  const inspectLocal = () => perform(async (before, token) => {
    if (!source) return
    setLocalProposal(null)
    const value = await (await import('../../lib/ttrpg/open-production-content-revision-service'))
      .prepareTtrpgOpenLocalNoDispatchProposalV1({ source, commandId: `ttrpg.local-accounting.${crypto.randomUUID()}` })
    if (valid(before, token)) setLocalProposal(value)
  })
  const submitLocal = () => perform(async (before, token) => {
    if (!localProposal) return
    const result = await (await import('../../lib/ttrpg/open-production-content-revision-service')).submitTtrpgOpenLocalNoDispatchV1(localProposal)
    if (valid(before, token)) before.onAccounted(result)
  })
  const locked = props.disabled || busy
  const localPending = (inspection?.unreportedFailedCount ?? 0) > 0
  const editingLocked = locked || localPending || !!inspection?.needsAccounting
  return <section data-testid="ttrpg-open-content-revision" className="my-3 rounded border border-accent/30 bg-bg-base p-4 text-xs text-text-main">
    <h3 className="font-semibold"><SfProjectMessage id="/source_050bdb80f69e1a5977af153e" /></h3>
    <p className="my-2 leading-6 text-text-muted"><SfProjectMessage id="/source_334487af09d5b72a8cb753ca" /></p>
    {error && <p role="alert" className="my-2 text-error">{error}</p>}
    {inspection?.needsAccounting && <p role="alert"><SfProjectMessage id="/source_2a5c87c85a3b2f8fe2f7fe49" /></p>}
    <fieldset disabled={locked}>
      <label><SfProjectMessage id="/source_b230a26299c80d6bca86bf41" params={{p0: (<select aria-label={sfProjectCopy.text("/source_3c48c161f1ad4add79b8bbde")} className="mx-2 rounded border border-border bg-bg-elevated p-2" value={selected}
        onChange={event => { fields.current.selected = event.target.value as Key; setSelected(event.target.value as Key); setSource(null); setProposal(null); setLocalProposal(null); setDraft(''); setNote('') }}>
        {inspection?.choices.map(choice => <option key={choice.artifactKey} value={choice.artifactKey}><SfProjectMessage id="/source_394986b350fd66c7e1b4826f" params={{p0: (LABELS[choice.artifactKey]), p1: (choice.version)}} /></option>)}
      </select>)}} /></label>
      <button type="button" disabled={!inspection?.choices.length || locked} onClick={() => { void load() }} className="rounded border border-border px-3 py-2"><SfProjectMessage id="/source_ef4db2772aecbddb75075c2e" /></button>
    </fieldset>
    {source && inspection && <>
      <p className="my-3 break-all text-text-muted"><SfProjectMessage id="/source_eabc5390a66880c971acb472" params={{p0: (source.version), p1: (source.contentHash)}} /></p>
      <details className="my-2"><summary><SfProjectMessage id="/source_b58eb4376f27dbc24d64af42" /></summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(JSON.parse(source.authorDraftJson), null, 2)}</pre></details>
      {localPending && !inspection.needsAccounting && <section className="my-3 rounded border border-border p-3" data-testid="ttrpg-local-no-dispatch-booking">
        <p><SfProjectMessage id="/source_0e47f7dc00d386e106705389" params={{p0: (inspection.unreportedFailedCount)}} /></p>
        <p className="my-2 text-text-muted"><SfProjectMessage id="/source_b956fde736aa9648ead8cf21" /></p>
        <button type="button" disabled={locked} onClick={() => { void inspectLocal() }} className="rounded border border-border px-3 py-2"><SfProjectMessage id="/source_ec6ba8c5ae6f230320808d37" /></button>
        {localProposal && <div role="status" className="my-3">
          <p><SfProjectMessage id="/source_f1caa09617523b2883fb250a" /></p>
          <ul className="my-2 list-inside list-disc">{localProposal.attempts.map(row => <li key={`${row.controlEpoch}:${row.taskKey}:${row.attempt}`}><SfProjectMessage id="/source_e80abc9627de131c300bb56a" params={{p0: (LABELS[row.taskKey] ?? row.taskKey), p1: (row.classification === 'preflight-before-dispatch' ? getSfHelperCopy().text("/source_5447cffe2641ebbee310e77a") : getSfHelperCopy().text("/source_3e86aa5acfcc9b286b41603d")), p2: (row.durationMs)}} /></li>)}</ul>
          <button type="button" disabled={locked} onClick={() => { void submitLocal() }} className="rounded border border-accent/40 px-3 py-2"><SfProjectMessage id="/source_df395f6db34f3815153422dd" /></button>
        </div>}
      </section>}
      {selected !== 'ttrpg.open.situation-layer' && <TtrpgOpenProductionReview taskKey={selected} brief={inspection.brief}
        value={draft} onChange={changed} disabled={editingLocked} />}
      {selected === 'ttrpg.open.situation-layer' && <VisualBaselines value={draft} onChange={changed} disabled={editingLocked} />}
      <details className="my-3"><summary><SfProjectMessage id="/source_f31ffacb0c3d53bd35bf5b01" /></summary>
        <textarea aria-label={sfProjectCopy.text("/source_e15da35c04f1ba6bb2b5276b")} value={draft} disabled={editingLocked} maxLength={120000} onChange={event => changed(event.target.value)}
          className="mt-2 min-h-72 w-full rounded border border-border bg-bg-elevated p-3 font-mono text-[11px]" />
      </details>
      <label className="block"><SfProjectMessage id="/source_a9a7307563fdd744deda4298" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_409b8d4244ee42bc0ff29be6")} disabled={editingLocked} maxLength={2000} value={note}
        onChange={event => { fields.current.note = event.target.value; setNote(event.target.value); setProposal(null) }}
        className="my-2 block min-h-20 w-full rounded border border-border bg-bg-elevated p-2" />)}} /></label>
      <button type="button" disabled={editingLocked || !draft.trim() || !note.trim() || inspection.needsAccounting} onClick={() => { void preview() }}
        className="rounded border border-accent/40 px-3 py-2"><SfProjectMessage id="/source_3ba51d14055dc06a15ecfcd0" /></button>
      {proposal && <div role="status" className="my-3 rounded border border-border p-3">
        {proposal.blockedReason ? <p role="alert"><SfProjectMessage id="/source_d07575d09c0bcebf1ca00e31" params={{p0: (proposal.additionalTaskKeys.length)}} /></p>
          : <p><SfProjectMessage id="/source_9d22ebbdb8790a17c44641a3" params={{p0: (proposal.tasks.filter(task => task.execution === 'model').length)}} /></p>}
        <ul className="my-2 list-inside list-disc">{proposal.tasks.map(task => <li key={task.taskKey}>{LABELS[task.taskKey] ?? task.taskKey}：{task.execution === 'author' ? proposal.blockedReason ? <SfProjectMessage2 id="/source_dc54220259e84afa2b687eee" /> : <SfProjectMessage2 id="/source_2990d65997c1b5f6a1ef0606" /> : task.execution === 'model' ? <SfProjectMessage2 id="/source_04ddedc564d91c3ff379528c" /> : <SfProjectMessage2 id="/source_e61036548bc767fb6c6846ed" />}</li>)}</ul>
        {!proposal.blockedReason && <button type="button" disabled={locked} onClick={() => { void submit() }} className="rounded bg-accent px-3 py-2 text-white"><SfProjectMessage id="/source_814556b2bbd466db89b6ded6" /></button>}
      </div>}
    </>}
  </section>
}

function VisualBaselines(props: { value: string; onChange: (text: string) => void; disabled: boolean }) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const [page, setPage] = useState(0)
  type Expression = { expressionKey: string; prompt: string }
  let root: { metadata: { visualBible: { characters: Array<{ characterKey: string; expressionBaselines: Expression[] }> } } }
  try { root = JSON.parse(props.value) } catch { return <p><SfProjectMessage id="/source_8b1ae33d90f0ca4b47ec1c98" /></p> }
  const rows = root?.metadata?.visualBible?.characters
  if (!Array.isArray(rows) || rows.some(row => !row || typeof row.characterKey !== 'string' || !Array.isArray(row.expressionBaselines)
    || row.expressionBaselines.some(expression => !expression || typeof expression.expressionKey !== 'string' || typeof expression.prompt !== 'string'))) {
    return <p><SfProjectMessage id="/source_90696f3422926f38399e76e9" /></p>
  }
  const pages = Math.max(1, Math.ceil(rows.length / 10)), shown = Math.min(page, pages - 1)
  const change = (index: number, baseline: number | null, field?: 'expressionKey' | 'prompt', text?: string) => {
    const next = structuredClone(root), expressions = next.metadata.visualBible.characters[index].expressionBaselines
    if (baseline == null) {
      let count = 1, key = 'neutral'
      while (expressions.some(row => row.expressionKey === key)) key = `expression.${++count}`
      expressions.push({ expressionKey: key, prompt: '' })
    } else expressions[baseline][field!] = text ?? ''
    props.onChange(JSON.stringify(next))
  }
  return <fieldset disabled={props.disabled} className="my-3 grid gap-3"><legend><SfProjectMessage id="/source_3dd1ba19d9ef16b697f61137" /></legend>
    {rows.slice(shown * 10, (shown + 1) * 10).map((row, offset) => <article key={`${shown * 10 + offset}:${row.characterKey}`} className="rounded border border-border p-3">
      <p>{row.characterKey}</p>{row.expressionBaselines.length === 0 && <p className="my-2 text-error"><SfProjectMessage id="/source_8763e950e48f692616ed2c1d" /></p>}
      {row.expressionBaselines.map((expression, index) => <div key={index} className="my-2 grid gap-2">
        <label><SfProjectMessage id="/source_0272811b3677d831c5eb7320" params={{p0: (<input aria-label={sfProjectCopy2.text("/source_a202718af11f49586b2b1765", {p0: (`${(row.characterKey)}`), p1: (`${(index + 1)}`)})} value={typeof expression?.expressionKey === 'string' ? expression.expressionKey : ''} maxLength={200}
          onChange={event => change(shown * 10 + offset, index, 'expressionKey', event.target.value)} className="mx-2 rounded border border-border bg-bg-elevated p-2" />)}} /></label>
        <label><SfProjectMessage id="/source_87d477e23f7720528ecdee2f" params={{p0: (<input aria-label={sfProjectCopy2.text("/source_76f2e5efc30e7f7b92376a89", {p0: (`${(row.characterKey)}`), p1: (`${(index + 1)}`)})} value={typeof expression?.prompt === 'string' ? expression.prompt : ''} maxLength={2000}
          onChange={event => change(shown * 10 + offset, index, 'prompt', event.target.value)} className="mx-2 w-2/3 rounded border border-border bg-bg-elevated p-2" />)}} /></label>
      </div>)}
      <button type="button" disabled={row.expressionBaselines.length >= 32} onClick={() => change(shown * 10 + offset, null)} className="rounded border border-border px-2 py-1"><SfProjectMessage id="/source_7458f58a31f43e4b95588eb9" /></button>
    </article>)}
    {pages > 1 && <div><button type="button" disabled={shown === 0} onClick={() => setPage(shown - 1)}><SfProjectMessage id="/source_4134ee5ca0a5145eaf53b9d8" /></button><span className="mx-3">{shown + 1}/{pages}</span><button type="button" disabled={shown + 1 >= pages} onClick={() => setPage(shown + 1)}><SfProjectMessage id="/source_61f8e3241f222f787d7e346e" /></button></div>}
  </fieldset>
}
