import { editorUiTextV1 } from '../../i18n/editor-ui'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from '../../i18n'

export function useReviewLabels() {
  const { lang } = useTranslation()
  return {
    later: editorUiTextV1(lang, 'androidNovelLater'),
    review: editorUiTextV1(lang, 'androidNovelReview'),
    range: editorUiTextV1(lang, 'androidNovelRange'),
    select: editorUiTextV1(lang, 'androidNovelSelect'),
    paragraph: editorUiTextV1(lang, 'androidNovelParagraph'),
    cancel: editorUiTextV1(lang, 'androidNovelCancel'),
    unavailable: editorUiTextV1(lang, 'androidNovelUnavailable'),
  }
}

// Keep the editor and the original draft mounted. A system Back must never
// discard, confirm, or move the underlying work to a different chapter.
export function AndroidReview({ title, onBack, children }: {
  title: string; onBack: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const back = useRef(onBack)
  useLayoutEffect(() => { back.current = onBack })
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const close = (event: Event) => {
      const open = document.querySelectorAll('dialog[open]')
      if (!dialog.open || dialog !== open[open.length - 1]) return
      event.preventDefault()
      event.stopImmediatePropagation()
      back.current()
    }
    window.addEventListener('storyforge-novel-back', close)
    return () => {
      window.removeEventListener('storyforge-novel-back', close)
      dialog.close()
    }
  }, [])
  return <dialog ref={ref} aria-label={title} className="an-review"
    onCancel={event => { event.preventDefault(); onBack() }}>{children}</dialog>
}
