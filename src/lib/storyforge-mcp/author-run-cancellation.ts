import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import type { AnyAgentRunEventV1 } from '../types'

export function authorRunCancellationFingerprint(operationId: string): string {
  return hashCanonicalValueInTransactionV1({ kind: 'project-mcp-author-run-cancellation', operationId })
}

export function hasAuthorRunCancellation(events: readonly AnyAgentRunEventV1[], operationId?: string): boolean {
  if (!operationId) return false
  const fingerprint = authorRunCancellationFingerprint(operationId)
  return events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === fingerprint)
}
