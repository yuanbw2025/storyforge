import { editorToastNoticeV1, editorDialogNoticeV1, editorNoticeV1, editorFailureNoticeV1 } from '../../i18n/editor-ui'
import { editorUiTextV1 } from '../../i18n/editor-ui'

import { getLang, useTranslation } from '../../i18n'
import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, Save, X } from 'lucide-react'
import type { RichEditorHandle } from './RichEditor'
import RichEditor from './RichEditor'
import { useBackupStore } from '../../stores/backup'
import { useChapterStore } from '../../stores/chapter'
import { useUserStyleStore } from '../../stores/user-style'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import { readProjectHeldItems } from '../../lib/consistency/held-items'
import { evaluateCompareDraftConsistency, saveComparePolishDraft } from '../../lib/editor/compare-polish-operation'
import { countWords, htmlToPlainText } from '../../lib/utils/html'
import type { EditorEntityReference } from '../../lib/editor/entity-reference'

interface Props {
  projectId: number
  chapterId: number
  chapterTitle: string
  worldGroupId?: number | null
  sourceHtml: string
  entityReferences?: readonly EditorEntityReference[]
  onSaved: (result: { html: string; plainText: string; wordCount: number }) => void
  onClose: () => void
}

export default function ComparePolishPanel({
  projectId,
  chapterId,
  chapterTitle,
  worldGroupId,
  sourceHtml,
  entityReferences = [],
  onSaved,
  onClose,
}: Props) {
  useTranslation()

  const [draftHtml, setDraftHtml] = useState(sourceHtml)
  const [saving, setSaving] = useState(false)
  const editorRef = useRef<RichEditorHandle>(null)
  const createSnapshot = useBackupStore(state => state.createSnapshot)
  const updateChapter = useChapterStore(state => state.updateChapter)
  const dialog = useDialog()
  const toast = useToast()
  const dirty = draftHtml !== sourceHtml
  const sourceWords = useMemo(() => countWords(htmlToPlainText(sourceHtml)), [sourceHtml])
  const draftWords = useMemo(() => countWords(htmlToPlainText(draftHtml)), [draftHtml])

  useBeforeUnload(dirty)

  const close = async () => {


    if (dirty) {
      const confirmed = await dialog.confirm({
        title: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_c9ea8c2a'), getLang),
        message: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_6bab4202'), getLang),
        confirmText: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_70403791'), getLang),
        tone: 'danger',
      })
      if (!confirmed) return
    }
    onClose()
  }

  const save = async () => {


    if (!dirty || saving) return
    const html = editorRef.current?.getHTML() ?? draftHtml
    const plain = editorRef.current?.getPlainText() ?? htmlToPlainText(html)
    if (!plain.trim()) {
      await dialog.alert({ title: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_e6fce6be'), getLang), message: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_3fcb8620'), getLang) })
      return
    }

    setSaving(true)
    try {
      const heldItems = await readProjectHeldItems(projectId, chapterId, worldGroupId)
      const findings = evaluateCompareDraftConsistency(html, heldItems)
      if (findings.length > 0) {
        const examples = findings.slice(0, 3).map(item => `“${item.quote}”`).join('\n')
        const proceed = await dialog.confirm({
          title: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_3f666514', { p0: String(findings.length) }), getLang),
          message: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_4d75454a', { p0: String(examples) }), getLang),
          confirmText: editorDialogNoticeV1(editorNoticeV1('ComparePolishPanel_35ffbf4f'), getLang),
        })
        if (!proceed) return
      }

      const result = await saveComparePolishDraft({
        projectId,
        chapterId,
        chapterTitle,
        draftHtml: html,
        createSnapshot,
        updateChapter,
      })
      let capturedStyleSample = false
      try {
        capturedStyleSample = await useUserStyleStore.getState().captureRevisionPair(projectId, {
          sourceChapterId: chapterId,
          chapterTitle,
          beforeText: sourceHtml,
          afterText: result.html,
        }) != null
      } catch (captureError) {
        // 文风样本是正文保存后的衍生数据，失败不得回滚已经完成的章节保存。
        console.warn(editorUiTextV1('en', 'ComparePolishPanel_5b184f58'), captureError)
      }
      setDraftHtml(result.html)
      onSaved(result)
      toast.success(editorToastNoticeV1(capturedStyleSample
        ? editorNoticeV1('ComparePolishPanel_44b130b5')
        : editorNoticeV1('ComparePolishPanel_4252ae30'), getLang))
      onClose()
    } catch (error) {
      toast.error(editorToastNoticeV1(editorNoticeV1('ChapterEditorHeader_6ba723c9', { p0: error instanceof Error ? editorFailureNoticeV1(error) : String(error) }), getLang))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label={editorUiTextV1(getLang(), 'ChapterEditorHeader_cf741721')} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h3 className="text-sm font-semibold text-text-primary">{editorUiTextV1(getLang(), 'ComparePolishPanel_debe17f0')}{chapterTitle}</h3>
          <p className="mt-1 text-xs text-text-muted">{editorUiTextV1(getLang(), 'ComparePolishPanel_b1cf0ec0')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { void save() }}
            disabled={!dirty || saving}
            className="inline-flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? editorUiTextV1(getLang(), 'ChapterEditorHeader_917b1c1f') : editorUiTextV1(getLang(), 'ComparePolishPanel_c4885124')}
          </button>
          <button
            type="button"
            onClick={() => { void close() }}
            title={editorUiTextV1(getLang(), 'ComparePolishPanel_8343bb61')}
            aria-label={editorUiTextV1(getLang(), 'ComparePolishPanel_8343bb61')}
            className="rounded p-1.5 text-text-muted hover:bg-bg-hover hover:text-text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-text-secondary">{editorUiTextV1(getLang(), 'ComparePolishPanel_0244b989')}</span>
            <span className="text-text-muted">{sourceWords.toLocaleString(getLang())} {editorUiTextV1(getLang(), 'ChapterEditor_c55038b2')}</span>
          </div>
          <RichEditor
            value={sourceHtml}
            onChange={() => {}}
            disabled
            showToolbar={false}
            minHeight={560}
            className="sf-manuscript-editor bg-bg-surface"
          />
        </div>

        <div className="min-w-0">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-text-secondary">{editorUiTextV1(getLang(), 'ComparePolishPanel_82acb40e')}</span>
            <span className="text-text-muted">{draftWords.toLocaleString(getLang())} {editorUiTextV1(getLang(), 'ChapterEditor_c55038b2')}</span>
          </div>
          <RichEditor
            ref={editorRef}
            value={draftHtml}
            onChange={html => setDraftHtml(html)}
            placeholder={editorUiTextV1(getLang(), 'ComparePolishPanel_2d1daee2')}
            minHeight={560}
            className="sf-manuscript-editor"
            entityReferences={entityReferences}
          />
        </div>
      </div>

      <p className="flex items-start gap-1.5 text-[11px] leading-5 text-text-muted">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
        {editorUiTextV1(getLang(), 'ComparePolishPanel_a2c0bd28')}</p>
    </section>
  )
}
