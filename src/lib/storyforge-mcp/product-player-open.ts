import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { ProjectUiMessage } from '../../i18n/project-message-state'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useWorldGroupStore } from '../../stores/world-group'
import { evaluateCurrentProductEntryV1, productCatalogIdForProductionV1 } from '../product/product-catalog'
import { hashProductRuntimeStateV1 } from '../product/runtime-core'
import type { ProductRuntimeSession, ProductRuntimeState, WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable } from './authorization'

const playerKinds = {
  storyforge_adventure_player_open: 'text-adventure',
  storyforge_avg_player_open: 'avg',
  storyforge_town_player_open: 'ai-town',
} as const
type PlayerTool = keyof typeof playerKinds
type PlayerKind = typeof playerKinds[PlayerTool]
type OpenSave = McpToolArguments[PlayerTool]
type Owner = WorkspaceOwnershipResolution
type PlayerState = {
  scope: WorkspaceScope | null
  worldGroupId: number | null
  loading: boolean
  error: ProjectUiMessage
  selectedSessionId: number | null
  selectedSourceSessionId?: number | null
  sessions: ProductRuntimeSession[]
  runtimeState: ProductRuntimeState
}

const routes = { 'text-adventure': '/adventure/play', avg: '/avg/play', 'ai-town': '/town/play' }

async function readPlayer(owner: Owner, kind: PlayerKind, sessionId: number) {
  switch (kind) {
    case 'text-adventure': return (await import('./adventure-player')).readAdventurePlayer(owner, sessionId)
    case 'ai-town': return (await import('./town-player')).readTown(owner, sessionId)
    case 'avg': {
      const native = await (await import('./avg-player')).readBoundAvgPlayer(owner, sessionId)
      return { ...native, summary: native.view }
    }
  }
}

async function playerStateReader(kind: PlayerKind): Promise<() => PlayerState> {
  switch (kind) {
    case 'text-adventure': return (await import('../../stores/adventure-game-player')).useAdventureGamePlayerStore.getState
    case 'avg': return (await import('../../stores/avg-game-player')).useAvgGamePlayerStore.getState
    case 'ai-town': return (await import('../../stores/ai-town-player')).useAiTownPlayerStore.getState
  }
}

function playerHead({ session, summary }: Awaited<ReturnType<typeof readPlayer>>) {
  return { sessionId: summary.sessionId, title: session.title, status: session.status,
    releaseId: session.productReleaseId, buildId: session.productBuildId, runtimeSourceHash: session.runtimeSourceHash,
    baseSequence: summary.baseSequence, baseStateHash: summary.baseStateHash }
}

export async function prepareMcpProductPlayerOpen(owner: Owner, tool: PlayerTool, input: OpenSave) {
  const kind = playerKinds[tool]
  if (!evaluateCurrentProductEntryV1(productCatalogIdForProductionV1(kind)).enterable) throw mcpUnavailable()
  const native = await readPlayer(owner, kind, input.sessionId)
  const groupId = kind === 'text-adventure' && owner.project.enableMultiWorld ? useWorldGroupStore.getState().activeGroupId : null
  if ((native.session.worldGroupId ?? null) !== groupId || native.source.runtimePackage.productType !== kind) throw mcpUnavailable()
  const runtime = playerHead(native)
  if (runtime.runtimeSourceHash !== input.runtimeSourceHash || runtime.baseStateHash !== input.baseStateHash || runtime.baseSequence !== input.baseSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_1c794cddf0115d000c11c5c9', 'Read the current player screen and select its exact native save head.'))
  }
  const search = new URLSearchParams({ project: String(owner.scope.projectId), work: String(owner.scope.workId), session: String(input.sessionId) })
  return { kind, groupId, path: `${routes[kind]}?${search}`, runtime }
}

export async function readMcpOpenedProductPlayer(owner: Owner, approved: Awaited<ReturnType<typeof prepareMcpProductPlayerOpen>>,
  isCurrent: () => boolean) {
  const { path, kind, groupId, runtime: expected } = approved
  const readState = await playerStateReader(kind)
  const deadline = performance.now() + 12_000
  while (isCurrent()) {
    const state = readState()
    if (!state.loading && !state.error && state.scope?.projectId === owner.scope.projectId && state.scope.worldId === owner.scope.worldId
      && state.scope.workId === owner.scope.workId && state.worldGroupId === groupId && state.selectedSessionId === expected.sessionId
      && (state.selectedSourceSessionId === undefined || state.selectedSourceSessionId === expected.sessionId)) {
      const selected = state.sessions.find(session => session.id === expected.sessionId)
      if (selected?.runtimeSourceHash === expected.runtimeSourceHash) {
        const runtime = playerHead(await readPlayer(owner, kind, expected.sessionId))
        if (runtime.runtimeSourceHash !== expected.runtimeSourceHash || runtime.releaseId !== expected.releaseId || runtime.buildId !== expected.buildId) break
        const loadedHash = await hashProductRuntimeStateV1(state.runtimeState)
        if (isCurrent() && readState() === state && loadedHash === runtime.baseStateHash) {
          return { path, runtime, source: runtime.releaseId != null ? 'release' as const : 'build-preview' as const }
        }
      }
    }
    if (performance.now() >= deadline) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new McpActionError('conflict', new ProjectCopyText('/source_d1abeefec710f146fc750723', 'The connected StoryForge player did not load the approved save.'))
}
