import { useState } from 'react'
import { useTranslation } from '../../../i18n'
import { usePromptStore } from '../../../stores/prompt'

/** Originals stay available to the library while an unsuccessful initialization blocks fallback generation. */
export default function PromptInitializationNotice() {
  const issue = usePromptStore(state => state.initializationIssue)
  const init = usePromptStore(state => state.init)
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  if (!issue) return null
  async function retry() {
    setBusy(true)
    try { await init() } catch { /* The store retains the localized issue and original rows. */ }
    finally { setBusy(false) }
  }
  return <div role="alert" className="m-3 rounded-lg border border-border bg-bg-surface p-3 text-sm text-text-primary">
    <p>{t(`promptLibrary.${issue}`)}</p>
    <button type="button" className="lf-action mt-2" disabled={busy} onClick={() => { void retry() }}>
      {t(busy ? 'promptLibrary.loading' : 'common.retry')}
    </button>
  </div>
}
