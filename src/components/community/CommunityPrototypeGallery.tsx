import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Download, FlaskConical, Loader2, ShieldCheck } from 'lucide-react'
import { createWorkspaceForProductDistributionV1 } from '../../lib/product-platform/workspace-install'
import { importMarketplaceProductDistributionV2, verifyProductDistributionBundleV2 } from '../../lib/product-platform/distribution-bundle'
import {
  loadCommunityPrototypeCatalogV1,
  loadCommunityPrototypeReleaseBundleV1,
  resolveCommunityPrototypePublicPathV1,
  type CommunityPrototypeCatalogEntryV1,
} from '../../lib/product-platform/community-prototype-catalog'
import type { ProductRelease, ProductionProductKindV1, WorkspaceScope } from '../../lib/types'

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message.replace(/^\[[^\]]+\]\s*/, '') : String(cause)
}

export default function CommunityPrototypeGallery(props: {
  scope?: WorkspaceScope
  productType: ProductionProductKindV1
  onImported?: (release: ProductRelease) => void | Promise<void>
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const importing = useRef(false)
  const retryScopes = useRef<Record<string, WorkspaceScope>>({})
  const [entries, setEntries] = useState<CommunityPrototypeCatalogEntryV1[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const matching = useMemo(
    () => entries.filter(entry => entry.productType === props.productType),
    [entries, props.productType],
  )

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    void loadCommunityPrototypeCatalogV1({ signal: controller.signal })
      .then(catalog => setEntries(catalog.prototypes))
      .catch(cause => {
        if (!controller.signal.aborted) setError(messageOf(cause))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [setError])

  const importPrototype = async (entry: CommunityPrototypeCatalogEntryV1) => {
    if (importing.current) return
    entry = structuredClone(entry)
    const providedScope = props.scope ? structuredClone(props.scope) : undefined
    importing.current = true
    setBusyId(entry.prototypeId); setMessage(''); setError('')
    try {
      const candidate = await loadCommunityPrototypeReleaseBundleV1({ entry })
      // Verify the complete release before creating a local sample workspace.
      let bundle = await verifyProductDistributionBundleV2(structuredClone(candidate))
      if (bundle.productRelease.manifest.productType !== entry.productType) throw new SfProjectCopyError("/source_ebabf404c33c6f7dec6979dd", '原型产品与目录身份不一致。')
      if (!providedScope && entry.productType !== 'ai-town') throw new SfProjectCopyError("/source_07da34cbbe73f0a9eb544772", '请先选择对应产品的作品。')
      let scope = providedScope ?? retryScopes.current[entry.prototypeId]
      if (!scope) {
        const installed = await createWorkspaceForProductDistributionV1({ name: sfProjectCopy.text('/source_1a96af249631906a96676772', { p0: entry.title }), genres: [], description: entry.summary, targetWordCount: 0, status: 'drafting' }, { bundle, expectedBundleHash: bundle.bundleHash, expectedProductType: entry.productType })
        scope = installed.workspace.scope
        bundle = installed.bundle
      }
      if (!providedScope) retryScopes.current[entry.prototypeId] = scope
      const release = await importMarketplaceProductDistributionV2({
        scope,
        bundle,
        provenance: {
          listingId: `listing.prototype.${entry.prototypeId}`,
          orderId: null,
          entitlementId: null,
          license: {
            licenseId: 'storyforge.community-prototype',
            licenseVersion: '1.0.0',
            allowOfflineExport: true,
            allowRemix: false,
            commercialReuse: false,
            requiresAttribution: true,
            termsUrl: 'https://github.com/yuanbw2025/storyforge/blob/main/public/prototypes/COMMUNITY-PROTOTYPE-LICENSE.md',
          },
          attribution: [sfProjectCopy.text('/source_bd4b949b4378052942c12957')],
          localCopyPreserved: true,
          acquiredAt: Date.now(),
        },
      })
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_ac748b60b509c2120349f642", `《${sfFeedbackP0}》已导入；现在可以创建自己的小镇存档。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(entry.title)))
      await props.onImported?.(release)
    } catch (cause) {
      setError(messageOf(cause))
    } finally {
      importing.current = false
      setBusyId(null)
    }
  }

  if (!loading && matching.length === 0 && !error) return null
  return <section className="mx-5 mt-5 overflow-hidden rounded-xl border border-accent/30 bg-bg-elevated" data-testid="community-prototype-gallery">
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-accent/5 px-5 py-4">
      <FlaskConical className="h-5 w-5 text-accent" />
      <div className="min-w-0 flex-1"><strong className="block text-sm text-text-primary"><SfProjectMessage id="/source_4b884d1e590f2905bc25dcc5" /></strong><p className="mt-1 text-[10px] leading-5 text-text-muted"><SfProjectMessage id="/source_8362a168106923cdfcebc034" /></p></div>
      <span className="rounded-full border border-warning/40 px-2 py-1 text-[9px] text-warning"><SfProjectMessage id="/source_637618d59595ede95e22fecd" /></span>
    </header>
    {loading ? <div className="flex items-center gap-2 p-5 text-xs text-text-muted"><SfProjectMessage id="/source_8ea0baa9816bd42592fa0b9f" params={{p0: (<Loader2 className="h-4 w-4 animate-spin" />)}} /></div> : <div className="grid gap-4 p-4 xl:grid-cols-2">{matching.map(entry => <article key={entry.prototypeId} className="overflow-hidden rounded-lg border border-border bg-bg-base">
      <img src={resolveCommunityPrototypePublicPathV1(entry.heroPath)} alt={sfProjectCopy2.text("/source_32cb3b165d57de3804e7dc9d", {p0: (`${(entry.title)}`)})} className="aspect-[16/9] w-full object-cover" />
      <div className="p-4"><div className="flex items-start gap-3"><div className="min-w-0 flex-1"><strong className="block font-serif text-base text-text-primary">{entry.title}</strong><small className="mt-1 block font-mono text-[9px] text-accent"><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (entry.version), p1: (entry.language)}} /></small></div><ShieldCheck className="h-5 w-5 shrink-0 text-success" /></div>
        <p className="mt-3 text-xs leading-6 text-text-muted">{entry.summary}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">{entry.galleryPaths.map(path => <img key={path} src={resolveCommunityPrototypePublicPathV1(path)} alt={sfProjectCopy.text("/source_d0ac0525bd89b1248b2cff8d")} className="aspect-video w-full rounded border border-border object-cover" />)}</div>
        <ul className="mt-3 grid gap-1 text-[10px] leading-5 text-text-muted md:grid-cols-2">{entry.featureHighlights.map(item => <li key={item} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" />{item}</li>)}</ul>
        <button disabled={busyId != null} onClick={() => void importPrototype(entry)} className="mt-4 flex w-full items-center justify-center gap-2 rounded bg-accent px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"><Download className="h-4 w-4" />{busyId === entry.prototypeId ? <SfProjectMessage2 id="/source_b4f6856e4d78c8824a491a62" /> : <SfProjectMessage2 id="/source_274d046d603a4ac17a9dde47" />}</button>
        <p className="mt-2 text-[9px] leading-4 text-text-muted"><SfProjectMessage id="/source_0833388a5e5a9da8ab335a9c" params={{p0: (entry.contentWarnings.join('、') || getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></p>
      </div>
    </article>)}</div>}
    {message && <p role="status" className="mx-4 mb-4 rounded border border-success/30 bg-success/5 p-3 text-xs text-success">{message}</p>}
    {error && <p role="alert" className="mx-4 mb-4 rounded border border-error/30 bg-error/5 p-3 text-xs text-error">{error}</p>}
  </section>
}
