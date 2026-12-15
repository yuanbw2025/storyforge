import { AI_TOWN_DAY_SLOTS, type AiTownRuntimeContentV1, type ProductRuntimePackageV1 } from '../../src/lib/types'
import { db } from '../../src/lib/db/schema'
import { putMediaBlobObject, sha256MediaData } from '../../src/lib/product-production/media-blob-store'
import { defaultAiTownSettings } from '../../src/lib/ai-town/authoring-contract'
import { createAiTownDraft, previewAiTownBriefV1, selectAiTownWorld } from '../../src/lib/ai-town/authoring-service'
import { createProductProductionSourcePlanV1 } from '../../src/lib/product-production/source-contracts'
import { seedCurrentProductBuild } from './current-product-build'
import { currentProductSelection, loadCurrentProductWorldSourceCatalogV1, seedCurrentProductWorld } from './current-product-world'

export function currentAiTownContentV1(): AiTownRuntimeContentV1 {
  const locations = Array.from({ length: 4 }, (_, index) => ({
    key: `town.location.${index + 1}`,
    title: ['住区', '广场', '工坊', '茶屋'][index],
    description: `后日谈地点 ${index + 1}`,
    parentKey: null,
    x: 15 + (index % 2) * 60,
    y: 20 + Math.floor(index / 2) * 60,
    capacity: 8,
    openSlots: [...AI_TOWN_DAY_SLOTS],
    tags: index === 0 ? ['home'] : ['public'],
  }))
  const residents = Array.from({ length: 4 }, (_, index) => ({
    residentKey: `town.resident.${index + 1}`,
    sourceCharacterResourceKey: `world-release:character:${index + 1}`,
    name: ['林舟', '陆遥', '南星', '周砚'][index],
    summary: `居民 ${index + 1} 的冻结原作身份。`,
    migrationReason: '原作结局后选择在这里继续生活。',
    identityLocks: [`不能否定居民 ${index + 1} 的原作经历。`],
    voiceRules: '保留独立意志，只谈论自己知道的事实。',
    homeLocationKey: locations[index].key,
    workLocationKey: locations[(index + 1) % locations.length].key,
    schedule: AI_TOWN_DAY_SLOTS.map((slot, slotIndex) => ({
      slot,
      locationKey: locations[(index + slotIndex) % locations.length].key,
      activity: `${slot} 的自主生活安排`,
    })),
    startingKnowledge: [{
      factKey: `town.fact.private.${index + 1}`,
      statement: `只有居民 ${index + 1} 知道的旧事。`,
      visibility: 'private' as const,
    }],
    goals: ['建立新的日常'],
  }))
  return {
    schema: 'storyforge.ai-town-runtime-content',
    version: 1,
    title: '灯塔余生镇',
    premise: '原作结束九十天后，旧友在海边共同修复一座茶屋。',
    elapsedCanonDays: 90,
    player: { role: 'new-resident', name: '阿晴', homeConcept: '海边的旧屋' },
    canonLocks: [{ key: 'town.canon.ending', statement: '失踪船队已经获救。', evidenceRefs: ['world-release:story-core:1'] }],
    residents,
    relationships: residents.map((resident, index) => ({
      key: `town.relationship.player.${index + 1}`,
      fromResidentKey: resident.residentKey,
      toResidentKey: 'player',
      trust: 40,
      intimacy: 15,
      wariness: 25,
      reason: '玩家刚加入共同体。',
      evidenceRefs: [],
    })),
    map: {
      locations,
      routes: locations.slice(1).map((location, index) => ({
        key: `town.route.${index + 1}`,
        fromLocationKey: locations[0].key,
        toLocationKey: location.key,
        bidirectional: true,
        travelSlots: 1,
      })),
      playerHomeLocationKey: locations[0].key,
    },
    lifeThreads: residents.map((resident, index) => ({
      key: `town.thread.${index + 1}`,
      ownerResidentKey: resident.residentKey,
      title: `${resident.name}的新生活`,
      description: '在不否定过去的前提下继续成长。',
      initialStage: index < 2 ? 'active' as const : 'dormant' as const,
      locationKeys: [resident.homeLocationKey],
      participantKeys: [resident.residentKey],
    })),
    eventSeeds: Array.from({ length: 3 }, (_, index) => ({
      key: `town.event.${index + 1}`,
      category: index === 0 ? 'ambient' as const : index === 1 ? 'community' as const : 'resident-friction' as const,
      title: `生活事件 ${index + 1}`,
      summary: '由人物日程、地点和关系共同触发的可观察事件。',
      intensity: index + 1,
      minimumDay: 1,
      cooldownDays: 1,
      eligibleSlots: ['morning' as const],
      locationKeys: [locations[0].key],
      participantKeys: [residents[index].residentKey],
      lifeThreadKeys: [ `town.thread.${index + 1}` ],
    })),
    clock: { slots: [...AI_TOWN_DAY_SLOTS], actionsPerDay: 4 },
    offline: { enabled: true, maximumDays: 2 },
    economy: {
      resources: [{ key: 'materials', title: '材料', initial: 3, maximum: 99 }],
      startingMoney: 120,
      startingEnergy: 80,
      maximumEnergy: 100,
      sharedProject: { key: 'town.project.tea-house', title: '修复旧茶屋', description: '共同建设的长期目标。', targetProgress: 100, milestoneLocationKey: locations[2].key },
    },
    cadence: { dailyIntensityBudget: 6, highIntensityStreakLimit: 2, rareCrisisCooldownDays: 14 },
    safety: {
      boundaries: ['不替玩家决定行动'],
      majorChangeKinds: ['death-or-permanent-incapacity', 'marriage-or-family', 'permanent-departure', 'major-facility-change', 'world-rule-change'],
      romance: 'opt-in',
    },
  }
}

async function seedAiTownAuthorSourceV1(source: Awaited<ReturnType<typeof seedCurrentProductWorld>>, title: string) {
  const settings = defaultAiTownSettings()
  settings.town.residentTarget = 4
  const owner = await createAiTownDraft(title, settings)
  const draft = await selectAiTownWorld(owner.scope, 0, source.release.id!)
  const { brief } = await previewAiTownBriefV1(owner.scope, draft.revision)
  const release = await db.worldReleases.get(draft.worldReleaseId!)
  if (!release) throw new Error('Town author fixture has no selected original source')
  return { ...source, ...owner, release, brief }
}

export async function seedCurrentAiTownRuntimeV1(media?: { data: ArrayBuffer; width: number; height: number }, authorTitle?: string) {
  const source = await seedCurrentProductWorld('AI-TOWN-1', authorTitle ? { minimumCharacters: 4 } : undefined)
  const owned = authorTitle ? await seedAiTownAuthorSourceV1(source, authorTitle) : { ...source, brief: undefined }
  const catalog = await loadCurrentProductWorldSourceCatalogV1({
    scope: owned.scope,
    worldReleaseId: owned.release.id!,
    productType: 'ai-town',
  })
  const town = currentAiTownContentV1()
  const assetKey = 'town.media.fixture.background', artifactKey = 'town.media.original.001'
  const mediaHash = media ? await sha256MediaData(media.data) : undefined
  const profiles = town.residents.map((resident, index) => ({
    participantKey: `participant.${index + 1}`,
    characterKey: resident.sourceCharacterResourceKey,
    name: resident.name,
    roleLabel: '小镇居民',
    voiceRules: resident.voiceRules,
    initialKnowledge: [],
    relationshipDimensions: [],
    maxMemoryEntries: 40,
  }))
  const runtimePackage: ProductRuntimePackageV1 = {
    schema: 'storyforge.product-runtime-package', version: 1, productType: 'ai-town',
    definition: {
      productKey: 'ai-town.runtime.fixture', title: town.title, description: town.premise,
      enabledCapabilities: ['narrative', 'interaction', 'town', ...(media ? ['presentation' as const] : [])], rulesetVersion: 1, initialVariables: {},
    },
    sourceWorld: {
      contentHash: owned.release.contentHash,
      selection: currentProductSelection('ai-town', {
        residents: catalog.characters.map(item => item.resourceKey),
      }, catalog.worldReference.referenceHash),
    },
    narrative: {
      moduleKind: 'main', moduleTitle: '抵达小镇', entryNodeKey: 'town.arrival',
      nodes: [
        { key: 'town.arrival', kind: 'scene', title: '抵达小镇', summary: town.premise, conditionJson: '{}', effectsJson: '[]', successorKeys: ['town.afterstory'] },
        { key: 'town.afterstory', kind: 'ending', title: '生活继续', summary: '产品叙事模块结束，但小镇生活不结束。', conditionJson: '{}', effectsJson: '[]', successorKeys: [] },
      ],
      beats: [],
      choices: [{
        choiceKey: 'town.enter', sourceNodeKey: 'town.arrival', targetNodeKey: 'town.afterstory',
        text: '开始新的日常', description: '', unavailableReason: '',
        displayConditionJson: '{}', availableConditionJson: '{}', effectsJson: '[]', tags: [], order: 0,
      }],
    },
    interaction: {
      playerKey: 'player', profiles,
      sceneTemplates: [{
        sceneKey: 'town.arrival', title: '小镇当下', purpose: '与在场居民交谈', location: '语义地图', timeLabel: '当前时段',
        participantKeys: profiles.map(item => item.participantKey), publicKnowledgeKeys: [], goals: ['回应玩家'], endingConditions: ['玩家离开'],
        safetyBoundaries: ['不替玩家行动'], relationshipRules: [], openingNodeKey: 'town.arrival', endingNodeKey: 'town.afterstory',
        maxTurns: 80, directorBudget: 100, order: 0,
      }],
    },
    town,
    ...(media && mediaHash ? { presentation: { version: 1, cues: [], assets: [{ assetKey, version: 1, kind: 'background', name: '小镇原生背景',
      mimeType: 'image/png', byteSize: media.data.byteLength, width: media.width, height: media.height, durationMs: null,
      contentHash: mediaHash, blobContentHash: mediaHash, source: 'author-original', license: 'author-owned', altText: '小镇广场',
      characterTag: '', sceneTag: 'town-location-001' }] } } : {}),
  }
  const build = await seedCurrentProductBuild({ scope: owned.scope, worldRelease: owned.release as typeof owned.release & { id: number },
    runtimePackage, title: authorTitle ?? town.title, brief: owned.brief, mediaBindings: mediaHash ? [{ assetKey, artifactKey, blobContentHash: mediaHash }] : undefined })
  if (owned.brief) {
    const production = await db.productProductions.get(build.productionId)
    if (!production) throw new Error('Town author Build fixture is missing its production')
    const plan = await createProductProductionSourcePlanV1({ scope: owned.scope, productionKey: production.productionKey, brief: owned.brief })
    await db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId, 1])
      .modify({ sourcePlanJson: JSON.stringify(plan), sourcePlanHash: plan.planHash })
    await db.productProductions.update(build.productionId, { status: 'preview-ready' })
  }
  if (media && mediaHash) {
    const blob = await putMediaBlobObject({ scope: owned.scope, data: media.data, mimeType: 'image/png', expectedContentHash: mediaHash })
    const now = Date.now()
    await db.productBuildArtifacts.add({ ...owned.scope, buildId: build.buildId, artifactKey, requirementKey: null, version: 1,
      kind: 'image', mediaKind: 'background', status: 'accepted', producerRunId: null, producerReceiptHash: null, controlEpoch: 0, inputHash: 'a'.repeat(64),
      contentHash: mediaHash, payloadJson: '{}', metadataJson: '{}', qualityJson: '{}', rightsJson: '{}', blobObjectId: blob.id!,
      mimeType: 'image/png', byteSize: media.data.byteLength, parentArtifactHash: null, carriedFrom: null, createdAt: now, updatedAt: now })
  }
  return {
    ...owned,
    ...build, mediaHash,
  }
}
