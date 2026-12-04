import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useState, useSyncExternalStore } from 'react'
import { ScrollText } from 'lucide-react'
import { getLogs, subscribeLogs, clearLogs } from '../../lib/ai/logger'
import AIConnectionLogPanel from './AIConnectionLogPanel'

/** Mounted only by the explicit development settings entry. */
export default function AIConnectionDeveloperTools() {
  const [showLogs, setShowLogs] = useState(false)
  const logs = useSyncExternalStore(subscribeLogs, getLogs)
  return <>
    <button onClick={() => setShowLogs(!showLogs)} aria-pressed={showLogs}
      className="flex items-center gap-1.5 px-3 py-2 text-text-muted hover:text-text-secondary text-sm transition-colors"><SfProjectMessage id="/source_4a8ec0039eca62cb71f2f928" params={{p0: (<ScrollText className="w-4 h-4" />), p1: (logs.length > 0 && `(${logs.length})`)}} /></button>
    {showLogs && <AIConnectionLogPanel logs={logs} onClear={clearLogs} />}
  </>
}
