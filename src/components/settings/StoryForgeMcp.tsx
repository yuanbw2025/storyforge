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

const LOCAL_GRANT_TITLES: Partial<Record<McpGrantScope, { zh: string; en: string }>> = {
  library: { zh: '本机作品与世界列表', en: 'Local library' },
  'project-create': { zh: '创建新工作区', en: 'Create a workspace' },
  'project-import': { zh: '导入新工作区', en: 'Import a new workspace' },
  'device-memory-workspace': { zh: '本机记忆工作区启停', en: 'Local memory workspace switch' },
  'device-appearance': { zh: '本机外观、阅读与跑团试用设置', en: 'Device appearance, reading and tabletop preview' },
  'device-model-config': { zh: '本机模型连接与预设', en: 'Local model connections and presets' },
  'device-account': { zh: '本机登录和账号', en: 'Local sign-in and account' },
  'device-client-update': { zh: '桌面客户端更新', en: 'Desktop client updates' },
  'device-usage-maintenance': { zh: '本机 AI 消耗统计清空', en: 'Clearing local AI usage records' },
  'device-cloud-backup': { zh: 'GitHub 云备份账户与本机设置', en: 'GitHub backup account and local settings' },
  'device-community-works': { zh: '当前社区作品集账号的投稿', en: 'Submissions for the current community account' },
  'community-works-discovery': { zh: '社区公开作品', en: 'Public community works' },
  'community-creator': { zh: '当前作品的社区发行申请', en: 'Community submissions for this Work' },
  'community-lfg-discovery': { zh: '社区公开招募', en: 'Public community recruitment' },
  'community-lfg-account': { zh: '当前账号的社区招募与在线席位', en: 'Recruitment and online seats for the current community account' },
  'workspace-ttrpg-online': { zh: '当前在线跑团房间和席位', en: 'The current online tabletop room and seat' },
  'device-feedback': { zh: '本机反馈与处理进展', en: 'Feedback and follow-up in this browser' },
  'device-prompt-assets': { zh: '本机提示词模板与实验工作流', en: 'Local prompt templates and experiments' },
  'device-workshop': { zh: '本机工坊与已安装的插件包', en: 'Local Workshop and installed plugin packages' },
}

const AuthorApproval = lazy(() => import('./mcp-approval/AuthorApproval'))

export default function StoryForgeMcpProvider({ children, accountOnly = false, mountedAuthorWindow, publishRemoteContext, takeRemoteRequest }: {
  children?: ReactNode
  mountedAuthorWindow?: McpAuthorWindow
  accountOnly?: boolean
  publishRemoteContext?: (context: McpSettingsContext) => void
  takeRemoteRequest?: () => McpAuthorizationRequest | undefined
}) {
  const navigate = useNavigate()
  const accountWindow = useContext(ClientAccountWindowContext)
  const safePluginsInUrl = new URLSearchParams(useLocation().search).get('safe-plugins') === '1'
  const [active, setActive] = useState<McpConnection | null>(null)
  const [performanceActivity, setPerformanceActivity] = useState<McpPerformanceLabActivity | null>(null)
  const performanceHost = useRef<HTMLDivElement>(null)
  const [approvals, setApprovals] = useState<McpApproval[]>([])
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const current = useRef<McpConnection>(null)
  const authorWindow = useRef<McpAuthorWindow>(null)
  const windowLifetime = useRef<AbortController>(null)
  const opening = useRef(false)
  const [reviewing, setReviewing] = useState<string | null>(null)
  const proseStream = useAIStream()
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'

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
    setNotice(zh ? '连接已断开。可以在设置中重新授权。' : 'The connection ended. Authorize again in Settings.')
  }, [close, zh])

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
    setNotice('')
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
        if (!community || !('panel' in community)) throw new Error('Open the creator submission panel first.')
        const { prepareMcpCreatorGrant } = await import('../../lib/storyforge-mcp/community-creator')
        extra = await prepareMcpCreatorGrant(community, readMcpAccount().id)
      }
      if (capability === 'community-lfg-discovery' || capability === 'community-lfg-account') {
        if (!community || !('worldGroupId' in community)) throw new Error('Select the community service in the StoryForge group center.')
        const { prepareCommunityRecruitmentGrant } = await import('../../lib/storyforge-mcp/community-recruitment')
        extra = await prepareCommunityRecruitmentGrant(capability, community, readMcpAccount().id)
      }
      if (capability === 'workspace-ttrpg-online') {
        if (!onlineBindingKey) throw new Error('Open the native tabletop room before authorizing it.')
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
      }, actor, setApprovals, setNotice, navigate, { start: proseStream.start, stop: proseStream.stop },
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
      setNotice(pairing ? (zh ? '远程配对失败。请检查 HTTPS 地址、配对码和允许的数据设备来源。'
        : 'Remote pairing failed. Check the HTTPS URL, pairing code, and allowed data device origin.')
        : capability === 'device-community-works' && !authorized
          ? (zh ? '请先在此窗口的社区作品集投稿界面登录，再授权管理投稿。' : 'Sign in to the community works collection in this window and authorize again.')
          : (zh ? '无法连接到此窗口。请检查应用和项目是否已经打开。' : 'This window could not connect. Check that the application and workspace are open.'))
    } finally {
      if (accountOnly && !current.current && actor && authorWindow.current === actor) {
        actor.close()
        authorWindow.current = null
      }
      opening.current = false
      setBusy(false)
    }
  }, [accountOnly, accountWindow, close, navigate, proseStream.start, proseStream.stop, receive, zh])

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
    {accountOnly || ready ? children : !publishRemoteContext && <p role="status" className="p-5 text-sm">{zh ? '正在打开 StoryForge…' : 'Opening StoryForge…'}</p>}
    <section aria-label={zh ? '浏览器性能验收' : 'Browser performance lab'} hidden={!performanceActivity}
      className="fixed bottom-4 left-4 right-4 z-40 max-w-md space-y-2 rounded border border-border bg-bg-surface p-3 shadow-lg">
      {performanceActivity && <>
        <p className="truncate text-sm font-semibold">{performanceActivity.title} · Build #{performanceActivity.buildNumber}</p>
        <div className="flex items-center justify-between gap-2 text-xs">
          <progress aria-label={zh ? '浏览器性能验收进度' : 'Browser performance progress'}
            max={performanceActivity.durationMs} value={performanceActivity.progress?.elapsedMs ?? 0} />
          <span>{performanceActivity.progress?.sceneSamples ?? 0} {zh ? '场景采样' : 'scene samples'}</span>
          <button type="button" className="lf-action" disabled={performanceActivity.stopping}
            onClick={() => { void active?.app.cancel(performanceActivity.operationId).catch(() =>
              setNotice(zh ? '无法停止当前验收。' : 'The lab could not be stopped.')) }}>
            {zh ? '停止性能验收' : 'Stop performance lab'}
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
      onClick={() => setReviewing(null)}>{zh ? '查看 MCP 请求' : 'View MCP request'}</button>}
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

function McpRemotePairingFields({ pairing, disabled, zh }: { pairing: ReturnType<typeof useMcpPairingControls>; disabled: boolean; zh: boolean }) {
  return <div className="my-2 grid w-full gap-2 text-sm">
    <label className="grid gap-1">
      {zh ? '远程 MCP 地址' : 'Remote MCP URL'}
      <input className="rounded border border-border bg-bg-base px-2 py-1" type="url" value={pairing.url} disabled={disabled}
        onChange={event => pairing.setUrl(event.target.value)} autoComplete="off" inputMode="url" />
    </label>
    <label className="grid gap-1">
      {zh ? '一次性配对码' : 'One-time pairing code'}
      <input className="rounded border border-border bg-bg-base px-2 py-1" type="password" value={pairing.code} disabled={disabled}
        onChange={event => pairing.setCode(event.target.value)} autoComplete="off" />
    </label>
    <p className="break-all text-text-secondary">{zh ? '当前数据设备来源' : 'Current data device origin'} · {location.origin}</p>
  </div>
}

export function StoryForgeMcpCreator({ baseUrl, accessToken, scope }: Pick<CommunityRecruitmentDraft, 'baseUrl' | 'accessToken' | 'scope'>) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  const lifetime = useRef<AbortController | null>(null)
  useLayoutEffect(() => {
    const panel = new AbortController()
    lifetime.current = panel
    return () => { panel.abort(); lifetime.current = null }
  }, [baseUrl, accessToken, scope?.projectId, scope?.worldId, scope?.workId])
  if (!context || !scope) return null
  if (context.connection?.app.auth.communityCreator) return <StoryForgeMcpSettings />
  const connected = Boolean(baseUrl.trim() && accessToken?.trim())
  return <section aria-label={zh ? '创作者发行 MCP' : 'Creator submission MCP'} className="mb-3 space-y-2 text-sm">
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} zh={zh} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection)}
      onClick={() => {
        const panel = lifetime.current?.signal
        if (panel) pairing.open('community-creator', undefined, { baseUrl, accessToken, scope, panel })
      }}>
      {connected ? (zh ? '授权管理当前作品的发行申请' : 'Authorize submissions for this Work')
        : (zh ? '授权复验当前作品的本地发行包' : 'Authorize local package verification')}
    </button>
    <p>{zh ? '仅限所选作品。切换作品、服务、凭据或离开此页会断开授权。' : 'Limited to this Work. Switching Work, service, credentials or leaving this panel disconnects access.'}</p>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpRecruitment({ baseUrl, accessToken, scope, worldGroupId }: CommunityRecruitmentDraft) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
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
  return <section aria-label={zh ? '社区招募 MCP' : 'Community recruitment MCP'} className="mb-3 flex flex-wrap gap-2 text-sm">
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} zh={zh} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection)}
      onClick={() => pairing.open('community-lfg-discovery', undefined, draft)}>
      {zh ? '授权浏览社区招募' : 'Authorize public recruitment'}
    </button>
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || Boolean(context.connection) || !accessToken?.trim()}
      onClick={() => pairing.open('community-lfg-account', undefined, draft)}>
      {zh ? '授权管理本账号招募和在线席位' : 'Authorize this account’s recruitment and seats'}
    </button>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpOnlineRoom({ bindingKey, roomId }: { bindingKey: string; roomId: string }) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  if (!context) return null
  if (context.connection) return <StoryForgeMcpSettings />
  return <section className="mt-3 text-sm" aria-label={zh ? '在线跑团 MCP' : 'Online tabletop MCP'}>
    {context.remote && <McpRemotePairingFields pairing={pairing} disabled={context.busy} zh={zh} />}
    <button type="button" className="lf-action" disabled={context.busy || !pairing.ready || !roomId}
      onClick={() => pairing.open('workspace-ttrpg-online', undefined, undefined, bindingKey)}>
      {zh ? '授权操作当前在线房间' : 'Authorize this online room'}
    </button>
    {context.notice && <p role="status">{context.notice}</p>}
  </section>
}

export function StoryForgeMcpSettings({ project, accountOnly = false }: { project?: Project | null; accountOnly?: boolean }) {
  const context = useContext(McpContext)
  const pairing = useMcpPairingControls(context)
  const accountWindow = useContext(ClientAccountWindowContext)
  const [copied, setCopied] = useState('')
  const [clientUpdatesAvailable, setClientUpdatesAvailable] = useState(false)
  const [pairableProjectId, setPairableProjectId] = useState<number | null>(null)
  const projectId = project?.id
  const connectionAvailable = context !== null
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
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
  const copy = async (format: 'codex' | 'vscode' | 'copilot' | 'json') => {
    if (!connection) return
    if ('remoteUrl' in connection.window) {
      try {
        await navigator.clipboard.writeText(connection.window.remoteUrl)
        setCopied(zh ? '已复制。请在客户端填入此地址，再通过 OAuth 登录。' : 'Copied. Enter this URL in your client and sign in with OAuth.')
      } catch {
        setCopied(zh ? '无法写入剪贴板。可直接复制上方地址。' : 'Clipboard access is unavailable. Copy the address shown above.')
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
      setCopied(zh ? '已复制。请粘贴到客户端的用户配置。' : 'Copied. Paste into your client’s user configuration.')
    } catch {
      setCopied(zh ? '无法写入剪贴板。请允许浏览器访问剪贴板。' : 'Clipboard access is unavailable. Allow clipboard access in the browser.')
    }
  }
  return <section className="mb-4 rounded-xl border border-border bg-bg-surface p-4" aria-label="StoryForge MCP">
    <h3 className="font-semibold text-text-primary">StoryForge MCP</h3>
    {connection ? <>
      <p className="my-2 text-sm text-text-secondary">
        {connection.app.auth.workspace?.title ?? LOCAL_GRANT_TITLES[connection.app.auth.capability]?.[zh ? 'zh' : 'en']}
        {connection.app.auth.capability === 'workspace-lifecycle' && (zh ? ' · 项目与作品删除' : ' · Project and work deletion')}
        {' · '}{connection.window.expiresAt === null
          ? (zh ? '当前窗口已授权，可随时撤销' : 'This window is authorized. Revoke at any time.')
          : (zh ? '授权至 ' : 'Authorized until ') + new Date(connection.window.expiresAt).toLocaleTimeString()}
      </p>
      {'remoteUrl' in connection.window && <p className="my-2 break-all text-sm"><code>{connection.window.remoteUrl}</code></p>}
      <div className="flex flex-wrap gap-2 text-sm">
        {'remoteUrl' in connection.window ? (
          <button type="button" className="lf-action" onClick={() => { void copy('json') }}>{zh ? '复制远程 MCP 地址' : 'Copy remote MCP URL'}</button>
        ) : <>
          <button type="button" className="lf-action" onClick={() => { void copy('codex') }}>{zh ? '复制 Codex 配置' : 'Copy Codex config'}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('vscode') }}>{zh ? '复制 VS Code 配置' : 'Copy VS Code config'}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('copilot') }}>{zh ? '复制 Copilot Global 配置' : 'Copy Copilot Global config'}</button>
          <button type="button" className="lf-action" onClick={() => { void copy('json') }}>{zh ? '复制 MCP JSON' : 'Copy MCP JSON'}</button>
        </>}
        <button type="button" className="lf-action" onClick={() => { setCopied(''); context.disconnect() }}>{zh ? '撤销连接' : 'Revoke connection'}</button>
      </div>
      {copied && <p role="status" className="mt-2 text-sm">{copied}</p>}
    </> : <>
      <p className="my-2 text-sm text-text-secondary">{context.remote
        ? (zh ? '填写配对信息并选择授权范围。请保持此窗口打开。' : 'Enter the pairing details and choose a scope. Keep this window open.')
        : (zh ? '选择本机客户端的授权范围。请保持此窗口打开。' : 'Choose the local client’s scope. Keep this window open.')}</p>
      {context.remote && <McpRemotePairingFields pairing={pairing} disabled={busy} zh={zh} />}
      <div className="flex flex-wrap gap-2 text-sm">
        {accountWindow?.read().required && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-account') }}>
          {zh ? '授权管理本机登录' : 'Authorize local account actions'}
        </button>}
        {!accountOnly && <>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('library') }}>
          {zh ? '授权浏览本机作品列表' : 'Authorize local library access'}
        </button>
        {projectId != null && pairableProjectId === projectId && <>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-read', projectId) }}>
            {zh ? '授权读取当前工作区' : 'Authorize workspace reads'}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-author', projectId) }}>
            {zh ? '授权操作当前工作区' : 'Authorize workspace actions'}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('workspace-lifecycle', projectId) }}>
            {zh ? '授权删除当前工作区或其中作品' : 'Authorize deletion in this workspace'}
          </button>
        </>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('project-import') }}>
          {zh ? '授权导入新工作区' : 'Authorize a new workspace import'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('project-create') }}>
          {zh ? '授权创建新工作区' : 'Authorize workspace creation'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-memory-workspace') }}>
          {zh ? '授权启停本机记忆工作区' : 'Authorize the local memory workspace switch'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-appearance') }}>
          {zh ? '授权调整本机外观、阅读与跑团试用设置' : 'Authorize appearance, reader and tabletop preview settings'}
        </button>
        {clientUpdatesAvailable && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-client-update') }}>
          {zh ? '授权桌面客户端更新' : 'Authorize desktop client updates'}
        </button>}
        {!IS_MODEL_DISABLED_BUILD && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-model-config') }}>
          {zh ? '授权管理本机模型配置' : 'Authorize local model configuration'}
        </button>}
        {!IS_MODEL_DISABLED_BUILD && <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-usage-maintenance') }}>
          {zh ? '授权清空本机 AI 消耗记录' : 'Authorize clearing local AI usage records'}
        </button>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-cloud-backup') }}>
          {zh ? '授权管理 GitHub 云备份' : 'Authorize GitHub cloud backups'}
        </button>
        {communityClientConfig() && <>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('community-works-discovery') }}>
            {zh ? '授权浏览社区公开作品' : 'Authorize public community reading'}
          </button>
          <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-community-works') }}>
            {zh ? '授权管理社区作品集投稿' : 'Authorize community submissions'}
          </button>
        </>}
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-feedback') }}>
          {zh ? '授权管理本机反馈' : 'Authorize feedback in this browser'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-prompt-assets') }}>
          {zh ? '授权管理本机提示词模板与工作流' : 'Authorize local prompt assets'}
        </button>
        <button type="button" className="lf-action" disabled={busy || !pairing.ready} onClick={() => { pairing.open('device-workshop') }}>
          {zh ? '授权管理本机工坊插件包' : 'Authorize local Workshop packages'}
        </button>
        </>}
      </div>
    </>}
    {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
  </section>
}
