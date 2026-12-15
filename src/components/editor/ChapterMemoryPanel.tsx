
import { editorUiTextV1 } from '../../i18n/editor-ui'

import { getLang, useTranslation } from '../../i18n'
import { FileText } from 'lucide-react'
import type { ChapterPlanReconciliation } from '../../lib/types'
import ReconciliationTable, { type ReconciliationActionMap } from './ReconciliationTable'

interface Props {
  summary?: string
  hasText: boolean
  memoryBusy: boolean
  chapterTitle?: string
  nextChapterTitle?: string
  reconciliation?: ChapterPlanReconciliation
  reconciliationCurrent: boolean
  onGenerateMemory: () => void
  onSaveReconciliation?: (actions: ReconciliationActionMap) => Promise<void>
  onForeshadowReconciliation?: (item: { section: string; index: number; text: string }) => Promise<void>
}

export default function ChapterMemoryPanel({
  summary,
  hasText,
  memoryBusy,
  chapterTitle = '',
  nextChapterTitle,
  reconciliation,
  reconciliationCurrent,
  onGenerateMemory,
  onSaveReconciliation,
  onForeshadowReconciliation,
}: Props) {
  useTranslation()

  const reconciliationStale = reconciliation
    && !reconciliationCurrent
    && (reconciliation.reviewStatus === 'pending' || reconciliation.reviewStatus === 'confirmed-constraint')

  return (
    <>
      {(summary || hasText) && (
        <div className="mb-3 p-3 bg-bg-elevated border border-border rounded-lg">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-text-muted">{editorUiTextV1(getLang(), 'ChapterMemoryPanel_1c59d118')}</p>
            <button
              type="button"
              onClick={onGenerateMemory}
              disabled={!hasText || memoryBusy}
              title={editorUiTextV1(getLang(), 'ChapterMemoryPanel_1efe3ce1')}
              className="flex items-center gap-1 text-xs text-text-muted hover:text-accent disabled:opacity-50 transition-colors"
            >
              <FileText className="w-3 h-3" />
              {memoryBusy ? editorUiTextV1(getLang(), 'EmotionBeatCard_51d3629e') : summary ? editorUiTextV1(getLang(), 'ChapterMemoryPanel_a62e3ba6') : editorUiTextV1(getLang(), 'ChapterMemoryPanel_9509753e')}
            </button>
          </div>
          {summary
            ? <p className="text-sm text-text-secondary">{summary}</p>
            : <p className="text-xs text-text-muted/60">{editorUiTextV1(getLang(), 'ChapterMemoryPanel_1bcb27fb')}</p>}
        </div>
      )}

      {/* Stale Reconciliation Warning */}
      {reconciliationStale && (
        <div className="mb-3 px-3 py-2 text-xs text-text-muted bg-bg-elevated border border-border rounded-lg">
          {editorUiTextV1(getLang(), 'ChapterMemoryPanel_1a16271f')}</div>
      )}

      {/* 新逐条对账契约；已处理历史仅供回看，不再作为当前下游约束。 */}
      {reconciliation && onSaveReconciliation && onForeshadowReconciliation && (
        reconciliationCurrent
        || reconciliation.reviewStatus === 'applied-outline'
        || reconciliation.reviewStatus === 'dismissed'
      ) && (
        <div className="mb-3 space-y-2">
          {!reconciliationCurrent && (
            <p className="rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs text-orange-300">
              {editorUiTextV1(getLang(), 'ChapterMemoryPanel_fa288419')}</p>
          )}
          <ReconciliationTable
            reconciliation={reconciliation}
            chapterTitle={chapterTitle}
            nextChapterTitle={nextChapterTitle}
            onSave={onSaveReconciliation}
            onForeshadow={onForeshadowReconciliation}
          />
        </div>
      )}

    </>
  )
}
