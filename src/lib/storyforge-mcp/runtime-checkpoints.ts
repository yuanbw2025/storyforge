import { db } from '../db/schema'
import { parseProductRuntimeCheckpointV1, verifyProductRuntimeCheckpoint } from '../product/runtime-core'
import type { ProductRuntimeCheckpoint, ProductRuntimeSession } from '../types'
import { mcpUnavailable } from './authorization'

export function summarizeMcpCheckpoint(row: ProductRuntimeCheckpoint) {
  const { id, sessionId, throughSequence, name, purpose, stateHash, createdAt } = parseProductRuntimeCheckpointV1(row)
  return { checkpointId: id, sessionId, throughSequence, name, purpose, checkpointHash: stateHash, createdAt }
}

function checkpointRows(session: ProductRuntimeSession) {
  return db.productRuntimeCheckpoints.where('sessionId').equals(session.id!)
    .filter(row => row.projectId === session.projectId && (row.worldGroupId ?? null) === (session.worldGroupId ?? null) && row.id !== undefined)
}

export async function readMcpRuntimeCheckpoint(session: ProductRuntimeSession, checkpointId: number) {
  const row = await db.productRuntimeCheckpoints.get(checkpointId)
  if (!row || row.sessionId !== session.id || row.projectId !== session.projectId ||
    (row.worldGroupId ?? null) !== (session.worldGroupId ?? null)) throw mcpUnavailable()
  return row
}

export function summarizeMcpCheckpointLocator(row: ProductRuntimeCheckpoint) {
  const { id: checkpointId, sessionId, throughSequence, name } = row
  if (!checkpointId || !Number.isSafeInteger(throughSequence) || throughSequence < 0 || typeof name !== 'string' || !name.trim() || name.length > 200)
    throw mcpUnavailable()
  return { checkpointId, sessionId, throughSequence, name }
}

export function summarizeMcpCheckpointForList(row: ProductRuntimeCheckpoint) {
  try { return { ...summarizeMcpCheckpoint(row), malformed: false } }
  catch { return { ...summarizeMcpCheckpointLocator(row), checkpointHash: null, purpose: null, createdAt: null, malformed: true } }
}

export async function listMcpRuntimeCheckpoints<T extends { checkpointId?: number }>(session: ProductRuntimeSession, beforeCheckpointId?: number,
  summarize?: (row: ProductRuntimeCheckpoint) => T) {
  const all = await checkpointRows(session).toArray()
  if (beforeCheckpointId !== undefined && !all.some(row => row.id === beforeCheckpointId)) throw mcpUnavailable()
  const matching = all.filter(row => beforeCheckpointId === undefined || row.id! < beforeCheckpointId)
    .sort((left, right) => right.id! - left.id!)
  const page = matching.slice(0, 40)
  const checkpoints = summarize ? page.map(summarize) : page.map(summarizeMcpCheckpoint)
  return { sessionId: session.id, checkpoints, nextBeforeCheckpointId: matching.length > checkpoints.length
    ? checkpoints[checkpoints.length - 1].checkpointId : null }
}

export async function recoverMcpRuntimeCheckpoint(session: ProductRuntimeSession, operationId: string) {
  const rows = await checkpointRows(session).and(row => row.originCommandId === operationId).toArray()
  if (rows.length !== 1 || rows[0].id === undefined || !await verifyProductRuntimeCheckpoint(rows[0].id)) return undefined
  return summarizeMcpCheckpoint(rows[0])
}
