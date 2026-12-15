import { readAgentRunV1 } from '../agent/run/event-store'
import { db } from '../db/schema'
import { runWorkPath } from '../home/catalog'
import type { AgentRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { mcpUnavailable } from './authorization'

const RUN_PAGE_SIZE = 25

function runMetadata(run: AgentRunRecord & { id: number }) {
  return {
    runId: run.id, state: run.status, createdAt: run.createdAt, updatedAt: run.updatedAt,
    lastSequence: run.lastSequence, terminalReceiptHash: run.terminalReceiptHash ?? null,
  }
}

function isWorkRun(row: AgentRunRecord): row is AgentRunRecord & { id: number } {
  return row.id != null && row.workId != null && row.worldId == null && row.productRuntimeSessionId == null
}

export async function listMcpWorkRuns(owner: WorkspaceOwnershipResolution, beforeRunId?: number) {
  const rows = await readOwnedRows<AgentRunRecord>(owner.scope, 'agentRuns', { owner: 'work' })
  const ordered = rows.filter(isWorkRun).filter(row => beforeRunId === undefined || row.id < beforeRunId)
    .sort((a, b) => b.id - a.id)
  const page = ordered.slice(0, RUN_PAGE_SIZE)
  return {
    runs: page.map(runMetadata),
    nextBeforeRunId: ordered.length > page.length ? page[page.length - 1]?.id ?? null : null,
  }
}

export async function readMcpWorkRun(owner: WorkspaceOwnershipResolution, id: number) {
  const row = await db.agentRuns.get(id)
  if (!row || !isWorkRun(row) || !await assertRecordInScope(owner.scope, 'agentRuns', row, { owner: 'work' })) throw mcpUnavailable()
  const { run, projection, events } = await readAgentRunV1(owner.scope, id)
  return {
    ...runMetadata(run), state: projection.state, terminalReceiptHash: projection.terminalReceiptHash ?? null,
    contractHash: projection.contractHash, projectionHash: run.projectionHash,
    path: runWorkPath(owner, run),
    events: events.slice(-20).map(event => ({ type: event.type, sequence: event.sequence, createdAt: event.createdAt })),
  }
}
