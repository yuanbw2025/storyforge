import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { Check, X } from 'lucide-react'
import { useRef, useState } from 'react'

export default function OutlinePreviewPanel({
  label,
  items,
  onConfirm,
  onCancel,
  canConfirm = true,
  disabledReason,
}: {
  label: string
  items: { title: string; summary: string }[]
  onConfirm: () => void | Promise<void>
  onCancel: () => void
  canConfirm?: boolean
  disabledReason?: string
}) {
  const pending = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const handleConfirm = async () => {
    if (pending.current || !canConfirm) return
    pending.current = true
    setSaving(true)
    setError('')
    try { await onConfirm() }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_e9012f54be225272ad8ddab2", '写入失败，请重试。'))) }
    finally { pending.current = false; setSaving(false) }
  }
  return (
    <div className="border border-accent/50 rounded-lg overflow-hidden">
      <div className="flex flex-wrap gap-2 items-center justify-between px-3 py-2 bg-accent/10">
        <span className="text-sm font-medium text-accent">{label}</span>
        <div className="flex gap-2">
          <button onClick={onCancel} disabled={saving}
            className="flex items-center gap-1 px-2 py-1 text-xs text-text-muted hover:text-text-primary rounded transition-colors"><SfProjectMessage id="/source_4ece11a7e5328a4013e6c55b" params={{p0: (<X className="w-3 h-3" />)}} /></button>
          <button onClick={() => { void handleConfirm() }} disabled={!canConfirm || saving}
            className="flex items-center gap-1 px-3 py-1 text-xs bg-accent text-white rounded hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            <Check className="w-3 h-3" /> {saving ? <SfProjectMessage2 id="/source_df13cc45bd2d4177874be3fc" /> : canConfirm ? <SfProjectMessage3 id="/source_f5b25a2f1e5d6ea20ea51453" /> : (disabledReason ?? <SfProjectMessage2 id="/source_15c463c8fa15260f632e4ea7" />)}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="px-3 py-2 text-xs text-error">{error}</p>}
      <div className="divide-y divide-border max-h-60 overflow-y-auto">
        {items.map((item, index) => (
          <div key={`${item.title}:${index}`} className="px-3 py-2 bg-bg-surface">
            <div className="text-sm font-medium text-text-primary">{item.title}</div>
            {item.summary && (
              <div className="text-sm leading-6 whitespace-pre-wrap break-words text-text-secondary mt-1">{item.summary}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
