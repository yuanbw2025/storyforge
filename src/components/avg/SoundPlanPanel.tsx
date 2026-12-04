import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { ProductBuildArtifactRecordV1, WorkspaceScope } from '../../lib/types'
import type { AvgSoundPlanningScopeV1 } from '../../lib/avg/sound-scope-contract'
import type { AvgSoundPlanV1 } from '../../lib/avg/sound-plan-contract'
import { parseAvgSoundPlanV1 } from '../../lib/avg/sound-plan-contract'
import { readAvgSoundProposalV1, stageAvgSoundPlanV1 } from '../../lib/avg/sound-workbench-service'
import { confirmAvgWorkspaceInputV1 } from '../../lib/avg/assembly-service'

type Props = { scope: WorkspaceScope; productionId: number; planning: AvgSoundPlanningScopeV1
  proposal: ProductBuildArtifactRecordV1; adopted?: ProductBuildArtifactRecordV1; pending?: ProductBuildArtifactRecordV1
  disabled: boolean; canAdopt: boolean; compiled: boolean; declaration: string; onPending: (value: boolean) => void
  onAction: (action: () => Promise<void>) => Promise<void>; onReload: () => Promise<void> }
export default function SoundPlanPanel(props: Props) {
  return <OriginalSoundPlan key={`${props.scope.workId}:${props.proposal.buildId}:${props.proposal.controlEpoch}:${props.proposal.version}:${props.proposal.contentHash}`} {...props}/>
}
function OriginalSoundPlan({ scope, productionId, planning, proposal, adopted, pending, disabled, canAdopt, compiled, declaration, onPending, onAction, onReload }: Props) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [plan, setPlan] = useState<AvgSoundPlanV1 | null>(null), [error, setError] = useSfProjectMessageState(''), [dirty, setDirty] = useState(false), [reviewedHash, setReviewedHash] = useState('')
  useEffect(() => {
    let active = true
    void readAvgSoundProposalV1({ scope, productionId, proposal: { artifactKey: proposal.artifactKey, version: proposal.version, contentHash: proposal.contentHash } })
      .then(value => { if (active) setPlan(structuredClone(value.payload)) }).catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [scope, productionId, proposal.artifactKey, proposal.version, proposal.contentHash, setError])
  useEffect(() => { onPending(dirty); return () => onPending(false) }, [dirty, onPending])
  const update = (edit: (value: AvgSoundPlanV1) => void) => { setPlan(old => { const next = structuredClone(old!); edit(next); return next }); setDirty(true) }
  const hash = pending ? String(JSON.parse(pending.metadataJson).candidateHash ?? '') : ''
  return <section className="avg-sound-plan" aria-label={sfProjectCopy.text("/source_2dbc82adbbf36dc18840e294")}><h5><SfProjectMessage id="/source_2b181f884169dbf87c1c50b7" /></h5>
    {error && <p role="alert">{error}</p>}{!plan && !error && <p role="status"><SfProjectMessage id="/source_d6d1b79bdb40efe9b211bb06" /></p>}
    <details><summary><SfProjectMessage id="/source_fc70ad696bcba27d89f3ff9a" /></summary><pre>{JSON.stringify(JSON.parse(proposal.payloadJson), null, 2)}</pre></details>
    {adopted && <details open><summary><SfProjectMessage id="/source_a9c263258f975041b88acbcb" params={{p0: (adopted.version)}} /></summary><pre>{JSON.stringify(parseAvgSoundPlanV1(adopted.payloadJson), null, 2)}</pre></details>}
    {plan && <fieldset className="avg-form" disabled={disabled || !canAdopt || compiled}><legend><SfProjectMessage id="/source_970b61f2327ec205d3f8a3a0" /></legend>
      {(['goal', 'dialogueSpace', 'continuity'] as const).map(key => <label key={key}>{({ goal: sfDisplayCopy.text("/source_01a25d937d9439091698d76a"), dialogueSpace: sfDisplayCopy.text("/source_5e81627cb9a0e755f33782df"), continuity: sfDisplayCopy.text("/source_dae4411105832a4e7d6e052b") })[key]}<textarea value={plan.direction[key]} maxLength={2000} onChange={e => { const value = e.target.value; update(p => { p.direction[key] = value }) }}/></label>)}
      {plan.entries.map((entry, index) => { const t = planning.templates.find(t => t.requirementKey === entry.requirementKey)!; return <fieldset className="avg-assembly-row" key={entry.requirementKey} aria-label={sfProjectCopy2.text("/source_9392d3e8cb5f96602b3105cc", {p0: (`${(entry.requirementKey)}`)})}><legend>{t.purpose}</legend>
        <label><SfProjectMessage id="/source_daf7bd82f1183c4d023297d6" params={{p0: (<textarea value={entry.designIntent} maxLength={2000} onChange={e => { const value = e.target.value; update(p => { p.entries[index].designIntent = value }) }}/>)}} /></label>
        {t.source.kind === 'generate-music' ? <label><SfProjectMessage id="/source_04a144b518872e97e60108fe" params={{p0: (<textarea value={entry.prompt ?? ''} maxLength={512} onChange={e => { const value = e.target.value; update(p => { p.entries[index].prompt = value }) }}/>)}} /></label>
          : <label><SfProjectMessage id="/source_d40de8d7bce3e1779da4b015" params={{p0: (<select value={entry.librarySourceKey ?? ''} onChange={e => { const value = e.target.value; update(p => { p.entries[index].librarySourceKey = value }) }}>
            {t.source.allowedSourceKeys.map(key => <option key={key} value={key}>{planning.librarySources.find(s => s.sourceKey === key)?.memberPath ?? key}</option>)}</select>)}} /></label>}
        <label><SfProjectMessage id="/source_588e408112134888a5ed5fc7" params={{p0: (<textarea value={entry.acceptanceNotes.join('\n')} onChange={e => { const value = e.target.value; update(p => { p.entries[index].acceptanceNotes = value.split('\n').map(s => s.trim()).filter(Boolean) }) }}/>)}} /></label>
      </fieldset> })}
      <button className="lf-action" disabled={!declaration.trim()} onClick={() => void onAction(async () => {
        await stageAvgSoundPlanV1({ scope, productionId, proposal: { artifactKey: proposal.artifactKey, version: proposal.version, contentHash: proposal.contentHash }, payload: plan, declaration })
        setDirty(false); setReviewedHash(''); await onReload()
      })}><SfProjectMessage id="/source_650e79bff137d2cf2ba119d6" /></button>
      <button className="lf-action" disabled={!dirty} onClick={() => { setPlan(structuredClone(JSON.parse(proposal.payloadJson).payload)); setDirty(false) }}><SfProjectMessage id="/source_f00e3e5a32174fe791ab2533" /></button>
    </fieldset>}
    {compiled && <p><SfProjectMessage id="/source_4874305be364df9e10d98fbf" /></p>}
    {pending && <details open><summary><SfProjectMessage id="/source_9f5b44388d2f356d82162f10" params={{p0: (pending.version)}} /></summary><pre>{JSON.stringify(parseAvgSoundPlanV1(pending.payloadJson), null, 2)}</pre>
      <label><SfProjectMessage id="/source_f94e5b95073fa83c30c15f04" params={{p0: (<input type="checkbox" disabled={disabled || dirty || !canAdopt || compiled} checked={!!hash && reviewedHash === hash} onChange={e => setReviewedHash(e.target.checked ? hash : '')}/>)}} /></label>
      <button className="lf-action" disabled={disabled || dirty || !canAdopt || compiled || reviewedHash !== hash || !hash} onClick={() => void onAction(async () => {
        await confirmAvgWorkspaceInputV1({ scope, productionId, artifactKey: pending.artifactKey, candidateVersion: pending.version, candidateHash: hash }); await onReload()
      })}><SfProjectMessage id="/source_6cf02824cb877dfe41e21832" /></button></details>}
  </section>
}
