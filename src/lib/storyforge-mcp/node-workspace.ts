import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useWorldGroupStore } from '../../stores/world-group'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { workPath } from '../home/catalog'
import { findMountedNodeWorkspace, type MountedNodeWorkspace } from '../node-authoring/mounted-workspace'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { describeMcpNodeFlowView } from './node-flows'

type Owner = WorkspaceOwnershipResolution
type OpenFlow = McpToolArguments['storyforge_node_flow_open']

export async function readMcpActiveNodeWorkspace(owner: Owner) {
  const workspace = findMountedNodeWorkspace(owner.scope)
  const state = workspace?.read()
  if (!workspace || !state?.ready) throw mcpUnavailable()
  const base = { worldGroupId: workspace.worldGroupId, dirty: state.dirty, busy: state.busy }
  if (state.flow?.id == null) return { ...base, path: workPath(owner, 'visual-workflows'), flowId: null }
  const flow = await describeMcpNodeFlowView(owner, state.flow.id)
  if (findMountedNodeWorkspace(owner.scope) !== workspace || workspace.read().flow?.id !== flow.flowId) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_9a314fe613e7dccddcdbae74', 'The displayed node graph changed. Read the native canvas again.'))
  }
  return { ...base, ...flow }
}

async function waitForNodeWorkspace(owner: Owner, isCurrent: () => boolean, ready: (entry: MountedNodeWorkspace) => boolean) {
  const deadline = performance.now() + 8_000
  while (isCurrent()) {
    const workspace = findMountedNodeWorkspace(owner.scope)
    if (workspace?.read().ready && ready(workspace)) return workspace
    if (performance.now() >= deadline) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
}

const busyWorkspace = () => new McpActionError('conflict', new ProjectCopyText('/source_43e485752037aa1ab2e99e15', 'Pause, cancel or finish the native node run before switching graphs.'))

export async function openMcpNodeWorkspace(owner: Owner, auth: McpAuthorization, input: OpenFlow,
  navigate: (path: string) => Promise<void>, isOpen: (path: string) => boolean) {
  const plan = await describeMcpNodeFlowView(owner, input.flowId, input.expectedRevision)
  const result = { ...plan, editorOpened: false }
  const pending = () => ({ state: 'needs_verification' as const, result, message: 'The requested native node canvas has not been verified.' })
  if (findMountedNodeWorkspace(owner.scope)?.read().busy) throw busyWorkspace()
  await navigate(plan.path)
  const isCurrent = () => !auth.signal.aborted && isOpen(plan.path)
  const workspace = await waitForNodeWorkspace(owner, isCurrent, () => true)
  if (!workspace) return pending()
  const groupId = plan.group?.id ?? null
  if (workspace.worldGroupId !== groupId) {
    if (workspace.read().busy) throw busyWorkspace()
    await flushPendingEditsV1()
    await describeMcpNodeFlowView(owner, input.flowId, input.expectedRevision)
    await assertWorkspaceCommitAuthority(auth)
    const groups = useWorldGroupStore.getState()
    if (!isCurrent() || findMountedNodeWorkspace(owner.scope) !== workspace || groupId == null
      || groups.loadedScope?.projectId !== owner.scope.projectId
      || groups.loadedScope.worldId !== owner.scope.worldId || !groups.groups.some(group => group.id === groupId)) return pending()
    if (workspace.read().busy) throw busyWorkspace()
    if (workspace.read().dirty) throw new McpActionError('conflict', new ProjectCopyText('/source_c9a6e519ee161a1e917b14e3', 'The author edited the current canvas before the world group could be changed.'))
    groups.setActiveGroup(groupId)
  }
  const target = await waitForNodeWorkspace(owner, isCurrent, entry => entry.worldGroupId === groupId)
  if (!target) return pending()
  await target.select(input.flowId, async () => {
    await describeMcpNodeFlowView(owner, input.flowId, input.expectedRevision)
    await assertWorkspaceCommitAuthority(auth)
    if (!isCurrent() || findMountedNodeWorkspace(owner.scope) !== target) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_1e1aa34a1c4434c2c2c6c33f', 'The authoring window changed before the requested graph was selected.'))
    }
    if (target.read().dirty) throw new McpActionError('conflict', new ProjectCopyText('/source_eb8e4401d776350271baf2d3', 'The author edited the current canvas before the requested graph could be selected.'))
  })
  const hasRequestedGraph = (entry: MountedNodeWorkspace) => {
    const state = entry.read()
    return entry.worldGroupId === groupId && !state.dirty && state.flow?.id === input.flowId
      && hashCanonicalValueInTransactionV1(state.flow) === input.expectedRevision
  }
  const selected = await waitForNodeWorkspace(owner, isCurrent, hasRequestedGraph)
  assertMcpAuthorization(auth)
  if (!selected) return pending()
  await assertWorkspaceCommitAuthority(auth)
  return isCurrent() && findMountedNodeWorkspace(owner.scope) === selected && hasRequestedGraph(selected)
    ? { state: 'completed' as const, result: { ...plan, editorOpened: true } } : pending()
}
