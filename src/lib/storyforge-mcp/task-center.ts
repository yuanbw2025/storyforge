import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { matchesHomeTaskFilter, runSummary, runWorkPath } from '../home/catalog'
import type { AgentRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable } from './authorization'

type Owner = WorkspaceOwnershipResolution

function belongsToWork(owner: Owner, run: AgentRunRecord) {
  return run.id != null && run.projectId === owner.scope.projectId && run.workId === owner.scope.workId &&
    (run.worldId == null || run.worldId === owner.scope.worldId) && run.productRuntimeSessionId == null
}

async function readWorkRun(owner: Owner, runId: number) {
  const run = await db.agentRuns.get(runId)
  if (!run || !belongsToWork(owner, run)) throw mcpUnavailable()
  return run
}

function summarizeRun(run: AgentRunRecord) {
  const { id: runId, status, generation, lastSequence, contractHash, terminalReceiptHash, createdAt, updatedAt } = run
  return { runId, status, generation, lastSequence, contractHash, terminalReceiptHash: terminalReceiptHash ?? null, createdAt, updatedAt }
}

export async function listMcpWorkTasks(owner: Owner, input: McpToolArguments['storyforge_work_task_center_list']) {
  const runs = await db.agentRuns.where('workId').equals(owner.scope.workId)
    .filter(run => belongsToWork(owner, run) && matchesHomeTaskFilter(run, input.filter ?? 'all')).toArray()
  runs.sort((left, right) => right.updatedAt - left.updatedAt || right.id! - left.id!)
  const offset = input.offset ?? 0
  const tasks = runs.slice(offset, offset + 25).map(summarizeRun)
  return { tasks, total: runs.length, nextOffset: offset + tasks.length < runs.length ? offset + tasks.length : null }
}

export async function readMcpWorkTask(owner: Owner, input: McpToolArguments['storyforge_work_task_center_get']) {
  const { runId, beforeSequence } = input
  const run = await readWorkRun(owner, runId)
  if (beforeSequence !== undefined && beforeSequence > run.lastSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_93c7ab927e629b96cef46b80', 'The requested cursor is ahead of this native task.'))
  }
  const last = beforeSequence === undefined ? run.lastSequence : beforeSequence - 1
  const rows = last > 0 ? await db.agentRunEvents.where('[runId+sequence]').between([runId, 1], [runId, last], true, true)
    .reverse().filter(event => event.projectId === run.projectId && (event.worldGroupId ?? null) === (run.worldGroupId ?? null)).limit(31).toArray() : []
  const events = rows.slice(0, 30).map(({ type, generation, sequence, contractHash, createdAt }) =>
    ({ type, generation, sequence, contractHash, createdAt }))
  return { ...summarizeRun(run), events, nextBeforeSequence: rows.length > events.length ? events[events.length - 1].sequence : null }
}

export async function previewMcpOpenWorkTask(owner: Owner, input: McpToolArguments['storyforge_work_task_center_open']) {
  const task = await readWorkRun(owner, input.runId)
  if (task.lastSequence !== input.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_2b89111ea6d96c9003b16a86', 'The native task advanced. Read its current sequence.'))
  const path = input.view === 'workbench' ? runWorkPath(owner, task) : '/home/tasks?run=' + input.runId
  return { path, task: summarizeRun(task), title: runSummary(task).title }
}
