import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation as useSfHelperLocale} from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import type { TtrpgOpenAuthoringDesignPatchV1, TtrpgOpenAuthoringDesignSectionV1 as Section } from '../../lib/ttrpg/open-authoring-design'

export const OPEN_DESIGN_SECTION_LABELS: Record<Section, string> = {
  get situationTemplates() { return getSfMappedCopy().text("/source_6e68bcf5cc9127f89142c21b") }, get openingSituationKeys() { return getSfMappedCopy().text("/source_cb2b5363775fc373a0706551") }, get effectPlanTemplates() { return getSfMappedCopy().text("/source_3107eaf07134d2a4e190f1bd") },
  get pressure() { return getSfMappedCopy().text("/source_d818fc5bb4a507c45e8ed9ab") }, get dynamicEntityTemplates() { return getSfMappedCopy().text("/source_f2848ffc6a309c4b30ecc8d1") }, get factProposals() { return getSfMappedCopy().text("/source_a4cc80b8c35b93b38a7a984b") },
}

/** Readable proposal review; the full typed patch remains available for details.
 * This view does not turn structure or provenance into semantic acceptance. */
export default function TtrpgOpenDesignComparison({ patch }: { patch: TtrpgOpenAuthoringDesignPatchV1 }) {
  useSfHelperLocale()

  return <>
    {patch.situationTemplates?.map(item => <section key={item.templateKey}>
      <h6>{item.title}</h6><p><SfProjectMessage id="/source_778b0fd74dc086ebd40169fc" params={{p0: (item.driverGoal)}} /></p>
      <p><SfProjectMessage id="/source_c06f397b878904f32c8670e4" params={{p0: (item.interventionPoints.map(point => point.affordanceHint).join('；') || getSfHelperCopy().text("/source_0ba9585c89b857063274a9c6"))}} /></p>
      <p><SfProjectMessage id="/source_a8ee2a251cc7fc4911fb4f8c" params={{p0: (item.noInterventionOutcome.afterWorldTurns), p1: (item.noInterventionOutcome.description)}} /></p>
      <p><SfProjectMessage id="/source_6bd34b934c72963e042aed9e" params={{p0: (item.obstacles.length), p1: (item.consequences.length), p2: (item.evidence.length)}} /></p>
    </section>)}
    {patch.openingSituationKeys && <p><SfProjectMessage id="/source_eb61300cfd659ded01a9c86d" params={{p0: (patch.openingSituationKeys.join('、') || getSfHelperCopy().text("/source_0ba9585c89b857063274a9c6"))}} /></p>}
    {patch.pressure && <section><h6><SfProjectMessage id="/source_d818fc5bb4a507c45e8ed9ab" /></h6>
      {patch.pressure.clocks.map(item => <p key={item.clockKey}><SfProjectMessage id="/source_ce5d8c6ca612ce15475e771b" params={{p0: (item.title), p1: (item.maximum), p2: (item.autoAdvance.onFailedCheck), p3: (item.autoAdvance.onIdleWorldTurns)}} /></p>)}
      {patch.pressure.fronts.map(item => <p key={item.frontKey}><SfProjectMessage id="/source_a0f2994cbd0a6777b34e4172" params={{p0: (item.title), p1: (item.escalationStages.length), p2: (item.telegraph.length)}} /></p>)}
      {!patch.pressure.clocks.length && !patch.pressure.fronts.length && <p><SfProjectMessage id="/source_d3c82ea4f3d52b6525caf720" /></p>}
    </section>}
    {patch.effectPlanTemplates?.map(item => <p key={item.planKey}><SfProjectMessage id="/source_7c18071790c16e1e4a4626d1" params={{p0: (item.planKey), p1: (item.reason), p2: (item.effects.length), p3: (item.alternatives.length)}} /></p>)}
    {patch.dynamicEntityTemplates?.map(item => <p key={item.templateKey}><SfProjectMessage id="/source_4ecc560f4f1378895cc07373" params={{p0: (item.templateKey), p1: (item.description), p2: (item.maximumInstances)}} /></p>)}
    {patch.factProposals && <p><SfProjectMessage id="/source_f7dfac5b6f8f02e05d12d305" params={{p0: (patch.factProposals.length)}} /></p>}
    <details><summary><SfProjectMessage id="/source_268524b92ed82c2687ac64ac" /></summary><pre className="ttrpg-design-json">{JSON.stringify(patch, null, 2)}</pre></details>
  </>
}
