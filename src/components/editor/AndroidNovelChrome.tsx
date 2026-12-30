import { editorUiTextV1 } from '../../i18n/editor-ui'
import { Link } from 'react-router'
import { useProductNavigation } from '../navigation/product-navigation'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { BookOpen, Home, Menu, PenLine, X } from 'lucide-react'
import { useTranslation } from '../../i18n'

export function useNovelLabels() {
  const { lang } = useTranslation()
  return {
    menu: editorUiTextV1(lang, 'androidNovelMenu'),
    close: editorUiTextV1(lang, 'androidNovelClose'),
    write: editorUiTextV1(lang, 'androidNovelWrite'),
    steps: editorUiTextV1(lang, 'androidNovelSteps'),
    manage: editorUiTextV1(lang, 'androidNovelManage'),
    resume: editorUiTextV1(lang, 'androidNovelResume'),
    find: editorUiTextV1(lang, 'androidNovelFind'),
    empty: editorUiTextV1(lang, 'androidNovelEmpty'),
    tools: editorUiTextV1(lang, 'androidNovelTools'),
    ai: editorUiTextV1(lang, 'androidNovelAi'),
    local: editorUiTextV1(lang, 'androidNovelLocal'),
  }
}

export function NovelMenuButton() {
  const labels = useNovelLabels()
  return <button type="button" aria-haspopup="dialog" aria-label={labels.menu}
    onClick={e => {
      const drawer = e.currentTarget.closest('[data-android-novel]')?.querySelector<HTMLDialogElement>('.an-navigation')
      if (!drawer || drawer.open) return
      drawer.showModal()
      drawer.scrollTop = 0
    }}><Menu size={21} /></button>
}

interface Props {
  title: string
  current: string
  onWrite?: () => void
  onHome: () => void
  homeLabel: string
  shelfLabel: string
  onShelf: () => void
  shortcuts?: ReactNode
  trail?: ReactNode
  steps: ReactNode
  management: ReactNode
}

// Keep the manuscript mounted. Native dialogs trap focus, including with
// a physical keyboard, and prevent touches reaching the page underneath.
export function AndroidNovelChrome({ title, current, onWrite, onHome, homeLabel, shelfLabel, onShelf, shortcuts, trail, steps, management }: Props) {
  const labels = useNovelLabels()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const root = ref.current?.closest('[data-android-novel]')
    if (!root) return
    // Different steps share the scroll container. Don't land midway through
    // the next form after the author confirms the previous one at its foot.
    for (const el of root.querySelectorAll<HTMLElement>('.lf-content, .workspace-module-body')) {
      el.scrollTop = 0
      el.scrollLeft = 0
    }
    const rail = root.querySelector<HTMLElement>('.an-route')
    const item = rail?.querySelector<HTMLElement>('[aria-current]')
    if (rail && item) rail.scrollLeft = item.offsetLeft - (rail.clientWidth - item.offsetWidth) / 2
  }, [current])
  useEffect(() => {
    const back = (event: Event) => {
      const root = ref.current?.closest('[data-android-novel]')
      if (!root?.querySelector('.an-manuscript[data-panel="write"]') ||
        document.querySelector('[aria-modal="true"], dialog[open], .agent-workspace-side')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      onShelf()
    }
    window.addEventListener('storyforge-novel-back', back)
    return () => window.removeEventListener('storyforge-novel-back', back)
  }, [onShelf])
  return <>
    <div className="an-workstrip">
      <NovelMenuButton />
      <div><small className="lf-current" title={title}>{title}</small><strong>{current}</strong></div>
      {onWrite && <button type="button" className="an-go-write" onClick={onWrite}><PenLine size={16}/>{labels.write}</button>}
    </div>
    {trail && <nav className="an-route" aria-label={labels.steps}>{trail}</nav>}
    <dialog ref={ref} aria-label={labels.menu} className="an-navigation"
      onClick={e => {
        if (e.target instanceof Element && e.target.closest('button')) ref.current?.close()
        if (e.target === e.currentTarget && e.clientX > e.currentTarget.getBoundingClientRect().right) ref.current?.close()
      }}>
      <header><strong>{labels.menu}</strong><button type="button" aria-label={labels.close}><X size={20}/></button></header>
      <nav>
        <div className="an-destinations">
          <button type="button" onClick={onShelf}><BookOpen size={18}/>{shelfLabel}</button>
          <button type="button" onClick={onHome}><Home size={18}/>{homeLabel}</button>
        </div>
        {shortcuts && <div className="an-shortcuts">{shortcuts}</div>}
        <h3>{labels.steps}</h3>
        {steps}
        <h3>{labels.manage}</h3>
        {management}
      </nav>
    </dialog>
  </>
}

export function AndroidShelfBar({ product, title, sections, go }: {
  product: 'long' | 'short'
  title: string
  sections: ReactNode
  go?: (path: string) => void
}) {
  const { navigation, t } = useProductNavigation()
  const labels = useNovelLabels()
  const links = navigation.map(item => <Link key={item.id} to={item.path}
    aria-current={item.id === product ? 'page' : undefined}
    aria-label={item.label}
    onClick={go && (event => { event.preventDefault(); go(item.path) })}>
    {item.id === 'home' ? <Home size={20} /> : item.label}
  </Link>)
  const primary = (i: number) => ['home', 'short', 'long'].includes(navigation[i].id)
  return <div className="an-shelfbar">
    <nav aria-label={t('nav.productNavigation')}>{links.filter((_, i) => primary(i))}</nav>
    <NovelMenuButton />
    <dialog className="an-navigation" aria-label={labels.menu} onClick={event => {
      if ((event.target instanceof Element && event.target.closest('button,a')) ||
        event.clientX > event.currentTarget.getBoundingClientRect().right) event.currentTarget.close()
    }}>
      <header><strong>{title}</strong><button type="button" aria-label={labels.close}><X size={20}/></button></header>
      <nav>{sections}<details><summary>{t('nav.productNavigation')}</summary>
        {links.filter((_, i) => !primary(i))}</details></nav>
    </dialog>
  </div>
}
