import { useTranslation } from '../../i18n'
import { detailUiTranslator } from '../../i18n/detail-ui-source'
import { detailBatchProgressText } from '../../i18n/detail-ui'
import { formatNumber } from '../../i18n/format'
import { ChevronRight, Square, Zap } from 'lucide-react'
import type { BatchProgress } from '../../lib/ai/batch-detail-runner'
import type { DetailedOutline, OutlineNode } from '../../lib/types'
import { hasDetailedOutlinePlanV1 } from '../../lib/types/detailed-outline'

interface Props {
  chapters: OutlineNode[]
  detailedOutlines: DetailedOutline[]
  selectedNodeId: number | null
  batchProgress: BatchProgress | null
  onSelect: (nodeId: number) => void
  onBatchStart: () => void
  onBatchStop: () => void
  pendingNodeIds?: ReadonlySet<number>
  pendingStateUnknown?: boolean
}

export default function DetailedOutlineSidebar({
  chapters,
  detailedOutlines,
  selectedNodeId,
  batchProgress,
  onSelect,
  onBatchStart,
  onBatchStop,
  pendingNodeIds,
  pendingStateUnknown,
}: Props) {
  const { lang } = useTranslation(), u = detailUiTranslator(lang)
  const detailsByNode = new Map(detailedOutlines.map(detail => [detail.outlineNodeId, detail]))

  return (
    <div className="w-full max-h-44 md:max-h-none md:w-64 flex-shrink-0 border-b md:border-b-0 md:border-r border-border overflow-y-auto p-3">
      <h3 className="text-sm font-semibold text-text-primary mb-2 px-2">{u('selectChapter')}</h3>
      {chapters.length === 0 ? (
        <div className="text-xs text-text-muted px-2 py-4">{u('emptyChapters')}</div>
      ) : (
        <div className="space-y-0.5">
          {chapters.map(chapter => {
            const detail = detailsByNode.get(chapter.id!)
            const statusKey = pendingStateUnknown ? 'statusUnknown' : pendingNodeIds?.has(chapter.id!) ? 'statusPending'
              : detail?.lastUsedSummary !== undefined && detail.lastUsedSummary !== chapter.summary ? 'statusChanged'
                : hasDetailedOutlinePlanV1(detail) ? 'statusSaved' : 'statusUnplanned'
            const status = u(statusKey)
            return (
            <button
              key={chapter.id}
              aria-label={chapter.title}
              aria-description={status}
              onClick={() => { if (chapter.id != null) onSelect(chapter.id) }}
              aria-pressed={selectedNodeId === chapter.id}
              className={`w-full flex items-center gap-1.5 px-2 py-1.5 text-left text-sm rounded transition-colors ${
                selectedNodeId === chapter.id
                  ? 'bg-accent/10 text-accent'
                  : 'text-text-secondary hover:bg-bg-hover'
              }`}
            >
              <ChevronRight className="w-3 h-3 flex-shrink-0" />
              <span className="truncate flex-1">{chapter.title}</span>
              <span className={`shrink-0 text-[10px] ${statusKey === 'statusSaved' ? 'text-success' : statusKey === 'statusUnplanned' ? 'text-text-muted' : 'text-warning'}`} title={status}>{status}</span>
            </button>
          )})}
        </div>
      )}

      {chapters.length > 0 && (
        <div className="mt-3 px-2 space-y-2">
          {!batchProgress ? (
            <button
              onClick={onBatchStart}
              className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 bg-accent/10 text-accent text-xs rounded hover:bg-accent/20"
            >
              <Zap className="w-3.5 h-3.5" /> {u('batchGenerate')}
            </button>
          ) : (
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <div className="flex-1 h-1.5 bg-bg-base rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent rounded-full transition-all"
                    style={{ width: `${Math.round((batchProgress.completed / batchProgress.total) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] text-text-muted whitespace-nowrap">
                  {formatNumber(lang, batchProgress.completed)}/{formatNumber(lang, batchProgress.total)}
                </span>
                <button onClick={onBatchStop} className="p-0.5 text-error hover:text-error/80" title={u('stop')}>
                  <Square className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[10px] text-text-muted truncate">{detailBatchProgressText(lang, batchProgress)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
