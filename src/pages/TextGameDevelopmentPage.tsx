import { useTranslation } from '../i18n'
import {getProjectCopy as getSfHelperCopy} from "../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import '../components/text-game/adventure-showcase.css'
import '../components/text-game/open-world-layout.css'
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import AdventureProductFrame from '../components/text-game/AdventureProductFrame'
import { readAdventureWorkspace, rememberAdventureWorkspace } from '../components/text-game/adventure-navigation'
import ErrorBoundary from '../components/shared/ErrorBoundary'
import originals from '../components/examples/originals.json'
import { BuiltinGameShelf } from '../components/text-game/BuiltinGameShelf'
import { liveQuery } from 'dexie'
import ProductFrame from '../components/navigation/ProductFrame'
import { db } from '../lib/db/schema'
import { useWorldGroupStore } from '../stores/world-group'
import type { Project, ProductProductionHandoffV1, WorkspaceScope } from '../lib/types'
import { parseProductProductionHandoffV1 } from '../lib/product-production/handoff'
import {
  currentExperimentalProductOptInV1,
  currentProductCatalogChannelV1,
  evaluateProductEntryV1,
} from '../lib/product/product-catalog'
import {
  currentAiGmBetaGatePassedV1,
  currentProductPlatformEnvironmentV1,
  productPlatformCapabilityViewV1,
} from '../lib/product-platform/capability-status'
import { updateWorkspace } from '../lib/workspace/works'
import {
  parseTextOpenWorldSettingsReturnV1,
  type TextOpenWorldSettingsReturnV1,
} from '../lib/open-world/creator-settings-navigation'
import type { TextOpenWorldCreatorBriefResumeTargetV1 } from '../lib/open-world/creator-brief'

const AdventureGamePlayer = lazy(() => import('../components/text-game/AdventureGamePlayer'))
const TextOpenWorldPlayer = lazy(() => import('../components/text-game/TextOpenWorldPlayer'))
const ProductProductionStudio = lazy(() => import('../components/product/ProductProductionStudio'))
const TextOpenWorldCreatorWorkflow = lazy(() => import('../components/text-game/TextOpenWorldCreatorWorkflow')
  .then(module => ({ default: module.TextOpenWorldCreatorWorkflow })))

type StudioView = 'confirm' | 'production' | 'review' | 'release'
type PageMode = 'play' | 'production'

function scopeForProject(project: Project | undefined): WorkspaceScope | undefined {
  return project?.id != null && project.activeWorldId != null && project.activeWorkId != null
    ? { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId }
    : undefined
}

function adventurePages(): Record<string, { label: string; mode: PageMode; studioView?: StudioView }> {
  return {
  library: { label: getSfHelperCopy().text("/source_6ab5652fbfff81843dc2bf57"), mode: 'play' },
  vision: { label: getSfHelperCopy().text("/source_d7bd687377a48355dbbb6926"), mode: 'production', studioView: 'confirm' },
  systems: { label: getSfHelperCopy().text("/source_1fa2d34fd604e87f8c0f14da"), mode: 'production', studioView: 'confirm' },
  production: { label: getSfHelperCopy().text("/source_ec4f5ed75dbb4999ee011c6c"), mode: 'production', studioView: 'production' },
  map: { label: getSfHelperCopy().text("/source_91aaf06885b8006009139da3"), mode: 'production', studioView: 'production' },
  actions: { label: getSfHelperCopy().text("/source_3abd7d43e08ff0fcde313c8a"), mode: 'production', studioView: 'production' },
  quests: { label: getSfHelperCopy().text("/source_71afec48f7eb4638c402b6bd"), mode: 'production', studioView: 'production' },
  review: { label: getSfHelperCopy().text("/source_2ee6b1b555b6058bff91bfdc"), mode: 'production', studioView: 'review' },
  'media-all': { label: getSfHelperCopy().text("/source_510ec32a3e89dce4aeef37a1"), mode: 'production', studioView: 'review' },
  release: { label: getSfHelperCopy().text("/source_644617290bd69c33dff723e5"), mode: 'production', studioView: 'release' },
  play: { label: getSfHelperCopy().text("/source_63659616a8117949d9b35659"), mode: 'play' },
  playmap: { label: getSfHelperCopy().text("/source_e0b21549b37a930e90df16de"), mode: 'play' },
  history: { label: getSfHelperCopy().text("/source_b99bfe596bb3b285467e94b5"), mode: 'play' },
  runtime: { label: getSfHelperCopy().text("/source_7cab2814af6027be3e6ad9ba"), mode: 'play' },
}
}

/** Product-owned S2/S3 production and runtime entry for the two text-game products. */
export default function TextGameDevelopmentPage({ openWorld = false }: { openWorld?: boolean }) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const routeProduct = openWorld ? 'text-open-world' as const : 'text-adventure' as const
  const base = openWorld ? 'openworld' : 'adventure'
  const title = openWorld ? getSfHelperCopy().text("/source_78aae56382b0cb425ad90007") : getSfHelperCopy().text("/source_fdd98c4e5429081e3775c316")
  const { pageId: routePageId } = useParams<{ pageId?: string }>()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const pageId = routePageId ?? (openWorld ? 'runtime' : 'library')
  const pages = adventurePages()
  const page = pages[pageId] ?? pages.library
  const queryMode = params.get('mode') === 'production' ? 'production' : null
  const encodedHandoff = params.get('worldHandoff')
  const [projects, setProjects] = useState<Project[]>([])
  const [error, setError] = useSfProjectMessageState('')
  const mode: PageMode = encodedHandoff || queryMode ? 'production' : page.mode
  const [lastAdventureWorkspace, setLastAdventureWorkspace] = useState(readAdventureWorkspace)
  const [workOwners, setWorkOwners] = useState<Array<{ id?: number; projectId: number; worldId: number }>>([])
  const session = Number(params.get('session')) || null
  const [handoff, setHandoff] = useState<ProductProductionHandoffV1 | null>(null)
  const activeWorldGroupId = useWorldGroupStore(state => state.activeGroupId)
  const settingsReturn = useMemo(
    () => parseTextOpenWorldSettingsReturnV1(location.state),
    [location.state],
  )

  useEffect(() => {
    const subscription = liveQuery(() => db.projects.toArray()).subscribe({
      next: setProjects,
      error: cause => setError(preserveSfProjectMessage(cause, String(cause), "string")),
    })
    return () => subscription.unsubscribe()
  }, [setError])

  useEffect(() => {
    if (openWorld) return
    const subscription = liveQuery(() => db.works.toArray()).subscribe({
      next: rows => setWorkOwners(rows.map(({ id, projectId, worldId }) => ({ id, projectId, worldId }))),
      error: cause => setError(preserveSfProjectMessage(cause, String(cause), "string")),
    })
    return () => subscription.unsubscribe()
  }, [openWorld, setError])

  const returnProjectId = settingsReturn?.sourceKind === 'novel'
    ? settingsReturn.activeWorkProjectId
    : settingsReturn?.activeWorldProjectId
  const remembered = !openWorld && !params.has('project') && !encodedHandoff ? lastAdventureWorkspace : null
  const requestedProjectId = Number(params.get('project')) || returnProjectId || remembered?.projectId || 0
  const project = projects.find(candidate => candidate.id === requestedProjectId)
  const projectId = project?.id
  const workId = Number(params.get('work')) || remembered?.workId || project?.activeWorkId
  const worldId = project?.activeWorldId
  const scope = useMemo<WorkspaceScope | undefined>(() => (
    projectId != null && workId != null && worldId != null
      && (openWorld || workOwners.some(work => work.id === workId && work.projectId === projectId && work.worldId === worldId))
      ? { projectId, worldId, workId }
      : undefined
  ), [projectId, worldId, workId, openWorld, workOwners])

  useEffect(() => {
    if (!openWorld && scope) {
      rememberAdventureWorkspace(scope)
      setLastAdventureWorkspace(current => current?.projectId === scope.projectId && current.worldId === scope.worldId && current.workId === scope.workId ? current : scope)
    }
  }, [openWorld, scope])
  const worldProject = projects.find(candidate => candidate.id === settingsReturn?.activeWorldProjectId)
    ?? (settingsReturn?.sourceKind === 'novel' || project?.workspacePurpose !== 'world-engine' ? undefined : project)
  const novelProject = projects.find(candidate => candidate.id === settingsReturn?.activeWorkProjectId)
    ?? (settingsReturn?.sourceKind === 'world-release' || project?.workspacePurpose !== 'independent-work' ? undefined : project)
  const worldScope = scopeForProject(worldProject)
  const novelScope = scopeForProject(novelProject)
  const creatorSourceReady = openWorld && mode === 'production' && Boolean(worldScope || novelScope)
  const initialCreatorSource = settingsReturn?.sourceKind
    ?? (project?.workspacePurpose === 'independent-work' ? 'novel' : 'world-release')

  const decision = evaluateProductEntryV1({
    productId: openWorld ? 'upper.text-open-world' : 'upper.text-adventure',
    channel: currentProductCatalogChannelV1(),
    experimentalOptIn: currentExperimentalProductOptInV1(),
  })

  useEffect(() => {
    let active = true
    setHandoff(null)
    if (!encodedHandoff) return () => { active = false }
    void (async () => {
      const parsed = parseProductProductionHandoffV1(JSON.parse(encodedHandoff))
      if (parsed.productType !== routeProduct) throw new SfProjectCopyError("/source_270cde992677f32d24e337b8", '交接产品不匹配')
      const release = await db.worldReleases.get(parsed.worldReleaseId)
      if (!release || release.contentHash !== parsed.worldContentHash) {
        throw new SfProjectCopyError("/source_f6b0a7bcffa71d1f5914f5d7", '交接世界版本不存在或已变化')
      }
      if (!active) return
      setHandoff(parsed)
      if (!params.has('project')) {
        const next = new URLSearchParams(params)
        next.set('project', String(release.projectId))
        navigate({ search: next.toString() }, { replace: true })
      }
    })().catch(cause => { if (active) setError(preserveSfProjectMessage(cause, String(cause), "string")) })
    return () => { active = false }
  }, [encodedHandoff, navigate, params, routeProduct, setError])

  const productionDecision = productPlatformCapabilityViewV1(lang, 'product-production-v3', {
    environment: currentProductPlatformEnvironmentV1(),
    experimentalProject: false,
    authorOptIn: project?.productPlatformOptIns?.productProductionV3 === true,
    onlineServiceConfigured: false,
    aiGmBetaGatePassed: currentAiGmBetaGatePassedV1(),
  })

  const workspacePath = (nextPage: string, extra?: {
    session?: number | null; mode?: PageMode; scope?: WorkspaceScope
  }) => {
    const next = new URLSearchParams()
    const nextProjectId = extra?.scope?.projectId ?? projectId
    const nextWorkId = extra?.scope?.workId ?? workId
    if (nextProjectId != null) next.set('project', String(nextProjectId))
    if (nextWorkId != null) next.set('work', String(nextWorkId))
    const nextSession = extra?.session === undefined ? session : extra.session
    if (nextSession != null) next.set('session', String(nextSession))
    if (openWorld && extra?.mode) next.set('mode', extra.mode)
    const search = next.toString()
    return `/${base}/${nextPage}${search ? `?${search}` : ''}`
  }

  const navigation = openWorld
    ? [
        { label: getSfHelperCopy().text("/source_991e63fe292063b64ae00e6a"), path: workspacePath('runtime', { mode: 'play' }), active: mode === 'play' },
        { label: getSfHelperCopy().text("/source_da2dadcd3ff9c5bc455a1fb2"), path: workspacePath('runtime', { mode: 'production' }), active: mode === 'production' },
        { label: getSfHelperCopy().text("/source_6f0841bfad97cb0b2b72b8ba"), path: '/settings' },
      ]
    : [
        { label: getSfHelperCopy().text("/source_6ab5652fbfff81843dc2bf57"), path: workspacePath('library', { session: null }), active: pageId === 'library' },
        { label: getSfHelperCopy().text("/source_d7bd687377a48355dbbb6926"), path: workspacePath('vision', { session: null }), active: ['vision', 'systems'].includes(pageId) },
        { label: getSfHelperCopy().text("/source_ec4f5ed75dbb4999ee011c6c"), path: workspacePath('production', { session: null }), active: ['production', 'map', 'actions', 'quests'].includes(pageId) },
        { label: getSfHelperCopy().text("/source_e8682be72e5dfc1954110d3c"), path: workspacePath('review', { session: null }), active: ['review', 'media-all'].includes(pageId) },
        { label: getSfHelperCopy().text("/source_644617290bd69c33dff723e5"), path: workspacePath('release', { session: null }), active: pageId === 'release' },
        { label: getSfHelperCopy().text("/source_63659616a8117949d9b35659"), path: workspacePath('play'), active: ['play', 'playmap', 'history'].includes(pageId) },
        { label: getSfHelperCopy().text("/source_6f0841bfad97cb0b2b72b8ba"), path: '/settings' },
      ]

  const chooseProject = (nextProjectId: string) => {
    const next = new URLSearchParams()
    next.set('project', nextProjectId)
    if (!openWorld && !nextProjectId) { rememberAdventureWorkspace(null); setLastAdventureWorkspace(null) }
    navigate({ pathname: `/${base}/${pageId}`, search: next.toString() })
    setHandoff(null)
  }

  const openPlayer = (nextSession: number | null, playerScope?: WorkspaceScope) => {
    navigate(workspacePath(openWorld ? 'runtime' : 'play', {
      session: nextSession,
      mode: 'play',
      scope: playerScope,
    }))
  }

  const openCreatorSettings = (target: TextOpenWorldCreatorBriefResumeTargetV1) => {
    const creatorReturn: TextOpenWorldSettingsReturnV1 = {
      schema: 'storyforge.text-open-world-settings-return',
      version: 1,
      activeWorkProjectId: novelProject?.id ?? null,
      activeWorldProjectId: worldProject?.id ?? null,
      sourceKind: target.sourceBinding.kind,
      ...target,
    }
    navigate('/settings', { state: { storyforgeProductHubReturn: creatorReturn } })
  }

  const adventureFrame = (children: ReactNode) => <AdventureProductFrame
    projects={projects} projectId={projectId} producing={mode === 'production'} page={page.label}
    libraryPath={workspacePath('library', { session: null })}
    productionPath={workspacePath('production', { session: null })}
    navigation={navigation} onChooseProject={chooseProject}
  >{children}</AdventureProductFrame>

  if (!openWorld && mode === 'play') return adventureFrame(<>
    {error && <p role="alert">{error}</p>}
    {scope && project ? <ErrorBoundary key={`${scope.projectId}:${scope.worldId}:${scope.workId}`}><Suspense fallback={<p className="adventure-page-loading"><SfProjectMessage id="/source_c95cb347fde58bf8488b00d5" /></p>}>
      <AdventureGamePlayer key={scope.workId} project={project} scope={scope}
        worldGroupId={project.enableMultiWorld ? activeWorldGroupId : null} initialSessionId={session}
        onOpenSession={openPlayer}
        onOpenLibrary={() => navigate(workspacePath('library', { session: null }))} />
    </Suspense></ErrorBoundary> : <div className="adventure-page-empty"><span className="adventure-eyebrow"><SfProjectMessage id="/source_72afef2feb779e39cb28df58" /></span><p><SfProjectMessage id="/source_33639b40bea69caa4c114379" /></p></div>}
  </>)

  const studio = <>
    <section className="lf-paper">
      <h3>{title} · {openWorld ? <SfProjectMessage2 id="/source_22e23f069fd736734e4f3c6e" /> : <SfProjectMessage2 id="/source_66d038dffd6825538beeb08e" />}</h3>
      <p>{openWorld ? sfProjectCopy.text("/source_6436a821524569eb9aca71c6") : sfProjectCopy.text("/source_350d9e42f9c4e5efab0720b0")}</p>
      {openWorld && <div className="home-actions">
        <button className="lf-action lf-action-primary" onClick={() => navigate('/play/salt-ridge')}>
          <SfProjectMessage id="/source_602a09f328b272a0b1d2e5de" params={{ p0: originals.titles.salt }} /></button>
        <small><SfProjectMessage id="/source_c15adcccf3297e6b271bd983" /></small>
      </div>}
      {!decision.enterable
        ? <p role="status"><SfProjectMessage id="/source_a364b857eb494b39f0eda5a7" /></p>
        : null}
      {openWorld && <label><SfProjectMessage id="/source_7fdb7a7135610e236c2d99cf" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a638c1cfb79aeefb56aa27a5")} value={projectId ?? ''} onChange={event => chooseProject(event.target.value)}>
              <option value=""><SfProjectMessage3 id="/source_fee1e44469747a3414d3adcc" /></option>
              {projects.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
            </select>)}} /></label>}
    </section>
    {openWorld && mode === 'play' && <section className="lf-paper">
      <h2><SfProjectMessage id="/source_f00ac5a59d71e167be901a22" /></h2>
      <p><SfProjectMessage id="/source_24bff3ea873b99ca09c6814a" /></p>
      <BuiltinGameShelf />
    </section>}
    {error && <p role="alert">{error}</p>}
    {!error && (creatorSourceReady || (scope && project)) && <section className="lf-paper">
      <Suspense fallback={<p><SfProjectMessage id="/source_86b6d0d63062ba81715ba823" /></p>}>
        {mode === 'production'
          ? openWorld && decision.enterable
            ? <TextOpenWorldCreatorWorkflow
                key={`${initialCreatorSource}:${handoff?.worldReleaseId ?? 'none'}:${handoff?.worldContentHash ?? 'none'}`}
                worldScope={worldScope ?? null}
                novelScope={novelScope ?? null}
                worldGroupId={worldProject?.enableMultiWorld ? activeWorldGroupId : null}
                initialSource={handoff}
                initialSourceKind={initialCreatorSource}
                initialView={settingsReturn ? 'readiness' : 'brief'}
                initialResumeTarget={settingsReturn}
                onOpenSettings={openCreatorSettings}
                onPreviewStarted={(creatorScope, id) => openPlayer(id, creatorScope)}
                onPublished={creatorScope => openPlayer(null, creatorScope)}
              />
            : productionDecision.enabled || !decision.enterable
            ? <ProductProductionStudio
                scope={scope!}
                worldGroupId={project!.enableMultiWorld ? activeWorldGroupId : null}
                allowedProducts={[routeProduct]}
                initialProduct={routeProduct}
                initialSource={handoff}
                authorOptIn={project!.productPlatformOptIns?.productProductionV3 === true}
                view={page.studioView ?? 'production'}
                onPublished={() => openPlayer(null)}
                onPreviewStarted={(_, id) => openPlayer(id)}
              />
            : <div>
                <h3><SfProjectMessage id="/source_dab4dcf4e753f30cc1264524" /></h3>
                <p>{productionDecision.notice}</p>
                <button
                  className="lf-action"
                  disabled={!decision.enterable}
                  onClick={() => void updateWorkspace(project!.id!, {
                    productPlatformOptIns: {
                      ...project!.productPlatformOptIns,
                      productProductionV3: true,
                    },
                  }).catch(cause => setError(preserveSfProjectMessage(cause, String(cause), "string")))}
                >
                  <SfProjectMessage id="/source_d6fc74399b4d61c576cf4e1f" /></button>
              </div>
          : <TextOpenWorldPlayer
              key={`${scope!.projectId}:${scope!.worldId}:${scope!.workId}`}
              project={project!} scope={scope!}
              worldGroupId={project!.enableMultiWorld ? activeWorldGroupId : null}
              initialSessionId={session}
              onSessionSelected={selectedSessionId => {
                const next = new URLSearchParams(params)
                if (selectedSessionId == null) next.delete('session')
                else next.set('session', String(selectedSessionId))
                navigate({ search: next.toString() }, { replace: true, state: location.state })
              }}
            />}
      </Suspense>
    </section>}
    {decision.enterable && !error && openWorld && mode === 'production' && !creatorSourceReady && <section className="lf-paper" data-testid="text-open-world-source-empty">
      <h3><SfProjectMessage id="/source_f6c37a89055c3be419ba7f07" /></h3>
      <p><SfProjectMessage id="/source_79b31add439ca18cab09fb37" /></p>
    </section>}
  </>
  return openWorld
    ? <ProductFrame product={base} title={title} page={page.label} navigation={navigation} className="open-world-product-page">{studio}</ProductFrame>
    : adventureFrame(<ErrorBoundary key={`${pageId}:${projectId}:${workId}`}>{studio}</ErrorBoundary>)
}
