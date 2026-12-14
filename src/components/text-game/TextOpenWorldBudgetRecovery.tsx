import { productionCommandError } from '../../i18n/production-command'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState } from 'react'
import {
  authorizeTextOpenWorldCreatorBudgetRecoveryV1,
  previewTextOpenWorldCreatorBudgetRecoveryV1,
} from '../../lib/product-production/service'
import type { WorkspaceScope } from '../../lib/types'

export default function TextOpenWorldBudgetRecovery(props: {
  scope: WorkspaceScope; productionId: number; buildId: number; disabled: boolean
  onAuthorized: () => Promise<void>
}) {
  const sfProjectCopy = useSfProjectCopy()

  const [prepared, setPrepared] = useState<Awaited<ReturnType<typeof previewTextOpenWorldCreatorBudgetRecoveryV1>> | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  async function preview() {
    setBusy(true); setError(''); setPrepared(null)
    try { setPrepared(await previewTextOpenWorldCreatorBudgetRecoveryV1(props)) }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { setBusy(false) }
  }
  async function authorize() {
    if (!prepared) return
    setBusy(true); setError('')
    try {
      const receipt = await authorizeTextOpenWorldCreatorBudgetRecoveryV1({ prepared })
      if (!receipt.ok) throw productionCommandError(receipt)
      setPrepared(null)
      await props.onAuthorized()
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { setBusy(false) }
  }
  const remaining = prepared?.targetPlan.tasks.filter(task => !task.reuse) ?? []
  const maximumCalls = remaining.reduce((sum, task) => sum + task.budgetReservation.modelCalls, 0)
  const maximumCost = remaining.some(task => task.budgetReservation.maximumCostUsd === null)
    ? null : remaining.reduce((sum, task) => sum + (task.budgetReservation.maximumCostUsd ?? 0), 0)
  return <section className="mt-4 rounded border border-warning/40 p-4" aria-label={sfProjectCopy.text("/source_1ce8889594336d562e5cd7f9")}>
    <p className="text-sm"><SfProjectMessage id="/source_29b4d923dc67e0ccd36ade7b" /></p>
    <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_62b6f62f16cbf77a43cd7e43" /></p>
    {!prepared && <button disabled={busy || props.disabled} onClick={() => void preview()} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_9f885601914c8eccc4e26aa8" /></button>}
    {prepared && <div className="mt-3 text-xs">
      <p><SfProjectMessage id="/source_cb7b6d8289f30c9926b1df31" params={{p0: (prepared.reuseTaskKeys.length), p1: (remaining.length)}} /></p>
      <p><SfProjectMessage id="/source_a0fe3b74849a0e68e207d8e5" params={{p0: (maximumCalls), p1: (maximumCost === null ? getSfHelperCopy().text("/source_86d04e56cb0fdba5b3281993") : `$${maximumCost.toFixed(2)}`)}} /></p>
      <button disabled={busy || props.disabled} onClick={() => void authorize()} className="mt-3 rounded bg-accent px-4 py-2 text-white disabled:opacity-40"><SfProjectMessage id="/source_e42d7e966da4b90cff8f6278" /></button>
    </div>}
    {busy && <p className="mt-2 text-xs" role="status"><SfProjectMessage id="/source_33cd571ecabf30d2f24b8c7c" /></p>}
    {error && <p className="mt-2 text-xs text-error" role="alert">{error}</p>}
  </section>
}
