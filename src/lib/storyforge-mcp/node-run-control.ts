import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { activeAuthoringRunExecution, stopActiveAuthoringRun } from '../node-authoring/run-control'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, type McpAuthorization } from './authorization'
import { readMcpNodeRunIdentity, type NodeFlowReview } from './node-flows'
import type { McpResult } from './receipts'

type Status = McpToolArguments['storyforge_node_run_control_status']
type Control = McpToolArguments['storyforge_node_run_control']
type Execution = Pick<Control, 'flowId' | 'runId' | 'executionId'>
type Owner = WorkspaceOwnershipResolution

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_3b1895d4ad23c7f7ee0a45b6', 'The selected native node execution is no longer active in this StoryForge window.'))

export async function getMcpNodeRunControl(owner: Owner, input: Status) {
  const { flow, row } = await readMcpNodeRunIdentity(owner, input)
  const executionId = row.status === 'running' ? activeAuthoringRunExecution(owner.scope, input.flowId, input.runId) : undefined
  return { flow, status: { ...input, status: row.status, executionId: executionId ?? null,
    actions: executionId ? ['pause', 'cancel'] : [] } }
}

export async function previewMcpNodeRunControl(owner: Owner, input: Control) {
  const { flow, status } = await getMcpNodeRunControl(owner, input)
  if (status.executionId !== input.executionId) throw changed()
  return { label: flow.name, action: input.action, before: { runId: input.runId, status: status.status },
    after: { action: input.action, executionId: input.executionId } } satisfies NodeFlowReview
}

export async function readMcpNodeRunStopReceipt(owner: Owner, execution: Execution, operationId: string) {
  const { row } = await readMcpNodeRunIdentity(owner, execution)
  const receipt = row.stopReceipts?.find(item => item.operationId === operationId && item.executionId === execution.executionId)
  return receipt && { flowId: execution.flowId, runId: execution.runId, ...receipt }
}

export async function controlMcpNodeRun(owner: Owner, auth: McpAuthorization, input: Control, operationId: string): Promise<McpResult> {
  await previewMcpNodeRunControl(owner, input)
  await assertWorkspaceCommitAuthority(auth)
  const stopped = stopActiveAuthoringRun(owner.scope, input.flowId, input.runId, { executionId: input.executionId, action: input.action, operationId })
  if (!stopped) throw changed()
  let timer: ReturnType<typeof setTimeout> | undefined
  try { await Promise.race([stopped, new Promise<void>(resolve => { timer = setTimeout(resolve, 8_000) })]) }
  finally { clearTimeout(timer) }
  await assertWorkspaceCommitAuthority(auth)
  const receipt = await readMcpNodeRunStopReceipt(owner, input, operationId)
  return receipt ? { state: 'committed', result: receipt }
    : { state: 'needs_verification', message: 'The native execution received the stop request. Its final checkpoint is not yet verified.' }
}
