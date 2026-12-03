import { db } from '../db/schema'
import { createProductRuntimeCheckpoint, readProductRuntimeState } from '../product/runtime-core'

export async function ensureAvgAutomaticCheckpointV1(sessionId: number): Promise<void> {
  const state = await readProductRuntimeState(sessionId)
  const node = state.narrative?.nodes.find(item => item.key === state.narrative?.currentNodeKey)
  if (!node) return
  const existing = await db.productRuntimeCheckpoints.where('sessionId').equals(sessionId)
    .filter(item => item.throughSequence === state.lastSequence && item.name.startsWith('自动 · ')).first()
  if (!existing) await createProductRuntimeCheckpoint({ sessionId, name: `自动 · ${node.title}`, throughSequence: state.lastSequence })
}
