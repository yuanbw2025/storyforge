import { useProjectCopy as useSfDisplayCopy3 } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { readTtrpgOpenNarrativeMemoriesV1, recordTtrpgOpenDeskMemoryV1 } from '../../lib/ttrpg/open-memory-service'
import type { TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'
import type { TtrpgOpenMemoryDraftV1 } from '../../lib/ttrpg/open-memory-contract'

type MemoryPage = Awaited<ReturnType<typeof readTtrpgOpenNarrativeMemoriesV1>>
type Submission = Parameters<typeof recordTtrpgOpenDeskMemoryV1>[0]



/** Parent keys this panel by the confirmed human identity; no model context is assembled here. */
export default function TtrpgOpenMemoryPanel(props: {
  input: TtrpgOpenTableInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void>
}) {
 const sfDisplayCopy3=useSfDisplayCopy3()


 const sfDisplayCopy2=useSfDisplayCopy2()
const audienceLabels = { public: sfDisplayCopy2.text("/source_7a73baf0ce9abe54e3b5011d"), party: sfDisplayCopy2.text("/source_bf2a3a827a295fce11c9c870"), private: sfDisplayCopy2.text("/source_237ee2bfd4076bf61d7a0c4d"), 'gm-only': sfDisplayCopy2.text("/source_9ab8b5dd3c9df866756d2b86") }

 const sfDisplayCopy=useSfDisplayCopy()
const reliabilityLabels = { observed: sfDisplayCopy.text("/source_33ea79dfda2aca1a30115e33"), hearsay: sfDisplayCopy.text("/source_d624d0ea3bd708134ffd1d28"), belief: sfDisplayCopy.text("/source_a107c354fdcc4c222255efaa") }

  const sfProjectCopy = useSfProjectCopy()

  const [page, setPage] = useState<MemoryPage | null>(null), [error, setError] = useSfProjectMessageState(''), [saved, setSaved] = useState(false)
  const [summary, setSummary] = useState(''), [observer, setObserver] = useState<'self' | 'gm' | 'table'>('self')
  const [reliability, setReliability] = useState<TtrpgOpenMemoryDraftV1['reliability']>('observed')
  const [audience, setAudience] = useState<TtrpgOpenMemoryDraftV1['audience']>('private'), [recipients, setRecipients] = useState<string[]>([])
  const [from, setFrom] = useState('1'), [to, setTo] = useState('1'), [attempted, setAttempted] = useState(false)
  const live = useRef(true), generation = useRef(0), initialized = useRef(false), pending = useRef<Submission | null>(null)
  const { sessionId, viewerKey, scope: { projectId, worldId, workId } } = props.input
  const load = useCallback(async () => {
    const token = ++generation.current
    setPage(null)
    try {
      const next = await readTtrpgOpenNarrativeMemoriesV1({ scope: { projectId, worldId, workId }, sessionId, viewerKey })
      if (live.current && generation.current === token) {
        setPage(next); setError('')
        if (!initialized.current) {
          initialized.current = true
          setFrom(String(Math.max(1, next.sequence - 199))); setTo(String(next.sequence))
          setObserver(next.actorKey ? 'self' : 'gm'); setAudience(next.actorKey ? 'private' : 'gm-only')
        }
      }
    } catch (cause) { if (live.current && generation.current === token) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  }, [projectId, worldId, workId, sessionId, viewerKey, setError])
  useEffect(() => { live.current = true; void load(); return () => { live.current = false; generation.current += 1 } }, [load, props.sequence])
  const clearAttempt = () => { pending.current = null; setAttempted(false); setSaved(false); setError('') }
  const save = () => props.perform(async () => {
    try {
      if (!pending.current) {
        if (!page) throw new SfProjectCopyError("/source_7e4dc6a5667b82b290afa125", '请先读取当前记忆和进度。')
        const first = Number(from), last = Number(to)
        if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first || last > page.sequence || last - first >= 1000) throw new SfProjectCopyError("/source_26881110fdaa58fc1c0dabea", '请选择当前团局中连续的 1 至 1000 条事件。')
        const observerKey = observer === 'self' ? page.actorKey : observer === 'gm' ? 'gm' : null
        pending.current = { ...props.input, submissionKey: crypto.randomUUID(), baseSequence: page.sequence, baseStateHash: page.stateHash,
          draft: { observerKey, reliability, audience, knownBy: audience === 'private' && observerKey !== null ? [...new Set([observerKey, ...recipients])] : [],
            summary, fromEventSequence: first, toEventSequence: last } }
        setAttempted(true); setSaved(false)
      }
      await recordTtrpgOpenDeskMemoryV1(pending.current)
      if (live.current) { clearAttempt(); setSummary(''); setRecipients([]); setSaved(true); await load() }
    } catch (cause) { if (live.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  })
  return <details className="sf-open-table-card" data-testid="ttrpg-open-memory"><summary><SfProjectMessage id="/source_70274ca5928786533ad5aaae" /></summary>
    <p><SfProjectMessage id="/source_53b00f1fc3d87de05cddfab9" /></p>
    {error && <p role="alert">{error}</p>}{saved && <p role="status"><SfProjectMessage id="/source_16e4653ce3cb1961272f30f3" /></p>}
    <button disabled={props.busy} onClick={() => void load()}><SfProjectMessage id="/source_b29aff7db5516d418e0082d8" /></button>
    {page && <section aria-label={sfProjectCopy.text("/source_c85f3643b97551fc455781d5")}>
      {!page.entries.length && <p><SfProjectMessage id="/source_4d3d11feb731ef694884a6f5" /></p>}
      {page.entries.map(entry => <article key={entry.revisionKey}>
        <p><SfProjectMessage id="/source_15094d7d4602df07851526f4" params={{p0: (<strong>{reliabilityLabels[entry.reliability]}</strong>), p1: (entry.origin === 'model-reviewed' ? getSfHelperCopy().text("/source_6e27d13b8841b1ce33da256a") : getSfHelperCopy().text("/source_92a559de300fd4defb87b14e")), p2: (audienceLabels[entry.audience]), p3: (entry.recordedAtWorldTurn), p4: (entry.historical ? getSfHelperCopy().text("/source_f02c27321d65d1a757fcf5e4") : '')}} /></p>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{entry.summary}</p>
        <p><SfProjectMessage id="/source_d1560c35d8c334aee2b9af82" params={{p0: (entry.observerKey === null ? getSfHelperCopy().text("/source_69cc419c5f2e23dd3382a428") : entry.observerKey === 'gm' ? getSfHelperCopy().text("/source_1561e3b8c8fd136785b0c1a3") : page.actors.find(actor => actor.key === entry.observerKey)?.name ?? getSfHelperCopy().text("/source_83c30ad0bef60150cfa8be22")), p1: (entry.fromEventSequence), p2: (entry.toEventSequence)}} /></p>
        {entry.audience === 'private' && <p><SfProjectMessage id="/source_282e891c47074af8bbb72739" params={{p0: (entry.knownBy.map(key => key === 'gm' ? sfDisplayCopy3.text("/source_1561e3b8c8fd136785b0c1a3") : page.actors.find(actor => actor.key === key)?.name ?? sfDisplayCopy3.text("/source_c27b77a43264f93caecf9032")).join('、'))}} /></p>}
      </article>)}
    </section>}
    {page && <fieldset disabled={props.busy || attempted || !page.canRecord}><legend><SfProjectMessage id="/source_6f9b38e1a0c1734d2ac89f20" /></legend>
      <label><SfProjectMessage id="/source_4ec4aeaa8bca94dba59415d1" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a8eb646032f2136949b8d2da")} value={observer} onChange={event => {
        const value = event.target.value as typeof observer
        setObserver(value); setRecipients([]); setAudience(value === 'self' ? 'private' : 'gm-only'); if (value === 'table') setReliability('observed')
      }}>{page.actorKey && <option value="self"><SfProjectMessage id="/source_299e349fd3fc8f710c043080" /></option>}{page.humanHost && <><option value="gm"><SfProjectMessage id="/source_19b7a494fd0ff7174a427229" /></option><option value="table"><SfProjectMessage id="/source_c90c44c005eb237a8804aff7" /></option></>}</select>)}} /></label>
      <label><SfProjectMessage id="/source_5f6727c531c711380ff64cbb" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4c1e97d00a99b44bd4a355e5")} value={reliability} onChange={event => setReliability(event.target.value as typeof reliability)}>
        <option value="observed"><SfProjectMessage id="/source_33ea79dfda2aca1a30115e33" /></option>{observer !== 'table' && <><option value="hearsay"><SfProjectMessage id="/source_d624d0ea3bd708134ffd1d28" /></option><option value="belief"><SfProjectMessage id="/source_a107c354fdcc4c222255efaa" /></option></>}
      </select>)}} /></label>
      <label><SfProjectMessage id="/source_0f23545d7d6ff04d0fac506b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4c7cffd8982bf68ffbd339e2")} value={audience} onChange={event => setAudience(event.target.value as typeof audience)}>
        {observer !== 'table' && <option value="private"><SfProjectMessage id="/source_71776e2d3d8853adfb73d3b7" /></option>}<option value="party"><SfProjectMessage id="/source_bf2a3a827a295fce11c9c870" /></option><option value="public"><SfProjectMessage id="/source_7a73baf0ce9abe54e3b5011d" /></option>
        {page.humanHost && observer !== 'self' && <option value="gm-only"><SfProjectMessage id="/source_9ab8b5dd3c9df866756d2b86" /></option>}
      </select>)}} /></label>
      {audience === 'private' && <fieldset><legend><SfProjectMessage id="/source_fbec574b1b2f67ce552f170e" /></legend><p><SfProjectMessage id="/source_71f69a942b2f4d69260fe2a5" /></p>
        {[...page.actors, { key: 'gm', name: sfProjectCopy.text('/source_1561e3b8c8fd136785b0c1a3') }].filter(actor => actor.key !== (observer === 'self' ? page.actorKey : 'gm')).map(actor => <label key={actor.key}>
          <input type="checkbox" checked={recipients.includes(actor.key)} onChange={event => setRecipients(keys => event.target.checked ? [...keys, actor.key] : keys.filter(key => key !== actor.key))} />{actor.name}
        </label>)}
      </fieldset>}
      <label><SfProjectMessage id="/source_a63ee3f67a90490c82171bbd" params={{p0: (<input aria-label={sfProjectCopy.text("/source_faae733c9bd70dda4c90e987")} type="number" min="1" max={page.sequence} value={from} onChange={event => setFrom(event.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_4e0fdca16eeb5be6dadcc374" params={{p0: (<input aria-label={sfProjectCopy.text("/source_bfff20f5c3c8b545b82204d5")} type="number" min="1" max={page.sequence} value={to} onChange={event => setTo(event.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_a411def2e1efd6e751785c33" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_a1e87f0e4ac3d7f13d48d1c4")} maxLength={20000} value={summary} onChange={event => setSummary(event.target.value)} />)}} /></label>
    </fieldset>}
    {page && !page.canRecord && <p><SfProjectMessage id="/source_ca8920531c3a668752a8df8e" /></p>}
    {(page || attempted) && <button disabled={props.busy || !attempted && (!page?.canRecord || !summary.trim())} onClick={() => void save()}>{attempted ? <SfProjectMessage2 id="/source_81eebef354c6af67a01b043e" /> : <SfProjectMessage2 id="/source_8399a29fbe5661750ec4c437" />}</button>}
    {attempted && <><p><SfProjectMessage id="/source_5bc45ac29e793a999ce524cc" /></p><button disabled={props.busy} onClick={() => { clearAttempt(); void load() }}><SfProjectMessage id="/source_2e851ea7d6e1fb00cdcf3961" /></button></>}
  </details>
}
