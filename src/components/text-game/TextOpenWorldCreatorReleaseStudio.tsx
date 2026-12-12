import { getProjectCopy as getSfPendingCopy } from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createLatestSnapshotReadQueue } from './latest-snapshot-read'
import { CheckCircle2, LoaderCircle, Rocket, ShieldCheck } from 'lucide-react'
import type { WorkspaceScope } from '../../lib/types'
import {
  prepareTextOpenWorldCreatorReleaseV1,
  publishTextOpenWorldCreatorReleaseV1,
  type PreparedTextOpenWorldCreatorPublicationV1,
  type TextOpenWorldCreatorPublicationAcknowledgementV1,
} from '../../lib/open-world/creator-release'
import type { ProductProductionPublishReceiptV1 } from '../../lib/product-production/adoption'

const EMPTY_ACKNOWLEDGEMENT: TextOpenWorldCreatorPublicationAcknowledgementV1 = {
  sourceAndRightsReviewed: false,
  buildAndQualityReviewed: false,
  immutableReleaseReviewed: false,
  publishNow: false,
}



function compactHash(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-6)}`
}

export default function TextOpenWorldCreatorReleaseStudio(props: {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  refreshToken: string
  disabled?: boolean
  onPublished: (receipt: ProductProductionPublishReceiptV1) => void | Promise<void>
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const ACKNOWLEDGEMENT_ROWS: Array<{
  key: keyof TextOpenWorldCreatorPublicationAcknowledgementV1
  label: string
  description: string
}> = [
  { key: 'sourceAndRightsReviewed', label: sfDisplayCopy.text("/source_3272b4d9491470350b0c5cf2"), description: sfDisplayCopy.text("/source_3b2ca99dc85d35eaa752db5d") },
  { key: 'buildAndQualityReviewed', label: sfDisplayCopy.text("/source_87a15b0b86bb97ed453b29fc"), description: sfDisplayCopy.text("/source_34dae1877228c191fa33f925") },
  { key: 'immutableReleaseReviewed', label: sfDisplayCopy.text("/source_9a1c269fdd0f2ba517f4a072"), description: sfDisplayCopy.text("/source_96efa9c8216d13e6fe158a02") },
  { key: 'publishNow', label: sfDisplayCopy.text("/source_d6b1e0b2b750b16a6f99638e"), description: sfDisplayCopy.text("/source_140316e5976675ba2a23f2e3") },
]

  const sfProjectCopy = useSfProjectCopy()

  const [prepared, setPrepared] = useState<PreparedTextOpenWorldCreatorPublicationV1 | null>(null)
  const [releaseLabel, setReleaseLabel] = useState('')
  const [acknowledgement, setAcknowledgement] = useState(EMPTY_ACKNOWLEDGEMENT)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const [receipt, setReceipt] = useState<ProductProductionPublishReceiptV1 | null>(null)
  const loadGeneration = useRef(0)
  const readQueue = useRef(createLatestSnapshotReadQueue())
  const authorizationNonce = useRef(crypto.randomUUID())

  const load = useCallback(() => {
    const generation = ++loadGeneration.current
    setLoading(true)
    setError('')
    return readQueue.current.enqueue(async isCurrent => {
      try {
        const next = await prepareTextOpenWorldCreatorReleaseV1({
          scope: props.scope, productionId: props.productionId, expectedBuildId: props.buildId,
        })
        if (!isCurrent() || generation !== loadGeneration.current) return
        setPrepared(next)
        setReleaseLabel(`${next.title} v${next.releaseVersion}`)
        setAcknowledgement(EMPTY_ACKNOWLEDGEMENT)
        setReceipt(null)
        authorizationNonce.current = crypto.randomUUID()
      } catch (cause) {
        if (!isCurrent() || generation !== loadGeneration.current) return
        setPrepared(null)
        setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
      } finally {
        if (isCurrent() && generation === loadGeneration.current) setLoading(false)
      }
    })
  }, [props.buildId, props.productionId, props.scope, setError])

  useEffect(() => {
    const queue = readQueue.current
    void load()
    return () => { loadGeneration.current += 1; queue.invalidate() }
  }, [load, props.refreshToken])

  const allAcknowledged = useMemo(
    () => Object.values(acknowledgement).every(Boolean),
    [acknowledgement],
  )

  const publish = async () => {
    if (!prepared) return
    setBusy(true)
    setError('')
    try {
      const result = await publishTextOpenWorldCreatorReleaseV1({
        scope: props.scope,
        productionId: props.productionId,
        prepared,
        releaseLabel,
        acknowledgement,
        authorizationNonce: authorizationNonce.current,
      })
      setReceipt(result.receipt)
      await props.onPublished(result.receipt)
    } catch (cause) {
      setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    } finally {
      setBusy(false)
    }
  }

  return <section className="mt-5 rounded border border-success/30 bg-bg-elevated p-5" data-testid="text-open-world-creator-release-studio">
    <div className="flex items-center gap-2"><Rocket className="h-4 w-4 text-success" /><h2 className="text-sm font-semibold"><SfProjectMessage id="/source_fa4c0c23a26d8fed9abe5e7f" /></h2></div>
    <p className="mt-2 text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_a3c4566a978a2f892b3e6ee8" /></p>
    {loading && <p className="mt-4 flex items-center gap-2 text-xs text-text-muted" role="status"><SfProjectMessage id="/source_95b41bf338d6bc310f6c5dc8" params={{p0: (<LoaderCircle className="h-4 w-4 animate-spin" />)}} /></p>}
    {error && <p className="mt-4 rounded border border-error/30 bg-error/5 p-3 text-xs text-error" role="alert">{error}</p>}
    {prepared && !receipt && <>
      <div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3" data-testid="text-open-world-creator-release-evidence">
        {[
          [getSfPendingCopy().text("/source_bdef2fb796f2e8cc7663f120"), prepared.creatorRelease.sourceKind === 'world-release' ? getSfPendingCopy().text("/source_ff6669b3fb6af9eca394e11e") : getSfPendingCopy().text("/source_7fb1f292d2e6dc8b34d29381")],
          [getSfPendingCopy().text("/source_6c426f2ed29e4e512392f9f9"), `v${prepared.releaseVersion}`], [getSfPendingCopy().text("/source_efdb5a3cd4d5216023e8bd86"), `#${prepared.intent.buildNumber}`],
          [getSfPendingCopy().text("/source_6b40cbbacd45e26c925d6a5d"), compactHash(prepared.intent.manifestHash)], ['RuntimePackage', compactHash(prepared.intent.packageHash)],
          ['SourcePin', compactHash(prepared.creatorRelease.sourcePinHash)], ['SourceManifest', compactHash(prepared.creatorRelease.sourceManifestHash)],
          [getSfPendingCopy().text("/source_d974680b31462950a3996013"), compactHash(prepared.creatorRelease.artifactSetHash)], [getSfPendingCopy().text("/source_6e5a2e287b3833407427ca96"), compactHash(prepared.creatorRelease.integrationReportHash)],
          [getSfPendingCopy().text("/source_20cbc96f1af3a217474b8a30"), compactHash(prepared.creatorRelease.governanceSnapshotHash)], [getSfPendingCopy().text("/source_93faa28505470d527f9ad494"), compactHash(prepared.creatorRelease.releaseQualityReceiptHash)],
          [getSfPendingCopy().text("/source_9d777fa46b1f24f9d930bd04"), getSfPendingCopy().text("/source_980fda45d8ef30186d314726", { p0: `${(prepared.mediaAssetKeys.length)}` })],
        ].map(([label, value], index) => <div key={index} className="rounded bg-bg-base p-3 text-[10px]"><span className="block text-text-muted">{label}</span><code className="mt-1 block break-all text-text-primary">{value}</code></div>)}
      </div>
      <label className="mt-4 block text-xs text-text-muted"><SfProjectMessage id="/source_b0161bea2ecf76794bcd7154" params={{p0: (<input aria-label={sfProjectCopy.text("/source_55b17d6371b81f52aedf02c1")} maxLength={500} value={releaseLabel} onChange={event => setReleaseLabel(event.target.value)} className="mt-2 block w-full rounded border border-border bg-bg-base p-3 text-text-primary" />)}} /></label>
      <fieldset className="mt-4 grid gap-2" disabled={busy || props.disabled}>
        <legend className="mb-2 flex items-center gap-2 text-xs font-semibold"><SfProjectMessage id="/source_f5cfc9d4b754fc6fecd3e7be" params={{p0: (<ShieldCheck className="h-4 w-4 text-success" />)}} /></legend>
        {ACKNOWLEDGEMENT_ROWS.map(row => <label key={row.key} className="flex gap-3 rounded border border-border bg-bg-base p-3 text-xs">
          <input type="checkbox" checked={acknowledgement[row.key]} onChange={event => setAcknowledgement(current => ({ ...current, [row.key]: event.target.checked }))} />
          <span><strong className="block text-text-primary">{row.label}</strong><span className="mt-1 block text-[10px] leading-5 text-text-muted">{row.description}</span></span>
        </label>)}
      </fieldset>
      <button type="button" disabled={busy || props.disabled || !allAcknowledged || !releaseLabel.trim()} onClick={() => void publish()} className="mt-4 flex items-center gap-2 rounded bg-success px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_8d790bd73b71769239419c85" params={{p0: (busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />), p1: (prepared.releaseVersion)}} /></button>
    </>}
    {receipt && <div className="mt-4 rounded border border-success/30 bg-success/5 p-4 text-xs text-success" data-testid="text-open-world-creator-release-success">
      <strong className="flex items-center gap-2"><SfProjectMessage id="/source_79e7505689338318c0ca2282" params={{p0: (<CheckCircle2 className="h-4 w-4" />), p1: (receipt.releaseVersion)}} /></strong>
      <p className="mt-2"><SfProjectMessage id="/source_b7352a18ff43299bba6ee82d" /></p><code className="mt-2 block break-all">{receipt.releaseContentHash}</code>
    </div>}
  </section>
}
