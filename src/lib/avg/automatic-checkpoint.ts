import { getProjectCopy } from '../../i18n/project-copy-browser'
import { db } from '../db/schema'
import { createProductRuntimeCheckpoint, hashProductRuntimeStateV1, readProductRuntimeState } from '../product/runtime-core'
import type { ProductRuntimeSession } from '../types'

export async function ensureAvgAutomaticCheckpointV1(sessionId: number, authority?: {
  throughSequence: number; commandId: string; assertCurrent: (session: ProductRuntimeSession) => Promise<void>
}): Promise<void> {
  const state = await readProductRuntimeState(sessionId)
  if (authority && authority.throughSequence !== state.lastSequence) return
  const node = state.narrative?.nodes.find(item => item.key === state.narrative?.currentNodeKey)
  if (!node) return
  const existing = await db.productRuntimeCheckpoints.where('sessionId').equals(sessionId)
    .filter(item => item.throughSequence === state.lastSequence && item.name.startsWith('自动 · ')).first()
  if (existing) return
  const authorization = authority && { commandId: authority.commandId, assertCurrent: authority.assertCurrent,
    expectedStateHash: await hashProductRuntimeStateV1(state) }
  await createProductRuntimeCheckpoint({ sessionId, name: getProjectCopy().text('/source_587d621f0259a5feb28938bf', { p0: `${(node.title)}` }), throughSequence: state.lastSequence }, authorization)
}
