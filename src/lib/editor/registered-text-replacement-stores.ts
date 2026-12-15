import { useWorldviewStore } from '../../stores/worldview'
import { useCharacterStore } from '../../stores/character'
import { useCodexStore } from '../../stores/codex'
import { useChapterStore } from '../../stores/chapter'
import { useStoryArcStore } from '../../stores/story-arc'
import { useWorldRulesStore } from '../../stores/world-rules'
import { useLocationStore } from '../../stores/location'
import { useStateCardStore } from '../../stores/state-card'
import type { WorkspaceScopeLike } from '../workspace/scope'

export function refreshRegisteredTextReplacementStoresV1(scope: WorkspaceScopeLike, worldGroupId: number | null) {
  return Promise.all([
    useWorldviewStore.getState().loadAll(scope, worldGroupId), useCharacterStore.getState().loadAll(scope),
    useCodexStore.getState().loadExisting(scope), useChapterStore.getState().loadAll(scope),
    useStoryArcStore.getState().loadAll(scope), useWorldRulesStore.getState().loadProfile(scope, worldGroupId),
  ])
}

export function refreshEntityRenameStoresV1(scope: WorkspaceScopeLike) {
  return Promise.all([
    useChapterStore.getState().loadAll(scope), useCharacterStore.getState().loadAll(scope),
    useLocationStore.getState().loadAll(scope), useCodexStore.getState().loadExisting(scope),
    useStateCardStore.getState().loadAll(scope),
  ])
}
