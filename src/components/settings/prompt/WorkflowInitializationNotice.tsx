import { useState } from 'react'
import { useTranslation } from '../../../i18n'
import { useWorkflowStore } from '../../../stores/workflow'

/** A failed identity transaction retains readable originals and a localized retry. */
export default function WorkflowInitializationNotice() {
  const { t } = useTranslation()
  const issue = useWorkflowStore(state => state.initializationIssue)
  const loaded = useWorkflowStore(state => state.loaded)
  const init = useWorkflowStore(state => state.init)
  const diagnostic = useWorkflowStore(state => state.initializationDiagnostic)
  const [busy, setBusy] = useState(false)
  if (loaded && !issue) return null
  return <div role={issue ? 'alert' : 'status'} className="m-3 rounded border border-border p-3 text-sm">
    <p>{t(issue ? `workflowLibrary.${issue}` : 'workflowLibrary.loading')}</p>
    {issue && diagnostic && <details><summary>{t('startup.diagnostics')}</summary><pre data-i18n-original-diagnostic="workflow-initialization">{diagnostic}</pre></details>}
    {issue && <button type="button" disabled={busy} onClick={() => {
      setBusy(true)
      void init().catch(() => { /* Original rows and issue stay in the store. */ }).finally(() => setBusy(false))
    }}>{t(busy ? 'workflowLibrary.loading' : 'common.retry')}</button>}
  </div>
}
