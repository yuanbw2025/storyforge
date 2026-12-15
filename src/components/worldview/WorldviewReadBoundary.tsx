import { useState, type ReactNode } from 'react'
import { useWorldviewStore } from '../../stores/worldview'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import MasterFailure from '../agent/MasterFailure'

/** Preserve the previous readback while an explicit retry verifies current data. */
export default function WorldviewReadBoundary({ onRetry, children, ready = true }: { onRetry: () => Promise<void>; children: ReactNode; ready?: boolean }) {
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const { loading, loadError: error } = useWorldviewStore()
  const [retrying, setRetrying] = useState(false)
  const retry = async () => {
    if (retrying) return
    setRetrying(true)
    try { await onRetry() }
    catch { /* The store retains the read error and canonical values. */ }
    finally { setRetrying(false) }
  }
  return <>
    {error && <MasterFailure error={error} message={t('settingsReadIncomplete')} className="mb-3 rounded-lg border border-red-500/20 p-3 text-sm text-error">
      <button type="button" disabled={loading || retrying} className="ml-3 underline disabled:opacity-50" onClick={() => { void retry() }}>{t('settingsReadRetry')}</button>
    </MasterFailure>}
    <fieldset aria-label={t('settingsReadGuard')} disabled={!ready || loading || !!error} inert={!ready || loading || !!error} className="contents">{children}</fieldset>
  </>
}
