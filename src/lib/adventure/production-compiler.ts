import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText as sfCompilerText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { TextAdventureQuestScriptArtifact } from './quest-settlement'
import { compileTextAdventureResourceCostsV3 } from './quest-settlement'
import type {
  AdventureActionDefinition,
  AdventureContentV2,
  AdventureEffect,
  FrozenInteractionRuntimeV2,
  ProductProductionBriefV3,
  ProductRuntimePackageV1,
} from '../types'
import type { ProductProductionWorldSourceCatalogV2 } from '../product-production/world-source'
import { parseAdventureContent } from './runtime'
import type {
  TextAdventureArchitectureArtifactV1,
  TextAdventureQuestBundleArtifactV2,
  TextAdventureSystemsArtifactV1,
} from './production-artifacts'
import type {
  TextAdventureCastBibleArtifactV1,
  TextAdventureEndingRoutePlanArtifactV1,
  TextAdventureNarrativeArcPlanArtifactV1,
  TextAdventureQuestPlanArtifactV1,
} from './production-artifacts-v2'
import { planTextAdventureNarrativeLocationsV1 } from './narrative-location-plan'
import { textAdventurePublicPlayerDescriptionV1 } from '../product-production/public-copy'

export interface TextAdventureProductionCompilerInputV1 {
  brief: ProductProductionBriefV3
  narrative: ProductRuntimePackageV1['narrative']
  interaction: FrozenInteractionRuntimeV2
  architecture: TextAdventureArchitectureArtifactV1
  systems: TextAdventureSystemsArtifactV1
  cast: TextAdventureCastBibleArtifactV1
  arcPlan: TextAdventureNarrativeArcPlanArtifactV1
  endingRoutePlan: TextAdventureEndingRoutePlanArtifactV1
  mainQuestPlan: TextAdventureQuestPlanArtifactV1
  questScript: TextAdventureQuestScriptArtifact
  sideQuests: TextAdventureQuestBundleArtifactV2
  ambientEvents: TextAdventureQuestBundleArtifactV2
  sourceCatalog?: Pick<ProductProductionWorldSourceCatalogV2, 'artifacts'>
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_b52155753c97462d91c2ab0c", `[text-adventure-production-compiler] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function pad(value: number): string {
  return String(value + 1).padStart(3, '0')
}

function participantKeyForCastIndex(index: number): string {
  return `participant.cast.${pad(index)}`
}

export function conciseTextAdventureActionLabelV1(value: string, maximumUnits = 32): string {
  const normalized = value.trim()
  if ([...normalized.replace(/\s+/g, '')].length <= maximumUnits) return normalized
  const firstClause = normalized.split(/[，。；！？\n]/u).map(item => item.trim()).find(Boolean) ?? normalized
  if ([...firstClause.replace(/\s+/g, '')].length <= maximumUnits) return firstClause
  return `${[...firstClause].slice(0, Math.max(1, maximumUnits - 1)).join('').trimEnd()}…`
}

export type TextAdventureDecisionEchoPresentationV1 = {
  label: string
  description: string
  successText: string
  costlySuccessText: string
  failureText: string
  unavailableText: string
}

/**
 * Compile the exact player-visible route echo once, then reuse the same pure
 * projection in RuntimePackage assembly and the pre-release narrative review.
 * This prevents a reviewer from treating a registered condition-gated echo as
 * absent merely because the runtime package has not been assembled yet.
 */
export function textAdventureDecisionEchoPresentationV1(input: {
  locale?: LangCode
  decisionPrompt: string
  optionLabel: string
  optionCost: string
  sceneTitle: string
  sceneConflict: string
  authoredText?: string
}): TextAdventureDecisionEchoPresentationV1 {
  const cost = /[。！？]$/u.test(input.optionCost.trim())
    ? input.optionCost.trim() : `${input.optionCost.trim()}。`
  return {
    label: ((sfCompilerP0) => sfCompilerText(input.locale, "/source_9a0ca8e6d3ff407317feac94", `回响：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(input.optionLabel)}`),
    description: ((sfCompilerP0) => sfCompilerText(input.locale, "/source_777962d947752391db58c2d1", `此前的决定正在改变「${sfCompilerP0}」的局面。`, {p0:sfCompilerP0}))(`${(input.sceneTitle)}`),
    successText: input.authoredText ?? ((sfCompilerP0,sfCompilerP1,sfCompilerP2,sfCompilerP3,sfCompilerP4) => sfCompilerText(input.locale, "/source_7b4297845663123e01cb167a", `来到「${sfCompilerP0}」，你先前面对“${sfCompilerP1}”时选择“${sfCompilerP2}”的后果显现。${sfCompilerP3}眼前的冲突“${sfCompilerP4}”因此出现了只属于这条路线的回应。`, {p0:sfCompilerP0,p1:sfCompilerP1,p2:sfCompilerP2,p3:sfCompilerP3,p4:sfCompilerP4}))(`${(input.sceneTitle)}`,`${(input.decisionPrompt)}`,`${(input.optionLabel)}`,`${(cost)}`,`${(input.sceneConflict)}`),
    costlySuccessText: ((sfCompilerP0,sfCompilerP1) => sfCompilerText(input.locale, "/source_1722a35a09297a98f23dd0c6", `「${sfCompilerP0}」再次让你感到“${sfCompilerP1}”留下的代价。`, {p0:sfCompilerP0,p1:sfCompilerP1}))(`${(input.sceneTitle)}`,`${(input.optionLabel)}`),
    failureText: sfCompilerText(input.locale, "/source_bbec318338749f792d5bb101", '这段回响没有发生。'),
    unavailableText: sfCompilerText(input.locale, "/source_a18c20df0ce76d0e18e696f0", '只有作出对应决定后，才能看见这段回响。'),
  }
}

/**
 * Project the accepted semantic route partition into deterministic runtime
 * requirements. The strict artifact parser proves completeness and mutual
 * exclusion before this compiler is reached.
 */
export function textAdventureEndingRouteRequirementsV1(
  endingRoutePlan: TextAdventureEndingRoutePlanArtifactV1,
  endingKeys: readonly string[],
): Map<string, string[]> {
  const routeByEnding = new Map(endingRoutePlan.routes.map(route => [route.endingKey, route] as const))
  if (routeByEnding.size !== endingKeys.length) fail(new SfProjectCopyText("/source_8f4c75f73a1c9dc302058807",'结局路线数量与运行结局不一致'))
  return new Map(endingKeys.map(endingKey => {
    const route = routeByEnding.get(endingKey)
    if (!route) fail(((sfDetailP0)=>new SfProjectCopyText("/source_71ccbf891318987106fdae7c",`结局路线缺少运行结局:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(endingKey)))
    return [endingKey, [...route.requiredEffectKeys]] as const
  }))
}

export function compileTextAdventureInteractionV1(input: {
  brief: ProductProductionBriefV3
  narrative: ProductRuntimePackageV1['narrative']
  cast: TextAdventureCastBibleArtifactV1
  arcPlan: TextAdventureNarrativeArcPlanArtifactV1
  endingRoutePlan: TextAdventureEndingRoutePlanArtifactV1
}): FrozenInteractionRuntimeV2 {
  const npcs = input.cast.characters.filter(character => character.role !== 'player')
  if (!npcs.length) fail(new SfProjectCopyText("/source_ac764a74ff722cebbf132777",'角色圣经没有可互动 NPC'))
  const participantByCharacter = new Map(npcs.map((character, index) => (
    [character.key, participantKeyForCastIndex(index)] as const
  )))
  const profiles: FrozenInteractionRuntimeV2['profiles'] = npcs.map((character, index) => ({
    participantKey: participantKeyForCastIndex(index), characterKey: character.key,
    name: character.name, roleLabel: character.publicIdentity,
    voiceRules: ((sfCompilerP0,sfCompilerP1,sfCompilerP2) => sfCompilerText(input.brief.instructionLocale, "/source_755f2385444dd2eb8de6b9f4", `${sfCompilerP0}\n动机：${sfCompilerP1}\n不得知晓：${sfCompilerP2}`, {p0:sfCompilerP0,p1:sfCompilerP1,p2:sfCompilerP2}))(`${(character.voice)}`,`${(character.motivation)}`,`${(character.forbiddenKnowledge.join('；'))}`),
    initialKnowledge: character.initialKnowledge.map((content, knowledgeIndex) => ({
      key: `knowledge.cast.${pad(index)}.${pad(knowledgeIndex)}`,
      content, visibility: 'public' as const, importance: knowledgeIndex === 0 ? 100 : 70,
    })),
    relationshipDimensions: [
      { key: 'trust', label: sfCompilerText(input.brief.instructionLocale, "/source_d1cd931be84cce03c36980c1", '信任'), minimum: -100, maximum: 100, initial: 0, largeChangeThreshold: 20 },
      { key: 'respect', label: sfCompilerText(input.brief.instructionLocale, "/source_ede29e6ed2aee23820c68dee", '尊重'), minimum: -100, maximum: 100, initial: 0, largeChangeThreshold: 20 },
    ],
    maxMemoryEntries: Math.max(40, Math.min(240, input.brief.scale.targetPlayMinutes * 2)),
  }))
  const arcSceneCards = input.arcPlan.acts.flatMap(act => act.sceneCards)
  const sceneCardByKey = new Map(arcSceneCards.map(scene => [scene.key, scene]))
  const nonEndingNodes = input.narrative.nodes.filter(node => node.kind !== 'ending')
  const endings = input.narrative.nodes.filter(node => node.kind === 'ending')
  const outgoingByNode = new Map<string, typeof input.narrative.choices>()
  for (const choice of input.narrative.choices) {
    outgoingByNode.set(choice.sourceNodeKey, [...(outgoingByNode.get(choice.sourceNodeKey) ?? []), choice])
  }
  const sceneTemplates: FrozenInteractionRuntimeV2['sceneTemplates'] = nonEndingNodes.map((node, sceneIndex) => {
    const sceneCard = sceneCardByKey.get(node.key) ?? arcSceneCards[sceneIndex]
    const castParticipants = sceneCard?.castKeys.flatMap(characterKey => {
      const participantKey = participantByCharacter.get(characterKey)
      return participantKey ? [participantKey] : []
    }) ?? []
    // An empty scene cast means solitude, not permission to invent an NPC.
    const participantKeys = [...new Set(castParticipants)]
    const outgoing = outgoingByNode.get(node.key) ?? []
    const endingNode = outgoing.map(choice => endings.find(ending => ending.key === choice.targetNodeKey)).find(Boolean)
    const relationshipRules = participantKeys.flatMap((participantKey, participantIndex) => {
      const profile = profiles.find(item => item.participantKey === participantKey)!
      return [{
        ruleKey: `relationship.cast.${pad(sceneIndex)}.${pad(participantIndex)}.listen`,
        label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_bec364d1a64411add3cda778", `倾听${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(profile.name)}`), playerText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_efd35e1253b4948324ba739c", `请${sfCompilerP0}说清眼前局面，并尊重其知识边界。`, {p0:sfCompilerP0}))(`${(profile.name)}`),
        fromParticipantKey: participantKey, toParticipantKey: 'player', dimensionKey: 'trust' as const,
        delta: 2, reason: sfCompilerText(input.brief.instructionLocale, "/source_3336061565a92210d8e70242", '玩家认真倾听并承认对方的处境。'), significantEventKey: null,
      }, {
        ruleKey: `relationship.cast.${pad(sceneIndex)}.${pad(participantIndex)}.press`,
        label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_03938e271b786d12a70493d5", `追问${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(profile.name)}`), playerText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_56cf97610faff30ee81cf11d", `要求${sfCompilerP0}立即回应与当前目标直接相关的问题。`, {p0:sfCompilerP0}))(`${(profile.name)}`),
        fromParticipantKey: participantKey, toParticipantKey: 'player', dimensionKey: 'respect' as const,
        delta: -1, reason: sfCompilerText(input.brief.instructionLocale, "/source_87220dfe4ab6d71f49dfad12", '玩家以压力换取即时信息。'), significantEventKey: null,
      }]
    })
    return {
      sceneKey: `scene.${pad(sceneIndex)}`, title: node.title,
      purpose: sceneCard?.purpose ?? node.summary,
      location: sceneCard ? ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_48a319c4a9c7dda520e1e522", `地点编号 ${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(sceneCard.locationOrdinal)}`) : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_1964a9475baa5e50d00f5278", `叙事场景：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(node.title)}`),
      timeLabel: sceneIndex === 0 ? sfCompilerText(input.brief.instructionLocale, "/source_486439db8f4515110f6b645e", '故事开始时') : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_230fd5c2557c8298b9499229", `主线场景 ${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(sceneIndex + 1)}`),
      participantKeys,
      publicKnowledgeKeys: participantKeys.flatMap(participantKey => (
        profiles.find(profile => profile.participantKey === participantKey)?.initialKnowledge.map(item => item.key) ?? []
      )),
      goals: [sceneCard?.conflict ?? node.summary, ...outgoing.map(choice => choice.text)].filter(Boolean).slice(0, 8),
      endingConditions: outgoing.map(choice => ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_fdd5305bd0ae400e4efe5ca0", `玩家确认选择：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(choice.text)}`)).slice(0, 8),
      safetyBoundaries: [...input.brief.intent.contentBoundaries, sfCompilerText(input.brief.instructionLocale, "/source_af2af5e1e58ed7395e4a61b1", '角色不得知道其 forbiddenKnowledge 中的事实'), sfCompilerText(input.brief.instructionLocale, "/source_644764ec9f79fe57c28a3b43", '不替玩家决定感受或行动')],
      relationshipRules, openingNodeKey: node.key, endingNodeKey: endingNode?.key ?? endings[0]?.key ?? null,
      maxTurns: Math.max(8, Math.min(80, Math.ceil(input.brief.scale.targetPlayMinutes / nonEndingNodes.length) * 4)),
      directorBudget: Math.max(1, Math.min(participantKeys.length * 2, 12)), order: sceneIndex,
    }
  })
  return { playerKey: 'player', profiles, sceneTemplates }
}

export function compileTextAdventureModuleV2(
  input: TextAdventureProductionCompilerInputV1,
): AdventureContentV2 {
  const contract = input.brief.textAdventure
  if (input.brief.intent.productType !== 'text-adventure' || !contract) fail(new SfProjectCopyText("/source_3f0aaebe4116eed241a2df7a",'缺少文字冒险正式 Brief'))
  const regions: AdventureContentV2['regions'] = []
  const areas: AdventureContentV2['areas'] = []
  const locations: AdventureContentV2['locations'] = []
  input.architecture.regions.forEach((region, regionIndex) => {
    const regionKey = `region.${pad(regionIndex)}`
    const areaKeys: string[] = []
    region.areas.forEach((area, areaIndex) => {
      const areaKey = `area.${pad(regionIndex)}.${pad(areaIndex)}`
      const locationKeys: string[] = []
      area.locations.forEach((location, locationIndex) => {
        const locationKey = `location.${pad(regionIndex)}.${pad(areaIndex)}.${pad(locationIndex)}`
        locationKeys.push(locationKey)
        locations.push({
          key: locationKey, areaKey, title: location.title, description: location.description,
          tags: [...location.tags, `region:${regionKey}`, `area:${areaKey}`], sceneKeys: [],
        })
      })
      areaKeys.push(areaKey)
      areas.push({ key: areaKey, regionKey, title: area.title, description: area.description, locationKeys, tags: [] })
    })
    regions.push({ key: regionKey, title: region.title, description: region.description, areaKeys, tags: [] })
  })
  if (!locations.length) fail(new SfProjectCopyText("/source_6d0d12a3eac19cc8fe3476fe",'空间编译后没有地点'))

  const narrativeNodes = input.narrative.nodes.filter(node => node.kind !== 'ending')
  const desiredSceneCount = Math.max(locations.length, narrativeNodes.length, contract.narrative.targetSceneCount)
  const narrativeLocationPlan = planTextAdventureNarrativeLocationsV1(narrativeNodes.length, locations.length)
  const narrativeLocationIndexes = new Set(narrativeLocationPlan.map(item => item.locationIndex))
  const remainingLocationIndexes = locations
    .map((_, locationIndex) => locationIndex)
    .filter(locationIndex => !narrativeLocationIndexes.has(locationIndex))
  const scenes: AdventureContentV2['scenes'] = Array.from({ length: desiredSceneCount }, (_, index) => {
    // Mainline scenes move monotonically through the authored location spine.
    // Fine-grained scenes are spread across locations without ever wrapping a
    // late-game action back into an earlier location.
    const narrativeNode = narrativeNodes[index]
    const fallbackLocationIndex = remainingLocationIndexes[index - narrativeNodes.length]
      ?? Math.min(locations.length - 1, index)
    const location = locations[narrativeNode
      ? narrativeLocationPlan[index].locationIndex
      : fallbackLocationIndex]
    const sceneKey = `scene.${pad(index)}`
    location.sceneKeys.push(sceneKey)
    return {
      key: sceneKey, locationKey: location.key,
      title: narrativeNode?.title ?? ((sfCompilerP0,sfCompilerP1) => sfCompilerText(input.brief.instructionLocale, "/source_54883948f7dbfd6113eae9c8", `${sfCompilerP0} · 场景 ${sfCompilerP1}`, {p0:sfCompilerP0,p1:sfCompilerP1}))(`${(location.title)}`,`${(index + 1)}`),
      description: narrativeNode?.summary ?? location.description,
      actionKeys: [], tags: narrativeNode ? [`narrative:${narrativeNode.key}`] : ['exploration'],
    }
  })
  const firstSceneForLocation = new Map<string, string>()
  for (const scene of scenes) if (!firstSceneForLocation.has(scene.locationKey)) firstSceneForLocation.set(scene.locationKey, scene.key)
  const sceneForNode = new Map(narrativeNodes.map((node, index) => [node.key, scenes[index]]))
  const arcSceneCards = input.arcPlan.acts.flatMap(act => act.sceneCards)
  const arcSceneCardByKey = new Map(arcSceneCards.map(sceneCard => [sceneCard.key, sceneCard]))
  const sceneForArcKey = new Map(arcSceneCards.map((sceneCard, index) => [sceneCard.key, scenes[index]]))
  const narrativeNodeForScene = new Map(narrativeNodes.map((node, index) => [scenes[index].key, node.key]))
  const locationForNode = new Map([...sceneForNode].map(([nodeKey, scene]) => [nodeKey, scene.locationKey]))
  const entryLocationKey = locationForNode.get(input.narrative.entryNodeKey) ?? locations[0].key

  const abilities: AdventureContentV2['abilities'] = input.systems.abilities.map(item => ({ ...item, group: item.role }))
  if (!abilities.some(item => item.key === 'ability.level')) abilities.unshift({
    key: 'ability.level', title: sfCompilerText(input.brief.instructionLocale, "/source_337717173807004592120874", '等级'), description: sfCompilerText(input.brief.instructionLocale, "/source_880444df7204ee6932c55bd7", '角色的总体成长阶段。'), role: 'stat', group: 'progression',
    initial: 1, minimum: 1, maximum: 50,
  })
  const abilityKeys = new Set(abilities.map(item => item.key))
  const fallbackAbilityKey = abilities.find(item => item.role === 'skill')?.key ?? abilities[0].key
  const resources: AdventureContentV2['resources'] = input.systems.resources.map(item => ({ ...item }))
  const resourceByRole = new Map(resources.map(item => [item.role, item]))
  const experience = resourceByRole.get('experience')
  const skillPoints = resourceByRole.get('skill-points')
  const clock = resourceByRole.get('clock')
  const health = resourceByRole.get('health')
  const currency = resourceByRole.get('currency')
  if (!experience || !skillPoints || !clock || !health || !currency) fail(new SfProjectCopyText("/source_050b5462f2ce9ef3f30199ce",'系统 Artifact 缺少成长、时间或代价资源'))

  const equipmentSlots: AdventureContentV2['equipmentSlots'] = input.systems.equipmentSlots.map(item => ({ ...item }))
  const items: AdventureContentV2['items'] = input.systems.starterEquipment.map(item => ({
    key: item.key, title: item.title, description: item.description, tags: item.tags,
    stackable: false, consumable: false, category: 'equipment', equipmentSlotKey: item.slotKey,
    modifiers: [{ abilityKey: item.modifierAbilityKey, delta: item.modifierDelta }], usableActionKey: null,
  }))
  const initialInventory: AdventureContentV2['initialInventory'] = items.map(item => ({ itemKey: item.key, quantity: 1 }))

  const objects: AdventureContentV2['objects'] = locations.map((location, index) => ({
    key: `object.journal.${pad(index)}`, locationKey: location.key,
    sceneKey: firstSceneForLocation.get(location.key) ?? null,
    title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_a4e5489070a8626b7461c40a", `${sfCompilerP0}的现场记录`, {p0:sfCompilerP0}))(`${(location.title)}`), description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_c667915dfdffdfa42755becc", `记录${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(location.description)}`), tags: ['world-detail', 'journal'],
  }))
  const sourceArtifacts = input.sourceCatalog?.artifacts ?? []
  sourceArtifacts.forEach((artifact, index) => {
    const location = locations[index % locations.length]
    const itemKey = `item.world.${pad(index)}`
    items.push({
      key: itemKey, title: artifact.name, description: artifact.description || ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_35eae42387ef63f94c0998b3", `来自冻结世界的物品：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(artifact.name)}`),
      tags: ['world-artifact', `source:${artifact.resourceKey}`], stackable: false, consumable: false,
      category: 'key', equipmentSlotKey: null, modifiers: [], usableActionKey: null,
    })
    objects.push({
      key: `object.world.${pad(index)}`, locationKey: location.key,
      sceneKey: firstSceneForLocation.get(location.key) ?? null,
      title: artifact.name, description: artifact.description || ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_35eae42387ef63f94c0998b3", `来自冻结世界的物品：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(artifact.name)}`),
      tags: ['world-artifact', `source:${artifact.resourceKey}`],
    })
  })
  if (sourceArtifacts.length === 0) items.push({
    key: 'item.product.field-notes', title: sfCompilerText(input.brief.instructionLocale, "/source_7346c2f8fa23d8568669d464", '现场记录页'),
    description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_a7865f3f641cb1e74737b6ef", `一页由本次冒险整理出的${sfCompilerP0}现场记录；它只属于当前产品，不会被当作冻结世界事实。`, {p0:sfCompilerP0}))(`${(locations[0].title)}`),
    tags: ['product-private', 'journal'], stackable: false, consumable: false,
    category: 'key', equipmentSlotKey: null, modifiers: [], usableActionKey: null,
  })

  const actions: AdventureActionDefinition[] = []
  const actionScene = new Map<string, string>()
  const registerAction = (action: AdventureActionDefinition, sceneKey?: string) => {
    // Every generated title ultimately crosses this single player-visible
    // boundary.  Source, quest and storylet titles are authored/model-owned
    // and may be arbitrarily long, so protecting only narrative choices leaves
    // the remaining action families capable of failing the commercial copy
    // gate.  Normalize here so every V2 runtime action obeys the same compact
    // interaction contract without discarding the full text in description or
    // result copy.
    actions.push({ ...action, label: conciseTextAdventureActionLabelV1(action.label) })
    actionScene.set(action.key, sceneKey ?? firstSceneForLocation.get(action.locationKey) ?? scenes[0].key)
  }

  const conditions: AdventureContentV2['conditions'] = []
  const arcSceneIndexByKey = new Map(arcSceneCards.map((sceneCard, index) => [sceneCard.key, index]))
  const arcDecisionByNarrativeNode = new Map(input.arcPlan.decisions.flatMap(decision => {
    const sceneIndex = arcSceneIndexByKey.get(decision.sceneKey)
    const narrativeNode = sceneIndex == null ? null : narrativeNodes[sceneIndex]
    return narrativeNode ? [[narrativeNode.key, decision] as const] : []
  }))
  for (const decision of input.arcPlan.decisions) for (const option of decision.options) {
    if (!conditions.some(condition => condition.key === option.persistentEffectKey)) conditions.push({
      key: option.persistentEffectKey, title: option.label,
      description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_4f002ddd52592af0224dadeb", `决定代价：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(option.cost)}`), tags: ['narrative-decision'],
    })
  }
  const mainQuest = input.mainQuestPlan.quests[0]
  if (!mainQuest || input.mainQuestPlan.bundleKind !== 'main') fail(new SfProjectCopyText("/source_9794ab778ebd73f2a6124b95",'主线任务计划不存在或类型错误'))
  const mainQuestKey = mainQuest.key
  const objectiveCompletionConditionKey = (objectiveKey: string) => `condition.main.${objectiveKey}.completed`
  const mainStages: AdventureContentV2['quests'][number]['stages'] = mainQuest.stages.map(stage => ({
    key: stage.key, title: stage.title, objectiveKeys: [...stage.objectiveKeys],
  }))
  const mainObjectives: AdventureContentV2['quests'][number]['objectives'] = mainQuest.objectives.map(objective => ({
    key: objective.key, stageKey: objective.stageKey, title: objective.title, optional: false,
    alternativeActionKeys: objective.alternatives.map(alternative => `action.main.${alternative.key}`),
  }))
  for (const objective of mainQuest.objectives) {
    conditions.push({
      key: objectiveCompletionConditionKey(objective.key), title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_6a25e2975c4054d318ac4ca5", `${sfCompilerP0}已完成`, {p0:sfCompilerP0}))(`${(objective.title)}`),
      description: objective.narrativePurpose, tags: ['main-objective'],
    })
    for (const alternative of objective.alternatives) for (const effectKey of alternative.persistentEffectKeys) {
      if (!conditions.some(condition => condition.key === effectKey)) conditions.push({
        key: effectKey, title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_63e3153610fcb9acd5a700da", `${sfCompilerP0}的持久后果`, {p0:sfCompilerP0}))(`${(objective.title)}`),
        description: alternative.successConsequence, tags: ['mainline-consequence'],
      })
    }
  }
  const orderedMainObjectives = mainQuest.stages.flatMap(stage => (
    stage.objectiveKeys.map(objectiveKey => mainQuest.objectives.find(objective => objective.key === objectiveKey)!)
  ))
  const mainScriptByObjective = new Map(input.questScript.mainObjectiveScripts.map(script => [script.objectiveKey, script]))
  const npcCharacters = input.cast.characters.filter(character => character.role !== 'player')
  const mainActionLabel: Record<TextAdventureQuestPlanArtifactV1['quests'][number]['objectives'][number]['alternatives'][number]['actionKind'], string> = {
    look: sfCompilerText(input.brief.instructionLocale, "/source_f262badacb76ab43faaefdb3", '观察'), move: sfCompilerText(input.brief.instructionLocale, "/source_fa96079c3b2f73415ff50926", '前往'), talk: sfCompilerText(input.brief.instructionLocale, "/source_3f5dc7fad0c0607533a3d657", '交谈'), take: sfCompilerText(input.brief.instructionLocale, "/source_03ecfee0d013719b0575b4e1", '取得'), give: sfCompilerText(input.brief.instructionLocale, "/source_030bcd64664935f70c2c3602", '交付'), use: sfCompilerText(input.brief.instructionLocale, "/source_cdfd0b34e4918648910bd74b", '使用'),
    inspect: sfCompilerText(input.brief.instructionLocale, "/source_978e275133d14c1c4f0dc2f1", '检查'), attempt: sfCompilerText(input.brief.instructionLocale, "/source_58a823852f8a9b10d8f8f2d5", '尝试'), rest: sfCompilerText(input.brief.instructionLocale, "/source_e08574120d3b42a0ce54472f", '休整'), 'quest-action': sfCompilerText(input.brief.instructionLocale, "/source_32c8d373afe083288422a6f2", '执行'),
  }
  orderedMainObjectives.forEach((objective, objectiveIndex) => {
    const scene = sceneForArcKey.get(objective.sceneKeys[0])
    if (!scene) fail(((sfDetailP02)=>new SfProjectCopyText("/source_4b6b506c02a39f8010290e6d",`主线目标没有对应 Runtime 场景:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(objective.key)))
    const expectedLocation = locations[objective.locationOrdinal - 1]
    if (!expectedLocation || expectedLocation.key !== scene.locationKey) {
      fail(((sfDetailP03)=>new SfProjectCopyText("/source_cb08e681166712b1434a5c29",`主线目标地点与 Runtime 场景不一致:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(objective.key)))
    }
    const previousObjective = orderedMainObjectives[objectiveIndex - 1]
    const itemActionKinds = new Set(objective.alternatives.map(alternative => alternative.actionKind))
    const needsQuestItem = [...itemActionKinds].some(kind => kind === 'take' || kind === 'give' || kind === 'use')
    const settlementObjective = input.questScript.version === 3
      ? input.questScript.mainObjectiveScripts.find(script => script.objectiveKey === objective.key)
      : null
    if (input.questScript.version === 3 && !settlementObjective) fail(((sfDetailP04)=>new SfProjectCopyText("/source_e8abeec458b75c2d1524a3d2",`缺少 V3 目标结算:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(objective.key)))
    const itemBinding = settlementObjective?.itemBinding
    let questItemKey = needsQuestItem ? `item.main.${objective.key}` : null
    if (itemBinding?.kind === 'starter') questItemKey = itemBinding.itemKey
    if (itemBinding?.kind === 'world') {
      const sourceIndex = sourceArtifacts.findIndex(artifact => artifact.resourceKey === itemBinding.resourceKey)
      if (sourceIndex < 0) fail(((sfDetailP05)=>new SfProjectCopyText("/source_f782f65719d6bd5dacaab328",`冻结物品来源不存在:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(itemBinding.resourceKey)))
      questItemKey = `item.world.${pad(sourceIndex)}`
    }
    const createsQuestItem = !settlementObjective || itemBinding?.kind === 'quest'
    if (questItemKey && createsQuestItem) {
      const useAlternative = objective.alternatives.find(alternative => alternative.actionKind === 'use')
      const itemTitle = itemBinding?.kind === 'quest' ? itemBinding.title : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_d38444d26cec6a8eb1305d7a", `任务物品 · ${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(objective.title)}`)
      const itemDescription = itemBinding?.kind === 'quest' ? itemBinding.description
        : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_d5da1c3d4dcc257b0a4a4604", `用于“${sfCompilerP0}”。收集后可在背包中查看，或用于对应的任务行动。`, {p0:sfCompilerP0}))(`${(objective.title)}`)
      items.push({
        key: questItemKey,
        title: itemTitle,
        description: itemDescription,
        tags: ['quest', `objective:${objective.key}`],
        stackable: false,
        consumable: false,
        category: 'quest',
        equipmentSlotKey: null,
        modifiers: [],
        usableActionKey: useAlternative ? `action.main.${useAlternative.key}` : null,
      })
      objects.push({
        key: `object.main.${objective.key}`,
        locationKey: scene.locationKey,
        sceneKey: scene.key,
        title: itemTitle,
        description: itemBinding?.kind === 'quest' ? itemDescription : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_fd77b74b79efd4aec3abe37d", `完成“${sfCompilerP0}”前可以取得的任务物品。`, {p0:sfCompilerP0}))(`${(objective.title)}`),
        tags: ['quest', `objective:${objective.key}`],
      })
      if (itemActionKinds.has('give') || itemActionKinds.has('use')) {
        registerAction({
          key: `action.prepare.${objective.key}`,
          kind: 'take',
          label: settlementObjective ? ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_f25a8db22e689e8ef35f358d", `取得：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(itemTitle)}`) : sfCompilerText(input.brief.instructionLocale, "/source_233e8f51ba937e689a309aab", '收集任务物品'),
          description: settlementObjective ? itemDescription : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_9d765e997887c8741e4a6931", `先把完成“${sfCompilerP0}”所需的物品收入背包。`, {p0:sfCompilerP0}))(`${(objective.title)}`),
          locationKey: scene.locationKey,
          targetKey: `object.main.${objective.key}`,
          requirements: [
            { questKey: mainQuestKey, questStatus: 'active' },
            { conditionKey: objectiveCompletionConditionKey(objective.key), conditionPresent: false },
            ...(previousObjective ? [{
              conditionKey: objectiveCompletionConditionKey(previousObjective.key), conditionPresent: true,
            }] : []),
            { narrativePath: '__storyforge.currentNarrativeNodeKey', narrativeEquals: narrativeNodeForScene.get(scene.key)! },
          ],
          rule: { kind: 'automatic' },
          successEffects: [{
            op: 'gain-item', itemKey: questItemKey, quantity: 1,
            claimKey: `claim.main.${objective.key}`,
          }],
          costlySuccessEffects: [], failureEffects: [],
          successText: settlementObjective ? ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_4a2c1eb133c32e408f081870", `你把${sfCompilerP0}收进背包。`, {p0:sfCompilerP0}))(`${(itemTitle)}`) : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_616cff4ed1f094fc53ea9151", `你把“${sfCompilerP0}”需要的任务物品收进背包。`, {p0:sfCompilerP0}))(`${(objective.title)}`),
          costlySuccessText: settlementObjective ? ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_7f76e9c4cb3bbb48bc87364d", `你取得了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(itemTitle)}`) : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_19df418ea621c3ad81956b85", `你付出代价，取得了“${sfCompilerP0}”需要的任务物品。`, {p0:sfCompilerP0}))(`${(objective.title)}`),
          failureText: settlementObjective ? ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_da3996f1c716141ec5670340", `你暂时无法取得${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(itemTitle)}`) : ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_fec8fdf1bb3a965f7b9276b5", `你暂时无法取得“${sfCompilerP0}”需要的任务物品。`, {p0:sfCompilerP0}))(`${(objective.title)}`),
          unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_e2af1ae59c55010d17ddbb7c", '该任务物品已经取得、目标尚未开放，或你不在对应场景。'),
          repeatable: false, narrativeChoiceKey: null, interaction: null,
        }, scene.key)
      }
    }
    objective.alternatives.forEach(alternative => {
      const script = mainScriptByObjective.get(objective.key)?.alternatives
        .find(candidate => candidate.alternativeKey === alternative.key)
      if (!script) fail(((sfDetailP06)=>new SfProjectCopyText("/source_a8425daa79c133801e61dde8",`主线解法缺少 Quest Script:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(alternative.key)))
      const settlement = settlementObjective?.alternatives.find(candidate => candidate.alternativeKey === alternative.key)
      if (settlementObjective && !settlement) fail(((sfDetailP07)=>new SfProjectCopyText("/source_e3fe21c365024e69a84ddfd7",`缺少 V3 解法结算:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(alternative.key)))
      const costs = settlement ? compileTextAdventureResourceCostsV3(
        settlement.resourceCosts, new Map(resources.map(resource => [resource.key, resource.minimum])),
      ) : null
      const recipientIndex = settlement?.recipientCharacterKey == null ? -1
        : npcCharacters.findIndex(character => character.key === settlement.recipientCharacterKey)
      if (settlement && alternative.actionKind === 'give' && recipientIndex < 0) fail(((sfDetailP08)=>new SfProjectCopyText("/source_3d0da73c9031de8f84fa7e3a",`交付对象不存在:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(alternative.key)))
      let interaction: AdventureActionDefinition['interaction'] = null
      if (alternative.actionKind === 'talk') {
        const npcIndex = npcCharacters.findIndex(character => character.key === alternative.targetCharacterKey)
        if (npcIndex < 0) fail(((sfDetailP09)=>new SfProjectCopyText("/source_2b378a5d0fd5a85cb705ccc0",`主线 talk 行动未绑定角色圣经 NPC:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(alternative.key)))
        const participantKey = participantKeyForCastIndex(npcIndex)
        const interactionScene = input.interaction.sceneTemplates.find(template => (
          template.sceneKey === scene.key && template.participantKeys.includes(participantKey)
        ))
        const relationshipRule = interactionScene?.relationshipRules.find(rule => rule.fromParticipantKey === participantKey)
        if (!interactionScene || !relationshipRule) fail(((sfDetailP010)=>new SfProjectCopyText("/source_3ca4515307bb9ecf2d3adaf5",`主线 talk 行动缺少场景互动合同:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(alternative.key)))
        interaction = { participantKey, sceneKey: interactionScene.sceneKey, ruleKey: relationshipRule.ruleKey }
      }
      const completionEffects: AdventureEffect[] = [
        ...(questItemKey && alternative.actionKind === 'take' ? [{
          op: 'gain-item' as const,
          itemKey: questItemKey,
          quantity: 1,
          claimKey: `claim.main.${objective.key}`,
        }] : []),
        ...(questItemKey && alternative.actionKind === 'give' ? [{
          op: 'transfer-item' as const,
          itemKey: questItemKey,
          quantity: 1,
          toOwnerKey: settlement ? participantKeyForCastIndex(recipientIndex) : 'quest-recipient',
        }] : []),
        { op: 'complete-objective', questKey: mainQuestKey, objectiveKey: objective.key },
        { op: 'apply-condition', conditionKey: objectiveCompletionConditionKey(objective.key), duration: null },
        ...alternative.persistentEffectKeys.map(conditionKey => (
          { op: 'apply-condition' as const, conditionKey, duration: null }
        )),
        { op: 'change-resource', resourceKey: clock.key, delta: script.timeCostMinutes },
      ]
      registerAction({
        key: `action.main.${alternative.key}`, kind: alternative.actionKind,
        label: `${mainActionLabel[alternative.actionKind]}：${objective.title}`,
        description: ((sfCompilerP0,sfCompilerP1) => sfCompilerText(input.brief.instructionLocale, "/source_6a11ac5f81f74c533f8ec36e", `${sfCompilerP0}\n代价：${sfCompilerP1}`, {p0:sfCompilerP0,p1:sfCompilerP1}))(`${(objective.narrativePurpose)}`,`${(alternative.cost)}`),
        locationKey: scene.locationKey,
        requirements: [
          { questKey: mainQuestKey, questStatus: 'active' },
          { conditionKey: objectiveCompletionConditionKey(objective.key), conditionPresent: false },
          ...(previousObjective ? [{
            conditionKey: objectiveCompletionConditionKey(previousObjective.key), conditionPresent: true,
          }] : []),
          { narrativePath: '__storyforge.currentNarrativeNodeKey', narrativeEquals: narrativeNodeForScene.get(scene.key)! },
          ...(questItemKey && (alternative.actionKind === 'give' || alternative.actionKind === 'use')
            ? [{ itemKey: questItemKey, itemQuantity: 1 }] : []),
          ...(costs?.requirements ?? []),
        ],
        rule: script.resolution.mode === 'check'
          ? {
              kind: 'random', abilityKey: script.resolution.abilityKey!, expression: '1d20',
              difficulty: script.resolution.difficulty!, costlySuccessFloor: script.resolution.costlySuccessFloor!,
            }
          : { kind: 'automatic' },
        successEffects: [...completionEffects, ...(costs?.effects.success ?? [])],
        costlySuccessEffects: [...completionEffects, ...(costs?.effects.costlySuccess
          ?? [{ op: 'change-resource' as const, resourceKey: health.key, delta: -1 }])],
        failureEffects: contract.narrative.failForward
          ? [...completionEffects, ...(costs?.effects.failure
              ?? [{ op: 'change-resource' as const, resourceKey: health.key, delta: -1 }])]
          : [{ op: 'change-resource', resourceKey: clock.key, delta: costs ? script.timeCostMinutes : 3 },
              ...(costs?.effects.failure ?? [])],
        successText: script.successText,
        costlySuccessText: script.costlySuccessText,
        failureText: script.failureForwardText,
        unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_2bbe1ab7dcd82112e08316d7", '这项目标尚未轮到、已经完成，或当前不在对应场景。'),
        repeatable: false, narrativeChoiceKey: null, interaction,
        targetKey: alternative.actionKind === 'move'
          ? scene.locationKey
          : questItemKey && ['take', 'give', 'use'].includes(alternative.actionKind)
            ? questItemKey : null,
      }, scene.key)
    })
  })

  const orderedEndingNodeKeys = input.narrative.nodes.filter(node => node.kind === 'ending').map(node => node.key)
  const endingNodeKeys = new Set(orderedEndingNodeKeys)
  const endingDecisionRequirements = textAdventureEndingRouteRequirementsV1(
    input.endingRoutePlan,
    orderedEndingNodeKeys,
  )
  const choiceBySource = new Map<string, typeof input.narrative.choices>()
  for (const choice of input.narrative.choices) {
    choiceBySource.set(choice.sourceNodeKey, [...(choiceBySource.get(choice.sourceNodeKey) ?? []), choice])
  }
  // The current general-adventure recipe is route-driven: narrative choices
  // own forward movement. Unconditional adjacent travel would let a player
  // leave the authoritative narrative node behind and either skip scenes or
  // strand the session in a location with no legal mainline action.
  narrativeNodes.forEach(node => {
    const outgoing = choiceBySource.get(node.key) ?? []
    const locationKey = locationForNode.get(node.key) ?? entryLocationKey
    const sceneKey = sceneForNode.get(node.key)?.key
    registerAction({
      key: `action.look.${node.key}`, kind: 'look', label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_13f1b9ab5e34ed012d9f2f66", `观察：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(node.title)}`),
      description: node.summary || ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_799e1c07247cb5932f335556", `重新确认${sfCompilerP0}的局面。`, {p0:sfCompilerP0}))(`${(node.title)}`), locationKey, targetKey: null,
      requirements: [{ narrativePath: '__storyforge.currentNarrativeNodeKey', narrativeEquals: node.key }],
      rule: { kind: 'automatic' }, successEffects: [{ op: 'change-resource', resourceKey: clock.key, delta: 2 }],
      costlySuccessEffects: [], failureEffects: [],
      successText: input.narrative.beats.filter(beat => beat.nodeKey === node.key).map(beat => beat.text).join('\n') || node.summary,
      costlySuccessText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_20b6cc9fbf0f56fb3f4f4c2e", `你花费更多时间理解了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(node.title)}`), failureText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_b5abd4330d9a34db48ba1bb5", `你暂时没有看清${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(node.title)}`),
      unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_3c8bd304afa39f4a2c44dc7a", '当前无法观察。'), repeatable: true, narrativeChoiceKey: null, interaction: null,
    }, sceneKey)
    outgoing.forEach((choice, choiceIndex) => {
      const targetLocationKey = locationForNode.get(choice.targetNodeKey)
      const decisionOption = arcDecisionByNarrativeNode.get(choice.sourceNodeKey)?.options[choiceIndex]
      const endingConditionKey = endingNodeKeys.has(choice.targetNodeKey)
        ? `condition.ending.${choice.targetNodeKey}` : null
      if (endingConditionKey && !conditions.some(item => item.key === endingConditionKey)) conditions.push({
        key: endingConditionKey, title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_463aecc4a5b2c86f97ffc30c", `通往${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(choice.text)}`), description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_827493deafcafdcb34d5f04a", `玩家通过行动链选择了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(choice.text)}`), tags: ['ending-route'],
      })
      const effects: AdventureEffect[] = [
        ...(targetLocationKey ? [{ op: 'enter-location' as const, locationKey: targetLocationKey }] : []),
        ...(decisionOption ? [{
          op: 'apply-condition' as const,
          conditionKey: decisionOption.persistentEffectKey,
          duration: null,
        }] : []),
        ...(endingConditionKey ? [
          { op: 'apply-condition' as const, conditionKey: endingConditionKey, duration: null },
        ] : []),
        { op: 'change-resource', resourceKey: clock.key, delta: Math.max(5, Math.round(60 / Math.max(1, narrativeNodes.length))) } as const,
      ]
      registerAction({
        key: `action.choice.${choice.choiceKey}`, kind: targetLocationKey ? 'move' : 'quest-action',
        label: conciseTextAdventureActionLabelV1(choice.text),
        description: choice.description || ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_7874142782277fa8d31ad901", `推进主线：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(choice.text)}`), locationKey,
        targetKey: targetLocationKey ?? null, requirements: [
          { narrativePath: '__storyforge.currentNarrativeNodeKey', narrativeEquals: choice.sourceNodeKey },
          ...mainQuest.objectives.filter(objective => objective.sceneKeys.some(sceneKey => (
            sceneForArcKey.get(sceneKey)?.key === sceneForNode.get(choice.sourceNodeKey)?.key
          ))).map(objective => ({
            conditionKey: objectiveCompletionConditionKey(objective.key), conditionPresent: true,
          })),
          ...(endingDecisionRequirements.get(choice.targetNodeKey) ?? []).map(conditionKey => ({
            conditionKey, conditionPresent: true,
          })),
        ],
        rule: { kind: 'automatic' }, successEffects: effects, costlySuccessEffects: [], failureEffects: [],
        successText: input.narrative.beats.filter(beat => beat.nodeKey === choice.targetNodeKey).map(beat => beat.text).join('\n') || choice.description || choice.text,
        costlySuccessText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_b4d4f58a3584a1e780fd068e", `你付出代价后决定${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(choice.text)}`), failureText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_edfb03d9379bfe8794320700", `你暂时无法${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(choice.text)}`),
        unavailableText: choice.unavailableReason || sfCompilerText(input.brief.instructionLocale, "/source_f4080db3325d9c09b0011111", '当前条件不允许这个选择。'), repeatable: false,
        narrativeChoiceKey: choice.choiceKey, interaction: null,
      }, sceneKey)
    })
  })

  // Re-surface each authored decision only on the route that caused it. The
  // immutable scene body remains shared, while these condition-gated actions
  // give later scenes explicit, replayable evidence of route consequences.
  for (const decision of input.arcPlan.decisions) for (const option of decision.options) {
    for (const echoSceneKey of option.echoSceneKeys) {
      const scene = sceneForArcKey.get(echoSceneKey)
      const sceneCard = arcSceneCardByKey.get(echoSceneKey)
      const narrativeNodeKey = scene ? narrativeNodeForScene.get(scene.key) : null
      if (!scene || !sceneCard || !narrativeNodeKey) {
        fail(((sfDetailP011,sfDetailP1)=>new SfProjectCopyText("/source_c5dd9b9b18b6d177561c02da",`决定回响没有 Runtime 场景:${sfDetailP011}->${sfDetailP1}`,{p0:sfDetailP011,p1:sfDetailP1}))(sfCopyParameter(decision.key),sfCopyParameter(echoSceneKey)))
      }
      const echo = textAdventureDecisionEchoPresentationV1({
        locale: input.brief.instructionLocale,
        decisionPrompt: decision.prompt,
        optionLabel: option.label,
        optionCost: option.cost,
        sceneTitle: scene.title,
        sceneConflict: sceneCard.conflict,
        authoredText: option.echoTextByScene?.[echoSceneKey],
      })
      registerAction({
        key: `action.echo.${decision.key}.${option.key}.${echoSceneKey}`,
        kind: 'look',
        label: echo.label,
        description: echo.description,
        locationKey: scene.locationKey,
        targetKey: null,
        requirements: [
          { narrativePath: '__storyforge.currentNarrativeNodeKey', narrativeEquals: narrativeNodeKey },
          { conditionKey: option.persistentEffectKey, conditionPresent: true },
        ],
        rule: { kind: 'automatic' },
        successEffects: [], costlySuccessEffects: [], failureEffects: [],
        successText: echo.successText,
        costlySuccessText: echo.costlySuccessText,
        failureText: echo.failureText,
        unavailableText: echo.unavailableText,
        repeatable: true, narrativeChoiceKey: null, interaction: null,
      }, scene.key)
    }
  }

  const quests: AdventureContentV2['quests'] = [{
    key: mainQuestKey, title: mainQuest.title, description: mainQuest.description,
    category: 'main', initialStatus: 'active', prerequisites: [], stages: mainStages, objectives: mainObjectives,
    rewardEffects: [
      { op: 'change-resource', resourceKey: experience.key, delta: 20 },
      { op: 'change-resource', resourceKey: skillPoints.key, delta: 1 },
    ], completionNodeKey: null, failureNodeKey: null,
  }]

  const storylets: AdventureContentV2['storylets'] = []
  const compileBundle = (bundle: TextAdventureQuestBundleArtifactV2) => {
    const scripts = bundle.bundleKind === 'side'
      ? input.questScript.sideQuestScripts : input.questScript.ambientEventScripts
    const scriptByEntry = new Map(scripts.map(script => [script.entryKey, script]))
    bundle.entries.forEach((entry, index) => {
      const script = scriptByEntry.get(entry.key)
      if (!script) fail(((sfDetailP012,sfDetailP12)=>new SfProjectCopyText("/source_dc3ff7ec1ecda23fb6c2b956",`${sfDetailP012} 条目缺少 Quest Script:${sfDetailP12}`,{p0:sfDetailP012,p1:sfDetailP12}))(sfCopyParameter(bundle.bundleKind),sfCopyParameter(entry.key)))
      const firstLocation = locations[(entry.stages[0].locationOrdinal - 1) % locations.length]
      const intakeLocation = locations.find(location => entry.hook.includes(location.title)) ?? firstLocation
      const questKey = `quest.${bundle.bundleKind}.${entry.key}`
      const intakeStageKey = `stage.${bundle.bundleKind}.${entry.key}.intake`
      const intakeObjectiveKey = `objective.${bundle.bundleKind}.${entry.key}.intake`
      const acceptActionKey = `action.accept.${bundle.bundleKind}.${entry.key}`
      const rewardEffects: AdventureEffect[] = [
        { op: 'change-resource', resourceKey: experience.key, delta: entry.rewardExperience },
        { op: 'change-resource', resourceKey: currency.key, delta: entry.rewardCurrency },
      ]
      const compiledStages = entry.stages.map((stage, stageIndex) => ({
        key: `stage.${bundle.bundleKind}.${entry.key}.${stage.key}`,
        title: stage.title,
        objectiveKeys: [`objective.${bundle.bundleKind}.${entry.key}.${stage.key}`],
        stage,
        stageIndex,
      }))
      quests.push({
        key: questKey, title: entry.title, description: `${entry.hook}\n${entry.description}`,
        category: bundle.bundleKind, initialStatus: bundle.bundleKind === 'side' ? 'available' : 'active', prerequisites: [],
        stages: bundle.bundleKind === 'side'
          ? [
              { key: intakeStageKey, title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_0c2d0a64057d4879e12d53a9", `接触：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(entry.title)}`), objectiveKeys: [intakeObjectiveKey] },
              ...compiledStages.map(({ key, title, objectiveKeys }) => ({ key, title, objectiveKeys })),
            ]
          : compiledStages.map(({ key, title, objectiveKeys }) => ({ key, title, objectiveKeys })),
        objectives: bundle.bundleKind === 'side'
          ? [
              {
                key: intakeObjectiveKey, stageKey: intakeStageKey, title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_708087cc0096ceb687ceed5a", `了解并接下：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(entry.title)}`),
                optional: false, alternativeActionKeys: [acceptActionKey],
              },
              ...compiledStages.map(({ key, stage }) => ({
                key: `objective.${bundle.bundleKind}.${entry.key}.${stage.key}`,
                stageKey: key,
                title: stage.objective,
                optional: false,
                alternativeActionKeys: [`action.${bundle.bundleKind}.${entry.key}.${stage.key}`],
              })),
            ]
          : compiledStages.map(({ key, stage }) => ({
              key: `objective.${bundle.bundleKind}.${entry.key}.${stage.key}`,
              stageKey: key,
              title: stage.objective,
              optional: true,
              alternativeActionKeys: [`action.${bundle.bundleKind}.${entry.key}.${stage.key}`],
            })),
        rewardEffects, completionNodeKey: null, failureNodeKey: null,
      })
      if (bundle.bundleKind === 'side') registerAction({
        key: acceptActionKey, kind: 'quest-action', label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_fd4836cb7e5fa078fd33fd12", `接取：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(entry.title)}`),
        description: entry.hook.includes(intakeLocation.title)
          ? entry.hook : ((sfCompilerP0,sfCompilerP1) => sfCompilerText(input.brief.instructionLocale, "/source_883f5e995ab099bf606db311", `${sfCompilerP0}\n地点：${sfCompilerP1}`, {p0:sfCompilerP0,p1:sfCompilerP1}))(`${(entry.hook)}`,`${(intakeLocation.title)}`),
        locationKey: intakeLocation.key, targetKey: null,
        requirements: [{ questKey, questStatus: 'available' }], rule: { kind: 'automatic' },
        successEffects: [
          { op: 'accept-quest', questKey },
          { op: 'complete-objective', questKey, objectiveKey: intakeObjectiveKey },
          { op: 'change-resource', resourceKey: clock.key, delta: 1 },
        ],
        costlySuccessEffects: [], failureEffects: [],
        successText: ((sfCompilerP0,sfCompilerP1) => sfCompilerText(input.brief.instructionLocale, "/source_f788d8ce847acfdb7d0dbe26", `${sfCompilerP0}\n【系统】新任务：${sfCompilerP1}`, {p0:sfCompilerP0,p1:sfCompilerP1}))(`${(entry.hook)}`,`${(entry.title)}`),
        costlySuccessText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_1ba816071326bd19336175e4", `你接下了${sfCompilerP0}，但需要重新安排时间。`, {p0:sfCompilerP0}))(`${(entry.title)}`),
        failureText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_8a7a3afd8e7be7fd4fa14d03", `你暂时无法接取${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(entry.title)}`), unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_8fc21ebddcf3a42cd6cbdf5f", '这项支线已经接取或结束。'),
        repeatable: false, narrativeChoiceKey: null, interaction: null,
      })
      const storyletActionKeys = bundle.bundleKind === 'side' ? [acceptActionKey] : []
      compiledStages.forEach(({ stage, stageIndex }) => {
        const stageScript = script.stages.find(candidate => candidate.stageKey === stage.key)
        if (!stageScript) fail(((sfDetailP013,sfDetailP13,sfDetailP2)=>new SfProjectCopyText("/source_d9eeddedb8c738c3ba11a1e8",`${sfDetailP013} 阶段缺少 Quest Script:${sfDetailP13}.${sfDetailP2}`,{p0:sfDetailP013,p1:sfDetailP13,p2:sfDetailP2}))(sfCopyParameter(bundle.bundleKind),sfCopyParameter(entry.key),sfCopyParameter(stage.key)))
        const location = locations[(stage.locationOrdinal - 1) % locations.length]
        const objectiveKey = `objective.${bundle.bundleKind}.${entry.key}.${stage.key}`
        const actionKey = `action.${bundle.bundleKind}.${entry.key}.${stage.key}`
        const conditionKey = `condition.${bundle.bundleKind}.${entry.key}.${stage.key}.resolved`
        const previousStage = compiledStages[stageIndex - 1]?.stage
        const previousConditionKey = previousStage
          ? `condition.${bundle.bundleKind}.${entry.key}.${previousStage.key}.resolved`
          : null
        conditions.push({
          key: conditionKey,
          title: ((sfCompilerP0,sfCompilerP1) => sfCompilerText(input.brief.instructionLocale, "/source_cb2e13128b15feb064e57fa6", `${sfCompilerP0} · ${sfCompilerP1}已回应`, {p0:sfCompilerP0,p1:sfCompilerP1}))(`${(entry.title)}`,`${(stage.title)}`),
          description: stage.failureText,
          tags: [bundle.bundleKind, 'quest-stage'],
        })
        const abilityKey = abilityKeys.has(stageScript.abilityKey) ? stageScript.abilityKey : fallbackAbilityKey
        const useItemKey = stageScript.actionKind === 'use'
          ? `item.${bundle.bundleKind}.${entry.key}.${stage.key}` : null
        const stageRequirements: AdventureActionDefinition['requirements'] = [
          { questKey, questStatus: 'active' },
          { conditionKey, conditionPresent: false },
          ...(previousConditionKey ? [{ conditionKey: previousConditionKey, conditionPresent: true }] : []),
        ]
        if (useItemKey) {
          items.push({
            key: useItemKey,
            title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_d38444d26cec6a8eb1305d7a", `任务物品 · ${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(stage.title)}`),
            description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_4559944af081008fd9ca0efb", `用于完成“${sfCompilerP0}”的任务物品。`, {p0:sfCompilerP0}))(`${(stage.objective)}`),
            tags: ['quest', bundle.bundleKind, `stage:${stage.key}`],
            stackable: false,
            consumable: false,
            category: 'quest',
            equipmentSlotKey: null,
            modifiers: [],
            usableActionKey: actionKey,
          })
          const objectKey = `object.${bundle.bundleKind}.${entry.key}.${stage.key}`
          objects.push({
            key: objectKey,
            locationKey: location.key,
            sceneKey: firstSceneForLocation.get(location.key) ?? null,
            title: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_d38444d26cec6a8eb1305d7a", `任务物品 · ${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(stage.title)}`),
            description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_fd77b74b79efd4aec3abe37d", `完成“${sfCompilerP0}”前可以取得的任务物品。`, {p0:sfCompilerP0}))(`${(stage.objective)}`),
            tags: ['quest', bundle.bundleKind, `stage:${stage.key}`],
          })
          const prepareActionKey = `action.prepare.${bundle.bundleKind}.${entry.key}.${stage.key}`
          registerAction({
            key: prepareActionKey,
            kind: 'take',
            label: sfCompilerText(input.brief.instructionLocale, "/source_233e8f51ba937e689a309aab", '收集任务物品'),
            description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_ceb2b947b5a203a2fb74784e", `把完成“${sfCompilerP0}”所需的物品收入背包。`, {p0:sfCompilerP0}))(`${(stage.objective)}`),
            locationKey: location.key,
            targetKey: objectKey,
            requirements: stageRequirements,
            rule: { kind: 'automatic' },
            successEffects: [{
              op: 'gain-item', itemKey: useItemKey, quantity: 1,
              claimKey: `claim.${bundle.bundleKind}.${entry.key}.${stage.key}`,
            }],
            costlySuccessEffects: [],
            failureEffects: [],
            successText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_d88a9e219def9756a53f158f", `你取得了完成“${sfCompilerP0}”所需的物品。`, {p0:sfCompilerP0}))(`${(stage.objective)}`),
            costlySuccessText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_cb7170f411c00c5b9d1dbcc5", `你付出代价后取得了完成“${sfCompilerP0}”所需的物品。`, {p0:sfCompilerP0}))(`${(stage.objective)}`),
            failureText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_f454a6750c8c949aa7fe1e9e", `你暂时无法取得完成“${sfCompilerP0}”所需的物品。`, {p0:sfCompilerP0}))(`${(stage.objective)}`),
            unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_b2630a85d3ec478a85c62760", '该任务物品已经取得，或任务尚未进入对应阶段。'),
            repeatable: false,
            narrativeChoiceKey: null,
            interaction: null,
          })
          storyletActionKeys.push(prepareActionKey)
        }
        const completionEffects: AdventureEffect[] = [
          { op: 'complete-objective', questKey, objectiveKey },
          { op: 'change-resource', resourceKey: clock.key, delta: stageScript.timeCostMinutes },
          { op: 'apply-condition', conditionKey, duration: null },
        ]
        registerAction({
          key: actionKey,
          kind: stageScript.actionKind,
          label: `${bundle.bundleKind === 'side' ? sfCompilerText(input.brief.instructionLocale, "/source_613bad0b175bfec467d58d0e", '推进') : sfCompilerText(input.brief.instructionLocale, "/source_dfcdbc8562e99b2416864d00", '处理')}：${entry.title} · ${stage.title}`,
          description: `${stage.objective}\n${entry.description}`,
          locationKey: location.key,
          targetKey: useItemKey,
          requirements: [
            ...stageRequirements,
            ...(useItemKey ? [{ itemKey: useItemKey, itemQuantity: 1 }] : []),
          ],
          rule: {
            kind: 'random', abilityKey, expression: '1d20', difficulty: stageScript.difficulty,
            costlySuccessFloor: stageScript.costlySuccessFloor,
          },
          successEffects: completionEffects,
          costlySuccessEffects: [
            ...completionEffects, { op: 'change-resource', resourceKey: health.key, delta: -1 },
          ],
          failureEffects: contract.narrative.failForward ? [
            ...completionEffects, { op: 'change-resource', resourceKey: health.key, delta: -1 },
          ] : [{ op: 'change-resource', resourceKey: clock.key, delta: stageScript.timeCostMinutes }],
          successText: stageScript.successText,
          costlySuccessText: stageScript.costlySuccessText,
          failureText: stageScript.failureForwardText,
          unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_21fe71c1110086edff2eed37", '这段内容当前尚未满足条件，或前一阶段尚未完成。'),
          repeatable: false,
          narrativeChoiceKey: null,
          interaction: null,
        })
        storyletActionKeys.push(actionKey)
      })
      storylets.push({
        key: `storylet.${bundle.bundleKind}.${entry.key}`, title: entry.title,
        actionKeys: storyletActionKeys,
        requirements: [], once: true,
        priority: bundle.bundleKind === 'side' ? 60 - index : 30 - index,
      })
    })
  }
  compileBundle(input.sideQuests)
  compileBundle(input.ambientEvents)

  sourceArtifacts.forEach((artifact, index) => {
    const location = locations[index % locations.length]
    registerAction({
      key: `action.take.world.${pad(index)}`, kind: 'take', label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_f25a8db22e689e8ef35f358d", `取得：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(artifact.name)}`),
      description: artifact.description || ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_47fe83372805bf8febce1adc", `把${sfCompilerP0}收入背包。`, {p0:sfCompilerP0}))(`${(artifact.name)}`), locationKey: location.key,
      targetKey: `object.world.${pad(index)}`, requirements: [], rule: { kind: 'automatic' },
      successEffects: [{ op: 'gain-item', itemKey: `item.world.${pad(index)}`, quantity: 1, claimKey: `claim.world.${pad(index)}` }],
      costlySuccessEffects: [], failureEffects: [], successText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_7f76e9c4cb3bbb48bc87364d", `你取得了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(artifact.name)}`),
      costlySuccessText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_039e736730f06359bc44d00f", `你付出代价后取得了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(artifact.name)}`), failureText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_dab48f37fa077b5c618a0cca", `${sfCompilerP0}暂时无法取得。`, {p0:sfCompilerP0}))(`${(artifact.name)}`),
      unavailableText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_963ff6cefe0587669fe0e154", `${sfCompilerP0}已经被取走。`, {p0:sfCompilerP0}))(`${(artifact.name)}`), repeatable: false, narrativeChoiceKey: null, interaction: null,
    })
  })
  if (sourceArtifacts.length === 0) registerAction({
    key: 'action.take.product.field-notes', kind: 'take', label: sfCompilerText(input.brief.instructionLocale, "/source_175fbd9269d21ddc43cf303d", '取得：现场记录页'),
    description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_f5d9bcea43055423307f090d", `把${sfCompilerP0}的现场记录页收入背包。`, {p0:sfCompilerP0}))(`${(locations[0].title)}`), locationKey: entryLocationKey,
    targetKey: 'object.journal.001', requirements: [], rule: { kind: 'automatic' },
    successEffects: [{
      op: 'gain-item', itemKey: 'item.product.field-notes', quantity: 1,
      claimKey: 'claim.product.field-notes',
    }],
    costlySuccessEffects: [], failureEffects: [], successText: sfCompilerText(input.brief.instructionLocale, "/source_fb359b3e3ea6988e3189ba0b", '你把现场记录页收入了背包。'),
    costlySuccessText: sfCompilerText(input.brief.instructionLocale, "/source_beba68a3a9dbd6ef862f73bc", '你费了些功夫才收好现场记录页。'), failureText: sfCompilerText(input.brief.instructionLocale, "/source_090cf1913ca0acb5ca081c74", '现场记录页暂时无法取得。'),
    unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_72b5fce9f0ad4396a61e82f3", '现场记录页已经被取走。'), repeatable: false, narrativeChoiceKey: null, interaction: null,
  }, firstSceneForLocation.get(entryLocationKey))
  input.systems.starterEquipment.forEach(equipment => {
    registerAction({
      key: `action.equip.${equipment.key}`, kind: 'use', label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_415243b2f8d2a0c0cbea7f1b", `装备：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(equipment.title)}`),
      description: equipment.description, locationKey: entryLocationKey, targetKey: equipment.key,
      requirements: [{ itemKey: equipment.key, itemQuantity: 1, itemState: 'carried' }], rule: { kind: 'automatic' },
      successEffects: [{ op: 'change-item-state', itemKey: equipment.key, state: 'equipped' }],
      costlySuccessEffects: [], failureEffects: [], successText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_081f0f6d512f875dbbf03a24", `你装备了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(equipment.title)}`),
      costlySuccessText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_7d5f66801dfa233d3abc76bf", `你勉强装备了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(equipment.title)}`), failureText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_3d92f0d8024c63fc4738999f", `你暂时无法装备${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(equipment.title)}`),
      unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_219776106cbb4fb02d0c387f", '装备不在背包中或槽位已被占用。'), repeatable: true, narrativeChoiceKey: null, interaction: null,
    }, firstSceneForLocation.get(entryLocationKey))
    registerAction({
      key: `action.unequip.${equipment.key}`, kind: 'use', label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_569ec9dbe97bdd8a55f138b2", `卸下：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(equipment.title)}`),
      description: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_078a32742f5553cf105222cd", `把${sfCompilerP0}从装备槽收回背包。`, {p0:sfCompilerP0}))(`${(equipment.title)}`), locationKey: entryLocationKey, targetKey: equipment.key,
      requirements: [{ itemKey: equipment.key, itemQuantity: 1, itemState: 'equipped' }], rule: { kind: 'automatic' },
      successEffects: [{ op: 'change-item-state', itemKey: equipment.key, state: 'carried' }],
      costlySuccessEffects: [], failureEffects: [], successText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_490163a971140302497f42f9", `你卸下了${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(equipment.title)}`),
      costlySuccessText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_608f8c2e53b66dd26f86f342", `你花了一些时间卸下${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(equipment.title)}`), failureText: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_52b3cee172400d5bd82a8f71", `你暂时无法卸下${sfCompilerP0}。`, {p0:sfCompilerP0}))(`${(equipment.title)}`),
      unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_67d8f5b22e234919b44b68d2", '装备不在背包中。'), repeatable: true, narrativeChoiceKey: null, interaction: null,
    }, firstSceneForLocation.get(entryLocationKey))
  })

  const interactionScene = input.interaction.sceneTemplates[0]
  const interactionRule = interactionScene?.relationshipRules[0]
  const interactionProfile = input.interaction.profiles.find(profile => profile.participantKey === interactionRule?.fromParticipantKey)
    ?? input.interaction.profiles[0]
  const authoredInteractionProfile = interactionProfile
    && !interactionProfile.characterKey.startsWith('generated:')
    && !/^产品角色\s*\d+$/u.test(interactionProfile.name.trim())
    ? interactionProfile : null
  if (interactionScene && interactionRule && authoredInteractionProfile) registerAction({
    key: 'action.talk.opening', kind: 'talk', label: ((sfCompilerP0) => sfCompilerText(input.brief.instructionLocale, "/source_36f7677e5d221fbeceacffaa", `交谈：${sfCompilerP0}`, {p0:sfCompilerP0}))(`${(authoredInteractionProfile.name)}`),
    description: sfCompilerText(input.brief.instructionLocale, "/source_3f92a619b34e38e652058b60", '在冻结角色事实和知识边界内推进关系与当前目标。'), locationKey: entryLocationKey,
    targetKey: null, requirements: [{
      narrativePath: '__storyforge.currentNarrativeNodeKey', narrativeEquals: interactionScene.openingNodeKey,
    }], rule: { kind: 'automatic' },
    successEffects: [{ op: 'change-resource', resourceKey: clock.key, delta: 3 }], costlySuccessEffects: [], failureEffects: [],
    successText: sfCompilerText(input.brief.instructionLocale, "/source_20b9faefa5a66ce8a1d29e82", '这段对话留下了可回放的关系与知识证据。'), costlySuccessText: sfCompilerText(input.brief.instructionLocale, "/source_75f9f471a1a9088fd64a0e97", '对话推进，但关系付出代价。'),
    failureText: sfCompilerText(input.brief.instructionLocale, "/source_c76702a215157437905fa70b", '对方暂时拒绝继续。'), unavailableText: sfCompilerText(input.brief.instructionLocale, "/source_03887f58014aa49fc11d338d", '当前无法开始这段对话。'), repeatable: true,
    narrativeChoiceKey: null, interaction: {
      participantKey: authoredInteractionProfile.participantKey, sceneKey: interactionScene.sceneKey, ruleKey: interactionRule.ruleKey,
    },
  })

  for (const scene of scenes) {
    scene.actionKeys = actions.filter(action => actionScene.get(action.key) === scene.key).map(action => action.key)
  }
  const endingNodes = input.narrative.nodes.filter(node => node.kind === 'ending')
  const endings: AdventureContentV2['endings'] = endingNodes.map((node, index) => ({
    key: node.key, title: node.title, narrativeNodeKey: node.key,
    requirements: [{ conditionKey: `condition.ending.${node.key}`, conditionPresent: true }], priority: 100 - index,
  }))
  const levelMaximum = abilities.find(item => item.key === 'ability.level')!.maximum
  const experienceThresholds = Array.from({ length: Math.max(2, Math.min(10, levelMaximum)) }, (_, index) => (
    index === 0 ? 0 : index * (index + 1) * 10
  ))
  const parsed = parseAdventureContent({
    schema: 'storyforge.text-adventure.content', version: 2, recipeKey: 'general-adventure.v1',
    initialLocationKey: entryLocationKey, playerKey: 'player',
    playerIdentity: {
      name: input.brief.intent.playerRole,
      description: textAdventurePublicPlayerDescriptionV1(input.brief),
    },
    capabilities: ['space', 'character', 'inventory', 'equipment', 'quests', 'time', 'storylets', 'endings'].map(key => ({
      key, version: 1, enabled: true, required: true,
    })),
    regions, areas, locations, scenes, objects, items, equipmentSlots,
    abilities, conditions, resources, quests, actions, initialInventory,
    progression: {
      levelAbilityKey: 'ability.level', experienceResourceKey: experience.key,
      skillPointResourceKey: skillPoints.key, experienceThresholds,
    },
    clock: { resourceKey: clock.key, dayLengthMinutes: 1440, startLabel: sfCompilerText(input.brief.instructionLocale, "/source_ce6df1f09ffd7098a3578dda", '冒险开始') },
    storylets, endings,
    media: { mode: contract.media.mode, fallback: 'text-only', assetKeys: [] },
  })
  if (parsed.version !== 2) fail(new SfProjectCopyText("/source_9c697b834c7709740bf2fbdb",'编译结果没有进入 AdventureContentV2'))
  return parsed
}

export function bindTextAdventureNarrativeActionsV1(input: {
  narrative: ProductRuntimePackageV1['narrative']
  adventure: AdventureContentV2
}): ProductRuntimePackageV1['narrative'] {
  const actionByChoice = new Map(input.adventure.actions.flatMap(action => (
    action.narrativeChoiceKey ? [[action.narrativeChoiceKey, action.key] as const] : []
  )))
  return {
    ...structuredClone(input.narrative),
    choices: input.narrative.choices.map(choice => {
      const actionKey = actionByChoice.get(choice.choiceKey)
      if (!actionKey) return structuredClone(choice)
      return { ...structuredClone(choice), tags: [
        ...choice.tags.filter(tag => !tag.startsWith('adventure-action:')),
        `adventure-action:${actionKey}`,
      ] }
    }),
  }
}
