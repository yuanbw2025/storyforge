import { Columns2, Eye, Loader2, Save } from 'lucide-react'
import type { ChapterStatus } from '../../lib/types'
import { CHAPTER_STATUS_VALUES } from '../../lib/types/outline'

const STATUS_LABELS: Record<ChapterStatus, string> = {
  outline: '仅大纲', draft: '初稿', revised: '已修改', polished: '已润色', final: '定稿',
}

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
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 sm:px-6 py-3">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <div className="min-w-0 basis-full sm:basis-auto">
          <p className="text-[11px] uppercase tracking-[0.18em] text-text-muted">
            创作区 · 正文
          </p>
          <h2 className="font-serif text-xl font-semibold text-text-primary">{title}</h2>
        </div>
        <span className="rounded-full border border-border bg-bg-elevated px-2.5 py-1 text-xs text-text-muted">
          {wordCount.toLocaleString()} 字
        </span>
        <select
          aria-label="章节状态"
          value={status}
          onChange={event => onStatusChange(event.target.value as ChapterStatus)}
          title="章节状态会决定该章是否可用于文风学习"
          className={`text-xs px-2 py-1 rounded border border-transparent focus:outline-none focus:border-accent cursor-pointer ${STATUS_STYLE[status]}`}
        >
          {CHAPTER_STATUS_VALUES.map(value => (
            <option key={value} value={value}>{STATUS_LABELS[value]}</option>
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
          <Eye className="w-3.5 h-3.5" /> 上下文
        </button>
        <button
          type="button"
          onClick={onOpenCompare}
          disabled={!canCompare}
          className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-accent disabled:opacity-40"
        >
          <Columns2 className="h-3.5 w-3.5" /> 对照润色
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saveDisabled || saving}
          title={saveError ? `保存失败：${saveError}` : undefined}
          className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs hover:bg-bg-hover disabled:cursor-not-allowed disabled:opacity-40 ${
            saveError ? 'text-error' : isSaved ? 'text-success' : 'text-text-muted hover:text-accent'
          }`}
        >
          {saving
            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : <Save className="w-3.5 h-3.5" />}
          {saving ? '保存中...' : saveError ? '保存失败' : isSaved ? '已保存' : '保存'}
        </button>
      </div>
    </div>
  )
}
