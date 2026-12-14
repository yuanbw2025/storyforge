import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import {useTranslation} from '../../i18n'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import {useEffect, useState} from 'react'
import {liveQuery} from 'dexie'
import {Loader2} from 'lucide-react'
import type {WorkspaceScope} from '../../lib/types'
import {readChatRunProgressMessagesV1, type ChatRunProgressMessagesV1} from '../../lib/character-interaction/run-progress'

export default function RunProgress({scope, sessionId, runId, active}: {
  scope: WorkspaceScope; sessionId: number; runId: number; active: boolean
}) {
  const {lang} = useTranslation()

  const [value, setValue] = useState<ChatRunProgressMessagesV1 | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setValue(null); setUnavailable(false)
    const subscription = liveQuery(() => readChatRunProgressMessagesV1(scope, sessionId, runId)).subscribe({
      next: result => {setValue(result); setUnavailable(false)},
      error: () => {setValue(null); setUnavailable(true)},
    })
    return () => subscription.unsubscribe()
  }, [scope, sessionId, runId])
  const waiting = active && !unavailable && (!value || ['preparing', 'generation', 'response', 'review', 'review-result', 'ready', 'applied'].includes(value.phase))
  useEffect(() => {
    if (!waiting) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [waiting, value?.since])
  const seconds = value ? Math.max(0, Math.floor((now - value.since) / 1000)) : 0
  return <div data-testid="chat-run-progress" className="space-y-1 rounded border border-border bg-bg-base p-3 text-xs text-text-muted">
    <div role="status" className="flex items-center gap-2">
      {waiting && <Loader2 aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin" />}
      <span>{!active && <SfProjectMessage2 id="/source_a069c2c3358b0b4a2b96f1c5" />}{unavailable ? <SfProjectMessage2 id="/source_79ef9d41a1ba1d01d2453ec2" /> : value?.label.formatNative(lang) ?? <SfProjectMessage2 id="/source_6db1684a0235c36e49bcf8b5" />}</span>
    </div>
    {value && <p>{value.detail.formatNative(lang)}</p>}
    {waiting && value && <p aria-live="off"><SfProjectMessage id="/source_ee169f70d21f65777da6f5f9" params={{p0: (seconds < 60 ? getSfHelperCopy().text("/source_67d54f9c74b780b7c8b29102",{p0:(`${(seconds)}`)}) : getSfHelperCopy().text("/source_62179c078106076d90a02dcb",{p0:(`${(Math.floor(seconds / 60))}`),p1:(`${(seconds % 60)}`)}))}} /></p>}
    {!active && <p><SfProjectMessage id="/source_afab33ec7b7f8042b634d499" /></p>}
    {unavailable && <p><SfProjectMessage id="/source_e7d6e98375fc7c759bc2cfb4" /></p>}
  </div>
}
