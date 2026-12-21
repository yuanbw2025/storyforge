import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfProductionInstructionText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { captureTextOpenWorldTaskExecutionInputV1, assertTextOpenWorldBuildNewWorkV1 } from './source-admission'
import type { ChatResult } from '../ai/client'
import { estimateTokens } from '../ai/context-budget'
import { db } from '../db/schema'
import { readAcceptedBuildArtifacts } from '../product-production/artifact-store'
import { runConfiguredProductionTextV1, type ProviderBindingReceiptV1 } from '../product-production/capabilities'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from '../product-production/hash'
import { parseProductionModelJsonObjectV1 } from '../product-production/production-executor'
import type { ProductProductionTaskExecutionResultV1, ProductProductionTaskExecutorV1 } from '../product-production/scheduler'
import type { AssembleContextInput } from '../registry/types'
import {
  TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1,
  type ProductBuildArtifactRecordV1,
  type TextOpenWorldActionBindingsV1,
  type TextOpenWorldChoiceContractsV1,
  type TextOpenWorldContentBudgetV1,
  type TextOpenWorldCraftingEconomyCatalogV1,
  type TextOpenWorldDeterministicPreflightV1,
  type TextOpenWorldDirectorDecksV1,
  type TextOpenWorldEnemyEncounterCatalogV1,
  type TextOpenWorldExperienceContractV1,
  type TextOpenWorldGameBriefV1,
  type TextOpenWorldGameplayRulesetSkeletonV1,
  type TextOpenWorldItemRewardCatalogV1,
  type TextOpenWorldMapInteractionCatalogV1,
  type TextOpenWorldMediaRequirementsV1,
  type TextOpenWorldMediaSlotKindV1,
  type TextOpenWorldNpcRuntimeCatalogV1,
  type TextOpenWorldPlayerBuildV1,
  type TextOpenWorldPresentationProfileV1,
  type TextOpenWorldProductionArtifactKindV1,
  type TextOpenWorldProgressionCatalogsV1,
  type TextOpenWorldQuestDesignDocumentsV1,
  type TextOpenWorldRegionNarrativePacksV1,
  type TextOpenWorldRuntimeModuleKeyV1,
  type TextOpenWorldSceneScriptsV1,
  type TextOpenWorldSystemConfigsV1,
  type WorkspaceScope,
} from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { validateTextOpenWorldKnowledgeProductionClosureV1 } from './knowledge-production'
import { TEXT_OPEN_WORLD_REQUIRED_KEY_PORTRAIT_COUNT_V1 } from './product-config'

const SKILL_ID = 'text-open-world.production.system-finalize.v1'
const P10_INPUT_SPECS = [
  ['text-open-world.game-brief', 'storyforge.text-open-world-game-brief', 'gameBriefHash'],
  ['text-open-world.experience-contract', 'storyforge.text-open-world-experience-contract', 'experienceContractHash'],
  ['text-open-world.gameplay-ruleset-skeleton', 'storyforge.text-open-world-gameplay-ruleset-skeleton', 'gameplayRulesetHash'],
  ['text-open-world.presentation-profile', 'storyforge.text-open-world-presentation-profile', 'presentationProfileHash'],
  ['text-open-world.player-build', 'storyforge.text-open-world-player-build', 'playerBuildHash'],
  ['text-open-world.region-narrative-packs', 'storyforge.text-open-world-region-narrative-packs', 'regionNarrativePacksHash'],
  ['text-open-world.progression-catalogs', 'storyforge.text-open-world-progression-catalogs', 'progressionCatalogsHash'],
  ['text-open-world.enemy-encounter-catalog', 'storyforge.text-open-world-enemy-encounter-catalog', 'enemyEncounterCatalogHash'],
  ['text-open-world.item-reward-catalog', 'storyforge.text-open-world-item-reward-catalog', 'itemRewardCatalogHash'],
  ['text-open-world.crafting-economy-catalog', 'storyforge.text-open-world-crafting-economy-catalog', 'craftingEconomyCatalogHash'],
  ['text-open-world.npc-runtime-catalog', 'storyforge.text-open-world-npc-runtime-catalog', 'npcRuntimeCatalogHash'],
  ['text-open-world.map-interaction-catalog', 'storyforge.text-open-world-map-interaction-catalog', 'mapInteractionCatalogHash'],
  ['text-open-world.quest-design-documents', 'storyforge.text-open-world-quest-design-documents', 'questDesignDocumentsHash'],
  ['text-open-world.director-decks', 'storyforge.text-open-world-director-decks', 'directorDecksHash'],
  ['text-open-world.scene-scripts', 'storyforge.text-open-world-scene-scripts', 'sceneScriptsHash'],
  ['text-open-world.choice-contracts', 'storyforge.text-open-world-choice-contracts', 'choiceContractsHash'],
  ['text-open-world.action-bindings', 'storyforge.text-open-world-action-bindings', 'actionBindingsHash'],
] as const satisfies ReadonlyArray<readonly [TextOpenWorldProductionArtifactKindV1, string, string]>

type P10Artifacts = {
  gameBrief: TextOpenWorldGameBriefV1
  experienceContract: TextOpenWorldExperienceContractV1
  gameplayRuleset: TextOpenWorldGameplayRulesetSkeletonV1
  presentationProfile: TextOpenWorldPresentationProfileV1
  playerBuild: TextOpenWorldPlayerBuildV1
  regionPacks: TextOpenWorldRegionNarrativePacksV1
  progression: TextOpenWorldProgressionCatalogsV1
  encounters: TextOpenWorldEnemyEncounterCatalogV1
  items: TextOpenWorldItemRewardCatalogV1
  craftingEconomy: TextOpenWorldCraftingEconomyCatalogV1
  npcs: TextOpenWorldNpcRuntimeCatalogV1
  map: TextOpenWorldMapInteractionCatalogV1
  quests: TextOpenWorldQuestDesignDocumentsV1
  director: TextOpenWorldDirectorDecksV1
  scenes: TextOpenWorldSceneScriptsV1
  choices: TextOpenWorldChoiceContractsV1
  bindings: TextOpenWorldActionBindingsV1
}

export interface TextOpenWorldMediaSlotDemandV1 {
  slotNumber: number
  key: string
  kind: TextOpenWorldMediaSlotKindV1
  subjectKind: TextOpenWorldMediaRequirementsV1['slots'][number]['subjectKind']
  subjectKey: string
  title: string
  required: boolean
  productionMode: TextOpenWorldMediaRequirementsV1['slots'][number]['productionMode']
  fallback: TextOpenWorldMediaRequirementsV1['slots'][number]['fallback']
  sourceArtifactKey: TextOpenWorldProductionArtifactKindV1
  sourceEntityKey: string
  consumerKeys: string[]
  semanticContext: string
}

type TextOpenWorldMediaSlotDemandWithoutNumberV1 = Omit<TextOpenWorldMediaSlotDemandV1, 'slotNumber'>

/**
 * The production Plan reserves one provider output per requested Brief audio
 * item before P10 runs. P10 must therefore derive exactly the same number of
 * semantic slots; a generic "music + ambience" pair would make every
 * music-sfx/full Build fail after the expensive narrative pipeline completed.
 */
export function deriveTextOpenWorldAudioSlotDemandsV1(input: {
  productInstanceKey: string
  media: TextOpenWorldGameBriefV1['media']
  audioLevel: TextOpenWorldPresentationProfileV1['mediaPolicy']['audioLevel']
  presentationProfileHash: string
  toneGuide: string[]
  scenes: Array<Pick<TextOpenWorldSceneScriptsV1['scenes'][number], 'key' | 'title' | 'purpose' | 'openingText'>>
  actors: Array<Pick<TextOpenWorldNpcRuntimeCatalogV1['actors'][number], 'key' | 'name' | 'portrayal'>>
}): TextOpenWorldMediaSlotDemandWithoutNumberV1[] {
  const requestedAudioCount = input.media.musicTrackCount + input.media.sfxCount + input.media.voiceLineCount
  if ((input.audioLevel === 'none') !== (requestedAudioCount === 0)) {
    fail(new SfProjectCopyText("/source_651d770567bf6800d4c6dc38",'PresentationProfile与GameBrief音频档位不一致'))
  }
  const demands: TextOpenWorldMediaSlotDemandWithoutNumberV1[] = []
  for (let index = 0; index < input.media.musicTrackCount; index += 1) {
    demands.push({
      key: `media.audio.music.${String(index + 1).padStart(3, '0')}`,
      kind: 'music', subjectKind: 'world', subjectKey: input.productInstanceKey,
      title: input.media.musicTrackCount === 1 ? '世界主题音乐' : `世界主题音乐 ${index + 1}`,
      required: false, productionMode: 'optional-generate-or-import', fallback: 'silent',
      sourceArtifactKey: 'text-open-world.presentation-profile', sourceEntityKey: input.presentationProfileHash,
      consumerKeys: ['play.scene'], semanticContext: input.toneGuide.join('；'),
    })
  }
  for (let index = 0; index < input.media.sfxCount; index += 1) {
    const scene = input.scenes[index % input.scenes.length] ?? fail(new SfProjectCopyText("/source_517efd2051ae911caeb439d6",'音效需求缺少可绑定Scene'))
    demands.push({
      key: `media.audio.sfx.${String(index + 1).padStart(3, '0')}`,
      kind: 'sound-effect', subjectKind: 'scene', subjectKey: scene.key,
      title: `${scene.title}音效 ${index + 1}`,
      required: false, productionMode: 'optional-generate-or-import', fallback: 'silent',
      sourceArtifactKey: 'text-open-world.scene-scripts', sourceEntityKey: scene.key,
      consumerKeys: ['play.scene'], semanticContext: `${scene.purpose}；${scene.openingText}`,
    })
  }
  for (let index = 0; index < input.media.voiceLineCount; index += 1) {
    const actor = input.actors[index % input.actors.length] ?? fail(new SfProjectCopyText("/source_f50214c0496462d10df7eadb",'语音需求缺少可绑定Actor'))
    demands.push({
      key: `media.audio.voice.${String(index + 1).padStart(3, '0')}`,
      kind: 'voice', subjectKind: 'actor', subjectKey: actor.key,
      title: `${actor.name}语音 ${index + 1}`,
      required: false, productionMode: 'optional-generate-or-import', fallback: 'silent',
      sourceArtifactKey: 'text-open-world.npc-runtime-catalog', sourceEntityKey: actor.key,
      consumerKeys: ['play.scene'], semanticContext: `${actor.name}；${actor.portrayal}`,
    })
  }
  return demands
}

export interface TextOpenWorldSystemFinalizeInputContextV1 {
  schema: 'storyforge.text-open-world-system-finalize-input'
  version: 1
  productInstanceKey: string
  artifactHashes: Array<{ artifactKey: TextOpenWorldProductionArtifactKindV1; contentHash: string; payloadHash: string }>
  gameBrief: Pick<TextOpenWorldGameBriefV1,
    'gameBriefHash' | 'qualityProfile' | 'scale' | 'media' | 'effectiveProductionBudget' | 'completion'>
  experience: Pick<TextOpenWorldExperienceContractV1, 'experienceContractHash' | 'title' | 'toneGuide' | 'coreLoop' | 'freedom' | 'narrative' | 'worldEvolution'>
  gameplayRuleset: Pick<TextOpenWorldGameplayRulesetSkeletonV1, 'gameplayRulesetHash' | 'progression' | 'combat' | 'inventory' | 'crafting' | 'economy'>
  presentationProfile: TextOpenWorldPresentationProfileV1
  player: Pick<TextOpenWorldPlayerBuildV1, 'playerBuildHash' | 'identity' | 'buildCandidate' | 'catalogBinding'>
  regionPacks: Array<{ regionKey: string; title: string; ordinaryQuestSeedCount: number; templateSeedCount: number; randomEventSeedCount: number }>
  regions: Array<{ key: string; title: string; description: string }>
  actors: Array<{ key: string; name: string; portrayal: string; regionKey: string }>
  /**
   * Missing from the pre-G4-05 durable P10 context contract; omission means
   * Action v15. Versions 17+ also select Progression v2 and Combat v4;
   * v18 adds the protected-story reveal graph.
   */
  questLifecycleActionVersion?: 15 | 16 | 17 | 18 | 19 | 20 | 21
  /** Missing from historical P10 contexts, whose Knowledge sources stay byte-stable. */
  knowledgeProgressContract?: 'governed-v1'
  quests: Array<Pick<TextOpenWorldQuestDesignDocumentsV1['quests'][number], 'key' | 'type' | 'title' | 'regionKeys' | 'estimatedMinutes' | 'lifecyclePolicy' | 'timePolicy'>>
  director: {
    templates: Array<Pick<TextOpenWorldDirectorDecksV1['templates'][number], 'key' | 'questKey' | 'regionKeys' | 'variantTextRequirementKeys'>>
    randomEvents: Array<Pick<TextOpenWorldDirectorDecksV1['randomEvents'][number],
      'key' | 'title' | 'kind' | 'regionKeys' | 'locationKeys' | 'rumorKey'>>
  }
  scenes: Array<Pick<TextOpenWorldSceneScriptsV1['scenes'][number], 'key' | 'title' | 'purpose' | 'regionKey' | 'locationKey' | 'sourceKind'>>
  mediaSlotDemands: TextOpenWorldMediaSlotDemandV1[]
  contextSelectionHash: string
}

export interface TextOpenWorldSystemFinalizeArtifactsV1 {
  systemConfigs: TextOpenWorldSystemConfigsV1
  mediaRequirements: TextOpenWorldMediaRequirementsV1
  contentBudget: TextOpenWorldContentBudgetV1
}

export interface TextOpenWorldSystemFinalizeModelExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
}

export type TextOpenWorldSystemFinalizeModelRunnerV1 = (input: {
  instructionLocale?: LangCode
  projectId: number
  requirementKey: string
  expectedCapabilityHash: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<TextOpenWorldSystemFinalizeModelExecutionV1>

interface SystemFinalizeDraftV1 {
  mediaSlots: Array<{ slotNumber: number; creativeBrief: string }>
}

const LEGACY_MODULE_SOURCES: Record<TextOpenWorldRuntimeModuleKeyV1, TextOpenWorldProductionArtifactKindV1[]> = {
  narrative: ['text-open-world.quest-design-documents', 'text-open-world.scene-scripts', 'text-open-world.choice-contracts'],
  world: ['text-open-world.map-interaction-catalog'],
  actors: ['text-open-world.player-build', 'text-open-world.npc-runtime-catalog'],
  quests: ['text-open-world.quest-design-documents'],
  actions: ['text-open-world.quest-design-documents', 'text-open-world.action-bindings'],
  progression: ['text-open-world.progression-catalogs'],
  combat: ['text-open-world.progression-catalogs', 'text-open-world.enemy-encounter-catalog', 'text-open-world.quest-design-documents'],
  items: ['text-open-world.item-reward-catalog', 'text-open-world.quest-design-documents'],
  crafting: ['text-open-world.crafting-economy-catalog', 'text-open-world.quest-design-documents'],
  economy: ['text-open-world.crafting-economy-catalog', 'text-open-world.quest-design-documents'],
  relationships: ['text-open-world.npc-runtime-catalog', 'text-open-world.quest-design-documents'],
  'time-weather': ['text-open-world.gameplay-ruleset-skeleton', 'text-open-world.map-interaction-catalog', 'text-open-world.director-decks'],
  director: ['text-open-world.director-decks'],
  knowledge: ['text-open-world.scene-scripts', 'text-open-world.director-decks'],
  presentation: ['text-open-world.presentation-profile', 'text-open-world.scene-scripts', 'text-open-world.action-bindings'],
}

function moduleSources(
  context: TextOpenWorldSystemFinalizeInputContextV1,
  moduleKey: TextOpenWorldRuntimeModuleKeyV1,
): TextOpenWorldProductionArtifactKindV1[] {
  return moduleKey === 'knowledge' && context.knowledgeProgressContract === 'governed-v1'
    ? [
        'text-open-world.quest-design-documents',
        'text-open-world.director-decks',
        'text-open-world.scene-scripts',
      ]
    : LEGACY_MODULE_SOURCES[moduleKey]
}

const MODULE_SCHEMA_VERSIONS: Record<TextOpenWorldRuntimeModuleKeyV1, number> = {
  narrative: 2, world: 3, actors: 3, quests: 2, actions: 16, progression: 1,
  combat: 3, items: 1, crafting: 2, economy: 2, relationships: 3,
  'time-weather': 2, director: 2, knowledge: 1, presentation: 3,
}

const UI_MODULES: Record<string, TextOpenWorldRuntimeModuleKeyV1[]> = {
  'creation.overview': ['presentation'],
  'play.scene': ['narrative', 'knowledge', 'presentation'],
  'play.system-actions': ['actions', 'presentation'],
  'play.fixed-choices': ['narrative', 'actions', 'presentation'],
  'play.natural-language': ['actions', 'presentation'],
  'overlay.map': ['world', 'time-weather', 'presentation'],
  'overlay.quest-log': ['quests', 'narrative'],
  'overlay.character': ['actors', 'progression'],
  'overlay.skills': ['progression', 'actions'],
  'overlay.inventory': ['items', 'economy'],
  'overlay.equipment': ['items', 'actors'],
  'overlay.crafting': ['crafting', 'items', 'actions'],
  'overlay.shop': ['economy', 'relationships', 'actions'],
  'overlay.combat': ['combat', 'progression', 'items', 'actions'],
  'overlay.relationships': ['relationships', 'actors'],
  'overlay.world-status': ['time-weather', 'director', 'knowledge'],
  'system.save-branches': ['presentation'],
  'system.settings-help': ['presentation'],
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_8b370896bf0f3af991f70e45", `[text-open-world-system-finalize] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort(); const expected = [...keys].sort()
  if (actual.length !== expected.length || expected.some((key, index) => actual[index] !== key)) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_6fd80426339873303a06df72",`${sfDetailP02}字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP03}必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim().normalize('NFC')
  if (!normalized || normalized.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_403a0f05f6331beee3ce5a19",`${sfDetailP04}为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_89ab202cea8ea15628272e0b",`${sfDetailP05}整数无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}
function same(left: unknown, right: unknown): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}
async function assertOwnHash(value: Record<string, unknown>, hashKey: string, label: string | SfProjectCopyFragment): Promise<void> {
  const actual = value[hashKey]
  if (!isSha256Hash(actual)) fail(((sfDetailP06,sfDetailP12)=>new SfProjectCopyText("/source_9f36e7d6513fd3816d92804e",`${sfDetailP06}.${sfDetailP12}无效`,{p0:sfDetailP06,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(hashKey)))
  const body = { ...value }; delete body[hashKey]
  if (await hashProductProductionValueV2(body) !== actual) fail(((sfDetailP07)=>new SfProjectCopyText("/source_6cbe8749aa848d84a16b0941",`${sfDetailP07}内容Hash不匹配`,{p0:sfDetailP07}))(sfCopyParameter(label)))
}

async function readP10Artifacts(scope: WorkspaceScope, buildId: number): Promise<{ artifacts: P10Artifacts; rows: ProductBuildArtifactRecordV1[] }> {
  const accepted = await readAcceptedBuildArtifacts({ scope, buildId })
  const rows = P10_INPUT_SPECS.map(([key]) => accepted.find(row => row.artifactKey === key) ?? fail(((sfDetailP08)=>new SfProjectCopyText("/source_b5d3459f9057091891a70cff",`缺少${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(key))))
  const payload = new Map<string, unknown>()
  for (const [key, schema, hashKey] of P10_INPUT_SPECS) {
    const row = rows.find(item => item.artifactKey === key)!
    const value = record(JSON.parse(row.payloadJson), key)
    if (value.schema !== schema || value.version !== 1) fail(((sfDetailP09)=>new SfProjectCopyText("/source_9adedbaec1d565a1706acb3d",`${sfDetailP09}身份无效`,{p0:sfDetailP09}))(sfCopyParameter(key)))
    if (row.contentHash !== await hashProductProductionValueV2(value)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_17574b9dc173a8a7868d770c",`${sfDetailP010}记录Hash不匹配`,{p0:sfDetailP010}))(sfCopyParameter(key)))
    await assertOwnHash(value, hashKey, key)
    payload.set(key, value)
  }
  const artifacts: P10Artifacts = {
    gameBrief: payload.get('text-open-world.game-brief') as TextOpenWorldGameBriefV1,
    experienceContract: payload.get('text-open-world.experience-contract') as TextOpenWorldExperienceContractV1,
    gameplayRuleset: payload.get('text-open-world.gameplay-ruleset-skeleton') as TextOpenWorldGameplayRulesetSkeletonV1,
    presentationProfile: payload.get('text-open-world.presentation-profile') as TextOpenWorldPresentationProfileV1,
    playerBuild: payload.get('text-open-world.player-build') as TextOpenWorldPlayerBuildV1,
    regionPacks: payload.get('text-open-world.region-narrative-packs') as TextOpenWorldRegionNarrativePacksV1,
    progression: payload.get('text-open-world.progression-catalogs') as TextOpenWorldProgressionCatalogsV1,
    encounters: payload.get('text-open-world.enemy-encounter-catalog') as TextOpenWorldEnemyEncounterCatalogV1,
    items: payload.get('text-open-world.item-reward-catalog') as TextOpenWorldItemRewardCatalogV1,
    craftingEconomy: payload.get('text-open-world.crafting-economy-catalog') as TextOpenWorldCraftingEconomyCatalogV1,
    npcs: payload.get('text-open-world.npc-runtime-catalog') as TextOpenWorldNpcRuntimeCatalogV1,
    map: payload.get('text-open-world.map-interaction-catalog') as TextOpenWorldMapInteractionCatalogV1,
    quests: payload.get('text-open-world.quest-design-documents') as TextOpenWorldQuestDesignDocumentsV1,
    director: payload.get('text-open-world.director-decks') as TextOpenWorldDirectorDecksV1,
    scenes: payload.get('text-open-world.scene-scripts') as TextOpenWorldSceneScriptsV1,
    choices: payload.get('text-open-world.choice-contracts') as TextOpenWorldChoiceContractsV1,
    bindings: payload.get('text-open-world.action-bindings') as TextOpenWorldActionBindingsV1,
  }
  const productKeys = Object.values(artifacts).map(item => item.productInstanceKey)
  if (new Set(productKeys).size !== 1) fail(new SfProjectCopyText("/source_2b1215b084dd57a16f81f700",'P10输入跨产品实例'))
  const chain = artifacts
  if (chain.experienceContract.gameBriefHash !== chain.gameBrief.gameBriefHash
    || chain.gameplayRuleset.gameBriefHash !== chain.gameBrief.gameBriefHash
    || chain.gameplayRuleset.experienceContractHash !== chain.experienceContract.experienceContractHash
    || chain.presentationProfile.gameBriefHash !== chain.gameBrief.gameBriefHash
    || chain.presentationProfile.experienceContractHash !== chain.experienceContract.experienceContractHash
    || chain.playerBuild.gameplayRulesetHash !== chain.gameplayRuleset.gameplayRulesetHash
    || chain.regionPacks.experienceContractHash !== chain.experienceContract.experienceContractHash
    || chain.quests.progressionCatalogsHash !== chain.progression.progressionCatalogsHash
    || chain.quests.enemyEncounterCatalogHash !== chain.encounters.enemyEncounterCatalogHash
    || chain.quests.itemRewardCatalogHash !== chain.items.itemRewardCatalogHash
    || chain.quests.craftingEconomyCatalogHash !== chain.craftingEconomy.craftingEconomyCatalogHash
    || chain.quests.npcRuntimeCatalogHash !== chain.npcs.npcRuntimeCatalogHash
    || chain.quests.mapInteractionCatalogHash !== chain.map.mapInteractionCatalogHash
    || chain.director.questDesignDocumentsHash !== chain.quests.questDesignDocumentsHash
    || chain.scenes.questDesignDocumentsHash !== chain.quests.questDesignDocumentsHash
    || chain.scenes.directorDecksHash !== chain.director.directorDecksHash
    || chain.choices.sceneScriptsHash !== chain.scenes.sceneScriptsHash
    || chain.bindings.choiceContractsHash !== chain.choices.choiceContractsHash
    || chain.bindings.sceneScriptsHash !== chain.scenes.sceneScriptsHash) fail(new SfProjectCopyText("/source_4cff61e267bc77dca9b04883",'P10输入Hash链不闭合'))
  return { artifacts, rows }
}

function mediaDemands(artifacts: P10Artifacts): TextOpenWorldMediaSlotDemandV1[] {
  const demands: TextOpenWorldMediaSlotDemandWithoutNumberV1[] = []
  demands.push({
    key: 'media.map.world.svg', kind: 'procedural-map', subjectKind: 'world', subjectKey: artifacts.gameBrief.productInstanceKey,
    title: '完整世界地图', required: true, productionMode: 'procedural-code', fallback: 'procedural-svg',
    sourceArtifactKey: 'text-open-world.map-interaction-catalog', sourceEntityKey: artifacts.map.mapInteractionCatalogHash,
    consumerKeys: ['overlay.map'], semanticContext: artifacts.map.regions.map(region => `${region.title}:${region.theme}`).join('；'),
  })
  const actorPriority = (actor: TextOpenWorldNpcRuntimeCatalogV1['actors'][number]): number => (
    actor.tier === 'mainline' ? 0
      : actor.tier === 'significant' ? 1
        : actor.tier === 'resident' ? 2 : 3
  )
  const keyPortraitActors = [...artifacts.npcs.actors]
    .sort((left, right) => actorPriority(left) - actorPriority(right) || left.order - right.order)
    .slice(0, TEXT_OPEN_WORLD_REQUIRED_KEY_PORTRAIT_COUNT_V1)
  for (const actor of keyPortraitActors) {
    demands.push({
      key: `media.portrait.${actor.key}`, kind: 'character-portrait', subjectKind: 'actor', subjectKey: actor.key,
      title: `${actor.name}头像`, required: true, productionMode: 'generate-or-import', fallback: 'text-description',
      sourceArtifactKey: 'text-open-world.npc-runtime-catalog', sourceEntityKey: actor.key,
      consumerKeys: ['play.scene', 'overlay.relationships'], semanticContext: `${actor.name}；${actor.portrayal}；${actor.biography}`,
    })
  }
  for (const location of artifacts.map.locations) {
    const region = artifacts.map.regions.find(candidate => candidate.key === location.regionKey)
      ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_78ff3bb0e88b1e7d1d1d5bc4",`地点缺少所属地区:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(location.key)))
    demands.push({
      key: `media.background.${location.key}`, kind: 'scene-background', subjectKind: 'location', subjectKey: location.key,
      title: `${location.title}场景背景`, required: true, productionMode: 'generate-or-import', fallback: 'text-description',
      sourceArtifactKey: 'text-open-world.map-interaction-catalog', sourceEntityKey: location.key,
      consumerKeys: ['play.scene', 'overlay.map'],
      semanticContext: `${region.title}；${region.theme}；${location.title}；${location.description}；${location.purpose}`,
    })
  }
  demands.push({
    key: 'media.ui.skin.default', kind: 'ui-skin', subjectKind: 'ui', subjectKey: 'ui.default', title: '默认界面皮肤',
    required: false, productionMode: 'optional-generate-or-import', fallback: 'generated-placeholder',
    sourceArtifactKey: 'text-open-world.presentation-profile', sourceEntityKey: artifacts.presentationProfile.presentationProfileHash,
    consumerKeys: artifacts.presentationProfile.consumerSlots.map(slot => slot.key), semanticContext: artifacts.presentationProfile.theme.designIntent,
  })
  // The Creator plan reserves the maximum named-location count before P4 is
  // allowed to choose an exact count. When the accepted map uses fewer nodes,
  // consume the remaining authorized outputs as optional reusable atmosphere
  // variants instead of inventing extra locations or ordinary "key" actors.
  const targetVisualCount = artifacts.gameBrief.media.imageCount
  const currentVisualCount = demands.filter(slot => [
    'character-portrait', 'scene-background',
  ].includes(slot.kind)).length
  if (currentVisualCount < targetVisualCount) {
    if (artifacts.map.locations.length === 0) fail(new SfProjectCopyText("/source_05602b3574175e51dbd902f3",'缺少可承接媒资余量的命名地点'))
    for (let index = currentVisualCount; index < targetVisualCount; index += 1) {
      const location = artifacts.map.locations[(index - currentVisualCount) % artifacts.map.locations.length]!
      const region = artifacts.map.regions.find(candidate => candidate.key === location.regionKey)
        ?? fail(((sfDetailP012)=>new SfProjectCopyText("/source_78ff3bb0e88b1e7d1d1d5bc4",`地点缺少所属地区:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(location.key)))
      const variantNumber = Math.floor((index - currentVisualCount) / artifacts.map.locations.length) + 2
      demands.push({
        key: `media.background.${location.key}.variant.${String(variantNumber).padStart(3, '0')}`,
        kind: 'scene-background', subjectKind: 'location', subjectKey: location.key,
        title: `${location.title}环境变体${variantNumber}`, required: false,
        productionMode: 'optional-generate-or-import', fallback: 'text-description',
        sourceArtifactKey: 'text-open-world.map-interaction-catalog', sourceEntityKey: location.key,
        consumerKeys: ['play.scene'],
        semanticContext: `${region.title}；${region.theme}；${location.title}；在不改变地点事实的前提下表现不同时间或天气氛围。`,
      })
    }
  }
  demands.push(...deriveTextOpenWorldAudioSlotDemandsV1({
    productInstanceKey: artifacts.gameBrief.productInstanceKey,
    media: artifacts.gameBrief.media,
    audioLevel: artifacts.presentationProfile.mediaPolicy.audioLevel,
    presentationProfileHash: artifacts.presentationProfile.presentationProfileHash,
    toneGuide: artifacts.experienceContract.toneGuide,
    scenes: artifacts.scenes.scenes,
    actors: artifacts.npcs.actors,
  }))
  const requiredPortraits = demands.filter(slot => slot.kind === 'character-portrait' && slot.required)
  const requiredBackgrounds = demands.filter(slot => slot.kind === 'scene-background' && slot.required)
  const optionalContentVisuals = demands.filter(slot => (
    ['character-portrait', 'scene-background'].includes(slot.kind) && !slot.required
  ))
  const optionalUiVisuals = demands.filter(slot => slot.kind === 'ui-skin' && !slot.required)
  // `imageCount` is the exact provider-output count already frozen into the
  // Plan. P10 may describe every runtime slot, but only this deterministic
  // subset is eligible for generation; every other slot is explicitly
  // fallback-only instead of pretending that it has a scheduled provider job.
  const visualPriority = [
    ...requiredPortraits, ...requiredBackgrounds, ...optionalContentVisuals, ...optionalUiVisuals,
  ]
  if (visualPriority.length < artifacts.gameBrief.media.imageCount) {
    fail(((sfDetailP013,sfDetailP13)=>new SfProjectCopyText("/source_f49acd3fc10c48f54be34911",`冻结图片数超过可生产视觉槽:${sfDetailP013}/${sfDetailP13}`,{p0:sfDetailP013,p1:sfDetailP13}))(sfCopyParameter(artifacts.gameBrief.media.imageCount),sfCopyParameter(visualPriority.length)))
  }
  const generatedVisualKeys = new Set(
    visualPriority.slice(0, artifacts.gameBrief.media.imageCount).map(slot => slot.key),
  )
  return demands.map((demand, index) => ({
    slotNumber: index + 1,
    ...demand,
    productionMode: ['character-portrait', 'scene-background', 'ui-skin'].includes(demand.kind)
      ? generatedVisualKeys.has(demand.key)
        ? demand.required ? 'generate-or-import' as const : 'optional-generate-or-import' as const
        : 'fallback-only' as const
      : demand.productionMode,
  }))
}

async function buildContext(scope: WorkspaceScope, buildId: number): Promise<TextOpenWorldSystemFinalizeInputContextV1> {
  const { artifacts, rows } = await readP10Artifacts(scope, buildId)
  const body = {
    schema: 'storyforge.text-open-world-system-finalize-input' as const, version: 1 as const,
    productInstanceKey: artifacts.gameBrief.productInstanceKey,
    artifactHashes: P10_INPUT_SPECS.map(([artifactKey, , hashKey]) => {
      const row = rows.find(item => item.artifactKey === artifactKey)!
      const payload = JSON.parse(row.payloadJson) as Record<string, unknown>
      return { artifactKey, contentHash: row.contentHash, payloadHash: payload[hashKey] as string }
    }),
    gameBrief: {
      gameBriefHash: artifacts.gameBrief.gameBriefHash, qualityProfile: artifacts.gameBrief.qualityProfile,
      scale: artifacts.gameBrief.scale, media: artifacts.gameBrief.media,
      effectiveProductionBudget: artifacts.gameBrief.effectiveProductionBudget,
      completion: artifacts.gameBrief.completion,
    },
    experience: {
      experienceContractHash: artifacts.experienceContract.experienceContractHash,
      title: artifacts.experienceContract.title, toneGuide: artifacts.experienceContract.toneGuide,
      coreLoop: artifacts.experienceContract.coreLoop, freedom: artifacts.experienceContract.freedom,
      narrative: artifacts.experienceContract.narrative, worldEvolution: artifacts.experienceContract.worldEvolution,
    },
    gameplayRuleset: {
      gameplayRulesetHash: artifacts.gameplayRuleset.gameplayRulesetHash,
      progression: artifacts.gameplayRuleset.progression, combat: artifacts.gameplayRuleset.combat,
      inventory: artifacts.gameplayRuleset.inventory,
      crafting: artifacts.gameplayRuleset.crafting, economy: artifacts.gameplayRuleset.economy,
    },
    presentationProfile: artifacts.presentationProfile,
    player: {
      playerBuildHash: artifacts.playerBuild.playerBuildHash, identity: artifacts.playerBuild.identity,
      buildCandidate: artifacts.playerBuild.buildCandidate, catalogBinding: artifacts.playerBuild.catalogBinding,
    },
    regionPacks: artifacts.regionPacks.packs.map(pack => ({
      regionKey: pack.regionKey, title: pack.identity.title, ordinaryQuestSeedCount: pack.ordinaryQuestSeeds.length,
      templateSeedCount: pack.taskTemplateSeeds.length, randomEventSeedCount: pack.randomEventSeeds.length,
    })),
    regions: artifacts.map.regions.map(region => ({ key: region.key, title: region.title, description: region.description })),
    actors: artifacts.npcs.actors.map(actor => ({ key: actor.key, name: actor.name, portrayal: actor.portrayal, regionKey: actor.regionKey })),
    ...(artifacts.quests.mainlineRecognitionContract === 'mainline-faction-recognition-v1'
      ? { questLifecycleActionVersion: 21 as const }
      : artifacts.quests.governance.actionPathEvidenceReady === true
      ? { questLifecycleActionVersion: 20 as const }
      : artifacts.quests.governance.fixedObjectiveFulfillmentReady === true
      ? { questLifecycleActionVersion: 19 as const }
      : artifacts.quests.governance.protectedStoryRevealActionsReady === true
      ? { questLifecycleActionVersion: 18 as const }
      : artifacts.quests.governance.structuredCombatMechanicsReady === true
      ? { questLifecycleActionVersion: 17 as const }
      : artifacts.quests.governance.allAbandonableQuestStagesCovered === true
      && artifacts.quests.governance.restartActionsRequireOriginalOfferRoute === true
      ? { questLifecycleActionVersion: 16 as const }
      : {}),
    ...(artifacts.quests.governance.knowledgeProgressReady === true
      ? { knowledgeProgressContract: 'governed-v1' as const }
      : {}),
    quests: artifacts.quests.quests.map(quest => ({
      key: quest.key, type: quest.type, title: quest.title, regionKeys: quest.regionKeys,
      estimatedMinutes: quest.estimatedMinutes, lifecyclePolicy: quest.lifecyclePolicy, timePolicy: quest.timePolicy,
    })),
    director: {
      templates: artifacts.director.templates.map(item => ({ key: item.key, questKey: item.questKey, regionKeys: item.regionKeys, variantTextRequirementKeys: item.variantTextRequirementKeys })),
      randomEvents: artifacts.director.randomEvents.map(item => ({
        key: item.key,
        title: item.title,
        kind: item.kind,
        regionKeys: item.regionKeys,
        locationKeys: item.locationKeys,
        // Historical Director rows did not own the governed rumor key. Keep
        // their projection byte-compatible while letting fresh P10 distinguish
        // Knowledge propagation routes from authored playable events.
        ...(Object.prototype.hasOwnProperty.call(item, 'rumorKey')
          ? { rumorKey: item.rumorKey ?? null }
          : {}),
      })),
    },
    scenes: artifacts.scenes.scenes.map(scene => ({ key: scene.key, title: scene.title, purpose: scene.purpose, regionKey: scene.regionKey, locationKey: scene.locationKey, sourceKind: scene.sourceKind })),
    mediaSlotDemands: mediaDemands(artifacts),
  }
  return { ...body, contextSelectionHash: await hashProductProductionValueV2(body) }
}

export async function readTextOpenWorldSystemFinalizeInputContextV1(input: AssembleContextInput): Promise<string> {
  if (!input.scope || !input.productBuildId) fail(new SfProjectCopyText("/source_60707e883fa7512eff4cc540",'缺少scope或productBuildId'))
  const build = await db.productBuilds.get(input.productBuildId)
  if (!build || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })) fail(new SfProjectCopyText("/source_d98a0be7985fd5f25a75dcd3",'Build不存在或跨Work'))
  return canonicalProductProductionJsonV2(await buildContext(input.scope, build.id!))
}

async function parseContext(value: string): Promise<TextOpenWorldSystemFinalizeInputContextV1> {
  const row = record(parseProductionModelJsonObjectV1(value, 'text-open-world-system-finalize-input'), 'context')
  const expected = ['schema', 'version', 'productInstanceKey', 'artifactHashes', 'gameBrief', 'experience', 'gameplayRuleset', 'presentationProfile', 'player', 'regionPacks', 'regions', 'actors', 'quests', 'director', 'scenes', 'mediaSlotDemands', 'contextSelectionHash']
  if (row.questLifecycleActionVersion !== undefined) expected.push('questLifecycleActionVersion')
  if (row.knowledgeProgressContract !== undefined) expected.push('knowledgeProgressContract')
  exactKeys(row, expected, 'context')
  if (row.schema !== 'storyforge.text-open-world-system-finalize-input' || row.version !== 1 || !isSha256Hash(row.contextSelectionHash)) fail(new SfProjectCopyText("/source_7ae0abd42dc46a8c697bbe5d",'Context身份无效'))
  const body = { ...row }; delete body.contextSelectionHash
  if (await hashProductProductionValueV2(body) !== row.contextSelectionHash) fail(new SfProjectCopyText("/source_efc339741d1d8f6fbff06ee7",'Context选择Hash不匹配'))
  const context = row as unknown as TextOpenWorldSystemFinalizeInputContextV1
  if (context.questLifecycleActionVersion !== undefined
    && context.questLifecycleActionVersion !== 15
    && context.questLifecycleActionVersion !== 16
    && context.questLifecycleActionVersion !== 17
    && context.questLifecycleActionVersion !== 18
    && context.questLifecycleActionVersion !== 19 && context.questLifecycleActionVersion !== 20 && context.questLifecycleActionVersion !== 21) {
    fail(new SfProjectCopyText("/source_ed45e643eb5bd34c45cb7443",'任务生命周期Action版本无效'))
  }
  if (context.knowledgeProgressContract !== undefined
    && context.knowledgeProgressContract !== 'governed-v1') fail(new SfProjectCopyText("/source_0a620854d2cac3a9bbd337c6",'Knowledge生产合同无效'))
  if (!context.artifactHashes.every(item => isSha256Hash(item.contentHash) && isSha256Hash(item.payloadHash))
    || context.artifactHashes.length !== P10_INPUT_SPECS.length
    || !same(context.artifactHashes.map(item => item.artifactKey), P10_INPUT_SPECS.map(item => item[0]))) fail(new SfProjectCopyText("/source_ddfd5cd002340129647f9ae3",'Context Artifact Hash清单无效'))
  if (context.presentationProfile.presentationProfileHash !== context.artifactHashes.find(item => item.artifactKey === 'text-open-world.presentation-profile')?.payloadHash
    || context.gameBrief.gameBriefHash !== context.artifactHashes.find(item => item.artifactKey === 'text-open-world.game-brief')?.payloadHash
    || context.experience.experienceContractHash !== context.artifactHashes.find(item => item.artifactKey === 'text-open-world.experience-contract')?.payloadHash
    || context.gameplayRuleset.gameplayRulesetHash !== context.artifactHashes.find(item => item.artifactKey === 'text-open-world.gameplay-ruleset-skeleton')?.payloadHash) fail(new SfProjectCopyText("/source_a591745055e23232caa1d9fd",'Context关键Hash不一致'))
  return context
}

function parseDraft(value: unknown, context: TextOpenWorldSystemFinalizeInputContextV1): SystemFinalizeDraftV1 {
  const row = record(value, 'draft')
  exactKeys(row, ['schema', 'version', 'mediaSlots'], 'draft')
  if (row.schema !== 'storyforge.text-open-world-system-finalize-draft' || row.version !== 1 || !Array.isArray(row.mediaSlots)) fail(new SfProjectCopyText("/source_9ac762919437ffbbd8ad0e9f",'draft身份无效'))
  const mediaSlots = row.mediaSlots.map((item, index) => {
    const entry = record(item, `mediaSlots[${index}]`)
    exactKeys(entry, ['slotNumber', 'creativeBrief'], `mediaSlots[${index}]`)
    return {
      slotNumber: integer(entry.slotNumber, `mediaSlots[${index}].slotNumber`, 1, context.mediaSlotDemands.length),
      creativeBrief: text(entry.creativeBrief, `mediaSlots[${index}].creativeBrief`, 1_000),
    }
  })
  if (mediaSlots.length !== context.mediaSlotDemands.length || new Set(mediaSlots.map(item => item.slotNumber)).size !== mediaSlots.length) fail(new SfProjectCopyText("/source_b0316a429c4320f69c337793",'媒资需求必须逐槽完整返回'))
  return { mediaSlots: mediaSlots.sort((a, b) => a.slotNumber - b.slotNumber) }
}

function sum(values: number[]): number { return values.reduce((total, value) => total + value, 0) }

function deriveContentBudget(context: TextOpenWorldSystemFinalizeInputContextV1, createdAt: number): Promise<TextOpenWorldContentBudgetV1> {
  const quests = context.quests
  const mainlineMinutes = sum(quests.filter(quest => quest.type === 'mainline').map(quest => quest.estimatedMinutes))
  const significantMinutes = sum(quests.filter(quest => quest.type === 'significant').map(quest => quest.estimatedMinutes))
  const ordinaryFixedMinutes = sum(quests.filter(quest => quest.type === 'ordinary').map(quest => quest.estimatedMinutes))
  const templateByQuest = new Map(quests.filter(quest => quest.type === 'template').map(quest => [quest.key, quest]))
  // A template's first variant carries the complete playable structure. Extra
  // variants only add authored setup/resolution prose, so counting each as a
  // full quest would triple-count the same mechanics and inflate inventory.
  const authoredTemplateMinutes = (questMinutes: number, variantCount: number) => (
    questMinutes + Math.max(0, variantCount - 1) * Math.ceil(questMinutes * 0.2)
  )
  const templateVariantMinutes = sum(context.director.templates.map(template => {
    const quest = templateByQuest.get(template.questKey) ?? fail(((sfDetailP014)=>new SfProjectCopyText("/source_7380691460687a149911c141",`模板引用未知Quest:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(template.key)))
    return authoredTemplateMinutes(quest.estimatedMinutes, template.variantTextRequirementKeys.length)
  }))
  // Governed rumor propagation rows are delivery routes for already-authored
  // Knowledge, not an additional three-minute playable event. Counting them
  // again inflated both regional supply and the author-confirmed optional
  // inventory range. Historical decks omit `rumorKey` and retain their prior
  // authored-event interpretation.
  const authoredRandomEvents = context.director.randomEvents.filter(event => event.rumorKey == null)
  const randomEventMinutes = authoredRandomEvents.length * 3
  const totalAuthoredMinutes = mainlineMinutes + significantMinutes + ordinaryFixedMinutes + templateVariantMinutes + randomEventMinutes
  const templateSingleRun = sum(context.director.templates.map(template => templateByQuest.get(template.questKey)?.estimatedMinutes ?? 0))
  const maximumOptional = significantMinutes + ordinaryFixedMinutes + templateSingleRun + randomEventMinutes
  const typicalOptional = Math.round(significantMinutes * 0.65 + ordinaryFixedMinutes * 0.65 + templateSingleRun * 0.5 + randomEventMinutes * 0.35)
  const optionalInventory = significantMinutes + ordinaryFixedMinutes + templateVariantMinutes + randomEventMinutes
  const perRegion = context.regions.map(region => {
    const fixedQuestMinutes = sum(quests.filter(quest => quest.type === 'ordinary' && quest.regionKeys.includes(region.key)).map(quest => quest.estimatedMinutes))
    const templateMinutes = sum(context.director.templates.filter(template => template.regionKeys.includes(region.key)).map(template => {
      const quest = templateByQuest.get(template.questKey)
      return quest ? authoredTemplateMinutes(quest.estimatedMinutes, template.variantTextRequirementKeys.length) : 0
    }))
    const events = authoredRandomEvents.filter(event => event.regionKeys.includes(region.key)).length * 3
    return { regionKey: region.key, fixedQuestMinutes, templateVariantMinutes: templateMinutes, randomEventMinutes: events, authoredInventoryMinutes: fixedQuestMinutes + templateMinutes + events }
  })
  const counts = {
    mainline: quests.filter(quest => quest.type === 'mainline').length,
    significant: quests.filter(quest => quest.type === 'significant').length,
    ordinary: quests.filter(quest => quest.type === 'ordinary').length,
    template: quests.filter(quest => quest.type === 'template').length,
  }
  const requested = {
    requiredPlayMinuteRange: context.gameBrief.scale.requiredPlayMinuteRange,
    optionalInventoryMinuteRange: context.gameBrief.scale.optionalInventoryMinuteRange,
  }
  const body: Omit<TextOpenWorldContentBudgetV1, 'contentBudgetHash'> = {
    schema: 'storyforge.text-open-world-content-budget', version: 1, productType: 'text-open-world',
    productInstanceKey: context.productInstanceKey,
    experienceContractHash: context.experience.experienceContractHash,
    regionNarrativePacksHash: context.artifactHashes.find(item => item.artifactKey === 'text-open-world.region-narrative-packs')!.payloadHash,
    questDesignDocumentsHash: context.artifactHashes.find(item => item.artifactKey === 'text-open-world.quest-design-documents')!.payloadHash,
    directorDecksHash: context.artifactHashes.find(item => item.artifactKey === 'text-open-world.director-decks')!.payloadHash,
    sceneScriptsHash: context.artifactHashes.find(item => item.artifactKey === 'text-open-world.scene-scripts')!.payloadHash,
    inventory: {
      mainlineMinutes, significantMinutes, ordinaryFixedMinutes, templateVariantMinutes, randomEventMinutes,
      totalAuthoredMinutes, questCounts: counts, templateVariantCount: context.director.templates.reduce((total, item) => total + item.variantTextRequirementKeys.length, 0),
      randomEventCount: authoredRandomEvents.length, regionCount: context.regions.length, sceneCount: context.scenes.length,
    },
    singlePlaythrough: {
      requiredMainlineMinutes: mainlineMinutes, minimumOptionalMinutes: 0, maximumOptionalMinutes: maximumOptional,
      minimumTotalMinutes: mainlineMinutes, typicalTotalMinutes: mainlineMinutes + typicalOptional,
      maximumTotalMinutes: mainlineMinutes + maximumOptional,
      assumptions: ['主线全部完成', '模板每种最多游玩一个实例', '随机事件每种最多计一次', '普通与重要内容按玩家选择计入'],
    },
    requested,
    fit: {
      requiredPlayMinutesInRange: mainlineMinutes >= requested.requiredPlayMinuteRange.minimum && mainlineMinutes <= requested.requiredPlayMinuteRange.maximum,
      optionalInventoryMinutesInRange: optionalInventory >= requested.optionalInventoryMinuteRange.minimum && optionalInventory <= requested.optionalInventoryMinuteRange.maximum,
      inventoryAtLeastSinglePlaythrough: totalAuthoredMinutes >= mainlineMinutes + maximumOptional,
      everyRegionHasOrdinarySupply: perRegion.every(region => region.authoredInventoryMinutes > 0),
    },
    perRegion,
    governance: {
      inventoryAndSingleRunSeparated: true, repeatedProceduralPlayNotCountedAsAuthoredInventory: true,
      durationIsEstimateUntilHumanCalibration: true, humanPlaytimeSampleCount: 0,
    },
    basisHash: context.contextSelectionHash, createdAt,
  }
  return hashProductProductionValueV2(body).then(contentBudgetHash => ({ ...body, contentBudgetHash }))
}

async function createArtifacts(input: {
  context: TextOpenWorldSystemFinalizeInputContextV1
  draft: SystemFinalizeDraftV1
  createdAt: number
}): Promise<TextOpenWorldSystemFinalizeArtifactsV1> {
  const { context, draft, createdAt } = input
  const hash = (key: TextOpenWorldProductionArtifactKindV1) => context.artifactHashes.find(item => item.artifactKey === key)?.payloadHash ?? fail(((sfDetailP015)=>new SfProjectCopyText("/source_bf936017a97689363fd8c57f",`缺少Hash:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(key)))
  const systemBody: Omit<TextOpenWorldSystemConfigsV1, 'systemConfigsHash'> = {
    schema: 'storyforge.text-open-world-system-configs', version: 1, productType: 'text-open-world', productInstanceKey: context.productInstanceKey,
    gameBriefHash: context.gameBrief.gameBriefHash, experienceContractHash: context.experience.experienceContractHash,
    presentationProfileHash: context.presentationProfile.presentationProfileHash, gameplayRulesetHash: context.gameplayRuleset.gameplayRulesetHash,
    playerBuildHash: context.player.playerBuildHash, regionNarrativePacksHash: hash('text-open-world.region-narrative-packs'),
    progressionCatalogsHash: hash('text-open-world.progression-catalogs'), enemyEncounterCatalogHash: hash('text-open-world.enemy-encounter-catalog'),
    itemRewardCatalogHash: hash('text-open-world.item-reward-catalog'), craftingEconomyCatalogHash: hash('text-open-world.crafting-economy-catalog'),
    npcRuntimeCatalogHash: hash('text-open-world.npc-runtime-catalog'), mapInteractionCatalogHash: hash('text-open-world.map-interaction-catalog'),
    questDesignDocumentsHash: hash('text-open-world.quest-design-documents'), directorDecksHash: hash('text-open-world.director-decks'),
    sceneScriptsHash: hash('text-open-world.scene-scripts'), choiceContractsHash: hash('text-open-world.choice-contracts'),
    actionBindingsHash: hash('text-open-world.action-bindings'),
    runtimeModules: TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1.map(moduleKey => ({
      moduleKey,
      schemaVersion: moduleKey === 'actions'
        ? context.questLifecycleActionVersion ?? 15
        : moduleKey === 'director' && context.knowledgeProgressContract === 'governed-v1'
          ? 3
        : moduleKey === 'progression' && (context.questLifecycleActionVersion ?? 0) >= 17
          ? 2
          : moduleKey === 'combat' && (context.questLifecycleActionVersion ?? 0) >= 17
            ? 4
            : MODULE_SCHEMA_VERSIONS[moduleKey],
      sourceArtifactKeys: moduleSources(context, moduleKey), status: 'ready-for-v3-assembly' as const,
    })),
    uiConsumers: context.presentationProfile.consumerSlots.map(slot => ({
      key: slot.key,
      sourceArtifactKeys: [...new Set((UI_MODULES[slot.key] ?? fail(((sfDetailP016)=>new SfProjectCopyText("/source_0f9631547ce507e1001c8317",`未知消费槽:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(slot.key))))
        .flatMap(moduleKey => moduleSources(context, moduleKey)))],
      requiredRuntimeModuleKeys: UI_MODULES[slot.key]!, status: 'ready' as const,
    })),
    runtimePolicies: {
      difficulty: 'standard', maximumLevel: 20, initialLevel: 1, acceptanceFinalLevel: 5,
      professionSystem: 'none', manualAttributeAllocation: false, combatMode: 'turn-based-four-action',
      combatNaturalLanguage: false, inventoryCapacity: 'unlimited', equipmentSlots: ['weapon', 'armor', 'accessory'],
      craftingSuccess: 'guaranteed-known-recipes-only', currencyCount: 1,
      mapMode: 'svg-terrain-with-interactive-nodes', quickTravel: 'visited-region-points-no-interruption',
      worldClockDisplay: 'day-and-period', questTracking: 'one-primary-and-multiple-pinned',
      savePolicy: 'bounded-manual-list-with-branches', tutorial: 'progressive-hints', releaseLanguageCount: 1,
    },
    coverage: {
      requiredRuntimeModuleKeys: [...TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1], readyRuntimeModuleKeys: [...TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1],
      requiredConsumerKeys: context.presentationProfile.consumerSlots.map(slot => slot.key),
      readyConsumerKeys: context.presentationProfile.consumerSlots.map(slot => slot.key), missingRuntimeModuleKeys: [], missingConsumerKeys: [],
    },
    governance: {
      everyRuntimeModuleHasOneAssemblySourceSet: true, allPlayerSurfacesHaveConsumers: true,
      presentationCannotMutateState: true, runtimeStateSessionOwned: true, readyForDeterministicPreflight: true,
    },
    basisHash: context.contextSelectionHash, createdAt,
  }
  const systemConfigs: TextOpenWorldSystemConfigsV1 = { ...systemBody, systemConfigsHash: await hashProductProductionValueV2(systemBody) }
  const requestedGenerated = context.mediaSlotDemands.filter(slot => (
    slot.productionMode !== 'procedural-code' && slot.productionMode !== 'fallback-only'
  ))
  const authorized = context.gameBrief.effectiveProductionBudget.maximumMediaCalls
  const overflow = requestedGenerated.slice(authorized).map(slot => slot.key)
  const mediaBody: Omit<TextOpenWorldMediaRequirementsV1, 'mediaRequirementsHash'> = {
    schema: 'storyforge.text-open-world-media-requirements', version: 1, productType: 'text-open-world', productInstanceKey: context.productInstanceKey,
    presentationProfileHash: context.presentationProfile.presentationProfileHash,
    npcRuntimeCatalogHash: hash('text-open-world.npc-runtime-catalog'), mapInteractionCatalogHash: hash('text-open-world.map-interaction-catalog'),
    sceneScriptsHash: hash('text-open-world.scene-scripts'),
    slots: context.mediaSlotDemands.map((demand, index) => ({
      key: demand.key, order: demand.slotNumber, kind: demand.kind, subjectKind: demand.subjectKind, subjectKey: demand.subjectKey,
      title: demand.title, creativeBrief: draft.mediaSlots[index]!.creativeBrief, required: demand.required,
      productionMode: demand.productionMode, fallback: demand.fallback, sourceArtifactKey: demand.sourceArtifactKey,
      sourceEntityKey: demand.sourceEntityKey, consumerKeys: demand.consumerKeys,
    })),
    coverage: {
      requiredVisualKinds: ['procedural-map', 'character-portrait', 'scene-background'],
      coveredRequiredVisualKinds: ['procedural-map', 'character-portrait', 'scene-background'],
      requiredActorKeys: context.mediaSlotDemands.filter(slot => (
        slot.required && slot.kind === 'character-portrait'
      )).map(slot => slot.subjectKey),
      coveredActorKeys: context.mediaSlotDemands.filter(slot => (
        slot.required && slot.kind === 'character-portrait'
      )).map(slot => slot.subjectKey),
      requiredRegionKeys: context.regions.map(region => region.key), coveredRegionKeys: context.regions.map(region => region.key),
      requiredSlotKeys: context.mediaSlotDemands.filter(slot => slot.required).map(slot => slot.key),
      fallbackReadySlotKeys: context.mediaSlotDemands.filter(slot => slot.required).map(slot => slot.key), missingRequiredSlotKeys: [],
    },
    productionBudget: {
      requestedGeneratedSlotCount: requestedGenerated.length, authorizedMaximumMediaCalls: authorized,
      fitsAuthorizedMediaCalls: requestedGenerated.length <= authorized, overflowSlotKeys: overflow,
    },
    governance: {
      requirementsDerivedAfterContent: true, mediaNeverBlocksTextFallback: true, proceduralMapRequiresNoModelCall: true,
      everyRequiredSlotHasFallback: true, rightsCheckedAtAssetAcceptance: true,
    },
    basisHash: systemConfigs.systemConfigsHash, createdAt,
  }
  const mediaRequirements: TextOpenWorldMediaRequirementsV1 = { ...mediaBody, mediaRequirementsHash: await hashProductProductionValueV2(mediaBody) }
  const expectedGeneratedCount = context.gameBrief.media.imageCount
    + context.gameBrief.media.musicTrackCount + context.gameBrief.media.sfxCount
    + context.gameBrief.media.voiceLineCount
  if (requestedGenerated.length !== expectedGeneratedCount) {
    fail(((sfDetailP017,sfDetailP14)=>new SfProjectCopyText("/source_4689029d26e6b13524160f2d",`P10生成槽与冻结Plan计数不一致:${sfDetailP017}/${sfDetailP14}`,{p0:sfDetailP017,p1:sfDetailP14}))(sfCopyParameter(requestedGenerated.length),sfCopyParameter(expectedGeneratedCount)))
  }
  if (!mediaRequirements.productionBudget.fitsAuthorizedMediaCalls) {
    fail(((sfDetailP018)=>new SfProjectCopyText("/source_b593a54c28ac4a49e25c2fd2",`P10生成槽超过冻结媒资预算:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(mediaRequirements.productionBudget.overflowSlotKeys.join(','))))
  }
  const contentBudget = await deriveContentBudget(context, createdAt)
  return { systemConfigs, mediaRequirements, contentBudget }
}

function draftFromArtifacts(artifacts: TextOpenWorldSystemFinalizeArtifactsV1): unknown {
  return {
    schema: 'storyforge.text-open-world-system-finalize-draft',
    version: 1,
    mediaSlots: artifacts.mediaRequirements.slots.map(slot => ({
      slotNumber: slot.order,
      creativeBrief: slot.creativeBrief,
    })),
  }
}

export async function validateTextOpenWorldSystemFinalizeArtifactsV1(input: {
  artifacts: TextOpenWorldSystemFinalizeArtifactsV1
  context: TextOpenWorldSystemFinalizeInputContextV1 | string
}): Promise<TextOpenWorldSystemFinalizeArtifactsV1> {
  const { systemConfigs, mediaRequirements, contentBudget } = input.artifacts
  if (systemConfigs.schema !== 'storyforge.text-open-world-system-configs'
    || mediaRequirements.schema !== 'storyforge.text-open-world-media-requirements'
    || contentBudget.schema !== 'storyforge.text-open-world-content-budget') fail(new SfProjectCopyText("/source_8a78ae1efb7f543cfa548d9b",'P10 Artifact身份无效'))
  await assertOwnHash(systemConfigs as unknown as Record<string, unknown>, 'systemConfigsHash', 'SystemConfigs')
  await assertOwnHash(mediaRequirements as unknown as Record<string, unknown>, 'mediaRequirementsHash', 'MediaRequirements')
  await assertOwnHash(contentBudget as unknown as Record<string, unknown>, 'contentBudgetHash', 'ContentBudget')
  const context = await parseContext(typeof input.context === 'string' ? input.context : canonicalProductProductionJsonV2(input.context))
  const draft = parseDraft(draftFromArtifacts(input.artifacts), context)
  const expected = await createArtifacts({ context, draft, createdAt: systemConfigs.createdAt })
  if (mediaRequirements.createdAt !== systemConfigs.createdAt || contentBudget.createdAt !== systemConfigs.createdAt
    || canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.artifacts)) fail(new SfProjectCopyText("/source_f030f06d581422406ea5d106",'P10系统、媒资、预算或Hash被篡改'))
  if (!Object.values(contentBudget.fit).every(Boolean)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_ef92c8f20480908badafaa16",`内容时长或地区供给不满足Brief预算:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(canonicalProductProductionJsonV2({ inventory: contentBudget.inventory, requested: contentBudget.requested, fit: contentBudget.fit, perRegion: contentBudget.perRegion }))))
  return input.artifacts
}

export async function projectTextOpenWorldSystemFinalizeAuthorEditableDraftV1(input: {
  artifacts: TextOpenWorldSystemFinalizeArtifactsV1
  context: TextOpenWorldSystemFinalizeInputContextV1 | string
}): Promise<unknown> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const artifacts = await validateTextOpenWorldSystemFinalizeArtifactsV1({ artifacts: input.artifacts, context })
  const draft = draftFromArtifacts(artifacts)
  parseDraft(draft, context)
  return structuredClone(draft)
}

/** Rebuilds system, media requirements and content budget as one atomic group. */
export async function rebuildTextOpenWorldSystemFinalizeFromAuthorEditableDraftV1(input: {
  baseArtifacts: TextOpenWorldSystemFinalizeArtifactsV1
  context: TextOpenWorldSystemFinalizeInputContextV1 | string
  draft: unknown
}): Promise<TextOpenWorldSystemFinalizeArtifactsV1> {
  const context = await parseContext(typeof input.context === 'string'
    ? input.context
    : canonicalProductProductionJsonV2(input.context))
  const baseArtifacts = await validateTextOpenWorldSystemFinalizeArtifactsV1({ artifacts: input.baseArtifacts, context })
  const artifacts = await createArtifacts({
    context,
    draft: parseDraft(input.draft, context),
    createdAt: baseArtifacts.systemConfigs.createdAt,
  })
  return validateTextOpenWorldSystemFinalizeArtifactsV1({ artifacts, context })
}

function prompts(context: TextOpenWorldSystemFinalizeInputContextV1, locale?: LangCode) {
  return {
    system: [
      sfProductionInstructionText(locale, "/source_31d656d38dcc29dba976f0e0", '你是StoryForge文字开放世界的媒资需求设计师。只能返回JSON。'),
      sfProductionInstructionText(locale, "/source_68004bec3106c57e122ec087", '系统配置、UI槽、内容时长、运行规则、引用和预算全部由代码生成；你只为已给出的媒资槽写可生产的创意简报。'),
      sfProductionInstructionText(locale, "/source_cc35149835a2d86471800e38", '不得增删槽、改变required/productionMode/fallback，也不得声称媒资生成成功。简报要忠于对应角色、地区或主题。'),
    ].join('\n'),
    user: [
      ((sfInstructionP0) => sfProductionInstructionText(locale, "/source_5ec910ce259b86b5ff12cdd5", `按mediaSlotDemands顺序输出${sfInstructionP0}项mediaSlots，每项仅含slotNumber和creativeBrief。`, {p0:sfInstructionP0}))(`${(context.mediaSlotDemands.length)}`),
      sfProductionInstructionText(locale, "/source_2f4a16e871a3abfa4f9d8c0e", '返回：{"schema":"storyforge.text-open-world-system-finalize-draft","version":1,"mediaSlots":[{"slotNumber":1,"creativeBrief":"..."}]}'),
    ].join('\n'),
  }
}

async function defaultRunner(input: Parameters<TextOpenWorldSystemFinalizeModelRunnerV1>[0]): Promise<TextOpenWorldSystemFinalizeModelExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, requirementKey: input.requirementKey,
    expectedCapabilityHash: input.expectedCapabilityHash, category: input.category,
    messages: [{ role: 'system', content: input.system }, { role: 'user', content: ((sfInstructionP02) => sfProductionInstructionText(input.instructionLocale, "/source_82b4dfb966c4f4f3e28b1564", `<system-finalize-input>\n${sfInstructionP02}\n</system-finalize-input>`, {p0:sfInstructionP02}))(`${(input.contextText)}`) }],
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result, responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

export function createTextOpenWorldSystemFinalizeExecutorV1(options: {
  runModel?: TextOpenWorldSystemFinalizeModelRunnerV1
  now?: () => number
} = {}): ProductProductionTaskExecutorV1 {
  const runModel = options.runModel ?? defaultRunner; const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'p10.system-finalize' || execution.task.skillId !== SKILL_ID || execution.task.executionMode !== 'model') fail(new SfProjectCopyText("/source_afe0d2c72bc5929cb5356241",'执行器收到错误任务'))
    const expectedOutputs = ['text-open-world.system-configs', 'text-open-world.media-requirements', 'text-open-world.content-budget']
    if (!same(execution.task.outputArtifactKeys, expectedOutputs)) fail(new SfProjectCopyText("/source_52e2e2e968b713d05c7adc6a",'P10输出Artifact集合不精确'))
    if (execution.task.capabilityRequirementKeys.length !== 1) fail(new SfProjectCopyText("/source_442e81d21413595d3f944058",'P10需要唯一文本capability binding'))
    const requirementKey = execution.task.capabilityRequirementKeys[0]!
    const binding = execution.capabilityBindings.find(item => item.requirementKey === requirementKey) ?? fail(new SfProjectCopyText("/source_36e5bdf7fb066b58c8b0cb23",'P10缺少文本capability binding'))
    const context = await parseContext(execution.contextText); const prompt = prompts(context, execution.instructionLocale); const started = performance.now()
    const model = await runModel({
      instructionLocale: execution.instructionLocale,
      projectId: execution.scope.projectId, requirementKey, expectedCapabilityHash: binding.bindingHash,
      category: SKILL_ID,
      system: `${prompt.system}\n${prompt.user}`, contextText: execution.contextText,
      maximumOutputTokens: Math.max(1, Math.min(24_000, execution.task.budgetReservation.outputTokens)), signal: execution.signal,
    })
    if (model.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_246980318a20a218c0b88ab1",'执行时文本capability与Plan binding不一致'))
    const draft = parseDraft(parseProductionModelJsonObjectV1(model.output, 'text-open-world-system-finalize'), context)
    const artifacts = await createArtifacts({ context, draft, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) })
    await validateTextOpenWorldSystemFinalizeArtifactsV1({ artifacts, context })
    return {
      artifacts: [
        { artifactKey: 'text-open-world.system-configs', kind: 'text-open-world.system-configs', payload: artifacts.systemConfigs, quality: { runtimeModulesReady: artifacts.systemConfigs.runtimeModules.length, consumersReady: artifacts.systemConfigs.uiConsumers.length }, rights: { productInstanceKey: context.productInstanceKey } },
        { artifactKey: 'text-open-world.media-requirements', kind: 'text-open-world.media-requirements', payload: artifacts.mediaRequirements, quality: { requiredSlots: artifacts.mediaRequirements.coverage.requiredSlotKeys.length, fallbackComplete: true, budgetFits: artifacts.mediaRequirements.productionBudget.fitsAuthorizedMediaCalls }, rights: { checkedAtAssetAcceptance: true } },
        { artifactKey: 'text-open-world.content-budget', kind: 'text-open-world.content-budget', payload: artifacts.contentBudget, quality: { inventoryMinutes: artifacts.contentBudget.inventory.totalAuthoredMinutes, typicalPlayMinutes: artifacts.contentBudget.singlePlaythrough.typicalTotalMinutes, fit: artifacts.contentBudget.fit }, rights: { durationEstimateOnly: true } },
      ],
      usage: {
        modelCalls: 1, inputTokens: model.usage?.inputTokens ?? estimateTokens(prompt.system + prompt.user + execution.contextText),
        outputTokens: model.usage?.outputTokens ?? estimateTokens(model.output), mediaCalls: 0, costUsd: null,
        durationMs: Math.max(0, Math.round(performance.now() - started)), storageBytes: 0,
      },
      passedGateIds: [...execution.task.acceptanceGateIds],
    } satisfies ProductProductionTaskExecutionResultV1
  }
}

async function parsePreflightInput(rows: ProductBuildArtifactRecordV1[]) {
  const specs = [
    ['text-open-world.system-configs', 'storyforge.text-open-world-system-configs', 'systemConfigsHash'],
    ['text-open-world.media-requirements', 'storyforge.text-open-world-media-requirements', 'mediaRequirementsHash'],
    ['text-open-world.content-budget', 'storyforge.text-open-world-content-budget', 'contentBudgetHash'],
    ['text-open-world.quest-design-documents', 'storyforge.text-open-world-quest-design-documents', 'questDesignDocumentsHash'],
    ['text-open-world.scene-scripts', 'storyforge.text-open-world-scene-scripts', 'sceneScriptsHash'],
    ['text-open-world.choice-contracts', 'storyforge.text-open-world-choice-contracts', 'choiceContractsHash'],
    ['text-open-world.action-bindings', 'storyforge.text-open-world-action-bindings', 'actionBindingsHash'],
  ] as const
  const values = new Map<string, Record<string, unknown>>()
  await Promise.all(specs.map(async ([key, schema, hashKey]) => {
    const row = rows.find(item => item.artifactKey === key) ?? fail(((sfDetailP020)=>new SfProjectCopyText("/source_3a406b5f0c73b6098b6a5d8d",`预检缺少${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(key)))
    const value = record(JSON.parse(row.payloadJson), key)
    if (value.schema !== schema || value.version !== 1 || row.contentHash !== await hashProductProductionValueV2(value)) fail(((sfDetailP021)=>new SfProjectCopyText("/source_62e4a8e57815862425032709",`预检${sfDetailP021}身份或记录Hash无效`,{p0:sfDetailP021}))(sfCopyParameter(key)))
    await assertOwnHash(value, hashKey, key); values.set(key, value)
  }))
  const quests = values.get('text-open-world.quest-design-documents') as unknown as TextOpenWorldQuestDesignDocumentsV1
  let director: TextOpenWorldDirectorDecksV1 | null = null
  if (quests.governance.knowledgeProgressReady === true) {
    const key = 'text-open-world.director-decks'
    const row = rows.find(item => item.artifactKey === key) ?? fail(((sfDetailP022)=>new SfProjectCopyText("/source_3a406b5f0c73b6098b6a5d8d",`预检缺少${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(key)))
    const value = record(JSON.parse(row.payloadJson), key)
    if (value.schema !== 'storyforge.text-open-world-director-decks' || value.version !== 1
      || row.contentHash !== await hashProductProductionValueV2(value)) fail(((sfDetailP023)=>new SfProjectCopyText("/source_62e4a8e57815862425032709",`预检${sfDetailP023}身份或记录Hash无效`,{p0:sfDetailP023}))(sfCopyParameter(key)))
    await assertOwnHash(value, 'directorDecksHash', key)
    director = value as unknown as TextOpenWorldDirectorDecksV1
  }
  return {
    system: values.get('text-open-world.system-configs') as unknown as TextOpenWorldSystemConfigsV1,
    media: values.get('text-open-world.media-requirements') as unknown as TextOpenWorldMediaRequirementsV1,
    budget: values.get('text-open-world.content-budget') as unknown as TextOpenWorldContentBudgetV1,
    quests,
    director,
    scenes: values.get('text-open-world.scene-scripts') as unknown as TextOpenWorldSceneScriptsV1,
    choices: values.get('text-open-world.choice-contracts') as unknown as TextOpenWorldChoiceContractsV1,
    bindings: values.get('text-open-world.action-bindings') as unknown as TextOpenWorldActionBindingsV1,
  }
}

export async function createTextOpenWorldDeterministicPreflightV1(input: {
  rows: ProductBuildArtifactRecordV1[]
  createdAt: number
}): Promise<TextOpenWorldDeterministicPreflightV1> {
  const { system, media, budget, quests, director, scenes, choices, bindings } = await parsePreflightInput(input.rows)
  const governedKnowledge = quests.governance.knowledgeProgressReady === true
  if (new Set([system.productInstanceKey, media.productInstanceKey, budget.productInstanceKey, quests.productInstanceKey,
    ...(director ? [director.productInstanceKey] : []),
    scenes.productInstanceKey, choices.productInstanceKey, bindings.productInstanceKey]).size !== 1) fail(new SfProjectCopyText("/source_f966e8cdbd582d09b82217c6",'预检输入跨产品'))
  if (system.questDesignDocumentsHash !== quests.questDesignDocumentsHash
    || system.actionBindingsHash !== bindings.actionBindingsHash
    || system.sceneScriptsHash !== scenes.sceneScriptsHash
    || system.choiceContractsHash !== choices.choiceContractsHash
    || (governedKnowledge && (!director
      || system.directorDecksHash !== director.directorDecksHash
      || director.questDesignDocumentsHash !== quests.questDesignDocumentsHash))
    || choices.questDesignDocumentsHash !== quests.questDesignDocumentsHash
    || choices.sceneScriptsHash !== scenes.sceneScriptsHash
    || bindings.questDesignDocumentsHash !== quests.questDesignDocumentsHash
    || bindings.sceneScriptsHash !== scenes.sceneScriptsHash
    || bindings.choiceContractsHash !== choices.choiceContractsHash
    || media.presentationProfileHash !== system.presentationProfileHash
    || budget.questDesignDocumentsHash !== quests.questDesignDocumentsHash) fail(new SfProjectCopyText("/source_c23e86b3b02510639aa71af2",'预检输入Hash链不一致'))
  if (governedKnowledge) {
    validateTextOpenWorldKnowledgeProductionClosureV1({
      quests,
      director: director ?? fail(new SfProjectCopyText("/source_4a3f6c70779fb2c38134d17d",'受治理预检缺少Director')),
      scenes,
    })
  }
  if (!same(system.coverage.requiredRuntimeModuleKeys, TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1)
    || !same(system.coverage.readyRuntimeModuleKeys, TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1)
    || system.coverage.missingRuntimeModuleKeys.length || system.coverage.missingConsumerKeys.length) fail(new SfProjectCopyText("/source_32881dff861ea5d0d40c3a39",'预检运行模块或消费槽未闭合'))
  if (media.coverage.missingRequiredSlotKeys.length
    || !same(media.coverage.requiredSlotKeys, media.coverage.fallbackReadySlotKeys)) fail(new SfProjectCopyText("/source_9b0f77ca91d5f207434fd1ac",'预检必需媒资槽无文字/占位降级'))
  if (!Object.values(budget.fit).every(Boolean)) fail(new SfProjectCopyText("/source_1f3ef980caa399124db6a8bc",'预检内容预算未闭合'))
  const conditionKeys = new Set(quests.conditions.map(item => item.key))
  const effectKeys = new Set(quests.effects.map(item => item.key))
  const actionByKey = new Map(quests.actions.map(item => [item.key, item]))
  const unknownConditions = new Set<string>(); const unknownEffects = new Set<string>(); const unknownActions = new Set<string>()
  const conditions = (keys: string[]) => keys.forEach(key => { if (!conditionKeys.has(key)) unknownConditions.add(key) })
  const effects = (keys: string[]) => keys.forEach(key => { if (!effectKeys.has(key)) unknownEffects.add(key) })
  const actions = (keys: string[]) => keys.forEach(key => { if (!actionByKey.has(key)) unknownActions.add(key) })
  for (const action of quests.actions) {
    conditions(action.requirementConditionKeys); effects([...action.costEffectKeys, ...action.successEffectKeys, ...action.failureEffectKeys])
  }
  for (const quest of quests.quests) {
    conditions(quest.prerequisiteConditionKeys); effects(quest.rewardEffectKeys)
    actions([quest.acceptActionKey, quest.claimActionKey, ...quest.expirationActionKeys, ...(quest.abandonActionKey ? [quest.abandonActionKey] : [])])
  }
  for (const stage of quests.stages) { conditions(stage.completionConditionKeys); actions([stage.completionActionKey]) }
  for (const objective of quests.objectives) { conditions(objective.completionConditionKeys); actions([...objective.supportActionKeys, objective.completionActionKey]) }
  const definitionHashes = new Map(await Promise.all(quests.actions.map(async action => [action.key, await hashProductProductionValueV2(action)] as const)))
  for (const binding of bindings.actions) {
    const action = actionByKey.get(binding.actionKey)
    if (!action || binding.actionDefinitionHash !== definitionHashes.get(binding.actionKey)
      || binding.resultAuthority.actionKey !== binding.actionKey
      || binding.resultAuthority.actionDefinitionHash !== binding.actionDefinitionHash) unknownActions.add(binding.actionKey)
  }
  const ending = quests.endingBindings
  const endingScene = scenes.scenes.find(scene => (
    scene.sourceKind === 'quest-resolution' && scene.questKey === ending.finalMainlineQuestKey
  )) ?? fail(new SfProjectCopyText("/source_bc34018c00749ddf855af39e",'预检缺少最终主线结局场景'))
  if (!same(quests.coverage.requiredEndingKeys, quests.coverage.boundEndingKeys)
    || !ending.routes.length
    || new Set(ending.routes.map(route => route.endingKey)).size !== ending.routes.length
    || !quests.conditions.some(condition => condition.key === ending.selectionReadyConditionKey
      && same(condition.expression, { op: 'quest-status', questKey: ending.finalMainlineQuestKey, statuses: ['completed'] }))) {
    fail(new SfProjectCopyText("/source_6889f7abe96200b7c7824a88",'预检结局覆盖或最终主线选择条件无效'))
  }
  for (const route of ending.routes) {
    const action = actionByKey.get(route.actionKey)
    const condition = quests.conditions.find(item => item.key === route.conditionKey)
    const eligibilityCondition = route.eligibilityConditionKey === undefined
      ? undefined
      : quests.conditions.find(item => item.key === route.eligibilityConditionKey)
    const routeEffect = quests.effects.find(item => item.key === route.routeEffectKey)
    const unlockEffect = quests.effects.find(item => item.key === route.unlockEffectKey)
    const reachEffect = quests.effects.find(item => item.key === route.reachEffectKey)
    const routeChoices = choices.choices.filter(choice => choice.sceneKey === endingScene.key && choice.actionKey === route.actionKey)
    const inputBinding = bindings.actions.find(binding => binding.actionKey === route.actionKey)
    const governedSuffixEffectKeys = [
      ...(quests.knowledgeBindings ?? []).flatMap(knowledge => knowledge.confirmationBindings
        .filter(confirmation => confirmation.sourceKind === 'ending-action'
          && confirmation.sourceKey === route.endingKey)
        .map(confirmation => confirmation.revealEffectKey)),
      ...(quests.achievementBindings ?? []).filter(achievement => (
        achievement.sourceKind === 'ending-action' && achievement.sourceKey === route.endingKey
      )).map(achievement => achievement.earnEffectKey),
    ]
    const expectedEligibilityExpression = route.eligibility === undefined ? undefined : {
      op: 'all' as const,
      conditions: [
        ...route.eligibility.requiredQuestKeys.map(questKey => ({
          op: 'quest-status' as const, questKey, statuses: ['completed' as const],
        })),
        ...route.eligibility.anyQuestKeyGroups.map(questKeys => ({
          op: 'any' as const,
          conditions: questKeys.map(questKey => ({
            op: 'quest-status' as const, questKey, statuses: ['completed' as const],
          })),
        })),
        ...route.eligibility.requiredFactionAffinities.map(item => ({
          op: 'relation-faction-affinity' as const,
          factionKey: item.factionKey,
          comparator: 'gte' as const,
          value: item.minimum,
        })),
        ...route.eligibility.requiredRecipeKeys.map(recipeKey => ({
          op: 'inventory-recipe-known' as const, recipeKey, known: true,
        })),
        ...(quests.fulfillmentSelections?.endings[ending.routes.indexOf(route)]?.requiredInteractionNumbers ?? []).map(number => ({
          op: 'world-flag' as const,
          flagKey: `flag.fulfillment.interaction.${quests.catalogBindings.interactions[number - 1]?.interactionKey}`,
          value: true,
        })),
      ],
    }
    const expectedRequirementConditionKeys = [
      ending.selectionReadyConditionKey,
      ...(route.eligibilityConditionKey === undefined ? [] : [route.eligibilityConditionKey]),
    ]
    if (!action || action.category !== 'quest-action' || action.actorScope !== 'player' || action.targetScope !== 'none'
      || !same(action.locationKeys, [ending.finalLocationKey])
      || !same(action.requirementConditionKeys, expectedRequirementConditionKeys)
      || (route.eligibilityConditionKey === undefined) !== (route.eligibility === undefined)
      || (expectedEligibilityExpression === undefined
        ? eligibilityCondition !== undefined
        : !eligibilityCondition || !same(eligibilityCondition.expression, expectedEligibilityExpression))
      || canonicalProductProductionJsonV2(action.successEffectKeys)
        !== canonicalProductProductionJsonV2([
          route.routeEffectKey, route.unlockEffectKey, route.reachEffectKey, ...governedSuffixEffectKeys,
        ])
      || action.confirmationPolicy !== 'always' || action.repeatPolicy !== 'once'
      || !condition || !same(condition.expression, { op: 'all', conditions: [
        { op: 'quest-status', questKey: ending.finalMainlineQuestKey, statuses: ['completed'] },
        { op: 'world-flag', flagKey: 'flag.ending.route', value: route.endingKey },
      ] })
      || !same(routeEffect, { key: route.routeEffectKey, operation: 'set-world-flag', payload: { flagKey: 'flag.ending.route', value: route.endingKey } })
      || !same(unlockEffect, { key: route.unlockEffectKey, operation: 'unlock-ending', payload: { endingKey: route.endingKey } })
      || !same(reachEffect, { key: route.reachEffectKey, operation: 'reach-ending', payload: { endingKey: route.endingKey } })
      || routeChoices.length !== 1 || !endingScene.actionKeys.includes(route.actionKey)
      || !endingScene.fixedChoiceKeys.includes(routeChoices[0]!.key)
      || !inputBinding || !inputBinding.fixedChoiceKeys.includes(routeChoices[0]!.key)
      || inputBinding.naturalLanguage.mode !== 'existing-action-candidate'
      || inputBinding.naturalLanguage.exampleUtterances.length !== 2) {
      fail(((sfDetailP024)=>new SfProjectCopyText("/source_58bfc1ed8dd0272b5dc5fa47",`预检结局没有经过P8F Action、P9 Choice和自然语言绑定闭环:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(route.endingKey)))
    }
  }
  if (unknownConditions.size || unknownEffects.size || unknownActions.size) fail(((sfDetailP025,sfDetailP15,sfDetailP2)=>new SfProjectCopyText("/source_099cae043f0f341298539f27",`预检存在悬空引用 condition=${sfDetailP025} effect=${sfDetailP15} action=${sfDetailP2}`,{p0:sfDetailP025,p1:sfDetailP15,p2:sfDetailP2}))(sfCopyParameter([...unknownConditions]),sfCopyParameter([...unknownEffects]),sfCopyParameter([...unknownActions])))
  const actionModuleVersion = system.runtimeModules.find(module => module.moduleKey === 'actions')?.schemaVersion
    ?? fail(new SfProjectCopyText("/source_adbe1090ef2242677b0e5fad",'预检缺少Action模块版本'))
  const protectedRevealReady = quests.governance.protectedStoryRevealActionsReady === true
  if ((actionModuleVersion >= 18) !== protectedRevealReady) {
    fail(new SfProjectCopyText("/source_b4bbbbc252814a725dbd2575",'预检Action v18与受保护故事揭示治理声明不一致'))
  }
  if ((actionModuleVersion >= 19) !== (quests.governance.fixedObjectiveFulfillmentReady === true)
    || (quests.fulfillmentSelections !== undefined) !== (quests.governance.fixedObjectiveFulfillmentReady === true)) {
    fail(new SfProjectCopyText("/source_8cce51c21dffc12120d34d97",'预检Action v19与固定目标操作证据声明不一致'))
  }
  if ((actionModuleVersion >= 20) !== (quests.governance.actionPathEvidenceReady === true)
    || (quests.fulfillmentSelections?.version === 2) !== (quests.governance.actionPathEvidenceReady === true)) fail(new SfProjectCopyText("/source_044fe63a623c2898a84015b3",'预检Action v20与路径证据合同不一致'))
  if ((actionModuleVersion === 21) !== (quests.mainlineRecognitionContract === 'mainline-faction-recognition-v1')) fail(new SfProjectCopyText("/source_0825c6eff1b9233ad5f361c4",'预检Action v21与主线认可合同不一致'))
  const unorderedMainline = quests.quests.filter(quest => quest.type === 'mainline')
  let mainline = [...unorderedMainline].sort((a, b) => a.order - b.order)
  const protectedWaitQuests = quests.quests.filter(quest => (
    (quest.type === 'mainline' || quest.type === 'significant')
    && quest.lifecyclePolicy === 'protected-wait'
    && quest.timePolicy === 'waits'
  ))
  if (protectedRevealReady) {
    const revealPredecessorByQuestKey = new Map<string, string>()
    for (const quest of protectedWaitQuests.filter(item => item.initialStatus === 'locked')) {
      const prerequisiteKey = quest.prerequisiteConditionKeys.length === 1
        ? quest.prerequisiteConditionKeys[0]!
        : fail(((sfDetailP026)=>new SfProjectCopyText("/source_9c5bd52e2f20ea5f0f448a85",`预检受保护任务缺少唯一前置条件:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(quest.key)))
      if (prerequisiteKey !== `condition.unlock.${quest.key}`) {
        fail(((sfDetailP027)=>new SfProjectCopyText("/source_354e60bfd241dc87469a7c1d",`预检受保护任务前置条件稳定键无效:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(quest.key)))
      }
      const prerequisite = quests.conditions.find(condition => condition.key === prerequisiteKey)
      const predecessorKey = prerequisite?.expression.op === 'quest-status'
        && same(prerequisite.expression.statuses, ['completed'])
        ? prerequisite.expression.questKey
        : fail(((sfDetailP028)=>new SfProjectCopyText("/source_f7d016eade71a426c17976e9",`预检受保护任务前置条件不是已完成任务:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(quest.key)))
      const action = actionByKey.get(`action.reveal.${quest.key}`)
      const unlockEffect = quests.effects.find(effect => effect.key === `effect.unlock.${quest.key}`)
      const revealEffect = quests.effects.find(effect => effect.key === `effect.reveal.${quest.key}`)
      if (!action || action.category !== 'quest-action' || action.actorScope !== 'system'
        || action.targetScope !== 'quest' || action.locationKeys.length
        || !same(action.requirementConditionKeys, [prerequisiteKey])
        || action.costEffectKeys.length || action.failureEffectKeys.length
        || !same(action.successEffectKeys, [`effect.unlock.${quest.key}`, `effect.reveal.${quest.key}`])
        || action.timeCostMinutes !== 0 || action.confirmationPolicy !== 'never'
        || action.repeatPolicy !== 'repeatable' || action.cooldownMinutes !== null
        || !same(unlockEffect, {
          key: `effect.unlock.${quest.key}`, operation: 'transition-quest',
          payload: { questKey: quest.key, status: 'available', stageKey: null },
        })
        || !same(revealEffect, {
          key: `effect.reveal.${quest.key}`, operation: 'transition-quest',
          payload: { questKey: quest.key, status: 'revealed', stageKey: null },
        })) {
        fail(((sfDetailP029)=>new SfProjectCopyText("/source_2f2123bb6d2f0f5ef2ce65e3",`预检受保护任务揭示Action图无效:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(quest.key)))
      }
      revealPredecessorByQuestKey.set(quest.key, predecessorKey)
    }
    const mainlineRoots = unorderedMainline.filter(quest => quest.initialStatus === 'revealed')
    if (mainlineRoots.length !== 1 || mainlineRoots[0]!.prerequisiteConditionKeys.length) {
      fail(new SfProjectCopyText("/source_c688a52cddf898f6f51a3acd",'预检主线必须有且只有一个无前置的揭示根节点'))
    }
    const orderedMainline = [mainlineRoots[0]!]
    while (orderedMainline.length < unorderedMainline.length) {
      const currentKey = orderedMainline[orderedMainline.length - 1]!.key
      const next = unorderedMainline.filter(quest => (
        !orderedMainline.some(item => item.key === quest.key)
        && revealPredecessorByQuestKey.get(quest.key) === currentKey
      ))
      if (next.length !== 1) fail(new SfProjectCopyText("/source_ee23c6c997dfdb71da38b4fa",'预检主线揭示链存在断点、分叉或环'))
      orderedMainline.push(next[0]!)
    }
    mainline = orderedMainline
    const mainlineKeys = new Set(mainline.map(quest => quest.key))
    const significantStorylineKeys = [...new Set(protectedWaitQuests
      .filter(quest => quest.type === 'significant')
      .map(quest => quest.storylineKey ?? fail(((sfDetailP030)=>new SfProjectCopyText("/source_c42d6047123d1180c623df4d",`重要任务缺少故事线:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(quest.key)))))]
    for (const storylineKey of significantStorylineKeys) {
      const threadQuests = protectedWaitQuests.filter(quest => quest.type === 'significant'
        && quest.storylineKey === storylineKey)
      const roots = threadQuests.filter(quest => mainlineKeys.has(revealPredecessorByQuestKey.get(quest.key) ?? ''))
      if (roots.length !== 1) fail(((sfDetailP031)=>new SfProjectCopyText("/source_a05ed4c58bb78c4117462c8a",`预检重要故事必须有且只有一个主线窗口根节点:${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(storylineKey)))
      const ordered = [roots[0]!]
      while (ordered.length < threadQuests.length) {
        const currentKey = ordered[ordered.length - 1]!.key
        const next = threadQuests.filter(quest => !ordered.some(item => item.key === quest.key)
          && revealPredecessorByQuestKey.get(quest.key) === currentKey)
        if (next.length !== 1) fail(((sfDetailP032)=>new SfProjectCopyText("/source_e9129537d84670e76596a61f",`预检重要故事揭示链存在断点、分叉或环:${sfDetailP032}`,{p0:sfDetailP032}))(sfCopyParameter(storylineKey)))
        ordered.push(next[0]!)
      }
    }
  }
  if (!mainline.length
    || mainline.some(quest => quest.lifecyclePolicy !== 'protected-wait' || quest.timePolicy !== 'waits')
    || mainline[0]!.initialStatus !== 'revealed'
    || mainline.slice(1).some(quest => quest.initialStatus !== 'locked')) fail(new SfProjectCopyText("/source_1b66b3a010cd875ca4cf08ed",'预检主线保护或顺序入口无效'))
  const checks: TextOpenWorldDeterministicPreflightV1['checks'] = [
    { key: 'preflight.schema', category: 'schema', status: 'pass', summary: '所有输入Schema与内容Hash有效。', evidenceRefs: [system.systemConfigsHash, quests.questDesignDocumentsHash], targetArtifactKeys: ['text-open-world.system-configs', 'text-open-world.quest-design-documents'] },
    { key: 'preflight.hash-chain', category: 'hash-chain', status: 'pass', summary: 'P10、任务与交互Hash链闭合。', evidenceRefs: [media.mediaRequirementsHash, budget.contentBudgetHash, bindings.actionBindingsHash], targetArtifactKeys: ['text-open-world.media-requirements', 'text-open-world.content-budget', 'text-open-world.action-bindings'] },
    { key: 'preflight.references', category: 'reference', status: 'pass', summary: 'Action、Condition、Effect、场景Choice和三类输入绑定无悬空引用，所有结局已经P8F/P9治理。', evidenceRefs: [quests.questDesignDocumentsHash, scenes.sceneScriptsHash, choices.choiceContractsHash, bindings.actionBindingsHash], targetArtifactKeys: ['text-open-world.quest-design-documents', 'text-open-world.scene-scripts', 'text-open-world.choice-contracts', 'text-open-world.action-bindings'] },
    { key: 'preflight.solvability', category: 'solvability', status: 'pass', summary: '严格顺序主线具备受保护等待入口，普通内容不能写死主线。', evidenceRefs: mainline.map(quest => quest.key), targetArtifactKeys: ['text-open-world.quest-design-documents'] },
    { key: 'preflight.budget', category: 'budget', status: 'pass', summary: '主线时长、可选库存和地区供给符合Brief。', evidenceRefs: [budget.contentBudgetHash], targetArtifactKeys: ['text-open-world.content-budget'] },
    { key: 'preflight.consumer-slots', category: 'consumer-slot', status: 'pass', summary: '运行模块、UI消费槽与媒资降级全部闭合。', evidenceRefs: [system.systemConfigsHash, media.mediaRequirementsHash], targetArtifactKeys: ['text-open-world.system-configs', 'text-open-world.media-requirements'] },
  ]
  const body: Omit<TextOpenWorldDeterministicPreflightV1, 'deterministicPreflightHash'> = {
    schema: 'storyforge.text-open-world-deterministic-preflight', version: 1, productType: 'text-open-world',
    productInstanceKey: system.productInstanceKey, systemConfigsHash: system.systemConfigsHash,
    contentBudgetHash: budget.contentBudgetHash, questDesignDocumentsHash: quests.questDesignDocumentsHash,
    actionBindingsHash: bindings.actionBindingsHash, checks,
    reachability: {
      mainlineQuestKeys: mainline.map(quest => quest.key), reachableMainlineQuestKeys: mainline.map(quest => quest.key),
      protectedWaitQuestKeys: protectedRevealReady
        ? protectedWaitQuests.map(quest => quest.key)
        : mainline.map(quest => quest.key),
      ordinaryContentMayBlockMainline: false,
      unknownConditionKeys: [], unknownEffectKeys: [], unknownActionKeys: [],
    },
    result: { passedCheckKeys: checks.map(check => check.key), blockingCheckKeys: [], readyForModelReviews: true },
    governance: { codeOnly: true, noSemanticQualityClaims: true, boundedAbstractReachability: true, exactInputHashesVerified: true },
    basisHash: await hashProductProductionValueV2({
      system: system.systemConfigsHash, media: media.mediaRequirementsHash, budget: budget.contentBudgetHash,
      quests: quests.questDesignDocumentsHash,
      ...(governedKnowledge ? { director: (director ?? fail(new SfProjectCopyText("/source_4a3f6c70779fb2c38134d17d",'受治理预检缺少Director'))).directorDecksHash } : {}),
      scenes: scenes.sceneScriptsHash,
      choices: choices.choiceContractsHash, bindings: bindings.actionBindingsHash,
    }),
    createdAt: input.createdAt,
  }
  return { ...body, deterministicPreflightHash: await hashProductProductionValueV2(body) }
}

export async function validateTextOpenWorldDeterministicPreflightV1(input: {
  artifact: TextOpenWorldDeterministicPreflightV1
  rows: ProductBuildArtifactRecordV1[]
}): Promise<TextOpenWorldDeterministicPreflightV1> {
  if (input.artifact.schema !== 'storyforge.text-open-world-deterministic-preflight' || input.artifact.version !== 1) fail(new SfProjectCopyText("/source_231f95228d67db0e243a6bd6",'预检Artifact身份无效'))
  await assertOwnHash(input.artifact as unknown as Record<string, unknown>, 'deterministicPreflightHash', 'DeterministicPreflight')
  const expected = await createTextOpenWorldDeterministicPreflightV1({ rows: input.rows, createdAt: input.artifact.createdAt })
  if (!same(expected, input.artifact)) fail(new SfProjectCopyText("/source_cc0afcfd2efeecc4d7c059da",'预检结果或Hash被篡改'))
  return input.artifact
}

export function createTextOpenWorldDeterministicPreflightExecutorV1(options: { now?: () => number } = {}): ProductProductionTaskExecutorV1 {
  const now = options.now ?? Date.now
  return async execution => {
    execution = captureTextOpenWorldTaskExecutionInputV1(execution)
    await assertTextOpenWorldBuildNewWorkV1({ scope: execution.scope, productionId: execution.productionId,
      buildId: execution.buildId, operation: '执行新的文字开放世界制作任务' })
    if (execution.signal.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    if (execution.task.taskKey !== 'v1.deterministic-preflight' || execution.task.executionMode !== 'deterministic' || execution.task.skillId !== null) fail(new SfProjectCopyText("/source_30d45b0018cd3ee05f7de62e",'预检执行器收到错误任务'))
    if (!same(execution.task.outputArtifactKeys, ['text-open-world.deterministic-preflight'])) fail(new SfProjectCopyText("/source_06b38b0e1afd093ac59a39e7",'预检输出不精确'))
    const artifact = await createTextOpenWorldDeterministicPreflightV1({ rows: execution.inputArtifacts, createdAt: integer(now(), 'createdAt', 0, Number.MAX_SAFE_INTEGER) })
    await validateTextOpenWorldDeterministicPreflightV1({ artifact, rows: execution.inputArtifacts })
    return {
      artifacts: [{ artifactKey: 'text-open-world.deterministic-preflight', kind: 'text-open-world.deterministic-preflight', payload: artifact, quality: { checks: artifact.checks.length, blocking: 0, readyForReviews: true }, rights: { codeOnly: true } }],
      usage: { modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0, costUsd: 0, durationMs: 0, storageBytes: 0 },
      passedGateIds: [...execution.task.acceptanceGateIds],
    }
  }
}
