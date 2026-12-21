import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { getClientBridge, type ClientBridge, type ClientUpdateState } from '../../lib/platform/client-updates'
import { useTranslation } from '../../i18n'
import { clientErrorKey, nativeClientText, type NativeClientKey } from '../../i18n/native-client'

/** Native channels only. No user projects, API keys or manuscripts enter update requests. */
export default function ClientUpdatePanel({ notice = false }: { notice?: boolean }) {
  const { lang } = useTranslation()
  const text = (key: NativeClientKey, params?: Record<string, string | number>) => nativeClientText(lang, key, params)
  const [bridge, setBridge] = useState<ClientBridge>()
  const [state, setState] = useState<ClientUpdateState>()
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    void getClientBridge().then(async client => {
      if (!client || !active) return
      setBridge(client)
      const off = await client.subscribe(next => { if (active) setState(next) })
      if (!active) { off(); return }
      unsubscribe = off
      setState(await client.getState())
      if (notice) timer = setTimeout(() => { void client.check().then(next => { if (active) setState(next) }).catch(() => {}) }, 15_000)
    }).catch(() => {})
    return () => { active = false; unsubscribe?.(); clearTimeout(timer) }
  }, [notice])
  if (!bridge || !state || (notice && (dismissed || !['available', 'downloading', 'downloaded'].includes(state.status)))) return null
  const busy = ['checking', 'downloading'].includes(state.status)
  const run = async (action: 'check' | 'download' | 'install') => {
    try {
      if (action === 'install') {
        const { flushPendingEditsV1 } = await import('../../lib/authoring/pending-edit-coordinator')
        await flushPendingEditsV1()
      }
      setState(await bridge[action]())
    } catch { setState({ ...state, status: 'error', error: undefined, errorKey: 'actionFailed' }) }
  }
  const errorKey = clientErrorKey(state.error, state.errorKey)
  return <section aria-label={text('panelLabel')} className={notice
    ? 'fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-border bg-bg-surface p-4 shadow-xl'
    : 'mb-6 rounded-xl border border-border bg-bg-surface p-4'}>
    <h3 className="text-sm font-semibold text-text-primary">{text('panelTitle', { version: state.currentVersion })}</h3>
    <p className="my-2 text-xs text-text-secondary" role="status">
      {state.status === 'idle' && text('idle')}
      {state.status === 'checking' && text('checking')}
      {state.status === 'current' && text('current')}
      {state.status === 'available' && text('available', { version: state.version ?? '' })}
      {state.status === 'downloading' && text('downloading', { version: state.version ?? '', progress: state.progress ?? 0 })}
      {state.status === 'downloaded' && (state.updateOutcome === 'busy'
        ? <SfProjectMessage id="/source_b6ef92609226cbcc4e0bc7b3" />
        : text('downloaded', { version: state.version ?? '' }))}
      {state.status === 'error' && text(errorKey ?? 'unknownError')}
    </p>
    <div className="flex flex-wrap gap-2">
      <button className="lf-action" disabled={busy} onClick={() => void run('check')}>{text('check')}</button>
      {state.status === 'available' && <button className="lf-action" onClick={() => void run('download')}>{text('downloadUpdate')}</button>}
      {state.status === 'downloaded' && <button className="lf-action" onClick={() => void run('install')}>{text('installUpdate')}</button>}
      {notice && <button className="lf-action" onClick={() => setDismissed(true)}>{text('later')}</button>}
    </div>
    {state.status === 'error' && !errorKey && state.error && <details className="mt-2 text-xs text-text-muted"><summary>{text('diagnostics')}</summary><pre className="overflow-auto whitespace-pre-wrap" data-i18n-original-diagnostic="client-update">{state.error}</pre></details>}
    {!notice && <p className="mt-2 text-xs text-text-muted">{text('backupAdvice')}</p>}
  </section>
}
