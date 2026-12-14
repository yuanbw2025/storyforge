import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useTranslation } from '../../i18n'
import { preserveProjectUiMessage, projectUiMessageText, useProjectMessageState } from '../../i18n/project-message-state'
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, BookOpen, ChevronRight, Compass, Play, Save, Trash2 } from 'lucide-react'
import { resolveProductRuntimeSource } from '../../lib/product-production/preview-source'
import { currentPlayerReleases } from '../../lib/text-game/player-library'
import type { AdventureProductRuntimePackageV1, ProductMediaResolverV1, ProductRuntimeSourceV1, WorkspaceScope } from '../../lib/types'
import { useAdventureGamePlayerStore } from '../../stores/adventure-game-player'
import './adventure-showcase.css'

interface ShelfItem {
  key: string
  title: string
  manifest: AdventureProductRuntimePackageV1 | null
  source: ProductRuntimeSourceV1
  edition: string
  error: string
}

function clean(value?: string) { return (value ?? '').replace(/\*\*/gu, '').trim() }

function synopsis(item: ShelfItem) {
  const description = clean(item.manifest?.definition.description).split('；本轮演化：')[0]
  const story = description.includes('有后果的选择；') ? description.split('有后果的选择；')[1] : description
  return story.split('。玩家')[0].replace(/[。；]+$/u, '') + (story ? '。' : '') || getSfHelperCopy().text("/source_06807143c348b47531ba4eb4")
}


function Cover({ item, scope }: { item: ShelfItem; scope: WorkspaceScope }) {
  const [url, setUrl] = useState('')
  const openingBeats = new Set(item.manifest?.narrative.beats.filter(beat => beat.nodeKey === item.manifest?.narrative.entryNodeKey).map(beat => beat.beatKey))
  const openingAsset = item.manifest?.presentation?.cues.filter(cue => openingBeats.has(cue.beatKey))
    .map(cue => item.manifest?.presentation?.assets.find(asset => asset.assetKey === cue.assetKey))
    .find(asset => asset?.kind === 'background' || asset?.kind === 'cg')
  const asset = item.manifest?.presentation?.assets.find(row => row.sceneTag === 'cover-opening')
    ?? openingAsset
    ?? item.manifest?.presentation?.assets.find(row => row.kind === 'background' || row.kind === 'cg')
  useEffect(() => {
    let active = true
    let resolver: ProductMediaResolverV1 | null = null
    setUrl('')
    if (!asset) return
    void (async () => {
      const result = await resolveProductRuntimeSource({ scope, source: item.source })
      resolver = result.mediaResolver
      if (!active) { resolver.dispose(); return }
      const loaded = await resolver.preload({ assetKeys: [asset.assetKey], maximumBytes: 16 * 1024 * 1024 })
      if (active) setUrl(loaded.urls[asset.assetKey] ?? '')
      else resolver.dispose()
    })().catch(() => { resolver?.dispose() })
    return () => { active = false; resolver?.dispose() }
  }, [asset, item.source, scope])
  return <div className={`adventure-cover${url ? ' has-art' : ''}`} aria-hidden="true">
    {url ? <img src={url} alt="" /> : <div className="adventure-cover-symbol"><Compass /><span><SfProjectMessage id="/source_eed5d87cf56143b4ddaea6d4" params={{p0: (<br />)}} /></span></div>}
  </div>
}

export default function AdventureLibrary(props: {
  scope: WorkspaceScope
  error: string
  onOpenSession: (id: number) => void
  onRemoveSession: (id: number, title: string) => Promise<void>
}) {
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const store = useAdventureGamePlayerStore()
  const [detailKey, setDetailKey] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const { lang } = useTranslation()
  const [localError, setLocalError] = useProjectMessageState('')
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const editions = useMemo<ShelfItem[]>(() => [
    ...store.previews.map(item => ({
      key: `build:${item.buildId}`, title: clean(item.manifest?.definition.title) || item.title,
      manifest: item.manifest, source: { kind: 'build' as const, productBuildId: item.buildId, expectedPreviewHash: item.previewHash },
      edition: getSfHelperCopy(lang).text('/source_8948bf31000a171700802356', {p0: item.buildNumber}),
      error: projectUiMessageText(preserveProjectUiMessage(item.errorCause, item.error), lang),
    })),
    ...currentPlayerReleases(store.releases).map(item => ({
      key: `release:${item.release.id}`, title: clean(item.manifest?.definition.title) || item.release.label,
      manifest: item.manifest, source: { kind: 'release' as const, productReleaseId: item.release.id! },
      edition: getSfHelperCopy(lang).text('/source_812a3693f84e48c6bbc4b135', {p0: item.release.version}),
      error: projectUiMessageText(preserveProjectUiMessage(item.errorCause, item.error), lang),
    })),
  ], [store.previews, store.releases, lang])
  const allItems = editions.filter((item, index) => editions.findIndex(candidate => candidate.title === item.title) === index)
  const items = allItems.filter(item => item.title.includes(search))
  const detail = editions.find(item => item.key === detailKey)
  const featured = detail ?? items.find(item => item.manifest && !item.error)
  const matchingSessions = featured ? store.sessions.filter(session => featured.source.kind === 'build'
    ? session.productBuildId === featured.source.productBuildId
    : session.productReleaseId === featured.source.productReleaseId) : []
  const latest = matchingSessions.find(session => !store.completedSessionEndingKeys[session.id!]) ?? matchingSessions[0]
  const start = async (item: ShelfItem) => {
    setLocalError('')
    try {
      const id = item.source.kind === 'build'
        ? await store.startPreview(item.source.productBuildId)
        : await store.start(item.source.productReleaseId)
      props.onOpenSession(id)
    } catch (cause) { if (mounted.current) setLocalError(preserveProjectUiMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  }
  const open = async (id: number) => {
    await store.select(id)
    if (useAdventureGamePlayerStore.getState().selectedSessionId === id) props.onOpenSession(id)
  }
  const endings = featured?.manifest?.narrative.nodes.filter(node => node.kind === 'ending').length ?? 0
  return <div className="adventure-showcase" data-testid="adventure-game-player">
    <div className="adventure-shelf-heading">
      {detail ? <button className="adventure-text-button" onClick={() => setDetailKey(null)}><SfProjectMessage id="/source_b228ca6de25aa1b1ed12d736" params={{p0: (<ArrowLeft />)}} /></button>
        : <><span className="adventure-eyebrow"><SfProjectMessage id="/source_72afef2feb779e39cb28df58" /></span><h1><SfProjectMessage id="/source_39daec6ea1f78da91f46da4f" /></h1><p><SfProjectMessage id="/source_0ff83d023bdeb69925f9cf34" /></p></>}
    </div>
    {!detail && <div className="adventure-library-tools">
      <input aria-label={sfProjectCopy.text("/source_a89a4914b96203fe33572c54")} placeholder={sfProjectCopy.text("/source_f02a9cc3b2fd267c604f65a0")} value={search} onChange={event => setSearch(event.target.value)} />
      <span><SfProjectMessage id="/source_0f6127d4ec2f14ac88e0f1a7" params={{p0: (items.length), p1: (allItems.length)}} /></span>
      {search && <button className="adventure-library-clear" onClick={() => setSearch('')}><SfProjectMessage id="/source_ee32f25f70508f9c7f88ddd9" /></button>}
    </div>}
    {(props.error || localError) && <div role="alert" className="adventure-alert"><p>{localError || props.error}</p>
      <button className="adventure-secondary" onClick={() => void store.load(props.scope, store.worldGroupId, true)}><SfProjectMessage id="/source_88ebb93fde6e52f939d21247" /></button>
    </div>}
    {featured && <section className={`adventure-feature${detail ? ' is-detail' : ''}`} aria-label={detail ? sfProjectCopy3.text("/source_bf3603593de25c5b964809c1") : sfProjectCopy3.text("/source_a83ad78733c3718c59bf220c")}>
      <Cover key={featured.key} item={featured} scope={props.scope} />
      <div className="adventure-feature-copy">
        <span className="adventure-edition"><span />{featured.edition}</span>
        <p className="adventure-eyebrow">{detail ? <SfProjectMessage2 id="/source_111a0a7af9a888b08211f035" /> : <SfProjectMessage2 id="/source_793576eedf14bd2ee5200512" />}</p>
        <h2>{featured.title}</h2>
        <p className="adventure-feature-description">{synopsis(featured)}</p>
        <div className="adventure-story-tags"><span><SfProjectMessage id="/source_8afa8e57bbf7011546c1a3a7" params={{p0: (<BookOpen />)}} /></span><span><SfProjectMessage id="/source_28e3957b53c259be78de5842" params={{p0: (<Compass />)}} /></span>{endings > 1 && <span><SfProjectMessage id="/source_9c4e9ab1e034b06527957dbb" params={{p0: (endings)}} /></span>}</div>
        {featured.error ? <p role="alert"><SfProjectMessage id="/source_9a9b7b703a9a13d6615cc64e" params={{p0: (featured.error)}} /></p> : <div className="adventure-feature-actions">
          {detail ? <>
            {latest && <button className="adventure-primary" disabled={store.busy || store.loading} onClick={() => void open(latest.id!)}><Play />{store.completedSessionEndingKeys[latest.id!] ? <SfProjectMessage2 id="/source_ab0a3f831b7284b01eecdf51" /> : <SfProjectMessage2 id="/source_807bfb529561235512dc58aa" />}<ChevronRight /></button>}
            <button className={latest ? 'adventure-secondary' : 'adventure-primary'} disabled={!featured.manifest || store.busy} onClick={() => void start(featured)}><Play />{store.busy ? <SfProjectMessage2 id="/source_e890802b1ea546cffaae5038" /> : <SfProjectMessage2 id="/source_2dff52fa5e8407fa530f3694" />}</button>
          </> : <button className="adventure-primary" aria-label={sfProjectCopy2.text("/source_a84f889e2ed3ef6750a64fd8", {p0: (`${(featured.title)}`)})} onClick={() => setDetailKey(featured.key)}><SfProjectMessage id="/source_572787bab576e71d796361a8" params={{p0: (<ArrowUpRight />)}} /></button>}
        </div>}
        {detail && <small className="adventure-start-note"><SfProjectMessage id="/source_c297114ba2ab2970bcac8242" /></small>}
      </div>
      <span className="adventure-feature-number" aria-hidden="true">{detail ? <SfProjectMessage2 id="/source_126fd5947d12a1ff476a22aa" /> : '01 / DISCOVER'}</span>
    </section>}
    {detail && editions.filter(item => item.title === detail.title).length > 1 && <label className="adventure-edition-select"><SfProjectMessage id="/source_e3a356b510665e7831dd418b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_997cf271964e67f955ca786f")} value={detail.key} onChange={event => setDetailKey(event.target.value)}>
        {editions.filter(item => item.title === detail.title).map(item => <option key={item.key} value={item.key}>{item.edition}</option>)}
      </select>), p1: (<span><SfProjectMessage id="/source_96288b77504b819b51d97883" /></span>)}} /></label>}
    {detail ? <div className="adventure-detail-footer">
      <div><span className="adventure-eyebrow"><SfProjectMessage id="/source_9733b1fc5f971da80383b366" /></span><h3><SfProjectMessage id="/source_56985c5711c3db726175b1d5" /></h3></div>
      <p><SfProjectMessage id="/source_d38a770233570be98a6033fb" /></p>
    </div> : <>
      <div className="adventure-section-heading"><h2><SfProjectMessage id="/source_b8eb5f068cafa8dbc2d17751" /></h2><span><SfProjectMessage id="/source_f7bafb3fceda18657865a598" params={{p0: (items.length)}} /></span></div>
      <section className="adventure-book-grid" aria-label={sfProjectCopy.text("/source_1e6b6023d2f249e01ea6e42a")}>
        {items.map((item, index) => <article key={item.key}><button aria-label={sfProjectCopy2.text("/source_4a04310d9b72c1f603932a18", {p0: (`${(item.title)}`)})} onClick={() => setDetailKey(item.key)}>
          <div className="adventure-book-art"><Cover item={item} scope={props.scope} /><span>{String(index + 1).padStart(2, '0')}</span><ArrowUpRight /></div>
          <div className="adventure-book-copy"><small>{item.edition}</small><h3>{item.title}</h3><p>{item.error ? <SfProjectMessage2 id="/source_404107cde49ce5b1b228302f" /> : synopsis(item)}</p><span><SfProjectMessage id="/source_db4f5070d86f8a0ec23bccc2" params={{p0: (<ChevronRight />)}} /></span></div>
        </button></article>)}
        {!items.length && <div className="adventure-library-empty" role="status"><Compass /><h3>{allItems.length ? <SfProjectMessage2 id="/source_aff39ae122ed7a3a072a68e2" /> : <SfProjectMessage2 id="/source_2da1bf6caacdbe699c5a6160" />}</h3><p>{allItems.length ? <SfProjectMessage2 id="/source_ed3385f9110dab29d6f52f3e" /> : <SfProjectMessage2 id="/source_e993682c1e34a31aee8ce700" />}</p></div>}
      </section>
      {!!store.sessions.length && <details className="adventure-saved-journeys"><summary><SfProjectMessage id="/source_946cd23be465d278ef707d1f" params={{p0: (<Save />), p1: (<span><SfProjectMessage id="/source_4fa9f1652da36a7c05666159" params={{p0: (store.sessions.length)}} /></span>)}} /></summary>
        <div>{store.sessions.map(session => <article key={session.id}><button disabled={store.loading || store.busy} onClick={() => void open(session.id!)}><strong>{session.title}</strong><small>{new Date(session.updatedAt).toLocaleString(lang)} · {store.completedSessionEndingKeys[session.id!] ? <SfProjectMessage2 id="/source_4fa9ac4eca39ac9c2f8c33dc" /> : <SfProjectMessage3 id="/source_b03a8d7e677964d3c0e28dcf" />}</small></button><button aria-label={sfProjectCopy.text("/source_e7a081ad2d9a1a73cb3426aa")} onClick={() => void props.onRemoveSession(session.id!, session.title)}><Trash2 /></button></article>)}</div>
      </details>}
    </>}
    <footer className="adventure-shelf-footer"><span><SfProjectMessage id="/source_8dcaadad197cad34d353c699" /></span><p><SfProjectMessage id="/source_dbc9806eee5fb2e7ac3ad86d" /></p><Compass /></footer>
  </div>
}
