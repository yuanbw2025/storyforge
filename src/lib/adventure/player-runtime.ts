import { db } from '../db/schema'
import type { AdventureProductRuntimePackageV1, ProductRuntimeSession, ProductRuntimeState, WorkspaceScope } from '../types'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { createProductRuntimeCheckpoint, hashProductRuntimeStateV1, readProductRuntimeState } from '../product/runtime-core'
import { isAdventureActionPlayerVisible } from './player-experience'
import { adventureNarrativeActionContext, availableAdventureActions } from './runtime'

export async function assertAdventurePlayerSessionV1(scope: WorkspaceScope, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, scope)
  if (session.kind !== 'text-adventure') throw new Error('该存档不是文字冒险。')
  return session
}

export function adventurePlayableManifestV1(runtimePackage: Awaited<ReturnType<typeof verifyProductRuntimeSessionSourceV1>>['runtimePackage']) {
  if (runtimePackage.productType !== 'text-adventure' || !runtimePackage.adventure || !runtimePackage.interaction) {
    throw new Error('该存档没有绑定有效的文字冒险 Product Build 或 ProductRelease。')
  }
  return structuredClone(runtimePackage) as AdventureProductRuntimePackageV1
}

export function selectAdventurePlayerActionsV1(manifest: AdventureProductRuntimePackageV1 | null, state: ProductRuntimeState) {
  if (!manifest || !state.adventure) return []
  return availableAdventureActions(manifest.adventure, state.adventure, adventureNarrativeActionContext(state.narrative))
    .filter(item => isAdventureActionPlayerVisible(manifest, item.action))
}

export function selectAdventurePlayerChoicesV1(state: ProductRuntimeState) {
  const narrative = state.narrative
  return (narrative?.choices ?? []).filter(choice => choice.sourceNodeKey === narrative?.currentNodeKey &&
    narrative.visibleChoiceKeys?.includes(choice.choiceKey) && narrative.availableChoiceKeys?.includes(choice.choiceKey))
}

export async function saveAutomaticAdventureCheckpointV1(sessionId: number, authority?: {
  throughSequence: number;
  commandId: string;
  assertCurrent: (session: ProductRuntimeSession) => Promise<void>;
}) {
  const state = await readProductRuntimeState(sessionId)
  if (!state.adventure || (authority && authority.throughSequence !== state.lastSequence)) return
  const count = state.adventure.actionHistory.length
  if (!count || count % 5 !== 0) return
  const existing = await db.productRuntimeCheckpoints.where('sessionId').equals(sessionId)
    .filter(item => item.throughSequence === state.lastSequence && item.name.startsWith('自动 · ')).first()
  if (existing) return existing
  const authorization = authority && { commandId: authority.commandId,
    expectedStateHash: await hashProductRuntimeStateV1(state), assertCurrent: authority.assertCurrent }
  return createProductRuntimeCheckpoint({ sessionId, throughSequence: state.lastSequence,
    name: `自动 · ${state.adventure.currentLocationKey} · ${count} 次行动` }, authorization)
}
