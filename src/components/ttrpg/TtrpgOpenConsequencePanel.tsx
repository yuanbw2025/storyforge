import { tableDisplay } from '../../i18n/ttrpg-table-view'
import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { readTtrpgOpenTableHostConsequenceV1, prepareTtrpgOpenTableConsequenceV1, proposeTtrpgOpenTableConsequenceV1,
  confirmTtrpgOpenTableConsequenceV1, readTtrpgOpenTableStageClosureV1, closeTtrpgOpenTableStageV1,
  type TtrpgOpenTableInputV1, type TtrpgOpenTableViewV1, type TtrpgOpenTableHostConsequenceV1 } from '../../lib/ttrpg/open-table-service'
type Player = Pick<NonNullable<TtrpgOpenTableViewV1['player']>, 'canHumanHost' | 'consequence' | 'consequenceApprovals'> & { operation: { operationKey: string; nextStepKey: string | null } | null }
type Prepared = Awaited<ReturnType<typeof prepareTtrpgOpenTableConsequenceV1>>
export default function TtrpgOpenConsequencePanel(props: {
  input: TtrpgOpenTableInputV1; player: Player; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void>
}) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const { input, player: p, busy, perform } = props, locator = p.consequence ? { ...input, ...p.consequence } : null
  const [hostConsent, setHostConsent] = useState(false), [host, setHost] = useState<TtrpgOpenTableHostConsequenceV1 | null>(null)
  const [bindings, setBindings] = useState<Record<string, string>>({}), [alternative, setAlternative] = useState(''), [prepared, setPrepared] = useState<Prepared | null>(null)
  const [stage, setStage] = useState<Awaited<ReturnType<typeof readTtrpgOpenTableStageClosureV1>> | null>(null), [summary, setSummary] = useState('')
  const active = useRef(true), generation = useRef(0)
  useEffect(() => { active.current = true;return () => { active.current = false } }, [])
  useEffect(() => { generation.current++;setHost(null);setPrepared(null);setStage(null);setSummary('');setBindings({});setAlternative('');setHostConsent(false) }, [props.sequence])
  const closeHost = () => { generation.current++;setHost(null);setPrepared(null);setStage(null);setSummary('');setBindings({});setAlternative('');setHostConsent(false) }
  const readHost = () => perform(async () => {
    if (!locator || !hostConsent) return
    const version = ++generation.current, result = await readTtrpgOpenTableHostConsequenceV1(locator)
    if (!active.current || version !== generation.current) return
    setHost(result);setPrepared(null);setBindings(Object.fromEntries(result.parameters.map(p => [p.key, ''])));setAlternative('')
  })
  return <>
    {p.consequenceApprovals.map(a => <section className="sf-open-table-card" key={`${a.actorKey}:${a.reviewKey}`} aria-label={sfProjectCopy2.text("/source_bb0b34832fbdeeea3b71f3c0", {p0: (`${(tableDisplay(a, lang).actorName)}`)})}>
      <h3><SfProjectMessage id="/source_a511cd81a70bc4bbae7db2ef" params={{p0: (tableDisplay(a, lang).actorName)}} /></h3>{tableDisplay(a.lines, lang).map((line, i) => <p key={i}>{line}</p>)}
      <p><SfProjectMessage id="/source_d381793f8d51e685de31706e" /></p>
      <button disabled={busy || !a.canApprove || !a.reviewable} onClick={() => void perform(async () => { if (locator) await confirmTtrpgOpenTableConsequenceV1({ ...locator, actorKey: a.actorKey, reviewKey: a.reviewKey, riskHash: a.riskHash, decision: 'approve' }) })}><SfProjectMessage id="/source_28109478cfc2ad0c5e472e4f" /></button>
      <button disabled={busy || !a.canApprove} onClick={() => void perform(async () => { if (locator) await confirmTtrpgOpenTableConsequenceV1({ ...locator, actorKey: a.actorKey, reviewKey: a.reviewKey, riskHash: a.riskHash, decision: 'reject' }) })}><SfProjectMessage id="/source_cb80f685052050d5e8690423" /></button>
    </section>)}
    {p.canHumanHost && (locator || p.operation?.nextStepKey === 'gates') && <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_fc7a5f23b34333ef18fc8ab5")}>
      <h3><SfProjectMessage id="/source_fc7a5f23b34333ef18fc8ab5" /></h3><p><SfProjectMessage id="/source_92cd6ccf258604b4eac95df2" /></p>
      {!host && !stage && <label><SfProjectMessage id="/source_0671d47c0c6a413bde900845" params={{p0: (<input type="checkbox" checked={hostConsent} disabled={busy} onChange={e => setHostConsent(e.target.checked)} />)}} /></label>}
      {locator && !host && <button disabled={busy || !hostConsent} onClick={() => void readHost()}><SfProjectMessage id="/source_7a27c3b87cab4ac596b46a69" /></button>}
      {host && locator && <fieldset disabled={busy || !host.canPropose} aria-label={sfProjectCopy.text("/source_2bf26627781e6b3eab4ee649")}>
        <legend>{host.title}</legend>
        {host.history.map(h => <p key={h.revision}><SfProjectMessage id="/source_6b92fca8f309edc878b7c10b" params={{p0: (h.revision), p1: (({ 'awaiting-approval': sfDisplayCopy.text("/source_8ff78e2a1a89a439c713892a"), approved: sfDisplayCopy.text("/source_d518d12d05d7ce16a9ce4695"), rejected: sfDisplayCopy.text("/source_690ca23caf06204ab313a9c1"), stale: sfDisplayCopy.text("/source_9d3338d0264540f3e5240253"), unpayable: sfDisplayCopy.text("/source_bfe0e2f2d72313a5da2c52cc") } as Record<string, string>)[h.status])}} /></p>)}
        {host.parameters.map(param => <label key={param.key}>{tableDisplay(param, lang).label}{param.required ? <SfProjectMessage2 id="/source_faf685fbad9dc6d5c738f09a" /> : <SfProjectMessage4 id="/source_4fc4dac6913330aae4a9b36b" />}<select aria-label={tableDisplay(param, lang).label} value={bindings[param.key] ?? ''} onChange={e => { setBindings(v => ({ ...v, [param.key]: e.target.value }));setPrepared(null) }}><option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>{!param.required && <option value="__none__"><SfProjectMessage id="/source_826c1583fa1de479c3444f16" /></option>}{param.options.map(o => <option key={o.key} value={o.key}>{o.name}</option>)}</select></label>)}
        {host.alternatives.length > 0 && <label><SfProjectMessage id="/source_e2636bf0023ca92b26474ddc" params={{p0: (<select aria-label={sfProjectCopy.text("/source_c3760e61a37126bd5a8d52fe")} value={alternative} onChange={e => { setAlternative(e.target.value);setPrepared(null) }}><option value=""><SfProjectMessage id="/source_e78dea8b95c20ffdd74ca311" /></option>{host.alternatives.map(a => <option key={a.key} value={a.key}>{a.title}</option>)}</select>)}} /></label>}
        <button disabled={host.parameters.some(p => !bindings[p.key]) || host.alternatives.length > 0 && !alternative} onClick={() => void perform(async () => {
          const version = ++generation.current
          const result = await prepareTtrpgOpenTableConsequenceV1({ ...locator, request: { bindings: Object.fromEntries(host.parameters.map(p => [p.key, bindings[p.key] === '__none__' ? null : bindings[p.key]])), alternativeKey: alternative || null } })
          if (active.current && version === generation.current) setPrepared(result)
        })}><SfProjectMessage id="/source_bb3447264025fecb0e99083f" /></button>
        {prepared && <section aria-label={sfProjectCopy.text("/source_51efe3e7bc3e367d86e89a45")}><h4><SfProjectMessage id="/source_747e0637b76f541fde53879e" params={{p0: (prepared.revision)}} /></h4>{tableDisplay(prepared.lines, lang).map((line, i) => <p key={i}>{line}</p>)}<p><SfProjectMessage id="/source_32c05444d1748d6c65538fe7" params={{p0: (tableDisplay(prepared.affectedNames, lang).join(lang === 'zh-CN' ? '、' : ', ') || getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></p>
          <button disabled={!prepared.reviewable} onClick={() => void perform(async () => { await proposeTtrpgOpenTableConsequenceV1({ ...locator, request: prepared.request, reviewKey: prepared.reviewKey, riskHash: prepared.riskHash }) })}><SfProjectMessage id="/source_9feb4e291ffc0a7e390bdf9b" /></button>
        </section>}
      </fieldset>}
      {!locator && !stage && p.operation?.nextStepKey === 'gates' && <button disabled={busy || !hostConsent} onClick={() => void perform(async () => {
        const version = ++generation.current, result = await readTtrpgOpenTableStageClosureV1({ ...input, operationKey: p.operation!.operationKey })
        if (active.current && version === generation.current) setStage(result)
      })}><SfProjectMessage id="/source_5bc5ee979881c13760bc96d4" /></button>}
      {stage && <section aria-label={sfProjectCopy.text("/source_b01b0b8361f5ab3376ba7b47")}>{stage.eligible && !stage.stageClosed ? <>
        <p>{stage.maximumReached ? <SfProjectMessage2 id="/source_83762a884167f0f97734f196" /> : <SfProjectMessage2 id="/source_97750632637ce8338bfd9826" />}</p><p>{stage.prompt}</p>
        <label><SfProjectMessage id="/source_32b5c4313f748baaa16affb4" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_19cd0d5cbdac52dcd1b5192e")} maxLength={16000} value={summary} disabled={busy} onChange={e => setSummary(e.target.value)} />)}} /></label>
        <p><SfProjectMessage id="/source_415ac88b2ffed1ecaad1ce30" /></p>
        <button disabled={busy || !summary.trim()} onClick={() => void perform(async () => { await closeTtrpgOpenTableStageV1({ ...input, operationKey: p.operation!.operationKey, summary }) })}><SfProjectMessage id="/source_c94efbc20eadb4fd6aa3f3ba" /></button>
      </> : <p>{stage.stageClosed ? <SfProjectMessage2 id="/source_42ff1fd595e9361f78a32682" /> : <SfProjectMessage2 id="/source_cd9f37529e0471e7c35fa6c1" />}</p>}</section>}
      {(host || stage) && <button disabled={busy} onClick={closeHost}><SfProjectMessage id="/source_928af4a5aeb9535dc26b5a89" /></button>}
    </section>}
  </>
}
