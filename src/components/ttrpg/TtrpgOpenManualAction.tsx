import { tableDisplay } from '../../i18n/ttrpg-table-view'
import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback,useEffect,useRef,useState } from 'react'
import { readTtrpgOpenManualActionCatalogV1,proposeTtrpgOpenManualActionV1,type TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'
type Catalog = Awaited<ReturnType<typeof readTtrpgOpenManualActionCatalogV1>>
export default function TtrpgOpenManualAction(props: {
  input: TtrpgOpenTableInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void>
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [catalog,setCatalog] = useState<Catalog | null>(null),[error,setError] = useSfProjectMessageState(''),[selected,setSelected] = useState(''),[target,setTarget] = useState(''),[discoveryKey,setDiscoveryKey] = useState(''),[rawInput,setRawInput] = useState('')
  const [bindings,setBindings] = useState<Record<string,string>>({}),[discoveryBindings,setDiscoveryBindings] = useState<Record<string,string>>({})
  const live = useRef(true),generation = useRef(0),submission = useRef(crypto.randomUUID())
  const { sessionId,viewerKey,scope } = props.input,{ projectId,worldId,workId } = scope
  const refresh = useCallback(async () => {
    const token = ++generation.current
    try { const value = await readTtrpgOpenManualActionCatalogV1({ scope: { projectId,worldId,workId },sessionId,viewerKey });if (live.current && token === generation.current) { setCatalog(value);setError('');setSelected('');setTarget('');setDiscoveryKey('');setBindings({});setDiscoveryBindings({}) } }
    catch (e) { if (live.current && token === generation.current) { setCatalog(null);setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) } }
  },[sessionId, viewerKey, projectId, worldId, workId, setError])
  useEffect(() => { live.current = true;setCatalog(null);setSelected('');setTarget('');setDiscoveryKey('');setBindings({});setDiscoveryBindings({});void refresh();return () => { live.current = false;generation.current += 1 } },[refresh,props.sequence])
  const ruleKey = (r: Catalog['rules'][number]) => JSON.stringify(r.interactionKey ? [r.route,r.ruleKey,r.interactionKey] : [r.route,r.ruleKey])
  const rule = catalog?.rules.find(r => ruleKey(r) === selected)
  const paths = catalog?.discoveries.filter(d => d.route === rule?.route && d.ruleKey === rule.ruleKey) ?? []
  const discovery = paths.find(d => d.key === discoveryKey)
  const ready = rule && target && (!discoveryKey || Boolean(discovery?.available)) && rule.parameters.every(p => !p.required || bindings[p.key]) && (!discovery || discovery.parameters.every(p => !p.required || discoveryBindings[p.key]))
  const makeBindings = (source: { templateKeys: string[]; parameters: Catalog['rules'][number]['parameters'] },values: Record<string,string>) => {
    const result: Record<string,Record<string,string | null>> = Object.fromEntries(source.templateKeys.map(key => [key,{}]))
    for (const p of source.parameters) result[p.templateKey][p.parameterKey] = values[p.key] ? JSON.parse(values[p.key]) as string | null : null
    return result
  }
  return <details className="sf-open-table-card" open data-testid="ttrpg-open-manual-action"><summary><SfProjectMessage id="/source_4fcb93edc6dca72daa34db5f" /></summary>
    <p><SfProjectMessage id="/source_81a8bde919538278cbf0e99c" /></p>
    {error && <p role="alert">{error}</p>}<button disabled={props.busy} onClick={() => void refresh()}><SfProjectMessage id="/source_dd24c899e85bd3b6bcf93eda" /></button>
    {!catalog && !error && <p role="status"><SfProjectMessage id="/source_196d2256058c7bd9f49bf6f3" /></p>}
    {catalog && <fieldset disabled={props.busy || !catalog.canPropose}><legend><SfProjectMessage id="/source_ccc59afdb5e388c1b2e7630e" /></legend>
      <label><SfProjectMessage id="/source_32c5ab844877de99f579889c" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4a819652fd48212ef8ef9565")} value={selected} onChange={e => { setSelected(e.target.value);setTarget('');setDiscoveryKey('');setBindings({});setDiscoveryBindings({});submission.current = crypto.randomUUID() }}><option value=""><SfProjectMessage id="/source_fa6ce2c2e344c2d0682ec883" /></option>{catalog.rules.map(r => <option key={ruleKey(r)} value={ruleKey(r)} disabled={!r.available || !r.targets.length}>{r.interactionKey ? <SfProjectMessage2 id="/source_49031a2516be706ba731fc7d" /> : r.route === 'existing-action' ? <SfProjectMessage3 id="/source_291ff48eaea649eff0805d3d" /> : <SfProjectMessage2 id="/source_9e3d5f12d9151adfe6851a4d" />}：{r.label}{!r.available ? <SfProjectMessage2 id="/source_ed66e05136912bd4b424aa2e" /> : ''}</option>)}</select>)}} /></label>
      {rule && <><p><SfProjectMessage id="/source_d3ea5fdfb1726d60284f275b" params={{p0: (rule.timeCostWorldTurns)}} /></p>
        <label><SfProjectMessage id="/source_3f4fa3220abf7aee9354c3f4" params={{p0: (<select aria-label={sfProjectCopy.text("/source_1b2c71b26e67049f8b7e27ca")} value={target} onChange={e => setTarget(e.target.value)}><option value=""><SfProjectMessage id="/source_642daf2b845893ee622f19bf" /></option>{rule.targets.map(t => <option key={JSON.stringify(t.key)} value={JSON.stringify(t.key)}>{tableDisplay(t, lang).name}</option>)}</select>)}} /></label>
        {rule.parameters.map((p,i) => <label key={p.key}><SfProjectMessage id="/source_bd7a402c3d62153d2f7c6e1b" params={{p0: (i + 1), p1: (p.required ? getSfHelperCopy().text("/source_faf685fbad9dc6d5c738f09a") : getSfHelperCopy().text("/source_4fc4dac6913330aae4a9b36b")), p2: (<select aria-label={sfProjectCopy2.text("/source_c68f149a88c5998642179c34", {p0: (`${(i + 1)}`)})} value={bindings[p.key] ?? (p.required ? '' : 'null')} onChange={e => setBindings(v => ({ ...v,[p.key]: e.target.value }))}><option value=""><SfProjectMessage id="/source_eae53b3edb60b8592b435563" /></option>{!p.required && <option value="null"><SfProjectMessage id="/source_826c1583fa1de479c3444f16" /></option>}{p.options.map(o => <option key={o.key} value={JSON.stringify(o.key)}>{o.name}</option>)}</select>)}} /></label>)}
        {paths.length > 0 && <label><SfProjectMessage id="/source_f6348c9d9fecd9879ff57ac8" params={{p0: (<select aria-label={sfProjectCopy.text("/source_eb6ae7e1ca49868ed1aa7b0f")} value={discoveryKey} onChange={e => { setDiscoveryKey(e.target.value);setDiscoveryBindings({}) }}><option value=""><SfProjectMessage id="/source_9751125b0621ec07b1680a12" /></option>{paths.map(d => <option key={d.key} value={d.key} disabled={!d.available}>{tableDisplay(d, lang).label}{!d.available ? <SfProjectMessage2 id="/source_28e32309fd3fcb47b6232071" /> : ''}</option>)}</select>)}} /></label>}
        {discovery?.parameters.map((p,i) => <label key={p.key}><SfProjectMessage id="/source_6c8790e377a3aeebc9e5890c" params={{p0: (i + 1), p1: (p.required ? getSfHelperCopy().text("/source_faf685fbad9dc6d5c738f09a") : getSfHelperCopy().text("/source_4fc4dac6913330aae4a9b36b")), p2: (<select aria-label={sfProjectCopy2.text("/source_7687ea2e95c5be8da20cb1e9", {p0: (`${(i + 1)}`)})} value={discoveryBindings[p.key] ?? (p.required ? '' : 'null')} onChange={e => setDiscoveryBindings(v => ({ ...v,[p.key]: e.target.value }))}><option value=""><SfProjectMessage id="/source_eae53b3edb60b8592b435563" /></option>{!p.required && <option value="null"><SfProjectMessage id="/source_826c1583fa1de479c3444f16" /></option>}{p.options.map(o => <option key={o.key} value={JSON.stringify(o.key)}>{o.name}</option>)}</select>)}} /></label>)}
      </>}
      <label><SfProjectMessage id="/source_2b7f630598e4be68a9887eb9" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_b59bae01cbcf4cdde3d35cb8")} maxLength={10000} value={rawInput} onChange={e => setRawInput(e.target.value)} placeholder={sfProjectCopy.text("/source_e3628e1d1141e19715104939")} />)}} /></label>
      <button disabled={!ready} onClick={() => void props.perform(async () => {
        if (!rule || !target || discoveryKey && !discovery?.available) return
        await proposeTtrpgOpenManualActionV1({ ...props.input,submissionKey: submission.current,basisHash: catalog.basisHash,rawInput: rawInput.trim() || sfProjectCopy.text('/source_820c0783ff132428b05ccfd5', { p0: rule.label }),
          request: { ...(rule.interactionKey ? { interactionKey: rule.interactionKey } : {}),route: rule.route,ruleKey: rule.ruleKey,actorKey: catalog.actorKey,controllerMode: 'human',targetKey: JSON.parse(target) as string | null,effectBindings: makeBindings(rule,bindings),
            ...(discovery ? { discovery: { situationKey: discovery.situationKey,evidenceRef: discovery.evidenceRef,interventionPointKey: discovery.interventionPointKey,effectBindings: makeBindings(discovery,discoveryBindings) } } : {}) } })
      })}><SfProjectMessage id="/source_d6e8164ae8f123b5f3f24465" /></button>
    </fieldset>}
  </details>
}
