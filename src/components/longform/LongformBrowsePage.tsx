import { getLongformNavigation } from '../../i18n/longform-navigation'
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { lazy, Suspense } from 'react'
import type { SidebarModule } from '../layout/sidebar-tree'
import { type LongformMode, type LongformSection } from './navigation'

const SettingsPage = lazy(() => import('../settings/SettingsPage'))
const UsageStatsPage = lazy(() => import('../settings/UsageStatsPage'))


export default function LongformBrowsePage({ section, mode, module, onModule, onRequireWork }: {
  section: LongformSection; mode: LongformMode; module: SidebarModule;
  onModule: (module: SidebarModule) => void; onRequireWork: () => void;
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const STEP_DESCRIPTIONS: Record<string, string> = {
    "info": sfProjectCopy.text("/source_b72a2a63c282571312d92ed6"),
    "inspiration": sfProjectCopy.text("/source_f6ddd49ba27d8a4a748595ed"),
    "world-rules": sfProjectCopy.text("/source_3708dad03a3d6c1bbc821707"),
    "story-design": sfProjectCopy.text("/source_5608774d6aa46644910d9488"),
    "characters": sfProjectCopy.text("/source_da20d79b122797a49b52238f"),
    "relations": sfProjectCopy.text("/source_7175e297e5eff35a595c53a1"),
    "outline": sfProjectCopy.text("/source_8d3c4bcbd89dd10eb336ee86"),
    "detailed-outline": sfProjectCopy.text("/source_bceeec851be659982842cb4d"),
    "chapters-list": sfProjectCopy.text("/source_2e2344c34f01375e9b1a80b2"),
    "editor": sfProjectCopy.text("/source_bc4a3d9dfd7ebcec4f4007b3"),
    "story-arc": sfProjectCopy.text("/source_a16d019e31cb6134a44b8f02"),
    "character-driven-plot": sfProjectCopy.text("/source_8494027ef7a82d1aa619e960"),
    "foreshadow": sfProjectCopy.text("/source_32360eff3083dda93226f737"),
    "fact-library": sfProjectCopy.text("/source_bac8e31ddc91277fceb406c4"),
    "state-table": sfProjectCopy.text("/source_a3057423acea5c1a142ba72e"),
    "story-timeline": sfProjectCopy.text("/source_99beeb30a040b86897ef0615"),
    "locations": sfProjectCopy.text("/source_ce3dddd077441bea2cc84298"),
    "cultivation-progress": sfProjectCopy.text("/source_735fa7cc05bbeabbde313446"),
    "scene-verify": sfProjectCopy.text("/source_fe9a404d2c3e526f375fbb66"),
    "style-learning": sfProjectCopy.text("/source_1651efffada232ae25f9c077"),
    "rag-library": sfProjectCopy.text("/source_9a35c98b7b51480ddfee00ee"),
    "prompts": sfProjectCopy.text("/source_2647a7808513c4229f9bad12"),
    "global-replace": sfProjectCopy.text("/source_30fd1a72750b8b1aec82a266"),
  }

  const { steps } = getLongformNavigation()
  const current = steps.find(step => step.modules.some(([id]) => id === module))
  const leaf = current?.modules.find(([id]) => id === module)?.[1]
  const tabs = section === 'versions'
    ? [['version-history', sfProjectCopy.text("/source_bb58d709f19dedbfee7df2da")], ['export', sfProjectCopy.text("/source_e5627a760b0f1da180375ba2")]] as const
    : section === 'settings' ? [['settings', sfProjectCopy.text("/source_6f0841bfad97cb0b2b72b8ba")], ['usage-stats', sfProjectCopy.text("/source_baa3fd6cfa2e66de2206a6d0")]] as const : []
  let heading = leaf ?? sfProjectCopy.text("/source_6fc083f1719ce288d8ef615e")
  let description = STEP_DESCRIPTIONS[current?.modules[0][0] ?? 'info']
  let empty = sfProjectCopy.text("/source_a1021995e4b24c789a023688")
  let action = sfProjectCopy.text("/source_ba50ba8e6057a55a22a5e2c8", {p0: (heading)})
  if (section === 'workbench' && mode === 'nodes') {
    heading = sfProjectCopy.text("/source_e8f2182c37586a27802ea44b"); description = sfProjectCopy.text("/source_bf33bc9d2efe4acbb44b6ac1")
    empty = sfProjectCopy.text("/source_83a3f24271cd4247d87821cb"); action = sfProjectCopy.text("/source_448a936c43f1099b78b788d2")
  } else if (section === 'workbench' && mode === 'agent') {
    heading = sfProjectCopy.text("/source_0dbe21a0ac82ac138d3f93ff"); description = sfProjectCopy.text("/source_9bcfe1730c5657b228a9eb9d")
    empty = sfProjectCopy.text("/source_da131b1ceeaf5930bbb15443"); action = sfProjectCopy.text("/source_3450e4d2126abe235af7702a")
  } else if (section === 'versions') {
    heading = module === 'export' ? sfProjectCopy.text("/source_e5627a760b0f1da180375ba2") : sfProjectCopy.text("/source_bb58d709f19dedbfee7df2da")
    description = sfProjectCopy.text("/source_75ec8a291203651e54559af3")
    empty = sfProjectCopy.text("/source_21f3f87d8558d79482ed1b0c"); action = module === 'export' ? sfProjectCopy.text("/source_b0f3182bf2b325cd496b2a19") : sfProjectCopy.text("/source_371370bc366a26e156b1430b")
  } else if (section === 'derive') {
    heading = sfProjectCopy.text("/source_920719b1e92d403488eb68cb"); description = sfProjectCopy.text("/source_5c5569ccf5c5a5b07538ac7e")
    empty = sfProjectCopy.text("/source_d3905e10b3ee0f5eded18516"); action = sfProjectCopy.text("/source_a073a9f74815aa6cc8385eea")
  } else if (section === 'import') {
    heading = sfProjectCopy.text("/source_7b6e9c534654f0e0728fc6d8"); description = sfProjectCopy.text("/source_eba21ee5466845c014bb16dd")
    empty = sfProjectCopy.text("/source_32b461a4bced12256b916b0c"); action = sfProjectCopy.text("/source_8f688bccb0820cf9365f44ef")
  } else if (section === 'community') {
    heading = sfProjectCopy.text("/source_ee82eca57a98435ceef60e8d"); description = sfProjectCopy.text("/source_5c3ee785b8286b29d2298d6d")
    empty = sfProjectCopy.text("/source_858bf3a9f4adc55e711649a3"); action = sfProjectCopy.text("/source_4918452f3d7c58b3642b2bb8")
  }
  return <>
    {tabs.length > 0 && <nav className="lf-subtabs" aria-label={section === 'versions' ? sfProjectCopy2.text("/source_51b1e19fed424461901480af") : sfProjectCopy2.text("/source_6f0841bfad97cb0b2b72b8ba")}>{tabs.map(([id, label]) => <button key={id} aria-current={module === id ? 'page' : undefined} onClick={() => onModule(id)}>{label}</button>)}</nav>}
    {section === 'settings' ? <>
      <section className="lf-paper"><p><SfProjectMessage id="/source_5cf214775e1fdcbb03bdd006" /></p><button className="lf-action" onClick={onRequireWork}>{module === 'usage-stats' ? <SfProjectMessage2 id="/source_c33175ddbb9589dd1905903d" /> : <SfProjectMessage2 id="/source_7a2afb6aa5dd1d4f67aeca34" />}</button></section>
      <Suspense fallback={<p role="status"><SfProjectMessage id="/source_84fb9740df91c5c825ccc0a2" /></p>}>{module === 'usage-stats' ? <UsageStatsPage/> : <SettingsPage/>}</Suspense>
    </> : <section className="lf-paper" aria-label={sfProjectCopy.text("/source_97044eb826d1e896df77137b")}>
      <h3>{heading}</h3><p>{description}</p>
      <div className="my-6 rounded-2xl border border-dashed border-border p-6"><p>{empty}</p></div>
      <button className="lf-action lf-action-primary" onClick={onRequireWork}>{action}</button>
    </section>}
  </>
}
