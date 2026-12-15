import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import type { ProductProductionBriefV3 } from '../../lib/types'




/** Review the actual frozen open production brief; this view never grants start authorization. */
export default function TtrpgOpenBriefReview({ brief, started, onProduction }: {
  brief: ProductProductionBriefV3; started: boolean; onProduction?: () => void
}) {
 const { lang } = useTranslation()
 const sfDisplayCopy2=useSfDisplayCopy2()
const GM_MODES = { human: sfDisplayCopy2.text("/source_33595e65fc5b14eb120cf5b8"), ai: sfDisplayCopy2.text("/source_95d5506826f73cf97ef4f7b4"), hybrid: sfDisplayCopy2.text("/source_6926b3b4c3314c5cd1ad6655") } as const

 const sfDisplayCopy=useSfDisplayCopy()
const CONTROLLERS = { human: sfDisplayCopy.text("/source_271684499104db94fee1e9d4"), ai: sfDisplayCopy.text("/source_1d97be579519846234e77d42"), open: sfDisplayCopy.text("/source_563ca7da8f7e45eeb23ebfdb") } as const

  const sfProjectCopy = useSfProjectCopy()

  const open = brief.ttrpgOpen
  if (!open) return null
  const { settings } = open
  return <section className="lf-paper" data-testid="ttrpg-open-brief-review">
    <h3><SfProjectMessage id="/source_43b0d218c45c011070f8155e" /></h3>
    <p><SfProjectMessage id="/source_18073a16730133625b6847a9" /></p>
    {open.compatibleOpeningRevision && <section aria-label={sfProjectCopy.text("/source_4b71dbd67a5f9487a5ab3f1e")}>
      <h4><SfProjectMessage id="/source_4e9dfaefce06d9750c822053" /></h4>
      <p><SfProjectMessage id="/source_3d68afcc294f3eece5d82eae" /></p>
      <ul>{open.compatibleOpeningRevision.appendedTemplateKeys.map(key => <li key={key}>{settings.openAuthoring.situationTemplates.find(t => t.templateKey === key)?.title ?? key}</li>)}</ul>
      <p><SfProjectMessage id="/source_58c12476738e1ef2e1de5df7" /></p>
    </section>}
    <h4><SfProjectMessage id="/source_e0bbc6e5b0b95721a5e2f095" /></h4>
    <p>{settings.openingSituation}</p><p>{settings.playerRole}</p>
    <p><SfProjectMessage id="/source_dff88ab883991dba0671250f" params={{p0: (GM_MODES[settings.wizard.gmMode]), p1: (open.worldReference.releaseVersion)}} /></p>
    <h4><SfProjectMessage id="/source_6a7b3e0e6b470bff7dc52eb6" /></h4>
    <ul>{settings.wizard.seats.map(seat => <li key={seat.seatKey}>
      {seat.label} · {CONTROLLERS[seat.controller]} · {seat.characterName || <SfProjectMessage2 id="/source_1d2dc0741bd4ddc4301e5685" />}
    </li>)}</ul>
    <h4><SfProjectMessage id="/source_3c28714607583c53ad6f6132" /></h4>
    {open.rulePack.interactionBindings?.length ? <><h4><SfProjectMessage id="/source_1373140df3444f79a31c6db5" /></h4>
      <ul>{open.rulePack.interactionBindings.map(binding => <li key={binding.interactionKey}><SfProjectMessage id="/source_972f250aab2da9a7399b2e6b" params={{p0: (binding.title), p1: (binding.timeCostWorldTurns), p2: (binding.effectPlanRef ? getSfHelperCopy().text("/source_a687c182ca4ff286c901e361") : '')}} /></li>)}</ul></> : null}
    <p><SfProjectMessage id="/source_b4b29a45dd2e44548e326b1f" params={{p0: (settings.openAuthoring.companionPolicy?.minimumCompanions), p1: (settings.openAuthoring.companionPolicy?.maximumCompanions)}} /></p>
    <p><SfProjectMessage id="/source_418737704fad96ad74d3cd38" params={{p0: (settings.openAuthoring.stageClosurePolicy?.maximumWorldTurns), p1: (settings.openAuthoring.runtimePolicy?.maximumCallsPerEpoch)}} /></p>
    {settings.openAuthoring.contextPolicy && <p><SfProjectMessage id="/source_631b51dc7bea4996d99ada0e" params={{p0: (settings.openAuthoring.contextPolicy.maximumContextTokens), p1: (settings.openAuthoring.contextPolicy.triggers.length), p2: (settings.openAuthoring.contextPolicy.cjkTextMatching === 'explicit-phrase' ? getSfHelperCopy().text("/source_23e02dddbd0d0cc432b01b27") : getSfHelperCopy().text("/source_f95ea7f4c063eea7e863c6e4"))}} /></p>}
    <h4><SfProjectMessage id="/source_73b5710ca17608275eec6f8d" /></h4>
    <ul>{settings.openAuthoring.stageClosurePolicy?.triggers.map(trigger => <li key={trigger.triggerKey}>
      {trigger.predicate.op === 'world-turn-at-least' ? sfProjectCopy.text('/source_50d3a84cc32146ac9281cc1a', { p0: trigger.predicate.value }) : <SfProjectMessage2 id="/source_b13715b991e5f2cae9d96055" />}：{trigger.summaryPrompt}
      {trigger.predicate.op !== 'world-turn-at-least' && <details><summary><SfProjectMessage id="/source_d986f024bab904277d0fa62f" /></summary><pre>{JSON.stringify(trigger.predicate, null, 2)}</pre></details>}
    </li>)}</ul>
    <h4><SfProjectMessage id="/source_f3b22bc416ca7ee2890e8bde" /></h4>
    <p><SfProjectMessage id="/source_c62e763d0129c5c52daabf15" params={{p0: (brief.productionBudget.maximumModelCalls), p1: (brief.productionBudget.maximumInputTokens.toLocaleString(lang)), p2: (brief.productionBudget.maximumOutputTokens.toLocaleString(lang)), p3: (brief.productionBudget.maximumCostUsd === null ? getSfHelperCopy().text("/source_f614fd0aa8bf392b6be9e546") : `$${brief.productionBudget.maximumCostUsd}`)}} /></p>
    <h4><SfProjectMessage id="/source_d7e67f2bb5e61d19f540129f" /></h4>
    {open.compatibleOpeningRevision ? <ol><li><SfProjectMessage id="/source_98ce4e576d31de7b9f0584ce" /></li><li><SfProjectMessage id="/source_afa7cf749e5a7e744d2bd3e8" /></li>
      <li><SfProjectMessage id="/source_4b7473e1118149ab058843fb" /></li></ol> : <ol><li><SfProjectMessage id="/source_1745de6a9b2c8d1d5468085f" /></li><li><SfProjectMessage id="/source_af3e2c85a993726222dca809" /></li>
      <li><SfProjectMessage id="/source_95325c3759c9655b921f3570" /></li><li><SfProjectMessage id="/source_f0e0030cc7952a22b151adf6" /></li></ol>}
    <p>{started ? <SfProjectMessage2 id="/source_53fc3a76aa1e9380b11eaba0" /> : <SfProjectMessage2 id="/source_a29c1e0521eeb6f21dc5db9a" />}</p>
    <p><SfProjectMessage id="/source_fa9e9b9f1884250b674e0428" /></p>
    {onProduction && <button className="lf-action lf-action-primary" onClick={onProduction}><SfProjectMessage id="/source_4ea98b6263b7f90906dc24f5" /></button>}
  </section>
}
