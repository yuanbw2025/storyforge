import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { flushSync } from 'react-dom'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { findMountedWorkPanelLayout, type WorkPanelLayoutKind } from '../editor/mounted-panel-layout'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNovelOwner } from './chapters'

type Change = McpToolArguments['storyforge_work_layout_change']
const instances = new WeakMap<object, string>()
const changedLayout = () => new McpActionError('conflict', new ProjectCopyText('/source_61d77fc36fadbf17d3c219b5', 'Read the current visible panel layout before requesting its change.'))

function captureLayout(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, panel: WorkPanelLayoutKind) {
  assertMcpNovelOwner(owner)
  assertMcpAuthorization(auth)
  const layout = findMountedWorkPanelLayout(owner.scope, panel)
  const state = layout?.read()
  if (!layout || !state) throw mcpUnavailable()
  let instance = instances.get(layout)
  if (!instance) {
    instance = crypto.randomUUID()
    instances.set(layout, instance)
  }
  const revision = hashCanonicalValueInTransactionV1({ instance, state })
  const { sequence: _sequence, ...readback } = state
  return { layout, status: { panel, workId: owner.scope.workId, revision, ...readback,
    canResize: !state.stacked && !state.collapsed && !state.busy } }
}

export function readMcpWorkPanelLayout(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, panel: WorkPanelLayoutKind) {
  return captureLayout(auth, owner, panel).status
}

function checkedLayout(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: Change) {
  const current = captureLayout(auth, owner, input.panel)
  const { status } = current
  if (status.revision !== input.expectedRevision || status.busy) throw changedLayout()
  if (input.change.kind === 'resize' &&
    (!status.canResize || input.change.width < status.minWidth || input.change.width > status.maxWidth)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_6a96938147e85d6c7eb4164e', 'Use an allowed divider width while the sidebar is expanded in the side-by-side layout.'))
  }
  return current
}

export function previewMcpWorkPanelLayout(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: Change) {
  return checkedLayout(auth, owner, input).status
}

export function applyMcpWorkPanelLayout(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: Change) {
  const before = checkedLayout(auth, owner, input)
  const { change } = input
  flushSync(() => before.layout.change(change))
  const after = captureLayout(auth, owner, input.panel)
  if (before.layout !== after.layout) throw changedLayout()
  if (change.kind === 'resize' ? after.status.width !== change.width : after.status.collapsed !== (change.kind === 'collapse')) {
    throw new ProjectCopyError('/source_9b608addca5bbaba3d5e1e21', 'The connected panel did not apply the sidebar change.')
  }
  return { ...after.status, changed: before.status.revision !== after.status.revision }
}
