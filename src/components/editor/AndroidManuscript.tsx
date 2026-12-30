import { displayAuthorLength } from '../../i18n/author-length'
import { readingPosition, rememberPosition, type ReadingPosition } from '../../lib/workspace/android-writing-place'
import { useNovelLabels, NovelMenuButton } from './AndroidNovelChrome'
import { useEditorState, type Editor } from '@tiptap/react'
import { redoDepth, undoDepth } from '@codemirror/commands'
import type { LongformMarkdownSessionV1 } from '../../lib/editor/longform-markdown-session'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Loader2, Save, SlidersHorizontal, Sparkles, Undo2, Redo2, TextCursorInput } from 'lucide-react'
import { useTranslation } from '../../i18n'

export const androidBuild = import.meta.env.MODE === 'android'
type Pane = 'chapters' | 'ai' | 'tools'
type Slot = 'ai' | 'tools' | 'save' | 'history'
interface Slots {
  scope: string
  history: HTMLDivElement | null
  ai: HTMLDivElement | null
  tools: HTMLDivElement | null
  save: HTMLDivElement | null
  close: () => void
  reveal: () => void
}
const Drawer = createContext<Slots | null>(null)

// Keep editors and form controls mounted when opening a panel. Outside this
// Android workspace the original elements remain in their original parents.
export function ChapterSlot({ place, children, inline }: { place: Slot; inline?: boolean; children: ReactNode }) {
  const slots = useContext(Drawer)
  if (!slots || inline) return place === 'save' || place === 'history' ? null : <>{children}</>
  return slots[place] ? createPortal(children, slots[place]) : null
}

export function ChapterLengthOptions({ automatic, children }: { automatic: boolean; children: ReactNode }) {
  const slots = useContext(Drawer)
  const { lang } = useTranslation()
  if (!slots || !automatic) return <>{children}</>
  return <details className="an-length">
    <summary>{displayAuthorLength(lang, 'length')} · {displayAuthorLength(lang, 'modeAutomatic')}</summary>
    {children}
  </details>
}

export function AndroidAfterWriting({ state, children }: { state?: string | null; children: ReactNode }) {
  const { lang } = useTranslation()
  const android = useAndroidManuscript()
  const label = state === 'downstream-suggested' ? 'ChapterEditor_546e3ee4'
    : state === 'downstream-skipped' ? 'ChapterEditor_b3148ccd'
    : state === 'downstream-completed' ? 'ChapterEditor_720be4ce' : null
  if (!android || !label) return <>{children}</>
  return <details className="an-after" key={state}>
    <summary>{editorUiTextV1(lang, label)}</summary>
    {children}
  </details>
}

export function useAndroidManuscript() {
  return Boolean(useContext(Drawer))
}

export function RevealManuscript({ active }: { active: boolean }) {
  useShowManuscriptResult(active)
  return null
}

export function useCloseAndroidTools(active: boolean) {
  const close = useContext(Drawer)?.close
  useEffect(() => { if (active) close?.() }, [active, close])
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
  workTitle?: string
  scope: string
  directory: ReactNode
  tools: ReactNode
  assist?: ReactNode
  shortTask?: ReactNode
  children: ReactNode
}

export function AndroidManuscript({ title, workTitle, scope, directory, tools, assist, shortTask, children }: ManuscriptProps) {
  const labels = useNovelLabels()
  const { lang } = useTranslation()
  const [history, setHistory] = useState<HTMLDivElement | null>(null)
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
  const slots = useMemo<Slots>(() => ({ scope, history, ai, tools: extras, save, close: () => setPane(null), reveal: () => {
    setPane(null)
    if (body.current) body.current.scrollTop = 0
  } }), [ai, extras, save, scope, history])
  const toggle = (next: Pane) => setPane(old => old === next ? null : next)
  useLayoutEffect(() => {
    setPane(null)
    const el = body.current
    if (!el) return
    el.scrollTop = 0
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
        <NovelMenuButton />
        <button type="button" className="an-title" aria-expanded={pane === 'chapters'} title={title} onClick={() => toggle('chapters')}>
          <span>{workTitle && <small>{workTitle}</small>}{title}</span><ChevronDown size={16} />
        </button>
        <div className="an-history" ref={setHistory} />
        <div className="an-status" ref={setSave} />
        <button type="button" className="an-ai" aria-expanded={pane === 'ai'} onClick={() => toggle('ai')}
          aria-label={labels.ai}><Sparkles size={17} />{editorUiTextV1(lang, 'androidNovelAiShort')}</button>
        {assist}
        <button type="button" aria-label={labels.tools} aria-expanded={pane === 'tools'}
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

// Blank long-form chapters start in Markdown. Share the existing history and
// save just enough information to resume in the rich editor on the next visit.
export function AndroidMarkdownHistory({ session }: { session: LongformMarkdownSessionV1 }) {
  const { lang } = useTranslation()
  const owner = useContext(Drawer)?.scope
  const view = session.view.view
  const [history, setHistory] = useState({ undo: false, redo: false })
  useLayoutEffect(() => {
    const el = view.dom.closest<HTMLElement>('.an-scroll')
    if (!el) return
    let timer = 0
    let pending: ReadingPosition | undefined
    const store = () => {
      window.clearTimeout(timer)
      if (owner && pending) rememberPosition(owner, pending)
      pending = undefined
    }
    const schedule = () => {
      if (!owner || !el.clientWidth || !view.hasFocus || view.compositionStarted || view.composing) return
      const selection = view.state.selection
      const caret = selection.ranges.length === 1 && selection.main.empty
        ? session.adapter.plainCaretForReopen(selection.main.head) : undefined
      pending = { top: Math.max(0, Math.round(el.scrollTop)), width: el.clientWidth, ...caret, fromMarkdown: true }
      window.clearTimeout(timer)
      timer = window.setTimeout(store, 220)
    }
    const refresh = () => {
      const undo = undoDepth(view.state) > 0
      const redo = redoDepth(view.state) > 0
      setHistory(prev => prev.undo === undo && prev.redo === redo ? prev : { undo, redo })
      schedule()
    }
    refresh()
    const off = session.subscribeSelection(refresh)
    let frame = 0
    const settled = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(refresh)
    }
    view.contentDOM.addEventListener('compositionend', settled)
    view.contentDOM.addEventListener('blur', store)
    el.addEventListener('scroll', schedule, { passive: true })
    document.addEventListener('visibilitychange', store)
    return () => {
      off()
      cancelAnimationFrame(frame)
      store()
      view.contentDOM.removeEventListener('compositionend', settled)
      view.contentDOM.removeEventListener('blur', store)
      el.removeEventListener('scroll', schedule)
      document.removeEventListener('visibilitychange', store)
    }
  }, [owner, session, view])
  const apply = (action: 'undo' | 'redo') => {
    if (view.dom.isConnected && session.view.applyHistory(action)) view.focus()
  }
  const undo = editorUiTextV1(lang, 'RichEditorToolbar_7f96b02b')
  const redo = editorUiTextV1(lang, 'RichEditorToolbar_ee781beb')
  return <ChapterSlot place="history">
    <button type="button" className="an-undo" aria-label={undo} title={undo} disabled={!history.undo}
      onClick={() => apply('undo')}><Undo2 size={18}/></button>
    <button type="button" className="an-redo" aria-label={redo} title={redo} disabled={!history.redo}
      onClick={() => apply('redo')}><Redo2 size={18}/></button>
  </ChapterSlot>
}

// Only offsets are persisted, never document content. A changed document may
// invalidate a caret. In that case restore the reading area, without a selection.
export function AndroidHistory({ editor }: { editor: Editor }) {
  const labels = useNovelLabels()
  const { lang } = useTranslation()
  const owner = useContext(Drawer)?.scope
  const history = useEditorState({ editor, selector: ({ editor }) => ({
    undo: !editor.isDestroyed && editor.can().undo(),
    redo: !editor.isDestroyed && editor.can().redo(),
  }) })
  const [resume, setResume] = useState<number | null>(null)
  useLayoutEffect(() => {
    if (!owner || editor.isDestroyed) return
    const el = editor.view.dom.closest<HTMLElement>('.an-scroll')
    if (!el) return
    const saved = readingPosition(owner)
    let timer = 0
    let touched = false
    let restored = false
    let caret: Pick<ReadingPosition, 'size' | 'cursor'> = {}
    // EditorContent detaches before cleanup. Reading scrollTop at that point
    // would overwrite the last visible offset with the empty container's zero.
    let pending: ReadingPosition | undefined
    const store = () => {
      window.clearTimeout(timer)
      if (pending) rememberPosition(owner, pending)
      pending = undefined
    }
    const schedule = () => {
      if ((!touched && !restored) || !el.isConnected || !el.clientWidth || editor.isDestroyed) return
      pending = { top: Math.max(0, Math.round(el.scrollTop)), width: el.clientWidth, ...caret }
      window.clearTimeout(timer)
      timer = window.setTimeout(store, 220)
    }
    const capture = () => {
      if (editor.isDestroyed || !editor.isFocused || editor.view.composing) return
      touched = true
      setResume(null)
      const { doc, selection } = editor.state
      if (!selection.empty || !selection.$from.parent.inlineContent) {
        caret = {}
        schedule()
        return
      }
      caret = { size: doc.content.size, cursor: selection.from }
      schedule()
    }
    const dom = editor.view.dom
    let afterIme = 0
    const settled = () => {
      cancelAnimationFrame(afterIme)
      afterIme = requestAnimationFrame(capture)
    }
    dom.addEventListener('compositionend', settled)
    const restore = requestAnimationFrame(() => {
      restored = true
      if (!saved || editor.isDestroyed || touched) return
      el.scrollTop = saved.top
      if (saved.cursor != null && saved.size === editor.state.doc.content.size
        && editor.state.doc.resolve(saved.cursor).parent.inlineContent) {
        caret = { size: saved.size, cursor: saved.cursor }
        setResume(saved.cursor)
        if (saved.fromMarkdown || Math.abs(saved.width - el.clientWidth) > 12) {
          const rect = editor.view.coordsAtPos(saved.cursor)
          el.scrollTop += rect.top - el.getBoundingClientRect().top - el.clientHeight * 0.35
        }
      }
    })
    el.addEventListener('scroll', schedule, { passive: true })
    editor.on('selectionUpdate', capture).on('update', capture).on('focus', capture).on('blur', store)
    document.addEventListener('visibilitychange', store)
    return () => {
      cancelAnimationFrame(restore)
      cancelAnimationFrame(afterIme)
      dom.removeEventListener('compositionend', settled)
      store()
      el.removeEventListener('scroll', schedule)
      document.removeEventListener('visibilitychange', store)
      editor.off('selectionUpdate', capture).off('update', capture).off('focus', capture).off('blur', store)
    }
  }, [editor, owner])
  if (!owner) return null
  const undo = editorUiTextV1(lang, 'RichEditorToolbar_7f96b02b')
  const redo = editorUiTextV1(lang, 'RichEditorToolbar_ee781beb')
  return <ChapterSlot place="history">
    {resume != null && <button type="button" className="an-resume" title={labels.resume} aria-label={labels.resume}
      onClick={() => {
        const saved = readingPosition(owner)
        if (saved?.cursor === resume && saved.size === editor.state.doc.content.size) editor.commands.focus(resume)
        setResume(null)
      }}>
      <TextCursorInput size={18}/><span>{labels.resume}</span>
    </button>}
    <button type="button" className="an-undo" aria-label={undo} title={undo} disabled={!history.undo}
      onClick={() => editor.chain().focus().undo().run()}><Undo2 size={18}/></button>
    <button type="button" className="an-redo" aria-label={redo} title={redo} disabled={!history.redo}
      onClick={() => editor.chain().focus().redo().run()}><Redo2 size={18}/></button>
  </ChapterSlot>
}

export function useNovelBack(enabled: boolean, onBack: () => void, media?: string) {
  useEffect(() => {
    if (!androidBuild || !enabled) return
    function back(event: Event) {
      if (media && !window.matchMedia(media).matches) return
      if (document.querySelector('[aria-modal="true"], dialog[open]')) return
      event.preventDefault()
      event.stopImmediatePropagation()
      onBack()
    }
    window.addEventListener('storyforge-novel-back', back)
    return () => window.removeEventListener('storyforge-novel-back', back)
  }, [enabled, onBack, media])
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
      } else if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement) {
        // Keep the editable result's controls above the IME when they fit.
        const output = active.closest<HTMLElement>('.an-scroll [data-ai-output]')
        const scroller = output?.closest<HTMLElement>('.an-scroll')
        if (output && scroller) {
          const result = output.getBoundingClientRect()
          const view = scroller.getBoundingClientRect()
          const bottom = Math.min(height, view.bottom)
          if (result.height <= bottom - view.top) {
            if (result.bottom > bottom) scroller.scrollTop += result.bottom - bottom
            else if (result.top < view.top) scroller.scrollTop -= view.top - result.top
            return
          }
        }
        const bounds = active.getBoundingClientRect()
        if (bounds.bottom > height || bounds.top < 0) active.scrollIntoView({ block: 'nearest' })
      }
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(adjust)
    }
    const closeMenu = (event: Event) => {
      const dialog = root.querySelector<HTMLDialogElement>('dialog.an-navigation[open]')
      const menu = root.querySelector<HTMLDetailsElement>('.an-more[open], .lf-library-more[open]')
      if (!dialog && !menu) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (dialog) dialog.close()
      else if (menu) menu.open = false
    }
    window.addEventListener('storyforge-novel-back', closeMenu, true)
    adjust()
    viewport?.addEventListener('resize', schedule)
    window.addEventListener('resize', schedule)
    root.addEventListener('focusin', schedule)
    root.addEventListener('input', schedule)
    document.addEventListener('selectionchange', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('storyforge-novel-back', closeMenu, true)
      viewport?.removeEventListener('resize', schedule)
      window.removeEventListener('resize', schedule)
      root.removeEventListener('focusin', schedule)
      root.removeEventListener('input', schedule)
      document.removeEventListener('selectionchange', schedule)
    }
  }, [])
}
