import { StrictMode, createElement, createRef, useState } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import RichEditor from '../../src/components/editor/RichEditor'
import type { RichEditorHandle } from '../../src/components/editor/RichEditor'
import { AndroidManuscript } from '../../src/components/editor/AndroidManuscript'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mounted: Array<{ host: HTMLDivElement; root: ReturnType<typeof createRoot> }> = []

function CompareHarness() {
  const [compare, setCompare] = useState(false)
  return createElement('div', null,
    createElement('button', { type: 'button', onClick: () => setCompare(true) }, '打开对照'),
    compare
      ? createElement('div', null,
        createElement(RichEditor, {
          value: '<p>原稿</p>',
          onChange: () => {},
          disabled: true,
          showToolbar: false,
        }),
        createElement(RichEditor, {
          value: '<p>改稿</p>',
          onChange: () => {},
        }),
      )
      : createElement(RichEditor, {
        value: '<p>当前正文</p>',
        onChange: () => {},
      }),
  )
}

afterEach(async () => {
  while (mounted.length > 0) {
    const item = mounted.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
})

describe('R-EDITOR3 · 富文本编辑器严格模式生命周期', () => {
  it('announces only settled UTF-16 paragraph ends to Android and revokes stale positions', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const ref = createRef<RichEditorHandle>()
    const postMessage = vi.fn()
    const api = window as Window & { StoryForgeParagraph?: { postMessage: typeof postMessage } }
    api.StoryForgeParagraph = { postMessage }
    try {
      await act(async () => {
        root.render(<StrictMode><AndroidManuscript scope="ime-cursor" title="A" directory={null} tools={null}>
          <RichEditor ref={ref} className="sf-manuscript-editor" value="<p>开🌙</p><p></p><p>江</p>"
            onChange={() => {}} showToolbar={false} />
        </AndroidManuscript></StrictMode>)
      })
      const editor = ref.current!.getEditor()!
      const dom = editor.view.dom
      const resync = () => document.dispatchEvent(new Event('selectionchange'))
      const last = () => postMessage.mock.calls.at(-1)?.[0]
      await act(async () => {
        editor.view.focus()
        editor.commands.setTextSelection(editor.state.doc.content.size - 1)
        resync()
        expect(last()).toBe('8')
        editor.commands.setTextSelection(2)
        expect(last()).toBe('')
        editor.commands.setTextSelection({ from: 1, to: 4 })
        expect(last()).toBe('')
        editor.commands.setTextSelection(editor.state.doc.content.size - 1)
        dom.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
        resync()
        expect(last()).toBe('')
        dom.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
        for (const html of ['<p>字<br>字</p>', '<h2>标题</h2><p>正文</p>', '<p>@人</p>', '<ul><li><p>列表</p></li></ul>']) {
          editor.commands.setContent(html)
          editor.commands.setTextSelection(editor.state.doc.content.size - 1)
          resync()
          expect(last()).toBe('')
        }
        editor.commands.setContent('<p>原文</p>')
        editor.commands.setTextSelection(editor.state.doc.content.size - 1)
        resync()
        expect(last()).toBe('2')
      })
      expect(postMessage.mock.calls.every(([value]) => /^\d*$/.test(value))).toBe(true)
    } finally {
      await act(async () => root.unmount())
      delete api.StoryForgeParagraph
      host.remove()
    }
    expect(postMessage).toHaveBeenLastCalledWith('')
    postMessage.mockClear()
    document.dispatchEvent(new Event('selectionchange'))
    expect(postMessage).not.toHaveBeenCalled()
  })

  it('splits an Android manuscript paragraph once, with marks, blank lines and undo intact', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    mounted.push({ host, root })
    const ref = createRef<RichEditorHandle>()
    const onChange = vi.fn()
    const original = '<p><strong>正文</strong></p><p>下一段</p>'
    const draw = (body: boolean) => <StrictMode>
      <AndroidManuscript scope="ime-enter" title="A" directory={null} tools={null}>
        <RichEditor ref={ref} className={body ? 'sf-manuscript-editor' : ''} value={original}
          onChange={onChange} showToolbar={false} />
      </AndroidManuscript>
    </StrictMode>
    await act(async () => { root.render(draw(true)) })
    const editor = ref.current!.getEditor()!
    const dom = editor.view.dom
    editor.view.setProps({ handleScrollToSelection: () => true })
    const press = (init: InputEventInit = {}) => {
      const event = new InputEvent('beforeinput', { inputType: 'insertParagraph', cancelable: true, bubbles: true, ...init })
      dom.dispatchEvent(event)
      return event.defaultPrevented
    }
    await act(async () => {
      editor.view.focus()
      editor.commands.setTextSelection(3)
      expect(press()).toBe(true)
      expect(press()).toBe(true)
    })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(editor.getHTML()).toBe('<p><strong>正文</strong></p><p></p><p></p><p>下一段</p>')
    await act(async () => {
      editor.commands.undo()
      if (editor.getHTML() !== original) editor.commands.undo()
    })
    expect(editor.getHTML()).toBe(original)
    await act(async () => {
      editor.commands.setTextSelection(3)
      expect(press({ cancelable: false })).toBe(false)
      expect(press({ inputType: 'insertLineBreak' })).toBe(false)
      expect(press({ isComposing: true })).toBe(false)
      dom.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      expect(press()).toBe(false)
      dom.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
      editor.commands.setTextSelection(2)
      expect(press()).toBe(false)
      editor.commands.setTextSelection({ from: 1, to: 3 })
      expect(press()).toBe(false)
      editor.commands.setTextSelection(3)
      const text = dom.querySelector('strong')!.firstChild!
      const stale = new InputEvent('beforeinput', { inputType: 'insertParagraph', cancelable: true, bubbles: true })
      Object.defineProperty(stale, 'getTargetRanges', {
        value: () => [{ collapsed: true, startContainer: text, startOffset: 0 }],
      })
      dom.dispatchEvent(stale)
      expect(stale.defaultPrevented).toBe(false)
      // Simulate a moved caret before selectionchange, which happy-dom fires synchronously.
      const caret = dom.ownerDocument.getSelection()!
      expect(caret.isCollapsed).toBe(true)
      expect(caret.focusNode).toBe(text)
      expect(caret.focusOffset).toBe(2)
      expect(editor.state.selection.from).toBe(3)
      const offset = vi.spyOn(caret, 'focusOffset', 'get').mockReturnValueOnce(0)
      try {
        expect(press()).toBe(false)
        expect(offset).toHaveBeenCalled()
      } finally { offset.mockRestore() }
    })
    await act(async () => { root.render(draw(false)) })
    await act(async () => {
      editor.view.focus()
      const end = editor.state.doc.content.size - 1
      editor.commands.setTextSelection(end)
      expect(editor.state.selection.from).toBe(end)
      expect(press()).toBe(false)
    })
    expect(editor.getHTML()).toBe(original)
  })

  it('keeps inline pinyin out of the manuscript draft until the IME commits, including cancellation', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    mounted.push({ host, root })
    const ref = createRef<RichEditorHandle>()
    const onChange = vi.fn()
    await act(async () => {
      root.render(<AndroidManuscript scope="ime-test" title="A" directory={null} tools={null}>
        <RichEditor ref={ref} className="sf-manuscript-editor" value="<p>A</p>" onChange={onChange} showToolbar={false} />
      </AndroidManuscript>)
    })
    const editor = ref.current!.getEditor()!
    const compose = (event: string) => editor.view.dom.dispatchEvent(new CompositionEvent(event, { bubbles: true }))
    const update = (text: string) => editor.commands.setContent('<p>' + text + '</p>')
    await act(async () => { compose('compositionstart'); update('Awen xue') })
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => { update('A文学'); compose('compositionend') })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('<p>A文学</p>', 'A文学')
    await act(async () => { compose('compositionstart'); update('A文学pin'); update('A文学'); compose('compositionend') })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('resumes saving after a native window interrupts the Android IME without compositionend', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    mounted.push({ host, root })
    const ref = createRef<RichEditorHandle>()
    const onChange = vi.fn()
    await act(async () => {
      root.render(<AndroidManuscript scope="ime-resume" title="A" directory={null} tools={null}>
        <RichEditor ref={ref} className="sf-manuscript-editor" value="<p>A</p>" onChange={onChange} showToolbar={false} />
      </AndroidManuscript>)
    })
    const editor = ref.current!.getEditor()!
    const dom = editor.view.dom
    const input = (inputType: string, isComposing = false) =>
      dom.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, isComposing }))
    const edit = (tail: string) => editor.commands.setContent('<p>A</p><p></p><p>' + tail + '</p>')
    await act(async () => {
      dom.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      edit('ni')
      input('insertCompositionText', true)
      input('insertCompositionText')
      input('insertText', true)
      dom.dispatchEvent(new FocusEvent('blur'))
    })
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => {
      edit('你。')
      input('insertText')
    })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe('<p>A</p><p></p><p>你。</p>')
    await act(async () => {
      dom.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
      edit('你。文')
    })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange.mock.calls[1][0]).toBe('<p>A</p><p></p><p>你。文</p>')
  })

  it('初始化、载入正文和只读切换不产生作者编辑；作者主动清空正文仍通知保存', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    mounted.push({ host, root })
    const editorRef = createRef<RichEditorHandle>()
    const onChange = vi.fn()
    const draw = (value: string, disabled = false) => createElement(StrictMode, null,
      createElement(RichEditor, { ref: editorRef, value, disabled, onChange }))
    await act(async () => { root.render(draw('')) })
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => { root.render(draw('<p>已保存的正文</p>')) })
    expect(editorRef.current!.getPlainText()).toBe('已保存的正文')
    await act(async () => { root.render(draw('<p>已保存的正文</p>', true)) })
    await act(async () => { root.render(draw('<p>已保存的正文</p>')) })
    expect(onChange).not.toHaveBeenCalled()
    await act(async () => { editorRef.current!.getEditor()!.commands.clearContent() })
    expect(onChange).toHaveBeenCalledWith('<p></p>', '')
  })

  it('从单编辑器切换到双栏对照时不访问已销毁的 TipTap schema', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    mounted.push({ host, root })
    await act(async () => {
      root.render(createElement(StrictMode, null, createElement(CompareHarness)))
      await Promise.resolve()
    })
    await act(async () => {
      host.querySelector('button')!.click()
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(host.querySelectorAll('.tiptap-editor')).toHaveLength(2)
    expect(host.textContent).toContain('原稿')
    expect(host.textContent).toContain('改稿')
  })

  it('局部替换预演返回精确完整 HTML，且不修改编辑器当前正文', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    mounted.push({ host, root })
    const editorRef = createRef<RichEditorHandle>()
    await act(async () => {
      root.render(createElement(RichEditor, {
        ref: editorRef,
        value: '<p>雨落。<strong>阿澜握紧钥匙。</strong>她没有回头。</p>',
        onChange: () => {},
      }))
      await Promise.resolve()
    })
    const editor = editorRef.current!.getEditor()!
    const start = editor.state.doc.textContent.indexOf('阿澜') + 1
    const end = start + '阿澜握紧钥匙。'.length
    editor.commands.setTextSelection({ from: start, to: end })
    const before = editorRef.current!.getHTML()
    const snapshot = editorRef.current!.getSelectionSnapshot()
    const preview = editorRef.current!.previewRangeReplacement(start, end, '阿澜将冰凉的钥匙攥得更紧。')
    expect(snapshot).toMatchObject({ from: start, to: end, text: '阿澜握紧钥匙。', sourceHtml: before })
    expect(preview).toContain('<strong>阿澜将冰凉的钥匙攥得更紧。</strong>')
    expect(editorRef.current!.getHTML()).toBe(before)
  })
})
