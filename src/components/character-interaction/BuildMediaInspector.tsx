import { mediaFailureReason } from '../../i18n/product-media-failure'
import { useTranslation } from '../../i18n'
import { useProjectCopy } from '../../i18n/project-copy-react'
import { preserveProjectUiMessage, projectUiMessageText, type ProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import {useEffect, useMemo, useState} from 'react'
import type {ProductRuntimePackageV1, WorkspaceScope} from '../../lib/types'
import {resolveProductRuntimeSource} from '../../lib/product-production/preview-source'
import {ChatImage} from './ChatMedia'
import {createChatMediaReviewSourceV1} from '../../lib/character-interaction/media-selection'

/** Author-only inspection of the selected Build. Looking at an image does not
 * confirm it, publish it or grant a character/player new knowledge. */
export default function BuildMediaInspector({scope, buildId, previewHash, pkg}: {
  scope: WorkspaceScope; buildId: number; previewHash: string; pkg: ProductRuntimePackageV1
}) {
  const copy = useProjectCopy(), { lang } = useTranslation()
  const identity = JSON.stringify({scope, buildId, previewHash})
  const [loaded, setLoaded] = useState<{identity: string; urls: Record<string, string>; failures: Record<string, ProjectUiMessage>; error: ProjectUiMessage} | null>(null)
  const current = loaded?.identity === identity ? loaded : null
  const assets = pkg.presentation?.assets ?? [], bindings = pkg.interaction?.chatMedia
  const metadataIssue = useMemo(() => {
    if (!pkg.interaction?.chatMedia || !pkg.presentation?.assets.length) return ''
    try {createChatMediaReviewSourceV1(pkg.interaction, pkg.presentation.assets); return ''}
    catch (cause) {return preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause))}
  }, [pkg])
  useEffect(() => {
    if (!bindings || !assets.length) return
    let active = true, resolver: Awaited<ReturnType<typeof resolveProductRuntimeSource>>['mediaResolver'] | null = null
    void (async () => {
      const resolved = await resolveProductRuntimeSource({scope, source: {kind: 'build', productBuildId: buildId, expectedPreviewHash: previewHash}})
      resolver = resolved.mediaResolver
      if (!active) return
      const catalog = await resolver.preload({assetKeys: resolved.runtimePackage.presentation?.assets.map(asset => asset.assetKey) ?? [], maximumBytes: 32 * 1024 * 1024})
      if (active) setLoaded({identity, urls: catalog.urls, failures: Object.fromEntries(catalog.failures.map(f => [f.assetKey, mediaFailureReason(f)])), error: ''})
    })().catch(cause => {if (active) setLoaded({identity, urls: {}, failures: {}, error: preserveProjectUiMessage(cause, String(cause), 'string')})}).finally(() => {if (!active) resolver?.dispose()})
    return () => {active = false; resolver?.dispose()}
  }, [identity]) // eslint-disable-line react-hooks/exhaustive-deps -- immutable Build preview hash binds the package
  if (!bindings || !assets.length) return <p><SfProjectMessage id="/source_a65f67e4de7dc7848cbcb573" /></p>
  return <div data-testid="chat-build-media">
    <p><SfProjectMessage id="/source_9804cff026d2483fdf2928f9" /></p>
    {metadataIssue && <p role="alert"><SfProjectMessage id="/source_9656a40d5f24773868afe1cb" params={{p0: projectUiMessageText(metadataIssue, lang)}} /></p>}
    {current?.error && <p role="alert"><SfProjectMessage id="/source_f89ff8c8ac899a52094c2be3" params={{p0: projectUiMessageText(current.error, lang)}} /></p>}
    <div className="grid gap-4 sm:grid-cols-2">{assets.map(asset => {
      const uses = [
        ...bindings.participants.flatMap(binding => {
          const name = pkg.interaction!.profiles.find(profile => profile.participantKey === binding.participantKey)!.name
          return [...(binding.avatarAssetKey === asset.assetKey ? [copy.text('/source_a5f963f9f3a911e04a2d9054', { p0: name })] : []), ...(binding.portraitAssetKey === asset.assetKey ? [copy.text('/source_20b0ad3acc822575e997eadc', { p0: name })] : [])]
        }),
        ...bindings.scenes.filter(scene => scene.backgroundAssetKey === asset.assetKey).map(scene => copy.text('/source_faa8a9e7e61cc0c98a01775e', { p0: scene.location })),
      ]
      return <article key={asset.assetKey} className="min-w-0 rounded border border-border p-3">
        <h4>{asset.name}</h4><p>{uses.join(lang === 'zh-CN' ? '；' : '; ')}</p>
        <ChatImage image={current?.urls[asset.assetKey] ? {url: current.urls[asset.assetKey], alt: asset.altText} : null}
          className="max-h-72 w-full object-contain" fallback={<p>{!current ? <SfProjectMessage3 id="/source_79d8f147a7f30794ea76fda7" /> : <SfProjectMessage2 id="/source_5ddbc5845ce0b429142ee3fc" />}</p>}/>
        {current?.failures[asset.assetKey] && <p role="status">{projectUiMessageText(current.failures[asset.assetKey], lang)}</p>}
        <details><summary><SfProjectMessage id="/source_558fa81a3ae6abca8a91757d" /></summary><p><SfProjectMessage3 id="/source_4adccd598c048015c0275a23" params={{p0: (asset.source)}} /></p><p><SfProjectMessage id="/source_87f5be205537c262d5060e8c" params={{p0: (asset.license)}} /></p><p><SfProjectMessage id="/source_93bc664c32336e23c6a407c7" params={{p0: (asset.width), p1: (asset.height), p2: (asset.mimeType), p3: (asset.byteSize)}} /></p><p className="break-all">{asset.contentHash}</p></details>
      </article>
    })}</div>
  </div>
}
