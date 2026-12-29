import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from '../../i18n'

const labels = {
  'zh-CN': ['稍后处理', '查看候选稿', '本次修改范围', '请先选择要修改的正文', '请选择原文或将光标放入要修改的段落', '取消', '尚未收到可采纳的候选，请先核对任务状态。'],
  en: ['Later', 'Review draft', 'Text to change', 'Select the text to edit first', 'Select text or place the cursor in a paragraph', 'Cancel', 'No draft available. Check the task status first.'],
  fr: ['Plus tard', 'Voir la proposition', 'Texte à modifier', 'Sélectionnez le texte à modifier', 'Sélectionnez le texte ou placez le curseur dans un paragraphe', 'Annuler', 'Aucune proposition. Vérifiez d’abord la tâche.'],
  de: ['Später', 'Entwurf prüfen', 'Zu bearbeitender Text', 'Zuerst Text auswählen', 'Text auswählen oder den Cursor in einen Absatz setzen', 'Abbrechen', 'Kein Entwurf vorhanden. Bitte Aufgabenstatus prüfen.'],
  es: ['Más tarde', 'Ver propuesta', 'Texto a modificar', 'Primero selecciona el texto', 'Selecciona texto o sitúa el cursor en un párrafo', 'Cancelar', 'No hay borrador. Comprueba el estado de la tarea.'],
  it: ['Più tardi', 'Vedi proposta', 'Testo da modificare', 'Seleziona prima il testo', 'Seleziona il testo o posiziona il cursore in un paragrafo', 'Annulla', 'Nessuna proposta. Controlla lo stato dell’attività.'],
}

export function useReviewLabels() {
  const [later, review, range, select, paragraph, cancel, unavailable] = labels[useTranslation().lang] ?? labels.en
  return { later, review, range, select, paragraph, cancel, unavailable }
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
