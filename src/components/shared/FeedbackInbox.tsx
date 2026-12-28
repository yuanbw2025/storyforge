import { useTranslation } from '../../i18n'
import { clientFeedbackText, type ClientFeedbackKey } from '../../i18n/client-feedback'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { APP_BUILD_ID } from '../../lib/version'
import { clientMetadata } from '../../lib/feedback/client-support'
import { feedbackBuildMessage, feedbackStageLabel } from '../../lib/feedback/followup-contract'
import { feedbackSnapshot, subscribeFeedback, rememberFeedbackNotices } from '../../lib/feedback/followup-storage'
import { installFeedbackFollowup, readFeedbackProgress, refreshFeedbacks, removeExpiredFeedback, stopFeedbackFollowup } from '../../lib/feedback/followup-service'

const button = 'rounded border border-border px-3 py-2 disabled:opacity-50'
function subscribeConnectivity(listener: () => void) {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}
const connectivitySnapshot = () => navigator.onLine
export default function FeedbackInbox({ monitor = false }: { monitor?: boolean }) {
  const { lang } = useTranslation()
  const text = (key: ClientFeedbackKey, params?: { count?: number; receipt?: string; tag?: string }) => clientFeedbackText(lang, key, params)
  const { entries, error: storageError } = useSyncExternalStore(subscribeFeedback, feedbackSnapshot)
  const online = useSyncExternalStore(subscribeConnectivity, connectivitySnapshot)
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<ClientFeedbackKey | null>(null)
  const [notice, setNotice] = useState(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const unread = entries.filter(row => row.state === 'active' && row.progress && row.progress.revision > row.readRevision).length
  useEffect(() => {
    if (!monitor) return
    const fresh = entries.filter(row => row.state === 'active' && row.progress && row.progress.revision > row.readRevision && row.progress.revision > row.notifiedRevision)
    if (!fresh.length) return
    void rememberFeedbackNotices(fresh.map(row => ({ id: row.id, revision: row.progress!.revision })))
      .then(() => { if (mounted.current) setNotice(true) })
      .catch(() => { if (mounted.current) setError('noticeSaveFailed') })
  }, [entries, monitor])
  useEffect(() => {
    if (!monitor) return
    const stop = installFeedbackFollowup(() => setError('progressReadFailed'))
    return stop
  }, [monitor])
  const act = async (action: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true); setError(null)
    try { await action() } catch { setError('actionFailed') }
    finally { setBusy(false) }
  }
  return <>
    {!monitor && <button type="button" className={button} onClick={() => setOpen(value => !value)}>{text('myFeedback')}{unread ? text('unreadSuffix', { count: unread }) : ''}</button>}
    {monitor && notice && !open && unread > 0 && <aside role="status" className="fixed top-4 right-4 z-50 max-w-sm rounded-lg border border-border bg-bg-surface p-4 text-text-primary shadow-lg">
      <p>{text('unreadNotice', { count: unread })}</p><button type="button" className={button} onClick={() => setOpen(true)}>{text('viewFeedback')}</button>
      <button type="button" className={button} onClick={() => setNotice(false)}>{text('later')}</button>
    </aside>}
    {open && <section role="dialog" aria-label={text('myFeedback')} aria-modal="false" className={monitor ? 'fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[80vh] max-w-2xl overflow-auto rounded-lg border border-border bg-bg-surface p-4 text-text-primary shadow-lg' : 'mt-4 rounded border border-border p-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">{text('myFeedback')}</h2><button type="button" className={button} onClick={() => setOpen(false)}>{text('close')}</button></div>
      <p className="my-3 text-sm text-text-muted">{text('inboxHelp')}</p>
      <button type="button" disabled={busy || !online} className={button} onClick={() => void act(() => refreshFeedbacks(true))}>{busy ? text('checking') : text('checkProgress')}</button>
      {!online && <p role="status">{text('offline')}</p>}
      {(error || storageError) && <p role="alert">{text(error ?? 'storageReadFailed')}</p>}
      {!entries.length && !storageError && <p className="mt-3">{text('emptyInbox')}</p>}
      <ul className="space-y-3">{entries.map(row => <li key={row.id} className="mt-3 rounded border border-border p-3">
        <h3 className="font-medium">{row.title || text('submittedFeedback')}</h3>
        <p className="break-all text-xs text-text-muted">{text('receipt', { receipt: row.id })}</p>
        <p>{row.state === 'pending' ? text('pending') : row.state === 'revoking' ? text('revoking') : row.state === 'unavailable' ? text('unavailable') : feedbackStageLabel(row.progress?.stage ?? 'accepted', lang)}</p>
        {row.progress && <><p className="whitespace-pre-wrap">{row.progress.message}</p><p className="text-sm">{feedbackBuildMessage(row.progress, APP_BUILD_ID, clientMetadata().distribution, clientMetadata().platform, lang)}</p>
          {row.progress.issueUrl && <a className="underline" href={row.progress.issueUrl} target="_blank" rel="noopener noreferrer">{text('publicIssue')}</a>}
          {row.progress.release && <a className="ml-3 underline" href={row.progress.release.url} target="_blank" rel="noopener noreferrer">{text('release', { tag: row.progress.release.tag })}</a>}</>}
        {row.failures >= 5 && <p role="status">{text('checksPaused')}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {row.progress && row.state === 'active' && row.progress.revision > row.readRevision && <button type="button" className={button} disabled={busy} onClick={() => void act(() => readFeedbackProgress(row.id, { displayedRevision: row.progress?.revision }))}>{text('markRead')}</button>}
          {row.state === 'unavailable' ? <button type="button" className={button} disabled={busy} onClick={() => void act(() => removeExpiredFeedback(row.id))}>{text('clearRecord')}</button>
            : <button type="button" className={button} disabled={busy || row.state === 'revoking'} onClick={() => void act(() => stopFeedbackFollowup(row.id))}>{text('stopFollowup')}</button>}
        </div>
      </li>)}</ul>
    </section>}
  </>
}
