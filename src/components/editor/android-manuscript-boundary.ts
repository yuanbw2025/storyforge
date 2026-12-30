import type { Editor } from '@tiptap/react'

type CaretBridge = { postMessage: (value: string) => void }

/** Only plain paragraph boundaries have the same offset in the model and Chromium's IME text.
 * Use the existing WebView path everywhere else. No manuscript text crosses this channel. */
export function bindManuscriptBoundary(editor: Editor, composing: () => boolean) {
  const dom = editor.view.dom
  const bridge = (dom.ownerDocument.defaultView as (Window & { StoryForgeParagraph?: CaretBridge }) | null)?.StoryForgeParagraph
  if (!bridge) return
  const send = (position: string) => {
    try { bridge.postMessage(position) } catch { /* The WebView may be detaching. */ }
  }
  const cancel = () => send('')
  const sync = () => {
    if (editor.isDestroyed || composing()) return cancel()
    const view = editor.view
    const { selection, doc } = view.state
    const { $from, empty, from } = selection
    if (!empty || !view.editable || view.composing || !view.hasFocus()
      || $from.depth !== 1 || $from.parentOffset !== $from.parent.content.size) return cancel()
    const caret = dom.ownerDocument.getSelection()
    if (!caret?.isCollapsed || !caret.focusNode || !dom.contains(caret.focusNode)
      || view.posAtDOM(caret.focusNode, caret.focusOffset) !== from) return cancel()
    // Mentions can consume Enter without creating a paragraph.
    const tail = $from.parent.textBetween(Math.max(0, $from.parentOffset - 40), $from.parentOffset)
    if (/(?:^|[\s，。！？；：、(（])@[^@\s，。！？；：、()（）]{0,20}$/.test(tail)) return cancel()
    for (let index = 0; index <= $from.index(0); index++) {
      const paragraph = doc.child(index)
      if (paragraph.type.name !== 'paragraph') return cancel()
      for (let i = 0; i < paragraph.childCount; i++) {
        if (!paragraph.child(i).isText) return cancel()
      }
    }
    send(String(from - 1))
  }
  editor.on('transaction', sync)
  editor.on('focus', sync)
  editor.on('blur', cancel)
  dom.addEventListener('compositionstart', cancel, true)
  dom.addEventListener('pointerup', sync)
  dom.ownerDocument.addEventListener('selectionchange', sync)
  sync()
  return () => {
    editor.off('transaction', sync)
    editor.off('focus', sync)
    editor.off('blur', cancel)
    dom.removeEventListener('compositionstart', cancel, true)
    dom.removeEventListener('pointerup', sync)
    dom.ownerDocument.removeEventListener('selectionchange', sync)
    cancel()
  }
}
