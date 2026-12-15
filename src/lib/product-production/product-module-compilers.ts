import { formatProjectCopyText as sfRuntimeText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseAdventureContent } from '../adventure/runtime'
import { parseAiTownRuntimeContentV1 } from '../ai-town/runtime'
import { assertPreparedChatPrivateCharactersV1, chatProjectionResourcesV1, readPreparedChatSourceProjectionViewV1 } from '../character-interaction/source-projection'
import {chatPrivateCharacterKeysV1} from '../character-interaction/private-character'
import type {ChatCharacterCardCreditsV1} from '../character-interaction/card-credits'
import {composeChatRoleVoiceRulesV1, formatChatRoleProfileV1, validateChatRoleProfilesForSourceV1} from '../character-interaction/role-profile'
import {validateChatSourceUnitSetForProjectionV1} from '../character-interaction/source-unit-authorization'
import {compileChatSourceUnitKnowledgeV1} from '../character-interaction/source-unit-runtime'
import type { FrozenChatSourceProjectionV1 } from '../types/character-interaction'
import type { FrozenChatNarrativeV1 } from '../types/chat-narrative'
import { parseFrozenChatNarrativeV1 } from '../character-interaction/narrative-contract'
import {createChatPersonaV1} from '../character-interaction/persona-source'
import { canonicalStringify } from '../agent/run/hash'
import type {
  AdventureContentV1,
  FrozenInteractionCharacterProfile,
  FrozenInteractionSceneTemplate,
  ProductProductionBriefV3,
  ProductRuntimePackageV1,
  AiTownRuntimeContentV1,
} from '../types'
import type { ProductProductionWorldSourceCatalogV2 as ProductWorldSourceCatalog } from './world-source'

export interface ProductModuleCompilerInputV1 {
  brief: ProductProductionBriefV3
  narrative: ProductRuntimePackageV1['narrative']
  /** Selected, author-confirmed initial situation; required by chat settings v3. */
  chatNarrative?: FrozenChatNarrativeV1
  sourceCatalog?: Pick<ProductWorldSourceCatalog,
    'storySources' | 'characters' | 'relationships' | 'locations' | 'artifacts' | 'loreEntries' | 'storyArcs' | 'chatSourceProjection'>
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_844c1fae07b70d0d3cadbe46", `[product-module-compiler] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function pad(index: number): string {
  return String(index + 1).padStart(3, '0')
}

function sources(input: ProductModuleCompilerInputV1) {
  const result = input.narrative.nodes.filter(node => node.kind !== 'ending')
  if (!result.length) fail(new SfProjectCopyText("/source_68a6732720d9aee01faa89b7",'产品玩法模块需要至少一个非结局节点'))
  return result
}

function endings(input: ProductModuleCompilerInputV1) {
  const result = input.narrative.nodes.filter(node => node.kind === 'ending')
  if (!result.length) fail(new SfProjectCopyText("/source_6b1ad9dd0ae78a4fa7475f9e",'叙事图没有可达结局'))
  return result
}

function participants(input: Pick<ProductModuleCompilerInputV1, 'brief'>): string[] {
  const keys = interactionCharacterKeys(input).slice(0, 8)
  return keys.length ? keys.map((_, index) => `participant.${pad(index)}`) : ['participant.001']
}

function interactionCharacterKeys(input: Pick<ProductModuleCompilerInputV1, 'brief'>): string[] {
  return [...(input.brief.source.selection.roleBindings.characters
    ?? input.brief.source.selection.roleBindings.participants
    ?? input.brief.source.selection.roleBindings.residents ?? []), ...chatPrivateCharacterKeysV1(input.brief.characterChat)]
}

function characterKey(input: Pick<ProductModuleCompilerInputV1, 'brief'>, index: number): string {
  const key = interactionCharacterKeys(input)[index]
  if (key == null) return `generated:participant.${pad(index)}`
  // AI Town residents already carry the immutable WorldRelease resource key.
  // Preserve that same portable identity in the interaction profile so the
  // runtime can prove which resident a participant represents after export,
  // import, refresh and device transfer.
  return input.brief.intent.productType === 'ai-town' || (input.brief.characterChat && input.brief.characterChat.version !== 1) ? key : `character:${index + 1}`
}

function selectedRows<T extends { resourceKey: string }>(
  rows: readonly T[] | undefined,
  resourceKeys: readonly string[],
): T[] {
  if (!rows?.length || !resourceKeys.length) return []
  const byKey = new Map(rows.map(row => [row.resourceKey, row]))
  return resourceKeys.flatMap(resourceKey => {
    const row = byKey.get(resourceKey)
    return row ? [row] : []
  })
}

function selectedCharacters(input: ProductModuleCompilerInputV1) {
  return selectedRows(input.sourceCatalog?.characters,
    input.brief.source.selection.roleBindings.characters
      ?? input.brief.source.selection.roleBindings.participants
      ?? input.brief.source.selection.roleBindings.residents ?? [])
}

function selectedLocations(input: ProductModuleCompilerInputV1) {
  return selectedRows(input.sourceCatalog?.locations,
    input.brief.source.selection.roleBindings.locations
      ?? input.brief.source.selection.roleBindings.regions ?? [])
}

function selectedArtifacts(input: ProductModuleCompilerInputV1) {
  return selectedRows(input.sourceCatalog?.artifacts,
    input.brief.source.selection.roleBindings.items
      ?? input.brief.source.selection.roleBindings.artifacts ?? [])
}

function selectedStoryArcs(input: ProductModuleCompilerInputV1) {
  return selectedRows(input.sourceCatalog?.storyArcs,
    input.brief.source.selection.roleBindings.quests
      ?? input.brief.source.selection.roleBindings.issues
      ?? input.brief.source.selection.roleBindings.ending ?? [])
}

function selectedStorySources(input: ProductModuleCompilerInputV1) {
  return selectedRows(input.sourceCatalog?.storySources,
    input.brief.source.selection.roleBindings.ending
      ?? input.brief.source.selection.roleBindings.story ?? [])
}

export function compileAiTownModuleV1(input: ProductModuleCompilerInputV1): AiTownRuntimeContentV1 {
  if (input.brief.intent.productType !== 'ai-town' || !input.brief.aiTown) {
    fail(new SfProjectCopyText("/source_d7a7f75ae3ff4cd0d1a6ae7e",'AI 小镇 compiler 需要 AiTownProductionBriefV1'))
  }
  const brief = input.brief.aiTown
  const sourceCharacters = selectedCharacters(input).slice(0, 8)
  if (sourceCharacters.length < 4) fail(new SfProjectCopyText("/source_cf693425251087ce63074c30",'AI 小镇需要 4..8 名冻结来源居民'))
  const selectedWorldLocations = selectedLocations(input).slice(0, brief.town.majorLocationTarget)
  const fallbackLocations = [
    { name: sfRuntimeText(input.brief.instructionLocale, "/source_88c5f79c1d2c974ab9678540", '归来广场'), description: sfRuntimeText(input.brief.instructionLocale, "/source_d2958b079393b2754750a840", '居民交换消息、共同吃饭和举行小型活动的公共空间。') },
    { name: sfRuntimeText(input.brief.instructionLocale, "/source_032876c3e54197ce06e61227", '灯火工坊'), description: sfRuntimeText(input.brief.instructionLocale, "/source_ee05e250a0817e9d373c8a90", '共同项目的工作地点，也容纳日常修补与手作。') },
    { name: sfRuntimeText(input.brief.instructionLocale, "/source_d7b8a459a85ba615b1b55787", '山坡住区'), description: sfRuntimeText(input.brief.instructionLocale, "/source_bcea109a961a27b3d460e60d", '安静的住宅区，保留独处、拜访和邻里照料的边界。') },
    { name: sfRuntimeText(input.brief.instructionLocale, "/source_ad0e07816de4ba68ffc9cce2", '旧路茶屋'), description: sfRuntimeText(input.brief.instructionLocale, "/source_f7a845238ba3e02b1b4217ea", '连接原作过去与当下生活的休息处。') },
  ]
  const locationCount = Math.max(4, brief.town.majorLocationTarget)
  const locations: AiTownRuntimeContentV1['map']['locations'] = Array.from({ length: locationCount }, (_, index) => {
    const source = selectedWorldLocations[index] ?? fallbackLocations[index % fallbackLocations.length]
    return {
      key: `town.location.${pad(index)}`,
      title: source.name,
      description: source.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_683fef3c4c8f253ee2ff96c4", `后日谈共同体中的${sfRuntimeP0}。`, {p0:sfRuntimeP0}))(`${(source.name)}`),
      parentKey: null,
      x: 15 + (index % 2) * 55,
      y: 18 + Math.floor(index / 2) * 55,
      capacity: Math.max(4, sourceCharacters.length + 1),
      openSlots: ['morning', 'late-morning', 'noon', 'afternoon', 'evening', 'midnight'],
      tags: [selectedWorldLocations[index] ? 'world-grounded' : 'product-private', index === 0 ? 'public' : index === 2 ? 'home' : 'work'],
    }
  })
  const routes: AiTownRuntimeContentV1['map']['routes'] = locations.slice(1).map((location, index) => ({
    key: `town.route.${pad(index)}`,
    fromLocationKey: locations[0].key,
    toLocationKey: location.key,
    bidirectional: true,
    travelSlots: 1,
  }))
  const sourceByResourceKey = new Map(sourceCharacters.map((character, index) => [character.resourceKey, index]))
  const residents: AiTownRuntimeContentV1['residents'] = sourceCharacters.map((character, index) => {
    const home = locations[(index + 2) % locations.length]
    const work = locations[(index + 1) % locations.length]
    const locationAt = (offset: number) => locations[(index + offset) % locations.length].key
    return {
      residentKey: `town.resident.${pad(index)}`,
      sourceCharacterResourceKey: character.resourceKey,
      name: character.name,
      summary: character.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_9467a0e44a32218f8c225948", `${sfRuntimeP0}从原作结局走入了新的日常。`, {p0:sfRuntimeP0}))(`${(character.name)}`),
      migrationReason: ((sfRuntimeP0,sfRuntimeP1) => sfRuntimeText(input.brief.instructionLocale, "/source_d081f9e904f9f8c0b36801c0", `${sfRuntimeP0}在原作结束三个月后，因为“${sfRuntimeP1}”来到这里，并保留原有身份、关系与责任。`, {p0:sfRuntimeP0,p1:sfRuntimeP1}))(`${(character.name)}`,`${(brief.town.premise)}`),
      identityLocks: [character.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_674c252b8d8c0c3c3a64836b", `${sfRuntimeP0}的冻结原作身份`, {p0:sfRuntimeP0}))(`${(character.name)}`), ...input.brief.intent.requiredFacts].slice(0, 20),
      voiceRules: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_31a9dc40241eb0cf6968ed79", `保持${sfRuntimeP0}的原作经历、立场和独立意志；可以拒绝玩家；不得泄露自己不知道的秘密。`, {p0:sfRuntimeP0}))(`${(character.name)}`),
      homeLocationKey: home.key,
      workLocationKey: work.key,
      schedule: [
        { slot: 'morning', locationKey: home.key, activity: sfRuntimeText(input.brief.instructionLocale, "/source_fd0d7fb7a784d5cfe1bd8970", '整理住处与自己的计划') },
        { slot: 'late-morning', locationKey: work.key, activity: sfRuntimeText(input.brief.instructionLocale, "/source_756e105cd0a833c403133c9d", '处理个人工作与长期愿望') },
        { slot: 'noon', locationKey: locationAt(0), activity: sfRuntimeText(input.brief.instructionLocale, "/source_b34d262a0ffe17296131b87a", '在公共空间吃饭或短暂交谈') },
        { slot: 'afternoon', locationKey: work.key, activity: sfRuntimeText(input.brief.instructionLocale, "/source_7593039587393963a2fc10f9", '继续工作或参与共同建设') },
        { slot: 'evening', locationKey: locationAt(0), activity: sfRuntimeText(input.brief.instructionLocale, "/source_de8d6f250de7eef06e9bc767", '与邻里交流或独自休息') },
        { slot: 'midnight', locationKey: home.key, activity: sfRuntimeText(input.brief.instructionLocale, "/source_745844372272b9b36ba02615", '休息并整理当天经历') },
      ],
      startingKnowledge: [{
        factKey: `town.fact.identity.${pad(index)}`,
        statement: character.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_20e4c932ba1f10cf58ef7666", `${sfRuntimeP0}知道自己的原作经历与身份。`, {p0:sfRuntimeP0}))(`${(character.name)}`),
        visibility: 'private',
      }, {
        factKey: 'town.fact.arrival',
        statement: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_9da6a41109b7fb458f1bd2a7", `原作结束约 ${sfRuntimeP0} 天后，居民开始在这里共同生活。`, {p0:sfRuntimeP0}))(`${(brief.continuity.elapsedDays)}`),
        visibility: 'public',
      }],
      goals: [sfRuntimeText(input.brief.instructionLocale, "/source_6f1472fa4f30cec399b5d17a", `在不否定过去的前提下建立新的日常`), ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_54b31095d57a236a93e8f846", `关心${sfRuntimeP0}会如何影响共同体`, {p0:sfRuntimeP0}))(`${(brief.management.sharedProjectConcept)}`)],
    }
  })
  const sourceRelationships = (input.sourceCatalog?.relationships ?? []).filter(relationship => (
    sourceByResourceKey.has(relationship.fromCharacterResourceKey)
    && sourceByResourceKey.has(relationship.toCharacterResourceKey)
  ))
  const relationships: AiTownRuntimeContentV1['relationships'] = sourceRelationships.flatMap((relationship, index) => {
    const fromIndex = sourceByResourceKey.get(relationship.fromCharacterResourceKey)!
    const toIndex = sourceByResourceKey.get(relationship.toCharacterResourceKey)!
    const forward = {
      key: `town.relationship.${pad(index)}.forward`,
      fromResidentKey: residents[fromIndex].residentKey,
      toResidentKey: residents[toIndex].residentKey,
      trust: 50, intimacy: 35, wariness: 15,
      reason: relationship.description || relationship.label || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_fee768e250e10c7905e09b1c", `冻结关系：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(relationship.relationType)}`),
      evidenceRefs: [relationship.resourceKey],
    }
    return relationship.isBidirectional ? [forward, { ...forward, key: `town.relationship.${pad(index)}.reverse`, fromResidentKey: forward.toResidentKey, toResidentKey: forward.fromResidentKey }] : [forward]
  })
  if (!relationships.length) {
    residents.forEach((resident, index) => relationships.push({
      key: `town.relationship.generated.${pad(index)}`,
      fromResidentKey: resident.residentKey,
      toResidentKey: residents[(index + 1) % residents.length].residentKey,
      trust: 45, intimacy: 25, wariness: 20,
      reason: sfRuntimeText(input.brief.instructionLocale, "/source_3e117c85ca8b8acb68cc8759", '这是产品私域的谨慎起始关系；需要通过共同经历继续生长。'), evidenceRefs: [],
    }))
  }
  residents.forEach((resident, index) => relationships.push({
    key: `town.relationship.player.${pad(index)}`,
    fromResidentKey: resident.residentKey,
    toResidentKey: 'player',
    trust: 40,
    intimacy: 15,
    wariness: 25,
    reason: sfRuntimeText(input.brief.instructionLocale, "/source_4b93b8bdfc52d9a7b36bd544", '玩家刚加入共同体，关系需要通过可观察经历建立。'),
    evidenceRefs: [],
  }))
  const lifeThreads: AiTownRuntimeContentV1['lifeThreads'] = residents.map((resident, index) => ({
    key: `town.thread.${pad(index)}`, ownerResidentKey: resident.residentKey,
    title: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_3d0bbaa9fbb7db719c04c4f2", `${sfRuntimeP0}的新生活`, {p0:sfRuntimeP0}))(`${(resident.name)}`), description: resident.goals[0], initialStage: index < 2 ? 'active' : 'dormant',
    locationKeys: [resident.homeLocationKey, resident.workLocationKey ?? locations[0].key],
    participantKeys: [resident.residentKey, residents[(index + 1) % residents.length].residentKey],
  }))
  const communalEventSeeds: AiTownRuntimeContentV1['eventSeeds'] = [{
    key: 'town.event.morning-routine', category: 'ambient', title: sfRuntimeText(input.brief.instructionLocale, "/source_e667575f42e18c7dafe8366f", '寻常的早晨'),
    summary: sfRuntimeText(input.brief.instructionLocale, "/source_79805143e995918791db8413", '居民按自己的习惯开始一天，细小变化会留下可观察的痕迹。'), intensity: 1,
    minimumDay: 1, cooldownDays: 1, eligibleSlots: ['morning'], locationKeys: locations.map(location => location.key),
    participantKeys: residents.map(resident => resident.residentKey), lifeThreadKeys: [],
  }, {
    key: 'town.event.shared-work', category: 'community', title: sfRuntimeText(input.brief.instructionLocale, "/source_53a290ebe7927a342fc6a679", '共同建设日'),
    summary: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_3bada5721fdd5f0ba9bbca6c", `居民围绕“${sfRuntimeP0}”提出不同意见并决定是否协作。`, {p0:sfRuntimeP0}))(`${(brief.management.sharedProjectConcept)}`), intensity: 3,
    minimumDay: 2, cooldownDays: 3, eligibleSlots: ['late-morning', 'afternoon'], locationKeys: [locations[1].key],
    participantKeys: residents.map(resident => resident.residentKey), lifeThreadKeys: lifeThreads.slice(0, 3).map(thread => thread.key),
  }, {
    key: 'town.event.old-memory-friction', category: 'resident-friction', title: sfRuntimeText(input.brief.instructionLocale, "/source_1f5650c500ca5e3dcbb16a2d", '过去留下的分歧'),
    summary: sfRuntimeText(input.brief.instructionLocale, "/source_7b7eb1bf0ccf67ce78edcc7c", '一件日常小事触及原作经历，两名居民可能选择沟通、回避或坚持自己的立场。'), intensity: 2,
    minimumDay: 3, cooldownDays: 4, eligibleSlots: ['noon', 'evening'], locationKeys: [locations[0].key],
    participantKeys: residents.slice(0, 2).map(resident => resident.residentKey), lifeThreadKeys: lifeThreads.slice(0, 2).map(thread => thread.key),
  }, {
    key: 'town.event.small-festival', category: 'festival', title: sfRuntimeText(input.brief.instructionLocale, "/source_6e06709ef7361e5fef9f7445", '小镇纪念日'),
    summary: sfRuntimeText(input.brief.instructionLocale, "/source_740e44d0c8abecd51aa5b9c9", '居民用各自的方式纪念过去，也讨论共同体接下来想成为什么。'), intensity: 4,
    minimumDay: 7, cooldownDays: 14, eligibleSlots: ['afternoon', 'evening'], locationKeys: [locations[0].key],
    participantKeys: residents.map(resident => resident.residentKey), lifeThreadKeys: lifeThreads.map(thread => thread.key),
  }]
  const residentEventSeeds: AiTownRuntimeContentV1['eventSeeds'] = residents.map((resident, index) => {
    const thread = lifeThreads[index]
    const counterpart = residents[(index + 1) % residents.length]
    return {
      key: `town.event.resident-opportunity.${pad(index)}`,
      category: 'resident-opportunity',
      title: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_99959d43ecf000a8bfa8a727", `${sfRuntimeP0}想推进一件自己的事`, {p0:sfRuntimeP0}))(`${(resident.name)}`),
      summary: ((sfRuntimeP0,sfRuntimeP1,sfRuntimeP2) => sfRuntimeText(input.brief.instructionLocale, "/source_42ede0ac0ad5d95e6ce82dd3", `${sfRuntimeP0}正围绕“${sfRuntimeP1}”尝试跨出一小步；${sfRuntimeP2}可能参与，但两人都保留自己的立场。`, {p0:sfRuntimeP0,p1:sfRuntimeP1,p2:sfRuntimeP2}))(`${(resident.name)}`,`${(thread.title)}`,`${(counterpart.name)}`),
      intensity: index % 3 === 2 ? 3 : 2,
      minimumDay: 2 + index,
      cooldownDays: 4 + (index % 3),
      eligibleSlots: index % 2 === 0 ? ['late-morning', 'afternoon'] : ['noon', 'evening'],
      locationKeys: [...new Set(thread.locationKeys)],
      participantKeys: [...new Set([resident.residentKey, counterpart.residentKey])],
      lifeThreadKeys: [thread.key],
    } satisfies AiTownRuntimeContentV1['eventSeeds'][number]
  })
  const eventSeeds = [...communalEventSeeds, ...residentEventSeeds]
  const storyEvidence = [...selectedStorySources(input), ...selectedStoryArcs(input)].slice(0, 20)
  return parseAiTownRuntimeContentV1({
    schema: 'storyforge.ai-town-runtime-content', version: 1,
    title: brief.town.title, premise: brief.town.premise, elapsedCanonDays: brief.continuity.elapsedDays,
    player: { ...brief.player },
    canonLocks: storyEvidence.length ? storyEvidence.map((source, index) => ({ key: `town.canon.${pad(index)}`, statement: source.description || source.name, evidenceRefs: [source.resourceKey] })) : [{ key: 'town.canon.author-confirmed', statement: input.brief.source.startingPoint.summary, evidenceRefs: input.brief.source.startingPoint.sourceRefs }],
    residents, relationships, map: { locations, routes, playerHomeLocationKey: locations[2]?.key ?? locations[0].key },
    lifeThreads, eventSeeds,
    clock: { slots: [...brief.clock.slots], actionsPerDay: brief.clock.actionsPerDay },
    offline: { enabled: brief.autonomy.offlineEnabled, maximumDays: brief.autonomy.offlineMaximumDays },
    economy: {
      resources: brief.management.resourceKeys.map((key, index) => ({ key, title: [sfRuntimeText(input.brief.instructionLocale, "/source_52bb423ed41a2837b89c1286", '材料'), sfRuntimeText(input.brief.instructionLocale, "/source_1f492c077cd42919b9426965", '食材'), sfRuntimeText(input.brief.instructionLocale, "/source_6a386f9ca3e2a3becc703e88", '照料')][index] ?? key, initial: 3, maximum: 99 })),
      startingMoney: brief.management.startingMoney, startingEnergy: 80, maximumEnergy: 100,
      sharedProject: { key: 'town.project.shared', title: brief.management.sharedProjectConcept, description: sfRuntimeText(input.brief.instructionLocale, "/source_ead5939340cdbfe0199e438b", '共同建设会改变地点用途、居民日程和未来事件条件。'), targetProgress: 100, milestoneLocationKey: locations[1].key },
    },
    cadence: { dailyIntensityBudget: 6, highIntensityStreakLimit: 2, rareCrisisCooldownDays: 14 },
    safety: { boundaries: brief.safety.boundaries, majorChangeKinds: ['death-or-permanent-incapacity', 'marriage-or-family', 'permanent-departure', 'major-facility-change', 'world-rule-change'], romance: brief.continuity.romance },
  })
}

function choiceMap(input: ProductModuleCompilerInputV1) {
  const result = new Map<string, ProductRuntimePackageV1['narrative']['choices']>()
  for (const choice of input.narrative.choices) {
    result.set(choice.sourceNodeKey, [...(result.get(choice.sourceNodeKey) ?? []), choice])
  }
  return result
}

export function compileInteractionModulesV1(input: ProductModuleCompilerInputV1) {
  const chat = input.brief.characterChat
  const participantKeys = chat?.mode === 'single' ? participants(input).slice(0,1) : participants(input)
  const sourceCharacters = selectedCharacters(input)
  const projected = chat && chat.version !== 1 ? compileReviewedChatSource(input, participantKeys) : null
  const profiles: FrozenInteractionCharacterProfile[] = participantKeys.map((participantKey, index) => {
    const frozenCharacterKey = characterKey(input, index)
    const sourceCharacter = sourceCharacters[index]
    const settings = chat?.characters.find(c=>c.sourceKey===sourceCharacter?.resourceKey)
    const spoken = input.narrative.beats.filter(beat => beat.speakerKey === frozenCharacterKey)
      .slice(0, 12).map(beat => beat.text)
    const reviewedVoice = projected ? composeChatRoleVoiceRulesV1(projected.voices[index], settings?.voiceRules ?? '', projected.roleProfiles[index], input.brief.instructionLocale) : ''
    return {
      participantKey, characterKey: frozenCharacterKey,
      name: projected?.names[index] ?? sourceCharacter?.name ?? ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_eb68852030e93bdb3d38bc95", `产品角色 ${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(index + 1)}`),
      roleLabel: index === 0 ? sfRuntimeText(input.brief.instructionLocale, "/source_702eea892b2f187ee3ed1428", '核心互动角色') : sfRuntimeText(input.brief.instructionLocale, "/source_eaebc4b164b9362b799b4d5c", '相关角色'),
      voiceRules: projected ? reviewedVoice
        : ((sfRuntimeP0,sfRuntimeP1,sfRuntimeP2) => sfRuntimeText(input.brief.instructionLocale, "/source_243e4f0813c31a2597e100d1", `保持 ${sfRuntimeP0} 的冻结事实和知识边界；遵守：${sfRuntimeP1}。${sfRuntimeP2}`, {p0:sfRuntimeP0,p1:sfRuntimeP1,p2:sfRuntimeP2}))(`${(sourceCharacter?.description || frozenCharacterKey)}`,`${(input.brief.intent.contentBoundaries.join('；'))}`,`${(settings?.voiceRules ?? '')}`),
      initialKnowledge: [...(projected ? [] : [{
        key: `profile.${pad(index)}`,
        content: [sourceCharacter?.description, ...spoken].filter(Boolean).join('\n') || input.brief.intent.openingSituation,
        visibility: 'public' as const, importance: index === 0 ? 100 : 70,
      }]), ...(settings?.privateKnowledge ? [{key:`private.${pad(index)}`,content:settings.privateKnowledge,visibility:'private' as const,importance:100}] : [])],
      relationshipDimensions: [
        { key: 'trust', label: sfRuntimeText(input.brief.instructionLocale, "/source_d1cd931be84cce03c36980c1", '信任'), minimum: -100, maximum: 100, initial: settings?.initialTrust ?? 0, largeChangeThreshold: chat?.relationshipThreshold ?? 20 },
        { key: 'respect', label: sfRuntimeText(input.brief.instructionLocale, "/source_ede29e6ed2aee23820c68dee", '尊重'), minimum: -100, maximum: 100, initial: 0, largeChangeThreshold: 20 },
      ],
      maxMemoryEntries: chat?.maxMemoryEntries ?? Math.max(40, Math.min(240, input.brief.scale.targetPlayMinutes * 2)),
    }
  })
  if (chat?.version === 3) {
    if (!input.chatNarrative || !projected) fail(new SfProjectCopyText("/source_5096a50641a03818949da442",'主动叙事需要作者选定的初始情境，不能回退为旧版回复包'))
    const content = parseFrozenChatNarrativeV1(input.chatNarrative, {source: projected.content,
      participantKeys, characterKeys: profiles.map(p => p.characterKey), sceneKeys: [input.chatNarrative.initialSituation.sceneKey]})
    const expectedPersona = createChatPersonaV1(chat, projected.content)
    if (canonicalStringify(content.persona) !== canonicalStringify(expectedPersona)
      || canonicalStringify(content.permissions) !== canonicalStringify(chat.narrative.permissions)
      || content.initialSituation.seed.text !== chat.openingSituation
      || chat.narrative.location && content.initialSituation.location !== chat.narrative.location
      || chat.narrative.timeLabel && content.initialSituation.timeLabel !== chat.narrative.timeLabel) fail(new SfProjectCopyText("/source_dc068b397d5044610528463a",'选定情境改变了作者的身份、种子、时地或运行权限'))
    const situation = content.initialSituation
    const cardCredits: ChatCharacterCardCreditsV1['characters'] = (chat.privateCharacters ?? []).flatMap(character => {
      if (!character.cardOrigin) return []
      const profile = profiles.find(profile => profile.characterKey === character.characterKey)
      const source = projected.content.privateCharacterSources?.find(source => source.resourceKey === character.characterKey)
      if (!profile || !source) fail(new SfProjectCopyText("/source_7484ca9fc42f0db3e9d9a382",'外部角色卡缺少已确认的人物来源'))
      return [{participantKey: profile.participantKey, characterKey: character.characterKey, sourceHash: source.sourceHash,
        cardContentHash: character.cardOrigin.contentHash, creator: character.cardOrigin.creator, characterVersion: character.cardOrigin.characterVersion}]
    })
    return {playerKey: 'player' as const, profiles, chatSource: projected.content, chatNarrative: content,
      ...(cardCredits.length ? {chatCardCredits: {version: 1 as const, characters: cardCredits}} : {}),
      ...(chat.experienceInfo ? {chatExperienceInfo: structuredClone(chat.experienceInfo)} : {}),
      sceneTemplates: [{sceneKey: situation.sceneKey, title: situation.title, purpose: chat.experience || situation.title,
        location: situation.location, timeLabel: situation.timeLabel, participantKeys,
        publicKnowledgeKeys: projected.content.knowledge.filter(k => ['player', ...participantKeys].every(viewer => k.audienceKeys.includes(viewer))).map(k => k.key),
        goals: situation.threads.filter(t => t.audienceKeys.includes('player')).map(t => t.question), endingConditions: [],
        safetyBoundaries: [...input.brief.intent.contentBoundaries, sfRuntimeText(input.brief.instructionLocale, "/source_644764ec9f79fe57c28a3b43", '不替玩家决定感受或行动')], relationshipRules: [],
        openingNodeKey: null, endingNodeKey: null, maxTurns: chat.maxTurns, directorBudget: chat.replyBudget, order: 0}]}
  }
  const endingNodes = endings(input)
  const choices = choiceMap(input)
  const sourceNodes = sources(input)
  const sceneTemplates: FrozenInteractionSceneTemplate[] = sourceNodes.map((node, index) => {
    const speakers = new Set(input.narrative.beats.filter(beat => beat.nodeKey === node.key)
      .flatMap(beat => beat.speakerKey == null ? [] : [beat.speakerKey]))
    const speakingParticipants = participantKeys.filter((_, participantIndex) => speakers.has(characterKey(input, participantIndex)))
    const activeParticipants = input.brief.intent.productType === 'ai-town'
      ? participantKeys
      : speakingParticipants.length ? speakingParticipants : participantKeys.slice(0, 3)
    const outgoing = choices.get(node.key) ?? []
    const directEnding = outgoing.map(choice => endingNodes.find(ending => ending.key === choice.targetNodeKey)).find(Boolean)
    return {
      sceneKey: `scene.${pad(index)}`, title: node.title,
      purpose: node.summary || input.brief.intent.openingSituation,
      location: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_65e842914f96d8e503034a72", `冻结场景：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(node.title)}`), timeLabel: index === 0 ? sfRuntimeText(input.brief.instructionLocale, "/source_486439db8f4515110f6b645e", '故事开始时') : ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_b8d46a393080760ec91c16f5", `阶段 ${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(index + 1)}`),
      participantKeys: activeParticipants,
      publicKnowledgeKeys: projected ? projected.content.knowledge.filter(k => ['player', ...participantKeys].every(viewer => k.audienceKeys.includes(viewer))).map(k => k.key)
        : profiles.map((_, profileIndex) => `profile.${pad(profileIndex)}`),
      goals: outgoing.length ? outgoing.map(choice => choice.text).slice(0, 8) : [...input.brief.intent.coreExperience],
      endingConditions: outgoing.map(choice => ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_fdd5305bd0ae400e4efe5ca0", `玩家确认选择：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(choice.text)}`)).slice(0, 8),
      safetyBoundaries: [...input.brief.intent.contentBoundaries, sfRuntimeText(input.brief.instructionLocale, "/source_644764ec9f79fe57c28a3b43", '不替玩家决定感受或行动')],
      relationshipRules: activeParticipants.flatMap((participantKey, participantIndex) => ([
        {
          ruleKey: `relationship.${pad(index)}.${pad(participantIndex)}.trust`,
          label: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_f762301b96d1645cadf3466e", `向${sfRuntimeP0}坦诚说明`, {p0:sfRuntimeP0}))(`${(profiles.find(profile => profile.participantKey === participantKey)?.name ?? participantKey)}`),
          playerText: sfRuntimeText(input.brief.instructionLocale, "/source_42530f8aceae7700f0b4a036", '坦诚说明已掌握的事实，并允许对方保留自己的立场。'),
          fromParticipantKey: participantKey, toParticipantKey: 'player', dimensionKey: 'trust' as const,
          delta: 2, reason: sfRuntimeText(input.brief.instructionLocale, "/source_3d0835dd7e4cf95d92b8c462", '玩家以公开事实和尊重边界的方式推进对话。'), significantEventKey: null,
        },
        {
          ruleKey: `relationship.${pad(index)}.${pad(participantIndex)}.pressure`,
          label: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_6c8a0d73f787f75afa559ef1", `向${sfRuntimeP0}施压`, {p0:sfRuntimeP0}))(`${(profiles.find(profile => profile.participantKey === participantKey)?.name ?? participantKey)}`),
          playerText: sfRuntimeText(input.brief.instructionLocale, "/source_0ce2e6912879f785eb1522ba", '以当前证据要求对方立刻作出回应。'),
          fromParticipantKey: participantKey, toParticipantKey: 'player', dimensionKey: 'trust' as const,
          delta: -2, reason: sfRuntimeText(input.brief.instructionLocale, "/source_341273b236b211a4d7b86938", '玩家用压力换取即时回应，关系信任因此承受代价。'), significantEventKey: null,
        },
      ])), openingNodeKey: node.key,
      endingNodeKey: directEnding?.key ?? endingNodes[0].key,
      maxTurns: chat?.maxTurns ?? Math.max(8, Math.min(80, Math.ceil(input.brief.scale.targetPlayMinutes / Math.max(1, sourceNodes.length)) * 4)),
      directorBudget: chat?.replyBudget ?? (input.brief.intent.productType === 'character-interaction' ? Math.max(60, input.brief.scale.targetPlayMinutes * activeParticipants.length * 4) : Math.max(1, Math.min(activeParticipants.length * 2, 12))), order: index,
    }
  })
  return { playerKey: 'player' as const, profiles, sceneTemplates, ...(projected ? {chatSource: projected.content} : {}) }
}

/** Production-only source projection, before any situation is chosen. */
export function prepareChatNarrativeCompilerSourceV1(input: Pick<ProductModuleCompilerInputV1, 'brief' | 'sourceCatalog'>) {
  const participantKeys = input.brief.characterChat?.mode === 'single' ? participants(input).slice(0, 1) : participants(input)
  return {...compileReviewedChatSource(input, participantKeys), participantKeys, characterKeys: participantKeys.map((_, i) => characterKey(input, i))}
}

function compileReviewedChatSource(input: Pick<ProductModuleCompilerInputV1, 'brief' | 'sourceCatalog'>, participantKeys: string[]) {
  const chat = input.brief.characterChat
  const draft = input.sourceCatalog?.chatSourceProjection
  if (input.brief.intent.productType !== 'character-interaction' || !chat || chat.version === 1 || !chat.sourceReview || !draft) {
    fail(new SfProjectCopyText("/source_025235bda9936ee61723a898",'角色聊天需要作者确认的完整资料投影'))
  }
  const keys = interactionCharacterKeys(input)
  assertPreparedChatPrivateCharactersV1(draft, chat.version === 3 ? chat.privateCharacters : undefined)
  if (JSON.stringify([...keys].sort()) !== JSON.stringify(draft.characters.map(c => c.resourceKey).sort())
    || keys.length !== participantKeys.length || input.brief.source.worldContentHash !== draft.worldReleaseHash
    || input.brief.source.selection.worldReferenceHash !== draft.worldReferenceHash) fail(new SfProjectCopyText("/source_e86de0068b93c15918b871fd",'角色投影与冻结选择不一致'))
  const backgroundKeys = [...(chat.backgroundResourceKeys ?? [])].sort()
  const playerKey = chat.version === 3 ? chat.narrative.playerCharacterKey : undefined
  if (playerKey !== draft.playerCharacter?.resourceKey
    || JSON.stringify(playerKey ? [playerKey] : []) !== JSON.stringify(input.brief.source.selection.roleBindings.chatPlayer ?? [])) fail(new SfProjectCopyText("/source_dc12f4ae01e3120a19e86564",'玩家人物投影与冻结选择不一致'))
  if (JSON.stringify(backgroundKeys) !== JSON.stringify((draft.background ?? []).map(resource => resource.resourceKey))
    || JSON.stringify(backgroundKeys) !== JSON.stringify([...(input.brief.source.selection.roleBindings.chatBackground ?? [])].sort())) fail(new SfProjectCopyText("/source_8c4ce57bb03d0186496e4e71",'背景资料投影与冻结选择不一致'))
  const viewers = ['player', ...keys]
  const views = viewers.map(viewerKey => readPreparedChatSourceProjectionViewV1({draft, review: chat.sourceReview!, viewerKey}))
  const roleProfiles = input.brief.characterChatProfiles ? validateChatRoleProfilesForSourceV1(input.brief.characterChatProfiles, draft, chat.sourceReview) : undefined
  const sourceUnits = input.brief.characterChatSourceUnits?.bundles.length ? validateChatSourceUnitSetForProjectionV1(input.brief.characterChatSourceUnits, draft, chat.sourceReview) : undefined
  const interpreted = new Set(sourceUnits?.bundles.flatMap(bundle => bundle.candidate.fragments.map(row => row.fragmentKey)) ?? [])
  const visibleByFragment = new Map<string, string[]>()
  for (const [index, view] of views.entries()) for (const fragment of view) {
    visibleByFragment.set(fragment.fragmentKey, [...(visibleByFragment.get(fragment.fragmentKey) ?? []), index === 0 ? 'player' : participantKeys[index - 1]])
  }
  const purposes = new Map(chat.sourceReview.classifications.map(item => [item.fragmentKey, item.purpose]))
  const discoveries = new Map(chat.sourceReview.classifications.filter(item => item.discovery).map(item => [item.fragmentKey, item.discovery!]))
  if (discoveries.size && (chat.version !== 3 || !chat.narrative.permissions.maxDiscoveriesPerSituation)) fail(new SfProjectCopyText("/source_63ec6cd1b25e4cdfa8cf1bdc",'世界隐情没有作品级发现授权'))
  if (sourceUnits?.bundles.some(bundle => bundle.permissions.some(row => row.discovery)) && (chat.version !== 3 || !chat.narrative.permissions.maxDiscoveriesPerSituation)) fail(new SfProjectCopyText("/source_6a3b53cea09d24880b29ced1",'逐项事实发现没有作品级授权'))
  const fragments = chatProjectionResourcesV1(draft).flatMap(resource => resource.fragments)
  const sourceKeys = new Map(fragments.map((fragment, index) => [fragment.fragmentKey, `chat-source.${draft.projectionHash}.${index}`]))
  const privateSources = draft.characters.filter(c => c.origin === 'product-private').map(({resourceKey, sourceHash}) => ({resourceKey, sourceHash}))
  const content: FrozenChatSourceProjectionV1 = {
    schema: 'storyforge.chat-runtime-source', version: sourceUnits ? 6 : privateSources.length ? 5 : discoveries.size ? 4 : draft.playerCharacter ? 3 : draft.background?.length ? 2 : 1, projectionHash: draft.projectionHash,
    ...(sourceUnits ? {sourceUnits: structuredClone(sourceUnits)} : {}),
    ...(privateSources.length || sourceUnits ? {privateCharacterSources: privateSources} : {}),
    ...(draft.playerCharacter ? {playerCharacterSource: {resourceKey: draft.playerCharacter.resourceKey, sourceHash: draft.playerCharacter.sourceHash}} : discoveries.size || privateSources.length || sourceUnits ? {playerCharacterSource: null} : {}),
    ...(draft.background?.length || draft.playerCharacter || discoveries.size || privateSources.length || sourceUnits ? {backgroundSources: (draft.background ?? []).filter(resource => resource.fragments.some(fragment => interpreted.has(fragment.fragmentKey) || visibleByFragment.has(fragment.fragmentKey) || discoveries.has(fragment.fragmentKey)))
      .map(({resourceKey, sourceHash, resourceKind, relatedResourceKeys}) => ({resourceKey, sourceHash, resourceKind,
        ...(relatedResourceKeys ? {relatedResourceKeys} : {})}))} : {}),
    worldReleaseHash: draft.worldReleaseHash, playerRole: input.brief.intent.playerRole,
    knowledge: [...fragments.flatMap((fragment, index) => {
      if (interpreted.has(fragment.fragmentKey)) return []
      const audienceKeys = visibleByFragment.get(fragment.fragmentKey) ?? [], discovery = discoveries.get(fragment.fragmentKey)
      if (!audienceKeys.length && !discovery) return []
      const source = chatProjectionResourcesV1(draft).find(c => c.resourceKey === fragment.resourceKey)!
      return [{key: `chat-source.${draft.projectionHash}.${index}`, content: fragment.valueJson, audienceKeys,
        ...(discovery ? {discovery: {actorKeys: discovery.actorKeys.map(key => participantKeys[keys.indexOf(key)]), condition: discovery.condition,
          prerequisiteKnowledgeKeys: discovery.prerequisiteFragmentKeys.map(key => sourceKeys.get(key)!)}} : {}),
        source: {resourceKey: source.resourceKey, sourceHash: source.sourceHash, pointer: fragment.pointer, purpose: purposes.get(fragment.fragmentKey)!,
          ...(fragment.textRange ? {textRange: {...fragment.textRange}} : {})}}]
    }), ...(sourceUnits ? compileChatSourceUnitKnowledgeV1(sourceUnits, draft, sourceKeys, keys, participantKeys) : [])],
  }
  return {content,
    roleProfiles: keys.map(key => {const profile = roleProfiles?.profiles.find(row => row.actorKey === key); return profile ? formatChatRoleProfileV1(profile, input.brief.instructionLocale) : ''}),
    names: keys.map((key, index) => {
      const name = views[0].find(fragment => fragment.resourceKey === key && ['/name', '/atom/canonicalLabel'].includes(fragment.pointer))
      const value: unknown = name ? JSON.parse(name.valueJson) : null
      return typeof value === 'string' && value.trim() ? value : ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_2c05afa5a0ec63fd8da49090", `角色 ${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(index + 1)}`)
    }),
    voices: keys.map((key, index) => views[index + 1].filter(fragment => fragment.resourceKey === key && fragment.purpose === 'voice').map(fragment => fragment.valueJson).join('\n')),
  }
}

interface LocationIndexV1 {
  locationByNode: Map<string, string>
  sourceByNode: Map<string, number>
}

function locations(input: ProductModuleCompilerInputV1): LocationIndexV1 {
  return {
    locationByNode: new Map(input.narrative.nodes.map((node, index) => [node.key, `location.${pad(index)}`])),
    sourceByNode: new Map(sources(input).map((node, index) => [node.key, index])),
  }
}

export function compileAdventureModuleV1(input: ProductModuleCompilerInputV1): AdventureContentV1 {
  const index = locations(input)
  const interaction = compileInteractionModulesV1(input)
  const worldLocations = selectedLocations(input)
  const worldArtifacts = selectedArtifacts(input)
  const choiceBySource = choiceMap(input)
  const quests: AdventureContentV1['quests'] = sources(input).map((node, nodeIndex) => ({
    key: `quest.${pad(nodeIndex)}`, title: node.title,
    description: node.summary || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_9bdbbfc8f9a240a31001101a", `在 ${sfRuntimeP0} 做出会留下后果的选择。`, {p0:sfRuntimeP0}))(`${(node.title)}`),
    initialStatus: 'active', prerequisites: [], objectives: [{
      key: 'resolve', title: sfRuntimeText(input.brief.instructionLocale, "/source_8ad7d1a701d1d8fcc2453da6", '决定本阶段的行动方向'), optional: false,
      alternativeActionKeys: (choiceBySource.get(node.key) ?? []).map(choice => `action.choice.${choice.choiceKey}`),
    }], rewardEffects: [], completionNodeKey: null, failureNodeKey: null,
  }))
  const choiceActions: AdventureContentV1['actions'] = input.narrative.choices.map(choice => {
    const sourceIndex = index.sourceByNode.get(choice.sourceNodeKey)
    const sourceLocation = index.locationByNode.get(choice.sourceNodeKey)
    const targetLocation = index.locationByNode.get(choice.targetNodeKey)
    if (sourceIndex == null || !sourceLocation || !targetLocation) fail(((sfDetailP0)=>new SfProjectCopyText("/source_41fe2d0aa8464b4ee94a1e9a",`Choice 地点映射失败:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(choice.choiceKey)))
    return {
      key: `action.choice.${choice.choiceKey}`, kind: 'move', label: choice.text,
      description: choice.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_e8aaf0fa9778e12bc38c272a", `执行叙事选择 ${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(choice.choiceKey)}`),
      locationKey: sourceLocation, targetKey: targetLocation, requirements: [], rule: { kind: 'automatic' },
      successEffects: [
        { op: 'enter-location', locationKey: targetLocation },
        { op: 'complete-objective', questKey: `quest.${pad(sourceIndex)}`, objectiveKey: 'resolve' },
      ], costlySuccessEffects: [], failureEffects: [],
      successText: input.narrative.beats.filter(beat => beat.nodeKey === choice.targetNodeKey).map(beat => beat.text).join('\n') || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_1efd2ec0236c0efb0ea77aa0", `你选择了：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(choice.text)}`),
      costlySuccessText: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_84f9ce2534f06c086f0a5111", `你付出代价后选择了：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(choice.text)}`), failureText: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_ad1e4dd8e4b0e8c6c2cd48df", `当前无法完成：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(choice.text)}`),
      unavailableText: choice.unavailableReason || sfRuntimeText(input.brief.instructionLocale, "/source_ba85e3fa66b6e51bb0697dfd", '当前条件不允许这个行动。'),
      repeatable: false, narrativeChoiceKey: choice.choiceKey, interaction: null,
    }
  })
  const lookActions: AdventureContentV1['actions'] = input.narrative.nodes.map((node, nodeIndex) => ({
    key: `action.look.${pad(nodeIndex)}`, kind: 'look', label: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_13f1b9ab5e34ed012d9f2f66", `观察：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(node.title)}`),
    description: node.summary || sfRuntimeText(input.brief.instructionLocale, "/source_f40272196f4ad06f9375af23", '重新确认当前局面。'), locationKey: index.locationByNode.get(node.key)!,
    targetKey: null, requirements: [], rule: { kind: 'automatic' }, successEffects: [],
    costlySuccessEffects: [], failureEffects: [],
    successText: input.narrative.beats.filter(beat => beat.nodeKey === node.key).map(beat => beat.text).join('\n') || node.summary,
    costlySuccessText: sfRuntimeText(input.brief.instructionLocale, "/source_b35e2f58de17097be7a82716", '你辨认出有限线索。'), failureText: sfRuntimeText(input.brief.instructionLocale, "/source_8fcb883b93e7ed63cc99309e", '当前信息仍不完整。'),
    unavailableText: sfRuntimeText(input.brief.instructionLocale, "/source_3c8bd304afa39f4a2c44dc7a", '当前无法观察。'), repeatable: true, narrativeChoiceKey: null, interaction: null,
  }))
  const initialLocationKey = index.locationByNode.get(input.narrative.entryNodeKey)!
  const fieldNotesItemKey = 'item.field-notes'
  const fieldNotesObjectKey = 'object.field-notes'
  const sourceArtifactObjects: AdventureContentV1['objects'] = worldArtifacts.map((artifact, artifactIndex) => ({
    key: `object.source.${pad(artifactIndex)}`,
    locationKey: index.locationByNode.get(input.narrative.nodes[artifactIndex % input.narrative.nodes.length].key)!,
    title: artifact.name, description: artifact.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_65a6939406b8e1db1d296c5e", `来自冻结世界的道具：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(artifact.name)}`),
    tags: ['world-artifact', `source:${artifact.resourceKey}`],
  }))
  const sourceArtifactItems: AdventureContentV1['items'] = worldArtifacts.map((artifact, artifactIndex) => ({
    key: `item.source.${pad(artifactIndex)}`, title: artifact.name,
    description: artifact.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_65a6939406b8e1db1d296c5e", `来自冻结世界的道具：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(artifact.name)}`),
    tags: ['world-artifact', `source:${artifact.resourceKey}`], stackable: false, consumable: false,
  }))
  const sourceArtifactActions: AdventureContentV1['actions'] = worldArtifacts.map((artifact, artifactIndex) => ({
    key: `action.take.source.${pad(artifactIndex)}`, kind: 'take', label: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_f25a8db22e689e8ef35f358d", `取得：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(artifact.name)}`),
    description: artifact.description || ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_3a60c184f409edcb9a1515bf", `把 ${sfRuntimeP0} 收入随身物品。`, {p0:sfRuntimeP0}))(`${(artifact.name)}`),
    locationKey: sourceArtifactObjects[artifactIndex].locationKey,
    targetKey: sourceArtifactObjects[artifactIndex].key, requirements: [], rule: { kind: 'automatic' },
    successEffects: [{
      op: 'gain-item', itemKey: sourceArtifactItems[artifactIndex].key,
      quantity: 1, claimKey: `claim.source.${pad(artifactIndex)}`,
    }],
    costlySuccessEffects: [], failureEffects: [], successText: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_7f76e9c4cb3bbb48bc87364d", `你取得了${sfRuntimeP0}。`, {p0:sfRuntimeP0}))(`${(artifact.name)}`),
    costlySuccessText: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_039e736730f06359bc44d00f", `你付出代价后取得了${sfRuntimeP0}。`, {p0:sfRuntimeP0}))(`${(artifact.name)}`), failureText: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_dab48f37fa077b5c618a0cca", `${sfRuntimeP0}暂时无法取得。`, {p0:sfRuntimeP0}))(`${(artifact.name)}`),
    unavailableText: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_963ff6cefe0587669fe0e154", `${sfRuntimeP0}已经被取走。`, {p0:sfRuntimeP0}))(`${(artifact.name)}`), repeatable: false, narrativeChoiceKey: null, interaction: null,
  }))
  const interactionScene = interaction.sceneTemplates[0]
  const interactionRule = interactionScene?.relationshipRules[0]
  const talkAction: AdventureContentV1['actions'] = interactionScene && interactionRule ? [{
    key: 'action.talk.opening', kind: 'talk', label: ((sfRuntimeP0) => sfRuntimeText(input.brief.instructionLocale, "/source_36f7677e5d221fbeceacffaa", `交谈：${sfRuntimeP0}`, {p0:sfRuntimeP0}))(`${(interaction.profiles[0].name)}`),
    description: sfRuntimeText(input.brief.instructionLocale, "/source_321c6adc81356ca2d056a795", '进入共享角色互动场景，关系变化由冻结规则显式结算。'),
    locationKey: initialLocationKey,
    targetKey: interaction.profiles[0].characterKey.startsWith('character.')
      ? interaction.profiles[0].characterKey : null,
    requirements: [], rule: { kind: 'automatic' }, successEffects: [], costlySuccessEffects: [], failureEffects: [],
    successText: sfRuntimeText(input.brief.instructionLocale, "/source_4f6b5607411752b11af3d7fe", '对话留下了可回放的关系与知识证据。'), costlySuccessText: sfRuntimeText(input.brief.instructionLocale, "/source_75f9f471a1a9088fd64a0e97", '对话推进，但关系付出代价。'),
    failureText: sfRuntimeText(input.brief.instructionLocale, "/source_c76702a215157437905fa70b", '对方暂时拒绝继续。'), unavailableText: sfRuntimeText(input.brief.instructionLocale, "/source_03887f58014aa49fc11d338d", '当前无法开始这段对话。'), repeatable: true,
    narrativeChoiceKey: null,
    interaction: {
      participantKey: interaction.profiles[0].participantKey,
      sceneKey: interactionScene.sceneKey,
      ruleKey: interactionRule.ruleKey,
    },
  }] : []
  const parsedAdventure = parseAdventureContent({
    version: 1, initialLocationKey, playerKey: 'player',
    playerIdentity: { name: input.brief.intent.playerRole, description: input.brief.intent.openingSituation },
    locations: input.narrative.nodes.map((node, nodeIndex) => {
      const worldLocation = worldLocations.length ? worldLocations[nodeIndex % worldLocations.length] : null
      return {
        key: index.locationByNode.get(node.key)!,
        title: worldLocation ? `${worldLocation.name} · ${node.title}` : node.title,
        description: [worldLocation?.description, node.summary
          || input.narrative.beats.filter(beat => beat.nodeKey === node.key).map(beat => beat.text).join('\n')]
          .filter(Boolean).join('\n'),
        tags: [node.kind, `narrative:${node.key}`, ...(worldLocation ? [`world-location:${worldLocation.resourceKey}`] : [])],
      }
    }),
    objects: [{
      key: fieldNotesObjectKey, locationKey: initialLocationKey, title: sfRuntimeText(input.brief.instructionLocale, "/source_b19905c2f5629d4d3db15435", '现场记录夹'),
      description: sfRuntimeText(input.brief.instructionLocale, "/source_c40f3f19400380a31431903c", '保存已确认事实、未解问题和公开范围的便携记录夹。'), tags: ['evidence', 'tool'],
    }, ...sourceArtifactObjects],
    items: [{
      key: fieldNotesItemKey, title: sfRuntimeText(input.brief.instructionLocale, "/source_6c0f412986ad057cde698e2b", '现场记录'), description: sfRuntimeText(input.brief.instructionLocale, "/source_4eb79f5a8379cec03feb44b0", '可随身查阅的调查记录。'),
      tags: ['evidence', 'tool'], stackable: false, consumable: false,
    }, ...sourceArtifactItems],
    abilities: [{ key: 'resolve', title: sfRuntimeText(input.brief.instructionLocale, "/source_13cb06bf28967ff990a1ab68", '决断'), description: sfRuntimeText(input.brief.instructionLocale, "/source_6762b5292116107602c36444", '识别局势并承担后果。'), initial: 2, minimum: 0, maximum: 10 }],
    conditions: [], resources: [{ key: 'focus', title: sfRuntimeText(input.brief.instructionLocale, "/source_41d42ade41e87ef578050949", '专注'), initial: 5, minimum: 0, maximum: 5 }],
    quests,
    actions: [...choiceActions, ...lookActions, {
      key: 'action.take.field-notes', kind: 'take', label: sfRuntimeText(input.brief.instructionLocale, "/source_a26e01e0984a7ec741e27d29", '拿起现场记录'),
      description: sfRuntimeText(input.brief.instructionLocale, "/source_718f3123802fe3b8c9b4fe5e", '把记录夹中的关键信息整理进随身物品。'), locationKey: initialLocationKey,
      targetKey: fieldNotesObjectKey, requirements: [], rule: { kind: 'automatic' },
      successEffects: [{ op: 'gain-item', itemKey: fieldNotesItemKey, quantity: 1, claimKey: 'claim.field-notes' }],
      costlySuccessEffects: [], failureEffects: [], successText: sfRuntimeText(input.brief.instructionLocale, "/source_993dc250d87d11604f9c42a3", '你取得了现场记录。'),
      costlySuccessText: sfRuntimeText(input.brief.instructionLocale, "/source_51acefd9490f23c952f0b066", '你取得了部分记录。'), failureText: sfRuntimeText(input.brief.instructionLocale, "/source_73a0f40bfab3a804f80f28d9", '记录暂时无法取得。'), unavailableText: sfRuntimeText(input.brief.instructionLocale, "/source_a5a23d4105632d5f499b9f49", '现场记录已经被取走。'),
      repeatable: false, narrativeChoiceKey: null, interaction: null,
    }, ...sourceArtifactActions, ...talkAction],
    initialInventory: [],
  })
  if (parsedAdventure.version !== 1) throw new SfProjectCopyError("/source_5327a4de48de4a9a0faa4ef9", '[product-adapter] V1 compiler 产生了意外的 V2 冒险内容')
  return parsedAdventure
}
