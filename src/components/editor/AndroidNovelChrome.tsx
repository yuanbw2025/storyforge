import { Link } from 'react-router'
import { useProductNavigation } from '../navigation/product-navigation'
import { useEffect, useRef, type ReactNode } from 'react'
import { BookOpen, Home, Menu, PenLine, X } from 'lucide-react'
import { useTranslation } from '../../i18n'

const copy = {
  'zh-CN': ['工作台导航', '关闭', '正文', '写作步骤', '作品管理', '继续写作', '查找章节', '没有匹配的章节', '工具与格式', 'AI 写作'],
  en: ['Workspace', 'Close', 'Write', 'Writing', 'Manage work', 'Resume', 'Find chapters', 'No matching chapters', 'Tools and formatting', 'AI writing'],
  fr: ['Navigation', 'Fermer', 'Écrire', 'Rédaction', 'Gérer', 'Reprendre', 'Chercher un chapitre', 'Aucun chapitre', 'Outils et formatage', 'Écriture IA'],
  de: ['Navigation', 'Schließen', 'Text', 'Schreiben', 'Verwalten', 'Weiter', 'Kapitel suchen', 'Keine Treffer', 'Werkzeuge und Formatierung', 'KI-Schreiben'],
  es: ['Navegación', 'Cerrar', 'Texto', 'Escritura', 'Gestionar', 'Retomar', 'Buscar capítulos', 'Sin coincidencias', 'Herramientas y formato', 'Escritura con IA'],
  it: ['Navigazione', 'Chiudi', 'Testo', 'Scrittura', 'Gestione', 'Riprendi', 'Cerca capitoli', 'Nessun capitolo', 'Strumenti e formato', 'Scrittura IA'],
}
export function useNovelLabels() {
  const labels = copy[useTranslation().lang] ?? copy.en
  const [menu, close, write, steps, manage, resume, find, empty, tools, ai] = labels
  return { menu, close, write, steps, manage, resume, find, empty, tools, ai }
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
  steps: ReactNode
  management: ReactNode
}

// Keep the manuscript mounted. Native dialogs trap focus, including with
// a physical keyboard, and prevent touches reaching the page underneath.
export function AndroidNovelChrome({ title, current, onWrite, onHome, homeLabel, shelfLabel, onShelf, steps, management }: Props) {
  const labels = useNovelLabels()
  const ref = useRef<HTMLDialogElement>(null)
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
      <div><small>{title}</small><strong>{current}</strong></div>
      {onWrite && <button type="button" className="an-go-write" onClick={onWrite}><PenLine size={16}/>{labels.write}</button>}
    </div>
    <dialog ref={ref} aria-label={labels.menu} className="an-navigation"
      onClick={e => {
        if (e.target instanceof Element && e.target.closest('button')) ref.current?.close()
        if (e.target === e.currentTarget && e.clientX > e.currentTarget.getBoundingClientRect().right) ref.current?.close()
      }}>
      <header><strong>{title}</strong><button type="button" aria-label={labels.close}><X size={20}/></button></header>
      <nav>
        <div className="an-destinations">
          <button type="button" onClick={onShelf}><BookOpen size={18}/>{shelfLabel}</button>
          <button type="button" onClick={onHome}><Home size={18}/>{homeLabel}</button>
        </div>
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
