import { getLang } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { TtrpgOpenAuthoringV1 } from '../../lib/ttrpg/open-contract'
import { parseTtrpgOpenAuthoringV1 } from '../../lib/ttrpg/open-content-authoring'
import { MAX_TTRPG_OPEN_AUTHORING_EDIT_BYTES_V1, parseTtrpgOpenAuthoringEditV1, reviewTtrpgOpenAuthoringEditV1,
  initializeTtrpgOpenAuthoringPoliciesV1 } from '../../lib/ttrpg/open-authoring-edit'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { downloadTextFile } from '../../lib/export/text-export'
import type { WorkspaceScope } from '../../lib/types'
import { readTtrpgCompatibleOpeningAuthoringBaseV1 } from '../../lib/ttrpg/open-compatible-opening-source'
import { cloneTtrpgCompatibleOpeningTemplateWithEffectsV2 } from '../../lib/ttrpg/open-compatible-opening-contract'

/** Work-owned S2 draft editing. No model, production start or runtime mutation. */
export default function TtrpgOpenAuthoringEditor({ value, onChange, releaseBase }: {
  value: TtrpgOpenAuthoringV1; onChange: (next: TtrpgOpenAuthoringV1) => void
  releaseBase?: { scope: WorkspaceScope; productionId: number }
}) {
  const sfProjectCopy = useSfProjectCopy()

  const [text, setText] = useState(() => JSON.stringify(value, null, 2)), [pending, setPending] = useState(false)
  const [candidate, setCandidate] = useState<TtrpgOpenAuthoringV1 | null>(null), [confirmed, setConfirmed] = useState<string[]>([])
  const [error, setError] = useSfProjectMessageState(''), [reading, setReading] = useState(false), [factPage, setFactPage] = useState(0)
  const [publishedBase, setPublishedBase] = useState<Awaited<ReturnType<typeof readTtrpgCompatibleOpeningAuthoringBaseV1>> | null>(null)
  const [baseLoading, setBaseLoading] = useState(false), [copyFrom, setCopyFrom] = useState('')
  const baseGeneration = useRef(0)
  useEffect(() => {
    const generation = baseGeneration; generation.current++
    setPublishedBase(null); setBaseLoading(false)
    return () => { generation.current++ }
  }, [releaseBase?.productionId])
  const active = useRef(true), epoch = useRef(0), blocked = useRef(false), current = useRef(value), basis = useRef('')
  current.current = value
  useEffect(() => {
    const generation = epoch; active.current = true
    return () => { active.current = false; generation.current++ }
  }, [])
  useEffect(() => { if (!pending) setText(JSON.stringify(value, null, 2)) }, [value, pending])
  useEffect(() => registerPendingDraftFlusherV1(() => {
    if (blocked.current) throw new SfProjectCopyError("/source_3ec8765eaa0e2b22327b5932", '请先应用或放弃开放设计的未保存修改')
  }), [])
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (blocked.current) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [])
  const markPending = () => { blocked.current = true; setPending(true); setError('') }
  const discard = () => {
    epoch.current++; blocked.current = false; setPending(false); setReading(false); setCandidate(null); setConfirmed([]); setError(''); setFactPage(0)
    setText(JSON.stringify(current.current, null, 2))
  }
  const inspect = (source: string) => {
    const parsed = parseTtrpgOpenAuthoringEditV1(source)
    basis.current = JSON.stringify(current.current); setCandidate(parsed); setConfirmed([]); setFactPage(0)
  }
  const apply = () => {
    if (!candidate) return
    try {
      if (basis.current !== JSON.stringify(current.current)) throw new SfProjectCopyError("/source_1b6321fe04dcff63df345909", '原草稿已变化，请重新检查这份设计；未应用的内容已保留')
      const next = reviewTtrpgOpenAuthoringEditV1(candidate, confirmed)
      epoch.current++; blocked.current = false; setPending(false); setCandidate(null); setConfirmed([]); setError('')
      onChange(next)
    } catch (e) { setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) }
  }
  const change = (next: TtrpgOpenAuthoringV1) => { setError(''); onChange(next) }
  const policy = value.runtimePolicy
  const facts = candidate?.factPolicy ?? [], pages = Math.max(1, Math.ceil(facts.length / 25))
  return <section className="md:col-span-2 ttrpg-open-authoring-editor" data-testid="ttrpg-open-authoring-editor">
    <h4><SfProjectMessage id="/source_b288ef9fe50dd99c1e2b123a" /></h4>
    <p><SfProjectMessage id="/source_f1fb76da0c917f10f2105b6f" /></p>
    <p><SfProjectMessage id="/source_b7622614a81c5b02b38d497b" params={{p0: (value.situationTemplates.length), p1: (value.pressure.clocks.length), p2: (value.factPolicy.length), p3: (value.factPolicy.some(item => !item.authorConfirmed) && getSfHelperCopy().text("/source_d84f12b50c469e06cbea5604"))}} /></p>
    {releaseBase && <details><summary><SfProjectMessage id="/source_fa8d7a0dceee31d1a218dbe7" /></summary>
      <p><SfProjectMessage id="/source_fc7d522303d07f8b2c931b02" /></p>
      <button type="button" disabled={pending || reading || baseLoading} onClick={() => {
        const token = ++baseGeneration.current; setBaseLoading(true); setError(''); setPublishedBase(null)
        void readTtrpgCompatibleOpeningAuthoringBaseV1(releaseBase).then(next => {
          if (active.current && baseGeneration.current === token) setPublishedBase(next)
        }).catch(e => { if (active.current && baseGeneration.current === token) setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) })
          .finally(() => { if (active.current && baseGeneration.current === token) setBaseLoading(false) })
      }}><SfProjectMessage id="/source_93ba1246ca3c5e26f5c67cb4" /></button>
      {publishedBase && <><p><SfProjectMessage id="/source_e42e600a3e3e63b8b6f6b787" params={{p0: (publishedBase.label), p1: (publishedBase.version), p2: (publishedBase.authoring.situationTemplates.length)}} /></p>
        <button type="button" disabled={pending || reading} onClick={() => { change(structuredClone(publishedBase.authoring)); setPublishedBase(null); setCopyFrom('') }}><SfProjectMessage id="/source_3d03e5e4edaa522b4b345a3c" /></button>
      </>}
    </details>}
    {!!value.situationTemplates.length && <fieldset disabled={pending || reading || baseLoading} aria-label={sfProjectCopy.text("/source_fdfc269a5987a7e77c74279b")}>
      <legend><SfProjectMessage id="/source_9e32d9e78c82ba710f4b384d" /></legend><label><SfProjectMessage id="/source_f10683250c21140d64a0afd6" params={{p0: (<select aria-label={sfProjectCopy.text("/source_edb1b5e3f5a0d0b0aa68ee71")} value={copyFrom} onChange={e => setCopyFrom(e.target.value)}><option value=""><SfProjectMessage id="/source_371a10fd8662973e888c1cb1" /></option>
        {value.situationTemplates.map(t => <option key={t.templateKey} value={t.templateKey}>{t.title}</option>)}</select>)}} /></label>
      <button type="button" disabled={!value.situationTemplates.some(t => t.templateKey === copyFrom)} onClick={() => {
        const original = value.situationTemplates.find(t => t.templateKey === copyFrom); if (!original) return
        const templateKey = `author.opening.${crypto.randomUUID()}`
        try {
          const copied = cloneTtrpgCompatibleOpeningTemplateWithEffectsV2({ original, effectPlanTemplates: value.effectPlanTemplates,
            templateKey, title: getSfHelperCopy().text("/source_45a03473b2363e82350bf9e9", {p0: `${(original.title)}`}) })
          change(parseTtrpgOpenAuthoringV1({ ...value, situationTemplates: [...value.situationTemplates, copied.template],
            effectPlanTemplates: [...value.effectPlanTemplates, ...copied.effectPlanTemplates], openingSituationKeys: [templateKey] }))
          setCopyFrom('')
        } catch (e) { setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) }
      }}><SfProjectMessage id="/source_5e0e609712b77f36cf15a9eb" /></button>
      <p><SfProjectMessage id="/source_efdeedc7600b00a20575e540" /></p>
    </fieldset>}
    {value.factPolicy.some(item => !item.authorConfirmed) && <button className="lf-action" type="button" disabled={pending || reading} onClick={() => {
      markPending(); const source = JSON.stringify(current.current, null, 2); setText(source); inspect(source)
      setConfirmed(current.current.factPolicy.filter(item => item.authorConfirmed).map(item => item.fact.factKey))
    }}><SfProjectMessage id="/source_fe6495e5715a1eb0c4424ad6" /></button>}
    <fieldset disabled={pending || reading}>
      {(!value.companionPolicy || !value.stageClosurePolicy || !policy) && <button className="lf-action" type="button" onClick={() => change(initializeTtrpgOpenAuthoringPoliciesV1(value, getLang()))}><SfProjectMessage id="/source_2e1f5be83ad97b358f80b9c8" /></button>}
      {policy && <div className="avg-form">
        <p className="md:col-span-2"><SfProjectMessage id="/source_8da63084e275783054b16480" /></p>
        <label><SfProjectMessage id="/source_d2856a040431feba73f3903c" params={{p0: (<input type="checkbox" checked={policy.enabled} onChange={event => change({ ...value, runtimePolicy: { ...policy, enabled: event.target.checked } })}/>)}} /></label>
        {([
          [getSfHelperCopy().text("/source_262560b178e142830fec0132"), 'maximumCallsPerEpoch', 1, 9], [getSfHelperCopy().text("/source_9a535bb846e331e91e040206"), 'maxAiActions', 0, 5],
          [getSfHelperCopy().text("/source_d4fdedf607e6d20b0440f2c1"), 'maximumEpochCostUsd', 0, 1000], [getSfHelperCopy().text("/source_ed44a27e0c6ccdc11efa59bc"), 'maximumRepairAttempts', 0, 3],
        ] as const).map(([label, key, min, max]) => <label key={key}>{label}<input type="number" min={min} max={max} step={key === 'maximumEpochCostUsd' ? '0.01' : '1'}
          value={policy[key]} onChange={event => change({ ...value, runtimePolicy: { ...policy, [key]: Number(event.target.value) } })}/></label>)}
      </div>}
      {value.stageClosurePolicy && <label><SfProjectMessage id="/source_074f70ca2f8c36994ca57404" params={{p0: (<input type="number" min="10" max="1000" value={value.stageClosurePolicy.maximumWorldTurns}
        onChange={event => change({ ...value, stageClosurePolicy: { ...value.stageClosurePolicy!, maximumWorldTurns: Number(event.target.value) } })}/>)}} /></label>}
      {value.stageClosurePolicy && <details><summary><SfProjectMessage id="/source_794b61f620e631aec39a4a4e" /></summary>
        <p><SfProjectMessage id="/source_ed2c44a51919716b275feffe" /></p>
        {value.stageClosurePolicy.triggers.map((trigger, index) => <div key={trigger.triggerKey}>
          {trigger.predicate.op === 'world-turn-at-least'
            ? <label><SfProjectMessage id="/source_d1d69b9f00978fa5dc317493" params={{p0: (index + 1), p1: (<input type="number" min="1" max={value.stageClosurePolicy!.maximumWorldTurns}
              value={trigger.predicate.value} onChange={event => change({ ...value, stageClosurePolicy: { ...value.stageClosurePolicy!,
                triggers: value.stageClosurePolicy!.triggers.map((item, i) => i === index ? { ...item, predicate: { op: 'world-turn-at-least', value: Number(event.target.value) } } : item) } })}/>)}} /></label>
            : <details><summary><SfProjectMessage id="/source_3a3f13b678fd6bf382614431" params={{p0: (index + 1)}} /></summary><pre>{JSON.stringify(trigger.predicate, null, 2)}</pre></details>}
          <label><SfProjectMessage id="/source_7ab07c48309f809ab9fc779a" params={{p0: (index + 1), p1: (<textarea value={trigger.summaryPrompt}
            onChange={event => change({ ...value, stageClosurePolicy: { ...value.stageClosurePolicy!,
              triggers: value.stageClosurePolicy!.triggers.map((item, i) => i === index ? { ...item, summaryPrompt: event.target.value } : item) } })}/>)}} /></label>
        </div>)}
        <p><SfProjectMessage id="/source_d8a3ec9b1c0eea4401254e69" /></p>
      </details>}
      {!!value.situationTemplates.length && <details><summary><SfProjectMessage id="/source_17b2e6d0901bfff4274e30ef" /></summary>{value.situationTemplates.map((situation, index) => <div key={situation.templateKey}>
        <label><SfProjectMessage id="/source_d777e086e8a3e13e448a5ae3" params={{p0: (index + 1), p1: (<input value={situation.title} onChange={event => change({ ...value, situationTemplates: value.situationTemplates.map((item, i) => i === index ? { ...item, title: event.target.value } : item) })}/>)}} /></label>
        <label><SfProjectMessage id="/source_94792b3294c75250437a1647" params={{p0: (<input type="checkbox" checked={value.openingSituationKeys.includes(situation.templateKey)} onChange={event => change({ ...value,
          openingSituationKeys: event.target.checked ? [...value.openingSituationKeys, situation.templateKey] : value.openingSituationKeys.filter(key => key !== situation.templateKey) })}/>)}} /></label>
        <label><SfProjectMessage id="/source_80906a1c3cc866996d3039d1" params={{p0: (<textarea value={situation.driverGoal} onChange={event => change({ ...value, situationTemplates: value.situationTemplates.map((item, i) => i === index ? { ...item, driverGoal: event.target.value } : item) })}/>)}} /></label>
      </div>)}</details>}
    </fieldset>
    <details><summary><SfProjectMessage id="/source_e9d5e02e2679449b0666d4bb" /></summary>
      <p><SfProjectMessage id="/source_564d24d34421ae3d665ebfbd" /></p>
      <label><SfProjectMessage id="/source_13d8fbf58b3f346e795fafca" params={{p0: (<input type="file" accept=".json,application/json" disabled={reading} onChange={event => {
        const file = event.target.files?.[0]; if (!file) return
        const token = ++epoch.current; markPending(); setCandidate(null); setConfirmed([]); setReading(true)
        if (file.size > MAX_TTRPG_OPEN_AUTHORING_EDIT_BYTES_V1) { setReading(false); setError(new SfProjectCopyText("/source_d01ba69151989b0dc0debae3", '开放设计文件不能超过 4 MB；原草稿保持不变')); return }
        void file.text().then(source => {
          if (!active.current || token !== epoch.current) return
          setText(source); inspect(source)
        }).catch(e => { if (active.current && token === epoch.current) setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) })
          .finally(() => { if (active.current && token === epoch.current) setReading(false) })
      }}/>)}} /></label>
      <label><SfProjectMessage id="/source_6b7925d500d2bdd60bf45d7c" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_5a2d633e2b09292706a9d9de")} rows={12} value={text} disabled={reading} onChange={event => {
        epoch.current++; markPending(); setText(event.target.value); setCandidate(null); setConfirmed([])
      }}/>)}} /></label>
      <div className="avg-actions"><button className="lf-action" type="button" disabled={reading || !pending} onClick={() => { try { setError(''); inspect(text) } catch (e) { setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) } }}><SfProjectMessage id="/source_0736df72227ce213d7e043cf" /></button>
        <button className="lf-action" type="button" disabled={reading} onClick={() => { try { downloadTextFile(JSON.stringify(parseTtrpgOpenAuthoringV1(value), null, 2), getSfHelperCopy().text("/source_2dfcc300f7b457321c0f800d"), 'application/json') } catch (e) { setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) } }}><SfProjectMessage id="/source_04471cc84455f82465414d6b" /></button></div>
    </details>
    {candidate && <section data-testid="ttrpg-open-authoring-candidate"><h5><SfProjectMessage id="/source_d9acf4a3536d968d2e4a194c" /></h5>
      <p><SfProjectMessage id="/source_558e62732e3c24bfa90a064e" params={{p0: (candidate.situationTemplates.length), p1: (candidate.pressure.clocks.length), p2: (candidate.effectPlanTemplates.length), p3: (facts.length)}} /></p>
      <p><SfProjectMessage id="/source_33ba18cdc2ce0f03b33b1701" params={{p0: (confirmed.length), p1: (facts.length)}} /></p>
      {facts.slice(factPage * 25, factPage * 25 + 25).map(item => <div key={item.fact.factKey}><label><SfProjectMessage id="/source_441b8ed41cfaf48b28aa8f4d" params={{p0: (<input type="checkbox" checked={confirmed.includes(item.fact.factKey)} onChange={event => setConfirmed(prior => event.target.checked ? [...prior, item.fact.factKey] : prior.filter(key => key !== item.fact.factKey))}/>), p1: (item.fact.factKey), p2: (item.fact.subjectRef), p3: (item.fact.predicateKey), p4: (JSON.stringify(item.fact.canonicalValue))}} /></label><details><summary><SfProjectMessage id="/source_11a332a5ba006a5d03e10117" /></summary><pre>{JSON.stringify(item.fact, null, 2)}</pre></details></div>)}
      {pages > 1 && <div><button className="lf-action" type="button" disabled={factPage === 0} onClick={() => setFactPage(page => page - 1)}><SfProjectMessage id="/source_627ba43fc6ee92083b93e2b5" /></button><span>{factPage + 1}/{pages}</span><button className="lf-action" type="button" disabled={factPage + 1 === pages} onClick={() => setFactPage(page => page + 1)}><SfProjectMessage id="/source_ec74b8bbec729bddd65bb0b3" /></button></div>}
      <button className="lf-action lf-action-primary" type="button" onClick={apply}><SfProjectMessage id="/source_238cdaf881fb7e6aca93ae86" /></button>
    </section>}
    {pending && <p role="status"><SfProjectMessage id="/source_2205a74356859c40de741ddf" params={{p0: (<button className="lf-action" type="button" onClick={discard}><SfProjectMessage id="/source_8b31ffc0b45e97b55e5d0135" /></button>)}} /></p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
