import { editorUiTextV1 } from '../../i18n/editor-ui'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Loader2, Menu, Save, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useTranslation } from '../../i18n'

export const androidBuild = import.meta.env.MODE === 'android'
type Pane = 'navigation' | 'chapters' | 'ai' | 'tools'
type Slot = 'ai' | 'tools' | 'save'
interface Slots {
  ai: HTMLDivElement | null
  tools: HTMLDivElement | null
  save: HTMLDivElement | null
  reveal: () => void
}
const Drawer = createContext<Slots | null>(null)

// Keep editors and form controls mounted when opening a panel. Outside this
// Android workspace the original elements remain in their original parents.
export function ChapterSlot({ place, children, inline }: { place: Slot; inline?: boolean; children: ReactNode }) {
  const slots = useContext(Drawer)
  if (!slots || inline) return place === 'save' ? null : <>{children}</>
  return slots[place] ? createPortal(children, slots[place]) : null
}

export function useShowManuscriptResult(visible: boolean) {
  const reveal = useContext(Drawer)?.reveal
  useEffect(() => { if (visible) reveal?.() }, [visible, reveal])
}

export function CompactSave({ words, saved, saving, error, disabled, onSave }: {
  words: number; saved: boolean; saving: boolean; error: string; disabled: boolean; onSave: () => void
}) {
  const { lang } = useTranslation()
  const text = editorUiTextV1(lang, saving ? 'ChapterEditorHeader_917b1c1f' : error ? 'ChapterEditorHeader_6309a3bb'
    : saved ? 'ChapterEditor_1bd91a7d' : 'ChapterEditorHeader_a3030bf8')
  const Icon = saving ? Loader2 : saved && !error ? Check : Save
  return <>
    <span className="an-words">{editorUiTextV1(lang, 'editorCharacterCount', { count: words })}</span>
    <button type="button" className="an-save" aria-label={text} title={error || text}
      data-state={error ? 'error' : saved ? 'saved' : 'dirty'} disabled={saving || disabled} onClick={onSave}>
      <Icon size={17} /><span>{text}</span>
    </button>
    {error && <div className="an-save-error" role="alert">{error}</div>}
  </>
}

interface ManuscriptProps {
  title: string
  scope: string
  directory: ReactNode
  tools: ReactNode
  assist?: ReactNode
  shortTask?: ReactNode
  children: ReactNode
}

export function AndroidManuscript({ title, scope, directory, tools, assist, shortTask, children }: ManuscriptProps) {
  const zh = useTranslation().lang.startsWith('zh')
  const [pane, setPane] = useState<Pane | null>(null)
  const [ai, setAi] = useState<HTMLDivElement | null>(null)
  const [extras, setExtras] = useState<HTMLDivElement | null>(null)
  const [save, setSave] = useState<HTMLDivElement | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const directoryRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (pane === 'chapters') directoryRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [pane])
  useNovelBack(Boolean(pane), () => setPane(null))
  const slots = useMemo<Slots>(() => ({ ai, tools: extras, save, reveal: () => {
    setPane(null)
    if (body.current) body.current.scrollTop = 0
  } }), [ai, extras, save])
  const toggle = (next: Pane) => setPane(old => old === next ? null : next)
  useLayoutEffect(() => {
    setPane(null)
    const el = body.current
    if (!el) return
    const target = scrollPositions.get(scope) ?? 0
    const restore = () => {
      el.scrollTop = target
      if (el.scrollHeight >= target + el.clientHeight) observer?.disconnect()
    }
    const observer = target && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(restore) : null
    // The loading placeholder is replaced by the editor after the store resolves.
    const content = el.querySelector('.an-document')
    if (content) observer?.observe(content)
    const frame = requestAnimationFrame(restore)
    const timer = setTimeout(() => observer?.disconnect(), 1200)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      observer?.disconnect()
      scrollPositions.set(scope, el.scrollTop)
      if (scrollPositions.size > 80) scrollPositions.delete(scrollPositions.keys().next().value!)
    }
  }, [scope])
  useEffect(() => {
    function close(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') setPane('tools')
      if (event.key === 'Escape' && !event.defaultPrevented) setPane(null)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])
  return <Drawer.Provider value={slots}>
    <div className="an-manuscript" data-panel={pane ?? 'write'}>
      <div className="an-bar">
        <button type="button" aria-label={zh ? '工作台导航' : 'Workspace navigation'} aria-expanded={pane === 'navigation'}
          onClick={() => toggle('navigation')}>{pane === 'navigation' ? <X /> : <Menu />}</button>
        <button type="button" className="an-title" aria-expanded={pane === 'chapters'} title={title} onClick={() => toggle('chapters')}>
          <span>{title}</span><ChevronDown size={16} />
        </button>
        <div className="an-status" ref={setSave} />
        <button type="button" className="an-ai" aria-expanded={pane === 'ai'} onClick={() => toggle('ai')}
          aria-label={zh ? 'AI 写作' : 'AI writing'}><Sparkles size={17} />AI</button>
        {assist}
        <button type="button" aria-label={zh ? '章节工具与格式' : 'Chapter tools and formatting'} aria-expanded={pane === 'tools'}
          onClick={() => toggle('tools')}><SlidersHorizontal size={19} /></button>
      </div>
      <section hidden={pane !== 'chapters'} ref={directoryRef} className="an-directory" onClick={event => {
        if ((event.target as Element).closest('[aria-current="page"]')) setPane(null)
      }}>{directory}</section>
      <section hidden={pane !== 'ai'} className="an-drawer">
        {shortTask}
        <div ref={setAi} />
      </section>
      <section hidden={pane !== 'tools'} className="an-drawer">
        <div ref={setExtras} />
        {tools}
      </section>
      <div className="an-scroll" ref={body}><div className="an-document">{children}</div></div>
    </div>
  </Drawer.Provider>
}

// Only UI coordinates and node IDs, never manuscript content.
const scrollPositions = new Map<string, number>()
const selections = new Map<string, number>()
export function lastChapter(owner: string) {
  return selections.get(owner)
}
export function rememberChapter(owner: string, id: number) {
  selections.set(owner, id)
  if (selections.size > 80) selections.delete(selections.keys().next().value!)
}

export function useNovelBack(enabled: boolean, onBack: () => void) {
  useEffect(() => {
    if (!androidBuild || !enabled) return
    function back(event: Event) {
      if (document.querySelector('[aria-modal="true"], dialog[open]')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      onBack()
    }
    window.addEventListener('storyforge-novel-back', back)
    return () => window.removeEventListener('storyforge-novel-back', back)
  }, [enabled, onBack])
}

// Android WebViews can either resize the page or just shrink the visual viewport.
// Follow the visible area, preserving native selection and IME composition.
export function useNovelViewport() {
  useLayoutEffect(() => {
    if (!androidBuild) return
    const root = document.querySelector<HTMLElement>('[data-android-novel]')
    if (!root) return
    const viewport = window.visualViewport
    let frame = 0
    const adjust = () => {
      if (viewport && viewport.scale !== 1) return
      const height = Math.min(innerHeight, viewport?.height ?? innerHeight)
      root.style.setProperty('--an-height', height + 'px')
      const active = document.activeElement
      if (!(active instanceof HTMLElement) || !root.contains(active)) return
      if (active.isContentEditable) {
        const scroller = active.closest('.an-scroll')
        const selection = window.getSelection()
        if (!scroller || !selection?.rangeCount || !selection.isCollapsed || !active.contains(selection.anchorNode)) return
        const caret = selection.getRangeAt(0).getBoundingClientRect()
        if (!caret.height) return
        const bounds = scroller.getBoundingClientRect()
        const bottom = Math.min(height, bounds.bottom) - 20
        if (caret.bottom > bottom) scroller.scrollTop += caret.bottom - bottom
        else if (caret.top < bounds.top + 8) scroller.scrollTop -= bounds.top + 8 - caret.top
      } else if (active.matches('input, textarea, select')) {
        const bounds = active.getBoundingClientRect()
        if (bounds.bottom > height || bounds.top < 0) active.scrollIntoView({ block: 'nearest' })
      }
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(adjust)
    }
    adjust()
    viewport?.addEventListener('resize', schedule)
    window.addEventListener('resize', schedule)
    root.addEventListener('focusin', schedule)
    root.addEventListener('input', schedule)
    document.addEventListener('selectionchange', schedule)
    return () => {
      cancelAnimationFrame(frame)
      viewport?.removeEventListener('resize', schedule)
      window.removeEventListener('resize', schedule)
      root.removeEventListener('focusin', schedule)
      root.removeEventListener('input', schedule)
      document.removeEventListener('selectionchange', schedule)
    }
  }, [])
}
