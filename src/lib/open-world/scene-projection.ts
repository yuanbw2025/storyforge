import { getProjectCopy } from '../../i18n/project-copy-browser'
import type {
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldActionInputBindingsV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { createTextOpenWorldActionRegistryV1 } from './action-registry'
import { projectTextOpenWorldActorsV1, type TextOpenWorldProjectedActorV1 } from './actors'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  effectiveTextOpenWorldSceneLocationKeyV1,
  effectiveTextOpenWorldSceneParticipantKeysV1,
  textOpenWorldSceneEligibleV1,
  type TextOpenWorldAuthoredSceneV2,
} from './scene-eligibility'
import {
  deriveTextOpenWorldContextsV1,
  parseTextOpenWorldSessionProjectionV1,
} from './session-projection'

const TEXT_OPEN_WORLD_SPECIALIZED_ACTION_CATEGORIES_V1 = new Set([
  'respawn', 'equip', 'unequip', 'travel', 'fast-travel', 'buy', 'sell', 'craft',
  'continue-combat', 'combat-basic-attack', 'combat-skill', 'combat-item', 'escape',
])

/**
 * Scene prose may only expose interactions owned by the scene surface. Combat,
 * inventory, map and economy actions keep their dedicated target-aware UI.
 */
export function isTextOpenWorldSceneSurfaceActionV1(
  action: TextOpenWorldActionAvailabilityV1,
): boolean {
  return action.targetScope !== 'quest'
    && !TEXT_OPEN_WORLD_SPECIALIZED_ACTION_CATEGORIES_V1.has(action.action.category)
}

type AuthoredSceneV1 = TextOpenWorldAuthoredSceneV2
const PARAMETERIZED_ACTION_CATEGORIES = new Set(['craft', 'buy', 'sell'])

export interface TextOpenWorldProjectedSceneActorV1 {
  key: string
  name: string
  attitude: 'bad' | 'neutral' | 'good'
  greetingTone: string
}

export interface TextOpenWorldProjectedSceneChoiceV1 {
  key: string
  label: string
  description: string
  actionKey: string
}

export interface TextOpenWorldProjectedSceneNaturalLanguageExamplesV1 {
  actionKey: string
  exampleUtterances: string[]
}

/**
 * A read-only view of one P9 scene that is legal in the current Session
 * projection. Knowledge-boundary authoring fields intentionally do not cross
 * this player-facing boundary.
 */
export interface TextOpenWorldProjectedSceneV1 {
  key: string
  order: number
  sourceKind: AuthoredSceneV1['sourceKind']
  sourceKey: string
  title: string
  regionKey: string
  locationKey: string
  participantKeys: string[]
  authoredOpeningText: string
  openingText: string
  bodyText: string
  actor: TextOpenWorldProjectedSceneActorV1 | null
  presentationMode: 'authored' | 'legacy-endpoint-fallback' | 'legacy-objective-location-fallback'
  compatibilityNotice: string | null
  fixedChoiceKeys: string[]
  fixedChoices: TextOpenWorldProjectedSceneChoiceV1[]
  actionKeys: string[]
  naturalLanguageExamples: TextOpenWorldProjectedSceneNaturalLanguageExamplesV1[]
}

export type TextOpenWorldSceneProjectionV1 =
  | {
      status: 'unsupported'
      reason: 'narrative-v2-and-action-v15-required'
      message: string
      narrativeVersion: number
      actionVersion: number
      currentLocationKey: string
      randomEventPolicy: 'hidden-without-current-activation-evidence'
      scenes: []
      recommendedSceneKey: null
    }
  | {
      status: 'ready'
      narrativeVersion: 2
      actionVersion: 15 | 16 | 17 | 18 | 19 | 20 | 21
      currentLocationKey: string
      randomEventPolicy: 'hidden-without-current-activation-evidence'
      scenes: TextOpenWorldProjectedSceneV1[]
      recommendedSceneKey: string | null
      /** Available player Actions intentionally not owned by any authored P9 scene. */
      ambientActionKeys: string[]
    }

export function selectTextOpenWorldSceneActionsV1(
  projection: TextOpenWorldSceneProjectionV1,
  availableActions: readonly TextOpenWorldActionAvailabilityV1[],
  scenes: readonly TextOpenWorldProjectedSceneV1[] = projection.scenes,
) {
  if (projection.status === 'unsupported') return availableActions.filter(isTextOpenWorldSceneSurfaceActionV1)
  const byKey = new Map(availableActions.map(action => [action.action.key, action]))
  const ambient = projection.ambientActionKeys.flatMap(key => byKey.get(key) ?? []).filter(isTextOpenWorldSceneSurfaceActionV1)
  const authored = scenes.flatMap(scene => scene.actionKeys.flatMap(key => byKey.get(key) ?? []))
  return [...new Map([...authored, ...ambient].map(action => [action.action.key, action])).values()]
}

function projectActor(actor: TextOpenWorldProjectedActorV1 | undefined): TextOpenWorldProjectedSceneActorV1 | null {
  return actor ? {
    key: actor.key,
    name: actor.name,
    attitude: actor.attitude,
    greetingTone: actor.greetingTone,
  } : null
}

function naturalLanguageExamples(
  actionKeys: readonly string[],
  bindings: TextOpenWorldActionInputBindingsV1,
): TextOpenWorldProjectedSceneNaturalLanguageExamplesV1[] {
  const bindingByActionKey = new Map(bindings.actions.map(binding => [binding.actionKey, binding]))
  return actionKeys.flatMap(actionKey => {
    const binding = bindingByActionKey.get(actionKey)
    return binding?.naturalLanguage.mode === 'existing-action-candidate'
      ? [{ actionKey, exampleUtterances: [...binding.naturalLanguage.exampleUtterances] }]
      : []
  })
}

/**
 * Derives the current player-visible P9 scene set without writing a
 * currentSceneKey or any other parallel runtime state.
 *
 * Director history proves that a random event happened, but the current
 * runtime contract has no activation/expiry token proving that its scene is
 * still active. Random-event scenes therefore fail closed until that evidence
 * exists in a later runtime contract.
 */
export function projectTextOpenWorldScenesV1(
  value: TextOpenWorldSessionProjectionV1,
): TextOpenWorldSceneProjectionV1 {
  const projection = parseTextOpenWorldSessionProjectionV1(value)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const currentLocationKey = projection.state.map.currentLocationKey
  const randomEventPolicy = 'hidden-without-current-activation-evidence' as const

  if (modules.narrative.version !== 2 || !('inputBindings' in modules.actions)) {
    return {
      status: 'unsupported',
      reason: 'narrative-v2-and-action-v15-required',
      message: getProjectCopy().text('/source_0882f0af721558ba06e18d91'),
      narrativeVersion: modules.narrative.version,
      actionVersion: modules.actions.version,
      currentLocationKey,
      randomEventPolicy,
      scenes: [],
      recommendedSceneKey: null,
    }
  }

  const narrative = modules.narrative
  const actions = modules.actions
  const contexts = deriveTextOpenWorldContextsV1(projection)
  const projectedActors = projectTextOpenWorldActorsV1({
    runtimePackage: projection.runtimePackage,
    state: projection.state,
    parsedModules: modules,
    attitudeByActorKey: contexts.condition.relations.attitudeByActorKey,
  })
  const projectedActorsByKey = new Map(projectedActors.map(actor => [actor.key, actor]))
  const availableActionKeys = new Set(createTextOpenWorldActionRegistryV1(projection.runtimePackage)
    .project(contexts.action)
    .filter(action => action.available)
    .map(action => action.action.key))
  const authoredSceneActionKeys = new Set(narrative.scenes.flatMap(scene => scene.actionKeys))
  const ambientActionKeys = actions.actions
    .map(action => action.key)
    .filter(actionKey => availableActionKeys.has(actionKey) && !authoredSceneActionKeys.has(actionKey))
  const choicesByKey = new Map(narrative.fixedChoices.map(choice => [choice.key, choice]))

  const scenes = narrative.scenes
    .filter(scene => textOpenWorldSceneEligibleV1({
      scene,
      modules: { narrative, actions, actors: modules.actors },
      context: contexts.action,
    }))
    .sort((left, right) => left.order - right.order || left.key.localeCompare(right.key))
    .map(scene => {
      // Craft and transactions require quantity and/or item selection that the
      // G4-03 scene shortcut cannot express. Their dedicated product surfaces
      // consume the same Action later; hiding the shortcut is safer than
      // emitting a command that is guaranteed to fail parameter validation.
      const actionKeys = scene.actionKeys.filter(actionKey => {
        const action = actions.actions.find(candidate => candidate.key === actionKey)
        return availableActionKeys.has(actionKey)
          && action != null
          && !PARAMETERIZED_ACTION_CATEGORIES.has(action.category)
      })
      const actionKeySet = new Set(actionKeys)
      const fixedChoices = scene.fixedChoiceKeys.flatMap(choiceKey => {
        const choice = choicesByKey.get(choiceKey)
        return choice && actionKeySet.has(choice.actionKey)
          ? [{
              key: choice.key,
              label: choice.label,
              description: choice.description,
              actionKey: choice.actionKey,
            }]
          : []
      })
      const actor = projectActor(scene.actorKey ? projectedActorsByKey.get(scene.actorKey) : undefined)
      const locationKey = effectiveTextOpenWorldSceneLocationKeyV1(scene, modules.actors.actors, modules.actions)
      const location = modules.world.locations.find(candidate => candidate.key === locationKey)
      const regionKey = location?.regionKey
        ?? scene.regionKey
      const participantKeys = effectiveTextOpenWorldSceneParticipantKeysV1(
        scene,
        modules.actors.actors,
        narrative.scenes,
        locationKey,
      )
      const openingText = scene.sourceKind === 'actor-dialogue' && scene.attitudeOpenings && actor
        ? scene.attitudeOpenings[actor.attitude]
        : scene.openingText
      const legacyLocationFallback = locationKey !== scene.locationKey
      const legacyObjectiveLocationFallback = legacyLocationFallback && scene.sourceKind === 'quest-objective'
      const presentationMode: TextOpenWorldProjectedSceneV1['presentationMode'] = legacyObjectiveLocationFallback
        ? 'legacy-objective-location-fallback'
        : legacyLocationFallback ? 'legacy-endpoint-fallback' : 'authored'
      const endpointActorName = actor?.name ?? getProjectCopy().text('/source_c4c334b8d5e1c17f410259fb')
      const endpointLocationTitle = location?.title ?? getProjectCopy().text('/source_d7072e6efdf10335828a49dd')
      const compatibilityOpening = legacyObjectiveLocationFallback
        ? getProjectCopy().text('/source_960b8481131ba8215121b090', { p0: `${(endpointLocationTitle)}`, p1: `${(scene.title)}` })
        : scene.sourceKind === 'quest-offer'
        ? getProjectCopy().text('/source_186f1b1162c4dae891074858', { p0: `${(endpointActorName)}`, p1: `${(endpointLocationTitle)}` })
        : getProjectCopy().text('/source_deba453457ca6b1b6cbec6b6', { p0: `${(endpointActorName)}`, p1: `${(endpointLocationTitle)}` })
      const compatibilityBody = legacyObjectiveLocationFallback
        ? getProjectCopy().text('/source_767ebf8f7c10414fd5e9f43d')
        : scene.sourceKind === 'quest-offer'
        ? getProjectCopy().text('/source_2d26e95e094a039be6f30cb4', { p0: `${(scene.title)}` })
        : getProjectCopy().text('/source_e8b684b6e2750550ecc90368', { p0: `${(scene.title)}` })
      return {
        key: scene.key,
        order: scene.order,
        sourceKind: scene.sourceKind,
        sourceKey: scene.sourceKey,
        title: scene.title,
        regionKey,
        locationKey,
        participantKeys,
        authoredOpeningText: legacyLocationFallback ? compatibilityOpening : scene.openingText,
        openingText: legacyLocationFallback ? compatibilityOpening : openingText,
        bodyText: legacyLocationFallback ? compatibilityBody : scene.bodyText,
        actor,
        presentationMode,
        compatibilityNotice: legacyObjectiveLocationFallback
          ? getProjectCopy().text('/source_99418d901fe616a3d4112987')
          : legacyLocationFallback ? getProjectCopy().text('/source_fd0704158e9975e53a573981')
          : null,
        fixedChoiceKeys: fixedChoices.map(choice => choice.key),
        fixedChoices,
        actionKeys,
        naturalLanguageExamples: naturalLanguageExamples(actionKeys, actions.inputBindings),
      }
    })
    // A completed quest remains in the authoritative history, but its
    // resolution is no longer an interactive scene after every settlement or
    // ending Action has become unavailable. This keeps final ending choices
    // reachable while preventing an already-claimed reward from becoming the
    // permanent recommended dead scene.
    .filter(scene => scene.sourceKind !== 'quest-resolution' || scene.actionKeys.length > 0)

  return {
    status: 'ready',
    narrativeVersion: 2,
    actionVersion: actions.version,
    currentLocationKey,
    randomEventPolicy,
    scenes,
    recommendedSceneKey: scenes[0]?.key ?? null,
    ambientActionKeys,
  }
}
