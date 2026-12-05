import { nanoid } from 'nanoid'
import type { NodeRunRecord, NodeRunStopAction, NodeRunStopReceiptV1 } from '../types/node-flow'
import type { WorkspaceScope } from '../types/world-ownership'

type RunControlRequest = { operationId: string; executionId: string; action: NodeRunStopAction }

interface ActiveAuthoringRun {
  scope: WorkspaceScope
  flowId: number
  executionId: string
  signal: AbortSignal
  finished: Promise<void>
  stop(action: NodeRunStopAction, operationId: string): void
}

const activeRuns = new Map<number, ActiveAuthoringRun>()

function stopStatus(action: NodeRunStopAction) { return action === 'pause' ? 'paused' : 'cancelled' }

export function createAuthoringRunControl(parent?: AbortSignal) {
  const controller = new AbortController()
  const executionId = nanoid()
  const forward = () => controller.abort(parent?.reason)
  if (parent?.aborted) forward()
  else parent?.addEventListener('abort', forward, { once: true })
  let runId: number | undefined
  let request: RunControlRequest | undefined
  let release!: () => void
  const finished = new Promise<void>(resolve => { release = resolve })
  return {
    signal: controller.signal,
    register(scope: WorkspaceScope, flowId: number, id: number) {
      runId = id
      activeRuns.set(id, { scope: { ...scope }, flowId, executionId, signal: controller.signal, finished,
        stop(action, operationId) {
          request = { action, operationId, executionId }
          controller.abort(stopStatus(action))
        } })
    },
    stopReceipt(status: NodeRunRecord['status'], completedAt: number, pendingNodeIds: string[]): NodeRunStopReceiptV1 | undefined {
      const stopped = request && stopStatus(request.action)
      if (!request || !stopped || status !== stopped) return undefined
      return { ...request, status: stopped, completedAt, pendingNodeIds }
    },
    close() {
      if (runId != null && activeRuns.get(runId)?.executionId === executionId) activeRuns.delete(runId)
      parent?.removeEventListener('abort', forward)
      release()
    },
  }
}

function activeFor(scope: WorkspaceScope, flowId: number, runId: number) {
  const entry = activeRuns.get(runId)
  if (!entry || entry.flowId !== flowId || entry.signal.aborted || entry.scope.projectId !== scope.projectId
    || entry.scope.workId !== scope.workId || entry.scope.worldId !== scope.worldId) return undefined
  return entry
}

export function activeAuthoringRunExecution(scope: WorkspaceScope, flowId: number, runId: number) {
  return activeFor(scope, flowId, runId)?.executionId
}

export function stopActiveAuthoringRun(scope: WorkspaceScope, flowId: number, runId: number, request: RunControlRequest) {
  const entry = activeFor(scope, flowId, runId)
  if (!entry || entry.executionId !== request.executionId) return undefined
  entry.stop(request.action, request.operationId)
  return entry.finished
}

export function appendAuthoringRunStopReceipt(run: NodeRunRecord, receipt: NodeRunStopReceiptV1) {
  return [...(run.stopReceipts ?? []).slice(-31), receipt]
}
