import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useForeshadowStore } from '../../stores/foreshadow'
import type { Foreshadow, ForeshadowStatus, ForeshadowType, WorkspaceScope } from '../../lib/types'

import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'



const TYPE_EMOJI: Record<ForeshadowType, string> = {
  chekhov: '🔫', prophecy: '🔮', symbol: '🎭', character: '👤',
  dialogue: '💬', environment: '🌿', timeline: '⏰',
  'red-herring': '🐟', parallel: '🔄', callback: '↩️',
}

interface Props {
  onSelectForeshadow: (id: number) => void
  scope?: WorkspaceScope
}

export default function ForeshadowKanban({ onSelectForeshadow, scope }: Props) {
 const sfDisplayCopy=useSfDisplayCopy()
const STATUS_COLUMNS: { key: ForeshadowStatus; label: string; dot: string; accent: string; border: string }[] = [
  { key: 'planned', label: sfDisplayCopy.text("/source_5fd91b415919c3c18e8608a0"), dot: 'bg-text-muted', accent: 'text-text-primary', border: 'border-l-border' },
  { key: 'planted', label: sfDisplayCopy.text("/source_5aaeac5dda45e5f6ba45624a"), dot: 'bg-error', accent: 'text-text-primary', border: 'border-l-error' },
  { key: 'echoed', label: sfDisplayCopy.text("/source_0d597dd64fe1b7f9a7bbac29"), dot: 'bg-warning', accent: 'text-text-primary', border: 'border-l-warning' },
  { key: 'resolved', label: sfDisplayCopy.text("/source_414d25c63df11a35b092208b"), dot: 'bg-success', accent: 'text-text-primary', border: 'border-l-success' },
]

  const sfProjectCopy = useSfProjectCopy()

  const { foreshadows, updateStatus, loadedScope } = useForeshadowStore()
  const [error, setError] = useSfProjectMessageState('')
  const persistStatus = async (f: Foreshadow, status: ForeshadowStatus) => {
    try {
      await flushPendingEditsV1()
      await updateStatus(f.id!, status, { scope: scope ?? loadedScope ?? undefined, expected: { status: f.status } })
      setError('')
    } catch (error) { setError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_58108df1f46d840acb5175f8", '伏笔状态未保存，请重试。'))) }
  }

  const getColumnItems = (status: ForeshadowStatus) =>
    foreshadows.filter(f => f.status === status && (!scope || (f.projectId === scope.projectId && Reflect.get(f, 'workId') === scope.workId)))

  const handleAdvance = (f: Foreshadow) => {
    const flow: ForeshadowStatus[] = ['planned', 'planted', 'echoed', 'resolved']
    const idx = flow.indexOf(f.status)
    if (idx < flow.length - 1 && f.id) {
      void persistStatus(f, flow[idx + 1])
    }
  }

  const handleRevert = (f: Foreshadow) => {
    const flow: ForeshadowStatus[] = ['planned', 'planted', 'echoed', 'resolved']
    const idx = flow.indexOf(f.status)
    if (idx > 0 && f.id) {
      void persistStatus(f, flow[idx - 1])
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 pb-4 md:grid-cols-2 xl:grid-cols-4">
      {error && <p role="alert" className="col-span-full text-sm text-error">{error}</p>}
      {STATUS_COLUMNS.map(col => {
        const items = getColumnItems(col.key)
        return (
          <div key={col.key} className="min-w-0 overflow-hidden rounded-xl border border-border bg-bg-surface/70 shadow-theme-sm">
            {/* 列标题 */}
            <div className="flex items-center justify-between border-b border-border bg-bg-elevated/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${col.dot}`} />
                <span className={`text-sm font-semibold ${col.accent}`}>{col.label}</span>
              </div>
              <span className="rounded-full bg-bg-base px-2 py-0.5 text-xs text-text-muted">
                {items.length}
              </span>
            </div>

            {/* 卡片列表 */}
            <div className="min-h-[520px] space-y-3 px-3 py-4">
              {items.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border text-xs text-text-muted/50">
                  <SfProjectMessage id="/source_db86fccb6b81578497639caf" /></div>
              ) : (
                items.map(f => (
                  <div
                    key={f.id}
                    className={`group cursor-pointer rounded-lg border border-border border-l-2 ${col.border} bg-bg-elevated p-4 shadow-theme-sm transition hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-theme-md`}
                    onClick={() => onSelectForeshadow(f.id!)}
                  >
                    {/* 卡片标题 */}
                    <div className="flex items-start gap-2 mb-1.5">
                      <span className="text-sm shrink-0">{TYPE_EMOJI[f.type]}</span>
                      <span className="text-sm font-medium text-text-primary truncate">
                        {f.name}
                      </span>
                    </div>

                    {/* 描述 */}
                    {f.description && (
                      <p className="text-xs text-text-muted line-clamp-2 mb-2">
                        {f.description}
                      </p>
                    )}

                    {/* 操作按钮 */}
                    <div className="flex items-center justify-between opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleRevert(f) }}
                        disabled={f.status === 'planned'}
                        className="text-xs text-text-muted hover:text-text-primary disabled:opacity-20 disabled:cursor-default"
                        title={sfProjectCopy.text("/source_35aaea3d9653348e09476670")}
                      >
                        <SfProjectMessage id="/source_e7768c1961b8a4a7aed023ee" /></button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleAdvance(f) }}
                        disabled={f.status === 'resolved'}
                        className="text-xs text-accent hover:text-accent-hover disabled:opacity-20 disabled:cursor-default"
                        title={sfProjectCopy.text("/source_378e7e39b997dc4dedb2e4ae")}
                      >
                        <SfProjectMessage id="/source_ac5d4294bf6284fa9485909b" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
