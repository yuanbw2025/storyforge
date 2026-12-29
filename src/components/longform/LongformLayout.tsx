import { AndroidNovelChrome, AndroidShelfBar } from '../editor/AndroidNovelChrome'
import { androidBuild, useNovelViewport, useNovelBack } from '../editor/AndroidManuscript'
import { getLongformNavigation } from '../../i18n/longform-navigation'
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { canonicalAuthoringFeatureModule } from '../../lib/workspace/feature-entry-registry'
import BrandIcon from '../shared/BrandIcon'
import { Link } from 'react-router'
import { useState, type ReactNode } from 'react'
import { BookOpen } from 'lucide-react'
import { type LongformSection, type LongformMode } from './navigation'
import type { SidebarModule } from '../layout/sidebar-tree'
import { useProductNavigation } from '../navigation/product-navigation'
import { evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import './longform.css'

export default function LongformLayout({ children, title, section, mode = 'steps', module = 'info', hiddenModules, onSection, onMode, onModule, onHome, onNavigate }: {
  children: ReactNode; title?: string; section: LongformSection; mode?: LongformMode; module?: SidebarModule;
  hiddenModules?: Set<SidebarModule>; onSection: (section: LongformSection) => void;
  onMode?: (mode: LongformMode) => void; onModule?: (module: SidebarModule) => void; onHome: () => void; onNavigate?: (path: string) => void;
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { navigation: productNavigation, t: navigationText } = useProductNavigation()
  const [navigationOpen, setNavigationOpen] = useState(false)
  const [stepsOpen, setStepsOpen] = useState(false)
  const nodeEntry = evaluateCurrentProductEntryV1('authoring.nodes')
  useNovelViewport()
  useNovelBack(navigationOpen || stepsOpen, () => { setNavigationOpen(false); setStepsOpen(false) })
  const selectSection = (next: LongformSection) => { setNavigationOpen(false); setStepsOpen(false); onSection(next) }
  const selectModule = (next: SidebarModule) => { setStepsOpen(false); onModule?.(next) }
  const { sections, steps } = getLongformNavigation()
  const current = steps.find(step => step.modules.some(([id]) => id === canonicalAuthoringFeatureModule(module)))
  const modes = <nav className="lf-modes" aria-label={sfProjectCopy.text("/source_32e442f97a3a65dad32c2784")}>{([['steps', sfProjectCopy.text("/source_71279214a302006b6b43006e")], ['nodes', sfProjectCopy.text("/source_e8f2182c37586a27802ea44b")], ['agent', sfProjectCopy.text('/source_11b39c93777e8f1f3983bdba')]] as const).filter(([id]) => id !== 'nodes' || nodeEntry.visible).map(([id, label]) => <button key={id} aria-current={id === mode ? 'page' : undefined} onClick={() => onMode?.(id)}>{label}</button>)}</nav>
  const sectionText = sections.find(([id]) => id === section)?.[1] ?? ''
  const writing = section === 'workbench' && mode === 'steps'
  const moduleText = current?.modules.find(([id]) => id === module)?.[1] ?? current?.label
  return <div data-longform-layout="true" data-android-novel={androidBuild ? 'long' : undefined} className={`longform-app ${navigationOpen ? 'lf-navigation-open' : ''} ${stepsOpen ? 'lf-step-menu-open' : ''}`}>
    <header className="lf-top"><button className="lf-brand" aria-label={navigationText('nav.returnHome')} onClick={onHome}><BrandIcon/><span><strong>StoryForge</strong><small>{navigationText('nav.brandTagline')}</small></span></button><nav aria-label={navigationText('nav.productNavigation')}>{productNavigation.map(item => <Link key={item.id} to={item.path} aria-current={item.id === 'long' ? 'page' : undefined} onClick={event => {
      if (item.id === 'home') { event.preventDefault(); onHome() }
      else if (item.id === 'long') { event.preventDefault(); selectSection('library') }
      else if (onNavigate) { event.preventDefault(); onNavigate(item.path) }
    }}>{item.label}</Link>)}</nav></header>
    <aside className="lf-sidebar"><small><SfProjectMessage id="/source_9d444e43d05c36f2ce623993" /></small><h1><SfProjectMessage id="/source_e1124ae68018a85ab6f41004" /></h1><p><SfProjectMessage id="/source_98540cbb8420da38f1afff50" /></p>{!androidBuild && title && <button className="lf-current" title={title} onClick={() => selectSection('library')}><BookOpen/><span>{title}</span></button>}<nav aria-label={sfProjectCopy.text("/source_cc3ad9cdc8b958ea5fff8c3f")}>{sections.map(([id, label]) => <button key={id} aria-current={id === section ? 'page' : undefined} onClick={() => selectSection(id)}>{label}</button>)}</nav></aside>
    <section className="lf-main">
      {androidBuild && !title && section === 'library' && <AndroidShelfBar product="long" title={sectionText}
        sections={sections.map(([id, label]) => <button key={id} aria-current={id === section ? 'page' : undefined}
          onClick={() => selectSection(id)}>{label}</button>)} />}
      {androidBuild && title && <AndroidNovelChrome title={title}
        homeLabel={navigationText('nav.returnHome')} onHome={onHome}
        shelfLabel={sections.find(([id]) => id === 'library')![1]} onShelf={() => selectSection('library')}
        current={writing && moduleText ? moduleText : sectionText}
        onWrite={() => selectModule('chapters-list')}
        shortcuts={<>
          {(['outline','characters','story-design'] as const).map(id => <button type="button" key={id}
            onClick={() => selectModule(id)}>{steps.find(step => step.modules[0][0] === id)?.label}</button>)}
          {(['versions','import','settings'] as const).map(id => <button type="button" key={id}
            onClick={() => selectSection(id)}>{sections.find(([sectionId]) => sectionId === id)?.[1]}</button>)}
        </>}
        steps={<>
          <button className="an-primary" onClick={() => selectModule('chapters-list')} aria-current={writing && module === 'chapters-list' ? 'page' : undefined}>
            {steps.find(step => step.modules[0][0] === 'chapters-list')?.label}
          </button>
          {steps.map(step => {
            const visible = step.modules.filter(([id]) => !hiddenModules?.has(id))
            if (!visible.length || visible[0][0] === 'chapters-list') return null
            const selected = writing && step === current
            return visible.length === 1
              ? <button key={visible[0][0]} aria-current={selected ? 'page' : undefined} onClick={() => selectModule(visible[0][0])}>{step.label}</button>
              : <details key={visible[0][0]} open={selected}><summary>{step.label}</summary>
                {visible.map(([id, label]) => <button key={id} aria-current={writing && module === id ? 'page' : undefined}
                  onClick={() => selectModule(id)}>{label}</button>)}
              </details>
          })}
        </>}
        management={<>{modes}{sections.filter(([id]) => id !== 'library' && id !== 'workbench').map(([id,label]) =>
          <button key={id} aria-current={id === section ? 'page' : undefined} onClick={() => selectSection(id)}>{label}</button>)}</>} />}
      <header className="lf-heading"><small><SfProjectMessage id="/source_a9af1d578c8078298b97fda2" params={{p0: (sections.find(([id]) => id === section)?.[1])}} /></small><h2>{sections.find(([id]) => id === section)?.[1]}</h2>{section === 'workbench' && modes}<div className="lf-mobile-controls"><button type="button" aria-expanded={navigationOpen} onClick={() => { setNavigationOpen(value => !value); setStepsOpen(false) }}><SfProjectMessage id="/source_382c5de8e4ba5f3467dd3bb4" /></button>{section === 'workbench' && mode === 'steps' && <button type="button" aria-expanded={stepsOpen} onClick={() => { setStepsOpen(value => !value); setNavigationOpen(false) }}><SfProjectMessage id="/source_7c770f017861ce2def1e43a0" /></button>}</div></header>
      <div className={`lf-body ${section === 'workbench' && mode === 'steps' ? 'lf-with-steps' : ''}`}>
        {section === 'workbench' && mode === 'steps' && <nav className="lf-steps" aria-label={sfProjectCopy.text("/source_df6ddd55423e94e780193358")}>{[false, true].map(aux => <section key={String(aux)}><h3>{aux ? <SfProjectMessage2 id="/source_27c372020e127ad14447fbdd" /> : <SfProjectMessage2 id="/source_0d876807cb91ff058857f66a" />}</h3>{steps.filter(step => !!step.auxiliary === aux).map(step => <div key={step.modules[0][0]}><button aria-current={step === current ? 'page' : undefined} onClick={() => selectModule(step.modules[0][0])}>{step.label}</button>{step === current && step.modules.length > 1 && <nav aria-label={sfProjectCopy2.text("/source_04663cdc6167b5b86d7a3fe2", {p0: (`${(step.label)}`)})}>{step.modules.filter(([id]) => !hiddenModules?.has(id)).map(([id, label]) => <button key={id} aria-current={id === module ? 'page' : undefined} onClick={() => selectModule(id)}>{label}</button>)}</nav>}</div>)}</section>)}</nav>}
        <div className="lf-content">{children}</div>
      </div>
    </section>
  </div>
}
