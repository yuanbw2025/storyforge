import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText as sfRuntimeText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { applyTtrpgAuthoredScenarioV1, type TtrpgAuthoredScenarioV1 } from './scenario-authoring'
import type {
  FrozenRuntimeMediaAssetV2,
  ProductRuntimePackageV1,
  RulePackV1,
  TtrpgCampaignContentV1,
  TtrpgCharacterSheetV2,
  TtrpgCharacterTemplateV1,
  TtrpgProductionBriefV2,
  ProductWorldSourceSelection,
} from '../types'
import type { ProductProductionWorldSourceCatalogV2 as ProductWorldSourceCatalog } from '../product-production/world-source'
import {
  parseTtrpgCampaignContentV1,
  validateTtrpgCampaignForPublicationV1,
} from './campaign'
import { createRankLiteQuickCardsV2 } from './rank-lite-rule-pack'
import { evaluateRuleNumberExpressionV1, parseRulePackV1 } from './rule-pack'
import { createCompleteTtrpgCharacterSheetV2 } from './character-sheet'
import { resolveTtrpgCampaignDesignV2, validateTtrpgCampaignDesignLocksV2 } from './campaign-proposal'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_6a256dcbf9dea0176e476466", `[ttrpg-production-compiler] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function safeKey(value: string, fallback: string): string {
  const normalized = value.normalize('NFKD').replace(/[^A-Za-z0-9._:-]+/g, '-').replace(/^-|-$/g, '').slice(0, 160)
  return normalized || fallback
}

function productLocationKey(index: number): string {
  return `location.world.${String(index + 1).padStart(3, '0')}`
}

/** Bind governed production assets to stable TTRPG slots without changing slot identity. */
export function bindProductionMediaToTtrpgCampaignV1(
  value: TtrpgCampaignContentV1,
  assets: FrozenRuntimeMediaAssetV2[],
): TtrpgCampaignContentV1 {
  const campaign = structuredClone(value)
  if (!campaign.mediaManifest || !campaign.visualBible) return campaign
  const unbound = campaign.mediaManifest.slots.filter(slot => slot.assetKey == null)
  const compatible = (asset: FrozenRuntimeMediaAssetV2, slot: typeof unbound[number]) => {
    if (asset.kind === 'background' || asset.kind === 'cg') return slot.kind === 'scene' || slot.kind === 'map'
    if (asset.kind === 'character-pose') return slot.kind === 'character-portrait' || slot.kind === 'token'
    if (asset.kind === 'character-expression') return slot.kind === 'character-expression'
    if (asset.kind === 'ui') return ['map', 'token', 'item-icon', 'handout'].includes(slot.kind)
    return false
  }
  const used = new Set<string>()
  for (const asset of assets) {
    const tagged = unbound.find(slot => !used.has(slot.slotKey) && compatible(asset, slot)
      && (asset.characterTag === slot.targetRef || asset.sceneTag === slot.targetRef))
    const slot = tagged ?? unbound.find(candidate => !used.has(candidate.slotKey) && compatible(asset, candidate))
    if (!slot) continue
    slot.assetKey = asset.assetKey; used.add(slot.slotKey)
    const character = campaign.characterTemplates.find(item => item.characterKey === slot.targetRef)
    if (character && slot.kind === 'character-portrait') character.portraitAssetKey = asset.assetKey
    const visualCharacter = campaign.visualBible.characters.find(item => item.characterKey === slot.targetRef)
    if (visualCharacter && !visualCharacter.referenceAssetKeys.includes(asset.assetKey)) {
      visualCharacter.referenceAssetKeys.push(asset.assetKey)
    }
    const map = campaign.tabletop?.maps.find(item => item.mapKey === slot.targetRef)
    if (map && slot.kind === 'map') map.backgroundAssetKey = asset.assetKey
    const handout = campaign.handouts.find(item => item.handoutKey === slot.targetRef)
    if (handout && slot.kind === 'handout') handout.assetKey = asset.assetKey
  }
  return campaign
}

type Narrative = ProductRuntimePackageV1['narrative']

function resources(rulePack: RulePackV1, attributes: Record<string, number>): Record<string, number> {
  return Object.fromEntries(rulePack.resources.map(resource => {
    const maximum = evaluateRuleNumberExpressionV1(resource.maximumFormula, attributes)
    return [resource.key, resource.initialMode === 'maximum' ? maximum : resource.minimum]
  }))
}

function productionStartingProgression(input: {
  rulePack: RulePackV1
  startingLevelOrTier: string
  attributes: Record<string, number>
}): TtrpgCharacterSheetV2['rules']['progression'] {
  const model = input.rulePack.advancement.progressionModel
  const requested = input.startingLevelOrTier.trim()
  if (model === 'numeric-level') {
    const level = requested === '规则默认' ? 1 : Number(requested)
    const maximum = input.rulePack.advancement.maximumLevel
    if (!Number.isInteger(level) || level < 1 || level > maximum) {
      fail(((sfDetailP0)=>new SfProjectCopyText("/source_b92baac760ba903032b0edd3",`初始等级必须是 1～${sfDetailP0} 的整数`,{p0:sfDetailP0}))(sfCopyParameter(maximum)))
    }
    return { model: 'numeric-level', level, rankKey: null, experience: 0, unspentPoints: 0 }
  }
  if (model === 'rank') {
    const order = input.rulePack.advancement.rankOrder
    const rankKey = order[Number(input.attributes.rankPower) - 1]
      ?? (requested === '规则默认' ? order[0] : requested)
    if (!rankKey || !order.includes(rankKey)) fail(((sfDetailP02)=>new SfProjectCopyText("/source_00674ceca5259c0e6ad2aa69",`初始阶位必须属于 ${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(order.join('/'))))
    return { model: 'rank', level: null, rankKey, experience: 0, unspentPoints: 0 }
  }
  return { model, level: null, rankKey: null, experience: 0, unspentPoints: 0 }
}

function characterFromSeat(input: {
  locale?: LangCode
  seat: TtrpgProductionBriefV2['table']['seats'][number]
  characterPolicy: TtrpgProductionBriefV2['characters']
  index: number
  rulePack: RulePackV1
  sourceCatalog: Pick<ProductWorldSourceCatalog, 'characters'>
  confirmed: boolean
}): TtrpgCharacterTemplateV1 {
  const source = input.seat.sourceCharacterResourceKey == null ? null
    : input.sourceCatalog.characters.find(character => character.resourceKey === input.seat.sourceCharacterResourceKey) ?? null
  let attributes = Object.fromEntries(input.rulePack.attributes.map(attribute => [attribute.key, attribute.defaultValue]))
  if (input.rulePack.ruleSystemId === 'storyforge.rank-lite' && input.seat.characterMode === 'quick-card' && input.seat.rankTier) {
    const card = createRankLiteQuickCardsV2().find(candidate => candidate.tier === input.seat.rankTier)
    if (card) attributes = Object.fromEntries(input.rulePack.attributes.map(attribute => [
      attribute.key, card.attributes[attribute.key as keyof typeof card.attributes] ?? attribute.defaultValue,
    ]))
  }
  if (input.rulePack.advancement.progressionModel === 'rank' && input.seat.characterMode !== 'quick-card') {
    const order = input.rulePack.advancement.rankOrder ?? []
    const requestedTier = input.characterPolicy.startingLevelOrTier
    const rankIndex = order.indexOf(requestedTier)
    if (rankIndex >= 0 && Object.prototype.hasOwnProperty.call(attributes, 'rankPower')) {
      attributes.rankPower = rankIndex + 1
    }
  }
  const progression = productionStartingProgression({
    rulePack: input.rulePack,
    startingLevelOrTier: input.characterPolicy.startingLevelOrTier,
    attributes,
  })
  if (
    progression.model === 'numeric-level'
    && progression.level != null
    && Object.prototype.hasOwnProperty.call(attributes, 'level')
  ) {
    attributes.level = progression.level
  }
  const sourceRefs = source ? [source.resourceKey] : [`seat:${input.seat.seatKey}`]
  const name = input.seat.characterName || source?.name || ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_4b5c896bf8c66da0feb33842", `${sfRuntimeP0}角色`, {p0:sfRuntimeP0}))(`${(input.seat.label)}`)
  const description = source?.description || ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_262f1eb590d6b73ee7bb6ae1", `${sfRuntimeP0} 是由${sfRuntimeP1}的玩家角色。`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(name)}`,`${(input.seat.characterMode === 'manual' ? sfRuntimeText(input.locale, "/source_f5b324a2a6e519be5c930f68", '玩家手动完善') : input.seat.characterMode === 'quick-card' ? ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_3fc02854eca3e6c92232f612", `${sfRuntimeP0}级快速卡`, {p0:sfRuntimeP0}))(`${(input.seat.rankTier)}`) : sfRuntimeText(input.locale, "/source_0018ad60901d1d26aab93143", 'AI 按规则生成'))}`)
  const rank = attributes.rankPower ?? 1
  const template: Omit<TtrpgCharacterTemplateV1, 'characterSheet'> = {
    characterKey: source ? `character.world.${String(input.index + 1).padStart(3, '0')}`
      : safeKey(`pc.${input.seat.seatKey}`, `pc.${input.index + 1}`), name, description,
    seatKey: input.seat.seatKey, sourceRefs, role: 'player', controller: input.seat.controller, attributes,
    attributeMappings: Object.fromEntries(input.rulePack.attributes.map(attribute => [attribute.key, {
      value: attributes[attribute.key],
      derivationRule: source
        ? ((sfRuntimeP0,sfRuntimeP1,sfRuntimeP2) => sfRuntimeText(input.locale, "/source_96d6b119ba62569685e06ab5", `依据冻结世界角色 ${sfRuntimeP0} 的叙事定位，采用 ${sfRuntimeP1}@${sfRuntimeP2} 的作者确认映射。`, {p0:sfRuntimeP0,p1:sfRuntimeP1,p2:sfRuntimeP2}))(`${(source.name)}`,`${(input.rulePack.ruleSystemId)}`,`${(input.rulePack.ruleSystemVersion)}`)
        : ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_02158e14a7660731b3683f4f", `${sfRuntimeP0} 车卡采用冻结 RulePack 的合法初始值。`, {p0:sfRuntimeP0}))(`${(input.seat.characterMode)}`),
      sourceRefs, authorConfirmed: input.confirmed,
    }])),
    skills: Object.fromEntries(input.rulePack.actions.map((action, actionIndex) => [action.key, Math.max(0, rank + (actionIndex % 2))])),
    resources: resources(input.rulePack, attributes),
    itemKeys: input.rulePack.items.slice(0, Math.min(2, input.rulePack.items.length)).map(item => item.key),
    actionKeys: input.rulePack.actions.map(action => action.key), portraitAssetKey: null,
    playerProfile: {
      privateGoal: input.seat.privateGoal || sfRuntimeText(input.locale, "/source_be78f83dee51b16e30f8c75f", '与团队协作推进当前战役目标，同时保留角色自主决定权。'),
      secret: source ? ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_79fc313aa1d4e7896a933251", `与 ${sfRuntimeP0} 的冻结背景相关、需由 KP 按信息规则逐步揭示的私人信息。`, {p0:sfRuntimeP0}))(`${(source.name)}`) : sfRuntimeText(input.locale, "/source_4a999828dbebec3cc6ec801e", '由玩家与 KP 在 Session Zero 确认的私人信息。'),
      portrayal: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_8b9e2020407c94bb25d9f9ef", `${sfRuntimeP0}控制；行动必须遵守角色已知信息、资源、状态和规则限制。`, {p0:sfRuntimeP0}))(`${(input.seat.controller === 'ai' ? 'AI' : sfRuntimeText(input.locale, "/source_271684499104db94fee1e9d4", '真人'))}`),
    },
    gmProfile: null,
  }
  return {
    ...template,
    characterSheet: createCompleteTtrpgCharacterSheetV2({
      template,
      locale: input.locale,
      rulePack: input.rulePack,
      authoringMode: source ? 'world-conversion'
        : input.seat.characterMode === 'manual' ? 'manual'
          : input.seat.characterMode === 'ai-generated' ? 'ai' : 'guided',
      identity: {
        name,
        shortTermGoal: input.seat.privateGoal || template.playerProfile!.privateGoal,
        desires: [input.seat.privateGoal || template.playerProfile!.privateGoal],
      },
      progression,
    }),
  }
}

function npcTemplate(input: {
  locale?: LangCode
  source: ProductWorldSourceCatalog['characters'][number] | null
  index: number
  rulePack: RulePackV1
  campaign: TtrpgProductionBriefV2['campaign']
  confirmed: boolean
}): TtrpgCharacterTemplateV1 {
  const attributes = Object.fromEntries(input.rulePack.attributes.map((attribute, attributeIndex) => [
    attribute.key,
    Math.max(attribute.minimum, Math.min(attribute.maximum, attribute.defaultValue + (attributeIndex === input.index % input.rulePack.attributes.length ? 1 : 0))),
  ]))
  const progression = productionStartingProgression({
    rulePack: input.rulePack,
    startingLevelOrTier: input.rulePack.advancement.progressionModel === 'numeric-level'
      && Object.prototype.hasOwnProperty.call(attributes, 'level') ? String(attributes.level) : '规则默认',
    attributes,
  })
  const name = input.source?.name ?? sfRuntimeText(input.locale, "/source_219ccb92b0ce84dd5b868234", '核心对手')
  const description = input.source?.description || ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_8a96c7425ce257d2680a890d", `围绕“${sfRuntimeP0}”采取行动的关键 NPC。`, {p0:sfRuntimeP0}))(`${(input.campaign.coreConflict)}`)
  const sourceRefs = input.source ? [input.source.resourceKey] : ['product:generated-npc']
  const template: Omit<TtrpgCharacterTemplateV1, 'characterSheet'> = {
    characterKey: input.source ? `npc.world.${String(input.index + 1).padStart(3, '0')}` : `npc.generated.${input.index + 1}`,
    seatKey: null, name, description, sourceRefs, role: 'npc', controller: 'gm', attributes,
    attributeMappings: Object.fromEntries(input.rulePack.attributes.map(attribute => [attribute.key, {
      value: attributes[attribute.key], derivationRule: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_fd0c1b6e502c806e982d549a", `按 NPC 在“${sfRuntimeP0}”中的阻力职能映射。`, {p0:sfRuntimeP0}))(`${(input.campaign.coreConflict)}`),
      sourceRefs, authorConfirmed: input.confirmed,
    }])),
    skills: Object.fromEntries(input.rulePack.actions.map((action, actionIndex) => [action.key, 1 + actionIndex % 3])),
    resources: resources(input.rulePack, attributes), itemKeys: input.rulePack.items.slice(0, 1).map(item => item.key),
    actionKeys: input.rulePack.actions.map(action => action.key), portraitAssetKey: null,
    playerProfile: null,
    gmProfile: {
      objective: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_3e563726fd5c53b16f832929", `依照自身立场影响“${sfRuntimeP0}”的走向。`, {p0:sfRuntimeP0}))(`${(input.campaign.coreConflict)}`),
      leverage: input.source?.description || sfRuntimeText(input.locale, "/source_d3dbcd0929eaedef5ef2a4d2", '掌握一项能改变局部局势的资源、关系或情报。'),
      secret: sfRuntimeText(input.locale, "/source_b1e5bc100a4de85660037d06", '只有当玩家行动、证据或关系达到条件时才能揭示的关键信息。'),
      portrayal: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_c185d2267049b7df7a768ab4", `保持${sfRuntimeP0}的目标、知识边界和既有关系一致，不替玩家决定。`, {p0:sfRuntimeP0}))(`${(name)}`),
      escalation: sfRuntimeText(input.locale, "/source_c38414046503b3b6b252d5a5", '玩家失败时推进局势并附加代价；不封死关键线索，不凭空改写已提交事实。'),
    },
  }
  return {
    ...template,
    characterSheet: createCompleteTtrpgCharacterSheetV2({
      template,
      locale: input.locale,
      rulePack: input.rulePack,
      authoringMode: input.source ? 'world-conversion' : 'guided',
      identity: {
        name,
        shortTermGoal: template.gmProfile!.objective,
        desires: [template.gmProfile!.objective],
      },
      progression,
    }),
  }
}

/**
 * Compile the model-authored narrative graph and frozen nine-step Brief into a
 * complete CampaignPack. Nothing here is a fixed showcase campaign: scene,
 * branch, ending, character and source counts all come from the current Build.
 */
export function compileProductionTtrpgCampaignV2(input: {
  locale?: LangCode
  productionKey: string
  authoredScenario?: TtrpgAuthoredScenarioV1
  brief: TtrpgProductionBriefV2
  selection: ProductWorldSourceSelection
  narrative: Narrative
  sourceCatalog: Pick<ProductWorldSourceCatalog, 'characters' | 'locations' | 'artifacts' | 'storyArcs'>
  rulePack: RulePackV1
  worldContentHash: string
  worldSourceBundleHash: string
}): TtrpgCampaignContentV1 {
  const rulePack = parseRulePackV1(input.rulePack)
  const brief = input.brief
  const resolvedDesign = resolveTtrpgCampaignDesignV2(brief.campaignDesign)
  const effectiveCampaign = { ...brief.campaign, background: resolvedDesign.background, coreConflict: resolvedDesign.coreConflict }
  const sourceRef = `world:${input.worldContentHash}`
  if (input.narrative.nodes.length < 3) fail(new SfProjectCopyText("/source_4250c85c1ca46d82031d044b",'模型叙事不足以编译 CampaignPack'))
  const playerCharacters = brief.table.seats.map((seat, index) => characterFromSeat({
    locale: input.locale, seat, characterPolicy: brief.characters, index, rulePack, sourceCatalog: input.sourceCatalog,
    confirmed: brief.confirmations.numericMappings,
  }))
  const usedSourceKeys = new Set(brief.table.seats.flatMap(seat => seat.sourceCharacterResourceKey == null ? [] : [seat.sourceCharacterResourceKey]))
  const selectedCharacterKeys = new Set(input.selection.roleBindings.participants ?? [])
  const npcSources = input.sourceCatalog.characters.filter(character => (
    selectedCharacterKeys.has(character.resourceKey) && !usedSourceKeys.has(character.resourceKey)
  ))
  const npcs = (npcSources.length ? npcSources : [null]).slice(0, 8).map((source, index) => npcTemplate({
    locale: input.locale, source, index, rulePack, campaign: effectiveCampaign, confirmed: brief.confirmations.numericMappings,
  }))
  const characters = [...playerCharacters, ...npcs]
  const participantKeys = characters.map(character => character.characterKey)
  const investigationAction = rulePack.actions.find(action => action.effects.some(effect => effect.kind === 'check'))?.key
    ?? rulePack.actions[0]?.key ?? fail(new SfProjectCopyText("/source_db1db63941f4d2cbdbb25e64",'RulePack 缺少可用于场景的行动'))
  const actionKeys = rulePack.actions.map(action => action.key)
  const nonEndingNodes = input.narrative.nodes.filter(node => node.kind !== 'ending')
  const clueNodes = nonEndingNodes.length ? nonEndingNodes : input.narrative.nodes.slice(0, 1)
  const clueKeys = new Map<string, string>()
  const clues = clueNodes.map((node, clueIndex) => {
    const clueKey = safeKey(`clue.${node.key}`, `clue.${clueIndex + 1}`)
    clueKeys.set(node.key, clueKey)
    const required = clueIndex < Math.max(1, Math.min(clueNodes.length, brief.story.targetQuestCount))
    const pathCount = required ? Math.max(2, brief.story.clueRedundancy) : 1
    return {
      clueKey, title: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_1984d2173a349e8add55c05f", `${sfRuntimeP0}的线索`, {p0:sfRuntimeP0}))(`${(node.title)}`), description: node.summary,
      conclusionKey: safeKey(`conclusion.${node.key}`, `conclusion.${clueIndex + 1}`), required,
      discoveryPaths: Array.from({ length: pathCount }, (_, pathIndex) => {
        const pathNode = nonEndingNodes[(clueIndex + pathIndex) % nonEndingNodes.length]
        return {
          pathKey: `${clueKey}.path.${pathIndex + 1}`, sceneKey: pathNode.key,
          actionKey: actionKeys[pathIndex % actionKeys.length] ?? investigationAction,
          failForward: brief.story.failForward
            ? ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_b09dfc91c45df8da44c28c8b", `即使检定失败，也提供较弱信息并推进时间、风险或资源代价；不得永久封死“${sfRuntimeP0}”。`, {p0:sfRuntimeP0}))(`${(node.title)}`)
            : sfRuntimeText(input.locale, "/source_8888c6f2dfb9319d80801569", `失败后由 KP 给出新的可执行调查入口。`),
        }
      }),
      visibility: 'discoverable' as const, sourceRefs: [sourceRef],
    }
  })
  const locationResourceKeys = input.selection.roleBindings.locations ?? []
  for (const locationResourceKey of locationResourceKeys) {
    if (!input.sourceCatalog.locations.some(location => location.resourceKey === locationResourceKey)) {
      fail(((sfDetailP03)=>new SfProjectCopyText("/source_e4f7f97a5eb34eed7bc1e898",`冻结素材选择引用了不存在的地点:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(locationResourceKey)))
    }
  }
  const scenes = input.narrative.nodes.map((node, index) => {
    const locationResourceKey = locationResourceKeys[index % Math.max(1, locationResourceKeys.length)] ?? null
    const directClue = clueKeys.get(node.key)
    return {
      sceneKey: node.key, title: node.title,
      description: node.key === input.narrative.entryNodeKey ? `${resolvedDesign.opening}\n${node.summary}` : node.summary,
      locationKey: locationResourceKey == null ? null
        : productLocationKey(locationResourceKeys.indexOf(locationResourceKey)),
      participantKeys, clueKeys: directClue ? [directClue] : [], actionKeys,
      nextSceneKeys: [...node.successorKeys],
      failureForward: brief.story.failForward
        ? sfRuntimeText(input.locale, "/source_73cd9d58ce0601216d2c669e", `失败改变局势、消耗资源或增加危险，但保留至少一个进入后继场景的明确途径。`)
        : sfRuntimeText(input.locale, "/source_f206f91564c95240b5c132a0", '由 KP 根据当前事实提供替代行动。'),
      gmSecret: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_8a749be665bb82899f4812de", `本场只可依据已冻结背景、玩家行动和已满足的揭示条件推进；核心隐情围绕“${sfRuntimeP0}”。`, {p0:sfRuntimeP0}))(`${(resolvedDesign.coreConflict)}`),
      sourceRefs: [sourceRef],
      tabletopMapKey: brief.media.maps ? `map.${index + 1}` : null,
    }
  })
  const requiredConclusions = clues.filter(clue => clue.required).map(clue => clue.conclusionKey)
  const questCount = Math.max(1, Math.min(brief.story.targetQuestCount, Math.max(1, requiredConclusions.length)))
  const quests = Array.from({ length: questCount }, (_, index) => ({
    questKey: `quest.${index + 1}`,
    title: input.sourceCatalog.storyArcs[index]?.name ?? ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_9449f100c049950bf6420a8f", `${sfRuntimeP0} · 目标 ${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(brief.campaign.title)}`,`${(index + 1)}`),
    objective: input.sourceCatalog.storyArcs[index]?.description || brief.campaign.coreConflict,
    requiredConclusionKeys: requiredConclusions.filter((_, conclusionIndex) => conclusionIndex % questCount === index),
    failureForward: sfRuntimeText(input.locale, "/source_14fc1d8c9e60800442d20832", '任务受挫会改变代价、时间或阵营态度，但不会删除已经获得的线索、物品和成长记录。'),
  }))
  const endingNodes = input.narrative.nodes.filter(node => node.kind === 'ending')
  const terminalSceneKeys = scenes.filter(scene => scene.nextSceneKeys.length === 0).map(scene => scene.sceneKey)
  const endings = endingNodes.map((node, index) => ({
    endingKey: safeKey(`ending.${node.key}`, `ending.${index + 1}`),
    title: resolvedDesign.endingConcepts[index % resolvedDesign.endingConcepts.length] ?? node.title,
    requirements: [((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_9a90cf35e51b081a1bf6293c", `到达场景 ${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(node.key)}`), ...(requiredConclusions.length ? [((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_5b6faa37708447f051a31d77", `处理关键结论：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(requiredConclusions.join('、'))}`)] : [])],
    epilogue: `${resolvedDesign.endingConcepts[index % resolvedDesign.endingConcepts.length] ?? node.title}：${node.summary}`,
    trigger: {
      sceneKey: node.key,
      requiredConclusionKeys: index % 2 === 0 ? requiredConclusions : requiredConclusions.slice(0, Math.max(1, requiredConclusions.length - 1)),
      forbiddenConclusionKeys: [],
    },
  }))
  while (endings.length < 2) endings.push({
    endingKey: `ending.fail-forward.${endings.length + 1}`,
    title: resolvedDesign.endingConcepts[endings.length % resolvedDesign.endingConcepts.length]
      ?? (endings.length ? sfRuntimeText(input.locale, "/source_1684e71c3f9f54ae6a75b9c8", '付出代价后的延续') : sfRuntimeText(input.locale, "/source_95c5b55060b420e189531878", '暂时撤离')),
    requirements: [sfRuntimeText(input.locale, "/source_0127f342a9ae3884670ae54d", '由 KP 依据已提交事实、资源与关系判断触发')],
    epilogue: sfRuntimeText(input.locale, "/source_8335ae4958ad63ae1d57f02d", `冲突没有凭空消失；角色保留已获得的奖励、惩罚、物品和关系变化，后续场次可从这一结果继续。`),
    trigger: {
      sceneKey: terminalSceneKeys[endings.length % Math.max(1, terminalSceneKeys.length)] ?? scenes[scenes.length - 1]?.sceneKey ?? fail(new SfProjectCopyText("/source_4d9907c2491bf98fb18e0811",'Campaign 缺少终止场景')),
      requiredConclusionKeys: [], forbiddenConclusionKeys: [],
    },
  })
  const worldSourceRef = sourceRef
  const clockCount = Math.max(1, Math.min(3, Math.max(npcs.length, resolvedDesign.frontConcepts.length)))
  const clocks: NonNullable<TtrpgCampaignContentV1['clocks']> = Array.from({ length: clockCount }, (_, index) => {
    const npc = npcs[index % npcs.length]
    return ({
    clockKey: `clock.front.${index + 1}`,
    title: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_94ba11f05f26337662c2132a", `${sfRuntimeP0}的推进`, {p0:sfRuntimeP0}))(`${(npc.name)}`),
    description: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_b7fea0b41593bbd25bc82400", `${sfRuntimeP0}在玩家犹豫、失败或放弃代价时，持续推动“${sfRuntimeP1}”。`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(npc.name)}`,`${(brief.campaign.coreConflict)}`),
    initialValue: 0, maximum: 6,
    advanceTriggers: [
      {
        triggerKey: `clock.front.${index + 1}.failed-action`,
        sceneKey: scenes[index % scenes.length]?.sceneKey ?? null,
        actionKey: investigationAction, amount: 1,
        reason: sfRuntimeText(input.locale, "/source_d79a07c8264377ec481a22f9", '关键行动失败或玩家选择以时间换取信息时推进。'),
      },
      {
        triggerKey: `clock.front.${index + 1}.scene-pressure`,
        sceneKey: scenes[(index + 1) % scenes.length]?.sceneKey ?? null,
        actionKey: null, amount: 1,
        reason: sfRuntimeText(input.locale, "/source_9cbd2dd0aff521c4d0c194af", '场景压力被忽略或队伍主动撤退时推进。'),
      },
    ],
    onComplete: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_4aed8418df6b9577d9b9e79a", `${sfRuntimeP0}取得局部主动权；KP 必须落实可观察后果，但不得抹除已发现线索或已提交事实。`, {p0:sfRuntimeP0}))(`${(npc.name)}`),
    visibility: index === 0 ? 'party' as const : 'gm-only' as const,
    sourceRefs: [...new Set([...npc.sourceRefs, worldSourceRef])],
    })
  })
  const fronts: NonNullable<TtrpgCampaignContentV1['fronts']> = clocks.map((clock, index) => ({
    frontKey: `front.${index + 1}`, title: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_cf7a115c126037ae20fb795f", `${sfRuntimeP0}的企图`, {p0:sfRuntimeP0}))(`${(npcs[index]?.name ?? sfRuntimeText(input.locale, "/source_4ea064c4d27d36518a1b211e", '对手'))}`),
    goal: resolvedDesign.frontConcepts[index % resolvedDesign.frontConcepts.length]
      ?? npcs[index]?.gmProfile?.objective ?? resolvedDesign.coreConflict,
    participantKeys: [npcs[index]?.characterKey ?? npcs[0].characterKey], clockKeys: [clock.clockKey],
    escalation: [sfRuntimeText(input.locale, "/source_dd83db526416468e5459eb29", '试探并隐瞒真实意图'), sfRuntimeText(input.locale, "/source_7f61177c0d92027426df953c", '调动关系或资源制造压力'), sfRuntimeText(input.locale, "/source_19950258d9824435667235af", '公开行动并迫使玩家承担代价')],
    defeatConditions: [sfRuntimeText(input.locale, "/source_d6e7eb4c715d6826aba239a7", '玩家取得并正确运用关键结论'), sfRuntimeText(input.locale, "/source_86340ac1e829bb2c801b490f", '玩家改变关键关系或切断对手资源')],
    sourceRefs: [...new Set([...(npcs[index]?.sourceRefs ?? npcs[0].sourceRefs), worldSourceRef])],
  }))
  const secretCount = Math.max(1, Math.min(6, Math.max(clues.length, resolvedDesign.secretConcepts.length)))
  const secrets: NonNullable<TtrpgCampaignContentV1['secrets']> = Array.from({ length: secretCount }, (_, index) => {
    const clue = clues[index % clues.length]
    return ({
    secretKey: `secret.${index + 1}`, title: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_0c4e340b026e43f50191fd92", `隐情：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(clue.title)}`),
    truth: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_85925c56a8c453ca3a13b90d", `${sfRuntimeP0}；只有在满足线索揭示路径后，KP 才能把它作为确定事实公布。`, {p0:sfRuntimeP0}))(`${(resolvedDesign.secretConcepts[index % resolvedDesign.secretConcepts.length] ?? clue.description)}`),
    holderKeys: [npcs[index % npcs.length].characterKey], relatedClueKeys: [clue.clueKey],
    revealRule: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_7f2080be3007a4787407e2aa", `发现 ${sfRuntimeP0}，或由至少两条独立发现路径交叉验证后揭示。`, {p0:sfRuntimeP0}))(`${(clue.clueKey)}`),
    visibility: 'gm-only' as const, sourceRefs: [...new Set([...clue.sourceRefs, worldSourceRef])],
    })
  })
  const handouts = brief.media.handouts ? clues.map((clue, index) => ({
    handoutKey: `handout.${index + 1}`, title: clue.title, body: clue.description,
    revealClueKey: clue.clueKey, assetKey: null,
    fallbackText: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_dfe62465fcffa6b398c6334e", `文字讲义：${sfRuntimeP0}——${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(clue.title)}`,`${(clue.description)}`),
  })) : []
  const tabletop = brief.media.maps ? {
    maps: scenes.map((scene, sceneIndex) => ({
      mapKey: `map.${sceneIndex + 1}`, title: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_86d79e8954ffffff879022c0", `${sfRuntimeP0} · 桌面`, {p0:sfRuntimeP0}))(`${(scene.title)}`), width: 24, height: 18,
      backgroundAssetKey: null, fallbackDescription: scene.description,
      grid: { kind: 'zone' as const, cellSize: 1, distancePerCell: 1, unit: sfRuntimeText(input.locale, "/source_3382870bc4ada94e9371d9b2", '区域') },
      layers: [
        { layerKey: `map.${sceneIndex + 1}.terrain`, title: sfRuntimeText(input.locale, "/source_6e1e0b965917f024ddab63a7", '场景'), kind: 'terrain' as const, zIndex: 0, opacity: 1, gmOnly: false },
        { layerKey: `map.${sceneIndex + 1}.secrets`, title: sfRuntimeText(input.locale, "/source_709c3931e954ce96a3dfe2da", 'KP 标记'), kind: 'annotation' as const, zIndex: 10, opacity: 0.8, gmOnly: true },
      ],
      areas: [
        { areaKey: `map.${sceneIndex + 1}.entry`, title: sfRuntimeText(input.locale, "/source_3d3dfda68e5cf96c1b98bdf3", '进入区'), x: 0, y: 0, width: 30, height: 100, gmOnly: false },
        { areaKey: `map.${sceneIndex + 1}.focus`, title: sfRuntimeText(input.locale, "/source_b74189ba03c69254a50240c8", '核心区'), x: 30, y: 0, width: 40, height: 100, gmOnly: false },
        { areaKey: `map.${sceneIndex + 1}.secret`, title: sfRuntimeText(input.locale, "/source_6e143662fe54bebd4895dbb3", '隐藏区'), x: 70, y: 0, width: 30, height: 100, gmOnly: true },
      ],
      tokens: characters.map((character, characterIndex) => ({
        tokenKey: `map.${sceneIndex + 1}.token.${characterIndex + 1}`, entityKey: character.characterKey,
        x: Math.min(95, 10 + characterIndex * 8), y: character.role === 'player' ? 25 : 75, size: 1,
        controllerKey: character.role === 'player' ? character.characterKey : null, hidden: character.role === 'npc',
      })),
      fog: [{ fogKey: `map.${sceneIndex + 1}.fog.1`, title: sfRuntimeText(input.locale, "/source_58c33bec20784e3b014af50f", '未探索区域'), x: 70, y: 0, width: 30, height: 100 }],
    })),
  } : undefined
  const expressionBaselines = [
    { expressionKey: 'neutral', prompt: sfRuntimeText(input.locale, "/source_9677117950ee9b71e45cd118", '自然、专注的中性表情') },
    { expressionKey: 'joy', prompt: sfRuntimeText(input.locale, "/source_d82100843768834bc0cc830d", '符合角色性格的克制喜悦') },
    { expressionKey: 'concerned', prompt: sfRuntimeText(input.locale, "/source_2c3f786b42068bb0f20fb99e", '警觉、担忧但仍保持角色身份') },
    { expressionKey: 'angry', prompt: sfRuntimeText(input.locale, "/source_159944284498ac04d4e34a4d", '愤怒或决绝，保留相同五官、服装与标志物') },
  ]
  const locationKeys = [...new Set(scenes.flatMap(scene => scene.locationKey == null ? [] : [scene.locationKey]))]
  const visualBible: NonNullable<TtrpgCampaignContentV1['visualBible']> = {
    schema: 'storyforge.ttrpg-visual-bible', version: 1,
    style: {
      description: brief.media.visualStyle,
      medium: sfRuntimeText(input.locale, "/source_32dea0617fbb2e76c77820f1", '叙事跑团插画与可读桌面素材'),
      composition: sfRuntimeText(input.locale, "/source_25b09006d7f93aedfdf49cad", '场景优先保证空间关系，角色优先保证身份、轮廓和标志物跨图一致。'),
      colorPalette: [sfRuntimeText(input.locale, "/source_ec46294a824484aaa6ecebea", '主色延续冻结世界'), sfRuntimeText(input.locale, "/source_e4fa062b78e4d844d1f210b5", '高对比交互焦点'), sfRuntimeText(input.locale, "/source_94c51ef6aeb993b92ce070b9", '克制的危险警示色')],
      era: [...brief.campaign.genreTags, ...brief.campaign.tone].join('、') || sfRuntimeText(input.locale, "/source_dca13f42627739b8a10895fd", '冻结世界对应时代'),
      prohibitedElements: [...brief.safety.lines, sfRuntimeText(input.locale, "/source_1ed6270d9871e7794a4a1a1b", '现代品牌水印'), sfRuntimeText(input.locale, "/source_bb7f99261a59e7ed5c5fb896", '无来源角色替换'), sfRuntimeText(input.locale, "/source_8a9aacd3fc717b41d7b5c3ed", '破坏角色身份连续性的随机服装')],
      referenceLicense: brief.confirmations.mediaRights ? 'author-confirmed-runtime-generation-v1' : 'rights-review-required',
    },
    characters: characters.map(character => ({
      characterKey: character.characterKey,
      identityPrompt: `${character.name}。${character.characterSheet?.identity.appearance || character.description}`,
      silhouette: character.characterSheet?.identity.appearance || sfRuntimeText(input.locale, "/source_c4d3e0513a1d64762b257b22", '轮廓必须与首张确认立绘一致'),
      attire: character.characterSheet?.identity.occupation || sfRuntimeText(input.locale, "/source_9badf0252987cc8296ef5f49", '服装符合冻结世界、身份和当前场景'),
      markers: character.characterSheet?.identity.personalityTraits.slice(0, 4) ?? [],
      colorPalette: [sfRuntimeText(input.locale, "/source_9e488c596af4d3b60337a6da", '角色主色'), sfRuntimeText(input.locale, "/source_03a1cf964353a227b86d981d", '服装辅色'), sfRuntimeText(input.locale, "/source_73bf2180e05766f80ceafba1", '标志物强调色')], expressionBaselines,
      referenceAssetKeys: character.portraitAssetKey ? [character.portraitAssetKey] : [],
    })),
    locations: locationKeys.map(locationKey => {
      const sourceIndex = Number(locationKey.replace(/^location\.world\./, '')) - 1
      const sourceResourceKey = locationResourceKeys[sourceIndex]
      const source = input.sourceCatalog.locations.find(location => location.resourceKey === sourceResourceKey)
      return {
        locationKey,
        identityPrompt: `${source?.name ?? locationKey}。${source?.description || sfRuntimeText(input.locale, "/source_faa154418c7d0372bb2ba7cb", '严格依据冻结世界地点设定。')}`,
        architecture: source?.description || sfRuntimeText(input.locale, "/source_f9d439d4521f5df3dd363204", '建筑与空间关系遵循冻结世界'), weather: sfRuntimeText(input.locale, "/source_bb6523661ef8fb1c02886bda", '随当前场景但不改变地标身份'),
        timeOfDay: sfRuntimeText(input.locale, "/source_9ea21d57cf03a5e0447c9812", '随当前场景'), lighting: sfRuntimeText(input.locale, "/source_a8bc1809efe0c836523fcc5c", '保证角色、出口、交互物和危险区域清晰可辨'),
        anchors: [source?.name || locationKey, sfRuntimeText(input.locale, "/source_ba55fff071a3ab44b6825d71", '固定地标轮廓'), sfRuntimeText(input.locale, "/source_9920f0399bafb448ad61e9d4", '稳定空间入口与出口')], referenceAssetKeys: [],
      }
    }),
    provenancePolicy: {
      rightsPolicyVersion: 'storyforge-runtime-media-rights-v1',
      allowedSources: ['frozen-world-release', 'author-owned-reference', 'provider-generated'],
      requirePromptReceipt: true, requireHumanAdoptionForRelease: true,
    },
  }
  const productionRequired = brief.media.generationTiming !== 'background-during-play'
  const slots: NonNullable<TtrpgCampaignContentV1['mediaManifest']>['slots'] = []
  if (brief.media.sceneImages) scenes.forEach(scene => slots.push({
    slotKey: `scene.${scene.sceneKey}`, kind: 'scene', targetRef: scene.sceneKey, audience: 'party',
    productionRequired, assetKey: null, fallbackText: scene.description, altText: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_ff0e339642ae450ea1192c99", `${sfRuntimeP0}场景图`, {p0:sfRuntimeP0}))(`${(scene.title)}`),
    promptTemplate: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_188736745f033475ad4de8c1", `场景：${sfRuntimeP0}。${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(scene.title)}`,`${(scene.description)}`), width: 1536, height: 1024,
  }))
  if (brief.media.maps && tabletop) tabletop.maps.forEach(map => slots.push({
    slotKey: `map.${map.mapKey}`, kind: 'map', targetRef: map.mapKey, audience: 'party',
    productionRequired, assetKey: map.backgroundAssetKey, fallbackText: map.fallbackDescription,
    altText: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_89920dafe41ab93cbd971945", `${sfRuntimeP0}地图`, {p0:sfRuntimeP0}))(`${(map.title)}`), promptTemplate: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_60fb214eed2c01f540fc5ba5", `可读的跑团区域地图：${sfRuntimeP0}。${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(map.title)}`,`${(map.fallbackDescription)}`),
    width: 1536, height: 1024,
  }))
  if (brief.media.characterPortraits) characters.forEach(character => slots.push({
    slotKey: `portrait.${character.characterKey}`, kind: 'character-portrait', targetRef: character.characterKey,
    audience: 'party', productionRequired, assetKey: character.portraitAssetKey,
    fallbackText: character.characterSheet?.identity.appearance || character.description, altText: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_a5f889c8e892e74f0b20e846", `${sfRuntimeP0}角色立绘`, {p0:sfRuntimeP0}))(`${(character.name)}`),
    promptTemplate: visualBible.characters.find(item => item.characterKey === character.characterKey)!.identityPrompt,
    width: 1024, height: 1536,
  }))
  if (brief.media.characterExpressions) characters.forEach(character => expressionBaselines.forEach(expression => slots.push({
    slotKey: `expression.${character.characterKey}.${expression.expressionKey}`, kind: 'character-expression',
    targetRef: character.characterKey, audience: 'party', productionRequired, assetKey: null,
    fallbackText: `${character.name}：${expression.prompt}`, altText: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_e968e82b9d7eced28951b933", `${sfRuntimeP0}${sfRuntimeP1}表情`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(character.name)}`,`${(expression.expressionKey)}`),
    promptTemplate: `${visualBible.characters.find(item => item.characterKey === character.characterKey)!.identityPrompt}。${expression.prompt}`,
    width: 1024, height: 1536,
  })))
  if (brief.media.tokens) characters.forEach(character => slots.push({
    slotKey: `token.${character.characterKey}`, kind: 'token', targetRef: character.characterKey, audience: 'party',
    productionRequired, assetKey: null, fallbackText: character.name, altText: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_dd54443279a436c4a886d529", `${sfRuntimeP0}桌面 Token`, {p0:sfRuntimeP0}))(`${(character.name)}`),
    promptTemplate: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_e32e8c3999485cda2b7cdb3e", `${sfRuntimeP0}的俯视桌面 Token，透明背景，身份轮廓与角色视觉圣经一致。`, {p0:sfRuntimeP0}))(`${(character.name)}`), width: 512, height: 512,
  }))
  if (brief.media.itemIcons) rulePack.items.forEach(item => slots.push({
    slotKey: `item.${item.key}`, kind: 'item-icon', targetRef: item.key, audience: 'party', productionRequired,
    assetKey: null, fallbackText: item.description, altText: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_47fc858d9fee77c9d149068b", `${sfRuntimeP0}物品图标`, {p0:sfRuntimeP0}))(`${(item.name)}`),
    promptTemplate: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_c294fe5adefda574ca823048", `跑团物品图标：${sfRuntimeP0}。${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(item.name)}`,`${(item.description)}`), width: 512, height: 512,
  }))
  if (brief.media.handouts) handouts.forEach(handout => slots.push({
    slotKey: `handout.${handout.handoutKey}`, kind: 'handout', targetRef: handout.handoutKey, audience: 'party',
    productionRequired, assetKey: handout.assetKey, fallbackText: handout.fallbackText, altText: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_bae2e39b4376022f9386bfe6", `${sfRuntimeP0}手记`, {p0:sfRuntimeP0}))(`${(handout.title)}`),
    promptTemplate: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.locale, "/source_f9a03039e305ce35fd668a5c", `跑团 Handout：${sfRuntimeP0}。正文依据：${sfRuntimeP1}`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(handout.title)}`,`${(handout.body)}`), width: 1024, height: 1536,
  }))
  const mediaManifest: NonNullable<TtrpgCampaignContentV1['mediaManifest']> = {
    schema: 'storyforge.ttrpg-media-manifest', version: 1, slots,
    runtimePolicy: {
      enabled: brief.media.backgroundGeneration && brief.media.maximumGeneratedAssets > 0,
      networkPolicy: brief.media.backgroundGeneration ? 'any' : 'disabled',
      maximumSessionCostUsd: Math.min(100, Math.max(0, brief.media.maximumGeneratedAssets * 0.25)),
      maximumConcurrentRequests: 2, maximumAttempts: 3,
      maximumGeneratedAssets: brief.media.backgroundGeneration ? brief.media.maximumGeneratedAssets : 0,
      allowProviderFallback: true,
    },
  }
  const campaign: TtrpgCampaignContentV1 = {
    schema: 'storyforge.ttrpg-campaign', version: 1,
    campaignKey: safeKey(`campaign.${input.productionKey}`, 'campaign.production'),
    gmMode: brief.table.gmMode,
    title: brief.campaign.title, pitch: brief.campaign.premise,
    playerCount: { minimum: brief.table.seats.length, maximum: brief.table.seats.length },
    estimatedMinutes: brief.campaign.targetSessions * brief.campaign.targetSessionMinutes,
    tags: [...new Set([...brief.campaign.genreTags, ...brief.campaign.tone, 'production-campaign-v2'])],
    difficulty: brief.campaign.difficulty, contentWarnings: brief.safety.contentWarnings,
    sessionZero: {
      premise: brief.campaign.premise, consentChecklist: brief.safety.consentChecklist,
      lines: brief.safety.lines, veils: brief.safety.veils, pauseSignal: brief.safety.pauseSignal,
      openDoor: brief.safety.openDoor,
    },
    bible: {
      premise: brief.campaign.premise,
      background: resolvedDesign.background,
      coreConflict: resolvedDesign.coreConflict,
      themes: [...new Set([...brief.campaign.genreTags, ...brief.campaign.tone])],
      canonInvariants: [
        sfRuntimeText(input.locale, "/source_7d302309f082797ab04e80c2", '冻结 WorldRelease 的已知事实不得被临场叙述静默改写。'),
        sfRuntimeText(input.locale, "/source_391f86a1e9b93501f152b255", '规则结果、资源、物品、次数、奖励与惩罚只以确定性事件账本为准。'),
        ...brief.safety.lines.map(line => ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_31c77d7d8ef87ba50f7dd723", `内容边界：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(line)}`)),
      ],
      sourceRefs: [worldSourceRef],
    },
    clocks, fronts, secrets,
    designProvenance: {
      origin: brief.campaignDesign.origin,
      proposalKeys: brief.campaignDesign.proposals.map(proposal => proposal.proposalKey),
      baseProposalKey: brief.campaignDesign.selection.baseProposalKey,
      sectionSources: structuredClone(brief.campaignDesign.selection.sectionSources),
      lockedSections: [...brief.campaignDesign.selection.lockedSections],
      candidateHash: brief.campaignDesign.candidateEvidence?.candidateHash ?? null,
    },
    informationPolicy: structuredClone(brief.information),
    openingSceneKey: input.narrative.entryNodeKey, characterTemplates: characters, scenes, clues, quests,
    endings, handouts,
    advancementMilestones: quests.map((quest, index) => ({
      milestoneKey: `milestone.${index + 1}`, title: ((sfRuntimeP0) => sfRuntimeText(input.locale, "/source_081599b5ab4fb6c323d7fbca", `完成：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(quest.title)}`), award: rulePack.advancement.awardPerMilestone,
    })),
    tabletop: tabletop ?? null,
    visualBible, mediaManifest,
    sourceWorld: { contentHash: input.worldContentHash, bundleHash: input.worldSourceBundleHash },
  }
  const authored = input.authoredScenario ? applyTtrpgAuthoredScenarioV1(campaign, input.authoredScenario, rulePack, brief, input.locale) : campaign
  const parsed = parseTtrpgCampaignContentV1(authored, rulePack)
  const separator = input.locale && input.locale !== 'zh-CN' ? '\n' : '；'
  const report = validateTtrpgCampaignForPublicationV1(parsed, rulePack, input.locale)
  if (!report.valid) fail(((sfDetailP04)=>new SfProjectCopyText("/source_db210fb9e774d7edd821a876",`CampaignPack 发布预检失败:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(report.errors.join(separator))))
  const lockErrors = validateTtrpgCampaignDesignLocksV2({ design: brief.campaignDesign, campaign: parsed, locale: input.locale })
  if (lockErrors.length) fail(((sfDetailP05)=>new SfProjectCopyText("/source_fdd259d48ee341145bc79d56",`战役提案锁定内容未保持:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(lockErrors.join(separator))))
  return parsed
}
