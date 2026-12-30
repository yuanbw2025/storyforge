import { bindManuscriptBoundary } from './android-manuscript-boundary'
import { ChapterSlot, AndroidHistory, androidBuild, useAndroidManuscript } from './AndroidManuscript'

import { editorUiTextV1 } from '../../i18n/editor-ui'

import { getLang, useTranslation } from '../../i18n'
import { forwardRef, useCallback, useImperativeHandle, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import { getHTMLFromFragment } from '@tiptap/core'
import { Mark } from '@tiptap/pm/model'
import type { EditorView } from '@tiptap/pm/view'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { AllSelection, Plugin, PluginKey, Selection, TextSelection, type EditorState } from '@tiptap/pm/state'
import { closeHistory, redoDepth, undoDepth } from '@tiptap/pm/history'
import { richEditorExtensionsV1 } from '../../lib/editor/rich-editor-schema'
import { addRichEditorFormat, prepareRichEditorFormat, type ChapterEditorFormat } from '../../lib/editor/rich-editor-format'
import { findRichEditorQuoteRangeV1, previewSelectionEditReplacementV1, replaceEditorRangeTextV1 } from '../../lib/editor/selection-edit-document'
import { countWords } from '../../lib/utils/html'
import { loadEditorTypography, saveEditorTypography, applyEditorTypography, subscribeEditorTypography, type EditorTypography } from '../../lib/editor-typography'
import { filterEditorEntityReferences, type EditorEntityReference } from '../../lib/editor/entity-reference'
import { resolveColorForInput, type PendingTextStyle } from '../../lib/editor/rich-editor-theme'
import RichEditorEntityOverlays from './RichEditorEntityOverlays'
import RichEditorToolbar from './RichEditorToolbar'
import { chapterCaretContext, chapterQuotePlacement, CHAPTER_CARET_CONTEXT_LENGTH, type ChapterEditorHistoryAction,
  type ChapterEditorPositionTarget, type ChapterEditorSurfaceState, type MountedChapterInsertion, type MountedChapterPosition,
  type MountedChapterReplacement } from '../../lib/editor/mounted-chapter-editor'

export interface RichEditorHandle {
  /** 在光标位置插入 HTML 内容（若有选区则替换选区） */
  insertContent: (html: string) => void
  /** 将内容追加到文档末尾 */
  appendContent: (html: string) => void
  /** 替换当前选区为 HTML 内容 */
  replaceSelection: (html: string) => void
  /** 冻结当前选区、纯文本和完整 HTML，供 durable 局部编辑绑定。 */
  getSelectionSnapshot: (includeParagraph?: boolean) => { from: number; to: number; text: string; sourceHtml: string } | null
  /** 在不修改当前编辑器的前提下预演精确范围替换后的完整 HTML。 */
  previewRangeReplacement: (from: number, to: number, text: string) => string | null
  /** 获取选中文字（纯文本） */
  getSelectedText: () => string
  /** 获取全部 HTML */
  getHTML: () => string
  /** 获取全部纯文本 */
  getPlainText: () => string
  /** 获取字数（去空白字符） */
  getWordCount: () => number
  /** 设置全部内容（当前正文 HTML） */
  setContent: (content: string) => void
  /** 聚焦编辑器 */
  focus: () => void
  /** 获取底层 editor 实例（高级用法） */
  getEditor: () => Editor | null
  readSurfaceState: () => ChapterEditorSurfaceState | null
  applyHistory: (action: ChapterEditorHistoryAction) => boolean
  prepareReplacement: (text: string, signal: AbortSignal) => MountedChapterReplacement | null
  prepareInsertion: (text: string, signal: AbortSignal) => MountedChapterInsertion | null
  preparePosition: (target: ChapterEditorPositionTarget, signal: AbortSignal) => MountedChapterPosition | null
  prepareFormat: (format: ChapterEditorFormat, signal: AbortSignal) => ReturnType<typeof prepareRichEditorFormat>
}

interface Props {
  /** 受控值：当前正文 HTML 字符串 */
  value: string
  /** 内容变化回调（HTML） */
  onChange: (html: string, plainText: string) => void
  placeholder?: string
  className?: string
  /** 最小高度 px（默认 400） */
  minHeight?: number
  /** 是否禁用 */
  disabled?: boolean
  /** 是否显示格式工具栏；只读对照视图可关闭。 */
  showToolbar?: boolean
  /** 项目实体档案；提供 @ 补全和正文内悬浮查看，不写入正文 HTML。 */
  entityReferences?: readonly EditorEntityReference[]
  /** 工具栏与正文之间的内容（例如章节标题）；用于让格式工具栏固定在最上方 */
  contentHeader?: ReactNode
}

function readRichTextCaret({ doc, selection }: EditorState) {
  if (!(selection instanceof TextSelection) || !selection.empty || !selection.$from.parent.inlineContent) return null
  const { from, $from } = selection
  return chapterCaretContext(
    doc.textBetween(Math.max($from.start(), from - CHAPTER_CARET_CONTEXT_LENGTH), from, '', '\uFFFC'),
    doc.textBetween(from, Math.min($from.end(), from + CHAPTER_CARET_CONTEXT_LENGTH), '', '\uFFFC'),
  )
}

function prepareRichTextPosition(editor: Editor | null, target: ChapterEditorPositionTarget,
  signal: AbortSignal): MountedChapterPosition | null {
  if (signal.aborted || !editor || editor.isDestroyed || !editor.isEditable || editor.view.composing) return null
  const { doc, selection: previous } = editor.state
  let quote: MountedChapterPosition['quote']
  let selection: Selection | null
  if (target.kind === 'quote') {
    const range = findRichEditorQuoteRangeV1(doc, target)
    const { anchor, head } = chapterQuotePlacement(range, target.placement)
    quote = range.quote
    selection = TextSelection.create(doc, anchor, head)
  } else if (target.placement === 'select') {
    selection = new AllSelection(doc)
  } else {
    const start = target.placement === 'start'
    selection = Selection.findFrom(doc.resolve(start ? 0 : doc.content.size), start ? 1 : -1, true)
  }
  if (!selection) return null
  const confirmed = selection
  return { anchor: confirmed.anchor, head: confirmed.head, quote,
    apply() {
      if (signal.aborted || editor.isDestroyed || !editor.isEditable || editor.view.composing) return false
      const current = editor.state
      if (current.doc !== doc || !current.selection.eq(previous)) return false
      editor.view.dispatch(current.tr.setSelection(confirmed).setMeta('addToHistory', false).scrollIntoView())
      editor.view.focus()
      return editor.state.selection.eq(confirmed)
    } }
}

/**
 * TipTap 富文本编辑器 + 工具栏
 * - 通过 ref 暴露命令式 API，便于与 AI 流式输出、选区操作集成
 * - value 与命令式写入统一使用当前正文 HTML 协议
 */
const RichEditor = forwardRef<RichEditorHandle, Props>(function RichEditor(
  { value, onChange, placeholder = editorUiTextV1(getLang(), 'ChapterEditor_1a746989'), className = '', minHeight = 400, disabled = false, showToolbar = true, entityReferences = [], contentHeader },
  ref,
) {
  useTranslation()

  const placeholderRef = useRef(placeholder)
  placeholderRef.current = placeholder
  // 避免 onChange 引起 editor 重建
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const inManuscript = useAndroidManuscript()
  const androidBody = inManuscript && className.includes('sf-manuscript-editor')
  const composingFrom = useRef<EditorState['doc'] | null>(null)
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null)
  const pendingTextStyleRef = useRef<PendingTextStyle>({})
  const [pendingTextStyle, setPendingTextStyle] = useState<PendingTextStyle>({})
  const [, setThemeRevision] = useState(0)
  const [entityMenu, setEntityMenu] = useState<{ query: string; from: number; to: number; x: number; y: number } | null>(null)
  const [entityMenuIndex, setEntityMenuIndex] = useState(0)
  const [hoveredEntity, setHoveredEntity] = useState<{ reference: EditorEntityReference; x: number; y: number } | null>(null)
  const entityReferencesRef = useRef(entityReferences)
  entityReferencesRef.current = entityReferences
  const entityCandidates = useMemo(
    () => entityMenu ? filterEditorEntityReferences(entityReferences, entityMenu.query) : [],
    [entityMenu, entityReferences],
  )

  // 全局排版偏好(字体/字号/行距/段距):跨章保持、刷新不丢、不写进正文、不移动光标/滚动。
  const [typography, setTypography] = useState<EditorTypography>(loadEditorTypography)
  useEffect(() => {
    const refresh = () => {
      const actual = loadEditorTypography()
      applyEditorTypography(actual)
      setTypography(actual)
    }
    const unsubscribe = subscribeEditorTypography(refresh)
    refresh()
    return unsubscribe
  }, [])
  const setTypo = (patch: Partial<EditorTypography>) => saveEditorTypography({ ...loadEditorTypography(), ...patch })

  const updatePendingTextStyle = (patch: PendingTextStyle) => {
    const next: PendingTextStyle = {
      ...pendingTextStyleRef.current,
      ...patch,
    }

    for (const key of Object.keys(next) as Array<keyof PendingTextStyle>) {
      if (!next[key]) delete next[key]
    }

    pendingTextStyleRef.current = next
    setPendingTextStyle(next)
  }

  const insertPendingStyledText = (
    view: EditorView,
    from: number,
    to: number,
    text: string,
  ) => {
    const attrs = pendingTextStyleRef.current
    if (!attrs.color && !attrs.backgroundColor && !attrs.fontFamily && !attrs.fontSize) {
      return false
    }

    const textStyleMark = view.state.schema.marks.textStyle
    if (!textStyleMark) return false

    const tr = view.state.tr.insertText(text, from, to)
    tr.addMark(from, from + text.length, textStyleMark.create(attrs))
    view.dispatch(tr)
    return true
  }

  const editor = useEditor({
    extensions: richEditorExtensionsV1(() => placeholderRef.current),
    content: value,
    editable: !disabled,
    editorProps: {
      attributes: {
        class:
          'tiptap-editor prose prose-invert max-w-none focus:outline-none px-4 py-3 text-text-primary text-sm leading-relaxed',
        spellcheck: 'false',
      },
      handleTextInput: (view, from, to, text) => insertPendingStyledText(view, from, to, text),
      handleDOMEvents: {
        beforeinput: (view, event) => {
          const inputEvent = event as InputEvent
          if (inputEvent.inputType !== 'insertText' || !inputEvent.data) return false

          const { from, to } = view.state.selection
          const handled = insertPendingStyledText(view, from, to, inputEvent.data)
          if (handled) event.preventDefault()
          return handled
        },
      },
    },
    onUpdate: ({ editor }) => {
      // Inline pinyin is already present in ProseMirror, sometimes for seconds.
      // The chapter draft must only see the result of the candidate choice.
      if (composingFrom.current) return
      const html = editor.getHTML()
      const plain = editor.getText()
      onChangeRef.current(html, plain)
      updateEntityMenu(editor)
    },
    onSelectionUpdate: ({ editor }) => {
      const { from, to } = editor.state.selection
      savedSelectionRef.current = { from, to }
      updateEntityMenu(editor)
    },
  })
  useEffect(() => {
    if (!inManuscript || !editor || editor.isDestroyed) return
    const dom = editor.view.dom
    const start = () => { composingFrom.current ??= editor.state.doc }
    // WebView otherwise splits the DOM first, then ProseMirror rolls that back
    // and splits again. A late cursor update can clear the IME's next syllable.
    const paragraph = (event: InputEvent) => {
      if (event.inputType !== 'insertParagraph' || !event.cancelable || event.defaultPrevented
        || event.isComposing || composingFrom.current || editor.isDestroyed) return
      const view = editor.view
      if (view.composing || !view.editable || !view.hasFocus() || event.target !== dom) return
      const { empty, $from, from } = view.state.selection
      if (!empty || $from.depth !== 1 || $from.parent.type.name !== 'paragraph'
        || $from.parentOffset !== $from.parent.content.size) return

      // A tap or replacement can move the native caret before the editor sees
      // selectionchange. Only take over when all available positions agree.
      const caret = dom.ownerDocument.getSelection()
      if (!caret?.isCollapsed || !caret.focusNode || !dom.contains(caret.focusNode)
        || view.posAtDOM(caret.focusNode, caret.focusOffset) !== from) return
      const targets = event.getTargetRanges?.()
      if (targets?.length && (targets.length !== 1 || !targets[0].collapsed
        || !dom.contains(targets[0].startContainer)
        || view.posAtDOM(targets[0].startContainer, targets[0].startOffset) !== from)) return
      if (editor.commands.splitBlock()) event.preventDefault()
    }
    const end = () => {
      const before = composingFrom.current
      const last = editor.state.doc
      composingFrom.current = null
      // If a final transaction follows compositionend, onUpdate handles it.
      // Some WebViews deliver the final transaction before compositionend.
      queueMicrotask(() => {
        if (!before || editor.isDestroyed || composingFrom.current || editor.state.doc !== last || last.eq(before)) return
        onChangeRef.current(editor.getHTML(), editor.getText())
      })
    }
    // A native dialog can interrupt Android WebView without compositionend.
    // Wait for a committed edit. Blur and a pause in typing can both happen
    // while the author is still choosing a candidate.
    const resume = (event: Event) => {
      if (!composingFrom.current) return
      const { inputType, isComposing } = event as InputEvent
      if (isComposing !== false || !inputType || inputType === 'insertCompositionText'
        || inputType === 'deleteCompositionText' || inputType === 'deleteByComposition') return
      end()
    }
    const detachBoundary = androidBody ? bindManuscriptBoundary(editor, () => composingFrom.current !== null) : undefined
    if (androidBody) dom.addEventListener('beforeinput', paragraph, true)
    dom.addEventListener('compositionstart', start, true)
    dom.addEventListener('compositionend', end, true)
    dom.addEventListener('input', resume, true)
    return () => {
      detachBoundary?.()
      dom.removeEventListener('beforeinput', paragraph, true)
      dom.removeEventListener('compositionstart', start, true)
      dom.removeEventListener('compositionend', end, true)
      dom.removeEventListener('input', resume, true)
      composingFrom.current = null
    }
  }, [editor, inManuscript, androidBody])
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    editor.view.dispatch(editor.state.tr.setMeta('i18n-placeholder', true).setMeta('addToHistory', false))
  }, [editor, placeholder])


  function updateEntityMenu(currentEditor: Editor) {
    if (disabled || entityReferencesRef.current.length === 0) {
      setEntityMenu(null)
      return
    }
    const { from, empty } = currentEditor.state.selection
    if (!empty) { setEntityMenu(null); return }
    const before = currentEditor.state.doc.textBetween(Math.max(0, from - 40), from, '\n', '\0')
    const match = before.match(/(?:^|[\s，。！？；：、(（])@([^@\s，。！？；：、()（）]{0,20})$/)
    if (!match) { setEntityMenu(null); return }
    const query = match[1] ?? ''
    const start = from - query.length - 1
    const coords = currentEditor.view.coordsAtPos(from)
    setEntityMenu({ query, from: start, to: from, x: coords.left, y: coords.bottom + 6 })
    setEntityMenuIndex(0)
  }

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const pluginKey = new PluginKey('storyforgeEntityReferences')
    const plugin = new Plugin({
      key: pluginKey,
      props: {
        decorations(state) {
          if (entityReferencesRef.current.length === 0) return DecorationSet.empty
          const decorations: Decoration[] = []
          state.doc.descendants((node, pos) => {
            if (!node.isText || !node.text) return
            const matches = entityReferencesRef.current
              .filter(reference => reference.name.length >= 2 && node.text!.includes(reference.name))
              .sort((a, b) => b.name.length - a.name.length)
            const occupied = new Set<number>()
            for (const reference of matches) {
              let index = node.text.indexOf(reference.name)
              while (index >= 0) {
                const end = index + reference.name.length
                const overlaps = [...Array(end - index).keys()].some(offset => occupied.has(index + offset))
                if (!overlaps) {
                  for (let offset = index; offset < end; offset++) occupied.add(offset)
                  decorations.push(Decoration.inline(pos + index, pos + end, {
                    class: `sf-entity-ref sf-entity-ref-${reference.kind}`,
                    'data-entity-id': reference.id,
                  }))
                }
                index = node.text.indexOf(reference.name, end)
              }
            }
          })
          return DecorationSet.create(state.doc, decorations)
        },
        handleDOMEvents: {
          mouseover: (_view, event) => {
            const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-entity-id]') : null
            const reference = target ? entityReferencesRef.current.find(item => item.id === target.dataset.entityId) : null
            if (!target || !reference) return false
            const rect = target.getBoundingClientRect()
            setHoveredEntity({ reference, x: rect.left, y: rect.bottom + 6 })
            return false
          },
          mouseout: (_view, event) => {
            const target = event.target instanceof Element ? event.target.closest('[data-entity-id]') : null
            if (target) setHoveredEntity(null)
            return false
          },
        },
      },
    })
    editor.registerPlugin(plugin)
    return () => {
      if (!editor.isDestroyed) editor.unregisterPlugin(pluginKey)
    }
  }, [editor, entityReferences])

  const insertEntityReference = useCallback((reference: EditorEntityReference) => {
    if (!editor || editor.isDestroyed || !entityMenu) return
    editor.chain().focus().deleteRange({ from: entityMenu.from, to: entityMenu.to }).insertContent({
      type: 'text',
      text: reference.name,
    }).run()
    setEntityMenu(null)
  }, [editor, entityMenu])

  useEffect(() => {
    if (!editor || editor.isDestroyed || !entityMenu || entityCandidates.length === 0) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setEntityMenuIndex(index => (index + 1) % entityCandidates.length)
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setEntityMenuIndex(index => (index - 1 + entityCandidates.length) % entityCandidates.length)
      } else if (event.key === 'Enter') {
        event.preventDefault()
        insertEntityReference(entityCandidates[entityMenuIndex] ?? entityCandidates[0])
      } else if (event.key === 'Escape') {
        event.preventDefault()
        setEntityMenu(null)
      }
    }
    // Capture before ProseMirror's own keydown handler so Enter selects a candidate
    // instead of first inserting a paragraph into the manuscript.
    editor.view.dom.addEventListener('keydown', handleKeyDown, true)
    return () => {
      if (!editor.isDestroyed) editor.view.dom.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [editor, entityMenu, entityCandidates, entityMenuIndex, insertEntityReference])

  // 外部 value 变化（切换章节、AI 整段替换）时同步编辑器内容
  // 但避免每次 onChange 触发的 value 回流导致光标丢失
  useEffect(() => {
    // React 严格模式会重连 passive effect；此时 useEditor 的旧实例可能已经销毁，
    // 但引用尚未被下一次 render 清空。访问其 schema 会在 getHTML 内崩溃。
    if (!editor || editor.isDestroyed || composingFrom.current) return
    const current = editor.getHTML()
    const incoming = value
    if (incoming !== current) {
      editor.commands.setContent(incoming, { emitUpdate: false })
    }
  }, [value, editor])

  // 同步 editable 状态
  useEffect(() => {
    // TipTap 默认会为 setEditable 发出 update。初始化或切换只读状态并非
    // 作者编辑；此时回传空文档会与正文载入竞争，甚至触发自动保存覆盖原稿。
    if (editor && !editor.isDestroyed) editor.setEditable(!disabled, false)
  }, [disabled, editor])

  useEffect(() => {
    const rerenderForTheme = () => setThemeRevision(revision => revision + 1)
    window.addEventListener('themechange', rerenderForTheme)
    return () => window.removeEventListener('themechange', rerenderForTheme)
  }, [])

  useImperativeHandle(
    ref,
    (): RichEditorHandle => ({
      insertContent: (html) => {
        if (!editor || editor.isDestroyed) return
        editor.chain().focus().insertContent(html).run()
      },
      appendContent: (html) => {
        if (!editor || editor.isDestroyed) return
        const end = editor.state.doc.content.size
        editor.chain().focus().insertContentAt(end, html).run()
      },
      replaceSelection: (html) => {
        if (!editor || editor.isDestroyed) return
        const { from, to } = editor.state.selection
        if (from === to) {
          // 无选区 → 直接插入
          editor.chain().focus().insertContent(html).run()
        } else {
          editor
            .chain()
            .focus()
            .deleteRange({ from, to })
            .insertContent(html)
            .run()
        }
      },
      getSelectionSnapshot: (includeParagraph = false) => {
        if (!editor || editor.isDestroyed) return null
        const range = editor.state.selection
        if (range.empty && (!includeParagraph || !range.$from.parent.isTextblock)) return null
        const from = range.empty ? range.$from.start() : range.from
        const to = range.empty ? range.$from.end() : range.to
        if (from === to) return null
        return {
          from,
          to,
          text: editor.state.doc.textBetween(from, to, '\n'),
          sourceHtml: editor.getHTML(),
        }
      },
      previewRangeReplacement: (from, to, text) => {
        if (!editor || editor.isDestroyed || from < 1 || to <= from || to > editor.state.doc.content.size) return null
        return previewSelectionEditReplacementV1({ from, to, text: editor.state.doc.textBetween(from, to, '\n'), sourceHtml: editor.getHTML() }, text)
      },
      getSelectedText: () => {
        if (!editor || editor.isDestroyed) return ''
        const { from, to, empty } = editor.state.selection
        if (empty) return ''
        return editor.state.doc.textBetween(from, to, '\n')
      },
      getHTML: () => editor && !editor.isDestroyed ? editor.getHTML() : '',
      getPlainText: () => editor && !editor.isDestroyed ? editor.getText() : '',
      getWordCount: () => countWords(editor && !editor.isDestroyed ? editor.getText() : ''),
      setContent: (content) => {
        if (!editor || editor.isDestroyed) return
        editor.commands.setContent(content, { emitUpdate: false })
      },
      focus: () => {
        if (!editor || editor.isDestroyed) return
        editor.commands.focus()
      },
      getEditor: () => editor && !editor.isDestroyed ? editor : null,
      readSurfaceState: () => {
        if (!editor || editor.isDestroyed || !editor.isEditable || editor.view.composing) return null
        const state = editor.state
        const { anchor, head, from, to, empty } = state.selection
        const text = empty ? '' : state.doc.textBetween(from, to, '\n')
        const range = text ? TextSelection.between(state.doc.resolve(from), state.doc.resolve(to)) : null
        const selection = range && !range.empty && range.$from.parent.inlineContent && range.$to.parent.inlineContent
          && state.doc.textBetween(range.from, range.to, '\n') === text ? { from: range.from, to: range.to, text } : null
        return { instance: editor, document: state.doc, mode: 'richtext', html: editor.getHTML(), ranges: [{ anchor, head }],
          selection, caret: readRichTextCaret(state), undoDepth: undoDepth(state), redoDepth: redoDepth(state) }
      },
      applyHistory: action => Boolean(editor && !editor.isDestroyed && editor.isEditable && !editor.view.composing && editor.commands[action]()),
      prepareFormat: (format, signal) => editor ? prepareRichEditorFormat(editor, format, signal) : null,
      preparePosition: (target, signal) => prepareRichTextPosition(editor, target, signal),
      prepareReplacement: (text, signal) => {
        if (!editor || editor.isDestroyed || !editor.isEditable || editor.view.composing) return null
        const { state } = editor
        const { selection } = state
        if (!(selection instanceof TextSelection) || selection.empty) return null
        const { from, to } = selection
        const selected = { from, to, text: state.doc.textBetween(from, to, '\n') }
        const transaction = replaceEditorRangeTextV1(state.tr, selected, text)
        return {
          html: getHTMLFromFragment(transaction.doc.content, editor.schema),
          apply() {
            if (signal.aborted || editor.isDestroyed || !editor.isEditable || editor.view.composing || editor.state !== state) return false
            editor.view.dispatch(closeHistory(transaction))
            editor.view.dispatch(closeHistory(editor.state.tr))
            return true
          },
        }
      },
      prepareInsertion: (text, signal) => {
        if (signal.aborted || !editor || editor.isDestroyed || !editor.isEditable || editor.view.composing) return null
        const { doc, selection, storedMarks } = editor.state
        if (!readRichTextCaret(editor.state)) return null
        const marks = storedMarks ?? selection.$from.marks()
        return {
          apply() {
            if (signal.aborted || editor.isDestroyed || !editor.isEditable || editor.view.composing) return false
            const current = editor.state
            if (current.doc !== doc || !current.selection.eq(selection)
              || !Mark.sameSet(marks, current.storedMarks ?? current.selection.$from.marks())) return false
            editor.view.dispatch(closeHistory(editor.state.tr))
            if (!editor.view.pasteText(text) || editor.state.doc.eq(doc)) return false
            editor.view.dispatch(closeHistory(editor.state.tr))
            return true
          },
        }
      },
    }),
    [editor],
  )

  if (!editor || editor.isDestroyed) {
    return (
      <div
        className={`w-full bg-bg-surface border border-border rounded-lg ${className}`}
        style={{ minHeight }}
      />
    )
  }

  const rememberSelection = () => {
    const { from, to } = editor.state.selection
    savedSelectionRef.current = { from, to }
  }

  const startInlineCommand = () => {
    const chain = editor.chain().focus()
    const selection = savedSelectionRef.current
    if (!selection) return chain

    const docSize = editor.state.doc.content.size
    const from = Math.max(0, Math.min(selection.from, docSize))
    const to = Math.max(from, Math.min(selection.to, docSize))
    return chain.setTextSelection({ from, to })
  }

  const textStyleAttrs = editor.getAttributes('textStyle') as {
    backgroundColor?: string | null
    color?: string | null
    fontFamily?: string | null
    fontSize?: string | null
  }

  const currentColor = textStyleAttrs.color ?? ''
  const currentBackgroundColor = textStyleAttrs.backgroundColor ?? ''
  const selection = savedSelectionRef.current ?? editor.state.selection
  const hasSavedRange = selection.from !== selection.to
  const displayColor = currentColor || pendingTextStyle.color || 'var(--editor-ink-primary)'
  const displayBackgroundColor = currentBackgroundColor || pendingTextStyle.backgroundColor || '#00000000'
  const colorInputValue = resolveColorForInput(displayColor, '#f5e6d3')
  const backgroundColorInputValue = resolveColorForInput(
    displayBackgroundColor === '#00000000' ? 'var(--editor-mark-yellow)' : displayBackgroundColor,
    '#ffe45c',
  )

  const applyTextColor = (color: string) => {
    updatePendingTextStyle({ color })

    addRichEditorFormat(startInlineCommand(), { kind: 'text-color', color }).run()
  }

  const clearTextColor = () => {
    if (!hasSavedRange) updatePendingTextStyle({ color: undefined })
    addRichEditorFormat(startInlineCommand(), { kind: 'text-color', color: null }).run()
  }

  const setTextBackgroundColor = (color: string) => {
    if (color === '#00000000') {
      updatePendingTextStyle({ backgroundColor: undefined })
      addRichEditorFormat(startInlineCommand(), { kind: 'background-color', color: null }).run()
      return
    }

    updatePendingTextStyle({ backgroundColor: color })
    addRichEditorFormat(startInlineCommand(), { kind: 'background-color', color }).run()
  }

  return (
    <div
      className={`w-full bg-bg-surface border border-border rounded-lg overflow-hidden focus-within:border-accent transition-colors ${className}`}
    >
      {/* 工具栏 */}
      {showToolbar && (
        <ChapterSlot place="tools" inline={!className.includes('sf-manuscript-editor')}>
          <RichEditorToolbar
            typography={typography}
            colorInputValue={colorInputValue}
            backgroundColorInputValue={backgroundColorInputValue}
            wordCount={countWords(editor.getText())}
            active={{
              bold: editor.isActive('bold'),
              italic: editor.isActive('italic'),
              strike: editor.isActive('strike'),
              heading2: editor.isActive('heading', { level: 2 }),
              heading3: editor.isActive('heading', { level: 3 }),
              bulletList: editor.isActive('bulletList'),
              orderedList: editor.isActive('orderedList'),
              blockquote: editor.isActive('blockquote'),
            }}
            canUndo={editor.can().undo()}
            canRedo={editor.can().redo()}
            onMouseDownCapture={rememberSelection}
            onTypographyChange={setTypo}
            onTextColorChange={applyTextColor}
            onClearTextColor={clearTextColor}
            onBackgroundColorChange={setTextBackgroundColor}
            onBold={() => addRichEditorFormat(startInlineCommand(), { kind: 'bold' }).run()}
            onItalic={() => addRichEditorFormat(startInlineCommand(), { kind: 'italic' }).run()}
            onStrike={() => addRichEditorFormat(startInlineCommand(), { kind: 'strike' }).run()}
            onHeading2={() => addRichEditorFormat(startInlineCommand(), { kind: 'heading', level: 2 }).run()}
            onHeading3={() => addRichEditorFormat(startInlineCommand(), { kind: 'heading', level: 3 }).run()}
            onBulletList={() => addRichEditorFormat(startInlineCommand(), { kind: 'bullet-list' }).run()}
            onOrderedList={() => addRichEditorFormat(startInlineCommand(), { kind: 'ordered-list' }).run()}
            onBlockquote={() => addRichEditorFormat(startInlineCommand(), { kind: 'blockquote' }).run()}
            onHorizontalRule={() => addRichEditorFormat(startInlineCommand(), { kind: 'horizontal-rule' }).run()}
            onUndo={() => editor.chain().focus().undo().run()}
            onRedo={() => editor.chain().focus().redo().run()}
          />
        </ChapterSlot>
      )}

      {contentHeader}

      {/* 编辑区 */}
      <div
        className="overflow-y-auto resize-y"
        style={{ minHeight }}
        onClick={() => editor.commands.focus()}
      >
        <EditorContent editor={editor} />
      </div>
      {/* EditorContent mounts the editable DOM before Android can bind its scroll container. */}
      {androidBuild && className.includes('sf-manuscript-editor') && <AndroidHistory editor={editor} />}
      <RichEditorEntityOverlays
        menu={entityMenu}
        candidates={entityCandidates}
        activeIndex={entityMenuIndex}
        hovered={hoveredEntity}
        onInsert={insertEntityReference}
      />
    </div>
  )
})

export default RichEditor
