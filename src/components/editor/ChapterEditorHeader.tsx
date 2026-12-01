
import { editorUiTextV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
import { Columns2, Eye, Loader2, Save } from 'lucide-react'
import type { ChapterStatus } from '../../lib/types'

const STATUS_OPTIONS = (ownedLocale: LangCode): { value: ChapterStatus; label: string }[] => ([
  { value: 'outline', label: editorUiTextV1(ownedLocale, 'ChapterEditorHeader_0db41c9d') },
  { value: 'draft', label: editorUiTextV1(ownedLocale, 'ChapterEditorHeader_32820769') },
  { value: 'revised', label: editorUiTextV1(ownedLocale, 'ChapterEditorHeader_682d211b') },
  { value: 'polished', label: editorUiTextV1(ownedLocale, 'ChapterEditorHeader_9989106e') },
  { value: 'final', label: editorUiTextV1(ownedLocale, 'ChapterEditorHeader_d30238cc') },
])

const STATUS_STYLE: Record<ChapterStatus, string> = {
  outline: 'bg-bg-elevated text-text-muted',
  draft: 'bg-warning/10 text-warning',
  revised: 'bg-info/10 text-info',
  polished: 'bg-accent/10 text-accent',
  final: 'bg-success/10 text-success',
}

interface Props {
  title: string
  wordCount: number
  status: ChapterStatus
  showContext: boolean
  canCompare: boolean
  saveDisabled: boolean
  saving: boolean
  saveError: string
  isSaved: boolean
  onStatusChange: (status: ChapterStatus) => void
  onToggleContext: () => void
  onOpenCompare: () => void
  onSave: () => void
}

export default function ChapterEditorHeader({
  title,
  wordCount,
  status,
  showContext,
  canCompare,
  saveDisabled,
  saving,
  saveError,
  isSaved,
  onStatusChange,
  onToggleContext,
  onOpenCompare,
  onSave,
}: Props) {
  useTranslation()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-6 py-3">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <div className="min-w-0 basis-full sm:basis-auto">
          <p className="text-[11px] uppercase tracking-[0.18em] text-text-muted">
            {editorUiTextV1(getLang(), 'ChapterEditorHeader_7f0fdf79')}</p>
          <h2 className="font-serif text-xl font-semibold text-text-primary">{title}</h2>
        </div>
        <span className="rounded-full border border-border bg-bg-elevated px-2.5 py-1 text-xs text-text-muted">
          {editorUiTextV1(getLang(), 'editorCharacterCount', { count: wordCount })}</span>
        <select
          aria-label={editorUiTextV1(getLang(), 'ChapterEditorHeader_471fa5e0')}
          value={status}
          onChange={event => onStatusChange(event.target.value as ChapterStatus)}
          title={editorUiTextV1(getLang(), 'ChapterEditorHeader_18ebdbd7')}
          className={`text-xs px-2 py-1 rounded border border-transparent focus:outline-none focus:border-accent cursor-pointer ${STATUS_STYLE[status]}`}
        >
          {STATUS_OPTIONS(getLang()).map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleContext}
          aria-pressed={showContext}
          className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary"
        >
          <Eye className="w-3.5 h-3.5" /> {editorUiTextV1(getLang(), 'ChapterEditorHeader_6fc38ef3')}</button>
        <button
          type="button"
          onClick={onOpenCompare}
          disabled={!canCompare}
          className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-accent disabled:opacity-40"
        >
          <Columns2 className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'ChapterEditorHeader_cf741721')}</button>
        <button
          type="button"
          onClick={onSave}
          disabled={saveDisabled || saving}
          title={saveError ? editorUiTextV1(getLang(), 'ChapterEditorHeader_6ba723c9', { p0: String(saveError) }) : undefined}
          className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs hover:bg-bg-hover disabled:cursor-not-allowed disabled:opacity-40 ${
            saveError ? 'text-error' : isSaved ? 'text-success' : 'text-text-muted hover:text-accent'
          }`}
        >
          {saving
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <Save className="w-3.5 h-3.5" />}
          {saving ? editorUiTextV1(getLang(), 'ChapterEditorHeader_917b1c1f') : saveError ? editorUiTextV1(getLang(), 'ChapterEditorHeader_6309a3bb') : isSaved ? editorUiTextV1(getLang(), 'ChapterEditor_1bd91a7d') : editorUiTextV1(getLang(), 'ChapterEditorHeader_a3030bf8')}
        </button>
      </div>
    </div>
  )
}
