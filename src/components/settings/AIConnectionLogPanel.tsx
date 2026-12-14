import { useTranslation } from '../../i18n'
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { Trash2 } from 'lucide-react'
import { formatLog, type AILogEntry } from '../../lib/ai/logger'

interface Props {
  logs: AILogEntry[]
  onClear: () => void
}

export default function AIConnectionLogPanel({ logs, onClear }: Props) {
  const { lang } = useTranslation()
  return (
    <div className="bg-bg-surface border border-border rounded-xl p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_7e19efd89fe6aecfc7b8f385" /></h3>
        <button onClick={onClear} className="flex items-center gap-1 text-xs text-text-muted hover:text-text-secondary"><SfProjectMessage id="/source_209f7587cbc285a9e6a8176c" params={{p0: (<Trash2 className="w-3 h-3" />)}} /></button>
      </div>
      <div className="max-h-[200px] overflow-y-auto space-y-1 font-mono text-xs">
        {logs.length === 0 ? (
          <p className="text-text-muted"><SfProjectMessage id="/source_336320310d99797d4ee1c044" /></p>
        ) : (
          logs.map(log => (
            <pre key={log.id} className="text-text-secondary whitespace-pre-wrap break-all">{formatLog(log, lang)}</pre>
          ))
        )}
      </div>
    </div>
  )
}
