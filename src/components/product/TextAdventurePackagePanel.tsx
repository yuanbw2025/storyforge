import { productProductionText, productProductionMessage as notice, ProductProductionUiError, type ProductProductionKey, type ProductProductionUiText } from '../../i18n/product-production'
import { useProductProductionText, ProductProductionNotice } from './ProductProductionNotice'
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import type { MessageParams } from '../../i18n/types'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Download, FileArchive, Loader2, Trash2, Upload } from 'lucide-react'
import type { ProductRelease, WorkspaceScope } from '../../lib/types'
import {
  exportTextAdventureCommunityPackageV1,
  importTextAdventureCommunityPackageV1,
  MAXIMUM_TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_BYTES_V1,
  TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_EXTENSION_V1,
  textAdventureCommunityPackageFileNameV1,
  type TextAdventureCommunityCandidateDossierV1,
  type TextAdventureCommunityPackageV1,
} from '../../lib/adventure/community-package'
import {
  DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
  deleteImportedProductReleaseV1,
  listImportedProductReleasesV1,
  type DeleteImportedProductReleaseResultV1,
} from '../../lib/product-platform/distribution-bundle'
import { useDialog } from '../shared/Dialog'
import { createAdventureWebZipV1 } from '../../lib/adventure/web-package'

export interface TextAdventurePackagePanelProps {
  scope: WorkspaceScope
  productReleaseId?: number | null
  onImported?: (result: {
    release: ProductRelease
    package: TextAdventureCommunityPackageV1
  }) => void | Promise<void>
  onDeleted?: (result: DeleteImportedProductReleaseResultV1) => void | Promise<void>
  exportPackage?: typeof exportTextAdventureCommunityPackageV1
  exportWebZip?: typeof createAdventureWebZipV1
  importPackage?: typeof importTextAdventureCommunityPackageV1
  listImportedReleases?: typeof listImportedProductReleasesV1
  deleteImportedRelease?: typeof deleteImportedProductReleaseV1
}

function compactHash(value: string): string {
  return `${value.slice(0, 10)}…${value.slice(-6)}`
}

function dossierCards(dossier: TextAdventureCommunityCandidateDossierV1, locale: LangCode) {
  const productText = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  return [
    [productText('panels48'), productText('panels49', { p0: dossier.metrics.estimatedMinimumRouteMinutes.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })],
    [productText('panels50'), `${dossier.metrics.minimumRouteTextUnits.toLocaleString(locale)}–${dossier.metrics.maximumRouteTextUnits.toLocaleString(locale)}`],
    [productText('panels51'), `${dossier.metrics.routeCount} / ${dossier.metrics.reachableEndingCount}`],
    [productText('panels52'), `${dossier.metrics.minimumRouteDialogueTurns} / ${dossier.metrics.minimumRouteStatefulDecisions}`],
    [productText('panels53'), `${dossier.metrics.mainQuestStageCount} / ${dossier.metrics.mainQuestObjectiveCount}`],
    [productText('panels54'), `${dossier.systems.regions} / ${dossier.systems.locations} / ${dossier.systems.scenes}`],
    [productText('panels55'), `${dossier.systems.sideQuests} / ${dossier.systems.storylets}`],
    [productText('panels56'), `${dossier.systems.mediaAssets}`],
    [productText('panels57'), productText('panels58', { p0: Math.round(dossier.evidence.humanPlaytest.author.elapsedMs / 60_000), p1: dossier.evidence.humanPlaytest.author.meaningfulActionCount })],
    [productText('panels59'), productText('panels58', { p0: Math.round(dossier.evidence.humanPlaytest.independentPlayer.elapsedMs / 60_000), p1: dossier.evidence.humanPlaytest.independentPlayer.meaningfulActionCount })],
  ] as const
}

export default function TextAdventurePackagePanel(props: TextAdventurePackagePanelProps) {
  const { lang, productText } = useProductProductionText()
  const dialog = useDialog()
  const { projectId, worldId, workId } = props.scope
  const [busy, setBusy] = useState<'export' | 'web-export' | 'import' | 'delete' | null>(null)
  const [error, setError] = useState<ProductProductionUiText>('')
  const [message, setMessage] = useState<ProductProductionUiText>('')
  const [dossier, setDossier] = useState<TextAdventureCommunityCandidateDossierV1 | null>(null)
  const [importedReleases, setImportedReleases] = useState<ProductRelease[]>([])
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let cancelled = false
    void (props.listImportedReleases ?? listImportedProductReleasesV1)({
      scope: { projectId, worldId, workId },
      productType: 'text-adventure',
    }).then(rows => {
      if (!cancelled) setImportedReleases(rows)
    }).catch(cause => {
      if (!cancelled) setError(cause instanceof Error ? cause : new Error(String(cause)))
    })
    return () => { cancelled = true }
  }, [projectId, worldId, workId, props.listImportedReleases])

  const runExport = async (web = false) => {
    if (!props.productReleaseId) return
    setBusy(web ? 'web-export' : 'export'); setError(''); setMessage('')
    try {
      const candidate = await (props.exportPackage ?? exportTextAdventureCommunityPackageV1)({
        scope: props.scope,
        productReleaseId: props.productReleaseId,
      })
      setDossier(candidate.dossier)
      let blob = new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' })
      let filename = textAdventureCommunityPackageFileNameV1({
        title: candidate.dossier.title,
        releaseVersion: candidate.distributionBundle.productRelease.manifest.lineage.releaseVersion,
        candidatePackageHash: candidate.candidatePackageHash,
      })
      if (web) {
        const response = await fetch(`${import.meta.env.BASE_URL}player/adventure-player-template.zip`, { cache: 'no-store' })
        if (!response.ok) throw new ProductProductionUiError(notice('panels60'))
        const result = await (props.exportWebZip ?? createAdventureWebZipV1)({ candidate, locale: lang, template: await response.arrayBuffer() })
        blob = result.blob
        filename = result.filename
      }
      const url = URL.createObjectURL(blob)
      try {
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = filename
        anchor.click()
      } finally {
        URL.revokeObjectURL(url)
      }
      setMessage(web
        ? notice('panels61')
        : notice('panels62'))
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)))
    } finally {
      setBusy(null)
    }
  }

  const importFile = async (file: File) => {
    setBusy('import'); setError(''); setMessage('')
    try {
      if (!file.name.toLowerCase().endsWith(TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_EXTENSION_V1)) {
        throw new ProductProductionUiError(notice('panels63', { p0: TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_EXTENSION_V1 }))
      }
      if (file.size <= 0 || file.size > MAXIMUM_TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_BYTES_V1) {
        throw new ProductProductionUiError(notice('panels64', { p0: Math.floor(MAXIMUM_TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_BYTES_V1 / 1024 / 1024) }))
      }
      let parsed: unknown
      try { parsed = JSON.parse(await file.text()) } catch { throw new ProductProductionUiError(notice('panels65')) }
      const result = await (props.importPackage ?? importTextAdventureCommunityPackageV1)({
        scope: props.scope,
        package: parsed,
      })
      setImportedReleases(current => [
        result.release,
        ...current.filter(row => row.id !== result.release.id),
      ])
      setDossier(result.package.dossier)
      setMessage(notice('panels66', { p0: result.package.dossier.title }))
      await props.onImported?.(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)))
    } finally {
      setBusy(null)
    }
  }

  const deleteImportedRelease = async (release: ProductRelease) => {
    if (!release.id || !release.distributionProvenance) return
    if (!await dialog.confirm({
      title: () => productProductionText(getLang(), 'panels67'),
      message: () => productProductionText(getLang(), 'panels68', { p0: release.label }),
      confirmText: () => productProductionText(getLang(), 'panels69'),
      tone: 'danger',
    })) return
    setBusy('delete'); setError(''); setMessage('')
    try {
      const result = await (props.deleteImportedRelease ?? deleteImportedProductReleaseV1)({
        scope: props.scope,
        productReleaseId: release.id,
        confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1,
      })
      setImportedReleases(current => current.filter(row => row.id !== release.id))
      if (dossier?.releaseContentHash === release.contentHash) setDossier(null)
      setMessage(notice('panels70', { p0: result.deletedSessionCount, p1: result.reclaimedBlobObjectIds.length, p2: result.retainedBlobObjectIds.length }))
      await props.onDeleted?.(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)))
    } finally {
      setBusy(null)
    }
  }

  return <section className="mb-5 rounded border border-border bg-bg-elevated p-5" data-testid="text-adventure-package-panel">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <span className="flex items-center gap-2 text-sm font-semibold"><FileArchive className="h-4 w-4 text-accent" />{productText('panels71')}</span>
        <p className="mt-2 max-w-3xl text-[10px] leading-5 text-text-muted">{productText('panels72')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!props.productReleaseId || busy != null} onClick={() => void runExport()} className="flex items-center gap-2 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent disabled:opacity-40">
          {busy === 'export' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          {productText('panels73')}</button>
        <button type="button" disabled={!props.productReleaseId || busy != null} onClick={() => void runExport(true)} className="flex items-center gap-2 rounded border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-accent disabled:opacity-40">
          {busy === 'web-export' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          {productText('panels74')}</button>
        <button type="button" disabled={busy != null} onClick={() => inputRef.current?.click()} className="flex items-center gap-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40">
          {busy === 'import' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {productText('panels75')}</button>
        <input ref={inputRef} aria-label={productText('panels76')} type="file" className="sr-only" accept={`${TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_EXTENSION_V1},application/json`} onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void importFile(file)
        }} />
      </div>
    </div>
    {!props.productReleaseId && <p className="mt-3 rounded border border-border bg-bg-base p-3 text-[10px] text-text-muted">{productText('panels77')}</p>}
    {importedReleases.length > 0 && <div className="mt-4 rounded border border-border bg-bg-base p-3" data-testid="text-adventure-imported-release-copies">
      <strong className="text-[10px]">{productText('panels78')}</strong>
      <p className="mt-1 text-[9px] leading-5 text-text-muted">{productText('panels79')}</p>
      <ul className="mt-2 grid gap-2">{importedReleases.map(release => <li key={release.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-2 text-[10px]"><span><strong>{release.label}</strong><code className="ml-2 text-[9px] text-text-muted">{compactHash(release.contentHash)}</code></span><button type="button" disabled={busy != null} onClick={() => void deleteImportedRelease(release)} className="flex items-center gap-1 rounded border border-error/40 bg-error/5 px-3 py-1.5 text-error disabled:opacity-40"><Trash2 className="h-3 w-3" />{productText('panels80')}</button></li>)}</ul>
    </div>}
    {(message || error) && <div role={error ? 'alert' : 'status'} className={`mt-3 rounded border p-3 text-[10px] ${error ? 'border-error/30 bg-error/5 text-error' : 'border-success/30 bg-success/5 text-success'}`}><ProductProductionNotice value={error || message} failure={!!error} /></div>}
    {dossier && <div className="mt-4" data-testid="text-adventure-candidate-dossier">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 text-xs font-semibold text-success"><CheckCircle2 className="h-4 w-4" />{productText('panels81')}{dossier.title}</span><code className="text-[9px] text-text-muted" title={dossier.releaseContentHash}>{compactHash(dossier.releaseContentHash)}</code></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{dossierCards(dossier, lang).map(([label, value]) => <div key={label} className="rounded bg-bg-base p-3"><small className="block text-[9px] text-text-muted">{label}</small><strong className="mt-1 block text-xs">{value}</strong></div>)}</div>
      <p className="mt-3 text-[9px] leading-5 text-text-muted">{productText('candidateSubmission', { p0: compactHash(dossier.distributionBundleHash) })}</p>
    </div>}
  </section>
}
