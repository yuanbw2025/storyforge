import { joinIssues } from '../../i18n/validation-issues'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {parseChatVisualDesignV1} from '../character-interaction/visual-design'
import {parseChatExperienceInfoV1} from '../character-interaction/experience-info'
import { parseAdventureContent, assertAdventureRuntimeDiceSupportV1 } from '../adventure/runtime'
import {parseChatMediaBindingsV1} from '../character-interaction/media-contract'
import {parseChatCharacterCardCreditsV1} from '../character-interaction/card-credits'
import { parseAvgPresentationContent, validateAvgPresentation } from '../avg/runtime'
import { parseAvgRuntimeModuleV1 } from '../avg/runtime-contract-v2'
import { avgExecutableModule, avgModuleNarrativeV2, avgExecutableCapabilities, parseAvgRuntimeModuleV2 } from '../avg/executable-module'
import { buildAvgSystemGraphV1 } from '../avg/system-graph'
import { freezeProductMediaAsset } from './media-contracts'
import { parseOpenWorldEvolutionContent, validateOpenWorldEvolutionContent } from '../open-world/evolution-runtime'
import { parseOpenWorldContent, validateOpenWorldContent } from '../open-world/runtime'
import { parseTextOpenWorldModulesV1 } from '../open-world/modules'
import { deriveTextOpenWorldPlayerStatsFromModulesV1 } from '../open-world/player-stats'
import { parseTextOpenWorldRuntimePackageV1 } from '../open-world/runtime-package'
import { validateNarrativeContentGraph } from '../product/narrative-content'
import { parseTtrpgCampaignContentV1 } from '../ttrpg/campaign'
import { parseRulePackV1 } from '../ttrpg/rule-pack'
import {
  createTtrpgVerifiedContentViewV1,
  parseTtrpgRuntimeContentVersionedV1,
  verifyTtrpgFrozenContentHashesV1,
  type ProductRuntimePackageWithTtrpgV2,
  type ProductReleaseManifestWithTtrpgV2,
} from '../ttrpg/content-version'
import { validateTtrpgOpenNarrativeEnvelopeV1 } from '../ttrpg/open-narrative-envelope'
import { parseAiTownRuntimeContentV1 } from '../ai-town/runtime'
import { parseFrozenChatSourceV1 } from '../character-interaction/runtime'
import { parseFrozenChatNarrativeV1 } from '../character-interaction/narrative-contract'
import { isChatNarrativeShellV1 } from '../character-interaction/narrative-production'
import {
  NARRATIVE_BEAT_KINDS,
  NARRATIVE_MODULE_KINDS,
  NARRATIVE_NODE_KINDS,
  PRODUCTION_PRODUCT_KINDS_V1,
} from '../types'
import type {
  ProductMediaAsset,
  FrozenProductNarrativeNode,
  FrozenNarrativeBeat,
  FrozenNarrativeChoice,
  ProductionProductKindV1,
  ProductReleaseManifestV1,
  ProductRuntimePackageV1,
  ProductRuntimePackageV2,
  ProductReleaseManifestV2,
  AnyProductRuntimePackage,
  AnyProductReleaseManifest,
  ProductReleaseLineageV1,
  ProductSourcePlan,
  ConfirmedProductBriefV1,
  ProductSourceManifest,
  ProductWorldSourceSelectionV1,
  ProductWorldSourceSelection,
  TextOpenWorldCreatorReleaseSourceContractsV1,
  TextOpenWorldCreatorReleaseLineageV1,
} from '../types'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2, isSha256Hash } from './hash'
import {
  validateConfirmedProductBriefV1,
  validateProductReleaseLineageV1,
  validateProductSourceManifest,
  validateProductSourcePlan,
} from '../product/source-contracts'

const PRODUCT_TYPES = new Set<ProductionProductKindV1>(PRODUCTION_PRODUCT_KINDS_V1)

function isCreatorReleaseSourceContracts(
  value: ProductReleaseManifestV1['sourceContracts'],
): value is TextOpenWorldCreatorReleaseSourceContractsV1 {
  return 'schema' in value
    && value.schema === 'storyforge.text-open-world-creator-release-source-contracts'
}

export interface ProductProductionTerminalArtifactKeysV1 {
  runtimePackage: string
  qualityReport: string
}

/** Product-specific terminal Artifact names share one routing fact across the
 * scheduler and atomic adoption path. */
export function productProductionTerminalArtifactKeysV1(
  productType: ProductionProductKindV1,
): ProductProductionTerminalArtifactKeysV1 {
  return productType === 'text-open-world'
    ? {
        runtimePackage: 'text-open-world.runtime-package',
        qualityReport: 'text-open-world.quality-report',
      }
    : { runtimePackage: 'runtime.package', qualityReport: 'quality.report' }
}

const CAPABILITIES: Record<ProductionProductKindV1, string[]> = {
  'character-interaction': ['narrative', 'interaction'],
  'ai-town': ['narrative', 'interaction', 'town'],
  'text-adventure': ['narrative', 'interaction', 'adventure'],
  avg: ['narrative', 'presentation'],
  'text-open-world': ['narrative', 'interaction', 'adventure', 'openWorldEvolution', 'open-world'],
  ttrpg: ['narrative', 'ttrpg'],
}

const PRODUCT_MODULE_KEYS: Record<ProductionProductKindV1, string[]> = {
  'character-interaction': ['interaction'],
  'ai-town': ['interaction', 'town'],
  'text-adventure': ['interaction', 'adventure'],
  avg: ['presentation'],
  'text-open-world': ['interaction', 'adventure', 'openWorldEvolution', 'openWorld'],
  ttrpg: ['ttrpg'],
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_26e7e3b0f2449272958ee9b9", `[product-runtime-package] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const expected = [...keys].sort()
  const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_5b09b4d47c3d07b72d37d87e",`${sfDetailP02} 字段不符合合同: ${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function requiredText(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function optionalText(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string' || value.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return value.normalize('NFC')
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (!Number.isInteger(value) || Number(value) < minimum) fail(((sfDetailP05,sfDetailP12)=>new SfProjectCopyText("/source_7272c22575b1dafb8f2ea740",`${sfDetailP05} 必须是 >=${sfDetailP12} 的整数`,{p0:sfDetailP05,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(minimum)))
  return Number(value)
}

function stringArray(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP06} 必须是有界数组`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  const result = value.map((item, index) => requiredText(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (new Set(result).size !== result.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP07} 不能重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return result
}

function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = requiredText(value, label, 200)
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(result)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP08} 不是稳定 key`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}

function stableKeyArray(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000): string[] {
  const values = stringArray(value, label, maximum)
  return values.map((item, index) => stableKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
}

function parseFrozenNarrative(value: unknown): ProductRuntimePackageV1['narrative'] {
  const narrative = record(value, 'narrative')
  exactKeys(narrative, ['moduleKind', 'moduleTitle', 'entryNodeKey', 'nodes', 'beats', 'choices'], 'narrative')
  if (!NARRATIVE_MODULE_KINDS.includes(narrative.moduleKind as typeof NARRATIVE_MODULE_KINDS[number])) {
    fail(new SfProjectCopyText("/source_6bbc6416c821671ae3431c6d",'narrative.moduleKind 无效'))
  }
  if (!Array.isArray(narrative.nodes) || !Array.isArray(narrative.beats) || !Array.isArray(narrative.choices)
    || narrative.nodes.length > 10_000 || narrative.beats.length > 100_000 || narrative.choices.length > 100_000) {
    fail(new SfProjectCopyText("/source_b47c0f11af700be00ddad719",'narrative 内容无效或超出数量上限'))
  }
  const nodes: FrozenProductNarrativeNode[] = narrative.nodes.map((value, index) => {
    const node = record(value, `narrative.nodes[${index}]`)
    exactKeys(node, ['key', 'kind', 'title', 'summary', 'conditionJson', 'effectsJson', 'successorKeys'], `narrative.nodes[${index}]`)
    if (!NARRATIVE_NODE_KINDS.includes(node.kind as typeof NARRATIVE_NODE_KINDS[number])) {
      fail(((sfDetailP09)=>new SfProjectCopyText("/source_97c5f26df286bd20767c5d47",`narrative.nodes[${sfDetailP09}].kind 无效`,{p0:sfDetailP09}))(sfCopyParameter(index)))
    }
    return {
      key: stableKey(node.key, `narrative.nodes[${index}].key`),
      kind: node.kind as FrozenProductNarrativeNode['kind'],
      title: requiredText(node.title, `narrative.nodes[${index}].title`, 500),
      summary: optionalText(node.summary, `narrative.nodes[${index}].summary`, 20_000),
      conditionJson: requiredText(node.conditionJson, `narrative.nodes[${index}].conditionJson`, 64_000),
      effectsJson: requiredText(node.effectsJson, `narrative.nodes[${index}].effectsJson`, 64_000),
      successorKeys: stableKeyArray(node.successorKeys, `narrative.nodes[${index}].successorKeys`),
    }
  })
  const beats: FrozenNarrativeBeat[] = narrative.beats.map((value, index) => {
    const beat = record(value, `narrative.beats[${index}]`)
    exactKeys(beat, ['beatKey', 'nodeKey', 'kind', 'speakerKey', 'text', 'order'], `narrative.beats[${index}]`)
    if (!NARRATIVE_BEAT_KINDS.includes(beat.kind as typeof NARRATIVE_BEAT_KINDS[number])) {
      fail(((sfDetailP010)=>new SfProjectCopyText("/source_1ad7c0a1b216186156184072",`narrative.beats[${sfDetailP010}].kind 无效`,{p0:sfDetailP010}))(sfCopyParameter(index)))
    }
    return {
      beatKey: stableKey(beat.beatKey, `narrative.beats[${index}].beatKey`),
      nodeKey: stableKey(beat.nodeKey, `narrative.beats[${index}].nodeKey`),
      kind: beat.kind as FrozenNarrativeBeat['kind'],
      speakerKey: beat.speakerKey == null ? null : stableKey(beat.speakerKey, `narrative.beats[${index}].speakerKey`),
      text: requiredText(beat.text, `narrative.beats[${index}].text`, 20_000),
      order: integer(beat.order, `narrative.beats[${index}].order`),
    }
  })
  const choices: FrozenNarrativeChoice[] = narrative.choices.map((value, index) => {
    const choice = record(value, `narrative.choices[${index}]`)
    exactKeys(choice, [
      'choiceKey', 'sourceNodeKey', 'text', 'description', 'unavailableReason', 'targetNodeKey',
      'displayConditionJson', 'availableConditionJson', 'effectsJson', 'tags', 'order',
    ], `narrative.choices[${index}]`)
    return {
      choiceKey: stableKey(choice.choiceKey, `narrative.choices[${index}].choiceKey`),
      sourceNodeKey: stableKey(choice.sourceNodeKey, `narrative.choices[${index}].sourceNodeKey`),
      text: requiredText(choice.text, `narrative.choices[${index}].text`, 2_000),
      description: optionalText(choice.description, `narrative.choices[${index}].description`, 20_000),
      unavailableReason: optionalText(choice.unavailableReason, `narrative.choices[${index}].unavailableReason`, 20_000),
      targetNodeKey: stableKey(choice.targetNodeKey, `narrative.choices[${index}].targetNodeKey`),
      displayConditionJson: requiredText(choice.displayConditionJson, `narrative.choices[${index}].displayConditionJson`, 64_000),
      availableConditionJson: requiredText(choice.availableConditionJson, `narrative.choices[${index}].availableConditionJson`, 64_000),
      effectsJson: requiredText(choice.effectsJson, `narrative.choices[${index}].effectsJson`, 64_000),
      tags: stringArray(choice.tags, `narrative.choices[${index}].tags`, 100),
      order: integer(choice.order, `narrative.choices[${index}].order`),
    }
  })
  return {
    moduleKind: narrative.moduleKind as ProductRuntimePackageV1['narrative']['moduleKind'],
    moduleTitle: requiredText(narrative.moduleTitle, 'narrative.moduleTitle', 2_000),
    entryNodeKey: stableKey(narrative.entryNodeKey, 'narrative.entryNodeKey'),
    nodes,
    beats,
    choices,
  }
}

function productType(value: unknown): ProductionProductKindV1 {
  if (typeof value !== 'string' || !PRODUCT_TYPES.has(value as ProductionProductKindV1)) fail(new SfProjectCopyText("/source_16479b0a424d85bf539d915c",'productType 无效'))
  return value as ProductionProductKindV1
}

function worldResourceKey(value: unknown, label: string | SfProjectCopyFragment, version: 1 | 2): string {
  const key = requiredText(value, label, 1_000)
  if ((version === 1 ? !key.startsWith('world-release:') || /\s/.test(key) : !/^world-narrative:[a-f0-9]{64}$/.test(key))) fail(((sfDetailP011)=>new SfProjectCopyText("/source_eeb60552ce9731022ad968d4",`${sfDetailP011} 不是该版本的中立世界资源 key`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return key
}

function worldResourceKeyArray(value: unknown, label: string | SfProjectCopyFragment, version: 1 | 2): string[] {
  if (!Array.isArray(value) || value.length > 20_000) fail(((sfDetailP012)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP012} 必须是有界数组`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  const keys = value.map((item, index) => worldResourceKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), version))
  if (new Set(keys).size !== keys.length) fail(((sfDetailP013)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP013} 不能重复`,{p0:sfDetailP013}))(sfCopyParameter(label)))
  return keys.sort()
}

function validateTtrpg(value: unknown, sourceWorldHash: string): NonNullable<ProductRuntimePackageV1['ttrpg']> {
  const ttrpg = record(value, 'ttrpg')
  exactKeys(ttrpg, ['rulePack', 'campaign', 'compatibility'], 'ttrpg')
  const rulePack = record(ttrpg.rulePack, 'ttrpg.rulePack')
  exactKeys(rulePack, ['content', 'contentHash'], 'ttrpg.rulePack')
  if (!isSha256Hash(rulePack.contentHash)) fail(new SfProjectCopyText("/source_b087d645dcb0276715cb2605",'ttrpg.rulePack.contentHash 无效'))
  const ruleContent = parseRulePackV1(rulePack.content)
  const campaign = parseTtrpgCampaignContentV1(ttrpg.campaign, ruleContent)
  if (campaign.sourceWorld.contentHash !== sourceWorldHash || !isSha256Hash(campaign.sourceWorld.bundleHash)) {
    fail(new SfProjectCopyText("/source_789fcc2dff770d8c83ee525c",'ttrpg campaign 来源与 RuntimePackage 不一致'))
  }
  const compatibility = record(ttrpg.compatibility, 'ttrpg.compatibility')
  exactKeys(compatibility, ['runtimeProtocol', 'minimumPlayerVersion'], 'ttrpg.compatibility')
  if (compatibility.runtimeProtocol !== 1 || compatibility.minimumPlayerVersion !== 1) {
    fail(new SfProjectCopyText("/source_7ec1b6f7a2371204ca836e61",'ttrpg runtime compatibility 无效'))
  }
  return {
    rulePack: { content: ruleContent, contentHash: rulePack.contentHash },
    campaign,
    compatibility: { runtimeProtocol: 1, minimumPlayerVersion: 1 },
  }
}

export function parseProductWorldSourceSelectionV1(value: unknown): ProductWorldSourceSelectionV1 {
  if (record(value, 'sourceWorld.selection').version !== 1) fail(new SfProjectCopyText("/source_0d09478d11f081f7d56609d1",'V1 入口只接受旧版世界选择'))
  return parseProductWorldSourceSelection(value) as ProductWorldSourceSelectionV1
}

export function parseProductWorldSourceSelection(value: unknown): ProductWorldSourceSelection {
  const selection = record(value, 'sourceWorld.selection')
  exactKeys(selection, ['schema', 'version', 'productType', 'worldReferenceHash', 'resourceKeys', 'roleBindings'], 'sourceWorld.selection')
  if (selection.schema !== 'storyforge.product-world-source-selection' || (selection.version !== 1 && selection.version !== 2)) {
    fail(new SfProjectCopyText("/source_480c29cef55fb02601e83533",'source selection 版本无效'))
  }
  const selectedProduct = productType(selection.productType)
  if (selection.version === 2 && selectedProduct !== 'character-interaction' && selectedProduct !== 'avg') fail(new SfProjectCopyText("/source_936ef6e98b6e10ad53603d73",'此产品尚未登记叙事来源选择'))
  if (!isSha256Hash(selection.worldReferenceHash)) fail(new SfProjectCopyText("/source_7629ae50f88120265e8c64d0",'selection.worldReferenceHash 无效'))
  const resourceKeys = worldResourceKeyArray(selection.resourceKeys, 'selection.resourceKeys', selection.version)
  const roleRecord = record(selection.roleBindings, 'selection.roleBindings')
  if (Object.keys(roleRecord).length > 100) fail(new SfProjectCopyText("/source_640302b40b794e1c08982fa9",'selection.roleBindings 数量超限'))
  const allowed = new Set(resourceKeys)
  const roleBindings = Object.fromEntries(Object.entries(roleRecord).sort(([left], [right]) => left.localeCompare(right)).map(([role, rawKeys]) => {
    stableKey(role, `selection.roleBindings.${role}`)
    const keys = worldResourceKeyArray(rawKeys, `selection.roleBindings.${role}`, selection.version as 1 | 2)
    if (keys.some(key => !allowed.has(key))) fail(((sfDetailP014)=>new SfProjectCopyText("/source_b29cfd9eb69682182b6302d1",`selection.roleBindings.${sfDetailP014} 超出资源选择`,{p0:sfDetailP014}))(sfCopyParameter(role)))
    return [role, keys]
  }))
  return {
    schema: 'storyforge.product-world-source-selection',
    version: selection.version,
    productType: selectedProduct,
    worldReferenceHash: selection.worldReferenceHash,
    resourceKeys,
    roleBindings,
  } as ProductWorldSourceSelection
}

function validateInteraction(value: unknown): ProductRuntimePackageV1['interaction'] {
  const interaction = record(value, 'interaction') as unknown as NonNullable<ProductRuntimePackageV1['interaction']>
  if (interaction.playerKey !== 'player' || !Array.isArray(interaction.profiles) || !Array.isArray(interaction.sceneTemplates)) {
    fail(new SfProjectCopyText("/source_d61002398b2e9cc569658b50",'interaction 内容无效'))
  }
  const participantKeys = interaction.profiles.map(item => requiredText(item?.participantKey, 'participantKey', 500))
  if (!participantKeys.length || new Set(participantKeys).size !== participantKeys.length || !interaction.sceneTemplates.length) {
    fail(new SfProjectCopyText("/source_56f5b7227ba25ab507d5afd6",'interaction 至少需要唯一角色和场景'))
  }
  const participants = new Set(participantKeys)
  if (interaction.chatSource) parseFrozenChatSourceV1(interaction.chatSource, participantKeys, interaction.profiles.map(p => p.characterKey))
  if (interaction.chatCardCredits !== undefined) parseChatCharacterCardCreditsV1(interaction.chatCardCredits, interaction)
  if (interaction.chatExperienceInfo !== undefined) parseChatExperienceInfoV1(interaction.chatExperienceInfo)
  if (interaction.chatNarrative !== undefined) {
    if (!interaction.chatSource) fail(new SfProjectCopyText("/source_a54f45dcd7224606fc429023",'主动叙事情境缺少已确认资料'))
    parseFrozenChatNarrativeV1(interaction.chatNarrative, {source: interaction.chatSource, participantKeys,
      characterKeys: interaction.profiles.map(p => p.characterKey), sceneKeys: interaction.sceneTemplates.map(s => s.sceneKey)})
  }
  for (const scene of interaction.sceneTemplates) {
    requiredText(scene.sceneKey, 'sceneKey', 500)
    if (!Array.isArray(scene.participantKeys) || scene.participantKeys.some(key => !participants.has(key))) {
      fail(((sfDetailP015)=>new SfProjectCopyText("/source_cb9b423f530a78610571b537",`interaction 场景参与者无效:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(scene.sceneKey)))
    }
  }
  return structuredClone(interaction)
}

export interface ProductTtrpgProtocol2ReaderV1 {
  ttrpgProtocol: 2
}

export function parseProductRuntimePackageV1(value: string | unknown): ProductRuntimePackageV1
export function parseProductRuntimePackageV1(
  value: string | unknown, reader: ProductTtrpgProtocol2ReaderV1,
): ProductRuntimePackageWithTtrpgV2
export function parseProductRuntimePackageV1(
  value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1,
): ProductRuntimePackageWithTtrpgV2 {
  let raw: unknown = value
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { fail(new SfProjectCopyText("/source_e69d6032f72bf877d8ca8f95",'不是合法 JSON')) }
  }
  const pkg = record(raw, 'package')
  const selectedProduct = productType(pkg.productType)
  if (selectedProduct !== 'character-interaction' && (pkg.interaction as {chatSource?: unknown} | undefined)?.chatSource) {
    fail(new SfProjectCopyText("/source_57f8c5b50c4ba064ed2733da",'角色资料投影只属于角色聊天产品'))
  }
  if (selectedProduct !== 'character-interaction' && (pkg.interaction as {chatNarrative?: unknown} | undefined)?.chatNarrative !== undefined) fail(new SfProjectCopyText("/source_db0eb93d575e1fc99dcca5a9",'主动叙事情境只属于角色聊天产品'))
  const chatVisualDesign = (pkg.interaction as {chatVisualDesign?: unknown} | undefined)?.chatVisualDesign
  if (selectedProduct !== 'character-interaction' && chatVisualDesign !== undefined) fail(new SfProjectCopyText("/source_f25b962af5d0a7db49d7e557",'角色美术设计只属于角色聊天产品'))
  const chatMedia = (pkg.interaction as {chatMedia?: unknown} | undefined)?.chatMedia
  if (selectedProduct !== 'character-interaction' && (pkg.interaction as {chatCardCredits?: unknown} | undefined)?.chatCardCredits !== undefined) fail(new SfProjectCopyText("/source_027214ee0a516deda67bd3f7",'角色卡署名只属于角色聊天产品'))
  if (selectedProduct !== 'character-interaction' && (pkg.interaction as {chatExperienceInfo?: unknown} | undefined)?.chatExperienceInfo !== undefined) fail(new SfProjectCopyText("/source_1aa122b88d9ed39b6221af87",'聊天作品说明只属于角色聊天产品'))
  if (selectedProduct !== 'character-interaction' && chatMedia !== undefined) fail(new SfProjectCopyText("/source_cc5d5e659ab862b439759d63",'角色图片绑定只属于角色聊天产品'))
  const hasOptionalPresentation = (
    selectedProduct === 'ttrpg'
    || selectedProduct === 'ai-town'
    || selectedProduct === 'text-adventure'
    || selectedProduct === 'character-interaction'
  )
    && Object.prototype.hasOwnProperty.call(pkg, 'presentation')
  const hasTextOpenWorldVNext = selectedProduct === 'text-open-world'
    && Object.prototype.hasOwnProperty.call(pkg, 'textOpenWorldVNext')
  const textOpenWorldLegacyKeys = PRODUCT_MODULE_KEYS['text-open-world']
  const hasAnyTextOpenWorldLegacy = selectedProduct === 'text-open-world'
    && textOpenWorldLegacyKeys.some(key => Object.prototype.hasOwnProperty.call(pkg, key))
  const hasTextOpenWorldLegacy = selectedProduct === 'text-open-world'
    && textOpenWorldLegacyKeys.every(key => Object.prototype.hasOwnProperty.call(pkg, key))
  if (hasAnyTextOpenWorldLegacy !== hasTextOpenWorldLegacy) {
    fail(new SfProjectCopyText("/source_85f0fa6776e756efab7c061f",'text-open-world旧模块必须完整存在或完整省略'))
  }
  const hasTextOpenWorldPresentation = hasTextOpenWorldVNext
    && Object.prototype.hasOwnProperty.call(pkg, 'presentation')
  const productModuleKeys = hasTextOpenWorldVNext && !hasTextOpenWorldLegacy
    ? [] : PRODUCT_MODULE_KEYS[selectedProduct]
  exactKeys(pkg, [
    'schema', 'version', 'productType', 'definition', 'sourceWorld', 'narrative',
    ...productModuleKeys,
    ...(hasOptionalPresentation ? ['presentation'] : []),
    ...(hasTextOpenWorldPresentation ? ['presentation'] : []),
    ...(hasTextOpenWorldVNext ? ['textOpenWorldVNext'] : []),
  ], 'package')
  if (pkg.schema !== 'storyforge.product-runtime-package' || pkg.version !== 1) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))

  const definition = record(pkg.definition, 'definition')
  exactKeys(definition, [
    'productKey', 'title', 'description', 'enabledCapabilities', 'rulesetVersion', 'initialVariables',
  ], 'definition')
  const enabledCapabilities = stringArray(definition.enabledCapabilities, 'enabledCapabilities', 20)
  const expectedCapabilities = hasTextOpenWorldVNext
    ? hasTextOpenWorldLegacy
      ? [...CAPABILITIES[selectedProduct], 'textOpenWorldVNext', ...(hasTextOpenWorldPresentation ? ['presentation'] : [])]
      : ['narrative', 'textOpenWorldVNext', ...(hasTextOpenWorldPresentation ? ['presentation'] : [])]
    : hasOptionalPresentation
      ? [...CAPABILITIES[selectedProduct], 'presentation'] : CAPABILITIES[selectedProduct]
  if (enabledCapabilities.join(',') !== expectedCapabilities.join(',')) fail(new SfProjectCopyText("/source_09988b617a3cf7db772fb0be",'enabledCapabilities 与 productType 不一致'))
  const initialVariables = record(definition.initialVariables, 'initialVariables')
  canonicalProductProductionJsonV2(initialVariables)

  const sourceWorld = record(pkg.sourceWorld, 'sourceWorld')
  exactKeys(sourceWorld, ['contentHash', 'selection'], 'sourceWorld')
  if (!isSha256Hash(sourceWorld.contentHash)) fail(new SfProjectCopyText("/source_5e70a2d4575956c2fa227957",'sourceWorld.contentHash 无效'))
  const selection = parseProductWorldSourceSelection(sourceWorld.selection)
  if (selection.productType !== selectedProduct) {
    fail(new SfProjectCopyText("/source_75ee3479e0841f096e16ee8f",'source selection 与 package 来源不一致'))
  }

  // The product discriminator is validated before choosing narrative semantics.
  // Protocol-1 callers keep the exact original parser and canonical representation.
  const ttrpg = selectedProduct === 'ttrpg'
    ? reader?.ttrpgProtocol === 2
      ? parseTtrpgRuntimeContentVersionedV1(pkg.ttrpg, sourceWorld.contentHash, 2)
      : validateTtrpg(pkg.ttrpg, sourceWorld.contentHash)
    : undefined
  if (ttrpg?.campaign.version === 2) {
    const allowedResources = new Set(selection.resourceKeys)
    const sourceResources = [
      ...ttrpg.campaign.frozenWorldPredicateIndex.entries.flatMap(entry => [
        ...entry.sourceResourceRefs, ...entry.sourceFieldRefs.map(ref => ref.resourceKey),
      ]),
      ...ttrpg.campaign.entityBindings.flatMap(binding => [
        ...(binding.sourceResourceRef === null ? [] : [binding.sourceResourceRef]),
        ...binding.sourceFieldRefs.map(ref => ref.resourceKey),
      ]),
    ]
    if (sourceResources.some(key => !allowedResources.has(key))) {
      fail(new SfProjectCopyText("/source_b5af683381aecc90c1228f3e",'open 内容来源超出冻结的世界资源选择'))
    }
  }
  const narrative = parseFrozenNarrative(pkg.narrative)
  const chatInteraction = selectedProduct === 'character-interaction' ? validateInteraction(pkg.interaction) : null
  const graph = ttrpg?.campaign.version === 2
    ? validateTtrpgOpenNarrativeEnvelopeV1(
        narrative, new Set(ttrpg.campaign.characterTemplates.map(character => character.characterKey)),
      )
    : validateNarrativeContentGraph({
    entryNodeKey: narrative.entryNodeKey,
    nodes: narrative.nodes,
    beats: narrative.beats,
    choices: narrative.choices,
  })
  if (chatInteraction?.chatNarrative) {
    if (!isChatNarrativeShellV1(narrative, chatInteraction.chatNarrative)) fail(new SfProjectCopyText("/source_50e59decf6972f30547c08fd",'主动叙事情境导航不匹配，不能混入预设未来或秘密'))
  } else if (!graph.valid) fail(((sfDetailP016)=>new SfProjectCopyText("/source_c06b9b8e392ad7ee9c096763",`narrative 图无效:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(joinIssues(graph.errors))))

  const parsed: ProductRuntimePackageWithTtrpgV2 = {
    schema: 'storyforge.product-runtime-package',
    version: 1,
    productType: selectedProduct,
    definition: {
      productKey: requiredText(definition.productKey, 'productKey', 500),
      title: requiredText(definition.title, 'title', 2_000),
      description: optionalText(definition.description, 'description'),
      enabledCapabilities,
      rulesetVersion: integer(definition.rulesetVersion, 'rulesetVersion', 1),
      initialVariables: structuredClone(initialVariables),
    },
    sourceWorld: { contentHash: sourceWorld.contentHash, selection },
    narrative: structuredClone(narrative),
  }

  if ((!hasTextOpenWorldVNext || hasTextOpenWorldLegacy) && (selectedProduct === 'character-interaction' || selectedProduct === 'ai-town' || selectedProduct === 'text-adventure'
    || selectedProduct === 'text-open-world')) parsed.interaction = chatInteraction ?? validateInteraction(pkg.interaction)
  if (parsed.interaction?.chatSource && parsed.interaction.chatSource.worldReleaseHash !== sourceWorld.contentHash) {
    fail(new SfProjectCopyText("/source_19ffe044b7741151c3db86fe",'角色资料投影与发布包世界版本不一致'))
  }
  if ((!hasTextOpenWorldVNext || hasTextOpenWorldLegacy) && (selectedProduct === 'text-adventure' || selectedProduct === 'text-open-world')) {
    parsed.adventure = parseAdventureContent(pkg.adventure as never)
    if (selectedProduct === 'text-open-world' && parsed.adventure.version !== 1) {
      fail(new SfProjectCopyText("/source_f1be8ce7288634bb59794b0d",'text-open-world 仍只接受隔离的 Adventure V1，不能复用文字冒险 V2 私域状态'))
    }
    if (selectedProduct === 'text-adventure' && parsed.adventure.version === 2) {
      const narrativeNodes = new Map(narrative.nodes.map(node => [node.key, node]))
      for (const ending of parsed.adventure.endings) {
        const node = narrativeNodes.get(ending.narrativeNodeKey)
        if (!node || node.kind !== 'ending') fail(((sfDetailP017)=>new SfProjectCopyText("/source_f5bbe8dad6418c60cd30d93f",`Adventure V2 结局没有对应 ending 节点:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(ending.key)))
      }
    }
  }
  if (selectedProduct === 'avg' || hasOptionalPresentation || hasTextOpenWorldPresentation) {
    const presentation = record(pkg.presentation, 'presentation')
    if (!Array.isArray(presentation.assets)) fail(new SfProjectCopyText("/source_83dab8070fd943326c70c9e9",'presentation.assets 无效'))
    const content = parseAvgPresentationContent(presentation)
    const assets = presentation.assets.map((asset, index) => {
      const row = record(asset, `presentation.assets[${index}]`)
      if (!isSha256Hash(row.blobContentHash)) fail(((sfDetailP018)=>new SfProjectCopyText("/source_1cc5826a4d1718040e36ab31",`presentation.assets[${sfDetailP018}].blobContentHash 无效`,{p0:sfDetailP018}))(sfCopyParameter(index)))
      const frozen = freezeProductMediaAsset(row as unknown as ProductMediaAsset)
      if (frozen.contentHash !== row.blobContentHash) fail(((sfDetailP019)=>new SfProjectCopyText("/source_d3b1835ebae623b722da37b7",`presentation.assets[${sfDetailP019}] bytes hash 不一致`,{p0:sfDetailP019}))(sfCopyParameter(index)))
      return { ...frozen, blobContentHash: row.blobContentHash }
    })
    if (new Set(assets.map(asset => asset.assetKey)).size !== assets.length) fail(new SfProjectCopyText("/source_3318366d298a5441aed161ef",'presentation assetKey 重复'))
    const report = validateAvgPresentation({ content, beats: narrative.beats, assets })
    if (!report.valid) fail(((sfDetailP020)=>new SfProjectCopyText("/source_187b156828a632aa438b05d8",`presentation 无效:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(joinIssues(report.errors))))
    parsed.presentation = { ...content, assets }
  }
  if (selectedProduct === 'character-interaction' && (chatMedia !== undefined || parsed.presentation)) {
    if (!parsed.presentation || chatMedia === undefined) fail(new SfProjectCopyText("/source_1986d27bf5f19951e8c9de11",'角色图片目录与绑定必须同时存在'))
    if (parsed.presentation.cues.length) fail(new SfProjectCopyText("/source_9fcda9b1ee3768e8c23b4c62",'角色聊天图片不能执行预设节拍演出'))
    parsed.interaction!.chatMedia = parseChatMediaBindingsV1(chatMedia, parsed.interaction!, parsed.presentation.assets)
  }
  if (chatVisualDesign !== undefined) {
    if (!parsed.interaction?.chatMedia || !parsed.interaction.chatNarrative) fail(new SfProjectCopyText("/source_c074cbbc1f05935f8568572e",'角色美术设计缺少内容与消费槽'))
    const design = parseChatVisualDesignV1(chatVisualDesign), content = parsed.interaction
    const initial = content.chatNarrative!.initialSituation
    if (design.characters.length !== content.profiles.length || design.characters.some(character => !content.profiles.some(profile =>
      profile.characterKey === character.characterKey && profile.participantKey === character.participantKey && profile.name === character.name))
      || design.scene.sceneKey !== initial.sceneKey || design.scene.location !== initial.location || design.scene.timeLabel !== initial.timeLabel) fail(new SfProjectCopyText("/source_93c0123373700007ea307b58",'美术设计与发布角色或场景不一致'))
    content.chatVisualDesign = design
  }
  if (selectedProduct === 'text-open-world' && (!hasTextOpenWorldVNext || hasTextOpenWorldLegacy)) {
    const openWorldEvolution = parseOpenWorldEvolutionContent(pkg.openWorldEvolution)
    const report = validateOpenWorldEvolutionContent({
      content: openWorldEvolution,
      narrativeNodeKeys: narrative.nodes.map(node => node.key),
    })
    if (!report.valid) fail(((sfDetailP021)=>new SfProjectCopyText("/source_3a9d3de35732d7b713ee4633",`openWorldEvolution 无效:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(joinIssues(report.errors))))
    parsed.openWorldEvolution = openWorldEvolution
  }
  if (selectedProduct === 'text-open-world' && (!hasTextOpenWorldVNext || hasTextOpenWorldLegacy)) {
    const adventure = parsed.adventure
    if (!adventure || adventure.version !== 1) fail(new SfProjectCopyText("/source_ef123a08544caaf8652baa9a",'text-open-world 冒险兼容层必须是 V1'))
    const openWorld = parseOpenWorldContent(pkg.openWorld)
    const report = validateOpenWorldContent({
      content: openWorld,
      adventure,
      interactionProfiles: parsed.interaction!.profiles,
      interactionScenes: parsed.interaction!.sceneTemplates,
      openWorldEvolution: parsed.openWorldEvolution!,
      narrativeNodeKeys: narrative.nodes.map(node => node.key),
    })
    if (!report.valid) fail(((sfDetailP022)=>new SfProjectCopyText("/source_65c8a274f8080600f059a6b3",`openWorld 无效:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(joinIssues(report.errors))))
    parsed.openWorld = openWorld
  }
  if (hasTextOpenWorldVNext) {
    const textOpenWorldVNext = parseTextOpenWorldRuntimePackageV1(pkg.textOpenWorldVNext)
    const textOpenWorldModules = parseTextOpenWorldModulesV1(textOpenWorldVNext)
    deriveTextOpenWorldPlayerStatsFromModulesV1({
      modules: textOpenWorldModules,
      level: textOpenWorldModules.actors.player.build.initialLevel,
      attributes: textOpenWorldModules.actors.player.build.attributes,
      equippedItemKeyBySlot: { weapon: null, armor: null, accessory: null },
    })
    if (textOpenWorldVNext.sourceManifest.contentHash !== sourceWorld.contentHash
      || textOpenWorldVNext.metadata.rulesetVersion !== parsed.definition.rulesetVersion) {
      fail(new SfProjectCopyText("/source_92af3978aab672b9544331c2",'textOpenWorldVNext 与 ProductRuntimePackage 来源或规则版本不一致'))
    }
    // ProductRelease adoption reparses this package. Closing the product-local
    // slot references here makes every bound vNext asset trace to exactly one
    // frozen outer presentation asset, while unbound required slots retain the
    // non-empty fallback already enforced by the module parser.
    const boundSlotAssetKeys = textOpenWorldModules.presentation.mediaSlots
      .flatMap(slot => slot.assetKey == null ? [] : [slot.assetKey]).sort()
    const frozenAssetKeys = (parsed.presentation?.assets ?? []).map(asset => asset.assetKey).sort()
    if (boundSlotAssetKeys.join('|') !== frozenAssetKeys.join('|')) {
      fail(new SfProjectCopyText("/source_7a6bddb833635b03585dd1af",'textOpenWorldVNext 媒资槽与 ProductRuntimePackage 资产不闭合'))
    }
    parsed.textOpenWorldVNext = textOpenWorldVNext
  }
  if (selectedProduct === 'ttrpg') parsed.ttrpg = ttrpg
  if (selectedProduct === 'ai-town') parsed.town = parseAiTownRuntimeContentV1(pkg.town)
  return parsed
}

/** Inspect the exact outer protocol before dispatching; never fall back to V1. */
export function productProtocolVersion(value: string | unknown, schema: string): 1 | 2 {
  let raw: unknown = value
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { fail(new SfProjectCopyText("/source_e69d6032f72bf877d8ca8f95",'不是合法 JSON')) }
  }
  const envelope = record(raw, 'protocol')
  if (envelope.schema !== schema || (envelope.version !== 1 && envelope.version !== 2)) {
    fail(((sfDetailP023)=>new SfProjectCopyText("/source_c7998478e2f1eee02aa494d6",`${sfDetailP023} schema/version 不支持`,{p0:sfDetailP023}))(sfCopyParameter(schema)))
  }
  return envelope.version
}

/** Registered AVG carriers remain distinct from playable runtime capability. */
export function parseProductRuntimePackageV2(value: string | unknown): ProductRuntimePackageV2 {
  productProtocolVersion(value, 'storyforge.product-runtime-package')
  const pkg = record(typeof value === 'string' ? JSON.parse(value) : value, 'package')
  exactKeys(pkg, ['schema', 'version', 'productType', 'definition', 'sourceWorld', 'narrative', 'modules'], 'package V2')
  if (pkg.version !== 2 || pkg.productType !== 'avg') fail(new SfProjectCopyText("/source_ee4bce4dc4a504c7d9f8088c",'V2 只支持已声明的 AVG 载体'))
  if (!Array.isArray(pkg.modules) || pkg.modules.length > 1) fail(new SfProjectCopyText("/source_c201fe1d4013608b020fcee6",'V2 包含未登记模块或重复模块'))
  const modules = pkg.modules.map(value => record(value, new SfProjectCopyText("/source_dcbb8329f2338b29e622bb03",'AVG module')).version === 2 ? parseAvgRuntimeModuleV2(value) : parseAvgRuntimeModuleV1(value))
  const definition = record(pkg.definition, 'definition')
  exactKeys(definition, ['productKey', 'title', 'description', 'enabledCapabilities', 'rulesetVersion', 'initialVariables'], 'definition')
  const enabledCapabilities = stringArray(definition.enabledCapabilities, 'enabledCapabilities', 20)
  const executable = modules.find(module => module.version === 2)
  if (executable && definition.rulesetVersion !== executable.systemPlan.version) fail(new SfProjectCopyText("/source_fcec7cfa95e2ead3bc954c77",'AVG 规则版本未支持'))
  if (enabledCapabilities.join(',') !== (executable ? avgExecutableCapabilities(executable).join(',') : 'narrative')) fail(new SfProjectCopyText("/source_12e36837f388243d6c6f4616",'V2 启用了未登记能力'))
  const initialVariables = record(definition.initialVariables, 'initialVariables')
  canonicalProductProductionJsonV2(initialVariables)
  const sourceWorld = record(pkg.sourceWorld, 'sourceWorld')
  exactKeys(sourceWorld, ['contentHash', 'selection'], 'sourceWorld')
  if (!isSha256Hash(sourceWorld.contentHash)) fail(new SfProjectCopyText("/source_5e70a2d4575956c2fa227957",'sourceWorld.contentHash 无效'))
  const selection = parseProductWorldSourceSelection(sourceWorld.selection)
  if (selection.productType !== 'avg') fail(new SfProjectCopyText("/source_55274442fdf3750b0e0b3832",'source selection 与 V2 package 来源不一致'))
  const narrative = parseFrozenNarrative(pkg.narrative)
  const graph = validateNarrativeContentGraph({
    entryNodeKey: narrative.entryNodeKey, nodes: narrative.nodes, beats: narrative.beats, choices: narrative.choices,
  })
  if (!graph.valid) fail(((sfDetailP024)=>new SfProjectCopyText("/source_c06b9b8e392ad7ee9c096763",`narrative 图无效:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(joinIssues(graph.errors))))
  const beatsByKey = new Map(narrative.beats.map(beat => [beat.beatKey, beat]))
  for (const module of modules) {
    if (module.version === 2) {
      const compiled = buildAvgSystemGraphV1(module.systemPlan)
      if (canonicalProductProductionJsonV2(initialVariables) !== canonicalProductProductionJsonV2(compiled.initialVariables)
        || canonicalProductProductionJsonV2(narrative) !== canonicalProductProductionJsonV2(avgModuleNarrativeV2(module))) fail(new SfProjectCopyText("/source_ede39f2f791a5c2fce0dd1ae",'AVG 可执行规则、规范句与 narrative/初值不一致'))
      continue
    }
    if (module.lines.length !== narrative.beats.length
      || module.lines.some(line => {
        const beat = beatsByKey.get(line.lineKey)
        return !beat || beat.nodeKey !== line.sceneKey || beat.speakerKey !== line.speakerKey || beat.text !== line.text
      })) {
      fail(new SfProjectCopyText("/source_272900f5a1a088eae506ca0c",'AVG module lines 与规范 narrative 不一致'))
    }
    if (module.storyMode === 'linear' && narrative.choices.length) fail(new SfProjectCopyText("/source_b67333edf95e76fb66adf753",'linear AVG module 不得嵌入分支 choice'))
  }
  return {
    schema: 'storyforge.product-runtime-package', version: 2, productType: 'avg',
    definition: {
      productKey: requiredText(definition.productKey, 'productKey', 500),
      title: requiredText(definition.title, 'title', 2_000),
      description: optionalText(definition.description, 'description'), enabledCapabilities,
      rulesetVersion: integer(definition.rulesetVersion, 'rulesetVersion', 1),
      initialVariables: structuredClone(initialVariables),
    },
    sourceWorld: { contentHash: sourceWorld.contentHash, selection },
    narrative: structuredClone(narrative), modules,
  }
}

export function parseProductRuntimePackage(value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1): AnyProductRuntimePackage {
  return productProtocolVersion(value, 'storyforge.product-runtime-package') === 1
    ? (reader ? parseProductRuntimePackageV1(value, reader) : parseProductRuntimePackageV1(value)) : parseProductRuntimePackageV2(value)
}

/** Protocol support is distinct from runtime capability support. */
export function requirePlayableProductRuntimePackageV1(pkg: AnyProductRuntimePackage): ProductRuntimePackageV1 {
  if (pkg.version !== 1) fail(new SfProjectCopyText("/source_dfada43c3a0364077a32c71d",'V2 载体尚未登记可玩模块；不能启动运行或降级为 V1'))
  return parseProductRuntimePackageV1(pkg)
}

/** Native version-aware admission. An inert V2 carrier remains unplayable. */
export function requirePlayableProductRuntimePackage(pkg: AnyProductRuntimePackage): AnyProductRuntimePackage {
  if (pkg.version === 2 && !avgExecutableModule(pkg)) fail(new SfProjectCopyText("/source_dfada43c3a0364077a32c71d",'V2 载体尚未登记可玩模块；不能启动运行或降级为 V1'))
  return pkg
}

export function parseProductReleaseManifestV1(value: string | unknown): ProductReleaseManifestV1
export function parseProductReleaseManifestV1(value: string | unknown, reader: ProductTtrpgProtocol2ReaderV1): ProductReleaseManifestWithTtrpgV2
export function parseProductReleaseManifestV1(value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1): ProductReleaseManifestWithTtrpgV2 {
  const manifest = parseProductReleaseManifestAtVersion(value, 1, reader)
  if (manifest.version !== 1) fail(new SfProjectCopyText("/source_8609629626410fa51c050ff5",'ProductRelease V1 分派失败'))
  return manifest
}

export function parseProductReleaseManifestV2(value: string | unknown): ProductReleaseManifestV2 {
  const manifest = parseProductReleaseManifestAtVersion(value, 2)
  if (manifest.version !== 2) fail(new SfProjectCopyText("/source_532095ec7e1db06e20d5b9d5",'ProductRelease V2 分派失败'))
  return manifest
}

export function parseProductReleaseManifest(value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1): AnyProductReleaseManifest {
  return productProtocolVersion(value, 'storyforge.product-release') === 1
    ? (reader ? parseProductReleaseManifestV1(value, reader) : parseProductReleaseManifestV1(value)) : parseProductReleaseManifestV2(value)
}

function parseProductReleaseManifestAtVersion(value: string | unknown, version: 1 | 2, reader?: ProductTtrpgProtocol2ReaderV1): AnyProductReleaseManifest {
  let raw: unknown = value
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { fail(new SfProjectCopyText("/source_1979f19a60d023a29ba2a6a4",'Release v3 不是合法 JSON')) }
  }
  const manifest = record(raw, 'release')
  exactKeys(manifest, [
    'schema', 'version', 'productType', 'sourceWorldRelease', 'runtimePackage', 'packageHash',
    'productionProvenance', 'sourceContracts', 'releaseIdentityHash', 'lineage',
  ], 'release')
  if (manifest.schema !== 'storyforge.product-release' || manifest.version !== version) fail(new SfProjectCopyText("/source_a97e99a1eeb9b64b5e86b734",'ProductRelease schema/version 无效'))
  const selectedProduct = productType(manifest.productType)
  const sourceWorldRelease = record(manifest.sourceWorldRelease, 'sourceWorldRelease')
  exactKeys(sourceWorldRelease, ['contentHash'], 'sourceWorldRelease')
  if (!isSha256Hash(sourceWorldRelease.contentHash)) fail(new SfProjectCopyText("/source_af42bc545acb7d53fbbdedf6",'sourceWorldRelease.contentHash 无效'))
  const runtimePackage = version === 1
    ? (reader ? parseProductRuntimePackageV1(manifest.runtimePackage, reader) : parseProductRuntimePackageV1(manifest.runtimePackage))
    : parseProductRuntimePackageV2(manifest.runtimePackage)
  if (runtimePackage.productType !== selectedProduct
    || runtimePackage.sourceWorld.contentHash !== sourceWorldRelease.contentHash) fail(new SfProjectCopyText("/source_1c0ae1bfeae524764e006bc7",'Release v3 与 RuntimePackage 来源不一致'))
  if (!isSha256Hash(manifest.packageHash)) fail(new SfProjectCopyText("/source_e76ede06f6616f98544ea0fc",'packageHash 无效'))
  if (!isSha256Hash(manifest.releaseIdentityHash)) fail(new SfProjectCopyText("/source_47e24977cb1abaf590aa2c03",'releaseIdentityHash 无效'))

  const provenance = record(manifest.productionProvenance, 'productionProvenance')
  exactKeys(provenance, [
    'productionKey', 'buildNumber', 'buildManifestHash', 'rootTerminalReceiptHash',
  ], 'productionProvenance')
  if (!isSha256Hash(provenance.buildManifestHash) || !isSha256Hash(provenance.rootTerminalReceiptHash)) {
    fail(new SfProjectCopyText("/source_d2491c7d05599d40c8bb6130",'productionProvenance hash 无效'))
  }
  const productionProvenance: ProductReleaseManifestV1['productionProvenance'] = {
    productionKey: requiredText(provenance.productionKey, 'productionKey', 500),
    buildNumber: integer(provenance.buildNumber, 'buildNumber', 1),
    buildManifestHash: provenance.buildManifestHash,
    rootTerminalReceiptHash: provenance.rootTerminalReceiptHash,
  }
  if (avgExecutableModule(runtimePackage) && runtimePackage.definition.productKey !== productionProvenance.productionKey) fail(new SfProjectCopyText("/source_3bdc1b3de8e263339879c7e3",'AVG Release 产品身份与生产来源不一致'))
  const sourceContracts = record(manifest.sourceContracts, 'sourceContracts')
  const creatorSourceContracts = sourceContracts.schema
    === 'storyforge.text-open-world-creator-release-source-contracts'
  if (!creatorSourceContracts) {
    exactKeys(sourceContracts, ['sourcePlan', 'confirmedBrief', 'sourceManifest'], 'sourceContracts')
  }
  const lineage = record(manifest.lineage, 'lineage') as unknown as
    ProductReleaseLineageV1 | TextOpenWorldCreatorReleaseLineageV1
  if (runtimePackage.version === 2) {
    if (creatorSourceContracts || lineage.schema !== 'storyforge.product-release-lineage') {
      fail(new SfProjectCopyText("/source_d64992393e14b0c02c93f4b2",'V2 只接受共享 WorldRelease 来源合同与 lineage'))
    }
    return {
      schema: 'storyforge.product-release', version: 2, productType: 'avg',
      sourceWorldRelease: { contentHash: sourceWorldRelease.contentHash }, runtimePackage,
      packageHash: manifest.packageHash, productionProvenance,
      sourceContracts: {
        sourcePlan: sourceContracts.sourcePlan as ProductSourcePlan,
        confirmedBrief: sourceContracts.confirmedBrief as ConfirmedProductBriefV1,
        sourceManifest: sourceContracts.sourceManifest as ProductSourceManifest,
      },
      releaseIdentityHash: manifest.releaseIdentityHash, lineage,
    }
  }
  return {
    schema: 'storyforge.product-release',
    version: 1,
    productType: selectedProduct,
    sourceWorldRelease: { contentHash: sourceWorldRelease.contentHash },
    runtimePackage,
    packageHash: manifest.packageHash,
    productionProvenance,
    sourceContracts: creatorSourceContracts
      ? structuredClone(sourceContracts) as unknown as TextOpenWorldCreatorReleaseSourceContractsV1
      : {
          sourcePlan: sourceContracts.sourcePlan as ProductSourcePlan,
          confirmedBrief: sourceContracts.confirmedBrief as ConfirmedProductBriefV1,
          sourceManifest: sourceContracts.sourceManifest as ProductSourceManifest,
        },
    releaseIdentityHash: manifest.releaseIdentityHash,
    lineage,
  }
}

type ProductReleaseIdentityBodyV1 = Omit<ProductReleaseManifestWithTtrpgV2, 'releaseIdentityHash' | 'lineage'>

export async function productReleaseIdentityHashV1(body: ProductReleaseIdentityBodyV1): Promise<string> {
  return hashProductProductionValueV2(body)
}

export function verifyProductReleaseManifestV1(value: string | unknown): Promise<ProductReleaseManifestV1>
export function verifyProductReleaseManifestV1(value: string | unknown, reader: ProductTtrpgProtocol2ReaderV1): Promise<ProductReleaseManifestWithTtrpgV2>
export async function verifyProductReleaseManifestV1(value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1): Promise<ProductReleaseManifestWithTtrpgV2> {
  return verifyProductReleaseManifestBindings(reader ? parseProductReleaseManifestV1(value, reader) : parseProductReleaseManifestV1(value))
}

async function verifyProductReleaseManifestBindings<T extends AnyProductReleaseManifest>(manifest: T): Promise<T> {
  if (await hashProductProductionValueV2(manifest.runtimePackage) !== manifest.packageHash) fail(new SfProjectCopyText("/source_81e0e96d3519f7cc68c58484",'packageHash 校验失败'))
  if (manifest.productType === 'ttrpg' && manifest.runtimePackage.ttrpg) {
    await verifyTtrpgFrozenContentHashesV1(manifest.runtimePackage.ttrpg)
  }
  if (isCreatorReleaseSourceContracts(manifest.sourceContracts)) {
    if (manifest.version !== 1) fail(new SfProjectCopyText("/source_b4926912bb8309dc00ed6901",'V2 不接受未登记的 Creator 来源合同'))
    const { verifyTextOpenWorldCreatorReleaseManifestBindingsV1 } = await import(
      '../open-world/creator-release-contract'
    )
    // The creator contract belongs only to text-open-world. Reparse through the
    // legacy entry before handing it to that product; no open TTRPG cast or bypass.
    await verifyTextOpenWorldCreatorReleaseManifestBindingsV1(parseProductReleaseManifestV1(manifest))
    const { releaseIdentityHash, lineage: _lineage, ...identityBody } = manifest
    const expectedIdentity = await hashProductProductionValueV2(identityBody)
    if (releaseIdentityHash !== expectedIdentity || manifest.lineage.releaseHash !== expectedIdentity) {
      fail(new SfProjectCopyText("/source_b28a75b7bdb1ee61658a109b",'Creator Release identity或lineage hash不一致'))
    }
    return manifest
  }
  if (manifest.lineage.schema !== 'storyforge.product-release-lineage') {
    fail(new SfProjectCopyText("/source_c28271485e23126e866c61c3",'共享WorldRelease来源必须使用共享lineage'))
  }
  const sourcePlan = await validateProductSourcePlan(manifest.sourceContracts.sourcePlan)
  const selection = manifest.runtimePackage.sourceWorld.selection
  if (selection.version !== sourcePlan.worldReference.version) fail(new SfProjectCopyText("/source_1d6bcb0cf5f8d04c5bcfb227",'产品选择协议与冻结世界引用版本不一致'))
  if (sourcePlan.version === 2) {
    const roles = Object.fromEntries(Object.entries(selection.roleBindings).map(([key, values]) => [key, [...values].sort()]))
    if (await hashProductProductionValueV2([...selection.resourceKeys].sort()) !== await hashProductProductionValueV2(sourcePlan.exact.authorResourceKeys)
      || await hashProductProductionValueV2(roles) !== await hashProductProductionValueV2(sourcePlan.configuration.roleBindings)) {
      fail(new SfProjectCopyText("/source_2af4ce6f1a53dcad820bc8fb",'发布内容的精确选择或角色绑定与冻结计划不一致'))
    }
  }
  const confirmedBrief = await validateConfirmedProductBriefV1({
    brief: manifest.sourceContracts.confirmedBrief,
    sourcePlan,
  })
  const sourceManifest = await validateProductSourceManifest({
    sourceManifest: manifest.sourceContracts.sourceManifest,
    sourcePlan,
  })
  const lineage = await validateProductReleaseLineageV1(manifest.lineage)
  const { releaseIdentityHash, lineage: _lineage, ...identityBody } = manifest
  const expectedIdentity = await hashProductProductionValueV2(identityBody)
  if (releaseIdentityHash !== expectedIdentity || lineage.releaseHash !== expectedIdentity
    || lineage.productType !== manifest.productType
    || lineage.productInstanceKey !== sourcePlan.productInstanceKey
    || lineage.worldReferenceHash !== sourcePlan.worldReference.referenceHash
    || lineage.sourcePlanHash !== sourcePlan.planHash
    || lineage.sourceManifestHash !== sourceManifest.manifestHash
    || lineage.confirmedBriefHash !== confirmedBrief.confirmationHash
    || sourcePlan.worldReference.releaseHash !== manifest.sourceWorldRelease.contentHash
    || manifest.productionProvenance.productionKey !== sourcePlan.productInstanceKey
    || manifest.runtimePackage.sourceWorld.selection.worldReferenceHash
      !== sourcePlan.worldReference.referenceHash
    || manifest.runtimePackage.sourceWorld.selection.productType !== manifest.productType) {
    fail(new SfProjectCopyText("/source_eeb6508b011aa808ccb6748a",'Release v3 来源合同、身份或 lineage 链不一致'))
  }
  return manifest
}

/** Identity validation precedes all compatibility or mechanical projection. */
export async function verifyProductReleaseRuntimeViewV1(
  value: string | unknown,
  reader: ProductTtrpgProtocol2ReaderV1,
) {
  const rawManifest = await verifyProductReleaseManifestV1(value, reader)
  const rawRuntimePackage = rawManifest.runtimePackage
  return {
    rawManifest,
    rawRuntimePackage,
    validatedHashes: {
      packageHash: rawManifest.packageHash,
      releaseIdentityHash: rawManifest.releaseIdentityHash,
      ruleContentHash: rawRuntimePackage.ttrpg?.rulePack.contentHash ?? null,
    },
    runtimeView: rawRuntimePackage.ttrpg
      ? await createTtrpgVerifiedContentViewV1(rawRuntimePackage.ttrpg)
      : null,
  }
}

interface ProductReleaseManifestInputV1 {
  runtimePackage: ProductRuntimePackageV1
  productionProvenance: ProductReleaseManifestV1['productionProvenance']
  sourceContracts: {
    sourcePlan: ProductSourcePlan
    confirmedBrief: ConfirmedProductBriefV1
    sourceManifest: ProductSourceManifest
  }
  lineage: ProductReleaseLineageV1
}
type ProductReleaseManifestInputWithTtrpgV2 =
  Omit<ProductReleaseManifestInputV1, 'runtimePackage'> & { runtimePackage: ProductRuntimePackageWithTtrpgV2 }

export function createProductReleaseManifestV1(input: ProductReleaseManifestInputV1): Promise<ProductReleaseManifestV1>
export function createProductReleaseManifestV1(
  input: ProductReleaseManifestInputWithTtrpgV2, reader: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductReleaseManifestWithTtrpgV2>
export async function createProductReleaseManifestV1(
  input: ProductReleaseManifestInputWithTtrpgV2, reader?: ProductTtrpgProtocol2ReaderV1,
): Promise<ProductReleaseManifestWithTtrpgV2> {
  const runtimePackage = reader
    ? parseProductRuntimePackageV1(input.runtimePackage, reader)
    : parseProductRuntimePackageV1(input.runtimePackage)
  if (runtimePackage.productType === 'text-adventure' && runtimePackage.adventure) {
    assertAdventureRuntimeDiceSupportV1(runtimePackage.adventure)
  }
  const identityBody: ProductReleaseIdentityBodyV1 = {
    schema: 'storyforge.product-release',
    version: 1,
    productType: runtimePackage.productType,
    sourceWorldRelease: { contentHash: runtimePackage.sourceWorld.contentHash },
    runtimePackage,
    packageHash: await hashProductProductionValueV2(runtimePackage),
    productionProvenance: input.productionProvenance,
    sourceContracts: input.sourceContracts,
  }
  const releaseIdentityHash = await productReleaseIdentityHashV1(identityBody)
  if (input.lineage.releaseHash !== releaseIdentityHash) {
    fail(new SfProjectCopyText("/source_97a7cd154f4c66838b3a2a22",'lineage.releaseHash 与 Release identity 不一致'))
  }
  const manifest = {
    ...identityBody,
    releaseIdentityHash,
    lineage: input.lineage,
  }
  return reader
    ? verifyProductReleaseManifestV1(manifest, reader)
    : verifyProductReleaseManifestV1(manifest)
}

export async function verifyProductReleaseManifest(value: string | unknown, reader?: ProductTtrpgProtocol2ReaderV1): Promise<AnyProductReleaseManifest> {
  return verifyProductReleaseManifestBindings(parseProductReleaseManifest(value, reader))
}

export async function verifyProductReleaseManifestV2(value: string | unknown): Promise<ProductReleaseManifestV2> {
  return verifyProductReleaseManifestBindings(parseProductReleaseManifestV2(value))
}

export async function productReleaseIdentityHashV2(
  body: Omit<ProductReleaseManifestV2, 'releaseIdentityHash' | 'lineage'>,
): Promise<string> {
  return hashProductProductionValueV2(body)
}

export async function createProductReleaseManifestV2(input: {
  runtimePackage: ProductRuntimePackageV2
  productionProvenance: ProductReleaseManifestV2['productionProvenance']
  sourceContracts: ProductReleaseManifestV2['sourceContracts']
  lineage: ProductReleaseLineageV1
}): Promise<ProductReleaseManifestV2> {
  const runtimePackage = parseProductRuntimePackageV2(input.runtimePackage)
  const identityBody: Omit<ProductReleaseManifestV2, 'releaseIdentityHash' | 'lineage'> = {
    schema: 'storyforge.product-release', version: 2, productType: 'avg',
    sourceWorldRelease: { contentHash: runtimePackage.sourceWorld.contentHash }, runtimePackage,
    packageHash: await hashProductProductionValueV2(runtimePackage),
    productionProvenance: input.productionProvenance, sourceContracts: input.sourceContracts,
  }
  const releaseIdentityHash = await productReleaseIdentityHashV2(identityBody)
  if (input.lineage.releaseHash !== releaseIdentityHash) fail(new SfProjectCopyText("/source_34de1af7cb14baf49e1bcecb",'lineage.releaseHash 与 V2 Release identity 不一致'))
  return verifyProductReleaseManifestV2({ ...identityBody, releaseIdentityHash, lineage: input.lineage })
}
