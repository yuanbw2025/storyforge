import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type { ProductProductionScaleV1 } from '../../lib/types'
import {
  createDefaultTextAdventureProductionBriefDraftV1,
  type TextAdventureProductionBriefDraftV1,
} from '../../lib/adventure/production-brief'

export type TextAdventureProductionWizardValueV1 = Omit<Required<TextAdventureProductionBriefDraftV1>, 'emotionalTarget'>
  & Pick<TextAdventureProductionBriefDraftV1, 'emotionalTarget'>

export function createDefaultTextAdventureProductionWizardValueV1(
  scope: ProductProductionScaleV1['scope'] = 'short-arc',
): TextAdventureProductionWizardValueV1 {
  // The displayed default follows the setting until the author edits this field.
  return { ...createDefaultTextAdventureProductionBriefDraftV1(scope), emotionalTarget: undefined } as TextAdventureProductionWizardValueV1
}

export function toTextAdventureProductionBriefDraftV1(
  value: TextAdventureProductionWizardValueV1,
): TextAdventureProductionBriefDraftV1 {
  return structuredClone(value)
}

function CountField(props: {
  label: string
  value: number
  minimum: number
  maximum: number
  onChange: (value: number) => void
}) {
  return <label className="grid gap-1 text-[10px] text-text-muted">
    {props.label}
    <input
      type="number"
      min={props.minimum}
      max={props.maximum}
      value={props.value}
      onChange={event => props.onChange(Number(event.target.value))}
      className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"
    />
  </label>
}

export default function TextAdventureProductionWizard(props: {
  value: TextAdventureProductionWizardValueV1
  onChange: (value: TextAdventureProductionWizardValueV1) => void
}) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const update = <K extends keyof TextAdventureProductionWizardValueV1>(
    key: K,
    value: TextAdventureProductionWizardValueV1[K],
  ) => props.onChange({ ...props.value, [key]: value })

  return <section className="rounded border border-accent/25 bg-accent/5 p-4 md:col-span-2" data-testid="text-adventure-production-wizard">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-xs font-semibold text-text-primary"><SfProjectMessage id="/source_ad9834599dbd3912c9c09c3a" /></h3>
        <p className="mt-1 max-w-3xl text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_d48796d0aa38b2ca4eb2f9ef" /></p>
      </div>
      <label className="flex items-center gap-2 text-[10px] text-text-muted">
        <span><SfProjectMessage id="/source_6cedff7305df6a7c90384d06" /></span>
        <select value={props.value.creationMode} onChange={event => update('creationMode', event.target.value as 'quick' | 'advanced')} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary">
          <option value="quick"><SfProjectMessage id="/source_80324c8d908cfb85232f222f" /></option>
          <option value="advanced"><SfProjectMessage id="/source_d4c6912fd8860992400604d6" /></option>
        </select>
      </label>
    </div>

    <div className="mt-4 grid gap-3 md:grid-cols-3">
      <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_0b7ba1c6f5415d31d042991c" params={{p0: (<select value={props.value.sourceTreatment} onChange={event => update('sourceTreatment', event.target.value as TextAdventureProductionWizardValueV1['sourceTreatment'])} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary">
          <option value="expand-sparse"><SfProjectMessage id="/source_692607a3a4347424d93a3870" /></option>
          <option value="adapt-rich"><SfProjectMessage id="/source_f52cf21abe9a580716d74e4a" /></option>
          <option value="author-outline"><SfProjectMessage id="/source_bb23c75d532f13e5139ccfd7" /></option>
        </select>)}} /></label>
      <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_b6a3eeba072b627d483b1625" params={{p0: (<select value={props.value.perspective} onChange={event => update('perspective', event.target.value as TextAdventureProductionWizardValueV1['perspective'])} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary">
          <option value="second-person"><SfProjectMessage2 id="/source_0edebd7c7ed23919d0242ab4" /></option>
          <option value="first-person"><SfProjectMessage2 id="/source_a51252c604d72f21910eaad1" /></option>
        </select>)}} /></label>
      <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_9215cd7e69dd99b23870858c" params={{p0: (<select value={props.value.consequenceVisibility} onChange={event => update('consequenceVisibility', event.target.value as TextAdventureProductionWizardValueV1['consequenceVisibility'])} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary">
          <option value="explicit"><SfProjectMessage id="/source_b1a80c0958b8a7769c7b597c" /></option>
          <option value="partial"><SfProjectMessage id="/source_536331cd4c9c47d3eabdc14d" /></option>
          <option value="hidden"><SfProjectMessage id="/source_02ea322b43b684ea40a5d4c3" /></option>
        </select>)}} /></label>
    </div>

    {props.value.creationMode === 'advanced' && <div className="mt-4 grid gap-3 md:grid-cols-4">
      <CountField label={sfProjectCopy.text("/source_7ed163702774b878472ba159")} value={props.value.targetRegionCount} minimum={1} maximum={8} onChange={value => update('targetRegionCount', value)} />
      <CountField label={sfProjectCopy.text("/source_3382870bc4ada94e9371d9b2")} value={props.value.targetAreaCount} minimum={1} maximum={24} onChange={value => update('targetAreaCount', value)} />
      <CountField label={sfProjectCopy3.text("/source_55b8aaed71d132f626a13a11")} value={props.value.targetLocationCount} minimum={2} maximum={48} onChange={value => update('targetLocationCount', value)} />
      <CountField label={sfProjectCopy3.text("/source_f7031b9aa0db417bd1e4073d")} value={props.value.targetSceneCount} minimum={3} maximum={80} onChange={value => update('targetSceneCount', value)} />
      <CountField label={sfProjectCopy2.text("/source_6c692427ddd763b9bbad97c6")} value={props.value.targetSideQuestCount} minimum={0} maximum={16} onChange={value => update('targetSideQuestCount', value)} />
      <CountField label={sfProjectCopy.text("/source_b9bf0bb914de33fd29cb3753")} value={props.value.targetAmbientEventCount} minimum={1} maximum={32} onChange={value => update('targetAmbientEventCount', value)} />
      <CountField label={sfProjectCopy.text("/source_d12c4697c273abfbcc485465")} value={props.value.minimumDistinctRoutes} minimum={1} maximum={8} onChange={value => update('minimumDistinctRoutes', value)} />
      <label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_a18c94786b9525e94f51a552" params={{p0: (<select value={props.value.choiceDensity} onChange={event => update('choiceDensity', event.target.value as TextAdventureProductionWizardValueV1['choiceDensity'])} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary">
          <option value="focused"><SfProjectMessage id="/source_78c582d59a0c7aa965301ead" /></option>
          <option value="balanced"><SfProjectMessage id="/source_df544e46aa4d5c1744534304" /></option>
          <option value="dense"><SfProjectMessage id="/source_b20d0fb0c9d044bc1f7fbd87" /></option>
        </select>)}} /></label>
    </div>}

    <label className="mt-4 grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_6279a3626b1a6e910abf2618" params={{p0: (<textarea rows={3} maxLength={1000} value={props.value.emotionalTarget ?? sfProjectCopy.text('/source_cdd5d3fa915eca4f4d7e8665')} onChange={event => update('emotionalTarget', event.target.value)} className="rounded border border-border bg-bg-base p-3 text-xs text-text-primary" />)}} /></label>
    <div className="mt-4 rounded border border-border bg-bg-base p-3 text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_1e62911bdbbc9f43b3ba1956" params={{p0: (<strong className="block text-xs text-text-primary"><SfProjectMessage id="/source_eef9e617601c9ec096cfaada" /></strong>)}} /></div>
    <label className="mt-4 flex items-start gap-2 rounded border border-accent/30 bg-accent/5 p-3 text-[10px] leading-5 text-text-muted">
      <input type="checkbox" checked={props.value.confirmAll} onChange={event => update('confirmAll', event.target.checked)} className="mt-1" />
      <span><SfProjectMessage id="/source_79b5da54b0dfddb4ad2c4db5" params={{p0: (<strong className="block text-xs text-text-primary"><SfProjectMessage id="/source_c3ce288b507a80e3b1f87e54" /></strong>)}} /></span>
    </label>
  </section>
}
