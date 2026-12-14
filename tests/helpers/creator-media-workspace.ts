import { db } from '../../src/lib/db/schema'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import type {
  ProductBuildArtifactRecordV1,
  ProductProductionPlanV3,
  TextOpenWorldMediaRequirementsV1,
} from '../../src/lib/types'
import { seedCurrentProductWorld } from './current-product-world'
import { seedAuthorizedTextOpenWorldCreatorBuildV1 } from './text-open-world-creator-build'

// Isolated creator project with a synthetic prior visual catalogue. No
// installed releases, author files or quality attestations are imported.
export function fixtureVisualSlots() {
  return [
    ...Array.from({ length: 12 }, (_, index) => ({
      key: `media.background.${String(index + 1).padStart(3, '0')}`,
      kind: 'scene-background' as const,
      subjectKey: `location.creator-test.${String(index + 1).padStart(3, '0')}`,
    })),
    ...Array.from({ length: 6 }, (_, index) => ({
      key: `media.portrait.${String(index + 1).padStart(3, '0')}`,
      kind: 'character-portrait' as const,
      subjectKey: `actor.creator-test.${String(index + 1).padStart(3, '0')}`,
    })),
  ]
}

async function mediaRequirements(input: {
  productInstanceKey: string
}): Promise<TextOpenWorldMediaRequirementsV1> {
  const hash = 'a'.repeat(64)
  const slot = (
    key: string,
    order: number,
    kind: TextOpenWorldMediaRequirementsV1['slots'][number]['kind'],
    subjectKey: string,
    productionMode: TextOpenWorldMediaRequirementsV1['slots'][number]['productionMode'],
    fallback: TextOpenWorldMediaRequirementsV1['slots'][number]['fallback'],
  ): TextOpenWorldMediaRequirementsV1['slots'][number] => ({
    key,
    order,
    kind,
    subjectKind: kind === 'character-portrait' ? 'actor' : kind === 'scene-background' ? 'location' : 'world',
    subjectKey,
    title: key,
    creativeBrief: `测试媒资需求:${key}`,
    required: true,
    productionMode,
    fallback,
    sourceArtifactKey: 'text-open-world.presentation-profile',
    sourceEntityKey: hash,
    consumerKeys: ['play.scene'],
  })
  const body: Omit<TextOpenWorldMediaRequirementsV1, 'mediaRequirementsHash'> = {
    schema: 'storyforge.text-open-world-media-requirements' as const,
    version: 1 as const,
    productType: 'text-open-world' as const,
    productInstanceKey: input.productInstanceKey,
    presentationProfileHash: hash,
    npcRuntimeCatalogHash: hash,
    mapInteractionCatalogHash: hash,
    sceneScriptsHash: hash,
    slots: [
      slot('media.map', 1, 'procedural-map', input.productInstanceKey, 'procedural-code', 'procedural-svg'),
      ...fixtureVisualSlots().map((item, index) => slot(
        item.key,
        index + 2,
        item.kind,
        item.subjectKey,
        'generate-or-import',
        'text-description',
      )),
    ],
    coverage: {
      requiredVisualKinds: ['procedural-map', 'character-portrait', 'scene-background'],
      coveredRequiredVisualKinds: ['procedural-map', 'character-portrait', 'scene-background'],
      requiredActorKeys: fixtureVisualSlots().filter(item => item.kind === 'character-portrait').map(item => item.subjectKey),
      coveredActorKeys: fixtureVisualSlots().filter(item => item.kind === 'character-portrait').map(item => item.subjectKey),
      requiredRegionKeys: ['region.creator-test'],
      coveredRegionKeys: ['region.creator-test'],
      requiredSlotKeys: ['media.map', ...fixtureVisualSlots().map(item => item.key)],
      fallbackReadySlotKeys: ['media.map', ...fixtureVisualSlots().map(item => item.key)],
      missingRequiredSlotKeys: [] as [],
    },
    productionBudget: {
      requestedGeneratedSlotCount: 18,
      authorizedMaximumMediaCalls: 18,
      fitsAuthorizedMediaCalls: true,
      overflowSlotKeys: [] as string[],
    },
    governance: {
      requirementsDerivedAfterContent: true as const,
      mediaNeverBlocksTextFallback: true as const,
      proceduralMapRequiresNoModelCall: true as const,
      everyRequiredSlotHasFallback: true as const,
      rightsCheckedAtAssetAcceptance: true as const,
    },
    basisHash: hash,
    createdAt: 1,
  }
  return {
    ...body,
    mediaRequirementsHash: await hashProductProductionValueV2(body),
  }
}

export interface FixtureV1 {
  scope: Awaited<ReturnType<typeof seedCurrentProductWorld>>['scope']
  productionId: number
  buildId: number
  buildNumber: number
  plan: ProductProductionPlanV3
}

export async function seedCreatorMediaWorkspace() {
  const world = await seedCurrentProductWorld(`G5-08 media ${crypto.randomUUID()}`)
  const creator = await seedAuthorizedTextOpenWorldCreatorBuildV1({
    source: {
      kind: 'world-release',
      scope: world.scope,
      localReleaseRecordId: world.release.id!,
      expectedReleaseHash: world.release.contentHash,
    },
    sessionKey: `g5-08-media-${crypto.randomUUID()}`,
  })
  const build = (await db.productBuilds.get(creator.buildId))!
  const production = (await db.productProductions.get(creator.productionId))!
  const plan = JSON.parse(build.planJson) as ProductProductionPlanV3
  const visualTask = plan.tasks.find(task => task.taskKey === 'media.visual')!
  if (visualTask.outputArtifactKeys.length !== fixtureVisualSlots().length) throw Error('Unexpected media slot count')
  const requirements = await mediaRequirements({
    productInstanceKey: creator.productionKey,
  })
  const now = Date.now()
  const rows: ProductBuildArtifactRecordV1[] = []
  for (const task of plan.tasks) {
    for (const [index, artifactKey] of task.outputArtifactKeys.entries()) {
      const payload = artifactKey === 'text-open-world.media-requirements'
        ? requirements
        : { schema: artifactKey, version: 1, marker: `base:${artifactKey}` }
      const payloadJson = canonicalProductProductionJsonV2(payload)
      const isVisual = task.taskKey === 'media.visual'
      const mediaKind = isVisual
        ? fixtureVisualSlots()[index]!.kind === 'scene-background' ? 'background' : 'character-pose'
        : null
      const row = stampNewRecord<ProductBuildArtifactRecordV1>(world.scope, 'productBuildArtifacts', {
        projectId: world.scope.projectId,
        worldId: world.scope.worldId,
        workId: world.scope.workId,
        buildId: build.id!,
        artifactKey,
        requirementKey: isVisual ? visualTask.capabilityRequirementKeys[0]! : null,
        version: 1,
        kind: isVisual ? 'image' : artifactKey as ProductBuildArtifactRecordV1['kind'],
        mediaKind,
        status: 'accepted' as const,
        producerRunId: 10_000 + rows.length,
        producerReceiptHash: await hashProductProductionValueV2({ artifactKey, receipt: true }),
        controlEpoch: build.controlEpoch,
        inputHash: await hashProductProductionValueV2({ artifactKey, input: true }),
        contentHash: await hashProductProductionValueV2(payload),
        payloadJson,
        metadataJson: isVisual ? canonicalProductProductionJsonV2({
          assetKey: `${creator.productionKey}.${artifactKey}`,
          source: 'storyforge-procedural-svg-v1',
          license: 'CC0-1.0',
        }) : '{}',
        qualityJson: '{}',
        rightsJson: '{}',
        blobObjectId: null,
        mimeType: isVisual ? 'image/svg+xml' : null,
        byteSize: new TextEncoder().encode(payloadJson).byteLength,
        parentArtifactHash: null,
        carriedFrom: null,
        createdAt: now,
        updatedAt: now,
      }, { owner: 'work' })
      const id = await db.productBuildArtifacts.add(row) as number
      rows.push({ ...row, id })
    }
  }
  const manifestHash = await hashProductProductionValueV2({ build: build.buildNumber, rows: rows.length })
  const rootTerminalReceiptHash = await hashProductProductionValueV2({ manifestHash, terminal: true })
  await db.productBuilds.update(build.id!, {
    status: 'release-ready',
    stateRevision: build.stateRevision + 1,
    manifestHash,
    rootTerminalReceiptHash,
    packageHash: await hashProductProductionValueV2({ package: true }),
    completedAt: now,
    updatedAt: now,
  })
  const productionStateRevision = production.stateRevision + 1
  await db.productProductions.update(production.id!, {
    status: 'preview-ready',
    stateRevision: productionStateRevision,
    updatedAt: now,
  })
  return {
    scope: world.scope,
    productionId: production.id!,
    buildId: build.id!,
    buildNumber: build.buildNumber,
    plan, productionStateRevision, planHash: build.planHash,
  }
}
