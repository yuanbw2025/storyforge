import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { projectUiMessageText, type ProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import {
  lazy, Suspense, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react'
import { liveQuery } from 'dexie'
import { useLocation, useNavigate } from 'react-router'
import type { McpGrantScope } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { allowsMcpWorkshopTools, type WorkshopTool } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import { useAIStream } from '../../hooks/useAIStream'
import { useTranslation } from '../../i18n'
import { useProjectCopy } from '../../i18n/project-copy-react'
import { subscribeClientAccount } from '../../lib/account/client-account'
import { ClientAccountWindowContext } from '../account/account-window'
import { communityClientConfig } from '../../lib/community-works/config'
import { WORKSHOP_PREFERENCES_CHANGED, WORKSHOP_PREVIEW_KEY, workshopPreviewEnabled } from '../../lib/extensions/workshop-preferences'
import type { McpApplication, McpApproval, McpPerformanceLabActivity } from '../../lib/storyforge-mcp/application'
import type { CommunityRecruitmentDraft } from '../../lib/storyforge-mcp/community-recruitment'
import { McpAuthorWindow } from '../../lib/storyforge-mcp/author-window'
import { prepareMcpGrant, readMcpAccount } from '../../lib/storyforge-mcp/authorization'
import { captureMcpWorkshopSafeModeStartup } from '../../lib/storyforge-mcp/workshop-safe-mode'
import {
  mcpStdioConfiguration, openMcpWindow, publishMcpWorkshopTools, readMcpPublicCommunity,
  receiveMcpDelivery, replyToMcpDelivery, revokeMcpWindow,
} from '../../lib/storyforge-mcp/channel'
import { McpContext, type McpAuthorizationRequest, type McpConnection, type McpSettingsContext } from '../../lib/storyforge-mcp/connection-context'
import type { Project } from '../../lib/types'
import { IS_MODEL_DISABLED_BUILD } from '../../lib/showcase/policy'

async function updateWorkshopCatalog(connection: McpConnection, tools: WorkshopTool[]) {
  const key = JSON.stringify(tools.map(tool => tool.name).sort())
  const signal = connection.controller.signal
  if (signal.aborted || key === connection.workshopCatalogKey) return
  connection.workshopCatalogKey = key
  await publishMcpWorkshopTools(connection.window, ++connection.workshopCatalogSequence, tools, signal)
}

const AuthorApproval = lazy(() => import('./mcp-approval/AuthorApproval'))

export default function StoryForgeMcpProvider({ children, accountOnly = false, mountedAuthorWindow, publishRemoteContext, takeRemoteRequest }: {
  children?: ReactNode
  mountedAuthorWindow?: McpAuthorWindow
  accountOnly?: boolean
  publishRemoteContext?: (context: McpSettingsContext) => void
  takeRemoteRequest?: () => McpAuthorizationRequest | undefined
}) {
  const consentCopy = useProjectCopy()
  const navigate = useNavigate()
  const accountWindow = useContext(ClientAccountWindowContext)
  const safePluginsInUrl = new URLSearchParams(useLocation().search).get('safe-plugins') === '1'
  const [active, setActive] = useState<McpConnection | null>(null)
  const [performanceActivity, setPerformanceActivity] = useState<McpPerformanceLabActivity | null>(null)
  const performanceHost = useRef<HTMLDivElement>(null)
  const [approvals, setApprovals] = useState<McpApproval[]>([])
  const { lang } = useTranslation()
  const notices = {
    disconnected: consentCopy.text('/source_04fc260fe3d302e89455f157'),
    pairing: consentCopy.text('/source_b0b5dfbb789bf38c6cc7408e'),
    signIn: consentCopy.text('/source_8325cf7c8246200ed8d7321f'),
    connection: consentCopy.text('/source_fb79a37df1685d0d2e09c7a9'),
    stop: consentCopy.text('/source_0ea80464dff8efa669f47517'),
  }
  const [feedback, setNotice] = useState<{ kind: keyof typeof notices } | { message: ProjectUiMessage } | null>(null)
  const notice = feedback === null ? '' : 'kind' in feedback ? notices[feedback.kind] : projectUiMessageText(feedback.message, lang)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const current = useRef<McpConnection>(null)
  const authorWindow = useRef<McpAuthorWindow>(null)
  const windowLifetime = useRef<AbortController>(null)
  const opening = useRef(false)
  const [reviewing, setReviewing] = useState<string | null>(null)
  const proseStream = useAIStream()

  const close = useCallback(() => {
    const connection = current.current
    if (!connection) return
    current.current = null
    connection.controller.abort()
    connection.app.dispose()
    setActive(null)
    setPerformanceActivity(null)
    void revokeMcpWindow(connection.window).catch(() => {})
    if (accountOnly) {
      authorWindow.current?.close()
      authorWindow.current = null
    }
  }, [accountOnly])

  const connectionLost = useCallback((connection: McpConnection) => {
    if (current.current !== connection) return
    close()
    setNotice({ kind: 'disconnected' })
  }, [close, setNotice])

  useEffect(() => {
    const lifetime = new AbortController()
    windowLifetime.current = lifetime
    if (!accountOnly) {
      captureMcpWorkshopSafeModeStartup()
      const actor = mountedAuthorWindow ?? new McpAuthorWindow()
      authorWindow.current = actor
      if (mountedAuthorWindow) setReady(true)
      else void actor.start().then(() => { if (authorWindow.current === actor) setReady(true) })
    }
    const unsubscribe = subscribeClientAccount(() => {
      const connection = current.current
      if (connection && connection.app.auth.accountSession !== readMcpAccount().session) close()
    })
    window.addEventListener('pagehide', close)
    return () => {
      lifetime.abort()
      close()
      if (!mountedAuthorWindow) authorWindow.current?.close()
      unsubscribe()
      authorWindow.current = null
      windowLifetime.current = null
      window.removeEventListener('pagehide', close)
    }
  }, [accountOnly, close, mountedAuthorWindow])

  useEffect(() => {
    if (!active || !allowsMcpWorkshopTools(active.app.auth.capability, active.app.auth.product)) return
    let watcher: { unsubscribe(): void } | undefined
    let revision = 0
    let disposed = false
    const fail = () => {
      if (!disposed) connectionLost(active)
    }
    const refresh = async () => {
      const currentRevision = ++revision
      watcher?.unsubscribe()
      if (safePluginsInUrl || !workshopPreviewEnabled()) {
        await updateWorkshopCatalog(active, [])
        return
      }
      const { listMcpWorkshopWorkflows } = await import('../../lib/storyforge-mcp/workshop-workflows')
      if (disposed || revision !== currentRevision || active.controller.signal.aborted) return
      watcher = liveQuery(async () => await listMcpWorkshopWorkflows(active.app.auth)).subscribe({
        next: tools => { void updateWorkshopCatalog(active, tools).catch(fail) }, error: fail,
      })
    }
    const configure = () => { void refresh().catch(fail) }
    const storage = (event: StorageEvent) => { if (event.key === WORKSHOP_PREVIEW_KEY || event.key === null) configure() }
    window.addEventListener(WORKSHOP_PREFERENCES_CHANGED, configure)
    window.addEventListener('storage', storage)
    configure()
    return () => {
      disposed = true
      watcher?.unsubscribe()
      window.removeEventListener(WORKSHOP_PREFERENCES_CHANGED, configure)
      window.removeEventListener('storage', storage)
    }
  }, [active, safePluginsInUrl, connectionLost])

  const receive = useCallback(async (connection: McpConnection) => {
    const signal = connection.controller.signal
    try {
      while (!signal.aborted) {
        const request = await receiveMcpDelivery(connection.window, signal)
        if (!request || signal.aborted) continue
        const result = await connection.app.dispatch(request.name, request.args)
        if (!signal.aborted) await replyToMcpDelivery(connection.window, request.deliveryId, result)
      }
    } catch {
      connectionLost(connection)
    }
  }, [connectionLost])

  const open = useCallback(async (...[capability, projectId, community, onlineBindingKey, pairing]: McpAuthorizationRequest) => {
    const lifetime = windowLifetime.current
    let actor = authorWindow.current
    if (!lifetime || (!actor && !accountOnly) || opening.current || current.current) return
    if ((accountOnly && capability !== 'device-account') || (capability === 'device-account' && !accountWindow?.read().required)) return
    opening.current = true
    setBusy(true)
    setNotice(null)
    let authorized: McpConnection | undefined
    try {
      if (capability === 'device-client-update') {
        const bridge = window.storyforgeClient
        if (!bridge?.updateReceipt || !(await bridge.getState()).mcpUpdateReceipts) return
      }
      if (!actor) {
        actor = new McpAuthorWindow()
        authorWindow.current = actor
        await actor.start()
        if (lifetime.signal.aborted || authorWindow.current !== actor) return
      }
      const [grant, { McpApplication }] = await Promise.all([
        prepareMcpGrant(capability, projectId), import('../../lib/storyforge-mcp/application'),
      ])
      if (lifetime.signal.aborted || authorWindow.current !== actor) return
      let extra: Awaited<ReturnType<typeof import('../../lib/storyforge-mcp/community-recruitment').prepareCommunityRecruitmentGrant>>
        | Awaited<ReturnType<typeof import('../../lib/storyforge-mcp/community-creator').prepareMcpCreatorGrant>>
        | Awaited<ReturnType<typeof import('../../lib/storyforge-mcp/online-room').prepareMcpOnlineRoomGrant>> | undefined
      if (capability === 'community-creator') {
        if (!community || !('panel' in community)) throw new ProjectCopyError('/source_348c433d8e84a6cc0f18494a', 'Open the creator submission panel first.')
        const { prepareMcpCreatorGrant } = await import('../../lib/storyforge-mcp/community-creator')
        extra = await prepareMcpCreatorGrant(community, readMcpAccount().id)
      }
      if (capability === 'community-lfg-discovery' || capability === 'community-lfg-account') {
        if (!community || !('worldGroupId' in community)) throw new ProjectCopyError('/source_6805c95118a9559926da46e3', 'Select the community service in the StoryForge group center.')
        const { prepareCommunityRecruitmentGrant } = await import('../../lib/storyforge-mcp/community-recruitment')
        extra = await prepareCommunityRecruitmentGrant(capability, community, readMcpAccount().id)
      }
      if (capability === 'workspace-ttrpg-online') {
        if (!onlineBindingKey) throw new ProjectCopyError('/source_e7fb686710167300cb6a7865', 'Open the native tabletop room before authorizing it.')
        const { prepareMcpOnlineRoomGrant } = await import('../../lib/storyforge-mcp/online-room')
        extra = await prepareMcpOnlineRoomGrant(onlineBindingKey, readMcpAccount().id)
      }
      const scope = { ...grant, ...extra }
      const connection = await openMcpWindow(capability, scope.product, pairing, (scope.product === 'world-engine' || scope.product === 'independent.longform') && scope.narrativePreview === true)
      if (lifetime.signal.aborted || scope.accountSession !== readMcpAccount().session || authorWindow.current !== actor) {
        void revokeMcpWindow(connection).catch(() => {})
        return
      }
      const controller = new AbortController()
      const app: McpApplication = new McpApplication({
        ...scope, expiresAt: connection.expiresAt, signal: controller.signal,
      }, actor, setApprovals, (message, localized) => setNotice({ message: localized ?? message }), navigate, { start: proseStream.start, stop: proseStream.stop },
      capability === 'community-works-discovery' ? (query, signal) => readMcpPublicCommunity(connection, query, signal) : undefined,
      capability === 'device-account' ? accountWindow : undefined,
      capability === 'device-client-update' ? connection.browserToken : undefined, {
        getHost: () => performanceHost.current,
        onActivity: activity => { if (current.current?.app === app) setPerformanceActivity(activity) },
      })
      authorized = { app, window: connection, controller, workshopCatalogSequence: 0, workshopCatalogKey: '[]' }
      current.current = authorized
      if (app.auth.communityCreator) {
        const { panel } = app.auth.communityCreator
        if (panel.aborted) { close(); return }
        panel.addEventListener('abort', () => { if (current.current === authorized) close() }, { once: true, signal: controller.signal })
      }
      if (allowsMcpWorkshopTools(capability, scope.product) && workshopPreviewEnabled()) {
        const { listMcpWorkshopWorkflows } = await import('../../lib/storyforge-mcp/workshop-workflows')
        await updateWorkshopCatalog(authorized, await listMcpWorkshopWorkflows(app.auth))
      }
      if (current.current !== authorized) return
      setActive(authorized)
      void receive(authorized)
    } catch {
      if (authorized && current.current === authorized) close()
      setNotice({ kind: pairing ? 'pairing' : capability === 'device-community-works' && !authorized ? 'signIn' : 'connection' })
    } finally {
      if (accountOnly && !current.current && actor && authorWindow.current === actor) {
        actor.close()
        authorWindow.current = null
      }
      opening.current = false
      setBusy(false)
    }
  }, [accountOnly, accountWindow, close, navigate, proseStream.start, proseStream.stop, receive, setNotice])

  const context = useMemo<McpSettingsContext>(() => ({ connection: active, notice,
    busy: busy || Boolean(publishRemoteContext && !ready && !accountOnly), remote: Boolean(publishRemoteContext), open, disconnect: close,
  }), [active, notice, busy, ready, accountOnly, publishRemoteContext, open, close])
  useEffect(() => { publishRemoteContext?.(context) }, [context, publishRemoteContext])
  useEffect(() => {
    if ((!ready && !accountOnly) || !takeRemoteRequest) return
    const request = takeRemoteRequest()
    if (request) void open(...request)
  }, [accountOnly, open, ready, takeRemoteRequest])

  const approval = approvals[0]
  const visibleApproval = approval && reviewing !== approval.operationId
  return <McpContext.Provider value={context}>
    {accountOnly || ready ? children : !publishRemoteContext && <p role="status" className="p-5 text-sm">{consentCopy.text('/source_216a5d94eba59ca8438d98b1')}</p>}
    <section aria-label={consentCopy.text('/source_7ff613ed52313bfb4198866c')} hidden={!performanceActivity}
      className="fixed bottom-4 left-4 right-4 z-40 max-w-md space-y-2 rounded border border-border bg-bg-surface p-3 shadow-lg">
      {performanceActivity && <>
        <p className="truncate text-sm font-semibold"><SfProjectMessage id="/source_49b51f9bfd488dd8f5b4fbb6" params={{p0: (performanceActivity.title), p1: (performanceActivity.buildNumber)}} /></p>
        <div className="flex items-center justify-between gap-2 text-xs">
          <progress aria-label={consentCopy.text('/source_d86cea6571c775ae8e794671')}
            max={performanceActivity.durationMs} value={performanceActivity.progress?.elapsedMs ?? 0} />
          <span>{performanceActivity.progress?.sceneSamples ?? 0} {consentCopy.text('/source_def607cea50f5ca9d576f5f1')}</span>
          <button type="button" className="lf-action" disabled={performanceActivity.stopping}
            onClick={() => { void active?.app.cancel(performanceActivity.operationId).catch(() => setNotice({ kind: 'stop' })) }}>
            {consentCopy.text('/source_b8ed4728f98b3c794c94360e')}
          </button>
        </div>
      </>}
      <div ref={performanceHost} data-testid="mcp-product-performance-surface" />
    </section>
    {active && visibleApproval && <Suspense fallback={null}>
      <AuthorApproval key={approval.operationId} approval={approval} app={active.app}
        onReview={() => setReviewing(approval.operationId)} />
    </Suspense>}
    {active && approval && !visibleApproval && <button type="button" className="lf-action fixed bottom-4 right-4 z-40"
      onClick={() => setReviewing(null)}>{consentCopy.text('/source_bba45e264ec5ab6a0c70a7e8')}</button>}
  </McpContext.Provider>
}

function useMcpPairingControls(context: McpSettingsContext | null) {
  const [url, setUrl] = useState('')
  const [code, setCode] = useState('')
  const ready = !context?.remote || Boolean(url.trim() && /^[A-Za-z0-9_-]{43}$/.test(code.trim()))
  const open = (...request: McpAuthorizationRequest) => {
    if (!context) return
    if (!context.remote) { void context.open(...request); return }
    if (!ready) return
    const [scope, projectId, recruitment, onlineBindingKey] = request
    const pairing = { url, code: code.trim() }
    setCode('')
    void context.open(scope, projectId, recruitment, onlineBindingKey, pairing)
  }
  return { url, setUrl, code, setCode, ready, open }
}

function McpRemotePairingFields({ pairing, disabled }: { pairing: ReturnType<typeof useMcpPairingControls>; disabled: boolean }) {
  const native = useProjectCopy()
  return <div className="my-2 grid w-full gap-2 text-sm">
    <label className="grid gap-1">
      {native.text('/source_8d0600ed2ff900eef8cd0c44')}
      <input className="rounded border border-border bg-bg-base px-2 py-1" type="url" value={pairing.url} disabled={disabled}
        onChange={event => pairing.setUrl(event.target.value)} autoComplete="off" inputMode="url" />
    </label>
    <label className="grid gap-1">
      {native.text('/source_d9a8f207ead2b92da22db83f')}
      <input className="rounded border border-border bg-bg-base px-2 py-1" type="password" value={pairing.code} disabled={disabled}
        onChange={event => pairing.setCode(event.target.value)} autoComplete="off" />
    </label>
    <p className="break-all text-text-secondary">{native.text('/source_4e1b4d7503d56cfa2ddc0740')} · {location.origin}</p>
  </div>
}

export function StoryForgeMcpCreator({ baseUrl, accessToken, scope }: Pick<CommunityRecruitmentDraft, 'baseUrl' | 'accessToken' | 'scope'>) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const native = useProjectCopy()
  const lifetime = useRef<AbortController | null>(null)
  useLayoutEffect(() => {
    const panel = new AbortController()
    lifetime.current = panel
    return () => { panel.abort(); lifetime.current = null }
  }, [baseUrl, accessToken, scope?.projectId, scope?.worldId, scope?.workId])
  if (!context || !scope) return null
  if (context.connection?.app.auth.communityCreator) return <StoryForgeMcpSettings />
  const connected = Boolean(baseUrl.trim() && accessToken?.trim())
  return <section aria-label={native.text('/source_162ef36cd1c0bdc90928dc03')} className="mb-3 space-y-2 text-sm">
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection)}
      onClick={() => {
        const panel = lifetime.current?.signal
        if (panel) pairing.open('community-creator', undefined, { baseUrl, accessToken, scope, panel })
      }}>
      {connected ? (native.text('/source_e595e6fdd55016b66adb5f16'))
        : (native.text('/source_f6e9c623e18b4bdf58fd1a19'))}
    </button>
    <p>{native.text('/source_87f11d902c0655e8215bf689')}</p>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpRecruitment({ baseUrl, accessToken, scope, worldGroupId }: CommunityRecruitmentDraft) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const native = useProjectCopy()
  const connection = context?.connection?.app.auth.communityRecruitment
  const disconnect = context?.disconnect
  const bound = connection?.workspace?.scope
  const browserEndpoint = (baseUrl ?? '').trim().replace(/\/+$/, '')
  const ownerChanged = Boolean(bound && (!scope || bound.projectId !== scope.projectId || bound.worldId !== scope.worldId || bound.workId !== scope.workId
    || connection?.workspace?.worldGroupId !== worldGroupId))
  useEffect(() => {
    if (connection && (connection.baseUrl !== browserEndpoint || ownerChanged ||
      connection.accessToken !== undefined && connection.accessToken !== accessToken?.trim())) disconnect?.()
  }, [connection, browserEndpoint, ownerChanged, accessToken, disconnect])
  if (!context) return null
  if (connection) return <StoryForgeMcpSettings />
  if (!browserEndpoint) return null
  const draft = { baseUrl, accessToken, scope, worldGroupId }
  return <section aria-label={native.text('/source_fef287b1a5afca620899fb22')} className="mb-3 flex flex-wrap gap-2 text-sm">
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection)}
      onClick={() => pairing.open('community-lfg-discovery', undefined, draft)}>
      {native.text('/source_15bf4baaea5ece1a9f271648')}
    </button>
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection) || !accessToken?.trim()}
      onClick={() => pairing.open('community-lfg-account', undefined, draft)}>
      {native.text('/source_27cd973f6874ab93f18135b9')}
    </button>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpOnlineRoom({ bindingKey, roomId }: { bindingKey: string; roomId: string }) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const native = useProjectCopy()
  if (!context) return null
  if (context.connection) return <StoryForgeMcpSettings />
  return <section className="mt-3 text-sm" aria-label={native.text('/source_ef089af51378f658e6911e2c')}>
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || !roomId}
      onClick={() => pairing.open('workspace-ttrpg-online', undefined, undefined, bindingKey)}>
      {native.text('/source_a64b240cd8b2501a3d40247d')}
    </button>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpSettings({ project, accountOnly = false }: { project?: Project | null; accountOnly?: boolean }) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const accountWindow = useContext(ClientAccountWindowContext)
  const [copied, setCopied] = useState<'remote-copied' | 'remote-denied' | 'config-copied' | 'config-denied' | null>(null)
  const [clientUpdatesAvailable, setClientUpdatesAvailable] = useState(false)
  const [pairableProjectId, setPairableProjectId] = useState<number | null>(null)
  const projectId = project?.id
  const connectionAvailable = context !== null
  const { lang } = useTranslation()
  const native = useProjectCopy()
  useEffect(() => {
    if (projectId == null || accountOnly || !connectionAvailable) return
    const watch = liveQuery(() => prepareMcpGrant('workspace-read', projectId).then(() => projectId, () => null))
      .subscribe(setPairableProjectId)
    return () => watch.unsubscribe()
  }, [projectId, accountOnly, connectionAvailable])
  useEffect(() => {
    const bridge = window.storyforgeClient
    if (accountOnly || !bridge?.updateReceipt) return
    let active = true
    void bridge.getState().then(state => { if (active) setClientUpdatesAvailable(Boolean(state.supported && state.mcpUpdateReceipts)) }).catch(() => {})
    return () => { active = false }
  }, [accountOnly])
  if (!context) return null
  const { connection, notice, busy } = context
  const grantedTitles: Partial<Record<McpGrantScope, string>> = {
    library: native.text('/source_e54ddc64f5af5c8f3dae5159'),
    'project-create': native.text('/source_62d14776ec9a27f67c4e44be'),
    'project-import': native.text('/source_b37ab7b133a7e298feb5e2f2'),
    'device-memory-workspace': native.text('/source_b832a74c9d66078e598008fb'),
    'device-appearance': native.text('/source_91d6e66d4860fdf5401397c4'),
    'device-model-config': native.text('/source_b639487a6a1b2520ae79525e'),
    'device-account': native.text('/source_ce15f4d044392d7a41428bdd'),
    'device-client-update': native.text('/source_4d456bc6601c8470f04f13a4'),
    'device-usage-maintenance': native.text('/source_e530e1feed35261b6595953b'),
    'device-cloud-backup': native.text('/source_fde1168c20d74dfe1f8d8200'),
    'device-community-works': native.text('/source_148e3a43b2e92d7d0a733359'),
    'community-works-discovery': native.text('/source_8496e5408c69e2bc7fd339c3'),
    'community-creator': native.text('/source_ebcf44fe496242e3793aaa4b'),
    'community-lfg-discovery': native.text('/source_bad69a1002d9742a67abbecd'),
    'community-lfg-account': native.text('/source_1c524894150017926f44e707'),
    'workspace-ttrpg-online': native.text('/source_515e82765c04643ac88ff659'),
    'device-feedback': native.text('/source_c65059386cc4c99231644e2e'),
    'device-prompt-assets': native.text('/source_7a5e9228ad989f33b5e6f1b2'),
    'device-workshop': native.text('/source_d00c960cc0d43c207852f37a'),
  }
  const clipboardNotices = {
    'remote-copied': native.text('/source_2e3b77879b78aea297c00ec8'),
    'remote-denied': native.text('/source_d7809ca1e730681a6ded8ee5'),
    'config-copied': native.text('/source_fa51e0be4e60f3cb2a52c481'),
    'config-denied': native.text('/source_821adc218b7d74a1a8af3dfa'),
  }
  const copy = async (format: 'codex' | 'vscode' | 'copilot' | 'json') => {
    if (!connection) return
    if ('remoteUrl' in connection.window) {
      try {
        await navigator.clipboard.writeText(connection.window.remoteUrl)
        setCopied('remote-copied')
      } catch {
        setCopied('remote-denied')
      }
      return
    }
    const { command, args, env } = mcpStdioConfiguration(connection.window)
    const lines = ['[mcp_servers.storyforge]', 'command = ' + JSON.stringify(command), 'args = ' + JSON.stringify(args), '', '[mcp_servers.storyforge.env]']
    for (const [name, value] of Object.entries(env)) lines.push(name + ' = ' + JSON.stringify(value))
    try {
      const stdio = { type: 'stdio', command, args, env }
      const config = format === 'vscode' ? { servers: { storyforge: stdio } }
        : { mcpServers: { storyforge: format === 'copilot' ? stdio : { command, args, env } } }
      await navigator.clipboard.writeText(format === 'codex' ? lines.join('\n') : JSON.stringify(config, null, 2))
      setCopied('config-copied')
    } catch {
      setCopied('config-denied')
    }
  }
  return <section className="mb-4 rounded-xl border border-border bg-bg-surface p-4" aria-label="StoryForge MCP">
    <h3 className="font-semibold text-text-primary">StoryForge MCP</h3>
    {connection ? <>
      <p className="my-2 text-sm text-text-secondary">
        {connection.app.auth.workspace?.title ?? grantedTitles[connection.app.auth.capability]}
        {connection.app.auth.capability === 'workspace-lifecycle' && (native.text('/source_2891af4124dfdd0aa9d95228'))}
        {' · '}{connection.window.expiresAt === null
          ? (native.text('/source_eb49eb5b1cf4d8ddfda8d447'))
          : native.text('/source_06092b37e2622094c78bc1cb', { p0: new Date(connection.window.expiresAt).toLocaleTimeString(lang) })}
      </p>
      {'remoteUrl' in connection.window && <p className="my-2 break-all text-sm"><code>{connection.window.remoteUrl}</code></p>}
      <div className="flex flex-wrap gap-2 text-sm">
        {'remoteUrl' in connection.window ? (
          <button type="button" className="lf-action" onClick={() => { void copy('json') }}>{native.text('/source_4c5ec94e01d5fa7a5b3cc73b')}</button>
        ) : <>
          <button type="button" className="lf-action" onClick={() => { void copy('codex') }}>{native.text('/source_8ae60b86979890e205d8a681')}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('vscode') }}>{native.text('/source_ad2a978460ec8dac901f7624')}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('copilot') }}>{native.text('/source_2a7b7a35c04a09a428cec6d6')}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('json') }}>{native.text('/source_4741b7b83ec2f52307760dd1')}</button>
        </>}
        <button type="button" className="lf-action" onClick={() => { setCopied(null); context.disconnect() }}>{native.text('/source_720e20a183294c935e3e00b8')}</button>
      </div>
      {copied && <p role="status" className="mt-2 text-sm">{clipboardNotices[copied]}</p>}
    </> : <>
      <p className="my-2 text-sm text-text-secondary">{context.remote
        ? (native.text('/source_5348475c99878db4d910e6da'))
        : (native.text('/source_b2237a419d97459e2d8f994c'))}</p>
      {context.remote && <McpRemotePairingFields pairing={pairing} disabled={busy} />}
      <div className="flex flex-wrap gap-2 text-sm">
        {accountWindow?.read().required && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-account') }}>
          {native.text('/source_94f4b34a0f4cdfc52092ae88')}
        </button>}
        {!accountOnly && <>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('library') }}>
          {native.text('/source_9212f118b301bba3f6cac800')}
        </button>
        {projectId != null && pairableProjectId === projectId && <>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-read', projectId) }}>
            {native.text('/source_d5b1ad5e399ebd5ef11cfe88')}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-author', projectId) }}>
            {native.text('/source_092d55400b5379645f64bbf3')}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-lifecycle', projectId) }}>
            {native.text('/source_bbb52312e51a37d0f8ef4dfd')}
          </button>
        </>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('project-import') }}>
          {native.text('/source_922cb9cada783167a299d322')}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('project-create') }}>
          {native.text('/source_438e5f903a1dd819564e08c3')}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-memory-workspace') }}>
          {native.text('/source_83e09d47ca9ba0f4c9b9e4e0')}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-appearance') }}>
          {native.text('/source_35c0e742ec39ed0b762044d9')}
        </button>
        {clientUpdatesAvailable && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-client-update') }}>
          {native.text('/source_9d12de430713564c17ad1d86')}
        </button>}
        {!IS_MODEL_DISABLED_BUILD && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-model-config') }}>
          {native.text('/source_c6ac2c931f8a0bb78ab20c8d')}
        </button>}
        {!IS_MODEL_DISABLED_BUILD && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-usage-maintenance') }}>
          {native.text('/source_fe8b69d7e557aa5dfb0fc0e3')}
        </button>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-cloud-backup') }}>
          {native.text('/source_f7323466ce5d3f5dacfdba1a')}
        </button>
        {communityClientConfig() && <>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('community-works-discovery') }}>
            {native.text('/source_12381f34f7f6f46c5aadd2c3')}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-community-works') }}>
            {native.text('/source_c2f59dcb9a38f147e92acfab')}
          </button>
        </>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-feedback') }}>
          {native.text('/source_0d921315f1cda9854a46557f')}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-prompt-assets') }}>
          {native.text('/source_9afa326df7358494c2f99c74')}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-workshop') }}>
          {native.text('/source_210fe074cbe84b672c4da290')}
        </button>
        </>}
      </div>
    </>}
    {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
  </section>
}
