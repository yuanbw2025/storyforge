import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import { db } from '../db/schema'
import type { AdventureProductRuntimePackageV1, ProductRuntimeSession, ProductRuntimeState, WorkspaceScope } from '../types'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { createProductRuntimeCheckpoint, hashProductRuntimeStateV1, readProductRuntimeState } from '../product/runtime-core'
import { isAdventureActionPlayerVisible } from './player-experience'
import { adventureNarrativeActionContext, availableAdventureActions } from './runtime'

export async function assertAdventurePlayerSessionV1(scope: WorkspaceScope, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, scope)
  if (session.kind !== 'text-adventure') throw new SfProjectCopyError('/source_94d3664ba443da59d48a1b1b', '该存档不是文字冒险。')
  return session
}

export function adventurePlayableManifestV1(runtimePackage: Awaited<ReturnType<typeof verifyProductRuntimeSessionSourceV1>>['runtimePackage']) {
  if (runtimePackage.productType !== 'text-adventure' || !runtimePackage.adventure || !runtimePackage.interaction) {
    throw new SfProjectCopyError('/source_0c646a4a490ffab07b346b94', '该存档没有绑定有效的文字冒险 Product Build 或 ProductRelease。')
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

export function projectAdventurePlayerMapV1(manifest: AdventureProductRuntimePackageV1 | null, state: ProductRuntimeState, locale?: LangCode) {
  const content = manifest?.adventure
  const adventure = state.adventure
  if (content?.version !== 2 || !adventure) return []
  const actions = selectAdventurePlayerActionsV1(manifest, state)
  const currentAreaKey = content.locations.find(item => item.key === adventure.currentLocationKey)?.areaKey
  const currentRegionKey = content.areas.find(area => area.key === currentAreaKey)?.regionKey
  return content.regions.map(region => ({
    key: region.key, title: region.title, description: region.description, current: region.key === currentRegionKey,
    areas: content.areas.filter(area => area.regionKey === region.key).map(area => ({
      key: area.key, title: area.title,
      locations: content.locations.filter(item => item.areaKey === area.key).map((location, index) => {
        const current = location.key === adventure.currentLocationKey
        const visited = adventure.visitedLocationKeys.includes(location.key)
        const move = actions.find(row => row.available && row.action.kind === 'move' && row.action.targetKey === location.key)?.action
        const revealed = current || visited || Boolean(move)
        return { ...(revealed ? { key: location.key } : {}), title: revealed ? location.title : ((p0) => formatProjectCopyText(locale, '/source_0249938665c634e4de2e75c7', `未探索地点 ${p0}`, { p0 }))(`${(index + 1)}`), current, visited,
          ...(move && !current ? { move: { actionKey: move.key, choiceKey: move.narrativeChoiceKey ?? null } } : {}) }
      }),
    })),
  }))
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
