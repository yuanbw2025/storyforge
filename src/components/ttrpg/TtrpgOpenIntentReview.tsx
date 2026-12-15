import { tableDisplay } from '../../i18n/ttrpg-table-view'
import { creativeIssueText } from '../../i18n/creative-issues'
import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TtrpgOpenIntentCandidateV1 } from '../../lib/ttrpg/open-intent-candidate'
import { readTtrpgOpenTableIntentReviewV2, clarifyTtrpgOpenTableCandidateV2, acceptTtrpgOpenTableCandidateV1,
  rejectTtrpgOpenTableIntentV1, type TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'
import { readTtrpgOpenSettledViewV1 } from '../../lib/ttrpg/open-read-conflict'

type Review = Awaited<ReturnType<typeof readTtrpgOpenTableIntentReviewV2>>
type Rule = Review['catalog']['rules'][number]
const key = (r: Rule) => JSON.stringify([r.route,r.ruleKey,r.interactionKey ?? null])
type Props = {
  input: TtrpgOpenTableInputV1; sequence: number; candidate: TtrpgOpenIntentCandidateV1; busy: boolean
  perform: (job: () => Promise<void>) => Promise<void>
}
export default function TtrpgOpenIntentReview(props: Props) {
  const { input,candidate } = props
  if (candidate.viewerKey !== input.viewerKey || candidate.productRuntimeSessionId !== input.sessionId) return <p><SfProjectMessage id="/source_f9f1de5cf1103e82443aef42" /></p>
  return <TtrpgOpenIntentReviewBody key={JSON.stringify([input.scope,input.sessionId,input.viewerKey,candidate.runId,candidate.requestKey,candidate.candidateHash])} {...props} />
}
function TtrpgOpenIntentReviewBody(props: Props) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [review,setReview] = useState<Review | null>(null),[error,setError] = useSfProjectMessageState(''),[editing,setEditing] = useState(false)
  const [goal,setGoal] = useState(''),[outcome,setOutcome] = useState(''),[selected,setSelected] = useState(''),[target,setTarget] = useState(''),[discoveryKey,setDiscoveryKey] = useState('')
  const [bindings,setBindings] = useState<Record<string,string>>({}),[discoveryBindings,setDiscoveryBindings] = useState<Record<string,string>>({})
  const alive = useRef(true),generation = useRef(0),submitting = useRef(false)
  const { candidate,busy } = props,{ sessionId,viewerKey,scope } = props.input,{ projectId,worldId,workId } = scope
  const { runId,requestKey,candidateHash } = candidate
  const ready = !!candidate.intent && ['ready','usable-with-warnings'].includes(candidate.artifact.status)
  const load = useCallback(async () => {
    const token = ++generation.current;setReview(null);setError('');setEditing(false)
    if (!ready) return
    try {
      const value = await readTtrpgOpenSettledViewV1(() => readTtrpgOpenTableIntentReviewV2({ scope: { projectId,worldId,workId },sessionId,viewerKey,runId,requestKey,candidateHash }),
        () => alive.current && generation.current === token)
      if (!value || !alive.current || generation.current !== token) return
      setReview(value);setGoal(value.selection?.goal ?? candidate.intent!.goal);setOutcome(value.selection?.requestedOutcome ?? candidate.intent!.requestedOutcome ?? '')
      const rule = value.catalog.rules.find(r => (r.interactionKey ?? r.ruleKey) === (value.selection?.method ?? candidate.intent!.method))
      setSelected(rule ? key(rule) : '');setTarget(value.request ? JSON.stringify(value.request.targetKey) : (value.selection?.targetRefs ?? candidate.intent!.targetRefs)[0] ? JSON.stringify((value.selection?.targetRefs ?? candidate.intent!.targetRefs)[0]) : rule?.targets.length === 1 ? JSON.stringify(rule.targets[0].key) : '')
      const saved = value.request?.discovery,discovery = saved ? value.catalog.discoveries.find(d => d.situationKey === saved.situationKey && d.evidenceRef === saved.evidenceRef && d.interventionPointKey === saved.interventionPointKey) : null
      setDiscoveryKey(discovery?.key ?? '')
      setBindings(Object.fromEntries((rule?.parameters ?? []).map(p => [p.key,JSON.stringify(value.request?.effectBindings[p.templateKey]?.[p.parameterKey] ?? null)])))
      setDiscoveryBindings(Object.fromEntries((discovery?.parameters ?? []).map(p => [p.key,JSON.stringify(saved?.effectBindings[p.templateKey]?.[p.parameterKey] ?? null)])))
    } catch (cause) { if (alive.current && generation.current === token) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  },[projectId, worldId, workId, sessionId, viewerKey, runId, requestKey, candidateHash, ready, candidate.intent, setError])
  useEffect(() => { alive.current = true;void load();return () => { alive.current = false } },[load,props.sequence])
  const rule = review?.catalog.rules.find(r => key(r) === selected),paths = review?.catalog.discoveries.filter(d => d.route === rule?.route && d.ruleKey === rule.ruleKey) ?? []
  const discovery = paths.find(d => d.key === discoveryKey),form = !!review?.canClarify && (editing || !review.canConfirm)
  const savedRule = review?.catalog.rules.find(r => (r.interactionKey ?? r.ruleKey) === review.selection?.method)
  const savedTarget = review?.request ? savedRule?.targets.map(row => tableDisplay(row, lang)).find(t => t.key === review.request!.targetKey)?.name : null
  const savedDiscovery = review?.request?.discovery ? review.catalog.discoveries.find(d => d.situationKey === review.request!.discovery!.situationKey
    && d.evidenceRef === review.request!.discovery!.evidenceRef && d.interventionPointKey === review.request!.discovery!.interventionPointKey) : null
  const fieldsReady = (!discoveryKey || Boolean(discovery?.available)) && (rule?.parameters ?? []).every(p => !p.required || bindings[p.key] && bindings[p.key] !== 'null')
    && (discovery?.parameters ?? []).every(p => !p.required || discoveryBindings[p.key] && discoveryBindings[p.key] !== 'null')
  const makeBindings = (templateKeys: string[],parameters: Rule['parameters'],values: Record<string,string>) => {
    const result: Record<string,Record<string,string | null>> = Object.fromEntries(templateKeys.map(template => [template,{}]))
    for (const p of parameters) { result[p.templateKey] ??= {};result[p.templateKey][p.parameterKey] = JSON.parse(values[p.key] ?? 'null') as string | null }
    return result
  }
  const action = (job: () => Promise<unknown>) => {
    if (submitting.current || busy) return
    submitting.current = true
    void props.perform(async () => { await job() }).catch(cause => {
      if (alive.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    }).finally(() => { submitting.current = false })
  }
  const source = { ...props.input,runId,requestKey,candidateHash }
  return <div data-testid="ttrpg-open-intent-review">
    <p>{candidate.intent?.goal}</p><p><SfProjectMessage id="/source_d78c34b5a3949a51b43db084" params={{p0: (candidate.intent?.method ?? getSfHelperCopy().text("/source_489b508f943cd9eaa593efcd"))}} /></p>
    {error && <p role="alert">{error}<button disabled={busy} onClick={() => { void load() }}><SfProjectMessage id="/source_20b0816e4ac35295521d7ec1" /></button></p>}
    {ready && !review && !error && <p><SfProjectMessage id="/source_c86d6b6cfb6e25853b68a325" /></p>}
    {review?.message && <p role="status">{tableDisplay(review, lang).message}</p>}
    {review?.selection && <div aria-label={sfProjectCopy.text("/source_212f033fc585319c4e2b8578")}><p><SfProjectMessage id="/source_c294af346974e06f934de0e8" params={{p0: (review.attempts), p1: (review.selection.goal)}} /></p>
      <p><SfProjectMessage id="/source_2704f09ffb09d04a6fb9bbec" params={{p0: (savedRule?.label ?? getSfHelperCopy().text("/source_4eaf22504838495ccb437302")), p1: (savedTarget ?? getSfHelperCopy().text("/source_4eaf22504838495ccb437302"))}} /></p>
      {savedRule?.parameters.map((p,i) => <p key={p.key}><SfProjectMessage id="/source_87d1b4f60c90241ab43fa541" params={{p0: (i + 1), p1: (p.options.map(row => tableDisplay(row, lang)).find(o => o.key === review.request?.effectBindings[p.templateKey]?.[p.parameterKey])?.name ?? getSfHelperCopy().text("/source_826c1583fa1de479c3444f16"))}} /></p>)}
      {savedDiscovery && <p><SfProjectMessage id="/source_52d6163b2d905359ba3a9ef8" params={{p0: (tableDisplay(savedDiscovery, lang).label)}} /></p>}
      {savedDiscovery?.parameters.map((p,i) => <p key={p.key}><SfProjectMessage id="/source_5780e62b266f0b398a5c67fe" params={{p0: (i + 1), p1: (p.options.map(row => tableDisplay(row, lang)).find(o => o.key === review.request?.discovery?.effectBindings[p.templateKey]?.[p.parameterKey])?.name ?? getSfHelperCopy().text("/source_826c1583fa1de479c3444f16"))}} /></p>)}
      {review.selection.requestedOutcome && <p><SfProjectMessage id="/source_d5e8bad43203153ef33ea713" params={{p0: (review.selection.requestedOutcome)}} /></p>}
      <p><SfProjectMessage id="/source_6db83dfca7ffe5f277076d8d" /></p></div>}
    {form && <fieldset disabled={busy} className="grid gap-3" aria-label={sfProjectCopy.text("/source_ebf78266b67baabc900092a9")}>
      <p><SfProjectMessage id="/source_330752ca4a5a9d051f72b037" /></p>
      <label><SfProjectMessage id="/source_509c4350b257419ee931d7ae" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_659f575c4a863688734c06e9")} value={goal} onChange={e => setGoal(e.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_e4c188af94e46f1911bc5ac3" params={{p0: (<select aria-label={sfProjectCopy.text("/source_f846587f7a886264941d21cd")} value={selected} onChange={e => {
        setSelected(e.target.value);setBindings({});setDiscoveryKey('');setDiscoveryBindings({})
        const next = review.catalog.rules.find(r => key(r) === e.target.value);setTarget(next?.targets.length === 1 ? JSON.stringify(next.targets[0].key) : '')
      }}><option value=""><SfProjectMessage id="/source_4eaf22504838495ccb437302" /></option>{review.catalog.rules.map(r => <option key={key(r)} value={key(r)} disabled={!r.available}>{r.label}{!r.available ? <SfProjectMessage2 id="/source_ed66e05136912bd4b424aa2e" /> : ''}</option>)}</select>)}} /></label>
      {rule && <><p><SfProjectMessage id="/source_5789709a2e80dfcf46b62381" params={{p0: (rule.timeCostWorldTurns)}} /></p>
        <label><SfProjectMessage id="/source_6622fc152259b8b549382861" params={{p0: (<select aria-label={sfProjectCopy.text("/source_2ac1160aed153c43c26d6640")} value={target} onChange={e => setTarget(e.target.value)}><option value=""><SfProjectMessage id="/source_4eaf22504838495ccb437302" /></option>{rule.targets.map(t => <option key={JSON.stringify(t.key)} value={JSON.stringify(t.key)}>{tableDisplay(t, lang).name}</option>)}</select>)}} /></label>
        {!rule.targets.length && <p><SfProjectMessage id="/source_fad7cb38100fe66cdc72958c" /></p>}
        {rule.parameters.map((p,i) => <label key={p.key}><SfProjectMessage id="/source_5f57f7555f1b3fd3a80b3018" params={{p0: (i + 1), p1: (<select aria-label={sfProjectCopy2.text("/source_da405f944b7882f9ab1d5d3d", {p0: (`${(i + 1)}`)})} value={bindings[p.key] ?? (p.required ? '' : 'null')} onChange={e => setBindings(v => ({ ...v,[p.key]: e.target.value }))}><option value=""><SfProjectMessage id="/source_642daf2b845893ee622f19bf" /></option>{!p.required && <option value="null"><SfProjectMessage id="/source_826c1583fa1de479c3444f16" /></option>}{p.options.map(o => <option key={o.key} value={JSON.stringify(o.key)}>{tableDisplay(o, lang).name}</option>)}</select>)}} /></label>)}
        {paths.length > 0 && <label><SfProjectMessage id="/source_3d748bca710bed83eb3f8c5d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_930a83e2e27757d54aed7881")} value={discoveryKey} onChange={e => { setDiscoveryKey(e.target.value);setDiscoveryBindings({}) }}><option value=""><SfProjectMessage id="/source_9751125b0621ec07b1680a12" /></option>{paths.map(d => <option key={d.key} value={d.key} disabled={!d.available}>{tableDisplay(d, lang).label}{!d.available ? <SfProjectMessage2 id="/source_28e32309fd3fcb47b6232071" /> : ''}</option>)}</select>)}} /></label>}
        {discovery?.parameters.map((p,i) => <label key={p.key}><SfProjectMessage id="/source_bd669e83fdb27bbec3b7785f" params={{p0: (i + 1), p1: (<select aria-label={sfProjectCopy2.text("/source_67e51904678cc4cc433bca46", {p0: (`${(i + 1)}`)})} value={discoveryBindings[p.key] ?? (p.required ? '' : 'null')} onChange={e => setDiscoveryBindings(v => ({ ...v,[p.key]: e.target.value }))}><option value=""><SfProjectMessage id="/source_642daf2b845893ee622f19bf" /></option>{!p.required && <option value="null"><SfProjectMessage id="/source_826c1583fa1de479c3444f16" /></option>}{p.options.map(o => <option key={o.key} value={JSON.stringify(o.key)}>{tableDisplay(o, lang).name}</option>)}</select>)}} /></label>)}
      </>}
      <label><SfProjectMessage id="/source_cd5a4a0897bbd795db7ead36" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_67a7bae052f4b6eb56e681b7")} value={outcome} onChange={e => setOutcome(e.target.value)} />)}} /></label>
      <button disabled={!goal.trim() || !fieldsReady} onClick={() => action(async () => {
        if (discoveryKey && !discovery?.available) return
        const chosenTarget: unknown = target ? JSON.parse(target) : null
        await clarifyTtrpgOpenTableCandidateV2({ ...source,expectedCount: review.attempts,
          selection: { goal,method: rule ? rule.interactionKey ?? rule.ruleKey : null,targetRefs: typeof chosenTarget === 'string' ? [chosenTarget] : [],requestedOutcome: outcome.trim() ? outcome : null },
          effectBindings: makeBindings(rule?.templateKeys ?? [],rule?.parameters ?? [],bindings),
          ...(discovery ? { discovery: { situationKey: discovery.situationKey,evidenceRef: discovery.evidenceRef,interventionPointKey: discovery.interventionPointKey,effectBindings: makeBindings(discovery.templateKeys,discovery.parameters,discoveryBindings) } } : {}) })
      })}><SfProjectMessage id="/source_c9457fe02d2c0e5bb2639eda" /></button>
    </fieldset>}
    {review?.canConfirm && !editing && <button disabled={busy} onClick={() => action(() => acceptTtrpgOpenTableCandidateV1({ ...source,kind: 'intent',
      ...(review.clarificationHash ? { clarificationHash: review.clarificationHash } : {}) }))}><SfProjectMessage id="/source_d0b2ba6b1aa556e56c7eb62f" /></button>}
    {review?.canConfirm && review.canClarify && !editing && <button disabled={busy} onClick={() => setEditing(true)}><SfProjectMessage id="/source_811f9422ddcad4eebe1a95ff" /></button>}
    {editing && <button disabled={busy} onClick={() => setEditing(false)}><SfProjectMessage id="/source_9ece3eb493b55c33a3f4586e" /></button>}
    {review && review.attempts === 3 && !review.canClarify && <p><SfProjectMessage id="/source_1c992a33004e0578237ba9e9" /></p>}
    {!ready && <><p><SfProjectMessage id="/source_e5a4e274ce9ecef409b22a9f" /></p>{candidate.artifact.issues.filter(i => i.disposition === 'blocking').map(i => <p key={`${i.code}:${i.path}`} role="alert">{creativeIssueText(lang, i)}</p>)}</>}
    <button disabled={busy} onClick={() => action(() => rejectTtrpgOpenTableIntentV1(source))}><SfProjectMessage id="/source_5c8c05285c96e0a83811ad89" /></button>
  </div>
}
