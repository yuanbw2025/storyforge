import { getHTMLFromFragment, type ChainedCommands, type Editor } from '@tiptap/core'
import { closeHistory } from '@tiptap/pm/history'
import { TextSelection, type Transaction } from '@tiptap/pm/state'

export type ChapterEditorFormat =
  | { kind: 'bold' | 'italic' | 'strike' | 'inline-code' | 'paragraph' | 'bullet-list' | 'ordered-list'
      | 'blockquote' | 'code-block' | 'horizontal-rule' | 'hard-break' | 'indent-list' | 'outdent-list' }
  | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6 }
  | { kind: 'text-color' | 'background-color'; color: string | null }

export const TEXT_COLOR_PRESETS = [
  { label: '正文', value: 'var(--editor-ink-primary)' },
  { label: '强黑/强白', value: 'var(--editor-ink-strong)' },
  { label: '暖褐', value: 'var(--editor-ink-cream)' },
  { label: '大黄', value: 'var(--editor-ink-gold)' },
  { label: '橙红', value: 'var(--editor-ink-orange)' },
  { label: '蓝', value: 'var(--editor-ink-blue)' },
  { label: '绿', value: 'var(--editor-ink-green)' },
  { label: '大红', value: 'var(--editor-ink-red)' },
  { label: '紫', value: 'var(--editor-ink-purple)' },
] as const

export const BACKGROUND_COLOR_PRESETS = [
  { label: '清除文字背景色', value: '#00000000' },
  { label: '黄底', value: 'var(--editor-mark-yellow)' },
  { label: '红底', value: 'var(--editor-mark-red)' },
  { label: '蓝底', value: 'var(--editor-mark-blue)' },
  { label: '绿底', value: 'var(--editor-mark-green)' },
  { label: '紫底', value: 'var(--editor-mark-purple)' },
  { label: '褐底', value: 'var(--editor-mark-brown)' },
  { label: '墨底', value: 'var(--editor-mark-ink)' },
] as const

export function addRichEditorFormat(chain: ChainedCommands, format: ChapterEditorFormat): ChainedCommands {
  switch (format.kind) {
    case 'bold': return chain.toggleBold()
    case 'italic': return chain.toggleItalic()
    case 'strike': return chain.toggleStrike()
    case 'inline-code': return chain.toggleCode()
    case 'paragraph': return chain.setParagraph()
    case 'heading': return chain.toggleHeading({ level: format.level })
    case 'bullet-list': return chain.toggleBulletList()
    case 'ordered-list': return chain.toggleOrderedList()
    case 'blockquote': return chain.toggleBlockquote()
    case 'code-block': return chain.toggleCodeBlock()
    case 'horizontal-rule': return chain.setHorizontalRule()
    case 'hard-break': return chain.setHardBreak()
    case 'indent-list': return chain.sinkListItem('listItem')
    case 'outdent-list': return chain.liftListItem('listItem')
    case 'text-color': return format.color === null ? chain.unsetColor() : chain.setColor(format.color)
    case 'background-color': return format.color === null ? chain.unsetBackgroundColor() : chain.setBackgroundColor(format.color)
  }
}

export function prepareRichEditorFormat(editor: Editor, format: ChapterEditorFormat, signal: AbortSignal) {
  if (signal.aborted || editor.isDestroyed || !editor.isEditable || editor.view.composing) return null
  const state = editor.state
  const { selection } = state
  if (!(selection instanceof TextSelection)) return null
  const colors = format.kind === 'text-color' ? TEXT_COLOR_PRESETS : BACKGROUND_COLOR_PRESETS
  if ('color' in format && format.color !== null && !/^#[0-9a-f]{6}$/i.test(format.color)
    && !colors.some(option => option.value === format.color)) return null
  const inlineMark = ['bold', 'italic', 'strike', 'inline-code', 'text-color', 'background-color'].includes(format.kind)
  if (inlineMark && selection.empty) return null

  // Use the toolbar's actual commands on a transaction that cannot dispatch
  // during review. Applying it to the immutable state also includes native
  // append-transaction behavior, such as the paragraph after a divider.
  let transaction: Transaction | undefined
  const chain = editor.chain().command(({ tr }) => {
    tr.setMeta('preventDispatch', true)
    transaction = tr
    return true
  })
  if (!addRichEditorFormat(chain, format).run() || !transaction?.docChanged) return null
  const change = closeHistory(transaction)
  const projected = state.apply(change).doc
  if (projected.eq(state.doc)) return null
  const insertion = format.kind === 'horizontal-rule' || format.kind === 'hard-break'
  const { from, to, $from, $to, empty } = selection
  const replacesText = insertion && !empty && state.doc.textBetween(from, to) !==
    projected.textBetween(change.mapping.map(from, -1), change.mapping.map(to, 1))
  const usesSelection = inlineMark || replacesText
  const preview = usesSelection
    ? state.doc.textBetween(from, to, '\n')
    : state.doc.textBetween($from.start(), $to.end(), '\n')
  return {
    html: getHTMLFromFragment(projected.content, editor.schema),
    preview: { text: preview, target: usesSelection ? 'selection' as const : 'paragraphs' as const, replacesText },
    apply() {
      if (signal.aborted || editor.isDestroyed || !editor.isEditable || editor.view.composing || editor.state !== state) return false
      editor.view.dispatch(change)
      editor.view.dispatch(closeHistory(editor.state.tr))
      return true
    },
  }
}
