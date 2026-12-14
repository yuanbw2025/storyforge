import { DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1 } from '../../src/lib/open-world/product-config'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import { parseProductRuntimePackageV1 } from '../../src/lib/product-production/runtime-package'
import { TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1 } from '../../src/lib/types/text-open-world-runtime'
import { putMediaBlobObject } from '../../src/lib/product-production/media-blob-store'
import { db } from '../../src/lib/db/schema'
import { createProductRuntimeInstanceFromSource } from '../../src/lib/product/runtime-instances'
import { createTextOpenWorldProductionExecutorV1 } from '../../src/lib/open-world/production-executor'
import { runProductProductionSchedulerCycleV1 } from '../../src/lib/product-production/scheduler'
import { freezeTextOpenWorldWorldReleaseSourceV1 } from '../../src/lib/open-world/source-pin'
import { seedAuthorizedTextOpenWorldCreatorBuildV1 } from './text-open-world-creator-build'
import { seedTextOpenWorldReleaseRootFixtureV1 } from './text-open-world-release-root'
import { createFixtureProductReleaseManifestV1 } from './product-release-v1'
import { seedCurrentProductBuild } from './current-product-build'
import { currentProductSelection, seedCurrentProductWorld } from './current-product-world'
import { createCurrentNarrativeFixture } from './current-runtime-package'

// A single empty workspace for checking author controls. No installed story,
// published package, reserved ID or pre-existing save is used as a template.
const title = '档案馆校样'
const { morality, factionAffinity, attitude } = DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1.relationships
const observation = {
  key: 'archive.observe', category: 'observe', label: '核对目录', description: '查看本页目录是否齐全',
  actorScope: 'player', targetScope: 'none', locationKeys: ['room'], requirementConditionKeys: [],
  costEffectKeys: [], successEffectKeys: [], failureEffectKeys: [], timeCostMinutes: 0,
  confirmationPolicy: 'always', repeatPolicy: 'repeatable', cooldownMinutes: null,
}
const payloads = {
  narrative: {
    storylines: [{ key: 'line', kind: 'mainline', ownerKind: 'core', ownerKey: null, title, summary: title, stageKeys: [], endingKeys: ['end'] }],
    stages: [], endings: [{ key: 'end', title, summary: title, conditionKeys: [] }], scenes: [], fixedChoices: [],
  },
  world: {
    initialLocationKey: 'room',
    regions: [{ key: 'archive', title, description: title, locationKeys: ['room'], initialKnowledge: 'visited' }],
    locations: [{ key: 'room', regionKey: 'archive', title, description: title, kind: 'interior', tags: [] }],
    edges: [], fastTravelPoints: [{ key: 'door', locationKey: 'room', unlockedByDefault: true, canRespawn: true }],
  },
  actors: {
    player: {
      key: 'player',
      identity: {
        name: '校对员', pronouns: '', appearance: '', background: '', personality: '', publicKnowledge: '',
        privateKnowledge: '', shortGoal: '', longGoal: '', portrayal: '', sourceRefs: [],
      },
      build: {
        progressionProfileKey: 'progression.default', initialLevel: 1, attributes: { power: 1, agility: 1, vitality: 1 },
        learnedSkillKeys: ['pause'], startingItemKeys: [], startingCurrency: 0,
      },
    },
    factions: [], actors: [], schedules: [],
  },
  actions: { conditions: [], effects: [], actions: [observation] },
  quests: { quests: [], stages: [], objectives: [] },
  progression: {
    rules: {
      maximumLevel: 20, automaticAttributeGrowth: true,
      levelUp: { resourcePolicy: 'increase-by-cap-delta', maximumLevelExperiencePolicy: 'cap-at-threshold' },
      attributes: { power: { label: '力量' }, vitality: { label: '体力' }, agility: { label: '敏捷' } },
      formulas: {
        baseHealth: 10, healthPerVitality: 1, healthPerLevel: 1, attackPerPower: 1, defensePerVitality: 1,
        baseCriticalChance: 0, criticalChancePerAgility: 0, criticalChanceCap: 0, initiativePerAgility: 1,
        baseSkillResource: 5, skillResourcePerLevel: 1,
      },
    },
    levels: Array.from({ length: 20 }, (_, index) => ({
      level: index + 1, cumulativeExperience: index * 10, attributeGrowth: { power: 0, agility: 0, vitality: 0 }, unlockedSkillKeys: index === 0 ? ['pause'] : [],
    })),
    skills: [{
      key: 'pause', title: '暂停', description: title, tags: [], activation: 'active', kind: 'resource', target: 'self',
      scalingAttribute: null, unlockSources: [{ kind: 'initial', level: null, questKey: null }],
      useConditionKeys: [], priority: 0, resourceCost: 0, cooldownTurns: 0, effectKeys: [],
    }],
    statuses: [],
  },
  items: {
    equipmentSlots: ['accessory', 'armor', 'weapon'].map(key => ({ key, label: key })),
    items: [], rewardContracts: [], dropTables: [],
  },
  combat: {
    rules: {
      difficulty: 'standard', defaultAttackHits: true, playerPartyLimit: 1, allowFriendlyNpcCombatants: false,
      allowElements: false, allowEscape: true,
    },
    enemies: [{
      key: 'marker', familyKey: 'placeholder', title: '占位', level: 1, maximumHealth: 1, attack: 0, defense: 0,
      criticalChance: 0, initiative: 0, skillKeys: ['pause'], dropTableKey: null,
    }],
    encounters: [{
      key: 'sample', title, locationKey: 'room', enemyKeys: ['marker'], recommendedLevel: 1, intensity: 'ordinary',
      escapeAllowed: true, victoryEffectKeys: [],
    }],
  },
  crafting: { recipes: [] },
  economy: { currency: { key: 'currency', label: '积分' }, vendors: [] },
  relationships: { morality, factionAffinity, attitude, storyModifiers: [] },
  'time-weather': {
    initialWorldMinute: 0, minutesPerDay: 1440, timePeriods: [{ key: 'day', label: '全天', startMinute: 0, endMinute: 1440 }],
    weather: [{ key: 'sun', label: '晴', description: '晴朗' }],
    regionWeatherTables: [{ regionKey: 'archive', entries: [{ weatherKey: 'sun', weight: 1 }] }],
  },
  director: {
    rules: { globalMaximumRevealed: 5, globalMaximumActive: 3, maximumQuestInstances: 32, highIntensityStreakLimit: 2 },
    decks: [{ regionKey: 'archive', questKeys: [], templateKeys: [], randomEventKeys: [],
      maximumRevealed: 1, maximumActive: 1, cooldownMinutes: 0, blankWeight: 1 }],
    templates: [], randomEvents: [],
  },
  knowledge: { entries: [], rumors: [], achievements: [] },
  presentation: {
    textStyle: { narrationTone: '简短', dialogueStyle: '口语', systemReceiptStyle: '明确' },
    mediaSlots: [], taskTextVariants: [], tutorials: [],
  },
}

const assetKey = 'archive.backdrop'
const artifactKey = 'media.visual.001'
const slotKey = 'media.background.room'
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675"><rect width="1200" height="675" fill="#565046"/></svg>'

async function createArchivePackage(productKey: string, contentHash: string, image?: Awaited<ReturnType<typeof putMediaBlobObject>>) {
  const selection = currentProductSelection('text-open-world', {}, contentHash)
  const modules = Object.fromEntries(await Promise.all(TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1.map(async moduleKey => {
    const payload = { version: 1, ...payloads[moduleKey], ...(moduleKey === 'presentation' && image ? {
      mediaSlots: [{ key: slotKey, kind: 'background', consumerRef: 'room', required: false, assetKey,
        fallbackText: title, altText: '档案馆底色' }],
    } : {}) }
    return [moduleKey, { moduleKey, schemaVersion: 1, contentHash: await hashProductProductionValueV2(payload), dependencies: [], payload }]
  })))
  return parseProductRuntimePackageV1({
    schema: 'storyforge.product-runtime-package', version: 1, productType: 'text-open-world',
    definition: {
      productKey, title, description: title, enabledCapabilities: ['narrative', 'textOpenWorldVNext', ...(image ? ['presentation'] : [])],
      rulesetVersion: 1, initialVariables: {},
    },
    sourceWorld: { contentHash, selection },
    narrative: createCurrentNarrativeFixture(),
    ...(image ? { presentation: {
      version: 1, cues: [], assets: [{
        assetKey, version: 1, kind: 'background', name: '档案馆底色', mimeType: image.mimeType, byteSize: image.byteSize,
        width: 1200, height: 675, durationMs: null, contentHash: image.contentHash, blobContentHash: image.contentHash,
        source: 'author-test', license: 'CC0-1.0', altText: '档案馆底色', characterTag: '', sceneTag: 'room',
      }],
    } } : {}),
    textOpenWorldVNext: {
      schema: 'storyforge.text-open-world.runtime-package', version: 1,
      metadata: { packageKey: productKey, title, description: title, contentLanguage: 'zh-CN', rulesetKey: 'archive.rules', rulesetVersion: 1 },
      sourceManifest: {
        kind: 'world-release', sourceKey: productKey, sourceVersion: 1, contentHash,
        selectionHash: await hashProductProductionValueV2(selection), resourceHashes: [],
      },
      experienceContract: {
        corePromise: title, coreGoal: title, freedomBoundary: title, mainlinePolicy: 'strict-sequence', endingCount: 1,
        requiredPlayMinutes: { minimum: 1, maximum: 10 }, optionalInventoryMinutes: { minimum: 1, maximum: 10 },
      },
      calibration: DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1,
      modules,
      mediaManifest: { version: 1, slotKeys: image ? [slotKey] : [], requiredSlotKeys: [] },
      qualityManifest: { version: 1, hardGateIds: [], softMetricIds: [], waivedMetricIds: [] },
      compatibility: { minimumReaderVersion: 1, compatiblePreviousPackageHashes: [], legacyInputKinds: [], migrationPolicy: 'old-release-pinned' },
    },
  })
}

export async function seedMcpAuthoredWorld(channel: 'preview' | 'release' | 'media') {
  const { scope, release } = await seedCurrentProductWorld(title)
  const worldRelease = { ...release, id: release.id! }
  const productKey = 'mcp.author.' + crypto.randomUUID()
  const image = channel === 'media' ? await putMediaBlobObject({ scope, data: new TextEncoder().encode(svg).buffer,
    mimeType: 'image/svg+xml', backend: 'indexeddb', sanitizedSvg: true }) : undefined
  const runtimePackage = await createArchivePackage(productKey, worldRelease.contentHash, image)
  if (channel !== 'release') {
    const { session, buildId } = await seedCurrentProductBuild({ scope, worldRelease, runtimePackage, title,
      mediaBindings: image ? [{ assetKey, artifactKey, blobContentHash: image.contentHash }] : undefined })
    // Seed the preview's already frozen asset, not a new production task.
    if (image) {
      const now = Date.now()
      await db.productBuildArtifacts.add({
        ...scope, buildId, controlEpoch: 0, artifactKey, requirementKey: 'media.visual', version: 1,
        kind: 'image', mediaKind: 'background', status: 'accepted', producerRunId: null, producerReceiptHash: null,
        payloadJson: JSON.stringify({ assetKey }), metadataJson: JSON.stringify({ assetKey, altText: '档案馆底色' }),
        qualityJson: '{}', rightsJson: JSON.stringify({ license: 'CC0-1.0' }), contentHash: image.contentHash,
        blobObjectId: image.id!, mimeType: image.mimeType, byteSize: image.byteSize,
        inputHash: await hashProductProductionValueV2({ productKey, slotKey }), parentArtifactHash: null, carriedFrom: null,
        createdAt: now, updatedAt: now,
      })
    }
    return { projectId: scope.projectId, productKey, sessionId: session.id!, targetReleaseId: null, original: image ? svg : null }
  }

  // Manual saves and migration require immutable releases. Use the same
  // portable manifest reader as the application, with a direct compatible child.
  const origin = await createFixtureProductReleaseManifestV1({ runtimePackage, releaseVersion: 1, productionKey: productKey })
  const updated = structuredClone(runtimePackage)
  updated.definition.description = '校样第二版'
  const next = await createFixtureProductReleaseManifestV1({
    runtimePackage: updated, releaseVersion: 2,
    productionProvenance: { ...origin.productionProvenance, buildNumber: 2,
      buildManifestHash: await hashProductProductionValueV2(updated) },
    parentRelease: { releaseUid: origin.lineage.releaseUid, releaseHash: origin.lineage.releaseHash },
  })
  const add = async (manifest: typeof origin) => Number(await db.productReleases.add({
    ...scope, productType: 'text-open-world', worldReleaseId: worldRelease.id, productionKey: productKey,
    manifestJson: JSON.stringify(manifest), contentHash: await hashProductProductionValueV2(manifest),
    version: manifest.lineage.releaseVersion, label: title + manifest.lineage.releaseVersion, createdAt: Date.now(),
  }))
  const productReleaseId = await add(origin)
  const targetReleaseId = await add(next)
  const session = await createProductRuntimeInstanceFromSource({ scope, title, source: { kind: 'release', productReleaseId } })
  return { projectId: scope.projectId, productKey, sessionId: session.id!, targetReleaseId, original: null }
}

export async function seedMcpCreatorPreview() {
  const { scope, release } = await seedCurrentProductWorld(title)
  const source = { kind: 'world-release' as const, scope, localReleaseRecordId: release.id!, expectedReleaseHash: release.contentHash }
  const creator = await seedAuthorizedTextOpenWorldCreatorBuildV1({
    source, sessionKey: 'archive.' + crypto.randomUUID(), briefDraft: { gameTitle: title },
  })
  const pinBundle = await freezeTextOpenWorldWorldReleaseSourceV1({
    scope, localReleaseRecordId: source.localReleaseRecordId, expectedReleaseHash: source.expectedReleaseHash,
    selection: { mode: 'entire-release' }, authorization: creator.authorization, createdAt: creator.start.authorizedAt + 1,
  })
  const runtimePackage = await createArchivePackage(creator.productionKey, creator.sourcePlan.sourceVersionHash)
  runtimePackage.sourceWorld.selection.worldReferenceHash = creator.sourcePlan.sourceBindingHash
  runtimePackage.textOpenWorldVNext!.sourceManifest.selectionHash = await hashProductProductionValueV2(runtimePackage.sourceWorld.selection)
  const root = await seedTextOpenWorldReleaseRootFixtureV1({ creator, pinBundle, runtimePackage })
  const { productionId, buildId } = creator
  await db.productBuilds.update(buildId, { status: 'preview-ready', completedAt: Date.now() })
  await db.productProductions.update(productionId, { status: 'preview-ready' })
  return { projectId: scope.projectId, productionId, buildId, previewHash: root.previewHash }
}

// The ledger has a synthetic prior cost. Only the application's scheduler
// decides whether another dispatch is possible and records the refusal.
export async function seedMcpBudgetRefusal() {
  const { scope, release } = await seedCurrentProductWorld(title)
  const creator = await seedAuthorizedTextOpenWorldCreatorBuildV1({
    source: { kind: 'world-release', scope, localReleaseRecordId: release.id!, expectedReleaseHash: release.contentHash },
    sessionKey: 'archive-budget.' + crypto.randomUUID(),
  })
  const { productionId, buildId } = creator
  const production = (await db.productProductions.get(productionId))!
  const brief = creator.start.executionBrief
  let calls = 0
  const executor = createTextOpenWorldProductionExecutorV1({ production, brief,
    taskExecutors: { 'p1.source-curation': async () => { calls++; throw Error('Unexpected dispatch') } } })
  const input = { scope, productionId, executor, capabilityBindings: [{
    requirementKey: 'text-open-world.production.text.v1', adapterId: 'configured-text-provider.v1', bindingHash: 'b'.repeat(64),
  }] }
  await runProductProductionSchedulerCycleV1(input)
  const first = (await db.productBuilds.get(buildId))!
  const ledger = JSON.parse(first.budgetLedgerJson)
  if (ledger.tasks['p0.source-lock'].status !== 'settled') throw Error('Missing frozen source')
  ledger.attempts.push({ taskKey: 'p9.scene-scripts', runId: ledger.rootRunId, controlEpoch: 0, attempt: 1,
    idempotencyKey: 'f'.repeat(64), outcome: 'failed', errorCode: 'task-budget-exceeded', usageKnown: true,
    usage: { modelCalls: 1, inputTokens: 1, outputTokens: 1, mediaCalls: 0, costUsd: brief.productionBudget.maximumCostUsd,
      durationMs: 1, storageBytes: 0 } })
  await db.productBuilds.update(buildId, { budgetLedgerJson: canonicalProductProductionJsonV2(ledger) })
  const stopped = await runProductProductionSchedulerCycleV1(input)
  if (calls || stopped.buildStatus !== 'recovery-required') throw Error('Expected budget refusal before dispatch')
  return { projectId: scope.projectId, productionId, buildId, planHash: first.planHash,
    ledger: (await db.productBuilds.get(buildId))!.budgetLedgerJson }
}

// Deliberately incomplete review evidence. The real governance reader must
// keep publication blocked while the author can still record and export issues.
export async function seedMcpCreatorQualityDesk() {
  const { scope, release } = await seedCurrentProductWorld(title)
  const creator = await seedAuthorizedTextOpenWorldCreatorBuildV1({
    source: { kind: 'world-release', scope, localReleaseRecordId: release.id!, expectedReleaseHash: release.contentHash },
    sessionKey: 'archive-reviews.' + crypto.randomUUID(), briefDraft: { gameTitle: title },
  })
  const { buildId, productionId, productionKey } = creator
  const build = (await db.productBuilds.get(buildId))!
  const now = Date.now()
  for (const kind of ['balance', 'semantic'] as const) {
    const artifactKey = `text-open-world.${kind}-review` as const
    const metrics = kind === 'balance' ? ['progression'] : ['mainline-arc', 'significant-stories', 'repetition', 'duration-and-guidance']
    const review = { schema: `storyforge.text-open-world-${kind}-review`, version: 1, productType: 'text-open-world',
      productInstanceKey: productionKey, threshold: 70, minimumScore: 30, findings: [], verdict: 'repair-required',
      scores: metrics.map(metricKey => ({ metricKey, score: 30, rationale: '档案馆校样仍缺少完整的索引和结尾。' })) }
    const payload = { ...review, [kind + 'ReviewHash']: await hashProductProductionValueV2(review) }
    const payloadJson = canonicalProductProductionJsonV2(payload)
    await db.productBuildArtifacts.add({ ...scope, buildId, controlEpoch: build.controlEpoch,
      artifactKey, requirementKey: null, kind: artifactKey, version: 1, status: 'accepted',
      mediaKind: null, producerRunId: null, producerReceiptHash: null, blobObjectId: null, mimeType: null,
      metadataJson: '{}', qualityJson: '{}', rightsJson: '{}', parentArtifactHash: null, carriedFrom: null,
      payloadJson, inputHash: build.planHash, contentHash: await hashProductProductionValueV2(payload),
      byteSize: new TextEncoder().encode(payloadJson).byteLength, createdAt: now, updatedAt: now })
  }
  const packageHash = await hashProductProductionValueV2({ productionKey, version: 'unfinished' })
  const quality = { schema: 'storyforge.product-build-quality-report', version: 1, buildNumber: build.buildNumber,
    packageHash, hardGateResults: [{ gateId: 'schema.valid', passed: false, evidence: [packageHash] }],
    softGateResults: [], mediaCoverage: 0, playable: false, releaseReady: false, warnings: ['校样尚未完成'] }
  await db.productBuilds.update(buildId, { status: 'preview-ready', completedAt: now, packageHash,
    previewHash: await hashProductProductionValueV2({ preview: packageHash }),
    manifestHash: await hashProductProductionValueV2({ manifest: packageHash }),
    rootTerminalReceiptHash: await hashProductProductionValueV2({ root: packageHash }),
    qualityReportJson: canonicalProductProductionJsonV2(quality), qualityReportHash: await hashProductProductionValueV2(quality) })
  await db.productProductions.update(productionId, { status: 'preview-ready' })
  return { projectId: scope.projectId, productionId, buildId }
}
