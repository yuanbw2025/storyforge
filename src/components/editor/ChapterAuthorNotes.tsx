
import { editorUiTextV1, EditorUiErrorV1 } from '../../i18n/editor-ui'

import { getLang, useTranslation } from '../../i18n'
import { FileText } from 'lucide-react'
import type { Chapter, WorkspaceScope } from '../../lib/types'
import { useChapterStore } from '../../stores/chapter'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import AcknowledgedTextField from '../shared/AcknowledgedTextField'

/** Chapter prose keeps its own editor; this field uses the original notes writer. */
export default function ChapterAuthorNotes({ chapter, sourceScope }: { chapter: Chapter; sourceScope: WorkspaceScope | null }) {
  useTranslation()

  const localSave = useAuthorRecordSavesV1('chapters', chapter)
  const updateChapter = useChapterStore(state => state.updateChapter)
  return <div className="mt-3" aria-label={editorUiTextV1(getLang(), 'ChapterAuthorNotes_8f454757')}>
    <label className="mb-1 block text-xs text-text-muted"><FileText className="mr-1 inline h-3 w-3" />{editorUiTextV1(getLang(), 'ChapterAuthorNotes_d3734fff')}</label>
    <AcknowledgedTextField markdownRead label={editorUiTextV1(getLang(), 'ChapterAuthorNotes_d3734fff')} rows={2} value={chapter.notes} localSave={localSave('notes')} sourceScope={sourceScope}
      placeholder={editorUiTextV1(getLang(), 'ChapterAuthorNotes_a759ebf0')}
      className="w-full p-2 bg-bg-elevated border border-border rounded text-xs text-text-muted resize-y focus:outline-none focus:border-accent"
      onCommit={(value, _expected, intent) => {
        if (chapter.id == null) throw new EditorUiErrorV1('ChapterAuthorNotes_0656dbf6')
        if (!intent) return updateChapter(chapter.id, { notes: value })
        const { projectId, worldId, workId } = intent.expected.identity
        return updateChapter(chapter.id, { notes: value }, { scope: { projectId, worldId, workId }, confirmation: intent })
      }} />
  </div>
}
