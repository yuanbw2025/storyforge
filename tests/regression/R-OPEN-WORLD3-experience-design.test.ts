import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { finiteServiceConfigFixtureV1 } from '../helpers/model-capacity-fixture'
import { readTextOpenWorldSceneScriptsRepairCandidatesV1, readTextOpenWorldCraftingEconomyRepairCandidatesV1, readTextOpenWorldNpcRuntimeRepairCandidatesV1 } from '../../src/lib/open-world/catalog-author-repair'
import { readTextOpenWorldItemRewardRepairCandidatesV1 } from '../../src/lib/open-world/item-reward-author-repair'
import { readTextOpenWorldAuthorRepairPageV1 } from '../../src/lib/open-world/author-repair-context'
import { assertTextOpenWorldDeliveryRecognitionRuntimeV1 } from '../helpers/text-open-world-delivery-recognition-assertions'
import { buildTextOpenWorldMainlineRecognitionCandidatesV1 } from '../../src/lib/open-world/mainline-recognition-production'
import { preparePausedProductTaskFailureV1, reconcilePausedProductTaskFailureV1 } from '../../src/lib/product-production/failed-run-reconciliation'
import { scopeTransactionTables } from '../../src/lib/workspace/scope'
import { readTextOpenWorldQuestFinalizeRepairCandidatesV1 } from '../../src/lib/open-world/quest-finalize-author-repair'
import { prepareProductProductionAdoption } from '../../src/lib/product-production/adoption'
import { inspectTextOpenWorldCreatorMediaWorkspaceV1, prepareTextOpenWorldCreatorMediaV1 } from '../../src/lib/open-world/creator-media'
import { readTextOpenWorldCreatorMediaExecutionAuthorityV1 } from '../../src/lib/open-world/creator-media-authority'
import { previewMcpProductionBlocker, readMcpProductionBlocker, readMcpProductionRepairCandidates } from '../../src/lib/storyforge-mcp/production-blocker'

import { prepareTextOpenWorldCreatorArtifactEditV1, createTextOpenWorldCreatorDirectEditOperationsV1, generateTextOpenWorldCreatorArtifactEditCandidateV1, confirmTextOpenWorldCreatorArtifactEditIntentV1 } from '../../src/lib/open-world/creator-artifact-edit'
import { prepareTextOpenWorldCreatorArtifactRepairV1 } from '../../src/lib/open-world/creator-artifact-repair'
import { readTextOpenWorldCreatorRepairExecutionAuthorityV1 } from '../../src/lib/open-world/creator-artifact-repair-authority'
import { runProductProductionSchedulerCycleV1 } from '../../src/lib/product-production/scheduler'
import { setProductProductionPausedV1 } from '../../src/lib/product-production/service'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { estimateTokens } from '../../src/lib/ai/context-budget'
import { unpackTextOpenWorldItemSourceChoicesV1, unpackTextOpenWorldRewardDemandsV1 } from '../../src/lib/open-world/item-source-production'
import { db } from '../../src/lib/db/schema'
import { createTextOpenWorldActorLifecycleCatalogV1, createTextOpenWorldActorScheduleCatalogV1, projectTextOpenWorldActorsV1 } from '../../src/lib/open-world/actors'
import { createTextOpenWorldEconomyCatalogV1 } from '../../src/lib/open-world/economy'
import { createContextManifestV1 } from '../../src/lib/agent/run/context-manifest'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { buildTextOpenWorldObjectiveFulfillmentDemandsV1, parseTextOpenWorldQuestFulfillmentSelectionsV1 } from '../../src/lib/open-world/objective-fulfillment-production'
import { assertTextOpenWorldFulfillmentRuntimeV1 } from '../helpers/text-open-world-fulfillment-assertions'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { appendAgentRunEventV1, createAgentRunV1, readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { readAgentRunArtifactExactV1, recordAgentRunArtifactV1 } from '../../src/lib/memory/artifact-store'
import {
  readContextGatewayManifestV3ForAttemptV1,
  verifyContextGatewayCandidateEvidenceV1,
} from '../../src/lib/context-gateway/attempt-evidence'
import { prepareTextOpenWorldProductBuildEpochCarryV1, readAcceptedBuildArtifacts } from '../../src/lib/product-production/artifact-store'
import { executeProductProductionCommand } from '../../src/lib/product-production/commands'
import { draftProductProductionBriefV3, suggestProductStartingPoints } from '../../src/lib/product-production/consultation'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import { putMediaBlobObject } from '../../src/lib/product-production/media-blob-store'
import { parseConfirmedProductBriefV1, parseProductProductionSourcePlanV1 } from '../../src/lib/product-production/source-contracts'
import {
  recoverImportedProductProductionProofsV1,
  ProductProductionDraftRejectedErrorV1,
  type ProductProductionAuthorResolutionEvidenceV1,
  type ProductProductionTaskArtifactV1,
  runProductProductionUntilBlockedV1,
} from '../../src/lib/product-production/scheduler'
import type {
  ProductBuildArtifactKindV1,
  ProductBuildArtifactRecordV1,
  ProductTaskBudgetReservationV1,
} from '../../src/lib/types/product-production'
import type { AnyAgentRunEventV1, ProductProductionBriefV3, WorkspaceScope } from '../../src/lib/types'
import { startProductProductionPreviewV1 } from '../../src/lib/product-production/service'
import { verifyProductBuildPreviewManifestV1 } from '../../src/lib/product-production/preview-manifest'
import { readProductRuntimeState } from '../../src/lib/product/runtime-core'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { cascadeDeleteProject } from '../../src/lib/registry/lifecycle'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
import { readTextOpenWorldArtifactGovernanceV1 } from '../../src/lib/open-world/creator-artifact-governance'
import {
  createTextOpenWorldExperienceDesignExecutorV1,
  validateTextOpenWorldExperienceArtifactsV1,
  projectTextOpenWorldExperienceAuthorEditableDraftV1,
  rebuildTextOpenWorldExperienceFromAuthorEditableDraftV1,
  type TextOpenWorldExperienceDesignArtifactsV1,
  type TextOpenWorldExperienceInputContextV1,
  type TextOpenWorldExperienceModelRunnerV1,
} from '../../src/lib/open-world/experience-design'
import {
  createTextOpenWorldGameplayRulesetExecutorV1,
  projectTextOpenWorldGameplayRulesetAuthorEditableDraftV1,
  rebuildTextOpenWorldGameplayRulesetFromAuthorEditableDraftV1,
  TEXT_OPEN_WORLD_COMPILER_OWNED_EFFECT_OPERATIONS_V1,
  TEXT_OPEN_WORLD_LEGACY_EFFECT_OPERATIONS_V1,
  TEXT_OPEN_WORLD_MODEL_PROPOSABLE_EFFECT_OPERATIONS_V1,
  validateTextOpenWorldGameplayRulesetSkeletonV1,
  type TextOpenWorldGameplayRulesetInputContextV1,
  type TextOpenWorldGameplayRulesetModelRunnerV1,
} from '../../src/lib/open-world/gameplay-ruleset'
import {
  createTextOpenWorldPlayerBuildExecutorV1,
  validateTextOpenWorldPlayerBuildV1,
  type TextOpenWorldPlayerBuildInputContextV1,
  type TextOpenWorldPlayerBuildModelRunnerV1,
} from '../../src/lib/open-world/player-build'
import {
  createTextOpenWorldStoryArchitectureExecutorV1,
  validateTextOpenWorldStoryArchitectureArtifactsV1,
  type TextOpenWorldStoryArchitectureArtifactsV1,
  type TextOpenWorldStoryArchitectureInputContextV1,
  type TextOpenWorldStoryArchitectureModelRunnerV1,
} from '../../src/lib/open-world/story-architecture'
import {
  createTextOpenWorldRegionSkeletonExecutorV1,
  validateTextOpenWorldRegionSkeletonV1,
  type TextOpenWorldRegionSkeletonInputContextV1,
  type TextOpenWorldRegionSkeletonModelRunnerV1,
} from '../../src/lib/open-world/region-skeleton'
import {
  createTextOpenWorldMainlineExecutorV1,
  validateTextOpenWorldMainlineThreadV1,
  type TextOpenWorldMainlineInputContextV1,
  type TextOpenWorldMainlineModelRunnerV1,
} from '../../src/lib/open-world/mainline-production'
import {
  createTextOpenWorldSignificantThreadsExecutorV1,
  validateTextOpenWorldSignificantThreadsV1,
  type TextOpenWorldSignificantThreadsInputContextV1,
  type TextOpenWorldSignificantThreadsModelRunnerV1,
} from '../../src/lib/open-world/significant-threads-production'
import {
  createTextOpenWorldRegionNarrativePacksExecutorV1,
  validateTextOpenWorldRegionNarrativePacksV1,
  type TextOpenWorldRegionNarrativePacksInputContextV1,
  type TextOpenWorldRegionNarrativePacksModelRunnerV1,
} from '../../src/lib/open-world/region-narrative-packs-production'
import {
  createTextOpenWorldQuestSkeletonsExecutorV1,
  validateTextOpenWorldQuestSkeletonArtifactsV1,
  type TextOpenWorldQuestSkeletonsInputContextV1,
  type TextOpenWorldQuestSkeletonsModelRunnerV1,
} from '../../src/lib/open-world/quest-skeletons-production'
import {
  createTextOpenWorldProgressionCatalogsExecutorV1,
  validateTextOpenWorldProgressionCatalogsV1,
  type TextOpenWorldProgressionCatalogsInputContextV1,
  type TextOpenWorldProgressionCatalogsModelRunnerV1,
} from '../../src/lib/open-world/progression-catalogs-production'
import {
  createTextOpenWorldEncounterCatalogExecutorV1,
  validateTextOpenWorldEnemyEncounterCatalogV1,
  type TextOpenWorldEncounterCatalogInputContextV1,
  type TextOpenWorldEncounterCatalogModelRunnerV1,
} from '../../src/lib/open-world/encounter-catalog-production'
import {
  createTextOpenWorldItemRewardCatalogExecutorV1,
  readTextOpenWorldItemRewardCatalogInputContextV1,
  projectTextOpenWorldItemRewardRepairCandidatesV1,
  ITEM_REWARD_REPAIR_SECTIONS_V1,
  validateTextOpenWorldItemRewardCatalogV1,
  projectTextOpenWorldItemRewardCatalogAuthorEditableDraftV1,
  rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1,
  type TextOpenWorldItemRewardCatalogInputContextV1,
  type TextOpenWorldItemRewardCatalogModelRunnerV1,
} from '../../src/lib/open-world/item-reward-catalog-production'
import {
  createTextOpenWorldCraftingEconomyCatalogExecutorV1,
  CRAFTING_ECONOMY_REPAIR_SECTIONS_V1, projectTextOpenWorldCraftingEconomyRepairCandidatesV1,
  projectTextOpenWorldCraftingEconomyCatalogAuthorEditableDraftV1, rebuildTextOpenWorldCraftingEconomyCatalogFromAuthorEditableDraftV1,
  validateTextOpenWorldCraftingEconomyCatalogV1,
  type TextOpenWorldCraftingEconomyInputContextV1,
  type TextOpenWorldCraftingEconomyModelRunnerV1,
} from '../../src/lib/open-world/crafting-economy-catalog-production'
import {
  createTextOpenWorldNpcRuntimeCatalogExecutorV1,
  NPC_RUNTIME_REPAIR_SECTIONS_V1, projectTextOpenWorldNpcRuntimeRepairCandidatesV1,
  validateTextOpenWorldNpcRuntimeCatalogV1,
  projectTextOpenWorldNpcRuntimeCatalogAuthorEditableDraftV1,
  rebuildTextOpenWorldNpcRuntimeCatalogFromAuthorEditableDraftV1,
  type TextOpenWorldNpcRuntimeInputContextV1,
  type TextOpenWorldNpcRuntimeModelRunnerV1,
} from '../../src/lib/open-world/npc-runtime-catalog-production'
import {
  createTextOpenWorldMapInteractionCatalogExecutorV1,
  validateTextOpenWorldMapInteractionCatalogV1,
  type TextOpenWorldMapInteractionInputContextV1,
  type TextOpenWorldMapInteractionModelRunnerV1,
} from '../../src/lib/open-world/map-interaction-catalog-production'
import {
  createTextOpenWorldQuestFinalizeExecutorV1,
  readTextOpenWorldQuestFinalizeInputContextV1,
  projectTextOpenWorldQuestFinalizeRepairCandidatesV1,
  deriveTextOpenWorldQuestUnlockConditionV1,
  projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1,
  rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1,
  validateTextOpenWorldQuestFinalizeArtifactsV1,
  type TextOpenWorldQuestFinalizeInputContextV1,
  type TextOpenWorldQuestFinalizeModelRunnerV1,
} from '../../src/lib/open-world/quest-finalize-production'
import {
  createTextOpenWorldSceneScriptsExecutorV1,
  createTextOpenWorldSceneScriptsModelContextV1,
  projectTextOpenWorldSceneScriptsRepairCandidatesV1,
  SCENE_SCRIPTS_REPAIR_SECTIONS_V1,
  validateTextOpenWorldSceneScriptsArtifactsV1,
  type TextOpenWorldSceneScriptsInputContextV1,
  type TextOpenWorldSceneScriptsModelRunnerV1,
} from '../../src/lib/open-world/scene-scripts-production'
import {
  createTextOpenWorldPresentationProfileExecutorV1,
  validateTextOpenWorldPresentationProfileV1,
  type TextOpenWorldPresentationProfileInputContextV1,
  type TextOpenWorldPresentationProfileModelRunnerV1,
} from '../../src/lib/open-world/presentation-profile'
import {
  createTextOpenWorldDeterministicPreflightV1,
  createTextOpenWorldDeterministicPreflightExecutorV1,
  createTextOpenWorldSystemFinalizeExecutorV1,
  validateTextOpenWorldDeterministicPreflightV1,
  validateTextOpenWorldSystemFinalizeArtifactsV1,
  type TextOpenWorldSystemFinalizeInputContextV1,
  type TextOpenWorldSystemFinalizeModelRunnerV1,
} from '../../src/lib/open-world/system-finalize-production'
import {
  createTextOpenWorldBalanceReviewExecutorV1,
  createTextOpenWorldSemanticReviewExecutorV1,
  validateTextOpenWorldBalanceReviewV1,
  validateTextOpenWorldSemanticReviewV1,
  type TextOpenWorldBalanceReviewInputContextV1,
  type TextOpenWorldQualityReviewModelRunnerV1,
  type TextOpenWorldSemanticReviewInputContextV1,
} from '../../src/lib/open-world/quality-review-production'
import { TEXT_OPEN_WORLD_EFFECT_OPERATIONS_V1 } from '../../src/lib/types/text-open-world-effect'
import type {
  ProductRuntimeEvent,
  TextOpenWorldGameplayRulesetSkeletonV1,
  TextOpenWorldMainlineThreadV1,
  TextOpenWorldPlayerBuildV1,
  TextOpenWorldRegionSkeletonV1,
  TextOpenWorldRegionNarrativePacksV1,
  TextOpenWorldContentRequirementManifestV1,
  TextOpenWorldQuestSkeletonsV1,
  TextOpenWorldProgressionCatalogsV1,
  TextOpenWorldEnemyEncounterCatalogV1,
  TextOpenWorldItemRewardCatalogV1,
  TextOpenWorldCraftingEconomyCatalogV1,
  TextOpenWorldNpcRuntimeCatalogV1,
  TextOpenWorldMapInteractionCatalogV1,
  TextOpenWorldQuestDesignDocumentsV1,
  TextOpenWorldDirectorDecksV1,
  TextOpenWorldSceneScriptsV1,
  TextOpenWorldChoiceContractsV1,
  TextOpenWorldActionBindingsV1,
  TextOpenWorldPresentationProfileV1,
  TextOpenWorldSystemConfigsV1,
  TextOpenWorldMediaRequirementsV1,
  TextOpenWorldContentBudgetV1,
  TextOpenWorldDeterministicPreflightV1,
  TextOpenWorldBalanceReviewV1,
  TextOpenWorldSemanticReviewV1,
  TextOpenWorldIntegrationReportV1,
  TextOpenWorldSignificantThreadsV1,
  TextOpenWorldSourcePinV1,
  TextOpenWorldSourceManifestV1,
} from '../../src/lib/types'
import {
  createTextOpenWorldProductionPlanV1,
} from '../../src/lib/open-world/production-contract'
import {
  createTextOpenWorldSourceCurationExecutorV1,
  type TextOpenWorldSourceCurationModelRunnerV1,
} from '../../src/lib/open-world/source-curation'
import {
  createTextOpenWorldProductionExecutorV1,
  createTextOpenWorldSourceLockExecutorV1,
} from '../../src/lib/open-world/production-executor'
import { readTextOpenWorldCreatorExecutionBriefV1 } from '../../src/lib/open-world/creator-production-start'
import { loadCurrentProductWorldSourceCatalogV1, seedCurrentProductWorld } from '../helpers/current-product-world'
import { seedSaltRidgeWorldV1 } from '../helpers/salt-ridge-world'
import { seedAuthorizedTextOpenWorldCreatorBuildV1 } from '../helpers/text-open-world-creator-build'
import {
  createTextOpenWorldReleaseQaExecutorV1,
  createTextOpenWorldRuntimePackageExecutorV1,
} from '../../src/lib/open-world/runtime-package-production'
import {
  parseProductRuntimePackageV1,
} from '../../src/lib/product-production/runtime-package'
import { parseTextOpenWorldModulesV1 } from '../../src/lib/open-world/modules'
import { levelForTextOpenWorldExperienceV1 } from '../../src/lib/open-world/progression'
import { projectTextOpenWorldPlayerMapScreenV1 } from '../../src/lib/open-world/player-map'
import { createTextOpenWorldActionRegistryV1 } from '../../src/lib/open-world/action-registry'
import { createTextOpenWorldEffectCatalogV1 } from '../../src/lib/open-world/effect-dsl'
import { createTextOpenWorldQuestTransitionCatalogV1 } from '../../src/lib/open-world/quest-state-machine'
import { projectTextOpenWorldQuestHistoryV1 } from '../../src/lib/open-world/quest-history'
import { createTextOpenWorldDirectorQuestInstanceV1 } from '../../src/lib/open-world/quests'
import {
  applyTextOpenWorldSessionEventV1,
  createInitialTextOpenWorldSessionProjectionV1,
  deriveTextOpenWorldContextsV1,
} from '../../src/lib/open-world/session-projection'

/** Domain-stage unit tests intentionally seed accepted upstream fixtures
 * without manufacturing durable scheduler Runs. Production code must use the
 * verified Artifact adoption boundary instead. */
async function acceptProductBuildArtifact(input: {
  scope: WorkspaceScope
  buildId: number
  controlEpoch: number
  artifactKey: string
  requirementKey?: string | null
  kind: ProductBuildArtifactKindV1
  mediaKind?: ProductBuildArtifactRecordV1['mediaKind']
  payload: unknown
  metadata?: unknown
  quality?: unknown
  rights?: unknown
  contentHash?: string
  blobObjectId?: number | null
  mimeType?: string | null
  byteSize?: number
  inputHash: string
}): Promise<ProductBuildArtifactRecordV1> {
  const payloadJson = canonicalProductProductionJsonV2(input.payload)
  const contentHash = input.contentHash ?? await hashProductProductionValueV2(input.payload)
  const rows = await db.productBuildArtifacts
    .where('[buildId+artifactKey+version]')
    .between([input.buildId, input.artifactKey, 0], [input.buildId, input.artifactKey, Number.MAX_SAFE_INTEGER])
    .toArray()
  const now = Date.now()
  const row: ProductBuildArtifactRecordV1 = {
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    buildId: input.buildId,
    artifactKey: input.artifactKey,
    requirementKey: input.requirementKey ?? null,
    version: Math.max(0, ...rows.map(item => item.version)) + 1,
    kind: input.kind,
    mediaKind: input.mediaKind ?? null,
    status: 'accepted',
    producerRunId: null,
    producerReceiptHash: null,
    controlEpoch: input.controlEpoch,
    inputHash: input.inputHash,
    contentHash,
    payloadJson,
    metadataJson: canonicalProductProductionJsonV2(input.metadata ?? {}),
    qualityJson: canonicalProductProductionJsonV2(input.quality ?? {}),
    rightsJson: canonicalProductProductionJsonV2(input.rights ?? {}),
    blobObjectId: input.blobObjectId ?? null,
    mimeType: input.mimeType ?? null,
    byteSize: input.byteSize ?? new TextEncoder().encode(payloadJson).byteLength,
    parentArtifactHash: null,
    carriedFrom: null,
    createdAt: now,
    updatedAt: now,
  }
  const id = await db.productBuildArtifacts.add(row) as number
  return { ...row, id }
}

const CAPABILITY_HASH = 'b'.repeat(64)
const NOW = 1_788_720_000_000

function bindingReceipt(requirementKey: string) {
  return {
    schema: 'storyforge.provider-binding-receipt' as const,
    version: 1 as const,
    requirementKey,
    adapterId: 'configured-text.v1' as const,
    adapterVersion: 1 as const,
    provider: 'test',
    model: 'test-model',
    endpointOrigin: 'https://example.invalid',
    executionLocation: 'browser-direct' as const,
    credentialSource: 'existing-ai-config' as const,
    credentialPresent: true as const,
    capabilityHash: CAPABILITY_HASH,
    boundAt: NOW,
    receiptHash: 'c'.repeat(64),
  }
}

function curationRunner(protagonistResourceKey: string): TextOpenWorldSourceCurationModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as {
      units: Array<{ unitKey: string; sourceResourceKey: string; content: string }>
    }
    const target = context.units.find(unit => unit.sourceResourceKey === protagonistResourceKey) ?? context.units[0]!
    const quote = target.content.slice(0, Math.min(20, target.content.length))
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-source-curation-draft',
        version: 1,
        unitKeys: context.units.map(unit => unit.unitKey),
        claims: [{
          claimKind: 'plot',
          canonicalName: '盐脊港核心冒险',
          statement: '来信调查者从盐脊港危机出发，在地区探索中成长并守住核心目标。',
          entityKeys: ['story.mist-harbor', 'character.linzho'],
          coverageTags: [
            'story-core', 'protagonist', 'core-conflict', 'character',
            'faction', 'place', 'timeline',
          ],
          confidence: 90,
          evidence: [{ unitKey: target.unitKey, quote, start: 0, end: quote.length }],
        }],
        gaps: [],
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: { inputTokens: 300, outputTokens: 180 },
    }
  }
}

function experienceRunner(options: { forgedClaim?: boolean } = {}): TextOpenWorldExperienceModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldExperienceInputContextV1
    const claimKey = options.forgedClaim ? 'source.claim.forged' : (context.protagonistCandidates[0]?.claimKeys[0] ?? context.selectedClaims[0]!.claimKey)
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-experience-draft',
        version: 1,
        experience: {
          pitch: '在持续演化的盐脊港及周边地区调查危机，通过主线、重要支线与地区冒险逐步成长。',
          playerFantasy: '成为能够旅行、战斗、调查并影响局部关系的来信调查者。',
          narrativePillars: ['受保护的长程主线', '地区化重要故事', '有后果的边界自由'],
          regionalVarietyPromise: '每个地区具有不同人物需求、风险、资源与可抛弃的小故事。',
          growthPromise: '通过任务、战斗与制作稳定获得等级、技能、装备和关系反馈。',
          toneGuide: ['边地悬疑', '克制', '冒险成长'],
          sourceClaimKeys: [claimKey],
        },
        protagonist: {
          identitySummary: '澜砂是熟悉盐脊港规则、必须承担守护责任的来信调查者。',
          motivations: ['追查危机来源', '保护仍在运行的港口秩序'],
          personalStakes: ['失败会让家园继续失去安全边界'],
          sourceClaimKeys: [claimKey],
        },
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function fixture(productionBudget: Partial<ProductProductionBriefV3['productionBudget']> = {}, multipleClaims = false, authorDefined = false) {
  const owned = await seedCurrentProductWorld(`TOW P2 ${crypto.randomUUID()}`)
  const suggestions = await suggestProductStartingPoints({
    scope: owned.scope,
    worldReleaseId: owned.release.id!,
  })
  const characterStart = suggestions.suggestions.find(item => item.kind === 'character')!
  const draft = await draftProductProductionBriefV3({
    scope: owned.scope,
    worldReleaseId: owned.release.id!,
    suggestionKey: characterStart.suggestionKey,
    productType: 'text-open-world',
    scale: 'chapter',
    visualLevel: 'key-scenes',
    audioLevel: 'none',
    qualityProfile: 'prototype',
    playerRole: '扮演来信调查者澜砂',
    openingSituation: '从盐脊港潮门危机开始，逐步进入两个完整地区。',
    coreExperience: ['有边界的自由演绎', '长期任务成长', '地区探索'],
    requiredFacts: ['潮汐规则和主角身份必须保持'],
    forbiddenChanges: ['不得让主线核心目标永久失败'],
    contentBoundaries: ['不生成露骨内容'],
    tone: ['边地悬疑', '成长冒险'],
  })
  draft.scale.targetEndingCount = 2
  if (authorDefined) {
    draft.intent.protagonistRefs = []
    draft.intent.playerRole = '林澈是一名外来的测绘学徒，负责核对水尺、查阅账册并协调两地居民。'
  }
  Object.assign(draft.productionBudget, productionBudget)
  const brief = parseProductProductionBriefV3(draft)
  const productionKey = `tow.p2.${crypto.randomUUID()}`
  const created = await executeProductProductionCommand({
    scope: owned.scope,
    now: NOW,
    command: {
      type: 'create-intent',
      commandId: `${productionKey}.intent`,
      productionKey,
      productType: 'text-open-world',
      worldReleaseId: owned.release.id!,
      userText: '生产一个有边界自由的文字开放世界',
    },
  })
  const saved = await executeProductProductionCommand({
    scope: owned.scope,
    productionId: created.productionId,
    now: NOW + 1,
    command: {
      type: 'save-brief-revision',
      commandId: `${productionKey}.brief`,
      expectedStateRevision: 0,
      parentRevision: null,
      brief,
    },
  })
  await executeProductProductionCommand({
    scope: owned.scope,
    productionId: created.productionId,
    now: NOW + 2,
    command: {
      type: 'authorize-start',
      commandId: `${productionKey}.start`,
      expectedStateRevision: 1,
      briefRevision: 1,
      briefHash: saved.result.briefHash as string,
      authorizationNonce: `${productionKey}.author-click`,
    },
  })
  const production = await db.productProductions.get(created.productionId)
  const build = await db.productBuilds
    .where('[productionId+buildNumber]').equals([created.productionId, 1]).first()
  const briefRow = await db.productProductionBriefs
    .where('[productionId+revision]').equals([created.productionId, 1]).first()
  if (!production || !build || !briefRow) throw new Error('测试生产数据创建失败')
  const sourcePlan = await parseProductProductionSourcePlanV1(briefRow)
  const confirmed = await parseConfirmedProductBriefV1({ row: briefRow, sourcePlan })
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: build.buildNumber,
    controlEpoch: build.controlEpoch,
    briefHash: briefRow.briefHash,
    brief,
  })
  const planHash = await hashProductProductionValueV2(plan)
  await db.productBuilds.update(build.id!, {
    planJson: canonicalProductProductionJsonV2(plan),
    planHash,
  })
  const p0 = plan.tasks.find(task => task.taskKey === 'p0.source-lock')!
  const p0Result = await createTextOpenWorldSourceLockExecutorV1({ now: () => NOW + 2 })({
    scope: owned.scope, productionId: production.id!, buildId: build.id!,
    buildNumber: build.buildNumber, controlEpoch: build.controlEpoch,
    planHash, task: p0, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p0-source-lock'),
    contextText: '', inputArtifacts: [], capabilityBindings: [],
    authorResolution: null,
    signal: new AbortController().signal,
  })
  for (const artifact of p0Result.artifacts) {
    await acceptProductBuildArtifact({
      scope: owned.scope, buildId: build.id!, controlEpoch: build.controlEpoch,
      artifactKey: artifact.artifactKey, kind: artifact.kind, payload: artifact.payload,
      quality: artifact.quality, rights: artifact.rights,
      contentHash: artifact.contentHash,
      inputHash: await hashProductProductionValueV2({ stage: 'P0', artifactKey: artifact.artifactKey }),
    })
  }
  const bundle = {
    pin: p0Result.artifacts.find(item => item.artifactKey === 'text-open-world.source-pin')!
      .payload as TextOpenWorldSourcePinV1,
  }
  const p1 = plan.tasks.find(task => task.taskKey === 'p1.source-curation')!
  const p1Result = await createTextOpenWorldSourceCurationExecutorV1({
    runModel: async request => {
      const response = await curationRunner(brief.intent.protagonistRefs[0]!)(request)
      if (!multipleClaims) return response
      const draft = JSON.parse(response.output)
      draft.claims.push({ ...draft.claims[0], canonicalName: '盐脊港身份线索', statement: '来信调查者承担港口调查责任。' })
      return { ...response, output: JSON.stringify(draft) }
    },
    now: () => NOW + 3,
  })({
    scope: owned.scope,
    productionId: production.id!,
    buildId: build.id!,
    buildNumber: build.buildNumber,
    controlEpoch: build.controlEpoch,
    planHash,
    task: p1,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p1-experience-input'),
    contextText: '',
    inputArtifacts: [],
    capabilityBindings: p1.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
  for (const artifact of p1Result.artifacts) {
    await acceptProductBuildArtifact({
      scope: owned.scope,
      buildId: build.id!,
      controlEpoch: build.controlEpoch,
      artifactKey: artifact.artifactKey,
      kind: artifact.kind,
      payload: artifact.payload,
      quality: artifact.quality,
      rights: artifact.rights,
      inputHash: await hashProductProductionValueV2({ stage: 'P1', artifactKey: artifact.artifactKey }),
    })
  }
  const assembled = await assembleContext({
    projectId: owned.scope.projectId,
    scope: owned.scope,
    sourceKeys: ['text-open-world.experience-input'],
    productProductionId: production.id!,
    productBuildId: build.id!,
    inputBudgetMaxTokens: p2InputBudget(plan),
  })
  const p2 = plan.tasks.find(task => task.taskKey === 'p2.experience-design')!
  return {
    ...owned,
    production,
    build,
    brief,
    briefRow,
    confirmed,
    bundle,
    planHash,
    p2,
    contextText: assembled.text,
    context: JSON.parse(assembled.text) as TextOpenWorldExperienceInputContextV1,
    contextEvidence: assembled.sourceEvidence,
  }
}

/**
 * Scheduler integration must start from the formal Creator authorization
 * chain. The broader domain suite intentionally keeps its compact generic
 * fixture because it invokes stage executors directly and does not exercise
 * official Artifact adoption.
 */
async function creatorSchedulerFixture(instructionLocale?: import('../../src/i18n/catalog').LangCode) {
  const owned = await seedSaltRidgeWorldV1(`盐脊 G7 scheduler ${crypto.randomUUID()}`)
  // Every case deletes the test DB; this fixture requires the fresh preset metadata.
  if (!('release' in owned) || !('characterIds' in owned)) {
    throw new Error('正式 Creator scheduler 测试必须新建完整世界夹具')
  }
  const source = await loadCurrentProductWorldSourceCatalogV1({ scope: owned.scope,
    worldReleaseId: owned.release.id!, productType: 'text-open-world' })
  const protagonist = source.characters.find(row => row.name === '旅人澜砂')
  if (!protagonist) throw new Error('盐脊封存世界缺少作者指定的主角')
  const creator = await seedAuthorizedTextOpenWorldCreatorBuildV1({
    instructionLocale,
    source: {
      kind: 'world-release',
      scope: owned.scope,
      localReleaseRecordId: owned.release.id!,
      expectedReleaseHash: owned.release.contentHash,
    },
    sessionKey: `experience-scheduler-${crypto.randomUUID()}`,
    briefScale: {
      endings: 2,
      ordinaryQuests: { minimum: 8, maximum: 10 },
      taskTemplates: { minimum: 5, maximum: 6 },
      randomEvents: { minimum: 16, maximum: 20 },
    },
    briefDraft: {
      gameTitle: '盐脊',
      playerRole: '扮演收到失踪测潮师来信、能够往返两地调查的旅人澜砂。',
      playerFantasy: '从陌生来客成长为能决定盐脊港与沉钟盆地共同未来的行动者。',
      protagonistMode: 'source-character',
      protagonistSourceResourceKey: protagonist.resourceKey,
      protagonistDirective: '选择来源角色旅人澜砂；不得让主角取代迟砾、苒秋、陆衡、苏弦、乌迟或白口的叙事职责。',
      coreGoal: '查明潮脉衰竭，并在不牺牲盐脊港或沉钟盆地居民生存的前提下恢复可持续供水。',
      primaryConflict: '盐脊港主张集中修复旧引潮机，沉钟盆地担心这会再次抽干支井，而白口正在利用双方的不信任。',
      openingSituation: '玩家因迟砾留下的来信抵达白盐码头，从测潮所与港区低潮开始调查。',
      experiencePillars: ['严格顺序主线', '角色与地区重要故事', '地区任务与有界自由探索'],
      toneKeywords: ['边境奇幻', '调查冒险', '共同体抉择'],
      mustKeep: ['潮脉、潮井和旧引潮机规则', '两个地区及十个命名地点', '两个都保障两地生存的结局'],
      allowedInferences: ['允许补齐敌人、技能、装备、配方、奖励、任务实例和表现文本，但只能属于游戏Build。'],
      forbiddenChanges: ['不得让毁灭任一地区或投靠白口成为合规结局', '不得把到达地点本身作为关键主线推进条件'],
      authorNotes: '以盐脊Brief作为G7纵向验收世界，目标总游玩库存3至5小时。',
    },
  })
  const [production, build, briefRow] = await Promise.all([
    db.productProductions.get(creator.productionId),
    db.productBuilds.get(creator.buildId),
    db.productProductionBriefs
      .where('[productionId+revision]')
      .equals([creator.productionId, creator.brief.revision])
      .first(),
  ])
  if (!production?.id || !build?.id || !briefRow?.id) {
    throw new Error('正式 Creator scheduler 测试数据创建失败')
  }
  const contracts = await readTextOpenWorldCreatorExecutionBriefV1({
    briefRow,
    planJson: build.planJson,
  })
  return {
    ...owned,
    production,
    build,
    briefRow,
    brief: contracts.executionBrief,
  }
}

function p2InputBudget(plan: Awaited<ReturnType<typeof createTextOpenWorldProductionPlanV1>>): number {
  return plan.tasks.find(task => task.taskKey === 'p2.experience-design')!.budgetReservation.inputTokens
}

async function executeP2(
  input: Awaited<ReturnType<typeof fixture>>,
  runModel: TextOpenWorldExperienceModelRunnerV1 = experienceRunner(),
) {
  return createTextOpenWorldExperienceDesignExecutorV1({
    runModel,
    now: () => NOW + 4,
  })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.p2,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p2-experience-design'),
    contextText: input.contextText,
    inputArtifacts: [],
    capabilityBindings: input.p2.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function resultArtifacts(result: Awaited<ReturnType<typeof executeP2>>): TextOpenWorldExperienceDesignArtifactsV1 {
  return {
    gameBrief: result.artifacts.find(item => item.artifactKey === 'text-open-world.game-brief')!.payload as TextOpenWorldExperienceDesignArtifactsV1['gameBrief'],
    experienceContract: result.artifacts.find(item => item.artifactKey === 'text-open-world.experience-contract')!.payload as TextOpenWorldExperienceDesignArtifactsV1['experienceContract'],
    protagonistAsset: result.artifacts.find(item => item.artifactKey === 'text-open-world.protagonist-asset')!.payload as TextOpenWorldExperienceDesignArtifactsV1['protagonistAsset'],
  }
}

function rulesetRunner(options: { forgedClaim?: boolean } = {}): TextOpenWorldGameplayRulesetModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldGameplayRulesetInputContextV1
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-gameplay-ruleset-draft',
        version: 1,
        rulesetTitle: '盐脊港标准冒险规则',
        summary: '用简洁的成长、回合战斗、装备、制作和经济规则支撑以叙事为核心的地区冒险。',
        attributes: {
          power: { label: '腕力', meaning: '决定武器攻击的基础能力。' },
          vitality: { label: '坚韧', meaning: '决定生命上限与防御能力。' },
          agility: { label: '身法', meaning: '决定先手与暴击倾向。' },
        },
        skillResourceLabel: '战技点',
        equipmentSlotLabels: { weapon: '武器', armor: '护具', accessory: '信物' },
        currencyLabel: '港票',
        difficultyLabel: '标准',
        sourceClaimKeys: [options.forgedClaim ? 'source.claim.forged' : context.sourceLedger.claims[0]!.claimKey],
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function rulesetFixture(multipleClaims = false) {
  const input = await fixture({}, multipleClaims)
  const runner = experienceRunner()
  const p2Result = await executeP2(input, async request => {
    const response = await runner(request)
    if (!multipleClaims) return response
    const draft = JSON.parse(response.output)
    const keys = input.context.selectedClaims.map(claim => claim.claimKey)
    draft.experience.sourceClaimKeys = keys
    draft.protagonist.sourceClaimKeys = keys
    return { ...response, output: JSON.stringify(draft) }
  })
  for (const artifact of p2Result.artifacts) {
    await acceptProductBuildArtifact({
      scope: input.scope,
      buildId: input.build.id!,
      controlEpoch: input.build.controlEpoch,
      artifactKey: artifact.artifactKey,
      kind: artifact.kind,
      payload: artifact.payload,
      quality: artifact.quality,
      rights: artifact.rights,
      inputHash: await hashProductProductionValueV2({ stage: 'P2', artifactKey: artifact.artifactKey }),
    })
  }
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p2.gameplay-ruleset')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.gameplay-ruleset-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    rulesetContextText: assembled.text,
    rulesetContext: JSON.parse(assembled.text) as TextOpenWorldGameplayRulesetInputContextV1,
    rulesetContextEvidence: assembled.sourceEvidence,
  }
}

async function executeRuleset(
  input: Awaited<ReturnType<typeof rulesetFixture>>,
  runModel: TextOpenWorldGameplayRulesetModelRunnerV1 = rulesetRunner(),
) {
  return createTextOpenWorldGameplayRulesetExecutorV1({ runModel, now: () => NOW + 5 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p2-gameplay-ruleset'),
    contextText: input.rulesetContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function playerBuildRunner(options: { sameAttributes?: boolean } = {}): TextOpenWorldPlayerBuildModelRunnerV1 {
  return async input => ({
    output: JSON.stringify({
      schema: 'storyforge.text-open-world-player-build-draft',
      version: 1,
      identity: {
        pronouns: '他',
        appearance: '披着受潮的旅人短斗篷，随身带着迟砾来信和盐路留下的白痕。',
        background: '澜砂因迟砾的来信来到盐脊，在两地旧立场之外承担调查责任。',
        personality: '谨慎、坚韧，对陌生线索保持克制的好奇。',
        publicKnowledge: '两地居民只知道他是受迟砾来信吸引而来的外乡调查者。',
        privateKnowledge: '他担心自己无法同时守住港口秩序和身边的人。',
        shortGoal: '查清潮门附近的首批异常。',
        longGoal: '在地区冒险与成长中阻止危机吞没盐脊港。',
        portrayal: '用简短观察和务实判断回应世界，对危机保持警惕但不冷漠。',
      },
      playstyleTitle: '敏锐的来信调查者',
      playstyleSummary: '以观察后的迅速出手为主，同时保留正面解决危险的能力。',
      primaryAttribute: 'agility',
      secondaryAttribute: options.sameAttributes ? 'agility' : 'power',
      basicAttack: { title: '盐钩挥击', description: '用旅行盐钩进行可靠的普通攻击。' },
      signatureSkill: {
        title: '潮隙突袭',
        description: '抓住敌人动作间隙快速突进，形成一次高压攻击。',
        combatPurpose: 'burst-damage',
      },
      starterWeapon: { title: '旧旅行盐钩', description: '便于在仓道和井台狭窄环境中挥动的基础武器。' },
      recoveryConsumable: { title: '盐草敷包', description: '用于战斗中稳定伤势的基础恢复用品。' },
    }),
    bindingReceipt: bindingReceipt(input.requirementKey),
    usage: null,
  })
}

async function playerBuildFixture() {
  const input = await rulesetFixture()
  const rulesetResult = await executeRuleset(input)
  for (const artifact of rulesetResult.artifacts) {
    await acceptProductBuildArtifact({
      scope: input.scope,
      buildId: input.build.id!,
      controlEpoch: input.build.controlEpoch,
      artifactKey: artifact.artifactKey,
      kind: artifact.kind,
      payload: artifact.payload,
      quality: artifact.quality,
      rights: artifact.rights,
      inputHash: await hashProductProductionValueV2({ stage: 'P2', artifactKey: artifact.artifactKey }),
    })
  }
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p4.player-build')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.player-build-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    playerBuildContextText: assembled.text,
    playerBuildContext: JSON.parse(assembled.text) as TextOpenWorldPlayerBuildInputContextV1,
    playerBuildContextEvidence: assembled.sourceEvidence,
  }
}

async function executePlayerBuild(
  input: Awaited<ReturnType<typeof playerBuildFixture>>,
  runModel: TextOpenWorldPlayerBuildModelRunnerV1 = playerBuildRunner(),
) {
  return createTextOpenWorldPlayerBuildExecutorV1({ runModel, now: () => NOW + 6 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p4-player-build'),
    contextText: input.playerBuildContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function storyArchitectureRunner(options: {
  forgedClaim?: boolean
  badPromiseOrder?: boolean
} = {}): TextOpenWorldStoryArchitectureModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldStoryArchitectureInputContextV1
    const claimKey = options.forgedClaim
      ? 'source.claim.forged'
      : context.sourceLedger.selectedClaims[0]!.claimKey
    const sourceClaimKeys = [claimKey]
    const endings = [
      {
        title: '共潮议约', outcomeSummary: '两地共同管理中央引潮机，贸易恢复并由公开议约监督水源。',
        differentiationAxis: '地区协作与权力共享', decisivePlayerValue: '信任与共同责任',
        coreGoalResolution: '澜砂恢复两地可持续供水，并建立共同维护潮门的新秩序。',
        eligiblePathSummary: '适合持续帮助各地区并维护合作关系的游玩路径。', sourceClaimKeys,
      },
      {
        title: '分井新路', outcomeSummary: '两地修复支井并保留互助通道，以分散维护替代中央垄断。',
        differentiationAxis: '支井自治与跨地互助', decisivePlayerValue: '地方自主与可持续分流',
        coreGoalResolution: '澜砂通过分流配方和支井修复恢复两地供水，终止中央潮门危机。',
        eligiblePathSummary: '适合修复支井、获得盆地支持并保护地方自主的游玩路径。', sourceClaimKeys,
      },
    ]
    while (endings.length < context.gameBrief.scale.endingCount) {
      const number = endings.length + 1
      endings.push({
        title: `新约余波${number}`,
        outcomeSummary: `危机被终止，沿岸以第${number}种责任安排进入重建。`,
        differentiationAxis: `重建责任分配${number}`,
        decisivePlayerValue: `长期选择组合${number}`,
        coreGoalResolution: '澜砂终止潮门危机，并让沿岸获得继续重建的条件。',
        eligiblePathSummary: `适合形成第${number}种地区后果组合的游玩路径。`,
        sourceClaimKeys,
      })
    }
    const allEndingNumbers = endings.map((_, index) => index + 1)
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-story-architecture-draft',
        version: 1,
        title: '盐脊港潮门纪事',
        logline: '澜砂从潮门异变出发，穿行多个地区查清危机，并以不同代价守住盐脊港。',
        themeStatement: '守护不是维持原状，而是在代价中选择应由谁共同承担未来。',
        coreConflict: {
          coreGoal: '终止持续吞没盐脊港边界的潮门危机。',
          protagonistDrive: '守住家园并查明危机为何重现。',
          opposingForce: '利用旧港盟约裂痕扩散潮灾的幕后力量。',
          conflictMechanism: '每次局部解围都会揭开更深的地区利益冲突，并迫使澜砂寻找可持续的解决办法。',
          personalStakes: '澜砂可能失去两地信任，也可能让迟砾的证据再次被利益冲突掩埋。',
          regionalStakes: '各地区可能因互不信任而拒绝协作，逐步失去安全边界。',
          worldStakes: '潮门秩序崩解会让沿岸聚落长期暴露在失控潮灾中。',
        },
        macroBeats: [
          {
            phase: 'opening', title: '潮门失序',
            dramaticPurpose: '让主角接受迟砾的调查委托并确认衰竭不是偶发事故。',
            protagonistChange: '从执行日常职责转为主动追查异常。',
            requiredReveal: '潮门异变与旧港盟约留下的裂痕有关。',
            spatialFunctionNeeds: ['提供安全起点与首个危机现场'], sourceClaimKeys,
          },
          {
            phase: 'rising', title: '分裂的沿岸',
            dramaticPurpose: '通过地区矛盾扩张冲突，并让成长与盟友关系成为必要条件。',
            protagonistChange: '认识到单靠个人武力无法维持多个地区的安全。',
            requiredReveal: '不同地区掌握互相矛盾但都真实的危机线索。',
            spatialFunctionNeeds: ['承载差异化地区需求与成长冒险'], sourceClaimKeys,
          },
          {
            phase: 'turning-point', title: '旧约真相',
            dramaticPurpose: '重释危机成因，使玩家此前的地区经历获得新的意义。',
            protagonistChange: '从寻找单一敌人转为处理制度与个人共同造成的后果。',
            requiredReveal: '旧盟约曾以牺牲边缘地区换取盐脊港稳定。',
            spatialFunctionNeeds: ['提供真相揭示与价值冲突场所'], sourceClaimKeys,
          },
          {
            phase: 'convergence', title: '沿岸集结',
            dramaticPurpose: '让重要关系、地区状态与玩家价值选择汇入最终行动。',
            protagonistChange: '决定以怎样的协作关系承担修复秩序的代价。',
            requiredReveal: '危机可被终止，但不同方案会留下不同的地区后果。',
            spatialFunctionNeeds: ['汇聚重要人物和地区后果'], sourceClaimKeys,
          },
          {
            phase: 'resolution', title: '新灯亮起',
            dramaticPurpose: '完成核心目标，并按玩家长期选择呈现不同但兼容的结局。',
            protagonistChange: '成为能够定义新秩序而不只是服从旧规则的守护者。',
            requiredReveal: '新的安全边界取决于澜砂此前建立的信任与选择的代价。',
            spatialFunctionNeeds: ['承载终局行动与结局回收'], sourceClaimKeys,
          },
        ],
        endings,
        promises: [
          {
            kind: 'core-conflict', statement: '潮门危机能够被查明并最终终止。',
            setupBeatNumber: 1, setupDescription: '首场异变证明危机正在扩张。',
            callbacks: [{ beatNumber: options.badPromiseOrder ? 1 : 2, function: 'escalate', description: '沿岸异变升级并波及更多地区。' }],
            payoffBeatNumber: 5, payoffDescription: '玩家完成终局行动，两个结局都真正终止危机。',
            endingNumbers: allEndingNumbers, sourceClaimKeys,
          },
          {
            kind: 'character', statement: '澜砂会从受来信引导的外乡调查者成长为新秩序的推动者。',
            setupBeatNumber: 1, setupDescription: '澜砂最初只想完成迟砾来信中的调查委托。',
            callbacks: [{ beatNumber: 3, function: 'recontextualize', description: '旧约真相迫使他重新理解职责。' }],
            payoffBeatNumber: 5, payoffDescription: '他的价值选择决定新秩序的形式。',
            endingNumbers: [1], sourceClaimKeys,
          },
          {
            kind: 'world', statement: '多个地区的局部冒险会汇成可见的世界后果。',
            setupBeatNumber: 1, setupDescription: '盐脊港首先暴露地区间依赖。',
            callbacks: [{ beatNumber: 3, function: 'complicate', description: '地区利益让共同解决方案变得困难。' }],
            payoffBeatNumber: 5, payoffDescription: '终局呈现各地区如何共同存续或保持自主。',
            endingNumbers: allEndingNumbers, sourceClaimKeys,
          },
          {
            kind: 'mystery', statement: '旧港盟约隐藏的牺牲会被逐层揭露并得到回应。',
            setupBeatNumber: 2, setupDescription: '矛盾线索暗示旧约记录不完整。',
            callbacks: [{ beatNumber: 4, function: 'recontextualize', description: '集结前揭示旧约与幕后力量的关系。' }],
            payoffBeatNumber: 5, payoffDescription: '终局处理旧约遗留的制度性代价。',
            endingNumbers: [2], sourceClaimKeys,
          },
        ],
        explicitAssumptionGapKeys: [],
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function storyArchitectureFixture() {
  const input = await rulesetFixture()
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p3.story-architecture')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.story-architecture-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    storyContextText: assembled.text,
    storyContext: JSON.parse(assembled.text) as TextOpenWorldStoryArchitectureInputContextV1,
    storyContextEvidence: assembled.sourceEvidence,
  }
}

async function executeStoryArchitecture(
  input: Awaited<ReturnType<typeof storyArchitectureFixture>>,
  runModel: TextOpenWorldStoryArchitectureModelRunnerV1 = storyArchitectureRunner(),
) {
  return createTextOpenWorldStoryArchitectureExecutorV1({ runModel, now: () => NOW + 7 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p3-story-architecture'),
    contextText: input.storyContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function storyArtifacts(
  result: Awaited<ReturnType<typeof executeStoryArchitecture>>,
): TextOpenWorldStoryArchitectureArtifactsV1 {
  return {
    storyArc: result.artifacts.find(item => item.artifactKey === 'text-open-world.story-arc')!.payload as TextOpenWorldStoryArchitectureArtifactsV1['storyArc'],
    endingContracts: result.artifacts.find(item => item.artifactKey === 'text-open-world.ending-contracts')!.payload as TextOpenWorldStoryArchitectureArtifactsV1['endingContracts'],
    narrativePromises: result.artifacts.find(item => item.artifactKey === 'text-open-world.narrative-promises')!.payload as TextOpenWorldStoryArchitectureArtifactsV1['narrativePromises'],
  }
}

function regionSkeletonRunner(options: {
  forgedClaim?: boolean
  disconnected?: boolean
} = {}): TextOpenWorldRegionSkeletonModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldRegionSkeletonInputContextV1
    const claimKey = options.forgedClaim
      ? 'source.claim.forged'
      : context.sourceLedger.selectedClaims[0]!.claimKey
    const grounding = (beatNumber: number) => ({
      sourceClaimKeys: [claimKey],
      storyNeedRefs: [{ beatNumber, needNumber: 1 }],
    })
    const connections = [
      [1, 2, 'near', 'safe'], [1, 3, 'near', 'safe'], [2, 4, 'medium', 'ordinary'],
      [4, 5, 'near', 'ordinary'], [5, 6, 'far', 'ordinary'], [6, 7, 'near', 'safe'],
      [6, 8, 'medium', 'ordinary'], [8, 9, 'medium', 'dangerous'], [9, 10, 'near', 'safe'],
    ].map(([fromLocationNumber, toLocationNumber, distanceBand, riskProfile], index) => ({
      fromLocationNumber,
      toLocationNumber,
      distanceBand,
      description: `第${index + 1}条道路连接相邻的生活、调查与冒险空间。`,
      riskProfile,
      connectionPurpose: '让玩家可自由往返，并为后续任务提供不依赖到达触发的空间路径。',
      ...grounding(Math.min(5, index + 1)),
    }))
    if (options.disconnected) connections.splice(4, 1)
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-region-skeleton-draft',
        version: 1,
        startingRegionNumber: 1,
        startingLocationNumber: 1,
        regions: [
          {
            title: '盐脊港',
            description: '码头、测潮所、集市与仓道共同维持的港口核心，也是玩家最初理解衰竭危机的安全起点。',
            theme: '职责、日常秩序与最初裂痕',
            narrativeRole: '承载开场危机、主角身份和最终回到家园时可见的变化。',
            ...grounding(1),
            hubLocationNumber: 5,
            locations: [
              {
                title: '白盐码头', description: '商旅和居民出入的港口码头，低潮与供水紧张的迹象已清晰可见。',
                kind: 'settlement', purpose: '提供开局叙事、安全服务、制作与地区旅行枢纽。',
                functions: ['narrative', 'service', 'crafting', 'travel'],
                earlyArrivalDescription: '主线未推进时，这里仍保持日常港务、基础服务和可反复调查的公开痕迹。',
                ...grounding(1),
              },
              {
                title: '测潮所', description: '保存水尺、测潮档案和迟砾工作痕迹的石屋。',
                kind: 'landmark', purpose: '承载主线调查、世界规则解释和后续证据回收。',
                functions: ['narrative', 'exploration'],
                earlyArrivalDescription: '玩家可查看公开记录与远眺沿岸，但关键真相不会因抵达而自动揭示。',
                ...grounding(5),
              },
              {
                title: '盐灯集市', description: '交易盐货、药剂、武器和修井材料的港口集市。',
                kind: 'interior', purpose: '为装备制作、补给和普通居民委托预留功能空间。',
                functions: ['service', 'crafting', 'exploration'],
                earlyArrivalDescription: '工匠只提供与当前进度相符的普通服务，不泄露尚未发生的任务信息。',
                ...grounding(2),
              },
              {
                title: '风蚀仓道', description: '盐风侵蚀的仓储道路，散布材料、运输痕迹与危险生物。',
                kind: 'wilderness', purpose: '提供探索、基础战斗和地区小事件空间。',
                functions: ['exploration', 'combat'],
                earlyArrivalDescription: '这里始终可进行普通探索和战斗，主线相关遗留物只有在条件满足后才进入场景。',
                ...grounding(2),
              },
              {
                title: '北潮门', description: '穿过盐脊高地的北侧潮门，是两地旧盐路与港区的交界。',
                kind: 'landmark', purpose: '作为盐脊港地区出口、旅行服务点和到访后解锁的快速旅行点。',
                functions: ['narrative', 'service', 'travel'],
                earlyArrivalDescription: '守门人只提供普通道路消息和旅行服务，不会因玩家提前到达而触发主线或公开隐藏真相。',
                ...grounding(2),
              },
            ],
          },
          {
            title: '沉钟盆地',
            description: '与盐脊港互相依赖却长期保留戒心的低地聚落，分布村庄、营地、枯井与旧设施。',
            theme: '地区利益、旧约代价与协作选择',
            narrativeRole: '扩展地区差异，承载冲突升级、真相揭示、集结和终局选择。',
            sourceClaimKeys: [claimKey],
            storyNeedRefs: [2, 3, 4, 5].map(beatNumber => ({ beatNumber, needNumber: 1 })),
            hubLocationNumber: 5,
            locations: [
              {
                title: '沉钟村', description: '盆地居民交换物资、维护井钟并讨论供水的生活中心。',
                kind: 'settlement', purpose: '提供第二地区服务、旅行枢纽、地方传闻和重要人物交汇点。',
                functions: ['narrative', 'service', 'travel'],
                earlyArrivalDescription: '提前到达时只呈现日常贸易与当地态度，重要人物保持安全等待而不自动开场。',
                ...grounding(2),
              },
              {
                title: '拾潮营地', description: '拾潮民议会活动并保存地方证词与旧盐路索引的营地。',
                kind: 'interior', purpose: '为调查与分阶段真相揭示提供可控的叙事空间。',
                functions: ['narrative', 'exploration'],
                earlyArrivalDescription: '玩家只能阅读公开索引，关键卷宗由后续明确任务条件开放而非到达触发。',
                ...grounding(3),
              },
              {
                title: '枯井群', description: '盐化水井和旧管道散布的荒地，危险生物与设施遗迹藏在井间。',
                kind: 'dungeon', purpose: '承载成长战斗、资源探索和危机升级的环境证据。',
                functions: ['combat', 'exploration'],
                earlyArrivalDescription: '普通敌人与资源始终存在，涉及核心危机的场景在主线到达前不会加载。',
                ...grounding(2),
              },
              {
                title: '旧引潮机', description: '曾以盆地支井为代价维持港口的中央设施，也是终局冲突的核心现场。',
                kind: 'landmark', purpose: '承载地区群像、后果汇聚与多结局前的价值选择。',
                functions: ['narrative', 'exploration'],
                earlyArrivalDescription: '非关键议事和居民争论可正常发生，主线集结必须由明确任务阶段启动。',
                sourceClaimKeys: [claimKey],
                storyNeedRefs: [{ beatNumber: 4, needNumber: 1 }, { beatNumber: 5, needNumber: 1 }],
              },
              {
                title: '南井台', description: '俯瞰盆地支井的公共平台，也是分流方案与共同议约的终局现场。',
                kind: 'landmark', purpose: '作为沉钟盆地的旅行服务点、第二快速旅行点与合规结局地点。',
                functions: ['narrative', 'service', 'travel'],
                earlyArrivalDescription: '平台保持公共通行与日常水位观测，治理结局只能由最终任务Action解锁。',
                sourceClaimKeys: [claimKey],
                storyNeedRefs: [{ beatNumber: 5, needNumber: 1 }],
              },
            ],
          },
        ],
        connections,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function regionSkeletonFixture() {
  const input = await storyArchitectureFixture()
  const storyResult = await executeStoryArchitecture(input)
  for (const artifact of storyResult.artifacts) {
    await acceptProductBuildArtifact({
      scope: input.scope,
      buildId: input.build.id!,
      controlEpoch: input.build.controlEpoch,
      artifactKey: artifact.artifactKey,
      kind: artifact.kind,
      payload: artifact.payload,
      quality: artifact.quality,
      rights: artifact.rights,
      inputHash: await hashProductProductionValueV2({ stage: 'P3', artifactKey: artifact.artifactKey }),
    })
  }
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p4.region-skeleton')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.region-skeleton-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    regionContextText: assembled.text,
    regionContext: JSON.parse(assembled.text) as TextOpenWorldRegionSkeletonInputContextV1,
    regionContextEvidence: assembled.sourceEvidence,
  }
}

async function executeRegionSkeleton(
  input: Awaited<ReturnType<typeof regionSkeletonFixture>>,
  runModel: TextOpenWorldRegionSkeletonModelRunnerV1 = regionSkeletonRunner(),
) {
  return createTextOpenWorldRegionSkeletonExecutorV1({ runModel, now: () => NOW + 8 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p4-region-skeleton'),
    contextText: input.regionContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function mainlineRunner(options: {
  badBeatOrder?: boolean
  invalidLocation?: boolean
} = {}): TextOpenWorldMainlineModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldMainlineInputContextV1
    const stage = (
      title: string,
      storyBeatNumber: number,
      regionNumbers: number[],
      locationNumbers: number[],
      gameplayFocus: string[],
      requiredReveal: string,
      stageOutcome: string,
      durationWeight: number,
    ) => ({
      title,
      summary: `${title}把故事宏观节拍转成玩家可调查、对话、探索或战斗完成的阶段。`,
      dramaticQuestion: `玩家如何在${title}中继续守住核心目标？`,
      storyBeatNumber,
      regionNumbers,
      locationNumbers,
      gameplayFocus,
      playerGoals: ['收集当前阶段的可靠信息', '通过明确行动解决本阶段核心阻力'],
      requiredReveal,
      stageOutcome,
      protectionNeeds: ['关键线索必须可重新获取', '承担主线信息的角色或替代入口必须受保护'],
      recoveryDescription: '战斗失败可从战前重试或复活后再次进入；拒绝、资源不足或普通世界状态不会永久关闭调查入口。',
      durationWeight,
    })
    const stages = [
      stage('来信与低潮', 1, [1], [options.invalidLocation ? 99 : 1, 2], ['dialogue', 'investigation'], '确认迟砾失踪与港区低潮并非偶发事故。', '澜砂正式承担调查责任并获得下一阶段明确入口。', 1),
      stage('空白水尺', 2, [1], [3, 4], ['exploration', 'combat'], '被抹去的水尺记录表明异常正在沿地区依赖扩散。', '玩家获得进入沉钟盆地调查所需的公开线索与成长准备。', 1),
      stage('两地的水', 2, [2], [6], ['dialogue', 'exploration'], '不同地区掌握互相矛盾但真实的潮井证词。', '玩家理解两地利益冲突，并建立继续查证的路径。', 1),
      stage('旧机之下', options.badBeatOrder ? 1 : 3, [2], [8, 9], ['investigation', 'choice'], '旧引潮方案曾以盆地支井为代价维持港口稳定。', '旧设施真相被确认，核心冲突从寻找单一事故转向修复失衡秩序。', 2),
      stage('谁动了潮门', 4, [1, 2], [5, 9], ['combat', 'preparation'], '白口正在利用旧设施和两地不信任制造短缺。', '人为操控被揭露，终局所需的行动窗口被建立。', 1),
      stage('引潮机决战', 4, [1, 2], [5, 9], ['dialogue', 'choice', 'preparation'], '地区关系、维修准备和长期选择将影响解决方案的代价。', '白口被阻止，多个地区后果汇入最终行动，两个合规方案同时保持可达。', 2),
      stage('新的潮线', 5, [1, 2], [2, 10], ['choice', 'investigation'], '可持续供水取决于此前建立的信任、分流知识与治理选择。', '两地供水恢复，并按玩家长期价值选择进入合规结局。', 1),
    ]
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-mainline-draft',
        version: 1,
        title: '盐脊潮脉主线',
        summary: '澜砂从迟砾来信与港区低潮出发，调查两地水源、揭露白口操控并恢复可持续供水。',
        stages,
        endingRoutes: context.endingContracts.endings.map(ending => ({
          endingNumber: ending.order,
          routeSummary: `最终Stage根据玩家长期选择表达“${ending.title}”，但都完成终止潮门危机的核心目标。`,
        })),
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function acceptTaskArtifacts(
  input: Awaited<ReturnType<typeof regionSkeletonFixture>>,
  artifacts: ProductProductionTaskArtifactV1[],
  stage: string,
) {
  for (const artifact of artifacts) {
    await acceptProductBuildArtifact({
      scope: input.scope,
      buildId: input.build.id!,
      controlEpoch: input.build.controlEpoch,
      artifactKey: artifact.artifactKey,
      kind: artifact.kind,
      payload: artifact.payload,
      quality: artifact.quality,
      rights: artifact.rights,
      inputHash: await hashProductProductionValueV2({ stage, artifactKey: artifact.artifactKey }),
    })
  }
}

async function mainlineFixture() {
  const input = await regionSkeletonFixture()
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const rulesetTask = plan.tasks.find(item => item.taskKey === 'p2.gameplay-ruleset')!
  const rulesetContext = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.gameplay-ruleset-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: rulesetTask.budgetReservation.inputTokens,
  })
  const rulesetResult = await createTextOpenWorldGameplayRulesetExecutorV1({
    runModel: rulesetRunner(), now: () => NOW + 5,
  })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    planHash: input.planHash, task: rulesetTask, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('mainline-ruleset'),
    contextText: rulesetContext.text, inputArtifacts: [],
    capabilityBindings: rulesetTask.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
  await acceptTaskArtifacts(input, rulesetResult.artifacts, 'P2-ruleset')

  const playerTask = plan.tasks.find(item => item.taskKey === 'p4.player-build')!
  const playerContext = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.player-build-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: playerTask.budgetReservation.inputTokens,
  })
  const playerResult = await createTextOpenWorldPlayerBuildExecutorV1({
    runModel: playerBuildRunner(), now: () => NOW + 6,
  })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    planHash: input.planHash, task: playerTask, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('mainline-player'),
    contextText: playerContext.text, inputArtifacts: [],
    capabilityBindings: playerTask.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
  await acceptTaskArtifacts(input, playerResult.artifacts, 'P4-player')

  const regionResult = await executeRegionSkeleton(input)
  await acceptTaskArtifacts(input, regionResult.artifacts, 'P4-region')
  const task = plan.tasks.find(item => item.taskKey === 'p5.mainline')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.mainline-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    mainlineContextText: assembled.text,
    mainlineContext: JSON.parse(assembled.text) as TextOpenWorldMainlineInputContextV1,
    mainlineContextEvidence: assembled.sourceEvidence,
  }
}

async function executeMainline(
  input: Awaited<ReturnType<typeof mainlineFixture>>,
  runModel: TextOpenWorldMainlineModelRunnerV1 = mainlineRunner(),
) {
  return createTextOpenWorldMainlineExecutorV1({ runModel, now: () => NOW + 9 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p5-mainline'),
    contextText: input.mainlineContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function significantThreadsRunner(options: {
  insufficientOwnerCoverage?: boolean
  invalidLocation?: boolean
  saltRidgeAcceptance?: boolean
} = {}): TextOpenWorldSignificantThreadsModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldSignificantThreadsInputContextV1
    const claimKey = context.sourceLedger.selectedClaims[0]!.claimKey
    const stage = (
      title: string,
      regionNumber: number,
      locationNumber: number,
      gameplayFocus: string[],
      consequenceKind: string,
      index: number,
    ) => ({
      title,
      summary: `${title}通过可执行目标推进重要故事，但不会改写或阻断主线。`,
      dramaticQuestion: `玩家愿意以怎样的局部代价处理${title}？`,
      regionNumbers: [regionNumber],
      locationNumbers: [locationNumber],
      gameplayFocus,
      playerGoals: ['与冲突参与者交谈并确认其真实诉求', '完成一个可验证的地方行动'],
      stageOutcome: `第${index}阶段在安全等待点收束，并留下可见但不阻断主线的地区后果。`,
      durationWeight: index,
      localConsequences: [{
        kind: consequenceKind,
        direction: index % 2 ? 'increase' : 'decrease',
        magnitude: index === 3 ? 'moderate' : 'minor',
        description: '改变当地人对玩家的态度或地区日常表现，不改变主线核心目标和可达性。',
      }],
    })
    const threads = [
      {
        ownerKind: 'character',
        ownerTitle: '守井人苒秋',
        title: '不再守空井',
        summary: '苒秋试图在家族责任、空井真相与沉钟盆地的共同生存之间找到能够承担的选择。',
        centralConflict: '苒秋必须决定继续守着被掩盖的空井，还是公开家族证物并重新定义守井责任。',
        theme: '继承不是沉默，而是理解代价之后重新承担公共责任。',
        sourceClaimKeys: [claimKey],
        storyBeatNumbers: [1, 2],
        regionNumbers: [options.saltRidgeAcceptance ? 2 : 1],
        locationNumbers: options.saltRidgeAcceptance ? [6, 8, 7] : [1, 2, 3],
        supportingPromiseNumbers: [1],
        availableAfterMainlineStageNumber: 1,
        conflictSides: [
          { name: '苒秋', goal: '查明家族隐瞒的抽水代价', resource: '守井经验与家人留下的测井证物', pressure: '既害怕伤害共同体，也无法继续假装空井只是天灾' },
          { name: '旧井规维护者', goal: '维持盆地对守井制度的信任', resource: '公开记录、职业权威与居民支持', pressure: '供水危机让任何质疑都可能引发恐慌' },
        ],
        escalationSteps: ['家族证物暴露水位记录矛盾', '守井职责与公开真相发生冲突', '苒秋必须在沉默与重建责任之间选择'],
        atmosphereSignals: ['井边居民压低声音议论旧账', '修井人拒绝碰来历不明的阀芯', '居民对苒秋的问候随调查阶段变化'],
        stages: options.saltRidgeAcceptance ? [
          stage('井边旧物', 2, 6, ['dialogue', 'investigation'], 'npc-attitude', 1),
          stage('枯井里的回声', 2, 8, ['exploration', 'combat'], 'resource', 2),
          stage('不再守空井', 2, 7, ['dialogue', 'choice'], 'npc-attitude', 3),
        ] : [
          stage('井边旧物', 1, 2, ['dialogue', 'investigation'], 'npc-attitude', 1),
          stage('家族证言', 1, 3, ['dialogue', 'exploration'], 'morality', 2),
          stage('不再守空井', 1, 1, ['dialogue', 'choice'], 'npc-attitude', 3),
        ],
      },
      {
        ownerKind: options.insufficientOwnerCoverage ? 'character' : 'region',
        ownerTitle: '盐灯商会与拾潮民议会',
        title: '盐路归谁',
        summary: '沉钟盆地各聚落围绕盐路收益、危险治理和旧约责任展开一场可被玩家介入的地区纷争。',
        centralConflict: '依赖同一条盐路的群体无法就风险、收益和历史责任达成一致。',
        theme: '共同体不是没有冲突，而是能否建立承担冲突的规则。',
        sourceClaimKeys: [claimKey],
        storyBeatNumbers: [2, 3, 4],
        regionNumbers: options.saltRidgeAcceptance ? [2, 1] : [2],
        locationNumbers: options.saltRidgeAcceptance
          ? [6, 7, 3, options.invalidLocation ? 99 : 4]
          : [6, 7, options.invalidLocation ? 99 : 9],
        supportingPromiseNumbers: [2],
        availableAfterMainlineStageNumber: 3,
        conflictSides: [
          { name: '集市行商', goal: '保持盐路开放并降低通行成本', resource: '物资网络、价格和跨地消息', pressure: '持续封路会让普通家庭先破产' },
          { name: '沿岸守望者', goal: '在危险查明前限制通行', resource: '地形知识、巡逻队和居民信任', pressure: '近期伤亡迫使他们采取更激进的封锁' },
          { name: '旧约见证人', goal: '让各聚落承认被掩盖的历史责任', resource: '档案索引、仪式权威和幸存者证词', pressure: '主线调查让旧约争议重新公开' },
        ],
        escalationSteps: ['盐路检查引发价格冲突', '伤亡证据使双方拒绝妥协', '议事台必须形成新的共同治理办法'],
        atmosphereSignals: ['集市货架价格与货量发生变化', '道路旁增加守望者和受困行商', '功能NPC用不同问候表达对争议的立场'],
        stages: options.saltRidgeAcceptance ? [
          stage('沉钟村公开账', 2, 6, ['dialogue', 'investigation'], 'faction-affinity', 1),
          stage('拾潮营地证词', 2, 7, ['dialogue', 'investigation'], 'regional-state', 2),
          stage('盐灯集市对账', 1, 3, ['dialogue', 'investigation'], 'morality', 3),
          stage('盐路归谁', 1, 4, ['dialogue', 'choice'], 'regional-state', 4),
        ] : [
          stage('盐路争执', 2, 6, ['dialogue', 'investigation'], 'faction-affinity', 1),
          stage('旧约证词', 2, 7, ['dialogue', 'exploration'], 'regional-state', 2),
          stage('议事台新规', 2, 9, ['dialogue', 'choice'], 'regional-state', 3),
        ],
      },
    ]
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-significant-threads-draft',
        version: 1,
        threads,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function significantThreadsFixture() {
  const input = await mainlineFixture()
  const mainlineResult = await executeMainline(input)
  await acceptTaskArtifacts(input, mainlineResult.artifacts, 'P5-mainline')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p6.significant-threads')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.significant-threads-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    significantContextText: assembled.text,
    significantContext: JSON.parse(assembled.text) as TextOpenWorldSignificantThreadsInputContextV1,
    significantContextEvidence: assembled.sourceEvidence,
  }
}

async function executeSignificantThreads(
  input: Awaited<ReturnType<typeof significantThreadsFixture>>,
  runModel: TextOpenWorldSignificantThreadsModelRunnerV1 = significantThreadsRunner(),
) {
  return createTextOpenWorldSignificantThreadsExecutorV1({ runModel, now: () => NOW + 10 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p6-significant-threads'),
    contextText: input.significantContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function regionNarrativePacksRunner(options: {
  wrongSupply?: boolean
  omitLocation?: boolean
  duplicateDistinctiveness?: boolean
  missingOwner?: boolean
  saltRidgeAcceptance?: boolean
} = {}): TextOpenWorldRegionNarrativePacksModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldRegionNarrativePacksInputContextV1
    const claimKey = context.sourceLedger.selectedClaims[0]!.claimKey
    const eventKinds = ['ambient', 'social', 'opportunity', 'discovery', 'danger', 'ambient', 'social', 'danger'] as const
    const saltRidgeOrdinaryTitles = [
      ['仓道里的盐蜥', '丢失的盐灯', '集市假药', '失控的驮兽'],
      ['枯井回声', '迟到的水车', '拾潮人的绳结', '无主的测潮箱'],
    ] as const
    const saltRidgeOrdinaryPremises = [
      [
        '盐蜥占据风蚀仓道，清理威胁并回收旧机零件，才能为中央引潮机修复方案留下可靠准备。',
        '码头居民遗失一盏带有家族刻记的盐灯，玩家需要调查去向，并在归还或出售之间承担局部道德后果。',
        '盐灯集市出现掺假的恢复药剂，玩家要核对货源、询问买家并让商店价格反馈调查结果。',
        '受盐雾惊扰的驮兽冲进仓道，玩家可以稳住它、追赶或在普通遭遇中选择逃跑。',
      ],
      [
        '枯井中的回声指向一处被遗漏的旧藏和东支井阀门，玩家调查传闻并恢复第一口支井。',
        '运水车必须在潮雨到来前抵达沉钟村；玩家可以接下这项有明确截止时间的普通委托。',
        '拾潮人教授承重绳结，玩家制作替换绳具并恢复南支井，获得关系与制作教学反馈。',
        '一只无人认领的测潮箱留在南井台，玩家可放弃后回到原发布地点重接，箱内关键记录仍受保护。',
      ],
    ] as const
    const saltRidgeTemplateTitles = [
      ['失踪运盐人', '道路阻断', 'NPC资源委托'],
      ['潮井污染', '地区寻宝'],
    ] as const
    const saltRidgeEventTitles = [
      ['盐雾压港', '码头问路', '灯油涨价的传闻', '仓道盐晶', '潮门拖痕', '换岗迟到', '商会与脚夫争秤', '盐蜥伏行预警'],
      ['潮雨漫井', '村口借火', '绳价异动', '枯井遗落药包', '旧盐路新蹄印', '守井换班', '拾潮民与行商争路', '潮蚀物出没警告'],
    ] as const
    const packs = context.regionSkeleton.regions.map((region, regionIndex) => {
      const ownedLocations = context.regionSkeleton.locations.filter(location => location.regionKey === region.key)
      const locationNumber = (index: number) => ownedLocations[index % ownedLocations.length]!.order
      const tensionTitle = (index: number) => `${region.title}矛盾${index + 1}`
      return {
        regionNumber: region.order,
        title: `${region.title}地区生态`,
        fantasy: regionIndex === 0
          ? '在盐雾港口的日常职责中追查危机留下的细小裂痕。'
          : '在盐路、旧约和多方利益之间参与一场持续变化的沿岸生活。',
        localConflict: regionIndex === 0
          ? '维持港口日常秩序的人们对公开危机真相的代价存在分歧。'
          : '依赖盐路的群体无法就收益、风险和旧约责任达成共同规则。',
        regionalQuestion: regionIndex === 0 ? '安全是否必须依赖沉默？' : '共同体如何分担一条危险道路的代价？',
        dailyLifeBaseline: '居民按清晨、白天和夜晚执行劳作、服务、交换消息与休息规则，主线等待时日常仍继续。',
        distinctivenessStatement: options.duplicateDistinctiveness
          ? '重复的地区体验。'
          : regionIndex === 0 ? '紧凑港口中的职责调查与熟人社会反馈。' : '开阔沿岸中的路线选择、多方议事与资源流动。',
        sourceClaimKeys: [claimKey],
        tensions: [0, 1].map(index => ({
          title: tensionTitle(index),
          sideA: index === 0 ? '依靠现有秩序维持生计的人' : '要求立即处理危险的人',
          sideB: index === 0 ? '要求公开旧问题的人' : '担忧行动破坏日常供给的人',
          stakes: '局部信任、物资流动和地区生活面貌会变化，但主线入口始终保留。',
          pressureAxis: index === 0 ? '保密与公开' : '安全与生计',
        })),
        stateAxes: [
          { title: '地方信任', lowExpression: '居民回避交谈并减少互助。', middleExpression: '居民维持礼貌但观望。', highExpression: '居民主动分享公开消息并提供普通协助。' },
          { title: '日常稳定', lowExpression: '服务和公共活动出现明显中断。', middleExpression: '生活勉强维持且争论增多。', highExpression: '公共活动恢复并出现新的协作习惯。' },
        ],
        locations: ownedLocations.slice(0, options.omitLocation && regionIndex === 1 ? -1 : undefined).map((location, index) => ({
          locationNumber: location.order,
          dailyLife: `${location.title}在非任务时仍有与其${location.functions.join('、')}功能相符的日常活动。`,
          activityPatterns: [`观察${location.title}的日常变化`, `与当地功能角色进行普通交互`],
          npcRoleNeeds: ['提供日常问候的居民', `维持${location.functions[0]}功能的角色`],
          rumorHooks: [`关于${tensionTitle(index % 2)}的一条局部传闻`],
          timeExpressions: ['清晨开始劳作，白天开放主要功能，夜晚减少服务并改变问候。'],
          contentRisk: location.functions.includes('combat') ? 'dangerous' : index % 2 ? 'ordinary' : 'safe',
        })),
        characters: [
          {
            tier: 'important',
            roleTitle: options.saltRidgeAcceptance
              ? regionIndex === 0 ? '盐灯商会执秤人陆衡' : '守井人苒秋'
              : regionIndex === 0 ? '守井人苒秋' : '沿岸议事记录人',
            narrativeFunction: '持续保持地区冲突、重要故事进度和玩家已知后果的一致表达。',
            homeLocationNumber: locationNumber(0),
            routine: '在安全等待点按地区时段出现在固定公共地点，不因玩家缺席推进关键结果。',
            serviceNeeds: [],
            significantThreadNumbers: options.saltRidgeAcceptance
              ? regionIndex === 0 ? [2] : options.missingOwner ? [2] : [1, 2]
              : regionIndex === 0 && !options.missingOwner ? [1] : regionIndex === 1 ? [2] : [],
            sourceClaimKeys: [claimKey],
          },
          {
            tier: 'functional',
            roleTitle: regionIndex === 0 ? '盐雾工匠' : '沉钟盆地行商',
            narrativeFunction: '通过服务、价格、问候和普通委托表现地区状态。',
            homeLocationNumber: locationNumber(1),
            routine: '日出后提供功能，夜晚休息；只按规则读取道德、阵营和地区状态。',
            serviceNeeds: ['基础交易', '地区普通委托入口'],
            significantThreadNumbers: options.saltRidgeAcceptance ? [2] : [],
            sourceClaimKeys: [],
          },
          {
            tier: 'ambient',
            roleTitle: regionIndex === 0 ? '港务居民' : '沿岸搬运者',
            narrativeFunction: '用短问候和日常行动建立人口与劳动氛围。',
            homeLocationNumber: locationNumber(0),
            routine: '日出而作、日落而息，危险时移动到安全地点。',
            serviceNeeds: [],
            significantThreadNumbers: options.saltRidgeAcceptance ? [2] : [],
            sourceClaimKeys: [],
          },
        ],
        factions: [{
          title: regionIndex === 0 ? '盐灯商会' : '拾潮民议会',
          publicGoal: '维持地区生活所依赖的公共功能，同时争取对风险处置的话语权。',
          localResource: regionIndex === 0 ? '灯塔记录、工坊和居民信任' : '货运网络、价格消息和盐路节点',
          visiblePresence: '通过服饰、工作地点、问候和地区事件中的立场被玩家识别。',
          significantThreadNumbers: options.saltRidgeAcceptance ? [2] : regionIndex === 1 ? [2] : [],
          sourceClaimKeys: [claimKey],
        }],
        ordinaryQuestSeeds: Array.from({
          length: options.saltRidgeAcceptance ? 4 : regionIndex === 0 && options.wrongSupply ? 2 : 3,
        }, (_, index) => ({
          title: options.saltRidgeAcceptance
            ? saltRidgeOrdinaryTitles[regionIndex]![index]!
            : `${region.title}普通委托${index + 1}`,
          premise: options.saltRidgeAcceptance
            ? saltRidgeOrdinaryPremises[regionIndex]![index]!
            : `一名处在${tensionTitle(index % 2)}中的普通居民遇到具体而局部的问题。`,
          playerActivity: options.saltRidgeAcceptance
            ? [
                ['战斗并回收可用零件', '调查物件去向并作出局部选择', '对话核验货源与价格', '处理遭遇并决定是否逃跑'],
                ['调查传闻、寻宝并修复东支井', '在截止前护送水车', '制作绳具并修复南支井', '调查关键记录并保护测潮箱'],
              ][regionIndex]![index]!
            : ['调查公开痕迹并核对说法', '探索指定地点并带回资源', '在冲突双方之间传递可验证信息'][index % 3],
          locationNumbers: [locationNumber(index)],
          tensionNumber: index % 2 + 1,
          rewardNeeds: index % 2 ? ['经验', '货币'] : ['经验', '制作材料'],
          estimatedMinutes: options.saltRidgeAcceptance ? 8 + (index % 2) * 2 : 12 + index * 3,
          sourceClaimKeys: [],
        })),
        taskTemplateSeeds: Array.from({ length: options.saltRidgeAcceptance ? (regionIndex === 0 ? 3 : 2) : 2 }, (_, index) => ({
          title: options.saltRidgeAcceptance
            ? saltRidgeTemplateTitles[regionIndex]![index]!
            : `${region.title}需求模板${index + 1}`,
          storyFrame: options.saltRidgeAcceptance
            ? `${saltRidgeTemplateTitles[regionIndex]![index]!}根据委托人、目标地点、地区压力和奖励需求生成一项结构稳定但故事包装不同的地方委托。`
            : index === 0 ? '功能NPC因地区状态产生一项可替换目标的资源需求。' : '居民听到传闻后请求玩家核实一个可替换地点的异常。',
          locationNumbers: [locationNumber(index)],
          variationAxes: ['委托人身份', '目标地点', '所需资源', '地区当前压力'],
          eligibilitySummary: '只在地点已知、玩家等级合适且同结构近期未出现时进入地区牌组。',
          cooldownIntent: '同一结构冷却若干次地区抽牌，并优先更换委托人、地点和叙事包装。',
          sourceClaimKeys: [],
        })),
        randomEventSeeds: Array.from({ length: options.saltRidgeAcceptance ? 8 : 6 }, (_, index) => ({
          kind: eventKinds[index]!,
          title: options.saltRidgeAcceptance
            ? saltRidgeEventTitles[regionIndex]![index]!
            : `${region.title}地区事件${index + 1}`,
          setup: options.saltRidgeAcceptance
            ? `${saltRidgeEventTitles[regionIndex]![index]!}让天气、路人、价格、拾取、道路痕迹、NPC日程、势力摩擦或战斗预警在${ownedLocations[index % ownedLocations.length]!.title}成为短时可见反馈。`
            : `地区状态与${tensionTitle(index % 2)}在${ownedLocations[index % ownedLocations.length]!.title}形成一个短时可见场面。`,
          playerOpportunity: index === 7
            ? '玩家可以提前准备、绕开或进入普通战斗；忽略不会阻断主线或重要故事。'
            : '玩家可以观察、交谈、提供普通帮助或离开；忽略不会阻断主线或重要故事。',
          locationNumbers: [locationNumber(index)],
          repeatability: index < 2 ? 'repeatable-variant' : 'one-shot',
          sourceClaimKeys: [],
        })),
        rumors: [0, 1, 2].map(index => ({
          text: `${region.title}居民最近在谈论第${index + 1}件与地方生活有关的小事。`,
          pointsTo: ['tension', 'location', 'event'][index],
          spoilerBoundary: '只透露玩家当前可知道的地点名称、公开冲突或事件迹象，不披露隐藏任务结果。',
          sourceClaimKeys: context.knowledgeSeedContract === 'governed-v1' ? [claimKey] : [],
          ...(context.knowledgeSeedContract === 'governed-v1' ? {
            truthSummary: `${region.title}第${index + 1}件地方小事确有公开痕迹可以核实。`,
            reliability: index === 0 ? 'uncertain' : 'likely',
            subjectNumber: 1,
            minimumRevealGateKind: 'regional-public',
            minimumRevealStageNumber: null,
          } : {}),
        })),
      }
    })
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-region-narrative-packs-draft',
        version: 1,
        packs,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function regionNarrativePacksFixture() {
  const input = await significantThreadsFixture()
  const significantResult = await executeSignificantThreads(input)
  await acceptTaskArtifacts(input, significantResult.artifacts, 'P6-significant')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p7.region-narrative-packs')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.region-narrative-packs-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    regionPacksContextText: assembled.text,
    regionPacksContext: JSON.parse(assembled.text) as TextOpenWorldRegionNarrativePacksInputContextV1,
    regionPacksContextEvidence: assembled.sourceEvidence,
  }
}

async function executeRegionNarrativePacks(
  input: Awaited<ReturnType<typeof regionNarrativePacksFixture>>,
  runModel: TextOpenWorldRegionNarrativePacksModelRunnerV1 = regionNarrativePacksRunner(),
) {
  return createTextOpenWorldRegionNarrativePacksExecutorV1({ runModel, now: () => NOW + 11 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p7-region-narrative-packs'),
    contextText: input.regionPacksContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function questSkeletonsRunner(options: {
  omitSource?: boolean
  weakProtected?: boolean
  invalidCombat?: boolean
  conflictingRequirement?: boolean
  prematureField?: boolean
  saltRidgeAcceptance?: boolean
} = {}): TextOpenWorldQuestSkeletonsModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldQuestSkeletonsInputContextV1
    const kindsBySource = {
      'mainline-stage': ['actor', 'skill', 'equipment', 'item', 'encounter', 'faction', 'reward'],
      'significant-stage': ['actor', 'action', 'faction', 'actor', 'faction', 'reward'],
      'ordinary-seed': ['actor', 'item', 'material', 'enemy', 'vendor', 'reward'],
      'template-seed': ['actor', 'item', 'encounter', 'location-interaction'],
    } as const
    const intentByKind = {
      actor: 'dialogue', faction: 'dialogue', enemy: 'combat', encounter: 'combat',
      item: 'collect', equipment: 'collect', material: 'collect', skill: 'interact',
      recipe: 'interact', vendor: 'trade', reward: 'interact', action: 'interact',
      'location-interaction': 'interact',
    } as const
    const quests = context.questSources.map(source => {
      const sameKindSources = context.questSources.filter(candidate => candidate.kind === source.kind)
      const sourceNumber = sameKindSources.findIndex(candidate => candidate.sourceKey === source.sourceKey) + 1
      let kind = kindsBySource[source.kind][(sourceNumber - 1) % kindsBySource[source.kind].length]
      if (options.saltRidgeAcceptance && source.kind === 'significant-stage' && source.title === '枯井里的回声') kind = 'encounter'
      if (options.saltRidgeAcceptance && source.kind === 'mainline-stage' && source.title === '谁动了潮门') kind = 'actor'
      if (options.saltRidgeAcceptance && source.kind === 'mainline-stage' && source.title === '引潮机决战') kind = 'encounter'
      if (options.saltRidgeAcceptance && source.kind === 'ordinary-seed' && source.title === '仓道里的盐蜥') kind = 'enemy'
      let title = `${source.title}所需${kind}`
      if (options.saltRidgeAcceptance && source.title === '两地的水' && kind === 'equipment') title = '双井测潮坠'
      if (options.saltRidgeAcceptance && source.title === '旧机之下' && kind === 'item') title = '裂潮阀芯'
      if (options.saltRidgeAcceptance && source.title === '引潮机决战' && kind === 'encounter') title = '白口与引潮机决战'
      if (options.conflictingRequirement && source.kind === 'mainline-stage' && sourceNumber <= 2) {
        kind = 'actor'
        title = '冲突定义的同名关键角色'
      }
      const criticality = source.type === 'mainline'
        ? options.weakProtected && sourceNumber === 1 ? 'ordinary' : 'protected'
        : source.type === 'significant' ? 'important' : 'ordinary'
      const requirement: Record<string, unknown> = {
        kind,
        title,
        description: `${source.title}需要的${kind}。`,
        requestedTraits: [
          `关联${source.kind}`,
          `服务${source.title}`,
          ...(options.saltRidgeAcceptance && title === '双井测潮坠' ? ['slot:accessory'] : []),
        ],
        minimumCount: 1,
        criticality,
      }
      if (options.prematureField && source.kind === 'mainline-stage' && sourceNumber === 1) {
        requirement.enemyKey = 'enemy.forged'
      }
      const saltRidgeRequirement = (
        extraKind: 'item' | 'equipment' | 'material',
        extraTitle: string,
        traits: string[],
        extraCriticality: 'ordinary' | 'important' | 'protected' = 'important',
      ) => ({
        kind: extraKind,
        title: extraTitle,
        description: `${extraTitle}必须通过${source.title}的正式奖励进入物品循环。`,
        requestedTraits: [`关联${source.kind}`, `服务${source.title}`, ...traits],
        minimumCount: 1,
        criticality: extraCriticality,
      })
      const saltRidgeExtras = options.saltRidgeAcceptance ? ({
        '来信与低潮': [saltRidgeRequirement('equipment', '盐脊折潮短刃', ['slot:weapon'])],
        '空白水尺': [saltRidgeRequirement('equipment', '测潮皮甲', ['slot:armor'])],
        '两地的水': [saltRidgeRequirement('item', '澄盐解毒剂', ['runtime-consumable'])],
        '旧机之下': [saltRidgeRequirement('equipment', '旧机护腕', ['slot:armor'])],
        '谁动了潮门': [
          saltRidgeRequirement('material', '旧机铜簧', ['制作材料']),
          saltRidgeRequirement('equipment', '仓道破障锤', ['slot:weapon']),
        ],
        '引潮机决战': [
          saltRidgeRequirement('equipment', '潮门重甲', ['slot:armor']),
          saltRidgeRequirement('item', '潮息药剂', ['runtime-consumable']),
        ],
        '新的潮线': [
          saltRidgeRequirement('item', '双井议约铭牌', ['关键道具'], 'protected'),
          saltRidgeRequirement('equipment', '共潮护符', ['slot:accessory']),
        ],
        '集市假药': [saltRidgeRequirement('item', '净盐药剂', ['runtime-consumable'])],
        '拾潮营地证词': [saltRidgeRequirement('material', '拾潮麻绳', ['制作材料'])],
      } as Record<string, Array<ReturnType<typeof saltRidgeRequirement>>>)[source.title] ?? [] : []
      const ordinaryDelivery = options.saltRidgeAcceptance && source.kind === 'ordinary-seed' && kind === 'item'
      const deliveryPickup = { kind: 'location-interaction', title: source.title === '丢失的盐灯' ? '盐灯领取' : '夹具领取', description: '领取包件。',
        requestedTraits: ['领取'], minimumCount: 1, criticality: 'ordinary' }
      const mainlineRecognition = options.saltRidgeAcceptance && source.kind === 'mainline-stage' && kind === 'actor'
        ? [{ kind: 'faction', title: source.title === '来信与低潮' ? '来信核验方' : '潮门核验方', description: '公开核验。',
            requestedTraits: ['公开核验'], minimumCount: 1, criticality: 'protected' }] : []
      const timed = (source.type === 'ordinary' && sourceNumber % 3 === 0) || source.type === 'template'
      const playerIntent = options.invalidCombat && source.kind === 'mainline-stage' && sourceNumber === 1
        ? 'combat'
        : intentByKind[kind]
      return {
        sourceKind: source.kind,
        sourceNumber,
        title: source.title,
        premise: source.premise,
        storyMotivation: ordinaryDelivery ? '领取并交付包件以完成委托。'
          : mainlineRecognition.length ? '公开核验并取得主线认可。'
          : options.saltRidgeAcceptance ? `${source.title}：用行动理解当前局势。`
          : `让玩家通过可执行行动推进“${source.title}”，并理解它与当前世界局势的关系。`,
        intendedPlayerExperience: options.saltRidgeAcceptance
          ? `${source.regionKeys.join('、')}的${source.type}任务，起因、过程和反馈清晰。`
          : `在${source.regionKeys.join('、')}完成一个有明确起因、过程和反馈的${source.type}任务。`,
        timePolicy: timed ? 'timed' : 'waits',
        expirationMinutes: timed ? source.type === 'template' ? 180 : 240 : null,
        stages: [{
          title: `${source.title}执行阶段`,
          purpose: options.saltRidgeAcceptance ? '以可观察、可选择、可验证的行动落实故事。'
            : '把故事前提转化为玩家可观察、可选择并可验证完成的行动。',
          completionIntent: options.saltRidgeAcceptance ? '实际行动后取得叙事与系统反馈。'
            : '玩家完成关键行动并获得清晰的叙事与系统反馈。',
          objectives: [{
            title: `处理${source.title}的当前目标`,
            playerIntent,
            successDescription: `已完成${source.title}要求的关键行动。`,
            optional: false,
            requirements: [
              requirement,
              ...(ordinaryDelivery ? [deliveryPickup] : []),
              ...mainlineRecognition,
              // A quest cannot require its own reward. Make a teacher available before its skill check.
              ...(kind === 'skill' ? [{
                kind: 'actor', title: source.title + '授课人', description: '在任务完成前教会玩家所需技能。',
                requestedTraits: ['教学', '服务' + source.title], minimumCount: 1, criticality,
              }] : []),
              ...(kind === 'faction' ? [{
                kind: 'actor', title: `${source.title}对话代表`,
                description: `向${source.title}代表核对事实。`,
                requestedTraits: [`服务${source.title}`, '实际对话对象'], minimumCount: 1, criticality,
              }] : []),
              ...(kind === 'vendor' ? [{
                kind: 'item', title: `${source.title}购入药剂`,
                description: `在${source.title}商店购入此药剂。`,
                requestedTraits: [`服务${source.title}`, 'runtime-consumable'], minimumCount: 1, criticality: 'ordinary',
              }] : []),
              ...saltRidgeExtras,
              ...((source.kind === 'ordinary-seed' && sourceNumber === 5)
                || (options.saltRidgeAcceptance && source.kind === 'significant-stage' && source.title === '不再守空井') ? [{
                kind: 'recipe',
                title: source.title === '不再守空井' ? '支井分流配方' : `${source.title}所需recipe`,
                description: `为${source.sourceKey}提供能够支持玩家完成目标的recipe定义。`,
                requestedTraits: [`关联${source.kind}`, `服务${source.title}`],
                minimumCount: 1,
                criticality: source.type === 'significant' ? 'important' : 'ordinary',
              }] : []),
            ],
          }, ...(ordinaryDelivery ? [{ title: '交付普通包件', playerIntent: 'interact',
            successDescription: '单件已交付。', optional: false, requirements: [requirement] }] : [])],
        }],
      }
    })
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-quest-skeletons-draft',
        version: 1,
        quests: options.omitSource ? quests.slice(0, -1) : quests,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function questSkeletonsFixture() {
  const input = await regionNarrativePacksFixture()
  const regionPacksResult = await executeRegionNarrativePacks(input)
  await acceptTaskArtifacts(input, regionPacksResult.artifacts, 'P7-region-packs')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p8.quest-skeletons')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.quest-skeletons-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    questContextText: assembled.text,
    questContext: JSON.parse(assembled.text) as TextOpenWorldQuestSkeletonsInputContextV1,
    questContextEvidence: assembled.sourceEvidence,
  }
}

async function executeQuestSkeletons(
  input: Awaited<ReturnType<typeof questSkeletonsFixture>>,
  runModel: TextOpenWorldQuestSkeletonsModelRunnerV1 = questSkeletonsRunner(),
) {
  return createTextOpenWorldQuestSkeletonsExecutorV1({ runModel, now: () => NOW + 12 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8-quest-skeletons'),
    contextText: input.questContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey,
      bindingHash: CAPABILITY_HASH,
      adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function progressionCatalogsRunner(options: {
  omitDemand?: boolean
  rewriteInitial?: boolean
  invalidPassive?: boolean
  missingCombatFormula?: boolean
  saltRidgeAcceptance?: boolean
} = {}): TextOpenWorldProgressionCatalogsModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldProgressionCatalogsInputContextV1
    const skills = context.skillDemands.map((demand, index) => {
      const fixed = demand.fixedMechanics
      const saltLevel = options.saltRidgeAcceptance && demand.demandKind === 'level-progression'
        ? demand.unlockPlan.level : null
      const saltQuestSkill = options.saltRidgeAcceptance && demand.demandKind === 'quest-requirement'
      let activation = fixed?.activation ?? (saltLevel === 4 ? 'active' : index % 3 === 0 ? 'passive' : 'active')
      let kind = fixed?.kind ?? (saltLevel === 2 ? 'attack'
        : saltLevel === 4 ? 'status'
          : saltQuestSkill ? 'recovery'
            : index % 3 === 0 ? 'status' : index % 3 === 1 ? 'attack' : 'recovery')
      let target = fixed?.target ?? (kind === 'attack' ? 'single-enemy' : 'self')
      const scalingAttribute = fixed?.scalingAttribute
        ?? (kind === 'attack' ? 'power' : kind === 'recovery' ? 'vitality' : kind === 'resource' ? 'agility' : null)
      let resourceCost = fixed?.resourceCost ?? (activation === 'passive' ? 0 : 2)
      let cooldownTurns = fixed?.cooldownTurns ?? (activation === 'passive' ? 0 : saltLevel === 4 || saltQuestSkill ? 2 : 1)
      if (options.invalidPassive && demand.demandKind === 'level-progression' && demand.unlockPlan.level === 2) {
        activation = 'passive'; kind = 'status'; target = 'single-enemy'; resourceCost = 1; cooldownTurns = 1
      }
      const combatRequired = activation === 'active' && kind === 'attack'
      return {
        demandNumber: demand.demandNumber,
        title: options.rewriteInitial && demand.demandNumber === 1
          ? '篡改后的基础攻击'
          : saltLevel === 2 ? '盐雾连斩'
            : saltLevel === 4 ? '潮息守势'
              : demand.fixedTitle ?? (demand.demandKind === 'level-progression'
                ? `${demand.unlockPlan.level}级潮脉技`
                : `${demand.semanticBrief.slice(0, 12)}技${index + 1}`),
        description: demand.fixedDescription ?? `${demand.semanticBrief}该能力以明确的系统效果支持角色成长。`,
        tags: [demand.demandKind, demand.requestedTraits[0] ?? '成长'],
        activation,
        kind,
        target,
        scalingAttribute,
        priority: Math.max(10, 100 - index),
        resourceCost,
        cooldownTurns,
        combatPowerNumerator: combatRequired && !(options.missingCombatFormula && demand.demandNumber === 1)
          ? demand.demandNumber === 1 ? 1 : 3 : null,
        combatPowerDenominator: combatRequired ? demand.demandNumber === 1 ? 1 : 2 : null,
        flatDamage: combatRequired ? 0 : null,
      }
    })
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-progression-catalogs-draft',
        version: 1,
        skills: options.omitDemand ? skills.slice(0, -1) : skills,
        statuses: [
          { title: '守势', description: '角色暂时采取更谨慎的防御姿态。', polarity: 'beneficial' },
          { title: '破绽', description: '角色短暂暴露出容易被利用的行动破绽。', polarity: 'harmful' },
        ],
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function progressionCatalogsFixture(runQuestModel?: TextOpenWorldQuestSkeletonsModelRunnerV1) {
  const input = await questSkeletonsFixture()
  const questResult = await executeQuestSkeletons(input, runQuestModel)
  await acceptTaskArtifacts(input, questResult.artifacts, 'P8-quest-skeletons')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p8.catalog.progression')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.progression-catalogs-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    progressionContextText: assembled.text,
    progressionContext: JSON.parse(assembled.text) as TextOpenWorldProgressionCatalogsInputContextV1,
    progressionContextEvidence: assembled.sourceEvidence,
  }
}

async function executeProgressionCatalogs(
  input: Awaited<ReturnType<typeof progressionCatalogsFixture>>,
  runModel: TextOpenWorldProgressionCatalogsModelRunnerV1 = progressionCatalogsRunner(),
) {
  return createTextOpenWorldProgressionCatalogsExecutorV1({ runModel, now: () => NOW + 13 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8-progression-catalogs'),
    contextText: input.progressionContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function encounterCatalogRunner(options: {
  omitDemand?: boolean
  invalidLocation?: boolean
  duplicateEnemyTitle?: boolean
  sharedFamilyMarkers?: boolean
  duplicateFamilyMarkers?: boolean
  saltRidgeAcceptance?: boolean
} = {}): TextOpenWorldEncounterCatalogModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldEncounterCatalogInputContextV1
    expect(input.system).toContain(`recommendedLevel为${context.gameplayRuleset.progression.acceptanceLevelRange.minimum}到${context.gameplayRuleset.progression.acceptanceLevelRange.maximum}；`)
    const encounters = context.encounterDemands.map((demand, index) => {
      const boss = options.saltRidgeAcceptance && demand.title.includes('白口')
      const nonBossIndex = context.encounterDemands.slice(0, index)
        .filter(candidate => !candidate.title.includes('白口')).length
      const family = boss ? '盐枭'
        : demand.title.includes('盐蜥') || demand.regionKey === 'region.001' && index % 2 === 0 ? '盐蜥'
          : demand.title.includes('枯井') || demand.regionKey === 'region.002' ? '潮蚀物'
            : '盐枭'
      const familyIndex = context.encounterDemands.slice(0, index + 1).filter(candidate => {
        if (family === '盐枭') return candidate.title.includes('白口') || (!candidate.title.includes('盐蜥') && candidate.regionKey !== 'region.002')
        if (family === '盐蜥') return candidate.title.includes('盐蜥') || candidate.regionKey === 'region.001'
        return candidate.title.includes('枯井') || candidate.regionKey === 'region.002'
      }).length
      const enemyTitle = boss ? '盐枭首领“白口”' : `${family}${familyIndex === 1 ? '' : `·${familyIndex}`}`
      return {
        demandNumber: demand.demandNumber,
        enemyTitle: options.duplicateEnemyTitle ? '重复敌人' : options.saltRidgeAcceptance ? enemyTitle : `${demand.title}之敌${index + 1}`,
        enemyDescription: `${demand.description}该敌人的行动方式能够体现${demand.requestedTraits[0] ?? '地区危险'}。`,
        enemyTags: options.saltRidgeAcceptance
          ? [demand.demandKind, demand.criticality, `enemy-family:${family}`]
          : [
              demand.demandKind,
              demand.criticality,
              ...(options.sharedFamilyMarkers && index < 2 ? ['enemy-family:测试家族'] : []),
              ...(options.duplicateFamilyMarkers && index === 0
                ? ['enemy-family:测试家族', 'enemy-family:重复家族'] : []),
            ],
        enemyArchetype: ['balanced', 'brute', 'swift', 'armored'][index % 4],
        encounterTitle: boss ? '旧引潮机前的白口决战' : `${demand.title}遭遇${index + 1}`,
        encounterDescription: `玩家在${demand.regionKey}面对与需求相符、可以逃跑并可失败恢复的战斗。`,
        locationNumber: options.invalidLocation && index === 0 ? demand.candidateLocationKeys.length + 1 : 1,
        recommendedLevel: boss ? 4
          : options.saltRidgeAcceptance ? [1, 2, 3, 5][nonBossIndex % 4]! : Math.min(5, index + 1),
        intensity: boss ? 'boss' : demand.criticality === 'ordinary' ? 'ordinary' : 'dangerous',
        enemyCount: boss ? 1 : demand.criticality === 'ordinary' ? 1 : 2,
        openingText: boss ? '白口守在旧引潮机前，最后的水路被他的盐枭封锁。' : `${demand.title}对应的威胁挡在玩家面前。`,
        victoryText: boss ? '白口败退，引潮机的最终处置权回到玩家手中。' : '威胁暂时解除，玩家可以继续当前行动。',
        defeatText: '这次交锋失败了；玩家可以从战前重试或回到复活点。',
      }
    })
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-encounter-catalog-draft',
        version: 1,
        encounters: options.omitDemand ? encounters.slice(0, -1) : encounters,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function encounterCatalogFixture(runQuestModel?: TextOpenWorldQuestSkeletonsModelRunnerV1) {
  const input = await progressionCatalogsFixture(runQuestModel)
  const progressionResult = await executeProgressionCatalogs(input)
  await acceptTaskArtifacts(input, progressionResult.artifacts, 'P8-progression-catalogs')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p8.catalog.encounters')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.encounter-catalog-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    encounterContextText: assembled.text,
    encounterContext: JSON.parse(assembled.text) as TextOpenWorldEncounterCatalogInputContextV1,
    encounterContextEvidence: assembled.sourceEvidence,
  }
}

async function executeEncounterCatalog(
  input: Awaited<ReturnType<typeof encounterCatalogFixture>>,
  runModel: TextOpenWorldEncounterCatalogModelRunnerV1 = encounterCatalogRunner(),
) {
  return createTextOpenWorldEncounterCatalogExecutorV1({ runModel, now: () => NOW + 14 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8-encounter-catalog'),
    contextText: input.encounterContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function itemRewardCatalogRunner(options: {
  omitItem?: boolean
  omitReward?: boolean
  rewriteStarter?: boolean
  invalidSlot?: boolean
  duplicateRewardTitle?: boolean
  saltRidgeAcceptance?: boolean
} = {}): TextOpenWorldItemRewardCatalogModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldItemRewardCatalogInputContextV1
    const sourceSelections = context.itemDemands.map(() => [] as number[])
    if (context.itemSourceChoices) {
      const choices = unpackTextOpenWorldItemSourceChoicesV1(context.itemSourceChoices)
      const vendors = choices.filter(choice => choice.kind === 'vendor')
      const ordinary = context.itemDemands.filter(demand => demand.criticality !== 'protected' && demand.plannedKind !== 'quest')
      for (const [index, demand] of ordinary.entries()) {
        sourceSelections[demand.demandNumber - 1]!.push(vendors[index % vendors.length]!.choiceNumber)
      }
      const usedCraftOutputs = new Set<number>()
      const firstMaterial = ordinary.find(demand => demand.plannedKind === 'material')?.demandNumber
      let craftIndex = 0
      for (const choice of choices.filter(choice => choice.kind === 'craft' || choice.kind === 'vendor')) {
        const candidates = context.itemDemands.filter(demand => choice.eligibleItemDemandNumbers.includes(demand.demandNumber)
          && !(options.saltRidgeAcceptance && context.ordinaryDeliveryCandidates?.some(row => row[0] === demand.demandNumber)))
        const desiredKind = options.saltRidgeAcceptance && choice.kind === 'craft'
          ? (['consumable', 'equipment', 'material', 'consumable'] as const)[craftIndex++ % 4]
          : 'consumable'
        const eligible = options.saltRidgeAcceptance && choice.kind === 'craft'
          ? candidates.filter(demand => demand.demandNumber !== firstMaterial && !usedCraftOutputs.has(demand.demandNumber))
          : candidates
        const output = eligible.find(demand => demand.plannedKind === desiredKind) ?? eligible[0]!
        if (choice.kind === 'craft') usedCraftOutputs.add(output.demandNumber)
        const selected = sourceSelections[output.demandNumber - 1]!
        if (!selected.includes(choice.choiceNumber)) selected.push(choice.choiceNumber)
      }
      for (const demand of context.itemDemands.filter(demand => demand.criticality === 'protected' || demand.plannedKind === 'quest')) {
        const choice = choices.find(choice => choice.kind === 'reward' && choice.eligibleItemDemandNumbers.includes(demand.demandNumber))
          ?? choices.find(choice => choice.kind === 'acquisition' && choice.eligibleItemDemandNumbers.includes(demand.demandNumber))
        if (!choice) throw new Error(`fixture lacks explicit source for ${demand.sourceDemandKey}`)
        sourceSelections[demand.demandNumber - 1]!.push(choice.choiceNumber)
      }
      for (const objective of context.questSkeletons.objectives.filter(objective => objective.playerIntent === 'trade')) {
        const vendorRequirements = context.contentRequirementManifest.requirements.filter(requirement => (
          objective.requirementKeys.includes(requirement.key) && requirement.kind === 'vendor'
        ))
        for (const demand of context.itemDemands.filter(demand => demand.requirementKey && objective.requirementKeys.includes(demand.requirementKey))) {
          for (const choice of vendors.filter(choice => vendorRequirements.some(requirement => choice.sourceKey.startsWith(`${requirement.key}.`)))) {
            const selected = sourceSelections[demand.demandNumber - 1]!
            if (!selected.includes(choice.choiceNumber)) selected.push(choice.choiceNumber)
          }
        }
      }
    }
    const deliveryChoices = options.saltRidgeAcceptance ? context.ordinaryDeliveryCandidates ?? [] : []
    for (const [itemNumber, choiceNumber] of deliveryChoices) sourceSelections[itemNumber - 1] = [choiceNumber]
    const items = context.itemDemands.map((demand, index) => ({
      demandNumber: demand.demandNumber,
      title: options.rewriteStarter && demand.demandNumber === 1
        ? '被改写的初始武器'
        : demand.fixedTitle ?? (demand.demandKind === 'region-drop-material'
          ? options.saltRidgeAcceptance
            ? demand.regionKey === 'region.001' ? '盐脊晶砂' : '沉钟潮苔'
            : `${demand.regionKey}地区素材`
          : `${demand.semanticBrief.slice(0, 14)}物品${index + 1}`),
      description: demand.fixedDescription ?? `${demand.semanticBrief}该物品在世界中拥有明确的获得与使用去向。`,
      tags: [demand.demandKind, demand.plannedKind],
      equipmentSlotKey: demand.plannedKind === 'equipment'
        ? options.invalidSlot && demand.fixedEquipmentSlotKey === null ? null
          : demand.fixedEquipmentSlotKey ?? (demand.requestedTraits.includes('slot:armor') ? 'armor'
              : demand.requestedTraits.includes('slot:accessory') ? 'accessory'
                : 'weapon')
        : options.invalidSlot && index === context.itemDemands.length - 1 ? 'armor' : null,
      ...(context.itemSourceContract ? { sourceChoiceNumbers: sourceSelections[index] } : {}),
    }))
    const rewards = unpackTextOpenWorldRewardDemandsV1(context.rewardDemands).map(demand => ({
      demandNumber: demand.demandNumber,
      title: options.duplicateRewardTitle ? '重复奖励' : demand.title,
      description: `${demand.semanticBrief}奖励在完成时给出明确的成长与资源反馈。`,
      ...(!context.itemSourceContract ? { optionalItemDemandNumbers: [] } : {}),
    }))
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-item-reward-catalog-draft',
        version: context.itemDispositionContract ? 3 : context.itemSourceContract ? 2 : 1,
        ...(context.itemDispositionContract ? { deliveryOnlyItemDemandNumbers: deliveryChoices.map(row => row[0]) } : {}),
        items: options.omitItem ? items.slice(0, -1) : items,
        rewards: options.omitReward ? rewards.slice(0, -1) : rewards,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey),
      usage: null,
    }
  }
}

async function itemRewardCatalogFixture() {
  const input = await encounterCatalogFixture()
  const encounterResult = await executeEncounterCatalog(input)
  await acceptTaskArtifacts(input, encounterResult.artifacts, 'P8-encounter-catalog')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash,
    brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p8.catalog.items-rewards')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId,
    scope: input.scope,
    sourceKeys: ['text-open-world.item-reward-catalog-input'],
    productProductionId: input.production.id!,
    productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input,
    task,
    itemRewardContextText: assembled.text,
    itemRewardContext: JSON.parse(assembled.text) as TextOpenWorldItemRewardCatalogInputContextV1,
    itemRewardContextEvidence: assembled.sourceEvidence,
  }
}

async function executeItemRewardCatalog(
  input: Awaited<ReturnType<typeof itemRewardCatalogFixture>>,
  runModel: TextOpenWorldItemRewardCatalogModelRunnerV1 = itemRewardCatalogRunner(),
) {
  return createTextOpenWorldItemRewardCatalogExecutorV1({ runModel, now: () => NOW + 15 })({
    scope: input.scope,
    productionId: input.production.id!,
    buildId: input.build.id!,
    buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch,
    planHash: input.planHash,
    task: input.task,
    attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8-item-reward-catalog'),
    contextText: input.itemRewardContextText,
    inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function craftingEconomyRunner(options: {
  omitRecipe?: boolean
  invalidLocation?: boolean
  criticalInventory?: boolean
  duplicateVendorTitle?: boolean
  saltRidgeAcceptance?: boolean
} = {}): TextOpenWorldCraftingEconomyModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldCraftingEconomyInputContextV1
    const usedOutputKeys = new Set<string>()
    const recipes = context.recipeDemands.map((demand, index) => {
      const ingredientIndex = options.saltRidgeAcceptance
        ? demand.candidateIngredientItemKeys.findIndex(key => (
            context.itemRewardCatalog.items.find(item => item.key === key)?.kind === 'material'
          ))
        : 0
      const ingredientItemNumber = Math.max(0, ingredientIndex) + 1
      const ingredientKey = demand.candidateIngredientItemKeys[ingredientItemNumber - 1]
      const desiredKind = (['consumable', 'equipment', 'material', 'consumable'] as const)[index % 4]
      let outputIndex = options.saltRidgeAcceptance
        ? demand.candidateOutputItemKeys.findIndex(key => {
            const item = context.itemRewardCatalog.items.find(candidate => candidate.key === key)
            return key !== ingredientKey && item?.kind === desiredKind && !usedOutputKeys.has(key)
          })
        : demand.candidateOutputItemKeys.findIndex(key => key !== ingredientKey)
      if (outputIndex < 0) outputIndex = demand.candidateOutputItemKeys.findIndex(key => (
        key !== ingredientKey && !usedOutputKeys.has(key)
      ))
      if (outputIndex < 0) outputIndex = demand.candidateOutputItemKeys.findIndex(key => key !== ingredientKey)
      const outputItemNumber = Math.max(0, outputIndex) + 1
      const output = context.itemRewardCatalog.items.find(item => item.key === demand.candidateOutputItemKeys[outputItemNumber - 1])!
      usedOutputKeys.add(output.key)
      return {
        demandNumber: demand.demandNumber,
        title: options.saltRidgeAcceptance ? `${output.title}配方${index + 1}` : `${demand.title}配方${index + 1}`,
        description: `${demand.description}制作过程符合${demand.requestedTraits[0] ?? '当地生活'}。`,
        category: output.kind === 'equipment' || output.kind === 'consumable' || output.kind === 'material' ? output.kind : 'tool',
        stationLocationNumber: options.invalidLocation && index === 0 ? demand.candidateLocationKeys.length + 1 : 1,
        ingredientItemNumber,
        outputItemNumber,
      }
    })
    const firstTradeable = context.itemRewardCatalog.items.findIndex(item => !item.critical && item.sellable) + 1
    const firstCritical = context.itemRewardCatalog.items.findIndex(item => item.critical || !item.sellable) + 1
    const vendors = context.vendorDemands.map((demand, index) => ({
      demandNumber: demand.demandNumber,
      title: options.duplicateVendorTitle ? '重复商店'
        : options.saltRidgeAcceptance
          ? `${demand.regionKey === 'region.001' ? '盐灯集市补给铺' : '沉钟村杂货台'}${index + 1}`
          : `${demand.title}${index + 1}`,
      description: `${demand.description}店铺供应日常成长所需物资。`,
      locationNumber: 1,
      inventoryItemNumbers: options.criticalInventory && index === 0 ? [firstCritical]
        : context.itemRewardCatalog.itemSourcePlans
          ? context.itemRewardCatalog.items.flatMap((item, itemIndex) => context.itemRewardCatalog.itemSourcePlans!
            .find(plan => plan.itemKey === item.key)!.sources.some(source => source.kind === 'vendor' && source.sourceKey === demand.sourceDemandKey) ? [itemIndex + 1] : [])
          : [firstTradeable],
    }))
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-crafting-economy-draft', version: 1,
        recipes: options.omitRecipe ? recipes.slice(0, -1) : recipes,
        vendors,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
    }
  }
}

async function craftingEconomyFixture(runItems: TextOpenWorldItemRewardCatalogModelRunnerV1 = itemRewardCatalogRunner()) {
  const input = await itemRewardCatalogFixture()
  const itemResult = await executeItemRewardCatalog(input, runItems)
  await acceptTaskArtifacts(input, itemResult.artifacts, 'P8-item-reward-catalog')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p8.catalog.crafting-economy')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.crafting-economy-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input, task, craftingEconomyContextText: assembled.text,
    craftingEconomyContext: JSON.parse(assembled.text) as TextOpenWorldCraftingEconomyInputContextV1,
    craftingEconomyContextEvidence: assembled.sourceEvidence,
  }
}

async function executeCraftingEconomy(
  input: Awaited<ReturnType<typeof craftingEconomyFixture>>,
  runModel: TextOpenWorldCraftingEconomyModelRunnerV1 = craftingEconomyRunner(),
) {
  return createTextOpenWorldCraftingEconomyCatalogExecutorV1({ runModel, now: () => NOW + 16 })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    planHash: input.planHash, task: input.task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8-crafting-economy'),
    contextText: input.craftingEconomyContextText, inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function npcRuntimeRunner(options: {
  omitActor?: boolean
  duplicateActorName?: boolean
  invalidFaction?: boolean
  invalidSchedule?: boolean
  missingAttitude?: boolean
  prematureField?: boolean
} = {}): TextOpenWorldNpcRuntimeModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldNpcRuntimeInputContextV1
    const factions = context.factionDemands.map(demand => ({
      demandNumber: demand.demandNumber,
      description: `${demand.description}该势力以${demand.requestedTraits[0] ?? '本地资源'}维持影响。`,
      publicGoal: `围绕${demand.title}维护公开秩序与自身利益。`,
      moralityMultiplier: demand.demandNumber % 3 === 0 ? -1 : demand.demandNumber % 2 === 0 ? 0 : 1,
    }))
    const actors = context.actorDemands.map((demand, index) => ({
      demandNumber: demand.demandNumber,
      name: options.duplicateActorName ? '同名角色' : `${demand.title}${index + 1}`,
      biography: `${demand.description}此人长期生活在${demand.regionKey}，其经历与当前职责相互呼应。`,
      portrayal: `以${demand.requestedTraits[0] ?? '当地居民'}的身份回应玩家，重要事实不越过已知边界。`,
      factionNumber: options.invalidFaction && index === 0 ? context.factionDemands.length + 1
        : context.factionDemands.length ? (index % context.factionDemands.length) + 1 : 0,
      scheduleActivities: demand.runtimeMode === 'rule-driven'
        ? options.invalidSchedule ? ['只填一项'] : ['准备一天工作。', '在岗位上活动。', '收尾并回应来客。', '休息。']
        : [],
      ...(options.prematureField && index === 0 ? { protected: false } : {}),
    }))
    const attitudeBands = [
      { attitude: 'bad', label: '敌意', greetingTone: '冷淡、防备，可能拒绝非必要互动。' },
      { attitude: 'neutral', label: '一般', greetingTone: '礼貌克制，只回应当前能够提供的信息。' },
      { attitude: 'good', label: '友善', greetingTone: '主动而温和，但不泄露尚未解锁的信息。' },
    ]
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-npc-runtime-draft', version: 1,
        factions, actors: options.omitActor ? actors.slice(0, -1) : actors,
        attitudeBands: options.missingAttitude ? attitudeBands.slice(0, -1) : attitudeBands,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
    }
  }
}

function canonicalVendorNpcRunner(protectFirstRegion = true): TextOpenWorldNpcRuntimeModelRunnerV1 {
  return async request => {
    const context = JSON.parse(request.contextText) as TextOpenWorldNpcRuntimeInputContextV1
    const response = await npcRuntimeRunner()(request)
    const draft = JSON.parse(response.output)
    draft.version = 3
    const firstRegion = context.regionNarrativePacks.packs[0]!.regionKey
    for (const role of context.actorDemands.filter(demand => demand.demandKind === 'vendor-service')) {
      const owner = context.actorDemands.find(demand => demand.demandKind === 'content-requirement'
        && demand.fixedActorKey && demand.regionKey === role.regionKey && demand.homeLocationKey === role.homeLocationKey
        && demand.protected === ((role.regionKey === firstRegion) === protectFirstRegion))!
      expect(owner, `canonical owner for ${role.sourceDemandKey}`).toBeDefined()
      draft.actors[role.demandNumber - 1] = { demandNumber: role.demandNumber, reuseActorDemandNumber: owner.demandNumber }
    }
    return { ...response, output: JSON.stringify(draft) }
  }
}

async function npcRuntimeFixture() {
  const input = await craftingEconomyFixture()
  const craftingResult = await executeCraftingEconomy(input)
  await acceptTaskArtifacts(input, craftingResult.artifacts, 'P8-crafting-economy')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p8.catalog.npc-runtime')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.npc-runtime-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input, task, npcRuntimeContextText: assembled.text,
    npcRuntimeContext: JSON.parse(assembled.text) as TextOpenWorldNpcRuntimeInputContextV1,
    npcRuntimeContextEvidence: assembled.sourceEvidence,
  }
}

async function executeNpcRuntime(
  input: Awaited<ReturnType<typeof npcRuntimeFixture>>,
  runModel: TextOpenWorldNpcRuntimeModelRunnerV1 = npcRuntimeRunner(),
) {
  return createTextOpenWorldNpcRuntimeCatalogExecutorV1({ runModel, now: () => NOW + 17 })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    planHash: input.planHash, task: input.task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8-npc-runtime'),
    contextText: input.npcRuntimeContextText, inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function mapInteractionRunner(options: {
  omitInteraction?: boolean
  invalidKind?: boolean
  invalidLocation?: boolean
  duplicateTitle?: boolean
  prematureField?: boolean
} = {}): TextOpenWorldMapInteractionModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldMapInteractionInputContextV1
    const interactions = context.interactionDemands.map((demand, index) => {
      const forbiddenKind = (
        ['observe', 'investigate', 'explore', 'service', 'crafting']
          .find(kind => !demand.candidateKinds.includes(kind as typeof demand.candidateKinds[number]))
        ?? 'invalid-kind'
      ) as typeof demand.candidateKinds[number]
      return {
        demandNumber: demand.demandNumber,
        title: options.duplicateTitle ? '重复交互' : `${demand.title}${index + 1}`,
        description: `${demand.description}该交互在提前到达时只表现地点常态，不自动推进故事。`,
        playerPrompt: `在此${demand.candidateKinds[0] === 'observe' ? '观察周围' : '进行互动'}`,
        kind: options.invalidKind && index === 0 ? forbiddenKind : demand.candidateKinds[0],
        locationNumber: options.invalidLocation && index === 0 ? demand.candidateLocationKeys.length + 1 : 1,
        ...(options.prematureField && index === 0 ? { questKey: 'quest.forged' } : {}),
      }
    })
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-map-interaction-draft', version: 1,
        interactions: options.omitInteraction ? interactions.slice(0, -1) : interactions,
      }),
      bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
    }
  }
}

async function mapInteractionFixture() {
  const input = await questSkeletonsFixture()
  const questResult = await executeQuestSkeletons(input)
  await acceptTaskArtifacts(input, questResult.artifacts, 'P8-quest-skeletons')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p8.catalog.map-interactions')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.map-interaction-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetMaxTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input, task, mapInteractionContextText: assembled.text,
    mapInteractionContext: JSON.parse(assembled.text) as TextOpenWorldMapInteractionInputContextV1,
    mapInteractionContextEvidence: assembled.sourceEvidence,
  }
}

async function executeMapInteraction(
  input: Awaited<ReturnType<typeof mapInteractionFixture>>,
  runModel: TextOpenWorldMapInteractionModelRunnerV1 = mapInteractionRunner(),
) {
  return createTextOpenWorldMapInteractionCatalogExecutorV1({ runModel, now: () => NOW + 18 })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    planHash: input.planHash, task: input.task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8-map-interaction'),
    contextText: input.mapInteractionContextText, inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null,
    signal: new AbortController().signal,
  })
}

function questFinalizeRunner(options: {
  omitObjective?: boolean
  excessiveDeckBudget?: boolean
  invalidEventUpgrade?: boolean
  prematureField?: boolean
  knowledgeTimeBatchOnly?: boolean
  invalidEndingEligibility?: boolean
  saltRidgeAcceptance?: boolean
  settledRepairs?: boolean
} = {}): TextOpenWorldQuestFinalizeModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldQuestFinalizeInputContextV1
    const templates = context.questSkeletons.quests.filter(quest => quest.type === 'template')
    const randomSeeds = context.regionNarrativePacks.packs.flatMap(pack => pack.randomEventSeeds.map(seed => ({ pack, seed })))
    const objectives = context.objectiveBindingDemands.map((demand, index) => ({
      objectiveNumber: demand.objectiveNumber,
      description: options.saltRidgeAcceptance ? `${context.questSkeletons.objectives[index]!.title}，保留既定目录结果。`
        : `通过${context.questSkeletons.objectives[index]!.title}完成可验证的玩家行动，并保留来自既定目录的结果。`,
      successDescription: options.saltRidgeAcceptance ? context.questSkeletons.objectives[index]!.successDescription
        : `${context.questSkeletons.objectives[index]!.successDescription}，系统已经记录这一结果。`,
      timeCostMinutes: index % 3 === 0 ? 10 : 0,
      ...(options.prematureField && index === 0 ? { actionKey: 'action.forged' } : {}),
    }))
    const endingEligibilitySelections = context.endingEligibilityDemands?.map(demand => {
      const significantQuests = demand.candidates.filter(candidate => (
        candidate.kind === 'quest-complete' && candidate.questType === 'significant'
      ))
      const ordinaryQuests = demand.candidates.filter(candidate => (
        candidate.kind === 'quest-complete' && candidate.questType === 'ordinary'
      ))
      const mainlineFactionKeys = new Set(buildTextOpenWorldMainlineRecognitionCandidatesV1(context).flatMap(row => row.factions.map(faction => faction.factionKey)))
      const factions = demand.candidates.filter(candidate => candidate.kind === 'faction-affinity'
        && (!options.saltRidgeAcceptance || mainlineFactionKeys.has(candidate.sourceKey)))
      const recipes = demand.candidates.filter(candidate => candidate.kind === 'recipe-known')
      if (demand.endingNumber === 1) {
        return {
          endingNumber: demand.endingNumber,
          requiredQuestCandidateNumbers: [(ordinaryQuests.find(candidate => candidate.title === '仓道里的盐蜥')
            ?? ordinaryQuests[0]!)
            .candidateNumber],
          anyQuestCandidateGroups: [[
            significantQuests[0]!.candidateNumber,
            significantQuests[1]!.candidateNumber,
          ]],
          requiredFactionAffinities: factions.slice(0, 2).map(candidate => ({
            candidateNumber: candidate.candidateNumber,
            minimum: 10,
          })),
          requiredRecipeCandidateNumbers: [],
        }
      }
      return {
        endingNumber: demand.endingNumber,
        requiredQuestCandidateNumbers: (ordinaryQuests
          .filter(candidate => candidate.title === '枯井回声' || candidate.title === '拾潮人的绳结').length
          ? ordinaryQuests.filter(candidate => candidate.title === '枯井回声' || candidate.title === '拾潮人的绳结')
          : ordinaryQuests.slice(-2))
          .map(candidate => candidate.candidateNumber),
        anyQuestCandidateGroups: [],
        requiredFactionAffinities: factions.slice(-1).map(candidate => ({
          candidateNumber: candidate.candidateNumber,
          minimum: 10,
        })),
        requiredRecipeCandidateNumbers: [recipes.find(candidate => candidate.title.includes('分流'))?.candidateNumber
          ?? recipes[0]!.candidateNumber],
      }
    })
    if (options.invalidEndingEligibility && endingEligibilitySelections?.[1]) {
      endingEligibilitySelections[1].requiredRecipeCandidateNumbers = [1]
    }
    const fulfillmentSelections: NonNullable<TextOpenWorldQuestDesignDocumentsV1['fulfillmentSelections']> = {
      version: context.objectiveEvidenceContract ? 2 : 1,
      objectives: buildTextOpenWorldObjectiveFulfillmentDemandsV1(context).map(demand => ({
        objectiveNumber: demand.objectiveNumber,
        anyActionGroups: demand.candidates.length ? [demand.candidates.map(candidate => candidate.candidateNumber)] : [],
        ...(context.objectiveEvidenceContract ? { groupItems: demand.candidates.length ? [[]] : [] } : {}),
        items: demand.playerIntent === 'collect' ? demand.itemNumbers.map(itemNumber => ({ itemNumber, quantity: 1, consume: false })) : [],
      })),
      interactions: context.mapInteractionCatalog.interactions.map((_interaction, index) => ({ interactionNumber: index + 1, consumedItems: [] })),
      endings: context.mainlineThread.thread.endingKeys.map((_ending, index) => ({ endingNumber: index + 1, requiredInteractionNumbers: [] })),
    }
    const acquisitionSelections: NonNullable<TextOpenWorldQuestDesignDocumentsV1['itemAcquisitionSelections']> = []
    if (options.saltRidgeAcceptance) for (const delivery of context.itemRewardCatalog.ordinaryDeliveryPlans ?? []) {
      const itemNumber = context.itemRewardCatalog.items.findIndex(row => row.key === delivery.itemKey) + 1
      const demands = buildTextOpenWorldObjectiveFulfillmentDemandsV1(context)
      const pickup = demands.find(row => row.objectiveKey === delivery.pickupObjectiveKey)!
      const operation = pickup.candidates.find(row => row.kind === 'interaction')
      if (!operation) throw new Error(`delivery fixture missing registered location interaction: ${pickup.objectiveKey}`)
      acquisitionSelections.push({ objectiveNumber: pickup.objectiveNumber,
        interactionNumber: context.mapInteractionCatalog.interactions.findIndex(row => row.key === operation.key) + 1,
        items: [{ itemNumber, quantity: 1 }], replacementPolicy: 'missing-ordinary' })
      fulfillmentSelections.objectives.find(row => row.objectiveNumber === context.questSkeletons.objectives.findIndex(row => row.key === delivery.deliveryObjectiveKey) + 1)!
        .items = [{ itemNumber, quantity: 1, consume: true }]
    }
    acquisitionSelections.sort((a, b) => a.interactionNumber - b.interactionNumber)
    if (options.settledRepairs) {
      const itemNumber = context.itemRewardCatalog.items.findIndex(item => !item.critical && item.kind === 'material' && item.stackPolicy === 'stacked') + 1
      expect(itemNumber).toBeGreaterThan(0)
      fulfillmentSelections.interactions[0]!.consumedItems = [{ itemNumber, quantity: 1 }]
      fulfillmentSelections.interactions[1]!.consumedItems = [{ itemNumber, quantity: 1 }]
      fulfillmentSelections.endings[0]!.requiredInteractionNumbers = [1]
      fulfillmentSelections.endings[1]!.requiredInteractionNumbers = [1, 2]
    }
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-quest-finalize-draft', version: context.mainlineRecognitionContract ? 7 : context.objectiveEvidenceContract ? 6 : context.uniqueRewardGrantContract ? 5 : context.itemAcquisitionContract ? 4 : context.objectiveFulfillmentContract ? 3 : 1,
        ...(context.objectiveFulfillmentContract ? { fulfillmentSelections } : {}),
        ...(context.itemAcquisitionContract ? { itemAcquisitionSelections: acquisitionSelections } : {}),
        ...(context.mainlineRecognitionContract ? { mainlineRecognitionSelections: options.saltRidgeAcceptance
          ? buildTextOpenWorldMainlineRecognitionCandidatesV1(context).map(row => ({ objectiveNumber: row.objectiveNumber, factionNumbers: row.factions.map(faction => faction.factionNumber) })) : [] } : {}),
        quests: context.questSkeletons.quests.map((quest, index) => ({
          questNumber: index + 1,
          description: options.saltRidgeAcceptance ? `${quest.title}：依既定来源逐步完成目标。`
            : `${quest.title}围绕既定故事来源展开，并通过连续目标形成可游玩的任务体验。`,
          tags: [quest.type, `region-count-${quest.regionKeys.length}`, '区域探索'],
        })),
        objectives: options.omitObjective ? objectives.slice(0, -1) : objectives,
        decks: context.mapInteractionCatalog.regions.map((_region, index) => ({
          regionNumber: index + 1,
          triggerKinds: options.knowledgeTimeBatchOnly ? ['time-batch'] : ['explore', 'talk', 'rest', 'quest-complete'],
          maximumRevealed: 3,
          maximumActive: options.excessiveDeckBudget && index === 0 ? 4 : 2,
          cooldownMinutes: 240,
          blankWeight: 20,
        })),
        templates: templates.map((_template, index) => ({
          templateNumber: index + 1,
          category: options.saltRidgeAcceptance
            ? (['mystery', 'conflict', 'resource', 'help', 'exploration'] as const)[index]!
            : index % 2 === 0 ? 'help' : 'exploration',
          intensity: 2, weight: 40, cooldownMinutes: 720,
        })),
        randomEvents: randomSeeds.map((source, index) => {
          const regionTemplateNumber = templates.findIndex(template => template.regionKeys.includes(source.pack.regionKey)) + 1
          const localEventIndex = randomSeeds.slice(0, index)
            .filter(candidate => candidate.pack.regionKey === source.pack.regionKey).length
          const kind = options.invalidEventUpgrade && index === 0
            ? 'quest-upgrade'
            : options.saltRidgeAcceptance
              ? (['atmosphere', 'atmosphere', 'quest-upgrade', 'resource', 'atmosphere', 'atmosphere', 'quest-upgrade', 'encounter'] as const)[localEventIndex]!
              : index === 0 ? 'resource' : 'atmosphere'
          return {
            seedNumber: index + 1,
            description: options.saltRidgeAcceptance ? `${source.seed.title}：当地生活与冲突的短反馈，不阻断主线。`
              : `${source.seed.title}根据当地生活与冲突提供一次不阻断主线的短反馈。`,
            kind,
            intensity: kind === 'encounter' ? 3 : kind === 'quest-upgrade' ? 2 : 1,
            weight: 30,
            cooldownMinutes: kind === 'atmosphere' ? 360 : 720,
            upgradeTemplateNumber: options.invalidEventUpgrade && index === 0
              ? null
              : kind === 'quest-upgrade' ? regionTemplateNumber : null,
          }
        }),
        ...(context.storyOutcomeContract === 'governed-v19' ? { endingEligibilitySelections } : {}),
      }),
      bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
    }
  }
}

async function questFinalizeFixture(runNpc: TextOpenWorldNpcRuntimeModelRunnerV1 = npcRuntimeRunner()) {
  const input = await npcRuntimeFixture()
  const npcResult = await executeNpcRuntime(input, runNpc)
  await acceptTaskArtifacts(input, npcResult.artifacts, 'P8-npc-runtime')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const mapTask = plan.tasks.find(item => item.taskKey === 'p8.catalog.map-interactions')!
  const mapAssembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.map-interaction-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetMaxTokens: mapTask.budgetReservation.inputTokens,
  })
  const mapResult = await executeMapInteraction({
    ...input, task: mapTask, mapInteractionContextText: mapAssembled.text,
    mapInteractionContext: JSON.parse(mapAssembled.text) as TextOpenWorldMapInteractionInputContextV1,
    mapInteractionContextEvidence: mapAssembled.sourceEvidence,
  })
  await acceptTaskArtifacts(input, mapResult.artifacts, 'P8-map-interaction')
  const task = plan.tasks.find(item => item.taskKey === 'p8f.quest-finalize')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.quest-finalize-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetTokens: task.budgetReservation.inputTokens,
  })
  if (assembled.sourceEvidence?.[0]?.delivery !== 'full') {
    throw new Error(`QuestFinalize Context不得截断:${JSON.stringify(assembled.sourceEvidence?.[0])};inputBudget=${assembled.inputBudget}`)
  }
  return {
    ...input, task, questFinalizeContextText: assembled.text,
    questFinalizeContext: JSON.parse(assembled.text) as TextOpenWorldQuestFinalizeInputContextV1,
    questFinalizeContextEvidence: assembled.sourceEvidence,
  }
}

async function executeQuestFinalize(
  input: Awaited<ReturnType<typeof questFinalizeFixture>>,
  runModel: TextOpenWorldQuestFinalizeModelRunnerV1 = questFinalizeRunner(),
  instructionLocale?: import('../../src/i18n/catalog').LangCode,
) {
  return createTextOpenWorldQuestFinalizeExecutorV1({ runModel, now: () => NOW + 19 })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    planHash: input.planHash, task: input.task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p8f-quest-finalize'),
    contextText: input.questFinalizeContextText, inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    authorResolution: null, instructionLocale,
    signal: new AbortController().signal,
  })
}

function sceneScriptsRunner(options: {
  omitScene?: boolean
  duplicateUtterance?: boolean
  missingAttitude?: boolean
  missingRumor?: boolean
  prematureField?: boolean
  missingChoiceLabel?: boolean
} = {}): TextOpenWorldSceneScriptsModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldSceneScriptsInputContextV1
    const scenes = context.sceneDemands.map((demand, index) => ({
      sceneNumber: demand.sceneNumber,
      title: `${demand.suggestedTitle}·场景${index + 1}`,
      openingText: `${demand.purpose}的开场只呈现当前可知信息。`,
      bodyText: `玩家在${demand.locationKey}推进${demand.sourceKey}，叙事严格服从已冻结任务与行动结果。`,
      successText: `行动完成后，场景按照既定结果继续。`,
      failureText: demand.sourceKind === 'quest-objective' ? '这次尝试没有成功，玩家可以按任务合同继续尝试。' : null,
      // The key is an opaque binding and can exceed the native 100-character display limit.
      choiceLabels: demand.actionKeys.map((_, actionIndex) => (
        options.missingChoiceLabel && index === 0 && actionIndex === demand.actionKeys.length - 1
          ? ''
          : `执行选项${index + 1}-${actionIndex + 1}`
      )),
      attitudeOpenings: demand.sourceKind === 'actor-dialogue' && !(options.missingAttitude && index === context.sceneDemands.findIndex(item => item.sourceKind === 'actor-dialogue'))
        ? {
            bad: `对方警惕地看着玩家，仍只透露当前允许的信息${index + 1}。`,
            neutral: `对方平静地回应玩家，并保持正常交互${index + 1}。`,
            good: `对方友善地欢迎玩家，愿意提供当前可用帮助${index + 1}。`,
          }
        : null,
      ...(options.prematureField && index === 0 ? { actionKey: 'action.forged' } : {}),
    }))
    const actionUtterances = (context.actionLanguageDemands ?? []).map((demand, index) => ({
      actionNumber: demand.actionNumber,
      examples: options.duplicateUtterance && index === 1
        ? ['执行自然语言动作1-A', '执行自然语言动作1-B']
        : [`执行自然语言动作${index + 1}-A`, `执行自然语言动作${index + 1}-B`],
    }))
    const rumorIndex = (context.randomEventPresentationDemands ?? []).findIndex(item => item.rumorRequirementKey !== null)
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-scene-scripts-draft', version: 1,
        scenes: options.omitScene ? scenes.slice(0, -1) : scenes,
        actionUtterances,
        templateVariants: (context.templateVariantDemands ?? []).map((demand, index) => ({
          variantNumber: demand.variantNumber,
          title: `地区任务变体${index + 1}`,
          description: `这是模板${demand.templateKey}的第${index + 1}种叙事包装，保持结果合同不变。`,
        })),
        randomEvents: (context.randomEventPresentationDemands ?? []).map((demand, index) => ({
          eventNumber: demand.eventNumber,
          openingText: `地区事件${index + 1}从当前环境变化中出现。`,
          resolutionText: `地区事件${index + 1}按既定结果收束，不改变受保护故事线。`,
          rumorText: options.missingRumor && rumorIndex < 0 && index === 0
            ? '这是一条没有需求依据的伪造传闻。'
            : demand.rumorRequirementKey && !(options.missingRumor && index === rumorIndex)
              ? `有人声称见过与事件${index + 1}有关的迹象，但消息仍未证实。`
              : null,
        })),
      }),
      bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
    }
  }
}

async function rehashOwnArtifactV1(value: object, hashKey: string): Promise<void> {
  const artifact = value as Record<string, unknown>
  const body = { ...artifact }
  delete body[hashKey]
  artifact[hashKey] = await hashProductProductionValueV2(body)
}

async function legacyKnowledgeQuestFinalizeInput(
  input: Awaited<ReturnType<typeof questFinalizeFixture>>,
): Promise<Awaited<ReturnType<typeof questFinalizeFixture>>> {
  const context = structuredClone(input.questFinalizeContext)
  for (const rumor of context.regionNarrativePacks.packs.flatMap(pack => pack.rumors)) {
    const row = rumor as unknown as Record<string, unknown>
    delete row.truthSummary
    delete row.reliability
    delete row.subjectKind
    delete row.subjectSourceKey
    delete row.minimumRevealGate
  }
  await rehashOwnArtifactV1(context.regionNarrativePacks, 'regionNarrativePacksHash')

  context.questSkeletons.regionNarrativePacksHash = context.regionNarrativePacks.regionNarrativePacksHash
  await rehashOwnArtifactV1(context.questSkeletons, 'questSkeletonsHash')
  context.contentRequirementManifest.questSkeletonsHash = context.questSkeletons.questSkeletonsHash
  context.contentRequirementManifest.regionNarrativePacksHash = context.regionNarrativePacks.regionNarrativePacksHash
  await rehashOwnArtifactV1(context.contentRequirementManifest, 'contentRequirementManifestHash')
  context.progressionCatalogs.questSkeletonsHash = context.questSkeletons.questSkeletonsHash
  context.progressionCatalogs.contentRequirementManifestHash = context.contentRequirementManifest.contentRequirementManifestHash
  await rehashOwnArtifactV1(context.progressionCatalogs, 'progressionCatalogsHash')
  Object.assign(context.enemyEncounterCatalog, {
    regionNarrativePacksHash: context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash,
    progressionCatalogsHash: context.progressionCatalogs.progressionCatalogsHash,
  })
  await rehashOwnArtifactV1(context.enemyEncounterCatalog, 'enemyEncounterCatalogHash')
  Object.assign(context.itemRewardCatalog, {
    questSkeletonsHash: context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash,
    progressionCatalogsHash: context.progressionCatalogs.progressionCatalogsHash,
    enemyEncounterCatalogHash: context.enemyEncounterCatalog.enemyEncounterCatalogHash,
  })
  await rehashOwnArtifactV1(context.itemRewardCatalog, 'itemRewardCatalogHash')
  Object.assign(context.craftingEconomyCatalog, {
    regionNarrativePacksHash: context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash,
    itemRewardCatalogHash: context.itemRewardCatalog.itemRewardCatalogHash,
  })
  await rehashOwnArtifactV1(context.craftingEconomyCatalog, 'craftingEconomyCatalogHash')
  Object.assign(context.npcRuntimeCatalog, {
    regionNarrativePacksHash: context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash,
    craftingEconomyCatalogHash: context.craftingEconomyCatalog.craftingEconomyCatalogHash,
  })
  await rehashOwnArtifactV1(context.npcRuntimeCatalog, 'npcRuntimeCatalogHash')
  Object.assign(context.mapInteractionCatalog, {
    regionNarrativePacksHash: context.regionNarrativePacks.regionNarrativePacksHash,
    questSkeletonsHash: context.questSkeletons.questSkeletonsHash,
    contentRequirementManifestHash: context.contentRequirementManifest.contentRequirementManifestHash,
  })
  await rehashOwnArtifactV1(context.mapInteractionCatalog, 'mapInteractionCatalogHash')

  delete context.knowledgeProgressContract
  delete context.knowledgeBindingDemands
  delete context.achievementBindingCandidates
  delete context.objectiveFulfillmentContract
  delete context.itemAcquisitionContract
  delete context.uniqueRewardGrantContract
    delete context.mainlineRecognitionContract
    delete context.objectiveEvidenceContract
  const { contextSelectionHash: _contextSelectionHash, ...body } = context
  context.contextSelectionHash = await hashProductProductionValueV2(body)

  const upstream = new Map<string, object>([
    ['text-open-world.region-narrative-packs', context.regionNarrativePacks],
    ['text-open-world.quest-skeletons', context.questSkeletons],
    ['text-open-world.content-requirement-manifest', context.contentRequirementManifest],
    ['text-open-world.progression-catalogs', context.progressionCatalogs],
    ['text-open-world.enemy-encounter-catalog', context.enemyEncounterCatalog],
    ['text-open-world.item-reward-catalog', context.itemRewardCatalog],
    ['text-open-world.crafting-economy-catalog', context.craftingEconomyCatalog],
    ['text-open-world.npc-runtime-catalog', context.npcRuntimeCatalog],
    ['text-open-world.map-interaction-catalog', context.mapInteractionCatalog],
  ])
  for (const [artifactKey, payload] of upstream) {
    const stored = await db.productBuildArtifacts.where('buildId').equals(input.build.id!)
      .filter(row => row.artifactKey === artifactKey && row.controlEpoch === input.build.controlEpoch).first()
      ?? (() => { throw new Error(`无法降级未找到上游Artifact:${artifactKey}`) })()
    await db.productBuildArtifacts.update(stored.id!, {
      payloadJson: JSON.stringify(payload),
      contentHash: await hashProductProductionValueV2(payload),
    })
  }
  return { ...input, questFinalizeContext: context, questFinalizeContextText: JSON.stringify(context) }
}

async function sceneScriptsFixture(options: { legacyKnowledge?: boolean; legacyActionEvidence?: boolean; questModel?: TextOpenWorldQuestFinalizeModelRunnerV1; npcModel?: TextOpenWorldNpcRuntimeModelRunnerV1 } = {}) {
  const baseInput = await questFinalizeFixture(options.npcModel)
  const input = options.legacyKnowledge ? await legacyKnowledgeQuestFinalizeInput(baseInput) : baseInput
  if (options.legacyActionEvidence) {
    delete input.questFinalizeContext.mainlineRecognitionContract
    delete input.questFinalizeContext.objectiveEvidenceContract
    await rehashOwnArtifactV1(input.questFinalizeContext, 'contextSelectionHash')
    input.questFinalizeContextText = JSON.stringify(input.questFinalizeContext)
  }
  const questResult = await executeQuestFinalize(input, options.questModel)
  await acceptTaskArtifacts(input, questResult.artifacts, 'P8F-quest-finalize')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p9.scene-scripts')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.scene-scripts-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetTokens: task.budgetReservation.inputTokens,
  })
  if (assembled.sourceEvidence?.[0]?.delivery !== 'full') {
    throw new Error(`SceneScripts Context不得截断:${JSON.stringify(assembled.sourceEvidence?.[0])};inputBudget=${assembled.inputBudget}`)
  }
  return {
    ...input, task, sceneScriptsContextText: assembled.text,
    sceneScriptsContext: JSON.parse(assembled.text) as TextOpenWorldSceneScriptsInputContextV1,
    sceneScriptsContextEvidence: assembled.sourceEvidence,
  }
}

async function executeSceneScripts(
  input: Awaited<ReturnType<typeof sceneScriptsFixture>>,
  runModel: TextOpenWorldSceneScriptsModelRunnerV1 = sceneScriptsRunner(),
  durable: {
    taskRunId?: number
    attempt?: number
    attemptBudgetReservation?: ProductTaskBudgetReservationV1
    authorDraftJson?: string
    authorResolution?: ProductProductionAuthorResolutionEvidenceV1
  } = {},
) {
  return createTextOpenWorldSceneScriptsExecutorV1({ runModel, now: () => NOW + 20 })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    planHash: input.planHash, task: input.task, attempt: durable.attempt ?? 1,
    idempotencyKey: await hashProductProductionValueV2('p9-scene-scripts'),
    contextText: input.sceneScriptsContextText, inputArtifacts: [],
    capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })),
    ...(durable.taskRunId == null ? {} : { taskRunId: durable.taskRunId }),
    ...(durable.attemptBudgetReservation == null
      ? {}
      : { attemptBudgetReservation: durable.attemptBudgetReservation }),
    ...(durable.authorDraftJson === undefined ? {} : { authorDraftJson: durable.authorDraftJson }),
    authorResolution: durable.authorResolution ?? null,
    signal: new AbortController().signal,
  })
}

function presentationProfileRunner(): TextOpenWorldPresentationProfileModelRunnerV1 {
  return async input => ({
    output: JSON.stringify({
      schema: 'storyforge.text-open-world-presentation-profile-draft', version: 1,
      title: '潮灯边境叙事界面',
      designIntent: '以克制的航海档案感承载长程任务、地区探索与清晰的系统反馈。',
      colorMood: '深海蓝、旧铜与雾白构成低饱和层次，危险状态使用有限暖色。',
      typographyTone: '正文强调长时间阅读舒适度，系统数字与行动标签保持清晰紧凑。',
      contentLanguage: 'zh-CN',
      fallbackTexts: Array.from({ length: 18 }, (_, index) => ({
        slotNumber: index + 1,
        text: `界面槽${index + 1}在媒资或模型不可用时显示可操作的文字说明与正式系统选项。`,
      })),
    }),
    bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
  })
}

async function executePresentationProfile(input: Awaited<ReturnType<typeof sceneScriptsFixture>>) {
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p2.presentation-profile')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.presentation-profile-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetTokens: task.budgetReservation.inputTokens,
  })
  const context = JSON.parse(assembled.text) as TextOpenWorldPresentationProfileInputContextV1
  let modelSystem = ''
  const result = await createTextOpenWorldPresentationProfileExecutorV1({
    runModel: async request => {
      modelSystem = request.system
      return presentationProfileRunner()(request)
    }, now: () => NOW + 21,
  })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!, buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch, planHash: input.planHash, task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p2-presentation-profile'), contextText: assembled.text,
    inputArtifacts: [], capabilityBindings: task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })), authorResolution: null, signal: new AbortController().signal,
  })
  return { task, assembled, context, result, modelSystem }
}

function systemFinalizeRunner(): TextOpenWorldSystemFinalizeModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldSystemFinalizeInputContextV1
    return {
      output: JSON.stringify({
        schema: 'storyforge.text-open-world-system-finalize-draft', version: 1,
        mediaSlots: context.mediaSlotDemands.map(demand => ({
          slotNumber: demand.slotNumber,
          creativeBrief: `${demand.title}：${demand.semanticContext.slice(0, 160)}。保持潮灯边境统一视觉语言，并服务${demand.consumerKeys.join('、')}。`,
        })),
      }),
      bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
    }
  }
}

async function systemFinalizeFixture(questModel?: TextOpenWorldQuestFinalizeModelRunnerV1, npcModel?: TextOpenWorldNpcRuntimeModelRunnerV1, legacyActionEvidence = false) {
  const input = await sceneScriptsFixture({ questModel, npcModel, legacyActionEvidence })
  const sceneResult = await executeSceneScripts(input)
  await acceptTaskArtifacts(input, sceneResult.artifacts, 'P9-scene-scripts')
  const presentation = await executePresentationProfile(input)
  await acceptTaskArtifacts(input, presentation.result.artifacts, 'P2-presentation-profile')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'p10.system-finalize')!
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope,
    sourceKeys: ['text-open-world.system-finalize-input'],
    productProductionId: input.production.id!, productBuildId: input.build.id!,
    inputBudgetTokens: task.budgetReservation.inputTokens,
  })
  return {
    ...input, presentation, task, systemFinalizeContextText: assembled.text,
    systemFinalizeContext: JSON.parse(assembled.text) as TextOpenWorldSystemFinalizeInputContextV1,
    systemFinalizeContextEvidence: assembled.sourceEvidence,
  }
}

async function executeSystemFinalize(input: Awaited<ReturnType<typeof systemFinalizeFixture>>) {
  return createTextOpenWorldSystemFinalizeExecutorV1({ runModel: systemFinalizeRunner(), now: () => NOW + 22 })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!, buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch, planHash: input.planHash, task: input.task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('p10-system-finalize'), contextText: input.systemFinalizeContextText,
    inputArtifacts: [], capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })), authorResolution: null, signal: new AbortController().signal,
  })
}

async function preflightFixture(questModel?: TextOpenWorldQuestFinalizeModelRunnerV1, npcModel?: TextOpenWorldNpcRuntimeModelRunnerV1, legacyActionEvidence = false) {
  const input = await systemFinalizeFixture(questModel, npcModel, legacyActionEvidence)
  const systemResult = await executeSystemFinalize(input)
  await acceptTaskArtifacts(input, systemResult.artifacts, 'P10-system-finalize')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const task = plan.tasks.find(item => item.taskKey === 'v1.deterministic-preflight')!
  const accepted = await readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.build.id! })
  const inputArtifacts = task.inputArtifactKeys.map(key => accepted.find(row => row.artifactKey === key)!)
  const result = await createTextOpenWorldDeterministicPreflightExecutorV1({ now: () => NOW + 23 })({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!, buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch, planHash: input.planHash, task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2('v1-preflight'), contextText: '', inputArtifacts,
    capabilityBindings: [], authorResolution: null, signal: new AbortController().signal,
  })
  return { ...input, task, inputArtifacts, systemResult, preflightResult: result }
}

function qualityReviewRunner(options: { lowMetricNumber?: number; invalidEntity?: boolean } = {}): TextOpenWorldQualityReviewModelRunnerV1 {
  return async input => {
    const context = JSON.parse(input.contextText) as TextOpenWorldBalanceReviewInputContextV1 | TextOpenWorldSemanticReviewInputContextV1
    const scores = context.metricDemands.map(demand => ({
      metricNumber: demand.metricNumber,
      score: demand.metricNumber === options.lowMetricNumber ? 60 : demand.metricNumber === 1 ? 82 : 88,
      rationale: `指标${demand.metricKey}已根据当前结构、内容和预检证据逐项评估。`,
    }))
    const findings = scores.filter(score => score.score < 85).map(score => {
      const demand = context.metricDemands[score.metricNumber - 1]!
      return {
        metricNumber: score.metricNumber,
        summary: `${demand.metricKey}仍有一个可局部提高的具体点。`,
        evidence: `当前实体${demand.eligibleEntityKeys[0]}在该指标上的差异或反馈密度不足。`,
        targetEntityKeys: [options.invalidEntity ? 'entity.forged' : demand.eligibleEntityKeys[0]],
        instruction: `只调整${demand.eligibleEntityKeys[0]}及同一局部消费者，保持稳定键和其他已验收内容不变。`,
      }
    })
    const kind = context.schema.includes('balance') ? 'balance' : 'semantic'
    return {
      output: JSON.stringify({ schema: `storyforge.text-open-world-${kind}-review-draft`, version: 1, scores, findings }),
      bindingReceipt: bindingReceipt(input.requirementKey), usage: null,
    }
  }
}

async function qualityReviewFixture(questModel?: TextOpenWorldQuestFinalizeModelRunnerV1, npcModel?: TextOpenWorldNpcRuntimeModelRunnerV1, legacyActionEvidence = false) {
  const input = await preflightFixture(questModel, npcModel, legacyActionEvidence)
  await acceptTaskArtifacts(input, input.preflightResult.artifacts, 'V1-preflight')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
    briefHash: input.briefRow.briefHash, brief: input.brief,
  })
  const balanceTask = plan.tasks.find(item => item.taskKey === 'v2.balance-review')!
  const semanticTask = plan.tasks.find(item => item.taskKey === 'v2.semantic-review')!
  const [balanceAssembled, semanticAssembled] = await Promise.all([
    assembleContext({
      projectId: input.scope.projectId, scope: input.scope, sourceKeys: ['text-open-world.balance-review-input'],
      productProductionId: input.production.id!, productBuildId: input.build.id!, inputBudgetTokens: balanceTask.budgetReservation.inputTokens,
    }),
    assembleContext({
      projectId: input.scope.projectId, scope: input.scope, sourceKeys: ['text-open-world.semantic-review-input'],
      productProductionId: input.production.id!, productBuildId: input.build.id!, inputBudgetTokens: semanticTask.budgetReservation.inputTokens,
    }),
  ])
  return {
    ...input, balanceTask, semanticTask,
    balanceContextText: balanceAssembled.text, semanticContextText: semanticAssembled.text,
    balanceContext: JSON.parse(balanceAssembled.text) as TextOpenWorldBalanceReviewInputContextV1,
    semanticContext: JSON.parse(semanticAssembled.text) as TextOpenWorldSemanticReviewInputContextV1,
    balanceEvidence: balanceAssembled.sourceEvidence, semanticEvidence: semanticAssembled.sourceEvidence,
  }
}

async function executeQualityReview(
  input: Awaited<ReturnType<typeof qualityReviewFixture>>,
  kind: 'balance' | 'semantic',
  runModel: TextOpenWorldQualityReviewModelRunnerV1 = qualityReviewRunner(),
) {
  const task = kind === 'balance' ? input.balanceTask : input.semanticTask
  const contextText = kind === 'balance' ? input.balanceContextText : input.semanticContextText
  const executor = kind === 'balance'
    ? createTextOpenWorldBalanceReviewExecutorV1({ runModel, now: () => NOW + 24 })
    : createTextOpenWorldSemanticReviewExecutorV1({ runModel, now: () => NOW + 25 })
  return executor({
    scope: input.scope, productionId: input.production.id!, buildId: input.build.id!, buildNumber: input.build.buildNumber,
    controlEpoch: input.build.controlEpoch, planHash: input.planHash, task, attempt: 1,
    idempotencyKey: await hashProductProductionValueV2(`v2-${kind}-review`), contextText, inputArtifacts: [],
    capabilityBindings: task.capabilityRequirementKeys.map(requirementKey => ({
      requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
    })), authorResolution: null, signal: new AbortController().signal,
  })
}

type ActionRegistryFixture = ReturnType<typeof createTextOpenWorldActionRegistryV1>

function resolveActionAvailabilityForTest(
  registry: ActionRegistryFixture,
  input: Parameters<ActionRegistryFixture['resolve']>[0],
): boolean {
  const resolved = registry.resolve(input)
  const availability = registry.project(input.context).find(row => row.action.key === resolved.entry.action.key)
  if (!availability) throw new Error('已解析Action缺少当前可用性投影')
  return availability.available
}

describe('R-OPEN-WORLD3 · P2 GameBrief / ExperienceContract / ProtagonistAsset', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('作者自定义主角姓名可单独修订，旧 v1 往返保持角色职责和来源角色保护', async () => {
    const input = await fixture({}, false, true)
    const legacy = resultArtifacts(await executeP2(input))
    expect(legacy.protagonistAsset.displayName).toBe(input.brief.intent.playerRole)
    const draft = await projectTextOpenWorldExperienceAuthorEditableDraftV1({
      artifacts: legacy, context: input.context,
    }) as { version: number; protagonist: { displayName: string } }
    expect(draft.version).toBe(2)
    await expect(rebuildTextOpenWorldExperienceFromAuthorEditableDraftV1({
      baseArtifacts: legacy, context: input.context, draft,
    })).resolves.toEqual(legacy)
    draft.protagonist.displayName = '林澈'
    const revised = await rebuildTextOpenWorldExperienceFromAuthorEditableDraftV1({
      baseArtifacts: legacy, context: input.context, draft,
    })
    expect(revised.gameBrief).toEqual(legacy.gameBrief)
    expect(revised.experienceContract).toEqual(legacy.experienceContract)
    expect(revised.protagonistAsset).toMatchObject({ displayName: '林澈', playerRole: input.brief.intent.playerRole })
    expect(revised.protagonistAsset.protagonistAssetHash).not.toBe(legacy.protagonistAsset.protagonistAssetHash)
    draft.protagonist.displayName = ''
    await expect(rebuildTextOpenWorldExperienceFromAuthorEditableDraftV1({
      baseArtifacts: legacy, context: input.context, draft,
    })).rejects.toThrow(/displayName/)
    const sourceInput = await fixture()
    const source = resultArtifacts(await executeP2(sourceInput))
    const sourceDraft = await projectTextOpenWorldExperienceAuthorEditableDraftV1({
      artifacts: source, context: sourceInput.context,
    }) as { protagonist: { displayName: string } }
    sourceDraft.protagonist.displayName = '替换来源角色'
    await expect(rebuildTextOpenWorldExperienceFromAuthorEditableDraftV1({
      baseArtifacts: source, context: sourceInput.context, draft: sourceDraft,
    })).rejects.toThrow(/来源型主角展示名/)
  })

  it('完整有限修复预算能进入P2，单独抬高输入上限仍被拒绝', async () => {
    const productionBudget = {
      maximumModelCalls: 400, maximumInputTokens: 6_000_000, maximumOutputTokens: 1_800_000,
      maximumCostUsd: 100, maximumDurationMs: 21_600_000, maximumStorageBytes: 200_000_000,
    }
    const input = await fixture(productionBudget)
    expect(resultArtifacts(await executeP2(input)).gameBrief.effectiveProductionBudget).toMatchObject(productionBudget)
    const mixed = await fixture({ maximumInputTokens: 6_000_000 })
    let calls = 0
    await expect(executeP2(mixed, async request => {
      calls += 1
      return experienceRunner()(request)
    })).resolves.toBeDefined()
    expect(calls).toBe(1)
  })

  it('从作者授权Brief和P1证据编译固定产品边界，再由模型补充体验语义', async () => {
    const input = await fixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.experience-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.experience-design.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.experience-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.contextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.experience-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.context.source.sourcePinHash).toBe(input.bundle.pin.pinHash)
    expect(input.context.authorization.confirmedBriefHash).toBe(input.confirmed.confirmationHash)
    expect(input.context.totalClaimCount).toBeGreaterThan(0)
    expect(input.context.omittedClaimCount).toBe(0)

    const result = await executeP2(input)
    const artifacts = resultArtifacts(result)
    expect(result.passedGateIds).toEqual(input.p2.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(result.usage.inputTokens).toBeGreaterThan(0)
    expect(result.usage.outputTokens).toBeGreaterThan(0)
    expect(artifacts.gameBrief).toMatchObject({
      productInstanceKey: input.production.productionKey,
      authorization: {
        productBriefHash: input.briefRow.briefHash,
        confirmedBriefHash: input.confirmed.confirmationHash,
      },
      source: {
        sourcePinHash: input.bundle.pin.pinHash,
        openGapKeys: input.context.allOpenGapKeys,
      },
      fixedProductBoundary: {
        freedomMode: 'bounded-guided',
        interactionModes: ['system-action', 'fixed-choice', 'natural-language'],
        mainlineOrder: 'strict-sequential',
        ordinaryWorldEvolution: 'continues-with-time',
        combatInput: ['fight', 'escape', 'skill', 'item'],
        combatMode: 'turn-based',
        difficulty: 'standard',
      },
      media: {
        requiredVisualKinds: ['procedural-map', 'character-portrait', 'scene-background'],
        textFallbackRequired: true,
      },
      completion: { releaseMode: 'direct-after-gates' },
    })
    expect(artifacts.experienceContract).toMatchObject({
      gameBriefHash: artifacts.gameBrief.gameBriefHash,
      freedom: { customSolutionPolicy: 'future-extension' },
      narrative: {
        mainline: 'strict-sequential-protected',
        importantStorylines: 'persistent-safe-wait',
        ordinaryContent: 'regional-deck-and-fixed-quests',
      },
      worldEvolution: { mainlineWaits: true, timeWeatherAndRegionsContinue: true },
    })
    expect(artifacts.protagonistAsset).toMatchObject({
      origin: 'source-character',
      displayName: input.context.protagonistCandidates[0]!.label,
      protection: {
        criticalRole: true,
        playerMayAbandonMainline: false,
        initialBuildDeferredToP4: true,
      },
    })
    await expect(validateTextOpenWorldExperienceArtifactsV1({
      artifacts,
      context: input.context,
    })).resolves.toEqual(artifacts)
  }, 30_000)

  it('默认生产分发器以登记Skill身份完成P2，保留真实模型边界与原子上下文', async () => {
    const input = await fixture()
    const requirementKey = input.p2.capabilityRequirementKeys[0]!
    const identity = {
      requirementKey,
      adapterId: 'configured-text.v1' as const,
      adapterVersion: 1 as const,
      provider: 'test',
      model: 'test-model',
      endpointOrigin: 'https://example.invalid',
      executionConfigHash: await hashProductProductionValueV2({ schema: 'test.execution-settings', version: 1 }),
      executionLocation: 'browser-direct' as const,
      credentialSource: 'existing-ai-config' as const,
      credentialPresent: true as const,
    }
    const capabilityHash = await hashProductProductionValueV2(identity)
    const receiptBody = {
      schema: 'storyforge.provider-binding-receipt' as const,
      version: 1 as const,
      ...identity,
      capabilityHash,
      boundAt: NOW,
    }
    const receipt = { ...receiptBody, receiptHash: await hashProductProductionValueV2(receiptBody) }
    const domainRunner = experienceRunner()
    const rawResponses: string[] = []
    let modelCalls = 0
    const executor = createTextOpenWorldProductionExecutorV1({
      production: input.production,
      brief: input.brief,
      textCapabilityReceipt: receipt,
      // Replace only the network boundary. The real dispatcher, domain
      // executor, protocol and artifact validation all run unchanged.
      modelTransport: async request => {
        modelCalls += 1
        expect(request.category).toBe(input.p2.skillId)
        expect(request.contextText).toBe(input.contextText)
        expect(request.expectedCapabilityHash).toBe(capabilityHash)
        return { ...await domainRunner(request), bindingReceipt: receipt, usage: { inputTokens: 41, outputTokens: 13 } }
      },
    })
    const result = await executor({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.p2,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('p2-default-dispatcher-model-identity'),
      contextText: input.contextText,
      inputArtifacts: [],
      capabilityBindings: [{ requirementKey, bindingHash: capabilityHash, adapterId: 'configured-text.v1' }],
      authorResolution: null,
      signal: new AbortController().signal,
      onModelOutput: async output => { rawResponses.push(output) },
    })
    expect(modelCalls).toBe(1)
    expect(rawResponses).toHaveLength(1)
    expect(JSON.parse(rawResponses[0]!)).toMatchObject({ schema: 'storyforge.text-open-world-experience-draft' })
    expect(result.usage).toMatchObject({ modelCalls: 1, inputTokens: 41, outputTokens: 13 })
    expect(result.artifacts.every(artifact => typeof artifact.rights === 'object' && artifact.rights !== null
      && 'origin' in artifact.rights && artifact.rights.origin === 'configured-text-model')).toBe(true)
    await expect(validateTextOpenWorldExperienceArtifactsV1({
      artifacts: resultArtifacts(result), context: input.context,
    })).resolves.toEqual(resultArtifacts(result))
  }, 30_000)

  it('P2多来源引用顺序与保存排序一致，乱序模型草稿不会产生自相矛盾的basisHash', async () => {
    const input = await fixture({}, true)
    const keys = input.context.selectedClaims.map(claim => claim.claimKey).sort()
    expect(keys.length).toBeGreaterThan(1)
    const runner = experienceRunner()
    const result = await executeP2(input, async request => {
      const response = await runner(request)
      const draft = JSON.parse(response.output)
      draft.experience.sourceClaimKeys = [...keys].reverse()
      draft.protagonist.sourceClaimKeys = [...keys].reverse()
      return { ...response, output: JSON.stringify(draft) }
    })
    const artifacts = resultArtifacts(result)
    expect(artifacts.experienceContract.sourceClaimKeys).toEqual(keys)
    expect(artifacts.protagonistAsset.sourceClaimKeys).toEqual(keys)
    await expect(validateTextOpenWorldExperienceArtifactsV1({ artifacts, context: input.context })).resolves.toEqual(artifacts)
  }, 30_000)

  it('拒绝模型引用未交付来源事实，且不会用自然语言越过P1证据边界', async () => {
    const input = await fixture()
    await expect(executeP2(input, experienceRunner({ forgedClaim: true })))
      .rejects.toThrow(/未交付的SourceLedger claim/)
  }, 30_000)

  it('Creator 授权后即使重算Hash也不能压缩Plan预算，且不调用模型', async () => {
    const input = await creatorSchedulerFixture()
    const plan = JSON.parse(input.build.planJson) as Awaited<ReturnType<typeof createTextOpenWorldProductionPlanV1>>
    const p2 = plan.tasks.find(task => task.taskKey === 'p2.experience-design')!
    p2.budgetReservation.inputTokens = 1
    const planHash = await hashProductProductionValueV2(plan)
    await db.productBuilds.update(input.build.id!, {
      planJson: canonicalProductProductionJsonV2(plan),
      planHash,
    })
    let p2ExecutorCalls = 0
    const executor = createTextOpenWorldProductionExecutorV1({
      production: input.production,
      brief: input.brief,
      taskExecutors: {
        'p1.source-curation': createTextOpenWorldSourceCurationExecutorV1({
          runModel: curationRunner(input.brief.intent.protagonistRefs[0]!),
          now: () => NOW + 3,
        }),
        'p2.experience-design': async () => {
          p2ExecutorCalls += 1
          throw new Error('超预算任务不应进入executor')
        },
      },
    })
    await expect(runProductProductionUntilBlockedV1({
      scope: input.scope,
      productionId: input.production.id!,
      executor,
      capabilityBindings: input.brief.capabilityRequirements
        .filter(requirement => requirement.mediaClass === 'text')
        .map(requirement => ({
          requirementKey: requirement.requirementKey,
          bindingHash: CAPABILITY_HASH,
          adapterId: 'configured-text.v1',
        })),
    })).rejects.toThrow(/作者授权 DAG 或预算/)
    expect(p2ExecutorCalls).toBe(0)
    expect(await db.productBuilds.get(input.build.id!)).toMatchObject({ status: 'authorized' })
  }, 30_000)

  it('即使重算Context Hash也拒绝把伪造Creator规模注入P2', async () => {
    const input = await fixture()
    const forgedContext = structuredClone(input.context)
    forgedContext.creatorScale = {
      regions: 2,
      namedLocations: { minimum: 8, maximum: 12 },
      mainlineStages: { minimum: 6, maximum: 8 },
      endings: input.brief.scale.targetEndingCount + 1,
      significantStorylines: 2,
      ordinaryQuests: { minimum: 8, maximum: 10 },
      taskTemplates: { minimum: 5, maximum: 6 },
      randomEvents: { minimum: 16, maximum: 20 },
      requiredPlayMinutes: {
        minimum: input.brief.scale.targetPlayMinutes,
        maximum: input.brief.scale.targetPlayMinutes,
      },
      optionalInventoryMinutes: { minimum: 180, maximum: 300 },
    }
    const { contextSelectionHash: _oldHash, ...body } = forgedContext
    forgedContext.contextSelectionHash = await hashProductProductionValueV2(body)
    const executor = createTextOpenWorldExperienceDesignExecutorV1({ runModel: experienceRunner() })
    await expect(executor({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.p2,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-creator-scale'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.p2.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey,
        bindingHash: CAPABILITY_HASH,
        adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/Creator规模与调度执行Brief不一致/)
  }, 30_000)

  it('即使重新计算Artifact Hash，也拒绝篡改交互、主线和完整缺口边界', async () => {
    const input = await fixture()
    const artifacts = resultArtifacts(await executeP2(input))
    const tampered = structuredClone(artifacts)
    tampered.gameBrief.fixedProductBoundary.interactionModes = [
      // @ts-expect-error Reorder the frozen interaction tuple; runtime reconstruction must reject.
      'natural-language', 'fixed-choice', 'system-action',
    ]
    const { gameBriefHash: _oldHash, ...body } = tampered.gameBrief
    tampered.gameBrief.gameBriefHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldExperienceArtifactsV1({
      artifacts: tampered,
      context: input.context,
    })).rejects.toThrow(/交互模式不精确/)

    const forgedContext = structuredClone(input.context)
    forgedContext.allOpenGapKeys.push('source.gap.forged')
    const executor = createTextOpenWorldExperienceDesignExecutorV1({ runModel: experienceRunner() })
    await expect(executor({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.p2,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-context'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.p2.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey,
        bindingHash: CAPABILITY_HASH,
        adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/数量闭包无效|选择Hash不匹配/)
  }, 30_000)
})

// Reconstruct the exact pre-f6cc880b v1 effects snapshot, not a permissive
// subset of today's vocabulary. The independent historical digest must match.
async function prePurchaseRulesetFixture(artifact: TextOpenWorldGameplayRulesetSkeletonV1) {
  const legacy = structuredClone(artifact)
  for (const key of ['runtimeSupportedOperations', 'newBuildAllowedOperations', 'compilerOwnedOperations'] as const) {
    legacy.effects[key] = legacy.effects[key].filter(operation => operation !== 'prove-purchase')
  }
  expect(await hashProductProductionValueV2(legacy.effects))
    .toBe('26e628b3d3baacc3f11d1268e0f37cf8d9ed8284ff7bc6185a5be79493593216')
  const { gameplayRulesetHash: _hash, ...body } = legacy
  legacy.gameplayRulesetHash = await hashProductProductionValueV2(body)
  return legacy
}

describe('R-OPEN-WORLD3 · P2 GameplayRulesetSkeleton', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('冻结旧 Effect 词表按原 Context 和 Hash 重放，作者无修改往返不升级权限', async () => {
    const input = await rulesetFixture(true)
    const current = (await executeRuleset(input)).artifacts[0]!.payload as TextOpenWorldGameplayRulesetSkeletonV1
    const legacy = await prePurchaseRulesetFixture(current)
    const frozenJson = canonicalProductProductionJsonV2(legacy)
    const frozenContext = canonicalProductProductionJsonV2(input.rulesetContext)
    await expect(validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: legacy, context: input.rulesetContext }))
      .resolves.toEqual(legacy)
    const draft = await projectTextOpenWorldGameplayRulesetAuthorEditableDraftV1({ artifact: legacy, context: frozenContext })
    const replay = await rebuildTextOpenWorldGameplayRulesetFromAuthorEditableDraftV1({ baseArtifact: legacy, context: frozenContext, draft })
    expect(canonicalProductProductionJsonV2(replay)).toBe(frozenJson)
    expect(canonicalProductProductionJsonV2(input.rulesetContext)).toBe(frozenContext)
    expect(legacy.effects.runtimeSupportedOperations).not.toContain('prove-purchase')
    const renamed = await rebuildTextOpenWorldGameplayRulesetFromAuthorEditableDraftV1({
      baseArtifact: legacy, context: frozenContext, draft: { ...(draft as object), rulesetTitle: '作者修订显示标题' },
    })
    expect(renamed.effects).toEqual(legacy.effects)
    expect(renamed.basisHash).toBe(legacy.basisHash)
    expect(renamed.gameplayRulesetHash).not.toBe(legacy.gameplayRulesetHash)
    expect(canonicalProductProductionJsonV2(legacy)).toBe(frozenJson)
    const currentDraft = await projectTextOpenWorldGameplayRulesetAuthorEditableDraftV1({ artifact: current, context: frozenContext })
    await expect(rebuildTextOpenWorldGameplayRulesetFromAuthorEditableDraftV1({ baseArtifact: current, context: frozenContext, draft: currentDraft }))
      .resolves.toEqual(current)
    expect(current.effects.compilerOwnedOperations).toContain('prove-purchase')
    expect(current.effects.modelProposableOperations).not.toContain('prove-purchase')
  }, 30_000)

  it('Effect 词表兼容拒绝混合分区、任意删项、重复重排与策略篡改，即使重算Hash', async () => {
    const input = await rulesetFixture()
    const current = (await executeRuleset(input)).artifacts[0]!.payload as TextOpenWorldGameplayRulesetSkeletonV1
    const legacy = await prePurchaseRulesetFixture(current)
    const mutations: Array<(value: TextOpenWorldGameplayRulesetSkeletonV1) => void> = [
      value => { value.effects.runtimeSupportedOperations.push('prove-purchase') },
      value => { value.effects.newBuildAllowedOperations.push('prove-purchase') },
      value => { value.effects.compilerOwnedOperations.push('prove-purchase') },
      value => { value.effects.modelProposableOperations.push('perform-transaction') },
      value => { value.effects.runtimeSupportedOperations.push('grant-item') },
      value => { value.effects.modelProposableOperations.reverse() },
      value => { value.effects.compilerOwnedOperations = value.effects.compilerOwnedOperations.filter(operation => operation !== 'rest') },
      // @ts-expect-error Inject a forbidden legacy operation; the compatibility validator must reject.
      value => { value.effects.legacyReadOnlyOperations.push('perform-crafting') },
      value => { Object.assign(value.effects, { runtimeModelAuthority: 'free-form' }) },
    ]
    for (const mutate of mutations) {
      const tampered = structuredClone(legacy); mutate(tampered)
      const { gameplayRulesetHash: _hash, ...body } = tampered
      tampered.gameplayRulesetHash = await hashProductProductionValueV2(body)
      await expect(validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: tampered, context: input.rulesetContext }))
        .rejects.toThrow(/固定边界或G2映射被篡改:effects/)
    }
    const unsealed = structuredClone(legacy); unsealed.gameplayRulesetHash = current.gameplayRulesetHash
    await expect(validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact: unsealed, context: input.rulesetContext }))
      .rejects.toThrow(/GameplayRuleset Hash不匹配/)
  }, 30_000)

  it('Effect 词表兼容仍拒绝另一个合法 Context 的来源选择Hash与basis', async () => {
    const input = await rulesetFixture(true)
    const artifact = await prePurchaseRulesetFixture((await executeRuleset(input)).artifacts[0]!.payload as TextOpenWorldGameplayRulesetSkeletonV1)
    const context = structuredClone(input.rulesetContext)
    expect(context.sourceLedger.claims.length).toBeGreaterThan(1)
    context.sourceLedger.claims.reverse()
    const { contextSelectionHash: _hash, ...body } = context
    context.contextSelectionHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact, context }))
      .rejects.toThrow(/basisHash不匹配/)
    await expect(rebuildTextOpenWorldGameplayRulesetFromAuthorEditableDraftV1({ baseArtifact: artifact, context, draft: {} }))
      .rejects.toThrow(/basisHash不匹配/)
  }, 30_000)

  it('玩法规则对多条来源采用统一顺序计算basisHash和持久化引用', async () => {
    const input = await rulesetFixture(true)
    const keys = input.rulesetContext.sourceLedger.claims.map(claim => claim.claimKey).sort()
    expect(keys.length).toBeGreaterThan(1)
    const runner = rulesetRunner()
    const result = await executeRuleset(input, async request => {
      const response = await runner(request)
      const draft = JSON.parse(response.output)
      draft.sourceClaimKeys = [...keys].reverse()
      return { ...response, output: JSON.stringify(draft) }
    })
    const artifact = result.artifacts[0]!.payload as TextOpenWorldGameplayRulesetSkeletonV1
    expect(artifact.ruleset.sourceClaimKeys).toEqual(keys)
    await expect(validateTextOpenWorldGameplayRulesetSkeletonV1({ artifact, context: input.rulesetContext })).resolves.toEqual(artifact)
  }, 30_000)

  it('把AI限定在世界化语义层，并冻结可直接映射G2运行模块的完整规则骨架', async () => {
    const input = await rulesetFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.gameplay-ruleset-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.gameplay-ruleset.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.gameplay-ruleset-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.rulesetContextEvidence).toEqual([
      expect.objectContaining({
        key: 'text-open-world.gameplay-ruleset-input', status: 'included', delivery: 'full',
      }),
    ])
    expect(input.rulesetContext.gameBrief.gameBriefHash).toBe(input.rulesetContext.experienceContract.gameBriefHash)
    expect(input.rulesetContext.sourceLedger.claims.length).toBeGreaterThan(0)

    const result = await executeRuleset(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldGameplayRulesetSkeletonV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(result.usage.inputTokens).toBeGreaterThan(0)
    expect(artifact).toMatchObject({
      productInstanceKey: input.production.productionKey,
      ruleset: { key: 'storyforge.standard', version: 1, title: '盐脊港标准冒险规则' },
      characterModel: {
        professionSystem: 'none',
        playerAttributeAllocation: 'automatic-no-player-points',
      },
      progression: {
        moduleVersion: 1,
        maximumLevel: 20,
        acceptanceLevelRange: { minimum: 1, maximum: 5 },
        automaticAttributeGrowth: true,
        skillAcquisition: ['initial', 'level', 'quest'],
      },
      combat: {
        moduleVersion: 3,
        mode: 'turn-based-player-choice',
        playerActions: ['basic-attack', 'skill', 'item', 'escape'],
        freeTextActions: false,
        defaultAttackHits: true,
        playerPartyLimit: 1,
        allowFriendlyNpcCombatants: false,
        allowElements: false,
        defeatPolicy: 'retry-or-respawn',
        respawnCost: 'none-v1',
      },
      inventory: {
        capacityPolicy: 'unlimited',
        randomAffixes: false,
        enhancement: false,
        durability: false,
      },
      crafting: { moduleVersion: 2, successPolicy: 'guaranteed', recipeKnowledgeRequired: true },
      economy: {
        moduleVersion: 2,
        currency: { key: 'currency', label: '港票' },
        currencyModel: 'single',
        ordinaryStockPolicy: 'unlimited',
        specialStockPolicy: 'limited',
      },
      g2Compatibility: {
        progressionModuleVersion: 1,
        combatModuleVersion: 3,
        itemModuleVersion: 1,
        craftingModuleVersion: 2,
        economyModuleVersion: 2,
        actionModuleVersion: 14,
        runtimePackageVersion: 1,
      },
    })
    expect(artifact.characterModel.attributes.map(item => item.key)).toEqual(['power', 'vitality', 'agility'])
    expect(artifact.inventory.equipmentSlots.map(item => item.key)).toEqual(['weapon', 'armor', 'accessory'])
    expect(artifact.effects.runtimeSupportedOperations).toEqual(TEXT_OPEN_WORLD_EFFECT_OPERATIONS_V1)
    expect(new Set([
      ...artifact.effects.modelProposableOperations,
      ...artifact.effects.compilerOwnedOperations,
    ])).toEqual(new Set(artifact.effects.newBuildAllowedOperations))
    expect(artifact.effects.modelProposableOperations).toEqual(TEXT_OPEN_WORLD_MODEL_PROPOSABLE_EFFECT_OPERATIONS_V1)
    expect(artifact.effects.compilerOwnedOperations).toEqual(TEXT_OPEN_WORLD_COMPILER_OWNED_EFFECT_OPERATIONS_V1)
    expect(artifact.effects.legacyReadOnlyOperations).toEqual(TEXT_OPEN_WORLD_LEGACY_EFFECT_OPERATIONS_V1)
    await expect(validateTextOpenWorldGameplayRulesetSkeletonV1({
      artifact,
      context: input.rulesetContext,
    })).resolves.toEqual(artifact)
  }, 30_000)

  it('拒绝AI引用未交付来源事实，不允许模型自行补写世界化规则依据', async () => {
    const input = await rulesetFixture()
    await expect(executeRuleset(input, rulesetRunner({ forgedClaim: true })))
      .rejects.toThrow(/必须引用已交付的SourceLedger claim/)
  }, 30_000)

  it('即使重算产物Hash，也拒绝篡改20级、战斗、三装备位和Effect权限分区', async () => {
    const input = await rulesetFixture()
    const artifact = (await executeRuleset(input)).artifacts[0]!.payload as TextOpenWorldGameplayRulesetSkeletonV1
    const tampered = structuredClone(artifact)
    tampered.progression.formulas.baseHealth = 999
    tampered.effects.modelProposableOperations.push('perform-transaction')
    const { gameplayRulesetHash: _oldHash, ...body } = tampered
    tampered.gameplayRulesetHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldGameplayRulesetSkeletonV1({
      artifact: tampered,
      context: input.rulesetContext,
    })).rejects.toThrow(/固定边界或G2映射被篡改/)

    const forgedContext = structuredClone(input.rulesetContext)
    forgedContext.gameBrief.fixedProductBoundary.combatMode = 'turn-based'
    // @ts-expect-error Reorder the frozen combat input tuple; the context guard must reject.
    forgedContext.gameBrief.fixedProductBoundary.combatInput = ['escape', 'fight', 'skill', 'item']
    const executor = createTextOpenWorldGameplayRulesetExecutorV1({ runModel: rulesetRunner() })
    await expect(executor({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-ruleset-context'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey,
        bindingHash: CAPABILITY_HASH,
        adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/战斗输入不精确|选择Hash不匹配/)
  }, 30_000)
})

describe('R-OPEN-WORLD3 · P4 PlayerBuild', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('从已确认主角与规则骨架形成合法构筑，并为后续目录预留而不伪造运行定义', async () => {
    const input = await playerBuildFixture()
    expect(input.playerBuildContextEvidence).toEqual([
      expect.objectContaining({
        key: 'text-open-world.player-build-input', status: 'included', delivery: 'full',
      }),
    ])
    expect(input.playerBuildContext.protagonistAsset.protagonistAssetHash).toBeTruthy()
    expect(input.playerBuildContext.gameplayRuleset.gameplayRulesetHash).toBeTruthy()

    const result = await executePlayerBuild(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldPlayerBuildV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact).toMatchObject({
      productInstanceKey: input.production.productionKey,
      identity: { name: input.playerBuildContext.protagonistAsset.displayName },
      playstyle: {
        title: '敏锐的来信调查者',
        professionKey: null,
        primaryAttribute: 'agility',
        secondaryAttribute: 'power',
      },
      buildCandidate: {
        progressionProfileKey: 'progression.default',
        initialLevel: 1,
        attributes: { power: 4, vitality: 3, agility: 5 },
        learnedSkillKeys: ['skill.player.basic-attack', 'skill.player.signature'],
        startingItemKeys: ['item.player.starter-weapon', 'item.player.recovery-consumable'],
        startingCurrency: 100,
      },
      catalogBinding: {
        status: 'reserved-unbound',
        playerDefinitionReady: false,
        bindingPolicy: 'exact-reserved-keys-before-runtime-assembly',
      },
    })
    expect(artifact.catalogRequirements.skills[1]).toMatchObject({
      key: 'skill.player.signature',
      combatPurpose: 'burst-damage',
      kind: 'attack',
      target: 'single-enemy',
      scalingAttribute: 'agility',
      resourceCost: 1,
      cooldownTurns: 1,
    })
    expect(artifact.catalogRequirements.items.map(item => item.initialQuantity)).toEqual([1, 3])
    await expect(validateTextOpenWorldPlayerBuildV1({
      artifact,
      context: input.playerBuildContext,
    })).resolves.toEqual(artifact)
  }, 30_000)

  it('拒绝相同主副属性，防止模型突破确定性分配规则', async () => {
    const input = await playerBuildFixture()
    await expect(executePlayerBuild(input, playerBuildRunner({ sameAttributes: true })))
      .rejects.toThrow(/主副属性不能相同/)
  }, 30_000)

  it('即使重算Hash也拒绝篡改属性预算、预留键、货币与目录绑定状态', async () => {
    const input = await playerBuildFixture()
    const artifact = (await executePlayerBuild(input)).artifacts[0]!.payload as TextOpenWorldPlayerBuildV1
    const tampered = structuredClone(artifact)
    tampered.buildCandidate.attributes.agility = 9
    // @ts-expect-error Exceed the frozen starting-currency budget; the rehashed artifact must reject.
    tampered.buildCandidate.startingCurrency = 999
    tampered.catalogBinding.playerDefinitionReady = true as false
    const { playerBuildHash: _oldHash, ...body } = tampered
    tampered.playerBuildHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldPlayerBuildV1({
      artifact: tampered,
      context: input.playerBuildContext,
    })).rejects.toThrow(/固定预算、身份、目录预留或上游绑定被篡改/)

    const forgedContext = structuredClone(input.playerBuildContext)
    forgedContext.protagonistAsset.displayName = '被篡改的主角'
    await expect(createTextOpenWorldPlayerBuildExecutorV1({ runModel: playerBuildRunner() })({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-player-build-context'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey,
        bindingHash: CAPABILITY_HASH,
        adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/ProtagonistAsset Hash不匹配|选择Hash不匹配/)
  }, 30_000)
})

describe('R-OPEN-WORLD3 · P3 StoryArchitecture', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('把来源、体验与主角编译成长程故事弧、多结局契约和可追踪叙事承诺', async () => {
    const input = await storyArchitectureFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.story-architecture-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.story-architecture.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.story-architecture-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.storyContextEvidence).toEqual([
      expect.objectContaining({
        key: 'text-open-world.story-architecture-input', status: 'included', delivery: 'full',
      }),
    ])
    expect(input.storyContext.sourceLedger.selectedClaims.length).toBeGreaterThan(0)
    expect(input.storyContext.gameBrief.gameBriefHash).toBeTruthy()
    expect(input.storyContext.protagonistAsset.protagonistAssetHash).toBeTruthy()

    const result = await executeStoryArchitecture(input)
    const artifacts = storyArtifacts(result)
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifacts.storyArc).toMatchObject({
      productInstanceKey: input.production.productionKey,
      governance: {
        mainlineOrder: 'strict-sequential',
        mainlinePressure: 'wait-for-player',
        mainlineFailure: 'cannot-permanently-fail',
        criticalTriggerPolicy: 'never-location-only',
      },
      endingContractKeys: Array.from(
        { length: input.storyContext.gameBrief.scale.endingCount },
        (_, index) => `ending.${String(index + 1).padStart(3, '0')}`,
      ),
      narrativePromiseKeys: ['promise.001', 'promise.002', 'promise.003', 'promise.004'],
    })
    expect(artifacts.storyArc.macroBeats.map(beat => beat.key)).toEqual([
      'story.beat.001', 'story.beat.002', 'story.beat.003', 'story.beat.004', 'story.beat.005',
    ])
    expect(artifacts.endingContracts).toMatchObject({
      endingCount: input.storyContext.gameBrief.scale.endingCount,
    })
    expect(artifacts.endingContracts.endings.every(ending => (
      ending.coreGoalStatus === 'achieved'
      && ending.runtimeBinding.status === 'condition-unbound'
      && ending.runtimeBinding.conditionKeys.length === 0
    ))).toBe(true)
    expect(artifacts.narrativePromises).toMatchObject({ promiseCount: 4 })
    expect(artifacts.narrativePromises.promises.every(promise => (
      promise.binding.status === 'scene-unbound'
      && promise.callbacks.length > 0
    ))).toBe(true)
    await expect(validateTextOpenWorldStoryArchitectureArtifactsV1({
      artifacts,
      context: input.storyContext,
    })).resolves.toEqual(artifacts)
  }, 30_000)

  it('拒绝模型引用未交付事实，也拒绝破坏承诺建立、回响和回收顺序', async () => {
    const input = await storyArchitectureFixture()
    await expect(executeStoryArchitecture(input, storyArchitectureRunner({ forgedClaim: true })))
      .rejects.toThrow(/引用了未交付claim/)
    await expect(executeStoryArchitecture(input, storyArchitectureRunner({ badPromiseOrder: true })))
      .rejects.toThrow(/建立、回响和回收顺序无效/)
  }, 30_000)

  it('即使重算Hash也拒绝篡改主线保护、多结局与运行绑定占位', async () => {
    const input = await storyArchitectureFixture()
    const artifacts = storyArtifacts(await executeStoryArchitecture(input))
    const tampered = structuredClone(artifacts)
    tampered.storyArc.governance.mainlinePressure = 'pressured' as 'wait-for-player'
    // @ts-expect-error Populate a forbidden ending runtime slot; the rehashed artifact must reject.
    tampered.endingContracts.endings[0]!.runtimeBinding.conditionKeys = ['condition.forged']
    const { endingContractsHash: _endingHash, ...endingBody } = tampered.endingContracts
    tampered.endingContracts.endingContractsHash = await hashProductProductionValueV2(endingBody)
    const { narrativePromisesHash: _promiseHash, ...promiseBody } = tampered.narrativePromises
    tampered.narrativePromises.narrativePromisesHash = await hashProductProductionValueV2(promiseBody)
    await expect(validateTextOpenWorldStoryArchitectureArtifactsV1({
      artifacts: tampered,
      context: input.storyContext,
    })).rejects.toThrow(/固定保护、顺序、引用或Hash被篡改/)

    const forgedContext = structuredClone(input.storyContext)
    forgedContext.protagonistAsset.displayName = '被篡改的主角'
    await expect(createTextOpenWorldStoryArchitectureExecutorV1({
      runModel: storyArchitectureRunner(),
    })({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-story-context'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey,
        bindingHash: CAPABILITY_HASH,
        adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/ProtagonistAsset Hash不匹配|选择Hash不匹配/)
  }, 30_000)
})

describe('R-OPEN-WORLD3 · P4 RegionSkeleton', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('把来源事实和StoryArc空间需求编译为完整、连通且可提前到达的世界骨架', async () => {
    const input = await regionSkeletonFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.region-skeleton-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.region-skeleton.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.region-skeleton-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.regionContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.region-skeleton-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.regionContext.storyNeeds).toHaveLength(5)
    const result = await executeRegionSkeleton(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldRegionSkeletonV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact).toMatchObject({
      productInstanceKey: input.production.productionKey,
      worldScale: {
        regionCount: 2,
        namedLocationCount: 10,
        completeness: 'complete-at-build',
        revealPolicy: 'progressive-knowledge',
      },
      initialRegionKey: 'region.001',
      initialLocationKey: 'location.001',
      governance: {
        topology: 'all-locations-connected',
        regionTopology: 'all-regions-connected',
        everyRegionHasFastTravelPoint: true,
        earlyArrival: 'all-locations-safe',
        arrivalStoryTrigger: 'never-critical-location-only',
        mainlineBindings: 'unbound-until-p5',
        ordinaryContentBindings: 'unbound-until-p7-p8',
        travelConditions: 'none-in-skeleton',
      },
      coverage: { requiredStoryNeedCount: 5, coveredStoryNeedCount: 5, uncoveredStoryNeedRefs: [] },
    })
    expect(artifact.regions.map(region => region.key)).toEqual(['region.001', 'region.002'])
    expect(artifact.locations.map(location => location.key)).toEqual(
      Array.from({ length: 10 }, (_, index) => `location.${String(index + 1).padStart(3, '0')}`),
    )
    expect(artifact.edges.map(edge => edge.key)).toEqual(
      Array.from({ length: 9 }, (_, index) => `edge.${String(index + 1).padStart(3, '0')}`),
    )
    expect(artifact.fastTravelPoints).toEqual([
      expect.objectContaining({ key: 'fast-travel.001', locationKey: 'location.005', unlockedByDefault: false, canRespawn: true }),
      expect.objectContaining({ key: 'fast-travel.002', locationKey: 'location.010', unlockedByDefault: false, canRespawn: true }),
    ])
    expect(artifact.regions.map(region => region.initialKnowledge)).toEqual(['visited', 'heard'])
    expect(artifact.locations.map(location => location.initialKnowledge)).toEqual([
      'visited', 'heard', 'heard', 'heard', 'heard', 'heard', 'heard', 'heard', 'heard', 'heard',
    ])
    expect(artifact.locations.every(location => (
      location.contentBinding.status === 'content-unbound'
      && location.contentBinding.sceneKeys.length === 0
      && location.presentationBinding.status === 'presentation-unbound'
      && location.earlyArrivalDescription.length > 0
    ))).toBe(true)
    expect(artifact.edges.every(edge => edge.bidirectional && edge.conditionKeys.length === 0)).toBe(true)
    await expect(validateTextOpenWorldRegionSkeletonV1({ artifact, context: input.regionContext }))
      .resolves.toEqual(artifact)
  }, 30_000)

  it('拒绝未交付来源引用与不能连通完整世界的地图建议', async () => {
    const input = await regionSkeletonFixture()
    await expect(executeRegionSkeleton(input, regionSkeletonRunner({ forgedClaim: true })))
      .rejects.toThrow(/引用了未交付claim/)
    await expect(executeRegionSkeleton(input, regionSkeletonRunner({ disconnected: true })))
      .rejects.toThrow(/connections数量不足|结构可达|跨区道路连通/)
  }, 30_000)

  it('即使重算Hash也拒绝篡改提前到达、地点内容绑定与快旅解锁规则', async () => {
    const input = await regionSkeletonFixture()
    const artifact = (await executeRegionSkeleton(input)).artifacts[0]!.payload as TextOpenWorldRegionSkeletonV1
    const tampered = structuredClone(artifact)
    tampered.governance.arrivalStoryTrigger = 'arrival-can-trigger-mainline' as 'never-critical-location-only'
    // @ts-expect-error Populate a forbidden region scene slot; the rehashed artifact must reject.
    tampered.locations[0]!.contentBinding.sceneKeys = ['scene.forged']
    tampered.fastTravelPoints[1]!.unlockedByDefault = true
    const { regionSkeletonHash: _hash, ...body } = tampered
    tampered.regionSkeletonHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldRegionSkeletonV1({ artifact: tampered, context: input.regionContext }))
      .rejects.toThrow(/固定键、连通性、提前到达保护、绑定占位或Hash被篡改/)

    const forgedContext = structuredClone(input.regionContext)
    forgedContext.storyArc.macroBeats[0]!.spatialFunctionNeeds[0] = '被篡改的空间需求'
    await expect(createTextOpenWorldRegionSkeletonExecutorV1({ runModel: regionSkeletonRunner() })({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-region-context'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey,
        bindingHash: CAPABILITY_HASH,
        adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/StoryArc Hash不匹配|storyNeeds与StoryArc不一致|选择Hash不匹配/)
  }, 30_000)
})

describe('R-OPEN-WORLD3 · P5 MainlineThread', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('把故事节拍、地区骨架和玩法边界编译为严格顺序、可等待、可恢复的主线', async () => {
    const input = await mainlineFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.mainline-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.mainline.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.mainline-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.mainlineContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.mainline-input', status: 'included', delivery: 'full' }),
    ])
    const result = await executeMainline(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldMainlineThreadV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact).toMatchObject({
      thread: {
        key: 'storyline.main', kind: 'mainline', ownerKind: 'core', ownerKey: null,
        coreGoal: input.mainlineContext.storyArc.coreConflict.coreGoal,
      },
      governance: {
        order: 'strict-sequential', pressure: 'wait-for-player', failure: 'cannot-permanently-fail',
        criticalTrigger: 'never-location-only', allStagesReachable: true,
        allStagesProtectedWait: true, ordinaryStateCannotBlock: true,
      },
      pacing: {
        stageCount: 7,
        initialLevel: 1,
        finalRecommendedLevel: 5,
      },
      downstreamBinding: { status: 'requirements-unbound', runtimeReady: false },
    })
    expect(artifact.stages.map(stage => stage.key)).toEqual(
      Array.from({ length: 7 }, (_, index) => `mainline.stage.${String(index + 1).padStart(3, '0')}`),
    )
    expect(artifact.stages.map(stage => stage.storyBeatKey)).toEqual([
      'story.beat.001', 'story.beat.002', 'story.beat.002', 'story.beat.003',
      'story.beat.004', 'story.beat.004', 'story.beat.005',
    ])
    expect(artifact.stages[0]).toMatchObject({
      previousStageKey: null,
      nextStageKey: 'mainline.stage.002',
      locationKeys: expect.arrayContaining(['location.001']),
      safeWaitBefore: true,
      safeWaitAfter: true,
      entryPolicy: { mode: 'explicit-mainline-advance', arrivalAloneNeverStarts: true, previousStageCompletionRequired: false },
      failurePolicy: { abandonable: false, expirable: false, ordinaryStateMayBlock: false },
      questBinding: { status: 'quest-unbound', questKey: null },
      sceneBinding: { status: 'scene-unbound', sceneKeys: [] },
      rewardBinding: { status: 'reward-unbound', rewardContractKey: null },
    })
    expect(artifact.stages[6]).toMatchObject({ previousStageKey: 'mainline.stage.006', nextStageKey: null })
    expect(artifact.pacing.totalEstimatedMinutes).toBeGreaterThanOrEqual(artifact.pacing.requiredPlayMinuteRange.minimum)
    expect(artifact.pacing.totalEstimatedMinutes).toBeLessThanOrEqual(artifact.pacing.requiredPlayMinuteRange.maximum)
    expect(artifact.promisePlan).toHaveLength(input.mainlineContext.narrativePromises.promiseCount)
    expect(artifact.endingRoutes.map(route => route.endingKey)).toEqual(
      input.mainlineContext.endingContracts.endings.map(ending => ending.key),
    )
    expect(artifact.endingRoutes.every(route => (
      route.finalStageKey === 'mainline.stage.007'
      && route.coreGoalStatus === 'achieved'
      && route.runtimeBinding.status === 'condition-unbound'
    ))).toBe(true)
    await expect(validateTextOpenWorldMainlineThreadV1({ artifact, context: input.mainlineContext }))
      .resolves.toEqual(artifact)
  }, 45_000)

  it('拒绝逆序或漏掉StoryBeat，也拒绝引用不存在的地点', async () => {
    const input = await mainlineFixture()
    await expect(executeMainline(input, mainlineRunner({ badBeatOrder: true })))
      .rejects.toThrow(/单调推进|没有承载StoryBeat/)
    await expect(executeMainline(input, mainlineRunner({ invalidLocation: true })))
      .rejects.toThrow(/locationNumbers/)
  }, 45_000)

  it('即使重算Hash也拒绝篡改等待保护、阶段链和下游运行绑定', async () => {
    const input = await mainlineFixture()
    const artifact = (await executeMainline(input)).artifacts[0]!.payload as TextOpenWorldMainlineThreadV1
    const tampered = structuredClone(artifact)
    tampered.governance.pressure = 'pressured' as 'wait-for-player'
    tampered.stages[1]!.previousStageKey = null
    // @ts-expect-error Populate an unbound quest slot; the rehashed artifact must reject.
    tampered.stages[0]!.questBinding.questKey = 'quest.main.001'
    const { mainlineThreadHash: _hash, ...body } = tampered
    tampered.mainlineThreadHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldMainlineThreadV1({ artifact: tampered, context: input.mainlineContext }))
      .rejects.toThrow(/固定顺序、保护、节奏、Promise或下游绑定被篡改/)

    const forgedContext = structuredClone(input.mainlineContext)
    forgedContext.regionSkeleton.initialLocationKey = 'location.forged'
    await expect(createTextOpenWorldMainlineExecutorV1({ runModel: mainlineRunner() })({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-mainline-context'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/RegionSkeleton Hash不匹配|选择Hash不匹配/)
  }, 45_000)
})

describe('R-OPEN-WORLD3 · P6 SignificantThreads', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('把角色个人线与地区群像线编译成可等待、局部后果且不阻断主线的重要故事', async () => {
    const input = await significantThreadsFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.significant-threads-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.significant-threads.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.significant-threads-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.significantContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.significant-threads-input', status: 'included', delivery: 'full' }),
    ])
    const result = await executeSignificantThreads(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldSignificantThreadsV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact.coverage).toMatchObject({
      requiredThreadCount: 2,
      actualThreadCount: 2,
      ownerKinds: ['character', 'region'],
      minimumOwnerKindCount: 2,
    })
    expect(artifact.governance).toEqual({
      lifecycle: 'persistent-safe-wait',
      failure: 'cannot-permanently-fail',
      abandonable: false,
      expirable: false,
      pressureWhileAbsent: 'none',
      consequences: 'local-only',
      mainlineCompatibility: 'cannot-block-or-rewrite',
      criticalTrigger: 'never-location-only',
      criticalAssets: 'protected-by-downstream-requirements',
    })
    expect(artifact.threads[0]).toMatchObject({
      key: 'significant-thread.001',
      ownerKind: 'character',
      ownerKey: 'actor.significant.001',
      ownerBinding: { status: 'catalog-unbound', actorKey: null, factionKey: null, regionKey: null },
      mainlineCompatibility: {
        availableAfterStageKey: 'mainline.stage.001',
        lastSafeStartStageKey: null,
        requiredMainlineMutationKeys: [],
        mayChangeCoreGoal: false,
        mayBlockMainline: false,
        mayDetermineEndingAlone: false,
      },
    })
    expect(artifact.threads[1]).toMatchObject({
      key: 'significant-thread.002',
      ownerKind: 'region',
      ownerKey: 'region.002',
      ownerBinding: { status: 'region-bound', regionKey: 'region.002' },
    })
    expect(artifact.threads.every(thread => thread.conflictSystem.sides.length >= 2)).toBe(true)
    expect(artifact.stages).toHaveLength(6)
    expect(artifact.stages.every(stage => (
      stage.safeWaitBefore && stage.safeWaitAfter
      && stage.entryPolicy.arrivalAloneNeverStarts
      && !stage.failurePolicy.abandonable
      && !stage.failurePolicy.expirable
      && !stage.failurePolicy.ordinaryStateMayBlock
      && stage.localConsequencePlans.every(plan => plan.runtimeBinding.status === 'effect-unbound')
      && stage.contentBinding.status === 'content-unbound'
    ))).toBe(true)
    expect(artifact.downstreamBinding).toMatchObject({ status: 'requirements-unbound', runtimeReady: false })
    await expect(validateTextOpenWorldSignificantThreadsV1({ artifact, context: input.significantContext }))
      .resolves.toEqual(artifact)
  }, 60_000)

  it('拒绝owner种类不足和越界地点，不能把同类人物小传冒充完整重要故事生态', async () => {
    const input = await significantThreadsFixture()
    await expect(executeSignificantThreads(input, significantThreadsRunner({ insufficientOwnerCoverage: true })))
      .rejects.toThrow(/至少覆盖两种owner/)
    await expect(executeSignificantThreads(input, significantThreadsRunner({ invalidLocation: true })))
      .rejects.toThrow(/locationNumbers|地点/)
  }, 60_000)

  it('即使重算Hash也拒绝解除等待保护、写入运行Effect或改成可阻断主线', async () => {
    const input = await significantThreadsFixture()
    const artifact = (await executeSignificantThreads(input)).artifacts[0]!.payload as TextOpenWorldSignificantThreadsV1
    const tampered = structuredClone(artifact)
    tampered.governance.abandonable = true as false
    tampered.threads[0]!.mainlineCompatibility.mayBlockMainline = true as false
    tampered.stages[0]!.localConsequencePlans[0]!.runtimeBinding.effectKeys.push('effect.forged' as never)
    const { significantThreadsHash: _hash, ...body } = tampered
    tampered.significantThreadsHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldSignificantThreadsV1({ artifact: tampered, context: input.significantContext }))
      .rejects.toThrow(/主线兼容、局部后果、等待保护|被篡改/)

    const forgedContext = structuredClone(input.significantContext)
    forgedContext.mainlineThread.thread.coreGoal = '伪造的新核心目标'
    await expect(createTextOpenWorldSignificantThreadsExecutorV1({ runModel: significantThreadsRunner() })({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('forged-significant-context'),
      contextText: JSON.stringify(forgedContext),
      inputArtifacts: [],
      capabilityBindings: input.task.capabilityRequirementKeys.map(requirementKey => ({
        requirementKey, bindingHash: CAPABILITY_HASH, adapterId: 'configured-text.v1',
      })),
      authorResolution: null,
      signal: new AbortController().signal,
    })).rejects.toThrow(/MainlineThread Hash不匹配|选择Hash不匹配/)
  }, 60_000)
})

describe('R-OPEN-WORLD3 · P7 RegionNarrativePacks', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('为每个地区和地点建立差异化生活、NPC层级与保底任务/模板/事件供给', async () => {
    const input = await regionNarrativePacksFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.region-narrative-packs-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.region-narrative-packs.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.region-narrative-packs-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.regionPacksContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.region-narrative-packs-input', status: 'included', delivery: 'full' }),
    ])
    const result = await executeRegionNarrativePacks(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldRegionNarrativePacksV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact.coverage).toMatchObject({
      requiredRegionCount: 2,
      actualRegionCount: 2,
      ordinaryQuestSeedCount: 6,
      requiredOrdinaryQuestSeedCount: 6,
      taskTemplateSeedCount: 4,
      requiredTaskTemplateSeedCount: 4,
      randomEventSeedCount: 12,
      requiredRandomEventSeedCount: 12,
      importantCharacterRequirementCount: 2,
    })
    expect(artifact.coverage.coveredLocationKeys).toEqual(artifact.coverage.requiredLocationKeys)
    expect(artifact.governance).toEqual({
      everyLocationHasPlan: true,
      everyRegionDistinct: true,
      ordinaryWorldContinues: true,
      mainlineWaits: true,
      importantStoriesWaitAtSafePoints: true,
      regionalConsequencesCannotBlockMainline: true,
      npcRuntimeSplit: 'important-agent-ordinary-rules',
      contentSupply: 'build-seeds-before-runtime-deck',
    })
    expect(artifact.packs[0]!.characterRequirements).toEqual(expect.arrayContaining([
      expect.objectContaining({
        key: 'actor.significant.001',
        tier: 'important',
        runtimeMode: 'agent-maintained',
        protectionRequirement: 'protected-nonlethal',
        catalogBinding: { status: 'actor-unbound', actorKey: null },
      }),
      expect.objectContaining({
        tier: 'functional',
        runtimeMode: 'rule-driven',
        protectionRequirement: 'ordinary-lifecycle',
      }),
    ]))
    expect(artifact.packs.every(pack => (
      pack.locationPlans.length > 0
      && pack.locationPlans.every(plan => plan.catalogBindingStatus === 'unbound')
      && pack.tensions.every(tension => !tension.mainlineMayBlock)
      && pack.stateAxes.every(axis => !axis.mainlineMayBlock && axis.runtimeBinding.status === 'effect-unbound')
      && pack.ordinaryQuestSeeds.every(seed => seed.binding.status === 'quest-unbound')
      && pack.taskTemplateSeeds.every(seed => seed.binding.status === 'template-unbound')
      && pack.randomEventSeeds.every(seed => seed.binding.status === 'event-unbound')
    ))).toBe(true)
    expect(artifact.downstreamBinding).toMatchObject({ status: 'requirements-unbound', runtimeReady: false })
    await expect(validateTextOpenWorldRegionNarrativePacksV1({ artifact, context: input.regionPacksContext }))
      .resolves.toEqual(artifact)
  }, 75_000)

  it('拒绝地点漏覆盖、保底供给不足和重复地区体验', async () => {
    const input = await regionNarrativePacksFixture()
    await expect(executeRegionNarrativePacks(input, regionNarrativePacksRunner({ omitLocation: true })))
      .rejects.toThrow(/locations必须覆盖本地区全部地点/)
    await expect(executeRegionNarrativePacks(input, regionNarrativePacksRunner({ wrongSupply: true })))
      .rejects.toThrow(/普通任务种子总数/)
    await expect(executeRegionNarrativePacks(input, regionNarrativePacksRunner({ duplicateDistinctiveness: true })))
      .rejects.toThrow(/不同的体验辨识度/)
  }, 75_000)

  it('拒绝遗漏重要故事owner承接，也拒绝重算Hash后解除主线保护或私自绑定Quest', async () => {
    const input = await regionNarrativePacksFixture()
    await expect(executeRegionNarrativePacks(input, regionNarrativePacksRunner({ missingOwner: true })))
      .rejects.toThrow(/owner必须由唯一地区目录需求兑现/)
    const artifact = (await executeRegionNarrativePacks(input)).artifacts[0]!.payload as TextOpenWorldRegionNarrativePacksV1
    const tampered = structuredClone(artifact)
    tampered.governance.regionalConsequencesCannotBlockMainline = false as true
    tampered.packs[0]!.tensions[0]!.mainlineMayBlock = true as false
    // @ts-expect-error Populate an unbound regional quest slot; the rehashed artifact must reject.
    tampered.packs[0]!.ordinaryQuestSeeds[0]!.binding.questKey = 'quest.forged'
    const { regionNarrativePacksHash: _hash, ...body } = tampered
    tampered.regionNarrativePacksHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldRegionNarrativePacksV1({ artifact: tampered, context: input.regionPacksContext }))
      .rejects.toThrow(/主线保护、稳定键或未绑定槽被篡改/)
  }, 75_000)
})

describe('R-OPEN-WORLD3 · P8 QuestSkeletons / ContentRequirementManifest', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('逐项编译主线、重要故事、普通种子与地区模板，并把正式目录需求交给后序任务', async () => {
    const input = await questSkeletonsFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.quest-skeletons-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.quest-skeletons.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.quest-skeletons-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.questContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.quest-skeletons-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.questContext.questSources).toHaveLength(23)

    const result = await executeQuestSkeletons(input)
    const questSkeletons = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.quest-skeletons')!
      .payload as TextOpenWorldQuestSkeletonsV1
    const manifest = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.content-requirement-manifest')!
      .payload as TextOpenWorldContentRequirementManifestV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(questSkeletons.coverage).toMatchObject({
      totalQuestCount: 23,
      protectedQuestCount: 13,
      ordinaryQuestCount: 6,
      templateQuestCount: 4,
      uncoveredSourceKeys: [],
    })
    expect(questSkeletons.quests).toHaveLength(23)
    expect(questSkeletons.stages).toHaveLength(23)
    expect(questSkeletons.objectives).toHaveLength(23)
    expect(questSkeletons.quests.filter(quest => quest.type === 'mainline' || quest.type === 'significant')
      .every(quest => quest.lifecyclePlan.lifecyclePolicy === 'protected-wait'
        && !quest.lifecyclePlan.abandonable
        && !quest.lifecyclePlan.mayFailPermanently
        && quest.lifecyclePlan.timePolicy === 'waits')).toBe(true)
    expect(questSkeletons.quests.filter(quest => quest.type === 'template')
      .every(quest => quest.lifecyclePlan.instantiationPolicy === 'director'
        && quest.lifecyclePlan.repeatable
        && quest.lifecyclePlan.timePolicy === 'timed')).toBe(true)
    expect(questSkeletons.quests.every(quest => quest.entryPlan.arrivalAloneNeverStarts
      && quest.runtimeBinding.status === 'runtime-unbound')).toBe(true)
    expect(questSkeletons.stages.every(stage => stage.runtimeBinding.status === 'runtime-unbound')).toBe(true)
    expect(questSkeletons.objectives.every(objective => objective.runtimeBinding.status === 'runtime-unbound')).toBe(true)

    const requirementKeys = new Set(manifest.requirements.map(requirement => requirement.key))
    expect(questSkeletons.objectives.every(objective => objective.requirementKeys.length > 0
      && objective.requirementKeys.every(key => requirementKeys.has(key)))).toBe(true)
    expect(manifest.coverage.questObjectiveKeys).toEqual(expect.arrayContaining(manifest.coverage.coveredQuestObjectiveKeys))
    expect(new Set(manifest.coverage.coveredQuestObjectiveKeys)).toEqual(new Set(manifest.coverage.questObjectiveKeys))
    expect(manifest.coverage.coveredRegionCharacterRequirementKeys)
      .toEqual(manifest.coverage.regionCharacterRequirementKeys)
    expect(manifest.coverage.coveredRegionFactionRequirementKeys)
      .toEqual(manifest.coverage.regionFactionRequirementKeys)
    expect(manifest.coverage.coveredLocationPlanKeys).toEqual(manifest.coverage.locationPlanKeys)
    expect(manifest.requirements).toEqual(expect.arrayContaining([
      expect.objectContaining({
        kind: 'actor', sourceReservationKey: 'actor.significant.001',
        ownerTaskKey: 'p8.catalog.npc-runtime', binding: { status: 'catalog-unbound', definitionKeys: [] },
      }),
    ]))
    expect(manifest.coverage.unresolvedRequirementKeys).toHaveLength(manifest.requirements.length)
    expect(manifest.requirements.every(requirement => requirement.binding.status === 'catalog-unbound')).toBe(true)
    await expect(validateTextOpenWorldQuestSkeletonArtifactsV1({
      artifacts: { questSkeletons, contentRequirementManifest: manifest },
      context: input.questContext,
    })).resolves.toEqual({ questSkeletons, contentRequirementManifest: manifest })
  }, 90_000)

  it('拒绝任务来源漏编译、受保护任务弱化以及无法执行的战斗目标', async () => {
    const input = await questSkeletonsFixture()
    await expect(executeQuestSkeletons(input, questSkeletonsRunner({ omitSource: true })))
      .rejects.toThrow(/quests必须与23个上游来源一一对应/)
    await expect(executeQuestSkeletons(input, questSkeletonsRunner({ weakProtected: true })))
      .rejects.toThrow(/主线任务必须提出至少一项protected内容需求/)
    await expect(executeQuestSkeletons(input, questSkeletonsRunner({ invalidCombat: true })))
      .rejects.toThrow(/战斗Objective必须提出enemy或encounter需求/)
  }, 90_000)

  it('拒绝同名内容需求冲突、模型越权绑定目录，以及重算Hash后的生命周期篡改', async () => {
    const input = await questSkeletonsFixture()
    await expect(executeQuestSkeletons(input, questSkeletonsRunner({ conflictingRequirement: true })))
      .rejects.toThrow(/同名内容需求定义冲突/)
    await expect(executeQuestSkeletons(input, questSkeletonsRunner({ prematureField: true })))
      .rejects.toThrow(/字段不精确/)

    const result = await executeQuestSkeletons(input)
    const questSkeletons = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.quest-skeletons')!
      .payload as TextOpenWorldQuestSkeletonsV1)
    const manifest = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.content-requirement-manifest')!
      .payload as TextOpenWorldContentRequirementManifestV1)
    questSkeletons.quests[0]!.lifecyclePlan.abandonable = true as false
    const { questSkeletonsHash: _questHash, ...questBody } = questSkeletons
    questSkeletons.questSkeletonsHash = await hashProductProductionValueV2(questBody)
    manifest.questSkeletonsHash = questSkeletons.questSkeletonsHash
    manifest.basisHash = await hashProductProductionValueV2({
      questSkeletonsHash: questSkeletons.questSkeletonsHash,
      regionNarrativePacksHash: manifest.regionNarrativePacksHash,
      requirementKeys: manifest.requirements.map(requirement => requirement.key),
    })
    const { contentRequirementManifestHash: _manifestHash, ...manifestBody } = manifest
    manifest.contentRequirementManifestHash = await hashProductProductionValueV2(manifestBody)
    await expect(validateTextOpenWorldQuestSkeletonArtifactsV1({
      artifacts: { questSkeletons, contentRequirementManifest: manifest },
      context: input.questContext,
    })).rejects.toThrow(/任务来源覆盖、生命周期、需求清单、稳定键或未绑定运行槽被篡改/)
  }, 90_000)
})

describe('R-OPEN-WORLD3 · P8 ProgressionCatalogs', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('兑现主角预留与任务技能需求，并形成可供G2装配的20级确定性成长目录候选', async () => {
    const input = await progressionCatalogsFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.progression-catalogs-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.progression-catalogs.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.progression-catalogs-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.progressionContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.progression-catalogs-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.progressionContext.combatMechanicsContract).toBe('governed-v17')
    expect(input.progressionContext.version).toBe(2)
    expect(input.progressionContext.skillDemands).toHaveLength(9)

    const result = await executeProgressionCatalogs(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldProgressionCatalogsV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact.levels).toHaveLength(20)
    expect(artifact.levels.map(level => level.cumulativeExperience)).toEqual(
      Array.from({ length: 20 }, (_, index) => index * index * 100),
    )
    expect(artifact.levels[0]).toMatchObject({
      level: 1,
      attributeGrowth: { power: 0, vitality: 0, agility: 0 },
      unlockedSkillKeys: ['skill.player.basic-attack', 'skill.player.signature'],
    })
    expect(artifact.levels[1]!.unlockedSkillKeys).toEqual(['skill.level.002'])
    expect(artifact.coverage).toMatchObject({
      requiredPlayerSkillKeys: ['skill.player.basic-attack', 'skill.player.signature'],
      coveredPlayerSkillKeys: ['skill.player.basic-attack', 'skill.player.signature'],
      fullLevelCount: 20,
      uncoveredDemandKeys: [],
    })
    expect(artifact.coverage.requiredSkillRequirementKeys).toHaveLength(1)
    expect(artifact.coverage.coveredSkillRequirementKeys).toEqual(artifact.coverage.requiredSkillRequirementKeys)
    expect(artifact.coverage.acceptanceRangeUnlockSkillKeys).toEqual([
      'skill.player.basic-attack', 'skill.player.signature', 'skill.level.002', 'skill.level.004',
    ])
    expect(artifact.skills).toHaveLength(9)
    expect(artifact.skills.find(skill => skill.demandKind === 'quest-requirement')).toMatchObject({
      unlockPlan: { kind: 'quest-requirement', level: null },
      runtimeBinding: { status: 'runtime-unbound', unlockQuestKey: null, actionKey: null },
    })
    expect(artifact.skills.every(skill => skill.runtimeBinding.status === 'runtime-unbound')).toBe(true)
    expect(artifact.governance).toMatchObject({
      professionSystem: 'none', attributeGrowthOwner: 'deterministic-compiler',
      experienceCurveOwner: 'deterministic-compiler', allRuntimeBindingsUnbound: true,
      structuredCombatSemanticsReady: true, progressionModuleReady: false,
    })
    await expect(validateTextOpenWorldProgressionCatalogsV1({ artifact, context: input.progressionContext }))
      .resolves.toEqual(artifact)
  }, 120_000)

  it('旧P8 durable Context缺少结构化战斗门时仍按原合同重验', async () => {
    const input = await progressionCatalogsFixture()
    const legacyContext = structuredClone(input.progressionContext)
    legacyContext.version = 1
    delete legacyContext.combatMechanicsContract
    const { contextSelectionHash: _contextSelectionHash, ...legacyBody } = legacyContext
    legacyContext.contextSelectionHash = await hashProductProductionValueV2(legacyBody)
    const result = await executeProgressionCatalogs({
      ...input,
      progressionContext: legacyContext,
      progressionContextText: JSON.stringify(legacyContext),
    })
    const artifact = result.artifacts[0]!.payload as TextOpenWorldProgressionCatalogsV1
    expect(artifact.governance.structuredCombatSemanticsReady).toBeUndefined()
    await expect(validateTextOpenWorldProgressionCatalogsV1({ artifact, context: legacyContext }))
      .resolves.toEqual(artifact)
  }, 120_000)

  it.each(['guard', 'tempo'] as const)('v2投影修复%s主角状态技能且保留v1冻结证据', async purpose => {
    const input = await progressionCatalogsFixture()
    const player = structuredClone(input.progressionContext.playerBuild)
    const signature = player.catalogRequirements.skills.find(skill => skill.role === 'signature')!
    signature.combatPurpose = purpose
    signature.kind = 'status'
    signature.target = 'self'
    const originalScaling = signature.scalingAttribute
    const { playerBuildHash: _playerHash, ...playerBody } = player
    player.playerBuildHash = await hashProductProductionValueV2(playerBody)
    const playerRow = await db.productBuildArtifacts.where('buildId').equals(input.build.id!)
      .filter(row => row.artifactKey === 'text-open-world.player-build').first()
    await db.productBuildArtifacts.update(playerRow!.id!, {
      payloadJson: canonicalProductProductionJsonV2(player),
      contentHash: await hashProductProductionValueV2(player),
    })
    const assembled = await assembleContext({
      projectId: input.scope.projectId, scope: input.scope,
      sourceKeys: ['text-open-world.progression-catalogs-input'],
      productProductionId: input.production.id!, productBuildId: input.build.id!,
      inputBudgetMaxTokens: input.task.budgetReservation.inputTokens,
    })
    const context = JSON.parse(assembled.text) as TextOpenWorldProgressionCatalogsInputContextV1
    expect(context.version).toBe(2)
    expect(context.playerBuild).toEqual(player)
    expect(context.skillDemands[1]!.fixedMechanics).toMatchObject({ kind: 'status', target: 'self', scalingAttribute: null })
    const adapted = { ...input, progressionContext: context, progressionContextText: assembled.text }
    const result = await executeProgressionCatalogs(adapted)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldProgressionCatalogsV1
    expect(artifact.skills.find(skill => skill.key === 'skill.player.signature'))
      .toMatchObject({ kind: 'status', scalingAttribute: null })
    await expect(validateTextOpenWorldProgressionCatalogsV1({ artifact, context })).resolves.toEqual(artifact)

    const runner = progressionCatalogsRunner()
    await expect(executeProgressionCatalogs(adapted, async request => {
      const response = await runner(request)
      const draft = JSON.parse(response.output)
      draft.skills[1].scalingAttribute = originalScaling
      return { ...response, output: JSON.stringify(draft) }
    })).rejects.toThrow(/数值技能必须且只能声明scalingAttribute/)

    const legacy = structuredClone(context)
    legacy.version = 1
    delete legacy.combatMechanicsContract
    legacy.skillDemands[1]!.fixedMechanics!.scalingAttribute = originalScaling
    const { contextSelectionHash: _legacyHash, ...legacyBody } = legacy
    legacy.contextSelectionHash = await hashProductProductionValueV2(legacyBody)
    const legacyResult = await executeProgressionCatalogs({ ...input, progressionContextText: canonicalProductProductionJsonV2(legacy) })
    const legacyArtifact = legacyResult.artifacts[0]!.payload as TextOpenWorldProgressionCatalogsV1
    expect(legacyArtifact.skills.find(skill => skill.key === 'skill.player.signature')!.scalingAttribute).toBe(originalScaling)
    await expect(validateTextOpenWorldProgressionCatalogsV1({ artifact: legacyArtifact, context: legacy })).resolves.toEqual(legacyArtifact)

    const forged = structuredClone(context)
    delete forged.combatMechanicsContract
    const { contextSelectionHash: _forgedHash, ...forgedBody } = forged
    forged.contextSelectionHash = await hashProductProductionValueV2(forgedBody)
    await expect(executeProgressionCatalogs({ ...input, progressionContextText: canonicalProductProductionJsonV2(forged) }))
      .rejects.toThrow(/v2成长目录必须使用结构化战斗语义合同/)
  }, 120_000)

  it('拒绝技能需求漏项、篡改主角初始能力和不完整的主动攻击公式', async () => {
    const input = await progressionCatalogsFixture()
    await expect(executeProgressionCatalogs(input, progressionCatalogsRunner({ omitDemand: true })))
      .rejects.toThrow(/skills必须与9项skillDemands一一对应/)
    await expect(executeProgressionCatalogs(input, progressionCatalogsRunner({ rewriteInitial: true })))
      .rejects.toThrow(/PlayerBuild技能标题不可改写/)
    await expect(executeProgressionCatalogs(input, progressionCatalogsRunner({ missingCombatFormula: true })))
      .rejects.toThrow(/主动攻击技能必须且只能声明完整战斗公式/)
  }, 120_000)

  it('拒绝非法被动技能，也拒绝重算Hash后改写经验曲线或注入运行绑定', async () => {
    const input = await progressionCatalogsFixture()
    await expect(executeProgressionCatalogs(input, progressionCatalogsRunner({ invalidPassive: true })))
      .rejects.toThrow(/被动技能必须以自身为目标且无主动消耗/)

    const artifact = structuredClone((await executeProgressionCatalogs(input)).artifacts[0]!.payload as TextOpenWorldProgressionCatalogsV1)
    artifact.levels[1]!.cumulativeExperience = 101
    // @ts-expect-error Populate an unbound skill action slot; the rehashed artifact must reject.
    artifact.skills[0]!.runtimeBinding.actionKey = 'action.forged'
    const { progressionCatalogsHash: _hash, ...body } = artifact
    artifact.progressionCatalogsHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldProgressionCatalogsV1({ artifact, context: input.progressionContext }))
      .rejects.toThrow(/成长曲线、需求覆盖、技能稳定键或未绑定运行槽被篡改/)
  }, 120_000)
})

describe('R-OPEN-WORLD3 · P8 EnemyEncounterCatalog', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('跨地区任务可选择第二地区的真实地点，旧v1冻结请求仍按原候选与归属验证', async () => {
    const input = await encounterCatalogFixture()
    const context = input.encounterContext
    expect(context.version).toBe(2)
    const demand = context.encounterDemands.find(candidate => candidate.questObjectiveKeys
      .some(key => key.startsWith('quest.mainline.005.')))!
    expect(demand.candidateLocationKeys).toEqual(['location.005', 'location.009'])
    const runner = encounterCatalogRunner()
    const result = await executeEncounterCatalog(input, async request => {
      expect(request.system).toContain('不是全地图地点编号')
      expect(request.system).toContain('"locationNumber":2,"locationKey":"location.009","regionKey":"region.002"')
      const response = await runner(request)
      const draft = JSON.parse(response.output)
      draft.encounters[demand.demandNumber - 1].locationNumber = 2
      return { ...response, output: JSON.stringify(draft) }
    })
    const artifact = result.artifacts[0]!.payload as TextOpenWorldEnemyEncounterCatalogV1
    expect(artifact.enemies[demand.demandNumber - 1]).toMatchObject({ regionKey: 'region.002', homeLocationKey: 'location.009' })
    expect(artifact.encounters[demand.demandNumber - 1]).toMatchObject({ regionKey: 'region.002', locationKey: 'location.009' })
    await expect(validateTextOpenWorldEnemyEncounterCatalogV1({ artifact, context })).resolves.toEqual(artifact)
    const forged = structuredClone(artifact)
    forged.enemies[demand.demandNumber - 1]!.regionKey = 'region.001'
    forged.encounters[demand.demandNumber - 1]!.regionKey = 'region.001'
    const { enemyEncounterCatalogHash: _hash, ...forgedBody } = forged
    forged.enemyEncounterCatalogHash = await hashProductProductionValueV2(forgedBody)
    await expect(validateTextOpenWorldEnemyEncounterCatalogV1({ artifact: forged, context })).rejects.toThrow(/被篡改/)

    const legacy = structuredClone(context)
    legacy.version = 1
    legacy.encounterDemands.forEach(candidate => {
      candidate.candidateLocationKeys = candidate.candidateLocationKeys.filter(locationKey => legacy.regionNarrativePacks.packs
        .find(pack => pack.regionKey === candidate.regionKey)!.locationPlans.some(plan => plan.locationKey === locationKey))
    })
    const { contextSelectionHash: _contextHash, ...legacyBody } = legacy
    legacy.contextSelectionHash = await hashProductProductionValueV2(legacyBody)
    const legacyArtifact = (await executeEncounterCatalog({ ...input, encounterContextText: canonicalProductProductionJsonV2(legacy) }))
      .artifacts[0]!.payload as TextOpenWorldEnemyEncounterCatalogV1
    expect(legacyArtifact.encounters[demand.demandNumber - 1]).toMatchObject({ regionKey: 'region.001', locationKey: 'location.005' })
    await expect(validateTextOpenWorldEnemyEncounterCatalogV1({ artifact: legacyArtifact, context: legacy })).resolves.toEqual(legacyArtifact)
  }, 150_000)

  it.each([true, false])('保留探索和交互的遭遇需求，战斗覆盖只统计真实战斗目标（仍有战斗=%s）', async keepCombat => {
    const baseRunner = questSkeletonsRunner()
    const runQuestModel: TextOpenWorldQuestSkeletonsModelRunnerV1 = async request => {
      const result = await baseRunner(request)
      const draft = JSON.parse(result.output) as {
        quests: Array<{ stages: Array<{ objectives: Array<{ playerIntent: string }> }> }>
      }
      const combatObjectives = draft.quests.flatMap(quest => quest.stages.flatMap(stage => stage.objectives))
        .filter(objective => objective.playerIntent === 'combat')
      expect(combatObjectives.length).toBeGreaterThanOrEqual(3)
      combatObjectives.slice(keepCombat ? 1 : 0).forEach((objective, index) => {
        objective.playerIntent = index % 2 === 0 ? 'explore' : 'interact'
      })
      return { ...result, output: JSON.stringify(draft) }
    }
    const input = await encounterCatalogFixture(runQuestModel)
    const objectives = input.encounterContext.questSkeletons.objectives
    const combatKeys = objectives.filter(objective => objective.playerIntent === 'combat').map(objective => objective.key)
    const nonCombatKeys = objectives.filter(objective => objective.playerIntent !== 'combat').map(objective => objective.key)
    expect(combatKeys).toHaveLength(keepCombat ? 1 : 0)

    const result = await executeEncounterCatalog(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldEnemyEncounterCatalogV1
    expect(artifact.coverage.combatObjectiveKeys).toEqual(combatKeys)
    expect(new Set(artifact.coverage.coveredCombatObjectiveKeys)).toEqual(new Set(combatKeys))
    expect(artifact.encounters.flatMap(encounter => encounter.questObjectiveKeys)
      .filter(key => nonCombatKeys.includes(key))).toHaveLength(keepCombat ? 2 : 3)
    expect(artifact.coverage.coveredEnemyRequirementKeys).toEqual(artifact.coverage.requiredEnemyRequirementKeys)
    expect(artifact.coverage.coveredEncounterRequirementKeys).toEqual(artifact.coverage.requiredEncounterRequirementKeys)
    await expect(validateTextOpenWorldEnemyEncounterCatalogV1({ artifact, context: input.encounterContext }))
      .resolves.toEqual(artifact)

    const forged = structuredClone(artifact)
    const nonCombatConsumer = artifact.encounters.flatMap(encounter => encounter.questObjectiveKeys)
      .find(key => nonCombatKeys.includes(key))!
    forged.coverage.coveredCombatObjectiveKeys = keepCombat ? [] : [nonCombatConsumer]
    const { enemyEncounterCatalogHash: _hash, ...body } = forged
    forged.enemyEncounterCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldEnemyEncounterCatalogV1({ artifact: forged, context: input.encounterContext }))
      .rejects.toThrow(/遭遇需求覆盖、敌人数值、稳定键、奖励预留或运行绑定被篡改/)
  }, 150_000)

  it('把战斗Objective与地区保底供给编译为有确定性数值的敌人和遭遇目录候选', async () => {
    const input = await encounterCatalogFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.encounter-catalog-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.encounter-catalog.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.encounter-catalog-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.encounterContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.encounter-catalog-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.encounterContext.encounterDemands).toHaveLength(5)

    const result = await executeEncounterCatalog(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldEnemyEncounterCatalogV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact.enemies).toHaveLength(5)
    expect(artifact.encounters).toHaveLength(5)
    expect(artifact.strategyProfiles).toHaveLength(5)
    expect(artifact.coverage.requiredEnemyRequirementKeys).toHaveLength(1)
    expect(artifact.coverage.coveredEnemyRequirementKeys).toEqual(artifact.coverage.requiredEnemyRequirementKeys)
    expect(artifact.coverage.requiredEncounterRequirementKeys).toHaveLength(2)
    expect(artifact.coverage.coveredEncounterRequirementKeys).toEqual(artifact.coverage.requiredEncounterRequirementKeys)
    expect(new Set(artifact.coverage.coveredCombatObjectiveKeys)).toEqual(new Set(artifact.coverage.combatObjectiveKeys))
    expect(new Set(artifact.coverage.coveredRegionKeys)).toEqual(new Set(artifact.coverage.requiredRegionKeys))
    expect(artifact.playerSkillResolutions.map(item => item.skillKey)).toEqual(expect.arrayContaining([
      'skill.player.basic-attack', 'skill.player.signature',
    ]))
    expect(artifact.enemies.every(enemy => enemy.runtimeBinding.status === 'runtime-partial'
      && enemy.runtimeBinding.dropTableKey === null
      && enemy.skillKeys.length === 1)).toBe(true)
    expect(artifact.encounters.every(encounter => encounter.runtimeBinding.status === 'runtime-unbound'
      && encounter.runtimeBinding.rewardContractKey === null
      && encounter.escapePolicy.allowed
      && encounter.defeatPolicy.kind === 'retry-or-respawn')).toBe(true)
    expect(artifact.governance).toMatchObject({
      statOwner: 'deterministic-compiler', standardDifficultyOnly: true,
      friendlyNpcCombatants: false, elementsDisabled: true,
      everyCombatObjectiveCovered: true, rewardsAndDropsDeferred: true,
      encounterModuleReady: false,
    })
    await expect(validateTextOpenWorldEnemyEncounterCatalogV1({ artifact, context: input.encounterContext }))
      .resolves.toEqual(artifact)

    const grouped = (await executeEncounterCatalog(
      input,
      encounterCatalogRunner({ sharedFamilyMarkers: true }),
    )).artifacts[0]!.payload as TextOpenWorldEnemyEncounterCatalogV1
    expect(grouped.enemies[0]!.familyKey).toBe(grouped.enemies[1]!.familyKey)
    expect(grouped.enemies[2]!.familyKey).not.toBe(grouped.enemies[0]!.familyKey)
  }, 150_000)

  it('拒绝遭遇需求漏项、越界地点和同质化敌人标题', async () => {
    const input = await encounterCatalogFixture()
    await expect(executeEncounterCatalog(input, encounterCatalogRunner({ omitDemand: true })))
      .rejects.toThrow(/encounters必须与5项需求一一对应/)
    await expect(executeEncounterCatalog(input, encounterCatalogRunner({ invalidLocation: true })))
      .rejects.toThrow(/locationNumber必须是/)
    await expect(executeEncounterCatalog(input, encounterCatalogRunner({ duplicateEnemyTitle: true })))
      .rejects.toThrow(/敌人标题不得重复/)
    await expect(executeEncounterCatalog(input, encounterCatalogRunner({ duplicateFamilyMarkers: true })))
      .rejects.toThrow(/敌人只能声明一个家族标记/)
  }, 150_000)

  it('拒绝重算Hash后修改敌人数值、奖励预留或战斗保护策略', async () => {
    const input = await encounterCatalogFixture()
    const artifact = structuredClone((await executeEncounterCatalog(input)).artifacts[0]!.payload as TextOpenWorldEnemyEncounterCatalogV1)
    artifact.enemies[0]!.attack += 999
    // @ts-expect-error Populate an unbound encounter reward slot; the rehashed artifact must reject.
    artifact.encounters[0]!.runtimeBinding.rewardContractKey = 'reward.forged'
    artifact.encounters[0]!.defeatPolicy.kind = 'none' as 'retry-or-respawn'
    const { enemyEncounterCatalogHash: _hash, ...body } = artifact
    artifact.enemyEncounterCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldEnemyEncounterCatalogV1({ artifact, context: input.encounterContext }))
      .rejects.toThrow(/遭遇需求覆盖、敌人数值、稳定键、奖励预留或运行绑定被篡改|Enemy数值不属于确定性archetype/)
  }, 150_000)
})

describe('R-OPEN-WORLD3 · P8 ItemRewardCatalog', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('紧凑输入与已冻结展开输入编译出相同物品来源，旧候选可原样重放', async () => {
    const input = await itemRewardCatalogFixture()
    const compact = input.itemRewardContext
    expect(compact.itemSourceChoices).toMatchObject({ format: 'item-source-choice-table-v1' })
    const expanded = structuredClone(compact)
    expanded.itemSourceChoices = unpackTextOpenWorldItemSourceChoicesV1(expanded.itemSourceChoices)
    expanded.rewardDemands = unpackTextOpenWorldRewardDemandsV1(expanded.rewardDemands)
    const { contextSelectionHash: _hash, ...body } = expanded
    expanded.contextSelectionHash = await hashProductProductionValueV2(body)
    const expandedText = canonicalProductProductionJsonV2(expanded)
    expect(estimateTokens(input.itemRewardContextText)).toBeLessThan(estimateTokens(expandedText))
    const oldInput = { ...input, itemRewardContext: expanded, itemRewardContextText: expandedText }
    const old = (await executeItemRewardCatalog(oldInput)).artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    const current = (await executeItemRewardCatalog(input)).artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    for (const key of ['items', 'rewardContracts', 'dropTables', 'itemSourcePlans', 'coverage', 'governance'] as const) {
      expect(current[key]).toEqual(old[key])
    }
    const draft = await projectTextOpenWorldItemRewardCatalogAuthorEditableDraftV1({ artifact: old, context: expanded })
    await expect(rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1({ baseArtifact: old, context: expanded, draft })).resolves.toEqual(old)
    expect(canonicalProductProductionJsonV2(expanded)).toBe(expandedText)
    const badTable = structuredClone(compact)
    if (Array.isArray(badTable.itemSourceChoices)) throw new Error('expected compact table')
    badTable.itemSourceChoices!.rows[0]![4] = 999
    const { contextSelectionHash: _badHash, ...badBody } = badTable
    badTable.contextSelectionHash = await hashProductProductionValueV2(badBody)
    await expect(validateTextOpenWorldItemRewardCatalogV1({ artifact: current, context: badTable })).rejects.toThrow(/来源候选不是上游确定性投影/)
  }, 180_000)

  it('登记输入在调用前把提示词与消息封装计入原任务预算', async () => {
    const input = await itemRewardCatalogFixture()
    const selectors = { projectId: input.scope.projectId, scope: input.scope,
      productProductionId: input.production.id!, productBuildId: input.build.id! }
    await expect(readTextOpenWorldItemRewardCatalogInputContextV1({ ...selectors,
      inputBudgetTokens: estimateTokens(input.itemRewardContextText),
    })).resolves.toBeDefined()
    await expect(readTextOpenWorldItemRewardCatalogInputContextV1({ ...selectors,
      inputBudgetTokens: input.task.budgetReservation.inputTokens,
    })).resolves.toBe(input.itemRewardContextText)
  }, 180_000)

  it('旧冻结Context与候选原样重放；新旧草稿不能互换或移除来源合同降级', async () => {
    const input = await itemRewardCatalogFixture()
    const legacy = structuredClone(input.itemRewardContext)
    delete legacy.itemDispositionContract
    delete legacy.ordinaryDeliveryCandidates
    delete legacy.itemSourceContract
    delete legacy.itemSourceChoices
    legacy.rewardDemands = unpackTextOpenWorldRewardDemandsV1(legacy.rewardDemands)
    for (const reward of legacy.rewardDemands.filter(reward => reward.sourceKind === 'quest')) {
      const objectiveKeys = legacy.questSkeletons.objectives.filter(objective => objective.questKey === reward.sourceSemanticKey).map(objective => objective.key)
      reward.mandatoryItemDemandNumbers = legacy.contentRequirementManifest.requirements
        .filter(requirement => requirement.consumerRefs.some(ref => ref.kind === 'quest-objective' && objectiveKeys.includes(ref.consumerKey)))
        .flatMap(requirement => legacy.itemDemands.filter(item => item.requirementKey === requirement.key).map(item => item.demandNumber))
    }
    const { contextSelectionHash: _oldHash, ...legacyBody } = legacy
    legacy.contextSelectionHash = await hashProductProductionValueV2(legacyBody)
    const legacyInput = { ...input, itemRewardContext: legacy, itemRewardContextText: canonicalProductProductionJsonV2(legacy) }
    const old = (await executeItemRewardCatalog(legacyInput)).artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    expect(old.itemSourceContract).toBeUndefined()
    const original = canonicalProductProductionJsonV2(old)
    const draft = await projectTextOpenWorldItemRewardCatalogAuthorEditableDraftV1({ artifact: old, context: legacy })
    await expect(rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1({ baseArtifact: old, context: legacy, draft })).resolves.toEqual(old)
    expect(canonicalProductProductionJsonV2(old)).toBe(original)
    const downgrade: TextOpenWorldItemRewardCatalogModelRunnerV1 = async request => itemRewardCatalogRunner()({ ...request, contextText: legacyInput.itemRewardContextText })
    await expect(executeItemRewardCatalog(input, downgrade)).rejects.toThrow(/schema\/version/)
    const upgrade: TextOpenWorldItemRewardCatalogModelRunnerV1 = async request => itemRewardCatalogRunner()({ ...request, contextText: input.itemRewardContextText })
    await expect(executeItemRewardCatalog(legacyInput, upgrade)).rejects.toThrow(/schema\/version/)
    const partial = structuredClone(input.itemRewardContext)
    delete partial.itemSourceContract
    const { contextSelectionHash: _partialHash, ...partialBody } = partial
    partial.contextSelectionHash = await hashProductProductionValueV2(partialBody)
    await expect(executeItemRewardCatalog({ ...input, itemRewardContextText: canonicalProductProductionJsonV2(partial) })).rejects.toThrow(/来源合同/)
  }, 180_000)

  it('重新计算Hash也不能伪造来源候选或移除已冻结物品来源', async () => {
    const input = await itemRewardCatalogFixture()
    const artifact = (await executeItemRewardCatalog(input)).artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    const forgedContext = structuredClone(input.itemRewardContext)
    forgedContext.itemSourceChoices = unpackTextOpenWorldItemSourceChoicesV1(forgedContext.itemSourceChoices)
    forgedContext.itemSourceChoices[0]!.eligibleItemDemandNumbers.push(999)
    const { contextSelectionHash: _contextHash, ...contextBody } = forgedContext
    forgedContext.contextSelectionHash = await hashProductProductionValueV2(contextBody)
    await expect(validateTextOpenWorldItemRewardCatalogV1({ artifact, context: forgedContext })).rejects.toThrow(/来源候选不是上游确定性投影/)
    const forged = structuredClone(artifact)
    forged.itemSourcePlans![2]!.sources = []
    const { itemRewardCatalogHash: _hash, ...body } = forged
    forged.itemRewardCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldItemRewardCatalogV1({ artifact: forged, context: input.itemRewardContext })).rejects.toThrow(/缺来源|精确覆盖/)
  }, 180_000)

  it('普通交付物由正式目录编译为可丢弃不可售，旧v2重放与来源篡改保持边界', async () => {
    const input = await itemRewardCatalogFixture()
    const context = structuredClone(input.itemRewardContext)
    const manifest = context.contentRequirementManifest
    const requirement = manifest.requirements.find(row => row.kind === 'item' && row.criticality === 'ordinary'
      && row.consumerRefs.length === 1 && context.questSkeletons.objectives.some(objective => objective.key === row.consumerRefs[0]!.consumerKey
        && context.questSkeletons.quests.find(quest => quest.key === objective.questKey)?.type === 'ordinary'))!
    expect(requirement).toBeDefined()
    const pickup = context.questSkeletons.objectives.find(row => row.key === requirement.consumerRefs[0]!.consumerKey)!
    const delivery = { ...structuredClone(pickup), key: 'objective.ordinary.delivery', order: pickup.order + 1,
      playerIntent: 'interact' as const, title: '交付普通包件', requirementKeys: [requirement.key] }
    context.questSkeletons.objectives.push(delivery)
    context.questSkeletons.stages.find(row => row.key === delivery.stageKey)!.objectiveKeys.push(delivery.key)
    requirement.consumerRefs.push({ kind: 'quest-objective', consumerKey: delivery.key })
    await rehashOwnArtifactV1(context.questSkeletons, 'questSkeletonsHash')
    for (const artifact of [manifest, context.progressionCatalogs, context.enemyEncounterCatalog]) artifact.questSkeletonsHash = context.questSkeletons.questSkeletonsHash
    await rehashOwnArtifactV1(manifest, 'contentRequirementManifestHash')
    context.progressionCatalogs.contentRequirementManifestHash = manifest.contentRequirementManifestHash
    await rehashOwnArtifactV1(context.progressionCatalogs, 'progressionCatalogsHash')
    context.enemyEncounterCatalog.progressionCatalogsHash = context.progressionCatalogs.progressionCatalogsHash
    context.enemyEncounterCatalog.contentRequirementManifestHash = manifest.contentRequirementManifestHash
    await rehashOwnArtifactV1(context.enemyEncounterCatalog, 'enemyEncounterCatalogHash')
    for (const [key, payload] of [
      ['text-open-world.quest-skeletons', context.questSkeletons], ['text-open-world.content-requirement-manifest', manifest],
      ['text-open-world.progression-catalogs', context.progressionCatalogs], ['text-open-world.enemy-encounter-catalog', context.enemyEncounterCatalog],
    ] as const) {
      const row = await db.productBuildArtifacts.where('buildId').equals(input.build.id!).filter(row => row.artifactKey === key && row.status === 'accepted').first()
      await db.productBuildArtifacts.update(row!.id!, { payloadJson: canonicalProductProductionJsonV2(payload), contentHash: await hashProductProductionValueV2(payload) })
    }
    input.itemRewardContextText = await readTextOpenWorldItemRewardCatalogInputContextV1({ scope: input.scope,
      projectId: input.scope.projectId, productProductionId: input.production.id!, productBuildId: input.build.id! })
    input.itemRewardContext = JSON.parse(input.itemRewardContextText)
    const candidate = input.itemRewardContext.ordinaryDeliveryCandidates!.find(row => row[2] === context.questSkeletons.objectives.length)!
    expect(candidate).toBeDefined()
    const deliveryPage = await projectTextOpenWorldItemRewardRepairCandidatesV1({ contextText: input.itemRewardContextText,
      section: 'ordinaryDeliveries', page: Math.floor(input.itemRewardContext.ordinaryDeliveryCandidates!.indexOf(candidate) / 5) })
    expect(deliveryPage.rows).toContainEqual(expect.objectContaining({ itemDemandNumber: candidate[0], sourceChoiceNumber: candidate[1],
      deliveryObjectiveNumber: candidate[2], pickupObjective: expect.objectContaining({ key: pickup.key }),
      deliveryObjective: expect.objectContaining({ key: delivery.key }) }))
    const run: TextOpenWorldItemRewardCatalogModelRunnerV1 = async request => {
      const response = await itemRewardCatalogRunner()(request), draft = JSON.parse(response.output)
      if (draft.version === 3) draft.deliveryOnlyItemDemandNumbers = [candidate[0]]
      draft.items[candidate[0] - 1].sourceChoiceNumbers = [candidate[1]]
      return { ...response, output: JSON.stringify(draft) }
    }
    const catalog = (await executeItemRewardCatalog(input, run)).artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    const parcel = catalog.items[candidate[0] - 1]!
    expect(parcel).toMatchObject({ kind: 'misc', critical: false, unique: false, droppable: true, sellable: false, baseValue: 0 })
    expect(catalog.ordinaryDeliveryPlans).toEqual([{ itemKey: parcel.key, pickupObjectiveKey: pickup.key, deliveryObjectiveKey: delivery.key }])
    expect(catalog.rewardContracts.flatMap(row => row.grants.items).some(row => row.itemKey === parcel.key)).toBe(false)
    const draft = await projectTextOpenWorldItemRewardCatalogAuthorEditableDraftV1({ artifact: catalog, context: input.itemRewardContext })
    await expect(rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1({ baseArtifact: catalog, context: input.itemRewardContext, draft })).resolves.toEqual(catalog)
    const legacy = structuredClone(input.itemRewardContext)
    delete legacy.itemDispositionContract; delete legacy.ordinaryDeliveryCandidates
    await rehashOwnArtifactV1(legacy, 'contextSelectionHash')
    const old = (await executeItemRewardCatalog({ ...input, itemRewardContext: legacy, itemRewardContextText: JSON.stringify(legacy) }, run))
      .artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    expect(old.items[candidate[0] - 1]!).toMatchObject({ sellable: true, baseValue: 15 })
    expect(old.itemDispositionContract).toBeUndefined()
    const oldDraft = await projectTextOpenWorldItemRewardCatalogAuthorEditableDraftV1({ artifact: old, context: legacy })
    await expect(rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1({ baseArtifact: old, context: legacy, draft: oldDraft })).resolves.toEqual(old)
    for (const mutate of [
      (draft: any) => { draft.deliveryOnlyItemDemandNumbers = [1] },
      (draft: any) => { draft.deliveryOnlyItemDemandNumbers = [candidate[0], candidate[0]] },
      (draft: any) => { draft.items[candidate[0] - 1].sourceChoiceNumbers.push(unpackTextOpenWorldItemSourceChoicesV1(input.itemRewardContext.itemSourceChoices)
        .find(choice => choice.kind === 'vendor' && choice.eligibleItemDemandNumbers.includes(candidate[0]))!.choiceNumber) },
      (draft: any) => { draft.version = 2; delete draft.deliveryOnlyItemDemandNumbers },
    ]) {
      await expect(executeItemRewardCatalog(input, async request => {
        const response = await run(request), draft = JSON.parse(response.output); mutate(draft); return { ...response, output: JSON.stringify(draft) }
      })).rejects.toThrow()
    }
    for (const mutate of [
      (copy: typeof catalog) => { copy.items[candidate[0] - 1]!.sellable = true },
      (copy: typeof catalog) => { copy.items[candidate[0] - 1]!.baseValue = 20 },
      (copy: typeof catalog) => { copy.ordinaryDeliveryPlans![0]!.deliveryObjectiveKey = pickup.key },
      (copy: typeof catalog) => { delete copy.itemDispositionContract; delete copy.ordinaryDeliveryPlans },
    ]) {
      const copy = structuredClone(catalog); mutate(copy); await rehashOwnArtifactV1(copy, 'itemRewardCatalogHash')
      await expect(validateTextOpenWorldItemRewardCatalogV1({ artifact: copy, context: input.itemRewardContext })).rejects.toThrow()
    }
    const tampered = structuredClone(input.itemRewardContext)
    tampered.ordinaryDeliveryCandidates![0]![2] = 1
    await rehashOwnArtifactV1(tampered, 'contextSelectionHash')
    await expect(executeItemRewardCatalog({ ...input, itemRewardContextText: JSON.stringify(tampered) }, run)).rejects.toThrow('普通交付物候选')
  }, 180_000)

  it('六件消费材料都有明确来源，不被四件奖励截断或在交付后倒发', async () => {
    const input = await itemRewardCatalogFixture()
    const manifest = structuredClone(input.itemRewardContext.contentRequirementManifest)
    const material = manifest.requirements.find(requirement => requirement.kind === 'material')!
    material.minimumCount = 6
    const { contentRequirementManifestHash: _oldHash, ...body } = manifest
    manifest.contentRequirementManifestHash = await hashProductProductionValueV2(body)
    const row = await db.productBuildArtifacts.where('buildId').equals(input.build.id!)
      .filter(row => row.artifactKey === 'text-open-world.content-requirement-manifest' && row.status === 'accepted').first()
    await db.productBuildArtifacts.update(row!.id!, {
      payloadJson: canonicalProductProductionJsonV2(manifest), contentHash: await hashProductProductionValueV2(manifest),
    })
    input.itemRewardContextText = await readTextOpenWorldItemRewardCatalogInputContextV1({
      projectId: input.scope.projectId, scope: input.scope,
      productProductionId: input.production.id!, productBuildId: input.build.id!,
    })
    input.itemRewardContext = JSON.parse(input.itemRewardContextText)
    const result = await executeItemRewardCatalog(input)
    const catalog = result.artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    const materials = catalog.items.filter(item => item.fulfilledRequirementKeys.includes(material.key))
    expect(materials).toHaveLength(6)
    const consumers = new Set(material.consumerRefs.filter(ref => ref.kind === 'quest-objective').map(ref => (
      input.itemRewardContext.questSkeletons.objectives.find(objective => objective.key === ref.consumerKey)!.questKey
    )))
    expect(catalog.rewardContracts.filter(reward => consumers.has(reward.sourceSemanticKey))
      .flatMap(reward => reward.grants.items).some(grant => materials.some(item => item.key === grant.itemKey))).toBe(false)
    await expect(validateTextOpenWorldItemRewardCatalogV1({ artifact: catalog, context: input.itemRewardContext })).resolves.toEqual(catalog)
  }, 180_000)

  it('闭合初始物品、内容需求、全部任务/遭遇奖励、敌人掉落与主线1到5级经验预算', async () => {
    const input = await itemRewardCatalogFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.item-reward-catalog-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.item-reward-catalog.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.item-reward-catalog-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.itemRewardContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.item-reward-catalog-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.itemRewardContext.itemDemands).toHaveLength(10)
    expect(unpackTextOpenWorldRewardDemandsV1(input.itemRewardContext.rewardDemands)).toHaveLength(28)

    const result = await executeItemRewardCatalog(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact.items).toHaveLength(10)
    expect(artifact.rewardContracts).toHaveLength(28)
    expect(artifact.dropTables).toHaveLength(5)
    expect(artifact.coverage).toMatchObject({
      requiredPlayerItemKeys: ['item.player.starter-weapon', 'item.player.recovery-consumable'],
      coveredPlayerItemKeys: ['item.player.starter-weapon', 'item.player.recovery-consumable'],
      mainlineExperienceTotal: 1600,
      mainlineTargetExperience: 1600,
      uncoveredDemandKeys: [],
    })
    expect(artifact.coverage.requiredItemRequirementKeys).toHaveLength(6)
    expect(new Set(artifact.coverage.coveredItemRequirementKeys)).toEqual(new Set(artifact.coverage.requiredItemRequirementKeys))
    expect(artifact.coverage.requiredRewardRequirementKeys).toHaveLength(3)
    expect(new Set(artifact.coverage.coveredRewardRequirementKeys)).toEqual(new Set(artifact.coverage.requiredRewardRequirementKeys))
    expect(new Set(artifact.coverage.rewardedQuestKeys)).toEqual(new Set(artifact.coverage.questKeys))
    expect(new Set(artifact.coverage.rewardedEncounterKeys)).toEqual(new Set(artifact.coverage.encounterKeys))
    expect(new Set(artifact.coverage.enemyKeysWithDropSource)).toEqual(new Set(artifact.coverage.enemyKeys))
    expect(artifact.items.find(item => item.key === 'item.player.starter-weapon')).toMatchObject({
      kind: 'equipment', equipmentSlotKey: 'weapon', stackPolicy: 'instanced',
      runtimeBinding: { status: 'runtime-unbound', equipActionKey: null },
    })
    expect(artifact.items.filter(item => item.kind === 'quest').every(item => item.critical && !item.droppable && !item.sellable)).toBe(true)
    expect(artifact.rewardContracts.every(reward => reward.runtimeBinding.status === 'runtime-unbound'
      && reward.grants.experience > 0 && reward.grants.currency > 0)).toBe(true)
    expect(artifact.dropTables.every(table => table.runtimeBinding.status === 'effect-unbound'
      && table.entries.every(entry => entry.quantityEffectBindings.every(binding => binding.effectKey === null)))).toBe(true)
    expect(artifact.governance).toMatchObject({
      rewardBudgetOwner: 'deterministic-compiler', singleCurrency: true,
      noAffixesEnhancementDurability: true, everyItemHasSourcePlan: true,
      everyQuestAndEncounterRewarded: true, allRuntimeBindingsUnbound: true,
      itemModuleReady: false,
    })
    await expect(validateTextOpenWorldItemRewardCatalogV1({ artifact, context: input.itemRewardContext }))
      .resolves.toEqual(artifact)
  }, 180_000)

  it('拒绝物品/奖励需求漏项、改写初始物品、非法装备位和同名奖励', async () => {
    const input = await itemRewardCatalogFixture()
    await expect(executeItemRewardCatalog(input, itemRewardCatalogRunner({ omitItem: true })))
      .rejects.toThrow(/items必须与10项需求一一对应/)
    await expect(executeItemRewardCatalog(input, itemRewardCatalogRunner({ omitReward: true })))
      .rejects.toThrow(/rewards必须与28项需求一一对应/)
    await expect(executeItemRewardCatalog(input, itemRewardCatalogRunner({ rewriteStarter: true })))
      .rejects.toThrow(/固定物品标题不可改写/)
    await expect(executeItemRewardCatalog(input, itemRewardCatalogRunner({ invalidSlot: true })))
      .rejects.toThrow(/装备需求与equipmentSlotKey不一致/)
    await expect(executeItemRewardCatalog(input, itemRewardCatalogRunner({ duplicateRewardTitle: true })))
      .rejects.toThrow(/奖励标题不得重复/)
  }, 180_000)

  it('拒绝重算Hash后修改主线经验、关键物品保护、掉落来源或注入运行Effect', async () => {
    const input = await itemRewardCatalogFixture()
    const artifact = structuredClone((await executeItemRewardCatalog(input)).artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1)
    artifact.rewardContracts[0]!.grants.experience += 99
    artifact.items.find(item => item.kind === 'quest')!.droppable = true
    artifact.dropTables[0]!.sourceEnemyKey = 'enemy.forged'
    // @ts-expect-error Inject an effect into the reserved empty slot; runtime validation must reject.
    artifact.rewardContracts[0]!.runtimeBinding.effectKeys.push('effect.forged')
    const { itemRewardCatalogHash: _hash, ...body } = artifact
    artifact.itemRewardCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldItemRewardCatalogV1({ artifact, context: input.itemRewardContext }))
      .rejects.toThrow(/物品来源、奖励预算、稳定键、掉落映射或未绑定运行槽被篡改/)
  }, 180_000)
})

describe('R-OPEN-WORLD3 · P8 CraftingEconomyCatalog', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('制作专属产物可进入配方，原料另有来源且商店不得暗补产物', async () => {
    let craftedItemNumber = 0
    const runItems: TextOpenWorldItemRewardCatalogModelRunnerV1 = async request => {
      const response = await itemRewardCatalogRunner()(request)
      const context = JSON.parse(request.contextText) as TextOpenWorldItemRewardCatalogInputContextV1
      const draft = JSON.parse(response.output)
      const recipe = unpackTextOpenWorldItemSourceChoicesV1(context.itemSourceChoices).find(choice => choice.kind === 'craft')!
      craftedItemNumber = context.itemDemands.find(item => item.demandKind === 'content-requirement'
        && item.plannedKind === 'material' && recipe.eligibleItemDemandNumbers.includes(item.demandNumber))!.demandNumber
      draft.items.forEach((item: { sourceChoiceNumbers: number[] }) => {
        item.sourceChoiceNumbers = item.sourceChoiceNumbers.filter(number => number !== recipe.choiceNumber)
      })
      draft.items[craftedItemNumber - 1].sourceChoiceNumbers = [recipe.choiceNumber]
      return { ...response, output: JSON.stringify(draft) }
    }
    const input = await craftingEconomyFixture(runItems)
    const catalog = input.craftingEconomyContext.itemRewardCatalog
    const craftedKey = catalog.items[craftedItemNumber - 1]!.key
    expect(catalog.rewardContracts.flatMap(reward => reward.grants.items).some(item => item.itemKey === craftedKey)).toBe(false)
    expect(input.craftingEconomyContext.recipeDemands[0]!.candidateOutputItemKeys).toEqual([craftedKey])
    expect(input.craftingEconomyContext.recipeDemands.every(demand => !demand.candidateIngredientItemKeys.includes(craftedKey))).toBe(true)
    const result = await executeCraftingEconomy(input)
    const economy = result.artifacts[0]!.payload as TextOpenWorldCraftingEconomyCatalogV1
    expect(economy.recipes[0]!.outputs.map(output => output.itemKey)).toEqual([craftedKey])
    expect(economy.vendors.flatMap(vendor => vendor.inventoryEntries).some(item => item.itemKey === craftedKey)).toBe(false)
    await expect(validateTextOpenWorldCraftingEconomyCatalogV1({ artifact: economy, context: input.craftingEconomyContext })).resolves.toEqual(economy)
    await expect(executeCraftingEconomy(input, async request => {
      const response = await craftingEconomyRunner()(request)
      const draft = JSON.parse(response.output)
      draft.vendors[0].inventoryItemNumbers.push(craftedItemNumber)
      return { ...response, output: JSON.stringify(draft) }
    })).rejects.toThrow(/商店不得增添未选择的物品来源/)
  }, 210_000)

  it('保留多项商店选货顺序并在完整目录复验时拒绝库存缺件', async () => {
    const input = await craftingEconomyFixture()
    const tradeable = input.craftingEconomyContext.itemRewardCatalog.items
      .flatMap((item, index) => input.craftingEconomyContext.itemRewardCatalog.itemSourcePlans!
        .find(plan => plan.itemKey === item.key)!.sources.some(source => source.kind === 'vendor'
          && source.sourceKey === input.craftingEconomyContext.vendorDemands[0]!.sourceDemandKey) ? [index + 1] : [])
    expect(tradeable.length).toBeGreaterThan(1)
    const selections = tradeable.slice(0, 12).reverse()
    const runModel: TextOpenWorldCraftingEconomyModelRunnerV1 = async request => {
      const response = await craftingEconomyRunner()(request)
      const draft = JSON.parse(response.output)
      draft.vendors[0].inventoryItemNumbers = selections
      return { ...response, output: JSON.stringify(draft) }
    }
    const result = await executeCraftingEconomy(input, runModel)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldCraftingEconomyCatalogV1
    expect(artifact.vendors[0]!.inventoryEntries.slice(0, selections.length).map(entry => entry.itemKey))
      .toEqual(selections.map(number => input.craftingEconomyContext.itemRewardCatalog.items[number - 1]!.key))
    await expect(validateTextOpenWorldCraftingEconomyCatalogV1({ artifact, context: input.craftingEconomyContext }))
      .resolves.toEqual(artifact)
    const missingStock = structuredClone(artifact)
    missingStock.vendors[0]!.inventoryEntries.pop()
    const { craftingEconomyCatalogHash: _hash, ...body } = missingStock
    missingStock.craftingEconomyCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldCraftingEconomyCatalogV1({ artifact: missingStock, context: input.craftingEconomyContext }))
      .rejects.toThrow(/配方、商店、价格、来源\/消耗或运行绑定被篡改|实际奖励、掉落、配方、库存或领取不闭合/)
  }, 210_000)

  it('把任务需求和地区保底供给编译为来源/消耗闭合且无风险套利的配方商店目录', async () => {
    const input = await craftingEconomyFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.crafting-economy-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.crafting-economy-catalog.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.crafting-economy-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.craftingEconomyContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.crafting-economy-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.craftingEconomyContext.recipeDemands).toHaveLength(3)
    expect(input.craftingEconomyContext.vendorDemands).toHaveLength(3)

    const result = await executeCraftingEconomy(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldCraftingEconomyCatalogV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact.recipes).toHaveLength(3)
    expect(artifact.vendors).toHaveLength(3)
    expect(artifact.coverage.requiredRecipeRequirementKeys).toHaveLength(1)
    expect(artifact.coverage.coveredRecipeRequirementKeys).toEqual(artifact.coverage.requiredRecipeRequirementKeys)
    expect(artifact.coverage.requiredVendorRequirementKeys).toHaveLength(1)
    expect(artifact.coverage.coveredVendorRequirementKeys).toEqual(artifact.coverage.requiredVendorRequirementKeys)
    expect(new Set(artifact.coverage.regionsWithRecipe)).toEqual(new Set(artifact.coverage.requiredRegionKeys))
    expect(new Set(artifact.coverage.regionsWithVendor)).toEqual(new Set(artifact.coverage.requiredRegionKeys))
    expect(artifact.coverage.sourcedIngredientItemKeys).toEqual(artifact.coverage.ingredientItemKeys)
    expect(artifact.coverage.sinkedOutputItemKeys).toEqual(artifact.coverage.outputItemKeys)
    expect(artifact.coverage.riskFreeArbitrageRecipeKeys).toEqual([])
    expect(artifact.recipes.every(recipe => recipe.runtimeBinding.status === 'runtime-unbound'
      && recipe.runtimeBinding.craftActionKey === null)).toBe(true)
    expect(artifact.vendors.every(vendor => vendor.runtimeBinding.status === 'runtime-unbound'
      && vendor.runtimeBinding.actorKey === null
      && vendor.inventoryEntries.every(entry => entry.stockPolicy === 'unlimited' ? entry.initialQuantity === null : entry.initialQuantity === 1))).toBe(true)
    expect(artifact.governance).toMatchObject({
      singleCurrency: true, guaranteedCrafting: true, recipeKnowledgeRequired: true,
      quantityAndPriceOwner: 'deterministic-compiler', everyIngredientSourced: true,
      everyOutputHasSink: true, noRiskFreeArbitrage: true,
      allRuntimeBindingsUnbound: true, craftingEconomyModulesReady: false,
    })
    await expect(validateTextOpenWorldCraftingEconomyCatalogV1({ artifact, context: input.craftingEconomyContext }))
      .resolves.toEqual(artifact)
  }, 210_000)

  it('拒绝配方漏项、越界地点、关键物品上架和同名商店', async () => {
    const input = await craftingEconomyFixture()
    await expect(executeCraftingEconomy(input, craftingEconomyRunner({ omitRecipe: true })))
      .rejects.toThrow(/recipes必须与3项需求一一对应/)
    await expect(executeCraftingEconomy(input, craftingEconomyRunner({ invalidLocation: true })))
      .rejects.toThrow(/stationLocationNumber必须是/)
    await expect(executeCraftingEconomy(input, craftingEconomyRunner({ criticalInventory: true })))
      .rejects.toThrow(/商店不得出售关键或不可交易物品/)
    await expect(executeCraftingEconomy(input, craftingEconomyRunner({ duplicateVendorTitle: true })))
      .rejects.toThrow(/vendors必须按序覆盖且标题不得重复/)
  }, 210_000)

  it('拒绝重算Hash后修改价格、库存、配方数量或注入运行Action', async () => {
    const input = await craftingEconomyFixture()
    const artifact = structuredClone((await executeCraftingEconomy(input)).artifacts[0]!.payload as TextOpenWorldCraftingEconomyCatalogV1)
    artifact.recipes[0]!.ingredients[0]!.quantity += 10
    artifact.vendors[0]!.sellPriceMultiplierBasisPoints = 20_000
    artifact.vendors[0]!.inventoryEntries[0]!.stockPolicy = 'limited'
    // @ts-expect-error Populate an unbound crafting action slot; the rehashed artifact must reject.
    artifact.recipes[0]!.runtimeBinding.craftActionKey = 'action.forged'
    const { craftingEconomyCatalogHash: _hash, ...body } = artifact
    artifact.craftingEconomyCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldCraftingEconomyCatalogV1({ artifact, context: input.craftingEconomyContext }))
      .rejects.toThrow(/配方、商店、价格、来源\/消耗或运行绑定被篡改/)
  }, 210_000)
})

describe('R-OPEN-WORLD3 · P8 NpcRuntimeCatalog', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('商店岗位v3显式归属同一固定人物，保留多店来源、最强保护与普通服务接替', async () => {
    const input = await npcRuntimeFixture()
    expect(input.npcRuntimeContext.vendorIdentityContract).toBe('canonical-vendor-owners-v1')
    const result = await executeNpcRuntime(input, canonicalVendorNpcRunner())
    const artifact = result.artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1
    const shopOwners = artifact.actors.filter(actor => actor.sourceRefs.some(ref => ref.startsWith('vendor-service.')))
    expect(shopOwners).toHaveLength(2)
    expect(artifact.actors.filter(actor => actor.demandKind === 'vendor-service')).toEqual([])
    const protectedOwner = shopOwners.find(actor => actor.protected)!
    const ordinaryOwner = shopOwners.find(actor => !actor.protected)!
    expect(ordinaryOwner.sourceRefs.filter(ref => ref.startsWith('vendor-service.'))).toHaveLength(2)
    const protectedMultiShop = (await executeNpcRuntime(input, canonicalVendorNpcRunner(false))).artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1
    expect(protectedMultiShop.actors.find(actor => actor.protected && actor.sourceRefs.filter(ref => ref.startsWith('vendor-service.')).length === 2)).toBeDefined()
    expect(protectedOwner).toMatchObject({ mortalityPolicy: 'protected', runtimeMode: 'agent-maintained', scheduleKey: null })
    expect(artifact.serviceContinuity.filter(rule => rule.ownerActorKey === protectedOwner.key)
      .every(rule => rule.policy === 'disappear-on-owner-death' && rule.replacementActorKey === null)).toBe(true)
    const replacement = artifact.actors.find(actor => actor.sourceRefs.includes(`replacement.${ordinaryOwner.key}`))!
    expect(replacement).toMatchObject({ demandKind: 'service-replacement', questConsumerKeys: [], fulfilledRequirementKeys: [] })
    expect(artifact.schedules.find(schedule => schedule.actorKey === replacement.key)!.entries[3]!.availableServiceKeys).toEqual([])
    expect(artifact.coverage.coveredVendorActorReservationKeys).toEqual(artifact.coverage.requiredVendorActorReservationKeys)
    const projected = await projectTextOpenWorldNpcRuntimeCatalogAuthorEditableDraftV1({ artifact, context: input.npcRuntimeContext })
    expect(projected).toMatchObject({ version: 3 })
    await expect(rebuildTextOpenWorldNpcRuntimeCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context: input.npcRuntimeContext, draft: projected })).resolves.toEqual(artifact)
    for (const mutate of [
      (copy: TextOpenWorldNpcRuntimeCatalogV1) => { copy.actors.find(actor => actor.key === ordinaryOwner.key)!.sourceRefs.pop() },
      (copy: TextOpenWorldNpcRuntimeCatalogV1) => { copy.actors.find(actor => actor.key === protectedOwner.key)!.serviceKeys.pop() },
      (copy: TextOpenWorldNpcRuntimeCatalogV1) => { copy.actors.find(actor => actor.key === ordinaryOwner.key)!.homeLocationKey = protectedOwner.homeLocationKey },
      (copy: TextOpenWorldNpcRuntimeCatalogV1) => { copy.actors.find(actor => actor.key === replacement.key)!.questConsumerKeys = ['quest.forged'] },
    ]) {
      const copy = structuredClone(artifact); mutate(copy)
      const { npcRuntimeCatalogHash: _hash, ...body } = copy
      copy.npcRuntimeCatalogHash = await hashProductProductionValueV2(body)
      await expect(validateTextOpenWorldNpcRuntimeCatalogV1({ artifact: copy, context: input.npcRuntimeContext })).rejects.toThrow()
    }
    const downstream = await questFinalizeFixture(canonicalVendorNpcRunner())
    const finalized = (await executeQuestFinalize(downstream)).artifacts.find(row => row.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1
    expect(finalized.catalogBindings.vendors.filter(binding => binding.replacement)).toHaveLength(2)
    for (const binding of finalized.catalogBindings.vendors) {
      const owner = downstream.questFinalizeContext.npcRuntimeCatalog.actors.find(actor => actor.key === binding.actorKey)!
      expect(owner.sourceRefs).toContain(`vendor-service.${binding.vendorKey}`)
      expect(Boolean(binding.replacement)).toBe(!owner.protected)
      if (!binding.replacement) continue
      for (const kind of ['buy', 'sell'] as const) {
        const key = binding.replacement[`${kind}ActionKey`]
        const action = finalized.actions.find(candidate => candidate.key === key)!
        expect(action).toMatchObject({ category: kind, targetScope: 'vendor' })
        expect(finalized.effects.find(effect => action.successEffectKeys.includes(effect.key)))
          .toMatchObject({ operation: 'perform-transaction', payload: { kind, vendorKey: binding.replacement.vendorKey } })
      }
    }
  }, 240_000)

  it('商店岗位v3拒绝跨地区家园、固定内容身份合并、岗位或非固定目标及最小人数折叠', async () => {
    const input = await npcRuntimeFixture()
    const demands = input.npcRuntimeContext.actorDemands
    const vendor = demands.find(demand => demand.demandKind === 'vendor-service')!
    const content = demands.filter(demand => demand.demandKind === 'content-requirement' && demand.fixedActorKey)
    const owner = content.find(demand => demand.regionKey === vendor.regionKey && demand.homeLocationKey === vendor.homeLocationKey)!
    const unreserved = demands.find(demand => !demand.fixedActorKey)!
    const invalidTargets = [
      [vendor, content.find(demand => demand.regionKey !== vendor.regionKey)!],
      [vendor, content.find(demand => demand.regionKey === vendor.regionKey && demand.homeLocationKey !== vendor.homeLocationKey)!],
      [vendor, unreserved], [vendor, vendor],
      [vendor, demands.find(demand => demand.demandNumber > vendor.demandNumber)!],
      [demands.find(demand => demand.demandKind === 'vendor-service' && demand.demandNumber > vendor.demandNumber)!, vendor],
      [content[1]!, content[0]!],
    ]
    for (const [source, target] of invalidTargets) {
      expect(source).toBeDefined(); expect(target).toBeDefined()
      await expect(executeNpcRuntime(input, async request => {
        const response = await npcRuntimeRunner()(request)
        const draft = JSON.parse(response.output); draft.version = 3
        draft.actors[source!.demandNumber - 1] = { demandNumber: source!.demandNumber, reuseActorDemandNumber: target!.demandNumber }
        return { ...response, output: JSON.stringify(draft) }
      })).rejects.toThrow()
    }
    await expect(executeNpcRuntime(input, async request => {
      const response = await npcRuntimeRunner()(request)
      const draft = JSON.parse(response.output); draft.version = 2
      draft.actors[vendor.demandNumber - 1] = { demandNumber: vendor.demandNumber, reuseActorDemandNumber: owner.demandNumber }
      return { ...response, output: JSON.stringify(draft) }
    })).rejects.toThrow('已预留角色身份不得合并')
    const pluralContext = structuredClone(input.npcRuntimeContext)
    const requirement = pluralContext.contentRequirementManifest.requirements.find(row => row.key === owner.requirementKey)!
    requirement.minimumCount = 2
    const { contentRequirementManifestHash: _manifestHash, ...manifestBody } = pluralContext.contentRequirementManifest
    pluralContext.contentRequirementManifest.contentRequirementManifestHash = await hashProductProductionValueV2(manifestBody)
    const primary = pluralContext.actorDemands[owner.demandNumber - 1]!
    primary.title = `${requirement.title} 1`
    pluralContext.actorDemands.splice(owner.demandNumber, 0, {
      ...structuredClone(primary), title: `${requirement.title} 2`, fixedActorKey: null,
      sourceDemandKey: `${requirement.key}.002`,
    })
    pluralContext.actorDemands.forEach((demand, index) => { demand.demandNumber = index + 1 })
    const { contextSelectionHash: _selectionHash, ...contextBody } = pluralContext
    pluralContext.contextSelectionHash = await hashProductProductionValueV2(contextBody)
    await expect(executeNpcRuntime({ ...input, npcRuntimeContextText: canonicalProductProductionJsonV2(pluralContext) }, async request => {
      const response = await npcRuntimeRunner()(request)
      const draft = JSON.parse(response.output); draft.version = 3
      draft.actors[owner.demandNumber] = { demandNumber: owner.demandNumber + 1, reuseActorDemandNumber: owner.demandNumber }
      return { ...response, output: JSON.stringify(draft) }
    })).rejects.toThrow('角色复用不得降低同一需求的最小数量')
  }, 240_000)

  it('商店身份合同缺席的旧冻结Context和目录继续原样重放且拒绝v3', async () => {
    const input = await npcRuntimeFixture()
    const legacy = structuredClone(input.npcRuntimeContext)
    delete legacy.vendorIdentityContract
    const { contextSelectionHash: _hash, ...body } = legacy
    legacy.contextSelectionHash = await hashProductProductionValueV2(body)
    const legacyInput = { ...input, npcRuntimeContext: legacy, npcRuntimeContextText: canonicalProductProductionJsonV2(legacy) }
    const artifact = (await executeNpcRuntime(legacyInput)).artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1
    expect(artifact).not.toHaveProperty('vendorIdentityContract')
    expect(artifact.actors.filter(actor => actor.demandKind === 'vendor-service')).toHaveLength(3)
    const fresh = (await executeNpcRuntime(input)).artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1
    for (const key of ['actors', 'factions', 'schedules', 'serviceContinuity', 'coverage', 'relationshipPolicy', 'governance'] as const) {
      expect(fresh[key]).toEqual(artifact[key])
    }
    const projected = await projectTextOpenWorldNpcRuntimeCatalogAuthorEditableDraftV1({ artifact, context: legacy })
    await expect(rebuildTextOpenWorldNpcRuntimeCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context: legacy, draft: projected })).resolves.toEqual(artifact)
    await expect(executeNpcRuntime(legacyInput, canonicalVendorNpcRunner())).rejects.toThrow('draft version 3需要新商店身份合同')
    const forgedContract = structuredClone(artifact)
    forgedContract.vendorIdentityContract = 'canonical-vendor-owners-v1'
    const { npcRuntimeCatalogHash: _catalogHash, ...catalogBody } = forgedContract
    forgedContract.npcRuntimeCatalogHash = await hashProductProductionValueV2(catalogBody)
    await expect(validateTextOpenWorldNpcRuntimeCatalogV1({ artifact: forgedContract, context: legacy })).rejects.toThrow(/被篡改/)
  }, 240_000)

  it('按显式需求引用复用冻结人物与势力，保留消费者并拒绝合并两个已预留身份', async () => {
    const input = await npcRuntimeFixture()
    const context = input.npcRuntimeContext
    const primaryActor = context.actorDemands.find(demand => demand.fixedActorKey && demand.demandKind === 'content-requirement')!
    const aliasActor = context.actorDemands.find(demand => !demand.fixedActorKey && demand.demandNumber > primaryActor.demandNumber)!
    const primaryFaction = context.factionDemands.find(demand => demand.fixedFactionKey)!
    const aliasFaction = context.factionDemands.find(demand => !demand.fixedFactionKey && demand.demandNumber > primaryFaction.demandNumber)!
    expect(aliasActor).toBeDefined()
    expect(aliasFaction).toBeDefined()
    const runModel: TextOpenWorldNpcRuntimeModelRunnerV1 = async request => {
      const response = await npcRuntimeRunner()(request)
      const draft = JSON.parse(response.output)
      draft.version = 2
      draft.actors[aliasActor.demandNumber - 1] = { demandNumber: aliasActor.demandNumber, reuseActorDemandNumber: primaryActor.demandNumber }
      draft.factions[aliasFaction.demandNumber - 1] = { demandNumber: aliasFaction.demandNumber, reuseFactionDemandNumber: primaryFaction.demandNumber }
      draft.actors[primaryActor.demandNumber - 1].factionNumber = aliasFaction.demandNumber
      draft.actors[primaryActor.demandNumber - 1].scheduleActivities = []
      return { ...response, output: JSON.stringify(draft) }
    }
    const result = await executeNpcRuntime(input, runModel)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1
    const actor = artifact.actors.find(row => row.key === primaryActor.fixedActorKey)!
    expect(actor.sourceRefs).toEqual([primaryActor.sourceDemandKey, aliasActor.sourceDemandKey])
    expect(actor.fulfilledRequirementKeys).toEqual([primaryActor.requirementKey, aliasActor.requirementKey])
    expect(actor.questConsumerKeys).toEqual([...new Set([...primaryActor.questConsumerKeys, ...aliasActor.questConsumerKeys])])
    expect(actor).toMatchObject({ protected: true, mortalityPolicy: 'protected', runtimeMode: 'agent-maintained', factionKey: primaryFaction.fixedFactionKey })
    expect(artifact.factions.find(row => row.key === primaryFaction.fixedFactionKey)?.fulfilledRequirementKeys)
      .toEqual([primaryFaction.requirementKey, aliasFaction.requirementKey])
    await expect(validateTextOpenWorldNpcRuntimeCatalogV1({ artifact, context })).resolves.toEqual(artifact)
    const projected = await projectTextOpenWorldNpcRuntimeCatalogAuthorEditableDraftV1({ artifact, context })
    await expect(rebuildTextOpenWorldNpcRuntimeCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context, draft: projected }))
      .resolves.toEqual(artifact)
    const secondReserved = context.actorDemands.find(demand => demand.fixedActorKey && demand.demandNumber > primaryActor.demandNumber)!
    await expect(executeNpcRuntime(input, async request => {
      const response = await runModel(request)
      const draft = JSON.parse(response.output)
      draft.actors[secondReserved.demandNumber - 1] = { demandNumber: secondReserved.demandNumber, reuseActorDemandNumber: primaryActor.demandNumber }
      return { ...response, output: JSON.stringify(draft) }
    })).rejects.toThrow(/已预留角色身份不得合并/)
    for (const invalidVersion of [1, 4]) {
      await expect(executeNpcRuntime(input, async request => {
        const response = await runModel(request)
        const draft = JSON.parse(response.output)
        draft.version = invalidVersion
        return { ...response, output: JSON.stringify(draft) }
      })).rejects.toThrow(/version/)
    }
    const lostConsumer = structuredClone(artifact)
    lostConsumer.actors.find(row => row.key === primaryActor.fixedActorKey)!.fulfilledRequirementKeys.pop()
    const { npcRuntimeCatalogHash: _hash, ...body } = lostConsumer
    lostConsumer.npcRuntimeCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldNpcRuntimeCatalogV1({ artifact: lostConsumer, context }))
      .rejects.toThrow(/角色层级、保护、日程、关系或服务连续性被篡改/)
    const downstream = await questFinalizeFixture(runModel)
    const finalResult = await executeQuestFinalize(downstream)
    const quests = finalResult.artifacts.find(row => row.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1
    expect(quests.requirementBindings.find(row => row.requirementKey === aliasActor.requirementKey)?.definitionKeys)
      .toEqual([primaryActor.fixedActorKey])
    expect(quests.requirementBindings.find(row => row.requirementKey === aliasFaction.requirementKey)?.definitionKeys)
      .toEqual([primaryFaction.fixedFactionKey])
  }, 210_000)

  it('把角色势力需求和商店服务编译为Agent/规则分层、三档关系及死亡替代目录', async () => {
    const input = await npcRuntimeFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.npc-runtime-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.npc-runtime-catalog.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.npc-runtime-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.npcRuntimeContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.npc-runtime-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.npcRuntimeContext.actorDemands.length).toBeGreaterThan(3)
    expect(input.npcRuntimeContext.factionDemands.length).toBeGreaterThan(0)

    const result = await executeNpcRuntime(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(new Set(artifact.coverage.coveredActorRequirementKeys)).toEqual(new Set(artifact.coverage.requiredActorRequirementKeys))
    expect(new Set(artifact.coverage.coveredFactionRequirementKeys)).toEqual(new Set(artifact.coverage.requiredFactionRequirementKeys))
    expect(new Set(artifact.coverage.coveredVendorActorReservationKeys)).toEqual(new Set(artifact.coverage.requiredVendorActorReservationKeys))
    expect(new Set(artifact.coverage.regionsWithResidentActors)).toEqual(new Set(artifact.coverage.requiredRegionKeys))
    expect(artifact.coverage.protectedQuestActorKeysWithProtection).toEqual(artifact.coverage.protectedQuestActorKeys)
    expect(artifact.coverage.functionalMortalActorKeysWithReplacement).toEqual(artifact.coverage.functionalMortalActorKeys)
    expect(artifact.actors.filter(actor => actor.runtimeMode === 'agent-maintained')
      .every(actor => actor.protected && actor.mortalityPolicy === 'protected' && actor.scheduleKey === null)).toBe(true)
    expect(artifact.actors.filter(actor => actor.runtimeMode === 'rule-driven')
      .every(actor => actor.scheduleKey !== null)).toBe(true)
    expect(artifact.schedules.every(schedule => schedule.entries.map(entry => entry.timePeriodKey)
      .join(',') === 'period.dawn,period.day,period.evening,period.night')).toBe(true)
    expect(artifact.relationshipPolicy.attitudeBands.map(item => item.attitude)).toEqual(['bad', 'neutral', 'good'])
    expect(artifact.governance).toMatchObject({
      importantActors: 'agent-maintained', ordinaryActors: 'rule-driven', attitudes: 'bad-neutral-good',
      independentNpcAffinity: false, importantActorsProtected: true, ordinaryActorsMayDie: true,
      functionalServicesReplaceable: true, uniqueContentMayDisappear: true,
      mainlineCannotBeBlockedByRelationship: true, dialogueAndActionsDeferred: true,
      npcRuntimeModuleReady: false,
    })
    await expect(validateTextOpenWorldNpcRuntimeCatalogV1({ artifact, context: input.npcRuntimeContext }))
      .resolves.toEqual(artifact)
  }, 240_000)

  it('拒绝角色漏项、同名角色、越界阵营、错误日程和模型越权保护字段', async () => {
    const input = await npcRuntimeFixture()
    await expect(executeNpcRuntime(input, npcRuntimeRunner({ omitActor: true })))
      .rejects.toThrow(/actors必须与\d+项需求一一对应/)
    await expect(executeNpcRuntime(input, npcRuntimeRunner({ duplicateActorName: true })))
      .rejects.toThrow(/actors必须按序覆盖且姓名不得重复/)
    await expect(executeNpcRuntime(input, npcRuntimeRunner({ invalidFaction: true })))
      .rejects.toThrow(/factionNumber必须是/)
    await expect(executeNpcRuntime(input, npcRuntimeRunner({ invalidSchedule: true })))
      .rejects.toThrow(/scheduleActivities必须精确包含4项/)
    await expect(executeNpcRuntime(input, npcRuntimeRunner({ missingAttitude: true })))
      .rejects.toThrow(/attitudeBands必须精确包含三档/)
    await expect(executeNpcRuntime(input, npcRuntimeRunner({ prematureField: true })))
      .rejects.toThrow(/字段不精确/)
  }, 240_000)

  it('拒绝重算Hash后弱化关键保护、删掉服务替代、改写关系阈值或注入Scene', async () => {
    const input = await npcRuntimeFixture()
    const artifact = structuredClone((await executeNpcRuntime(input)).artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1)
    const protectedActor = artifact.actors.find(actor => actor.protected)!
    protectedActor.protected = false
    protectedActor.mortalityPolicy = 'mortal'
    artifact.serviceContinuity.splice(0, 1)
    artifact.relationshipPolicy.attitude.badMaximum = -99
    // @ts-expect-error Inject a scene into the reserved empty slot; runtime validation must reject.
    artifact.actors[0]!.runtimeBinding.dialogueSceneKeys.push('scene.forged')
    const { npcRuntimeCatalogHash: _hash, ...body } = artifact
    artifact.npcRuntimeCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldNpcRuntimeCatalogV1({ artifact, context: input.npcRuntimeContext }))
      .rejects.toThrow(/角色层级、保护、日程、关系或服务连续性被篡改/)
  }, 240_000)
})

describe('R-OPEN-WORLD3 · P8 MapInteractionCatalog', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('把完整地图和地点需求编译为可点击交互、程序SVG节点与提前到达安全目录', async () => {
    const input = await mapInteractionFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.map-interaction-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.map-interaction-catalog.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.map-interaction-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.mapInteractionContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.map-interaction-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.mapInteractionContext.interactionDemands).toHaveLength(11)

    const result = await executeMapInteraction(input)
    const artifact = result.artifacts[0]!.payload as TextOpenWorldMapInteractionCatalogV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(artifact.regions).toHaveLength(2)
    expect(artifact.locations).toHaveLength(10)
    expect(artifact.fastTravelPoints).toHaveLength(2)
    expect(artifact.interactions).toHaveLength(11)
    expect(artifact.mapLayout).toMatchObject({
      coordinateSystem: 'normalized-1000', width: 1000, height: 700, source: 'deterministic-fallback',
    })
    expect(artifact.mapLayout.locationNodes).toHaveLength(10)
    expect(new Set(artifact.mapLayout.locationNodes.map(node => `${node.x}:${node.y}`)).size).toBe(10)
    expect(new Set(artifact.coverage.coveredRegionKeys)).toEqual(new Set(artifact.coverage.requiredRegionKeys))
    expect(new Set(artifact.coverage.coveredLocationKeys)).toEqual(new Set(artifact.coverage.requiredLocationKeys))
    expect(new Set(artifact.coverage.coveredEdgeKeys)).toEqual(new Set(artifact.coverage.requiredEdgeKeys))
    expect(new Set(artifact.coverage.coveredFastTravelPointKeys)).toEqual(new Set(artifact.coverage.requiredFastTravelPointKeys))
    expect(new Set(artifact.coverage.coveredLocationInteractionRequirementKeys))
      .toEqual(new Set(artifact.coverage.requiredLocationInteractionRequirementKeys))
    expect(artifact.coverage.protectedQuestKeysWithArrivalSafeInteractions).toEqual(artifact.coverage.protectedQuestKeys)
    expect(artifact.coverage.unreachableLocationKeys).toEqual([])
    expect(artifact.locations.every(location => location.interactionKeys.length > 0)).toBe(true)
    expect(artifact.interactions.every(interaction => interaction.earlyArrivalSafe
      && !interaction.startsQuestOnArrival
      && interaction.runtimeBinding.status === 'runtime-unbound'
      && interaction.runtimeBinding.questKeys.length === 0)).toBe(true)
    expect(artifact.fastTravelPoints.filter(point => point.unlockedByDefault)).toHaveLength(0)
    expect(artifact.fastTravelPoints.filter(point => !point.unlockedByDefault)
      .every(point => point.unlockPolicy === 'first-visit')).toBe(true)
    expect(artifact.travelPolicy).toMatchObject({
      ordinaryTravelAdvancesWorldTime: true, ordinaryTravelMayBeInterrupted: false,
      fastTravelRequiresVisitedDestination: true, travelResourceConsumption: 'none',
    })
    expect(artifact.governance).toMatchObject({
      completeMapAtBuild: true, progressiveKnowledge: true, allLocationsConnected: true,
      everyRegionHasFastTravelPoint: true, arrivalNeverSoleCriticalTrigger: true,
      earlyArrivalAlwaysSafe: true, topologyOwner: 'deterministic-compiler',
      allRuntimeBindingsUnbound: true, worldAndActionModulesReady: false,
    })
    await expect(validateTextOpenWorldMapInteractionCatalogV1({ artifact, context: input.mapInteractionContext }))
      .resolves.toEqual(artifact)
  }, 180_000)

  it('拒绝地点交互漏项、非法类型、越界地点、同名交互和模型越权Quest字段', async () => {
    const input = await mapInteractionFixture()
    await expect(executeMapInteraction(input, mapInteractionRunner({ omitInteraction: true })))
      .rejects.toThrow(/interactions必须与11项需求一一对应/)
    await expect(executeMapInteraction(input, mapInteractionRunner({ invalidKind: true })))
      .rejects.toThrow(/不在允许闭集/)
    await expect(executeMapInteraction(input, mapInteractionRunner({ invalidLocation: true })))
      .rejects.toThrow(/locationNumber必须是/)
    await expect(executeMapInteraction(input, mapInteractionRunner({ duplicateTitle: true })))
      .rejects.toThrow(/interactions必须按序覆盖且标题不得重复/)
    await expect(executeMapInteraction(input, mapInteractionRunner({ prematureField: true })))
      .rejects.toThrow(/字段不精确/)
  }, 180_000)

  it('拒绝重算Hash后改写道路、坐标、快旅解锁、到达触发或注入运行Action', async () => {
    const input = await mapInteractionFixture()
    const artifact = structuredClone((await executeMapInteraction(input)).artifacts[0]!.payload as TextOpenWorldMapInteractionCatalogV1)
    artifact.edges[0]!.travelMinutes += 999
    artifact.mapLayout.locationNodes[0]!.x += 100
    artifact.fastTravelPoints[1]!.unlockedByDefault = true
    artifact.interactions[0]!.startsQuestOnArrival = true as false
    // @ts-expect-error Populate an unbound map action slot; the rehashed artifact must reject.
    artifact.interactions[0]!.runtimeBinding.actionKey = 'action.forged'
    const { mapInteractionCatalogHash: _hash, ...body } = artifact
    artifact.mapInteractionCatalogHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldMapInteractionCatalogV1({ artifact, context: input.mapInteractionContext }))
      .rejects.toThrow(/拓扑、坐标、交互、旅行、快旅或提前到达保护被篡改/)
  }, 180_000)
})

describe('R-OPEN-WORLD3 · P8F QuestFinalize / EncounterFinalize', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('物品作者当前候选覆盖全部来源并绑定Hash，旧稿往返不变', async () => {
    const f = await itemRewardCatalogFixture()
    const context = f.itemRewardContext
    const expected = {
      items: context.itemDemands,
      sources: unpackTextOpenWorldItemSourceChoicesV1(context.itemSourceChoices),
      rewards: unpackTextOpenWorldRewardDemandsV1(context.rewardDemands),
      requirements: context.contentRequirementManifest.requirements,
    }
    for (const section of ITEM_REWARD_REPAIR_SECTIONS_V1) {
      const first = await projectTextOpenWorldItemRewardRepairCandidatesV1({ contextText: f.itemRewardContextText, section, page: 0 })
      const rows = [...first.rows]
      for (let page = 1; page * 5 < first.total; page++) rows.push(...(await projectTextOpenWorldItemRewardRepairCandidatesV1({
        contextText: f.itemRewardContextText, section, page, expectedContextSelectionHash: first.contextSelectionHash,
      })).rows)
      expect(rows).toHaveLength(first.total)
      expect(first.contextSelectionHash).toBe(context.contextSelectionHash)
      if (section in expected) expect(rows).toEqual(expected[section as keyof typeof expected])
      if (section === 'contract') expect(rows[0]).toMatchObject({ draftVersion: 3, itemSourceContract: 'explicit-producers-v1', itemDispositionContract: 'ordinary-delivery-v1' })
      await expect(projectTextOpenWorldItemRewardRepairCandidatesV1({ contextText: f.itemRewardContextText, section,
        page: Math.max(1, Math.ceil(first.total / 5)) })).rejects.toThrow('页码')
    }
    for (const page of [-1, 0.5, NaN]) await expect(projectTextOpenWorldItemRewardRepairCandidatesV1({
      contextText: f.itemRewardContextText, section: 'items', page })).rejects.toThrow('页码')
    await expect(projectTextOpenWorldItemRewardRepairCandidatesV1({ contextText: f.itemRewardContextText,
      section: 'secret' as 'items', page: 0 })).rejects.toThrow('分类')
    await expect(projectTextOpenWorldItemRewardRepairCandidatesV1({ contextText: f.itemRewardContextText,
      section: 'sources', page: 0, expectedContextSelectionHash: '0'.repeat(64) })).rejects.toThrow('上下文已变化')
    const tampered = { ...context, contextSelectionHash: '0'.repeat(64) }
    await expect(projectTextOpenWorldItemRewardRepairCandidatesV1({ contextText: JSON.stringify(tampered),
      section: 'contract', page: 0 })).rejects.toThrow('Hash')
    const artifact = (await executeItemRewardCatalog(f)).artifacts[0]!.payload as TextOpenWorldItemRewardCatalogV1
    const draft = await projectTextOpenWorldItemRewardCatalogAuthorEditableDraftV1({ artifact, context })
    for (const authorDraft of [draft, { ...(draft as object), authorContextSelectionHash: context.contextSelectionHash }]) {
      await expect(rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context, draft: authorDraft })).resolves.toEqual(artifact)
    }
    await expect(rebuildTextOpenWorldItemRewardCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context,
      draft: { ...(draft as object), authorContextSelectionHash: '0'.repeat(64) } })).rejects.toThrow('上下文已变化')
  }, 180_000)

  it('经济作者候选保留每个需求的局部编号与全局库存编号，绑定Hash且旧稿往返不变', async () => {
    const f = await craftingEconomyFixture(), context = f.craftingEconomyContext
    for (const section of CRAFTING_ECONOMY_REPAIR_SECTIONS_V1) {
      const first = await projectTextOpenWorldCraftingEconomyRepairCandidatesV1({ contextText: f.craftingEconomyContextText, section, page: 0 })
      const rows = [...first.rows]
      for (let page = 1; page * 5 < first.total; page++) rows.push(...(await projectTextOpenWorldCraftingEconomyRepairCandidatesV1({
        contextText: f.craftingEconomyContextText, section, page, expectedContextSelectionHash: first.contextSelectionHash,
      })).rows)
      expect(rows).toHaveLength(first.total)
      expect(first.contextSelectionHash).toBe(context.contextSelectionHash)
      if (section === 'requirements') expect(rows).toEqual(context.contentRequirementManifest.requirements)
      if (section === 'contract') expect(rows[0]).toMatchObject({ draftVersion: 1, recipeCategories: ['consumable', 'equipment', 'tool', 'material'] })
      if (section === 'recipes') context.recipeDemands.forEach((demand, index) => expect(rows[index]).toMatchObject({
        demandNumber: demand.demandNumber, sourceDemandKey: demand.sourceDemandKey,
        locations: demand.candidateLocationKeys.map((locationKey, i) => ({ stationLocationNumber: i + 1, locationKey })),
        ingredients: demand.candidateIngredientItemKeys.map((itemKey, i) => ({ ingredientItemNumber: i + 1, itemKey })),
        outputs: demand.candidateOutputItemKeys.map((itemKey, i) => ({ outputItemNumber: i + 1, itemKey })),
      }))
      if (section === 'items') context.itemRewardCatalog.items.forEach((item, index) => expect(rows[index]).toMatchObject({
        ...item, inventoryItemNumber: index + 1, sourcePlan: context.itemRewardCatalog.itemSourcePlans?.find(plan => plan.itemKey === item.key) ?? null,
      }))
      if (section === 'vendors') context.vendorDemands.forEach((demand, index) => expect(rows[index]).toMatchObject({
        demandNumber: demand.demandNumber, sourceDemandKey: demand.sourceDemandKey,
        locations: demand.candidateLocationKeys.map((locationKey, i) => ({ locationNumber: i + 1, locationKey })),
      }))
      if (section === 'locations') expect(rows).toEqual(context.regionNarrativePacks.packs.flatMap(pack => pack.locationPlans.map(location => ({ regionKey: pack.regionKey, ...location }))))
      await expect(projectTextOpenWorldCraftingEconomyRepairCandidatesV1({ contextText: f.craftingEconomyContextText, section,
        page: Math.max(1, Math.ceil(first.total / 5)) })).rejects.toThrow('页码')
    }
    for (const patch of [{ page: -1 }, { page: 0.5 }, { page: NaN }, { section: 'secret' as 'contract' },
      { expectedContextSelectionHash: '0'.repeat(64) }, { contextText: JSON.stringify({ ...context, contextSelectionHash: '0'.repeat(64) }) }]) {
      await expect(projectTextOpenWorldCraftingEconomyRepairCandidatesV1({ contextText: f.craftingEconomyContextText, section: 'contract', page: 0, ...patch })).rejects.toThrow()
    }
    const artifact = (await executeCraftingEconomy(f)).artifacts[0]!.payload as TextOpenWorldCraftingEconomyCatalogV1
    const draft = await projectTextOpenWorldCraftingEconomyCatalogAuthorEditableDraftV1({ artifact, context })
    for (const authorDraft of [draft, { ...(draft as object), authorContextSelectionHash: context.contextSelectionHash }]) {
      await expect(rebuildTextOpenWorldCraftingEconomyCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context, draft: authorDraft })).resolves.toEqual(artifact)
    }
    await expect(rebuildTextOpenWorldCraftingEconomyCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context,
      draft: { ...(draft as object), authorContextSelectionHash: '0'.repeat(64) } })).rejects.toThrow('上下文已变化')
  }, 180_000)

  it('人物作者候选完整保留固定身份地点及服务来源，绑定Hash且旧稿往返不变', async () => {
    const f = await npcRuntimeFixture(), context = f.npcRuntimeContext
    const expected = { factions: context.factionDemands, actors: context.actorDemands,
      vendors: context.craftingEconomyCatalog.vendors, requirements: context.contentRequirementManifest.requirements,
      locations: context.regionNarrativePacks.packs.flatMap(pack => pack.locationPlans.map(location => ({ regionKey: pack.regionKey, ...location }))) }
    for (const section of NPC_RUNTIME_REPAIR_SECTIONS_V1) {
      const first = await projectTextOpenWorldNpcRuntimeRepairCandidatesV1({ contextText: f.npcRuntimeContextText, section, page: 0 })
      const rows = [...first.rows]
      for (let page = 1; page * 5 < first.total; page++) rows.push(...(await projectTextOpenWorldNpcRuntimeRepairCandidatesV1({
        contextText: f.npcRuntimeContextText, section, page, expectedContextSelectionHash: first.contextSelectionHash,
      })).rows)
      expect(rows).toHaveLength(first.total)
      expect(first.contextSelectionHash).toBe(context.contextSelectionHash)
      if (section in expected) expect(rows).toEqual(expected[section as keyof typeof expected])
      if (section === 'contract') expect(rows[0]).toMatchObject({ draftVersion: 3, vendorIdentityContract: 'canonical-vendor-owners-v1',
        periodKeys: ['period.dawn', 'period.day', 'period.evening', 'period.night'] })
      await expect(projectTextOpenWorldNpcRuntimeRepairCandidatesV1({ contextText: f.npcRuntimeContextText, section,
        page: Math.max(1, Math.ceil(first.total / 5)) })).rejects.toThrow('页码')
    }
    for (const patch of [{ page: -1 }, { page: 0.5 }, { page: NaN }, { section: 'secret' as 'contract' },
      { expectedContextSelectionHash: '0'.repeat(64) }, { contextText: JSON.stringify({ ...context, contextSelectionHash: '0'.repeat(64) }) }]) {
      await expect(projectTextOpenWorldNpcRuntimeRepairCandidatesV1({ contextText: f.npcRuntimeContextText, section: 'contract', page: 0, ...patch })).rejects.toThrow()
    }
    const artifact = (await executeNpcRuntime(f)).artifacts[0]!.payload as TextOpenWorldNpcRuntimeCatalogV1
    const draft = await projectTextOpenWorldNpcRuntimeCatalogAuthorEditableDraftV1({ artifact, context })
    for (const authorDraft of [draft, { ...(draft as object), authorContextSelectionHash: context.contextSelectionHash }]) {
      await expect(rebuildTextOpenWorldNpcRuntimeCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context, draft: authorDraft })).resolves.toEqual(artifact)
    }
    await expect(rebuildTextOpenWorldNpcRuntimeCatalogFromAuthorEditableDraftV1({ baseArtifact: artifact, context,
      draft: { ...(draft as object), authorContextSelectionHash: '0'.repeat(64) } })).rejects.toThrow('上下文已变化')
  }, 180_000)

  it.each(['p8.catalog.items-rewards', 'p8.catalog.crafting-economy', 'p8.catalog.npc-runtime', 'p9.scene-scripts'] as const)('%s目录作者预检失败无旧输入仍可只读当前Context，严格保留控制链和读取期间CAS', async (taskKey) => {
    const selected = await (async () => {
      if (taskKey === 'p8.catalog.items-rewards') {
        const f = await itemRewardCatalogFixture()
        return { kind: 'items' as const, f, context: f.itemRewardContext }
      }
      if (taskKey === 'p8.catalog.crafting-economy') {
        const f = await craftingEconomyFixture()
        return { kind: 'crafting' as const, f, context: f.craftingEconomyContext }
      }
      if (taskKey === 'p9.scene-scripts') {
        const f = await sceneScriptsFixture()
        return { kind: 'scenes' as const, f, context: f.sceneScriptsContext }
      }
      const f = await npcRuntimeFixture()
      return { kind: 'npcs' as const, f, context: f.npcRuntimeContext }
    })()
    const { kind, f, context } = selected
    const readCandidates = { 'p8.catalog.items-rewards': readTextOpenWorldItemRewardRepairCandidatesV1,
      'p8.catalog.crafting-economy': readTextOpenWorldCraftingEconomyRepairCandidatesV1,
      'p8.catalog.npc-runtime': readTextOpenWorldNpcRuntimeRepairCandidatesV1, 'p9.scene-scripts': readTextOpenWorldSceneScriptsRepairCandidatesV1 }[taskKey]
    const sourceKey = { 'p8.catalog.items-rewards': 'text-open-world.item-reward-catalog-input',
      'p8.catalog.crafting-economy': 'text-open-world.crafting-economy-input', 'p8.catalog.npc-runtime': 'text-open-world.npc-runtime-input', 'p9.scene-scripts': 'text-open-world.scene-scripts-input' }[taskKey]
    const plan = await createTextOpenWorldProductionPlanV1({ buildNumber: f.build.buildNumber,
      controlEpoch: f.build.controlEpoch, briefHash: f.briefRow.briefHash, brief: f.brief })
    const planHash = await hashProductProductionValueV2(plan)
    const contract = {
      version: 1, objective: 'Isolated item author preflight recovery; no historical Context or provider request',
      workflowKind: 'long-running-resumable', runtimeBindingHash: CAPABILITY_HASH,
      permissions: { contextSourceKeys: [sourceKey], writeTargets: [] },
      budget: { maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: 1000, maxOutputTokens: 1000, maxAttemptsPerStep: 1 },
      acceptance: [{ id: 'repair.proof', kind: 'output-present', required: true }],
      verificationPlan: [{ id: 'repair.terminal', kind: 'terminal', verifier: 'isolated-repair-v1', criterionIds: ['repair.proof'] }],
      failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
    }
    const runScope = (key: string) => ({ projectId: f.scope.projectId, worldGroupId: null,
      productProduction: { productBuildId: f.build.id!, buildNumber: f.build.buildNumber,
        controlEpoch: f.build.controlEpoch, planHash, taskKey: key } })
    const root = await createAgentRunV1({ scope: f.scope, productBuildId: f.build.id!, contract: { ...contract, scope: runScope('$root') } })
    let failed = await createAgentRunV1({ scope: f.scope, productBuildId: f.build.id!,
      contract: { ...contract, scope: runScope(taskKey), ownership: { parentRunId: root.run.id, relation: `task:${taskKey}` } } })
    failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'step.scheduled', payload: { stepId: taskKey }, expectedLastSequence: failed.projection.lastSequence })
    failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'step.started', payload: { stepId: taskKey, attempt: 1 }, expectedLastSequence: failed.projection.lastSequence })
    failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'step.failed', payload: { stepId: taskKey, attempt: 1, code: 'task-preflight-failed', retryable: false }, expectedLastSequence: failed.projection.lastSequence })
    failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'run.failed', payload: { code: 'task-preflight-failed', retryable: false }, expectedLastSequence: failed.projection.lastSequence })
    const failure = { taskKey, code: 'task-preflight-failed', detail: 'Isolated old ruleset preflight failure; no frozen input', failureProvenance: {
      runId: failed.run.id, rootRunId: root.run.id, attempt: 1, controlEpoch: f.build.controlEpoch, planHash,
    } }
    await db.productBuilds.update(f.build.id!, { status: 'recovery-required', failureJson: JSON.stringify(failure), planJson: canonicalProductProductionJsonV2(plan), planHash })
    await db.productProductions.update(f.production.id!, { status: 'producing', currentBuildNumber: f.build.buildNumber })
    const input = { scope: f.scope, productionId: f.production.id!, expectedBuildId: f.build.id!, expectedControlEpoch: f.build.controlEpoch, section: 'contract' as const, page: 0 }
    const snapshot = () => Promise.all([db.agentRuns.toArray(), db.agentRunEvents.toArray(), db.productProductionCommands.toArray(), db.productBuildArtifacts.toArray()])
    for (let pair = 0; pair < 2; pair++) {
      for (const status of ['paused', 'resumed'] as const) expect(await setProductProductionPausedV1({ scope: f.scope,
        production: (await db.productProductions.get(f.production.id!))!, build: (await db.productBuilds.get(f.build.id!))!,
      })).toBe(status)
      const build = (await db.productBuilds.get(f.build.id!))!
      expect(build.planHash).toBe(planHash)
      await expect(readCandidates(input)).rejects.toThrow('当前受阻')
      input.expectedControlEpoch = build.controlEpoch
      const before = await snapshot()
      const page = await readCandidates(input)
      expect(page).toMatchObject({ contextSelectionHash: context.contextSelectionHash, section: 'contract', total: 1 })
      expect(await snapshot()).toEqual(before)
    }
    if (kind === 'scenes') {
      const page = await readTextOpenWorldSceneScriptsRepairCandidatesV1({ ...input, section: 'scenes', page: 1 })
      expect(page.rows).toEqual([{ sceneNumber: 2, writingMaterial: await createTextOpenWorldSceneScriptsModelContextV1(
        context, { kind: 'scene', sceneIndex: 1 }) }])
    } else {
      const page = taskKey === 'p8.catalog.items-rewards'
        ? await readTextOpenWorldItemRewardRepairCandidatesV1({ ...input, section: 'requirements', page: 1 })
        : taskKey === 'p8.catalog.crafting-economy'
          ? await readTextOpenWorldCraftingEconomyRepairCandidatesV1({ ...input, section: 'requirements', page: 1 })
          : await readTextOpenWorldNpcRuntimeRepairCandidatesV1({ ...input, section: 'requirements', page: 1 })
      if (!('contentRequirementManifest' in context)) throw new Error('目录夹具缺少内容需求')
      expect(page.rows).toEqual(context.contentRequirementManifest.requirements.slice(5, 10))
    }
    for (const patch of [{ expectedBuildId: f.build.id! + 1 }, { expectedControlEpoch: input.expectedControlEpoch + 1 },
      { scope: { ...f.scope, workId: f.scope.workId! + 1 } }, { expectedContextSelectionHash: '0'.repeat(64) }, { page: 999 }]) {
      await expect(readCandidates({ ...input, ...patch })).rejects.toThrow()
    }
    const controls = await db.productProductionCommands.where('productionId').equals(f.production.id!).toArray()
    const pause = controls.find(row => row.type === 'pause')!
    await db.productProductionCommands.put({ ...pause, status: 'failed' })
    await expect(readCandidates(input)).rejects.toThrow(/暂停\/恢复命令链/)
    await db.productProductionCommands.put(pause)
    const original = (await db.productBuilds.get(f.build.id!))!
    for (const patch of [{ releasedProductReleaseId: 1 }, { planHash: '0'.repeat(64) }, { status: 'paused' as const },
      { failureJson: JSON.stringify({ ...failure, failureProvenance: { ...failure.failureProvenance, runId: root.run.id } }) }]) {
      await db.productBuilds.put({ ...original, ...patch })
      await expect(readCandidates(input)).rejects.toThrow()
    }
    await db.productBuilds.put(original)
    const production = (await db.productProductions.get(f.production.id!))!
    await expect(readTextOpenWorldAuthorRepairPageV1({ ...input, taskKey }, async () => {
      await db.productProductions.update(production.id!, { stateRevision: production.stateRevision + 1 })
      return { rows: [] }
    })).rejects.toThrow('读取期间制作状态已变化')
    await db.productProductions.put(production)
    await expect(readTextOpenWorldAuthorRepairPageV1({ ...input, taskKey }, async () => {
      await db.productProductionCommands.put({ ...pause, status: 'failed' })
      return { rows: [] }
    })).rejects.toThrow(/暂停\/恢复命令链/)
  }, 180_000)

  it.each(['terminal', 'interrupted', 'active', 'candidate', 'raced'] as const)('作者修订候选按当前登记来源分页，拒绝跨作用域、旧epoch、来源变化及非法页码（终态:%s）', async (state) => {
    const interrupted = state !== 'terminal'
    const f = await questFinalizeFixture()
    const plan = await createTextOpenWorldProductionPlanV1({ buildNumber: f.build.buildNumber,
      controlEpoch: f.build.controlEpoch, briefHash: f.briefRow.briefHash, brief: f.brief })
    const planHash = await hashProductProductionValueV2(plan)
    const taskKey = 'p8f.quest-finalize'
    const contract = {
      version: 1, objective: 'Isolated author candidate recovery proof; no provider call',
      workflowKind: 'long-running-resumable', runtimeBindingHash: CAPABILITY_HASH,
      permissions: { contextSourceKeys: ['text-open-world.quest-finalize-input'], writeTargets: [] },
      budget: { maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: 1000, maxOutputTokens: 1000, maxAttemptsPerStep: 1 },
      acceptance: [{ id: 'repair.proof', kind: 'output-present', required: true }],
      verificationPlan: [{ id: 'repair.terminal', kind: 'terminal', verifier: 'isolated-repair-v1', criterionIds: ['repair.proof'] }],
      failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
    }
    const runScope = (key: string) => ({ projectId: f.scope.projectId, worldGroupId: null,
      productProduction: { productBuildId: f.build.id!, buildNumber: f.build.buildNumber,
        controlEpoch: f.build.controlEpoch, planHash, taskKey: key } })
    const root = await createAgentRunV1({ scope: f.scope, productBuildId: f.build.id!,
      contract: { ...contract, scope: runScope('$root') } })
    let failed = await createAgentRunV1({ scope: f.scope, productBuildId: f.build.id!,
      contract: { ...contract, scope: runScope(taskKey), ownership: { parentRunId: root.run.id, relation: `task:${taskKey}` } } })
    failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'step.scheduled', payload: { stepId: taskKey }, expectedLastSequence: failed.projection.lastSequence })
    failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'step.started', payload: { stepId: taskKey, attempt: 1 }, expectedLastSequence: failed.projection.lastSequence })
    const failureCode = interrupted ? 'task-result-unknown' : 'task-draft-rejected'
    if (state === 'candidate') failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'model.responded', payload: { stepId: taskKey, attempt: 1, outputHash: CAPABILITY_HASH },
      expectedLastSequence: failed.projection.lastSequence })
    failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'step.failed', payload: { stepId: taskKey, attempt: 1, code: failureCode, retryable: false },
      expectedLastSequence: failed.projection.lastSequence })
    if (!interrupted) failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'run.failed', payload: { code: failureCode, retryable: false }, expectedLastSequence: failed.projection.lastSequence })
    if (state === 'active') failed = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
      type: 'step.scheduled', payload: { stepId: 'still-active' }, expectedLastSequence: failed.projection.lastSequence })
    const failure = { taskKey, code: failureCode, detail: 'Isolated rejected P8F candidate', failureProvenance: {
      runId: failed.run.id, rootRunId: root.run.id, attempt: 1, controlEpoch: f.build.controlEpoch, planHash,
    } }
    await db.productBuilds.update(f.build.id!, { status: 'recovery-required', failureJson: JSON.stringify(failure),
      planJson: canonicalProductProductionJsonV2(plan), planHash })
    await db.productProductions.update(f.production.id!, { status: 'producing', currentBuildNumber: f.build.buildNumber })
    const input = { scope: f.scope, productionId: f.production.id!, expectedBuildId: f.build.id!,
      expectedControlEpoch: f.build.controlEpoch, section: 'objectives' as const, page: 0 }
    if (interrupted) {
      // Simulate interruption after durable step failure and ledger settlement,
      // before the final Run event. This is isolated evidence, not a model call.
      const usage = { modelCalls: 1, inputTokens: 10, outputTokens: 10, mediaCalls: 0,
        costUsd: null, durationMs: 300000, storageBytes: 0 }
      const ledger = { schema: 'storyforge.product-production-budget-ledger', version: 2,
        rootRunId: root.run.id, rootClaim: null, tasks: {}, attempts: [{ taskKey,
          runId: failed.run.id, attempt: 1, controlEpoch: f.build.controlEpoch,
          idempotencyKey: '', outcome: 'failed', usage, usageKnown: false, errorCode: failureCode }] }
      await db.productBuilds.update(f.build.id!, { budgetLedgerJson: JSON.stringify(ledger) })
      await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow('Run状态为running')
      expect(await setProductProductionPausedV1({ scope: f.scope,
        production: (await db.productProductions.get(f.production.id!))!,
        build: (await db.productBuilds.get(f.build.id!))!,
      })).toBe('paused')
      const pausedBuild = (await db.productBuilds.get(f.build.id!))!
      const pausedProduction = (await db.productProductions.get(f.production.id!))!
      await expect(setProductProductionPausedV1({ scope: f.scope,
        production: pausedProduction, build: pausedBuild,
      })).rejects.toThrow()
      expect((await readAgentRunV1(f.scope, failed.run.id)).run.status).toBe('running')
      if (state === 'raced') {
        const prepared = await preparePausedProductTaskFailureV1({ scope: f.scope,
          production: pausedProduction, build: pausedBuild, failure })
        const commit = () => db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents,
          db.productProductionCommands, db.productBuilds), () => reconcilePausedProductTaskFailureV1({
          scope: f.scope, build: pausedBuild, prepared, budgetLedgerJson: pausedBuild.budgetLedgerJson, now: Date.now(),
        }))
        const control = (await db.productProductionCommands.where('productionId').equals(f.production.id!).toArray())
          .find(row => row.type === 'pause' && row.status === 'succeeded')!
        await db.productProductionCommands.put({ ...control, resultJson: JSON.stringify({
          ...JSON.parse(control.resultJson), resumeState: 'building',
        }) })
        await expect(commit()).rejects.toThrow('命令链在验真后变化')
        expect((await readAgentRunV1(f.scope, failed.run.id)).events).toEqual(failed.events)
        await db.productProductionCommands.put(control)
        const advanced = await appendAgentRunEventV1({ scope: f.scope, runId: failed.run.id,
          type: 'step.scheduled', payload: { stepId: 'concurrent-progress' },
          expectedLastSequence: failed.projection.lastSequence })
        await expect(commit()).rejects.toThrow('Run 或事件在验真后变化')
        expect((await readAgentRunV1(f.scope, failed.run.id)).events).toEqual(advanced.events)
        expect(await db.productBuilds.get(f.build.id!)).toEqual(pausedBuild)
        return
      }
      if (state === 'active' || state === 'candidate') {
        await expect(setProductProductionPausedV1({ scope: f.scope, production: pausedProduction,
          build: pausedBuild, pausedReservationDisposition: 'charge-reservation-upper-bound',
        })).rejects.toThrow(/活动\/候选/)
        expect((await readAgentRunV1(f.scope, failed.run.id)).events).toEqual(failed.events)
        expect(await db.productBuilds.get(f.build.id!)).toEqual(pausedBuild)
        expect(await db.productProductions.get(f.production.id!)).toEqual(pausedProduction)
        return
      }
      const corruptProvenance = (patch: Record<string, unknown>) => JSON.stringify(
        JSON.parse(pausedBuild.failureJson), (key, value) => key === 'failureProvenance' ? { ...value, ...patch } : value)
      for (const patch of [
        { budgetLedgerJson: JSON.stringify({ ...ledger, rootRunId: root.run.id + 1 }) }, { planHash: '0'.repeat(64) },
        { failureJson: corruptProvenance({ attempt: 2 }) },
        { failureJson: corruptProvenance({ controlEpoch: f.build.controlEpoch + 2 }) },
        { failureJson: corruptProvenance({ runId: root.run.id }) },
        { budgetLedgerJson: JSON.stringify({ ...ledger, attempts: [] }) },
      ]) {
        const invalidBuild = { ...pausedBuild, ...patch }
        await db.productBuilds.put(invalidBuild)
        await expect(setProductProductionPausedV1({ scope: f.scope, production: pausedProduction,
          build: invalidBuild, pausedReservationDisposition: 'charge-reservation-upper-bound',
        })).rejects.toThrow()
        expect((await readAgentRunV1(f.scope, failed.run.id)).events).toEqual(failed.events)
        expect(await db.productBuilds.get(f.build.id!)).toEqual(invalidBuild)
        expect(await db.productProductions.get(f.production.id!)).toEqual(pausedProduction)
      }
      await db.productBuilds.put(pausedBuild)
      const pauseReceipt = (await db.productProductionCommands.where('productionId').equals(f.production.id!).toArray())
        .find(row => row.type === 'pause' && row.status === 'succeeded')!
      await db.productProductionCommands.put({ ...pauseReceipt, resultJson: JSON.stringify({
        ...JSON.parse(pauseReceipt.resultJson), resumeState: 'building',
      }) })
      await expect(setProductProductionPausedV1({ scope: f.scope, production: pausedProduction,
        build: pausedBuild, pausedReservationDisposition: 'charge-reservation-upper-bound',
      })).rejects.toThrow(/暂停\/恢复命令链/)
      expect((await readAgentRunV1(f.scope, failed.run.id)).events).toEqual(failed.events)
      expect(await db.productBuilds.get(f.build.id!)).toEqual(pausedBuild)
      await db.productProductionCommands.put(pauseReceipt)
      expect(await setProductProductionPausedV1({ scope: f.scope,
        production: pausedProduction, build: pausedBuild,
        pausedReservationDisposition: 'charge-reservation-upper-bound',
      })).toBe('resumed')
      const closed = await readAgentRunV1(f.scope, failed.run.id)
      expect(closed.run.status).toBe('failed')
      expect(closed.events.slice(0, failed.events.length)).toEqual(failed.events)
      expect(closed.events.slice(failed.events.length).map(row => row.type)).toEqual(['run.failed', 'memory.settlement.recorded'])
      const settledBuild = (await db.productBuilds.get(f.build.id!))!
      expect(JSON.parse(settledBuild.budgetLedgerJson).attempts).toEqual([{ ...ledger.attempts[0],
        usageKnown: true, resolution: 'author-charged-reservation-upper-bound' }])
      const receipts = await db.productProductionCommands.where('productionId').equals(f.production.id!).toArray()
      const result = JSON.parse(receipts.find(row => row.type === 'resume' && row.status === 'succeeded')!.resultJson)
      expect(result.reconciledFailureRun).toMatchObject({ runId: failed.run.id, taskKey,
        controlEpoch: f.build.controlEpoch, attempt: 1, terminalSequence: closed.projection.lastSequence })
      input.expectedControlEpoch = settledBuild.controlEpoch
    }
    const initialReadEpoch = input.expectedControlEpoch
    const before = await Promise.all([db.agentRuns.count(), db.productProductionCommands.count(), db.productBuildArtifacts.count()])
    const page = await readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)
    const demands = buildTextOpenWorldObjectiveFulfillmentDemandsV1(f.questFinalizeContext)
    expect(page.rows).toEqual(demands.slice(0, 5))
    expect(page).toMatchObject({ total: demands.length, pageSize: 5,
      contextSelectionHash: f.questFinalizeContext.contextSelectionHash })
    const second = await readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input, page: 1,
      expectedContextSelectionHash: page.contextSelectionHash })
    expect(second.rows).toEqual(demands.slice(5, 10))
    if (state === 'terminal') {
      const owner = await resolveWorkspaceOwnership(f.scope.projectId)
      const exact = { productionId: input.productionId, buildId: input.expectedBuildId }
      const options = await readMcpProductionBlocker(owner, exact)
      expect(options).toMatchObject({ taskKey, canSupplyDraft: true, accounting: null })
      const current = { ...exact, blockerHash: options.blockerHash }
      const selector = { section: 'objectives', page: 1 }
      // Check that the published operation and its client page numbering
      // expose exactly the registered repair page, under the actual grant.
      const [{ McpApplication }, { McpAuthorWindow }, { prepareMcpGrant }] = await Promise.all([
        import('../../src/lib/storyforge-mcp/application'), import('../../src/lib/storyforge-mcp/author-window'),
        import('../../src/lib/storyforge-mcp/authorization'),
      ])
      const auth = { ...await prepareMcpGrant('workspace-author', f.scope.projectId),
        signal: new AbortController().signal, expiresAt: Date.now() + 30_000 }
      const actor = new McpAuthorWindow()
      const app = new McpApplication(auth, actor, vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
      try {
        const listing = await app.dispatch('storyforge_product_production_repair_candidates', { ...current, ...selector })
        expect(listing.state, JSON.stringify(listing)).toBe('available')
        expect(listing.result).toEqual(second)
      } finally {
        app.dispose()
        actor.close()
      }
      await expect(readMcpProductionRepairCandidates(owner, { ...current, ...selector, section: 'unknown' })).rejects.toThrow(/registered/)
      await expect(readMcpProductionRepairCandidates(owner, { ...current, ...selector, blockerHash: 'f'.repeat(64) })).rejects.toThrow()
      const change = { kind: 'author-edit' as const, authorDraftJson: '{"objectives":[]}', candidates: {
        ...selector, contextSelectionHash: page.contextSelectionHash,
      } }
      const request = { ...current, requestKey: 'inspect-original-quest-repair', change }
      const review = await previewMcpProductionBlocker(owner, request)
      expect(JSON.parse(review.review.draft!)).toEqual({ objectives: [], authorContextSelectionHash: page.contextSelectionHash })
      await expect(previewMcpProductionBlocker(owner, { ...request, change: { ...change,
        candidates: { ...change.candidates, contextSelectionHash: 'f'.repeat(64) },
      } })).rejects.toThrow()
    }
    const allObjectives = f.questFinalizeContext.questSkeletons.objectives
    const lastPage = Math.floor((allObjectives.length - 1) / 5)
    const descriptions = await readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input,
      section: 'objectiveDescriptions', page: lastPage, expectedContextSelectionHash: page.contextSelectionHash })
    expect(descriptions.total).toBe(allObjectives.length)
    expect(descriptions.rows).toEqual(allObjectives.slice(lastPage * 5).map((row, index) => ({
      objectiveNumber: lastPage * 5 + index + 1, ...row,
    })))
    expect(descriptions.total).toBeGreaterThan(demands.length)
    expect(await Promise.all([db.agentRuns.count(), db.productProductionCommands.count(), db.productBuildArtifacts.count()])).toEqual(before)
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input,
      scope: { ...input.scope, workId: input.scope.workId! + 1 } })).rejects.toThrow()
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input, expectedBuildId: f.build.id! + 1 })).rejects.toThrow()
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input, expectedControlEpoch: input.expectedControlEpoch + 1 })).rejects.toThrow()
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input, expectedContextSelectionHash: '0'.repeat(64) })).rejects.toThrow('上下文已变化')
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input, page: 999 })).rejects.toThrow('页码')
    await expect(projectTextOpenWorldQuestFinalizeRepairCandidatesV1({ contextText: f.questFinalizeContextText,
      section: 'secret' as 'objectives', page: 0 })).rejects.toThrow('分类')
    // The actual UI retains the failed Plan across formal pause/resume. The
    // read must prove that lifecycle, without executing or modifying that Plan.
    for (let pair = 0; pair < 2; pair++) {
      for (const expected of ['paused', 'resumed'] as const) {
        expect(await setProductProductionPausedV1({ scope: f.scope,
          production: (await db.productProductions.get(f.production.id!))!,
          build: (await db.productBuilds.get(f.build.id!))!,
        })).toBe(expected)
      }
      const resumed = (await db.productBuilds.get(f.build.id!))!
      expect(resumed.planHash).toBe(planHash)
      expect(JSON.parse(resumed.planJson).controlEpoch).toBe(f.build.controlEpoch)
      expect(resumed.controlEpoch).toBe(initialReadEpoch + (pair + 1) * 2)
      await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow('当前受阻')
      input.expectedControlEpoch = resumed.controlEpoch
      const stableRows = await Promise.all([db.agentRuns.toArray(), db.productProductionCommands.toArray(), db.productBuildArtifacts.toArray()])
      expect(await readTextOpenWorldQuestFinalizeRepairCandidatesV1({ ...input,
        expectedContextSelectionHash: page.contextSelectionHash })).toEqual({ ...page, controlEpoch: resumed.controlEpoch })
      expect(await Promise.all([db.agentRuns.toArray(), db.productProductionCommands.toArray(), db.productBuildArtifacts.toArray()])).toEqual(stableRows)
    }
    const controls = await db.productProductionCommands.where('productionId').equals(f.production.id!).toArray()
    const pause = controls.find(row => row.type === 'pause')!
    for (const patch of [
      { status: 'failed' as const }, { type: 'resolve-blocker' as const }, { workId: pause.workId + 1 },
      { resultJson: JSON.stringify({ ...JSON.parse(pause.resultJson), buildNumber: f.build.buildNumber + 1 }) },
      { resultJson: JSON.stringify({ ...JSON.parse(pause.resultJson), resumeState: 'building' }) },
    ]) {
      await db.productProductionCommands.put({ ...pause, ...patch })
      await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow(/暂停\/恢复命令链/)
    }
    await db.productProductionCommands.put(pause)
    const { id: _pauseId, ...duplicate } = pause
    const duplicateId = await db.productProductionCommands.add({ ...duplicate, commandId: 'duplicate-preview-pause' })
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow(/暂停\/恢复命令链/)
    await db.productProductionCommands.delete(duplicateId)
    const original = (await db.productBuilds.get(f.build.id!))!
    for (const patch of [
      { runId: root.run.id }, { controlEpoch: f.build.controlEpoch + 1 }, { planHash: '0'.repeat(64) },
    ]) {
      await db.productBuilds.update(f.build.id!, { failureJson: JSON.stringify({ ...failure,
        failureProvenance: { ...failure.failureProvenance, ...patch } }) })
      await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow()
    }
    await db.productBuilds.put({ ...original, failureJson: JSON.stringify({ taskKey,
      code: 'task-draft-rejected', detail: 'Missing native provenance' }) })
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow()
    await db.productBuilds.put({ ...original, releasedProductReleaseId: 1 })
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow('当前受阻')
    await db.productBuilds.put(original)
    const productionBefore = (await db.productProductions.get(f.production.id!))!
    await db.productProductions.update(f.production.id!, { controlEpoch: original.controlEpoch + 1 })
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow('当前受阻')
    await db.productProductions.put(productionBefore)
    await db.productBuilds.update(f.build.id!, { planHash: '0'.repeat(64) })
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow('身份不闭合')
    await db.productBuilds.put({ ...original, failureJson: JSON.stringify({ taskKey: 'p9.scene-compile' }) })
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow('当前受阻')
    await db.productBuilds.put({ ...original, status: 'paused' })
    await expect(readTextOpenWorldQuestFinalizeRepairCandidatesV1(input)).rejects.toThrow('当前受阻')
  }, 180_000)

  it('localized quest labels preserve the original language, draft and action identities on replay', async () => {
    const { prepareProjectCopyLocale, projectCopyTranslator } = await import('../../src/i18n/project-copy')
    const input = await questFinalizeFixture()
    const context = input.questFinalizeContext
    const legacy = await executeQuestFinalize(input)
    const original = legacy.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1
    expect(original).not.toHaveProperty('compiledLabelLocale')
    for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
      await prepareProjectCopyLocale(locale)
      const result = await executeQuestFinalize(input, questFinalizeRunner(), locale)
      const artifacts = {
        questDesignDocuments: result.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
        directorDecks: result.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1,
      }
      const doc = artifacts.questDesignDocuments
      if (locale === 'zh-CN') expect(doc).toEqual(original)
      else expect(doc.compiledLabelLocale).toBe(locale)
      expect(doc.actions.map(row => row.key)).toEqual(original.actions.map(row => row.key))
      expect(doc.actions.find(row => row.key === 'action.system.settle-director')?.label)
        .toBe(projectCopyTranslator(locale).text('/source_2e488385970ac2e4e5350d18'))
      await prepareProjectCopyLocale(locale === 'fr' ? 'de' : 'fr')
      const draft = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts, context })
      await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({
        baseArtifacts: artifacts, context, draft: { ...(draft as object), authorContextSelectionHash: context.contextSelectionHash },
      })).resolves.toEqual(artifacts)
      const forged = structuredClone(artifacts)
      forged.questDesignDocuments.compiledLabelLocale = locale === 'de' ? 'fr' : 'de'
      await rehashOwnArtifactV1(forged.questDesignDocuments, 'questDesignDocumentsHash')
      forged.directorDecks.questDesignDocumentsHash = forged.questDesignDocuments.questDesignDocumentsHash
      await rehashOwnArtifactV1(forged.directorDecks, 'directorDecksHash')
      await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: forged, context })).rejects.toThrow()
    }
  }, 180_000)

  it('P8F作者完整稿在零模型预算下经正式协议签收，真实调用与篡改仍拒绝', async () => {
    const input = await questFinalizeFixture()
    const requirementKey = input.task.capabilityRequirementKeys[0]!
    const identity = {
      requirementKey, adapterId: 'configured-text.v1' as const, adapterVersion: 1 as const,
      provider: 'test', model: 'test-model', endpointOrigin: 'https://example.invalid',
      executionConfigHash: await hashProductProductionValueV2({ schema: 'test.p8f-author-settings', version: 1 }),
      executionLocation: 'browser-direct' as const, credentialSource: 'existing-ai-config' as const,
      credentialPresent: true as const,
    }
    const capabilityHash = await hashProductProductionValueV2(identity)
    const receiptBody = { schema: 'storyforge.provider-binding-receipt' as const, version: 1 as const,
      ...identity, capabilityHash, boundAt: NOW }
    const receipt = { ...receiptBody, receiptHash: await hashProductProductionValueV2(receiptBody) }
    if (!input.task.skillId) throw new Error('作者完整稿测试必须绑定正式任务 Skill')
    const response = await questFinalizeRunner()({
      projectId: input.scope.projectId, requirementKey, expectedCapabilityHash: capabilityHash,
      category: input.task.skillId, system: '', contextText: input.questFinalizeContextText,
      maximumOutputTokens: input.task.budgetReservation.outputTokens, signal: new AbortController().signal,
    })
    const draft = { ...JSON.parse(response.output), authorContextSelectionHash: input.questFinalizeContext.contextSelectionHash }
    const raw: string[] = []
    let providerCalls = 0
    const executor = createTextOpenWorldProductionExecutorV1({
      production: input.production, brief: input.brief, textCapabilityReceipt: receipt,
      modelTransport: async () => { providerCalls++; throw new Error('must not dispatch') },
    })
    const execution: Parameters<typeof executor>[0] = {
      scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
      buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
      planHash: input.planHash, task: input.task, attempt: 2,
      attemptBudgetReservation: { modelCalls: 0, inputTokens: 0, outputTokens: 0,
        mediaCalls: 0, maximumCostUsd: 0, durationMs: 0, storageBytes: 0 },
      idempotencyKey: await hashProductProductionValueV2('p8f-author-zero-provider-budget'),
      contextText: input.questFinalizeContextText, authorDraftJson: JSON.stringify(draft),
      inputArtifacts: [], capabilityBindings: [{ requirementKey, bindingHash: capabilityHash, adapterId: 'configured-text.v1' }],
      onModelOutput: async output => { raw.push(output) }, authorResolution: null, signal: new AbortController().signal,
    }
    const result = await executor(execution)
    expect(providerCalls).toBe(0)
    expect(raw).toEqual([execution.authorDraftJson])
    expect(result.usage).toMatchObject({ modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0 })
    expect(result.artifacts.map(artifact => artifact.artifactKey)).toEqual([
      'text-open-world.quest-design-documents', 'text-open-world.director-decks',
    ])
    expect(result.artifacts.every(artifact => (artifact.rights as Record<string, unknown>).origin === 'author-revised-model-draft')).toBe(true)
    await validateTextOpenWorldQuestFinalizeArtifactsV1({ context: input.questFinalizeContext, artifacts: {
      questDesignDocuments: result.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: result.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1,
    } })
    for (const rejected of ['{}', JSON.stringify({ ...draft, authorContextSelectionHash: '0'.repeat(64) })]) {
      await expect(executor({ ...execution, authorDraftJson: rejected })).rejects.toMatchObject({
        name: 'ProductProductionDraftRejectedErrorV1', usage: expect.objectContaining({ modelCalls: 0, inputTokens: 0, outputTokens: 0 }),
      })
      expect(raw[raw.length - 1]).toBe(rejected)
    }
    const tampered = JSON.stringify({ ...input.questFinalizeContext, contextSelectionHash: '0'.repeat(64) })
    const beforeTamper = raw.length
    await expect(executor({ ...execution, contextText: tampered })).rejects.toThrow()
    expect(raw).toHaveLength(beforeTamper)
    await expect(executor({ ...execution, authorDraftJson: undefined })).rejects.toThrow(/没有剩余模型调用授权/)
    expect(raw).toHaveLength(beforeTamper)
    expect(providerCalls).toBe(0)
  }, 210_000)

  it('v7正式合同逐项绑定真实操作并保持候选重建与篡改拒绝', async () => {
    const input = await questFinalizeFixture()
    expect(input.questFinalizeContext.objectiveEvidenceContract).toBe('action-paths-v2')
    const contextOnlyBudget = estimateTokens(input.questFinalizeContextText)
    await expect(readTextOpenWorldQuestFinalizeInputContextV1({
      projectId: input.scope.projectId, scope: input.scope,
      productProductionId: input.production.id!, productBuildId: input.build.id!,
      inputBudgetTokens: contextOnlyBudget,
    })).resolves.toBeDefined()
    let rejectedCalls = 0
    await expect(executeQuestFinalize({ ...input, task: { ...input.task,
      budgetReservation: { ...input.task.budgetReservation, inputTokens: contextOnlyBudget },
    } }, async () => { rejectedCalls++; throw new Error('fixture after admission') })).rejects.toThrow('fixture after admission')
    expect(rejectedCalls).toBe(1)
    const legacyContext = structuredClone(input.questFinalizeContext)
    delete legacyContext.mainlineRecognitionContract
    delete legacyContext.objectiveEvidenceContract
    await rehashOwnArtifactV1(legacyContext, 'contextSelectionHash')
    let legacySystem = ''
    await expect(executeQuestFinalize({ ...input, questFinalizeContext: legacyContext,
      questFinalizeContextText: JSON.stringify(legacyContext),
    }, async request => { legacySystem = request.system; throw new Error('capture legacy prompt') })).rejects.toThrow('capture legacy prompt')
    let draft: any
    const runner = questFinalizeRunner()
    const result = await executeQuestFinalize(input, async request => {
      expect(request.system).toContain('"version":7')
      expect(request.system).not.toContain('fulfillmentSelections:{version:1')
      const encoded = request.system.match(/<objective-fulfillment-demands>(.*?)<\/objective-fulfillment-demands>/s)![1]!
      const table = JSON.parse(encoded)
      const expanded = table.rows.map((values: unknown[]) => {
        const objective = Object.fromEntries(table.objectiveFields.map((key: string, index: number) => [key, values[index]]))
        objective.candidates = objective.candidates.map((candidate: unknown[]) => Object.fromEntries(
          table.candidateFields.flatMap((key: string, index: number) => candidate[index] === null ? [] : [[key, candidate[index]]])))
        return objective
      })
      expect(expanded).toEqual(buildTextOpenWorldObjectiveFulfillmentDemandsV1(input.questFinalizeContext))
      expect(estimateTokens(encoded)).toBeLessThan(estimateTokens(canonicalProductProductionJsonV2(expanded)))
      const storyText = request.system.match(/<story-consequence-demands>(.*?)<\/story-consequence-demands>/s)![1]!
      const story = JSON.parse(storyText)
      const restored = story.rows.map((values: unknown[]) => {
        const demand = Object.fromEntries(story.fields.map((key: string, index: number) => [key, values[index]]))
        demand.targetCandidates = story.candidateSets[demand.targetCandidateSet].map((values: unknown[]) =>
          Object.fromEntries(story.candidateFields.map((key: string, index: number) => [key, values[index]])))
        delete demand.targetCandidateSet
        return demand
      })
      const legacyStory = legacySystem.match(/<story-consequence-demands>(.*?)<\/story-consequence-demands>/s)![1]!
      expect(restored).toEqual(JSON.parse(legacyStory))
      expect(estimateTokens(storyText)).toBeLessThan(estimateTokens(legacyStory))
      const response = await runner(request); draft = JSON.parse(response.output); return response
    })
    const artifacts = { questDesignDocuments: result.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: result.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1 }
    expect(artifacts.questDesignDocuments.governance.actionPathEvidenceReady).toBe(true)
    expect(artifacts.questDesignDocuments.fulfillmentSelections!.version).toBe(2)
    const projected = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts, context: input.questFinalizeContext })
    expect(projected).toMatchObject({ version: 7, fulfillmentSelections: draft.fulfillmentSelections })
    const boundDraft = { ...(projected as object), authorContextSelectionHash: input.questFinalizeContext.contextSelectionHash }
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: artifacts,
      context: input.questFinalizeContext, draft: boundDraft })).resolves.toEqual(artifacts)
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: artifacts,
      context: input.questFinalizeContext, draft: { ...boundDraft, authorContextSelectionHash: '0'.repeat(64) } }))
      .rejects.toThrow('上下文已变化')
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: artifacts, context: input.questFinalizeContext, draft: projected })).resolves.toEqual(artifacts)
    await expect(executeQuestFinalize(input, async request => ({ output: JSON.stringify({ ...draft, version: 5 }), bindingReceipt: bindingReceipt(request.requirementKey), usage: null })))
      .rejects.toThrow('draft v7')
    const forged = structuredClone(artifacts)
    delete forged.questDesignDocuments.governance.actionPathEvidenceReady
    await rehashOwnArtifactV1(forged.questDesignDocuments, 'questDesignDocumentsHash')
    forged.directorDecks.questDesignDocumentsHash = forged.questDesignDocuments.questDesignDocumentsHash
    await rehashOwnArtifactV1(forged.directorDecks, 'directorDecksHash')
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: forged, context: input.questFinalizeContext })).rejects.toThrow()
  }, 210_000)

  it('主线认可正式选择生成一次性目标后果，旧v6保留且不能篡改阵营或跳过操作', async () => {
    const input = await questFinalizeFixture()
    const context = input.questFinalizeContext
    const candidate = buildTextOpenWorldMainlineRecognitionCandidatesV1(context)[0]!
    expect(candidate).toBeDefined()
    const selection = { objectiveNumber: candidate.objectiveNumber, factionNumbers: [candidate.factions[0]!.factionNumber] }
    const run: TextOpenWorldQuestFinalizeModelRunnerV1 = async request => {
      const response = await questFinalizeRunner()(request), draft = JSON.parse(response.output)
      if (draft.version === 7) draft.mainlineRecognitionSelections = [selection]
      return { ...response, output: JSON.stringify(draft) }
    }
    const result = await executeQuestFinalize(input, run)
    const artifacts = { questDesignDocuments: result.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: result.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1 }
    const objective = artifacts.questDesignDocuments.objectives[candidate.objectiveNumber - 1]!
    const effectKey = `effect.recognition.${objective.key}.${candidate.factions[0]!.factionKey}`
    expect(artifacts.questDesignDocuments.effects.find(row => row.key === effectKey))
      .toMatchObject({ operation: 'change-faction-affinity', payload: { factionKey: candidate.factions[0]!.factionKey, amount: 10 } })
    const owner = artifacts.questDesignDocuments.actions.find(row => row.key === objective.completionActionKey)!
    expect(owner.successEffectKeys).toEqual([`effect.complete.${objective.key}`, effectKey])
    expect(owner.requirementConditionKeys).toEqual(expect.arrayContaining([
      `condition.fulfillment.${objective.key}.operations`, `condition.recognition.${objective.key}.unclaimed`,
    ]))
    const draft = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts, context })
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: artifacts, context, draft })).resolves.toEqual(artifacts)
    const legacy = structuredClone(context); delete legacy.mainlineRecognitionContract
    await rehashOwnArtifactV1(legacy, 'contextSelectionHash')
    const old = await executeQuestFinalize({ ...input, questFinalizeContext: legacy, questFinalizeContextText: JSON.stringify(legacy) }, run)
    const oldArtifacts = { questDesignDocuments: old.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: old.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1 }
    expect(oldArtifacts.questDesignDocuments.effects.some(row => row.key.startsWith('effect.recognition.'))).toBe(false)
    const oldDraft = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts: oldArtifacts, context: legacy })
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: oldArtifacts, context: legacy, draft: oldDraft })).resolves.toEqual(oldArtifacts)
    for (const mutate of [
      (draft: any) => { draft.version = 6; delete draft.mainlineRecognitionSelections },
      (draft: any) => { draft.mainlineRecognitionSelections[0].factionNumbers = [999] },
      (draft: any) => { draft.mainlineRecognitionSelections[0].objectiveNumber = context.questSkeletons.objectives.length },
      (draft: any) => { const row = draft.fulfillmentSelections.objectives.find((row: any) => row.objectiveNumber === candidate.objectiveNumber); row.anyActionGroups = []; row.groupItems = [] },
    ]) {
      await expect(executeQuestFinalize(input, async request => {
        const response = await run(request), draft = JSON.parse(response.output); mutate(draft); return { ...response, output: JSON.stringify(draft) }
      })).rejects.toThrow()
    }
    const forged = structuredClone(artifacts)
    const effect = forged.questDesignDocuments.effects.find(row => row.key === effectKey)!
    if (effect.operation === 'change-faction-affinity') effect.payload.amount = 99
    await rehashOwnArtifactV1(forged.questDesignDocuments, 'questDesignDocumentsHash')
    forged.directorDecks.questDesignDocumentsHash = forged.questDesignDocuments.questDesignDocumentsHash
    await rehashOwnArtifactV1(forged.directorDecks, 'directorDecksHash')
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: forged, context })).rejects.toThrow()
  }, 180_000)

  it('v5保留跨任务奖励已持有的唯一物品，拒绝新请求降级并保持旧v4封存定义不变', async () => {
    const input = await questFinalizeFixture()
    delete input.questFinalizeContext.mainlineRecognitionContract
    delete input.questFinalizeContext.objectiveEvidenceContract
    await rehashOwnArtifactV1(input.questFinalizeContext, 'contextSelectionHash')
    input.questFinalizeContextText = JSON.stringify(input.questFinalizeContext)
    let draft: any
    const runner = questFinalizeRunner()
    const result = await executeQuestFinalize(input, async request => {
      expect(request.system).toContain('"version":5')
      const response = await runner(request)
      draft = JSON.parse(response.output)
      return response
    })
    const artifacts = {
      questDesignDocuments: result.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: result.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1,
    }
    const uniqueKeys = new Set(input.questFinalizeContext.itemRewardCatalog.items.filter(item => item.unique).map(item => item.key))
    const rewardGrantsOf = (documents: TextOpenWorldQuestDesignDocumentsV1) => documents.effects
      .filter((effect): effect is Extract<typeof effect, { operation: 'grant-item' }> => effect.operation === 'grant-item'
        && effect.key.startsWith('effect.reward.'))
    const rewardGrants = rewardGrantsOf(artifacts.questDesignDocuments)
    expect(artifacts.questDesignDocuments.uniqueRewardGrantPolicy).toBe('preserve-held-v1')
    expect(rewardGrants.filter(effect => uniqueKeys.has(effect.payload.itemKey)).length).toBeGreaterThan(0)
    expect(rewardGrants.filter(effect => uniqueKeys.has(effect.payload.itemKey))
      .every(effect => effect.payload.quantity === 1 && effect.payload.ifAbsent === true)).toBe(true)
    expect(rewardGrants.filter(effect => !uniqueKeys.has(effect.payload.itemKey))
      .every(effect => effect.payload.ifAbsent === undefined)).toBe(true)

    const legacyContext = structuredClone(input.questFinalizeContext)
    delete legacyContext.uniqueRewardGrantContract
    delete legacyContext.mainlineRecognitionContract
    delete legacyContext.objectiveEvidenceContract
    await rehashOwnArtifactV1(legacyContext, 'contextSelectionHash')
    const legacyDraft = { ...structuredClone(draft), version: 4 }
    const legacyResult = await executeQuestFinalize({ ...input, questFinalizeContext: legacyContext,
      questFinalizeContextText: JSON.stringify(legacyContext),
    }, async request => ({ output: JSON.stringify(legacyDraft), bindingReceipt: bindingReceipt(request.requirementKey), usage: null }))
    const legacyArtifacts = {
      questDesignDocuments: legacyResult.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: legacyResult.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1,
    }
    const original = canonicalProductProductionJsonV2(legacyArtifacts)
    expect(legacyArtifacts.questDesignDocuments.uniqueRewardGrantPolicy).toBeUndefined()
    expect(rewardGrantsOf(legacyArtifacts.questDesignDocuments).every(effect => effect.payload.ifAbsent === undefined)).toBe(true)
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: legacyArtifacts, context: legacyContext }))
      .resolves.toEqual(legacyArtifacts)
    const projected = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts: legacyArtifacts, context: legacyContext })
    expect(projected).toMatchObject({ version: 4 })
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({
      baseArtifacts: legacyArtifacts, context: legacyContext, draft: projected,
    })).resolves.toEqual(legacyArtifacts)
    const upgraded = await rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({
      baseArtifacts: legacyArtifacts, context: legacyContext, draft: { ...legacyDraft, version: 5 },
    })
    expect(upgraded.questDesignDocuments.effects).toEqual(artifacts.questDesignDocuments.effects)
    expect(canonicalProductProductionJsonV2(legacyArtifacts)).toBe(original)
    await expect(executeQuestFinalize(input, async request => ({
      output: JSON.stringify(legacyDraft), bindingReceipt: bindingReceipt(request.requirementKey), usage: null,
    }))).rejects.toThrow('必须使用draft v5')
    const forged = structuredClone(artifacts)
    forged.questDesignDocuments.uniqueRewardGrantPolicy = 'ignore-uniqueness' as never
    await rehashOwnArtifactV1(forged.questDesignDocuments, 'questDesignDocumentsHash')
    forged.directorDecks.questDesignDocumentsHash = forged.questDesignDocuments.questDesignDocumentsHash
    await rehashOwnArtifactV1(forged.directorDecks, 'directorDecksHash')
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: forged, context: input.questFinalizeContext }))
      .rejects.toThrow('被篡改')
    const invalidContext = { ...input.questFinalizeContext, uniqueRewardGrantContract: 'ignore-uniqueness' as never }
    await rehashOwnArtifactV1(invalidContext, 'contextSelectionHash')
    await expect(executeQuestFinalize({ ...input, questFinalizeContext: invalidContext,
      questFinalizeContextText: JSON.stringify(invalidContext),
    })).rejects.toThrow('唯一物品奖励合同')
  }, 210_000)

  it('固定任务必须显式绑定实际操作与物料，拒绝跳过制作、消耗关键证物和越界结局证据', async () => {
    const input = await questFinalizeFixture()
    delete input.questFinalizeContext.mainlineRecognitionContract
    delete input.questFinalizeContext.objectiveEvidenceContract
    await rehashOwnArtifactV1(input.questFinalizeContext, 'contextSelectionHash')
    input.questFinalizeContextText = JSON.stringify(input.questFinalizeContext)
    let draft: any
    const runner = questFinalizeRunner({ settledRepairs: true })
    const result = await executeQuestFinalize(input, async request => {
      const response = await runner(request)
      draft = JSON.parse(response.output)
      return response
    })
    const artifacts = {
      questDesignDocuments: result.artifacts.find(row => row.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: result.artifacts.find(row => row.artifactKey === 'text-open-world.director-decks')!.payload as TextOpenWorldDirectorDecksV1,
    }
    expect(artifacts.questDesignDocuments.governance.fixedObjectiveFulfillmentReady).toBe(true)
    const projected = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts, context: input.questFinalizeContext })
    expect(projected).toMatchObject({ version: 5, fulfillmentSelections: draft.fulfillmentSelections, itemAcquisitionSelections: [] })
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: artifacts, context: input.questFinalizeContext, draft: projected })).resolves.toEqual(artifacts)
    const reject = async (mutate: (candidate: any) => void, error: RegExp) => {
      const candidate = structuredClone(draft); mutate(candidate)
      await expect(executeQuestFinalize(input, async request => ({
        output: JSON.stringify(candidate), bindingReceipt: bindingReceipt(request.requirementKey), usage: null,
      }))).rejects.toThrow(error)
    }
    const demands = buildTextOpenWorldObjectiveFulfillmentDemandsV1(input.questFinalizeContext)
    const craft = demands.find(item => item.candidates.some(candidate => candidate.kind === 'recipe'))!
    const craftContext = structuredClone(input.questFinalizeContext)
    craftContext.questSkeletons.objectives[craft.objectiveNumber - 1]!.playerIntent = 'craft'
    const skippedCraft = structuredClone(draft.fulfillmentSelections)
    skippedCraft.objectives.find((row: any) => row.objectiveNumber === craft.objectiveNumber).anyActionGroups = []
    expect(() => parseTextOpenWorldQuestFulfillmentSelectionsV1(skippedCraft, craftContext)).toThrow('不能跳过实际操作')
    const criticalNumber = input.questFinalizeContext.itemRewardCatalog.items.findIndex(item => item.critical) + 1
    expect(criticalNumber).toBeGreaterThan(0)
    await reject(candidate => { candidate.fulfillmentSelections.interactions[0].consumedItems = [{ itemNumber: criticalNumber, quantity: 1 }] }, /不能消耗关键物品/)
    await reject(candidate => { candidate.fulfillmentSelections.endings[1].requiredInteractionNumbers = [999] }, /越界/)
    await reject(candidate => { delete candidate.fulfillmentSelections }, /字段不精确/)
    await reject(candidate => { candidate.version = 2; delete candidate.fulfillmentSelections }, /必须使用draft v3/)
    await reject(candidate => { candidate.version = 3; delete candidate.itemAcquisitionSelections }, /必须使用draft v4/)
    // Frozen v3 graphs remain byte-compatible and do not acquire new grants.
    const v3Context = structuredClone(input.questFinalizeContext)
    delete v3Context.itemAcquisitionContract
    delete v3Context.uniqueRewardGrantContract
    delete v3Context.mainlineRecognitionContract
    delete v3Context.objectiveEvidenceContract
    await rehashOwnArtifactV1(v3Context, 'contextSelectionHash')
    const v3Draft = structuredClone(draft)
    v3Draft.version = 3
    delete v3Draft.itemAcquisitionSelections
    const v3Result = await executeQuestFinalize({ ...input, questFinalizeContext: v3Context,
      questFinalizeContextText: JSON.stringify(v3Context),
    }, async request => ({ output: JSON.stringify(v3Draft), bindingReceipt: bindingReceipt(request.requirementKey), usage: null }))
    const v3Artifacts = {
      questDesignDocuments: v3Result.artifacts[0]!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: v3Result.artifacts[1]!.payload as TextOpenWorldDirectorDecksV1,
    }
    expect(v3Artifacts.questDesignDocuments).not.toHaveProperty('itemAcquisitionSelections')
    // Only v5 reward grants acquire the preservation policy; legacy runtime definitions stay unchanged.
    expect(v3Artifacts.questDesignDocuments.effects).toEqual(artifacts.questDesignDocuments.effects.map(effect => {
      if (effect.operation !== 'grant-item' || !effect.key.startsWith('effect.reward.')) return effect
      const { ifAbsent: _ifAbsent, ...payload } = effect.payload
      return { ...effect, payload }
    }))
    expect(await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts: v3Artifacts, context: v3Context })).toMatchObject({ version: 3 })
    const incompleteContext = structuredClone(input.questFinalizeContext)
    delete incompleteContext.questLifecycleContract
    await rehashOwnArtifactV1(incompleteContext, 'contextSelectionHash')
    await expect(executeQuestFinalize({
      ...input, questFinalizeContext: incompleteContext, questFinalizeContextText: JSON.stringify(incompleteContext),
    }, async request => ({ output: JSON.stringify(draft), bindingReceipt: bindingReceipt(request.requirementKey), usage: null })))
      .rejects.toThrow('固定任务操作证据需要完整的受治理')
  }, 180_000)

  it('任务绑定被动技能时保留定义引用，不生成不存在的战斗支持行动', async () => {
    const input = await questFinalizeFixture()
    const context = structuredClone(input.questFinalizeContext)
    const skill = context.progressionCatalogs.skills.find(row => row.fulfilledRequirementKeys.length > 0)!
    expect(skill).toBeDefined()
    skill.activation = 'passive'
    skill.resourceCost = 0
    skill.cooldownTurns = 0
    const chain = [
      [context.progressionCatalogs, 'progressionCatalogsHash'],
      [context.enemyEncounterCatalog, 'enemyEncounterCatalogHash'],
      [context.itemRewardCatalog, 'itemRewardCatalogHash'],
      [context.craftingEconomyCatalog, 'craftingEconomyCatalogHash'],
      [context.npcRuntimeCatalog, 'npcRuntimeCatalogHash'],
    ] as const
    const hashes = new Map<string, string>()
    for (const [artifact, hashKey] of chain) {
      const row = artifact as unknown as Record<string, unknown>
      for (const [key, value] of hashes) if (key in row) row[key] = value
      await rehashOwnArtifactV1(row, hashKey)
      hashes.set(hashKey, row[hashKey] as string)
    }
    await rehashOwnArtifactV1(context, 'contextSelectionHash')
    const result = await executeQuestFinalize({ ...input, questFinalizeContext: context, questFinalizeContextText: JSON.stringify(context) })
    const artifact = result.artifacts.find(row => row.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1
    const objectives = artifact.objectives.filter(row => row.boundDefinitionKeys.includes(skill.key))
    expect(objectives.length).toBeGreaterThan(0)
    expect(artifact.catalogBindings.skills.find(row => row.skillKey === skill.key)?.actionKey).toBeNull()
    expect(objectives.every(row => !row.supportActionKeys.includes(`action.combat.${skill.key}`))).toBe(true)
    expect(artifact.objectives.every(row => row.supportActionKeys.every(key => artifact.actions.some(action => action.key === key)))).toBe(true)
  }, 210_000)

  it('显式收口未绑定的故事后果方向与目录目标，不猜测人物或把证物替换为货币', async () => {
    const input = await questFinalizeFixture()
    const context = structuredClone(input.questFinalizeContext)
    // Frozen draft v2 remains replayable; fresh contexts require v4.
    delete context.objectiveFulfillmentContract
    delete context.itemAcquisitionContract
    delete context.uniqueRewardGrantContract
    delete context.mainlineRecognitionContract
    delete context.objectiveEvidenceContract
    const plans = context.significantThreads.stages.flatMap(stage => stage.localConsequencePlans)
    Object.assign(plans[0]!, { kind: 'npc-attitude', direction: 'change', targetSemanticKey: 'actor.significant.unresolved' })
    Object.assign(plans[1]!, { kind: 'faction-affinity', direction: 'increase', targetSemanticKey: 'faction.significant.unresolved' })
    Object.assign(plans[2]!, { kind: 'regional-state', direction: 'change' })
    Object.assign(plans[3]!, { kind: 'resource', direction: 'increase', targetSemanticKey: 'player.inventory' })
    const resourceStage = context.significantThreads.stages.find(stage => stage.localConsequencePlans.includes(plans[3]!))!
    const storyQuest = context.questSkeletons.quests.find(quest => quest.storylineKey === resourceStage.threadKey)!
    const storyObjective = context.questSkeletons.objectives.find(objective => objective.questKey === storyQuest.key)!
    const evidenceRequirement = context.contentRequirementManifest.requirements.find(requirement => requirement.kind === 'item')!
    evidenceRequirement.consumerRefs.push({ kind: 'quest-objective', consumerKey: storyObjective.key })
    storyObjective.requirementKeys.push(evidenceRequirement.key)
    // This fixture supplies a coherent upstream chain; production never rewrites accepted P6 artifacts.
    const chain = [
      [context.significantThreads, 'significantThreadsHash'],
      [context.regionNarrativePacks, 'regionNarrativePacksHash'],
      [context.questSkeletons, 'questSkeletonsHash'],
      [context.contentRequirementManifest, 'contentRequirementManifestHash'],
      [context.progressionCatalogs, 'progressionCatalogsHash'],
      [context.enemyEncounterCatalog, 'enemyEncounterCatalogHash'],
      [context.itemRewardCatalog, 'itemRewardCatalogHash'],
      [context.craftingEconomyCatalog, 'craftingEconomyCatalogHash'],
      [context.npcRuntimeCatalog, 'npcRuntimeCatalogHash'],
      [context.mapInteractionCatalog, 'mapInteractionCatalogHash'],
    ] as const
    const hashes = new Map<string, string>()
    for (const [artifact, hashKey] of chain) {
      const row = artifact as unknown as Record<string, unknown>
      for (const [key, value] of hashes) if (key in row) row[key] = value
      await rehashOwnArtifactV1(row, hashKey)
      hashes.set(hashKey, row[hashKey] as string)
    }
    await rehashOwnArtifactV1(context, 'contextSelectionHash')
    const changedInput = { ...input, questFinalizeContext: context, questFinalizeContextText: JSON.stringify(context) }
    let capturedDraft: Record<string, unknown> = {}
    const runModel: TextOpenWorldQuestFinalizeModelRunnerV1 = async request => {
      const result = await questFinalizeRunner()(request)
      expect(request.system).toContain('consequenceSelections')
      const candidateText = request.system.split('<story-consequence-demands>')[1]!.split('</story-consequence-demands>')[0]!
      const demands = JSON.parse(candidateText) as Array<{
        consequenceNumber: number
        allowedDirections: string[]
        targetCandidates: Array<{ candidateNumber: number; kind: string; key: string }>
      }>
      capturedDraft = {
        ...JSON.parse(result.output), version: 2,
        consequenceSelections: demands.map((demand, index) => ({
          consequenceNumber: demand.consequenceNumber,
          direction: index === 0 ? 'decrease' : demand.allowedDirections[0],
          targetCandidateNumbers: [index === 3
            ? demand.targetCandidates.find(candidate => candidate.kind === 'item')!.candidateNumber
            : demand.targetCandidates[0]!.candidateNumber],
        })),
      }
      return { ...result, output: JSON.stringify(capturedDraft) }
    }
    const result = await executeQuestFinalize(changedInput, runModel)
    const artifacts = {
      questDesignDocuments: result.artifacts.find(row => row.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1,
      directorDecks: result.artifacts.find(row => row.artifactKey === 'text-open-world.director-decks')!.payload as TextOpenWorldDirectorDecksV1,
    }
    const outcomes = artifacts.questDesignDocuments.storyOutcomeBindings!
    const effectsFor = (key: string) => artifacts.questDesignDocuments.effects.filter(effect => outcomes
      .find(binding => binding.consequencePlanKey === key)!.effectKeys.includes(effect.key))
    expect(effectsFor(plans[0]!.key)[0]).toMatchObject({ operation: 'set-story-modifier', payload: { value: -5 } })
    expect(effectsFor(plans[1]!.key)[0]).toMatchObject({ operation: 'change-faction-affinity' })
    expect(effectsFor(plans[2]!.key)[0]).toMatchObject({ operation: 'change-region-state', payload: { state: `story-outcome.change.${plans[2]!.magnitude}` } })
    expect(effectsFor(plans[3]!.key)[0]).toMatchObject({ operation: 'grant-item', payload: { quantity: 1, ifAbsent: true } })
    expect(context.significantThreads.stages.flatMap(stage => stage.localConsequencePlans)[0]!.direction).toBe('change')
    const projected = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts, context })
    expect(projected).toMatchObject({ version: 2, consequenceSelections: capturedDraft.consequenceSelections })
    await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: artifacts, context, draft: projected }))
      .resolves.toEqual(artifacts)
    const rejected = async (change: (draft: Record<string, unknown>) => void) => {
      const draft = structuredClone(capturedDraft); change(draft)
      await expect(executeQuestFinalize(changedInput, async request => ({
        output: JSON.stringify(draft), bindingReceipt: bindingReceipt(request.requirementKey), usage: null,
      }))).rejects.toThrow(/consequenceSelections|后果|字段不精确/)
    }
    await rejected(draft => { delete draft.consequenceSelections })
    await rejected(draft => { (draft.consequenceSelections as Array<{ direction: string }>)[0]!.direction = 'change' })
    await rejected(draft => { (draft.consequenceSelections as Array<{ targetCandidateNumbers: number[] }>)[0]!.targetCandidateNumbers = [999] })
    await rejected(draft => { (draft.consequenceSelections as Array<{ consequenceNumber: number }>)[1]!.consequenceNumber = 1 })
    const tampered = structuredClone(artifacts)
    const effect = tampered.questDesignDocuments.effects.find(row => row.key === effectsFor(plans[0]!.key)[0]!.key)!
    if (effect.operation !== 'set-story-modifier') throw new Error('wrong test effect')
    effect.payload.value = 999
    await rehashOwnArtifactV1(tampered.questDesignDocuments, 'questDesignDocumentsHash')
    tampered.directorDecks.questDesignDocumentsHash = tampered.questDesignDocuments.questDesignDocumentsHash
    await rehashOwnArtifactV1(tampered.directorDecks, 'directorDecksHash')
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({ artifacts: tampered, context })).rejects.toThrow(/被篡改/)
  }, 300_000)

  it('把任务骨架、地区牌组和全部玩法目录闭合为可运行任务/遭遇绑定', async () => {
    const input = await questFinalizeFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.quest-finalize-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true,
    })
    expect(getAgentSkillV1('text-open-world.production.quest-finalize.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.quest-finalize-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.questFinalizeContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.quest-finalize-input', status: 'included', delivery: 'full' }),
    ])
    await expect(assembleContext({
      projectId: input.scope.projectId, scope: input.scope,
      sourceKeys: ['text-open-world.quest-finalize-input'],
      productProductionId: input.production.id!, productBuildId: input.build.id!,
      modelConfig: await finiteServiceConfigFixtureV1(1_000), inputBudgetTokens: 1_000,
    })).resolves.toBeDefined()
    expect(input.questFinalizeContext.objectiveBindingDemands).toHaveLength(input.questFinalizeContext.questSkeletons.objectives.length)
    expect(input.questFinalizeContext.combatMechanicsContract).toBe('governed-v17')
    expect(input.questFinalizeContext.knowledgeProgressContract).toBe('governed-v18')
    expect(input.questFinalizeContext.storyOutcomeContract).toBe('governed-v19')
    expect(input.questFinalizeContext.endingEligibilityDemands).toHaveLength(2)

    const shuffledContext = structuredClone(input.questFinalizeContext)
    shuffledContext.questSkeletons.quests.reverse()
    const mainlineStageOrder = new Map(shuffledContext.mainlineThread.stages.map(stage => [stage.key, stage.order]))
    const orderedMainlineSkeletons = shuffledContext.questSkeletons.quests
      .filter(quest => quest.type === 'mainline')
      .sort((left, right) => mainlineStageOrder.get(left.source.sourceKey)!
        - mainlineStageOrder.get(right.source.sourceKey)! || left.key.localeCompare(right.key))
    expect(deriveTextOpenWorldQuestUnlockConditionV1({
      quest: orderedMainlineSkeletons[0]!, context: shuffledContext,
    })).toBeNull()
    orderedMainlineSkeletons.slice(1).forEach((quest, index) => {
      expect(deriveTextOpenWorldQuestUnlockConditionV1({ quest, context: shuffledContext })?.expression).toEqual({
        op: 'quest-status', questKey: orderedMainlineSkeletons[index]!.key, statuses: ['completed'],
      })
    })
    for (const thread of shuffledContext.significantThreads.threads) {
      const stageOrder = new Map(shuffledContext.significantThreads.stages
        .filter(stage => stage.threadKey === thread.key).map(stage => [stage.key, stage.order]))
      const ordered = shuffledContext.questSkeletons.quests
        .filter(quest => quest.type === 'significant' && quest.storylineKey === thread.key)
        .sort((left, right) => stageOrder.get(left.source.sourceKey)!
          - stageOrder.get(right.source.sourceKey)! || left.key.localeCompare(right.key))
      const mainlineWindowQuest = orderedMainlineSkeletons.find(quest => (
        quest.source.sourceKey === thread.mainlineCompatibility.availableAfterStageKey
      ))!
      ordered.forEach((quest, index) => {
        expect(deriveTextOpenWorldQuestUnlockConditionV1({ quest, context: shuffledContext })?.expression).toEqual({
          op: 'quest-status', questKey: index === 0 ? mainlineWindowQuest.key : ordered[index - 1]!.key,
          statuses: ['completed'],
        })
      })
    }

    const result = await executeQuestFinalize(input)
    const questArtifact = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1
    const directorArtifact = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.director-decks')!.payload as TextOpenWorldDirectorDecksV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({ modelCalls: 1, mediaCalls: 0 })
    expect(questArtifact.coverage.finalizedQuestKeys).toEqual(questArtifact.coverage.requiredQuestKeys)
    expect(questArtifact.coverage.finalizedObjectiveKeys).toEqual(questArtifact.coverage.requiredObjectiveKeys)
    expect(questArtifact.coverage.boundRequirementKeys).toEqual(questArtifact.coverage.requiredRequirementKeys)
    expect(questArtifact.requirementBindings.every(binding => binding.definitionKeys.length > 0)).toBe(true)
    expect(questArtifact.objectives.every(objective => objective.completionActionKey
      && objective.completionConditionKeys.length > 0
      && objective.supportActionKeys.every(key => questArtifact.actions.some(action => action.key === key)))).toBe(true)
    expect(questArtifact.quests.filter(quest => quest.type === 'mainline' || quest.type === 'significant')
      .every(quest => quest.lifecyclePolicy === 'protected-wait' && quest.timePolicy === 'waits' && quest.abandonActionKey === null)).toBe(true)
    expect(questArtifact.quests.filter(quest => quest.timePolicy === 'timed')
      .every(quest => quest.expirationActionKeys.length === quest.stageKeys.length + 1)).toBe(true)
    expect(questArtifact.governance).toMatchObject({
      allAbandonableQuestStagesCovered: true,
      restartActionsRequireOriginalOfferRoute: true,
      structuredCombatMechanicsReady: true,
      protectedStoryRevealActionsReady: true,
      storyOutcomesRuntimeBound: true,
    })
    expect(questArtifact.catalogBindings.skills.every(binding => binding.effectKeys.length === 0)).toBe(true)
    const questTransitionPayloads = (actionKey: string) => questArtifact.actions
      .find(action => action.key === actionKey)?.successEffectKeys.flatMap(effectKey => {
        const effect = questArtifact.effects.find(candidate => candidate.key === effectKey)
        return effect?.operation === 'transition-quest' ? [effect.payload] : []
      }) ?? []
    const mainlineArtifactByKey = new Map(questArtifact.quests
      .filter(quest => quest.type === 'mainline').map(quest => [quest.key, quest]))
    orderedMainlineSkeletons.forEach((quest, index) => {
      expect(mainlineArtifactByKey.get(quest.key)?.initialStatus).toBe(index === 0 ? 'revealed' : 'locked')
    })
    const protectedLockedQuests = questArtifact.quests.filter(quest => (
      (quest.type === 'mainline' || quest.type === 'significant') && quest.initialStatus === 'locked'
    ))
    expect(questArtifact.quests.filter(quest => quest.type === 'significant')
      .every(quest => quest.initialStatus === 'locked')).toBe(true)
    for (const quest of protectedLockedQuests) {
      const reveal = questArtifact.actions.find(action => action.key === `action.reveal.${quest.key}`)!
      expect(reveal).toMatchObject({
        actorScope: 'system', category: 'quest-action', targetScope: 'quest', locationKeys: [],
        requirementConditionKeys: quest.prerequisiteConditionKeys,
        successEffectKeys: [`effect.unlock.${quest.key}`, `effect.reveal.${quest.key}`],
        costEffectKeys: [], failureEffectKeys: [], timeCostMinutes: 0,
        confirmationPolicy: 'never', repeatPolicy: 'repeatable', cooldownMinutes: null,
      })
      expect(questTransitionPayloads(reveal.key)).toEqual([
        { questKey: quest.key, status: 'available', stageKey: null },
        { questKey: quest.key, status: 'revealed', stageKey: null },
      ])
    }
    for (const quest of questArtifact.quests.filter(candidate => candidate.abandonActionKey !== null)) {
      const coverage = questArtifact.actions.filter(action => action.category === 'abandon-quest')
        .flatMap(action => questTransitionPayloads(action.key))
        .filter(payload => payload.questKey === quest.key && payload.status === 'abandoned')
        .map(payload => payload.stageKey ?? '__unstarted__')
      expect(new Set(coverage)).toEqual(new Set(['__unstarted__', ...quest.stageKeys]))
      expect(questTransitionPayloads(quest.abandonActionKey!)).toEqual([{
        questKey: quest.key, status: 'abandoned', stageKey: quest.stageKeys[0],
      }])
    }
    const restartableQuests = questArtifact.quests.filter(quest => (
      quest.type === 'ordinary' && quest.lifecyclePolicy === 'abandon-restart'
      && quest.timePolicy === 'waits' && quest.instantiationPolicy === 'session-start'
    ))
    expect(restartableQuests.length).toBeGreaterThan(0)
    expect(questArtifact.actions.filter(action => action.category === 'restart-quest').map(action => action.key))
      .toEqual(restartableQuests.map(quest => `action.restart.${quest.key}`))
    for (const quest of restartableQuests) {
      const restart = questArtifact.actions.find(action => action.key === `action.restart.${quest.key}`)!
      expect(restart.locationKeys).toHaveLength(1)
      expect(questTransitionPayloads(restart.key)).toEqual([
        { questKey: quest.key, status: 'available', stageKey: null },
        { questKey: quest.key, status: 'revealed', stageKey: null },
        { questKey: quest.key, status: 'accepted', stageKey: null },
        { questKey: quest.key, status: 'active', stageKey: quest.stageKeys[0] },
      ])
    }
    expect(questArtifact.quests.filter(quest => quest.timePolicy === 'timed')
      .every(quest => quest.lifecyclePolicy !== 'abandon-restart'
        && !questArtifact.actions.some(action => action.key === `action.restart.${quest.key}`))).toBe(true)
    expect(questArtifact.catalogBindings.encounters.every(binding => binding.startActionKey && binding.rewardContractKey)).toBe(true)
    expect(questArtifact.actions.filter(action => action.category === 'combat-basic-attack')).toHaveLength(1)
    expect(questArtifact.actions.filter(action => action.category === 'combat-reward-action')).toHaveLength(1)
    expect(questArtifact.actions.filter(action => action.category === 'respawn')).toHaveLength(2)
    expect(questArtifact.actions.find(action => action.category === 'craft')).toMatchObject({ timeCostMinutes: 0 })
    expect(questArtifact.actions.filter(action => action.category === 'objective-action')
      .every(action => action.timeCostMinutes === 0 && action.successEffectKeys.length === 1)).toBe(true)
    const requiredEndingKeys = input.questFinalizeContext.mainlineThread.endingRoutes.map(route => route.endingKey)
    expect(questArtifact.coverage.requiredEndingKeys).toEqual(requiredEndingKeys)
    expect(questArtifact.coverage.boundEndingKeys).toEqual(requiredEndingKeys)
    expect(questArtifact.endingBindings.routes.map(route => route.endingKey)).toEqual(requiredEndingKeys)
    expect(questArtifact.governance.allEndingsRuntimeBound).toBe(true)
    expect(questArtifact.storyOutcomeBindings).toHaveLength(
      input.questFinalizeContext.significantThreads.stages
        .flatMap(stage => stage.localConsequencePlans).length,
    )
    expect(questArtifact.governance.knowledgeProgressReady).toBe(true)
    expect(questArtifact.knowledgeBindings).toHaveLength(
      input.questFinalizeContext.regionNarrativePacks.packs.flatMap(pack => pack.rumors).length,
    )
    expect(questArtifact.knowledgeBindings?.every(binding => binding.confirmationBindings.length > 0)).toBe(true)
    expect(questArtifact.achievementBindings?.length).toBeGreaterThanOrEqual(3)
    expect(questArtifact.achievementBindings?.some(binding => binding.sourceKind === 'quest-reward-claim')).toBe(true)
    expect(questArtifact.achievementBindings?.some(binding => binding.sourceKind === 'ending-action')).toBe(true)
    for (const route of questArtifact.endingBindings.routes) {
      const governedSuffixEffectKeys = [
        ...(questArtifact.knowledgeBindings ?? []).flatMap(binding => binding.confirmationBindings
          .filter(confirmation => confirmation.sourceKind === 'ending-action' && confirmation.sourceKey === route.endingKey)
          .map(confirmation => confirmation.revealEffectKey)),
        ...(questArtifact.achievementBindings ?? []).filter(binding => (
          binding.sourceKind === 'ending-action' && binding.sourceKey === route.endingKey
        )).map(binding => binding.earnEffectKey),
      ]
      expect(questArtifact.actions.find(action => action.key === route.actionKey)).toMatchObject({
        actorScope: 'player', targetScope: 'none', category: 'quest-action',
        locationKeys: [questArtifact.endingBindings.finalLocationKey],
        requirementConditionKeys: [
          questArtifact.endingBindings.selectionReadyConditionKey,
          route.eligibilityConditionKey,
        ],
        successEffectKeys: [route.routeEffectKey, route.unlockEffectKey, route.reachEffectKey, ...governedSuffixEffectKeys],
        confirmationPolicy: 'always', repeatPolicy: 'once',
      })
      expect(questArtifact.conditions.some(condition => condition.key === route.conditionKey)).toBe(true)
      expect(route.eligibility).toBeDefined()
      expect(questArtifact.conditions.some(condition => condition.key === route.eligibilityConditionKey)).toBe(true)
      expect(questArtifact.effects.filter(effect => (
        [route.routeEffectKey, route.unlockEffectKey, route.reachEffectKey].includes(effect.key)
      ))).toHaveLength(3)
    }
    expect(directorArtifact.coverage.coveredRegionKeys).toEqual(directorArtifact.coverage.requiredRegionKeys)
    expect(new Set(directorArtifact.coverage.coveredTemplateQuestKeys)).toEqual(new Set(directorArtifact.coverage.templateQuestKeys))
    expect(new Set(directorArtifact.coverage.coveredRandomEventSeedKeys)).toEqual(new Set(directorArtifact.coverage.randomEventSeedKeys))
    expect(directorArtifact.templates.every(template => template.variantTextRequirementKeys.length === 3
      && template.presentationBinding.status === 'variant-text-unbound')).toBe(true)
    expect(directorArtifact.decks.every(deck => deck.maximumActive <= deck.maximumRevealed)).toBe(true)
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({
      artifacts: { questDesignDocuments: questArtifact, directorDecks: directorArtifact },
      context: input.questFinalizeContext,
    })).resolves.toEqual({ questDesignDocuments: questArtifact, directorDecks: directorArtifact })
  }, 300_000)

  it('旧P8F durable Context缺少生命周期与结构化战斗门时继续生成并验证legacy Artifact', async () => {
    const input = await questFinalizeFixture()
    const legacyContext = structuredClone(input.questFinalizeContext)
    delete legacyContext.questLifecycleContract
    delete legacyContext.combatMechanicsContract
    delete legacyContext.storyOutcomeContract
    delete legacyContext.objectiveFulfillmentContract
    delete legacyContext.itemAcquisitionContract
    delete legacyContext.uniqueRewardGrantContract
    delete legacyContext.mainlineRecognitionContract
    delete legacyContext.objectiveEvidenceContract
    delete legacyContext.endingEligibilityDemands
    const { contextSelectionHash: _contextSelectionHash, ...legacyBody } = legacyContext
    legacyContext.contextSelectionHash = await hashProductProductionValueV2(legacyBody)
    const legacyInput = {
      ...input,
      questFinalizeContext: legacyContext,
      questFinalizeContextText: JSON.stringify(legacyContext),
    }
    const result = await executeQuestFinalize(legacyInput)
    const questArtifact = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1
    const directorArtifact = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.director-decks')!.payload as TextOpenWorldDirectorDecksV1
    expect(questArtifact.governance.allAbandonableQuestStagesCovered).toBeUndefined()
    expect(questArtifact.governance.restartActionsRequireOriginalOfferRoute).toBeUndefined()
    expect(questArtifact.governance.structuredCombatMechanicsReady).toBeUndefined()
    expect(questArtifact.governance.storyOutcomesRuntimeBound).toBeUndefined()
    expect(questArtifact.storyOutcomeBindings).toBeUndefined()
    expect(questArtifact.endingBindings.routes.every(route => (
      route.eligibilityConditionKey === undefined && route.eligibility === undefined
    ))).toBe(true)
    expect(questArtifact.actions.some(action => action.category === 'restart-quest')).toBe(false)
    expect(questArtifact.quests.filter(quest => quest.abandonActionKey !== null).every(quest => (
      questArtifact.actions.filter(action => action.category === 'abandon-quest'
        && action.successEffectKeys.some(effectKey => questArtifact.effects.some(effect => (
          effect.key === effectKey && effect.operation === 'transition-quest' && effect.payload.questKey === quest.key
        )))).length === 1
    ))).toBe(true)
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({
      artifacts: { questDesignDocuments: questArtifact, directorDecks: directorArtifact },
      context: legacyContext,
    })).resolves.toEqual({ questDesignDocuments: questArtifact, directorDecks: directorArtifact })
  }, 300_000)

  it('拒绝目标漏项、越界牌组预算、不可达Knowledge牌组、非法模板升级、错误结局资格和模型越权Action字段', async () => {
    const input = await questFinalizeFixture()
    await expect(executeQuestFinalize(input, questFinalizeRunner({ omitObjective: true })))
      .rejects.toThrow(/objectives必须与\d+项目标一一对应/)
    await expect(executeQuestFinalize(input, questFinalizeRunner({ excessiveDeckBudget: true })))
      .rejects.toThrow(/maximumActive必须是1到3之间的整数/)
    await expect(executeQuestFinalize(input, questFinalizeRunner({ knowledgeTimeBatchOnly: true })))
      .rejects.toThrow(/承载Knowledge传播时必须包含编译器保证可达的rest触发/)
    await expect(executeQuestFinalize(input, questFinalizeRunner({ invalidEventUpgrade: true })))
      .rejects.toThrow(/升级模板与地区或类型不一致/)
    await expect(executeQuestFinalize(input, questFinalizeRunner({ invalidEndingEligibility: true })))
      .rejects.toThrow(/配方资格引用了错误候选类型/)
    await expect(executeQuestFinalize(input, questFinalizeRunner({ prematureField: true })))
      .rejects.toThrow(/字段不精确/)
  }, 300_000)

  it('拒绝重算Hash后改写任务保护、目录绑定、Director预算或注入伪造Action', async () => {
    const input = await questFinalizeFixture()
    const result = await executeQuestFinalize(input)
    const questArtifact = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1)
    const directorArtifact = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.director-decks')!.payload as TextOpenWorldDirectorDecksV1)
    questArtifact.quests.find(quest => quest.type === 'mainline')!.lifecyclePolicy = 'abandon-terminal'
    questArtifact.requirementBindings[0]!.definitionKeys = ['definition.forged']
    questArtifact.actions.push({ ...questArtifact.actions[0]!, key: 'action.forged' })
    const { questDesignDocumentsHash: _questHash, ...questBody } = questArtifact
    questArtifact.questDesignDocumentsHash = await hashProductProductionValueV2(questBody)
    directorArtifact.rules.globalMaximumActive = 999
    directorArtifact.questDesignDocumentsHash = questArtifact.questDesignDocumentsHash
    const { directorDecksHash: _directorHash, ...directorBody } = directorArtifact
    directorArtifact.directorDecksHash = await hashProductProductionValueV2(directorBody)
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({
      artifacts: { questDesignDocuments: questArtifact, directorDecks: directorArtifact },
      context: input.questFinalizeContext,
    })).rejects.toThrow(/跨Artifact引用未闭合|固定引用、运行定义、预算或Hash被篡改/)
  }, 300_000)

  it('拒绝重算Hash后给Knowledge传播事件附加第二地点', async () => {
    const input = await questFinalizeFixture()
    const result = await executeQuestFinalize(input)
    const questArtifact = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1)
    const directorArtifact = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.director-decks')!.payload as TextOpenWorldDirectorDecksV1)
    const propagationEventKey = questArtifact.knowledgeBindings![0]!.propagationEventKey
    directorArtifact.randomEvents.find(event => event.key === propagationEventKey)!.locationKeys.push('location.forged')
    const { directorDecksHash: _directorHash, ...directorBody } = directorArtifact
    directorArtifact.directorDecksHash = await hashProductProductionValueV2(directorBody)
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({
      artifacts: { questDesignDocuments: questArtifact, directorDecks: directorArtifact },
      context: input.questFinalizeContext,
    })).rejects.toThrow(/跨Artifact引用未闭合|固定引用、运行定义、预算或Hash被篡改/)

    const rewrittenQuest = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.quest-design-documents')!.payload as TextOpenWorldQuestDesignDocumentsV1)
    const relinkedDirector = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.director-decks')!.payload as TextOpenWorldDirectorDecksV1)
    rewrittenQuest.knowledgeBindings![0]!.truthSummary = '重写后的伪造真相。'
    const { questDesignDocumentsHash: _questHash, ...rewrittenQuestBody } = rewrittenQuest
    rewrittenQuest.questDesignDocumentsHash = await hashProductProductionValueV2(rewrittenQuestBody)
    relinkedDirector.questDesignDocumentsHash = rewrittenQuest.questDesignDocumentsHash
    const { directorDecksHash: _relinkedDirectorHash, ...relinkedDirectorBody } = relinkedDirector
    relinkedDirector.directorDecksHash = await hashProductProductionValueV2(relinkedDirectorBody)
    await expect(validateTextOpenWorldQuestFinalizeArtifactsV1({
      artifacts: { questDesignDocuments: rewrittenQuest, directorDecks: relinkedDirector },
      context: input.questFinalizeContext,
    })).rejects.toThrow(/固定引用、运行定义、预算或Hash被篡改/)
  }, 300_000)
})

describe('R-OPEN-WORLD3 · P9 SceneScripts / ChoiceContract / ActionBindings', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('生产完整场景表现，并让系统Action、固定选项和自然语言共享同一P8F Action', async () => {
    const input = await sceneScriptsFixture()
    expect(input.sceneScriptsContext.version).toBe(3)
    expect(input.sceneScriptsContext.objectiveSceneLocationContract).toBe('completion-compatible-v1')
    for (const scene of input.sceneScriptsContext.sceneDemands.filter(scene => scene.sourceKind === 'quest-objective')) {
      const objective = input.sceneScriptsContext.questDesignDocuments.objectives.find(row => row.key === scene.objectiveKey)!
      const completion = input.sceneScriptsContext.questDesignDocuments.actions.find(row => row.key === objective.completionActionKey)!
      expect(scene.locationKey).toBe(objective.sceneLocationKey)
      if (completion.locationKeys.length) expect(completion.locationKeys).toContain(scene.locationKey)
    }

    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.scene-scripts-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true, atomic: true,
    })
    expect(getAgentSkillV1('text-open-world.production.scene-scripts.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.scene-scripts-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(input.sceneScriptsContextEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.scene-scripts-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.sceneScriptsContext.npcRuntimeCatalog.vendorIdentityContract).toBe('canonical-vendor-owners-v1')
    await expect(assembleContext({
      projectId: input.scope.projectId, scope: input.scope,
      sourceKeys: ['text-open-world.scene-scripts-input'],
      productProductionId: input.production.id!, productBuildId: input.build.id!,
      modelConfig: await finiteServiceConfigFixtureV1(1_000), inputBudgetTokens: 1_000,
    })).resolves.toBeDefined()

    const result = await executeSceneScripts(input)
    const sceneScripts = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.scene-scripts')!.payload as TextOpenWorldSceneScriptsV1
    const choices = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.choice-contracts')!.payload as TextOpenWorldChoiceContractsV1
    const bindings = result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.action-bindings')!.payload as TextOpenWorldActionBindingsV1
    expect(result.passedGateIds).toEqual(input.task.acceptanceGateIds)
    expect(result.usage).toMatchObject({
      modelCalls: input.sceneScriptsContext.sceneDemands.length + 1,
      mediaCalls: 0,
    })
    expect(sceneScripts.scenes.filter(scene => scene.sourceKind === 'quest-objective'))
      .toHaveLength(input.sceneScriptsContext.questDesignDocuments.objectives.length)
    expect(sceneScripts.scenes.filter(scene => scene.sourceKind === 'actor-dialogue'))
      .toHaveLength(input.sceneScriptsContext.npcRuntimeCatalog.actors.length)
    expect(sceneScripts.scenes.filter(scene => scene.sourceKind === 'actor-dialogue')
      .every(scene => scene.attitudeOpenings?.bad && scene.attitudeOpenings.neutral && scene.attitudeOpenings.good)).toBe(true)
    expect(input.sceneScriptsContext.questDesignDocuments.actions
      .some(action => action.key === 'action.rest.standard')).toBe(true)
    expect(sceneScripts.scenes
      .some(scene => scene.actionKeys.includes('action.rest.standard'))).toBe(false)
    const sourceActionByKey = new Map(input.sceneScriptsContext.questDesignDocuments.actions
      .map(action => [action.key, action]))
    const sharedActionConditions = (actionKeys: string[]) => {
      if (!actionKeys.length) return []
      const conditionSets = actionKeys.map(actionKey => new Set(sourceActionByKey.get(actionKey)!.requirementConditionKeys))
      return [...conditionSets[0]!].filter(conditionKey => conditionSets.slice(1).every(keys => keys.has(conditionKey)))
    }
    const objectiveDemands = input.sceneScriptsContext.sceneDemands
      .filter(scene => scene.sourceKind === 'quest-objective')
    const actorDialogueDemands = input.sceneScriptsContext.sceneDemands
      .filter(scene => scene.sourceKind === 'actor-dialogue')
    for (const scene of [...objectiveDemands, ...actorDialogueDemands]) {
      expect(scene.availabilityConditionKeys).toEqual(sharedActionConditions(scene.actionKeys))
    }
    expect(objectiveDemands.some(scene => {
      const union = new Set(scene.actionKeys.flatMap(actionKey => sourceActionByKey.get(actionKey)!.requirementConditionKeys))
      return union.size > scene.availabilityConditionKeys.length
    })).toBe(true)
    for (const scene of objectiveDemands) {
      expect(scene.regionKey).toBe(input.sceneScriptsContext.mapInteractionCatalog.locations
        .find(location => location.key === scene.locationKey)!.regionKey)
      const objective = input.sceneScriptsContext.questDesignDocuments.objectives
        .find(candidate => candidate.key === scene.objectiveKey)!
      const expectedParticipants = [...new Set(input.sceneScriptsContext.questDesignDocuments.requirementBindings
        .filter(binding => objective.requirementKeys.includes(binding.requirementKey) && binding.definitionKind === 'actor')
        .flatMap(binding => binding.definitionKeys))]
        .filter(actorKey => input.sceneScriptsContext.npcRuntimeCatalog.actors
          .some(actor => actor.key === actorKey && actor.homeLocationKey === scene.locationKey))
      expect(scene.participantKeys).toEqual(expectedParticipants)
    }
    for (const scene of input.sceneScriptsContext.sceneDemands.filter(scene => (
      (scene.sourceKind === 'quest-offer' || scene.sourceKind === 'quest-resolution') && scene.actorKey
    ))) {
      const owner = input.sceneScriptsContext.npcRuntimeCatalog.actors
        .find(actor => actor.key === scene.actorKey)!
      const location = input.sceneScriptsContext.mapInteractionCatalog.locations
        .find(candidate => candidate.key === owner.homeLocationKey)!
      expect(scene).toMatchObject({
        locationKey: owner.homeLocationKey,
        regionKey: location.regionKey,
        participantKeys: [owner.key],
      })
    }
    for (const restartAction of input.sceneScriptsContext.questDesignDocuments.actions
      .filter(action => action.category === 'restart-quest')) {
      const questKey = restartAction.key.slice('action.restart.'.length)
      const offerScene = sceneScripts.scenes.find(scene => (
        scene.sourceKind === 'quest-offer' && scene.questKey === questKey
      ))!
      const restartChoice = choices.choices.find(choice => (
        choice.sceneKey === offerScene.key && choice.actionKey === restartAction.key
      ))!
      expect(offerScene.actionKeys).toContain(restartAction.key)
      expect(restartAction.locationKeys).toEqual([offerScene.locationKey])
      expect(offerScene.fixedChoiceKeys).toContain(restartChoice.key)
      expect(bindings.actions.find(binding => binding.actionKey === restartAction.key)).toMatchObject({
        fixedChoiceKeys: [restartChoice.key],
        naturalLanguage: { mode: 'existing-action-candidate', candidateMayOnlySelectThisAction: true },
      })
    }
    expect(sceneScripts.randomEventPresentations).toHaveLength(input.sceneScriptsContext.directorDecks.randomEvents.length)
    expect(sceneScripts.templateTextVariants).toHaveLength(input.sceneScriptsContext.templateVariantDemands.length)
    expect(choices.coverage.coveredSceneActionPairs).toEqual(choices.coverage.requiredSceneActionPairs)
    expect(bindings.actions).toHaveLength(input.sceneScriptsContext.questDesignDocuments.actions.length)
    expect(bindings.coverage.boundActionKeys).toEqual(bindings.coverage.requiredActionKeys)
    expect(bindings.coverage.naturalLanguageBoundActionKeys).toEqual(bindings.coverage.naturalLanguageEligibleActionKeys)
    expect(bindings.actions.filter(binding => binding.actorScope === 'player')
      .every(binding => binding.systemAction.enabled)).toBe(true)
    const protectedRevealActionKeys = input.sceneScriptsContext.questDesignDocuments.actions
      .filter(action => action.key.startsWith('action.reveal.')).map(action => action.key)
    expect(protectedRevealActionKeys.length).toBeGreaterThan(0)
    for (const actionKey of protectedRevealActionKeys) {
      expect(sceneScripts.scenes.every(scene => !scene.actionKeys.includes(actionKey))).toBe(true)
      expect(choices.choices.every(choice => choice.actionKey !== actionKey)).toBe(true)
      expect(bindings.actions.find(binding => binding.actionKey === actionKey)).toMatchObject({
        actorScope: 'system', systemAction: { enabled: false }, fixedChoiceKeys: [],
        naturalLanguage: { mode: 'disabled-system-only', exampleUtterances: [] },
      })
    }
    expect(bindings.actions.filter(binding => binding.naturalLanguage.mode === 'disabled-combat-button-only')
      .every(binding => binding.naturalLanguage.exampleUtterances.length === 0)).toBe(true)
    expect(bindings.actions.filter(binding => binding.naturalLanguage.mode === 'existing-action-candidate')
      .every(binding => binding.naturalLanguage.exampleUtterances.length === 2)).toBe(true)
    expect(choices.choices.every(choice => bindings.actions.some(binding => (
      binding.actionKey === choice.actionKey
      && binding.actionDefinitionHash === choice.actionDefinitionHash
      && binding.fixedChoiceKeys.includes(choice.key)
    )))).toBe(true)
    const endings = input.sceneScriptsContext.questDesignDocuments.endingBindings
    const endingScene = sceneScripts.scenes.find(scene => (
      scene.sourceKind === 'quest-resolution' && scene.questKey === endings.finalMainlineQuestKey
    ))!
    expect(endingScene).toBeTruthy()
    for (const route of endings.routes) {
      const endingChoices = choices.choices.filter(choice => (
        choice.sceneKey === endingScene.key && choice.actionKey === route.actionKey
      ))
      const inputBinding = bindings.actions.find(binding => binding.actionKey === route.actionKey)
      expect(endingScene.actionKeys).toContain(route.actionKey)
      expect(endingChoices).toEqual([expect.objectContaining({ key: `choice.ending.${route.endingKey}` })])
      expect(endingScene.fixedChoiceKeys).toContain(endingChoices[0]!.key)
      expect(inputBinding).toMatchObject({
        fixedChoiceKeys: [endingChoices[0]!.key],
        naturalLanguage: { mode: 'existing-action-candidate', candidateMayOnlySelectThisAction: true },
        resultAuthority: { artifactKey: 'text-open-world.quest-design-documents', actionKey: route.actionKey },
      })
      expect(inputBinding!.naturalLanguage.exampleUtterances).toHaveLength(2)
    }
    expect(JSON.stringify(bindings)).not.toContain('successEffectKeys')
    await expect(validateTextOpenWorldSceneScriptsArtifactsV1({
      artifacts: { sceneScripts, choiceContracts: choices, actionBindings: bindings },
      context: input.sceneScriptsContext,
    })).resolves.toEqual({ sceneScripts, choiceContracts: choices, actionBindings: bindings })

    // Reconstruct the previous compiler's Context without the new contract;
    // old durable bytes must still compile and validate under their own rules.
    const legacyLocationContext = structuredClone(input.sceneScriptsContext)
    delete legacyLocationContext.objectiveSceneLocationContract
    for (const objective of legacyLocationContext.questDesignDocuments.objectives) delete objective.sceneLocationKey
    for (const scene of legacyLocationContext.sceneDemands.filter(row => row.sourceKind === 'quest-objective')) {
      const objective = legacyLocationContext.questDesignDocuments.objectives.find(row => row.key === scene.objectiveKey)!
      const quest = legacyLocationContext.questSkeletons.quests.find(row => row.key === scene.questKey)!
      scene.locationKey = scene.actionKeys.map(key => legacyLocationContext.questDesignDocuments.actions.find(row => row.key === key)!)
        .find(action => action.locationKeys.length)?.locationKeys[0]
        ?? quest.locationKeys[0] ?? legacyLocationContext.mapInteractionCatalog.initialLocationKey
      scene.regionKey = legacyLocationContext.mapInteractionCatalog.locations.find(row => row.key === scene.locationKey)!.regionKey
      const actorKeys = legacyLocationContext.questDesignDocuments.requirementBindings
        .filter(row => objective.requirementKeys.includes(row.requirementKey) && row.definitionKind === 'actor')
        .flatMap(row => row.definitionKeys)
      scene.participantKeys = [...new Set(actorKeys)].filter(key => legacyLocationContext.npcRuntimeCatalog.actors
        .some(actor => actor.key === key && actor.homeLocationKey === scene.locationKey))
    }
    const { contextSelectionHash: _oldV3Hash, ...legacyLocationBody } = legacyLocationContext
    legacyLocationContext.contextSelectionHash = await hashProductProductionValueV2(legacyLocationBody)
    const oldV3Result = await executeSceneScripts({ ...input, sceneScriptsContextText: JSON.stringify(legacyLocationContext) })
    const oldV3Scripts = oldV3Result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.scene-scripts')!
      .payload as TextOpenWorldSceneScriptsV1
    expect(oldV3Scripts.scenes.map(scene => [scene.key, scene.regionKey, scene.locationKey]))
      .toEqual(legacyLocationContext.sceneDemands.map(scene => [scene.sceneKey, scene.regionKey, scene.locationKey]))

    // An already-paid v2 request keeps its original geography projection.
    // Fresh v3 requests derive geography from the selected frozen location.
    const legacyV2 = structuredClone(legacyLocationContext)
    legacyV2.version = 2
    for (const scene of legacyV2.sceneDemands.filter(scene => scene.sourceKind === 'quest-objective')) {
      const quest = legacyV2.questSkeletons.quests.find(candidate => candidate.key === scene.questKey)!
      scene.regionKey = quest.regionKeys[0] ?? legacyV2.mapInteractionCatalog.initialRegionKey
    }
    const { contextSelectionHash: _v2Hash, ...legacyV2Body } = legacyV2
    legacyV2.contextSelectionHash = await hashProductProductionValueV2(legacyV2Body)
    const legacyV2Result = await executeSceneScripts({ ...input, sceneScriptsContextText: JSON.stringify(legacyV2) })
    const legacyV2Scenes = legacyV2Result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.scene-scripts')!
      .payload as TextOpenWorldSceneScriptsV1
    expect(legacyV2Scenes.scenes.map(scene => [scene.key, scene.regionKey, scene.locationKey]))
      .toEqual(legacyV2.sceneDemands.map(scene => [scene.sceneKey, scene.regionKey, scene.locationKey]))

    // Historical v1 Contexts keep their original deterministic demand
    // semantics so an already-paid durable P9 run can still resume and be
    // verified after v2 stops promoting per-Action gates to whole scenes.
    const legacyContext = structuredClone(legacyLocationContext)
    legacyContext.version = 1
    let legacyForeignOwnerEndpointCount = 0
    for (const scene of legacyContext.sceneDemands) {
      if ((scene.sourceKind === 'quest-offer' || scene.sourceKind === 'quest-resolution') && scene.actorKey) {
        const quest = legacyContext.questSkeletons.quests.find(candidate => candidate.key === scene.questKey)!
        const owner = legacyContext.npcRuntimeCatalog.actors.find(candidate => candidate.key === scene.actorKey)!
        const legacyLocationKey = quest.locationKeys[0] ?? legacyContext.mapInteractionCatalog.initialLocationKey
        scene.locationKey = legacyLocationKey
        scene.regionKey = quest.regionKeys[0] ?? legacyContext.mapInteractionCatalog.initialRegionKey
        if (legacyLocationKey !== owner.homeLocationKey) legacyForeignOwnerEndpointCount += 1
      }
      if (scene.sourceKind === 'quest-objective') {
        const skeleton = legacyContext.questSkeletons.quests.find(candidate => candidate.key === scene.questKey)!
        scene.regionKey = skeleton.regionKeys[0] ?? legacyContext.mapInteractionCatalog.initialRegionKey
        const objective = legacyContext.questDesignDocuments.objectives
          .find(candidate => candidate.key === scene.objectiveKey)!
        const quest = legacyContext.questDesignDocuments.quests
          .find(candidate => candidate.key === objective.questKey)!
        const participants = legacyContext.questDesignDocuments.requirementBindings
          .filter(binding => objective.requirementKeys.includes(binding.requirementKey) && binding.definitionKind === 'actor')
          .flatMap(binding => binding.definitionKeys)
        if (quest.ownerKind === 'actor' && quest.ownerKey) participants.push(quest.ownerKey)
        scene.participantKeys = [...new Set(participants)]
          .filter(actorKey => legacyContext.npcRuntimeCatalog.actors.some(actor => actor.key === actorKey))
      }
      if (scene.sourceKind === 'quest-objective' || scene.sourceKind === 'actor-dialogue') {
        scene.availabilityConditionKeys = [...new Set(scene.actionKeys
          .flatMap(actionKey => sourceActionByKey.get(actionKey)!.requirementConditionKeys))]
      }
    }
    expect(legacyForeignOwnerEndpointCount).toBeGreaterThan(0)
    const legacyBody = structuredClone(legacyContext) as Omit<TextOpenWorldSceneScriptsInputContextV1, 'contextSelectionHash'>
      & { contextSelectionHash?: string }
    delete legacyBody.contextSelectionHash
    legacyContext.contextSelectionHash = await hashProductProductionValueV2(legacyBody)
    const legacyResult = await executeSceneScripts({
      ...input,
      sceneScriptsContextText: JSON.stringify(legacyContext),
    })
    expect(legacyResult.artifacts.map(artifact => artifact.artifactKey)).toEqual([
      'text-open-world.scene-scripts',
      'text-open-world.choice-contracts',
      'text-open-world.action-bindings',
    ])
  }, 360_000)

  it('正式统一执行器允许 governed-v3 按冻结分片上下文执行有界多次模型调用', async () => {
    const input = await sceneScriptsFixture()
    const executionConfigHash = await hashProductProductionValueV2({
      schema: 'test.execution-settings',
      version: 1,
    })
    const identity = {
      requirementKey: input.task.capabilityRequirementKeys[0]!,
      adapterId: 'configured-text.v1' as const,
      adapterVersion: 1 as const,
      provider: 'test',
      model: 'test-model',
      endpointOrigin: 'https://example.invalid',
      executionConfigHash,
      executionLocation: 'browser-direct' as const,
      credentialSource: 'existing-ai-config' as const,
      credentialPresent: true as const,
    }
    const capabilityHash = await hashProductProductionValueV2(identity)
    const receiptBody = {
      schema: 'storyforge.provider-binding-receipt' as const,
      version: 1 as const,
      ...identity,
      capabilityHash,
      boundAt: NOW,
    }
    const receipt = {
      ...receiptBody,
      receiptHash: await hashProductProductionValueV2(receiptBody),
    }
    const domainRunner = sceneScriptsRunner()
    let modelCalls = 0
    const executor = createTextOpenWorldProductionExecutorV1({
      production: input.production,
      brief: input.brief,
      textCapabilityReceipt: receipt,
      modelTransport: async request => {
        modelCalls += 1
        const response = await domainRunner(request)
        return { ...response, bindingReceipt: receipt }
      },
    })

    const result = await executor({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      attemptBudgetReservation: input.task.budgetReservation,
      attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('p9-shared-protocol-governed-v3'),
      contextText: input.sceneScriptsContextText,
      inputArtifacts: [],
      capabilityBindings: [{
        requirementKey: input.task.capabilityRequirementKeys[0]!,
        bindingHash: capabilityHash,
        adapterId: 'configured-text.v1',
      }],
      authorResolution: null,
      signal: new AbortController().signal,
    })

    expect(modelCalls).toBe(input.sceneScriptsContext.sceneDemands.length + 1)
    expect(result.usage).toMatchObject({ modelCalls, mediaCalls: 0 })
    expect(result.artifacts.map(artifact => artifact.artifactKey)).toEqual([
      'text-open-world.scene-scripts',
      'text-open-world.choice-contracts',
      'text-open-world.action-bindings',
    ])
    if (!input.task.skillId) throw new Error('作者完整稿测试必须绑定正式任务 Skill')
    const authorDraft = await domainRunner({
      projectId: input.scope.projectId,
      requirementKey: input.task.capabilityRequirementKeys[0]!,
      expectedCapabilityHash: capabilityHash,
      category: input.task.skillId,
      system: '',
      contextText: input.sceneScriptsContextText,
      maximumOutputTokens: input.task.budgetReservation.outputTokens,
      signal: new AbortController().signal,
    })
    const callsBeforeAuthorDraft = modelCalls
    const authorResult = await executor({
      scope: input.scope,
      productionId: input.production.id!,
      buildId: input.build.id!,
      buildNumber: input.build.buildNumber,
      controlEpoch: input.build.controlEpoch,
      planHash: input.planHash,
      task: input.task,
      // An unknown bounded batch can retain the entire task reservation.
      // The real shared protocol meters author input at zero provider usage,
      // so a complete author draft must remain compilable at this boundary.
      attemptBudgetReservation: { modelCalls: 0, inputTokens: 0, outputTokens: 0,
        mediaCalls: 0, maximumCostUsd: 0, durationMs: 0, storageBytes: 0 },
      attempt: 2,
      idempotencyKey: await hashProductProductionValueV2('p9-shared-protocol-author-draft'),
      contextText: input.sceneScriptsContextText,
      authorDraftJson: authorDraft.output,
      inputArtifacts: [],
      capabilityBindings: [{
        requirementKey: input.task.capabilityRequirementKeys[0]!,
        bindingHash: capabilityHash,
        adapterId: 'configured-text.v1',
      }],
      authorResolution: null,
      signal: new AbortController().signal,
    })
    expect(modelCalls).toBe(callsBeforeAuthorDraft)
    expect(authorResult.usage).toMatchObject({ modelCalls: 0, inputTokens: 0, outputTokens: 0 })
  }, 360_000)

  it('P9作者聚合稿在governed与legacy Context都直接校验成候选，且绝不再次调用模型', async () => {
    await prepareProjectCopyLocale('en')
    const authorDraftFor = async (input: Awaited<ReturnType<typeof sceneScriptsFixture>>) => (
      await sceneScriptsRunner()({
        projectId: input.scope.projectId,
        requirementKey: input.task.capabilityRequirementKeys[0]!,
        expectedCapabilityHash: CAPABILITY_HASH,
        category: 'text-open-world.production.scene-scripts.v1',
        system: '',
        contextText: input.sceneScriptsContextText,
        maximumOutputTokens: input.task.budgetReservation.outputTokens,
        signal: new AbortController().signal,
      })
    ).output
    let modelCalls = 0
    const forbiddenModel: TextOpenWorldSceneScriptsModelRunnerV1 = async () => {
      modelCalls += 1
      throw new Error('作者聚合稿不得再次调用模型')
    }

    const governed = await sceneScriptsFixture()
    const governedDraft = await authorDraftFor(governed)
    const governedResult = await executeSceneScripts(governed, forbiddenModel, {
      authorDraftJson: governedDraft,
    })
    expect(governedResult.usage).toMatchObject({
      modelCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      mediaCalls: 0,
    })
    expect(governedResult.artifacts).toHaveLength(3)
    expect(modelCalls).toBe(0)
    await expect(executeSceneScripts(governed, forbiddenModel, { authorDraftJson: '{}' }))
      .rejects.toThrow(/字段不精确|scenes/)
    expect(modelCalls).toBe(0)

    const legacy = await sceneScriptsFixture({ legacyKnowledge: true })
    expect(legacy.sceneScriptsContext.questDesignDocuments.governance.knowledgeProgressReady).toBeUndefined()
    expect(legacy.sceneScriptsContext.modelDisclosureContract).toBeUndefined()
    expect(legacy.sceneScriptsContext.regionNarrativePacks.packs
      .flatMap(pack => pack.rumors).every(rumor => rumor.truthSummary === undefined)).toBe(true)
    const legacyDraft = await authorDraftFor(legacy)
    const legacyResult = await executeSceneScripts(legacy, forbiddenModel, {
      authorDraftJson: legacyDraft,
    })
    expect(legacyResult.usage).toMatchObject({
      modelCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      mediaCalls: 0,
    })
    expect(legacyResult.artifacts).toHaveLength(3)
    expect(modelCalls).toBe(0)
    for (const [input, source, result] of [[governed, governedDraft, governedResult], [legacy, legacyDraft, legacyResult]] as const) {
      const context = input.sceneScriptsContext
      const originalContext = JSON.stringify(context)
      const nativeContract = await projectTextOpenWorldSceneScriptsRepairCandidatesV1({
        contextText: input.sceneScriptsContextText, section: 'contract', page: 0, locale: 'en',
      })
      const notes = nativeContract.rows[0] as { numbering: string; choices: string; attitudeOpenings: string }
      for (const note of [notes.numbering, notes.choices, notes.attitudeOpenings]) expect(note).not.toMatch(/\p{Script=Han}/u)
      expect(notes.numbering).toContain('sceneNumber')
      expect(notes.choices).toContain('actionKeys')
      expect(notes.attitudeOpenings).toContain('actor-dialogue')
      const nativeActions = await projectTextOpenWorldSceneScriptsRepairCandidatesV1({
        contextText: input.sceneScriptsContextText, section: 'actions', page: 0, locale: 'en',
      })
      const firstAction = nativeActions.rows[0] as { actionNumber: number; examples: string[] }
      expect(firstAction.examples[1]).toBe(projectCopyTranslator('en').text('/source_5568abf54fee73e0ebc4ad37', { p0: firstAction.examples[0]! }))
      expect(nativeContract.contextSelectionHash).toBe(context.contextSelectionHash)
      expect(nativeActions.contextSelectionHash).toBe(context.contextSelectionHash)
      expect(JSON.stringify(context)).toBe(originalContext)
      const bound = { ...JSON.parse(source), authorContextSelectionHash: context.contextSelectionHash }
      const rebound = await executeSceneScripts(input, forbiddenModel, { authorDraftJson: JSON.stringify(bound) })
      expect(rebound.artifacts).toEqual(result.artifacts)
      await expect(executeSceneScripts(input, forbiddenModel, { authorDraftJson: JSON.stringify({ ...bound,
        authorContextSelectionHash: '0'.repeat(64) }) })).rejects.toThrow('上下文已变化')
      const duplicate = structuredClone(bound)
      const target = duplicate.scenes.find((row: { choiceLabels: string[] }) => row.choiceLabels.length >= 2)!
      target.choiceLabels[1] = target.choiceLabels[0]
      await expect(executeSceneScripts(input, forbiddenModel, { authorDraftJson: JSON.stringify(duplicate) })).rejects.toThrow('不能重复')
      const missing = structuredClone(bound)
      missing.scenes[0].choiceLabels.pop()
      await expect(executeSceneScripts(input, forbiddenModel, { authorDraftJson: JSON.stringify(missing) })).rejects.toThrow('精确包含')
      for (const section of SCENE_SCRIPTS_REPAIR_SECTIONS_V1) {
        const page = await projectTextOpenWorldSceneScriptsRepairCandidatesV1({ contextText: input.sceneScriptsContextText, section, page: 0 })
        if (section === 'contract' || section === 'actions') expect(await projectTextOpenWorldSceneScriptsRepairCandidatesV1({
          contextText: input.sceneScriptsContextText, section, page: 0, locale: 'zh-CN',
        })).toEqual(page)
        expect(page.contextSelectionHash).toBe(context.contextSelectionHash)
        expect(page.rows.length).toBeLessThanOrEqual(page.pageSize)
        expect(JSON.stringify(page).length).toBeLessThanOrEqual(64_000)
        expect(JSON.stringify(page)).not.toContain('sourceLedger')
        await expect(projectTextOpenWorldSceneScriptsRepairCandidatesV1({ contextText: input.sceneScriptsContextText,
          section, page: Math.max(1, Math.ceil(page.total / page.pageSize)) })).rejects.toThrow('页码')
      }
      const lastIndex = context.sceneDemands.length - 1
      const last = await projectTextOpenWorldSceneScriptsRepairCandidatesV1({ contextText: input.sceneScriptsContextText,
        section: 'scenes', page: lastIndex, expectedContextSelectionHash: context.contextSelectionHash })
      expect(last.rows[0]).toMatchObject({ sceneNumber: lastIndex + 1 })
      if (context.modelDisclosureContract) expect(last.rows).toEqual([{ sceneNumber: lastIndex + 1,
        writingMaterial: await createTextOpenWorldSceneScriptsModelContextV1(context, { kind: 'scene', sceneIndex: lastIndex }) }])
      for (const patch of [{ page: -1 }, { page: 0.5 }, { section: 'secret' as 'contract' }, { expectedContextSelectionHash: '0'.repeat(64) },
        { contextText: JSON.stringify({ ...context, contextSelectionHash: '0'.repeat(64) }) }]) {
        await expect(projectTextOpenWorldSceneScriptsRepairCandidatesV1({ contextText: input.sceneScriptsContextText,
          section: 'contract', page: 0, ...patch })).rejects.toThrow()
      }
    }
    expect(modelCalls).toBe(0)
  }, 360_000)

  it('P9外层同时记录响应后仍可提交分片；失败仅重试失败和未执行分片，已成功Scene不重复调用', async () => {
    const input = await sceneScriptsFixture()
    const taskRun = await createAgentRunV1({
      scope: input.scope,
      worldGroupId: null,
      productBuildId: input.build.id!,
      contract: {
        version: 1,
        objective: '验证P9 Scene分片的持久化恢复与精确模型计费。',
        workflowKind: 'long-running-resumable',
        runtimeBindingHash: CAPABILITY_HASH,
        scope: {
          projectId: input.scope.projectId, worldGroupId: null,
          productProduction: {
            productBuildId: input.build.id!, buildNumber: input.build.buildNumber,
            controlEpoch: input.build.controlEpoch, planHash: input.planHash, taskKey: input.task.taskKey,
          },
        },
        permissions: {
          contextSourceKeys: ['text-open-world.scene-scripts-input'],
          writeTargets: [],
        },
        budget: {
          maxModelCalls: input.task.budgetReservation.modelCalls,
          maxToolCalls: 0,
          maxInputTokens: input.task.budgetReservation.inputTokens,
          maxOutputTokens: input.task.budgetReservation.outputTokens,
          maxAttemptsPerStep: 2,
        },
        acceptance: [{ id: 'p9.fragments', kind: 'output-present', required: true }],
        verificationPlan: [{
          id: 'p9.fragments.terminal', kind: 'terminal', verifier: 'p9-fragment-durable-test-v1',
          criterionIds: ['p9.fragments'],
        }],
        failurePolicy: {
          onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author',
        },
      },
    })
    const stableRunner = sceneScriptsRunner()
    const callsBySlice = new Map<string, number>()
    const duplicateLabelScenes = new Set<string>()
    const unambiguousLabelScenes = new Set<string>()
    const lateFailureOrdinal = 100
    expect(input.sceneScriptsContext.sceneDemands.length).toBeGreaterThanOrEqual(lateFailureOrdinal)
    let rejectedOnce = false
    const flakyRunner: TextOpenWorldSceneScriptsModelRunnerV1 = async request => {
      const context = JSON.parse(request.contextText) as TextOpenWorldSceneScriptsInputContextV1 & {
        publicCatalogs: { actions?: Array<{ actionKey: string; label: string }> }
      }
      if (context.sceneDemands.length === 1) {
        const template = JSON.parse(request.system.split('\n').slice(-1)[0]!)
        expect(request.system).toContain('keeping schema/version')
        expect(template).toMatchObject({
          schema: 'storyforge.text-open-world-scene-scripts-draft', version: 1,
          scenes: [{ sceneNumber: 1, failureText: null }],
        })
        const scene = context.sceneDemands[0]!
        const labels = template.scenes[0].choiceLabels as string[]
        expect(labels).toHaveLength(scene.choiceCount)
        expect(new Set(labels).size).toBe(labels.length)
        expect(labels.every(label => label.length > 0 && label.length <= 100)).toBe(true)
        const publicLabels = scene.actionKeys.map(key => (
          context.publicCatalogs.actions!.find(action => action.actionKey === key)!.label
        ))
        if (new Set(publicLabels).size < publicLabels.length) {
          duplicateLabelScenes.add(scene.sceneKey)
          // Minimal disclosure deliberately collapses different recipes/actors
          // to the same public verb. Give an ordered, public-only alternative;
          // an abstract "选项1" example left real Agnes repeating "制作".
          expect(request.system).toContain('逐项原样采用示例编号文案')
          labels.forEach((label, index) => {
            expect(label).toBe(`${index + 1}. ${publicLabels[index]!.slice(0, 100 - `${index + 1}. `.length)}`)
          })
        } else {
          unambiguousLabelScenes.add(scene.sceneKey)
          expect(request.system).not.toContain('逐项原样采用示例编号文案')
          expect(labels).toEqual(Array.from({ length: scene.choiceCount }, (_, index) => `选项${index + 1}`))
        }
        expect(template).not.toHaveProperty('actionPresentations')
      }
      const sliceKey = context.sceneDemands[0]?.sceneKey ?? 'shared-presentations'
      callsBySlice.set(sliceKey, (callsBySlice.get(sliceKey) ?? 0) + 1)
      const response = await stableRunner(request)
      if (!rejectedOnce && callsBySlice.size === lateFailureOrdinal) {
        rejectedOnce = true
        // Real Agnes output used an empty failure string instead of null.
        // Keep that rejection strict and restore every earlier valid fragment.
        const invalidDraft = JSON.parse(response.output) as { scenes: Array<{ failureText: string | null }> }
        invalidDraft.scenes[0]!.failureText = ''
        response.output = JSON.stringify(invalidDraft)
      }
      // The production wrapper's onModelOutput records exact raw evidence in
      // this same Run before returning control to the fragment executor.
      const snapshot = await readAgentRunV1(input.scope, taskRun.run.id)
      await recordAgentRunArtifactV1({
        scope: input.scope, runId: taskRun.run.id, artifactKind: 'raw-response',
        content: response.output, expectedLastSequence: snapshot.projection.lastSequence,
      })
      return response
    }
    await expect(executeSceneScripts(input, flakyRunner, {
      taskRunId: taskRun.run.id,
      attempt: 1,
    })).rejects.toMatchObject({
      name: 'ProductProductionRetryableExecutionErrorV1',
      message: expect.stringContaining('failureText为空或过长'),
      usage: expect.objectContaining({ modelCalls: lateFailureOrdinal }),
    })

    const failed = await readAgentRunV1(input.scope, taskRun.run.id)
    const fragmentPrefix = `${input.task.taskKey}.fragment.`
    const firstSceneStepId = `${fragmentPrefix}scene.00001`
    const lastRestoredSceneStepId = `${fragmentPrefix}scene.${String(lateFailureOrdinal - 1).padStart(5, '0')}`
    const failedSceneStepId = `${fragmentPrefix}scene.${String(lateFailureOrdinal).padStart(5, '0')}`
    expect(failed.projection.steps[firstSceneStepId]).toMatchObject({ status: 'succeeded', attempt: 1 })
    expect(failed.projection.steps[lastRestoredSceneStepId]).toMatchObject({ status: 'succeeded', attempt: 1 })
    expect(failed.projection.steps[failedSceneStepId]).toMatchObject({ status: 'failed', attempt: 1 })

    const recovered = await executeSceneScripts(input, flakyRunner, {
      taskRunId: taskRun.run.id,
      attempt: 2,
    })
    const fragmentCount = input.sceneScriptsContext.sceneDemands.length + 1
    expect(recovered.usage.modelCalls).toBe(fragmentCount - (lateFailureOrdinal - 1))
    expect([...callsBySlice.values()].reduce((sum, count) => sum + count, 0)).toBe(fragmentCount + 1)
    expect(callsBySlice.get(input.sceneScriptsContext.sceneDemands[0]!.sceneKey)).toBe(1)
    expect(callsBySlice.get(input.sceneScriptsContext.sceneDemands[lateFailureOrdinal - 2]!.sceneKey)).toBe(1)
    expect(callsBySlice.get(input.sceneScriptsContext.sceneDemands[lateFailureOrdinal - 1]!.sceneKey)).toBe(2)

    expect(duplicateLabelScenes.size).toBeGreaterThan(0)
    expect(unambiguousLabelScenes.size).toBeGreaterThan(0)
    const complete = await readAgentRunV1(input.scope, taskRun.run.id)
    const fragmentSteps = Object.entries(complete.projection.steps)
      .filter(([stepId]) => stepId.startsWith(fragmentPrefix))
    expect(fragmentSteps).toHaveLength(fragmentCount)
    expect(fragmentSteps.every(([, step]) => step.status === 'succeeded')).toBe(true)
    expect(complete.projection.steps[failedSceneStepId]).toMatchObject({ status: 'succeeded', attempt: 2 })
    const rawResponses = complete.events.filter(event => (
      event.type === 'evidence.artifact.recorded'
      && event.payload.artifactKind === 'raw-response'
      && event.payload.stepId?.startsWith(fragmentPrefix)
    ))
    expect(rawResponses).toHaveLength(fragmentCount + 1)
  }, 360_000)

  it.each([false, true])('P9跨两次作者恢复复用精确成功片段，导入=%s，拒绝伪造来源且不重复计费', async importWorkspace => {
    const input = await sceneScriptsFixture()
    const taskKey = input.task.taskKey
    const createEpoch = async (epoch: number, previous?: Awaited<ReturnType<typeof readAgentRunV1>>) => {
      const productionId = input.production.id
      if (!productionId) throw new Error('P9恢复夹具必须绑定实际Production')
      input.production.controlEpoch = epoch
      input.build.controlEpoch = epoch
      const authorResolution: ProductProductionAuthorResolutionEvidenceV1 | undefined = previous ? {
        commandId: `recover-${epoch}`, blockerKey: taskKey,
        resolution: { action: 'retry', note: '继续未完成片段；保留已成功原稿' }, resolvedAt: NOW + epoch,
      } : undefined
      const failureJson = authorResolution ? JSON.stringify({
        ...authorResolution,
        previousFailure: {
          taskKey, code: 'task-executor-failed', failureProvenance: {
            runId: previous!.run.id, rootRunId: previous!.run.parentRunId,
            controlEpoch: epoch - 1, planHash: input.planHash, attempt: 1,
          },
        },
      }) : '{}'
      await db.transaction('rw', scopeTransactionTables(db.productProductions, db.productBuilds), async () => {
        await db.productProductions.update(productionId, { controlEpoch: epoch })
        await db.productBuilds.update(input.build.id!, { controlEpoch: epoch, failureJson })
      })
      const baseContract = {
        version: 1, objective: '验证P9跨epoch恢复的原始片段与计费边界',
        workflowKind: 'long-running-resumable', runtimeBindingHash: CAPABILITY_HASH,
        permissions: { contextSourceKeys: ['text-open-world.scene-scripts-input'], writeTargets: [] },
        budget: { maxModelCalls: input.task.budgetReservation.modelCalls, maxToolCalls: 0,
          maxInputTokens: input.task.budgetReservation.inputTokens,
          maxOutputTokens: input.task.budgetReservation.outputTokens, maxAttemptsPerStep: 2 },
        acceptance: [{ id: 'p9.fragments', kind: 'output-present', required: true }],
        verificationPlan: [{ id: 'p9.fragments.terminal', kind: 'terminal',
          verifier: 'p9-fragment-durable-test-v1', criterionIds: ['p9.fragments'] }],
        failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
      }
      const scopeFor = (key: string) => ({ projectId: input.scope.projectId, worldGroupId: null,
        productProduction: { productBuildId: input.build.id!, buildNumber: input.build.buildNumber,
          controlEpoch: epoch, planHash: input.planHash, taskKey: key } })
      const root = await createAgentRunV1({ scope: input.scope, productBuildId: input.build.id!,
        contract: { ...baseContract, scope: scopeFor('$root') } })
      let child = await createAgentRunV1({ scope: input.scope, productBuildId: input.build.id!,
        contract: { ...baseContract, scope: scopeFor(taskKey),
          ownership: { parentRunId: root.run.id, relation: `task:${taskKey}` } } })
      child = await appendAgentRunEventV1({ scope: input.scope, runId: child.run.id,
        type: 'step.scheduled', payload: { stepId: taskKey }, expectedLastSequence: child.projection.lastSequence })
      child = await appendAgentRunEventV1({ scope: input.scope, runId: child.run.id,
        type: 'step.started', payload: { stepId: taskKey, attempt: 1 }, expectedLastSequence: child.projection.lastSequence })
      return { child, authorResolution, failureJson }
    }
    const finishFailure = async (runId: number) => {
      let state = await readAgentRunV1(input.scope, runId)
      state = await appendAgentRunEventV1({ scope: input.scope, runId, type: 'step.failed',
        payload: { stepId: taskKey, attempt: 1, code: 'fixture-rejected', retryable: false },
        expectedLastSequence: state.projection.lastSequence })
      return appendAgentRunEventV1({ scope: input.scope, runId, type: 'run.failed',
        payload: { code: 'fixture-rejected', retryable: false }, expectedLastSequence: state.projection.lastSequence })
    }
    const stable = sceneScriptsRunner()
    const calls = new Map<string, number>()
    let rejectKey = input.sceneScriptsContext.sceneDemands[3]!.sceneKey
    const runner: TextOpenWorldSceneScriptsModelRunnerV1 = async request => {
      const context = JSON.parse(request.contextText) as TextOpenWorldSceneScriptsInputContextV1
      const key = context.sceneDemands[0]?.sceneKey ?? 'shared-presentations'
      calls.set(key, (calls.get(key) ?? 0) + 1)
      const response = await stable(request)
      if (key === input.sceneScriptsContext.sceneDemands[1]!.sceneKey) {
        const { schema, version, scenes } = JSON.parse(response.output)
        response.output = JSON.stringify({ schema, version, scenes })
      }
      if (key === rejectKey) {
        const draft = JSON.parse(response.output)
        draft.scenes[0].failureText = ''
        response.output = JSON.stringify(draft)
      }
      return response
    }
    const first = await createEpoch(0)
    await expect(executeSceneScripts(input, runner, { taskRunId: first.child.run.id }))
      .rejects.toMatchObject({ usage: expect.objectContaining({ modelCalls: 4 }) })
    let failedFirst = await finishFailure(first.child.run.id)
    const second = await createEpoch(1, failedFirst)
    const forged = JSON.parse(second.failureJson)
    forged.previousFailure.failureProvenance.runId = second.child.run.id
    await db.productBuilds.update(input.build.id!, { failureJson: JSON.stringify(forged) })
    await expect(executeSceneScripts(input, runner, { taskRunId: second.child.run.id, authorResolution: second.authorResolution }))
      .rejects.toThrow(/修复来源 Run 不存在或越过 Build\/task/)
    expect([...calls.values()].reduce((a, b) => a + b, 0)).toBe(4)
    await db.productBuilds.update(input.build.id!, { failureJson: second.failureJson })
    rejectKey = input.sceneScriptsContext.sceneDemands[5]!.sceneKey
    await expect(executeSceneScripts(input, runner, { taskRunId: second.child.run.id, authorResolution: second.authorResolution }))
      .rejects.toMatchObject({ usage: expect.objectContaining({ modelCalls: 3 }) })
    let failedSecond = await finishFailure(second.child.run.id)
    const reuseEvents = failedSecond.events.filter(event => event.type === 'evidence.artifact.recorded'
      && event.payload.artifactKind === 'source-snapshot' && event.payload.stepId?.includes('.fragment.'))
    expect(reuseEvents).toHaveLength(3)
    expect(failedSecond.events.filter(event => event.type === 'model.requested')).toHaveLength(3)
    const originalSecondRunId = failedSecond.run.id
    if (importWorkspace) {
      const backup = await exportProjectJSON(input.scope.projectId)
      const importedProjectId = await importProjectJSON(structuredClone(backup))
      const importedScope = (await resolveWorkspaceOwnership(importedProjectId)).scope
      const importedProduction = await db.productProductions.where('projectId').equals(importedProjectId)
        .filter(row => row.productionKey === input.production.productionKey).first()
      const importedBuild = await db.productBuilds.where('productionId').equals(importedProduction!.id!).first()
      input.scope = importedScope
      input.production = importedProduction!
      input.build = importedBuild!
      input.planHash = importedBuild!.planHash
      const importedRuns = await db.agentRuns.where('productBuildId').equals(importedBuild!.id!).toArray()
      const epochRun = (epoch: number) => importedRuns.find(row => row.parentRelation === `task:${taskKey}`
        && JSON.parse(row.contractJson).scope.productProduction.controlEpoch === epoch)!
      failedFirst = await readAgentRunV1(input.scope, epochRun(0).id!)
      failedSecond = await readAgentRunV1(input.scope, epochRun(1).id!)
    }
    const third = await createEpoch(2, failedSecond)
    if (importWorkspace) {
      const foreign = JSON.parse(third.failureJson)
      foreign.previousFailure.failureProvenance.runId = originalSecondRunId
      await db.productBuilds.update(input.build.id!, { failureJson: JSON.stringify(foreign) })
      await expect(executeSceneScripts(input, runner, {
        taskRunId: third.child.run.id, authorResolution: third.authorResolution,
      })).rejects.toThrow()
      expect([...calls.values()].reduce((a, b) => a + b, 0)).toBe(7)
      await db.productBuilds.update(input.build.id!, { failureJson: third.failureJson })
    }
    rejectKey = ''
    const result = await executeSceneScripts(input, runner, { taskRunId: third.child.run.id, authorResolution: third.authorResolution })
    const total = input.sceneScriptsContext.sceneDemands.length + 1
    expect(result.usage.modelCalls).toBe(total - 5)
    expect([...calls.values()].reduce((a, b) => a + b, 0)).toBe(total + 2)
    expect(calls.get(input.sceneScriptsContext.sceneDemands[0]!.sceneKey)).toBe(1)
    const originalEvents = await db.agentRunEvents.where('runId').equals(failedFirst.run.id).toArray()
    const originalManifestEvent = originalEvents.find(event => event.type === 'evidence.artifact.recorded'
      && JSON.parse(event.payloadJson).artifactKind === 'context-manifest'
      && JSON.parse(event.payloadJson).stepId?.endsWith('scene.00001'))!
    const originalAssembledEvent = originalEvents.find(event => event.type === 'context.assembled'
      && JSON.parse(event.payloadJson).stepId?.endsWith('scene.00001'))!
    const storedManifest = (await db.agentRunArtifacts.where('projectId').equals(input.scope.projectId).toArray())
      .find(row => row.artifactKind === 'context-manifest'
        && row.contentHash === JSON.parse(originalManifestEvent.payloadJson).contentHash)!
    const { manifestHash: _hash, ...manifestBody } = JSON.parse(storedManifest.content!)
    const changedManifest = await createContextManifestV1({ ...manifestBody,
      sources: manifestBody.sources.map((source: Record<string, unknown>) => ({ ...source, contentHash: '0'.repeat(64) })),
    })
    const changedContent = JSON.stringify(changedManifest)
    const changedContentHash = await sha256Text(changedContent)
    const changedByteLength = new TextEncoder().encode(changedContent).byteLength
    await db.agentRunArtifacts.add({ ...storedManifest, id: undefined,
      content: changedContent, contentHash: changedContentHash, byteLength: changedByteLength })
    await db.agentRunEvents.update(originalManifestEvent.id!, { payloadJson: JSON.stringify({
      ...JSON.parse(originalManifestEvent.payloadJson), contentHash: changedContentHash, byteLength: changedByteLength,
    }) })
    await db.agentRunEvents.update(originalAssembledEvent.id!, { payloadJson: JSON.stringify({
      ...JSON.parse(originalAssembledEvent.payloadJson), manifestHash: changedManifest.manifestHash,
    }) })
    await expect(executeSceneScripts(input, runner, { taskRunId: third.child.run.id,
      authorResolution: third.authorResolution, attempt: 2 })).rejects.toThrow(/ContextManifest正文与当前安全投影不一致/)
    expect([...calls.values()].reduce((a, b) => a + b, 0)).toBe(total + 2)
    await db.agentRunEvents.put(originalManifestEvent)
    await db.agentRunEvents.put(originalAssembledEvent)
    const originalEvidence = (await db.agentRunEvents.where('runId').equals(failedFirst.run.id).toArray())
      .find(event => event.type === 'evidence.artifact.recorded'
        && JSON.parse(event.payloadJson).artifactKind === 'raw-response'
        && JSON.parse(event.payloadJson).stepId?.endsWith('scene.00001'))!
    await db.agentRunEvents.update(originalEvidence.id!, {
      payloadJson: JSON.stringify({ ...JSON.parse(originalEvidence.payloadJson), contentHash: '0'.repeat(64) }),
    })
    await expect(executeSceneScripts(input, runner, { taskRunId: third.child.run.id,
      authorResolution: third.authorResolution, attempt: 2 })).rejects.toThrow()
    expect([...calls.values()].reduce((a, b) => a + b, 0)).toBe(total + 2)
    await db.agentRunEvents.put(originalEvidence)
    const recoveredAgain = await executeSceneScripts(input, runner, { taskRunId: third.child.run.id, authorResolution: third.authorResolution, attempt: 2 })
    expect(recoveredAgain.usage.modelCalls).toBe(0)
    expect(recoveredAgain.artifacts).toEqual(result.artifacts)
    expect(await readAgentRunV1(input.scope, failedFirst.run.id)).toEqual(failedFirst)
    expect(await readAgentRunV1(input.scope, failedSecond.run.id)).toEqual(failedSecond)
  }, 360_000)

  it('P9单Scene只补齐无成员空集合，共享请求缺字段或显式注入额外内容仍拒绝', async () => {
    const input = await sceneScriptsFixture()
    const stable = sceneScriptsRunner()
    let calls = 0
    await expect(executeSceneScripts(input, async request => {
      calls += 1
      const response = await stable(request)
      const { schema, version, scenes } = JSON.parse(response.output)
      return { ...response, output: JSON.stringify({ schema, version, scenes,
        ...(calls === 2 ? { randomEvents: [{ injected: '不得默默丢弃未授权事件' }] } : {}) }) }
    })).rejects.toMatchObject({ usage: expect.objectContaining({ modelCalls: 2 }) })
    expect(calls).toBe(2)
    calls = 0
    await expect(executeSceneScripts(input, async request => {
      calls += 1
      const response = await stable(request)
      const context = JSON.parse(request.contextText) as TextOpenWorldSceneScriptsInputContextV1
      if (context.sceneDemands.length === 0) {
        const draft = JSON.parse(response.output)
        delete draft.templateVariants
        return { ...response, output: JSON.stringify(draft) }
      }
      return response
    })).rejects.toThrow(/draft字段不精确/)
    expect(calls).toBe(input.sceneScriptsContext.sceneDemands.length + 1)
  }, 360_000)

  it('P9在已返回响应超出Plan预留时仍把刚付费调用完整计入拒绝用量', async () => {
    const input = await sceneScriptsFixture()
    const stableRunner = sceneScriptsRunner()
    let calls = 0
    const oversizedUsageRunner: TextOpenWorldSceneScriptsModelRunnerV1 = async request => {
      calls += 1
      const response = await stableRunner(request)
      return {
        ...response,
        usage: {
          inputTokens: input.task.budgetReservation.inputTokens + 1,
          outputTokens: 1,
        },
      }
    }
    const result = await executeSceneScripts(input, oversizedUsageRunner)
    expect(result.usage.modelCalls).toBe(calls)
    expect(result.usage.inputTokens).toBe(calls * (input.task.budgetReservation.inputTokens + 1))
    expect(calls).toBe(input.sceneScriptsContext.sceneDemands.length + 1)
  }, 360_000)


  it('P9重试按scheduler下发的剩余attempt预算在首个超额片段后停止继续付费调用', async () => {
    const input = await sceneScriptsFixture()
    const taskRun = await createAgentRunV1({
      scope: input.scope,
      worldGroupId: null,
      contract: {
        version: 1,
        objective: '验证P9已付费超额响应先落盘、再停止后续分片。',
        workflowKind: 'long-running-resumable',
        runtimeBindingHash: CAPABILITY_HASH,
        scope: { projectId: input.scope.projectId, worldGroupId: null },
        permissions: {
          contextSourceKeys: ['text-open-world.scene-scripts-input'],
          writeTargets: [],
        },
        budget: {
          maxModelCalls: input.task.budgetReservation.modelCalls,
          maxToolCalls: 0,
          maxInputTokens: input.task.budgetReservation.inputTokens,
          maxOutputTokens: input.task.budgetReservation.outputTokens,
          maxAttemptsPerStep: 2,
        },
        acceptance: [{ id: 'p9.overage-evidence', kind: 'output-present', required: true }],
        verificationPlan: [{
          id: 'p9.overage-evidence.terminal', kind: 'terminal', verifier: 'p9-overage-evidence-test-v1',
          criterionIds: ['p9.overage-evidence'],
        }],
        failurePolicy: {
          onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author',
        },
      },
    })
    const stableRunner = sceneScriptsRunner()
    const remainingReservation: ProductTaskBudgetReservationV1 = {
      ...input.task.budgetReservation,
      modelCalls: 2,
      inputTokens: 100,
      outputTokens: 100,
    }
    let calls = 0
    const oversizedRetryRunner: TextOpenWorldSceneScriptsModelRunnerV1 = async request => {
      calls += 1
      const response = await stableRunner(request)
      return {
        ...response,
        usage: {
          inputTokens: remainingReservation.inputTokens + 1,
          outputTokens: 1,
        },
      }
    }
    let rejection: ProductProductionDraftRejectedErrorV1 | undefined
    try {
      await executeSceneScripts(input, oversizedRetryRunner, {
        taskRunId: taskRun.run.id, attempt: 2, attemptBudgetReservation: remainingReservation,
      })
    } catch (error) { rejection = error as ProductProductionDraftRejectedErrorV1 }
    expect(rejection?.name).toBe('ProductProductionDraftRejectedErrorV1')
    expect(calls).toBeGreaterThan(0)
    expect(calls).toBeLessThanOrEqual(remainingReservation.modelCalls)
    expect(rejection?.usage).toMatchObject({
      modelCalls: calls, inputTokens: calls * (remainingReservation.inputTokens + 1), outputTokens: calls,
    })
    const failed = await readAgentRunV1(input.scope, taskRun.run.id)
    const fragmentEvents = failed.events.filter(event => 'stepId' in event.payload
      && event.payload.stepId?.startsWith('p9.scene-scripts.fragment.'))
    expect(fragmentEvents.filter(event => event.type === 'model.requested')).toHaveLength(2)
    expect(fragmentEvents.filter(event => event.type === 'model.responded')).toHaveLength(2)
    expect(fragmentEvents.filter(event => (
      event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    ))).toHaveLength(2)
    expect(fragmentEvents.filter(event => event.type === 'candidate.persisted')).toHaveLength(2)
    expect(Object.values(failed.projection.steps).filter(step => step.status === 'succeeded')).toHaveLength(2)
  }, 360_000)

  it('拒绝场景漏项、自然语言歧义、三档态度缺失和模型越权字段，并忽略模型传闻改写', async () => {
    const input = await sceneScriptsFixture()
    await expect(executeSceneScripts(input, sceneScriptsRunner({ omitScene: true })))
      .rejects.toThrow(/scenes必须与\d+项需求一一对应/)
    const deterministicLanguage = await executeSceneScripts(input, sceneScriptsRunner({ duplicateUtterance: true }))
    const deterministicBindings = deterministicLanguage.artifacts.find(artifact => (
      artifact.artifactKey === 'text-open-world.action-bindings'
    ))!.payload as TextOpenWorldActionBindingsV1
    const deterministicExamples = deterministicBindings.actions.flatMap(binding => (
      binding.naturalLanguage.exampleUtterances.map(example => example.toLocaleLowerCase('zh-CN'))
    ))
    expect(new Set(deterministicExamples).size).toBe(deterministicExamples.length)
    await expect(executeSceneScripts(input, sceneScriptsRunner({ missingAttitude: true })))
      .rejects.toThrow(/只有角色对话场景可拥有三档态度开场/)
    const rumorless = await executeSceneScripts(input, sceneScriptsRunner({ missingRumor: true }))
    const sceneScripts = rumorless.artifacts.find(artifact => (
      artifact.artifactKey === 'text-open-world.scene-scripts'
    ))!.payload as TextOpenWorldSceneScriptsV1
    for (const binding of input.sceneScriptsContext.questDesignDocuments.knowledgeBindings ?? []) {
      expect(sceneScripts.randomEventPresentations.find(presentation => (
        presentation.randomEventKey === binding.propagationEventKey
      ))).toMatchObject({
        rumorKey: binding.rumorKey,
        rumorText: binding.rumorText,
        reliability: binding.reliability,
        sourceClaimKeys: binding.sourceClaimKeys,
      })
    }
    await expect(executeSceneScripts(input, sceneScriptsRunner({ prematureField: true })))
      .rejects.toThrow(/字段不精确/)
    await expect(executeSceneScripts(input, sceneScriptsRunner({ missingChoiceLabel: true })))
      .rejects.toThrow(/为空或过长/)
  }, 360_000)

  it('拒绝重算Hash后改写Action引用、战斗自由输入或Choice继承条件', async () => {
    const input = await sceneScriptsFixture()
    const result = await executeSceneScripts(input)
    const sceneScripts = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.scene-scripts')!.payload as TextOpenWorldSceneScriptsV1)
    const choices = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.choice-contracts')!.payload as TextOpenWorldChoiceContractsV1)
    const bindings = structuredClone(result.artifacts.find(artifact => artifact.artifactKey === 'text-open-world.action-bindings')!.payload as TextOpenWorldActionBindingsV1)
    choices.choices[0]!.availabilityConditionKeys = ['condition.forged']
    const { choiceContractsHash: _choiceHash, ...choiceBody } = choices
    choices.choiceContractsHash = await hashProductProductionValueV2(choiceBody)
    const combatBinding = bindings.actions.find(binding => binding.naturalLanguage.mode === 'disabled-combat-button-only')!
    combatBinding.naturalLanguage.mode = 'existing-action-candidate'
    combatBinding.naturalLanguage.exampleUtterances = ['自由挥砍', '随意施法']
    bindings.choiceContractsHash = choices.choiceContractsHash
    bindings.actions[0]!.resultAuthority.actionKey = 'action.forged'
    const { actionBindingsHash: _bindingHash, ...bindingBody } = bindings
    bindings.actionBindingsHash = await hashProductProductionValueV2(bindingBody)
    await expect(validateTextOpenWorldSceneScriptsArtifactsV1({
      artifacts: { sceneScripts, choiceContracts: choices, actionBindings: bindings },
      context: input.sceneScriptsContext,
    })).rejects.toThrow(/actionUtterances必须与|场景、Choice、交互绑定或Hash被篡改/)
  }, 360_000)
})

describe('R-OPEN-WORLD3 · P2表现 / P10系统收口 / V1确定性预检', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('补齐表现入口并把系统、UI、媒资、时长与可解性收成可验证闭环', async () => {
    const input = await preflightFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.presentation-profile-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true, atomic: true,
    })
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.system-finalize-input')).toMatchObject({
      layer: 'L0', ownerFrom: 'work', protectedFromTrim: true, atomic: true,
    })
    expect(getAgentSkillV1('text-open-world.production.presentation-profile.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.presentation-profile-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    expect(getAgentSkillV1('text-open-world.production.system-finalize.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.system-finalize-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson'] }],
    })
    const profile = input.presentation.result.artifacts[0]!.payload as TextOpenWorldPresentationProfileV1
    expect(profile.consumerSlots).toHaveLength(18)
    const consumerInstructions = input.presentation.modelSystem.split('\n')
      .find(line => line.startsWith('消费槽编号与用途：'))
    expect(consumerInstructions).toBeDefined()
    expect(JSON.parse(consumerInstructions!.slice('消费槽编号与用途：'.length))).toEqual(
      profile.consumerSlots.map(({ key, surface, purpose }, index) => ({ slotNumber: index + 1, key, surface, purpose })),
    )
    expect(input.presentation.modelSystem).toContain('不得虚构当前人物、地点、数值、奖励、任务进度或已发生的剧情')
    expect(profile.interactionPresentation.acceptedInputs).toEqual(['system-action', 'fixed-choice', 'natural-language'])
    expect(profile.interactionPresentation.combatControls).toEqual(['fight', 'escape', 'skill', 'item'])
    expect(profile.mediaPolicy).toMatchObject({ textFallbackRequired: true, missingMediaPolicy: 'placeholder-with-text-playable' })
    await expect(validateTextOpenWorldPresentationProfileV1({ artifact: profile, context: input.presentation.context })).resolves.toEqual(profile)
    const tamperedProfile = structuredClone(profile)
    tamperedProfile.interactionPresentation.combatControls = ['fight', 'escape', 'skill', 'item']
    tamperedProfile.theme.mapStyle = 'svg-terrain-with-interactive-nodes'
    tamperedProfile.consumerSlots[0]!.key = 'creation.forged'
    const { presentationProfileHash: _profileHash, ...profileBody } = tamperedProfile
    tamperedProfile.presentationProfileHash = await hashProductProductionValueV2(profileBody)
    await expect(validateTextOpenWorldPresentationProfileV1({ artifact: tamperedProfile, context: input.presentation.context }))
      .rejects.toThrow(/内容或固定边界被篡改/)

    const system = input.systemResult.artifacts.find(item => item.artifactKey === 'text-open-world.system-configs')!.payload as TextOpenWorldSystemConfigsV1
    const media = input.systemResult.artifacts.find(item => item.artifactKey === 'text-open-world.media-requirements')!.payload as TextOpenWorldMediaRequirementsV1
    const budget = input.systemResult.artifacts.find(item => item.artifactKey === 'text-open-world.content-budget')!.payload as TextOpenWorldContentBudgetV1
    expect(system.coverage.missingRuntimeModuleKeys).toEqual([])
    expect(system.coverage.missingConsumerKeys).toEqual([])
    expect(system.runtimeModules).toHaveLength(15)
    expect(system.uiConsumers.map(item => item.key)).toEqual(profile.consumerSlots.map(item => item.key))
    expect(system.runtimePolicies).toMatchObject({
      combatMode: 'turn-based-four-action', combatNaturalLanguage: false, inventoryCapacity: 'unlimited',
      equipmentSlots: ['weapon', 'armor', 'accessory'], mapMode: 'svg-terrain-with-interactive-nodes',
    })
    expect(media.coverage.missingRequiredSlotKeys).toEqual([])
    expect(media.coverage.coveredActorKeys).toEqual(media.coverage.requiredActorKeys)
    expect(media.coverage.coveredRegionKeys).toEqual(media.coverage.requiredRegionKeys)
    expect(media.slots.find(slot => slot.kind === 'procedural-map')).toMatchObject({ productionMode: 'procedural-code', fallback: 'procedural-svg' })
    expect(media.slots.filter(slot => slot.required).every(slot => slot.fallback !== 'silent')).toBe(true)
    const plannedGeneratedSlots = media.slots.filter(slot => (
      slot.productionMode !== 'procedural-code' && slot.productionMode !== 'fallback-only'
    ))
    const frozenMediaCounts = input.systemFinalizeContext.gameBrief.media
    expect(plannedGeneratedSlots).toHaveLength(
      frozenMediaCounts.imageCount + frozenMediaCounts.musicTrackCount
      + frozenMediaCounts.sfxCount + frozenMediaCounts.voiceLineCount,
    )
    expect(media.productionBudget).toMatchObject({
      requestedGeneratedSlotCount: plannedGeneratedSlots.length,
      fitsAuthorizedMediaCalls: true, overflowSlotKeys: [],
    })
    expect(media.slots.some(slot => slot.productionMode === 'fallback-only')).toBe(true)
    expect(budget.governance.inventoryAndSingleRunSeparated).toBe(true)
    expect(budget.inventory.totalAuthoredMinutes).toBeGreaterThanOrEqual(budget.singlePlaythrough.maximumTotalMinutes)
    expect(Object.values(budget.fit).every(Boolean)).toBe(true)
    await expect(validateTextOpenWorldSystemFinalizeArtifactsV1({
      artifacts: { systemConfigs: system, mediaRequirements: media, contentBudget: budget },
      context: input.systemFinalizeContext,
    })).resolves.toEqual({ systemConfigs: system, mediaRequirements: media, contentBudget: budget })
    const tamperedMedia = structuredClone(media)
    tamperedMedia.slots[0]!.productionMode = 'generate-or-import'
    const { mediaRequirementsHash: _mediaHash, ...mediaBody } = tamperedMedia
    tamperedMedia.mediaRequirementsHash = await hashProductProductionValueV2(mediaBody)
    await expect(validateTextOpenWorldSystemFinalizeArtifactsV1({
      artifacts: { systemConfigs: system, mediaRequirements: tamperedMedia, contentBudget: budget },
      context: input.systemFinalizeContext,
    })).rejects.toThrow(/系统、媒资、预算或Hash被篡改/)

    const preflight = input.preflightResult.artifacts[0]!.payload as TextOpenWorldDeterministicPreflightV1
    expect(preflight.checks.map(check => check.category)).toEqual([
      'schema', 'hash-chain', 'reference', 'solvability', 'budget', 'consumer-slot',
    ])
    expect(preflight.checks.every(check => check.status === 'pass')).toBe(true)
    expect(preflight.result).toMatchObject({ blockingCheckKeys: [], readyForModelReviews: true })
    expect(preflight.reachability.reachableMainlineQuestKeys).toEqual(preflight.reachability.mainlineQuestKeys)
    expect(preflight.checks.find(check => check.key === 'preflight.references')!.targetArtifactKeys).toEqual([
      'text-open-world.quest-design-documents', 'text-open-world.scene-scripts',
      'text-open-world.choice-contracts', 'text-open-world.action-bindings',
    ])
    await expect(validateTextOpenWorldDeterministicPreflightV1({ artifact: preflight, rows: input.inputArtifacts })).resolves.toEqual(preflight)

    const tampered = structuredClone(preflight)
    tampered.reachability.protectedWaitQuestKeys = []
    const { deterministicPreflightHash: _hash, ...body } = tampered
    tampered.deterministicPreflightHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldDeterministicPreflightV1({ artifact: tampered, rows: input.inputArtifacts }))
      .rejects.toThrow(/预检结果或Hash被篡改/)
  }, 420_000)

  it('V1拒绝重哈希后让Director事件抢先执行Knowledge确认或成就授予', async () => {
    const input = await preflightFixture()
    const questRow = input.inputArtifacts.find(row => (
      row.artifactKey === 'text-open-world.quest-design-documents'
    ))!
    const quests = JSON.parse(questRow.payloadJson) as TextOpenWorldQuestDesignDocumentsV1
    const revealEffectKey = quests.knowledgeBindings![0]!.confirmationBindings[0]!.revealEffectKey
    const earnEffectKey = quests.achievementBindings![0]!.earnEffectKey

    const injectDirectorEffect = async (effectKey: string) => {
      const rows = structuredClone(input.inputArtifacts)
      const directorRow = rows.find(row => row.artifactKey === 'text-open-world.director-decks')!
      const director = JSON.parse(directorRow.payloadJson) as TextOpenWorldDirectorDecksV1
      const event = director.randomEvents.find(item => item.rumorKey === null)
      if (!event) throw new Error('测试需要一个非传闻Director事件')
      event.effectKeys.push(effectKey)
      const { directorDecksHash: _directorHash, ...directorBody } = director
      director.directorDecksHash = await hashProductProductionValueV2(directorBody)
      directorRow.payloadJson = JSON.stringify(director)
      directorRow.contentHash = await hashProductProductionValueV2(director)

      const systemRow = rows.find(row => row.artifactKey === 'text-open-world.system-configs')!
      const system = JSON.parse(systemRow.payloadJson) as TextOpenWorldSystemConfigsV1
      system.directorDecksHash = director.directorDecksHash
      const { systemConfigsHash: _systemHash, ...systemBody } = system
      system.systemConfigsHash = await hashProductProductionValueV2(systemBody)
      systemRow.payloadJson = JSON.stringify(system)
      systemRow.contentHash = await hashProductProductionValueV2(system)
      return rows
    }

    await expect(createTextOpenWorldDeterministicPreflightV1({
      rows: await injectDirectorEffect(revealEffectKey),
      createdAt: NOW + 27,
    })).rejects.toThrow(/Knowledge确认Effect没有唯一执行归属/)
    await expect(createTextOpenWorldDeterministicPreflightV1({
      rows: await injectDirectorEffect(earnEffectKey),
      createdAt: NOW + 28,
    })).rejects.toThrow(/成就Earn Effect没有唯一执行归属/)
  }, 420_000)

  it('旧P10 durable Context省略新合同标记时仍按Action v15和原Knowledge来源重验', async () => {
    const input = await systemFinalizeFixture()
    const legacyContext = structuredClone(input.systemFinalizeContext)
    delete legacyContext.questLifecycleActionVersion
    delete legacyContext.knowledgeProgressContract
    const { contextSelectionHash: _contextSelectionHash, ...legacyBody } = legacyContext
    legacyContext.contextSelectionHash = await hashProductProductionValueV2(legacyBody)
    const result = await executeSystemFinalize({
      ...input,
      systemFinalizeContext: legacyContext,
      systemFinalizeContextText: JSON.stringify(legacyContext),
    })
    const system = result.artifacts.find(item => item.artifactKey === 'text-open-world.system-configs')!.payload as TextOpenWorldSystemConfigsV1
    const media = result.artifacts.find(item => item.artifactKey === 'text-open-world.media-requirements')!.payload as TextOpenWorldMediaRequirementsV1
    const budget = result.artifacts.find(item => item.artifactKey === 'text-open-world.content-budget')!.payload as TextOpenWorldContentBudgetV1
    expect(system.runtimeModules.find(module => module.moduleKey === 'actions')).toMatchObject({ schemaVersion: 15 })
    expect(system.runtimeModules.find(module => module.moduleKey === 'knowledge')).toMatchObject({
      sourceArtifactKeys: ['text-open-world.scene-scripts', 'text-open-world.director-decks'],
    })
    await expect(validateTextOpenWorldSystemFinalizeArtifactsV1({
      artifacts: { systemConfigs: system, mediaRequirements: media, contentBudget: budget },
      context: legacyContext,
    })).resolves.toEqual({ systemConfigs: system, mediaRequirements: media, contentBudget: budget })
  }, 420_000)
})

describe('R-OPEN-WORLD3 · V2平衡与叙事语义评审 / 局部修复影响闭包', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('只在确定性预检之后评审，低于优秀线的问题定位到新Build局部修复并传播stale', async () => {
    const input = await qualityReviewFixture()
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.balance-review-input')).toMatchObject({ atomic: true, protectedFromTrim: true })
    expect(CONTEXT_SOURCE_BY_KEY.get('text-open-world.semantic-review-input')).toMatchObject({ atomic: true, protectedFromTrim: true })
    expect(getAgentSkillV1('text-open-world.production.balance-review.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.balance-review-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson', 'qualityJson'] }],
    })
    expect(getAgentSkillV1('text-open-world.production.semantic-review.v1')).toMatchObject({
      contextSourceKeys: ['text-open-world.semantic-review-input'],
      writeTargets: [{ table: 'productBuildArtifacts', fields: ['payloadJson', 'qualityJson'] }],
    })
    expect(input.balanceContext.preflight.result.readyForModelReviews).toBe(true)
    expect(input.semanticContext.preflight.result.readyForModelReviews).toBe(true)
    expect(input.semanticContext.mainline.endingRuntime.routes).toHaveLength(
      input.semanticContext.mainline.thread.endingKeys.length,
    )
    expect(input.semanticContext.mainline.endingRuntime.routes.every(route => (
      route.systemActionLabel.length > 0
      && route.fixedChoiceLabels.length === 1
      && route.naturalLanguageExamples.length === 2
    ))).toBe(true)
    expect(input.balanceEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.balance-review-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.semanticEvidence).toEqual([
      expect.objectContaining({ key: 'text-open-world.semantic-review-input', status: 'included', delivery: 'full' }),
    ])
    expect(input.semanticContext.version).toBe(2)
    const sceneTable = input.semanticContext.scenes
    if (Array.isArray(sceneTable)) throw new Error('新语义评审必须使用无损场景表格')
    const expandedScenes = sceneTable.rows.map(row => Object.fromEntries(sceneTable.fields.map((field, index) => [field, row[index]])))
    const accepted = await readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.build.id! })
    const sourceScenes = JSON.parse(accepted.find(row => row.artifactKey === 'text-open-world.scene-scripts')!.payloadJson) as TextOpenWorldSceneScriptsV1
    expect(expandedScenes).toEqual(sourceScenes.scenes.map(scene => ({
      key: scene.key, sourceKind: scene.sourceKind, sourceKey: scene.sourceKey, title: scene.title,
      openingText: scene.openingText, bodyText: scene.bodyText,
      attitudeOpenings: scene.attitudeOpenings, allowedKnowledgeClaimKeys: scene.allowedKnowledgeClaimKeys,
    })))
    const { contextSelectionHash: _legacySelectionHash, ...semanticBody } = input.semanticContext
    const legacyBody = { ...semanticBody, version: 1 as const, scenes: expandedScenes }
    const legacyContext = { ...legacyBody, contextSelectionHash: await hashProductProductionValueV2(legacyBody) } as TextOpenWorldSemanticReviewInputContextV1
    const legacyText = canonicalProductProductionJsonV2(legacyContext)
    expect(estimateTokens(input.semanticContextText)).toBeLessThan(estimateTokens(legacyText))
    const legacyResult = await executeQualityReview({ ...input, semanticContextText: legacyText }, 'semantic')
    await expect(validateTextOpenWorldSemanticReviewV1({
      artifact: legacyResult.artifacts[0]!.payload as TextOpenWorldSemanticReviewV1, context: legacyContext,
    })).resolves.toEqual(legacyResult.artifacts[0]!.payload)
    for (const scenes of [
      { ...sceneTable, fields: [...sceneTable.fields].reverse() },
      { ...sceneTable, rows: sceneTable.rows.slice(1) },
    ]) {
      const body = { ...semanticBody, scenes }
      await expect(executeQualityReview({
        ...input, semanticContextText: canonicalProductProductionJsonV2({ ...body, contextSelectionHash: await hashProductProductionValueV2(body) }),
      }, 'semantic')).rejects.toThrow(/场景表格字段或覆盖不精确/)
    }
    let budgetModelCalls = 0
    await expect(executeQualityReview({
      ...input, semanticTask: {
        ...input.semanticTask, budgetReservation: { ...input.semanticTask.budgetReservation, inputTokens: 1 },
      },
    }, 'semantic', async modelInput => { budgetModelCalls++; return qualityReviewRunner()(modelInput) }))
      .resolves.toBeDefined()
    expect(budgetModelCalls).toBe(1)
    const [balanceResult, semanticResult] = await Promise.all([
      executeQualityReview(input, 'balance'), executeQualityReview(input, 'semantic'),
    ])
    const balance = balanceResult.artifacts[0]!.payload as TextOpenWorldBalanceReviewV1
    const semantic = semanticResult.artifacts[0]!.payload as TextOpenWorldSemanticReviewV1
    expect(balance).toMatchObject({ verdict: 'pass', threshold: 70, minimumScore: 82 })
    expect(semantic).toMatchObject({ verdict: 'pass', threshold: 70, minimumScore: 82 })
    for (const review of [balance, semantic]) {
      expect(review.findings).toHaveLength(1)
      const repair = review.findings[0]!.repair
      expect(repair).toMatchObject({ mode: 'new-build-bounded-local-repair', mutatesAcceptedArtifact: false })
      expect(repair.staleTaskKeys).toContain(repair.targetTaskKey)
      expect(repair.staleTaskKeys).toContain('p10.system-finalize')
      expect(repair.staleTaskKeys).toContain('v1.deterministic-preflight')
      expect(repair.staleTaskKeys).toContain('v3.runtime-package')
      expect(repair.staleTaskKeys).toContain('qa.release')
    }
    expect(semantic.governance.humanPlaytimeCalibrationStillRequired).toBe(true)
    await expect(validateTextOpenWorldBalanceReviewV1({ artifact: balance, context: input.balanceContext })).resolves.toEqual(balance)
    await expect(validateTextOpenWorldSemanticReviewV1({ artifact: semantic, context: input.semanticContext })).resolves.toEqual(semantic)

    const tampered = structuredClone(semantic)
    tampered.findings[0]!.repair.staleTaskKeys = ['p9.scene-scripts']
    const { semanticReviewHash: _hash, ...body } = tampered
    tampered.semanticReviewHash = await hashProductProductionValueV2(body)
    await expect(validateTextOpenWorldSemanticReviewV1({ artifact: tampered, context: input.semanticContext }))
      .rejects.toThrow(/影响闭包或Hash被篡改/)
  }, 480_000)

  it('阻断低分不会伪装通过，伪造实体也不能生成修复指令', async () => {
    const input = await qualityReviewFixture()
    await expect(executeQualityReview(input, 'balance', qualityReviewRunner({ lowMetricNumber: 2 })))
      .rejects.toThrow(/评审要求新Build局部修复/)
    await expect(executeQualityReview(input, 'semantic', qualityReviewRunner({ invalidEntity: true })))
      .rejects.toThrow(/引用未知或重复实体/)
  }, 480_000)
})

describe('R-OPEN-WORLD3 · V3运行包装配与QA', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('从全部已验收生产产物装配统一ProductRuntimePackage并创建初始可玩投影', async () => {
    // Retain the previously frozen v19 repair graph; fresh v20 runs through the complete DAG below.
    const input = await qualityReviewFixture(questFinalizeRunner({ settledRepairs: true }), canonicalVendorNpcRunner(), true)
    const [balanceResult, semanticResult] = await Promise.all([
      executeQualityReview(input, 'balance'), executeQualityReview(input, 'semantic'),
    ])
    await acceptTaskArtifacts(input, balanceResult.artifacts, 'V2-balance')
    await acceptTaskArtifacts(input, semanticResult.artifacts, 'V2-semantic')
    const plan = await createTextOpenWorldProductionPlanV1({
      buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
      briefHash: input.briefRow.briefHash, brief: input.brief,
    })
    const task = structuredClone(plan.tasks.find(item => item.taskKey === 'v3.runtime-package')!)
    const accepted = await readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.build.id! })
    const requirements = JSON.parse(accepted.find(row => row.artifactKey === 'text-open-world.media-requirements')!
      .payloadJson) as TextOpenWorldMediaRequirementsV1
    const visualSlots = requirements.slots.filter(slot => (
      ['character-portrait', 'scene-background', 'ui-skin'] as const
    ).includes(slot.kind as 'character-portrait') && slot.productionMode !== 'fallback-only')
    const audioSlots = requirements.slots.filter(slot => (
      ['music', 'ambient-sound', 'sound-effect', 'voice'] as const
    ).includes(slot.kind as 'music') && slot.productionMode !== 'fallback-only')
    let visualIndex = 0
    let audioIndex = 0
    const mediaRows = new Map<string, (typeof accepted)[number]>()
    for (const [index, key] of task.inputArtifactKeys.filter(key => (
      key.startsWith('text-open-world.media.')
    )).entries()) {
      const visual = key.startsWith('text-open-world.media.visual.')
      const slot = visual ? visualSlots[visualIndex++]! : audioSlots[audioIndex++]!
      const row = structuredClone(accepted[0]!)
      row.id = 90_000 + index
      row.artifactKey = key
      row.kind = visual ? 'image' : 'audio'
      row.mediaKind = visual
        ? slot.kind === 'character-portrait' ? 'character-pose'
          : slot.kind === 'ui-skin' ? 'ui' : 'background'
        : slot.kind === 'music' ? 'bgm' : slot.kind === 'sound-effect' ? 'sfx'
          : slot.kind === 'voice' ? 'voice' : 'ambience'
      const capability = input.brief.capabilityRequirements.find(item => item.mediaClass === (
        visual ? 'image' : row.mediaKind === 'bgm' ? 'music' : row.mediaKind === 'voice' ? 'voice' : 'sfx'
      ))!
      row.requirementKey = capability.requirementKey
      row.producerReceiptHash = 'd'.repeat(64)
      row.payloadJson = JSON.stringify({ schema: 'storyforge.generated-media-artifact', version: 1 })
      row.metadataJson = JSON.stringify({
        assetKey: `asset.${index + 1}`, name: slot.title,
        width: visual ? 1200 : null, height: visual ? 675 : null,
        durationMs: visual ? null : 8_000, altText: slot.title,
        characterTag: '', sceneTag: slot.subjectKey,
        source: visual ? 'storyforge-procedural-svg-v1' : 'storyforge-procedural-audio-v1',
        license: 'CC0-1.0',
      })
      row.qualityJson = JSON.stringify({ deterministicRenderer: 'test', prototypeOnly: true })
      row.rightsJson = JSON.stringify({
        origin: 'procedural', adapterId: visual
          ? 'storyforge.procedural-svg.v1' : 'storyforge.procedural-audio.v1',
        license: 'CC0-1.0', commercialUse: true,
      })
      row.mimeType = visual ? 'image/png' : 'audio/wav'
      const blob = await putMediaBlobObject({
        scope: input.scope, data: new Uint8Array(128).fill(index + 1).buffer,
        mimeType: row.mimeType,
      })
      row.blobObjectId = blob.id!
      row.contentHash = blob.contentHash
      row.byteSize = blob.byteSize
      mediaRows.set(key, row)
    }
    const inputArtifacts = task.inputArtifactKeys.map(key => (
      accepted.find(row => row.artifactKey === key) ?? mediaRows.get(key)!
    ))
    expect(task.inputArtifactKeys.filter((_key, index) => !inputArtifacts[index])).toEqual([])
    const result = await createTextOpenWorldRuntimePackageExecutorV1({ now: () => NOW + 26 })({
      scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
      buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
      planHash: input.planHash, task, attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('v3-runtime-package'),
      contextText: '', inputArtifacts, capabilityBindings: [], authorResolution: null, signal: new AbortController().signal,
    })
    const runtimePackage = parseProductRuntimePackageV1(
      result.artifacts.find(item => item.artifactKey === 'text-open-world.runtime-package')!.payload,
    )
    expect(runtimePackage).toMatchObject({
      productType: 'text-open-world',
      definition: { enabledCapabilities: ['narrative', 'textOpenWorldVNext', 'presentation'] },
    })
    const modules = parseTextOpenWorldModulesV1(runtimePackage.textOpenWorldVNext!)
    expect(modules.quests.quests.every(quest => quest.tags.includes('区域探索'))).toBe(true)
    expect(modules.narrative.version).toBe(2)
    expect(modules.actions.version).toBe(19)
    expect(modules.progression.version).toBe(2)
    expect(modules.combat.version).toBe(4)
    if (modules.narrative.version !== 2 || modules.actions.version !== 19
      || modules.progression.version !== 2 || modules.combat.version !== 4) {
      throw new Error('新V3生产必须发布Narrative v2、Action v19及Progression v2/Combat v4严格战斗合同')
    }
    expect(modules.progression.skills.some(skill => skill.mechanic.kind === 'recovery')).toBe(true)
    expect(modules.progression.skills.filter(skill => skill.activation === 'passive')
      .every(skill => skill.mechanic.kind === 'passive-static')).toBe(true)
    expect(modules.progression.statuses.every(status => (
      status.duration.clock === 'target-turns'
      && status.duration.turns === 2
      && status.modifiers.length > 0
    ))).toBe(true)
    const acceptedScenes = JSON.parse(accepted.find(row => row.artifactKey === 'text-open-world.scene-scripts')!
      .payloadJson) as TextOpenWorldSceneScriptsV1
    const acceptedChoices = JSON.parse(accepted.find(row => row.artifactKey === 'text-open-world.choice-contracts')!
      .payloadJson) as TextOpenWorldChoiceContractsV1
    const acceptedBindings = JSON.parse(accepted.find(row => row.artifactKey === 'text-open-world.action-bindings')!
      .payloadJson) as TextOpenWorldActionBindingsV1
    const acceptedQuests = JSON.parse(accepted.find(row => row.artifactKey === 'text-open-world.quest-design-documents')!
      .payloadJson) as TextOpenWorldQuestDesignDocumentsV1
    const ordinaryService = acceptedQuests.catalogBindings.vendors.find(binding => binding.replacement)!
    const protectedService = acceptedQuests.catalogBindings.vendors.find(binding => !binding.replacement)!
    expect(ordinaryService.replacement).toBeDefined()
    const replacementService = ordinaryService.replacement!
    const originalVendor = modules.economy.vendors.find(vendor => vendor.key === ordinaryService.vendorKey)!
    const replacementVendor = modules.economy.vendors.find(vendor => vendor.key === replacementService.vendorKey)!
    expect(replacementVendor).toMatchObject({
      actorKey: replacementService.actorKey, locationKey: originalVendor.locationKey,
      inventoryEntries: originalVendor.inventoryEntries, buyCategories: originalVendor.buyCategories,
      sellCategories: originalVendor.sellCategories, buyPriceMultiplierBasisPoints: originalVendor.buyPriceMultiplierBasisPoints,
      sellPriceMultiplierBasisPoints: originalVendor.sellPriceMultiplierBasisPoints,
    })
    expect(modules.actors.serviceContinuity.find(rule => rule.serviceKey === ordinaryService.vendorKey))
      .toMatchObject({ policy: 'replace-on-owner-death', replacementActorKey: replacementService.actorKey, replacementServiceKey: replacementService.vendorKey })
    expect(modules.actors.serviceContinuity.find(rule => rule.serviceKey === replacementService.vendorKey))
      .toMatchObject({ policy: 'disappear-on-owner-death', replacementActorKey: null, replacementServiceKey: null })
    for (const actionKey of [replacementService.buyActionKey, replacementService.sellActionKey]) {
      expect(acceptedChoices.choices.find(choice => choice.actionKey === actionKey))
        .toMatchObject({ targetPolicy: 'fixed', targetKey: replacementService.vendorKey })
      expect(acceptedBindings.actions.find(action => action.actionKey === actionKey)!.fixedChoiceKeys.length).toBeGreaterThan(0)
    }
    let vendorState = createInitialTextOpenWorldSessionProjectionV1(runtimePackage.textOpenWorldVNext!).state
    vendorState.map.currentLocationKey = originalVendor.locationKey
    vendorState.map.locationKnowledgeByKey[originalVendor.locationKey] = 'visited'
    vendorState.map.regionKnowledgeByKey[modules.world.locations.find(location => location.key === originalVendor.locationKey)!.regionKey] = 'visited'
    if (!vendorState.map.revealedLocationKeys.includes(originalVendor.locationKey)) vendorState.map.revealedLocationKeys.push(originalVendor.locationKey)
    const scheduleCatalog = createTextOpenWorldActorScheduleCatalogV1(runtimePackage.textOpenWorldVNext!, modules)
    const vendorEffects = createTextOpenWorldEffectCatalogV1(runtimePackage.textOpenWorldVNext!)
    const economy = createTextOpenWorldEconomyCatalogV1(runtimePackage.textOpenWorldVNext!, modules)
    const settlePeriod = async (key: string, day: number) => {
      const period = modules['time-weather'].timePeriods.find(row => row.key === key)!
      vendorState.time.worldMinute = day * modules['time-weather'].minutesPerDay + period.startMinute
      const authorization = scheduleCatalog.prepare(vendorState)
      const plan = await vendorEffects.plan({ effectKeys: ['effect.system.settle-actor-schedules'], claimKey: `vendor-schedule.${day}.${key}`, state: vendorState, authorization })
      vendorState = (await vendorEffects.apply({ plan, state: vendorState })).state
    }
    const serviceAvailable = (vendorKey: string) => economy.project({ state: vendorState, vendorKey })[0]!.available
    await settlePeriod('period.day', 1)
    expect(serviceAvailable(ordinaryService.vendorKey)).toBe(true)
    expect(serviceAvailable(replacementService.vendorKey)).toBe(false)
    await settlePeriod('period.night', 1)
    expect(serviceAvailable(ordinaryService.vendorKey)).toBe(false)
    expect(serviceAvailable(replacementService.vendorKey)).toBe(false)
    await settlePeriod('period.day', 2)
    const lifecycle = createTextOpenWorldActorLifecycleCatalogV1(runtimePackage.textOpenWorldVNext!, modules)
    const death = {
      key: 'effect.test.owner-death', operation: 'change-actor-state' as const,
      payload: { actorKey: ordinaryService.actorKey, alive: false, present: false, locationKey: null, cause: 'player-attack' as const },
    }
    const transition = lifecycle.preview({ state: vendorState, effect: death })
    vendorState.actors[ordinaryService.actorKey] = transition.after
    expect(serviceAvailable(ordinaryService.vendorKey)).toBe(false)
    expect(serviceAvailable(replacementService.vendorKey)).toBe(true)
    expect(projectTextOpenWorldActorsV1({ runtimePackage: runtimePackage.textOpenWorldVNext!, state: vendorState, parsedModules: modules })
      .some(actor => actor.key === ordinaryService.actorKey)).toBe(false)
    expect(() => lifecycle.preview({ state: vendorState, effect: { ...death, payload: { ...death.payload, actorKey: protectedService.actorKey } } }))
      .toThrow('不能杀死受保护Actor')
    await settlePeriod('period.night', 2)
    expect(serviceAvailable(replacementService.vendorKey)).toBe(false)
    const invalidServiceOwner = structuredClone(runtimePackage.textOpenWorldVNext!)
    const invalidActors = invalidServiceOwner.modules.actors.payload as typeof modules.actors
    invalidActors.serviceContinuity.find(rule => rule.serviceKey === ordinaryService.vendorKey)!.replacementActorKey = protectedService.actorKey
    expect(() => parseTextOpenWorldModulesV1(invalidServiceOwner)).toThrow()
    await assertTextOpenWorldFulfillmentRuntimeV1(runtimePackage.textOpenWorldVNext!, acceptedQuests, input.questFinalizeContext)
    expect(acceptedQuests.governance.knowledgeProgressReady).toBe(true)
    const acceptedKnowledgeBindings = acceptedQuests.knowledgeBindings!
    const acceptedAchievementBindings = acceptedQuests.achievementBindings!
    expect(modules.knowledge.entries.map(entry => entry.key))
      .toEqual(acceptedKnowledgeBindings.map(binding => binding.knowledgeKey))
    expect(modules.knowledge.entries.map(entry => entry.sourceRefs))
      .toEqual(acceptedKnowledgeBindings.map(binding => binding.sourceClaimKeys))
    expect(modules.knowledge.entries.every(entry => entry.initialPlayerVisibility === 'hidden')).toBe(true)
    expect(modules.knowledge.rumors).toEqual(acceptedKnowledgeBindings.map(binding => ({
      key: binding.rumorKey,
      knowledgeKey: binding.knowledgeKey,
      text: binding.rumorText,
      reliability: binding.reliability,
    })))
    expect(modules.knowledge.achievements.map(achievement => achievement.key))
      .toEqual(acceptedAchievementBindings.map(binding => binding.achievementKey))
    expect(modules.knowledge.achievements.every(achievement => (
      achievement.grantAuthority === 'owner-action' && achievement.conditionKeys.length === 0
    ))).toBe(true)
    for (const binding of acceptedKnowledgeBindings) {
      for (const confirmation of binding.confirmationBindings) {
        expect(modules.actions.effects.find(effect => effect.key === confirmation.revealEffectKey))
          .toMatchObject({
            operation: 'reveal-knowledge',
            payload: { knowledgeKey: binding.knowledgeKey, visibility: 'known' },
          })
      }
    }
    for (const binding of acceptedAchievementBindings) {
      expect(modules.actions.effects.find(effect => effect.key === binding.earnEffectKey))
        .toMatchObject({ operation: 'earn-achievement', payload: { achievementKey: binding.achievementKey } })
    }
    expect(modules.narrative.scenes).toEqual(acceptedScenes.scenes.map(scene => ({
      key: scene.key, order: scene.order, sourceKind: scene.sourceKind, sourceKey: scene.sourceKey,
      title: scene.title, purpose: scene.purpose, regionKey: scene.regionKey,
      locationKey: scene.locationKey, questKey: scene.questKey, stageKey: scene.stageKey,
      objectiveKey: scene.objectiveKey, actorKey: scene.actorKey,
      interactionKey: scene.interactionKey, randomEventKey: scene.randomEventKey,
      participantKeys: scene.participantKeys,
      openingText: scene.openingText, bodyText: scene.bodyText,
      successText: scene.successText, failureText: scene.failureText,
      attitudeOpenings: scene.attitudeOpenings,
      allowedKnowledgeClaimKeys: scene.allowedKnowledgeClaimKeys,
      forbiddenFutureObjectiveKeys: scene.forbiddenFutureObjectiveKeys,
      availabilityConditionKeys: scene.availabilityConditionKeys,
      actionKeys: scene.actionKeys, fixedChoiceKeys: scene.fixedChoiceKeys,
    })))
    expect(modules.narrative.randomEventPresentations).toEqual(acceptedScenes.randomEventPresentations.map(event => ({
      key: event.key, order: event.order, randomEventKey: event.randomEventKey,
      openingText: event.openingText, resolutionText: event.resolutionText,
      rumorKey: event.rumorKey, rumorRequirementKey: event.rumorRequirementKey,
      rumorText: event.rumorText, reliability: event.reliability,
      sourceClaimKeys: event.sourceClaimKeys,
    })))
    expect(modules.actions.inputBindings).toEqual({
      sourceActionBindingsHash: acceptedBindings.actionBindingsHash,
      actions: acceptedBindings.actions,
      unmatchedNaturalLanguage: acceptedBindings.unmatchedNaturalLanguage,
      thresholds: acceptedBindings.thresholds,
      governance: acceptedBindings.governance,
    })
    expect(modules.narrative.storylines.filter(item => item.kind === 'mainline')).toHaveLength(1)
    expect(modules.world.locations.length).toBeGreaterThan(1)
    expect(modules.quests.quests.some(item => item.type === 'ordinary')).toBe(true)
    const restartActions = modules.actions.actions.filter(action => action.category === 'restart-quest')
    expect(restartActions.length).toBeGreaterThan(0)
    for (const restartAction of restartActions) {
      const questKey = restartAction.key.slice('action.restart.'.length)
      const offerScene = modules.narrative.scenes.find(scene => (
        scene.sourceKind === 'quest-offer' && scene.questKey === questKey
      ))!
      expect(restartAction.locationKeys).toEqual([offerScene.locationKey])
      expect(offerScene.actionKeys).toContain(restartAction.key)
    }
    const storyEvidencePackage = structuredClone(runtimePackage.textOpenWorldVNext!)
    const storyActions = storyEvidencePackage.modules.actions.payload as typeof modules.actions
    const outcome = storyActions.effects.find(effect => effect.key.startsWith('effect.story-outcome.'))!
    const evidenceKey = modules.items.items[0]!.key
    Object.assign(outcome, { operation: 'grant-item', payload: { itemKey: evidenceKey, quantity: 1, ifAbsent: true } })
    expect(() => parseTextOpenWorldModulesV1(storyEvidencePackage)).not.toThrow()
    Object.assign(outcome, { payload: { itemKey: 'item.forged', quantity: 1, ifAbsent: true } })
    expect(() => parseTextOpenWorldModulesV1(storyEvidencePackage)).toThrow()

    const missingAbandonCoverage = structuredClone(runtimePackage.textOpenWorldVNext!)
    const missingActions = missingAbandonCoverage.modules.actions.payload as any
    const unstartedAbandon = missingActions.actions.find((action: any) => (
      action.category === 'abandon-quest' && action.key.endsWith('.unstarted')
    ))
    missingActions.actions = missingActions.actions.filter((action: any) => action.key !== unstartedAbandon.key)
    missingActions.effects = missingActions.effects.filter((effect: any) => !unstartedAbandon.successEffectKeys.includes(effect.key))
    missingActions.inputBindings.actions = missingActions.inputBindings.actions
      .filter((binding: any) => binding.actionKey !== unstartedAbandon.key)
    expect(() => parseTextOpenWorldModulesV1(missingAbandonCoverage)).toThrow(/Stage覆盖/)

    const remoteRestartPackage = structuredClone(runtimePackage.textOpenWorldVNext!)
    const remoteModules = remoteRestartPackage.modules.actions.payload as any
    const remoteAction = remoteModules.actions.find((action: any) => action.key === restartActions[0]!.key)
    remoteAction.locationKeys = [modules.world.locations.find(location => (
      !restartActions[0]!.locationKeys.includes(location.key)
    ))!.key]
    expect(() => parseTextOpenWorldModulesV1(remoteRestartPackage)).toThrow(/原发布地点/)

    const legacyQuestWithV16Actions = structuredClone(runtimePackage.textOpenWorldVNext!)
    legacyQuestWithV16Actions.modules.quests.schemaVersion = 1
    ;(legacyQuestWithV16Actions.modules.quests.payload as any).version = 1
    expect(() => parseTextOpenWorldModulesV1(legacyQuestWithV16Actions)).toThrow(/Action v16必须搭配Quest v2/)

    const managedQuestKeys = new Set(modules.director.decks.flatMap(deck => deck.questKeys))
    const restartAction = restartActions.find(action => (
      managedQuestKeys.has(action.key.slice('action.restart.'.length))
      && action.requirementConditionKeys.length === 0
    )) ?? restartActions.find(action => managedQuestKeys.has(action.key.slice('action.restart.'.length)))!
    const restartQuestKey = restartAction.key.slice('action.restart.'.length)
    const restartDefinition = modules.quests.quests.find(quest => quest.key === restartQuestKey)!
    const restartOfferScene = modules.narrative.scenes.find(scene => (
      scene.sourceKind === 'quest-offer' && scene.questKey === restartQuestKey
    ))!
    const lifecycleProjection = createInitialTextOpenWorldSessionProjectionV1(runtimePackage.textOpenWorldVNext!)
    const restartInstance = Object.values(lifecycleProjection.state.quests.instancesByKey)
      .find(instance => instance.definitionKey === restartQuestKey)!
    expect(restartInstance).toMatchObject({ status: 'available', currentStageKey: null })
    const transitionCatalog = createTextOpenWorldQuestTransitionCatalogV1(runtimePackage.textOpenWorldVNext!)
    transitionCatalog.apply({
      state: lifecycleProjection.state,
      authorization: transitionCatalog.prepare({
        instanceKey: restartInstance.instanceKey,
        state: lifecycleProjection.state,
        transitions: [{ toStatus: 'revealed', stageKey: null }],
      }),
    })
    lifecycleProjection.director = structuredClone(lifecycleProjection.state.director)
    expect(lifecycleProjection.state.director.revealedQuestInstanceKeys).toContain(restartInstance.instanceKey)
    lifecycleProjection.state.quests.tracking.pinnedInstanceKeys = [restartInstance.instanceKey]

    const visitLocation = (projection: typeof lifecycleProjection, locationKey: string, participantKeys: string[] = []) => {
      const location = modules.world.locations.find(candidate => candidate.key === locationKey)!
      projection.state.map.currentLocationKey = locationKey
      projection.state.map.locationKnowledgeByKey[locationKey] = 'visited'
      projection.state.map.regionKnowledgeByKey[location.regionKey] = 'visited'
      if (!projection.state.map.revealedLocationKeys.includes(locationKey)) {
        projection.state.map.revealedLocationKeys.push(locationKey)
      }
      participantKeys.forEach(actorKey => {
        projection.state.actors[actorKey].alive = true
        projection.state.actors[actorKey].present = true
        projection.state.actors[actorKey].locationKey = locationKey
      })
    }
    const remoteLocation = modules.world.locations.find(location => location.key !== restartOfferScene.locationKey)!
    visitLocation(lifecycleProjection, remoteLocation.key)

    const actionRegistry = createTextOpenWorldActionRegistryV1(runtimePackage.textOpenWorldVNext!)
    const effectCatalog = createTextOpenWorldEffectCatalogV1(runtimePackage.textOpenWorldVNext!)
    const runLifecycleActionEvents = async (
      projection: typeof lifecycleProjection,
      action: typeof restartAction,
      firstSequence: number,
      commandId: string,
    ) => {
      const transitionEffects = action.successEffectKeys.map(effectKey => (
        modules.actions.effects.find(effect => effect.key === effectKey)!
      )).filter((effect): effect is Extract<typeof effect, { operation: 'transition-quest' }> => (
        effect.operation === 'transition-quest'
      ))
      const authorization = transitionCatalog.prepare({
        instanceKey: restartInstance.instanceKey,
        state: projection.state,
        transitions: transitionEffects.map(effect => ({
          toStatus: effect.payload.status,
          stageKey: effect.payload.stageKey,
        })),
      })
      const effectKeys = [...new Set([...action.costEffectKeys, ...action.successEffectKeys])]
      const plan = await effectCatalog.plan({
        effectKeys,
        claimKey: `claim.${commandId}`,
        state: projection.state,
        authorization,
      })
      const { receipt } = await effectCatalog.apply({ plan, state: structuredClone(projection.state) })
      const requestFingerprint = await hashProductProductionValueV2({ commandId, kind: 'request' })
      const commandStateHash = await hashProductProductionValueV2({ commandId, kind: 'command-state' })
      const outcomeFingerprint = await hashProductProductionValueV2({ commandId, kind: 'outcome' })
      const commandEvent: ProductRuntimeEvent = {
        projectId: 1,
        worldGroupId: null,
        sessionId: 1,
        sequence: firstSequence,
        type: 'text-open-world.command.committed',
        actorKey: action.actorScope,
        targetKey: restartInstance.instanceKey,
        commandId,
        baseSequence: projection.lastEventSequence,
        baseStateHash: plan.baseStateHash,
        createdAt: NOW + firstSequence,
        payloadJson: JSON.stringify({
          schema: 'storyforge.text-open-world.command-event',
          version: 1,
          envelope: {
            schema: 'storyforge.text-open-world.command',
            version: 1,
            commandId,
            sessionId: 1,
            actorKey: action.actorScope,
            actionKey: action.key,
            payload: { targetKey: restartInstance.instanceKey },
            baseSequence: projection.lastEventSequence,
            baseStateHash: plan.baseStateHash,
            source: 'fixed-choice',
            requestedAt: NOW + firstSequence,
          },
          requestFingerprint,
          resultingSequence: firstSequence,
          resultingStateHash: commandStateHash,
        }),
      }
      const effectEvent: ProductRuntimeEvent = {
        projectId: 1,
        worldGroupId: null,
        sessionId: 1,
        sequence: firstSequence + 1,
        type: 'text-open-world.effects.applied',
        actorKey: action.actorScope,
        targetKey: restartInstance.instanceKey,
        commandId,
        baseSequence: firstSequence,
        baseStateHash: plan.baseStateHash,
        createdAt: NOW + firstSequence + 1,
        payloadJson: JSON.stringify({
          schema: 'storyforge.text-open-world.effects-applied-event',
          version: 1,
          commandId,
          commandSequence: firstSequence,
          ruleset: projection.ruleset,
          randomEventSequences: [],
          outcome: 'success',
          reason: null,
          degradation: null,
          plan,
          receipt,
          outcomeFingerprint,
        }),
      }
      const afterCommand = applyTextOpenWorldSessionEventV1(projection, commandEvent)
      return {
        projection: applyTextOpenWorldSessionEventV1(afterCommand, effectEvent),
        events: [commandEvent, effectEvent] as const,
        plan,
      }
    }

    const unstartedAbandonAction = modules.actions.actions.find(action => (
      action.category === 'abandon-quest'
      && action.key === `action.abandon.${restartQuestKey}.unstarted`
    ))!
    expect(resolveActionAvailabilityForTest(actionRegistry, {
      actionKey: unstartedAbandonAction.key,
      targetKey: restartInstance.instanceKey,
      context: deriveTextOpenWorldContextsV1(lifecycleProjection).action,
    })).toBe(true)
    const abandonBaseline = structuredClone(lifecycleProjection)
    const abandoned = await runLifecycleActionEvents(
      lifecycleProjection,
      unstartedAbandonAction,
      1,
      'command.lifecycle.abandon',
    )
    expect(abandoned.projection.state.quests.instancesByKey[restartInstance.instanceKey]).toMatchObject({
      status: 'abandoned',
      currentStageKey: null,
    })
    expect(abandoned.projection.state.quests.tracking.pinnedInstanceKeys).not.toContain(restartInstance.instanceKey)
    expect(abandoned.projection.state.director.revealedQuestInstanceKeys).not.toContain(restartInstance.instanceKey)
    expect(abandoned.plan.impactDomains).toEqual(expect.arrayContaining(['quests', 'director']))
    let abandonReplay = structuredClone(abandonBaseline)
    for (const event of abandoned.events) abandonReplay = applyTextOpenWorldSessionEventV1(abandonReplay, event)
    expect(abandonReplay).toEqual(abandoned.projection)

    const remoteRestartAvailability = actionRegistry.project(deriveTextOpenWorldContextsV1(abandoned.projection).action)
      .find(entry => entry.action.key === restartAction.key)!
    expect(remoteRestartAvailability.available).toBe(false)
    expect(remoteRestartAvailability.unavailableReasons.map(reason => reason.code)).toContain('wrong-location')

    visitLocation(abandoned.projection, restartOfferScene.locationKey, restartOfferScene.participantKeys)
    expect(resolveActionAvailabilityForTest(actionRegistry, {
      actionKey: restartAction.key,
      targetKey: restartInstance.instanceKey,
      context: deriveTextOpenWorldContextsV1(abandoned.projection).action,
    })).toBe(true)
    const restartBaseline = structuredClone(abandoned.projection)
    const restarted = await runLifecycleActionEvents(
      abandoned.projection,
      restartAction,
      3,
      'command.lifecycle.restart',
    )
    expect(restarted.projection.state.quests.instancesByKey[restartInstance.instanceKey]).toMatchObject({
      status: 'active',
      currentStageKey: restartDefinition.stageKeys[0],
      terminalAtWorldMinute: null,
    })
    const restartedInstance = restarted.projection.state.quests.instancesByKey[restartInstance.instanceKey]
    const firstStage = modules.quests.stages.find(stage => stage.key === restartDefinition.stageKeys[0])!
    expect(firstStage.objectiveKeys.map(objectiveKey => restartedInstance.objectiveStatusByKey[objectiveKey]))
      .toEqual(firstStage.objectiveKeys.map(() => 'active'))
    expect(restarted.projection.state.director.revealedQuestInstanceKeys).toContain(restartInstance.instanceKey)
    expect(restarted.projection.state.director.activeQuestInstanceKeys).toContain(restartInstance.instanceKey)
    const lifecycleHistory = projectTextOpenWorldQuestHistoryV1({
      runtimePackage: runtimePackage.textOpenWorldVNext!,
      events: [...abandoned.events, ...restarted.events],
      instanceKey: restartInstance.instanceKey,
    })
    expect(lifecycleHistory.map(entry => entry.kind)).toEqual([
      'abandoned', 'reoffered', 'accepted', 'activated',
    ])
    expect(new Set(lifecycleHistory.map(entry => entry.instanceKey))).toEqual(new Set([restartInstance.instanceKey]))
    let restartReplay = structuredClone(restartBaseline)
    for (const event of restarted.events) restartReplay = applyTextOpenWorldSessionEventV1(restartReplay, event)
    expect(restartReplay).toEqual(restarted.projection)
    expect(() => actionRegistry.resolve({
      actionKey: restartAction.key,
      targetKey: restartInstance.instanceKey,
      context: deriveTextOpenWorldContextsV1(restarted.projection).action,
    })).toThrow(/Action不可用/)

    const endingActions = modules.actions.actions.filter(action => action.key.startsWith('action.ending.'))
    const endingConditions = modules.actions.conditions.filter(condition => (
      condition.key.startsWith('condition.ending.') && !condition.key.startsWith('condition.ending.eligibility.')
    ))
    const endingEligibilityConditions = modules.actions.conditions
      .filter(condition => condition.key.startsWith('condition.ending.eligibility.'))
    expect(endingActions).toHaveLength(modules.narrative.endings.length)
    expect(new Set(endingConditions.map(condition => JSON.stringify(condition.expression))).size)
      .toBe(modules.narrative.endings.length)
    expect(endingConditions.every(condition => JSON.stringify(condition.expression).includes('flag.ending.route')))
      .toBe(true)
    expect(endingEligibilityConditions).toHaveLength(modules.narrative.endings.length)
    expect(endingActions.every(action => (
      action.requirementConditionKeys.includes('condition.system.ending-selection-ready')
      && action.successEffectKeys.some(key => key.startsWith('effect.ending.route.'))
      && action.successEffectKeys.some(key => key.startsWith('effect.ending.reach.'))
    ))).toBe(true)
    const endingChoiceKeys = new Set(modules.narrative.fixedChoices
      .filter(choice => choice.key.startsWith('choice.ending.')).map(choice => choice.key))
    expect(endingChoiceKeys.size).toBe(modules.narrative.endings.length)
    expect(modules.narrative.scenes.some(scene => (
      endingActions.every(action => scene.actionKeys.includes(action.key))
      && [...endingChoiceKeys].every(key => scene.fixedChoiceKeys.includes(key))
    ))).toBe(true)
    const finalScene = modules.narrative.scenes.find(scene => (
      scene.sourceKind === 'quest-resolution'
      && scene.questKey === acceptedQuests.endingBindings.finalMainlineQuestKey
    ))!
    for (const route of acceptedQuests.endingBindings.routes) {
      expect(modules.actions.actions.find(action => action.key === route.actionKey))
        .toEqual(acceptedQuests.actions.find(action => action.key === route.actionKey))
      const acceptedChoice = acceptedChoices.choices.find(choice => (
        choice.sceneKey === finalScene.key && choice.actionKey === route.actionKey
      ))!
      expect(finalScene.fixedChoiceKeys).toContain(acceptedChoice.key)
      expect(modules.narrative.fixedChoices.find(choice => choice.key === acceptedChoice.key)).toMatchObject({
        sceneKey: finalScene.key, actionKey: route.actionKey, label: acceptedChoice.label,
      })
      expect(modules.actions.inputBindings.actions.find(binding => binding.actionKey === route.actionKey))
        .toEqual(acceptedBindings.actions.find(binding => binding.actionKey === route.actionKey))
    }
    expect(runtimePackage.narrative.choices.every(choice => choice.availableConditionJson !== '{}')).toBe(true)
    expect(modules.presentation.mediaSlots.filter(slot => slot.assetKey != null))
      .toHaveLength(mediaRows.size)
    expect(result.artifacts.find(item => item.artifactKey === 'text-open-world.integration-report')!.payload)
      .toMatchObject({
        media: {
          generatedBindingCount: mediaRows.size, playableCoverage: 1,
          qualityProfile: 'prototype', releaseReady: true,
        },
        rights: { evaluatedArtifactCount: mediaRows.size, complete: true, commercialPolicyPassed: true },
      })
    expect(createInitialTextOpenWorldSessionProjectionV1(runtimePackage.textOpenWorldVNext!))
      .toMatchObject({ lastEventSequence: 0 })

    // Only the independently assembled author preview above is used. Exercise
    // the client handoff with a deterministic intent, without a shipped game.
    const [{ seedCurrentProductBuild }, { generateTextOpenWorldRuntimeIntentV1 }, { McpApplication },
      { McpAuthorWindow }, { prepareMcpGrant }] = await Promise.all([
      import('../helpers/current-product-build'), import('../../src/lib/open-world/runtime-intent'),
      import('../../src/lib/storyforge-mcp/application'), import('../../src/lib/storyforge-mcp/author-window'),
      import('../../src/lib/storyforge-mcp/authorization'),
    ])
    const { session } = await seedCurrentProductBuild({ scope: input.scope, runtimePackage,
      worldRelease: { ...input.release, id: input.release.id! }, title: '作者场景选择校样' })
    const sessionId = session.id!
    const auth = { ...await prepareMcpGrant('workspace-author', input.scope.projectId),
      signal: new AbortController().signal, expiresAt: Date.now() + 45_000 }
    const actor = new McpAuthorWindow()
    vi.spyOn(actor, 'withSavedAuthorState').mockImplementation(run => run())
    const app = new McpApplication(auth, actor, vi.fn(), vi.fn(), vi.fn(), { start: vi.fn() })
    try {
      const view = await app.dispatch('storyforge_open_world_player_view', { sessionId })
      expect(view.state, JSON.stringify(view)).toBe('available')
      const { data, runtimeSourceHash, baseSequence, baseStateHash } = view.result as {
        runtimeSourceHash: string; baseSequence: number; baseStateHash: string
        data: { scenes: { scenes: { key: string; actionKeys: string[] }[] }
          actions: { actionKey: string; label: string; targetKey: string | null }[] }
      }
      const offer = data.scenes.scenes.flatMap(scene => data.actions.filter(action => scene.actionKeys.includes(action.actionKey))
        .map(action => ({ ...action, sceneKey: scene.key })))[0]
      if (!offer) throw new Error('Authored scene lacks a current action')
      const runAI = vi.fn(async () => JSON.stringify({ kind: 'mapped-action', actionKeys: [offer.actionKey],
        confidence: 0.98, choiceKeys: [], extractedArguments: { targetKey: offer.targetKey }, requiresConfirmation: true,
        rationale: '映射到校样当前已经允许的选项。', boundaryExplanation: null, replyText: '请核对这项选择。' }))
      const intent = await generateTextOpenWorldRuntimeIntentV1({ scope: input.scope, productRuntimeSessionId: sessionId,
        selectedSceneKey: offer.sceneKey, utterance: offer.label, runAI })
      const args = { sessionId, runtimeSourceHash, baseSequence, baseStateHash,
        runId: intent.runId, candidateHash: intent.candidateHash, optionKey: intent.options[0]!.optionKey }
      const apply = (requestKey: string, changes = {}) =>
        app.dispatch('storyforge_open_world_player_model_apply', { ...args, requestKey, ...changes })
      expect((await apply('refuse-another-intent', { candidateHash: 'f'.repeat(64) })).state).toBe('conflict')
      const pending = await apply('accept-authored-intent')
      expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
      expect((await app.dispatch('storyforge_open_world_player_view', { sessionId })).result)
        .toMatchObject({ baseSequence, baseStateHash })
      await app.approve(pending.operationId!)
      const result = await app.dispatch('storyforge_operation_get', { operationId: pending.operationId })
      expect(result).toMatchObject({ state: 'committed', result: { sessionId, baseSequence, phase: 'terminal', outcomeCommitted: true } })
      const { commandId, resultingSequence, resultingStateHash, receiptHash, observedSaveHead } = result.result as {
        commandId: string; resultingSequence: number; resultingStateHash: string; receiptHash: string
        observedSaveHead: { baseSequence: number; baseStateHash: string }
      }
      const { readTextOpenWorldFeedbackV1 } = await import('../../src/lib/open-world/feedback')
      expect(await readTextOpenWorldFeedbackV1({ sessionId, commandId })).toMatchObject({ resultingSequence, resultingStateHash, receiptHash })
      expect(resultingSequence).toBeGreaterThan(baseSequence)
      expect(observedSaveHead.baseSequence).toBeGreaterThan(resultingSequence)
      expect((await app.dispatch('storyforge_open_world_player_view', { sessionId })).result).toMatchObject(observedSaveHead)
      expect((await apply('accept-authored-intent')).result).toEqual(result.result)
      expect(runAI).toHaveBeenCalledTimes(1)
    } finally {
      app.dispose()
      actor.close()
    }

    const missingRightsInputs = structuredClone(inputArtifacts)
    missingRightsInputs.find(row => row.artifactKey.startsWith('text-open-world.media.'))!.rightsJson = '{}'
    await expect(createTextOpenWorldRuntimePackageExecutorV1({ now: () => NOW + 26 })({
      scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
      buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
      planHash: input.planHash, task, attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('v3-runtime-package-missing-rights'),
      contextText: '', inputArtifacts: missingRightsInputs, capabilityBindings: [], authorResolution: null, signal: new AbortController().signal,
    })).rejects.toThrow(/rights\.origin|权利/)

    const tamperedInputs = structuredClone(inputArtifacts)
    const semanticRow = tamperedInputs.find(row => row.artifactKey === 'text-open-world.semantic-review')!
    const tamperedSemantic = JSON.parse(semanticRow.payloadJson) as TextOpenWorldSemanticReviewV1
    tamperedSemantic.scores[0]!.rationale = `${tamperedSemantic.scores[0]!.rationale}（事后篡改）`
    semanticRow.payloadJson = JSON.stringify(tamperedSemantic)
    semanticRow.contentHash = await hashProductProductionValueV2(tamperedSemantic)
    await expect(createTextOpenWorldRuntimePackageExecutorV1({ now: () => NOW + 26 })({
      scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
      buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
      planHash: input.planHash, task, attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('v3-runtime-package-tampered'),
      contextText: '', inputArtifacts: tamperedInputs, capabilityBindings: [], authorResolution: null, signal: new AbortController().signal,
    })).rejects.toThrow(/自身Hash不匹配/)
    await acceptTaskArtifacts(input, result.artifacts, 'V3-runtime-package')

    const qaTask = plan.tasks.find(item => item.taskKey === 'qa.release')!
    const qaAccepted = await readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.build.id! })
    const qaResult = await createTextOpenWorldReleaseQaExecutorV1()({
      scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
      buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
      planHash: input.planHash, task: qaTask, attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('qa-release'), contextText: '',
      inputArtifacts: qaTask.inputArtifactKeys.map(key => qaAccepted.find(row => row.artifactKey === key)!),
      capabilityBindings: [], authorResolution: null, signal: new AbortController().signal,
    })
    expect(qaResult.artifacts[0]!.payload).toMatchObject({
      playable: true, releaseReady: true, mediaCoverage: 1,
    })

    const tamperedQaInputs = structuredClone(qaTask.inputArtifactKeys.map(key => (
      qaAccepted.find(row => row.artifactKey === key)!
    )))
    const reportRow = tamperedQaInputs.find(row => row.artifactKey === 'text-open-world.integration-report')!
    const tamperedReport = JSON.parse(reportRow.payloadJson) as TextOpenWorldIntegrationReportV1
    tamperedReport.media.releaseReady = false
    reportRow.payloadJson = JSON.stringify(tamperedReport)
    await expect(createTextOpenWorldReleaseQaExecutorV1()({
      scope: input.scope, productionId: input.production.id!, buildId: input.build.id!,
      buildNumber: input.build.buildNumber, controlEpoch: input.build.controlEpoch,
      planHash: input.planHash, task: qaTask, attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('qa-release-tampered-report'), contextText: '',
      inputArtifacts: tamperedQaInputs, capabilityBindings: [], authorResolution: null, signal: new AbortController().signal,
    })).rejects.toThrow(/IntegrationReport自身Hash不匹配/)
  }, 600_000)

  it.each(['corrected', 'unchanged'] as const)('P1逐字引文修复带回被拒绝证据，保留原始响应和调用上限：%s', async mode => {
    const instructionLocale = mode === 'corrected' ? 'en' : undefined
    if (instructionLocale) await prepareProjectCopyLocale(instructionLocale)
    const input = await creatorSchedulerFixture(instructionLocale)
    const grounded = curationRunner(input.brief.intent.protagonistRefs[0]!)
    const systems: string[] = []
    const contexts: string[] = []
    const outputs: string[] = []
    const outputBudgets: number[] = []
    let taskRunId = -1
    let rejectedEvidence = { path: 'claims[0].evidence[0]', unitKey: '', quote: '' }
    let exactQuote = ''
    const p1 = createTextOpenWorldSourceCurationExecutorV1({ runModel: async request => {
      systems.push(request.system)
      contexts.push(request.contextText)
      outputBudgets.push(request.maximumOutputTokens)
      const response = await grounded(request)
      const draft = JSON.parse(response.output)
      const unitKey = draft.claims[0].evidence[0].unitKey as string
      const unit = (JSON.parse(request.contextText) as {
        units: Array<{ unitKey: string; content: string }>
      }).units.find(row => row.unitKey === unitKey)!
      const currentQuote = unit.content.slice(0, 80)
      expect(unit.content.indexOf(currentQuote, 1)).toBe(-1)
      const rejectedQuote = `${currentQuote.slice(0, 1)}种${currentQuote.slice(1)}`
      expect(unit.content.includes(rejectedQuote)).toBe(false)
      if (systems.length === 1) {
        rejectedEvidence = { path: 'claims[0].evidence[0]', unitKey, quote: rejectedQuote }
        exactQuote = currentQuote
      }
      draft.version = 2
      draft.claims[0].evidence = [{ unitKey,
        quote: systems.length === 1 || mode === 'unchanged' ? rejectedQuote : currentQuote }]
      const output = JSON.stringify(draft)
      outputs.push(output)
      return { ...response, output }
    } })
    const stopAfterP1 = async () => {
      throw new ProductProductionDraftRejectedErrorV1('fixture stops after P1 evidence validation', {
        modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0,
        costUsd: 0, durationMs: 0, storageBytes: 0,
      })
    }
    const executor = createTextOpenWorldProductionExecutorV1({
      production: input.production, brief: input.brief,
      taskExecutors: {
        'p1.source-curation': execution => { taskRunId = execution.taskRunId!; return p1(execution) },
        'p2.experience-design': stopAfterP1,
        'p2.gameplay-ruleset': stopAfterP1,
        'p2.presentation-profile': stopAfterP1,
      },
    })
    const capabilityBindings = input.brief.capabilityRequirements
      .filter(row => row.mediaClass === 'text' || row.mediaClass === 'image')
      .map(row => ({ requirementKey: row.requirementKey, bindingHash: CAPABILITY_HASH,
        adapterId: row.mediaClass === 'image' ? 'storyforge.procedural-svg.v1' : 'configured-text.v1' }))
    const projection = await runProductProductionUntilBlockedV1({
      scope: input.scope, productionId: input.production.id!, executor, capabilityBindings,
    })
    expect(projection.tasks.find(task => task.taskKey === 'p1.source-curation')?.status)
      .toBe(mode === 'corrected' ? 'completed' : 'blocked')
    // The frozen fixture spans several batches. Only its rejected first
    // batch may be called twice; every later batch is called exactly once.
    expect(outputs).toHaveLength(new Set(contexts).size + 1)
    expect(contexts.filter(context => context === contexts[0])).toHaveLength(2)
    for (const context of new Set(contexts.slice(2))) {
      expect(contexts.filter(candidate => candidate === context)).toHaveLength(1)
    }
    expect(systems[0]).not.toContain('<validation-feedback>')
    const encodedFeedback = systems[1]!.split('<validation-feedback>')[1]!.split('</validation-feedback>')[0]!
    const feedback = JSON.parse(encodedFeedback) as string
    expect(feedback).toContain(await hashProductProductionValueV2(outputs[0]))
    if (instructionLocale) {
      expect(systems[0]).not.toMatch(/\p{Script=Han}/u)
      expect(feedback.split('\nrejectedEvidence=')[0]).not.toMatch(/\p{Script=Han}/u)
    } else expect(feedback).toContain('非逐字证据')
    expect(JSON.parse(feedback.split('\nrejectedEvidence=')[1]!)).toEqual(rejectedEvidence)
    expect(contexts[1]).toBe(contexts[0])
    expect(outputBudgets[1]).toBe(outputBudgets[0]!)
    const snapshot = await readAgentRunV1(input.scope, taskRunId)
    const responses = snapshot.events.filter(event => event.type === 'evidence.artifact.recorded'
      && typeof event.payload.stepId === 'string'
      && event.payload.stepId.startsWith('p1.source-curation.world.source-curation.batch.')
      && event.payload.artifactKind === 'raw-response')
    expect(responses).toHaveLength(outputs.length)
    for (const [index, event] of responses.entries()) {
      if (event.type !== 'evidence.artifact.recorded') throw new Error('unexpected response event')
      const raw = JSON.parse(await readAgentRunArtifactExactV1({
        projectId: input.scope.projectId, artifactKind: 'raw-response', contentHash: event.payload.contentHash,
      }))
      expect(raw.output).toBe(outputs[index])
    }
    const accepted = await readAcceptedBuildArtifacts({ scope: input.scope, buildId: input.build.id! })
    const ledger = accepted.find(row => row.artifactKey === 'text-open-world.source-ledger')
    if (mode === 'corrected') {
      expect(JSON.parse(ledger!.payloadJson).entries[0].evidence[0].quote).toBe(exactQuote)
    } else {
      expect(outputs).toHaveLength(2)
      expect(ledger).toBeUndefined()
      expect(outputs[1]).toBe(outputs[0])
    }
  }, 120_000)

  it('正式调度恢复把作者修复说明和失败原文送达真实分发器，原子输入及其他任务不受污染', async () => {
    const input = await creatorSchedulerFixture()
    const requirementKey = input.brief.capabilityRequirements.find(row => row.mediaClass === 'text')!.requirementKey
    const identity = {
      requirementKey, adapterId: 'configured-text.v1' as const, adapterVersion: 1 as const,
      provider: 'test', model: 'test-model', endpointOrigin: 'https://example.invalid',
      executionConfigHash: await hashProductProductionValueV2({ schema: 'test.execution-settings', version: 1 }),
      executionLocation: 'browser-direct' as const, credentialSource: 'existing-ai-config' as const,
      credentialPresent: true as const,
    }
    const capabilityHash = await hashProductProductionValueV2(identity)
    const receiptBody = { schema: 'storyforge.provider-binding-receipt' as const, version: 1 as const,
      ...identity, capabilityHash, boundAt: NOW }
    const receipt = { ...receiptBody, receiptHash: await hashProductProductionValueV2(receiptBody) }
    const grounded = curationRunner(input.brief.intent.protagonistRefs[0]!)
    const p2Runner = experienceRunner()
    let initialContext = ''
    let recoveredContext = ''
    let deliveredRepair = ''
    let calls = 0
    let downstreamReached = false
    const failedRaw = '{"schema":"rejected-model-draft"}'
    const note = '补齐主角和体验字段，保持原始来源与正式规模。'
    const executor = createTextOpenWorldProductionExecutorV1({
      production: input.production, brief: input.brief, textCapabilityReceipt: receipt,
      taskExecutors: {
        'p1.source-curation': createTextOpenWorldSourceCurationExecutorV1({ runModel: async request => (
          { ...await grounded(request), bindingReceipt: receipt }
        ) }),
        'p2.gameplay-ruleset': async execution => {
          downstreamReached = true
          expect(execution.repairFeedbackText).toBeUndefined()
          throw new ProductProductionDraftRejectedErrorV1('fixture stop after verified P2', {
            modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0,
            costUsd: 0, durationMs: 0, storageBytes: 0,
          })
        },
        'p2.presentation-profile': async execution => {
          expect(execution.repairFeedbackText).toBeUndefined()
          throw new ProductProductionDraftRejectedErrorV1('fixture stop independent P2 branch', {
            modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0,
            costUsd: 0, durationMs: 0, storageBytes: 0,
          })
        },
      },
      modelTransport: async request => {
        calls += 1
        expect(request.category).toBe('text-open-world.production.experience-design.v1')
        if (calls === 1) {
          initialContext = request.contextText
          expect(request.repairFeedbackText).toBeUndefined()
          return { output: failedRaw, bindingReceipt: receipt, usage: { inputTokens: 41, outputTokens: 13 } }
        }
        recoveredContext = request.contextText
        deliveredRepair = request.repairFeedbackText ?? ''
        return { ...await p2Runner(request), bindingReceipt: receipt, usage: { inputTokens: 60, outputTokens: 22 } }
      },
    })
    const capabilityBindings = input.brief.capabilityRequirements
      .filter(row => row.mediaClass === 'text' || row.mediaClass === 'image')
      .map(row => ({ requirementKey: row.requirementKey,
        bindingHash: row.mediaClass === 'text' ? capabilityHash : CAPABILITY_HASH,
        adapterId: row.mediaClass === 'image' ? 'storyforge.procedural-svg.v1' : 'configured-text.v1' }))
    const first = await runProductProductionUntilBlockedV1({ scope: input.scope,
      productionId: input.production.id!, executor, capabilityBindings })
    expect(first.tasks.find(task => task.taskKey === 'p2.experience-design')?.status).toBe('blocked')
    const blocked = (await db.productProductions.get(input.production.id!))!
    await executeProductProductionCommand({ scope: input.scope, productionId: input.production.id!, command: {
      type: 'resolve-blocker', commandId: 'repair-feedback.retry', expectedStateRevision: blocked.stateRevision,
      blockerKey: 'p2.experience-design', resolution: { action: 'retry', note },
    } })
    const second = await runProductProductionUntilBlockedV1({ scope: input.scope,
      productionId: input.production.id!, executor, capabilityBindings })
    expect(second.tasks.find(task => task.taskKey === 'p2.experience-design')?.status,
      (await db.productBuilds.get(second.buildId))!.failureJson).toBe('completed')
    expect(calls).toBe(2)
    expect(recoveredContext).toBe(initialContext)
    const feedback = JSON.parse(deliveredRepair)
    expect(feedback).toMatchObject({ taskKey: 'p2.experience-design', authorRepairNote: note })
    expect(feedback.previous.evidence).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'raw-response', content: failedRaw }),
    ]))
    expect(downstreamReached).toBe(true)
    expect((await db.agentRunArtifacts.toArray()).some(artifact => (
      artifact.artifactKind === 'source-snapshot' && artifact.content === deliveredRepair
    ))).toBe(true)
  }, 120_000)

  it('P1完成后的P2恢复将冻结Plan和沿用产物原子提交，失败回滚且不重调P1', async () => {
    const input = await creatorSchedulerFixture()
    const production = (await db.productProductions.get(input.production.id!))!
    let p1Calls = 0
    let p2Calls = 0
    const grounded = curationRunner(input.brief.intent.protagonistRefs[0]!)
    const executor = createTextOpenWorldProductionExecutorV1({
      production, brief: input.brief,
      taskExecutors: {
        'p1.source-curation': createTextOpenWorldSourceCurationExecutorV1({
          runModel: request => { p1Calls += 1; return grounded(request) },
        }),
        'p2.experience-design': async () => {
          p2Calls += 1
          throw new ProductProductionDraftRejectedErrorV1('fixture P2 rejected before dispatch', {
            modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0,
            costUsd: 0, durationMs: 0, storageBytes: 0,
          })
        },
      },
    })
    const capabilityBindings = input.brief.capabilityRequirements
      .filter(requirement => requirement.mediaClass === 'text' || requirement.mediaClass === 'image')
      .map(requirement => ({ requirementKey: requirement.requirementKey, bindingHash: CAPABILITY_HASH,
        adapterId: requirement.mediaClass === 'image' ? 'storyforge.procedural-svg.v1' : 'configured-text.v1' }))
    const first = await runProductProductionUntilBlockedV1({
      scope: input.scope, productionId: production.id!, executor, capabilityBindings,
    })
    expect(first.buildStatus).toBe('recovery-required')
    expect(first.tasks.find(task => task.taskKey === 'p1.source-curation')?.status).toBe('completed')
    const initialP1Calls = p1Calls
    expect(initialP1Calls).toBeGreaterThan(0)
    const before = (await db.productBuilds.get(first.buildId))!
    const p1Task = JSON.parse(before.planJson).tasks.find((task: { taskKey: string }) => task.taskKey === 'p1.source-curation')
    const blockedProduction = (await db.productProductions.get(production.id!))!
    await executeProductProductionCommand({ scope: input.scope, productionId: production.id!, command: {
      type: 'resolve-blocker', commandId: 'p1-carry.retry', expectedStateRevision: blockedProduction.stateRevision,
      blockerKey: 'p2.experience-design', resolution: { action: 'retry', note: '恢复已授权制作' },
    } })
    const recoveryBuild = (await db.productBuilds.get(first.buildId))!
    const recoveryRows = await db.productBuildArtifacts.where('buildId').equals(first.buildId).toArray()
    const targetPlan = { ...JSON.parse(before.planJson), controlEpoch: recoveryBuild.controlEpoch }
    const carryInput = { scope: input.scope, buildId: first.buildId, fromControlEpoch: before.controlEpoch,
      toControlEpoch: recoveryBuild.controlEpoch, artifactKeys: p1Task.outputArtifactKeys, targetPlan }
    await expect(prepareTextOpenWorldProductBuildEpochCarryV1({ ...carryInput,
      targetPlan: { ...targetPlan, tasks: targetPlan.tasks.slice(1) },
    })).rejects.toThrow(/冻结 Plan 的精确 epoch 重绑/)
    const commit = await prepareTextOpenWorldProductBuildEpochCarryV1(carryInput)
    await expect(commit()).rejects.toThrow(/原子提交/)
    // Even after the carry rows have been written inside the transaction, a
    // missing Plan transition rolls everything back rather than stranding an epoch.
    await expect(commit(async () => {})).rejects.toThrow(/目标 Plan 身份不闭合/)
    expect(await db.productBuilds.get(first.buildId)).toEqual(recoveryBuild)
    expect(await db.productBuildArtifacts.where('buildId').equals(first.buildId).toArray()).toEqual(recoveryRows)
    const second = await runProductProductionUntilBlockedV1({
      scope: input.scope, productionId: production.id!, executor, capabilityBindings,
    })
    expect(second.buildStatus).toBe('recovery-required')
    expect(second.controlEpoch).toBe(recoveryBuild.controlEpoch)
    expect(p2Calls, (await db.productBuilds.get(first.buildId))!.failureJson).toBe(2)
    expect(p1Calls).toBe(initialP1Calls)
    const after = (await db.productBuilds.get(first.buildId))!
    expect(JSON.parse(after.planJson)).toEqual(targetPlan)
    expect(after.planHash).toBe(await hashProductProductionValueV2(targetPlan))
    const carried = (await readAcceptedBuildArtifacts({ scope: input.scope, buildId: first.buildId }))
      .filter(row => p1Task.outputArtifactKeys.includes(row.artifactKey))
    expect(carried).toHaveLength(3)
    for (const row of carried) {
      const source = recoveryRows.find(prior => prior.artifactKey === row.artifactKey && prior.controlEpoch === before.controlEpoch)!
      expect(row).toMatchObject({ status: 'carried-forward', controlEpoch: recoveryBuild.controlEpoch,
        payloadJson: source.payloadJson, contentHash: source.contentHash,
        carriedFrom: { version: source.version, contentHash: source.contentHash } })
    }
    const beforeAttempts = JSON.parse(before.budgetLedgerJson).attempts
    const afterAttempts = JSON.parse(after.budgetLedgerJson).attempts
    expect(afterAttempts.slice(0, beforeAttempts.length)).toEqual(beforeAttempts)
    const readGovernance = () => readTextOpenWorldArtifactGovernanceV1({ scope: input.scope, productionId: production.id! })
    const baseline = await readGovernance()
    const currentP1 = (view: Awaited<ReturnType<typeof readGovernance>>) => view.artifacts.filter(row =>
      row.currentEpoch && p1Task.outputArtifactKeys.includes(row.artifactKey))
    expect(currentP1(baseline).map(row => row.productionValidation)).toEqual(Array(3).fill('production-validated'))
    await db.productBuildArtifacts.bulkAdd(Array.from({ length: 600 }, (_, index) => ({
      ...carried[0]!, id: undefined, version: 10_000 + index, controlEpoch: before.controlEpoch,
      status: 'invalid' as const, producerRunId: 900_000 + index, carriedFrom: null, parentArtifactHash: null,
      payloadJson: '{}', metadataJson: '{}', qualityJson: '{}', rightsJson: '{}', byteSize: 2,
    })))
    const withHistory = await readGovernance()
    expect(withHistory.artifacts).toHaveLength(baseline.artifacts.length + 600)
    expect(currentP1(withHistory)).toEqual(currentP1(baseline))
    const exactParentId = recoveryRows.find(row => row.artifactKey === carried[0]!.artifactKey
      && row.version === carried[0]!.carriedFrom!.version)!.id!
    // Snapshot the post-carry parent, whose historical status was finalized by the scheduler.
    const exactParent = (await db.productBuildArtifacts.get(exactParentId))!
    await db.productBuildArtifacts.update(exactParent.id!, { rightsJson: '{"changed":"parent-proof"}' })
    const tampered = await readGovernance()
    expect(currentP1(tampered).some(row => row.productionValidation !== 'production-validated')).toBe(true)
    await db.productBuildArtifacts.put(exactParent)
    expect(currentP1(await readGovernance())).toEqual(currentP1(baseline))
  }, 120_000)

  it('G7-01至G7-06 盐脊完整DAG产出叙事玩法闭环与最低媒资', { tags: ['manual-media'], timeout: 600_000 }, async () => {

    const input = await creatorSchedulerFixture()

    expect(input.characterIds).toHaveLength(7)
    expect(await db.importantLocations.where('projectId').equals(input.scope.projectId).count()).toBe(10)
    expect(await db.storyArcs.where('projectId').equals(input.scope.projectId).count()).toBe(3)
    const production = (await db.productProductions.get(input.production.id!))!
    let p1Calls = 0
    let p1ModelAttempts = 0
    const p1OutputBudgets: number[] = []
    const p1Systems: string[] = []
    const groundedCuration = curationRunner(input.brief.intent.protagonistRefs[0]!)
    const p1Executor = createTextOpenWorldSourceCurationExecutorV1({
      runModel: async request => {
        p1ModelAttempts += 1
        p1OutputBudgets.push(request.maximumOutputTokens)
        p1Systems.push(request.system)
        const response = await groundedCuration(request)
        return p1ModelAttempts === 1
          ? { ...response, output: JSON.stringify({ schema: 'invalid-first-p1-response' }) }
          : response
      },
      now: () => NOW + 3,
    })
    let remainingP2RecoveryChecks = 2
    const p2Executor = createTextOpenWorldExperienceDesignExecutorV1({ runModel: experienceRunner(), now: () => NOW + 4 })
    const executor = createTextOpenWorldProductionExecutorV1({
      production,
      brief: input.brief,
      taskExecutors: {
        'p1.source-curation': async execution => {
          p1Calls += 1
          return p1Executor(execution)
        },
        'p2.experience-design': async execution => {
          if (remainingP2RecoveryChecks-- > 0) throw new ProductProductionDraftRejectedErrorV1('fixture visible P2 recovery', {
            modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0,
            costUsd: 0, durationMs: 0, storageBytes: 0,
          })
          return p2Executor(execution)
        },
        'p2.gameplay-ruleset': async execution => {
          const result = await createTextOpenWorldGameplayRulesetExecutorV1({ runModel: rulesetRunner(), now: () => NOW + 5 })(execution)
          // The real sample started with this exact historical ruleset. Exercise
          // its unchanged Hash through item preflight, fresh P8F and final runtime.
          result.artifacts[0]!.payload = await prePurchaseRulesetFixture(result.artifacts[0]!.payload as TextOpenWorldGameplayRulesetSkeletonV1)
          return result
        },
        'p2.presentation-profile': createTextOpenWorldPresentationProfileExecutorV1({ runModel: presentationProfileRunner(), now: () => NOW + 21 }),
        'p3.story-architecture': createTextOpenWorldStoryArchitectureExecutorV1({ runModel: storyArchitectureRunner(), now: () => NOW + 7 }),
        'p4.region-skeleton': createTextOpenWorldRegionSkeletonExecutorV1({ runModel: regionSkeletonRunner(), now: () => NOW + 8 }),
        'p4.player-build': createTextOpenWorldPlayerBuildExecutorV1({ runModel: playerBuildRunner(), now: () => NOW + 6 }),
        'p5.mainline': createTextOpenWorldMainlineExecutorV1({ runModel: mainlineRunner(), now: () => NOW + 9 }),
        'p6.significant-threads': createTextOpenWorldSignificantThreadsExecutorV1({ runModel: significantThreadsRunner({ saltRidgeAcceptance: true }), now: () => NOW + 10 }),
        'p7.region-narrative-packs': createTextOpenWorldRegionNarrativePacksExecutorV1({ runModel: regionNarrativePacksRunner({ saltRidgeAcceptance: true }), now: () => NOW + 11 }),
        'p8.quest-skeletons': createTextOpenWorldQuestSkeletonsExecutorV1({ runModel: questSkeletonsRunner({ saltRidgeAcceptance: true }), now: () => NOW + 12 }),
        'p8.catalog.progression': createTextOpenWorldProgressionCatalogsExecutorV1({ runModel: progressionCatalogsRunner({ saltRidgeAcceptance: true }), now: () => NOW + 13 }),
        'p8.catalog.encounters': createTextOpenWorldEncounterCatalogExecutorV1({ runModel: encounterCatalogRunner({ saltRidgeAcceptance: true }), now: () => NOW + 14 }),
        'p8.catalog.items-rewards': createTextOpenWorldItemRewardCatalogExecutorV1({ runModel: itemRewardCatalogRunner({ saltRidgeAcceptance: true }), now: () => NOW + 15 }),
        'p8.catalog.crafting-economy': createTextOpenWorldCraftingEconomyCatalogExecutorV1({ runModel: craftingEconomyRunner({ saltRidgeAcceptance: true }), now: () => NOW + 16 }),
        'p8.catalog.npc-runtime': createTextOpenWorldNpcRuntimeCatalogExecutorV1({ runModel: npcRuntimeRunner(), now: () => NOW + 17 }),
        'p8.catalog.map-interactions': createTextOpenWorldMapInteractionCatalogExecutorV1({ runModel: mapInteractionRunner(), now: () => NOW + 18 }),
        'p8f.quest-finalize': createTextOpenWorldQuestFinalizeExecutorV1({ runModel: questFinalizeRunner({ saltRidgeAcceptance: true }), now: () => NOW + 19 }),
        'p9.scene-scripts': createTextOpenWorldSceneScriptsExecutorV1({ runModel: sceneScriptsRunner(), now: () => NOW + 20 }),
        'p10.system-finalize': createTextOpenWorldSystemFinalizeExecutorV1({ runModel: systemFinalizeRunner(), now: () => NOW + 22 }),
        'v2.balance-review': createTextOpenWorldBalanceReviewExecutorV1({ runModel: qualityReviewRunner(), now: () => NOW + 24 }),
        'v2.semantic-review': createTextOpenWorldSemanticReviewExecutorV1({ runModel: qualityReviewRunner(), now: () => NOW + 25 }),
      },
    })
    const bindings = input.brief.capabilityRequirements
      .filter(requirement => requirement.mediaClass === 'text' || requirement.mediaClass === 'image')
      .map(requirement => ({
        requirementKey: requirement.requirementKey,
        bindingHash: CAPABILITY_HASH,
        adapterId: requirement.mediaClass === 'image'
          ? 'storyforge.procedural-svg.v1' : 'configured-text.v1',
      }))
    let injected = false
    await expect(runProductProductionUntilBlockedV1({
      scope: input.scope, productionId: production.id!, executor, capabilityBindings: bindings,
      onDurableBoundary(boundary, snapshot) {
        if (!injected && boundary === 'candidate.checkpoint'
          && snapshot.contract.scope.productProduction?.taskKey === 'p1.source-curation') {
          injected = true
          throw new Error('injected-open-world-process-crash')
        }
      },
    })).rejects.toThrow('injected-open-world-process-crash')
    expect(p1Calls).toBe(2)
    expect(p1Systems[0]).not.toContain('<validation-feedback>')
    expect(p1Systems[1]).toContain('<validation-feedback>')
    expect(p1Systems[1]).toContain('curation')
    expect(p1OutputBudgets[1]).toBe(p1OutputBudgets[0]!)
    let projection
    try {
      for (let retry = 0; retry < 2; retry += 1) {
        const blocked = await runProductProductionUntilBlockedV1({
          scope: input.scope, productionId: production.id!, executor, capabilityBindings: bindings,
        })
        expect(blocked.buildStatus).toBe('recovery-required')
        const current = (await db.productProductions.get(production.id!))!
        await executeProductProductionCommand({ scope: input.scope, productionId: production.id!, command: {
          type: 'resolve-blocker', commandId: `salt-ridge.p2-retry.${retry}`, expectedStateRevision: current.stateRevision,
          blockerKey: 'p2.experience-design', resolution: { action: 'retry', note: '测试跨epoch沿用及最终封存' },
        } })
      }
      projection = await runProductProductionUntilBlockedV1({
        scope: input.scope, productionId: production.id!, executor, capabilityBindings: bindings,
      })
    } catch (error) {
      const failedBuild = await db.productBuilds.get(input.build.id!)
      throw new Error(`${error instanceof Error ? error.message : String(error)}\nBuild=${JSON.stringify({
        status: failedBuild?.status,
        controlEpoch: failedBuild?.controlEpoch,
        stateRevision: failedBuild?.stateRevision,
        failureJson: failedBuild?.failureJson,
        resumeState: failedBuild?.resumeState,
      }, null, 2)}`)
    }
    expect(p1Calls).toBe(2)

    const projectedBuild = await db.productBuilds.get(projection.buildId)
    expect(
      projection,
      `projection=${JSON.stringify(projection, null, 2)}\nfailure=${projectedBuild?.failureJson}`,
    ).toMatchObject({ terminal: true, buildStatus: 'release-ready' })
    expect(projection.tasks.every(task => task.status === 'completed')).toBe(true)
    const build = projectedBuild!
    const budgetLedger = JSON.parse(build.budgetLedgerJson) as {
      attempts: Array<{ taskKey: string; usage: { modelCalls: number } | null }>
    }
    expect(budgetLedger.attempts
      .filter(attempt => attempt.taskKey === 'p1.source-curation')
      .reduce((sum, attempt) => sum + (attempt.usage?.modelCalls ?? 0), 0)).toBe(p1ModelAttempts)
    const storedPlan = JSON.parse(build.planJson) as { tasks: Array<{ taskKey: string }> }
    expect(storedPlan.tasks.map(task => task.taskKey)).toEqual(expect.arrayContaining([
      'p0.source-lock', 'p10.system-finalize', 'v3.runtime-package', 'qa.release',
    ]))
    const artifacts = await readAcceptedBuildArtifacts({ scope: input.scope, buildId: projection.buildId })
    expect(artifacts.some(row => row.artifactKey === 'runtime.package')).toBe(false)
    expect(artifacts.find(row => row.artifactKey === 'text-open-world.runtime-package')).toBeTruthy()
    expect(artifacts.find(row => row.artifactKey === 'text-open-world.quality-report')).toBeTruthy()
    const saltRidgeMainline = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.mainline-thread',
    )!.payloadJson) as TextOpenWorldMainlineThreadV1
    const saltRidgeSignificant = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.significant-threads',
    )!.payloadJson) as TextOpenWorldSignificantThreadsV1
    const saltRidgePacks = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.region-narrative-packs',
    )!.payloadJson) as TextOpenWorldRegionNarrativePacksV1
    const saltRidgeSkeletons = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.quest-skeletons',
    )!.payloadJson) as TextOpenWorldQuestSkeletonsV1
    const saltRidgeProgression = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.progression-catalogs',
    )!.payloadJson) as TextOpenWorldProgressionCatalogsV1
    const saltRidgeEncounters = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.enemy-encounter-catalog',
    )!.payloadJson) as TextOpenWorldEnemyEncounterCatalogV1
    const saltRidgeItems = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.item-reward-catalog',
    )!.payloadJson) as TextOpenWorldItemRewardCatalogV1
    const saltRidgeEconomy = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.crafting-economy-catalog',
    )!.payloadJson) as TextOpenWorldCraftingEconomyCatalogV1
    const saltRidgeQuests = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.quest-design-documents',
    )!.payloadJson) as TextOpenWorldQuestDesignDocumentsV1
    const saltRidgeScenes = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.scene-scripts',
    )!.payloadJson) as TextOpenWorldSceneScriptsV1
    const saltRidgeDirector = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.director-decks',
    )!.payloadJson) as TextOpenWorldDirectorDecksV1
    const saltRidgeContentBudget = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.content-budget',
    )!.payloadJson) as TextOpenWorldContentBudgetV1
    const saltRidgeMedia = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.media-requirements',
    )!.payloadJson) as TextOpenWorldMediaRequirementsV1
    const saltRidgeEndings = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.ending-contracts',
    )!.payloadJson) as { endings: Array<{ title: string }> }
    expect(saltRidgeMainline.governance.order).toBe('strict-sequential')
    expect(saltRidgeMainline.stages.map(stage => stage.title)).toEqual([
      '来信与低潮', '空白水尺', '两地的水', '旧机之下', '谁动了潮门', '引潮机决战', '新的潮线',
    ])
    expect(saltRidgeEndings.endings.map(ending => ending.title)).toEqual(['共潮议约', '分井新路'])
    expect(saltRidgeSignificant.threads.map(thread => [thread.ownerKind, thread.title])).toEqual([
      ['character', '不再守空井'], ['region', '盐路归谁'],
    ])
    const characterThread = saltRidgeSignificant.threads[0]!
    const regionalThread = saltRidgeSignificant.threads[1]!
    expect(saltRidgeSignificant.stages.filter(stage => stage.threadKey === characterThread.key)
      .some(stage => stage.gameplayFocus.includes('combat'))).toBe(true)
    expect(saltRidgeSignificant.stages.filter(stage => stage.threadKey === regionalThread.key)).toHaveLength(4)
    expect(saltRidgePacks.packs.flatMap(pack => pack.characterRequirements)
      .filter(requirement => requirement.significantThreadKeys.includes(regionalThread.key)).length).toBeGreaterThanOrEqual(4)
    const significantSkeletons = saltRidgeSkeletons.quests.filter(quest => quest.type === 'significant')
    expect(significantSkeletons).toHaveLength(saltRidgeSignificant.stages.length)
    const ordinaryTitles = [
      '仓道里的盐蜥', '丢失的盐灯', '集市假药', '失控的驮兽',
      '枯井回声', '迟到的水车', '拾潮人的绳结', '无主的测潮箱',
    ]
    const templateTitles = ['失踪运盐人', '道路阻断', 'NPC资源委托', '潮井污染', '地区寻宝']
    expect(saltRidgeSkeletons.quests.filter(quest => quest.type === 'ordinary').map(quest => quest.title))
      .toEqual(ordinaryTitles)
    expect(saltRidgeSkeletons.quests.filter(quest => quest.type === 'template').map(quest => quest.title))
      .toEqual(templateTitles)
    expect(saltRidgePacks.coverage).toMatchObject({
      ordinaryQuestSeedCount: 8,
      requiredOrdinaryQuestSeedCount: 8,
      taskTemplateSeedCount: 5,
      requiredTaskTemplateSeedCount: 5,
      randomEventSeedCount: 16,
      requiredRandomEventSeedCount: 16,
    })
    expect(saltRidgePacks.packs.map(pack => [
      pack.ordinaryQuestSeeds.length,
      pack.taskTemplateSeeds.length,
      pack.randomEventSeeds.length,
    ])).toEqual([[4, 3, 8], [4, 2, 8]])
    const baseRandomSeedKeys = new Set(saltRidgePacks.packs.flatMap(pack => pack.randomEventSeeds.map(seed => seed.key)))
    const baseRandomEvents = saltRidgeDirector.randomEvents.filter(event => baseRandomSeedKeys.has(event.sourceSeedKey))
    expect(saltRidgeDirector.templates).toHaveLength(5)
    expect(saltRidgeDirector.templates.every(template => template.variantTextRequirementKeys.length === 3)).toBe(true)
    expect(saltRidgeScenes.templateTextVariants).toHaveLength(15)
    expect(baseRandomEvents).toHaveLength(16)
    expect(new Set(baseRandomEvents.map(event => event.kind))).toEqual(new Set([
      'atmosphere', 'resource', 'encounter', 'quest-upgrade',
    ]))
    expect(new Set(baseRandomEvents.map(event => event.fingerprint)).size).toBe(16)
    expect(saltRidgeContentBudget.inventory).toMatchObject({
      questCounts: { mainline: 7, significant: 7, ordinary: 8, template: 5 },
      templateVariantCount: 15,
      // Rumor propagation routes are not separately authored playable events.
      randomEventCount: baseRandomEvents.length,
    })
    expect(saltRidgeContentBudget.fit).toEqual({
      requiredPlayMinutesInRange: true,
      optionalInventoryMinutesInRange: true,
      inventoryAtLeastSinglePlaythrough: true,
      everyRegionHasOrdinarySupply: true,
    })
    expect(saltRidgeContentBudget.singlePlaythrough.typicalTotalMinutes).toBeGreaterThanOrEqual(180)
    expect(saltRidgeContentBudget.singlePlaythrough.typicalTotalMinutes).toBeLessThanOrEqual(300)

    const requiredMapSlots = saltRidgeMedia.slots.filter(slot => (
      slot.required && slot.kind === 'procedural-map'
    ))
    const requiredPortraitSlots = saltRidgeMedia.slots.filter(slot => (
      slot.required && slot.kind === 'character-portrait'
    ))
    const requiredLocationBackgroundSlots = saltRidgeMedia.slots.filter(slot => (
      slot.required && slot.kind === 'scene-background' && slot.subjectKind === 'location'
    ))
    expect(requiredMapSlots).toHaveLength(1)
    expect(requiredMapSlots[0]).toMatchObject({
      productionMode: 'procedural-code', fallback: 'procedural-svg',
      consumerKeys: ['overlay.map'],
    })
    expect(requiredPortraitSlots).toHaveLength(6)
    expect(requiredLocationBackgroundSlots).toHaveLength(10)
    expect(new Set(requiredLocationBackgroundSlots.map(slot => slot.subjectKey))).toEqual(new Set([
      'location.001', 'location.002', 'location.003', 'location.004', 'location.005',
      'location.006', 'location.007', 'location.008', 'location.009', 'location.010',
    ]))
    expect([...requiredPortraitSlots, ...requiredLocationBackgroundSlots].every(slot => (
      slot.fallback === 'text-description'
      && slot.sourceArtifactKey === (slot.kind === 'character-portrait'
        ? 'text-open-world.npc-runtime-catalog' : 'text-open-world.map-interaction-catalog')
      && slot.sourceEntityKey === slot.subjectKey
      && slot.consumerKeys.length > 0
      && slot.title.trim().length > 0
      && slot.creativeBrief.trim().length > 0
    ))).toBe(true)
    const scheduledVisualSlots = saltRidgeMedia.slots.filter(slot => (
      ['character-portrait', 'scene-background', 'ui-skin'].includes(slot.kind)
      && slot.productionMode !== 'fallback-only'
    ))
    expect(scheduledVisualSlots).toHaveLength(input.brief.media.imageCount)
    expect(saltRidgeMedia.productionBudget).toMatchObject({
      requestedGeneratedSlotCount: input.brief.media.imageCount,
      authorizedMaximumMediaCalls: input.brief.media.imageCount,
      fitsAuthorizedMediaCalls: true,
      overflowSlotKeys: [],
    })

    expect(saltRidgeProgression.levels).toHaveLength(20)
    expect(saltRidgeProgression.levels.slice(0, 5).map(level => level.level)).toEqual([1, 2, 3, 4, 5])
    expect(saltRidgeProgression.rules).toMatchObject({
      maximumLevel: 20,
      automaticAttributeGrowth: true,
      attributes: {
        power: { label: expect.any(String) },
        vitality: { label: expect.any(String) },
        agility: { label: expect.any(String) },
      },
    })
    expect(saltRidgeItems.coverage.mainlineExperienceTotal)
      .toBe(saltRidgeProgression.levels[4]!.cumulativeExperience)
    expect(saltRidgeItems.coverage.mainlineExperienceTotal)
      .toBe(saltRidgeItems.coverage.mainlineTargetExperience)
    const acceptanceSkillKeys = new Set([
      ...saltRidgeProgression.coverage.acceptanceRangeUnlockSkillKeys,
      ...saltRidgeProgression.skills.filter(skill => skill.unlockPlan.kind === 'quest-requirement')
        .map(skill => skill.key),
    ])
    const acceptanceSkills = saltRidgeProgression.skills.filter(skill => acceptanceSkillKeys.has(skill.key))
    expect(acceptanceSkills).toHaveLength(5)
    expect(acceptanceSkills.filter(skill => skill.kind === 'attack')).toHaveLength(3)
    expect(acceptanceSkills.some(skill => skill.title === '盐钩挥击')).toBe(true)
    expect(acceptanceSkills.some(skill => skill.title === '潮息守势' && skill.kind === 'status')).toBe(true)
    expect(acceptanceSkills.some(skill => (
      skill.unlockPlan.kind === 'quest-requirement' && skill.kind === 'recovery'
    ))).toBe(true)

    expect(new Set(saltRidgeEncounters.enemies.map(enemy => enemy.familyKey)).size).toBe(3)
    expect(new Set(saltRidgeEncounters.enemies.flatMap(enemy => (
      enemy.tags.filter(tag => tag.startsWith('enemy-family:')).map(tag => tag.slice('enemy-family:'.length))
    )))).toEqual(new Set(['盐蜥', '盐枭', '潮蚀物']))
    expect(new Set(saltRidgeEncounters.encounters.map(encounter => encounter.intensity)))
      .toEqual(new Set(['ordinary', 'dangerous', 'boss']))
    expect(new Set(saltRidgeEncounters.encounters.map(encounter => encounter.regionKey)))
      .toEqual(new Set(['region.001', 'region.002']))
    expect(new Set(saltRidgeEncounters.encounters.map(encounter => encounter.recommendedLevel)))
      .toEqual(new Set([1, 2, 3, 4, 5]))
    const saltRidgeBoss = saltRidgeEncounters.encounters.find(encounter => encounter.intensity === 'boss')!
    expect(saltRidgeBoss).toMatchObject({ title: '旧引潮机前的白口决战', recommendedLevel: 4 })
    expect(saltRidgeEncounters.enemies.find(enemy => (
      saltRidgeBoss.enemyGroups.some(group => group.enemyKey === enemy.key)
    ))).toMatchObject({ title: '盐枭首领“白口”', level: 4 })

    const equipment = saltRidgeItems.items.filter(item => item.kind === 'equipment')
    const consumables = saltRidgeItems.items.filter(item => item.kind === 'consumable')
    const materials = saltRidgeItems.items.filter(item => item.kind === 'material')
    const criticalItems = saltRidgeItems.items.filter(item => item.critical)
    expect(equipment.length).toBeGreaterThanOrEqual(8)
    expect(new Set(equipment.map(item => item.equipmentSlotKey))).toEqual(new Set(['weapon', 'armor', 'accessory']))
    expect(consumables.length).toBeGreaterThanOrEqual(4)
    expect(materials.length).toBeGreaterThanOrEqual(5)
    expect(criticalItems.length).toBeGreaterThanOrEqual(2)
    expect(criticalItems.every(item => !item.droppable && !item.sellable && !item.consumable)).toBe(true)
    expect(saltRidgeItems.items.find(item => item.title === '裂潮阀芯')).toMatchObject({ kind: 'quest', critical: true })
    expect(saltRidgeItems.items.find(item => item.title === '双井议约铭牌')).toMatchObject({ kind: 'quest', critical: true })

    expect(saltRidgeEconomy.recipes.length).toBeGreaterThanOrEqual(4)
    expect(saltRidgeEconomy.recipes.length).toBeLessThanOrEqual(6)
    expect(saltRidgeEconomy.recipes.some(recipe => !recipe.learnedByDefault)).toBe(true)
    expect(saltRidgeEconomy.recipes.some(recipe => (
      recipe.category === 'consumable'
      && recipe.outputs.some(output => consumables.some(item => item.key === output.itemKey))
    ))).toBe(true)
    expect(new Set(saltRidgeEconomy.vendors.map(vendor => vendor.regionKey)))
      .toEqual(new Set(['region.001', 'region.002']))
    expect(saltRidgeEconomy.vendors.flatMap(vendor => vendor.inventoryEntries)
      .filter(entry => equipment.some(item => item.key === entry.itemKey))
      .every(entry => entry.stockPolicy === 'limited' && entry.initialQuantity === 1)).toBe(true)
    expect(saltRidgeEconomy.vendors.flatMap(vendor => vendor.inventoryEntries)
      .filter(entry => !equipment.some(item => item.key === entry.itemKey))
      .every(entry => entry.stockPolicy === 'unlimited' && entry.initialQuantity === null)).toBe(true)
    expect(materials.every(item => {
      const flow = saltRidgeEconomy.itemFlows.find(candidate => candidate.itemKey === item.key)
      return flow != null && flow.sourceKinds.length > 0 && flow.sinkKinds.length > 0
    })).toBe(true)
    expect(saltRidgeEconomy.coverage.riskFreeArbitrageRecipeKeys).toEqual([])
    expect(saltRidgeEconomy.governance).toMatchObject({
      singleCurrency: true,
      guaranteedCrafting: true,
      recipeKnowledgeRequired: true,
      everyIngredientSourced: true,
      everyOutputHasSink: true,
      noRiskFreeArbitrage: true,
    })
    expect(saltRidgeQuests.governance.ordinaryFailureActionsReady).toBe(true)
    expect(saltRidgeQuests.actions.filter(action => action.key.startsWith('action.fail.quest.ordinary.')))
      .toHaveLength(8)
    expect(saltRidgeQuests.quests.find(quest => quest.title === '迟到的水车')).toMatchObject({
      timePolicy: 'timed', lifecyclePolicy: 'abandon-terminal', expirationMinutes: 240,
    })
    expect(saltRidgeQuests.quests.find(quest => quest.title === '无主的测潮箱')).toMatchObject({
      timePolicy: 'waits', lifecyclePolicy: 'abandon-restart',
    })
    expect(significantSkeletons.every(skeleton => (
      saltRidgeQuests.quests.some(quest => quest.key === skeleton.key)
      && saltRidgeScenes.scenes.some(scene => scene.questKey === skeleton.key)
    ))).toBe(true)
    expect(saltRidgeQuests.governance.storyOutcomesRuntimeBound).toBe(true)
    expect(saltRidgeQuests.storyOutcomeBindings).toHaveLength(
      saltRidgeSignificant.stages.flatMap(stage => stage.localConsequencePlans).length,
    )
    for (const binding of saltRidgeQuests.storyOutcomeBindings ?? []) {
      const stage = saltRidgeQuests.stages.find(item => item.key === binding.questStageKey)!
      const completion = saltRidgeQuests.actions.find(item => item.key === stage.completionActionKey)!
      expect(binding.effectKeys.every(effectKey => completion.successEffectKeys.includes(effectKey))).toBe(true)
    }
    expect(saltRidgeQuests.endingBindings.routes).toHaveLength(2)
    expect(new Set(saltRidgeQuests.endingBindings.routes
      .map(route => JSON.stringify(route.eligibility))).size).toBe(2)
    expect(saltRidgeQuests.endingBindings.routes[0]!.eligibility).toMatchObject({
      requiredQuestKeys: [expect.any(String)],
      anyQuestKeyGroups: [expect.any(Array)],
      requiredFactionAffinities: [expect.any(Object), expect.any(Object)],
    })
    expect(saltRidgeQuests.endingBindings.routes[1]!.eligibility).toMatchObject({
      requiredQuestKeys: [expect.any(String), expect.any(String)],
      requiredFactionAffinities: [expect.any(Object)],
      requiredRecipeKeys: [expect.any(String)],
    })
    for (const route of saltRidgeQuests.endingBindings.routes) {
      expect(saltRidgeQuests.actions.find(action => action.key === route.actionKey)?.requirementConditionKeys).toEqual([
        saltRidgeQuests.endingBindings.selectionReadyConditionKey,
        route.eligibilityConditionKey,
      ])
    }
    const saltRidgePackage = parseProductRuntimePackageV1(
      artifacts.find(row => row.artifactKey === 'text-open-world.runtime-package')!.payloadJson,
    )
    expect(saltRidgePackage).toMatchObject({
      definition: { title: '盐脊' },
      sourceWorld: { contentHash: input.release.contentHash },
    })
    expect(saltRidgePackage.textOpenWorldVNext).toBeTruthy()
    const saltRidgeModules = parseTextOpenWorldModulesV1(saltRidgePackage.textOpenWorldVNext!)
    if (saltRidgeModules.narrative.version !== 2) throw new Error('完整DAG正例必须生成叙事模块v2')
    expect(saltRidgeModules.actions.version).toBe(21)
    expect(saltRidgeQuests.governance.actionPathEvidenceReady).toBe(true)
    expect(levelForTextOpenWorldExperienceV1(
      saltRidgeModules,
      saltRidgeItems.coverage.mainlineExperienceTotal,
    )).toBe(5)
    expect(saltRidgeModules.progression.skills).toHaveLength(saltRidgeProgression.skills.length)
    expect(saltRidgeModules.combat.enemies).toHaveLength(saltRidgeEncounters.enemies.length)
    expect(saltRidgeModules.combat.encounters).toHaveLength(saltRidgeEncounters.encounters.length)
    expect(saltRidgeModules.items.items).toHaveLength(saltRidgeItems.items.length)
    expect(saltRidgeModules.crafting.recipes).toHaveLength(saltRidgeEconomy.recipes.length)
    expect(saltRidgeModules.economy.vendors.map(vendor => vendor.key)).toEqual(
      saltRidgeQuests.catalogBindings.vendors.flatMap(binding => [
        binding.vendorKey, ...(binding.replacement ? [binding.replacement.vendorKey] : []),
      ]),
    )
    for (const binding of saltRidgeQuests.catalogBindings.vendors) {
      const catalog = saltRidgeEconomy.vendors.find(vendor => vendor.key === binding.vendorKey)!
      for (const service of [binding, ...(binding.replacement ? [binding.replacement] : [])]) {
        expect(saltRidgeModules.economy.vendors.find(vendor => vendor.key === service.vendorKey)).toMatchObject({
          actorKey: service.actorKey, locationKey: catalog.locationKey,
          inventoryEntries: catalog.inventoryEntries,
          buyActionKey: service.buyActionKey, sellActionKey: service.sellActionKey,
          availabilityConditionKeys: binding.availabilityConditionKeys,
        })
      }
    }
    expect(saltRidgeModules.actions.effects.map(effect => effect.operation)).toEqual(expect.arrayContaining([
      'grant-experience', 'change-currency', 'grant-item', 'learn-skill', 'learn-recipe',
      'change-morality', 'change-faction-affinity', 'enter-location', 'unlock-fast-travel',
    ]))
    expect(saltRidgeQuests.catalogBindings.skills.filter(binding => (
      acceptanceSkillKeys.has(binding.skillKey)
    )).every(binding => binding.actionKey != null)).toBe(true)
    expect(saltRidgeModules.items.items.filter(item => item.consumable)
      .every(item => item.useActionKey != null)).toBe(true)
    expect(saltRidgeQuests.catalogBindings.recipes.every(binding => binding.craftActionKey != null)).toBe(true)
    expect(saltRidgeEconomy.recipes.filter(recipe => !recipe.learnedByDefault).every(recipe => {
      const binding = saltRidgeQuests.catalogBindings.recipes.find(candidate => candidate.recipeKey === recipe.key)
      return binding?.learnActionKey != null && binding.learnQuestKey != null
    })).toBe(true)
    expect(saltRidgeQuests.catalogBindings.vendors.every(binding => (
      binding.buyActionKey != null && binding.sellActionKey != null
    ))).toBe(true)
    expect(saltRidgeModules.world.regions.map(region => region.title)).toEqual(['盐脊港', '沉钟盆地'])
    expect(saltRidgeModules.world.locations.map(location => location.title)).toEqual([
      '白盐码头', '测潮所', '盐灯集市', '风蚀仓道', '北潮门',
      '沉钟村', '拾潮营地', '枯井群', '旧引潮机', '南井台',
    ])
    expect(saltRidgeModules.world.edges).toHaveLength(9)
    expect(saltRidgeModules.world.fastTravelPoints).toEqual([
      expect.objectContaining({ key: 'fast-travel.001', locationKey: 'location.005', unlockedByDefault: false }),
      expect.objectContaining({ key: 'fast-travel.002', locationKey: 'location.010', unlockedByDefault: false }),
    ])
    expect(saltRidgeModules.presentation.mapLayout).toMatchObject({
      source: 'authored',
      locationNodes: expect.arrayContaining([
        expect.objectContaining({ locationKey: 'location.005' }),
        expect.objectContaining({ locationKey: 'location.010' }),
      ]),
    })
    expect(saltRidgeModules.presentation.mapLayout.locationNodes).toHaveLength(10)
    expect(saltRidgeModules.presentation).toMatchObject({ version: 3, sourceVersion: 3 })
    for (const slot of requiredLocationBackgroundSlots) {
      expect(saltRidgeModules.world.locations.find(location => location.key === slot.subjectKey)?.presentationRefs)
        .toEqual(expect.arrayContaining(['media.map.world.svg', slot.key]))
    }
    for (const slot of [...requiredPortraitSlots, ...requiredLocationBackgroundSlots]) {
      expect(saltRidgeModules.presentation.mediaSlots.find(candidate => candidate.key === slot.key))
        .toMatchObject({
          required: true,
          subjectKind: slot.subjectKind,
          subjectKey: slot.subjectKey,
          assetKey: expect.any(String),
          altText: slot.title,
          fallbackText: expect.stringContaining(slot.title),
        })
    }
    expect(saltRidgePackage.presentation?.assets).toHaveLength(input.brief.media.imageCount)
    expect(saltRidgePackage.presentation?.assets.every(asset => (
      asset.altText.trim().length > 0
      && asset.source.trim().length > 0
      && asset.license.trim().length > 0
      && asset.contentHash === asset.blobContentHash
    ))).toBe(true)
    const recognitionAffinities = await assertTextOpenWorldDeliveryRecognitionRuntimeV1(saltRidgePackage.textOpenWorldVNext!, saltRidgeItems, saltRidgeQuests)
    const initialSaltRidgeProjection = createInitialTextOpenWorldSessionProjectionV1(
      saltRidgePackage.textOpenWorldVNext!,
    )
    const endingRegistry = createTextOpenWorldActionRegistryV1(saltRidgePackage.textOpenWorldVNext!)
    const questTransitionCatalog = createTextOpenWorldQuestTransitionCatalogV1(saltRidgePackage.textOpenWorldVNext!)
    const questEffectCatalog = createTextOpenWorldEffectCatalogV1(saltRidgePackage.textOpenWorldVNext!)
    const prepareActiveOrdinaryQuest = (
      lifecycleProjection: typeof initialSaltRidgeProjection,
      title: string,
    ) => {
      const definition = saltRidgeModules.quests.quests.find(quest => quest.title === title)!
      const instance = Object.values(lifecycleProjection.state.quests.instancesByKey)
        .find(candidate => candidate.definitionKey === definition.key)!
      const stage = saltRidgeModules.quests.stages.find(candidate => candidate.key === definition.stageKeys[0])!
      instance.status = 'active'
      instance.currentStageKey = stage.key
      instance.offeredAtWorldMinute = lifecycleProjection.state.time.worldMinute
      instance.acceptedAtWorldMinute = lifecycleProjection.state.time.worldMinute
      instance.deadlineWorldMinute = definition.timePolicy === 'timed'
        ? lifecycleProjection.state.time.worldMinute + definition.expirationMinutes!
        : null
      stage.objectiveKeys.forEach(objectiveKey => { instance.objectiveStatusByKey[objectiveKey] = 'active' })
      lifecycleProjection.state.director.revealedQuestInstanceKeys = [
        ...new Set([...lifecycleProjection.state.director.revealedQuestInstanceKeys, instance.instanceKey]),
      ]
      lifecycleProjection.state.director.activeQuestInstanceKeys = [
        ...new Set([...lifecycleProjection.state.director.activeQuestInstanceKeys, instance.instanceKey]),
      ]
      lifecycleProjection.director = structuredClone(lifecycleProjection.state.director)
      return { definition, instance, stage }
    }
    const applyQuestLifecycleAction = async (
      lifecycleProjection: typeof initialSaltRidgeProjection,
      action: typeof saltRidgeModules.actions.actions[number],
      instanceKey: string,
      claimKey: string,
    ) => {
      const transitions = action.successEffectKeys.map(effectKey => (
        saltRidgeModules.actions.effects.find(effect => effect.key === effectKey)!
      )).filter((effect): effect is Extract<typeof effect, { operation: 'transition-quest' }> => (
        effect.operation === 'transition-quest'
      ))
      const authorization = questTransitionCatalog.prepare({
        instanceKey,
        state: lifecycleProjection.state,
        transitions: transitions.map(effect => ({
          toStatus: effect.payload.status,
          stageKey: effect.payload.stageKey,
        })),
      })
      const plan = await questEffectCatalog.plan({
        effectKeys: action.successEffectKeys,
        claimKey,
        state: lifecycleProjection.state,
        authorization,
      })
      const applied = await questEffectCatalog.apply({ plan, state: structuredClone(lifecycleProjection.state) })
      lifecycleProjection.state = applied.state
      lifecycleProjection.director = structuredClone(applied.state.director)
      return { authorization, plan, receipt: applied.receipt }
    }

    const templateDefinition = saltRidgeModules.quests.quests.find(quest => quest.title === '失踪运盐人')!
    const firstTemplateInstance = createTextOpenWorldDirectorQuestInstanceV1(saltRidgePackage.textOpenWorldVNext!, {
      definitionKey: templateDefinition.key,
      sourceInstanceKey: 'draw.g7-04.001',
      worldMinute: initialSaltRidgeProjection.state.time.worldMinute,
    })
    const secondTemplateInstance = createTextOpenWorldDirectorQuestInstanceV1(saltRidgePackage.textOpenWorldVNext!, {
      definitionKey: templateDefinition.key,
      sourceInstanceKey: 'draw.g7-04.002',
      worldMinute: initialSaltRidgeProjection.state.time.worldMinute,
    })
    expect(firstTemplateInstance.instanceKey).not.toBe(secondTemplateInstance.instanceKey)
    expect([firstTemplateInstance, secondTemplateInstance].every(instance => (
      instance.definitionKey === templateDefinition.key && instance.status === 'revealed'
    ))).toBe(true)

    const failedQuestProjection = structuredClone(initialSaltRidgeProjection)
    const failedQuest = prepareActiveOrdinaryQuest(failedQuestProjection, '失控的驮兽')
    const failureAction = saltRidgeModules.actions.actions.find(action => (
      action.key === `action.fail.${failedQuest.definition.key}.stage.001`
    ))!
    expect(resolveActionAvailabilityForTest(endingRegistry, {
      actionKey: failureAction.key,
      targetKey: failedQuest.instance.instanceKey,
      context: {
        ...deriveTextOpenWorldContextsV1(failedQuestProjection).action,
        actorKey: 'system',
      },
    })).toBe(true)
    const failed = await applyQuestLifecycleAction(
      failedQuestProjection,
      failureAction,
      failedQuest.instance.instanceKey,
      'claim.g7-04.failure',
    )
    expect(failedQuestProjection.state.quests.instancesByKey[failedQuest.instance.instanceKey].status).toBe('failed')
    const failedHistoryEvent: ProductRuntimeEvent = {
      projectId: 1,
      worldGroupId: null,
      sessionId: 1,
      sequence: 2,
      type: 'text-open-world.effects.applied',
      actorKey: 'system',
      targetKey: failedQuest.instance.instanceKey,
      commandId: 'command.g7-04.failure',
      baseSequence: 1,
      baseStateHash: failed.plan.baseStateHash,
      createdAt: NOW,
      payloadJson: JSON.stringify({
        schema: 'storyforge.text-open-world.effects-applied-event',
        version: 1,
        commandId: 'command.g7-04.failure',
        commandSequence: 1,
        ruleset: failedQuestProjection.ruleset,
        randomEventSequences: [],
        outcome: 'success',
        reason: null,
        degradation: null,
        plan: failed.plan,
        receipt: failed.receipt,
        outcomeFingerprint: await hashProductProductionValueV2('g7-04-failure-outcome'),
      }),
    }
    expect(projectTextOpenWorldQuestHistoryV1({
      runtimePackage: saltRidgePackage.textOpenWorldVNext!,
      events: [failedHistoryEvent],
      instanceKey: failedQuest.instance.instanceKey,
    })).toEqual([expect.objectContaining({ kind: 'failed', summary: '失控的驮兽：永久失败' })])

    const expiredQuestProjection = structuredClone(initialSaltRidgeProjection)
    const expiredQuest = prepareActiveOrdinaryQuest(expiredQuestProjection, '迟到的水车')
    expiredQuestProjection.state.time.worldMinute = expiredQuest.instance.deadlineWorldMinute!
    const expiredQuestRow = saltRidgeQuests.quests.find(quest => quest.key === expiredQuest.definition.key)!
    const expirationAction = saltRidgeModules.actions.actions.find(action => (
      action.key === expiredQuestRow.expirationActionKeys[1]
    ))!
    expect(resolveActionAvailabilityForTest(endingRegistry, {
      actionKey: expirationAction.key,
      targetKey: expiredQuest.instance.instanceKey,
      context: {
        ...deriveTextOpenWorldContextsV1(expiredQuestProjection).action,
        actorKey: 'system',
      },
    })).toBe(true)
    await applyQuestLifecycleAction(
      expiredQuestProjection,
      expirationAction,
      expiredQuest.instance.instanceKey,
      'claim.g7-04.expiration',
    )
    expect(expiredQuestProjection.state.quests.instancesByKey[expiredQuest.instance.instanceKey].status).toBe('expired')

    const restartQuestProjection = structuredClone(initialSaltRidgeProjection)
    const restartQuest = prepareActiveOrdinaryQuest(restartQuestProjection, '无主的测潮箱')
    const restartQuestRow = saltRidgeQuests.quests.find(quest => quest.key === restartQuest.definition.key)!
    const abandonAction = saltRidgeModules.actions.actions.find(action => action.key === restartQuestRow.abandonActionKey)!
    await applyQuestLifecycleAction(
      restartQuestProjection,
      abandonAction,
      restartQuest.instance.instanceKey,
      'claim.g7-04.abandon',
    )
    expect(restartQuestProjection.state.quests.instancesByKey[restartQuest.instance.instanceKey].status).toBe('abandoned')
    const restartAction = saltRidgeModules.actions.actions.find(action => (
      action.key === `action.restart.${restartQuest.definition.key}`
    ))!
    const restartOfferScene = saltRidgeModules.narrative.scenes.find(scene => (
      scene.sourceKind === 'quest-offer' && scene.questKey === restartQuest.definition.key
    ))!
    restartQuestProjection.state.map.currentLocationKey = restartOfferScene.locationKey
    const restartOfferLocation = saltRidgeModules.world.locations.find(location => (
      location.key === restartOfferScene.locationKey
    ))!
    restartQuestProjection.state.map.locationKnowledgeByKey[restartOfferLocation.key] = 'visited'
    restartQuestProjection.state.map.regionKnowledgeByKey[restartOfferLocation.regionKey] = 'visited'
    if (!restartQuestProjection.state.map.revealedLocationKeys.includes(restartOfferLocation.key)) {
      restartQuestProjection.state.map.revealedLocationKeys.push(restartOfferLocation.key)
    }
    expect(resolveActionAvailabilityForTest(endingRegistry, {
      actionKey: restartAction.key,
      targetKey: restartQuest.instance.instanceKey,
      context: deriveTextOpenWorldContextsV1(restartQuestProjection).action,
    })).toBe(true)
    await applyQuestLifecycleAction(
      restartQuestProjection,
      restartAction,
      restartQuest.instance.instanceKey,
      'claim.g7-04.restart',
    )
    expect(restartQuestProjection.state.quests.instancesByKey[restartQuest.instance.instanceKey]).toMatchObject({
      status: 'active', currentStageKey: restartQuest.stage.key, terminalAtWorldMinute: null,
    })

    const finalOnlyProjection = structuredClone(initialSaltRidgeProjection)
    finalOnlyProjection.state.map.currentLocationKey = saltRidgeQuests.endingBindings.finalLocationKey
    const finalLocation = saltRidgeModules.world.locations
      .find(location => location.key === saltRidgeQuests.endingBindings.finalLocationKey)!
    finalOnlyProjection.state.map.locationKnowledgeByKey[finalLocation.key] = 'visited'
    finalOnlyProjection.state.map.regionKnowledgeByKey[finalLocation.regionKey] = 'visited'
    if (!finalOnlyProjection.state.map.revealedLocationKeys.includes(finalLocation.key)) {
      finalOnlyProjection.state.map.revealedLocationKeys.push(finalLocation.key)
    }
    const completeQuest = (projection: typeof finalOnlyProjection, definitionKey: string) => {
      const definition = saltRidgeModules.quests.quests.find(quest => quest.key === definitionKey)!
      const orderedStages = definition.stageKeys
        .map(stageKey => saltRidgeModules.quests.stages.find(stage => stage.key === stageKey)!)
        .sort((left, right) => left.order - right.order)
      const instance = Object.values(projection.state.quests.instancesByKey)
        .find(candidate => candidate.definitionKey === definitionKey)!
      instance.status = 'completed'
      instance.currentStageKey = orderedStages[orderedStages.length - 1]!.key
      Object.keys(instance.objectiveStatusByKey).forEach(objectiveKey => {
        instance.objectiveStatusByKey[objectiveKey] = 'completed'
      })
      instance.offeredAtWorldMinute = projection.state.time.worldMinute
      instance.acceptedAtWorldMinute = projection.state.time.worldMinute
      instance.terminalAtWorldMinute = projection.state.time.worldMinute
      if (definition.rewardContractKey != null) {
        const claimKey = `claim.test.${definition.key}`
        instance.rewardClaimKey = claimKey
        if (!projection.state.appliedClaimKeys.includes(claimKey)) projection.state.appliedClaimKeys.push(claimKey)
      }
    }
    completeQuest(finalOnlyProjection, saltRidgeQuests.endingBindings.finalMainlineQuestKey)
    const endingAvailability = (projection: typeof finalOnlyProjection, actionKey: string) => endingRegistry
      .project(deriveTextOpenWorldContextsV1(projection).action)
      .find(entry => entry.action.key === actionKey)
    const endingAvailable = (projection: typeof finalOnlyProjection, actionKey: string) => (
      endingAvailability(projection, actionKey)?.available
    )
    expect(saltRidgeQuests.endingBindings.routes.every(route => (
      endingAvailable(finalOnlyProjection, route.actionKey) === false
    ))).toBe(true)
    for (const route of saltRidgeQuests.endingBindings.routes) {
      const eligibleProjection = structuredClone(finalOnlyProjection)
      const eligibility = route.eligibility!
      for (const questKey of [
        ...eligibility.requiredQuestKeys,
        ...eligibility.anyQuestKeyGroups.map(group => group[0]!),
      ]) {
        completeQuest(eligibleProjection, questKey)
      }
      eligibility.requiredFactionAffinities.forEach(requirement => {
        expect(recognitionAffinities[requirement.factionKey]).toBeGreaterThanOrEqual(requirement.minimum)
        eligibleProjection.state.relationships.factionAffinityByKey[requirement.factionKey] = recognitionAffinities[requirement.factionKey]!
      })
      eligibleProjection.state.inventory.knownRecipeKeys.push(...eligibility.requiredRecipeKeys)
      if (route === saltRidgeQuests.endingBindings.routes[0]) {
        const supportKey = eligibility.anyQuestKeyGroups[0]![0]!
        const supportInstance = Object.values(eligibleProjection.state.quests.instancesByKey).find(instance => instance.definitionKey === supportKey)!
        const withoutSupport = structuredClone(eligibleProjection)
        withoutSupport.state.quests.instancesByKey[supportInstance.instanceKey] = structuredClone(finalOnlyProjection.state.quests.instancesByKey[supportInstance.instanceKey]!)
        expect(endingAvailable(withoutSupport, route.actionKey)).toBe(false)
      }
      const availability = endingAvailability(eligibleProjection, route.actionKey)
      expect(availability?.available, JSON.stringify({ route, availability })).toBe(true)
    }
    const initialSaltRidgeMap = projectTextOpenWorldPlayerMapScreenV1(initialSaltRidgeProjection)
    expect(initialSaltRidgeMap.regions.map(region => [region.title, region.knowledge])).toEqual([
      ['盐脊港', 'visited'], ['沉钟盆地', 'heard'],
    ])
    expect(initialSaltRidgeMap.locations).toHaveLength(10)
    expect(initialSaltRidgeMap.routes).toHaveLength(9)
    expect(initialSaltRidgeMap.listFallback).toHaveLength(10)
    expect(initialSaltRidgeMap.unlockedFastTravelPointCount).toBe(0)
    expect(initialSaltRidgeMap.locations.find(location => location.title === '沉钟村')).toMatchObject({
      knowledge: 'heard', description: null, earlyArrivalDescription: null,
    })
    expect(initialSaltRidgeMap.locations.find(location => location.title === '白盐码头')).toMatchObject({
      knowledge: 'visited', current: true,
    })
    expect(initialSaltRidgeMap.locations.find(location => location.title === '测潮所')
      ?.ordinaryTravelOptions).toEqual([expect.objectContaining({ destinationLocationKey: 'location.002' })])
    expect(initialSaltRidgeMap.locations.flatMap(location => location.fastTravelOption ?? [])).toEqual([])
    const governance = await readTextOpenWorldArtifactGovernanceV1({
      scope: input.scope,
      productionId: production.id!,
    })
    expect(
      governance.summary.currentProblemArtifactCount,
      JSON.stringify({
        artifacts: governance.artifacts.filter(row => row.health !== 'verified').map(row => ({
          artifactKey: row.artifactKey,
          health: row.health,
          diagnostics: row.diagnostics,
        })),
      }, null, 2),
    ).toBe(0)
    expect(governance.summary.currentVerifiedArtifactCount).toBe(artifacts.length)
    expect(governance.summary.currentProductionValidatedArtifactCount).toBe(artifacts.length)
    expect(governance.summary.currentIntegrityOnlyArtifactCount).toBe(0)
    expect(governance.entities).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'character', status: 'verified' }),
      expect.objectContaining({ kind: 'region', status: 'verified' }),
      expect.objectContaining({ kind: 'quest', status: 'verified' }),
      expect.objectContaining({ kind: 'item', status: 'verified' }),
      expect.objectContaining({ kind: 'enemy', status: 'verified' }),
      expect.objectContaining({ kind: 'vendor', status: 'verified' }),
      expect.objectContaining({ kind: 'recipe', status: 'verified' }),
    ]))
    // The current epoch owns a zero-call carry receipt. Source manifests
    // remain evidence of the original producer, including its repaired batch.
    const originalP1Artifact = await db.productBuildArtifacts.where('buildId').equals(build.id!)
      .filter(row => row.artifactKey === 'text-open-world.source-manifest' && row.carriedFrom == null).first()
    const p1RunRow = await db.agentRuns.get(originalP1Artifact!.producerRunId!)
    expect(p1RunRow?.id).toBeTruthy()
    const p1Snapshot = await readAgentRunV1(input.scope, p1RunRow!.id!)
    const allP1BatchManifestEvents = p1Snapshot.events.filter((event): event is Extract<AnyAgentRunEventV1, { type: 'context.assembled' }> => event.type === 'context.assembled'
      && event.payload.stepId.startsWith('p1.source-curation.world.source-curation.batch.'))
    const p1BatchManifestEvents = allP1BatchManifestEvents.filter(event => (
      p1Snapshot.projection.steps[event.payload.stepId]?.status === 'succeeded'
        && p1Snapshot.projection.steps[event.payload.stepId]?.attempt === event.payload.attempt
    ))
    expect(p1BatchManifestEvents.length).toBeGreaterThan(0)
    const failedBatchEvent = p1Snapshot.events.find((event): event is Extract<AnyAgentRunEventV1, { type: 'step.failed' }> => event.type === 'step.failed'
      && event.payload.stepId.startsWith('p1.source-curation.world.source-curation.batch.')
      && event.payload.attempt === 1)
    expect(failedBatchEvent).toBeTruthy()
    const failedBatchManifestEvent = allP1BatchManifestEvents.find(event => (
      event.payload.stepId === failedBatchEvent!.payload.stepId && event.payload.attempt === 1
    ))
    expect(failedBatchManifestEvent).toBeTruthy()
    expect(p1BatchManifestEvents.some(event => event.payload.stepId === failedBatchEvent!.payload.stepId
      && event.payload.attempt === 2)).toBe(true)
    expect(p1Snapshot.events.some(event => event.type === 'context.assembled'
      && event.payload.stepId === 'p1.source-curation')).toBe(false)
    const p1ManifestHashes = new Set<string>()
    const p1ActuallyReadResourceKeys = new Set<string>()
    for (const event of p1BatchManifestEvents) {
      const restored = await readContextGatewayManifestV3ForAttemptV1({
        scope: input.scope,
        runId: p1RunRow!.id!,
        stepId: event.payload.stepId,
        attempt: event.payload.attempt,
      })
      p1ManifestHashes.add(restored.manifest.manifestHash)
      for (const decision of [
        ...restored.manifest.gateway.retrievalTrace.mandatory,
        ...restored.manifest.gateway.retrievalTrace.autoSelected,
        ...restored.manifest.gateway.retrievalTrace.agentReads,
      ]) p1ActuallyReadResourceKeys.add(decision.resourceKey)
      const batchStep = p1Snapshot.projection.steps[event.payload.stepId]!
      await expect(verifyContextGatewayCandidateEvidenceV1({
        scope: input.scope,
        runId: p1RunRow!.id!,
        stepId: event.payload.stepId,
        attempt: event.payload.attempt,
        candidateHash: batchStep.candidateHash!,
      })).resolves.toMatchObject({ manifest: { manifestHash: event.payload.manifestHash } })
    }
    const p1SourceManifest = JSON.parse(artifacts.find(
      row => row.artifactKey === 'text-open-world.source-manifest',
    )!.payloadJson) as TextOpenWorldSourceManifestV1
    expect(p1SourceManifest).toMatchObject({ readUnitCount: 36, unreadUnitCount: 0 })
    const curatedResourceKeys = p1SourceManifest.units
      .filter(unit => unit.curationStatus === 'read')
      .map(unit => unit.sourceResourceKey!)
      .sort()
    expect([...p1ActuallyReadResourceKeys].sort()).toEqual(curatedResourceKeys)
    const curatedSourceText = p1SourceManifest.units
      .filter(unit => unit.curationStatus === 'read')
      .map(unit => artifacts.find(row => row.artifactKey === unit.artifactKey)?.payloadJson ?? '')
      .join('\n')
    expect(curatedSourceText).toContain('白盐码头')
    expect(curatedSourceText).toContain('沉钟村')
    expect(curatedSourceText).toContain('潮脉')
    expect(curatedSourceText).toContain('测潮师迟砾')
    const previewManifest = await verifyProductBuildPreviewManifestV1(build.previewManifestJson)
    expect(previewManifest.mediaBindings).toHaveLength(input.brief.media.imageCount)
    expect(previewManifest.fallbackSummary.length).toBeGreaterThan(0)
    const preview = await startProductProductionPreviewV1({
      scope: input.scope, productionId: production.id!,
    })
    const state = await readProductRuntimeState(preview.sessionId)
    expect(state.textOpenWorld).toBeTruthy()
    expect(state).toMatchObject({
      interaction: null, adventure: null, openWorldEvolution: null, openWorld: null,
    })
    // G7-01 stops at the release-ready candidate on purpose. A formal Creator
    // ProductRelease requires G7-13 human graybox evidence; automated CI must
    // not fabricate that evidence merely to make a release row exist.
    expect(curatedResourceKeys.length).toBeGreaterThan(0)
    expect(p1ManifestHashes.size).toBeGreaterThan(0)
    expect(await db.productReleases.where('workId').equals(input.scope.workId).count()).toBe(0)

    // G5-12 closes the full governed Creator workbench lifecycle around the
    // already-real scheduler run above. The imported copy must preserve every
    // Run/Artifact/Build and remain a valid Preview source under new local IDs.

    const backup = await exportProjectJSON(input.scope.projectId)

    const projectsBeforeTamperChecks = await db.projects.count()
    const tamperedLedgerBackup = structuredClone(backup)
    const tamperedPortableLedger = JSON.parse(
      tamperedLedgerBackup.productBuilds[0]!._budgetLedgerPortableJson!,
    )
    tamperedPortableLedger.rootRunId = 999_999_999
    tamperedLedgerBackup.productBuilds[0]!._budgetLedgerPortableJson = JSON.stringify(tamperedPortableLedger)
    await expect(importProjectJSON(tamperedLedgerBackup)).rejects.toThrow(/缺少本地映射|便携 Run/)
    expect(await db.projects.count()).toBe(projectsBeforeTamperChecks)

    const commandWithBuild = backup.productProductionCommands.find(row => {
      if (!row._resultPortableJson) return false
      try { return Number.isInteger(JSON.parse(row._resultPortableJson).buildId) } catch { return false }
    })
    expect(commandWithBuild).toBeTruthy()
    const tamperedCommandBackup = structuredClone(backup)
    const tamperedCommand = tamperedCommandBackup.productProductionCommands.find(row => (
      row._exportId === commandWithBuild!._exportId
    ))!
    const tamperedResult = JSON.parse(tamperedCommand._resultPortableJson!)
    tamperedResult.buildId = 999_999_999
    tamperedCommand._resultPortableJson = JSON.stringify(tamperedResult)
    await expect(importProjectJSON(tamperedCommandBackup)).rejects.toThrow(/缺少本地映射|便携 Run/)
    expect(await db.projects.count()).toBe(projectsBeforeTamperChecks)

    const importedProjectId = await importProjectJSON(structuredClone(backup))

    const importedScope = (await resolveWorkspaceOwnership(importedProjectId)).scope
    const importedProduction = await db.productProductions
      .where('projectId').equals(importedProjectId)
      .filter(row => row.productionKey === production.productionKey)
      .first()
    const importedBuild = await db.productBuilds
      .where('productionId').equals(importedProduction!.id!).first()
    const importedArtifacts = await readAcceptedBuildArtifacts({
      scope: importedScope,
      buildId: importedBuild!.id!,
    })
    expect(importedBuild).toMatchObject({ status: 'release-ready', packageHash: build.packageHash })
    const originalLedger = JSON.parse(build.budgetLedgerJson)
    const importedLedger = JSON.parse(importedBuild!.budgetLedgerJson)
    const importedRunIds = new Set((await db.agentRuns.where('projectId').equals(importedProjectId).toArray())
      .map(row => row.id!))
    expect(importedLedger.rootRunId).not.toBe(originalLedger.rootRunId)
    expect(importedRunIds.has(importedLedger.rootRunId)).toBe(true)
    for (const task of Object.values(importedLedger.tasks) as Array<{ runId?: number | null }>) {
      if (task.runId != null) expect(importedRunIds.has(task.runId)).toBe(true)
    }
    for (const attempt of importedLedger.attempts as Array<{ runId: number; attempt: number }>) {
      expect(importedRunIds.has(attempt.runId)).toBe(true)
      expect(attempt.attempt).toBeGreaterThan(0)
    }
    const importedCommands = await db.productProductionCommands
      .where('productionId').equals(importedProduction!.id!).toArray()
    const importedCommandResults = importedCommands
      .map(row => JSON.parse(row.resultJson))
      .filter(result => result.buildId != null)
    expect(importedCommandResults.length).toBeGreaterThan(0)
    expect(importedCommandResults.every(result => result.buildId === importedBuild!.id)).toBe(true)
    expect(importedArtifacts.map(row => [row.artifactKey, row.contentHash]))
      .toEqual(artifacts.map(row => [row.artifactKey, row.contentHash]))
    const importedGovernanceBeforeRecovery = await readTextOpenWorldArtifactGovernanceV1({
      scope: importedScope,
      productionId: importedProduction!.id!,
    })
    expect(importedGovernanceBeforeRecovery.summary.currentProblemArtifactCount).toBe(artifacts.length)
    const providerCallsBeforeRecovery = p1Calls
    const importedOrigin = await db.productBuildArtifacts.where('buildId').equals(importedBuild!.id!)
      .filter(row => row.artifactKey === 'text-open-world.source-manifest' && row.carriedFrom == null).first()
    await db.productBuildArtifacts.update(importedOrigin!.id!, { metadataJson: '{"tampered":true}' })
    await expect(recoverImportedProductProductionProofsV1({ scope: importedScope, productionId: importedProduction!.id! }))
      .rejects.toThrow(/historical accepted payload/)
    expect(p1Calls).toBe(providerCallsBeforeRecovery)
    await db.productBuildArtifacts.update(importedOrigin!.id!, { metadataJson: importedOrigin!.metadataJson })

    const recoveredProjection = await recoverImportedProductProductionProofsV1({
      scope: importedScope,
      productionId: importedProduction!.id!,
    })

    expect(recoveredProjection).toMatchObject({
      terminal: true,
      buildStatus: 'release-ready',
    })
    expect(p1Calls).toBe(providerCallsBeforeRecovery)
    const restoredParent = (await db.productBuilds.get(importedBuild!.id!))!
    expect(restoredParent.rootTerminalReceiptHash).toBe(build.rootTerminalReceiptHash)
    expect(restoredParent.stateRevision).toBe(importedBuild!.stateRevision)
    expect(restoredParent.rootBudgetEvidenceJson).toBeTruthy()
    const importedGovernance = await readTextOpenWorldArtifactGovernanceV1({
      scope: importedScope,
      productionId: importedProduction!.id!,
    })
    expect(importedGovernance.summary, JSON.stringify({
      artifacts: importedGovernance.artifacts.slice(0, 8).map(row => ({
        artifactKey: row.artifactKey,
        health: row.health,
        diagnostics: row.diagnostics,
      })),
    }, null, 2)).toMatchObject({
      currentProblemArtifactCount: 0,
      currentProductionValidatedArtifactCount: artifacts.length,
    })
    const importedPreviewSession = await db.productRuntimeSessions
      .where('projectId').equals(importedProjectId).first()
    expect(importedPreviewSession).toMatchObject({
      productBuildId: importedBuild!.id,
      productReleaseId: null,
      runtimeSourceHash: build.packageHash,
    })
    expect((await readProductRuntimeState(importedPreviewSession!.id!)).textOpenWorld).toBeTruthy()


    // Restored v2 authority must reach the unchanged real acceptance gate.
    // This fixture has no human review or independent model calibration.
    await expect(prepareProductProductionAdoption({
      scope: importedScope, productionId: importedProduction!.id!,
    })).rejects.toThrow('Creator Build未通过G5-09发布质量门')
    expect((await db.productBuilds.get(restoredParent.id!))!.rootTerminalReceiptHash)
      .toBe(restoredParent.rootTerminalReceiptHash)
    expect(await db.productReleases.where('projectId').equals(importedProjectId).count()).toBe(0)

    // Real durable direct-edit/repair chain on the restored fixture; no model/network/human evidence.

    const selection = { scope: importedScope, productionId: importedProduction!.id!, buildId: importedBuild!.id!,
      expectedSnapshotHash: importedGovernance.snapshotHash,
      artifactKey: 'text-open-world.player-build', entityIdentity: null }
    const context = await prepareTextOpenWorldCreatorArtifactEditV1(selection)
    const portrayal = context.editableFields.find(field => field.jsonPointer === '/identity/portrayal')!
    expect(portrayal).toBeTruthy()
    const operations = await createTextOpenWorldCreatorDirectEditOperationsV1({ context,
      values: { [portrayal.fieldId]: '朴实而耐心，先核对证据再作决定。' } })
    const candidate = await generateTextOpenWorldCreatorArtifactEditCandidateV1({ selection, mode: 'direct', operations })
    await confirmTextOpenWorldCreatorArtifactEditIntentV1({ selection, runId: candidate.snapshot.run.id,
      warningAcknowledgementCodes: candidate.candidate.validation.issues.filter(issue => issue.severity === 'warning').map(issue => issue.code) })
    const repair = await prepareTextOpenWorldCreatorArtifactRepairV1({ scope: importedScope,
      productionId: importedProduction!.id!, buildId: importedBuild!.id! })
    const command = { type: 'authorize-text-open-world-creator-repair' as const,
      commandId: `portable-root-repair:${crypto.randomUUID()}`, expectedStateRevision: repair.production.stateRevision,
      baseBuildNumber: repair.baseBuild.buildNumber, expectedBasePlanHash: repair.baseBuild.planHash,
      expectedHandoffSetHash: repair.impactPlan.handoffSetHash, expectedImpactPlanHash: repair.impactPlan.impactPlanHash,
      expectedTargetPlanHash: repair.targetPlanHash, authorizationNonce: 'isolated-test-author-confirmation', authorizedAt: Date.now() }
    expect((await executeProductProductionCommand({ scope: importedScope, productionId: importedProduction!.id!, command })).ok).toBe(true)
    const childCycle = () => runProductProductionSchedulerCycleV1({ scope: importedScope,
      productionId: importedProduction!.id!, capabilityBindings: bindings,
      executor: async () => { throw new Error('isolated fixture stops before model transport') } })

    const firstChildCycle = await childCycle()

    expect(firstChildCycle.tasks.find(task => task.taskKey === 'p4.player-build')?.status).toBe('completed')
    let child = (await db.productBuilds.where('[productionId+buildNumber]').equals([importedProduction!.id!, 2]).first())!
    for (const expected of ['paused', 'resumed']) {
      child = (await db.productBuilds.get(child.id!))!
      expect(await setProductProductionPausedV1({ scope: importedScope,
        production: (await db.productProductions.get(importedProduction!.id!))!, build: child,
        ...(expected === 'resumed' && JSON.parse(child.failureJson).code === 'pause-provider-result-unknown'
          ? { pausedReservationDisposition: 'confirmed-not-charged' as const } : {}),
      })).toBe(expected)
    }
    await childCycle()
    expect((await readTextOpenWorldCreatorRepairExecutionAuthorityV1({ scope: importedScope, buildId: child.id! }))
      .authorization.authorizationHash).toBeTruthy()
    expect(await db.productBuilds.get(restoredParent.id!)).toEqual(restoredParent)

    const childBackup = await exportProjectJSON(importedProjectId)

    const parentExport = childBackup.productBuilds.find(row => row.buildNumber === 1)!
    expect(parentExport.rootTerminalReceiptHash).toBe(restoredParent.rootTerminalReceiptHash)
    expect(parentExport.rootBudgetEvidenceJson).toBe(restoredParent.rootBudgetEvidenceJson)
    const countBeforeTamper = await db.projects.count()
    for (const mutation of ['usage', 'rights', 'preimage']) {
      const tampered = structuredClone(childBackup)
      const parent = tampered.productBuilds.find(row => row.buildNumber === 1)!
      if (mutation === 'usage') {
        const ledger = JSON.parse(parent._budgetLedgerPortableJson)
        ledger.attempts[0].usageKnown = !ledger.attempts[0].usageKnown
        parent._budgetLedgerPortableJson = JSON.stringify(ledger)
      } else if (mutation === 'rights') {
        const row = tampered.productBuildArtifacts.find(row => row._buildExportId === parent._exportId
          && row.controlEpoch === parent.controlEpoch && ['accepted', 'carried-forward'].includes(row.status))!
        row.rightsJson = '{"changed":true}'
      } else parent.rootBudgetEvidenceJson = '{}'
      await expect(importProjectJSON(tampered)).rejects.toThrow()
      expect(await db.projects.count()).toBe(countBeforeTamper)
    }

    const twiceId = await importProjectJSON(childBackup)

    const twiceScope = (await resolveWorkspaceOwnership(twiceId)).scope
    const twiceProduction = (await db.productProductions.where('projectId').equals(twiceId).first())!
    const twiceParent = (await db.productBuilds.where('[productionId+buildNumber]').equals([twiceProduction.id!, 1]).first())!
    const twiceChild = (await db.productBuilds.where('[productionId+buildNumber]').equals([twiceProduction.id!, 2]).first())!

    await recoverImportedProductProductionProofsV1({ scope: twiceScope, productionId: twiceProduction.id! })

    expect((await readTextOpenWorldCreatorRepairExecutionAuthorityV1({ scope: twiceScope, buildId: twiceChild.id! }))
      .authorization.authorizationHash).toBeTruthy()
    expect(await db.productBuilds.get(twiceParent.id!)).toEqual(twiceParent)

    await cascadeDeleteProject(twiceId)

    // A second formal child kind must retain the same frozen parent seal and
    // physical imported-media provenance after relocation. The tiny PNG is an
    // explicit test fixture; it is never a real sample or human image review.

    const mediaWorkspace = await inspectTextOpenWorldCreatorMediaWorkspaceV1({
      scope: input.scope, productionId: production.id!, buildId: build.id!,
    })
    const fixturePng = Uint8Array.from(atob(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    ), char => char.charCodeAt(0)).buffer
    const mediaBlob = await putMediaBlobObject({ scope: input.scope, data: fixturePng,
      mimeType: 'image/png', backend: 'indexeddb' })
    const mediaPrepared = await prepareTextOpenWorldCreatorMediaV1({
      scope: input.scope, productionId: production.id!, buildId: build.id!, mode: 'author-import',
      imports: mediaWorkspace.slots.map(slot => ({ artifactKey: slot.artifactKey, slotKey: slot.slotKey,
        blobObjectId: mediaBlob.id!, name: `Test fixture ${slot.slotKey}`, altText: slot.title,
        source: 'Isolated regression PNG fixture', license: 'Test-only fixture',
        rightsBasis: 'author-owned', rightsNote: 'Fixture provenance; not a human acceptance claim.' })),
    })
    expect((await executeProductProductionCommand({ scope: input.scope, productionId: production.id!,
      preparedCreatorMedia: mediaPrepared, command: {
        type: 'authorize-text-open-world-creator-media', commandId: `portable-media:${crypto.randomUUID()}`,
        expectedStateRevision: mediaPrepared.production.stateRevision,
        baseBuildNumber: mediaPrepared.baseBuild.buildNumber, expectedBasePlanHash: mediaPrepared.baseBuild.planHash,
        expectedMediaPlanHash: mediaPrepared.mediaPlan.planHash, expectedTargetPlanHash: mediaPrepared.targetPlanHash,
        mode: mediaPrepared.mediaPlan.mode,
        acknowledgement: { completeBundle: true, rightsAndProvenance: true, costAndProvider: true, oldBuildImmutable: true },
        authorizationNonce: 'isolated-test-media-confirmation', authorizedAt: Date.now(),
      },
    })).ok).toBe(true)
    const mediaCycle = await runProductProductionSchedulerCycleV1({ scope: input.scope,
      productionId: production.id!, capabilityBindings: [...bindings.filter(binding => binding.requirementKey !== mediaPrepared.mediaPlan.capability.requirementKey), mediaPrepared.mediaPlan.capability],
      executor: async () => { throw new Error('isolated media fixture stops before model transport') } })
    expect(mediaCycle.tasks.find(task => task.taskKey === 'media.visual')?.status).toBe('completed')
    const mediaChild = (await db.productBuilds.where('[productionId+buildNumber]').equals([production.id!, 2]).first())!
    const mediaAuthority = await readTextOpenWorldCreatorMediaExecutionAuthorityV1({ scope: input.scope, buildId: mediaChild.id! })
    const mediaBackup = await exportProjectJSON(input.scope.projectId)
    const mediaProjectId = await importProjectJSON(mediaBackup)
    const mediaScope = (await resolveWorkspaceOwnership(mediaProjectId)).scope
    const mediaProduction = (await db.productProductions.where('projectId').equals(mediaProjectId).first())!
    await recoverImportedProductProductionProofsV1({ scope: mediaScope, productionId: mediaProduction.id! })
    const relocatedMediaChild = (await db.productBuilds.where('[productionId+buildNumber]').equals([mediaProduction.id!, 2]).first())!
    const relocatedMediaAuthority = await readTextOpenWorldCreatorMediaExecutionAuthorityV1({ scope: mediaScope, buildId: relocatedMediaChild.id! })
    expect(relocatedMediaAuthority.authorization.authorizationHash).toBe(mediaAuthority.authorization.authorizationHash)
    const relocatedMediaParent = (await db.productBuilds.where('[productionId+buildNumber]').equals([mediaProduction.id!, 1]).first())!
    expect(relocatedMediaParent.rootTerminalReceiptHash).toBe(build.rootTerminalReceiptHash)
    const relocatedMediaArtifacts = await db.productBuildArtifacts.where('buildId').equals(relocatedMediaChild.id!).toArray()
    expect(relocatedMediaArtifacts.filter(row => row.blobObjectId != null && row.status === 'accepted')).toHaveLength(mediaWorkspace.slots.length)
    await cascadeDeleteProject(mediaProjectId)


    await cascadeDeleteProject(importedProjectId)
    expect(await db.productProductions.where('projectId').equals(importedProjectId).count()).toBe(0)
    expect(await db.productBuildArtifacts.where('projectId').equals(importedProjectId).count()).toBe(0)
    expect(await db.agentRuns.where('projectId').equals(importedProjectId).count()).toBe(0)
  })
})
